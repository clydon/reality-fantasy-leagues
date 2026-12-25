// How the hub's stage is shared out (docs/design-round/hub-channels.md): a channel's name, the button under it, a sport's marks or games, then its words. Worked out from
// the phone's height and the words of the channel that says the most, never measured: every line keeps its place from one channel to the next, the button is in its own
// from the first paint, and nothing moves as a read lands. Down from under the phone's notch, in px. Pure (tests/hub-shares.test.js).
import { isShow, type Chan, type Channel, type Watch } from "@/lib/hub/channels";
import { versusLines, type SportChannel } from "@/lib/hub/sports";

/** Its browser's bars showing; `w`: how wide the page is on it (ui/column.ts); `notch`: how much of its top is its own, with the page running under it. */
export interface Phone {
  w: number;
  h: number;
  notch: number;
}
/** A short phone (its own bars showing, or a small one: channels.css has the same line): the name and the picture are smaller and higher, so the words that stand on the
 *  row stay clear of both. */
export const shortOf = (p: Phone) => p.h < 740;

/** The button under a name; none on a page that is somebody's picks (docs/PLAN-ways-in.md): its games come straight under what it's called. */
export const DOOR = 38;
const doorOf = (c: Chan | "show") => (c !== "show" && c.kind === "league" && c.title ? 0 : DOOR);
/** How wide what's on the stage may be. */
const wide = (p: Phone) => p.w - 32;
/** From the stage's foot up to what a channel says first, with all of its lines, what it says on one (HEAD) and nothing under that: a show's; a team's, with its number and
 *  a line under what it says (smaller on a short phone); a league's, with that line. */
const WORDS = { show: 396, team: 454, league: 349 };
/** Another line of what it says; the first under that, and another. */
const HEAD = 24;
const UNDER = 25;
const MORE = 23;
/** How many lines a text takes in `room` px, near enough: what a channel says is 20px and bold, what's under that 15px. */
const lines = (text: string, letter: number, room: number) => Math.ceil((text.length * letter) / room);
const heads = (c: Chan, room: number) => Math.max(1, lines(c.head, 10.2, room));
/** Under what a show says: how my game stands can be two lines, and one's kept for it before it's known. */
export const underOf = (c: Channel, p: Phone) => Math.max(c.act && c.w.games.length ? 1 : 0, c.under ? lines(c.under, 6.8, wide(p)) : 0);
function wordsOf(c: Chan | "show", p: Phone): number {
  if (c === "show") return WORDS.show + UNDER;
  if (c.kind === "team") return WORDS.team - (shortOf(p) ? 23 : 0);
  if (c.kind === "league") {
    // (Show the scores stands beside them.)
    const room = wide(p) - (c.held.length ? 162 : 0);
    return WORDS.league + (heads(c, room) - 1) * HEAD + (Math.max(1, lines(c.under ?? "", 6.8, room)) - 1) * MORE;
  }
  const n = underOf(c, p);
  // (A season won is said as a title; "On now" is a chip.)
  return WORDS.show + (n && UNDER + (n - 1) * MORE) + (c.act?.kind === "end" && c.won ? 16 : (heads(c, wide(p)) - 1) * HEAD) + (c.live ? 2 : 0);
}
/** Where a name starts, how far under it its button is, what's clear between that and the words, and where those begin; `most`: how tall the name may be for all that. */
export function shares(c: Chan | "show", p: Phone) {
  // (Clear to the eye by 3 more: a line's letters start that far down it.)
  const [name, gap, clear] = shortOf(p) ? [70, 10, 5] : [88, 14, 9];
  const words = Math.max(600, p.h - 46) - wordsOf(c, p) - p.notch;
  return { name, gap, clear, words, most: words - clear - doorOf(c) - gap - name };
}

// ---------- a name: its lines, and how large ----------

/** A line past `n` letters as two, as even as its words let them be. */
export function inTwo(line: string, n: number): string[] {
  if (line.length <= n || !line.includes(" ")) return [line];
  const words = line.split(" ");
  let best = [line];
  let score = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const s = Math.max(...l.map((x) => x.length));
    if (s < score) [best, score] = [l, s];
  }
  return best;
}
/** A show's name in one line or two, its "The" small above: "THE / TRAITORS", "AMAZING / RACE". */
export function nameLines(name: string): { the: string | null; lines: string[] } {
  const the = /^The /.test(name) ? "The" : null;
  return { the, lines: inTwo(the ? name.slice(4) : name, 11) };
}

/** A name as it's set: its lines, and the most each may stand. */
export interface Named {
  the: string | null;
  lines: string[];
  max: number;
}
/** A line's height by its letters' (type-title's own), and the small "The"'s. */
const LINE = 0.86;
const THE = 22;
/** How large a line can stand and still be whole, near enough: parts.tsx Fit has it exactly. */
const across = (line: string, p: Phone) => wide(p) / (line.length * 0.47);
/** How tall a name stands, near enough. */
export const tallOf = ({ the, lines, max }: Named, p: Phone) => (the ? THE : 0) + lines.reduce((t, l) => t + Math.min(max, across(l, p)) * LINE, 0);

/** Whether a name is so much smaller than it would be on a tall phone that it stops short of the middle, where the person stands: in front of it, they'd hide how it ends. */
export const stopsShort = (n: Named, p: Phone) => tallOf({ ...n, the: null }, p) < 0.72 * tallOf({ ...n, the: null, max: 118 }, p);

/** A name in `most` px, its letters no larger than `max` (on one line, on two). Where that's too little for two lines it's on one, if that has its letters larger; and
 *  its small "The" comes down beside it where standing over it would cost it a fifth of its size. */
function set(name: Pick<Named, "the" | "lines">, max: [number, number], most: number, p: Phone): Named {
  const larger = (the: string | null, lines: string[]) =>
    [lines, [lines.join(" ")]]
      .map((l) => ({ the, lines: l, max: Math.floor(Math.min(max[l.length - 1], Math.max(0, most - (the ? THE : 0)) / l.length / LINE)) }))
      .map((n) => ({ n, is: Math.min(n.max, ...n.lines.map((l) => across(l, p))) }))
      .reduce((a, b) => (b.is > a.is ? b : a));
  const over = larger(name.the, name.lines);
  if (!name.the) return over.n;
  const beside = larger(null, inTwo(`${name.the} ${name.lines.join(" ")}`, 11));
  return over.is < beside.is * 0.8 ? beside.n : over.n;
}
/** A show's, in `most` px; a season's from years ago is one line, whole ("Survivor 28"). */
export function nameOf(w: Pick<Watch, "old" | "full" | "name">, most: number, p: Phone): Named {
  const short = shortOf(p);
  if (w.old) return set({ the: null, lines: [w.full] }, short ? [52, 52] : [64, 64], most, p);
  const n = nameLines(w.name);
  return set(n, short ? [92, n.the ? 46 : 58] : [118, 84], most, p);
}
/** A sport's: a team's game is its name, both teams whole at any length (its own, while its game's on its way); a league's own, with room left under it for its games. */
export function sportNameOf(c: SportChannel, p: Phone): Named {
  const { most, clear } = shares(c, p);
  const short = shortOf(p);
  if (c.kind === "team" && c.match) return set({ the: null, lines: versusLines(c.match) }, short ? [52, 44] : [64, 64], most, p);
  // (Somebody's picks by their whole name, on one line: "Week 16 picks".)
  if (c.kind === "league" && c.title) return set({ the: null, lines: [c.title] }, [64, 64], Math.max(40, most - clear - bandsOf(short).least), p);
  return set({ the: null, lines: nameLines(c.name).lines }, short ? [92, 58] : [118, 84], c.kind === "league" && c.games.length ? Math.max(40, most - clear - bandsOf(short).least) : most, p);
}
export const named = (c: Chan, p: Phone) => (isShow(c) ? nameOf(c.w, shares(c, p).most, p) : sportNameOf(c, p));

// ---------- a sport's picture, under the button ----------

/** `door`: the button's middle; then what's under it, `from` where `to` where. */
export interface Under {
  short: boolean;
  door: number;
  from: number;
  to: number;
}
export function underDoor(c: SportChannel, p: Phone): Under {
  const { name, gap, clear, words } = shares(c, p);
  const door = name + tallOf(sportNameOf(c, p), p) + gap;
  return { short: shortOf(p), door: door + DOOR / 2, from: door + doorOf(c) + clear, to: words - clear };
}

/** Two teams' marks between the button and the number: how large (the tallest of them fills 0.79 of its square, and may come a little under either), and where their middle is.
 *  Null where that leaves them no size: they're small then, on the button's own line. */
export function marksIn({ from, to }: Under): { size: number; y: number } | null {
  const size = Math.min(226, Math.round((to - from + 42) / 0.79));
  return size < 132 ? null : { size, y: (from + to) / 2 };
}

/** The most the time between a band's two teams takes ("Since 8:15 PM"), with what's clear either side of it. */
const BUG = 128;
/** How large a team's name stands on its half of a band, where that's what says which it is: whole at any length ("Commanders", "Trail Blazers"), on any phone.
 *  `beside`: what stands on its line with it (its score, on a low band). */
export const bandName = (name: string, p: Phone, beside = 0) => Math.min(24, Math.floor(((wide(p) - BUG) / 2 - beside) / (name.length * 0.47)));

/** How many of a league's games its picture has, how low a band may be, and what they come to at the least. */
const bandsOf = (short: boolean) => (([n, h]) => ({ n, h, least: n * h + (n - 1) * 6 }))(short ? [2, 44] : [3, 58]);
/** A band each, as many as fit whole, and as tall as they can be (one alone, on the smallest phones, is what's left). */
export function bandsIn({ short, from, to }: Under): { n: number; h: number; top: (k: number) => number } {
  const { n: all, h: least } = bandsOf(short);
  const n = Math.max(1, Math.min(all, Math.floor((to - from + 6) / (least + 6))));
  const h = Math.max(32, Math.min(84, Math.floor((to - from - (n - 1) * 6) / n)));
  return { n, h, top: (k) => from + k * (h + 6) };
}
