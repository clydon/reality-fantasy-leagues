import { fromTheRules, funCountsPrompt, pickCounts, readFunCounts, type FunCount, type FunSpare } from "@/lib/game/formats/fun-counts.js";
import { isStory, watchOf } from "@/lib/game/formats/story-moments.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { askedAs } from "@/lib/game/show-asked.js";
import { askedSeason } from "@/lib/game/season-name.js";
import { hateful } from "../../../rooms/src/filter";
import { askBot } from "./ask-bot";
import { seasonBook } from "./calls";
import { pool, tx } from "./db";
import { logDesk } from "./desk";

// What a story's season has to count by eye, and whose word it is (docs/PLAN-story-games.md, "What a story keeps of its people"; migration 0537, story_watch; which are any fun, and what's made of
// an answer: src/lib/game/formats/fun-counts.js).
//
//   watchOn       its three: its own once it has them, else what its rules say (story-moments.js watchOf)
//   holdWatch     somebody's counting: they're held as they are, whatever a later check of the rules says
//   runDueFunCounts   the clock's: a season whose three nobody asked for fun ones is asked about, once and for all
//
// A NEW SHOW needs none of the asking: setup's own question asks for them by the same rules (whoever's ChatGPT answers it), and its three are settled here the first time the clock looks or
// anybody counts one. ONE THAT WAS HERE BEFORE is asked about by the bot's clock (cron/bot-research), its very last job: one season a call, a few tries, then it's left with what it has.
// Our bot only, never the site's paid keys (docs/HOSTING.md); STORY_BOT=off switches the asking off, as it does the rest of what our bot does for a story. Nothing waits for anybody, no game's
// rules or points move, and nobody's told: the wall has better things on it the next time it's opened.
//
// WHAT'S BEEN COUNTED IS SOMEBODY'S. One kept in the same words keeps its id, and its numbers go on. One that goes leaves the wall and the cards; its numbers stay on Characters under its name
// (`was`). And never under somebody's thumbs: not within a few hours of anybody's last tap.

const MIN = 60_000;
/** How many times it's asked before it's left, and how long after each that failed: an hour, six, a day (as goes-by.ts). */
const TRIES = 4;
const WAITS = [60 * MIN, 6 * 60 * MIN, 24 * 60 * MIN];
/** Nobody's counted anything for this long: a night's over. */
const QUIET = 4 * 60 * MIN;
/** Its answer takes about a minute; it isn't asked with less than this left. */
const NEEDS_MS = 100_000;
const WHY = 300;

interface Row {
  counts: FunCount[] | null;
  was: { id: string; label: string }[];
  done_at: Date | null;
}
export interface WatchOn {
  /** What's counted. */
  watch: { id: string; label: string }[];
  /** What was, before these. */
  was: { id: string; label: string }[];
  /** Not held yet: what holdWatch is to keep, or null. */
  hold: FunCount[] | null;
}

const two = (xs: { id: string; label: string }[]) => xs.map(({ id, label }) => ({ id, label }));
/** (What nobody'd be let type isn't on a wall either, whoever's ChatGPT gave it.) */
const sayable = <T extends { label: string }>(xs: T[]) => xs.filter((x) => !hateful(x.label));

/** What's counted on a season; nothing on a show that isn't a story. */
export async function watchOn(seasonId: string): Promise<WatchOn> {
  const [book, { rows }] = await Promise.all([seasonBook(seasonId, Infinity), pool.query<Row>("SELECT counts, was, done_at FROM story_watch WHERE season_id = $1", [seasonId])]);
  if (!isStory(book.blocks)) return { watch: [], was: [], hold: null };
  const own = rows[0]?.counts;
  if (own?.length) return { watch: two(own), was: two(rows[0].was), hold: null };
  const watch = sayable(watchOf(book.blocks));
  return { watch: two(watch), was: rows[0] ? two(rows[0].was) : [], hold: watch.length ? watch : null };
}

const HOLD = `INSERT INTO story_watch AS w (season_id, counts, spares, done_at) VALUES ($1, $2::jsonb, $3::jsonb, CASE WHEN $4 THEN now() END)
  ON CONFLICT (season_id) DO UPDATE SET counts = EXCLUDED.counts, spares = EXCLUDED.spares, done_at = EXCLUDED.done_at WHERE w.counts IS NULL`;
/** They're the season's from now on. Ones setup asked for by the rules are settled with it; ones from before are only held, till our bot's been asked. */
export async function holdWatch(seasonId: string, counts: FunCount[], spares: FunSpare[] = []): Promise<void> {
  await pool.query(HOLD, [seasonId, JSON.stringify(counts), JSON.stringify(spares), fromTheRules(counts)]);
}

interface Due {
  seasonId: string;
  tries: number;
  /** Its three came with its rules: there's nothing to ask. */
  has: boolean;
  /** When it's asked (ms). */
  at: number;
}
/** Every story somebody follows or plays that isn't settled, soonest first, then the newest. Its people have to be in: they're who does it. */
async function plans(): Promise<Due[]> {
  const { rows } = await pool.query<{ season: string; watch: unknown; held: boolean; tries: number; tried_at: Date | null; tapped: Date | null }>(
    `SELECT ss.id::text AS season, r.blocks->'watchFor' AS watch, w.counts IS NOT NULL AS held, COALESCE(w.tries, 0) AS tries, w.tried_at,
            (SELECT max(c.updated_at) FROM story_counts c WHERE c.season_id = ss.id) AS tapped
       FROM rulebooks r JOIN show_seasons ss ON ss.id = r.season_id JOIN shows s ON s.id = ss.show_id LEFT JOIN story_watch w ON w.season_id = ss.id
      WHERE r.owner_kind = 'season' AND r.status <> 'archived' AND r.blocks->>'kind' = 'series' AND r.blocks->>'start' = 'scripted'
        AND w.done_at IS NULL AND COALESCE(w.tries, 0) < $1
        AND EXISTS (SELECT 1 FROM season_cast c WHERE c.season_id = ss.id)
        AND (EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id AND f.following)
             OR EXISTS (SELECT 1 FROM leagues l WHERE l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text AND l.deleted_at IS NULL))
      ORDER BY ss.premiere_date DESC NULLS LAST, ss.id`,
    [TRIES]
  );
  return rows
    .map((r) => {
      const has = !r.held && fromTheRules(r.watch);
      return { seasonId: r.season, tries: r.tries, has, at: has ? 0 : Math.max(r.tapped ? r.tapped.getTime() + QUIET : 0, r.tried_at ? r.tried_at.getTime() + WAITS[Math.min(r.tries, WAITS.length) - 1] : 0) };
    })
    .filter((d) => d.has || process.env.STORY_BOT !== "off")
    .sort((a, b) => a.at - b.at);
}

/** When the clock's next one comes due (null: none left). */
export async function funCountsNextAt(): Promise<Date | null> {
  const first = (await plans())[0];
  return first ? new Date(first.at) : null;
}

/** Which season it is, as an AI's asked: its number or its name, and where and when, which tells a new one from the films it's from. */
async function asked(seasonId: string): Promise<{ show: string; name: string; season: string; names: string[] }> {
  const [{ rows }, cast] = await Promise.all([
    pool.query(
      `SELECT s.name AS show, s.listing, ss.season_number, ss.called, extract(year FROM ss.premiere_date)::int AS year FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
      [seasonId]
    ),
    pool.query<{ name: string; goes_by: string | null }>("SELECT name, goes_by FROM season_cast WHERE season_id = $1", [seasonId]),
  ]);
  const s = rows[0];
  const show = askedAs({ name: s.show, listing: s.listing });
  const network = s.listing?.network as string | undefined;
  const where = [network && !show.includes(network) ? network : null, s.year].filter(Boolean).join(", ");
  return { show, name: s.show, season: `season ${askedSeason({ season_number: s.season_number, called: s.called })}${where ? ` (${where})` : ""}`, names: cast.rows.flatMap((c) => [c.name, c.goes_by ?? ""]).filter(Boolean) };
}

/** An answer's put in: its three from now on, and what they stand in for. Null: there weren't three in it that would do. */
async function settle(seasonId: string, answer: string, of: { name: string; names: string[] }): Promise<string[] | null> {
  const said = readFunCounts(answer);
  const book = await seasonBook(seasonId, Infinity);
  return tx(async (c) => {
    // (Read again under the row's lock: somebody may have started counting since it was asked.)
    const { rows } = await c.query<Row>("SELECT counts, was, done_at FROM story_watch WHERE season_id = $1 FOR UPDATE", [seasonId]);
    if (!rows[0] || rows[0].done_at) return [];
    const now = rows[0].counts?.length ? rows[0].counts : watchOf(book.blocks);
    const before = [...now, ...rows[0].was].filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i);
    const { picks, spares, out } = pickCounts(said, { show: of.name, names: of.names, today: before, refuse: (l) => hateful(l) });
    if (out.length) console.log("[fun-counts] left out:", out.map((o) => `"${o.label}" ${o.why}`).join("; "));
    if (picks.length < 3) return null;
    const was = two(before).filter((b) => !picks.some((p) => p.id === b.id));
    await c.query("UPDATE story_watch SET counts = $2::jsonb, spares = $3::jsonb, was = $4::jsonb, message = NULL, done_at = now() WHERE season_id = $1", [seasonId, JSON.stringify(picks), JSON.stringify(spares), JSON.stringify(was)]);
    await logDesk(c, { entity: "season", entityId: seasonId, action: "season", text: `Our bot thought of what's fun to count: ${picks.map((p) => p.label).join(", ")}`, userId: null });
    return picks.map((p) => p.label);
  });
}

/**
 * The clock's turn: whatever came with a season's own rules is settled, and one season that didn't is asked about. Null when there's nothing to do. Never throws: a bot that didn't answer, or an
 * answer with too little in it, is tried again later. `counts` null: not done yet.
 */
export async function runDueFunCounts(o: { bot?: string; budgetMs: number; now?: Date }): Promise<{ season: string; counts: string[] | null; error?: string } | null> {
  const t0 = Date.now();
  const all = await plans();
  let settled: { season: string; counts: string[] } | null = null;
  for (const d of all.filter((x) => x.has)) {
    const { blocks } = (await seasonBook(d.seasonId, Infinity)) as { blocks: RulebookBlocks };
    const counts = sayable(watchOf(blocks));
    // (One of them nobody'd be let type: held as they are, so it's asked about with the rest.)
    await holdWatch(d.seasonId, counts, sayable(blocks.watchSpares ?? []));
    settled = { season: d.seasonId, counts: counts.map((c) => c.label) };
  }
  const due = all.find((x) => !x.has && x.at <= (o.now ?? new Date()).getTime());
  if (!due || o.budgetMs - (Date.now() - t0) < NEEDS_MS) return settled;
  const { seasonId } = due;
  // Started here and nowhere else: a second call at the same moment finds it counted.
  const { rowCount } = await pool.query(
    `INSERT INTO story_watch AS w (season_id, tries, tried_at) VALUES ($1, 1, now())
     ON CONFLICT (season_id) DO UPDATE SET tries = w.tries + 1, tried_at = now() WHERE w.done_at IS NULL AND w.tries = $2`,
    [seasonId, due.tries]
  );
  if (!rowCount) return settled;
  try {
    const of = await asked(seasonId);
    const today = (await watchOn(seasonId)).watch.map((w) => w.label.replace(/[“”]/g, ""));
    const { answer } = await askBot(funCountsPrompt({ show: of.show, season: of.season, today }), { bot: o.bot, budgetMs: o.budgetMs - (Date.now() - t0) - 5_000, use: { feature: "fun-counts", seasonId } });
    const counts = await settle(seasonId, answer, of);
    if (!counts) throw new Error("Fewer than three of them would do");
    return { season: seasonId, counts };
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).slice(0, WHY);
    console.error("[fun-counts]", seasonId, message);
    await pool.query("UPDATE story_watch SET message = $2 WHERE season_id = $1", [seasonId, message]).catch(() => undefined);
    return { season: seasonId, counts: null, error: message };
  }
}
