/* Admin: the pop-up that shows a post page by page, as Instagram will. Drag pages into order, choose their shape, and pick the part of each picture that shows. */
"use client";

import { type CSSProperties, useEffect, useRef, useState, type ChangeEvent, type PointerEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { fitsInstagram, LONGEST_ALT, MOST_PAGES, PLAIN, ratioOf, SHAPES, type Frame, type Shape } from "@/lib/carousel";
import { Dialog } from "../dialog";
import { Icon } from "../ui";
import type { PostFile } from "./post-media";

type Part = { frame?: Frame; alt?: string; tags?: string };
type Props = {
  ref: RefObject<HTMLDialogElement | null>; media: PostFile[]; keyOf: (m: PostFile) => string; shape: Shape; ratio: number | null; /** The filter that is on, as CSS. */ look: string;
  onShape: (shape: Shape) => void; onMove: (from: string, to: string | number) => void; onSort: () => void; onChange: (key: string, part: Part) => void; onRemove: (m: PostFile) => void; onAdd: (event: ChangeEvent<HTMLInputElement>) => void; onClose: () => void;
};
const isVideo = (m: PostFile) => m.type.startsWith("video/");

/** One page, cut the way it will be posted. Nothing is uploaded for this: the browser only shows less of the picture. */
function Page({ file: m, ratio, trims }: { file: PostFile; ratio: number; trims: boolean }) {
  const src = m.source ?? m.preview, { x, y, zoom, whole, colour } = m.frame ?? PLAIN, show = whole || !trims ? "object-contain" : "object-cover";
  return (
    <span className="relative block w-full overflow-hidden bg-black" style={{ aspectRatio: ratio, ...(whole && { background: colour }) }}>
      {!src ? <span className="absolute inset-0 grid place-items-center p-1 text-center text-xs text-muted">One moment…</span>
        : isVideo(m) ? <video src={src} muted playsInline preload="metadata" tabIndex={-1} className={`pointer-events-none absolute inset-0 size-full ${show}`} />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={src} alt="" draggable={false} className={`pointer-events-none absolute inset-0 size-full ${show}`} style={whole || !trims ? { filter: "var(--look)" } : { filter: "var(--look)", objectPosition: `${x * 100}% ${y * 100}%`, transform: `scale(${zoom})`, transformOrigin: `${x * 100}% ${y * 100}%` }} />}
    </span>
  );
}

export function CarouselGrid({ ref, media, keyOf, shape, ratio, look, onShape, onMove, onSort, onChange, onRemove, onAdd, onClose }: Props) {
  const [chosen, setChosen] = useState<string | null>(null), [dragging, setDragging] = useState<string | null>(null), [said, setSaid] = useState("");
  const held = useRef<{ key: string; x: number; y: number; going: boolean } | null>(null), dropped = useRef(false);
  const only = media.length === 1 ? media[0] : undefined, at = media.findIndex((m) => keyOf(m) === chosen), open = only ?? media[at], page = only ? 0 : at;
  // Without trimming, Instagram still gives every page the shape of the first one.
  const first = media[0], tile = ratio ?? fitsInstagram(ratioOf(first?.natural ?? first) ?? 1), trims = ratio !== null || shape === "page1";
  const tell = (from: number, to: number) => setSaid(`Page ${from + 1} is now page ${to + 1}`);
  // Nothing left to arrange.
  useEffect(() => { if (!media.length && ref.current?.open) ref.current.close(); }, [media.length, ref]);

  function press(e: PointerEvent<HTMLUListElement>) {
    const target = e.target as Element, key = target.closest<HTMLElement>("[data-page]")?.dataset.page;
    dropped.current = false;
    // With a finger only the handle moves a page, so the rest still scrolls.
    if (!key || e.button || target.closest("[data-step]") || (e.pointerType !== "mouse" && !target.closest("[data-grip]"))) return;
    held.current = { key, x: e.clientX, y: e.clientY, going: false };
  }
  function drag(e: PointerEvent<HTMLUListElement>) {
    const h = held.current;
    if (!h) return;
    if (!h.going) {
      if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 6) return;
      h.going = true; e.currentTarget.setPointerCapture(e.pointerId); setDragging(h.key);
    }
    const box = ref.current!.getBoundingClientRect();
    if (e.clientY > box.bottom - 60) ref.current!.scrollBy(0, 14); else if (e.clientY < box.top + 60) ref.current!.scrollBy(0, -14);
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-page]")?.dataset.page;
    if (over && over !== h.key) flushSync(() => onMove(h.key, over));
  }
  function drop() {
    const h = held.current;
    held.current = null;
    if (!h?.going) return;
    // Only the click that belongs to this drop is ignored, not the next one.
    dropped.current = true; setTimeout(() => { dropped.current = false; }); setDragging(null);
    setSaid(`Dropped as page ${media.findIndex((m) => keyOf(m) === h.key) + 1}`);
  }
  const step = (button: HTMLElement, m: PostFile, i: number, to: number) => { flushSync(() => { onMove(keyOf(m), to); tell(i, to); }); button.focus(); };

  return (
    <Dialog ref={ref} wide stay title={open && !only ? `Page ${page + 1} of ${media.length}` : only ? "Trim" : "Arrange the pages"} onClose={() => { setChosen(null); onClose(); }}>
      <div className="contents" style={{ "--look": look } as CSSProperties}>
      <p role="status" className="sr-only">{said}</p>
      {open ? <Editor key={keyOf(open)} file={open} ratio={tile} trims={trims} onChange={(part) => onChange(keyOf(open), part)}
        top={<ShapePicker shape={shape} onShape={onShape} />}
        foot={only ? <button type="button" className="btn btn-main" onClick={() => ref.current?.close()}>Done</button> : (
          <>
            <button type="button" className="btn btn-main" onClick={() => setChosen(null)}>All pages</button>
            <button type="button" className="btn" disabled={page === 0} onClick={() => setChosen(keyOf(media[page - 1]!))}>Previous</button>
            <button type="button" className="btn" disabled={page === media.length - 1} onClick={() => setChosen(keyOf(media[page + 1]!))}>Next</button>
            <label className="flex items-center gap-2 text-sm text-muted">Move to page<select className="field w-20" value={page} onChange={(e) => onMove(keyOf(open), Number(e.target.value))}>{media.map((m, i) => <option key={keyOf(m)} value={i}>{i + 1}</option>)}</select></label>
            <button type="button" className="link text-muted" onClick={() => { setChosen(null); onRemove(open); }}>Remove this page</button>
          </>
        )} /> : (
        <>
          <p className="-mt-2 mb-4 text-muted">This is how it will go out. Drag a page by its dots, or use the arrows. Press a picture to trim it, describe it or tag people.</p>
          <div className="mb-5 flex flex-wrap items-end gap-3 max-sm:[&>label:first-child]:basis-full">
            <ShapePicker shape={shape} onShape={onShape} />
            <button type="button" className="btn max-sm:px-3 max-sm:text-sm" onClick={onSort}>Sort by file name</button>
            <label className="btn max-sm:px-3 max-sm:text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-signal">Add more<input type="file" multiple accept="image/*,video/mp4,video/quicktime" className="sr-only" onChange={onAdd} /></label>
          </div>
          <ul className="grid select-none grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5" onPointerDown={press} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onClickCapture={(e) => { if (dropped.current) { dropped.current = false; e.stopPropagation(); } }}>
            {media.map((m, i) => (
              <li key={keyOf(m)} data-page={keyOf(m)} className={`min-w-0 self-start overflow-hidden rounded-md border bg-canvas ${dragging === keyOf(m) ? "border-signal opacity-60" : i >= MOST_PAGES ? "border-warn" : "border-line"}`}>
                <button type="button" className={`relative block w-full ${dragging ? "cursor-grabbing" : "cursor-pointer"}`} onClick={() => setChosen(keyOf(m))} aria-label={`Page ${i + 1}: ${m.name}. Open it`}>
                  <Page file={m} ratio={tile} trims={trims} />
                  <span className="absolute left-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-canvas/85 font-mono text-sm font-semibold">{i + 1}</span>
                  {i === 0 && <span className="absolute bottom-1.5 right-1.5 rounded bg-signal px-1.5 py-0.5 text-xs font-semibold text-canvas">Cover</span>}
                  {isVideo(m) && <span className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-canvas/85"><Icon name="play" className="size-4" /></span>}
                  {m.failed && <span className="absolute inset-x-0 bottom-0 bg-canvas/90 p-1 text-xs text-warn">Not uploaded</span>}
                </button>
                <span className="flex items-stretch justify-between">
                  <button type="button" data-step disabled={i === 0} onClick={(e) => step(e.currentTarget, m, i, i - 1)} className="h-10 min-w-0 flex-1 text-muted hover:bg-raised hover:text-ink disabled:opacity-25" aria-label={`Move page ${i + 1} one place earlier`}><Icon name="chevron" className="m-auto size-[18px] rotate-90" /></button>
                  <span data-grip title="Drag to move" className="grid h-10 flex-1 cursor-grab touch-none place-items-center text-low hover:bg-raised"><svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">{[3, 8, 13].flatMap((y) => [5, 11].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}</svg></span>
                  <button type="button" data-step disabled={i === media.length - 1} onClick={(e) => step(e.currentTarget, m, i, i + 1)} className="h-10 min-w-0 flex-1 text-muted hover:bg-raised hover:text-ink disabled:opacity-25" aria-label={`Move page ${i + 1} one place later`}><Icon name="chevron" className="m-auto size-[18px] -rotate-90" /></button>
                </span>
              </li>
            ))}
          </ul>
          <div className="sticky bottom-0 -mx-5 -mb-5 mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line bg-surface px-5 py-4 sm:-mx-6 sm:-mb-6 sm:px-6">
            <button type="button" className="btn btn-main" onClick={() => ref.current?.close()}>Done</button>
            <p className={media.length > MOST_PAGES ? "text-warn" : "text-muted"}>{media.length > MOST_PAGES ? `Instagram takes up to ${MOST_PAGES} pages. Take out ${media.length - MOST_PAGES}.` : `${media.length} of ${MOST_PAGES} pages`}</p>
          </div>
        </>
      )}
      </div>
    </Dialog>
  );
}

const ShapePicker = ({ shape, onShape }: { shape: Shape; onShape: (shape: Shape) => void }) => (
  <label><span className="label">Shape</span><select className="field" value={shape} onChange={(e) => onShape(e.target.value as Shape)}>{(Object.keys(SHAPES) as Shape[]).map((s) => <option key={s} value={s}>{SHAPES[s]}</option>)}</select></label>
);

const between = (n: number) => Math.min(1, Math.max(0, n));
function Editor({ file: m, ratio, trims, top, foot, onChange }: { file: PostFile; ratio: number; trims: boolean; top: React.ReactNode; foot: React.ReactNode; onChange: (part: Part) => void }) {
  const from = useRef<{ x: number; y: number; frame: Frame } | null>(null), frame = m.frame ?? PLAIN, own = ratioOf(m.natural ?? m), set = (part: Partial<Frame>) => onChange({ frame: { ...frame, ...part } });
  const picture = !isVideo(m), moves = picture && trims && !frame.whole;
  /** How much of the picture is hidden, in widths and heights of the box. Nothing hidden means nothing to move. */
  const spare = { x: Math.max(1, (own ?? ratio) / ratio) * frame.zoom - 1, y: Math.max(1, ratio / (own ?? ratio)) * frame.zoom - 1 };
  function drag(e: PointerEvent<HTMLDivElement>) {
    const start = from.current;
    if (!start) return;
    const box = e.currentTarget.getBoundingClientRect(), move = (by: number, side: number, room: number, now: number) => (room > 0.005 ? between(now - by / side / room) : now);
    set({ x: move(e.clientX - start.x, box.width, spare.x, start.frame.x), y: move(e.clientY - start.y, box.height, spare.y, start.frame.y) });
  }
  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <div className={`mx-auto w-full overflow-hidden rounded-md border border-line ${ratio < 1 ? "max-w-80" : "max-w-md"} ${moves ? "cursor-move touch-none select-none" : ""}`}
        onPointerDown={(e) => { if (!moves) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, y: e.clientY, frame }; }} onPointerMove={drag} onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}>
        <Page file={m} ratio={ratio} trims={trims} />
      </div>
      <div className="grid min-w-0 gap-4">
        {top}
        {!picture ? <p className="text-sm text-muted">Instagram trims a video to the same shape as the other pages, from the middle.</p> : (
          <>
            {trims && <>
              {moves && <p className="text-sm text-muted">Drag the picture to choose the part that shows.</p>}
              {moves && <Slider label="Zoom" min={1} max={3} value={frame.zoom} onChange={(zoom) => set({ zoom })} />}
              {moves && spare.x > 0.005 && <Slider label="Left to right" value={frame.x} onChange={(x) => set({ x })} />}
              {moves && spare.y > 0.005 && <Slider label="Top to bottom" value={frame.y} onChange={(y) => set({ y })} />}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-signal" checked={frame.whole} onChange={(e) => set({ whole: e.target.checked })} />Show the whole picture</label>
                {frame.whole && <label className="flex items-center gap-2 text-muted">Colour around it<input type="color" className="size-9 cursor-pointer rounded border border-line bg-transparent" value={frame.colour} onChange={(e) => set({ colour: e.target.value })} /></label>}
              </div>
            </>}
            <label><span className="label">Tag people (optional)</span><input className="field" maxLength={600} placeholder="@name, @name" autoCapitalize="none" spellCheck={false} value={m.tags ?? ""} onChange={(e) => onChange({ tags: e.target.value })} /><span className="mt-1 block text-sm text-low">For Instagram. Their accounts have to be public.</span></label>
            <label><span className="label">What is in the picture (optional)</span><textarea rows={2} className="field" maxLength={LONGEST_ALT} value={m.alt ?? ""} onChange={(e) => onChange({ alt: e.target.value })} /><span className="mt-1 block text-sm text-low">Read aloud to people who can&apos;t see it, and it helps people find the post.</span></label>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5 md:col-span-2">{foot}</div>
    </div>
  );
}
const Slider = ({ label, value, min = 0, max = 1, onChange }: { label: string; value: number; min?: number; max?: number; onChange: (value: number) => void }) => (
  <label className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-3 text-sm"><span>{label}</span><input type="range" min={min} max={max} step={0.01} className="w-full accent-signal" value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
);
