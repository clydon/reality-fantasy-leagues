// Who may read what somebody typed (docs/PLAN-talk.md, "The one guard"): one rule for every door a line can come out of (Chat, an episode's
// page, Home, a push, the bell, a watch along, an emoji, an answer), and what somebody who can't read it yet may be told instead. Pure
// (tests/said.test.js); src/lib/server/said.ts reads the rows and asks it. Not lib/talk.ts, which folds Reddit between friends' lines.
//
// A line belongs where it was said: an episode, and a minute of it when there was a clock. You read it once you've seen that episode, or as
// your own clock passes that minute. A line from before lines knew their place keeps the rule it was written under as well (chat-fold.ts),
// so nothing typed then opens to anybody it was closed to.

import { isFolded, type Fold } from "./chat-fold";

/** Where a line was typed; null on one from before lines said so. `couch`: to everybody, on no show in particular. */
export type SaidIn = "watch" | "note" | "episode" | "show" | "couch";

/** The episode of a line said to everybody that waits for nobody ("Show it now"). */
export const FOR_EVERYBODY = 0;
/** Friends' lines come this long after their minute: two screens never quite agree (watch-along.ts LATE_MS). */
export const HEARD_AFTER_MS = 30_000;
/** A phone is told when to look again no further ahead than this: any later and it's being told when something's said. Its own look comes
 *  every minute while its clock runs (NIGHT_READ_MS), so a little more than that, or a line at the seam would come a tick late. */
export const LOOK_AHEAD_MS = 75_000;

export interface SaidLine {
  user_id: string | null;
  type: string;
  created_at: string | Date;
  author_seen?: number | null;
  /** No couch: said watching alone. */
  couch_id: string | null;
  episode: number | null;
  at_ms: number | null;
  said_in: SaidIn | null;
  /** The real game it's about, on a sport. */
  sports_event?: string | null;
  /** On a sport's league at all, its games or none in particular. */
  sports_league?: string | null;
  /** That game's start; and the moment of it (ms) the line was said at by somebody behind live (null: when it was sent). */
  sports_event_at?: string | Date | null;
  sports_moment?: number | string | null;
}

/** Who's in the same session as you, on the same clock, and when it began (ms): what they said before it is no part of it. */
export interface Together {
  who: ReadonlySet<string>;
  since: number;
}

export interface SaidReader {
  me: string;
  /** On this couch, and in its conversation (not a ghost its games can't see: late-join.ts). */
  here: boolean;
  /** How far you've seen the season (Infinity: you see everything as it comes). */
  mark: number;
  /** The fold a line from before goes by (chat-fold.ts foldFor), at what you've seen. */
  fold: Fold | null;
  /** They don't follow the show this line's held to, nor play on it: they'll never have seen it, so what was said to the couch isn't kept from
   *  them ("dinner at seven?"). What was said in that show's own Chat, or on its episodes, still is. */
  off?: boolean;
  /** The episode you're watching along right now, and your clock on it. `together`: watching it with somebody. */
  watching?: { episode: number; ms: number; together?: Together | null } | null;
  /** Whether this person lets the couch hear what they say in a watch along (My watch along reactions, guard.ts sharesSql). */
  shares: (userId: string) => boolean;
  /** Whether a sport's line has reached you: you aren't holding its game's score, and on your own clock you're past it (gameReached). */
  game?: (line: SaidLine) => boolean;
}

/** Whether you may read this line's words, or be told anything about them but who. */
export function mayRead(l: SaidLine, r: SaidReader): boolean {
  if (l.user_id === r.me) return true;
  if (!r.here || !l.couch_id) return false;
  if (l.sports_league) return !!r.game?.(l);
  // "riley revealed episode 5" says who's seen it and nothing of it; who shares that is the read's (chat.ts REVEAL_SHARED).
  if (l.type === "reveal") return true;
  if (l.type !== "message") return false;
  if (l.said_in === null) return !isFolded(l, r.fold, r.me) && (l.episode === null || l.episode <= r.mark);
  // Typed in a show's Chat it's on the last episode we reckoned out, and that may be none (its dates weren't known yet): the old lock, by when it
  // was typed, holds it as well.
  if (l.said_in === "show" && isFolded(l, r.fold, r.me)) return false;
  if (l.episode === FOR_EVERYBODY || (l.said_in === "couch" && r.off)) return true;
  // A line that knows where it was typed and not which episode is a mistake of ours: closed, never open.
  if (l.episode === null) return false;
  if ((l.said_in === "watch" || l.said_in === "note") && !besideYou(l, r) && !(l.user_id && r.shares(l.user_id))) return false;
  return l.episode <= r.mark || heardBy(l, r);
}

/** Said in the session you're in, by somebody in it with you. */
function besideYou(l: SaidLine, r: SaidReader): boolean {
  const t = r.watching?.episode === l.episode ? r.watching?.together : null;
  return !!t && !!l.user_id && t.who.has(l.user_id) && new Date(l.created_at).getTime() >= t.since;
}

/** The moment of your own clock at which a line's minute reaches you; null when your clock isn't on its episode. */
export function heardAt(l: SaidLine, r: SaidReader): number | null {
  if (!r.watching || l.at_ms === null || r.watching.episode !== l.episode) return null;
  return l.at_ms + (l.user_id === r.me || besideYou(l, r) ? 0 : HEARD_AFTER_MS);
}

/** Whether your own clock on the episode has passed the line's minute. */
export function heardBy(l: SaidLine, r: SaidReader): boolean {
  const at = heardAt(l, r);
  return at !== null && at <= r.watching!.ms;
}

/** The moment of your clock at which the next line already said reaches you; null for none. Never sent as it is: lookAgain. */
export function nextHeard(lines: SaidLine[], r: SaidReader): number | null {
  let next: number | null = null;
  for (const l of lines) {
    const at = heardAt(l, r);
    if (at === null || at <= r.watching!.ms || (next !== null && at >= next)) continue;
    if (mayRead(l, { ...r, watching: { ...r.watching!, ms: at } })) next = at;
  }
  return next;
}

// ---- a sport's game: its talk is held as its score is (lib/sports/hide.ts gameScoreFor), and comes as your own clock reaches it

/** What decides how far into a game its talk reaches somebody. */
export interface GameFacts {
  /** Its score waits for them, by their switches (what everybody starts on: lib/server/sports/score-switch.ts). */
  hides: boolean;
  /** It began before their league's hold window: seen by its age (lib/sports/hold.ts). */
  aged: boolean;
  /** They've had its score shown. */
  shown: boolean;
  /** They're watching it as if live. */
  recorded: boolean;
  /** Their own clock on it, short of its final: the moment they've reached (ms). Null live, or with no clock kept. */
  moment: number | null;
}

/** The moment of the game its talk reaches them through: Infinity, all of it; -Infinity, only what was sent before it started. */
export function gameReach(g: GameFacts): number {
  if (g.shown && !g.recorded) return Infinity;
  if (g.recorded || g.moment !== null || (g.hides && !g.aged)) return g.moment ?? -Infinity;
  return Infinity;
}

/** Where in its game a line was said (ms). */
export const saidAtMoment = (l: SaidLine): number => (l.sports_moment != null ? Number(l.sports_moment) : new Date(l.created_at).getTime());

/** Whether a line on a sport has reached somebody whose games go as far as `reach` says (gameReach): one on no game in particular has, one sent
 *  before its game began has, and one on a game nobody's asked about hasn't. */
export function gameReached(l: SaidLine, reach: ReadonlyMap<string, number>): boolean {
  if (!l.sports_event) return true;
  const upTo = reach.get(l.sports_event);
  if (upTo === undefined) return false;
  // (One with a moment is at that, whenever it was sent: changed since, it says something new.)
  if (l.sports_moment == null && l.sports_event_at && new Date(l.created_at).getTime() < new Date(l.sports_event_at).getTime()) return true;
  return saidAtMoment(l) <= upTo;
}

// ---- what may be told of what waits

/** Whose words wait: all that's ever told of what you may not read. */
export interface HeldBy {
  /** Two of them at most, in the couch's own order: who spoke first isn't said. Empty on a big couch (`couch`). */
  who: string[];
  /** Somebody besides those two. */
  others: boolean;
  /** Too many of you to name anybody: "The couch talked about Episode 12". */
  couch: boolean;
}

/** What may be said of a night you haven't reached. */
export interface HeldNight extends HeldBy {
  episode: number;
}

/** On a couch of more than this, a held night names nobody. */
export const NAMES_UP_TO = 5;

/** Whose, of `who` (anybody, however often), as it may be told. `order`: the couch's people, as it lists them. */
export function heldBy(who: ReadonlySet<string>, order: string[]): HeldBy {
  const named = order.filter((id) => who.has(id));
  const couch = order.length > NAMES_UP_TO && named.length > 0;
  return { who: couch ? [] : named.slice(0, 2), others: !couch && named.length > 2, couch };
}

/** "Riley", "Riley and Casey", "Riley, Casey and others", "The couch"; empty for nobody. `who`: their names. */
export const heldNames = (h: HeldBy): string => (h.couch ? "The couch" : h.others ? `${h.who.join(", ")} and others` : h.who.join(" and "));

/** The episode a line that waits is told of at: its own, or, one from before that knows none, the first you haven't seen, as the chat's fold has
 *  always said. Null where nobody can say. */
export const nightOf = (episode: number | null, r: Pick<SaidReader, "mark" | "fold">): number | null => (episode !== null && episode > r.mark ? episode : (r.fold?.episode ?? null));

/**
 * The nights that wait for you on one season: who, and never how many lines, when, of what kind, or that more has come since. `lines`: the
 * season's; `order`: the couch's people, in the order it lists them. A line from before that knows no episode is on the first you haven't
 * seen, as the chat's fold has always said. A sport's game, a line said alone and one from somebody who keeps theirs to themselves aren't told of.
 */
export function heldNights(lines: SaidLine[], r: SaidReader, order: string[]): HeldNight[] {
  if (!r.here) return [];
  const by = new Map<number, Set<string>>();
  for (const l of lines) {
    if (!l.user_id || !l.couch_id || l.sports_league || l.type !== "message" || !order.includes(l.user_id) || mayRead(l, r)) continue;
    if ((l.said_in === "watch" || l.said_in === "note") && !r.shares(l.user_id)) continue;
    const n = nightOf(l.episode, r);
    if (n === null) continue;
    by.set(n, (by.get(n) ?? new Set()).add(l.user_id));
  }
  return [...by].sort(([a], [b]) => a - b).map(([episode, who]) => ({ episode, ...heldBy(who, order) }));
}

/** An answer lives where the line it answers does, whenever it's written and however far on its writer is. */
export const placeOfAnswer = (to: Pick<SaidLine, "episode" | "at_ms">): Pick<SaidLine, "episode" | "at_ms"> => ({ episode: to.episode, at_ms: to.at_ms });

/** The author's mark kept on a line: their own, and at least the episode it's on, so an older reader that goes by the mark alone
 *  (chat-fold.ts byAuthorMark, after a release is put back) never opens it early. */
export const markOn = (episode: number | null, authorSeen: number | null): number | null => (episode ? Math.max(episode, authorSeen ?? 0) : authorSeen);

/** When a phone should look again: the next moment something may reach it, only once that's near. Null further off, and it looks at its own pace. */
export const lookAgain = (next: number | null, ms: number): number | null => (next !== null && next <= ms + LOOK_AHEAD_MS ? next : null);
