// What the reveal says, worked out from what each game's people did (docs/design-round/reveal-and-bets-spec.md): nothing of React's in it, so
// tests/reveal-lab.test.js reads it. Two nights of a real season by the engine (night.json: scripts/dev-test/reveal-world.js facts), with made-up people.
import NIGHTS from "./night.json";

export type Who = { id: string; name: string; you?: boolean; bot?: boolean; total: string; /** What their number is, where it isn't the same thing for everybody. */ unit?: string; place: number; was: number; /** How far they've got, where that's short of this one: in their place's place. */ upTo?: string };
/** One thing stacked in somebody's column: whose face, how much it was worth (its height), and how it came out. */
export type Slice = { key: string; name: string; photo?: string | null; /** A bet on two at once: the other one. */ also?: string | null; size: number; worth?: string; tag?: string; state?: "right" | "wrong" | "gone" };
export type Cell = { name: string; photo?: string | null; tag?: string; worth?: string; state?: "right" | "wrong" | "gone" };
export type Line = { name: string; photo: string | null; tag?: string; why: string; p: number };
export type Col = {
  who: Who;
  /** The night's, over the column. */
  top?: string;
  slices: Slice[];
  under?: Slice[];
  /** What they bet, for each of the card's questions in turn. */
  bets?: Slice[][];
  ranks?: { key: string; name: string; photo: string | null; at: number }[];
  cells?: (Cell | null)[];
  bingo?: { on: number[]; line: number[]; words?: string[] };
  /** Nothing in for them: said, never blamed. */
  none?: string;
  /** What a screen reader says of it. */
  says: string;
  lines?: Line[];
};
export type Card = {
  id: string;
  game: string;
  colour: string;
  /** `weeks`: an episode a row, the latest on top, in `rows` and in everybody's `cells`. */
  kind: "stack" | "bets" | "rank" | "grid" | "weeks" | "bingo";
  /** Something happened to you: it takes its turn, and has a row of its own in the list. */
  news: boolean;
  headline: string;
  /** Its row's in the list. */
  line: string;
  about: { name: string; photo: string | null; gone?: boolean; squares?: { on: number[]; line: number[] } } | null;
  cols: Col[];
  rows?: { ask: string; was?: string }[];
  /** What every face on it was picked for, where it's one question, and what happened. */
  ask?: { ask: string; was?: string };
  of?: number;
  unit?: string;
  /** Only yours to see (a secret role). */
  secret?: string;
  foot: [string, string];
};
export type Said = { name: string; photo?: string | null; state: "right" | "wrong" | "open"; paid: string; from: string };
export type Guess = { ask: string; was: { name: string; photo?: string | null } | null; said: Said[] };
export type Night = { n: number; episode: string; headline: string; cards: Card[]; guesses: Guess[]; rightOf: { id: string; name: string; bot?: boolean; n: number }[] };

export const num = (x: number) => (x < 0 ? `−${Math.abs(x).toLocaleString("en-US")}` : x.toLocaleString("en-US"));
export const plus = (x: number) => (x > 0 ? `+${num(x)}` : num(x));
export const th = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const WORD = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

type Scored = [string, number, [string, number][]];
/** For each question, who or what, and how much: one, or a few on the same question. */
type Bets = Record<string, [string, number] | [string, number][]>;
/** Who somebody picked one episode, and whether they stayed. */
export type Week = [who: string, stayed: boolean] | null;
type Row = { who: string; place: number; placeWas: number; total: number; was: number; started?: Scored[]; bench?: Scored[]; bets?: Bets; at?: [string, number][] | null; of?: number | null; said?: (string | null)[]; picks?: (string | null)[]; /** Every episode's pick in turn, and whether they stayed; nobody where there was no pick. */ weeks?: Week[]; /** The pool counted in points: who, and what they scored. */ scored?: [string, number][]; team?: string[]; /** Hasn't watched this one: nothing of their night is said, and their total is where they've got to. */ late?: boolean };
type Kept = { nights: Record<string, { immunity: string[]; idol: boolean; out: string[]; gone: Record<string, number>; happened: [string, string[]][]; games: Record<string, Row[]> }>; cast: Record<string, { name: string; photo: string | null }> };
const KEPT = NIGHTS as unknown as Kept;

const NAMES: Record<string, string> = { jo: "Jo", rose: "Rose", dev: "Dev", kim: "Kim", mo: "Mo", max: "Max", bea: "Bea", theo: "Theo", ash: "Ash", nia: "Nia", lou: "Lou", gus: "Gus" };
const LONG: Record<string, string> = { rose: "Bartholomew", kim: "Mary-Catherine", mo: "Alexandria" };
const GAMES: Record<string, [string, string]> = {
  fantasy: ["Fantasy league", "#5089c9"],
  bank: ["Betting pool", "#f2804b"],
  outlast: ["Outlast", "#e86f9a"],
  confidence: ["Confidence picks", "#a76bb0"],
  sheet: ["Three guesses", "#cfc8bb"],
  bingo: ["Bingo", "#8db85e"],
  pool: ["Survival pool", "#3aa7a3"],
  cap: ["Salary cap", "#c0603d"],
  traitors: ["Secret Traitors", "#8f8aa3"],
  seasonpred: ["Season guesses", "#6b778f"],
};
const UNIT: Record<string, string> = { bank: "to bet", bingo: "lines" };
/** Whose points count twice, in a league with a captain (off unless somebody turns it on): your first pick until you choose. */
const CAPTAIN: Record<string, number> = { jo: 0, rose: 0, dev: 1, kim: 0, mo: 1, max: 2 };
const ODDS = 3;
/** What each question pays, and how it's put. (Two at once is the fourth of the betting drawing's.) */
const PAYS: Record<string, number> = { boot: ODDS, imm: ODDS, idol: 2, both: 4 };
const BET_ASKS: [string, string][] = [["boot", "Who goes home?"], ["imm", "Who wins immunity?"], ["idol", "Is an idol found?"], ["both", "Both right?"]];
/** A night with more bet on it: a second one on the same question, and a bet on two at once. */
const MORE: Record<string, Bets> = {
  jo: { boot: [["brady-booker", 60], ["danny-kilby", 50]], idol: ["no", 30], both: ["brady-booker+devin-way", 20] },
  kim: { boot: [["brady-booker", 100], ["danny-kilby", 40]], both: ["brady-booker+mike-pinsky", 35] },
};
const LATE = "Hasn’t watched yet";
/** The free chips of each episode: the first to go when a bet's lost. */
export const FREE = 100;
const SQUARES = ["A blindside", "Somebody cries", "“Dig deep”", "An idol hunt", "Rice runs low", "A puzzle decides it", "Somebody can’t swim", "A nap at camp", "Votes read twice"];
const BINGO: Record<string, { on: number[]; line: number[] }> = { jo: { on: [0, 1, 2, 5, 7], line: [0, 1, 2] }, rose: { on: [3, 4, 8], line: [] }, dev: { on: [0, 4, 8, 6], line: [0, 4, 8] }, kim: { on: [1, 2], line: [] }, mo: { on: [1, 4, 6, 3], line: [] } };
/** The lines each of them had, and have, by episode. */
const LINES: Record<number, Record<string, [number, number]>> = {
  7: { jo: [3, 4], rose: [4, 4], dev: [2, 3], kim: [3, 3], mo: [1, 1] },
  8: { jo: [4, 4], rose: [4, 4], dev: [3, 3], kim: [3, 3], mo: [1, 1] },
};
const NO_LINE: typeof BINGO = { jo: { on: [1, 5, 6], line: [] }, rose: { on: [0, 4, 7], line: [] }, dev: { on: [2, 3], line: [] }, kim: { on: [0, 5, 7, 8], line: [] }, mo: { on: [6], line: [] } };
/** Three things asked while it was on: what came of each is the episode's own (night.json). */
const CALLS: Record<number, [string, string, string, string, number][]> = {
  7: [["Who wins immunity?", "", "mike-pinsky", "Watch along", 40], ["Is Cristian on the winning side?", "No", "Yes", "Watch along", 20], ["Does Maggie get a vote?", "No", "No", "Watch along", 20]],
  8: [["Who wins immunity?", "", "jelly-loblack", "Watch along", 20], ["Does Devin get a vote?", "No", "No", "Watch along", 20]],
};

/** Six more, for a crowd: made up by hand, and what each comes to is worked out the same way as everybody's. */
const CROWD: { who: string; was: number; team: string[]; guesses: [number, (string | null)[]]; bank: [number, Record<string, [string, number]>]; sure: number | null; card: number[]; line: number[]; lines: [number, number] }[] = [
  { who: "bea", was: 49, team: ["devin-way", "kristin-flickinger", "carter-krull"], guesses: [5, ["brady-booker", "jelly-loblack", "no"]], bank: [310, { boot: ["devin-way", 150] }], sure: 4, card: [2, 4, 7], line: [], lines: [2, 2] },
  { who: "theo", was: 52, team: ["lewis-kelly", "maggie-nestor", "brady-booker"], guesses: [4, ["lewis-kelly", "mike-pinsky", "no"]], bank: [120, { imm: ["mike-pinsky", 80], idol: ["no", 40] }], sure: null, card: [6, 7, 8, 1], line: [6, 7, 8], lines: [1, 2] },
  { who: "ash", was: 44, team: ["danny-kilby", "thien-an-nguyen"], guesses: [3, ["kristin-flickinger", "maggie-nestor", "no"]], bank: [540, { boot: ["lewis-kelly", 300] }], sure: 2, card: [0, 8], line: [], lines: [2, 2] },
  { who: "nia", was: 48, team: ["maggie-nestor", "danny-kilby", "lewis-kelly"], guesses: [6, ["maggie-nestor", "mike-pinsky", "yes"]], bank: [205, { boot: ["brady-booker", 50] }], sure: 9, card: [3, 5, 6], line: [], lines: [3, 3] },
  { who: "lou", was: 47, team: ["carter-krull", "kristin-flickinger", "brady-booker"], guesses: [4, ["danny-kilby", "carter-krull", "yes"]], bank: [90, { imm: ["jelly-loblack", 190] }], sure: 5, card: [1, 3], line: [], lines: [0, 0] },
  { who: "gus", was: 41, team: ["thien-an-nguyen", "lewis-kelly"], guesses: [5, [null, null, null]], bank: [400, {}], sure: 10, card: [0, 2, 5], line: [], lines: [1, 1] },
];
const crowdOf = (who: string) => CROWD.find((c) => c.who === who);
/** One of them in one game on one night, `like` being somebody whose people they have where what they'd have isn't said. */
function crowd(n: number, id: string, c: (typeof CROWD)[number], like: Row): Row {
  const is = truth(n), t = KEPT.nights[n], won = (l: number[]) => l.reduce((a, b) => a + b, 0);
  const made = (was: number, night: number, more: Partial<Row>): Row => ({ who: c.who, place: 0, placeWas: 0, was, total: was + night, ...more });
  if (id === "fantasy" || id === "cap") {
    const did = new Map([...t.games.fantasy, ...t.games.cap].flatMap((r) => [...(r.started ?? []), ...(r.bench ?? [])]).map((x) => [x[0], x]));
    const started = c.team.map((x) => did.get(x)).filter((x): x is Scored => !!x).slice(0, 3);
    if (id === "cap") started.push(...[...did.values()].filter((x) => !c.team.includes(x[0]) && !t.gone[x[0]]).slice(0, 3 - started.length));
    return made(id === "cap" ? c.was - 12 : c.was, won(started.map((x) => x[1])), { started });
  }
  if (id === "sheet") return made(c.guesses[0], won([2, 2, 1].map((p, i) => (is[["boot", "imm", "idol"][i]].includes(c.guesses[1][i] ?? "") ? p : 0))), { said: c.guesses[1] });
  if (id === "bank") {
    return made(c.bank[0], cameTo(n, c.bank[1]), { bets: c.bank[1] });
  }
  if (id === "confidence") {
    const at = c.sure ? t.out.map((x, i): [string, number] => [x, ((c.sure! + i * 4 - 1) % 12) + 1]) : null;
    return made(c.was + 32, won((at ?? []).map(([, p]) => 19 - p)), { at, of: 13 });
  }
  if (id === "pool") {
    // (Somebody still in, a different one each week; one of them forgets now and then.)
    const at = CROWD.indexOf(c);
    return made(0, 0, { picks: Array.from({ length: n }, (_, i) => { const l = Object.keys(KEPT.cast).filter((x) => (t.gone[x] ?? 99) > i); return (at === 5 && [1, 4, 6].includes(i)) || (at === 4 && i === 3) ? null : l[(at * 5 + i * 3 + 4) % l.length]; }) });
  }
  // (Outlast: as somebody of the six has done, with two others of those still in.)
  const still = Object.keys(KEPT.cast).filter((x) => !t.gone[x]), at = CROWD.indexOf(c) * 5;
  const team = id === "outlast" && like.team ? { team: [...like.team.filter((x) => t.gone[x]), still[at % still.length], still[(at + 2) % still.length]].slice(0, 3) } : {};
  return { ...structuredClone(like), ...team, who: c.who };
}

const person = (id: string) => KEPT.cast[id] ?? { name: id, photo: null };
const face = (id: string) => ({ name: person(id).name, photo: person(id).photo });
/** A yes or a no standing on its own in a column says to what. */
const staked = (k: string, x: string) => (k === "idol" ? { name: x === "yes" ? "An idol" : "No idol", photo: null } : k === "both" ? { name: and(x.split("+").map((y) => person(y).name)), photo: person(x.split("+")[0]).photo } : answer(x));
/** A plain answer, or one of theirs. */
const answer = (x: string) => (KEPT.cast[x] ? face(x) : { name: x[0].toUpperCase() + x.slice(1), photo: null });
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : (l[0] ?? ""));

/** Everybody's place by their total, two level on the same one. */
export function places<T extends { total: number; was: number }>(rows: T[]): (T & { place: number; placeWas: number })[] {
  return rows.map((r) => ({ ...r, place: 1 + rows.filter((x) => x.total > r.total).length, placeWas: 1 + rows.filter((x) => x.was > r.was).length }));
}
/** How many they've had right without a miss, up to now; and the longest they ever did, which is what the game is won on. No pick is a miss. */
export const runNow = (w: Week[]) => { const back = [...w].reverse().findIndex((x) => !x?.[1]); return back < 0 ? w.length : back; };
export const runBest = (w: Week[]) => w.reduce(([best, now], x) => { const k = x?.[1] ? now + 1 : 0; return [Math.max(best, k), k]; }, [0, 0])[0];
/** A season of any length for the pool: this night is its latest, the ones before it are as they were, and any before those are made up. */
function seasonOf(picks: (string | null)[], at: number, gone: Record<string, number>, long?: number): Week[] {
  const had = picks.map((x, i): Week => (x ? [x, gone[x] !== i + 1] : null));
  const still = Object.keys(KEPT.cast).filter((x) => !gone[x]), before = Math.max(0, (long ?? 0) - had.length);
  const made = Array.from({ length: before }, (_, i): Week => ((i * 5 + at * 3) % 19 === 7 ? null : [still[(at * 5 + i * 3) % still.length], (i * 7 + at * 5) % 12 !== 3]));
  return [...made, ...had].slice(-(long ?? had.length));
}
/** The pool as it may become (not decided, drawn once): somebody new each episode, and what they score is yours. Tonight's points are the night's own; the ones before it are made up. */
function pointsOf(n: number, picks: (string | null)[], at: number): [string, number][] {
  const t = KEPT.nights[n], did = new Map([...t.games.fantasy, ...t.games.cap].flatMap((r) => [...(r.started ?? []), ...(r.bench ?? [])]).map((x) => [x[0], x[1]]));
  const used = new Set<string>();
  return picks.map((x, i) => {
    const now = i === n - 1, free = (y: string) => !used.has(y) && (!now || did.has(y));
    const who = x && free(x) ? x : [...did.keys()].filter((y) => free(y) && !t.gone[y] && !picks.includes(y))[at % 2];
    used.add(who);
    return [who, now ? did.get(who)! : [4, 6, 3, 9, 5, 12, 2, 7][(i * 3 + at * 5) % 8]];
  });
}
/** You first, then everybody in order. */
export const inOrder = <T extends { who: string; place: number }>(rows: T[]): T[] => [...rows].sort((a, b) => Number(b.who === "jo") - Number(a.who === "jo") || a.place - b.place || a.who.localeCompare(b.who));

function foot(rows: Row[], called: (id: string) => string): [string, string] {
  const me = rows.find((r) => r.who === "jo")!;
  const late = rows.some((r) => r.late);
  const of = late ? " so far" : ` of ${rows.length}`;
  const where = me.place < me.placeWas ? `Up to ${th(me.place)}${of}` : me.place > me.placeWas ? `Down to ${th(me.place)}${of}` : `${late ? "" : "Still "}${th(me.place)}${of}`;
  const others = rows.filter((r) => r !== me && !r.late);
  const level = others.filter((r) => r.total === me.total);
  const ahead = others.filter((r) => r.total > me.total).sort((a, b) => a.total - b.total)[0];
  const behind = others.filter((r) => r.total < me.total).sort((a, b) => b.total - a.total)[0];
  // (Two level with each other are both named where there's room; else whoever stands nearest you.)
  const name = (r: Row) => {
    const same = inOrder(others.filter((x) => x.total === r.total)).map((x) => called(x.who));
    return same.length === 2 && same.join("").length < 12 ? and(same) : same[0];
  };
  const gap = level.length ? `Level with ${level.length > 2 ? `${level.length} others` : and(level.map((r) => called(r.who)))}` : ahead ? `${num(ahead.total - me.total)} behind ${name(ahead)}` : behind ? `${num(me.total - behind.total)} ahead of ${name(behind)}` : "";
  return [where, gap];
}
const moved = (me: Row) => me.place !== me.placeWas;

/** What a bet came to, by the game's own odds: what it won, or what it lost. */
export const betNet = (right: boolean, stake: number, odds: number) => (right ? stake * (odds - 1) : -stake);
const truth = (n: number) => {
  const t = KEPT.nights[n];
  return { boot: t.out, imm: t.immunity, idol: [t.idol ? "yes" : "no"] } as Record<string, string[]>;
};

/** Every bet somebody made, one by one, with what came of it. One on a question that didn't count comes back. */
const betsIn = (n: number, bets: Bets = {}) => Object.entries(bets).flatMap(([k, v]) => ((Array.isArray(v[0]) ? v : [v]) as [string, number][]).map(([x, stake]) => {
  const is = truth(n), on = k === "both" ? ["boot", "imm"] : [k];
  const off = on.some((q) => !is[q].length), right = !off && x.split("+").every((y, i) => is[on[i]].includes(y));
  return { k, x, stake, off, right, net: off ? 0 : betNet(right, stake, PAYS[k]) };
}));
const freeOf = (nets: number[]) => Math.min(FREE, -nets.filter((x) => x < 0).reduce((a, b) => a + b, 0));
/** What a night of bets comes to: each by its odds, the free chips lost first. */
function cameTo(n: number, bets: Bets) {
  const nets = betsIn(n, bets).map((b) => b.net);
  return nets.reduce((a, b) => a + b, 0) + freeOf(nets);
}

/** How tall every bet is drawn, all of them on one scale: the same stake is the same height in every row, and a bigger one is always taller. In proportion where
 *  there's the room; where there isn't, the smallest is as short as a face and its name can be (`least`; `tagged` with a mark on it too) and the rest stand over
 *  it. A row is as tall as its tallest column. `fits` is false where even that's more than the room there is:
 *  then they're as much taller as it takes for the room's edge to cut through one (`cut`), so it's plain there's more. */
export function barsOf(rows: Pick<Slice, "size" | "tag">[][][], room: number, least: number, tagged: number, cut: (rows: number[]) => boolean = () => true, most = 260) {
  const all = rows.flat(2), sizes = all.map((b) => b.size);
  const small = Math.min(...sizes), big = Math.max(...sizes);
  const base = all.some((b) => b.tag && b.size === small) ? tagged : least;
  const at = (k: number) => (s: number) => Math.max(0, base - k * small) + k * s;
  const tall = (k: number) => rows.map((cols) => Math.max(0, ...cols.map((l) => l.reduce((t, b) => t + at(k)(b.size), 0))));
  const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
  // (Never so flat that the biggest doesn't stand out, or that a mark has no room.)
  const flat = Math.max(0, ...(big > small ? [(least * 0.4) / (big - small)] : []), ...all.filter((b) => b.tag && b.size > small).map((b) => (tagged - base) / (b.size - small)));
  let [lo, hi] = [flat, Math.max(flat, most / (big || 1))];
  for (let i = 0; i < 30; i++) { const k = (lo + hi) / 2; if (sum(tall(k)) > room) hi = k; else lo = k; }
  const fits = sum(tall(lo)) <= room + 0.5;
  if (!fits) for (let k = lo, i = 0; i < 60; i++, k += 1 / (big || 1)) if (cut(tall(k))) { lo = k; break; }
  return { of: at(lo), rows: tall(lo), fits };
}

/** `late`: who hasn't watched it yet (drawn in the two games of points). They stand after everybody who has, with no place of their own, and everybody else's is among those who have. */
export function nightOf(n: number, { people = 6, long = false, late = [], asks, allIn = false, captain = false, traitors = false, season, points = false }: { people?: number; long?: boolean; late?: string[]; /** How many questions the betting pool asked. */ asks?: number; /** You bet the lot. */ allIn?: boolean; /** The fantasy league has one. */ captain?: boolean; /** One still being played: nobody can start another (dropped, 2026-12-31). */ traitors?: boolean; /** The survival pool this many episodes in, where that isn't this night's own. */ season?: number; /** The survival pool counted in points. */ points?: boolean } = {}): Night {
  const t = KEPT.nights[n];
  const is = truth(n);
  const outNames = t.out.map((x) => person(x).name);
  const name = (id: string) => (long && LONG[id]) || NAMES[id];
  const rowsOf = (id: string): Row[] => {
    let rows = structuredClone(t.games[id]);
    if (people > 6) rows = [...rows, ...CROWD.slice(0, people - 6).map((c, i) => crowd(n, id, c, rows[(i + 1) % 6]))];
    // (Somebody with no list is in the six; the two of you both have one.)
    if (people === 2 && id === "confidence") rows = rows.map((r) => (r.who === "rose" && !r.at ? { ...r, total: r.was + 11, at: [[t.out[0], 8]] } : r));
    if (people === 2) rows = rows.filter((r) => r.who === "jo" || r.who === "rose");
    if (id === "bingo") rows = rows.map((r) => ({ ...r, was: (LINES[n]?.[r.who] ?? crowdOf(r.who)?.lines)?.[0] ?? 0, total: (LINES[n]?.[r.who] ?? crowdOf(r.who)?.lines)?.[1] ?? 0 }));
    // (Kept from when it was two people and somebody in reserve: it's three for $100 now, all of them counted, this episode's and the one before it's.)
    if (id === "cap") {
      const third = (r?: Row) => (r && (r.started?.length ?? 0) < 3 ? (r.bench?.[0] ?? null) : null);
      const before = (r: Row) => third(KEPT.nights[n - 1]?.games.cap.find((x) => x.who === r.who))?.[1] ?? 0;
      rows = rows.map((r) => { const x = third(r), was = r.was + before(r); return { ...r, was, total: was + r.total - r.was + (x?.[1] ?? 0), started: [...(r.started ?? []), ...(x ? [x] : [])], bench: undefined }; });
    }
    if (id === "pool" && points) rows = rows.map((r, i) => { const scored = pointsOf(n, r.picks ?? [], i), all = scored.reduce((a, x) => a + x[1], 0); return { ...r, scored, was: all - scored[n - 1][1], total: all }; });
    else if (id === "pool") rows = rows.map((r, i) => { const weeks = seasonOf(r.picks ?? [], i, t.gone, season); return { ...r, weeks, was: runBest(weeks.slice(0, -1)), total: runBest(weeks) }; });
    // (The engine has no captain yet: theirs counted once more here, this episode's and the one before it's.)
    if (id === "fantasy" && captain) {
      const more = (r?: Row) => r?.started?.[CAPTAIN[r.who] ?? 0]?.[1] ?? 0;
      const before = (r: Row) => more(KEPT.nights[n - 1]?.games.fantasy.find((x) => x.who === r.who));
      rows = rows.map((r) => ({ ...r, was: r.was + before(r), total: r.total + before(r) + more(r) }));
    }
    if (id === "bank" && (asks || allIn)) {
      const on = BET_ASKS.slice(0, asks ?? 4).map(([k]) => k);
      rows = rows.map((r) => {
        const bets = allIn && r.who === "jo" ? ({ boot: [t.out[0], r.was + FREE] } as Bets) : Object.fromEntries(Object.entries({ ...r.bets, ...(asks === 4 ? MORE[r.who] : {}) }).filter(([k]) => on.includes(k)));
        return { ...r, bets, total: r.was + cameTo(n, bets) };
      });
    }
    const stacked = id === "fantasy" || id === "cap";
    const behind = stacked ? rows.filter((r) => late.includes(r.who)).sort((a, b) => b.was - a.was) : [];
    return [...places(rows.filter((r) => !behind.includes(r))), ...behind.map((r, i) => ({ who: r.who, total: r.was, was: r.was, place: rows.length + i, placeWas: rows.length + i, late: true }))];
  };
  const who = (r: Row, total = num(r.total)): Who => ({ id: r.who, name: name(r.who), you: r.who === "jo", bot: r.who === "max", total, place: r.late ? 0 : r.place, was: r.late ? 0 : r.placeWas, upTo: r.late ? `Ep ${n - 1}` : undefined });
  const cards = Object.keys(GAMES).filter((id) => id !== "traitors" || traitors).map((id): Card => {
    const rows = rowsOf(id);
    const me = rows.find((r) => r.who === "jo")!;
    const night = (r: Row) => r.total - r.was;
    const base = { id, game: GAMES[id][0], colour: GAMES[id][1], unit: UNIT[id] ?? "points", foot: foot(rows, name) };
    const cols = (f: (r: Row) => Omit<Col, "who" | "slices" | "says"> & { slices?: Slice[]; says?: string; unit?: string }): Col[] => inOrder(rows).map((r) => { const { unit, ...c } = f(r); return { slices: [], says: `${th(r.place)}, ${num(r.total)}`, ...c, who: { ...who(r), unit } }; });
    const mineOut = (ids: string[]) => t.out.filter((x) => ids.includes(x));

    if (id === "fantasy" || id === "cap") {
      const twice = (r: Row, i: number) => id === "fantasy" && captain && i === (CAPTAIN[r.who] ?? 0);
      const scored = (r: Row) => (r.started ?? []).map(([x, p, why], i) => ({ id: x, p: twice(r, i) ? p * 2 : p, why, twice: twice(r, i) }));
      const mine = scored(me);
      const sum = mine.reduce((s, x) => s + x.p, 0);
      const more = rows.filter((r) => r !== me && night(r) > sum).length, same = rows.filter((r) => r !== me && night(r) === sum).length;
      const tonight = rows.some((r) => r.late) ? "so far" : "tonight"; // (never a word that somebody who hasn't watched could make untrue)
      const how = more ? `${th(more + 1)} most ${tonight}` : same ? `nobody ${tonight === "tonight" ? "had more" : "has more so far"}` : `the most ${tonight}`;
      const best = [...mine].sort((a, b) => b.p - a.p)[0];
      const gone = mineOut([...mine.map((x) => x.id), ...(me.bench ?? []).map((x) => x[0])]);
      return {
        ...base, kind: "stack", news: moved(me) || gone.length > 0,
        headline: `${num(sum)} points, ${how}`,
        line: gone.length ? `${num(sum)} points, lost ${person(gone[0]).name}` : `${num(sum)} points, ${how.replace("the most", "most").replace(/^nobody ha.*/, `most ${tonight}`)}`,
        about: best ? face(best.id) : null,
        cols: cols((r) => {
          if (r.late) return { none: LATE, says: "hasn’t watched yet" };
          const all = scored(r);
          const s = (x: (typeof all)[number]): Slice => ({ key: x.id, ...face(x.id), size: Math.abs(x.p), worth: num(x.p), tag: x.twice ? "×2" : undefined, state: x.p <= 0 ? "gone" : undefined });
          return {
            top: num(night(r)),
            slices: all.filter((x) => x.p > 0).sort((a, b) => a.p - b.p).map(s),
            under: all.filter((x) => x.p <= 0).map(s),
            none: all.length ? undefined : "No lineup",
            says: `${num(night(r))} tonight`,
            lines: [...all].sort((a, b) => b.p - a.p).map((x) => ({ ...face(x.id), tag: x.twice ? "captain, twice the points" : undefined, why: x.why.map(([w, p]) => `${w} ${num(p)}`).join(" · ") || "Nothing that scores", p: x.p })).concat((r.bench ?? []).map(([x, p]) => ({ ...face(x), tag: undefined, why: "On the bench", p }))),
          };
        }),
      };
    }
    if (id === "bank") {
      const ASK: Record<string, string> = { boot: ", to go home", imm: ", to win immunity", idol: "", both: ", to go home and to win immunity" };
      const bets = (r: Row) => betsIn(n, r.bets);
      const asked = BET_ASKS.filter(([k]) => rows.some((r) => bets(r).some((b) => b.k === k)));
      const was = (k: string) => (k === "both" ? and([is.boot[0], is.imm[0]].filter(Boolean).map((x) => answer(x).name)) : is[k].length ? and(is[k].map((x) => answer(x).name)) : "Didn’t count");
      const won = bets(me).filter((b) => b.right), e = night(me);
      const good = [...won].sort((a, b) => b.net - a.net)[0];
      const first = good ?? [...bets(me)].sort((a, b) => b.stake - a.stake)[0];
      const head = good ? `${staked(good.k, good.x).name} won you ${num(good.net)}` : e < 0 ? `You lost ${num(-e)}` : bets(me).length ? "Your free chips covered it" : "No bets tonight";
      return {
        ...base, kind: "bets", rows: asked.map(([k, ask]) => ({ ask, was: was(k) })), news: moved(me) || e !== 0, headline: head, line: head === "Your free chips covered it" ? "Free chips covered it" : head, about: first ? { ...staked(first.k, first.x), gone: !first.right } : null,
        cols: cols((r) => {
          const had = r.was + FREE, mine = bets(r).sort((a, b) => Number(a.right) - Number(b.right) || a.stake - b.stake), free = freeOf(mine.map((b) => b.net));
          const bar = (b: (typeof mine)[number]): Slice => ({ key: b.k + b.x, ...answer(b.x.split("+")[0]), ...(b.k === "both" ? { name: "Both", also: person(b.x.split("+")[1]).photo } : {}), size: b.stake, worth: b.right ? plus(b.net) : num(b.stake), tag: b.stake >= had ? "All in" : undefined, state: b.off ? undefined : b.right ? "right" : "wrong" });
          return {
            top: mine.length ? plus(night(r)) : undefined,
            none: mine.length ? undefined : "No bets",
            bets: asked.map(([k]) => mine.filter((b) => b.k === k).map(bar)),
            says: mine.length ? `${plus(night(r))}, bet ${num(mine.reduce((s, b) => s + b.stake, 0))} of ${num(had)}` : "no bets",
            lines: mine.map((b) => ({ ...staked(b.k, b.x), photo: staked(b.k, b.x).photo ?? null, why: `${num(b.stake)} of ${num(had)}${ASK[b.k]}${b.off ? ": it didn’t count, so it came back" : ""}`, p: b.net })).reverse().concat(free ? [{ name: "Free chips", photo: null, why: `The first ${FREE} lost is free`, p: free }] : []),
          };
        }),
      };
    }
    if (id === "confidence") {
      const at = (me.at ?? []).map(([x, p]) => [person(x).name, p] as const).sort((a, b) => a[1] - b[1]);
      const head = at.length ? `You had ${and(at.map(([x, p]) => `${x} ${th(p)}`))}` : `${and(outNames)} went home`;
      return {
        ...base, kind: "rank", news: moved(me), headline: head, line: at.length > 1 ? `${at[0][0]} ${th(at[0][1])}, ${at[1][0]} ${th(at[1][1])}` : head, about: { ...face(t.out[0]), gone: true }, ask: { ask: "Who goes home?", was: and(outNames) }, of: rows.find((r) => r.of)?.of ?? 13,
        cols: cols((r) => ({ top: r.at ? plus(night(r)) : undefined, none: r.at ? undefined : "No list", ranks: (r.at ?? []).map(([x, p]) => ({ key: x, ...face(x), at: p })), says: r.at ? r.at.map(([x, p]) => `${person(x).name} ${th(p)}`).join(", ") : "no list" })),
      };
    }
    if (id === "pool" && points) {
      const [who, p] = me.scored![n - 1], top = rows.map((r) => r.scored![n - 1]).sort((a, b) => b[1] - a[1])[0], head = `${person(who).name} scored you ${num(p)}`;
      return {
        ...base, kind: "weeks", ask: { ask: "Who has the best night?", was: `${person(top[0]).name}, ${num(top[1])}` }, news: true, headline: head, line: head, about: face(who), rows: me.scored!.map((_, i, l) => ({ ask: `${l.length - i}` })),
        cols: cols((r) => ({ cells: r.scored!.map((x): Cell => ({ ...face(x[0]), worth: num(x[1]) })).reverse(), says: `${person(r.scored![n - 1][0]).name}, ${num(r.scored![n - 1][1])}` })),
      };
    }
    if (id === "pool") {
      // An episode a row, tonight's on top: straight across is who everybody had that week, straight down is somebody's run. What's grey went home.
      const weeks = (r: Row) => r.weeks ?? [], last = (r: Row) => weeks(r)[weeks(r).length - 1] ?? null;
      const mine = last(me), run = runNow(weeks(me)), before = runNow(weeks(me).slice(0, -1)), called = mine ? person(mine[0]).name : "";
      const head = !mine ? "No pick this time" : mine[1] ? `${called} stayed${run > 1 ? `: ${num(run)} in a row` : ""}` : `${called} went home${before > 1 ? ` after ${num(before)} in a row` : ""}`;
      return {
        ...base, kind: "weeks", ask: { ask: "Who stays?", was: `${and(outNames)} went home` }, news: moved(me) || (!!mine && !mine[1]), headline: head, line: mine ? (mine[1] ? `${called}${run > 1 ? `: ${num(run)} in a row` : " stayed"}` : `${called} went home`) : head, about: mine ? { ...face(mine[0]), gone: !mine[1] } : null,
        rows: weeks(me).map((_, i, l) => ({ ask: `${l.length - i}` })),
        cols: cols((r) => ({
          cells: weeks(r).map((w): Cell | null => w && { ...face(w[0]), state: w[1] ? "right" : "wrong" }).reverse(),
          // (The number is the longest run: only somebody still on theirs has it in a row.)
          unit: runNow(weeks(r)) === r.total ? "in a row" : "best run",
          says: `${last(r) ? `${person(last(r)![0]).name}, ${last(r)![1] ? "who stayed" : "who went home"}` : "no pick"}. ${r.total} ${runNow(weeks(r)) === r.total ? "in a row" : "was their best run"}`,
        })),
      };
    }
    if (id === "sheet") {
      const keys = ["boot", "imm", "idol"], asks = ["Who goes home?", "Who wins immunity?", "Is an idol found?"];
      const ok = (r: Row, i: number) => !!r.said?.[i] && is[keys[i]].includes(r.said[i]!);
      const k = keys.filter((_, i) => ok(me, i)).length, asked = keys.filter((q) => is[q].length).length;
      const head = me.said?.some(Boolean) ? (k ? `${k} of ${asked} right` : rows.some((r) => keys.some((_, i) => ok(r, i))) ? "None right this time" : "Nobody saw that coming") : "No guesses this time";
      return {
        ...base, kind: "grid", news: moved(me), headline: head, line: head, about: me.said?.[1] ? { ...answer(me.said[1]!), gone: !ok(me, 1) } : null,
        rows: keys.map((q, i) => ({ ask: asks[i], was: is[q].length ? and(is[q].map((x) => answer(x).name)) : "Didn’t count" })),
        cols: cols((r) => ({ cells: keys.map((_, i) => (r.said?.[i] ? { ...answer(r.said[i]!), state: !is[keys[i]].length ? undefined : ok(r, i) ? "right" : "wrong" } : null)), says: `${keys.filter((_, i) => ok(r, i)).length} of 3 right` })),
      };
    }
    if (id === "outlast" || id === "traitors") {
      const left = (me.team ?? []).filter((x) => !t.gone[x]).length, gone = mineOut(me.team ?? []);
      const head = gone.length ? `${and(gone.map((x) => person(x).name))} went home: ${left ? `${WORD[left]} of yours left` : "that’s everybody"}` : `All your people are safe`;
      return {
        ...base, kind: "grid", news: moved(me) || gone.length > 0, headline: left === (me.team ?? []).length || gone.length ? head : `${left === 1 ? "The one you have left is" : `The ${WORD[left]} you have left are`} safe`,
        line: gone.length ? `Lost ${person(gone[0]).name}: ${WORD[left]} left` : "Your people are safe", about: gone.length ? { ...face(gone[0]), gone: true } : face((me.team ?? []).find((x) => !t.gone[x]) ?? me.team![0]),
        secret: id === "traitors" ? "Only you can see this: you’re a Traitor. +2 tonight, counted at the end." : undefined,
        rows: [0, 1, 2].map(() => ({ ask: "" })), ask: { ask: "Who lasts longest?" },
        cols: cols((r) => ({ cells: [...(r.team ?? [])].sort((a, b) => (t.gone[a] ?? 99) - (t.gone[b] ?? 99)).map((x) => ({ ...face(x), state: t.gone[x] ? "gone" : undefined, tag: t.gone[x] === n ? "Out" : t.gone[x] ? `Ep ${t.gone[x]}` : undefined })), says: `${(r.team ?? []).filter((x) => !t.gone[x]).length} left` })),
      };
    }
    if (id === "seasonpred") {
      const gone = mineOut((me.said ?? []) as string[]);
      const head = gone.length ? `${person(gone[0]).name} was one of yours` : (me.said ?? []).some((x) => t.gone[x!]) ? "No more of yours went home" : "All of yours are still in";
      return {
        ...base, kind: "grid", news: gone.length > 0, headline: head, line: head, about: face(me.said![0]!),
        rows: [{ ask: "Who wins?" }, { ask: "The final three" }, { ask: "" }, { ask: "" }], unit: "still in", foot: ["Points come at the finale", ""],
        cols: inOrder(rows.map((r) => ({ ...r, place: -new Set((r.said ?? []).filter((x) => !t.gone[x!])).size }))).map((r) => ({ slices: [], who: { ...who(r), total: `${new Set((r.said ?? []).filter((x) => !t.gone[x!])).size} of ${new Set(r.said ?? []).size}`, place: 0, was: 0 }, ...((r: Row) => ({ cells: (r.said ?? []).map((x) => ({ ...face(x!), state: t.gone[x!] ? "gone" : undefined, tag: t.gone[x!] === n ? "Out" : t.gone[x!] ? `Ep ${t.gone[x!]}` : undefined })), says: `${person(r.said![0]!).name} to win` }))(r) })),
      };
    }
    const card = { ...(n === 7 ? BINGO : NO_LINE), ...Object.fromEntries(CROWD.map((c) => [c.who, { on: c.card, line: c.line }])) }, mine = card.jo.line.length > 0;
    return {
      ...base, kind: "bingo", news: mine, headline: mine ? "You got a line" : "No line this time", line: mine ? "You got a line" : "No line this time", about: { name: "Your card", photo: null, squares: card.jo },
      cols: cols((r) => (card[r.who] ? { bingo: { ...card[r.who], words: r.who === "jo" ? SQUARES : undefined }, says: card[r.who].line.length ? "a line" : "no line" } : { none: "No card", says: "no card" })),
    };
  });
  const order = (c: Card) => { const w = c.cols[0].who; return w.place < w.was ? 0 : w.place > w.was ? 1 : 2; };
  const up = cards.filter((c) => c.cols[0].who.place < c.cols[0].who.was).length, down = cards.filter((c) => c.cols[0].who.place > c.cols[0].who.was).length;
  const told = (k: number) => WORD[k] ?? String(k);
  const headline = up && down ? `Up in ${told(up)}, down in ${told(down)}` : up ? `Up in ${told(up)} ${up > 1 ? "games" : "game"}` : down ? `Down in ${told(down)}` : "You held on everywhere";

  // Your guesses: each question once, everything you said to it beside what it was.
  const me = (id: string) => t.games[id].find((r) => r.who === "jo")!;
  const guesses: Guess[] = [];
  const say = (ask: string, was: string[], s: Said) => {
    let g = guesses.find((x) => x.ask === ask);
    if (!g) guesses.push((g = { ask, was: was.length ? (was.length === 1 ? answer(was[0]) : { name: and(was.map((x) => answer(x).name)), photo: answer(was[0]).photo }) : { name: "Didn’t count" }, said: [] }));
    g.said.push(s);
  };
  const ASKS: [string, string][] = [["boot", "Who goes home?"], ["imm", "Who wins immunity?"], ["idol", "Is an idol found?"]];
  ASKS.forEach(([k, ask], i) => {
    const s = me("sheet").said?.[i];
    if (s) { const ok = is[k].includes(s); say(ask, is[k], { ...answer(s), state: !is[k].length ? "open" : ok ? "right" : "wrong", paid: ok ? plus(k === "idol" ? 1 : 2) : "0", from: "Three guesses" }); }
    const b = betsIn(n, me("bank").bets).find((x) => x.k === k);
    if (b) say(ask, is[k], { ...answer(b.x), state: b.off ? "open" : b.right ? "right" : "wrong", paid: plus(b.net), from: "Betting pool" });
    const c = (CALLS[n] ?? []).find(([a]) => a === ask);
    if (c) { const ok = is[k].includes(c[2]); say(ask, is[k], { ...answer(c[2]), state: !is[k].length ? "open" : ok ? "right" : "wrong", paid: !is[k].length ? "0" : plus(betNet(ok, c[4], ODDS)), from: c[3] }); }
  });
  for (const [ask, was, said, from, p] of (CALLS[n] ?? []).filter(([a]) => !ASKS.some(([, x]) => x === a))) say(ask, [was], { ...answer(said), state: was === said ? "right" : "wrong", paid: plus(was === said ? p : -p), from });
  const rightOf = inOrder(rowsOf("sheet")).map((r) => ({ id: r.who, name: name(r.who), bot: r.who === "max", n: r.who === "jo" ? guesses.flatMap((g) => g.said).filter((s) => s.state === "right").length : ["boot", "imm", "idol"].filter((k, i) => r.said?.[i] && is[k].includes(r.said[i]!)).length + betsIn(n, rowsOf("bank").find((b) => b.who === r.who)?.bets).filter((b) => b.right).length }));
  return { n: season ?? n, episode: `Episode ${season ?? n}`, headline, cards: [...cards].sort((a, b) => order(a) - order(b)), guesses, rightOf };
}
