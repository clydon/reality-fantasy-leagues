import { entryShapes, type EntryShapes } from "@/lib/game/formats/rulebook-entry.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { publicMediaSrc } from "@/lib/game/selectors";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { groupColors } from "./desk-cast";
import { colourInName } from "@/lib/game/group-colour.js";
import { phaseRanges } from "@/lib/game/formats/rulebook-compile.js";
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
  /** Who left before this episode (the live view's cast card, its Show who's out): the episode they left in and how, with the group
   *  they were last in. Nothing of this episode's, so nothing it holds is a spoiler for someone watching it. */
  gone: { name: string; photo: string | null; group: string | null; color: string | null; episode: number; method: string | null }[];
  groups: { name: string; color: string | null }[];
  /** The season's phases on at this episode (Score it by stage shows a phase's stage only in it). */
  phases: string[];
  /** The rulebook's ways out by id (a quit, a medical exit): Other moments lists them last. */
  waysOut: string[];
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
  const [at, colors, photos, left] = await Promise.all([
    groupsAt(seasonId, n, n - 1),
    groupColors(seasonId),
    pool.query<{ name: string; photo_url: string | null }>("SELECT name, photo_url FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [seasonId]),
    pool.query<{ name: string; episode: number; method: string | null; grp: string | null }>(
      `SELECT DISTINCT ON (c.name) c.name, e.episode_number AS episode, e.method,
              NULLIF(COALESCE((SELECT d.method FROM season_decisions d WHERE d.season_id = c.season_id AND d.kind = 'group' AND d.status = 'accepted'
                AND d.castaway_name = c.name AND d.episode_number <= e.episode_number ORDER BY d.episode_number DESC LIMIT 1), c.tribe_name), '') AS grp
         FROM season_cast c JOIN season_decisions e ON e.season_id = c.season_id AND e.kind = 'elimination' AND e.status = 'accepted'
          AND e.castaway_name = c.name AND e.episode_number < $2
        WHERE c.season_id = $1 ORDER BY c.name, e.episode_number DESC`,
      [seasonId, n]
    ),
  ]);
  // A secret role's show (the Traitors) can carry the faction as a cast member's group: never a group here, as the stats' guard
  // (cast-stats.ts rolesNamed): a group named for a role, or any group on a show whose rulebook has no real groups.
  const roles = (blocks.twists ?? []).flatMap((t) => (t.type === "secretRole" ? t.roles : []));
  const says = roles.length ? new RegExp(`\\b(${roles.map((r) => r.replace(/[^\w ]/g, "")).join("|")})s?\\b`, "i") : null;
  const groupOk = (g: string | null | undefined) => (g && !(says && (!blocks.cast?.groups || says.test(g))) ? g : null);
  const cast = photos.rows.filter((r) => at.has(r.name)).map((r) => ({ name: r.name, photo: publicMediaSrc(r.photo_url), group: groupOk(at.get(r.name)) }));
  // Someone back in the game (a returnee) is in `at`, so never also gone.
  const photoOf = new Map(photos.rows.map((r) => [r.name, publicMediaSrc(r.photo_url)]));
  const gone = left.rows
    .filter((r) => !at.has(r.name))
    .sort((a, b) => a.episode - b.episode)
    .map((r) => ({ name: r.name, photo: photoOf.get(r.name) ?? null, group: groupOk(r.grp), color: groupOk(r.grp) ? (colors.get(r.grp!.toLowerCase()) ?? colourInName(r.grp)) : null, episode: r.episode, method: r.method }));
  const groups = [...new Set(cast.map((c) => c.group).filter((g): g is string => !!g))].map((name) => ({ name, color: colors.get(name.toLowerCase()) ?? colourInName(name) }));
  const c = blocks.cast;
  const word = c?.groups?.singular ?? null;
  return {
    shapes: entryShapes(blocks),
    labels: { ...labels, ...Object.fromEntries(waysOf(book).map((w) => [w.id, w.name])) },
    events,
    words: { person: c?.singular ?? "person", people: c?.plural ?? "people", group: word, groups: word ? `${word}s` : null },
    cast,
    gone,
    groups,
    phases: Object.entries(phaseRanges(blocks as never, book.phaseStarts) as Record<string, { from: number; until: number | null } | null>)
      .filter(([, r]) => !!r && r.from <= n && (r.until == null || n <= r.until))
      .map(([id]) => id),
    waysOut: waysOf(book).map((w) => w.id),
  };
}
