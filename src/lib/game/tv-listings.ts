// All of TV, the pure half (docs/PLAN-new-design.md step 11 part 2): what TVmaze's schedule answers become in tv_listings
// (the daily job, src/lib/server/tv-listings.ts), and what Home's week makes of the listings beside your own shows (in the
// browser, in the viewer's own time zone, by the week's own days: src/lib/game/guide.ts; lib/hub/below.ts asks). Checked by
// tests/tv-listings.test.js; nothing here reads the network or the database.
//
// Measured 2026-10-26: a US day is ~130 episodes, more than half of them news; streaming (/schedule/web) is every country's
// and language's. So the job keeps the evening (5 PM to 3 AM where it airs) and streaming drops, in English on a US or
// worldwide service, and never the news. Never an episode's title: Home's week says when things air, not what happens.

import { eveningAt } from "./guide";
import { kindOf, sameShow, type ListingHit, type TvEpisode, type TvShow } from "./listing";
import { pickOf, type Fame, type TvPick } from "./tv-picks";

/** A show as TVmaze's schedule embeds it: a listing's show, plus its popularity (0-100). */
export type TvScheduleShow = TvShow & { weight?: number | null };

/** One entry of /schedule (the show as `show`) or /schedule/web (the show as `_embedded.show`). */
export interface TvScheduleEntry extends TvEpisode {
  id: number;
  show?: TvScheduleShow | null;
  _embedded?: { show?: TvScheduleShow | null } | null;
}

/** A tv_listings row. */
export interface ListingRow {
  episodeId: number;
  day: string;
  tvmazeId: number;
  airAt: string;
  runtimeMin: number | null;
  season: number | null;
  number: number | null;
  binge: boolean;
  name: string;
  type: string | null;
  network: string | null;
  country: string | null;
  weight: number;
  artUrl: string | null;
  /** A reality competition or game show, as its listing says (competitionOf). */
  competition: boolean;
}

/** Where a schedule's shows air from, for linking a show added by name (any of the day's shows but the news). */
export interface ScheduleShow {
  tvmazeId: number;
  name: string;
  country: string | null;
  /** Its ids elsewhere and the year it began: how it's found on TMDB (server/tv-fame.ts). */
  imdb: string | null;
  tvdb: number | null;
  year: number | null;
}

/** A show as its listing has it, whatever it has on: what a trending one's card is made of (tv_fame.about). */
export interface AboutShow {
  name: string;
  type: string | null;
  network: string | null;
  country: string | null;
  art: string | null;
  weight: number;
  competition: boolean;
  /** On a streaming service, so any night is its night. */
  streaming: boolean;
}

const ZONE = "America/New_York";

// (Kept: making one is half a millisecond, and a page's sports ask for the day many times.)
let eastern: Intl.DateTimeFormat | null = null;
/** A day's date where the US networks are (TVmaze's schedule dates are theirs), `n` days on from `now`. */
export function easternDay(now = new Date(), n = 0): string {
  const today = (eastern ??= new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" })).format(now);
  if (!n) return today;
  return new Date(Date.parse(`${today}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** The days the job reads: today in the East and the seven after. */
export function listingDays(now = new Date(), days = 8): string[] {
  return Array.from({ length: days }, (_, i) => easternDay(now, i));
}

/** An evening's airing: from 5 PM to 3 AM where it airs (TVmaze's `airtime` is the network's own clock). */
export function eveningTime(airtime: string | null | undefined): boolean {
  const m = /^(\d{1,2}):(\d{2})$/.exec(airtime ?? "");
  if (!m) return false;
  const h = Number(m[1]);
  return h >= 17 || h < 3;
}

const showOf = (e: TvScheduleEntry): TvScheduleShow | null => e.show ?? e._embedded?.show ?? null;
const isNews = (s: TvScheduleShow) => (s.type ?? "").trim().toLowerCase() === "news";
const whereOf = (s: TvScheduleShow) => s.network ?? s.webChannel ?? null;
const weightOf = (s: TvScheduleShow) => (Number.isFinite(s.weight) ? Math.max(0, Math.min(100, Math.round(s.weight as number))) : 0);
const minutes = (n: number | null | undefined) => (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 600 ? (n as number) : null);

// What a competition's blurb says it does: compete, contestants, eliminations, a prize, crowned, judges (not a world that judges people), voted out, a winner
// (not an award winner on the crew), a cash figure.
const CONTEST =
  /\b(?:compet(?:e|es|ed|ing|ition|itions|itor|itors)|contestants?|contenders?|opponents|eliminat(?:ed|ion|ions)|prizes?|crowned|crowning|champions?|championship|battle it out|vote[sd]? \w+ out|judges(?! (?:people|others|everyone|them|him|her|you|us)\b)|judged|facing off)\b|(?<![-\w]|award )winners?\b|\$\s?\d/i;
const QUIZ = /\b(?:quiz\w*|trivia|puzzles?|questions?|answers?|guess\w*)\b/i;

/**
 * Whether a listed show is a competition (Home's week puts those first: below.ts worth), from its own listing: TVmaze calls Survivor
 * and Below Deck both "Reality" and The Traitors a "Game Show", so it's a reality or game show whose blurb says what a
 * competition does (CONTEST), and a game show that's a quiz (questions, trivia, puzzles) isn't one. Measured on 158 reality
 * and game shows in ten days of TVmaze's schedules: 46 in, three of them wrongly (a makeover show "crowning" the ugliest
 * house), and a few competitions that never say so missed (Love Is Blind, Fear Factor). A show set up here goes by its own
 * kind instead (src/lib/server/tv-listings.ts listingsWeek).
 */
export function competitionOf(s: Pick<TvShow, "type" | "summary">): boolean {
  const type = (s.type ?? "").trim().toLowerCase();
  if (type !== "reality" && type !== "game show") return false;
  const blurb = (s.summary ?? "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&");
  return !(type === "game show" && QUIZ.test(blurb)) && CONTEST.test(blurb);
}

/** A show by itself, as its listing has it. */
export function aboutShow(s: TvScheduleShow): AboutShow {
  const where = whereOf(s);
  return { name: s.name.slice(0, 120), type: s.type ?? null, network: where?.name ?? null, country: where?.country?.code ?? null, art: s.image?.medium ?? s.image?.original ?? null, weight: weightOf(s), competition: competitionOf(s), streaming: !s.network && !!s.webChannel };
}

/**
 * A day's two schedules as tv_listings rows: the networks' evening (/schedule?country=US) and streaming (/schedule/web) in
 * English on a US or worldwide service (a UK or New Zealand service's shows can't be watched here), evening airings and
 * drops (no air time), never the news. An episode on a network and its streaming service at once is one row (the
 * network's). `shows` is every show of the day but the news, for linking a show added by name.
 */
export function scheduleRows(day: string, us: TvScheduleEntry[], web: TvScheduleEntry[]): { rows: ListingRow[]; shows: ScheduleShow[] } {
  const rows = new Map<number, ListingRow>();
  const shows = new Map<number, ScheduleShow>();
  const take = (e: TvScheduleEntry, streaming: boolean) => {
    const s = showOf(e);
    if (!s?.id || !s.name || !Number.isInteger(e.id) || isNews(s)) return;
    const where = whereOf(s);
    const country = where?.country?.code ?? null;
    if (streaming && ((s.language ?? "") !== "English" || (country != null && country !== "US"))) return;
    if (!shows.has(s.id)) shows.set(s.id, { tvmazeId: s.id, name: s.name, country, imdb: s.externals?.imdb || null, tvdb: s.externals?.thetvdb || null, year: Number((s.premiered ?? "").slice(0, 4)) || null });
    const at = e.airstamp ? Date.parse(e.airstamp) : NaN;
    if (!Number.isFinite(at) || rows.has(e.id)) return;
    const drop = streaming && !e.airtime;
    if (!drop && !eveningTime(e.airtime)) return;
    rows.set(e.id, {
      episodeId: e.id,
      day,
      tvmazeId: s.id,
      airAt: new Date(at).toISOString(),
      runtimeMin: minutes(e.runtime) ?? minutes(s.averageRuntime),
      season: Number.isInteger(e.season) ? e.season : null,
      number: Number.isInteger(e.number) && (e.number as number) > 0 ? (e.number as number) : null,
      binge: drop,
      name: s.name.slice(0, 120),
      type: s.type ?? null,
      network: where?.name ?? null,
      country,
      weight: weightOf(s),
      artUrl: s.image?.medium ?? s.image?.original ?? null,
      competition: competitionOf(s),
    });
  };
  for (const e of us) take(e, false);
  for (const e of web) take(e, true);
  return { rows: [...rows.values()], shows: [...shows.values()] };
}

// ---------- the week, as Home reads it (/api/listings/week) ----------

/** An airing in the week's listings: a show's episodes starting together (a drop's, or a double episode) are one. */
export interface WeekListing {
  tvmazeId: number;
  name: string;
  network: string | null;
  /** Where its network or service is ("US"; null for a worldwide one). */
  country: string | null;
  type: string | null;
  art: string | null;
  weight: number;
  airAt: string;
  runtimeMin: number | null;
  season: number | null;
  numbers: number[];
  binge: boolean;
  /** A competition (competitionOf, or a show set up here as one). */
  competition: boolean;
  /** Worth a place in its day's row, and as what (tv-picks.ts); null: it's under everything else that's on. */
  pick: TvPick | null;
}
/** A streaming show everybody's watching this week, with something out lately, whatever's on tonight. */
export interface TrendingShow extends AboutShow {
  tvmazeId: number;
}

/** The rows as airings: one per show and start, in time order. `fame`: what TMDB says of each show (none for one nobody's looked up yet). */
export function weekListings(
  rows: Pick<ListingRow, "tvmazeId" | "name" | "network" | "country" | "type" | "artUrl" | "weight" | "airAt" | "runtimeMin" | "season" | "number" | "binge" | "competition">[],
  fame: Map<number, Fame | null> = new Map()
): WeekListing[] {
  const out = new Map<string, Omit<WeekListing, "pick">>();
  for (const r of rows) {
    const key = `${r.tvmazeId}@${r.airAt}`;
    const had = out.get(key);
    if (had) {
      if (r.number != null && !had.numbers.includes(r.number)) had.numbers.push(r.number);
      had.runtimeMin = Math.max(had.runtimeMin ?? 0, r.runtimeMin ?? 0) || null;
      continue;
    }
    out.set(key, {
      tvmazeId: r.tvmazeId,
      name: r.name,
      network: r.network,
      country: r.country,
      type: r.type,
      art: r.artUrl,
      weight: r.weight,
      airAt: r.airAt,
      runtimeMin: r.runtimeMin,
      season: r.season,
      numbers: r.number != null ? [r.number] : [],
      binge: r.binge,
      competition: !!r.competition,
    });
  }
  return [...out.values()].map((l) => ({ ...l, numbers: l.numbers.sort((a, b) => a - b), pick: pickOf(l, fame.get(l.tvmazeId)) })).sort((a, b) => a.airAt.localeCompare(b.airAt) || b.weight - a.weight || a.name.localeCompare(b.name));
}

// ---------- the rest of TV, beside your own (the browser) ----------

export interface AlsoOnItem extends WeekListing {
  key: string;
  at: number;
  endsAt: number;
}

export interface AlsoOnDay {
  offset: number;
  /** The whole evening, in time order (drops first). */
  all: AlsoOnItem[];
}

const RUNTIME_MIN = 60;

/** What's left out of it: your shows, the couch's and what you've hidden, by their listing, and (a show here that hasn't
 *  one yet) by name. */
export interface AlsoOnExclude {
  ids: Set<number>;
  names: string[];
}

/** A streaming show on this many different days of the week's listings, an episode at a time, is a daily one. */
export const DAILY_STREAMING_DAYS = 4;

/**
 * Daily streaming shows (step 14 part 2): a show whose streaming episodes come one at a time on DAILY_STREAMING_DAYS or more
 * different days of the week (a streaming soap's weekdays). With no air time each would be on every day of the week, often
 * among the most watched, though nobody's waiting for a day's episode of it; a twice-weekly show is at most three
 * days of the nine the week's read holds. A season dropped whole (several episodes at once) is one day's and stays.
 */
export function dailyStreaming(listings: Pick<WeekListing, "tvmazeId" | "airAt" | "binge" | "numbers">[]): Set<number> {
  const days = new Map<number, Set<string>>();
  for (const l of listings) {
    if (!l.binge || l.numbers.length > 1) continue;
    const seen = days.get(l.tvmazeId) ?? new Set<string>();
    seen.add(l.airAt.slice(0, 10));
    days.set(l.tvmazeId, seen);
  }
  return new Set([...days].filter(([, d]) => d.size >= DAILY_STREAMING_DAYS).map(([id]) => id));
}

/**
 * Each day's evening on TV, less what's excluded. A day is the week's (from 3 AM: guide.ts), its evening from 5 PM to its end,
 * and a drop counts all day. Today leaves out what's already over. A daily streaming show's episodes aren't in it
 * (dailyStreaming); a whole season's drop is.
 */
export function alsoOn(listings: WeekListing[], days: { offset: number; start: number }[], exclude: AlsoOnExclude, now: number): AlsoOnDay[] {
  const daily = dailyStreaming(listings);
  const items: AlsoOnItem[] = listings
    .filter((l) => !(daily.has(l.tvmazeId) && l.binge && l.numbers.length <= 1))
    .filter((l) => !exclude.ids.has(l.tvmazeId) && !exclude.names.some((name) => sameShow(name, l)))
    .map((l) => {
      const at = Date.parse(l.airAt);
      return { ...l, key: `${l.tvmazeId}@${l.airAt}`, at, endsAt: at + (l.runtimeMin ?? RUNTIME_MIN) * 60_000 };
    })
    .filter((l) => Number.isFinite(l.at));
  return days.map((d, i) => {
    const end = days[i + 1]?.start ?? d.start + 24 * 3600_000;
    const all = items
      .filter((l) => l.at >= d.start && l.at < end && (l.binge || eveningAt(l.at)))
      .filter((l) => d.offset !== 0 || l.binge || l.endsAt > now)
      .sort((a, b) => Number(b.binge) - Number(a.binge) || a.at - b.at || b.weight - a.weight);
    return { offset: d.offset, all };
  });
}

/** A week listing as Add a show's listing path takes it (where you are is read from the listing's season). */
export function hitOfListing(l: Pick<WeekListing, "tvmazeId" | "name" | "type" | "network" | "country" | "art">): ListingHit {
  return {
    tvmazeId: l.tvmazeId,
    name: l.name,
    kind: kindOf(l.type, [], l.name),
    type: l.type,
    network: l.network,
    country: l.country,
    year: null,
    running: true,
    art: l.art,
    thumb: l.art,
    url: `https://www.tvmaze.com/shows/${l.tvmazeId}`,
  };
}

// ---------- last night's talk (Home, for a quiet couch) ----------

const plainWords = (s: string) => ` ${s.toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;
const joined = (s: string) => plainWords(s).replace(/ /g, "").replace(/^the/, "");
/** A thread under this many comments is nobody's talk. */
const TALK_LEAST = 100;

/**
 * Which of a night's shows were talked about most: episode threads anywhere on Reddit, each its show's by the show's name whole in its title, or by
 * its subreddit's. A name of one word ("Stick") counts only as a subreddit's own: in a title it's just a word. Several threads of one show add up.
 */
export function talkOf(threads: { sub: string; title: string; comments: number }[], shows: { tvmazeId: number; name: string }[]): { tvmazeId: number; comments: number }[] {
  const by = new Map<number, number>();
  // The longest name first: "Below Deck Down Under" is never Below Deck's.
  const named = shows.map((s) => ({ ...s, words: plainWords(s.name.replace(/\s*\([^)]*\)\s*$/, "")), sub: joined(s.name.replace(/\s*\([^)]*\)\s*$/, "")) })).sort((a, b) => b.words.length - a.words.length);
  for (const t of threads) {
    const [title, sub] = [plainWords(t.title), joined(t.sub)];
    const s = named.find((x) => x.sub.length > 2 && (sub === x.sub || (x.words.trim().includes(" ") && title.includes(x.words))));
    if (s) by.set(s.tvmazeId, (by.get(s.tvmazeId) ?? 0) + t.comments);
  }
  return [...by].map(([tvmazeId, comments]) => ({ tvmazeId, comments })).filter((x) => x.comments >= TALK_LEAST).sort((a, b) => b.comments - a.comments).slice(0, 5);
}
