import * as Words from "@/lib/game/game-words/index.js";
import { suggestionsFor } from "@/lib/game/suggested-moments.js";
import { askBot, askBotStatus } from "./ask-bot";
import { isUuid, type SessionUser } from "./auth-helpers";
import { HttpError, pool } from "./db";
import { packFor } from "./game-words";
import { bookKind } from "@/lib/game/listing";

// A season's suggested moments (docs/PLAN-create-a-game.md decision 28, the plan's E5; BACKLOG 432; db/migrations/0473). The
// desk's Setup rates a list of moments by the show's kind (suggested-moments.js: someone cries, a blindside...) in one ask to our bot
// (Words.momentsPrompt, the feasibility ask that rates a typed moment: G1), as the season's page reads to someone who's seen nothing,
// and keeps each one research answers reliably about someone in the cast, with the question research will be asked. Start a game
// offers them (start-spec.ts wizardOptions: `suggested`), and a tap adds one at once (added-moments.ts addSuggested). A moment the
// season already counts isn't asked. A show's only: a sport's oddities are the couch's to settle (own-moments.tsx's list).
//
//   makeSuggestions(user, seasonId, { bot })   the desk's Setup: rate and keep (replacing the last) -> { kept, asked, dropped }
//   suggestedMoments(seasonId)                 the season's, for Start a game: [{ label, question, why }]
//   suggestedRow(seasonId)                     how they stand, for the desk's Setup row

/** The rating ask's budget: one ask for the list, a few minutes at most on the slow bot. */
const BUDGET_MS = 240_000;

export interface SuggestedMoment {
  label: string;
  /** What research is asked after each episode ("This episode, who cried?"). */
  question: string;
  why: string;
}

/** The season's suggested moments (none: an empty list). */
export async function suggestedMoments(seasonId: string): Promise<SuggestedMoment[]> {
  if (!isUuid(seasonId)) return [];
  const { rows } = await pool.query("SELECT moments FROM season_moment_suggestions WHERE season_id = $1", [seasonId]);
  return Array.isArray(rows[0]?.moments) ? (rows[0].moments as SuggestedMoment[]) : [];
}

/** How they stand, for the desk's Setup: how many, when, the last failure. */
export async function suggestedRow(seasonId: string): Promise<{ count: number; at: string | null; error: string | null }> {
  const { rows } = await pool.query("SELECT moments, made_at, error FROM season_moment_suggestions WHERE season_id = $1", [seasonId]);
  const r = rows[0];
  return { count: Array.isArray(r?.moments) ? r.moments.length : 0, at: r?.made_at ? new Date(r.made_at).toISOString() : null, error: r?.error ?? null };
}

async function fail(seasonId: string, user: SessionUser, why: string) {
  await pool.query(
    `INSERT INTO season_moment_suggestions (season_id, made_by, error) VALUES ($1, $2, $3) ON CONFLICT (season_id) DO UPDATE SET error = EXCLUDED.error`,
    [seasonId, user.id, why.slice(0, 500)]
  );
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The desk's Setup: the show's kind's list rated in one ask, the reliable ones about someone kept as the season's suggestions. */
export async function makeSuggestions(user: SessionUser, seasonId: string, o: { bot?: string } = {}): Promise<{ kept: SuggestedMoment[]; asked: string[]; dropped: { label: string; why: string }[] }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { pack, kind } = await packFor(user, seasonId, null);
  if (kind === "sport") throw new HttpError(400, "Suggested moments are a show's: a sport's oddities are its couch's to settle");
  const { rows } = await pool.query("SELECT s.kind FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  // The moments the season counts already (its own and added ones) aren't asked again.
  const have = new Set((pack.moments ?? []).map((m: { label?: string; id?: string }) => norm(String(m.label ?? m.id ?? ""))));
  const asked = suggestionsFor(bookKind(String(rows[0]?.kind ?? "competition"))).filter((l) => !have.has(norm(l)));
  if (!asked.length) return { kept: [], asked, dropped: [] };
  if (!(await askBotStatus({ bot: o.bot })).available) throw new HttpError(503, "Our bot isn't answering right now. Try again in a while.");
  let answer: string;
  try {
    answer = (await askBot(Words.momentsPrompt({ pack, moments: asked }), { bot: o.bot, budgetMs: BUDGET_MS, search: false, use: { feature: "suggested-moments", seasonId } })).answer;
  } catch (e) {
    await fail(seasonId, user, e instanceof Error ? e.message : "The bot didn't answer");
    throw e;
  }
  const ratings = Words.readMoments(answer, asked.length);
  const kept: SuggestedMoment[] = [];
  const dropped: { label: string; why: string }[] = [];
  ratings.forEach((r, i) => {
    const label = asked[i];
    if (r.reliable !== "high") dropped.push({ label, why: `rated ${r.reliable}: ${r.why || "no reason given"}` });
    else if (r.about !== "person") dropped.push({ label, why: "about the episode, not someone: a moment about the game is your own question" });
    else if (!r.question.trim()) dropped.push({ label, why: "no question for research" });
    else kept.push({ label, question: r.question.trim().slice(0, 300), why: (r.why || "").slice(0, 300) });
  });
  await pool.query(
    `INSERT INTO season_moment_suggestions (season_id, moments, made_by, made_at, error) VALUES ($1, $2, $3, now(), NULL)
     ON CONFLICT (season_id) DO UPDATE SET moments = EXCLUDED.moments, made_by = EXCLUDED.made_by, made_at = now(), error = NULL`,
    [seasonId, JSON.stringify(kept), user.id]
  );
  return { kept, asked, dropped };
}
