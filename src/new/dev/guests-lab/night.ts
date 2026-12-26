// The guests lab's night (local development only: docs/design-round/guests-shape.md): a real game's plays and the calls the app would ask
// on it (the lab's own route), and a made-up room of 4 to 100 people answering them. What everyone wins is worked out by the app's own
// points (src/lib/sports/call-points.ts), so the table, the bank and the night's line are what those answers would really come to.
import { SIZES, TAP, fits, ledgerOf, tableOf, type NightRow, type PointAnswer, type PointCall } from "@/lib/sports/call-points";
import { viewOf } from "@/lib/sports/call-view";
import { makeWords, type MakeAsk } from "@/lib/sports/make-game";
import type { BoxPerson, Play, StatDef } from "@/lib/sports/sport";
import type { Side } from "../../sports/live-strip";
import { ANIMALS } from "@/lib/animals";
import { PALETTE } from "@/lib/people";

export interface NightCall {
  id: string;
  at: number;
  make: MakeAsk;
  odds: Record<string, number> | null;
  /** The play it was asked after, and the one that settled it. */
  i: number;
  j: number;
  answer: string | "off";
}
/** Somebody a draft can take: what they make a game this season before tonight, and what they have after each of its plays. */
export interface Drafted {
  id: string;
  name: string;
  full: string;
  number: string | null;
  pos: string;
  side: 0 | 1;
  photo: string | null;
  avg: number;
  by: number[];
  /** This season's counts before tonight, for the lobby's trivia. */
  was: Record<string, number>;
}
export interface Night {
  league: string;
  plays: Play[];
  sides: Side[];
  people: Record<string, BoxPerson>;
  calls: NightCall[];
  /** Who a draft on it is from, the most a game first (night/route.ts poolOf). */
  pool: Drafted[];
  /** What the sport counts. */
  stats: Pick<StatDef, "key" | "label" | "kind" | "better" | "judged">[];
  /** The book's total before it began. */
  total: number | null;
  /** The best question there is the moment someone walks in on the 3rd quarter (call-prompt.ts bestCalls). */
  drop: NightCall | null;
}

export interface Guest {
  id: string;
  name: string;
  you?: boolean;
  /** The warm-up: whose side they said. */
  side: 0 | 1;
}

const NAMES = (
  "Priya Mo Dee Kit Jo Bea Al BigTuna Noor Lena jules_ Omar Tess Ravi Coop Mina Dex Ivy Hank Zoe Gus Nia Leo Fern Abe Wren Cal Rosa Finn Uma " +
  "Theo2 Pip Sol Ines Beck Yara Hugo Luz Otis Vee Arlo Joss Remy Kaz Ana Boone Cleo Duke Esme Fitz Greta Hal Isla Jax Kira Lars Mabel Ned Opal Pax " +
  "Quinn Rory Sage Tobi Ursa Vic Willa Xan Yusuf Zed Ayo Bram Cass Dov Elio Faye Gio Hope Ike Juno Kofi Lola Max Nell Ode Pia Rex Saba Tariq Ugo Vera " +
  "Wes Xiu Yael Zara Amit Bo Coco Drew Eve Flo"
).split(" ");
/** Past the names there are, they come round again: a room can be 250. */
const named = (i: number) => (i < NAMES.length ? NAMES[i] : `${NAMES[i % NAMES.length]}${1 + Math.floor(i / NAMES.length)}`);

/** The same room every time: a small generator, seeded. */
export const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

/** Who's here: the host first, then you, then everyone as they came. */
export function roomOf(n: number, asHost = false): Guest[] {
  const next = seeded(7 + n);
  const all: Guest[] = [
    { id: "g:you", name: "Theo", you: !asHost, side: 1 },
    { id: "g:sam", name: "Sam", you: asHost, side: 0 },
  ];
  for (let i = 0; all.length < n; i++) all.push({ id: `g:${named(i).toLowerCase()}`, name: named(i), side: next() < 0.64 ? 1 : 0 });
  return all.slice(0, n);
}
/** Everyone's animal and colour: fifty animals, so past fifty people one comes round again in another colour, never the same two. */
const ORDER = ["g:you", "g:sam", ...Array.from({ length: 300 }, (_, i) => `g:${named(i).toLowerCase()}`)];
const KNOWN: Record<string, [animal: string, colour: number]> = { "g:conor": ["bear", 1], "g:riley": ["cat", 0], "g:casey": ["penguin", 3], "g:joanna": ["koala", 5] };
/** Yours, as you've picked it at the door (front.tsx); an owl till then. */
let mine: { animal: string; colour: string } | null = null;
export const wear = (l: { animal: string; colour: string }) => void (mine = l);
export const isBot = (id: string) => id.startsWith("bot:");
export function lookOf(id: string): { animal: string; colour: string } {
  if (isBot(id)) return { animal: "robot", colour: "#39435a" };
  if (id === "g:you" && mine) return mine;
  if (KNOWN[id]) return { animal: KNOWN[id][0], colour: PALETTE[KNOWN[id][1]].hex };
  if (id === "g:you") return { animal: "owl", colour: PALETTE[4].hex };
  if (id === "g:sam") return { animal: "fox", colour: PALETTE[2].hex };
  const rest = ANIMALS.filter((a) => a !== "owl" && a !== "fox");
  const i = Math.max(0, ORDER.indexOf(id) - 2);
  return { animal: rest[(i * 7) % rest.length], colour: PALETTE[(i * 5 + Math.floor(i / rest.length)) % PALETTE.length].hex };
}
export const HOST = "g:sam";

/** A room of strangers on tonight's game: each by their animal alone, you by "You"; and, while it's quiet, computer players. */
export function strangersOf(n: number, bots = 0): Guest[] {
  const people = roomOf(n).map((g) => ({ ...g, name: g.you ? g.name : lookOf(g.id).animal.replace("-", " ").replace(/^./, (x) => x.toUpperCase()) }));
  return [...people, ...Array.from({ length: bots }, (_, i): Guest => ({ id: `bot:${i}`, name: ["Ada", "Max", "Ivy", "Rex", "Joy", "Gus", "Bix"][i], side: i % 2 ? 1 : 0 }))];
}

/** Everyone's answers to the night's calls, as the app keeps them. A crowd leans to the likelier answer, and one in eight sits a call out. */
export function answersOf(night: Night, room: Guest[]): PointCall[] {
  const next = seeded(41);
  const bold = new Map(room.map((g) => [g.id, next()]));
  const calls: PointCall[] = [];
  for (const c of night.calls) {
    const v = viewOf(c.make, c.at, night.plays, night.sides, night.people);
    const [a, b] = v.answers.map((x) => x.value);
    const answers: PointAnswer[] = [];
    for (const g of room) {
      if (next() < 0.125 && g.id !== "g:you") continue;
      const p = (c.odds?.[a] ?? 50) / 100;
      const said = next() < p + (p - 0.5) * 0.9 ? a : b;
      const left = ledgerOf(calls, g.id).left;
      const want = SIZES[bold.get(g.id)! < 0.2 ? 0 : bold.get(g.id)! < 0.7 ? 1 : 2];
      answers.push({ who: g.id, name: g.name, you: !!g.you, answer: said, bet: fits(g.id === "g:you" ? TAP : want, left), t: c.at + 6000 });
    }
    calls.push({ at: c.at, odds: c.odds, right: c.answer === "off" ? null : [c.answer], off: c.answer === "off", settled: night.plays[c.j]?.at ? Date.parse(night.plays[c.j].at!) : null, answers });
  }
  return calls;
}

/** The table once these many calls are done. */
export const tableAt = (calls: PointCall[], done: number): NightRow[] => tableOf(calls.slice(0, done));

/** Your night: your bank after each call and how each went; the room's middle half beside it. */
export function lineOf(calls: PointCall[], room: Guest[]) {
  const you = room.find((g) => g.you)!;
  const steps = calls.map((_, k) => {
    const done = calls.slice(0, k + 1);
    const banks = room.map((g) => ledgerOf(done, g.id).bank).sort((a, b) => a - b);
    const at = (q: number) => banks[Math.min(banks.length - 1, Math.floor(banks.length * q))];
    const mine = calls[k].answers.find((x) => x.who === you.id);
    return { bank: ledgerOf(done, you.id).bank, low: at(0.25), mid: at(0.5), high: at(0.75), right: mine ? !!calls[k].right?.includes(mine.answer) : null };
  });
  return steps;
}

/** The one call you had right that the fewest others did. */
export function rareOf(night: Night, calls: PointCall[], room: Guest[]): { ask: string; said: string; others: number } | null {
  const you = room.find((g) => g.you)!;
  let best: { ask: string; said: string; others: number; share: number } | null = null;
  calls.forEach((c, k) => {
    const mine = c.answers.find((x) => x.who === you.id);
    if (!mine || !c.right?.includes(mine.answer)) return;
    const others = c.answers.filter((x) => x.who !== you.id && c.right!.includes(x.answer)).length;
    const share = others / Math.max(1, c.answers.length - 1);
    if (best && best.share <= share) return;
    const n = night.calls[k];
    const v = viewOf(n.make, n.at, night.plays, night.sides, night.people);
    best = { ask: makeWords(night.league, n.make).sentence, said: v.answers.find((a) => a.value === mine.answer)?.label.toLowerCase().replace(/^(?!yes$|no$)./, (x) => x.toUpperCase()) ?? "", others, share };
  });
  return best;
}

export const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
