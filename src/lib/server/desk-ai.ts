import { seasonTail } from "@/lib/game/season-name.js";
import { PASS, PRICES_AS_OF } from "@/lib/ai-prices";
import { pool } from "./db";

// The desk's AI page (Find › AI use; docs/AI-USAGE.md): what our AI asks cost, read from ai_usage (0490). Every dollar is an estimate:
// what the same asks would cost on a paid API at the dated prices (ai-prices.ts), since today our bot runs on flat subscriptions. A
// do-it-yourself ask costs us nothing (the person's own AI answers it): it's counted apart, as what people's own AI saved.
//
// The figures: this week and this season (since the earliest start of the seasons airing now); each show-season's cost so far, an
// episode and projected to its last episode; what for, who set it off, which couch; the share of questions answered without the AI
// (the ladder); failures.

export type AiPeriod = "week" | "season";

export interface AiTotals {
  /** Our cost (bot and paid API asks), estimated at the answering AI's API; and at a paid pass's cheap model (ai-prices.ts PASS). */
  usd: number;
  passUsd: number;
  asks: number;
  failed: number;
  /** Asks people carried to their own AI, and what they'd have cost us. */
  diyAsks: number;
  diyUsd: number;
}

export interface AiSeasonCost {
  id: string;
  name: string;
  /** Couches with a game on it: what a price per couch would be paid by, while the cost is shared. */
  couches: number;
  usd: number;
  passUsd: number;
  asks: number;
  /** Of it, the asks about the whole season (a cast, a rulebook), not one episode. */
  seasonWideUsd: number;
  /** Episodes asked about, the latest of them, and how many the season has (null: not known). */
  episodes: number;
  latest: number | null;
  total: number | null;
  /** Its average an episode asked about, and so-far plus that for each episode still to come (null without a length). */
  perEpisode: number | null;
  projected: number | null;
  /** The same at a paid pass's prices. */
  projectedPass: number | null;
}

export interface AiSlice {
  key: string;
  name: string | null;
  usd: number;
  asks: number;
}

export interface AiUsage {
  pricesAsOf: string;
  /** The cheap model a paid automation's second estimate is priced at. */
  pass: string;
  since: { week: string; season: string };
  period: AiPeriod;
  week: AiTotals;
  season: AiTotals;
  seasons: AiSeasonCost[];
  /** The ladder in the period: the questions research had, how many went to the AI, how many another voice answered already. */
  ladder: { questions: number; asked: number; reused: number; bySource: Record<string, number> };
  byFeature: AiSlice[];
  byTrigger: AiSlice[];
  byCouch: AiSlice[];
  failures: { at: string; feature: string; trigger: string; error: string | null }[];
  /** Whether anything has been recorded at all. */
  any: boolean;
}

const num = (v: unknown) => (v == null ? 0 : Number(v));
const round = (v: number) => Math.round(v * 1e4) / 1e4;
// Our cost: what our bot and the paid APIs answered. A person's own AI (diy) is theirs.
const OURS = "way IN ('bot', 'api')";

export async function deskAiUsage(o: { period?: unknown } = {}, now = new Date()): Promise<AiUsage> {
  const period: AiPeriod = o.period === "season" ? "season" : "week";
  const week = new Date(now.getTime() - 7 * 864e5);
  // This season: since the earliest first episode of the seasons airing now (none: the last 90 days).
  const { rows: start } = await pool.query(
    `SELECT min(e.air_at) AS at FROM show_seasons ss JOIN season_episodes e ON e.season_id = ss.id AND e.number = 1
      WHERE ss.status = 'airing' AND e.air_at <= $1`,
    [now]
  );
  const season = start[0]?.at ? new Date(start[0].at) : new Date(now.getTime() - 90 * 864e5);
  const since = period === "week" ? week : season;

  const totals = async (from: Date): Promise<AiTotals> => {
    const { rows } = await pool.query(
      `SELECT coalesce(sum(est_usd) FILTER (WHERE ${OURS}), 0) AS usd, coalesce(sum(est_pass_usd) FILTER (WHERE ${OURS}), 0) AS pass, count(*) FILTER (WHERE ${OURS}) AS asks,
              count(*) FILTER (WHERE ok = false AND way <> 'diy') AS failed,
              count(*) FILTER (WHERE way = 'diy') AS diy, coalesce(sum(est_usd) FILTER (WHERE way = 'diy'), 0) AS diy_usd
         FROM ai_usage WHERE at >= $1`,
      [from]
    );
    const r = rows[0];
    return { usd: round(num(r.usd)), passUsd: round(num(r.pass)), asks: num(r.asks), failed: num(r.failed), diyAsks: num(r.diy), diyUsd: round(num(r.diy_usd)) };
  };
  const slice = async (col: string, nameSql: string, join = ""): Promise<AiSlice[]> => {
    const { rows } = await pool.query(
      `SELECT ${col} AS key, ${nameSql} AS name, coalesce(sum(u.est_usd), 0) AS usd, count(*) AS asks
         FROM ai_usage u ${join}
        WHERE u.at >= $1 AND u.${OURS} AND ${col} IS NOT NULL
        GROUP BY 1 ORDER BY 3 DESC, 4 DESC LIMIT 12`,
      [since]
    );
    return rows.map((r) => ({ key: String(r.key), name: r.name ?? null, usd: round(num(r.usd)), asks: num(r.asks) }));
  };

  const [weekTotals, seasonTotals, seasonRows, ladderRows, byFeature, byTrigger, byCouch, fails, any] = await Promise.all([
    totals(week),
    totals(season),
    // Every season asked about this season, with all its cost so far (a season's projection needs its whole run).
    pool.query(
      `SELECT ss.id, s.name AS show, ss.season_number, ss.called,
              (SELECT count(DISTINCT l.couch_id) FROM leagues l WHERE l.deleted_at IS NULL AND l.settings->>'showId' = s.slug
                  AND l.settings->>'wikiSeason' = ss.season_number::text) AS couches,
              coalesce(ss.episode_count, (SELECT max(number) FROM season_episodes e WHERE e.season_id = ss.id)) AS total,
              coalesce(sum(u.est_usd), 0) AS usd, coalesce(sum(u.est_pass_usd), 0) AS pass, count(*) AS asks,
              coalesce(sum(u.est_usd) FILTER (WHERE u.episode_number IS NULL OR u.episode_number < 1), 0) AS wide,
              coalesce(sum(u.est_pass_usd) FILTER (WHERE u.episode_number IS NULL OR u.episode_number < 1), 0) AS pass_wide,
              count(DISTINCT u.episode_number) FILTER (WHERE u.episode_number >= 1) AS episodes, max(u.episode_number) AS latest
         FROM ai_usage u JOIN show_seasons ss ON ss.id = u.season_id JOIN shows s ON s.id = ss.show_id
        WHERE u.${OURS} AND u.season_id IN (SELECT season_id FROM ai_usage WHERE at >= $1 AND season_id IS NOT NULL)
        GROUP BY ss.id, s.name, s.slug, ss.season_number, ss.called
        ORDER BY usd DESC LIMIT 30`,
      [season]
    ),
    pool.query(
      `SELECT coalesce(sum(questions), 0) AS questions, coalesce(sum(asked), 0) AS asked, coalesce(sum(reused), 0) AS reused,
              coalesce(sum((reused_by->>'stored')::int), 0) AS stored, coalesce(sum((reused_by->>'sources')::int), 0) AS sources
         FROM ai_usage WHERE at >= $1 AND questions IS NOT NULL`,
      [since]
    ),
    slice("u.feature", "NULL"),
    slice("u.trigger", "NULL"),
    slice("u.couch_id", "max(c.name)", "LEFT JOIN couches c ON c.id = u.couch_id"),
    pool.query(
      `SELECT at, feature, trigger, error FROM ai_usage WHERE at >= $1 AND ok = false AND way <> 'diy' ORDER BY at DESC LIMIT 8`,
      [since]
    ),
    pool.query("SELECT EXISTS (SELECT 1 FROM ai_usage) AS any"),
  ]);

  const seasons: AiSeasonCost[] = seasonRows.rows.map((r) => {
    const usd = num(r.usd);
    const wide = num(r.wide);
    const episodes = num(r.episodes);
    const total = r.total == null ? null : num(r.total);
    const latest = r.latest == null ? null : num(r.latest);
    const left = total != null ? Math.max(0, total - (latest ?? 0)) : null;
    const perEpisode = episodes ? (usd - wide) / episodes : null;
    const projected = perEpisode != null && left != null ? usd + perEpisode * left : null;
    const pass = num(r.pass);
    const projectedPass = episodes && left != null ? pass + ((pass - num(r.pass_wide)) / episodes) * left : null;
    return {
      id: r.id,
      name: `${r.show}${seasonTail({ seasonNumber: r.season_number, seasonCalled: r.called })}`,
      couches: num(r.couches),
      usd: round(usd),
      passUsd: round(pass),
      asks: num(r.asks),
      seasonWideUsd: round(wide),
      episodes,
      latest,
      total,
      perEpisode: perEpisode == null ? null : round(perEpisode),
      projected: projected == null ? null : round(projected),
      projectedPass: projectedPass == null ? null : round(projectedPass),
    };
  });
  const l = ladderRows.rows[0];
  return {
    pricesAsOf: PRICES_AS_OF,
    pass: PASS,
    since: { week: week.toISOString(), season: season.toISOString() },
    period,
    week: weekTotals,
    season: seasonTotals,
    seasons,
    ladder: { questions: num(l.questions), asked: num(l.asked), reused: num(l.reused), bySource: { stored: num(l.stored), sources: num(l.sources) } },
    byFeature,
    byTrigger,
    byCouch,
    failures: fails.rows.map((r) => ({ at: new Date(r.at).toISOString(), feature: r.feature, trigger: r.trigger, error: r.error })),
    any: !!any.rows[0]?.any,
  };
}
