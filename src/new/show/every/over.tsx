"use client";

// Castaways' own pages (page.tsx) over a game or a card, a level in a sheet's stack (game-sheets.tsx EveryLevel): the same two people side by side, the same stat.
import { useEffect, useMemo } from "react";
import type { ShowData } from "../use-show";
import { HeldRows, useEvery } from "./page";
import { OverContext } from "./pieces";
import { StatPage } from "./stat";
import { TwoPage } from "./people";

export function EveryOver({ show, seasonId, at, doors, onNamed }: { show: ShowData; seasonId: string; at: { two: [string, string] } | { stat: string; who?: string }; doors: NonNullable<React.ContextType<typeof OverContext>>; /** What the stat's called, for the sheet's own title. */ onNamed: (name: string) => void }) {
  const { ctx, error, retry } = useEvery(seasonId, show);
  const s = ctx && "stat" in at ? ctx.book.statOf(at.stat) : null;
  const label = s?.label ?? null;
  useEffect(() => void (label && onNamed(label)), [label, onNamed]);
  const who = "stat" in at ? at.who : undefined;
  const over = useMemo(() => ({ ...doors, who }), [doors, who]);
  if (!ctx)
    return error ? (
      <div role="alert" className="py-4">
        <p className="text-body">Couldn&rsquo;t load the stats. Check your connection.</p>
        <button type="button" onClick={retry} className="nd-press type-button mt-3 flex h-12 items-center rounded-[3px] px-4 outline-1 -outline-offset-1 outline-edge">
          Try again
        </button>
      </div>
    ) : (
      <HeldRows n={6} />
    );
  const [a, b] = "two" in at ? at.two.map((n) => ctx.book.who.get(n)) : [];
  return (
    <OverContext value={over}>
      {/* Edge to edge, as its own page is. */}
      <div className="-mx-4">{s ? <StatPage key={s.key} ctx={ctx} s={s} /> : a && b ? <TwoPage ctx={ctx} a={a} b={b} /> : <p className="px-4 py-4 text-body text-muted-foreground">Nothing counted for them yet, as far as you&rsquo;ve watched.</p>}</div>
    </OverContext>
  );
}
