import type { PoolClient } from "pg";
import { calledOf } from "@/lib/game/cast-name.js";
import { castStats } from "@/lib/game/cast-stats";
import { applyDecision, inTurn, orderPlacementsByEpisode } from "@/lib/game/decision-apply";
import * as Spec from "@/lib/game/game-spec/index.js";
import type { LobbyFacts } from "@/lib/game/lobby-kinds";
import type { LobbyChoices, LobbyResults } from "@/lib/game/lobby-score";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { publicMediaSrc } from "@/lib/game/selectors";
import * as Gallery from "@/lib/game/start-gallery/index.js";
import { contextOf } from "@/lib/game/question-choices";
import StateLogic from "@/lib/game/state-logic.js";
import { fiveOf, rightOf, type Asked } from "@/lib/game/story-shapes";
import type { LeagueState } from "@/lib/game/types";
import { syncLeagueChanges } from "@db/season-rule-changes.js";
import { syncLeagueFormat } from "@db/show-formats.js";
import { syncLeagueRulebook } from "@db/rulebooks.js";
import { HttpError, pool } from "./db";
import { applyCastToState, approvedCastFor } from "./season-cast";
import { SHOWN } from "./came-in";
import { acceptedResults, blocksOf } from "./season-stats";
import { seasonBook } from "./calls";
import { latestAired, seasonSchedules } from "./schedule";
import { seasonHeaders, type SeasonHeader } from "./show-space";
import { choicesOf, type ChoiceView } from "./story-key";
import { pastThrough } from "./story-past";
import { patchyIn, recordNight } from "./story-record";

// One episode as its lobbies play it (docs/PLAN-lobbies.md): what there is to pick from, and what came of it. Shared by every lobby on the episode, and never written down but for its questions (lobby_asks),
// so results that come in or are put right reach all of them by themselves.
//
//   seasonNow    a season and its episodes: which are out, and which have their results in
//   boardOf      an episode before anybody watches it: who's still in, its questions. Nothing here is from the episode itself: it all stops at the one before (story-past.ts)
//   resultsOf    what happened in it. ONLY for somebody who's finished it: lobbies.ts is the one door

/** Kept this long: a page of counts asks for it over and over. */
const KEEP_MS = 60_000;
const MOST = 200;
const kept = new Map<string, { at: number; value: Promise<unknown> }>();
export function keep<T>(key: string, read: () => Promise<T>, ms = KEEP_MS): Promise<T> {
  const had = kept.get(key);
  if (had && Date.now() - had.at < ms) return had.value as Promise<T>;
  if (kept.size >= MOST) for (const [k, v] of kept) if (kept.size >= MOST || Date.now() - v.at > ms) kept.delete(k);
  const value = read();
  kept.set(key, { at: Date.now(), value });
  value.catch(() => kept.delete(key));
  return value;
}
/** A check's: everything read again. */
export const forgetBoards = () => kept.clear();

const SOON_MS = 48 * 3_600_000;
export interface LobbyEpisode {
  n: number;
  state: LobbyFacts["state"];
  airAt: string | null;
}
export interface SeasonNow {
  id: string;
  header: SeasonHeader;
  /** Everything that's out, and the next to air. Never a title: one can say how it ends. */
  episodes: LobbyEpisode[];
  /** The one its page opens on: a finished season's first; one that's airing, tonight's or tomorrow's, else the last that's been. */
  opens: number | null;
  /** The season's last episode, where that's known. */
  last: number | null;
}

export async function seasonNow(seasonId: string, now = new Date()): Promise<SeasonNow> {
  return keep(`season:${seasonId}`, async () => {
    const [headers, schedules, { rows }] = await Promise.all([
      seasonHeaders([seasonId]),
      seasonSchedules([seasonId], now),
      // In: a moment's down for it. (Who went home can be in by itself the night it airs, and a game that counts everything they did can't be told by that.)
      pool.query<{ n: number }>("SELECT DISTINCT episode_number AS n FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind = 'event'", [seasonId]),
    ]);
    const header = headers.get(seasonId);
    // (A sport's lobbies are the party's own rooms.)
    if (!header || header.show.kind === "sport") throw new HttpError(404, "Show not found");
    const schedule = schedules.get(seasonId);
    const has = new Set(rows.map((r) => r.n));
    const over = header.status === "completed";
    const count = header.episodeCount ?? schedule?.episodeCount ?? null;
    const aired = Math.max(latestAired(schedule, now), over ? (count ?? Math.max(0, ...has)) : 0);
    const airs = new Map((schedule?.episodes ?? []).map((e) => [e.number, e.airAt]));
    const episodes: LobbyEpisode[] = Array.from({ length: aired }, (_, i) => ({ n: i + 1, state: has.has(i + 1) ? "played" : "out", airAt: airs.get(i + 1) ?? null }));
    // The next to air. (One with no day yet can't be shut as it airs, so it isn't there.)
    const airAt = airs.get(aired + 1) ?? null;
    if (!over && airAt && (count === null || aired < count)) episodes.push({ n: aired + 1, state: "next", airAt });
    const next = episodes.find((e) => e.state === "next");
    // Tonight's, or tomorrow's: with longer to wait (a break over the holidays), it's the last one that's been.
    const soon = !!next?.airAt && Date.parse(next.airAt) - now.getTime() < SOON_MS;
    const opens = over ? (episodes[0]?.n ?? null) : soon || aired === 0 ? (next?.n ?? null) : aired;
    return { id: seasonId, header, episodes, opens, last: count };
  });
}

/** Somebody on the board: their row in the season's cast, what they go by, their photo and the team they're on as the episode starts. */
export interface BoardPerson {
  id: string;
  name: string;
  photo: string | null;
  team: string | null;
}
export interface BoardAsk {
  id: string;
  question: string;
  choices: ChoiceView[];
  points: number;
}
export interface Board extends LobbyChoices {
  season: SeasonNow;
  episode: LobbyEpisode;
  facts: LobbyFacts;
  people: BoardPerson[];
  asks: BoardAsk[];
  /** Its questions as they're kept, with what settles each: never sent to anybody. */
  asked: Asked[];
  /** Who'd gone before it, by name; and everybody in the season's cast, by name, to their row. Never sent either. */
  gone: ReadonlySet<string>;
  ids: ReadonlyMap<string, string>;
}

/** An episode's questions as its lobbies ask them, each by its place: the ones written down with its first lobby, else as the rules have them now. */
async function asksOf(seasonId: string, n: number, past: Awaited<ReturnType<typeof pastThrough>>, patchy: ReadonlySet<string>): Promise<Asked[]> {
  const { rows } = await pool.query<{ questions: Asked[] }>("SELECT questions FROM lobby_asks WHERE season_id = $1 AND episode = $2", [seasonId, n]);
  return rows[0]?.questions ?? fiveOf(past, n, { settled: patchy });
}
const askId = (i: number) => `q${i + 1}`;

export async function boardOf(seasonId: string, n: number): Promise<Board> {
  const season = await seasonNow(seasonId);
  const episode = season.episodes.find((e) => e.n === n);
  if (!episode) throw new HttpError(404, "Episode not found");
  return keep(`board:${seasonId}:${n}:${episode.state}:${season.episodes.length}`, async () => {
    const [past, book, { rows: cast }] = await Promise.all([
      pastThrough(seasonId, n - 1),
      seasonBook(seasonId, n - 1),
      pool.query<{ id: string; name: string; goesBy: string | null; photo: string | null; team: string | null; there: boolean }>(
        `SELECT id, name, goes_by AS "goesBy", photo_url AS photo, tribe_name AS team, ${SHOWN("c", "$2")} AS there FROM season_cast c WHERE season_id = $1 ORDER BY sort_order, lower(name)`,
        [seasonId, n - 1]
      ),
    ]);
    const approved = !!season.header.ready && cast.length > 0;
    // Everybody who's been in it by then (came-in.ts), less who's gone: as a game started on it has them. (`past.people` is only those anybody's met, for what's asked about them.)
    const by = new Map(past.people.map((p) => [p.id, p]));
    const inn = approved ? cast.filter((c) => c.there && !by.get(c.id)?.gone) : [];
    const asked = approved ? await asksOf(seasonId, n, past, patchyIn(book)) : [];
    const people = inn.map((c) => ({ id: c.id, name: calledOf(c), photo: publicMediaSrc(c.photo) || null, team: by.get(c.id)?.team ?? null }));
    const facts: LobbyFacts = {
      state: approved ? episode.state : "out",
      ready: n === 1 || season.episodes.find((e) => e.n === n - 1)?.state === "played",
      // By its rules: some part of an episode sends somebody home, and our results say who. Never whether one did.
      goes: contextOf(book).results !== false && (book.blocks.segments ?? []).some((s) => s.onTheLine === "goingHome"),
      points: !past.story && momentsFor(book.blocks).some((m) => m.defaultPoints),
      people: people.length,
      asks: asked.length,
      last: season.last !== null && n >= season.last,
    };
    return { season, episode, facts, people, asked, gone: new Set(past.people.filter((p) => p.gone).map((p) => p.name)), ids: new Map(cast.map((c) => [c.name, c.id])), asks: asked.map((q, i) => ({ id: askId(i), question: q.question, choices: choicesOf(q, cast), points: q.points })) };
  });
}

/** Its questions written down, as the first lobby that asks them opens: nobody's move after. */
export async function keepAsks({ season, episode, asked }: Board): Promise<void> {
  const { rowCount } = await pool.query("INSERT INTO lobby_asks (season_id, episode, questions) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [season.id, episode.n, JSON.stringify(asked)]);
  // (They're what's asked from here on. What came of them is worked out from the row, so one read from before it was there isn't kept.)
  if (rowCount) kept.delete(`results:${season.id}:${episode.n}`);
}

/** What somebody did that night, and what it was worth. */
export interface Did {
  what: string;
  points: number;
}
export interface BoardResults extends LobbyResults {
  /** By person. A secret role that isn't out yet isn't in it, though its points are in theirs: as the show's own stats say it. */
  did: Record<string, Did[]>;
}

/** What happened in an episode, for whoever's finished it; null while it isn't in. */
export async function resultsOf(seasonId: string, n: number): Promise<BoardResults | null> {
  const board = await boardOf(seasonId, n);
  if (board.facts.state !== "played") return null;
  return keep(`results:${seasonId}:${n}`, async () => {
    const [whole, { rows }, state] = await Promise.all([recordNight(seasonId, n), pool.query<{ questions: Asked[] }>("SELECT questions FROM lobby_asks WHERE season_id = $1 AND episode = $2", [seasonId, n]), pointsState(seasonId, n)]);
    // (A season that ends its episodes on a murder can have somebody down as gone in two of them: they went in the first, and nobody could pick them in the second.)
    const night = { ...whole, out: whole.out?.filter((name) => !board.gone.has(name)) ?? null };
    const right: Record<string, string[]> = {};
    (rows[0]?.questions ?? []).forEach((q, i) => {
      const r = rightOf(q, night);
      if (r) right[askId(i)] = r.right;
    });
    const points: Record<string, number> = {};
    for (const c of state.castaways) if (c.seasonCastId) points[c.seasonCastId] = StateLogic.WaiverLogic.castawayPoints(state, c.id);
    const book = await blocksOf(seasonId, n);
    const stats = castStats(state, { seen: n, book: { blocks: book.blocks, aliases: (await seasonBook(seasonId, n)).aliases ?? {} } as never, from: n, to: n });
    const words = new Map(stats.stats.map((s) => [s.key, s.name]));
    const did: Record<string, Did[]> = {};
    for (const c of stats.cast) {
      const id = state.castaways.find((x) => x.name === c.name)?.seasonCastId;
      if (id) did[id] = c.events.filter(([ep, , pts]) => ep === n && pts !== 0).map(([, key, pts]) => ({ what: words.get(key) ?? key, points: pts }));
    }
    return { points, out: (night.out ?? []).flatMap((name) => board.ids.get(name) ?? []), right, did };
  });
}

/** No league's id: a season's rules, read as a game with none of its own would. */
const NOBODYS = "00000000-0000-0000-0000-000000000000";
/** The season's results through an episode as a one-episode Pick a few holds them: the same rules, the same points and the same order as a game started on it (new-game.ts makeLeague), with nobody in it and
 *  nothing kept. Only ever read: a season whose rules have still to be written down for the first time has no points here till a game has done it. */
async function pointsState(seasonId: string, n: number): Promise<LeagueState> {
  const { rows } = await pool.query<{ slug: string; number: number }>("SELECT s.slug, ss.season_number AS number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  const { slug, number } = rows[0];
  const db = {
    query: async (sql: string, params?: unknown[]) => {
      if (!/^\s*SELECT\b/i.test(sql)) throw new Error("only reads");
      return pool.query(sql, params);
    },
  } as unknown as PoolClient;
  const base = Gallery.BASES.find((b) => b.id === "few")!;
  // A moment only a couch can say happened is worth nothing, as Start a game sets it (start-gallery fitCouchWord): nobody here is one.
  const said = contextOf(await seasonBook(seasonId, n)).moments ?? [];
  const spec = { ...structuredClone(base.spec), span: { from: n, to: n } } as unknown as { score: { points: unknown } };
  const couchs = said.filter((m) => m.answeredBy === "league").map((m) => [m.id, 0]);
  if (couchs.length) spec.score = { ...spec.score, points: Object.fromEntries(couchs) };
  const s = StateLogic.defaultState() as LeagueState;
  StateLogic.ensureNextEpisode(s);
  StateLogic.updateSettings(s, "showId", slug);
  await syncLeagueFormat(db, s.settings, slug);
  StateLogic.updateSettings(s, "leagueTypeId", Spec.typeOf(spec as never) as string);
  StateLogic.updateSettings(s, "wikiSeason", number);
  await syncLeagueChanges(db, s.settings, { adoptAll: true });
  await syncLeagueRulebook(db, NOBODYS, s.settings);
  const [approved, decisions] = await Promise.all([approvedCastFor(db, slug, number), acceptedResults(seasonId)]);
  if (approved) applyCastToState(s, approved.cast, approved.tribesFromEpisode);
  const refs = (approved?.cast ?? []).map((c) => ({ id: c.id, name: c.name }));
  for (const d of inTurn(decisions.filter((x) => x.episode_number <= n))) applyDecision(s, d, refs);
  orderPlacementsByEpisode(s);
  const why = StateLogic.setGame(s, spec as never);
  if (why.length) throw new Error(`Pick a few on ${slug} ${number}: ${why[0].problem}`);
  return s;
}
