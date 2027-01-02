import { castOrder } from "@/lib/game/cast-order.js";
import { markOf } from "@/lib/game/moment-mark";
import { entryShapes, type EntryShapes } from "@/lib/game/formats/rulebook-entry.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { byHand, isStory } from "@/lib/game/formats/story-moments.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { partRules, wayRules, type PartRule, type WayRule } from "@/lib/game/part-rules";
import { publicMediaSrc } from "@/lib/game/selectors";
import { seenThrough } from "./guard";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { groupColors } from "./desk-cast";
import { colourInName } from "@/lib/game/group-colour.js";
import { groupsAt as groupsIn, phaseRanges, segmentRange } from "@/lib/game/formats/rulebook-compile.js";
import { groupsAt, scoreBook, waysOf, type ScoreBook } from "./live-results";
import { scheduleOf, seasonBlocks } from "./phase-starts";
import { watchAccess } from "./watch-along";
import { worthFor } from "./score-worth";

// Score it for an episode (docs/PLAN-community-scoring.md slice 3; the designs: Round 2f's universal tap-through and Round 2l's
// approach B): the season's entries (formats/rulebook-entry.js entryShapes), the words for each moment and way out, and the cast
// and groups as the episode began (never a swap research has for tonight). Read once when the live view opens.

export interface ScoreIt {
  shapes: EntryShapes;
  /** Each moment's words by its own id and by the season's event id (a result names the latter); each way out's by its words. */
  labels: Record<string, string>;
  /** Each moment's mark under a small face, by the same ids (moment-mark.ts: "Idol", "Journey", "Apologized"). */
  marks?: Record<string, string>;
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
  /** The parts that run through some of the phases, and aren't on at this episode. */
  off?: string[];
  /** The rulebook's ways out by id (a quit, a medical exit): Other moments lists them last. */
  waysOut: string[];
  /** What each part settles and what each way out means, by the show's rules (lib/game/part-rules.ts): how a page tells a win, a vote and an end. */
  parts?: Record<string, PartRule>;
  ways?: Record<string, WayRule>;
  /**
   * The entries this episode likely has two of (BACKLOG 569): on its season's finale, a one-person moment research gave two people
   * on an earlier season's finale of this show (Survivor's two immunity challenges). Score it then leads with Another and the stages
   * row shows a second tile once the first is seen; anywhere else adding and fixing are equal choices.
   */
  twice: string[];
  /** What each moment's worth to you, by its own id, where it's worth anything (score-worth.ts). */
  worth?: Record<string, number>;
  /** A story: nobody scores one as they watch it, but where somebody's added something of their own to count ("own": formats/story-moments.js). Absent on any other show. */
  story?: "told" | "own";
}

/** One answer, one person: the stages whose second time tonight is a second winner (a group's win or a pick of N isn't). */
const ONE_PERSON = new Set(["one", "faceOff", "order", "save"]);

async function twiceOn(seasonId: string, n: number, shapes: EntryShapes, events: Record<string, string>): Promise<string[]> {
  const schedule = await scheduleOf(seasonId).catch(() => undefined);
  if (!schedule?.episodeCount || n !== schedule.episodeCount) return [];
  const { rows } = await pool.query<{ event_type: string }>(
    `WITH fin AS (
       SELECT d.season_id, max(d.episode_number) AS ep FROM season_decisions d JOIN show_seasons s ON s.id = d.season_id
        WHERE s.show_id = (SELECT show_id FROM show_seasons WHERE id = $1) AND d.season_id <> $1 AND d.status = 'accepted'
        GROUP BY d.season_id)
     SELECT DISTINCT x.event_type FROM (
       SELECT d.season_id, d.event_type FROM fin JOIN season_decisions d ON d.season_id = fin.season_id AND d.episode_number = fin.ep
        WHERE d.kind = 'event' AND d.status = 'accepted' AND d.event_type IS NOT NULL
        GROUP BY d.season_id, d.event_type HAVING count(DISTINCT d.castaway_name) >= 2) x`,
    [seasonId]
  );
  const types = new Set(rows.map((r) => r.event_type));
  return shapes.segments.flatMap((g) => g.entries).filter((e) => ONE_PERSON.has(e.type) && e.moments[0] && types.has(events[e.moments[0]] || e.moments[0])).map((e) => e.key);
}

export async function scoreItFor(user: SessionUser, seasonId: string, couchId: string | null, nIn: unknown, now = new Date()): Promise<ScoreIt> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { n } = await watchAccess(user, seasonId, couchId, nIn, now);
  // What the show springs in this very episode isn't offered to somebody still watching it.
  const book = await scoreBook(seasonId, Math.min(n, Math.max(n - 1, await seenThrough(user.id, seasonId))));
  if (!book || !book.blocks) throw new HttpError(409, "This show has no rulebook to score it by yet");
  const events = ((book.aliases ?? {}) as { events?: Record<string, string> }).events ?? {};
  const moments = momentsFor(book.blocks as RulebookBlocks, { places: true }).map((m) => ({ id: m.id, event: events[m.id] ?? m.id, points: m.defaultPoints }));
  const [sc, worth] = await Promise.all([shapesOf(seasonId, n, book), worthFor(user.id, seasonId, n, couchId, moments).catch((e) => (console.error("[score-it] what it's worth:", e), {}))]);
  return { ...sc, worth };
}

/** The rulebook an episode that's over is read by, and a fix to it held to (episode-record.ts, result-fixes.ts): the season's, else its format's
 *  read back as one (Score it, live, waits for a rulebook). `n`: the episode, whose rules it's read by. */
export async function overBook(seasonId: string, n: number): Promise<NonNullable<ScoreBook>> {
  const book = await scoreBook(seasonId, n);
  if (book?.blocks) return book;
  const plain = await seasonBlocks(seasonId, n);
  return { blocks: plain.blocks, aliases: null, phaseStarts: plain.phaseStarts };
}

/** An episode's shapes by a rulebook's blocks (scoreItFor's, and the Episodes tab's for one that's over: episode-record.ts). `told`: for one
 *  that's over, to somebody who's seen it: whoever came back in it was in it. */
export async function shapesOf(seasonId: string, n: number, book: NonNullable<ScoreBook>, told = false): Promise<ScoreIt> {
  const blocks = book.blocks as RulebookBlocks;
  const events = ((book.aliases ?? {}) as { events?: Record<string, string> }).events ?? {};
  const labels: Record<string, string> = {};
  const marks: Record<string, string> = {};
  for (const m of momentsFor(blocks, { places: true })) {
    labels[m.id] = m.label;
    marks[m.id] = markOf(m as Parameters<typeof markOf>[0], (blocks.twists ?? []) as Parameters<typeof markOf>[1]);
    if (events[m.id]) marks[events[m.id]] = marks[m.id];
    if (events[m.id]) labels[events[m.id]] = m.label;
  }
  const shapes = entryShapes(blocks);
  const [at, colors, photos, left, twice, season] = await Promise.all([
    groupsAt(seasonId, n, n - 1, told),
    groupColors(seasonId),
    pool.query<{ name: string; goes_by: string | null; photo_url: string | null }>(`SELECT name, goes_by, photo_url FROM season_cast WHERE season_id = $1 ORDER BY ${castOrder()}`, [seasonId]),
    pool.query<{ name: string; episode: number; method: string | null; grp: string | null }>(
      `SELECT DISTINCT ON (c.name) c.name, e.episode_number AS episode, e.method,
              NULLIF(COALESCE((SELECT d.method FROM season_decisions d WHERE d.season_id = c.season_id AND d.kind = 'group' AND d.status = 'accepted'
                AND d.castaway_name = c.name AND d.episode_number <= e.episode_number ORDER BY d.episode_number DESC LIMIT 1), c.tribe_name), '') AS grp
         FROM season_cast c JOIN season_decisions e ON e.season_id = c.season_id AND e.kind = 'elimination' AND e.status = 'accepted'
          AND e.castaway_name = c.name AND e.episode_number < $2
        WHERE c.season_id = $1 ORDER BY c.name, e.episode_number DESC`,
      [seasonId, n]
    ),
    twiceOn(seasonId, n, shapes, events),
    pool.query<{ last: number | null }>("SELECT episode_count AS last FROM show_seasons WHERE id = $1", [seasonId]),
  ]);
  // A secret role's show (the Traitors) can carry the faction as a cast member's group: never a group here, as the stats' guard
  // (cast-stats.ts rolesNamed): a group named for a role, or any group on a show whose rulebook has no real groups.
  const roles = (blocks.twists ?? []).flatMap((t) => (t.type === "secretRole" ? t.roles : []));
  const says = roles.length ? new RegExp(`\\b(${roles.map((r) => r.replace(/[^\w ]/g, "")).join("|")})s?\\b`, "i") : null;
  const groupOk = (g: string | null | undefined) => (g && !(says && (!blocks.cast?.groups || says.test(g))) ? g : null);
  const cast = photos.rows.filter((r) => at.has(r.name)).map((r) => ({ name: r.name, ...(r.goes_by ? { goesBy: r.goes_by } : {}), photo: publicMediaSrc(r.photo_url), group: groupOk(at.get(r.name)) }));
  // Someone back in the game (a returnee) is in `at`, so never also gone.
  const photoOf = new Map(photos.rows.map((r) => [r.name, publicMediaSrc(r.photo_url)]));
  const gone = left.rows
    .filter((r) => !at.has(r.name))
    .sort((a, b) => a.episode - b.episode)
    .map((r) => ({ name: r.name, photo: photoOf.get(r.name) ?? null, group: groupOk(r.grp), color: groupOk(r.grp) ? (colors.get(r.grp!.toLowerCase()) ?? colourInName(r.grp)) : null, episode: r.episode, method: r.method }));
  const groups = [...new Set(cast.map((c) => c.group).filter((g): g is string => !!g))].map((name) => ({ name, color: colors.get(name.toLowerCase()) ?? colourInName(name) }));
  const c = blocks.cast;
  const ranges = phaseRanges(blocks as never, book.phaseStarts);
  const isOn = (r: { from: number; until: number | null } | null) => !!r && r.from <= n && (r.until == null || n <= r.until);
  const off = (blocks.segments ?? []).filter((s) => s.often !== "onePhase" && (s.from || s.until) && !isOn(segmentRange(s, ranges))).map((s) => s.id);
  // Their groups by the word for what they're in that night ("team", then "pair").
  const word = groupsIn(blocks, book.phaseStarts, n)?.singular ?? c?.groups?.singular ?? null;
  return {
    shapes,
    labels: { ...labels, ...Object.fromEntries(waysOf(book).map((w) => [w.id, w.name])) },
    marks,
    events,
    words: { person: c?.singular ?? "person", people: c?.plural ?? "people", group: word, groups: word ? `${word}s` : null },
    cast,
    gone,
    groups,
    // (A part held in the finale, a race's last leg, is the last night's.)
    phases: [...Object.entries(ranges).filter(([, r]) => isOn(r)).map(([id]) => id), ...(season.rows[0]?.last === n ? ["finale"] : [])],
    ...(off.length ? { off } : {}),
    waysOut: waysOf(book).map((w) => w.id),
    parts: partRules(blocks, book.aliases as Parameters<typeof partRules>[1]),
    ways: wayRules(blocks, book.aliases as Parameters<typeof wayRules>[1]),
    ...(isStory(blocks) ? { story: momentsFor(blocks).some(byHand) ? ("own" as const) : ("told" as const) } : {}),
    twice,
  };
}
