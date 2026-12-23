// What a sideways swipe means, for the app's pagers (swipe-pager.tsx: pages in a window; swipe-pages.tsx: pages as long as the screen scrolls):
// when a thumb is going across, how the ends give, how long a slide takes; and for a long page, whether letting go turns it, where the new one
// stands as it comes in, and which are drawn and asked for before a thumb gets there. Pure (tests/episode-turns.test.js).

/** Which way a thumb is going, asked until it has gone far enough to say, then never again: across only when it's clearly not down. */
export function wayOf(dx: number, dy: number): "across" | "down" | null {
  if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) return "across";
  return Math.abs(dy) > 10 ? "down" : null;
}

/** Past the first or last page: it stretches a little, less the further it's pulled (never past 16% of the page). */
export const give = (x: number, width: number) => Math.sign(x) * width * 0.16 * (1 - Math.exp(-Math.abs(x) / (width * 0.5)));

/** How long the rest of the way takes: as fast as the flick that sent it, a touch slower from a standstill. `speed`: px a ms. */
export const slideMs = (left: number, width: number, speed: number) => Math.round(Math.max(220, Math.min(440, speed > 0.3 ? (left / speed) * 0.9 : 180 + (left / width) * 260)));

// ---------- a page as long as the screen scrolls ----------

/** How far ahead a flick is taken for: where the page was heading, as a phone's own photo roll reads it. */
const HEADING_MS = 400;
/** Letting go: on to the next page (1), the one before (-1), or back where it was (0). It goes where it was heading once that's past half way: far,
 *  or fast; one pulled back again at the last moment stays. `x`: how far it's been pulled, `speed`: px a ms, both the finger's way. */
export function turns(x: number, speed: number, width: number): 1 | 0 | -1 {
  const to = x + speed * HEADING_MS;
  if (Math.abs(x) < 12 || Math.sign(to) !== Math.sign(x) || Math.abs(to) < width / 2) return 0;
  return x < 0 ? 1 : -1;
}

/** A long page coming in beside the one you're on, and what the window (which is what scrolls) and the header over the pages do about it. */
export interface Coming {
  /** The header while it comes in.
   *  `stays`: it's on screen, so it stays there; its title changes with the page, and what has scrolled off it comes back on the way.
   *  `comes`: it has scrolled away, so it comes in with the new page, which starts at its top.
   *  `leaves`: the new page is further down than it (where it was left), so it leaves with the old one. */
  header: "stays" | "comes" | "leaves";
  /** Where the window is scrolled to once it's there. */
  land: number;
  /** How much further down than its place in the page the new one stands until then. */
  down: number;
}
/**
 * `at`: where the window is scrolled to. `over`, `overNew`: how tall the header is, and will be over the new page (a longer title takes two
 * lines). `title`: the furthest the window can go with the title still in view. `left`: where the new page was left, if it was just read.
 * `tall`: the new page. `foot`: the room under it. `view`: the window.
 */
export function comingIn({ at, over, overNew, title, left, tall, foot, view }: { at: number; over: number; overNew: number; title: number; left: number | null; tall: number; foot: number; view: number }): Coming {
  const most = Math.max(0, overNew + tall + foot - view);
  const down = (land: number) => at - land + overNew - over;
  if (left !== null && left >= overNew && most >= overNew) return { header: "leaves", land: Math.min(left, most), down: down(Math.min(left, most)) };
  if (at < over) return { header: "stays", land: Math.min(at, title, most), down: 0 };
  return { header: "comes", land: 0, down: down(0) };
}

// ---------- which pages are drawn beside the one on screen, and asked for ----------

export interface Beside {
  /** The one on screen, and the one it's on its way to. */
  n: number;
  to: number | null;
  /** The way you last went, a page at a time; 0 before you have, or after a jump. */
  way: -1 | 0 | 1;
  /** Those drawn besides it, and which are drawn to the foot, not only their first screen. */
  drawn: number[];
  whole: number[];
  /** One a thumb is on its way to that isn't drawn. */
  want: number | null;
}
export const opened = (n: number): Beside => ({ n, to: null, way: 0, drawn: [], whole: [n], want: null });
/** It's on screen now. The one it came from stays; what's further off goes (never more than three). One that wasn't drawn is drawn whole at once. */
export function movedTo(b: Beside, n: number): Beside {
  const step = n - b.n;
  const drawn = [b.n, ...b.drawn].filter((k) => Math.abs(k - n) === 1);
  const was = b.drawn.includes(n);
  // (Only where you went there yourself: how far you've got can move it too, and says nothing of which way you're going.)
  return { n, to: null, way: b.to === n && (step === 1 || step === -1) ? step : 0, drawn, whole: b.whole.filter((k) => k === n || drawn.includes(k)).concat(was ? [] : [n]), want: null };
}
/** It's on its way to `to`: when that's the next page, the far side is let go of, for the one after. */
export const heading = (b: Beside, to: number): Beside => ({ ...b, to, way: to > b.n ? 1 : -1, drawn: b.drawn.filter((k) => k === to), want: null });
export const drawnIn = (b: Beside, k: number, whole: boolean): Beside => ({ ...b, drawn: k === b.n || b.drawn.includes(k) ? b.drawn : [...b.drawn, k], whole: whole && !b.whole.includes(k) ? [...b.whole, k] : b.whole, want: b.want === k ? null : b.want });
/** A drawing called off: a finger came down before it was done. */
export const undrawn = (b: Beside, k: number, whole: boolean): Beside => ({ ...b, drawn: whole ? b.drawn : b.drawn.filter((x) => x !== k), whole: b.whole.filter((x) => x !== k) });

/** What to draw next, a piece at a time: the one a thumb is after, all of the one on screen, the next that way (its first screen, then all of
 *  it), then the one behind. While the page slides, only the first screen of the one after. `first`: the way to begin with; `ready`: it can be. */
export function nextUp(b: Beside, first: 1 | -1, ready: (k: number) => boolean): { k: number; whole: boolean } | null {
  const missing = (k: number) => !b.drawn.includes(k) && ready(k);
  if (b.to !== null) return missing(2 * b.to - b.n) ? { k: 2 * b.to - b.n, whole: false } : null;
  if (b.want !== null && missing(b.want)) return { k: b.want, whole: false };
  if (!b.whole.includes(b.n)) return { k: b.n, whole: true };
  const way = b.way || first;
  for (const k of [b.n + way, b.n - way]) {
    if (missing(k)) return { k, whole: false };
    if (b.drawn.includes(k) && !b.whole.includes(k)) return { k, whole: true };
  }
  return null;
}
/** Whose reads to ask for: the one a thumb is after; the next one that way, for a page just opened; once you've gone that way, the next two whenever
 *  fewer than two are in hand (asked together, two cost the server what one does). `needs`: it's there, it's seen, and it isn't in hand. */
export function toAsk(b: Beside, first: 1 | -1, needs: (k: number) => boolean): number[] {
  if (b.want !== null) return [b.want].filter(needs);
  const next = [1, 2, 3, 4].map((i) => (b.to ?? b.n) + i * (b.way || first));
  if (!b.way) return next.slice(0, 1).filter(needs);
  return next.slice(0, 2).some(needs) ? next.filter(needs).slice(0, 2) : [];
}
