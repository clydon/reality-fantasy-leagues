"use client";

// The Games tab after the round (docs/design-round/tonight-r2-intent.md, "The Games tab, after"): the one home for every game card.
// The round drew each game's night under the tab as it was; the build merged the two (docs/PLAN-tonight-a2.md part 3), so this is the
// real tab.

import { Games } from "../../show/games";
import { showLabel } from "../../show/react";
import type { Night } from "./parts";

export function GamesAfter({ night }: { night: Night }) {
  const { show } = night;
  return (
    <div data-direction="games" className="pt-[60px]">
      <header className="px-4 pb-2">
        <p className="type-kicker text-muted-foreground">{showLabel(show)}</p>
        <h1 className="type-section mt-1">Games</h1>
      </header>
      <Games show={show} />
    </div>
  );
}
