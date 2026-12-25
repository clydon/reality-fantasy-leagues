"use client";

// The board round, to tap through (scripts/dev-test/board-lab.js try): a bar that says which game's settings, or which of the pickers, and under it the screen itself. What
// a tap changes is the catalogue's own answer (start-gallery's setControl and applyChange), so a game can only be set to what it can really have.
import { useState } from "react";
import { GAMES } from "./games";
import type { World } from "./kit";
import { Night, Settings, Tonight } from "./lab";
import { CardUp, Deck, Dial, Wall } from "./picker";

const PICKERS: [string, string][] = [["a", "A. Your game picker"], ["b", "B. The wall"], ["c", "C. One at a time"]];

function Picker({ which, sport, world }: { which: string; sport: boolean; world: World }) {
  const [up, setUp] = useState<string | null>(null);
  return (
    <Tonight world={world} sport={sport}>
      {up ? (
        <div className="contents" onClick={(e) => (e.target as HTMLElement).closest("[aria-label=Close], [data-go]") && setUp(null)}>
          <CardUp id={up}>{up === "draft" && <Night sport={sport} />}</CardUp>
        </div>
      ) : which === "a" ? (
        <Dial />
      ) : which === "c" ? (
        <Deck />
      ) : (
        <Wall onPick={setUp} />
      )}
    </Tonight>
  );
}

export function TryBoard({ world }: { world: World }) {
  const [at, setAt] = useState("set-league");
  const [kind, a, b] = at.split("-");
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className="flex h-[54px] flex-none items-center gap-2.5 border-b border-border bg-plate px-3">
        <select aria-label="What to look at" value={at} onChange={(e) => setAt(e.target.value)} className="h-10 min-w-0 flex-1 rounded-[3px] bg-background px-2.5 text-body font-semibold">
          <optgroup label="What we’re playing, on a football game">
            {PICKERS.map(([id, n]) => <option key={id} value={`pick-${id}-sport`}>{n}</option>)}
          </optgroup>
          <optgroup label="What we’re playing, on an episode">
            {PICKERS.map(([id, n]) => <option key={id} value={`pick-${id}-show`}>{n}</option>)}
          </optgroup>
          <optgroup label="Settings">
            {GAMES.map((g) => <option key={g.id} value={`set-${g.id}`}>{g.name}{g.sport ? " (NFL)" : ""}</option>)}
          </optgroup>
        </select>
      </div>
      <div key={at} data-try className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden [transform:translateZ(0)]">
        {kind === "pick" ? <Picker which={a} sport={b === "sport"} world={world} /> : <Settings world={world} id={a} live />}
      </div>
    </div>
  );
}
