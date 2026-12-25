import type { Counts } from "@/lib/sports/fantasy";

/** What a game counts, in one line wherever its points are: "Fantasy points" and which kind beside it ("Half PPR"), or the one thing it
 *  counts ("Only touchdowns"). lib/sports/fantasy.ts says which. */
export function CountsLine({ counts, className = "" }: { counts: Counts; className?: string }) {
  return (
    <span data-game-counts className={`text-body-small ${className}`}>
      <b className="font-semibold text-foreground">{counts.name}</b>
      {counts.kind && <span className="text-muted-foreground"> · {counts.kind}</span>}
    </span>
  );
}
