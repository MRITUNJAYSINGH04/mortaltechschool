/* What Instagram itself offers for a post: music, cover, place, poll and the rest. Only what Meta's official API takes. Used by the form, the server and the tests. */

export type Music = { id: string; title: string; artist: string; /** From 1 to 100: the song, and the video's own sound. */ volume: number; own: number };
/** Everything here is optional, and a part that doesn't suit the kind of post is simply left out when it is sent. */
export type Insta = {
  story?: boolean; music?: Music; sound?: string;
  /** A moment of the video in milliseconds, or a picture of our own by its ID. */
  cover?: { at?: number; image?: string };
  /** Only false is kept: a reel shows in the feed unless someone says no. */
  feed?: false; trial?: "MANUAL" | "SS_PERFORMANCE";
  ai?: boolean; paid?: boolean; /** Comments off. */ quiet?: boolean;
  /** What stands under the caption. The caption is the question. */
  ask?: "comments" | "poll"; poll?: string[]; long?: boolean;
  place?: { id: string; name: string };
};
export type Kind = "story" | "reel" | "picture" | "carousel";
type File = { type: string; size: number; seconds?: number | null };
const isVideo = (m: { type: string }) => m.type.startsWith("video/");
export const kindOf = (media: { type: string }[], insta?: Insta): Kind => (insta?.story ? "story" : media.length > 1 ? "carousel" : media[0] && isVideo(media[0]) ? "reel" : "picture");

/** Meta's own limits. */
export const MOST_ANSWER = 25, LONGEST_SOUND = 80;
const answers = (insta: Insta) => (insta.poll ?? []).map((a) => a.trim()).filter(Boolean);
const pollOf = (insta: Insta) => Object.fromEntries(answers(insta).map((a, i) => [`option_${"abcd"[i]}`, a]));

/** The fields for Meta. `cover` is the address of our own cover picture. */
export function wishes(insta: Insta | undefined, kind: Kind, cover?: string): Record<string, unknown> {
  const i = insta ?? {}, out: Record<string, unknown> = {};
  if (kind === "reel") {
    out.media_type = "REELS";
    out.share_to_feed = i.feed !== false;
    if (i.music) out.audio_configuration = { audio_id: i.music.id, audio_volume: i.music.volume, video_volume: i.music.own };
    else if (i.sound?.trim()) out.audio_name = i.sound.trim();
    if (cover) out.cover_url = cover;
    else if (i.cover?.at) out.thumb_offset = Math.round(i.cover.at);
    if (i.trial) out.trial_params = { graduation_strategy: i.trial };
  }
  if (kind === "story") out.media_type = "STORIES";
  if (i.ai) out.is_ai_generated = true;
  if (kind === "story") return out;
  if (i.place) out.location_id = i.place.id;
  if (i.paid) out.is_paid_partnership = true;
  if (i.ask === "comments") out.is_comment_prompt_used = true;
  if (i.ask === "poll") { out.poll_attachment = pollOf(i); if (i.long) out.is_poll_duration_extended = true; }
  return out;
}

/** What Instagram would refuse, in plain words. */
export function instaProblems(insta: Insta | undefined, media: File[], caption: string): string[] {
  const out: string[] = [], i = insta ?? {}, [first] = media;
  if (i.story) {
    if (media.length > 1) out.push("A story takes one picture or one video.");
    if (first && isVideo(first) && first.seconds && (first.seconds < 3 || first.seconds > 60)) out.push("A story video has to be between 3 and 60 seconds.");
    if (first && isVideo(first) && first.size > 100 * 1024 * 1024) out.push("A story video can be up to 100 MB.");
    return out;
  }
  if ((caption.match(/(?<![\w.])@[a-z0-9._]+/gi) ?? []).length > 20) out.push("Instagram allows up to 20 @names in a caption.");
  if (i.ask && !caption.trim()) out.push("Write a caption first: it is the question people answer.");
  if (i.ask === "poll") {
    const list = answers(i);
    if (list.length < 2) out.push("A poll needs at least two answers.");
    if (list.some((a) => a.length > MOST_ANSWER)) out.push(`Each answer of a poll can be up to ${MOST_ANSWER} letters.`);
    if (JSON.stringify(pollOf(i)).length > 200) out.push("The answers of the poll are too long together.");
  }
  if (i.ask === "comments" && i.quiet) out.push("You ask for comments, but comments are switched off.");
  return out;
}

/** Without what is empty or switched off, so a plain post stays plain. */
export function tidyInsta(i: Insta): Insta | undefined {
  const poll = i.ask === "poll" ? i.poll?.map((a) => a.trim()).filter(Boolean) : undefined;
  const out = Object.fromEntries(Object.entries({ ...i, poll, long: i.ask === "poll" && i.long, sound: i.sound?.trim(), cover: i.cover?.at || i.cover?.image ? i.cover : undefined }).filter(([k, v]) => (k === "feed" ? v === false : Boolean(v)))) as Insta;
  return Object.keys(out).length ? out : undefined;
}
