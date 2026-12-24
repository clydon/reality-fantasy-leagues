import { heldNames } from "@/lib/game/said";
import type { KnownMinute } from "@/lib/game/told-night";
import { isUuid, type SessionUser } from "./auth-helpers";
import { authorName, messageText } from "./chat";
import { chatScope, type ChatScope } from "./couch-chat";
import { HttpError, pool } from "./db";
import { keepsTo, seenThrough } from "./guard";
import { minutesScored } from "./live-results";
import { notifyCouchChat } from "./push-events";
import { episodeLines, nightHeld, type EpisodeLine } from "./said";
import { writeLine } from "./said-write";

// An episode's page, with what was said on it (docs/PLAN-talk.md slice 3): its watch along's lines at their minutes, what's been said about it
// since, and when what the couch scored happened, so the page can put the two together (lib/game/told-night.ts). The words come from said.ts
// alone. Read as the page opens and after you say something; nothing polls (docs/HOSTING.md).

export type EpisodeTalk =
  | {
      lines: EpisodeLine[];
      minutes: KnownMinute[];
      /** On the couch and in its conversation: a ghost the couch's games can't see, and somebody only looking in, may not. */
      canSay: boolean;
    }
  /** Not seen yet: "Riley and Casey", or null when nobody's said a thing. */
  | { held: string | null };

/** Who's asking, on a season (`couchId` null: watching alone) and how far they've seen it. */
async function asking(user: SessionUser, seasonId: string, couchId: string | null): Promise<{ scope: ChatScope | null; seen: number }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const [scope, seen] = await Promise.all([couchId ? chatScope(user, seasonId, couchId) : null, seenThrough(user.id, seasonId)]);
  if (!scope && !(await pool.query("SELECT 1 FROM show_seasons WHERE id = $1", [seasonId])).rows.length) throw new HttpError(404, "Season not found");
  return { scope, seen };
}

export async function episodeTalk(user: SessionUser, seasonId: string, couchId: string | null, n: number): Promise<EpisodeTalk> {
  const { scope, seen } = await asking(user, seasonId, couchId);
  if (!(n <= seen)) return { held: scope && !scope.out ? heldNames(await nightHeld(user.id, seasonId, n, scope.couchId, "episode")) || null : null };
  const couch = scope?.couchId ?? null;
  const [lines, minutes] = await Promise.all([episodeLines(user.id, { seasonId, episode: n, couch, here: !!scope && !scope.out, mark: seen }), minutesScored(user.id, seasonId, n, couch)]);
  return { lines, minutes, canSay: !scope || (!scope.out && scope.role !== "viewer") };
}

/** Say something about an episode you've seen, on its page: it's on that episode, whoever says it and however far on they are, so nobody who
 *  hasn't seen it hears it, and somebody who has seen no more than it does. The box told them so. Watched privately, or not on their shows, it's
 *  theirs alone, and nobody's told. */
export async function sayOnEpisode(user: SessionUser, seasonId: string, couchId: string | null, n: number, raw: unknown): Promise<EpisodeLine> {
  const { scope, seen } = await asking(user, seasonId, couchId);
  if (scope?.role === "viewer") throw new HttpError(403, "Only people on the couch can post here");
  if (scope?.out) throw new HttpError(403, "Chat opens once you're caught up and in the game");
  if (!(n <= seen)) throw new HttpError(403, `You haven't seen Episode ${n} yet`);
  const text = messageText(raw);
  const who = user as SessionUser & { name: string; username?: string | null };
  const couch = scope && !(await keepsTo(user.id, seasonId)) ? scope.couchId : null;
  const m = await writeLine(pool, { user: who, couchId: couch, seasonId, saidIn: "episode", episode: n, authorSeen: n, text });
  if (scope && couch) notifyCouchChat({ messageId: m.id, authorId: user.id, authorName: authorName(who), text, leagueId: scope.postTo, couchId: scope.couchId, seasonId, saidIn: "episode", episode: n });
  return { id: m.id, userId: m.user_id, name: m.author_name, at: null, text: m.text, gif: null, answers: null, from: "episode", sent: new Date(m.created_at).toISOString(), emoji: {} };
}
