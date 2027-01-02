/* Admin: chooses a filter for the pictures and videos of a post. It shows at once, and is only worked into the files when it is used. */
import { LOOKS, type Look } from "@/lib/looks";

export function LookPicker({ look, used, video, onTry, onUse }: { look: Look; used: Look; video: boolean; onTry: (look: Look) => void; onUse: () => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="label">Filter (optional)</legend>
      <div className="flex flex-wrap gap-2">{(Object.keys(LOOKS) as Look[]).map((l) => (
        <label key={l} className="cursor-pointer rounded-full border border-line px-3.5 py-2 text-sm transition-colors hover:bg-raised has-checked:border-signal has-checked:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-signal"><input type="radio" name="look" className="sr-only" checked={look === l} onChange={() => onTry(l)} />{LOOKS[l].name}</label>
      ))}</div>
      {look !== used ? <div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" className="btn btn-small btn-main" onClick={onUse}>{look === "none" ? "Take the filter off" : "Use this filter"}</button><span className="text-sm text-muted">{video ? "The video is made again with it, which takes about a minute." : "You see how it will look above."}</span></div>
        : <p className="mt-2 text-sm text-low">{used === "none" ? "Press one to see it on your post." : `${LOOKS[used].name} is on.`} These are our own filters. Instagram keeps its own inside its app.</p>}
    </fieldset>
  );
}
