/* Connected accounts and posts. Keys are sealed, and never sent to a browser. */
import "server-only";
import type { Extras } from "./carousel.ts";
import { query, tx } from "./db.ts";
import { Problem } from "./problem.ts";
import { seal, unseal } from "./seal.ts";

export const PLATFORMS = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", linkedin: "LinkedIn" } as const;
export type Platform = keyof typeof PLATFORMS;

/* ---------- Accounts ---------- */

export type Account = { id: string; platform: Platform; external_id: string; name: string; handle: string; avatar: string; followers: number | null; expires_at: Date | null; problem: string; daily_limit: number };
export type OpenAccount = Account & { token: string; refresh: string };
const ACCOUNT = "id, platform, external_id, name, handle, avatar, followers::float8 as followers, expires_at, problem, daily_limit";
/** Never carries the tokens, so it is safe to send to the admin's browser. */
export const listAccounts = () => query<Account & { today: number; gained: number | null }>(
  `select ${ACCOUNT}, (select count(*)::int from social_targets t where t.account_id = a.id and t.posted_at > now() - interval '24 hours') as today,
     (a.followers - (select s.followers from social_stats s where s.account_id = a.id and s.day <= (now() at time zone 'Asia/Kolkata')::date - 7 order by s.day desc limit 1))::float8 as gained
   from social_accounts a order by platform, name`);
export async function openAccounts(ids?: string[]): Promise<OpenAccount[]> {
  const rows = await query<OpenAccount>(`select ${ACCOUNT}, token, refresh from social_accounts where $1::jsonb is null or id in (select value::uuid from jsonb_array_elements_text($1::jsonb))`, [ids ? JSON.stringify(ids) : null]);
  return rows.map((a) => ({ ...a, token: unseal(a.token), refresh: unseal(a.refresh) }));
}

export type NewAccount = { platform: Platform; externalId: string; name: string; handle: string; avatar: string; followers: number | null; token: string; refresh?: string; expiresAt: Date | null };
/** Connecting an account again only renews its keys, so its posts and rules stay. */
export async function saveAccount(a: NewAccount): Promise<string> {
  const [row] = await query<{ id: string }>(
    `insert into social_accounts (platform, external_id, name, handle, avatar, followers, token, refresh, expires_at, checked_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,now())
     on conflict (platform, external_id) do update set name = excluded.name, handle = excluded.handle, avatar = excluded.avatar, followers = excluded.followers, token = excluded.token,
       refresh = case when excluded.refresh = '' then social_accounts.refresh else excluded.refresh end, expires_at = excluded.expires_at, problem = '', checked_at = now() returning id`,
    [a.platform, a.externalId, a.name.slice(0, 120), a.handle.slice(0, 120), /^https:\/\//.test(a.avatar) ? a.avatar.slice(0, 1000) : "", a.followers, seal(a.token), a.refresh ? seal(a.refresh) : "", a.expiresAt]);
  if (a.followers !== null) await saveFollowers(row!.id, a.followers);
  return row!.id;
}
export const saveFollowers = (id: string, followers: number) =>
  query("insert into social_stats (account_id, day, followers) values ($1, (now() at time zone 'Asia/Kolkata')::date, $2) on conflict (account_id, day) do update set followers = excluded.followers", [id, followers]);
export const saveToken = (id: string, token: string, expiresAt: Date | null) => query("update social_accounts set token = $2, expires_at = $3, problem = '' where id = $1", [id, seal(token), expiresAt]);
export const setProblem = (id: string, problem: string) => query("update social_accounts set problem = $2 where id = $1", [id, problem.slice(0, 300)]);
export const setLimit = (id: string, limit: number) => query("update social_accounts set daily_limit = $2 where id = $1 returning id", [id, limit]);
export const removeAccount = async (id: string) => (await query<{ name: string }>("delete from social_accounts where id = $1 returning name", [id]))[0];

/* ---------- Posts ---------- */

export type TargetStatus = "waiting" | "working" | "posted" | "failed";
export type Target = { id: string; account: string; platform: Platform; name: string; status: TargetStatus; link: string | null; problem: string; postedAt: string | null };
export type PostMedia = { id: string; name: string; type: string; size: number; width: number | null; height: number | null; seconds: number | null };
export type Post = { id: string; title: string; caption: string; link: string; privacy: "public" | "unlisted" | "private"; status: "draft" | "queued"; extras: Extras; run_at: Date | null; created_at: Date; media: (PostMedia & { gone: boolean })[]; targets: Target[] };
export const listPosts = () =>
  query<Post>(
    `select p.id, p.title, p.caption, p.link, p.privacy, p.status, p.extras, p.run_at, p.created_at,
       coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'type', m.type, 'size', m.size, 'width', m.width, 'height', m.height, 'seconds', m.seconds, 'gone', m.gone) order by o.n) from jsonb_array_elements_text(p.media) with ordinality o(id, n) join media m on m.id = o.id::uuid), '[]') as media,
       coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'account', a.id, 'platform', a.platform, 'name', a.name, 'status', t.status, 'link', t.link, 'problem', t.problem, 'postedAt', t.posted_at) order by a.platform, a.name) from social_targets t join social_accounts a on a.id = t.account_id where t.post_id = p.id), '[]') as targets
     from social_posts p order by coalesce(p.run_at, p.created_at) desc limit 200`);

export type PostInput = { id: string | null; title: string; caption: string; link: string; privacy: "public" | "unlisted" | "private"; media: string[]; extras?: Extras; accounts: string[]; runAt: string | null; draft: boolean };
/** Returns null if the post has already started going out, because changing it then would leave accounts with different versions. */
export async function savePost(p: PostInput): Promise<string | null> {
  return tx(async (run) => {
    // Held until the post is saved, so the clean-up can't delete a file at the same moment.
    const cover = p.extras?.insta?.cover?.image, files = [...new Set([...p.media, ...(cover ? [cover] : [])])];
    if (files.length && (await run("select id from media where id = any($1::uuid[]) and ready and not gone order by id for update", [files])).length < files.length) throw new Problem(409, "One of the files has been deleted from storage. Take it out and add it again.");
    const values = [p.title, p.caption, p.link, p.privacy, JSON.stringify(p.media), p.draft ? "draft" : "queued", p.runAt, JSON.stringify(p.extras ?? {})];
    let id = p.id;
    if (id) {
      if ((await run("select 1 from social_targets where post_id = $1 and (status in ('posted', 'working') or step <> '{}'::jsonb) for update", [id])).length) return null;
      if (!(await run("update social_posts set title=$1, caption=$2, link=$3, privacy=$4, media=$5::jsonb, status=$6, run_at=$7::timestamptz, extras=$8::jsonb where id = $9 returning id", [...values, id])).length) return null;
      await run("delete from social_targets where post_id = $1", [id]);
    } else {
      id = (await run<{ id: string }>("insert into social_posts (title, caption, link, privacy, media, status, run_at, extras) values ($1,$2,$3,$4,$5::jsonb,$6,$7::timestamptz,$8::jsonb) returning id", values))[0]!.id;
    }
    // A few seconds apart, so many accounts don't all post in the same instant.
    await run(
      `insert into social_targets (post_id, account_id, next_at) select $1, a.id, coalesce($3::timestamptz, now()) + make_interval(secs => ((t.n - 1) * 20)::int)
       from jsonb_array_elements_text($2::jsonb) with ordinality t(id, n) join social_accounts a on a.id = t.id::uuid on conflict do nothing`, [id, JSON.stringify(p.accounts), p.runAt]);
    return id;
  });
}
export const removePost = async (id: string) => (await query("delete from social_posts p where id = $1 and not exists (select 1 from social_targets t where t.post_id = p.id and t.status = 'working') returning id", [id])).length > 0;
export const retryTarget = async (id: string) => (await query("update social_targets set status = 'waiting', step = '{}', problem = '', tries = 0, next_at = now() where id = $1 and status = 'failed' returning id", [id])).length > 0;
