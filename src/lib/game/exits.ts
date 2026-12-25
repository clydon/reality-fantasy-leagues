// An exit in words (release 1.2; the user, on Survivor 51's finale: "Devin, Eric, and Sharonda are never 'out'. They were final 3.
// Sharonda won."). Someone who leaves during the season is out; reaching the end is a place, never Out: the winner won, the other
// finalists finished where they did. Which is which is the format's (its end-of-game exits, from the rulebook's waysOut `means`:
// finalist, winner, ending; selectors.ts finishOf and isKnockedOut), never a show's words typed here. One rule for every surface that
// tags an exit (Tonight's last episode, an episode's page, the reveal: finished.ts exitTag) and for the bell's line.
import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";
import { finishThatNight, type Finish } from "./selectors";

export { exitTag, type Exited, type ExitTone } from "./finished";

const andList = (a: string[]) => (a.length <= 1 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const some = (names: string[]) => (names.length > 2 ? `${names.length} people` : andList(names));

/**
 * An episode's exits as the bell says them: "Cristian went home", "3 people went home", "Nobody went home"; at the end, "Sharonda won", or
 * both where two share it (whoever went home beside them is said in the episode itself), or the finalists "made the final" where the episode
 * ended with no winner yet. A finalist never "went home", and nobody there when a season nobody wins ended is a finalist. Somebody who came back
 * into the game that night is said with it (docs/PLAN-returns.md): "Ada came back · Cal went home", and on a night nobody went, alone.
 */
export function exitLine(state: LeagueState, ep: LeagueState["episodes"][number]): string {
  // As each of them left that night, whatever came of them since.
  const people = ep.events.flatMap((ev) => {
    const c = StateLogic.getCastaway(state, ev.castawayId);
    return c ? [{ ...c, status: "eliminated" as const, exitEpisodeId: ep.id, exitMethod: ev.method }] : [];
  });
  const as = (finish: Finish | null) => people.filter((c) => finishThatNight(state, c) === finish).map((c) => c.name);
  const [won, gone, final, end] = [as("won"), as(null), as("final"), as("end")];
  if (won.length) return `${some(won)} won`;
  const back = (ep.returns ?? []).flatMap((r) => StateLogic.getCastaway(state, r.castawayId)?.name ?? []);
  if (back.length) return [`${some(back)} came back`, gone.length ? `${some(gone)} went home` : null].filter(Boolean).join(" · ");
  if (gone.length) return `${some(gone)} went home`;
  if (final.length) return `${some(final)} made the final`;
  return end.length ? `${some(end)} finished the season` : "Nobody went home";
}
