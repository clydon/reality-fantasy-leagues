import { calledOf } from "./cast-name.js";
import type { MainBlock } from "./game-page/grammar";
import { matchOf, type MatchIn } from "./match-words";
import { LEVEL_WORDS, runWords, wonFinal } from "./playoff-runs";
export { matchOf, roundName, type MatchIn } from "./match-words";
import type { GamePage } from "./game-page/compile";
import { askedOnce, GLANCE, nothingIn, nothingYet, num, recordWords, seasonWinnerOf, TO_COME, YET, type GlanceDesign, type GlanceM } from "./glance";
export { bestWords } from "./glance";
import type { GameView } from "./game-view";
import { nextUp, whoAt } from "./next-up";
import { cutFact, cutRule, cutSide, type CutSide } from "./cut-stand";
import { NIGHT_ROWS, type NightRowDesign } from "./night-rows";
import { someNamed, teamNamed } from "./people-named";
import { levelWords, type Split } from "./level-split";
import { bestNightWords, nightsOf } from "./alone";
import { epName } from "./show-words";

// The game-type plan's composer (docs/PLAN-game-types.md, "The approach"; the catalog: docs/design-round/game-types-catalog.md, from
// tools/game-types/catalog.cjs). A game is drawn from modules, each modifier that changes what a player wants to see turning one on,
// at four sizes: G the glance line (a chip, the plate, the strip, the bell, the push), C the card (Tonight's closed card, the Games
// row, the watch along's row), E the expander (Tonight opened, the watch along's door, Scores) and F the full tab. `modulesOf` picks a
// game's modules from its compiled page and its lifecycle state: the lead (from how it ranks), yours, the answers or moments, the
// marks and the lifecycle card. Every view fills its slots from that list in one precedence: the move when due, then the lifecycle
// card, then the lead, then yours, then one mark. GLANCE and NIGHT_ROWS are the lead's C (`leadDesign`): what the built modules draw
// is unchanged. The words every view says a game in live here too, one grammar for all of them (`leadWords`, `lifeWords`,
// `heldWords`), so Tonight, the watch along, the Games sheet, Home, the bell and the reveal never say the same thing four ways.
// Pure: no React, no fetching; the server's reads (live-games.ts, the bell's lines) call it too. tests/modules.test.js checks the
// ids against the catalog and the words against the catalog's rules.

export type ModuleId =
  // How you win (one leads every game).
  | "points-race" | "streak" | "still-in" | "head-to-head" | "categories" | "weeks-won" | "race" | "co-op" | "worth" | "objectives" | "stages" | "teams"
  // What you hold.
  | "lineup" | "bench-left" | "best-ball" | "team-roster" | "fresh-picks" | "pool-pick" | "draft-board" | "budget" | "claims" | "point-why" | "player-scoring"
  // What you answer.
  | "answers" | "live-calls" | "stakes" | "bracket" | "live-line" | "slate" | "bank" | "payoff" | "season-calls" | "trivia"
  // Cards, boards and events.
  | "bingo" | "squares" | "events"
  // Marks on others.
  | "captain" | "multipliers" | "cut-line" | "group-slots" | "ownership" | "extras" | "used"
  // Lifecycle cards.
  | "before-start" | "draft-card" | "finale-card" | "end-card" | "archived";

export type ModuleGroup = "lead" | "yours" | "answers" | "moments" | "marks" | "life";
export type Size = "G" | "C" | "E" | "F";
/** A game's lifecycle, as the person looking at it has seen it: not started, its draft, mid-season, the finale next, won or ended,
 *  archived. */
export type LifeState = "before" | "draft" | "mid" | "final" | "end" | "archived";
export type ViewId = "page" | "tonight" | "wa" | "door" | "games" | "home" | "bell" | "reveal";

/**
 * A module: its group, and what draws it at each size on the redesign branch today (a component or function), or null where the
 * catalog designs it and nothing draws it yet (a lane fills it in when it builds that size). A `Record`, so a module without its four
 * sizes doesn't compile; tests/modules.test.js checks the ids are the catalog's.
 */
export interface ModuleDef {
  group: ModuleGroup;
  sizes: Record<Size, string | null>;
}

const at = (G: string | null, C: string | null, E: string | null, F: string | null): Record<Size, string | null> => ({ G, C, E, F });

export const MODULES: Record<ModuleId, ModuleDef> = {
  "points-race": { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Rail", "board.tsx Open (the rail and everyone)", "league-page.tsx Standings (the race over the rows, the grid); league-moments.tsx the Final's line") },
  streak: { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Rail (streak)", null, "league-page.tsx Standings (the ladder)") },
  "still-in": { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Rail (hearts)", null, "league-page.tsx Standings (hearts)") },
  "head-to-head": { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Pair", "board.tsx Open (matchups)", "league-page.tsx Matchup") },
  categories: { group: "lead", sizes: at("modules.ts leadWords", null, null, null) },
  "weeks-won": { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Tally", null, "league-page.tsx Standings") },
  race: { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Rail (the finish)", null, "league-page.tsx Standings") },
  "co-op": { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Hearts", null, "league-page.tsx The couch") },
  worth: { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Rail (worth)", null, null) },
  objectives: { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Rail", null, "league-page.tsx Standings") },
  stages: { group: "lead", sizes: at("modules.ts leadWords", "board.tsx Rail (the overall)", null, "score-stages.tsx") },
  teams: { group: "lead", sizes: at(null, null, null, "league-page.tsx Standings (teams)") },
  lineup: { group: "yours", sizes: at("glance.ts nowOf", "board.tsx Faces", "night.tsx the open card", "league-page.tsx My team") },
  "bench-left": { group: "yours", sizes: at(null, null, "league-page.tsx Scores (everyone's bench line)", "league-page.tsx Standings BenchSeason") },
  "best-ball": { group: "yours", sizes: at("modules.ts bestWords", "watch-overview.tsx YoursRow (counted)", null, "league-page.tsx My team (counted)") },
  "team-roster": { group: "yours", sizes: at("watch-overview.tsx YoursRow", "board.tsx Faces", null, "league-page.tsx My team") },
  "fresh-picks": { group: "yours", sizes: at("glance.ts nowOf", "board.tsx Faces", null, "league-page.tsx My picks") },
  "pool-pick": { group: "yours", sizes: at("glance.ts nowOf", "board.tsx Faces", null, "league-page.tsx My pick") },
  "draft-board": { group: "yours", sizes: at(null, null, null, "league-moments.tsx DraftBoard (while it's on)") },
  budget: { group: "yours", sizes: at(null, null, null, "league-moments.tsx the board's prices") },
  claims: { group: "yours", sizes: at("your-move.ts movesOf", "dock.tsx ReplaceRow", "replace/pick-someone.tsx", "replace/on-team.tsx, replace/came-in.tsx; a sport's, waivers.tsx") },
  "point-why": { group: "yours", sizes: at(null, null, "game-sheets.tsx the person sheet", "league-page.tsx Castaways") },
  // The user's ask of 2026-12-19 ~11:30 PM: each player's points split into scored-for, neutral and against (lane 2 builds it).
  "player-scoring": { group: "yours", sizes: at("league-page.tsx LineupEntry SplitLine", "people-look.tsx ScoreSpark", "face/card.tsx Nights", "face/card.tsx Nights") },
  answers: { group: "answers", sizes: at("glance.ts nowOf", "board.tsx Rail", null, "league-page.tsx My answers") },
  "live-calls": { group: "answers", sizes: at("watch-overview.tsx GameChips (Calls)", "watch-overview.tsx YoursRow (calls)", "calls.tsx", "calls.tsx") },
  stakes: { group: "answers", sizes: at(null, null, null, "league-page.tsx My answers") },
  bracket: { group: "answers", sizes: at(null, null, null, null) },
  "live-line": { group: "answers", sizes: at(null, null, null, "sports watch-yours.tsx") },
  slate: { group: "answers", sizes: at(null, null, null, "sports week page") },
  bank: { group: "answers", sizes: at("glance.ts nowOf", null, null, "league-page.tsx My bets") },
  payoff: { group: "answers", sizes: at(null, null, null, "rule-text.tsx") },
  "season-calls": { group: "answers", sizes: at(null, null, null, "league-moments.tsx FinalePanel") },
  trivia: { group: "answers", sizes: at(null, null, null, "trivia.tsx") },
  bingo: { group: "moments", sizes: at("glance.ts nowOf", "board.tsx Rail (lines)", null, "bingo.tsx") },
  squares: { group: "moments", sizes: at(null, null, null, null) },
  events: { group: "moments", sizes: at(null, null, null, "league-page.tsx header chips") },
  captain: { group: "marks", sizes: at(null, null, null, "league-page.tsx My team") },
  multipliers: { group: "marks", sizes: at(null, null, null, "league-page.tsx header chip") },
  "cut-line": { group: "marks", sizes: at("glance.ts standing", "board.tsx Rail (the cut)", null, "league-page.tsx Standings") },
  "group-slots": { group: "marks", sizes: at(null, null, null, "lineup-sheet.tsx") },
  ownership: { group: "marks", sizes: at(null, null, null, "league-page.tsx Castaways") },
  extras: { group: "marks", sizes: at(null, null, null, "league-page.tsx My pick") },
  used: { group: "marks", sizes: at(null, "board.tsx Faces", null, "league-page.tsx My pick") },
  "before-start": { group: "life", sizes: at("modules.ts lifeWords", "modules.ts lifeWords", null, "league-page.tsx the first look") },
  "draft-card": { group: "life", sizes: at("modules.ts lifeWords", "modules.ts lifeWords", null, "league-moments.tsx Draft") },
  "finale-card": { group: "life", sizes: at("modules.ts lifeWords", "modules.ts lifeWords", null, "league-moments.tsx FinalePanel") },
  "end-card": { group: "life", sizes: at("modules.ts lifeWords", "modules.ts lifeWords", null, "league-moments.tsx the Final tab") },
  archived: { group: "life", sizes: at("modules.ts lifeWords", "modules.ts lifeWords", null, "league-moments.tsx the Final tab, read-only") },
};

// ---------- which modules a game has ----------

type PageIn = Pick<GamePage, "main" | "rank" | "get" | "facts" | "places" | "questions">;
const has = (p: Pick<GamePage, "places">, place: string) => p.places.includes(place);

/** The module that says how a game is won (its rank, with the main blocks that bring their own: a race, objectives, stages). */
export function leadOf(page: Pick<GamePage, "main" | "rank" | "facts"> & Partial<Pick<GamePage, "places">>): ModuleId {
  if (page.main === "race" || page.facts.raceTo) return "race";
  if (page.main === "stages" || page.rank === "overall") return "stages";
  if (page.main === "objectives") return "objectives";
  switch (page.rank) {
    case "streak":
      return "streak";
    case "standing":
      return "still-in";
    case "matchups":
      return "head-to-head";
    case "categories":
    case "roto":
      return "categories";
    case "weeks":
      return "weeks-won";
    case "worth":
      return "worth";
    case "coop":
      return "co-op";
    default:
      return page.facts.teams ? "teams" : "points-race";
  }
}

/** The lead's card as Tonight's board and the Games tab draw it today: GLANCE and NIGHT_ROWS, by the page's main block. */
export const leadDesign = (main: MainBlock): { glance: GlanceDesign; night: NightRowDesign } => ({ glance: GLANCE[main] ?? GLANCE.ballot, night: NIGHT_ROWS[main] ?? NIGHT_ROWS.ballot });

export interface GameModules {
  lead: ModuleId;
  yours: ModuleId[];
  /** What it asks (questions, calls, bets) or carries (a card, a board, the season's events). */
  answers: ModuleId[];
  moments: ModuleId[];
  /** The marks a card may carry, in the one-mark order: double points, the cut, extras, captain; the rest after. */
  marks: ModuleId[];
  /** The lifecycle card for the state, in the lead's place; null mid-season. */
  life: ModuleId | null;
}

const LIFE_CARD: Record<LifeState, ModuleId | null> = { before: "before-start", draft: "draft-card", mid: null, final: "finale-card", end: "end-card", archived: "archived" };

/** A game's modules, from its compiled page and its lifecycle state. */
export function modulesOf(page: PageIn, life: LifeState): GameModules {
  const f = page.facts;
  const yours: ModuleId[] = [];
  const get = page.get;
  if (get === "draft" || has(page, "move:draft") || has(page, "move:blind") || has(page, "move:auction")) yours.push("draft-board");
  if (has(page, "table:budget")) yours.push("budget");
  if (f.start) yours.push("lineup", "bench-left");
  else if (has(page, "badge:counted")) yours.push("best-ball");
  else if (page.main === "team" || page.main === "race" || page.main === "worth" || f.scoreBy === "place") yours.push("team-roster");
  if (page.main === "ladder") yours.push("pool-pick");
  else if (page.main === "picks") yours.push("fresh-picks");
  if (has(page, "move:waivers")) yours.push("claims");
  if (f.scoreBy === "moments" || f.scoreBy === "stats" || f.scoreBy === "place") yours.push("point-why");
  if ((f.scoreBy === "moments" || f.scoreBy === "stats") && (f.start || yours.includes("team-roster") || yours.includes("best-ball"))) yours.push("player-scoring");
  const answers: ModuleId[] = [];
  if (page.main === "slate") answers.push("slate");
  if (page.questions.length) answers.push(page.questions.some((q) => q.lock === "finale" || q.section === "season") ? "season-calls" : "answers");
  if (f.bank != null) answers.push("bank");
  if (page.questions.some((q) => q.riders.some((r) => r.kind === "rank" || r.kind === "stake"))) answers.push("stakes");
  if (page.questions.some((q) => q.riders.some((r) => r.kind === "share" || r.kind === "rollover" || r.kind === "majority" || r.kind === "beat" || r.kind === "double"))) answers.push("payoff");
  const moments: ModuleId[] = [];
  if (page.main === "card") moments.push("bingo");
  if (page.main === "board") moments.push("squares");
  if (has(page, "event:change") || has(page, "event:roles") || has(page, "event:twist") || has(page, "badge:bounty")) moments.push("events");
  const marks: ModuleId[] = [];
  if (f.times || has(page, "event:times")) marks.push("multipliers");
  if (f.cut || has(page, "table:cut")) marks.push("cut-line");
  if (f.mulligans || f.buyback || has(page, "move:second") || has(page, "badge:times")) marks.push("extras");
  if (f.captainTimes || has(page, "badge:captain")) marks.push("captain");
  if (has(page, "badge:group")) marks.push("group-slots");
  if (has(page, "badge:used")) marks.push("used");
  if (has(page, "badge:taken") || has(page, "line")) marks.push("ownership");
  return { lead: leadOf(page), yours, answers, moments, marks, life: LIFE_CARD[life] };
}

/** Where a game is in its life, for the person looking (their copy: `over` and `through` are as far as they've seen). The finale is the
 *  episode before the season's last has been seen and the last hasn't; `seasonLast` is the show's (its episode count), when known. */
export function lifeOf(g: { archived?: boolean | null; over?: boolean; drafting?: boolean; pace?: { draft?: string | null } | null; from?: number | null; through: number; table?: { length: number } | null; last?: number | null }, seasonLast?: number | null): LifeState {
  if (g.archived) return "archived";
  if (g.over) return "end";
  if (g.drafting || g.pace?.draft) return "draft";
  if (g.from == null || g.through < g.from) return "before";
  const last = g.last ?? seasonLast ?? null;
  if (last != null && g.through === last - 1) return "final";
  return "mid";
}

// ---------- the words ----------

/** One seat as every view's words read it: its place, its value in the game's own measure, whether it's you. */
export interface Seat {
  name: string;
  place: number;
  /** The game's own measure: points, a streak, weeks won, worth, wins (with ties as halves). */
  value: number;
  you: boolean;
  out?: boolean;
  /** A pool's lives left; null without lives. */
  lives?: number | null;
  record?: { wins: number; losses: number; ties: number } | null;
  /** Couch teams: the seat's team and its points (its place is the team's); absent in any other game. */
  side?: { id: string; points: number } | null;
  /** Level with the next seat down, and what put this one above (level-split.ts). */
  split?: Split | null;
  /** Nobody else in the game (game-view.ts TableRow `alone`): its yardstick, null for none; absent with anyone beside them. */
  alone?: string | null;
}

export interface LeadIn {
  lead: ModuleId;
  seats: Seat[];
  /** A race's finish. */
  raceTo?: number | null;
  /** Head to head: this week's opponent by name, and tonight's score while it plays at your mark. */
  next?: string | null;
  live?: { you: number; them: number } | null;
  /** The last matchup's result (between episodes, the chip says it). */
  result?: "win" | "loss" | "tie" | null;
  /** Head to head as your seat stands (matchOf): the episode you sit out, the playoffs' round, out of them, the last game's words. */
  match?: MatchIn | null;
  /** The couch's shared lives (co-op). */
  coop?: { lives: number; result?: "won" | "lost" | null } | null;
  /** A bingo game's values are lines; a bank's are its own number (lane 7 part 6: "Bank 880 · 380 ahead of Riley"); roto's are roto
   *  points (lane 6 S4). */
  unit?: "points" | "lines" | "worth" | "roto" | "calls" | "bank";
  /** The show's word for an episode, one and many (a game won by episodes won says it): "episode", "episodes" when left out. */
  parts?: [string, string];
  /** A cut to come (a guillotine), your side of it as the page reads it (glance.ts): whether the next cut takes you, and by how much
   *  you're safe or short. The page's plate says "At risk · 1 point from safe"; every view says the same, never "Still in · 2 left". */
  cut?: CutSide | null;
  /** Said during the episode (the watch along, lane 7 part 4): tonight's news before last week's, so head to head's fact on a bye is
   *  "You sit out Ep 6", never the loss that came before it. */
  tonight?: boolean;
  /** Head to head's final being played without you (lane 7 part 11): "The final: Alex 3, Jordan 1.5", beside the chip "Out". */
  finalNow?: string | null;
  /** All it asks is asked once and settled at the end (glance.ts askedOnce). */
  once?: boolean;
  /** They all start with something (a bank), so level is nothing yet. */
  held?: boolean;
}

/**
 * A game won by weeks won on the reveal's game slide (lane 6 part 50): who won the episode is the change ("You won the week", "Ann won
 * the week", "You and Ann tied for the week"; a show's "episode"), the season in its weeks under it ("1st · 3 weeks won · Bo has 1", "2nd ·
 * 1 week won · Ann has 3"), never "Still 1st" over a points gap. `part`: the show's word for an episode, one and many. Null with nobody
 * marked the winner (an episode nobody scored in).
 */
export function weeksRevealWords(t: { rows: { playerId: string; name: string; you: boolean; after: { place: number }; weeks?: { after: number } | null }[]; won?: string[] }, part: [string, string] = ["episode", "episodes"]): { big: string; fact: string } | null {
  const won = t.rows.filter((r) => t.won?.includes(r.playerId));
  if (!won.length) return null;
  const you = won.some((r) => r.you);
  const them = won.filter((r) => !r.you).map((r) => first(r.name));
  const names = (xs: string[]) => (xs.length > 2 ? `${xs[0]} and ${xs.length - 1} others` : xs.join(" and "));
  const big = you ? (them.length ? `You and ${names(them)} tied for the ${part[0]}` : `You won the ${part[0]}`) : them.length > 1 ? `${names(them)} tied for the ${part[0]}` : `${them[0]} won the ${part[0]}`;
  const seats = t.rows.map((r) => ({ name: r.name, place: r.after.place, value: r.weeks?.after ?? 0, you: r.you }));
  const w = leadWords({ lead: "weeks-won", parts: [part[0], part[1]], seats });
  return { big, fact: t.rows.some((r) => r.you) ? w.line : w.watcher };
}

/** A playoff round inside a sentence: "the semifinal", "Round 1", a sport's own name for its last one ("the championship": game-glance.ts matchLead). */
const roundIn = (r: string) => (/^Round/.test(r) ? r : `the ${r.replace(/^the /i, "").toLowerCase()}`);

/** " by 2", or what split a playoff game level on points: the better season (lane 7 part 11: "on the tiebreak" named no rule; only the
 *  playoffs have one). */
const byWords = (l: { by: number }, amount: (n: number) => string) => (l.by !== 0 ? ` by ${amount(l.by)}` : ` on the ${LEVEL_WORDS}`);

/** Your last head-to-head game in words, for the reveal's game slide: "You lost to Riley by 2", "You beat Riley by 3", "You and Riley
 *  tied", "You beat the middle by 2"; the playoffs' round leads ("Semifinal · you beat Jordan by 4"). Picks right (lane 6 part 52, the
 *  Head-to-head pick'em) say the count, never a margin read as points: "You beat Sam 6 right to 4". Null before any game's played. */
export function matchLastWords(m: MatchIn | null | undefined): string | null {
  const l = m?.last;
  if (!l || !l.result) return null;
  const who = l.vs ? first(l.vs) : "the middle";
  // The margin bare, as Matchup's ink says it ("Riley won by 2").
  // Picks right: the count as one phrase, no dot (the reveal sets it big over two lines: "YOU BEAT SAM / 6 RIGHT TO 4"; a dot began line 2).
  const count = m?.right && l.points != null && l.theirs != null ? ` ${n1(l.points)} right to ${n1(l.theirs)}` : null;
  const how = count ?? byWords(l, n1);
  const words = l.result === "win" ? `You beat ${who}${how}` : l.result === "loss" ? `You lost to ${who}${how}` : l.vs ? `You and ${who} tied${count ?? ""}` : "You tied the middle";
  return l.round ? `${l.round} · ${words.charAt(0).toLowerCase()}${words.slice(1)}` : words;
}

const cap1 = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** An episode by the show's word for one ("Ep 6"; a sport's "Wk 6"). */
const epTag = (parts?: [string, string]) => (n: number) => epName({ episode: cap1(parts?.[0] ?? "episode") }, n, "tag");
export const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
const n1 = num;
const first = (s: string) => String(s ?? "").split(" ")[0];
/**
 * A sport's last week on the reveal, its end slide next (lane 6 part 62: "You won the season · 169.8 points ahead of Bo" on both): what the
 * week itself came to for you ("215.2 points" over "The most this week"; "Bo had the most this week, 230"). Null for a watcher.
 */
export function lastWeekWords(rows: { name: string; you: boolean; before: { total: number }; after: { total: number } }[], word = "week"): { big: string; fact: string } | null {
  const of = rows.map((r) => ({ ...r, got: Math.round((r.after.total - r.before.total) * 10) / 10 }));
  const me = of.find((r) => r.you);
  if (!me || of.length < 2) return null;
  const top = Math.max(...of.map((r) => r.got));
  const most = of.filter((r) => r.got === top);
  const them = most.filter((r) => !r.you).map((r) => first(r.name));
  const names = them.length > 1 ? `${them.slice(0, -1).join(", ")} and ${them.at(-1)}` : them[0];
  return { big: amountOf(me.got), fact: me.got === top ? (them.length ? `Level with ${names} for the most this ${word}` : `The most this ${word}`) : `${names} had the most this ${word}, ${n1(top)}` };
}

/** "1 point", "2.5 points", "1 line" (always the word, never "pts"). */
export function amountOf(n: number, unit: LeadIn["unit"] = "points"): string {
  if (unit === "worth") return `$${n1(n)}`;
  // A bank's number is its own unit: "380 ahead of Riley" beside "Bank 880".
  if (unit === "bank") return n1(Math.round(n));
  const one = unit === "lines" ? "line" : unit === "roto" ? "roto point" : unit === "calls" ? "right call" : "point";
  return `${n1(n)} ${Math.abs(n) === 1 ? one : `${one}s`}`;
}
/** "Tied 2nd" / "2nd": a place in words (never "T2"). */
export const placeWords = (place: number, tied: boolean) => `${tied ? "Tied " : ""}${ordinal(place)}`;

const record = (r: Seat["record"]) => {
  return r ? recordWords(r) : "no games yet";
};
export const andList = (xs: string[]) => (xs.length <= 1 ? xs.join("") : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs[0]} and ${xs.length - 1} more`);

/** The most letters a glance row's fact holds on one line at 390 beside its chip (13.5 px, Inter). */
export const FACT_ROOM = 40;
/** "With Riley · <lead>" / "With Riley and Sam · <lead>" (against the chip's "Tied 1st") while it keeps to FACT_ROOM, else the lead alone: a tie is said with names or not at
 *  all (lane 7 part 6: "tied with 2 others" named nobody). With no lead, the tie is the fact ("With Riley and 2 more"). The chip beside
 *  it says the shared place ("Tied 1st"), so the fact names who, never "tied" again (the main session, 2026-12-20: "Tied 1st · Tied
 *  with Alex" says tied twice; part 34: a chip said "1st" over a row saying the place is shared). */
function tieAfter(lead: string | null, names: string[]): string {
  if (!names.length) return lead ?? "";
  const named = `With ${andList(names)}`;
  if (!lead) return named;
  return `${named} · ${lead}`.length <= FACT_ROOM ? `${named} · ${lead}` : lead;
}

export interface LeadWords {
  /** G: the glance line, one grammar for every lead: [place in words] · [gap with its unit] [behind or ahead of] [name]. */
  line: string;
  /** The chip form: a word of the game goes over it ("2nd", "Up 3", "2 lives", "8 to go"). */
  chip: string;
  /** A watcher's line (nobody ringed): who leads and by how much. */
  watcher: string;
  /** The fact: the line less its place, for beside a chip that says it ("Tied with Riley · 1 point behind Jordan"): a place is said
   *  once in a view. A watcher's is their line. */
  fact: string;
  /** Couch teams: the gap by name ("4.5 points behind Jordan and Riley"), for a line whose front is a mark ("Ep 6 counts double"). */
  gap?: string;
  /** You can't score any more: how your season went, for a row whose column keeps your place ("Out in the semifinal", "Out of lives · 3
   *  still in": cardWords, lane 7 part 12); the chip alone says "Out". */
  gone?: string;
  /** Nobody's in a place yet (glance.ts nothingYet): no chip, and what's said instead. */
  yet?: boolean;
}

/** The lead's words at the glance size, for you (or a watcher when no seat is yours). */
export function leadWords(x: LeadIn): LeadWords {
  const w = leadForms(x);
  return { ...w, fact: w.fact ?? factOf(w.line) };
}

/** A line less its leading place: "Tied 2nd · 1 point behind Jordan" → "Tied · 1 point behind Jordan" is never said; the tie is said
 *  with whom by the lead's own `fact` where it has one. A line with no place (co-op, head to head live) is its own fact. */
const factOf = (line: string) => {
  const m = /^(?:Tied )?\d+(?:st|nd|rd|th)(?: · | with )?(.*)$/.exec(line);
  if (!m) return line;
  const rest = m[1];
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : line;
};

function leadForms(x: LeadIn): Omit<LeadWords, "fact"> & { fact?: string } {
  const unit = x.unit ?? "points";
  const ep = epTag(x.parts);
  const seats = [...x.seats].sort((a, b) => a.place - b.place || b.value - a.value);
  const live = seats.filter((s) => !s.out);
  const leader = seats[0] ?? null;
  const you = seats.find((s) => s.you) ?? null;
  // A place is tied when it's shared, never when the values are level and the engine split them on something else ("Tied 4th" in a game of
  // four: lane 7 part 13's check; a Season league's 2nd seed on the same record as the 1st: lane 6 part 47).
  const tiedWith = (s: Seat) => seats.filter((o) => o !== s && o.place === s.place && !!o.out === !!s.out);
  // Whoever's just above, by the one rule every line names them by (next-up.ts): "Riley" who leads, "Riley in 2nd", "2nd" where two share it.
  const next = (s: Seat, valueOf: (o: Seat) => number = (o) => o.value) => nextUp(live, valueOf(s), valueOf, (o) => first(o.name));
  const below = (s: Seat) => live.filter((o) => o.value < s.value).sort((a, b) => b.value - a.value)[0] ?? null;
  const second = leader ? (seats.find((s) => s !== leader && s.value < leader.value) ?? null) : null;
  const leads = (s: Seat | null) => {
    if (!s) return "Nobody's on the board yet";
    const ties = tiedWith(s);
    return ties.length ? `${andList([first(s.name), ...ties.map((t) => first(t.name))])} lead` : `${first(s.name)} leads`;
  };
  // Level with a seat placed apart from yours: whoever's just above or just below, and what split you ("Behind Riley on points"). Said only
  // where nobody has more than you: a gap to them comes first.
  const levelWith = (s: Seat): string | null => {
    if (tiedWith(s).length) return null;
    const same = live.filter((o) => o !== s && o.value === s.value && !o.side);
    const over = same.filter((o) => o.place < s.place).at(-1);
    if (over) return levelWords(over.split, first(over.name), false);
    const under = same.find((o) => o.place > s.place);
    return under ? levelWords(s.split, first(under.name), true) : null;
  };
  const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  // A place and its gap, the grammar every lead but co-op and head to head speaks.
  const placeGap = (s: Seat, gapUnit: (n: number) => string) => {
    const ties = tiedWith(s);
    const head = placeWords(s.place, ties.length > 0);
    const up = next(s);
    if (up) return `${head} · ${gapUnit(up.by)} behind ${up.who}`;
    const level = levelWith(s);
    if (level) return `${head} · ${lower(level)}`;
    if (ties.length) return `${head} with ${andList(ties.map((t) => first(t.name)))}`;
    const down = below(s);
    return down ? `${head} · ${gapUnit(s.value - down.value)} ahead of ${first(down.name)}` : head;
  };
  // Beside a chip that says the place: one fact (lane 7 part 6, PFD R3). The gap to the seat just above; with nobody above, the tie
  // with whom ("With Riley and Sam", "With Riley and 2 more": the chip says "Tied 1st", lane 6 part 35), else the gap to the seat below.
  // A tie beside a gap was a second fact ("1 point behind Jordan · tied with 2 others") and named nobody.
  const gapFact = (s: Seat, gapUnit: (n: number) => string) => {
    const ties = tiedWith(s);
    const up = next(s);
    const down = below(s);
    // Level on it with someone placed apart (split on something else): said with what split them, before who's below.
    const level = up ? null : levelWith(s);
    const gap = up ? `${gapUnit(up.by)} behind ${up.who}` : level ?? (!ties.length && down ? `${gapUnit(s.value - down.value)} ahead of ${first(down.name)}` : null);
    const words = gap ?? tieAfter(null, ties.map((t) => first(t.name)));
    return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
  };
  // A shared place says so on its chip ("Tied 1st"), as the line does: never "1st" over a row naming who shares it.
  const chipPlace = (s: Seat) => placeWords(s.place, tiedWith(s).length > 0);
  const watcherGap = (gapUnit: (n: number) => string) => {
    if (!leader) return leads(null);
    if (tiedWith(leader).length) return `${leads(leader)} on ${gapUnit(leader.value)}`;
    return second ? `${leads(leader)} · ${gapUnit(leader.value - second.value)} ahead of ${first(second.name)}` : leads(leader);
  };
  const pts = (n: number) => amountOf(n, unit);
  // Nobody else in it (lane 7 part 19): the number where a place would be, then what it's measured against; never a place, nor "leads". A
  // pool on lives keeps its lives.
  if (seats.length === 1 && seats[0].alone !== undefined && x.lead !== "co-op" && seats[0].lives == null) {
    const s = seats[0];
    const number = x.lead === "streak" ? `${n1(s.value)} in a row` : x.lead === "worth" ? `$${n1(s.value)}` : pts(s.value);
    const fact = s.alone ?? "";
    return { line: [number, fact].filter(Boolean).join(" · "), chip: number, watcher: number, fact: cap1(fact) };
  }

  // Nobody has anything to be placed by yet (glance.ts nothingYet): no view says a place. What they all still have is said where it's the game's own.
  if (x.lead !== "co-op" && x.lead !== "head-to-head" && nothingYet(seats, unit === "bank" || x.lead === "worth" || !!x.held)) {
    const words = YET[x.once ? "once" : "each"];
    const has = you ?? leader!;
    const lives = has.lives != null ? `${has.lives} ${has.lives === 1 ? "life" : "lives"}` : null;
    const line = lives ? `Still in · ${lives} left` : unit === "bank" ? `Bank ${n1(Math.round(has.value))}` : x.lead === "race" && x.raceTo ? `First to ${n1(x.raceTo)}` : words;
    return { line, chip: lives && you ? lives : "", watcher: lives ? "Everybody's still in" : words, fact: lives ? "Everybody's still in" : line, yet: true };
  }

  switch (x.lead) {
    case "streak": {
      // A streak is episodes survived in a row (the main session, 2026-12-20: it counts nights), said with its unit (lane 7 part 6: "5
      // in a row" said five of nothing).
      const part = x.parts ?? ["episode", "episodes"];
      const run = (n: number) => `${n1(n)} ${n === 1 ? part[0] : part[1]} survived`;
      const watcher = leader ? `${leads(leader)} · ${run(leader.value)}` : leads(null);
      if (!you) return { line: watcher, chip: leader ? `${n1(leader.value)} in a row` : "", watcher };
      if (you.out) return { line: `Out · your run ended at ${n1(you.value)}`, chip: "Out", watcher, fact: `Out after ${run(you.value)}` };
      const ties = tiedWith(you);
      return { line: `${placeWords(you.place, ties.length > 0)} · ${run(you.value)}`, chip: chipPlace(you), watcher, fact: tieAfter(run(you.value), ties.map((t) => first(t.name))) };
    }
    case "still-in": {
      const lives = (n: number | null | undefined) => `${n ?? 0} ${n === 1 ? "life" : "lives"}`;
      const left = live.length;
      // A watcher (A18): who leads on lives, all of them when they share it ("Alex and Sam lead · 3 lives"), never one of several.
      const most = Math.max(...live.map((s) => s.lives ?? 0));
      const tops = live.filter((s) => s.lives != null && s.lives === most);
      const watcher = tops.length
        ? `${tops.length > 2 ? `${first(tops[0].name)} and ${tops.length - 1} more lead` : tops.length === 2 ? `${first(tops[0].name)} and ${first(tops[1].name)} lead` : `${first(tops[0].name)} leads`} · ${lives(most)}`
        : `${left} still in${leader && leader.lives != null ? ` · ${first(leader.name)} has ${lives(leader.lives)}` : ""}`;
      if (!you) return { line: watcher, chip: `${left} in`, watcher };
      // Beside the chip "Out", the fact is who's left (the check: "Out · 2 still in" said Out twice).
      if (you.out) return { line: `Out · ${left} still in`, chip: "Out", watcher, fact: `${left} still in`, gone: `${you.lives != null ? "Out of lives" : "Cut"} · ${left} still in` };
      // A cut to come (lane 3 part 4: the guillotine's Games row said "Still in · 2 left" where its page said "At risk").
      if (x.cut) {
        // The cut's episode, as the reveal slide says it (lane 7 part 3): "1 point from safe · cut after Ep 6". By the points it will be
        // decided on (cut-stand.ts): right after a cut nobody's at risk or safe, so what the next one takes is said instead. A sport's week by its own word.
        const fact = cutFact(x.cut, pts)?.replace(/\bEp (\d+)\b/g, (_, k: string) => ep(Number(k))) ?? null;
        const place = placeWords(you.place, tiedWith(you).length > 0);
        if (x.cut.side === "going") return { line: ["At risk", fact].filter(Boolean).join(" · "), chip: "At risk", watcher, fact: cap1(fact || "At risk") };
        if (x.cut.side === "safe") return { line: `${place} · safe${fact ? ` · ${fact}` : ""}`, chip: chipPlace(you), watcher, fact: fact ? `Safe · ${fact}` : "Safe" };
        if (fact) return { line: `${place} · ${fact}`, chip: chipPlace(you), watcher, fact: cap1(fact) };
      }
      // A pool on lives with others still in (lane 4, part 3): the place by lives and the gap in lives, as the page's plate and Tonight's
      // card say it ("Tied 1st with Sam · 1 life ahead of Riley"); the chip keeps the lives (hearts on the watch along).
      if (you.lives != null && live.length > 1) {
        // The place is the engine's (lives, then points), as the page's plate says it (lane 4 part 5's check: sam's Games row said
        // "Tied 1st with Alex and Riley" where Standings said "Tied 2nd with Riley"); the gap is in lives.
        const lv = (s: Seat) => s.lives ?? 0;
        const ties = live.filter((s) => s !== you && s.place === you.place);
        const ahead = next(you, lv);
        const behind = live.filter((s) => lv(s) < lv(you)).sort((a, b) => lv(b) - lv(a));
        const place = `${ties.length ? "Tied " : ""}${ordinal(you.place)}${ties.length ? ` with ${andList(ties.map((t) => first(t.name)))}` : ""}`;
        const gap = ahead ? `${lives(ahead.by)} behind ${ahead.who}` : behind[0] ? `${lives(lv(you) - lv(behind[0]))} ahead of ${first(behind[0].name)}` : `${lives(you.lives)} left`;
        // Sharing the place, who with is the fact (lane 7 part 13: "3 lives · Tied 1st with Sam · 1 life ahead of Riley" said three).
        return { line: `${place} · ${gap}`, chip: lives(you.lives), watcher, fact: ties.length ? place : `${place} · ${gap}` };
      }
      return { line: you.lives != null ? `Still in · ${lives(you.lives)} left` : `Still in · ${left} left`, chip: you.lives != null ? lives(you.lives) : "In", watcher };
    }
    case "head-to-head": {
      // Lane 2 (l2-shape.md §D): one grammar on every view: "5th · Riley next", "5th · you sit out Ep 6", "Semifinal · Jordan next",
      // "Out of the playoffs"; while it plays "Riley · up 3"; between episodes the chip is the last result ("Won", "Lost", "Tied").
      const watcher = leader ? `${leads(leader)} · ${record(leader.record)}` : leads(null);
      if (!you) return { line: watcher, chip: "", watcher };
      const m = x.match ?? null;
      const next = m?.next ?? x.next ?? null;
      if (m?.out && x.finalNow) return { line: x.finalNow, chip: "Out", watcher, fact: x.finalNow };
      if (x.live && next) {
        const d = x.live.you - x.live.them;
        const line = d > 0 ? `${first(next)} · up ${n1(d)}` : d < 0 ? `${first(next)} · down ${n1(-d)}` : `${first(next)} · level`;
        // During the episode the fact ties the chip's word to a name (lane 7 part 4's check: "LEVEL" beside "Playing Ada").
        const state = d > 0 ? `Up ${n1(d)} on ${first(next)}` : d < 0 ? `Down ${n1(-d)} to ${first(next)}` : `Level with ${first(next)}`;
        return { line, chip: d > 0 ? `Up ${n1(d)}` : d < 0 ? `Down ${n1(-d)}` : "Level", watcher, fact: x.tonight ? (m?.round ? `${cap1(roundIn(m.round))} · ${state.charAt(0).toLowerCase()}${state.slice(1)}` : state) : `Playing ${first(next)}${m?.round ? ` · ${m.round}` : ""}` };
      }
      // A tie here is a shared place, never a level record: two finalists level at 7 wins read "Tied 1st" and "Tied 2nd" (part 13).
      const shares = seats.some((o) => o !== you && o.place === you.place);
      // (Before anybody's played a game there's no place: who's next is all there is to say.)
      const yet = !x.live && nothingYet(seats);
      const mine = yet ? "" : placeWords(you.place, shares);
      const head = m?.round ?? mine;
      const tail = next ? `${first(next)} next` : m?.bye ? `you sit out ${ep(m.bye)}` : null;
      // How far they went, in the ladder's words (lane 7 part 12: "Out in the semifinal", "Missed the playoffs").
      const went = m?.out ? (m.run && m.run.how !== "in" ? runWords(m.run) : "Out of the playoffs") : null;
      const line = went ?? cap1([head, tail ?? record(you.record)].filter(Boolean).join(" · "));
      const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
      if (!m) {
        const result = x.result ?? null;
        return { line, chip: result === "win" ? "Won" : result === "loss" ? "Lost" : result === "tie" ? "Tied" : mine, watcher, fact: result ? line : cap(tail ?? record(you.record)) };
      }
      // Impeccable clarify (lane 2, part 2): the chip column asks one question down every row, so the chip stays your place; the fact
      // says the news in Matchup's own words ("Riley won by 2") and then what's next, within a glance row's room.
      // In the playoffs the round and whom say it (reaching it says you won); out of them, news first.
      if (m.round && !m.out) return { line, chip: mine, watcher, fact: `${/^Round/.test(m.round) ? m.round : `In ${roundIn(m.round)}`}${next ? ` · you play ${first(next)}` : tail ? ` · ${tail}` : ""}` };
      if (went) return { line, chip: "Out", watcher, fact: went, gone: went };
      const l = m.last;
      // Which episode it was, so a result never reads as the place beside it (lane 7 part 13: "1st · Tied with Alex", "1st · Lost to Sam
      // by 1 point"); its margin is the bell's that night and the page's. Picks right (lane 6 part 52) keep their count, one grammar with
      // the page and the bell ("Beat Sam in Wk 12 · 6 right to 4"), never a margin read as points.
      const count = m.right && l?.points != null && l.theirs != null && l.result !== "tie" ? ` · ${n1(l.points)} right to ${n1(l.theirs)}` : "";
      const news = l?.result && l.vs ? `${l.result === "win" ? "Beat" : l.result === "loss" ? "Lost to" : "Tied"} ${first(l.vs)} in ${ep(l.episode)}${count}` : null;
      // (Who you play in the one you're watching, with their side still kept from you: never "next".)
      const after = x.tonight && next ? `against ${first(next)} tonight` : tail;
      const both = [news, after].filter(Boolean).join(" · ");
      const fact = cap(x.tonight && after ? after : both.length <= FACT_ROOM ? both : (news ?? after ?? record(you.record)));
      return { line, chip: mine, watcher, fact };
    }
    case "co-op": {
      const c = x.coop;
      // (Alone in it, it's yours: "You have 2 lives left".)
      const we = seats.length === 1 ? "You" : "The couch";
      const line = !c ? "The couch together" : c.result === "won" ? `${we} won` : c.result === "lost" ? `${we} lost` : `${we} ${seats.length === 1 ? "have" : "has"} ${c.lives} ${c.lives === 1 ? "life" : "lives"} left`;
      return { line, chip: c ? (c.result ? (c.result === "won" ? "Won" : "Lost") : `${c.lives} ${c.lives === 1 ? "life" : "lives"}`) : "", watcher: line };
    }
    case "race": {
      const to = x.raceTo ?? 0;
      const left = (s: Seat) => Math.max(0, to - s.value);
      // Someone's there (tonight, before the results settle it): said as reaching it, never "0 points to the finish" (lane 7 part 11).
      const there = to > 0 && leader && leader.value >= to ? leader : null;
      const watcher = there ? `${first(there.name)} reached ${n1(to)}` : leader ? `${first(leader.name)} is ${pts(left(leader))} from the finish` : leads(null);
      if (!you) return { line: watcher, chip: "", watcher };
      if (there) return { line: you.place === there.place && you.value >= to ? `You reached ${n1(to)}` : watcher, chip: chipPlace(you), watcher };
      // The chip the place, the line the distances (lane 3 part 5: the Games row said "29 to go" over "29 points to the finish").
      const rival = leader && leader !== you && leader.value > you.value ? leader : tiedWith(you).length ? null : below(you);
      const them = rival ? ` · ${first(rival.name)} needs ${n1(left(rival))}` : "";
      const line = `${pts(left(you))} to the finish${them}`;
      return { line, chip: chipPlace(you), watcher, fact: line.length <= FACT_ROOM ? line : `${pts(left(you))} to go${them}` };
    }
    case "weeks-won": {
      // Lane 2 part 3 (W15): in the show's word, as the plate says it ("3 episodes won"), the gap a bare count ("1 behind Jordan"); the
      // chip is the place, as every lead's.
      const part = x.parts ?? ["episode", "episodes"];
      const wk = (n: number) => `${n1(n)} ${n === 1 ? part[0] : part[1]} won`;
      const watcher = leader ? `${leads(leader)} · ${wk(leader.value)}` : leads(null);
      if (!you) return { line: watcher, chip: "", watcher };
      const up = next(you);
      // What the one above has, counted as yours is (lane 7 part 13): "1 behind Jordan" read as a point (part 1's check), and "1 episode
      // behind Jordan" as someone further on in the show. With nobody above, who shares the place.
      const under = up || tiedWith(you).length ? null : below(you);
      const near = up ? { who: up.who, value: up.seat.value } : under ? { who: first(under.name), value: under.value } : null;
      // Level on episodes and behind on the tie-break says who's ahead, never only who's below ("Riley has 3" of someone who's 2nd).
      const level = up ? null : levelWith(you);
      const gap = level ? lower(level) : near ? `${near.who} has ${n1(near.value)}` : null;
      const line = [`${placeWords(you.place, tiedWith(you).length > 0)} · ${wk(you.value)}`, gap].filter(Boolean).join(" · ");
      return { line, chip: chipPlace(you), watcher, fact: gap ? `${wk(you.value)} · ${gap}` : tieAfter(wk(you.value), tiedWith(you).map((t) => first(t.name))) };
    }
    case "worth": {
      const w = (n: number) => `worth $${n1(n)}`;
      const watcher = leader ? `${leads(leader)} · ${w(leader.value)}` : leads(null);
      if (!you) return { line: watcher, chip: "", watcher };
      // The gap in dollars, as the reveal slide's ladder (lane 7 part 3): "Worth $106 · $74 behind Riley".
      const gap = gapFact(you, (n) => `$${n1(n)}`);
      const fact = cap1([w(you.value), gap.charAt(0).toLowerCase() + gap.slice(1)].filter(Boolean).join(" · "));
      return { line: `${placeWords(you.place, tiedWith(you).length > 0)} · ${fact.charAt(0).toLowerCase()}${fact.slice(1)}`, chip: chipPlace(you), watcher, fact };
    }
    case "teams": {
      // Couch teams (lane 2 part 3, W20): your place is your team's, so the gap is to the other team, never a teammate:
      // "1st with Jordan · 1 point ahead of Riley and Sam".
      const sides = new Map<string, { points: number; place: number; names: string[]; you: boolean }>();
      for (const s of seats) {
        if (!s.side) continue;
        const t = sides.get(s.side.id) ?? { points: s.side.points, place: s.place, names: [], you: false };
        t.names.push(s.you ? "you" : first(s.name));
        t.you ||= s.you;
        sides.set(s.side.id, t);
      }
      // A read that doesn't carry the teams (a card kept before them, the watch along's): the people's own race, as before.
      if (!sides.size) return you ? { line: placeGap(you, pts), chip: chipPlace(you), watcher: watcherGap(pts), fact: gapFact(you, pts) } : { line: watcherGap(pts), chip: "", watcher: watcherGap(pts) };
      // A team's place is among the teams (two teams: 2nd, never "3rd" after a pair who lead: lane 7 part 16).
      const all = [...sides.values()];
      const teams = all.map((t) => ({ ...t, place: 1 + all.filter((o) => o.place < t.place).length })).sort((a, b) => a.place - b.place || b.points - a.points);
      const mine = teams.find((t) => t.you) ?? null;
      const top = teams[0] ?? null;
      const name = (t: { names: string[] }) => andList(t.names);
      const watcher = !top ? leads(null) : teams[1] && teams[1].points < top.points ? `${name(top).replace(/^./, (c) => c.toUpperCase())} lead · ${pts(top.points - teams[1].points)} ahead` : `${name(top).replace(/^./, (c) => c.toUpperCase())} lead`;
      if (!you || !mine) return { line: watcher, chip: you ? chipPlace(you) : "", watcher };
      const tied = teams.some((t) => t !== mine && t.place === mine.place);
      const mates = mine.names.filter((n) => n !== "you");
      const ahead = teams.filter((t) => t.place < mine.place).at(-1) ?? null;
      const behind = teams.find((t) => t.place > mine.place) ?? null;
      const gap = ahead ? `${pts(ahead.points - mine.points)} behind ${whoAt(teams.filter((t) => t.place === ahead.place).map(name), ahead.place)}` : behind ? `${pts(mine.points - behind.points)} ahead of ${name(behind)}` : "";
      const head = `${placeWords(mine.place, tied)}${mates.length ? ` with ${andList(mates)}` : ""}`;
      const line = gap ? `${head} · ${gap}` : head;
      // Who's on your team first (lane 7 part 13, a cold read: "who is on whose team?"): "1st · You and Jordan · 1.75 points ahead". The other
      // team is named only where there's more than one, and room.
      const short = ahead ? `${pts(ahead.points - mine.points)} behind` : behind ? `${pts(mine.points - behind.points)} ahead` : "";
      // "You and Jordan", never "with Jordan", which a tie says of a rival ("Tied 1st with Sam").
      const withMates = mates.length ? andList(["You", ...mates]) : "";
      const whole = [withMates, gap].filter(Boolean).join(" · ");
      const fact = !withMates ? gap.charAt(0).toUpperCase() + gap.slice(1) : teams.length > 2 && whole.length <= FACT_ROOM ? whole : [withMates, short].filter(Boolean).join(" · ");
      return { line, chip: ordinal(mine.place), watcher, fact, ...(gap ? { gap } : {}) };
    }
    default: {
      // A points race, and every lead that ranks by a total (objectives, stages' overall, categories' roto).
      const watcher = watcherGap(pts);
      if (!you) return { line: watcher, chip: "", watcher };
      // A bank is its standing, whole (lane 7 part 5's rule, the Games row's in part 6): "Bank 880 · 380 ahead of Riley".
      if (unit === "bank") {
        const gap = gapFact(you, pts);
        // Whole, as the watch along's ladder says it (split bets leave tenths: "Bank 1,046.7").
        const fact = [`Bank ${n1(Math.round(you.value))}`, gap ? gap.charAt(0).toLowerCase() + gap.slice(1) : null].filter(Boolean).join(" · ");
        return { line: `${placeWords(you.place, tiedWith(you).length > 0)} · ${fact.charAt(0).toLowerCase()}${fact.slice(1)}`, chip: chipPlace(you), watcher, fact };
      }
      return { line: placeGap(you, pts), chip: chipPlace(you), watcher, fact: gapFact(you, pts) };
    }
  }
}

/** A couch team by its people's first names, once each ("Jordan and Sam"; "Jordan's team" from four: people-named.ts). */
const teamNames = (rows: { name: string; side: string | null }[], side: string) => teamNamed([...new Set(rows.filter((r) => r.side === side).map((r) => first(r.name)))]);

/** A team's place among the teams, however many people are on the ones before it (two teams: 2nd, never "3rd" after a pair who won). */
const teamPlace = (rows: { place: number; side: string | null }[], me: { place: number }) => 1 + new Set(rows.filter((r) => r.side && r.place < me.place).map((r) => r.side)).size;

/**
 * A game won together, said at its end as the reveal slide says it (lane 7 part 3): co-op "The couch won" / "The couch lost"; couch
 * teams by the team, "Your team won" or "Jordan and Sam won · your team was 2nd" (never "You and You tied for 1st"). Null for any
 * other game. `teams`: each seat (a seat two people share once), its team and its place (the team's). `how`: endHowOf's, in place of
 * "won" ("Your team won by 6 points", "The couch won with 1 life left": lane 7 part 12).
 */
export function togetherWords(x: { how?: string | null; /** Nobody else in it: "You lost". */ alone?: boolean; coop?: { result?: "won" | "lost" | null } | null; teams?: { name: string; place: number; side: string | null; you: boolean }[] | null }): string | null {
  const how = x.how ?? "won";
  const we = x.alone ? "You" : "The couch";
  if (x.coop) return x.coop.result === "lost" ? `${we} lost` : `${we} ${how}`;
  const rows = x.teams ?? [];
  const win = rows.find((r) => r.place === 1 && r.side)?.side ?? null;
  const me = rows.find((r) => r.you) ?? null;
  if (!win || !me) return null;
  // Two teams level at the top: nobody's team won ("Your team won" stood over "You, Riley, Sam and Jordan tied for 1st": lane 7 part 18).
  if (new Set(rows.filter((r) => r.place === 1 && r.side).map((r) => r.side)).size > 1) return "The teams finished level";
  return me.side === win ? `Your team ${how}` : `${teamNames(rows, win)} ${how} · your team was ${ordinal(teamPlace(rows, me))}`;
}

export interface LifeIn {
  life: LifeState;
  game: string;
  /** Its first episode (before the start), and how many are playing. */
  starts?: number | null;
  playing?: number;
  /** Before the start, what the game asks in its own terms (firstNightWords: "first to 50 wins", "pick 2 a night"); else how many play. */
  first?: string | null;
  /** The end: how it was won, in place of "won" ("won by 6 points", "reached 50 first", "won with 2 lives left": endHowOf). */
  how?: string | null;
  /** The draft: whether it's your turn, whose it is, and when it starts. */
  draft?: { yours: boolean; who?: string | null; when?: string | null; /** One made in secret, and whose sheets aren't in (lane 7 part 15). */ sealed?: { of: "bids" | "picks"; waiting: string[] } | null } | null;
  /** The finale: what must happen for you to win, in words ("Jenna wins"); null where nothing can make you win. */
  winIf?: string | null;
  /** The end: the winners (names), your place and whether you're one of them; the episode it ended. */
  winners?: string[];
  you?: { place: number; tied: boolean; won: boolean } | null;
  ended?: number | null;
  /** Nobody else in it: the lead's own line ("83.5 points · 79% of your best lineup") and chip, since nobody won against nobody. */
  alone?: { line: string; chip: string } | null;
}

/** The lifecycle card's words at G (the bell, the push, the Games row's line, the chip's), the game's name left to the view. */
export function lifeWords(x: LifeIn): { line: string; chip: string } {
  switch (x.life) {
    case "before":
      return { line: `Starts${x.starts ? ` Ep ${x.starts}` : " soon"}${x.first ? ` · ${x.first}` : x.playing ? ` · ${x.playing} playing` : ""}`, chip: "Starts" };
    case "draft":
      if (x.draft?.sealed) {
        const { of, waiting } = x.draft.sealed;
        if (x.draft.yours) return { line: of === "bids" ? "Place your bids" : "Pick your team in secret", chip: "Your turn" };
        return { line: `${of === "bids" ? "Bids" : "Picks"} in${waiting.length ? ` · waiting for ${andList(waiting.map(first))}` : ""}`, chip: "Draft" };
      }
      if (x.draft?.yours) return { line: "Your turn in the draft", chip: "Your turn" };
      return { line: x.draft?.who ? `${first(x.draft.who)}'s turn in the draft` : x.draft?.when ? `Draft ${x.draft.when}` : "The draft", chip: "Draft" };
    case "final":
      return { line: x.winIf ? `Finale · you win if ${x.winIf}` : "Finale next", chip: "Finale" };
    case "end":
    case "archived": {
      if (x.alone) return { line: x.life === "archived" ? `Ended${x.ended ? ` Ep ${x.ended}` : ""} · ${x.alone.line}` : x.alone.line, chip: x.alone.chip };
      const w = x.winners ?? [];
      const yours = x.you;
      let line: string;
      if (!w.length) line = "It's over";
      // The others beside you, wherever "You" falls in the winners (lane 7 part 6: riley's Bingo Night said "you and You tied").
      else if (yours?.won) line = w.length > 1 ? `${someNamed(["You", ...(w.includes("You") ? w.filter((n) => n !== "You") : w.slice(1)).filter(Boolean).map(first)])} tied for 1st` : `You ${x.how ?? "won"}`;
      // Two level at the top tied, as the bell and your own line say it (lane 7 part 12), never both "won".
      else line = `${andList(w.map(first))} ${w.length === 1 ? (x.how ?? "won") : "tied for 1st"}${yours ? ` · you were ${placeWords(yours.place, yours.tied).toLowerCase().replace(/^tied/, "tied")}` : ""}`;
      if (x.life === "archived") line = `Ended${x.ended ? ` Ep ${x.ended}` : ""} · ${line.replace(/^You /, "you ")}`;
      // The chip is your finish (a 50 px chip can't hold "Riley won"): "Won", else your place.
      return { line, chip: yours?.won ? "Won" : yours ? ordinal(yours.place) : "Over" };
    }
    default:
      return { line: "", chip: "" };
  }
}

/** A game's first night in its own terms (lane 7 part 4, the watch along's; part 6, the Games row's before the start): head to head
 *  whom you play, couch teams who you're with, a race its finish, Knockouts its first cut, co-op the couch's lives, a pool's or question
 *  game's ask (`asks`, hub-standing.ts asksWords); any other game how many play. */
export function firstNightWords(x: { lead: ModuleId; match?: MatchIn | null; mates?: string[]; raceTo?: number | null; cutAfter?: number | null; /** How many go at that cut: one is last place. */ cutOut?: number | "half" | null; coop?: { lives: number } | null; asks?: string | null; playing: number; /** The show's word for an episode (LeadIn.parts). */ parts?: [string, string] }): string {
  const ep = epTag(x.parts);
  if (x.lead === "head-to-head" && x.match?.next) return `playing ${first(x.match.next)}`;
  if (x.lead === "head-to-head" && x.match?.bye) return `you sit out ${ep(x.match.bye)}`;
  if (x.lead === "teams" && x.mates?.length) return `with ${andList(x.mates.map(first))}`;
  if (x.lead === "race" && x.raceTo) return `first to ${x.raceTo} wins`;
  if (x.cutAfter != null) return `${x.cutOut === 1 ? "last place is cut" : "first cut"} after ${ep(x.cutAfter)}`;
  if (x.coop) return `the couch has ${x.coop.lives} ${x.coop.lives === 1 ? "life" : "lives"}`;
  if (x.asks) return x.asks;
  return `${x.playing} playing`;
}

/** How a game was won, in place of "won" at its end (lane 7 part 6: the end says its margin in the game's unit): "won by 6 points",
 *  "won by 2 episodes", "won by $40", "reached 50 first", "won with 2 lives left", "won · last one standing"; null where the winner's name says
 *  it all (head to head level on wins) or nobody won by anything (a tie broken on nothing). A pool's run is its how ("won with 13
 *  right in a row"), couch teams' the gap between the teams, the couch's the lives it kept (lane 7 part 12). `seats`: each seat's place and value
 *  in the game's unit (episodes won for weeks won), lives left where it has them, its team with the team's points. */
export function endHowOf(x: { lead: ModuleId; seats: { place: number; value: number; lives?: number | null; out?: boolean; side?: { id: string; points: number } | null; /** Head to head: matchups won. */ wins?: number }[]; coop?: { lives: number; result?: "won" | "lost" | null } | null; unit?: LeadIn["unit"]; raceTo?: number | null; cut?: boolean; parts?: [string, string]; /** Head to head decided by a played final; a sport's by its name ("the championship"). */ final?: boolean | string }): string | null {
  if (x.lead === "head-to-head" && x.final) return `won ${typeof x.final === "string" ? x.final : "the final"}`;
  const kept = (n: number) => `won with ${n} ${n === 1 ? "life" : "lives"} left`;
  if (x.coop) return x.coop.result !== "lost" && x.coop.lives > 0 ? kept(x.coop.lives) : null;
  if (x.lead === "teams") {
    const sides = new Map(x.seats.filter((s) => s.side).map((s) => [s.side!.id, { place: s.place, value: s.side!.points }]));
    return sides.size > 1 ? endHowOf({ lead: "points-race", seats: [...sides.values()], unit: x.unit }) : null;
  }
  const top = x.seats.filter((s) => s.place === 1);
  if (top.length !== 1) return null;
  const win = top[0];
  if (x.lead === "race") return x.raceTo && win.value >= x.raceTo ? `reached ${n1(x.raceTo)} first` : null;
  if (x.lead === "still-in") {
    if (win.lives != null && win.lives > 0) return kept(win.lives);
    return x.cut ? "won · last one standing" : null;
  }
  if (x.lead === "streak") return win.value > 1 ? `won with ${n1(win.value)} right in a row` : null;
  // Head to head by its record: what won it, where nobody else won as many (part 15: "You won" said nothing of how).
  if (x.lead === "head-to-head") return win.wins && x.seats.every((s) => s === win || (s.wins ?? 0) < win.wins!) ? `won with ${n1(win.wins)} ${win.wins === 1 ? "win" : "wins"}` : null;
  if (x.lead === "co-op") return null;
  const next = x.seats.filter((s) => s.place > 1).reduce<number | null>((m, s) => (m == null || s.value > m ? s.value : m), null);
  const by = next == null ? 0 : win.value - next;
  if (!(by > 0)) return null;
  if (x.lead === "weeks-won") {
    const part = x.parts ?? ["episode", "episodes"];
    return `won by ${n1(by)} ${by === 1 ? part[0] : part[1]}`;
  }
  // A bank's margin is money in it ("by 835" of what: the check).
  return `won by ${amountOf(by, x.lead === "worth" ? "worth" : x.unit)}${x.unit === "bank" && x.lead !== "worth" ? " in the bank" : ""}`;
}

/**
 * A game's chip and fact on a card or a row (Tonight's card, the Games sheet's row: l1-views-shape.md §1 and §3), by its lifecycle, so
 * the two never say it two ways: before the start and in the draft the lifecycle's line and no place; mid-season your place and the
 * lead's fact; the finale "Finale next · <fact>" (no finale scenarios reach a glance yet: the shape's A2); once it's over your finish as
 * the chip (green when you won) and who won as the fact.
 */
/** What the finale's points multiply by, when the spec says (lane 4, A19: W6's finale counts double), else null. */
export function finaleTimesOf(facts: { times?: { times: number; finale: boolean; all?: { times: number; finale: boolean }[] } | null }): number | null {
  const t = facts.times;
  const w = t ? (t.all ?? [t]).find((x) => x.finale && x.times !== 1) : null;
  return w ? w.times : null;
}

/** "counts double", "counts triple", "counts 1.5×", "counts half": an episode's points, said before it airs. */
export const countsWords = (times: number): string => `counts ${times === 2 ? "double" : times === 3 ? "triple" : times === 0.5 ? "half" : `${times}×`}`;

/** `next`: the episode to come when its points count more ("Ep 6 counts double · 4.5 points behind Jordan": lane 7 part 17), in the finale's
 *  own form; never for someone who can't score any more. */
export function cardWords(lead: Pick<LeadWords, "chip" | "fact" | "gone" | "gap">, life: { life: LifeState; line: string }, you: { place: number; tied?: boolean; /** Nobody else in it: the lead's number is the chip, and nothing is won. */ alone?: boolean } | null, finaleTimes: number | null = null, next: { episode: number; times: number } | null = null): { chip: string | null; fact: string; won: boolean } {
  // The game's own last episode can be the one it named ("double points on Ep 13"), as the finale it is.
  const last = finaleTimes ?? next?.times ?? null;
  const over = life.life === "end" || life.life === "archived";
  const chip = !you || life.life === "before" || life.life === "draft" ? null : you.alone && lead.chip ? lead.chip : over || lead.gone ? placeWords(you.place, !!you.tied && you.place > 1) : lead.chip || null;
  const fact =
    life.life === "before" || life.life === "draft"
      ? life.line
      : life.life === "final"
        ? // Head to head's own next (out of the playoffs, the final and whom) says it; "Finale next" would say it twice or wrongly.
          lead.gone || /^Out of|^In the |\bnext\b/i.test(lead.fact)
          ? (lead.gone ?? lead.fact)
          : // The finale's one mark first (lane 4, A19's "first in the mark order"): it counts double. "Tonight" only fits the night
            // itself, and the final state runs from the episode before: "Finale counts double" holds all week. The fact whole (lane 7
            // part 6: its first part alone left Nine Lives' "1st" beside the chip "2 lives" and cut The Market's gap); a view that says
            // "Finale next" itself (Home's plate, the Games sheet's show band) drops those words.
            [last ? `Finale ${countsWords(last)}` : "Finale next", (last ? (lead.gap ?? lead.fact).replace(/ points? (?=behind|ahead)/, " ") : lead.fact) || null].filter(Boolean).join(" · ")
        : over && you?.alone
          ? lead.fact || "Over"
        : over
          ? cap1(life.line.replace(/ · (?:you were|your team was) .*$/, "").replace(/^Ended Ep \d+ · /, ""))
          : // Two facts on a row's one line, so the gap goes without its unit, as the watch along's does ("4.5 behind").
            (lead.gone ?? [next && you ? `Ep ${next.episode} ${countsWords(next.times)}` : null, (next && you ? (lead.gap ?? lead.fact).replace(/ points? (?=behind|ahead)/, " ") : lead.fact) || null].filter(Boolean).join(" · "));
  return { chip, fact, won: over && you?.place === 1 && !you.alone };
}

/** A lead for a game read without its page (a card kept before its lead was): from what its standing says of it. */
export const leadOfFlags = (g: { matchups?: boolean; coop?: unknown; pool?: boolean }): ModuleId => (g.matchups ? "head-to-head" : g.coop ? "co-op" : g.pool ? "streak" : "points-race");

/** "You won Lineup League" / "Lineup League: Riley won · you were 2nd": an end line with its game, for the bell and the push. */
export function endWithGame(game: string, end: string): string {
  if (end === "You won") return `You won ${game}`;
  if (end.startsWith("You and ")) return `${game}: ${end}`;
  return `${game}: ${end}`;
}

/** Someone joining a game, as a push and a bell line (release 1, the main session's review of the NFL live test: "zt_nd_sam joined Week
 *  15 picks." named a username and ended in a full stop, as no other line does): each person by their first name (person-name.ts),
 *  "Riley and Sam joined Week 15 picks"; one coming back, "Welcome back" / "Riley rejoined Week 15 picks". */
export function joinedNotice(names: string[], game: string, returning = false): { title: string; body: string } {
  const who = names.length <= 1 ? (names[0] ?? "Someone") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  if (returning) return { title: "Welcome back", body: `${who} rejoined ${game}` };
  return { title: names.length > 1 ? "New league members" : "New league member", body: `${who} joined ${game}` };
}

/** What a game's end notice says it from (hub-standing's reading, couch-hub.ts endOfStanding): the winners by name ("You" for you), your
 *  finish, how it was won (endHowOf), whoever was 2nd when that's one person, and a game won together's couch or teams. */
export interface EndIn {
  winners: string[];
  you: { place: number; tied: boolean; won: boolean } | null;
  how?: string | null;
  second?: string | null;
  /** You were 2nd and the points left on your bench all season would have made up the gap (bell-night.ts benchHadIt). */
  bench?: boolean;
  /** Nobody else in it: the lead's line, said in place of a win. */
  alone?: string | null;
  coop?: { result?: "won" | "lost" | null } | null;
  teams?: { name: string; place: number; side: string | null; you: boolean }[] | null;
}

/** A game's end as a push and a bell line (l1-views-shape.md §5: the lock screen cuts a title after a dozen letters, so who won leads,
 *  then the game; lane 7 part 12: the body says how, in Home's words without the "won" the title has said, then your finish): "Jordan won
 *  Lineup League" / "By 8 points · you were 3rd"; "You won The Market" / "By $48 · Alex was 2nd"; "You and Riley tied in Pool Party" /
 *  "For 1st"; "Your team won Tribe Lineup" / "By 6 points"; "The couch lost Together" / "No lives left". */
export function endNotice(game: string, x: EndIn): { title: string; body: string } {
  const how = x.how ? cap1(x.how.replace(/^won (?:· )?(?=by |with |last )/, "")) : null;
  const say = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ") || "It's over";
  const mine = x.you ? `you were ${placeWords(x.you.place, x.you.tied).toLowerCase()}` : null;
  const after = (lead: string | null, tail: string | null) => say(lead, lead ? tail : tail && cap1(tail));
  const we = x.alone != null ? "You" : "The couch";
  if (x.coop) return x.coop.result === "lost" ? { title: `${we} lost ${game}`, body: "No lives left" } : { title: `${we} won ${game}`, body: say(how) };
  if (x.alone != null) return { title: `${game} is over`, body: say(x.alone) };
  const win = (x.teams ?? []).find((r) => r.place === 1 && r.side)?.side ?? null;
  const me = (x.teams ?? []).find((r) => r.you) ?? null;
  if (win && me) return me.side === win ? { title: `Your team won ${game}`, body: say(how) } : { title: `${teamNames(x.teams!, win)} won ${game}`, body: after(how, `your team was ${ordinal(teamPlace(x.teams!, me))}`) };
  const others = x.winners.filter((w) => w !== "You").map(first);
  if (x.you?.won && x.winners.length > 1) return { title: `You and ${andList(others)} tied in ${game}`, body: "For 1st" };
  if (x.you?.won) return { title: `You won ${game}`, body: after(how, x.second ? `${first(x.second)} was 2nd` : null) };
  if (!others.length) return { title: `${game} is over`, body: say(mine && cap1(mine)) };
  if (others.length > 1) return { title: `${andList(others)} tied in ${game}`, body: say("For 1st", mine) };
  if (x.bench && mine) return { title: `${others[0]} won ${game}`, body: `${cap1(mine)} · your bench would've won it` };
  return { title: `${others[0]} won ${game}`, body: after(how, mine) };
}

/** The finale next as a push and a bell line (l2-shape.md §F; the lock screen cuts a title after a dozen letters, so the news leads):
 *  "Finale next in Lineup League" / "2nd · 2 points behind Jordan"; head to head's "Final · Jordan next". */
export function finaleNotice(game: string, line: string): { title: string; body: string } {
  return { title: `Finale next in ${game}`, body: line };
}

/** Before your reveal, nothing spoils: the bell, the push and Home say only this (the catalog's rule `held`). "Ep 6" at the glance
 *  size (the user's answer, 2026-12-19). */
export function heldWords(episode: number, games: number): string {
  return `Ep ${episode} results are ready${games > 1 ? ` · ${games} games` : ""}`;
}

/** A game's first night at your mark, before anyone in it has scored: its chip says "New", never a place everyone shares. */
export const firstNight = (seats: Pick<Seat, "value">[]) => seats.length > 0 && seats.every((s) => s.value === 0);

// ---------- from today's reads ----------

/** Your season's winner in a game whose calls wait for the finale: the one thing in it to follow till then (lane 5, C13; the hub's too
 *  since lane 7 part 13). */
export const seasonWinnerWords = (w: { name: string; goesBy?: string | null; out: boolean }): string => `Your pick to win: ${calledOf(w)} · ${w.out ? "out" : "still in"}`;
/** Whether a lead's fact is that call: it's no gap, so the Games tab's card puts no total before it. Kept beside its words. */
export const isSeasonWinner = (fact: string): boolean => /^Your pick to win: /.test(fact);

/** An over or under between episodes (lane 7 part 15): your side, then the count you've seen ("You said over 6.5 · idols played: 4 so far");
 *  once it's past the line the answer is known, though its points wait for the season's end. */
export const lineWords = (l: { side: "over" | "under"; line: number; n: number; what: string | null }): string => {
  const count = `${l.what ? `${l.what.charAt(0).toLowerCase()}${l.what.slice(1)}: ` : ""}${n1(l.n)}`;
  return `You said ${l.side} ${n1(l.line)} · ${l.n > l.line ? `${l.side === "over" ? "right" : "wrong"}, ${count}` : `${count} so far`}`;
};

/** How a season with nobody else in the game ends: its number and what it's measured against, never a win; a pool on lives, the lives. */
export function aloneEnd(s: Pick<Seat, "lives" | "out" | "alone">, w: Pick<LeadWords, "line" | "chip" | "fact">): { line: string; chip: string; fact: string } {
  if (s.lives == null) return { line: w.line, chip: w.chip, fact: w.fact };
  const left = s.out || !s.lives ? "Out of lives" : `${s.lives} ${s.lives === 1 ? "life" : "lives"} left`;
  const fact = s.alone ? cap1(s.alone) : left;
  return { line: s.alone ? `${left} · ${s.alone}` : left, chip: s.out || !s.lives ? "Out" : `${s.lives} ${s.lives === 1 ? "life" : "lives"}`, fact };
}

/** What someone alone in a game is measured against: the game's own yardstick, else their best night of the ones they've seen. */
function aloneYard(g: Partial<Pick<GameView, "plays" | "through">>, yard: string | null): string | null {
  if (yard) return yard;
  const nights = nightsOf({ through: g.through ?? 0, plays: g.plays }, Object.keys(g.plays?.rows ?? {})[0] ?? "");
  return bestNightWords(nights, (n) => `Ep ${n}`);
}

/** The lead's words for a game as its production read gives it (Tonight, the Games tab, the page: glance.ts). */
export function glanceLead(gl: Pick<GlanceM, "field" | "design" | "now"> & Partial<Pick<GlanceM, "lines">>, g: Pick<GameView, "page" | "matchups" | "coop" | "table"> & Partial<Pick<GameView, "twists" | "teams" | "cast" | "calls" | "plays" | "through">>): LeadWords {
  if (nothingIn(g)) return { line: TO_COME, chip: "", watcher: TO_COME, fact: TO_COME };
  // Lane 5, C13: a game of season calls before a point: no place, your winner and whether they're still in (every view's lead).
  const winner = g.cast && g.calls ? seasonWinnerOf({ page: g.page, cast: g.cast, calls: g.calls }) : null;
  if (winner && !gl.field.some((p) => p.value !== 0)) {
    const line = seasonWinnerWords(winner);
    return { line, chip: winner.out ? "Out" : "Still in", watcher: "Nobody scores till the finale", fact: line };
  }
  // Your side of a cut to come, as glance.ts reads it for the page's plate.
  const me = gl.field.find((p) => p.you && !p.out);
  const next = g.twists?.cut ?? null;
  const side = cutSide(next?.stand, me?.playerId);
  const cut = side ? { ...side, after: next?.after ?? null, rule: cutRule(next?.stand, next?.after, next?.out ?? 1) } : null;
  return leadWords({
    once: askedOnce(g.page),
    held: g.page.facts?.bank != null,
    cut,
    lead: leadOf(g.page),
    seats: gl.field.map((p) => {
      const side = g.teams?.set ? g.teams.teams.find((t) => t.members.includes(p.playerId)) : null;
      return { name: p.name, place: p.place, value: p.value, you: p.you, out: p.out, lives: p.lives, record: p.record, side: side ? { id: side.id, points: side.points } : null, split: p.row?.split ?? null, ...(p.row?.alone !== undefined ? { alone: aloneYard(g, p.row.alone) } : {}) };
    }),
    raceTo: g.page.facts.raceTo,
    next: gl.now.opponent,
    result: g.matchups?.last?.result ?? null,
    match: matchOf(g.matchups, g.table.find((r) => r.you)?.playerId ?? null, (id) => g.table.find((r) => r.playerId === id)?.name ?? null),
    coop: g.coop ? { lives: g.coop.lives, result: g.coop.result ?? null } : null,
    // Roto ranks by roto points (lane 6 part 41: the watch along said "1 point ahead of Cy", where game-glance says "roto points");
    // Weekly Calls by right calls (lane 5). (Alone, a bank's number is the bank: "1,070", never "1,070 points".)
    unit: g.page.rank === "roto" ? "roto" : gl.design.value === "lines" ? "lines" : gl.design.value === "calls" ? "calls" : gl.design.value === "worth" ? "worth" : g.page.facts.bank != null && gl.field.length === 1 ? "bank" : "points",
  });
}

/** How a finished game was won (endHowOf), from its glance and its read, as Home and the bell say it from the standing: the Games tab's
 *  card, its opened season and Tonight's finals line. A cut that left one seat standing is won by that, whatever it's ranked by: the
 *  margin over someone knocked out weeks before says nothing. Null where nothing but the winner's name says it. */
export function glanceHow(gl: Pick<GlanceM, "byPlace" | "design">, g: Pick<GameView, "page" | "matchups"> & Partial<Pick<GameView, "coop" | "teams">>): string | null {
  const lead = leadOf(g.page);
  const top = gl.byPlace.filter((p) => p.place === 1);
  const cut = !!g.page.facts.cut;
  if (cut && lead !== "teams" && top.length === 1 && gl.byPlace.length > 1 && gl.byPlace.every((p) => p === top[0] || p.out)) return endHowOf({ lead: "still-in", seats: top.map((p) => ({ place: 1, value: p.value })), cut });
  const sideOf = (id: string) => (g.teams?.set ? g.teams.teams.find((t) => t.members.includes(id)) : null);
  return endHowOf({
    lead,
    seats: gl.byPlace.map((p) => {
      const side = sideOf(p.playerId);
      return { place: p.place, value: p.value, lives: p.lives, out: p.out, side: side ? { id: side.id, points: side.points } : null, ...(p.record ? { wins: p.record.wins } : {}) };
    }),
    coop: g.coop ? { lives: g.coop.lives, result: g.coop.result ?? null } : null,
    unit: g.page.facts.bank != null ? "bank" : gl.design.value === "lines" || gl.design.value === "calls" || gl.design.value === "worth" ? gl.design.value : "points",
    raceTo: g.page.facts.raceTo,
    cut,
    final: !!g.matchups && wonFinal(g.matchups.playoffs),
  });
}

/** How it ended: how it was won (glanceHow) and, one won or lost together, that as its whole line (togetherWords). */
export function glanceEnd(gl: Pick<GlanceM, "byPlace" | "design">, g: Pick<GameView, "page" | "matchups" | "table"> & Partial<Pick<GameView, "coop" | "teams">>): { how: string | null; together: string | null } {
  const how = glanceHow(gl, g);
  const sideOf = (id: string) => g.teams?.teams.find((t) => t.members.includes(id))?.id ?? null;
  return { how, together: togetherWords({ how, alone: g.table.length === 1, coop: g.coop, teams: g.teams?.set ? gl.byPlace.map((p) => ({ name: p.name, place: p.place, side: sideOf(p.playerId), you: p.you })) : null }) };
}

/** A game's lifecycle and its words, from its production read (the season's episode count where the game has no end of its own). */
export function glanceLife(gl: Pick<GlanceM, "byPlace" | "you" | "watcher" | "design">, g: Pick<GameView, "archived" | "over" | "drafting" | "pace" | "from" | "through" | "last" | "players" | "to" | "name" | "page" | "matchups"> & Partial<Pick<GameView, "coop" | "teams" | "plays">>, seasonLast?: number | null): { life: LifeState; line: string; chip: string } {
  const life = lifeOf(g, seasonLast);
  const top = gl.byPlace.filter((p) => p.place === 1);
  const you = gl.you;
  const words = lifeWords({
    life,
    game: g.name,
    starts: g.from,
    playing: g.players,
    how: life === "end" || life === "archived" ? glanceHow(gl, g) : null,
    winners: top.map((p) => (p.you ? "You" : p.name)),
    you: you ? { place: you.place, tied: gl.byPlace.some((p) => p !== you && p.place === you.place), won: you.place === 1 } : null,
    alone: you?.row?.alone !== undefined ? aloneEnd({ ...you, alone: aloneYard(g, you.row.alone ?? null) }, glanceLead(gl as GlanceM, g as GameView)) : null,
    ended: g.to ?? g.last ?? g.through,
  });
  return { life, ...words };
}
