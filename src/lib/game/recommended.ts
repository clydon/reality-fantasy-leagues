import StateLogic from "./state-logic.js";
import * as Spec from "./game-spec/index.js";
import { baseById, expand } from "./start-gallery/index.js";
import type { LeagueState } from "./types";

// Game settings' Recommended (BACKLOG 234): a game's team and lineup sizes as its own base sets them, never one set of numbers for
// every game (a Salary cap game is 4 each with 2 playing, and showed Changed on Weekly Lineup's 3 and 2). Kept on the game at its
// start (settings.recommended: start-spec.ts), from the gallery base it was started from; a game with none (started before, or
// not from a base) reads its preset's own (Weekly Lineup's 3 starters and 2 on the bench, Outlast's team of 3).

export interface Recommended {
  activeSlots?: number;
  benchSlots?: number;
  teamSize?: number;
}

/**
 * The sizes a spec plays, as game-spec/settings.js writes them: `start` (or best ball's best) of a team of `each` playing, the rest
 * on the bench; with neither, the whole team counts (Outlast's team of `each`, or a sport's everyone-counts lineup).
 */
export function sizesOf(spec: unknown): Recommended {
  let full: ReturnType<typeof Spec.fullSpec>;
  try {
    full = Spec.fullSpec(spec as never);
  } catch {
    return {};
  }
  const get = full.get as { by?: string; each?: number } | undefined;
  if (get?.by !== "draft" || !Number.isInteger(get.each)) return {};
  const each = get.each as number;
  const count = (full.count ?? {}) as { start?: number; best?: number };
  const counts = count.start ?? count.best;
  return counts === undefined ? { teamSize: each, activeSlots: each, benchSlots: 0 } : { activeSlots: counts, benchSlots: each - counts };
}

/** A gallery base's own sizes, by its id; {} for none, or one that drafts nobody. */
export function baseSizes(baseId: unknown): Recommended {
  const base = typeof baseId === "string" ? baseById(baseId) : null;
  return base?.spec ? sizesOf(expand(base.spec)) : {};
}

/** A game's Recommended: kept from its base at its start, else its preset's. */
export function recommendedOf(s: LeagueState): Required<Recommended> {
  const kept = (s.settings as { recommended?: Recommended }).recommended ?? {};
  const preset = (StateLogic.gameOf(s) as { preset?: string | null } | null)?.preset ?? null;
  const own = preset ? sizesOf({ preset }) : {};
  return {
    activeSlots: kept.activeSlots ?? own.activeSlots ?? 3,
    benchSlots: kept.benchSlots ?? own.benchSlots ?? 2,
    teamSize: kept.teamSize ?? own.teamSize ?? 3,
  };
}
