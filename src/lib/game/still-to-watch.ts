import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

// Whether a game that's over for you is decided: one rule for every view (lane 7 part 18: a bingo season's end said "You won" on its page, its
// card and the reveal, and "You lead · Sam still has to watch" on Home and the Games row). A game played as each of you watches (at your own
// pace, a late joiner catching up, or Bingo, whose card is ticked as you watch) can still move while someone in it has episodes to watch, so
// nobody has won it until they have. The page and the reveal (game-view.ts, episode-view.ts), the hub's standings (hub-standing.ts,
// couch-hub.ts) and the bell (push-events.ts) all ask here which seats those are; what each has watched is the server's to read.

/** The episodes a seat could still play if it hasn't watched them, first to last; `at`: how far it has watched, where the game itself
 *  keeps it (a late joiner's), else null: its people's mark on the season says. */
export interface OpenSeat {
  episodes: number[];
  at: number | null;
}

/**
 * The seats whose watching could still move the game, as far as `through`, from the game as it stands (`full`) and as the viewer has it
 * (`view`: who's out). None in a game whose episodes lock for everyone: then it's over once its last is in. A sport's game never waits: a
 * lineup locks at each player's kickoff for everyone, so whoever is behind only hasn't seen it (GhostLogic.kicksOff).
 */
export function openSeats(full: LeagueState, view: LeagueState, through: number): Map<string, OpenSeat> {
  const G = StateLogic.GhostLogic;
  const out = new Map<string, OpenSeat>();
  const bingo = !!StateLogic.piecesOf(full).hasBingo;
  const own = G.ownPace(full);
  if ((!bingo && !own && !G.anyCatchingUp(full)) || G.kicksOff(full)) return out;
  const outs = StateLogic.KnockoutLogic.on(view) ? StateLogic.KnockoutLogic.outs(view) : null;
  const lives = !!StateLogic.piecesOf(view).hasWeeklyPicks && !!StateLogic.PickEmLogic.parts(view)?.lives ? StateLogic.PickEmLogic.histories(view) : null;
  const end = StateLogic.lastEpisode(full);
  for (const p of view.players ?? []) {
    if (p.ghost || p.active === false || p.disabled || p.automated || outs?.has(p.id) || lives?.get(p.id)?.out != null) continue;
    const lj = G.lateJoinOf(full, p.id);
    const at = lj?.catchingUp && Number.isInteger(lj.seenThrough) ? (lj.seenThrough as number) : null;
    // At live pace an episode locks for everyone as the next airs: only someone catching up still plays the ones before.
    if (!bingo && !own && at === null) continue;
    const start = G.startFor(full, p.id) || 1;
    const episodes = bingo
      ? Array.from({ length: Math.max(0, through - start + 1) }, (_, i) => start + i)
      : (full.episodes ?? [])
          .filter((e) => e.number >= start && e.number <= through && (end === null || e.number <= end) && !e.lineupsLocked && !e.lockedIn?.[p.id])
          .map((e) => e.number)
          .sort((a, b) => a - b);
    if (episodes.length) out.set(p.id, { episodes, at });
  }
  return out;
}

/** Whether a seat can still change who it starts (or its pick) for Episode `n`, which has aired: it hasn't watched it, and nothing has closed it. Null where nobody
 *  can say (its mark wasn't read), so whoever asks can keep a secret on a doubt and claim nothing from it. `marks`: how far each seat has watched (paceMarks). */
export function canStillSet(full: LeagueState, marks: ReadonlyMap<string, number> | null | undefined, id: string, n: number, now?: number): boolean | null {
  const G = StateLogic.GhostLogic;
  const p = full.players.find((x) => x.id === id);
  const ep = full.episodes.find((e) => e.number === n);
  if (!p || !ep || p.ghost || p.disabled || p.active === false || p.automated || G.kicksOff(full) || G.pace(full) === "strict" || ep.lineupsLocked || ep.lockedIn?.[id]) return false;
  const lj = G.lateJoinOf(full, id);
  if (lj?.catchingUp && Number.isInteger(lj.seenThrough)) return (lj.seenThrough as number) < n;
  const mark = marks?.get(id);
  if (typeof mark !== "number") return null;
  return G.ownPace(full) ? mark < n : G.lateWindow(full, id, mark, now)?.episode === n;
}

/** The same, as it's told to somebody: while they can still change their own for an episode, everybody else's may as well not be locked. Somebody behind could read
 *  who the ones ahead started and copy it. `me`: whoever's reading; null, somebody who plays none of it. */
export function othersCanSet(full: LeagueState, marks: ReadonlyMap<string, number> | null | undefined, me: string | null, id: string, n: number, now?: number): boolean | null {
  const mine = me === null || me === id ? false : canStillSet(full, marks, me, n, now);
  if (mine === true) return true;
  const theirs = canStillSet(full, marks, id, n, now);
  return mine === null && theirs === false ? null : theirs;
}

/** A league with nothing said of who `ids` have starting in Episode `n` (a lineup that's still theirs to change, read by somebody else): they're left as they were the
 *  episode before, so nothing worked out from it can tell. */
export function withoutLineups(view: LeagueState, n: number, ids: ReadonlySet<string>): LeagueState {
  if (!ids.size) return view;
  const less = <T,>(x: Record<string, T> | undefined) => (x ? Object.fromEntries(Object.entries(x).filter(([id]) => !ids.has(id))) : undefined);
  return {
    ...view,
    episodes: view.episodes.map((e) => (e.number !== n ? e : { ...e, lineups: less(e.lineups) ?? {}, ...(e.captains ? { captains: less(e.captains) } : {}), ...(e.lineupsAt ? { lineupsAt: less(e.lineupsAt) } : {}) })),
  };
}

/** Someone a finished game waits on: a seat's name ("" for someone who doesn't share where they are: counted, never named) and the
 *  episodes they have to watch. */
export interface StillToWatch {
  name: string;
  from: number;
  to: number;
}

const first = (n: string) => n.split(/\s+/)[0];

/** Whom an end waits on, for a row: "Sam still has to watch", "Riley and 2 more still have to watch", "still waiting on 1 more". */
export function waitsOnWords(names: string[]): string {
  const named = names.filter(Boolean).map(first);
  if (!named.length) return `still waiting on ${names.length} more`;
  const who = named.length === names.length && named.length <= 2 ? named.join(" and ") : `${named[0]} and ${names.length - 1} more`;
  return `${who} still ${names.length > 1 || who === "You" ? "have" : "has"} to watch`;
}

/** The same with the episodes, for the game's own page: "Sam still has to watch Ep 12 and 13", "still to watch: Riley Ep 13, Sam Ep 5 to 13".
 *  `ep`: an episode by its short name; `you`: your own seat's name. From four on they're counted, as the row counts them. */
export function waitsOnLine(seats: StillToWatch[], ep: (n: number) => string, you: string | null = null): string {
  const eps = (s: StillToWatch) => (s.from === s.to ? ep(s.from) : s.to === s.from + 1 ? `${ep(s.from)} and ${s.to}` : `${ep(s.from)} to ${s.to}`);
  const mine = (s: StillToWatch) => !!you && s.name === you;
  const who = (s: StillToWatch) => (mine(s) ? "you" : first(s.name));
  if (seats.length === 1 && seats[0].name) return `${who(seats[0])} still ${mine(seats[0]) ? "have" : "has"} to watch ${eps(seats[0])}`;
  if (seats.length > 3 || seats.some((s) => !s.name)) return waitsOnWords(seats.map((s) => (mine(s) ? "You" : s.name)));
  return `still to watch: ${seats.map((s) => `${who(s)} ${eps(s)}`).join(", ")}`;
}
