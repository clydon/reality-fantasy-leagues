"use client";

// Who's up for an award, and whose each of them is, before it's given out. (While it's on, a tap on the same card says who won: night.tsx Tell.)
import { useApp } from "../app";
import { LineUp } from "../award";
import type { Award, Nominee } from "../model";
import { Faces, FitLine, Top } from "../parts";
import { filmsIn, ownersFor } from "./films";

/** Whoever has one of them, standing on it. */
export function useOwners() {
  const { b } = useApp(), x = filmsIn(b);
  return function Owners(n: Nominee, at: "face" | "band" | "box") {
    return x && <span className={`absolute z-10 ${at === "band" ? "right-3 top-1/2 -translate-y-1/2" : "left-2.5 top-2.5"}`}><Faces who={ownersFor(b, x, n)} size={at === "band" ? 32 : 30} max={3} /></span>;
  };
}

export function AwardPage({ a }: { a: Award }) {
  const { b, go, back } = useApp(), x = filmsIn(b)!, top = useOwners();
  const mine = a.nominees.filter((n) => n.films?.some((k) => b.you && x.hands[b.you.id]?.includes(k))).length;
  return (
    <main data-at="award" data-award-page={a.key} className="bal-page mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background">
      <Top back="Back" onBack={() => back("your-ballot")} />
      <div className="flex-none px-4 pb-3"><h1 className="type-title"><FitLine sizes={[50, 46, 42, 38, 34, 30]} two least={26}>{a.called}</FitLine></h1>{a.about && <p className="type-body mt-1.5 text-[#c9d1e0]">{a.about}</p>}</div>
      <div className="min-h-0 flex-1"><LineUp a={a} pays={false} top={top} onTap={(n) => { const k = n.films?.find((y) => x.by.has(y)); if (k) go("film", k); }} /></div>
      <p className="type-small flex h-[60px] flex-none items-center px-4 text-[#c9d1e0]">{!b.you ? "" : !mine ? "None of these is yours." : mine === 1 ? "One of these is yours." : `${mine} of these are yours.`}</p>
    </main>
  );
}
