"use client";

import { useState, type ReactNode } from "react";
import { epName } from "@/lib/game/show-words";
import { openMoves } from "./moves";
import { stripState, WatchLockSheet } from "./strip";
import { useLockIn, windowEpisode } from "./strip-night";
import type { ShowData } from "./use-show";
import { useOpenWatch } from "./watch-open";

/** Starting to watch an episode along, from anywhere on its show. Episode night (strip-night.ts): watching along is watching, so while your moves for the
 *  episode on air are open it says first that starting locks them (the server's lock; once locked in there's no window, so it just opens). `node`: that
 *  question, to be drawn beside whatever starts it. */
export function useStartWatch(show: ShowData): { start: (n: number) => void; node: ReactNode } {
  const openWatch = useOpenWatch();
  const nightEp = windowEpisode(show);
  const lock = useLockIn(show.header?.seasonId ?? "");
  const [ask, setAsk] = useState<number | null>(null);
  return {
    start: (n) => (nightEp === n && show.upNext?.live ? setAsk(n) : openWatch(n)),
    node: ask != null && (
      <WatchLockSheet
        show={show}
        n={ask}
        open
        onOpenChange={(o) => !o && setAsk(null)}
        onStart={() => {
          const n = ask;
          setAsk(null);
          void lock(n, `Locked in for ${epName(show.words, n)}. Enjoy the episode.`).then(() => openWatch(n));
        }}
        onChange={() => {
          const lead = stripState(show)?.open;
          setAsk(null);
          openMoves(lead?.tab ?? "lineup", lead?.leagueId ?? null);
        }}
      />
    ),
  };
}
