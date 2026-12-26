"use client";

import { countsAgain } from "@/lib/game/scoring-words";
import type { PointsDraft } from "@/lib/game/scoring-worth";
import { gamePoints } from "../data";
import { toast } from "../ui/toast";

// A game's points, saved and said with the way back: the one way, from its Scoring page (scoring-change.tsx) and from its settings (manage/points.ts), so the two can never disagree.

/** How long the toast's Undo is up: as long as everybody else waits to be told. */
const UNDO_MS = 9_000;

/** `told`: somebody else is in it, and is told; `counted`: an episode's been scored, so every one (`part`: "week") is counted again. `after`: read again once it's in; `landed`: then, before
 *  it's said. */
export async function savePoints(leagueId: string, draft: PointsDraft, o: { keep?: { name?: string; into?: string }; told: boolean; counted: boolean; part: string; after: () => Promise<unknown>; landed?: () => void }): Promise<void> {
  const r = await gamePoints.save(leagueId, draft, o.keep);
  await o.after();
  o.landed?.();
  const said = r.named ? `Saved as ${r.named}` : "Saved";
  if (!r.batch) return toast(said);
  toast(`${said}. ${o.counted ? countsAgain(o.part) : o.told ? "Everybody’s told in a moment" : "The game’s on them now"}`, {
    ms: UNDO_MS,
    undo: async () => {
      try {
        await gamePoints.undo(leagueId, r.batch!);
        await o.after();
        toast(o.told ? "Undone. Nobody was told" : "Undone");
      } catch (e) {
        toast.quiet((e as Error).message);
      }
    },
  });
}
