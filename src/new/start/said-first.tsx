"use client";

import type { StartSaid } from "../couch/start-game";

/** The question somebody answered before there was a game to ask it in (a show's Games tab), first on its page with their answer on it: it goes in as the game starts. */
export function SaidFirst({ said, onSay }: { said: StartSaid; onSay: (says: StartSaid["says"]) => void }) {
  return (
    <section data-said-first={said.says} aria-label={said.question} className="mb-6">
      <h2 className="type-head text-balance">{said.question}</h2>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {(["yes", "no"] as const).map((v) => (
          <button key={v} type="button" data-say={v} aria-pressed={said.says === v} onClick={() => onSay(v)} className={`nd-press grid h-[60px] place-items-center rounded-[4px] text-num font-extrabold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${said.says === v ? "chosen" : "bg-card text-muted-foreground"}`}>
            {v === "yes" ? "Yes" : "No"}
          </button>
        ))}
      </div>
    </section>
  );
}
