import type { MatchupGame } from "./matchup-game";
import { surname } from "./matchup-game";
import type { MatchupSide, PickMatchup } from "./pick-matchup";
import { lineFromMatchup, projectionOf } from "./game-line";
import { favoriteOf } from "./week-pick";

// Your team's game on its league's Schedule (src/new/sports/team-game.tsx; docs/design-round/schedule-two-shape.md): what's said beside the two teams, a
// row a team, so each number stands over the one it's up against. One plain line on top (`head`: "Jets favored by 3", "Patriots up 4", "Chiefs won by 7"),
// two or three numbers a side (`stats`), then a line or two under them (`under`: the last five games, who's out). Going in it's from the matchup's read, the
// one its own page draws; once it's on or over, from the game's. Held (a league's scores hidden), going in says nothing that's a result: who's favored, the
// chance and the projected score come from the odds, and who's out isn't one. Pure: tests/team-game.test.js.

/** One number each, away's then home's, and which is the better (null: neither, or level). */
export interface TeamStat {
  label: string;
  shown: [string, string];
  better: 0 | 1 | null;
}
/** A line under a team's numbers: marks (W, L, T, the latest last) or words, the fullest way of saying them first. */
export interface TeamUnder {
  label: string;
  marks?: ("W" | "L" | "T")[];
  words?: string[];
}
export interface TeamRead {
  /** The one thing to know, the fullest way of saying it first; null with nothing to say. */
  head: string[] | null;
  stats: TeamStat[];
  /** Away's lines, then home's. */
  under: [TeamUnder[], TeamUnder[]];
  /** Under both teams, a sentence ("Last time: Patriots won 26–19"). */
  foot: string[] | null;
}

interface Side {
  id: string;
  short: string;
  abbreviation?: string | null;
  score?: string | number | null;
  winner?: boolean | null;
  by?: number[];
}

const better = (a: number | null, b: number | null, fewer = false): 0 | 1 | null => (a === null || b === null || a === b ? null : a > b !== fewer ? 0 : 1);

/** Points a game: to a tenth, but where they're in the hundreds, where a tenth says nothing and there's no room for it. */
const perGame = (n: number) => (n >= 100 ? String(Math.round(n)) : n.toFixed(1));

/** Ruled out, or on a list that keeps them out: the players' sheet's own "out" (players-sheet.ts), said the same here. */
const OUT = (code: string) => code === "O" || code === "IR" || code === "PUP" || code === "SUSP" || /^IL\d+$/.test(code);

/** Some of a side's hurt by surname: "Maye, Gilliam +9", then "Maye +10". They come the sport's first positions first; those ruled out of this game go before
 *  those gone for the season, who aren't news. */
function named(s: MatchupSide, is: (code: string) => boolean): string[] | null {
  if (!s.rosterKnown) return null;
  const all = s.hurt.filter((h) => is(h.code));
  if (!all.length) return ["Nobody"];
  const rows = [...all.filter((h) => h.code === "O"), ...all.filter((h) => h.code !== "O")];
  const last = (id: string, name: string) => surname(name, s.roster.find((p) => p.id === id)?.last);
  const say = (n: number) => `${rows.slice(0, n).map((h) => last(h.id, h.name)).join(", ")}${rows.length > n ? ` +${rows.length - n}` : ""}`;
  return [...new Set([say(Math.min(2, rows.length)), say(1)])];
}

/** Going in. `line`: the week's own words for the odds ("NYJ by 2.5"), where the matchup's read hasn't one. `yours`: your team's id, whose last five make the
 *  head where nobody's favored yet. */
export function goingIn(league: string, sides: [Side, Side], o: { line: string | null; m: PickMatchup | null; held: boolean; yours: string | null }): TeamRead {
  const { m, held } = o;
  const [a, h] = sides;
  const said = favoriteOf({ line: o.line, sides: [a, h] });
  // Hockey's, baseball's and soccer's words name a favorite, never by how many ("VGK favored").
  const only = /^(.+) favored$/i.exec(o.line?.trim() ?? "")?.[1].toLowerCase();
  const byWord = only ? sides.find((s) => [s.abbreviation, s.short].some((n) => n?.toLowerCase() === only)) : null;
  const line = m?.line && (m.line.favorite || m.line.even) ? m.line : said ? { favorite: said === "even" ? null : said.side, by: said === "even" ? null : Number(said.by), even: said === "even", total: m?.line?.total ?? null } : byWord ? { favorite: byWord.id, by: null, even: false, total: null } : null;
  const p = projectionOf(league, lineFromMatchup(line, a.id, h.id));
  const fav = line?.favorite ? sides.find((s) => s.id === line.favorite) : null;
  const mine = m?.sides.find((s) => s.id === o.yours) ?? null;
  const won = mine?.last.filter((x) => x.result === "W").length ?? 0;
  const head = line?.even
    ? ["Even odds"]
    : fav
      ? line!.by !== null
        ? [`${fav.short} favored by ${line!.by}`, `${fav.short} by ${line!.by}`]
        : [`${fav.short} favored`]
      : !held && mine && mine.last.length > 1
        ? [`${mine.short} won ${won} of their last ${mine.last.length}`, `${mine.short} won ${won} of ${mine.last.length}`]
        : null;
  const stats: TeamStat[] = [];
  if (p?.chance) stats.push({ label: "To win", shown: [`${p.chance[0]}%`, `${p.chance[1]}%`], better: better(p.chance[0], p.chance[1]) });
  if (held) {
    if (p?.score) stats.push({ label: "Projected", shown: [String(p.score[0]), String(p.score[1])], better: better(p.score[0], p.score[1]) });
  } else if (m) {
    const [x, y] = m.sides;
    if (x.points && y.points) {
      stats.push({ label: "Scores", shown: [perGame(x.points.scored), perGame(y.points.scored)], better: better(x.points.scored, y.points.scored) });
      stats.push({ label: "Allows", shown: [perGame(x.points.allowed), perGame(y.points.allowed)], better: better(x.points.allowed, y.points.allowed, true) });
    }
    // No chance to say (hockey, soccer, a game with no odds yet): how each does where this one is.
    if (!p?.chance && x.where && y.where) stats.push({ label: "Away/home", shown: [x.where.record, y.where.record], better: null });
  }
  const under = (i: 0 | 1): TeamUnder[] => {
    const s = m?.sides[i];
    if (!s) return [];
    const out = named(s, OUT);
    const maybe = held ? named(s, (c) => c === "Q" || c === "D") : null;
    return [
      ...(!held && s.last.length ? [{ label: `Last ${s.last.length}`, marks: [...s.last].reverse().map((x) => x.result) }] : []),
      ...(out ? [{ label: "Out", words: out }] : []),
      ...(maybe ? [{ label: "Questionable", words: maybe }] : []),
    ];
  };
  const met = !held ? m?.meetings[0] : null;
  const who = met?.winner ? sides.find((s) => s.id === met.winner) : null;
  const foot = met ? (who ? [`Last time: ${who.short} won ${met.score[0]}–${met.score[1]}`, `${who.short} won last time`] : [`Last time: a ${met.score[0]}–${met.score[1]} tie`]) : null;
  return { head, stats, under: [under(0), under(1)], foot };
}

/** What a football box's rows say here, short enough for a column of three. */
const FOOTBALL: { key: string; label: string; flip?: true }[] = [
  { key: "totalYards", label: "Yards" },
  // The other side's giveaways: what this one took.
  { key: "turnovers", label: "Takeaways", flip: true },
  { key: "firstDowns", label: "1st downs" },
];

/** Once it's begun and may be told: who's ahead or how it ended, how it's going by the numbers its box has, or by its parts where it has none (a quarter, an
 *  inning), and who's throwing it. `g`: the game's own read, null till it's in. */
export function underWay(league: string, sides: [Side, Side], o: { g: MatchupGame | null; over: boolean }): TeamRead {
  const score = (i: 0 | 1) => Number((o.g?.state !== "pre" ? o.g?.sides[i].score : null) ?? sides[i].score ?? 0);
  const [x, y] = [score(0), score(1)];
  const top = sides.find((s) => s.winner) ?? (x === y ? null : sides[x > y ? 0 : 1]);
  const by = Math.abs(x - y);
  const head = !top ? [o.over ? "A tie" : "Tied"] : o.over ? [by ? `${top.short} won by ${by}` : `${top.short} won`] : [`${top.short} up ${by}`];
  const rows = o.g && league.startsWith("football/") ? FOOTBALL.flatMap((f) => (o.g!.stats.find((r) => r.key === f.key) ? [{ f, r: o.g!.stats.find((r) => r.key === f.key)! }] : [])) : [];
  const stats: TeamStat[] = rows.map(({ f, r }) => {
    const [i, j] = f.flip ? ([1, 0] as const) : ([0, 1] as const);
    return { label: f.label, shown: [r.shown[i], r.shown[j]], better: better(r.value[i], r.value[j], r.lower && !f.flip) };
  });
  if (!stats.length) {
    const parts = sides.map((s, i) => (o.g?.sides[i].lines.length ? o.g.sides[i].lines : (s.by ?? []))) as [number[], number[]];
    const n = Math.max(parts[0].length, parts[1].length);
    const whole = league.startsWith("baseball/") ? 9 : league.startsWith("hockey/") ? 3 : league.startsWith("soccer/") ? 2 : 4;
    // (Nine columns are what there's room for: past that, the latest.)
    for (let k = Math.max(0, n - 9); k < n; k++) stats.push({ label: k < whole || whole === 9 ? String(k + 1) : k === whole ? "OT" : `OT${k - whole + 1}`, shown: [String(parts[0][k] ?? "–"), String(parts[1][k] ?? "–")], better: null });
  }
  const lead = (i: 0 | 1): TeamUnder[] => {
    const l = o.g?.leadersOf === "game" ? o.g.leaders.find((r) => r.key === "passing")?.sides[i] : null;
    if (!l) return [];
    const td = /(\d+) TD/.exec(l.line)?.[0];
    return [{ label: l.name, words: [...(td ? [`${l.stat}, ${td}`] : []), l.stat] }];
  };
  const ball = !o.over && o.g?.live?.ball ? sides.find((s) => s.id === o.g!.live!.ball) : null;
  return { head, stats, under: [lead(0), lead(1)], foot: ball ? [`${ball.short}’ ball${o.g?.live?.down ? ` · ${o.g.live.down}` : ""}`.replace(/([^s])’ ball/, "$1’s ball")] : null };
}
