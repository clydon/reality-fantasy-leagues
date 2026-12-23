"use client";

// Tonight A 2.0's one action (docs/design-round/tonight-a2/frame-shape.md): right after Due, the one watching move the night asks, in
// the first form that applies. Results in past your mark ("Seen it?", seen-it.tsx), or a watcher's episode just aired. An episode for
// you: the Start card's actions, its Before you watch first. Else the old progress control's action: the behind question, Reveal or
// I watched, and Watch along as A 2.0's quiet row. Then a reveal you left early. Every sheet they open is today's.
import type { ShowData } from "../../screens/show-space";
import { LeftRevealRow } from "../reveal";
import { SeenItCard } from "../seen-it";
import { StartCard, type StartSit } from "../start-card";
import { ProgressControl } from "../progress";

export function TonightAction({ show, sit }: { show: ShowData; sit: StartSit | null }) {
  const playing = show.games.some((g) => g.yourRole);
  return (
    <div data-tonight-action>
      {/* With a way in, the question is under its button (start-card.tsx). */}
      {!sit && <SeenItCard show={show} play />}
      {!sit && !playing && <SeenItCard show={show} />}
      {sit ? <StartCard show={show} sit={sit} bare /> : <ProgressControl show={show} actionsOnly />}
      <LeftRevealRow show={show} />
    </div>
  );
}
