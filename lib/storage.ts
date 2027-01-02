/* Uploaded files: in Supabase's private storage, big videos in several parts there or in the owner's Google Drive, or in a folder on your own computer. */
import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeStream } from "node:stream/web";
import { query, tx } from "./db.ts";
import { openDriveFile } from "./drive.ts";
import { GoogleProblem, deleteDrive, driveReady, driveSize, readDrive, startDrive } from "./google.ts";
import { Problem } from "./problem.ts";
import { keyedHash, same } from "./session.ts";
import { SITE } from "./site-url.ts";

/**
 * Files uploaded in the admin panel. On the live site they go straight from the browser to a private Supabase bucket, because Vercel refuses big uploads.
 * On your own computer they are kept in a folder.
 */
const url = () => (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
export const cloudStorage = () => Boolean(url() && key());
export const storageReady = () => cloudStorage() || !process.env.VERCEL;
const BUCKET = "site-files";
const folder = () => path.resolve(/*turbopackIgnore: true*/ process.env.LOCAL_FILES ?? ".data-files");

/** Supabase's free plan takes files up to 50 MB and 1 GB in all. */
export const MAX_FILE = 50 * 1024 * 1024;
/** Videos for social posts may be bigger than that. Those are kept in parts, because Supabase takes no bigger file, or in the owner's Google Drive if that is switched on. */
export const MAX_VIDEO = 500 * 1024 * 1024;
const PART = 20 * 1024 * 1024, ALL = 1000 * 1024 * 1024;

/** `path` is a place in Supabase, or "parts:<size>:<folder>" for a big video there, or "drive:<id>" for our own file in the owner's Drive, or "link:<id>" for a Drive link the admin pasted. */
const kept = (media: { path: string }) => media.path.match(/^(drive|link|parts):(.+)$/)?.slice(1) as ["drive" | "link" | "parts", string] | undefined;
/** These have no address of their own that Instagram or Facebook could fetch, so we send them ourselves. */
export const isBig = (media: { path: string }) => Boolean(kept(media));
function partsOf(media: { path: string; size: number }) {
  const [, size, place] = media.path.match(/^parts:(\d+):(.+)$/)!;
  return { size: Number(size), names: Array.from({ length: Math.ceil(media.size / Number(size)) }, (_, i) => `${place}/${String(i).padStart(3, "0")}`) };
}

export type Media = { id: string; path: string; name: string; type: string; size: number; width: number | null; height: number | null; seconds: number | null; purpose: "file" | "social"; gone: boolean };
const FIELDS = "id, path, name, type, size::float8 as size, width, height, seconds, purpose, gone";
export const getMedia = async (id: string) => (await query<Media>(`select ${FIELDS} from media where id = $1 and ready and not gone`, [id]))[0] ?? null;

async function call(route: string, body?: unknown, method = "POST"): Promise<Response> {
  return fetch(`${url()}/storage/v1/${route}`, { method, headers: { apikey: key(), Authorization: `Bearer ${key()}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(15_000) });
}

/** An address in Supabase that takes one file, for two hours. */
async function slot(where: string): Promise<string> {
  const reply = await fetch(`${url()}/storage/v1/object/upload/sign/${BUCKET}/${where}`, { method: "POST", headers: { apikey: key(), Authorization: `Bearer ${key()}`, "Content-Type": "application/json", "x-upsert": "true" }, body: "{}", cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const made = (await reply.json().catch(() => ({}))) as { url?: string; message?: string };
  if (!reply.ok || !made.url) throw new Error(`Supabase Storage refused an upload: ${made.message ?? reply.status}`);
  return `${url()}/storage/v1${made.url}`;
}
/** The same, and the very first upload makes the private bucket. */
const firstSlot = (where: string) => slot(where).catch(async () => { await call("bucket", { id: BUCKET, name: BUCKET, public: false }); return slot(where); });
/** A post uses its pictures and videos, and its own cover picture on Instagram. */
const USES = "(p.media ? m.id::text or p.extras #>> '{insta,cover,image}' = m.id::text)";
/** A post still needs its files while it is a draft, waiting or failed, and for some days after it went out. */
const needed = (days: number) => `exists (select 1 from social_posts p where ${USES} and (p.status = 'draft' or exists (select 1 from social_targets t where t.post_id = p.id and (t.status <> 'posted' or t.posted_at > now() - interval '${days} days'))))`;
/** Files that no waiting post needs any more, and uploads that never finished. Posted ones stay for some days, so "Use again" works. */
export const unneeded = (days: number) => query<Media>(
  `select ${FIELDS} from media m where (m.purpose = 'social' or not m.ready) and (m.ready or m.path like 'drive:%' or m.path like 'parts:%' or m.created_at < now() - interval '2 days') and not m.gone and m.path not like 'link:%'
     and (m.created_at < now() - interval '2 days' or exists (select 1 from social_posts p where ${USES}))
     and not ${needed(days)} order by m.created_at limit 50`);
async function makeRoom(size: number) {
  let { bytes } = await storageUsed();
  for (const m of bytes + size > ALL ? await unneeded(0) : []) {
    if (bytes + size <= ALL) break;
    if (kept(m)?.[0] === "drive") continue; // that room is in Google Drive
    if (await removeMedia(m, 0)) bytes -= m.size;
  }
  if (bytes + size > ALL) throw new Problem(409, `There is room for ${Math.max(0, Math.floor((ALL - bytes) / 1_048_576))} MB right now, because other posts are still waiting with their videos. Post or delete some of those first, or paste a Google Drive link.`);
}

/** Where the browser should send a new file, with PUT. `pieces` means Google Drive, which takes it in pieces. With `parts`, each address takes the next `part` bytes. */
export async function startUpload(file: { name: string; type: string; size: number; width?: number | null; height?: number | null; seconds?: number | null; purpose: "file" | "social" }, origin: string): Promise<{ id: string; url: string; pieces?: boolean; parts?: string[]; part?: number }> {
  const ending = file.name.match(/\.[a-z0-9]{1,8}$/i)?.[0].toLowerCase() ?? "", id = crypto.randomUUID(), where = `${file.purpose}/${id}${ending}`;
  const keep = (place: string) => query("insert into media (id, path, name, type, size, width, height, seconds, purpose) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, place, file.name, file.type, file.size, file.width ?? null, file.height ?? null, file.seconds ?? null, file.purpose]);
  if (file.size > MAX_FILE) {
    // Google Drive has more room, so it comes first. It is only a bonus: when it isn't switched on, the parts go to Supabase.
    const made = (await driveReady()) ? await startDrive(file, origin).catch((error: Error) => { if (!(error instanceof GoogleProblem)) console.error("Google Drive didn't answer:", error.message); return null; }) : null;
    if (made) {
      await keep(`drive:${made.id}`);
      return { id, url: made.url, pieces: true };
    }
    if (cloudStorage()) {
      await makeRoom(file.size);
      const place = `parts:${PART}:${file.purpose}/${id}`;
      const [one, ...others] = partsOf({ path: place, size: file.size }).names, parts = [await firstSlot(one!), ...(await Promise.all(others.map(slot)))];
      await keep(place);
      return { id, url: "", parts, part: PART };
    }
  }
  let target = `/api/admin/uploads/${id}`;
  if (cloudStorage()) target = await firstSlot(where);
  await keep(where);
  return { id, url: target };
}

/** Uses a file that is already on Google Drive. Nothing is copied: it is read from there when the post goes out. */
export async function addDriveLink(driveId: string): Promise<Media> {
  const found = await openDriveFile(driveId, "bytes=0-0").catch(() => null);
  void found?.body.cancel().catch(() => {});
  if (!found) throw new Problem(422, "This file can't be opened yet. In Google Drive press Share, set General access to Anyone with the link, and add it again.");
  const size = Number(found.range?.match(/\/(\d+)$/)?.[1] ?? found.size ?? 0), name = (found.name ?? "Google Drive file").slice(0, 200), ending = name.match(/\.(\w+)$/)?.[1]?.toLowerCase() ?? "";
  const type = /^(video|image)\//.test(found.type) ? found.type.split(";")[0]! : ({ mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" } as Record<string, string>)[ending];
  if (!type) throw new Problem(422, "This isn't a video or a picture. Use an MP4 or MOV file.");
  if (!size) throw new Problem(422, "Google Drive didn't say how big this file is. Try again in a minute.");
  if (size > MAX_VIDEO) throw new Problem(422, "Videos can be up to 500 MB. For a longer one, use the YouTube page, which takes any size.");
  const id = crypto.randomUUID();
  await query("insert into media (id, path, name, type, size, purpose, ready) values ($1,$2,$3,$4,$5,'social',true)", [id, `link:${driveId}`, name, type, size]);
  return (await getMedia(id))!;
}
/** What only the browser can see: how big the picture is and how long the video runs. */
export const describeMedia = (id: string, m: { width?: number | null; height?: number | null; seconds?: number | null }) => query("update media set width = $2, height = $3, seconds = $4 where id = $1 and path like 'link:%'", [id, m.width ?? null, m.height ?? null, m.seconds ?? null]);

/** A big video from Supabase, part after part. If the connection drops, it goes on from where it was. */
async function* readParts(media: Media, from: number, to: number): AsyncGenerator<Uint8Array> {
  const { size, names } = partsOf(media);
  for (let at = from, failures = 0; at <= to; ) {
    const n = Math.floor(at / size), start = at - n * size, end = Math.min(size - 1, to - n * size);
    try {
      const reply = await fetch(`${url()}/storage/v1/object/authenticated/${BUCKET}/${names[n]}`, { headers: { apikey: key(), Authorization: `Bearer ${key()}`, Range: `bytes=${start}-${end}` }, cache: "no-store", signal: AbortSignal.timeout(280_000) });
      if (!reply.ok || !reply.body) throw new Error(`Supabase Storage replied ${reply.status}`);
      for await (const chunk of reply.body as unknown as AsyncIterable<Uint8Array>) { yield chunk; at += chunk.length; failures = 0; }
    } catch (error) {
      if (++failures > 3) throw error;
      await new Promise((done) => setTimeout(done, 500 * failures));
    }
  }
}
const copies = new Map<string, Promise<string | null>>();
/** One copy on the server's own disk for all accounts of a post, so Supabase hands the video out once and not once for each account. Null when it doesn't fit. */
function copyOf(media: Media): Promise<string | null> {
  const had = copies.get(media.id);
  if (had) return had;
  const file = path.join(/*turbopackIgnore: true*/ tmpdir(), `mts-${media.id}`), made = (async () => {
    for (const old of (await readdir(/*turbopackIgnore: true*/ tmpdir())).filter((f) => f.startsWith("mts-") && !copies.has(f.slice(4)))) await rm(path.join(/*turbopackIgnore: true*/ tmpdir(), old), { force: true }).catch(() => {});
    await pipeline(Readable.from(readParts(media, 0, media.size - 1)), createWriteStream(file));
    if ((await stat(file)).size !== media.size) throw new Error("The copy isn't whole");
    setTimeout(() => { copies.delete(media.id); void rm(file, { force: true }).catch(() => {}); }, 280_000).unref();
    return file;
  })().catch(async (error: Error) => { console.error("A video couldn't be copied for posting:", error.message); copies.delete(media.id); await rm(file, { force: true }).catch(() => {}); return null; });
  copies.set(media.id, made);
  return made;
}
/** The whole file, for sending it to a platform. */
export async function openToSend(media: Media): Promise<ReadableStream<Uint8Array> | null> {
  const copy = kept(media)?.[0] === "parts" ? await copyOf(media) : null;
  return copy ? (Readable.toWeb(createReadStream(copy)) as never) : ((await openMedia(media))?.body ?? null);
}

type Opened = { body: ReadableStream<Uint8Array>; size: string | null; range: string | null };
/** Opens a file, or a part of it, wherever it is kept. Null when it can't be read. */
export async function openMedia(media: Media, range?: string): Promise<Opened | null> {
  const [kind, id] = kept(media) ?? [];
  if (kind === "link") return openDriveFile(id!, range);
  if (kind === "parts" || (!kind && !cloudStorage())) {
    const [, a, b] = range?.match(/^bytes=(\d+)-(\d*)$/) ?? [], start = Number(a ?? 0), end = Math.min(b ? Number(b) : Infinity, media.size - 1);
    if (start > end) return null;
    return { body: Readable.toWeb(kind ? Readable.from(readParts(media, start, end)) : createReadStream(localPath(media), { start, end })) as never, size: String(end - start + 1), range: a ? `bytes ${start}-${end}/${media.size}` : null };
  }
  const reply = kind === "drive" ? await readDrive(id!, range) : await fetch(await linkTo(media, 6 * 3600), { headers: range ? { Range: range } : {}, cache: "no-store", signal: AbortSignal.timeout(280_000) });
  return reply.ok && reply.body ? { body: reply.body, size: reply.headers.get("content-length"), range: reply.headers.get("content-range") } : null;
}

/** Only for your own computer. */
export async function saveLocal(id: string, body: NodeStream): Promise<boolean> {
  const [row] = await query<{ path: string }>("select path from media where id = $1 and not ready", [id]);
  if (cloudStorage() || !row) return false;
  const file = path.join(/*turbopackIgnore: true*/ folder(), row.path);
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(body), createWriteStream(file));
  return true;
}
export const localPath = (media: Media) => path.join(/*turbopackIgnore: true*/ folder(), media.path);

/** Checks the file really arrived before anything uses it. */
export async function finishUpload(id: string): Promise<Media | null> {
  const [row] = await query<Media>(`select ${FIELDS} from media where id = $1`, [id]);
  if (!row) return null;
  const [kind, driveId] = kept(row) ?? [];
  if (kind === "parts") {
    const { size, names } = partsOf(row), place = names[0]!.slice(0, -4), reply = await call(`object/list/${BUCKET}`, { prefix: place, limit: 100, offset: 0 });
    const sizes = new Map(((await reply.json().catch(() => [])) as { name: string; metadata?: { size?: number } }[]).map((f) => [`${place}/${f.name}`, f.metadata?.size]));
    if (!reply.ok || names.some((n, i) => sizes.get(n) !== Math.min(size, row.size - i * size))) return null;
  } else if (kind) {
    if (kind === "drive" && (await driveSize(driveId!)) !== row.size) return null;
  } else if (cloudStorage()) {
    const link = await linkTo(row, 60);
    const seen = await fetch(link, { headers: { Range: "bytes=0-0" }, signal: AbortSignal.timeout(15_000) });
    await seen.body?.cancel();
    if (!seen.ok) return null;
  } else if (!(await stat(/*turbopackIgnore: true*/ localPath(row)).catch(() => null))) return null;
  await query("update media set ready = true where id = $1", [id]);
  return row;
}

const stamp = (id: string, until: number, as: string) => keyedHash(`media:${id}:${until}:${as}`);
export const isLink = (id: string, until: number, as: string, sign: string) => until > Date.now() / 1000 && same(sign, stamp(id, until, as));

/** An address that works for a while, for a buyer's download or for Instagram to fetch a video. With `as`, it downloads under that name. */
export async function linkTo(media: Media, seconds: number, as = ""): Promise<string> {
  if (!cloudStorage() || kept(media)) {
    const until = Math.floor(Date.now() / 1000) + seconds;
    return `${process.env.VERCEL ? SITE : ""}/api/media/${media.id}?until=${until}&as=${encodeURIComponent(as)}&sign=${stamp(media.id, until, as)}`;
  }
  const reply = await call(`object/sign/${BUCKET}/${media.path}`, { expiresIn: seconds });
  const made = (await reply.json().catch(() => ({}))) as { signedURL?: string; message?: string };
  if (!reply.ok || !made.signedURL) throw new Error(`Supabase Storage has no such file: ${made.message ?? reply.status}`);
  return `${url()}/storage/v1${made.signedURL}${as ? `&download=${encodeURIComponent(as)}` : ""}`;
}

/** Frees the space, unless a post has started to need the file meanwhile. The row stays, so a post can still say what it contained. */
export async function removeMedia(media: Media, days: number | "never used"): Promise<boolean> {
  const mine = await tx(async (run) => {
    if (!(await run("select 1 from media where id = $1 and not gone for update", [media.id])).length) return false;
    const free = days === "never used" ? `not exists (select 1 from social_posts p where ${USES})` : `not ${needed(days)}`;
    return (await run(`update media m set gone = true where id = $1 and ${free} returning id`, [media.id])).length > 0;
  });
  if (!mine) return false;
  try { await erase(media); } catch (error) {
    await query("update media set gone = false where id = $1", [media.id]); // still there, so the next clean-up tries again
    throw error;
  }
  return true;
}
async function erase(media: Media) {
  const [kind, id] = kept(media) ?? [];
  const drop = async (prefixes: string[]) => { const reply = await call(`object/${BUCKET}`, { prefixes }, "DELETE"); if (!reply.ok && reply.status !== 404) throw new Error(`Supabase Storage couldn't delete a file: ${reply.status}`); };
  // A file the admin linked to is theirs, so it stays. Our own copy in their Drive goes.
  if (kind === "drive") await deleteDrive(id!);
  else if (kind === "parts") await drop(partsOf(media).names);
  else if (kind) { /* nothing of ours */ }
  else if (cloudStorage()) await drop([media.path]);
  else await rm(localPath(media), { force: true });
}

/** When the admin takes a file out of a post they are still writing. A file that some post uses stays. */
export async function dropUnused(id: string) {
  const [media] = await query<Media>(`select ${FIELDS} from media m where id = $1 and purpose = 'social' and not gone and not exists (select 1 from social_posts p where ${USES})`, [id]);
  if (media) await removeMedia(media, "never used");
}

export const storageUsed = async () => (await query<{ bytes: number; files: number }>("select coalesce(sum(size), 0)::float8 as bytes, count(*)::int as files from media where (ready or path like 'parts:%') and not gone and path not like 'drive:%' and path not like 'link:%'"))[0]!;
