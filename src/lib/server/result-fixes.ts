import type { PoolClient } from "pg";
import { calledOf } from "@/lib/game/cast-name.js";
import { toldOf, type FixMoved, type FixSeat, type Names } from "@/lib/game/fix-words";
import StateLogic from "@/lib/game/state-logic.js";
import { buildQuestion, makeClaims } from "@/lib/game/formats/answer-codes.js";
import { calledIn, whoIs } from "@/lib/game/formats/cast-listed.js";
import { storedNames } from "@/lib/game/formats/rulebook-entry.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { claimsOf, claimWords, couchesAgree, fixPrompt, handOf, isExit, isGroup, readFixAnswer, saysTheSame, settleClaims, writesOf, type ClaimAnswer, type FixChange, type FixState, type FixVerb } from "@/lib/game/result-fix";
import { askedAs } from "@/lib/game/show-asked.js";
import { pagesFor } from "@/lib/game/sources/index.js";
import type { LeagueState } from "@/lib/game/types";
import { seasonFormat } from "@db/season-rule-changes.js";
import { createAsk, serverRand, type Ask, type Book } from "./ai-asks";
import { saveBrief } from "./ai-briefs";
import { askBot } from "./ask-bot";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import type { SubmittedFact } from "./community-results";
import { requireCouch } from "./couches";
import { fillPeople, HttpError, pool, tx } from "./db";
import { logDesk } from "./desk";
import { seasonGroups } from "./desk-facts";
import { undoDesk } from "./desk-undo";
import { botAvailable, mayFill } from "./episode-recaps";
import { changeHere, ruleHere, storedOf, type HereFix } from "./fix-here";
import { CHANGED_SINCE, heldOn, undoOf, writeFix } from "./fix-write";
import { seenThrough } from "./guard";
import { leagueStates, readStates } from "./league-states";
import type { ScoreBook } from "./live-results";
import { notifyFixSettled, notifyOpinion } from "./push-events";
import { leftOutOfBroadcasts } from "./push-targets";
import { overBook, shapesOf } from "./score-it";
import { syncLeagueDecisions, syncSeasonLeagues } from "./season-decisions";
import { games } from "./show-space";
import { TELL_HOLD_MS } from "./start-spec";
import { refuseTestPlayer } from "./test-players";
import { sharedIsnt } from "./newcomers";

// A fix to an episode's results, from a show's Episodes tab (docs/PLAN-episodes-tab.md part 2; the user, 2026-12-21: "ease of viewing data
// and corrections (add, remove, modify, maybe even an ask for a second opinion to change something)"). Anyone who has seen the episode sends
// one: what comes out and what goes in. It's a row of its own (result_fixes) and never a score: settling one writes the season's results
// (fix-write.ts, as the desk does) and every game follows by the one season sync.
//
//   tryFix        what it would do to each game, on the real tables and rolled back
//   sendFix       filed; our bot is asked once it's answered (checkFix). `hand`: whoever runs the season settles it now
//   checkFix      our bot, each thing a yes-or-no question; what it agrees with goes in, what it doesn't stays and says why
//   fixByLink     the same questions carried to ChatGPT by whoever asks (ai-asks.ts); landFix reads the address that comes home (/r)
//   settleFix     the write, its line in the desk's History, the sync, and what it moved in each game
//   overrule      whoever runs the season, either way; fixHere: in one couch's games only (fix-here.ts)
//   askOpinion    someone on the couch asked what they saw; only their answer
//   tellFix       a settled one told, once, to whoever sent it and whoever it moved (part 3; push-events.ts notifyFixSettled);
//                 fixNews: the same on Tonight, for whoever's points it changed
//
// Who settles by hand (result-fix.ts handOf): a site admin for everyone; whoever runs a game, for everyone while theirs is the only couch
// playing the season, else for their own games at once and as one couch's word until a second couch, or the bot, agrees.

/** How long one go of the bot's may take, and how long until it's tried again (three times at most). */
const ASK_MS = 5 * 60_000;
const AGAIN_MS = 10 * 60_000;
const TRIES = 3;
/** Fixes one person may have being checked at once: each is an ask of the bot. */
const OPEN_MAX = 10;

interface FixRow {
  id: string;
  season_id: string;
  episode_number: number;
  verb: FixVerb;
  about: { type: string; names: string[] };
  takes: FixChange[];
  puts: FixChange[];
  note: string | null;
  link: string | null;
  state: FixState;
  settled_how: "bot" | "link" | "hand" | null;
  settled_by: string | null;
  settled_at: Date | null;
  why: string | null;
  pages: string[];
  sure: boolean | null;
  done: { takes: FixChange[]; puts: FixChange[] } | null;
  moved: FixMoved | null;
  change_id: string | null;
  asked_at: Date | null;
  asking_until: Date | null;
  tries: number;
  created_at: Date;
}

export interface FixPerson {
  id: string | null;
  name: string | null;
  you: boolean;
}
export interface FixView {
  id: string;
  ep: number;
  verb: FixVerb;
  about: { type: string; names: string[] };
  takes: FixChange[];
  puts: FixChange[];
  /** What was written of it, once it's fixed. */
  done: { takes: FixChange[]; puts: FixChange[] } | null;
  state: FixState;
  how: "bot" | "link" | "hand" | null;
  /** Whoever sent it, first to last; someone on another couch has no name here. */
  by: FixPerson[];
  settledBy: FixPerson | null;
  /** The bot has it now; or nobody does (it's away: ask ChatGPT, or settle it by hand). */
  asking: boolean;
  why: string | null;
  /** Being checked: the pages it's reading. Settled: the pages it read. */
  pages: string[];
  sure: boolean | null;
  moved: Outcome | null;
  at: string;
  settledAt: string | null;
  /** Settled in the last days: still said on the page. */
  fresh: boolean;
  /** Fixed, and one of its results was changed again since, by a change that stands: it isn't put back before that one is. */
  later: boolean;
}
export interface OpinionView {
  id: string;
  ep: number;
  type: string;
  name: string;
  from: FixPerson;
  who: FixPerson;
  answer: "yes" | "no" | "unsure" | null;
  words: string | null;
}
export interface FixesRead {
  fixes: FixView[];
  opinions: OpinionView[];
  /** Whose games you'd settle by hand, and the games of yours you could change alone. */
  hand: "everyone" | "couch" | null;
  runs: { id: string; name: string }[];
  /** Your games here (everyone's, for someone who only watches) that score by what happens in an episode: what a result is worth is said for each. */
  scoring: { id: string; name: string }[];
  /** Our bot is there to ask. */
  bot: boolean;
}

/** What a fix does to the games: each player whose points move, and whose place. */
export interface Outcome {
  games: { id: string; name: string; players: { name: string; you: boolean; delta: number }[] }[];
  places: { game: string; name: string; you: boolean; from: number; to: number }[];
  /** Games it reaches that score outside the episode's points, which a try can't price. */
  also: string[];
  /** Each person's night in your game, before and after. */
  turns: { name: string; was: number; now: number }[];
}

const round = (n: number) => Math.round(n * 100) / 100;
const FIRST = `left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15)`;

// ---------- what a fix says, read against the season ----------

export interface FixBody {
  episode?: unknown;
  verb?: unknown;
  about?: unknown;
  takes?: unknown;
  puts?: unknown;
  note?: unknown;
  link?: unknown;
}
interface Resolved {
  episode: number;
  verb: FixVerb;
  about: { type: string; names: string[] };
  takes: FixChange[];
  puts: FixChange[];
  note: string | null;
  link: string | null;
  exileType: string | null;
  postMerge: boolean;
}

const VERBS = new Set<FixVerb>(["person", "moment", "another", "remove", "add", "check"]);
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const listOf = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object") : []).slice(0, 60);

/** The moment exile is, in a rulebook: stored as a kind of result of its own (episode-record.ts). */
function exileIn(book: NonNullable<ScoreBook>): string | null {
  const exile = momentsFor(book.blocks as Parameters<typeof momentsFor>[0]).find((x) => x.exile);
  return exile ? ((book.aliases as { events?: Record<string, string> } | null)?.events?.[exile.id] ?? exile.id) : null;
}
const exileTypeOf = async (seasonId: string) => exileIn(await overBook(seasonId, Infinity));

type Db = PoolClient | typeof pool;
interface LiveRow {
  id: string;
  name: string;
  type: string;
  kind: string;
  post_merge: boolean | null;
  sources: string[] | null;
}
/** The episode's results in the games, typed as a fix says them. */
async function liveOf(db: Db, seasonId: string, episode: number, exileType: string | null): Promise<LiveRow[]> {
  const { rows } = await db.query<{ id: string; kind: string; name: string; event: string; method: string | null; post_merge: boolean | null; sources: string[] | null }>(
    `SELECT id, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'eventType', event_type, '') AS event, COALESCE(applied->>'method', method) AS method, post_merge, sources
       FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted'`,
    [seasonId, episode]
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    type: r.kind === "elimination" ? `out:${r.method ?? ""}` : r.kind === "group" ? `group:${r.method ?? ""}` : r.kind === "exiled" ? (exileType ?? "exiled") : r.kind === "event" ? r.event : r.kind,
    post_merge: r.post_merge,
    sources: r.sources,
  }));
}

/** A fix as sent, checked against the season: whose results they are, that everyone is in the cast and every moment is the show's. `here`: for
 *  one couch's games only, where a result of their own may come out too. */
async function resolve(seasonId: string, body: FixBody, o: { here?: boolean } = {}): Promise<Resolved> {
  const episode = Number(body.episode);
  if (!Number.isInteger(episode) || episode < 1) throw new HttpError(400, "Which episode?");
  const verb = body.verb as FixVerb;
  if (!VERBS.has(verb)) throw new HttpError(400, "What's wrong with it?");
  const [cast, format, groups, book] = await Promise.all([
    castOf(seasonId),
    seasonFormat(pool, seasonId, { episode }) as Promise<{ data: { events: { id: string; implied?: boolean }[]; exitMethods: string[] } }>,
    seasonGroups(seasonId),
    overBook(seasonId, episode),
  ]);
  const exileType = exileIn(book);
  const live = await liveOf(pool, seasonId, episode, exileType);
  const canonical = new Map(cast.map((c) => [c.name.toLowerCase(), c.name]));
  // Whoever it says, by their name or by what the show calls them ("Kilby").
  const who = (said: unknown) => (typeof said === "string" ? (canonical.get(said.trim().toLowerCase()) ?? whoIs(said, cast.map((c) => c.name), calledIn(cast))) : null);
  // Whatever the page lists, which is the season's rulebook's (episodeShapes), and what the format its research asks by has besides: a rulebook
  // can name moments the format hasn't got (Survivor 51's lost votes, its Shots in the Dark), and research files those all the same.
  const named = storedNames(book.blocks as RulebookBlocks, book.aliases);
  const derived = new Set(format.data.events.filter((e) => e.implied).map((e) => e.id));
  const events = new Set([...format.data.events.map((e) => e.id), ...named.moments].filter((id) => !derived.has(id)));
  const as = (v: unknown) => (typeof v === "string" && groups.includes(v) ? { as: v } : {});
  const takes: FixChange[] = [];
  for (const t of listOf(body.takes)) {
    const id = String(t.id ?? "");
    if (id.startsWith("own:")) {
      if (!o.here) throw new HttpError(409, "Only your game has that one, so it's changed only there.");
      if (typeof t.name === "string" && typeof t.type === "string") takes.push({ id, name: t.name, type: t.type });
      continue;
    }
    const row = live.find((r) => r.id === id);
    // One a ruling keeps in this game isn't in the season's any more: named by what the game shows.
    if (!row && o.here && isUuid(id) && typeof t.name === "string" && typeof t.type === "string") takes.push({ id, name: t.name, type: t.type });
    else if (!row) throw new HttpError(409, "That's changed since. This is how it stands now.");
    else if (!takes.some((x) => x.id === id)) takes.push({ id, name: row.name, type: row.type, ...as(t.as) });
  }
  const puts: FixChange[] = [];
  for (const p of listOf(body.puts)) {
    const name = who(p.name);
    if (!name) throw new HttpError(400, `${typeof p.name === "string" ? p.name : "That person"} isn't in this season's cast`);
    let type = String(p.type ?? "");
    if (isExit(type)) {
      const said = type.slice(4).toLowerCase();
      const way = format.data.exitMethods.find((m) => m.toLowerCase() === said) ?? named.ways.get(said);
      if (!way) throw new HttpError(400, "That isn't a way to leave this show");
      type = `out:${way}`;
    } else if (isGroup(type)) {
      if (!groups.includes(type.slice(6))) throw new HttpError(400, "That isn't one of this season's groups");
    } else if (type !== exileType && !events.has(type)) throw new HttpError(400, derived.has(type) ? "The games work that one out from how they left. Put that in instead." : "That isn't one of this show's moments");
    const there = live.some((r) => r.type === type && r.name.toLowerCase() === name.toLowerCase());
    if ((!there || o.here) && !puts.some((x) => x.name === name && x.type === type)) puts.push({ name, type, ...as(p.as) });
  }
  const about = (body.about ?? {}) as { type?: unknown; names?: unknown };
  const names = [...takes, ...puts].map((x) => x.name);
  const link = text(body.link, 500);
  if (link && !/^https?:\/\//i.test(link)) throw new HttpError(400, "A link starts with https://");
  if (!takes.length && !puts.length) throw new HttpError(409, "That's how it is already");
  if (verb === "check" && puts.length) throw new HttpError(400, "Checking it again changes nothing by itself");
  return {
    episode,
    verb,
    about: { type: text(about.type, 120) ?? (takes[0] ?? puts[0]).type, names: (Array.isArray(about.names) ? about.names.filter((x): x is string => typeof x === "string") : names).slice(0, 60) },
    takes,
    puts,
    note: text(body.note, 500),
    link,
    exileType,
    postMerge: live.some((r) => r.post_merge),
  };
}

/** What a fix writes on the season's results as they are now. */
async function planOf(db: Db, seasonId: string, episode: number, takes: FixChange[], puts: FixChange[], exileType: string | null) {
  const live = await liveOf(db, seasonId, episode, exileType);
  const w = writesOf(takes, puts, live);
  // "Nobody went home" comes out with whoever did.
  const nobody = w.add.some((p) => isExit(p.type)) ? live.filter((r) => r.kind === "noexit").map((r) => r.id) : [];
  const postMerge = live.some((r) => r.post_merge);
  const add: SubmittedFact[] = w.add.map((p) => {
    const f = storedOf(p, exileType);
    return { kind: f.kind, castawayName: f.name, eventType: f.eventType || null, method: f.method || null, postMerge, confidence: "high" };
  });
  return { add, remove: [...w.remove, ...nobody], change: w.change.map((c) => ({ id: c.id, method: storedOf(c.to, exileType).method })) };
}

// ---------- who's asking ----------

interface Asker {
  /** Your games here that aren't archived; and the ones you run. */
  here: { id: string; name: string; yours: boolean }[];
  runs: { id: string; name: string }[];
  hand: "everyone" | "couch" | null;
}
async function askerOf(user: SessionUser, seasonId: string, couchId: string | null): Promise<Asker> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  // Side by side, the door's own answer first.
  const asked = Promise.all([
    games(user.id, couchId ? { couchIds: [couchId], seasonId } : { mine: true, seasonId }),
    // A test couch (retired 2026-10-31; its rows may stand: BACKLOG 36) mimics a real one's games: never a couch of its own here.
    pool.query<{ n: number }>(
      `SELECT count(DISTINCT COALESCE(l.couch_id::text, l.id::text))::int AS n FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId'
         JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        WHERE ss.id = $1 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = '' AND NOT EXISTS (SELECT 1 FROM test_couches t WHERE t.couch_id = l.couch_id)`,
      [seasonId]
    ),
  ]);
  asked.catch(() => {}); // awaited below
  if (couchId) await requireCouch(user, couchId);
  else await mayFill(user.id, seasonId);
  const [every, { rows }] = await asked;
  const list = every.filter((g) => !g.archived && !g.liveCall);
  const admin = isSuperAdminUser(user);
  const runs = list.filter((g) => g.yourRole === "commissioner" || g.yourRole === "admin").map((g) => ({ id: g.leagueId, name: g.name }));
  return { here: list.map((g) => ({ id: g.leagueId, name: g.name, yours: !!g.yourRole })), runs, hand: handOf({ admin, runs: runs.length > 0, couches: rows[0].n }) };
}

/** Someone who has seen the episode, and may speak about it. */
async function mustHaveSeen(user: SessionUser, seasonId: string, episode: number): Promise<void> {
  await refuseTestPlayer(user.id, "fix results");
  await sharedIsnt(user.id, seasonId);
  if ((await seenThrough(user.id, seasonId)) < episode) throw new HttpError(403, `Reveal Episode ${episode} first`);
}
/** The same of a fix as it's sent, before it's read against the results (resolve): to someone behind, "That's how it is already" would say their
 *  guess was right. */
async function mustHaveSeenIts(user: SessionUser, seasonId: string, body: FixBody): Promise<void> {
  const episode = Number(body.episode);
  if (!Number.isInteger(episode) || episode < 1) throw new HttpError(400, "Which episode?");
  await mustHaveSeen(user, seasonId, episode);
}

// ---------- what it would do ----------

/** Where a game stands: each player's points, and their place as the game itself ranks them (matchups won, a streak: rankKey, as its table
 *  does), those level sharing one. */
interface Standing {
  points: Map<string, number>;
  places: Map<string, number>;
}
function standingOf(s: LeagueState): Standing {
  const rows = StateLogic.computeScores(s).map((r) => ({ id: r.playerId, total: round(Number(r.total)), key: StateLogic.rankKey(s, r) }));
  const ahead = (a: number[], b: number[]) => StateLogic.PickEmScoringStrategy.compareKeys(a, b) > 0;
  return { points: new Map(rows.map((r) => [r.id, r.total])), places: new Map(rows.map((r) => [r.id, 1 + rows.filter((x) => ahead(x.key, r.key)).length])) };
}
/** Games whose points come from outside the episode's (Weekly Calls, bingo): a try says they're reached, never by how much. */
const outside = (s: LeagueState) => ["answers", "lines", "squares"].includes(String((StateLogic.piecesOf(s) as { scores?: string } | null)?.scores));

/** Someone's night in a game: every point the episode's moments gave them. */
function nightIn(s: LeagueState, episode: number, name: string): number {
  const A = StateLogic.ActiveRosterLogic;
  const e = s.episodes.find((x) => x.number === episode);
  const id = s.castaways.find((c) => c.name === name)?.id;
  if (!e || !id) return 0;
  return round(A.episodeEvents(s, e).filter((ev) => ev.castawayId === id).reduce((t, ev) => t + A.eventPoints(s, ev, episode), 0));
}

/**
 * What a fix would do to every game of yours here (everyone's on the couch, for someone who only watches), before it's sent: written to the
 * real tables, each game brought in line, read, and rolled back. `only`: changed in these games alone, as a house ruling.
 */
export async function tryFix(user: SessionUser, seasonId: string, couchId: string | null, body: FixBody & { only?: unknown }): Promise<Outcome> {
  const who = await askerOf(user, seasonId, couchId);
  const only = Array.isArray(body.only) ? who.runs.filter((g) => (body.only as unknown[]).includes(g.id)) : null;
  if (only && !only.length) throw new HttpError(403, "Only whoever runs a game can change it there");
  await mustHaveSeenIts(user, seasonId, body);
  const fix = await resolve(seasonId, body, { here: !!only });
  const mine = who.here.filter((g) => g.yours);
  const list = only ?? (mine.length ? mine : who.here);
  const { rows: seats } = await pool.query<{ league_id: string; player_id: string }>("SELECT league_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2 AND player_id IS NOT NULL", [list.map((g) => g.id), user.id]);
  const seat = new Map(seats.map((s) => [s.league_id, s.player_id]));
  const out: Outcome = { games: [], places: [], also: [], turns: [] };
  if (!list.length) return out;
  const states = await leagueStates(list.map((g) => g.id));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ready: { id: string; name: string; state: LeagueState; was: Standing; nights: Map<string, number> }[] = [];
    const names = [...new Set([...fix.takes, ...fix.puts].map((c) => c.name))];
    for (const g of list) {
      const stored = states.get(g.id);
      if (!stored) continue;
      const state = StateLogic.migrateLeagueState(stored) as LeagueState;
      await fillPeople(client, state);
      // As it would be with everything revealed: an episode a game hasn't reached still counts when it does.
      delete (state.settings as { revealedThroughEpisode?: number }).revealedThroughEpisode;
      await syncLeagueDecisions(client, g.id, state, { noCorrections: true });
      ready.push({ ...g, state, was: standingOf(state), nights: new Map(names.map((n) => [n, nightIn(state, fix.episode, n)])) });
    }
    if (!only) {
      const plan = await planOf(client, seasonId, fix.episode, fix.takes, fix.puts, fix.exileType);
      const w = await writeFix(client, { seasonId, episode: fix.episode, ...plan, by: null, sender: { userId: user.id, couchId }, provenance: { via: "try" } });
      // With its line, which each game reads to know this from the results coming in (season-decisions.ts).
      await logDesk(client, { entity: "season", entityId: seasonId, action: "episode", text: "", undo: { ...undoOf(w), fixId: "try" }, userId: null });
    }
    for (const g of ready) {
      if (only) await ruleHere(client, g.id, g.state, hereOf(seasonId, fix), user.id);
      else await syncLeagueDecisions(client, g.id, g.state, { noCorrections: true });
      const now = standingOf(g.state);
      const you = seat.get(g.id);
      const players = g.state.players.map((p) => ({ name: p.name, you: p.id === you, delta: round((now.points.get(p.id) ?? 0) - (g.was.points.get(p.id) ?? 0)) })).filter((p) => p.delta);
      if (players.length) out.games.push({ id: g.id, name: g.name, players: players.sort((a, b) => Number(b.you) - Number(a.you) || b.delta - a.delta) });
      else if (outside(g.state)) out.also.push(g.name);
      for (const p of g.state.players) {
        const [from, to] = [g.was.places.get(p.id), now.places.get(p.id)];
        if (from && to && from !== to) out.places.push({ game: g.name, name: p.name, you: p.id === you, from, to });
      }
    }
    // Your game's numbers on their faces, the ones the page will turn.
    const shown = ready.find((g) => StateLogic.piecesOf(g.state).scores === "moments");
    if (shown && mine.length && names.length <= 4) out.turns = names.map((name) => ({ name, was: shown.nights.get(name) ?? 0, now: nightIn(shown.state, fix.episode, name) })).filter((t) => t.was !== t.now);
    return out;
  } finally {
    await client.query("ROLLBACK").catch(() => undefined);
    client.release();
  }
}

const hereOf = (seasonId: string, f: Resolved): HereFix => ({ seasonId, episode: f.episode, takes: f.takes, puts: f.puts, exileType: f.exileType, postMerge: f.postMerge });

// ---------- sending one ----------

/** Files a fix, or joins one that already says it. `hand`: settled now by whoever runs the season (as far as their word goes). Answers its id
 *  and whether our bot is to be asked (the route does, once it has answered). */
export async function sendFix(user: SessionUser, seasonId: string, couchId: string | null, body: FixBody & { hand?: unknown }): Promise<{ id: string; ask: boolean; joined: boolean; batch: string | null }> {
  const who = await askerOf(user, seasonId, couchId);
  await mustHaveSeenIts(user, seasonId, body);
  const fix = await resolve(seasonId, body);
  const hand = body.hand === true;
  if (hand && !who.hand) throw new HttpError(403, "Whoever runs the season settles it by hand");
  if (hand && fix.verb === "check") throw new HttpError(400, "There's nothing to settle: say what it was");
  const { id, joined } = await tx(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`fixes:${seasonId}:${fix.episode}`]);
    const { rows: open } = await client.query<FixRow>("SELECT * FROM result_fixes WHERE season_id = $1 AND episode_number = $2 AND state = 'checking' ORDER BY created_at", [seasonId, fix.episode]);
    const same = open.find((f) => (f.verb === "check") === (fix.verb === "check") && saysTheSame(fix, f));
    let fixId = same?.id;
    if (!fixId) {
      const { rows: mine } = await client.query<{ n: number }>("SELECT count(*)::int AS n FROM result_fixes f JOIN result_fix_people p ON p.fix_id = f.id WHERE p.user_id = $1 AND f.state = 'checking'", [user.id]);
      if (mine[0].n >= OPEN_MAX) throw new HttpError(429, "Ten of yours are being checked already. Send this one once they're back.");
      const { rows: read } = await client.query<{ url: string }>(
        `SELECT DISTINCT u AS url FROM season_decisions d, unnest(d.sources) AS u WHERE d.season_id = $1 AND d.episode_number = $2 AND d.status = 'accepted'
            AND (d.id = ANY($3::uuid[]) OR COALESCE(d.applied->>'eventType', d.event_type) = ANY($4::text[]) OR (d.kind = 'elimination' AND $5))`,
        [seasonId, fix.episode, fix.takes.map((t) => t.id), [fix.about.type, ...fix.puts.map((p) => p.type)], isExit(fix.about.type) || fix.puts.some((p) => isExit(p.type))]
      );
      const pages = [...(fix.link ? [fix.link] : []), ...read.map((r) => r.url)].slice(0, 12);
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO result_fixes (season_id, episode_number, verb, about, takes, puts, note, link, pages) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7, $8, $9::jsonb) RETURNING id`,
        [seasonId, fix.episode, fix.verb, JSON.stringify(fix.about), JSON.stringify(fix.takes), JSON.stringify(fix.puts), fix.note, fix.link, JSON.stringify(pages)]
      );
      fixId = rows[0].id;
    }
    await client.query(
      `INSERT INTO result_fix_people (fix_id, user_id, couch_id, by_hand) VALUES ($1, $2, $3, $4)
       ON CONFLICT (fix_id, user_id) DO UPDATE SET by_hand = result_fix_people.by_hand OR EXCLUDED.by_hand, couch_id = COALESCE(EXCLUDED.couch_id, result_fix_people.couch_id)`,
      [fixId, user.id, couchId, hand]
    );
    return { id: fixId, joined: !!same };
  });
  let batch: string | null = null;
  if (hand) {
    if (who.hand === "couch") batch = (await changeHere(user, who.runs.map((g) => ({ leagueId: g.id, name: g.name })), hereOf(seasonId, fix))).batch;
    if (who.hand === "everyone" || (await handsAgree(id))) {
      await settleFix(id, { state: "fixed", takes: fix.takes, puts: fix.puts, how: "hand", by: user.id });
      return { id, ask: false, joined, batch };
    }
  }
  return { id, ask: true, joined, batch };
}

const handsAgree = async (id: string) => couchesAgree((await pool.query<{ couch_id: string | null; by_hand: boolean }>("SELECT couch_id, by_hand FROM result_fix_people WHERE fix_id = $1", [id])).rows.map((r) => ({ couchId: r.couch_id, byHand: r.by_hand })));

/** Changed only in one couch's games (or one of them), for good: a house ruling, never sent to be checked. */
export async function fixHere(user: SessionUser, seasonId: string, couchId: string | null, body: FixBody & { only?: unknown }): Promise<{ batch: string; games: number }> {
  const who = await askerOf(user, seasonId, couchId);
  const list = who.runs.filter((g) => !Array.isArray(body.only) || body.only.includes(g.id));
  if (!list.length) throw new HttpError(403, "Only whoever runs a game can change it there");
  await mustHaveSeenIts(user, seasonId, body);
  const fix = await resolve(seasonId, body, { here: true });
  if (fix.verb === "check") throw new HttpError(400, "Say what it was");
  return changeHere(user, list.map((g) => ({ leagueId: g.id, name: g.name })), hereOf(seasonId, fix));
}

// ---------- settling one ----------

interface Verdict {
  state: "fixed" | "kept";
  takes: FixChange[];
  puts: FixChange[];
  how: "bot" | "link" | "hand";
  /** Who decided it, by hand. */
  by: string | null;
  why?: string | null;
  pages?: string[];
  sure?: boolean;
}

/** Settles a fix once: what it says is written, the desk's History has it with its Undo, every game follows, and what each game's players
 *  gained or lost is kept on it. False when it was settled, or taken back, meanwhile. `from`: the states it may be settled from. */
export async function settleFix(id: string, v: Verdict, from: FixState[] = ["checking"]): Promise<boolean> {
  const { rows: found } = await pool.query<FixRow>("SELECT * FROM result_fixes WHERE id = $1", [id]);
  const f = found[0];
  if (!f) throw new HttpError(404, "That fix isn't here any more");
  const { rows: people } = await pool.query<{ user_id: string; couch_id: string | null; who: string | null }>(`SELECT p.user_id, p.couch_id, ${FIRST} AS who FROM result_fix_people p JOIN "user" u ON u.id = p.user_id WHERE p.fix_id = $1 ORDER BY p.at`, [id]);
  const close = (db: Db, state: FixState, more: { changeId?: string | null; done?: unknown } = {}) =>
    db.query(
      `UPDATE result_fixes SET state = $2, settled_how = $3, settled_by = $4, settled_at = now(), why = $5, pages = COALESCE($6::jsonb, pages), sure = $7, done = $8::jsonb, change_id = $9, asking_until = NULL WHERE id = $1 AND state = ANY($10::text[])`,
      [id, state, v.how, v.by, v.why ?? null, v.pages ? JSON.stringify(v.pages) : null, v.sure ?? true, more.done ? JSON.stringify(more.done) : null, more.changeId ?? null, from]
    );
  if (v.state === "kept") {
    const kept = ((await close(pool, "kept")).rowCount ?? 0) > 0;
    if (kept) await tellFix(id);
    return kept;
  }

  const leagues = await leaguesOn(f.season_id);
  const standings = async () => new Map([...(await readStates(leagues))].map(([lid, s]) => [lid, standingOf(s)]));
  const exileType = await exileTypeOf(f.season_id);
  const before = await standings();
  const at = Date.now();
  const wrote = await tx(async (client) => {
    const { rows } = await client.query<{ state: FixState }>("SELECT state FROM result_fixes WHERE id = $1 FOR UPDATE", [id]);
    if (!rows[0] || !from.includes(rows[0].state)) return null;
    const plan = await planOf(client, f.season_id, f.episode_number, v.takes, v.puts, exileType);
    const sender = { userId: people[0]?.user_id ?? null, couchId: people[0]?.couch_id ?? null };
    const w = await writeFix(client, { seasonId: f.season_id, episode: f.episode_number, ...plan, by: v.by, sender, provenance: { via: "fix", fix: id, how: v.how, pages: v.pages ?? [] }, pages: v.pages });
    const n = [plan.add.length && `${plan.add.length} added`, plan.remove.length && `${plan.remove.length} taken out`, plan.change.length && `${plan.change.length} changed`].filter(Boolean).join(", ");
    const settled = { bot: "our bot agreed", link: "ChatGPT agreed", hand: "by hand" }[v.how];
    const changeId = await logDesk(client, {
      entity: "season",
      entityId: f.season_id,
      action: "episode",
      text: `Episode ${f.episode_number} fixed from the Episodes tab: ${n || "nothing left to change"} · ${people[0]?.who ? `${people[0].who} sent it, ` : ""}${settled}`,
      after: { episode: f.episode_number },
      undo: { ...undoOf(w), quiet: false, at, recap: null, fixId: id },
      userId: v.by,
    });
    await close(client, "fixed", { changeId, done: { takes: v.takes, puts: v.puts } });
    // Whoever had flagged one of these results asked too: they hear of the fix, and not again of their flag (tellSettledFlags).
    const { rows: flagged } = await client.query<{ user_id: string }>("UPDATE fact_disputes SET told_at = now() WHERE decision_id = ANY($1::uuid[]) AND status = 'upheld' AND told_at IS NULL AND user_id IS NOT NULL RETURNING user_id", [w.list.map((x) => x.id)]);
    return { flagged: flagged.map((x) => x.user_id) };
  });
  if (!wrote) return false;
  // Quiet: the fix's own notice says it (tellFix), so "results changed" never says it twice.
  await syncSeasonLeagues(f.season_id, v.by, { quiet: true });
  const after = await standings();
  const moved: NonNullable<FixRow["moved"]> = {};
  for (const [lid, was] of before) {
    const now = after.get(lid);
    if (!now) continue;
    const points = Object.fromEntries([...now.points].map(([p, t]) => [p, round(t - (was.points.get(p) ?? 0))]).filter(([, d]) => d !== 0));
    const places = Object.fromEntries([...now.places].map(([p, to]) => [p, [was.places.get(p) ?? to, to]] as const).filter(([, [a, b]]) => a !== b));
    if (Object.keys(points).length || Object.keys(places).length) moved[lid] = { points, places } as (typeof moved)[string];
  }
  await pool.query("UPDATE result_fixes SET moved = $2::jsonb WHERE id = $1", [id, JSON.stringify(moved)]);
  await tellFix(id, wrote.flagged);
  return true;
}

/** Every game on the season that isn't put away. */
const leaguesOn = async (seasonId: string) =>
  (
    await pool.query<{ id: string }>(
      `SELECT l.id FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        WHERE ss.id = $1 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''`,
      [seasonId]
    )
  ).rows.map((l) => l.id);

// ---------- told (part 3) ----------

/** The season's people, each with what they go by. */
const castOf = async (seasonId: string) => (await pool.query<{ name: string; goesBy: string | null }>('SELECT name, goes_by AS "goesBy" FROM season_cast WHERE season_id = $1', [seasonId])).rows;

/** What to call this season's people and moments, in a notice. */
async function namesFor(seasonId: string, episode: number): Promise<Names> {
  const [cast, labels] = await Promise.all([castOf(seasonId), labelsOf(seasonId, episode)]);
  const by = new Map(cast.map((c) => [c.name, c]));
  // A tribe asked about by its name stays whole.
  return { call: (n) => (by.has(n) ? calledOf(by.get(n)) : n), label: (t) => labels[t] ?? t };
}

/** Tells a fix as it stands now: fixed or no change, to whoever sent it (`flagged`: or had flagged the same result) and anyone it moved; undone,
 *  to whoever had been told of it. Never throws: a fix is settled whether or not anyone hears. */
export async function tellFix(id: string, flagged: string[] = []): Promise<void> {
  try {
    const { rows } = await pool.query<FixRow>("SELECT * FROM result_fixes WHERE id = $1", [id]);
    const f = rows[0];
    if (!f || f.state === "checking") return;
    const back = f.state === "back";
    // What they were told before is out of date once they've settled it themselves.
    if (f.settled_by) await pool.query("DELETE FROM notifications WHERE user_id = $1 AND key = $2", [f.settled_by, `fix:${id}`]);
    const { rows: people } = await pool.query<{ user_id: string }>("SELECT user_id FROM result_fix_people WHERE fix_id = $1", [id]);
    const leagues = f.state === "kept" ? [] : await leaguesOn(f.season_id);
    const { rows: members } = leagues.length ? await pool.query<{ league_id: string; user_id: string; player_id: string | null }>("SELECT league_id, user_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[])", [leagues]) : { rows: [] };
    const moved = Object.keys(f.moved ?? {});
    const states = leagues.length && moved.length ? await readStates(moved) : new Map<string, LeagueState>();
    // Someone still catching up in a game hears nothing of it (as every broadcast: push-targets.ts).
    const seats: FixSeat[] = members.filter((m) => !leftOutOfBroadcasts(states.get(m.league_id) ?? null, m.player_id, true)).map((m) => ({ userId: m.user_id, leagueId: m.league_id, playerId: m.player_id }));
    let told = toldOf({ asked: [...people.map((p) => p.user_id), ...flagged], seats, moved: f.moved, settledBy: f.settled_by });
    if (back) {
      const { rows: had } = await pool.query<{ user_id: string }>("SELECT user_id FROM notifications WHERE key = $1", [`fix:${id}`]);
      told = told.filter((t) => had.some((h) => h.user_id === t.userId));
    }
    const { rows: named } = moved.length ? await pool.query<{ id: string; name: string }>("SELECT id, name FROM leagues WHERE id = ANY($1::uuid[])", [moved]) : { rows: [] };
    const gameName = new Map(named.map((l) => [l.id, l.name]));
    const games = seats.flatMap((s) => {
      const m = s.playerId ? f.moved?.[s.leagueId] : undefined;
      if (!m || (!m.points[s.playerId!] && !m.places[s.playerId!])) return [];
      const [d, p] = [m.points[s.playerId!] ?? 0, m.places[s.playerId!] ?? null];
      return [{ userId: s.userId, name: gameName.get(s.leagueId) ?? "Your game", points: back ? -d : d, place: p && back ? ([p[1], p[0]] as [number, number]) : p }];
    });
    const at = f.settled_at?.getTime();
    notifyFixSettled({
      id,
      seasonId: f.season_id,
      episode: f.episode_number,
      fix: { verb: f.verb, state: f.state, takes: f.takes, puts: f.puts, done: f.done, sure: f.sure, why: f.why },
      names: () => namesFor(f.season_id, f.episode_number),
      told,
      games,
      plays: new Set(members.filter((m) => m.player_id).map((m) => m.user_id)),
      // By hand, there's no check to catch a slip: put straight back, nobody hears of either.
      ...(f.settled_how === "hand" && !back
        ? { hold: { ms: TELL_HOLD_MS, still: async () => (await pool.query<{ state: string; settled_at: Date | null }>("SELECT state, settled_at FROM result_fixes WHERE id = $1", [id])).rows.some((r) => r.state === f.state && r.settled_at?.getTime() === at) } }
        : {}),
    });
  } catch (e) {
    console.error(`[fixes] telling ${id}:`, e);
  }
}

/** A fix that changed your points, for Tonight's quiet line: its episode, and by how much in each game here. */
export interface FixNews {
  ids: string[];
  ep: number;
  games: { name: string; points: number }[];
}
/** How long Tonight may still say it: a week, one episode to the next. */
const NEWS_DAYS = 7;
/** The newest episode you've seen where a fix moved your points in these games, however many fixes it took; null for none. Never one you
 *  settled yourself, nor one put right by hand on a season that's been over a week: that's the record set straight, not news, and each game's
 *  Recent changes has it. Most seasons have no fix at all, and stop at the first read. */
export async function fixNews(userId: string, seasonId: string, couchId: string | null): Promise<FixNews | null> {
  const { rows } = await pool.query<{ id: string; ep: number; moved: FixMoved }>(
    `SELECT id, episode_number AS ep, moved FROM result_fixes WHERE season_id = $1 AND state = 'fixed' AND settled_at > now() - interval '${NEWS_DAYS} days' AND settled_by IS DISTINCT FROM $2
        AND moved IS NOT NULL AND moved <> '{}'::jsonb
        AND NOT (settled_how IS NOT DISTINCT FROM 'hand' AND EXISTS (SELECT 1 FROM show_seasons ss WHERE ss.id = season_id AND ss.status = 'completed'
          AND COALESCE((SELECT max(se.air_at) FROM season_episodes se WHERE se.season_id = ss.id), '-infinity'::timestamptz) < now() - interval '${NEWS_DAYS} days'))
      ORDER BY settled_at DESC`,
    [seasonId, userId]
  );
  if (!rows.length) return null;
  const [seen, { rows: seats }] = await Promise.all([
    seenThrough(userId, seasonId),
    pool.query<{ id: string; name: string; player_id: string }>(
      `SELECT l.id, l.name, m.player_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id
        WHERE m.user_id = $1 AND m.player_id IS NOT NULL AND l.id = ANY($2::uuid[]) AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = '' AND ($3::uuid IS NULL OR l.couch_id = $3) ORDER BY l.name`,
      [userId, [...new Set(rows.flatMap((r) => Object.keys(r.moved)))], couchId]
    ),
  ]);
  const mine = rows.filter((r) => r.ep <= seen && seats.some((s) => r.moved[s.id]?.points[s.player_id]));
  if (!mine.length) return null;
  const here = mine.filter((r) => r.ep === mine[0].ep);
  const games = seats.map((s) => ({ name: s.name, points: round(here.reduce((t, r) => t + (r.moved[s.id]?.points[s.player_id] ?? 0), 0)) })).filter((g) => g.points);
  return games.length ? { ids: here.map((r) => r.id), ep: mine[0].ep, games: games.sort((a, b) => Math.abs(b.points) - Math.abs(a.points)) } : null;
}

// ---------- asking ----------

/** Each moment's words on an episode, by the show's rulebook (or its format's, where it has none). */
const labelsOf = async (seasonId: string, episode: number): Promise<Record<string, string>> => (await shapesOf(seasonId, episode, await overBook(seasonId, episode), true)).labels;

/** The questions a fix asks, in the show's own words and about its people as it calls them, with what to read first. */
async function questionOf(f: FixRow) {
  const { rows } = await pool.query<{ slug: string; name: string; listing: unknown; number: number }>("SELECT s.slug, s.name, s.listing, ss.season_number AS number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [f.season_id]);
  const s = rows[0];
  const [labels, cast] = await Promise.all([labelsOf(f.season_id, f.episode_number), castOf(f.season_id)]);
  const own = pagesFor({ name: s.name }, { season: s.number, episode: f.episode_number }) as { url: string; what?: string }[];
  return { show: askedAs(s), season: s.number, episode: f.episode_number, claims: claimsOf(f), label: (t: string) => labels[t] ?? t, called: calledIn(cast), own };
}

/** Our bot's go at a fix: asked, read and settled. Never throws; one that comes to nothing is tried again by the bot's clock (runDueFix). */
export async function checkFix(id: string, bot?: string, budgetMs = 240_000): Promise<void> {
  const { rows } = await pool.query<FixRow>(
    `UPDATE result_fixes SET asked_at = now(), asking_until = now() + $2 * interval '1 millisecond', tries = tries + 1
      WHERE id = $1 AND state = 'checking' AND tries < $3 AND (asking_until IS NULL OR asking_until < now()) RETURNING *`,
    [id, ASK_MS, TRIES]
  );
  const f = rows[0];
  if (!f) return;
  try {
    const q = await questionOf(f);
    const pages = [...new Set([...q.own.map((p) => p.url), ...f.pages])].slice(0, 12);
    const { rows: first } = await pool.query<{ user_id: string; couch_id: string | null }>("SELECT user_id, couch_id FROM result_fix_people WHERE fix_id = $1 ORDER BY at LIMIT 1", [id]);
    const { answer } = await askBot(fixPrompt({ ...q, pages, note: f.note }), { bot, budgetMs, priority: "now", use: { feature: "result-fix", seasonId: f.season_id, episode: f.episode_number, userId: first[0]?.user_id ?? null, couchId: first[0]?.couch_id ?? null, ref: `fix:${id}` } });
    const said = readFixAnswer(answer, q.claims);
    if (!said) throw new Error("its answer couldn't be read");
    await settleBy(f, said, "bot");
  } catch (e) {
    console.error(`[fixes] our bot couldn't check ${id}:`, e instanceof Error ? e.message : e);
    await pool.query("UPDATE result_fixes SET asking_until = NULL WHERE id = $1 AND state = 'checking'", [id]).catch(() => undefined);
  }
}

async function settleBy(f: FixRow, answers: ClaimAnswer[], how: "bot" | "link"): Promise<boolean> {
  const s = settleClaims(f, answers);
  return settleFix(f.id, { state: s.state, takes: s.takes, puts: s.puts, how, by: null, why: s.why, pages: s.pages.length ? s.pages : how === "bot" ? [] : undefined, sure: s.sure });
}

/** The earliest fix our bot owes another go, for its clock (cron/bot-research). */
export async function runDueFix(o: { bot?: string; budgetMs: number }): Promise<string | null> {
  if (o.budgetMs < 90_000) return null;
  const { rows } = await pool.query<{ id: string }>(
    `SELECT id FROM result_fixes WHERE state = 'checking' AND tries < $1 AND (asking_until IS NULL OR asking_until < now()) AND (asked_at IS NULL OR asked_at < now() - $2 * interval '1 millisecond') ORDER BY created_at LIMIT 1`,
    [TRIES, AGAIN_MS]
  );
  if (!rows[0]) return null;
  await checkFix(rows[0].id, o.bot, Math.min(240_000, o.budgetMs));
  return rows[0].id;
}
export async function fixesNextAt(): Promise<Date | null> {
  const { rows } = await pool.query<{ at: Date | null }>(`SELECT min(COALESCE(asked_at + $2 * interval '1 millisecond', now())) AS at FROM result_fixes WHERE state = 'checking' AND tries < $1`, [TRIES, AGAIN_MS]);
  return rows[0]?.at ?? null;
}

const KIND = "fix";

/** The same questions, for whoever carries them to ChatGPT themselves: its run and its page's code (as episode-ask.ts askByLink). */
export async function fixByLink(user: SessionUser, id: string, origin: string): Promise<{ run: string; code: string }> {
  const f = await fixFor(user, id);
  if (f.state !== "checking") throw new HttpError(409, "That one is settled");
  const q = await questionOf(f);
  const book = (makeClaims as unknown as (o: Record<string, unknown>) => Book)({ claims: q.claims.map((c) => ({ id: c.id, text: claimWords(c, q.label, q.called) })), rand: serverRand });
  const pages = [...q.own, ...(f.link ? [{ url: f.link }] : []), ...f.pages.filter((p) => p !== f.link && !q.own.some((o) => o.url === p)).map((url) => ({ url }))].slice(0, 6);
  const question = (buildQuestion as unknown as (book: Book, o: Record<string, unknown>) => string)(book, { show: q.show, season: q.season, episode: q.episode, origin: `${origin}/r`, pages });
  const code = await saveBrief(question, user.id);
  await createAsk({ kind: KIND, seasonId: f.season_id, episode: f.episode_number, userId: user.id, book: { ...book, ask: { fix: id } }, keys: book.questions.map((x) => x.key), briefCode: code, promptChars: question.length, use: { feature: "result-fix" } });
  return { run: book.run, code };
}

/** ChatGPT's answer to a fix, home (src/app/r/route.ts): settled as our bot's would be. */
export async function landFix(ask: Ask): Promise<void> {
  const id = (ask.about as { fix?: string } | null)?.fix;
  if (ask.kind !== KIND || !id || !ask.answer) return;
  const { rows } = await pool.query<FixRow>("SELECT * FROM result_fixes WHERE id = $1", [id]);
  if (!rows[0]) return;
  await settleBy(rows[0], Object.entries(ask.answer.episode).map(([k, v]) => ({ id: k, answer: v === "yes" || v === "no" ? v : "unknown" })), "link");
}

// ---------- after it's sent ----------

/** One fix, for someone who has seen its episode. */
async function fixFor(user: SessionUser, id: string): Promise<FixRow> {
  if (!isUuid(id)) throw new HttpError(404, "That fix isn't here any more");
  const { rows } = await pool.query<FixRow>("SELECT * FROM result_fixes WHERE id = $1", [id]);
  if (!rows[0]) throw new HttpError(404, "That fix isn't here any more");
  await mustHaveSeen(user, rows[0].season_id, rows[0].episode_number);
  return rows[0];
}

/** Take it back, while it's being checked: nothing was changed. Someone else who said it too keeps it going. */
export async function takeBackFix(user: SessionUser, id: string): Promise<void> {
  await fixFor(user, id);
  await tx(async (client) => {
    const { rows } = await client.query<{ state: FixState }>("SELECT state FROM result_fixes WHERE id = $1 FOR UPDATE", [id]);
    if (rows[0]?.state !== "checking") throw new HttpError(409, rows[0]?.state === "fixed" ? "It's fixed already" : "It's settled already");
    const { rowCount } = await client.query("DELETE FROM result_fix_people WHERE fix_id = $1 AND user_id = $2", [id, user.id]);
    if (!rowCount) throw new HttpError(403, "Only whoever sent it takes it back");
    const { rows: left } = await client.query("SELECT 1 FROM result_fix_people WHERE fix_id = $1", [id]);
    if (left.length) return;
    // Whoever sent it stays on it, for the record.
    await client.query("INSERT INTO result_fix_people (fix_id, user_id) VALUES ($1, $2)", [id, user.id]);
    await client.query("UPDATE result_fixes SET state = 'back', settled_at = now(), settled_by = $2, asking_until = NULL WHERE id = $1", [id, user.id]);
  });
}

/** Whoever runs the season, over the check either way: `fixed`, as it was sent; `back`, what it changed put back. Where their word is only their
 *  own games' (another couch plays the season), those change and the season's results stay. */
export async function overrule(user: SessionUser, seasonId: string, couchId: string | null, id: string, to: "fixed" | "back"): Promise<{ everyone: boolean; batch: string | null }> {
  const who = await askerOf(user, seasonId, couchId);
  const f = await fixFor(user, id);
  if (f.season_id !== seasonId) throw new HttpError(404, "That fix isn't here any more");
  if (!who.hand) throw new HttpError(403, "Whoever runs the season settles it by hand");
  if (to === "fixed" && f.verb === "check") throw new HttpError(400, "There's nothing to settle: say what it was");
  if (to === "fixed" ? f.state === "fixed" : f.state !== "fixed") throw new HttpError(409, "It's changed since. This is how it stands now.");
  if (who.hand === "everyone") {
    if (to === "fixed") {
      if (!(await settleFix(id, { state: "fixed", takes: f.takes, puts: f.puts, how: "hand", by: user.id }, ["checking", "kept", "back"]))) throw new HttpError(409, "It's changed since. This is how it stands now.");
    } else if (f.change_id) await undoDesk(user, f.change_id);
    return { everyone: true, batch: null };
  }
  if (to === "back" && f.change_id && (await heldOn(pool, seasonId)).has(f.change_id)) throw new HttpError(409, CHANGED_SINCE);
  const exileType = await exileTypeOf(seasonId);
  const live = await liveOf(pool, seasonId, f.episode_number, exileType);
  const done = f.done ?? { takes: [], puts: [] };
  // Back, in their games: what went in comes out, and what came out goes in again.
  const fix = to === "fixed" ? { takes: f.takes, puts: f.puts } : { takes: done.puts.map((p) => ({ ...p, id: live.find((r) => r.type === p.type && r.name === p.name)?.id })).filter((p) => p.id), puts: done.takes.map(({ name, type }) => ({ name, type })) };
  const { batch } = await changeHere(user, who.runs.map((g) => ({ leagueId: g.id, name: g.name })), { seasonId, episode: f.episode_number, ...fix, exileType, postMerge: live.some((r) => r.post_merge) });
  if (to === "fixed" && f.state === "checking") {
    await pool.query(
      `INSERT INTO result_fix_people (fix_id, user_id, couch_id, by_hand) VALUES ($1, $2, $3, true) ON CONFLICT (fix_id, user_id) DO UPDATE SET by_hand = true, couch_id = COALESCE(EXCLUDED.couch_id, result_fix_people.couch_id)`,
      [id, user.id, couchId]
    );
    if (await handsAgree(id)) await settleFix(id, { state: "fixed", takes: f.takes, puts: f.puts, how: "hand", by: user.id });
  }
  return { everyone: false, batch };
}

// ---------- a second opinion ----------

/** Asks someone on the couch who has seen the episode what they saw. */
export async function askOpinion(user: SessionUser, seasonId: string, couchId: string | null, body: { episode?: unknown; type?: unknown; name?: unknown; of?: unknown }): Promise<void> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  if (!couchId) throw new HttpError(400, "Someone on your couch");
  await requireCouch(user, couchId);
  const episode = Number(body.episode);
  const [type, name, of] = [text(body.type, 120), text(body.name, 120), text(body.of, 100)];
  if (!Number.isInteger(episode) || !type || !name || !of || of === user.id) throw new HttpError(400, "Who, and about what?");
  await mustHaveSeen(user, seasonId, episode);
  const { rowCount } = await pool.query("SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couchId, of]);
  if (!rowCount) throw new HttpError(404, "They aren't on this couch");
  if ((await seenThrough(of, seasonId)) < episode) throw new HttpError(409, "They haven't seen this episode yet");
  // Asked again, they're asked afresh.
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO result_opinions (season_id, episode_number, type, name, couch_id, asked_by, asked_of) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (season_id, episode_number, type, name, couch_id, asked_of) DO UPDATE SET asked_by = EXCLUDED.asked_by, answer = NULL, words = NULL, answered_at = NULL, created_at = now() RETURNING id`,
    [seasonId, episode, type, name, couchId, user.id, of]
  );
  notifyOpinion({ id: rows[0].id, seasonId, episode, to: of, from: await firstNameOf(user.id), about: { type, name }, names: () => namesFor(seasonId, episode) });
}

const firstNameOf = async (id: string) => (await pool.query<{ who: string | null }>(`SELECT ${FIRST} AS who FROM "user" u WHERE u.id = $1`, [id])).rows[0]?.who ?? "Someone";

export async function answerOpinion(user: SessionUser, id: string, body: { answer?: unknown; words?: unknown }): Promise<void> {
  const answer = String(body.answer ?? "");
  if (!isUuid(id) || !["yes", "no", "unsure"].includes(answer)) throw new HttpError(400, "Yes, no, or not sure");
  const words = text(body.words, 200);
  // The answer they gave before, for a second tap that says nothing new.
  const { rows } = await pool.query<{ season_id: string; episode_number: number; type: string; name: string; asked_by: string; was: string | null; had: string | null }>(
    `UPDATE result_opinions o SET answer = $3, words = $4, answered_at = now() FROM (SELECT id, answer, words FROM result_opinions WHERE id = $1 FOR UPDATE) b
      WHERE o.id = b.id AND o.asked_of = $2 RETURNING o.season_id, o.episode_number, o.type, o.name, o.asked_by, b.answer AS was, b.words AS had`,
    [id, user.id, answer, words]
  );
  const o = rows[0];
  if (!o) throw new HttpError(404, "That question isn't yours");
  if (o.was === answer && o.had === words) return;
  notifyOpinion({ id, seasonId: o.season_id, episode: o.episode_number, to: o.asked_by, from: await firstNameOf(user.id), about: { type: o.type, name: o.name }, names: () => namesFor(o.season_id, o.episode_number), said: { answer: answer as "yes" | "no" | "unsure", words } });
}

// ---------- the read ----------

/** Every fix on the season up to your mark, newest last, and the second opinions on your couch. */
export async function fixesFor(user: SessionUser, seasonId: string, couchId: string | null, bot?: string): Promise<FixesRead> {
  const [who, seen] = await Promise.all([askerOf(user, seasonId, couchId), seenThrough(user.id, seasonId)]);
  const through = Number.isFinite(seen) ? seen : 100_000;
  const ids = who.here.map((g) => g.id);
  const [{ rows }, { rows: people }, { rows: asked }, available, needed, { rows: seats }] = await Promise.all([
    // Asking: our bot has it, or is about to (the route asks once its answer has gone). Landing: written, and the games are still being brought
    // in line: it isn't fixed until they are (settleFix keeps what it moved last of all).
    pool.query<FixRow & { asking: boolean; landing: boolean; fresh: boolean }>(
      `SELECT *, COALESCE(asking_until > now(), false) OR (tries = 0 AND created_at > now() - interval '30 seconds') AS asking,
              state = 'fixed' AND moved IS NULL AND settled_at > now() - interval '2 minutes' AS landing, COALESCE(settled_at > now() - interval '2 days', false) AS fresh
         FROM result_fixes WHERE season_id = $1 AND episode_number <= $2 ORDER BY created_at`,
      [seasonId, through]
    ),
    pool.query<{ fix_id: string; user_id: string; who: string | null; here: boolean }>(
      `SELECT p.fix_id, p.user_id, ${FIRST} AS who, (p.user_id = $3 OR EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = $4 AND m.user_id = p.user_id)) AS here
         FROM result_fix_people p JOIN result_fixes f ON f.id = p.fix_id JOIN "user" u ON u.id = p.user_id WHERE f.season_id = $1 AND f.episode_number <= $2 ORDER BY p.at`,
      [seasonId, through, user.id, couchId]
    ),
    couchId
      ? pool.query<{ id: string; ep: number; type: string; name: string; asked_by: string; from_name: string | null; asked_of: string; of_name: string | null; answer: OpinionView["answer"]; words: string | null }>(
          `SELECT o.id, o.episode_number AS ep, o.type, o.name, o.asked_by, o.asked_of, o.answer, o.words, ${FIRST} AS from_name, ${FIRST.replaceAll("u.", "v.")} AS of_name
             FROM result_opinions o JOIN "user" u ON u.id = o.asked_by JOIN "user" v ON v.id = o.asked_of WHERE o.season_id = $1 AND o.episode_number <= $2 AND o.couch_id = $3 ORDER BY o.created_at`,
          [seasonId, through, couchId]
        )
      : { rows: [] },
    botAvailable(bot),
    readStates(ids),
    ids.length ? pool.query<{ league_id: string; player_id: string }>("SELECT league_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2 AND player_id IS NOT NULL", [ids, user.id]) : { rows: [] },
  ]);
  const hands = [...new Set(rows.map((f) => f.settled_by).filter((x): x is string => !!x))];
  const [later, { rows: settlers }] = await Promise.all([
    rows.some((f) => f.state === "fixed" && f.change_id) ? heldOn(pool, seasonId) : null,
    hands.length
      ? pool.query<{ id: string; who: string | null; here: boolean }>(`SELECT u.id, ${FIRST} AS who, (u.id = $2 OR EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = $3 AND m.user_id = u.id)) AS here FROM "user" u WHERE u.id = ANY($1::text[])`, [hands, user.id, couchId])
      : { rows: [] },
  ]);
  const named = new Map(who.here.map((g) => [g.id, g.name]));
  const mine = who.here.filter((g) => g.yours).map((g) => g.id);
  const seat = new Map(seats.map((s) => [s.league_id, s.player_id]));
  const person = (id: string, name: string | null, here: boolean): FixPerson => ({ id: here ? id : null, name: here ? name : null, you: id === user.id });
  const movedOf = (f: FixRow): Outcome | null => {
    if (!f.moved) return null;
    const out: Outcome = { games: [], places: [], also: [], turns: [] };
    for (const id of mine.length ? mine : ids) {
      const m = f.moved[id];
      const players = needed.get(id)?.players;
      if (!m || !players) continue;
      const of = (p: string) => ({ name: players.find((x) => x.id === p)?.name ?? "Someone", you: seat.get(id) === p });
      const list = Object.entries(m.points).map(([p, delta]) => ({ ...of(p), delta }));
      if (list.length) out.games.push({ id, name: named.get(id)!, players: list.sort((a, b) => Number(b.you) - Number(a.you) || b.delta - a.delta) });
      for (const [p, [from, to]] of Object.entries(m.places)) out.places.push({ game: named.get(id)!, ...of(p), from, to });
    }
    return out;
  };
  return {
    fixes: rows.map((f): FixView => {
      const by = people.filter((p) => p.fix_id === f.id).map((p) => person(p.user_id, p.who, p.here));
      const s = settlers.find((x) => x.id === f.settled_by);
      return {
        id: f.id,
        ep: f.episode_number,
        verb: f.verb,
        about: f.about,
        takes: f.takes,
        puts: f.puts,
        done: f.done,
        state: f.landing ? "checking" : f.state,
        how: f.settled_how,
        by,
        settledBy: s ? person(s.id, s.who, s.here) : null,
        asking: f.landing || (f.state === "checking" && f.asking),
        why: f.why,
        pages: f.pages,
        sure: f.sure,
        moved: movedOf(f),
        at: f.created_at.toISOString(),
        settledAt: f.settled_at?.toISOString() ?? null,
        fresh: f.fresh,
        later: f.state === "fixed" && !!f.change_id && !!later?.has(f.change_id),
      };
    }),
    opinions: asked.map((o): OpinionView => ({ id: o.id, ep: o.ep, type: o.type, name: o.name, from: person(o.asked_by, o.from_name, true), who: person(o.asked_of, o.of_name, true), answer: o.answer, words: o.words })),
    hand: who.hand,
    runs: who.runs,
    scoring: (mine.length ? who.here.filter((g) => g.yours) : who.here).filter((g) => needed.has(g.id) && StateLogic.piecesOf(needed.get(g.id)!).scores === "moments").map((g) => ({ id: g.id, name: g.name })),
    bot: available,
  };
}
