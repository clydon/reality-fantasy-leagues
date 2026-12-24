// The number that surprises, or none (docs/design-round/hub-channels.md): three or more of something, and it's someone on my team who leads it
// alone, or a thing only one person has done and just now, or a lead of twice the next. Pure (tests/hub-number.test.js); kept and handed out by
// lib/server/season-number.ts.
import type { CastStats } from "@/lib/game/cast-stats";

/** A stat with one clear leader, at one mark: what a season's row keeps. */
export interface SeasonNumber {
  key: string;
  /** The stat ("Votes against"). */
  name: string;
  /** The leader's whole name, and what they go by. */
  who: string;
  goes: string;
  photo: string | null;
  n: number;
  /** Who's next, and how many; null where nobody else has one. */
  next: { goes: string; n: number } | null;
  /** It moved in the last episode or the one before. */
  lately: boolean;
}
/** The one shown. */
export interface HubNumber extends Omit<SeasonNumber, "who" | "next" | "lately"> {
  seasonId: string;
  why: string;
}

/** Small counts don't stop anyone, however rare. */
const LEAST = 3;
/** A lead of twice the next is one from here up. */
const LEAD = 5;

/** What many of it are called: a rulebook's "Each jury vote received" is one of them, and the number is never one ("9 Jury votes received"). */
export const ofMany = (name: string) =>
  name.replace(/^Each (.+?)( (?:received|against|cast|won|lost|found|played|earned|made|given|taken))?$/, (_, one: string, rest = "") => one[0].toUpperCase() + one.slice(1) + (/s$/i.test(one) ? "" : "s") + rest);

export function numbersIn(d: Pick<CastStats, "stats" | "cast" | "through">): SeasonNumber[] {
  return d.stats.flatMap((st): SeasonNumber[] => {
    // (Nine of "Zero votes at Tribal Council" is a riddle, not a number.)
    if (st.key === "points" || st.amount || /^(zero|no|not|never)\b/i.test(st.name)) return [];
    const [a, z] = d.cast
      .map((c) => ({ c, n: c.counts[st.key] ?? 0 }))
      .filter((x) => x.n > 0)
      .sort((x, y) => y.n - x.n);
    if (!a || a.n < LEAST || (z && z.n === a.n)) return [];
    const goes = (c: typeof a.c) => c.goesBy ?? c.first;
    return [{ key: st.key, name: ofMany(st.name), who: a.c.name, goes: goes(a.c), photo: a.c.photo, n: a.n, next: z ? { goes: goes(z.c), n: z.n } : null, lately: a.c.events.some((e) => e[0] >= d.through - 1 && e[1] === st.key) }];
  });
}

/** The one to show of every season's: mine first, then a first of its kind, then a lead nobody's near; the most of it where two are level. */
export function numberFor(seasons: { seasonId: string; numbers: SeasonNumber[]; /** Whole names on my team there. */ team: ReadonlySet<string> }[]): HubNumber | null {
  const all = seasons.flatMap(({ seasonId, numbers, team }) =>
    numbers.flatMap((x) => {
      const mine = team.has(x.who);
      const rank = mine ? 3 : !x.next && x.lately ? 2 : x.next && x.n >= LEAD && x.n >= 2 * x.next.n ? 1 : 0;
      const next = x.next ? `Next is ${x.next.goes} with ${x.next.n}` : "Nobody else has any";
      return rank ? [{ rank, x: { seasonId, key: x.key, name: x.name, goes: x.goes, photo: x.photo, n: x.n, why: mine ? `On your team. ${next}` : next } }] : [];
    })
  );
  return all.sort((a, b) => b.rank - a.rank || b.x.n - a.x.n)[0]?.x ?? null;
}
