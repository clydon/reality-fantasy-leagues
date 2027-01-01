"use client";

// The right-hand side of the score over a football field, one part for both scores: a lobby's (src/play/game.tsx) and the couch's own (live-view.tsx). The down, the biggest thing up here
// after the score, in the color of the side whose it is, always the one width and against the one edge, so nothing beside it moves as it changes; under it, where the game is and whether that's
// live. With nobody's down (before the kickoff, at the half, at the end, or while it's catching up) where the game is takes its place. (The user, December 31, 2026: "I am always searching for what down it is".)
import type { ReactNode } from "react";
import { ground } from "@/lib/team-look/colours";
import type { FieldState, Side } from "./live-strip";

/** The down by the clock, from what the field says (live-strip.tsx FieldState): it changes once the ball's down, never before. Null with no field, or nobody's down. */
export function downOf(field: FieldState | null, sides: Side[]): { words: string; side: Side | null } | null {
  return field?.down ? { words: field.down, side: sides.find((s) => s.id === field.ball) ?? null } : null;
}

export function ScoreClock({ down, where, state, tag, beside, old = false }: {
  down: ReturnType<typeof downOf>;
  /** "Q3 4:12", "Halftime", or that it's catching up. */
  where: ReactNode;
  /** A dot and "Live", or what it is instead. */
  state: ReactNode;
  /** For the state's own element: what the checks read. */
  tag?: Record<`data-${string}`, string>;
  /** Left of the down: a lobby's letters. */
  beside?: ReactNode;
  /** Too old to be read as now: there's no down to give (`down` is null), and its place says it's catching up, smaller. */
  old?: boolean;
}) {
  return (
    <div className="sc" data-score-clock>
      <div className="sc-top">
        {beside}
        {down ? (
          <b data-sport-down className="sc-down" style={{ background: down.side ? ground(down.side) : undefined }}>
            {down.words}
          </b>
        ) : (
          <b data-sport-where className={old ? "sc-at" : "sc-word"}>
            {where}
          </b>
        )}
      </div>
      <div className="sc-foot">
        {down && (
          <b data-sport-where className="sc-at">
            {where}
          </b>
        )}
        <small {...tag} className="sc-state text-detail text-muted-foreground">
          {state}
        </small>
      </div>
    </div>
  );
}

/** A side's mark in the score, with what the field says of it: the ball under the side that has it, a yellow flag on a side flagged on the play you're at. */
export function MarkWithBall({ id, field, children }: { id: string; field: FieldState | null; children: ReactNode }) {
  if (!field) return children;
  return (
    <span className="fp-mwrap" data-sport-has={field.poss === id || undefined} data-has={field.poss === id || undefined} data-flagged={field.flagged === id || undefined}>
      {children}
      <i className="fp-pball" aria-hidden />
      <i className="fp-pflag" aria-hidden>
        <svg width="12" height="13" viewBox="0 0 12 12">
          <path d="M2 1v10" stroke="var(--chyron)" strokeWidth="1.6" />
          <path d="M2 1.4c2-.8 3.6.6 5.6 0 .9-.3 1.7-.4 2.4-.3v5.2c-.7-.1-1.5 0-2.4.3-2 .6-3.6-.8-5.6 0z" fill="var(--chyron)" />
        </svg>
      </i>
    </span>
  );
}
