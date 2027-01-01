"use client";

import type { ReactNode } from "react";
import { epTitle } from "@/lib/game/show-words";
import { twistWhy } from "@/lib/game/move-words";
import { lockTime } from "../clock";
import { useLeagueTwist } from "../data";
import type { ShowData } from "../screens/show-space";
import { Sheet } from "../ui/sheet";
import { TwistChooser } from "./game-page-parts";
import { episodeTimes } from "./league-moments";

/** The top scorer's twist as a step of the moves run (lane 7 part 19): the page's own chooser in a sheet over the screen you're on, why
 *  it's yours and by when under the title. Nothing until the read says it's yours to choose. */
export function TwistSheet({ show, leagueId, game, bar, onClose }: { show: ShowData; leagueId: string; game: string; bar?: ReactNode; onClose: () => void }) {
  const t = useLeagueTwist(leagueId, true).data;
  const g = show.play?.find((x) => x.leagueId === leagueId);
  const n = t?.next;
  if (!t || !n?.youChoose || !g) return null;
  const by = n.closesAt ? lockTime(Date.parse(n.closesAt)) : null;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={`${epTitle(show.words, n.episode, "short")}'s twist`} subtitle={[game, by && `by ${by}`].filter(Boolean).join(" · ")}>
      {bar && <div className="-mx-4">{bar}</div>}
      <div data-twist-sheet className="pb-4">
        <p className="text-row">
          <b>{twistWhy(t.twist, n.episode - 1, null, n.tied)}, so you choose.</b> <span className="text-muted-foreground">It counts for everyone, you too.</span>
        </p>
        <TwistChooser leagueId={leagueId} t={t} words={show.words} inPanel times={episodeTimes(show, g)} onDone={onClose} />
        {by && <p className="mt-2 text-detail text-muted-foreground">No choice by {by}: {t.twist.fallback && t.twist.fallback !== "none" ? (t.twist.of.find((o) => o.id === t.twist.fallback)?.name.toLowerCase() ?? "no twist") : "no twist"}.</p>}
      </div>
    </Sheet>
  );
}
