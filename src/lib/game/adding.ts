// Add to my shows, what it works out before it's drawn (docs/design-round: the redrawn sheet, 2026-12-25): which picture heads it, what's said over the
// name and on the yellow, and how much of the season is numbers to tap. Checked by tests/adding.test.js; nothing here reads the network or the page.

import { epName } from "./show-words";
import { seasonWord } from "./season-name.js";
import { longOver, type SeasonChoice } from "./listing";

// ---------- the picture ----------

/** The head's picture. `small`: the same one, light, to stand there while the whole one comes. `from`: whose it is, which says how it's cropped. */
export interface Wide {
  src: string;
  small?: string;
  from: "ours" | "still" | "listing" | "poster";
}

const TMDB_SIZE = /^(https:\/\/image\.tmdb\.org\/.*)\/w\d+\//;
const atTmdb = (src: string, w: number) => src.replace(TMDB_SIZE, `$1/w${w}/`);
/** TVmaze's small picture's own upload, the only other size it keeps. */
const whole = (src: string) => src.replace(/(static\.tvmaze\.com\/uploads\/images)\/medium_\w+\//, "$1/original_untouched/");

/**
 * The picture Home shows for it, when we have it; else the first episode's still, before the listing's own wide picture, which often has the show's
 * lettering on it; else its poster, cut wide. Only ever the first episode's: a later one's can give something away. None: its colour alone.
 */
export function wideOf(p: { ours?: string | null; still?: { medium?: string | null; original?: string | null } | null; listing?: string | null; poster?: string | null }): Wide | null {
  // (Its framing rides on the address after a #: art-frame.ts.)
  if (p.ours) return { src: p.ours, ...(TMDB_SIZE.test(p.ours) ? { small: atTmdb(p.ours, 300) } : {}), from: "ours" };
  const still = p.still?.original ?? p.still?.medium;
  if (still) return { src: still, ...(p.still?.medium && p.still.medium !== still ? { small: p.still.medium } : {}), from: "still" };
  if (p.listing) return { src: p.listing, from: "listing" };
  if (p.poster) {
    const src = whole(atTmdb(p.poster, 780));
    return { src, ...(src !== p.poster ? { small: p.poster } : {}), from: "poster" };
  }
  return null;
}

/**
 * The picture for a tile, a band or a row that's wider than a poster (Play live's tiles, a game's, a show over its games): the same choice, at a tile's size. A poster cut
 * that wide loses the top or the foot of it, and the show's name with it ("BELOW DECK", its top half gone); its own wide picture has no lettering, and the tile says the
 * name in words. With none, its poster as it is, framed as the desk has it.
 */
export function tileArt(s: { wide?: string | null; poster?: string | null }): string | null {
  const w = wideOf({ ours: s.wide, poster: s.poster });
  return !w || w.from === "poster" ? (s.poster ?? null) : atTmdb(w.src, 780);
}

// ---------- the words ----------

const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY = 86_400_000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** How many days from today, by the phone's own calendar. */
const daysTo = (at: Date, now: Date) => Math.round((midnight(at) - midnight(now)) / DAY);
/** A day with no time on it ("2027-01-07") is that day wherever the phone is. */
const dateOf = (day: string) => {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** "Starts January 7", "Starts tomorrow"; "Coming up" with no day yet. */
export function startsWords(premiere: string | null, now = new Date()): string {
  if (!premiere) return "Coming up";
  const at = dateOf(premiere);
  const days = daysTo(at, now);
  if (days === 0) return "Starts today";
  if (days === 1) return "Starts tomorrow";
  return `Starts ${LONG[at.getMonth()]} ${at.getDate()}${days > 300 ? `, ${at.getFullYear()}` : ""}`;
}

/** The day of what's next: "today", "tomorrow", "Wednesday" this week, then "Jan 3". */
export function dayWords(iso: string, now = new Date()): string {
  const at = new Date(iso);
  const days = daysTo(at, now);
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 7) return at.toLocaleDateString("en-US", { weekday: "long" });
  return `${LONG[at.getMonth()].slice(0, 3)} ${at.getDate()}`;
}

export interface AddingSeason {
  /** How many are out; null: a finished season whose length isn't known. */
  aired: number | null;
  /** How many it has, when that's known. */
  total?: number | null;
  status: string;
  premiere: string | null;
  next?: { number: number; airAt: string | null } | null;
  /** When the latest one came out. */
  lastAt?: string | null;
}

/** Nothing more to come: finished, or its last one's out (a finale's season stays "on now" for a day and a half: listing.ts). */
export const allOut = (s: AddingSeason) => s.status === "completed" || (!!s.total && !!s.aired && s.aired >= s.total);

/** The small line over its name. */
export function kickerOf(s: AddingSeason, mine: boolean, now = new Date()): string {
  if (mine) return "On your list";
  if (s.aired === 0) return s.status === "completed" ? "Finished" : startsWords(s.premiere, now);
  if (s.lastAt && daysTo(new Date(s.lastAt), now) === 0) return "New today";
  if (s.status !== "completed") return "On now";
  const year = longOver({ status: s.status, lastAt: s.lastAt, premiere: s.premiere }, now);
  return year ? `Finished in ${year}` : "Finished";
}

/** What the yellow says is next, once it's added at `seen`. `word`: what the show calls one ("Game"). */
export function nextWords(s: AddingSeason, seen: number, word = "Episode", now = new Date()): string {
  if (s.aired === 0) return s.status === "completed" ? "" : startsWords(s.premiere, now);
  if (s.aired == null) return seen > 0 ? "Nothing left to watch" : `Next: ${epName({ episode: word }, 1)}`;
  // (One night, and it's been: there's nothing to say of which.)
  if (s.aired === 1 && seen === 0 && s.status === "completed") return "";
  if (seen < s.aired) return `Next: ${epName({ episode: word }, seen + 1)}`;
  if (allOut(s)) return "Nothing left to watch";
  return s.next?.airAt ? `Next: ${dayWords(s.next.airAt, now)}` : `Next: ${epName({ episode: word }, s.aired + 1)}`;
}

/** Which season, on the pill: short, where the picker says the rest. */
export const pillOf = (c: Pick<SeasonChoice, "number" | "called">) => seasonWord({ seasonNumber: c.number, seasonCalled: c.called }) || `Season ${c.number}`;

// ---------- the season, a number an episode ----------

/** A row, and how many of them before the season scrolls in its own place. */
export const ACROSS = 7;
export const ROWS = 4;
/** A season this short shows the ones to come too. */
const SHOWS_ALL = 21;

/**
 * The numbers to tap. Null where the two answers are enough: one out, none out, or nobody knows how many there are. `last`: the last number drawn;
 * `toCome`: how many more there'll be, said rather than drawn; `scrolls`: too many to stand still. (`least`: fewer out than this and there's nothing to ask;
 * `rows`: how many stand still.)
 */
export function numbersOf(aired: number | null, total?: number | null, { least = 2, rows = ROWS } = {}): { last: number; toCome: number; scrolls: boolean } | null {
  if (aired == null || aired < least) return null;
  const all = Math.max(total ?? 0, aired);
  const last = all <= SHOWS_ALL ? all : aired;
  return { last, toCome: all - last, scrolls: last > ACROSS * rows };
}

/** The rows worth drawing of a long season scrolled to `top`: what's in sight and a little either side. A short one is drawn whole. */
export function rowsIn(last: number, top: number, row: number, height: number, whole = 12): [number, number] {
  const rows = Math.ceil(last / ACROSS);
  if (rows <= whole) return [0, rows];
  const from = Math.max(0, Math.min(rows - 1, Math.floor(top / row)) - 3);
  return [from, Math.min(rows, Math.ceil((top + height) / row) + 3)];
}

/** Who stands on each number: the last one they've seen, never past the latest out. Nobody stands on a season they haven't begun. */
export function standing<P extends { seen: number }>(people: readonly P[], aired: number): Map<number, P[]> {
  const at = new Map<number, P[]>();
  for (const p of people) {
    const n = Math.min(p.seen, aired);
    if (n > 0) at.set(n, [...(at.get(n) ?? []), p]);
  }
  return at;
}
