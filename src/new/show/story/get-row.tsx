"use client";

import { CircleHelp } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import type { ShowData } from "../../screens/show-space";
import { openStory } from "./open";

// "What happened in Episode 4" on Tonight (docs/PLAN-story-games.md): the episode's been watched and nobody's asked yet what happened in it. The reveal's own end offers the answers; this is for whoever
// went by it, a row beside what else there is to do, one a game, and gone as soon as any of them are in.

export function StoryGet({ show }: { show: ShowData }) {
  const seasonId = show.header?.seasonId;
  const games = show.readOnly ? [] : (show.play ?? []).filter((g) => g.you && g.toGet && !g.archived);
  if (!seasonId || !games.length) return null;
  return (
    <div className="px-4" data-story-to-get={games.length}>
      {games.map((g) => (
        <button
          key={g.leagueId}
          type="button"
          onClick={() => openStory({ seasonId, leagueId: g.leagueId, episode: g.toGet!.episode, get: true })}
          className="nd-press mt-2 flex min-h-14 w-full items-center gap-3 rounded-[4px] px-3 py-2 text-left outline-[1.5px] -outline-offset-[1.5px] outline-edge"
        >
          <span className="grid size-9 flex-none place-items-center rounded-[8px] bg-secondary" aria-hidden>
            <CircleHelp className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-pretty text-row font-bold">Get {epName(show.words, g.toGet!.episode, "long")}’s answers</b>
            <small className="block text-pretty text-detail text-muted-foreground">{games.length > 1 ? g.name : "What happened, and who guessed it"}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
