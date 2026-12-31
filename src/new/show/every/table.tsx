"use client";

// Everyone by everything (docs/PLAN-every-stat.md): names held at the left, the show's parts and every stat held along the top, sorted by a tap on
// a head or by the picker over it. The best of each column stands out; a number opens that person on that stat.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ChevronDown } from "lucide-react";
import { isPoints, numberOf, topOf, type Person, type Stat } from "@/lib/stats/every";
import { openFace } from "../../face/open";
import { FitName } from "../../ui/fit-line";
import { useRanks } from "./home";
import { Pic, SubBar, press, useGlide, useSeat, type Ctx } from "./pieces";
import { AFTER, Picker } from "./stat";

const COL = 72;
const NAMES = 116;

export function TablePage({ ctx }: { ctx: Ctx }) {
  const { book, seasonId } = ctx;
  const ranks = useRanks(ctx);
  const parts = useMemo(() => book.parts.map((p) => ({ ...p, stats: p.stats.filter((s) => s.unit !== "faces" && p.id !== "waysOut" && (ranks.get(s.key)?.length ?? 0) > 0) })).filter((p) => p.stats.length), [book, ranks]);
  const cols = parts.flatMap((p) => p.stats);
  const [seat, setSeat] = useSeat(`${seasonId}:table`);
  const by = cols.find((s) => s.key === seat.sort) ?? book.favourites.find((s) => cols.includes(s)) ?? cols[0];
  const [picking, setPicking] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const key = by?.key;
  // The column it's sorted by is on screen, however it was picked.
  useEffect(() => {
    const el = box.current;
    const col = el?.querySelector<HTMLElement>(`[data-sort="${CSS.escape(key ?? "")}"]`)?.closest("th");
    if (!el || !col) return;
    const [l, r] = [col.offsetLeft - NAMES, col.offsetLeft + col.offsetWidth];
    if (l < el.scrollLeft || r > el.scrollLeft + el.clientWidth) el.scrollLeft = Math.max(0, l - 24);
  }, [key]);
  const glide = useGlide(key);
  if (!by) return null;
  const rank = ranks.get(by.key)!;
  const rows: Person[] = [...rank, ...book.people.filter((p) => !rank.some((r) => r.name === p.name)).sort((a, b) => b.last - a.last || a.name.localeCompare(b.name))];
  const at = new Map(cols.map((s) => [s.key, new Map(ranks.get(s.key)!.map((r) => [r.name, r]))]));
  const best = new Map(cols.map((s) => [s.key, new Set(topOf(s, ranks.get(s.key)!).map((r) => r.name))]));
  const starts = new Set(parts.map((p) => p.stats[0].key));
  const edge = (s: Stat) => (starts.has(s.key) ? "border-l" : "");
  return (
    // (Its foot's the tab bar's top, or the top of the way back into a watch along: that stood on a row here, which nothing scrolled clear of it.)
    <section data-every-stat="table" className="flex h-[calc(100svh-66px-var(--return-bar,0px)-env(safe-area-inset-bottom,0px))] flex-col">
      <SubBar ctx={ctx} />
      <h1 className="sr-only">Every stat, everyone</h1>
      <button type="button" data-stat-picker aria-haspopup="dialog" onClick={() => setPicking(true)} className={`${press} flex min-h-12 flex-none items-center gap-2 border-b border-border px-4`}>
        <span className="type-small flex-none text-muted-foreground">Sorted by</span>
        <b className="type-row min-w-0 flex-1 truncate">{by.label}</b>
        <span className="grid size-7 flex-none place-items-center rounded-[3px] bg-secondary">
          <ChevronDown className="size-5" aria-hidden />
        </span>
      </button>
      {picking && <Picker ctx={ctx} on={by.key} title="Sort by" parts={parts} onClose={() => setPicking(false)} onStat={(sort) => setSeat({ sort })} onPerson={(name) => setTimeout(() => openFace(seasonId, name), AFTER)} />}
      <div ref={box} data-table-scroll tabIndex={-1} className="min-h-0 flex-1 overflow-auto overscroll-contain outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <table className="border-separate border-spacing-0">
          <thead className="sticky top-0 z-20">
            <tr>
              <th className="sticky left-0 z-10 bg-background" style={{ minWidth: NAMES }} />
              {parts.map((p) => (
                <th key={p.id} colSpan={p.stats.length} className="h-7 border-l border-border bg-background p-0 text-left align-bottom">
                  <span className="type-label sticky inline-block whitespace-nowrap px-2 text-muted-foreground" style={{ left: NAMES }}>
                    {p.label}
                  </span>
                </th>
              ))}
            </tr>
            <tr>
              <th className="sticky left-0 z-10 border-b border-border bg-background" style={{ minWidth: NAMES }} />
              {cols.map((s) => (
                <th key={s.key} scope="col" aria-sort={s === by ? "descending" : undefined} className={`border-b border-border bg-background p-0 align-bottom ${edge(s)}`} style={{ minWidth: COL, maxWidth: COL }}>
                  <button type="button" data-sort={s.key} aria-label={`Sort by ${s.label}`} title={s.label} onClick={() => setSeat({ sort: s.key })} className={`nd-press flex h-[70px] w-full flex-col items-end justify-end px-1.5 pb-1.5 text-right text-detail leading-[1.15] ${s === by ? "font-bold text-foreground" : "font-medium text-muted-foreground"}`}>
                    <span lang="en" className="line-clamp-4 max-w-full hyphens-auto [overflow-wrap:break-word]">{s.short || s.label}</span>
                    {s === by && <ArrowDown className="mt-0.5 size-3.5 flex-none" strokeWidth={3} aria-hidden />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody ref={glide}>
            {rows.map((p) => (
              <tr key={p.name} data-table-row={p.name}>
                <th scope="row" className="sticky left-0 z-10 border-b border-border bg-background p-0 text-left shadow-[1px_0_0_var(--border)]" style={{ minWidth: NAMES, maxWidth: NAMES }}>
                  <button type="button" onClick={() => openFace(seasonId, p.name)} className="nd-press flex h-11 w-full items-center gap-2 pl-4 pr-1">
                    <Pic p={p} size={28} gone={p.grey} />
                    <span className="min-w-0 flex-1 text-left text-detail font-semibold">
                      <FitName px={13} least={10}>{p.first}</FitName>
                    </span>
                  </button>
                </th>
                {cols.map((s) => {
                  const r = at.get(s.key)!.get(p.name);
                  const top = best.get(s.key)!;
                  // A few on top of others: twenty tied on one each, or a count of only those who've left, picks nobody out.
                  const lead = !!r && top.has(p.name) && top.size < 4 && !s.secret;
                  return (
                    <td key={s.key} className={`h-11 border-b border-border p-0 ${edge(s)} ${s === by ? "bg-card" : ""}`} style={{ minWidth: COL }}>
                      <button
                        type="button"
                        data-table-cell={`${p.name}:${s.key}`}
                        tabIndex={-1}
                        aria-label={`${p.first}, ${s.label}: ${r ? numberOf(s, r) : "none"}`}
                        onClick={() => openFace(seasonId, p.name, isPoints(s) ? { game: s.key.slice("points:".length) } : { stat: s.key })}
                        className={`type-num flex h-full w-full items-center justify-end px-2 text-row ${r ? (lead ? "" : "font-normal text-foreground/70") : "text-muted-foreground/50"} ${lead ? "bg-secondary" : ""}`}
                      >
                        {r ? numberOf(s, r).replace(" of ", "/") : "·"}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
