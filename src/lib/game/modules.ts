import type { MainBlock } from "./game-page/grammar";
import { matchOf, type MatchIn } from "./match-words";
export { matchOf, roundName, type MatchIn } from "./match-words";
import type { GamePage } from "./game-page/compile";
import { GLANCE, num, seasonWinnerOf, type GlanceDesign, type GlanceM } from "./glance";
export { bestWords } from "./glance";
import type { GameView } from "./game-view";
import { NIGHT_ROWS, type NightRowDesign } from "./night-rows";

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
  claims: { group: "yours", sizes: at(null, null, null, "waivers.tsx") },
  "point-why": { group: "yours", sizes: at(null, null, "game-sheets.tsx the person sheet", "league-page.tsx Castaways") },
  // The user's ask of 2026-12-19 ~11:30 PM: each player's points split into scored-for, neutral and against (lane 2 builds it).
  "player-scoring": { group: "yours", sizes: at("league-page.tsx LineupEntry SplitLine", "people-look.tsx ScoreSpark", "cast-sheet.tsx GameSplit", "cast-sheet.tsx GameSplit") },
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
  /** A bingo game's values are lines; a bank's are its own number; roto's are roto points (lane 6 S4). */
  unit?: "points" | "lines" | "worth" | "roto" | "calls";
  /** The show's word for an episode, one and many (a game won by episodes won says it): "episode", "episodes" when left out. */
  parts?: [string, string];
  /** A cut to come (a guillotine), your side of it as the page reads it (glance.ts): whether the next cut takes you, and by how much
   *  you're safe or short. The page's plate says "At risk · 1 point from safe"; every view says the same, never "Still in · 2 left". */
  cut?: { going: boolean; margin: number | null } | null;
}

/**
 * A game won by weeks won on the reveal's game slide (lane 6 part 50): who won the episode is the change ("You won the week", "Ann won
 * the week", "You and Ann tied for the week"; a show's "episode"), the season in its weeks under it ("1st · 3 weeks won", "2nd · 1 week
 * won · 2 behind Ann"), never "Still 1st" over a points gap. `part`: the show's word for an episode, one and many. Null with nobody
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

/** Your last head-to-head game in words, for the reveal's game slide: "You lost to Riley by 2", "You beat Riley by 3", "You and Riley
 *  tied", "You beat the middle by 2"; the playoffs' round leads ("Semifinal · you beat Jordan by 4"). Picks right (lane 6 part 52, the
 *  Head-to-head pick'em) say the count, never a margin read as points: "You beat Sam 6 right to 4". Null before any game's played. */
export function matchLastWords(m: MatchIn | null | undefined): string | null {
  const l = m?.last;
  if (!l || !l.result) return null;
  const who = l.vs ? first(l.vs) : "the middle";
  // The margin bare, as Matchup's ink says it ("Riley won by 2").
  const by = n1(l.by);
  const count = m?.right && l.points != null && l.theirs != null ? `${n1(l.points)} right to ${n1(l.theirs)}` : null;
  // Said as one phrase, no dot: the reveal sets it big over two lines ("YOU BEAT SAM / 6 RIGHT TO 4"; a dot began line 2).
  const margin = count ? count : l.by === 0 ? "on the tiebreak" : `by ${by}`;
  const words = l.result === "win" ? `You beat ${who} ${margin}` : l.result === "loss" ? `You lost to ${who} ${margin}` : l.vs ? `You and ${who} tied${count ? ` ${count}` : ""}` : "You tied the middle";
  return l.round ? `${l.round} · ${words.charAt(0).toLowerCase()}${words.slice(1)}` : words;
}

const cap1 = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
const n1 = num;
const first = (s: string) => String(s ?? "").split(" ")[0];
/** "1 point", "2.5 points", "1 line" (always the word, never "pts"). */
export function amountOf(n: number, unit: LeadIn["unit"] = "points"): string {
  if (unit === "worth") return `$${n1(n)}`;
  const one = unit === "lines" ? "line" : unit === "roto" ? "roto point" : unit === "calls" ? "right call" : "point";
  return `${n1(n)} ${Math.abs(n) === 1 ? one : `${one}s`}`;
}
/** "Tied 2nd" / "2nd": a place in words (never "T2"). */
export const placeWords = (place: number, tied: boolean) => `${tied ? "Tied " : ""}${ordinal(place)}`;

/** A chip and its fact as one line ("Tied 1st with Alex", "2nd · 1 point behind Jordan"): a fact that names who shares the place
 *  ("With Alex") runs on from it, any other after a dot. */
export const chipAndFact = (chip: string | null | undefined, fact: string | null | undefined): string =>
  !chip ? (fact ?? "") : !fact ? chip : /^With /.test(fact) ? `${chip} ${fact.charAt(0).toLowerCase()}${fact.slice(1)}` : `${chip} · ${fact}`;
const record = (r: Seat["record"]) => {
  if (!r) return "no games yet";
  const w = `${r.wins} ${r.wins === 1 ? "win" : "wins"}, ${r.losses} ${r.losses === 1 ? "loss" : "losses"}`;
  return r.ties ? `${w}, ${r.ties} ${r.ties === 1 ? "tie" : "ties"}` : w;
};
const andList = (xs: string[]) => (xs.length <= 1 ? xs.join("") : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs[0]} and ${xs.length - 1} more`);

/** The most letters a glance row's fact holds on one line at 390 beside its chip (13.5 px, Inter). */
export const FACT_ROOM = 40;
/** "<lead> · with Riley" / "· with Riley and Sam" / "· with 2 others" when the names would pass FACT_ROOM: the chip beside it says
 *  the shared place ("Tied 1st"), so the fact names who, never "tied" again (the main session, 2026-12-20: "Tied 1st · Tied with
 *  Alex" says tied twice; part 34: a chip said "1st" over a row saying the place is shared). */
function tieAfter(lead: string | null, names: string[]): string {
  if (!names.length) return lead ?? "";
  const named = `with ${andList(names)}`;
  const counted = `with ${names.length} others`;
  const join = (t: string) => (lead ? `${lead} · ${t}` : t.charAt(0).toUpperCase() + t.slice(1));
  return names.length === 1 || join(named).length <= FACT_ROOM ? join(named) : join(counted);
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
  const seats = [...x.seats].sort((a, b) => a.place - b.place || b.value - a.value);
  const live = seats.filter((s) => !s.out);
  const leader = seats[0] ?? null;
  const you = seats.find((s) => s.you) ?? null;
  // Level on the measure, and in a game whose table breaks a tie by rule (head to head's seeds, categories won) on the table too: a
  // tie it broke isn't one (lane 6 part 47: a Season league's 2nd seed read "Tied 2nd" on the same record as the 1st).
  const broken = x.lead === "head-to-head" || x.lead === "categories";
  const tiedWith = (s: Seat) => seats.filter((o) => o !== s && o.value === s.value && (!broken || o.place === s.place) && !!o.out === !!s.out);
  const next = (s: Seat) => live.filter((o) => o.value > s.value).sort((a, b) => a.value - b.value)[0] ?? null;
  const below = (s: Seat) => live.filter((o) => o.value < s.value).sort((a, b) => b.value - a.value)[0] ?? null;
  const second = leader ? (seats.find((s) => s !== leader && s.value < leader.value) ?? null) : null;
  const leads = (s: Seat | null) => {
    if (!s) return "Nobody's on the board yet";
    const ties = tiedWith(s);
    return ties.length ? `${andList([first(s.name), ...ties.map((t) => first(t.name))])} lead` : `${first(s.name)} leads`;
  };
  // A place and its gap, the grammar every lead but co-op and head to head speaks.
  const placeGap = (s: Seat, gapUnit: (n: number) => string) => {
    const ties = tiedWith(s);
    const head = placeWords(s.place, ties.length > 0);
    const up = next(s);
    if (up) return `${head} · ${gapUnit(up.value - s.value)} behind ${first(up.name)}`;
    if (ties.length) return `${head} with ${andList(ties.map((t) => first(t.name)))}`;
    const down = below(s);
    return down ? `${head} · ${gapUnit(s.value - down.value)} ahead of ${first(down.name)}` : head;
  };
  // Beside a chip that says the place: the gap first, then the tie with whom ("1 point behind Jordan · tied with Riley"), so a glance
  // row holds it on one line at 390 (the main session's read: "Tied with Riley and Sam · 1 point behind Jo…"); two or more tied are
  // named while the fact keeps to FACT_ROOM letters, else counted ("tied with 2 others").
  const gapFact = (s: Seat, gapUnit: (n: number) => string) => {
    const ties = tiedWith(s);
    const up = next(s);
    const down = below(s);
    const gap = up ? `${gapUnit(up.value - s.value)} behind ${first(up.name)}` : !ties.length && down ? `${gapUnit(s.value - down.value)} ahead of ${first(down.name)}` : null;
    const words = tieAfter(gap, ties.map((t) => first(t.name)));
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

  switch (x.lead) {
    case "streak": {
      const run = (n: number) => `${n1(n)} in a row`;
      const watcher = leader ? `${leads(leader)} · ${run(leader.value)}` : leads(null);
      if (!you) return { line: watcher, chip: leader ? run(leader.value) : "", watcher };
      if (you.out) return { line: `Out · your run ended at ${n1(you.value)}`, chip: "Out", watcher, fact: `Your run ended at ${n1(you.value)}` };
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
      if (you.out) return { line: `Out · ${left} still in`, chip: "Out", watcher };
      // A cut to come (lane 3 part 4: the guillotine's Games row said "Still in · 2 left" where its page said "At risk").
      if (x.cut) {
        const m = x.cut.margin != null ? pts(x.cut.margin) : null;
        if (x.cut.going) return { line: m ? `At risk · ${m} from safe` : "At risk", chip: "At risk", watcher, fact: m ? `${m} from safe` : "At risk" };
        return { line: `${placeWords(you.place, tiedWith(you).length > 0)} · safe${m ? ` · ${m} above the cut` : ""}`, chip: chipPlace(you), watcher, fact: m ? `Safe · ${m} above the cut` : "Safe" };
      }
      // A pool on lives with others still in (lane 4, part 3): the place by lives and the gap in lives, as the page's plate and Tonight's
      // card say it ("Tied 1st with Sam · 1 life ahead of Riley"); the chip keeps the lives (hearts on the watch along).
      if (you.lives != null && live.length > 1) {
        // The place is the engine's (lives, then points), as the page's plate says it (lane 4 part 5's check: sam's Games row said
        // "Tied 1st with Alex and Riley" where Standings said "Tied 2nd with Riley"); the gap is in lives.
        const lv = (s: Seat) => s.lives ?? 0;
        const ties = live.filter((s) => s !== you && s.place === you.place);
        const ahead = live.filter((s) => lv(s) > lv(you)).sort((a, b) => lv(a) - lv(b));
        const behind = live.filter((s) => lv(s) < lv(you)).sort((a, b) => lv(b) - lv(a));
        const place = `${ties.length ? "Tied " : ""}${ordinal(you.place)}${ties.length ? ` with ${ties.length > 2 ? `${ties.length} others` : ties.map((t) => first(t.name)).join(" and ")}` : ""}`;
        const gap = ahead[0] ? `${lives(lv(ahead[0]) - lv(you))} behind ${first(ahead[0].name)}` : behind[0] ? `${lives(lv(you) - lv(behind[0]))} ahead of ${first(behind[0].name)}` : `${lives(you.lives)} left`;
        return { line: `${place} · ${gap}`, chip: lives(you.lives), watcher, fact: `${place} · ${gap}` };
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
      if (x.live && next) {
        const d = x.live.you - x.live.them;
        const line = d > 0 ? `${first(next)} · up ${n1(d)}` : d < 0 ? `${first(next)} · down ${n1(-d)}` : `${first(next)} · level`;
        return { line, chip: d > 0 ? `Up ${n1(d)}` : d < 0 ? `Down ${n1(-d)}` : "Level", watcher, fact: `Playing ${first(next)}${m?.round ? ` · ${m.round}` : ""}` };
      }
      const head = m?.round ?? placeWords(you.place, tiedWith(you).length > 0);
      const tail = next ? `${first(next)} next` : m?.bye ? `you sit out Ep ${m.bye}` : null;
      const line = m?.out ? "Out of the playoffs" : tail ? `${head} · ${tail}` : `${head} · ${record(you.record)}`;
      const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
      if (!m) {
        const result = x.result ?? null;
        return { line, chip: result === "win" ? "Won" : result === "loss" ? "Lost" : result === "tie" ? "Tied" : chipPlace(you), watcher, fact: result ? line : cap(tail ?? record(you.record)) };
      }
      // Impeccable clarify (lane 2, part 2): the chip column asks one question down every row, so the chip stays your place; the fact
      // says the news in Matchup's own words ("Riley won by 2") and then what's next, within a glance row's room.
      // In the playoffs the round and whom say it (reaching it says you won); out of them, news first.
      if (m.round && !m.out) return { line, chip: chipPlace(you), watcher, fact: line };
      const l = m.last;
      // Picks right (lane 6 part 52): the count, one grammar with the page and the bell ("You beat Sam · 6 right to 4"), never "by 2"
      // read as points; past the row's room the news alone (the line says whom you play next).
      const by = (n: number) => (m.right && l?.points != null && l.theirs != null ? (l.result === "loss" ? `· ${n1(l.theirs)} right to ${n1(l.points)}` : `· ${n1(l.points)} right to ${n1(l.theirs)}`) : n === 0 ? "on the tiebreak" : `by ${n1(n)}`);
      const news = l?.result && l.vs ? (l.result === "win" ? `You beat ${first(l.vs)} ${by(l.by)}` : l.result === "loss" ? `${first(l.vs)} won ${by(l.by)}` : `You and ${first(l.vs)} tied`) : null;
      const after = m.out ? "out of the playoffs" : tail;
      const both = [news, after].filter(Boolean).join(" · ");
      const fact = cap(both.length <= FACT_ROOM ? both : (news ?? after ?? record(you.record)));
      return { line, chip: m.out ? "Out" : chipPlace(you), watcher, fact };
    }
    case "co-op": {
      const c = x.coop;
      const line = !c ? "The couch together" : c.result === "won" ? "The couch won" : c.result === "lost" ? "The couch lost" : `The couch has ${c.lives} ${c.lives === 1 ? "life" : "lives"} left`;
      return { line, chip: c ? (c.result ? (c.result === "won" ? "Won" : "Lost") : `${c.lives} ${c.lives === 1 ? "life" : "lives"}`) : "", watcher: line };
    }
    case "race": {
      const to = x.raceTo ?? 0;
      const left = (s: Seat) => Math.max(0, to - s.value);
      const watcher = leader ? `${first(leader.name)} is ${pts(left(leader))} from the finish` : leads(null);
      if (!you) return { line: watcher, chip: "", watcher };
      // The chip the place, the line the distances (lane 3 part 5: the Games row said "29 to go" over "29 points to the finish").
      const them = leader && leader !== you && leader.value > you.value ? ` · ${first(leader.name)} needs ${n1(left(leader))}` : "";
      return { line: `${pts(left(you))} to the finish${them}`, chip: chipPlace(you), watcher };
    }
    case "weeks-won": {
      // Lane 2 part 3 (W15): in the show's word, as the plate says it ("3 episodes won"), the gap a bare count ("1 behind Jordan"); the
      // chip is the place, as every lead's.
      const part = x.parts ?? ["episode", "episodes"];
      const wk = (n: number) => `${n1(n)} ${n === 1 ? part[0] : part[1]} won`;
      const watcher = leader ? `${leads(leader)} · ${wk(leader.value)}` : leads(null);
      if (!you) return { line: watcher, chip: "", watcher };
      const up = next(you);
      const gap = up ? `${n1(up.value - you.value)} behind ${first(up.name)}` : null;
      const line = [`${placeWords(you.place, tiedWith(you).length > 0)} · ${wk(you.value)}`, gap].filter(Boolean).join(" · ");
      const both = [wk(you.value), gap].filter(Boolean).join(" · ");
      return { line, chip: chipPlace(you), watcher, fact: cap1(both.length <= FACT_ROOM ? both : wk(you.value)) };
    }
    case "worth": {
      const w = (n: number) => `worth $${n1(n)}`;
      const watcher = leader ? `${leads(leader)} · ${w(leader.value)}` : leads(null);
      if (!you) return { line: watcher, chip: "", watcher };
      return { line: `${placeWords(you.place, tiedWith(you).length > 0)} · ${w(you.value)}`, chip: chipPlace(you), watcher };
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
      const teams = [...sides.values()].sort((a, b) => a.place - b.place || b.points - a.points);
      const mine = teams.find((t) => t.you) ?? null;
      const top = teams[0] ?? null;
      const name = (t: { names: string[] }) => andList(t.names);
      const watcher = !top ? leads(null) : teams[1] && teams[1].points < top.points ? `${name(top).replace(/^./, (c) => c.toUpperCase())} lead · ${pts(top.points - teams[1].points)} ahead` : `${name(top).replace(/^./, (c) => c.toUpperCase())} lead`;
      if (!you || !mine) return { line: watcher, chip: you ? chipPlace(you) : "", watcher };
      const tied = teams.some((t) => t !== mine && t.place === mine.place);
      const mates = mine.names.filter((n) => n !== "you");
      const ahead = teams.filter((t) => t.place < mine.place).at(-1) ?? null;
      const behind = teams.find((t) => t.place > mine.place) ?? null;
      const gap = ahead ? `${pts(ahead.points - mine.points)} behind ${name(ahead)}` : behind ? `${pts(mine.points - behind.points)} ahead of ${name(behind)}` : "";
      const head = `${placeWords(mine.place, tied)}${mates.length ? ` with ${andList(mates)}` : ""}`;
      const line = gap ? `${head} · ${gap}` : head;
      const fact = gap && gap.length <= FACT_ROOM ? gap.charAt(0).toUpperCase() + gap.slice(1) : mates.length ? `With ${andList(mates)}` : gap;
      return { line, chip: ordinal(mine.place), watcher, fact };
    }
    default: {
      // A points race, and every lead that ranks by a total (objectives, stages' overall, categories' roto).
      const watcher = watcherGap(pts);
      if (!you) return { line: watcher, chip: "", watcher };
      return { line: placeGap(you, pts), chip: chipPlace(you), watcher, fact: gapFact(you, pts) };
    }
  }
}

export interface LifeIn {
  life: LifeState;
  game: string;
  /** Its first episode (before the start), and how many are playing. */
  starts?: number | null;
  playing?: number;
  /** The draft: whether it's your turn, whose it is, and when it starts. */
  draft?: { yours: boolean; who?: string | null; when?: string | null } | null;
  /** The finale: what must happen for you to win, in words ("Jenna wins"); null where nothing can make you win. */
  winIf?: string | null;
  /** The end: the winners (names), your place and whether you're one of them; the episode it ended. */
  winners?: string[];
  you?: { place: number; tied: boolean; won: boolean } | null;
  ended?: number | null;
}

/** The lifecycle card's words at G (the bell, the push, the Games row's line, the chip's), the game's name left to the view. */
export function lifeWords(x: LifeIn): { line: string; chip: string } {
  switch (x.life) {
    case "before":
      return { line: `Starts${x.starts ? ` Ep ${x.starts}` : " soon"}${x.playing ? ` · ${x.playing} playing` : ""}`, chip: "Starts" };
    case "draft":
      if (x.draft?.yours) return { line: "Your turn in the draft", chip: "Your turn" };
      return { line: x.draft?.who ? `${first(x.draft.who)}'s turn in the draft` : x.draft?.when ? `Draft ${x.draft.when}` : "The draft", chip: "Draft" };
    case "final":
      return { line: x.winIf ? `Finale · you win if ${x.winIf}` : "Finale next", chip: "Finale" };
    case "end":
    case "archived": {
      const w = x.winners ?? [];
      const yours = x.you;
      let line: string;
      if (!w.length) line = "It's over";
      else if (yours?.won) line = w.length > 1 ? `You and ${andList(w.filter(Boolean).slice(1).map(first))} tied for 1st` : "You won";
      else line = `${andList(w.map(first))} won${yours ? ` · you were ${placeWords(yours.place, yours.tied).toLowerCase().replace(/^tied/, "tied")}` : ""}`;
      if (x.life === "archived") line = `Ended${x.ended ? ` Ep ${x.ended}` : ""} · ${line.replace(/^You won$/, "you won")}`;
      // The chip is your finish (a 50 px chip can't hold "Riley won"): "Won", else your place.
      return { line, chip: yours?.won ? "Won" : yours ? ordinal(yours.place) : "Over" };
    }
    default:
      return { line: "", chip: "" };
  }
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

export function cardWords(lead: Pick<LeadWords, "chip" | "fact">, life: { life: LifeState; line: string }, you: { place: number } | null, finaleTimes: number | null = null): { chip: string | null; fact: string; won: boolean } {
  const over = life.life === "end" || life.life === "archived";
  const chip = !you || life.life === "before" || life.life === "draft" ? null : over ? ordinal(you.place) : lead.chip || null;
  const fact =
    life.life === "before" || life.life === "draft"
      ? life.line
      : life.life === "final"
        ? // Head to head's own next (out of the playoffs, the final and whom) says it; "Finale next" would say it twice or wrongly.
          /^Out of|\bnext\b/i.test(lead.fact)
          ? lead.fact
          : // The finale's one mark first (lane 4, A19's "first in the mark order"): it counts double. "Tonight" only fits the night
            // itself, and the final state runs from the episode before: "Finale counts double" holds all week.
            [finaleTimes ? `Finale counts ${finaleTimes === 2 ? "double" : finaleTimes === 3 ? "triple" : `${finaleTimes}×`}` : "Finale next", lead.fact ? lead.fact.split(" · ")[0] : null].filter(Boolean).join(" · ")
        : over
          ? life.line.replace(/ · you were .*$/, "").replace(/^Ended Ep \d+ · /, "")
          : lead.fact;
  return { chip, fact, won: over && you?.place === 1 };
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

/** A game's end as a push and a bell line (l1-views-shape.md §5: the lock screen cuts a title after a dozen letters, so the news
 *  leads): "You won Lineup League" / "Final results"; "You and Riley tied" / "for 1st in Pool Party · final results"; "Riley won
 *  Lineup League" / "You were 2nd · final results". */
export function endNotice(game: string, winners: string[], you: { place: number; tied: boolean; won: boolean } | null): { title: string; body: string } {
  const others = winners.filter((w) => w !== "You").map(first);
  if (you?.won && winners.length > 1) return { title: `You and ${andList(others)} tied`, body: `for 1st in ${game} · final results` };
  if (you?.won) return { title: `You won ${game}`, body: "Final results" };
  const who = winners.length ? `${andList(others)} ${winners.length > 1 ? "tied" : "won"}` : "It's over";
  const title = winners.length > 1 ? `${who} in ${game}` : winners.length ? `${who} ${game}` : `${game} is over`;
  return { title, body: you ? `You were ${placeWords(you.place, you.tied).toLowerCase()} · final results` : "Final results" };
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

/** Your side of a cut to come from the seats as they stand (glance.ts's cut line, for the reads that have no glance: the Games row's
 *  hub, the watch along): the bottom `out` of those still in go, so whether you're among them and by how much you're short or safe.
 *  Null when you're out, or nobody or everybody would go. */
export function cutSide(seats: { value: number; you: boolean; out?: boolean }[], out: number | "half"): { going: boolean; margin: number } | null {
  const still = seats.filter((s) => !s.out).sort((a, b) => a.value - b.value);
  const n = out === "half" ? Math.floor(still.length / 2) : out;
  const me = still.findIndex((s) => s.you);
  if (me < 0 || n <= 0 || still.length <= n) return null;
  const going = me < n;
  return { going, margin: Math.abs(still[me].value - (going ? still[n].value : still[n - 1].value)) };
}

/** The lead's words for a game as its production read gives it (Tonight, the Games tab, the page: glance.ts). */
export function glanceLead(gl: Pick<GlanceM, "field" | "design" | "now"> & Partial<Pick<GlanceM, "lines">>, g: Pick<GameView, "page" | "matchups" | "coop" | "table"> & Partial<Pick<GameView, "teams" | "cast" | "calls">>): LeadWords {
  // Lane 5, C13: a game of season calls before a point: no place, your winner and whether they're still in (every view's lead).
  const winner = g.cast && g.calls ? seasonWinnerOf({ page: g.page, cast: g.cast, calls: g.calls }) : null;
  if (winner && !gl.field.some((p) => p.value !== 0)) {
    const line = `Your winner: ${first(winner.name)} · ${winner.out ? "out" : "still in"}`;
    return { line, chip: winner.out ? "Out" : "Still in", watcher: "Nobody scores till the finale", fact: line };
  }
  // Your side of a cut to come, as glance.ts reads it for the page's plate.
  const line = gl.lines?.find((l) => l.kind === "cut");
  const me = gl.field.find((p) => p.you && !p.out);
  const going = !!(me && line?.going?.includes(me.playerId));
  const cut = line && me ? { going, margin: line.between ? Math.abs(me.value - (going ? line.between[1] : line.between[0])) : null } : null;
  return leadWords({
    cut,
    lead: leadOf(g.page),
    seats: gl.field.map((p) => {
      const side = g.teams?.set ? g.teams.teams.find((t) => t.members.includes(p.playerId)) : null;
      return { name: p.name, place: p.place, value: p.value, you: p.you, out: p.out, lives: p.lives, record: p.record, side: side ? { id: side.id, points: side.points } : null };
    }),
    raceTo: g.page.facts.raceTo,
    next: gl.now.opponent,
    result: g.matchups?.last?.result ?? null,
    match: matchOf(g.matchups, g.table.find((r) => r.you)?.playerId ?? null, (id) => g.table.find((r) => r.playerId === id)?.name ?? null),
    coop: g.coop ? { lives: g.coop.lives, result: g.coop.result ?? null } : null,
    // Roto ranks by roto points (lane 6 part 41: the watch along said "1 point ahead of Cy", where game-glance says "roto points");
    // Weekly Calls by right calls (lane 5).
    unit: g.page.rank === "roto" ? "roto" : gl.design.value === "lines" ? "lines" : gl.design.value === "calls" ? "calls" : gl.design.value === "worth" ? "worth" : "points",
  });
}

/** A game's lifecycle and its words, from its production read (the season's episode count where the game has no end of its own). */
export function glanceLife(gl: Pick<GlanceM, "byPlace" | "you" | "watcher">, g: Pick<GameView, "archived" | "over" | "drafting" | "pace" | "from" | "through" | "last" | "players" | "to" | "name">, seasonLast?: number | null): { life: LifeState; line: string; chip: string } {
  const life = lifeOf(g, seasonLast);
  const top = gl.byPlace.filter((p) => p.place === 1);
  const you = gl.you;
  const words = lifeWords({
    life,
    game: g.name,
    starts: g.from,
    playing: g.players,
    winners: top.map((p) => (p.you ? "You" : p.name)),
    you: you ? { place: you.place, tied: gl.byPlace.some((p) => p !== you && p.place === you.place), won: you.place === 1 } : null,
    ended: g.to ?? g.last ?? g.through,
  });
  return { life, ...words };
}
