"use client";

// Who you're rooting for, once it's on (docs/PLAN-guests.md, "Who you're rooting for"): your side by your name in the talk, and confetti on your own phone when
// it's yours that scored. The talk is made up. Local development only.
import { Send } from "lucide-react";
import type { Side } from "../../sports/live-strip";
import { CHEERS } from "./board";
import { Pet } from "./pet";
import { inkOf } from "../../games";
import { usePersonColour } from "../../ui/bars";
import { seeded, type Guest } from "./night";

/** Theirs in three letters on their colour; nobody's has nothing. */
export const SideTag = ({ side }: { side: Side | null }) =>
  side ? (
    <span className="rounded-[2px] px-1 text-badge font-bold leading-[15px] text-white" style={{ background: `color-mix(in oklab, #${side.color} 78%, #7f96c8)` }}>
      {side.abbr}
    </span>
  ) : null;

const SAID: [who: number, text: string][] = [[1, "Third and one. They’re running it"], [3, "Everybody in the building knows it"], [5, "NO"], [2, "Untouched!!"], [4, "I had that. I HAD that"]];
export function RootTalk({ room, sides }: { room: Guest[]; sides: Side[] }) {
  const others = room.filter((g) => !g.you);
  return (
    <ol className="absolute inset-0 flex flex-col justify-end gap-1.5 overflow-hidden px-3 pb-2">
      {SAID.map(([w, text], i) => {
        const g = others[(w - 1) % others.length];
        return <Line key={i} g={g} text={text} side={i === 3 ? null : sides[g.side]} />;
      })}
    </ol>
  );
}
function Line({ g, text, side }: { g: Guest; text: string; side: Side | null }) {
  const ink = inkOf(usePersonColour(g.id));
  return (
    <li className="flex flex-none items-start gap-2.5 rounded-[4px] bg-card px-2.5 py-2">
      <Pet id={g.id} size={30} />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 leading-none">
          <b className="text-body-small font-bold" style={{ color: ink }}>{g.name}</b>
          <SideTag side={side} />
        </span>
        <span className="mt-1 block text-body leading-[1.3]">{text}</span>
      </span>
    </li>
  );
}
export const Say = () => (
  <div className="relative z-20 flex flex-none items-center gap-1 border-t border-border bg-background px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2">
    <span className="flex h-11 min-w-0 flex-1 items-center rounded-full bg-card px-4 text-body text-muted-foreground">Say something</span>
    {CHEERS.map((x) => (
      <span key={x} className="gl-22 grid size-11 place-items-center">{x}</span>
    ))}
    <span className="grid size-11 place-items-center rounded-full bg-card text-muted-foreground">
      <Send className="size-5" aria-hidden />
    </span>
  </div>
);

/** One burst from the top, in their colours, and it's gone. */
export function Bits({ colours, n = 46 }: { colours: string[]; n?: number }) {
  const next = seeded(4);
  return (
    <span aria-hidden data-bits={n} className="pointer-events-none absolute inset-0 z-40 block overflow-hidden">
      {Array.from({ length: n }, (_, i) => {
        const x = next() * 100;
        return <i key={i} className="gl-bit absolute top-[150px] block h-[13px] w-[7px]" style={{ left: `${x}%`, background: colours[i % colours.length], animationDelay: `${Math.round(next() * 420)}ms`, "--gl-x": `${Math.round((next() - 0.5) * 120)}px`, "--gl-y": `${Math.round(320 + next() * 340)}px`, "--gl-spin": `${Math.round((next() - 0.5) * 900)}deg`, "--gl-t": `${(1.6 + next() * 1.1).toFixed(2)}s` } as React.CSSProperties} />;
      })}
    </span>
  );
}
