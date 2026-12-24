import { exitTag, type ExitTone } from "@/lib/game/exits";

// An exit's tag on its plate (Tonight's last episode, an episode's page): one rule (lib/game/exits.ts), one look. Red is for someone going
// home (DESIGN.md), so a finalist's place sits on the quiet tag and the winner's Won in the good colour (round e3o).
export const EXIT_TONE: Record<ExitTone, string> = {
  won: "bg-good text-good-foreground",
  final: "bg-secondary text-foreground",
  out: "bg-live text-live-foreground",
};

/** The other way: somebody back in the game that night (docs/PLAN-returns.md), in the same place on their plate. */
export function BackTag() {
  return (
    <span data-back-tag className={`type-caption -mr-[13px] flex items-center py-0 pl-3 pr-[22px] text-sm tracking-[0.04em] [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)] ${EXIT_TONE.won}`}>
      Back
    </span>
  );
}

export function ExitTag({ c }: { c: { knocked: boolean; place: number | null; finish?: "won" | "final" | null } }) {
  const t = exitTag(c);
  return (
    <span data-exit-tag={t.tone} className={`type-caption -mr-[13px] flex items-center py-0 pl-3 pr-[22px] text-sm tracking-[0.04em] [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)] ${EXIT_TONE[t.tone]}`}>
      {t.word}
    </span>
  );
}
