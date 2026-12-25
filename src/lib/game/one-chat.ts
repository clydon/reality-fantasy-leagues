// The one Chat's order (docs/PLAN-talk.md slice 4; the shape: docs/design-round/talk/shape.md): what was said on an episode is one night, standing
// where the last of it was said; a night that waits for you stands where its episode aired and never moves; everything else is a line at its
// own time. Oldest first, as a chat reads. Pure (tests/one-chat.test.js): server/one-chat.ts has asked lib/game/said.ts about every line already.

/** Something with a place in the stream. */
export interface Placed {
  /** Its own, and the same each time it's read: two at one moment stand in this order. */
  key: string;
  /** When, in UTC to the microsecond, as text that sorts ("2026-12-10T03:21:09.123456Z"). */
  at: string;
}

/** What a read sends, and one step back adds. */
export const CHAT_PAGE = 60;
/** The most one read sends, however far back somebody has read. */
export const CHAT_MOST = 1000;

const before = (a: Placed, b: Placed) => (a.at === b.at ? (a.key < b.key ? -1 : a.key > b.key ? 1 : 0) : a.at < b.at ? -1 : 1);

/** A place in the stream as a phone hands it back; null for anything else. */
export function placeFrom(cursor: string | null | undefined): Placed | null {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z)\|([\w:.\/-]{1,120})$/.exec(cursor ?? "");
  return m ? { at: m[1], key: m[2] } : null;
}
export const cursorOf = (p: Placed) => `${p.at}|${p.key}`;

/** A moment as `Placed.at` writes it. */
export const placedAt = (at: string | number | Date) => new Date(at).toISOString().replace(/(\.\d{3})Z$/, "$1000Z");

/**
 * The newest of it, oldest first; or, once somebody has read back, everything from that place on (`from`), so what they've read never slides
 * away under them. `back`: the place to read from for a page more; null when that's all there is.
 */
export function newestOf<T extends Placed>(all: T[], from: Placed | null = null): { items: T[]; back: string | null } {
  const items = [...all].sort(before);
  const start = Math.max(from ? items.findIndex((x) => before(x, from) >= 0) : items.length - CHAT_PAGE, items.length - CHAT_MOST, 0);
  // Nothing from there on any more (it's gone, or waits now): the newest, as if they hadn't.
  const first = from && !items.some((x) => before(x, from) >= 0) ? Math.max(0, items.length - CHAT_PAGE) : start;
  return { items: items.slice(first), back: first > 0 ? cursorOf(items[Math.max(0, first - CHAT_PAGE)]) : null };
}

/** The nights that stand open, by key: the last two; the ones before them are a row each. */
export const standOpen = (items: { key: string; kind: string }[], n = 2): Set<string> =>
  new Set(items.filter((x) => x.kind === "night" || x.kind === "game").slice(-n).map((x) => x.key));

/** How long after somebody's last line their next still reads as one with it. */
const RUN_MS = 10 * 60_000;
export interface Spoken {
  userId: string | null;
  at: string;
  /** The show it's about, where it says. */
  season: string | null;
}
/** Whether two lines, one after the other, are one person still talking. */
export const sameRun = (a: Spoken | null | undefined, b: Spoken | null | undefined): boolean =>
  !!a && !!b && a.userId !== null && a.userId === b.userId && a.season === b.season && Math.abs(Date.parse(b.at) - Date.parse(a.at)) < RUN_MS;

/** Who was in a night's talk: "Riley and you", "Riley, Casey and 4 others", "just you", and "The whole couch" where all of a few of you were. `names`: the
 *  others', in the order they first spoke. */
export function whoWasIn(names: string[], you: boolean, couch: number): string {
  if (couch > 3 && names.length + Number(you) >= couch) return "The whole couch";
  if (you && !names.length) return "just you";
  const shown = names.length > 3 ? names.slice(0, 2) : names;
  const rest = names.length - shown.length;
  const all = [...shown, ...(rest ? [`${rest} others`] : []), ...(you ? ["you"] : [])];
  return all.length < 2 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
}

/** A show somebody on the couch could still be behind on. */
export interface BoxShow {
  seasonId: string;
  /** The last episode out, and when that was (ms). */
  out: number;
  airedAt: number;
  /** How far each of the others who follow it is, of those who share that. */
  others: { id: string; seen: number }[];
}
/** What the couch's box holds a line to, and who it asks about: the last of your shows to air where somebody's still behind, or, with nobody
 *  behind, the last to air (nobody named, nothing asked). Somebody who hides where they are is never a reason to ask, nor which show it is: the
 *  line's held for them all the same. Null when nothing you follow has aired. */
export function boxFor(shows: BoxShow[]): { seasonId: string; episode: number; behind: string[] } | null {
  const out = shows
    .filter((s) => s.out > 0)
    .map((s) => ({ s, behind: s.others.filter((o) => o.seen < s.out).map((o) => o.id) }))
    .sort((a, b) => Number(b.behind.length > 0) - Number(a.behind.length > 0) || b.s.airedAt - a.s.airedAt || (a.s.seasonId < b.s.seasonId ? -1 : 1));
  return out.length ? { seasonId: out[0].s.seasonId, episode: out[0].s.out, behind: out[0].behind } : null;
}
