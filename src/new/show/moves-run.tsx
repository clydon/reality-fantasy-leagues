"use client";

import { useEffect, useRef } from "react";
import { glanceOf } from "@/lib/game/glance";
import { epName } from "@/lib/game/show-words";
import type { GameView } from "../data";
import type { ShowData } from "../screens/show-space";
import { toast } from "../ui/toast";
import { closeCalls, openCall } from "./calls";
import { closeMoves, openMove } from "./moves";
import { RunBar, runBack, runClosed, runOn, runSaved, setRun, setRunClosers, stillMaking, useRun } from "./moves-run-store";
import { closeQuestions, openSheet } from "./questions";
import { askAfterSave } from "./remind";
import { OwnPick } from "./replace/host";
import { usePickAsk } from "./replace/open";
import { TwistSheet } from "./twist-sheet";

// The moves run's host (moves-run-store.tsx says what a run is): on the show's screens, it opens each step's sheet, holds the gap between
// two, and says how the run ended.
// (Read when called, never as the module loads: these modules import each other, so one may not have finished loading yet.)
setRunClosers({ moves: () => closeMoves(), questions: () => closeQuestions(), calls: () => closeCalls() });

/** On a game's own page: its move made there brings the next game's; taken back, that goes. Read from the game as it stands, so every way of
 *  making it on the page counts. A move that only closed (it aired, you said you'd started) brings nothing. */
export function usePageRun(show: ShowData, g: GameView) {
  const making = show.header?.show.kind !== "sport" && !show.readOnly && stillMaking(show, g);
  const was = useRef(making);
  // Somebody new is picked in a sheet over the page, which stays up for them to look, or change it: the next game's waits till that's closed (2026-12-25: it
  // came up over "Kilby's in for Brady" and its Done).
  const { ask, open } = usePickAsk();
  const picking = open && ask?.leagueId === g.leagueId;
  useEffect(() => {
    if (picking || was.current === making) return;
    was.current = making;
    if (making) return runBack(g.leagueId);
    if (glanceOf(g, { next: show.upNext?.number ?? null }).now.state !== "locked" && g.pick?.open !== false) runOn(show, g.leagueId);
  }, [making, picking, show, g]);
}

/** The run's host on the show's screens: opens each step's sheet, holds the gap, and says how it ended. */
export function MovesRun({ show }: { show: ShowData }) {
  const r = useRun();
  const seasonId = show.header?.seasonId ?? "";
  const step = r && r.phase === "open" ? r.steps[r.at] : null;
  const couchId = show.couch?.id ?? null;
  const solo = show.solo;
  useEffect(() => {
    if (!step) return;
    if (step.kind === "lineup") openMove("lineup", step.leagueId);
    else if (step.kind === "pick") openMove("pool", step.leagueId);
    else if (step.kind === "questions") openSheet({ seasonId, leagueId: step.leagueId, episode: null, game: step.game, finale: step.finale });
    else if (step.kind === "calls") openCall({ seasonId, couchId, episode: step.episode ?? 1, label: step.game, solo });
    // (A replacement's sheet is drawn below.)
    // Opened once a step: its own identity is the run's place.
  }, [step, seasonId, couchId, solo]);
  // The end: what's still to do (each step skipped), else All set, on the screen the run started from. (Counted from the run, not the
  // show's read: that one lands a moment after the last save.)
  useEffect(() => {
    if (r?.phase !== "end") return;
    const ep = r.ep != null ? epName(show.words, r.ep, "short") : null;
    toast(r.skipped ? `Saved · ${r.skipped} still to do` : ep ? `All set for ${ep}` : "All set");
    // Done, and a reminder makes sense now: asked about once (remind.tsx says when it isn't).
    if (!r.skipped) askAfterSave(r.steps.map((s) => s.kind), ep ? `All set for ${ep}` : "All set");
    setRun(null);
  }, [r?.phase, r?.ep, r?.skipped, r?.steps, show.words]);
  return (
    <>
      {r?.phase === "gap" && <div data-run-gap aria-hidden className="fixed inset-0 z-[90]" />}
      {/* Picked, it's a step of the run that's been made; with a place still empty, one to come back to. */}
      {step?.kind === "pickup" && <OwnPick key={step.key} show={show} seasonId={seasonId} leagueId={step.leagueId} bar={<RunBar sheet="pickup" />} onClose={(left, made) => (made && runSaved(left > 0), runClosed("pickup"))} />}
      {step?.kind === "twist" && <TwistSheet key={step.key} show={show} leagueId={step.leagueId} game={step.game} bar={<RunBar sheet="twist" />} onClose={() => runClosed("twist")} />}
    </>
  );
}
