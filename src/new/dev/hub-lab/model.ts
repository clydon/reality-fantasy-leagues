// The hub lab's model (local development only: docs/design-round/hub-i-shape.md): the home read, the couch and the lab's own read, as the
// people, shows and nights the three directions draw. Pure, and only what the viewer may see: a mark is someone's who shares it, a word
// or a GIF is on an episode you've seen, and what waits past your mark is a count.
import { dayDiff, hourOf } from "../../clock";
import type { Couch, CouchHub, Home, HomeShow, Move, PlayingGame, WatchingNow } from "../../data";
import { movesByDue, nextShow, showOfMove } from "../../hub/next-show";
import { plainName } from "../../couch/where";
import type { Bit, HubExtra, Sealed, StatPick } from "./read";

export interface ShowRef {
  seasonId: string;
  /** "Survivor", and with its season "Survivor 51". */
  name: string;
  full: string;
  art: string | null;
  aired: number;
  total: number;
  over: boolean;
  /** Your mark; null: not one of yours. */
  mine: number | null;
  next: { n: number; at: number | null; live: boolean } | null;
  week: HomeShow["week"];
  home: HomeShow | null;
}

export interface Person {
  id: string;
  name: string;
  you: boolean;
  hidden: boolean;
  /** How far they are on each show they share. */
  marks: Map<string, number>;
  last: { show: ShowRef; seen: number; at: number } | null;
  here: WatchingNow | null;
  /** What they said or sent lately that you may see, newest first. */
  bits: Bit[];
  sealed: Sealed[];
}

export interface LabModel {
  home: Home;
  couch: Couch;
  hub: CouchHub | undefined;
  extra: HubExtra;
  now: number;
  you: Person;
  /** Everyone else, the newest to move first. */
  friends: Person[];
  people: Person[];
  shows: ShowRef[];
  show: (id: string) => ShowRef | undefined;
  /** Your next thing, and the move on it. */
  up: ShowRef | null;
  moves: Move[];
  games: PlayingGame[];
  stats: StatPick[];
  /** An aired episode past your mark, the closest to caught up first. */
  behind: ShowRef[];
}

const refOf = (s: Home["shows"][number] | Home["couchShows"][number], mine: number | null, home: HomeShow | null): ShowRef => {
  const up = "upNext" in s ? (s as HomeShow).upNext : null;
  const name = plainName(s.show.name);
  const aired = (s as HomeShow).latestAired ?? 0;
  return {
    seasonId: s.seasonId,
    name,
    full: `${name}${s.seasonNumber ? ` ${s.seasonNumber}` : ""}`,
    art: s.show.backdropUrl || s.show.artUrl,
    aired,
    total: Math.max(s.episodeCount ?? 0, aired),
    over: s.status === "completed",
    mine,
    next: up ? { n: up.number, at: up.airAt ? Date.parse(up.airAt) : null, live: up.live } : null,
    week: (s as HomeShow).week ?? [],
    home,
  };
};

export function modelOf(home: Home, couch: Couch, hub: CouchHub | undefined, extra: HubExtra): LabModel {
  const now = Date.parse(extra.now);
  const mine = home.shows.filter((s) => s.show.kind !== "sport");
  const shows = [
    ...mine.map((s) => refOf(s, s.following ? s.seenThrough : null, s)),
    ...home.couchShows.filter((s) => s.show.kind !== "sport" && !mine.some((m) => m.seasonId === s.seasonId)).map((s) => refOf(s, null, null)),
  ];
  const show = (id: string) => shows.find((s) => s.seasonId === id);
  const hidden = new Set(extra.hidden);
  const people: Person[] = couch.members.map((m) => {
    const you = m.userId === home.user.id;
    const marks = new Map<string, number>();
    if (you) for (const s of shows) if (s.mine != null) marks.set(s.seasonId, s.mine);
    if (!you && !hidden.has(m.userId)) for (const [id, n] of Object.entries(m.at ?? {})) if (show(id)) marks.set(id, n);
    const l = extra.last[m.userId];
    const on = l ? show(l.seasonId) : undefined;
    return {
      id: m.userId,
      name: m.name,
      you,
      hidden: !you && hidden.has(m.userId),
      marks,
      last: l && on ? { show: on, seen: l.seen, at: Date.parse(l.at) } : null,
      here: hub?.watching.find((w) => w.userId === m.userId) ?? null,
      bits: extra.bits.filter((b) => b.userId === m.userId),
      sealed: extra.sealed.filter((x) => x.userId === m.userId),
    };
  });
  const moves = movesByDue(home.moves);
  const lead = nextShow(home, now);
  const up = (lead && show(lead.seasonId)) ?? null;
  const behind = shows.filter((s) => s.mine != null && s.mine < s.aired).sort((a, b) => a.aired - a.mine! - (b.aired - b.mine!) || (b.next?.at ?? 0) - (a.next?.at ?? 0));
  return {
    home,
    couch,
    hub,
    extra,
    now,
    you: people.find((p) => p.you)!,
    friends: people.filter((p) => !p.you).sort((a, b) => Number(!!b.here) - Number(!!a.here) || (b.last?.at ?? 0) - (a.last?.at ?? 0)),
    people,
    shows,
    show,
    up,
    moves,
    games: (hub?.games ?? []).filter((g) => !g.archived && show(g.seasonId)),
    stats: [...extra.stats].filter((s) => show(s.seasonId)).sort((a, b) => b.score * (show(b.seasonId)!.over ? 0.8 : 1) - a.score * (show(a.seasonId)!.over ? 0.8 : 1)),
    behind,
  };
}

/** A show's own move, if one's due. */
export const moveOn = (m: LabModel, seasonId: string) => m.moves.find((x) => showOfMove(m.home, x)?.seasonId === seasonId) ?? null;

/** How someone stands to you on a show: "1 ahead of you"; null where you don't watch it. */
export function relation(m: LabModel, p: Person, seasonId: string): string | null {
  const me = m.you.marks.get(seasonId);
  const them = p.marks.get(seasonId);
  if (me == null || them == null) return null;
  if (me === them) return "Level with you";
  return them > me ? `${them - me} ahead of you` : `${me - them} behind you`;
}

/** What waits for you at an episode, by whom. */
export const waitingAt = (m: LabModel, seasonId: string, episode?: number) => m.extra.sealed.filter((x) => x.seasonId === seasonId && (episode == null || x.episode === episode));

/** An episode you could both watch next, out already: the next one for the two of you is the same. */
export function together(m: LabModel, p: Person): { show: ShowRef; n: number } | null {
  for (const s of m.shows) {
    const me = m.you.marks.get(s.seasonId);
    if (me != null && p.marks.get(s.seasonId) === me && me < s.aired) return { show: s, n: me + 1 };
  }
  return null;
}

const LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** When something was: "An hour ago", "Last night", "Sunday", "Nov 4". */
export function ago(t: number, now: number): string {
  const min = Math.round((now - t) / 60_000);
  if (min < 2) return "Just now";
  if (min < 60) return `${min} minutes ago`;
  const d = dayDiff(t, now);
  if (d === 0) return min < 90 ? "An hour ago" : `${Math.round(min / 60)} hours ago`;
  if (d === -1) return new Date(t).getHours() >= 17 ? "Last night" : "Yesterday";
  if (d > -7) return LONG[new Date(t).getDay()];
  return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** When something will be: "in 40 minutes", "tonight at 8 PM", "tomorrow at 8 PM", "Thursday at 8 PM", "January 14". */
export function when(t: number, now: number): string {
  const min = Math.round((t - now) / 60_000);
  // By fives until it's close: a clock that says 39 is one you watch.
  if (min <= 90 && min > 0) return min >= 58 ? "in an hour" : `in ${min > 10 ? Math.round(min / 5) * 5 : min} minutes`;
  const d = dayDiff(t, now);
  if (d === 0) return `tonight at ${hourOf(t)}`;
  if (d === 1) return `tomorrow at ${hourOf(t)}`;
  if (d < 7) return `${LONG[new Date(t).getDay()]} at ${hourOf(t)}`;
  return new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

const COUNT = ["", "a", "two", "three", "four", "five", "six", "seven", "eight"];
/** When a season starts, in two lines, how far off and then the day: "Starts in three weeks", "Thursday, January 14 at 9 PM". Inside a
 *  week the day's name says it; past eight weeks nobody counts, so the date alone. */
export function startsIn(t: number, now: number): [string, string | null] {
  const d = dayDiff(t, now);
  if (d < 7) return [`Starts ${when(t, now)}`, null];
  const date = new Date(t);
  const w = Math.round(d / 7);
  if (w > 8) return [`Starts ${date.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`, null];
  return [`Starts in ${COUNT[w]} week${w > 1 ? "s" : ""}`, `${date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at ${hourOf(t)}`];
}

/** The episodes you have to watch on a show, by number: "Ep 5", "Ep 13 and 14", "Ep 5 to 9". */
export const toCatchUp = (s: ShowRef) => {
  const [a, z] = [s.mine! + 1, s.aired];
  return z === a ? `Ep ${a}` : z === a + 1 ? `Ep ${a} and ${z}` : `Ep ${a} to ${z}`;
};

export const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const list = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export const notes = (n: number) => `${n} ${n === 1 ? "note" : "notes"}`;
export const dayName = (t: number) => LONG[new Date(t).getDay()];
/** Days from tonight to a day. */
export const daysTo = (t: number, now: number) => dayDiff(t, now);
