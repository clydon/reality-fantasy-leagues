import { personName } from "./person-name";
import { after } from "next/server";
import { noScreen, withoutHeld } from "@/lib/game/start-gallery/no-screen.js";
import Bots from "@/lib/game/bot-logic.js";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import type { SportsProvider } from "./sports/types";
import { addBot, botsPlay, MAX_BOTS, type BotLevel } from "@/lib/game/computer-players";
import * as Spec from "@/lib/game/game-spec/index.js";
import type { SpecContext } from "@/lib/game/game-spec/index.js";
import type { Pack } from "@/lib/game/game-words/index.js";
import { spanName } from "@/lib/game/spans";
import { gameFingerprint } from "@/lib/game/game-rules";
import { applyPoints } from "@/lib/game/scoring-sets";
import type { StartBoard } from "@/lib/game/start-board";
import { isUuid, type SessionUser } from "./auth-helpers";
import { recordChange } from "./change-log";
import { firstMoveOf, makeFirstMove } from "./first-move";
import { ownCouch } from "./couches";
import { HttpError, pool, withLeagueLock } from "./db";
import { deleteLeague } from "./end-game";
import { makeStages } from "./engine-lab";
import { followLeagueProgress } from "./follows";
import { fantasySeasonEnd, moveMoment, partOpens, regularEnd } from "./air-times";
import type { PlayWindow } from "@/lib/sports/window";
import { scopePool, scopeTeams, scorePool } from "./sports/scope";
import { everybodyPaired, noSideBets } from "@/lib/game/start-gallery/index.js";
import { asksToday, packFor } from "./game-words";
import { refused } from "./game-writes";
import { makeLeague, readSeason } from "./new-game";
import { untoldMoments } from "@/lib/game/formats/told.js";
import { seenThrough } from "./guard";
import { whoHears } from "./who-hears";
import { copyOf } from "./ours";
import { addOwnMoments, ownMomentsOf } from "./own-moments";
import { suggestedMoments, type SuggestedMoment } from "./suggested-moments";
import { leaguePhases, scheduleOf, settleIn } from "./phase-starts";
import { savedSets } from "./point-sets";
import { startBoard } from "./start-board";
import { queueSeasonBingo } from "./desk-research";
import { madeGames, type MadeGame } from "./made-games";
import { notifyGameStarted } from "./push-events";
import { inRequest, wrote } from "./request-once";
import { sportsGameNames } from "./sports/game-names";
import { namedAfter } from "@/lib/game/show-words";
import { seenTo } from "./sports/places";
import { seasonHeaders } from "./show-space";
import { applyPace, couchGamesOn, gameName, linkIn, locksByGame, paceAsked, startOptions, type StartOptions } from "./start-game";

// Start a game, the wizard (docs/PLAN-start-a-game-gpt.md U1; U0's settled board "B, settled"). The sheet rolls, checks and words
// every game on the phone (the engine's rollSpec, specProblems and describeSpec, bundled for the browser) from the page this reads:
// G1's context pack and the ctx our check reads (the couch's rules, its size, who's still in as the starter has seen it). Starting
// sends the spec the sheet built, and the server checks it again on that same page before it makes anything ("the server checking
// again on save": round 14's build note).
//
//   GET  /api/seasons/[id]/start?couch=&wizard=1   startOptions, plus `wizard`: the page, the season's last episode when it's
//                                                   known, and the asks of our bot left today
//   POST /api/seasons/[id]/start?couch=  { spec, name?, tell?, bots?, level?, late?, made?, own? }   Start from a spec (own: your
//                                        own moments, [{ label, counted, points }], onto the couch's copy: own-moments.ts;
//                                        first: the maker's first move, { people } or { answers }, made with the game: first-move.ts;
//                                        points: { set: "saved:<id>" }, points somebody saved with a name: the game's on them by it)
//   POST /api/seasons/[id]/start?couch=  { undo: leagueId }                                     the 10-second Undo
//
// Start it tells the couch (only those who watch the show or play it there: U1's note) after a 10-second hold: the push waits in
// the request's `after` and goes only if the game is still standing, so Undo inside the hold takes it back before anyone hears.
// A game in stages (the redraft, trivia too) is made as the engine lab makes one: its game, and a league for each stage.

/** How long Start it holds the couch's push for Undo. */
export const TELL_HOLD_MS = 10_000;
/** How long after starting it Undo still takes a game back (the hold, and room for a slow phone). */
const UNDO_MS = 60_000;

export interface WizardPage {
  /** rollSpec's page: the ctx our check reads, and the context pack. */
  page: { ctx: SpecContext; pack: Pack };
  /** The season's last episode, when the listing or the season says; null while nobody knows. */
  last: number | null;
  /** Asks of our bot left today (null: no cap, the desk). */
  asksLeft: number | null;
  /** Who Start it tells: those on the couch who watch the show or play it here. */
  tells: number;
  /** G5: the season's made-for games, for the rail. */
  made: MadeGame[];
  /** E5: the season's suggested moments, a tap adding one at once (suggested-moments.ts; added-moments.ts addSuggested). */
  suggested: SuggestedMoment[];
  /** Step 2.8's design round, on a sport's season: `team`, a team's season's team (it picks from that team's players: sports/scope.ts),
   *  else null (a league's slate, a matchup's own two teams); `filling` while its players are still being fetched (a season just added:
   *  nobody to count yet, so the sheet reads it again). Null on a show. */
  scope: { team: string | null; filling: boolean } | null;
  /** What the season and the couch give the block a game's made on, before there's a game (lib/game/start-board.ts). */
  board: StartBoard;
}

export type WizardOptions = StartOptions & {
  wizard: WizardPage | null;
  /** Play it again: the game it plays again, as its rules (its spec, its dates left out: the sheet sets them on this season). */
  againSpec: Record<string, unknown> | null;
};

/** A team's season's team (scopeTeams over the whole season), else null; never a failure (a show's season has no matchup row). */
const teamScopeOf = (seasonId: string) => scopeTeams(seasonId, null, null).catch(() => null);

/** What can start, and (for a season set up) the page Start a game checks and words games on. */
export async function wizardOptions(user: SessionUser, seasonId: string, couchId: string | null, now = new Date(), late = false, start: number | "here" | null = null, again: string | null = null): Promise<WizardOptions> {
  // `start`: an episode that's aired, to catch up from at your own pace (where you are, on a season still airing); "here": where you are.
  const opts = await startOptions(user, seasonId, couchId, again, now, late, start);
  // An aired season at your own pace takes the wizard too (the user, 2026-11-09): it starts where the season's starts say.
  if (opts.blocked) return { ...opts, wizard: null, againSpec: null };
  const [{ pack, ctx }, asks, tells, made, teams, suggested] = await Promise.all([packFor(user, seasonId, opts.couch.id, now, opts.ownPace ? opts.from : null).then((p) => justYou(opts, p)), asksToday(user), (opts.couch.id ? whoHears({ couchId: opts.couch.id, seasonId, by: user.id }).then((t) => t.named) : Promise.resolve([])), madeGames(seasonId), teamScopeOf(seasonId), suggestedMoments(seasonId)]);
  const scope = pack.kind === "sport" ? { team: teams && teams.length === 1 ? teams[0] : null, filling: !(Array.isArray(ctx.poolOf) && ctx.poolOf.length) } : null;
  const listed = Math.max(0, ...opts.starts.map((e) => e.number));
  const last = pack.episodes.total ?? (listed >= opts.from ? listed : null);
  const page = { ctx, pack };
  const board = await startBoard(user, seasonId, { opts, page, told: tells });
  return { ...opts, wizard: { page, last, asksLeft: asks.left, tells: tells.length, made, scope, suggested, board }, againSpec: opts.again ? await againSpecOf(opts.again.leagueId, opts.again.questions, await seenThrough(user.id, seasonId)) : null };
}

/** Somebody on no couch, starting a show's game: checked as a couch of one is, which is what it'll be on (couches.ts ownCouch). */
const justYou = <P extends { pack: Pack; ctx: SpecContext }>(opts: StartOptions, p: P): P => (opts.couch.id || opts.sport ? p : { ...p, pack: { ...p.pack, couch: { people: 1, games: [] } }, ctx: { ...p.ctx, couch: 1 } });

/** Play it again's game as its rules: the league's spec (StateLogic.gameOf), its span left for the sheet to set on this season. */
async function againSpecOf(leagueId: string, canAsk: string[] | null, seen: number): Promise<Record<string, unknown> | null> {
  const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1 AND deleted_at IS NULL", [leagueId]);
  const state = rows[0]?.state as LeagueState | undefined;
  if (!state) return null;
  let spec = structuredClone(StateLogic.gameOf(state)) as unknown as Record<string, unknown>;
  delete spec.span;
  // (A kind no new game can be made of any more opens on everything that can. One on a budget is a Salary cap: as many people, as much money.)
  if (noScreen(spec)?.id === "pricesMove") spec = withoutHeld(spec).spec;
  if (noScreen(spec)) return null;
  // What it gives a moment the show sprang in an episode they haven't seen isn't theirs to know of (told.js): the new game has it from the rules.
  const score = spec.score as { points?: Record<string, number>; only?: unknown } | undefined;
  for (const id of untoldMoments(state.settings.rulebook?.data, seen)) {
    if (score?.points) delete score.points[id];
    if (score && Array.isArray(score.only)) score.only = score.only.filter((x) => x !== id);
  }
  // A draft held to today's limits, as Play it again always did (start-game.ts againParts): starters, bench, a team's size.
  const get = spec.get as { by?: string; each?: number } | undefined;
  const count = spec.count as { start?: number } | undefined;
  if (get?.by === "draft" && typeof get.each === "number") {
    if (count && typeof count.start === "number") {
      const startN = Math.min(count.start, Spec.MAX_STARTERS);
      const bench = Math.min(Math.max(0, get.each - count.start), Spec.MAX_BENCH);
      spec.count = { ...count, start: startN };
      spec.get = { ...get, each: startN + bench };
    } else spec.get = { ...get, each: Math.min(get.each, Spec.MAX_TEAM) };
    // A window's swaps held to the team (the spec's check; step 2.5: a sport's "no limit" is the team's size).
    const each = (spec.get as { each: number }).each;
    const extras = spec.extras as { waivers?: { windows?: { swaps?: number } } } | undefined;
    const w = extras?.waivers;
    if (w?.windows && typeof w.windows.swaps === "number" && w.windows.swaps > each) spec.extras = { ...extras, waivers: { ...w, windows: { ...w.windows, swaps: each } } };
  }
  // Only the questions this season can still ask (startOptions' again.questions: a season-long one on a span, an id it hasn't got).
  if (canAsk && Array.isArray(spec.ask)) {
    const kept = (spec.ask as Record<string, unknown>[]).filter((q) => typeof q.id === "string" && canAsk.includes(q.id));
    if (kept.length) spec.ask = kept;
  }
  return Spec.newTies(spec);
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const phaseOf = (v: unknown): string | null => (isObj(v) && typeof v.phase === "string" ? v.phase : null);

export interface SpecStarted {
  leagueId: string;
  name: string;
  /** The episode it starts with; null while it waits for its phase. */
  from: number | null;
  to: number | null;
  linked: boolean;
  /** How many it can be said the push goes to after the hold (0: Tell the couch was off, or nobody else watches), and who (lib/who-hears.ts). */
  told: number;
  tells?: string[];
  /** How long the push is held for Undo. */
  holdMs: number;
  /** BACKLOG 344: nothing was started: the couch has this game already (`leagueId`), opened instead; `another: true` starts a second. */
  already?: true;
  /** The couch of their own it's on, for somebody who was on none as they started it. */
  couchId?: string;
}

/** BACKLOG 344: the couch's game here (not archived) with the same rules over the same span as `spec`, or null. */
async function sameGameOn(here: { leagueId: string; name: string; archived?: boolean }[], spec: Record<string, unknown>): Promise<{ leagueId: string; name: string } | null> {
  const open = here.filter((g) => !g.archived);
  if (!open.length) return null;
  // As a league keeps it (setGame writes it through withSpec; gameOf reads it back with its defaults filled).
  const full = Spec.fullSpec(spec as never);
  const kept = Spec.withSpec({}, full);
  const want = gameFingerprint(kept ? Spec.gameOf(kept) : full);
  const { rows } = await pool.query("SELECT id, state->'settings' AS settings FROM leagues WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL", [open.map((g) => g.leagueId)]);
  const hit = rows.find((r) => r.settings && gameFingerprint(Spec.gameOf(r.settings)) === want);
  return hit ? { leagueId: hit.id as string, name: open.find((g) => g.leagueId === hit.id)!.name } : null;
}

/**
 * Start from a spec (POST { spec, name, tell, bots, level, late, made }): the wizard's game, checked again on the season's page as
 * the starter sees it, made on the couch with them its Commissioner, linked to the couch's other games here, the couch told after
 * the hold. `made` says how the sheet got it (a rail game, Surprise me's seed, a typed ask's id), kept in Recent changes' detail.
 */
export function startFromSpec(
  user: SessionUser,
  seasonId: string,
  couchId: string | null,
  body: StartBody,
  now = new Date(),
  o: { origin?: string; bot?: string; providers?: SportsProvider[]; /** A sport's, whose starter came for the game itself (types.ts Player). */ came?: boolean } = {}
): Promise<SpecStarted> {
  // Its reads of the season shared, up to the game being made (request-once.ts `wrote`).
  return inRequest(() => startOn(user, seasonId, couchId, body, now, o));
}

type StartBody = { spec?: unknown; name?: unknown; typed?: unknown; tell?: unknown; bots?: unknown; level?: unknown; late?: unknown; made?: unknown; pace?: unknown; timing?: unknown; at?: unknown; another?: unknown; own?: unknown; first?: unknown; points?: unknown };

async function startOn(user: SessionUser, seasonId: string, couchId: string | null, body: StartBody, now: Date, o: { origin?: string; bot?: string; providers?: SportsProvider[]; came?: boolean }): Promise<SpecStarted> {
  if (!isObj(body.spec)) throw new HttpError(400, "spec: the game to start");
  const late = body.late === true;
  const first = firstMoveOf(body.first);
  // What the game will take from its season, read while the start is checked (new-game.ts readSeason).
  const reading = isUuid(seasonId) ? readSeason(seasonId) : null;
  // A start on an episode that's aired is a catch-up at your own pace (startOptions' `start`); any other start is checked below.
  const asked = isObj(body.spec) && isObj(body.spec.span) && typeof body.spec.span.from === "number" ? body.spec.span.from : null;
  const opts = await startOptions(user, seasonId, couchId, null, now, late, asked);
  if (opts.blocked) throw new HttpError(409, opts.blocked);
  if (late && !opts.late) throw new HttpError(409, `Nothing's on now to include: it starts with ${opts.part.singular} ${opts.from}`);
  // On no couch, a show's goes on one of their own, found or made once the start's been checked (below): asked for, never explained.
  let couch = opts.couch.id;
  const { ctx } = justYou(opts, await packFor(user, seasonId, couch, now, opts.ownPace ? opts.from : null));
  const spec = structuredClone(body.spec) as Record<string, unknown>;
  // Side bets went (BACKLOG 607; the user, 2026-12-20): no game starts with them, typed, made again or from the gallery, whatever its
  // preset carries (an Outlast's and a Weekly Lineup's did), in the game and each of its stages.
  noSideBets(spec);
  everybodyPaired(spec);
  Spec.newTies(spec);
  // B0 (E8): your own moments, each onto the couch's copy worth 0 and its points here, for our AI to look for (own-moments.ts), once the game is made.
  const own = ownMomentsOf(body.own, spec, couch ?? (opts.sport ? null : "theirs"));
  // BACKLOG 345: a game whose picks lock game by game (a slate's Pick'em) keeps each game's own lock when it includes the week on
  // now: its games still to come are open, the ones begun locked (they score nothing). Any other game includes a week only while
  // it's on now (ON_AIR_MS), opened past its start, as ever.
  const byGame = locksByGame(spec);
  if (late && !opts.onAir && !byGame) throw new HttpError(409, `${opts.part.singular.replace(/^./, (c) => c.toUpperCase())} ${opts.from} is under way and this game's picks close at its first game: it starts with ${opts.part.singular} ${opts.nextEpisode}`);
  // A game in stages (A12): its game and a league for each stage (engine-lab.ts makeStages, as the lab makes them), on this season.
  const staged = Array.isArray(spec.stages);
  if (staged && opts.ownPace) throw new HttpError(409, "A game in stages can't be played at your own pace yet");
  if (staged && !couch && opts.sport) throw new HttpError(409, "A game in stages is played on a couch");

  // Where it starts: the next to air (or the one on now, with `late`), a later listed one, or a phase still to come; where it ends:
  // the season's end, a later episode, or a phase.
  // No span (a described game that runs all season): from the start the options give (the next to air, or where you are at your
  // own pace) to the season's end.
  // A game in stages starts where its first stage does: that's the start checked below (the review, B1), and the one on now isn't
  // offered to it yet (makeStages' stage leagues don't carry Include it's open window).
  const stage0 = staged && isObj((spec.stages as unknown[])[0]) && isObj(((spec.stages as Record<string, unknown>[])[0]).game) ? (((spec.stages as Record<string, unknown>[])[0]).game as Record<string, unknown>) : null;
  if (staged && !stage0) throw new HttpError(400, "A game in stages needs its first stage");
  if (staged && late) throw new HttpError(409, "A game in stages can't include the one on now yet: it starts with the next one");
  if (stage0 && !isObj(stage0.span)) stage0.span = { from: opts.from };
  if (stage0 && isObj(stage0.span) && stage0.span.from === undefined) (stage0.span as Record<string, unknown>).from = opts.from;
  if (!staged && !isObj(spec.span)) spec.span = { from: opts.from, to: null };
  const span = (stage0 ? stage0.span : spec.span) as Record<string, unknown>;
  const fromPhase = phaseOf(span.from);
  if (fromPhase) {
    if (late) throw new HttpError(400, "Include the one on now, or start with a phase: not both");
    if (!opts.phases.some((p) => p.id === fromPhase)) throw new HttpError(400, "Pick a phase of the season still to come");
  } else if (typeof span.from !== "number" || !(span.from === opts.from || (!late && opts.starts.some((e) => e.number === span.from)))) {
    throw new HttpError(400, `Pick a start the listing has, from ${opts.part.singular} ${opts.from} on`);
  }
  if (typeof span.to === "number" && typeof span.from === "number" && span.to < span.from) throw new HttpError(400, "It ends before it starts");
  // BACKLOG 226: a game scored by players' stats on the NFL's regular season, to the season's end, runs to the fantasy season's end
  // (Week 17, before Week 18's rested starters); a later week picked is kept.
  // Step 2.7 (docs/PLAN-sports-ready.md; the user, 2026-11-20): on a season that goes on into its playoffs (a full slate, a team's
  // season), a game to the season's end plays its regular season (a stats game's to the fantasy season's end), unless the maker asked
  // for the final (`timing: "final"`: no end, so it runs on through the playoffs and ends with them). Started in the playoffs, it
  // runs on through them either way.
  const final = body.timing === "final";
  if (!staged && span.to == null && typeof span.from === "number" && !final) {
    const stats = isObj(spec.score) && spec.score.by === "stats";
    const reg = await regularEnd(pool, seasonId);
    const end = reg ? (stats ? reg.fantasy : reg.through) : stats ? await fantasySeasonEnd(pool, seasonId) : null;
    if (end !== null && end >= span.from) span.to = end;
  }
  // A part of a game (docs/PLAN-make-a-game.md step 1), on the game on now (`late`) or one to come: never one already begun at the
  // maker's moment (step 1b: behind live, their clock's, on their word as own pace is; live, now).
  if (!staged && isObj(spec.part) && typeof span.from === "number") {
    const opens = (await partOpens(pool, seasonId, spec.part as unknown as PlayWindow)).get(span.from);
    if (opens != null && (opens <= moveMoment(body.at, now.getTime()) || opens <= (await seenTo(user.id, { seasonId, episode: span.from })))) throw new HttpError(409, "That part of the game has begun: picks closed when it did");
  }
  // How it runs (docs/PLAN-own-pace-games.md, "Pace is the game's setting"): the sheet's choice, checked against this start.
  // A ballot locks when the show really starts, whatever pace was asked: at your own pace it would stay open while the winners are
  // read out (docs/PLAN-award-shows.md, piece C).
  const asks = Array.isArray(spec.ask) ? spec.ask : [];
  const ballot = asks.some((q: unknown) => isObj(q) && q.awards === true);
  const pace = paceAsked(ballot && body.pace === "own" && !opts.ownPace ? "live" : body.pace, opts, !!fromPhase);
  // Whose players it picks from (the user, 2026-11-21: sports/scope.ts): on one team's season, that team's; one game of it, the two
  // teams'. Before our check, so it counts the smaller pool.
  if (!staged && typeof span.from === "number") await scopePool(spec, seasonId);
  // Round e3x: a sport's draft scored by its stats picks only from the positions that can score at its table (no linebacker in a
  // fantasy-points draft: the walk's list led with one, and a computer player drafting one scored 0 all game).
  if (!staged && opts.sport) scorePool(spec, opts.sport.league);

  // A window's swaps held to the team (the spec's check; step 2.5: a sport's "no limit" is the team's size, so a smaller team made
  // from its game, as a typed game or a check's may be, keeps its waivers).
  const team = isObj(spec.get) && spec.get.by === "draft" && typeof spec.get.each === "number" ? spec.get.each : null;
  const wv = isObj(spec.extras) && isObj(spec.extras.waivers) ? (spec.extras.waivers as { windows?: { swaps?: number } }) : null;
  if (team !== null && wv?.windows && typeof wv.windows.swaps === "number" && wv.windows.swaps > team) spec.extras = { ...(spec.extras as object), waivers: { ...wv, windows: { ...wv.windows, swaps: team } } };
  const bots = typeof body.bots === "number" && Number.isInteger(body.bots) ? body.bots : 0;
  if (bots < 0 || bots > MAX_BOTS) throw new HttpError(400, `Up to ${MAX_BOTS} bots`);
  // Computer players are players (round e2r; the gallery's check counts them: start-gallery check's pg.bots): a couch of one with five
  // of them is six for head to head's playoffs (BACKLOG 469 g: "The playoffs take the top 2, and there are 1 of you" refused it).
  const counted = bots && typeof ctx.couch === "number" ? { ...ctx, couch: ctx.couch + bots } : ctx;
  const problems = Spec.specProblems(spec, counted);
  if (problems.length) throw new HttpError(409, problems[0].problem);
  const waits = Spec.specWaitsFor(spec as never);
  if (waits.length) throw new HttpError(409, waits[0].problem);
  const type = Spec.typeOf(spec as never);
  if (!type) throw new HttpError(409, "No game plays this way yet");

  const level: BotLevel = body.level === "easy" || body.level === "sharp" ? body.level : "normal";
  const describe = Spec.describeSpec(spec as never, ctx);
  // C4: your own game (a sport's, on no couch) has no couch's games beside it and tells nobody.
  const here = couch ? await couchGamesOn(user, couch, seasonId) : [];
  // BACKLOG 344: the same game again on the couch (this season, the same rules over the same span: a tap, a reload and a tap) opens
  // the one it has, unless `another` asks for a second. A call (Make a game's, made at a moment of the game) is never the same twice.
  const call = isObj(body.made) && isObj(body.made.make) && body.made.make.kind === "call";
  // Beside it, what the game is named by and the rules it plays by, should it be made.
  const one = Spec.spanStart(spec.span as never);
  const only = typeof one === "number" && Spec.spanEnd(spec.span as never) === one;
  const about = Promise.all([
    // A team's game by what it is ("Week 11 at Bengals": sports/game-names.ts), never "Game 10" (the user, 2026-11-23).
    // A league's slate by its own episode's name ("Week 13", "Sun, Dec 7", "Round 12": slate.ts episodeLabel), never the sport's word
    // and number ("Pick'em · Game 13": the user, 2026-12-03).
    only ? sportsGameNames([seasonId], o.providers).then(async (names) => namedAfter(names.get(seasonId)?.[one as number]) ?? (await slateEpisodeName(seasonId, one as number))) : Promise.resolve(null),
    copyOf(here.map((g) => g.leagueId)),
  ]);
  about.catch(() => {}); // awaited below
  if (couch && body.another !== true && !staged && !call) {
    const same = await sameGameOn(here, spec);
    if (same) return { leagueId: same.leagueId, name: same.name, from: Spec.spanStart(spec.span as never) ?? null, to: Spec.spanEnd(spec.span as never) ?? null, linked: false, told: 0, holdMs: 0, already: true };
  }
  const want = typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 60) : describe.short.title || "A game";
  const [label, copy] = await about;
  const read = await reading;
  if (!read?.row) throw new HttpError(404, "Season not found");
  const setId = isObj(body.points) && typeof body.points.set === "string" && !staged ? (/^saved:(.+)$/.exec(body.points.set)?.[1] ?? null) : null;
  const named = setId ? ((await savedSets({ showId: (await seasonHeaders([seasonId])).get(seasonId)?.show.id ?? null, couchId: couch }, user.id)).find((x) => x.id === setId) ?? null) : null;
  if (setId && !named) throw new HttpError(409, "Those points have gone since: pick another set");
  // A one-episode game says its episode (start-game.ts gameName: Round 3's archive reads a game's kind from its name).
  // (`typed`: the person typed the name, sent as typed: true. The sheet sends its base's name on every start and has no field to type
  // one yet, so a sent name alone isn't typed: the branch review, 2026-11-19.)
  const name = gameName(want, here, only ? { episode: one as number, word: opts.part.singular.replace(/^./, (c) => c.toUpperCase()), label } : null, body.typed === true && typeof body.name === "string" && !!body.name.trim(), { userId: user.id, name: personName(user) });
  const starter = personName(user);
  const row = read.row;
  // A game in stages ends where its last stage does (span is its first stage's: where it starts). The branch review, 2026-11-19.
  const stagesList = staged ? (spec.stages as Record<string, unknown>[]) : [];
  const lastSpan = staged && isObj(stagesList[stagesList.length - 1]?.game) ? ((stagesList[stagesList.length - 1].game as Record<string, unknown>).span as Record<string, unknown> | undefined) : null;
  const toOf = staged ? lastSpan?.to : span.to;
  const to = typeof toOf === "number" ? toOf : null;
  const spanWords = typeof span.from === "number" && to !== null ? spanName(span.from, to, opts.part) : null;
  const P = opts.part.singular.replace(/^./, (c) => c.toUpperCase());
  const when = fromPhase ? ` from when ${opts.phases.find((p) => p.id === fromPhase)?.name ?? fromPhase} starts` : spanWords ? ` for ${spanWords}` : ` from ${P} ${span.from}`;
  const made = isObj(body.made) ? body.made : null;

  const alone = !couch && !opts.sport;
  if (alone) couch = await ownCouch(user);

  let seat = "";
  let leagueMade: string | null = null;
  let placeWas: PlaceWas | null = null;
  let settled: number | null = null;
  const leagueId = await makeLeague(row, {
    name,
    createdBy: user.id,
    // A game of questions (or one of the newer kinds with nothing held) starts from Survival Pool's type, as the lab's do; a game in
    // stages too (its stages are leagues of their own).
    type: type === "questions" || type === "stages" ? "pickem" : type,
    couchId: couch,
    solo: couch ? null : "own",
    rulebookId: copy?.id ?? null,
    read,
    before: (s) => {
      const p = StateLogic.addPlayer(s, starter);
      if (o.came) p.came = true;
      seat = p.id;
      for (let i = 0; i < bots; i++) addBot(s, level);
    },
    after: async (s, client, id) => {
      leagueMade = id;
      // At your own pace, their mark is the episode before the start (the one they reveal first is the start itself): start-game.ts's.
      await client.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'commissioner', $4)", [
        id,
        user.id,
        seat,
        opts.ownPace ? opts.from - 1 : null,
      ]);
      // Playing it follows it (a sport's season is added unfollowed by Start a game: sports/find.ts addGames, follow: false).
      await client.query("INSERT INTO show_follows (user_id, season_id) VALUES ($1, $2) ON CONFLICT (user_id, season_id) DO NOTHING", [user.id, seasonId]);
      refused(StateLogic.setGame(s, spec as never, { ctx }), 409);
      // Points somebody saved with a name: the numbers as they're kept, and the game's on them by that name (point-sets.ts).
      const set = named && applyPoints(s, { set: `saved:${named.id}`, points: {} }, named);
      if (set) throw new HttpError(409, set);
      // The setup card's sentence, kept for the game page's title card (B1): what its maker read at Start.
      if (made && typeof made.about === "string" && made.about.trim() && made.unchanged === true) {
        const st = s.settings as unknown as { about?: string; aboutOf?: string };
        st.about = made.about.trim().slice(0, 200);
        // The rules it describes: if they change later (Backstage, the maker's Scoring page), the engine's own sentence takes over.
        st.aboutOf = gameFingerprint(StateLogic.gameOf(s));
      }
      // Make a game (docs/PLAN-make-a-game.md step 4): what was chosen, for the couch's Again.
      if (made && isObj(made.make)) (s.settings as unknown as { make?: unknown }).make = made.make;
      if (bots && !botsPlay(s)) throw new HttpError(409, "Bots don't play this game");
      if (StateLogic.readsPhases(s) || StateLogic.startPhase(s) || StateLogic.endPhase(s)) {
        settleIn(s, await leaguePhases(client, id, seasonId), await scheduleOf(seasonId, now), now);
        settled = StateLogic.startEpisode(s);
      }
      // A part of the game locks when the part begins (air-times.ts stampPartLocks), never left open past its start.
      if (late && !isObj(spec.part)) {
        // Include it: the episode on now stays open past its start, until its results are in (state-logic.js closedForPlay).
        StateLogic.ensureEpisodeNumber(s, opts.from, false);
        const ep = s.episodes.find((e) => e.number === opts.from);
        if (ep && StateLogic.episodeHasResults(ep)) throw new HttpError(409, `${P} ${opts.from}'s results are in already: start from the next one`);
        if (ep && !byGame) ep.openPastAir = true;
      }
      // At your own pace: every seat, the computer players too, catches up from the start, one episode at a time (GhostLogic);
      // its computer players pick their teams now, from who was in before the start (start-game.ts's).
      if (opts.ownPace) {
        StateLogic.GhostLogic.paceAll(s, typeof span.from === "number" ? span.from : opts.from);
        // Your spoiler mark follows the game: no further on than the episode before its start, and it stops moving by itself (the
        // user, 2026-11-09: a game from Episode 4 had the show's page showing Episode 14).
        const before = await client.query("SELECT seen_through, keep_up, seen_at FROM show_follows WHERE user_id = $1 AND season_id = $2 FOR UPDATE", [user.id, seasonId]);
        const to = (typeof span.from === "number" ? span.from : opts.from) - 1;
        if (before.rows[0] && (before.rows[0].seen_through > to || before.rows[0].keep_up !== "off")) placeWas = { seen: before.rows[0].seen_through, keepUp: before.rows[0].keep_up, seenAt: before.rows[0].seen_at ? new Date(before.rows[0].seen_at).toISOString() : null, to };
        await client.query(
          `INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)
           ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = LEAST(COALESCE(show_follows.seen_through, $3), $3), keep_up = 'off', updated_at = now()`,
          [user.id, seasonId, to]
        );
        Bots.paceTeams(s);
      }
      // From an episode still to air: at your own pace (made and drafted as a live game, waiting for people from its first results
      // on), or strict.
      applyPace(s, opts, pace);
      await recordChange(client, id, s, {
        userId: user.id,
        kind: "game.start",
        tier: 1,
        text: `${starter} started ${name}${when}${pace === "own" ? ", at their own pace" : ""}${bots ? ` with ${bots} ${bots === 1 ? "bot" : "bots"}` : ""}`,
        detail: { spec: true, from: fromPhase ? settled : span.from, ...(fromPhase ? { phase: fromPhase } : {}), to, bots, ...(made ? { made } : {}), ...(placeWas ? { placeWas } : {}) },
      });
    },
  }).catch(async (e) => {
    // A refused setup leaves its half-made league behind: take it away.
    if (leagueMade) {
      await pool.query("DELETE FROM leagues WHERE id = $1 AND created_by = $2", [leagueMade, user.id]);
      await placeBack(user.id, seasonId, placeWas);
    }
    throw e;
  });
  wrote("game");
  if (!leagueId) throw new HttpError(500, "Couldn't make the game, try again");
  if (staged) {
    await makeStages(user, leagueId, name, spec, { ...row, label: opts.label }, couch!, copy?.id ?? null, ctx, new Map(), false).catch(async (e) => {
      await pool.query("DELETE FROM leagues WHERE id = $1 AND created_by = $2", [leagueId, user.id]);
      await placeBack(user.id, seasonId, placeWas);
      throw e;
    });
  }
  if (own) {
    await addOwnMoments(user, seasonId, couch!, leagueId, own, typeof span.from === "number" ? span.from : opts.from, o.bot).catch(async (e) => {
      await pool.query("DELETE FROM leagues WHERE id = $1 AND created_by = $2", [leagueId, user.id]);
      await placeBack(user.id, seasonId, placeWas);
      throw e;
    });
  }
  // The maker's first move, made with the game (first-move.ts): refused, the game goes too, so none is left without the move that made it.
  if (first) {
    await makeFirstMove(user, seasonId, leagueId, seat, first).catch(async (e) => {
      await pool.query("DELETE FROM leagues WHERE id = $1 AND created_by = $2", [leagueId, user.id]);
      await placeBack(user.id, seasonId, placeWas);
      throw e;
    });
  }
  // Computer players answering questions (E1b): a write through the league's lock runs them, so their answers to the first open
  // questions are in from the start (bots.ts answerForBots).
  // A failure here doesn't undo a game that's made: their answers then come with the next write to it.
  if (bots) await withLeagueLock(leagueId, () => undefined).catch((e) => console.error(`[start-spec] bots' first answers for ${leagueId}:`, e));
  const [linked] = await Promise.all([
    linkIn(leagueId, here, user.id).catch((e) => {
      console.error(`[start-spec] couldn't link ${leagueId}:`, e);
      return false;
    }),
    followLeagueProgress(user.id, leagueId),
  ]);
  // At your own pace, bingo needs a bank the season may not have: asked of our bot, not waited on (start-game.ts's).
  if (opts.ownPace && o.origin) after(() => queueSeasonBingo(user.id, seasonId, o.origin!, now, o.bot));

  const told = body.tell === false || !couch ? { userIds: [], named: [] } : await whoHears({ couchId: couch, seasonId, by: user.id });
  notifyGameStarted({
    userIds: told.userIds,
    seasonId,
    leagueId,
    starter,
    gameName: name,
    label: opts.label,
    episode: fromPhase ? settled : (span.from as number),
    from: fromPhase ? `when ${opts.phases.find((p) => p.id === fromPhase)?.name ?? "it"} starts` : `${P} ${span.from}`,
    span: spanWords,
    hold: { ms: TELL_HOLD_MS, still: async () => (await pool.query("SELECT 1 FROM leagues WHERE id = $1 AND deleted_at IS NULL", [leagueId])).rows.length > 0 },
  });
  return { leagueId, name, from: fromPhase ? settled : (span.from as number), to, linked, told: told.named.length, tells: told.named.map((p) => p.name), holdMs: TELL_HOLD_MS, ...(alone && couch ? { couchId: couch } : {}) };
}

/** Where someone was on a season before a game at their own pace took their place back to its start (`to`), kept with the start. */
interface PlaceWas {
  seen: number;
  keepUp: string;
  seenAt: string | null;
  to: number;
}

/** That place given back: the game was taken back, or never came to be. Not if it's moved since: that's theirs. */
async function placeBack(userId: string, seasonId: string, was: PlaceWas | null) {
  if (!was) return;
  const { rowCount } = await pool.query("UPDATE show_follows SET seen_through = $3, keep_up = $4, updated_at = now() WHERE user_id = $1 AND season_id = $2 AND seen_through = $5", [userId, seasonId, was.seen, was.keepUp, was.to]);
  // By itself (0497's trigger says a mark that moves on is an episode just watched, and nobody has watched anything).
  if (rowCount) await pool.query("UPDATE show_follows SET seen_at = $3 WHERE user_id = $1 AND season_id = $2", [userId, seasonId, was.seenAt]);
}

/**
 * Undo (POST { undo: leagueId }): a game you started a moment ago, taken back before anyone joined. It goes the way a deleted game
 * goes (restorable from Recent changes for 30 days), its line saying it was taken back; the held push then never goes.
 */
export async function undoStart(user: SessionUser, seasonId: string, leagueId: unknown, now = new Date()): Promise<{ undone: true }> {
  if (typeof leagueId !== "string" || !isUuid(leagueId)) throw new HttpError(400, "Which game?");
  const { rows } = await pool.query(
    `SELECT l.name, l.couch_id, l.created_at, (SELECT count(*)::int FROM league_memberships m WHERE m.league_id = l.id AND m.user_id <> $2) AS others
       FROM leagues l WHERE l.id = $1 AND l.created_by = $2 AND l.deleted_at IS NULL`,
    [leagueId, user.id]
  );
  const r = rows[0];
  if (!r) throw new HttpError(404, "That game isn't yours to take back");
  if (now.getTime() - new Date(r.created_at).getTime() > UNDO_MS) throw new HttpError(409, "Too late to undo: delete it in its settings instead");
  if (r.others > 0) throw new HttpError(409, "Someone's joined it already: delete it in its settings instead");
  const starter = personName(user);
  const { rows: how } = await pool.query("SELECT detail->'placeWas' AS was FROM league_changes WHERE league_id = $1 AND kind = 'game.start' ORDER BY id LIMIT 1", [leagueId]);
  await deleteLeague(user, { leagueId, gameName: r.name as string, couchId: (r.couch_id as string | null) ?? null, seasonId, text: `${starter} took back ${r.name} just after starting it` });
  await placeBack(user.id, seasonId, (how[0]?.was as PlaceWas | null) ?? null);
  return { undone: true };
}

/** A league's slate's episode by its own name ("Week 13"), or null for any other season. */
async function slateEpisodeName(seasonId: string, n: number): Promise<string | null> {
  // Lane 6 part 24: an event's too (a tennis or golf tour's: "Bracket · US Open", never "Game 1"), its one linked event with no teams.
  const { rows } = await pool.query(
    `SELECT e.title FROM season_episodes e WHERE e.season_id = $1 AND e.number = $2
        AND (EXISTS (SELECT 1 FROM sports_slates s WHERE s.season_id = $1)
          OR (SELECT count(*) FROM season_events v WHERE v.season_id = $1 AND v.episode = $2 AND v.teams IS NULL) = 1)`,
    [seasonId, n]
  );
  const t = typeof rows[0]?.title === "string" ? (rows[0].title as string).trim() : "";
  return t || null;
}
