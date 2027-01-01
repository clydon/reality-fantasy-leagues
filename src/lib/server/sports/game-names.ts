import { easternDay } from "@/lib/game/tv-listings";
import { eventLabel, nightLabel, type GameLabel } from "@/lib/game/show-words";
import { namedDay } from "@/lib/sports/big-days";
import { weekAt } from "@/lib/sports/league-now";
import { pool } from "../db";
import { sportsProviders } from "./index";
import { leagueNow } from "./league-now";
import { teamOfKey } from "./team-season";
import { SportsUnavailable, type SportsProvider } from "./types";
import { ask } from "../ask";

// Each game of a team's season by what it is (docs/design-round/props-table-spec.md, "Naming a game of a sport"): "Week 11 at
// Bengals", "at Bengals", "@CIN", never "Game 10" (the user, 2026-11-23: "G10 and game 10 means nothing to users"). Read for a team's
// season only (sports_matchups keyed by its team: team-season.ts teamOfKey), the side that isn't the team being the opponent. A
// league's season (a slate: "Week 11") and a matchup's (its own two teams every game) keep their own words. A schedule is public: no
// spoiler in a name.

/** A day in the East, "Sat, Dec 26" and "12/26". One formatter each: made again for every game of every season named, they were 36 of the 43 ms a couch's
 *  matchup cost each time it was asked for, every half minute somebody had one open (2026-12-24). */
const DATE = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric" });
const NUMBERS = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "numeric", day: "numeric" });

type Side = { id?: unknown; name?: unknown; abbreviation?: unknown; home?: unknown };

/** "Cincinnati Bengals" as people say it, "Bengals": the provider's short name for it, else its name's last word. By its league too: teams'
 *  ids are each league's own (Kings at Wild was "Pistons at Hornets" beside an NBA game: the live test of 12-22). */
function nickOf(name: string, nicks: Map<string, string>, id: string): string {
  return nicks.get(id) ?? name.split(" ").slice(-1)[0] ?? name;
}

/** Each team-season's games' names, by season id and episode; an award show's night by its show's; any other show's season has none. `providers`: a request's own
 *  (a check's stand-in), else ESPN. */
export async function sportsGameNames(seasonIds: string[], providers: SportsProvider[] = sportsProviders()): Promise<Map<string, Record<number, GameLabel>>> {
  const out = new Map<string, Record<number, GameLabel>>();
  if (!seasonIds.length) return out;
  // An event with no teams (a golf tournament, a tennis major: a tour's season, lane 6 part 25) by its own name, whatever season it's
  // in ("TOUR Championship", never "Game 1"); a team's game below takes its episode's name over it.
  // An award show's one night is "the show", and a game on it is named after the show (show-words.ts nightLabel).
  // And a league's season cut by the day, a day at a time: "Christmas", "Sat, Dec 26" (it was "Day 63").
  const eventsRead = ask(
    pool,
    `SELECT season_id, episode, name, NULL::timestamptz AS at, NULL AS league FROM season_events
      WHERE season_id = ANY($1::uuid[]) AND part IS NULL AND name IS NOT NULL AND btrim(name) <> ''
        AND (teams IS NULL OR jsonb_typeof(teams) <> 'array' OR jsonb_array_length(teams) = 0)
     UNION ALL
     SELECT x.season_id, e.episode, NULL, min(e.starts_at), x.league FROM sports_slates x JOIN season_events e ON e.season_id = x.season_id
      WHERE x.season_id = ANY($1::uuid[]) AND x.cadence = 'day' AND e.starts_at IS NOT NULL GROUP BY x.season_id, x.league, e.episode
     UNION ALL
     SELECT ss.id, 1, s.name, NULL, 'awards' FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = ANY($1::uuid[]) AND s.kind = 'awards' AND COALESCE(ss.episode_count, 1) <= 1
      ORDER BY 1, 2`,
    [seasonIds]
  );
  const matchupsRead = ask(
    pool,
    `SELECT m.season_id, m.key, m.provider, m.league, m.regular_through, e.episode, COALESCE(f.teams, e.teams) AS teams, COALESCE(f.starts_at, e.starts_at) AS starts_at, e.note
       FROM sports_matchups m JOIN season_events e ON e.season_id = m.season_id
       LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE m.season_id = ANY($1::uuid[]) AND m.key LIKE '%:season:%' AND e.part IS NULL
      ORDER BY m.season_id, e.episode`,
    [seasonIds]
  );
  const [{ rows: events }, { rows }] = await Promise.all([eventsRead, matchupsRead]);
  const dayLabel = (league: string, at: Date): GameLabel => {
    const [day, date] = [namedDay(league, easternDay(at)), DATE.format(at)];
    const said = day ?? date;
    return { long: said, short: said, tag: day ?? date.replace(/^\w+, /, ""), col: NUMBERS.format(at) };
  };
  for (const e of events) (out.get(e.season_id) ?? out.set(e.season_id, {}).get(e.season_id)!)[e.episode as number] = e.at ? dayLabel(e.league as string, new Date(e.at)) : e.league === "awards" ? nightLabel(e.name as string) : eventLabel(e.name as string);
  if (!rows.length) return out;
  // The providers' short names ("Bengals", "Red Sox"), from the league's team list (cached; an outage falls back to the last word).
  const nicks = new Map<string, string>();
  // A league cut by weeks (football) names a game by the league's own week ("Week 12": its calendar, league-now.ts weekAt, the one
  // source every screen's week comes from, so a season here that starts mid-way never counts its own: "Week 3" beside the Call it's
  // "Week 12", lane 6 part 39); a league by days, or no calendar to read, by its date.
  const weeksOf = new Map<string, { label: string; from: string; to: string }[]>();
  // Every league's two at once (2026-12-23: one after another, they were four trips in a row for somebody on two leagues).
  await Promise.all(
    [...new Set(rows.map((r) => `${r.provider}|${r.league}`))].map(async (key) => {
      const [pid, league] = key.split("|");
      const p = providers.find((x) => x.id === pid);
      const missing = (what: string) => (e: unknown) => {
        if (!(e instanceof SportsUnavailable)) console.error(`[sports] ${what}:`, e);
        return null;
      };
      const [teams, now] = await Promise.all([p ? p.teams(league).catch(missing("game names")) : null, p ? leagueNow(league, { providers: [p] }).catch(missing("game names' calendar")) : null]);
      for (const t of teams?.teams ?? []) if (t.also[0]) nicks.set(`${league}|${t.id}`, t.also[0]);
      weeksOf.set(key, now?.weeks ?? []);
    })
  );
  const bySeason = new Map<string, typeof rows>();
  for (const r of rows) (bySeason.get(r.season_id) ?? bySeason.set(r.season_id, []).get(r.season_id)!).push(r);
  for (const [seasonId, eps] of bySeason) {
    const team = teamOfKey(eps[0].key as string)?.team;
    if (!team) continue;
    const weeks = weeksOf.get(`${eps[0].provider}|${eps[0].league}`) ?? [];
    const names: Record<number, GameLabel> = {};
    for (const e of eps) {
      const sides = (Array.isArray(e.teams) ? (e.teams as Side[]) : []).filter((s) => typeof s.id === "string" && typeof s.name === "string");
      const mine = sides.find((s) => s.id === team);
      const them = sides.find((s) => s.id !== team);
      if (!mine || !them) continue;
      // Both teams, away at home, as a scoreboard says it ("Chiefs at Bills"): someone who started a game on a team they don't follow
      // knows the game by its two teams, not by one side's schedule (the user, 2026-11-23). No home side known: the team's, "vs".
      const nick = (s: Side) => nickOf(s.name as string, nicks, `${eps[0].league}|${s.id}`);
      const abbr = (s: Side) => (typeof s.abbreviation === "string" && s.abbreviation ? s.abbreviation : nick(s).slice(0, 3).toUpperCase());
      const home = mine.home === true ? mine : them.home === true ? them : null;
      const [a, b] = home ? [home === mine ? them : mine, home] : [mine, them];
      const join = home ? "at" : "vs";
      const pair = `${nick(a)} ${join} ${nick(b)}`;
      const at = e.starts_at ? new Date(e.starts_at) : null;
      const playoff = e.regular_through != null && e.episode > (e.regular_through as number);
      const round = playoff && typeof e.note === "string" && e.note.trim() ? e.note.replace(/\s*-\s*Game \d+$/i, "").trim() : null;
      // The league's own week (its regular season's: a playoff game says its round), else its date.
      const week = !playoff && at ? weekAt(weeks, easternDay(at))?.label : undefined;
      const date = at ? DATE.format(at) : null;
      const when = round ?? week ?? date;
      names[e.episode as number] = {
        long: when ? `${pair}, ${when}` : pair,
        short: pair,
        tag: `${abbr(a)} ${home ? "@" : "vs"} ${abbr(b)}`,
        col: `${home && home !== mine ? "@" : ""}${abbr(them)}`,
        sides: [String(a.id), String(b.id)],
      };
    }
    if (Object.keys(names).length) out.set(seasonId, { ...(out.get(seasonId) ?? {}), ...names });
  }
  return out;
}
