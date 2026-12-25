// A season that hasn't started (docs/design-round/coming-season.md): whether one still hasn't, how long until it does, and what's left to be ready
// for its first night. Pure: src/new/show/tonight/coming.tsx draws it. tests/coming.test.js.

import { dayOnly } from "./day-only";

const DAY = 86_400_000;
const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const time = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "");
const dayOf = (t: number) => new Date(t).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

export interface Start {
  /** When its first episode airs, or all of it drops (ms); null: not known to the hour. */
  at: number | null;
  /** Its first day ("2027-01-08"), known before the hour is. */
  premiere: string | null;
}
/** The day it starts, as the reader's own calendar has it (a day alone has no zone). */
const startDay = (s: Start): number | null => (s.at != null ? midnight(s.at) : s.premiere ? new Date(`${s.premiere}T00:00:00`).getTime() : null);

/** Nothing of it is out: it's announced, or dated, and its first episode is still to come. */
export function hasNotStarted(s: Start & { status: string | null; latestAired: number; live: boolean }, now: number): boolean {
  if (s.status === "completed" || s.latestAired > 0 || s.live) return false;
  if (s.at != null) return s.at > now;
  return s.status === "upcoming";
}

/** How long until it starts, the biggest thing on its page, and the day under it: "In 16 days" / "Fri, Jan 8, 8 PM on MTV". */
export function startWords(start: Start & { network: string | null; drops?: number | null }, now: number): { big: string; line: string } {
  // (Its hour isn't known to anybody: said by its day.)
  const s = start.at != null && dayOnly(start.at) ? { ...start, at: null, premiere: new Date(start.at).toISOString().slice(0, 10) } : start;
  const day = startDay(s);
  const on = s.network ? ` on ${s.network}` : "";
  if (day == null) return { big: "Coming", line: `No date yet${on}` };
  const days = Math.round((day - midnight(now)) / DAY);
  const all = s.drops ? `All ${s.drops} at once, ` : "";
  if (days <= 0) {
    const evening = s.at != null && new Date(s.at).getHours() >= 17;
    const mins = s.at != null ? Math.max(1, Math.ceil((s.at - now) / 60_000)) : null;
    const left = mins == null ? "" : mins >= 60 ? ` · in ${Math.floor(mins / 60)} hr${mins % 60 ? ` ${mins % 60} min` : ""}` : ` · in ${mins} min`;
    return { big: evening ? "Tonight" : "Today", line: s.at != null ? `${all}${time(s.at)}${on}${left}` : `${dayOf(day)}${on}` };
  }
  return { big: days === 1 ? "Tomorrow" : `In ${days} days`, line: `${all}${dayOf(day)}${s.at != null ? `, ${time(s.at)}` : ""}${on}` };
}

/** "Sam", "Sam and Dana", "Sam, Dana and 2 more". */
export const namesIn = (xs: string[]): string => (xs.length <= 2 ? xs.join(" and ") : xs.length === 3 ? `${xs[0]}, ${xs[1]} and ${xs[2]}` : `${xs[0]}, ${xs[1]} and ${xs.length - 2} more`);

export type ReadyDo = "add" | "couch" | "pick" | "join" | "games" | "due";
export interface ReadyRow {
  key: "add" | "couch" | "game" | "due" | "watch";
  done: boolean;
  title: string;
  line: string;
  /** What a tap on it does; none: nothing to open. */
  does: ReadyDo | null;
}
export interface ReadyIn {
  /** It's on your shows. */
  added: boolean;
  /** Alone: no couch to gather. */
  solo: boolean;
  /** Who else on the couch has added it, by first name. */
  others: string[];
  /** Your games on it, each with where it stands. */
  games: { name: string; line: string }[];
  /** A game of the couch's you could join. */
  open: string | null;
  /** What a game of yours is waiting on you for. */
  due: { title: string; line: string; label: string } | null;
  /** You said you're just watching. */
  watching: boolean;
}

/**
 * Ready for the first night: the couch, a game, what can be done already, each said once with whether it's done; and the one thing next, the page's
 * only yellow (null: nothing's left). `quiet`: the way to say you're just watching, or that you'd like to play after all. The couch is never what's
 * next: that's up to other people.
 */
export function readyOf(i: ReadyIn): { rows: ReadyRow[]; next: { does: ReadyDo; label: string } | null; quiet: "watch" | "play" | null } {
  const rows: ReadyRow[] = [];
  const playing = i.games.length > 0;
  if (!i.added && !playing) rows.push({ key: "add", done: false, title: "Your shows", line: "Not added yet", does: "add" });
  if (!i.solo) rows.push({ key: "couch", done: i.others.length > 0, title: "The couch", line: i.others.length ? (i.added || playing ? namesIn(["You", ...i.others]) : namesIn(i.others)) : "Nobody else has added it yet", does: "couch" });
  if (!i.added && !playing) return { rows, next: { does: "add", label: "Add to my shows" }, quiet: null };
  if (!playing && i.watching) {
    rows.push({ key: "watch", done: true, title: "Just watching", line: i.open ? `${i.open} is on if you change your mind` : "Nothing to do till it starts", does: null });
    return { rows, next: null, quiet: "play" };
  }
  if (playing) rows.push({ key: "game", done: true, title: i.games.length === 1 ? i.games[0].name : `${i.games.length} games`, line: i.games.length === 1 ? i.games[0].line : namesIn(i.games.map((g) => g.name)), does: "games" });
  else rows.push({ key: "game", done: false, title: "A game", line: i.open ? `${i.open} is on: you're not in it` : "None yet", does: i.open ? "join" : "pick" });
  if (i.due) rows.push({ key: "due", done: false, title: i.due.title, line: i.due.line, does: "due" });
  const next = i.due ? { does: "due" as const, label: i.due.label } : playing ? null : i.open ? { does: "join" as const, label: `Join ${i.open}` } : { does: "pick" as const, label: "Pick a game" };
  return { rows, next, quiet: playing ? null : "watch" };
}
