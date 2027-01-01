// How a night was played, and nothing of who played it (docs/PLAN-guests.md, "A record of a night"; BACKLOG 1024): what's left of a room as it closes, so that a later night's empty seats can play as real
// people did. Off till KEEP_NIGHTS says "yes" (worker.ts `over`), and then one of these a night goes to the front desk (lobbies.ts `night`).
//
// It's made by picking out, never by taking away: nothing of the room is copied whole, so whatever a room comes to hold later isn't in here till somebody writes it in. Of a question, only what's a number or on
// a list below: its words aren't kept, since they came from somebody's phone, and one that isn't as the app makes them isn't kept at all. No name, face, color, key, connection or line of talk; no letters, no
// host; no id anybody's phone was ever given. A question is told by the play it came after, which is the game's own clock; there's no time of day in it. What would have said who, and so isn't here:
//
// - how far behind somebody's television is, which is the same every week. It's taken off how long they took, too;
// - the seed the squares' numbers came from, which is in every phone that was in that room and in no other;
// - an emoji that isn't one of the page's own: a flag, a skin, or one that only one person ever uses. And one that was typed: that's a message, and those go;
// - a minute anybody came or went at. It's to the quarter of an hour, from kickoff.
//
// A seat's number is dealt as it's written, and everything's in the order of those: what order they came in, or answered in, isn't in how it's laid out. Somebody whose phone has said to leave them out
// (room.ts `apart`) is out of every part of it, the count too, and nothing says there was anybody.
//
// What the room never knew isn't here either: how a question ended, and the score and the clock it came at. They're the game's own, by its play (src/lib/server/nights-played.ts). Pure, but for `pack`.
import { EMOJI } from "../../src/play/room/emoji";
import type { Along, Body } from "./protocol";
import type { RoomState } from "./room";

/** The ones about the next few minutes, each with its sport's name in front (src/lib/sports/quick.ts), which are told by their kind, a side, somebody and a line; and what a sport's answers are called,
 *  where that isn't yes or no, a side or somebody. (Every one basketball, hockey and baseball have is one of these, the long ones too.) */
export const QUICK = [
  "football-line", "football-first", "football-catch", "football-down", "football-before", "football-how", "football-ball", "football-opens",
  "basketball-opens", "basketball-man", "basketball-trip", "basketball-three", "basketball-first", "basketball-run", "basketball-player", "basketball-quarter", "basketball-half", "basketball-margin", "basketball-back",
  "hockey-opens", "hockey-draw", "hockey-shot", "hockey-goal", "hockey-two", "hockey-five", "hockey-penalty", "hockey-race", "hockey-man", "hockey-next", "hockey-shots", "hockey-total", "hockey-point", "hockey-saves", "hockey-more", "hockey-tie",
  "baseball-opens", "baseball-hit", "baseball-k", "baseball-up", "baseball-two", "baseball-pitches", "baseball-first", "baseball-score", "baseball-walk", "baseball-back", "baseball-next", "baseball-man", "baseball-ks", "baseball-homer", "baseball-total", "baseball-more", "baseball-tie",
] as const;
export const SAID = { football: ["run", "throw", "td", "fg"], basketball: ["two", "three"], baseball: ["ball", "strike"] } as const;
/** Where one of those is over with (src/lib/sports/ask-breaks.ts BreakAsk). */
const BY = ["stop", "period", "half", "end"] as const;
const HALF_OF = ["top", "bottom"] as const;
/** What a question's about, as the app's own pickers make them (src/lib/sports/call-prompt.ts, ask-pace.ts). */
export const KINDS = ["drive", "player", "pair", "points", "half", "touchdown", "again", "next", "ends", ...QUICK] as const;
const CALLS = ["yes", "more", "outscores", "next", "drive", "quick"] as const;
const FROM = ["moment", "next-unit", "period", "start"] as const;
const TO = ["end", "period", "unit", "score"] as const;
const ASKS = ["scores", "total", "more", "outscores", "quick"] as const;
const STATS = ["PYDS", "RYDS", "RECYDS"] as const;
/** And what trivia is (src/play/room/trivia.ts STATS). */
export const TRIVIA = ["passingYards", "passingTouchdowns", "completions", "rushingYards", "rushingAttempts", "rushingTouchdowns", "receptions", "receivingYards", "receivingTouchdowns", "receivingYardsAfterCatch", "sacks", "fieldGoalsMade"] as const;

export interface About {
  kind: (typeof KINDS)[number];
  call: (typeof CALLS)[number];
  /** The part of the game it's over, and which period where that's one. */
  from: [(typeof FROM)[number], number?];
  to: [(typeof TO)[number], number?];
  asks?: (typeof ASKS)[number];
  /** A side, and players, by ESPN's numbers. */
  side?: string;
  of?: string[];
  stat?: (typeof STATS)[number];
  /** The number it has to get to; and how many points in one play. */
  reach?: number;
  least?: number;
  /** A quick one's line to get to, in yards from the end zone they're after, and the home side it's measured from. */
  line?: number;
  home?: string;
  /** Where it's over with: the next timeout or the period's end; which period, and half of an inning; and how many seconds into it. */
  by?: (typeof BY)[number];
  period?: number;
  half?: (typeof HALF_OF)[number];
  clock?: number;
}
/** What everybody said to one thing: a letter a seat ("0" the first of its choices, "1" the second, "-" nothing), then for each that said something, in the seats' order, how much on it and how many seconds it took. */
export interface SaidBy {
  by: string;
  bet?: number[];
  secs: number[];
}
export interface Night {
  v: 1;
  league: string;
  event: string;
  /** A public lobby, or friends. */
  open: boolean;
  /** Played back, not as it happened. */
  back?: true;
  /** How many real people. */
  n: number;
  /** When each came and went, in minutes from kickoff, to the quarter hour; null: there till it closed. */
  seats: [came: number, went: number | null][];
  /** In the order they were asked. `play`: ESPN's number for the play it came after, with a ".3" on the half's for the one before the 2nd half, and "opens" for the one before the kickoff.
   *  `choices`: yes and no, one of SAID's, or two sides' or two players' numbers, with their odds. */
  asked: (SaidBy & { play: string; about: About; choices: [string, string]; odds: [number, number]; first?: true; off?: string })[];
  /** `id`: what it was about, and the two it was between. `half`: at half-time, and not before the game. */
  trivia: (SaidBy & { id: string; half?: true })[];
  /** What each picked beside it: the seat, then the pick as the room keeps one (room.ts `fits`). */
  picks: Partial<Record<Along, [seat: number, ...x: string[]][]>>;
  /** Whose, which, after which of `asked` (-1: before any), and how many seconds after it came up, to the nearest five. */
  emoji: [seat: number, which: string, after: number, secs: number][];
}

const QUARTER = 15;
const number = (x: unknown): x is string => typeof x === "string" && /^\d{1,12}$/.test(x);
const small = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 2_000;
const on = <T extends string>(list: readonly T[], x: unknown): x is T => list.includes(x as T);
const bare = (x: unknown) => (typeof x === "string" ? x.replace(/^espn:/, "") : x);

/** What one's about, or null for anything that isn't as the app makes them. */
function aboutOf(b: Body): { about: About; choices: [string, string]; odds: [number, number] } | null {
  const m = b.make as { call?: unknown; part?: { from?: Record<string, unknown>; to?: Record<string, unknown>; asks?: Record<string, unknown> } | null } | null;
  const [from, to, a] = [m?.part?.from, m?.part?.to, m?.part?.asks];
  if (!on(KINDS, b.kind) || !on(CALLS, m?.call) || !on(FROM, from?.kind) || !on(TO, to?.kind)) return null;
  const about: About = {
    kind: b.kind, call: m!.call as About["call"],
    from: small(from!.period) ? [from!.kind as About["from"][0], from!.period] : [from!.kind as About["from"][0]],
    to: small(to!.period) ? [to!.kind as About["to"][0], to!.period] : [to!.kind as About["to"][0]],
  };
  const quick = a?.kind === "quick";
  const more = Array.isArray(a?.of) ? (a.of as { id?: unknown; name?: unknown }[]) : null;
  if (a) {
    if (!on(ASKS, a.kind)) return null;
    about.asks = a.kind;
    if (a.team !== undefined) if (number(a.team)) about.side = a.team; else return null;
    if (a.stat !== undefined) if (on(STATS, a.stat)) about.stat = a.stat; else return null;
    if (a.to !== undefined) if (small(a.to)) about.reach = a.to; else return null;
    if (a.least !== undefined) if (small(a.least)) about.least = a.least; else return null;
    if (quick && (a.of !== b.kind || !on(QUICK, a.of))) return null;
    if (quick && a.line !== undefined) if (small(a.line)) about.line = a.line; else return null;
    if (quick && a.home !== undefined) if (number(a.home)) about.home = a.home; else return null;
    if (quick && a.by !== undefined) if (on(BY, a.by)) about.by = a.by; else return null;
    if (quick && a.period !== undefined) if (small(a.period)) about.period = a.period; else return null;
    if (quick && a.half !== undefined) if (on(HALF_OF, a.half)) about.half = a.half; else return null;
    if (quick && a.clock !== undefined) if (small(a.clock)) about.clock = a.clock; else return null;
    const of = more ? more.map((x) => bare(x?.id)) : quick ? [a.who, a.and].flatMap((x) => (x !== undefined ? [bare(x)] : [])) : a.of !== undefined ? [bare(a.of)] : [];
    if (of.length > 2 || !of.every(number)) return null;
    if (of.length) about.of = of as string[];
  }
  // One player against another is answered by a name on the phone: here it's their number.
  const word = (k: unknown) => k === "yes" || k === "no" || (quick && on(SAID[(b.kind as string).split("-")[0] as keyof typeof SAID] ?? [], k));
  const all = Object.entries((b.odds ?? {}) as Record<string, number>).map(([k, n]) => [word(k) ? k : more ? bare(more.find((x) => x?.name === k)?.id) : bare(k), n] as const);
  if (all.length !== 2 || !all.every(([k, n]) => (word(k) || number(k)) && small(n)) || all[0][0] === all[1][0]) return null;
  return { about, choices: all.map((x) => x[0]) as [string, string], odds: all.map((x) => x[1]) as [number, number] };
}

const PLAIN = (x: string) => x.replace(/\ufe0f/g, "");
/** A line that was tapped, if it's the page's own emoji and nothing else; or null. */
export function tappedOf(text: string): string | null {
  let left = PLAIN(text).replace(/\s+/g, "");
  let out = "";
  while (left) {
    const e = EMOJI.find(([x]) => left.startsWith(PLAIN(x)))?.[0];
    if (!e || out.length > 40) return null;
    out += e;
    left = left.slice(PLAIN(e).length);
  }
  return out || null;
}

/** `random`: 0 to 1, from the machine's own dice. Null where there's nothing to keep: it never began, or nobody who may be in it played anything. */
export function nightOf(s: RoomState, random: () => number): Night | null {
  const { game, started, public: open } = s.meta;
  if (started == null) return null;
  const people = s.people.filter((p) => !p.apart);
  for (let i = people.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [people[i], people[j]] = [people[j], people[i]];
  }
  const seats = new Map(people.map((p, i) => [p.id, i]));
  const secs = (ms: number) => Math.max(0, Math.round(ms / 1000));
  /** Everybody's, by the seats' order; null where nobody in one said anything. */
  const said = (of: (id: string) => { c: number; s: number; b?: number } | null): SaidBy | null => {
    const all = people.map((p) => of(p.id));
    const did = all.flatMap((x) => x ?? []);
    return did.length ? { by: all.map((x) => (x ? x.c : "-")).join(""), ...(did[0].b !== undefined && { bet: did.map((x) => x.b!) }), secs: did.map((x) => x.s) } : null;
  };

  const times: number[] = [];
  const asked = [...s.calls].sort((a, b) => a.t - b.t).flatMap((c): Night["asked"] => {
    const is = /^(\d{6,24}(\.3)?|opens)$/.test(c.id) ? aboutOf(c.body) : null;
    if (!is) return [];
    const keys = Object.keys(c.body.odds as object);
    const by = said((id) => ((x) => (x && keys.includes(x.a) ? { c: keys.indexOf(x.a), b: x.b, s: secs(x.t - c.t - (x.behind ?? 0) * 1000) } : null))(Object.hasOwn(c.ans, id) ? c.ans[id] : null));
    if (!by) return [];
    times.push(c.t);
    return [{ play: c.id, ...is, ...(c.first && { first: true as const }), ...(c.off && { off: c.off }), ...by }];
  });

  const q = s.quiz;
  const trivia = Object.keys(q?.said ?? {}).map(Number).sort((a, b) => a - b).flatMap((k): Night["trivia"] => {
    const id = q!.ids[k] ?? "";
    if (!on(TRIVIA, id.split(":")[0])) return [];
    const by = said((who) => ((x) => (x ? { c: x[1], s: secs(x[2]) } : null))(q!.said[k].find((x) => x[0] === who)));
    return by ? [{ id, ...(q!.rounds?.some((r) => k >= r.k && k < r.k + r.of) && { half: true as const }), ...by }] : [];
  });

  const picks: Night["picks"] = {};
  for (const [g, by] of Object.entries(s.picks ?? {}) as [Along, Record<string, { x: string[] }>][]) {
    const all = people.flatMap((p, i): [number, ...string[]][] => (Object.hasOwn(by, p.id) ? [[i, ...by[p.id].x]] : []));
    if (all.length) picks[g] = all;
  }
  if (!asked.length && !trivia.length && !Object.keys(picks).length) return null;

  const emoji = (s.emoji ?? []).flatMap(({ who, x, t }): Night["emoji"] => {
    const seat = seats.get(who);
    const which = tappedOf(x);
    if (seat === undefined || !which || t < started) return [];
    const after = times.findLastIndex((at) => at <= t);
    return [[seat, which, after, Math.round((t - (after < 0 ? started : times[after])) / 5_000) * 5]];
  });

  // Kickoff, or where it's played back when that began.
  const from = game.mode === "live" ? game.starts : started;
  const at = (t: number) => Math.max(-60, Math.min(420, Math.round((t - from) / 60_000 / QUARTER) * QUARTER)) || 0;
  return {
    v: 1, league: game.league, event: game.event, open: !!open, ...(game.mode === "back" && { back: true as const }), n: people.length,
    seats: people.map((p) => [at(p.came), p.out ? at(p.out) : p.line === "left" || p.line === "lost" ? at(p.since) : null]),
    asked, trivia, picks, emoji,
  };
}

/** As small as it goes: it's one row of the front desk's. */
export async function pack(n: Night): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([JSON.stringify(n)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
}
