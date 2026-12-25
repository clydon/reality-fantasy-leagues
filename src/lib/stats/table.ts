// The stats table's shape (docs/PLAN-player-stats.md, "One table part"): one part for a sport's league and a show's cast, in
// three homes (the league's Players tab, the show's Cast tab behind Faces · Stats, every pick's Stats side). The server says
// what's counted, as data: chips (a sport's categories, a show's own parts), each with its columns, and the rows (each person's
// totals by stat key, and the games or episodes they're counted over); the phone only sorts and draws. Nothing here names a show,
// a sport, a game type or a stat: a column is a sum of the source's own stat keys (a touchdown pool's { RTD: 1, RECTD: 1 }, a
// show's { survivedVotes: 1 }), over games, over other keys (a rate), or alone.
//
// Pure and browser-safe: the server builds tables with it, the phone sorts and ranks with it, and the checks read it.

/** A number a column shows: a sum of the row's stat keys, each times its weight; per game (or episode), per other keys, or whole. */
export interface TableCol {
  /** Unique in its chip ("RECYDS/G"); a pick's lead column keeps its own id across chips (R3: the same stat, the same name). */
  id: string;
  /** Two words at most, the source's own ("YDS/G", "Survived votes"): the column's head and the pick's number's name. */
  short: string;
  /** Its full name, on a press ("Receiving yards a game", the rulebook's "Received votes at Tribal Council and survived"). */
  label: string;
  /** The stat keys added up, each times its weight. */
  of: Record<string, number>;
  /** "game": over the games (or episodes) counted; a record: over those keys added up (a rate: yards a carry); none: the total. */
  per?: "game" | Record<string, number>;
  better: "higher" | "lower";
  /** Decimal places (a per-game number 1, a total 0, a completion rate 1); a percentage's, of its percent. */
  digits: number;
  /** A share said the sport's way (its StatDef's `shows`): a percentage ("40.9%", never 0.409: release 1.1, the NBA live test's
   *  FG%), or an average with no leading zero (".300", baseball's AVG: lane 6 part 36). */
  shows?: "percent" | "average";
  /** Set apart below the ranked rows when its divisor is under this (a rate needs 3 games: one lucky game isn't a rate). */
  min?: number;
}

/** A category to look at (a sport's Rushing; a show's Tribal Council): its columns, the first its default sort. */
export interface TableChip {
  key: string;
  label: string;
  cols: TableCol[];
  /** Who's ranked: at least `n` of these keys (20 carries), said in a few words ("at least 20 carries"). The rest at the foot. */
  qualify?: { of: Record<string, number>; n: number; words: string };
  /** Who leads a whole season in it: so many of these keys for each game played so far (14 throws, 3.1 trips to the plate), as its league asks. */
  lead?: { of: Record<string, number>; a: number };
  /** That, for the season as it stands (leaders.ts seasonBar): at least `n` of them as well. */
  bar?: { of: Record<string, number>; n: number };
}

/** Someone's colour square and name (a show's group), or their team's badge (a sport's). */
export interface TableTag {
  /** A team's abbreviation ("DEN") or a group's name ("Toka"). */
  label: string;
  /** A group's colour; a team's own when known. */
  colour: string | null;
  /** A team's badge picture, when the source has one. */
  logo?: string | null;
  /** A team's own short name ("Broncos"), for the person's page. */
  name?: string | null;
}

export interface TableRow {
  /** The source's id (an athlete's, a season cast row's): rows open a person by it. */
  id: string;
  name: string;
  /** A sport's surname ("Coleman", "St. Brown": the surname-and-number rule, never an initial); a show's first name. */
  short: string;
  photo: string | null;
  tag: TableTag | null;
  /** The line under a name beside the tag: a position ("RB"), a show's main property; null for none. */
  sub: string | null;
  /** A sport's player's jersey number ("17", "00"), shown with his name and found by a search (the user, 2026-12-12); absent where
   *  it isn't known (a show's cast, a team's defense). */
  number?: string | null;
  /** Their team's or group's id, for a scope (This game: the game's two teams; a show's group). */
  team: string | null;
  /** Games (a sport) or episodes in (a show) counted. */
  games: number;
  /** Their totals by stat key, as far as the viewer may be told. */
  stats: Record<string, number>;
  /** Can't be the answer here (out for the game, injured, not on this game's teams, used): set apart, never ranked, said why. */
  out?: string | null;
  /** Left the show, said as it happened ("Out Ep 4"): still ranked on what they did (Everyone), never pickable. */
  left?: string | null;
}

/** A search's words, as a player list reads them (the draft room, the Players tab): letters without accents, lower case. */
export const plainWords = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Whether a player answers a search (the user, 2026-12-12: "searchable by" jersey number): every word of it is in his name or his
 * team's names, or, all digits (a # before them or not), is his number exactly. "bills 17" is Josh Allen; "#1" no #10.
 */
export function playerMatches(q: string, p: { name: string; number?: string | null; teams?: (string | null | undefined)[] }): boolean {
  const words = plainWords(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const name = plainWords(p.name);
  const teams = (p.teams ?? []).filter((t): t is string => !!t).map(plainWords);
  return words.every((w) => (/^#?\d{1,3}$/.test(w) ? !!p.number && p.number === w.replace(/^#/, "") : name.includes(w) || teams.some((t) => t.includes(w) || t === w)));
}

/** Whether a search's words (its number aside) are in the player's own name: a player before his team's ("Pitts" is Kyle Pitts). */
export function nameAnswers(q: string, name: string): boolean {
  const words = plainWords(q).split(/\s+/).filter((w) => w && !/^#?\d{1,3}$/.test(w));
  return words.length > 0 && words.every((w) => plainWords(name).includes(w));
}

export interface StatsTable {
  chips: TableChip[];
  rows: TableRow[];
  /** One line saying what's counted and through when ("2026", "Through Ep 5, as far as you've watched"). */
  through: string;
  /** "player", "castaway": the source's word for one row, for the table's head. */
  word: string;
  /** Held for this viewer: what's kept back, said once over the table ("You're hiding scores ..."); null when nothing is. */
  held: { line: string; show?: boolean } | null;
  /** Where the numbers came from ("ESPN"), for the credit; null for the app's own. */
  source: string | null;
  /** Each stat key's names ("RYDS": "YDS", "Rushing yards"), for a game's or an episode's line on the person's page. */
  names?: Record<string, { short: string; label: string }>;
}

const sum = (of: Record<string, number>, stats: Record<string, number>) => {
  let v = 0;
  for (const k in of) v += (stats[k] ?? 0) * of[k];
  return v;
};

/** What a column's divisor is for a row (null for a total). */
/** A player's season as a sheet shows it: the table's row, or where that row has no games (a hold answered before any games were kept:
 *  its counts come back empty) the player's own game log summed, under the same hold. Neither: null, and nothing's said as a zero (the
 *  NBA live test: "0 games this season" over a log of 24). */
export function seasonFromLog(row: Pick<TableRow, "games" | "stats">, log: { stats: Record<string, number> }[]): { games: number; stats: Record<string, number> } | null {
  if (row.games > 0) return { games: row.games, stats: row.stats };
  if (!log.length) return null;
  const stats: Record<string, number> = {};
  for (const g of log) for (const k in g.stats) stats[k] = (stats[k] ?? 0) + (g.stats[k] ?? 0);
  return { games: log.length, stats: { ...stats, GP: log.length } };
}

export function divisorOf(col: TableCol, row: Pick<TableRow, "games" | "stats">): number | null {
  if (!col.per) return null;
  return col.per === "game" ? row.games : sum(col.per, row.stats);
}

/** A row's value in a column, exact (for ranking: 2 in 6 is ahead of 3 in 10, though both show 0.3); null over nothing. */
export function exactOf(col: TableCol, row: Pick<TableRow, "games" | "stats">): number | null {
  const top = sum(col.of, row.stats);
  const d = divisorOf(col, row);
  if (d === null) return top;
  return d ? top / d : null;
}

/** A row's value in a column, rounded as it shows; null when it can't be said (a rate over nothing). */
export function valueOf(col: TableCol, row: Pick<TableRow, "games" | "stats">): number | null {
  const v = exactOf(col, row);
  return v === null ? null : round(v, col.digits + (col.shows === "percent" ? 2 : 0));
}

function round(v: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

/** A value as a column says it: its decimals always (0.3, 1.0), a missing one as "–". */
export function shown(col: TableCol, v: number | null): string {
  if (v === null) return "–";
  return rateShown(v, col.shows, col.digits);
}

/** A number as its stat says it (StatDef `shows`): "40.9%" a percentage to `digits` of its percent; ".300" an average (1.000 whole);
 *  else its digits always ("2.31", 0.3). One format a stat, for every place a value shows (the Players tab, a categories week). */
export function rateShown(v: number, shows: "percent" | "average" | undefined, digits: number): string {
  if (shows === "percent") return `${(v * 100).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
  const s = v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return shows === "average" ? s.replace(/^(-?)0\./, "$1.") : s;
}

/** Whether a row is ranked under a chip and column: counted enough (the chip's qualifier, the column's minimum), and not out. */
export function ranked(chip: TableChip | null, col: TableCol, row: TableRow): boolean {
  if (row.out) return false;
  if (chip?.qualify && sum(chip.qualify.of, row.stats) < chip.qualify.n) return false;
  if (chip?.bar && sum(chip.bar.of, row.stats) < chip.bar.n) return false;
  if (col.min) {
    const d = divisorOf(col, row);
    if (d === null || d < col.min) return false;
  }
  return valueOf(col, row) !== null;
}

/**
 * The rows in a column's order: the ranked ones best first (or the other way when `flip`), ties by the second column, then by
 * name; then the rest (counted too little, or out) by name. Each ranked row's place (ties share it: 1, 2, 2, 4).
 */
export function sortRows(rows: TableRow[], chip: TableChip | null, col: TableCol, o: { flip?: boolean; then?: TableCol | null } = {}): { row: TableRow; value: number | null; rank: number | null }[] {
  const dir = (col.better === "higher" ? -1 : 1) * (o.flip ? -1 : 1);
  const top = rows.filter((r) => ranked(chip, col, r)).map((row) => ({ row, exact: exactOf(col, row), second: o.then ? exactOf(o.then, row) : null }));
  top.sort((a, b) => {
    const d = ((a.exact ?? 0) - (b.exact ?? 0)) * dir;
    if (d) return d;
    if (o.then && a.second !== b.second) return ((a.second ?? 0) - (b.second ?? 0)) * (o.then.better === "higher" ? -1 : 1);
    return a.row.name.localeCompare(b.row.name);
  });
  const out: { row: TableRow; value: number | null; rank: number | null }[] = [];
  let place = 0;
  top.forEach((x, i) => {
    if (i === 0 || Math.abs((x.exact ?? 0) - (top[i - 1].exact ?? 0)) > 1e-9) place = i + 1;
    out.push({ row: x.row, value: valueOf(col, x.row), rank: place });
  });
  const rest = rows.filter((r) => !ranked(chip, col, r)).sort((a, b) => Number(!!a.out) - Number(!!b.out) || a.name.localeCompare(b.name));
  for (const row of rest) out.push({ row, value: row.out ? null : valueOf(col, row), rank: null });
  return out;
}

/**
 * A bar's share of the leader's, 0 to 1: higher-is-better against the top; lower-is-better (fewest votes first) as how far below
 * the most anyone ranked has, so the best still has the longest bar.
 */
export function barOf(col: TableCol, v: number | null, values: (number | null)[]): number {
  if (v === null) return 0;
  const xs = values.filter((x): x is number => x !== null);
  if (!xs.length) return 0;
  const hi = Math.max(...xs);
  const lo = Math.min(...xs);
  if (col.better === "higher") return hi > 0 ? Math.max(0, v / hi) : 0;
  if (hi === lo) return 1;
  return Math.max(0.04, (hi - v) / (hi - lo));
}
