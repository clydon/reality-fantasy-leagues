"use client";

// Whose people somebody has in a game, small and with no names, under its name (docs/design-round/show-games-tab-spec.md, 4): bright if they counted, faint on
// the bench, grey and struck through once they've gone. The last six of a long run of picks. Once the game's over nearly everybody's gone, so nobody's
// struck through: in colour whoever was still there at the end, the rest grey.
import { HANDS, type Held } from "@/lib/game/show-us";
import type { GameView } from "../../data";
import { castName } from "../moves";
import { Face } from "../parts";

export function Hands({ g, held, size }: { g: GameView; held: Held[]; size: number }) {
  const shown = held.slice(-HANDS).map((x) => ({ ...x, c: g.cast.find((c) => c.id === x.id) }));
  if (!shown.length) return null;
  return (
    <span data-hands={shown.length} className="flex min-w-0 items-center gap-[3px]" role="img" aria-label={shown.map((x) => `${castName(x.c, g)}${x.gone ? ", gone" : x.sat ? ", on the bench" : ""}`).join("; ")}>
      {shown.map((x, i) => (
        <span key={i} className={i && x.sat && !shown[i - 1].sat ? "ml-1.5" : ""}>
          <span className="relative block flex-none overflow-hidden rounded-[2px]" style={{ width: size, height: size }}>
            <Face src={x.c?.photo ?? null} name={x.c?.name} className={`size-full text-detail ${x.gone ? "opacity-55 grayscale" : x.sat ? "opacity-45" : ""}`} />
            {x.gone && !g.over && <i aria-hidden className="absolute inset-x-[-15%] top-1/2 block h-[2px] -rotate-[24deg] bg-live" />}
          </span>
        </span>
      ))}
    </span>
  );
}
