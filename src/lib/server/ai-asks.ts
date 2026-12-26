import { randomInt } from "crypto";
import { readAnswer } from "@/lib/game/formats/answer-codes.js";
import { pool } from "./db";
import { aiContext, finishAiUse, recordAiUse, type AiUse } from "./ai-usage";

// An ask someone carries to ChatGPT themselves (db/migrations/0478_ai_asks.sql; docs/PLAN-diy.md round 1, steps 1 and 2):
// the question's codes are kept here with who asked and about what, and the address ChatGPT's link opens brings the answer
// home (src/app/r/route.ts), read from the address alone, once.

/** A book of codes (formats/answer-codes.js makeBook). */
export type Book = { run: string; people: { code: string; name: string }[]; questions: { key: string }[]; anchors: unknown[]; skipped: string[]; ask?: unknown };

export interface Ask {
  id: string;
  run: string;
  kind: string;
  seasonId: string;
  episode: number;
  userId: string | null;
  keys: string[];
  answered: boolean;
  /** Why the last address that came back couldn't be used, or null. */
  refused: string | null;
  answer: { people: Record<string, unknown>[]; episode: Record<string, unknown>; story?: { headline: string | null; summary: string | null } | null; [more: string]: unknown } | null;
  /** Its question's page (/b/<code>). */
  briefCode: string;
  /** What whoever made it keeps with it (episode-ask.ts: the couch, the round and which part of it), or null. */
  about: unknown;
}

/** A number from 0 up to 1 from the server's own source: an ask's codes are never guessable from the last one's. */
export const serverRand = () => randomInt(0, 2 ** 30) / 2 ** 30;

const LIFETIME = "7 days";
const COLS = "id, run, kind, season_id, episode_number, user_id, keys, answered_at, refused, answer, brief_code, book->'ask' AS about";
type Row = { id: string; run: string; kind: string; season_id: string; episode_number: number; user_id: string | null; keys: string[]; answered_at: Date | null; refused: string | null; answer: Ask["answer"]; brief_code: string; about: unknown };
const askOf = (r: Row): Ask => ({ id: r.id, run: r.run, kind: r.kind, seasonId: r.season_id, episode: r.episode_number, userId: r.user_id, keys: r.keys, answered: !!r.answered_at, refused: r.refused, answer: r.answer, briefCode: r.brief_code, about: r.about ?? null });

/**
 * A new ask, handed to its person. Its row in ai_usage (ai-usage.ts) is a do-it-yourself ask: their own ChatGPT answers it, priced as
 * the same ask on the API would be, from `promptChars` (the question's size); its answer's size comes with the address (bringHome).
 */
export async function createAsk(o: { kind: string; seasonId: string; episode: number; userId: string; book: Book; keys: string[]; briefCode: string; promptChars: number; use?: AiUse }): Promise<Ask> {
  const { rows } = await pool.query<Row>(
    `INSERT INTO ai_asks (run, kind, season_id, episode_number, user_id, book, keys, brief_code, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now() + $9::interval) RETURNING ${COLS}`,
    [o.book.run, o.kind, o.seasonId, o.episode, o.userId, JSON.stringify(o.book), JSON.stringify(o.keys), o.briefCode, LIFETIME]
  );
  await recordAiUse({
    ...aiContext({ feature: o.kind, userId: o.userId, seasonId: o.seasonId, episode: o.episode, ref: `ask:${o.book.run}`, ...o.use }),
    way: "diy",
    provider: "chatgpt",
    promptChars: o.promptChars,
    searched: true,
    ok: null,
  });
  // Housekeeping rides along with a new ask rather than needing a cron.
  pool.query("DELETE FROM ai_asks WHERE expires_at < now()").catch(() => {});
  return askOf(rows[0]);
}

/**
 * A look our bot took (Check the results asks it twice: two looks that agree are what's trusted), kept like an answer
 * carried home so a later read of the check can count it: no book and no brief, its answer already in.
 */
export async function keepLook(o: { kind: string; seasonId: string; episode: number; userId: string; keys: string[]; answer: NonNullable<Ask["answer"]> }): Promise<string> {
  const ALPHABET = "BCDFGHJKMNPQRSTVWXZ23456789";
  const run = Array.from({ length: 10 }, () => ALPHABET[randomInt(0, ALPHABET.length)]).join("");
  await pool.query(
    `INSERT INTO ai_asks (run, kind, season_id, episode_number, user_id, book, keys, brief_code, expires_at, answered_at, answer)
     VALUES ($1, $2, $3, $4, $5, '{}'::jsonb, $6, '', now() + $7::interval, now(), $8)`,
    [run, o.kind, o.seasonId, o.episode, o.userId, JSON.stringify(o.keys), LIFETIME, JSON.stringify(o.answer)]
  );
  return run;
}

/** An answer that came home whole but can't be used after all: it's awaited again, and says why. */
export async function refuseAsk(id: string, refused: string): Promise<void> {
  await pool.query("UPDATE ai_asks SET answered_at = NULL, answer = NULL, refused = $2 WHERE id = $1", [id, refused]);
}

/** Something kept on an answered ask (what it was filed as, for its Undo). */
export async function noteOnAsk(id: string, note: Record<string, unknown>): Promise<void> {
  await pool.query("UPDATE ai_asks SET answer = COALESCE(answer, '{}'::jsonb) || $2::jsonb WHERE id = $1", [id, JSON.stringify(note)]);
}

/** Every ask of a kind on one episode still kept, oldest first (an episode's parts, whoever on the couch asked). */
export async function asksOn(kind: string, seasonId: string, episode: number): Promise<Ask[]> {
  const { rows } = await pool.query<Row>(`SELECT ${COLS} FROM ai_asks WHERE kind = $1 AND season_id = $2 AND episode_number = $3 AND expires_at > now() ORDER BY created_at`, [kind, seasonId, episode]);
  return rows.map(askOf);
}

/** An ask by its run, while it lasts; null when there's none (or it's gone). */
export async function askByRun(run: string): Promise<Ask | null> {
  if (!/^[A-Z0-9]{4,16}$/.test(run)) return null;
  const { rows } = await pool.query<Row>(`SELECT ${COLS} FROM ai_asks WHERE run = $1 AND expires_at > now()`, [run]);
  return rows[0] ? askOf(rows[0]) : null;
}

/**
 * The address ChatGPT's link opened, brought home: which ask it answers (its run), read with that ask's book, kept on the
 * ask. `in`: kept now. `already`: this ask had its answer (the first one stands: an address is read once). `refused`: it
 * can't be used (part of it missing, or its two halves disagree on who left): ask again. `not-found`: ChatGPT found nothing
 * about the episode. `expired`: no such ask, or it's gone.
 */
export async function bringHome(address: string): Promise<{ state: "in" | "already" | "refused" | "not-found" | "expired"; ask: Ask | null }> {
  const run = /[?&]r=([A-Z0-9]{4,16})-/.exec(address)?.[1];
  if (!run) return { state: "expired", ask: null };
  const { rows } = await pool.query<Row & { book: Book }>(`SELECT ${COLS}, book FROM ai_asks WHERE run = $1 AND expires_at > now()`, [run]);
  const row = rows[0];
  if (!row) return { state: "expired", ask: null };
  if (row.answered_at) return { state: "already", ask: askOf(row) };
  const read = (readAnswer as unknown as (book: Book, address: string) => { ok: boolean; found: boolean; refused: string | null; people: Record<string, unknown>[]; episode: Record<string, unknown>; repeats: unknown[]; story: { headline: string | null; summary: string | null } | null; clash?: string[] })(row.book, address);
  // Looking an episode up again, whoever it contradicts itself on is theirs to decide (episode-ask.ts): the rest is good.
  const clash = read.refused === "mixed-up" && (row.about as { again?: boolean } | null)?.again ? (read.clash ?? []) : [];
  if (!read.ok && !clash.length) {
    // The address as it came is kept beside the question: the only way to see afterwards why it couldn't be used.
    const refused = !read.found && !read.refused ? "not-found" : (read.refused ?? "part");
    await pool.query("UPDATE ai_asks SET refused = $2, book = book || jsonb_build_object('sent', $3::text) WHERE id = $1", [row.id, refused, address.slice(0, 8000)]);
    await finishAiUse(`ask:${row.run}`, { answerChars: address.length, ok: false, error: refused });
    return { state: refused === "not-found" ? "not-found" : refused === "not-ours" ? "expired" : "refused", ask: { ...askOf(row), refused } };
  }
  const answer = { people: read.people, episode: read.episode, repeats: read.repeats, story: read.story, ...(clash.length ? { clash } : {}), ...("why" in read ? { why: (read as { why?: unknown }).why } : {}) };
  // Once: a second address for the same ask changes nothing.
  const kept = await pool.query<Row>(`UPDATE ai_asks SET answer = $2, answered_at = now(), refused = NULL WHERE id = $1 AND answered_at IS NULL RETURNING ${COLS}`, [row.id, JSON.stringify(answer)]);
  if (kept.rows[0]) await finishAiUse(`ask:${row.run}`, { answerChars: address.length, ok: true });
  return kept.rows[0] ? { state: "in", ask: askOf(kept.rows[0]) } : { state: "already", ask: askOf(row) };
}
