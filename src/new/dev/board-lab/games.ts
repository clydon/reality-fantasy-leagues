// The lab's games, each made by the catalogue itself (start-gallery): nothing here says what a game's settings are.
import * as C from "@/lib/game/start-gallery/index.js";
import * as SP from "@/lib/game/start-gallery/sports.js";
import { pageCtx } from "@/lib/game/capability-rows";
import { sportPageContext } from "@/lib/sports/page";
import type { BoardSeason as Season, Spec } from "@/lib/game/game-board";

/* eslint-disable @typescript-eslint/no-explicit-any -- the lab reads the catalogue loosely */
const part = (w: string) => ({ singular: w, plural: `${w}s` });
const showPage = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 5, pool: 21 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } } as any;
const nflPage = { ...sportPageContext("football/nfl", { part: part("week") }), couch: 8, pool: 344 } as any;
export const SHOW_PG = C.pageFacts(showPage, { show: "Survivor" });
/** What a part's sheet reads the season and the couch from (board/sheet.tsx), for a show's game and a sport's. */
export const PAGES = { show: showPage, sport: nflPage };
export const SHOW: Season = { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" };
export const NFL: Season = { part: "week", parts: "weeks", total: 17, next: 12, end: null };

const show = (id: string) => C.baseSpec(C.baseById(id)!, { from: 1, to: null }, SHOW_PG) as Spec;
const nfl = (id: string) => (SP as any).sportSpec((SP as any).sportBase(id), "football/nfl") as Spec;
const on = (s: Spec, id: string, ...sets: [string, unknown][]) => sets.reduce((x: Spec, [k, v]) => C.setControl(x, id, k, v, SHOW_PG), C.applyChange(s, id, SHOW_PG)) as Spec;

/** One night's own, held to one game or one episode. */
export const TONIGHT: Season = { part: "game", parts: "games", total: 4, next: 1, end: null };
export const nightDraft = (sport: boolean): Spec => {
  const s: Spec = sport ? (SP as any).sportSpec((SP as any).sportBase("sp-game-draft"), "football/nfl") : show("outlast");
  return { ...s, get: { ...s.get, each: 3 } };
};

export interface LabGame {
  id: string;
  name: string;
  sport?: boolean;
  /** A sport's, where it isn't the NFL's. */
  league?: string;
  spec: () => Spec;
  /** Where it isn't the lab's own: its season, how many are in it, and what its sheets read. */
  se?: Season;
  crowd?: number;
  page?: any;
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

const BIG = { ctx: { ...showPage.ctx, couch: 12, pool: 24 }, pack: { episodes: { total: 30, aired: 16, next: { number: 17 } } } } as any;
const BIG_PG = C.pageFacts(BIG, { show: "Survivor" });
const LONG: Season = { part: "episode", parts: "episodes", total: 30, next: 17, end: "finale" };
const set = (s: Spec, pg: any, ...sets: [string, string, unknown][]) => sets.reduce((x: Spec, [id, k, v]) => C.setControl((C.changeById(id) as any).on(x, pg) ? x : C.applyChange(x, id, pg), id, k, v, pg), s) as Spec;
const of = (league: string, id = "sp-league") => (SP as any).sportSpec((SP as any).sportBase(id, league) ?? (SP as any).sportBase(id), league) as Spec;
const LONG_ASKS = ["Who wins the individual immunity challenge?", "Does anybody find a hidden immunity idol?", "Which tribe goes to Tribal Council?", "Is an advantage played before the vote?", "Who gets the most votes against them?", "Does somebody quit?", "Who sits out of the reward challenge?", "Is there a tie?", "Who says it first?", "Does it rain?", "Who's in the last shot?", "Who gets the next one right?"];
/** The far ends of what a game can be: nothing may be cut off, run together or leave the phone. */
export const FAR: LabGame[] = [
  { id: "far-team", name: "The Tuesday Night Couch Championship", se: LONG, crowd: 12, page: BIG, spec: () => set(C.baseSpec(C.baseById("h2h")!, { from: 1, to: null }, BIG_PG) as Spec, BIG_PG, ["size", "each", 9], ["size", "n", 8], ["size", "each", 14], ["matchups", "playoffs", 8], ["captain", "times", 1.5]) },
  { id: "far-best", name: "Best ball", se: LONG, crowd: 12, page: BIG, spec: () => ({ ...(show("bestball") as object), get: { by: "draft", each: 14, order: "blind", own: "shared" }, count: { best: 5 } }) },
  { id: "far-all", name: "Outlast", crowd: 2, spec: () => ({ ...(show("outlast") as object), get: { by: "draft", each: 10, order: "snake", own: "exclusive" } }) },
  { id: "far-picks", name: "Weekly picks", spec: () => ({ ...(show("picks") as object), get: { by: "pick", each: 8 } }) },
  { id: "far-asks", name: "Prediction sheet", crowd: 100, spec: () => ({ ...(show("sheet") as object), ask: LONG_ASKS.map((ask, i) => ({ id: `q${i}`, ask, answer: i % 2 ? "yesNo" : "person", points: i === 3 ? 100 : i + 1, asked: "each", settle: { by: "results", take: "out" } })) }) },
  { id: "far-bank", name: "Betting pool", crowd: 40, spec: () => set(show("bank"), SHOW_PG, ["bank", "start", 10000], ["bank", "bonus", 1000]) },
  { id: "far-stages", name: "A season of mini-games", se: LONG, spec: () => ({ stages: ["Before the swap", "New tribes", "The merge", "Everybody for themselves", "The final six", "The finale"].map((name, i) => ({ id: `s${i}`, name, game: show("outlast") })), overall: { by: "wins" } }) },
  { id: "far-lives", name: "Last one standing", crowd: 100, spec: () => set(show("lives"), SHOW_PG, ["standing", "lives", 5], ["standing", "buyback", 3]) },
  { id: "far-cap", name: "Salary cap", spec: () => ({ ...(show("cap") as object), get: { by: "draft", each: 13, order: "blind", own: "shared", budget: { total: 1000 } }, count: { start: 7 } }) },
  { id: "far-roles", name: "Secret Traitors", crowd: 12, spec: () => set(set(show("traitors"), BIG_PG, ["traitors", "count", 5]), BIG_PG) },
  { id: "far-mlb", name: "Summer League", sport: true, league: "baseball/mlb", se: { part: "week", parts: "weeks", total: 26, next: 11, end: null }, crowd: 12, spec: () => of("baseball/mlb") },
  { id: "far-nba", name: "Winter League", sport: true, league: "basketball/nba", se: { part: "week", parts: "weeks", total: 24, next: 10, end: null }, spec: () => of("basketball/nba") },
  { id: "far-nhl", name: "Ice League", sport: true, league: "hockey/nhl", se: { part: "week", parts: "weeks", total: 25, next: 12, end: null }, spec: () => of("hockey/nhl") },
  { id: "far-daily", name: "Every game", sport: true, se: { part: "game", parts: "games", total: 162, next: 71, end: null }, spec: () => nfl("sp-pickem") },
];
