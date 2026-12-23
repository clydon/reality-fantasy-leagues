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
}

export interface SaidReader {
  me: string;
  /** On this couch, and in its conversation (not a ghost its games can't see: late-join.ts). */
  here: boolean;
  /** How far you've seen the season (Infinity: you see everything as it comes). */
  mark: number;
  /** The fold a line from before goes by (chat-fold.ts foldFor), at what you've seen: never what you've asked to have shown. */
  fold: Fold | null;
  /** The episode you're watching along right now, and your clock on it. `together`: who's in the same session, on the same clock. */
  watching?: { episode: number; ms: number; together?: ReadonlySet<string> } | null;
  /** Whether this person lets the couch hear what they say in a watch along (My watch along reactions, guard.ts sharesSql). */
  shares: (userId: string) => boolean;
  /** Whether a sport's line has reached you: you follow it, you aren't holding its score, and on your own clock you're past it. */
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
  if (l.episode === FOR_EVERYBODY) return true;
  // A line that knows where it was typed and not which episode is a mistake of ours: closed, never open.
  if (l.episode === null) return false;
  const beside = !!l.user_id && r.watching?.episode === l.episode && !!r.watching.together?.has(l.user_id);
  if ((l.said_in === "watch" || l.said_in === "note") && !beside && !(l.user_id && r.shares(l.user_id))) return false;
  return l.episode <= r.mark || heardBy(l, r);
}

/** Whether your own clock on the episode has passed the line's minute. */
export function heardBy(l: SaidLine, r: SaidReader): boolean {
  const w = r.watching;
  if (!w || l.at_ms === null || w.episode !== l.episode) return false;
  const beside = l.user_id === r.me || (!!l.user_id && !!w.together?.has(l.user_id));
  return l.at_ms + (beside ? 0 : HEARD_AFTER_MS) <= w.ms;
}

/** What may be said of a night you haven't reached: whose words wait there. */
export interface HeldNight {
  episode: number;
  /** Two of them at most, in the couch's own order: who spoke first isn't said. Empty on a big couch (`couch`). */
  who: string[];
  /** Somebody besides those two. */
  others: boolean;
  /** Too many of you to name anybody: "The couch talked about Episode 12". */
  couch: boolean;
}

/** On a couch of more than this, a held night names nobody. */
export const NAMES_UP_TO = 5;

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
    const n = l.episode !== null && l.episode > r.mark ? l.episode : (r.fold?.episode ?? null);
    if (n === null) continue;
    by.set(n, (by.get(n) ?? new Set()).add(l.user_id));
  }
  const couch = order.length > NAMES_UP_TO;
  return [...by]
    .sort(([a], [b]) => a - b)
    .map(([episode, who]) => {
      const named = order.filter((id) => who.has(id));
      return { episode, who: couch ? [] : named.slice(0, 2), others: !couch && named.length > 2, couch };
    });
}

/** An answer lives where the line it answers does, whenever it's written and however far on its writer is. */
export const placeOfAnswer = (to: Pick<SaidLine, "episode" | "at_ms">): Pick<SaidLine, "episode" | "at_ms"> => ({ episode: to.episode, at_ms: to.at_ms });

/** The author's mark kept on a line: their own, and at least the episode it's on, so an older reader that goes by the mark alone
 *  (chat-fold.ts byAuthorMark, after a release is put back) never opens it early. */
export const markOn = (episode: number | null, authorSeen: number | null): number | null => (episode ? Math.max(episode, authorSeen ?? 0) : authorSeen);

/** When a phone should look again: the next moment something may reach it, only once that's near. Null further off, and it looks at its own pace. */
export const lookAgain = (next: number | null, ms: number): number | null => (next !== null && next <= ms + LOOK_AHEAD_MS ? next : null);
