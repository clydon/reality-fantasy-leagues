// The timeline ruler's chips and the next airing's day (progress.tsx Ruler), the pure halves: what the day under the next airing's
// chip says, and where each chip stands so none overlaps another (the code review of 2026-12-18: on a 30-episode season at 390 the
// ticks are about 12 px apart, and your chip, the card's and the next airing's stacked on each other).

const DAY = 86_400_000;
/** Midnight of an instant's own day, where the page is: calendar days, so a day of 23 or 25 hours is still one. */
const dayOf = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** The next airing's day under its chip: "Today"; its weekday ("Mon") within the coming six days, never today's; else its date
 *  ("Dec 23"), so next week's Wednesday seen on a Wednesday never reads as tonight. */
export function dayWord(t: number, now: number): string {
  const days = Math.round((dayOf(t) - dayOf(now)) / DAY);
  if (days === 0) return "Today";
  const d = new Date(t);
  return days >= 1 && days <= 6 ? d.toLocaleString("en-US", { weekday: "short" }) : d.toLocaleString("en-US", { month: "short", day: "numeric" });
}

/**
 * The episode whose place is kept beside yours before Tonight's card arrives: the one after yours, the card's in practice (the next to
 * watch or reveal), unless it's the next airing's (already a chip). So the card's chip stands side by side with yours and the next
 * airing's, its number kept, and nothing drawn moves when it comes (the user, 2026-12-18: "side-by-side chips are fine"; BACKLOG 529).
 */
export function keptRoom(yourEp: number | null, next: number | null, total: number): number | null {
  if (yourEp == null) return null;
  const n = yourEp + 1;
  return n <= total && n !== next ? n : null;
}

/** A chip's width at 11 px: its digits, its padding, never under its 19 px minimum. */
export const chipWidth = (n: number) => Math.max(19, String(n).length * 7 + 6);

export interface RulerChip {
  n: number;
  /** Its tick's centre, in px from the ruler's left. */
  x: number;
  w: number;
  /** Drawn before Tonight's card arrives (yours, the next airing's): it never moves for a chip that comes later (the round's R2). */
  early: boolean;
}

/**
 * Where each chip's centre stands, none overlapping another (`gap` px apart at least) and none past the ruler's ends. The early chips
 * are placed first, among themselves alone: touching ones spread as one run centred on their ticks, so where they stand never
 * depends on the card's. The card's chip then takes the nearest free place within one chip's width of its tick, else it carries no
 * number (`hidden`: its tick stays, the card names it). Width 0 (not measured yet): every chip on its tick.
 */
export function placeChips(chips: RulerChip[], width: number, gap = 3): { at: Map<number, number>; hidden: Set<number> } {
  const at = new Map<number, number>();
  const hidden = new Set<number>();
  if (!(width > 0)) {
    for (const c of chips) at.set(c.n, c.x);
    return { at, hidden };
  }
  // The early chips: runs of touching chips, each run's left edge where its chips move least, kept inside the ruler.
  type Run = { items: RulerChip[]; left: number; span: number };
  const runs: Run[] = [];
  const settle = (r: Run) => {
    let off = 0;
    let sum = 0;
    for (const c of r.items) {
      sum += c.x - (off + c.w / 2);
      off += c.w + gap;
    }
    r.span = off - gap;
    r.left = Math.min(Math.max(0, sum / r.items.length), Math.max(0, width - r.span));
  };
  for (const c of chips.filter((x) => x.early).sort((a, b) => a.x - b.x)) {
    const run: Run = { items: [c], left: 0, span: 0 };
    settle(run);
    runs.push(run);
    while (runs.length > 1 && runs[runs.length - 2].left + runs[runs.length - 2].span + gap > runs[runs.length - 1].left) {
      const last = runs.pop()!;
      const prev = runs[runs.length - 1];
      prev.items.push(...last.items);
      settle(prev);
    }
  }
  const taken: { left: number; right: number }[] = [];
  for (const r of runs) {
    let left = r.left;
    for (const c of r.items) {
      at.set(c.n, left + c.w / 2);
      taken.push({ left, right: left + c.w });
      left += c.w + gap;
    }
  }
  // The card's chip (and any other late one): the nearest free place, or no number.
  const free = (centre: number, w: number) => centre - w / 2 >= 0 && centre + w / 2 <= width && taken.every((t) => centre + w / 2 + gap <= t.left || centre - w / 2 - gap >= t.right);
  for (const c of chips.filter((x) => !x.early).sort((a, b) => a.x - b.x)) {
    const tries = [c.x, ...taken.flatMap((t) => [t.right + gap + c.w / 2, t.left - gap - c.w / 2])].filter((p) => Math.abs(p - c.x) <= c.w && free(p, c.w));
    if (!tries.length) {
      hidden.add(c.n);
      continue;
    }
    const best = tries.reduce((a, b) => (Math.abs(b - c.x) < Math.abs(a - c.x) ? b : a));
    at.set(c.n, best);
    taken.push({ left: best - c.w / 2, right: best + c.w / 2 });
  }
  return { at, hidden };
}
