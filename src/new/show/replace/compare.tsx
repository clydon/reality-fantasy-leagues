"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Segmented } from "../../settings/controls";
import { Head } from "./faces";
import { num, type Someone } from "./types";

// The same people as a table, for whoever wants the numbers (docs/design-round/replacements-spec.md): every episode as a bar on one scale, so they compare down
// the page, ranked by what's asked for. A row picks, as a face does.

type By = "all" | "last3" | "best";
const sum = (xs: (number | null)[]) => xs.reduce<number>((t, x) => t + (x ?? 0), 0);
const VALUE: Record<By, (f: Someone) => number> = {
  all: (f) => f.points ?? 0,
  last3: (f) => sum((f.weeks ?? []).slice(-3)),
  best: (f) => Math.max(0, ...(f.weeks ?? []).map((x) => x ?? 0)),
};

export function Compare({ free, out, chosen, episode, onPick }: { free: Someone[]; /** Whoever they'd be in for, to measure by. */ out?: Someone; chosen: string[]; /** The last one played. */ episode: number; onPick: (who: Someone) => void }) {
  const [by, setBy] = useState<By>("all");
  const rows = [...free].sort((a, b) => VALUE[by](b) - VALUE[by](a) || a.name.localeCompare(b.name));
  const all = [...free, ...(out ? [out] : [])].flatMap((f) => (f.weeks ?? []).map((x) => x ?? 0));
  const max = Math.max(1, ...all), min = Math.min(0, ...all);
  // Zero stands where it would on one scale for everybody: what cost points hangs under it.
  const H = 34, up = Math.round((max / (max - min)) * H);
  return (
    <div data-compare={by}>
      <Segmented
        label="Best first by"
        options={[
          { id: "all" as const, title: "All season" },
          { id: "last3" as const, title: "Last 3" },
          { id: "best" as const, title: "Best episode" },
        ]}
        value={by}
        attrs={(id) => ({ "data-by": id })}
        onPick={setBy}
      />
      <ul className="mt-2">
        {[...(out ? [out] : []), ...rows].map((f) => {
          const gone = f === out;
          const on = chosen.includes(f.id);
          return (
            <li key={f.id} data-compare-row={f.name} className={`flex min-h-[64px] items-center gap-2.5 border-t border-border py-1.5 first:border-t-0 ${on ? "chosen -mx-1.5 rounded-[3px] px-1.5" : ""}`}>
              <Head who={f} size={44} out={gone} />
              <span className="min-w-0 flex-1">
                <b className={`type-row block ${gone ? "text-muted-foreground" : ""}`}>{gone ? `${f.name}, out` : f.name}</b>
                {f.why && <small className="block text-pretty text-badge leading-tight text-muted-foreground">{f.why}</small>}
              </span>
              <span role="img" aria-label={`Points by episode: ${(f.weeks ?? []).map((x) => (x == null ? "out" : num(x))).join(", ")}`} className="relative flex flex-none gap-[2px]" style={{ height: H }}>
                {(f.weeks ?? []).map((x, i, xs) => {
                  const v = x ?? 0;
                  const h = v === 0 ? 0 : Math.max(2, Math.round((Math.abs(v) / (max - min)) * H));
                  const lit = !gone && (by !== "last3" || i >= xs.length - 3);
                  return (
                    <i key={i} className="relative block w-[7px]" style={{ height: H }}>
                      <i className={`absolute block w-full ${v < 0 ? "bg-chart-1" : lit ? "bg-foreground" : "bg-foreground/35"}`} style={v < 0 ? { top: up + 1, height: h } : { top: up - h, height: h }} />
                    </i>
                  );
                })}
                <i aria-hidden className="absolute inset-x-0 block h-px bg-edge" style={{ top: up }} />
              </span>
              <b className={`type-num w-9 flex-none text-right text-num-lead ${gone ? "text-muted-foreground" : ""}`} style={{ fontSize: 20 }}>
                {num(VALUE[by](f))}
              </b>
              <span className="grid w-[58px] flex-none place-items-center">
                {gone ? null : on ? (
                  <Check className="size-5" strokeWidth={3} aria-label="Picked" />
                ) : (
                  <button type="button" data-compare-pick={f.name} onClick={() => onPick(f)} className="nd-press h-10 w-full rounded-[3px] text-body-small font-bold outline-1 -outline-offset-1 outline-edge">
                    Pick
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="type-small pt-2 text-muted-foreground">Points each episode, 1 to {episode}</p>
    </div>
  );
}
