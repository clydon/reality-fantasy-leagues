// What the reveal says, worked out from what each game's people did (docs/design-round/reveal-and-bets-spec.md): nothing of React's in it, so
// tests/reveal-lab.test.js reads it. Two nights of a real season by the engine (night.json: scripts/dev-test/reveal-world.js facts), with made-up people.
import NIGHTS from "./night.json";

export type Who = { id: string; name: string; you?: boolean; bot?: boolean; total: string; place: number; was: number };
/** One thing stacked in somebody's column: whose face, how much it was worth (its height), and how it came out. */
export type Slice = { key: string; name: string; photo?: string | null; size: number; worth?: string; tag?: string; state?: "right" | "wrong" | "gone" };
export type Cell = { name: string; photo?: string | null; tag?: string; state?: "right" | "wrong" | "gone" };
export type Line = { name: string; photo: string | null; tag?: string; why: string; p: number };
export type Col = {
  who: Who;
  /** The night's, over the column. */
  top?: string;
  slices: Slice[];
  under?: Slice[];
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
  kind: "stack" | "lane" | "rank" | "grid" | "bingo";
  /** Something happened to you: it takes its turn, and has a row of its own in the list. */
  news: boolean;
  headline: string;
  /** Its row's in the list. */
  line: string;
  about: { name: string; photo: string | null; gone?: boolean; squares?: { on: number[]; line: number[] } } | null;
  cols: Col[];
  rows?: { ask: string; was?: string }[];
  of?: number;
  /** Everybody's column is one height: what's stacked is a list, never an amount. */
  even?: boolean;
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
type Row = { who: string; place: number; placeWas: number; total: number; was: number; started?: Scored[]; bench?: Scored[]; bets?: Record<string, [string, number]>; at?: [string, number][] | null; of?: number | null; said?: (string | null)[]; picks?: (string | null)[]; team?: string[] };
type Kept = { nights: Record<string, { immunity: string[]; idol: boolean; out: string[]; gone: Record<string, number>; happened: [string, string[]][]; games: Record<string, Row[]> }>; cast: Record<string, { name: string; photo: string | null }> };
const KEPT = NIGHTS as unknown as Kept;

const NAMES: Record<string, string> = { jo: "Jo", rose: "Rose", dev: "Dev", kim: "Kim", mo: "Mo", max: "Max", bea: "Bea", theo: "Theo", ash: "Ash" };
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
const UNIT: Record<string, string> = { bank: "to bet", pool: "in a row", bingo: "lines" };
/** Whose points count twice, in a shared draft: your first pick until you choose. */
const CAPTAIN: Record<string, number> = { jo: 0, rose: 0, dev: 1, kim: 0, mo: 1, max: 2 };
const ODDS = 3;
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

const person = (id: string) => KEPT.cast[id] ?? { name: id, photo: null };
const face = (id: string) => ({ name: person(id).name, photo: person(id).photo });
/** A plain answer, or one of theirs. */
const answer = (x: string) => (KEPT.cast[x] ? face(x) : { name: x[0].toUpperCase() + x.slice(1), photo: null });
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : (l[0] ?? ""));

/** Everybody's place by their total, two level on the same one. */
export function places<T extends { total: number; was: number }>(rows: T[]): (T & { place: number; placeWas: number })[] {
  return rows.map((r) => ({ ...r, place: 1 + rows.filter((x) => x.total > r.total).length, placeWas: 1 + rows.filter((x) => x.was > r.was).length }));
}
/** You first, then everybody in order. */
export const inOrder = <T extends { who: string; place: number }>(rows: T[]): T[] => [...rows].sort((a, b) => Number(b.who === "jo") - Number(a.who === "jo") || a.place - b.place || a.who.localeCompare(b.who));

function foot(rows: Row[], called: (id: string) => string): [string, string] {
  const me = rows.find((r) => r.who === "jo")!;
  const of = ` of ${rows.length}`;
  const where = me.place < me.placeWas ? `Up to ${th(me.place)}${of}` : me.place > me.placeWas ? `Down to ${th(me.place)}${of}` : `Still ${th(me.place)}${of}`;
  const others = rows.filter((r) => r !== me);
  const level = others.filter((r) => r.total === me.total);
  const ahead = others.filter((r) => r.total > me.total).sort((a, b) => a.total - b.total)[0];
  const behind = others.filter((r) => r.total < me.total).sort((a, b) => b.total - a.total)[0];
  const name = (r: Row) => called(r.who);
  const gap = level.length ? `Level with ${level.length > 2 ? `${level.length} others` : and(level.map(name))}` : ahead ? `${num(ahead.total - me.total)} behind ${name(ahead)}` : behind ? `${num(me.total - behind.total)} ahead of ${name(behind)}` : "";
  return [where, gap];
}
const moved = (me: Row) => me.place !== me.placeWas;

/** What a bet came to, by the game's own odds: what it won, or what it lost. */
export const betNet = (right: boolean, stake: number, odds: number) => (right ? stake * (odds - 1) : -stake);
const truth = (n: number) => {
  const t = KEPT.nights[n];
  return { boot: t.out, imm: t.immunity, idol: [t.idol ? "yes" : "no"] } as Record<string, string[]>;
};

export function nightOf(n: number, { people = 6, long = false }: { people?: number; long?: boolean } = {}): Night {
  const t = KEPT.nights[n];
  const is = truth(n);
  const outNames = t.out.map((x) => person(x).name);
  const name = (id: string) => (long && LONG[id]) || NAMES[id];
  const rowsOf = (id: string): Row[] => {
    let rows = structuredClone(t.games[id]);
    if (people > 6) rows = [...rows, ...(["bea", "theo", "ash"].map((w, i) => ({ ...structuredClone(rows[i + 1]), who: w, total: rows[i + 1].total - 3 - i, was: rows[i + 1].was - 2 })))];
    if (people === 2) rows = rows.filter((r) => r.who === "jo" || r.who === "rose");
    if (id === "bingo") rows = rows.map((r) => ({ ...r, was: LINES[n]?.[r.who]?.[0] ?? 0, total: LINES[n]?.[r.who]?.[1] ?? 0 }));
    // (The engine has no captain yet: theirs counted once more here, this episode's and the one before it's.)
    if (id === "fantasy") {
      const more = (r?: Row) => r?.started?.[CAPTAIN[r.who] ?? 0]?.[1] ?? 0;
      const before = (r: Row) => more(KEPT.nights[n - 1]?.games.fantasy.find((x) => x.who === r.who));
      rows = rows.map((r) => ({ ...r, was: r.was + before(r), total: r.total + before(r) + more(r) }));
    }
    return places(rows);
  };
  const who = (r: Row, total = num(r.total)): Who => ({ id: r.who, name: name(r.who), you: r.who === "jo", bot: r.who === "max", total, place: r.place, was: r.placeWas });
  const cards = Object.keys(GAMES).map((id): Card => {
    const rows = rowsOf(id);
    const me = rows.find((r) => r.who === "jo")!;
    const night = (r: Row) => r.total - r.was;
    const base = { id, game: GAMES[id][0], colour: GAMES[id][1], unit: UNIT[id] ?? "points", foot: foot(rows, name) };
    const cols = (f: (r: Row) => Omit<Col, "who" | "slices" | "says"> & { slices?: Slice[]; says?: string }): Col[] => inOrder(rows).map((r) => ({ slices: [], says: `${th(r.place)}, ${num(r.total)}`, ...f(r), who: who(r) }));
    const mineOut = (ids: string[]) => t.out.filter((x) => ids.includes(x));

    if (id === "fantasy" || id === "cap") {
      const scored = (r: Row) => (r.started ?? []).map(([x, p, why], i) => ({ id: x, p: id === "fantasy" && i === (CAPTAIN[r.who] ?? 0) ? p * 2 : p, why, twice: id === "fantasy" && i === (CAPTAIN[r.who] ?? 0) }));
      const mine = scored(me);
      const sum = mine.reduce((s, x) => s + x.p, 0);
      const more = rows.filter((r) => r !== me && night(r) > sum).length, same = rows.filter((r) => r !== me && night(r) === sum).length;
      const how = more ? `${th(more + 1)} most tonight` : same ? "nobody had more" : "the most tonight";
      const best = [...mine].sort((a, b) => b.p - a.p)[0];
      const gone = mineOut([...mine.map((x) => x.id), ...(me.bench ?? []).map((x) => x[0])]);
      return {
        ...base, kind: "stack", news: moved(me) || gone.length > 0,
        headline: `${num(sum)} points, ${how}`,
        line: gone.length ? `${num(sum)} points, lost ${person(gone[0]).name}` : `${num(sum)} points, ${how.replace("the most", "most").replace("nobody had more", "most tonight")}`,
        about: best ? face(best.id) : null,
        cols: cols((r) => {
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
      const ASK: Record<string, string> = { boot: "to go home", imm: "to win immunity", idol: "on an idol" };
      const bets = (r: Row) => Object.entries(r.bets ?? {}).map(([k, [x, stake]]) => ({ k, x, stake, off: !is[k].length, right: is[k].includes(x), net: is[k].length ? betNet(is[k].includes(x), stake, k === "idol" ? 2 : ODDS) : 0 }));
      const won = bets(me).filter((b) => b.right), e = night(me);
      const good = [...won].sort((a, b) => b.net - a.net)[0];
      const first = good ?? [...bets(me)].sort((a, b) => b.stake - a.stake)[0];
      const head = good ? `${answer(good.x).name} won you ${num(good.net)}` : e < 0 ? `You lost ${num(-e)}` : bets(me).length ? "Your free chips covered it" : "No bets tonight";
      return {
        ...base, kind: "lane", news: moved(me) || e !== 0, headline: head, line: head === "Your free chips covered it" ? "Free chips covered it" : head, about: first ? { ...answer(first.x), gone: !first.right } : null,
        cols: cols((r) => {
          const had = r.was + FREE, mine = bets(r).sort((a, b) => Number(a.right) - Number(b.right) || a.stake - b.stake);
          return {
            top: mine.length ? plus(night(r)) : undefined,
            none: mine.length ? undefined : "No bets",
            slices: mine.map((b) => ({ key: b.k, ...answer(b.x), size: b.stake / had, worth: b.right ? plus(b.net) : num(b.stake), tag: b.stake >= had ? "All in" : undefined, state: b.off ? undefined : b.right ? "right" : "wrong" })),
            says: mine.length ? `${plus(night(r))}, bet ${num(mine.reduce((s, b) => s + b.stake, 0))} of ${num(had)}` : "no bets",
            lines: mine.map((b) => ({ ...answer(b.x), photo: answer(b.x).photo ?? null, why: `${num(b.stake)} of ${num(had)}, ${ASK[b.k]}${b.off ? ": it didn’t count, so it came back" : ""}`, p: b.net })).reverse(),
          };
        }),
      };
    }
    if (id === "confidence") {
      const at = (me.at ?? []).map(([x, p]) => [person(x).name, p] as const).sort((a, b) => a[1] - b[1]);
      const head = at.length ? `You had ${and(at.map(([x, p]) => `${x} ${th(p)}`))}` : `${and(outNames)} went home`;
      return {
        ...base, kind: "rank", news: moved(me), headline: head, line: at.length > 1 ? `${at[0][0]} ${th(at[0][1])}, ${at[1][0]} ${th(at[1][1])}` : head, about: { ...face(t.out[0]), gone: true }, of: rows.find((r) => r.of)?.of ?? 13,
        cols: cols((r) => ({ top: r.at ? plus(night(r)) : undefined, none: r.at ? undefined : "No list", ranks: (r.at ?? []).map(([x, p]) => ({ key: x, ...face(x), at: p })), says: r.at ? r.at.map(([x, p]) => `${person(x).name} ${th(p)}`).join(", ") : "no list" })),
      };
    }
    if (id === "pool") {
      // Everybody they've picked, tonight's on top and large: what's grey went home.
      const stays = (x: string, ep = n) => t.gone[x] !== ep;
      const mine = me.picks?.[n - 1] ?? null;
      const head = mine ? (stays(mine) ? `${person(mine).name} stayed: ${num(me.total)} in a row` : `${person(mine).name} went home after ${num(me.was)} in a row`) : "No pick this time";
      return {
        ...base, kind: "stack", even: true, news: moved(me) || (!!mine && !stays(mine)), headline: head, line: mine ? (stays(mine) ? `${person(mine).name}: ${num(me.total)} in a row` : `${person(mine).name} went home`) : head, about: mine ? { ...face(mine), gone: !stays(mine) } : null,
        cols: cols((r) => {
          const tonight = r.picks?.[n - 1];
          return {
            slices: (r.picks ?? []).map((x, i) => [x, i + 1] as const).filter((x): x is readonly [string, number] => !!x[0]).slice(-6).reverse().map(([x, ep]) => ({ key: `${ep}`, ...face(x), size: ep === n ? 5 : 1, state: !stays(x, ep) ? "wrong" : ep === n ? "right" : undefined })),
            none: tonight ? undefined : "No pick",
            says: tonight ? `${person(tonight).name}, ${stays(tonight) ? "who stayed" : "who went home"}` : "no pick",
          };
        }),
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
        rows: [0, 1, 2].map(() => ({ ask: "" })),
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
    const card = n === 7 ? BINGO : NO_LINE, mine = card.jo.line.length > 0;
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
    const b = me("bank").bets?.[k];
    if (b) { const ok = is[k].includes(b[0]); say(ask, is[k], { ...answer(b[0]), state: !is[k].length ? "open" : ok ? "right" : "wrong", paid: is[k].length ? plus(betNet(ok, b[1], k === "idol" ? 2 : ODDS)) : "0", from: "Betting pool" }); }
    const c = (CALLS[n] ?? []).find(([a]) => a === ask);
    if (c) { const ok = is[k].includes(c[2]); say(ask, is[k], { ...answer(c[2]), state: !is[k].length ? "open" : ok ? "right" : "wrong", paid: !is[k].length ? "0" : plus(betNet(ok, c[4], ODDS)), from: c[3] }); }
  });
  for (const [ask, was, said, from, p] of (CALLS[n] ?? []).filter(([a]) => !ASKS.some(([, x]) => x === a))) say(ask, [was], { ...answer(said), state: was === said ? "right" : "wrong", paid: plus(was === said ? p : -p), from });
  const rightOf = inOrder(rowsOf("sheet")).map((r) => ({ id: r.who, name: name(r.who), bot: r.who === "max", n: r.who === "jo" ? guesses.flatMap((g) => g.said).filter((s) => s.state === "right").length : ["boot", "imm", "idol"].filter((k, i) => r.said?.[i] && is[k].includes(r.said[i]!)).length + Object.entries(t.games.bank.find((b) => b.who === r.who)?.bets ?? {}).filter(([k, [x]]) => is[k].includes(x)).length }));
  return { n, episode: `Episode ${n}`, headline, cards: [...cards].sort((a, b) => order(a) - order(b)), guesses, rightOf };
}
