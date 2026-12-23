"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Bet, Episode, LeagueState } from "@/lib/game/types";
import StateLogic from "@/lib/game/state-logic.js";
import { useLeagueStore, useCanManage, useMyPlayerId } from "@/lib/store";
import { useMutate } from "@/lib/use-mutate";
import { api } from "@/lib/api";
import { BottomSheet, SheetAction } from "@/components/ui/bottom-sheet";
import { MoreButton } from "@/components/setup/settings-ui";
import { ActButton } from "@/components/ui/act-ui";
import { EditPredictionSheet, GuessLine, QuestionLine } from "@/components/predictions/prediction-ui";
import { cn } from "cn";

// One prediction on an episode's page: the question, everyone's guess on a line each with how it
// went. Its ⋯ sheet has the commissioner's tools -- grade the guesses (✓ / ✕ in place), edit the
// question or points, remove it -- or, for whoever
// asked it, Remove until a second guess is in. PROPOSING happens on the upcoming episode's page
// (propose-prediction.tsx) and GUESSING on Overview (bet-card.tsx): this never creates either.
export function EpisodeBetRow({ ep, bet, state }: { ep: Episode; bet: Bet; state: LeagueState }) {
  const [grading, setGrading] = useState(false);
  const [sheet, setSheet] = useState<null | "menu" | "edit">(null);
  const [showMisses, setShowMisses] = useState(false);

  const leagueId = useLeagueStore((s) => s.leagueId);
  const canManage = useCanManage();
  const myPlayerId = useMyPlayerId();
  const mutate = useMutate();

  const isCreator = !!myPlayerId && bet.createdByPlayerId === myPlayerId;
  const creatorCanDelete = isCreator && (bet.predictions || []).length < 2;
  const hasMenu = canManage || creatorCanDelete;

  async function remove() {
    setSheet(null);
    await mutate(
      (s) => StateLogic.removeBet(s, ep.id, bet.id),
      () => api.removeBet(leagueId!, ep.id, bet.id)
    );
  }

  async function grade(predId: string, value: boolean) {
    await mutate(
      (s) => StateLogic.setBetPredictionCorrect(s, ep.id, bet.id, predId, value),
      () => api.setBetPredictionCorrect(leagueId!, ep.id, bet.id, predId, value)
    );
  }

  const ungraded = (bet.predictions || []).filter((p) => p.correct === null || p.correct === undefined);

  async function removeGuess(predId: string) {
    await mutate(
      (s) => StateLogic.removeBetPrediction(s, ep.id, bet.id, predId),
      () => api.removeBetPrediction(leagueId!, ep.id, bet.id, predId)
    );
  }

  const guesses = bet.predictions || [];
  // Once it's graded, just the winners and their answers; everyone else's behind a chevron. Ungraded,
  // or while the commissioner grades, every guess shows.
  const graded = guesses.some((p) => p.correct === true || p.correct === false);
  const collapsible = graded && !grading;
  const misses = collapsible ? guesses.filter((p) => p.correct !== true) : [];
  const shown = collapsible && !showMisses ? guesses.filter((p) => p.correct === true) : guesses;

  return (
    <div className="flex flex-col gap-1.5 py-3">
      <QuestionLine
        bet={bet}
        ep={ep}
        state={state}
        action={hasMenu && !grading ? <MoreButton label="Prediction actions" onClick={() => setSheet("menu")} className="-my-1.5 -mr-2" /> : undefined}
      />

      <ul className="flex flex-col">
        {shown.map((pred) => (
          <GuessLine
            key={pred.id}
            state={state}
            pred={pred}
            bet={bet}
            grading={grading && canManage}
            onGrade={(v) => grade(pred.id, v)}
            onRemove={() => removeGuess(pred.id)}
          />
        ))}
      </ul>
      {collapsible && !guesses.some((p) => p.correct === true) && !showMisses && <p className="text-[14px] text-muted-foreground">Nobody got it.</p>}
      {misses.length > 0 && (
        <button
          type="button"
          className="-ml-1 flex min-h-11 items-center gap-1 self-start pr-2 text-[14px] font-semibold text-muted-foreground hover:text-foreground"
          onClick={() => setShowMisses((v) => !v)}
          aria-expanded={showMisses}
        >
          <ChevronDown className={cn("size-[18px] transition-transform", showMisses && "rotate-180")} aria-hidden />
          {showMisses ? "Hide" : "Show"} {misses.length} other guess{misses.length === 1 ? "" : "es"}
        </button>
      )}
      {guesses.length === 0 && <p className="text-[14px] text-muted-foreground">No guesses.</p>}
      {guesses.length === 1 && <p className="text-[13px] text-muted-foreground">Only one guess, so it doesn&rsquo;t pay out.</p>}

      {/* The commissioner's nudge that guesses are waiting, once the episode has results -- opens grading
          in place. (Before then it's still in the ⋯ sheet.) */}
      {canManage && !grading && ungraded.length > 0 && StateLogic.episodeHasResults(ep) && (
        <ActButton className="mt-1 self-start" onClick={() => setGrading(true)}>
          Grade {ungraded.length} guess{ungraded.length === 1 ? "" : "es"}
        </ActButton>
      )}
      {grading && canManage && (
        <div className="mt-1 flex flex-col gap-3">
          <ActButton className="self-start" onClick={() => setGrading(false)}>
            Done grading
          </ActButton>
        </div>
      )}

      <BottomSheet
        open={sheet === "menu"}
        onOpenChange={(o) => !o && setSheet(null)}
        title="Prediction"
        description={canManage ? undefined : "Until a second person guesses"}
      >
        {canManage && guesses.length > 0 && (
          <SheetAction
            onClick={() => {
              setSheet(null);
              setGrading(true);
            }}
            detail={ungraded.length > 0 ? `${ungraded.length} to grade` : undefined}
          >
            Grade guesses
          </SheetAction>
        )}
        {canManage && <SheetAction onClick={() => setSheet("edit")}>Edit question or points</SheetAction>}
        <SheetAction danger onClick={remove}>
          Remove prediction
        </SheetAction>
      </BottomSheet>
      {sheet === "edit" && <EditPredictionSheet ep={ep} bet={bet} onClose={() => setSheet(null)} />}
    </div>
  );
}
