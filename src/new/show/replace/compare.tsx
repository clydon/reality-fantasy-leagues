"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { SeasonFace } from "../../face/season-face";
import { Segmented } from "../../settings/controls";
import { Head } from "./faces";
import { num, type Someone } from "./types";

// The same people as a table, for whoever wants the numbers (docs/design-round/replacements-spec.md): every episode as a bar on one scale, so they compare down
// the page, ranked by what's asked for. A row picks, as a face does; the face and the name open their card, as everywhere.

type By = "all" | "last3" | "best";
const sum = (xs: (number | null)[]) => xs.reduce<number>((t, x) => t + (x ?? 0), 0);
const VALUE: Record<By, (f: Someone) => number> = {
  all: (f) => f.points,
  last3: (f) => sum(f.weeks.slice(-3)),
  best: (f) => Math.max(0, ...f.weeks.map((x) => x ?? 0)),
};
const H = 34;

export function Compare({ free, out, chosen, seasonId, leagueId, episodes, onPick }: { free: Someone[]; /** Whoever they'd be in for, to measure by. */ out?: Someone; chosen: string[]; seasonId: string; leagueId: string; /** The first and the last one played. */ episodes: [number, number]; onPick: (id: string) => void }) {
  const [by, setBy] = useState<By>("all");
  // Whose card is open, and kept while it slides away.
  const [who, setWho] = useState<Someone | null>(null);
  const [open, setOpen] = useState(false);
  const rows = [...free].sort((a, b) => VALUE[by](b) - VALUE[by](a) || a.name.localeCompare(b.name));
  const all = [...free, ...(out ? [out] : [])].flatMap((f) => f.weeks.map((x) => x ?? 0));
  // Zero stands where it would on one scale for everybody: what cost points hangs under it.
  const max = Math.max(1, ...all), min = Math.min(0, ...all);
  const up = Math.round((max / (max - min)) * H);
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
          // A long season's bars share the room twelve have.
          const wide = Math.min(7, Math.floor(84 / Math.max(1, f.weeks.length)) - 2);
          return (
            <li key={f.id} data-compare-row={f.name} className={`flex min-h-[64px] items-center gap-2.5 border-t border-border py-1.5 first:border-t-0 ${on ? "chosen -mx-1.5 rounded-[3px] px-1.5" : ""}`}>
              <button type="button" onClick={() => (setWho(f), setOpen(true))} className="nd-press flex min-w-0 flex-1 items-center gap-2.5 text-left">
                <Head who={f} size={44} out={gone} />
                <span className="min-w-0 flex-1">
                  <b className={`type-row block ${gone ? "text-muted-foreground" : ""}`}>{gone ? `${f.name}, out` : f.name}</b>
                  {/* (Not on the narrowest phones, where two words of it fit: it's on their card.) */}
                  {f.why && <small className="line-clamp-2 text-pretty text-badge leading-tight text-muted-foreground max-[359px]:hidden">{f.why}</small>}
                </span>
              </button>
              <span role="img" aria-label={`Points by episode: ${f.weeks.map((x) => (x == null ? "out" : num(x))).join(", ")}`} className="relative flex flex-none gap-[2px]" style={{ height: H }}>
                {f.weeks.map((x, i, xs) => {
                  const v = x ?? 0;
                  const h = v === 0 ? 0 : Math.max(2, Math.round((Math.abs(v) / (max - min)) * H));
                  const lit = !gone && (by !== "last3" || i >= xs.length - 3);
                  return (
                    <i key={i} className="relative block" style={{ width: Math.max(2, wide), height: H }}>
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
                  <button type="button" data-compare-pick={f.name} onClick={() => onPick(f.id)} className="nd-press h-10 w-full rounded-[3px] text-body-small font-bold outline-1 -outline-offset-1 outline-edge">
                    Pick
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="type-small pt-2 text-muted-foreground">
        Points each episode, {episodes[0]} to {episodes[1]}
      </p>
      <SeasonFace
        seasonId={seasonId}
        who={who && { name: who.full, photo: who.photo }}
        from={{ game: leagueId }}
        open={open}
        onOpenChange={setOpen}
        choose={who && who !== out && !chosen.includes(who.id) ? { label: `Pick ${who.name}`, onChoose: () => (setOpen(false), onPick(who.id)) } : undefined}
      />
    </div>
  );
}
