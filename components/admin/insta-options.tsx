/* Admin: what Instagram offers for a post besides the caption. Only what its official API takes, and only what suits this kind of post. */
"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { LONGEST_SOUND, MOST_ANSWER, type Insta, type Kind } from "@/lib/insta";
import { send } from "@/lib/send";
import type { Place } from "@/lib/social-api";
import type { PostFile } from "./post-media";
import { SongPicker } from "./song-picker";

type Props = {
  insta: Insta; kind: Kind; file: PostFile; account: string; cover?: string; coverBusy: boolean;
  onChange: (part: Partial<Insta>) => void; onStory: (on: boolean) => void; onTags: (tags: string) => void; onCover: (file: File) => void;
};
const Tick = ({ on, title, text, onChange }: { on: boolean; title: string; text?: string; onChange: (on: boolean) => void }) => (
  <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-signal" checked={on} onChange={(e) => onChange(e.target.checked)} /><span><span className="block">{title}</span>{text && <span className="block text-low">{text}</span>}</span></label>
);

export function InstaOptions({ insta, kind, file, account, cover, coverBusy, onChange, onStory, onTags, onCover }: Props) {
  const reel = kind === "reel", story = kind === "story", one = file.type.startsWith("video/") ? "video" : "picture";
  return (
    <section aria-labelledby="insta-options" className="grid gap-6 rounded-md border border-line p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2"><h2 id="insta-options" className="text-[1.05rem]">For Instagram</h2>
        {(kind !== "carousel") && <div className="flex gap-5 text-sm">{[false, true].map((on) => <label key={String(on)} className="flex items-center gap-2"><input type="radio" name="insta-kind" className="size-4 accent-signal" checked={story === on} onChange={() => onStory(on)} />{on ? "Story" : one === "video" ? "Reel" : "Post"}</label>)}</div>}
      </div>
      {story && <p className="text-sm text-muted">It is gone after 24 hours. A story goes out without the caption. Instagram doesn&apos;t let other apps add stickers, links or music to it.</p>}
      {reel && <SongPicker account={account} music={insta.music} onChange={(music) => onChange({ music })} />}
      {reel && <Cover insta={insta} file={file} cover={cover} busy={coverBusy} onChange={onChange} onCover={onCover} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {kind !== "carousel" && <label><span className="label">{story ? "Mention people (optional)" : "Tag people (optional)"}</span><input className="field" maxLength={600} placeholder="@name, @name" autoCapitalize="none" spellCheck={false} value={file.tags ?? ""} onChange={(e) => onTags(e.target.value)} /><span className="mt-1 block text-sm text-low">Their accounts have to be public. {!story && "To mention someone in the words, write @name in the caption."}</span></label>}
        {!story && <PlacePicker account={account} place={insta.place} onChange={(place) => onChange({ place })} />}
        {reel && !insta.music && <label><span className="label">Name of your sound (optional)</span><input className="field" maxLength={LONGEST_SOUND} value={insta.sound ?? ""} onChange={(e) => onChange({ sound: e.target.value })} /><span className="mt-1 block text-sm text-low">Shown instead of &quot;Original audio&quot;. It can be set only once.</span></label>}
        {!story && <label><span className="label">Under the caption</span><select className="field" value={insta.ask ?? ""} onChange={(e) => onChange({ ask: (e.target.value || undefined) as Insta["ask"] })}><option value="">Nothing</option><option value="poll">A poll</option><option value="comments">Ask for comments</option></select><span className="mt-1 block text-sm text-low">Your caption is the question.</span></label>}
        {reel && <label><span className="label">Who sees it first</span><select className="field" value={insta.trial ?? ""} onChange={(e) => onChange({ trial: (e.target.value || undefined) as Insta["trial"] })}><option value="">Everyone</option><option value="MANUAL">Trial: I share it with followers myself</option><option value="SS_PERFORMANCE">Trial: shared with followers if it does well</option></select><span className="mt-1 block text-sm text-low">A trial reel is shown only to people who don&apos;t follow you. Not every account has this.</span></label>}
      </div>
      {!story && insta.ask === "poll" && <fieldset className="grid gap-3"><legend className="label">Answers of the poll</legend><div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((n) => <input key={n} aria-label={`Answer ${n + 1}`} placeholder={n < 2 ? `Answer ${n + 1}` : `Answer ${n + 1} (optional)`} maxLength={MOST_ANSWER} className="field" value={insta.poll?.[n] ?? ""} onChange={(e) => onChange({ poll: [0, 1, 2, 3].map((i) => (i === n ? e.target.value : insta.poll?.[i] ?? "")) })} />)}</div><Tick on={Boolean(insta.long)} title="Keep it open for good" text="Without this it ends after 3 days." onChange={(long) => onChange({ long })} /></fieldset>}
      <div className="grid gap-4 sm:grid-cols-2">
        {reel && <Tick on={insta.feed !== false} title="Also show it in the feed" onChange={(on) => onChange({ feed: on ? undefined : false })} />}
        {!story && <Tick on={Boolean(insta.quiet)} title="Turn off comments" text="Auto DMs for comments can't work on this post then." onChange={(quiet) => onChange({ quiet })} />}
        <Tick on={Boolean(insta.ai)} title="Label as made with AI" onChange={(ai) => onChange({ ai })} />
        {!story && <Tick on={Boolean(insta.paid)} title="Label as paid partnership" onChange={(paid) => onChange({ paid })} />}
      </div>
      {!story && <p className="border-t border-line pt-4 text-sm text-low">Hiding the like and view counts: Instagram doesn&apos;t let other apps do this. Once it is posted, open it in the Instagram app, press the three dots, and choose to hide them there.</p>}
    </section>
  );
}

function Cover({ insta, file, cover, busy, onChange, onCover }: Pick<Props, "insta" | "file" | "cover" | "onChange" | "onCover"> & { busy: boolean }) {
  const video = useRef<HTMLVideoElement>(null), own = insta.cover?.image, at = insta.cover?.at ?? 0, [length, setLength] = useState(0);
  const pick = (e: ChangeEvent<HTMLInputElement>) => { const [picture] = e.target.files ?? []; e.target.value = ""; if (picture) onCover(picture); };
  const most = Math.max(0, Math.floor((length || file.seconds || 0) * 1000) - 100);
  return (
    <div>
      <span className="label">Cover (optional)</span>
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-4">
        <div className="aspect-[9/16] overflow-hidden rounded-md border border-line bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {own && cover ? <img src={cover} alt="Your cover" className="size-full object-cover" />
            : file.preview && <video ref={video} src={file.preview} muted playsInline preload="auto" tabIndex={-1} aria-label="The cover" className="size-full object-cover" onLoadedMetadata={(e) => { const v = e.currentTarget; if (Number.isFinite(v.duration)) setLength(v.duration); v.currentTime = at / 1000; }} />}
        </div>
        <div className="grid min-w-0 gap-3 text-sm">
          {own ? <p className="text-muted">Your own picture is the cover.</p> : <label className="grid gap-2"><span className="text-muted">Move this to choose a moment of the video.</span><input type="range" min={0} max={most} step={100} className="w-full accent-signal" disabled={!most} value={Math.min(at, most)} onChange={(e) => { const ms = Number(e.target.value); if (video.current) video.current.currentTime = ms / 1000; onChange({ cover: ms ? { at: ms } : undefined }); }} /><span className="font-mono text-xs text-low">{(at / 1000).toFixed(1)} s</span></label>}
          <div className="flex flex-wrap items-center gap-3"><label className="btn btn-small focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal">{busy ? "Uploading…" : own ? "Another picture" : "Use my own picture"}<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={pick} /></label>{own && <button type="button" className="link text-muted" onClick={() => onChange({ cover: undefined })}>Use the video instead</button>}</div>
        </div>
      </div>
    </div>
  );
}

/** Meta gives the search for places only to some apps. So it asks once, and shows nothing when it isn't there. */
function PlacePicker({ account, place, onChange }: { account: string; place?: Insta["place"]; onChange: (place: Insta["place"]) => void }) {
  const [works, setWorks] = useState(false), [words, setWords] = useState(""), [found, setFound] = useState<Place[] | null>(null), [busy, setBusy] = useState(false);
  const ask = (q: string) => send<{ places: Place[] }>(`/api/admin/social/instagram?${new URLSearchParams({ account, what: "place", q })}`, undefined, "GET");
  useEffect(() => { let on = true; void ask("Delhi").then((reply) => { if (on) setWorks(reply.ok && reply.data.places.length > 0); }); return () => { on = false; }; }, [account]); // eslint-disable-line react-hooks/exhaustive-deps
  async function look() { if (!words.trim() || busy) return; setBusy(true); const reply = await ask(words.trim()); setBusy(false); setFound(reply.ok ? reply.data.places : []); }
  if (!works && !place) return null;
  return (
    <div>
      <label className="label" htmlFor="insta-place">Place (optional)</label>
      {place ? <p className="flex min-h-11 items-center gap-3"><span className="min-w-0 truncate">{place.name}</span><button type="button" className="link text-sm text-muted" onClick={() => onChange(undefined)}>Remove<span className="sr-only"> the place</span></button></p> : <>
        <div className="flex gap-2"><input id="insta-place" type="search" maxLength={100} placeholder="City or place" className="field min-w-0 flex-1" value={words} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void look(); } }} /><button type="button" className="btn" disabled={busy || !words.trim()} onClick={look}>{busy ? "…" : "Find"}</button></div>
        {found && (found.length ? <ul className="thin-scroll mt-2 grid max-h-56 gap-px overflow-y-auto border border-line bg-line">{found.map((p) => <li key={p.id}><button type="button" className="w-full bg-surface px-3 py-2 text-left text-sm hover:bg-raised" onClick={() => { onChange({ id: p.id, name: p.name }); setFound(null); setWords(""); }}><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-low">{p.where}</span></button></li>)}</ul> : <p className="mt-2 text-sm text-muted">Nothing found. Try another name.</p>)}
      </>}
    </div>
  );
}
