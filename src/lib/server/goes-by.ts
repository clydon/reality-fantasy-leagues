import { castOrder } from "@/lib/game/cast-order.js";
import { agreeGoesBy, buildGoesByPrompt, readGoesBy, type GoesByHeard, type GoesByLeft, type GoesByPerson } from "@/lib/game/formats/goes-by.js";
import { quotedName } from "@/lib/game/cast-name.js";
import { askedAs } from "@/lib/game/show-asked.js";
import { askedSeason } from "@/lib/game/season-name.js";
import { askBot } from "./ask-bot";
import { pool, tx } from "./db";
import { heldNow } from "./newcomers";
import { logDesk } from "./desk";
import { toGames } from "./desk-cast-page";

// What each season's people go by, looked up by our bot with nobody doing anything (season_cast.goes_by: "Kilby" for Danny Kilby;
// migration 0494). Every season of a show someone follows or plays, whatever the show, twice in its life: once its cast is in, and once
// more after its second episode's results, when the recaps show what the show really calls people. One already past that is asked once,
// at once; one whose cast came with its own answer (cast-prompt.js asks it too) has had its first. Never a sport's: its players have
// their own rule.
//
// Each asking is two questions (goes-by.js): whoever either names, with the sentence that shows it, unless they disagree. It fills in
// blanks and nothing else: never someone who has a name already (one set on the desk, or taken off there, stands for good), never someone
// locked. Each change is logged with its sentence, the season's games get it as they get any change to the cast, and the season's
// History on the desk gets one line. Nothing waits for anyone: no review, no Inbox.
//
// On the bot's clock (cron/bot-research), its last job: one season a call, when nothing else was due. Our bot only, never the site's paid
// keys (docs/HOSTING.md). A bot that's away is tried a few times, then left.

type Stage = "cast" | "aired";
const MIN = 60_000;
/** How many times an asking is started before it's left, and how long after each failed one: an hour, six, a day. */
const TRIES = 4;
const WAITS = [60 * MIN, 6 * 60 * MIN, 24 * 60 * MIN];
/** A cast still being typed in is asked about once nobody has joined it for this long. */
const SETTLED = 60 * MIN;
/** A question takes 40 to 75 s; one isn't started with less than this left. */
const NEEDS_MS = 100_000;
const WHY = 300;

/** Nobody has said what they go by, and nobody has said to leave them: `c`, a season_cast row. */
const OPEN = `c.goes_by IS NULL AND c.locked_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM season_cast_changes h WHERE h.season_cast_id = c.id AND h.field = 'goesBy' AND h.changed_by IS NOT NULL)`;

interface Due {
  seasonId: string;
  stage: Stage;
  tries: number;
  /** When it's asked (ms). */
  at: number;
}

/** Every asking still to do, soonest first, then the newest season. */
async function plans(): Promise<Due[]> {
  const { rows } = await pool.query<{ season: string; stage: Stage; tries: number; tried_at: Date | null; joined: Date }>(
    `WITH ours AS (
       SELECT ss.id, ss.premiere_date,
              CASE WHEN EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted' AND d.episode_number >= 2)
                     OR EXISTS (SELECT 1 FROM episode_research r WHERE r.show_id = ss.show_id AND r.season_number = ss.season_number AND r.episode_number >= 2)
                     OR EXISTS (SELECT 1 FROM season_episodes e WHERE e.season_id = ss.id AND e.number >= 2 AND e.summary IS NOT NULL)
                   THEN 'aired' ELSE 'cast' END AS stage
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
        WHERE s.kind IS DISTINCT FROM 'sport'
          AND (EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id AND f.following)
               OR EXISTS (SELECT 1 FROM leagues l WHERE l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text AND l.deleted_at IS NULL)))
     SELECT o.id::text AS season, o.stage, COALESCE(a.tries, 0) AS tries, a.tried_at, max(c.created_at) AS joined
       FROM ours o JOIN season_cast c ON c.season_id = o.id AND ${OPEN}
       LEFT JOIN season_name_asks a ON a.season_id = o.id AND a.stage = o.stage
      WHERE a.done_at IS NULL AND COALESCE(a.tries, 0) < $1
      GROUP BY o.id, o.stage, o.premiere_date, a.tries, a.tried_at
      ORDER BY o.premiere_date DESC NULLS LAST, o.id`,
    [TRIES]
  );
  const held = await heldNow();
  return rows
    .filter((r) => !held.seasons.has(r.season))
    .map((r) => ({
      seasonId: r.season,
      stage: r.stage,
      tries: r.tries,
      at: Math.max(r.joined.getTime() + SETTLED, r.tried_at ? r.tried_at.getTime() + WAITS[Math.min(r.tries, WAITS.length) - 1] : 0),
    }))
    .sort((a, b) => a.at - b.at);
}

/** When the clock's next asking comes due (null: none left). */
export async function goesByNextAt(): Promise<Date | null> {
  const first = (await plans())[0];
  return first ? new Date(first.at) : null;
}

/** The season's cast, and who in it is asked about: nobody has said what they go by, nor does their own name (a nickname in quotes). */
async function castOf(seasonId: string): Promise<GoesByPerson[]> {
  const { rows } = await pool.query<{ id: string; name: string; goes_by: string | null; open: boolean }>(
    `SELECT c.id::text AS id, c.name, c.goes_by, (${OPEN}) AS open FROM season_cast c WHERE c.season_id = $1 ORDER BY ${castOrder("c")}`,
    [seasonId]
  );
  return rows.map((c) => ({ id: c.id, name: c.name, goesBy: c.goes_by, ask: c.open && !quotedName(c.name) }));
}

/** A season's question as the bot is asked it, and who it's about (scripts/goes-by-question.js prints it). Null with nobody to ask about. */
export async function goesByQuestion(seasonId: string): Promise<{ prompt: string; cast: GoesByPerson[] } | null> {
  const [{ rows }, cast] = await Promise.all([
    pool.query(
      `SELECT s.name AS show, s.listing, ss.season_number, ss.called, ss.name, extract(year FROM ss.premiere_date)::int AS year
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
      [seasonId]
    ),
    castOf(seasonId),
  ]);
  const s = rows[0];
  const names = cast.filter((c) => c.ask).map((c) => c.name);
  if (!s || !names.length) return null;
  const prompt = buildGoesByPrompt({ show: askedAs({ name: s.show, listing: s.listing }), number: askedSeason({ season_number: s.season_number, called: s.called }), name: s.name, network: s.listing?.network ?? null, year: s.year, names });
  return { prompt, cast };
}

/** Whoever both questions agree on, written and logged, with the season's line on the desk; how many. */
async function fill(seasonId: string, stage: Stage, fills: GoesByHeard[]): Promise<number> {
  const done: GoesByHeard[] = [];
  await tx(async (c) => {
    for (const f of fills) {
      const { rowCount } = await c.query(`UPDATE season_cast c SET goes_by = $3 WHERE c.id = $1 AND c.season_id = $2 AND ${OPEN}`, [f.id, seasonId, f.goesBy]);
      if (!rowCount) continue;
      await c.query("INSERT INTO season_cast_changes (season_id, season_cast_id, field, before, after, changed_by, why) VALUES ($1, $2, 'goesBy', NULL, $3, NULL, $4)", [
        seasonId,
        f.id,
        f.goesBy,
        f.says.length > WHY ? `${f.says.slice(0, WHY - 1).trimEnd()}…` : f.says,
      ]);
      done.push(f);
    }
    await c.query("UPDATE season_name_asks SET done_at = now(), filled = $3, heard = NULL, message = NULL WHERE season_id = $1 AND stage = $2", [seasonId, stage, done.length]);
    const text = done.length ? done.map((f) => `${f.name} is ${f.goesBy}`).join(", ") : "nobody new";
    await logDesk(c, { entity: "season", entityId: seasonId, action: "cast", text: `Our bot looked up what the show calls them: ${text}`, userId: null });
  });
  if (done.length) await toGames(seasonId);
  return done.length;
}

const saidNot = (left: GoesByLeft[]) => {
  if (left.length) console.log("[goes-by] left out:", left.map((l) => `${l.name}: "${l.said}" ${l.why}`).join("; "));
};

/**
 * The clock's turn: the asking that's due, its two questions one after the other (the second on the next call when there's too little of
 * this one left). Null when none is due. Never throws: a bot that didn't answer is tried again later. `filled` null: not done yet.
 */
export async function runDueGoesBy(o: { bot?: string; budgetMs: number; now?: Date }): Promise<{ season: string; stage: Stage; filled: number | null; error?: string } | null> {
  const t0 = Date.now();
  const left = () => o.budgetMs - (Date.now() - t0);
  if (left() < NEEDS_MS) return null;
  const now = (o.now ?? new Date()).getTime();
  const due = (await plans()).find((p) => p.at <= now);
  if (!due) return null;
  const { seasonId, stage } = due;
  // Started here and nowhere else: a second call at the same moment finds it counted.
  const { rows } = await pool.query<{ heard: GoesByHeard[] | null }>(
    `INSERT INTO season_name_asks AS a (season_id, stage, tries, tried_at) VALUES ($1, $2, 1, now())
     ON CONFLICT (season_id, stage) DO UPDATE SET tries = a.tries + 1, tried_at = now() WHERE a.done_at IS NULL AND a.tries = $3 RETURNING heard`,
    [seasonId, stage, due.tries]
  );
  if (!rows[0]) return null;
  const set = (fields: string, values: unknown[] = []) => pool.query(`UPDATE season_name_asks SET ${fields} WHERE season_id = $1 AND stage = $2`, [seasonId, stage, ...values]);
  try {
    let heard = rows[0].heard;
    for (;;) {
      const q = await goesByQuestion(seasonId);
      // Everyone's name says it already, or somebody has since: nothing to ask.
      if (!q) {
        await set("done_at = now(), filled = 0, heard = NULL");
        return { season: seasonId, stage, filled: 0 };
      }
      const { answer } = await askBot(q.prompt, { bot: o.bot, budgetMs: left() - 5_000, use: { feature: "goes-by", seasonId } });
      const read = readGoesBy(answer, q.cast);
      saidNot(read.left);
      if (heard) {
        const both = agreeGoesBy(heard, read.heard, q.cast);
        saidNot(both.left);
        return { season: seasonId, stage, filled: await fill(seasonId, stage, both.fills) };
      }
      heard = read.heard;
      await set("heard = $3::jsonb", [JSON.stringify(heard)]);
      if (left() < NEEDS_MS) {
        // Half of it's in, and nothing failed: the next call asks the other half.
        await set("tries = $3, tried_at = NULL", [due.tries]);
        return { season: seasonId, stage, filled: null };
      }
    }
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).slice(0, WHY);
    console.error("[goes-by]", seasonId, stage, message);
    await set("message = $3", [message]).catch(() => undefined);
    if (due.tries + 1 >= TRIES)
      await logDesk(pool, { entity: "season", entityId: seasonId, action: "cast", text: `Our bot couldn't look up what the show calls them: ${TRIES} tries, and it's left there`, userId: null }).catch(() => undefined);
    return { season: seasonId, stage, filled: null, error: message };
  }
}
