"use client";

// The friend who never does sports (docs/design-round/league-games-spec.md): what she's sent, the one thing she does, how she hears who won, and that nothing
// of the league is left on her phone afterwards. The Super Bowl's teams and scores here are made up.

import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { Btn } from "../../ui/parts";
import { toast } from "../../ui/toast";
import { gameOf, personOf, type World } from "./model";
import { Fields, Mark, Seat, Seats } from "./parts";
import { Posters } from "./places";

export const STEPS = ["sent", "opens", "in", "wins", "after"] as const;
export type Step = (typeof STEPS)[number];
/** Whose square is whose, the same every time; hers are the ones she takes. */
const owner = (i: number): string | null => {
  const n = (i * 37 + 11) % 100;
  return n < 22 ? "riley" : n < 44 ? "mo" : n < 62 ? "sam" : n < 80 ? "you" : null;
};
const HERS = Array.from({ length: 100 }, (_, i) => i).filter((i) => owner(i) === null).slice(0, 10);

function Grid({ w, hers, hit }: { w: World; hers: boolean; hit?: number[] }) {
  return (
    <div className="grid grid-cols-10 gap-[3px]" role="img" aria-label={hers ? "A hundred squares, ten of them yours" : "A hundred squares, twenty of them free"}>
      {Array.from({ length: 100 }, (_, i) => {
        const mine = hers && HERS.includes(i);
        const who = mine ? "casey" : owner(i);
        const won = hit?.includes(i);
        return (
          <span key={i} className={`relative grid aspect-square place-items-center overflow-hidden rounded-[2px] ${who ? "" : "bg-foreground/[0.08]"} ${hit && !won ? "opacity-35" : ""}`} style={{ outline: mine ? "2px solid #fff" : undefined, outlineOffset: -1 }}>
            {who && <Seat p={{ ...personOf(w, who), you: undefined }} size={32} className="!size-full !rounded-none" />}
          </span>
        );
      })}
    </div>
  );
}
const Bar = ({ children, onBack }: { children?: string; onBack?: () => void }) => (
  <header className="flex h-14 items-center px-2.5">
    {onBack && (
      <button type="button" data-back onClick={onBack} className="flex h-11 items-center gap-0.5 pr-3 text-row font-semibold">
        <ChevronLeft className="size-5" aria-hidden />
        {children}
      </button>
    )}
  </header>
);

export function Joiner({ w: ours, step, onStep }: { w: World; step: Step; onStep: (s: Step) => void }) {
  const [done, setDone] = useState(false);
  // Her phone: the ring's hers.
  const hers = (p: World["people"][number]) => ({ ...p, you: p.id === "casey" ? (true as const) : undefined });
  // She's asked on the Friday.
  const w: World = { ...ours, people: ours.people.map(hers), watching: ours.watching.map(hers), now: step === "sent" || step === "opens" || step === "in" ? "2027-02-12T17:12:00-05:00" : ours.now };
  const n = w.nights[0];
  const g = gameOf(w, n.game);
  const [a, h] = [w.teams[g.away], w.teams[g.home]];
  if (step === "sent")
    return (
      <div data-joiner="sent" className="px-4 pb-10">
        <Bar />
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <Seat p={personOf(w, "riley")} size={40} />
          <b className="text-body">Riley</b>
        </div>
        <p className="mt-6 text-center text-detail text-muted-foreground">Friday 5:12 PM</p>
        <p className="mt-3 w-fit max-w-[280px] rounded-[14px] rounded-bl-[4px] bg-secondary px-3.5 py-2.5 text-body">We’re all here Sunday for the Super Bowl. Take some squares?</p>
        <button type="button" data-open-link onClick={() => onStep("opens")} className="nd-press mt-2 block w-[290px] overflow-hidden rounded-[14px] rounded-bl-[4px] bg-secondary text-left">
          <Fields w={w} g={g} n={n} size="card" />
          <span className="block px-3.5 py-3">
            <b className="type-row block">Squares for the Super Bowl</b>
            <span className="mt-0.5 block text-detail text-muted-foreground">gameyourshow.com</span>
          </span>
        </button>
      </div>
    );
  if (step === "opens" || step === "in")
    return (
      <div data-joiner={step} className="pb-10">
        <h1 className="type-section px-4 pb-4 pt-6">Super Bowl</h1>
        <Fields w={w} g={g} n={n} size="card" said />
        <div className="px-4">
          <p className="mt-4 flex items-center gap-2.5">
            <Seats w={w} ids={step === "in" ? ["casey", "riley", "mo", "sam", "you"] : ["riley", "mo", "sam", "you"]} size={26} max={5} />
            <span className="text-body-small text-muted-foreground">{step === "in" ? "Five of you are in" : "Riley and three more. 20 squares left"}</span>
          </p>
          <h2 className="type-head mt-5">{step === "in" ? "These ten are yours" : "You win if the score lands on your square"}</h2>
          <div className="mt-3">
            <Grid w={w} hers={step === "in"} />
          </div>
          {step === "opens" ? (
            <Btn tone="must" wide data-ten className="mt-5" onClick={() => (onStep("in"), toast("Ten squares are yours", { undo: () => onStep("opens") }))}>
              Give me ten squares
            </Btn>
          ) : (
            <p className="mt-5 text-body text-muted-foreground">We’ll tell you if one of them wins.</p>
          )}
        </div>
      </div>
    );
  if (step === "wins")
    return (
      <div data-joiner="wins" className="relative grid min-h-dvh content-start gap-4 bg-[linear-gradient(180deg,#141b2b,#06080c)] px-4 pt-20">
        <p className="text-center">
          {/* eslint-disable-next-line design-system/no-hand-typed-size -- the phone's own clock, not ours */}
          <b className="block text-[64px] font-semibold leading-none tracking-tight">8:04</b>
          <span className="mt-2 block text-row text-muted-foreground">Sunday, February 14</span>
        </p>
        <button type="button" data-push onClick={() => onStep("after")} className="nd-press mt-6 flex items-center gap-3 rounded-[16px] bg-foreground/[0.12] p-3.5 text-left">
          <Seat p={personOf(w, "casey")} size={38} />
          <span className="min-w-0 flex-1">
            <b className="block text-row">Your square won the half</b>
            <span className="block text-body-small text-foreground/80">{`${a.short} 14, ${h.short} 10`}</span>
          </span>
        </button>
      </div>
    );
  return (
    <div data-joiner="after" className="px-4 pb-10">
      <h1 className="type-section pt-6">Home</h1>
      <div className="-mx-4 mt-1">
        <Posters />
      </div>
      {!done && (
        <div data-after className="mt-4 rounded-[4px] bg-card px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <Mark t={a} />
            <Mark t={h} />
            <b className="type-head min-w-0 flex-1">You won the half, Mo won the game</b>
          </div>
          <p className="mt-2 flex items-center gap-2 text-body-small text-muted-foreground">
            <Seats w={w} ids={["casey", "mo", "riley"]} size={20} max={5} />
            {`Squares, Super Bowl. ${a.short} 24, ${h.short} 27`}
          </p>
          <button type="button" data-put-away onClick={() => setDone(true)} className="nd-press -mb-1 mt-1 flex h-11 items-center text-body-small font-bold underline underline-offset-[3px]">
            Put it away
          </button>
        </div>
      )}
    </div>
  );
}
