// An exit in words (release 1.2; the user, on Survivor 51's finale: "Devin, Eric, and Sharonda are never 'out'. They were final 3.
// Sharonda won."). Someone who leaves during the season is out; reaching the end is a place, never Out: the winner won, the other
// finalists finished where they did. Which is which is the format's (its end-of-game exits, from the rulebook's waysOut `means`:
// finalist, winner, ending; selectors.ts finishOf and isKnockedOut), never a show's words typed here. One rule for every surface that
// tags an exit (Tonight's last episode, an episode's page, the reveal) and for the bell's line.
import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";
import { finishOf } from "./selectors";

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

export type ExitTone = "won" | "final" | "out";

/**
 * An exit's tag: Won (the good colour) for the winner, a finalist's place ("2nd", a quiet tag), Out (Live Red) only for someone knocked
 * out. `finish` is the engine's (finishOf); a face made before it carried one goes by `knocked` and its place, as the episode page did.
 */
export function exitTag(c: { knocked: boolean; place: number | null; finish?: "won" | "final" | null }): { word: string; tone: ExitTone } {
  const finish = c.finish !== undefined ? c.finish : c.knocked ? null : c.place === 1 ? "won" : "final";
  if (finish === "won") return { word: "Won", tone: "won" };
  if (finish === "final" || !c.knocked) return { word: c.place ? ordinal(c.place) : "Finalist", tone: "final" };
  return { word: "Out", tone: "out" };
}

const andList = (a: string[]) => (a.length <= 1 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const some = (names: string[]) => (names.length > 2 ? `${names.length} people` : andList(names));

/**
 * An episode's exits as the bell says them: "Cristian went home", "3 people went home", "Nobody went home"; at the end, "Sharonda won"
 * (whoever went home beside the winner is said in the episode itself), or the finalists "made the final" where the episode ended with no
 * winner yet. A finalist never "went home". Somebody who came back into the game that night is said with it (docs/PLAN-returns.md): "Ada came
 * back · Cal went home", and on a night nobody went, alone.
 */
export function exitLine(state: LeagueState, ep: LeagueState["episodes"][number]): string {
  // As each of them left that night, whatever came of them since.
  const people = ep.events.flatMap((ev) => {
    const c = StateLogic.getCastaway(state, ev.castawayId);
    return c ? [{ ...c, status: "eliminated" as const, exitMethod: ev.method }] : [];
  });
  const winner = people.find((c) => finishOf(state, c) === "won");
  if (winner) return `${winner.name} won`;
  const gone = people.filter((c) => !finishOf(state, c)).map((c) => c.name);
  const back = (ep.returns ?? []).flatMap((r) => StateLogic.getCastaway(state, r.castawayId)?.name ?? []);
  if (back.length) return [`${some(back)} came back`, gone.length ? `${some(gone)} went home` : null].filter(Boolean).join(" · ");
  if (gone.length) return `${some(gone)} went home`;
  const final = people.map((c) => c.name);
  return final.length ? `${some(final)} made the final` : "Nobody went home";
}
