"use client";

// What everybody has cost, going into every episode: the one place a price that's moved is said, here and on somebody's own card. The deeper the color the more they
// cost; the ones that were yours have a line round them.
import { useLayoutEffect, useRef } from "react";
import { cash } from "@/lib/game/cap/page";
import { epName } from "@/lib/game/show-words";
import { FitName } from "../../ui/fit-line";
import { Face } from "../parts";
import { heat, RING } from "./cost";
import type { CapPageProps } from "./home";

/** The episodes somebody was on your team. */
const mineAt = ({ g, cap }: Pick<CapPageProps, "g" | "cap">) => {
  const you = g.table.find((r) => r.you), next = cap.next;
  const at = new Map<number, Set<string>>((you?.weeks ?? []).map((w) => [w.episode, new Set(w.started.map((l) => l.id))]));
  if (next) at.set(next.n, new Set(next.team.map((h) => h.id)));
  return (id: string, n: number) => !!at.get(n)?.has(id);
};

export function CapPrices({ show, g, cap, who, onCast }: CapPageProps) {
  const { eps, of } = cap.prices, mine = mineAt({ g, cap });
  const top = Math.max(1, ...Object.values(of).flat().map((x) => x ?? 0));
  const now = (id: string) => of[id].at(-1) ?? null, was = (id: string) => of[id].findLast((x) => x !== null) ?? 0, lasted = (id: string) => of[id].findLastIndex((x) => x !== null);
  const ids = Object.keys(of).sort((a, b) => Number(now(a) === null) - Number(now(b) === null) || (now(a) === null ? lasted(b) - lasted(a) : 0) || was(b) - was(a) || (cap.points[b] ?? 0) - (cap.points[a] ?? 0) || who.cast(a).name.localeCompare(who.cast(b).name));
  const any = ids.some((id) => eps.some((n) => mine(id, n)));
  // The newest is what's looked for: it opens there.
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => void (box.current && (box.current.scrollLeft = box.current.scrollWidth)), [eps.length]);
  return (
    <div data-cap-prices>
      {any && <p className="mb-2 flex items-center justify-end gap-2 text-body-small text-muted-foreground"><i aria-hidden className={`size-4 rounded-[2px] ${RING}`} />Yours</p>}
      <div ref={box} className="-mx-4 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none]">
        <table className="w-max min-w-full border-separate border-spacing-0">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-[1] bg-background"><span className="sr-only">{show.words.people}</span></th>
              {eps.map((n) => <th key={n} scope="col" className="px-0.5 pb-1.5 text-center text-body-small font-semibold text-muted-foreground">{epName(show.words, n, "short")}</th>)}
              <td aria-hidden className="w-3.5 min-w-3.5" />
            </tr>
          </thead>
          <tbody>
            {ids.map((id) => {
              const c = who.cast(id), gone = now(id) === null && c.out !== null;
              return (
                <tr key={id} data-price-row={id}>
                  <th scope="row" className="sticky left-0 z-[1] border-t border-border bg-background p-0 font-normal">
                    <button type="button" onClick={() => onCast(id)} className="nd-press flex min-h-[52px] w-[140px] items-center gap-2 pl-4 pr-2 text-left">
                      <Face src={c.photo} name={c.name} out={gone} className={`size-9 flex-none rounded-[3px] text-detail ${gone ? "opacity-60" : ""}`} />
                      <span className="min-w-0 flex-1 leading-tight">
                        <b className={`block text-body font-semibold ${gone ? "text-muted-foreground" : ""}`}><FitName px={16} least={11}>{c.name}</FitName></b>
                      </span>
                    </button>
                  </th>
                  {of[id].map((cost, i) => (
                    <td key={eps[i]} className="border-t border-border px-0.5 py-1.5">
                      {cost === null ? <span className="grid h-10 w-[46px] place-items-center text-body-small text-edge" aria-label="not in it">·</span> : <b data-cost={cost} data-mine={mine(id, eps[i]) || undefined} className={`type-num grid h-10 w-[46px] place-items-center rounded-[2px] text-row ${mine(id, eps[i]) ? RING : ""}`} style={heat(cost, top)}>{cash(cost)}</b>}
                    </td>
                  ))}
                  <td aria-hidden className="border-t border-border" />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
