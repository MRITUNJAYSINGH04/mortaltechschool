/* A post with several pages (a carousel): the order, the shape of the pages, and which part of each picture shows. Used by the pop-up that arranges them, and checked in tests. */

import type { Insta } from "./insta.ts";
import type { Look } from "./looks.ts";

/** Which part of a picture shows. `x` and `y` go from 0 (left, top) to 1 (right, bottom). With `whole` nothing is cut off, and the rest is filled with `colour`. */
export type Frame = { x: number; y: number; zoom: number; whole: boolean; colour: string };
export const PLAIN: Frame = { x: 0.5, y: 0.5, zoom: 1, whole: false, colour: "#000000" };
export type Shape = "page1" | "tall" | "square" | "wide" | "none";
export const SHAPES: Record<Shape, string> = { page1: "Same as page 1", tall: "Tall (4:5)", square: "Square (1:1)", wide: "Wide (1.91:1)", none: "Don't trim" };

/** Meta's own limits for one post, the same for every app. */
export const MOST_PAGES = 20, MOST_TOGETHER = 3, MOST_TAGS = 20, LONGEST_ALT = 1000;
const TALLEST = 0.8, WIDEST = 1.91;
export const fitsInstagram = (ratio: number) => Math.min(WIDEST, Math.max(TALLEST, ratio));

type Size = { width?: number | null; height?: number | null };
export const ratioOf = (s: Size | undefined) => (s?.width && s.height ? s.width / s.height : null);
/** The shape every page gets: width divided by height. Empty means the pictures stay as they are. Instagram gives all pages the shape of the first one, so it can't differ from page to page. */
export const shapeOf = (shape: Shape, first: Size | undefined): number | null => {
  if (shape === "none") return null;
  if (shape === "page1") { const own = ratioOf(first); return own && fitsInstagram(own); }
  return { tall: TALLEST, square: 1, wide: WIDEST }[shape];
};

export type Cut = { ratio: number | null; frame: Frame; look?: Look };
const same = (a: number, b: number) => Math.abs(a - b) / b < 0.012;
/** Whether a picture has to be made again: `had` is how it was made last time, and `own` is its shape before any trimming. */
export function differs(had: Cut, want: Cut, own: number | null) {
  const a = had.ratio ?? own, b = want.ratio ?? own;
  return (a !== null && b !== null && !same(a, b)) || JSON.stringify(had.frame) !== JSON.stringify(want.frame) || (had.look ?? "none") !== (want.look ?? "none");
}

/** Where to take the picture from and where to put it, in pixels. */
export function plan(width: number, height: number, ratio: number | null, frame: Frame) {
  const shape = ratio ?? width / height, all = { x: 0, y: 0, width, height };
  if (frame.whole) {
    const wide = Math.max(width, height * shape), high = wide / shape;
    return { width: wide, height: high, from: all, to: { x: (wide - width) / 2, y: (high - height) / 2, width, height } };
  }
  const w = Math.min(width, height * shape) / frame.zoom, h = w / shape;
  return { width: w, height: h, from: { x: (width - w) * frame.x, y: (height - h) * frame.y, width: w, height: h }, to: { x: 0, y: 0, width: w, height: h } };
}

export function moved<T>(list: T[], from: number, to: number): T[] {
  if (from === to || !(from in list) || to < 0 || to >= list.length) return list;
  const out = [...list], [one] = out.splice(from, 1);
  out.splice(to, 0, one!);
  return out;
}
const names = new Intl.Collator("en", { numeric: true });
/** 2.jpg comes before 10.jpg. */
export const byName = <T extends { name: string }>(list: T[]) => [...list].sort((a, b) => names.compare(a.name, b.name));

/** What goes with a post besides its caption. `pages` is kept by file, and `insta` is for Instagram alone. */
export type Extras = { pages?: Record<string, { alt?: string; tags?: string[] }>; together?: string[]; insta?: Insta };
export const HANDLE = /^[a-z0-9._]{1,30}$/i;
/** "@one, two" becomes one and two. */
export const handles = (text: string) => [...new Set(text.split(/[\s,]+/).map((n) => n.replace(/^@/, "")).filter(Boolean))];
/** Instagram wants a place for each name on a picture. They go side by side near the bottom, where they cover least. */
export const tagged = (tags: string[]) => tags.map((username, i) => ({ username, x: Number(((i % 4 + 1) / (Math.min(4, tags.length) + 1)).toFixed(3)), y: Number((0.9 - Math.floor(i / 4) * 0.12).toFixed(3)) }));
