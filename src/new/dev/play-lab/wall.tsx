"use client";

// The wall (docs/design-round/play-shape.md): every kind of game, playing at once on one real season, a phone's width each. The user's own
// tool: flip through, spot what looks old, send it back. It's today's look because it's today's card. Dev only here; admins' in the app.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ShowData } from "../../screens/show-space";
import { pictureOf } from "@/lib/game/card-picture";
import { RunCard, useRun, LINE, type Run } from "./what-if";

export interface WallIndex {
  label: string;
  games: { id: string; name: string; plain: string | null; ok: boolean; why: string | null; ms: number | null }[];
}
/** Whether its picture is its own, or the points race any game falls back to. */
const own = (r: Run) => {
  const p = pictureOf(r.weeks[r.weeks.length - 1]);
  return !!p && p.kind !== "race";
};

export function Wall({ index, runs, withShow }: { index: WallIndex; runs: Run[]; withShow: (r: Run, f: (s: ShowData) => ReactNode) => ReactNode }) {
  const [only, setOnly] = useState<"all" | "own" | "none" | "stuck">("all");
  const [low, setLow] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("low"));
  const by = new Map(runs.map((r) => [r.base, r]));
  const rows = index.games.map((g) => ({ g, r: by.get(g.id) ?? null })), has = rows.filter((x) => x.r && own(x.r)), race = rows.filter((x) => x.r && !own(x.r)), stuck = rows.filter((x) => !x.r);
  const shown = only === "own" ? has : only === "none" ? race : only === "stuck" ? stuck : rows;
  const tab = (id: typeof only, label: string, n: number) => (
    <button key={id} type="button" aria-pressed={only === id} onClick={() => setOnly(id)} className={`nd-press h-11 flex-none rounded-[3px] px-3 text-row font-semibold ${only === id ? "bg-white/20" : "text-muted-foreground"}`}>
      {label} <span className="type-num text-num-row">{n}</span>
    </button>
  );
  return (
    <div data-wall={rows.length} className="px-4 pt-[74px]">
      <p className="type-row">{index.label}</p>
      <div className="-mx-4 mt-1 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none]">
        {tab("all", "All", rows.length)}
        {tab("own", "Own picture", has.length)}
        {tab("none", "Points race", race.length)}
        {tab("stuck", "Can't play yet", stuck.length)}
        <button type="button" aria-pressed={low} onClick={() => setLow(!low)} className={`nd-press h-11 flex-none rounded-[3px] px-3 text-row font-semibold ${low ? "bg-white/20" : "text-muted-foreground"}`}>
          In a long list
        </button>
      </div>
      <div className="mt-3 grid gap-7 [grid-template-columns:repeat(auto-fill,minmax(min(100%,358px),1fr))]">
        {shown.map(({ g, r }) => (
          <section key={g.id} data-kind={g.id} className="min-w-0">
            <h2 className="type-tab flex items-baseline gap-2.5" style={{ fontSize: 24 }}>
              {g.name}
              <span className="type-small font-normal text-muted-foreground">{g.id}</span>
            </h2>
            <p className={`mt-1 type-small ${LINE[g.id] ? "text-foreground" : "text-live"}`}>{LINE[g.id] ?? "No line written yet"}</p>
            {r ? withShow(r, (show) => <Live run={r} show={show} low={low} />) : <p className="mt-2 rounded-[4px] bg-card px-3.5 py-5 type-row font-normal text-muted-foreground">{g.why}</p>}
          </section>
        ))}
      </div>
    </div>
  );
}
function Live({ run, show, low }: { run: Run; show: ShowData; low: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const r = useRun(run, on);
  return (
    <div ref={ref}>
      <RunCard run={run} show={show} r={r} size={low ? "low" : "full"} className="mt-2.5" />
    </div>
  );
}
