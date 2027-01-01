"use client";

import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { bandOf } from "@/lib/game/moment-bands";
import type { CastStat, SeasonStats } from "../data";
import { ordinal } from "../games";
import { FitName } from "../ui/fit-line";
import { finishWord, goneHome } from "./finish";
import { Face } from "./parts";
import { useSay } from "./say";

// A stat's rows (the stats page, Tonight's Stats card): everyone on it, by place, each a door to their card (src/new/face).

/** Where a value ranks among everyone's: its place (one past everyone above) and whether someone shares it. */
export function placeOf(values: number[], v: number): { place: number; tied: boolean } {
  return { place: values.filter((x) => x > v).length + 1, tied: values.filter((x) => x === v).length > 1 };
}
/** "1st", "2nd": a rank as the boards write it, a tie the same place twice (never "T2": the cold read took "T1" for "Team 1"; lane 1
 *  part 4, as Tonight's cards say a place). `tied` stays for a caller that says it in words. */
export const placeWord = (p: { place: number; tied: boolean }) => ordinal(p.place);

/** A kind's points for one: the rulebook's (the stats' `points`), else what its moments scored most often, per unit. */
function worthOf(d: SeasonStats, key: string): number {
  const s = d.stats.find((x) => x.key === key);
  if (typeof s?.points === "number") return s.points;
  const seen = new Map<number, number>();
  for (const c of d.cast) {
    for (const [, k, p, u] of c.events) {
      if (k !== key) continue;
      const v = Math.round((p / (u || 1)) * 100) / 100;
      seen.set(v, (seen.get(v) ?? 0) + 1);
    }
  }
  return [...seen].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

/** A stat's colour on its board's bars and its rows elsewhere (the stats page, Tonight's Stats card): its band's; an amount Bone. */
export function statColour(d: SeasonStats, key: string): string {
  if (key === "points") return "var(--foreground)";
  return d.stats.find((s) => s.key === key)?.amount ? "var(--nd-amount)" : `var(--nd-band-${bandOf(worthOf(d, key), d.typical)})`;
}

/** A board's row: place, face, the name with a bar under it on one
 *  scale, the count; in a game's lens who holds them; a chevron when it opens. `from`: the castaway you came from, framed (not the
 *  raised fill: that's yours). */
export function BoardRow({ c, v, place, max, colour, from, holders, onTap, small, what = null, shown }: { c: CastStat; v: number; place: string | null; max: number; colour: string; from?: boolean; holders?: ReactNode; onTap?: () => void; small?: boolean; what?: string | null; shown?: (v: number) => string }) {
  const say = useSay();
  const out = goneHome(c);
  // How they're placed beside their name: out, how they finished, else what the show sorts them by.
  const said = out ? `Out · ${say.Ep(c.out, "short")}` : finishWord(c);
  const body = (
    <>
      {place !== null && <span className={`type-num flex-none text-muted-foreground ${small ? "w-5 text-row" : "w-7 text-num-row"}`}>{place}</span>}
      <Face src={c.photo} name={c.first} out={out} className={`flex-none rounded-[3px] ${small ? "size-[30px]" : "size-8"}`} />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <b className={`min-w-0 text-row ${from ? "font-bold" : "font-semibold"} ${out ? "text-muted-foreground" : ""}`}>
            <FitName px={15}>{c.first}</FitName>
          </b>
          {!small && (said || what || c.position) && <small className="flex-none text-detail text-muted-foreground">{said ?? what ?? c.position}</small>}
        </span>
        {small && said && <small className="block text-badge text-muted-foreground">{said}</small>}
        {v > 0 && (
          <span className="mt-1 block h-1" aria-hidden>
            <i className="block h-1 rounded-[1px]" style={{ width: `${Math.max(4, (v / Math.max(1, max)) * 100)}%`, background: colour }} />
          </span>
        )}
      </span>
      <b className={`type-num flex-none text-right ${small ? "text-num-row" : `${shown ? "min-w-7" : "w-7"} text-num`} ${v ? "" : "text-muted-foreground"}`} aria-label={v ? undefined : "none"}>
        {v ? (shown ? shown(v) : v) : "·"}
      </b>
      {holders}
      {onTap && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
    </>
  );
  const cls = `flex items-center gap-2.5 border-t border-border text-left ${small ? "min-h-11" : "min-h-[52px]"} ${from ? "-mx-1.5 w-[calc(100%+12px)] rounded-[3px] px-1.5 outline-1 -outline-offset-1 outline-foreground" : "w-full"}`;
  return onTap ? (
    <button type="button" data-stat-row={c.first} data-from={from || undefined} onClick={onTap} className={`nd-press ${cls}`} data-board-row={c.first}>
      {body}
    </button>
  ) : (
    <div data-stat-row={c.first} data-board-row={c.first} className={cls}>
      {body}
    </div>
  );
}
