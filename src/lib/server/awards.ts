import type { Pool, PoolClient } from "pg";
import { makeWinners, nomineesQuestion, readNominees, winnersQuestion } from "@/lib/game/awards/ask.js";
import { askable, asList, merge, problems } from "@/lib/game/awards/lists.js";
import { ASKED_FROM } from "@/lib/game/awards/due.js";
import { same } from "@/lib/game/awards/names.js";
import { kindOf } from "@/lib/game/listing";
import { readPage } from "@/lib/game/awards/page.js";
import { HttpError, pool, tx } from "./db";
import { askBot, tellBotClock } from "./ask-bot";
import { seasonTail } from "@/lib/game/season-name.js";
import { notThisPicture, refreshAwardFacts } from "./award-facts";
import { isUuid, type SessionUser } from "./auth-helpers";
import { latestBegun, seasonSchedules } from "./schedule";
import { zonedToUtc } from "@/lib/game/air-schedule.js";
import { startEarlier } from "./air-hours";

// An award show's list: its awards and who's up for each (docs/PLAN-award-shows.md, section 3; migration 0563; the pure half is src/lib/game/awards). It comes in three ways, and each is only a voice:
//
//   paste   our question, asked in your own ChatGPT and brought back: free, for any award show there is, always there
//   bot     the same question, asked by our bot
//   page    the page the ceremony has of its own, read by a program: where it has the nominees, nobody has to ask anything
//
// A person at the desk ('hand') has the last word over all three. lists.js puts them together and says what wants looking at. Who won isn't here.

/** One award as it's kept (lists.js's shape). */
export interface Nominee {
  key: string;
  name: string;
  for: string;
  who: string;
  link: string | null;
  forLink: string | null;
  likely: number | null;
  scene: string | null;
  by: string[];
  state: "in" | "out" | "ask";
  /** Taken out since the show began (by a person: nothing else can). */
  late?: boolean;
}
export interface Award {
  key: string;
  order: number;
  name: string;
  kind: string | null;
  big: boolean | null;
  onTv: boolean | null;
  link: string | null;
  by: string[];
  state: "in" | "void";
  nominees: Nominee[];
  /** Who it goes to on a ballot that leaves it, or null (ballot.js likeliest); on a list a ballot's made of (askableAwards). */
  fill?: string | null;
}
export type Said = "page" | "bot" | "paste" | "hand";
export interface Heard {
  list: Award[];
  changes: { what: string; award: string; nominee?: string }[];
  look: { why: string; award: string | null; nominee?: string }[];
}
type Db = Pool | PoolClient;

export async function awardsOf(seasonId: string, db: Db = pool): Promise<Award[]> {
  const [{ rows: awards }, { rows: nominees }] = [
    await db.query("SELECT * FROM season_awards WHERE season_id = $1 ORDER BY position, key", [seasonId]),
    await db.query("SELECT n.*, n.out_at >= (SELECT min(e.air_at) FROM season_episodes e WHERE e.season_id = $1) AS late FROM award_nominees n WHERE n.season_id = $1", [seasonId]),
  ];
  const of = new Map<string, Nominee[]>();
  for (const n of nominees)
    of.set(n.award_key, [
      ...(of.get(n.award_key) ?? []),
      { key: n.key, name: n.name, for: n.for_what, who: n.who, link: n.link, forLink: n.for_link, likely: n.likely, scene: n.scene_asked, by: n.said_by, state: n.state, ...(n.late ? { late: true } : {}) },
    ]);
  // (The alphabet, always: nobody can read anything into where a name stands.)
  const abc = (a: Nominee, b: Nominee) => a.name.localeCompare(b.name, "en") || a.for.localeCompare(b.for, "en");
  return awards.map((a) => ({ key: a.key, order: a.position, name: a.name, kind: a.kind, big: a.big, onTv: a.on_tv, link: a.link, by: a.said_by, state: a.state, nominees: (of.get(a.key) ?? []).sort(abc) }));
}

/** The awards a ballot can ask about: whole, and nothing wrong with them. */
export const askableAwards = async (seasonId: string, db: Db = pool): Promise<Award[]> => askable(await awardsOf(seasonId, db));
/** What's wrong with a season's list, for the desk. */
export const awardProblems = (list: Award[]) => problems(list) as { why: string; award: string; nominee?: string }[];

async function save(db: Db, seasonId: string, list: Award[]): Promise<void> {
  for (const a of list) {
    await db.query(
      `INSERT INTO season_awards (season_id, key, position, name, kind, big, on_tv, link, said_by, state) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (season_id, key) DO UPDATE SET position = $3, name = $4, kind = $5, big = $6, on_tv = $7, link = $8, said_by = $9, state = $10, updated_at = now()
        WHERE (season_awards.position, season_awards.name, season_awards.kind, season_awards.big, season_awards.on_tv, season_awards.link, season_awards.said_by, season_awards.state) IS DISTINCT FROM ($3,$4,$5,$6::boolean,$7::boolean,$8,$9::text[],$10)`,
      [seasonId, a.key, a.order, a.name.slice(0, 200), a.kind, a.big, a.onTv, a.link ?? null, a.by, a.state]
    );
    await db.query(
      `INSERT INTO award_nominees (season_id, award_key, key, name, for_what, who, link, for_link, likely, scene_asked, said_by, state)
       SELECT $1, $2, x.key, x.name, x."for", x.who, x.link, x."forLink", x.likely, x.scene, x."by", x.state
         FROM jsonb_to_recordset($3::jsonb) AS x(key text, name text, "for" text, who text, link text, "forLink" text, likely real, scene text, "by" text[], state text)
       ON CONFLICT (season_id, award_key, key) DO UPDATE SET name = EXCLUDED.name, for_what = EXCLUDED.for_what, who = EXCLUDED.who, link = EXCLUDED.link, for_link = EXCLUDED.for_link,
              likely = EXCLUDED.likely, scene_asked = EXCLUDED.scene_asked, said_by = EXCLUDED.said_by, state = EXCLUDED.state,
              out_at = CASE WHEN EXCLUDED.state = 'in' THEN NULL WHEN award_nominees.state = 'in' THEN now() ELSE award_nominees.out_at END,
              -- Another name, or another film, is another card: it's looked up again.
              facts_at = CASE WHEN (award_nominees.name, award_nominees.for_what, award_nominees.scene_asked) IS DISTINCT FROM (EXCLUDED.name, EXCLUDED.for_what, EXCLUDED.scene_asked) THEN NULL ELSE award_nominees.facts_at END`,
      [seasonId, a.key, JSON.stringify(a.nominees.map((n) => ({ ...n, name: n.name.slice(0, 200), for: (n.for || "").slice(0, 200), who: (n.who || "").slice(0, 300), link: n.link ?? null, forLink: n.forLink ?? null, likely: n.likely ?? null, scene: n.scene ?? null })))]
    );
  }
}

interface Asked {
  season_id: string;
  show_name: string;
  year: number;
  day: string | null;
  title: string | null;
  number: number | null;
  called: string | null;
}
export async function seasonOf(seasonId: string): Promise<Asked> {
  const { rows } = isUuid(seasonId)
    ? await pool.query<Asked>(
        `SELECT ss.id AS season_id, ss.season_number AS number, ss.called, COALESCE(s.listing->>'name', s.name) AS show_name, to_char(ss.premiere_date, 'YYYY-MM-DD') AS day,
                COALESCE(extract(year FROM ss.premiere_date)::int, ss.season_number) AS year,
                (SELECT e.title FROM season_episodes e WHERE e.season_id = ss.id ORDER BY e.number LIMIT 1) AS title
           FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
        [seasonId]
      )
    : { rows: [] };
  if (!rows[0]) throw new HttpError(404, "Season not found");
  return rows[0];
}
/** What the night's called, to somebody who's asked about it: its own name where the listing has one ("The 84th Annual Golden Globe Awards"), else the show's and its year. */
export const nightOf = (s: Asked) => (s.title && !/^(?:tb[acd]|to be announced|episode|season)\b/i.test(s.title) ? s.title.trim() : s.show_name);
/** Whether it's begun with its list in: from then on nobody goes on or off it but by a person's hand. (One added after it was held has no list from before, and takes what it's told.) */
export async function begun(seasonId: string): Promise<boolean> {
  const schedule = (await seasonSchedules([seasonId], new Date())).get(seasonId);
  if (!latestBegun(schedule)) return false;
  const first = schedule?.episodes.find((e) => e.airAt)?.airAt;
  const { rows } = await pool.query("SELECT 1 FROM season_awards WHERE season_id = $1 AND created_at < $2 LIMIT 1", [seasonId, first ?? new Date()]);
  return rows.length > 0;
}

/** Whether anybody's filled in any of this ceremony's ballot yet, in any game: what a pick's worth is fixed from then on. */
export async function picked(seasonId: string, db: Db = pool): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT 1 FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN leagues l ON l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text AND l.deleted_at IS NULL
      WHERE ss.id = $1 AND l.settings @? '$.**.awards ? (@ == true)' AND EXISTS (SELECT 1 FROM game_answers g WHERE g.league_id = l.id AND g.answer::text NOT IN ('{}', 'null')) LIMIT 1`,
    [seasonId]
  );
  return rows.length > 0;
}

/** One of them said this. The list after it, what changed, and what wants looking at. */
export async function hear(seasonId: string, source: Said, said: unknown[], o: { user?: string | null; page?: string | null; revision?: number | null; answer?: string | null } = {}): Promise<Heard> {
  const began = await begun(seasonId);
  if (!began) void import("./award-night").then((m) => m.awardNightSoon()).catch(() => undefined);
  return tx(async (db) => {
    // One at a time: a page and a paste at once would each write what they found.
    await db.query("SELECT 1 FROM show_seasons WHERE id = $1 FOR UPDATE", [seasonId]);
    const { rows: hand } = await db.query<{ ordered: boolean }>("SELECT ordered FROM award_reads WHERE season_id = $1 AND source = 'hand'", [seasonId]);
    const r = merge(await awardsOf(seasonId, db), said, { source, began, picked: await picked(seasonId, db), ordered: !!hand[0]?.ordered }) as Heard;
    await save(db, seasonId, r.list);
    await db.query(
      `INSERT INTO award_reads (season_id, source, page, revision, awards, message, worked_at, by_user, answer) VALUES ($1,$2,$3,$4,$5,NULL,now(),$6,$7)
       ON CONFLICT (season_id, source) DO UPDATE SET page = COALESCE($3, award_reads.page), revision = $4, awards = $5, message = NULL, due_on = NULL, tried_at = now(), worked_at = now(), by_user = $6, answer = COALESCE($7, award_reads.answer)`,
      [seasonId, source, o.page ?? null, o.revision ?? null, said.length, o.user ?? null, o.answer ?? null]
    );
    return r;
  });
}
/** Somebody was asked and had nothing: why, and the day they said the nominees would be out. */
export const heardNothing = (seasonId: string, source: Said, o: { message: string; due?: string | null; page?: string | null; revision?: number | null }) =>
  pool.query(
    `INSERT INTO award_reads (season_id, source, page, revision, message, due_on) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (season_id, source) DO UPDATE SET page = COALESCE($3, award_reads.page), revision = COALESCE($4, award_reads.revision), message = $5, due_on = COALESCE($6, award_reads.due_on), tried_at = now()`,
    [seasonId, source, o.page ?? null, o.revision ?? null, o.message.slice(0, 300), o.due ?? null]
  );

/** When the nominees are announced, as whoever was asked said, for one that has none yet. */
export async function dueOn(seasonId: string): Promise<string | null> {
  const { rows } = await pool.query<{ d: string | null }>("SELECT to_char(max(due_on), 'YYYY-MM-DD') AS d FROM award_reads WHERE season_id = $1", [seasonId]);
  return rows[0]?.d ?? null;
}

/** How far a season's list has got: none, there, or there with our question answered too. */
export async function nomineesIn(seasonId: string): Promise<"none" | "listed" | "asked"> {
  const { rows } = await pool.query<{ listed: boolean; asked: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM season_awards WHERE season_id = $1 AND state = 'in') AS listed, EXISTS (SELECT 1 FROM award_reads WHERE season_id = $1 AND source IN ('bot', 'paste') AND worked_at IS NOT NULL) AS asked",
    [seasonId]
  );
  return !rows[0].listed ? "none" : rows[0].asked ? "asked" : "listed";
}

const FOLLOWER = "(SELECT x.user_id FROM show_follows x WHERE x.season_id = ss.id AND x.following ORDER BY x.created_at LIMIT 1)";
/** The ceremonies to come that our question hasn't been answered for, and what's known of when to ask (lib/game/awards/due.js). Only ones somebody follows, and never one that's being got ready. */
export async function seasonsToName(): Promise<{ seasonId: string; follower: string | null; airs: number | null; asked: number | null; listed: number | null; due: string | null }[]> {
  const { rows } = await pool.query(
    `SELECT ss.id, ${FOLLOWER} AS follower, f.updated_at AS asked, COALESCE((SELECT min(e.air_at) FROM season_episodes e WHERE e.season_id = ss.id), ss.premiere_date + interval '1 day') AS airs,
            (SELECT min(a.created_at) FROM season_awards a WHERE a.season_id = ss.id) AS listed, (SELECT to_char(max(r.due_on), 'YYYY-MM-DD') FROM award_reads r WHERE r.season_id = ss.id) AS due
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id LEFT JOIN season_fills f ON f.season_id = ss.id
      WHERE s.kind = 'awards' AND NOT s.archived AND ss.status = 'upcoming' AND (f.season_id IS NULL OR f.done_at IS NOT NULL) AND ${FOLLOWER} IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM award_reads r WHERE r.season_id = ss.id AND r.source IN ('bot', 'paste') AND r.worked_at IS NOT NULL)`
  );
  const at = (d: Date | null) => (d ? new Date(d).getTime() : null);
  return rows.map((r) => ({ seasonId: r.id, follower: r.follower, airs: at(r.airs), asked: at(r.asked), listed: at(r.listed), due: r.due }));
}

/**
 * Award shows added before they were a kind of their own were talk shows, with everybody who ever hosted one for a cast. They move over here, once nobody's in the middle of a game on one: a game
 * that's going keeps the show it was made on. A season nobody ever had a game on loses the hosts.
 */
export async function moveOver(): Promise<number> {
  const { rows } = await pool.query<{ id: string; name: string }>(
    `SELECT s.id, s.name FROM shows s WHERE s.kind = 'talk' AND s.tvmaze_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM leagues l JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
                         WHERE l.settings->>'showId' = s.slug AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = '' AND ss.status <> 'completed')`
  );
  if (!rows.length) return 0;
  const { rows: types } = await pool.query<{ id: string; type: string | null; name: string | null }>("SELECT id, listing->>'type' AS type, listing->>'name' AS name FROM shows WHERE id = ANY($1::uuid[])", [rows.map((r) => r.id)]);
  const ids = types.filter((t) => kindOf(t.type, [], t.name ?? "") === "awards").map((t) => t.id);
  if (!ids.length) return 0;
  await tx(async (db) => {
    await db.query("UPDATE shows SET kind = 'awards', castaway_term = 'Nominee', castaway_plural = NULL, episode_term = 'Show', updated_at = now() WHERE id = ANY($1::uuid[])", [ids]);
    const { rows: bare } = await db.query<{ id: string }>(
      `SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.id = ANY($1::uuid[])
          AND NOT EXISTS (SELECT 1 FROM leagues l WHERE l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text)`,
      [ids]
    );
    await db.query("DELETE FROM season_cast WHERE season_id = ANY($1::uuid[])", [bare.map((b) => b.id)]);
    await db.query("UPDATE show_seasons SET cast_size = NULL, cast_approved_at = NULL, cast_approved_by = NULL, cast_locked_at = NULL WHERE id = ANY($1::uuid[])", [bare.map((b) => b.id)]);
  });
  return ids.length;
}

/** Once a day, with the listings: shows moved over, every ceremony to come read from its own page (free), and what's kept of each nominee asked again before it's too old to keep. */
export async function awardsDaily(now = new Date()): Promise<void> {
  const moved = await moveOver();
  const { rows } = await pool.query<{ id: string }>(
    `SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
      WHERE s.kind = 'awards' AND NOT s.archived AND ss.status = 'upcoming' AND ss.premiere_date BETWEEN $1::date - 1 AND $1::date + ${ASKED_FROM} AND ${FOLLOWER} IS NOT NULL ORDER BY ss.premiere_date LIMIT 40`,
    [now.toISOString().slice(0, 10)]
  );
  let read = 0;
  let news = false;
  for (const r of rows) {
    const had = await nomineesIn(r.id);
    if (await readNominations(r.id)) {
      read++;
      news ||= had === "none";
    }
    await new Promise((go) => setTimeout(go, 1000));
  }
  // A list that's just come in: our question goes out today, and the nominees are looked up.
  if (news) await tellBotClock(now).catch(() => undefined);
  const again = await refreshAwardFacts();
  if (moved || rows.length || again) console.log(`[awards] ${moved} shows moved over; ${read} of ${rows.length} pages had their nominees; ${again} cards asked again`);
}

// ---------- our question, pasted or asked by our bot ----------

/** The nominees' question for a season, whole: for the paste and for our bot, the same words. */
export async function nomineesPrompt(seasonId: string): Promise<{ prompt: string; task: string }> {
  const s = await seasonOf(seasonId);
  return { prompt: nomineesQuestion({ show: nightOf(s), year: s.year, date: s.day }), task: "finding out who’s nominated" };
}
export const NOT_OUT = "The nominees haven’t been announced yet.";

const ZONES: [RegExp, string][] = [[/^(?:e[sd]?t|eastern)/i, "America/New_York"], [/^(?:c[sd]?t|central)/i, "America/Chicago"], [/^(?:p[sd]?t|pacific)/i, "America/Los_Angeles"], [/^(?:gmt|utc)/i, "UTC"]];
/** The moment "19:30", "ET" is, on its day; null where it's not a time we can place. */
export function startOf(day: string | null, time: string | null, zone: string | null): Date | null {
  const tz = ZONES.find(([x]) => x.test((zone ?? "").trim()))?.[1];
  return day && time && tz ? zonedToUtc(day, time, tz) : null;
}
/** Somebody who was asked said when it starts. The night's own start goes by it where it's the earlier (air-hours.ts startEarlier). Whether it moved. */
export async function saidStart(seasonId: string, source: Said | "starts", at: Date): Promise<boolean> {
  await pool.query("UPDATE award_reads SET starts_at = $3 WHERE season_id = $1 AND source = $2", [seasonId, source, at]);
  const moved = await startEarlier(pool, seasonId);
  if (moved) console.log(`[awards] ${seasonId} starts at ${at.toISOString()}, as ${source} has it: earlier than its listing`);
  return moved;
}

/** An answer to it, read and put in. `out` false: they haven't been announced (`due`: the day they will be, when it's known). Throws in the words of whoever pasted it. */
async function answered(seasonId: string, source: "paste" | "bot", raw: unknown, user: string | null): Promise<{ out: boolean; due: string | null; awards: number }> {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!text) throw new HttpError(400, "Paste ChatGPT's whole answer");
  if (text.length > 200_000) throw new HttpError(400, "That's too long to be the answer");
  const got = readNominees(text);
  if (!got.ok) throw new HttpError(400, got.error!);
  if (!got.announced) {
    await heardNothing(seasonId, source, { message: NOT_OUT, due: got.when });
    return { out: false, due: got.when ?? null, awards: 0 };
  }
  // Another year's list is the likeliest wrong one, and it says its own day.
  const s = await seasonOf(seasonId);
  if (got.date && s.day && Math.abs(Date.parse(got.date) - Date.parse(s.day)) > 45 * 86_400_000)
    throw new HttpError(400, `That's the list for ${got.date.slice(0, 4)}${got.ceremony ? ` (${got.ceremony})` : ""}, not this one. Ask ChatGPT again.`);
  const awards = ((got.awards ?? []) as { nominees: unknown[] }[]).filter((a) => a.nominees.length > 1);
  if (!awards.length) throw new HttpError(400, "There are no nominees in that answer. Ask ChatGPT again.");
  const r = await hear(seasonId, source, awards, { user, answer: text });
  const at = startOf(got.date ?? s.day, got.starts ?? null, got.zone ?? null);
  if (at) await saidStart(seasonId, source, at);
  return { out: true, due: null, awards: r.list.length };
}
export const pasteNominees = (user: SessionUser, seasonId: string, raw: unknown) => answered(seasonId, "paste", raw, user.id);
/** The same, asked by our bot. */
export async function askNominees(seasonId: string, user: string | null, o: { bot?: string; budgetMs: number }) {
  const { prompt } = await nomineesPrompt(seasonId);
  const { answer } = await askBot(prompt, { bot: o.bot, budgetMs: o.budgetMs, use: { feature: "ready-nominees", seasonId, userId: user } });
  return answered(seasonId, "bot", answer, user);
}

// ---------- the ceremony's own page ----------

const WIKI = "https://en.wikipedia.org/w/api.php";
const UA = { "User-Agent": "GameYourShow/1.0 (https://gameyourshow.com)" };
const WIKI_MS = 15_000;
/** A check's stand-in for it, on this machine alone (`next dev`, or a test). */
let wiki = WIKI;
export const wikiFrom = (base: string | null) => {
  if (process.env.NODE_ENV !== "production") wiki = base ?? WIKI;
};
async function askWiki<T>(q: Record<string, string>): Promise<T> {
  const res = await fetch(`${wiki}?${new URLSearchParams({ format: "json", formatversion: "2", ...q })}`, { headers: UA, signal: AbortSignal.timeout(WIKI_MS), cache: "no-store" });
  if (!res.ok) throw new Error(`the page answered ${res.status}`);
  return (await res.json()) as T;
}
interface Pages {
  query?: { pages?: { title: string; index?: number; missing?: boolean; revisions?: { revid: number; slots?: { main?: { content?: string } } }[] }[] };
}
/** Words every ceremony has. */
const COMMON = /^(?:the|annual|awards?|award|presented|by|and|of|for|in|ceremony|show|\d+(?:st|nd|rd|th)?)$/;
const tellingWords = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !COMMON.test(w));

/**
 * The ceremony's page, by the night's own name, or the show's and its year: one that says it was held that very day (or the day either side: midnight falls where it airs), and shares a word with it
 * that isn't every ceremony's. Null when there's none.
 */
export async function findPage(s: Pick<Asked, "show_name" | "title" | "day" | "year">): Promise<string | null> {
  if (!s.day) return null;
  const day = Date.parse(s.day);
  const night = nightOf(s as Asked);
  const telling = new Set([...tellingWords(night), ...tellingWords(s.show_name)]);
  for (const words of [...new Set([night, `${s.show_name} ${s.year}`])]) {
    const got = await askWiki<Pages>({ action: "query", generator: "search", gsrsearch: words.slice(0, 200), gsrlimit: "6", gsrnamespace: "0", prop: "revisions", rvprop: "ids|content", rvslots: "main", rvsection: "0" });
    const hit = (got.query?.pages ?? [])
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
      .find((p) => {
        const at = readPage(p.revisions?.[0]?.slots?.main?.content ?? "").date;
        return at && Math.abs(Date.parse(at) - day) <= 86_400_000 && tellingWords(p.title).some((w) => telling.has(w));
      });
    if (hit) return hit.title;
  }
  return null;
}
/** A page as it is now: its revision and what's on it. Null when it's gone. `since`: nothing when it's that one still. */
export async function pageNow(title: string, since: number | null = null): Promise<{ revision: number; text: string } | "same" | null> {
  if (since) {
    const now = await askWiki<Pages>({ action: "query", prop: "revisions", rvprop: "ids", titles: title, redirects: "1" });
    const rev = now.query?.pages?.[0]?.revisions?.[0]?.revid;
    if (rev === since) return "same";
  }
  const got = await askWiki<Pages>({ action: "query", prop: "revisions", rvprop: "ids|content", rvslots: "main", titles: title, redirects: "1" });
  const r = got.query?.pages?.[0]?.revisions?.[0];
  return r?.slots?.main?.content ? { revision: r.revid, text: r.slots.main.content } : null;
}

/** readPage's, as it's used here. */
interface PageAward {
  name: string;
  link: string | null;
  kind: string;
  nominees: { name: string; link: string | null; for: string; forLink: string | null; who: string }[];
}
/** Fewer awards with nominees than this isn't a list yet: a page is begun with one or two. */
const A_LIST = 3;
/**
 * The page read for its nominees. True when the list's in (by this read, or as it was). Never throws: a page that isn't there, or doesn't answer, is only one voice fewer. Nothing it says of who won
 * is kept here.
 */
export async function readNominations(seasonId: string): Promise<boolean> {
  const s = await seasonOf(seasonId);
  const { rows } = await pool.query<{ page: string | null; revision: string | null; worked_at: Date | null }>("SELECT page, revision, worked_at FROM award_reads WHERE season_id = $1 AND source = 'page'", [seasonId]);
  try {
    const title = rows[0]?.page ?? (await findPage(s));
    if (!title) {
      await heardNothing(seasonId, "page", { message: "No page yet" });
      return false;
    }
    const now = await pageNow(title, rows[0]?.worked_at ? Number(rows[0].revision) || null : null);
    if (now === "same") {
      await pool.query("UPDATE award_reads SET tried_at = now() WHERE season_id = $1 AND source = 'page'", [seasonId]);
      return true;
    }
    const awards = now ? (readPage(now.text).awards as PageAward[]).filter((a) => a.nominees.length > 1) : [];
    if (awards.length < A_LIST) {
      await heardNothing(seasonId, "page", { message: now ? "No nominees on it yet" : "The page is gone", page: title, revision: now?.revision ?? null });
      return false;
    }
    await hear(seasonId, "page", awards.map((a) => ({ name: a.name, kind: a.kind, link: a.link, nominees: a.nominees.map((n) => ({ name: n.name, for: n.for, who: n.who, link: n.link, forLink: n.forLink })) })), { page: title, revision: now!.revision });
    return true;
  } catch (e) {
    console.error("[awards] page:", seasonId, (e as Error).message);
    await heardNothing(seasonId, "page", { message: "The page didn't answer" }).catch(() => undefined);
    return false;
  }
}

// ---------- put right by a person ----------

export type Fix =
  | { do: "award"; award: string; name?: string; big?: boolean | null; onTv?: boolean | null; state?: "in" | "void" }
  | { do: "nominee"; award: string; nominee: string; name?: string; for?: string; who?: string; state?: "in" | "out" }
  | { do: "add"; award: string; name: string; for?: string; who?: string }
  /** "Not this one": the next picture of theirs, or of what they're up for; `back`, the ones said no to may be used again. */
  | { do: "picture"; award: string; nominee: string; of: "own" | "film"; which?: "picture" | "still"; back?: boolean }
  /** It's somebody else, or another film of that name: everything we'd found out about it goes. */
  | { do: "card"; award: string; nominee: string; wrong: boolean }
  | { do: "order"; awards: string[] };
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : undefined);
interface DeskCard {
  name: string | null;
  year: number | null;
  picture: string | null;
  still: string | null;
  /** How many of its pictures somebody here said no to. */
  no: number;
}
/** The desk's page of it: the list, what wants looking at, and how each of them went. (Never who anybody thinks will win.) */
export async function deskAwards(seasonId: string) {
  const s = await seasonOf(seasonId);
  const awards = await awardsOf(seasonId);
  const { rows } = await pool.query("SELECT source, page, awards, to_char(due_on, 'YYYY-MM-DD') AS due, message, tried_at AS tried, worked_at AS worked FROM award_reads WHERE season_id = $1 ORDER BY source", [seasonId]);
  // (Each card as it's shown, with how many of its pictures somebody's said no to.)
  const CARD = (t: string) => `jsonb_build_object('name', ${t}.data->'name', 'year', ${t}.data->'year', 'picture', ${t}.data->'picture', 'still', ${t}.data->'still', 'no', cardinality(${t}.not_these))`;
  const { rows: seen } = await pool.query<{ award_key: string; key: string; own: DeskCard | null; film: DeskCard | null; taken: boolean }>(
    `SELECT n.award_key, n.key, CASE WHEN f.key IS NOT NULL THEN ${CARD("f")} END AS own, CASE WHEN w.key IS NOT NULL AND w.key IS DISTINCT FROM f.key THEN ${CARD("w")} END AS film, COALESCE(n.facts_at = 'infinity', false) AS taken
       FROM award_nominees n LEFT JOIN award_facts f ON f.key = n.fact LEFT JOIN award_facts w ON w.key = n.work_fact WHERE n.season_id = $1`,
    [seasonId]
  );
  const pictures = new Map(seen.map((r) => [`${r.award_key}/${r.key}`, { own: r.own, film: r.film, taken: r.taken }]));
  return {
    night: nightOf(s),
    name: `${s.show_name}${seasonTail({ seasonNumber: s.number, seasonCalled: s.called })}`,
    day: s.day,
    awards: awards.map((a) => ({ ...a, nominees: a.nominees.map(({ likely, ...n }) => ({ ...n, guessed: likely !== null, ...(pictures.get(`${a.key}/${n.key}`) ?? { own: null, film: null, taken: false }) })) })),
    look: [...awardProblems(awards), ...awards.flatMap((a) => a.nominees.filter((n) => n.state === "ask").map((n) => ({ why: "ask", award: a.key, nominee: n.key })))],
    reads: rows,
  };
}
const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
/** A season page's Awards row on the desk, and whether somebody has to look. Null for a show that isn't an award show. */
export async function awardsRow(seasonId: string): Promise<{ line: string; need: boolean } | null> {
  const { rows } = await pool.query("SELECT 1 FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1 AND s.kind = 'awards'", [seasonId]);
  if (!rows.length) return null;
  const list = (await awardsOf(seasonId)).filter((a) => a.state === "in");
  if (!list.length) {
    const due = await dueOn(seasonId);
    return { line: due ? `Nominees are announced ${new Date(`${due}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}` : "No nominees yet", need: false };
  }
  const waits = list.reduce((n, a) => n + a.nominees.filter((x) => x.state === "ask").length, 0);
  const off = new Set(awardProblems(list).map((p) => p.award)).size;
  const first = `${count(list.length, "award")}, ${count(list.reduce((n, a) => n + a.nominees.filter((x) => x.state === "in").length, 0), "nominee")}`;
  return { line: [first, waits ? `${count(waits, "name")} to check` : "", off ? `${count(off, "award")} not on the ballot` : ""].filter(Boolean).join(" · "), need: !!(waits || off) };
}
/** The Inbox's: award shows still to come with a name only one source has, or an award that can't be asked about. */
export async function awardsInboxItems(): Promise<{ kind: "awards"; title: string; line: string; href: string }[]> {
  const { rows } = await pool.query<{ id: string; name: string }>(
    `SELECT ss.id, s.name FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
      WHERE s.kind = 'awards' AND NOT s.archived AND ss.status <> 'completed' AND EXISTS (SELECT 1 FROM season_awards a WHERE a.season_id = ss.id) ORDER BY ss.premiere_date LIMIT 20`
  );
  const out: { kind: "awards"; title: string; line: string; href: string }[] = [];
  for (const r of rows) {
    const row = await awardsRow(r.id);
    if (row?.need) out.push({ kind: "awards", title: `${r.name}: some nominees to check`, line: row.line, href: `/desk/season/${r.id}/awards` });
  }
  return out;
}
/** The card that's theirs, or their film's. */
async function pictureOf(seasonId: string, fix: Extract<Fix, { do: "picture" }>) {
  const { rows } = await pool.query<{ key: string | null }>(`SELECT ${fix.of === "film" ? "work_fact" : "fact"} AS key FROM award_nominees WHERE season_id = $1 AND award_key = $2 AND key = $3`, [seasonId, fix.award, fix.nominee]);
  if (!rows[0]?.key) throw new HttpError(404, "No such picture");
  await notThisPicture(rows[0].key, fix.which === "still" ? "still" : "picture", fix.back === true);
}
/** A card of somebody else's taken off a nominee, for good (a film's or a show's poster with it, and the scene, which was matched by the same card); or looked for again. */
async function wrongCard(seasonId: string, fix: { award: string; nominee: string; wrong: boolean }) {
  const { rowCount } = await pool.query(
    fix.wrong
      ? `UPDATE award_nominees n SET fact = NULL, scene = NULL, work_fact = CASE WHEN n.fact IS NULL OR n.fact = n.work_fact THEN NULL ELSE n.work_fact END, facts_at = 'infinity' WHERE season_id = $1 AND award_key = $2 AND key = $3`
      : `UPDATE award_nominees SET facts_at = NULL WHERE season_id = $1 AND award_key = $2 AND key = $3`,
    [seasonId, fix.award, fix.nominee]
  );
  if (!rowCount) throw new HttpError(404, "No such nominee");
}
/** (The desk's alone: whoever calls it has checked.) One thing put right by hand at the desk: it stands whatever anybody else says after. Everybody's picks stay on the key they're on. */
export async function fixAwards(user: SessionUser, seasonId: string, fix: Fix): Promise<Award[]> {
  await seasonOf(seasonId);
  if (fix.do === "picture" || fix.do === "card") {
    await (fix.do === "card" ? wrongCard(seasonId, fix) : pictureOf(seasonId, fix));
    return awardsOf(seasonId);
  }
  return tx(async (db) => {
    await db.query("SELECT 1 FROM show_seasons WHERE id = $1 FOR UPDATE", [seasonId]);
    const list = await awardsOf(seasonId, db);
    const byHand = (by: string[]) => [...new Set([...by, "hand"])];
    if (fix.do === "order") {
      const at = new Map(fix.awards.map((k, i) => [k, i]));
      list.sort((a, b) => (at.get(a.key) ?? 999) - (at.get(b.key) ?? 999) || a.order - b.order).forEach((a, i) => (a.order = i + 1));
    } else {
      const a = list.find((x) => x.key === fix.award);
      if (!a) throw new HttpError(404, "No such award");
      a.by = byHand(a.by);
      if (fix.do === "award") {
        a.name = clean(fix.name, 200) || a.name;
        if (fix.big !== undefined) a.big = fix.big;
        if (fix.onTv !== undefined) a.onTv = fix.onTv;
        if (fix.state) a.state = fix.state;
      } else if (fix.do === "nominee") {
        const n = a.nominees.find((x) => x.key === fix.nominee);
        if (!n) throw new HttpError(404, "No such nominee");
        n.name = clean(fix.name, 200) || n.name;
        n.for = clean(fix.for, 200) ?? n.for;
        n.who = clean(fix.who, 300) ?? n.who;
        if (fix.state) n.state = fix.state;
        n.by = byHand(n.by);
      } else {
        const name = clean(fix.name, 200);
        if (!name) throw new HttpError(400, "Say who");
        if (a.nominees.some((n) => same(n.name, name) && same(n.for || name, clean(fix.for, 200) || name))) throw new HttpError(409, "They're there already");
        const keyed = asList([{ name: a.name, nominees: [...a.nominees, { name, for: clean(fix.for, 200) ?? "", who: clean(fix.who, 300) ?? "" }] }])[0].nominees.at(-1) as Nominee;
        const key = a.nominees.some((n) => n.key === keyed.key) ? `${keyed.key}-${a.nominees.length + 1}` : keyed.key;
        a.nominees.push({ key, name, for: keyed.for, who: keyed.who, link: null, forLink: null, likely: null, scene: null, by: ["hand"], state: "in" });
      }
    }
    await save(db, seasonId, list);
    await db.query(
      "INSERT INTO award_reads (season_id, source, worked_at, by_user, ordered) VALUES ($1, 'hand', now(), $2, $3) ON CONFLICT (season_id, source) DO UPDATE SET tried_at = now(), worked_at = now(), by_user = $2, ordered = award_reads.ordered OR $3",
      [seasonId, user.id, fix.do === "order"]
    );
    return awardsOf(seasonId, db);
  });
}

// ---------- the winners' question ----------

/** The winners' question for the awards still open (`open`: their keys), and the book its answer is read with. */
export async function winnersPrompt(seasonId: string, open: string[] | null, o: { origin: string; plain?: boolean }) {
  const s = await seasonOf(seasonId);
  const awards = (await askableAwards(seasonId)).filter((a) => !open || open.includes(a.key));
  if (!awards.length) throw new HttpError(409, "Every award's in already");
  const book = makeWinners({ awards });
  return { book, prompt: winnersQuestion(book, { show: nightOf(s), year: s.year, date: s.day, origin: o.origin, plain: o.plain }) };
}
