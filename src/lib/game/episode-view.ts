import type { Castaway, Episode, LeagueState } from "./types";
import StateLogic from "./state-logic.js";
import type { GamePieces } from "./state-logic.js";
import { castawayEpisodeStats } from "./active-roster-rows";
import { secretEvents } from "./cast-stats";
import { episodeRecapWins, tribeAtEpisode } from "./episode-recap";
import { gameView, type GameCalls, type GameRefIn, type TableRow, type UserOf } from "./game-view";
import { rec, recordWords } from "./glance";
import { matchLastWords, matchOf } from "./modules";
import { signed } from "./lineup-view";
import { categoriesOf, weekFor } from "../sports/categories-view";
import { finishOf, isBetSettled, isKnockedOut, publicMediaSrc } from "./selectors";
import { teamEpisodeBreakdown } from "./team-episode-breakdown";

// The episodes of one season game as the new design shows them (docs/PLAN-new-design.md step 2): each episode
// you've seen with who went home, what happened, the top scorers and your line in the game; and the reveal of one
// episode (its beats: what happened, who went home, your lineup, your other games, the table moving). Built from
// the viewer's own copy at a mark (GhostLogic.viewFor), so it never says anything past what they've revealed:
// the reveal of episode n is the copy at n, against the copy at n - 1. Pure, for the tests; the server merges a
// couch's games on a season (season-episodes.ts).

/** The tribe or team someone was in for an episode, for the angled end of their plate (the merge's colour once merged). */
export interface FaceTribe {
  name: string;
  colour: string;
}

/** Someone the reveal names, as a plate: their face and the tribe they were in for the episode. */
export interface RevealFace {
  id: string;
  name: string;
  photo: string | null;
  tribe: FaceTribe | null;
}

export interface OutFace {
  id: string;
  name: string;
  photo: string | null;
  /** The tribe they left from (absent on a reveal made before plates carried it). */
  tribe?: FaceTribe | null;
  method: string | null;
  /** Where they finished: the winner 1st. */
  place: number | null;
  /** Knocked out (not a finalist). */
  knocked: boolean;
  /** How they finished when they reached the end (selectors.ts finishOf): the winner "won", a finalist "final"; null when knocked out.
   *  Absent on a reveal made before it carried one (exits.ts exitTag goes by knocked and place then). */
  finish?: "won" | "final" | null;
  /** On the viewer's team (round e3r §6: the out slide tags your own). */
  mine?: boolean;
}

/** One game's line for an episode: "+6" and who scored it, "Survived", "All safe". */
export interface GameNight {
  leagueId: string;
  /** The game's own name ("Lineup League": one name a game); `gameName` is its kind, for its colour. */
  name?: string;
  gameName: string;
  gameType: string;
  big: string;
  line: string;
  /** Weekly Lineup's points for it, while only the early results are in: "so far". */
  soFar?: boolean;
  /** Your move for it never came in: nobody started, or no pick (the reminder ask's "slipped by", remind.tsx). */
  missed?: boolean;
}

export interface Happened {
  label: string;
  /** A tribe that won as one (`colour` its own, `members` who won it), or someone on their own (`face`, `colour` null). */
  winners: { name: string; colour: string | null; face?: RevealFace; members?: RevealFace[] }[];
}

export interface Scorer {
  name: string;
  photo: string | null;
  points: number;
}

export interface EpisodeSeen {
  number: number;
  stage: "early" | "final";
  out: OutFace[];
  happened: Happened[];
  /** The episode's best scorers (a game that scores moments); empty otherwise. */
  scorers: Scorer[];
  lines: GameNight[];
}

const first = (name: string) => name.split(" ")[0];

/** The tribe `c` was in for episode `n`, by its colour. */
function tribeIn(view: LeagueState, c: Castaway, n: number): FaceTribe | null {
  const id = tribeAtEpisode(view, c, n);
  const t = id ? view.tribes.find((x) => x.id === id) : null;
  return t ? { name: t.name, colour: t.color } : null;
}

/** Someone as the reveal's plates draw them in episode `n`. */
export function faceIn(view: LeagueState, c: Castaway, n: number): RevealFace {
  return { id: c.id, name: c.name, photo: publicMediaSrc(c.photoUrl), tribe: tribeIn(view, c, n) };
}

/** "Brady", "Brady and Danny". */
const names = (list: string[]) => (list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

/** Who left in this episode, as faces. */
export function outsOf(view: LeagueState, ep: Episode): OutFace[] {
  return view.castaways
    .filter((c) => c.status === "eliminated" && c.exitEpisodeId === ep.id)
    .sort((a, b) => (a.placementOrder ?? 0) - (b.placementOrder ?? 0))
    .map((c) => ({
      id: c.id,
      name: c.name,
      photo: publicMediaSrc(c.photoUrl),
      tribe: tribeIn(view, c, ep.number),
      method: c.exitMethod ?? null,
      place: c.placementOrder ? view.castaways.length - c.placementOrder + 1 : null,
      knocked: isKnockedOut(view, c),
      finish: finishOf(view, c),
    }));
}

function happenedIn(view: LeagueState, ep: Episode): Happened[] {
  return episodeRecapWins(view, ep).map((w) => ({
    label: w.label,
    winners: [
      ...w.tribes.map((t) => ({ name: t.tribe.name, colour: t.tribe.color, members: t.members.map((c) => faceIn(view, c, ep.number)) })),
      ...w.castaways.map((c) => ({ name: first(c.name), colour: null, face: faceIn(view, c, ep.number) })),
    ],
  }));
}

/**
 * What gives away a secret role (the Traitors' faction: cast-stats.ts secretEvents) for someone still in at your mark (BACKLOG 118):
 * a result that tells it is told once they've left, as the episode's results and the cast's stats tell it (episode-results.ts).
 */
function telling(view: LeagueState): (c: Castaway, type: string) => boolean {
  const secret = secretEvents(StateLogic.formatOf(view), null);
  return (c, type) => secret.has(type) && c.status !== "eliminated";
}

// Best ball scores by moments as a lineup does, its best counted (lane 3 part 2: its reveal told Outlast's "2 of 4 still in").
const byMoments = (p: { hasActiveRoster?: boolean; hasBestBall?: boolean }) => !!(p.hasActiveRoster || p.hasBestBall);

function scorersIn(view: LeagueState, ep: Episode): Scorer[] {
  if (!byMoments(StateLogic.piecesOf(view))) return [];
  const tells = telling(view);
  return view.castaways
    .map((c) => ({ name: c.name, photo: publicMediaSrc(c.photoUrl), points: castawayEpisodeStats(view, ep.id, c.id, (type) => !tells(c, type)).total }))
    .filter((s) => s.points > 0)
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .slice(0, 5);
}

/** Your team in an Outlast or Weekly Lineup game, every castaway you've had. */
const teamOf = (view: LeagueState, me: string) => view.castaways.filter((c) => c.ownerIds.includes(me));
const exitNumber = (view: LeagueState, c: Castaway) => view.episodes.find((e) => e.id === c.exitEpisodeId)?.number ?? null;

/** The finale's call for the seat, on the night the winner's crowned (round e3o: Outlast's one move after the draft was never told):
 *  "You called it: Aubry · +3", "Your call: Joe · finished 2nd · +0", "No call"; null for a game with no such call, or with no answers
 *  read (never "No call" for a sheet that failed to load). */
function finaleCall(view: LeagueState, sheet: RevealSheet | undefined, finished: (c: Castaway) => string): string | null {
  type Ask = { id: string; asked?: string; closes?: string; answer?: string; points?: number };
  const q = ((StateLogic.gameOf(view) as { ask?: Ask[] }).ask ?? []).find((x) => x.asked === "once" && x.closes === "finale" && x.answer === "person");
  if (!q || !sheet) return null;
  const id = sheet.called?.[q.id];
  if (!id) return "No call";
  const c = view.castaways.find((x) => x.id === id);
  if (!c) return null;
  return StateLogic.isWinnerExit(view, c.exitMethod) ? `You called it: ${first(c.name)} · +${q.points ?? 0}` : `Your call: ${first(c.name)} · ${finished(c)} · +0`;
}

/** How a Prediction Sheet's night went for you, by episode (answer-points.ts sheetNights): what you answered, how many of those are
 *  settled, how many of those didn't count (off: nobody went home), right, and what they earned. */
export type SheetNights = Map<number, { answered: number; settled: number; off: number; right: number; earned: number; /** What the night's bonus bets covered of its losing stakes (in `earned` already). */ covered?: number }>;

/** Your line in one game for an episode you've seen (a copy at or past it). `sheet`: a Prediction Sheet's nights. */
export function nightIn(game: GameRefIn, view: LeagueState, me: string, ep: Episode, sheet?: SheetNights): GameNight {
  const base = { leagueId: game.leagueId, name: game.name, gameName: game.gameName, gameType: game.gameType };
  if (!StateLogic.inPlay(view, ep.number)) {
    // A game waiting for its phase (step A3) hasn't started either.
    const start = StateLogic.startEpisode(view);
    return { ...base, big: "—", line: start === null || ep.number < start ? "Before the game started" : "After the game ended" };
  }
  const pieces = StateLogic.piecesOf(view);
  if (pieces.hasQuestions) {
    // A Prediction Sheet (step A4 part 2): its answers aren't in the state, so the server says how the night went (sheet).
    // A sheet that asks only for the season (who wins) has nothing for an episode: that isn't a miss.
    if (!StateLogic.AnswerLogic.questions(view).some((q: { asked: string }) => q.asked !== "once")) return { ...base, big: "—", line: "Its questions are for the season" };
    // Its answers couldn't be read: say nothing rather than call it a miss.
    if (!sheet) return { ...base, big: "—", line: "See how your sheet went" };
    const n = sheet.get(ep.number);
    if (!n || !n.answered) return { ...base, big: "No sheet", line: "You didn't answer this one", missed: true };
    if (!n.settled) return { ...base, big: "Waiting", line: `${n.answered} ${n.answered === 1 ? "answer" : "answers"} still to settle` };
    const counted = n.settled - n.off;
    const off = n.off ? `${n.off} didn't count` : "";
    return { ...base, big: `${signed(n.earned)} ${Math.abs(n.earned) === 1 ? "pt" : "pts"}`, line: counted ? `${n.right} of ${counted} right${off ? ` · ${off}` : ""}` : `It didn't count${n.off > 1 ? ` (${n.off})` : ""}` };
  }
  if (byMoments(pieces)) {
    const b = teamEpisodeBreakdown(view, ep.id, me);
    const soFar = StateLogic.resultsStage(ep) === "early";
    const who = b.started.map((s) => `${first(s.c.name)} ${signed(s.points)}`).join(" · ");
    return { ...base, big: `${signed(b.total)}${soFar ? " so far" : ""}`, line: who || "Nobody started", soFar, ...(who ? {} : { missed: true }) };
  }
  if (pieces.hasWeeklyPicks) {
    const row = StateLogic.pickEmHistory(view, me).rows.find((r) => r.episode === ep.number);
    const c = row?.castawayId ? StateLogic.getCastaway(view, row.castawayId) : null;
    if (!row || row.correct === null) return { ...base, big: "Waiting", line: c ? `You picked ${first(c.name)}` : "No pick yet" };
    if (!c) return { ...base, big: "No pick", line: "Streak reset", missed: true };
    // Right, and gone all the same: a way out this pool doesn't count (docs/PLAN-at-risk.md).
    if (row.correct && row.leftAnyway) return { ...base, big: "Safe", line: `${first(c.name)}: ${row.leftAnyway.toLowerCase()}, which doesn't count here · streak ${row.streak}` };
    return row.correct
      ? { ...base, big: "Survived", line: `You picked ${first(c.name)} · streak ${row.streak}` }
      : { ...base, big: "Went home", line: `You picked ${first(c.name)} · streak reset` };
  }
  // A game in stages has no team of its own (its stages hold them): its night is the stage it was played in, and the points that
  // stage gave you that episode (the walk's tables, stages.ts), never "0 of 0 still in" (docs/PLAN-game-preview.md, Noticed 3).
  if (StateLogic.StageLogic.on(view)) {
    type Entry = { episode: number; rows: { playerId: string; points: number }[] };
    const walk = StateLogic.StageLogic.walkOf(view) as { stages: { key: string; entries?: Entry[] }[] } | null;
    const st = walk?.stages.find((x) => (x.entries ?? []).some((e) => e.episode === ep.number));
    const at = st?.entries?.find((e) => e.episode === ep.number);
    if (st && at) {
      const before = (st.entries ?? []).filter((e) => e.episode < ep.number).pop();
      const pts = (e?: Entry) => e?.rows.find((r) => r.playerId === me)?.points ?? 0;
      const d = pts(at) - pts(before);
      const id = StateLogic.StageLogic.copyOf(st.key) ?? st.key;
      const name = (StateLogic.StageLogic.stages(view) as { id: string; name?: string | null }[]).find((x) => x.id === id)?.name ?? null;
      return { ...base, big: `${signed(d)} ${Math.abs(d) === 1 ? "pt" : "pts"}`, line: name ?? "From its stage" };
    }
    return { ...base, big: "—", line: "Its stages score it" };
  }
  const team = teamOf(view, me);
  const lost = team.filter((c) => exitNumber(view, c) === ep.number && isKnockedOut(view, c));
  const still = team.filter((c) => c.status !== "eliminated" || (exitNumber(view, c) ?? 0) > ep.number).length;
  return { ...base, big: lost.length ? `Lost ${names(lost.map((c) => first(c.name)))}` : "All safe", line: `${still} of ${team.length} still in after this episode` };
}

/** Your predictions on an episode, once graded: "1 of 2 · +2". Null when you made none that are graded. */
function predictionsIn(game: GameRefIn, view: LeagueState, me: string, ep: Episode): GameNight | null {
  if (!StateLogic.betsOn(view)) return null;
  const mine = (ep.bets || [])
    .filter((b) => isBetSettled(b))
    .map((b) => ({ bet: b, guess: (b.predictions || []).find((p) => p.playerId === me) }))
    .filter((x) => x.guess);
  if (!mine.length) return null;
  // A right guess pays only when someone else answered too (classic-view.ts predictionsRight).
  const right = mine.filter((x) => x.guess!.correct === true);
  const paid = right.filter((x) => (x.bet.predictions || []).length >= 2).reduce((n, x) => n + (x.bet.points || 0), 0);
  return {
    leagueId: game.leagueId,
    gameName: "Predictions",
    gameType: "predictions",
    big: `${right.length} of ${mine.length}${paid ? ` · +${paid}` : ""}`,
    line: right.length ? `You called "${right[0].bet.label}"` : "None right this time",
  };
}

/** Every episode with results in your copy at `seen`, newest first. */
export function episodesSeen(game: GameRefIn, full: LeagueState, me: string | null, seen: number | null, sheet?: SheetNights): EpisodeSeen[] {
  const view = StateLogic.GhostLogic.viewFor(full, me, seen);
  return [...view.episodes]
    .filter((ep) => !ep.resultsHidden && StateLogic.episodeHasResults(ep))
    .sort((a, b) => b.number - a.number)
    .map((ep) => {
      // No seat (me null: the desk's Open it read-only): the episode as the couch has it, with nobody's own line.
      const calls = me === null ? null : predictionsIn(game, view, me, ep);
      return {
        number: ep.number,
        stage: StateLogic.resultsStage(ep) ?? "final",
        out: outsOf(view, ep),
        happened: happenedIn(view, ep),
        scorers: scorersIn(view, ep),
        lines: me === null ? [] : [nightIn(game, view, me, ep, sheet), ...(calls ? [calls] : [])],
      };
    });
}

/** A show you don't play: each episode of the season's results (cast-stats.ts seasonFacts, built up to where you are),
 *  who went home and what happened, with no game's lines or scorers. */
export function seasonEpisodesSeen(facts: LeagueState): EpisodeSeen[] {
  return [...facts.episodes]
    .filter((ep) => StateLogic.episodeHasResults(ep))
    .sort((a, b) => b.number - a.number)
    .map((ep) => ({ number: ep.number, stage: StateLogic.resultsStage(ep) ?? "final", out: outsOf(facts, ep), happened: happenedIn(facts, ep), scorers: [], lines: [] }));
}

// ---------- the reveal ----------

export interface RevealStarter {
  name: string;
  photo: string | null;
  points: number;
  /** What they did: "Individual immunity win · Found an idol". */
  why: string;
  /** The tribe they were in for the episode (the reveal's plates; absent on a reveal made before they carried it). */
  tribe?: FaceTribe | null;
  /** A backup who came in (a lineup set without spoilers, E3): whom for, and the episode they went home in. */
  cameInFor?: { name: string; episode: number | null } | null;
  /** A sport's player (lane 6 part 55: the slide said "Devon", a first name): his position, jersey number and the roster's last name
   *  (stamped per read: server/cast-props.ts), for "Diallo" over "#26". Absent on a show's castaway. */
  role?: string;
  number?: string;
  last?: string;
}

/** A sport's player's position, number and last name as the read stamped them (cast-props.ts), for the reveal's faces. */
function athleteOf(full: LeagueState, id: string): Pick<RevealStarter, "role" | "number" | "last"> {
  const st = full as { castProps?: Record<string, Record<string, string>>; castNumbers?: Record<string, string>; castLast?: Record<string, string> };
  const role = st.castProps?.[id]?.position;
  if (!role) return {};
  return { role, ...(st.castNumbers?.[id] ? { number: st.castNumbers[id] } : {}), ...(st.castLast?.[id] ? { last: st.castLast[id] } : {}) };
}

/** One of your answers on the reveal (lane 5, C39): what it asked, what you said (a person's photo), how it went, what it paid ("Only
 *  you · +6", "A tie · no points", "+100"). A season's call (asked once): "open" while it's still in, "wrong" once it's out. */
export interface RevealAnswer {
  ask: string;
  said: string;
  /** The box's word where `said` won't fit its 56 px (a week's picks: "6/8"; lane 6 part 54). */
  short?: string;
  photo: string | null;
  mark: "right" | "wrong" | "off" | "open";
  payoff: string;
}

export interface RevealGame {
  leagueId: string;
  gameName: string;
  gameType: string;
  title: string;
  line: string;
  /** Survival Pool: the streak before and after. */
  streak?: { from: number; to: number };
  /** A pool with lives (round e3p): lives before and after the night, of how many, and whether it put them out or they bought back. */
  lives?: { from: number; to: number; of: number; out: boolean; back: boolean };
  /** A pool's mulligan forgave tonight's wrong pick (A15: "your mulligan saved you"). */
  saved?: boolean;
  /** Co-op (lane 4, A27): the couch's lives before and after the night, of how many, and whether someone saw it coming. */
  coop?: { from: number; to: number; of: number; saved: boolean };
  /** A pool with lives: who else went out tonight (first names), how many are still standing after it, and whether this seat won by
   *  going out last (everyone out, nobody after it). */
  pool?: { out: string[]; standing: number; won?: boolean };
  /** docs/PLAN-at-risk.md: the pool's pick is right and gone all the same: how they left, a way out this pool doesn't count. */
  safe?: string;
  /** Who it's about, as plates: the pool's pick (`in` survived, `out` went home); Outlast's team, still in, `out` in this episode
   *  or `gone` before it (`outEp`). */
  /** The finale's call, how it went for you (round e3o): "You called it: Aubry · +3", "Your call: Joe · finished 2nd · +0", "No call". */
  call?: string | null;
  /** `won`: the show's winner at the finale; `place`: where someone who went at the finale finished (BACKLOG 464). */
  /** `final`: reached the end without winning (a finalist, lib/game/exits.ts): their place, never Out. */
  faces?: (RevealFace & { fate: "in" | "out" | "gone" | "won" | "final"; outEp?: number | null; place?: number | null })[];
  /** Outlast: everyone else who lost someone in this episode, and who. */
  others?: { name: string; lost: RevealFace[] }[];
  /** A game of questions (lane 5, C39): your answers that episode, each with its mark (the sheet's, at your mark). */
  answers?: RevealAnswer[];
}

export interface RevealTable {
  leagueId: string;
  gameName: string;
  rows: { playerId: string; userId: string | null; name: string; you: boolean; before: { place: number; rank: string; total: number }; after: { place: number; rank: string; total: number };
    /** Head to head ranks by record: its number after the episode ("2–0–2"), said in place of the points. */
    record?: string | null;
    /** A pool on lives (A15): lives before and after the episode, drawn as hearts in place of the totals. */
    lives?: { before: number; after: number; of: number } | null;
    /** Won by weeks won (lane 6 part 50): weeks won before and after the episode, said in place of the totals. */
    weeks?: { before: number; after: number } | null }[];
  /** Won by weeks won (lane 6 part 50): who won this episode (player ids; ties as the game's rule has them). */
  won?: string[];
  /** What its totals count when it isn't points (BACKLOG 613.4): bingo's lines, Weekly Calls' right calls ("3 lines ahead of Riley"). */
  unit?: "lines" | "calls";
}

export interface RevealPart {
  leagueId: string;
  /** A stage of a game in stages (its parent's league id), else null: the reveal's table is then the whole game's. */
  stageOf?: string | null;
  gameType: string;
  /** Step R1: how the game scores (its spec's score.by), which picks the reveal's main table (mainRevealTable below). */
  scores: GamePieces["scores"];
  stage: "early" | "final";
  out: OutFace[];
  happened: Happened[];
  /** Weekly Lineup: your starters and what they scored. */
  lineup: { gameName: string; starters: RevealStarter[]; total: number; soFar: boolean; empty?: { name: string; episode: number | null }[] } | null;
  game: RevealGame | null;
  predictions: RevealGame | null;
  table: RevealTable;
  /** The game's end, when this episode ended it (lane 6 part 46: best ball's last week said "Still 1st" as Ann won the season):
   *  seasonEndWords' ("You won the season", "Bo won the season · you finished 3rd"); null otherwise. */
  ended?: string | null;
  /** Lane 2 (l2-shape.md §D): head to head's game this episode in words ("You lost to Riley by 2"), its result, and your record after. */
  match?: {
    words: string;
    result: "win" | "loss" | "tie" | null;
    record: string;
    /** Head to head by categories (lane 6 part 39, S4's reveal): the week's categories, each yours, theirs or tied (the page's strip),
     *  and the count in words ("Took 2 of 9"), in place of the starters' points a categories game doesn't have. */
    cats?: { took: string; cells: { stat: string; won: "us" | "them" | null }[] } | null;
    /** The game's end, when this week ended it (lane 6 part 46: the season's last week said "Still 3rd"): "Bo won the season · you
     *  finished 3rd", "You won the season" (seasonEndWords). */
    season?: string | null;
  } | null;
}

/** A head to head season's end in words, from its table at the end (its champion, with playoffs; else 1st): "You won the season",
 *  "You and Cy tied for 1st", "Bo won the season · you finished 3rd" ("tied 2nd" when shared). Pure, for the tests. */
export function seasonEndWords(rows: { name: string; place: number; you: boolean; record?: { champion?: boolean } | null }[]): string | null {
  const champ = rows.filter((r) => r.record?.champion);
  const top = champ.length ? champ : rows.filter((r) => r.place === 1);
  if (!top.length || top.length === rows.length) return null;
  const me = rows.find((r) => r.you);
  const others = top.filter((r) => !r.you).map((r) => r.name.split(" ")[0]);
  const list = (xs: string[]) => (xs.length > 2 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs.join(" and "));
  if (me && top.includes(me)) return others.length ? `You and ${list(others)} tied for 1st` : "You won the season";
  const head = others.length > 1 ? `${list(others)} tied for 1st` : `${others[0]} won the season`;
  if (!me) return head;
  const tied = rows.filter((r) => r.place === me.place).length > 1;
  return `${head} · you finished ${tied ? "tied " : ""}${ordinalOf(me.place)}`;
}
const ordinalOf = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** A categories week in the reveal (lane 6 part 39, S4): the result by categories ("You lost to the middle", never "by 5", which was
 *  categories won less lost), the count ("Took 2 of 9"), the record in categories, and the strip's cells. Pure, for the tests. */
export function categoriesMatch(
  w: NonNullable<ReturnType<typeof weekFor>>,
  againstName: string | null,
  record: { wins: number; losses: number; ties: number } | null
): NonNullable<RevealPart["match"]> {
  const them = w.median || !againstName ? "the middle" : againstName.split(" ")[0];
  const result = w.won > w.lost ? "win" : w.won < w.lost ? "loss" : "tie";
  return {
    words: result === "win" ? `You beat ${them}` : result === "loss" ? `You lost to ${them}` : `You tied ${them}`,
    result,
    record: record ? `${record.wins} categories won, ${record.losses} lost${record.ties ? `, ${record.ties} tied` : ""}` : "",
    cats: { took: `Took ${w.won} of ${w.cats.length}`, cells: w.cats.map((c) => ({ stat: c.stat, won: c.won })) },
  };
}

/**
 * One game's part of the reveal of episode `n`: the copy at n against the copy at n - 1. Null when the game has
 * nothing for that episode (no results in it yet, or it's past what the game shows this viewer).
 */
/** A Prediction Sheet's reveal (step A4 part 2): its points at the marks before and after (answer-points.ts leagueAnswers), and the
 *  night's answers (sheetNights), which its state doesn't hold. */
export interface RevealSheet {
  was: GameCalls | null;
  now: GameCalls | null;
  nights: SheetNights;
  /** The seat's answers to the calls asked once, by question (round e3o: the finale's beat says the call). */
  called?: Record<string, string>;
  /** Lane 5 (C39): your answers that episode, graded at it, for the slide. */
  answers?: RevealAnswer[];
}

export function revealIn(game: GameRefIn, full: LeagueState, me: string, n: number, userOf: UserOf, sheet?: RevealSheet): RevealPart | null {
  const after = StateLogic.GhostLogic.viewFor(full, me, n);
  const ep = after.episodes.find((e) => e.number === n && !e.resultsHidden);
  if (!ep || !StateLogic.episodeHasResults(ep)) return null;
  const pieces = StateLogic.piecesOf(after);
  const stage = StateLogic.resultsStage(ep) ?? "final";

  let lineup: RevealPart["lineup"] = null;
  if (byMoments(pieces) && StateLogic.inPlay(after, n)) {
    const b = teamEpisodeBreakdown(after, ep.id, me);
    // The why names nothing that tells a still-in starter's secret role (its points are the game's own, as its table counts them).
    const tells = telling(after);
    // A lineup set without spoilers (E3, the user 2026-12-08): the starters chosen who had gone home before it, each with the backup who
    // came in for them, in order (ActiveRosterLogic.backupsIn), and those with nobody left to come in (an empty spot).
    // The choice as made (the lineup route's lineupsBlind: it names anyone it left out for being already off the team), else as stored.
    const chosen = ((ep as { lineupsBlind?: Record<string, string[]> }).lineupsBlind?.[me] ?? ep.lineups?.[me] ?? []) as string[];
    const came = (ep as { lineupBackups?: Record<string, unknown> }).lineupBackups?.[me] ? (StateLogic.ActiveRosterLogic.backupsIn(after, ep.id, me) as string[]) : [];
    const started = new Set(b.started.map((s) => s.c.id));
    const goneOf = (id: string) => {
      const c = after.castaways.find((x) => x.id === id);
      return { name: c?.name ?? id, episode: after.episodes.find((e) => e.id === c?.exitEpisodeId)?.number ?? null };
    };
    const left = (ep as { lineupBackups?: Record<string, unknown> }).lineupBackups?.[me] ? chosen.filter((id) => !started.has(id)).map(goneOf) : [];
    const forOf = new Map(came.map((id, i) => [id, left[i] ?? null]));
    lineup = {
      gameName: game.name || game.gameName,
      starters: b.started.map((s) => ({ name: s.c.name, ...athleteOf(full, s.c.id), photo: publicMediaSrc(s.c.photoUrl), points: s.points, why: s.items.filter((i) => !tells(s.c, i.type ?? "")).map((i) => i.label).join(" · "), tribe: tribeIn(after, s.c, n), ...(forOf.get(s.c.id) ? { cameInFor: forOf.get(s.c.id) } : {}) })),
      total: b.total,
      soFar: stage === "early",
      ...(left.length > came.length ? { empty: left.slice(came.length) } : {}),
    };
  }

  let part: RevealGame | null = null;
  const base = { leagueId: game.leagueId, gameName: game.name || game.gameName, gameType: game.gameType };
  // Round e3b: a bank's night in the bank's terms (R4): what the bets did, the bank after, and said when it's empty.
  const bankSpec = (StateLogic.gameOf(after) as { score?: { by?: string; bank?: { start?: number; bonus?: number } } }).score?.bank;
  const bankStart = bankSpec?.start ?? null;
  // Bonus bets each episode (the user, 2026-12-11): a night they covered says so, one with no bets that they lapsed, and an empty bank
  // that they still play.
  const bonus = bankSpec?.bonus ?? 0;
  if (pieces.hasQuestions && sheet && StateLogic.inPlay(after, n) && typeof bankStart === "number") {
    const nights = sheet.nights;
    const mine = nights.get(n);
    const bank = Math.round((bankStart + [...nights].filter(([e]) => e <= n).reduce((t, [, x]) => t + x.earned, 0)) * 10) / 10;
    const waits = !!mine && mine.settled < mine.answered;
    const covered = mine?.covered ?? 0;
    const title = !mine ? "No bets this time" : waits ? "Your bets wait" : mine.earned ? `${signed(Math.round(mine.earned * 10) / 10)} on your bets` : covered ? "Nothing lost" : "Your bets broke even";
    const said = bank <= 0 ? (bonus ? "Bank 0 · your bonus bets still play" : "Bank 0 · your bank is empty") : `Bank ${bank}`;
    part = { ...base, title, line: !bonus ? said : !mine ? `${bonus} bonus bets lapsed · ${said.replace(/^B/, "b")}` : !waits && covered ? `Your bonus bets covered ${Math.round(covered * 10) / 10} · ${said.replace(/^B/, "b")}` : said, ...(sheet.answers?.length ? { answers: sheet.answers } : {}) };
  } else if (pieces.hasCoop && sheet?.now?.walk?.coop?.nights && StateLogic.inPlay(after, n)) {
    // Co-op (lane 4, A27): the couch's night, the same for everyone: "Saved by Riley and you" or "The couch lost a life", its hearts.
    const c = sheet.now.walk.coop;
    const night = c.nights!.find((x) => x.episode === n);
    if (night && night.answers.length) {
      const lostBy = c.lost.filter((x) => x.episode <= n).length;
      const to = Math.max(0, c.of - lostBy);
      const firstOf = (id: string) => (id === me ? "you" : first(after.players.find((p) => p.id === id)?.name ?? "someone"));
      const right = night.answers.filter((a) => a.right).map((a) => firstOf(a.seat));
      part = {
        ...base,
        title: night.saved ? `Saved by ${names(right)}` : "The couch lost a life",
        line: `${to} ${to === 1 ? "life" : "lives"} left`,
        coop: { from: night.saved ? to : to + 1, to, of: c.of, saved: night.saved },
      };
    }
  } else if (pieces.hasQuestions && sheet && StateLogic.inPlay(after, n)) {
    const night = nightIn(game, after, me, ep, sheet?.nights);
    part = { ...base, title: night.big === "No sheet" ? "No sheet from you" : night.big === "Waiting" ? "Your sheet waits" : `${night.big} on your sheet`, line: night.line, ...(sheet.answers?.length ? { answers: sheet.answers } : {}) };
  }
  // A pool on lives, the night in words (A15): "3 lives left", "You lost a life · 2 left", "Your mulligan saved you", "Your lives ran
  // out · bought back in · −2 points".
  const livesLine = (l: { to: number; out: boolean }, row: { forgiven?: boolean; lifeLost?: boolean; boughtBack?: number; out?: boolean }) =>
    typeof row.boughtBack === "number"
      ? `Your lives ran out · bought back in · −${row.boughtBack} ${row.boughtBack === 1 ? "point" : "points"}`
      : row.forgiven
        ? "Your mulligan saved you"
        : l.out
          ? "Your lives ran out"
          : row.lifeLost
            ? `You lost a life · ${l.to} left`
            : `${l.to} ${l.to === 1 ? "life" : "lives"} left`;
  // A pool's night (a pick that scores by staying in); fresh picks scored by moments (W6 Pick Two) aren't one: their slide is the
  // table's change ("Still 2nd · 1 point behind Riley"), never "Maggie stayed · 5 in a row" (lane 4 part 5's frames).
  const freshPicks = (StateLogic.gameOf(after) as { score?: { by?: string } }).score?.by === "moments";
  // Fresh picks' own slide (lane 5, C40; BACKLOG 609.1): the night's picks with their points, as a lineup's starters, the table's change
  // over them ("Still 2nd · 1 point behind Riley").
  if (pieces.hasWeeklyPicks && freshPicks && !lineup && StateLogic.inPlay(after, n)) {
    const pick = StateLogic.pickEmPickFor(after, ep.id, me) as { castawayId: string; more?: string[] } | null;
    if (pick?.castawayId) {
      const score = StateLogic.ActiveRosterLogic.episodeScore(after, ep, me) as { total: number; lines: { castawayId: string; points: number; items?: { label: string; points: number }[] }[] } | null;
      const ids = [pick.castawayId, ...(pick.more ?? [])];
      lineup = {
        gameName: game.name || game.gameName,
        starters: ids.flatMap((id) => {
          const c = after.castaways.find((x) => x.id === id);
          if (!c) return [];
          const line = score?.lines.find((l) => l.castawayId === id);
          return [{ name: c.name, ...athleteOf(full, c.id), photo: publicMediaSrc(c.photoUrl), points: line?.points ?? 0, why: (line?.items ?? []).filter((i) => i.points !== 0).map((i) => i.label).join(" · "), tribe: tribeIn(after, c, n) }];
        }),
        total: score?.total ?? 0,
        soFar: stage === "early",
      };
    }
  }
  if (pieces.hasWeeklyPicks && !freshPicks && StateLogic.inPlay(after, n)) {
    const rows = StateLogic.pickEmHistory(after, me).rows;
    const row = rows.find((r) => r.episode === n);
    const before = rows.filter((r) => r.episode < n && r.correct !== null).slice(-1)[0]?.streak ?? 0;
    const c = row?.castawayId ? StateLogic.getCastaway(after, row.castawayId) : null;
    if (row && row.correct !== null) {
      // Picked without spoilers with backups (E3's pool, the user 2026-12-09): who stood in, and for whom ("In for Charlie, gone Ep 5"),
      // or the pick and its backups all gone before the episode (no pick stood: a miss).
      const chose = row.cameInFor ? StateLogic.getCastaway(after, row.cameInFor) : null;
      const stood = chose ? `In for ${first(chose.name)}, gone Ep ${exitNumber(after, chose) ?? "?"}` : null;
      // The game's last episode (the finale): nothing starts again after it (BACKLOG 464); the season's best streak instead.
      const lastNight = StateLogic.lastEpisode(after) === n || (StateLogic.gameOver(after) && !rows.some((r) => r.episode > n));
      const best = Math.max(0, ...rows.map((r) => r.streak ?? 0));
      // Out for good this night (round e3p): never "starts again" (there's no again).
      const streakLine = row.correct ? `${row.streak} in a row` : before ? `Your streak ended at ${before}` : row.out ? "Your last life" : lastNight ? (best ? `Your best streak: ${best}` : "No streak this season") : "Your streak starts again";
      // Lives (round e3p): the night's change, and the pool's news (who else went out, how many stand).
      const livesOf = StateLogic.PickEmLogic.parts(after)?.lives ?? null;
      const prevLives = rows.filter((r) => r.episode < n && r.lives != null).slice(-1)[0]?.lives ?? livesOf;
      const lives = Number.isInteger(livesOf) && livesOf! > 0 ? { from: prevLives ?? livesOf!, to: row.lives ?? prevLives ?? livesOf!, of: livesOf!, out: !!row.out, back: typeof row.boughtBack === "number" } : undefined;
      const field = lives ? after.players.filter((p) => !p.ghost && p.active !== false).map((p) => ({ p, h: StateLogic.pickEmHistory(after, p.id) })) : [];
      const standing = lives ? field.filter((x) => x.h.out == null).length : 0;
      // Everyone out, and this seat among the last to go (it went out tonight, nobody later): it won, tied or alone (last one standing's
      // rule: the last out wins); alone, there's no one to outlast. The reveal said "Out of lives · 0 still standing" to a winner.
      const lastOut = !!lives && !!row.out && field.length > 1 && standing === 0 && field.every((x) => x.h.out == null || x.h.out <= n);
      const poolNews = lives ? { out: field.filter((x) => x.p.id !== me && x.h.rows.some((r: { episode: number; out?: boolean }) => r.episode === n && r.out)).map((x) => first(x.p.name)), standing, won: lastOut } : undefined;
      part = {
        ...base,
        // A15 (lane 4): "Ori stayed", the game's word for keeping a pick; a pool on lives says the night with what it cost.
        title: !c ? (chose ? "No pick stood" : "No pick") : row.correct ? (row.leftAnyway ? "Your pick is safe" : `${first(c.name)} stayed`) : `${first(c.name)} went home`,
        line: row.leftAnyway && c ? `${row.leftAnyway}, which doesn't count here · ${streakLine}` : stood ? (c ? `${stood} · ${streakLine}` : `${first(chose!.name)} and your backups had all gone`) : lives ? livesLine(lives, row) : streakLine,
        streak: { from: before, to: row.streak },
        ...(row.forgiven ? { saved: true } : {}),
        ...(lives ? { lives, pool: poolNews } : {}),
        ...(c ? { faces: [{ ...faceIn(after, c, n), fate: row.correct ? ("in" as const) : ("out" as const) }] } : {}),
        ...(row.leftAnyway ? { safe: row.leftAnyway } : {}),
      };
    }
  } else if (pieces.hasRoster && !byMoments(pieces)) {
    const team = teamOf(after, me);
    // The finale (BACKLOG 464): the night the show's winner is crowned, everyone left goes out with a place, the winner first. A
    // team's people there finished; the winner won it all. Never "0 of 3 still in" with the winner tagged Out.
    const crowned = after.castaways.some((c) => exitNumber(after, c) === n && StateLogic.isWinnerExit(after, c.exitMethod));
    if (crowned) {
      const placeOf = (c: Castaway) => (typeof c.placementOrder === "number" ? after.castaways.length - c.placementOrder + 1 : null);
      const ord = (k: number) => `${k}${k % 100 >= 11 && k % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][k % 10] ?? "th")}`;
      const finished = (c: Castaway) => (StateLogic.isWinnerExit(after, c.exitMethod) ? "won it all" : placeOf(c) ? `finished ${ord(placeOf(c)!)}` : "went out");
      const tonight = (cs: Castaway[]) => cs.filter((c) => exitNumber(after, c) === n).sort((a, b) => (placeOf(a) ?? 99) - (placeOf(b) ?? 99));
      const mine = tonight(team);
      const others = after.players
        .filter((p) => p.id !== me && !p.ghost && p.active !== false)
        .map((p) => ({ p, best: tonight(after.castaways.filter((c) => c.ownerIds.includes(p.id)))[0] }))
        .filter((x) => !!x.best);
      const still = team.filter((c) => c.status !== "eliminated").length;
      part = {
        ...base,
        // Nobody of theirs in the finale: said as the season's end, not a count (round e3o's check: "0 of 3 still in" led finale night).
        title: mine.length ? `${first(mine[0].name)} ${finished(mine[0])}` : still ? `${still} of ${team.length} still in` : team.length > 1 ? `All ${team.length} went before the finale` : "Yours went before the finale",
        line: others.map((x) => `${x.p.name}'s ${first(x.best!.name)} ${finished(x.best!)}`).join(" · "),
        call: finaleCall(after, sheet, finished),
        faces: team
          .map((c) => {
            const at = exitNumber(after, c);
            const won = at === n && StateLogic.isWinnerExit(after, c.exitMethod);
            const fate = won
              ? ("won" as const)
              : c.status !== "eliminated" || at === null || at > n
                ? ("in" as const)
                : at === n
                  ? isKnockedOut(after, c)
                    ? ("out" as const)
                    : ("final" as const)
                  : ("gone" as const);
            return { ...faceIn(after, c, n), fate, outEp: fate === "in" || fate === "won" || fate === "final" ? null : at, place: at === n ? placeOf(c) : null };
          })
          .sort((a, b) => ["won", "final", "out", "in", "gone"].indexOf(a.fate) - ["won", "final", "out", "in", "gone"].indexOf(b.fate) || (a.place ?? 99) - (b.place ?? 99) || (b.outEp ?? 0) - (a.outEp ?? 0)),
      };
    }
    const lost = team.filter((c) => exitNumber(after, c) === n && isKnockedOut(after, c));
    const others = after.players
      .filter((p) => p.id !== me && !p.ghost && p.active !== false)
      .map((p) => ({ p, gone: after.castaways.filter((c) => c.ownerIds.includes(p.id) && exitNumber(after, c) === n && isKnockedOut(after, c)) }))
      .filter((x) => x.gone.length);
    const still = team.filter((c) => c.status !== "eliminated").length;
    if (!crowned) part = {
      ...base,
      title: lost.length ? `You lost ${names(lost.map((c) => first(c.name)))}` : still === team.length ? `All ${team.length} still in` : `${still} of ${team.length} still in`,
      line: others.length ? others.map((x) => `${x.p.name} lost ${names(x.gone.map((c) => first(c.name)))}`).join(" · ") : "Nobody else lost anyone",
      // Who went tonight first (the news), then who's still in, then who went before, the latest first.
      faces: team
        .map((c) => {
          const at = exitNumber(after, c);
          const fate = c.status !== "eliminated" || at === null || at > n ? ("in" as const) : at === n ? ("out" as const) : ("gone" as const);
          return { ...faceIn(after, c, n), fate, outEp: fate === "in" ? null : at };
        })
        .sort((a, b) => ["out", "in", "gone"].indexOf(a.fate) - ["out", "in", "gone"].indexOf(b.fate) || (b.outEp ?? 0) - (a.outEp ?? 0)),
      others: others.map((x) => ({ name: x.p.name, lost: x.gone.map((c) => faceIn(after, c, n)) })),
    };
  }

  const calls = predictionsIn(game, after, me, ep);
  const predictions: RevealGame | null = calls ? { ...base, gameName: "Predictions", gameType: "predictions", title: calls.big.replace(/^(\d+) of (\d+)/, "$1 of $2 right"), line: calls.line } : null;

  const wasView = gameView(game, full, me, n - 1, userOf, sheet?.was ?? undefined);
  const was = wasView.table;
  const nowView = gameView(game, full, me, n, userOf, sheet?.now ?? undefined);
  const now = nowView.table;
  // Head to head: this episode's game for you, said as its result (a week you sat out says so).
  let match: RevealPart["match"] = null;
  const mv = nowView.matchups;
  if (mv?.last && mv.last.episode === n) {
    const m = matchOf(mv, me, (id) => now.find((r) => r.playerId === id)?.name ?? null);
    const words = matchLastWords(m) ?? (m?.last && !m.last.vs ? `You sat out Episode ${n}` : null);
    if (words) match = { words, result: m?.last?.result ?? null, record: recordWords(now.find((r) => r.you)?.record ?? null) };
    // By categories, the week is said by its categories, never a margin ("You lost to the middle by 5" was categories won less lost).
    const cv = categoriesOf(after);
    const cw = cv && cv.by !== "roto" ? weekFor(cv, me, n) : null;
    if (cw) match = categoriesMatch(cw, cw.against ? (now.find((r) => r.playerId === cw.against)?.name ?? null) : null, now.find((x) => x.you)?.record ?? null);
    // The week that ended the season says how it ended (lane 6 part 46), never "Still 3rd" as if more were to come.
    if (match && nowView.over) match = { ...match, season: seasonEndWords(now.map((r) => ({ name: r.name, place: r.place, you: r.you, record: r.record ?? null }))) };
  }
  // Any game this episode ended, the same (lane 6 part 46: best ball's last week, "Still 1st" as Ann won it).
  const ended = nowView.over && !wasView.over ? seasonEndWords(now.map((r) => ({ name: r.name, place: r.place, you: r.you, record: r.record ?? null }))) : null;
  const at = (rows: TableRow[], id: string) => rows.find((r) => r.playerId === id);
  const table: RevealTable = {
    leagueId: game.leagueId,
    // A game in stages: the overall ("Overall standings", as its page says it), never its kind ("Stages").
    gameName: StateLogic.StageLogic.on(full) ? "Overall" : game.name || game.gameName,
    rows: now.map((r) => {
      const b = at(was, r.playerId) ?? r;
      const livesOf = StateLogic.PickEmLogic.parts(full)?.lives ?? null;
      const lives = typeof livesOf === "number" && livesOf > 0 && r.lives != null ? { before: b.lives ?? livesOf, after: r.lives, of: livesOf } : null;
      const weeks = nowView.weeksWon ? { before: wasView.weeksWon?.[r.playerId] ?? 0, after: nowView.weeksWon[r.playerId] ?? 0 } : null;
      return { playerId: r.playerId, userId: r.userId, name: r.name, you: r.you, before: { place: b.place, rank: b.rank, total: b.total }, after: { place: r.place, rank: r.rank, total: r.total }, ...(r.record ? { record: rec(r.record) } : {}), ...(lives ? { lives } : {}), ...(weeks ? { weeks } : {}) };
    }),
    ...(nowView.weeksWon ? { won: now.filter((r) => nowView.plays.rows[r.playerId]?.find((x) => x.episode === n)?.won).map((r) => r.playerId) } : {}),
    // The game's own unit, as its page counts it (glance.ts: a line a point unless bingo pays more; Weekly Calls' right calls).
    ...(nowView.linePoints === 1 ? { unit: "lines" as const } : nowView.page.get === "none" && nowView.page.questions.some((q) => q.control === "calls") ? { unit: "calls" as const } : {}),
  };

  const team = new Set(at(now, me)?.team ?? []);
  const out = outsOf(after, ep).map((o) => (team.has(o.id) ? { ...o, mine: true } : o));
  return { leagueId: game.leagueId, stageOf: game.stageOf ?? null, gameType: game.gameType, scores: pieces.scores, stage, out, happened: happenedIn(after, ep), lineup, game: part, predictions, table, match, ended };
}

/** The reveal's main table across every game's part: a lineup's final table first, else a pool's, a placement game's, an early lineup's.
 *  A stage of a game in stages gives way to its game's table, which is the overall that decides it (stages.ts: its stages' tables
 *  added up), so the reveal never ranks you by one stage where the game ranks you by both. */
export function mainRevealTable(parts: RevealPart[]): RevealTable | null {
  const by = (scores: RevealPart["scores"]) => parts.find((p) => p.scores === scores);
  const lineup = by("moments");
  const main = (lineup?.stage === "final" ? lineup : null) ?? by("survive") ?? by("place") ?? lineup ?? null;
  const whole = main?.stageOf ? parts.find((p) => p.leagueId === main.stageOf) : undefined;
  return (whole ?? main)?.table ?? null;
}

/** The one reveal's beats from every game's part of episode n (season-episodes.ts revealSeason; the gameplay bench composes it too). */
export function revealAcross(parts: RevealPart[]) {
  const first = parts.find((p) => p.out.length || p.happened.length) ?? parts[0];
  return {
    stage: parts.some((p) => p.stage === "early") ? ("early" as const) : ("final" as const),
    out: first.out.map((o) => (parts.some((p) => p.out.some((x) => x.id === o.id && x.mine)) ? { ...o, mine: true } : o)),
    happened: first.happened,
    lineup: parts.find((p) => p.lineup)?.lineup ?? null,
    games: parts.map((p) => p.game).filter((g) => !!g),
    predictions: parts.map((p) => p.predictions).filter((g) => !!g),
    table: mainRevealTable(parts),
    slides: slidesOf(parts),
  };
}

/** A slide a game (l1-views-shape.md §6), in the page's order: its own lineup (never only the first game's), its part (a pool's pick, a
 *  team's faces) and its own table. A stage gives way to its game in stages, whose table is the overall. */
export interface RevealSlide {
  leagueId: string;
  lineup: RevealPart["lineup"];
  game: RevealPart["game"];
  table: RevealTable | null;
  match?: RevealPart["match"];
  ended?: string | null;
}
export function slidesOf(parts: RevealPart[]): RevealSlide[] {
  const ids = new Set(parts.map((p) => p.leagueId));
  return parts.filter((p) => !(p.stageOf && ids.has(p.stageOf))).map((p) => ({ leagueId: p.leagueId, lineup: p.lineup, game: p.game, table: p.table, match: p.match ?? null, ended: p.ended ?? null }));
}
