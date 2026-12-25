"use client";

// The one you tapped, on the app's own component for a game nobody's made yet (src/new/start/board.tsx), held here as the wall holds it: what start.tsx draws from the lab's pieces.
import { useMemo, useState } from "react";
import type { BoardFace } from "@/lib/game/game-board";
import { stepsOf } from "@/lib/game/game-steps";
import { factsOf, making, type Making, type StartBoard } from "@/lib/game/start-board";
import { startWord } from "@/lib/sports/make-game";
import { Steps } from "../../manage/board/steps";
import { MakeBoard } from "../../start/board";
import { Go, headshot, Lab, PEOPLE, STARS, TEAMS, COUCH, type World } from "./kit";
import { NFL, PAGES, SHOW } from "./games";
import { gameOf, type Kind } from "./start";

/** The lab's season and couch, as the server says a real one's (server/start-board.ts). */
export function boardOf(world: World, sport: boolean): StartBoard {
  const se = sport ? NFL : SHOW;
  const face = (c: World["cast"][number]): BoardFace => ({ id: c.id, name: c.call, photo: c.photo });
  return {
    season: se,
    facts: sport ? { sport: "football/nfl", starts: startWord("football/nfl"), games: 14 } : { sport: null, phases: { merged: "the merge", merge: "the merge" }, group: "Tribe", pairs: false },
    people: COUCH.map((w, i) => ({ id: PEOPLE[w].id, userId: PEOPLE[w].id, name: PEOPLE[w].name, ...(i ? { asked: true as const } : { you: true as const, role: "runs" as const }) })),
    cast: sport ? STARS.map((s) => ({ id: s.id, name: s.last, photo: headshot(s.id), colour: TEAMS[s.team].color })) : world.cast.filter((c) => !c.out || c.out > 7).map(face),
    gone: sport ? null : { ...face(world.cast.find((c) => c.out && c.out <= 7)!), out: true },
    starts: [...Array.from({ length: se.total - se.next + 1 }, (_, i) => se.next + i), ...(sport ? [] : [{ phase: "merged" }])],
    ends: [...Array.from({ length: se.total - se.next }, (_, i) => se.next + i), ...(sport ? [] : [{ phase: "merged" }]), null],
    runs: { choices: ["own", "live", "strict"], recommended: sport ? "live" : "own", exclusive: "live", alone: sport ? "own" : null },
    worth: sport ? [] : world.top.map((t) => ({ id: t.id, says: t.label, show: t.points, of: t.id })),
    saved: sport ? [] : [{ id: "couch", name: "Couch rules", base: "show", points: {} }],
    usual: {},
    airsAt: null,
  };
}
export function MakeOne({ world, sport = false, k, len }: { world: World; sport?: boolean; k: Kind; len: string }) {
  const on = useMemo(() => boardOf(world, sport), [world, sport]);
  const [came] = useState(() => gameOf(k, sport, len).spec());
  const [g, setG] = useState<Making>(() => making(came, on));
  const one = len === "one" || len === "game" || len === "week";
  return (
    <Lab world={world} sport={sport}>
      <main className="px-4 pb-6 pt-4">
        <h1 className="type-title mb-3 text-[42px] leading-[.86]">{k.name}</h1>
        <Steps of={stepsOf(g.spec, { part: on.season.part, sport: on.facts.sport })} />
        <MakeBoard on={on} page={sport ? PAGES.sport : PAGES.show} g={g} came={came} onChange={setG} without={one ? ["season"] : undefined} onInvite={() => {}} />
      </main>
      <div data-made={factsOf(on, g).points?.name ?? ""} className="sticky bottom-0 z-10 border-t border-border bg-background px-4 pb-4 pt-3"><Go line={one ? "Tonight" : `From ${sport ? "Week" : "Episode"} ${on.season.next}`}>Start it</Go></div>
    </Lab>
  );
}
