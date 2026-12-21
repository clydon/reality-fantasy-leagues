"use client";

// The Episodes lab's season (docs/design-round/episodes-shape.md, C): people down the side, every episode you've seen across, the points in
// each cell; a kind of moment instead marks where it happened. A cell opens that person's night, with the same fixes. Development only.
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Crown } from "lucide-react";
import { Sheet } from "../../ui/sheet";
import { CastFace } from "../../show/live-view";
import type { Lab } from "../../show/tonight/data";
import { MomentSheet, type Ctx } from "./fix";
import { eventOf, nightOf, partsOf, pointsFor, signed, startedBy, sum, type Moment } from "./moments";

/** A cell's width; the last column is followed by room enough that the rail can rest on a whole one. */
const COL = 38;

export function SeasonGrid({ ctx, lab, onEpisode }: { ctx: Ctx; lab: Lab; onEpisode: (n: number) => void }) {
  const { facts, game, sc, record, call } = ctx;
  const rail = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState<{ name: string; ep: number } | null>(null);
  const [earlier, setEarlier] = useState(false);
  const eps = Array.from({ length: lab.mark }, (_, i) => i + 1);
  // The kinds of moment worth a chip: what people win first, then what a few did over the season (never what everyone does weekly).
  const kinds = useMemo(() => {
    const by = new Map<string, { label: string; types: Set<string>; n: number; outcome: boolean }>();
    for (const f of facts) {
      if (f.kind !== "event") continue;
      const e = eventOf(sc, f.type);
      const label = e.outcome ? e.part!.name : e.label;
      const x = by.get(label) ?? { label, types: new Set<string>(), n: 0, outcome: e.outcome };
      x.types.add(f.type);
      x.n++;
      by.set(label, x);
    }
    return [...by.values()].filter((x) => x.outcome || (x.n >= 2 && x.n <= 14)).sort((a, b) => Number(b.outcome) - Number(a.outcome) || b.n - a.n).slice(0, 7);
  }, [facts, sc]);
  const [kind, setKind] = useState<string | null>(game ? null : (kinds[0]?.label ?? null));
  const chosen = kinds.find((k) => k.label === kind) ?? null;
  // Who went home: never the winner or a finalist (the cast's own finish).
  const home = new Set(lab.cast.filter((c) => c.left && c.knocked).map((c) => c.name));
  const out = new Map(facts.filter((f) => f.kind === "elimination").map((f) => [f.name, f]));
  const value = (n: string, ep: number) => (chosen ? facts.filter((f) => f.name === n && f.ep === ep && chosen.types.has(f.type)).length : nightOf(game, ep, n));
  const winner = lab.winner?.name ?? null;
  const totals = new Map(Object.keys(record.photos).map((n) => [n, sum(eps.map((e) => value(n, e)))]));
  const names = [...totals.keys()].sort((a, b) => totals.get(b)! - totals.get(a)! || (out.get(b)?.ep ?? 99) - (out.get(a)?.ep ?? 99));
  const top = Math.max(1, ...names.flatMap((n) => eps.map((e) => value(n, e))));
  const started = new Map(eps.map((e) => [e, new Set(startedBy(game, e))]));
  useLayoutEffect(() => {
    const el = rail.current;
    if (!el) return;
    // Whole columns only, your last episode at the right.
    const end = el.scrollWidth - el.clientWidth;
    el.scrollLeft = Math.floor(end / COL) * COL;
    const read = () => setEarlier(el.scrollLeft > 4);
    read();
    el.addEventListener("scroll", read, { passive: true });
    return () => el.removeEventListener("scroll", read);
  }, []);
  const chips: { label: string; k: string | null }[] = [...(game ? [{ label: "Points", k: null }] : []), ...kinds.map((k) => ({ label: k.label, k: k.label }))];
  return (
    <div data-season-grid className="pt-4">
      <div className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="What the cells show">
        {chips.map((c) => (
          <button key={c.label} type="button" data-kind={c.label} aria-pressed={kind === c.k} onClick={() => setKind(c.k)} className={`nd-press relative h-9 flex-none rounded-[2px] px-3 text-body-small font-semibold after:absolute after:-inset-y-1 after:inset-x-0 ${kind === c.k ? "chosen" : "bg-card"}`}>
            {c.label}
          </button>
        ))}
      </div>
      <div ref={rail} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <table className="border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 bg-background p-0">
                <span className="flex h-11 w-[146px] items-center justify-between border-r border-border pl-4 pr-1 text-left text-badge font-normal text-muted-foreground">
                  <span className="truncate">{game && !chosen ? game.name : ""}</span>
                  {earlier && (
                    <button type="button" data-earlier aria-label="Earlier episodes" onClick={() => rail.current?.scrollBy({ left: -COL * 6, behavior: "smooth" })} className="nd-press grid size-9 flex-none place-items-center text-foreground">
                      <ChevronLeft className="size-4" aria-hidden />
                    </button>
                  )}
                </span>
              </th>
              {eps.map((n) => (
                <th key={n} className="p-0">
                  <button type="button" data-grid-ep={n} onClick={() => onEpisode(n)} aria-label={`Episode ${n}`} className="nd-press type-num grid h-11 w-[38px] place-items-center text-num-row text-muted-foreground underline decoration-border underline-offset-4">
                    {n}
                  </button>
                </th>
              ))}
              <th className="p-0">
                <span className="block w-[34px]" />
              </th>
            </tr>
          </thead>
          <tbody>
            {names.map((n) => {
              const left = out.get(n);
              return (
                <tr key={n}>
                  <th scope="row" className="sticky left-0 z-10 bg-background p-0 text-left">
                    <span className="flex h-11 w-[146px] items-center gap-2 border-r border-t border-border pl-4 pr-2">
                      <span className={`relative ${home.has(n) ? "opacity-55 grayscale" : ""}`}>
                        <CastFace name={n} sc={sc} size={30} />
                        {winner === n && (
                          <span className="absolute -bottom-1 -right-1.5 grid size-[18px] place-items-center rounded-[3px] bg-background">
                            <Crown className="size-3.5 text-good" aria-label="Winner" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-detail font-semibold">{call(n)}</span>
                      <b className="type-num flex-none text-num-row">{signed(totals.get(n)!).replace("+", "")}</b>
                    </span>
                  </th>
                  {eps.map((e) => {
                    if (left && e > left.ep)
                      return (
                        <td key={e} className="p-0">
                          <span className="block h-11 border-t border-border/40" />
                        </td>
                      );
                    const v = value(n, e);
                    const went = left?.ep === e && home.has(n);
                    const yours = started.get(e)!.has(n);
                    return (
                      <td key={e} className="p-0">
                        <button type="button" data-cell={`${n}:${e}`} onClick={() => setCell({ name: n, ep: e })} aria-label={`${n}, Episode ${e}: ${v}${yours ? ", in your lineup" : ""}${went ? ", went home" : ""}`} className="nd-press relative block h-11 w-[38px] border-t border-border p-px">
                          <span className="type-num relative grid size-full place-items-center overflow-hidden rounded-[2px] text-num-row" style={{ background: v > 0 ? `color-mix(in oklab, var(--good) ${Math.round(12 + (v / top) * 44)}%, var(--background))` : undefined }}>
                            {!v ? <i className="block size-[3px] rounded-full bg-muted-foreground/50" /> : chosen && v === 1 ? <i className="block size-2.5 rounded-full bg-foreground" /> : <span className={v < 0 ? "text-muted-foreground" : ""}>{v < 0 ? signed(v) : v}</span>}
                            {yours && <i data-yours className="absolute inset-x-0 top-0 h-[2px] bg-foreground" />}
                            {went && <i className="absolute inset-x-0 bottom-0 h-[3px] bg-live" />}
                          </span>
                        </button>
                      </td>
                    );
                  })}
                  <td className="p-0" />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 pt-3 text-detail text-muted-foreground">
        {game && (
          <span className="flex items-center gap-2">
            <i className="h-[2px] w-4 bg-foreground" />
            In your lineup
          </span>
        )}
        {out.size > 0 && (
          <span className="flex items-center gap-2">
            <i className="h-[3px] w-4 bg-live" />
            Went home
          </span>
        )}
      </div>
      {cell && <NightSheet ctx={ctx} name={cell.name} ep={cell.ep} onClose={() => setCell(null)} onEpisode={onEpisode} />}
    </div>
  );
}

/** One person's one night, from a cell: their moments, each a tap from its fixes. */
function NightSheet({ ctx, name, ep, onClose, onEpisode }: { ctx: Ctx; name: string; ep: number; onClose: () => void; onEpisode: (n: number) => void }) {
  const { game, facts, sc, call } = ctx;
  const [m, setM] = useState<Moment | null>(null);
  const night = partsOf(facts, ep, sc, game)
    .flatMap((p) => p.moments)
    .filter((x) => x.units.some((u) => u.people.includes(name)));
  if (m) return <MomentSheet ctx={ctx} moment={m} onClose={() => setM(null)} />;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={call(name)} subtitle={`Episode ${ep}${game ? ` · ${signed(nightOf(game, ep, name))} in ${game.name}` : ""}`}>
      <div data-cell-sheet>
        {night.map((x, i) => (
          <button key={x.key} type="button" data-moment={x.key} onClick={() => setM(x)} className={`nd-press flex min-h-[52px] w-full items-center gap-3 py-1.5 text-left ${i ? "border-t border-border" : ""}`}>
            <span className="min-w-0 flex-1">
              <b className="type-row block">{x.label}</b>
              {x.units.some((u) => u.group && u.people.includes(name)) && <small className="type-small text-muted-foreground">With {x.units.find((u) => u.people.includes(name))!.name}</small>}
            </span>
            {game && <NightPoints n={sum(pointsFor(x, game, name, facts))} />}
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </button>
        ))}
        {!night.length && <p className="type-row text-muted-foreground">Nothing recorded that night</p>}
        <button
          type="button"
          data-to-episode
          onClick={() => {
            onClose();
            onEpisode(ep);
          }}
          className="nd-press type-row mt-2 flex min-h-12 w-full items-center justify-between border-t border-border font-semibold"
        >
          All of Episode {ep}
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </button>
      </div>
    </Sheet>
  );
}

const NightPoints = ({ n }: { n: number }) => <b className={`type-num text-num ${n ? "" : "text-muted-foreground"}`}>{signed(n)}</b>;
