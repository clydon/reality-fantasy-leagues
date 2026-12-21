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
async function readUpTo(t: RedditThread, to: number, base?: string, pieces = PIECES_A_READ): Promise<void> {
  if (readFailedLately(t)) return;
  const link = `t3_${t.id}`;
  const client = await pool.connect();
  try {
    const { rows: got } = await client.query("SELECT pg_try_advisory_lock(hashtext($1)) AS ok", [`reddit:${t.id}`]);
    if (!got[0]?.ok) return;
    try {
      for (let piece = 0; piece < pieces; piece++) {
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
    readFailed.set(t.id, Date.now());
    console.error("[reddit] read:", (e as Error).message);
  } finally {
    client.release();
  }
}

/** A thread whose in-order read failed (a 429, a thread taken down), by id: when. Its reads wait READ_BACKOFF_MS (release 1's review: a
 *  failed read never moved read_to, so every open watch along asked again every 4 s, each time Reddit again, past its rate limit). */
const readFailed = new Map<string, number>();
const READ_BACKOFF_MS = 60_000;
const readFailedLately = (t: RedditThread) => (readFailed.get(t.id) ?? 0) > Date.now() - READ_BACKOFF_MS;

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

/** The most a history answers with at every comment (pace "all"): a phone's chat holds this many without strain. */
export const HISTORY_MOST = 1500;
/** The pieces a history request reads in order (each about a second; Reddit's 1,000 asks a 10 minutes is the app's, so a long
 *  thread is read over several asks, its top comments first: historyComments). */
const HISTORY_PIECES = 6;
const topRead = new Map<string, number>();

/**
 * A thread's comments up to `upto` (ms), for someone opening the watch along at their mark (the user, 2026-12-20: "when I load into a
 * show in watch along, I want the previous comments to show up from my starting time"): everything kept from the thread's start, at
 * their pace (`pace`: every comment, the newest HISTORY_MOST at most; or the `pace` most upvoted of each minute, as the chat would have
 * brought them). One shared read: the thread's top 500 by votes once (so a long thread watched later opens full), then read in order
 * (readUpTo, HISTORY_PIECES an ask) as far as `upto`; all of it kept for everyone. `filling`: the in-order read hasn't reached `upto`
 * yet, so asking again brings more.
 */
export async function historyComments(t: RedditThread, upto: number, pace: "all" | number, base?: string): Promise<{ list: RedditComment[]; filling: boolean }> {
  await keep(t, []);
  const key = `${base ?? ""}${t.id}`;
  if ((topRead.get(key) ?? 0) < Date.now() - 6 * 3_600_000) {
    topRead.set(key, Date.now());
    const top = await ask<[Listing<Post>, Listing<Comment>]>(`/comments/${encodeURIComponent(t.id)}?sort=top&limit=500&depth=1&raw_json=1`, base).catch(() => null);
    if (top) await keep(t, trimmed(t, top[1]));
  }
  await readUpTo(t, upto, base, HISTORY_PIECES);
  if (upto > Date.now() - 3 * 3_600_000) await newestComments(t, base);
  const { rows: th } = await pool.query("SELECT backfilled_at, extract(epoch FROM read_to) * 1000 AS read_to FROM reddit_threads WHERE id = $1", [t.id]);
  // Not after a failed read: the phone stops asking every 4 s (useRedditHistory), and opening it again later reads on.
  const filling = !readFailedLately(t) && !th[0]?.backfilled_at && (th[0]?.read_to == null || Number(th[0].read_to) < upto);
  const { rows } = await pool.query(
    `SELECT id, at, score, body, url FROM (
       SELECT id, extract(epoch FROM at) * 1000 AS at, score, body, url,
              row_number() OVER (PARTITION BY floor(extract(epoch FROM at) / 60) ORDER BY score DESC, at) AS rank
         FROM reddit_comments WHERE thread_id = $1 AND at <= to_timestamp($2 / 1000.0) AND score > -3) x
      WHERE $3::int IS NULL OR rank <= $3
      ORDER BY at DESC LIMIT $4`,
    [t.id, upto, pace === "all" ? null : pace, HISTORY_MOST]
  );
  const list = rows.reverse().map((r) => ({ id: r.id as string, sub: t.sub, at: Math.round(Number(r.at)), score: r.score as number, body: r.body as string, url: r.url as string }));
  return { list, filling };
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
 * Discussion", "The Traitors (Australia) S03E11 Discussion Thread", "Episodes 11 + 12"), not a post-episode, day-after, survey, exit
 * interview or season hub one, posted from three hours before airtime to one after.
 *
 * Found for any show from what the app knows of it (the user, 2026-12-20: "traitors Australia isn't always found"): a subreddit can be
 * shared by a format's editions (r/TheTraitors holds Australia's S03E02, New Zealand's S03E02 and the USA's Episode 2), so a title
 * naming another edition ("(USA)", "NZ", "Canada") or another season ("S04", "Season 4", "Survivor 50") is never this one, and a title
 * naming ours ranks first. Of those left, the official thread (pinned, a moderator's or AutoModerator's) ranks above a fan's, then the
 * busiest, then the nearest to airtime.
 */
export type EpisodeAsk = {
  n: number;
  airAt: number;
  /** The season's number, when the app has one. */
  season?: number | null;
  /** The show's own name and its edition's country (a listing's "AU", "US"), when known. */
  show?: string;
  country?: string | null;
  /** The season's own name ("New Blood"), where a spin-off's word may be ours. */
  names?: string;
  /** The season's last episode (a thread may say "Finale" and no number). */
  finale?: boolean;
  /** The airtime's time zone (the season's), for a thread titled by its date ("Episode Discussion - September 27, 2026"). */
  tz?: string | null;
};

/** The words a title names an edition by: whole words, the short codes only in capitals ("US" never "us"). Every format's, never one
 *  show's (memory: universal, not curated). */
const EDITIONS: Record<string, { codes: string[]; words: string[] }> = {
  US: { codes: ["US", "USA"], words: ["America", "American"] },
  UK: { codes: ["UK", "GB"], words: ["Britain", "British", "England"] },
  AU: { codes: ["AU", "AUS"], words: ["Australia", "Australian", "Aussie", "Down Under"] },
  NZ: { codes: ["NZ"], words: ["New Zealand", "Kiwi"] },
  CA: { codes: ["CAN"], words: ["Canada", "Canadian"] },
  IE: { codes: ["IRL"], words: ["Ireland", "Irish"] },
  IN: { codes: [], words: ["India", "Indian"] },
  ZA: { codes: ["SA"], words: ["South Africa"] },
  FR: { codes: [], words: ["France", "French"] },
  DE: { codes: [], words: ["Germany", "German"] },
  NL: { codes: [], words: ["Netherlands", "Dutch"] },
  ES: { codes: [], words: ["Spain", "Spanish", "España"] },
  IT: { codes: [], words: ["Italy", "Italia", "Italian"] },
  PH: { codes: [], words: ["Philippines"] },
  RS: { codes: [], words: ["Srbija", "Serbia"] },
};
const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const editionRes = Object.entries(EDITIONS).map(([code, e]) => ({
  code,
  codes: e.codes.length ? new RegExp(`(?<![A-Za-z])(${e.codes.join("|")})(?![A-Za-z])`) : null,
  words: new RegExp(`(?<![A-Za-z])(${e.words.map(esc).join("|")})(?![A-Za-z])`, "i"),
}));
/** The editions a title names. */
export const editionsIn = (title: string) => editionRes.filter((e) => e.codes?.test(title) || e.words.test(title)).map((e) => e.code);

/** The season a title names, if it does ("S03E02", "S3 E2", "Season 3", "AUS S03", "3x02", "Survivor 51"): a number right after the
 *  show's last word counts for a show that numbers its seasons that way (Survivor 51, Big Brother 27). */
export function seasonIn(title: string, show?: string): number | null {
  const last = show?.replace(/\(.*?\)/g, "").trim().split(/\s+/).pop();
  const m =
    /(?<![A-Za-z])S(\d{1,2})\s*E\s*\d/i.exec(title) ??
    /\bSeason\s*(\d{1,2})\b/i.exec(title) ??
    /(?<![A-Za-z])S(\d{1,2})(?![\dA-Za-z])/.exec(title) ??
    /\b(\d{1,2})x\d{1,2}\b/.exec(title) ??
    (last ? new RegExp(`\\b${esc(last)}\\s+(\\d{1,2})\\b(?!\\s*(\\+|&|and)\\s*\\d)`, "i").exec(title) : null);
  return m ? Number(m[1]) : null;
}

/** A title names episode `n` ("E10", "Ep. 10", "Episode 10", "S03E02", "S3 E2", "3x02", "Episodes 11 + 12"). */
export const namesEpisode = (title: string, n: number, finale = false) =>
  (n === 1 && /\bpremiere\b/i.test(title)) ||
  (finale && /\bfinale\b/i.test(title)) ||
  new RegExp(
    `(\\b(E|Ep\\.?|Episode)\\s*#?0*${n}\\b|(?<![A-Za-z])S\\d+\\s*(E|Ep\\.?)\\s*0*${n}\\b|\\b\\d{1,2}x0*${n}\\b|\\bEpisodes?\\s+(\\d+\\s*(\\+|&|and|-|,)\\s*)*0*${n}\\b)`,
    "i"
  ).test(title);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The airtime's date as a title would have it, in the season's time zone (else the UTC day and the one before: an evening in the
 *  Americas is the next day in UTC). */
export function airDates(airAt: number, tz?: string | null): { month: number; day: number }[] {
  const at = (ms: number, zone: string) => {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: zone, month: "numeric", day: "numeric" }).formatToParts(new Date(ms));
    return { month: Number(p.find((x) => x.type === "month")?.value) - 1, day: Number(p.find((x) => x.type === "day")?.value) };
  };
  try {
    if (tz) return [at(airAt, tz)];
  } catch {
    /* an unknown zone: both days */
  }
  return [at(airAt, "UTC"), at(airAt - 86_400_000, "UTC")];
}
/** A title names the date ("September 27", "Sept 27", "Sep. 27th"). */
const namesDate = (title: string, dates: { month: number; day: number }[]) =>
  dates.some((d) => new RegExp(`\\b${MONTHS[d.month].slice(0, 3)}[a-z]*\\.?\\s+0?${d.day}(st|nd|rd|th)?\\b`, "i").test(title));

/** A discussion or live thread, not one about the episode after it (or a survey, an exit interview, a season's hub). */
const isDiscussion = (title: string) =>
  /\b(discussion|live|thread|chat)\b/i.test(title) &&
  !/\b(post[- ]?(episode|show|game)|day after|survey|megathread|preview|predictions?|rankings?|exit interviews?|hub|recap|voting)\b/i.test(title);

/** Whether `title` is episode `ask.n`'s thread for this show: 0 no, 1 yes, 2 yes and it names our edition. */
export function episodeFit(title: string, ask: EpisodeAsk): 0 | 1 | 2 {
  if (!isDiscussion(title)) return 0;
  // Its number, its "Premiere" or "Finale", or (a show whose threads go by the day: "Big Brother 28 - Episode Discussion - September
  // 27, 2026") an episode thread's date.
  if (!namesEpisode(title, ask.n, ask.finale) && !(/\bepisode\b/i.test(title) && ask.airAt && namesDate(title, airDates(ask.airAt, ask.tz)))) return 0;
  const season = seasonIn(title, ask.show);
  if (season != null && ask.season != null && season !== ask.season) return 0;
  const named = editionsIn(title);
  const ours = ask.country ? ask.country.toUpperCase() : null;
  if (ours && named.length && !named.includes(ours)) return 0;
  // A spin-off ("The Celebrity Traitors", "Survivor: Kids") is another show unless ours carries the word too.
  const spin = /\b(celebrity|junior|kids|teens?)\b/i.exec(title)?.[1];
  if (spin && !new RegExp(`\\b${spin}`, "i").test(`${ask.show ?? ""} ${ask.names ?? ""}`)) return 0;
  return ours && named.includes(ours) ? 2 : 1;
}

/** The old test (an episode's number and a discussion), for callers that know nothing more. */
export const isEpisodeThread = (title: string, n: number) => episodeFit(title, { n, airAt: 0 }) > 0;

type Found = Post & { stickied?: boolean; distinguished?: string | null; author?: string; num_comments?: number };
const official = (p: Found) => !!p.stickied || p.distinguished === "moderator" || p.author === "AutoModerator";
/** A thread for those who already know ("FULL SPOILER Episode Discussion", "SPOILED"), beside the plain one: ranked below it. */
const spoiled = (title: string) => /(?<!un)spoil(ed|ers?)\b/i.test(title);
/** A title sure of its episode on its own: its season and its number ("S42E13", "Survivor 51 | E12"). */
const sure = (title: string, a: EpisodeAsk) => a.season != null && seasonIn(title, a.show) === a.season && namesEpisode(title, a.n, a.finale);

/** Reddit search's time filter for something posted `ago` ms back: the narrowest that still holds it (an episode watched weeks after
 *  it aired: the user, 2026-12-20). */
const timeFilter = (ago: number) => (ago < 6 * 86_400_000 ? "week" : ago < 28 * 86_400_000 ? "month" : ago < 360 * 86_400_000 ? "year" : "all");

/** The search words an episode's thread is titled with: Reddit search matches whole words, so "S03E02" is one word ("E2" never finds
 *  it). OR'd in one search: rare words, so nothing buries them. */
export function episodeForms(n: number, season?: number | null, finale = false): string[] {
  const two = (x: number) => String(x).padStart(2, "0");
  const s = season;
  return [
    ...new Set([
      ...(s != null ? [`S${two(s)}E${two(n)}`, `S${s}E${n}`, `S${two(s)}E${n}`, `S${s}E${two(n)}`] : []),
      `E${n}`,
      `E${two(n)}`,
      `Ep${n}`,
      ...(n === 1 ? ["premiere"] : []),
      ...(finale ? ["finale"] : []),
    ]),
  ];
}

/** Episode `n`'s thread in `sub` (EpisodeAsk; the old call, `(sub, airAt, n)`, still answers). Searched for and looked for on the front
 *  page near airtime, and kept: an episode long aired for hours (its thread is posted for good), one airing now THREAD_MS. Posted from
 *  three hours before airtime to one after; else a title sure of its episode (its season and number) up to 12 hours either side, for
 *  a schedule whose airtime is off (a streaming drop at 3 AM kept as noon). `at`: when it was posted (the route times comments from
 *  there when it's far from the airtime: never earlier than they were said). */
export async function findEpisodeThread(sub: string, asked: EpisodeAsk | number, n?: number, base?: string): Promise<(RedditThread & { at: number }) | null> {
  const a: EpisodeAsk = typeof asked === "number" ? { airAt: asked, n: n! } : asked;
  const { airAt } = a;
  const key = `${base ?? ""}${sub}:ep${a.n}:${a.season ?? ""}:${a.country ?? ""}:${a.finale ? "f" : ""}:${Math.round(airAt / 60_000)}`;
  const had = threads.get(key);
  if (had && had.until > Date.now()) return had.thread as (RedditThread & { at: number }) | null;
  const ago = Date.now() - airAt;
  const search = (query: string) =>
    ask<Listing<Found>>(`/r/${encodeURIComponent(sub)}/search?${new URLSearchParams({ q: query, restrict_sr: "1", sort: "new", t: timeFilter(ago), limit: "100", raw_json: "1" })}`, base).catch(() => null);
  const seen = new Set<string>();
  const pick = (got: (Listing<Found> | null)[]) => {
    const all = got
      .flatMap((g) => (g?.data?.children ?? []) as { data?: Found }[])
      .map((c) => c.data)
      .filter((p): p is Found => !!p?.id && !!p.title && p.created_utc != null && !seen.has(p.id) && !!seen.add(p.id))
      .map((p) => ({ p, at: p.created_utc! * 1000, fit: episodeFit(p.title!, a) }))
      .filter((x) => x.fit > 0);
    const tight = all.filter((x) => x.at >= airAt - 3 * 3_600_000 && x.at <= airAt + 3_600_000);
    const fits = tight.length ? tight : all.filter((x) => Math.abs(x.at - airAt) <= 12 * 3_600_000 && sure(x.p.title!, a));
    return fits.sort(
      (x, y) =>
        Number(official(y.p)) - Number(official(x.p)) ||
        Number(spoiled(x.p.title!)) - Number(spoiled(y.p.title!)) ||
        y.fit - x.fit ||
        (y.p.num_comments ?? 0) - (x.p.num_comments ?? 0) ||
        Math.abs(x.at - airAt) - Math.abs(y.at - airAt)
    )[0];
  };
  // The front page has a live thread the moment it's posted, where search lags it by minutes; an episode days old isn't there.
  const near = ago < 2 * 86_400_000;
  let best = pick(await Promise.all([search(`title:(${episodeForms(a.n, a.season, a.finale).join(" OR ")})`), search(`title:"Episode ${a.n}"`), near ? frontPage(sub, base) : null]));
  // A show whose threads go by the day: its airtime's date, asked only when nothing else was found.
  if (!best) best = pick([await search(airDates(airAt, a.tz).map((d) => `title:"${MONTHS[d.month]} ${d.day}"`).join(" OR "))]);
  const thread = best ? { ...asThread(best.p, sub), at: best.at } : null;
  const old = ago > 86_400_000;
  threads.set(key, { thread, until: Date.now() + (thread ? (old ? 6 * 3_600_000 : THREAD_MS) : old ? 30 * 60_000 : NONE_MS) });
  return thread;
}

/** The subreddits a show's desk names, one or more ("TheTraitors, TheTraitorsAustralia"), three at most. */
export const subsOf = (desk: string | null | undefined) =>
  [
    ...new Set(
      (desk ?? "")
        .split(/[\s,]+/)
        .map((x) => /(?:reddit\.com\/)?r\/([A-Za-z0-9_]{2,21})/i.exec(x)?.[1] ?? x)
        .filter((x) => /^[A-Za-z0-9_]{2,21}$/.test(x))
    ),
  ].slice(0, 3);

const subsFound = new Map<string, { subs: string[]; until: number }>();

/**
 * A show's subreddits when the desk names none: Reddit's subreddit search for its name, keeping the biggest named as the show is, its
 * network's word allowed beside it (r/survivor for Survivor, r/MtvChallenge for The Challenge on MTV, never the little
 * r/thechallenge), and the biggest for its own edition (r/TheTraitorsAustralia beside r/TheTraitors), never another edition's
 * (r/TheTraitorsUS for Australia's) or a side one (r/TheTraitorsArchive). Two at most, kept a day.
 */
export async function subredditsFor(show: string, country: string | null, base?: string, network?: string | null): Promise<string[]> {
  const key = `${base ?? ""}${show}:${country ?? ""}:${network ?? ""}`;
  const had = subsFound.get(key);
  if (had && had.until > Date.now()) return had.subs;
  const flat = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const name = show.replace(/\(.*?\)/g, "").trim();
  const forms = [...new Set([flat(name), flat(name).replace(/^the/, "")])].filter((f) => f.length > 3);
  const ours = country ? EDITIONS[country.toUpperCase()] : undefined;
  const oursWords = ours ? [...ours.codes, ...ours.words].map(flat) : [];
  const net = network ? flat(network.split(/\s+/)[0]) : "";
  const got = await ask<Listing<{ display_name?: string; subscribers?: number }>>(`/subreddits/search?${new URLSearchParams({ q: name, limit: "15", raw_json: "1" })}`, base).catch(() => null);
  // What's left of a subreddit's name once the show's is taken out: "" the show's own, an edition's word, or the network's.
  const left = (f: string) => forms.map((w) => (f.includes(w) ? f.replace(w, "") : null)).find((x) => x != null) ?? null;
  const all = (got?.data?.children ?? [])
    .map((c) => c.data)
    .filter((d): d is { display_name: string; subscribers?: number } => !!d?.display_name)
    .map((d) => ({ name: d.display_name, rest: left(flat(d.display_name)), size: d.subscribers ?? 0 }));
  const biggest = (xs: typeof all) => xs.sort((x, y) => y.size - x.size)[0]?.name;
  const own = biggest(all.filter((x) => x.rest === "" || (!!net && x.rest === net)));
  const edition = biggest(all.filter((x) => x.rest != null && x.rest !== "" && oursWords.includes(x.rest)));
  const subs = [own, edition].filter((x): x is string => !!x);
  subsFound.set(key, { subs, until: Date.now() + (got ? 86_400_000 : 10 * 60_000) });
  return subs;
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
