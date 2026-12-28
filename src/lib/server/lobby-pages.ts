import FRONT from "@/front2/shows.json";
import { dayOnly } from "@/lib/game/day-only";
import { sameShow } from "@/lib/game/listing";
import { publicMediaSrc } from "@/lib/game/selectors";
import { inOrder, roomFor, type FrontTile, type LobbyMatch, type LobbyPage, type LobbyTile, type MatchPage } from "@/lib/lobbies";
import { COMPUTERS } from "@/play/computers";
import { hasLobbies } from "@/lib/sports/lobbies";
import { easternDay } from "@/lib/game/tv-listings";
import { isUuid } from "./auth-helpers";
import { SHOWN } from "./came-in";
import { HttpError, pool } from "./db";
import { exampleCrowd, exampleFront, exampleShow } from "./lobby-examples";
import { lobbiesNow } from "./lobbies";
import { seasonSchedules } from "./schedule";
import { sportsWeek, type WeekGame, type WeekSide } from "./sports/week";

// What the front page, a show's lobbies, a football game's and a lobby are drawn from (docs/PLAN-lobbies.md; src/new/lobbies, front-wall.ts), and the one place that asks for any of it.
//
// EXAMPLES: until the lobbies themselves are here (branch `lobbies`), who's in one is made up (lobby-examples.ts), on real seasons, and every page says so. With them in, it's false, showPage and frontTiles
// ask show-lobbies.ts, the pages ask /api/lobbies (src/new/lobbies/read.ts), and lobby-examples.ts and /api/lobbies/example go.
// On a server they're only there where LOBBIES_EXAMPLE=1 says so: a number nobody counted isn't shown to a stranger by accident.
export const EXAMPLES = true;
export const examplesOn = () => EXAMPLES && (process.env.NODE_ENV !== "production" || process.env.LOBBIES_EXAMPLE === "1");
const noExamples = () => {
  if (!examplesOn()) throw new HttpError(404, "Not open yet");
};

export async function showPage(seasonId: string, episode: number | null): Promise<LobbyPage> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Show not found");
  noExamples();
  return exampleShow(seasonId, episode);
}
const frontTiles = (): Promise<FrontTile[]> => (examplesOn() ? exampleFront() : Promise.resolve([]));

/** TMDB's pictures come at any size: one no larger than it's drawn. */
export const smaller = (url: string | null, w: 185 | 342 | 780) => url?.replace(/(image\.tmdb\.org\/t\/p\/)(?:w\d+|original)\//, `$1w${w}/`) ?? null;

/**
 * A season's people for its games' covers: everybody who was there as it began, whichever episode's asked about and whoever's asking. So a cover says nothing of who's left, and somebody who only comes in partway
 * isn't on it. In an order of its own that says nothing either.
 */
export async function castOf(seasonId: string): Promise<{ name: string; photo: string | null }[]> {
  const { rows } = await pool.query<{ name: string; photo: string | null }>(
    `SELECT COALESCE(c.goes_by, split_part(c.name, ' ', 1)) AS name, c.photo_url AS photo FROM season_cast c WHERE c.season_id = $1 AND ${SHOWN("c", "1")} ORDER BY (c.photo_url IS NULL), md5(c.id::text)`,
    [seasonId]
  );
  return rows.slice(0, 24).map((r) => ({ name: r.name, photo: smaller(publicMediaSrc(r.photo), 185) }));
}

// ---------- a sport's game ----------

/** The leagues we've lobbies for, in the order they're put on the front page. */
const LEAGUES = ["football/nfl"].filter(hasLobbies);
const sideOf = (s: WeekSide) => ({ id: s.id, abbr: (s.abbreviation ?? s.short).slice(0, 4), name: s.short, color: s.color, alt: s.alt ?? null });
const matchOf = (g: WeekGame): LobbyMatch => ({ league: g.league, event: g.id, at: g.tbd ? null : g.at, state: g.final ? "post" : g.state, away: sideOf(g.sides[0]), home: sideOf(g.sides[1]) });
const DAY = 86_400_000;
/** Those games from yesterday (one that began late is still on after midnight) to a week from now. */
async function matches(league: string, days: number): Promise<LobbyMatch[]> {
  const now = Date.now();
  const week = await sportsWeek({ from: easternDay(new Date(now - DAY)), to: easternDay(new Date(now + days * DAY)), also: [league], only: true });
  return week.days.flatMap((d) => d.games).filter((g) => !g.called).map(matchOf);
}
/** How many are in each game's public lobby, and whether there are any at all tonight (rooms/src/lobbies.ts says). */
async function crowds(): Promise<{ open: boolean; in: (event: string) => number }> {
  if (examplesOn()) return { open: true, in: exampleCrowd };
  const now = await lobbiesNow();
  return { open: now.open, in: (event) => now.games.find((g) => g.event === event)?.here ?? 0 };
}
/** A room of the party's: never fewer than a table of you, a robot in each place nobody's come to (src/play/computers.ts), and a hundred at the most. */
const liveCalls = (m: LobbyMatch, n: number): LobbyTile => ({ kind: "s-live", name: "Live calls", line: "Call what happens next", group: "episode", needs: "name", open: true, playing: n, seats: { people: n, bots: Math.max(0, COMPUTERS.length - n), of: 100 }, who: [], watch: null, closes: null, yours: null, go: roomFor(m.event) });
const soon = (kind: string, name: string, line: string, group: LobbyTile["group"]): LobbyTile => ({ kind, name, line, group, needs: group === "season" ? "account" : "name", open: "soon", playing: 0, seats: null, who: [], watch: null, closes: null, yours: null });

export async function matchPage(league: string, event: string): Promise<MatchPage> {
  if (!hasLobbies(league) || !/^\d{6,12}$/.test(event)) throw new HttpError(404, "Game not found");
  const [all, crowd] = await Promise.all([matches(league, 7), crowds()]);
  const match = all.find((m) => m.event === event);
  if (!match) throw new HttpError(404, "Game not found");
  // (A game that's over has nobody new put in it: rooms/src/lobbies.ts.)
  const open = crowd.open && match.state !== "post";
  return {
    match,
    lobbies: [
      ...(open ? [liveCalls(match, match.state === "in" ? crowd.in(event) : 0)] : []),
      soon("sp-pickem-team", "Pick the winner", "One tap. Most right wins", "episode"),
      soon("sp-pick-a-few", "Pick 3", "Any three of them. Most points wins", "episode"),
      soon("sp-pickem", "Pick’em", "Every game this week", "season"),
      soon("sp-confidence", "Confidence", "How sure are you of each?", "season"),
    ],
  };
}

// ---------- the front page's wall ----------

export interface WallPoster {
  key: string;
  kind: "show" | "game";
  name: string;
  /** On this minute; coming tonight, at `at`; or whenever you like. */
  when: "live" | "tonight" | "any";
  at: string | null;
  season?: string;
  /** Its picture: one of the front page's own files ("a/survivor.small.webp"), or an address. */
  art?: string | null;
  match?: LobbyMatch;
}
export interface Wall {
  posters: WallPoster[];
  /** The open lobbies, in order: a show's, or a football game's. */
  tiles: ({ show: FrontTile; cast: { name: string; photo: string | null }[] } | { match: LobbyMatch; lobby: LobbyTile })[];
  examples: boolean;
}

type Listed = { key: string; name: string; kind: string; front?: number; art?: { poster?: string }; seasons?: { n: number; cast?: string[] }[] };
const LISTED = FRONT.shows as unknown as Listed[];
/** Competition and reality before anything somebody wrote (the user, 2026-12-26); then the best known, by its place on the front page's own list. */
const written = (kind: string, type: string | null) => /^(drama|comedy)$/.test(kind) || (kind === "series" && /scripted|animation/i.test(type ?? ""));
const listed = (name: string) => LISTED.findIndex((s) => sameShow(s.name, { name, country: null }));

/** A season's faces for a row's small cover: the front page's own files of them where it has that season's, which are small and ours to hand out; else its own, where they're somewhere that page may ask. */
async function facesFor(s: FrontTile["season"]): Promise<{ name: string; photo: string | null }[]> {
  const own = LISTED[listed(s.name)]?.seasons?.find((x) => x.n === s.number)?.cast;
  if (own) return own.slice(0, 4).map((photo) => ({ name: "", photo }));
  return (await castOf(s.id)).map((c) => ({ ...c, photo: c.photo && /^(\/|https:\/\/image\.tmdb\.org\/)/.test(c.photo) ? c.photo : null })).sort((a, b) => Number(!a.photo) - Number(!b.photo));
}
async function shows(now: number): Promise<WallPoster[]> {
  const { rows } = await pool.query<{ id: string; name: string; kind: string; art: string | null; status: string; type: string | null; mins: number }>(
    `SELECT * FROM (SELECT DISTINCT ON (ss.show_id) ss.id, s.name, s.kind, COALESCE(ss.art_url, s.art_url) AS art, ss.status, COALESCE(ss.episode_minutes, 60) AS mins, s.listing->>'type' AS type
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
        WHERE s.archived = false AND s.art_off IS NOT TRUE AND s.set_up_at IS NOT NULL AND s.kind <> 'sport' AND ss.cast_approved_at IS NOT NULL AND ss.status IN ('airing', 'completed')
        ORDER BY ss.show_id, ss.status = 'airing' DESC, ss.season_number DESC) x`
  );
  const airing = await seasonSchedules(rows.filter((r) => r.status === "airing").map((r) => r.id));
  /** The episode that's on, or the next: one that's over by now isn't either. */
  const airs = (r: (typeof rows)[number]) => (airing.get(r.id)?.episodes ?? []).map((e) => (e.airAt && !dayOnly(Date.parse(e.airAt)) ? Date.parse(e.airAt) : 0)).find((at) => at + r.mins * 60_000 > now) ?? 0;
  const rank = { live: 0, tonight: 1, any: 2 };
  return rows
    .map((r) => {
      const i = listed(r.name);
      const at = r.status === "airing" ? airs(r) : 0;
      const when: WallPoster["when"] = at && at <= now ? "live" : at > now && easternDay(new Date(at)) === easternDay(new Date(now)) ? "tonight" : "any";
      const poster: WallPoster = { key: r.id, kind: "show", name: r.name, when, at: when === "tonight" ? new Date(at).toISOString() : null, season: r.id, art: (i >= 0 && LISTED[i].art?.poster) || smaller(r.art, 342) };
      return { poster, told: written(LISTED[i]?.kind ?? r.kind, r.type), known: i < 0 ? 999 : (LISTED[i].front ?? 20 + i) };
    })
    .sort((a, b) => rank[a.poster.when] - rank[b.poster.when] || Number(a.told) - Number(b.told) || a.known - b.known)
    .map((x) => x.poster);
}
/** Both in turn, the shows first, as far as `soon` says it's the same moment for both. */
function together(shows: WallPoster[], games: WallPoster[]): WallPoster[] {
  return (["live", "tonight", "any"] as const).flatMap((w) => {
    const [a, b] = [shows.filter((p) => p.when === w), games.filter((p) => p.when === w)];
    return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter((p) => p !== undefined);
  });
}
async function readWall(now: number): Promise<Wall> {
  const crowd = await crowds();
  const [all, tiles, games] = await Promise.all([shows(now), frontTiles(), crowd.open ? Promise.all(LEAGUES.map((l) => matches(l, 0).catch(() => []))).then((x) => x.flat()) : []]);
  const today = easternDay(new Date(now));
  const on = games.filter((m) => m.state === "in" || (m.state === "pre" && m.at && easternDay(new Date(m.at)) === today));
  const casts = await Promise.all(tiles.map((t) => facesFor(t.season)));
  const ordered = inOrder(tiles.map((show, i) => ({ show, cast: casts[i] })), (t) => t.show.lobby.kind);
  const football = on.slice(0, 3).map((match) => ({ match, lobby: liveCalls(match, match.state === "in" ? crowd.in(match.event) : 0) }));
  // A show's, football's, then the rest: the first two are what most people come for.
  const lobbies: Wall["tiles"] = [...ordered.slice(0, 1), ...football, ...ordered.slice(1)];
  return { posters: together(all, on.map((match) => ({ key: match.event, kind: "game", name: `${match.away.name} at ${match.home.name}`, when: match.state === "in" ? "live" : "tonight", at: match.at, match }))).slice(0, 24), tiles: lobbies.slice(0, 9), examples: examplesOn() };
}

const FRESH_MS = 20_000;
const WAIT_MS = 900;
let kept: { at: number; wall: Wall } | null = null;
let asking: Promise<Wall | null> | null = null;
/** As it was a few seconds ago. One that's older goes out while the next is on its way, so nobody waits for the database or for a league's scoreboard; only the first of all does, and not for long. */
export async function wallNow(now = Date.now()): Promise<Wall | null> {
  if (kept && now - kept.at < FRESH_MS) return kept.wall;
  asking ??= readWall(now)
    .then((wall) => ((kept = { at: Date.now(), wall }), wall))
    .catch((e) => (console.error("[front] its wall couldn't be read", e), null))
    .finally(() => (asking = null));
  if (kept) return kept.wall;
  return Promise.race([asking, new Promise<null>((ok) => setTimeout(() => ok(null), process.env.NODE_ENV === "production" ? WAIT_MS : 20_000))]);
}
