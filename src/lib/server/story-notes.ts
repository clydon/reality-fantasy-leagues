import { secretOf, type CallBook } from "@/lib/game/calls";
import { calledOf } from "@/lib/game/cast-name.js";
import { doesWhat } from "@/lib/game/does-what";
import { goingHomeEachEpisode } from "@/lib/game/formats/rulebook-fits.js";
import { momentsFor, type Moment } from "@/lib/game/formats/rulebook-moments.js";
import { isStory } from "@/lib/game/formats/story-moments.js";
import { asShown, namesIn, plainRecap } from "@/lib/game/recap-text";
import { randomFrom } from "@/lib/game/seeded";
import { isReturn } from "@/lib/game/stints.js";
import { notesOf, type Notes, type Past } from "@/lib/game/story-notes";
import { everyNamed } from "@/lib/game/story-told";
import { seasonBook } from "./calls";
import { pool } from "./db";

// What the writer of an episode's yes or no's may know (docs/PLAN-story-games.md, "A writer that can't know"): our own record of the season as far as the episode before, and nothing else. This is
// the only way to it, for our bot and for somebody's own ChatGPT alike. It takes the episode it stops at, every read below stops there, and it hands back only that: a later episode, a later result,
// or somebody who only turns up later changes nothing in it (scripts/dev-test/check-story-notes.js puts all three in and compares). What a question came out as is never read here either: the
// answers are another job's (story-record.ts, story.ts), and nothing it finds comes back.

/** What a moment's called in our results, by its rulebook's own id for it. */
export const eventOf = (book: CallBook, m: Pick<Moment, "id">): string => book.aliases?.events?.[m.id] ?? m.id;
/** The moments our results record of somebody that can be asked about: never a secret role's, a way out, the finale's own, or one nobody but the couch could say. */
export function askedOf(book: CallBook): Moment[] {
  const secret = secretOf(book.blocks);
  try {
    return momentsFor(book.blocks).filter((m) => !m.auto && !m.from.wayOut && !m.from.finale && m.answeredBy !== "league" && m.ask && (m.ask.type === "answer" || m.ask.type === "integer") && !secret(m));
  } catch {
    return [];
  }
}

/** A season as our record has it through an episode, the last anybody the questions are for has seen. */
export async function pastThrough(seasonId: string, through: number): Promise<Past> {
  const [book, { rows: cast }, { rows: written }, { rows: results }] = await Promise.all([
    seasonBook(seasonId, through),
    pool.query<{ name: string; goesBy: string | null; tribe: string | null }>(`SELECT name, goes_by AS "goesBy", tribe_name AS tribe FROM season_cast WHERE season_id = $1 AND (shown_from IS NULL OR shown_from <= $2) ORDER BY sort_order, lower(name)`, [seasonId, through]),
    pool.query<{ n: number; summary: string | null }>("SELECT number AS n, summary FROM season_episodes WHERE season_id = $1 AND number <= $2 ORDER BY number", [seasonId, through]),
    pool.query<{ n: number; kind: string; name: string; method: string; event: string; units: string | null }>(
      `SELECT episode_number AS n, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'method', method, '') AS method, COALESCE(applied->>'eventType', event_type, '') AS event, units
         FROM season_decisions WHERE season_id = $1 AND episode_number <= $2 AND status = 'accepted' AND kind IN ('elimination', 'event', 'group') ORDER BY episode_number, castaway_name, id`,
      [seasonId, through]
    ),
  ]);
  const story = isStory(book.blocks);
  const wins = new Set((book.blocks.waysOut ?? []).filter((w) => w.means === "winner").map((w) => book.aliases?.exits?.[w.id] ?? w.name));
  const moments = new Map((story ? [] : askedOf(book)).map((m) => [eventOf(book, m), m]));
  const nights = new Map<number, Past["nights"][number]>();
  const night = (n: number) => nights.get(n) ?? nights.set(n, { n, words: null, did: [] }).get(n)!;
  const did = (n: number, id: string, label: string, does: string | null, who: string) => {
    const at = night(n);
    const d = at.did.find((x) => x.id === id) ?? at.did[at.did.push({ id, label, does, who: [] }) - 1];
    if (!d.who.includes(who)) d.who.push(who);
  };
  for (const e of written) if (e.summary) night(e.n).words = asShown(plainRecap(e.summary), null);
  const gone = new Set<string>();
  const held = new Set<string>();
  const returns = (r: (typeof results)[number]) => r.kind === "event" && isReturn(r.event);
  // (An episode's returns stand after its exits: somebody who comes back is in it.)
  for (const r of [...results].sort((a, b) => a.n - b.n || Number(returns(a)) - Number(returns(b)))) {
    if (returns(r)) gone.delete(r.name);
    else if (r.kind === "elimination") {
      if (wins.has(r.method)) continue;
      gone.add(r.name);
      did(r.n, "out", "Went home", "go home", r.name);
    } else if (r.kind === "event" && (r.units === null || Number(r.units) > 0)) {
      const m = moments.get(r.event);
      if (!m) continue;
      if (m.from.segment) held.add(m.from.segment);
      did(r.n, r.event, m.label.replace(/[.\s]+$/, ""), doesWhat(m.label), r.name);
    }
  }
  // Only who's been met: somebody in the season nobody's seen or heard of yet is somebody who's still to come.
  const known = namesIn(written.flatMap((e) => (e.summary ? [e.summary] : [])));
  const met = new Set([...results.map((r) => r.name), ...[...nights.values()].flatMap((x) => (x.words ? everyNamed(x.words, cast, known).map((i) => cast[i].name) : []))]);
  const groups = [...new Set([...cast.filter((c) => met.has(c.name)).map((c) => c.tribe), ...results.filter((r) => r.kind === "group").map((r) => r.method)].filter((g): g is string => !!g))].sort();
  return {
    story, goes: goingHomeEachEpisode(book.blocks), leaves: story || (book.blocks.waysOut ?? []).some((w) => w.means === "out"),
    people: cast.filter((c) => met.has(c.name)).map((c) => ({ name: c.name, goesBy: c.goesBy, called: calledOf({ name: c.name, goesBy: c.goesBy }), gone: gone.has(c.name) })),
    groups,
    parts: story ? [] : (book.blocks.segments ?? []).map((s) => ({ name: s.name, by: s.decidedBy ?? null, every: s.often === "everyEpisode", seen: s.often === "everyEpisode" || held.has(s.id) })),
    nights: [...nights.values()].sort((a, b) => a.n - b.n),
  };
}

/** What the writer of the episode after `through` is told: that, with every name in it changed. The same each time it's asked, till the record itself changes. */
export async function notesThrough(seasonId: string, through: number): Promise<Notes & { change: (line: string) => string | null }> {
  return notesOf(await pastThrough(seasonId, through), randomFrom(`story-notes|${seasonId}|${through}`));
}
