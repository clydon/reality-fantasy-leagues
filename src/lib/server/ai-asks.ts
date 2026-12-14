import { randomInt } from "crypto";
import { readAnswer } from "@/lib/game/formats/answer-codes.js";
import { pool } from "./db";

// An ask someone carries to ChatGPT themselves (db/migrations/0476_ai_asks.sql; docs/PLAN-diy.md round 1, steps 1 and 2):
// the question's codes are kept here with who asked and about what, and the address ChatGPT's link opens brings the answer
// home (src/app/r/route.ts), read from the address alone, once.

/** A book of codes (formats/answer-codes.js makeBook). */
export type Book = { run: string; people: { code: string; name: string }[]; questions: { key: string }[]; anchors: unknown[]; skipped: string[] };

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
  answer: { people: Record<string, unknown>[]; episode: Record<string, unknown> } | null;
}

/** A number from 0 up to 1 from the server's own source: an ask's codes are never guessable from the last one's. */
export const serverRand = () => randomInt(0, 2 ** 30) / 2 ** 30;

const LIFETIME = "7 days";
const COLS = "id, run, kind, season_id, episode_number, user_id, keys, answered_at, refused, answer";
type Row = { id: string; run: string; kind: string; season_id: string; episode_number: number; user_id: string | null; keys: string[]; answered_at: Date | null; refused: string | null; answer: Ask["answer"] };
const askOf = (r: Row): Ask => ({ id: r.id, run: r.run, kind: r.kind, seasonId: r.season_id, episode: r.episode_number, userId: r.user_id, keys: r.keys, answered: !!r.answered_at, refused: r.refused, answer: r.answer });

export async function createAsk(o: { kind: string; seasonId: string; episode: number; userId: string; book: Book; keys: string[]; briefCode: string }): Promise<Ask> {
  const { rows } = await pool.query<Row>(
    `INSERT INTO ai_asks (run, kind, season_id, episode_number, user_id, book, keys, brief_code, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now() + $9::interval) RETURNING ${COLS}`,
    [o.book.run, o.kind, o.seasonId, o.episode, o.userId, JSON.stringify(o.book), JSON.stringify(o.keys), o.briefCode, LIFETIME]
  );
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
  const read = (readAnswer as unknown as (book: Book, address: string) => { ok: boolean; found: boolean; refused: string | null; people: Record<string, unknown>[]; episode: Record<string, unknown>; repeats: unknown[] })(row.book, address);
  if (!read.ok) {
    const refused = !read.found && !read.refused ? "not-found" : (read.refused ?? "part");
    await pool.query("UPDATE ai_asks SET refused = $2 WHERE id = $1", [row.id, refused]);
    return { state: refused === "not-found" ? "not-found" : refused === "not-ours" ? "expired" : "refused", ask: { ...askOf(row), refused } };
  }
  const answer = { people: read.people, episode: read.episode, repeats: read.repeats };
  // Once: a second address for the same ask changes nothing.
  const kept = await pool.query<Row>(`UPDATE ai_asks SET answer = $2, answered_at = now(), refused = NULL WHERE id = $1 AND answered_at IS NULL RETURNING ${COLS}`, [row.id, JSON.stringify(answer)]);
  return kept.rows[0] ? { state: "in", ask: askOf(kept.rows[0]) } : { state: "already", ask: askOf(row) };
}
