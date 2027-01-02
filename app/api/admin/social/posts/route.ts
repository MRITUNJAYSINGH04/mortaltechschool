/* Saves, schedules, retries or deletes social posts. */
import { after } from "next/server";
import { z } from "zod";
import { answer, Problem, read, requireAdmin, uuid } from "@/lib/http";
import { openAccounts, PLATFORMS, removePost, retryTarget, savePost } from "@/lib/social";
import { LONGEST_ALT, MOST_PAGES, MOST_TAGS, MOST_TOGETHER } from "@/lib/carousel";
import { LONGEST_SOUND } from "@/lib/insta";
import { problemsFor } from "@/lib/social-rules";
import { getMedia } from "@/lib/storage";
import { log } from "@/lib/store";
import { runDue } from "@/lib/worker";

export const maxDuration = 300;

const percent = z.number().int().min(1).max(100), meta = z.string().regex(/^\d{1,30}$/);
const Insta = z.object({
  story: z.boolean(), music: z.object({ id: meta, title: z.string().max(300), artist: z.string().max(300), volume: percent, own: percent }), sound: z.string().trim().max(LONGEST_SOUND),
  cover: z.object({ at: z.number().int().min(0).max(900_000).optional(), image: uuid.optional() }), feed: z.literal(false), trial: z.enum(["MANUAL", "SS_PERFORMANCE"]),
  ai: z.boolean(), paid: z.boolean(), quiet: z.boolean(), ask: z.enum(["comments", "poll"]), poll: z.array(z.string().trim().max(60)).max(4), long: z.boolean(), place: z.object({ id: meta, name: z.string().max(300) }),
}).partial();

const Body = z.object({
  id: uuid.nullable(), title: z.string().trim().max(100), caption: z.string().trim().max(5000), privacy: z.enum(["public", "unlisted", "private"]),
  link: z.string().trim().max(1000).refine((v) => !v || (v.startsWith("https://") && URL.canParse(v)), "The link has to start with https://."),
  media: z.array(uuid).max(MOST_PAGES), accounts: z.array(uuid).max(200), runAt: z.iso.datetime({ offset: true }).nullable(), draft: z.boolean(),
  extras: z.object({ pages: z.record(uuid, z.object({ alt: z.string().trim().max(LONGEST_ALT).optional(), tags: z.array(z.string().max(60)).max(MOST_TAGS).optional() })).optional(), together: z.array(z.string().max(60)).max(MOST_TOGETHER).optional(), insta: Insta.optional() }).optional(),
});

export const POST = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const body = await read(request, Body);
    const media = await Promise.all(body.media.map(getMedia));
    if (media.some((m) => !m)) throw new Problem(422, "One of the files is missing. Add it again.");
    if (!body.draft) {
      if (!body.accounts.length) throw new Problem(422, "Choose at least one account.");
      if (body.runAt && new Date(body.runAt).getTime() < Date.now() - 60_000) throw new Problem(422, "That time has already passed.");
      const accounts = await openAccounts(body.accounts);
      const problems = [...new Set(accounts.map((a) => a.platform))].flatMap((p) => problemsFor(p, { ...body, media: media.map((m) => m!) }));
      const ended = accounts.find((a) => a.problem);
      if (ended) problems.push(`Connect ${ended.name} on ${PLATFORMS[ended.platform]} again first.`);
      if (problems.length) throw new Problem(422, problems.join(" "));
    }
    const id = await savePost(body);
    if (!id) throw new Problem(409, "This post has already started going out, so it can't be changed.");
    await log(body.draft ? "Saved a draft post" : body.runAt ? "Scheduled a post" : "Posted to social media", `${body.accounts.length} accounts`);
    if (!body.draft && !body.runAt) after(() => runDue());
    return Response.json({ id });
  });

/** Tries one account again. */
export const PATCH = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    if (!(await retryTarget((await read(request, z.object({ target: uuid }))).target))) throw new Problem(409, "That one isn't waiting to be tried again.");
    after(() => runDue());
    return Response.json({ ok: true });
  });

export const DELETE = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    if (!(await removePost((await read(request, z.object({ id: uuid }))).id))) throw new Problem(409, "It is being posted right now. Try again in a minute.");
    await log("Deleted a social media post from the list", "");
    return Response.json({ ok: true });
  });
