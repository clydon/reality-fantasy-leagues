import type { Pool, PoolClient } from "pg";
import { chancesQuestion, linesQuestion, linesWanted, makeLines, makeWinners, makeWords, readChances, readLines, readWords, startsQuestion, wordsQuestion, wordsWanted } from "@/lib/game/awards/ask.js";
import { readAirHour } from "@/lib/game/formats/air-hour.js";
import { settleChances } from "@/lib/game/awards/ballot.js";
import { plain } from "@/lib/game/awards/names.js";
import { askBot } from "./ask-bot";
import { askableAwards, awardsOf, begun, nightOf, picked, saidStart, seasonOf, startOf, type Award } from "./awards";
import { pool, tx } from "./db";

// An award show's smaller questions, our bot's alone (docs/PLAN-award-shows.md, section 3; migration 0566): how likely each nominee is (tucked into the nominees' own question it came back empty every time), the few short words a
// card says, and in the last days what time it starts. Nobody waits for them and nobody's asked to paste them: with no chances every pick's a point, and with no words a card says what TMDB does.

type Ask = "chances" | "words" | "lines" | "starts";
/** When it starts is asked this long before, and again: three days out, and that day. */
const STARTS_AT = [3 * 86_400_000, 10 * 3_600_000];
/** How often each is asked at the most, and how long after the last time. */
const LIMITS: Record<Exclude<Ask, "starts">, { tries: number; restMs: number }> = { chances: { tries: 3, restMs: 3_600_000 }, words: { tries: 5, restMs: 20 * 60_000 }, lines: { tries: 12, restMs: 4 * 60_000 } };
const OURS = "https://www.gameyourshow.com/r";

/** The ceremonies to come whose nominees our own question has been asked about, with a list, soonest first. */
const READY = `SELECT ss.id, r.tries AS tries, r.tried_at AS tried, (SELECT min(e.air_at) FROM season_episodes e WHERE e.season_id = ss.id) AS airs
  FROM show_seasons ss JOIN shows s ON s.id = ss.show_id LEFT JOIN award_reads r ON r.season_id = ss.id AND r.source = $1
 WHERE s.kind = 'awards' AND NOT s.archived AND COALESCE((SELECT min(e.air_at) FROM season_episodes e WHERE e.season_id = ss.id), ss.premiere_date) > now()
   AND EXISTS (SELECT 1 FROM season_awards a WHERE a.season_id = ss.id AND a.state = 'in') AND EXISTS (SELECT 1 FROM award_reads q WHERE q.season_id = ss.id AND q.source IN ('bot', 'paste') AND q.tried_at IS NOT NULL)
   AND EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id AND f.following)
 ORDER BY ss.premiere_date LIMIT 20`;

const noChances = (list: Award[]) => list.filter((a) => a.nominees.every((n) => n.likely === null));
/** What one question's still wanted for: the awards with no chances, while nobody's picked; the things with no words. */
async function wanted(ask: Exclude<Ask, "starts">, seasonId: string): Promise<boolean> {
  const list = await askableAwards(seasonId);
  if (!list.length) return false;
  if (ask === "lines") return (await lineless(seasonId, list)) !== null;
  if (ask === "words") return (await wordless(seasonId, list)) !== null;
  return noChances(list).length > 0 && !(await picked(seasonId));
}
/** The next of these that's due, and when (ms); null for none. Chances first: they're fixed from somebody's first pick on. */
export async function awardAskDue(): Promise<{ ask: Ask; seasonId: string; at: number } | null> {
  const due: { ask: Ask; seasonId: string; at: number }[] = [];
  const { rows: nights } = await pool.query<{ id: string; tried: Date | null; airs: Date | null }>(READY, ["starts"]);
  for (const r of nights) {
    const at = r.airs && STARTS_AT.map((ms) => r.airs!.getTime() - ms).find((t, i, all) => (r.tried?.getTime() ?? 0) < t && !(all[i + 1] <= Date.now()));
    if (at) due.push({ ask: "starts", seasonId: r.id, at });
  }
  for (const ask of ["chances", "words", "lines"] as const) {
    const { rows } = await pool.query<{ id: string; tries: number | null; tried: Date | null }>(READY, [ask]);
    for (const r of rows) {
      if ((r.tries ?? 0) >= LIMITS[ask].tries || !(await wanted(ask, r.id))) continue;
      due.push({ ask, seasonId: r.id, at: r.tried ? r.tried.getTime() + LIMITS[ask].restMs : 0 });
    }
  }
  // (What's due by now in this order, whichever's been waiting longest.)
  const now = Date.now();
  return due.find((d) => d.at <= now) ?? due.sort((a, b) => a.at - b.at)[0] ?? null;
}
/** It's asked. How much came back (0: nothing could be used). */
export async function askAwards(ask: Ask, seasonId: string, o: { bot?: string; budgetMs: number }): Promise<number> {
  await pool.query(
    "INSERT INTO award_reads (season_id, source, tries) VALUES ($1, $2, 1) ON CONFLICT (season_id, source) DO UPDATE SET tries = award_reads.tries + 1, tried_at = now()",
    [seasonId, ask]
  );
  const s = await seasonOf(seasonId);
  const night = { show: nightOf(s), year: s.year, date: s.day };
  const list = await askableAwards(seasonId);
  const put = async (prompt: string) => (await askBot(prompt, { bot: o.bot, budgetMs: o.budgetMs, use: { feature: `ready-${ask}`, seasonId } })).answer;
  let got: { ok: boolean; problems: string[] };
  let n = 0;
  if (ask === "starts") {
    const a = s.day ? readAirHour(await put(startsQuestion({ ...night, date: s.day })), s.day) : { why: "no day" };
    got = { ok: !("why" in a), problems: "why" in a && a.why ? [a.why] : [] };
    const at = "time" in a && a.time && !a.shift ? startOf(s.day, a.time, "ET") : null;
    if (at) await saidStart(seasonId, "starts", at);
    n = at ? 1 : 0;
  } else if (ask === "chances") {
    const open = noChances(list);
    if (!open.length) return 0;
    const book = makeWinners({ awards: open });
    const r = readChances(book, await put(chancesQuestion(book, { ...night, origin: OURS })));
    got = r;
    if (r.ok) n = await setChances(seasonId, r.chances);
  } else if (ask === "lines") {
    const works = await lineless(seasonId, list);
    if (!works) return 0;
    const book = makeLines({ works });
    const r = readLines(book, await put(linesQuestion(book, night)));
    got = r;
    n = Object.keys(r.lines).length;
    await putRows(seasonId, Object.entries(r.lines).map(([key, words]) => ({ what: "work", key, words })));
  } else {
    const want = await wordless(seasonId, list);
    if (!want) return 0;
    const book = makeWords(want);
    const r = readWords(book, await put(wordsQuestion(book, night)));
    got = r;
    n = book.of.length - r.missing;
    await putWords(seasonId, r);
    await songsAgain(seasonId, list, Object.keys(r.songs).filter((k) => r.songs[k]));
  }
  if (got.problems.length) console.log(`[awards] ${ask}:`, seasonId, got.problems.slice(0, 8).join("; "));
  await pool.query("UPDATE award_reads SET awards = $3, message = $4, worked_at = CASE WHEN $3 > 0 THEN now() ELSE worked_at END WHERE season_id = $1 AND source = $2", [seasonId, ask, n, n ? null : "Nothing in the answer could be used"]);
  return n;
}

/** How likely each is, put on the awards it was asked about: every nominee gets one, and it's what their worth stays made from. Nothing once anybody's picked, or it's begun. How many awards it changed. */
export async function setChances(seasonId: string, chances: Record<string, Record<string, number>>): Promise<number> {
  const began = await begun(seasonId);
  return tx(async (db) => {
    await db.query("SELECT 1 FROM show_seasons WHERE id = $1 FOR UPDATE", [seasonId]);
    if (began || (await picked(seasonId, db))) return 0;
    let n = 0;
    for (const a of await awardsOf(seasonId, db)) {
      if (!chances[a.key]) continue;
      for (const x of a.nominees) x.likely = chances[a.key][x.key] ?? null;
      settleChances(a.nominees);
      await db.query("UPDATE award_nominees n SET likely = x.likely FROM jsonb_to_recordset($3::jsonb) AS x(key text, likely real) WHERE n.season_id = $1 AND n.award_key = $2 AND n.key = x.key", [seasonId, a.key, JSON.stringify(a.nominees)]);
      n++;
    }
    return n;
  });
}

// ---------- the short words ----------

export interface AwardWords {
  /** An award's name as somebody would say it, and in two or three words ('' for either: its own), and what it's for; how widely it's known, 1 to 4. */
  awards: Map<string, { called: string; short: string; about: string; known: number | null }>;
  /** A plain line on a film or a show ('': it was asked, and there's nothing worth saying), and what most people know somebody from: by `plain` of their name. */
  works: Map<string, string>;
  people: Map<string, string>;
  /** Who sings a song from a film ('': nobody's sure). */
  songs: Map<string, string>;
}
export async function awardWords(seasonId: string, db: Pool | PoolClient = pool): Promise<AwardWords> {
  const { rows } = await db.query<{ what: string; key: string; words: string; called: string; about: string; known: number | null }>("SELECT what, key, words, called, about, known FROM award_words WHERE season_id = $1", [seasonId]);
  const of = (what: string) => rows.filter((r) => r.what === what);
  return {
    awards: new Map(of("award").map((r) => [r.key, { called: r.called, short: r.words, about: r.about, known: r.known }])),
    works: new Map(of("work").map((r) => [r.key, r.words])),
    people: new Map(of("person").map((r) => [r.key, r.words])),
    songs: new Map(of("song").map((r) => [r.key, r.words])),
  };
}
/** What needs no asking: it has its words, or it's been asked and there was nothing to say. That's asked once more, a week on, and then left alone. */
async function settled(seasonId: string): Promise<(what: string) => string[]> {
  const { rows } = await pool.query<{ what: string; key: string }>("SELECT what, key FROM award_words WHERE season_id = $1 AND (what NOT IN ('work', 'song') OR words <> '' OR asked > 1 OR said_at > now() - interval '7 days')", [seasonId]);
  return (what) => rows.filter((r) => r.what === what).map((r) => r.key);
}
/** What has no words yet; null when it's all there. */
async function wordless(seasonId: string, list: Award[]) {
  const have = await settled(seasonId);
  return wordsWanted(list, { awards: have("award"), people: have("person"), songs: have("song") });
}
/** Songs we've just been told the singer of: their picture and their thirty seconds are looked up again, going by who sings it (never one somebody's taken off by hand). */
async function songsAgain(seasonId: string, list: Award[], sung: string[]): Promise<void> {
  const at = list.flatMap((a) => (a.kind === "song" ? a.nominees.filter((n) => sung.includes(plain(n.name))).map((n) => ({ award: a.key, key: n.key })) : []));
  if (at.length) await pool.query("UPDATE award_nominees n SET facts_at = NULL FROM jsonb_to_recordset($2::jsonb) AS x(award text, key text) WHERE n.season_id = $1 AND n.award_key = x.award AND n.key = x.key AND n.facts_at IS DISTINCT FROM 'infinity'", [seasonId, JSON.stringify(at)]);
}
async function lineless(seasonId: string, list: Award[]) {
  return linesWanted(list, (await settled(seasonId))("work"));
}
async function putWords(seasonId: string, r: { awards: Record<string, { called: string; short: string; about: string; known: number | null }>; people: Record<string, string>; songs: Record<string, string> }): Promise<void> {
  const rows = [
    ...Object.entries(r.awards).map(([key, x]) => ({ what: "award", key, words: x.short, called: x.called, about: x.about, known: x.known })),
    ...Object.entries(r.people).map(([key, words]) => ({ what: "person", key, words })),
    ...Object.entries(r.songs).map(([key, words]) => ({ what: "song", key, words })),
  ];
  await putRows(seasonId, rows);
}
async function putRows(seasonId: string, rows: { what: string; key: string; words: string; called?: string; about?: string; known?: number | null }[]): Promise<void> {
  if (rows.length)
    await pool.query(
      `INSERT INTO award_words (season_id, what, key, words, called, about, known) SELECT $1, x.what, x.key, x.words, COALESCE(x.called, ''), COALESCE(x.about, ''), x.known FROM jsonb_to_recordset($2::jsonb) AS x(what text, key text, words text, called text, about text, known smallint)
       ON CONFLICT (season_id, what, key) DO UPDATE SET words = EXCLUDED.words, asked = award_words.asked + 1, said_at = now() WHERE award_words.what IN ('work', 'song') AND award_words.words = ''`,
      [seasonId, JSON.stringify(rows)]
    );
}
