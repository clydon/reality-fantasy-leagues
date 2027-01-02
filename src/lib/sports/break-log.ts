import { surname } from "./matchup-game";
import type { Play } from "./sport";

// The plays of a game that isn't told in drives, as a room's column and the page for one have them (src/play/break-log.tsx; football's: football-log.ts). Most of them nobody needs: what's here is what
// somebody who looked away would ask about. Basketball's baskets, hockey's goals, shots and penalties, and where a quarter or a period ends. Pure; tests/break-log.test.js.

export interface BreakRow {
  kind: "play";
  play: Play;
  /** Whose it was. */
  team: string | null;
  /** What it put on the board. */
  points: number;
  /** Everybody's in it, as it's said: "Tatum hits a three", "Pastrnak, saved". */
  words: string;
  /** Who did it, by ESPN's number. */
  man: string | null;
  /** In a caption of its own, and what that says, with $ for whose it was: "Goal, $", "8 in a row, $". Without one it's a quiet line, one of a stretch that folds up. */
  head?: string;
  /** Quiet, and it never folds away. */
  stays?: true;
}
export interface BreakPart {
  kind: "part";
  play: Play;
  words: string;
}
export interface BreakStretch {
  /** From one of the game's own stops to the next. */
  id: string;
  rows: (BreakRow | BreakPart)[];
}
type People = Record<string, { name: string; team?: string | null }>;

/** This many without an answer is worth saying, and every four more. */
const RUN = 8;
/** The lead changing hands is, with this much left. */
const LATE_S = 300;
const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;
const secs = (c: string | null) => ((m) => (m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : 0))(/^(?:(\d+):)?(\d+)/.exec(c ?? ""));
const gave = (p: Play, stat: string) => Object.keys(p.deltas).filter((id) => p.deltas[id][stat]);
/** The side that's just put points on the board, and how many. */
function put(p: Play, was: Play | undefined): { team: string; n: number } | null {
  for (const [team, n] of Object.entries(p.score)) if (n > (was?.score[team] ?? 0)) return { team, n: n - (was?.score[team] ?? 0) };
  return null;
}
/** A surname, without a "Jr."; and with a first letter where two in the game share one. */
function namer(people: People): (id: string | null | undefined) => string {
  const short = (n: string) => surname(n).replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, "");
  const n = new Map<string, number>();
  for (const p of Object.values(people)) n.set(short(p.name), (n.get(short(p.name)) ?? 0) + 1);
  return (id) => ((p) => (!p ? "" : (n.get(short(p.name)) ?? 0) > 1 ? `${p.name[0]}. ${short(p.name)}` : short(p.name)))(id ? people[id] : undefined);
}

/** A basket, as somebody'd say it: who, and whether it was a three, a layup, or from how far. */
function basket(p: Play, who: string): string {
  if (!who) return p.text.replace(/\s*\(.*?\)/g, "");
  if (p.kind === "free-throw") return `${who}, free throw`;
  if (p.kind === "three" || p.kind === "heave") return `${who} hits a three`;
  const near = /(layup|dunk)/i.exec(p.text)?.[1].toLowerCase();
  const feet = Number(/(\d+)-foot/.exec(p.text)?.[1] ?? 0);
  return near ? `${who}, a ${near}` : feet > 4 ? `${who} from ${feet} feet` : `${who} scores`;
}

function basketball(plays: Play[], people: People): BreakStretch[] {
  const called = namer(people);
  const out: BreakStretch[] = [{ id: "start", rows: [] }];
  /** Whoever's scored since the other side last did, and how many. */
  let run = { team: "", n: 0 };
  let lead = "";
  plays.forEach((p, i) => {
    const rows = out[out.length - 1].rows;
    if (p.kind === "period-end") {
      rows.push({ kind: "part", play: p, words: p.period === 2 ? "Halftime" : `End of the ${ord(p.period)}` });
      out.push({ id: p.id, rows: [] });
      run = { team: "", n: 0 };
      return;
    }
    if (p.kind === "timeout") return void (rows.length && out.push({ id: p.id, rows: [] }));
    const got = put(p, plays[i - 1]);
    if (!got) return;
    const was = run.team === got.team ? run.n : 0;
    run = { team: got.team, n: was + got.n };
    const [a, b] = Object.entries(p.score).sort((x, y) => y[1] - x[1]);
    const ahead = !b || a[1] === b[1] ? "" : a[0];
    const took = !!ahead && ahead !== lead && lead !== "" && p.period >= 4 && (p.period > 4 || secs(p.clock) <= LATE_S);
    if (ahead) lead = ahead;
    const man = gave(p, "PTS")[0] ?? null;
    const head = took ? "$ take the lead" : run.n >= RUN && Math.floor((run.n - RUN) / 4) > Math.floor((was - RUN) / 4) ? `${run.n} in a row, $` : undefined;
    // Two free throws are one line.
    const last = rows[rows.length - 1];
    if (!head && last?.kind === "play" && !last.head && last.man === man && p.kind === "free-throw" && last.play.kind === "free-throw" && last.play.clock === p.clock) {
      const n = last.points + got.n;
      return void (rows[rows.length - 1] = { ...last, points: n, words: `${called(man)}, ${n} free throws` });
    }
    rows.push({ kind: "play", play: p, team: got.team, points: got.n, words: basket(p, called(man)), man, ...(head && { head }) });
  });
  return out.filter((s) => s.rows.length);
}

const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : (xs[0] ?? ""));
function hockey(plays: Play[], people: People): BreakStretch[] {
  const called = namer(people);
  const out: BreakStretch[] = [{ id: "start", rows: [] }];
  /** Every five minutes of it's a stretch: nobody calls a timeout. */
  let five = "";
  plays.forEach((p, i) => {
    const at = `${p.period}:${Math.floor(secs(p.clock) / 300)}`;
    if (at !== five && p.kind !== "period-end") {
      five = at;
      if (out[out.length - 1].rows.length) out.push({ id: p.id, rows: [] });
    }
    const rows = out[out.length - 1].rows;
    const row = (words: string, man: string | null, more: Partial<BreakRow> = {}) => rows.push({ kind: "play", play: p, team: p.team, points: 0, words, man, ...more });
    if (p.kind === "period-end") return void (rows.push({ kind: "part", play: p, words: p.period > 3 ? "End of overtime" : `End of the ${ord(p.period)}` }), out.push({ id: p.id, rows: [] }));
    if (p.shootout) {
      const man = gave(p, "SOGOAL")[0];
      return void (man && row(`${called(man)} scores in the shootout`, man, { stays: true }));
    }
    if (p.kind === "goal") {
      const got = put(p, plays[i - 1]);
      const man = gave(p, "G")[0] ?? null;
      const from = gave(p, "A").map(called).filter(Boolean);
      return void row(man ? `${called(man)}${from.length ? ` from ${list(from)}` : ""}` : "A goal", man, { head: "Goal, $", team: got?.team ?? p.team, points: 1 });
    }
    if (p.kind === "shot-on-goal") return void ((man) => row(man ? `${called(man)}, saved` : "A shot, saved", man))(gave(p, "SOG")[0] ?? null);
    if (p.kind === "penalty") {
      const man = gave(p, "PN")[0] ?? null;
      const name = man ? people[man]?.name : undefined;
      const what = (name && p.text.startsWith(name) ? p.text.slice(name.length) : p.text).replace(/\s+(against|served by|\()\s?.*$/i, "").trim().toLowerCase();
      row(man ? `Penalty on ${called(man)}${what ? `, ${what}` : ""}` : `Penalty${what ? `, ${what}` : ""}`, man, { stays: true });
    }
  });
  return out.filter((s) => s.rows.length);
}

/** A game's plays as they're told, oldest first. */
export const breakLog = (league: string, plays: Play[], people: People): BreakStretch[] => ((ps) => (league.startsWith("hockey/") ? hockey(ps, people) : basketball(ps, people)))(plays.filter((p) => !p.final));
/** One of them in a column with whatever else there is in it, by when it's here. */
export interface RowItem {
  k: "row";
  t: number;
  key: string;
  r: BreakRow;
  /** The stretch it's in, by its id. */
  of: string;
}
export interface RowsItem {
  k: "rows";
  t: number;
  key: string;
  rows: BreakRow[];
}
const isRow = (x: { k: string } | undefined): x is RowItem => x?.k === "row" && !(x as RowItem).r.head && !(x as RowItem).r.stays;
/** Friends first: the quiet ones between two things said fold up, a stretch to a line, unless it's been opened. The newest few are a line each. */
export function foldRows<T extends { k: string }>(items: (T | RowItem)[], open: ReadonlySet<string>, newest: number): (T | RowItem | RowsItem)[] {
  const out: (T | RowItem | RowsItem)[] = [];
  for (let i = 0; i < items.length; ) {
    const run: RowItem[] = [];
    for (let x = items[i]; isRow(x); x = items[++i]) run.push(x);
    if (!run.length) {
      out.push(items[i++]);
      continue;
    }
    const keep = i === items.length ? Math.min(newest, run.length) : 0;
    for (let k = 0; k < run.length - keep; ) {
      const end = run.findIndex((x, j) => j > k && (x.of !== run[k].of || j >= run.length - keep));
      const some = run.slice(k, end < 0 ? run.length : end);
      const key = `s${some[0].key}`;
      if (some.length < 2 || open.has(key)) out.push(...some);
      else out.push({ k: "rows", key, t: some[0].t, rows: some.map((x) => x.r) });
      k += some.length;
    }
    out.push(...run.slice(run.length - keep));
  }
  return out;
}
/** What a stretch of quiet ones comes to, side by side: what each has scored, or how many shots each has had. */
export function sumOf(rows: BreakRow[], sides: { id: string }[]): { words: "" | "Shots"; n: number[] } {
  const scored = rows.some((r) => r.points);
  return { words: scored ? "" : "Shots", n: sides.map((s) => rows.reduce((n, r) => n + (r.team === s.id ? (scored ? r.points : 1) : 0), 0)) };
}
