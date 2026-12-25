"use client";

// How a game goes, in three, over its block at Start a game (docs/design-round/game-board-shape.md): what you do, what happens, how it's won (lib/game/game-steps.ts).
import { Num } from "./kit";

export const Steps = ({ of }: { of: readonly string[] }) => (
  <ol data-steps className="mb-2 grid grid-cols-3 gap-px overflow-hidden rounded-[4px] bg-border">
    {of.map((x, i) => (
      <li key={i} className="flex min-h-[62px] flex-col gap-1.5 bg-card px-3 py-2.5 max-[359px]:px-2">
        <Num size={22} className="text-muted-foreground">{i + 1}</Num>
        <b className="text-balance text-row font-bold leading-tight">{x}</b>
      </li>
    ))}
  </ol>
);
