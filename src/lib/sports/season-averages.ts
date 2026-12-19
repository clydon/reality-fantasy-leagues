import type { StatRow } from "./matchup-game";

// A team's season a game, going into a game (the stats panel: docs/design-round/stats-panel-brief.md; the user, 2026-12-19, of the
// reference panel: "Not only for ongoing watch alongs and the current game, but season stats too"), from ESPN's team statistics
// (site …/teams/:id/statistics: `results.stats.categories`, the team's own, and `results.opponent`, what its opponents did against it).
// The reader keeps only the numbers a sport's rows read (a few dozen of ESPN's ~150, about 1 KB a team) so the provider's cache stays
// small; the rows are the same two-sided rows as a game's box (matchup-game.ts StatRow), grouped as the reference groups them (the
// three that lead, then Offense, Defense, Discipline), in the sport's own words. Per-sport code is vocabulary only: which of ESPN's
// names a row reads, its words and its direction. Pure: tests/season-averages.test.js reads a recorded answer through it.

/** A team's season, kept: games played and each kept number by its key (an opponent's prefixed "opp."). */
export interface TeamSeason {
  games: number;
  values: Record<string, number>;
}

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(/,/g, "")) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** One row's recipe: its key, words and group; how its number is had from the kept values (a season total over its games, a figure
 *  ESPN gives a game already, a rate); how it's said; fewer is better. */
interface Def {
  key: string;
  label: string;
  group: StatRow["group"];
  of: (v: Record<string, number>, games: number) => number | null;
  as?: "one" | "whole" | "pct" | "clock";
  lower?: boolean;
}

const per = (k: string) => (v: Record<string, number>, g: number) => (v[k] != null && g > 0 ? v[k] / g : null);
const given = (k: string) => (v: Record<string, number>) => v[k] ?? null;

/** The NFL's (and college's), in the game box's keys where a row means the same (matchup-game.ts FOOTBALL), so a season figure can
 *  sit under its game row: total yards and takeaways lead (the stats panel's rows 2 and 3); then the offence's, the defence's (what it allows, what it takes
 *  away) and discipline's. Each says "a game" (PFD R4: a
 *  season row never reads as this game's), a rate its %. Takeaways lead, not turnovers (PFD A1: the longer bar is the better side). */
const FOOTBALL: Def[] = [
  { key: "points", label: "Points a game", group: "offense", of: given("totalPointsPerGame"), as: "one" },
  { key: "totalYards", label: "Total yards a game", group: "lead", of: given("yardsPerGame"), as: "one" },
  { key: "netPassingYards", label: "Passing yards a game", group: "offense", of: (v, g) => v.netPassingYardsPerGame ?? per("netPassingYards")(v, g), as: "one" },
  { key: "rushingYards", label: "Rushing yards a game", group: "offense", of: (v, g) => v.rushingYardsPerGame ?? per("rushingYards")(v, g), as: "one" },
  { key: "firstDowns", label: "First downs a game", group: "offense", of: per("firstDowns"), as: "one" },
  { key: "thirdDownEff", label: "3rd down %", group: "offense", of: given("thirdDownConvPct"), as: "pct" },
  { key: "redZoneAttempts", label: "Red zone TD %", group: "offense", of: given("redzoneTouchdownPct"), as: "pct" },
  { key: "possessionTime", label: "Time with the ball a game", group: "offense", of: per("possessionTimeSeconds"), as: "clock" },
  { key: "pointsAllowed", label: "Points allowed a game", group: "defense", of: given("opp.totalPointsPerGame"), as: "one", lower: true },
  { key: "yardsAllowed", label: "Yards allowed a game", group: "defense", of: given("opp.yardsPerGame"), as: "one", lower: true },
  { key: "sacks", label: "Sacks a game", group: "defense", of: per("sacks.defensive"), as: "one" },
  { key: "takeaways", label: "Takeaways a game", group: "lead", of: per("totalTakeaways"), as: "one" },
  { key: "giveaways", label: "Turnovers a game", group: "offense", of: per("totalGiveaways"), as: "one", lower: true },
  { key: "totalPenaltiesYards", label: "Penalties a game", group: "discipline", of: per("totalPenalties"), as: "one", lower: true },
  { key: "penaltyYards", label: "Penalty yards a game", group: "discipline", of: per("totalPenaltyYards"), as: "one", lower: true },
];

/** The NBA's (and the WNBA's, college's): points and shooting lead; the boards and passing; the defence's; turnovers and fouls. */
const BASKETBALL: Def[] = [
  { key: "points", label: "Points a game", group: "lead", of: given("avgPoints"), as: "one" },
  { key: "fieldGoalPct", label: "Field goal %", group: "lead", of: given("fieldGoalPct"), as: "pct" },
  { key: "threePointPct", label: "3-point %", group: "lead", of: given("threePointPct"), as: "pct" },
  { key: "rebounds", label: "Rebounds a game", group: "offense", of: given("avgRebounds"), as: "one" },
  { key: "assists", label: "Assists a game", group: "offense", of: given("avgAssists"), as: "one" },
  { key: "freeThrowPct", label: "Free throw %", group: "offense", of: given("freeThrowPct"), as: "pct" },
  { key: "steals", label: "Steals a game", group: "defense", of: given("avgSteals"), as: "one" },
  { key: "blocks", label: "Blocks a game", group: "defense", of: given("avgBlocks"), as: "one" },
  { key: "turnovers", label: "Turnovers a game", group: "discipline", of: given("avgTurnovers"), as: "one", lower: true },
  { key: "fouls", label: "Fouls a game", group: "discipline", of: given("avgFouls"), as: "one", lower: true },
];

const DEFS: Record<string, Def[]> = { football: FOOTBALL, basketball: BASKETBALL };

/** ESPN's names each sport's rows read, the team's own (by name; a name two categories share is kept as "<name>.<category>" too). */
const KEEP = new Set(
  [
    ...["totalPointsPerGame", "yardsPerGame", "netPassingYardsPerGame", "netPassingYards", "rushingYardsPerGame", "rushingYards", "firstDowns"],
    ...["thirdDownConvPct", "redzoneTouchdownPct", "possessionTimeSeconds", "sacks", "totalTakeaways", "totalGiveaways", "totalPenalties"],
    ...["totalPenaltyYards", "gamesPlayed", "teamGamesPlayed"],
    ...["avgPoints", "fieldGoalPct", "threePointPct", "avgRebounds", "avgAssists", "freeThrowPct", "avgSteals", "avgBlocks", "avgTurnovers", "avgFouls"],
  ]
);
/** What a team's opponents did against it (its defence's numbers). */
const KEEP_OPP = new Set(["totalPointsPerGame", "yardsPerGame", "avgPoints"]);

/** ESPN's team statistics answer read to the numbers kept; null when it has none (a league ESPN keeps none for). */
export function readTeamSeason(raw: unknown): TeamSeason | null {
  const results = obj(obj(raw).results);
  const values: Record<string, number> = {};
  const take = (cats: unknown, keep: Set<string>, prefix: string) => {
    for (const c of arr(cats).map(obj)) {
      const cat = typeof c.name === "string" ? c.name : "";
      for (const s of arr(c.stats).map(obj)) {
        const name = typeof s.name === "string" ? s.name : "";
        const v = num(s.value);
        if (!keep.has(name) || v == null) continue;
        if (values[prefix + name] == null) values[prefix + name] = v;
        values[`${prefix}${name}.${cat}`] = v;
      }
    }
  };
  take(obj(results.stats).categories, KEEP, "");
  take(results.opponent, KEEP_OPP, "opp.");
  const games = values.teamGamesPlayed ?? values.gamesPlayed ?? 0;
  if (!Object.keys(values).length) return null;
  // Only what the rows read is kept: the by-category copies for a name the rows ask by category (sacks), nothing else twice.
  for (const k of Object.keys(values)) if (k.includes(".") && !k.startsWith("opp.") && k !== "sacks.defensive") delete values[k];
  for (const k of Object.keys(values)) if (k.startsWith("opp.") && k.split(".").length > 2) delete values[k];
  return { games, values };
}

function said(n: number, as: Def["as"]): string {
  if (as === "pct") return `${Math.round(n)}%`;
  if (as === "clock") {
    const s = Math.round(n);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  if (as === "whole") return String(Math.round(n));
  return n >= 100 ? String(Math.round(n)) : (Math.round(n * 10) / 10).toFixed(1);
}

/** Two teams' seasons as the panel's rows, away then home, in the sport's order; a row either side lacks is left out. Empty for a sport
 *  with no rows (the panel then shows what the game's line says). */
export function seasonRows(league: string, away: TeamSeason | null, home: TeamSeason | null): StatRow[] {
  const defs = DEFS[league.split("/")[0]];
  if (!defs || !away || !home) return [];
  return defs.flatMap((d) => {
    const a = d.of(away.values, away.games);
    const h = d.of(home.values, home.games);
    if (a == null || h == null) return [];
    return [{ key: d.key, label: d.label, group: d.group, shown: [said(a, d.as), said(h, d.as)] as [string, string], value: [a, h] as [number, number], lower: !!d.lower }];
  });
}
