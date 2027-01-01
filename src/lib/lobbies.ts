// A show's public lobbies as the pages have them (docs/PLAN-lobbies.md, "How it's built": the shape of every answer is written there): what a tile says, and where everything is. Pure, so the front page's
// file (src/lib/server/front-wall.ts), the lobbies page and a lobby (src/new/lobbies) say the same thing of the same lobby. tests/lobby-tiles.test.js.

import { dayWord } from "./day-word";
import { seasonTail } from "./game/season-name.js";
import { epShort, isOneNight } from "./game/show-words";
import type { StatsTable } from "./stats/table";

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
  /** The number to say: whoever's in the one you'd walk into, its bots too, and past ten people, every one there is; a watch along's, everybody there now. */
  count: number;
  /** Everybody playing that kind on that episode, in every lobby: people, never a bot. */
  playing: number;
  /** The one you'd walk into. */
  seats: { people: number; bots: number; of: number } | null;
  who: LobbyFace[];
  /** Shut to you: you've started the episode, and this is another game on it. */
  started?: boolean;
  /** Who you'd be in it. */
  you: LobbyFace | null;
  watch: { here: number; before: number; comments: number | null; comment: { at: number; text: string } | null } | null;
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
  /** It's the only one there is of the show: its number says nothing. */
  only: boolean;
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

/** How many a lobby says are in it. 0 where it isn't open or there's nobody, and then nothing's said: never a nought. */
export const howMany = (t: Pick<LobbyTile, "open" | "count">): number => (t.open === true ? t.count : 0);
/** The real people in it, never a bot: in the one you'd walk into, or past a lobby's worth of them, everybody playing it. (A watch along says its own.) */
export const realIn = (t: Pick<LobbyTile, "open" | "playing" | "seats" | "watch">): number => (t.open !== true || t.watch ? 0 : t.playing > (t.seats?.of ?? 0) ? t.playing : (t.seats?.people ?? 0));
/** One small faint dot for each of them along the foot of its block, for whoever knows to look (the owner, 2026-12-28: "something you only know.. if you know"): nothing on any page says what they are, and they don't
 *  move. Four at the most: by the fourth every bot's gone, so four is everybody in it real, and from five on the number is people by itself. */
export const dotsOf = (t: Pick<LobbyTile, "open" | "playing" | "seats" | "watch">): number => Math.min(4, realIn(t));
/** The word that goes with it, on every one alike: "Join 7 others" (the user, 2026-12-28: "5 players" read as a game for five, and faces weren't wanted). */
export const others = (n: number) => (n === 1 ? "other" : "others");
/** What you do in it, as few words as a row has room for; the whole of it is inside. */
const FEW_WORDS: Record<string, string> = { few: "Most fantasy points wins", pot: "Guess who goes home", pool: "Pick who stays", outlast: "Pick three who last", };
export const inFew = (t: Pick<LobbyTile, "kind" | "line">) => FEW_WORDS[t.kind] ?? lineSaid(t.line);
/** What you do in it, as its own page says it. ("Three guesses about it" read oddly, and "points" didn't say which: the owner, 2026-12-28.) */
export const lineSaid = (line: string) => line.replace(/ guesses about it$/, " quick guesses").replace(/Most points wins/, "Most fantasy points wins").replace(/\.$/, "");
/** What it's called wherever it's named: Pick 3 says what's picked, and this what for (the owner, 2026-12-28: "It should say something like Pick 3 Fantasy Points"). */
export const nameSaid = (t: Pick<LobbyTile, "kind" | "name">) => (t.kind === "few" ? `Fantasy ${t.name}` : t.name);
/** The order they stand in, wherever there are several (the user, 2026-12-28: "What happens next goes to the top"): the ones not named here after, as they came. */
const ORDER = ["see", "few", "pot"];
const place = (kind: string) => (ORDER.indexOf(kind) + 1 || ORDER.length + 1);
export const inOrder = <T,>(xs: readonly T[], kindOf: (x: T) => string): T[] => xs.map((x, i) => ({ x, i })).sort((a, b) => place(kindOf(a.x)) - place(kindOf(b.x)) || a.i - b.i).map(({ x }) => x);
/** Whoever was in a watch along before you: them, else that night's comments, which there are a great many of; else nothing. */
export function beforeYou(w: NonNullable<LobbyTile["watch"]>): string | null {
  if (w.before > 0) return `${w.before.toLocaleString("en-US")} before you`;
  return w.comments ? `${w.comments.toLocaleString("en-US")} comments that night` : null;
}

/** A way to score, as the app's own Scoring page draws one (new/show/scoring-page.tsx MomentBars). */
export interface ScoredMoment {
  id: string;
  label: string;
  /** Two words or so: "Immunity". */
  short: string;
  points: number;
  end?: true;
  did: [number, string[]][];
}
export interface LobbyScoring {
  moments: ScoredMoment[];
  /** The few that come up most. */
  most: { short: string; points: number }[];
}
/** What there is to go by as somebody picks (lib/server/lobby-form.ts): the same for everybody, and never past the episode before. Whatever there's none of is null. */
export interface LobbyForm {
  through: number;
  /** How many of those episodes it's from: fewer where some of their results aren't in. */
  from: number;
  scoring: LobbyScoring | null;
  /** By their row in the season's cast: fantasy points an episode; votes against them. */
  average: Record<string, number> | null;
  against: Record<string, number> | null;
  table: StatsTable | null;
  /** By question: in how many of the episodes so far it's happened. */
  often: Record<string, { yes: number; of: number }> | null;
}

/** "Survivor 51"; "Harry Potter" where there's only the one season of it. */
export const seasonLine = (s: Pick<LobbySeason, "name" | "number" | "called" | "only">) => `${s.name}${seasonTail({ seasonNumber: s.only ? null : s.number, seasonCalled: s.called })}`;
/** "Ep 3". */
export const epSaid = (t: Pick<FrontTile, "season" | "episode">) => (isOneNight(t.season.words) ? "the show" : `${epShort(t.season.words.episode)} ${t.episode}`);
/** With which episode, in as few words: "Below Deck 13, tonight" where it's about to air, else "Harry Potter, Ep 3". `zone`: whose days those are, where it isn't the phone saying it. */
export const episodeLine = (t: Pick<FrontTile, "season" | "episode" | "airs">, now: number, zone?: string) => `${seasonLine(t.season)}, ${dayWord(t.airs, now, zone) ?? epSaid(t)}`;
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
  /** The same, on picking. */
  pick: (id: string) => `/lobbies/${id}?at=pick`,
  /** The episode's watch along, come to from a lobby (new/lobbies/watching.tsx): its picks stand at the foot, and it goes back there. `go`: the clock starts as it opens; `only`: just that, with nothing picked. */
  watch: (seasonId: string, episode: number, id: string, { go = false, only = false }: { go?: boolean; only?: boolean } = {}) => `/show/${seasonId}/tonight?page=watch&ep=${episode}&lobby=${id}${only ? "&only=1" : ""}${go ? "&go=1" : ""}`,
};
/** Into football's public lobby, and a room of your own on that game (src/play). */
export const roomFor = (event: string, with_?: string) => `/play#join-${event}${with_ ? `-${with_}` : ""}`;
export const ownRoomFor = (event: string) => `/play#start-${event}`;

/** 36 of 0-9 and a-f: the one thing a phone with no account says of itself, made up here and kept here. It deals the name somebody'd have, and makes two taps one seat. */
export const ONCE = /^[0-9a-f]{36}$/;
