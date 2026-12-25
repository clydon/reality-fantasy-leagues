import type { LeagueState, ReplaceRule, WaiverFeel, WaiverWindows } from "@/lib/game/types";
import StateLogic from "@/lib/game/state-logic.js";
import { swapPhrase, windowLine } from "@/lib/game/waiver-words.js";

// The words waivers speak in (docs/PLAN-waivers-v2.md "Phase 2: picked design" -> Words), in one place
// so the Waivers page, its settings, the rules sheet and the create wizard never say a rule two ways.
// The guiding rule: if it needs a lot of words, the UX isn't intuitive. Short labels, no sums on screen,
// and never "pickup" or "add/drop" (code keeps those names; people read Replace and Swap).

/** "1 add/drop" / "Up to 2 add/drops" / "Add/drop any": what a window allows, with no names (waiver-words.js). */
export { swapPhrase };

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** The episode after `after` that opens a waiver window on its own (with swaps, if `swaps`), or null. */
export function nextWindow(state: LeagueState, after: number, swaps = true): number | null {
  const W = StateLogic.WaiverLogic;
  const total = Math.max(13, ...state.episodes.map((e) => e.number));
  for (let n = after + 1; n < total; n++) if (W.isWindowEpisode(state, n) && (!swaps || W.windows(state).swaps > 0)) return n;
  return null;
}

/** The latest episode with results this viewer has seen (0 before any). */
export function latestEpisode(state: LeagueState): number {
  return Math.max(0, StateLogic.SpoilerLogic.latestWithResults(state));
}

/** A phase of the season by its id, when there's no rulebook to name it: "merged" is "Merged". */
export const phaseWord = (id: string) => cap(id.replace(/[-_]+/g, " "));

/** A phase as it starts, in the show's own words: "the merge", "the final", else its name. */
export function startWord(view: LeagueState, id: string): string {
  const p = ((view.settings.rulebook?.data as { phases?: { id: string; name?: string; startName?: string }[] } | undefined)?.phases ?? []).find((x) => x.id === id);
  return p?.startName ?? (/merge/i.test(id) ? "the merge" : (p?.name ?? phaseWord(id)));
}

/**
 * Waivers that start with a phase of the season (WaiverLogic.startsAt) whose start this viewer hasn't seen: its id. Never where
 * it starts: a start past what they've seen says nothing yet (as AnswerLogic's phases). Null when they run from the start, or
 * it's started (or started before the game did).
 */
export function waiversAhead(state: LeagueState): string | null {
  const from = StateLogic.WaiverLogic.startsAt(state);
  if (!from) return null;
  const start = StateLogic.startEpisode(state);
  if (from.at !== null && (start === null || from.at <= start || latestEpisode(state) >= from.at)) return null;
  return from.phase;
}

/**
 * The rules sheet's three answers (and the quiet week's sentence): when one of yours is voted out, when
 * you can swap someone still in, and who gets a free agent two people want. For THIS league. `names`: the
 * season's phases by id, for waivers that start with one (else "merged" reads "Merged").
 */
export function ruleAnswers(state: LeagueState, names?: Record<string, string>): { out: string; swap: string; order: string } {
  const W = StateLogic.WaiverLogic;
  const rule = W.replaceRule(state);
  const w = W.windows(state);
  const R = StateLogic.rosterSize(state);
  const after = latestEpisode(state);
  const next = nextWindow(state, after);
  const out =
    rule === "always"
      ? "You can replace them after any episode."
      : rule === "whenShort"
        ? `You can replace them once you're down to ${W.shortAt(state)} still in.`
        : rule === "windows"
          ? w.schedule === "manual"
            ? "You can replace them when your commissioner opens a waiver window."
            : `You can replace them at the next waiver window${next ? ` (after Episode ${next})` : ""}.`
          : "They stay on your team: there are no replacements.";
  const n = w.swaps >= R ? "any" : String(w.swaps);
  let swap =
    w.swaps <= 0
      ? w.schedule === "manual"
        ? "When your commissioner opens a waiver window that allows add/drops."
        : "There are no add/drops in this league."
      : w.schedule === "manual"
        ? "When your commissioner opens a waiver window."
        : w.schedule === "everyEpisode"
          ? `After any episode: ${n === "any" ? "any of them" : n === "1" ? "1 add/drop" : `up to ${n} add/drops`}.`
          : `Once every ${w.every} episodes, ${n === "any" ? "any of them" : n === "1" ? "1 add/drop" : `up to ${n} add/drops`}${next ? `: next after Episode ${next}` : ""}.`;
  // Waivers that start with a phase, still ahead: nothing until it, then a window replacing everyone who's out, then the usual.
  const ahead = waiversAhead(state);
  let replace = out;
  if (ahead) {
    const P = names?.[ahead] ?? phaseWord(ahead);
    const then = (line: string) => `After that, ${line.charAt(0).toLowerCase()}${line.slice(1)}`;
    replace = `They stay on your team until ${P} starts. After its first episode, a waiver window lets you replace everyone who's out. ${rule === "never" ? "After that, out is out." : then(out)}`;
    if (w.swaps > 0) swap = `Not until ${P} starts: its waiver window allows ${n === "any" ? "swapping any of them" : n === "1" ? "1 swap" : `up to ${n} swaps`}. ${then(swap)}`;
  }
  const by = state.settings.replenishOrderBy || "rolling";
  const order = state.settings.ownershipMode === "shared"
    ? "Nobody: everyone can have the same free agent in this league."
    : by === "rolling"
      ? "Whoever's first in line. Get a free agent and you go to the back, so a quiet week moves you up."
      : `Whoever's higher in the standings order: ${by === "leastPoints" ? "fewest" : "most"} points first.`;
  return { out: replace, swap, order };
}

/** What a waiver window allows, with no names: the sheet's preview, the commissioner's plate and the
 *  "Waiver window open" push all use waiver-words.js's one line. */
export { windowLine };
