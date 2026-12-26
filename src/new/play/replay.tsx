"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useCurrentCouch, useHome, useWhatIf, useWhatIfs, type GameView } from "../data";
import { useShow } from "../show/use-show";
import { LookProvider, usePeopleLook } from "../show/people-look";
import { first, isBot, RunCard, useRun, type Run } from "./run-card";

/** Who played it: the couch by how many they are, never a computer player. */
const names = (g: GameView) => {
  const others = g.table.filter((x) => !x.you && !isBot(x)).map((x) => first(x.name));
  return !others.length ? "you" : others.length === 1 ? `you and ${others[0]}` : others.length === 2 ? "you three" : `all ${others.length + 1} of you`;
};

// A kind of game already played on this season, on its card (docs/PLAN-play.md): for the front of Start a game, under a game's first move, or in
// its place where the first move isn't one person's to make. Nothing where there's none to show yet: the card stands without it.
export function Replay({ seasonId, couchId, kind, title = true, className = "" }: { seasonId: string; couchId: string; kind: string; title?: boolean; className?: string }) {
  const list = useWhatIfs(seasonId, couchId).data;
  const has = !!list?.kinds.some((k) => k.id === kind && !k.old);
  const run = useWhatIf(seasonId, couchId, has ? kind : null).data as Run | undefined;
  return run ? <Played run={run} seasonId={seasonId} title={title} className={className} /> : null;
}

function Played({ run, seasonId, title, className }: { run: Run; seasonId: string; title: boolean; className: string }) {
  const { data: home } = useHome();
  const couch = useCurrentCouch(home);
  const look = usePeopleLook((couch?.members ?? []).map((x) => ({ id: x.userId, name: x.name })));
  const show = useShow(seasonId);
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.5 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const r = useRun(run, on, false);
  return (
    <div ref={ref} data-replay-of={run.base} className={className}>
      {title && (
        <p className="mb-2 flex min-h-8 items-center justify-between text-row font-bold">
          If {names(run.weeks[run.weeks.length - 1])} had played from Episode {run.from}
          {r.done && (
            <button type="button" aria-label="Play it again" onClick={r.again} className="nd-press -my-2 -mr-2 grid size-11 place-items-center text-muted-foreground">
              <RotateCcw className="size-4" aria-hidden />
            </button>
          )}
        </p>
      )}
      {show.header && show.space ? (
        <LookProvider look={look}>
          <RunCard run={run} show={show} r={r} as="few" />
        </LookProvider>
      ) : (
        <div aria-busy className="h-[260px] animate-pulse rounded-[4px] bg-secondary" />
      )}
    </div>
  );
}
