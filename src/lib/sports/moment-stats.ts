import type { StatRow } from "./matchup-game";

// A game's team stats at your own moment (the stats panel in the watch along: docs/design-round/stats-panel-brief.md), counted from
// the players' lines the live view keeps as of where you are in the game (sport.ts GameState.lines: each person's counts so far, a
// team's own counts under its id), so a game you're behind on never shows the live box's numbers. Fewer rows than ESPN's box (no 3rd
// downs or time with the ball: the plays' counts can't say them), in the box's keys and words, so a row reads alike in either.
// Per-sport code is vocabulary only. Pure: tests/moment-stats.test.js.

type Lines = Record<string, Record<string, number>>;

/** Each side's counts added up: its players' (by `teamOf`) and its own. */
function sums(lines: Lines, side: string, teamOf: (person: string) => string | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [who, stats] of Object.entries(lines)) {
    if (who !== side && teamOf(who) !== side) continue;
    for (const [k, v] of Object.entries(stats)) if (typeof v === "number") out[k] = (out[k] ?? 0) + v;
  }
  return out;
}

const row = (key: string, label: string, group: StatRow["group"], a: number, h: number, o: { lower?: boolean; shown?: [string, string] } = {}): StatRow => ({
  key,
  label,
  group,
  shown: o.shown ?? [String(a), String(h)],
  value: [a, h],
  lower: !!o.lower,
});

/** Football's: yards (total, passing net of sacks, rushing) lead; completions and plays; turnovers and sacks taken; penalties. */
function football(a: Record<string, number>, h: Record<string, number>): StatRow[] {
  const n = (s: Record<string, number>, k: string) => s[k] ?? 0;
  const pass = (s: Record<string, number>) => n(s, "PYDS") - n(s, "SACKYDS");
  const total = (s: Record<string, number>) => pass(s) + n(s, "RYDS");
  const plays = (s: Record<string, number>) => n(s, "PATT") + n(s, "RATT") + n(s, "SACKED");
  const rate = (s: Record<string, number>) => (n(s, "PATT") ? n(s, "CMP") / n(s, "PATT") : 0);
  return [
    row("totalYards", "Total yards", "lead", total(a), total(h)),
    row("netPassingYards", "Passing yards", "offense", pass(a), pass(h)),
    row("rushingYards", "Rushing yards", "offense", n(a, "RYDS"), n(h, "RYDS")),
    row("completions", "Completions", "offense", rate(a), rate(h), { shown: [`${n(a, "CMP")}/${n(a, "PATT")}`, `${n(h, "CMP")}/${n(h, "PATT")}`] }),
    row("totalOffensivePlays", "Plays", "offense", plays(a), plays(h)),
    row("turnovers", "Turnovers", "lead", n(a, "INT") + n(a, "FUML"), n(h, "INT") + n(h, "FUML"), { lower: true }),
    row("sacksYardsLost", "Sacked", "defense", n(a, "SACKED"), n(h, "SACKED"), { lower: true }),
    row("totalPenaltiesYards", "Penalties", "discipline", n(a, "PEN"), n(h, "PEN"), { lower: true }),
  ];
}

const SPORTS: Record<string, (a: Record<string, number>, h: Record<string, number>) => StatRow[]> = { football };

/** The two sides' team stats as of the lines given (away's, home's), in the box's keys; empty for a sport without them. */
export function momentRows(league: string, sides: [string, string], lines: Lines, teamOf: (person: string) => string | null): StatRow[] {
  const f = SPORTS[league.split("/")[0]];
  if (!f) return [];
  return f(sums(lines, sides[0], teamOf), sums(lines, sides[1], teamOf));
}

/** Each team's points by period as of a moment, from its plays (each play's score after it, in period order): away's, home's. A
 *  period not yet reached is left off; one begun counts what's scored in it so far. */
export function lineScoreOf(plays: { period: number; score?: Record<string, number> | null }[], sides: [string, string]): [number[], number[]] {
  const at: Record<number, Record<string, number>> = {};
  let top = 0;
  for (const p of plays) {
    if (!p.score || !(p.period >= 1)) continue;
    at[p.period] = p.score;
    top = Math.max(top, p.period);
  }
  const out: [number[], number[]] = [[], []];
  let before: Record<string, number> = {};
  for (let q = 1; q <= top; q++) {
    const end = at[q] ?? before;
    sides.forEach((id, i) => out[i].push((end[id] ?? 0) - (before[id] ?? 0)));
    before = end;
  }
  return out;
}
