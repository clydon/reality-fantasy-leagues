// The Scoring round's sums (docs/design-round/scoring-spec.md): a world is a real season's points and what really happened in it
// (scripts/dev-test/scoring-lab-world.js), with a made-up couch playing it. Everything the lab says a change would do is added up here
// from the same rows it draws, as the server's dry run would be (ourRules.points(…, true)). Pure; the lab's alone.

export interface Moment {
  id: string;
  label: string;
  group: string;
  points: number;
  /** Only the last episode has it. */
  end: boolean;
  did: { ep: number; who: string; n: number }[];
  /** A stat's: how many of it the plain line counts ("Every 10 rushing yards"), and one of them. */
  per?: number;
  one?: string;
  /** One of the couch's own: how often it scores, and what our AI has said of it so far. */
  own?: { counted: "once" | "each"; ai: "checking" | "looks" | "rare"; better?: string };
}
export interface World {
  key: string;
  kind: "moments" | "stats" | "pool";
  name: string;
  short: string;
  season: number | null;
  game: string;
  art: string | null;
  sides?: { k: string; c: string }[];
  unit: string;
  units: string;
  through: number;
  starts?: string;
  runner: string;
  cast: { id: string; name: string; call: string; photo: string | null }[];
  moments: Moment[];
  out: Record<string, number>;
  people: { key: string; name: string; face: string }[];
  lineups: Record<string, Record<number, string[]>>;
  picks?: Record<string, { ep: number; who: string; stayed: boolean }[]>;
}

/** Which points a game's on: the show's own, no negative points, nothing (Clear all), or a saved one's id. */
export type Way = string;
export interface SavedSet {
  id: string;
  name: string;
  by: string;
  /** What it was made from: what it never heard of scores that. */
  base: "show" | "nominus" | "clear";
  points: Record<string, number>;
  /** A game's own changes, saved without a name: never offered to another. */
  unnamed?: boolean;
}
/** The saved ones (the lab's; for real, a table of the couch's). */
export const SETS = new Map<string, SavedSet>();
/** The ready-made ones: these two, and the names people save are where the variety is. */
export const WAYS: { id: Way; name: string; line: string }[] = [
  { id: "show", name: "The show’s points", line: "What every new game starts with" },
  { id: "nominus", name: "No negative points", line: "The same, but nobody ever loses any" },
];

export type Edits = Record<string, number>;
export const wayValue = (way: Way, m: Moment): number => {
  const s = SETS.get(way);
  if (s) return s.points[m.id] ?? wayValue(s.base, m);
  return m.own ? m.points : way === "clear" ? 0 : way === "nominus" ? Math.max(0, m.points) : m.points;
};
export const valueOf = (m: Moment, way: Way, edits: Edits) => edits[m.id] ?? wayValue(way, m);

const round = (n: number) => Math.round(n * 1000) / 1000;
const SAID: Record<string, [string, string]> = {
  RTD: ["rushing touchdown", "rushing touchdowns"],
  RECTD: ["receiving touchdown", "receiving touchdowns"],
  PTD: ["touchdown pass", "touchdown passes"],
  FGM: ["field goal", "field goals"],
  "2PT": ["two point conversion", "two point conversions"],
  RYDS: ["rushing yard", "rushing yards"],
  RECYDS: ["receiving yard", "receiving yards"],
  PYDS: ["passing yard", "passing yards"],
  XPM: ["extra point", "extra points"],
  REC: ["catch", "catches"],
  INT: ["interception", "interceptions"],
  FUML: ["lost fumble", "lost fumbles"],
};
/** What somebody did, as it's said: "92 rushing yards", never "Every 10 rushing yards, 9.2 of them". */
export const saidOf = (m: Moment, n: number) => (m.per ? `${n} ${SAID[m.id][n === 1 ? 0 : 1]}` : n > 1 ? `${m.label}, ${n} times` : m.label);
/** "+3½", "−½", "0": halves as a person writes them; in decimals where the page is exact. */
export const pts = (n: number, sign = true, exact = false) => {
  const a = Math.abs(round(n));
  const s = !exact && a % 1 === 0.5 ? `${Math.floor(a) || ""}½` : `${a}`;
  return `${n < 0 ? "−" : sign && n > 0 ? "+" : ""}${s}`;
};
/** A total: halves for a show, tenths for a sport. */
export const total = (n: number, w: World) => (w.kind === "stats" ? (Math.round(n * 10) / 10).toFixed(1) : pts(n, false));

/** What one person's lineup did in an episode: a row a moment and person, with what it paid. */
export function linesOf(w: World, moments: Moment[], who: string, ep: number, value: (m: Moment) => number) {
  const mine = w.lineups[who]?.[ep] ?? [];
  return moments.flatMap((m) => m.did.filter((d) => d.ep === ep && mine.includes(d.who)).map((d) => ({ m, who: d.who, n: d.n, pays: round((d.n * value(m)) / (m.per ?? 1)) })));
}
export const scoreOf = (w: World, moments: Moment[], who: string, ep: number, value: (m: Moment) => number) => round(linesOf(w, moments, who, ep, value).reduce((t, l) => t + l.pays, 0));

/** Everyone's season under one set of points, best first: level shares a place. */
export function table(w: World, moments: Moment[], value: (m: Moment) => number) {
  const rows = w.people.map((p) => {
    let t = 0;
    for (let e = 1; e <= w.through; e++) t += scoreOf(w, moments, p.key, e, value);
    return { ...p, total: round(t) };
  });
  return rows.map((r) => ({ ...r, place: 1 + rows.filter((x) => x.total > r.total).length })).sort((a, b) => a.place - b.place || Number(b.key === "you") - Number(a.key === "you"));
}
export const nth = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/** What a change would do, in points somebody had: your last episode it moves (your last one, where it moves none), and everyone's season. */
export function effectOf(w: World, moments: Moment[], before: (m: Moment) => number, after: (m: Moment) => number) {
  if (!w.through || w.kind === "pool") return null;
  const a = table(w, moments, before);
  const b = table(w, moments, after);
  const at = (t: typeof a, key: string) => t.find((x) => x.key === key)!;
  let ep = w.through;
  for (let e = w.through; e > 0; e--)
    if (scoreOf(w, moments, "you", e, before) !== scoreOf(w, moments, "you", e, after)) {
      ep = e;
      break;
    }
  return {
    ep,
    was: scoreOf(w, moments, "you", ep, before),
    now: scoreOf(w, moments, "you", ep, after),
    rows: b.map((r) => ({ ...r, was: at(a, r.key).total, from: at(a, r.key).place })),
    place: at(b, "you").place,
    from: at(a, "you").place,
  };
}

/** By worth: the numbers, biggest first, and what's worth each. */
export function shelves(moments: Moment[], value: (m: Moment) => number) {
  const by = new Map<number, Moment[]>();
  for (const m of moments) by.set(value(m), [...(by.get(value(m)) ?? []), m]);
  return [...by.entries()].sort((a, b) => b[0] - a[0]).map(([worth, list]) => ({ worth, list }));
}

export interface PlainRow {
  worth: string;
  words: string;
  line?: string;
  bad?: boolean;
}
/** A game with no moments, in one breath and a row or two of the same kind. */
export const PLAIN: Record<string, { game: string; breath: string; rows: PlainRow[] }> = {
  pool: {
    game: "Survival pool",
    breath: "Pick one person an episode. If they stay, so do you.",
    rows: [
      { worth: "+1", words: "Your pick stays", line: "One more in your run. The longest run wins" },
      { worth: "Out", words: "Your pick goes home", line: "Your run ends there", bad: true },
    ],
  },
  pickem: {
    game: "Pick’em",
    breath: "A point for every game you call right.",
    rows: [
      { worth: "+1", words: "You called it right" },
      { worth: "0", words: "You called it wrong", line: "Nothing’s taken off" },
    ],
  },
  betting: {
    game: "Betting",
    breath: "Win what the odds say, or lose what you put on.",
    rows: [
      { worth: "+100", words: "Put 50 on at 2 to 1, and it comes in" },
      { worth: "−50", words: "Put 50 on, and it doesn’t", bad: true },
    ],
  },
  last: { game: "Last one standing", breath: "No points in this one. Keep somebody in longer than everyone else and you win.", rows: [] },
};
