"use client";

import type { StartSaid } from "../couch/start-game";
import { useHome } from "../data";
import { Choices } from "../show/story/choices";

/** The question somebody answered before there was a game to ask it in (a show's Games tab), first on its page with their own face on what they said: it goes in as the game starts. */
export function SaidFirst({ said, onSay }: { said: StartSaid; onSay: (says: StartSaid["says"]) => void }) {
  const you = useHome().data?.user;
  return (
    <section data-said-first={said.says} aria-label={said.question} className="mb-6">
      <h2 className="type-head text-balance">{said.question}</h2>
      <p className="mt-0.5 text-body-small text-muted-foreground">Your guess for Episode {said.episode}</p>
      <div className="mt-2.5">
        <Choices item={{ id: "said", question: said.question, shape: null, choices: said.options }} on={[said.says]} me={you ? { playerId: you.id, userId: you.id, name: you.name } : null} onPick={onSay} />
      </div>
    </section>
  );
}
