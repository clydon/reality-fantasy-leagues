"use client";

// The plays of a game that isn't told in drives (lib/sports/break-log.ts), as this page has them: the whole list for somebody alone, and a line, a caption or a stretch on one line for a room's column
// (room/night.tsx, which has football's own).
import { Fragment, useMemo } from "react";
import { ChevronDown } from "lucide-react";
import { breakLog, sumOf, type BreakRow } from "../lib/sports/break-log";
import type { Side } from "../new/sports/live-strip";
import type { Facts } from "./facts";
import { Team, TeamCode } from "./team";
import { clockAt, partShort } from "./times";

const headOf = (r: BreakRow, side: Side) => r.head!.replace("$", side.short);
const sideOf = (sides: Side[], id: string | null) => sides.find((s) => s.id === id) ?? null;

/** What everybody would want to have seen, in a caption of its own, with the score it made. */
export function BreakMoment({ r, sides, when }: { r: BreakRow; sides: Side[]; when?: string }) {
  const by = sideOf(sides, r.team);
  if (!by) return null;
  return (
    <li data-play-line={r.play.id} data-scored="" className="gl-in relative flex flex-none items-center gap-2.5 rounded-[3px] bg-plate px-3 py-2.5 text-plate-foreground">
      <Team side={by} size="sm" />
      <span className="min-w-0 flex-1">
        <b className="type-caption gl-20 block leading-none">{headOf(r, by)}</b>
        <span className="mt-1 line-clamp-2 text-body-small leading-snug text-plate-muted">
          {r.words}
          {when && (
            <>
              {r.words && ", "}
              <span className="whitespace-nowrap">{when}</span>
            </>
          )}
        </span>
      </span>
      <span className="grid flex-none grid-cols-[auto_auto] items-baseline gap-x-2" role="img" aria-label={sides.map((s) => `${s.short} ${r.play.score[s.id] ?? 0}`).join(", ")}>
        {sides.map((s) => (
          <Fragment key={s.id}>
            <small className="text-detail font-bold leading-none text-plate-muted">
              <TeamCode side={s} />
            </small>
            <b className="type-num gl-20 text-right leading-[1.05]">{r.play.score[s.id] ?? 0}</b>
          </Fragment>
        ))}
      </span>
    </li>
  );
}
/** One of the rest, quietly. `points`: it's a game where nearly everything scores, and how much is at the front of its line. */
export function BreakLine({ r, sides, points, when }: { r: BreakRow; sides: Side[]; points: boolean; when?: string }) {
  const side = sideOf(sides, r.team);
  return (
    <li data-play-line={r.play.id} className="relative flex flex-none items-baseline gap-2 text-body-small text-muted-foreground">
      {points && <span className="type-num min-w-[26px] flex-none text-right text-num-row text-good">{r.points ? `+${r.points}` : ""}</span>}
      {side && (
        <span className="min-w-8 flex-none font-bold">
          <TeamCode side={side} />
        </span>
      )}
      <span className="line-clamp-2 min-w-0 flex-1 leading-snug">{r.words}</span>
      {when && <span className="flex-none text-detail tabular-nums">{when}</span>}
    </li>
  );
}
/** A stretch of them on one line, once something's been said since: what it came to. A tap has them back one by one. */
export function BreakFold({ rows, sides, points, onOpen }: { rows: BreakRow[]; sides: Side[]; points: boolean; onOpen: () => void }) {
  const sum = sumOf(rows, sides);
  const words = sides.map((s, i) => `${s.abbr ?? s.short} ${sum.n[i]}`).join(", ");
  return (
    <li className="flex-none">
      <button type="button" data-stretch={rows.length} onClick={onOpen} aria-label={`${sum.words ? `${sum.words}: ` : ""}${words}. Show each one`} className="nd-press relative flex w-full items-baseline gap-2 text-left text-body-small text-muted-foreground after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-foreground">
        {points && <span className="w-[26px] flex-none" />}
        <span className="min-w-0 truncate">
          {sum.words && `${sum.words}: `}
          {sides.map((s, i) => (
            <Fragment key={s.id}>
              {i > 0 && ", "}
              <b className="font-bold">{s.abbr ?? s.short}</b> {sum.n[i]}
            </Fragment>
          ))}
        </span>
        <ChevronDown className="size-3.5 flex-none self-center" aria-hidden />
      </button>
    </li>
  );
}
/** Whether a league's one where nearly everything that's listed scores. */
export const pointsIn = (league: string) => league.startsWith("basketball/");

/** All of them, the newest first, for somebody playing alone. */
export function BreakPlays({ facts, plays }: { facts: Facts; plays: Facts["plays"] }) {
  const { league, sides, people } = facts;
  const rows = useMemo(() => breakLog(league, plays, people).flatMap((s) => s.rows).reverse(), [league, plays, people]);
  const points = pointsIn(league);
  return (
    <ol data-break-plays={rows.length} className="flex flex-col gap-2.5 px-4 py-3">
      {rows.map((r) => {
        const when = `${partShort(league, r.play.period)} ${clockAt(league, r.play) ?? ""}`.trim();
        if (r.kind === "part")
          return (
            <li key={r.play.id} className="flex items-center gap-3 text-detail font-semibold text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
              {r.words}
            </li>
          );
        return r.head ? <BreakMoment key={r.play.id} r={r} sides={sides} when={when} /> : <BreakLine key={r.play.id} r={r} sides={sides} points={points} when={when} />;
      })}
    </ol>
  );
}
