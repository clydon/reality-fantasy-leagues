"use client";

// Where you are in a game, as its watch along says it (docs/design-round/watch-along-one-spec.md, "The clock", 7; the block itself is a show's too: new/watch/parts.tsx): the score, one side over the other; the down over the clock,
// or the outs. What that clock says, and what a television's corner says put in, is tv-corner.ts's.
import type { ReactNode } from "react";
import type { Play } from "@/lib/sports/sport";
import { ground } from "@/lib/team-look/colours";
import { OLD, STEP } from "./catching-up";
import type { Side } from "./live-strip";
import { TeamMark } from "./parts";
import type { downOf } from "./score-clock";

/** One side over the other, as a scoreboard has it: beside each other, three figures each ran into the clock. `score` null: it's held, and nothing of it shows. Yours wear a white line, green once it came true. */
export function Score({ league, sides, score, yours, over, old = false, children }: { league: string; sides: Side[]; score: Record<string, number> | null; yours?: ReadonlySet<string>; over: boolean; old?: boolean; /** Beside it: that it's live, or over. */ children?: ReactNode }) {
  const of = (i: number) => score?.[sides[i]?.id ?? ""] ?? 0;
  return (
    <span className="flex w-full items-center gap-3">
      <span data-sport-scores role="group" aria-label={sides.length === 2 && score ? `${sides[0].short} ${of(0)}, ${sides[1].short} ${of(1)}` : sides.map((s) => s.short).join(" at ")} className={`grid flex-none grid-cols-[auto_auto] items-center gap-x-2 gap-y-[5px] ${STEP} ${old ? OLD : ""}`}>
        {sides.map((s, i) => {
          const came = over && of(i) > of(1 - i);
          return (
            <span key={s.id} className="contents">
              <span className="relative inline-grid flex-none">
                <TeamMark abbr={s.abbr} color={s.color} alt={s.alt} size="xs" tonight team={`team:${league}:${s.id}`} />
                {yours?.has(s.id) && <i aria-hidden data-sport-yours={came ? "right" : "picked"} className={`absolute inset-x-0 -bottom-[3px] h-[2px] ${came ? "bg-good" : "bg-foreground"}`} />}
              </span>
              <b data-sport-score={s.abbr ?? s.id} className="type-num text-right text-num !leading-none">{score ? of(i) : "–"}</b>
            </span>
          );
        })}
      </span>
      {children}
    </span>
  );
}
/** The two marks by themselves: everything about it is covered. */
export const Marks = ({ league, sides }: { league: string; sides: Side[] }) => (
  <span className="flex items-center gap-1.5">{sides.map((s) => <TeamMark key={s.id} abbr={s.abbr} color={s.color} alt={s.alt} size="xs" tonight team={`team:${league}:${s.id}`} />)}</span>
);
const Arrow = ({ left }: { left: boolean }) => <svg width="9" height="11" viewBox="0 0 12 15" aria-hidden><path d={left ? "M12 0L0 7.5L12 15z" : "M0 0L12 7.5L0 15z"} fill="currentColor" /></svg>;
/** The down over the clock, in the color of whoever has the ball and pointing the way they're going (the field has the home side's end zone on the right, so they go left). */
export function Down({ down }: { down: NonNullable<ReturnType<typeof downOf>> }) {
  const way = down.side && /^\d/.test(down.words) ? (down.side.home ? "left" : "right") : null;
  return (
    <b data-sport-down className="wl-down" style={{ background: down.side ? ground(down.side) : "var(--edge)" }}>
      {way === "left" && <Arrow left />}
      {down.words}
      {way === "right" && <Arrow left={false} />}
    </b>
  );
}
/** Baseball's: how many are out, in the color of whoever's batting. */
export function Outs({ play, sides }: { play: Play; sides: Side[] }) {
  if (play.spot?.sport !== "baseball") return null;
  const [n, up] = [play.spot.outs, sides.find((s) => s.home === (play.half === "bottom"))];
  return <b data-sport-outs className="wl-down" style={{ background: up ? ground(up) : "var(--edge)" }}>{n === 1 ? "1 out" : n ? `${n} outs` : "No outs"}</b>;
}
export const Plate = ({ children, live = false }: { children: ReactNode; live?: boolean }) => <b className={`wl-down ${live ? "bg-live" : "bg-edge"}`}>{children}</b>;
