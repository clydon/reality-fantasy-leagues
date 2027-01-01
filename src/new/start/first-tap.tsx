"use client";

// A game whose whole first move is one tap (Who goes home, Who wins, a survival pool): the question and everybody who could be the answer, first on its page, and a tap is your pick and the
// start at once. Start it, at the foot, is for whoever wants to set it up first.
import { useState, type ReactNode } from "react";
import { CrowdPick, isCrowd } from "../show/crowd";
import { Face } from "../show/parts";
import { FitName } from "../ui/fit-line";

export interface TapAnswer {
  /** What's sent for it. */
  id: string;
  says: string;
  photo?: string | null;
  colour?: string | null;
  /** Drawn in place of a face: a team's mark, a number. */
  art?: ReactNode;
}
export function FirstTap({ question, answers, faces, busy, off, spent = false, onTap }: { question: string; answers: TapAnswer[]; /** People, a face each; else a few big buttons. */ faces: boolean; busy: boolean; /** Why it can't start: nothing here takes a tap. */ off: boolean; /** Once it's picked, it's used. */ spent?: boolean; onTap: (a: TapAnswer) => void }) {
  const [tapped, setTapped] = useState<string | null>(null);
  const tap = (a: TapAnswer) => {
    if (busy || off) return;
    setTapped(a.id);
    onTap(a);
  };
  const quiet = (id: string) => (busy && tapped !== id ? "opacity-35" : "");
  const crowd = faces && isCrowd(answers.map((a) => ({ photo: a.photo ?? null })));
  return (
    <section data-first-tap={answers.length} aria-label={question} className="mb-6">
      <h2 className="type-head text-balance">{question}</h2>
      <p role="status" className="mb-2.5 mt-0.5 text-body-small font-semibold text-muted-foreground">{busy && tapped ? "Starting…" : spent ? "Tap one and it’s started. You can’t pick them again." : "Tap one and it’s started"}</p>
      {crowd ? (
        <CrowdPick people={answers.map((a) => ({ id: a.id, name: a.says }))} chosen={tapped ? [tapped] : []} onTap={(id) => tap(answers.find((a) => a.id === id)!)} attrs={(id) => ({ "data-tap": id })} label={question} />
      ) : faces ? (
        <div className={`grid gap-x-1.5 gap-y-2 ${answers.length > 8 ? "grid-cols-5 max-[359px]:grid-cols-4" : "grid-cols-4"}`}>
          {answers.map((a) => (
            <button key={a.id} type="button" data-tap={a.id} aria-label={`Start with ${a.says}`} disabled={off} onClick={() => tap(a)} className={`nd-press flex min-w-0 flex-col items-center gap-1 rounded-[3px] text-center transition-opacity duration-200 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-foreground ${quiet(a.id)}`}>
              <span className="relative block aspect-square w-full overflow-hidden rounded-[3px] bg-card">
                <Face src={a.photo ?? null} name={a.says} className="size-full text-num" />
                {a.colour && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: a.colour }} />}
                {tapped === a.id && <i aria-hidden className="absolute inset-0 rounded-[3px] outline outline-[3px] -outline-offset-[3px] outline-foreground" />}
              </span>
              <span className="w-full text-body-small font-semibold leading-tight"><FitName px={14}>{a.says}</FitName></span>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${answers.length === 2 ? 2 : 3}, minmax(0, 1fr))` }}>
          {answers.map((a) => (
            <button key={a.id} type="button" data-tap={a.id} disabled={off} onClick={() => tap(a)} className={`nd-press flex min-h-[92px] min-w-0 flex-col items-center justify-center gap-2 rounded-[4px] px-1.5 py-2.5 transition-opacity duration-200 disabled:opacity-60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${tapped === a.id ? "chosen" : "bg-card"} ${quiet(a.id)}`}>
              {a.art}
              <b className="text-balance text-center text-body font-bold leading-tight">{a.says}</b>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
