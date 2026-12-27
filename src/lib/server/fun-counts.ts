import { FUN_LEAST, FUN_MOST, funCountsPrompt, looksMadeUp, pickCounts, readFunCounts, type FunCount, type FunSpare } from "@/lib/game/formats/fun-counts.js";
import { isStory, watchOf } from "@/lib/game/formats/story-moments.js";
import { askedAs } from "@/lib/game/show-asked.js";
import { askedSeason } from "@/lib/game/season-name.js";
import { hateful } from "../../../rooms/src/filter";
import { askBot } from "./ask-bot";
import { seasonBook } from "./calls";
import { pool, tx } from "./db";
import { heldNow } from "./newcomers";
import { logDesk } from "./desk";

// What a story's season has to count by eye, and whose word it is (docs/PLAN-story-games.md, "What a story keeps of its people"; migration 0537, story_watch; which are any fun, and what's made of
// an answer: src/lib/game/formats/fun-counts.js).
//
//   watchOn       up to five: its own once it has them, else what its rules say (story-moments.js watchOf)
//   holdWatch     somebody's counting: they're held as they are, whatever a later check of the rules says
//   runDueFunCounts   the clock's: a season's asked about, once and for all
//
// A NEW SHOW has some from its first minute, out of the question that writes its rules (whoever's ChatGPT answers it). That one's long, and on its own the question gives better (fun-counts.js says
// how much), so every story somebody follows or plays is asked about once more by itself, new or here before anybody asked for fun ones, on the bot's clock (cron/bot-research), its very last job:
// one season a call, a few tries, then it's left with what it has. Our bot only, never the site's paid keys (docs/HOSTING.md); STORY_BOT=off switches it off, as it does the rest of what our bot
// does for a story. Nothing waits for anybody, no game's rules or points move, and nobody's told: the wall has better things on it the next time it's opened.
//
// WHAT'S BEEN COUNTED IS SOMEBODY'S. One kept in the same words keeps its id, and its numbers go on. One that goes leaves the wall and the cards; its numbers stay on Characters under its name
// (`was`). Ones that came from the question's rules (setup's) and that somebody's begun counting all stay where they are: what the question gives only fills the room after them. And never under somebody's thumbs: not within a few hours of anybody's last tap.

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

/** What's counted on a season; nothing on a show that isn't a story. `through`: as its rules are told to somebody who's seen that far. */
export async function watchOn(seasonId: string, through = Infinity): Promise<WatchOn> {
  const [book, { rows }] = await Promise.all([seasonBook(seasonId, through), pool.query<Row>("SELECT counts, was, done_at FROM story_watch WHERE season_id = $1", [seasonId])]);
  if (!isStory(book.blocks)) return { watch: [], was: [], hold: null };
  const own = rows[0]?.counts;
  if (own?.length) return { watch: two(own), was: two(rows[0].was), hold: null };
  const watch = sayable(watchOf(book.blocks));
  return { watch: two(watch), was: rows[0] ? two(rows[0].was) : [], hold: watch.length ? watch : null };
}

/** Somebody's counting: they're the season's from now on, till our bot's been asked. */
export async function holdWatch(seasonId: string, counts: FunCount[]): Promise<void> {
  await pool.query("INSERT INTO story_watch AS w (season_id, counts) VALUES ($1, $2::jsonb) ON CONFLICT (season_id) DO UPDATE SET counts = EXCLUDED.counts WHERE w.counts IS NULL", [seasonId, JSON.stringify(counts)]);
}

interface Due {
  seasonId: string;
  tries: number;
  /** When it's asked (ms). */
  at: number;
}
/** Every story somebody follows or plays that isn't settled, soonest first, then the newest. Its people have to be in: they're who does it. */
async function plans(): Promise<Due[]> {
  if (process.env.STORY_BOT === "off") return [];
  const { rows } = await pool.query<{ season: string; tries: number; tried_at: Date | null; tapped: Date | null }>(
    `SELECT ss.id::text AS season, COALESCE(w.tries, 0) AS tries, w.tried_at,
            (SELECT max(c.updated_at) FROM story_counts c WHERE c.season_id = ss.id) AS tapped
       FROM rulebooks r JOIN show_seasons ss ON ss.id = r.season_id JOIN shows s ON s.id = ss.show_id LEFT JOIN story_watch w ON w.season_id = ss.id
      WHERE r.owner_kind = 'season' AND r.status <> 'archived' AND r.blocks->>'kind' = 'series' AND r.blocks->>'start' = 'scripted'
        AND w.done_at IS NULL AND COALESCE(w.tries, 0) < $1 AND COALESCE(jsonb_array_length(w.counts), 0) < $2
        AND EXISTS (SELECT 1 FROM season_cast c WHERE c.season_id = ss.id)
        AND (EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id AND f.following)
             OR EXISTS (SELECT 1 FROM leagues l WHERE l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text AND l.deleted_at IS NULL))
      ORDER BY ss.premiere_date DESC NULLS LAST, ss.id`,
    [TRIES, FUN_MOST]
  );
  const held = await heldNow();
  return rows
    .filter((r) => !held.seasons.has(r.season))
    .map((r) => ({
      seasonId: r.season,
      tries: r.tries,
      at: Math.max(r.tapped ? r.tapped.getTime() + QUIET : 0, r.tried_at ? r.tried_at.getTime() + WAITS[Math.min(r.tries, WAITS.length) - 1] : 0),
    }))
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

/** An answer's put in: what's counted from now on, and what that stands in for. Null: there weren't enough in it that would do. */
async function settle(seasonId: string, answer: string, of: { name: string; names: string[] }): Promise<string[] | null> {
  const said = readFunCounts(answer);
  const book = await seasonBook(seasonId, Infinity);
  return tx(async (c) => {
    // (Read again under the row's lock: somebody may have started counting since it was asked.)
    const { rows } = await c.query<Row>("SELECT counts, was, done_at FROM story_watch WHERE season_id = $1 FOR UPDATE", [seasonId]);
    if (!rows[0] || rows[0].done_at) return [];
    const now = rows[0].counts?.length ? rows[0].counts : watchOf(book.blocks);
    const before = [...now, ...rows[0].was].filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i);
    const { picks, spares, out } = pickCounts(said, { show: of.name, names: of.names, today: before, stay: (rows[0].counts ?? []).filter((x) => x.kind), refuse: (l) => hateful(l) });
    if (out.length) console.log("[fun-counts] left out:", out.map((o) => `"${o.label}" ${o.why}`).join("; "));
    if (picks.length < FUN_LEAST) return null;
    const was = two(before).filter((b) => !picks.some((p) => p.id === b.id));
    await c.query("UPDATE story_watch SET counts = $2::jsonb, spares = $3::jsonb, was = $4::jsonb, message = NULL, done_at = now() WHERE season_id = $1", [seasonId, JSON.stringify(picks), JSON.stringify(spares), JSON.stringify(was)]);
    await logDesk(c, { entity: "season", entityId: seasonId, action: "season", text: `Our bot thought of what's fun to count: ${picks.map((p) => p.label).join(", ")}`, userId: null });
    return picks.map((p) => p.label);
  });
}

/** A season settled when three was the most: the next best of what that answer gave go after them. Nothing's asked, and nothing that's there moves. */
async function fillUp(): Promise<void> {
  const { rows } = await pool.query<{ season: string; counts: FunCount[]; spares: FunSpare[]; was: Row["was"] }>(
    "SELECT season_id::text AS season, counts, spares, was FROM story_watch WHERE done_at IS NOT NULL AND jsonb_array_length(counts) < $1 AND jsonb_array_length(spares) > 0",
    [FUN_MOST]
  );
  for (const r of rows) {
    const { picks, spares } = pickCounts(r.spares, { stay: r.counts, today: r.was, refuse: (l) => hateful(l) });
    if (picks.length === r.counts.length) continue;
    const was = r.was.filter((w) => !picks.some((p) => p.id === w.id));
    await pool.query("UPDATE story_watch SET counts = $2::jsonb, spares = $3::jsonb, was = $4::jsonb WHERE season_id = $1 AND counts = $5::jsonb", [r.season, JSON.stringify(picks), JSON.stringify(spares), JSON.stringify(was), JSON.stringify(r.counts)]);
  }
}

/**
 * The clock's turn: one season asked about. Null when none's due. Never throws: a bot that didn't answer, or an
 * answer with too little in it, is tried again later. `counts` null: not done yet.
 */
export async function runDueFunCounts(o: { bot?: string; budgetMs: number; now?: Date }): Promise<{ season: string; counts: string[] | null; error?: string } | null> {
  const t0 = Date.now();
  await fillUp().catch((e) => console.error("[fun-counts] filling up:", e));
  if (o.budgetMs < NEEDS_MS) return null;
  const due = (await plans()).find((d) => d.at <= (o.now ?? new Date()).getTime());
  if (!due) return null;
  const { seasonId } = due;
  // Started here and nowhere else: a second call at the same moment finds it counted.
  const { rowCount } = await pool.query(
    `INSERT INTO story_watch AS w (season_id, tries, tried_at) VALUES ($1, 1, now())
     ON CONFLICT (season_id) DO UPDATE SET tries = w.tries + 1, tried_at = now() WHERE w.done_at IS NULL AND w.tries = $2`,
    [seasonId, due.tries]
  );
  if (!rowCount) return null;
  try {
    const of = await asked(seasonId);
    const today = (await watchOn(seasonId, 1)).watch.map((w) => w.label.replace(/[“”]/g, ""));
    const { answer } = await askBot(funCountsPrompt({ show: of.show, season: of.season, today }), { bot: o.bot, budgetMs: o.budgetMs - (Date.now() - t0) - 5_000, use: { feature: "fun-counts", seasonId } });
    // (One that never looked is asked again, till the last try, which is taken as it is: a show can have nobody joking about it.)
    if (looksMadeUp(readFunCounts(answer)) && due.tries + 1 < TRIES) throw new Error("It looked nothing up");
    const counts = await settle(seasonId, answer, of);
    if (!counts) throw new Error(`Fewer than ${FUN_LEAST} of them would do`);
    return { season: seasonId, counts };
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).slice(0, WHY);
    console.error("[fun-counts]", seasonId, message);
    await pool.query("UPDATE story_watch SET message = $2 WHERE season_id = $1", [seasonId, message]).catch(() => undefined);
    return { season: seasonId, counts: null, error: message };
  }
}
