// What the top of Games says of playing live (new/play/play-live.tsx; docs/PLAN-lobbies.md, "The pages"): which lobby Join goes to, and in what order the shows and games to make one of your own stand. From what the
// front page has on its wall (server/lobby-pages.ts), so the two can't disagree about what's on, and what this person follows. Never a score, nor how far an episode's got. Pure: tests/play-live-top.test.js.
import { lobbyPaths, matchLine, type LobbyMatch } from "./lobbies";

/** One on the wall: a show's season, or a football game. */
export interface OnPoster {
  key: string;
  name: string;
  /** On this minute; coming tonight, at `at`; or whenever you like. */
  when: "live" | "tonight" | "any";
  at: string | null;
  season?: string;
  art?: string | null;
  match?: LobbyMatch;
}
/** An open lobby of a show's: which episode's, and which of its games people are in. */
export interface OnDoor {
  season: string;
  kind: string;
  episode: number;
}
export interface OnWall {
  posters: OnPoster[];
  /** In the front page's own order. */
  doors: OnDoor[];
}
/** What they follow: a season they watch or play on, a team (`league|id`), a league. `behind`: seasons they've episodes of still to watch, where tonight's lobby would be ahead of them. */
export interface Follows {
  seasons: ReadonlySet<string>;
  behind: ReadonlySet<string>;
  teams: ReadonlySet<string>;
  leagues: ReadonlySet<string>;
}

/** "tonight 8:00", on this phone's clock. */
const hourSaid = (iso: string) => ((d) => `${d.getHours() >= 17 ? "tonight" : "today"} ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/, "")}`)(new Date(iso));
export const whenSaid = (p: Pick<OnPoster, "when" | "at">): string => (p.when === "live" ? "on now" : p.when === "tonight" ? (p.at ? hourSaid(p.at) : "tonight") : "any time");

const yourTeam = (p: OnPoster, f: Follows) => !!p.match && [p.match.away, p.match.home].some((t) => f.teams.has(`${p.match!.league}|${t.id}`));
const theirs = (p: OnPoster, f: Follows) => (p.match ? yourTeam(p, f) || f.leagues.has(p.match.league) : f.seasons.has(p.season!));
const WHEN = { live: 0, tonight: 1, any: 2 };
/** What's on first, and in each of those their own: a team's game, then a show, then any other game of a league they follow. Otherwise as the wall has them. */
const rank = (p: OnPoster, f: Follows) => WHEN[p.when] * 10 + (yourTeam(p, f) ? 0 : p.match ? 2 : 1);
const sorted = (ps: OnPoster[], f: Follows) => ps.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p, f) - rank(b.p, f) || a.i - b.i).map(({ p }) => p);

export interface Joining {
  href: string;
  line: string;
}
/** Where Join goes: what's on now of what they follow, else tonight's of it, else what the front page would offer (football that's on or tonight's, else the first open lobby). Null: there's nothing open at all. */
export function joinOf(w: OnWall, f: Follows): Joining | null {
  const go = (p: OnPoster): Joining => {
    const line = `${p.match ? matchLine(p.match) : p.name}, ${whenSaid(p)}`;
    if (p.match) return { href: lobbyPaths.match(p.match.league, p.match.event), line };
    const door = w.doors.find((d) => d.season === p.season);
    return { href: door ? lobbyPaths.door(door.season, door.kind, { episode: door.episode }) : lobbyPaths.show(p.season!), line };
  };
  const soon = w.posters.filter((p) => p.when !== "any" && !(p.season && f.behind.has(p.season)));
  const own = sorted(soon.filter((p) => theirs(p, f)), f)[0];
  if (own) return go(own);
  const game = soon.find((p) => p.match);
  if (game) return go(game);
  // (One they're behind on is still to be had, after everything else.)
  const open = w.doors.flatMap((d) => w.posters.filter((p) => p.season === d.season));
  const first = open.find((p) => !f.behind.has(p.season!)) ?? open[0];
  return first ? go(first) : null;
}

/** To make one of your own: theirs, what's on first; then the rest there is. */
export function toMake(w: OnWall, f: Follows): { yours: OnPoster[]; rest: OnPoster[] } {
  return { yours: sorted(w.posters.filter((p) => theirs(p, f)), f), rest: w.posters.filter((p) => !theirs(p, f)) };
}
export const makeHref = (p: OnPoster) => (p.match ? lobbyPaths.match(p.match.league, p.match.event, { friends: true }) : lobbyPaths.show(p.season!, { friends: true }));

/** Where a friend's code goes, or null while it isn't one yet: six is a couch's or a game's invite; four is a watch along's, a private lobby's or a football room's. The whole address may be pasted. */
export function codeHref(typed: string): string | null {
  const x = typed.slice(0, 300).trim().replace(/[?#].*$/, "").replace(/^.*\//, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return x.length === 6 ? `/join/${x}` : x.length === 4 ? `/${x.replace(/[O0]/g, "Q").replace(/[I1]/g, "L")}` : null;
}
