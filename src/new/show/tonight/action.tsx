"use client";

// Tonight A 2.0's one action (docs/design-round/tonight-a2/frame-shape.md): right after Due, the one watching move the night asks, in
// the first form that applies. An episode for you: the Start card's actions (Watch it, then having seen it: "Seen it?" where its results just
// landed, seen-it.tsx), its Before you watch after them. Else the old progress control's action: Watch and I've seen it at your own pace, and
// Watch along as A 2.0's quiet row. Then a reveal you left early, and who you've got in it, head to head. Every sheet they open is today's.
import type { ShowData } from "../../screens/show-space";
import { LeftRevealRow } from "../reveal";
import { StartCard, type StartSit } from "../start-card";
import { ProgressControl } from "../progress";
import { TonightDuels } from "../matchup/small";

export function TonightAction({ show, sit }: { show: ShowData; sit: StartSit | null }) {
  return (
    <div data-tonight-action>
      {sit ? <StartCard show={show} sit={sit} bare /> : <ProgressControl show={show} actionsOnly />}
      <LeftRevealRow show={show} />
      <TonightDuels show={show} />
    </div>
  );
}
