import crypto from "crypto";
import type { PoolClient } from "pg";
import { picturesOf } from "@/lib/game/board-pictures";
import { LEVEL_OF } from "@/lib/game/computer-players";
import { copyJson } from "@/lib/game/copy-state.js";
import { untoldMoments } from "@/lib/game/formats/told.js";
import { factsFor, turnsOn } from "@/lib/game/block-facts";
import type { BoardFace, BoardFacts, BoardPictures, BoardSeason, BoardSeat, Spec } from "@/lib/game/game-board";
import { EXTRAS } from "@/lib/game/game-levers";
import { halfwayAt, MAX_STARTERS, type SpecContext } from "@/lib/game/game-spec/index.js";
import { isOpen, lastOfEach, outWay, tapOn, type BoardRun, type BoardState, type Edge, type Open, type Tap } from "@/lib/game/game-taps";
import type { Pack } from "@/lib/game/game-words/index.js";
import type { GameView } from "@/lib/game/game-view";
import { arePairs } from "@/lib/game/pairs";
import { pickTurn } from "@/lib/game/pick-view";
import { settingsSaid } from "@/lib/game/settings-said";
import { epName, showWords } from "@/lib/game/show-words";
import { startOf } from "@/lib/game/spans";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { defaultsFor, finalName, sportOf } from "@/lib/sports";
import { picksPlayers } from "@/lib/sports/game-ways";
import { startWord } from "@/lib/sports/make-game";
import { sportPageContext } from "@/lib/sports/page";
import { statPoints, statTable } from "@/lib/sports/points-glance";
import type { PickTeam } from "@/new/start/pick-from";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { fantasySeasonEnd, regularEnd } from "./air-times";
import { keepsAnswers } from "./answer-points";
import { contextOf, leagueBook } from "./answers";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { requestNeed, type Need } from "./backstage";
import { missingOf, momentsOf, runBatches, waiverAdmin, type MissingMoves, type NewMoments, type WaiverAdminGame } from "./backstage-games";
import { recordChange, settingsDiff, type ChangeUndo, type EpisodeLockUndo } from "./change-log";
import { botsAgain, extrasFor, freshDiff, putFresh, tapsSaid, untouched, usualFor } from "./game-fresh";
import { gameBots } from "./computer-players";
import { requestsFor } from "./couch-joins";
import { couchMembers, requireCouch } from "./couches";
import { HttpError, pool, withLeagueLock } from "./db";
import { settingsBack, settle, stands, type KeptUndo } from "./game-kept";
import { pointsGlance } from "./game-points";
import { answeredIn, changesOn, isSafe, putSafe, quiet, safeKey, safeOpen, standsAt, unmoved } from "./game-safe";
import { applyLock, applyOut, applyPace, applySettings, applyWaiver, FROZEN, hasLineup, hoursNow, lockOf, joinSet, placed, questionsBack, setLockFlags, setQuestions, sheetQuestions, spanOf, type GameSpan, type SetWith } from "./game-set";
import { EVERYTHING, seenThrough } from "./guard";
import { leagueStates } from "./league-states";
import { voteTallies } from "./moment-votes";
import { paceMarks } from "./own-pace-seats";
import { PERSON_NAME_SQL } from "./person-name";
import { leaguePhases, seasonBlocks, type SeasonPhase } from "./phase-starts";
import { inRequest } from "./request-once";
import { latestAired, onNow, seasonSchedules } from "./schedule";
import { gameHere, showNewMoments, viewWithCalls } from "./season-games";
import { games, seasonHeaders, type SeasonHeader } from "./show-space";
import { sportsProviders, type SportsProvider } from "./sports";
import { scoreAgain, twoTeams } from "./sports/scope";

// A game's settings, whole, in one read (docs/design-round/game-board-shape.md): what it is, its season, who's in the pictures, what can be changed in it now, who's in it and what waits
// on whoever runs it. Anybody on its couch reads it, each as far as they've watched. Whoever runs it changes it, by what was tapped (game-taps.ts) and never by a game a phone made: the
// server works out what each tap may do from the game as it's stored (openOf), does it the one way there is (game-set.ts), and answers with the page. A sheet's taps are one line in Recent
// changes with one Undo, however many times it was sent.
//
//   GET   /api/seasons/[id]/backstage/game?couch=&game=                       the page
//   PATCH /api/seasons/[id]/backstage/game?couch=&game=   { taps, batch }     what was tapped: the page as it is now, and the batch its Undo takes back (null: it's as it was)

export interface GameBoard extends BoardState {
  id: string;
  name: string;
  /** Nobody's drafted and nothing's aired; it's going; its last is in, as far as whoever's looking has seen. */
  is: "before" | "on" | "over";
  /** Theirs to run, to help run, or only to look at. */
  you: "runs" | "helps" | null;
  /** They're in it, so they could leave. */
  plays: boolean;
  frozen: boolean;
  archived: boolean;
  open: Open;
  /** What's changed now counts from this one ("Episode 8"); null where it counts at once. */
  from: string | null;
  season: BoardSeason;
  facts: BoardFacts;
  pictures: BoardPictures;
  /** What the catalogue reads of the season and the couch (start-gallery pageFacts). */
  page: { ctx: SpecContext; pack: Pack };
  /** What else it could have, most wanted first (game-levers.ts EXTRAS). */
  extras: string[];
  /** How a game like it comes, where that isn't the catalogue's own default: what Advanced calls changed goes by it. */
  usual: Record<string, unknown>;
  people: BoardSeat[];
  /** When the one that's next airs. */
  airsAt: string | null;
  /** Its stages, each a game of its own to set; and the game it's a stage of. */
  stages: { id: string; leagueId: string }[];
  stageOf: { leagueId: string; name: string } | null;
  /** The newest line of Recent changes. */
  changed: { who: { userId: string; name: string } | null; at: string } | null;

  // ---- for whoever runs it, or helps ----
  /** Whoever's asking to come in. (What else is due is said where it's done: Tonight, the game's own page and Games you run.) */
  asking: Need[];
  /** Who hasn't set theirs for the one that's next, and who each could put in. `says`: that one ("Episode 8"). */
  due: (MissingMoves & { says: string }) | null;
  /** Its waivers' week: the ones open now, who's in, the last run. */
  waivers: WaiverAdminGame | null;
  /** A sport's that nobody's moved in, played between the same two teams: whose players it can be picked from (start/pick-from.tsx). */
  whose: { teams: PickTeam[]; held: boolean } | null;
  /** A show's: whoever has a place to fill now, and how many, for whoever runs it to pick for them. */
  toFill: Record<string, number>;
  moments: NewMoments | null;
  /** Its bots: whether they stay (its draft's open), and whether each has a team to take with it. */
  bots: { stay: boolean; team: boolean } | null;
}

const NOT_HERE = "That game isn’t here";
type Side = "runs" | "helps" | null;
const sideOf = (user: SessionUser, role: string | null): Side => (role === "commissioner" || isSuperAdminUser(user) ? "runs" : role === "admin" ? "helps" : null);

// ---------- the read ----------

/** A game's settings as `user` may see them. Its questions of the database go side by side, each once a request (request-once.ts). */
export async function gameBoard(user: SessionUser, seasonId: string, couchId: string | null, leagueId: string, providers?: SportsProvider[]): Promise<GameBoard> {
  if (!isUuid(seasonId) || !isUuid(leagueId)) throw new HttpError(404, NOT_HERE);
  if (!couchId) throw new HttpError(400, "couch required");
  // The season's own facts beside the game: neither waits for the other.
  const couch = requireCouch(user, couchId);
  const [heading, dates, rulesOfSeason, list] = [seasonHeaders([seasonId]), seasonSchedules([seasonId]), seasonBlocks(seasonId, Infinity), games(user.id, { couchIds: [couchId], seasonId, withSolo: true })];
  for (const p of [couch, heading, dates, rulesOfSeason, list]) (p as Promise<unknown>).catch(() => {}); // each awaited below
  const h = await gameHere(user, seasonId, couchId, leagueId);
  await couch;
  if (!h || h.game.couchId !== couchId || h.game.guest || h.game.solo) throw new HttpError(404, NOT_HERE);
  const header = (await heading).get(seasonId);
  if (!header) throw new HttpError(404, NOT_HERE);
  const schedule = (await dates).get(seasonId);
  const { state: full, game, mark } = h;
  const seat = h.playerId || null;
  const seen = mark ?? Infinity;
  const sport = header.sportsLeague ?? null;
  const words = { ...showWords(header.show.terms), names: header.gameNames ?? null };
  const you = sideOf(user, game.yourRole);
  const staff = you !== null && !game.archived;
  const type = StateLogic.piecesOf(full);

  // As they may see it: their copy, held to its span; its spec with nothing of a moment they can't know of yet.
  const view = StateLogic.spanView(StateLogic.GhostLogic.viewFor(full, seat, mark));
  const spec = toldSpec(StateLogic.gameOf(view) as unknown as Spec, untoldMoments(full.settings.rulebook?.data, seen));
  const pieces = StateLogic.piecesOf(view);
  // One scored outside its state (answers, bingo's lines, a show's calls) is worked out whole to say who's out of it and whether it's over; any other only once it is, for who won.
  const table = !!pieces.hasCalls || !!pieces.hasBingo || keepsAnswers(full) || StateLogic.gameOver(view) ? viewWithCalls(user, seasonId, h) : null;
  const waits = StateLogic.WaiverLogic.supported(full);
  const [phases, ends, book, points, whole, members, requests, changed, batches, tallies, newMoments, stages, week, asked, toFill] = await Promise.all([
    rulesOfSeason.then((season) => leaguePhases(pool, leagueId, seasonId, season, seen)),
    sport ? endsOf(seasonId) : null,
    sport ? null : leagueBook(leagueId, seasonId, seen),
    !sport && pieces.scores === "moments" ? pointsGlance(leagueId, full, view, mark ?? EVERYTHING) : null,
    table,
    membersOf(leagueId),
    staff ? requestsFor([game]) : [],
    newestChange(leagueId, seen),
    staff && waits ? runBatches([leagueId]) : new Map<string, string>(),
    staff ? voteTallies(leagueId, full) : new Map<string, { start: number; next: number; of: number; tie: boolean }>(),
    staff && full.settings.rulebook ? showNewMoments(seasonId) : ("next" as const),
    StateLogic.StageLogic.on(full) ? stagesOf(full, seat, mark, h.userOf, !!sport) : null,
    // (One that hasn't started could be put to each game: how many there are is with it, to be drawn the moment it is.)
    sport && spec.ask?.length && (spec.ask[0].each === "game" || latestAired(schedule) < (StateLogic.startEpisode(full) ?? Infinity)) ? weekOf(seasonId, sport, providers) : null,
    you === "runs" && type.hasQuestions ? sheetQuestions(full, leagueId, seasonId, seen) : null,
    staff && StateLogic.AsYouGoLogic.on(full) ? placesToFill(leagueId, full, seat, seen) : {},
  ]);

  // ---- where it is on its season ----
  const span = spanOf(full, schedule, phases);
  const aired = latestAired(schedule);
  const latest = StateLogic.SpoilerLogic.latestWithResults(view);
  const next = mark === null ? (latest >= aired ? latest + 1 : aired) : mark + 1;
  const listed = Math.max(0, ...(schedule?.episodes ?? []).map((e) => e.number));
  const to = StateLogic.endEpisode(view);
  const reg = ends?.reg ?? null;
  const total = totalOf(header, reg, to, listed, next);
  const season = lineAt(header, words, { next, total, sport: !!sport, ends });
  const over = whole ? whole.over : StateLogic.gameOver(view);
  const drafted = !!type.hasRoster && StateLogic.DraftLogic.isStarted(full);
  const started = span.started || drafted;
  const gone = Math.max(aired, StateLogic.SpoilerLogic.latestWithResults(full));

  // ---- who's in it ----
  const pictures = picturesOf(view, seat, h.userOf, { sport: !!sport });
  const outs = whole ? new Set(whole.table.filter((r) => r.outAt != null).map((r) => r.playerId)) : null;
  const drawn: BoardPictures = {
    ...pictures,
    ...(outs?.size ? { people: pictures.people.map((p) => (outs.has(p.id) ? { ...p, out: true as const } : p)) } : {}),
    ...(week ? { match: week.match } : {}),
    ...(stages ? { stages: stages.teams } : {}),
  };
  const users = new Map(full.players.flatMap((p) => { const u = h.userOf(p.id); return u ? [[p.id, u] as const] : []; }));
  const missing = staff ? missingOf(full, mark, users, user.id) : null;
  const bots = staff ? gameBots(full) : null;

  // ---- what can be changed, and what waits on whoever runs it ----
  const lock = staff && !over ? lockOf(full) : null;
  const run: BoardRun = {
    pace: StateLogic.GhostLogic.pace(full),
    lock: lock && { says: epName(words, lock.episode), state: lock.state, aired: lock.aired, late: lock.late },
    hidden: type.hasActiveRoster && hasLineup(full) && full.settings.bestBall !== true ? full.settings.hideStartersUntilLock === true : null,
  };
  // Nobody's moved in it and none of it has aired: it can still be made into any other, by whoever runs it. (A game in stages, and each of its stages, is made as it was picked.)
  const fresh = you === "runs" && !game.archived && !started && !over && !game.stageOf && !Array.isArray(spec.stages) && !StateLogic.GhostLogic.lockedDown(full) && (await untouched(pool, leagueId, full));
  // How somebody new comes in, as it is: a game whose teams nobody shares takes anybody till it's drafted and nobody after, whatever it was set to. (One nobody's moved in is as it's set: that's still
  // to be changed, and it's what our check goes by.)
  if (!fresh) spec.extras = { ...(spec.extras ?? {}), join: StateLogic.GhostLogic.joinMode(full) };
  const settled = game.archived ? {} : openOf(full, { you, sport: !!sport, stage: !!game.stageOf, span, phases, gone });
  const on = StateLogic.currentEpisode(full);
  const counts = on ? on.number + (StateLogic.closedForPlay(on) ? 1 : 0) : null;
  const l = { game, state: full, commissioner: you === "runs" };
  const here = await list;
  // (Where a stage starts can be news: only as far as the next one they'll watch.)
  const starts = phases.flatMap((p) => (p.from !== null && p.from <= seen + 1 ? [[p.id, p.from] as const] : []));

  const page = pageIn({ sport, header, words, book, s: full, view, span, aired, phases, seen, first: startOf(spec), cast: fresh, could: fresh ? await couldPlay(couchId, full) : 0 });
  const whose = fresh && sport && picksPlayers(spec as C.Spec) ? await betweenOf(seasonId, sport, span, providers) : null;
  const pg = fresh ? factsFor(C, page, season, { sport, on: turnsOn(spec, sport), pace: run.pace, teams: whose?.teams.map((t) => t.id) }) : null;
  const usual = sport ? usualWaivers(sport) : {};
  // On, what's still to come of it can change too (game-safe.ts); not in a game in stages, nor one everybody's at their own episode of.
  const safe = fresh || !changesOn(full, { you, stage: !!game.stageOf, started, over: over || game.archived })
    ? null
    : safeOpen({ s: full, spec: StateLogic.gameOf(full) as unknown as Spec, pg: factsFor(C, page, season, { sport, on: turnsOn(spec, sport), pace: run.pace }), gone, answered: await answeredIn(leagueId, full) });
  // (A new one's questions are opened one by one, not switched on and off.)
  const open: Open = fresh ? { ...settled, "*": true, asked: false, byhand: settled.byhand ?? false, bot: false } : safe ? { ...settled, ...safe } : settled;

  return {
    id: leagueId,
    name: game.name,
    is: over ? "over" : started ? "on" : "before",
    you: game.archived && you !== "runs" ? null : you,
    plays: !!game.yourRole,
    frozen: StateLogic.GhostLogic.lockedDown(full),
    archived: game.archived,
    spec,
    run,
    offered: asked ? offeredIn(asked.offered, spec, to === null) : [],
    open,
    from: started && !over && counts !== null && counts <= Math.max(listed, total) ? epName(words, counts) : null,
    season,
    facts: {
      sport,
      starts: sport ? startWord(sport) : null,
      strict: run.pace === "strict",
      phases: Object.fromEntries(phases.map((p) => [p.id, stageSays(p.name)])),
      at: Object.fromEntries(starts),
      turns: stages?.turns ?? null,
      runs: reg && sport ? { regular: reg.through, final: finalName(sport) } : null,
      points: sport ? statPoints(sport, spec.score) : points,
      table: sport ? statTable(sport, spec.score) : null,
      stats: sport && Array.isArray(spec.score?.categories) ? (spec.score.categories as string[]).map((k) => sportOf(sport)?.stats.find((x) => x.key === k)?.short ?? k) : null,
      waivers: sport && waits ? waiverDay(view, schedule?.airTz) : null,
      games: week?.games ?? null,
      group: header.show.terms.tribe || null,
      // (Said of one nobody's moved in before it has a place for a pair: the season's groups decide what one's called.)
      pairs: spec.get?.groups || fresh ? pairedIn(view) : null,
      won: over && whole ? wonOf(whole) : null,
    },
    pictures: drawn,
    page,
    extras: [...(pg ? extrasFor(spec, pg) : safe ? EXTRAS.map(([id]) => id).filter((id) => safe[id] === true && (id === "captain" ? !spec.score?.captain : id === "times" && !spec.score?.times?.length)) : []), ...(bots && !bots.add && !over && !StateLogic.GhostLogic.lockedDown(full) ? ["bot"] : [])],
    usual: pg ? usualFor(spec, pg, usual) : usual,
    people: seatsOf(full, drawn, members, user.id, new Set(missing?.people.map((p) => p.playerId))),
    airsAt: onNow(schedule)?.airAt ?? null,
    stages: stages?.list ?? [],
    stageOf: game.stageOf ? { leagueId: game.stageOf, name: here.find((g) => g.leagueId === game.stageOf)?.name ?? "Its game" } : null,
    changed,
    asking: requests.map(requestNeed),
    due: missing && { ...missing, says: epName(words, missing.episode) },
    waivers: staff ? waiverAdmin(l, user.id, mark, users, batches, phases) : null,
    whose,
    toFill,
    moments: staff ? momentsOf(full, newMoments, tallies, seen) : null,
    bots: bots && { stay: !!bots.remove, team: bots.drafted },
  };
}

/** Everybody who could be in a game nobody's moved in: the couch, as Start a game counts it, and its bots. */
const couldPlay = async (couchId: string, s: LeagueState): Promise<number> => ((await couchMembers([couchId])).get(couchId) ?? []).length + s.players.filter((p) => p.automated && !p.disabled).length;
/** What the catalogue reads of the season and the couch, for this game: as far as `seen`. */
function pageIn(o: { sport: string | null; header: SeasonHeader; words: Parameters<typeof sportContext>[2]; book: Parameters<typeof contextOf>[0] | null; s: LeagueState; view: LeagueState; span: GameSpan; aired: number; phases: SeasonPhase[]; seen: number; first: number | null; cast: boolean; /** How many could be in it: a game nobody's moved in is still to be joined, by whoever's on the couch. */ could: number }): GameBoard["page"] {
  const { sport, header, words, book, s, view, span, aired, phases, seen } = o;
  return {
    ctx: { ...(sport ? sportContext(sport, header, words) : contextOf(book!)), show: header.show.name, couch: Math.max(1, o.could, s.players.filter((p) => !p.disabled).length), ...(s.castaways.length ? { pool: s.castaways.length } : {}) },
    pack: {
      episodes: { ...(header.episodeCount ? { total: header.episodeCount } : {}), aired, next: { number: span.started ? aired + 1 : (o.first ?? aired + 1) } },
      phases: phases.map((p) => ({ id: p.id, name: p.name, ...(p.from !== null && p.from <= seen + 1 ? { starts: p.from } : {}) })),
      // (Who's in it, for a question about one of them, and only while one can be asked: nothing a running game can be changed to is.)
      ...(o.cast ? { cast: view.castaways.map((c) => ({ id: c.id, name: c.name, in: c.status === "active" })) } : {}),
    } as unknown as Pack,
  };
}
/** How many there are of its season. A sport's is the part of it the game runs over: its regular weeks where it ends with them, everything there is where it goes on. */
function totalOf(header: SeasonHeader, reg: Regular, to: number | null, listed: number, next: number): number {
  const known = reg && to !== null && (to === reg.through || to === reg.fantasy) ? to : (header.episodeCount ?? listed);
  return Math.max(1, known, to ?? 0, known ? 0 : next);
}
type Regular = Awaited<ReturnType<typeof regularEnd>>;
type Ends = { reg: Regular; fantasy: number | null };
/** Where a sport's season ends for a game on it, before it's over itself: its league's regular season, and where one won by its players' stats is. (Start a game's line says the same: start-board.ts.) */
export const endsOf = async (seasonId: string): Promise<Ends> => { const [reg, fantasy] = await Promise.all([regularEnd(pool, seasonId), fantasySeasonEnd(pool, seasonId)]); return { reg, fantasy }; };
/** The part of its season the page's line draws. */
export const lineAt = (header: SeasonHeader, words: { episode: string; episodes: string }, o: { next: number; total: number; sport: boolean; ends: Ends | null }): BoardSeason => ({
  part: words.episode.toLowerCase(), parts: words.episodes.toLowerCase(), total: o.total, next: o.next, end: o.sport ? null : "finale",
  ...(o.sport || header.episodeCount ? {} : { open: true as const }),
  ...(o.ends?.reg ? { regular: o.ends.reg.through, rest: o.ends.reg.through - o.ends.reg.fantasy } : o.ends?.fantasy ? { rest: Math.max(0, o.total - o.ends.fantasy) } : {}),
});
/** Who has somebody to replace and hasn't, each as far as they've watched, and never past where whoever's looking has: it'd say who went. */
async function placesToFill(leagueId: string, full: LeagueState, seat: string | null, seen: number): Promise<Record<string, number>> {
  const marks = await paceMarks(leagueId, full, pool, undefined, true);
  const out: Record<string, number> = {};
  for (const p of full.players) {
    const mark = marks.get(p.id);
    if (p.id === seat || p.disabled || mark === undefined) continue;
    const turn = pickTurn(full, p.id, mark === EVERYTHING ? null : mark);
    const n = turn?.open && turn.after <= seen ? turn.places.filter((x) => !x.now && !x.asked).length : 0;
    if (n) out[p.id] = n;
  }
  return out;
}

/** A game's spec with nothing in it of a moment the show sprang in an episode they haven't seen (told.js): what it's worth would tell them of it. A copy: the state it's from is everybody's
 *  for the rest of the request. */
function toldSpec(kept: Spec, untold: string[]): Spec {
  const spec = copyJson(kept);
  for (const id of untold) {
    if (spec.score?.points) delete spec.score.points[id];
    if (Array.isArray(spec.score?.only)) spec.score.only = spec.score.only.filter((x: string) => x !== id);
    if (Array.isArray(spec.ask)) spec.ask = spec.ask.filter((q: { settle?: { moment?: string } }) => q.settle?.moment !== id);
  }
  return spec;
}
/** What else the season could ask: not what it's asking, nor (in a game that ends before the season does) what only the season's end answers. */
const offeredIn = (offered: Awaited<ReturnType<typeof sheetQuestions>>["offered"], spec: Spec, toEnd: boolean): Spec[] =>
  // (Not one it's asking already, under another id.)
  offered.filter((c) => (toEnd || !c.season) && !(spec.ask ?? []).some((q: { id: string; ask?: string }) => q.id === c.question.id || q.ask === c.question.ask)).map((c) => c.question as unknown as Spec);

/** Whether the show has put its people in pairs, as far as they've watched: a place for a group on every team is for a pair then, else for a tribe or a team. */
const pairedIn = (view: LeagueState): boolean => view.episodes.some((e) => arePairs((StateLogic.GroupSlotLogic.record(view, e.number)?.end.groups ?? []).map((g) => ({ people: g.members }))));

/** A stage of the season as it's said after "To" or "At": "the merge", "final four". A name of its own keeps its capitals. */
export function stageSays(name: string): string {
  const n = name.trim();
  if (/^merged?$/i.test(n)) return "the merge";
  return n.split(/\s+/).slice(1).every((w) => w === w.toLowerCase()) ? n.charAt(0).toLowerCase() + n.slice(1) : n;
}
/** The day a sport's waivers go through, while a week of them is open. */
function waiverDay(view: LeagueState, tz = "America/New_York"): string | null {
  const at = StateLogic.WaiverLogic.current(view)?.processAt;
  return at ? new Date(at).toLocaleDateString("en-US", { weekday: "short", timeZone: tz }) : null;
}
/** Each sport's waivers close by its own hours, as it was made. */
export const usualWaivers = (league: string): Record<string, unknown> => {
  const hours = defaultsFor(sportOf(league)?.id ?? "", league.split("/").pop())?.waivers?.hours;
  return hours ? { "waivers.hours": hours } : {};
};
const sportContext = (league: string, header: SeasonHeader, words: { episode: string; episodes: string }): SpecContext =>
  (sportPageContext(league, { show: header.show.name, part: { singular: words.episode.toLowerCase(), plural: words.episodes.toLowerCase() }, slate: !!header.sportsSlate }) ?? {}) as unknown as SpecContext;

/** How it ended, said: whoever's first, two of them, a side, or all of you together. */
function wonOf(v: GameView): NonNullable<BoardFacts["won"]> {
  const all = v.table.filter((r) => !r.left);
  if (v.coop) return v.coop.result === "won" ? { ids: all.slice(0, 3).map((r) => r.playerId), says: "You all won" } : { ids: [], says: "The show won" };
  const first = all.filter((r) => r.place === 1).sort((a, b) => Number(b.you) - Number(a.you));
  const ids = first.map((r) => r.playerId);
  if (!first.length) return { ids, says: "It’s over" };
  if (v.teams) return { ids, says: first[0].you ? "Your side won" : v.you ? "Their side won" : `${first[0].side?.name ?? "One side"} won` };
  return { ids, says: first.length > 2 ? "It’s a tie" : `${first.map((r) => (r.you ? "You" : r.name)).join(" and ")} won` };
}

interface MemberRow {
  user_id: string;
  player_id: string | null;
  role: string;
  name: string;
}
async function membersOf(leagueId: string): Promise<MemberRow[]> {
  const { rows } = await pool.query<MemberRow>(`SELECT m.user_id, m.player_id, m.role, ${PERSON_NAME_SQL("u")} AS name FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 ORDER BY m.seat_slot, m.created_at`, [leagueId]);
  return rows;
}
/** Everybody in it, a face each: you first, then by their seat. Two who share a team are both there; whoever runs it without playing comes last. */
function seatsOf(s: LeagueState, p: BoardPictures, rows: MemberRow[], me: string, due: Set<string>): BoardSeat[] {
  const does = (role: string) => (role === "commissioner" ? { role: "runs" as const } : role === "admin" ? { role: "helps" as const } : {});
  const mine = (userId: string) => (userId === me ? { you: true as const } : {});
  const levels = new Map(s.players.map((x) => [x.id, LEVEL_OF[String((x as { botLevel?: string }).botLevel)] ?? "normal"]));
  const seated = p.people.flatMap((seat): BoardSeat[] => {
    // (Whose seat it is goes by the account: one a team shares is only one of theirs.)
    const x: BoardSeat = { ...seat, you: undefined };
    if (x.bot) return [{ ...x, level: levels.get(x.id) }];
    const held = rows.filter((r) => r.player_id === x.id);
    // (A seat no account is on is somebody who's yet to sign in.)
    return held.length ? held.map((r, i) => ({ ...x, id: i ? `${x.id}#${i}` : x.id, userId: r.user_id, name: held.length > 1 ? r.name : x.name, ...mine(r.user_id), ...does(r.role), ...(due.has(x.id) && !i ? { due: true as const } : {}) })) : [x];
  });
  const apart = rows.filter((r) => !p.people.some((x) => x.id === r.player_id)).map((r): BoardSeat => ({ id: `user:${r.user_id}`, userId: r.user_id, name: r.name, ...mine(r.user_id), ...does(r.role) }));
  const all = [...seated, ...apart];
  return [...all.filter((x) => x.you), ...all.filter((x) => !x.you)];
}

async function newestChange(leagueId: string, seen: number): Promise<GameBoard["changed"]> {
  const { rows } = await pool.query(
    `SELECT c.user_id, ${PERSON_NAME_SQL("u")} AS name, c.created_at FROM league_changes c LEFT JOIN "user" u ON u.id = c.user_id
      WHERE c.league_id = $1 AND (c.kind <> 'rules.points' OR COALESCE(c.episode, 0) <= $2) ORDER BY c.created_at DESC LIMIT 1`,
    [leagueId, Number.isFinite(seen) ? seen : 2_147_483_646]
  );
  const r = rows[0];
  return r ? { who: r.user_id ? { userId: r.user_id, name: r.name ?? "Somebody" } : null, at: new Date(r.created_at).toISOString() } : null;
}

/** A game in stages: each stage's own game, yours in each that's been drafted, and where the season turns from one to the next, once they've got there. */
async function stagesOf(s: LeagueState, seat: string | null, mark: number | null, userOf: (id: string) => string | null, sport: boolean): Promise<{ list: GameBoard["stages"]; teams: Record<string, BoardFace[]>; turns: number | null }> {
  const L = StateLogic.StageLogic;
  const walk = L.walkOf(s);
  const at = (walk ? L.standings(L.withWalk(s, L.cutWalk(walk, mark ?? Infinity, L.stages(s)))) : []) as { key: string; leagueId: string | null; from: number | null }[];
  const list = at.flatMap((x) => (x.leagueId ? [{ id: x.key, leagueId: x.leagueId }] : []));
  const states = await leagueStates(list.map((x) => x.leagueId));
  const teams = list.flatMap((x) => {
    const st = states.get(x.leagueId);
    const mine = st && picturesOf(StateLogic.spanView(StateLogic.GhostLogic.viewFor(st, seat, mark)), seat, userOf, { sport }).team.filter((f) => f !== null);
    return mine?.length ? [[x.id, mine] as const] : [];
  });
  const second = at.flatMap((x) => (x.from !== null && x.from > 1 ? [x.from] : [])).sort((a, b) => a - b)[0];
  return { list, teams: Object.fromEntries(teams), turns: second !== undefined && second <= (mark ?? Infinity) + 1 ? second : null };
}

/** How long the colours of a match are waited for: it's drawn without them sooner than it's late. */
const COLOURS_MS = 300;
/** One of the games a week of them is about (the next to start), and how many there are. */
export async function weekOf(seasonId: string, league: string, providers = sportsProviders()): Promise<{ match: BoardPictures["match"]; games: number } | null> {
  const { rows } = await pool.query<{ teams: { id: string; name: string; abbreviation: string | null; home?: boolean | null }[] | null; n: number }>(
    `WITH at AS (SELECT COALESCE(min(episode) FILTER (WHERE starts_at > now()), max(episode)) AS episode FROM season_events WHERE season_id = $1)
     SELECT COALESCE(f.teams, e.teams) AS teams, (count(*) OVER ())::int AS n FROM season_events e JOIN at ON at.episode = e.episode
       LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.season_id = $1 ORDER BY (e.starts_at > now()) DESC NULLS LAST, e.starts_at, e.event_id LIMIT 1`,
    [seasonId]
  );
  if (!rows[0]) return null;
  const teams = rows[0].teams ?? [];
  const away = teams.find((t) => t.home === false) ?? teams[0];
  const home = teams.find((t) => t.home === true) ?? teams[1];
  if (!away || !home) return { match: null, games: rows[0].n };
  const colours = await coloursOf(league, providers);
  const team = (t: typeof away) => ({ key: teamKeyOf(league, t.id), short: t.abbreviation ?? t.name.slice(0, 3).toUpperCase(), colour: colours.get(t.id) ?? null });
  return { match: { away: team(away), home: team(home) }, games: rows[0].n };
}

/** Each team's colour, by its id: whatever's there in time (the page never waits for a picture's). */
async function coloursOf(league: string, providers: SportsProvider[]): Promise<Map<string, string | null>> {
  const late = new Promise<null>((ok) => setTimeout(() => ok(null), COLOURS_MS).unref?.());
  return new Map(((await Promise.race([providers[0]?.teams(league).catch(() => null) ?? null, late]))?.teams ?? []).map((t) => [String(t.id), t.color ?? null]));
}
/** The two teams a sport's game is between, where it is, as its Pick from draws them. */
async function betweenOf(seasonId: string, league: string, span: GameSpan, providers = sportsProviders()): Promise<GameBoard["whose"]> {
  const two = await twoTeams(seasonId, span.from, span.to);
  if (!two) return null;
  const colours = await coloursOf(league, providers);
  const last = (name: string) => name.trim().split(/\s+/).pop() ?? name;
  return { held: two.held, teams: two.teams.map((t) => ({ id: t.id, short: last(t.name), abbr: t.abbreviation ?? last(t.name).slice(0, 3).toUpperCase(), color: colours.get(t.id) ?? null, key: teamKeyOf(league, t.id) })) };
}

// ---------- what can be changed now ----------

interface OpenWith {
  you: Side;
  sport: boolean;
  /** It's a stage of a game: when moves are due is that game's to say. */
  stage: boolean;
  span: GameSpan;
  phases: SeasonPhase[];
  /** The last that's aired or been played. */
  gone: number;
}
/** What of a game can be changed as it stands, and to what: nothing once it's over, while it's frozen, or for anybody who doesn't run it; the lock on the one that's next, for whoever helps. */
export function openOf(s: LeagueState, o: OpenWith): Open {
  const G = StateLogic.GhostLogic;
  if (!o.you || o.span.over || G.lockedDown(s)) return {};
  const type = StateLogic.piecesOf(s);
  const lock = lockOf(s);
  const open: Record<string, Open[string]> = {};
  // (Once a sport's has begun nobody moves, watched or not: rule 2.)
  if (lock && !(o.sport && lock.aired)) open.byhand = true;
  if (o.you !== "runs") return open;
  const drafted = StateLogic.DraftLogic.isStarted(s);
  const lineup = !!type.hasActiveRoster && hasLineup(s);
  if (lineup && !placed(s)) {
    // Drafted, whoever plays comes off the team everybody has; before that it's the catalogue's to say what fits.
    open["size.n"] = drafted ? { min: 1, max: Math.min(StateLogic.rosterSize(s), Math.max(MAX_STARTERS, StateLogic.ActiveRosterLogic.activeSlots(s))), say: "Your whole team" } : true;
    if (!drafted) open["size.each"] = true;
  } else if (type.hasRoster && !type.hasActiveRoster && !drafted) open["size.each"] = true;
  if (lineup && s.settings.bestBall !== true) open.hidden = true;
  // Teams nobody shares, at your own pace: whoever's in when the draft starts is who's in. Played together, anybody walks in till then (joinMode), and somebody lets them in after.
  // (Once somebody's out of it for good, or its stages take nobody more, it takes nobody, whatever it's set to: nothing to choose. What its stages say is only on a copy that has read them.)
  if (!G.draftsTogether(s) && !G.someoneOut(s) && !(StateLogic.StageLogic.walkOf(s) && StateLogic.StageLogic.closed(s))) open["join.join"] = { only: [...(G.sharedJoin(s) || !drafted ? ["open"] : []), "ask", "locked"] };
  if (!o.sport && !o.stage && G.pace(s) !== "own" && !G.isBallot(s)) open.pace = { only: ["live", "strict"] };
  // One game of a sport is that game: it ends at the final, so a season is never cut down to one (there'd be no way back). A game in stages runs from its first stage to its last.
  const one = (o.sport && o.span.from !== null && o.span.from === o.span.to) || StateLogic.StageLogic.on(s);
  // Head to head, its last ones are its playoffs. An end so near that they'd begin in one that's been played would make that one of theirs, and everybody's record with it: it isn't offered, nor a stage
  // (the day it starts can move, and them with it: the catalogue's own rule). Once they've begun, it ends when they do.
  const finals = StateLogic.MatchupLogic.parts(s)?.playoffs ?? null;
  const begun = !!finals && (StateLogic.MatchupLogic.playoffsFrom(s) ?? Infinity) <= o.gone;
  const room = (n: number) => !finals || (finals.from !== null ? n >= finals.from + finals.rounds - 1 : n - finals.rounds + 1 > o.gone);
  const ends: Edge[] = o.span.from === null || one || begun ? [] : [...o.span.ends.filter((n) => (!o.sport || n !== o.span.from) && room(n)), ...(finals ? [] : o.span.endPhases.map((p) => ({ phase: p.id }))), null];
  if (ends.length > 1) open["span.to"] = { only: ends };
  const starts: Edge[] = one ? [] : [...o.span.starts, ...o.span.phases.map((p) => ({ phase: p.id }))];
  if (starts.length > 1) open["span.from"] = { only: starts };
  if (type.hasQuestions && !o.span.started) open.asked = true;
  // A show's named scorings: its Scoring page's to save, whatever's been played (every episode's counted again, and everybody's told).
  if (!o.sport && StateLogic.piecesOf(s).scores === "moments" && (StateLogic.gameOf(s) as { score: { hits?: unknown } }).score.hits === undefined) open.points = true;
  if (StateLogic.WaiverLogic.supported(s)) {
    if (o.sport) {
      open["waivers.order"] = true;
      const hours = hoursNow(s);
      if (!hours || hours.length > 1) open["waivers.hours"] = hours ? { only: hours } : true;
    }
    else {
      // (A market is its trades: it always takes some, and they're its swaps.)
      const market = !!(StateLogic.gameOf(s) as unknown as Spec).get?.budget?.trade;
      open.out = { only: ["always", ...(lineup ? ["whenShort"] : []), ...(fillsNext(s, o) ? ["refill"] : []), ...(market ? [] : ["none"])] };
      if (!market) {
        // (Never more than there are of them.)
        open["waivers.swaps"] = { min: 0, max: Math.min(3, Math.max(1, StateLogic.rosterSize(s))) };
        if (StateLogic.AsYouGoLogic.swaps(s)) open["waivers.often"] = true;
      }
      if (StateLogic.AsYouGoLogic.inTurn(s)) open[StateLogic.AsYouGoLogic.fills(s) !== null ? "refill.first" : "replacements.first"] = true;
    }
  }
  return open;
}
/** The next stage of the season that hasn't begun. */
const laterStage = (o: Pick<OpenWith, "phases" | "gone">): string | null => o.phases.find((p) => !p.first && (p.from === null || p.from > o.gone))?.id ?? null;
/** When everybody's team could still be filled up at once: at the merge; on a show with none to come, halfway through the game, while that's to come; else at the next stage. */
const fillsNext = (s: LeagueState, o: Pick<OpenWith, "phases" | "gone">): string | { episode: number } | null => {
  const stage = laterStage(o);
  if (stage && /merge/i.test(stage)) return stage;
  const from = StateLogic.startEpisode(s), end = StateLogic.endEpisode(s) ?? s.seasonEpisodes ?? null;
  const at = from !== null && end !== null ? halfwayAt(from, end - from + 1) : null;
  return at !== null && at > o.gone ? { episode: at } : stage;
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** How something that can be set stands. */
function valueNow(s: LeagueState, key: string): unknown {
  const edge = (phase: string | null, n: number | null): Edge => (phase ? { phase } : n);
  switch (key) {
    case "size.n":
      return StateLogic.ActiveRosterLogic.activeSlots(s);
    case "size.each":
      return StateLogic.rosterSize(s);
    case "join.join":
      return joinSet(s);
    case "pace":
      return StateLogic.GhostLogic.pace(s);
    case "byhand":
      return lockOf(s)?.state;
    case "hidden":
      return !!s.settings.hideStartersUntilLock;
    case "span.from":
      return edge(StateLogic.startPhase(s), StateLogic.startEpisode(s));
    case "span.to":
      return edge(StateLogic.endPhase(s), StateLogic.endEpisode(s));
    case "asked":
      return questionIds(s);
    case "out":
      return outWay(StateLogic.gameOf(s) as unknown as Spec);
    case "waivers.order":
    case "replacements.first":
    case "refill.first":
      return (StateLogic.gameOf(s) as unknown as Spec).extras?.waivers?.order;
    case "waivers.swaps":
      return StateLogic.AsYouGoLogic.swaps(s)?.of ?? 0;
    case "waivers.often":
      return StateLogic.WaiverLogic.windows(s).schedule;
    case "waivers.hours":
      return (StateLogic.gameOf(s) as unknown as Spec).extras?.waivers?.hours;
  }
}
const questionIds = (s: LeagueState) => ((StateLogic.gameOf(s) as unknown as Spec).ask ?? []).map((q: { id: string }) => q.id) as string[];

// ---------- the save ----------

/** The most one send can hold: a sheet's worth of tapping, many times over. */
const MOST = 60;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
function tapsOf(v: unknown): Tap[] {
  if (!Array.isArray(v) || !v.length || v.length > MOST || !v.every((t) => isObj(t) && Object.keys(t).length === 1)) throw new HttpError(400, "taps: what was tapped");
  return v as Tap[];
}

/**
 * What was tapped, done to the game as it's stored, all of it or none; and the page as it is now. `batch`: the sheet's own, the same each time it sends: one line, one Undo. A sheet that's sent
 * again is done again: what its earlier sends did is taken back first, and everything tapped since it was opened is done to the game as it was then, only the last tap on each thing. So one put
 * back where it was has changed nothing, and nobody has lost anything by the way there.
 */
export async function saveBoard(user: SessionUser, seasonId: string, couchId: string | null, leagueId: string, body: { taps?: unknown; batch?: unknown }, providers?: SportsProvider[]): Promise<{ board: GameBoard; batch: string | null }> {
  if (!isUuid(seasonId) || !isUuid(leagueId)) throw new HttpError(404, NOT_HERE);
  if (!couchId) throw new HttpError(400, "couch required");
  const taps = tapsOf(body.taps);
  const batch = body.batch === undefined ? crypto.randomUUID() : body.batch;
  if (typeof batch !== "string" || !isUuid(batch)) throw new HttpError(400, "batch: an id of its own");
  const [, [game], headers, schedules] = await Promise.all([requireCouch(user, couchId), games(user.id, { couchIds: [couchId], seasonId, leagueId }), seasonHeaders([seasonId]), seasonSchedules([seasonId])]);
  if (!game || game.guest || game.archived) throw new HttpError(404, NOT_HERE);
  const you = sideOf(user, game.yourRole);
  if (!you) throw new HttpError(403, "Only whoever runs this game changes it");
  const header = headers.get(seasonId);
  const schedule = schedules.get(seasonId);
  const sport = !!header?.sportsLeague;
  const words = { ...showWords(header?.show.terms), names: header?.gameNames ?? null };
  const seen = await seenThrough(user.id, seasonId);
  let logs = false;
  /** Its questions as they were when the sheet was opened. */
  let whole: Spec[] = [];
  await withLeagueLock(leagueId, async (s, client) => {
    const phases = await leaguePhases(client, leagueId, seasonId);
    const sent = await earlier(client, leagueId, user.id, batch);
    const all = lastOfEach([...sent.taps, ...taps], (t) => t);
    // How everybody stands, for the guard on all of it: as it's stored, before what this sheet has done is taken back to be done again.
    const played = all.every(quiet) ? null : await standsAt(client, leagueId, s);
    for (const u of sent.undos) await takeBack(client, leagueId, seasonId, s, u);
    const before = copyJson(s.settings) as unknown as Record<string, unknown>;
    const asked = questionIds(s);
    whole = structuredClone((StateLogic.gameOf(s) as unknown as Spec).ask ?? []);
    const stood = stands(s);
    let lock: EpisodeLockUndo | null = null;
    // What only a game nobody's moved in takes, and what the catalogue reads to make it: worked out once, the first time one's asked for.
    const made: Tap[] = [];
    // And what a game that's on takes of the catalogue's.
    const on: Tap[] = [];
    const first = structuredClone(StateLogic.gameOf(s)) as unknown as Record<string, unknown>;
    let ctx: SpecContext | null = null;
    const league = header?.sportsLeague ?? null;
    const ends = sport ? await endsOf(seasonId) : null;
    /** The game as it stands, as the catalogue reads it: `next`, the first one still to come; `could`, how many there could be in one nobody's moved in. */
    const factsAt = async (span: GameSpan, next: number, could = 0): Promise<PageFacts> => {
      const line = lineAt(header!, words, { next, total: totalOf(header!, ends?.reg ?? null, StateLogic.endEpisode(s), Math.max(0, ...(schedule?.episodes ?? []).map((e) => e.number)), next), sport, ends });
      const book = sport ? null : await leagueBook(leagueId, seasonId, seen);
      const page = pageIn({ sport: league, header: header!, words, book, s, view: s, span, aired: latestAired(schedule), phases, seen, first: next, cast: true, could });
      const between = league && all.some((x) => "from" in x) ? await twoTeams(seasonId, span.from, span.to) : null;
      ctx = page.ctx;
      return factsFor(C, page, line, { sport: league, on: turnsOn(StateLogic.gameOf(s) as unknown as Spec, league), pace: StateLogic.GhostLogic.pace(s), teams: between?.teams.map((x) => x.id) });
    };
    let pg: PageFacts | null = null;
    for (const t of all) {
      const span = spanOf(s, schedule, phases);
      const o = { you, sport, stage: !!game.stageOf, span, phases, gone: Math.max(latestAired(schedule), StateLogic.SpoilerLogic.latestWithResults(s)) };
      const open = openOf(s, o);
      const [key, to] = tapOn(t) ?? ["", null];
      // (One of the catalogue's own is made its way, whatever else could make it: a team's size goes with a sport's places and its bench.)
      if ((!open[key] || ("set" in t && t.set[0] !== "join")) && you === "runs" && header && !span.started && !span.over && !game.stageOf && !StateLogic.StageLogic.on(s) && !StateLogic.GhostLogic.lockedDown(s) && (made.length || (await untouched(client, leagueId, s)))) {
        pg ??= await factsAt(span, startOf(StateLogic.gameOf(s) as unknown as Spec) ?? 1, await couldPlay(couchId, s));
        if (putFresh(s, t, pg, ctx!)) made.push(t);
        continue;
      }
      // One that's on takes of the catalogue's what's still to come (game-safe.ts).
      const [soon] = safeKey(t, StateLogic.gameOf(s) as unknown as Spec) ?? [""];
      if (!open[key] && isSafe(soon) && header && changesOn(s, { you, stage: !!game.stageOf, started: span.started || StateLogic.DraftLogic.isStarted(s), over: span.over })) {
        pg = await factsAt(span, o.gone + 1);
        const can = safeOpen({ s, spec: StateLogic.gameOf(s) as unknown as Spec, pg, gone: o.gone, answered: await answeredIn(leagueId, s, client) });
        if (!isOpen(can, soon)) throw new HttpError(409, "That can’t change now");
        if (putSafe(s, t, can, pg, ctx!, o.gone + 1)) on.push(t);
        continue;
      }
      if (!key || !isOpen(open, key)) throw new HttpError(409, StateLogic.GhostLogic.lockedDown(s) ? FROZEN : span.over ? "It’s over: nothing in it changes now" : you === "helps" ? "Only whoever runs this game changes that" : "That can’t change now");
      const held = open[key];
      if (typeof held === "object" && ((held.only && !held.only.some((v) => same(v, to))) || (typeof to === "number" && (to > (held.max ?? Infinity) || to < (held.min ?? -Infinity))))) throw new HttpError(409, "It can’t be put to that now");
      if (same(valueNow(s, key), to)) continue;
      lock = (await setOne(s, t, { seasonId, schedule, phases }, leagueId, fillsNext(s, o))) ?? lock;
    }
    if (made.length) {
      // (Which positions there are to pick from goes with what scores, as it did when it was started.)
      const [now, was] = [StateLogic.gameOf(s) as unknown as Record<string, unknown>, first];
      const next = header?.sportsLeague ? scoreAgain(now, was, header.sportsLeague) : now;
      if (next !== now) { const problems = StateLogic.setGame(s, next as never, { ctx } as never); if (problems.length) throw new HttpError(409, problems[0].problem ?? "That doesn’t make a game"); }
      await botsAgain(client, leagueId, s);
    }
    const kept = settle(s, stood);
    // Whatever was changed, nothing that's been played has moved.
    await unmoved(leagueId, s, played);
    const now = questionIds(s);
    const phase = (id: string) => stageSays(phases.find((p) => p.id === id)?.name ?? "a later stage");
    logs = await logged(client, leagueId, s, {
      userId: user.id,
      batch,
      taps: all,
      settings: (made.length || on.length ? freshDiff : settingsDiff)(before, s.settings as unknown as Record<string, unknown>),
      kept,
      lock,
      // (A game made into another has its questions in its settings, put back with them.)
      asked: made.length || same(asked, now) ? null : { before: asked, after: now, whole },
      say: (fields, was) => {
        const spec = StateLogic.gameOf(s) as unknown as Spec;
        const said = settingsSaid(fields, was, spec, { part: words.episode.toLowerCase(), sport, phase });
        if (!pg || !(made.length || on.length)) return said;
        const put = tapsSaid(made.length ? made : on, spec, pg, { part: words.episode.toLowerCase(), parts: words.episodes.toLowerCase(), end: sport ? null : "finale", group: header?.show.terms.tribe || null, phases: Object.fromEntries(phases.map((p) => [p.id, stageSays(p.name)])) });
        // (What a game that's on had tapped of its own is said beside it.)
        const own = on.length && all.length > on.length && said !== "Settings" ? said : "";
        return [own, own ? put.charAt(0).toLowerCase() + put.slice(1) : put].filter(Boolean).join(", ") || said;
      },
      lockSays: (u) => `${epName(words, s.episodes.find((e) => e.id === u.episodeId)?.number ?? 0)} ${u.after.lineupsLocked ? "shut" : u.after.openPastAir ? "open to everybody" : "back on the game’s own rule"}`,
    });
  });
  // Read again from the start, in a request's own store: what's answered is what was written.
  const board = await inRequest(() => gameBoard(user, seasonId, couchId, leagueId, providers));
  // One of its own questions that's been taken off is still there to put on again, for as long as the sheet's open.
  const has = new Set([...((board.spec.ask ?? []) as { id: string }[]), ...board.offered].map((q) => q.id));
  const off = whole.filter((q) => !has.has(q.id) && q.answer !== "ticket");
  return { board: { ...board, offered: [...off, ...board.offered.filter((c) => !off.some((q) => q.ask === c.ask))] }, batch: logs ? batch : null };
}

/** One tap, done; and what puts the episode's lock back, where it was that. */
async function setOne(s: LeagueState, t: Tap, o: SetWith, leagueId: string, later: string | { episode: number } | null): Promise<EpisodeLockUndo | null> {
  if ("run" in t) {
    const [what, to] = t.run;
    if (what === "lock") return applyLock(s, to);
    // (A game that's started waiting for each of them goes on doing it: `open` never offers it here.)
    if (what === "pace") { if (to === "own") throw new HttpError(409, "That can’t change once it’s started"); applyPace(s, to); }
    else await applySettings(s, { hideStartersUntilLock: to }, o);
  } else if ("asked" in t) {
    if (!Array.isArray(t.asked) || !t.asked.every((x) => typeof x === "string")) throw new HttpError(400, "asked: its questions, by id");
    await setQuestions(s, leagueId, o.seasonId, t.asked as string[]);
  } else if ("out" in t) applyOut(s, t.out, later, o.phases, o.schedule);
  else if ("span" in t) {
    const [which, v] = "to" in t.span ? (["end", t.span.to] as const) : (["start", t.span.from] as const);
    await applySettings(s, isObj(v) ? { [`${which}Phase`]: v.phase } : { [`${which}Episode`]: v }, o);
  } else if ("set" in t) {
    const [change, control, v] = t.set;
    if (change === "join") await applySettings(s, { joinMode: v }, o);
    else if (change === "waivers" || control === "first") applyWaiver(s, control, v);
    else if (change === "size") await applySettings(s, sizeOf(s, control, Number(v)), o);
  }
  return null;
}
/** How many play, or how many are on a team, as the settings have it: whoever doesn't play sits. */
function sizeOf(s: LeagueState, control: string, n: number): Record<string, number> {
  if (!StateLogic.piecesOf(s).hasActiveRoster) return { teamSize: n };
  const play = StateLogic.ActiveRosterLogic.activeSlots(s);
  // A team fitted down to who plays still has somebody to sit, as the catalogue has it (fitToLimits).
  if (control === "each") return { activeSlots: Math.min(play, Math.max(1, n - 1)), benchSlots: n - Math.min(play, Math.max(1, n - 1)) };
  return StateLogic.DraftLogic.isStarted(s) ? { activeSlots: n } : { activeSlots: n, benchSlots: Math.max(0, StateLogic.rosterSize(s) - n) };
}

/** What this sheet's sent already: what puts each of it back, and what was tapped. Nothing on its first. Somebody else's sheet, another game's, or one that's been undone since isn't this one's to
 *  go on with. */
async function earlier(client: PoolClient, leagueId: string, userId: string, batch: string): Promise<{ undos: ChangeUndo[]; taps: Tap[] }> {
  const { rows } = await client.query<{ league_id: string; user_id: string | null; undo: ChangeUndo; detail: { taps?: Tap[] } | null; undone_at: Date | null }>("SELECT league_id, user_id, undo, detail, undone_at FROM league_changes WHERE batch = $1", [batch]);
  if (rows.some((r) => r.league_id !== leagueId || r.user_id !== userId || r.undone_at)) throw new HttpError(409, "That’s been undone since");
  return { undos: rows.map((r) => r.undo), taps: rows[0]?.detail?.taps ?? [] };
}
/** One of them, taken back: what nobody has changed since, as an Undo would (league-changes.ts). */
async function takeBack(client: PoolClient, leagueId: string, seasonId: string, s: LeagueState, u: ChangeUndo): Promise<void> {
  if (u.type === "settingsSet") {
    const now = s.settings as unknown as Record<string, unknown>;
    settingsBack(s, { ...u, before: Object.fromEntries(Object.entries(u.before).filter(([k]) => same(now[k] ?? null, u.after[k]))) });
  } else if (u.type === "episodeLock") {
    const ep = s.episodes.find((e) => e.id === u.episodeId);
    if (ep) setLockFlags(ep, u.before);
  } else if (u.type === "questionList") await questionsBack(s, leagueId, seasonId, u);
}
interface Logged {
  userId: string;
  batch: string;
  /** Everything tapped on it so far, for its next send. */
  taps: Tap[];
  /** Which settings are different, and what that took from people with it (game-kept.ts); and the lock and the questions, if it changed them. */
  settings: { before: Record<string, unknown>; after: Record<string, unknown> } | null;
  kept: KeptUndo | undefined;
  lock: EpisodeLockUndo | null;
  asked: { before: string[]; after: string[]; whole: unknown[] } | null;
  say: (fields: Record<string, unknown>, was: Record<string, unknown>) => string;
  lockSays: (u: EpisodeLockUndo) => string;
}
/** The sheet's line in Recent changes, in this write's own transaction: what's different from before it was opened, in place of what it said last time, so it's one line and its Undo takes all of
 *  it back. False when it's all as it was: no line. */
async function logged(client: PoolClient, leagueId: string, s: LeagueState, { userId, batch, taps, settings: all, kept, lock, asked, say, lockSays }: Logged): Promise<boolean> {
  // (Its questions are a setting too where a game keeps them as one: said, and put back, once.)
  const twice = asked ? ["questions"] : [];
  const less = (v: Record<string, unknown>) => Object.fromEntries(Object.entries(v).filter(([k]) => !twice.includes(k)));
  const settings = all && Object.keys(less(all.after)).length ? { before: less(all.before), after: less(all.after) } : null;
  const undos: ChangeUndo[] = [...(settings ? [{ type: "settingsSet" as const, ...settings, ...(kept ? { kept } : {}) }] : []), ...(lock ? [lock] : []), ...(asked ? [{ type: "questionList" as const, ...asked }] : [])];
  const text = [settings && say(settings.after, settings.before), lock && lockSays(lock), asked && `Asks ${asked.after.length} ${asked.after.length === 1 ? "question" : "questions"}`].filter(Boolean).join(", ");
  await client.query("DELETE FROM league_changes WHERE batch = $1", [batch]);
  for (const undo of undos) await recordChange(client, leagueId, s, { userId, kind: "settings", tier: 1, text, batch, undo, detail: { taps, ...(undo.type === "settingsSet" ? { fields: Object.keys(undo.after) } : {}) } });
  return undos.length > 0;
}
