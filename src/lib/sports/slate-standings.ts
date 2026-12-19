// A week's Pick'em counted as it goes, and what must happen for you to win it (the general redesign's piece 2: docs/design-round/
// piece2-intent.md, section 4). The page's own count, game by game, from the finals a person has seen and everyone's picks: a display,
// never a score written (the engine scores the week when its results are in; the two differ only when a game is corrected or called
// off, and the engine's stand). "What must happen" is worked out over the games still open to you (live, to come, or a final you
// haven't seen, so it never tells a result): every way they could go, one point a right pick, and where that leaves you.
// Pure: the slate page (src/new/sports/slate.tsx) and tests/slate-standings.test.js share it.

export interface SlatePerson {
  id: string;
  name: string;
  you: boolean;
  /** Their pick in each game, by the game's id: a side's id. */
  picks: Record<string, string>;
}

export interface SlateGame {
  id: string;
  /** Away, home. */
  sides: [string, string];
  /** The side that won, once you've seen it; "void" for a tie or a game called off (it counts for nobody); null while it's open. */
  result: string | "void" | null;
}

export interface Standing {
  id: string;
  name: string;
  you: boolean;
  points: number;
  /** 1 for the top; people level share a place. */
  place: number;
  tied: boolean;
}

/** Everyone's points so far, best first (level people share a place; you first among them). */
export function tally(people: SlatePerson[], games: SlateGame[]): Standing[] {
  const rows = people.map((p) => ({ id: p.id, name: p.name, you: p.you, points: games.filter((g) => g.result && g.result !== "void" && p.picks[g.id] === g.result).length }));
  rows.sort((a, b) => b.points - a.points || Number(b.you) - Number(a.you) || a.name.localeCompare(b.name));
  return rows.map((r) => {
    const place = 1 + rows.filter((x) => x.points > r.points).length;
    return { ...r, place, tied: rows.filter((x) => x.points === r.points).length > 1 };
  });
}

export type Outlook =
  | { kind: "over"; place: number; tiedWith: string[]; winner: string | null }
  | { kind: "clinched" }
  | { kind: "control"; games: number; share: boolean }
  | { kind: "need"; teams: { game: string; side: string }[] }
  | { kind: "can"; left: number }
  | { kind: "out"; best: number }
  | { kind: "leader"; names: string[]; by: number; left: number }
  | { kind: "early"; left: number };

/** Ways the games still open can go, tried one by one, up to this many open games (2^14 ways); past it, too early to say. */
const MAX_OPEN = 14;

/** What must happen for you to finish 1st (level counts as 1st): over, clinched, it's up to you, you need these teams, you can still,
 *  out of reach (with the best you can do), or for someone not playing, who leads. Ties in a game left open aren't tried (rare). */
export function outlook(people: SlatePerson[], games: SlateGame[]): Outlook {
  const me = people.find((p) => p.you) ?? null;
  const open = games.filter((g) => g.result === null);
  const base = tally(people, games);
  if (!me) {
    const top = base.filter((r) => r.place === 1);
    const next = base.find((r) => r.place > 1);
    return { kind: "leader", names: top.map((r) => r.name), by: next ? top[0].points - next.points : 0, left: open.length };
  }
  if (!open.length) {
    const mine = base.find((r) => r.you)!;
    return { kind: "over", place: mine.place, tiedWith: base.filter((r) => !r.you && r.points === mine.points).map((r) => r.name), winner: base[0]?.you ? null : base[0]?.name ?? null };
  }
  if (open.length > MAX_OPEN) return { kind: "early", left: open.length };
  const points = new Map(base.map((r) => [r.id, r.points]));
  const others = people.filter((p) => !p.you);
  let wins = 0;
  let total = 0;
  let best = Infinity;
  let allMineRightWin = true;
  let anyMine = false;
  let shareWhenRight = false;
  const forced: (string | null | undefined)[] = open.map(() => undefined);
  for (let mask = 0; mask < 1 << open.length; mask++) {
    total++;
    const winnerOf = (i: number) => open[i].sides[(mask >> i) & 1];
    const score = (p: SlatePerson) => {
      let n = points.get(p.id) ?? 0;
      for (let i = 0; i < open.length; i++) if (p.picks[open[i].id] === winnerOf(i)) n++;
      return n;
    };
    const mine = score(me);
    const above = others.filter((p) => score(p) > mine).length;
    best = Math.min(best, 1 + above);
    const win = above === 0;
    const mineRight = open.every((g, i) => !me.picks[g.id] || me.picks[g.id] === winnerOf(i));
    if (mineRight) {
      anyMine = true;
      if (!win) allMineRightWin = false;
      else if (others.some((p) => score(p) === mine)) shareWhenRight = true;
    }
    if (win) {
      wins++;
      for (let i = 0; i < open.length; i++) forced[i] = forced[i] === undefined ? winnerOf(i) : forced[i] === winnerOf(i) ? forced[i] : null;
    }
  }
  if (wins === total) return { kind: "clinched" };
  if (!wins) return { kind: "out", best };
  const picked = open.filter((g) => me.picks[g.id]).length;
  // Up to you: every way your open picks all come true, you finish 1st (enough, if not always needed).
  if (anyMine && allMineRightWin && picked > 0) return { kind: "control", games: picked, share: shareWhenRight };
  const teams = open.map((g, i) => ({ game: g.id, side: forced[i] })).filter((x): x is { game: string; side: string } => !!x.side);
  return teams.length ? { kind: "need", teams } : { kind: "can", left: open.length };
}

/** How far a game's final margin usually lands from its line, by sport: a favourite by `by` wins about Φ(by / σ) of the time. */
const MARGIN_SD: Record<string, number> = { football: 13.5, basketball: 12 };

/** Each team's chance to win from the line (away's, home's, whole percent, adding to 100), for a sport the line can say it for
 *  (football, basketball); null for any other, or no line. The slate's insight a row (the user, 2026-12-19: every game display gives
 *  "informative insight into the game"); the matchup screen has ESPN's own predictor, read one game at a time. */
export function chanceFromLine(league: string, favourite: "away" | "home" | "even", by: number): [number, number] | null {
  const sd = MARGIN_SD[league.split("/")[0]];
  if (!sd) return null;
  if (favourite === "even" || !(by > 0)) return [50, 50];
  const z = by / sd / Math.SQRT2;
  // erf, Abramowitz and Stegun 7.1.26 (to 1.5e-7).
  const t = 1 / (1 + 0.3275911 * z);
  const erf = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z);
  const fav = Math.min(99, Math.round(50 * (1 + erf)));
  return favourite === "away" ? [fav, 100 - fav] : [100 - fav, fav];
}
