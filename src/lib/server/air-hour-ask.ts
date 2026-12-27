import { airHourPrompt, readAirHour } from "@/lib/game/formats/air-hour.js";
import { askedSeason } from "@/lib/game/season-name.js";
import { askedAs } from "@/lib/game/show-asked.js";
import { BEGINS, place } from "./air-hours";
import { askBot } from "./ask-bot";
import { pool, tx } from "./db";
import { heldNow } from "./newcomers";
import { logDesk } from "./desk";

// What time a season's episodes come out, where its listing gives a day and no hour (docs/BACKLOG.md 1097; migration 0538, season_hours; the question: formats/air-hour.js; what's done with it: air-hours.ts).
//
// For a season somebody follows or plays whose next episode to come has no hour, our bot's asked once: what time does it come out, and does every one after it at the same? Only an answer that gives a page
// and its words. It goes on every episode to come that has none (or on that one alone, and the next is asked about once it's been), and on the season, so one that's dated later has it too. Asked again only
// if the listing moves the days about.
//
// On the bot's clock (cron/bot-research), one season a call, when nothing else was due, and our bot only, never the site's paid keys (docs/HOSTING.md). Nobody's told, and nothing waits for it: till it's
// known the day is said and no hour, and it's out that evening. Asked months ahead there's no answer yet, so it waits till the episode's a month off.

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
/** How many times it's asked before it's left, and how long after each that failed: an hour, six, a day (as goes-by.ts). One that found nothing said yet waits three days. */
const TRIES = 4;
const WAITS = [60 * MIN, 6 * 60 * MIN, DAY];
const NOT_YET = 3 * DAY;
/** How near it has to be for anybody to have said. */
const AHEAD = 30 * DAY;
/** Its answer takes about a minute; it isn't asked with less than this left. */
const NEEDS_MS = 100_000;
const WHY = 300;

interface Due {
  seasonId: string;
  episode: number;
  day: string;
  tries: number;
  /** When it's asked (ms). */
  at: number;
}

/** Every season still to be asked about, soonest first, then whoever's episode is nearest. */
async function plans(now: Date): Promise<Due[]> {
  const { rows } = await pool.query<{ season: string; episode: number; day: string; tries: number; ask_at: Date | null; begins: Date }>(
    `SELECT DISTINCT ON (ss.id) ss.id::text AS season, e.number AS episode, to_char(e.listed_day, 'YYYY-MM-DD') AS day, ${BEGINS} AS begins,
            CASE WHEN h.done_at IS NULL THEN COALESCE(h.tries, 0) ELSE 0 END AS tries, CASE WHEN h.done_at IS NULL THEN h.ask_at END AS ask_at
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN season_episodes e ON e.season_id = ss.id LEFT JOIN season_hours h ON h.season_id = ss.id
      WHERE s.kind IS DISTINCT FROM 'sport' AND s.archived = false AND ss.release <> 'binge' AND ss.times_held_at IS NULL AND e.no_hour AND e.source <> 'admin' AND ${BEGINS} > $1
        -- (Found for one of them alone: the next is asked about once that one's been.)
        AND (h.done_at IS NULL AND COALESCE(h.tries, 0) < $2
             OR h.done_at IS NOT NULL AND NOT h.every AND e.number > h.episode
                AND NOT EXISTS (SELECT 1 FROM season_episodes b WHERE b.season_id = ss.id AND b.number = h.episode AND b.air_at > $1))
        AND (EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id AND f.following)
             OR EXISTS (SELECT 1 FROM leagues l WHERE l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text AND l.deleted_at IS NULL))
      ORDER BY ss.id, e.listed_day, e.number`,
    [now, TRIES]
  );
  const held = await heldNow();
  return rows
    .filter((r) => !held.seasons.has(r.season))
    .map((r) => ({ seasonId: r.season, episode: r.episode, day: r.day, tries: r.tries, at: Math.max(r.begins.getTime() - AHEAD, r.ask_at ? r.ask_at.getTime() : 0) }))
    .sort((a, b) => a.at - b.at || a.day.localeCompare(b.day) || a.seasonId.localeCompare(b.seasonId));
}

/** When the clock's next one comes due (null: none left). */
export async function airHoursNextAt(now = new Date()): Promise<Date | null> {
  const first = (await plans(now))[0];
  return first ? new Date(first.at) : null;
}

/** A season's question as our bot's asked it, and the episode and the day it's about (scripts/dev-test/check-air-hour.js prints it). Null with nothing to ask. */
export async function airHourQuestion(seasonId: string, now = new Date()): Promise<{ prompt: string; episode: number; day: string } | null> {
  const { rows } = await pool.query(
    `SELECT s.name AS show, s.listing, ss.season_number, ss.called, extract(year FROM ss.premiere_date)::int AS year, e.number AS episode, to_char(e.listed_day, 'YYYY-MM-DD') AS day
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN season_episodes e ON e.season_id = ss.id AND e.no_hour AND ${BEGINS} > $2
      WHERE ss.id = $1 ORDER BY e.listed_day, e.number LIMIT 1`,
    [seasonId, now]
  );
  const s = rows[0];
  if (!s) return null;
  const show = askedAs({ name: s.show, listing: s.listing });
  const network = s.listing?.network as string | undefined;
  const where = [network && !show.includes(network) ? network : null, s.year].filter(Boolean).join(", ") || null;
  return { prompt: airHourPrompt({ show, season: `season ${askedSeason({ season_number: s.season_number, called: s.called })}`, where, episode: s.episode, day: s.day }), episode: s.episode, day: s.day };
}

/** "8 PM", "3:30 AM". */
const said = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
};

/** What it found put in: on the season's episodes to come, with a line in its History. (`answer`: a check's own.) */
export async function settleAirHour(seasonId: string, q: { episode: number; day: string }, answer: string, now = new Date()): Promise<{ placed: number; why?: string }> {
  const a = readAirHour(answer, q.day);
  if ("why" in a) return { placed: 0, why: a.why };
  return tx(async (c) => {
    // (Its day may have moved while it was being asked: then this is an answer to another question.)
    const { rows } = await c.query("SELECT 1 FROM season_episodes WHERE season_id = $1 AND number = $2 AND listed_day = $3::date AND no_hour FOR UPDATE", [seasonId, q.episode, q.day]);
    if (!rows.length) return { placed: 0, why: "its day has moved since" };
    await c.query(
      `INSERT INTO season_hours AS h (season_id, episode, at, day_shift, every, page, says, done_at) VALUES ($1, $2, $3, $4, $5, $6, $7, now())
       ON CONFLICT (season_id) DO UPDATE SET episode = EXCLUDED.episode, at = EXCLUDED.at, day_shift = EXCLUDED.day_shift, every = EXCLUDED.every, page = EXCLUDED.page, says = EXCLUDED.says, message = NULL, done_at = now()`,
      [seasonId, q.episode, a.time, a.shift, a.every, a.page, a.says]
    );
    const placed = await place(c, seasonId, now);
    await logDesk(c, {
      entity: "season", entityId: seasonId, action: "when", userId: null,
      text: `Our bot found when ${a.every ? "new episodes come" : `Episode ${q.episode} comes`} out: ${said(a.time)} Eastern${a.shift ? ", the evening before the day listed" : ""} (${new URL(a.page).hostname.replace(/^www\./, "")})`,
    });
    return { placed };
  });
}

/**
 * The clock's turn: one season asked about. Null when none's due. Never throws: a bot that didn't answer is tried again later, and one that found nothing said yet in a few days. `placed`: how many
 * episodes have an hour for it (null: none found).
 */
export async function runDueAirHour(o: { bot?: string; budgetMs: number; now?: Date }): Promise<{ season: string; placed: number | null; error?: string } | null> {
  const t0 = Date.now();
  if (o.budgetMs < NEEDS_MS) return null;
  const now = o.now ?? new Date();
  const due = (await plans(now)).find((d) => d.at <= now.getTime());
  if (!due) return null;
  const { seasonId } = due;
  // Started here and nowhere else: a second call at the same moment finds it counted. (One found for the episode before starts afresh.)
  const { rowCount } = await pool.query(
    `INSERT INTO season_hours AS h (season_id, episode, tries, ask_at) VALUES ($1, $2, 1, $4)
     ON CONFLICT (season_id) DO UPDATE SET episode = $2, tries = $3 + 1, ask_at = $4, at = NULL, day_shift = 0, every = false, page = NULL, says = NULL, message = NULL, done_at = NULL
      WHERE CASE WHEN h.done_at IS NULL THEN h.tries ELSE 0 END = $3 AND (h.done_at IS NULL OR h.episode < $2)`,
    [seasonId, due.episode, due.tries, new Date(now.getTime() + WAITS[Math.min(due.tries, WAITS.length - 1)])]
  );
  if (!rowCount) return null;
  const why = async (message: string, wait?: number) => {
    await pool.query("UPDATE season_hours SET message = $2, ask_at = COALESCE($3, ask_at) WHERE season_id = $1", [seasonId, message.slice(0, WHY), wait ? new Date(now.getTime() + wait) : null]).catch(() => undefined);
    if (due.tries + 1 >= TRIES)
      await logDesk(pool, { entity: "season", entityId: seasonId, action: "when", text: `Our bot couldn't find what time Episode ${due.episode} comes out: ${TRIES} tries, and it's left there`, userId: null }).catch(() => undefined);
  };
  try {
    const q = await airHourQuestion(seasonId, now);
    if (!q) return { season: seasonId, placed: 0 };
    const { answer } = await askBot(q.prompt, { bot: o.bot, budgetMs: o.budgetMs - (Date.now() - t0) - 5_000, use: { feature: "air-hour", seasonId } });
    const out = await settleAirHour(seasonId, q, answer, now);
    if (out.why) {
      console.log("[air-hour]", seasonId, out.why);
      await why(out.why, NOT_YET);
      return { season: seasonId, placed: null };
    }
    return { season: seasonId, placed: out.placed };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[air-hour]", seasonId, message);
    await why(message);
    return { season: seasonId, placed: null, error: message.slice(0, WHY) };
  }
}
