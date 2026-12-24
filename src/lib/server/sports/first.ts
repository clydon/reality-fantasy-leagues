import { addDays, localDate } from "@/lib/game/air-schedule.js";
import type { ScoreSwitch } from "@/lib/sports/hide";
import type { LeagueNow } from "@/lib/sports/league-now";
import { scheduleOnly } from "@/lib/sports/week-parts";
import { yourTeamPictures } from "../couch-pictures";
import { pool } from "../db";
import type { Game } from "../show-space";
import { keptAlone } from "./cache";
import { keptPrefix } from "./index";
import { leagueNow } from "./league-now";
import { couchFollows, yourFollows, type CouchLeague, type CouchTeam, type YourFollows } from "./team-follows";
import { SportsUnavailable } from "./types";
import { sportsWeek, type SportsWeek } from "./week";

// Channels on a phone that's never been to Home (docs/PLAN-hub.md, "The first visit"): what the page would ask next about my sport, sent with
// the home read, so it goes up on one answer instead of three in a row, on the channel the rules put first. Each part is its own route's
// answer, made by the same code (/api/sports/couch or follow, week?part=schedule, league/now, /api/me/team-pictures).
//
// Only what's in hand: the leagues' calendars and days as the sports cache last had them, all read in one go. Nobody waits on ESPN here. From the
// first day a league has none kept for, its games are left out and it's said (`week.down`), and the phone asks for them behind the page.
// Who plays and when, never a score, for anyone (scheduleOnly); the phone asks for those it may show once the page is up.

export interface FirstSport {
  /** Whose teams: the couch the hub opens on, or null for someone on none (their own). */
  couchId: string | null;
  follows: { teams: CouchTeam[]; leagues: CouchLeague[] } | YourFollows;
  /** The week as the page asks for it (src/new/hub/channels/sports.ts), and whether all of it was in hand and still in its time. */
  leagues: string[];
  from: string;
  to: string;
  week: SportsWeek;
  fresh: boolean;
  nows: LeagueNow[];
  pictures: Record<string, string>;
  /** Each sports game of mine that's on one real game: which. */
  on: Record<string, string>;
  /** When my scores show (score-switch.ts): the page doesn't offer to show one that doesn't wait for me and is on its way. */
  scores: ScoreSwitch;
}

const DAY = 86_400_000;

/** `games`: mine, as the home read has them. `tz`: the phone's, since its week starts on its own yesterday. */
export async function firstSport(o: { userId: string; couchId: string | null; tz: string | null; games: Game[]; scores: ScoreSwitch; now?: number }): Promise<FirstSport> {
  const now = o.now ?? Date.now();
  const [from, to] = [now - DAY, now + 7 * DAY].map((t) => localDate(new Date(t), o.tz ?? "America/New_York"));
  const [follows, pictures, played] = await Promise.all([o.couchId ? couchFollows(o.userId, o.couchId) : yourFollows(o.userId), yourTeamPictures(o.userId), myOneGames(o.games)]);
  const mine = (follows.teams as (CouchTeam | YourFollows["teams"][number])[]).filter((t) => !("you" in t) || t.you);
  const followed = (follows.leagues as (CouchLeague | string)[]).flatMap((l) => (typeof l === "string" ? [l] : l.you ? [l.league] : []));
  const leagues = [...new Set([...followed, ...mine.map((t) => t.league), ...played.map((p) => p.league)])].sort();
  const days = [from];
  while (days[days.length - 1] < to) days.push(addDays(days[days.length - 1], 1));
  const kept = await keptAlone(leagues, days, { prefix: keptPrefix(), now });
  const [week, nows] = await Promise.all([
    leagues.length ? sportsWeek({ from, to, also: leagues, only: true, providers: [kept.provider] }) : { days: [], down: [] },
    Promise.all(
      leagues.map((l) =>
        leagueNow(l, { providers: [kept.provider], now: new Date(now) }).catch((e) => {
          if (!(e instanceof SportsUnavailable)) console.error(`[first] ${l}:`, e);
          return null;
        })
      )
    ),
  ]);
  return { couchId: o.couchId, follows, leagues, from, to, week: scheduleOnly(week), fresh: kept.fresh, nows: nows.filter((n) => !!n), pictures, on: Object.fromEntries(played.flatMap((p) => (p.event ? [[p.leagueId, p.event]] : []))), scores: o.scores };
}

/** Each sports game of mine that isn't archived: its league, and the real game it's on where its span has just one (mine.ts myGameTimes says
 *  the same from the games' states; this is one small read). */
async function myOneGames(games: Game[]): Promise<{ leagueId: string; league: string; event: string | null }[]> {
  const mine = games.filter((g) => g.on && g.seasonId && !g.archived);
  if (!mine.length) return [];
  const { rows } = await pool.query<{ leagueId: string; league: string; event: string | null }>(
    `SELECT g.id AS "leagueId", regexp_replace(s.sports_league, '^[a-z]+:', '') AS league, CASE WHEN count(DISTINCT e.event_id) = 1 THEN min(e.event_id) END AS event
       FROM unnest($1::uuid[], $2::uuid[], $3::int[], $4::int[]) AS g(id, season, first, last)
       JOIN show_seasons ss ON ss.id = g.season JOIN shows s ON s.id = ss.show_id AND s.sports_league IS NOT NULL
       LEFT JOIN season_events e ON e.season_id = g.season AND e.starts_at IS NOT NULL AND e.episode >= COALESCE(g.first, 1) AND (g.last IS NULL OR e.episode <= g.last)
      GROUP BY g.id, s.sports_league`,
    [mine.map((g) => g.leagueId), mine.map((g) => g.seasonId), mine.map((g) => g.start), mine.map((g) => g.span?.to ?? null)]
  );
  return rows;
}
