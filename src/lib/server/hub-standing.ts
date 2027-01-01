import StateLogic from "@/lib/game/state-logic.js";
import * as Seq from "@/lib/game/sequence/index.js";
import type { AnswerLines, AnswerWalk } from "@/lib/game/state-logic.js";
import { pointsPerLine } from "@/lib/game/bingo";
import { stateMoves } from "@/lib/game/couch-moves";
import type { GameStanding, StandingRow } from "@/lib/game/couch-standings";
import { compileGame } from "@/lib/game/game-page/compile";
import { tableOf } from "@/lib/game/game-view";
import { finaleTimesOf, leadOf, matchOf } from "@/lib/game/modules";
import { asksWords, isBank } from "@/lib/game/first-night";
import { inShowWords, isOneNight, showWords } from "@/lib/game/show-words";
import { spanName } from "@/lib/game/spans";
import { openSeats } from "@/lib/game/still-to-watch";
import type { CutStand } from "@/lib/game/cut-stand";
import type { LeagueState } from "@/lib/game/types";
import { copyState } from "@/lib/game/copy-state.js";
import { answerStanding, asItStands, draftLines, keepsAnswers, storedAnswers } from "./answer-points";
import { bingoLines } from "./bingo";
import { callRights, endedThrough } from "./calls";
import { EVERYTHING } from "./guard";
import { stampedLeague } from "./league-read";
import { latestAired, type SeasonSchedule } from "./schedule";
import { finalsPrint, partOf as onPart } from "./sports/score";
import type { Game, SeasonHeader } from "./show-space";
import { seasonTail } from "@/lib/game/season-name.js";

// The hub's standing of one game (couch-hub.ts; docs/PLAN-settle-once.md step 3, the hub's standings): what its table says to one
// seat at one season mark, and the moves its state keeps for Couch points. Made here for both of the hub's reads, today's from the
// game's state and the cards' (cards.ts homeList, kept in a card's `hub`), so neither can drift alone (as BACKLOG 506 shares Home's).

/** What a game's table says, for one viewer at their mark: who placed where, the streaks, predictions called. `calls`: Weekly
 *  Calls' or Weekly Bingo's (step 12), each player's right calls or lines, the episode they're through and whether the season's
 *  over (neither is in the state). `usersOf`: every account on a seat; a team two people share (step A10 part 4b) is a row for
 *  each of them, each credited with its place, and one team in the field (couch-standings.ts fieldOf: the rows' `seat`). `lines`:
 *  a draft's own questions' (step C2 part 4c: answer-points.ts draftLines, on the same copy), which its table adds. */
function standingOf(
  state: LeagueState,
  playerId: string | null,
  mark: number | null,
  userOf: (p: string) => string | null,
  calls?: { right: (p: string) => number; through: number; ended: boolean; walk?: AnswerWalk | null },
  usersOf: (p: string) => string[] = () => [],
  lines: AnswerLines | null = null
): { rows: StandingRow[]; through: number; ended: boolean; coop: GameStanding["coop"]; matchups: boolean; teams: boolean; pool: boolean; match: GameStanding["match"]; cut: CutStand | null; open: GameStanding["open"] } {
  // Step A11 part 2b: a game of questions' walk on your copy (answer-points.ts answerStanding): who's out, ranked as it ranks.
  const seenView = StateLogic.GhostLogic.viewFor(state, playerId, mark);
  const view = calls?.walk ? StateLogic.AnswerLogic.withWalk(seenView, calls.walk) : lines ? StateLogic.AnswerLogic.withLines(seenView, lines) : seenView;
  const pool = StateLogic.piecesOf(view).hasWeeklyPicks;
  const called = new Map<string, number>();
  // Side bets called right, where they count (beside a draft: a pool's or Weekly Calls' never scored).
  if (StateLogic.betsOn(view)) for (const ep of view.episodes) for (const b of ep.bets || []) for (const p of b.predictions || []) if (p.correct === true) called.set(p.playerId, (called.get(p.playerId) ?? 0) + 1);
  // Step A11 part 5: teams of players: each member's place is their team's (every one of them shares it), and a team is one in the
  // field (couch-standings.ts fieldOf: the rows' `side`); someone on no team after every team, in the table's order.
  const table = tableOf(view, playerId ?? "", userOf, calls?.right);
  // A game won by episodes won: each seat's count (its glance's number; the table's total is its points).
  const weeksWon = StateLogic.gameOf(view).rank.by === "weeks" ? new Map(StateLogic.computeScores(view).map((r) => [r.playerId, r.weeks?.won ?? 0])) : null;
  const teamsGame = StateLogic.TeamLogic.on(view);
  const teamPlaces = teamsGame ? Math.max(0, ...table.map((r) => r.side?.place ?? 0)) : 0;
  let lone = 0;
  const rows = table.map((r) => ({ r, place: r.side ? r.side.place : teamsGame ? teamPlaces + ++lone : r.place })).map(({ r, place }) => ({
    userId: r.userId,
    name: r.name,
    place,
    rank: r.side ? r.side.rank : teamsGame ? String(place) : r.rank,
    total: r.total,
    ...(pool ? { best: r.total, streak: r.week ?? 0 } : {}),
    called: called.get(r.playerId) ?? 0,
    seat: r.playerId,
    ...(r.side ? { side: r.side.id, sidePoints: r.side.points } : {}),
    ...(weeksWon ? { weeks: weeksWon.get(r.playerId) ?? 0 } : {}),
    // A game's words at a glance (the Games sheet's row: modules.ts leadWords).
    ...(r.outAt != null || r.lives === 0 ? { out: true } : {}),
    ...(r.lives !== undefined ? { lives: r.lives ?? null } : {}),
    ...(r.record ? { record: { wins: r.record.wins, losses: r.record.losses, ties: r.record.ties } } : {}),
    ...(r.split && !r.side ? { split: r.split } : {}),
    ...(r.alone !== undefined ? { alone: r.alone } : {}),
    ...(r.bot ? { bot: true as const } : {}),
    ...(r.left ? { left: true as const } : {}),
  })).flatMap((row) => {
    const on = usersOf(row.seat);
    return on.length > 1 ? on.map((u) => ({ ...row, userId: u })) : [row];
  });
  // A game over a span stands at its last episode (StateLogic.spanView), and is over once that's in (gameOver); step A11 part 4, or
  // where it ended early (a final played, a race won, one left: lastEpisode).
  const end = StateLogic.lastEpisode(view);
  const seen = StateLogic.SpoilerLogic.latestWithResults(view);
  // Step A11 part 3: a co-op game's result and lives, as far as you've seen (its walk on your copy).
  const coop = calls?.walk?.coop ? { result: calls.walk.coop.result, lives: calls.walk.coop.lives, of: calls.walk.coop.of } : null;
  // Step A11 part 4: a head-to-head game ranks by its playoffs and record (its table's order), so no margin in points.
  const matchups = StateLogic.MatchupLogic.on(view);
  // Step A11 part 5: teams of players rank by their teams (its points, or its record), so no margin in anyone's own points.
  const teams = StateLogic.TeamLogic.on(view);
  // Lane 2: head to head as the seat stands on its copy (who's next or a bye, the playoffs' round, the last game), for its words.
  const match = matchups && playerId ? matchOf(StateLogic.MatchupLogic.view(view, playerId), playerId, (id) => table.find((r) => r.playerId === id)?.name ?? null) : null;
  const through = calls ? calls.through : end === null ? seen : Math.min(seen, end);
  const ended = calls ? calls.ended : StateLogic.gameOver(view);
  // Over for you: whose watching could still move it (one rule for every view: still-to-watch.ts).
  const open = ended ? [...openSeats(state, view, through)].map(([id, s]) => [id, { to: s.episodes[s.episodes.length - 1], ...(s.at !== null ? { at: s.at } : {}) }] as const) : [];
  // A cut to come (a guillotine): what it goes by, seat by seat, as far as you've seen (cut-stand.ts).
  const cut = ended ? null : StateLogic.KnockoutLogic.standing(view);
  return { rows, through, ended, coop, matchups, teams, pool, match, cut, open: open.length ? Object.fromEntries(open) : undefined };
}

/** A Weekly Calls game's right calls, or a Weekly Bingo game's lines (at its points per line), through `through`, by player (on its
 *  couch); over once the season's last episode is within it. */
async function callsThrough(state: LeagueState, on: { seasonId: string; couchId: string | null }, who: (p: string) => string | null, through: number, schedule: SeasonSchedule | undefined) {
  const userIds = state.players.map((p) => who(p.id)).filter((id): id is string => !!id);
  // A game over a span counts its own episodes only.
  const end = StateLogic.endEpisode(state);
  const upTo = end === null ? through : Math.min(through, end);
  // Nothing counts while it waits for its phase (step A3).
  const from = StateLogic.startEpisode(state);
  const opts = { from: from ?? 0, through: upTo, couchId: on.couchId };
  const bingo = StateLogic.piecesOf(state).hasBingo;
  const rights = from === null ? new Map<string, number>() : bingo ? await bingoLines(on.seasonId, userIds, opts) : await callRights(on.seasonId, userIds, opts);
  // A bingo line's points (step A9), as its table counts them (the scoring sequence's count at a line's points).
  const each = bingo ? pointsPerLine(state) : 1;
  return { right: (p: string) => Seq.counted(rights.get(who(p) ?? "") ?? 0, each), through: upTo, ended: endedThrough(schedule, through, end) };
}

/** A game's standing for one seat at one season mark, before what the hub's read adds of the game and its season (gameStanding). */
export interface HubStanding {
  through: number;
  /** The episode it starts counting with (null: waiting for its phase), and the last it counts (null: to the season's end). */
  from: number | null;
  end: number | null;
  /** Its season has ended, as far as the seat has seen (an archived game is over where it stood: added on the read). */
  ended: boolean;
  ownPace: boolean;
  rows: StandingRow[];
  before: StandingRow[] | null;
  coop: GameStanding["coop"];
  pool: boolean;
  matchups: boolean;
  teams: boolean;
  match?: GameStanding["match"];
  /** The next episode, when its points count more (GameStanding.counts). */
  counts?: GameStanding["counts"];
  /** How it's won (GameStanding.lead). */
  lead?: GameStanding["lead"];
  /** What its next cut goes by (GameStanding.cut). */
  cut?: CutStand;
  /** A turn-based draft on now (GameStanding.draft). */
  draft?: GameStanding["draft"];
  /** The seat's call for who wins the season (GameStanding.winner). */
  winner?: GameStanding["winner"];
  /** The seat's side of an over or under and the count so far (GameStanding.line). */
  line?: GameStanding["line"];
  /** Over for the seat: whose watching could still move it (GameStanding.open). */
  open?: GameStanding["open"];
  /** Put away further on than the seat has seen (GameStanding.further). */
  further?: GameStanding["further"];
}

/** How a game is won, from its compiled page (the game-type plan's lead: modules.ts leadOf), for its words at a glance. */
export function leadOfState(state: LeagueState): NonNullable<GameStanding["lead"]> {
  const page = compileGame(StateLogic.gameOf(state) as unknown as Record<string, unknown>);
  const cut = StateLogic.KnockoutLogic.parts(state)?.cuts?.[0] ?? null;
  const asks = asksWords(state);
  return { module: leadOf(page), raceTo: page.facts.raceTo ?? null, unit: page.main === "card" ? "lines" : page.rank === "worth" ? "worth" : isBank(state) ? "bank" : StateLogic.piecesOf(state).hasCalls ? "calls" : "points", ...(asks ? { asks } : {}), ...(StateLogic.StageLogic.on(state) ? { stages: true } : {}), ...(finaleTimesOf(page.facts) ? { finaleTimes: finaleTimesOf(page.facts) } : {}), ...(cut ? { cut: { at: { every: cut.at.every ?? null, episode: cut.at.episode ?? null, phase: cut.at.phase ?? null }, out: cut.out } } : {}) };
}

/** A draft on now: a turn-based one's turn, by the seat's name, and whether it's `me`'s (lane 7 part 6, the Games row's "Alex's turn in
 *  the draft"); one made in secret (a blind draft, an auction's bids: part 15), whether `me`'s sheet is in and whose aren't. Null before
 *  it starts, once it's done, and for a draw. */
export function draftTurnOf(state: LeagueState, me: string | null): GameStanding["draft"] {
  // (A first team for $100 is nobody's turn, and nobody waits for it: PaidLogic.)
  if (!StateLogic.isDraftStarted(state) || StateLogic.PaidLogic.on(state)) return null;
  const B = StateLogic.BlindDraftLogic;
  const A = StateLogic.AuctionLogic;
  const S = B.on(state) && !B.isRevealed(state) ? B : A.on(state) && A.ready(state) ? A : null;
  if (S) {
    const waiting = S.waitingOn(state);
    return { turn: "", yours: waiting.some((p) => p.id === me), sealed: { of: S === A ? "bids" : "picks", waiting: waiting.filter((p) => p.id !== me).map((p) => p.name) } };
  }
  const turn = StateLogic.currentDraftTurn(state) as { isComplete?: boolean; playerId?: string } | null;
  if (!turn || turn.isComplete || !turn.playerId) return null;
  const p = state.players.find((x) => x.id === turn.playerId);
  return p ? { turn: p.name, yours: turn.playerId === me } : null;
}

/** The episode after the seat's last with results, when the game's own rule makes its points count more (score.times), as its copy knows
 *  it: the page's "Ep 6 counts double" chip (game-twists.ts `times`). Never the top scorer's twist, which is someone's choice to file. */
function countsNext(state: LeagueState, me: string | null, mark: number | null, through: number): GameStanding["counts"] {
  if (!Array.isArray((StateLogic.gameOf(state).score as { times?: unknown }).times)) return null;
  const view = StateLogic.GhostLogic.viewFor(state, me, mark);
  const n = through + 1;
  const times = StateLogic.ActiveRosterLogic.timesFor(view, n) / (StateLogic.gameOf(state).score.by === "moments" ? StateLogic.TwistLogic.timesAt(view, n) : 1);
  return times !== 1 && StateLogic.inPlay(view, n) ? { episode: n, times } : null;
}

/** The seat's own call for who wins the season, in a game that asks it once, and whether they're still in at `mark` (seasonWinnerOf's,
 *  glance.ts, for the hub's read: Home said "Points at the finale" of a game whose page says "Your winner: Mike · still in"). */
function winnerOf(state: LeagueState, me: string | null, mark: number | null, rows: { playerId: string; question: string; episode: number; answer: unknown }[]): GameStanding["winner"] {
  if (!me || !rows.length) return null;
  const q = (compileGame(StateLogic.gameOf(state) as unknown as Record<string, unknown>).questions ?? []).find((x) => x.control === "person" && x.pick <= 1 && /\bwin/i.test(x.ask));
  const id = q && rows.find((r) => r.playerId === me && r.question === q.id && r.episode === 0)?.answer;
  const c = typeof id === "string" ? StateLogic.GhostLogic.viewFor(state, me, mark).castaways.find((x) => x.id === id) : null;
  return c ? { name: c.name, ...(c.goesBy ? { goesBy: c.goesBy } : {}), out: c.status !== "active" } : null;
}

/** An over or under the whole game is (one question, asked once, settled by how often a moment happens: Start a game's Over or under):
 *  the seat's side, the line, what it counts and the count so far at `mark` (lane 7 part 15: every glance said "Points at the finale" of a
 *  game with a number to follow each week). */
function lineOf(state: LeagueState, me: string | null, mark: number | null, rows: { playerId: string; question: string; episode: number; answer: unknown }[]): GameStanding["line"] {
  const qs = StateLogic.AnswerLogic.questions(state);
  const q = qs.length === 1 ? qs[0] : null;
  const settle = q?.settle as { by?: string; take?: string; moment?: string; who?: string } | undefined;
  if (!me || !q || q.answer !== "overUnder" || q.asked !== "once" || typeof q.line !== "number" || settle?.by !== "moment" || settle.take !== "count" || settle.who) return null;
  const side = rows.find((r) => r.playerId === me && r.question === q.id && r.episode === 0)?.answer;
  if (side !== "over" && side !== "under") return null;
  let n = 0;
  for (const [, e] of StateLogic.AnswerLogic.facts(StateLogic.GhostLogic.viewFor(state, me, mark)).episodes) n += e.events?.get(settle.moment!) ?? 0;
  // What it counts, in the question's own words before its line ("Idols played this season: over or under 6.5?").
  const what = /^(.+?)(?: this season)?:\s/.exec(q.ask ?? "")?.[1] ?? null;
  return { side, line: q.line, n, what };
}

/** Who holds each seat of a game: its accounts, its first first. */
export interface Holders {
  who: (p: string) => string | null;
  onSeat: (p: string) => string[];
}

/**
 * A game's standing as `me` (their seat, or null) sees it at `seen` (seenThrough's: EVERYTHING for everything as it comes), now and
 * one episode back (who moved). Weekly Calls and Weekly Bingo are through the latest show that's aired and they've seen, scored from
 * the couch's calls or cards; a game of questions (step A4) by its answers' points, graded at the mark, as its own table is; step C2
 * part 4c, a draft's own questions as its lines.
 */
export async function standingAt(
  leagueId: string,
  state: LeagueState,
  me: string | null,
  seen: number,
  o: Holders & { seasonId: string; couchId: string | null; schedule: SeasonSchedule | undefined; /** Only how it stands: nothing of one episode back, nor of what's next. */ brief?: boolean }
): Promise<HubStanding> {
  const mark = seen === EVERYTHING ? null : seen;
  const pieces = StateLogic.piecesOf(state);
  const rows = keepsAnswers(state) ? await storedAnswers(leagueId) : [];
  const answers = (m: number | null) => answerStanding({ leagueId, state, playerId: me, mark: m, rows });
  const lined = (m: number | null) => draftLines({ leagueId, state, playerId: me, mark: m, rows });
  const calls = pieces.hasQuestions ? await answers(mark) : pieces.hasCalls || pieces.hasBingo ? await callsThrough(state, o, o.who, Math.min(seen, latestAired(o.schedule)), o.schedule) : undefined;
  const now = standingOf(state, me, mark, o.who, calls, o.onSeat, await lined(mark));
  const last = !o.brief && now.through >= 2;
  const back = calls && last ? (pieces.hasQuestions ? await answers(now.through - 1) : await callsThrough(state, o, o.who, now.through - 1, o.schedule)) : undefined;
  const before = last ? standingOf(state, me, now.through - 1, o.who, back, o.onSeat, await lined(now.through - 1)).rows : null;
  return {
    through: now.through,
    from: StateLogic.startEpisode(state),
    end: StateLogic.endEpisode(state),
    ended: now.ended,
    ownPace: StateLogic.GhostLogic.ownPace(state),
    rows: now.rows,
    before,
    coop: now.coop,
    pool: now.pool,
    matchups: now.matchups,
    teams: now.teams,
    ...(now.match ? { match: now.match } : {}),
    ...(now.open ? { open: now.open } : {}),
    lead: leadOfState(state),
    ...(now.cut ? { cut: now.cut } : {}),
    ...((c) => (c ? { counts: c } : {}))(o.brief ? null : countsNext(state, me, mark, now.through)),
    ...(draftTurnOf(state, me) ? { draft: draftTurnOf(state, me) } : {}),
    ...((w) => (w ? { winner: w } : {}))(winnerOf(state, me, mark, rows)),
    ...((l) => (l ? { line: l } : {}))(lineOf(state, me, mark, rows)),
    ...(state.settings.archivedAt && !now.ended && StateLogic.SpoilerLogic.latestWithResults(state) > now.through ? { further: true as const } : {}),
  };
}

/** What a sport's game came to from its finals, by game, seat and mark, while nothing it's made of has moved: the game itself (its version) and its season's
 *  finals. A score in a game being played moves its season's cards and neither of these, and a night has hundreds. */
const stood = new Map<string, { of: string; at: HubStanding | null }>();
const MAX_STOOD = 600;

/**
 * The same of a sport's game that reads its finals (a pick on who wins, squares, a team scored by stats), from its state with them stamped on, as its own
 * page reads it: they're never stored, so the stored state has it scoring nothing for good. Who's won's alone (couch-hub.ts): the hub's other lines are of
 * the game as it's stored, and a sport's have their own reads (sports/results.ts). A game being played isn't counted till it's final. Null for any other
 * game, and for what Who's won leaves out, so a night of scores costs little (each moves its season's cards): one with nobody else in it, and one week's
 * that isn't over at this mark.
 */
export async function finalStandingAt(leagueId: string, state: LeagueState, me: string | null, seen: number, o: Parameters<typeof standingAt>[4] & { version?: string }): Promise<HubStanding | null> {
  if (!StateLogic.StatsLogic.readsGames(state) || state.players.filter((p) => p.active !== false).length < 2) return null;
  // (To its season's end where it has none of its own: a matchup is a season of one game.)
  const end = StateLogic.endEpisode(state) ?? o.schedule?.episodeCount ?? null;
  const week = end !== null && StateLogic.startEpisode(state) === end ? end : null;
  if (week !== null && seen < week) return null;
  // Kept only for a game with an end of its own: one that runs to its season's is over when that is, which no final says. Nor for one on a part of a sport's
  // game, which goes by its plays as they come.
  const finals = o.version && StateLogic.endEpisode(state) !== null && !onPart(state) ? await finalsPrint(state) : null;
  const [key, of] = [`${leagueId}|${me ?? ""}|${seen}`, `${o.version}|${finals}`];
  const had = finals ? stood.get(key) : undefined;
  if (had?.of === of) return had.at;
  const ready = await stampedLeague(leagueId, copyState(state), { live: false });
  const over = week === null || StateLogic.SpoilerLogic.latestWithResults(ready) >= week;
  const at = over ? await standingAt(leagueId, (await asItStands(leagueId, ready, undefined, { userId: "" })).state, me, seen, { ...o, brief: true }) : null;
  if (finals) {
    stood.delete(key);
    stood.set(key, { of, at });
    if (stood.size > MAX_STOOD) stood.delete(stood.keys().next().value!);
  }
  return at;
}

/** A game's standing as the hub serves it: the standing, with what the read knows of the game and its season. */
export function gameStanding(g: Game & { seasonId: string }, header: SeasonHeader, s: HubStanding): GameStanding {
  const words = showWords(header.show.terms);
  return {
    leagueId: g.leagueId,
    name: g.name,
    gameName: g.gameName,
    gameType: g.gameType,
    seasonId: g.seasonId,
    showId: header.show.id,
    showName: header.show.name.replace(/^The /, ""),
    // A sport's game by what it's on ("Cowboys at Eagles": BACKLOG 305), never the team season it's filed under.
    label: g.on?.what ?? `${header.show.name.replace(/^The /, "")}${seasonTail(header)}`,
    when: g.on ? g.on.when : null,
    span: spanOf(s.from, s.end, header.show.terms.episode),
    artUrl: header.show.artUrl,
    year: header.premiereDate ? Number(header.premiereDate.slice(0, 4)) : null,
    through: s.through,
    // The episode it starts counting with (null: waiting for its phase): no place before it (round 5's check).
    from: s.from,
    // An archived game (step 10 part 2b) is over where it stood: it keeps its place in Who's won.
    ended: s.ended || g.archived,
    ownPace: s.ownPace,
    rows: s.rows,
    before: s.before,
    coop: s.coop,
    ...(s.pool ? { pool: true } : {}),
    ...(s.matchups ? { matchups: true } : {}),
    ...(s.teams ? { teams: true } : {}),
    // An award show is one night: "5 questions", never "5 questions an episode".
    ...(isOneNight(words) ? { oneNight: true as const } : {}),
    ...(s.lead ? { lead: isOneNight(words) && s.lead.asks ? { ...s.lead, asks: inShowWords(s.lead.asks, words) } : s.lead } : {}),
    ...(s.cut ? { cut: s.cut } : {}),
    ...(s.counts ? { counts: s.counts } : {}),
    ...(s.match ? { match: s.match } : {}),
    ...(s.open ? { open: s.open } : {}),
    ...(header.sportsLeague ? { part: partOf(header.show.terms.episode) } : {}),
    ...(s.draft ? { draft: s.draft } : {}),
    ...(s.winner ? { winner: s.winner } : {}),
    ...(s.line ? { line: s.line } : {}),
    ...(s.further ? { further: s.further } : {}),
  };
}

/** A show's word for one of its episodes, one and many, inside a sentence ("week", "weeks"). */
const partOf = (episodeTerm: string | null | undefined): [string, string] => ((w) => [w.episode.toLowerCase(), w.episodes.toLowerCase()])(showWords({ episode: episodeTerm }));

/** A game over a span (docs/PLAN-sports-data.md step 6), named in the show's own word ("Games 4–6"); null for a season game. */
function spanOf(from: number | null, to: number | null, episodeTerm: string | null | undefined): GameStanding["span"] {
  // A game still waiting for its phase (step A3) has no span to name yet.
  if (to === null || from === null) return null;
  const w = showWords({ episode: episodeTerm });
  return { from, to, name: spanName(from, to, { singular: w.episode.toLowerCase(), plural: w.episodes.toLowerCase() }) };
}

/** Couch points' moves kept in a game's state (couch-moves.ts), each credited to everyone on its seat: pool picks and lineups at their
 *  episode's airtime, draft picks when the log says (else the season's first airtime), never before the game was made (`since`: a
 *  catch-up game plays an old season's episodes now). By account, in the order each first moved, with the times of their moves. */
export function movesOf(state: LeagueState, schedule: SeasonSchedule | undefined, since: number, onSeat: (p: string) => string[]): [string, number[]][] {
  const air = new Map((schedule?.episodes ?? []).map((e) => [e.number, e.airAt ? Date.parse(e.airAt) : null]));
  const first = [...air.values()].find((x) => x !== null) ?? since;
  const by = new Map<string, number[]>();
  for (const m of stateMoves(state, (n) => air.get(n) ?? null, first)) for (const u of onSeat(m.playerId)) (by.get(u) ?? by.set(u, []).get(u)!).push(Math.max(m.at, since));
  return [...by];
}
