// The shows offered before anybody types (docs/PLAN-show-library.md, slice 5): first run's "What do you watch?" and Add a show. On now, then
// what starts soon with the day it does, then what's just finished; everything else is found by typing. Only a season that's ready the moment
// it's added: its show's a game. tests/shelf.test.js.

export type Shelf = "now" | "soon" | "past";
export const SHELVES: { key: Shelf; title: string }[] = [
  { key: "now", title: "On now" },
  { key: "soon", title: "Starting soon" },
  { key: "past", title: "Just finished" },
];
/** How far ahead is soon, and how long after its last episode a season is only just over. */
export const SOON_DAYS = 100;
export const PAST_DAYS = 90;
const DAY = 86_400_000;

export function shelfOf(s: { status: "upcoming" | "airing" | "completed"; premiere: string | null; ended: string | null }, now: number): Shelf | null {
  if (s.status === "airing") return "now";
  if (s.status === "upcoming") return s.premiere && Date.parse(`${s.premiere}T12:00:00Z`) - now < SOON_DAYS * DAY ? "soon" : null;
  return s.ended && now - Date.parse(s.ended) < PAST_DAYS * DAY ? "past" : null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Starts Jan 8", or "Coming up" with no day yet. */
export const startsLine = (premiere: string | null) => (premiere ? `Starts ${MONTHS[Number(premiere.slice(5, 7)) - 1]} ${Number(premiere.slice(8, 10))}` : "Coming up");

/** A list as it stands on its shelves, each with what's on it, empty ones left out. */
export const onShelves = <T extends { shelf?: Shelf | null }>(list: T[]): { key: Shelf; title: string; shows: T[] }[] =>
  SHELVES.map((s) => ({ ...s, shows: list.filter((x) => x.shelf === s.key) })).filter((s) => s.shows.length);

/** The wall for somebody a friend has asked what they watch: what their couch watches first, whatever shelf it's on or none (it's what the friend is asking about),
 *  then the rest on theirs. */
export const wallOf = <T extends { seasonId: string; shelf?: Shelf | null }>(list: T[], ours: ReadonlySet<string> = new Set()): { key: Shelf | "ours"; title: string; shows: T[] }[] => {
  const couchs = list.filter((x) => ours.has(x.seasonId));
  return [...(couchs.length ? [{ key: "ours" as const, title: "What your couch watches", shows: couchs }] : []), ...onShelves(list.filter((x) => !ours.has(x.seasonId)))];
};

/** What the couch watches that I don't, for Add a show: shows alone. A team's season or one game is no show to anybody, and the couch's teams have a list
 *  of their own under these (five football fields called "Packers, 2026 season", 2026-12-24). */
export const couchsShows = <T extends { seasonId: string; show: { kind: string } }>(all: readonly T[], mine: { has: (id: string) => boolean }, watching: (id: string) => readonly unknown[]): T[] =>
  all.filter((h) => h.show.kind !== "sport" && !mine.has(h.seasonId) && watching(h.seasonId).length > 0);
