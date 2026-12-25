"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Segmented } from "../../settings/controls";
import { Avatar } from "../../ui/bars";
import { Face } from "../parts";
import { andList, num, type Friend, type Someone } from "./types";

// The same people as a table, for whoever wants the numbers (docs/design-round/replacements-spec.md): every episode as a bar on one scale, so they compare down
// the page, ranked by what's asked for. A row picks, as a face does.

type By = "all" | "last3" | "best";
const sum = (xs: (number | null)[]) => xs.reduce<number>((t, x) => t + (x ?? 0), 0);
const VALUE: Record<By, (f: Someone) => number> = {
  all: (f) => f.points ?? 0,
  last3: (f) => sum((f.weeks ?? []).slice(-3)),
  best: (f) => Math.max(0, ...(f.weeks ?? []).map((x) => x ?? 0)),
};

export function Compare({ free, also = {}, chosen, episode, onPick }: { free: Someone[]; also?: Record<string, Friend[]>; chosen: string[]; /** The last one played. */ episode: number; onPick: (who: Someone) => void }) {
  const [by, setBy] = useState<By>("all");
  const rows = [...free].sort((a, b) => VALUE[by](b) - VALUE[by](a) || a.name.localeCompare(b.name));
  const all = free.flatMap((f) => (f.weeks ?? []).map((x) => x ?? 0));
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
        {rows.map((f) => {
          const on = chosen.includes(f.id);
          const with_ = also[f.id] ?? [];
          return (
            <li key={f.id} className="border-t border-border first:border-t-0">
              <button type="button" data-compare-row={f.name} aria-pressed={on} onClick={() => onPick(f)} className={`nd-press flex min-h-[60px] w-full items-center gap-3 px-1.5 py-1.5 text-left ${on ? "chosen" : ""}`}>
                <Face src={f.photo} name={f.name} className="size-11 flex-none rounded-[3px]" />
                <span className="min-w-0 flex-1">
                  <b className="type-row block">{f.name}</b>
                  {with_.length > 0 && (
                    <span className="mt-0.5 flex items-center gap-1 text-detail text-muted-foreground">
                      {with_.map((x) => (
                        <Avatar key={x.id} id={x.id} name={x.name} size={18} />
                      ))}
                      <span className="truncate">{andList(with_.map((x) => x.name))}</span>
                    </span>
                  )}
                </span>
                <span role="img" aria-label={`Points by episode: ${(f.weeks ?? []).map((x) => (x == null ? "out" : num(x))).join(", ")}`} className="relative flex flex-none gap-[3px]" style={{ height: H }}>
                  {(f.weeks ?? []).map((x, i, xs) => {
                    const v = x ?? 0;
                    const h = v === 0 ? 0 : Math.max(2, Math.round((Math.abs(v) / (max - min)) * H));
                    const lit = by !== "last3" || i >= xs.length - 3;
                    return <i key={i} className={`relative block w-[8px]`} style={{ height: H }}><i className={`absolute block w-full ${v < 0 ? "bg-chart-1" : lit ? "bg-foreground" : "bg-foreground/35"}`} style={v < 0 ? { top: up + 1, height: h } : { top: up - h, height: h }} /></i>;
                  })}
                  <i aria-hidden className="absolute inset-x-0 block h-px bg-edge" style={{ top: up }} />
                </span>
                <b className="type-num w-10 flex-none text-right text-num">{num(VALUE[by](f))}</b>
                <span className={`w-5 flex-none ${on ? "" : "invisible"}`}>
                  <Check className="size-5" strokeWidth={3} aria-hidden />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="type-small pt-2 text-muted-foreground">Points each episode, 1 to {episode}</p>
    </div>
  );
}
