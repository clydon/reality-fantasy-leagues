import { Check } from "lucide-react";
import { teamField } from "../team-field";

/** The half's button (one-matchup-spec.md §4): the tap in words, on the team's own colour, an empty ring that ticks when it's yours. Yours
 *  picked, it says so and the other says what a tap there does. The two part on the seam's slant, as every pair of answers here does. */
export function PickBar({ t, away, bar, step }: { t: { name: string; color: string | null }; away: boolean; bar: "pick" | "yours" | "switch"; step: boolean }) {
  const words = bar === "yours" ? "Your pick" : bar === "switch" ? `Switch to ${t.name}` : `Pick ${t.name}`;
  return (
    <span
      data-matchup-bar={bar}
      className={`absolute inset-x-0 bottom-0 z-[1] flex h-12 items-center justify-center gap-2 px-3 text-white transition-[background-color] duration-200 ease-out motion-reduce:transition-none ${away ? "mr-[1.5px]" : "ml-[1.5px]"}`}
      style={{ background: bar === "pick" ? teamField(t.color, "lit", step) : bar === "yours" ? "rgba(0,0,0,.42)" : teamField(t.color, "rest", step), clipPath: away ? "polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)" : "polygon(8px 0,100% 0,100% 100%,0 100%)" }}
    >
      {bar === "yours" ? (
        <span aria-hidden className="chip-land grid size-5 flex-none place-items-center rounded-full bg-white text-black">
          <Check className="size-3.5 stroke-[4]" />
        </span>
      ) : bar === "pick" ? (
        <span aria-hidden className="size-5 flex-none rounded-full border-2 border-white/85" />
      ) : null}
      {/* On one line whatever the team's name ("Switch to Timberwolves" on a small phone): its size from its letters and half the screen. */}
      <span className={`type-caption whitespace-nowrap leading-none ${bar === "switch" ? "text-white/80" : ""}`} style={{ fontSize: `min(20px, calc((50vw - ${bar === "switch" ? 30 : 58}px) / ${(words.length * 0.47).toFixed(2)}))` }}>
        {words}
      </span>
    </span>
  );
}
