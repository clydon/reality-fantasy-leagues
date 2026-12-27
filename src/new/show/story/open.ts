"use client";

import type { GameView } from "../../data";
import { pushPage } from "../../ui/page";

// "What happens next?" opened from anywhere signed in (docs/PLAN-story-games.md): a page over whatever you're on (`?page=story&season=&game=&ep=`), so Back puts it away. Which games ask these is
// noted as they're read (data.ts), so whatever opens a game's questions (questions.tsx openSheet: the strip, a card's chip, the run of moves) opens this page for one of them.

export const STORY_PAGE = "story";
export const STORY_OWNS = ["season", "game", "ep"];

const asks = new Set<string>();
/** Whether one of a game's questions is these. */
export const asksStory = (g: Pick<GameView, "page">) => g.page.questions.some((q) => q.control === "see");
/** Whether these are all it asks: its own page then has them in place of a sheet of questions. */
export const onlyStory = (g: Pick<GameView, "page">) => asksStory(g) && g.page.questions.every((q) => q.control === "see");
/** The games just read: which of them ask these. */
export function noteStories(games: (Pick<GameView, "leagueId" | "page"> | null | undefined)[]) {
  for (const g of games) if (g?.page && asksStory(g)) asks.add(g.leagueId);
}
export const isStory = (leagueId: string) => asks.has(leagueId);

/** The page being opened to get an episode's answers: it asks for them as it comes, once. */
let getting: string | null = null;
export const isGetting = (leagueId: string, episode: number): boolean => getting === `${leagueId}:${episode}`;
export const doneGetting = () => void ((getting = null), (saying = null));

/** One somebody's asked you about that needs more room than a row (a wall of faces): the page opens on it, once. */
let saying: { at: string; id: string } | null = null;
export const sayingFor = (leagueId: string, episode: number): string[] | null => (saying?.at === `${leagueId}:${episode}` ? [saying.id] : null);

/** An episode's page: before you watch it, yours to answer; after, how it went (`get`: and its answers asked for; `say`: one of them, for what you saw). No episode: the one you're up to. */
export function openStory(o: { seasonId: string; leagueId: string; episode?: number | null; get?: boolean; say?: string }) {
  saying = o.say && o.episode ? { at: `${o.leagueId}:${o.episode}`, id: o.say } : null;
  getting = o.get && o.episode ? `${o.leagueId}:${o.episode}` : null;
  pushPage(STORY_PAGE, STORY_OWNS, { season: o.seasonId, game: o.leagueId, ...(o.episode ? { ep: String(o.episode) } : {}) });
}
