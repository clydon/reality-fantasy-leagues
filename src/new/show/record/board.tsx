"use client";

// A part of an episode that puts everybody in order (docs/design-round/every-show.md, 5): the judges' scores, the order in at a Pit Stop, a technical
// bake, by the show's own rules for it (moments.ts boardsOf). Everybody in it, the best first, each with their face: where they came, and their score
// with a bar on one scale. Two kinds of row stand out and no more: whoever led, larger, on the app's plate (one or two; three level are rows like the
// rest), and whoever left that night, grey with the red word, so it can be seen when that wasn't whoever came last. Yours have the white along the top
// they have everywhere on the page. A face opens their night.
import { FitLine, FitName } from "../../ui/fit-line";
import { leaving, wayOf, type Board, type Moment } from "./moments";
import { Pic, type Ctx } from "./pieces";

export function NightBoard({ b, ctx, left, onFace }: { b: Board; ctx: Ctx; /** The night's ways out. */ left: Moment[]; onFace: (name: string) => void }) {
  const top = Math.max(...b.rows.map((r) => r.n), 1);
  const yours = new Set((ctx.night?.yours ?? []).map(([name]) => name));
  const led = b.rows.filter((r) => r.place === 1).length;
  const gone = new Map(left.filter(leaving).flatMap((mo) => mo.units.flatMap((u) => u.people).map((name) => [name, wayOf(mo)] as const)));
  return (
    <section data-night-board={b.part} className="px-4 pt-8">
      <h2 className="type-section mb-2">{b.name}</h2>
      <ol className="overflow-hidden rounded-[4px] bg-card">
        {b.rows.map((r) => {
          const out = gone.get(r.name);
          const mate = ctx.mate?.(r.name);
          const big = r.place === 1 && led < 3 && b.rows.length > led;
          return (
            <li key={r.name} className="border-t border-border first:border-t-0">
              <button
                type="button"
                data-board-row={r.name}
                onClick={() => onFace(r.name)}
                aria-label={`${r.place}: ${ctx.call(r.name)}${mate ? ` with ${mate}` : ""}${b.kind === "score" ? `, ${r.n}` : ""}${out ? `, ${out}` : ""}${yours.has(r.name) ? ", yours" : ""}. Their night`}
                className={`nd-press flex w-full items-center gap-3 pl-3 pr-3.5 text-left ${big ? "min-h-[80px] bg-plate py-2 text-plate-foreground" : "min-h-[52px] py-1.5"}`}
              >
                <b className={`type-num w-6 flex-none text-center ${big ? "text-num" : "text-num-row"} ${r.place === 1 ? "" : "text-muted-foreground"}`}>{r.place}</b>
                <span className="relative flex-none">
                  <Pic name={r.name} ctx={ctx} size={big ? 60 : 40} gone={!!out} />
                  {yours.has(r.name) && <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white shadow-[0_2px_4px_rgba(0,0,0,.6)]" />}
                </span>
                <span className="min-w-0 flex-1">
                  {big ? (
                    <b className="type-caption block text-num-lead leading-none">
                      <FitLine className="name-gap" sizes={[26, 24, 22, 20, 18, 16]}>{ctx.call(r.name)}</FitLine>
                    </b>
                  ) : (
                    <b className={`type-row block leading-tight ${out ? "text-muted-foreground" : ""}`}>
                      <FitName px={15}>{ctx.call(r.name)}</FitName>
                    </b>
                  )}
                  {(mate || out) && (
                    <span className={`type-small block leading-tight ${big ? "mt-1 text-plate-muted" : "text-muted-foreground"}`}>
                      {out && <b className="font-semibold text-live">{out}</b>}
                      {out && mate && " · "}
                      {mate && `with ${mate}`}
                    </span>
                  )}
                </span>
                {b.kind === "score" && (
                  <>
                    <span aria-hidden className={`relative h-2 flex-none overflow-hidden rounded-[1px] bg-secondary ${big ? "w-[24%]" : "w-[30%]"}`}>
                      <i className={`absolute inset-y-0 left-0 ${out ? "bg-foreground/35" : "bg-foreground/70"}`} style={{ width: `${Math.max(0, r.n / top) * 100}%` }} />
                    </span>
                    <b className={`type-num w-9 flex-none text-right ${big ? "text-headline-card" : "text-num"}`}>{r.n}</b>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
