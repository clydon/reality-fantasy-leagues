import { airedOf, episodesOf, hitOf, pickSeason, seasonChoices, seasonSpan, seasonStatus, type ListingHit, type SeasonChoice, type TvEpisode, type TvImage, type TvSeason, type TvShow } from "@/lib/game/listing";
import { wideOf, type Wide } from "@/lib/game/adding";
import type { TvCastRow } from "@/lib/game/make-game";
import type { TvGuestCast } from "@/lib/game/show-art";
import type { TvScheduleEntry, TvScheduleShow } from "@/lib/game/tv-listings";
import { framedHeader } from "./art-sql";
import { pool } from "./pool";
import { stepEpisodes, type StepEpisode } from "./schedule";

// TV listings from TVmaze (docs/PLAN-new-design.md step 10 part 1; docs/HOSTING.md): free, no key, CC BY-SA (credited with
// a link back wherever it's shown), at least 20 calls every 10 seconds per IP. Asked when someone searches Add a show or
// adds a show, from the server so the browser talks only to us and the answers can sit in Vercel's edge cache, and once a
// day by the listings job (step 11 part 2, tv-listings.ts: the week's schedules and what changed). The pure half (what the
// answers become) is src/lib/game/listing.ts and src/lib/game/tv-listings.ts.

const TVMAZE = "https://api.tvmaze.com";
const UA = { "User-Agent": "GameYourShow/1.0 (+https://gameyourshow.com)" };
const TIMEOUT_MS = 8000;

/** TVmaze didn't answer (down, slow, or asking us to slow down): Add a show still has the shows already here. */
export class ListingsUnavailable extends Error {}

/**
 * Where to ask: TVmaze, or (`next dev` only, a loopback address) a check's stand-in named by the request's `x-gys-listings`
 * header (scripts/dev-test/fake-listings.js), so checks never depend on TVmaze. Production never reads the header.
 */
export function listingsFor(req: Request): string {
  if (process.env.NODE_ENV !== "development") return TVMAZE;
  const asked = req.headers.get("x-gys-listings");
  if (!asked) return TVMAZE;
  try {
    const u = new URL(asked);
    if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) return u.origin;
  } catch {
    /* not a URL: TVmaze, as for anyone */
  }
  return TVMAZE;
}

async function tv<T>(base: string, path: string): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(base + path, { headers: UA, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  } catch (e) {
    throw new ListingsUnavailable(`TV listings didn't answer (${(e as Error).name})`);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new ListingsUnavailable(`TV listings answered ${res.status}`);
  return (await res.json()) as T;
}

/** Shows whose names match, best first (TVmaze's fuzzy search, up to ten). */
export async function searchListings(q: string, base = TVMAZE): Promise<ListingHit[]> {
  const found = await tv<{ score: number; show: TvShow }[]>(base, `/search/shows?q=${encodeURIComponent(q)}`);
  return (found ?? []).filter((r) => r?.show?.id && r.show.name).map((r) => hitOf(r.show));
}

/** A show and its seasons, or null when TVmaze has no such show. `images`: its pictures in the same answer (Add to my shows' head). */
export async function showListing(id: number, base = TVMAZE, images = false): Promise<{ show: TvShow; seasons: TvSeason[]; images: TvImage[] } | null> {
  const show = await tv<TvShow & { _embedded?: { seasons?: TvSeason[]; images?: TvImage[] } }>(base, `/shows/${id}?${images ? "embed[]=seasons&embed[]=images" : "embed=seasons"}`);
  if (!show) return null;
  const { _embedded, ...rest } = show;
  return { show: rest, seasons: _embedded?.seasons ?? [], images: _embedded?.images ?? [] };
}

/** The show with either of these ids elsewhere, or null when TVmaze has none (for one TMDB says is trending: tv-fame.ts). */
export async function lookupShow(ids: { imdb?: string | null; tvdb?: number | null }, base = TVMAZE): Promise<TvScheduleShow | null> {
  for (const [name, id] of [["imdb", ids.imdb], ["thetvdb", ids.tvdb]] as const) {
    const found = id ? await tv<TvScheduleShow>(base, `/lookup/shows?${name}=${encodeURIComponent(String(id))}`) : null;
    if (found?.id && found.name) return found;
  }
  return null;
}

/** One season's episodes. */
export async function seasonListing(tvSeasonId: number, base = TVMAZE): Promise<TvEpisode[]> {
  return (await tv<TvEpisode[]>(base, `/seasons/${tvSeasonId}/episodes`)) ?? [];
}

/** Who's in one episode as a guest (how TVmaze lists a reality season's contestants: show-art.ts's cast photos). */
export async function episodeGuestCast(episodeId: number, base = TVMAZE): Promise<TvGuestCast[]> {
  return (await tv<TvGuestCast[]>(base, `/episodes/${episodeId}/guestcast`)) ?? [];
}

/** A day's US schedule (networks: the show as `show`), for the listings job. */
export async function scheduleDay(day: string, base = TVMAZE): Promise<TvScheduleEntry[]> {
  return (await tv<TvScheduleEntry[]>(base, `/schedule?country=US&date=${day}`)) ?? [];
}

/** A day's streaming schedule, every country's (the show as `_embedded.show`), for the listings job. */
export async function webScheduleDay(day: string, base = TVMAZE): Promise<TvScheduleEntry[]> {
  return (await tv<TvScheduleEntry[]>(base, `/schedule/web?date=${day}`)) ?? [];
}

/** The shows anything changed on in the last day or week (TVmaze's id: when, in seconds), for keeping listing seasons current. */
export async function updatedShows(base = TVMAZE, since: "day" | "week" = "day"): Promise<Map<number, number>> {
  const found = (await tv<Record<string, number>>(base, `/updates/shows?since=${since}`)) ?? {};
  return new Map(Object.entries(found).map(([id, at]) => [Number(id), at]));
}

/** TVmaze itself (not a check's stand-in): the job paces its calls under the rate limit only then. */
export const isTvmaze = (base: string) => base === TVMAZE;

/** A show's main cast (TVmaze's /shows/:id/cast: people and the characters they play), for Make it a game (step 10 part 2a). */
export async function showCast(id: number, base = TVMAZE): Promise<TvCastRow[]> {
  return (await tv<TvCastRow[]>(base, `/shows/${id}/cast`)) ?? [];
}

export interface ListingSeason {
  hit: ListingHit;
  /** The season adding it would follow (on now, else the next, else the latest; or the one asked for by number), or null with none listed. */
  season: { number: number; name: string | null; status: "upcoming" | "airing" | "completed"; premiere: string | null; aired: number; episodeCount: number | null; art: string | null; /** The next to come, and when the latest came out. */ next: { number: number; airAt: string | null } | null; lastAt: string | null; /** That season here, when it is. */ hereId: string | null } | null;
  /** The picture Add to my shows is headed with (adding.ts wideOf). */
  wide: Wide | null;
  /** Every season the listing has, latest first: Where are you's season picker (the user, 2026-11-05). */
  seasons: SeasonChoice[];
  /** Its aired episodes for the where stepper (schedule.ts stepEpisodes): nobody's seen any yet, so only a sport's titles. */
  episodes: StepEpisode[];
}

/** What adding a show from its listing would follow, for where you are before it's added (first run, Add a show): the season
 *  someone means, or `number`'s when they picked one (null when the listing has no such season). */
export async function listingSeason(id: number, base = TVMAZE, now = new Date(), number: number | null = null): Promise<ListingSeason | null> {
  const found = await showListing(id, base, true);
  if (!found) return null;
  // What's here of it: its seasons, what its network calls them, and the picture Home shows for it.
  const { rows: here } = await pool.query<{ id: string; n: number; called: string | null; backdrop: string | null; style: unknown }>(
    "SELECT ss.id, ss.season_number AS n, ss.called, CASE WHEN s.art_off THEN NULL ELSE s.backdrop_url END AS backdrop, s.backdrop_style AS style FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.tvmaze_id = $1",
    [id]
  );
  const ours = here.find((c) => c.backdrop);
  const pictures = { ours: framedHeader(ours?.backdrop, ours?.style), listing: found.images.filter((i) => i.type === "background").at(-1)?.resolutions?.original?.url ?? null, poster: hitOf(found.show).art };
  const seasons = seasonChoices(found.seasons, now, found.show.name).map((s) => ({ ...s, called: here.find((c) => c.n === s.number)?.called ?? null }));
  const season = number != null ? (found.seasons.find((s) => s.number === number) ?? null) : pickSeason(found.seasons, now);
  if (number != null && !season) return null;
  if (!season) return { hit: hitOf(found.show), season: null, wide: wideOf(pictures), seasons, episodes: [] };
  const raw = await seasonListing(season.id, base);
  const episodes = episodesOf(raw, hitOf(found.show).kind === "sport");
  const span = seasonSpan(season, raw);
  const status = seasonStatus(span, now);
  const hit = hitOf(found.show);
  const aired = airedOf(episodes, now);
  const next = episodes.find((e) => e.airAt && Date.parse(e.airAt) > now.getTime());
  return {
    hit,
    season: {
      number: season.number,
      name: season.name?.trim() || null,
      status,
      premiere: span.premiereDate,
      aired,
      episodeCount: season.episodeOrder && season.episodeOrder > 0 ? season.episodeOrder : status === "completed" ? episodes.length || null : null,
      art: season.image?.medium ?? null,
      next: next ? { number: next.number, airAt: next.airAt } : null,
      lastAt: episodes.find((e) => e.number === aired)?.airAt ?? null,
      hereId: here.find((c) => c.n === season.number)?.id ?? null,
    },
    // Its first episode's still, never a later one's; the season's own poster before the show's.
    wide: wideOf({ ...pictures, still: raw.find((e) => e.number === 1 && (!e.type || e.type === "regular"))?.image, poster: season.image?.medium ?? pictures.poster }),
    seasons,
    episodes: stepEpisodes(episodes, aired, 0, hit.kind),
  };
}
