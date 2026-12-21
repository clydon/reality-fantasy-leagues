"use client";

// The Games tab after the round (docs/design-round/tonight-r2-intent.md, "The Games tab, after"): the one home for every game card.
// Placement cards lead once a game has ended (OwnPacePlates: the finished games' "You won" cards and own-pace plates); then the tab
// as it is today (each game's card or row, starting and joining, How it works); then what Tonight held, moved here whole: each
// game's night after your last episode (YourNight) and the couch's games you don't play (CouchGames). Merging a game's night into its
// card is the build's work; the mock shows that nothing is lost.

import { OwnPacePlates } from "../../show/pace-plate";
import { CouchGames, YourNight } from "../../show/night";
import { Games } from "../../show/games";
import { useGameDrill } from "../../show/game-sheets";
import { showLabel } from "../../show/react";
import type { Night } from "./parts";

export function GamesAfter({ night }: { night: Night }) {
  const { show } = night;
  const drill = useGameDrill(show);
  const playing = show.games.some((g) => g.yourRole);
  return (
    <div data-direction="games" className="pt-[60px]">
      <header className="px-4 pb-2">
        <p className="type-kicker text-muted-foreground">{showLabel(show)}</p>
        <h1 className="type-section mt-1">Games</h1>
      </header>
      {playing && <OwnPacePlates show={show} />}
      <Games show={show} />
      {playing && <YourNight show={show} open={drill.open} />}
      <CouchGames show={show} open={drill.open} />
      {drill.sheets}
    </div>
  );
}
