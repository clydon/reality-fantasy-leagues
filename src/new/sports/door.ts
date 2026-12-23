// Where a sports game and its moves open. Pure: the sheets and the hub's model (lib/hub/channels.ts) share it.
import { paths } from "../routes";

/**
 * A sports game's door (decisions.md 2026-11-30, "A sports game's place"): a link to its team season's own tabs (Tonight, Games) goes
 * to the game's page instead, a move's sheet (`?moves=lineup&game=`) with it (the game page mounts the moves sheet too); a draft room,
 * waivers or the game's page stay as they are.
 */
export function gameDoor(href: string, seasonId: string, leagueId: string): string {
  const u = new URL(href, "https://x");
  const tab = u.pathname.split("/")[3] ?? "";
  if (!u.pathname.startsWith(`/show/${seasonId}`) || !["", "tonight", "games", "episodes", "cast", "chat"].includes(tab)) return href;
  const moves = u.searchParams.get("moves");
  return `${paths.gamePage(seasonId, leagueId)}${moves ? `?moves=${encodeURIComponent(moves)}&game=${encodeURIComponent(leagueId)}` : ""}`;
}

/** A game page's link for a sheet's move lands on the move (`?to=move`: InPlaceQuestions scrolls to it): "Make your picks" opens the
 *  picks, not the page's head (walkthrough round 21: the games started at the screen's foot). Any other link as it is. */
export function toTheMove(href: string, kind: string): string {
  if (kind !== "questions" || !/\/game\/[^/?#]+(\?|$)/.test(href) || /[?&]to=move\b/.test(href)) return href;
  return `${href}${href.includes("?") ? "&" : "?"}to=move`;
}
