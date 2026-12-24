import StateLogic from "./state-logic.js";
import { rulebookFor } from "./formats/blocks/index.js";
import { momentsFor } from "./formats/rulebook-moments.js";
import { FINISHED_IT } from "./finished";
import { scoredAt } from "./part-words";
import { nth } from "@/lib/stats/every";
import { plainStat } from "@/lib/stats/plain";
import type { LeagueState } from "./types";

// One name for each moment everywhere it's shown (the user's pick, 2026-11-22, BACKLOG 251): the rulebook's, as the show's stats,
// Their numbers and a castaway's story name it (cast-stats.ts statDefs): "Won the Immunity challenge", never the game format's
// older "Individual immunity win" on one screen and the rulebook's on the next. Display only. A game's format keeps its own labels
// (rulebook-compile.js keeps the base's, so recorded answers and the research that reads them mean what they always did); a
// moment the rulebook doesn't name (a couch's own) keeps the format's.

type Format = ReturnType<typeof StateLogic.formatOf>;
const memo = new WeakMap<object, Map<string, string>>();

function namesOf(format: Format): Map<string, string> {
  const hit = memo.get(format);
  if (hit) return hit;
  const names = new Map<string, string>(format.events.map((e: { id: string; label?: string }) => [e.id, e.label ?? e.id]));
  try {
    const book = rulebookFor(format.id, format.data);
    for (const m of momentsFor(book.blocks)) {
      const id = book.aliases?.events?.[m.id] ?? m.id;
      if (names.has(id) && m.label) names.set(id, m.label);
    }
  } catch {
    // A format no rulebook reads: its own labels.
  }
  // A season nobody wins just ends ("Season Ends"), and somebody who was there at it finished it, as the show's own pages say (part-rules.ts wayRules).
  const { endgameExitMethods: ends = [], winnerExitMethod: win } = format as { endgameExitMethods?: string[]; winnerExitMethod?: string | null };
  if (win == null && ends.length === 1) for (const [id, label] of names) if (label === ends[0]) names.set(id, FINISHED_IT);
  memo.set(format, names);
  return names;
}

/** A moment's name in the show's words, by its event type. */
export function momentName(state: LeagueState, type: string): string {
  return namesOf(StateLogic.formatOf(state)).get(type) ?? type;
}

/** The same, for many: a lookup made once for a state. */
export function momentNamer(state: LeagueState): (type: string) => string {
  const names = namesOf(StateLogic.formatOf(state));
  return (type) => names.get(type) ?? type;
}

/** One night of a moment in plain words, by its name: "Got votes and stayed", "Struggled to complete a detour" (stats/plain.ts). */
export const plainMoment = (label: string) => plainStat(label.replace(/^received votes at .+ and survived$/i, "Got votes and stayed").replace(/^zero votes at .+$/i, "Got no votes"));

/** What somebody came where in, by the name of a result that says it ("Place in the Pit Stop", "First in the Pit Stop": "in the Pit Stop"). A game has
 *  its rules' names for its results and not the rules themselves. */
const placedIn = (label: string) => /^place (in|at|on) (.+)$/i.exec(label);
const rankedIn = (label: string) => /^(?:first|second|third|last|2nd|3rd) (?:in|at|on) (.+)$/i.exec(label)?.[1].toLowerCase();

/**
 * Somebody's night as a game's own pages say it, a line for each thing they did, in the words the episode's cards have (docs/design-round/
 * every-show.md): what they scored ("Scored 28", never "Each point at the Judges' Total"), where they came ("4th in the Pit Stop"), the rest as a
 * person says it (stats/plain.ts). Null for what another line says already: a place, where they came first or last in it.
 */
export function nightSays(state: LeagueState): (evs: readonly { type: string; units?: number | null }[]) => (string | null)[] {
  const names = namesOf(StateLogic.formatOf(state));
  return (evs) => {
    const told = new Set(evs.map((e) => rankedIn(names.get(e.type) ?? "")));
    return evs.map((e) => {
      const label = names.get(e.type);
      if (!label) return e.type;
      const at = placedIn(label);
      if (at) return e.units && !told.has(at[2].toLowerCase()) ? `${nth(e.units)} ${at[1]} ${at[2]}` : null;
      return scoredAt(label) && e.units != null ? `Scored ${Math.round(e.units * 10) / 10}` : plainMoment(label);
    });
  };
}

/** Whether a result is where somebody came, whose number is their place: never a thing they did so many times. */
export function isPlace(state: LeagueState): (type: string) => boolean {
  const names = namesOf(StateLogic.formatOf(state));
  return (type) => !!placedIn(names.get(type) ?? "");
}
