import { ownPace } from "@/lib/game/streaming";
import { epName, isOneNight, nightWords, showWords } from "@/lib/game/show-words";
import { whereWords } from "@/lib/sharing";
import { seasonTail } from "@/lib/game/season-name.js";
import { leagueName, theLeague } from "@/lib/sports/matchup";
import { sportsGameName } from "@/lib/sports/play-name";
import type { Couch, CouchLeague, CouchShow, CouchTeam, Home, HomeShow, OnNow, Space, WatchingNow } from "../data";
import { ownName } from "../games";

// Who's seen what (the user's picks of the 2026-11-01 mocks, F, C and B): what one person on the couch watches and how far they
// are in each (the hub's couch row opens it: person-sheet.tsx), who's up to which episode on a show's Episodes tab, and Tonight's
// header line of numbered faces with the list it opens (where-sheet.tsx). Only
// what the home and space reads already carry: someone's follows they share Where I am on (guard.ts visibleFollows), so a show
// watched privately, or someone who shares nothing, never shows. The words are lib/sharing.ts whereWords' ("Up to Episode 5",
// never "On Episode 5", which reads as halfway through it). A sport is its league and the teams they follow there, never a season of a
// team's games (foldSports), on a person's sheet and on the couch's own (what it plays: playedRows). Pure, for tests/couch-where.test.js.

type Season = HomeShow | CouchShow;

/** "The Traitors", not "The Traitors (US)": the show as people say it. */
export const plainName = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name;

/** "Survivor 51", "The Traitors 5": the show as people say it, and its season. */
export const seasonLabel = (s: Pick<Season, "show" | "seasonNumber" | "seasonCalled">) => `${plainName(s.show.name)}${seasonTail(s)}`;

export interface PersonShow {
  seasonId: string;
  label: string;
  season: Season;
  /** What the show calls an episode ("Race"), for the where sheet Add opens. */
  word: string;
  /** "Caught up · Episode 7", "Up to Episode 5 of 7", "Not started", "Finished", "Not on yet". */
  where: string;
  /** A second line worth saying: watching along now, how far ahead of you, that you don't watch it, or that it's private. */
  line: string | null;
  /** Watching along right now (the line says which episode). */
  now: boolean;
  /** On your list (you follow it or play it): open it as yours. Otherwise the sheet offers Add to my shows. */
  yours: boolean;
  /** Only you see it: a show you watch privately, or every one of yours while your Where I am is off. On your own sheet only. */
  private: boolean;
}

/** Said of everything of yours while the couch sees none of it. */
const NOT_SHARING = "Only you see it: your Where I am is off";

/**
 * What `userId` watches that the viewer may see, and how far they are in each. The viewer's own sheet is what the couch sees of
 * them, plus the shows they watch privately (only they see those, last); with their Where I am off (`youShare` false) the couch
 * sees none of it, and each says so. Order: watching now, then what you both watch (airing first), then the rest; by name.
 */
export function personShows(
  home: Pick<Home, "user" | "shows" | "couchShows">,
  couch: Pick<Couch, "members" | "games">,
  userId: string,
  now: Pick<OnNow, "userId" | "seasonId" | "episode">[] = [],
  youShare = true
): PersonShow[] {
  const me = home.user.id;
  const member = couch.members.find((m) => m.userId === userId);
  if (!member) return [];
  const seasons = new Map<string, Season>([...(home.couchShows ?? []), ...home.shows].map((s) => [s.seasonId, s]));
  const mine = new Map(home.shows.filter((s) => s.following || s.games.length > 0).map((s) => [s.seasonId, s]));
  const myMark = (s: HomeShow) => (s.seenThrough == null ? s.latestAired : s.seenThrough);
  // A season the couch plays (or you do) is weekly, as its own show space has it (show-space.tsx ownPace), even once it's over;
  // a game at your own pace on it (docs/PLAN-own-pace-games.md) leaves it at your own pace.
  const played = (s: Season) => couch.games.some((g) => g.seasonId === s.seasonId && !g.ownPace) || ("games" in s && s.games.some((g) => !g.ownPace));
  const out: PersonShow[] = [];
  const add = (seasonId: string, seen: number, priv: string | null = null) => {
    const s = seasons.get(seasonId);
    if (!s) return;
    const word = showWords(s.show.terms).episode;
    const pace = ownPace({ release: s.release, status: s.status, played: played(s) });
    const night = isOneNight({ episode: word });
    const on = userId === me ? undefined : now.find((w) => w.userId === userId && w.seasonId === seasonId);
    // (Watching it is the whole of it: nobody in the middle of the one night has seen it, or hasn't.)
    const where = night && on ? "" : night && userId === me && seen <= 0 && s.latestAired > 0 ? "Not seen yet" : whereWords(seen, { aired: s.latestAired, total: s.episodeCount ?? 0, ownPace: pace, word }, "full") ?? "Not on yet";
    const yours = mine.get(seasonId);
    let line: string | null = null;
    if (priv) line = priv;
    else if (on) line = night ? nightWords(0, true) : `Watching ${epName({ episode: word, names: s.gameNames }, on.episode)} now`;
    else if (userId !== me && !yours) line = "You don't watch it";
    else if (userId !== me && yours && seen > myMark(yours) && s.latestAired > 0) line = night ? "You haven’t seen it" : `${seen - myMark(yours)} ahead of you`;
    out.push({ seasonId, label: seasonLabel(s), season: s, word, where, line, now: !!on, yours: !!yours, private: !!priv });
  };
  const hidden = userId === me && !youShare ? NOT_SHARING : null;
  for (const id of member.watching) add(id, member.at?.[id] ?? 0, hidden);
  // Your own private follows: on your sheet only, said as private.
  if (userId === me) for (const s of home.shows) if (s.following && s.private && !member.watching.includes(s.seasonId)) add(s.seasonId, myMark(s), "Watching privately: only you see it");
  const airing = (p: PersonShow) => p.season.status !== "completed";
  const rank = (p: PersonShow) => (p.private ? 3 : p.now ? 0 : p.yours ? 1 : 2);
  return out.sort((a, b) => rank(a) - rank(b) || Number(airing(b)) - Number(airing(a)) || a.label.localeCompare(b.label));
}

/** A season's league when it's a sport's ("football/nfl"). Null for a show, and for a sport no league is known of (one added from the TV
 *  listings), which is watched as a show is. */
export const leagueOf = (s: { show: { kind: string }; sportsLeague?: string | null }): string | null => (s.show.kind === "sport" ? (s.sportsLeague ?? null) : null);

/**
 * Shows, and a sport's seasons folded to one a league (the user, 2026-12-23, of a friend who watches football: "way too many shows for NFL").
 * A game on a matchup plays on its team's season, so somebody who has played a few is on a dozen seasons of the NFL; what they watch is the
 * NFL. The shows keep their order; the leagues go by name. `on`: the league a thing is on, null for a show's (leagueOf, of a season).
 */
export function foldSports<T>(xs: T[], on: (x: T) => string | null): { shows: T[]; leagues: { league: string; name: string; all: T[] }[] } {
  const shows: T[] = [];
  const by = new Map<string, T[]>();
  for (const x of xs) {
    const league = on(x);
    if (league) by.set(league, [...(by.get(league) ?? []), x]);
    else shows.push(x);
  }
  return { shows, leagues: [...by].map(([league, all]) => ({ league, name: leagueName(league), all })).sort((a, b) => a.name.localeCompare(b.name)) };
}

/** The teams people follow (`counts`: whose follow, in which league), each once: anybody's own first, then in the order they were followed. */
function followedBy(teams: CouchTeam[], counts: (userId: string, league: string) => boolean): CouchTeam[] {
  return teams
    .flatMap((t) => {
      const by = t.followers.filter((f) => counts(f.id, t.league));
      return by.length ? [{ t, own: by.some((f) => f.myTeam), since: by.map((f) => f.since ?? "").sort()[0] }] : [];
    })
    .sort((a, b) => Number(b.own) - Number(a.own) || a.since.localeCompare(b.since))
    .map((x) => x.t);
}

/** A league on somebody's sheet, however many of its seasons they're on. */
export interface PersonLeague {
  league: string;
  name: string;
  /** The teams they follow there: their own first, then in the order they followed them. */
  teams: CouchTeam[];
  /** Said under it: the game they're watching now, or that only you see it. */
  line: string | null;
  now: boolean;
  /** Only you see it: every season of it you're on is private, or your Where I am is off. On your own sheet only. */
  private: boolean;
}

/**
 * What somebody's sheet lists: their shows (`all`: personShows), then one row a league: any among the seasons they share, any they follow, and
 * any they follow a team in (`follows`: the couch's read of them, which has nobody who keeps that to themselves). Nothing says how far they are in
 * one: "up to Game 13 of 14" is about a team's season, not about them. `games`: who's watching which game now. `hidden`: your own while your Where I
 * am is off, when the couch sees none of it. Watching now first, then by name, what only you see last.
 */
export function personSheet(
  all: PersonShow[],
  userId: string,
  follows?: { teams: CouchTeam[]; leagues: CouchLeague[] },
  games: Pick<WatchingNow, "userId" | "league" | "what">[] = [],
  hidden = false
): { shows: PersonShow[]; leagues: PersonLeague[] } {
  const { shows, leagues } = foldSports(all, (p) => leagueOf(p.season));
  const seasons = new Map(leagues.map((l) => [l.league, l.all]));
  const teams = followedBy(follows?.teams ?? [], (id) => id === userId);
  const followed = new Set([...(follows?.leagues ?? []).filter((l) => l.followers.some((f) => f.id === userId)), ...teams].map((x) => x.league));
  const on = new Map(games.filter((g) => g.userId === userId && g.league).map((g) => [g.league!, g.what]));
  const rank = (l: PersonLeague) => (l.now ? 0 : l.private ? 2 : 1);
  return {
    shows,
    leagues: [...new Set([...seasons.keys(), ...followed, ...on.keys()])]
      .map((league): PersonLeague => {
        const here = seasons.get(league) ?? [];
        const game = on.get(league);
        const now = game ? `Watching ${game} now` : (here.find((p) => p.now)?.line ?? null);
        const only = hidden ? NOT_SHARING : here.length > 0 && here.every((p) => p.private) ? here[0].line : null;
        return { league, name: leagueName(league), teams: teams.filter((t) => t.league === league), line: now ?? only, now: !!now, private: !!only };
      })
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)),
  };
}

/** What a person would count: "6 shows and the NFL", "6 shows and 2 sports", "the NFL", "6 shows"; "" for nothing. */
export function countWords(shows: number, leagues: string[]): string {
  const sports = leagues.length > 1 ? `${leagues.length} sports` : leagues.length ? theLeague(leagues[0]) : "";
  return [shows ? `${shows} ${shows === 1 ? "show" : "shows"}` : "", sports].filter(Boolean).join(" and ");
}

/** A row of what the couch plays, on its own sheet: a show's season, or a league. */
export interface PlayedRow {
  /** The season's id, or the league ("football/nfl"). */
  id: string;
  league: string | null;
  name: string;
  /** Nothing of it is on, or to come. */
  over: boolean;
  /** "Now · Lineup League, Pool Party", "Finished · Outlast"; a league's games by their kinds, the most played first: "Now · Who wins, Pick'em and 4 more". */
  line: string;
}

/**
 * What a couch plays: its shows, newest first, then one row a league, folded as a person's sheet folds them (foldSports): a couch with a game on
 * every week's football is on a score of teams' seasons. Its own sheet lists these, and its line in the switcher names the first of them.
 */
export function playedRows(couch: Pick<Couch, "seasons" | "games">): PlayedRow[] {
  const { shows, leagues } = foldSports(couch.seasons, (s) => s.league ?? null);
  const row = (id: string, league: string | null, name: string, all: Couch["seasons"]): PlayedRow => {
    const games = couch.games.filter((g) => all.some((s) => s.seasonId === g.seasonId));
    const on = all.filter((s) => s.status !== "completed");
    // What each goes by: a show's game its own name; a league's what you do in it, without the match it's on, which is another one every week.
    const times = new Map<string, number>();
    for (const n of games.map((g) => (league ? sportsGameName({ name: g.name, gameName: g.gameName, on: null }) : ownName(g)))) times.set(n, (times.get(n) ?? 0) + 1);
    const names = league ? [...times].sort((a, b) => b[1] - a[1]).map(([n]) => n) : [...times.keys()];
    const when = !on.length ? "Finished" : on.every((s) => s.status === "upcoming") ? "Coming up" : "Now";
    return { id, league, name, over: !on.length, line: [when, league && names.length > 3 ? namesLine(names) : names.join(", ")].filter(Boolean).join(" · ") };
  };
  return [...shows.map((s) => row(s.seasonId, null, s.label, [s])), ...leagues.map((l) => row(l.league, l.league, l.name, l.all))];
}

/**
 * The teams somebody on the couch follows, for its own sheet, by a person's rule (followedBy). Not one only you know you follow (that league hidden
 * from the couch, or your Where I am off): what's here, the couch sees.
 */
export function followedHere(home: Pick<Home, "user" | "shows" | "couchShows">, couch: Pick<Couch, "members" | "games">, follows: { teams: CouchTeam[]; leagues: CouchLeague[] }): CouchTeam[] {
  const me = home.user.id;
  const share = home.user.shareWhere !== false;
  const yours = personSheet(personShows(home, couch, me, [], share), me, follows, [], !share).leagues;
  const only = new Set(yours.filter((l) => l.private).map((l) => l.league));
  return followedBy(follows.teams, (id, league) => id !== me || !only.has(league));
}

/** A couch in one line: what it's playing now (else lately), and how many are on it. "Survivor 51 · NFL · 4 people". `names`: what each league goes
 *  by (data.ts useLeagueNames), left out while it's on its way. */
export function couchLine(c: Pick<Couch, "seasons" | "games" | "members">, names: Record<string, string | null> = {}): string {
  const rows = playedRows(c);
  const now = rows.filter((r) => !r.over);
  const plays = (now.length ? now : rows.slice(0, 1)).slice(0, 2).map((r) => (r.league && r.league in names ? names[r.league] : r.name));
  return [...plays, `${c.members.length} ${c.members.length === 1 ? "person" : "people"}`].filter(Boolean).join(" · ");
}

export interface Mark {
  userId: string;
  name: string;
  you: boolean;
}

/** Someone whose mark on a show is known: the last episode they've seen (0: not started). */
export interface Where extends Mark {
  seen: number;
}

/**
 * Who on the couch is where on a show: `known`, everyone whose mark the viewer may see (you first, then furthest along, then the
 * couch's order), and `quiet`: someone who plays a game here whose place isn't shown (they turned Where I am off, or never said:
 * which, isn't ours to say). A follower who doesn't share is left out: whether they watch at all is theirs to say. You're in it
 * only when your mark is known (`me.seen`: knownMark).
 */
export function marksOf(people: Space["people"], me: { id: string; name: string; seen: number | null } | null): { known: Where[]; quiet: Mark[] } {
  const known: Where[] = [];
  const quiet: Mark[] = [];
  for (const p of people ?? []) {
    if (p.userId === me?.id) continue;
    if (p.seen != null) known.push({ userId: p.userId, name: p.name, you: false, seen: Math.max(0, p.seen) });
    else if (p.playing.length > 0) quiet.push({ userId: p.userId, name: p.name, you: false });
  }
  known.sort((a, b) => b.seen - a.seen);
  if (me && me.seen != null) known.unshift({ userId: me.id, name: me.name, you: true, seen: Math.max(0, me.seen) });
  return { known, quiet };
}

/**
 * Who's up to which episode on a show (its Episodes tab): `at` by episode (the last one each has seen), `notStarted`, and
 * `quiet` (marksOf). You first in each.
 */
export function episodeMarks(people: Space["people"], me: { id: string; name: string; seen: number | null } | null): { at: Map<number, Mark[]>; notStarted: Mark[]; quiet: Mark[] } {
  const { known, quiet } = marksOf(people, me);
  const at = new Map<number, Mark[]>();
  const notStarted: Mark[] = [];
  for (const { seen, ...m } of known) {
    if (seen <= 0) notStarted.push(m);
    else at.set(seen, [...(at.get(seen) ?? []), m]);
  }
  return { at, notStarted, quiet };
}

/**
 * Your own mark on a show, when it's yours to have and known: you follow it or play it, and you don't see results straight away
 * (then it's null, and you're left out rather than guessed at). Every place that shows you among the couch reads it here.
 */
export function knownMark(o: { following: boolean; plays?: boolean; seenThrough: number | null }): number | null {
  return (o.following || !!o.plays) && o.seenThrough != null && Number.isFinite(o.seenThrough) ? o.seenThrough : null;
}

/** A show's place in time, for the words: what's aired, how many it has, and whether it's watched at your own pace. */
export type Pace = { aired: number; total: number; ownPace: boolean; word?: string };

/** Where someone is counts as the end once they've seen what's aired (a mark past it, an early mark, is the end too). */
export const atEnd = (seen: number, p: Pace) => p.aired > 0 && seen >= (p.ownPace && p.total > 0 ? p.total : p.aired);

/**
 * Who's seen what on a show, as its header's list has it (the user's pick B, 2026-11-01): one group per place, furthest first,
 * in the couch's own words (lib/sharing.ts whereWords' "full": "Caught up · Episode 7", "Up to Episode 6 of 7", "Not started";
 * at your own pace "Finished", "Up to Episode 4 of 8"). Everyone at the end is one group. Who doesn't share follows in the sheet.
 */
export function whereGroups(known: Where[], p: Pace): { seen: number; title: string; people: Where[] }[] {
  const end = p.ownPace && p.total > 0 ? p.total : p.aired;
  const placeOf = (w: Where) => (atEnd(w.seen, p) ? end : Math.max(0, w.seen));
  const places = [...new Set(known.map(placeOf))].sort((a, b) => b - a);
  return places.map((seen) => ({
    seen,
    title: whereWords(seen, p, "full") ?? "Not on yet",
    people: known.filter((w) => placeOf(w) === seen),
  }));
}

/** The header line's words: "3 caught up" over "2 catching up", "All 4 caught up", "Caught up" for one; at your own pace
 *  "finished" and "still watching". */
export function caughtUpLine(known: Where[], p: Pace): { top: string; under: string | null } {
  const caught = known.filter((w) => atEnd(w.seen, p)).length;
  const rest = known.length - caught;
  if (isOneNight({ episode: p.word ?? "" })) return { top: !caught ? "Nobody’s seen it yet" : rest ? `${caught} seen it` : caught === 1 ? "Seen it" : `All ${caught} have seen it`, under: caught && rest ? `${rest} ${rest === 1 ? "hasn’t" : "haven’t"}` : null };
  const [done, going] = p.ownPace ? ["finished", "still watching"] : ["caught up", "catching up"];
  if (!caught) return { top: `${rest} ${going}`, under: null };
  if (!rest) return { top: caught === 1 ? done[0].toUpperCase() + done.slice(1) : `All ${caught} ${done}`, under: null };
  return { top: `${caught} ${done}`, under: `${rest} ${going}` };
}

/** "riley and casey", "riley, casey and 2 more": up to `few` names, then a count. */
export function namesLine(names: string[], few = 3): string {
  const shown = names.length > few ? [...names.slice(0, few - 1), `${names.length - (few - 1)} more`] : names;
  return shown.length <= 1 ? (shown[0] ?? "") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}

/** A row's line: "You're here · riley and casey", or just the names. */
export function marksLine(marks: Mark[]): string {
  const others = namesLine(marks.filter((m) => !m.you).map((m) => m.name));
  return marks.some((m) => m.you) ? (others ? `You're here · ${others}` : "You're here") : others;
}
