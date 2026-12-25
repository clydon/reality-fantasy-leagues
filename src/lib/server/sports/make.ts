import { amountsOf, quickOf, type MakeAsk } from "@/lib/sports/make-game";
import { sportOf } from "@/lib/sports";
import type { SessionUser } from "../auth-helpers";
import { HttpError, pool } from "../db";
import { sportsProviders } from "./index";
import { SportsUnavailable, type SportsProvider } from "./types";

// Make a game's options (docs/PLAN-make-a-game.md step 4; src/new/sports/make-game.tsx): the two teams' players for a slot (a
// player's over/under, Your pick's order), each one's average a game in the numbers a line is drawn from (from the league's kept
// finals this season, as pick-stats.ts reads them), and the couch's Again (what it made last on this sport). A line for someone the
// kept finals hardly know comes from the provider's season line, asked when they're chosen.
//
//   GET /api/sports/make?league=&teams=a,b&couch=     the players, their averages, Again
//   GET /api/sports/make?league=&athlete=&stat=       one player's average a game in one stat (their season line)

export interface MakePlayer {
  /** The provider's id, as a question names them before the game exists (`espn:4426515`). */
  id: string;
  name: string;
  /** Their last name, as a slot says it ("Jeanty"). */
  short: string;
  position: string | null;
  team: string;
  /** Out, doubtful: ESPN's injury code. */
  injury: string | null;
  headshot: string | null;
  /** Average a game, by stat key, where the kept finals have 2 or more games of theirs. */
  avg: Record<string, number>;
}

export interface MakeAgain {
  leagueId: string;
  seasonId: string | null;
  name: string;
  /** When it was made (ISO). */
  at: string;
  make: MakeAsk;
}

export interface MakeOptions {
  players: MakePlayer[];
  again: MakeAgain | null;
}

/** A season's kept finals at most this far back. */
const SEASON_DAYS = 240;
const isTeam = (v: string) => /^[\w.-]{1,20}$/.test(v);

/** The players of two teams with their averages, and the couch's Again. */
export async function makeOptions(user: SessionUser, league: string, teams: string[], couchId: string | null, providers?: SportsProvider[]): Promise<MakeOptions> {
  const sport = sportOf(league);
  if (!sport || !/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(league)) throw new HttpError(400, "Say which league");
  if (teams.length < 1 || teams.length > 2 || !teams.every(isTeam)) throw new HttpError(400, "Say the game's two teams");
  const p = (providers ?? sportsProviders())[0];
  const rosters = await Promise.all(
    teams.map(async (t) => {
      try {
        return { team: t, people: (await p?.roster(league, t)) ?? [] };
      } catch (e) {
        if (!(e instanceof SportsUnavailable)) console.error("[make] roster:", e);
        return { team: t, people: [] };
      }
    })
  );
  // The stats a line or Your pick's order reads: the sport's amounts and its pool's quick stats.
  const keys = [...new Set([...amountsOf(league).map((a) => a.key), ...quickOf(league).flatMap((c) => Object.keys(c.points))])];
  const athletes = new Set(rosters.flatMap((r) => r.people.map((x) => x.id)));
  const sums = new Map<string, { n: number; s: Record<string, number> }>();
  let kept = 0;
  if (athletes.size) {
    const { rows } = await pool.query(
      `SELECT lines FROM sports_events WHERE provider = $1 AND league = $2 AND final AND lines IS NOT NULL AND starts_at >= now() - ($3 || ' days')::interval
         AND EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(teams) = 'array' THEN teams ELSE '[]'::jsonb END) t WHERE t->>'id' = ANY($4))`,
      [p?.id ?? "espn", league, String(SEASON_DAYS), teams]
    );
    kept = rows.length;
    for (const r of rows) {
      const lines = r.lines as Record<string, Record<string, number>>;
      for (const [a, l] of Object.entries(lines)) {
        if (!athletes.has(a)) continue;
        const full = "full" in sport ? (sport as { full: (x: Record<string, number>) => Record<string, number> }).full(l) : l;
        const had = sums.get(a) ?? { n: 0, s: {} };
        had.n++;
        for (const k of keys) had.s[k] = (had.s[k] ?? 0) + Number(full[k] ?? 0);
        sums.set(a, had);
      }
    }
  }
  // Where the kept finals hardly know the two teams (a league the app has only begun on), the provider's season line from its league-wide
  // leaders (the Players tab's read, cached hours): B5's square names the stat's real leader, not the roster's first. Never for a man or two
  // on a roster who has hardly played: it's 25 MB of the NFL's to read, and in the middle of Texans at Eagles whoever opened Make a game
  // first waited 6.9 s for it, with everything else the server had to do (2026-12-24). Theirs is asked by itself once they're chosen (makeLine).
  const thin = kept < 2 * teams.length;
  let leaders: Map<string, { games: number; stats: Record<string, number> }> | null = null;
  if (thin && p?.leaders) {
    try {
      const l = await p.leaders(league);
      leaders = new Map((l?.people ?? []).filter((x) => athletes.has(x.id)).map((x) => [x.id, { games: x.games, stats: x.stats }]));
    } catch (e) {
      if (!(e instanceof SportsUnavailable)) console.error("[make] leaders:", e);
    }
  }
  const players: MakePlayer[] = rosters.flatMap((r) =>
    r.people.map((x) => {
      const got = sums.get(x.id);
      const led = leaders?.get(x.id);
      const avg =
        got && got.n >= 2
          ? Object.fromEntries(Object.entries(got.s).map(([k, v]) => [k, Math.round((v / got.n) * 10) / 10]))
          : led && led.games >= 2
            ? Object.fromEntries(keys.map((k) => [k, Math.round(((led.stats[k] ?? 0) / led.games) * 10) / 10]))
            : {};
      const parts = x.name.trim().split(/\s+/);
      const suffix = /^(jr\.?|sr\.?|ii|iii|iv|v)$/i;
      const short = parts.length > 1 && suffix.test(parts[parts.length - 1]) ? parts[parts.length - 2] : parts[parts.length - 1];
      return { id: `${p?.id ?? "espn"}:${x.id}`, name: x.name, short, position: x.position, team: r.team, injury: x.injury?.code ?? null, headshot: x.headshot, avg };
    })
  );
  return { players, again: couchId ? await againOf(user, couchId, league) : null };
}

/** The couch's last made game on a league's sport (settings.make), if you're on the couch. */
async function againOf(user: SessionUser, couchId: string, league: string): Promise<MakeAgain | null> {
  const { rows } = await pool.query(
    `SELECT l.id, l.name, l.created_at, l.settings->'make' AS make, ss.id AS season_id
       FROM leagues l
       JOIN couch_members m ON m.couch_id = l.couch_id AND m.user_id = $2
       LEFT JOIN shows sh ON sh.slug = l.settings->>'showId'
       LEFT JOIN show_seasons ss ON ss.show_id = sh.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.settings ? 'make' AND NOT (COALESCE(l.settings->'make'->>'prompt', '') = 'true') AND sh.sports_league = $3
      ORDER BY l.created_at DESC LIMIT 1`,
    [couchId, user.id, league]
  );
  const r = rows[0];
  if (!r || !r.make || typeof r.make !== "object") return null;
  return { leagueId: r.id as string, seasonId: (r.season_id as string | null) ?? null, name: r.name as string, at: (r.created_at as Date).toISOString(), make: r.make as MakeAsk };
}

/** A game of theirs in the line's stat (B5's last five): the game, when, the other side's code, their number in it. */
export interface MakeLineGame {
  event: string;
  at: string | null;
  opponent: string | null;
  value: number;
}

/**
 * One player's average a game in one stat, from their season line at the provider (cached there), null when it has none; and their
 * last games in it, newest last, from the provider's game log (docs/PLAN-create-a-game.md B5: a player's line beside his last five).
 * Every game the log has: the client leaves out a game still held from the viewer (the spoiler shield's window).
 */
export async function makeLine(league: string, athlete: string, stat: string, providers?: SportsProvider[]): Promise<{ perGame: number | null; games: number; last: MakeLineGame[] }> {
  const sport = sportOf(league);
  const def = sport?.stat(stat);
  if (!sport || !def || !/^[\w.-]{1,40}$/.test(athlete)) throw new HttpError(400, "Say whose and which number");
  const p = (providers ?? sportsProviders())[0];
  if (!p) return { perGame: null, games: 0, last: [] };
  const last = await lastGames(p, league, athlete, stat);
  const year = new Date().getUTCFullYear();
  try {
    for (const y of [year, year + 1, year - 1]) {
      const l = (await p.seasonStats(league, athlete, y))?.find((x) => x.category.toLowerCase().includes(def.group.toLowerCase()) && x.labels.includes(def.short));
      if (!l) continue;
      const v = (label: string) => {
        const i = l.labels.indexOf(label);
        const x = i >= 0 ? Number(String(l.values[i]).replace(/,/g, "")) : NaN;
        return Number.isFinite(x) ? x : null;
      };
      const gp = v("GP");
      const total = v(def.short);
      if (gp && total !== null) return { perGame: Math.round((total / gp) * 10) / 10, games: gp, last };
    }
  } catch (e) {
    if (!(e instanceof SportsUnavailable)) console.error("[make] season line:", e);
  }
  return { perGame: null, games: 0, last };
}

/** Their games played this regular season, oldest first, from the provider's game log: the client leaves out what's held from you,
 *  draws the last five and averages the rest (a season is at most 162 small rows). */
async function lastGames(p: SportsProvider, league: string, athlete: string, stat: string): Promise<MakeLineGame[]> {
  if (!p.gameLog) return [];
  try {
    const log = (await p.gameLog(league, athlete)) ?? [];
    const now = Date.now();
    return log
      .filter((g) => g.result && (!g.at || Date.parse(g.at) < now))
      .map((g) => ({ event: g.event, at: g.at, opponent: g.opponent, value: g.stats[stat] ?? 0 }));
  } catch (e) {
    if (!(e instanceof SportsUnavailable)) console.error("[make] game log:", e);
    return [];
  }
}
