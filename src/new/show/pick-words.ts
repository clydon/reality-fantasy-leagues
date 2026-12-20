// The strip's words for a pick when another pick game is on for the same episode (BACKLOG 240). Pure, beside the strip
// (src/new/show/strip.tsx), so tests/strip-pick-words.test.js can load it.
import type { Move } from "../data";
import type { ShowData } from "../screens/show-space";
import { kindOf } from "@/lib/game/spans";
import { ownName } from "../games";

/**
 * A pick's words when another game on the show asks the same of that episode (BACKLOG 240, the user's yes, 2026-11-21), so "Pick who
 * survives" isn't read as the one-episode game "Who survives?" beside it: a longer game by the name the Games tab gives it ("Survival
 * Pool: pick who survives"); a one-episode game by its own ("Who goes home?"). Null when the pick is the only one (the strip's words
 * as they were).
 */
export function pickWords(show: Pick<ShowData, "games">, m: Pick<Move, "kind" | "leagueId" | "episode">): string | null {
  if (m.kind !== "pick") return null;
  const on = (g: ShowData["games"][number]) => !g.archived && (!g.span || m.episode == null || (g.span.from <= m.episode && g.span.to >= m.episode));
  const picks = show.games.filter((g) => g.gameType === "pickem" && on(g));
  const mine = picks.find((g) => g.leagueId === m.leagueId);
  if (!mine || picks.length < 2) return null;
  const oneEpisode = (g: ShowData["games"][number]) => !!g.span && g.span.from === g.span.to;
  // A one-episode game's own name, without the episode it was named for (night.tsx quickName's rule).
  if (oneEpisode(mine)) return kindOf(mine.name).replace(/[\s·]*\b(ep|episode)\s*\d+$/i, "");
  // A longer game by its own name (one name a game).
  return `${ownName(mine)}: pick who survives`;
}

/**
 * A due move's words on the strip, in one grammar (BACKLOG 573 (8)): the move as its card says it ("Replace Carter", "Pick who stays"),
 * and, when you play more than one game on the show, the game first by its own name ("Couch Cup: replace Carter"), so a move never
 * leaves you guessing which game it's for. A pick beside another pick game keeps pickWords' own form.
 */
export function moveWords(show: Pick<ShowData, "games">, m: Pick<Move, "kind" | "leagueId" | "episode">, base: string): string {
  const pick = pickWords(show, m);
  if (pick) return pick;
  if (show.games.filter((g) => g.yourRole && !g.archived).length < 2) return base;
  const g = show.games.find((x) => x.leagueId === m.leagueId);
  return g ? `${ownName(g)}: ${base.charAt(0).toLowerCase()}${base.slice(1)}` : base;
}
