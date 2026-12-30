"use client";

import type { TableCol } from "@/lib/stats/table";
import { useSeasonStats } from "../data";

// A question about a moment, its track record (docs/PLAN-player-stats.md, "Which moves get Pick · Stats": "in 5 of 7 shows, a dot a
// part, the most in one"): over the episodes you've seen, which had it, from the show's stats at your mark. Nothing past it.

export function TrackRecord({ seasonId, col }: { seasonId: string; col: TableCol }) {
  const d = useSeasonStats(seasonId, null).data;
  if (!d || d.through < 1) return null;
  const keys = new Set(Object.keys(col.of));
  const per = new Map<number, number>();
  for (const c of d.cast) for (const [ep, key, , units] of c.events) if (keys.has(key)) per.set(ep, (per.get(ep) ?? 0) + Math.max(1, units || 1));
  // Who went home, and how, isn't among the stats: a question about that counts these.
  for (const c of d.cast) for (const [ep, key] of c.ways ?? []) if (keys.has(key)) per.set(ep, (per.get(ep) ?? 0) + 1);
  const eps = Array.from({ length: d.through }, (_, i) => i + 1).slice(-12);
  const hits = eps.filter((n) => (per.get(n) ?? 0) > 0).length;
  const most = Math.max(0, ...eps.map((n) => per.get(n) ?? 0));
  return (
    <div data-track-record className="mb-3 rounded-[6px] bg-secondary px-3 py-2.5">
      <p className="flex items-baseline justify-between gap-2 text-detail">
        <span className="min-w-0">
          <b className="font-bold">{col.label}</b>
          <span className="text-muted-foreground">
            {" "}
            · in {hits} of the last {eps.length} {eps.length === 1 ? "episode" : "episodes"}
          </span>
        </span>
        {most > 1 && <span className="flex-none text-muted-foreground">the most in one: {most}</span>}
      </p>
      <div className="mt-2 flex gap-1" aria-hidden>
        {eps.map((n) => (
          <span key={n} className="flex flex-1 flex-col items-center gap-0.5">
            <i className={`block size-2.5 rounded-full ${(per.get(n) ?? 0) > 0 ? "bg-foreground" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"}`} />
            <small className="text-[10px] text-muted-foreground">{n}</small>
          </span>
        ))}
      </div>
    </div>
  );
}
