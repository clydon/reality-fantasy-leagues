"use client";

// The season graph as a scrubber (lane 8, part 4; docs/design-round/l8-p4-page-shape.md A17): a tap or a drag on the graph, or the two
// arrows on its caption's line, picks an episode, and the rows under it are the standings as they stood then: each person's place and
// total, and what that episode added. "Now" is the last one. Only episodes the reader has seen are on the graph.
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { GlanceM, GPerson } from "@/lib/game/glance";
import type { Race } from "@/lib/sports/race";
import { PersonTile } from "./people-look";

/** The arrows on the graph's caption line: "‹ Now ›", "‹ Ep 7 ›". */
export function ScrubStep({ at, n, name, onAt }: { at: number | null; n: number; name: (step: number) => string; onAt: (step: number | null) => void }) {
  const cur = at ?? n;
  const btn = "nd-press relative grid size-8 place-items-center rounded-[3px] text-foreground before:absolute before:-inset-1.5 before:content-[''] disabled:text-edge";
  return (
    <span data-scrub className="flex flex-none items-center">
      <button type="button" aria-label="The standings an episode earlier" disabled={cur <= 1} onClick={() => onAt(cur - 1)} className={btn}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <b aria-live="polite" className="min-w-11 text-center text-detail font-semibold">
        {at == null ? "Now" : name(at)}
      </b>
      <button type="button" aria-label="The standings an episode later" disabled={at == null} onClick={() => onAt(cur + 1 >= n ? null : cur + 1)} className={btn}>
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </span>
  );
}

/** Everyone as they stood after a step of the graph. */
export function ThenRows({ race, at, name, gl, say, onNow }: { race: Race; at: number; name: string; gl: GlanceM; /** A total in the game's own words ("41", "$56"). */ say: (n: number) => string; onNow: () => void }) {
  const rows = gl.field
    .flatMap((x): { x: GPerson; total: number; add: number }[] => {
      const l = race.lines.find((k) => k.id === (x.userId ?? x.playerId));
      return l ? [{ x, total: l.totals[at] ?? 0, add: Math.round(((l.totals[at] ?? 0) - (l.totals[at - 1] ?? 0)) * 10) / 10 }] : [];
    })
    .sort((a, b) => b.total - a.total || a.x.place - b.x.place);
  const place = (t: number) => rows.filter((r) => r.total > t).length + 1;
  return (
    <div data-then={at}>
      <p className="flex items-center justify-between gap-3 px-3 pb-1 pt-2">
        <b className="type-row">After {name}</b>
        <button type="button" data-then-now onClick={onNow} className="nd-press relative text-detail font-semibold underline decoration-border underline-offset-4 before:absolute before:-inset-3 before:content-['']">
          Back to now
        </button>
      </p>
      {rows.map(({ x, total, add }): ReactNode => (
        <div key={x.playerId} data-then-row={x.you ? "you" : x.first} className={`grid grid-cols-[26px_34px_minmax(0,1fr)_auto] items-center gap-x-2.5 px-3 py-[7px] ${x.you ? "chosen" : ""}`}>
          <span className={`type-num text-center text-num ${x.you ? "" : "text-muted-foreground"}`}>{place(total)}</span>
          <PersonTile id={x.userId ?? x.playerId} name={x.name} size={34} you={x.you} bot={x.bot} />
          <span className="min-w-0">
            <b className="block text-body">{x.you ? "You" : x.first}</b>
            <small className="block text-detail text-muted-foreground">
              {add > 0 ? `+${say(add)}` : add < 0 ? `−${say(-add)}` : "+0"} in {name}
            </small>
          </span>
          <b className="type-num text-num">{say(total)}</b>
        </div>
      ))}
    </div>
  );
}
