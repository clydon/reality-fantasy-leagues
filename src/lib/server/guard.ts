import StateLogic from "@/lib/game/state-logic.js";
import { once } from "./request-once";
import type { LeagueState } from "@/lib/game/types";
import { SHARE_DEFAULT, type ShareSwitch, type Sharing } from "@/lib/sharing";
import { pool } from "./db";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { statesAt } from "./league-states";
import { advanceAuto } from "./keep-up";
import { scoresWait, someDiffer } from "./sports/score-switch";

// The spoiler guard, server side (docs/PLAN-new-design.md step 0b; the mock's guard.js rules). Every read
// endpoint of the new design trims what it sends through here, so nothing past someone's episode leaves the
// server, whatever the screen does with it:
//   1. Time: nothing after the episode they've seen (show_follows.seen_through), and an unknown episode is
//      episode 0 (fail closed). Something with no known episode isn't sent at all. A show set to move along by itself
//      (show_follows.keep_up 'auto', keep-up.ts) has its mark moved to what's aired first, so it's still the one mark.
//   2. Secrets: a format's secret roles (the Traitors' faction) only for people who have left by then.
//   3. Sharing: what someone's couches see of them (shares, sharesSql). A show watched privately is never shared
//      (show_follows.private), and on the rest What your couch sees decides (step 15 part 3; user_settings.share_*,
//      src/lib/sharing.ts): Where I am (what you watch and how far you are), When I'm watching (who's on now), My
//      episode GIFs (share_gifs, 0162; My episode ratings before), My watch along reactions. Your games (picks once they lock, calls, bingo, polls) always show
//      on a show you follow openly: the games need them ("play").

/** Seen through everything: someone who turned spoiler protection off. */
export const EVERYTHING = Number.POSITIVE_INFINITY;

type Queryable = { query: typeof pool.query };

/**
 * How far someone can be told about, from their follow's mark and When results show (user_settings.show_results_immediately):
 * someone who sees results straight away sees everything on a season, on one they play an ordinary seat in (as classic shows it
 * them) and, since settings Round 1 (C1), on one they only follow too: "Straight away" says every show. A late joiner's own-pace
 * seat always goes by its mark, whatever the setting (results-seen.ts), so a season whose every seat is one does too.
 */
export function progressFrom(mark: number | null | undefined, immediate: boolean, seats: { lateJoiner: boolean }[]): number {
  if (immediate && (!seats.length || seats.some((s) => !s.lateJoiner))) return EVERYTHING;
  return Number.isInteger(mark) && (mark as number) > 0 ? (mark as number) : 0;
}

/** SQL: the league of a sport's season ("football/nfl"). */
const leagueOf = (season: string) => `(SELECT split_part(sh.sports_league, ':', 2) FROM show_seasons x JOIN shows sh ON sh.id = x.show_id WHERE x.id = ${season})`;

/**
 * SQL: whether a season's results show straight away for this person: a show's by Hide scores (show_results_immediately), a sport's by its league's
 * own switch, else by Sports scores too (hide_sports_scores: on by default since 2026-12-07, the spoiler shield, BACKLOG 427; held games outside the
 * hold window count as seen, src/lib/server/sports/held.ts ageMarks). A game of a sport's that differs from its season is readSeenThrough's to weigh;
 * one game's, or a few games', is sports/score-switch.ts's to say, never this.
 */
export const resultsNow = (user: string, season: string) =>
  // The season's own choice first (settings Round 2, A7: show_follows.results, set on the show's settings page), then the league's, then the account's.
  `CASE WHEN (SELECT results FROM show_follows WHERE user_id = ${user} AND season_id = ${season}) IS NOT NULL
        THEN (SELECT results = 'now' FROM show_follows WHERE user_id = ${user} AND season_id = ${season})
        WHEN (SELECT sh.kind FROM show_seasons x JOIN shows sh ON sh.id = x.show_id WHERE x.id = ${season}) = 'sport'
        THEN NOT ${scoresWait(user, leagueOf(season), "NULL")}
        ELSE COALESCE((SELECT show_results_immediately FROM user_settings WHERE user_id = ${user}), false) END`;

/**
 * The same choice from inside a league query (the pushes and reminders that read a member's row): `m` is league_memberships, `l`
 * its league and `us` user_settings. The season's own choice first (a league with no season has none), then the account's. Kept
 * word for word in db/reminders.js and waiver-pushes.js, which are CommonJS.
 */
export const MEMBER_IMMEDIATE_SQL = `COALESCE((SELECT f.results = 'now' FROM show_follows f
    JOIN shows rs ON rs.slug = l.settings->>'showId'
    JOIN show_seasons rss ON rss.show_id = rs.id AND rss.season_number::text = l.settings->>'wikiSeason'
   WHERE f.user_id = m.user_id AND f.season_id = rss.id AND f.results IS NOT NULL), us.show_results_immediately, false)`;

/** The furthest episode this person has revealed in their games at their own pace on a season (seats catching up), else null. */
async function paceMark(userId: string, seasonId: string, db: Queryable): Promise<number | null> {
  const { rows: seats } = await db.query(
    `SELECT l.id, l.updated_at::text AS hash, m.player_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN} WHERE m.user_id = $1 AND ss.id = $2`,
    [userId, seasonId]
  );
  if (!seats.length) return null;
  const states = await statesAt(seats as { id: string; hash: string }[]);
  const marks: number[] = [];
  for (const s of seats) {
    const st = states.get(s.id) as LeagueState | undefined;
    const lj = st && StateLogic.GhostLogic.ownPace(st) ? StateLogic.GhostLogic.lateJoinOf(st, s.player_id) : null;
    if (lj && lj.catchingUp && typeof lj.seenThrough === "number") marks.push(lj.seenThrough);
  }
  return marks.length ? Math.max(...marks) : null;
}

/**
 * Whether every game of a sport's season that has begun past `mark`, or is still being played within it (a mark moved on as it aired:
 * a game under way isn't seen yet), is one you may see: you've shown it (sports_shown, held.ts remember: Show the score, a reveal), or, where some
 * have a switch of their own (`differ`), its score doesn't wait for you. Null when none has (the mark says it all). By the game's id alone, as the
 * phone keeps what you've shown (scores.tsx).
 */
async function openBegun(userId: string, seasonId: string, mark: number | null, differ: boolean, db: Queryable): Promise<boolean | null> {
  const { rows } = await db.query(
    `SELECT count(*)::int AS begun,
            count(*) FILTER (WHERE EXISTS (SELECT 1 FROM sports_shown s WHERE s.user_id = $1 AND s.event_id = e.event_id
                                              AND s.shown_at > now() - interval '60 days')${differ ? ` OR NOT ${scoresWait("$1", "e.league", "e.event_id")}` : ""})::int AS open
       FROM season_events e
       LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.season_id = $2 AND e.starts_at IS NOT NULL AND e.starts_at <= now() AND (e.episode > $3 OR NOT COALESCE(f.final, false))`,
    [userId, seasonId, Number.isInteger(mark) ? mark : 0]
  );
  const r = rows[0] as { begun: number; open: number } | undefined;
  return r && r.begun > 0 ? r.open === r.begun : null;
}

/** The last episode this person may be told about on this season. */
export async function seenThrough(userId: string, seasonId: string, db: Queryable = pool): Promise<number> {
  // Once a request (request-once.ts), unless inside a write's transaction.
  return db === pool ? once(`seen:${userId}:${seasonId}`, () => readSeenThrough(userId, seasonId, db)) : readSeenThrough(userId, seasonId, db);
}

/** How far into a season somebody on the desk reads what it says of when things happened: their mark, like anybody (0 where they've added it and not begun);
 *  all of it where they don't watch it. */
export async function deskSeenThrough(userId: string, seasonId: string): Promise<number> {
  const seen = await seenThrough(userId, seasonId);
  if (seen > 0) return seen;
  const { rows } = await pool.query("SELECT 1 FROM show_follows WHERE user_id = $1 AND season_id = $2 AND following", [userId, seasonId]);
  return rows.length ? 0 : EVERYTHING;
}

async function readSeenThrough(userId: string, seasonId: string, db: Queryable): Promise<number> {
  // Side by side, but for a write's own transaction (one connection asks one thing at a time).
  const pace = db === pool ? paceMark(userId, seasonId, db) : null;
  pace?.catch(() => {}); // awaited below
  const { rows } = await db.query(
    `SELECT (SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2) AS mark,
            (SELECT keep_up FROM show_follows WHERE user_id = $1 AND season_id = $2) AS keep_up,
            (SELECT sh.kind = 'sport' FROM show_seasons x JOIN shows sh ON sh.id = x.show_id WHERE x.id = $2) AS sport,
            ${someDiffer("$1", leagueOf("$2"))} AS differ,
            ${resultsNow("$1", "$2")} AS immediate`,
    [userId, seasonId]
  );
  let mark = rows[0]?.mark as number | null;
  if (rows[0]?.keep_up === "auto") mark = (await advanceAuto([seasonId], userId, db)).get(`${userId}/${seasonId}`) ?? mark;
  let immediate = !!rows[0]?.immediate;
  // Never further on than your own-pace games there: following a finished season marks it seen to its end (the user, 2026-11-09:
  // Challenge 42 read "up to Episode 13" with their game on Episode 4).
  const own = await (pace ?? paceMark(userId, seasonId, db));
  if (own !== null) mark = mark === null ? own : Math.min(mark, own);
  const sport = !!rows[0]?.sport;
  const differ = sport && !!rows[0]?.differ;
  // BACKLOG 471, 10: a sport's games held (the spoiler shield) that you've shown, every one begun past your mark, are seen: the
  // season reads as it does for someone showing sports scores (a game under way counted as it goes: live-lines.ts), as Show the
  // score shows them on the phone (scores.tsx gameScoreOf). Never past a catching-up seat's own mark. And a season that shows, with a game in it that
  // waits on a switch of its own (a week's picks, with your team's game in them), waits till that one's shown: its table would say how it went.
  if (sport && (own === null ? differ || !immediate : differ && immediate)) {
    const open = await openBegun(userId, seasonId, mark, differ, db);
    if (open !== null) immediate = open && (own === null || immediate);
  }
  if (!immediate) return progressFrom(mark, false, []);
  // A sport's season, live: everything, unless a seat is a late joiner's (an own-pace game goes by its mark), even one only followed.
  const { rows: seats } = await db.query(
    `SELECT l.id, l.updated_at::text AS hash, m.player_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
      WHERE m.user_id = $1 AND ss.id = $2`,
    [userId, seasonId]
  );
  const states = await statesAt(seats as { id: string; hash: string }[]);
  // A sport's seat that's caught up holds nothing back: one you've caught up by showing every game begun (BACKLOG 471: locked in,
  // GhostLogic.watchedLive), or that keeps up as it's played since you show scores (lane 6 part 59: sport-pace.ts). One still
  // catching up does.
  const held = seats.filter((s) => states.has(s.id)).map((s) => {
    const lj = StateLogic.GhostLogic.lateJoinOf(states.get(s.id) as LeagueState, s.player_id) as { catchingUp?: boolean } | null;
    return { lateJoiner: !!lj && (!sport || !!lj.catchingUp) };
  });
  if (sport && !held.some((s) => s.lateJoiner)) return EVERYTHING;
  return progressFrom(mark, true, held);
}

/**
 * seenThrough for every season this person has a mark on (their follows, and the seasons they play), in one query; someone
 * who sees results straight away has each season asked as seenThrough asks it. A season not in the map is episode 0.
 * `showId`: that show's seasons only, side by side. Every sports week someone has followed is a season here, each a few queries in a
 * row, so a read about one show never asks for them all (trivia's was 80 queries and 3 s of Tonight's wait: release 2's check).
 */
export async function seenThroughAll(userId: string, db: Queryable = pool, showId: string | null = null): Promise<Map<string, number>> {
  const { rows } = await db.query(
    `SELECT f.season_id, f.seen_through, f.keep_up, ${resultsNow("$1", "f.season_id")} AS immediate,
            (SELECT sh.kind = 'sport' FROM show_seasons x JOIN shows sh ON sh.id = x.show_id WHERE x.id = f.season_id) AS sport
       FROM show_follows f WHERE f.user_id = $1${showId ? " AND f.season_id IN (SELECT id FROM show_seasons WHERE show_id = $2)" : ""}`,
    showId ? [userId, showId] : [userId]
  );
  const auto = rows.filter((r) => r.keep_up === "auto").map((r) => r.season_id as string);
  const moved = auto.length ? await advanceAuto(auto, userId, db) : new Map<string, number>();
  const out = new Map<string, number>();
  const markOf = async (r: (typeof rows)[number]) => {
    const mark = moved.get(`${userId}/${r.season_id}`) ?? r.seen_through;
    out.set(r.season_id as string, r.immediate || r.sport ? await seenThrough(userId, r.season_id, db) : progressFrom(mark, false, []));
  };
  if (showId && db === pool) await Promise.all(rows.map(markOf));
  else for (const r of rows) await markOf(r);
  return out;
}

/** What can be said of an episode: its number when it's within what they've seen, else null. */
export function withinSeen(episode: number | null | undefined, seen: number): number | null {
  return Number.isInteger(episode) && (episode as number) <= seen ? (episode as number) : null;
}

/** Only what happened by episode `seen`; anything whose episode isn't known is left out. */
export function throughEpisode<T>(items: T[], seen: number, episodeOf: (item: T) => number | null | undefined): T[] {
  return items.filter((item) => withinSeen(episodeOf(item), seen) !== null);
}

/** The fields of a person a format keeps secret until they've left the game: a role its viewers have to guess too (cast-stats.ts viewersGuess). */
export function secretFields(format: { roles?: unknown } | null | undefined): string[] {
  return (format?.roles as { viewersGuess?: true } | null | undefined)?.viewersGuess === true ? ["role"] : [];
}

/**
 * A person as they may be shown by episode `seen`: their secret fields (secretFields) only once they've left by
 * then. Everyone else's are taken off, so a secret can't be read, or filtered on, before the show gives it away.
 */
export function withoutSecrets<T extends { exitEpisode?: number | null }>(person: T, format: { roles?: unknown } | null | undefined, seen: number): T {
  const secret = secretFields(format);
  if (!secret.length || withinSeen(person.exitEpisode, seen) !== null) return person;
  const out = { ...person } as Record<string, unknown>;
  for (const f of secret) delete out[f];
  return out as T;
}

export interface FollowShare {
  userId: string;
  seasonId: string;
  following: boolean;
  private: boolean;
}

/**
 * The follows a viewer may see: their own, and everyone else's that they follow openly and share Where I am on (`sharing`, by
 * person: someone not in it shares everything, the default).
 */
export function visibleFollows<T extends FollowShare>(viewerId: string, follows: T[], sharing: Map<string, Sharing>): T[] {
  return follows.filter((f) => f.userId === viewerId || (f.following && !f.private && (sharing.get(f.userId) ?? SHARE_DEFAULT).where));
}

/** What can be shared about someone on a show: their games ("play": a show they follow openly), or one of the four switches. */
export type ShareKind = "play" | ShareSwitch;
export type Shareable = { kind: ShareKind; seasonId: string };

/** SQL: `who` has this switch of What your couch sees on (someone with no settings row has all four on). */
// Settings Round 1 (C6): When I'm watching goes by Where I am (one switch), and GIFs and reactions always show (posting is the choice).
export const switchOn = (s: ShareSwitch, who: string) =>
  s === "gifs" || s === "reactions" ? "true" : `COALESCE((SELECT us_.share_${s === "now" ? "where" : s} FROM user_settings us_ WHERE us_.user_id = ${who}), true)`;

/** SQL: `who` follows `season` openly (never a show watched privately). */
export const followsOpenly = (who: string, season: string) =>
  `EXISTS (SELECT 1 FROM show_follows sf_ WHERE sf_.user_id = ${who} AND sf_.season_id = ${season} AND sf_.following AND NOT sf_.private)`;

/** Why what somebody says on a season stays theirs, as its watch along tells them: they watch it privately, or it isn't on their shows. Null: their
 *  couch hears. A line that stays theirs is written on no couch, so letting the couch see the show later tells it nothing they said before. */
export async function keepsTo(userId: string, seasonId: string): Promise<"private" | "off" | null> {
  const { rows } = await pool.query("SELECT following, private FROM show_follows WHERE user_id = $1 AND season_id = $2", [userId, seasonId]);
  return !rows[0]?.following ? "off" : rows[0].private ? "private" : null;
}

/** SQL: `who` lets their couch see that they follow `league` ("football/nfl"), or a team in it: Where I am is on, and they aren't on its seasons
 *  only privately (settings' Show by show has one switch a league, over all of them). Its page, Home and their own sheet say it from this. */
export const followsLeagueOpenly = (who: string, league: string) =>
  `(${switchOn("where", who)} AND NOT EXISTS (SELECT 1 FROM show_follows sf_ JOIN show_seasons ss_ ON ss_.id = sf_.season_id JOIN shows s_ ON s_.id = ss_.show_id
     WHERE sf_.user_id = ${who} AND sf_.following AND s_.sports_league LIKE '%:' || ${league} HAVING bool_and(sf_.private)))`;

/** SQL: `who` shares `kind` on `season`, as shares() decides it, for a query's WHERE (`who` and `season` are its expressions). */
export function sharesSql(kind: ShareKind, who: string, season: string): string {
  return kind === "play" ? followsOpenly(who, season) : `(${followsOpenly(who, season)} AND ${switchOn(kind, who)})`;
}

/** Whether `memberId` shares `what` with `viewerId`. Someone always sees their own. */
export async function shares(viewerId: string, memberId: string, what: Shareable, db: Queryable = pool): Promise<boolean> {
  if (viewerId === memberId) return true;
  const { rows } = await db.query(`SELECT ${sharesSql(what.kind, "$1", "$2::uuid")} AS ok`, [memberId, what.seasonId]);
  return !!rows[0]?.ok;
}

/** What your couch sees, for each of these people (someone with no settings row: everything, the default). */
export async function sharingOf(userIds: string[], db: Queryable = pool): Promise<Map<string, Sharing>> {
  const ids = [...new Set(userIds)];
  const out = new Map<string, Sharing>(ids.map((id) => [id, { ...SHARE_DEFAULT }]));
  if (!ids.length) return out;
  const { rows } = await db.query(
    "SELECT user_id, share_where, share_now, share_gifs, share_reactions FROM user_settings WHERE user_id = ANY($1::text[])",
    [ids]
  );
  // Settings Round 1 (C6): one switch, "Your couches see how far you've watched", covers when you're watching too (share_now is
  // written with it, and read as it, so an old mix can't leave one without the other); GIFs and reactions show whenever you post
  // one, since posting is the choice. A show watched privately still shows none of it.
  for (const r of rows) out.set(r.user_id, { where: r.share_where, now: r.share_where, gifs: true, reactions: true });
  return out;
}
