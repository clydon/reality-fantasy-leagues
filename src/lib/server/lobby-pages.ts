import FRONT from "@/front2/shows.json";
import { tileArt } from "@/lib/game/adding";
import { seasonTail, seasonWord } from "@/lib/game/season-name.js";
import { dayOnly } from "@/lib/game/day-only";
import { sameShow } from "@/lib/game/listing";
import { publicMediaSrc } from "@/lib/game/selectors";
import type { OpenTile } from "@/lib/play-live-top";
import { inOrder, realIn, roomFor, type FrontTile, type LobbyMatch, type LobbyTile, type MatchPage } from "@/lib/lobbies";
import { COMPUTERS } from "@/play/computers";
import { weekAt } from "@/lib/sports/league-now";
import { hasLobbies, WITH_LOBBIES } from "@/lib/sports/lobbies";
import { leagueName } from "@/lib/sports/matchup";
import { easternDay } from "@/lib/game/tv-listings";
import { SHOWN } from "./came-in";
import { HttpError, pool } from "./db";
import { seasonNow } from "./lobby-board";
import { lobbiesNow } from "./lobbies";
import { seasonSchedules } from "./schedule";
import { frontLobbies } from "./show-lobbies";
import { leagueNow } from "./sports/league-now";
import { sportsWeek, type WeekGame, type WeekSide } from "./sports/week";

// What the front page, a football game's lobbies and a lobby's covers are drawn from (docs/PLAN-lobbies.md; src/new/lobbies, front-wall.ts). What there is to walk into on a show and who's in it is
// show-lobbies.ts's to say, and in a football game's rooms lobbies.ts's: here they're put beside the pictures, and what's on now.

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
  const now = await lobbiesNow();
  return { open: now.open, in: (event) => now.games.find((g) => g.event === event)?.here ?? 0 };
}
/** A room of the party's: never fewer than a table of you, a robot in each place nobody's come to (src/play/computers.ts), and a hundred at the most. */
const liveCalls = (m: LobbyMatch, n: number): LobbyTile => ({ kind: "s-live", name: "Live calls", line: "Call what happens next", group: "episode", needs: "name", open: true, count: Math.max(n, COMPUTERS.length), playing: n, seats: { people: n, bots: Math.max(0, COMPUTERS.length - n), of: 100 }, who: [], you: null, watch: null, closes: null, yours: null, go: roomFor(m.event) });
/** What's played beside the calls in that same room, picked before the kickoff (src/play/room/along.ts): each opens it with that one up. */
/** Football's alone. */
const BESIDE: [with_: string, kind: string, name: string, line: string][] = [["few", "sp-pick-a-few", "Fantasy Pick 3", "Most fantasy points wins"], ["winner", "sp-pickem-team", "Who wins", "Pick a side"], ["squares", "sp-squares", "Squares", "Pure luck"]];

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
      ...(open ? [liveCalls(match, crowd.in(event))] : []),
      ...(open && match.state === "pre" && league.startsWith("football/") ? BESIDE.map(([with_, kind, name, line]) => ({ ...liveCalls(match, crowd.in(event)), kind, name, line, go: roomFor(event, with_) })) : []),
    ],
  };
}

// ---------- the front page's wall ----------

export interface WallPoster {
  key: string;
  kind: "show" | "game";
  name: string;
  /** What's under its name, where there's something to say: "Season 13", or the season's own title; "NFL, Week 16". A show with only one season has none. */
  under: string | null;
  /** The same on the end of a name that needs both lines for itself: " 3", ": New Blood". */
  tail: string;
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
  /** The open lobbies, in order: a show's, or a football game's. `art`: the show's own picture, its wide one where it has one (adding.ts tileArt), for where its people can't be drawn. `only`: its only season, which goes by the show's name. `now`: it's on this minute. */
  tiles: ({ show: FrontTile; only: boolean; now: boolean; art: string | null; cast: { name: string; photo: string | null }[] } | { match: LobbyMatch; lobby: LobbyTile })[];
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
  const { rows } = await pool.query<{ id: string; name: string; kind: string; art: string | null; status: string; type: string | null; mins: number; began: Date | null; n: number; called: string | null; only: boolean }>(
    `SELECT * FROM (SELECT DISTINCT ON (ss.show_id) ss.id, s.name, s.kind, COALESCE(ss.art_url, s.art_url) AS art, ss.status, COALESCE(ss.episode_minutes, 60) AS mins, ss.premiere_date AS began, s.listing->>'type' AS type, ss.season_number AS n, ss.called,
              ss.season_number = 1 AND NOT EXISTS (SELECT 1 FROM show_seasons o WHERE o.show_id = ss.show_id AND o.id <> ss.id) AS only
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
        WHERE s.archived = false AND s.art_off IS NOT TRUE AND s.set_up_at IS NOT NULL AND s.kind <> 'sport' AND ss.cast_approved_at IS NOT NULL AND ss.status IN ('airing', 'completed')
        ORDER BY ss.show_id, ss.status = 'airing' DESC, ss.season_number DESC) x`
  );
  const airing = await seasonSchedules(rows.filter((r) => r.status === "airing").map((r) => r.id));
  /** The episode that's on, or the next: one that's over by now isn't either. */
  const airs = (r: (typeof rows)[number]) => (airing.get(r.id)?.episodes ?? []).map((e) => (e.airAt && !dayOnly(Date.parse(e.airAt)) ? Date.parse(e.airAt) : 0)).find((at) => at + r.mins * 60_000 > now) ?? 0;
  const rank = { live: 0, tonight: 1, any: 2 };
  // (One with nothing to walk into yet has no page to be a picture of.)
  const open = await Promise.all(rows.map((r) => seasonNow(r.id).then((s) => s.opens !== null, () => false)));
  return rows
    .filter((_, i) => open[i])
    .map((r) => {
      const i = listed(r.name);
      const at = r.status === "airing" ? airs(r) : 0;
      const when: WallPoster["when"] = at && at <= now ? "live" : at > now && easternDay(new Date(at)) === easternDay(new Date(now)) ? "tonight" : "any";
      const season = { seasonNumber: r.n, seasonCalled: r.called };
      const only = r.only && !r.called;
      const poster: WallPoster = { key: r.id, kind: "show", name: r.name, under: only ? null : seasonWord(season) || null, tail: only ? "" : seasonTail(season), when, at: when === "tonight" ? new Date(at).toISOString() : null, season: r.id, art: (i >= 0 && LISTED[i].art?.poster) || smaller(r.art, 342) };
      return { poster, began: (r.status === "airing" ? 1e15 : 0) + (r.began?.getTime() ?? 0), told: written(LISTED[i]?.kind ?? r.kind, r.type), known: i < 0 ? 999 : (LISTED[i].front ?? 20 + i) };
    })
    // (Two editions of one name, or of one picture, are one on it: the one that's on, else the one that began last.)
    .sort((a, b) => b.began - a.began)
    .filter((x, i, all) => all.findIndex((y) => y.poster.name === x.poster.name || (!!y.poster.art && y.poster.art === x.poster.art)) === i)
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
  const [all, tiles, games] = await Promise.all([shows(now), frontLobbies(), crowd.open ? Promise.all(WITH_LOBBIES.map((l) => matches(l, 0).catch(() => []))) : []]);
  const today = easternDay(new Date(now));
  // Football's first, then the others by turns: ten of the NBA's would have hockey's under all of them.
  const [first, ...others] = games.map((ms) => ms.filter((m) => m.state === "in" || (m.state === "pre" && m.at && easternDay(new Date(m.at)) === today)).sort((a, b) => Number(b.state === "in") - Number(a.state === "in")));
  const on = [...(first ?? []), ...Array.from({ length: Math.max(0, ...others.map((x) => x.length)) }, (_, i) => others.flatMap((x) => x.slice(i, i + 1))).flat()];
  const casts = await Promise.all(tiles.map((t) => facesFor(t.season)));
  // (The league's own week, from its calendar, which is kept a day; without one it's only the league.)
  const weeks = new Map(await Promise.all([...new Set(on.map((m) => m.league))].map(async (l) => [l, await leagueNow(l).then((x) => x?.weeks ?? [], () => [])] as const)));
  const weekOf = (m: LobbyMatch) => [leagueName(m.league), m.at && weekAt(weeks.get(m.league) ?? [], easternDay(new Date(m.at)))?.label].filter(Boolean).join(", ");
  const own = (show: FrontTile) => all.find((p) => p.season === show.season.id);
  const ordered = inOrder(tiles.map((show, i) => ({ show, only: own(show)?.under === null, now: own(show)?.when === "live", art: (show.season.backdropUrl && smaller(tileArt({ wide: show.season.backdropUrl }), 342)) || (own(show)?.art ?? smaller(show.season.artUrl, 342)), cast: casts[i] })), (t) => t.show.lobby.kind);
  // Where there are real people comes first, among what's on now and tonight and then among the rest; and with nobody in any, a show's, football's, then the rest: the first two are what most people come for.
  const soon = (t: { show: { airs: string | null }; now: boolean }) => t.now || (!!t.show.airs && easternDay(new Date(t.show.airs)) === today);
  const most = (a: LobbyTile, b: LobbyTile) => realIn(b) - realIn(a);
  const series = [...ordered].sort((a, b) => Number(soon(b)) - Number(soon(a)) || most(a.show.lobby, b.show.lobby));
  const sports = on.map((match) => ({ match, lobby: liveCalls(match, crowd.in(match.event)) })).sort((a, b) => most(a.lobby, b.lobby)).slice(0, 3);
  const laid: Wall["tiles"] = [...series.slice(0, 1), ...sports, ...series.slice(1)];
  const lobbyOf = (t: Wall["tiles"][number]) => ("match" in t ? t.lobby : t.show.lobby);
  const busy = laid.filter((t) => realIn(lobbyOf(t)) > 0 && ("match" in t || soon(t))).sort((a, b) => most(lobbyOf(a), lobbyOf(b)));
  const lobbies = [...busy, ...laid.filter((t) => !busy.includes(t))];
  return { posters: together(all, on.map((match) => ({ key: match.event, kind: "game", name: `${match.away.name} at ${match.home.name}`, under: weekOf(match), tail: "", when: match.state === "in" ? "live" : "tonight", at: match.at, match }))).slice(0, 24), tiles: lobbies.slice(0, 9) };
}

const FRESH_MS = 20_000;
const WAIT_MS = 900;
let kept: { at: number; wall: Wall } | null = null;
let asking: Promise<Wall | null> | null = null;
/** As it was a few seconds ago. One that's older goes out while the next is on its way, so nobody waits for the database or for a league's scoreboard; only the first of all does, and not for long. */
export async function wallNow(now = Date.now(), wait = WAIT_MS): Promise<Wall | null> {
  if (kept && now - kept.at < FRESH_MS) return kept.wall;
  asking ??= readWall(now)
    .then((wall) => ((kept = { at: Date.now(), wall }), wall))
    .catch((e) => (console.error("[front] its wall couldn't be read", e), null))
    .finally(() => (asking = null));
  if (kept) return kept.wall;
  return Promise.race([asking, new Promise<null>((ok) => setTimeout(() => ok(null), process.env.NODE_ENV === "production" ? wait : 20_000))]);
}

/** The same open lobbies as the front page's, for the row at the top of Games (lib/play-live-top.ts), each with when it's on. */
export async function openTiles(): Promise<OpenTile[]> {
  // (Its row holds its place while it's asked for, so right after a start it waits for the real answer: an empty one left a heading with nothing under it.)
  const w = await wallNow(Date.now(), 8000);
  return (w?.tiles ?? []).map((t): OpenTile => {
    const p = w!.posters.find((x) => ("match" in t ? x.match?.event === t.match.event : x.season === t.show.season.id));
    const on = { when: p?.when ?? "any", at: p?.at ?? null } as const;
    return "match" in t ? { ...on, lobby: t.lobby, match: t.match } : { ...on, lobby: t.show.lobby, season: t.show.season, episode: t.show.episode };
  });
}
