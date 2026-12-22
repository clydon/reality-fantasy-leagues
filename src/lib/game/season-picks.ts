import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

// Who the couch picked to win, counted, for a watcher's plate and a game of season calls before its first point ("Sharonda and Mike picked to
// win · 2 each"). On a couch of three a count says who picked whom, so it's a secret until that call has locked. The Games build found it out
// weeks early (2026-12-22): the count came with the game's first result, and "Seal your winner" can change its pick until the finale. It waits
// for the call's own lock (state-logic.js AnswerLogic.closesAt, the one the answers read closes it by): the episode that closes it, seen by
// this viewer. Pure; tests/season-picks.test.js.

/** The question's lock's episode: the game's first, or the finale's (less `early`) for one that closes there; null while the finale isn't
 *  known, or the game waits for its phase. */
export function locksAt(state: LeagueState, question: string, finale: number | null): number | null {
  const q = StateLogic.AnswerLogic.questions(state).find((x) => x.id === question);
  return q ? StateLogic.AnswerLogic.closesAt(state, q, 0, finale) : null;
}

/** How many picked each, most first; null until the viewer has seen the episode that closes the call (`through`: the latest result they've
 *  seen). `finale`: the season's last episode, from its schedule. */
export function seasonPicks(o: { state: LeagueState; question: string; through: number; finale: number | null; rows: { question: string; episode: number; answer: unknown }[]; nameOf: (id: string) => string }): { id: string; name: string; n: number }[] | null {
  const at = locksAt(o.state, o.question, o.finale);
  if (at === null || o.through < at) return null;
  const n = new Map<string, number>();
  for (const r of o.rows) if (r.question === o.question && r.episode === 0 && typeof r.answer === "string") n.set(r.answer, (n.get(r.answer) ?? 0) + 1);
  return [...n].map(([id, k]) => ({ id, name: o.nameOf(id), n: k })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
