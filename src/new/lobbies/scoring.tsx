"use client";

// How a lobby played for fantasy points is scored (the owner, 2026-12-28: "Also somewhere show the scoring"): the few ways that come up most, seen without a tap, and all of them a tap away in the app's own bars
// (../show/scoring-page.tsx MomentBars). The season's own points, as they are for anybody who starts a game on it.
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { LobbyScoring } from "@/lib/lobbies";
import { MomentBars } from "../show/scoring-page";
import { Sheet } from "../ui/sheet";

const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;

export function AllScoring({ of, open, onOpenChange }: { of: LobbyScoring; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="How you score" subtitle="Fantasy points, for what each of yours does in the episode">
      <div data-all-scoring={of.moments.length}>
        <MomentBars moments={of.moments} inset={false} />
      </div>
    </Sheet>
  );
}

export function HowYouScore({ of, className = "" }: { of: LobbyScoring; className?: string }) {
  const [open, setOpen] = useState(false);
  if (!of.moments.length) return null;
  return (
    <section data-how-you-score={of.most.length} className={`relative px-4 ${className}`}>
      <ul aria-label="How you score" className="flex flex-wrap gap-1.5">
        {of.most.map((m) => (
          <li key={m.short} className="flex h-9 items-center gap-2 rounded-[3px] bg-[#1b2233] pl-2.5 pr-2 text-body-small font-bold">
            {m.short}
            <b className="type-num text-good" style={{ fontSize: 19 }}>
              {signed(m.points)}
            </b>
          </li>
        ))}
        <li>
          <button type="button" data-scoring-open onClick={() => setOpen(true)} className="nd-press relative flex h-9 items-center gap-0.5 px-1.5 text-body-small font-bold underline underline-offset-[3px] after:absolute after:-inset-1.5 focus-visible:outline-2 focus-visible:outline-foreground">
            All scoring
            <ChevronRight className="size-4" strokeWidth={2.5} aria-hidden />
          </button>
        </li>
      </ul>
      <AllScoring of={of} open={open} onOpenChange={setOpen} />
    </section>
  );
}

/** The app's small ?, beside a title. */
export function ScoringAsk({ of }: { of: LobbyScoring }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-scoring-open aria-label="How you score" onClick={() => setOpen(true)} className="nd-press relative grid size-7 flex-none place-items-center rounded-full bg-foreground/15 text-body font-bold after:absolute after:-inset-2 focus-visible:outline-2 focus-visible:outline-foreground">
        ?
      </button>
      <AllScoring of={of} open={open} onOpenChange={setOpen} />
    </>
  );
}
