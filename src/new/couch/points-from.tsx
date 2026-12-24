"use client";

import { COUCH_POINTS, type PointKind } from "@/lib/game/couch-standings";
import type { RankRow } from "../data";
import { SeePerson } from "./people-table";

/** What each kind of joining in is, as somebody's own total says it. */
export const DID: Record<PointKind, string> = {
  couch: "Joined the couch",
  started: "Games started",
  follow: "Shows followed",
  joined: "Games joined",
  trivia: "Rounds of trivia",
  bingo: "Bingo cards marked",
  plan: "Watch alongs answered",
  move: "Moves set",
  call: "Predictions made",
  poll: "Polls voted in",
  rating: "GIFs for an episode",
  chat: "Chat messages",
  reaction: "Watch along reactions",
  day: "Days on the app",
};

/** Where somebody's points come from, most first: how many times, what each is worth, what they add up to; how many of them are this week's; then who
 *  they are. */
export function PointsFrom({ row, couchId }: { row: RankRow; couchId?: string | null }) {
  return (
    <div data-points-from={row.name}>
      {row.byKind.map(({ kind, points }) => {
        const each = COUCH_POINTS.find((p) => p.kind === kind)!.points;
        return (
          <div key={kind} data-points-kind={kind} data-points={points} className="flex min-h-10 items-center gap-3 border-t border-border px-3 py-1 text-body-small first:border-t-0">
            <span className="min-w-0 flex-1">{DID[kind]}</span>
            <span className="tabular-nums text-muted-foreground">
              {points / each} × {each}
            </span>
            <b className="type-num w-9 text-right text-num-row">{points}</b>
          </div>
        );
      })}
      {row.week > 0 && row.week < row.total && (
        <div data-points-week={row.week} className="flex min-h-10 items-center gap-3 border-t border-border px-3 py-1 text-body-small text-muted-foreground">
          <span className="min-w-0 flex-1">This week&rsquo;s, of all that</span>
          <b className="type-num text-right text-num-row">{row.week}</b>
        </div>
      )}
      {!row.byKind.length && <p className="type-small px-3 py-3 text-muted-foreground">Nothing yet.</p>}
      {couchId && <SeePerson couchId={couchId} userId={row.userId} name={row.name} />}
    </div>
  );
}
