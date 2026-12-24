import { personName } from "../person-name";
import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import type { AnswerFacts } from "@/lib/game/game-spec/index.js";
import type { LeagueState } from "@/lib/game/types";
import { ASK_ID, PERSON_ID, askIdOf, askSpec, castawayFor, gameAsks, moreThan, providerKey, type AskPerson, type GameAsk, type MostFacts } from "@/lib/sports/game-asks";
import { pluralOf, startWord } from "@/lib/sports/make-game";
import type { SessionUser } from "../auth-helpers";
import { HttpError, fillPeople, pool, withLeagueLock } from "../db";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { statesAt } from "../league-states";
import { requireCouch } from "../couches";
import { joinGame } from "../couch-joins";
import { answerQuestions } from "../answers";
import { deleteLeague } from "../end-game";
import { finalsOf, stepOut } from "./calls";
import { readPickMatchup } from "./pick-matchup";
import { leagueGames } from "./score";
import { startSport } from "./start";
import type { SportsProvider } from "./types";

// Questions on one game for the couch (docs/design-round/matchup-r2-spec.md; the pure offers: src/lib/sports/game-asks.ts): the total,
// a part's winner, the most of a stat, each one quiet couch game on that game, run as the Call it runs (calls.ts pickCall). The first
// answer starts it (no push, no feed row: the couch is shielded from sports), each later one joins it, answers are public as they're
// made (its question's `shown: 'picked'`), and a take-back undoes the tap whole: you're out of it, and a game nobody's answering is gone.
//
// The most of a stat (BACKLOG 543): its answers are one player a team, the likeliest for it who isn't ruled out (ask-people.ts), as the
// matchup read says before kickoff (pick-matchup.ts `most`: the screen's own plates). The first answer reads them there (never the
// phone's word: the two it showed only refuse a tap on plates that have changed since) and keeps them on the game
// (`settings.askPeople`: projections move and players are ruled out until kickoff, and after it the summary names the game's leaders),
// so its plates are the same two people from the first answer to the final. A person is sent by the provider's id (`espn:930291`):
// the game's answer must be one of its castaways, so it's made the castaway the season's cast links to that id (season_cast's
// provider_ids, then the castaway of that row's name, as score.ts matches a line's person), and the couch's read makes each answer
// that id again. Once the game's over, who had the most is the engine's verdict (answers.js standingIn, on the kept final's lines).
// Two who aren't both the likeliest for it (ask-people.ts `between`: "Who has more rushing yards?") are named in its spec (settle.of,
// their provider ids), so it's settled between them alone, and only they can be answered anywhere (answers.ts facesFor). With no two
// close enough, one player at a line of his own ("line.PYDS": "Mahomes gets 246 or more passing yards?"; lane 6 part 61): kept the same
// way, answered over or under, its line the one the screen showed (as the total's), its result the engine's on his number.
//
//   POST /api/sports/ask?couch=   { league, event, team, id, answer | null, line?, people? }   your answer (null takes it back); `team`
//        is the home team (its season holds the game, as a call's does); `line`, the total's line as the screen showed it (a half
//        point), used only to start the game; once it's started, its own line stands; a most's answer, one of its two's provider id,
//        with `people` and `ask`, the two and the words the screen showed (409 when they aren't the question's any more); one player's
//        ("line.PYDS") over or under, with `people` and `ask` the same way

const LEAGUE = /^[a-z0-9-]+\/[a-z0-9.-]+$/;
const ID = /^[\w.-]{1,40}$/;
const ANSWER = /^[\w.:-]{1,60}$/;

/** `base`: the stand-in ESPN a check's request names (sports/index.ts sportsFor), for the game's summary (its injury report going in). */
type Opts = { providers?: SportsProvider[]; now?: Date; base?: string };

/** One of the couch's questions on a game, with every answer (public as made), first answers first. */
export interface CouchAsk {
  id: string;
  event: string;
  leagueId: string;
  seasonId: string;
  episode: number;
  at: string | null;
  begun: boolean;
  /** Its words as the game asks them ("More than 44 points in all?"), and the total's line. */
  ask: string;
  line: number | null;
  /** A most's answer is a person's provider id (`espn:930291`), as its plates name them. */
  answers: { userId: string; name: string; answer: string }[];
  /** A most's two people as its first answer found them (its plates, from the first answer to the final); null for any other. */
  people: AskPerson[] | null;
  /** A most asked between those two alone ("Who has more rushing yards?"), whoever leads the game. */
  between?: true;
  /** A most's result once the game's over, the engine's: who had the most (provider ids; tied, each), [] when it didn't count (nobody
   *  had any), and the number; one player's, "over" or "under" and his number; null while it isn't known, and for any other question
   *  (the screen reads those off the line score). `sat`: called off, since these it's about never got into the game (provider ids). */
  result: { right: string[]; value: number | null; sat?: string[] } | null;
}

type CastRow = { id: string; name: string; provider_ids: Record<string, string> | null };

/** Each of these castaways' provider ids (`espn:930291`): their season_cast row (castaway.seasonCastId), else the row of their name. */
export async function providerIdsOf(state: LeagueState, seasonId: string, ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const want = (state.castaways ?? []).filter((c) => ids.includes(c.id));
  if (!want.length) return out;
  const rowIds = want.flatMap((c) => (c.seasonCastId && /^[0-9a-f-]{36}$/i.test(c.seasonCastId) ? [c.seasonCastId] : []));
  const names = want.filter((c) => !c.seasonCastId).map((c) => c.name.toLowerCase());
  const { rows } = await pool.query<CastRow>(
    "SELECT id, lower(name) AS name, provider_ids FROM season_cast WHERE season_id = $1 AND provider_ids IS NOT NULL AND (id = ANY($2::uuid[]) OR lower(name) = ANY($3::text[]))",
    [seasonId, rowIds, names]
  );
  for (const c of want) {
    const r = c.seasonCastId ? rows.find((x) => x.id === c.seasonCastId) : rows.find((x) => x.name === c.name.toLowerCase());
    const key = providerKey(r?.provider_ids ?? null);
    if (key) out.set(c.id, key);
  }
  return out;
}

/** The game's castaway for a person's provider id (`espn:930291`): the one linked to the season_cast row with that id, else the
 *  castaway of that row's name (score.ts peopleOf's way); null when the season's cast hasn't them. */
async function castawayOf(leagueId: string, seasonId: string, person: string): Promise<string | null> {
  const cut = person.indexOf(":");
  const [provider, athlete] = [person.slice(0, cut), person.slice(cut + 1)];
  const [{ rows: league }, { rows }] = await Promise.all([
    pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId]),
    pool.query<{ id: string; name: string }>("SELECT id, lower(name) AS name FROM season_cast WHERE season_id = $1 AND provider_ids->>$2 = $3", [seasonId, provider, athlete]),
  ]);
  const state = league[0]?.state as LeagueState | undefined;
  if (!state || !rows.length) return null;
  await fillPeople(pool, state);
  for (const r of rows) {
    const c = castawayFor(state.castaways ?? [], r);
    if (c) return c.id;
  }
  return null;
}

/** Who had the most, once the game's over, as the engine grades the question (as it stands: the kept final's lines); null while not. */
async function mostResult(state: LeagueState, episode: number): Promise<CouchAsk["result"]> {
  const q = StateLogic.AnswerLogic.questions(state)[0];
  if (!q) return null;
  const g = await leagueGames(state).catch(() => undefined);
  if (!g) return null;
  const v = Spec.verdictOf(q, episode, { ...StateLogic.AnswerLogic.facts(state), games: g.games } as AnswerFacts);
  // One player's number against its line (a half point: never level).
  if (v.state === "known" && q.answer === "overUnder") return typeof v.value === "number" && typeof q.line === "number" ? { right: [v.value > q.line ? "over" : "under"], value: v.value } : null;
  if (v.state === "known") return { right: v.right ?? [], value: typeof v.value === "number" ? v.value : null };
  return v.state === "off" ? { right: [], value: null, ...(v.sat ? { sat: v.sat } : {}) } : null;
}

/** A most question as the screen's own read has it now (pick-matchup.ts `most`: the one place its two people are decided), its summary
 *  as new as it comes; null once the game's begun, or when it isn't asked now (`one`: as one player at a line, else between two). */
async function mostNow(league: string, event: string, stat: string, one: boolean, pair: [string, string], opts: Opts): Promise<MostFacts | null> {
  const m = await readPickMatchup(league, event, pair[0], pair[1], { providers: opts.providers, base: opts.base, fresh: true }).catch(() => null);
  return m?.most?.find((x) => x.stat === stat && (x.line !== undefined) === one) ?? null;
}

/** A most's kept people (settings.askPeople), each as its plate shows them. */
function peopleOf(state: LeagueState): AskPerson[] | null {
  const list = (state.settings as { askPeople?: unknown } | undefined)?.askPeople;
  if (!Array.isArray(list)) return null;
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  const out = (list as (AskPerson | null)[]).flatMap((p) => (p && typeof p === "object" && typeof p.id === "string" && typeof p.name === "string" ? [{ id: p.id, name: p.name, jersey: str(p.jersey), photo: str(p.photo), stat: str(p.stat), ...(typeof p.projected === "number" ? { projected: p.projected } : {}), ...(str(p.team) ? { team: str(p.team) } : {}) }] : []));
  return out.length ? out : null;
}

/** The couch's questions on one game (or every game in a league, `event` null), one a question: the first made. */
export async function couchAsks(couchId: string, league: string, event: string | null, now: Date): Promise<CouchAsk[]> {
  const { rows } = await pool.query(
    `SELECT l.id AS league_id, l.updated_at::text AS hash, ss.id AS season_id, e.event_id, e.episode, e.starts_at
       FROM leagues l ${LEAGUE_SEASON_JOIN}
       JOIN season_events e ON e.season_id = ss.id
      WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL AND e.league = $2
        AND ($3::text IS NULL OR e.event_id = $3)
        AND e.starts_at > $4::timestamptz - interval '240 days' AND e.starts_at < $4::timestamptz + interval '15 days'
      ORDER BY l.created_at`,
    [couchId, league, event, now.toISOString()]
  );
  // Each game's own state once, and only where this server hasn't got it (calls.ts couchPicked: a matchup page asks for this every half a minute).
  const kept = await statesAt([...new Map(rows.map((r) => [r.league_id as string, { id: r.league_id as string, hash: r.hash as string }])).values()]);
  const specs = new Map([...kept].map(([lid, s]) => [lid, StateLogic.gameOf(s) as { ask?: { id: string; ask: string; line?: number; settle?: { of?: unknown } }[] }] as const));
  const games = new Map<string, CouchAsk>();
  const states = new Map<string, LeagueState>();
  for (const r of rows) {
    const state = kept.get(r.league_id);
    const spec = specs.get(r.league_id);
    const id = spec ? askIdOf(spec) : null;
    if (!state || !spec || !id || StateLogic.startEpisode(state) !== r.episode) continue;
    const key = `${id}:${r.event_id}`;
    if (games.has(key)) continue;
    const at = r.starts_at ? new Date(r.starts_at).toISOString() : null;
    const q = spec.ask![0];
    const most = /^(most|line)\./.test(id);
    games.set(key, { id, event: r.event_id, leagueId: r.league_id, seasonId: r.season_id, episode: r.episode, at, begun: !!at && Date.parse(at) <= now.getTime(), ask: q.ask, line: typeof q.line === "number" ? q.line : null, answers: [], people: most ? peopleOf(state) : null, ...(most && Array.isArray(q.settle?.of) ? { between: true as const } : {}), result: null });
    if (most) states.set(r.league_id, state);
  }
  if (!games.size) return [];
  const list = [...games.values()];
  const { rows: answers } = await pool.query(
    `SELECT a.league_id, a.question, a.answer, m.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who
       FROM game_answers a
       JOIN unnest($1::uuid[], $2::int[], $3::text[]) AS w(league_id, episode, question) ON a.league_id = w.league_id AND a.episode = w.episode AND a.question = w.question
       JOIN league_memberships m ON m.league_id = a.league_id AND m.player_id = a.player_id
       JOIN "user" u ON u.id = m.user_id
      ORDER BY a.created_at`,
    [list.map((g) => g.leagueId), list.map((g) => g.episode), list.map((g) => g.id)]
  );
  const byLeague = new Map(list.map((g) => [g.leagueId, g]));
  for (const a of answers) {
    const g = byLeague.get(a.league_id);
    const v = typeof a.answer === "string" ? a.answer : Array.isArray(a.answer) && typeof a.answer[0] === "string" ? a.answer[0] : null;
    if (g && v && !g.answers.some((p) => p.userId === a.user_id)) g.answers.push({ userId: a.user_id, name: a.who, answer: v });
  }
  // A most's answers (the game's castaways) and its result said as the plates name the people: their provider ids.
  await Promise.all(
    list
      .filter((g) => states.has(g.leagueId))
      .map(async (g) => {
        const state = states.get(g.leagueId)!;
        const result = g.begun ? await mostResult(state, g.episode) : null;
        const ids = g.id.startsWith("line.") ? [] : [...g.answers.map((p) => p.answer), ...(result?.right ?? []), ...(result?.sat ?? [])].filter((x) => !PERSON_ID.test(x));
        const keys = ids.length ? await providerIdsOf(state, g.seasonId, ids) : new Map<string, string>();
        g.answers = g.answers.map((p) => ({ ...p, answer: keys.get(p.answer) ?? p.answer }));
        g.result = result ? { right: result.right.map((x) => keys.get(x) ?? x), value: result.value, ...(result.sat ? { sat: result.sat.map((x) => keys.get(x) ?? x) } : {}) } : null;
      })
  );
  return list;
}

/** The offer for a question id on a game, as the server builds it: from the game's line (or the line the screen showed), its teams
 *  and, for a most, who it's between (`most`: mostNow). */
async function offerFor(league: string, event: string, id: string, pair: [string, string], line: unknown, most: MostFacts | null): Promise<GameAsk | null> {
  const { rows } = await pool.query("SELECT odds FROM sports_events WHERE league = $1 AND event_id = $2 AND odds IS NOT NULL ORDER BY updated_at DESC LIMIT 1", [league, event]);
  const shown = typeof line === "number" && Number.isFinite(line) && line > 0 && Math.abs(line * 2 - Math.round(line * 2)) < 1e-9 && !Number.isInteger(line) ? line : null;
  const total = shown !== null ? moreThan(shown) : ((rows[0]?.odds as { overUnder?: number } | undefined)?.overUnder ?? null);
  const offers = gameAsks(league, {
    sides: [
      { id: pair[0], name: pair[0] },
      { id: pair[1], name: pair[1] },
    ],
    total,
    most: most ? [{ ...most, words: pluralOf(league, most.stat), ...(most.line !== undefined && shown !== null ? { line: shown } : {}) }] : null,
  });
  return offers.find((o) => o.id === id) ?? null;
}

/** Your answer to one of the couch's questions on a game (null takes it back), starting the game on the first answer. */
export async function answerAsk(user: SessionUser, couchId: string, body: Record<string, unknown>, opts: Opts = {}): Promise<CouchAsk | null> {
  const league = typeof body.league === "string" ? body.league.toLowerCase() : "";
  const event = typeof body.event === "string" ? body.event : "";
  const team = typeof body.team === "string" ? body.team : "";
  const id = typeof body.id === "string" ? body.id : "";
  if (!LEAGUE.test(league) || !ID.test(event) || !ID.test(team) || !ASK_ID.test(id)) throw new HttpError(400, "Say which game and question: { league, event, team, id }");
  const answer = body.answer === null ? null : typeof body.answer === "string" && ANSWER.test(body.answer) ? body.answer : undefined;
  if (answer === undefined) throw new HttpError(400, "answer: one of the question's answers, or null to take it back");
  const one = id.startsWith("line.");
  const most = one || id.startsWith("most.");
  if (most && !one && answer !== null && !PERSON_ID.test(answer)) throw new HttpError(400, "Pick one of the two players");
  // The two the screen showed, and what it asked of them: never who it's between, only whether they still are (one ruled out since, or
  // someone on the couch started it with others): a tap on a plate is never kept against someone the person didn't see.
  const shown = most && answer !== null && Array.isArray(body.people) ? body.people : null;
  const asShown = (two: AskPerson[] | null | undefined, ask: string | undefined) => {
    if (shown && !(two && two.length === shown.length && two.every((p) => shown.includes(p.id)) && (typeof body.ask !== "string" || body.ask === ask))) throw new HttpError(409, one ? "The number changed: look again" : "The two players changed: look again");
  };
  await requireCouch(user, couchId);
  const now = opts.now ?? new Date();

  const finals = await finalsOf(league, [team], opts.providers);
  const pair = finals.get(event)?.teams;
  if (!pair) throw new HttpError(404, "That game isn't on their schedule");

  const lock = `ask:${couchId}:${event}:${id}`;
  const client = await pool.connect();
  let game: CouchAsk | null = null;
  // A most's answer as the game holds it: the castaway the season's cast links to the leader's provider id.
  let person: string | null = null;
  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [lock]);
    game = (await couchAsks(couchId, league, event, now)).find((g) => g.id === id) ?? null;
    if (!game && answer === null) return null;
    let fresh = false;
    if (!game) {
      // A most's two people as the screen's read has them now (never the phone's word), kept on the game once it's made.
      const going = most ? await mostNow(league, event, id.slice(5), one, pair, opts) : null;
      const people = going?.people ?? null;
      const offer = await offerFor(league, event, id, pair, body.line, going);
      if (most) asShown(people, offer?.ask);
      if (most && !people) throw new HttpError(409, "Nobody's known for that on this game now");
      const spec = offer ? askSpec(league, offer) : null;
      if (!offer || !spec) throw new HttpError(400, "That question isn't one on this game");
      if (offer.shape === "side" && !pair.includes(answer!)) throw new HttpError(400, "Pick one of the game's two teams");
      if (offer.shape === "yesNo" && answer !== "over" && answer !== "under") throw new HttpError(400, "Say over or under");
      if (offer.shape === "person" && !offer.answers.some((x) => x.value === answer)) throw new HttpError(400, "Pick one of the two players");
      const started = await startSport(user, couchId, { league, team, games: [event], game: "ask", name: offer.name, tell: false, only: true }, { ...opts, ask: { spec, name: offer.name } });
      if (people) {
        // Between the two alone, each one's castaway beside them: who can be answered, on the game's own page too.
        const cast = going?.between ? await Promise.all(people.map((p) => castawayOf(started.leagueId, started.seasonId, p.id))) : null;
        await withLeagueLock(started.leagueId, (s) => {
          (s.settings as unknown as { askPeople?: (AskPerson & { castaway?: string | null })[] }).askPeople = cast ? people.map((p, i) => ({ ...p, castaway: cast[i] })) : people;
        });
      }
      const { rows } = await pool.query("SELECT episode, starts_at FROM season_events WHERE season_id = $1 AND event_id = $2 LIMIT 1", [started.seasonId, event]);
      const at = rows[0]?.starts_at ? new Date(rows[0].starts_at).toISOString() : null;
      game = { id, event, leagueId: started.leagueId, seasonId: started.seasonId, episode: rows[0]?.episode ?? 1, at, begun: false, ask: offer.ask, line: offer.line, answers: [], people, ...(going?.between ? { between: true as const } : {}), result: null };
      fresh = true;
    } else if (most && answer !== null && game.people) {
      asShown(game.people, game.ask);
      if (one ? answer !== "over" && answer !== "under" : !game.people.some((p) => p.id === answer)) throw new HttpError(400, one ? "Say over or under" : "Pick one of the two players");
    }
    if (game.begun) throw new HttpError(409, `It's started: picks closed at ${startWord(league)}`);
    if (most && !one && answer !== null) {
      person = await castawayOf(game.leagueId, game.seasonId, answer);
      if (!person) {
        // A game just started for an answer it can't hold goes again, as a take-back of the only answer takes it.
        if (fresh) await deleteLeague(user, { leagueId: game.leagueId, gameName: game.ask, couchId, seasonId: game.seasonId, text: `${personName(user)}'s answer couldn't be kept, so the game went` });
        throw new HttpError(409, "That player isn't in this game's people yet: try again in a minute");
      }
    }
    const { rows: member } = await pool.query("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [game.leagueId, user.id]);
    // Nothing of yours to take back in a game you're not in.
    if (!member.length && answer === null) return game;
    if (!member.length) await joinGame(user, couchId, game.leagueId, {});
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext($1))", [lock]).catch(() => undefined);
    client.release();
  }
  await answerQuestions(user, game.seasonId, game.leagueId, { episode: game.episode, answers: { [id]: person ?? answer } }, now);
  let after = (await couchAsks(couchId, league, event, now)).find((g) => g.id === id) ?? null;
  // A take-back undoes the tap whole (as a call's does): you're out of the game, and a game nobody's answering is gone (restorable,
  // as any deleted game is). Nobody's told: it was quiet to start with.
  if (answer === null && after && !after.answers.some((p) => p.userId === user.id)) {
    if (!after.answers.length) {
      await deleteLeague(user, { leagueId: game.leagueId, gameName: after.ask, couchId, seasonId: game.seasonId, text: `${personName(user)} took back the only answer, so the game went` });
      return null;
    }
    await stepOut(user, game.leagueId, after.answers[0].userId, `${personName(user)} took back their answer`);
    after = (await couchAsks(couchId, league, event, now)).find((g) => g.id === id) ?? null;
  }
  return after;
}
