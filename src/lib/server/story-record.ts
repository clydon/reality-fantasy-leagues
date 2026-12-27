import { asShown, plainRecap, sentencesOf } from "@/lib/game/recap-text";
import { calledOf } from "@/lib/game/cast-name.js";
import { readAnswer } from "@/lib/game/formats/answer-codes.js";
import { makeRecord, storyQuestion } from "@/lib/game/formats/story-codes.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { secretOf } from "@/lib/game/calls";
import { recordSays, type About, type NightFacts } from "@/lib/game/story-rules";
import { serverRand, type Book } from "./ai-asks";
import { askBot } from "./ask-bot";
import { seasonBook } from "./calls";
import { pool } from "./db";
import { eventOf } from "./story-notes";

// An episode's yes or no's settled by what we already have on it (docs/PLAN-story-games.md, "Settled by what we already know"): our results, by code alone where a question's about something they
// record; then, asked of our bot over our own write-up and results and nothing else, the ones that take reading. What neither says is still open, for ChatGPT or the couch as ever. Nobody else's
// episode can come into either, and nothing here is ever read by whoever writes the next ones (story-notes.ts).

export interface RecordNight extends NightFacts {
  /** Moments a recap often leaves out: nobody down for one isn't nobody. */
  patchy: Set<string>;
  /** Our write-up of it, a sentence each, then its results, a line a moment. */
  lines: string[];
  /** Whether there's enough to settle one from: every result in, or its write-up. */
  ready: boolean;
  /** What each of its people is called. */
  called: Map<string, string>;
}

/** What we have on one episode. */
export async function recordNight(seasonId: string, n: number): Promise<RecordNight> {
  const [book, { rows }, { rows: own }, { rows: cast }] = await Promise.all([
    seasonBook(seasonId, n),
    pool.query<{ kind: string; name: string; method: string; event: string; units: string | null }>(
      `SELECT kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'method', method, '') AS method, COALESCE(applied->>'eventType', event_type, '') AS event, units
         FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind IN ('elimination', 'noexit', 'event') ORDER BY castaway_name, id`,
      [seasonId, n]
    ),
    // (Every result's in once somebody's whole answer is, or a moment's been taken: calls.ts episodeFacts's rule.)
    pool.query<{ summary: string | null; whole: boolean }>(
      `SELECT e.summary, EXISTS (SELECT 1 FROM episode_research r JOIN show_seasons ss ON ss.show_id = r.show_id AND ss.season_number = r.season_number
                WHERE ss.id = $1 AND r.episode_number = $2 AND r.source <> 'combined' AND r.withdrawn_at IS NULL AND r.covers IS NOT NULL AND NOT (r.covers ? 'only') AND jsonb_typeof(r.covers->'kinds') = 'null') AS whole
         FROM (SELECT 1) one LEFT JOIN season_episodes e ON e.season_id = $1 AND e.number = $2`,
      [seasonId, n]
    ),
    pool.query<{ name: string; goesBy: string | null }>('SELECT name, goes_by AS "goesBy" FROM season_cast WHERE season_id = $1', [seasonId]),
  ]);
  const wins = new Set((book.blocks.waysOut ?? []).filter((w) => w.means === "winner").map((w) => book.aliases?.exits?.[w.id] ?? w.name));
  const called = new Map(cast.map((c) => [c.name, calledOf({ name: c.name, goesBy: c.goesBy })]));
  const say = (names: string[]) => names.map((x) => called.get(x) ?? x).join(", ");
  const out = rows.filter((r) => r.kind === "elimination" && !wins.has(r.method)).map((r) => r.name);
  const did = new Map<string, string[]>();
  for (const r of rows) if (r.kind === "event" && r.event && (r.units === null || Number(r.units) > 0)) did.set(r.event, [...new Set([...(did.get(r.event) ?? []), r.name])]);
  const whole = !!own[0]?.whole || did.size > 0;
  const secret = secretOf(book.blocks);
  let moments: ReturnType<typeof momentsFor> = [];
  try {
    moments = momentsFor(book.blocks);
  } catch {
    /* rules nothing can be read from: its write-up's all there is */
  }
  const words = own[0]?.summary ? sentencesOf(asShown(plainRecap(own[0].summary), null)) : [];
  const nobody = rows.some((r) => r.kind === "noexit");
  return {
    out: out.length ? out : nobody || whole ? [] : null,
    did: whole ? did : null,
    patchy: new Set(moments.filter((m) => m.reliability === "patchy" || m.answeredBy === "league").map((m) => eventOf(book, m))),
    lines: [
      ...words,
      ...(out.length ? [`Went home: ${say(out)}`] : nobody ? ["Nobody went home"] : []),
      ...moments.flatMap((m) => (secret(m) || !did.get(eventOf(book, m))?.length ? [] : [`${m.label.replace(/[.\s]+$/, "")}: ${say(did.get(eventOf(book, m))!)}`])),
    ],
    ready: whole || words.length > 0,
    called,
  };
}

/** Why, where the results say it better than yes or no: who it was. */
function whyOf(a: About, says: { answer: "yes" | "no"; who: string[] }, called: Map<string, string>): string | null {
  if (says.answer === "yes" && typeof a.who === "string") return null;
  const names = says.who.map((x) => called.get(x) ?? x);
  if (!names.length) return a.m === "out" ? "Nobody went home" : "Nobody did";
  if (names.length > 3) return null;
  const all = names.length < 2 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return a.m === "out" ? `${all} went home` : `It was ${all}`;
}

/** When a season's episode was last looked at with nothing to say yet: not again for a moment, however many games ask. */
const quiet = new Map<string, number>();
const QUIET_MS = process.env.NODE_ENV === "production" ? 20_000 : 0;

/**
 * Every question of an episode's our results answer by themselves, answered. The same as often as it's asked, and one they've changed their mind about changes with them; one a person or ChatGPT
 * settled is left as it is. True where anything was written.
 */
export async function settleByResults(seasonId: string, n: number): Promise<boolean> {
  const key = `${seasonId}|${n}`;
  if ((quiet.get(key) ?? 0) > Date.now()) return false;
  const { rows } = await pool.query<{ id: string; about: About; answer: string | null; why: string | null }>(
    "SELECT id, about, answer, why FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND dropped_at IS NULL AND about IS NOT NULL AND (answer IS NULL OR settled_by = 'results')",
    [seasonId, n]
  );
  let wrote = false;
  if (rows.length) {
    const night = await recordNight(seasonId, n);
    for (const r of rows) {
      const says = recordSays(r.about, night, night.patchy);
      const why = says ? whyOf(r.about, says, night.called) : null;
      if ((says?.answer ?? null) === r.answer && why === r.why) continue;
      await pool.query("UPDATE story_questions SET answer = $2, why = $3, settled_by = CASE WHEN $2::text IS NULL THEN NULL ELSE 'results' END, settled_at = CASE WHEN $2::text IS NULL THEN NULL ELSE now() END WHERE id = $1 AND (answer IS NULL OR settled_by = 'results')", [r.id, says?.answer ?? null, why]);
      wrote = true;
    }
  }
  if (!wrote) {
    if (quiet.size > 500) quiet.clear();
    quiet.set(key, Date.now() + QUIET_MS);
  }
  return wrote;
}

/** The same for every episode of a season with one its results could answer: once results have come in or changed (season-decisions.ts syncSeasonLeagues). */
export async function settleSeason(seasonId: string): Promise<void> {
  const { rows } = await pool.query<{ n: number }>("SELECT DISTINCT episode_number AS n FROM story_questions WHERE season_id = $1 AND dropped_at IS NULL AND about IS NOT NULL AND (answer IS NULL OR settled_by = 'results')", [seasonId]);
  for (const { n } of rows) {
    quiet.delete(`${seasonId}|${n}`);
    await settleByResults(seasonId, n);
  }
}

/** The question over our own record, for what the results don't settle by themselves; and what came of it, by question: its answer, and the line it's in. */
export function recordAsk(night: Pick<RecordNight, "lines">, items: { id: string; text: string }[], origin: string, plain: boolean): { book: Book; text: string } {
  const book = (makeRecord as unknown as (o: { items: { id: string; text: string }[]; rand: () => number }) => unknown)({ items, rand: serverRand }) as Book;
  return { book, text: storyQuestion(book, { lines: night.lines, origin, plain }) };
}
export function recordRead(book: Book, night: Pick<RecordNight, "lines">, address: string): { id: string; answer: "yes" | "no"; why: string | null }[] {
  const read = readAnswer(book, address) as { ok: boolean; episode: Record<string, unknown>; why?: Record<string, string> };
  if (!read.ok) return [];
  return Object.entries(read.episode).flatMap(([id, v]) => {
    // Its line has to be there: an answer that points at nothing isn't one.
    const line = night.lines[Number(/\d+/.exec(read.why?.[id] ?? "")?.[0]) - 1];
    return (v === "yes" || v === "no") && line ? [{ id, answer: v, why: line.length <= 110 ? line : null }] : [];
  });
}
/** Our bot asked it, and what it said written down for everybody. How many it settled. */
export async function askRecord(o: { seasonId: string; n: number; items: { id: string; text: string }[]; origin: string; budgetMs: number; bot?: string; leagueId?: string; userId?: string; /** What we have on it. */ night: RecordNight; addressIn: (said: string, run: string) => string }): Promise<number> {
  const night = o.night;
  if (!night.ready || !night.lines.length || !o.items.length) return 0;
  const { book, text } = recordAsk(night, o.items, o.origin, true);
  const { answer } = await askBot(text, { bot: o.bot, budgetMs: o.budgetMs, search: false, priority: "now", use: { feature: "story-record", seasonId: o.seasonId, episode: o.n, leagueId: o.leagueId, userId: o.userId } });
  const said = recordRead(book, night, o.addressIn(answer, book.run));
  for (const x of said) await pool.query("UPDATE story_questions SET answer = $2, why = $3, settled_by = 'record', settled_at = now() WHERE id = $1 AND answer IS NULL", [x.id, x.answer, x.why]);
  return said.length;
}
