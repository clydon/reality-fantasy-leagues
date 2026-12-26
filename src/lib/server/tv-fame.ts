import { aboutShow, type AboutShow, type ListingRow, type ScheduleShow } from "@/lib/game/tv-listings";
import type { Fame } from "@/lib/game/tv-picks";
import { pool } from "./db";
import { lookupShow } from "./listings";
import { askTmdb, tmdbOn } from "./show-art";

// How well known the week's TV is, and what's trending, for what the guide on Home puts first (src/lib/game/tv-picks.ts; tv_fame, migration 0533). Part of the daily listings job
// (tv-listings.ts): each of the week's shows as TMDB has it, about a hundred small asks a day, a few at a time; and this week's most watched, whether or not they've something new on, so a
// streaming show everybody's in the middle of is there on a night with little else. With no TMDB (no key, or it isn't answering) what's kept stands, and with nothing kept the guide goes by the
// listings alone. Names, numbers and dates only: nothing of what happens in anything.

/** How many asks go out at once. */
const AT_ONCE = 5;
/** Pages of twenty. */
const TREND_PAGES = 5;
/** One TMDB hadn't got is looked for again after this long. */
const AGAIN_DAYS = 30;
/** How many of the trending ones have their listing looked up, and how many new ones a run (TVmaze's limit). */
const TREND_KEPT = 30;
const TREND_NEW = 12;
/** Out within this long: people are in the middle of it. */
export const FRESH_DAYS = 10;
/** A show nobody's listed for this long is let go. */
const FORGET_DAYS = 90;

interface TmdbShow {
  id: number;
  name?: string;
  popularity?: number;
  vote_count?: number;
  genre_ids?: number[];
  genres?: { id: number }[];
  original_language?: string;
  first_air_date?: string | null;
  last_air_date?: string | null;
  external_ids?: { imdb_id?: string | null; tvdb_id?: number | null };
}
const plain = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
const yearOf = (d: string | null | undefined) => Number((d ?? "").slice(0, 4)) || 0;
const fameOf = (x: TmdbShow): Omit<Fame, "trend"> => ({ popularity: Number(x.popularity) || 0, votes: Number(x.vote_count) || 0, genres: (x.genre_ids ?? (x.genres ?? []).map((g) => g.id)).filter(Number.isInteger) });

/** The show on TMDB: by its ids elsewhere, else by its whole name, the one that began nearest when it did. Null: it isn't there; undefined: TMDB didn't
 *  answer, which says nothing about the show, so it's asked again tomorrow. */
async function find(s: ScheduleShow): Promise<TmdbShow | null | undefined> {
  for (const [id, source] of [[s.imdb, "imdb_id"], [s.tvdb, "tvdb_id"]] as const) {
    if (!id) continue;
    const got = await askTmdb<{ tv_results?: TmdbShow[] }>(`/find/${encodeURIComponent(String(id))}?external_source=${source}`);
    if (!got) return undefined;
    if (got.tv_results?.[0]) return got.tv_results[0];
  }
  const found = await askTmdb<{ results?: TmdbShow[] }>(`/search/tv?query=${encodeURIComponent(s.name)}`);
  if (!found) return undefined;
  const same = (found.results ?? []).filter((x) => plain(x.name ?? "") === plain(s.name));
  return same.sort((a, b) => Math.abs(yearOf(a.first_air_date) - (s.year ?? 0)) - Math.abs(yearOf(b.first_air_date) - (s.year ?? 0)))[0] ?? null;
}
/** Each of them, a few at a time. */
async function inTurn<T>(xs: T[], one: (x: T) => Promise<void>): Promise<void> {
  const left = [...xs];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let x = left.shift(); x !== undefined; x = left.shift()) await one(x); }));
}

async function keep(id: number, x: TmdbShow | null, trend: number | null, about: AboutShow | null): Promise<void> {
  const f = x ? fameOf(x) : { popularity: 0, votes: 0, genres: [] };
  await pool.query(
    `INSERT INTO tv_fame (tvmaze_id, tmdb_id, popularity, votes, genres, trend, about, aired, looked_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
     ON CONFLICT (tvmaze_id) DO UPDATE SET tmdb_id = EXCLUDED.tmdb_id, popularity = EXCLUDED.popularity, votes = EXCLUDED.votes, genres = EXCLUDED.genres, trend = EXCLUDED.trend,
       about = COALESCE(EXCLUDED.about, tv_fame.about), aired = COALESCE(EXCLUDED.aired, tv_fame.aired), looked_at = now()`,
    [id, x?.id ?? null, f.popularity, f.votes, f.genres, trend, about && JSON.stringify(about), /^\d{4}-\d{2}-\d{2}$/.test(x?.last_air_date ?? "") ? x!.last_air_date : null]
  );
}

/** The week's shows (`rows`, and `shows`: their ids elsewhere) and what's trending, as TMDB has them today. -> how many it knew, and how many are trending with something out lately; null: it isn't answering. */
export async function weighWeek(rows: ListingRow[], shows: ScheduleShow[], base: string, now: Date, pace: () => Promise<void>): Promise<{ known: number; trending: number } | null> {
  if (!tmdbOn()) return null;
  const trend = new Map<number, { rank: number; x: TmdbShow }>();
  for (let p = 1; p <= TREND_PAGES; p++) {
    const page = await askTmdb<{ results?: TmdbShow[] }>(`/trending/tv/week?page=${p}`);
    // (Half a list would say the rest had stopped trending; and one that isn't answering isn't waited for five times over.)
    if (!page) return null;
    for (const x of page.results ?? []) if (x?.id && !trend.has(x.id)) trend.set(x.id, { rank: trend.size + 1, x });
  }
  if (!trend.size) return null;
  const by = new Map(shows.map((s) => [s.tvmazeId, s]));
  const listed = new Map(rows.filter((r) => !/^(sports|news)$/i.test(r.type ?? "")).map((r) => [r.tvmazeId, r]));
  const { rows: had } = await pool.query<{ id: number; tmdb: number | null; days: number; about: AboutShow | null }>("SELECT tvmaze_id AS id, tmdb_id AS tmdb, EXTRACT(EPOCH FROM now() - looked_at)::float / 86400 AS days, about FROM tv_fame");
  const was = new Map(had.map((r) => [r.id, r]));
  const here = new Set<number>();
  let known = 0;
  await inTurn([...listed.values()], async (r) => {
    const s = by.get(r.tvmazeId);
    const w = was.get(r.tvmazeId);
    if (w && !w.tmdb && w.days < AGAIN_DAYS) return;
    const x = w?.tmdb ? await askTmdb<TmdbShow>(`/tv/${w.tmdb}`) : s ? await find(s) : undefined;
    // (One it knew yesterday and won't say today keeps yesterday's.)
    if (!x && w?.tmdb) return void here.add(w.tmdb);
    if (x === undefined) return;
    if (x) {
      here.add(x.id);
      known++;
    }
    const t = x ? (trend.get(x.id)?.rank ?? null) : null;
    const full = x && t !== null && x.last_air_date === undefined ? ((await askTmdb<TmdbShow>(`/tv/${x.id}`)) ?? x) : x;
    await keep(r.tvmazeId, full, t, t !== null ? { name: r.name, type: r.type, network: r.network, country: r.country, art: r.artUrl, weight: r.weight, competition: r.competition, streaming: r.binge } : null);
  });
  // The rest of what's trending, in English, with nothing new on this week: each found in the listings once, and asked of TMDB each day for when its last came out.
  const mine = new Map(had.filter((r) => r.tmdb && r.about).map((r) => [r.tmdb!, r]));
  let fresh = 0;
  for (const { rank, x } of [...trend.values()].filter((t) => t.x.original_language === "en" && !here.has(t.x.id)).slice(0, TREND_KEPT)) {
    const it = mine.get(x.id);
    if (!it && fresh >= TREND_NEW) continue;
    const full = await askTmdb<TmdbShow>(`/tv/${x.id}?append_to_response=external_ids`);
    if (!full) continue;
    if (it) {
      await keep(it.id, full, rank, null);
      continue;
    }
    fresh++;
    await pace();
    const show = await lookupShow({ imdb: full.external_ids?.imdb_id, tvdb: full.external_ids?.tvdb_id }, base);
    if (show) await keep(show.id, full, rank, aboutShow(show));
  }
  // Whoever isn't among them now isn't trending. (Last, so nobody opening Home meanwhile finds nothing trending.)
  await pool.query("UPDATE tv_fame SET trend = NULL WHERE trend IS NOT NULL AND NOT (tmdb_id = ANY($1::int[]))", [[...trend.keys()]]);
  await pool.query("DELETE FROM tv_fame WHERE looked_at < now() - make_interval(days => $1)", [FORGET_DAYS]);
  const { rows: out } = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM tv_fame WHERE trend IS NOT NULL AND aired >= $1::date - $2::int", [now.toISOString().slice(0, 10), FRESH_DAYS]);
  return { known, trending: out[0].n };
}
