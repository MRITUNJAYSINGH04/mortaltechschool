/* Makes a copy of a video in the browser that meets Instagram's rules: at most 1080p, not too heavy, and with its index at the front. Nothing is sent anywhere while it works. */
import { LOOKS, type Look } from "./looks.ts";
import { INSTAGRAM_MOST, INSTAGRAM_WIDEST } from "./social-rules.ts";

/** Instagram makes every video far lighter itself, so more than this is only weight. */
const LONGEST = 1920, AUDIO = 128_000, GOOD = 4_000_000, MB = 1024 * 1024;
/** Up to LIGHT, Instagram fetches the file itself, which is its ordinary way. Above HEAVY, Meta says an upload may fail. */
export const LIGHT = 48 * MB, HEAVY = 190 * MB;
/** How many bits a second fit into `bytes`, with a little left over. */
export const bitrateFor = (bytes: number, seconds: number) => Math.round(Math.min(12_000_000, Math.max(300_000, ((bytes * 8) / seconds) * 0.9 - AUDIO)));
/** Even numbers, because video can't have half a pixel pair. */
export function sizeFor(width: number, height: number) {
  const scale = Math.min(1, LONGEST / Math.max(width, height)), even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}

/** How many bytes the copy may have. A short video fits into LIGHT and still looks good. A long one needs more. */
export const roomFor = (seconds: number) => (bitrateFor(LIGHT, seconds) >= GOOD ? LIGHT : HEAVY);

export type Seen = { size: number; width?: number | null; height?: number | null; seconds?: number | null; front?: boolean };
/** What has to happen before Instagram takes it well. "must": it would be refused. "better": it may work as it is, but lighter is safer. "tidy": only the index moves to the front, and the picture stays as it is. */
export function fitOf({ size, width, seconds, front = true }: Seen): "fine" | "tidy" | "better" | "must" {
  const bits = seconds ? (size * 8) / seconds : 0;
  if ((width ?? 0) > INSTAGRAM_WIDEST || size > INSTAGRAM_MOST || bits > 25_000_000) return "must";
  if (size > HEAVY || (size > LIGHT && seconds && roomFor(seconds) === LIGHT)) return "better";
  return front ? "fine" : "tidy";
}
/** Whether the index of an MP4 or MOV comes before the pictures. Instagram asks for that, and most cameras and editors do it the other way round. */
export async function indexFirst(file: Blob): Promise<boolean> {
  for (let at = 0, n = 0; at + 8 <= file.size && n < 50; n++) {
    const head = new DataView(await file.slice(at, at + 16).arrayBuffer()), name = String.fromCharCode(...[4, 5, 6, 7].map((i) => head.getUint8(i)));
    if (name === "moov") return true;
    if (name === "mdat") return false;
    const size = head.getUint32(0) === 1 && head.byteLength === 16 ? Number(head.getBigUint64(8)) : head.getUint32(0);
    if (size < 8) break;
    at += size;
  }
  return true; // not that kind of file, so there is nothing to move
}

/** How wide and how long a video is, read from the file itself. The browser can't say it for a kind of video it doesn't play. */
export async function readVideo(file: Blob): Promise<{ width: number; height: number; seconds: number } | null> {
  const { ALL_FORMATS, BlobSource, Input } = await import("mediabunny"), input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  try {
    const track = await input.getPrimaryVideoTrack();
    return track && { width: track.displayWidth, height: track.displayHeight, seconds: await input.computeDuration() };
  } catch { return null; } finally { input.dispose(); }
}

/** With `same`, the pictures and the sound are kept exactly, and only packed again. With a `look`, every picture of the video gets that filter. */
export async function shrinkVideo(file: File, same: boolean, onProgress: (percent: number) => void, signal: AbortSignal, look: Look = "none"): Promise<{ ok: true; file: File } | { ok: false; message: string }> {
  const no = (message: string) => ({ ok: false as const, message });
  if (!same && !("VideoEncoder" in window)) return no("This browser can't make videos smaller. Use Chrome or Edge on a computer.");
  // Loaded only when it is needed, because it is big.
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output } = await import("mediabunny");
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return no("There is no video in this file.");
    const target = new BufferTarget(), seconds = await input.computeDuration(), size = sizeFor(track.displayWidth, track.displayHeight), sound = await input.getPrimaryAudioTrack();
    const quick = same ? false : (await track.computePacketStats(200)).averagePacketRate > 61;
    const css = LOOKS[look].css, canvas = css ? new OffscreenCanvas(size.width, size.height) : null, draw = canvas?.getContext("2d");
    if (draw) draw.filter = css;
    const conversion = await Conversion.init({
      input, output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }), tracks: "primary",
      video: same ? {} : { codec: "avc", bitrate: bitrateFor(roomFor(seconds), seconds), ...size, ...(quick && { frameRate: 60 }), fit: "fill", forceTranscode: true, ...(canvas && draw && { process: (sample) => { sample.draw(draw, 0, 0, size.width, size.height); return canvas; } }) },
      // Kept as it is when it already is AAC that Instagram takes.
      audio: { codec: "aac", ...(sound && sound.sampleRate > 48_000 && { sampleRate: 48_000 }), ...(sound && sound.numberOfChannels > 2 && { numberOfChannels: 2 }) },
    });
    if (!conversion.isValid || conversion.discardedTracks.length) return no("This browser can't read this kind of video. Save it as an ordinary MP4 first.");
    conversion.onProgress = (part) => onProgress(Math.min(99, Math.floor(part * 100)));
    const stop = () => void conversion.cancel();
    signal.addEventListener("abort", stop);
    await conversion.execute().finally(() => signal.removeEventListener("abort", stop));
    if (!target.buffer || target.buffer.byteLength > INSTAGRAM_MOST) return no("The smaller copy is still too big. Make the video shorter.");
    return { ok: true, file: new File([target.buffer], `${file.name.replace(/\.\w+$/, "")}${same ? "" : css ? `-${look}` : "-smaller"}.mp4`, { type: "video/mp4" }) };
  } catch (error) {
    if (signal.aborted) return no("Stopped.");
    console.error("The video couldn't be made smaller:", error);
    return no("The video couldn't be made smaller. Save it as an ordinary MP4 first.");
  } finally { input.dispose(); }
}
