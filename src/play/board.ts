// What there is to play, from ESPN's scoreboard (docs/PLAN-guests.md, slice 1): the games on now, the ones after them, and the finished ones
// worth playing back. Never a score, nor a word that hints at one: someone who recorded tonight's game lands on this page too, so what's
// read of the scores stays in here (`playedBack`) and never leaves with a card. Pure.

import type { GameOn } from "../../rooms/src/protocol";
import { LEAGUE } from "./sports";

export interface Card {
  event: string;
  mode: "live" | "back" | "next";
  /** Away first. */
  teams: { name: string; color: string | null; alt?: string | null; /** ESPN's for it, by which somebody's own picture of it is found, and its letters: for this phone, never a room (`gameOf`). */ id?: string; abbr?: string | null }[];
  starts: number;
  /** "3rd quarter on CBS", "Monday’s game", "Today, 1 PM". */
  when: string;
  /** On, with nothing left to ask in it (the last minutes, overtime): not one to play alone, and the best there is to watch with everybody. */
  late?: true;
}

/** What a room's told of it: the names and the colours, and nothing else a card has. */
export const gameOf = (c: Card): GameOn => ({ event: c.event, league: LEAGUE, mode: c.mode === "back" ? "back" : "live", starts: c.starts, teams: c.teams.map((t) => [t.name, (t.color ?? "").replace("#", "")]) });

type Side = { homeAway?: string; score?: string; linescores?: { value?: number }[]; team?: { id?: string | number; name?: string; shortDisplayName?: string; abbreviation?: string; color?: string; alternateColor?: string } };
type Event = { id?: string | number; date?: string; competitions?: { status?: { period?: number; clock?: number; type?: { name?: string; state?: string; completed?: boolean } }; competitors?: Side[]; broadcasts?: { names?: string[] }[] }[] };
type Week = { value?: string; startDate?: string; endDate?: string };
export type Board = { events?: Event[]; leagues?: { season?: { year?: number }; calendar?: { value?: string; entries?: Week[] }[] }[]; season?: { type?: number; year?: number }; week?: { number?: number } };

/** Channels nearly everyone has, first: what leads when several are on. */
const CHANNELS = ["CBS", "NBC", "FOX", "ABC", "ESPN", "Prime Video", "Netflix"].map((c) => c.toLowerCase());
const rank = (c: string | null) => (CHANNELS.indexOf((c ?? "").toLowerCase()) + 1 || CHANNELS.length + 1);
const QUARTER = ["1st quarter", "2nd quarter", "3rd quarter", "4th quarter"];
const DAY = 86_400_000;
const EAST = "America/New_York";
/** Under this many seconds left there's nothing to ask any more (call-prompt.ts: none in the last two and a half minutes). */
const LAST_S = 180;

const comp = (e: Event) => e.competitions?.[0];
const statusOf = (e: Event) => comp(e)?.status;
const inState = (e: Event, s: string) => statusOf(e)?.type?.state === s;
const calledOff = (e: Event) => /DELAY|SUSPEND|POSTPON|CANCEL/.test(statusOf(e)?.type?.name ?? "");
const two = (e: Event) => ["away", "home"].map((k) => comp(e)?.competitors?.find((c) => c.homeAway === k));
const teamsOf = (e: Event) => two(e).map((c) => ({ name: c?.team?.name ?? c?.team?.shortDisplayName ?? "", color: c?.team?.color ?? null, alt: c?.team?.alternateColor ?? null, ...(c?.team?.id != null && { id: String(c.team.id), abbr: c.team.abbreviation ?? null }) }));
const channel = (e: Event) => comp(e)?.broadcasts?.flatMap((b) => b.names ?? [])[0] ?? null;
const startsAt = (e: Event) => Date.parse(e.date ?? "");
const card = (e: Event, mode: Card["mode"], when: string): Card => ({ event: String(e.id), mode, teams: teamsOf(e), starts: startsAt(e), when });
/** The league's all-star night isn't a game between two teams. */
const readable = (e: Event) => !!e.id && teamsOf(e).every((t) => t.name && !/^[AN]FC$/.test(t.name)) && Number.isFinite(startsAt(e));
const say = (ms: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", o).format(ms);

/** "Monday’s game", by the day it was on in the East; past a week, "Dec 13’s game". Short enough for one line of a small card. */
export const gameDay = (starts: number, now: number) =>
  `${say(starts, { timeZone: EAST, ...(now - starts < 6 * DAY ? { weekday: "long" } : { month: "short", day: "numeric" }) })}’s game`;

/** "8:15 PM", "1 PM", on this phone's clock. */
export const hourOf = (ms: number) => say(ms, { hour: "numeric", minute: "2-digit" }).replace(":00", "");
/** When one's on, on this phone's clock: "Today, 1 PM", "Thursday, 8:15 PM". */
export function startWords(starts: number, now: number): string {
  const date = (ms: number) => say(ms, { dateStyle: "short" });
  const when = date(starts) === date(now) ? "Today" : date(starts) === date(now + DAY) ? "Tomorrow" : starts - now < 6 * DAY ? say(starts, { weekday: "long" }) : say(starts, { month: "short", day: "numeric" });
  return `${when}, ${hourOf(starts)}`;
}

/**
 * The games on now, the easiest to be watching first. One with nothing left to ask is `late`: whoever's offering a game to play alone leaves it out, and a room
 * doesn't. (Left out of here altogether, Ravens at Bengals, level at 30 with a minute to go, was "over" to whoever came for its public room: the user, 2026-12-31.)
 */
export function onNow(b: Board): Card[] {
  const asks = (e: Event) => (statusOf(e)?.period ?? 1) < 4 || (statusOf(e)?.period === 4 && (statusOf(e)?.clock ?? 900) >= LAST_S);
  const late = (e: Event) => Number((statusOf(e)?.period ?? 1) >= 4);
  // (Overtime has no name here: that it's gone there is for whoever's watching it to find out.)
  const where = (e: Event) => (statusOf(e)?.type?.name === "STATUS_HALFTIME" ? "Halftime" : (QUARTER[Math.max(1, statusOf(e)?.period ?? 1) - 1] ?? null));
  const when = (e: Event) => ((w, c) => (w && c ? `${w} on ${c}` : (w ?? (c ? `On ${c}` : "On now"))))(where(e), channel(e));
  return (b.events ?? [])
    .filter((e) => readable(e) && inState(e, "in") && !calledOff(e))
    .sort((x, y) => late(x) - late(y) || rank(channel(x)) - rank(channel(y)) || startsAt(y) - startsAt(x) || String(x.id).localeCompare(String(y.id)))
    .map((e) => ({ ...card(e, "live", when(e)), ...(!asks(e) && { late: true as const }) }));
}

/** Those of them there's still something to play in. */
export const playable = (live: Card[]): Card[] => live.filter((c) => !c.late);

/** The next ones to start, soonest first. */
export const nextOn = (b: Board, now: number): Card[] =>
  (b.events ?? [])
    .filter((e) => readable(e) && inState(e, "pre") && startsAt(e) > now - 30 * 60_000 && !calledOff(e))
    .sort((x, y) => startsAt(x) - startsAt(y))
    .map((e) => card(e, "next", startWords(startsAt(e), now)));

/** The one that's about to start: with nothing on yet, it's what somebody's come for. Ten minutes before Texans at Eagles the door led with Monday's
 *  game, and tonight's was a line that couldn't be tapped (2026-12-24). */
export const soonOf = (next: Card[], now: number): Card | null => next.find((c) => c.starts - now < 30 * 60_000) ?? null;

/** Today's games, those on now and those still to come, the nearest first: what there's a public lobby for. `held`: the one that's under a thumb stays there. */
export function tonightOf(list: { live: Card[]; next: Card[] }, held: string | null, now = Date.now()): Card[] {
  const all = [...list.live, ...list.next.filter((c) => c.starts - now < 14 * 3_600_000)];
  const first = all.find((c) => c.event === held);
  return first ? [first, ...all.filter((c) => c !== first)] : all;
}

/**
 * The finished games worth playing back, newest first: decided by one score, and never more than two scores apart going into the 4th
 * quarter. With none like that, the closest of them.
 */
export function playedBack(b: Board, now: number): Card[] {
  const three = (c: Side | undefined) => (c?.linescores ?? []).slice(0, 3).reduce((n, x) => n + (x.value ?? 0), 0);
  const over = (b.events ?? [])
    .filter((e) => readable(e) && inState(e, "post") && statusOf(e)?.type?.completed === true && startsAt(e) < now)
    .map((e) => (([a, h]) => ({ e, by: Math.abs(Number(a?.score) - Number(h?.score)), then: Math.abs(three(a) - three(h)) }))(two(e)))
    .filter((x) => Number.isFinite(x.by))
    .sort((x, y) => startsAt(y.e) - startsAt(x.e) || String(x.e.id).localeCompare(String(y.e.id)));
  const good = over.filter((x) => x.by <= 8 && x.then <= 16);
  const all = good.length ? good : [...over].sort((x, y) => x.by + x.then - y.by - y.then).slice(0, 1);
  return all.map((x) => card(x.e, "back", gameDay(startsAt(x.e), now)));
}

/**
 * The weeks to look in besides the board's own: `back`, those already begun, the newest first, and `next`, the one to come. The board says which
 * week it's showing and it moves on before the calendar does (Wednesday, a little after midnight in the East), so its own word goes first. Once the
 * calendar is a season nobody's played yet, last season's end: the final, then the rounds before it.
 */
export function weeksOf(b: Board, now: number): { back: string[]; next: string | null } {
  const year = b.leagues?.[0]?.season?.year ?? b.season?.year;
  if (!year) return { back: [], next: null };
  const own = b.week?.number != null && b.season?.type != null ? `${b.season.type}/${b.week.number}` : null;
  const weeks = (b.leagues?.[0]?.calendar ?? [])
    .filter((s) => s.value === "2" || s.value === "3")
    .flatMap((s) => (s.entries ?? []).map((w) => ({ id: `${s.value}/${w.value}`, q: `?seasontype=${s.value}&week=${w.value}&dates=${year}`, from: Date.parse(w.startDate ?? "") })));
  const begun = weeks.filter((w) => w.from <= now && w.id !== own).map((w) => w.q).reverse();
  const lastSeason = [5, 4, 3, 2].map((w) => `?seasontype=3&week=${w}&dates=${year - 1}`);
  return { back: begun.length || !weeks.length ? begun : lastSeason, next: weeks.find((w) => w.from > now && w.id !== own)?.q ?? null };
}
