// TV listings, the pure half (docs/PLAN-new-design.md step 10 part 1): what TVmaze's answers (src/lib/server/listings.ts)
// become here. A search hit for Add a show's suggestions, the season someone means by "add this show" (the one on now,
// else the next, else the latest), its status and episodes, a first guess at the kind of show, and whether a show already
// here is the same show. Checked by tests/listing.test.js; nothing here reads the network or the database.
//
// TVmaze's data is CC BY-SA: wherever it's shown, it's credited with a link back (Add a show's foot).

import { dayNoon, dayStart, seenFrom } from "./day-only";
import { bareName, countryWord, saysCountry, withCountry } from "./show-asked.js";
import { seasonWord } from "./season-name.js";

export type ShowKind = "competition" | "series" | "talk" | "sport" | "awards";

/** One night at a time, with nobody in it from one to the next: a talk show, and an award show. */
export const oneNight = (kind: string | null | undefined) => kind === "talk" || kind === "awards";
/** The kind its rulebook is: an award show's is a talk show's, a night nobody leaves (its nominees are the ceremony's own list: lib/game/awards). */
export const bookKind = <K extends string>(kind: K) => (kind === "awards" ? "talk" : kind) as Exclude<K, "awards"> | "talk";

/** The parts of a TVmaze show the app reads. */
export interface TvShow {
  id: number;
  name: string;
  type?: string | null;
  language?: string | null;
  genres?: string[] | null;
  /** TVmaze's blurb (HTML): read only for whether a listed show is a competition (tv-listings.ts competitionOf). */
  summary?: string | null;
  status?: string | null;
  premiered?: string | null;
  ended?: string | null;
  url?: string | null;
  averageRuntime?: number | null;
  runtime?: number | null;
  schedule?: { time?: string | null; days?: string[] | null } | null;
  network?: { name?: string | null; country?: { code?: string | null; timezone?: string | null } | null } | null;
  webChannel?: { name?: string | null; country?: { code?: string | null; timezone?: string | null } | null } | null;
  image?: { medium?: string | null; original?: string | null } | null;
  /** Its ids elsewhere: how the show is found on TMDB (src/lib/server/show-art.ts). */
  externals?: { imdb?: string | null; thetvdb?: number | null } | null;
}

export interface TvSeason {
  id: number;
  number: number;
  name?: string | null;
  episodeOrder?: number | null;
  premiereDate?: string | null;
  endDate?: string | null;
  /** The season's own poster (the season's art until TMDB has one: show-art.ts). */
  image?: { medium?: string | null; original?: string | null } | null;
}

export interface TvEpisode {
  id?: number;
  season: number;
  number: number | null;
  type?: string | null;
  name?: string | null;
  airdate?: string | null;
  airtime?: string | null;
  airstamp?: string | null;
  runtime?: number | null;
  /** A still from it, once it's out: small (250 by 140), and the upload itself. */
  image?: { medium?: string | null; original?: string | null } | null;
}

/** One of a show's pictures (/shows/:id/images): a "poster", a "background" (wide, often with its lettering on it), a "banner". */
export interface TvImage {
  type?: string | null;
  resolutions?: { original?: { url?: string | null } | null } | null;
}

/** A show as Add a show's suggestions show it (and what adding it stores in shows.listing). */
export interface ListingHit {
  tvmazeId: number;
  name: string;
  /** The kind it's guessed to be, from its type (Make it a game asks ChatGPT and offers Change: part 2). */
  kind: ShowKind;
  /** TVmaze's type ("Reality", "Scripted", "Talk Show"...). */
  type: string | null;
  /** Where it airs: the network, else the streaming service. */
  network: string | null;
  /** That network's country code ("US", "GB"), when it has one. */
  country: string | null;
  /** The year it first aired. */
  year: number | null;
  /** The year its last came out, once it's over (none on one kept before December 2026). */
  ended?: number | null;
  /** Nobody's seen any of it yet. */
  coming?: boolean;
  /** Still making new episodes. */
  running: boolean;
  /** Its poster (portrait), from TVmaze's image CDN (hotlinking is allowed): the show's art once added. The medium one
   *  (about 210 by 295, ~25 KB): TVmaze's other size is the upload itself (often over a megabyte). */
  art: string | null;
  /** The poster for a search row or a suggestion (the same medium one today). */
  thumb: string | null;
  /** The show's page on TVmaze: the link back the licence asks for. */
  url: string | null;
}

const TALK = new Set(["talk show", "variety", "award show", "panel show"]);
/** A night that honors people picked already has nobody to guess at: it's a show like any other of its type. */
const HONORS = /\b(?:honou?rs?|tribute|gala)\b/i;
const AWARDS = /\bawards?\b/i;
/** An award show, by what the listing calls it, or by its own name where the listing calls it a variety show. */
const isAwards = (type: string, name: string) => !HONORS.test(name) && (type === "award show" || (type === "variety" && AWARDS.test(name)));
/** One added by its name alone, with no listing to say: it says so itself. */
export const kindByName = (name: string): ShowKind => (AWARDS.test(name) && !HONORS.test(name) ? "awards" : "competition");
const SERIES = new Set(["scripted", "animation", "documentary", "news"]);

/**
 * A first guess at the kind of show from its listing. The listing can't tell a reality competition from a reality series
 * (TVmaze calls Survivor and Below Deck both "Reality"), so reality is taken as a competition, the kind most shows people
 * play are; Make it a game's review shows the kind as one line with Change.
 */
export function kindOf(type: string | null | undefined, genres: string[] | null | undefined = [], name = ""): ShowKind {
  const t = (type ?? "").trim().toLowerCase();
  if (t === "sports" || (genres ?? []).some((g) => g.toLowerCase() === "sports")) return "sport";
  if (isAwards(t, name)) return "awards";
  if (TALK.has(t)) return "talk";
  if (SERIES.has(t)) return "series";
  return "competition";
}

const year = (date: string | null | undefined) => (date && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null);

export function hitOf(show: TvShow, now = new Date()): ListingHit {
  const where = show.network ?? show.webChannel ?? null;
  const running = (show.status ?? "").toLowerCase() !== "ended";
  return {
    tvmazeId: show.id,
    name: show.name,
    kind: kindOf(show.type, show.genres, show.name),
    type: show.type ?? null,
    network: where?.name ?? null,
    country: (show.network?.country ?? show.webChannel?.country)?.code ?? null,
    year: year(show.premiered),
    ...(running ? {} : { ended: year(show.ended) }),
    ...(running && (!show.premiered || show.premiered > dayOf(now)) ? { coming: true } : {}),
    running,
    art: show.image?.medium ?? show.image?.original ?? null,
    thumb: show.image?.medium ?? show.image?.original ?? null,
    url: show.url ?? null,
  };
}

/** A country as a sentence has it: "Canada", "the UK". Its own word for itself is never asked: a phone's is. */
function inCountry(code: string): string {
  if (code === "GB") return "the UK";
  const name = new Intl.DisplayNames("en", { type: "region" }).of(code) ?? code;
  return /^(Netherlands|Philippines|Czech Republic|United )/.test(name) ? `the ${name}` : name;
}

/**
 * When and where a show was on, which is what tells it from another of its name, or from a film everybody's heard of: "On NBC in 1997", "On CBC in Canada, 1992 to 1994", "On Peacock since
 * 2023", "Coming to NBC in 2027".
 */
export function whenAndWhere(h: Pick<ListingHit, "network" | "country" | "year" | "ended" | "coming" | "running">): string {
  const abroad = h.country && h.country !== "US" ? ` in ${inCountry(h.country)}` : "";
  const on = h.network ? `${h.network}${abroad}` : abroad.trim();
  if (h.coming) return `Coming${h.network ? ` to ${on}` : on ? ` ${on}` : ""}${h.year ? `${abroad ? "," : " in"} ${h.year}` : " soon"}`;
  const years = !h.year ? null : h.running ? `since ${h.year}` : h.ended && h.ended > h.year ? `${h.year} to ${h.ended}` : null;
  const start = h.network ? `On ${on}` : on ? `On TV ${on}` : "On TV";
  if (!h.year) return h.running ? start : `${start}, finished`;
  return years ? `${start}${h.running && !abroad ? " " : ", "}${years}` : `${start}${abroad ? ", " : " in "}${h.year}`;
}

/** Shows found by a name, in the order somebody most likely means: the ones called just that, then the ones that begin with it; and of those, what's on now or coming before what's over, the
 *  latest over first. TVmaze's own order otherwise. */
export function likeliest<T extends Pick<ListingHit, "name" | "year" | "ended" | "running">>(hits: readonly T[], typed: string): T[] {
  const key = nameKey(typed);
  const near = (h: T) => ((n) => (n === key ? 0 : n.startsWith(key) ? 1 : 2))(nameKey(h.name));
  const over = (h: T) => (h.running ? 0 : 10_000 - (h.ended ?? h.year ?? 0));
  return [...hits].sort((a, b) => near(a) - near(b) || over(a) - over(b));
}

/** Over since before last year: nobody's just missed it, and somebody who picked it may have meant another. */
export const longOver = (s: { status: string; lastAt?: string | null; premiere?: string | null }, now = new Date()): number | null => {
  const last = s.lastAt ?? s.premiere;
  return s.status === "completed" && last && now.getTime() - Date.parse(last) > 330 * 86_400_000 ? Number(last.slice(0, 4)) : null;
};

/** The time zone a show's air times are in: its network's country's (a global streaming service has none). */
export function zoneOf(show: TvShow): string | null {
  return show.network?.country?.timezone ?? show.webChannel?.country?.timezone ?? null;
}

// ---------- which season, and how it's going ----------

const dayOf = (now: Date) => now.toISOString().slice(0, 10);

export type SeasonStatus = "upcoming" | "airing" | "completed";

/** After the last episode has started: it's over, its morning after too (recaps, the results run). */
const OVER_MS = 36 * 3600_000;

/**
 * On now, coming or finished: the one place it's decided, from a season's own dates and episodes. No premiere yet (or none known) is upcoming.
 * Finished is past its last day, or, whatever that says, once the last episode it's known to have has aired (`lastAt`: when that one did): a
 * season whose dates nobody closed, or that a listing still calls running after its finale, isn't on now (Survivor 51, 2026-12-23).
 */
export function seasonStatus(season: Pick<TvSeason, "premiereDate" | "endDate"> & { lastAt?: string | Date | null }, now = new Date()): SeasonStatus {
  const today = dayOf(now);
  if (!season.premiereDate || season.premiereDate > today) return "upcoming";
  if (season.endDate && season.endDate < today) return "completed";
  if (season.lastAt && new Date(season.lastAt).getTime() + OVER_MS < now.getTime()) return "completed";
  return "airing";
}

/**
 * A season's first and last day by its own episodes. The listing's own dates run from its first special to its last (2026-12-23: Bake Off 17 was
 * "on now" till New Year's Day for its holiday specials, five weeks after its final; Drag Race 19 since a cast special five weeks before it
 * starts). The last day moves back only once every episode the season has is listed: until then there may be more to come after the special.
 */
export function seasonSpan(season: TvSeason, episodes: TvEpisode[]): { premiereDate: string | null; endDate: string | null } {
  const premiere = season.premiereDate ?? null;
  const end = season.endDate ?? null;
  const regular = episodes.filter((e) => Number.isInteger(e.number) && (e.number as number) > 0 && (!e.type || e.type === "regular"));
  const days = regular
    .map((e) => e.airdate)
    .filter((d): d is string => !!d)
    .sort();
  if (!days.length) return { premiereDate: premiere, endDate: end };
  const [first, last] = [days[0], days[days.length - 1]];
  const special = (day: string) => !days.includes(day) && episodes.some((e) => e.airdate === day);
  const whole = !!season.episodeOrder && days.length >= season.episodeOrder;
  return {
    premiereDate: premiere && premiere < first && special(premiere) ? first : premiere,
    endDate: end && end > last && whole && special(end) ? last : end,
  };
}

/**
 * The season someone means by "add this show": the one on now (the latest, if two overlap), else the next to premiere,
 * else the latest that has aired, else (nothing dated) the first one listed. Null when the listing has no seasons.
 */
export function pickSeason(seasons: TvSeason[], now = new Date()): TvSeason | null {
  const dated = seasons.filter((s) => !!s.premiereDate).sort((a, b) => a.number - b.number);
  const airing = dated.filter((s) => seasonStatus(s, now) === "airing");
  if (airing.length) return airing[airing.length - 1];
  const next = dated.filter((s) => seasonStatus(s, now) === "upcoming").sort((a, b) => (a.premiereDate ?? "").localeCompare(b.premiereDate ?? ""));
  if (next.length) return next[0];
  if (dated.length) return dated[dated.length - 1];
  return [...seasons].sort((a, b) => a.number - b.number)[0] ?? null;
}

/** One season of a listed show, as Where are you's season picker lists it (the user, 2026-11-05: Below Deck came up as its 13th
 *  season, with no way to an earlier one). */
export interface SeasonChoice {
  number: number;
  /** The season's own name, when TVmaze has one ("Battle of the Eras"); null for a plain number. */
  name: string | null;
  status: SeasonStatus;
  premiere: string | null;
  episodeCount: number | null;
  /** The season's own poster (medium), when it has one: the row's art while it's picked. */
  art: string | null;
  /** What its network calls it, where that isn't its number (show_seasons.called: listings.ts adds it). */
  called?: string | null;
}

/** A season's own name without its show's in front ("Survivor 51: The Open Era", "Survivor: Borneo"): beside "Season 51" the show is said already, and a
 *  phone's picker cut it off before the part that tells one from another. Null where that was all of it. */
function ownName(name: string | null | undefined, show: string | undefined): string | null {
  const said = name?.trim() ?? "";
  if (!show || !said.toLowerCase().startsWith(show.toLowerCase())) return said || null;
  const rest = /^(?:\s*\d+)?\s*(?:[:–-]\s*(.+))?$/.exec(said.slice(show.length));
  return rest ? (rest[1]?.trim() ?? null) : said;
}

/** Every season of a listed show (`show`: its name), latest first, each with its name, status and when it aired; a number listed twice is kept once. */
export function seasonChoices(seasons: TvSeason[], now = new Date(), show?: string): SeasonChoice[] {
  const byNumber = new Map<number, SeasonChoice>();
  for (const s of [...seasons].sort((a, b) => a.number - b.number)) {
    if (!Number.isInteger(s.number) || byNumber.has(s.number)) continue;
    const status = seasonStatus(s, now);
    byNumber.set(s.number, {
      number: s.number,
      name: ownName(s.name, show),
      status,
      premiere: s.premiereDate ?? null,
      episodeCount: s.episodeOrder && s.episodeOrder > 0 ? s.episodeOrder : null,
      art: s.image?.medium ?? null,
    });
  }
  return [...byNumber.values()].sort((a, b) => b.number - a.number);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Season 13 · On now · 18 episodes", "Season 12 · 2024 · 18 episodes", "Season 3: Battle of the Eras · 2024", "Season 14 · Coming Jan 2027":
 *  one season as the picker's option, short enough for a phone's picker. */
export function seasonChoiceLine(c: SeasonChoice): string {
  const head = c.called ? seasonWord({ seasonNumber: c.number, seasonCalled: c.called }) : `Season ${c.number}${c.name ? `: ${c.name}` : ""}`;
  const m = c.premiere ? /^(\d{4})-(\d{2})/.exec(c.premiere) : null;
  const when =
    c.status === "airing"
      ? "On now"
      : c.status === "upcoming"
        ? m
          ? `Coming ${MONTHS[Number(m[2]) - 1] ?? ""} ${m[1]}`.replace(/\s+/g, " ")
          : "Coming up"
        : (m?.[1] ?? "Finished");
  const count = c.episodeCount ? `${c.episodeCount} episode${c.episodeCount === 1 ? "" : "s"}` : null;
  return [head, when, count].filter(Boolean).join(" · ");
}

export interface ListedEpisode {
  number: number;
  /** UTC ISO start; one the listing gives a day and no hour is that day's, marked (day-only.js). */
  airAt: string | null;
  /** That day ("2027-01-03"), where the listing gives no hour; null where it does. */
  day: string | null;
  runtimeMin: number | null;
  title: string | null;
  /** A small picture from it, once it's out. */
  still: string | null;
}

/** The day an episode's out on, where that's all its listing says: no air time, and the noon UTC it stamps in place of one (day-only.js). A sport's games say
 *  their own hours, so it's never asked of one (`sport`). */
const dayAlone = (e: TvEpisode): string | null => (!e.airtime && /T12:00(:00(\.0+)?)?(Z|\+00:?00)$/.test(e.airstamp ?? "") ? e.airstamp!.slice(0, 10) : null);

/** A season's regular episodes in order (specials carry no number, so they're left out), each with when it airs. */
export function episodesOf(episodes: TvEpisode[], sport = false): ListedEpisode[] {
  const out = new Map<number, ListedEpisode>();
  // A whole season out on one day is out that morning; one at a time, in the evening till somebody says when.
  const whole = releaseOf(episodes).release === "binge";
  for (const e of episodes) {
    if (!Number.isInteger(e.number) || (e.number as number) < 1) continue;
    if (e.type && e.type !== "regular") continue;
    const day = sport ? null : dayAlone(e);
    const at = day ? (whole ? dayNoon(day) : dayStart(day)) : e.airstamp ? new Date(e.airstamp) : null;
    out.set(e.number as number, {
      number: e.number as number,
      airAt: at && !Number.isNaN(at.getTime()) ? at.toISOString() : null,
      day: at && !Number.isNaN(at.getTime()) ? day : null,
      runtimeMin: Number.isInteger(e.runtime) && (e.runtime as number) >= 1 && (e.runtime as number) <= 600 ? (e.runtime as number) : null,
      title: e.name?.trim() ? e.name.trim().slice(0, 200) : null,
      still: /^https:\/\//.test(e.image?.medium ?? "") ? e.image!.medium! : null,
    });
  }
  return [...out.values()].sort((a, b) => a.number - b.number);
}

/** How a season is released: every episode on one day (three or more) is a streaming drop, else weekly. */
export function releaseOf(episodes: TvEpisode[]): { release: "weekly" | "binge"; dropAt: string | null } {
  const regular = episodes.filter((e) => Number.isInteger(e.number) && (!e.type || e.type === "regular") && e.airdate);
  const days = new Set(regular.map((e) => e.airdate));
  if (regular.length >= 3 && days.size === 1) {
    const first = regular.map((e) => e.airstamp).find((s) => !!s);
    return { release: "binge", dropAt: first ? new Date(first).toISOString() : null };
  }
  return { release: "weekly", dropAt: null };
}

/** How many of these have started by `now`, or may have (nobody having said its hour, from the start of its day): what "where you are" can go up to. */
export function airedOf(episodes: Pick<ListedEpisode, "number" | "airAt">[], now = new Date()): number {
  let n = 0;
  for (const e of episodes) if (e.airAt && seenFrom(Date.parse(e.airAt)) <= now.getTime()) n = Math.max(n, e.number);
  return n;
}

/** The air time a weekly season's episodes start at ("21:00"), from the listing's schedule. */
export function airTimeOf(show: TvShow): string | null {
  const t = show.schedule?.time ?? "";
  return /^\d{1,2}:\d{2}$/.test(t) ? t.padStart(5, "0") : null;
}

// ---------- is it the same show? ----------

/** A show's name for comparing: lower case, no "The", no parenthetical ("(US)"), letters and digits only. */
export function nameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/&/g, " and ")
    .replace(/^\s*the\s+/, "")
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * A show's name split into what identifies it and the country it's from, if the name says ("Love Island USA", "The Traitors
 * (US)", "The Amazing Race (American edition)", "Big Brother UK").
 */
export function nameParts(name: string): { key: string; country: string | null } {
  let country: string | null = null;
  for (const m of name.matchAll(/\(([^)]*)\)/g)) {
    for (const w of m[1].toLowerCase().split(/[^a-z]+/)) country = country ?? countryWord(w);
  }
  const words = name.replace(/\([^)]*\)/g, " ").trim().split(/\s+/);
  const last = countryWord((words[words.length - 1] ?? "").toLowerCase().replace(/[^a-z]/g, ""));
  if (last && words.length > 1) {
    country = country ?? last;
    words.pop();
  }
  return { key: nameKey(words.join(" ")), country };
}

/**
 * Whether a show already here is this listing's show: the same name from the same country. A name that doesn't say its
 * country is taken as American (the shows the app was made with), so "Survivor" here is CBS's, "The Traitors (US)" is
 * Peacock's and not the BBC's, and "Love Island USA" is the American "Love Island".
 */
export function sameShow(name: string, hit: Pick<ListingHit, "name" | "country">): boolean {
  // (A country this doesn't know a word for: "The Traitors Ireland", as toldApart names it.)
  if (hit.country && nameKey(name) === nameKey(withCountry(hit.name, hit.country))) return true;
  const ours = nameParts(name);
  const theirs = nameParts(hit.name);
  if (!ours.key || ours.key !== theirs.key) return false;
  const a = ours.country ?? "US";
  const b = theirs.country ?? hit.country ?? a;
  return a === b;
}

/** A show here, as much of it as says what it's called: its listing's own name and country, where it has one. */
export interface NamedShow {
  id: string;
  name: string;
  listing: { name?: string | null; country?: string | null } | null;
}
/**
 * Two shows here by one name, from two countries, are told apart by whichever isn't American saying its own: "The Traitors" and "The Traitors Australia" (the owner, 2026-12-28). What the one being added is called,
 * and any here that must say theirs now. One somebody has renamed stays as they have it, and one with no country said is taken as American, as sameShow has it. (Migration 0555 did it once for what was here.)
 */
export function toldApart(added: { name: string; country: string | null }, here: readonly NamedShow[]): { name: string; rename: { id: string; name: string }[] } {
  const of = (s: NamedShow) => nameParts(s.name).country ?? s.listing?.country ?? "US";
  const mine = nameParts(added.name).country ?? added.country ?? "US";
  const twins = here.filter((s) => nameKey(bareName(s)) === nameKey(added.name) && of(s) !== mine);
  if (!twins.length) return { name: added.name, rename: [] };
  return {
    name: mine === "US" || saysCountry(added.name) ? added.name : withCountry(added.name, mine),
    rename: twins.filter((s) => of(s) !== "US" && s.name === s.listing?.name && !saysCountry(s.name)).map((s) => ({ id: s.id, name: withCountry(s.name, of(s)) })),
  };
}

/** A slug for a new show (shows.slug, what leagues store): its name in lower case with hyphens. */
export function slugOf(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "show"
  );
}
