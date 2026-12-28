import { randomInt, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { alike, nameOf } from "../../../rooms/src/filter";
import { dealtFace, dice, faceSeed, partsOf } from "@/lib/faces";
import { BOTS, botsWith, fits, isGame, isKind, lineOf, lobbiesOn, NAMES, PRIVATE_SEATS, SEATS, type LobbyGame, type LobbyKind, type LobbyOn } from "@/lib/game/lobby-kinds";
import { betterThan, botPicks, NOBODY, picksOf, placesOf, readPicks, type CrowdPicks, type LobbyPicks, type LobbyResults, type LobbySeat } from "@/lib/game/lobby-score";
import { pastOf, UNSURE } from "@/lib/game/story-rules";
import { isLobbys, tidyLetters } from "@/lib/letters";
import { colourName, colourOf, isPaletteColour, PALETTE } from "@/lib/people";
import { isUuid } from "./auth-helpers";
import { HttpError, pool, tx } from "./db";
import { seenHere } from "./follows";
import { isGuest } from "./guests";
import { nightSaid } from "./lobby-nights";
import { Door, Made, newLobbyLetters } from "./letters-gate";
import { asksCame, boardOf, forgetAsks, keep, keepAsks, resultsOf, seasonNow, type AskBy, type Board, type BoardAsk, type BoardPerson, type Did, type LobbyEpisode, type SeasonNow } from "./lobby-board";
import { PERSON_NAME_SQL } from "./person-name";
import { nameWontDo } from "./typed";

// A show's public lobbies (docs/PLAN-lobbies.md, and "How it's built" at its foot; migration 0546): walk into an episode's game or its watch along, with no account. (Football's are rooms: lobbies.ts.)
//
//   lobbyPage     what an episode has to walk into, and how many are in each. Anybody's, signed in or not
//   frontLobbies  eight across everything there is, for the front page
//   joinLobby     a seat: the open lobby of its kind, or the next. One a person, however often it's tapped
//   lobbyOf       a lobby, for somebody with a seat in it
//   act           pick, start (your picks are as they are), done (you've finished it), say (what happened, where nobody has it), leave; and here, while its watch along's open
//   myLobbies     the ones you're in
//   makePrivate   one for your friends: the same game with no bots, up to 25, by its letters. atLobby, its door; joinByLetters, in. Its host can take somebody out (act): for good, and the letters are new and the host's alone
//
// WHAT NOBODY'S TOLD. Till you've finished the episode: anybody's picks, how many picked whom, and a word of what happened. Ever, of anybody else: their account's id, what they typed as a name, their photo,
// their email. They're a dealt name, a color and a drawing. (In a private one, the
// name they gave their friends.) Everything about somebody else that leaves here is made by `whoOf` in lobbyOf (and the names and faces of readPage), and everything about what
// happened comes after `finished`.

// ---------- what's there ----------

/** Somebody in a lobby, as anybody's shown them: a person, or a bot. (A third kind's to come, a seat with somebody's real picks in it from a game elsewhere: another mark beside `bot`, among `lobbies.bots`.) */
export interface LobbyFace {
  name: string;
  colour: string;
  /** A drawing's own code (lib/faces.ts). */
  face: string;
  bot?: true;
}
export interface LobbyTile extends LobbyOn {
  /** The number to say, "4 others" or "3 watching": whoever's in the one you'd walk into, its bots too, and past ten people, every one of them there is. */
  count: number;
  /** How many are playing it, in every lobby of its kind on this episode: people, never a bot. */
  playing: number;
  /** The one you'd walk into, with who's in it. A game's alone. */
  seats: { people: number; bots: number; of: number } | null;
  who: LobbyFace[];
  /** Who they'd be in it (dealtBy): null for somebody we know nothing of. */
  you: LobbyFace | null;
  /** The watch along's, which is one for everybody on the episode whichever lobby they came by: here now, here before them, how many comments its night had, where that's known, and one of them that gives nothing away (lobby-nights.ts). */
  watch: { here: number; before: number; comments: number | null; comment: { at: number; text: string } | null } | null;
  /** Its picks close then (ISO): it's still to air. */
  closes: string | null;
  /** The one you're in already. */
  yours: string | null;
  /** It's shut to you: you've started this episode, and this is another game on it. (One you're in, or started with, isn't.) */
  started: boolean;
}
export interface SeasonSaid {
  id: string;
  showId: string;
  name: string;
  number: number;
  /** What its network calls the season, where that isn't its number. */
  called: string | null;
  /** The only one there is of its show, which goes by the show's name alone (lib/lobbies.ts seasonLine). */
  only: boolean;
  artUrl: string | null;
  backdropUrl: string | null;
  status: "upcoming" | "airing" | "completed";
  network: string | null;
  /** What it calls an episode, and its people. */
  words: { episode: string; people: string };
}
export interface LobbyPage {
  season: SeasonSaid;
  /** Every episode there's something to walk into on, for the row of numbers. */
  episodes: LobbyEpisode[];
  opens: number | null;
  episode: LobbyEpisode;
  lobbies: LobbyTile[];
}

const seasonSaid = ({ id, header: h, only }: SeasonNow): SeasonSaid => ({
  id, showId: h.show.id, name: h.show.name, number: h.seasonNumber, called: h.seasonCalled, only, artUrl: h.show.artUrl, backdropUrl: h.show.backdropUrl, status: h.status, network: h.show.network,
  words: { episode: h.show.terms.episode, people: h.show.terms.people ?? `${h.show.terms.castaway}s` },
});

interface Row {
  id: string;
  season_id: string;
  episode: number;
  kind: string;
  n: number;
  seats: number | null;
  bots: { name: string; picks: LobbyPicks }[];
  shut_at: Date | null;
  private: boolean;
  host: string | null;
  letters: string | null;
  people: number;
  /** Somebody's been taken out of it. */
  outs: boolean;
}
const COUNTED = `SELECT l.id, l.season_id, l.episode, l.kind, l.n, l.seats, l.bots, l.shut_at, l.private, l.host, l.letters, (SELECT count(*)::int FROM lobby_seats s WHERE s.lobby_id = l.id) AS people,
  EXISTS (SELECT 1 FROM lobby_out o WHERE o.lobby_id = l.id) AS outs FROM lobbies l`;
/** Whether somebody new can be put in it. */
const takes = (l: Row, now = Date.now()) => l.seats === null || (l.people < l.seats && (!l.shut_at || l.shut_at.getTime() > now));

/** Robots all, which no person can be, as the party's are drawn (src/play/computers.ts). */
const ROBOTS: LobbyFace[] = [
  { name: "Rex", colour: "#5089c9", face: "bot.viking.sharp.teeth", bot: true },
  { name: "Gus", colour: "#f2804b", face: "bot.cowboy.wink.smirk", bot: true },
  { name: "Ivy", colour: "#8db85e", face: "bot.sprout.calm.flat", bot: true },
  { name: "Joy", colour: "#e86f9a", face: "bot.party.hearts.grin", bot: true },
  { name: "Max", colour: "#9190f8", face: "bot.headphones.happy.smile", bot: true },
];
const robot = (name: string): LobbyFace => ROBOTS.find((r) => r.name === name) ?? { ...ROBOTS[0], name };

/** Everybody on an episode, by whichever of its lobbies: how many there are, and how many have its watch along open. (A phone with it open says so every half a minute: one that's missed two isn't there.) */
const ON_IT = `SELECT count(DISTINCT user_id)::int AS all, count(DISTINCT user_id) FILTER (WHERE here_at > now() - interval '75 seconds')::int AS here FROM lobby_seats WHERE season_id = $1 AND episode = $2`;

/** Kept ten seconds: a page of strangers is one read. (Nothing in it is anybody's own.) On globalThis, as looks.ts says why: the routes that read it and the one that joins share it. */
const PAGE_MS = 10_000;
type Pages = { pages: Map<string, { at: number; value: Promise<LobbyPage> }>; front: { at: number; value: Promise<FrontTile[]> } | null };
const kept = ((globalThis as { gysLobbyPages?: Pages }).gysLobbyPages ??= { pages: new Map(), front: null });
const pages = kept.pages;
const FRONT = 8;
/** A check's: every count read again. */
export function forgetPages(): void {
  pages.clear();
  kept.front = null;
}

async function readPage(season: SeasonNow, n: number): Promise<LobbyPage> {
  const board = await boardOf(season.id, n);
  const on = lobbiesOn(board.facts);
  const [{ rows }, { rows: watching }, said] = await Promise.all([
    pool.query<Row>(`${COUNTED} WHERE l.season_id = $1 AND l.episode = $2 AND NOT l.private ORDER BY l.kind, l.n`, [season.id, n]),
    pool.query<{ all: number; here: number }>(ON_IT, [season.id, n]),
    nightSaid(season.id, n),
  ]);
  const openOne = new Map<string, Row>();
  const playing = new Map<string, number>();
  for (const l of rows) {
    playing.set(l.kind, (playing.get(l.kind) ?? 0) + l.people);
    if (!openOne.has(l.kind) && takes(l)) openOne.set(l.kind, l);
  }
  const { rows: faces } = await pool.query<LobbyFace & { lobby: string }>("SELECT lobby_id AS lobby, name, colour, face FROM lobby_seats WHERE lobby_id = ANY($1::uuid[]) AND kind <> 'watch' ORDER BY came_at, id", [
    [...openOne.values()].map((l) => l.id),
  ]);
  const lobbies = on.map((x): LobbyTile => {
    const game = x.open === true && isGame(x.kind);
    const l = game ? openOne.get(x.kind) : undefined;
    const people = l?.people ?? 0;
    // (Whoever's reading isn't in it yet: these are the ones left as they sit down, so "4 others" is who they'd find.)
    const bots = botsWith(people + 1);
    const here = watching[0].here;
    return {
      ...x,
      count: game ? ((playing.get(x.kind) ?? 0) > SEATS ? playing.get(x.kind)! : people + bots) : x.kind === "watch" ? here : 0,
      playing: x.open === true ? (playing.get(x.kind) ?? 0) : 0,
      seats: game ? { people, bots, of: SEATS } : null,
      who: game ? [...faces.filter((f) => f.lobby === l?.id).map(({ name, colour, face }) => ({ name, colour, face })), ...ROBOTS.slice(0, bots)] : [],
      you: null,
      watch: x.kind === "watch" ? { here, before: watching[0].all - here, ...said } : null,
      closes: game && board.episode.state === "next" ? board.episode.airAt : null,
      yours: null,
      started: false,
    };
  });
  return { season: seasonSaid(season), episodes: season.episodes, opens: season.opens, episode: board.episode, lobbies };
}

/** A season by its id, or by its show's name in an address and its number (none: its latest that's begun). */
export async function seasonAsked(o: { season?: string | null; show?: string | null; number?: string | null }): Promise<string> {
  if (o.season) {
    if (!isUuid(o.season)) throw new HttpError(404, "Show not found");
    return o.season;
  }
  const { rows } = await pool.query<{ id: string }>(
    `SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND s.archived = false AND ($2::text IS NULL OR ss.season_number::text = $2)
      ORDER BY ss.status = 'upcoming', ss.season_number DESC LIMIT 1`,
    [o.show ?? "", o.number || null]
  );
  if (!rows[0]) throw new HttpError(404, "Show not found");
  return rows[0].id;
}

/** Which episode was asked for: its number, or the one the page opens on. */
function episodeAsked(season: SeasonNow, raw: unknown): number {
  const n = raw === null || raw === undefined || raw === "" ? season.opens : Number(raw);
  if (n === null) throw new HttpError(404, "There’s nothing to join on this one yet");
  if (!Number.isInteger(n) || !season.episodes.some((e) => e.n === n)) throw new HttpError(404, "Episode not found");
  return n;
}

export async function lobbyPage(seasonId: string, episode: unknown, userId: string | null, once: unknown = null): Promise<LobbyPage> {
  const season = await seasonNow(seasonId);
  const n = episodeAsked(season, episode);
  const key = `${seasonId}:${n}`;
  let had = pages.get(key);
  if (!had || Date.now() - had.at >= PAGE_MS) {
    if (pages.size > 500) pages.clear();
    had = { at: Date.now(), value: readPage(season, n) };
    pages.set(key, had);
    had.value.catch(() => pages.delete(key));
  }
  const page = await had.value;
  const [me, mine, closed] = await Promise.all([
    userId ? looksOf(userId) : isOnce(once) ? dealtBy(once) : null,
    userId ? pool.query<{ kind: string; id: string }>("SELECT kind, lobby_id AS id FROM lobby_seats WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND NOT private", [userId, seasonId, n]).then(({ rows }) => new Map(rows.map((r) => [r.kind, r.id]))) : new Map<string, string>(),
    userId ? closedTo(pool, userId, seasonId, n) : () => false,
  ]);
  if (!me) return page;
  const youIn = (l: LobbyTile): LobbyFace | null => (l.open === true && isKind(l.kind) ? { ...dealt(me.colour, new Set(l.who.map((w) => w.name))), face: me.face } : null);
  return { ...page, lobbies: page.lobbies.map((l: LobbyTile) => ({ ...l, you: youIn(l), yours: mine.get(l.kind) ?? null, started: l.open === true && !mine.has(l.kind) && closed(l.kind) })) };
}

export interface FrontTile {
  season: SeasonSaid;
  episode: number;
  /** It airs then, and its picks are open till it does; null: it's out, and everybody watches when they like. */
  airs: string | null;
  lobby: LobbyTile;
}

/** On now, or tonight: its next is within a day, or its latest came out in the last few hours. */
const tonight = (s: SeasonNow, now = Date.now()) => s.header.status === "airing" && s.episodes.some((e) => !!e.airAt && Date.parse(e.airAt) - now < 24 * 3_600_000 && now - Date.parse(e.airAt) < 6 * 3_600_000);
/**
 * Eight to walk into from the front page, one a show: what's on now or tonight before anything that isn't, and among each of those where people are first (people: one of them in every lobby of a season is one),
 * then what airs soonest, then the finished seasons, the latest first. Each show's busiest lobby, and where nobody's in any of them
 * its games take turns, so an empty evening still shows what there is to play. A watch along with nobody watching comes after everything else there is.
 */
export function frontLobbies(): Promise<FrontTile[]> {
  if (kept.front && Date.now() - kept.front.at < PAGE_MS) return kept.front.value;
  const value = readFront();
  kept.front = { at: Date.now(), value };
  value.catch(() => (kept.front = null));
  return value;
}
async function readFront(): Promise<FrontTile[]> {
  // One season a show: the one people are in this week, else the one that's airing, else the latest to finish.
  const { rows } = await pool.query<{ id: string; people: number }>(
    `WITH busy AS (SELECT season_id, count(DISTINCT user_id)::int AS people FROM lobby_seats WHERE came_at > now() - interval '7 days' GROUP BY 1)
     SELECT DISTINCT ON (ss.show_id) ss.id, COALESCE(b.people, 0) AS people
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id LEFT JOIN busy b ON b.season_id = ss.id
      WHERE s.archived = false AND s.set_up_at IS NOT NULL AND s.kind <> 'sport' AND ss.cast_approved_at IS NOT NULL AND ss.status IN ('airing', 'completed')
      ORDER BY ss.show_id, COALESCE(b.people, 0) DESC, ss.status = 'airing' DESC, ss.season_number DESC`
  );
  const seasons = (await Promise.all(rows.map((r) => seasonNow(r.id).then((s) => ({ s, people: r.people }), () => null)))).flatMap((x) => (x && x.s.opens !== null ? [x] : []));
  const airs = (s: SeasonNow) => {
    const e = s.episodes.find((x) => x.n === s.opens);
    return e?.state === "next" && e.airAt ? Date.parse(e.airAt) : Number.MAX_SAFE_INTEGER;
  };
  const latest = (s: SeasonNow) => Math.max(0, ...s.episodes.flatMap((e) => (e.airAt ? [Date.parse(e.airAt)] : [])));
  seasons.sort((a, b) => Number(tonight(b.s)) - Number(tonight(a.s)) || b.people - a.people || airs(a.s) - airs(b.s) || latest(b.s) - latest(a.s));
  const out: FrontTile[] = [];
  const quiet: FrontTile[] = [];
  const turns: LobbyKind[] = ["see", "few", "pot"];
  for (const { s } of seasons) {
    if (out.length === FRONT) break;
    const page = await lobbyPage(s.id, null, null).catch(() => null);
    const open = page?.lobbies.filter((l) => l.open === true && isKind(l.kind)) ?? [];
    if (!page || !open.length) continue;
    const at = out.length % turns.length;
    const turn = [...turns.slice(at), ...turns.slice(0, at)].find((k) => open.some((l) => l.kind === k));
    const lobby = [...open].sort((a, b) => b.playing - a.playing || Number(b.kind === turn) - Number(a.kind === turn) || Number(a.kind === "watch") - Number(b.kind === "watch"))[0];
    (lobby.kind === "watch" && !lobby.watch?.here ? quiet : out).push({ season: page.season, episode: page.episode.n, airs: page.episode.state === "next" ? page.episode.airAt : null, lobby });
  }
  return [...out, ...quiet].slice(0, FRONT);
}

// ---------- a seat ----------

interface Looks {
  colour: string;
  face: string;
}
/** A phone's own word for itself, before there's an account (api/lobbies/join). */
export const isOnce = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f]{36}$/.test(x);
/** Who a phone with no account would be: the same every time it asks, and who it is once it's joined. */
export function dealtBy(once: string): Looks {
  return { colour: PALETTE[Math.floor(dice(`colour ${once}`)() * PALETTE.length)].hex, face: dealtFace(once) };
}
/** And somebody with one: their own color and drawing. Never their photo. */
async function looksOf(userId: string): Promise<Looks> {
  const { rows } = await pool.query<{ face: string | null; colour: string | null }>("SELECT face, colour FROM user_settings WHERE user_id = $1", [userId]);
  return { colour: colourOf(userId, rows[0]?.colour), face: faceSeed(userId, rows[0]?.face ?? null) ?? dealtFace(userId) };
}

/** Who somebody is in a lobby: a name dealt by their color, and another color where somebody in it has that one already. */
function dealt(colour: string, taken: ReadonlySet<string>): { name: string; colour: string } {
  const named = (hex: string) => `Quick ${colourName(hex)}`;
  const from = PALETTE.findIndex((c) => c.hex === colour);
  // (Well along the palette each time, so whoever's next isn't a shade away from them.)
  const hex = [colour, ...PALETTE.map((_, i) => PALETTE[(Math.max(0, from) + (i + 1) * 11) % PALETTE.length].hex)].find((c) => !taken.has(named(c))) ?? colour;
  return { name: named(hex), colour: hex };
}

export interface Joined {
  lobby: string;
  kind: LobbyKind;
  seasonId: string;
  episode: number;
  /** They had a seat already: it's that one. */
  already: boolean;
  /** Where to go next: the lobby's own page, or the episode's watch along. */
  go: string;
}
const lobbyHref = (id: string) => `/lobbies/${id}`;
/** As the show space opens it (src/new/routes.ts watch). */
const watchHref = (seasonId: string, n: number) => `/show/${seasonId}/tonight?page=watch&ep=${n}`;
const shut = (e: LobbyEpisode, now = Date.now()) => e.state === "next" && (!e.airAt || Date.parse(e.airAt) <= now);
const AIRED = "Its picks closed as it aired";

/** What's asked for, checked before anybody's given an account to have it with. */
export async function wantOf(body: { season?: unknown; episode?: unknown; kind?: unknown }): Promise<{ board: Board; kind: LobbyKind }> {
  if (typeof body.season !== "string" || !isUuid(body.season)) throw new HttpError(400, "Which show?");
  if (!isKind(body.kind)) throw new HttpError(400, "Which lobby?");
  const season = await seasonNow(body.season);
  const board = await boardOf(season.id, episodeAsked(season, body.episode));
  // (Its questions for whoever's watched to answer wait for nothing, and are there for somebody who watches tomorrow: a new lobby, with everybody at their own pace.)
  const waits = isGame(body.kind) && !(body.kind === "see" && board.facts.own);
  if (isGame(body.kind) && ((waits && board.facts.state === "out") || shut(board.episode))) throw new HttpError(409, AIRED, { why: "aired" });
  if (waits && board.facts.state === "next" && !board.facts.ready) throw new HttpError(409, `Its picks open once Episode ${board.episode.n - 1}’s results are in`, { why: "early" });
  if (!fits(body.kind, board.facts)) throw new HttpError(409, "That one isn’t on this episode", { why: "none" });
  return { board, kind: body.kind };
}

export async function joinLobby(userId: string, { board, kind }: { board: Board; kind: LobbyKind }, o: { anyway?: boolean } = {}): Promise<Joined> {
  const [seasonId, n] = [board.season.id, board.episode.n];
  const as = (lobby: string, already: boolean): Joined => ({ lobby, kind, seasonId, episode: n, already, go: kind === "watch" ? watchHref(seasonId, n) : lobbyHref(lobby) });
  const MINE = "SELECT lobby_id AS id FROM lobby_seats WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND kind = $4 AND NOT private";
  const { rows: had } = await pool.query<{ id: string }>(MINE, [userId, seasonId, n, kind]);
  if (had[0]) return as(had[0].id, true);
  const was = await placeFor(userId, seasonId, n, !!o.anyway);
  const { colour, face } = await looksOf(userId);
  if (kind === "see") await keepAsks(board);
  const seat = await tx(async (db) => {
    // One at a time for a kind on an episode: two people at the same second are in the same one, and nobody's the eleventh.
    await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`lobby:${seasonId}:${n}:${kind}`]);
    const { rows: mine } = await db.query<{ id: string }>(MINE, [userId, seasonId, n, kind]);
    if (mine[0]) return { id: mine[0].id, already: true };
    await notStarted(db, userId, seasonId, n, kind);
    const { rows } = await db.query<Row>(`${COUNTED} WHERE l.season_id = $1 AND l.episode = $2 AND l.kind = $3 AND NOT l.private ORDER BY l.n`, [seasonId, n, kind]);
    let lobby = rows.find((l) => takes(l))?.id;
    if (!lobby) {
      const id = (lobby = randomUUID());
      const bots = isGame(kind) ? ROBOTS.slice(0, BOTS).map(({ name }) => ({ name, picks: botPicks(kind, `${id}:${name}`, board) })) : [];
      await db.query("INSERT INTO lobbies (id, season_id, episode, kind, n, seats, bots, shut_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)", [
        id, seasonId, n, kind, (rows.at(-1)?.n ?? 0) + 1, isGame(kind) ? SEATS : null, JSON.stringify(bots), isGame(kind) && board.episode.state === "next" ? board.episode.airAt : null,
      ]);
    }
    const names = isGame(kind) ? (await db.query<{ name: string }>("SELECT name FROM lobby_seats WHERE lobby_id = $1", [lobby])).rows : [];
    const who = dealt(colour, new Set(names.map((x) => x.name)));
    await db.query("INSERT INTO lobby_seats (lobby_id, user_id, season_id, episode, kind, name, colour, face, was) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)", [lobby, userId, seasonId, n, kind, who.name, who.colour, face, was]);
    await asStarted(db, lobby, userId, seasonId, n, kind);
    return { id: lobby, already: false };
  });
  if (!seat.already) await fillIn(userId, board, true);
  pages.delete(`${seasonId}:${n}`);
  return as(seat.id, seat.already);
}

/**
 * The picks somebody had as they started this game on this episode, in whichever lobby they were: a public one, their friends', or one they've left since (lobby_started). They stand wherever they come back in, or
 * somebody could watch it, leave, and pick again. Null: they haven't started it.
 */
async function startedWith(db: Pick<PoolClient, "query">, userId: string, seasonId: string, n: number, kind: string): Promise<{ picks: LobbyPicks | null; locked_at: Date } | null> {
  const { rows } = await db.query<{ picks: LobbyPicks | null; locked_at: Date }>(
    `SELECT picks, locked_at FROM (SELECT picks, locked_at FROM lobby_seats WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND kind = $4 AND locked_at IS NOT NULL
      UNION ALL SELECT picks, locked_at FROM lobby_started WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND kind = $4) x ORDER BY locked_at LIMIT 1`,
    [userId, seasonId, n, kind]
  );
  return rows[0] ?? null;
}
const STARTED = "You’ve started this one. Its other games have closed.";
/**
 * The games on an episode that have closed to somebody because they've started it, in any lobby at all: every one but those they'd started with, whose picks stand (asStarted). Started: they pressed Start or
 * finished it in one, or have gone past the episode since they came into one. Whoever had seen it before they ever came in hasn't: theirs are open, and count toward nobody's share.
 */
async function closedTo(db: Pick<PoolClient, "query">, userId: string, seasonId: string, n: number): Promise<(kind: string) => boolean> {
  const { rows } = await db.query<{ kind: string; locked: boolean; started: boolean }>(
    `SELECT x.kind, x.locked_at IS NOT NULL AS locked, x.was < $3 AND (x.locked_at IS NOT NULL OR COALESCE((SELECT f.seen_through FROM show_follows f WHERE f.user_id = $1 AND f.season_id = $2), 0) >= $3) AS started
       FROM (SELECT kind, was, locked_at FROM lobby_seats WHERE user_id = $1 AND season_id = $2 AND episode = $3
             UNION ALL SELECT kind, was, locked_at FROM lobby_started WHERE user_id = $1 AND season_id = $2 AND episode = $3) x`,
    [userId, seasonId, n]
  );
  const started = rows.some((r) => r.started);
  return (kind) => started && isGame(kind) && !rows.some((r) => r.kind === kind && r.locked);
}
/** Starting and coming in are one at a time for somebody on an episode: a seat on its way as they press Start isn't left open. */
const oneAtATime = (db: Pick<PoolClient, "query">, userId: string, seasonId: string, n: number) => db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`started:${userId}:${seasonId}:${n}`]);
async function notStarted(db: Pick<PoolClient, "query">, userId: string, seasonId: string, n: number, kind: string): Promise<void> {
  await oneAtATime(db, userId, seasonId, n);
  if ((await closedTo(db, userId, seasonId, n))(kind)) throw new HttpError(409, STARTED, { why: "started" });
}
/** They've started it (`done`: and finished), in one lobby: their picks there are as they are, and so they are in every other of theirs on the episode (but for one they came into having seen it). */
async function startIn(l: Row, userId: string, done: boolean): Promise<void> {
  await tx(async (db) => {
    await oneAtATime(db, userId, l.season_id, l.episode);
    await db.query(`UPDATE lobby_seats SET locked_at = COALESCE(locked_at, now())${done ? ", done_at = COALESCE(done_at, now()), here_at = NULL" : ""} WHERE lobby_id = $1 AND user_id = $2`, [l.id, userId]);
    await db.query("UPDATE lobby_seats SET locked_at = now() WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND kind <> 'watch' AND (kind = $4 OR was < episode) AND locked_at IS NULL", [userId, l.season_id, l.episode, l.kind]);
  });
}
/** A seat's about to go: what its picks were as they started, kept. */
const keepStarted = (db: Pick<PoolClient, "query">, where: string, params: unknown[]) =>
  db.query(
    `INSERT INTO lobby_started (user_id, season_id, episode, kind, picks, locked_at, was) SELECT user_id, season_id, episode, kind, picks, locked_at, was FROM lobby_seats WHERE ${where} AND locked_at IS NOT NULL AND kind <> 'watch'
     ON CONFLICT DO NOTHING`,
    params
  );
/** Into a seat they've just taken. */
async function asStarted(db: Pick<PoolClient, "query">, lobbyId: string, userId: string, seasonId: string, n: number, kind: string): Promise<void> {
  const had = await startedWith(db, userId, seasonId, n, kind);
  if (had) await db.query("UPDATE lobby_seats SET picks = $3, locked_at = $4 WHERE lobby_id = $1 AND user_id = $2", [lobbyId, userId, had.picks && JSON.stringify(had.picks), had.locked_at]);
}

// ---------- a private one ----------

/** Letters work this long after they're made: an old message never opens somebody else's lobby (the daily job lets them go: guests.ts). */
export const LETTERS_DAYS = 60;
/** Lobbies one person can make in a day: counted as they're asked for, here, and as they're there (a release starts this over). */
const MADE_MOST = 20;
const made = ((globalThis as { gysLobbiesMade?: Made }).gysLobbiesMade ??= new Made(MADE_MOST, 86_400_000));
/** Wrong letters tried, by where from (letters-gate.ts). */
const door = ((globalThis as { gysLobbyDoor?: Door }).gysLobbyDoor ??= new Door());

/** Who somebody is among their friends: signed in with an account, as they always are; a guest, by the name they give, with the face the page dealt them or one they've made. */
export interface FriendAsked {
  name?: unknown;
  face?: unknown;
  colour?: unknown;
}
/** A name that'll do, or a no in words before anything's made: `null` for none given. */
export async function friendName(raw: unknown): Promise<string | null> {
  if (raw === undefined || raw === null || raw === "") return null;
  const name = nameOf(raw);
  if (!name || (await nameWontDo(name))) throw new HttpError(400, "Not that one. Try another.", { field: "name" });
  return name;
}
async function friendOf(userId: string, asked: FriendAsked): Promise<{ name: string; colour: string; face: string }> {
  const looks = await looksOf(userId);
  const colour = isPaletteColour(asked.colour) ? asked.colour : looks.colour;
  if (await isGuest(userId)) return { name: (await friendName(asked.name)) ?? `Quick ${colourName(colour)}`, colour, face: partsOf(asked.face) ? (asked.face as string) : looks.face };
  const { rows } = await pool.query<{ name: string }>(`SELECT ${PERSON_NAME_SQL("u")} AS name FROM "user" u WHERE u.id = $1`, [userId]);
  return { name: rows[0]?.name || `Quick ${colourName(looks.colour)}`, ...looks };
}
/** Two of a name at one table are told apart: a guest's asked for another, and somebody with an account is "Sam 2". */
function apartFrom(name: string, there: string[], guest: boolean): string {
  const taken = (x: string) => there.some((y) => alike(y) === alike(x));
  if (!taken(name)) return name;
  if (guest && !name.startsWith("Quick ")) throw new HttpError(409, "Taken here. Add a letter.", { field: "name" });
  for (let i = 2; ; i++) if (!there.includes(`${name} ${i}`)) return `${name} ${i}`;
}

const SEAT = "INSERT INTO lobby_seats (lobby_id, user_id, season_id, episode, kind, name, colour, face, was, private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)";
export interface PrivateMade extends Joined {
  letters: string;
}
/** One of theirs, with them in it. */
export async function makePrivate(userId: string, { board, kind }: { board: Board; kind: LobbyKind }, asked: FriendAsked, o: { anyway?: boolean } = {}): Promise<PrivateMade> {
  if (!isGame(kind)) throw new HttpError(400, "Which game?");
  const { rows: lately } = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM lobbies WHERE host = $1 AND made_at > now() - interval '1 day'", [userId]);
  if (lately[0].n >= MADE_MOST || !made.take(userId)) throw new HttpError(429, "That’s a lot of lobbies for one day. Try again tomorrow.", { why: "lots" });
  try {
    const got = await makeOne(userId, { board, kind }, asked, o);
    made.keep(userId);
    return got;
  } catch (e) {
    made.back(userId);
    throw e;
  }
}
async function makeOne(userId: string, { board, kind }: { board: Board; kind: LobbyGame }, asked: FriendAsked, o: { anyway?: boolean }): Promise<PrivateMade> {
  const [seasonId, n] = [board.season.id, board.episode.n];
  const me = await friendOf(userId, asked);
  const was = await placeFor(userId, seasonId, n, !!o.anyway);
  if (kind === "see") await keepAsks(board);
  const id = randomUUID();
  let letters = "";
  await tx(async (db) => {
    await notStarted(db, userId, seasonId, n, kind);
    for (let i = 0; i < 8 && !letters; i++) {
      const four = newLobbyLetters(() => randomInt(1 << 30) / (1 << 30));
      const { rowCount } = await db.query("INSERT INTO lobbies (id, season_id, episode, kind, n, seats, bots, shut_at, private, host, letters) VALUES ($1, $2, $3, $4, 1, $5, '[]'::jsonb, $6, true, $7, $8) ON CONFLICT (letters) DO NOTHING", [
        id, seasonId, n, kind, PRIVATE_SEATS, board.episode.state === "next" ? board.episode.airAt : null, userId, four,
      ]);
      if (rowCount) letters = four;
    }
    if (!letters) throw new HttpError(500, "Couldn’t make its letters. Try again.");
    await db.query(SEAT, [id, userId, seasonId, n, kind, me.name, me.colour, me.face, was]);
    await asStarted(db, id, userId, seasonId, n, kind);
  });
  await fillIn(userId, board, true);
  return { lobby: id, kind, seasonId, episode: n, already: false, go: lobbyHref(id), letters };
}

export interface LobbyDoor {
  letters: string;
  kind: LobbyGame;
  name: string;
  line: string;
  season: SeasonSaid;
  episode: LobbyEpisode;
  /** Whose it is; null: nobody's in it any more. */
  host: LobbyFace | null;
  who: LobbyFace[];
  of: number;
  /** open; full; aired: it was for an episode that has, and its picks are closed. */
  door: "open" | "full" | "aired";
  closes: string | null;
  /** They're in it already: straight there. */
  yours: string | null;
  /** It's shut to them: they've started this episode, and this is another game on it. */
  started: boolean;
  /** Who a phone with no account would be, till they give a name; or who they are. */
  you: LobbyFace | null;
}
async function byLetters(raw: unknown, from: string): Promise<Row> {
  const wait = door.wait(from);
  const slow = (ms: number) => new HttpError(429, "That’s a few wrong ones. Try again in a minute.", { why: "wait", wait: ms });
  if (wait) throw slow(wait);
  const letters = tidyLetters(typeof raw === "string" ? raw : "");
  const { rows } = isLobbys(letters) ? await pool.query<Row>(`${COUNTED} WHERE l.letters = $1 AND l.made_at > now() - make_interval(days => ${LETTERS_DAYS})`, [letters]) : { rows: [] };
  if (rows[0]) return rows[0];
  const now = door.wrong(from);
  throw now ? slow(now) : new HttpError(404, "Nobody has those letters. Check them with whoever sent them.", { why: "none" });
}
/** Its host's taken them out: they don't come back, by the old letters or the new. */
async function notOut(lobbyId: string, userId: string | null, db: Pick<PoolClient, "query"> = pool): Promise<void> {
  if (userId && (await db.query("SELECT 1 FROM lobby_out WHERE lobby_id = $1 AND user_id = $2", [lobbyId, userId])).rows.length) throw new HttpError(403, "Whoever runs this one took you out of it.", { why: "out" });
}
/** Whose it is: whoever made it, while they're in it, else whoever's been there longest. (Seats come in that order.) */
const hostOf = <T extends { user_id: string }>(l: Row, seats: T[]): T | undefined => (l.private ? (seats.find((s) => s.user_id === l.host) ?? seats[0]) : undefined);
const doorOf = (l: Row): LobbyDoor["door"] => (l.shut_at && l.shut_at.getTime() <= Date.now() ? "aired" : l.people >= (l.seats ?? PRIVATE_SEATS) ? "full" : "open");

/** A private one's door, for anybody with its letters. */
export async function atLobby(raw: unknown, from: string, userId: string | null, once: unknown = null): Promise<LobbyDoor> {
  const l = await byLetters(raw, from);
  await notOut(l.id, userId);
  const [board, { rows: seats }, me, closed] = await Promise.all([
    boardOf(l.season_id, l.episode),
    pool.query<LobbyFace & { user_id: string }>("SELECT user_id, name, colour, face FROM lobby_seats WHERE lobby_id = $1 ORDER BY came_at, id", [l.id]),
    userId ? friendOf(userId, {}) : isOnce(once) ? ((x) => ({ name: `Quick ${colourName(x.colour)}`, ...x }))(dealtBy(once)) : null,
    userId ? closedTo(pool, userId, l.season_id, l.episode) : () => false,
  ]);
  const face = ({ name, colour, face: drawn }: LobbyFace): LobbyFace => ({ name, colour, face: drawn });
  const host = hostOf(l, seats);
  const kind = l.kind as LobbyGame;
  const yours = userId && seats.some((s) => s.user_id === userId) ? l.id : null;
  return {
    letters: l.letters!, kind, name: NAMES[kind], line: lineOf(kind), season: seasonSaid(board.season), episode: board.episode,
    host: host ? face(host) : null, who: seats.map(face), of: l.seats ?? PRIVATE_SEATS, door: doorOf(l), closes: l.shut_at?.toISOString() ?? null,
    yours, you: me, started: !yours && closed(kind),
  };
}

/** Whether somebody new can come in by them, before they're given an account to come in with; and the name they'd have. */
export async function mayComeIn(raw: unknown, from: string, asked: FriendAsked): Promise<void> {
  const l = await byLetters(raw, from);
  const at = doorOf(l);
  if (at !== "open") throw new HttpError(409, at === "aired" ? AIRED : "It’s full", { why: at });
  const name = await friendName(asked.name);
  if (name) apartFrom(name, (await pool.query<{ name: string }>("SELECT name FROM lobby_seats WHERE lobby_id = $1", [l.id])).rows.map((r) => r.name), true);
}
export async function joinByLetters(userId: string, raw: unknown, from: string, asked: FriendAsked, o: { anyway?: boolean } = {}): Promise<Joined> {
  const l = await byLetters(raw, from);
  const as = (already: boolean): Joined => ({ lobby: l.id, kind: l.kind as LobbyKind, seasonId: l.season_id, episode: l.episode, already, go: lobbyHref(l.id) });
  const MINE = "SELECT 1 FROM lobby_seats WHERE lobby_id = $1 AND user_id = $2";
  if ((await pool.query(MINE, [l.id, userId])).rows.length) return as(true);
  await notOut(l.id, userId);
  const [me, guest, board] = [await friendOf(userId, asked), await isGuest(userId), await boardOf(l.season_id, l.episode)];
  const was = await placeFor(userId, l.season_id, l.episode, !!o.anyway);
  const already = await tx(async (db) => {
    // (The lobby's own row held: nobody's the twenty-sixth, and somebody taken out this second has no letters to come back by.)
    const { rows: now } = await db.query<{ letters: string | null }>("SELECT letters FROM lobbies WHERE id = $1 FOR UPDATE", [l.id]);
    if ((await db.query(MINE, [l.id, userId])).rows.length) return true;
    const { rows: there } = await db.query<{ name: string }>("SELECT name FROM lobby_seats WHERE lobby_id = $1", [l.id]);
    await notOut(l.id, userId, db);
    if (now[0]?.letters !== l.letters) throw new HttpError(404, "Those letters have changed. Ask for the new ones.", { why: "none" });
    const at = doorOf({ ...l, people: there.length });
    if (at !== "open") throw new HttpError(409, at === "aired" ? AIRED : "It’s full", { why: at });
    await notStarted(db, userId, l.season_id, l.episode, l.kind);
    await db.query(SEAT, [l.id, userId, l.season_id, l.episode, l.kind, apartFrom(me.name, there.map((x) => x.name), guest), me.colour, me.face, was]);
    await asStarted(db, l.id, userId, l.season_id, l.episode, l.kind);
    return false;
  });
  if (!already) await fillIn(userId, board, true);
  return as(already);
}
/** Its host takes somebody out: at once and for good, and the letters are new ones, which only the host is shown from then on (lobbyOf). */
async function takeOut(l: Row, seats: SeatRow[], hostId: string, seat: unknown): Promise<void> {
  if (hostOf(l, seats)?.user_id !== hostId) throw new HttpError(403, "Only whoever made it can do that");
  if (typeof seat !== "string" || !isUuid(seat)) throw new HttpError(400, "Who?");
  await tx(async (db) => {
    await db.query("SELECT 1 FROM lobbies WHERE id = $1 FOR UPDATE", [l.id]);
    await keepStarted(db, "lobby_id = $1 AND id = $2 AND user_id <> $3", [l.id, seat, hostId]);
    const { rows: gone } = await db.query<{ user_id: string }>("DELETE FROM lobby_seats WHERE lobby_id = $1 AND id = $2 AND user_id <> $3 RETURNING user_id", [l.id, seat, hostId]);
    if (!gone[0]) throw new HttpError(404, "They’re not in it");
    await db.query("INSERT INTO lobby_out (lobby_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [l.id, gone[0].user_id]);
    for (let i = 0; i < 8; i++) {
      const four = newLobbyLetters(() => randomInt(1 << 30) / (1 << 30));
      if ((await db.query("UPDATE lobbies SET letters = $2 WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM lobbies x WHERE x.letters = $2)", [l.id, four])).rowCount) return;
    }
    throw new HttpError(500, "Couldn’t make new letters. Try again.");
  });
}

/**
 * What somebody says of an episode is theirs, whichever lobby they said it in: who goes home is the Elimination pool's whole question and one of What happens next?'s, so what they said in one is there in the
 * other, to change till they start. Only ever into a place they've left empty. `calls`: with neither said here, their own Call it for the episode, on their couch or by themselves (calls.ts), is it; and nothing
 * said in a lobby is ever put there, where their couch would see it.
 */
async function fillIn(userId: string, board: Board, calls = false): Promise<void> {
  const at = board.asked.findIndex((q) => q.about?.m === "out" && (q.shape === "who" || q.shape === "few"));
  const q = at < 0 ? null : board.asks[at];
  const [seasonId, n] = [board.season.id, board.episode.n];
  const { rows } = await pool.query<{ lobby_id: string; kind: string; picks: LobbyPicks | null; open: boolean }>(
    `SELECT s.lobby_id, s.kind, s.picks, s.locked_at IS NULL AND s.done_at IS NULL AND (l.shut_at IS NULL OR l.shut_at > now()) AS open
       FROM lobby_seats s JOIN lobbies l ON l.id = s.lobby_id WHERE s.user_id = $1 AND s.season_id = $2 AND s.episode = $3 AND s.kind IN ('pot', 'see')`,
    [userId, seasonId, n]
  );
  const saidIn = (r: (typeof rows)[number]) => (r.kind === "pot" ? r.picks?.people?.[0] : q ? r.picks?.answers?.[q.id] : undefined);
  const empty = rows.filter((r) => r.open && !saidIn(r) && (r.kind === "pot" || q));
  if (!empty.length) return;
  let who = rows.map(saidIn).find(Boolean);
  if (!who && calls) who = (await pool.query<{ answer: string }>("SELECT answer FROM episode_calls WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND question = 'out'", [userId, seasonId, n])).rows[0]?.answer;
  if (!who || !board.people.some((p) => p.id === who)) return;
  for (const r of empty) {
    if (r.kind === "see" && !q!.choices.some((c) => c.key === who)) continue;
    const picks: LobbyPicks = r.kind === "pot" ? { people: [who] } : { answers: { ...r.picks?.answers, [q!.id]: who } };
    await pool.query("UPDATE lobby_seats SET picks = $3 WHERE lobby_id = $1 AND user_id = $2 AND picks IS NOT DISTINCT FROM $4::jsonb AND locked_at IS NULL AND done_at IS NULL", [r.lobby_id, userId, JSON.stringify(picks), r.picks && JSON.stringify(r.picks)]);
  }
}

/**
 * How far they are on the season as they come. With no place on it they're given one, the episode before, and it isn't put on their shows: they never asked for that. Somebody further back is asked first, since
 * who's left to pick says who's gone; and somebody with a game of their own on it goes on by that game, never by a lobby. Whoever's further on than the episode is let in, and their seat says so.
 */
async function placeFor(userId: string, seasonId: string, n: number, anyway: boolean): Promise<number> {
  const { rows } = await pool.query<{ seen: number; plays: boolean }>(
    `SELECT f.seen_through AS seen,
            EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
                     WHERE m.user_id = $1 AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text) AS plays
       FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id WHERE f.user_id = $1 AND f.season_id = $2`,
    [userId, seasonId]
  );
  const at = rows[0];
  if (!at) {
    await pool.query("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, false, $3) ON CONFLICT DO NOTHING", [userId, seasonId, n - 1]);
    return n - 1;
  }
  if (at.seen >= n - 1) return at.seen;
  if (at.plays || !anyway) throw new HttpError(409, `You’re on Episode ${at.seen + 1}. This one shows who’s left by Episode ${n}.`, { why: "ahead", at: at.seen + 1, may: !at.plays });
  await seenHere(userId, seasonId, at.seen, n - 1);
  return n - 1;
}

// ---------- a lobby ----------

export interface LobbyWho extends LobbyFace {
  /** Their seat: nothing to do with their account. */
  seat: string;
  you?: true;
  /** A private one's: whoever runs it. */
  host?: true;
  /** They've picked. Which, only once you've finished. */
  picked: boolean;
  /** Their picks are as they'll stay: they're watching, or they've finished. */
  in: boolean;
  picks?: LobbyPicks;
  points?: number;
  /** 1 for the best; the same for whoever has the same. */
  place?: number;
}
export interface LobbyWent {
  points: number;
  place: number | null;
  /** Of how many with picks that are as they'll stay. */
  of: number;
  /** Seats whose picks are still to come, or to settle. */
  toCome: number;
  /** How many in a hundred of everybody who's played it they did better than; null until there are enough to say. */
  better: number | null;
  /** Each of theirs, what it got and what for: a person, or (`pick`) what they said to a question. */
  yours: { id: string; pick?: string; points: number; did: Did[] }[];
  /** Who went home. */
  out: string[];
  /** What happens next?: each question's right choices, and how that's known: our results, what the app had already, three people who watched it, or only them ("you": it counts for them till it's known). One
   *  that isn't in either is still open, or they weren't sure. */
  right: Record<string, string[]>;
  by: Record<string, AskBy | "you">;
  /** "What happened?": the ones nobody's settled, to ask them, with what they've said already (a choice's key, "0" for nobody, "unsure"; null: nothing yet). */
  say: (BoardAsk & { said: string | null })[];
}
export interface LobbyRead {
  id: string;
  kind: LobbyGame;
  name: string;
  /** What you do in it. */
  line: string;
  /** Which of its kind on this episode: the first, the second. */
  n: number;
  season: SeasonSaid;
  episode: LobbyEpisode;
  /** Its picks close then (ISO), for everybody; null: yours close as you start. */
  closes: string | null;
  seats: { people: number; bots: number; of: number };
  /** Friends' own: its letters, and whether it's yours to run (whoever made it; once they've left, whoever's been there longest). `letters` null: they've stopped working, or somebody's been taken out, and from
   *  then on they're the host's alone (`host` false: ask whoever that is). Null for a public one. */
  private: { letters: string | null; host: boolean } | null;
  you: { seat: string; /** One or more of them can be there already, from another lobby on the episode (fillIn). */ picks: LobbyPicks | null; /** They can still change. */ open: boolean; started: boolean; done: boolean; /** On an account they never asked for: Keep my score is theirs to have (api/lobbies/keep). */ guest: boolean };
  /** What there is to pick: so many people, or (0) an answer to each question. */
  pick: number;
  people: BoardPerson[];
  asks: BoardAsk[];
  who: LobbyWho[];
  /** How it went. Only for somebody who's finished it, and once it's in (`waiting`: they have, and it isn't). */
  results: LobbyWent | null;
  waiting: boolean;
}

interface SeatRow {
  id: string;
  user_id: string;
  name: string;
  colour: string;
  face: string;
  picks: LobbyPicks | null;
  was: number;
  locked_at: Date | null;
  done_at: Date | null;
}
const NOT_YOURS = "That lobby isn’t one you’re in";
async function seatsOf(lobbyId: string, userId: string): Promise<{ lobby: Row; seats: SeatRow[]; me: SeatRow }> {
  if (!isUuid(lobbyId)) throw new HttpError(404, NOT_YOURS);
  const [{ rows: found }, { rows: seats }] = await Promise.all([
    pool.query<Row>(`${COUNTED} WHERE l.id = $1`, [lobbyId]),
    pool.query<SeatRow>("SELECT id, user_id, name, colour, face, picks, was, locked_at, done_at FROM lobby_seats WHERE lobby_id = $1 AND (kind <> 'watch' OR user_id = $2) ORDER BY came_at, id", [lobbyId, userId]),
  ]);
  const me = seats.find((s) => s.user_id === userId);
  if (!found[0] || !me) throw new HttpError(404, NOT_YOURS);
  return { lobby: found[0], seats, me };
}
/** Picks that are as they'll stay: they've started it, or finished it, or it's aired. */
const settled = (l: Row, s: SeatRow, now = Date.now()) => !!s.locked_at || !!s.done_at || (!!l.shut_at && l.shut_at.getTime() <= now);

/** Whether its episode's been on. Till it has, nobody's finished it, wherever they say so, and nobody says what happened. */
async function hasAired(l: Pick<Row, "season_id" | "episode">): Promise<boolean> {
  const e = (await seasonNow(l.season_id)).episodes.find((x) => x.n === l.episode);
  return !!e && (e.state !== "next" || shut(e));
}

/** Finished somewhere else: where they are on the season has passed the episode since they came. (Somebody who'd seen it before they came finishes it here.) */
async function endedElsewhere(l: Row, me: SeatRow): Promise<void> {
  if (me.done_at || me.was >= l.episode || !(await hasAired(l))) return;
  const { rows } = await pool.query<{ done_at: Date }>(
    `UPDATE lobby_seats s SET done_at = now(), locked_at = COALESCE(s.locked_at, now()) FROM show_follows f
      WHERE s.lobby_id = $1 AND s.user_id = $2 AND s.done_at IS NULL AND f.user_id = s.user_id AND f.season_id = s.season_id AND f.seen_through >= s.episode RETURNING s.done_at`,
    [l.id, me.user_id]
  );
  if (rows[0]) me.done_at = rows[0].done_at;
}

/** What everybody real who's played a kind on an episode picked, public and private, once it's as it'll stay: how many of each and never whose. Not whoever'd seen it before they came. */
const CROWD_MS = 30_000;
const crowdOf = (seasonId: string, n: number, kind: LobbyGame): Promise<CrowdPicks[]> =>
  keep(
    `crowd:${seasonId}:${n}:${kind}`,
    async () =>
      (
        await pool.query<CrowdPicks>(
          `SELECT s.picks, count(*)::int AS n FROM lobby_seats s JOIN lobbies l ON l.id = s.lobby_id
            WHERE s.season_id = $1 AND s.episode = $2 AND s.kind = $3 AND s.picks IS NOT NULL AND s.was < s.episode AND (s.locked_at IS NOT NULL OR l.shut_at <= now()) GROUP BY s.picks`,
          [seasonId, n, kind]
        )
      ).rows,
    CROWD_MS
  );

export async function lobbyOf(userId: string, lobbyId: string): Promise<LobbyRead> {
  const { lobby, seats, me } = await seatsOf(lobbyId, userId);
  if (!isGame(lobby.kind)) throw new HttpError(409, "It’s a watch along", { why: "watch", go: watchHref(lobby.season_id, lobby.episode) });
  const kind = lobby.kind;
  await endedElsewhere(lobby, me);
  const board = await boardOf(lobby.season_id, lobby.episode);
  const finished = !!me.done_at;
  // The one place anything of the episode is read, and it isn't for anybody who hasn't finished it.
  const [night, came] = finished ? await Promise.all([resultsOf(lobby.season_id, lobby.episode), kind === "see" ? asksCame(board) : null]) : [null, null];
  // What they say they saw is so for them, over the whole table, till it's known: never what anybody else has said.
  const theirs = came ? await saidBy(userId, board) : new Map<string, string>();
  const open = came ? board.asks.filter((q) => !came.by[q.id]) : [];
  const word = (id: string) => ((x) => (x && x !== UNSURE ? (x === NOBODY ? [] : [x]) : null))(theirs.get(id));
  const went: (LobbyResults & { did: Record<string, Did[]> }) | null =
    kind === "see"
      ? came && (night || board.facts.own)
        ? { points: {}, did: {}, out: [], right: { ...came.right, ...Object.fromEntries(open.flatMap((q) => ((x) => (x ? [[q.id, x]] : []))(word(q.id)))) } }
        : null
      : night && { ...night, right: {} };
  const now = Date.now();
  const host = hostOf(lobby, seats);
  const bots = lobby.bots.slice(0, botsWith(seats.length)).map((b, i) => ({ ...b, id: `bot-${i + 1}` }));
  const playing: LobbySeat[] = [...seats.filter((s) => settled(lobby, s, now)).map((s) => ({ id: s.id, picks: s.picks })), ...bots.map((b) => ({ id: b.id, picks: b.picks }))];
  const places = went ? placesOf(kind, playing, went, board.asks, lobby.episode) : [];
  const at = new Map(places.map((p) => [p.id, p]));
  // (One answer of five, brought in from another lobby, isn't theirs picked yet.)
  const whole = (picks: LobbyPicks | null) => !!picks && (kind !== "see" || board.asks.every((q) => picks.answers?.[q.id]));
  const whoOf = (seat: string, face: LobbyFace, picks: LobbyPicks | null, isIn: boolean): LobbyWho => {
    const p = at.get(seat);
    return { seat, ...face, picked: whole(picks), in: isIn, ...(went && p && picks ? { picks, points: p.points, place: p.place } : {}) };
  };
  const mine = at.get(me.id);
  const better = went && me.picks ? betterThan(kind, me.picks, await crowdOf(lobby.season_id, lobby.episode, kind), me.was < lobby.episode, went, board.asks, lobby.episode) : null;
  const worth = new Map(board.asks.map((q) => [q.id, q.points]));
  const yours = (r: NonNullable<typeof went>): LobbyWent["yours"] =>
    kind === "few"
      ? (me.picks?.people ?? []).map((id) => ({ id, points: r.points[id] ?? 0, did: r.did[id] ?? [] }))
      : kind === "pot"
        ? (me.picks?.people ?? []).map((id) => ({ id, points: mine?.points ?? 0, did: r.out.includes(id) ? [{ what: "Went home", points: mine?.points ?? 0 }] : [] }))
        : Object.entries(me.picks?.answers ?? {}).map(([id, pick]) => ({ id, pick, points: r.right[id]?.includes(pick) ? (worth.get(id) ?? 0) : 0, did: [] }));
  return {
    id: lobby.id, kind, name: NAMES[kind], line: lineOf(kind), n: lobby.n, season: seasonSaid(board.season), episode: board.episode,
    closes: lobby.shut_at?.toISOString() ?? null,
    seats: { people: seats.length, bots: bots.length, of: lobby.seats ?? SEATS },
    private: lobby.private ? { letters: host?.user_id === userId || !lobby.outs ? lobby.letters : null, host: host?.user_id === userId } : null,
    you: { seat: me.id, picks: me.picks, open: !settled(lobby, me, now), started: !!me.locked_at, done: finished, guest: await isGuest(userId) },
    pick: picksOf(kind), people: board.people, asks: kind === "see" ? board.asks : [],
    who: [
      ...seats.map((s) => ({ ...whoOf(s.id, { name: s.name, colour: s.colour, face: s.face }, s.picks, settled(lobby, s, now)), ...(s.id === me.id ? { you: true as const } : {}), ...(s === host ? { host: true as const } : {}) })),
      ...bots.map((b) => whoOf(b.id, robot(b.name), b.picks, true)),
    ].sort((a, b) => (a.place ?? 99) - (b.place ?? 99)),
    results: went
      ? {
          points: mine?.points ?? 0, place: mine?.place ?? null, of: places.length, toCome: seats.length + bots.length - places.length, better, yours: yours(went),
          out: went.out, right: went.right, by: { ...came?.by, ...Object.fromEntries(open.filter((q) => word(q.id)).map((q) => [q.id, "you" as const])) },
          say: open.map((q) => ({ ...q, question: pastOf(q.question), choices: withNobody(board, q), said: theirs.get(q.id) ?? null })),
        }
      : null,
    waiting: finished && !went,
  };
}

/** What somebody's said they saw of an episode, by its question. */
const saidBy = async (userId: string, board: Board): Promise<Map<string, string>> =>
  new Map((await pool.query<{ question: string; says: string }>("SELECT question, says FROM lobby_says WHERE user_id = $1 AND season_id = $2 AND episode = $3", [userId, board.season.id, board.episode.n])).rows.map((r) => [r.question, r.says]));
/** A question's choices once it's been: where it's somebody, it can have been nobody. */
function withNobody(board: Board, q: BoardAsk): BoardAsk["choices"] {
  const shape = board.asked[board.asks.findIndex((x) => x.id === q.id)]?.shape;
  return shape === "who" || shape === "few" || shape === "sort" ? [...q.choices, { key: NOBODY, label: "Nobody", photo: null, person: false }] : q.choices;
}
/** How long somebody was in an episode, from pressing Start (or its going out, where they'd pressed it before that) to finishing. */
const watchedFor = (l: Row, s: SeatRow): number => (s.locked_at && s.done_at ? s.done_at.getTime() - Math.max(s.locked_at.getTime(), l.shut_at?.getTime() ?? 0) : 0);
/** Shorter than this and their word is theirs alone: three phones that had watched nothing settled a whole episode for everybody (2026-12-28). */
export const WATCHED_MS = 15 * 60_000;
/** The first person each connection had saying what they saw on an episode: the one whose word counts for everybody. In this process and nowhere else, as letters-gate.ts has it. */
const saying = ((globalThis as { gysLobbySays?: Map<string, string> }).gysLobbySays ??= new Map());
/** "What happened?", as they finish. Theirs to change till it's settled. */
async function sayIt(userId: string, board: Board, says: unknown, from: string | null, watched: boolean): Promise<void> {
  const given = says && typeof says === "object" && !Array.isArray(says) ? Object.entries(says) : [];
  const { by } = await asksCame(board);
  const rows = given.map(([id, x]) => {
    const q = board.asks.find((a) => a.id === id);
    if (!q || typeof x !== "string" || !(x === UNSURE || withNobody(board, q).some((c) => c.key === x))) throw new HttpError(400, "One of its own choices, or not sure");
    return { id, x };
  });
  if (!rows.length) throw new HttpError(400, "What happened?");
  const key = `${from}|${board.season.id}|${board.episode.n}`;
  if (from && watched && !saying.has(key)) {
    if (saying.size > 20_000) saying.delete(saying.keys().next().value!);
    saying.set(key, userId);
  }
  const counts = watched && (!from || saying.get(key) === userId);
  // (One that's been settled since they opened it stands as it is.)
  for (const r of rows.filter((x) => !by[x.id]))
    await pool.query(
      `INSERT INTO lobby_says (user_id, season_id, episode, question, says, counts) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id, season_id, episode, question) DO UPDATE SET says = EXCLUDED.says, said_at = now()`,
      [userId, board.season.id, board.episode.n, r.id, r.x, counts]
    );
  forgetAsks(board.season.id, board.episode.n);
}

/** What somebody does in theirs. */
export async function act(userId: string, lobbyId: string, body: { do?: unknown; picks?: unknown; seat?: unknown; says?: unknown }, from: string | null = null): Promise<LobbyRead | { left: true } | { done: true } | { here: number }> {
  const { lobby, seats, me } = await seatsOf(lobbyId, userId);
  if (body.do === "here") {
    await pool.query("UPDATE lobby_seats SET here_at = now() WHERE lobby_id = $1 AND user_id = $2", [lobby.id, userId]);
    const { rows } = await pool.query<{ here: number }>(ON_IT, [lobby.season_id, lobby.episode]);
    return { here: rows[0].here };
  }
  if (body.do === "leave") {
    // Finished, it's a place in everybody else's table.
    const { rowCount } = await tx(async (db) => {
      await keepStarted(db, "lobby_id = $1 AND user_id = $2 AND done_at IS NULL", [lobby.id, userId]);
      return db.query("DELETE FROM lobby_seats WHERE lobby_id = $1 AND user_id = $2 AND done_at IS NULL", [lobby.id, userId]);
    });
    if (!rowCount) throw new HttpError(409, "You’ve finished this one");
    pages.delete(`${lobby.season_id}:${lobby.episode}`);
    return { left: true };
  }
  if (body.do === "out") {
    await takeOut(lobby, seats, userId, body.seat);
    return lobbyOf(userId, lobby.id);
  }
  if (body.do === "done") {
    if (!(await hasAired(lobby))) throw new HttpError(409, "It hasn’t aired yet");
    await startIn(lobby, userId, true);
    // Where they are on the show goes with it, if this was their next one.
    await seenHere(userId, lobby.season_id, lobby.episode - 1, lobby.episode);
    return isGame(lobby.kind) ? lobbyOf(userId, lobby.id) : { done: true };
  }
  if (!isGame(lobby.kind)) throw new HttpError(400, "There’s nothing to pick in a watch along");
  if (body.do === "say") {
    await endedElsewhere(lobby, me);
    if (!me.done_at || !(await hasAired(lobby))) throw new HttpError(409, "Once you’ve watched it", { why: "watch" });
    if (lobby.kind !== "see") throw new HttpError(400, "There’s nothing to say in this one");
    await sayIt(userId, await boardOf(lobby.season_id, lobby.episode), body.says, from, watchedFor(lobby, me) >= WATCHED_MS);
    return lobbyOf(userId, lobby.id);
  }
  await endedElsewhere(lobby, me);
  if (body.do === "start") {
    await startIn(lobby, userId, false);
    return lobbyOf(userId, lobby.id);
  }
  if (body.do !== "pick") throw new HttpError(400, "do: pick, start, done, say, leave or out");
  const board = await boardOf(lobby.season_id, lobby.episode);
  const picks = readPicks(lobby.kind, body.picks, board);
  if ("problem" in picks) throw new HttpError(400, picks.problem);
  // Held to as it's written: a pick on its way as they started, or as it aired, is too late.
  const { rowCount } = await pool.query(
    `UPDATE lobby_seats s SET picks = $3 FROM lobbies l WHERE l.id = s.lobby_id AND s.lobby_id = $1 AND s.user_id = $2 AND s.locked_at IS NULL AND s.done_at IS NULL AND (l.shut_at IS NULL OR l.shut_at > now())`,
    [lobby.id, userId, JSON.stringify(picks)]
  );
  if (!rowCount) throw new HttpError(409, lobby.shut_at && lobby.shut_at.getTime() <= Date.now() ? AIRED : "Your picks closed as you started", { why: "closed" });
  await fillIn(userId, board);
  return lobbyOf(userId, lobby.id);
}

export interface MyLobby {
  id: string;
  kind: LobbyKind;
  name: string;
  season: SeasonSaid;
  episode: number;
  /** pick: yours are still to make. ready: they're in. waiting: finished, and how it went isn't in. done: it is. */
  at: "pick" | "ready" | "waiting" | "done" | "watch";
  points: number | null;
  place: number | null;
  of: number | null;
  /** How many of those in it are real, you among them; a watch along's isn't said. */
  people: number;
  /** Friends' own. */
  private: boolean;
  go: string;
}
/** The ones they're in, the latest first. */
export async function myLobbies(userId: string): Promise<MyLobby[]> {
  const { rows } = await pool.query<{ id: string; kind: string; season_id: string; episode: number; private: boolean }>("SELECT lobby_id AS id, kind, season_id, episode, private FROM lobby_seats WHERE user_id = $1 ORDER BY came_at DESC LIMIT 20", [userId]);
  const one = async (r: (typeof rows)[number]): Promise<MyLobby | null> => {
    const none = { points: null, place: null, of: null };
    if (!isGame(r.kind)) return { id: r.id, kind: "watch", name: NAMES.watch, season: seasonSaid(await seasonNow(r.season_id)), episode: r.episode, at: "watch", ...none, people: 0, private: false, go: watchHref(r.season_id, r.episode) };
    const l = await lobbyOf(userId, r.id);
    const at = l.results ? "done" : l.waiting ? "waiting" : l.who.some((w) => w.you && w.picked) || !l.you.open ? "ready" : "pick";
    return { id: r.id, kind: r.kind, name: l.name, season: l.season, episode: r.episode, at, ...(l.results ? { points: l.results.points, place: l.results.place, of: l.results.of } : none), people: l.who.filter((w) => !w.bot).length, private: r.private, go: lobbyHref(r.id) };
  };
  // One that can't be read costs that one, not the list.
  const all = await Promise.all(rows.map((r) => one(r).catch((e) => (console.error("[lobbies] one of theirs:", (e as Error).message), null))));
  return all.filter((x): x is MyLobby => !!x);
}
