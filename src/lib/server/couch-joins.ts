import { personName } from "./person-name";
import crypto from "crypto";
import { pickedKindOfGame } from "@/lib/sports/fan-call";
import { askIdOf } from "@/lib/sports/game-asks";
import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { castOf } from "@/lib/game/game-view";
import { doesLine } from "@/lib/game/does-line";
import { resolveFaces } from "@/lib/faces";
import type { LeagueState } from "@/lib/game/types";
import { asItStands } from "./answer-points";
import { nomineeFaces } from "./award-facts";
import { ballotAsk } from "./award-night";
import { isUuid, type SessionUser } from "./auth-helpers";
import { outPreview, takeOut } from "./backstage-members";
import { plainChange, recordChange } from "./change-log";
import { makeCode, normalizeCode } from "./codes";
import { askedBack, couchMembers, ensureOwner, leftWithGames, newCouch, requireCouch } from "./couches";
import { pool, HttpError, withLeagueLock } from "./db";
import { lateStages, seatIn } from "./stages";
import { takesBook } from "./story-key";
import { firstOnesStart } from "./first-move";
import { followLeagueProgress } from "./follows";
import { gameAt, type GameCode } from "./game-invites";
import type { MakeAsk } from "@/lib/sports/make-game";
import { EVERYTHING, seenThrough } from "./guard";
import { joinLeague } from "./join-league";
import { evenOut } from "./even-lives";
import { leagueStates } from "./league-states";
import { leagueSeason, notifyCouchJoined, notifyJoinRequest, notifyLetIn, notifyMemberJoined } from "./push-events";
import { latestAired, seasonSchedules, upNext, type SeasonSchedule } from "./schedule";
import { endedThrough } from "./calls";
import { games, seasonHeaders, type Game } from "./show-space";
import type { SportsOn } from "@/lib/sports/game-title";
import { sportsGameNames } from "./sports/game-names";
import { epName } from "@/lib/game/show-words";
import { callLines } from "./said";
import { settleFaces } from "./settle-faces";

/** A game as its change lines name it: a show's by its own name ("Lineup League": one name a game), a sport's by its kind. */
const joinedName = (g: { name: string; gameName: string; on: unknown }) => (g.on ? g.gameName : g.name.trim() || g.gameName);

// Couches you start, join and leave, and joining the games on them (docs/PLAN-new-design.md step 9; the mock's round2.js
// newCouchSheet, joinRoute, catchupSheet, couchSwitch and settings.js' Who can join).
//
// A couch: anyone starts one (they own it), anyone on it invites with their own code (couch_invites, six letters and
// digits with nothing to misread), and anyone with a code joins it. Someone on a couch in its own right (couch_members.via
// 'couch') stays on it whatever happens to its games; only leaving the couch takes them off, and leaving takes them out of
// its games too (tier 3, each restorable from Recent changes for 30 days, as 6a's Leave these games).
//
// A game on the couch: its Who can join (GhostLogic.joinMode) is open (anyone on the couch joins on their own), ask
// (they ask, whoever runs it lets them in, and they then join on their own) or locked. A game that hasn't started
// (no draft done, no results) takes a new player as classic's join does (into the draft). One that's underway takes
// them as a late joiner made visible at once: castaways that can be on several teams (or no teams: Survival Pool) let them
// start live or catch up from the first episode, one episode at a time on the honor system; an exclusive game starts
// them live with a team from the free agents. Every join is a line in Recent changes.
//
// Spoiler-safe: nothing here says what happened in an episode. A live start's team is picked from who's still in, which
// the join sheet says before anyone asks for it; joining live leaves your mark where it was (you reveal the rest as
// anyone behind does).
const MAX_COUCHES = 25;
const NAME_MAX = 40;

type Queryable = Pick<PoolClient, "query">;

async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/** This person's invite code for the couch: theirs if they have one, else a new one. Since somebody was left with just their games (just-this-game.ts)
 *  it's a new one: the old goes on working for whoever has it, but doesn't bring that somebody back, and this may be the one sent to ask them. */
async function codeFor(db: Queryable, couchId: string, userId: string): Promise<string> {
  const { rows } = await db.query(
    `SELECT code FROM couch_invites WHERE couch_id = $1 AND created_by = $2 AND (expires_at IS NULL OR expires_at > now())
        AND created_at > COALESCE((SELECT max(c.created_at) FROM admin_changes c WHERE c.entity = 'couch' AND c.entity_id = $1::text AND c.action = 'just-games' AND c.undone_at IS NULL), '-infinity')
      ORDER BY created_at LIMIT 1`,
    [couchId, userId]
  );
  if (rows.length) return rows[0].code as string;
  return makeCode(db, async (code) => (await db.query("INSERT INTO couch_invites (code, couch_id, created_by) VALUES ($1, $2, $3) ON CONFLICT (code) DO NOTHING RETURNING code", [code, couchId, userId])).rows.length > 0);
}

const nameOf = (user: SessionUser) => personName(user);

// ---------- couches ----------

/** Start a couch: you own it, and here's your code to send. */
export async function startCouch(user: SessionUser, rawName: unknown): Promise<{ id: string; name: string; code: string }> {
  const name = typeof rawName === "string" ? rawName.trim().replace(/\s+/g, " ") : "";
  if (!name) throw new HttpError(400, "Give the couch a name");
  if (name.length > NAME_MAX) throw new HttpError(400, `Keep it under ${NAME_MAX} characters`);
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM couch_members WHERE user_id = $1", [user.id]);
  if (rows[0].n >= MAX_COUCHES) throw new HttpError(429, `You're on ${MAX_COUCHES} couches. Leave one first.`);
  return tx(async (c) => {
    const id = await newCouch(c, name, user.id);
    await c.query("INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'owner', 'couch')", [id, user.id]);
    return { id, name, code: await codeFor(c, id, user.id) };
  });
}

/** Your code for a couch you're on (anyone on it can invite). */
export async function inviteCode(user: SessionUser, couchId: string): Promise<{ code: string }> {
  const role = await requireCouch(user, couchId);
  if (role === "viewer") throw new HttpError(403, "Only people on the couch invite to it");
  return { code: await codeFor(pool, couchId, user.id) };
}

/**
 * A new code for a couch you're on (step 15 part 1, from Noticed: invite codes never expire): your old one stops working (it's
 * retired, kept for the record) and a new one is made. Anyone already on the couch stays; nobody else's code changes.
 */
export async function newInviteCode(user: SessionUser, couchId: string): Promise<{ code: string }> {
  const role = await requireCouch(user, couchId);
  if (role === "viewer") throw new HttpError(403, "Only people on the couch invite to it");
  return tx(async (c) => {
    await c.query("UPDATE couch_invites SET expires_at = now() WHERE couch_id = $1 AND created_by = $2 AND (expires_at IS NULL OR expires_at > now())", [
      couchId,
      user.id,
    ]);
    return { code: await codeFor(c, couchId, user.id) };
  });
}

/** Whoever started a couch (its owner) renames it (step 15 part 1, from Noticed: no couch rename or hand-off). */
export async function renameCouch(user: SessionUser, couchId: string, rawName: unknown): Promise<{ name: string }> {
  if ((await requireCouch(user, couchId)) !== "owner") throw new HttpError(403, "Whoever started the couch names it");
  const name = typeof rawName === "string" ? rawName.trim().replace(/\s+/g, " ") : "";
  if (!name) throw new HttpError(400, "Give the couch a name");
  if (name.length > NAME_MAX) throw new HttpError(400, `Keep it under ${NAME_MAX} characters`);
  await pool.query("UPDATE couches SET name = $2 WHERE id = $1", [couchId, name]);
  return { name };
}

/** The owner hands the couch on to someone else on it, who can rename it and hand it on again; the owner stays on it. */
export async function handOnCouch(user: SessionUser, couchId: string, to: unknown): Promise<{ owner: string }> {
  if ((await requireCouch(user, couchId)) !== "owner") throw new HttpError(403, "Only whoever started the couch hands it on");
  if (typeof to !== "string" || to === user.id) throw new HttpError(400, "Hand it to someone else on the couch");
  return tx(async (c) => {
    const { rows } = await c.query("SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couchId, to]);
    if (!rows.length) throw new HttpError(404, "They're not on the couch");
    await c.query("UPDATE couch_members SET role = 'member' WHERE couch_id = $1 AND user_id = $2", [couchId, user.id]);
    await c.query("UPDATE couch_members SET role = 'owner', via = 'couch' WHERE couch_id = $1 AND user_id = $2", [couchId, to]);
    return { owner: to };
  });
}

/** The couch a code leads to: a couch's invite, else (so the couch's old codes still work) a league's join code. A deleted
 *  couch's codes lead nowhere until it's restored (the desk's Delete: docs/PLAN-desk-parity.md part 6d). */
async function couchOfCode(code: string): Promise<{ couchId: string; from: string | null; /** When it was made; null for a game's old one. */ at: Date | null } | null> {
  if (!code) return null;
  const { rows } = await pool.query(
    `SELECT i.couch_id, i.created_at, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS from_name FROM couch_invites i JOIN couches c ON c.id = i.couch_id AND c.deleted_at IS NULL
       LEFT JOIN "user" u ON u.id = i.created_by
      WHERE i.code = $1 AND (i.expires_at IS NULL OR i.expires_at > now())`,
    [code]
  );
  if (rows.length) return { couchId: rows[0].couch_id, from: rows[0].from_name ?? null, at: rows[0].created_at };
  // (A game made since, given the same letters as another's own link: that link's still to its game alone.)
  const { rows: league } = await pool.query(
    "SELECT l.couch_id FROM leagues l JOIN couches c ON c.id = l.couch_id AND c.deleted_at IS NULL WHERE l.join_code = $1 AND NOT EXISTS (SELECT 1 FROM game_invites i WHERE i.code = $1)",
    [code]
  );
  return league.length ? { couchId: league[0].couch_id, from: null, at: null } : null;
}

/** Whether a code is from before its couch left this person with just their games (couches.ts leftWithGames): it's no way back onto it. */
async function fromBefore(found: { couchId: string; at: Date | null }, userId: string): Promise<boolean> {
  const left = await leftWithGames(pool, found.couchId, userId);
  return !!left && (!found.at || found.at < left);
}

export interface CouchInvite {
  code: string;
  couch: { id: string; name: string; size: number; faces: { userId: string; name: string; /** As drawn: a photo is only their couches' to see. */ face: string | null; colour: string | null }[] };
  /** Whoever's code it is: "riley saved you a seat". */
  from: string | null;
  signedIn: boolean;
  /** You're on it already. */
  onIt: boolean;
  /** You were left with just these games (docs/PLAN-ways-in.md), and this link's from before: it opens them, and says nothing of the couch. */
  theirs?: true;
  /** A game's own link (game-invites.ts): to this one game, and nothing here is of its couch. */
  just?: true;
  /** The shows the couch is playing now, each with its games and who may join them. */
  seasons: CouchSeason[];
}

export interface CouchSeason {
  seasonId: string;
  name: string;
  seasonNumber: number | null;
  /** What its network calls it, where that isn't its number (season-name.js). */
  seasonCalled: string | null;
  artUrl: string | null;
  /** Its wide picture, for a band over its games. */
  wideUrl: string | null;
  /** The next episode to air, and the last that has. */
  next: number | null;
  /** An award show: one night, so there's no episode that's next. */
  oneNight?: true;
  aired: number;
  games: JoinGame[];
  /** A sport's season: its league ("football/nfl"). Nobody's asked how far they are in one: a sport is live. Absent for a show. */
  sportsLeague?: string;
}

/** A couch nobody's told of. */
const NO_COUCH: CouchInvite["couch"] = { id: "", name: "", size: 0, faces: [] };

/** What a game's own link opens on (GET /api/games/invite/[code]; game-invites.ts): that game, who sent it, and who's in it by the face each chose. Open
 *  signed out too. Whose couch it's on is nobody's to be told, whoever's looking, and how far each player is waits till you're one of them. */
export async function gameInvite(rawCode: unknown, viewer: SessionUser | null): Promise<CouchInvite> {
  const found = await gameAt(rawCode);
  const seasons = await bySeason(await couchGameList(viewer, found.couchId, { says: true, only: found.leagueId }));
  if (!seasons.length) throw new HttpError(404, "No game with that code. Check it with whoever sent it.");
  const [{ rows: looks }, { rows: on }] = await Promise.all([
    pool.query("SELECT m.user_id, s.face, s.colour FROM league_memberships m LEFT JOIN user_settings s ON s.user_id = m.user_id WHERE m.league_id = $1", [found.leagueId]),
    pool.query("SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $2", [found.couchId, viewer?.id ?? null]),
  ]);
  const drawn = resolveFaces(looks.map((r) => ({ id: r.user_id as string, face: (r.face as string | null) ?? null })));
  const look = new Map(looks.map((r) => [r.user_id as string, { face: drawn.get(r.user_id) ?? null, colour: (r.colour as string | null) ?? null }]));
  return {
    code: found.code,
    couch: NO_COUCH,
    from: found.from,
    signedIn: !!viewer,
    onIt: on.length > 0,
    just: true,
    seasons: seasons.map((s) => ({ ...s, games: s.games.map((g) => ({ ...g, faces: g.faces.map((f) => ({ ...f, ...look.get(f.userId) })) })) })),
  };
}

/** What an invite opens on (GET /api/couches/invite/[code]): the couch, then its games. Open signed out (the code is the key). */
export async function couchInvite(rawCode: unknown, viewer: SessionUser | null): Promise<CouchInvite> {
  const code = normalizeCode(rawCode);
  const found = await couchOfCode(code);
  if (!found) throw new HttpError(404, "No couch with that code. Check it with whoever sent it.");
  const { rows } = await pool.query("SELECT id, name FROM couches WHERE id = $1 AND deleted_at IS NULL", [found.couchId]);
  if (!rows.length) throw new HttpError(404, "No couch with that code. Check it with whoever sent it.");
  const members = (await couchMembers([found.couchId])).get(found.couchId) ?? [];
  const list = await couchGameList(viewer, found.couchId, { says: true });
  if (viewer && !members.some((m) => m.userId === viewer.id) && (await fromBefore(found, viewer.id))) {
    const seasons = await bySeason(list.filter((g) => g.you?.playing));
    if (!seasons.length) throw new HttpError(404, "No couch with that code. Check it with whoever sent it.");
    return { code, couch: NO_COUCH, from: found.from, signedIn: true, onIt: false, theirs: true, seasons };
  }
  const faces = resolveFaces(members.map((m) => ({ id: m.userId, face: m.face })));
  return {
    code,
    couch: { id: rows[0].id, name: rows[0].name, size: members.length, faces: members.slice(0, 6).map((m) => ({ userId: m.userId, name: m.name, face: faces.get(m.userId) ?? null, colour: m.colour })) },
    from: found.from,
    signedIn: !!viewer,
    onIt: !!viewer && members.some((m) => m.userId === viewer.id),
    // What there is to join: a sport's game that's been played out keeps its row on the couch, and is nothing to a stranger (a couch's own invitation listed
    // 28 of them, a season each, on 2026-12-24).
    seasons: await bySeason(list.filter((g) => !g.ended && !g.played)),
  };
}

/**
 * Join a couch with a code. Already on it: nothing changes (except you're on it in your own right now). `letIn`: an
 * account still waiting to get in (early access) whose invite lets it in (the desk's Who gets in, step 9 part 2), let
 * in with the join.
 */
export async function joinCouch(user: SessionUser, rawCode: unknown, opts: { letIn?: boolean } = {}): Promise<{ couchId: string; name: string; already: boolean }> {
  const found = await couchOfCode(normalizeCode(rawCode));
  if (!found) throw new HttpError(404, "No couch with that code. Check it with whoever sent it.");
  if (await fromBefore(found, user.id)) throw new HttpError(403, "That link's from before. Ask for a new one.");
  const { rows: count } = await pool.query("SELECT count(*)::int AS n FROM couch_members WHERE user_id = $1", [user.id]);
  const joined = await tx(async (c) => {
    const { rows } = await c.query("SELECT name FROM couches WHERE id = $1 AND deleted_at IS NULL FOR UPDATE", [found.couchId]);
    if (!rows.length) throw new HttpError(404, "No couch with that code. Check it with whoever sent it.");
    if (opts.letIn) await c.query(`UPDATE "user" SET approved = true WHERE id = $1`, [user.id]);
    const { rows: was } = await c.query("SELECT via FROM couch_members WHERE couch_id = $1 AND user_id = $2", [found.couchId, user.id]);
    if (!was.length && count[0].n >= MAX_COUCHES) throw new HttpError(429, `You're on ${MAX_COUCHES} couches. Leave one first.`);
    await c.query(
      `INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'member', 'couch')
       ON CONFLICT (couch_id, user_id) DO UPDATE SET via = 'couch'`,
      [found.couchId, user.id]
    );
    await ensureOwner(c, found.couchId);
    await askedBack(c, found.couchId, user.id);
    return { couchId: found.couchId, name: rows[0].name as string, already: was.length > 0 };
  });
  // Everyone already on it hears (step 15 part 2: Invites and join requests), once it's committed.
  if (!joined.already) {
    await settleFaces(user.id);
    notifyCouchJoined(joined.couchId, user.id, nameOf(user));
  }
  return joined;
}

export interface LeaveCouch {
  name: string;
  /** Your games on it: leaving takes you out of them. */
  games: string[];
  drafted: boolean;
  /** Why you can't (the last Commissioner of a game there), or null. */
  problem: string | null;
  /** You started it: someone else will own it. */
  owner: boolean;
  batch: string | null;
}

/** Leave a couch (tier 3): out of its games too (restorable for 30 days), never as a game's last Commissioner. */
export async function leaveCouch(user: SessionUser, couchId: string, preview: boolean): Promise<LeaveCouch> {
  const role = await requireCouch(user, couchId);
  if (role === "viewer") throw new HttpError(404, "Couch not found");
  const mine = (await games(user.id, { couchIds: [couchId] })).filter((g) => g.yourRole);
  const out = await outPreview(mine, user.id);
  const { rows } = await pool.query("SELECT name FROM couches WHERE id = $1", [couchId]);
  const base = { name: rows[0]?.name ?? "the couch", games: out.games, drafted: out.drafted, problem: out.problem, owner: role === "owner" };
  if (preview || out.problem) {
    if (!preview && out.problem) throw new HttpError(409, out.problem);
    return { ...base, batch: null };
  }
  const batch = crypto.randomUUID();
  for (const g of mine) await takeOut(g.leagueId, user.id, { actor: user.id, batch, text: `${out.name} left the couch` });
  await tx(async (c) => {
    await c.query("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couchId, user.id]);
    await ensureOwner(c, couchId);
    const { rows: keep } = await c.query(
      "SELECT EXISTS (SELECT 1 FROM leagues WHERE couch_id = $1) OR EXISTS (SELECT 1 FROM couch_members WHERE couch_id = $1) AS keep",
      [couchId]
    );
    if (!keep[0].keep) await c.query("DELETE FROM couches WHERE id = $1", [couchId]);
  });
  return { ...base, batch };
}

// ---------- the games on a couch ----------

export type JoinMode = "open" | "ask" | "locked";

export interface JoinGame {
  leagueId: string;
  name: string;
  gameName: string;
  /** A sport's game: what it's on (show-space.ts Game.on; BACKLOG 305). */
  on: SportsOn | null;
  gameType: string;
  /** What it has you do, in a line (does-line.ts): only on an invite, which somebody who's never played reads. */
  does?: string | null;
  /** Its questions come out of the book the show's from, so they can give away what's ahead ("Book spoilers"). */
  book?: boolean;
  /** Who wins each award of an award show, on an invite: when it starts, how it's won, and its nominees' faces (in no order that says who's likely). */
  ballot?: { startsAt: string | null; begun: boolean; longShots: boolean; faces: { name: string; photo: string }[]; /** played with films and not with picks: nobody picks, and somebody who comes late is dealt theirs */ films?: true };
  /** A game of public picks (docs/PLAN-sports-couch.md C1, C2): a rivalry's or a fan's call, joined by picking on its card. */
  picked?: "rivalry" | "call" | null;
  /** A question on one game (src/lib/sports/game-asks.ts: the total, a part's winner, the most): its question's id, joined by answering. */
  ask?: string | null;
  seasonId: string | null;
  /** Castaways can be on several teams (or there are no teams): a new player takes nothing and may catch up. */
  shared: boolean;
  mode: JoinMode;
  /** Its draft is done or an episode has results: a new player starts from an episode. */
  underway: boolean;
  /** Its draft has started (done or not): a game with its own teams at its own pace takes nobody new from here (BACKLOG 68). */
  draftStarted: boolean;
  /** The latest episode with results in it (0 for none): "Episodes 1 to 4 have aired". */
  latest: number;
  players: number;
  /** How many castaways a new player picks (0: no team, Survival Pool). */
  teamSize: number;
  /** Who runs it, who'd let you in. */
  runners: string[];
  /** Everyone in it (a seat with an account), oldest seat first: Tonight's Join row shows them. Their face and colour too on a game's own link, whose
   *  reader has no home that knows them (never their photo, which is their couch's to see: null, drawn as their initial). */
  faces: { userId: string; name: string; face?: string | null; colour?: string | null }[];
  ended: boolean;
  /** Archived (step 10 part 2b): the Games sheet folds it into its show's Archive. */
  archived?: boolean;
  /** A game over a span (step 6 of docs/PLAN-sports-data.md): its first and last episode; null to the season's end. */
  span: { from: number; to: number } | null;
  /** The episode it starts with: a game started after a span ended is its run back. Null while it waits for its phase (step A3
   *  of docs/PLAN-start-a-game-gpt.md). */
  start: number | null;
  /** The episode a live start can't matter from (lane 1 part 6): the game's last, in a game ranked over the season (a co-op's couch
   *  wins together) that runs more than one episode. JoinStart offers no live start from it, at every join door. */
  lateFrom: number | null;
  /** Locked down for the season (step 15 part 4: competitive mode): nobody new, whatever Who can join said. */
  lockedDown: boolean;
  /** A game at your own pace (docs/PLAN-own-pace-games.md): everyone in it plays one episode at a time, whenever they watch; a
   *  new player starts where they are. */
  ownPace: boolean;
  /** You, signed in: in it, your request waiting, let in (yours to use). */
  you: { playing: boolean; asked: boolean; letIn: boolean } | null;
  /** A sports game (its show a league's): the join sheet speaks in games and kickoffs, not episodes (BACKLOG 254 o). */
  sport?: boolean;
  /** A game of one sports game: when that game starts (its pick locks then). */
  kickoff?: string | null;
  /** A game of one sports game: that game's provider id, so a league's pages put it on its matchup (docs/design-round/
   *  couch-quiet-journey.md, round 22c: games organized by the game they're on). */
  event?: string | null;
  /** One over several of a league's games in one turn (a week's picks, a day's): how many, and which league. */
  many?: { league: string; games: number };
  /** A game of one week or one game whose games are all final: played out, whatever you've seen (a final is the schedule's news,
   *  never its score), so a finished game keeps its row with its result until it's archived (the main session, 2026-12-20). */
  played?: boolean;
  /** Lane 6 part 24: its one game is an event of several days (a tennis draw, a golf tournament: no teams), on until it's played,
   *  not a day and a half past its start. */
  days?: boolean;
  /** A call (Make a game step 5; BACKLOG 308): its line in the game's chat once it's there (the sports game, who made it, its
   *  question, the game's moment it was made at, else when). Null for a call whose line isn't in yet; absent for any other game. */
  call?: { league: string; event: string; eventName: string | null; by: string; byId: string | null; text: string; at: number; /** What it was made of (its watch along reads how it stands). */ make?: MakeAsk | null } | null;
}

/** What an award show's ballot says of itself at its door. */
async function ballotDoor(seasonId: string, s: LeagueState): Promise<NonNullable<JoinGame["ballot"]>> {
  const [{ rows }, faces] = await Promise.all([pool.query<{ at: Date | null }>("SELECT min(air_at) AS at FROM season_episodes WHERE season_id = $1", [seasonId]), nomineeFaces(seasonId, 4)]);
  const at = rows[0]?.at ?? null;
  return { startsAt: at?.toISOString() ?? null, begun: !!at && at.getTime() <= Date.now(), longShots: !!ballotAsk(s)?.longShots, faces, ...(ballotAsk(s)?.films && { films: true as const }) };
}

/** It's over: a winner, or nobody left, or its span's last episode is in (StateLogic.gameOver); for a game scored outside its
 *  state, its season's (or span's) last episode has aired. */
export function gameOver(s: LeagueState, schedule: SeasonSchedule | undefined): boolean {
  // Step R1 part 2: a game scored outside its state by its pieces (the show's calls, bingo lines), never a league type.
  const pieces = StateLogic.piecesOf(s);
  if (pieces.hasCalls || pieces.hasBingo) return endedThrough(schedule, latestAired(schedule), StateLogic.endEpisode(s));
  // A game at your own pace (docs/PLAN-own-pace-games.md) on a season that's played out is over on the full state at once, not
  // for anyone still catching up in it: it takes new players and stays on the couch's lists until they're all through.
  return StateLogic.gameOver(s) && !StateLogic.GhostLogic.anyCatchingUp(s);
}

/** The game's last episode, when starting live there can't matter: ranked over the season (not a co-op) and longer than one episode. */
function lateFromOf(s: LeagueState, schedule: SeasonSchedule | undefined): number | null {
  const from = StateLogic.startEpisode(s);
  const to = StateLogic.endEpisode(s) ?? schedule?.episodeCount ?? null;
  if (to === null || (from !== null && from === to)) return null;
  const rank = (StateLogic.gameOf(s) as { rank?: { by?: unknown } } | null)?.rank;
  return rank?.by === "coop" ? null : to;
}

/** The episode a sport's game is on, where it's on one alone: its span's, or the only one its season has. A matchup's own season is one game, and a game on
 *  it has no end set: a betting pool on December 3's stood as one to join on the 24th. */
const oneGame = (s: LeagueState, schedule: SeasonSchedule | undefined): number | null => {
  const from = StateLogic.startEpisode(s);
  return from !== null && from === (StateLogic.endEpisode(s) ?? schedule?.episodeCount ?? null) ? from : null;
};

/** Every game on a couch with who may join it, in the couch's order. `says`: what each has you do, for an invite. `only`: this one alone. `seasons`: only
 *  those on these. */
async function couchGameList(viewer: SessionUser | null, couchId: string, { says = false, only, seasons }: { says?: boolean; only?: string; seasons?: Promise<ReadonlySet<string>> } = {}): Promise<JoinGame[]> {
  // A stage of a game in stages is part of its game (joined with it, opened from its page's stages), never a game of its own on the
  // couch: lane 3 part 4's redraft listed "Cut & Redraft · Guillotine" and "· New draft" as blank rows of Home's Games sheet.
  const [all, on] = await Promise.all([games(viewer?.id ?? "", { couchIds: [couchId], ...(only ? { leagueId: only } : {}) }), seasons]);
  const list = all.filter((g) => !g.stageOf && (!on || (!!g.seasonId && on.has(g.seasonId))));
  if (!list.length) return [];
  const ids = list.map((g) => g.leagueId);
  const seasonIds = [...new Set(list.map((g) => g.seasonId).filter((id): id is string => !!id))];
  const [states, { rows: memberRows }, { rows: asks }, schedules, { rows: sportRows }] = await Promise.all([
    leagueStates(ids),
    pool.query(
      `SELECT m.league_id, m.role, m.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name FROM league_memberships m JOIN "user" u ON u.id = m.user_id
        WHERE m.league_id = ANY($1::uuid[]) ORDER BY m.created_at`,
      [ids]
    ),
    viewer
      ? pool.query(
          `SELECT DISTINCT ON (league_id) league_id, decided_at, outcome FROM game_join_requests
            WHERE league_id = ANY($1::uuid[]) AND user_id = $2 ORDER BY league_id, created_at DESC`,
          [ids, viewer.id]
        )
      : Promise.resolve({ rows: [] as { league_id: string; decided_at: Date | null; outcome: string | null }[] }),
    seasonSchedules(seasonIds),
    pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.kind = 'sport' AND ss.id = ANY($1::uuid[])", [seasonIds]),
  ]);
  const sports = new Set(sportRows.map((r) => r.id as string));
  // A call's line in its game's chat (league-chat.ts postCall): which game it's on, and when it was made.
  const callLine = await callLines(list.filter((g) => g.liveCall).map((g) => g.leagueId));
  // A game of questions that knocks players out or ends early (step A11 part 2b of docs/PLAN-start-a-game-gpt.md) as it stands: walked
  // over its answers, so who may join (nobody new once someone's out: part 5c) and whether it's over read the walk. One answers read
  // per such game, side by side; any other game, its state as it is. Step A12 part 4b: a game in stages' stage on another season at your
  // mark there (whether it's ended would tell you how that stage went), read whole when nobody's signed in.
  const stands = new Map(
    await Promise.all(list.filter((g) => states.has(g.leagueId)).map(async (g) => [g.leagueId, (await asItStands(g.leagueId, states.get(g.leagueId) as LeagueState, undefined, viewer ? { userId: viewer.id } : "all")).state] as const))
  );
  const out: JoinGame[] = [];
  for (const g of list) {
    const s = stands.get(g.leagueId);
    if (!s) continue;
    const G = StateLogic.GhostLogic;
    const ask = asks.find((a) => a.league_id === g.leagueId);
    out.push({
      leagueId: g.leagueId,
      name: g.name,
      gameName: g.gameName,
      on: g.on,
      gameType: g.gameType,
      ...(says ? { does: doesLine(StateLogic.gameOf(s), g.on || StateLogic.endEpisode(s) === StateLogic.startEpisode(s) ? null : "episode") } : {}),
      ...(takesBook(s) ? { book: true } : {}),
      ...(says && g.seasonId && G.isBallot(s) ? { ballot: await ballotDoor(g.seasonId, s) } : {}),
      picked: pickedKindOfGame(StateLogic.gameOf(s), StateLogic.AnswerLogic.questions(s)),
      ask: askIdOf(StateLogic.gameOf(s)),
      seasonId: g.seasonId,
      shared: G.sharedJoin(s),
      mode: G.joinMode(s),
      // Step A12 part 4c: a game in stages that has started takes a newcomer as its stages do (live, each by its own rule), so it's under
      // way for joining from its first episode, results or not.
      underway: G.isUnderway(s) || StateLogic.StageLogic.started(s),
      draftStarted: StateLogic.DraftLogic.isStarted(s),
      latest: StateLogic.SpoilerLogic.latestWithResults(s),
      players: s.players.filter((p) => !p.disabled && !G.isGhost(p)).length,
      teamSize: G.teamSize(s),
      runners: memberRows.filter((m) => m.league_id === g.leagueId && (m.role === "commissioner" || m.role === "admin")).map((m) => m.name as string),
      // Tonight's Join row (docs/design-round/tonight-night-spec.md): who's in, as faces, oldest seat first.
      faces: memberRows.filter((m) => m.league_id === g.leagueId).map((m) => ({ userId: m.user_id as string, name: m.name as string })),
      // An archived game (step 10 part 2b) takes nobody new, as a season that's over doesn't. A game scored outside its state
      // (Weekly Calls, Weekly Bingo: step 12) is over once its season's last episode has aired.
      ended: gameOver(s, g.seasonId ? schedules.get(g.seasonId) : undefined) || g.archived,
      ...(g.archived ? { archived: true } : {}),
      span: StateLogic.endEpisode(s) === null || StateLogic.startEpisode(s) === null ? null : { from: StateLogic.startEpisode(s) as number, to: StateLogic.endEpisode(s) as number },
      start: StateLogic.startEpisode(s),
      lateFrom: lateFromOf(s, g.seasonId ? schedules.get(g.seasonId) : undefined),
      lockedDown: G.lockedDown(s),
      ownPace: G.ownPace(s),
      you: viewer ? { playing: !!g.yourRole, asked: !!ask && !ask.decided_at, letIn: ask?.outcome === "let-in" } : null,
      ...(g.liveCall ? { call: callLine.has(g.leagueId) ? { ...callLine.get(g.leagueId)!, make: (s.settings as { make?: MakeAsk }).make ?? null } : null } : {}),
      ...(g.seasonId && sports.has(g.seasonId)
        ? {
            sport: true,
            kickoff: oneGame(s, schedules.get(g.seasonId)) !== null ? (schedules.get(g.seasonId)?.episodes.find((e) => e.number === StateLogic.startEpisode(s))?.airAt ?? null) : null,
          }
        : {}),
    });
  }
  // Each one-game sports game's game (season_events: its episode's one linked game).
  const one = out.flatMap((g) => ((n) => (g.sport && g.seasonId && n !== null ? [{ g, n }] : []))(oneGame(stands.get(g.leagueId) as LeagueState, g.seasonId ? schedules.get(g.seasonId) : undefined)));
  if (one.length) {
    const { rows } = await pool.query(
      // An episode's game may be linked once a part (a half, a quarter: Make a game's parts), so it's the distinct games that count.
      `SELECT e.season_id, e.episode, min(e.event_id) AS event_id, min(e.league) AS league, count(DISTINCT e.event_id)::int AS n, bool_and(COALESCE(f.final, false)) AS played,
              bool_and(e.teams IS NULL) AS days
         FROM season_events e
         JOIN unnest($1::uuid[], $2::int[]) AS w(season_id, episode) ON e.season_id = w.season_id AND e.episode = w.episode
         LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
        GROUP BY e.season_id, e.episode`,
      [one.map((x) => x.g.seasonId), one.map((x) => x.n)]
    );
    const eventOf = new Map(rows.filter((r) => r.n === 1).map((r) => [`${r.season_id}|${r.episode}`, r.event_id as string]));
    const playedOf = new Set(rows.filter((r) => r.played).map((r) => `${r.season_id}|${r.episode}`));
    const daysOf = new Set(rows.filter((r) => r.days && r.n === 1).map((r) => `${r.season_id}|${r.episode}`));
    const manyOf = new Map(rows.filter((r) => r.n > 1).map((r) => [`${r.season_id}|${r.episode}`, { league: r.league as string, games: r.n as number }]));
    for (const { g, n } of one) {
      g.event = eventOf.get(`${g.seasonId}|${n}`) ?? null;
      if (playedOf.has(`${g.seasonId}|${n}`)) g.played = true;
      if (daysOf.has(`${g.seasonId}|${n}`)) g.days = true;
      const many = manyOf.get(`${g.seasonId}|${n}`);
      if (many) g.many = many;
    }
  }
  return out;
}

/** Games grouped by their season, soonest-airing first, each with the show's art and where it is. */
async function bySeason(list: JoinGame[]): Promise<CouchSeason[]> {
  const seasonIds = [...new Set(list.map((g) => g.seasonId).filter((id): id is string => !!id))];
  if (!seasonIds.length) return [];
  const [headers, schedules] = await Promise.all([seasonHeaders(seasonIds), seasonSchedules(seasonIds)]);
  const out: CouchSeason[] = [];
  for (const id of seasonIds) {
    const h = headers.get(id);
    if (!h) continue;
    const sched = schedules.get(id);
    const next = upNext(sched);
    out.push({
      seasonId: id,
      name: h.show.name,
      seasonNumber: h.seasonNumber, seasonCalled: h.seasonCalled,
      artUrl: h.show.artUrl,
      wideUrl: h.show.backdropUrl,
      next: next?.number ?? null,
      ...(h.show.kind === "awards" ? { oneNight: true as const } : {}),
      aired: latestAired(sched),
      games: list.filter((g) => g.seasonId === id),
      ...(h.sportsLeague ? { sportsLeague: h.sportsLeague } : {}),
    });
  }
  return out.sort((a, b) => (a.next ?? 999) - (b.next ?? 999));
}

/** The couch's games and who may join each (GET /api/couches/[id]/games): Commercial break, the join page, a show's Games. */
export async function couchGamesFor(user: SessionUser, couchId: string): Promise<{ seasons: CouchSeason[]; games: JoinGame[] }> {
  const role = await requireCouch(user, couchId);
  const list = await couchGameList(role === "viewer" ? null : user, couchId);
  return { seasons: await bySeason(list.filter((g) => !g.ended)), games: list };
}

/** The same, only the games on these seasons, and only them: a matchup page asks every half a minute (sports/matchup-couch.ts), and what it isn't on was
 *  read, copied and walked for nothing, every show's game of the couch's with it. */
export async function couchGamesOnSeasons(user: SessionUser, couchId: string, seasons: Promise<ReadonlySet<string>>): Promise<JoinGame[]> {
  seasons.catch(() => {}); // awaited below
  const role = await requireCouch(user, couchId);
  return couchGameList(role === "viewer" ? null : user, couchId, { seasons });
}

/** How somebody comes to a game: from the couch it's on (that couch's id), or by the game's own link (docs/PLAN-ways-in.md), whose letters are all it asks. */
export type Door = string | GameCode;

async function gameAtDoor(user: SessionUser, door: Door, leagueId: string): Promise<{ game: Game; state: LeagueState; join: JoinGame }> {
  const byLink = typeof door !== "string";
  const couchId = byLink ? door.couchId : door;
  const none = new HttpError(404, byLink ? "No game with that code. Check it with whoever sent it." : "That game isn't on this couch");
  if (!byLink && (await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "Join the couch first");
  if (!isUuid(leagueId) || (byLink && door.leagueId !== leagueId)) throw none;
  const one = byLink ? { leagueId } : {};
  const list = await couchGameList(user, couchId, byLink ? { only: leagueId } : {});
  const join = list.find((g) => g.leagueId === leagueId);
  const game = (await games(user.id, { couchIds: [couchId], ...one })).find((g) => g.leagueId === leagueId);
  const state = (await leagueStates([leagueId])).get(leagueId);
  if (!join || !game || !state) throw none;
  return { game, state, join };
}

/** Whether somebody at a game's door is there from outside its couch. */
const fromOutside = async (user: SessionUser, door: Door) =>
  typeof door !== "string" && !(await pool.query("SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $2", [door.couchId, user.id])).rows.length;

export interface JoinOptions {
  game: JoinGame;
  /** Underway: start live (the next episode) or, when castaways can be on several teams, catch up from the first. In a game at your
   *  own pace (`game.ownPace`) there's nothing to choose: `live` is where you start, where you are. */
  starts: { live: number; catchUp: number | null } | null;
  /** How far you've seen this show: a live start past it shows who's still in. */
  seen: number | null;
  /** The start these castaways are for, and how many to pick. */
  start: number | null;
  team: number;
  /** What the first of them scores, times over, in a game with a captain (BACKLOG 1186); absent without. */
  captain?: number;
  /** Step A11 part 5c: the game's teams came out of a hat, so yours is dealt when you join (nothing to pick: `pool` is always empty). */
  dealt?: boolean;
  /** A first team's picked on the game's own page, with what everybody costs (PaidLogic): nothing to pick here, and it's where joining goes. */
  onPage?: boolean;
  /** A game at your own pace: who's in it and the episode they're on (null once finished; computer players keep pace), with their
   *  account (null for a computer player) for their face on the join's ruler. Not for somebody at the game's own link: how far each of them is is said to
   *  whoever plays with them, and that's from when they're in. */
  playing?: { userId: string | null; name: string; bot: boolean; week: number | null }[];
  /** Exclusive teams at your own pace: your team comes from the draft everyone does together at the start. */
  drafts?: boolean;
  pool: { id: string; name: string; photo: string | null; tribe: { name: string; colour: string } | null }[];
}

/** Before joining an underway game: where you can start, and (for a start) the castaways to pick your team from. */
export async function joinOptions(user: SessionUser, door: Door, leagueId: string, startAsked: unknown): Promise<JoinOptions> {
  const { game, state, join } = await gameAtDoor(user, door, leagueId);
  const G = StateLogic.GhostLogic;
  const seenMark = game.seasonId ? await seenThrough(user.id, game.seasonId) : 0;
  const seen = seenMark === EVERYTHING ? null : seenMark;
  if (!join.underway) return { game: join, starts: null, seen, start: null, team: 0, pool: [] };
  const live = join.latest + 1;
  if (StateLogic.StageLogic.on(state)) return stagedOptions(leagueId, state, join, seen, live, startAsked);
  const first = G.startChoices(state)[0] ?? 1;
  // A game at your own pace (docs/PLAN-own-pace-games.md): you start where you are (never before the game's start, never behind
  // what you've seen), one episode at a time; nothing to choose.
  // Exclusive teams at your own pace draft together at the game's start (sync point 1): you start there with everyone, and your
  // team comes from the draft (nothing to pick here); once the draft's started, nobody new.
  const together = G.draftsTogether(state);
  if (together && StateLogic.DraftLogic.isStarted(state)) return { game: { ...join, mode: "locked" }, starts: null, seen, start: null, team: 0, pool: [] };
  const paced = together ? (StateLogic.startEpisode(state) ?? 1) : G.ownPace(state) ? ownPaceStart(state, seen, live) : null;
  const starts = paced !== null ? { live: paced, catchUp: null } : { live, catchUp: join.shared && first < live ? first : null };
  const n = paced !== null ? paced : Number(startAsked);
  const start = Number.isInteger(n) && (n === starts.live || n === starts.catchUp) ? n : null;
  const onPage = StateLogic.PaidLogic.on(state), team = together || onPage ? 0 : G.teamSize(state);
  // A game whose teams came out of a hat deals yours as you join (StateLogic.DrawLogic.lateDeal): nothing to pick.
  const dealt = !!team && StateLogic.DrawLogic.dealsLate(state);
  // Who's in an own-pace game and where (the join sheet shows it before you join); computer players keep pace, so no episode.
  const told = paced !== null && !(await fromOutside(user, door));
  const seats =
    told ? new Map((await pool.query("SELECT player_id, user_id FROM league_memberships WHERE league_id = $1", [leagueId])).rows.map((r) => [r.player_id as string, r.user_id as string])) : null;
  const playing =
    told
      ? state.players
          .filter((p) => !p.disabled && !G.isGhost(p))
          .map((p) => {
            const lj = G.lateJoinOf(state, p.id);
            const mark = lj ? (lj.seenThrough ?? (Number.isInteger(lj.startEpisode) ? (lj.startEpisode as number) - 1 : 0)) : null;
            return { userId: seats?.get(p.id) ?? null, name: p.name, bot: !!p.automated, week: lj?.catchingUp && mark !== null ? mark + 1 : null };
          })
      : undefined;
  const more = { ...(dealt ? { dealt } : {}), ...(onPage ? { onPage } : {}), ...(team ? captainIn(state) : {}), ...(playing ? { playing } : {}), ...(together ? { drafts: true } : {}) };
  if (start === null || !team || dealt) return { game: join, starts, seen, start, team, ...more, pool: [] };
  return { game: join, starts, seen, start, team, ...more, pool: poolFrom(state, start, !join.shared) };
}

/** Where a new player starts in a game at your own pace: where they are (their season mark plus one), never before the game's
 *  start, never past the live episode. */
function ownPaceStart(state: LeagueState, seen: number | null, live: number): number {
  const first = StateLogic.GhostLogic.startChoices(state)[0] ?? 1;
  return Math.min(live, Math.max(first, (seen ?? 0) + 1));
}

/** The castaways a late joiner starting at `start` picks their team from (GhostLogic.draftPool), as the join sheet shows them. */
function poolFrom(state: LeagueState, start: number, freeAgents: boolean): JoinOptions["pool"] {
  const ids = new Set(StateLogic.GhostLogic.draftPool(state, start, freeAgents));
  return castOf(StateLogic.SpoilerLogic.viewThrough(state, start - 1))
    .filter((c) => ids.has(c.id))
    .map((c) => ({ id: c.id, name: c.name, photo: c.photo, tribe: c.tribe }));
}

/**
 * Step A12 part 4c: joining a game in stages once it has started: live only (StateLogic.GhostLogic.startChoices: catching up would move
 * the game's mark and each stage's apart), the team, if any, the one the first stage taking a late joiner with a team to pick wants
 * (stages.ts lateStages), from who's still in (or who's free, where its castaways are one team's each), dealt where its teams came
 * out of a hat.
 */
async function stagedOptions(leagueId: string, state: LeagueState, join: JoinGame, seen: number | null, live: number, startAsked: unknown): Promise<JoinOptions> {
  const G = StateLogic.GhostLogic;
  const starts = { live, catchUp: null };
  const start = Number(startAsked) === live ? live : null;
  const { late, picks } = await lateStages(pool, leagueId, state);
  const dealt = late.some((s) => G.teamSize(s.state) > 0 && StateLogic.DrawLogic.dealsLate(s.state));
  if (!picks) return { game: join, starts, seen, start, team: 0, ...(dealt ? { dealt } : {}), pool: [] };
  const team = G.teamSize(picks.state);
  if (start === null) return { game: join, starts, seen, start, team, pool: [] };
  return { game: join, starts, seen, start, team, ...captainIn(picks.state), pool: poolFrom(picks.state, liveIn(picks.state), !G.sharedJoin(picks.state)) };
}
const captainIn = (s: LeagueState): { captain?: number } => ((times) => (times ? { captain: times } : {}))(StateLogic.ActiveRosterLogic.captainTimes(s));

/** A stage's own next episode to play: where a late joiner starts in it, live. */
const liveIn = (s: LeagueState) => StateLogic.SpoilerLogic.latestWithResults(s) + 1;
type LateStages = Awaited<ReturnType<typeof lateStages>>;

/** The team a stage that wants one is given, checked on a copy of it first, as its own late join would check it, so a wrong team writes
 *  nothing. A refusal, in words. */
function teamProblem(picks: LateStages["picks"], name: string, team: string[]): string | null {
  if (!picks) return null;
  const copy = structuredClone(picks.state);
  const seat = seatIn(copy, { id: "zt-join-check", name, color: "" } as Parameters<typeof seatIn>[1]);
  return StateLogic.GhostLogic.begin(copy, seat.id, liveIn(copy), team, { freeAgents: !StateLogic.GhostLogic.sharedJoin(copy) });
}

/**
 * Each stage taking a late joiner starts `playerId` live there (GhostLogic.begin: `team` in the one that wants it, dealt from a hat,
 * nothing to pick in a pool or a game of questions), seen at once, their mark there where they are on its season. A stage whose start
 * fails (it moved on meanwhile, or wants a team too) keeps their seat waiting for its start there (its own late join): those stages'
 * leagues are returned, and said in the log.
 */
async function startInStages(user: SessionUser, late: LateStages["late"], picks: LateStages["picks"], team: string[], playerId: string): Promise<string[]> {
  const G = StateLogic.GhostLogic;
  const waits: string[] = [];
  for (const st of late) {
    const { seasonId } = await leagueSeason(st.id);
    const there = seasonId ? await seenThrough(user.id, seasonId) : 0;
    await withLeagueLock(st.id, async (s, client) => {
      if (!G.needsStart(s, playerId)) return;
      const from = liveIn(s);
      const problem = G.begin(s, playerId, from, st.id === picks?.id ? team : [], { freeAgents: !G.sharedJoin(s) });
      if (problem) {
        console.error(`[stages] ${playerId} waits for a start in ${st.id}: ${problem}`);
        waits.push(st.id);
        return;
      }
      G.convert(s, playerId);
      const at = Math.min(from - 1, there === EVERYTHING ? from - 1 : there);
      const lj = G.lateJoinOf(s, playerId);
      if (lj) lj.seenThrough = at;
      await client.query("UPDATE league_memberships SET results_seen_through = $3 WHERE league_id = $1 AND player_id = $2", [st.id, playerId, at]);
    });
    if (!waits.includes(st.id)) await firstOnesStart(st.id, playerId);
  }
  return waits;
}

/** Where a joiner starts, in the game's Recent changes: "Episode 6", a team's game by its name (epName; one small read a join). */
async function joinEp(seasonId: string | null, n: number): Promise<string> {
  return epName({ episode: "Episode", names: seasonId ? (await sportsGameNames([seasonId])).get(seasonId) : null }, n);
}

/**
 * Step A12 part 4c: someone joins a game in stages that has started (its join rule already read from its stages as they stand:
 * `join.mode`, StateLogic.StageLogic.closed). The team is checked against the stage that wants one before anything's written; then
 * the game's seat (a late joiner from the next episode, seen at once); the game's write seats it in each stage by that stage's own
 * rule (db.ts syncStages: stages.ts seatStage: a late joiner where it's underway, its draft where it's still to start, none where it's
 * over); then each stage taking a late joiner starts them live there (GhostLogic.begin: the team in the one that wants it, dealt from
 * a hat, nothing to pick in a pool or a game of questions), their mark there where they are on its season. A stage whose start fails
 * (it moved on meanwhile, or wants a team too) keeps their seat waiting for its start there (its own late join), said in the log.
 */
async function joinStaged(user: SessionUser, game: Game, state: LeagueState, join: JoinGame, body: { start?: unknown; team?: unknown }, used: (c: Queryable) => Promise<void>) {
  const G = StateLogic.GhostLogic;
  const leagueId = join.leagueId;
  const name = nameOf(user);
  const live = join.latest + 1;
  if (Number(body.start) !== live) throw new HttpError(400, `New players start from Episode ${live}`);
  const team = teamOf(body);
  const { late, picks } = await lateStages(pool, leagueId, state);
  const problem = teamProblem(picks, name, team);
  if (problem) throw new HttpError(400, problem);
  const seasonMark = game.seasonId ? await seenThrough(user.id, game.seasonId) : 0;
  const mark = Math.min(live - 1, seasonMark === EVERYTHING ? live - 1 : seasonMark);
  const from = await joinEp(game.seasonId, live);
  let playerId = "";
  await withLeagueLock(
    leagueId,
    async (s, client) => {
      const { rows: there } = await client.query("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, user.id]);
      if (there.length) throw new HttpError(409, "You're already in it");
      const p = StateLogic.addPlayer(s, name, { stagesOpen: true });
      if (p.active === false) throw new HttpError(409, "Nobody new can join this game");
      // A late joiner from the next episode once the game has results; before its first results (its first episode aired) a seat as
      // any (the game has no draft of its own).
      if (p.lateJoin) {
        const problem = G.begin(s, p.id, live, []);
        if (problem) throw new HttpError(400, problem);
        G.convert(s, p.id);
        const lj = G.lateJoinOf(s, p.id);
        if (lj) lj.seenThrough = mark;
      }
      playerId = p.id;
      await evenOut(s, game.seasonId, client);
      await client.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [
        leagueId,
        user.id,
        p.id,
        mark,
      ]);
      await used(client);
    },
    plainChange(user.id, "member", `${name} joined ${joinedName(game)} from ${from}`)
  );
  const waits = await startInStages(user, late, picks, team, playerId);
  await followLeagueProgress(user.id, leagueId);
  notifyMemberJoined(leagueId, user.id, name, false, { ms: JOIN_UNDO_HOLD_MS });
  return { leagueId, seasonId: game.seasonId, start: live as number | null, catchingUp: false, ...(waits.length ? { waits } : {}) };
}
const teamOf = (body: { team?: unknown }) => (Array.isArray(body.team) ? body.team.filter((x): x is string => typeof x === "string") : []);

/** How long a join's notice to the game's players waits, so the join's Undo (its toast's 10 s, and a slow phone's request) tells nobody. */
const JOIN_UNDO_HOLD_MS = 12_000;

/** Somebody at a game's own link who early access hasn't let in yet: it lets them in, as a couch's code does (lib/signups.ts; the desk's Who gets in). */
const letInBy = (c: Queryable, user: SessionUser) => c.query(`UPDATE "user" SET approved = true WHERE id = $1 AND approved IS NOT TRUE`, [user.id]);

/** Join a game on the couch, or by its own link: open, or let in. Underway: `start` (live or catch up) and `team` (the castaways picked; a game whose
 *  teams came out of a hat deals them instead, and `team` isn't read: GhostLogic.begin). A link puts nobody on the couch: it's a seat, and whose link. */
export async function joinGame(user: SessionUser, door: Door, leagueId: string, body: { start?: unknown; team?: unknown }, o: { /** Nobody in it hears: onto the week's sheet (sports/week-picks.ts). */ quiet?: boolean; /** By a winner tapped, not for the game itself (types.ts Player `came`). */ tapped?: boolean } = {}) {
  const { game, state, join } = await gameAtDoor(user, door, leagueId);
  const came = !o.tapped && !!join.sport;
  if (join.you?.playing) throw new HttpError(409, "You're already in it");
  // Somebody's call, or a question on one game: being in it is having answered, so nobody's told of a new league member (December 24: five answers to one
  // call were five of them).
  const quiet = o.quiet || join.call !== undefined || !!join.ask;
  if (join.ended) throw new HttpError(409, "That game's over");
  if (join.mode === "locked") throw new HttpError(403, join.lockedDown ? "This game is locked down for the season: nobody new joins" : "Nobody new can join this game");
  const { rows: letIn } = await pool.query(
    "SELECT id FROM game_join_requests WHERE league_id = $1 AND user_id = $2 AND outcome = 'let-in' ORDER BY decided_at DESC LIMIT 1",
    [leagueId, user.id]
  );
  if (join.mode === "ask" && !letIn.length) throw new HttpError(403, "Ask to join first");
  const used = async (c: Queryable) => {
    if (letIn.length) await c.query("UPDATE game_join_requests SET outcome = 'joined' WHERE id = $1", [letIn[0].id]);
    if (typeof door === "string") return;
    await c.query("UPDATE league_memberships SET invited_by = $3 WHERE league_id = $1 AND user_id = $2 AND user_id <> $3", [leagueId, user.id, door.by]);
    await letInBy(c, user);
  };
  const name = nameOf(user);
  const G = StateLogic.GhostLogic;

  // Not started yet, or coming back to a seat you left: classic's join (into the draft, or your old seat back).
  const own = state.players.find((p) => p.disabled && p.disabledFromUserId === user.id);
  const ownSeat = !!own;
  if (!join.underway || ownSeat) {
    // Step A12 part 4c: back in a game in stages that has started, the seat is the same in every stage it was in (its team and all);
    // a stage that began while it was away (it went from that one: stages.ts seatStage) takes it as its late joiner, live, with `team`
    // where it wants one, checked first (none given: the seat waits for its start there).
    const back = own && StateLogic.StageLogic.on(state) && StateLogic.StageLogic.started(state) ? await lateStages(pool, leagueId, state) : null;
    const wants = back?.picks && !back.picks.state.players.some((p) => p.id === own?.id) ? back.picks : null;
    const team = teamOf(body);
    if (wants && team.length) {
      const problem = teamProblem(wants, name, team);
      if (problem) throw new HttpError(400, problem);
    }
    await joinLeague(leagueId, user, async (c) => {
      await used(c);
      await recordChange(c, leagueId, null, plainChange(user.id, "member", ownSeat ? `${name} came back to ${joinedName(game)}` : `${name} joined ${joinedName(game)}`));
    }, null, { tell: !quiet, came });
    const waits = back && own ? await startInStages(user, back.late, wants, team, own.id) : [];
    return { leagueId, seasonId: game.seasonId, start: null as number | null, catchingUp: false, ...(waits.length ? { waits } : {}) };
  }
  // Step A12 part 4c: a game in stages that has started, as its stages take a newcomer.
  if (StateLogic.StageLogic.on(state)) return joinStaged(user, game, state, join, body, used);

  const latest = join.latest;
  const live = latest + 1;
  const seasonMark = game.seasonId ? await seenThrough(user.id, game.seasonId) : 0;
  // A game at your own pace: where you are, whatever was asked; exclusive teams, the game's start with everyone (sync point 1).
  const together = G.draftsTogether(state);
  if (together && StateLogic.DraftLogic.isStarted(state)) throw new HttpError(409, "The draft's started: nobody new joins");
  const start = together
    ? (StateLogic.startEpisode(state) ?? 1)
    : G.ownPace(state)
      ? ownPaceStart(state, seasonMark === EVERYTHING ? latest : seasonMark, live)
      : Number(body.start);
  const catchUpFrom = join.shared ? (G.startChoices(state)[0] ?? 1) : null;
  if (!Number.isInteger(start) || (start !== live && start !== catchUpFrom && !G.ownPace(state))) {
    throw new HttpError(400, join.shared ? `Start from Episode ${live}, or catch up from Episode ${catchUpFrom}` : `New players start from Episode ${live}`);
  }
  const team = Array.isArray(body.team) ? body.team.filter((x): x is string => typeof x === "string") : [];
  const catchingUp = start - 1 < latest;
  // Catching up: your league starts at the episode before your start. Live: where you are, so anything since stays for
  // your reveal, as for anyone behind.
  // At your own pace, further back than the game's start: where you are too. The game waits for you there: starting it at the episode before
  // its first moved the show itself on, and named everyone who'd left in the ones between (found 2026-12-23, joining by a link).
  const mark = catchingUp && !G.ownPace(state) ? start - 1 : Math.min(start - 1, seasonMark === EVERYTHING ? start - 1 : seasonMark);
  const from = await joinEp(game.seasonId, start);
  const text = `${name} joined ${joinedName(game)}${catchingUp ? `, catching up from ${from}` : ` from ${from}`}`;
  let playerId = "";
  await withLeagueLock(
    leagueId,
    async (s, client) => {
      const { rows: there } = await client.query("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, user.id]);
      if (there.length) throw new HttpError(409, "You're already in it");
      const p = StateLogic.addPlayer(s, name);
      playerId = p.id;
      if (!p.lateJoin) throw new HttpError(409, "Nobody new can join this game");
      if (came) p.came = true;
      // Exclusive at your own pace: a seat in the draft, with everyone; else the late joiner's start and team.
      const problem = together ? G.paceSeat(s, p.id) : G.begin(s, p.id, start, team, { freeAgents: !join.shared });
      if (problem) throw new HttpError(400, problem);
      // Seen at once: on the couch, a new player plays in the open (classic's ghosts are its own join's).
      if (!together) G.convert(s, p.id);
      const lj = G.lateJoinOf(s, p.id);
      if (lj) lj.seenThrough = mark;
      await evenOut(s, game.seasonId, client);
      await client.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [
        leagueId,
        user.id,
        p.id,
        mark,
      ]);
      await used(client);
    },
    plainChange(user.id, "member", text)
  );
  if (!together && G.teamSize(state)) await firstOnesStart(leagueId, playerId);
  await followLeagueProgress(user.id, leagueId);
  if (!quiet) notifyMemberJoined(leagueId, user.id, name, false, { ms: JOIN_UNDO_HOLD_MS });
  return { leagueId, seasonId: game.seasonId, start, catchingUp };
}

/** Ask to join a game whose Who can join is "Ask me first"; whoever runs it hears. */
export async function askToJoin(user: SessionUser, door: Door, leagueId: string): Promise<{ asked: true }> {
  const { join } = await gameAtDoor(user, door, leagueId);
  const code = typeof door === "string" ? null : door.code;
  if (join.you?.playing) throw new HttpError(409, "You're already in it");
  if (join.mode === "locked") throw new HttpError(403, "Nobody new can join this game");
  if (join.mode === "open") throw new HttpError(409, code ? "Anyone with the link can join this one" : "Anyone on the couch can join this one");
  if (join.you?.letIn) throw new HttpError(409, "You're let in already: join it");
  const { rows } = await pool.query(
    `INSERT INTO game_join_requests (league_id, user_id, code) VALUES ($1, $2, $3)
     ON CONFLICT (league_id, user_id) WHERE decided_at IS NULL DO NOTHING RETURNING id`,
    [leagueId, user.id, code]
  );
  if (code) await letInBy(pool, user);
  if (rows.length) notifyJoinRequest(rows[0].id, leagueId, join.seasonId, nameOf(user), joinedName(join));
  return { asked: true };
}

/** Take back a request that's still waiting. */
export async function withdrawAsk(user: SessionUser, door: Door, leagueId: string): Promise<{ asked: false }> {
  if (typeof door === "string") await requireCouch(user, door);
  if (!isUuid(leagueId) || (typeof door !== "string" && door.leagueId !== leagueId)) throw new HttpError(404, "That game isn't on this couch");
  await pool.query(
    "UPDATE game_join_requests SET decided_at = now(), decided_by = $2, outcome = 'withdrawn' WHERE league_id = $1 AND user_id = $2 AND decided_at IS NULL",
    [leagueId, user.id]
  );
  return { asked: false };
}

export interface JoinRequest {
  id: string;
  leagueId: string;
  gameName: string;
  userId: string;
  name: string;
  at: string;
  /** On the couch less than a week. */
  newToCouch: boolean;
  /** Not on it: they came by the game's own link, and whose (a first name; null when that's not known). */
  outside?: { by: string | null };
}

/** The requests waiting on these games (Backstage's Needs you, for whoever runs them). */
export async function requestsFor(games: { leagueId: string; name: string; gameName: string; on: unknown }[]): Promise<JoinRequest[]> {
  if (!games.length) return [];
  const { rows } = await pool.query(
    `SELECT r.id, r.league_id, r.user_id, r.created_at, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name, l.couch_id,
            (SELECT left(split_part(COALESCE(NULLIF(trim(h.name), ''), h.username), ' ', 1), 15) FROM game_invites i JOIN "user" h ON h.id = i.created_by WHERE i.code = r.code) AS by_name,
            (SELECT cm.joined_at FROM couch_members cm WHERE cm.couch_id = l.couch_id AND cm.user_id = r.user_id) AS joined_at
       FROM game_join_requests r JOIN "user" u ON u.id = r.user_id JOIN leagues l ON l.id = r.league_id
      WHERE r.league_id = ANY($1::uuid[]) AND r.decided_at IS NULL ORDER BY r.created_at`,
    [games.map((g) => g.leagueId)]
  );
  const week = 7 * 24 * 3600 * 1000;
  return rows.map((r) => ({
    id: r.id,
    leagueId: r.league_id,
    gameName: ((g) => (g ? joinedName(g) : "the game"))(games.find((g) => g.leagueId === r.league_id)),
    userId: r.user_id,
    name: r.name,
    at: new Date(r.created_at).toISOString(),
    newToCouch: !!r.joined_at && Date.now() - new Date(r.joined_at).getTime() < week,
    ...(r.joined_at ? {} : { outside: { by: (r.by_name as string | null) ?? null } }),
  }));
}

/** Let someone in (they then join on their own) or decline, quietly. For whoever runs the game. */
export async function answerRequest(user: SessionUser, couchId: string, requestId: string, letIn: boolean): Promise<{ ok: true }> {
  await requireCouch(user, couchId);
  if (!isUuid(requestId)) throw new HttpError(404, "That request has been answered");
  const { rows } = await pool.query(
    `SELECT r.id, r.league_id, r.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name, l.couch_id, l.name AS league_name,
            CASE WHEN NOT EXISTS (SELECT 1 FROM couch_members cm WHERE cm.couch_id = l.couch_id AND cm.user_id = r.user_id) THEN r.code END AS code
       FROM game_join_requests r JOIN "user" u ON u.id = r.user_id JOIN leagues l ON l.id = r.league_id
      WHERE r.id = $1 AND r.decided_at IS NULL`,
    [requestId]
  );
  const r = rows[0];
  if (!r || r.couch_id !== couchId) throw new HttpError(404, "That request has been answered");
  const { rows: me } = await pool.query("SELECT role FROM league_memberships WHERE league_id = $1 AND user_id = $2", [r.league_id, user.id]);
  if (!(me[0]?.role === "commissioner" || me[0]?.role === "admin")) throw new HttpError(403, "Only whoever runs the game answers");
  const game = (await games(user.id, { couchIds: [couchId] })).find((g) => g.leagueId === r.league_id);
  // A game locked down since they asked (step 15 part 4) takes nobody new: decline is still yours.
  const st = letIn ? (await leagueStates([r.league_id])).get(r.league_id) : null;
  if (st && StateLogic.GhostLogic.lockedDown(st)) throw new HttpError(409, "This game is locked down for the season: nobody new joins");
  await tx(async (c) => {
    const { rowCount } = await c.query("UPDATE game_join_requests SET decided_at = now(), decided_by = $2, outcome = $3 WHERE id = $1 AND decided_at IS NULL", [
      requestId,
      user.id,
      letIn ? "let-in" : "declined",
    ]);
    if (!rowCount) throw new HttpError(404, "That request has been answered");
    if (letIn) await recordChange(c, r.league_id, null, plainChange(user.id, "member", `Let ${r.name} into ${game ? joinedName(game) : r.league_name}`));
  });
  if (letIn) notifyLetIn(r.id, r.league_id, game?.seasonId ?? null, r.user_id, nameOf(user), game ? joinedName(game) : r.league_name, (r.code as string | null) ?? null);
  return { ok: true };
}
