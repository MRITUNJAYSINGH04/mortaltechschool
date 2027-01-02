/* Admin: one picture or video in a post that is being written. It shows at once, while it is still uploading. */
"use client";

import { useState } from "react";
import type { Cut, Frame } from "@/lib/carousel";
import type { PostMedia } from "@/lib/social";
import { fileSize } from "@/lib/upload";

/** `state` says what is still happening to it, and `failed` why it stopped. Without both it is ready to post. `local` stays the same when the file gets its real ID, so a video that is playing plays on.
 *  `raw` is a video before any filter. For pictures, `source` is the picture before trimming and `natural` its size, `frame` is what the owner chose to show, and `cut` how the uploaded copy was made. */
export type PostFile = PostMedia & { local?: string; preview?: string; state?: string; percent?: number; failed?: string; source?: string; raw?: string; natural?: { width: number; height: number }; frame?: Frame; cut?: Cut; alt?: string; tags?: string };
const long = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function PostMediaTile({ file, page, look, onFit, onRemove, onRetry }: { file: PostFile; page?: number; /** A filter that is being tried out, as CSS. */ look?: string; onFit?: () => void; onRemove: () => void; onRetry: () => void }) {
  // A filter is tried on the file as it was, so two never lie on top of each other.
  const m = look === undefined ? file : { ...file, preview: file.source ?? file.raw ?? file.preview };
  const [blind, setBlind] = useState(""), video = m.type.startsWith("video/"), hidden = !m.preview || blind === m.preview;
  return (
    <li className="relative min-w-0 overflow-hidden rounded-md border border-line bg-canvas">
      {page && <span className="absolute left-2 top-2 z-10 grid size-7 place-items-center rounded-full bg-canvas/85 font-mono text-sm font-semibold"><span className="sr-only">Page </span>{page}</span>}
      {hidden ? <p className="grid aspect-square place-items-center p-4 text-center text-sm text-muted">{m.preview && video ? "This browser can't show this video, but it can still be posted." : "Getting the preview…"}</p>
        : video ? <video src={m.preview} controls playsInline preload="metadata" aria-label={m.name} className="max-h-[30rem] w-full bg-black object-contain" style={{ filter: look || undefined }} onError={() => setBlind(m.preview!)} />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={m.preview} alt={m.name} className="max-h-[30rem] w-full object-contain" style={{ filter: look || undefined }} />}
      <div className="grid gap-1.5 border-t border-line p-3 text-sm">
        <p className="truncate" title={m.name}>{m.name}</p>
        {m.failed ? <p role="alert" className="text-warn">{m.failed}</p> : m.state ? (
          <div><p className="text-muted">{m.state}{m.percent !== undefined && `: ${m.percent}%`}</p><div role="progressbar" aria-label={m.name} aria-valuenow={m.percent ?? 0} aria-valuemin={0} aria-valuemax={100} className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-raised"><div className="h-full bg-signal transition-[width]" style={{ width: `${m.percent ?? 0}%` }} /></div></div>
        ) : <p className="text-low"><span className="text-ok">Ready</span>, {fileSize(m.size)}{m.seconds ? `, ${long(m.seconds)}` : ""}</p>}
        {onFit && <button type="button" className="btn btn-small btn-main justify-self-start" onClick={onFit}>Make it fit Instagram</button>}
        <p className="flex gap-4">{m.failed && <button type="button" className="link" onClick={onRetry}>Try again</button>}<button type="button" className="link text-muted" onClick={onRemove}>Remove<span className="sr-only"> {m.name}</span></button></p>
      </div>
    </li>
  );
}
