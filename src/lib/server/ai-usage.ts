import { AsyncLocalStorage } from "node:async_hooks";
import { estimate, PASS, PASS_PRICES, PRICES, PRICES_AS_OF } from "@/lib/ai-prices";
import { pool } from "./pool";

// One record of every AI ask (db/migrations/0490_ai_usage.sql; docs/AI-USAGE.md). The gateways call it, never a route: askBot (our
// bot), a do-it-yourself ask's making and its answer coming home (ai-asks.ts, the briefs route), and a research run that had nothing
// left to ask (db/bot-research.js, through its ask's `use`). Each row says what was asked for (feature), how (way, provider), who set it
// off (trigger), about what (the person, couch, game, season, episode), how big (characters; tokens where a provider says), how long,
// whether it worked, and what it would cost on a paid API (ai-prices.ts). Never a prompt's or an answer's text.
//
// Recording never fails an ask: every write here catches its own failure and only logs it.

export type AiWay = "bot" | "diy" | "api" | "local" | "none";
export type AiTrigger = "schedule" | "person" | "admin" | "check";

/** How the episode's questions were answered: how many there were, how many went to the AI, and how many another voice already
 *  answered (`reusedBy`: { stored: an earlier run or another couch's answer, sources: a show's own sources }). */
export interface Ladder {
  questions: number;
  asked: number;
  reused: number;
  reusedBy?: Record<string, number>;
}

/** What an ask is for and about, as its caller knows it. Anything left out comes from the request it's in (aiRequest). */
export interface AiUse {
  feature?: string;
  trigger?: AiTrigger;
  userId?: string | null;
  couchId?: string | null;
  leagueId?: string | null;
  seasonId?: string | null;
  episode?: number | null;
  /** What it belongs to: 'run:<bot_research_runs id>', 'ask:<ai_asks run>'. */
  ref?: string | null;
  ladder?: Ladder | null;
}

export interface AiUseRow extends AiUse {
  feature: string;
  trigger: AiTrigger;
  way: AiWay;
  provider?: string | null;
  model?: string | null;
  promptChars?: number | null;
  answerChars?: number | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  searches?: number | null;
  /** Whether it was allowed to search the web (an assumed count is priced when the provider gives none). */
  searched?: boolean;
  seconds?: number | null;
  /** null: not known yet (a do-it-yourself ask still out with its person). */
  ok: boolean | null;
  error?: string | null;
}

// ---------- the request an ask is made in ----------

/** Who and where, for asks inside one API request: apiRoute opens it, requireSession says who. */
interface AiRequest {
  route: string;
  userId?: string;
  admin?: boolean;
}
const requestStore = new AsyncLocalStorage<AiRequest>();

/** Runs `fn` with its request's AI context (apiRoute), or in the request's own when one's open already. */
export function inAiRequest<T>(route: string, fn: () => Promise<T>): Promise<T> {
  return requestStore.getStore() ? fn() : requestStore.run({ route }, fn);
}

/** Who this request is (requireSession): every ask in it is theirs unless its caller says otherwise. */
export function aiRequestUser(userId: string, admin: boolean): void {
  const r = requestStore.getStore();
  if (r && !r.userId) Object.assign(r, { userId, admin });
}

/** Who's asking, where it's in somebody's request. (An answer's `after` is still in it.) */
export const aiRequestNow = (): { userId?: string; admin?: boolean } | undefined => requestStore.getStore();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A route as a feature's name: its ids and numbers left out ("/api/leagues/:id/words"). */
export function routeFeature(route: string): string {
  return route
    .split("/")
    .map((s) => (UUID.test(s) || /^\d+$/.test(s) ? ":id" : s))
    .join("/")
    .slice(0, 60);
}

/** The id after `/<word>/` in a route, when it's one (a game's, a season's). */
const idAfter = (route: string, word: string) => {
  const parts = route.split("/");
  const i = parts.indexOf(word);
  return i >= 0 && UUID.test(parts[i + 1] ?? "") ? parts[i + 1] : null;
};

/**
 * An ask's context, whole: what its caller said, then what its request says (who, the game in its route), then the defaults. Who set
 * it off: a check's stand-in bot is a check's; the desk's routes, asked by a site admin, the desk's; the bot's clock, the schedule's;
 * any other request, the person's; outside a request (a script run by hand), the desk's.
 */
export function aiContext(use: AiUse = {}, o: { kind?: string; standIn?: boolean } = {}): AiUse & { feature: string; trigger: AiTrigger } {
  const r = requestStore.getStore();
  const route = r?.route ?? "";
  const trigger: AiTrigger =
    use.trigger ??
    (o.standIn
      ? "check"
      : !r
        ? "admin"
        : route.startsWith("/api/cron")
          ? "schedule"
          : r.admin && (route.startsWith("/api/desk") || route.startsWith("/api/admin"))
            ? "admin"
            : "person");
  return {
    ...use,
    feature: (use.feature ?? o.kind ?? (route ? routeFeature(route) : "ask")).slice(0, 60),
    trigger: o.standIn ? "check" : trigger,
    userId: use.userId !== undefined ? use.userId : (r?.userId ?? null),
    leagueId: use.leagueId !== undefined ? use.leagueId : idAfter(route, "leagues"),
    seasonId: use.seasonId !== undefined ? use.seasonId : (idAfter(route, "seasons") ?? idAfter(route, "night")),
  };
}

// ---------- the row ----------

const int = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? null : Math.round(v));
const uuidOr = (v: string | null | undefined) => (v && UUID.test(v) ? v : null);

/** The values a row is written with (pure: tests/ai-usage.test.js), its price worked out. */
export function rowValues(row: AiUseRow): unknown[] {
  const asked = row.way !== "none" && (row.promptChars ?? 0) > 0;
  const sizes = { provider: row.provider, promptChars: asked ? row.promptChars : 0, answerChars: row.answerChars, tokensIn: row.tokensIn, tokensOut: row.tokensOut, searches: row.searches, searched: row.searched };
  const e = estimate(sizes);
  // The same ask on a paid automation's cheap model (a local AI's ask costs nothing either way).
  const pass = row.provider && PRICES[row.provider] ? estimate({ ...sizes, price: PASS_PRICES[PASS] }) : { usd: 0 };
  const l = row.ladder;
  return [
    row.feature.slice(0, 60),
    row.way,
    row.provider ? row.provider.slice(0, 40) : null,
    (row.model ?? (row.provider ? PRICES[row.provider]?.model : null) ?? null)?.slice(0, 80) ?? null,
    row.trigger,
    row.userId ?? null,
    uuidOr(row.couchId),
    uuidOr(row.leagueId),
    uuidOr(row.seasonId),
    int(row.episode),
    row.ref ? row.ref.slice(0, 80) : null,
    int(row.promptChars),
    int(row.answerChars),
    asked || row.tokensIn != null ? e.tokensIn : null,
    asked || row.tokensOut != null ? e.tokensOut : null,
    asked ? e.basis : null,
    asked && (row.searches != null || row.searched) ? e.searches : null,
    row.seconds == null ? null : Math.round(row.seconds * 10) / 10,
    row.ok,
    row.error ? row.error.replace(/\s+/g, " ").slice(0, 200) : null,
    e.usd,
    PRICES_AS_OF,
    l ? int(l.questions) : null,
    l ? int(l.asked) : null,
    l ? int(l.reused) : null,
    l?.reusedBy ? JSON.stringify(l.reusedBy) : null,
    pass.usd,
  ];
}

type Query = (sql: string, values: unknown[]) => Promise<{ rows: { id: string }[] }>;
const poolQuery: Query = (sql, values) => pool.query(sql, values);

// A game's couch, and its season when the caller didn't say (a game names its show and season in its settings).
const INSERT = `INSERT INTO ai_usage (feature, way, provider, model, trigger, user_id, couch_id, league_id, season_id, episode_number, ref,
    prompt_chars, answer_chars, tokens_in, tokens_out, tokens_basis, web_searches, seconds, ok, error, est_usd, price_table,
    questions, asked, reused, reused_by, est_pass_usd)
  SELECT $1, $2, $3, $4, $5, (SELECT id FROM "user" WHERE id = $6), COALESCE($7::uuid, (SELECT couch_id FROM leagues WHERE id = $8::uuid)),
         (SELECT id FROM leagues WHERE id = $8::uuid),
         COALESCE($9::uuid, (SELECT ss.id FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId'
                               JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.id = $8::uuid)),
         $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26::jsonb, $27
  RETURNING id`;

/** Writes one ask's row; its id, or null when it couldn't be written (said in the log, never thrown). */
export async function recordAiUse(row: AiUseRow, query: Query = poolQuery): Promise<string | null> {
  try {
    const { rows } = await query(INSERT, rowValues(row));
    return rows[0]?.id ?? null;
  } catch (e) {
    console.error("[ai-usage] couldn't record an ask:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * A do-it-yourself ask's answer, come home (or refused): its row (by `ref`) gets the answer's size, whether it could be used, and how
 * long it was out. Never thrown.
 */
export async function finishAiUse(ref: string, o: { answerChars: number; ok: boolean; error?: string | null }, query: Query = poolQuery): Promise<void> {
  try {
    await query(
      `UPDATE ai_usage SET answer_chars = $2::int, ok = $3, error = $4, seconds = round(extract(epoch FROM now() - at)::numeric, 1),
              tokens_out = ceil($2::int / 4.0)::int
        WHERE id = (SELECT id FROM ai_usage WHERE ref = $1 ORDER BY at DESC LIMIT 1) RETURNING id`,
      [ref.slice(0, 80), Math.round(o.answerChars), o.ok, o.error ? o.error.slice(0, 200) : null]
    );
  } catch (e) {
    console.error("[ai-usage] couldn't record an answer coming home:", e instanceof Error ? e.message : e);
  }
}
