// Reddit's game threads for the live view (docs/PLAN-live-view.md slice 3; BACKLOG 277, the user's spec): a team's subreddit runs a
// game-day thread ("Game Thread: Broncos at Steelers") whose commenters watch live, so a comment's time is its moment on the
// broadcast. Read-only, with an app-only token (the installed-client grant: REDDIT_CLIENT_ID and REDDIT_USER_AGENT, kept in
// .env.local and Vercel's env, never the repo). One shared read a thread: the thread found once (10 minutes kept), its newest 100
// comments asked at most once per FLOOR_MS an instance, one ask at a time, and the route shared at the edge, so ~6 requests a minute
// a thread whoever's watching live (1,000 a 10 minutes allowed: crowded). Someone behind live is served from the kept copy, which reads
// the comments around their moment as they get there (readFor). No usernames are kept or sent on.
//
// A check's stand-in (scripts/dev-test/fake-reddit.js) answers both hosts at one origin, under `next dev` only, named by the
// request's x-gys-reddit header (redditFor).

import { seenFrom } from "@/lib/game/day-only";
import { gameThread, liveThreads, pregameThread, threadQueries, UNFIT, type ThreadGame } from "@/lib/sports/game-threads";
import type { PoolClient } from "pg";
import { isUsable } from "../reddit-added";
import { pool } from "./db";
import { standing } from "./lines-down";
import { byId, idAt, idTime, PIECE, runOf } from "./reddit-ids";

const WWW = "https://www.reddit.com";
const OAUTH = "https://oauth.reddit.com";
/** The least time between two of this instance's asks for one thread's comments. */
export const FLOOR_MS = 9_000;
/** How long a found thread is kept before it's looked for again. */
const THREAD_MS = 10 * 60_000;
/** How long "none found" is kept: Reddit's search lags a new post by minutes, so a thread posted at airtime is looked for again soon
 *  (the user, 2026-12-09: Survivor's E12 thread, up at 7:45, still "None for this episode yet" at 8:17). */
const NONE_MS = 2 * 60_000;
/** How long "Reddit didn't answer" is: no more asks from here till then, and then another try. */
const AWAY_MS = 30_000;
const TIMEOUT_MS = 10_000;

export interface RedditThread {
  sub: string;
  id: string;
  title: string;
  url: string;
  /** Its comments, as Reddit counted them when it was last looked for (an added one: none kept). */
  count?: number;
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

/** What's left of Reddit's allowance (1,000 asks a 10 minutes, the whole app's), as its last answer said, and until when. */
const allowance = new Map<string, { left: number; until: number }>();
/** The last of the allowance is for whoever's live and for finding threads: a kept thread isn't read on while less than this is left. */
const FOR_LIVE = 200;
const crowded = (base?: string) => ((a) => !!a && a.left < FOR_LIVE && a.until > Date.now())(allowance.get(base ?? "reddit"));

async function ask<T>(path: string, base?: string): Promise<T> {
  const r = await fetch(`${base ?? OAUTH}${path}`, { headers: { Authorization: `Bearer ${await tokenFor(base)}`, "User-Agent": agent() }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const [left, reset] = ["x-ratelimit-remaining", "x-ratelimit-reset"].map((h) => Number(r.headers.get(h) ?? NaN));
  if (Number.isFinite(left) && Number.isFinite(reset)) allowance.set(base ?? "reddit", { left, until: Date.now() + reset * 1000 });
  if (r.status === 401) tokens.delete(base ?? "reddit");
  if (!r.ok) throw new Error(`Reddit answered ${r.status}`);
  return (await r.json()) as T;
}

type Listing<D> = { data?: { children?: { kind?: string; data?: D }[] } };
type Post = { id?: string; title?: string; created_utc?: number; permalink?: string; subreddit?: string; num_comments?: number };
type Comment = { id?: string; body?: string; created_utc?: number; /** When it was last changed, in seconds; false where it never was. */ edited?: number | boolean; score?: number; permalink?: string; subreddit?: string; author?: string };

/** What a look for a place's live thread came to. `away`: Reddit didn't answer, so whether there's one isn't known. */
type Look = { thread: RedditThread | null; away?: true; /** Its thread for the hours before (note 1200), seen on the same look. */ before?: RedditThread | null };
/** ...and what it's told to whoever asks for more than the thread. */
export type Heard = { away?: boolean; before?: RedditThread[] };
const threads = new Map<string, Look & { until: number; looking?: Promise<Look> }>();
/** A thread due another look is still the one to open on for this long: whoever comes in has its comments, not the second a look takes (note 1199). */
const STANDS_MS = 6 * 3_600_000;

/** A place's thread as it was last found, looked for by `look` when that's due: one look at a time however many ask. Where one was found before, they have
 *  that one meanwhile, and the next to ask has what the look came to. */
async function lookedFor(key: string, heard: Heard | undefined, look: (had: RedditThread | null) => Promise<Look & { until: number }>): Promise<RedditThread | null> {
  const had = threads.get(key);
  const say = (x: Look) => {
    if (heard && x.away) heard.away = true;
    if (heard && x.before) (heard.before ??= []).push(x.before);
    return x.thread;
  };
  if (had && had.until > Date.now()) return say(had);
  let looking = had?.looking;
  if (!looking) {
    looking = look(had?.thread ?? null).then((x) => (threads.set(key, x), x));
    const was = { thread: had?.thread ?? null, before: had?.before, until: had?.until ?? 0 };
    threads.set(key, { ...was, looking });
    looking.catch(() => threads.set(key, was));
  }
  return had?.thread && Date.now() < had.until + STANDS_MS ? say(had) : say(await looking);
}

/** A subreddit's front page (hot, its pinned posts first): a live or game thread is pinned while it runs, and the front page has it the
 *  moment it's posted, where search can lag it by minutes. Read alongside the search. */
const frontPage = (sub: string, base?: string) =>
  ask<Listing<Post>>(`/r/${encodeURIComponent(sub)}/hot?${new URLSearchParams({ limit: "25", raw_json: "1" })}`, base).catch(() => null);

/** Listings' posts, each once, as the title rules read them (lib/sports/game-threads.ts). */
function postsOf(got: (Listing<Post> | null)[]) {
  const by = new Map<string, Post>();
  for (const c of got.flatMap((g) => g?.data?.children ?? [])) if (c.data?.id && c.data.title && c.data.created_utc != null) by.set(c.data.id, c.data);
  return [...by.values()].map((post) => ({ post, title: post.title!, at: post.created_utc! * 1000, comments: post.num_comments ?? 0 }));
}

/** Last night's loudest episode threads anywhere, by how many comments: which subreddit's and what it's titled, for tv-listings.ts talkOf to say of which
 *  show. One ask. */
export async function loudest(base?: string): Promise<{ sub: string; title: string; comments: number }[]> {
  const got = await ask<Listing<Post>>(`/search?${new URLSearchParams({ q: 'title:"episode discussion"', sort: "comments", t: "day", limit: "100", raw_json: "1" })}`, base);
  return postsOf([got]).map((p) => ({ sub: p.post.subreddit ?? "", title: p.title, comments: p.comments }));
}

const asThread = (p: Post, sub: string): RedditThread => ({
  sub: p.subreddit || sub,
  id: p.id!,
  title: p.title!,
  url: `https://www.reddit.com${p.permalink ?? `/r/${p.subreddit || sub}/comments/${p.id}`}`,
  count: p.num_comments ?? 0,
});

/**
 * The game's live thread in a subreddit (which of its posts is one: lib/sports/game-threads.ts gameThread), looked for in its search
 * and on its front page (frontPage); then, only when neither has it, among the titles naming both teams. Kept THREAD_MS; none found, or
 * one of two that could be it, NONE_MS (a thread posted later, or the one people move to, is found on a later look); a game over a day
 * ago, hours. When one of its asks fails, a thread it had stays.
 */
export function findThread(sub: string, game: ThreadGame, base?: string, heard?: Heard): Promise<RedditThread | null> {
  return lookedFor(`${base ?? ""}${sub}:${Math.round(game.startsAt / 60_000)}:${game.teams.join(",")}`, heard, (had) => lookForThread(sub, game, had, base));
}
async function lookForThread(sub: string, game: ThreadGame, had: RedditThread | null, base?: string): Promise<Look & { until: number }> {
  const ago = Date.now() - game.startsAt;
  const search = (q: string) => ask<Listing<Post>>(`/r/${encodeURIComponent(sub)}/search?${new URLSearchParams({ q, restrict_sr: "1", sort: "new", t: timeFilter(ago), limit: "25", raw_json: "1" })}`, base).catch(() => null);
  const [words, both] = threadQueries(game);
  let got: (Listing<Post> | null)[] = await Promise.all([search(words), ago < 2 * 86_400_000 ? frontPage(sub, base) : null]);
  let found = gameThread(postsOf(got), game);
  if (!found && both) {
    got = [...got, await search(both)];
    found = gameThread(postsOf(got), game);
  }
  const thread = found ? asThread(found.post.post, sub) : got.every(Boolean) ? null : had;
  const away = !thread && !got[0];
  const before = pregameThread(postsOf(got), game);
  return { thread, ...(away && { away }), before: before && asThread(before.post, sub), until: Date.now() + (away ? AWAY_MS : !found?.sure ? NONE_MS : ago > 86_400_000 ? 6 * 3_600_000 : THREAD_MS) };
}

/** A thread offered to someone adding one by hand: when it was posted, and its comments. */
export type OfferedThread = RedditThread & { at: number; count: number };
const offered = new Map<string, { until: number; posts: Promise<ReturnType<typeof postsOf> | null> }>();
/** Reddit's answer to `key` kept a minute, for everyone looking (null: it didn't answer, and the next look asks again). */
function offeredPosts(key: string, read: () => Promise<Listing<Post> | null>) {
  const had = offered.get(key);
  if (had && had.until > Date.now()) return had.posts;
  if (offered.size > 200) offered.clear();
  const posts = read().then((l) => (l ? postsOf([l]) : (offered.delete(key), null)));
  offered.set(key, { until: Date.now() + 60_000, posts });
  return posts;
}

/**
 * Threads to choose from by hand (the user, 2026-12-22: "a way to manually add a reddit thread"), near `at`, an episode's airtime or a
 * game's start: with words (`q`), these subreddits' with those words; without, the likely live ones (game-threads.ts liveThreads) and then
 * whatever people are commenting in most an hour. Null when Reddit didn't answer, or its allowance is nearly spent (that's for who's
 * watching).
 */
export async function offeredThreads(subs: string[], { q, at, show }: { q: string | null; at: number; show: boolean }, base?: string): Promise<OfferedThread[] | null> {
  if (crowded(base)) return null;
  const search = (sub: string) => ask<Listing<Post>>(`/r/${encodeURIComponent(sub)}/search?${new URLSearchParams({ q: q!, restrict_sr: "1", sort: "relevance", t: "month", limit: "15", raw_json: "1" })}`, base).catch(() => null);
  const got = await Promise.all(subs.map(async (sub) => ({ sub, posts: await offeredPosts(`${base ?? ""}${sub}:${q ?? ""}`, () => (q ? search(sub) : frontPage(sub, base))) })));
  if (got.every((g) => !g.posts)) return null;
  const lists = got.map(({ sub, posts }) => {
    const usable = (posts ?? []).filter((x) => x.comments > 0 && isUsable(x.at, at));
    const likely = q ? [] : liveThreads(usable, at, show ? isDiscussion : undefined);
    const rate = (x: (typeof usable)[number]) => x.comments / Math.max(1, (Date.now() - x.at) / 3_600_000);
    const rest = usable.filter((x) => !likely.includes(x));
    return [...likely, ...(q ? rest : rest.sort((a, b) => rate(b) - rate(a)))].map((x) => ({ ...asThread(x.post, sub), at: x.at, count: x.comments }));
  });
  // A game's two subreddits in turn, so the busier one's posts don't push the other's own thread off.
  return Array.from({ length: Math.max(...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat();
}

const comments = new Map<string, { at: number; list: RedditComment[]; asking: Promise<RedditComment[]> | null; /** Reddit didn't answer the last time. */ away?: boolean }>();

/** One changed later than this after it was posted isn't shown: it stands at the moment it was posted, and what it says now ("EDIT: so glad it was her") can be from after the end. A slip of the thumb's put
 *  right at once. */
const CHANGED_S = 10 * 60;
const changed = (c: Comment) => typeof c.edited === "number" && c.edited - c.created_utc! > CHANGED_S;
/** A thread's comments as Reddit lists them, trimmed (deleted, removed, AutoModerator's and what's been changed since left out; no usernames). */
function trimmed(t: RedditThread, list: Listing<Comment> | undefined): RedditComment[] {
  return (list?.data?.children ?? [])
    .filter((c) => c.kind === "t1" && c.data?.id && c.data.body && c.data.created_utc != null)
    .map((c) => c.data!)
    .filter((c) => !/^\[(deleted|removed)\]$/.test(c.body!.trim()) && c.author !== "AutoModerator" && !changed(c))
    .map((c) => ({ id: c.id!, sub: t.sub, at: Math.round(c.created_utc! * 1000), score: c.score ?? 0, body: c.body!.slice(0, 600), url: `https://www.reddit.com${c.permalink ?? ""}`.slice(0, 300) }));
}

/**
 * Kept for whoever watches later (migration 0461): the thread, and each comment read (its score as of this read). The rows older than two
 * days go, now and then as threads are read and every day with the listings job (tv-listings.ts), so none is here longer whoever's watching
 * (nobody watches a game or an episode much past 48 hours: the user; and it's as long as we've told Reddit, December 28, 2026). Never in
 * the way of the read: a failure here is only logged.
 */
async function keep(t: RedditThread, list: RedditComment[]): Promise<void> {
  try {
    await pool.query("INSERT INTO reddit_threads (id, sub, title) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING", [t.id, t.sub.slice(0, 24), t.title.slice(0, 320)]);
    await keepComments(pool, t, list);
    await clearOld();
  } catch (e) {
    console.error("[reddit] keep:", (e as Error).message);
  }
}

/** The daily job's, and one read in fifty's. */
export const clearOldThreads = async (): Promise<void> => void (await pool.query("DELETE FROM reddit_threads WHERE created_at < now() - interval '2 days'"));
const clearOld = async () => (Math.random() < 0.02 ? clearOldThreads() : undefined);

async function keepComments(db: Pick<typeof pool, "query">, t: RedditThread, list: RedditComment[]): Promise<void> {
  if (!list.length) return;
  await db.query(
    `INSERT INTO reddit_comments (thread_id, id, at, score, body, url)
       SELECT $1, x.id, to_timestamp(x.at / 1000.0), x.score, x.body, x.url
         FROM unnest($2::text[], $3::float8[], $4::int[], $5::text[], $6::text[]) AS x(id, at, score, body, url)
       ON CONFLICT (thread_id, id) DO UPDATE SET score = EXCLUDED.score`,
    [t.id, list.map((c) => c.id), list.map((c) => c.at), list.map((c) => c.score), list.map((c) => c.body), list.map((c) => c.url)]
  );
}

/** A thread's newest 100 top-level comments, at most once per FLOOR_MS an instance; each read kept (keep). */
export async function newestComments(t: RedditThread, base?: string): Promise<RedditComment[]> {
  const key = `${base ?? ""}${t.id}`;
  const had = comments.get(key);
  if (had && (Date.now() - had.at < FLOOR_MS || had.asking)) return standing(await (had.asking ?? had.list));
  const failed = { away: false };
  const asking = ask<[Listing<Post>, Listing<Comment>]>(`/comments/${encodeURIComponent(t.id)}?sort=new&limit=100&depth=1&raw_json=1`, base)
    .then(([, list]) => trimmed(t, list))
    .then(async (list) => (await keep(t, list), list))
    .catch(() => ((failed.away = true), had?.list ?? []));
  comments.set(key, { at: Date.now(), list: had?.list ?? [], asking });
  const list = await asking;
  comments.set(key, { at: Date.now(), list, asking: null, ...(failed.away && { away: true }) });
  return standing(list);
}

/** How far past someone's moment a kept thread is read. */
const LOOKAHEAD_MS = 5 * 60_000;
/** The most asks one request makes of a kept thread (each about half a second): a viewer's 20 s ask keeps well ahead of a busy one. */
const PIECES_A_READ = 3;
/** The least time between two asks for a thread's ids. Under the two minutes someone behind live is behind at least (the routes'
 *  windowOf), so what's said now is read before their moment gets to it. */
const LOOK_MS = 60_000;
/** Past this, a request asks no more of a slow Reddit: the next one reads on. */
const READ_MOST_MS = 8_000;
/** The most threads read at once here: each holds one of the pool's ten connections (its lock) while Reddit answers. */
const READERS = 4;
const reading = new Set<string>();

type More = { kind?: string; data?: { children?: string[]; parent_id?: string } };
type Thing = { kind?: string; data?: Comment & { parent_id?: string } };

/**
 * A kept thread read as people get there (the user, 2026-11-29: on demand, paused when nobody's watching): the comments around someone's
 * moment, `from` to `to` and LOOKAHEAD_MS on, that aren't kept yet. Reddit can't give a thread's comments by time, but it lists all their
 * ids in one small ask (idsOf), and an id is its moment (idTime). So a thread's row has the ids still unread (`more_ids`) and when they
 * were last asked for (`read_to`): everything posted before then is kept, or unread and in the list. Someone who gets past that has the
 * ids asked for again (LOOK_MS apart at least), and only those not kept are added. A thread is whole once it's been asked for after its
 * end, never before: read to its end while its game was on, it was marked whole for good until 2026-12-22 (r/detroitlions kept 1,209
 * of 7,956). Threads kept then read on from here the same way.
 *
 * Shared by everyone (what's read is kept for all), `most` asks a request, one reader a thread at a time (anyone else serves what's
 * kept), none for a minute after one fails, none while Reddit's allowance is nearly spent (crowded), and nothing when nobody asks.
 * Answers whether asking again soon would bring more of `from` to `to`.
 */
async function readFor(t: RedditThread, from: number, to: number, base?: string, most = PIECES_A_READ): Promise<boolean> {
  if (readFailedLately(t)) return false;
  const end = to + LOOKAHEAD_MS;
  // Both bounds by id: read in SQL as they sort here ("C": digits, then letters).
  const [lo, now, hi] = [from > 0 ? idAt(from) : "", idAt(to + 1000), idAt(end)];
  const { rows } = await pool.query(
    `SELECT extract(epoch FROM read_to) * 1000 AS looked, more_ids[1] AS one,
            EXISTS (SELECT 1 FROM unnest(more_ids) x WHERE x COLLATE "C" >= $2 AND x COLLATE "C" < $3) AS unread
       FROM reddit_threads WHERE id = $1 AND more_ids IS NOT NULL`,
    [t.id, lo, hi]
  );
  const old = !!rows[0]?.one && idTime(rows[0].one as string) == null;
  const due = (looked: number | null) => looked == null || looked < Math.min(end, Date.now() - LOOK_MS);
  if (rows[0] && !due(Number(rows[0].looked)) && !(old || rows[0].unread)) return false;
  const key = `${base ?? ""}${t.id}`;
  if (reading.has(key) || reading.size >= READERS) return true;
  if (crowded(base)) return false;
  reading.add(key);
  const began = Date.now();
  let client: PoolClient | null = null;
  let broken = false;
  const onError = () => (broken = true);
  try {
    client = await pool.connect();
    client.on("error", onError);
    // A transaction's lock, so none is ever left held (lib/server/catch-up.ts underSeasonLock).
    await client.query("BEGIN; SET LOCAL idle_in_transaction_session_timeout = '1min'");
    if (!rows[0]) await client.query("INSERT INTO reddit_threads (id, sub, title) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING", [t.id, t.sub.slice(0, 24), t.title.slice(0, 320)]);
    const { rows: held } = await client.query(
      "SELECT pg_try_advisory_xact_lock(hashtext('reddit:' || id)) AS ok, more_ids, extract(epoch FROM read_to) * 1000 AS looked FROM reddit_threads WHERE id = $1",
      [t.id]
    );
    if (!held[0]?.ok) return true;
    let ids = ((held[0].more_ids as string[] | null) ?? []).sort(byId);
    let looked = held[0].more_ids && held[0].looked != null ? Number(held[0].looked) : null;
    let fresh: string[] = [];
    let failed: unknown = null;
    const read: string[] = [];
    const list: RedditComment[] = [];
    try {
      let pieces = most;
      if (due(looked)) {
        const all = await idsOf(t, base);
        pieces--;
        if (looked == null) fresh = all;
        else {
          // Posted since the last look (a minute's grace: Reddit can list one a moment late), and not kept.
          const since = all.length && idTime(all[0]) != null ? idAt(looked - LOOK_MS) : "";
          const { rows: x } = await client.query("SELECT x.id FROM unnest($2::text[]) AS x(id) WHERE NOT EXISTS (SELECT 1 FROM reddit_comments c WHERE c.thread_id = $1 AND c.id = x.id)", [t.id, all.filter((id) => byId(id, since) >= 0)]);
          const has = new Set(ids);
          fresh = x.map((r) => r.id as string).filter((id) => !has.has(id));
        }
        looked = began;
        ids = [...ids, ...fresh].sort(byId);
      }
      const timed = !ids.length || idTime(ids[0]) != null;
      const run = timed ? runOf(ids, lo, now, hi, pieces * PIECE) : ids.slice(0, pieces * PIECE);
      for (let i = 0; i < run.length && Date.now() - began < READ_MOST_MS; i += PIECE) {
        const piece = run.slice(i, i + PIECE);
        list.push(...(await byIds(t, piece, base)));
        read.push(...piece);
      }
    } catch (e) {
      failed = e;
    }
    // What was read is kept even when a later ask failed.
    await keepComments(client, t, list);
    if (looked != null)
      await client.query(
        `UPDATE reddit_threads t SET read_to = to_timestamp($2 / 1000.0), more_ids = n.ids,
                backfilled_at = CASE WHEN n.ids = '{}' AND to_timestamp($2 / 1000.0) > (SELECT max(at) FROM reddit_comments WHERE thread_id = $1) + interval '3 hours' THEN now() END
           FROM (SELECT ARRAY(SELECT x.id FROM unnest((SELECT coalesce(more_ids, '{}') FROM reddit_threads WHERE id = $1) || $3::text[]) AS x(id) LEFT JOIN unnest($4::text[]) AS y(id) ON y.id = x.id WHERE y.id IS NULL) AS ids) n
          WHERE t.id = $1`,
        [t.id, looked, fresh, read]
      );
    if (failed) throw failed;
    const done = new Set(read);
    return ids.some((id) => byId(id, lo) >= 0 && byId(id, now) < 0 && !done.has(id));
  } catch (e) {
    readFailed.set(t.id, Date.now());
    console.error("[reddit] read:", (e as Error).message);
    return false;
  } finally {
    await client?.query("COMMIT").catch(() => (broken = true));
    client?.removeListener("error", onError);
    client?.release(broken);
    reading.delete(key);
    await clearOld().catch(() => undefined);
  }
}

/** Every top-level comment's id in a thread, in one small ask (one comment, and a "more" stub with the rest: 110 KB for 8,000). The
 *  stub's order isn't the order they were posted (a heap's: each after its parent in the list), so they're sorted by id. */
async function idsOf(t: RedditThread, base?: string): Promise<string[]> {
  const [, l] = await ask<[Listing<Post>, { data?: { children?: (Thing | More)[] } }]>(`/comments/${encodeURIComponent(t.id)}?sort=old&limit=1&depth=1&raw_json=1`, base);
  const ids = (l?.data?.children ?? []).flatMap((c) => (c.kind === "more" ? ((c as More).data?.parent_id === `t3_${t.id}` ? ((c as More).data?.children ?? []) : []) : [(c as Thing).data?.id ?? ""]));
  return [...new Set(ids)].filter(Boolean).sort(byId);
}

/** A hundred of a thread's top-level comments by their ids. */
async function byIds(t: RedditThread, ids: string[], base?: string): Promise<RedditComment[]> {
  const link = `t3_${t.id}`;
  const q = new URLSearchParams({ api_type: "json", link_id: link, children: ids.join(","), sort: "old", depth: "1", raw_json: "1" });
  const m = await ask<{ json?: { data?: { things?: Thing[] } } }>(`/api/morechildren?${q}`, base);
  return trimmed(t, { data: { children: (m.json?.data?.things ?? []).filter((x) => x.kind === "t1" && x.data?.parent_id === link) } });
}

/** A thread whose read failed (a 429, a thread taken down), by id: when. Its reads wait READ_BACKOFF_MS (release 1's review: a failed
 *  read never moved read_to, so every open watch along asked again every 4 s, each time Reddit again, past its rate limit). */
const readFailed = new Map<string, number>();
const READ_BACKOFF_MS = 60_000;
const readFailedLately = (t: RedditThread) => (readFailed.get(t.id) ?? 0) > Date.now() - READ_BACKOFF_MS;

const topRead = new Map<string, number>();
const TOP_MS = 6 * 3_600_000;
/** A thread's 500 most upvoted comments, kept: one ask a thread every six hours (`every`). A long thread opened late has its best at once, and
 *  the rest as it's read (readFor). */
async function readTop(t: RedditThread, base?: string, every = TOP_MS): Promise<void> {
  const key = `${base ?? ""}${t.id}`;
  if ((topRead.get(key) ?? 0) > Date.now() - every) return;
  topRead.set(key, Date.now());
  const top = await ask<[Listing<Post>, Listing<Comment>]>(`/comments/${encodeURIComponent(t.id)}?sort=top&limit=500&depth=1&raw_json=1`, base).catch(() => null);
  if (top) await keep(t, trimmed(t, top[1]));
}

/** The most comments a window answers with: a busy team thread (r/49ers' was 10,715 comments on 2026-12-06, 50 to 70 a minute and
 *  far more after a score) fills a 6-minute window past 300. */
const WINDOW_MOST = 400;

/**
 * A thread's comments from `from` to `to` (ms) for someone behind live: what's kept, the ones there not read yet read first (readFor),
 * WINDOW_MOST at most, oldest first. When there are more, it's the newest that stay: someone's moment is near the
 * window's end (data.ts redditWindow: five minutes before it, one after), and a cut from the oldest end left a busy thread's
 * comments at their moment out (the user, 2026-12-06: "comments don't seem to be coming in as frequent as I'd hope"). `before`: that
 * many from just before the window too (half an hour back at most), so a quiet thread has some to open with (the user, 2026-12-16:
 * "when we jump back in its empty until the next").
 */
export async function windowComments(t: RedditThread, from: number, to: number, base?: string, before = 0): Promise<RedditComment[]> {
  await readFor(t, from, to, base);
  return keptBetween(t, from, to, before);
}
async function keptBetween(t: RedditThread, from: number, to: number, before = 0): Promise<RedditComment[]> {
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
  return standing(rows.map((r) => ({ id: r.id as string, sub: t.sub, at: Math.round(Number(r.at)), score: r.score as number, body: r.body as string, url: r.url as string })));
}

/** The most a history answers with at every comment (pace "all"): a phone's chat holds this many without strain. */
export const HISTORY_MOST = 1500;
/** The asks a history request makes (each about half a second; Reddit's 1,000 asks a 10 minutes is the app's, so a long thread is
 *  read over several requests, its top comments first: historyComments). */
const HISTORY_PIECES = 6;
/** A thread's comments counted `every` ms, from `from` (ms). */
export type RedditCounts = { sub: string; from: number; every: number; n: number[] };
const COUNTS_EVERY_MS = 10_000;
/** What's longer ago than this before the mark (a thread posted the day before) is counted together at its start. */
const COUNTS_BACK_MS = 8 * 3_600_000;

/**
 * A thread's comments up to `upto` (ms), for someone opening the watch along at their mark (the user, 2026-12-20: "when I load into a
 * show in watch along, I want the previous comments to show up from my starting time"): everything kept from the thread's start, at
 * their pace (`pace`: every comment, the newest HISTORY_MOST at most; or the `pace` most upvoted of each minute, as the chat would have
 * brought them). One shared read: the thread's top 500 by votes once (so a long thread watched later opens full), then the rest from
 * their mark back (readFor, HISTORY_PIECES a request); all of it kept for everyone. `filling`: some of it isn't read yet, so asking
 * again brings more (never after a failed read: the phone stops asking every 4 s, useRedditHistory, and opening it again reads on).
 * `counts`: how many there were in all, ten seconds at a time, for the talk's folded stretches ("77 from Reddit": src/lib/talk.ts).
 */
export async function historyComments(t: RedditThread, upto: number, pace: "all" | number, base?: string): Promise<{ list: RedditComment[]; filling: boolean; counts: RedditCounts }> {
  await readTop(t, base);
  const filling = await readFor(t, 0, upto, base, HISTORY_PIECES);
  return { ...(await keptUpTo(t, upto, pace)), filling };
}
async function keptUpTo(t: RedditThread, upto: number, pace: "all" | number): Promise<{ list: RedditComment[]; counts: RedditCounts }> {
  const [{ rows }, { rows: by }, { rows: left }] = await Promise.all([
    pool.query(
      `SELECT id, at, score, body, url FROM (
         SELECT id, extract(epoch FROM at) * 1000 AS at, score, body, url,
                row_number() OVER (PARTITION BY floor(extract(epoch FROM at) / 60) ORDER BY score DESC, at) AS rank
           FROM reddit_comments WHERE thread_id = $1 AND at < to_timestamp($2 / 1000.0) AND score > -3) x
        WHERE $3::int IS NULL OR rank <= $3
        ORDER BY at DESC LIMIT $4`,
      [t.id, upto, pace === "all" ? null : pace, HISTORY_MOST]
    ),
    pool.query(
      `SELECT greatest(floor(extract(epoch FROM at) * 1000 / $3::float8), floor(($2::float8 - ${COUNTS_BACK_MS}) / $3::float8))::float8 AS b, count(*)::int AS n
         FROM reddit_comments WHERE thread_id = $1 AND at < to_timestamp($2::float8 / 1000.0) AND score > -3 GROUP BY 1 ORDER BY 1`,
      [t.id, upto, COUNTS_EVERY_MS]
    ),
    // (Those Reddit's told us of and we've yet to read are counted too, by the time in their ids: a game's thread is never read whole for this.)
    pool.query(`SELECT x AS id FROM reddit_threads, unnest(more_ids) x WHERE reddit_threads.id = $1 AND x COLLATE "C" < $2`, [t.id, idAt(upto)]),
  ]);
  const since = Math.floor((upto - COUNTS_BACK_MS) / COUNTS_EVERY_MS);
  for (const x of left) {
    const at = idTime(x.id as string);
    if (at != null) by.push({ b: Math.max(since, Math.floor(at / COUNTS_EVERY_MS)), n: 1 });
  }
  by.sort((a, b) => a.b - b.b);
  const list = await standing(rows.reverse().map((r) => ({ id: r.id as string, sub: t.sub, at: Math.round(Number(r.at)), score: r.score as number, body: r.body as string, url: r.url as string })));
  const n = by.length ? new Array<number>(by[by.length - 1].b - by[0].b + 1).fill(0) : [];
  for (const x of by) n[x.b - by[0].b] += x.n;
  return { list, counts: { sub: t.sub, from: (by[0]?.b ?? 0) * COUNTS_EVERY_MS, every: COUNTS_EVERY_MS, n } };
}

/** A game's most upvoted are asked for again this often, while people keep coming into it. */
const TOP_GAME_MS = 15 * 60_000;
/** Whether everything in a thread up to `upto` is kept already. */
async function isRead(t: RedditThread, upto: number): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM reddit_threads WHERE id = $1 AND more_ids IS NOT NULL AND read_to >= to_timestamp($3::float8 / 1000.0) AND NOT EXISTS (SELECT 1 FROM unnest(more_ids) x WHERE x COLLATE "C" < $2)`,
    [t.id, idAt(upto), upto]
  );
  return rows.length > 0;
}

/** A thread as somebody has it who's just come in. `history` and `counts`: up to `upto` (keptUpTo). `comments`: those around their moment, as a window or the
 *  newest has them. `next`: when the first is said after that, where none has been since `begins`. `filling`: asked again soon, there's more of it. `away`:
 *  Reddit didn't answer, and there's nothing of it here. */
export type Opened = { history: RedditComment[]; counts: RedditCounts; comments: RedditComment[]; filling: boolean; next: number | null; away: boolean };

/**
 * Coming into a watch along, in one ask (note 1199; it was three, one after another): all there is up to `upto` (ms; the last whole minute that has reached
 * them, or the next), and what's around it. What's asked of Reddit is asked at once, and only what the first look needs: a show's whole thread is read on as it's
 * asked for `again`. `whole`: a show's. A game's thread, thousands long, is never read whole for this: its most upvoted, and behind live the ten minutes before.
 */
export async function openComments(t: RedditThread, { upto, begins, pace, whole, again }: { upto: number; begins: number; pace: "all" | number; whole: boolean; again: boolean }, base?: string): Promise<Opened> {
  const [from, to] = [upto - 5 * 60_000, upto + 2 * 60_000];
  const live = to >= Date.now() - 2 * 60_000;
  const had = await isRead(t, Math.min(upto, Date.now() - LOOK_MS));
  const [newest, filling] = await Promise.all([
    live ? newestComments(t, base) : null,
    whole ? readFor(t, 0, Math.min(to, Date.now()), base, again ? HISTORY_PIECES : 2) : live ? false : readFor(t, from - 5 * 60_000, to, base),
    had ? null : readTop(t, base, whole ? TOP_MS : TOP_GAME_MS),
  ]);
  const [{ list, counts }, comments] = await Promise.all([keptUpTo(t, upto, pace), newest ?? keptBetween(t, from, to)]);
  const quiet = !list.some((c) => c.at >= begins);
  const away = !list.length && !comments.length && (readFailedLately(t) || !!newestAway(t, base));
  return { history: list, counts, comments, filling, next: quiet && !filling && !away ? await firstAfter(t, Math.max(upto, begins), base) : null, away };
}
/** What people said in the hours before it, in the thread a subreddit puts up for them (note 1200): as it stood at `cut` (ms), before anybody could have seen any of it. */
export async function beforeComments(t: RedditThread, cut: number, base?: string): Promise<{ history: RedditComment[]; counts: RedditCounts }> {
  const from = cut - 6 * 3_600_000;
  await readFor(t, from, cut, base, 2);
  const history = (await keptBetween(t, from, cut - 1)).slice(-BEFORE_MOST);
  // (Those that are here are what's counted: the thread's hundreds from the afternoon aren't this.)
  const start = Math.floor((history[0]?.at ?? cut) / COUNTS_EVERY_MS);
  const n: number[] = Array.from({ length: history.length ? Math.floor(history[history.length - 1].at / COUNTS_EVERY_MS) - start + 1 : 0 }, () => 0);
  for (const c of history) n[Math.floor(c.at / COUNTS_EVERY_MS) - start]++;
  return { history, counts: { sub: t.sub, from: start * COUNTS_EVERY_MS, every: COUNTS_EVERY_MS, n } };
}
const BEFORE_MOST = 60;
/** A thread of its own with this many from before it began has the talk from then already. */
export const BEFORE_ENOUGH = 20;

const newestAway = (t: RedditThread, base?: string) => comments.get(`${base ?? ""}${t.id}`)?.away;

/** When the first comment from `after` on was posted, or null: none yet. One Reddit's only told us the id of is read first (it may be a bot's, or gone). */
async function firstAfter(t: RedditThread, after: number, base?: string): Promise<number | null> {
  const look = async () => {
    const { rows } = await pool.query(
      `SELECT (SELECT json_agg(c) FROM (SELECT id, extract(epoch FROM at) * 1000 AS at FROM reddit_comments WHERE thread_id = $1 AND at >= to_timestamp($2 / 1000.0) AND score > -3 ORDER BY at LIMIT 5) c) AS kept,
              (SELECT min(x COLLATE "C") FROM reddit_threads, unnest(more_ids) x WHERE reddit_threads.id = $1 AND x COLLATE "C" >= $3) AS unread`,
      [t.id, after, idAt(after)]
    );
    const at = (await standing((rows[0]?.kept ?? []) as { id: string; at: number }[]))[0]?.at ?? null;
    return { at: at == null ? null : Math.round(Number(at)), unread: rows[0]?.unread ? idTime(rows[0].unread as string) : null };
  };
  let x = await look();
  if (x.unread != null && (x.at == null || x.unread < x.at)) {
    await readFor(t, x.unread, x.unread + 60_000, base, 1);
    x = await look();
  }
  return x.at;
}

/**
 * A game's recap (BACKLOG 306): the thread's most voted comment in each part of the game (`windows`, ms: a quarter, a period, a
 * scoring inning), from the kept copy: the thread's most upvoted read first (readTop), the rest from the end back (readFor, a few asks
 * a request: a long thread fills in over the recap's next). `window` is the part's index.
 */
export async function bestComments(t: RedditThread, windows: { from: number; to: number }[], base?: string): Promise<(RedditComment & { window: number })[]> {
  if (!windows.length) return [];
  await readTop(t, base);
  await readFor(t, Math.min(...windows.map((w) => w.from)), Math.min(Math.max(...windows.map((w) => w.to)), Date.now()), base);
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (w.i) w.i AS window, c.id, extract(epoch FROM c.at) * 1000 AS at, c.score, c.body, c.url
       FROM unnest($2::float8[], $3::float8[]) WITH ORDINALITY AS w(f, t, i)
       JOIN reddit_comments c ON c.thread_id = $1 AND c.at >= to_timestamp(w.f / 1000.0) AND c.at < to_timestamp(w.t / 1000.0) AND c.score > 0
      ORDER BY w.i, c.score DESC, c.at`,
    [t.id, windows.map((w) => w.from), windows.map((w) => w.to)]
  );
  return standing(rows.map((r) => ({ window: Number(r.window) - 1, id: r.id as string, sub: t.sub, at: Math.round(Number(r.at)), score: r.score as number, body: r.body as string, url: r.url as string })));
}

/** What a thread liked most between two times (ms), as it was said: its most upvoted read once (readTop), the oldest first. For a night long
 *  over (Channels: what Reddit said the night an episode aired). */
export async function likedComments(t: RedditThread, from: number, to: number, most: number, base?: string): Promise<RedditComment[]> {
  await readTop(t, base);
  const { rows } = await pool.query(
    `SELECT * FROM (SELECT id, extract(epoch FROM at) * 1000 AS at, score, body, url FROM reddit_comments
        WHERE thread_id = $1 AND at >= to_timestamp($2 / 1000.0) AND at < to_timestamp($3 / 1000.0) AND score > 1 ORDER BY score DESC LIMIT $4) liked ORDER BY at`,
    [t.id, from, to, most]
  );
  return standing(rows.map((r) => ({ id: r.id as string, sub: t.sub, at: Math.round(Number(r.at)), score: r.score as number, body: r.body as string, url: r.url as string })));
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
  !/\b((post|pre)[- ]?(episode|show|game)|day after|survey|megathread|preview|predictions?|rankings?|exit interviews?|hub|recap|voting)\b/i.test(title);

/** Whether `title` is episode `ask.n`'s thread for this show: 0 no, 1 yes, 2 yes and it names our edition. */
export function episodeFit(title: string, ask: EpisodeAsk): 0 | 1 | 2 {
  return isDiscussion(title) ? namesIt(title, ask) : 0;
}
/** ...and its thread for the hours before (note 1200): a discussion, never of leaks, guesses or who goes. */
export const beforeFit = (title: string, ask: EpisodeAsk): 0 | 1 | 2 => (/\bpre[- ]?(episode|show|air|premiere)\b/i.test(title) && /\b(discussion|thread|chat|talk)\b/i.test(title) && !UNFIT.test(title) ? namesIt(title, ask) : 0);
function namesIt(title: string, ask: EpisodeAsk): 0 | 1 | 2 {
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
export async function findEpisodeThread(sub: string, asked: EpisodeAsk | number, n?: number, base?: string, heard?: Heard): Promise<(RedditThread & { at: number }) | null> {
  const a: EpisodeAsk = typeof asked === "number" ? { airAt: asked, n: n! } : asked;
  const key = `${base ?? ""}${sub}:ep${a.n}:${a.season ?? ""}:${a.country ?? ""}:${a.finale ? "f" : ""}:${Math.round(a.airAt / 60_000)}`;
  return (await lookedFor(key, heard, () => lookForEpisode(sub, a, base))) as (RedditThread & { at: number }) | null;
}
async function lookForEpisode(sub: string, a: EpisodeAsk, base?: string): Promise<Look & { until: number }> {
  const { airAt } = a;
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
    // (Its day alone known: from just before that day begins to the end of its evening.)
    const day = seenFrom(airAt);
    const near = (t: number) => (day === airAt ? Math.abs(t - airAt) <= 12 * 3_600_000 : t >= day - 3 * 3_600_000 && t <= airAt + 3 * 3_600_000);
    const fits = tight.length ? tight : all.filter((x) => near(x.at) && sure(x.p.title!, a));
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
  const first = await Promise.all([search(`title:(${episodeForms(a.n, a.season, a.finale).join(" OR ")})`), search(`title:"Episode ${a.n}"`), near ? frontPage(sub, base) : null]);
  const away = first.every((x) => !x);
  let best = pick(first);
  // A show whose threads go by the day: its airtime's date, asked only when nothing else was found.
  if (!best && !away) best = pick([await search(airDates(airAt, a.tz).map((d) => `title:"${MONTHS[d.month]} ${d.day}"`).join(" OR "))]);
  const thread = best ? { ...asThread(best.p, sub), at: best.at } : null;
  const old = ago > 86_400_000;
  // (Put up in the week before it, never since.)
  const before = postsOf(first)
    .filter((x) => x.at < airAt && x.at > airAt - 7 * 86_400_000)
    .map((x) => ({ ...x, fit: beforeFit(x.title, a) }))
    .filter((x) => x.fit > 0)
    .sort((x, y) => y.fit - x.fit || y.comments - x.comments)[0];
  return { thread, ...(away && { away }), before: before ? asThread(before.post, sub) : null, until: Date.now() + (away ? AWAY_MS : thread ? (old ? 6 * 3_600_000 : THREAD_MS) : old ? 30 * 60_000 : NONE_MS) };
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

/** What a hand-added thread is kept by (reddit_picks, migration 0475; who it's for: reddit-place.ts): the episode, or the game. */
export const episodeKey = (season: string, n: number) => `ep:${season}:${n}`;
export const gameKey = (league: string, teams: string[], at: number) => `game:${league}:${[...teams].map((t) => t.toUpperCase()).sort().join(",")}:${Math.round(at / 60_000)}`;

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
export async function threadById(id: string, base?: string): Promise<OfferedThread | null> {
  const got = await ask<Listing<Post & { removed_by_category?: string | null }>>(`/api/info?${new URLSearchParams({ id: `t3_${id}`, raw_json: "1" })}`, base).catch(() => null);
  const p = got?.data?.children?.find((c) => c.kind === "t3")?.data;
  if (!p?.id || !p.title || !p.subreddit || p.created_utc == null || p.removed_by_category) return null;
  return { ...asThread(p, p.subreddit), at: p.created_utc * 1000, count: p.num_comments ?? 0 };
}
