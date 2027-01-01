// The new design's routes (docs/PLAN-new-design.md step 0c), and which way the screen moves between them: a port
// of the mock's nav.js rules (.impeccable/mocks/site/nav.js), kept pure so tests/new-nav.test.js can check them.
//
//   /home                                    the hub (depth 0)
//   /show/[seasonId]/[tab]                   a show space's five tabs (depth 1)
//   /chat                                    the couch's one Chat, every show in it (depth 1; docs/PLAN-talk.md slice 4); a show's Chat tab is
//                                            the same page, on that show
//   /show/[seasonId]/backstage|draft|blind|waivers|scoring   pushed over the show (depth 2; a Backstage page is 3)
//   /show/[seasonId]/cast/stats|people|table/... a stat, two people side by side, the table: under Castaways, inside its tab (depth 2;
//                                            docs/PLAN-every-stat.md)
//   /show/[seasonId]/game/[leagueId]         a game's own page, pushed over the show (depth 2; docs/PLAN-start-a-game-gpt.md U1)
//   /welcome                                 the landing, for anyone signed out (depth 0; step 9 part 2)
//   /signin                                  signing in (depth 1)
//   /settings, /start/[step], /join/[code]   their own screens (depth 1)
//   /lobbies/show/[seasonId][/kind]          an episode's public lobbies, and one of them; /lobbies/game/[sport]/[code]/[event], a game's (docs/PLAN-lobbies.md; open signed out)
//   /parties                                 your parties, from your picture's page (depth 2: docs/PLAN-guests.md, "A night kept")
//   /desk, /desk/find, /desk/settings         the admin's desk, its three tabs (depth 1, site admins: step 6b part 2)
//   /desk/library, /desk/new                 the rulebooks library, and New show (depth 2, pushed from Find: step 10 part 3)
//   /desk/people                             Find › People (depth 2: docs/PLAN-desk-parity.md step 1)
//   /desk/crowd                              Find › People › All together: where from, on what, how they came (depth 2)
//   /desk/stops                              Find › People › Where people stop: how far they get, and where they go no further (depth 2)
//   /desk/reports                            Find › Reports (depth 2: docs/PLAN-desk-parity.md step 2)
//   /desk/games                              Find › Games (depth 2: docs/PLAN-desk-parity.md part 6a)
//   /desk/couches                            Find › Couches (depth 2: docs/PLAN-desk-parity.md part 6d)
//   /desk/shows                              Find › Shows (depth 2: docs/PLAN-desk-parity.md part 7a)
//   /desk/[kind]/[id]                        one thing on the desk: a fact, a season, a castaway, a rulebook... (depth 2)
//   /desk/season/[id]/setup                  a page under a season: its Setup (depth 3: docs/PLAN-desk-parity.md step 3)
//   /desk/season/[id]/research               its Research and the bot (depth 3: step 4, part 4a)
//   /desk/season/[id]/bingo?bank=<n>|season  its Bingo bank, on an episode or the season's (depth 3: step 4, part 4c)
//   /desk/season/[id]/cast                   its Cast: getting it, what an answer changes, Send to its games (depth 3: step 5, part 5a)
//   /desk/season/[id]/e/[n]                  one of its episodes: its results, answers and trivia (depth 4: step 4, part 4b)
//   /desk/season/[id]/c/[castId]             one of its cast: name, photo, starting group, Lock, Remove (depth 4: step 5, part 5b)
//   /desk/person/[id]/visits                 what they've been doing: the arrival alert opens it (depth 3: docs/RELEASE-ARRIVALS.md)
//   /desk/show/[id]/sites                    a page under a show: its Research sites (depth 3: step 7, part 7a)
//   /desk/show/[id]/art                      its Art and photos: each frame's source and framing, cast photos (depth 3: part 7b)
//
// "/" is Home or the front page (next.config.ts), and the older design's addresses go to these (src/lib/old-addresses.ts).

import { lobbyPaths } from "../lib/lobbies";

/** The first parts of the app's own addresses. */
export const NEW_DESIGN_PREFIXES = ["/home", "/games", "/chat", "/show", "/league", "/settings", "/parties", "/start", "/join", "/desk", "/welcome", "/signin", "/about", "/privacy", "/terms", "/reset-password", "/lobbies"] as const;

export function isNewDesignRoute(pathname: string): boolean {
  return NEW_DESIGN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** A show space's tabs, in order (the order tabs slide by). The mock's route key for Games was `standings`. */
export const SHOW_TABS = ["tonight", "episodes", "games", "cast", "chat"] as const;
export type ShowTab = (typeof SHOW_TABS)[number];

export function isShowTab(v: string): v is ShowTab {
  return (SHOW_TABS as readonly string[]).includes(v);
}

/** A league's page's tabs, in order (docs/PLAN-sports-couch.md B1: This week, Scores, Games, Standings, Chat). /league/<sport>/<code>/<tab>, the league as its provider names it ("football/nfl"). */
// A league as a show (docs/PLAN-sport-show.md slice 3): Scores and Standings folded into Schedule and This week.
// Players (docs/PLAN-player-stats.md Phase 3): the league's players by the numbers, for a sport with leaders (league-page.tsx hides it
// for one without).
// This week was retired (the user, 2026-12-06: "it feels redundant. start with schedule"): an old /week link lands on Schedule.
export const LEAGUE_TABS = ["schedule", "games", "players", "chat"] as const;
export type LeagueTab = (typeof LEAGUE_TABS)[number];

export function isLeagueTab(v: string): v is LeagueTab {
  return (LEAGUE_TABS as readonly string[]).includes(v);
}

/** Pages pushed over a show space, each a route of its own. */
export const SHOW_PAGES = ["backstage", "draft", "blind", "waivers", "scoring", "game"] as const;

/** Backstage's own pages, one level deeper (/show/[seasonId]/backstage/results). */
export const BACKSTAGE_PAGES = ["results", "waivers", "rules", "members", "settings", "history"] as const;
export type BackstagePage = (typeof BACKSTAGE_PAGES)[number];

export function isBackstagePage(v: string): v is BackstagePage {
  return (BACKSTAGE_PAGES as readonly string[]).includes(v);
}

/** First run's steps: what you watch and how far you are, who you are, who with (docs/PLAN-front-door.md part 2). */
export const START_STEPS = 3;
/** And one more for somebody whose couch is made: a first game on it (welcome/first-game.tsx). */
export const START_GAME = 4;

export const paths = {
  home: "/home",
  /** Games (docs/PLAN-play.md): your games in a row, then the wall. */
  games: "/games",
  /** The couch's one Chat; `couchId`, one of your couches that isn't the one you're on. */
  chat: (couchId?: string | null) => (couchId ? `/chat?couch=${couchId}` : "/chat"),
  welcome: "/welcome",
  /** Signing in, then on to `next` (a path of this site) once you're in. */
  signin: (next?: string) => (next ? `/signin?next=${encodeURIComponent(next)}` : "/signin"),
  settings: "/settings",
  /** The nights you've watched along at /play, kept (src/new/party); one of them open. */
  parties: (night?: string) => (night ? `/parties?page=night&night=${night}` : "/parties"),
  show: (seasonId: string, tab: ShowTab = "tonight") => `/show/${seasonId}/${tab}`,
  /** A league's page (B1), on one of its tabs: `league` as its provider names it ("football/nfl"). */
  league: (league: string, tab: LeagueTab = "schedule") => `/league/${league}/${tab}`,
  /** A team's page (docs/PLAN-sports-couch.md B2), under its league: `against` opens its schedule on their meetings. */
  // No team pages (docs/PLAN-sport-show.md slice 3b): a team is its league's Schedule, filtered to it.
  team: (league: string, team: string, against?: string | null) => `/league/${league}/schedule?team=${encodeURIComponent(team)}${against ? `&against=${encodeURIComponent(against)}` : ""}`,
  /** One sports game, its matchup screen (docs/design-round/matchup-spec.md, the general redesign's piece 1): every door to a game
   *  lands here, under its league (decisions.md 2026-11-30: the league is the home, the game is the place). */
  matchup: (league: string, event: string) => `/league/${league}/game/${encodeURIComponent(event)}`,
  /** A game's Scoring page, over the game. */
  scoring: (seasonId: string, leagueId: string) => `/show/${seasonId}/game/${leagueId}?page=scoring&game=${leagueId}`,
  /** The show's Tonight with its watch along open (step 13): your next episode, or `ep`; a planned night's, together (`plan`). */
  /** Of an address: the episode, when it's this show's page before you start watching one, or its watch along (0: the next one, unnamed); else
   *  null. */
  watchOf: (address: string | null, seasonId: string): number | null => {
    const u = address ? new URL(address, "http://x") : null;
    return u?.pathname === `/show/${seasonId}/tonight` && u.searchParams.get("page") === "watch" ? Number(u.searchParams.get("ep")) || 0 : null;
  },
  watch: (seasonId: string, ep?: number | null, plan?: string | null) => `/show/${seasonId}/tonight?page=watch${ep ? `&ep=${ep}` : ""}${plan ? `&plan=${plan}` : ""}`,
  /** The show's Tonight with the reveal of episode `ep` open (reveal.tsx reads a link's `ep` first): from anywhere on the show. It asks
   *  first ("Watched all of Ep 4?": every Reveal asks, BACKLOG 524) unless `watched`, the Yes of an ask already answered. */
  reveal: (seasonId: string, ep: number, watched = false) => `/show/${seasonId}/tonight?page=reveal&ep=${ep}${watched ? "&watched=1" : ""}`,
  backstage: (seasonId: string, page?: string) => `/show/${seasonId}/backstage${page ? `/${page}` : ""}`,
  showPage: (seasonId: string, page: "draft" | "blind" | "waivers" | "scoring") => `/show/${seasonId}/${page}`,
  /** One of a show's episodes, on its Episodes tab (docs/PLAN-episodes-tab.md). `who`: that person's night open on it; `add`: Add something
   *  missing open, begun with them. */
  episode: (seasonId: string, n: number, at: { who?: string | null; add?: boolean } = {}) =>
    `/show/${seasonId}/episodes?${new URLSearchParams([["page", `ep${n}`], ...(at.who ? [["who", at.who]] : []), ...(at.add ? [["add", "1"]] : [])])}`,
  /** Castaways on its Stats side (docs/PLAN-every-stat.md). */
  castStats: (seasonId: string) => `/show/${seasonId}/cast?view=stats`,
  /** One of the season's stats, by a moment's id as the results name it ("idolPlayed"), or one worked out (lib/stats/every.ts VOTES).
   *  `who`: their row in the middle, and `ep` that night of theirs marked. */
  stat: (seasonId: string, stat: string, at: { who?: string | null; ep?: number | null; by?: "totals" | "episode" } = {}) => {
    const qs = new URLSearchParams([...(at.who ? [["who", at.who]] : []), ...(at.ep ? [["ep", String(at.ep)]] : []), ...(at.by ? [["by", at.by]] : [])]);
    return `/show/${seasonId}/cast/stats/${encodeURIComponent(stat)}${qs.size ? `?${qs}` : ""}`;
  },
  /** Somebody, by their full name: Castaways with their card over it (src/new/face). On a screen, openFace(...) puts it over that screen. */
  person: (seasonId: string, name: string) => `/show/${seasonId}/cast?who=${encodeURIComponent(name)}`,
  /** Two of them side by side. */
  two: (seasonId: string, name: string, and: string) => `/show/${seasonId}/cast/people/${encodeURIComponent(name)}/with/${encodeURIComponent(and)}`,
  /** Everyone by everything. */
  castTable: (seasonId: string) => `/show/${seasonId}/cast/table`,
  /** A game's own page (U1), over the show: its title card, your move, where you stand, the couch, what happened, how it plays. */
  /** A game's page; `at`, what was tapped, so it opens on it (the user, 2026-12-21: "the tap in should be contextual"): an episode (its
   *  results), a person (you and them), a tab. */
  gamePage: (seasonId: string, leagueId: string, at?: { ep?: number; who?: string; tab?: string }) => {
    const q = new URLSearchParams();
    if (at?.tab) q.set("tab", at.tab);
    if (at?.ep) q.set("ep", String(at.ep));
    if (at?.who) q.set("who", at.who);
    return `/show/${seasonId}/game/${leagueId}${q.size ? `?${q}` : ""}`;
  },
  /** A game over several matchups (a week's picks) opened from one of them: that matchup first (slate.tsx reads `on`; the user,
   *  2026-12-21: "the tap in should be contextual"). A game on one matchup takes no notice. */
  gameOn: (seasonId: string, leagueId: string, event: string) => `/show/${seasonId}/game/${leagueId}?on=${encodeURIComponent(event)}`,
  start: (step: number) => `/start/${step}`,
  join: (code: string) => `/join/${code}`,
  /** What this is, and where its pictures and scores come from: open to anyone. In the app the same page is behind Help. */
  about: "/about",
  /** What's kept about somebody, who sees it and how to have it gone: open to anyone. */
  privacy: "/privacy",
  /** The terms, open to anyone: a stand-in until they're written. */
  terms: "/terms",
  /** A game's own link: the couch's code with the game on it (welcome/game-invite.tsx). */
  joinGame: (code: string, leagueId: string) => `/join/${code}?game=${leagueId}`,
  desk: (tab?: "find" | "settings" | "library") => `/desk${tab ? `/${tab}` : ""}`,
  /** Find › People, searched or filtered from the start (Browse's "N waiting", Find's "All N people matching"). */
  deskPeople: (o: { q?: string; f?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
    return `/desk/people${qs ? `?${qs}` : ""}`;
  },
  /** Find › People › All together: where from, on what, how they came and when. */
  deskCrowd: () => "/desk/crowd",
  /** Find › People › Where people stop (docs/PLAN-lobbies.md). */
  deskStops: () => "/desk/stops",
  /** Find › AI use (docs/AI-USAGE.md): what our AI asks cost. */
  deskAi: () => "/desk/ai",
  /** Imported shows (docs/PLAN-show-library.md). */
  deskImports: () => "/desk/imports",
  /** The public lobbies at /play: the switch, the ones open now, and trouble in them. */
  deskLobbies: () => "/desk/lobbies",
  /** Find › The wall (docs/PLAN-play.md slice 2): every kind of game, playing on a season you watch. */
  deskWall: (season?: string) => `/desk/wall${season ? `?season=${encodeURIComponent(season)}` : ""}`,
  /** Find › Reports, open or done, searched from the start (Find's "All N reports matching"). */
  deskReports: (o: { q?: string; f?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
    return `/desk/reports${qs ? `?${qs}` : ""}`;
  },
  /** Find › Games, filtered, sorted or searched from the start (Browse's Deleted, Find's "All N games matching"). */
  deskGames: (o: { q?: string; f?: string; sort?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
    return `/desk/games${qs ? `?${qs}` : ""}`;
  },
  /** Find › Couches, filtered, sorted or searched from the start (a couch's Delete lands on Deleted, Find's "All N couches matching"). */
  deskCouches: (o: { q?: string; f?: string; sort?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
    return `/desk/couches${qs ? `?${qs}` : ""}`;
  },
  /** Find › Shows, filtered, sorted or searched from the start (a show's Delete lands on it, Find's "All N shows matching"). */
  deskShows: (o: { q?: string; f?: string; sort?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
    return `/desk/shows${qs ? `?${qs}` : ""}`;
  },
  /** A page under a show (docs/PLAN-desk-parity.md step 7): its Research sites, its Art and photos. */
  deskShowPage: (id: string, page: DeskShowPage) => `/desk/show/${id}/${page}`,
  /** New show; `season`: a season that's here, to set up (How do you want to start?). */
  deskNew: (season?: string) => `/desk/new${season ? `?season=${encodeURIComponent(season)}` : ""}`,
  deskItem: (kind: DeskKind, id: string) => `/desk/${kind}/${id}`,
  /** What somebody's been doing (docs/RELEASE-ARRIVALS.md), under their page. */
  deskVisits: (id: string) => `/desk/person/${id}/visits`,
  /** A page under a season (docs/PLAN-desk-parity.md steps 3-5): its Setup, its Research and the bot. */
  deskSeasonPage: (id: string, page: DeskSeasonPage) => `/desk/season/${id}/${page}`,
  /** A season's Bingo bank, on one episode's squares or the season's (docs/PLAN-desk-parity.md part 4c). */
  deskBingo: (id: string, bank?: number | "season") => `/desk/season/${id}/bingo${bank != null ? `?bank=${bank}` : ""}`,
  /** One of a season's episodes (docs/PLAN-desk-parity.md part 4b): its results, its answers, its trivia. */
  deskEpisode: (id: string, n: number) => `/desk/season/${id}/e/${n}`,
  /** One of a season's cast (docs/PLAN-desk-parity.md part 5b), under its Cast page. */
  deskCastaway: (seasonId: string, id: string) => `/desk/season/${seasonId}/c/${id}`,
};

/** The desk's tabs, and the kinds of thing it has a page for. */
export const DESK_TABS = ["inbox", "find", "settings"] as const;
/** The desk's own pages, a level down from its tabs. */
export const DESK_PAGES = ["library", "new", "people", "reports", "games", "couches", "shows", "ai", "wall", "imports", "lobbies", "crowd", "stops"] as const;
export const DESK_KINDS = ["fact", "season", "castaway", "couch", "person", "show", "rulebook", "report", "game"] as const;
export type DeskKind = (typeof DESK_KINDS)[number];
export const isDeskKind = (v: string): v is DeskKind => (DESK_KINDS as readonly string[]).includes(v);
/** The pages under a season: its Setup (step 3), its Research and the bot and Bingo bank (step 4), its Cast (step 5). */
export const DESK_SEASON_PAGES = ["setup", "research", "bingo", "cast", "awards"] as const;
export type DeskSeasonPage = (typeof DESK_SEASON_PAGES)[number];
export const isDeskSeasonPage = (v: string | undefined): v is DeskSeasonPage => !!v && (DESK_SEASON_PAGES as readonly string[]).includes(v);
/** The pages under a show: its Research sites (step 7, part 7a). */
export const DESK_SHOW_PAGES = ["sites", "art"] as const;
export type DeskShowPage = (typeof DESK_SHOW_PAGES)[number];
export const isDeskShowPage = (v: string | undefined): v is DeskShowPage => !!v && (DESK_SHOW_PAGES as readonly string[]).includes(v);

/** Where to go after signing in: `next` when it's a path on this site (never another site, never "//host"), else none. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/^\/(api|signin)(\/|\?|$)/.test(next)) return null;
  return next;
}

/**
 * How a navigation moves the screen:
 *   push / pop   deeper comes in from the right over the old screen; back slides it off to the right
 *   left / right a show's tabs, by tab order: the content nudges sideways, the show bar and tab bar hold still
 *   channel      the hub and a show: the show's art grows from its card into the header (or back), the rest crossfades
 *   fade         same depth, no order: a crossfade
 *   calm         reduced motion: a short crossfade, nothing moves
 *   tune         the hub and a show, under the Tune in bumper (tune-in.tsx): the page just swaps, the bumper does the moving
 */
export type NavKind = "push" | "pop" | "left" | "right" | "channel" | "fade" | "calm" | "tune";

function parse(href: string): string[] {
  const path = href.split(/[?#]/)[0];
  return path.split("/").filter(Boolean);
}

export function depthOf(href: string): number {
  const p = parse(href);
  switch (p[0]) {
    case "home":
      return 0;
    case "show":
      if ((SHOW_PAGES as readonly string[]).includes(p[2])) return p[3] && p[2] !== "game" ? 3 : 2;
      // A stat, a person, the table: a level under Castaways.
      if (p[2] === "cast" && p[3]) return 2;
      return 1;
    case "league":
      // A team's page (B2) and a game's matchup screen are a level under its league's tabs.
      return (p[3] === "team" || p[3] === "game") && p[4] ? 2 : 1;
    case "games":
    case "chat":
    case "settings":
    case "start":
    case "join":
    case "signin":
      return 1;
    case "parties":
      return 2;
    // A show's or a game's lobbies, and one of them over it (lib/lobbies.ts lobbyPaths).
    case "lobbies":
      return p[1] === "show" ? (p[3] ? 2 : 1) : p[1] === "game" ? 1 : 2;
    case "desk":
      return p[1] && !(DESK_TABS as readonly string[]).includes(p[1]) ? (p[4] ? 4 : p[3] ? 3 : 2) : 1;
    default:
      return 0;
  }
}

/**
 * Up from a page: where its own Back button leads, without the page you came from (src/new/app/phone-back.tsx,
 * the phone's back once the trail has run out). Null at the top: the hub, the landing. A page pushed over the screen
 * (`?page=`) is up to the screen under it. A show's tabs are all up to the hub, as the show bar's Back says.
 */
export function upFrom(href: string, { signedIn = true }: { signedIn?: boolean } = {}): string | null {
  const [path, query = ""] = href.split("#")[0].split("?");
  if (new URLSearchParams(query).has("page")) return path;
  const top = signedIn ? paths.home : paths.welcome;
  const p = parse(path);
  switch (p[0]) {
    case "home":
    case "welcome":
      return null;
    // A league's tabs are all up to the hub, as a show's are.
    case "league":
      // A team's page (B2) is up to its league's This week.
      // A team's page: up to its league's Schedule; a game's matchup screen with nothing behind it, its league's Games tab
      // (decisions.md 2026-11-30).
      if (p[3] === "game" && p[1] && p[2]) return paths.league(`${p[1]}/${p[2]}`, "games");
      return p[3] === "team" && p[1] && p[2] ? paths.league(`${p[1]}/${p[2]}`) : paths.home;
    case "signin":
      return paths.welcome;
    // A lobby is up to its show's lobbies, and those to where they're all found.
    case "lobbies":
      return p[1] === "show" && p[3] ? lobbyPaths.show(p[2], { episode: Number(new URLSearchParams(query).get("episode")) || null }) : signedIn ? paths.games : lobbyPaths.front;
    case "parties":
      return paths.settings;
    case "start": {
      const step = Number(p[1]) || 1;
      return step > 1 ? paths.start(step - 1) : top;
    }
    case "show":
      if (!p[1]) return paths.home;
      // Recent changes is a player's too, from the show's menu, so up is the show, not Backstage.
      if (p[2] === "backstage") return p[3] && p[3] !== "history" ? paths.backstage(p[1]) : paths.show(p[1]);
      // A game's own page is up to the Games tab, where its table is.
      if (p[2] === "game") return paths.show(p[1], "games");
      if ((SHOW_PAGES as readonly string[]).includes(p[2])) return paths.show(p[1]);
      if (p[2] === "cast" && p[3]) return paths.castStats(p[1]);
      return paths.home;
    case "desk":
      if (p[1] === "crowd" || p[1] === "stops") return paths.deskPeople();
      if (p[1] === "library" || p[1] === "people" || p[1] === "reports" || p[1] === "games" || p[1] === "couches" || p[1] === "shows" || p[1] === "ai" || p[1] === "wall" || p[1] === "imports" || p[1] === "lobbies") return paths.desk("find");
      if (p[1] === "report") return paths.deskReports();
      if (p[1] === "game") return paths.deskGames();
      if (p[1] === "couch") return paths.deskCouches();
      if (p[1] === "show" && p[2] && p[3]) return paths.deskItem("show", p[2]);
      if (p[1] === "show") return paths.deskShows();
      if (p[1] === "person" && p[2] && p[3]) return paths.deskItem("person", p[2]);
      if (p[1] === "new") return paths.desk("library");
      // The engine lab (step A5 of docs/PLAN-start-a-game-gpt.md): a page of its own under the desk.
      if (p[1] === "lab") return paths.desk();
      if (p[1] === "fact") return paths.desk();
      if (p[1] === "season" && p[2] && p[3] === "c") return paths.deskSeasonPage(p[2], "cast");
      if (p[1] === "season" && p[2] && p[3]) return paths.deskItem("season", p[2]);
      if (p[1] && isDeskKind(p[1])) return paths.desk("find");
      return paths.home;
    default:
      // Settings, joining a couch.
      return top;
  }
}

/**
 * The kind of move from one path to another. `channel` asks for the art morph when going from the hub into a show
 * (the tapped card has art to grow); coming back from a show's tab to the hub is always a channel change.
 */
export function navKind(from: string, to: string, opts: { channel?: boolean; reducedMotion?: boolean } = {}): NavKind {
  if (opts.reducedMotion) return "calm";
  const a = parse(from);
  const b = parse(to);
  const da = depthOf(from);
  const db = depthOf(to);
  // Two tabs of the same show: sideways by tab order.
  if (a[0] === "show" && b[0] === "show" && a[1] === b[1] && da === 1 && db === 1) {
    const i = SHOW_TABS.indexOf((a[2] ?? "tonight") as ShowTab);
    const j = SHOW_TABS.indexOf((b[2] ?? "tonight") as ShowTab);
    return i === j ? "fade" : j > i ? "left" : "right";
  }
  // Two tabs of the same league (/league/<sport>/<code>/<tab>): sideways by tab order, as a show's.
  // (Only between its tabs: a game's matchup screen under it is a level down, a push.)
  if (a[0] === "league" && b[0] === "league" && a[1] === b[1] && a[2] === b[2] && depthOf(from) === 1 && depthOf(to) === 1) {
    const i = LEAGUE_TABS.indexOf((a[3] ?? "schedule") as LeagueTab);
    const j = LEAGUE_TABS.indexOf((b[3] ?? "schedule") as LeagueTab);
    return i === j ? "fade" : j > i ? "left" : "right";
  }
  // First run: forward and back through its steps.
  if (a[0] === "start" && b[0] === "start") return (Number(b[1]) || 1) > (Number(a[1]) || 1) ? "push" : "pop";
  // The hub and a show: the channel change.
  if (da === 0 && db === 1 && b[0] === "show" && opts.channel) return "channel";
  if (da === 1 && db === 0 && a[0] === "show") return "channel";
  if (db > da) return "push";
  if (db < da) return "pop";
  return "fade";
}
