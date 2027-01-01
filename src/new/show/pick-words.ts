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

/** What the strip needs of a due move (moves.ts moveCard's title for `title`). */
export type DueMove = Pick<Move, "kind" | "leagueId" | "episode" | "deadline"> & { title: string };

/**
 * A show's due moves on the strip (PLAN-tonight-a2 part 4; the check's cold read stopped at "Pool Party: pick who stays" and "waivers"):
 * the first thing to do in plain words, and how many more; then, quiet, which game it's for (when you play more than one) and by when:
 * "Replace Kilby · 1 more move" / "Couch Cup · by Tue 8 PM", "Pick who stays" / "Pool Party · by Wed 8 PM". `by`: the lead's
 * deadline as words; `own`: it waits until you start watching; `after`: the episode to reveal first.
 */
export function dueWords(show: Pick<ShowData, "games">, moves: DueMove[], x: { by: string | null; own?: boolean; after?: string | null }): { title: string; line: string | null } {
  const lead = moves.find((m) => m.kind === "draftTurn") ?? moves[0];
  const more = moves.length - 1;
  // A one-episode pick is asked by its own name ("Who goes home?"), which says its game too.
  const asked = pickWords(show, lead);
  const own = asked !== null && !asked.includes(": ");
  const g = show.games.find((y) => y.leagueId === lead.leagueId);
  const game = !own && g && show.games.filter((y) => y.yourRole && !y.archived).length > 1 ? ownName(g) : null;
  const when = x.after ? `after you reveal ${x.after}` : lead.kind === "draftTurn" ? "your pick now" : x.own ? "before you start watching" : x.by ? `by ${x.by}` : null;
  const line = [game, when].filter(Boolean).join(" · ");
  return { title: `${own ? asked : lead.title}${more > 0 ? ` · ${more} more ${more === 1 ? "move" : "moves"}` : ""}`, line: line ? line.charAt(0).toUpperCase() + line.slice(1) : null };
}

/**
 * A due move's words on a sport's strip and in a night's list, in one grammar (BACKLOG 573 (8)): the move as its card says it ("Replace Carter", "Pick who stays"),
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

/**
 * How the moves after the first are said, one line: "Then set your lineup · Lineup League"; past one, how many games and which, and the names add up to the number: "Then 7 more games: Rivals, Called It and 5 others" (two games of
 * one name are two). More than one left in the one game is said of that: "Then 3 more in Called It".
 */
export function thenWords(all: { verb: string; game: string; leagueId?: string }[], first?: string): string | null {
  // (Another move in the game the first is in is no more games.)
  const later = all.filter((r) => !first || r.leagueId !== first), rest = later.length ? later : all;
  if (!rest.length) return null;
  if (rest.length === 1) return `Then ${rest[0].verb.replace(/^./, (c) => c.toLowerCase())}${rest[0].game ? ` · ${rest[0].game}` : ""}`;
  const games = [...new Map(rest.map((r) => [r.leagueId ?? r.game, r.game])).values()];
  if (games.length === 1) return `Then ${rest.length} more${games[0] ? ` in ${games[0]}` : ""}`;
  const names = [...new Set(games.filter(Boolean))], n = games.length;
  if (names.length === n && n <= 3) return `Then ${n} more games: ${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  const said = names.slice(0, n > 2 ? 2 : 1), others = n - said.length;
  return `Then ${n} more games: ${said.join(", ")} and ${others} ${others === 1 ? "other" : "others"}`;
}
