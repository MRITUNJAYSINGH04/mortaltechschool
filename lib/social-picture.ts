/** Instagram only takes JPEG, from 320 to 1440 wide. This turns any picture into one in the browser, and trims it to the shape it gets. */
import { PLAIN, plan, type Frame } from "./carousel.ts";
import { LOOKS, type Look } from "./looks.ts";

const canvasOf = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width: Math.round(width), height: Math.round(height) });
const jpegOf = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
const open = (file: Blob) => createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);

/** `ratio` is width divided by height. Without it the picture keeps its own shape. */
export async function toJpeg(file: File, ratio: number | null, frame: Frame = PLAIN, look: Look = "none"): Promise<File> {
  const picture = await open(file);
  if (!picture) return file;
  const { width, height, from, to } = plan(picture.width, picture.height, ratio, frame);
  const wide = Math.min(1440, Math.max(320, width)), scale = wide / width, canvas = canvasOf(wide, height * scale), draw = canvas.getContext("2d")!;
  draw.fillStyle = frame.whole ? frame.colour : "#fff"; draw.fillRect(0, 0, canvas.width, canvas.height); // see-through parts would turn black
  if (LOOKS[look].css) draw.filter = LOOKS[look].css;
  draw.drawImage(picture, from.x, from.y, from.width, from.height, to.x * scale, to.y * scale, to.width * scale, to.height * scale);
  picture.close();
  const blob = await jpegOf(canvas, 0.92);
  return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}

/** A light copy to show on the page, so twenty photos from a phone don't fill its memory. Also says how big the picture really is. */
export async function lightCopy(file: File): Promise<{ look: string; width?: number; height?: number }> {
  const picture = await open(file);
  if (!picture) return { look: URL.createObjectURL(file) };
  const { width, height } = picture, scale = Math.min(1, 1080 / Math.max(width, height)), canvas = canvasOf(Math.max(1, width * scale), Math.max(1, height * scale)), draw = canvas.getContext("2d")!;
  draw.fillStyle = "#fff"; draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return { look: URL.createObjectURL((await jpegOf(canvas, 0.85)) ?? file), width, height };
}
