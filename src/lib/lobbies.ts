// A show's public lobbies as the pages have them (docs/PLAN-lobbies.md, "How it's built": the shape of every answer is written there): what a tile says, and where everything is. Pure, so the front page's
// file (src/lib/server/front-wall.ts), the lobbies page and a lobby (src/new/lobbies) say the same thing of the same lobby. tests/lobby-tiles.test.js.

import { seasonTail } from "./game/season-name.js";

export interface LobbyFace {
  name: string;
  colour: string;
  /** A drawing's own code (lib/faces.ts). */
  face: string;
  bot?: true;
}
export interface LobbyTile {
  kind: string;
  name: string;
  /** What you do in it, in a line. */
  line: string;
  group: "watch" | "episode" | "season" | "own";
  needs: "name" | "account";
  open: true | "soon";
  /** Everybody playing that kind on that episode, in every lobby: people, never a bot. */
  playing: number;
  /** The one you'd walk into. */
  seats: { people: number; bots: number; of: number } | null;
  who: LobbyFace[];
  /** Who you'd be in it. */
  you?: LobbyFace | null;
  watch: { here: number; before: number; comments: number | null } | null;
  /** Its picks close then (ISO): it's still to air. */
  closes: string | null;
  /** The one you're in already. */
  yours: string | null;
  /** Somewhere of its own that a tap goes to: football's lobbies are rooms (lib/sports/lobbies.ts). */
  go?: string;
}
export interface LobbyEpisode {
  n: number;
  state: "played" | "next" | "out" | "later";
  airAt: string | null;
}
export interface LobbySeason {
  id: string;
  name: string;
  number: number;
  /** What its network calls the season, where that isn't its number. */
  called: string | null;
  artUrl: string | null;
  backdropUrl: string | null;
  status: "upcoming" | "airing" | "completed";
  words: { episode: string; people: string };
}
export interface LobbyPage {
  season: LobbySeason;
  episodes: LobbyEpisode[];
  opens: number | null;
  episode: LobbyEpisode;
  lobbies: LobbyTile[];
}
/** One for the front page. */
export interface FrontTile {
  season: LobbySeason;
  episode: number;
  airs: string | null;
  lobby: LobbyTile;
}
export interface LobbySide {
  id: string;
  abbr: string;
  /** What it goes by: "Giants". */
  name: string;
  color: string | null;
  alt: string | null;
}
/** A sport's game, away first. Never its score. */
export interface LobbyMatch {
  league: string;
  event: string;
  at: string | null;
  state: "pre" | "in" | "post";
  away: LobbySide;
  home: LobbySide;
}
export interface MatchPage {
  match: LobbyMatch;
  lobbies: LobbyTile[];
}

/** Past this many people playing a kind of ten seats, over all its lobbies, the number's theirs and no longer one lobby's. */
const TABLE = 10;
/** How many a lobby says are in it: whoever's there now in a watch along, whoever you'd join in a game. 0 where there's nobody, and then nothing's said: never a nought. */
export function howMany(t: LobbyTile): number {
  if (t.open !== true) return 0;
  if (t.watch) return t.watch.here;
  return !t.seats || t.playing > TABLE ? t.playing : t.seats.people + t.seats.bots;
}
/** The word that goes with it, on every one alike: "Join 7 others" (the user, 2026-12-28: "5 players" read as a game for five, and faces weren't wanted). */
export const others = (n: number) => (n === 1 ? "other" : "others");
/** What you do in it, as few words as a row has room for; the whole of it is inside. */
const FEW_WORDS: Record<string, string> = { few: "Most points wins", pot: "Guess who goes home", pool: "Pick who stays", outlast: "Pick three who last", "sp-pickem-team": "One tap", "sp-pick-a-few": "Most points wins" };
export const inFew = (t: Pick<LobbyTile, "kind" | "line">) => FEW_WORDS[t.kind] ?? t.line;
/** The order they stand in, wherever there are several (the user, 2026-12-28: "What happens next goes to the top"): the ones not named here after, as they came. */
const ORDER = ["see", "few", "pot"];
const place = (kind: string) => (ORDER.indexOf(kind) + 1 || ORDER.length + 1);
export const inOrder = <T,>(xs: readonly T[], kindOf: (x: T) => string): T[] => xs.map((x, i) => ({ x, i })).sort((a, b) => place(kindOf(a.x)) - place(kindOf(b.x)) || a.i - b.i).map(({ x }) => x);
/** Whoever was in a watch along before you: them, else that night's comments, which there are a great many of; else nothing. */
export function beforeYou(w: NonNullable<LobbyTile["watch"]>): string | null {
  if (w.before > 0) return `${w.before.toLocaleString("en-US")} before you`;
  return w.comments ? `${w.comments.toLocaleString("en-US")} comments from that night` : null;
}

/** "Survivor 51". */
export const seasonLine = (s: Pick<LobbySeason, "name" | "number" | "called">) => `${s.name}${seasonTail({ seasonNumber: s.number, seasonCalled: s.called })}`;
export const matchLine = (m: Pick<LobbyMatch, "away" | "home">) => `${m.away.name} at ${m.home.name}`;

/** `friends`: they came by Create a private lobby, so what they tap opens one of their own. */
export interface At {
  episode?: number | null;
  friends?: boolean;
}
const more = ({ episode, friends }: At) => {
  const q = [...(episode ? [`episode=${episode}`] : []), ...(friends ? ["with=friends"] : [])].join("&");
  return q ? `?${q}` : "";
};
export const lobbyPaths = {
  front: "/front",
  show: (seasonId: string, at: At = {}) => `/lobbies/show/${seasonId}${more(at)}`,
  /** A lobby before you're in it. */
  door: (seasonId: string, kind: string, at: At = {}) => `/lobbies/show/${seasonId}/${kind}${more(at)}`,
  match: (league: string, event: string, at: At = {}) => `/lobbies/game/${league}/${encodeURIComponent(event)}${more(at)}`,
  /** One you've a seat in. */
  mine: (id: string) => `/lobbies/${id}`,
};
/** Into football's public lobby, and a room of your own on that game (src/play). */
export const roomFor = (event: string) => `/play#join-${event}`;
export const ownRoomFor = (event: string) => `/play#start-${event}`;

/** 36 of 0-9 and a-f: the one thing a phone with no account says of itself, made up here and kept here. It deals the name somebody'd have, and makes two taps one seat. */
export const ONCE = /^[0-9a-f]{36}$/;
