/* What is sent to Instagram for each kind of post, and what is refused before. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { instaProblems, kindOf, tidyInsta, wishes, type Insta } from "../lib/insta.ts";

const video = { type: "video/mp4", size: 1000, seconds: 20 }, picture = { type: "image/jpeg", size: 1000, seconds: null };
const all: Insta = { music: { id: "5", title: "T", artist: "A", volume: 70, own: 10 }, sound: "S", cover: { at: 1500 }, trial: "SS_PERFORMANCE", ai: true, paid: true, quiet: true, ask: "poll", poll: ["a", " b ", ""], place: { id: "1", name: "P" } };

test("the kind of post follows from the files", () => {
  assert.deepEqual([kindOf([video]), kindOf([picture]), kindOf([picture, video]), kindOf([video], { story: true })], ["reel", "picture", "carousel", "story"]);
});
test("a plain post asks for nothing new", () => {
  assert.deepEqual(wishes(undefined, "reel"), { media_type: "REELS", share_to_feed: true });
  assert.deepEqual(wishes({}, "picture"), {});
  assert.deepEqual(wishes({}, "carousel"), {});
});
test("each kind only gets what Instagram takes for it", () => {
  const reel = wishes(all, "reel");
  assert.deepEqual(reel.audio_configuration, { audio_id: "5", audio_volume: 70, video_volume: 10 });
  assert.equal(reel.audio_name, undefined);
  assert.deepEqual(reel.poll_attachment, { option_a: "a", option_b: "b" });
  assert.deepEqual(Object.keys(wishes(all, "picture")).sort(), ["is_ai_generated", "is_paid_partnership", "location_id", "poll_attachment"]);
  assert.deepEqual(wishes(all, "story"), { media_type: "STORIES", is_ai_generated: true });
});
test("our own cover picture wins over a moment of the video", () => {
  const out = wishes({ cover: { at: 5, image: "x" } }, "reel", "https://a/b.jpg");
  assert.equal(out.cover_url, "https://a/b.jpg");
  assert.equal(out.thumb_offset, undefined);
});
test("what Instagram would refuse is said first", () => {
  assert.deepEqual(instaProblems(undefined, [video], "Hi"), []);
  assert.equal(instaProblems({ story: true }, [{ ...video, seconds: 61 }], "").length, 1);
  assert.equal(instaProblems({ story: true }, [{ ...video, size: 101 * 1024 * 1024 }], "").length, 1);
  assert.equal(instaProblems({ ask: "poll", poll: ["x".repeat(26), "b"] }, [video], "Q").length, 1);
  assert.equal(instaProblems(undefined, [video], "@one ".repeat(20)).length, 0);
  assert.equal(instaProblems(undefined, [video], "@one ".repeat(21)).length, 1);
  assert.equal(instaProblems(undefined, [video], "a@mail.com ".repeat(25)).length, 0);
});
test("nothing empty is saved", () => {
  assert.equal(tidyInsta({ story: false, sound: " ", cover: {}, poll: ["a", "b"], long: true }), undefined);
  assert.deepEqual(tidyInsta({ feed: false, ask: "poll", poll: ["a", "", "b", ""], long: true }), { feed: false, ask: "poll", poll: ["a", "b"], long: true });
});
