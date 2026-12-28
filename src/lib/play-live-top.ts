// The row of open lobbies at the top of Games (new/play/play-live.tsx; docs/PLAN-lobbies.md, "The pages"): what's in it and in what order. What's open is the front page's own answer (server/lobby-pages.ts openTiles), so the two
// can't disagree. Nothing here says a word of what's happened in an episode or a game. Pure: tests/play-live-top.test.js.
import { peopleFirst } from "../new/lobbies/dots";
import { epSaid, howMany, lobbyPaths, matchLine, seasonLine, type LobbyMatch, type LobbySeason, type LobbyTile } from "./lobbies";

/** When it's on: this minute; tonight, at `at`; or whenever you like. */
export interface OnWhen {
  when: "live" | "tonight" | "any";
  at: string | null;
}
/** An open lobby: a show's, or a football game's. */
export type OpenTile = OnWhen & { lobby: LobbyTile } & ({ season: LobbySeason; episode: number; match?: undefined } | { match: LobbyMatch; season?: undefined });
/** One they're in (server/show-lobbies.ts MyLobby). */
export interface MineTile {
  id: string;
  kind: string;
  name: string;
  season: LobbySeason;
  episode: number;
  at: string;
  people: number;
  go: string;
}
export interface TopTile extends OnWhen {
  key: string;
  href: string;
  /** What it's on: "Below Deck 13", "Giants at Lions"; and which episode of it. */
  on: string;
  ep: string | null;
  lobby: LobbyTile;
  season?: LobbySeason;
  match?: LobbyMatch;
}
/** What they follow: seasons, teams (`league|id`) and leagues. */
export interface Follows {
  seasons: ReadonlySet<string>;
  teams: ReadonlySet<string>;
  leagues: ReadonlySet<string>;
}

const follows = (t: OpenTile, f: Follows) => (t.match ? f.leagues.has(t.match.league) || [t.match.away, t.match.home].some((s) => f.teams.has(`${t.match.league}|${s.id}`)) : f.seasons.has(t.season.id));
const topOf = (t: OpenTile): TopTile =>
  t.match
    ? { key: t.match.event, href: lobbyPaths.match(t.match.league, t.match.event), on: matchLine(t.match), ep: null, lobby: t.lobby, match: t.match, when: t.when, at: t.at }
    : { key: `${t.season.id}:${t.lobby.kind}`, href: lobbyPaths.door(t.season.id, t.lobby.kind, { episode: t.episode }), on: seasonLine(t.season), ep: epSaid(t), lobby: t.lobby, season: t.season, when: t.when, at: t.at };

/** The ones they're in; those with real people in them; what's on now, then tonight, of what they follow; the rest, as the front page has them. */
export function topTiles(open: OpenTile[], mine: MineTile[], f: Follows): TopTile[] {
  const isMine = (t: OpenTile) => !!t.season && mine.some((m) => m.season.id === t.season.id && m.episode === t.episode && m.kind === t.lobby.kind);
  const going = mine
    .filter((m) => m.kind !== "watch" && m.at !== "done")
    .map((m): TopTile => {
      const same = open.find((t) => t.season?.id === m.season.id && !t.match && t.episode === m.episode);
      return { key: m.id, href: m.go, on: seasonLine(m.season), ep: epSaid(m), season: m.season, when: same?.when ?? "any", at: same?.at ?? null, lobby: { kind: m.kind, name: m.name, line: "", open: true, count: 0, yours: m.id, seats: { people: m.people, bots: 0, of: 0 } } as LobbyTile };
    });
  // (A watch along with nobody in it is worth a place only while its episode's on.)
  const all = open.filter((t) => t.lobby.open === true && !isMine(t) && (howMany(t.lobby) > 0 || t.when === "live"));
  const on = (w: OnWhen["when"]) => all.filter((t) => t.when === w && follows(t, f));
  const soon = [...on("live"), ...on("tonight")];
  return [...going, ...peopleFirst([...soon, ...all.filter((t) => !soon.includes(t))], (t) => t.lobby).map(topOf)];
}

/** "8 PM", "8:15 PM", on this phone's clock. */
export const hourSaid = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "");
