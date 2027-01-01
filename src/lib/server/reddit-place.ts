import { seasonSaid } from "@/lib/game/season-name.js";
import { bareName } from "@/lib/game/show-asked.js";
import { subredditOf } from "@/lib/sports/subreddits";
import { addedKey, isNear, THREADS_MOST, threadsFor, whoGets, type Whose } from "../reddit-added";
import { isUuid, type SessionUser } from "./auth-helpers";
import { requireCouch } from "./couches";
import { pool } from "./db";
import { HttpError } from "./http-error";
import { nightOfThreads } from "./lines-down";
import { beforeComments, BEFORE_ENOUGH, episodeKey, findEpisodeThread, findThread, gameKey, redditOn, subredditsFor, subsOf, type Heard, type Opened, type RedditComment, type RedditCounts, type RedditThread } from "./reddit";
import { seasonSchedules } from "./schedule";

// Where Reddit's threads are for (docs/PLAN-watch-along-talk.md, slice 3): an episode or a game, the subreddits the app reads for it, the
// finder's thread in each, and the ones people added. The two reads (/api/reddit/episode, /api/reddit/game) and adding one
// (/api/reddit/pick, /api/reddit/find) stand on the same answer, so who gets an added thread is decided by what's really there.

/** An episode, or a game by its league, its teams' abbreviations and its start. */
export type AskedPlace = { season: string; n: number } | { league: string; teams: string[]; at: number; names?: string[] };

const text = (x: unknown) => (typeof x === "string" ? x : "");

/** The place a request names: `get` reads one of its fields (a query's, or a body's). */
export function askedPlace(get: (k: string) => unknown): AskedPlace {
  if (get("season")) {
    const [season, n] = [text(get("season")), Number(get("n"))];
    if (!isUuid(season) || !Number.isInteger(n) || n < 1) throw new HttpError(400, "Say which episode: season, n");
    return { season, n };
  }
  const list = (k: string) => ((x) => (Array.isArray(x) ? x.map(text) : text(x).split(",")))(get(k));
  const league = text(get("league")).toLowerCase();
  const teams = list("teams").filter((t) => /^[A-Za-z]{1,5}$/.test(t)).slice(0, 2);
  // The two teams' short names ("Eagles", "Cowboys"): a thread names one of them.
  const names = list("names").map((n) => n.trim()).filter((n) => /^[\p{L}\p{N} .'&-]{2,30}$/u.test(n)).slice(0, 4);
  const at = Date.parse(text(get("at")));
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league) || !teams.length || !Number.isFinite(at)) throw new HttpError(400, "Say which game: league, teams, at");
  return { league, teams, at, names };
}

type Found = RedditThread & { at?: number };
export type PlaceRead = {
  key: string;
  /** Its airtime or start (ms); null when the episode has none yet. */
  at: number | null;
  /** The subreddits the app reads here. */
  subs: string[];
  /** The finder's thread in each that has one. */
  found: Found[];
  /** The threads put up for the hours before it (note 1200), where it's known to the minute when it began. */
  before?: RedditThread[];
  /** Reddit didn't answer, so whether there's a thread isn't known. */
  away?: boolean;
  /** Which episode it is, where it's one. */
  episode?: { season: string; n: number };
};

/** An episode's or a game's subreddits and the finder's threads there (each found once and kept: reddit.ts). */
export async function readPlace(p: AskedPlace, base?: string): Promise<PlaceRead> {
  if ("league" in p) {
    const key = gameKey(p.league, p.teams, p.at);
    const subs = [...new Set(p.teams.map((t) => subredditOf(p.league, t)).filter((s): s is string => !!s))];
    if (!redditOn(base)) return { key, at: p.at, subs, found: [] };
    const heard: Heard = {};
    const found = await Promise.all(subs.map((s) => findThread(s, { league: p.league, teams: p.teams, names: p.names, startsAt: p.at }, base, heard).catch(() => null)));
    return { key, at: p.at, subs, found: found.filter((t) => t != null), ...heard };
  }
  const { rows } = await pool.query(
    `SELECT s.subreddit, s.name, s.listing, s.listing->>'country' AS country, s.listing->>'network' AS network, ss.season_number, ss.called, ss.name AS season_name,
            ss.episode_count, ss.air_tz
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
    [p.season]
  );
  const show = rows[0] as
    | { subreddit: string | null; name: string; listing: unknown; country: string | null; network: string | null; season_number: number | null; called: string | null; season_name: string | null; episode_count: number | null; air_tz: string | null }
    | undefined;
  // Its airtime as the app has it (the season's schedule: its weekly slot, else the episode's own: schedule.ts).
  const ep = (await seasonSchedules([p.season])).get(p.season)?.episodes.find((e) => e.number === p.n);
  const at = ep?.airAt ? Date.parse(ep.airAt) : null;
  const key = episodeKey(p.season, p.n);
  const desk = subsOf(show?.subreddit);
  if (at == null || !show || !redditOn(base)) return { key, at, subs: desk, found: [] };
  // (By what everybody calls it: "The Traitors" and its country, where here it's "The Traitors Australia" to be told from another.)
  const named = bareName(show);
  // The desk's "-": no Reddit for it.
  const subs = show.subreddit === "-" ? [] : desk.length ? desk : await subredditsFor(named, show.country, base, show.network);
  const finale = /\bfinale\b/i.test(`${ep?.title ?? ""} ${ep?.note ?? ""}`) || (show.episode_count != null && p.n === show.episode_count);
  // The season as people number it: a listing's 6 may be everyone's "Season 5", and one that goes by a name has no number to refuse a title by.
  const season = seasonSaid({ seasonNumber: show.season_number, seasonCalled: show.called });
  const ask = { n: p.n, airAt: at, season, show: named, country: show.country, names: [show.season_name, show.called].filter(Boolean).join(" "), finale, tz: show.air_tz };
  const heard: Heard = {};
  const found = await Promise.all(subs.map((sub) => findEpisodeThread(sub, ask, undefined, base, heard).catch(() => null)));
  return { key, at, subs, found: found.filter((t) => t != null), episode: { season: p.season, n: p.n }, ...heard };
}

const asThread = (r: Record<string, unknown>): RedditThread => ({ sub: r.sub as string, id: r.thread_id as string, title: r.title as string, url: r.url as string });
const idsIn = (t: string | null) => (t ?? "").split(",").filter((x) => /^[a-z0-9]{4,20}$/i.test(x)).slice(0, THREADS_MOST);

/**
 * The threads a watch along reads: the finder's, one added for everyone where it has none, and `t` (ids), those the asker's own couch
 * added. The read is shared at the edge and open to anyone, so it takes no couch's word for who it is: an id is only ever read here if
 * somebody added it for this very episode or game.
 */
export async function threadsOf(p: PlaceRead, t: string | null): Promise<(RedditThread & { added?: true })[]> {
  const ids = idsIn(t);
  const { rows } = await pool.query("SELECT key, sub, thread_id, title, url FROM reddit_picks WHERE key = $1 OR (starts_with(key, $1 || '|') AND thread_id = ANY($2)) ORDER BY set_at", [p.key, ids]);
  // In the order asked: yours before your couch's.
  const theirs = ids.flatMap((id) => rows.filter((r) => r.thread_id === id && r.key !== p.key).slice(0, 1));
  const all = threadsFor<RedditThread>({ found: p.found.map(({ sub, id, title, url, count }) => ({ sub, id, title, url, count })), everyone: rows.filter((r) => r.key === p.key).map(asThread), theirs: theirs.map(asThread) });
  if (p.episode) nightOfThreads(p.episode, all);
  return all;
}

/** Opening at a mark (or jumping to one), as it's asked: `upto` (ms, a whole minute, past), or `into` (ms into the episode's airing, by somebody whose phone
 *  doesn't know yet when that was), the chat's pace (`all`, or how many a minute), and `again`: it's been told there's more. Null when that isn't what's asked. */
export type Opening = { upto: number; pace: "all" | number; again: boolean };
export function openingOf(q: URLSearchParams, at: number | null, now = Date.now()): Opening | null {
  const into = Number(q.get("into"));
  const upto = q.has("into") ? (at == null || !Number.isInteger(into) || Math.abs(into) > 12 * 3_600_000 ? NaN : at + into) : q.has("upto") ? Number(q.get("upto")) : NaN;
  if (!Number.isFinite(upto) || upto <= 0) return null;
  const p = q.get("pace");
  const n = Number(p);
  // (Somebody waiting for it to start has what there is by now.)
  return { upto: Math.min(upto, now), pace: p === "all" ? "all" : Number.isInteger(n) && n >= 1 && n <= 60 ? n : 5, again: q.has("more") };
}
/** How far into it somebody can be and still open on what was said before it. */
const BEFORE_FOR_MS = 10 * 60_000;
/**
 * What's added under somebody who's there as it begins, or waiting for it (note 1200): what people said before it, out of each subreddit's thread for that, where the live one of
 * the same subreddit hasn't enough of its own. `began`: before then nobody had seen any of it.
 */
export async function beforeIt(place: PlaceRead, threads: RedditThread[], reads: Pick<Opened, "history">[], open: Opening, began: number, base?: string): Promise<{ threads: RedditThread[]; history: RedditComment[]; counts: RedditCounts[] }> {
  const wanted = open.upto > began + BEFORE_FOR_MS ? [] : (place.before ?? []).filter((b) => {
    const i = threads.findIndex((t) => t.sub.toLowerCase() === b.sub.toLowerCase());
    return !threads.some((t) => t.id === b.id) && (i < 0 || reads[i].history.filter((c) => c.at < began).length < BEFORE_ENOUGH);
  });
  const got = await Promise.all(wanted.map((t) => beforeComments(t, Math.min(began, open.upto + 60_000), base).catch(() => null)));
  return { threads: wanted.filter((_, i) => got[i]?.history.length), history: got.flatMap((g) => g?.history ?? []), counts: got.flatMap((g) => (g?.history.length ? [g.counts] : [])) };
}

/** How long an opening is kept at the edge: a moment while there's more of it to come, a little while near the live moment (more may be said there yet). */
export const openingKept = (o: { upto: number; filling: boolean; away: boolean }, now = Date.now()) =>
  o.filling || o.away ? "public, s-maxage=3" : o.upto > now - 10 * 60_000 ? "public, s-maxage=20, stale-while-revalidate=60" : "public, s-maxage=300, stale-while-revalidate=600";

export type AddedThread = RedditThread & { whose: Whose; /** Whether you added it, and who did (their first name), where it's your couch's. */ yours: boolean; by: string | null };

/** Whether they're on that couch for real (a site admin looking in isn't). */
const onCouch = async (user: SessionUser, couchId: string | null) => !!couchId && (await requireCouch(user, couchId)) !== "viewer";

/** What's been added here that somebody sees: everyone's, their couch's, their own. */
export async function addedFor(user: SessionUser, p: AskedPlace, couchId: string | null): Promise<AddedThread[]> {
  const key = "league" in p ? gameKey(p.league, p.teams, p.at) : episodeKey(p.season, p.n);
  const couch = (await onCouch(user, couchId)) ? couchId : null;
  const keys: [string, Whose][] = [[addedKey(key, "you", user.id), "you"], ...(couch ? [[addedKey(key, "couch", couch), "couch"] as [string, Whose]] : []), [key, "everyone"]];
  const { rows } = await pool.query(
    `SELECT r.key, r.sub, r.thread_id, r.title, r.url, r.set_by, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS by
       FROM reddit_picks r LEFT JOIN "user" u ON u.id = r.set_by WHERE r.key = ANY($1) ORDER BY array_position($1, r.key), r.set_at`,
    [keys.map((k) => k[0])]
  );
  return rows.map((r) => {
    const whose = keys.find((k) => k[0] === r.key)![1];
    return { ...asThread(r), whose, yours: r.set_by === user.id, by: whose === "couch" ? (r.by as string | null) : null };
  });
}

/** Add a thread here, for whoever it's for (reddit-added.ts whoGets, on what's there now). Answers whose it is. */
export async function addThread(user: SessionUser, p: PlaceRead, t: RedditThread & { at: number }, couchId: string | null): Promise<Whose> {
  const low = t.sub.toLowerCase();
  const couch = await onCouch(user, couchId);
  const { rows } = await pool.query("SELECT 1 FROM reddit_picks WHERE key = $1 AND lower(sub) = $2", [p.key, low]);
  let whose = whoGets({
    reads: p.subs.some((s) => s.toLowerCase() === low),
    has: rows.length > 0 || p.found.some((f) => f.sub.toLowerCase() === low),
    near: p.at != null && isNear(t.at, p.at),
    couch,
  });
  if (whose === "everyone" && !(await keepAdded(p.key, t, user.id, true))) whose = "couch";
  // For everyone now: one of the couch's own in its place would keep it from them.
  if (whose === "everyone") await pool.query("DELETE FROM reddit_picks WHERE key = $1 AND lower(sub) = $2", [addedKey(p.key, "couch", couchId), low]);
  else await keepAdded(addedKey(p.key, whose, whose === "couch" ? couchId : user.id), t, user.id, false);
  return whose;
}

/** Take one out: everyone's by whoever added it, a couch's by anyone on it, your own. */
export async function takeOut(user: SessionUser, p: AskedPlace, sub: string, whose: Whose, couchId: string | null): Promise<void> {
  const key = "league" in p ? gameKey(p.league, p.teams, p.at) : episodeKey(p.season, p.n);
  if (whose === "couch" && !(await onCouch(user, couchId))) throw new HttpError(403, "That's another couch's.");
  if (whose === "room") throw new HttpError(400, "Say whose it is: everyone, couch or you");
  await pool.query("DELETE FROM reddit_picks WHERE key = $1 AND lower(sub) = lower($2) AND ($3::text IS NULL OR set_by = $3)", [addedKey(key, whose, whose === "couch" ? couchId : user.id), sub, whose === "everyone" ? user.id : null]);
}

/** Kept under `key`, one a subreddit: the newest takes the place, but `first` never takes anyone's (false when somebody just had it). */
async function keepAdded(key: string, t: RedditThread, by: string, first: boolean): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`reddit-pick:${key}`]);
    // One a subreddit however its name is cased.
    if (!first) await client.query("DELETE FROM reddit_picks WHERE key = $1 AND lower(sub) = lower($2)", [key, t.sub]);
    const { rowCount } = await client.query("INSERT INTO reddit_picks (key, sub, thread_id, title, url, set_by) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (key, sub) DO NOTHING", [
      key,
      t.sub.slice(0, 24),
      t.id,
      t.title.slice(0, 320),
      t.url.slice(0, 300),
      by,
    ]);
    await client.query("DELETE FROM reddit_picks WHERE key = $1 AND sub NOT IN (SELECT sub FROM reddit_picks WHERE key = $1 ORDER BY set_at DESC LIMIT $2)", [key, THREADS_MOST]);
    await client.query("COMMIT");
    return !!rowCount;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    client.release();
    if (Math.random() < 0.05) await pool.query("DELETE FROM reddit_picks WHERE set_at < now() - interval '30 days'").catch(() => undefined);
  }
}
