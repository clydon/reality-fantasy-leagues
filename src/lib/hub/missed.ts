// A move that closed with nothing of yours in it, on Home (docs/PLAN-games-due.md): one quiet line where the due one was, until the next opens.
// Nothing yellow and nothing to do. Read from the week's own list of who's in, and only once the couch's read says you're still in the game.
import type { HomeShow, Move, PlayingGame } from "@/new/data";
import { epName, showWords } from "@/lib/game/show-words";
import { missedMove } from "@/lib/game/due-words.js";

export function missedHere(show: Pick<HomeShow, "show" | "games" | "gameNames" | "progress" | "upNext" | "latestAired" | "seenThrough" | "episodeCount">, moves: Pick<Move, "leagueId">[], games: Pick<PlayingGame, "leagueId" | "out" | "life" | "archived">[] | undefined, me: string): { title: string; line: string | null } | null {
  if (!games || show.show.kind === "sport" || show.seenThrough == null) return null;
  const out = show.upNext?.live ? Math.max(show.latestAired, show.upNext.number) : show.latestAired;
  const missed = show.progress.filter((p) => {
    const g = games.find((x) => x.leagueId === p.leagueId);
    return p.episode <= out && p.episode > show.seenThrough! && p.people.some((y) => y.userId === me && !y.done) && !moves.some((m) => m.leagueId === p.leagueId) && !!g && !g.out && !g.archived && g.life !== "end" && g.life !== "draft";
  });
  if (!missed.length) return null;
  const ep = missed[0].episode;
  // (A game that guesses for whoever forgets: something did go in, and it says what.)
  const guessed = missed.every((p) => p.people.some((y) => y.userId === me && y.guessed));
  // Which game, by its own name: with three of them "No pick" alone read as all three.
  const name = missed.length === 1 ? (show.games.find((g) => g.leagueId === missed[0].leagueId)?.name?.trim() ?? "") : "";
  const last = !!show.episodeCount && ep >= show.episodeCount;
  return {
    title: missed.length > 1 ? (guessed ? `We guessed for you in ${missed.length} games` : `Nothing went in for ${missed.length} games`) : ((t) => (name ? `${name}: ${t.replace(/^N/, "n").replace(/^We/, "we")}` : t))(missedMove({ kind: missed[0].label === "picked" ? "pick" : "lineup", ep: epName(showWords(show.show.terms, show.gameNames), ep, "short"), guessed }).title),
    line: last ? null : "The next opens after its results",
  };
}
