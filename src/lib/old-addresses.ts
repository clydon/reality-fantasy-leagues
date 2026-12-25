import { paths } from "../new/routes";

// Where an address of the older design goes (taken out in December 2026: docs/RELEASE-OLD-DESIGN-OUT.md). They're out there for good: a
// bookmark, a phone's home-screen icon that opens one, a notification still on a phone, a link in an old message. next.config.ts sends each
// to /was/<the same address>, whose route (src/app/was/[...path]/route.ts) knows who's asking and which games are theirs, and this says
// where that is: the same episode, game or page of the show it meant, or Home where nobody can tell.
//
// An old page was about one game at a time: the one a notification's link named (`?league=`), else the one last open on that phone, which
// only the phone knew. So with none named, it's yours when you play on one show, and Home when you play on several.

/** Every first part an old address had. "/" itself only with `?league=` (a notification about a game). */
export const OLD_PAGES = ["account", "cast", "chat", "draft", "episodes", "late-join", "lineup", "mid-season", "new-league", "pick", "reports", "research", "reveal", "scoreboard", "setup", "sign-in", "team", "waivers"] as const;
/** The ones that are pages of ours again: the old one only with the game it was about (`?league=`), as every link to it had. */
export const OURS_AGAIN: readonly string[] = ["chat"];
/** What "/" is called on its way through /was. */
export const OLD_OVERVIEW = "overview";

/** One of your games, as an old address needs it. */
export interface OldGame {
  leagueId: string;
  seasonId: string;
  /** You run it. */
  runs: boolean;
  /** Put away: a link that names it still opens it, and it says nothing about where you play now. */
  away?: boolean;
}

const number = (v: string | undefined) => (/^[1-9]\d{0,3}$/.test(v ?? "") ? Number(v) : null);

/** Where `path` (its parts, "/episodes/7" as ["episodes", "7"]) with `league` goes for somebody with `games`; null for nobody signed in. */
export function forwardOld(path: string[], league: string | null, games: OldGame[] | null): string {
  const [page, a, b] = path;
  // The pages that weren't about a game.
  if (page === "account") return games ? paths.settings : paths.start(1);
  if (page === "sign-in") return games ? paths.home : paths.signin();
  if (!games) return paths.signin(`/${page === OLD_OVERVIEW ? "" : path.map(encodeURIComponent).join("/")}${league ? `?league=${encodeURIComponent(league)}` : ""}`);
  if (page === "new-league") return `${paths.home}?start=1`;
  if (page === "reports") return paths.deskReports();

  const named = games.find((g) => g.leagueId === league);
  const on = games.filter((g) => !g.away);
  const season = named?.seasonId ?? (new Set(on.map((g) => g.seasonId)).size === 1 ? on[0].seasonId : null);
  if (!season) return paths.home;
  const game = named ?? (on.length === 1 ? on[0] : null);
  const gamePage = game ? paths.gamePage(season, game.leagueId) : paths.show(season, "games");
  const withGame = (to: string) => (game ? `${to}?game=${encodeURIComponent(game.leagueId)}` : to);

  switch (page) {
    case OLD_OVERVIEW:
      return game ? gamePage : paths.show(season);
    case "episodes": {
      const n = number(a);
      if (!n) return paths.show(season, "episodes");
      // Its results, for whoever ran the game: where a runner puts one right.
      if (b === "research" && games.some((g) => g.seasonId === season && g.runs)) return `${paths.backstage(season, "results")}?ep=${n}`;
      return paths.episode(season, n);
    }
    case "reveal": {
      const n = number(a);
      return n ? paths.reveal(season, n) : paths.show(season);
    }
    case "scoreboard":
      // One player's scores: the two of you side by side (nobody by that id, or you: the game's own page).
      return game && a && a !== "lines" ? paths.gamePage(season, game.leagueId, { who: a }) : gamePage;
    case "lineup":
    case "team":
    case "pick":
      return gamePage;
    case "draft":
      return game ? withGame(paths.showPage(season, "draft")) : gamePage;
    case "waivers":
    case "mid-season":
      return withGame(paths.showPage(season, "waivers"));
    case "research":
      return a === "waivers" ? withGame(paths.showPage(season, "waivers")) : paths.castStats(season);
    case "cast":
      return paths.show(season, "cast");
    case "chat":
      return paths.show(season, "chat");
    case "setup": {
      const runs = game ? game.runs : games.some((g) => g.seasonId === season && g.runs);
      if (!runs) return gamePage;
      return withGame(paths.backstage(season, a === "rules" ? "rules" : undefined));
    }
    case "late-join":
      return paths.show(season);
    default:
      return paths.home;
  }
}
