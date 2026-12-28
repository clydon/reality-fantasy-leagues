import crypto from "crypto";
import type { HeldBy } from "@/lib/game/said";
import type { ChatReaction } from "@/lib/game/types";
import type { Gif } from "@/lib/game/watch-along";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { authorName, messageText, withReactions } from "./chat";
import { requireCouch, type CouchRole } from "./couches";
import { gifFrom, type GifSource } from "./gifs";
import { pool, HttpError } from "./db";
import { notifyLeagueChat } from "./push-events";
import { countsByGame, earlierThan, leagueRoom, lineToChange, linesIn, placeIn, roomState, unreadIn, type OnGameNow, type Room, type SaidRow } from "./said";
import { writeLine } from "./said-write";
import { sayOnce } from "./said-once";
import { textOf } from "../../../rooms/src/filter";
import { TEXT_MAX } from "../../../rooms/src/protocol";
import { guestIn, type Face, type GuestIn, type Night } from "./letters";
import { Talk } from "./letters-gate";
import { tapOf } from "@/lib/sports/late";

// A league's room (docs/PLAN-sports-couch.md B1 session 5; docs/design-round/league-chat-spec.md; migration 0314): the couch's
// talk about a sports league, every message keyed by its couch and league (chat_messages.sports_league), a message about one real
// game carrying that game (sports_event, a thread) and its start (sports_event_at). Reactions, edits and deletes are chat.ts's, so
// a room message behaves as any other. Read as the season chat is (couch-chat.ts): the newest 300, a `v` fingerprint for the
// 5-second poll, `before` for earlier messages, `since` once someone has read back.
//
// Held on the server (said.ts leagueRoom), as its push always was: what's said in a game's thread once it's begun waits for anyone hiding
// its score or watching it as if live, and for anyone behind on their own clock until they reach the moment it was said at. What waits
// isn't sent, nor how many there are: only whose, and on which game (`held`).
//
// Somebody who came by a game's letters (letters.ts) has that game's thread and no other, from the second they came, for as long as they're in it. What they
// type goes through the party's own filter, no faster than they're answered, and buzzes nobody's phone.

export const ROOM_WINDOW = 300;
export const ROOM_PAGE = 100;
const ROOM_SINCE_MAX = 1000;

export interface RoomScope {
  couchId: string;
  league: string;
  role: CouchRole | "viewer" | "guest";
  /** Here by the letters, and what they may have of it. */
  guest?: GuestIn;
  /** Owns the couch (or runs the site): can remove anyone's message. */
  moderator: boolean;
}

/** Who you are in this couch's room about this league. 404 for a couch you're not on. */
export async function roomScope(user: SessionUser, league: string, couchId: string | null): Promise<RoomScope> {
  if (!couchId || !isUuid(couchId)) throw new HttpError(400, "couch required");
  const role = await requireCouch(user, couchId);
  return { couchId, league, role, moderator: role === "owner" || isSuperAdminUser(user) };
}

/** The game a pass is for, as a room (letters.ts guestIn: asked each time, so it's over the second they're out). */
export async function guestScope(user: SessionUser, league: string, pass: string): Promise<RoomScope> {
  const guest = await guestIn(user.id, pass);
  if (guest.league !== league) throw new HttpError(404, "That pass isn't for this league");
  return { couchId: guest.couchId, league, role: "guest", moderator: false, guest };
}

export interface RoomLine {
  id: string;
  userId: string | null;
  name: string;
  type: "message";
  text: string;
  gif?: Gif | null;
  at: string;
  edited: boolean;
  reactions: Record<string, ChatReaction>;
  /** The game it's about (a thread), and that game's start. */
  event: string | null;
  eventAt: string | null;
  /** The game in words ("Eagles at Jets"), as its author's screen named it. */
  eventName: string | null;
  /** The game moment it was said at, when its author was behind live (BACKLOG 306; migration 0465): replays place it there. */
  moment: number | null;
  /** A call's line (Make a game step 5; migration 0466): the call's game (its league id), drawn as a card everyone answers. */
  call: string | null;
  /** A victory lap (C3, sports/laps.ts): the final that earned it, from the fan's team's side. */
  lap?: LapResult;
}

/** The final a victory lap wears: the fan's team, its opponent, the score from the team's side. */
export interface LapResult {
  team: { id: string; short: string; abbreviation: string | null; color: string | null; alt?: string | null };
  opponent: { id: string; short: string; abbreviation: string | null; color: string | null; alt?: string | null };
  score: [number, number];
}

export interface RoomChat {
  messages: RoomLine[];
  more: boolean;
  /** The games with something that waits for you: whose, by name. */
  held: HeldGame[];
  you: { userId: string; canPost: boolean; moderator: boolean };
  gifs?: boolean;
  v: string;
  /** Who else has the game's watch along open, for whoever has it open themselves (sports/here.ts). */
  here?: import("./sports/here").HereOn[];
  /** The game's letters and who's come by them, for the couch. */
  night?: Night;
  /** Take a sip on it (sip.ts), or that it's what the phone has already; and what it says to tell it by. */
  sip?: import("./sip").SipRead | null | "same";
  sipAs?: string;
  /** For somebody who came by them: whose they were, and who everybody is, since none of them's on a couch with them. */
  guest?: { by: string | null; since: string };
  people?: Face[];
}

/** A game whose talk waits for you. `who`: their names; `ids`: theirs, in the same order. */
export interface HeldGame extends HeldBy {
  ids: string[];
  event: string;
  name: string | null;
  /** Its start. */
  at: string | null;
}

type Row = Pick<SaidRow, "id" | "user_id" | "author_name" | "type" | "text" | "gif" | "created_at" | "edited_at" | "sports_event" | "sports_event_at" | "sports_event_name" | "sports_moment" | "sports_call">;

const WHERE = "couch_id = $1 AND sports_league = $2 AND league_id IS NULL AND type = 'message'";

/** The room as this person may have it. `on`: the game they've open on a clock of their own, and where it is. */
export const roomAs = (userId: string, { couchId, league, guest }: Pick<RoomScope, "couchId" | "league" | "guest">, on: OnGameNow | null = null): Promise<Room> =>
  leagueRoom(userId, guest ? { couchId, league, where: `${WHERE} AND sports_event = $3 AND created_at >= $4::timestamptz`, more: [guest.event, guest.since] } : { couchId, league, where: WHERE }, on);

async function linesOf(rows: Row[]): Promise<RoomLine[]> {
  const reacted = new Map((await withReactions(rows)).map((m) => [m.id, m.reactions]));
  // Victory laps (C3): a GIF message (or a line alone, with GIFs off) that a lap row points at wears the final that earned it.
  const laps = new Map<string, LapResult>();
  if (rows.length) {
    const { rows: ls } = await pool.query(`SELECT message_id, team, opponent, score FROM sports_laps WHERE message_id = ANY($1::uuid[])`, [rows.map((m) => m.id)]);
    for (const l of ls) laps.set(l.message_id, { team: l.team, opponent: l.opponent, score: l.score as [number, number] });
  }
  return rows.map((m) => ({
    ...(laps.has(m.id) ? { lap: laps.get(m.id) } : {}),
    id: m.id,
    userId: m.user_id,
    name: m.author_name,
    type: "message" as const,
    text: m.text,
    ...(m.gif ? { gif: m.gif } : {}),
    at: new Date(m.created_at).toISOString(),
    edited: !!m.edited_at,
    reactions: reacted.get(m.id) ?? {},
    event: m.sports_event,
    eventAt: m.sports_event_at ? new Date(m.sports_event_at).toISOString() : null,
    eventName: m.sports_event_name,
    moment: m.sports_moment != null ? Number(m.sports_moment) : null,
    call: m.sports_call ?? null,
  }));
}

/** The room as you may read it: the newest 300 (or everything since a message you've read back to). With `v`, { unchanged }. */
export async function readRoom(user: SessionUser, scope: RoomScope, opts: { v?: string | null; since?: string | null; at?: string | null; on?: OnGameNow | null } = {}): Promise<RoomChat | { unchanged: true; v: string }> {
  const room = await roomAs(user.id, scope, opts.on);
  const { v: said, held: waits } = await roomState(room);
  const held = waits.flatMap(({ event, name, at, who, ids, others, couch }): HeldGame[] => (event ? [{ event, name, at, who, ids, others, couch }] : []));
  const v = crypto.createHash("md5").update([said, JSON.stringify(held), scope.role, scope.moderator].join("|")).digest("hex");
  if (opts.v === v) return { unchanged: true, v };
  const from = await placeIn(room, opts.since, opts.at);
  const { rows, more } = await linesIn(room, { need: from ? ROOM_SINCE_MAX : ROOM_WINDOW, from });
  return {
    messages: await linesOf(rows),
    more: from ? await earlierThan(room, rows[0] ? { at: rows[0].place, id: rows[0].id } : from) : more,
    held,
    you: { userId: user.id, canPost: scope.role !== "viewer", moderator: scope.moderator },
    v,
  };
}

/** The 100 before a message of this room, oldest first, and whether there are more (a tap for Earlier messages; never polled). */
export async function readEarlierRoom(user: SessionUser, scope: RoomScope, opts: { before: string | null; at?: string | null }): Promise<{ messages: RoomLine[]; more: boolean }> {
  const room = await roomAs(user.id, scope);
  const before = await placeIn(room, opts.before, opts.at);
  if (!before) throw new HttpError(404, "That message isn't in this chat");
  const { rows, more } = await linesIn(room, { need: ROOM_PAGE, before });
  return { messages: await linesOf(rows), more };
}

/** A line this much older than its arrival was waiting for a signal. */
const HELD_UP_MS = 10_000;

/**
 * Posts to the room, in a game's thread when `event` names one (its start in `eventAt`, as the author's screen had it: the fold's
 * kickoff, and `eventName` the push's words for it, "Eagles at Jets").
 */
export async function postRoom(
  user: SessionUser,
  scope: RoomScope,
  /** `key`: the phone's own for this line, the same however often it's sent (said-once.ts); `tapped`: when it was, by the server's clock. */
  body: { text?: unknown; gif?: unknown; event?: unknown; eventAt?: unknown; eventName?: unknown; moment?: unknown; key?: unknown; tapped?: unknown },
  src?: GifSource | null,
  /** A victory lap (sports/laps.ts): no push (a moment to find, not a buzz after every win), and its line kept beside its GIF. */
  opts: { quiet?: boolean; line?: string | null } = {}
): Promise<RoomLine> {
  if (scope.role === "viewer") throw new HttpError(403, "Only people on the couch can post here");
  if (scope.guest) return postAsGuest(user, scope.guest, body);
  let gif: Gif | null = null;
  if (body.gif !== undefined && body.gif !== null) {
    if (!src) throw new HttpError(409, "GIFs aren't on here");
    gif = gifFrom(src, body.gif);
    if (!gif) throw new HttpError(400, "That GIF isn't one of KLIPY's");
  }
  const text = opts.line ? messageText(opts.line) : gif ? "GIF" : messageText(body.text);
  const event = typeof body.event === "string" && /^[A-Za-z0-9-]{1,40}$/.test(body.event) ? body.event : null;
  const at = event && typeof body.eventAt === "string" ? new Date(body.eventAt) : null;
  const eventAt = at && !Number.isNaN(at.getTime()) ? at.toISOString() : null;
  const eventName = event && typeof body.eventName === "string" ? body.eventName.slice(0, 80) : null;
  // Said behind live (BACKLOG 306): the author's moment in the game (ms, never ahead of now), so replays place it there.
  const behind = event && typeof body.moment === "number" && Number.isFinite(body.moment) && body.moment > 1e12 && body.moment <= Date.now() + 60_000 ? Math.round(body.moment) : null;
  // Live, and held up by no signal: where the game was as they said it, not as it got here.
  const tapped = event && behind == null ? tapOf(body.tapped, Date.now()) : null;
  const moment = behind ?? (tapped != null && Date.now() - tapped > HELD_UP_MS && Date.now() - tapped < 86_400_000 ? Math.round(tapped) : null);
  const name = authorName(user as { name: string; username?: string | null });
  const { line, again } = await sayOnce({
    user: user as { id: string; name: string; username?: string | null },
    couchId: scope.couchId,
    saidIn: "show",
    episode: null,
    text,
    gif,
    sport: { league: scope.league, event, eventAt, eventName, moment },
  }, body.key);
  if (event && !again) talk.said(`${scope.couchId}|${event}`, user.id, text);
  if (!opts.quiet && !again) notifyLeagueChat({ messageId: line.id, authorId: user.id, authorName: name, text, couchId: scope.couchId, league: scope.league, event, eventName });
  return (await linesOf([line]))[0];
}

/** How fast somebody who came by the letters may type (letters-gate.ts): in this process, as who's on it is. */
const talk = ((globalThis as { gysGuestTalk?: Talk }).gysGuestTalk ??= new Talk());

/** A line from somebody who came by the letters, on the one game: words alone, what the party's filter lets by, and nobody's phone told. It's said when it was
 *  typed, whatever their phone says of where they are: an earlier moment would put it in front of somebody who hasn't got there. */
async function postAsGuest(user: SessionUser, guest: GuestIn, body: { text?: unknown; key?: unknown }): Promise<RoomLine> {
  if (typeof body.text === "string" && body.text.trim().length > TEXT_MAX) throw new HttpError(400, "That's too long to send");
  const said = textOf(body.text);
  if ("why" in said) throw new HttpError(400, said.why === "link" ? "No links or numbers here" : "That won't go here");
  const night = `${guest.couchId}|${guest.event}`;
  const no = talk.may(night, user.id, said.text);
  // (Too soon is a wait, which their phone does for them: src/new/outbox.ts sends it again. The same thing again is a no.)
  if (no) throw "again" in no ? new HttpError(409, "You've just said that") : new HttpError(429, `Wait ${Math.ceil(no.wait / 1000)} seconds, then say it`);
  const { line, again } = await sayOnce(
    {
      user: user as { id: string; name: string; username?: string | null },
      couchId: guest.couchId,
      saidIn: "show",
      episode: null,
      text: said.text,
      sport: { league: guest.league, event: guest.event, eventAt: guest.game.at, eventName: guest.game.name, moment: null },
    },
    body.key
  );
  if (!again) talk.said(night, user.id, said.text);
  return (await linesOf([line]))[0];
}

/**
 * A call's line in its game's chat (Make a game step 5): the question, by its maker, at their moment, pointing at the call's game
 * (`leagueId`), drawn as a card. No push of its own (the made game's own tells the couch). The couch's room for the league, its
 * thread the game's.
 */
export async function postCall(o: { couchId: string; league: string; event: string; eventAt: string | null; eventName: string | null; userId: string; name: string; text: string; leagueId: string; moment: number | null }): Promise<void> {
  await writeLine(pool, {
    user: { id: o.userId, name: o.name },
    couchId: o.couchId,
    saidIn: "show",
    episode: null,
    text: messageText(o.text),
    sport: { league: o.league, event: o.event, eventAt: o.eventAt, eventName: o.eventName, moment: o.moment, call: o.leagueId },
  });
}

/** A message of this room, for reacting, editing or removing; 404 when it isn't one, or it waits for you. */
export async function messageInRoom(user: SessionUser, scope: RoomScope, messageId: string): Promise<{ user_id: string | null; type: string }> {
  return lineToChange(await roomAs(user.id, scope), messageId);
}

/** You've read the room up to `at` (forward only, never past now). */
export async function markRoomRead(userId: string, scope: RoomScope, at: unknown): Promise<void> {
  const parsed = typeof at === "string" ? new Date(at) : new Date();
  const when = (Number.isNaN(parsed.getTime()) ? new Date() : parsed).toISOString();
  await pool.query(
    `INSERT INTO league_chat_reads (couch_id, league, user_id, last_read_at) VALUES ($1, $2, $3, LEAST($4::timestamptz, now()))
     ON CONFLICT (couch_id, league, user_id) DO UPDATE SET last_read_at = GREATEST(league_chat_reads.last_read_at, EXCLUDED.last_read_at)`,
    [scope.couchId, scope.league, userId, when]
  );
}

/** The room's newest few you may read (This week's line, BACKLOG 254 r): read once, never polled. */
export async function readLatest(user: SessionUser, scope: RoomScope, n = 20): Promise<RoomLine[]> {
  return linesOf((await linesIn(await roomAs(user.id, scope), { need: n })).rows);
}

/** How many messages you may read each game's thread has had in the last two weeks (a game row's link to its thread, BACKLOG 254 q). What
 *  waits isn't counted: a number says how much there was to say. */
export async function roomCounts(user: SessionUser, scope: RoomScope): Promise<Record<string, number>> {
  return countsByGame(await roomAs(user.id, scope));
}

/** The Chat tab's badge: others' messages among the newest 300, yours to read, that are newer than what you've read. */
export async function roomUnread(user: SessionUser, scope: RoomScope): Promise<{ unread: number }> {
  return {
    unread: await unreadIn(await roomAs(user.id, scope), (n) => [`(SELECT last_read_at FROM league_chat_reads WHERE couch_id = $1 AND league = $2 AND user_id = $${n})`, [user.id]]),
  };
}
