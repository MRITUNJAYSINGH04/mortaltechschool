/* Admin: finds a song or a sound in Instagram's library and puts it on a reel. */
"use client";

import { useEffect, useRef, useState } from "react";
import type { Music } from "@/lib/insta";
import { send } from "@/lib/send";
import type { Song } from "@/lib/social-api";

const long = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function SongPicker({ account, music, onChange }: { account: string; music?: Music; onChange: (music: Music | undefined) => void }) {
  const [open, setOpen] = useState(false), [kind, setKind] = useState<"music" | "original_sound">("music"), [words, setWords] = useState("");
  const [found, setFound] = useState<{ songs: Song[]; title: string } | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState(""), [playing, setPlaying] = useState("");
  const player = useRef<HTMLAudioElement>(null), turn = useRef(0);
  useEffect(() => { const audio = player.current; return () => audio?.pause(); }, []);

  async function look(which = kind, q = words.trim()) {
    const mine = ++turn.current;
    stop(); setBusy(true); setProblem("");
    const reply = await send<{ songs: Song[] }>(`/api/admin/social/instagram?${new URLSearchParams({ account, what: which, q })}`, undefined, "GET");
    if (mine !== turn.current) return;
    setBusy(false);
    if (reply.ok) setFound({ songs: reply.data.songs, title: q ? `Found for "${q}"` : "Popular right now" }); else { setFound(null); setProblem(reply.message); }
  }
  function stop() { player.current?.pause(); setPlaying(""); }
  function play(s: Song) {
    const audio = player.current;
    if (!audio) return;
    if (playing === s.id) return stop();
    audio.src = s.preview; setPlaying(s.id);
    audio.play().catch((error: Error) => { if (error.name === "AbortError") return; setPlaying(""); setProblem("This one can't be played here, but you can still use it."); });
  }
  const choose = (s: Song) => { stop(); setOpen(false); onChange({ id: s.id, title: s.title, artist: s.artist, volume: music?.volume ?? 100, own: music?.own ?? 100 }); };

  return (
    <div>
      <span className="label">Music (optional)</span>
      {/* A song has no words to read along, and it is only a try-out. */}
      <audio ref={player} onEnded={() => setPlaying("")} className="hidden" />
      {music && <div className="mb-3 grid gap-3 rounded-md border border-signal p-3">
        <div className="flex items-center gap-3"><p className="min-w-0 flex-1"><span className="block truncate font-medium">{music.title}</span><span className="block truncate text-sm text-low">{music.artist}</span></p><button type="button" className="link text-sm text-muted" onClick={() => onChange(undefined)}>Remove<span className="sr-only"> the music</span></button></div>
        <Volume label="Song" value={music.volume} onChange={(volume) => onChange({ ...music, volume })} />
        <Volume label="Video's own sound" value={music.own} onChange={(own) => onChange({ ...music, own })} />
        <p className="text-sm text-low">The song plays from its start. Instagram doesn&apos;t let other apps choose a part of it, and you hear the mix only once it is posted.</p>
      </div>}
      {!open ? <button type="button" className="btn btn-small" onClick={() => { setOpen(true); if (!found) void look(); }}>{music ? "Choose another song" : "Choose from Instagram's library"}</button> : (
        <div className="rounded-md border border-line p-3">
          <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {(["music", "original_sound"] as const).map((k) => <label key={k} className="flex items-center gap-2"><input type="radio" name="song-kind" className="size-4 accent-signal" checked={kind === k} onChange={() => { setKind(k); void look(k); }} />{k === "music" ? "Songs" : "Original sounds"}</label>)}
            <button type="button" className="link ml-auto text-muted" onClick={() => { stop(); setOpen(false); }}>Close</button>
          </div>
          <div className="flex flex-wrap gap-2"><input type="search" aria-label="Song or singer" placeholder="Song or singer" maxLength={100} className="field min-w-0 flex-1 basis-40" value={words} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void look(); } }} /><button type="button" className="btn" disabled={busy} onClick={() => look()}>{busy ? "Searching…" : "Search"}</button></div>
          <div aria-live="polite" className="mt-3 text-sm">{problem && <p className="text-warn">{problem}</p>}{found && !busy && <p className="text-muted">{found.songs.length ? found.title : "Nothing found. Try other words."}</p>}</div>
          {found && found.songs.length > 0 && <ul className={`thin-scroll mt-2 grid max-h-80 gap-px overflow-y-auto border border-line bg-line ${busy ? "opacity-50" : ""}`}>{found.songs.map((s) => (
            <li key={s.id} className="flex items-center gap-3 bg-surface p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {s.picture ? <img src={s.picture} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-11 shrink-0 rounded object-cover" /> : <span className="size-11 shrink-0 rounded bg-raised" />}
              <p className="min-w-0 flex-1"><span className="block truncate font-medium">{s.title}</span><span className="block truncate text-sm text-low">{[s.artist, s.seconds ? long(s.seconds) : ""].filter(Boolean).join(", ")}</span></p>
              {s.preview && <button type="button" className="link text-sm" aria-label={`${playing === s.id ? "Stop" : "Play"} ${s.title}`} onClick={() => play(s)}>{playing === s.id ? "Stop" : "Play"}</button>}
              <button type="button" className="btn btn-small" aria-label={`Use ${s.title}`} onClick={() => choose(s)}>Use</button>
            </li>
          ))}</ul>}
        </div>
      )}
    </div>
  );
}
const Volume = ({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) => (
  <label className="grid grid-cols-[minmax(0,1fr)_2rem] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)_2rem]"><span className="col-span-2 sm:col-span-1">{label}</span><input type="range" min={1} max={100} className="w-full accent-signal" value={value} onChange={(e) => onChange(Number(e.target.value))} /><span className="text-right font-mono text-xs text-low">{value}</span></label>
);
