import type { LeagueState } from "@/lib/game/types";
import StateLogic from "@/lib/game/state-logic.js";

// The words waivers speak in, in one place, so the Waivers page and its settings never say a rule two ways: short labels, no sums on screen, and never
// "pickup" (code keeps that name). A sport's: a show has none (StateLogic.AsYouGoLogic; its rule is game-spec/describe.js someoneNew). What a window
// allows, in a line, is waiver-words.js.

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** The episode after `after` that opens a waiver window on its own, or null. */
function nextWindow(state: LeagueState, after: number): number | null {
  const W = StateLogic.WaiverLogic;
  const total = Math.max(13, ...state.episodes.map((e) => e.number));
  for (let n = after + 1; n < total; n++) if (W.isWindowEpisode(state, n) && W.windows(state).swaps > 0) return n;
  return null;
}

/** A phase of the season by its id, when there's no rulebook to name it: "merged" is "Merged". */
export const phaseWord = (id: string) => cap(id.replace(/[-_]+/g, " "));

/** A phase as it starts, in the show's own words: "the merge", "the final", else its name. */
export function startWord(view: LeagueState, id: string): string {
  const p = ((view.settings.rulebook?.data as { phases?: { id: string; name?: string; startName?: string }[] } | undefined)?.phases ?? []).find((x) => x.id === id);
  return p?.startName ?? (/merge/i.test(id) ? "the merge" : (p?.name ?? phaseWord(id)));
}

/** When everybody fills their team up (WaiverLogic.startsAt), in a word or two: the stage it waits for, or "halfway" where it's an episode of their own. */
export const fillWord = (view: LeagueState, from: { phase: string | null }): string => (from.phase === null ? "halfway" : startWord(view, from.phase));

/** How waivers work in THIS league, as two answers: when you can drop somebody for somebody free, and who gets a free agent two people want. */
export function ruleAnswers(state: LeagueState): { swap: string; order: string } {
  const w = StateLogic.WaiverLogic.windows(state);
  const next = nextWindow(state, Math.max(0, StateLogic.SpoilerLogic.latestWithResults(state)));
  const n = w.swaps >= StateLogic.rosterSize(state) ? "any of them" : w.swaps === 1 ? "1 add/drop" : `up to ${w.swaps} add/drops`;
  const swap =
    w.swaps <= 0
      ? w.schedule === "manual"
        ? "When your commissioner opens a waiver window that allows add/drops."
        : "There are no add/drops in this league."
      : w.schedule === "manual"
        ? "When your commissioner opens a waiver window."
        : w.schedule === "everyEpisode"
          ? `After any episode: ${n}.`
          : `Once every ${w.every} episodes, ${n}${next ? `: next after Episode ${next}` : ""}.`;
  const by = state.settings.replenishOrderBy || "rolling";
  const order = state.settings.ownershipMode === "shared"
    ? "Nobody: everyone can have the same free agent in this league."
    : by === "rolling"
      ? "Whoever's first in line. Get a free agent and you go to the back, so a quiet week moves you up."
      : `Whoever's higher in the standings order: ${by === "leastPoints" ? "fewest" : "most"} points first.`;
  return { swap, order };
}
