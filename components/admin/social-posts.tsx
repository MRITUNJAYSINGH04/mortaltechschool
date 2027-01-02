/* Admin: writes and schedules posts. */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { byName, differs, handles, MOST_TOGETHER, moved as shift, PLAIN, ratioOf, shapeOf, type Cut, type Extras, type Frame, type Shape } from "@/lib/carousel";
import { kindOf, tidyInsta, type Insta } from "@/lib/insta";
import { LOOKS, type Look } from "@/lib/looks";
import type { Account, Platform, Post } from "@/lib/social";
import { INSTAGRAM_MOST, problemsFor, TOO_BIG, TOO_WIDE } from "@/lib/social-rules";
import { fitOf, indexFirst, readVideo, shrinkVideo } from "@/lib/shrink-video";
import { lightCopy, toJpeg } from "@/lib/social-picture";
import { addFromDrive, forgetFile, measure, uploadFile } from "@/lib/upload";
import { send } from "@/lib/send";
import { CarouselGrid } from "./carousel-grid";
import { InstaOptions } from "./insta-options";
import { LookPicker } from "./look-picker";
import { Note } from "./note";
import { Face, PlatformIcon } from "./platform";
import { PostMediaTile, type PostFile } from "./post-media";
import { useAct } from "./use-act";

type Mine = Pick<Account, "id" | "platform" | "name" | "handle" | "avatar" | "problem">;
type Row = Omit<Post, "run_at" | "created_at"> & { run_at: string | null; created_at: string };
type Draft = { id: string | null; title: string; caption: string; link: string; privacy: Post["privacy"]; media: PostFile[]; accounts: string[]; at: string; together: string; insta: Insta; /** Our own cover picture, to show it. */ cover?: string; look: Look };
const NAMES: Record<Platform, string> = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", linkedin: "LinkedIn" };
const EMPTY: Draft = { id: null, title: "", caption: "", link: "", privacy: "public", media: [], accounts: [], at: "", together: "", insta: {}, look: "none" };
const keyOf = (m: PostFile) => m.local ?? m.id, isPicture = (m: PostFile) => m.type.startsWith("image/");
/** What is sent along with the files: words for people who can't see them, and names. */
const extrasOf = (d: Draft): Extras => {
  const pages = Object.fromEntries(d.media.filter((m) => m.alt?.trim() || m.tags?.trim()).map((m) => [m.id, { ...(m.alt?.trim() && { alt: m.alt.trim() }), ...(m.tags?.trim() && { tags: handles(m.tags) }) }]));
  const insta = tidyInsta(d.insta);
  return { ...(insta && { insta }), ...(Object.keys(pages).length && { pages }), ...(d.together.trim() && { together: handles(d.together) }) };
};
const local = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
const show = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function SocialPosts({ accounts, posts }: { accounts: Mine[]; posts: Row[] }) {
  const router = useRouter(), { act, busy, note, setNote } = useAct();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [looking, setLooking] = useState(false);
  const given = useRef(new Map<string, File>()), seen = useRef(new Map<string, Promise<unknown>>()), sizes = useRef(new Map<string, { width: number; height: number }>()), grid = useRef<HTMLDialogElement>(null), going = useRef(new Map<string, AbortController>()), queue = useRef(Promise.resolve());
  const [shape, setShape] = useState<Shape>("page1"), [small, setSmall] = useState(true), [drive, setDrive] = useState(""), [trying, setTrying] = useState<Look>("none"), [covering, setCovering] = useState(false);
  const moved = draft.media.find((m) => m.state && m.state !== "Waiting") ?? draft.media.find((m) => m.state), uploading = Boolean(moved), unready = covering || draft.media.some((m) => m.state || m.failed);
  useEffect(() => { if (!uploading) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", warn); return () => removeEventListener("beforeunload", warn); }, [uploading]);
  const top = useRef<HTMLFormElement>(null);
  const set = (part: Partial<Draft>) => setDraft((d) => ({ ...d, ...part }));
  const platforms = (Object.keys(NAMES) as Platform[]).filter((p) => accounts.some((a) => a.platform === p));
  const chosen = accounts.filter((a) => draft.accounts.includes(a.id)), to = platforms.filter((p) => chosen.some((a) => a.platform === p)), insta = chosen.find((a) => a.platform === "instagram");
  const untried = trying !== draft.look && draft.media.length > 0;
  const problems = [...(untried ? ["You are trying a filter. Press the button under the filters to use it, or go back to the one before."] : []), ...to.flatMap((p) => problemsFor(p, { ...draft, media: draft.media.map((m) => (small && m.state && !isPicture(m) ? { ...m, width: null, size: Math.min(m.size, INSTAGRAM_MOST) } : m)), extras: extrasOf(draft) }))]; // a video that is still being made smaller is fine
  // What an upload looks at when its turn comes, which can be long after it was added.
  // A story keeps the shape of the picture, because it fills the whole screen.
  const cutShape: Shape = draft.insta.story ? "none" : shape;
  const now = useRef({ media: draft.media, shape: cutShape, look: draft.look });
  useEffect(() => { now.current = { media: draft.media, shape: cutShape, look: draft.look }; }, [draft.media, cutShape, draft.look]);
  const moving = posts.some((p) => p.status === "queued" && p.targets.some((t) => t.status === "working" || (t.status === "waiting" && (!p.run_at || new Date(p.run_at) <= new Date()))));
  useEffect(() => { if (!moving) return; const timer = setInterval(() => router.refresh(), 6000); return () => clearInterval(timer); }, [moving, router]);

  const change = (key: string, part: Partial<PostFile>) => setDraft((d) => ({ ...d, media: d.media.map((m) => (keyOf(m) === key ? { ...m, ...part } : m)) }));
  const sizeOf = (m: PostFile | undefined) => m && (m.natural ?? { width: m.width, height: m.height });
  const cutFor = (m: PostFile, { media, shape, look }: { media: PostFile[]; shape: Shape; look: Look }): Cut => ({ ratio: shapeOf(shape, sizeOf(media[0])), frame: m.frame ?? PLAIN, look });
  /** Reads how big the file is, and makes a light picture of it to show. */
  const look = (key: string, file: File) => file.type.startsWith("image/")
    ? lightCopy(file).then(({ look: source, width, height }) => { if (width && height) sizes.current.set(key, { width, height }); change(key, { source, preview: source, ...(width && height && { width, height, natural: { width, height } }) }); })
    : measure(file).then((size) => { if (size.width && size.height) sizes.current.set(key, { width: size.width, height: size.height }); change(key, size); });
  /** Shows the files at once. They upload one after another while the rest of the post is written. */
  function add(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])].map((file) => ({ id: `new-${crypto.randomUUID()}`, file }));
    event.target.value = "";
    setNote(null);
    setDraft((d) => ({ ...d, media: [...d.media, ...files.map(({ id, file }): PostFile => ({ id, local: id, name: file.name, type: file.type, size: file.size, width: null, height: null, seconds: null, ...(!file.type.startsWith("image/") && ((raw) => ({ raw, preview: raw }))(URL.createObjectURL(file))), state: "Waiting" }))] }));
    let before: Promise<unknown> = Promise.resolve(); // one at a time: twenty photos opened at once can be too much for a phone
    for (const { id, file } of files) { given.current.set(id, file); before = before.then(() => look(id, file)).catch(() => {}); seen.current.set(id, before); start(id); }
    if (files.length && draft.media.length + files.length > 1 && !grid.current?.open) grid.current?.showModal();
  }
  /** A file from a saved post is fetched back, so it can be trimmed or made smaller. */
  const again = async (m: PostFile) => {
    const reply = m.preview ? await fetch(m.preview, { cache: "no-store" }).catch(() => null) : null;
    if (!reply?.ok) return null;
    const file = new File([await reply.blob()], m.name, { type: m.type });
    given.current.set(keyOf(m), file);
    if (!isPicture(m)) change(keyOf(m), { raw: URL.createObjectURL(file) });
    await look(keyOf(m), file);
    return file;
  };
  /** With `fit`, a video is made to fit Instagram even without the tick. */
  function start(key: string, fit = small) {
    const control = new AbortController(), go = (part: Partial<PostFile>) => { if (!control.signal.aborted) change(key, part); };
    going.current.get(key)?.abort();
    going.current.set(key, control);
    change(key, { local: key, state: "Waiting", percent: 0, failed: undefined });
    queue.current = queue.current.then(async () => {
      await seen.current.get(key);
      const first = now.current.media[0];
      if (first) await seen.current.get(keyOf(first));
      const mine = now.current.media.find((m) => keyOf(m) === key);
      if (control.signal.aborted || !mine) return;
      const failed = (message: string) => go({ failed: message, state: undefined });
      const file = given.current.get(key) ?? (await again(mine)), old = mine.id.startsWith("new-") ? null : mine.id;
      if (!file) return failed("This file couldn't be opened again. Take it out and add it once more.");
      let ready = file;
      if (isPicture(mine)) {
        // Taken from what was just read, because the page itself may be a moment behind.
        const cut = cutFor(mine, { ...now.current, media: now.current.media.map((m) => ({ ...m, natural: sizes.current.get(keyOf(m)) ?? m.natural })) });
        ready = await toJpeg(file, cut.ratio, cut.frame, cut.look); go({ preview: URL.createObjectURL(ready), cut });
      } else if (fit || now.current.look !== "none") {
        const filter = now.current.look, needs = filter !== "none" ? "must" : fitOf({ ...((await readVideo(file)) ?? mine), size: file.size, front: await indexFirst(file) });
        if (needs !== "fine") {
          const made = await shrinkVideo(file, needs === "tidy", (percent) => go({ state: needs === "tidy" ? "Getting it ready" : filter !== "none" ? "Adding the filter" : "Making it fit Instagram", percent }), control.signal, filter);
          if (control.signal.aborted) return;
          // Without "must", the file as it is has a good chance too.
          if (!made.ok && needs === "must") return failed(`${made.message} ${filter !== "none" ? "Or take the filter off." : 'Or untick "Make videos fit Instagram" and try again.'}`);
          if (made.ok) { ready = made.file; go({ preview: URL.createObjectURL(ready) }); } // what is shown is what will be posted
        } else if (old && mine.raw) go({ preview: mine.raw });
        if (mine.preview?.startsWith("blob:") && mine.preview !== mine.raw) setTimeout(() => URL.revokeObjectURL(mine.preview!), 5000);
      }
      go({ state: "Uploading", percent: 0 });
      const reply = await uploadFile(ready, "social", (percent) => go(percent < 100 ? { percent } : { state: "Nearly done", percent }), control.signal);
      if (!reply.ok) return failed(reply.message);
      if (control.signal.aborted) return void forgetFile(reply.file.id);
      go({ ...reply.file, state: undefined, percent: undefined });
      if (old) void forgetFile(old);
    }).catch((error: Error) => { console.error(error); go({ failed: "Something went wrong. Try again.", state: undefined }); });
  }
  function remove(m: PostFile) {
    const key = keyOf(m);
    going.current.get(key)?.abort();
    given.current.delete(key); seen.current.delete(key); sizes.current.delete(key);
    for (const address of [m.preview, m.source, m.raw]) if (address?.startsWith("blob:")) URL.revokeObjectURL(address);
    const cover = draft.media[0] === m ? draft.insta.cover : undefined; // it was a moment of this video
    setDraft((d) => ({ ...d, media: d.media.filter((x) => keyOf(x) !== key), ...(cover && { insta: { ...d.insta, cover: undefined } }) }));
    if (cover?.image) void forgetFile(cover.image);
    if (!m.id.startsWith("new-")) void forgetFile(m.id);
  }
  const reorder = (from: string, to: string | number) => setDraft((d) => { const at = (key: string) => d.media.findIndex((m) => keyOf(m) === key); return { ...d, media: shift(d.media, at(from), typeof to === "number" ? to : at(to)) }; });
  /** Every file whose shape, place or filter changed is made and sent again. This runs when the pop-up closes, and after a new filter or a switch to a story. */
  function remake(next: { shape?: Shape; look?: Look } = {}) {
    const was = now.current.look;
    now.current = { ...now.current, media: draft.media, ...next };
    for (const m of draft.media) {
      if (m.failed || m.state === "Waiting") continue;
      if (isPicture(m) ? differs(m.cut ?? { ratio: ratioOf(m), frame: PLAIN }, cutFor(m, now.current), ratioOf(sizeOf(m))) : now.current.look !== was) start(keyOf(m));
    }
  }
  const setInsta = (part: Partial<Insta>) => setDraft((d) => ({ ...d, insta: { ...d.insta, ...part } }));
  async function addCover(file: File) {
    setNote(null); setCovering(true);
    const made = await toJpeg(file, null), reply = await uploadFile(made, "social");
    setCovering(false);
    if (!reply.ok) return setNote({ text: reply.message, bad: true });
    if (draft.insta.cover?.image) void forgetFile(draft.insta.cover.image);
    setDraft((d) => ({ ...d, cover: URL.createObjectURL(made), insta: { ...d.insta, cover: { image: reply.file.id } } }));
  }
  async function addDrive() {
    if (!drive.trim() || looking) return;
    setNote(null); setLooking(true);
    const reply = await addFromDrive(drive.trim());
    setLooking(false);
    if (!reply.ok) return setNote({ text: reply.message, bad: true });
    setDraft((d) => ({ ...d, media: [...d.media, { ...reply.file, preview: reply.look }] })); setDrive("");
    if (draft.media.length) grid.current?.showModal();
  }
  async function save(asDraft: boolean) {
    const reply = await act("/api/admin/social/posts", { id: draft.id, title: draft.title, caption: draft.caption, link: draft.link, privacy: draft.privacy, media: draft.media.map((m) => m.id), accounts: draft.accounts, extras: extrasOf(draft), runAt: draft.at ? new Date(draft.at).toISOString() : null, draft: asDraft }, "POST",
      asDraft ? "Draft saved." : draft.at ? `Scheduled for ${show(new Date(draft.at).toISOString())}.` : "Posting now. You can leave this page.");
    if (reply.ok) { for (const m of draft.media) for (const address of [m.preview, m.source, m.raw]) if (address?.startsWith("blob:")) URL.revokeObjectURL(address); given.current.clear(); seen.current.clear(); sizes.current.clear(); setDraft(EMPTY); setTrying("none"); setShape("page1"); }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); void save(false); };
  const edit = (p: Row, copy = false) => { setShape("page1"); setTrying("none");
    const { cover } = p.extras.insta ?? {};
    // A cover picture that is no longer kept is left out, and the reel gets its first moment again.
    if (cover?.image) void send<{ look: string }>(`/api/admin/uploads?id=${cover.image}`, undefined, "GET").then((reply) => { if (reply.ok) set({ cover: reply.data.look }); else if (reply.status === 404) setInsta({ cover: undefined }); });
    for (const m of p.media.filter((x) => !x.gone)) void send<{ look: string }>(`/api/admin/uploads?id=${m.id}`, undefined, "GET").then((reply) => { if (reply.ok) change(m.id, { preview: reply.data.look }); });
    setDraft({ id: copy ? null : p.id, title: p.title, caption: p.caption, link: p.link, privacy: p.privacy, media: p.media.filter((m) => !m.gone).map((m) => { const { alt, tags } = p.extras.pages?.[m.id] ?? {}; return { ...m, alt, tags: tags?.join(", ") }; }), together: p.extras.together?.join(", ") ?? "", insta: p.extras.insta ?? {}, look: "none", accounts: p.targets.map((t) => t.account), at: !copy && p.run_at ? local(p.run_at) : "" }); top.current?.scrollIntoView(); };
  const tick = (ids: string[], on: boolean) => set({ accounts: on ? [...new Set([...draft.accounts, ...ids])] : draft.accounts.filter((id) => !ids.includes(id)) });
  const able = accounts.filter((a) => !a.problem).map((a) => a.id);

  const coming = posts.filter((p) => p.status === "queued" && p.targets.some((t) => t.status === "waiting" || t.status === "working")).sort((a, b) => (a.run_at ?? a.created_at).localeCompare(b.run_at ?? b.created_at));
  const drafts = posts.filter((p) => p.status === "draft"), done = posts.filter((p) => p.status === "queued" && !coming.includes(p));
  const list = (title: string, rows: Row[]) => rows.length > 0 && <section className="mt-10"><h2 className="mb-4 text-[1.4rem]">{title}</h2><ul className="grid gap-3">{rows.map((p) => <PostRow key={p.id} post={p} busy={busy} onEdit={() => edit(p)} onCopy={() => edit(p, true)} onDelete={() => confirm("Delete this from the list? Anything already posted stays online.") && act("/api/admin/social/posts", { id: p.id }, "DELETE")} onRetry={(target) => act("/api/admin/social/posts", { target }, "PATCH")} />)}</ul></section>;

  return (
    <>
      <form ref={top} onSubmit={submit} className="panel grid scroll-mt-32 items-start gap-x-8 gap-y-6 p-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="grid min-w-0 gap-5">
          <div>
            <span className="label">Pictures or video</span>
            {draft.media.length > 0 && <ul className={`mb-4 grid items-start gap-3 ${draft.media.length === 1 ? "max-w-sm" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"}`}>{draft.media.map((m, i) => <PostMediaTile key={keyOf(m)} file={m} page={draft.media.length > 1 ? i + 1 : undefined} onRemove={() => remove(m)} onRetry={() => start(keyOf(m))} look={untried ? LOOKS[trying].css : undefined} onFit={!isPicture(m) && !m.state && !m.failed && fitOf(m) === "must" ? () => start(keyOf(m), true) : undefined} />)}</ul>}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><label className="btn focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal">{draft.media.length ? "Add more" : "Upload"}<input type="file" multiple accept="image/*,video/mp4,video/quicktime" className="sr-only" onChange={add} /></label>
              {draft.media.some((m) => draft.media.length > 1 || isPicture(m)) && <button type="button" className="btn btn-main" onClick={() => grid.current?.showModal()}>Arrange and trim</button>}
              <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" className="size-4 accent-signal" checked={small} onChange={(e) => setSmall(e.target.checked)} />Make videos fit Instagram (1080p)</label></div>
            <p className="mt-2 text-sm text-muted">{uploading ? "Keep this page open until the upload is done. You can write the caption meanwhile." : "From your computer or phone. Choose up to 20 at once for a post with pages. Videos: MP4 or MOV, up to 500 MB. To send 4K to YouTube, take the tick away."}</p>
            <div className="mt-4"><label className="label" htmlFor="from-drive">Or paste a Google Drive link</label>
              <div className="flex flex-wrap gap-2"><input id="from-drive" type="url" maxLength={1000} placeholder="https://drive.google.com/file/d/…" className="field min-w-0 flex-1 basis-56" value={drive} onChange={(e) => setDrive(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addDrive(); } }} /><button type="button" className="btn" disabled={!drive.trim() || looking} onClick={addDrive}>{looking ? "Looking…" : "Add"}</button></div>
              <span className="mt-1 block text-sm text-low">In Google Drive press Share, and choose Anyone with the link. Keep the file there until the post is out.</span></div>
          </div>
          {draft.media.length > 0 && <LookPicker look={trying} used={draft.look} video={draft.media.some((m) => !isPicture(m))} onTry={setTrying} onUse={() => { set({ look: trying }); remake({ look: trying }); }} />}
          <label><span className="label">Caption</span><textarea rows={7} maxLength={5000} className="field" value={draft.caption} onChange={(e) => set({ caption: e.target.value })} /><span className="mt-1 block text-right font-mono text-xs text-low">{draft.caption.length}</span></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className="label">Link (optional)</span><input type="url" maxLength={1000} placeholder="https://" className="field" value={draft.link} onChange={(e) => set({ link: e.target.value })} /><span className="mt-1 block text-sm text-low">Added to Facebook, LinkedIn and YouTube. Instagram captions can&apos;t hold links.</span></label>
            {to.includes("instagram") && draft.media.length > 0 && !draft.insta.story && <label><span className="label">Share the post with (optional)</span><input maxLength={200} placeholder="@name, @name" autoCapitalize="none" spellCheck={false} className="field" value={draft.together} onChange={(e) => set({ together: e.target.value })} /><span className="mt-1 block text-sm text-low">Up to {MOST_TOGETHER} Instagram names. They get an invitation, and it shows on their profile too when they accept.</span></label>}
            {(to.includes("youtube") || draft.title) && <label><span className="label">YouTube title</span><input maxLength={100} className="field" value={draft.title} onChange={(e) => set({ title: e.target.value })} /></label>}
            {to.includes("youtube") && <label><span className="label">Who can watch on YouTube</span><select className="field" value={draft.privacy} onChange={(e) => set({ privacy: e.target.value as Draft["privacy"] })}><option value="public">Everyone</option><option value="unlisted">People with the link</option><option value="private">Only me</option></select></label>}
          </div>
          {insta && draft.media[0] && <InstaOptions insta={draft.insta} kind={kindOf(draft.media, draft.insta)} file={draft.media[0]} account={insta.id} cover={draft.cover} coverBusy={covering} onChange={setInsta} onTags={(tags) => change(keyOf(draft.media[0]!), { tags })} onCover={addCover}
            onStory={(story) => { setInsta({ story }); remake({ shape: story ? "none" : shape }); }} />}
        </div>
        <div className="grid min-w-0 gap-5">
          <fieldset className="min-w-0">
            <legend className="label">Post to</legend>
            {accounts.length === 0 ? <p className="text-sm text-muted">Connect an account first.</p> : (
              <>
                <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm"><button type="button" className="link" onClick={() => tick(able, true)}>All {able.length}</button>{platforms.length > 1 && platforms.map((p) => <button key={p} type="button" className="link" onClick={() => tick(accounts.filter((a) => a.platform === p && !a.problem).map((a) => a.id), true)}>All {NAMES[p]}</button>)}{draft.accounts.length > 0 && <button type="button" className="link text-muted" onClick={() => set({ accounts: [] })}>None</button>}</div>
                <ul className="thin-scroll grid max-h-80 gap-px overflow-y-auto border border-line bg-line">{accounts.map((a) => (
                  <li key={a.id} className="bg-surface"><label className={`flex items-center gap-3 px-3 py-2.5 ${a.problem ? "opacity-60" : "cursor-pointer hover:bg-raised"}`}><input type="checkbox" className="size-4 shrink-0 accent-signal" disabled={Boolean(a.problem)} checked={draft.accounts.includes(a.id)} onChange={(e) => tick([a.id], e.target.checked)} /><Face {...a} /><span className="min-w-0"><span className="block truncate font-medium">{a.name}</span><span className="block truncate text-sm text-low">{a.problem ? "Connect it again" : a.handle ? `@${a.handle.replace(/^@/, "")}` : NAMES[a.platform]}</span></span></label></li>
                ))}</ul>
              </>
            )}
          </fieldset>
          <label><span className="label">When</span><input type="datetime-local" className="field" value={draft.at} onChange={(e) => set({ at: e.target.value })} /><span className="mt-1 block text-sm text-low">Leave it empty to post now. This is your own local time.</span></label>
          {problems.length > 0 && <ul className="grid gap-1.5 border-l-2 border-warn pl-3 text-sm">{problems.map((p) => <li key={p}>{p}{(p === TOO_BIG || p === TOO_WIDE) && " Press \"Make it fit Instagram\" under the video, or untick Instagram."}</li>)}</ul>}
          <div className="flex flex-wrap gap-3"><button className="btn btn-main" disabled={busy || unready || !chosen.length || problems.length > 0}>{moved ? `Uploading${moved.percent ? ` ${moved.percent}%` : ""}…` : <>{draft.at ? "Schedule" : "Post now"}{chosen.length > 1 && ` to ${chosen.length}`}</>}</button><button type="button" className="btn" disabled={busy || unready} onClick={() => save(true)}>Save draft</button>{draft.id && <button type="button" className="btn" onClick={() => { setDraft(EMPTY); setTrying("none"); }}>Stop editing</button>}</div>
          <Note note={note} />
        </div>
      </form>
      <CarouselGrid ref={grid} media={draft.media} keyOf={keyOf} shape={cutShape} ratio={shapeOf(cutShape, sizeOf(draft.media[0]))} look={LOOKS[draft.look].css || "none"} onShape={setShape} onMove={reorder} onSort={() => setDraft((d) => ({ ...d, media: byName(d.media) }))}
        onChange={(key: string, part: { frame?: Frame; alt?: string; tags?: string }) => change(key, part)} onRemove={remove} onAdd={add} onClose={() => remake()} />
      {list("Coming up", coming)}
      {list("Drafts", drafts)}
      {list("Posted", done)}
      {posts.length === 0 && accounts.length > 0 && <p className="mt-10 text-muted">Nothing posted from here yet.</p>}
    </>
  );
}

function PostRow({ post: p, busy, onEdit, onCopy, onDelete, onRetry }: { post: Row; busy: boolean; onEdit: () => void; onCopy: () => void; onDelete: () => void; onRetry: (target: string) => void }) {
  const fresh = p.targets.every((t) => t.status === "waiting");
  return (
    <li className="panel p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-64"><p className="line-clamp-2 whitespace-pre-line">{p.title || p.caption || <span className="text-low">No words</span>}</p><p className="mt-1 text-sm text-low">{p.run_at ? show(p.run_at) : show(p.created_at)}{p.media.length > 0 && `, ${p.media.length} ${p.media.length === 1 ? "file" : "files"}`}</p></div>
        <div className="flex flex-wrap gap-2">{(p.status === "draft" || fresh) && <button type="button" className="btn btn-small" disabled={busy} onClick={onEdit}>Edit</button>}<button type="button" className="btn btn-small" disabled={busy} onClick={onCopy}>Use again</button><button type="button" className="btn btn-small text-muted" disabled={busy} onClick={onDelete}>Delete</button></div>
      </div>
      {p.targets.length > 0 && <ul className="mt-4 grid gap-2 border-t border-line pt-4 text-sm">{p.targets.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1"><PlatformIcon platform={t.platform} className="size-4 text-muted" /><span className="font-medium">{t.name}</span>
          <span className={{ waiting: "text-muted", working: "text-ai", posted: "text-ok", failed: "text-warn" }[t.status]}>{{ waiting: p.status === "draft" ? "Draft" : "Waiting", working: "Posting", posted: "Posted", failed: "Not posted" }[t.status]}</span>
          {t.link && <Link href={t.link} target="_blank" rel="noreferrer" className="link">Open it</Link>}{t.problem && <span className="min-w-0 basis-full text-muted sm:basis-auto">{t.problem}</span>}
          {t.status === "failed" && <button type="button" className="link" disabled={busy} onClick={() => onRetry(t.id)}>Try again</button>}</li>
      ))}</ul>}
    </li>
  );
}
