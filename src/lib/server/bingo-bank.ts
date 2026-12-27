import * as Air from "@/lib/game/air-schedule.js";
import { MIN_MOMENTS, type Likelihood } from "@/lib/game/bingo";
import { bingoContext, buildBingoPrompt, MIN_BANK } from "@db/bingo-research.js";
import { blindThrough } from "./blind";
import { isUuid } from "./auth-helpers";
import { FLAGGED_OUT } from "./bingo";
import { HttpError, pool } from "./db";
import { seasonSchedules } from "./schedule";

// Bingo's bank as classic admin's episode page read it (docs/PLAN-bingo-bank.md step 1), before it retired (docs/PLAN-desk-parity.md
// step 8; the desk's Bingo bank, its paste and Hide it, are desk-bingo.ts's):
//   adminBingoBank   the episode's bank and the season's own, which one its cards deal from, and the prompt for the one asked
//                    (the desk's Research asks for that prompt: desk-research.ts runQuestion)
//   contextFor       the prompt's context for a bank (desk-bingo.ts's question and paste use it too)
// The prompt is db/bingo-research.js's; dealing is bingo.ts's (bankFor).

export interface AdminBankSquare {
  id: string;
  label: string;
  likelihood: Likelihood;
  status: "live" | "dropped";
  note: string | null;
  /** How many have flagged it as unfair (step 4), whether that's taken it out of new cards, and whether you flagged it. */
  flags: number;
  hidden: boolean;
  mine: boolean;
}

export interface AdminBingoBank {
  episode: number;
  scope: "episode" | "season";
  /** What this episode's cards are dealt from: its own bank, the season's, or nothing (no card). */
  using: "episode" | "season" | null;
  banks: { episode: AdminBankSquare[]; season: AdminBankSquare[] };
  /** The prompt for `scope`'s bank. */
  prompt: string;
  /** When the episode airs (UTC ISO), null when nothing says. */
  airAt: string | null;
  /** The fewest live squares a bank is kept with. */
  min: number;
}

type Scope = "episode" | "season";

export function parseIn(seasonId: string, episode: unknown, scope: unknown): { n: number; scope: Scope } {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const n = Number(episode);
  if (!Number.isInteger(n) || n < 1 || n > 1000) throw new HttpError(400, "episode must be a positive whole number");
  if (scope !== "episode" && scope !== "season") throw new HttpError(400, "scope must be episode or season");
  return { n, scope };
}

/** The prompt's context for a bank: the episode's (with its air time, title and note from the schedule), or the season's own. */
export async function contextFor(seasonId: string, n: number, scope: Scope, now: Date) {
  const schedule = (await seasonSchedules([seasonId], now)).get(seasonId);
  if (!schedule) throw new HttpError(404, "Season not found");
  const ep = schedule.episodes.find((e) => e.number === n) ?? null;
  const airAt = ep?.airAt ?? null;
  const ctx = await bingoContext(
    pool,
    seasonId,
    scope === "episode" ? n : null,
    scope === "episode" ? { airAt: airAt ? Air.formatInTz(new Date(airAt), schedule.airTz) : null, title: ep?.title ?? null, note: ep?.note ?? null } : { blind: blindThrough }
  );
  return { ctx, airAt };
}

async function banksOf(seasonId: string, n: number, adminId: string | null): Promise<AdminBingoBank["banks"]> {
  const { rows } = await pool.query(
    `SELECT s.id, s.episode, s.label, s.likelihood, s.status, s.note,
            (SELECT count(*)::int FROM bingo_square_flags f WHERE f.square_id = s.id) AS flags, ${FLAGGED_OUT("s.id")} AS hidden,
            EXISTS (SELECT 1 FROM bingo_square_flags f WHERE f.square_id = s.id AND f.user_id = $3) AS mine
       FROM bingo_squares s
      WHERE s.season_id = $1 AND (s.episode = $2 OR s.episode IS NULL)
      ORDER BY s.status DESC, array_position(ARRAY['likely', 'maybe', 'longshot'], s.likelihood), s.created_at, s.id`,
    [seasonId, n, adminId]
  );
  const of = (episode: number | null) =>
    rows
      .filter((r) => (r.episode ?? null) === episode)
      .map((r) => ({ id: r.id, label: r.label, likelihood: r.likelihood, status: r.status, note: r.note ?? null, flags: r.flags, hidden: !!r.hidden, mine: !!r.mine }));
  return { episode: of(n), season: of(null) };
}

/** Which bank an episode's cards deal from, as bingo.ts bankFor decides (a bank big enough for a card, less what's flagged out). */
function usingOf(banks: AdminBingoBank["banks"]): AdminBingoBank["using"] {
  const live = (l: AdminBankSquare[]) => l.filter((s) => s.status === "live" && !s.hidden).length >= MIN_MOMENTS;
  return live(banks.episode) ? "episode" : live(banks.season) ? "season" : null;
}

/** An episode's bank and the season's, and the prompt for `scope`'s. */
export async function adminBingoBank(seasonId: string, episode: unknown, scopeIn: unknown, now = new Date(), adminId: string | null = null): Promise<AdminBingoBank> {
  const { n, scope } = parseIn(seasonId, episode, scopeIn);
  const [{ ctx, airAt }, banks] = await Promise.all([contextFor(seasonId, n, scope, now), banksOf(seasonId, n, adminId)]);
  return { episode: n, scope, using: usingOf(banks), banks, prompt: buildBingoPrompt(ctx), airAt, min: MIN_BANK };
}
