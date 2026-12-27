// What this phone hears of Reddit (docs/PLAN-guests.md, "Reddit, a play at a time"): whose fans, and how often. The room has the same comments for everybody, one a play at the most and one
// from each side on a big one, and beside them the fans' own stream (src/lib/server/lobby-reddit.ts picks them all); this is only what's shown of it here, so a change is on the page at once and
// nobody else's.
import type { Fan, Reddit } from "../../../rooms/src/protocol";

/** What enough of them have upvoted; one for every play; and everything they're saying, each at its own moment (the user, 2026-12-26: "I rather best ones, every play, all"). */
export type Often = "best" | "every" | "all";
export const OFTEN: readonly (readonly [Often, string])[] = [["best", "Best ones"], ["every", "Every play"], ["all", "All"]];
export interface Fans {
  /** Subreddits turned off by name: the same team's next week. */
  off: string[];
  /** Neither, whoever's playing: turned off altogether is off for the next game too. */
  none?: boolean;
  often: Often;
}
/** What the phone kept, whatever it is: `false` is the one switch there was till 2026-12-26, off. */
export function fansOf(kept: unknown): Fans {
  if (kept === false) return { off: [], none: true, often: "best" };
  const x = (kept && typeof kept === "object" ? kept : {}) as Partial<Fans>;
  return { off: Array.isArray(x.off) ? x.off.filter((s) => typeof s === "string") : [], ...(x.none === true && { none: true }), often: OFTEN.some(([id]) => id === x.often) ? x.often! : "best" };
}
export const hearsSub = (f: Fans, sub: string) => !f.none && !f.off.includes(sub);
/** One of this game's two turned on or off. */
export function turn(f: Fans, subs: readonly string[], sub: string, on: boolean): Fans {
  const ons = subs.filter((s) => (s === sub ? on : hearsSub(f, s)));
  return { off: [...f.off.filter((s) => !subs.includes(s)), ...subs.filter((s) => !ons.includes(s))], ...(!ons.length && { none: true }), often: f.often };
}
/** What a private room's told this phone would show: it's asked for there, since nobody's woken for what nobody wants. `subs`: this game's two, once they're known. */
export const wantOf = (f: Fans, subs: readonly string[]): Fan => (f.none || (subs.length > 0 && !subs.some((s) => hearsSub(f, s))) ? 0 : f.often === "all" ? 3 : f.often === "every" ? 2 : 1);
/** Whether this one's shown under its play. A room that doesn't say which were liked is taken to mean they were. */
export const hears = (f: Fans, x: Reddit) => hearsSub(f, x.sub) && (f.often !== "best" || !x.unliked);
/** Whether this phone's on the fans' own stream. */
export const onAll = (f: Fans | null): f is Fans => !!f && f.often === "all" && !f.none;
export const keyOf = (x: Reddit) => `${x.sub}/${x.at}/${x.text}`;

/** Our server looks every half minute and this is a little more, so they come one at a time and never seven at once. A television that's further behind than this has them right on time. */
export const DRIP_MS = 44_000;
/** Somebody here has said something: what the fans say in the time after it goes over it, not under. */
export const HOLD_MS = 30_000;
/** Of a run of them with nobody and nothing between, this many of the newest are up. The rest are a line, a tap away: a run's as tall as it'll get after a few. */
export const RUN = 3;
export type Woven = { k: "fan"; key: string; t: number; c: Reddit } | { k: "fans"; key: string; t: number; n: number };
/** Where the stream goes among everything else, which is in its order already: at its own moment, over whatever somebody here had only just said, and a long run of it folded. `keep`: one
 *  that doesn't fold (it's a big play's). `open`: the runs somebody's opened. */
export function woven<T extends { t: number; key: string; k: string }>(items: readonly T[], fans: readonly { t: number; c: Reddit }[], o: { keep: (c: Reddit) => boolean; open: ReadonlySet<string> }): (T | Woven)[] {
  const all: { t: number; line: boolean; x: T | null; c: Reddit | null }[] = items.map((x) => ({ t: x.t, line: x.k === "line", x, c: null }));
  for (const f of fans) {
    let at = all.length;
    while (at > 0 && all[at - 1].t > f.t) at--;
    while (at > 0 && all[at - 1].line && f.t - all[at - 1].t < HOLD_MS) at--;
    all.splice(at, 0, { t: f.t, line: false, x: null, c: f.c });
  }
  const out: (T | Woven)[] = [];
  for (let i = 0; i < all.length; ) {
    if (all[i].x) {
      out.push(all[i++].x!);
      continue;
    }
    const run: { t: number; c: Reddit }[] = [];
    for (; all[i]?.c; i++) run.push({ t: all[i].t, c: all[i].c! });
    // By what it comes after: that stays as the run grows, and as the oldest of it goes.
    const key = `r${out.at(-1)?.key ?? ""}`;
    const some = run.filter((x, n) => n >= run.length - RUN || o.keep(x.c));
    // One by itself is up: the line that said so would be as tall.
    const up = o.open.has(key) || run.length - some.length < 2 ? run : some;
    if (up.length < run.length) out.push({ k: "fans", key, t: run[0].t, n: run.length - up.length });
    out.push(...up.map((x): Woven => ({ k: "fan", key: `f${keyOf(x.c)}`, t: x.t, c: x.c })));
  }
  return out;
}
