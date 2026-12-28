import { listed as inTheirOrder } from "@/lib/game/list-order";
import StateLogic from "@/lib/game/state-logic.js";
import { secretEvents } from "@/lib/game/cast-stats";
import * as Formats from "@/lib/game/formats/index.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { publicMediaSrc } from "@/lib/game/selectors";
import type { LeagueState } from "@/lib/game/types";
import { sane, votesFromResults, type NightVotes } from "@/lib/stats/vote-names";
import { toldLines } from "@/new/show/record/moments";
import { isUuid, type SessionUser } from "./auth-helpers";
import { SHOWN, upTo } from "./came-in";
import { HttpError, pool } from "./db";
import { ballotsIn } from "./every-stat";
import { EVERYTHING, seenThrough } from "./guard";
import { readStates } from "./league-states";
import { frozenForChecks } from "./request-once";
import { overBook, shapesOf, type ScoreIt } from "./score-it";
import { gamesHere } from "./season-games";
import { seasonFactsFor } from "./season-stats";
import { games } from "./show-space";

// The Episodes tab's read of a show (docs/PLAN-episodes-tab.md; GET /api/seasons/[id]/record?couch=): every result of the season as far
// as you've seen, each with the pages that reported it (or who entered it), and what your game makes of each: its points a person a
// moment, and your own night in it. One result is one row, as it's stored; the tab reads them into moments (show/episodes/moments.ts).
//
// The season's own results (season_decisions), in every episode up to your mark and nothing past it. Your game is the one the season's
// stats already choose (season-stats.ts pointsFrom: the first of yours here that scores by moments); a result it counts that the season
// doesn't have (entered in the game before results were shared, or kept there by a house ruling) is here too, said to be that game's
// alone, so a person's lines always add up to their number. Not polled: read when the tab opens and after a fix.

export interface RecordFact {
  /** The season's result (its id), or "own:…" for one only your game has. */
  id: string;
  ep: number;
  kind: "event" | "elimination" | "group";
  name: string;
  /** The moment's id; "" for a way out or a new group (its name is `method`). */
  type: string;
  method: string | null;
  /** Its number, where it has one that isn't 1: a judge's score, where they came, how many times. */
  n?: number;
  /** The pages that reported it, as places in `pages`. */
  pages: number[];
  /** With no page: who entered it by hand ("Riley"; null: someone on another couch, or before names were kept). */
  by?: string | null;
  /** Only your game has it (its name), by a house ruling or its own entry. */
  only?: string;
  /** Your game leaves it out by a house ruling, though the season has it. */
  outIn?: string;
}

/** One episode of your game: what each moment scored, and your own night. */
export interface RecordNight {
  /** [name, moment, points]: every line that scored or could have, the ones a way out makes marked `exit`; what would tell a secret role of
   *  someone still in, as one line of its points (told-later.ts). */
  lines: [name: string, type: string, points: number, exit?: 1][];
  /** Your people that counted: [name, what they brought you, captain]. */
  yours: [name: string, points: number, captain?: 1][];
  /** What the night brought you, as the game counts it. */
  total: number;
  /** What a captain's points, and the whole night, multiply by (1: plainly). */
  captainTimes: number;
  times: number;
}

export interface ResultsRecord {
  /** The last episode you've seen (every one with results, when you see everything). */
  mark: number;
  facts: RecordFact[];
  pages: string[];
  photos: Record<string, string | null>;
  /** The game the points are from, with only the episodes it plays; null for someone who plays none. */
  game: { id: string; name: string; nights: Record<number, RecordNight> } | null;
  /** Episodes the results say nobody left in. */
  nobody: number[];
  /** Who voted for whom, on the nights the pages say (every-stat.ts ballotsIn), or its results do (vote-names.ts). */
  votes: RecordVotes[];
}

/** One night's votes by name: how many against each, each vote whose name is known, and who the vote sent home. */
export type RecordVotes = NightVotes;

const round = (n: number) => Math.round(n * 100) / 100;

/** Your game here whose points the season's tabs show (season-stats.ts seasonFactsFor's choice): the first of yours scored by moments. */
async function pointsGame(user: SessionUser, seasonId: string, couchId: string | null): Promise<string | null> {
  const here = (await games(user.id, couchId ? { couchIds: [couchId], seasonId } : { mine: true, seasonId })).filter((g) => g.yourRole);
  const states = await readStates(here.map((g) => g.leagueId));
  const byMoments = (s: LeagueState | undefined) => !!s && StateLogic.piecesOf(s).scores === "moments" && !StateLogic.StatsLogic.on(s);
  return here.find((g) => byMoments(states.get(g.leagueId)))?.leagueId ?? null;
}

interface Row {
  id: string;
  ep: number;
  kind: string;
  name: string;
  type: string;
  method: string | null;
  n: number | null;
  /** The pages that reported it. */
  pages: string[];
}

/** Seasons' results with their pages, kept while no row of theirs has changed: a season's are a quarter of a megabyte from the database (each
 *  result's pages in full), read again by every look at the tab. Everyone's: never written to. */
const kept = new Map<string, { version: string; rows: Row[] }>();
const KEPT_SEASONS = 12;

/** Every result of a season that counts, past anyone's mark or not (the caller stops at theirs). */
async function rowsOf(seasonId: string): Promise<Row[]> {
  // Any write of any row of the season moves it, its pages alone too.
  const { rows: v } = await pool.query<{ version: string }>("SELECT count(*)::text || ':' || coalesce(sum(hashtext(d.ctid::text || d.xmin::text)::bigint), 0)::text AS version FROM season_decisions d WHERE d.season_id = $1", [seasonId]);
  const { version } = v[0];
  const had = kept.get(seasonId);
  if (had?.version === version) return had.rows;
  const { rows } = await pool.query<Omit<Row, "pages"> & { sources: unknown }>(
    `SELECT id, episode_number AS ep, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'eventType', event_type, '') AS type,
            COALESCE(applied->>'method', method) AS method, units::float8 AS n, sources
       FROM season_decisions
      WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event', 'elimination', 'group', 'exiled', 'noexit')
      ORDER BY episode_number, (kind = 'elimination') DESC, created_at, id`,
    [seasonId]
  );
  // A page's address once in memory, however many results it reported.
  const once = new Map<string, string>();
  const one = (u: string) => once.get(u) ?? (once.set(u, u), u);
  const list = frozenForChecks(rows.map(({ sources, ...x }): Row => ({ ...x, pages: (Array.isArray(sources) ? sources : []).filter((u): u is string => typeof u === "string").map(one) })));
  kept.delete(seasonId); // re-inserted last, so the oldest is the first one out
  kept.set(seasonId, { version, rows: list });
  if (kept.size > KEPT_SEASONS) kept.delete(kept.keys().next().value!);
  return list;
}

export async function resultsRecord(user: SessionUser, seasonId: string, couchId: string | null): Promise<ResultsRecord> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const seenRows = async () => {
    const [seen, all] = await Promise.all([seenThrough(user.id, seasonId), rowsOf(seasonId)]);
    const rows = all.filter((r) => r.ep <= seen);
    return { seen, rows, hands: await handsOf(rows, couchId) };
  };
  const [{ seen, rows, hands }, { rows: cast }, view, [h, rulings]] = await Promise.all([
    seenRows(),
    // (Nobody they haven't got to: came-in.ts.)
    seenThrough(user.id, seasonId).then((at) => pool.query<{ name: string; photo_url: string | null }>(`SELECT name, photo_url FROM season_cast c WHERE season_id = $1 AND ${SHOWN("c", "$2")}`, [seasonId, upTo(at)])),
    seasonFactsFor(user, seasonId, couchId),
    pointsGame(user, seasonId, couchId).then(async (id) => (id ? Promise.all([gamesHere(user, seasonId, couchId, null, id).then((g) => g.here[0] ?? null), rulingsIn(id)]) : ([null, []] as const))),
  ]);
  const through = seen === EVERYTHING ? 100_000 : seen;

  // Exile is a kind of result of its own; its moment is the rulebook's.
  const exile = momentsFor(view.book.blocks).find((x) => x.exile);
  const exileType = exile ? (view.book.aliases?.events?.[exile.id] ?? exile.id) : "exiled";
  const pages: string[] = [];
  const at = new Map<string, number>();
  const page = (url: string) => {
    const had = at.get(url);
    if (had !== undefined) return had;
    at.set(url, pages.length);
    return pages.push(url) - 1;
  };
  let facts: RecordFact[] = rows
    .filter((r) => r.kind !== "noexit" && !(r.kind === "event" && view.gone.has(r.type)))
    .map((r) => ({
      id: r.id,
      ep: r.ep,
      kind: r.kind === "exiled" ? "event" : (r.kind as RecordFact["kind"]),
      name: r.name,
      type: r.kind === "exiled" ? exileType : r.kind === "event" ? r.type : "",
      method: r.method || null,
      ...(r.kind === "event" && r.n !== null && r.n !== 1 ? { n: r.n } : {}),
      pages: r.pages.map(page),
      ...(r.pages.length ? {} : { by: hands.get(r.id) ?? null }),
    }));

  let game: ResultsRecord["game"] = null;
  if (h && !h.readOnly) {
    const mark = Math.min(through, h.mark ?? through);
    const { nights, own } = nightsOf(h.state, h.playerId, mark);
    facts = withOwn(facts, own.filter((o) => !(o.kind === "event" && view.gone.has(o.type))), rulings, { id: h.game.leagueId, name: h.game.name });
    game = { id: h.game.leagueId, name: h.game.name, nights };
  }

  // A result that gives away a secret role (the Traitors) only of someone who's left, as the season's stats tell it (cast-stats.ts). Its points
  // stay the game's, so a night still adds up to what it brought.
  const secret = secretEvents(StateLogic.formatOf(view.facts), view.book);
  const left = new Set(facts.filter((f) => f.kind === "elimination").map((f) => f.name));
  const told = (type: string, name: string) => !secret.has(type) || left.has(name);
  facts = facts.filter((f) => told(f.type, f.name));
  if (game) for (const n of Object.values(game.nights)) n.lines = toldLines(n.lines, told);
  const names = inTheirOrder(view.facts).map((c) => c.name);
  const last = facts.reduce((n, f) => Math.max(n, f.ep), 0);
  const ballots = await ballotsIn(seasonId, Math.min(through, last), view.facts, new Map(names.map((n, i) => [n, i])));
  const there = (ep: number) => names.length - facts.filter((f) => f.kind === "elimination" && f.ep < ep).length;
  const listed = ballots
    .filter((v) => v.against.length || v.wrote.length)
    .map((v): RecordVotes => sane({ ep: v.ep, against: v.against.map(([who, n]) => [names[who], n]), wrote: v.wrote.map(([by, to]) => [names[by], names[to]]), out: v.out.map((x) => names[x]) }, there(v.ep)));
  const named = new Set(listed.filter((v) => v.wrote.length).map((v) => v.ep));
  // (Voting with the majority is having voted for whoever went home only where the vote is what sends them.)
  const sends = Formats.votesOf(StateLogic.formatOf(view.facts)).length > 0;
  const worked = !sends ? [] : [...new Set(facts.map((f) => f.ep))].filter((ep) => !named.has(ep)).flatMap((ep) => votesFromResults(ep, facts) ?? []);
  return {
    mark: seen === EVERYTHING ? rows.reduce((n, r) => Math.max(n, r.ep), 0) : seen,
    facts,
    pages,
    photos: Object.fromEntries(cast.map((c) => [c.name, publicMediaSrc(c.photo_url)])),
    game,
    nobody: rows.filter((r) => r.kind === "noexit").map((r) => r.ep),
    votes: [...listed.filter((v) => !worked.some((x) => x.ep === v.ep)), ...worked].sort((a, b) => a.ep - b.ep),
  };
}

/** One episode's shapes for the tab (score-it.ts ScoreIt): the show's parts and moments by name, who was in it and in which group. By the
 *  season's rulebook, or its format's where it has none of its own (Score it, live, waits for a rulebook). Only an episode you've seen. */
export async function episodeShapes(user: SessionUser, seasonId: string, nIn: unknown): Promise<ScoreIt> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const n = Number(nIn);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, "episode required");
  const [seen, book] = await Promise.all([seenThrough(user.id, seasonId), overBook(seasonId, n)]);
  if (seen < n) throw new HttpError(403, `Reveal Episode ${n} first`);
  return shapesOf(seasonId, n, book, true);
}

/** Whoever entered each result nobody's page reports: someone on your couch by name, anyone else unnamed. */
async function handsOf(all: Row[], couchId: string | null): Promise<Map<string, string | null>> {
  const bare = all.filter((r) => r.kind !== "noexit" && !r.pages.length);
  if (!bare.length) return new Map();
  const { rows } = await pool.query<{ id: string; who: string | null }>(
    `SELECT DISTINCT ON (f.decision_id) f.decision_id AS id,
            CASE WHEN EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = $2 AND m.user_id = er.submitted_by)
                 THEN left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) END AS who
       FROM fact_sources f JOIN episode_research er ON er.id = f.research_id AND er.withdrawn_at IS NULL LEFT JOIN "user" u ON u.id = er.submitted_by
      WHERE f.decision_id = ANY($1::uuid[]) AND er.submitted_by IS NOT NULL
      ORDER BY f.decision_id, er.researched_at DESC`,
    [bare.map((f) => f.id), couchId]
  );
  return new Map(rows.map((r) => [r.id, r.who]));
}

interface Own {
  ep: number;
  kind: "event" | "elimination";
  name: string;
  type: string;
  method: string | null;
}

/** Your game's episodes up to `mark`, from its own state: each moment's points, your night, and every result it holds. */
function nightsOf(state: LeagueState, seat: string, mark: number): { nights: Record<number, RecordNight>; own: Own[] } {
  const A = StateLogic.ActiveRosterLogic;
  const nameOf = new Map(state.castaways.map((c) => [c.id, c.name]));
  const [from, to] = [StateLogic.startEpisode(state) ?? 1, StateLogic.endEpisode(state) ?? Infinity];
  const nights: Record<number, RecordNight> = {};
  const own: Own[] = [];
  for (const e of state.episodes) {
    if (e.number > mark || e.number < from || e.number > to || !StateLogic.episodeHasResults(e)) continue;
    const lines = A.episodeEvents(state, e).flatMap((ev): RecordNight["lines"] => {
      const name = nameOf.get(ev.castawayId);
      if (!name) return [];
      const points = round(A.eventPoints(state, ev, e.number));
      return [(ev as { implied?: boolean }).implied ? [name, ev.type, points, 1] : [name, ev.type, points]];
    });
    const score = A.episodeScore(state, e, seat);
    nights[e.number] = {
      lines,
      yours: score.lines.filter((l) => l.counted && nameOf.has(l.castawayId)).map((l): RecordNight["yours"][number] => (l.captain ? [nameOf.get(l.castawayId)!, round(l.points), 1] : [nameOf.get(l.castawayId)!, round(l.points)])),
      total: round(score.total),
      captainTimes: score.captain ? A.captainTimes(state) : 1,
      times: score.times,
    };
    for (const x of e.events ?? []) if (nameOf.has(x.castawayId)) own.push({ ep: e.number, kind: "elimination", name: nameOf.get(x.castawayId)!, type: "", method: x.method ?? null });
    for (const x of e.scoringEvents ?? []) if (nameOf.has(x.castawayId)) own.push({ ep: e.number, kind: "event", name: nameOf.get(x.castawayId)!, type: x.type, method: null });
  }
  return { nights, own };
}

interface Ruling {
  decision_id: string;
  absent: boolean;
}
const rulingsIn = async (leagueId: string): Promise<Ruling[]> =>
  (await pool.query<Ruling>("SELECT decision_id, COALESCE((keeps->>'absent')::boolean, false) AS absent FROM league_rulings WHERE league_id = $1", [leagueId])).rows;

/** The season's results with your game's beside them: one only it has is added (`only`), one it leaves out by a ruling is marked. */
function withOwn(facts: RecordFact[], own: Own[], rulings: readonly Ruling[], game: { id: string; name: string }): RecordFact[] {
  const absent = new Set(rulings.filter((r) => r.absent).map((r) => r.decision_id));
  const key = (f: { ep: number; kind: string; name: string; type: string }) => `${f.ep}|${f.kind}|${f.name.toLowerCase()}|${f.type}`;
  const has = new Set(facts.map(key));
  const nights = new Set(own.map((o) => o.ep));
  const out = facts.map((f) => (absent.has(f.id) && nights.has(f.ep) ? { ...f, outIn: game.name } : f));
  for (const o of own) if (!has.has(key(o))) out.push({ id: `own:${game.id}:${key(o)}`, ...o, pages: [], by: null, only: game.name });
  return out;
}
