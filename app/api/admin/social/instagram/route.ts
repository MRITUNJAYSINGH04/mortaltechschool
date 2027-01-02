/* Looks up music and places on Instagram for a post that is being written. */
import { z } from "zod";
import { answer, Problem, requireAdmin, uuid } from "@/lib/http";
import { openAccounts } from "@/lib/social";
import { findPlaces, findSongs, SocialError } from "@/lib/social-api";

const Asked = z.object({ account: uuid, what: z.enum(["music", "original_sound", "place"]), q: z.string().trim().max(100) });

export const GET = (request: Request) =>
  answer(request, async () => {
    await requireAdmin("social");
    const { account, what, q } = Asked.parse(Object.fromEntries(new URL(request.url).searchParams)), [a] = await openAccounts([account]);
    if (!a || a.platform !== "instagram") throw new Problem(404, "Choose an Instagram account first.");
    try {
      return Response.json(what === "place" ? { places: q ? await findPlaces(a, q) : [] } : { songs: await findSongs(a, what, q) });
    } catch (error) {
      if (error instanceof SocialError) throw new Problem(502, `Instagram says: ${error.message}`);
      throw error;
    }
  });
