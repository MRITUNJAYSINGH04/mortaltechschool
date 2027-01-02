/* Talks to Instagram, Facebook, YouTube and LinkedIn, only through their official APIs. */
import "server-only";
import { appKeys, type AppKeys } from "./apps.ts";
import { tagged, type Extras } from "./carousel.ts";
import { kindOf, wishes } from "./insta.ts";
import { isBig, linkTo, openToSend, type Media } from "./storage.ts";
import { INSTAGRAM_WIDEST, TOO_WIDE, withLink } from "./social-rules.ts";
import { saveToken, type NewAccount, type OpenAccount } from "./social.ts";

/**
 * The official API of each platform, and nothing else: no passwords, no browser pretending to be a phone, no proxies. That is what keeps accounts safe.
 * Checked against each platform's own documentation on 1 January 2027.
 */
const META = "v27.0", GRAPH = `https://graph.facebook.com/${META}`, LINKEDIN = "202611";

/** `again` means trying later may work. `account` means the account has to be connected again. */
export class SocialError extends Error {
  readonly again: boolean;
  readonly account: boolean;
  constructor(message: string, again = false, account = false) { super(message); this.again = again; this.account = account; }
}

type Json = Record<string, unknown>;
export async function ask<T = Json>(url: string, options: { method?: string; token?: string; json?: unknown; form?: Record<string, string> | FormData; headers?: Record<string, string> } = {}): Promise<{ data: T; headers: Headers }> {
  let reply: Response, text: string;
  try {
    reply = await fetch(url, {
      method: options.method ?? (options.json || options.form ? "POST" : "GET"), cache: "no-store", signal: AbortSignal.timeout(45_000),
      headers: { ...(options.token && { Authorization: `Bearer ${options.token}` }), ...(options.json !== undefined && { "Content-Type": "application/json" }), ...options.headers },
      body: options.json !== undefined ? JSON.stringify(options.json) : options.form instanceof FormData ? options.form : options.form ? new URLSearchParams(options.form) : undefined,
    });
    text = await reply.text();
  } catch {
    throw new SocialError(`${new URL(url).hostname} didn't answer.`, true);
  }
  let data: Json = {};
  try { data = text ? (JSON.parse(text) as Json) : {}; } catch { /* an empty or broken reply is handled by its status */ }
  if (reply.ok) return { data: data as T, headers: reply.headers };
  const error = (typeof data.error === "object" && data.error ? data.error : data) as { message?: string; error_user_msg?: string; error_description?: string; code?: number; errors?: { reason?: string }[] };
  // Google says "forbidden" for this, but it only means today's free share is used up.
  const reason = Array.isArray(error.errors) ? error.errors[0]?.reason ?? "" : "", spent = /quota|rateLimit/i.test(reason);
  if (spent) throw new SocialError("Google's free limit for today is used up. It starts again around 1 in the afternoon, India time.", true);
  const message = (error.error_user_msg || error.message || error.error_description || (typeof data.error_message === "string" ? data.error_message : "") || `It replied with error ${reply.status}.`).slice(0, 280);
  const signedOut = reply.status === 401 || error.code === 190 || data.error === "invalid_grant";
  throw new SocialError(message, !signedOut && (reply.status >= 500 || reply.status === 429 || [1, 2, 4, 17, 32, 613].includes(error.code ?? 0)), signedOut);
}

/* ---------- Signing in to each platform ---------- */

/** Instagram isn't here: what it asks for is part of the configuration made in Meta's dashboard. */
const SCOPES = {
  facebook: "pages_show_list,pages_read_engagement,pages_manage_posts",
  /** This one covers videos and comments. Google has no smaller one for answering comments. */
  youtube: "https://www.googleapis.com/auth/youtube.force-ssl",
  linkedin: "openid profile w_member_social",
};
export type SocialApp = keyof typeof SCOPES | "instagram";

/** The platform's own sign-in page. It always asks which account, so several can be added one after another. */
export function authorizeUrl(app: SocialApp, keys: AppKeys, back: string, state: string): string {
  // Meta's "Unified login", the only one new apps get. It shows both ways in, with Instagram or with Facebook, and needs no Facebook Page.
  if (app === "instagram") return `https://www.facebook.com/dialog/oauth?${new URLSearchParams({ client_id: keys.id, config_id: keys.config ?? "", redirect_uri: back, response_type: "code", prompt: "login", state })}`;
  const base = { client_id: keys.id, redirect_uri: back, response_type: "code", scope: SCOPES[app], state };
  const go = (url: string, extra: Record<string, string> = {}) => `${url}?${new URLSearchParams({ ...base, ...extra })}`;
  if (app === "facebook") return go(`https://www.facebook.com/${META}/dialog/oauth`, { auth_type: "rerequest" });
  if (app === "youtube") return go("https://accounts.google.com/o/oauth2/v2/auth", { access_type: "offline", prompt: "consent select_account" });
  return go("https://www.linkedin.com/oauth/v2/authorization");
}

const inSeconds = (n: unknown) => (Number(n) > 0 ? new Date(Date.now() + Number(n) * 1000) : null);

/** Swaps the code from the sign-in page for keys, and reads who each account is. A Facebook sign-in can bring several Pages. */
export async function finishConnect(app: SocialApp, keys: AppKeys, back: string, code: string): Promise<NewAccount[]> {
  const swap = { client_id: keys.id, client_secret: keys.secret, redirect_uri: back, code, grant_type: "authorization_code" };
  if (app === "instagram") {
    const trade = (extra: Record<string, string>) => ask<{ access_token?: string; expires_in?: number }>(`${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: keys.id, client_secret: keys.secret, code: code.replace(/#_$/, ""), ...extra })}`);
    // Meta's page for this login leaves the address out, and its general page says it has to be there. So the second way is tried if the first is refused.
    const { data } = await trade({}).catch((error: SocialError) => { if (error.again) throw error; return trade({ redirect_uri: back }); });
    if (!data.access_token) throw new SocialError("Instagram didn't send a key.");
    return instagramAccounts(data.access_token, data.expires_in);
  }
  if (app === "facebook") {
    const token = `${GRAPH}/oauth/access_token`;
    const { data: short } = await ask<{ access_token: string }>(`${token}?${new URLSearchParams({ client_id: keys.id, client_secret: keys.secret, redirect_uri: back, code })}`);
    const { data: long } = await ask<{ access_token: string }>(`${token}?${new URLSearchParams({ grant_type: "fb_exchange_token", client_id: keys.id, client_secret: keys.secret, fb_exchange_token: short.access_token })}`);
    const { data: pages } = await ask<{ data: { id: string; name: string; access_token: string; followers_count?: number; picture?: { data?: { url?: string } } }[] }>(`${GRAPH}/me/accounts?fields=id,name,access_token,followers_count,picture&limit=100`, { token: long.access_token });
    if (!pages.data.length) throw new SocialError("That Facebook account doesn't manage any Pages, or none were ticked.");
    return pages.data.map((p) => ({ platform: "facebook", externalId: p.id, name: p.name, handle: "", avatar: p.picture?.data?.url ?? "", followers: p.followers_count ?? null, token: p.access_token, expiresAt: null }));
  }
  if (app === "youtube") {
    const { data } = await ask<{ access_token: string; refresh_token?: string; expires_in: number; scope?: string }>("https://oauth2.googleapis.com/token", { form: swap });
    if (data.scope && !data.scope.includes("youtube")) throw new SocialError("The box for YouTube wasn't ticked on Google's page. Connect again and tick it.");
    if (!data.refresh_token) throw new SocialError("Google didn't send a lasting key. Remove this site at myaccount.google.com/connections, then connect again.");
    return [{ ...(await youtubeProfile(data.access_token)), platform: "youtube", token: data.access_token, refresh: data.refresh_token, expiresAt: inSeconds(data.expires_in) }];
  }
  const { data } = await ask<{ access_token: string; expires_in: number }>("https://www.linkedin.com/oauth/v2/accessToken", { form: swap });
  const { data: me } = await ask<{ sub: string; name?: string; picture?: string }>("https://api.linkedin.com/v2/userinfo", { token: data.access_token });
  return [{ platform: "linkedin", externalId: me.sub, name: me.name ?? "LinkedIn", handle: "", avatar: me.picture ?? "", followers: null, token: data.access_token, expiresAt: inSeconds(data.expires_in) }];
}

type Profile = { name?: string; profile_picture_url?: string; followers_count?: number };
/** Every account that was ticked during the login: one key opens them all. Also used when the admin pastes a key made in Meta's dashboard. */
export async function instagramAccounts(token: string, expiresIn?: number): Promise<NewAccount[]> {
  const { data } = await ask<{ data?: { id: string; username: string }[] }>(`${GRAPH}/me/assigned_instagram_accounts?fields=id,username&limit=100`, { token });
  if (!data.data?.length) throw new SocialError("No Instagram account came with that login. Log in again and choose one. It has to be a Business or Creator account.");
  return Promise.all(data.data.map(async ({ id, username }): Promise<NewAccount> => {
    const me = await ask<Profile>(`${GRAPH}/${id}?fields=name,profile_picture_url,followers_count`, { token }).then((r) => r.data, (): Profile => ({}));
    return { platform: "instagram", externalId: String(id), name: me.name || username, handle: username, avatar: me.profile_picture_url ?? "", followers: me.followers_count ?? null, token, expiresAt: inSeconds(expiresIn) };
  }));
}

async function youtubeProfile(token: string) {
  const { data } = await ask<{ items?: { id: string; snippet: { title: string; customUrl?: string; thumbnails?: { default?: { url?: string } } }; statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean } }[] }>("https://youtube.googleapis.com/youtube/v3/channels?mine=true&part=snippet,statistics", { token });
  const channel = data.items?.[0];
  if (!channel) throw new SocialError("That Google account has no YouTube channel.");
  return { externalId: channel.id, name: channel.snippet.title, handle: channel.snippet.customUrl ?? "", avatar: channel.snippet.thumbnails?.default?.url ?? "", followers: channel.statistics?.hiddenSubscriberCount ? null : Number(channel.statistics?.subscriberCount ?? 0) };
}

/** Today's follower count, or null where the platform doesn't give one. */
export async function readFollowers(a: OpenAccount): Promise<number | null> {
  const token = await freshToken(a);
  if (a.platform === "youtube") return (await youtubeProfile(token)).followers;
  if (a.platform === "facebook" || a.platform === "instagram") return (await ask<{ followers_count?: number }>(`${GRAPH}/${a.external_id}?fields=followers_count`, { token })).data.followers_count ?? null;
  return null;
}

/** A key that works now. YouTube's last an hour and are renewed here. Instagram's don't run out unless the configuration in Meta's dashboard says so. LinkedIn's do, so that account has to be connected again. */
export async function freshToken(a: OpenAccount): Promise<string> {
  if (!a.token) throw new SocialError("Connect this account again.", false, true);
  const left = a.expires_at ? new Date(a.expires_at).getTime() - Date.now() : Infinity;
  if (a.platform === "youtube" && left < 120_000) {
    const keys = await appKeys("youtube");
    if (!keys) throw new SocialError("The YouTube app's ID and secret are missing in Settings.");
    const { data } = await ask<{ access_token: string; expires_in: number }>("https://oauth2.googleapis.com/token", { form: { client_id: keys.id, client_secret: keys.secret, refresh_token: a.refresh, grant_type: "refresh_token" } });
    await saveToken(a.id, data.access_token, inSeconds(data.expires_in));
    return data.access_token;
  }
  if (left <= 0) throw new SocialError("The connection ran out. Connect this account again.", false, true);
  return a.token;
}

/* ---------- Publishing ---------- */

export type Work = { title: string; caption: string; link: string; privacy: string; media: Media[]; cover?: Media | null; extras?: Extras; until?: number };
/** How long an upload may take. The server itself is stopped after five minutes. */
const patience = (work: Work, most = 270_000) => AbortSignal.timeout(Math.max(20_000, Math.min(most, (work.until ?? Infinity) - Date.now())));
export type Step = { children?: string[]; container?: string; asset?: string; sending?: boolean };
/** Either it is out, or it needs another look after `wait` seconds. `note` says what didn't work although it is out. */
export type Outcome = { id: string; link: string; note?: string } | { wait: number; step: Step };
type Publish = (account: OpenAccount, token: string, work: Work, step: Step, save: (step: Step) => Promise<unknown>) => Promise<Outcome>;

const isVideo = (m: Media) => m.type.startsWith("video/");
const HOURS = 6 * 3600;

const instagram: Publish = async (a, token, work, step, save) => {
  const me = `${GRAPH}/${a.external_id}`;
  const make = async (body: Json) => (await ask<{ id: string }>(`${me}/media`, { token, json: body })).data.id;
  const state = async (id: string) => {
    const { data } = await ask<{ status_code: string; status?: string }>(`${GRAPH}/${id}?fields=status_code,status`, { token });
    if (data.status_code === "ERROR" || data.status_code === "EXPIRED") throw new SocialError(`Instagram couldn't use the file. ${data.status ?? ""}`.trim());
    return data.status_code;
  };
  const add = async (m: Media, more: Json) => {
    if (!isVideo(m)) return make({ image_url: await linkTo(m, HOURS), ...more });
    if (!isBig(m)) return make({ video_url: await linkTo(m, HOURS), ...more });
    for (let again = true; ; again = false) {
      const id = await make({ upload_type: "resumable", ...more });
      try { await giveInstagram(id, token, m, patience(work)); return id; } catch (error) {
        // Meta's advice for this one: start a new upload. Once is enough, because the file is the same.
        if (!again || !/processing failed/i.test((error as Error).message)) throw error;
      }
    }
  };
  const insta = work.extras?.insta, kind = kindOf(work.media, insta), alone = kind !== "carousel";
  // Words for people who can't see it, and the people on it. A place on the picture is for pictures only, and a video inside a carousel takes neither.
  const about = (m: Media): Json => {
    const { alt, tags } = work.extras?.pages?.[m.id] ?? {}, named = tags?.length ? { user_tags: isVideo(m) || kind === "story" ? tags.map((username) => ({ username })) : tagged(tags) } : {};
    return isVideo(m) ? (alone ? named : {}) : { ...(alt && kind !== "story" && { alt_text: alt }), ...named };
  };
  // With several accounts, one of them can be a partner on the others' posts, but not on its own.
  const own = a.handle.replace(/^@/, "").toLowerCase(), together = (work.extras?.together ?? []).filter((name) => name.toLowerCase() !== own);
  const words = async (): Promise<Json> => ({ ...(kind !== "story" && { caption: work.caption, ...(together.length && { collaborators: together }) }), ...wishes(insta, kind, kind === "reel" && work.cover ? await linkTo(work.cover, HOURS) : undefined) });
  // It would take the whole file and then only say that something failed.
  if (!step.container && work.media.some((m) => isVideo(m) && (m.width ?? 0) > INSTAGRAM_WIDEST)) throw new SocialError(`${TOO_WIDE} Press "Use again" and then "Make it fit Instagram".`);
  if (!step.container) {
    if (work.media.length === 1) {
      const [m] = work.media as [Media];
      return { wait: isVideo(m) ? 20 : 3, step: { container: await add(m, { ...(await words()), ...about(m) }) } };
    }
    const children = step.children ?? [], started = Date.now();
    if (children.length < work.media.length) {
      // Each page is noted as soon as Instagram has it. Twenty pages can take longer than one go, and a break must not start them all again.
      while (children.length < work.media.length) {
        const m = work.media[children.length]!;
        children.push(await add(m, { is_carousel_item: true, ...about(m), ...(isVideo(m) && { media_type: "VIDEO" }) }));
        await save({ children });
        if (children.length < work.media.length && Date.now() - started > 90_000) return { wait: 1, step: { children } };
      }
      return { wait: work.media.some(isVideo) ? 20 : 3, step: { children } };
    }
    if ((await Promise.all(children.map(state))).some((s) => s !== "FINISHED")) return { wait: work.media.some(isVideo) ? 20 : 6, step };
    return { wait: 3, step: { ...step, container: await make({ media_type: "CAROUSEL", children: children.join(","), ...(await words()) }) } };
  }
  if ((await state(step.container)) !== "FINISHED") return { wait: work.media.some(isVideo) ? 20 : 6, step };
  await save({ ...step, sending: true });
  const { data } = await ask<{ id: string }>(`${me}/media_publish`, { token, json: { creation_id: step.container } });
  const link = await ask<{ permalink?: string }>(`${GRAPH}/${data.id}?fields=permalink`, { token }).then((r) => r.data.permalink, () => undefined);
  // It is out by now, so nothing here may count as a failed post.
  const note = insta?.quiet && kind !== "story" ? await ask(`${GRAPH}/${data.id}?comment_enabled=false`, { token, method: "POST" }).then(() => undefined, (error: Error) => `It is posted, but the comments are still on. Switch them off in the Instagram app. (${error.message})`) : undefined;
  return { id: data.id, link: link ?? `https://www.instagram.com/${own}/`, note };
};

const facebook: Publish = async (a, token, work, step, save) => {
  const page = `${GRAPH}/${a.external_id}`, out = (id: string) => ({ id, link: `https://www.facebook.com/${id}` });
  const video = work.media.find(isVideo);
  if (video && isBig(video)) {
    const { session, id } = await giveFacebook(a.external_id, token, video);
    await save({ sending: true });
    await ask(`https://graph-video.facebook.com/${META}/${a.external_id}/videos`, { token, json: { upload_phase: "finish", upload_session_id: session, description: withLink(work), ...(work.title && { title: work.title }) } });
    return out(id);
  }
  if (video) {
    await save({ sending: true });
    return out((await ask<{ id: string }>(`${page}/videos`, { token, json: { file_url: await linkTo(video, HOURS), description: withLink(work), ...(work.title && { title: work.title }) } })).data.id);
  }
  if (work.media.length === 1) {
    await save({ sending: true });
    const { data } = await ask<{ id: string; post_id?: string }>(`${page}/photos`, { token, json: { url: await linkTo(work.media[0]!, HOURS), message: withLink(work) } });
    return out(data.post_id ?? data.id);
  }
  const photos: string[] = [];
  for (const m of work.media) photos.push((await ask<{ id: string }>(`${page}/photos`, { token, json: { url: await linkTo(m, HOURS), published: false } })).data.id);
  await save({ sending: true });
  return out((await ask<{ id: string }>(`${page}/feed`, { token, json: { message: work.caption, ...(work.link && { link: work.link }), ...(photos.length && { message: withLink(work), link: undefined, attached_media: photos.map((id) => ({ media_fbid: id })) }) } })).data.id);
};

/** Streams the file from where it is kept, so a big video never has to fit in memory. */
async function open(m: Media): Promise<ReadableStream<Uint8Array>> {
  const found = await openToSend(m).catch(() => null);
  if (!found) throw new SocialError("The file couldn't be read. If it is a Google Drive link, check that anyone with the link can open it.", true);
  return found;
}
/** Takes a file apart in order, as many bytes at a time as asked for. Only one piece is in memory at a time. */
export function cutter(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  let rest = new Uint8Array(0);
  return {
    async take(size: number): Promise<Uint8Array<ArrayBuffer>> {
      const piece = new Uint8Array(size);
      for (let filled = 0; filled < size; ) {
        if (!rest.length) {
          const { done, value } = await reader.read();
          if (done) throw new SocialError("The file ended too early.", true);
          rest = new Uint8Array(value);
        }
        const part = rest.subarray(0, size - filled);
        piece.set(part, filled);
        filled += part.length;
        rest = rest.subarray(part.length);
      }
      return piece;
    },
    stop: () => void reader.cancel().catch(() => {}),
  };
}

/** Sends a big video straight to Instagram. Meta won't fetch it from our own address, and this also works for the biggest ones. */
async function giveInstagram(container: string, token: string, m: Media, signal: AbortSignal) {
  const reply = await fetch(`https://rupload.facebook.com/ig-api-upload/${META}/${container}`, {
    method: "POST", headers: { Authorization: `OAuth ${token}`, offset: "0", file_size: String(m.size), "Content-Length": String(m.size), "Content-Type": "application/octet-stream" },
    body: await open(m), duplex: "half", cache: "no-store", signal,
  } as RequestInit).catch(() => { throw new SocialError("Instagram stopped listening during the upload.", true); });
  const data = (await reply.json().catch(() => ({}))) as { success?: boolean; debug_info?: { retriable?: boolean; message?: string } };
  if (!reply.ok || !data.success) throw new SocialError(`Instagram didn't take the file. ${data.debug_info?.message ?? `Error ${reply.status}.`}`.slice(0, 280), data.debug_info?.retriable ?? reply.status >= 500, reply.status === 401);
}

/** The same for a Facebook Page, which says which part it wants next. Nothing is public until `finish`. */
async function giveFacebook(page: string, token: string, m: Media): Promise<{ session: string; id: string }> {
  type Turn = { upload_session_id?: string; video_id?: string; start_offset: string; end_offset: string };
  const url = `https://graph-video.facebook.com/${META}/${page}/videos`;
  let { data } = await ask<Turn>(url, { token, json: { upload_phase: "start", file_size: m.size } });
  const session = data.upload_session_id ?? "", id = data.video_id ?? "", file = cutter(await open(m));
  try {
    for (let at = 0; Number(data.start_offset) < Number(data.end_offset); ) {
      if (Number(data.start_offset) !== at) throw new SocialError("Facebook lost its place in the upload.", true);
      const form = new FormData(), size = Number(data.end_offset) - at;
      form.set("upload_phase", "transfer"); form.set("upload_session_id", session); form.set("start_offset", String(at));
      form.set("video_file_chunk", new Blob([await file.take(size)]), "part.mp4");
      ({ data } = await ask<Turn>(url, { token, form }));
      at += size;
    }
  } finally { file.stop(); }
  return { session, id };
}

const youtube: Publish = async (a, token, work, step, save) => {
  const video = work.media.find(isVideo)!, clean = (text: string) => text.replace(/[<>]/g, "");
  const { headers } = await ask("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    token, headers: { "X-Upload-Content-Length": String(video.size), "X-Upload-Content-Type": video.type },
    json: { snippet: { title: clean(work.title || work.caption.split("\n")[0] || "Video").slice(0, 100), description: clean(withLink(work)).slice(0, 5000), categoryId: "27" }, status: { privacyStatus: work.privacy, selfDeclaredMadeForKids: false } },
  });
  const session = headers.get("location");
  if (!session) throw new SocialError("YouTube didn't start the upload.", true);
  const body = await open(video);
  await save({ ...step, sending: true });
  const reply = await fetch(session, { method: "PUT", headers: { "Content-Type": video.type, "Content-Length": String(video.size) }, body, duplex: "half", signal: patience(work) } as RequestInit & { duplex: "half" });
  const data = (await reply.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (reply.ok && !data.id) throw new SocialError("YouTube's answer was cut off.", true); // it may well be there
  if (!reply.ok || !data.id) throw new SocialError(data.error?.message ?? `YouTube replied with error ${reply.status}.`);
  return { id: data.id, link: `https://youtu.be/${data.id}` };
};

const linkedin: Publish = async (a, token, work, step, save) => {
  const api = "https://api.linkedin.com/rest", owner = `urn:li:person:${a.external_id}`, headers = { "Linkedin-Version": LINKEDIN, "X-Restli-Protocol-Version": "2.0.0" };
  const put = async (url: string, body: BodyInit, size: number, signed: boolean) => {
    const reply = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/octet-stream", "Content-Length": String(size), ...(signed && { Authorization: `Bearer ${token}` }) }, body, signal: AbortSignal.timeout(120_000), ...(body instanceof ReadableStream && { duplex: "half" }) } as RequestInit);
    if (!reply.ok) throw new SocialError(`LinkedIn refused the file (error ${reply.status}).`, reply.status >= 500);
    return reply.headers.get("etag") ?? "";
  };
  const video = work.media.find(isVideo);
  let content: Json | undefined;
  if (video && !step.asset) {
    const { data: { value } } = await ask<{ value: { video: string; uploadToken: string; uploadInstructions: { uploadUrl: string; firstByte: number; lastByte: number }[] } }>(`${api}/videos?action=initializeUpload`, { token, headers, json: { initializeUploadRequest: { owner, fileSizeBytes: video.size, uploadCaptions: false, uploadThumbnail: false } } });
    const parts = value.uploadInstructions.toSorted((x, y) => x.firstByte - y.firstByte), tags: string[] = [], file = cutter(await open(video));
    try { for (const part of parts) { const piece = await file.take(part.lastByte + 1 - part.firstByte); tags.push(await put(part.uploadUrl, piece, piece.length, false)); } } finally { file.stop(); }
    await ask(`${api}/videos?action=finalizeUpload`, { token, headers, json: { finalizeUploadRequest: { video: value.video, uploadToken: value.uploadToken, uploadedPartIds: tags } } });
    return { wait: 30, step: { asset: value.video } };
  }
  if (video) {
    // Some apps may upload but not look at the result. Then we wait, and let the post itself say if it's too early.
    const status = await ask<{ status: string }>(`${api}/videos/${encodeURIComponent(step.asset!)}`, { token, headers }).then((r) => r.data.status, () => "AVAILABLE");
    if (status === "PROCESSING_FAILED") throw new SocialError("LinkedIn couldn't use the video.");
    if (status !== "AVAILABLE") return { wait: 20, step };
    content = { media: { id: step.asset, title: (work.title || video.name).slice(0, 200) } };
  } else if (work.media.length) {
    const ids: string[] = [];
    for (const m of work.media) {
      const { data: { value } } = await ask<{ value: { uploadUrl: string; image: string } }>(`${api}/images?action=initializeUpload`, { token, headers, json: { initializeUploadRequest: { owner } } });
      await put(value.uploadUrl, await open(m), m.size, true);
      ids.push(value.image);
    }
    const named = ids.map((id, i) => { const alt = work.extras?.pages?.[work.media[i]!.id]?.alt; return { id, ...(alt && { altText: alt }) }; });
    content = named.length === 1 ? { media: named[0] } : { multiImage: { images: named } };
  }
  await save({ ...step, sending: true });
  const { headers: sent } = await ask(`${api}/posts`, {
    token, headers,
    // These characters mean something in LinkedIn's own markup, so they need a backslash to show as typed. # stays, for hashtags.
    json: { author: owner, commentary: withLink(work).replace(/[\\|{}@[\]()<>*_~]/g, "\\$&"), visibility: "PUBLIC", distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] }, lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false, ...(content && { content }) },
  });
  const id = sent.get("x-restli-id") ?? "";
  return { id, link: id ? `https://www.linkedin.com/feed/update/${id}/` : "https://www.linkedin.com/in/me/recent-activity/all/" };
};

const PUBLISH = { instagram, facebook, youtube, linkedin };
export async function publish(a: OpenAccount, work: Work, step: Step, save: (step: Step) => Promise<unknown>): Promise<Outcome> {
  return PUBLISH[a.platform](a, await freshToken(a), work, step, save);
}

/* ---------- Music and places for Instagram ---------- */

export type Song = { id: string; title: string; artist: string; picture: string; seconds: number; preview: string };
/** Instagram's own library, as far as other apps may use it. Without words it gives what is popular right now. */
export async function findSongs(a: OpenAccount, kind: "music" | "original_sound", words: string): Promise<Song[]> {
  type Found = { audio_id: string; title?: string; display_artist?: string; ig_username?: string; cover_artwork_thumbnail_uri?: string; profile_picture_url?: string; duration_in_ms?: number; download_url?: string };
  const { data } = await ask<{ audio?: Found[]; data?: Found[] }>(`${GRAPH}/ig_audio?${new URLSearchParams({ audio_type: kind, user_id: a.external_id, ...(words && { search_query: words }) })}`, { token: await freshToken(a) });
  return (data.audio ?? data.data ?? []).filter((s) => s.audio_id).slice(0, 50).map((s) => ({ id: String(s.audio_id), title: s.title || "Original sound", artist: s.display_artist || (s.ig_username ? `@${s.ig_username}` : ""), picture: s.cover_artwork_thumbnail_uri || s.profile_picture_url || "", seconds: Math.round((s.duration_in_ms ?? 0) / 1000), preview: s.download_url ?? "" }));
}
export type Place = { id: string; name: string; where: string };
/** Places are Facebook Pages with an address. */
export async function findPlaces(a: OpenAccount, words: string): Promise<Place[]> {
  const { data } = await ask<{ data?: { id: string; name: string; location?: { street?: string; city?: string; country?: string; latitude?: number } }[] }>(`${GRAPH}/pages/search?${new URLSearchParams({ q: words, fields: "id,name,location" })}`, { token: await freshToken(a) });
  return (data.data ?? []).filter((p) => p.location?.latitude !== undefined || p.location?.city).slice(0, 20).map((p) => ({ id: p.id, name: p.name, where: [p.location?.street, p.location?.city, p.location?.country].filter(Boolean).join(", ") }));
}

/* ---------- Instagram comments and messages ---------- */

export type Comment = { id: string; text: string; username: string; from: string; at: Date; media: string };
export type InstagramPost = { id: string; caption: string; kind: string; picture: string; permalink: string; at: string; comments: number };

export async function instagramPosts(a: OpenAccount, limit: number): Promise<InstagramPost[]> {
  const { data } = await ask<{ data: { id: string; caption?: string; media_type: string; media_url?: string; thumbnail_url?: string; permalink: string; timestamp: string; comments_count?: number }[] }>(
    `${GRAPH}/${a.external_id}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,comments_count&limit=${limit}`, { token: await freshToken(a) });
  return data.data.map((m) => ({ id: m.id, caption: (m.caption ?? "").slice(0, 160), kind: m.media_type, picture: m.thumbnail_url ?? (m.media_type === "VIDEO" ? "" : m.media_url ?? ""), permalink: m.permalink, at: m.timestamp, comments: m.comments_count ?? 0 }));
}

/** How many comments each post has, newest post first. One question covers 100 posts, so we can tell which ones are worth reading. */
export async function instagramCounts(a: OpenAccount, pages: number): Promise<Map<string, number>> {
  const token = await freshToken(a), counts = new Map<string, number>();
  for (let after = "", page = 0; page < pages; page++) {
    const { data } = await lighter([100, 50, 25], (limit) => ask<{ data?: { id: string; comments_count?: number }[]; paging?: { next?: string; cursors?: { after?: string } } }>(`${GRAPH}/${a.external_id}/media?${new URLSearchParams({ fields: "id,comments_count", limit: String(limit), ...(after && { after }) })}`, { token }));
    for (const m of data.data ?? []) counts.set(m.id, m.comments_count ?? 0);
    after = data.paging?.cursors?.after ?? "";
    if (!data.paging?.next || !after) break;
  }
  return counts;
}

export async function instagramComments(a: OpenAccount, media: string): Promise<Comment[]> {
  const { data } = await ask<{ data: { id: string; text?: string; username?: string; from?: { id?: string; username?: string }; timestamp: string }[] }>(
    `${GRAPH}/${media}/comments?fields=id,text,username,from,timestamp&limit=50`, { token: await freshToken(a) });
  return data.data.map((c) => ({ id: c.id, text: c.text ?? "", username: c.username ?? c.from?.username ?? "", from: c.from?.id ?? "", at: new Date(c.timestamp), media }));
}

/** A live video that is on right now, if Instagram lets this app see it. */
export const instagramLive = async (a: OpenAccount): Promise<string[]> =>
  ask<{ data?: { id: string }[] }>(`${GRAPH}/${a.external_id}/live_media?fields=id`, { token: await freshToken(a) }).then(({ data }) => (data.data ?? []).map((m) => m.id), () => []);

/** `kind` is how the message came in: written to us, as a reply to a story, or with a post or reel in it. */
export type Message = { id: string; from: string; username: string; text: string; at: Date; kind: "dm" | "story" | "share" | "other" };
type Heard = { id: string; created_time: string; from?: { id?: string; username?: string }; message?: string; story?: { mention?: unknown; reply_to?: unknown }; shares?: { data?: unknown[] } };
type Talk = { id?: string; updated_time?: string; messages?: { data?: Heard[] } };
const WORDS = "id,created_time,from,message", DAY = 86_400_000;

/** Tries again with less each time Instagram says it was asked for too much, or just fails for a moment. */
async function lighter<T>(sizes: number[], run: (size: number) => Promise<T>): Promise<T> {
  for (let n = 0; ; n++) {
    try { return await run(sizes[n]!); } catch (error) {
      if (!(error instanceof SocialError) || !error.again || n === sizes.length - 1) throw error;
      await new Promise((done) => setTimeout(done, 400 * (n + 1)));
    }
  }
}
/** The story and the shared post aren't in every version of Instagram's answer. Without them, the plain messages still come. */
const withExtras = <T,>(run: (extra: string) => Promise<T>) => run(",story,shares").catch((error: SocialError) => { if (error.again || error.account) throw error; return run(""); });

/**
 * What people wrote since `since`, oldest first, and the moment to go on from next time.
 * Asking for every conversation with its messages at once is often too much for Instagram. So we first ask only which conversations changed, and then read just those.
 */
export async function instagramMessages(a: OpenAccount, since: number): Promise<{ messages: Message[]; upTo: number }> {
  const token = await freshToken(a), list = `${GRAPH}/${a.external_id}/conversations`, started = Date.now(), from = Math.max(since, started - DAY);
  const changed: Talk[] = [];
  for (let after = "", page = 0; page < 4; page++) {
    const { data } = await lighter([25, 10, 5], (limit) => ask<{ data?: Talk[]; paging?: { next?: string; cursors?: { after?: string } } }>(`${list}?${new URLSearchParams({ fields: "id,updated_time", limit: String(limit), ...(after && { after }) })}`, { token }));
    const fresh = (data.data ?? []).filter((t) => t.id && !(t.updated_time && new Date(t.updated_time).getTime() < from));
    changed.push(...fresh);
    after = data.paging?.cursors?.after ?? "";
    if (!fresh.length || fresh.length < (data.data ?? []).length || !data.paging?.next || !after) break;
  }
  const heard: Heard[] = [], missed: number[] = [];
  let refused = false, last: unknown;
  // Two at a time, because Instagram allows two of these calls a second.
  for (let n = 0; n < changed.length && !refused; n += 2)
    await Promise.all(changed.slice(n, n + 2).map(async (t) => {
      try {
        const { data } = await lighter([8, 3, 1], (limit) => withExtras((extra) => ask<Talk>(`${GRAPH}/${t.id}?fields=${encodeURIComponent(`messages.limit(${limit}){${WORDS}${extra}}`)}`, { token })));
        heard.push(...(data.messages?.data ?? []));
      } catch (error) {
        if (!(error instanceof SocialError) || error.account) throw error;
        last = error;
        if (error.again) missed.push(t.updated_time ? new Date(t.updated_time).getTime() : from); else refused = true;
      }
    }));
  // An account whose conversations can't be opened one by one is read the other way, all in one.
  if (refused) heard.push(...((await lighter([10, 5, 2], (limit) => withExtras((extra) => ask<{ data?: Talk[] }>(`${list}?limit=${limit}&fields=${encodeURIComponent(`updated_time,messages.limit(5){${WORDS}${extra}}`)}`, { token })))).data.data ?? []).flatMap((t) => t.messages?.data ?? []));
  else if (missed.length && missed.length === changed.length) throw last;
  const messages = heard.map((m): Message => ({ id: m.id, from: m.from?.id ?? "", username: m.from?.username ?? "", text: m.message ?? "", at: new Date(m.created_time), kind: m.story ? (m.story.mention ? "other" : "story") : m.shares?.data?.length ? "share" : "dm" }))
    .filter((m) => m.from && m.from !== a.external_id && m.username !== a.handle && started - m.at.getTime() < DAY).sort((x, y) => x.at.getTime() - y.at.getTime());
  // A little overlap, because Instagram's clock isn't ours. What we already heard is skipped.
  return { messages, upTo: Math.min(started, ...missed) - 120_000 };
}

/** Instagram only tells us this about people who have written to the account. */
export const instagramPerson = async (a: OpenAccount, id: string): Promise<{ username?: string; is_user_follow_business?: boolean }> =>
  ask<{ username?: string; is_user_follow_business?: boolean }>(`${GRAPH}/${id}?fields=username,is_user_follow_business`, { token: await freshToken(a) }).then((r) => r.data, () => ({}));

/** A button opens a link, or answers us when it has none. */
export type DmButton = { label: string; url?: string };
/** Sends one private message, and returns who it went to. For a comment, Instagram allows one message within 7 days. After that, only people who wrote back in the last 24 hours. */
export async function directMessage(a: OpenAccount, to: { comment_id: string } | { id: string }, text: string, buttons: DmButton[]): Promise<string> {
  const url = `${GRAPH}/${a.external_id}/messages`, token = await freshToken(a);
  const go = async (message: Json) => (await ask<{ recipient_id?: string }>(url, { token, json: { recipient: to, message } })).data.recipient_id ?? "";
  if (buttons.length && text.length <= 640) {
    try {
      return await go({ attachment: { type: "template", payload: { template_type: "button", text, buttons: buttons.slice(0, 3).map((b) => (b.url ? { type: "web_url", url: b.url, title: b.label } : { type: "postback", title: b.label, payload: "next" })) } } });
    } catch (error) {
      // Buttons aren't promised for every kind of message. If Instagram says no to them, nothing was sent, so send it as text.
      if (!(error instanceof SocialError) || error.again || error.account) throw error;
    }
  }
  return go({ text: [text, ...buttons.map((b) => (b.url ? `${b.label}: ${b.url}` : `Reply “${b.label}” to go on.`))].join("\n\n") });
}
export const publicReply = async (a: OpenAccount, commentId: string, message: string) => ask(`${GRAPH}/${commentId}/replies`, { token: await freshToken(a), json: { message } });

/** Asks Instagram to tell us about messages and comments the moment they come. Comments need Meta's approval of the app, so if all of them together are refused, only messages are asked for. A failure is fine: we also look for ourselves. */
export const subscribe = async (externalId: string, token: string): Promise<boolean> => {
  for (const fields of ["comments,live_comments,messages,messaging_postbacks", "messages,messaging_postbacks"])
    if (await ask(`${GRAPH}/${externalId}/subscribed_apps?subscribed_fields=${fields}`, { method: "POST", token }).then(() => true, () => false)) return true;
  return false;
};
