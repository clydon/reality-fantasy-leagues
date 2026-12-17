// Reddit's game threads for the live view (docs/PLAN-live-view.md slice 3; BACKLOG 277, the user's spec): a team's subreddit runs a
// game-day thread ("Game Thread: Broncos at Steelers") whose commenters watch live, so a comment's time is its moment on the
// broadcast. Read-only, with an app-only token (the installed-client grant: REDDIT_CLIENT_ID and REDDIT_USER_AGENT, kept in
// .env.local and Vercel's env, never the repo). One shared read a thread: the thread found once (10 minutes kept), its newest 100
// comments asked at most once per FLOOR_MS an instance, one ask at a time, and the route shared at the edge, so ~5 requests a minute
// a thread whoever's watching (1,000 a 10 minutes allowed: ~20 threads at once). Nothing kept in Neon yet: a later watch reads what's
// newest then (the plan's slice 3b keeps a trimmed copy for that). No usernames are kept or sent on.
//
// A check's stand-in (scripts/dev-test/fake-reddit.js) answers both hosts at one origin, under `next dev` only, named by the
// request's x-gys-reddit header (redditFor).

import { pool } from "./db";

const WWW = "https://www.reddit.com";
const OAUTH = "https://oauth.reddit.com";
/** The least time between two of this instance's asks for one thread's comments. */
export const FLOOR_MS = 20_000;
/** How long a found thread is kept before it's looked for again. */
const THREAD_MS = 10 * 60_000;
/** How long "none found" is kept: Reddit's search lags a new post by minutes, so a thread posted at airtime is looked for again soon
 *  (the user, 2026-12-09: Survivor's E12 thread, up at 7:45, still "None for this episode yet" at 8:17). */
const NONE_MS = 2 * 60_000;
const TIMEOUT_MS = 10_000;

export interface RedditThread {
  sub: string;
  id: string;
  title: string;
  url: string;
}

export interface RedditComment {
  id: string;
  sub: string;
  /** When it was posted (ms): its moment on the broadcast. */
  at: number;
  score: number;
  body: string;
  url: string;
}

/** Where a request's Reddit is: undefined for Reddit; under `next dev`, a loopback stand-in named by x-gys-reddit. */
export function redditFor(req: Request): string | undefined {
  if (process.env.NODE_ENV !== "development") return undefined;
  const asked = req.headers.get("x-gys-reddit");
  if (!asked) return undefined;
  try {
    const u = new URL(asked);
    if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) return u.origin;
  } catch {
    /* not a URL */
  }
  return undefined;
}

/** Whether this server can read Reddit (its app's ID is set), or a stand-in answers. */
export const redditOn = (base?: string) => !!base || !!process.env.REDDIT_CLIENT_ID;

const agent = () => process.env.REDDIT_USER_AGENT || "web:gameyourshow:0.1";
const tokens = new Map<string, { token: string; until: number }>();

async function tokenFor(base?: string): Promise<string> {
  const key = base ?? "reddit";
  const had = tokens.get(key);
  if (had && had.until > Date.now()) return had.token;
  const id = base ? "zt-standin" : process.env.REDDIT_CLIENT_ID;
  if (!id) throw new Error("Reddit isn't set up here");
  const r = await fetch(`${base ?? WWW}/api/v1/access_token`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:`).toString("base64")}`, "User-Agent": agent(), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "https://oauth.reddit.com/grants/installed_client", device_id: "DO_NOT_TRACK_THIS_DEVICE" }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
  if (!r.ok || !j.access_token) throw new Error(`Reddit's token: ${r.status}`);
  tokens.set(key, { token: j.access_token, until: Date.now() + Math.max(60, (j.expires_in ?? 3600) - 120) * 1000 });
  return j.access_token;
}

async function ask<T>(path: string, base?: string): Promise<T> {
  const r = await fetch(`${base ?? OAUTH}${path}`, { headers: { Authorization: `Bearer ${await tokenFor(base)}`, "User-Agent": agent() }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (r.status === 401) tokens.delete(base ?? "reddit");
  if (!r.ok) throw new Error(`Reddit answered ${r.status}`);
  return (await r.json()) as T;
}

type Listing<D> = { data?: { children?: { kind?: string; data?: D }[] } };
type Post = { id?: string; title?: string; created_utc?: number; permalink?: string; subreddit?: string };
type Comment = { id?: string; body?: string; created_utc?: number; score?: number; permalink?: string; subreddit?: string; author?: string };

/** A thread's title is a game thread's, not a pre- or post-game's, nor a catch-all for the rest of the league's games ("[Week 12] Game
 *  Thread: Other Teams"); with `names` (the two teams' short names), it names one of them. */
export const isGameThread = (title: string, names: string[] = []) =>
  /\bgame ?thread\b/i.test(title) &&
  !/\b(post|pre)[- ]?game\b/i.test(title) &&
  !/\b(other (teams|games)|around the league|redzone|games? of the (day|week))\b/i.test(title) &&
  (!names.length || names.some((n) => n.length > 1 && title.toLowerCase().includes(n.toLowerCase())));

const threads = new Map<string, { thread: RedditThread | null; until: number }>();

/** A subreddit's front page (hot, its pinned posts first): a live or game thread is pinned while it runs, and the front page has it the
 *  moment it's posted, where search can lag it by minutes. Read alongside the search. */
const frontPage = (sub: string, base?: string) =>
  ask<Listing<Post>>(`/r/${encodeURIComponent(sub)}/hot?${new URLSearchParams({ limit: "25", raw_json: "1" })}`, base).catch(() => null);

const asThread = (p: Post, sub: string): RedditThread => ({
  sub: p.subreddit || sub,
  id: p.id!,
  title: p.title!,
  url: `https://www.reddit.com${p.permalink ?? `/r/${p.subreddit || sub}/comments/${p.id}`}`,
});

/**
 * The game's thread in a subreddit: a game thread posted from six hours before the start to two after, the nearest to the start.
 * Looked for in its search and on its front page (frontPage). Kept THREAD_MS (none found NONE_MS: a thread posted later is found on a
 * later look).
 */
export async function findThread(sub: string, startsAt: number, names: string[], base?: string): Promise<RedditThread | null> {
  const key = `${base ?? ""}${sub}:${Math.round(startsAt / 60_000)}:${names.join("|")}`;
  const had = threads.get(key);
  if (had && had.until > Date.now()) return had.thread;
  const q = new URLSearchParams({ q: 'title:"game thread"', restrict_sr: "1", sort: "new", t: "week", limit: "15", raw_json: "1" });
  const got = await Promise.all([ask<Listing<Post>>(`/r/${encodeURIComponent(sub)}/search?${q}`, base).catch(() => null), frontPage(sub, base)]);
  const posts = got
    .flatMap((g) => g?.data?.children ?? [])
    .map((c) => c.data).filter((p): p is Post => !!p?.id && !!p.title && isGameThread(p.title, names));
  const near = posts
    .filter((p) => p.created_utc != null && p.created_utc * 1000 >= startsAt - 6 * 3_600_000 && p.created_utc * 1000 <= startsAt + 2 * 3_600_000)
    .sort((a, b) => Math.abs(a.created_utc! * 1000 - startsAt) - Math.abs(b.created_utc! * 1000 - startsAt))[0];
  const thread = near ? asThread(near, sub) : null;
  threads.set(key, { thread, until: Date.now() + (thread ? THREAD_MS : NONE_MS) });
  return thread;
}

const comments = new Map<string, { at: number; list: RedditComment[]; asking: Promise<RedditComment[]> | null }>();

/** A thread's comments as Reddit lists them, trimmed (deleted, removed and AutoModerator's left out; no usernames). */
function trimmed(t: RedditThread, list: Listing<Comment> | undefined): RedditComment[] {
  return (list?.data?.children ?? [])
    .filter((c) => c.kind === "t1" && c.data?.id && c.data.body && c.data.created_utc != null)
    .map((c) => c.data!)
    .filter((c) => !/^\[(deleted|removed)\]$/.test(c.body!.trim()) && c.author !== "AutoModerator")
    .map((c) => ({ id: c.id!, sub: t.sub, at: Math.round(c.created_utc! * 1000), score: c.score ?? 0, body: c.body!.slice(0, 600), url: `https://www.reddit.com${c.permalink ?? ""}`.slice(0, 300) }));
}

/**
 * Kept for whoever watches later (migration 0461): the thread, and each comment read (its score as of this read). Now and then the
 * rows older than 3 days go (nobody watches a game or an episode much past 48 hours: the user). Never in the way of the read: a failure
 * here is only logged.
 */
async function keep(t: RedditThread, list: RedditComment[]): Promise<void> {
  try {
    await pool.query("INSERT INTO reddit_threads (id, sub, title) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING", [t.id, t.sub.slice(0, 24), t.title.slice(0, 320)]);
    if (list.length)
      await pool.query(
        `INSERT INTO reddit_comments (thread_id, id, at, score, body, url)
           SELECT $1, x.id, to_timestamp(x.at / 1000.0), x.score, x.body, x.url
             FROM unnest($2::text[], $3::float8[], $4::int[], $5::text[], $6::text[]) AS x(id, at, score, body, url)
           ON CONFLICT (thread_id, id) DO UPDATE SET score = EXCLUDED.score`,
        [t.id, list.map((c) => c.id), list.map((c) => c.at), list.map((c) => c.score), list.map((c) => c.body), list.map((c) => c.url)]
      );
    if (Math.random() < 0.02) await pool.query("DELETE FROM reddit_threads WHERE created_at < now() - interval '3 days'");
  } catch (e) {
    console.error("[reddit] keep:", (e as Error).message);
  }
}

/** A thread's newest 100 top-level comments, at most once per FLOOR_MS an instance; each read kept (keep). */
export async function newestComments(t: RedditThread, base?: string): Promise<RedditComment[]> {
  const key = `${base ?? ""}${t.id}`;
  const had = comments.get(key);
  if (had && (Date.now() - had.at < FLOOR_MS || had.asking)) return had.asking ?? had.list;
  const asking = ask<[Listing<Post>, Listing<Comment>]>(`/comments/${encodeURIComponent(t.id)}?sort=new&limit=100&depth=1&raw_json=1`, base)
    .then(([, list]) => trimmed(t, list))
    .then(async (list) => (await keep(t, list), list))
    .catch(() => had?.list ?? []);
  comments.set(key, { at: Date.now(), list: had?.list ?? [], asking });
  const list = await asking;
  comments.set(key, { at: Date.now(), list, asking: null });
  return list;
}

/** How far ahead of whoever's furthest in a kept thread is read (the next piece is read once someone's within this of its end). */
const LOOKAHEAD_MS = 5 * 60_000;
/** The most pieces one request reads (each about a second): a viewer's 20 s ask keeps ~10 minutes ahead of a busy thread. */
const PIECES_A_READ = 3;

type More = { kind?: string; data?: { children?: string[]; parent_id?: string } };
type Thing = { kind?: string; data?: Comment & { parent_id?: string } };

/**
 * A kept thread read in order, only as far as someone's got (the user, 2026-11-29: read on demand, pause when nobody's watching).
 * Reddit can't give a thread's comments by time, only in order, in pieces: 500 top-level comments oldest first, then the rest as a
 * "more" stub's ids, 100 a request (/api/morechildren). So the first ask reads the first piece; each later ask reads the next pieces
 * only while the in-order read is within LOOKAHEAD_MS of `to` (PIECES_A_READ at most), and nothing when nobody asks. Shared by
 * everyone (what's read is kept for all), one reader at a time (a lock a thread: anyone else serves what's kept).
 */
async function readUpTo(t: RedditThread, to: number, base?: string): Promise<void> {
  const link = `t3_${t.id}`;
  const client = await pool.connect();
  try {
    const { rows: got } = await client.query("SELECT pg_try_advisory_lock(hashtext($1)) AS ok", [`reddit:${t.id}`]);
    if (!got[0]?.ok) return;
    try {
      for (let piece = 0; piece < PIECES_A_READ; piece++) {
        const { rows } = await client.query("SELECT backfilled_at, more_ids, extract(epoch FROM read_to) * 1000 AS read_to FROM reddit_threads WHERE id = $1", [t.id]);
        const r = rows[0];
        if (!r || r.backfilled_at) return;
        const readTo = r.read_to == null ? null : Number(r.read_to);
        if (readTo != null && readTo > to + LOOKAHEAD_MS) return;
        let list: RedditComment[];
        let rest: string[];
        if (r.more_ids == null) {
          // The first piece: the oldest 500, and the ids of the rest.
          const [, l] = await ask<[Listing<Post>, Listing<Comment> & { data?: { children?: More[] } }]>(`/comments/${encodeURIComponent(t.id)}?sort=old&limit=500&depth=1&raw_json=1`, base);
          list = trimmed(t, l);
          rest = (l?.data?.children ?? []).filter((c) => c.kind === "more" && (c as More).data?.parent_id === link).flatMap((c) => (c as More).data?.children ?? []);
        } else {
          const ids = (r.more_ids as string[]).slice(0, 100);
          const q = new URLSearchParams({ api_type: "json", link_id: link, children: ids.join(","), sort: "old", depth: "1", raw_json: "1" });
          const m = await ask<{ json?: { data?: { things?: Thing[] } } }>(`/api/morechildren?${q}`, base);
          list = trimmed(t, { data: { children: (m.json?.data?.things ?? []).filter((x) => x.kind === "t1" && x.data?.parent_id === link) } });
          rest = (r.more_ids as string[]).slice(100);
        }
        await keep(t, list);
        const newest = list.reduce((a, c) => Math.max(a, c.at), readTo ?? 0);
        await client.query("UPDATE reddit_threads SET more_ids = $2, read_to = to_timestamp($3 / 1000.0), backfilled_at = CASE WHEN $4 THEN now() END WHERE id = $1", [t.id, rest, newest, rest.length === 0]);
        if (!rest.length) return;
      }
    } finally {
      await client.query("SELECT pg_advisory_unlock(hashtext($1))", [`reddit:${t.id}`]).catch(() => undefined);
    }
  } catch (e) {
    console.error("[reddit] read:", (e as Error).message);
  } finally {
    client.release();
  }
}

/** The most comments a window answers with: a busy team thread (r/49ers' was 10,715 comments on 2026-12-06, 50 to 70 a minute and
 *  far more after a score) fills a 6-minute window past 300. */
const WINDOW_MOST = 400;

/**
 * A thread's comments from `from` to `to` (ms) for someone behind live: what's kept, read in order up to just past `to` first
 * (readUpTo), WINDOW_MOST at most, oldest first. When there are more, it's the newest that stay: someone's moment is near the
 * window's end (data.ts redditWindow: five minutes before it, one after), and a cut from the oldest end left a busy thread's
 * comments at their moment out (the user, 2026-12-06: "comments don't seem to be coming in as frequent as I'd hope"). `before`: that
 * many from just before the window too (half an hour back at most), so a quiet thread has some to open with (the user, 2026-12-16:
 * "when we jump back in its empty until the next").
 */
export async function windowComments(t: RedditThread, from: number, to: number, base?: string, before = 0): Promise<RedditComment[]> {
  await keep(t, []);
  await readUpTo(t, to, base);
  // Read in order once, a thread still being written has more since: its newest are read and kept too, for when they get there.
  if (to > Date.now() - 3 * 3_600_000) await newestComments(t, base);
  const { rows } = await pool.query(
    `SELECT * FROM (SELECT id, extract(epoch FROM at) * 1000 AS at, score, body, url FROM reddit_comments
        WHERE thread_id = $1 AND at BETWEEN to_timestamp($2 / 1000.0) AND to_timestamp($3 / 1000.0) ORDER BY at DESC LIMIT $4) newest
      UNION ALL
     SELECT * FROM (SELECT id, extract(epoch FROM at) * 1000 AS at, score, body, url FROM reddit_comments
        WHERE thread_id = $1 AND at < to_timestamp($2 / 1000.0) AND at >= to_timestamp($2 / 1000.0) - interval '30 minutes' AND score > -3
        ORDER BY at DESC LIMIT $5) earlier
      ORDER BY at`,
    [t.id, from, to, WINDOW_MOST, before]
  );
  return rows.map((r) => ({ id: r.id as string, sub: t.sub, at: Math.round(Number(r.at)), score: r.score as number, body: r.body as string, url: r.url as string }));
}

/**
 * A game's recap (BACKLOG 306): the thread's most voted comment in each part of the game (`windows`, ms: a quarter, a period, a
 * scoring inning), from the kept copy, read in order as far as the last part first (readUpTo, a few pieces an ask: a long thread
 * fills in over the recap's next asks). `window` is the part's index.
 */
export async function bestComments(t: RedditThread, windows: { from: number; to: number }[], base?: string): Promise<(RedditComment & { window: number })[]> {
  if (!windows.length) return [];
  await keep(t, []);
  await readUpTo(t, Math.min(Math.max(...windows.map((w) => w.to)), Date.now()), base);
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (w.i) w.i AS window, c.id, extract(epoch FROM c.at) * 1000 AS at, c.score, c.body, c.url
       FROM unnest($2::float8[], $3::float8[]) WITH ORDINALITY AS w(f, t, i)
       JOIN reddit_comments c ON c.thread_id = $1 AND c.at >= to_timestamp(w.f / 1000.0) AND c.at < to_timestamp(w.t / 1000.0) AND c.score > 0
      ORDER BY w.i, c.score DESC, c.at`,
    [t.id, windows.map((w) => w.from), windows.map((w) => w.to)]
  );
  return rows.map((r) => ({ window: Number(r.window) - 1, id: r.id as string, sub: t.sub, at: Math.round(Number(r.at)), score: r.score as number, body: r.body as string, url: r.url as string }));
}

/**
 * A show's episode thread (Reddit for shows): a discussion or live thread naming episode `n` ("Survivor 51 | E10 | Eastern Time
 * Discussion", "The Traitors (USA) Episode 11 ... Discussion Thread", "S04E10"), not a post-episode, day-after, survey or megathread
 * one, posted from three hours before airtime to one after; the nearest to airtime. Searched for and looked for on the front page, and
 * kept, like a game's.
 */
export const isEpisodeThread = (title: string, n: number) =>
  new RegExp(`(\\b(E|Ep\\.?|Episode)\\s*0?${n}\\b|S\\d+E0?${n}\\b|Episodes? ${n}\\b)`, "i").test(title) &&
  /\b(discussion|live|thread)\b/i.test(title) &&
  !/\b(post[- ]?(episode|show|game)|day after|survey|megathread|preview|predictions?|rankings?)\b/i.test(title);

export async function findEpisodeThread(sub: string, airAt: number, n: number, base?: string): Promise<RedditThread | null> {
  const key = `${base ?? ""}${sub}:ep${n}:${Math.round(airAt / 60_000)}`;
  const had = threads.get(key);
  if (had && had.until > Date.now()) return had.thread;
  // Two title searches, merged ("E10" and "Episode 10"): one query OR-ing them gets buried under every post that mentions the episode.
  const search = (query: string) =>
    ask<Listing<Post>>(`/r/${encodeURIComponent(sub)}/search?${new URLSearchParams({ q: query, restrict_sr: "1", sort: "new", t: "month", limit: "25", raw_json: "1" })}`, base).catch(() => null);
  const got = await Promise.all([search(`title:E${n}`), search(`title:"Episode ${n}"`), frontPage(sub, base)]);
  const near = got
    .flatMap((g) => g?.data?.children ?? [])
    .map((c) => c.data)
    .filter((p): p is Post => !!p?.id && !!p.title && isEpisodeThread(p.title, n) && p.created_utc != null)
    .filter((p) => p.created_utc! * 1000 >= airAt - 3 * 3_600_000 && p.created_utc! * 1000 <= airAt + 3_600_000)
    .sort((a, b) => Math.abs(a.created_utc! * 1000 - airAt) - Math.abs(b.created_utc! * 1000 - airAt))[0];
  const thread = near ? asThread(near, sub) : null;
  threads.set(key, { thread, until: Date.now() + (thread ? THREAD_MS : NONE_MS) });
  return thread;
}

/**
 * Threads someone pasted (migration 0475; the user, 2026-12-09: "We should have a way to manually enter in one. Or two if opposing
 * teams for sports"). An episode's or a game's `key` (episodeKey, gameKey) holds at most PICKS_MOST threads, one a subreddit: a
 * pasted thread stands for its subreddit, for everyone watching, and the finder fills the rest. Kept 30 days.
 */
export const PICKS_MOST = 2;
export const episodeKey = (season: string, n: number) => `ep:${season}:${n}`;
export const gameKey = (league: string, teams: string[], at: number) => `game:${league}:${[...teams].map((t) => t.toUpperCase()).sort().join(",")}:${Math.round(at / 60_000)}`;

export async function picksFor(key: string): Promise<RedditThread[]> {
  const { rows } = await pool.query("SELECT sub, thread_id, title, url FROM reddit_picks WHERE key = $1 ORDER BY set_at", [key]);
  return rows.map((r) => ({ sub: r.sub as string, id: r.thread_id as string, title: r.title as string, url: r.url as string }));
}

/** A pasted link's thread id: a thread's link (reddit.com/r/x/comments/ID/..., old. and new. too), its short one (redd.it/ID), or the
 *  app's share link (reddit.com/r/x/s/CODE, which Reddit redirects to the thread's). Null when it isn't one. */
export async function threadIdOf(link: string, base?: string): Promise<string | null> {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  if (host === "redd.it") return /^\/([a-z0-9]{4,12})\/?$/i.exec(u.pathname)?.[1]?.toLowerCase() ?? null;
  if (!/(^|\.)reddit\.com$/.test(host) && !base) return null;
  const id = /\/comments\/([a-z0-9]{4,12})(\/|$)/i.exec(u.pathname)?.[1];
  if (id) return id.toLowerCase();
  if (/^\/r\/[\w]{2,24}\/s\/[\w]{4,20}\/?$/.test(u.pathname)) {
    // Asked through the app's API host with its token first: Reddit's public site turns a server's anonymous ask away (a share link
    // pasted on 2026-12-09 failed in production; the same ask from a home connection redirected), the API host redirects it too.
    const hop = async (host: string, auth: boolean) => {
      const headers: Record<string, string> = { "User-Agent": agent() };
      if (auth) headers.Authorization = `Bearer ${await tokenFor(base)}`;
      const r = await fetch(`${host}${u.pathname}`, { redirect: "manual", headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
      return /\/comments\/([a-z0-9]{4,12})(\/|$)/i.exec(r.headers.get("location") ?? "")?.[1]?.toLowerCase() ?? null;
    };
    return (await hop(base ?? OAUTH, true).catch(() => null)) ?? (await hop(base ?? WWW, false).catch(() => null));
  }
  return null;
}

/** A thread by its id, with when it was posted (ms); null when Reddit has none (or it was taken down). */
export async function threadById(id: string, base?: string): Promise<(RedditThread & { at: number }) | null> {
  const got = await ask<Listing<Post & { removed_by_category?: string | null }>>(`/api/info?${new URLSearchParams({ id: `t3_${id}`, raw_json: "1" })}`, base).catch(() => null);
  const p = got?.data?.children?.find((c) => c.kind === "t3")?.data;
  if (!p?.id || !p.title || !p.subreddit || p.created_utc == null || p.removed_by_category) return null;
  return { ...asThread(p, p.subreddit), at: p.created_utc * 1000 };
}

/** Keep a pasted thread for `key`: it takes its subreddit's place; a third subreddit takes the oldest pasted one's. */
export async function setPick(key: string, t: RedditThread, by: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`reddit-pick:${key}`]);
    await client.query(
      `INSERT INTO reddit_picks (key, sub, thread_id, title, url, set_by) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (key, sub) DO UPDATE SET thread_id = EXCLUDED.thread_id, title = EXCLUDED.title, url = EXCLUDED.url, set_by = EXCLUDED.set_by, set_at = now()`,
      [key, t.sub.slice(0, 24), t.id, t.title.slice(0, 320), t.url.slice(0, 300), by]
    );
    await client.query(
      `DELETE FROM reddit_picks WHERE key = $1 AND sub NOT IN (SELECT sub FROM reddit_picks WHERE key = $1 ORDER BY set_at DESC LIMIT $2)`,
      [key, PICKS_MOST]
    );
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
  if (Math.random() < 0.05) await pool.query("DELETE FROM reddit_picks WHERE set_at < now() - interval '30 days'").catch(() => undefined);
}

/** Put a pasted thread back (the finder's own takes its subreddit again). */
export const clearPick = (key: string, sub: string) => pool.query("DELETE FROM reddit_picks WHERE key = $1 AND lower(sub) = lower($2)", [key, sub]);

/** The threads an episode or a game reads: the pasted ones, then the finder's in each subreddit nothing was pasted for. Each pasted one
 *  is marked (its Put back). */
export function withPicks(picked: RedditThread[], found: (RedditThread | null)[]): (RedditThread & { pasted?: true })[] {
  const has = new Set(picked.map((p) => p.sub.toLowerCase()));
  return [...picked.map((p) => ({ ...p, pasted: true as const })), ...found.filter((t): t is RedditThread => !!t && !has.has(t.sub.toLowerCase()))];
}
