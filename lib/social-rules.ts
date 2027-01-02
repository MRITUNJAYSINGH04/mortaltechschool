/* What each platform accepts in a post. */
import { HANDLE, MOST_PAGES, MOST_TAGS, MOST_TOGETHER, type Extras } from "./carousel.ts";
import { instaProblems } from "./insta.ts";
import type { Platform, PostMedia } from "./social.ts";

/** What each platform accepts, so a mistake shows while writing and not after posting. Used in the browser and again on the server. */
type Draft = { title: string; caption: string; link?: string; extras?: Extras; media: Pick<PostMedia, "type" | "size" | "width" | "height" | "seconds">[] };
/** The caption as it goes out: the link is added underneath when the text doesn't have it already. */
export const withLink = ({ caption, link }: { caption: string; link?: string }) => [caption, link && !caption.includes(link) ? link : ""].filter(Boolean).join("\n\n");
/** Instagram's own limit, the same for every app. */
export const INSTAGRAM_MOST = 300 * 1024 * 1024;
export const TOO_BIG = "Instagram takes videos up to 300 MB.";
/** Also Instagram's own. A 4K video is wider than this, and then it only says "Request processing failed". */
export const INSTAGRAM_WIDEST = 1920;
export const TOO_WIDE = "This video is too big for Instagram, which takes up to 1920 pixels across (4K is more).";
const isVideo = (m: { type: string }) => m.type.startsWith("video/");

/** YouTube counts bytes, and a Hindi letter or an emoji takes three or four. */
export const fitsYouTube = (text: string) => new TextEncoder().encode(text).length <= 5000;
export const LONG_DESCRIPTION = "YouTube descriptions can be up to 5,000 characters, and Hindi letters count as three.";

export function problemsFor(platform: Platform, { title, caption, link, media, extras }: Draft): string[] {
  const out: string[] = [], videos = media.filter(isVideo), pictures = media.length - videos.length;
  if (platform === "instagram") {
    const story = Boolean(extras?.insta?.story);
    if (!media.length) out.push("Instagram needs a picture or a video.");
    out.push(...instaProblems(extras?.insta, media, caption));
    if (media.length > MOST_PAGES) out.push(`Instagram takes up to ${MOST_PAGES} pages in one post.`);
    if (!story && caption.length > 2200) out.push("Instagram captions can be up to 2,200 characters.");
    if (!story && (caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 30) out.push("Instagram allows up to 30 hashtags.");
    if (media.some((m) => m.type.startsWith("image/") && m.type !== "image/jpeg")) out.push("Instagram only takes JPEG pictures.");
    if (!story && media.some((m) => !isVideo(m) && m.width && m.height && (m.width / m.height < 0.795 || m.width / m.height > 1.92))) out.push("Instagram pictures have to be between 4:5 (tall) and 1.91:1 (wide). Press \"Arrange and trim\" to fix it.");
    if (videos.some((v) => v.size > INSTAGRAM_MOST)) out.push(TOO_BIG);
    if (videos.some((v) => (v.width ?? 0) > INSTAGRAM_WIDEST)) out.push(TOO_WIDE);
    if (!story && videos.some((v) => v.seconds && (v.seconds < 3 || v.seconds > 900))) out.push("Instagram reels have to be between 3 seconds and 15 minutes.");
    const together = extras?.together ?? [], tags = Object.values(extras?.pages ?? {}).map((p) => p.tags ?? []), odd = [...together, ...tags.flat()].find((n) => !HANDLE.test(n));
    if (odd) out.push(`"${odd.slice(0, 40)}" isn't an Instagram name. Use letters, numbers, dots and underscores.`);
    if (together.length > MOST_TOGETHER) out.push(`Instagram lets you share a post with up to ${MOST_TOGETHER} people.`);
    if (tags.some((t) => t.length > MOST_TAGS)) out.push(`Tag up to ${MOST_TAGS} people on one picture.`);
  }
  if (platform === "facebook") {
    if (!media.length && !caption.trim()) out.push("Write something for Facebook.");
    if (videos.length && media.length > 1) out.push("Facebook takes one video, or several pictures, but not both.");
  }
  if (platform === "youtube") {
    if (videos.length !== 1 || pictures) out.push("YouTube takes one video and nothing else.");
    if (!title.trim()) out.push("YouTube needs a title.");
    if (title.length > 100) out.push("YouTube titles can be up to 100 characters.");
    if (!fitsYouTube(withLink({ caption, link }))) out.push(LONG_DESCRIPTION);
  }
  if (platform === "linkedin") {
    if (!caption.trim()) out.push("Write something for LinkedIn.");
    if (withLink({ caption, link }).length > 3000) out.push("LinkedIn posts can be up to 3,000 characters, with the link.");
    if (videos.length && media.length > 1) out.push("LinkedIn takes one video, or several pictures, but not both.");
    if (pictures > 20) out.push("LinkedIn takes up to 20 pictures.");
  }
  return out;
}
