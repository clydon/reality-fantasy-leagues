import { entryShapes, type EntryShapes } from "@/lib/game/formats/rulebook-entry.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { publicMediaSrc } from "@/lib/game/selectors";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { groupColors } from "./desk-cast";
import { groupsAt, scoreBook, waysOf } from "./live-results";
import { watchAccess } from "./watch-along";

// Score it for an episode (docs/PLAN-community-scoring.md slice 3; the designs: Round 2f's universal tap-through and Round 2l's
// approach B): the season's entries (formats/rulebook-entry.js entryShapes), the words for each moment and way out, and the cast
// and groups as the episode began (never a swap research has for tonight). Read once when the live view opens.

export interface ScoreIt {
  shapes: EntryShapes;
  /** Each moment's words by its own id and by the season's event id (a result names the latter); each way out's by its words. */
  labels: Record<string, string>;
  /** A moment's own id to the season's event id, where they differ (results and "who can answer" meet on it). */
  events: Record<string, string>;
  /** The show's word for its people and its groups. */
  words: { person: string; people: string; group: string | null; groups: string | null };
  /** Everyone in the game as the episode began, with their group then. */
  cast: { name: string; photo: string | null; group: string | null }[];
  groups: { name: string; color: string | null }[];
}

export async function scoreItFor(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, now = new Date()): Promise<ScoreIt> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n } = await watchAccess(user, seasonId, couchId, nIn, now);
  const book = await scoreBook(seasonId);
  if (!book || !book.blocks) throw new HttpError(409, "This show has no rulebook to score it by yet");
  const blocks = book.blocks as RulebookBlocks;
  const events = ((book.aliases ?? {}) as { events?: Record<string, string> }).events ?? {};
  const labels: Record<string, string> = {};
  for (const m of momentsFor(blocks)) {
    labels[m.id] = m.label;
    if (events[m.id]) labels[events[m.id]] = m.label;
  }
  const [at, colors, photos] = await Promise.all([
    groupsAt(seasonId, n, n - 1),
    groupColors(seasonId),
    pool.query<{ name: string; photo_url: string | null }>("SELECT name, photo_url FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [seasonId]),
  ]);
  const cast = photos.rows.filter((r) => at.has(r.name)).map((r) => ({ name: r.name, photo: publicMediaSrc(r.photo_url), group: at.get(r.name) ?? null }));
  const groups = [...new Set(cast.map((c) => c.group).filter((g): g is string => !!g))].map((name) => ({ name, color: colors.get(name.toLowerCase()) ?? null }));
  const c = blocks.cast;
  const word = c?.groups?.singular ?? null;
  return {
    shapes: entryShapes(blocks),
    labels: { ...labels, ...Object.fromEntries(waysOf(book).map((w) => [w.id, w.name])) },
    events,
    words: { person: c?.singular ?? "person", people: c?.plural ?? "people", group: word, groups: word ? `${word}s` : null },
    cast,
    groups,
  };
}
