// The lab's games, each made by the catalogue itself (start-gallery): nothing here says what a game's settings are.
import * as C from "@/lib/game/start-gallery/index.js";
import * as SP from "@/lib/game/start-gallery/sports.js";
import { pageCtx } from "@/lib/game/capability-rows";
import { sportPageContext } from "@/lib/sports/page";
import type { Season, Spec } from "./board";

/* eslint-disable @typescript-eslint/no-explicit-any -- the lab reads the catalogue loosely */
const part = (w: string) => ({ singular: w, plural: `${w}s` });
const showPage = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 5, pool: 21 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } } as any;
export const SHOW_PG = C.pageFacts(showPage, { show: "Survivor" });
export const NFL_PG = C.pageFacts({ ...sportPageContext("football/nfl", { part: part("week") }), couch: 8, pool: 344 } as any, {});
export const SHOW: Season = { part: "episode", total: 13, next: 8, end: "finale" };
export const NFL: Season = { part: "week", total: 17, next: 12, end: "last week" };

const show = (id: string) => C.baseSpec(C.baseById(id)!, { from: 1, to: null }, SHOW_PG) as Spec;
const nfl = (id: string) => (SP as any).sportSpec((SP as any).sportBase(id), "football/nfl") as Spec;
const on = (s: Spec, id: string, ...sets: [string, unknown][]) => sets.reduce((x: Spec, [k, v]) => C.setControl(x, id, k, v, SHOW_PG), C.applyChange(s, id, SHOW_PG)) as Spec;

/** One night's own, held to one game or one episode. */
export const TONIGHT: Season = { part: "game", total: 4, next: 1, end: "final whistle" };
export const nightDraft = (sport: boolean): Spec => {
  const s: Spec = sport ? (SP as any).sportSpec((SP as any).sportBase("sp-game-draft"), "football/nfl") : show("outlast");
  return { ...s, get: { ...s.get, each: 3 } };
};

export interface LabGame {
  id: string;
  name: string;
  sport?: boolean;
  spec: () => Spec;
}
/** What a couch might have going, and the odd ones: each kind of thing you hold, each way to win. */
export const GAMES: LabGame[] = [
  { id: "league", name: "Fantasy league", spec: () => on(show("h2h"), "captain", ["times", 2]) },
  { id: "outlast", name: "Couch Cup", spec: () => show("outlast") },
  { id: "lives", name: "Last one standing", spec: () => on(show("lives"), "standing", ["lives", 3]) },
  { id: "bank", name: "Betting pool", spec: () => show("bank") },
  { id: "sheet", name: "Three guesses", spec: () => show("sheet") },
  { id: "traitors", name: "Secret Traitors", spec: () => show("traitors") },
  { id: "guillotine", name: "Guillotine", spec: () => show("guillotine") },
  { id: "bestball", name: "Best ball", spec: () => show("bestball") },
  { id: "auction", name: "Auction draft", spec: () => show("auction") },
  { id: "cap", name: "Salary cap", spec: () => show("cap") },
  { id: "hat", name: "Out of a hat", spec: () => show("hat") },
  { id: "race", name: "Race to 50", spec: () => show("race") },
  { id: "teams", name: "Team battle", spec: () => show("teams") },
  { id: "pool", name: "Survival pool", spec: () => show("pool") },
  { id: "picks", name: "Weekly picks", spec: () => show("picks") },
  { id: "objectives", name: "Objectives", spec: () => show("objectives") },
  { id: "confidence", name: "Confidence picks", spec: () => show("confidence") },
  { id: "seasonpred", name: "Season predictions", spec: () => show("seasonpred") },
  { id: "bootorder", name: "Boot order", spec: () => show("bootorder") },
  { id: "coop", name: "Together", spec: () => show("coop") },
  { id: "majority", name: "Read each other", spec: () => show("majority") },
  { id: "host", name: "Rotating host", spec: () => show("host") },
  { id: "market", name: "Stock market", spec: () => show("market") },
  { id: "bounty", name: "Bounty hunters", spec: () => show("bounty") },
  { id: "halves", name: "Two halves", spec: () => show("halves") },
  { id: "nfl", name: "Sunday League", sport: true, spec: () => nfl("sp-league") },
  { id: "pickem", name: "Pick’em", sport: true, spec: () => nfl("sp-pickem") },
  { id: "nflconf", name: "Confidence pool", sport: true, spec: () => nfl("sp-confidence") },
  { id: "nflweeks", name: "Weekly high score", sport: true, spec: () => nfl("sp-weeks") },
];
