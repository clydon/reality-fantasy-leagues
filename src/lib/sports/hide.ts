// Sports scores too, the rule (docs/PLAN-start-a-game-gpt.md, "Sports spoilers: Hide scores"; the user's calls of 2026-11-09):
// what a sports game may say to someone. Before it starts, its day and time; once begun and hidden, only when it started (never
// live or final, its clock, period, overtime, score, winner or a team's record); open (sports live, or Show the score tapped this
// visit), On now or Final. Pure: the phone's sports screens (src/new/sports/scores.tsx) and the tests share it.

import { ON_FOR } from "../game/your-row";
import { agedOut } from "./hold";

export interface GameMoment {
  id: string;
  /** Its league ("football/nfl"): which hold window it's in (the spoiler shield, hold.ts). Always said: ten screens that left it out held last
   *  week's scores after the week's own page had stopped (2026-12-23). Null, a game nobody knows the league of, is never aged out. */
  league: string | null;
  at: string | null;
  state: "pre" | "in" | "post";
  final: boolean;
  called?: string | null;
}

/** Whether a game has begun (by the provider, or by the clock). */
export const begun = (g: Pick<GameMoment, "state" | "at">, now = Date.now()) => g.state !== "pre" || (!!g.at && Date.parse(g.at) <= now);

/**
 * Whether a game's over, for where it's listed, what's offered on it and what's counted: its own state when you may see it; held from you
 * (`held`), the clock alone, over once ON_FOR has gone by since it started. A held game that moved, dropped off a list or put a count up as
 * it ended said it was over (the Schedule, a team's page and Start a game each did: 2026-12-23).
 */
export const isOver = (g: Pick<GameMoment, "state" | "at" | "final">, held: boolean, now = Date.now()) => (held ? !!g.at && now >= Date.parse(g.at) + ON_FOR : g.state === "post" || g.final);
/** Whether it counts as on: begun, and not over by the same rule. A held one is "Started 8:15 PM", never "On now": nobody can say. */
export const isOn = (g: Pick<GameMoment, "state" | "at" | "final">, held: boolean, now = Date.now()) => begun(g, now) && !isOver(g, held, now);

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Kept, till the phone's zone moves: a week's games are asked for theirs each time a page is worked out, and making a formatter for each was a fifth
// of the wait between the hub's answer and its first picture (docs/PLAN-hub.md, "The first visit").
let clock: { zone: number; format: Intl.DateTimeFormat } | null = null;
/** "8:20 PM", in the phone's time. */
export function clockOf(at: string): string {
  const [d, zone] = [new Date(at), new Date().getTimezoneOffset()];
  if (Number.isNaN(d.getTime())) return String(d);
  if (clock?.zone !== zone) clock = { zone, format: new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }) };
  return clock.format.format(d);
}

/** "Today", "Tomorrow", "Sun", or "Sun, Nov 16" past a week. */
export function dayOf(at: string, now = Date.now()): string {
  const d = new Date(at);
  const midnight = (t: number) => new Date(new Date(t).toDateString()).getTime();
  const days = Math.round((midnight(d.getTime()) - midnight(now)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  if (days > 1 && days < 7) return DAYS[d.getDay()];
  return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/**
 * How a game may be told to you: `open` when its score and state may show (sports live, or Show the score tapped this visit), and
 * `when`, the line it says either way: before it starts its day and time; once begun and hidden only "Started 8:20 PM" (or with
 * its day when it wasn't today), never live or final; open, "On now" or "Final" (a game called off says so: it wasn't played).
 */
export function gameWords(g: GameMoment, hidden: boolean, shownNow: boolean, now = Date.now()): { open: boolean; started: boolean; when: string } {
  const started = begun(g, now);
  const at = g.at ? `${dayOf(g.at, now) === "Today" ? "" : `${dayOf(g.at, now)} `}${clockOf(g.at)}` : "Time to be set";
  if (!started) return { open: true, started, when: g.at ? `${dayOf(g.at, now)} ${clockOf(g.at)}` : "Time to be set" };
  // A game called off was never played: saying so gives nothing away.
  if (g.called && g.called !== "suspended") return { open: true, started, when: g.called === "canceled" ? "Canceled" : "Postponed" };
  const open = !hidden || shownNow;
  if (!open) return { open, started, when: `Started ${at}` };
  return { open, started, when: g.state === "post" || g.final ? "Final" : "On now" };
}

/**
 * Whether a couch line about a game is held from you (the league page's latest line; BACKLOG 306): said after its kickoff, about a
 * game whose score is held for you: you hide sports scores and haven't shown it, you're watching it as if live, or you're behind on
 * your own clock in it. Holding off holds nothing else, a final you haven't seen included (the user, 2026-12-20: "yes, show finished
 * games too when holding is off"). A line said before kickoff gives nothing away.
 */
export function lineHeld(
  m: { event: string | null; eventAt: string | null; at: string },
  o: { hidden: boolean; shown: boolean; recorded: boolean; behind: boolean }
): boolean {
  if (!m.event || !m.eventAt || Date.parse(m.at) < Date.parse(m.eventAt)) return false;
  return (o.hidden && !o.shown) || o.recorded || o.behind;
}

/**
 * A finished matchup's game for the hold test (the Games tab's Results): the week's game while the week's list has it, else the
 * result's own. The list moves on at the week's turn, and a game of the week before still said its final to a holder behind on their
 * own clock ("132 – 124 Final": release 1's final cut, on the NBA live test's game, which ran past midnight into the next week). Null
 * only when neither is known, and the caller holds it then.
 */
export function finishedMoment(week: GameMoment | null, result: { id: string; at: string | null; final: boolean } | null, league: string): GameMoment | null {
  if (week) return week;
  return result ? { id: result.id, league, at: result.at, state: result.final ? "post" : "in", final: result.final } : null;
}

/** A game's words for you and why it's held (src/new/sports/scores.tsx useGameScore's). */
export interface GameScore<P> {
  open: boolean;
  started: boolean;
  when: string;
  hidden: boolean;
  recording: boolean;
  place: P | null;
}

/**
 * The spoiler shield's whole rule for one game (useGameScore's; the tests share it). Holding on (`hidden`, the default): a begun game
 * is held until you show it, inside its league's hold window (`windowFrom`; one that began before it is seen by its age; a window not
 * read yet holds every begun game). Holding off holds nothing, live or final, seen or not (the user, 2026-12-20: "yes, show finished
 * games too when holding is off"). Either way a game you're watching as if live (`recording`), or behind on your own clock in
 * (`place` synced), waits for your moment: only the hold changes.
 */
export function gameScoreFor<P extends { mode: string; words?: string | null }>(
  g: GameMoment | null,
  o: { hidden: boolean; shown: boolean; recording: boolean; place: P | null; windowFrom: number | null },
  now = Date.now()
): GameScore<P> {
  const none = { hidden: o.hidden, recording: false, place: null };
  if (!g) return { open: true, started: false, when: "", ...none };
  if (o.recording) return { ...gameWords(g, true, false, now), ...none, recording: true };
  const aged = o.hidden && !!g.league && agedOut(g.at, o.windowFrom);
  const w = gameWords(g, o.hidden && !aged, o.shown, now);
  if (!w.open || o.shown || !w.started || g.called) return { ...w, ...none };
  if (o.place?.mode === "synced") return { open: false, started: true, when: o.place.words ? `You're at ${o.place.words}` : "You're behind live", ...none, place: o.place };
  return { ...w, ...none };
}
