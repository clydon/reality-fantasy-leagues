import { toldAt } from "./formats/told.js";
import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

// What a change the show sprang partway through means for one game (docs/SHOW-GAPS.md row 26), said to its players as they get to it, and never
// before: what it scores there, and what somebody back in the game is worth. From the game's own rules and points, never its type's name. Pure;
// tests/told-from.test.js.

interface Change {
  fromEpisode: number;
  ops: { op: string; block?: string; value?: unknown }[];
}
type Data = { events?: { id: string; label: string }[]; told?: unknown[] } | null | undefined;

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);
const and = (a: string[]) => (a.length < 2 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);

/** A line on what it means for the game, or null where it changes nothing anybody'd notice. `game`: its name, where the line has to say it. */
export function meansFor(state: LeagueState, game: string | null, compiled: unknown, change: Change): string | null {
  const data = compiled as Data;
  const had = new Set((toldAt(data, change.fromEpisode - 1)?.events ?? []).map((e) => e.id));
  const pieces = StateLogic.piecesOf(state) as { scores?: string; hasActiveRoster?: boolean; hasPicks?: boolean };
  const get = (StateLogic.gameOf(state) as { get: { by: string } }).get.by;
  // The moments it brought, by what they're worth here, the most first.
  const new_ = had.size
    ? (toldAt(data, change.fromEpisode)?.events ?? [])
        .filter((e) => !had.has(e.id))
        .map((e) => ({ label: e.label, points: StateLogic.ActiveRosterLogic.pointsFor(state, e.id) }))
        .filter((e) => e.points)
        .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
    : [];
  const out: string[] = [];
  if (pieces.scores === "moments" && new_.length) out.push(`${and(new_.slice(0, 3).map((e) => `${e.label} (${signed(e.points)})`))} ${new_.length === 1 ? "counts" : "count"} from Episode ${change.fromEpisode}.`);
  const back = change.ops.some((o) => o.block === "twists" && (o.value as { type?: string; who?: string } | undefined)?.type === "comeback" && (o.value as { who?: string }).who === "peopleWhoLeft");
  if (back) {
    if (get === "pick") out.push("Somebody who’s back can be picked from the next episode.");
    else if (get === "draft") out.push(`Somebody who’s back is still on the team they were on, if nobody replaced them${pieces.hasActiveRoster ? ", and can start again" : ", and counts as still in"}.`);
  }
  if (!out.length) return null;
  return game ? `In ${game}: ${out.join(" ").replace(/^Somebody/, "somebody")}` : out.join(" ");
}
