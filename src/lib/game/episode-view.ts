import { listed } from "./list-order";
import { byeWords } from "./match-words";
import { awayOf } from "./away";
import type { Castaway, Episode, LeagueState } from "./types";
import StateLogic from "./state-logic.js";
import type { GamePieces } from "./state-logic.js";
import { castawayEpisodeStats, rosterAtEpisode } from "./active-roster-rows";
import { secretEvents } from "./cast-stats";
import { episodeRecapWins, tribeAtEpisode } from "./episode-recap";
import { partName } from "./part-words";
import { calledOf } from "./cast-name.js";
import { shownGroups } from "./one-group";
import { h2hNight } from "./h2h/read";
import type { DuelNight } from "./h2h/match";
import { canStillSet } from "./still-to-watch";
import { gameView, type GameCalls, type GameRefIn, type TableRow, type UserOf } from "./game-view";
import { rec, recordWords } from "./glance";
import type { OnTeam } from "./out-words";
import { LEVEL_WORDS, playoffRun, runWords } from "./playoff-runs";
import { nextUp } from "./next-up";
import { cutRule, cutSide } from "./cut-stand";
import { amountOf, leadOf, leadWords, matchLastWords, matchOf, ordinal, placeWords } from "./modules";
import { signed } from "./lineup-view";
import { categoriesOf, rotoPlaces, weekFor } from "../sports/categories-view";
import { exitWord, finishThatNight, isBetSettled, isKnockedOut, placeOf, publicMediaSrc, toldRole, wentOutThatNight, type Finish } from "./selectors";
import { groupTag } from "./page-season";
import { bountyRows, extrasLeft, goalsOf, leftWords, poolDid, poolPicks, roleRow, ruleLine, stageTrack, type MovedRow, type StageStep } from "./slide-rows";
import { momentNamer, nightSays } from "./moment-names";
import { nightItems, teamEpisodeBreakdown, wholeTeamScores } from "./team-episode-breakdown";
import { TOLD_LATER } from "./told-later";
import { someNamed, teamNamed } from "./people-named";
import { WE_GUESSED } from "./due-words.js";
import type { Split } from "./level-split";
import type { AskedNight } from "./reveal-facts";
import { bestYet, nightsOf, type Night } from "./alone";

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
  /** What they go by where it isn't their first name (cast-name.js). */
  goesBy?: string;
  photo: string | null;
  tribe: FaceTribe | null;
}

export interface OutFace {
  id: string;
  name: string;
  goesBy?: string;
  photo: string | null;
  /** The tribe they left from (absent on a reveal made before plates carried it). */
  tribe?: FaceTribe | null;
  method: string | null;
  /** Where they finished: the winner 1st. */
  place: number | null;
  /** Knocked out (not a finalist). */
  knocked: boolean;
  /** How they finished when they reached the end, as that night told it (selectors.ts finishThatNight): each winner "won", a finalist "final",
   *  there when a season nobody wins ended "end"; null when knocked out. Absent on a reveal made before it carried one (exits.ts exitTag goes by
   *  knocked and place then). */
  finish?: Finish | null;
  /** What they were, on a show with secret roles, as that night told it (selectors.ts toldRole); absent where there's nothing to tell. */
  role?: string;
  /** On the viewer's team (round e3r §6: the out slide tags your own). */
  mine?: boolean;
  /** In which of the viewer's games, and whether they sat it out (out-words.ts). */
  on?: OnTeam[];
}

/** Somebody who came back into the game in an episode (docs/PLAN-returns.md): their face, and the episode they'd left in. */
export interface BackFace extends RevealFace {
  left: number;
  /** On the viewer's team still: nobody had replaced them. */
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
  /** You left it, and what's here is the guess put in for you (StateLogic.GuessLogic): `line` says so. */
  guessed?: true;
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
  /** Who came back into the game in it; absent when nobody did. */
  back?: BackFace[];
  happened: Happened[];
  /** The episode's best scorers (a game that scores moments); empty otherwise. */
  scorers: Scorer[];
  lines: GameNight[];
}

const first = (name: string) => name.split(" ")[0];

/** What someone goes by, for a face that carries it. */
const goes = (c: Castaway) => (c.goesBy ? { goesBy: c.goesBy } : {});

/** The tribe `c` was in for episode `n`, by its colour (the merged one once merged, recorded or not: one-group.ts). */
function tribeIn(view: LeagueState, c: Castaway, n: number): FaceTribe | null {
  const v = shownGroups(view);
  const id = tribeAtEpisode(v, v === view ? c : (v.castaways.find((x) => x.id === c.id) ?? c), n);
  const t = id ? v.tribes.find((x) => x.id === id) : null;
  return t ? { name: t.name, colour: t.color } : null;
}

/** Someone as the reveal's plates draw them in episode `n`. */
export function faceIn(view: LeagueState, c: Castaway, n: number): RevealFace {
  return { id: c.id, name: c.name, ...goes(c), photo: publicMediaSrc(c.photoUrl), tribe: tribeIn(view, c, n) };
}

/** "Brady", "Brady and Danny". */
const names = (list: string[]) => (list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

/** Who left in this episode, as faces. */
export function outsOf(view: LeagueState, ep: Episode): OutFace[] {
  // As they went that night, whatever came of them since (docs/PLAN-returns.md); no place for one who was back before it ended.
  const at = StateLogic.StintLogic.at(view);
  return view.castaways
    .flatMap((c): Castaway[] => {
      const exit = at.leftIn(c, ep.number);
      return exit ? [{ ...c, status: "eliminated", exitEpisodeId: ep.id, exitMethod: exit.method, placementOrder: at.place(c, ep.number) ?? undefined }] : [];
    })
    .sort((a, b) => (a.placementOrder ?? 0) - (b.placementOrder ?? 0))
    .map((c) => ({
      id: c.id,
      name: c.name,
      ...goes(c),
      photo: publicMediaSrc(c.photoUrl),
      tribe: tribeIn(view, c, ep.number),
      method: exitWord(view, c),
      place: placeOf(view, c),
      knocked: wentOutThatNight(view, c),
      finish: finishThatNight(view, c),
      ...((role) => (role ? { role } : {}))(toldRole(view, c)),
    }));
}

/** Who came back into the game in this episode, as faces: { back } to spread, or nothing. */
export function backsOf(view: LeagueState, ep: Episode): { back?: BackFace[] } {
  if (!ep.returns?.length) return {};
  const at = StateLogic.StintLogic.at(view);
  const back = view.castaways.flatMap((c): BackFace[] => {
    if (!at.backIn(c, ep.number)) return [];
    const left = awayOf(view, c)?.find((a) => a.back === ep.number)?.out;
    return left == null ? [] : [{ ...faceIn(view, c, ep.number), left }];
  });
  return back.length ? { back } : {};
}

function happenedIn(view: LeagueState, ep: Episode): Happened[] {
  // Once the groups are over nobody wins as one, recorded or not (one-group.ts): the finale's immunity said "Dina" over Sharonda and Eric.
  const nth = new Map(listed(view).map((c, i) => [c.id, i]));
  const inTurn = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => (nth.get(a.id) ?? 1e9) - (nth.get(b.id) ?? 1e9));
  return episodeRecapWins(shownGroups(view), ep).map((w) => ({
    label: partName(w.label),
    winners: [
      ...w.tribes.map((t) => ({ name: t.tribe.name, colour: t.tribe.color, members: inTurn(t.members).map((c) => faceIn(view, c, ep.number)) })),
      ...inTurn(w.castaways).map((c) => ({ name: calledOf(c), colour: null, face: faceIn(view, c, ep.number) })),
    ],
  }));
}

/**
 * What gives away a secret role (the Traitors' faction: cast-stats.ts secretEvents) for someone still in at your mark (BACKLOG 118):
 * a result that tells it is told once they've left, as the episode's results and the cast's stats tell it (episode-results.ts).
 */
export function telling(view: LeagueState): (c: Castaway, type: string) => boolean {
  const secret = secretEvents(StateLogic.formatOf(view), null);
  return (c, type) => secret.has(type) && c.status !== "eliminated";
}

/** Someone's moments as a game may say them: what tells their secret role as one line of its points under TOLD_LATER (told-later.ts; none when
 *  it's worth nothing here), the rest as they are. */
export function toldItems<T extends { label: string; points: number; type?: string }>(items: T[], held: (type: string) => boolean): { label: string; points: number }[] {
  const later = StateLogic.roundPoints(items.filter((i) => held(i.type ?? "")).reduce((t, i) => t + i.points, 0)) as number;
  const told = items.filter((i) => !held(i.type ?? "")).map((i) => ({ label: i.label, points: i.points }));
  return later === 0 ? told : [...told, { label: TOLD_LATER, points: later }];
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
  return StateLogic.isWinnerExit(view, c.exitMethod) ? `You called it: ${calledOf(c)} · +${q.points ?? 0}` : `Your call: ${calledOf(c)} · ${finished(c)} · +0`;
}

/** How a Prediction Sheet's night went for you, by episode (answer-points.ts sheetNights): what you answered, how many of those are
 *  settled, how many of those didn't count (off: nobody went home), right, and what they earned. */
export type SheetNights = Map<number, { answered: number; settled: number; off: number; right: number; earned: number; /** How many of them were guesses put in for you (StateLogic.GuessLogic). */ guessed?: number; /** What the night's bonus bets covered of its losing stakes (in `earned` already). */ covered?: number }>;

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
    const g = n.guessed ? { guessed: true as const } : {};
    const how = !n.guessed ? "" : n.guessed === n.answered ? `${WE_GUESSED} · ` : `We guessed ${n.guessed} for you · `;
    if (!n.settled) return { ...base, ...g, big: "Waiting", line: `${how}${n.answered} ${n.answered === 1 ? "answer" : "answers"} still to settle` };
    const counted = n.settled - n.off;
    const off = n.off ? `${n.off} didn't count` : "";
    return { ...base, ...g, big: `${signed(n.earned)} ${Math.abs(n.earned) === 1 ? "pt" : "pts"}`, line: how + (counted ? `${n.right} of ${counted} right${off ? ` · ${off}` : ""}` : `It didn't count${n.off > 1 ? ` (${n.off})` : ""}`) };
  }
  if (byMoments(pieces)) {
    const b = teamEpisodeBreakdown(view, ep.id, me);
    const soFar = StateLogic.resultsStage(ep) === "early";
    const who = b.started.map((s) => `${calledOf(s.c)} ${signed(s.points)}`).join(" · ");
    return { ...base, big: `${signed(b.total)}${soFar ? " so far" : ""}`, line: who || "Nobody started", soFar, ...(who ? {} : { missed: true }) };
  }
  if (pieces.hasWeeklyPicks) {
    const row = StateLogic.pickEmHistory(view, me).rows.find((r) => r.episode === ep.number);
    const c = row?.castawayId ? StateLogic.getCastaway(view, row.castawayId) : null;
    if (!row || row.correct === null) return { ...base, big: "Waiting", line: c ? `${row?.guessed ? "We guessed" : "You picked"} ${calledOf(c)}` : "No pick yet" };
    if (!c) return { ...base, big: "No pick", line: "Streak reset", missed: true };
    const you = row.guessed ? "We guessed" : "You picked";
    // Right, and gone all the same: a way out this pool doesn't count (docs/PLAN-at-risk.md).
    if (row.correct && row.leftAnyway) return { ...base, big: "Safe", line: `${calledOf(c)}: ${row.leftAnyway.toLowerCase()}, which doesn't count here · streak ${row.streak}` };
    return row.correct
      ? { ...base, big: "Survived", line: `${you} ${calledOf(c)} · streak ${row.streak}` }
      : { ...base, big: "Went home", line: `${you} ${calledOf(c)} · streak reset` };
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
  const stints = StateLogic.StintLogic.at(view);
  const lost = team.filter((c) => stints.exit(c, ep.number)?.episode === ep.number && wentOutThatNight(view, StateLogic.StintLogic.asOf(view, c, ep.number)));
  const still = team.filter((c) => !stints.gone(c, ep.number)).length;
  const back = team.filter((c) => stints.backIn(c, ep.number) && !stints.gone(c, ep.number));
  return { ...base, big: lost.length ? `Lost ${names(lost.map((c) => calledOf(c)))}` : back.length ? `${names(back.map((c) => calledOf(c)))} came back` : "All safe", line: `${still} of ${team.length} still in after this episode` };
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
        ...backsOf(view, ep),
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
    .map((ep) => ({ number: ep.number, stage: StateLogic.resultsStage(ep) ?? "final", out: outsOf(facts, ep), ...backsOf(facts, ep), happened: happenedIn(facts, ep), scorers: [], lines: [] }));
}

// ---------- the reveal ----------

export interface RevealStarter {
  name: string;
  goesBy?: string;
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
  /** Lane 7 part 2: the moments behind the points, each with its own (the slide's why, for first then against). */
  items?: { label: string; points: number }[];
  /** Lane 7 part 2: everyone else on the couch who started them too (who else has them, at this episode). */
  also?: { id: string; name: string }[];
  /** Lane 7 part 2: went home in this episode (the slide greys them, as the team faces do). */
  out?: boolean;
  /** Went home, in a game of three people for $100: what was paid for them, which is the person's to spend again. */
  back?: number;
  /** Lane 8 part 1: what the game's rule says of them, after the name: "Captain ×2", their group where the game asks one from each
   *  (its colour with it). */
  tag?: { word: string; colour?: string | null } | null;
  /** Your captain: how many times over `points` counts them (the episode's own times with it), worn on their face. */
  captain?: number;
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
  /** You left it: this is the guess put in for you (StateLogic.GuessLogic). Its `rule` says so too. */
  guessed?: true;
  /** The box's word where `said` won't fit its 56 px (a week's picks: "6/8"; lane 6 part 54). */
  short?: string;
  photo: string | null;
  mark: "right" | "wrong" | "off" | "open";
  payoff: string;
  /** Lane 8 part 1: what it paid, at the row's right edge ("+2", "−40"; null: nothing to say), and the rule that decided it or what was
   *  right, under the answer ("Only you", "Split with Riley", "It was Alexis"). Both absent on a reveal made before them. */
  amount?: string | null;
  rule?: string | null;
  /** Who else on the couch gave the same answer. */
  also?: { id: string; name: string }[];
  /** Someone who left (a season's call that's out): the only grey face there is. */
  out?: boolean;
  /** What the tile draws when there's no face or word: a ticket, a list. `plain`: no tick (a ranking: its points say how close). */
  icon?: "ticket" | "list";
  plain?: boolean;
  /** A call of several people (the final three): each with how they stand. */
  faces?: { name: string; photo: string | null; mark: "right" | "wrong" | "open"; line: string }[];
}

/** An episode's goals on the slide (a card of moments): who of yours hit each, who else on the couch did, what it paid. */
export interface RevealGoal {
  label: string;
  hit: { name: string; photo: string | null }[];
  also: { id: string; name: string }[];
  points: number;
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
  coop?: { from: number; to: number; of: number; saved: boolean; /** What it asked ("Who goes home?"). */ ask?: string | null;
    /** Lane 8 part 1: everyone's answer that night, you first: who they said, and whether they saw it coming. */
    people?: { id: string; name: string; you: boolean; said: string; photo: string | null; right: boolean; /** They left it: a guess put in for them. */ guessed?: true }[] };
  /** You left this episode, and what's here is the guess put in for you (StateLogic.GuessLogic): `line` says it first. */
  guessed?: true;
  /** Lane 8 part 1: a pool's last night, whose news is how you finished; what the pick did is the line under it, always said. */
  last?: boolean;
  /** Lane 8 part 1: the news cost you (a pick went home and nothing saved it): the slide's Live Red, never over "stayed" or a win. */
  cost?: boolean;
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
  faces?: (RevealFace & { fate: "in" | "out" | "gone" | "won" | "final"; /** In, and back in the game this episode. */ back?: true; outEp?: number | null; place?: number | null; /** One from each: the group they fill. */ slot?: { word: string; colour: string | null } | null })[];
  /** Outlast: everyone else who lost someone in this episode, and who. */
  others?: { name: string; lost: RevealFace[] }[];
  /** A game of questions (lane 5, C39): your answers that episode, each with its mark (the sheet's, at your mark). */
  answers?: RevealAnswer[];
}

export interface RevealTable {
  leagueId: string;
  gameName: string;
  rows: { playerId: string; userId: string | null; name: string; you: boolean; before: { place: number; rank: string; total: number }; after: { place: number; rank: string; total: number };
    /** Level after it with the next row down, and what put this one above (level-split.ts). */
    split?: Split;
    /** Nobody else in it: its yardstick after this episode (alone.ts). */
    alone?: string | null;
    /** Head to head ranks by record: its number after the episode ("2–0–2"), said in place of the points. */
    record?: string | null;
    /** Head to head once the playoffs are seeded (lane 7 part 11): how far the seat went by this episode ("Lost the final"). */
    ran?: string | null;
    /** Lane 8 part 1: the seat's night in words where a number can't say it ("Linnea went home", "Used a mulligan", "1st in New draft"). */
    did?: string | null;
    /** A pool on lives (A15): lives before and after the episode, drawn as hearts in place of the totals. */
    lives?: { before: number; after: number; of: number } | null;
    /** Won by weeks won (lane 6 part 50): weeks won before and after the episode, said in place of the totals. */
    weeks?: { before: number; after: number } | null;
    /** Hasn't watched this episode: what they have where they've got to, after everybody who has, and no place. The places are among the ones who've watched it. */
    late?: true }[];
  /** Nobody else in it (lane 7 part 19): your nights through this one, in the ladder's place; and whether it was the game's last. */
  nights?: Night[];
  over?: boolean;
  /** Won by weeks won (lane 6 part 50): who won this episode (player ids; ties as the game's rule has them). */
  won?: string[];
  /** What its totals count when it isn't points (BACKLOG 613.4): bingo's lines, Weekly Calls' right calls ("3 lines ahead of Riley"). */
  unit?: "lines" | "calls" | "worth" | "episodes" | "bank" | "roto";
  /** Lane 7 part 2, couch teams: the ladder a row a team (your place is your team's), before and after the episode. */
  teams?: { id: string; name: string; members: { id: string; name: string; you?: boolean; /** Their own night (lane 8 part 1), so a team's change adds up. */ night?: number }[]; /** Its night is its people's average, not their sum. */ mean?: boolean; you: boolean; before: { place: number; total: number }; after: { place: number; total: number } }[];
  /** Lane 7 part 2, Knockouts: the next cut, the seats below its line (the ladder draws it) and the episode it falls after. */
  cut?: { after: number; going: string[] } | null;
  /** Knockouts: the seats already cut (the ladder fades them). */
  outs?: string[];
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
  /** Who came back into the game in it; absent when nobody did. */
  back?: BackFace[];
  happened: Happened[];
  /** Weekly Lineup: your starters and what they scored. */
  lineup: {
    gameName: string;
    starters: RevealStarter[];
    total: number;
    soFar: boolean;
    empty?: { name: string; episode: number | null }[];
    /** Lane 7 part 2: who sat out the episode (a lineup's bench, best ball's not counted), the most points first. */
    bench?: RevealStarter[];
    /** Best ball: the team's best counted on their own (its "bench" is who didn't count, never a choice). */
    best?: boolean;
    /** The check (l7-p2-critique.md 1): the night's points no row carries (predictions, the rest), so the rows add up to the night. */
    other?: { label: string; points: number }[];
    /** Lane 8 part 1: picked for the night, not started ("Also picked"). */
    picked?: boolean;
    /** Everybody on it counts, so nobody's started either: three people for $100. */
    all?: boolean;
    /** You left it: the picks are the guess put in for you (StateLogic.GuessLogic). */
    guessed?: true;
    /** Lane 8 part 1, group slots: the group each of your slots held tonight, its people and its points. */
    slots?: { group: string | null; /** The show's word for one, small ("tribe"). */ word: string; colour: string | null; points: number; members: { name: string; photo: string | null }[] }[];
  } | null;
  /** Lane 7 part 2: a team game's night, the bell's and the slide's one read (teamNightWords): the news and the standing, and what
   *  the slide draws under them: the bench's pass, a replacement owed. Null for a watcher or a game that's no team game. */
  night?: {
    head: string;
    /** The bell's two facts: the bench's pass when it cost you a seat, else the standing. */
    body: string;
    /** The slide's: the standing always (the slide says the bench's pass on the bench's own row). */
    standing: string;
    /** The news cost you (one of yours went home, you were cut): the slide's Live Red. */
    cost: boolean;
    bench: { name: string; passes: string } | null;
  } | null;
  game: RevealGame | null;
  predictions: RevealGame | null;
  table: RevealTable;
  /** Head to head between two lineups on a show: the episode's game whole, as the game's own page has it (h2h/read.ts h2hNight). */
  duel?: DuelNight;
  /** The game's end, when this episode ended it (lane 6 part 46: best ball's last week said "Still 1st" as Ann won the season):
   *  seasonEndWords' ("You won the season", "Bo won the season · you finished 3rd"); null otherwise. (`ended`, below, is a game over
   *  before this episode.) */
  seasonEnd?: string | null;
  /** Roto (lane 6 part 61): your place in each category, and the week before's. */
  roto?: { stat: string; place: number; was: number | null; of: number }[];
  /** Lane 2 (l2-shape.md §D): head to head's game this episode in words ("You lost to Riley by 2"), its result, and your record after. */
  match?: {
    words: string;
    result: "win" | "loss" | "tie" | null;
    record: string;
    /** Head to head by points (lane 7 part 2): the episode's two scores and whom, for the slide and the bell ("You 12, Riley 14"). */
    score?: { you: number; them: number; vs: string } | null;
    /** Head to head by categories (lane 6 part 39, S4's reveal): the week's categories, each yours, theirs or tied (the page's strip),
     *  and the count in words ("Took 2 of 9"), in place of the starters' points a categories game doesn't have. */
    cats?: { took: string; cells: { stat: string; won: "us" | "them" | null }[] } | null;
    /** The game's end, when this week ended it (lane 6 part 46: the season's last week said "Still 3rd"): "Bo won the season · you
     *  finished 3rd", "You won the season" (seasonEndWords). */
    season?: string | null;
  } | null;
  /** The game's own name (a game in stages' slide says "Cut & Redraft · Overall"). */
  name?: string;
  /** Lane 8 part 1 (l8-p1-slide-shape.md): the one line a rule earned or still holds for you (a twist, double points, the extras left),
   *  the points a rule moved as rows (a bounty, a secret role), the episode's goals, a game in stages' track, and a game that was over
   *  before this episode (it has no slide). */
  note?: string | null;
  moved?: MovedRow[];
  goals?: RevealGoal[] | null;
  stages?: StageStep[];
  ended?: boolean;
  /** Your calls in a game scored outside its state (Weekly Calls), whose `game` is null. */
  answers?: RevealAnswer[];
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
    record: record ? `${record.wins} ${record.wins === 1 ? "category" : "categories"} won, ${record.losses} lost${record.ties ? `, ${record.ties} tied` : ""}` : "",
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
  /** Lane 8 part 1: the night's news in the bell's words ("2 of 3 right", "Alexis, your 1st", "+180"), and whether it cost you. */
  news?: { head: string; cost?: boolean } | null;
  /** What everybody said that episode, for its card (reveal-facts.ts, which leaves out whoever hasn't watched it). */
  asked?: AskedNight | null;
  /** A game of bingo: what your card's squares say, and how many full lines wait on somebody else to say it happened. */
  card?: { words: string[]; waits: number };
  /** Lane 8 part 1: what befell the couch's season calls tonight ("Riley's winner, Alexis, is out"). */
  note?: string | null;
}

/** `waits`: over as far as this seat has seen, but someone in it still has episodes to watch that can move it (still-to-watch.ts): the
 *  night says where it left you, never that anyone won. `marks`: how far everybody in a head to head has watched (own-pace-seats.ts
 *  paceMarks): a game isn't a win until both have. `late`: who hasn't watched it (reveal-facts.ts lateSeats): who they had and what they
 *  said that night is never named here. */
export function revealIn(game: GameRefIn, full: LeagueState, me: string, n: number, userOf: UserOf, sheet?: RevealSheet, waits = false, marks?: ReadonlyMap<string, number> | null, late: ReadonlyMap<string, number | null> = new Map(), held: ReadonlyMap<string, number> = new Map()): RevealPart | null {
  // (`late`: whoever hasn't watched it, and how far they've got; `held`: what each of them has there. Nothing below says what they did tonight, or where it put anybody.)
  const after = StateLogic.GhostLogic.viewFor(full, me, n);
  const ep = after.episodes.find((e) => e.number === n && !e.resultsHidden);
  if (!ep || !StateLogic.episodeHasResults(ep)) return null;
  const pieces = StateLogic.piecesOf(after);
  const stage = StateLogic.resultsStage(ep) ?? "final";

  let lineup: RevealPart["lineup"] = null;
  const startedBy = new Map<string, string[]>();
  let starterIds: string[] = [];
  let predicted = 0;
  let slotPoints = 0;
  if ((byMoments(pieces) || wholeTeamScores(pieces)) && StateLogic.inPlay(after, n)) {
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
      return { name: c?.name ?? id, episode: StateLogic.StintLogic.at(after).exit(c, n - 1)?.episode || null };
    };
    const left = (ep as { lineupBackups?: Record<string, unknown> }).lineupBackups?.[me] ? chosen.filter((id) => !started.has(id)).map(goneOf) : [];
    const forOf = new Map(came.map((id, i) => [id, left[i] ?? null]));
    // Lane 7 part 2: each one's moments with their points (the slide's why), and who else on the couch started them this episode.
    const said = (l: (typeof b.started)[number]) => toldItems(l.items, (t) => tells(l.c, t));
    const tagOf = (c: Castaway) => (b.captain === c.id ? { word: `Captain ×${b.captainTimes * b.times}` } : b.times !== 1 ? { word: `×${b.times}` } : groupTag(after, c));
    for (const p of after.players.filter((x) => x.id !== me && !x.ghost && x.active !== false && !late.has(x.id)))
      for (const s of teamEpisodeBreakdown(after, ep.id, p.id).started) startedBy.set(s.c.id, [...(startedBy.get(s.c.id) ?? []), p.id]);
    starterIds = b.started.map((s) => s.c.id);
    predicted = b.predictions;
    const wentNow = (c: Castaway) => exitNumber(after, c) === n && isKnockedOut(after, c);
    // Three people for $100: whoever went home gives back what was paid for them, while there's an episode left to spend it on.
    const paid = StateLogic.PaidLogic.on(after);
    const back = paid && !StateLogic.gameOver(after) ? new Map((StateLogic.PaidLogic.seat(after, me, n)?.gone ?? []).map((h) => [h.id, h.paid] as const)) : null;
    lineup = {
      gameName: game.name || game.gameName,
      starters: b.started.map((s) => ({ name: s.c.name, ...goes(s.c), ...athleteOf(full, s.c.id), photo: publicMediaSrc(s.c.photoUrl), points: s.points, why: said(s).map((i) => i.label).join(" · "), items: said(s), ...(tagOf(s.c) ? { tag: tagOf(s.c) } : {}), ...(b.captain === s.c.id ? { captain: b.captainTimes * b.times } : {}), ...(wentNow(s.c) ? { out: true } : {}), ...(back?.has(s.c.id) ? { back: back.get(s.c.id)! } : {}), tribe: tribeIn(after, s.c, n), ...(forOf.get(s.c.id) ? { cameInFor: forOf.get(s.c.id) } : {}) })),
      total: b.total,
      soFar: stage === "early",
      ...(left.length > came.length ? { empty: left.slice(came.length) } : {}),
      // Who sat out (gone home before it: not on the bench), the most points first.
      ...(b.benched.length ? { bench: [...b.benched].filter((l) => !(l.c.status === "eliminated" && (exitNumber(after, l.c) ?? n) < n)).sort((x, y) => y.points - x.points).map((l) => ({ name: l.c.name, ...goes(l.c), photo: publicMediaSrc(l.c.photoUrl), points: l.points, why: "", items: said(l), ...(wentNow(l.c) ? { out: true } : {}) })) } : {}),
      ...(pieces.hasBestBall ? { best: true } : {}),
      ...(paid ? { all: true } : {}),
      ...(b.slots.length
        ? { slots: b.slots.filter((x) => x.group || StateLogic.GroupSlotLogic.offered(after, n).groups.length > 0).map((x) => ({ group: x.group, word: String(StateLogic.formatOf(after).terms?.tribe || "group").toLowerCase(), colour: after.tribes.find((t) => t.name === x.group)?.color ?? null, points: Math.round(x.points * 10) / 10, members: x.members.map((c) => ({ name: c.name, photo: publicMediaSrc(c.photoUrl) })) })) }
        : {}),
    };
    slotPoints = b.slots.reduce((t, x) => t + x.points, 0);
  }
  // What a rule moved for you tonight, as rows (a bounty, a secret role once it's out), so the rows add up to the night.
  const moved = StateLogic.inPlay(after, n) ? [...bountyRows(after, ep, me), ...[roleRow(after, ep, me)].filter((x) => !!x)] : [];
  // A game that was over before this episode (a race won, one left): no night of its own.
  const ended = StateLogic.gameOver(after) && (StateLogic.lastEpisode(after) ?? n) < n;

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
    const said = bank <= 0 ? (bonus ? "Bank 0 · you still get your free chips" : "Bank 0 · your bank is empty") : `Bank ${bank}`;
    part = { ...base, title, line: !bonus ? said : !mine ? `Your ${bonus} free chips went unused · ${said.replace(/^B/, "b")}` : !waits && covered ? `Your free chips covered ${Math.round(covered * 10) / 10} · ${said.replace(/^B/, "b")}` : said, ...(sheet.answers?.length ? { answers: sheet.answers } : {}) };
  } else if (pieces.hasCoop && sheet?.now?.walk?.coop?.nights && StateLogic.inPlay(after, n)) {
    // Co-op (lane 4, A27): the couch's night, the same for everyone: "Saved by Riley and you" or "The couch lost a life", its hearts.
    const c = sheet.now.walk.coop;
    const night = c.nights!.find((x) => x.episode === n);
    if (night && night.answers.length) {
      const lostBy = c.lost.filter((x) => x.episode <= n).length;
      const to = Math.max(0, c.of - lostBy);
      const firstOf = (id: string) => (id === me ? "you" : first(after.players.find((p) => p.id === id)?.name ?? "someone"));
      // (A guess put in for somebody who left it can save the night, and isn't theirs to be thanked for.)
      const right = night.answers.filter((a) => a.right && !a.guessed && !late.has(a.seat)).map((a) => firstOf(a.seat)).sort((a, b) => Number(b === "you") - Number(a === "you"));
      // (Saved by somebody who hasn't watched it: that it was, and not by whom.)
      const unsaid = !right.length && night.answers.some((a) => a.right && late.has(a.seat));
      part = {
        ...base,
        // Its last night says how it ended (lane 8 part 1: the finale said "1 life left" and never that the couch won).
        ...(!c.result
          ? { title: after.players.length === 1 ? (night.saved ? "You kept your lives" : "You lost a life") : night.saved ? (unsaid ? "The couch kept its lives" : `Saved by ${right.length ? someNamed(right, night.answers.length) : "a lucky guess"}`) : "The couch lost a life", line: `${to} ${to === 1 ? "life" : "lives"} left` }
          : c.result === "won"
            ? { title: after.players.length === 1 ? "You won" : "The couch won", line: [`${to} ${to === 1 ? "life" : "lives"} left`, night.saved && after.players.length > 1 && !unsaid ? `saved by ${right.length ? someNamed(right, night.answers.length) : "a lucky guess"}` : null].filter(Boolean).join(" · ") }
            : { title: after.players.length === 1 ? "You lost" : "The couch lost", line: "No lives left" }),
        coop: {
          from: night.saved ? to : to + 1,
          to,
          of: c.of,
          saved: night.saved,
          ask: ((StateLogic.gameOf(after) as { ask?: { ask: string }[] }).ask ?? []).length === 1 ? (StateLogic.gameOf(after) as { ask: { ask: string }[] }).ask[0].ask : null,
          people: night.answers
            .filter((a) => !late.has(a.seat))
            .map((a) => {
              const seat = after.players.find((p) => p.id === a.seat);
              const on = (Array.isArray(a.answer) ? a.answer : [a.answer]).map((id) => after.castaways.find((x) => x.id === id)).filter((x): x is Castaway => !!x);
              return { id: userOf(a.seat) ?? a.seat, name: seat?.name ?? "Someone", you: a.seat === me, said: on.length ? on.map((x) => calledOf(x)).join(" or ") : a.answer === "yes" ? "Yes" : a.answer === "no" ? "No" : "Answered", photo: on[0] ? publicMediaSrc(on[0].photoUrl) : null, right: a.right === true, ...(a.guessed ? { guessed: true as const } : {}) };
            })
            .sort((a, b) => Number(b.you) - Number(a.you)),
        },
      };
    }
  } else if (pieces.hasQuestions && sheet && StateLogic.inPlay(after, n)) {
    const night = nightIn(game, after, me, ep, sheet?.nights);
    part = { ...base, ...(night.guessed ? { guessed: true as const } : {}), title: night.big === "No sheet" ? "No sheet from you" : night.big === "Waiting" ? "Your sheet waits" : night.big === "—" ? "Your calls for the season" : `${night.big} on your sheet`, line: night.line, ...(sheet.answers?.length ? { answers: sheet.answers } : {}) };
  }
  // A pool on lives, the night in words (A15): "3 lives left", "You lost a life · 2 left", "Your mulligan saved you", "Your lives ran
  // out · bought back in · −2 points".
  type LifeRow = { forgiven?: boolean; lifeLost?: boolean; boughtBack?: number; out?: boolean; second?: { forgiven?: boolean; lifeLost?: boolean } | null };
  const eitherPick = (row: LifeRow, k: "forgiven" | "lifeLost") => !!row[k] || !!row.second?.[k];
  const livesLine = (l: { to: number; out: boolean }, row: LifeRow) =>
    typeof row.boughtBack === "number"
      ? `Your lives ran out · bought back in · −${row.boughtBack} ${row.boughtBack === 1 ? "point" : "points"}`
      : eitherPick(row, "forgiven") && !eitherPick(row, "lifeLost")
        ? "Your mulligan saved you"
        : l.out
          ? "Your lives ran out"
          : eitherPick(row, "lifeLost")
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
      const score = StateLogic.ActiveRosterLogic.episodeScore(after, ep, me) as { total: number; lines: { castawayId: string; points: number }[] } | null;
      const nameOf = momentNamer(after);
      const says = nightSays(after);
      const tells = telling(after);
      const evs = StateLogic.ActiveRosterLogic.episodeEvents(after, ep);
      const times = StateLogic.ActiveRosterLogic.timesFor(after, ep.number);
      const ids = [pick.castawayId, ...(pick.more ?? [])];
      lineup = {
        gameName: game.name || game.gameName,
        starters: ids.flatMap((id) => {
          const c = after.castaways.find((x) => x.id === id);
          if (!c) return [];
          const line = score?.lines.find((l) => l.castawayId === id);
          const items = toldItems(nightItems(evs.filter((e) => e.castawayId === id), says, (e) => ({ type: e.type, label: nameOf(e.type), points: StateLogic.ActiveRosterLogic.eventPoints(after, e, ep.number) as number })), (t) => tells(c, t));
          return [{ name: c.name, ...goes(c), ...athleteOf(full, c.id), photo: publicMediaSrc(c.photoUrl), points: line?.points ?? 0, why: items.filter((i) => i.points !== 0).map((i) => i.label).join(" · "), items, ...(times !== 1 ? { tag: { word: `×${times}` } } : {}), ...(exitNumber(after, c) === n && isKnockedOut(after, c) ? { out: true } : {}), tribe: tribeIn(after, c, n) }];
        }),
        total: score?.total ?? 0,
        soFar: stage === "early",
        picked: true,
        ...((pick as { guessed?: true }).guessed ? { guessed: true as const } : {}),
      };
      starterIds = ids.filter((id) => after.castaways.some((x) => x.id === id));
      for (const p of after.players.filter((x) => x.id !== me && !x.ghost && x.active !== false && !late.has(x.id))) {
        const theirs = StateLogic.pickEmPickFor(after, ep.id, p.id) as { castawayId: string; more?: string[] } | null;
        for (const id of theirs?.castawayId ? [theirs.castawayId, ...(theirs.more ?? [])] : []) startedBy.set(id, [...(startedBy.get(id) ?? []), p.id]);
      }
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
      const stood = chose ? `In for ${calledOf(chose)}, gone Ep ${exitNumber(after, chose) ?? "?"}` : null;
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
      // (Somebody who hasn't watched it is still in, unless they were out by where they've got to.)
      const isOut = (x: (typeof field)[number]) => x.h.out != null && (!late.has(x.p.id) || x.h.out <= (late.get(x.p.id) ?? n - 1));
      const standing = lives ? field.filter((x) => !isOut(x)).length : 0;
      // Everyone out, and this seat among the last to go (it went out tonight, nobody later): it won, tied or alone (last one standing's
      // rule: the last out wins); alone, there's no one to outlast. The reveal said "Out of lives · 0 still standing" to a winner.
      const lastOut = !!lives && !!row.out && field.length > 1 && standing === 0 && field.every((x) => x.h.out == null || x.h.out <= n);
      const poolNews = lives ? { out: field.filter((x) => x.p.id !== me && !late.has(x.p.id) && x.h.rows.some((r: { episode: number; out?: boolean }) => r.episode === n && r.out)).map((x) => first(x.p.name)), standing, won: lastOut } : undefined;
      // Both picks of a night with two (lane 8 part 1: "Sharonda stayed" in red over a heart the second pick cost): whoever went home is
      // the news, else both stayed.
      const both = poolPicks(after, row);
      const went = both.filter((x) => !x.kept).map((x) => x.c);
      const kept = [...new Set(both.map((x) => calledOf(x.c)))];
      const forgiven = eitherPick(row, "forgiven") && !eitherPick(row, "lifeLost");
      part = {
        ...base,
        // A15 (lane 4): "Ori stayed", the game's word for keeping a pick; a pool on lives says the night with what it cost.
        title: !c ? (chose ? "No pick stood" : "No pick") : went.length ? leftWords(after, went) : row.leftAnyway ? "Your pick is safe" : `${names(kept)} stayed`,
        cost: (went.length > 0 || !c) && !forgiven,
        ...(row.guessed && c ? { guessed: true as const } : {}),
        line: (row.guessed && c ? `${WE_GUESSED} · ` : "") + (row.leftAnyway && c ? `${row.leftAnyway}, which doesn't count here · ${streakLine}` : stood ? (c ? `${stood} · ${streakLine}` : `${calledOf(chose)} and your backups had all gone`) : lives ? livesLine(lives, row) : streakLine),
        streak: { from: before, to: row.streak },
        ...(forgiven ? { saved: true } : {}),
        ...(lives ? { lives, pool: poolNews } : {}),
        ...(both.length ? { faces: both.map((x) => ({ ...faceIn(after, x.c, n), fate: x.kept ? ("in" as const) : ("out" as const) })) } : {}),
        ...(row.leftAnyway ? { safe: row.leftAnyway } : {}),
      };
    }
  } else if (pieces.hasRoster && !byMoments(pieces) && !wholeTeamScores(pieces)) {
    const team = teamOf(after, me);
    const slotOf = (c: Castaway) => {
      const t = groupTag(after, c);
      return t ? { slot: { word: t.word, colour: t.colour ?? null } } : {};
    };
    // The finale (BACKLOG 464): the night the show's winner is crowned, everyone left goes out with a place, the winner first. A
    // team's people there finished; the winner won it all. Never "0 of 3 still in" with the winner tagged Out.
    const crowned = after.castaways.some((c) => exitNumber(after, c) === n && StateLogic.isWinnerExit(after, c.exitMethod));
    if (crowned) {
      const placed = (c: Castaway) => placeOf(after, c);
      const ord = (k: number) => `${k}${k % 100 >= 11 && k % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][k % 10] ?? "th")}`;
      const finished = (c: Castaway) => (StateLogic.isWinnerExit(after, c.exitMethod) ? "won it all" : placed(c) ? `finished ${ord(placed(c)!)}` : "went out");
      const tonight = (cs: Castaway[]) => cs.filter((c) => exitNumber(after, c) === n).sort((a, b) => (placed(a) ?? 99) - (placed(b) ?? 99));
      const mine = tonight(team);
      const others = after.players
        .filter((p) => p.id !== me && !p.ghost && p.active !== false)
        .map((p) => ({ p, best: tonight(after.castaways.filter((c) => c.ownerIds.includes(p.id)))[0] }))
        .filter((x) => !!x.best);
      const still = team.filter((c) => c.status !== "eliminated").length;
      part = {
        ...base,
        // Nobody of theirs in the finale: said as the season's end, not a count (round e3o's check: "0 of 3 still in" led finale night).
        title: mine.length ? `${calledOf(mine[0])} ${finished(mine[0])}` : still ? `${still} of ${team.length} still in` : team.length > 1 ? `All ${team.length} went before the finale` : "Yours went before the finale",
        line: others.map((x) => `${x.p.name}'s ${calledOf(x.best)} ${finished(x.best!)}`).join(" · "),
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
            return { ...faceIn(after, c, n), fate, outEp: fate === "in" || fate === "won" || fate === "final" ? null : at, place: at === n ? placed(c) : null, ...slotOf(c) };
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
    const backNow = (c: Castaway) => c.status !== "eliminated" && StateLogic.StintLogic.at(after).backIn(c, n);
    const back = team.filter(backNow);
    if (!crowned) part = {
      ...base,
      // One of yours going home in the pools' and the bell's words (lane 7 part 2), never "You lost Ori" beside head to head's "lost to".
      title: lost.length ? `${names(lost.map((c) => calledOf(c)))} went home` : back.length ? `${names(back.map((c) => calledOf(c)))} came back` : still === team.length ? `All ${team.length} still in` : `${still} of ${team.length} still in`,
      line: others.length ? others.map((x) => `${first(x.p.name)}'s ${names(x.gone.map((c) => calledOf(c)))} went home`).join(" · ") : "Nobody else lost anyone",
      // Who went tonight first (the news), then who's still in, then who went before, the latest first.
      faces: team
        .map((c) => {
          const at = exitNumber(after, c);
          const fate = c.status !== "eliminated" || at === null || at > n ? ("in" as const) : at === n ? ("out" as const) : ("gone" as const);
          return { ...faceIn(after, c, n), fate, ...(backNow(c) ? { back: true as const } : {}), outEp: fate === "in" ? null : at, ...slotOf(c) };
        })
        .sort((a, b) => ["out", "in", "gone"].indexOf(a.fate) - ["out", "in", "gone"].indexOf(b.fate) || (b.outEp ?? 0) - (a.outEp ?? 0)),
      others: others.map((x) => ({ name: x.p.name, lost: x.gone.map((c) => faceIn(after, c, n)) })),
    };
  }

  const calls = predictionsIn(game, after, me, ep);
  const predictions: RevealGame | null = calls ? { ...base, gameName: "Predictions", gameType: "predictions", title: calls.big.replace(/^(\d+) of (\d+)/, "$1 of $2 right"), line: calls.line } : null;

  const wasAll = gameView(game, full, me, n - 1, userOf, sheet?.was ?? undefined);
  const nowAll = gameView(game, full, me, n, userOf, sheet?.now ?? undefined);
  // Only the ones who've watched it, placed among themselves: what's said below is of them.
  const watched = (v: typeof nowAll): typeof nowAll => (late.size ? { ...v, table: placedAmong(v.table.filter((r) => !late.has(r.playerId))) } : v);
  const wasView = watched(wasAll), nowView = watched(nowAll);
  const was = wasView.table, now = nowView.table, everybody = nowAll.table;
  // Head to head: this episode's game for you, said as its result (a week you sat out says so; a sport's has a bye, and weeks: lane 6 part 64).
  let match: RevealPart["match"] = null;
  const mv = nowView.matchups;
  if (mv?.last && mv.last.episode === n) {
    const m = matchOf(mv, me, (id) => everybody.find((r) => r.playerId === id)?.name ?? null);
    const words = matchLastWords(m) ?? (m?.last && !m.last.vs ? byeWords(n, StateLogic.StatsLogic.readsGames(after)) : null);
    const l = mv.last;
    const score = m?.last?.vs && l.points != null && l.against != null ? { you: l.points, them: l.against, vs: first(m.last.vs) } : null;
    if (words) match = { words, result: m?.last?.result ?? null, record: recordWords(now.find((r) => r.you)?.record ?? null), score };
    // By categories, the week is said by its categories, never a margin ("You lost to the middle by 5" was categories won less lost),
    // and never the starters' points (a categories game has none): its own read, without the points' score.
    const cv = categoriesOf(after);
    const cw = cv && cv.by !== "roto" ? weekFor(cv, me, n) : null;
    if (cw) match = categoriesMatch(cw, cw.against ? (everybody.find((r) => r.playerId === cw.against)?.name ?? null) : null, now.find((x) => x.you)?.record ?? null);
    // The week that ended the season says how it ended (lane 6 part 46), never "Still 3rd" as if more were to come.
    if (match && nowView.over && !late.size) match = { ...match, season: seasonEndWords(now.map((r) => ({ name: r.name, place: r.place, you: r.you, record: r.record ?? null }))) };
  }
  // (Who left is all an early one knows: nobody's night is scored yet. You've watched it, or this wouldn't be open.)
  const duo = stage === "final" && !ended ? h2hNight(after, { me, castWeeks: null, canChange: (id, e) => (id === me ? false : (e === n && late.has(id)) || canStillSet(full, marks, id, e)) }, n) : null;
  const duel: DuelNight | null = duo && {
    ...duo,
    seats: everybody.map((r) => ({ id: r.playerId, name: first(r.name), face: r.userId ?? r.playerId, bot: r.bot })),
    cast: [...new Set([duo.match.a, duo.match.b].flatMap((s) => [...(s?.starters ?? []), ...(s?.bench ?? [])].map((l) => l.id)))].flatMap((id) => {
      const c = after.castaways.find((x) => x.id === id);
      return c ? [{ id, name: calledOf(c), photo: publicMediaSrc(c.photoUrl) }] : [];
    }),
  };
  // Any game this episode ended, the same (lane 6 part 46: best ball's last week, "Still 1st" as Ann won it).
  // (Not before everybody's watched it: who finished where is theirs too.)
  const seasonEnd = nowView.over && !wasView.over && !late.size ? seasonEndWords(now.map((r) => ({ name: r.name, place: r.place, you: r.you, record: r.record ?? null }))) : null;
  const at = (rows: TableRow[], id: string) => rows.find((r) => r.playerId === id);
  const poolGame = pieces.hasWeeklyPicks && !freshPicks && StateLogic.inPlay(after, n);
  // A pool's last night is how you finished (the check's P0: "Eric finished 2nd" in red to whoever won it), what the pick did under it.
  const mineAt = now.find((r) => r.you);
  if (!waits && !late.size && poolGame && part && mineAt && !match && now.length > 1 && StateLogic.gameOver(after) && (StateLogic.lastEpisode(after) ?? n) === n) {
    const tied = now.some((r) => r !== mineAt && r.place === mineAt.place);
    const how = finished(`still ${placeWords(mineAt.place, tied).toLowerCase()}`);
    part = { ...part, title: how.charAt(0).toUpperCase() + how.slice(1), line: [part.title, part.line].filter(Boolean).join(" · "), cost: false, last: true };
  }
  const table: RevealTable = {
    leagueId: game.leagueId,
    // A game in stages: the overall ("Overall standings", as its page says it), never its kind ("Stages").
    gameName: StateLogic.StageLogic.on(full) ? "Overall" : game.name || game.gameName,
    rows: now.map((r) => {
      const b = at(was, r.playerId) ?? r;
      const livesOf = StateLogic.PickEmLogic.parts(full)?.lives ?? null;
      const lives = typeof livesOf === "number" && livesOf > 0 && r.lives != null ? { before: b.lives ?? livesOf, after: r.lives, of: livesOf } : null;
      const weeks = nowView.weeksWon ? { before: wasView.weeksWon?.[r.playerId] ?? 0, after: nowView.weeksWon[r.playerId] ?? 0 } : null;
      const run = playoffRun(nowView.matchups?.playoffs, r.side?.id ?? r.playerId);
      const did = poolGame && !r.you ? poolDid(after, r.playerId, n) : null;
      return { ...(did ? { did } : {}), playerId: r.playerId, userId: r.userId, name: r.name, you: r.you, before: { place: b.place, rank: b.rank, total: b.total }, after: { place: r.place, rank: r.rank, total: r.total }, ...(r.split && !r.side ? { split: r.split } : {}), ...(r.alone !== undefined ? { alone: r.alone } : {}), ...(r.record ? { record: rec(r.record) } : {}), ...(run ? { ran: runWords(run) } : {}), ...(lives ? { lives } : {}), ...(weeks ? { weeks } : {}) };
    }),
    ...(now.length === 1 && now[0].alone !== undefined
      ? {
          nights: nightsOf({ ...nowView, through: n }, now[0].playerId),
          ...(StateLogic.gameOver(after) && (StateLogic.lastEpisode(after) ?? n) === n ? { over: true } : {}),
        }
      : {}),
    ...(nowView.weeksWon ? { won: now.filter((r) => nowView.plays.rows[r.playerId]?.find((x) => x.episode === n)?.won).map((r) => r.playerId) } : {}),
    // The game's own unit, as its page counts it (glance.ts: a line a point unless bingo pays more; Weekly Calls' right calls).
    ...(nowView.page.rank === "roto" ? { unit: "roto" as const } : nowView.linePoints === 1 ? { unit: "lines" as const } : nowView.page.get === "none" && nowView.page.questions.some((q) => q.control === "calls") ? { unit: "calls" as const } : typeof bankStart === "number" ? { unit: "bank" as const } : {}),
  };

  // Lane 7 part 2: who else started yours, named as the ladder names them (its colours are the people's).
  if (lineup && starterIds.length) {
    const who = (pid: string) => {
      const r = at(everybody, pid);
      return r ? { id: r.userId ?? r.playerId, name: r.name } : null;
    };
    lineup = { ...lineup, starters: lineup.starters.map((x, i) => ({ ...x, also: (startedBy.get(starterIds[i]) ?? []).map(who).filter((y) => !!y) })) };
    const mineNow = at(now, me);
    // (Unrounded till the end: a sport's points come to hundredths, and six rows' rounding was "Everything else +0.1".)
    const night = mineNow ? mineNow.total - (at(was, me)?.total ?? 0) : null;
    const rows = lineup.starters.reduce((t, x) => t + x.points, 0);
    const other: { label: string; points: number }[] = [];
    if (predicted) other.push({ label: "Predictions", points: Math.round(predicted * 10) / 10 });
    // (A sport's categories count no points of theirs: its night is categories won, or roto points, never "everything else".)
    // (Nor in a game over before this episode, whose table no longer moves: "Everything else −152.5" under a week after a sport's title game.)
    const rest = night === null || ended || lineup.picked || categoriesOf(after) ? 0 : Math.round((night - rows - (predicted || 0) - slotPoints - moved.reduce((t, x) => t + x.points, 0)) * 10) / 10;
    if (rest) other.push({ label: "Everything else", points: rest });
    if (other.length) lineup = { ...lineup, other };
  }
  const teamGame = (pieces.hasRoster || pieces.hasActiveRoster) && !pieces.hasWeeklyPicks;
  const named = (pid: string) => {
    const r = at(now, pid);
    return r ? { id: r.userId ?? r.playerId, name: r.name } : null;
  };
  const goals = StateLogic.inPlay(after, n) ? (goalsOf(after, ep, me)?.map((g) => ({ ...g, also: g.also.filter((id) => !late.has(id)).map(named).filter((x) => !!x) })) ?? null) : null;
  const news = goals ? { head: `${goals.filter((g) => g.hit.length).length} of ${goals.length} goals` } : (sheet?.news ?? null);
  // Every other game's night (lane 8 part 1): its news in its own words, then where it left you, from the same read. A pool's, co-op's
  // and a head to head's say theirs themselves.
  const night = teamGame
    ? nightOf({ full, after, me, n, ep, pieces, lineup, part, nowView, wasView, table, match, waits, late })
    : poolGame || match || pieces.hasCoop || ended || !StateLogic.inPlay(after, n)
      ? null
      : plainNight({ full, after, me, n, nowView, table, news, waits });
  if (night) Object.assign(table, night.table);
  if (late.size) {
    if (night?.night) night.night = soFarNight(night.night, table.rows.length < 2);
    if (table.outs) table.outs = table.outs.filter((id) => !late.has(id) || outsBy(after, late.get(id) ?? n - 1).has(id));
    table.won = table.won?.filter((id) => !late.has(id));
    table.rows = [
      ...table.rows,
      ...everybody
        .filter((r) => late.has(r.playerId))
        .map((r) => ({ r, total: held.get(r.playerId) ?? (wasAll.weeksWon ? (wasAll.weeksWon[r.playerId] ?? 0) : (at(wasAll.table, r.playerId)?.total ?? 0)) }))
        .sort((a, b) => b.total - a.total || a.r.name.localeCompare(b.r.name))
        .map(({ r, total }, i): RevealTable["rows"][number] => {
          // (How many they've won, where the episode before is the last they've seen: further back, it would count games they haven't.)
          const stand = { place: table.rows.length + i + 1, rank: "", total }, had = at(wasAll.table, r.playerId)?.record;
          return { playerId: r.playerId, userId: r.userId, name: r.name, you: false, before: stand, after: stand, ...(nowAll.weeksWon ? { weeks: { before: total, after: total } } : {}), ...(had && late.get(r.playerId) === n - 1 ? { record: rec(had) } : {}), late: true };
        }),
    ];
  }
  // Cut before tonight: your people played for nothing here, so the slide says you're out over the ladder, never their points.
  if (table.outs?.includes(me) && !night?.night?.cost && !StateLogic.gameOver(after)) lineup = null;
  const last = StateLogic.gameOver(after) || StateLogic.lastEpisode(after) === n;
  const note = ended || !StateLogic.inPlay(after, n) ? null : (ruleLine(after, ep, me) ?? sheet?.note ?? (bonus && sheet?.nights.get(n)?.covered ? `Your free chips covered ${Math.round(sheet.nights.get(n)!.covered! * 10) / 10}` : null) ?? (poolGame && !last ? extrasLeft(after, me, n + 1) : null));
  const stages = stageTrack(after, n);

  const team = new Set(at(now, me)?.team ?? []);
  // (Best ball's own is who didn't count, never a bench of yours.)
  const sat = new Set(lineup && !lineup.best ? (lineup.bench ?? []).filter((x) => x.out).map((x) => x.name) : []);
  // Yours that night, whoever has come in for them since (an open place filled, a lineup you pick afresh): a game that lost them says so.
  const lost = new Set([...(lineup ? [...lineup.starters, ...(lineup.bench ?? [])].filter((x) => x.out).map((x) => x.name) : []), ...(teamGame ? (part?.faces ?? []).filter((x) => x.fate === "out" && x.outEp === n).map((x) => x.name) : [])]);
  const out = outsOf(after, ep).map((o) => (team.has(o.id) || lost.has(o.name) ? { ...o, mine: true, ...(ended ? {} : { on: [{ game: game.name || game.gameName, ...(sat.has(o.name) ? { bench: true } : {}) }] }) } : o));
  const back = backsOf(after, ep).back?.map((b) => (team.has(b.id) ? { ...b, mine: true } : b));
  const roto = nowView.categories?.by === "roto" ? rotoPlaces(nowView.categories, wasView.categories ?? null, me) : [];
  return { ...(roto.length ? { roto } : {}), leagueId: game.leagueId, stageOf: game.stageOf ?? null, gameType: game.gameType, scores: pieces.scores, stage, out, ...(back ? { back } : {}), happened: happenedIn(after, ep), lineup, game: part, predictions, table, match, ...(duel ? { duel } : {}), seasonEnd, night: night?.night ?? null, name: game.name || game.gameName, ...(note ? { note } : {}), ...(moved.length ? { moved } : {}), ...(goals ? { goals } : {}), ...(stages.length > 1 ? { stages } : {}), ...(ended ? { ended } : {}), ...(!part && sheet?.answers?.length ? { answers: sheet.answers } : {}) };
}

/** A table's rows placed among themselves, as they stand in it. */
function placedAmong(rows: TableRow[]): TableRow[] {
  return rows.map((r) => {
    const place = 1 + rows.filter((x) => x.place < r.place).length;
    return { ...r, split: undefined, place, rank: `${rows.some((x) => x !== r && x.place === r.place) ? "T" : ""}${place}` };
  });
}
/** Who'd been cut by an episode. */
const outsBy = (view: LeagueState, n: number) => new Set([...(StateLogic.KnockoutLogic.outs(view) as Map<string, number>)].filter(([, at]) => at <= n).map(([id]) => id));
/** A night's words while somebody hasn't watched it: every place is so far; and the first to watch has none (`first`), so the night's points are the news. */
function soFarNight(night: NonNullable<RevealPart["night"]>, first: boolean): NonNullable<RevealPart["night"]> {
  const PLACED = /^((?:your team's )?(?:still |up to |down to )?(?:tied )?\d+(?:st|nd|rd|th))\b(?! so far)/i;
  const say = (words: string) => words.split(" · ").filter((x) => !first || !PLACED.test(x)).map((x) => x.replace(PLACED, "$1 so far")).join(" · ");
  const [head, body, standing] = [night.head, night.body, night.standing].map(say);
  if (head) return { ...night, head, body, standing };
  const [lead = "", ...rest] = body.split(" · ");
  return { ...night, head: lead.charAt(0).toLowerCase() + lead.slice(1), body: rest.join(" · "), standing: rest.join(" · ") };
}

/** Episodes won by each seat, as the table's numbers before and after the episode (StateLogic.computeScores' weeks.won). */
function episodesWon(full: LeagueState, after: LeagueState, me: string, n: number, table: RevealTable): { values: Map<string, number>; rows: RevealTable["rows"] } {
  const won = (v: LeagueState) => new Map((StateLogic.computeScores(StateLogic.spanView(v)) as { playerId: string; weeks?: { won?: number } }[]).map((x) => [x.playerId, x.weeks?.won ?? 0]));
  const values = won(after);
  const then = won(StateLogic.GhostLogic.viewFor(full, me, n - 1));
  // The night in points beside each name (what won it), and who it went to: the ladder's own number is episodes won.
  const night = (r: RevealTable["rows"][number]) => Math.round((r.after.total - r.before.total) * 10) / 10;
  const did = (r: RevealTable["rows"][number]) => `${(values.get(r.playerId) ?? 0) > (then.get(r.playerId) ?? 0) ? "Won it · " : ""}${amountOf(night(r))}`;
  return { values, rows: table.rows.map((r) => ({ ...r, did: did(r), before: { ...r.before, total: then.get(r.playerId) ?? 0 }, after: { ...r.after, total: values.get(r.playerId) ?? 0 } })) };
}

/** What a night's words count where it isn't points: the game's lead, a race's finish, its unit, and a sport's word for an episode. */
type NightLead = { module: string; raceTo?: number | null; unit?: string; parts?: [string, string] };
/** A sport's game counts weeks, never episodes ("1 week won · Bo has 2"), as its page and its rows say it (sports/game-glance.ts). */
const partOf = (view: LeagueState): [string, string] | undefined => (StateLogic.StatsLogic.on(view) || StateLogic.StatsLogic.readsGames(view) ? ["week", "weeks"] : undefined);

const MOVED = /^(still|up to|down to|your team's (still|up to|down to)) /;
/** How you finished, from where the night left you ("still tied 2nd": "you finished tied 2nd"; "still 1st": "you won"). */
function finished(change: string): string {
  const team = change.startsWith("your team's ");
  const place = change.replace(MOVED, "").replace(/^tied /, "");
  const tied = / tied /.test(` ${change} `);
  return `${team ? "your team" : "you"} ${place === "1st" && !tied ? "won" : `finished ${tied ? "tied " : ""}${place}`}`;
}

/**
 * A game with no team's night of its own (lane 8 part 1, l8-p1-slide-intent.md): a sheet, a ranking, a bank, calls, a card, fresh picks,
 * goals, a game in stages. The news in its own words ("2 of 3 right") with where it left you under it; with none, the place moving and
 * the night's points. The last night says how you finished, the news first in the line under it.
 */
function plainNight(o: { full: LeagueState; after: LeagueState; me: string; n: number; nowView: ReturnType<typeof gameView>; table: RevealTable; news: { head: string; cost?: boolean } | null; waits: boolean }): { night: NonNullable<RevealPart["night"]> | null; table: Partial<RevealTable> } | null {
  const { after, me, n, nowView, news } = o;
  const extra: Partial<RevealTable> = {};
  let values: Map<string, number> | null = null;
  let lead: NightLead | null = null;
  if (nowView.page.rank === "weeks") {
    const w = episodesWon(o.full, after, me, n, o.table);
    values = w.values;
    extra.unit = "episodes";
    extra.rows = w.rows;
    lead = { module: "weeks-won", unit: "points", parts: partOf(after) };
  }
  const read = { table: { ...o.table, ...extra }, match: null, game: null } as unknown as RevealPart;
  const change = teamNightWords(read, n, { lead, values });
  const say = (head: string, standing: string, cost = false) => ({ night: { head, body: standing, standing, cost, bench: null }, table: extra });
  if (!change) return news ? say(news.head, StateLogic.AnswerLogic.questions(after).every((q: { asked: string }) => q.asked === "once") ? "Points come at the end" : "", !!news.cost) : null;
  // Where it left you and the gap, without the night's points (the news has said them).
  const left = teamNightWords(read, n, { lead, values, gone: ["-"] })?.body ?? "";
  const last = !o.waits && StateLogic.gameOver(after) && (StateLogic.lastEpisode(after) ?? n) === n;
  // (Alone, nobody finishes anywhere: the news, then the season's number.)
  if (last && o.table.nights) return say(news?.head ?? change.head, news ? left : change.body, !!news?.cost);
  if (last) return say(finished(change.head), news ? [news.head.charAt(0).toUpperCase() + news.head.slice(1), ...left.split(" · ").slice(1)].join(" · ") : change.body);
  return news ? say(news.head, left, !!news.cost) : say(change.head, change.body);
}

/**
 * A team game's night (lane 7 part 2, l7-p2-slide-intent.md), read once for the slide and the bell: who of yours went home, the cut,
 * the bench's pass, a replacement owed, and the ladder in the game's own unit (episodes won, worth, couch teams, the next cut's line).
 */
function nightOf(o: {
  full: LeagueState;
  after: LeagueState;
  me: string;
  n: number;
  ep: Episode;
  pieces: GamePieces;
  lineup: RevealPart["lineup"];
  part: RevealGame | null;
  nowView: ReturnType<typeof gameView>;
  wasView: ReturnType<typeof gameView>;
  table: RevealTable;
  match: RevealPart["match"];
  waits: boolean;
  late: ReadonlyMap<string, unknown>;
}): { night: NonNullable<RevealPart["night"]> | null; table: Partial<RevealTable> } {
  const { after, me, n, ep, pieces, lineup, nowView, wasView, table, late } = o;
  const S = StateLogic;
  const page = nowView.page;
  // (A couch team with somebody who hasn't watched it, and a cut that goes by what they scored, aren't told yet: you are, among the ones who have.)
  const by = leadOf(page);
  const lead: NightLead = { module: by === "teams" && late.size ? "points-race" : by, raceTo: page.facts.raceTo ?? null, unit: page.main === "card" ? "lines" : page.rank === "worth" ? "worth" : "points", parts: partOf(after) };
  const extra: Partial<RevealTable> = {};
  // Episodes won (StateLogic.computeScores' weeks.won): the ladder's number in place of the points it doesn't rank by.
  let values: Map<string, number> | null = null;
  if (lead.module === "weeks-won") {
    const w = episodesWon(o.full, after, me, n, table);
    values = w.values;
    extra.unit = "episodes";
    extra.rows = w.rows;
  } else if (lead.module === "worth") extra.unit = "worth";
  // Couch teams: a row a team, your place your team's.
  const tv = nowView.teams;
  if (lead.module === "teams" && tv?.teams.length) {
    const rowOf = (pid: string) => table.rows.find((r) => r.playerId === pid);
    const was = new Map((wasView.teams?.teams ?? []).map((t) => [t.id, t]));
    extra.teams = tv.teams.map((t) => {
      const nightOfSeat = (pid: string) => (rowOf(pid) ? Math.round((rowOf(pid)!.after.total - rowOf(pid)!.before.total) * 10) / 10 : 0);
      const members = t.members.map((pid) => ({ id: rowOf(pid)?.userId ?? pid, name: rowOf(pid)?.name ?? "Someone", ...(rowOf(pid)?.you ? { you: true } : {}), night: nightOfSeat(pid) }));
      const b = was.get(t.id);
      // Yours named with you in it ("You and Sam", the check's), the others by their people's first names.
      const named = members.map((m) => (m.you ? "You" : first(m.name))).sort((a, b) => Number(b === "You") - Number(a === "You"));
      return { id: t.id, name: t.name || teamNamed(named), members, ...(tv.score === "mean" && members.length > 1 ? { mean: true } : {}), you: t.id === tv.yours, before: { place: b?.place ?? t.place, total: b?.points ?? t.points }, after: { place: t.place, total: t.points } };
    });
  }
  // Knockouts: the next cut's line under the last safe seat (glance.ts's reading), and who this episode cut.
  const outs = S.KnockoutLogic.on(after) ? (S.KnockoutLogic.outs(after) as Map<string, number>) : null;
  // (By what the engine will cut by, cut-stand.ts: the night a cut falls, the next one's points start again and nobody is below it.)
  const next = nowView.twists.cut;
  if (outs && !late.size && next?.after && next.stand?.going.length) extra.cut = { after: next.after, going: next.stand.going };
  // Over, everyone has a place: a cut seat says when it was cut, never "Out" beside "You finished 2nd" (lane 8 part 1).
  if (outs?.size && S.gameOver(after)) extra.rows = (extra.rows ?? table.rows).map((r) => (outs.has(r.playerId) ? { ...r, did: `Cut Ep ${outs.get(r.playerId)}` } : r));
  else if (outs?.size) extra.outs = [...outs.keys()];
  const cutNow = outs ? [...outs].filter(([, at]) => at === n).map(([id]) => id) : [];
  // Cut before this episode: the game goes on without you (never "Still 3rd" to a seat that's out).
  const outAt = outs?.get(me);
  if (typeof outAt === "number" && outAt < n && table.rows.some((r) => r.you)) {
    const words = { head: "you're out", body: `Cut after Ep ${outAt}` };
    return { night: { ...words, standing: words.body, cost: false, bench: null }, table: extra };
  }
  const cut = outs ? { you: cutNow.includes(me), names: cutNow.filter((id) => id !== me && !late.has(id)).map((id) => first(after.players.find((p) => p.id === id)?.name ?? "Someone")), over: cutRule(wasView.twists.cut?.stand, n, 1)?.replace(/^lowest (.*) is cut$/, "$1") ?? null } : null;
  // Yours who went home this episode: a whole team's, a lineup's whole roster's (best ball's too).
  const mine = pieces.hasActiveRoster ? rosterAtEpisode(after, me, ep.id) : teamOf(after, me);
  // The finale crowns the winner: everyone left finishes with a place, never "went home" (the whole team's slide says "Linnea finished 2nd").
  const crowned = after.castaways.some((c) => exitNumber(after, c) === n && S.isWinnerExit(after, c.exitMethod));
  const gone = crowned ? [] : mine.filter((c) => exitNumber(after, c) === n && isKnockedOut(after, c));
  // Someone who went home from your bench cost the night nothing (lane 8 part 1: "Linnea went home" in red over a night that led): the
  // place is the news, and they keep their row.
  const told = lineup && !lineup.best && lineup.starters.length ? gone.filter((c) => lineup.starters.some((x) => x.name === c.name)) : gone;
  // The bench's pass: your best bench player in for your lowest starter (a lineup's only: best ball counts its best on its own).
  let bench: { name: string; points: number; gain: number } | null = null;
  if (lineup && !lineup.best && lineup.starters.length && lineup.bench?.length) {
    const low = Math.min(...lineup.starters.map((x) => x.points));
    const best = lineup.bench[0];
    if (best.points > low) bench = { name: calledOf(best), points: best.points, gain: best.points - low };
  }
  // A game that ended before this episode (a race won, the last one standing) has no night of its own: as the bell, said by its table.
  if (S.gameOver(after) && (S.lastEpisode(after) ?? n) < n) return { night: null, table: extra };
  const read = { table: { ...table, ...extra }, match: o.match, game: o.part } as RevealPart;
  const words = teamNightWords(read, n, { bench, cut, lead, values, gone: told.map((c) => calledOf(c)) });
  if (!words) return { night: null, table: extra };
  // Knockouts: below the next cut's line is the night's news (the check: "Still 2nd" hid it), in Live Red, with the distance to safe.
  let danger = false;
  if (extra.cut?.going.includes(me) && !cut?.you && !told.length && !o.match) {
    const side = cutSide(next?.stand, me);
    const from = side?.margin ?? 0;
    Object.assign(words, { head: "you're below the cut", body: [from > 0 ? `${amountOf(from)} from safe` : side?.since ? `Level since Ep ${side.since}` : "Tied at the line", `next cut after Ep ${extra.cut.after}`].join(" · ") });
    danger = true;
  }
  // The game's last episode: never "Still 2nd" (the check): "You won", "You finished 2nd", your team's the same.
  const last = !o.waits && S.gameOver(after) && (S.lastEpisode(after) ?? n) === n;
  const moved = MOVED;
  if (last && moved.test(words.head)) Object.assign(words, { head: finished(words.head) });
  // Knockouts' last cut is its end: how you finished, and who's left standing, never "you were cut" as if it went on (lane 8 part 1).
  if (last && cut?.you) {
    const mineNow = table.rows.find((r) => r.you);
    const left = table.rows.filter((r) => !outs?.has(r.playerId)).map((r) => first(r.name));
    if (mineNow && left.length) Object.assign(words, { head: `you finished ${placeWords(mineNow.after.place, false)}`, body: `Cut last · ${names(left)} ${left.length > 1 ? "are" : "is"} still standing` });
  }
  // Head to head's last night is its matchup (lane 7 part 11's check: "Still 1st" under the final it had just won): how you finished,
  // then the final ("You beat Jordan by 3 points in the final").
  if (last && o.match && !moved.test(words.head) && o.match.result) {
    const me = table.rows.find((r) => r.you);
    const at = me ? placeWords(me.after.place, table.rows.some((r) => r !== me && r.after.place === me.after.place)).toLowerCase() : null;
    const final = /^Final · y/.test(o.match.words);
    const how = (final ? `${o.match.words.replace(/^Final · y/, "Y")} in the final` : o.match.words).replace(/ by ([\d.]+)( |$)/, (_, d, end) => ` by ${d} ${d === "1" ? "point" : "points"}${end}`);
    // Level on points: said first, then whose season split it.
    const level = final && o.match.score && o.match.score.you === o.match.score.them ? `Level with ${o.match.score.vs} in the final, ${num(o.match.score.you)} to ${num(o.match.score.them)} · ${o.match.result === "win" ? "you" : o.match.score.vs} had the ${LEVEL_WORDS}` : null;
    if (at) Object.assign(words, { head: at === "1st" ? "you won" : `you finished ${at}`, body: level ?? how });
  }
  // The night a head to head's playoffs end for you, or start without you (lane 7 part 12's check: "Down to 4th" read as still playing):
  // that you're out, then the score and where you finished.
  const run = !last && o.match ? playoffRun(nowView.matchups?.playoffs, nowView.table.find((r) => r.playerId === me)?.side?.id ?? me) : null;
  if (run && ((run.how === "out" && o.match?.result === "loss") || (run.how === "missed" && n === (nowView.matchups!.playoffs!.from ?? 0) - 1))) {
    const place = table.rows.find((r) => r.you)?.after.place;
    const score = o.match?.score ? `${o.match.score.vs} ${num(o.match.score.them)}, you ${num(o.match.score.you)}` : null;
    const went = runWords(run);
    Object.assign(words, { head: run.how === "missed" ? "you missed the playoffs" : `you're ${went.charAt(0).toLowerCase()}${went.slice(1)}`, body: [score, place != null ? `you finished ${placeWords(place, false)}` : null].filter(Boolean).join(" · ") });
    danger = true;
  }
  // A night of moments that nets to nothing says "0 points", never "No points" over rows of +6 and −3 (the check).
  const moments = !!lineup?.starters.some((x) => x.items?.some((i) => i.points !== 0));
  if (moments) Object.assign(words, { body: words.body.replace(/^No points/, "0 points") });
  // The finale's own news on a whole team ("Linnea finished 2nd", "Sharonda won it all"), where the part says it.
  // With the news in the head, the body leads with where it left you ("Still 1st · 7 points ahead of Jordan").
  // The game's own last night is still how you finished, yours in the line under it.
  if (crowned && o.part?.faces?.length && o.part.title) {
    const left = teamNightWords(read, n, { cut, lead, values, gone: [o.part.title] })?.body ?? words.body;
    Object.assign(words, last && !o.table.nights ? { body: [o.part.title, ...left.split(" · ").slice(1)].join(" · ") } : { head: o.part.title, body: left });
  }
  const passes = bench && words.body.startsWith("Starting ") ? words.body : null;
  const won = benchWon(o.match, bench);
  const standing = passes ? (teamNightWords(read, n, { cut, lead, values, gone: told.map((c) => calledOf(c)) })?.body ?? "").replace(/^No points/, moments ? "0 points" : "No points") : words.body;
  return { night: { head: words.head, body: words.body, standing, cost: (!!cut?.you && !last) || danger || (told.length > 0 && !o.match && !last), bench: bench && (passes ?? won) ? { name: bench.name, passes: (passes ?? won)! } : null }, table: extra };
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
    // By name: each game has its own id for the same person.
    out: first.out.map((o) => {
      if (!parts.some((p) => p.out.some((x) => x.name === o.name && x.mine))) return o;
      // A stage is its whole game's, by that one's name, and says whether they started it.
      const on = parts.flatMap((p) => {
        const whole = p.stageOf ? parts.find((x) => x.leagueId === p.stageOf) : undefined;
        const at = p.out.find((x) => x.name === o.name)?.on?.[0];
        return !at || (!p.lineup && parts.some((x) => x.stageOf === p.leagueId && x.lineup && !x.ended)) ? [] : [{ ...at, game: whole?.name ?? at.game }];
      });
      return { ...o, mine: true, on: on.filter((x, i) => on.findIndex((y) => y.game === x.game && !y.bench === !x.bench) === i) };
    }),
    ...(first.back ? { back: first.back.map((b) => (parts.some((p) => p.back?.some((x) => x.name === b.name && x.mine)) ? { ...b, mine: true } : b)) } : {}),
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
  duel?: DuelNight;
  seasonEnd?: string | null;
  /** Roto (lane 6 part 61): your place in each category, and the week before's. */
  roto?: { stat: string; place: number; was: number | null; of: number }[];
  night?: RevealPart["night"];
  name?: string;
  note?: string | null;
  moved?: MovedRow[];
  goals?: RevealGoal[] | null;
  stages?: StageStep[];
  answers?: RevealAnswer[];
}
export function slidesOf(parts: RevealPart[]): RevealSlide[] {
  const ids = new Set(parts.map((p) => p.leagueId));
  const whole = parts.filter((p) => !(p.stageOf && ids.has(p.stageOf)));
  // A game over before this episode had no night (lane 8 part 1: "Still 1st" weeks after a race was won); alone, it's still said.
  const on = whole.some((p) => !p.ended) ? whole.filter((p) => !p.ended) : whole;
  return on.map((p) => {
    // A game in stages: your team in the stage played tonight, and each seat's place in it beside the overall.
    const stage = p.stages ? (parts.find((x) => x.stageOf === p.leagueId && !x.ended && (x.lineup || x.game)) ?? null) : null;
    const at = p.stages?.find((x) => x.state === "now")?.name ?? null;
    const place = new Map((stage?.table.rows ?? []).map((r) => [r.userId ?? r.playerId, r.after.place]));
    const inStage = (r: RevealTable["rows"][number]) => place.get(r.userId ?? r.playerId);
    const table = stage && at ? { ...p.table, rows: p.table.rows.map((r) => (inStage(r) ? { ...r, did: `${ordinal(inStage(r)!)} in ${at}` } : r)) } : p.table;
    const moved = p.moved ?? stage?.moved;
    return {
      leagueId: p.leagueId,
      lineup: p.lineup ?? stage?.lineup ?? null,
      game: p.game ?? stage?.game ?? null,
      table,
      match: p.match ?? null,
      ...(p.duel ? { duel: p.duel } : {}),
      seasonEnd: p.seasonEnd ?? null,
      ...(p.roto ? { roto: p.roto } : {}),
      night: p.night ?? null,
      name: p.name,
      ...(p.note ? { note: p.note } : {}),
      ...(moved?.length ? { moved } : {}),
      ...(p.goals ? { goals: p.goals } : {}),
      ...(p.answers ? { answers: p.answers } : {}),
      ...(p.stages ? { stages: p.stages } : {}),
    };
  });
}

/**
 * A team game's night in the bell (lane 7 part 1, l7-p1-bell-intent.md): the reveal slide's own words, said once at your reveal, as a
 * pool's and a game of questions' nights are. Title's news, then the standing: "up to 2nd" / "+21 points · 1 point behind Jordan";
 * head to head "you lost to Riley by 2" / "Down to 3rd · 3 wins, 2 losses"; a whole team "you lost Ori" / "Down to 3rd · …"; a
 * lineup whose bench outscored a starter "Jenna scored 9 on your bench · …"; Knockouts "you were cut" / "Lowest score in Ep 6", or
 * "Sam was cut". Null for a watcher, a night before anyone's scored, or a part with no table of yours.
 */
export function teamNightWords(
  part: RevealPart,
  n: number,
  extra: { bench?: { name: string; points: number; gain: number } | null; cut?: { you: boolean; names: string[]; /** What it went by ("in Ep 6", "over Ep 5 and 6"); null for the season's points. */ over?: string | null } | null; lead?: NightLead | null; values?: Map<string, number> | null; gone?: string[] } = {}
): { head: string; body: string } | null {
  const t = part.table;
  const me = t.rows.find((r) => r.you);
  if (!me || t.rows.every((r) => r.after.total === 0)) return null;
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  if (t.nights) return aloneNight(t, me, extra);
  const tied = t.rows.some((r) => r !== me && r.after.place === me.after.place);
  const at = placeWords(me.after.place, tied).toLowerCase();
  // A game's first results: nobody had a place before them (head to head, everyone 0-0: lane 6 part 52; points, nobody's any: BACKLOG 675),
  // so the place alone, never "Down to 2nd".
  const fresh = part.match ? t.rows.every((r) => r.before.place === t.rows[0].before.place) : t.rows.every((r) => r.before.total === 0);
  const change = fresh ? at : me.after.place < me.before.place ? `up to ${at}` : me.after.place > me.before.place ? `down to ${at}` : `still ${at}`;
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (extra.cut?.you) return { head: "you were cut", body: `Lowest score ${extra.cut.over === null ? "so far" : (extra.cut.over ?? `in Ep ${n}`)}` };
  // Couch teams (lane 7 part 2): your place is your team's, said as the team's, and the gap to the team above.
  const yours = t.teams?.find((x) => x.you);
  if (yours && t.teams) {
    const tiedT = t.teams.some((x) => x !== yours && x.after.place === yours.after.place);
    const atT = placeWords(yours.after.place, tiedT).toLowerCase();
    const moved = yours.after.place < yours.before.place ? `up to ${atT}` : yours.after.place > yours.before.place ? `down to ${atT}` : `still ${atT}`;
    const d = Math.round((yours.after.total - yours.before.total) * 10) / 10;
    const up = nextUp(t.teams.map((x) => ({ place: x.after.place, total: x.after.total, name: x.name })), yours.after.total, (x) => x.total, (x) => x.name);
    const down = t.teams.filter((x) => x !== yours && x.after.total <= yours.after.total).sort((a, b) => b.after.total - a.after.total)[0];
    const gapT = up ? `${amountOf(Math.round(up.by * 10) / 10)} behind ${up.who}` : down && down.after.total < yours.after.total ? `${amountOf(Math.round((yours.after.total - down.after.total) * 10) / 10)} ahead of ${down.name}` : "";
    const goneT = extra.gone?.length ? `${andNames(extra.gone)} went home` : null;
    return { head: goneT ?? `your team's ${moved}`, body: [goneT ? `Your team's ${moved}` : d ? `${d < 0 ? "−" : "+"}${amountOf(Math.abs(d))}${yours.mean ? " on average" : ""}` : "No points", gapT].filter(Boolean).join(" · ") };
  }
  // The game's own lead where it counts something else (a race's finish, episodes won, worth); points otherwise.
  const own = extra.lead && ["race", "weeks-won", "worth"].includes(extra.lead.module) ? extra.lead : null;
  // Episodes won are counted apart from the table's points (StateLogic.computeScores' weeks.won): `values` by player.
  const seats = t.rows.map((r) => ({ name: r.name, place: r.after.place, value: (own && extra.values?.get(r.playerId)) ?? r.after.total, you: r.you, split: r.split ?? null }));
  // Couch teams: your place is your team's, so a gap to one person would contradict it (said on the page, not here).
  const gap = extra.lead?.module === "teams" ? "" : leadWords({ lead: (own?.module ?? "points-race") as Parameters<typeof leadWords>[0]["lead"], parts: own?.parts, seats, unit: (own?.unit ?? unitOf(t.unit)) as Parameters<typeof leadWords>[0]["unit"], raceTo: own?.raceTo ?? null }).fact;
  // The check (l7-p1-critique.md): a margin says its unit ("by 2 points").
  // Head to head: where it left you, then the game's score (the check: "You 1, Riley 3"; the record is the ladder's).
  const score = part.match?.score ? `You ${num(part.match.score.you)}, ${part.match.score.vs} ${num(part.match.score.them)}` : part.match?.record;
  if (part.match) return { head: lower(part.match.words).replace(/ by ([\d.]+)$/, (_, d) => ` by ${d} ${d === "1" ? "point" : "points"}`), body: [cap(change), score].filter(Boolean).join(" · ") };
  const scored = me.after.total - me.before.total;
  // A bank or a portfolio's number is its own unit, so there's no word to have none of ("No 2", "No $2").
  const night = scored === 0 ? (["bank", "worth"].includes(unitOf(t.unit) ?? "") ? "No change" : `No ${amountOf(2, unitOf(t.unit)).replace(/^2 /, "")}`) : `${scored < 0 ? "−" : "+"}${amountOf(Math.abs(Math.round(scored * 10) / 10), unitOf(t.unit))}`;
  const cut = extra.cut?.names.length ? `${andNames(extra.cut.names)} ${extra.cut.names.length > 1 ? "were" : "was"} cut` : null;
  // One of yours going home, in the pools' words ("Carter went home"), never "you lost Carter" beside head to head's "you lost to".
  const gone = extra.gone ?? (!part.game?.streak ? (part.game?.faces ?? []).filter((f) => f.fate === "out").map((f) => calledOf(f)) : []);
  const lost = gone.length ? `${andNames(gone)} went home` : null;
  const head = cut ?? lost ?? change;
  // The bench only when it would have moved you up: your best bench player in for your lowest starter passes the next seat above.
  // Never where points don't place you: head to head goes by its record (benchWon says what the bench would have done to your matchup), and
  // whoever a cut has taken out is nobody to pass.
  const ranked = me.record ? [] : t.rows.filter((r) => !t.outs?.includes(r.playerId));
  const above = ranked.filter((r) => r.after.total > me.after.total).sort((a, b) => a.after.total - b.after.total)[0];
  // The bench's pass for every game counting points (a race's too: the check found it said on Lineup League and not on Race to 50).
  const bench = extra.bench && (!own || own.module === "race") && extra.lead?.module !== "teams" && above && me.after.total + extra.bench.gain > above.after.total ? extra.bench : null;
  // A night's points only where points are what it counts (episodes won or worth say their own).
  const points = own && own.module !== "race" ? null : night;
  // The bench as the pass it cost (the check: "Ori scored 2 on your bench" read as good news)
  // ("would've passed Jordan" read as Mike being someone else's: lane 7 part 14's cold read), so it says where it would have put you.
  if (bench) {
    const had = me.after.total + bench.gain;
    const place = 1 + ranked.filter((r) => r !== me && r.after.total > had).length;
    return { head, body: `Starting ${bench.name} would've ${me.before.place === place && me.after.place !== place ? "kept" : "put"} you ${placeWords(place, ranked.some((r) => r !== me && r.after.total === had)).toLowerCase()}` };
  }
  // Worth (a market): the team's worth and the gap in dollars, the night's change when you lead.
  if (own?.module === "worth") {
    const mine = seats.find((x) => x.you)!.value;
    const up = nextUp(seats, mine, (x) => x.value, (x) => x.name.split(" ")[0]);
    const down = seats.filter((x) => !x.you && x.value <= mine).sort((a, b) => b.value - a.value)[0];
    const $ = (v: number) => `$${Math.round(v).toLocaleString("en-US")}`;
    const tail = up ? `${$(up.by)} behind ${up.who}` : down ? `${$(mine - down.value)} ahead of ${down.name.split(" ")[0]}` : "";
    return { head, body: [`Team worth ${$(mine)}`, tail].filter(Boolean).join(" · ") };
  }
  const first = head === change ? points : cap(change);
  // Two facts at most (l7-p1-bell-pfd.md R3): the night, then the gap; a tie the title already says isn't said again.
  // A bank's own number is the ladder's, so its fact is the gap ("380 ahead of Riley"); a tie names who with ("level with Riley").
  // Head to head ranks by its record, so a night without a game of yours says that, never a gap in points ("1 point behind Riley in 5th"
  // over a ladder of records: lane 7 part 18).
  const [won, lost0, tied0] = (me.record ?? "").split("–").map(Number);
  const facts = me.record ? [recordWords({ wins: won, losses: lost0, ties: tied0 ?? 0 })] : gap.split(" · ").filter((x) => !(t.unit === "bank" && /^Bank /.test(x))).map((x) => x.replace(/^With /, "level with "));
  return { head, body: [first, ...facts].filter(Boolean).slice(0, 2).join(" · ") };
}
/** Head to head by points: your bench's best would have won the matchup you didn't, said as that, and null when it wouldn't have (or there was
 *  none). */
export function benchWon(match: RevealPart["match"], bench: { name: string; gain: number } | null): string | null {
  const s = match?.score;
  return s && bench && !match.cats && (match.result === "loss" || match.result === "tie") && s.you + bench.gain > s.them ? `Starting ${bench.name} would've won it for you` : null;
}
/** A night with nobody else in the game (l7-p19-alone-shape.md S8): who of yours went home, else that it was your best night yet (only
 *  when it was), else what you got; then what you have, against what the game measures it by. */
function aloneNight(t: RevealTable, me: RevealTable["rows"][number], extra: { lead?: { module: string } | null; gone?: string[] }): { head: string; body: string } {
  const market = extra.lead?.module === "worth";
  const unit = unitOf(t.unit);
  // What the night counts for on every other view (someone new to an Outlast team brings what they'd earned), never the table's change.
  const got = t.nights!.at(-1)?.points ?? Math.round((me.after.total - me.before.total) * 10) / 10;
  const night = got === 0 ? `no ${amountOf(2, unit).replace(/^2 /, "")}` : `${got < 0 ? "−" : "+"}${amountOf(Math.abs(got), unit)}`;
  const gone = (extra.gone ?? []).length ? (extra.gone![0] === "-" ? "-" : `${andNames(extra.gone!)} went home`) : null;
  const best = bestYet(t.nights!);
  const have = market ? null : `${t.unit === "bank" ? "Bank " : ""}${amountOf(me.after.total, unit)} ${t.over ? "in all" : "so far"}`;
  // The yardstick where it says what's left or what's gained; a share of your best lineup is the page's.
  const yard = me.alone && (market || t.over || / to the finish$| short of |^(up|down) /.test(me.alone)) ? me.alone : null;
  // A market's night and what the team is worth now against its budget: dollars.
  if (market) {
    const moved = got === 0 ? "no change in worth" : `${got < 0 ? "−" : "+"}$${Math.abs(got).toLocaleString("en-US")}`;
    return { head: gone && gone !== "-" ? gone : best ? "your best night yet" : moved, body: [gone || best ? moved : null, yard ? `team ${yard}` : null].filter((x): x is string => !!x).join(" · ").replace(/^[a-z]/, (c) => c.toUpperCase()) };
  }
  const head = gone && gone !== "-" ? gone : best ? "your best night yet" : night;
  const body = [head === night || gone === "-" ? null : night, have, head === night || gone === "-" ? yard : null].filter((x): x is string => !!x).slice(0, 2).join(" · ");
  return { head, body: body.charAt(0).toUpperCase() + body.slice(1) };
}
/** The table's unit as leadWords and amountOf say it (episodes won are said by the lead's own words, never as a unit). */
export const unitOf = (u: RevealTable["unit"]) => (u === "episodes" ? undefined : u);
const num = (x: number) => String(Math.round(x * 10) / 10);
const andNames = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : (xs[0] ?? ""));
