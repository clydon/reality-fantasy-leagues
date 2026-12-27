// What stands in a live game's clock while the last answer is too old to be read as now (live.ts OLD_MS): back after a while in another app, or in a dead zone. Never the old number: "7:32" when
// the television said 5:12 (the user, 2026-12-27) had people thinking their phone was far behind. One line, where the clock's was, so nothing moves as it goes.

/** What else is as old as the clock (the score, the down, the field) steps back with it. */
export const STEP = "transition-opacity duration-300";
export const OLD = "opacity-40";

export function CatchingUp({ signal = false, stacked = false, className = "text-muted-foreground" }: { /** There's no signal to catch up by. */ signal?: boolean; /** Its dot over it, in a narrow column. */ stacked?: boolean; className?: string }) {
  return (
    <span data-catching-up={signal ? "signal" : ""} role="status" className={`inline-flex items-center whitespace-nowrap align-top ${stacked ? "flex-col gap-1" : "gap-1.5"} ${className}`}>
      <i aria-hidden className="size-2 flex-none rounded-full bg-current motion-safe:animate-pulse" />
      {signal ? "No signal" : "Catching up"}
    </span>
  );
}
