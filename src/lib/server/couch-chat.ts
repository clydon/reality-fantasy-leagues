import crypto from "crypto";
import { revealedBy } from "@/lib/game/chat-fold";
import type { HeldBy, SaidIn } from "@/lib/game/said";
import type { ChatReaction } from "@/lib/game/types";
import { isReadyQuestion } from "@/lib/hub/questions";
import type { Gif } from "@/lib/game/watch-along";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { authorMark, authorName, editMessage, messageText, withReactions } from "./chat";
import { requireCouch, type CouchRole } from "./couches";
import { gifFrom, type GifSource } from "./gifs";
import { pool, HttpError } from "./db";
import { seenThrough, switchOn } from "./guard";
import { hiddenFromGroup } from "./late-join";
import { notifyCouchChat } from "./push-events";
import { earlierThan, inChat, lastOut, lineToChange, linesIn, placeIn, revealedIn, roomState, seasonRoom, unreadIn, type Room, type SaidRow } from "./said";
import { writeLine } from "./said-write";
import { games } from "./show-space";
import { ask } from "./ask";

// One chat per couch and show (docs/PLAN-new-design.md step 4; GET/POST /api/seasons/[id]/chat?couch=). A line says its couch and season
// (said-write.ts), and the episode it's held to (placeOf); one from before migration 0510 may say only the game it was typed in (league_id), so
// the conversation is what's in the couch's games there and what's on its season. What's said in a watch along is the couch's too, and isn't
// here yet (said.ts inChat: docs/PLAN-talk.md slice 4).
//
// Spoiler-safe on the server (said.ts, the one way out for anybody's words; chat-fold.ts): once an episode you haven't seen has aired,
// everyone else's messages from its airtime on wait, until you ask (`unfold`); on a season watched at its own pace (step 14 part 2), a
// message carrying its author's mark only while that's past yours. What waits isn't sent, nor how many there are, nor when: only whose
// (`fold`). Kept small for its 5-second poll (docs/HOSTING.md): `v` fingerprints what you may read and whose waits, worked out in the
// database, so an unchanged chat sends 32 characters, and one more message that waits changes nothing.
//
// Earlier messages (step 15 part 4): a read sends the newest 300 and says whether there are more; `before` reads the 100 before
// a message, folded the same way, only when someone taps for them; and once they have, the open chat's poll asks `since` the
// window it started from, so what they've read back to never slides away as new messages come in. Each of those carries the
// message's time too (`at`), so a message deleted meanwhile still says where to read from: the next one on (or the ones before).

/** The newest a read sends, and an earlier page's size. */
export const CHAT_WINDOW = 300;
export const CHAT_PAGE = 100;
/** A read from where you'd read back to (`since`) sends at most this many. */
const CHAT_SINCE_MAX = 1000;

export interface ChatScope {
  couchId: string;
  seasonId: string;
  /** The couch's games on the season, in the couch's order: their chat is this conversation. */
  leagueIds: string[];
  /** The first of them, whose people hear of a new message; null on a show the couch only watches. */
  postTo: string | null;
  role: CouchRole | "viewer";
  /** Runs a game here, or owns the couch: can remove anyone's message, and reveal lines. */
  moderator: boolean;
  /** Someone the couch's games can't see yet (a ghost, late-join.ts): no chat until then. Catching up in the open is
   *  fine: the fold keeps it spoiler-safe (step 9). */
  out: boolean;
}

/** `?unfold=<episode>`: what you've asked to be shown through ("Show them anyway"), on a read and on what you do to a message it showed. */
export function unfoldOf(req: Request): number | null {
  const n = Number(new URL(req.url).searchParams.get("unfold"));
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Who you are in this couch's chat about this season. 404 for a couch you're not on, or a season that isn't. */
export async function chatScope(user: SessionUser, seasonId: string, couchId: string | null): Promise<ChatScope> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  if (!couchId) throw new HttpError(400, "couch required");
  const [role, { rows }] = await Promise.all([requireCouch(user, couchId), ask(pool, "SELECT 1 FROM show_seasons WHERE id = $1", [seasonId])]);
  if (!rows.length) throw new HttpError(404, "Season not found");
  const here = await games(user.id, { couchIds: [couchId], seasonId });
  const leagueIds = here.map((g) => g.leagueId);
  const out = leagueIds.length ? (await hiddenFromGroup(leagueIds)).has(user.id) : false;
  return {
    couchId,
    seasonId,
    leagueIds,
    postTo: leagueIds[0] ?? null,
    role,
    moderator: role === "owner" || isSuperAdminUser(user) || here.some((g) => g.yourRole === "commissioner" || g.yourRole === "admin"),
    out,
  };
}

/** The conversation as this person may have it (said.ts): $1 its games, $2 the couch, $3 the season. `unfold`: what they've asked to be shown. */
const roomFor = (user: SessionUser, scope: ChatScope, unfold: number | null = null): Promise<Room> =>
  seasonRoom(
    user.id,
    {
      couchId: scope.couchId,
      seasonId: scope.seasonId,
      where: `(league_id = ANY($1::uuid[]) OR (league_id IS NULL AND couch_id = $2 AND season_id = $3)) AND ${inChat("chat_messages")}`,
      params: [scope.leagueIds, scope.couchId, scope.seasonId],
      out: scope.out,
    },
    unfold
  );

export interface ChatLine {
  id: string;
  userId: string | null;
  name: string;
  type: "message" | "reveal";
  text: string;
  /** A GIF message's picture (0156). */
  gif?: Gif | null;
  at: string;
  edited: boolean;
  reactions: Record<string, ChatReaction>;
}

export interface CouchChat {
  /** The newest 300 you may read (or everything `since` the message asked for), oldest first. */
  messages: ChatLine[];
  /** There are earlier messages than these (step 15 part 4: Earlier messages). */
  more: boolean;
  /** Past an episode you haven't seen: which one, the latest aired (what "Show them" unfolds through), whose messages wait (names, and
   *  nobody where none do), and who the chat's own reveal lines say has revealed it. `byMark`: they wait by how far their authors had seen
   *  (a season watched at its own pace), not by airtime. Null when nothing's past you. */
  fold: (HeldBy & { episode: number; latest: number; revealed: string[]; byMark: boolean }) | null;
  you: { userId: string; canPost: boolean; moderator: boolean };
  /** GIFs are set up here (gifs.ts: a KLIPY key): the composer shows its GIF button. Added by the route. */
  gifs?: boolean;
  v: string;
}

/** Rows this person may read, as they're sent. */
async function linesOf(rows: SaidRow[]): Promise<ChatLine[]> {
  return (await withReactions(rows)).map((m) => ({
    id: m.id,
    userId: m.user_id,
    name: m.author_name,
    type: m.type as ChatLine["type"],
    text: m.text,
    ...(m.gif ? { gif: m.gif } : {}),
    at: new Date(m.created_at).toISOString(),
    edited: !!m.edited_at,
    reactions: m.reactions,
  }));
}

/**
 * The conversation as you may read it: held past where you are (chat-fold.ts), open through `unfold` when
 * you've asked. With `v`, just { unchanged } when nothing it's built from has changed. With `since` (a message of this
 * conversation, and `at` its time), everything from it on rather than the newest 300 (step 15 part 4: once you've read back,
 * the open chat keeps what you read); from the next one on once it's been deleted.
 */
export async function readCouchChat(
  user: SessionUser,
  scope: ChatScope,
  opts: { v?: string | null; unfold?: number | null; since?: string | null; at?: string | null } = {}
): Promise<CouchChat | { unchanged: true; v: string } | { out: true }> {
  if (scope.out) return { out: true };
  const room = await roomFor(user, scope, opts.unfold ?? null);
  const { fold } = room.reader;
  const { v: said, held } = await roomState(room);
  const whose = { who: held[0]?.who ?? [], others: !!held[0]?.others, couch: !!held[0]?.couch };
  const v = crypto
    .createHash("md5")
    .update([said, fold ? `${fold.episode}:${fold.latest}:${fold.from}:${fold.mark}` : "-", JSON.stringify(whose), scope.role, scope.moderator].join("|"))
    .digest("hex");
  if (opts.v === v) return { unchanged: true, v };

  const from = await placeIn(room, opts.since, opts.at);
  const { rows, more } = await linesIn(room, { need: from ? CHAT_SINCE_MAX : CHAT_WINDOW, from });
  return {
    messages: await linesOf(rows),
    more: from ? await earlierThan(room, rows[0] ? { at: rows[0].place, id: rows[0].id } : from) : more,
    fold: fold ? { episode: fold.episode, latest: fold.latest, ...whose, revealed: revealedBy(rows, fold.episode, user.id), byMark: !!held[0]?.marked } : null,
    you: { userId: user.id, canPost: scope.role !== "viewer", moderator: scope.moderator },
    v,
  };
}

/**
 * Earlier messages (step 15 part 4; GET ?before=<message>): the 100 before a message of this conversation, oldest first,
 * held exactly as the newest are, and whether there are more. Read only when someone taps for them; never polled.
 */
export async function readEarlierChat(
  user: SessionUser,
  scope: ChatScope,
  opts: { before: string | null; at?: string | null; unfold?: number | null }
): Promise<{ messages: ChatLine[]; more: boolean } | { out: true }> {
  if (scope.out) return { out: true };
  const room = await roomFor(user, scope, opts.unfold ?? null);
  const before = await placeIn(room, opts.before, opts.at);
  if (!before) throw new HttpError(404, "That message isn't in this chat");
  const { rows, more } = await linesIn(room, { need: CHAT_PAGE, before });
  return { messages: await linesOf(rows), more };
}

/**
 * The episode a question asked from Home is about (docs/PLAN-hub.md, slice 2), when the fold may go by it: whoever's seen that one reads
 * it, though a later one is out, and whoever hasn't doesn't. One of the ready questions (lib/hub/questions.ts), which say nothing of what
 * happened, or anything from someone who's seen no further themselves; else null, and it folds as any words do.
 */
async function askedAbout(userId: string, seasonId: string, text: string, about: unknown): Promise<number | null> {
  if (!Number.isInteger(about) || (about as number) < 1) return null;
  return isReadyQuestion(text) || (await seenThrough(userId, seasonId)) <= (about as number) ? (about as number) : null;
}

/**
 * Where a line typed in a show's Chat goes: on the episode it's asked about, known; else on the one we reckon, which it's held to and never
 * shown with. That's the last one out, as Chat has always held it by when it was typed; or, on a season watched at its own pace, how far its
 * writer had seen, where they share that.
 */
async function placeOf(userId: string, scope: ChatScope, about: number | null): Promise<{ saidIn: SaidIn; episode: number; authorSeen: number | null }> {
  if (about !== null) return { saidIn: "episode", episode: about, authorSeen: about };
  const [mark, out, { rows }] = await Promise.all([
    authorMark(userId, scope.seasonId, scope.leagueIds.length > 0),
    lastOut(scope.seasonId),
    pool.query(`SELECT ${switchOn("where", "$1")} AS shares`, [userId]),
  ]);
  return { saidIn: "show", episode: mark !== null && rows[0].shares ? Math.min(mark, out) : out, authorSeen: mark };
}

/** Posts a message to the couch's chat about the show. */
export async function postCouchChat(user: SessionUser, scope: ChatScope, rawText: unknown, rawGif?: unknown, src?: GifSource | null, about?: unknown): Promise<ChatLine> {
  if (scope.role === "viewer") throw new HttpError(403, "Only people on the couch can post here");
  if (scope.out) throw new HttpError(403, "Chat opens once you're caught up and in the game");
  // A GIF (0156: KLIPY's, from /api/gifs) is its own message, its text "GIF" for whatever reads only text (classic, the push).
  let gif: Gif | null = null;
  if (rawGif !== undefined && rawGif !== null) {
    if (!src) throw new HttpError(409, "GIFs aren't on here");
    gif = gifFrom(src, rawGif);
    if (!gif) throw new HttpError(400, "That GIF isn't one of KLIPY's");
  }
  const text = gif ? "GIF" : messageText(rawText);
  const name = authorName(user as { name: string; username?: string | null });
  const place = await placeOf(user.id, scope, gif ? null : await askedAbout(user.id, scope.seasonId, text, about));
  const m = await writeLine(pool, { user: user as { id: string; name: string; username?: string | null }, couchId: scope.couchId, seasonId: scope.seasonId, ...place, text, gif });
  // Everyone in the conversation hears, as it would show them it (step 15 part 2: folded, quiet or not at all).
  notifyCouchChat({ messageId: m.id, authorId: user.id, authorName: name, text, leagueId: scope.postTo, couchId: scope.couchId, seasonId: scope.seasonId });
  return { id: m.id, userId: m.user_id, name: m.author_name, type: "message", text: m.text, ...(gif ? { gif } : {}), at: new Date(m.created_at).toISOString(), edited: false, reactions: {} };
}

/** A line of this conversation's new words, by whoever may change it (`by`): held as one typed now would be, by its writer or by them, whichever is
 *  further on. */
export async function editInChat(by: SessionUser, scope: ChatScope, line: { user_id: string | null; asked: boolean }, messageId: string, text: unknown) {
  const places = await Promise.all([...new Set([by.id, line.user_id ?? by.id])].map((id) => placeOf(id, scope, null)));
  const seen = places.flatMap((p) => (p.authorSeen === null ? [] : [p.authorSeen]));
  return editMessage(messageId, text, { episode: Math.max(...places.map((p) => p.episode)), authorSeen: seen.length ? Math.max(...seen) : null, asked: line.asked });
}

/** A message in this conversation, for reacting, editing or removing; 404 when it isn't one, or it waits for you (`unfold`: unless you've
 *  asked to be shown it). */
export async function messageInScope(user: SessionUser, scope: ChatScope, messageId: string, unfold: number | null = null): Promise<{ user_id: string | null; type: string; asked: boolean }> {
  return lineToChange(await roomFor(user, scope, unfold), messageId);
}

/**
 * You've read the conversation up to `at` (the newest message you've seen): forward only, never past now. Moves the
 * couch's read and classic's for each of its games here, so both designs' badges agree.
 */
export async function markCouchChatRead(userId: string, scope: ChatScope, at: unknown): Promise<void> {
  const parsed = typeof at === "string" ? new Date(at) : new Date();
  const when = (Number.isNaN(parsed.getTime()) ? new Date() : parsed).toISOString();
  await pool.query(
    `INSERT INTO couch_chat_reads (couch_id, season_id, user_id, last_read_at) VALUES ($1, $2, $3, LEAST($4::timestamptz, now()))
     ON CONFLICT (couch_id, season_id, user_id) DO UPDATE SET last_read_at = GREATEST(couch_chat_reads.last_read_at, EXCLUDED.last_read_at)`,
    [scope.couchId, scope.seasonId, userId, when]
  );
  if (scope.leagueIds.length) {
    await pool.query(
      `INSERT INTO chat_reads (league_id, user_id, last_read_at)
       SELECT id, $2, LEAST($3::timestamptz, now()) FROM unnest($1::uuid[]) AS id
       ON CONFLICT (league_id, user_id) DO UPDATE SET last_read_at = GREATEST(chat_reads.last_read_at, EXCLUDED.last_read_at)`,
      [scope.leagueIds, userId, when]
    );
  }
}

/**
 * The Chat tab's badge: how many of the conversation's newest 300 are someone else's, yours to read, and newer than what you've read
 * (the later of this couch's read and classic's in its games here), counted in the database (a number comes back). One that waits for you
 * isn't counted. With `reveal`, also who the chat's reveal lines say has revealed that episode (Tonight's Results are in).
 */
export async function couchChatUnread(user: SessionUser, scope: ChatScope, reveal: number | null): Promise<{ unread: number; revealed?: string[] }> {
  if (scope.out) return { unread: 0 };
  const room = await roomFor(user, scope);
  const [unread, revealed] = await Promise.all([
    unreadIn(room, (n) => [
      `GREATEST((SELECT last_read_at FROM couch_chat_reads WHERE couch_id = $2 AND season_id = $3 AND user_id = $${n}),
                (SELECT max(last_read_at) FROM chat_reads WHERE league_id = ANY($1::uuid[]) AND user_id = $${n}))`,
      [user.id],
    ]),
    reveal === null ? null : revealedIn(room, reveal),
  ]);
  return { unread, ...(revealed ? { revealed } : {}) };
}
