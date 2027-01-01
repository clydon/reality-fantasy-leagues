import { SIZES } from "./call-points";

// The two computer players beside somebody watching a game alone (docs/design-round/midgame-calls.md), so there's someone to beat: the same two all night.
// What each says to a call, and what they put on it. The server's, for a couch with one of you there (server/sports/midgame.ts), and the phone's own, for
// a game that's just you (src/new/sports/alone.ts). Pure: the same call has the same two answers wherever it's worked out.

export const BOTS = ["Ada", "Max"];
/** One's id among the answers. */
export const botId = (name: string) => `bot:${name}`;

/** The same number for the same person's same call every time, 0 to 1. */
const feel = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
/** A computer player's answer: each as often as it was said to be likely. */
export function botAnswer(who: string, call: string, answers: string[], odds: Record<string, number> | undefined): string {
  const all = [...answers].sort();
  let at = feel(`${who}|${call}`) * (odds ? all.reduce((n, k) => n + (odds[k] ?? 0), 0) : all.length);
  return all.find((k) => (at -= odds ? (odds[k] ?? 0) : 1) < 0) ?? all[all.length - 1];
}

/** What a computer player puts on a call: Ada mostly the smallest chip, Max mostly the biggest. No more than they have, as anyone's: whoever asks holds it to that. `chips`: what there is to put on it
 *  (call-points.ts chipsOf). */
export function botBet(name: string, call: string, chips: readonly number[] = SIZES): number {
  const x = feel(`${name}|bet|${call}`);
  return name === "Max" ? (x < 0.35 ? chips[1] : chips[2]) : x < 0.55 ? chips[0] : chips[1];
}
