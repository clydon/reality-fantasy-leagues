"use client";

// The one you tapped, on the app's own component for a game nobody's made yet (src/new/start/board.tsx), held here as the wall holds it: what start.tsx draws from the lab's pieces.
import { useMemo, useState } from "react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import { lineOf, type BoardFace, type Spec } from "@/lib/game/game-board";
import { stepsOf } from "@/lib/game/game-steps";
import { factsOf, making, type Making, type StartBoard } from "@/lib/game/start-board";
import { startWord } from "@/lib/sports/make-game";
import { Steps } from "../../manage/board/steps";
import { MakeBoard, type MakeBoardProps } from "../../start/board";
import { Go, headshot, Lab, PEOPLE, STARS, TEAMS, COUCH, type World } from "./kit";
import { NFL, PAGES, SHOW, SHOW_PG } from "./games";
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
    // (Every moment the season's rulebook has, at what it's worth there: what a real season's has.)
    worth: sport ? [] : SHOW_PG.moments.flatMap((m) => { const show = (m as { defaultPoints?: number | { exclusive: number; shared: number } | null }).defaultPoints; return show ? [{ id: m.id, says: m.label ?? m.id, show, of: m.id }] : []; }),
    saved: sport ? [] : [{ id: "couch", name: "Couch rules", base: "show", points: {} }],
    hints: sport ? null : ["Someone cries", "A blindside", "Someone quits"],
    usual: {},
    airsAt: null,
  };
}
type Starts = NonNullable<MakeBoardProps["starts"]>;
/** `made`: what's been changed on it already. */
export function MakeOne({ world, sport = false, k, len, starts, made }: { world: World; sport?: boolean; k: Kind; len: string; starts?: Starts; made?: (s: Spec, pg: PageFacts) => Spec }) {
  const on = useMemo(() => boardOf(world, sport), [world, sport]);
  const [came] = useState(() => gameOf(k, sport, len).spec());
  const [g, setG] = useState<Making>(() => making(made ? made(came, C.pageFacts(sport ? PAGES.sport : PAGES.show, { line: lineOf(on.season) })) : came, on));
  const one = len === "one" || len === "game" || len === "week";
  return (
    <Lab world={world} sport={sport}>
      <main className="px-4 pb-6 pt-4">
        <h1 className="type-title mb-3 text-headline leading-[.86]">{k.name}</h1>
        <Steps of={stepsOf(g.spec, { part: on.season.part, sport: on.facts.sport })} />
        <MakeBoard on={on} page={sport ? PAGES.sport : PAGES.show} g={g} came={came} onChange={setG} without={one ? ["season"] : undefined} onInvite={() => {}} starts={starts} />
      </main>
      <div data-made={factsOf(on, g).points?.name ?? ""} className="sticky bottom-0 z-10 border-t border-border bg-background px-4 pb-4 pt-3"><Go line={one ? "Tonight" : `From ${sport ? "Week" : "Episode"} ${on.season.next}`}>Start it</Go></div>
    </Lab>
  );
}

/** Each kind of row and control there is that isn't one number or one choice, open on a game that has it. */
export const MADE: Record<string, { k: string; sport?: "season" | "game" | "week"; starts: Starts; made?: (s: Spec, pg: PageFacts) => Spec }> = {
  double: { k: "h2h", starts: { row: "times.on" }, made: (s, pg) => C.setControl(s, "times", "on", [10, "finale"], pg) },
  pool: { k: "h2h", starts: { row: "pool.who" } },
  must: { k: "h2h", starts: { row: "pool.needs" }, made: (s, pg) => C.setControl(s, "pool", "needs", { "gender:Woman": 1 }, pg) },
  playoffs: { k: "h2h", starts: { row: "matchups.from" } },
  day: { k: "h2h", starts: { row: "room.at" } },
  out: { k: "traitors", starts: { row: "traitors.reveal" } },
  "out-short": { k: "fantasy", starts: { row: "replacements.short" }, made: (s, pg) => C.setControl(C.applyChange(s, "replacements", pg), "replacements", "replace", "whenShort", pg) },
  "out-swaps": { k: "fantasy", starts: { part: "out" }, made: (s, pg) => C.setControl(C.applyChange(s, "waivers", pg), "waivers", "swaps", 2, pg) },
  "out-between": { k: "outlast", starts: { row: "waivers.every" }, made: (s, pg) => C.applyChange(s, "waivers", pg) },
  "out-waivers": { k: "sp-league", sport: "season", starts: { part: "out" } },
  "out-after": { k: "sp-league", sport: "season", starts: { row: "waivers.after" } },
  back: { k: "lives", starts: { row: "standing.before" } },
  rides: { k: "sheet", starts: { row: "standing.on" }, made: (s, pg) => C.applyChange(s, "standing", pg) },
  twists: { k: "fantasy", starts: { row: "toptwist.of" }, made: (s, pg) => C.applyChange(s, "toptwist", pg) },
  names: { k: "teams", starts: { row: "teams.names" } },
  prices: { k: "cap", starts: { row: "cap.ceiling" } },
  stages: { k: "redraft", starts: { part: "stages" }, made: (s, pg) => C.setControl(s, "overall", "by", "places", pg) },
  lineup: { k: "sp-league", sport: "season", starts: { part: "team" } },
  hurt: { k: "sp-league", sport: "season", starts: { row: "ir.takes" } },
  weeks: { k: "sp-league", sport: "season", starts: { row: "matchups.from" } },
  positions: { k: "sp-game-draft", sport: "game", starts: { row: "pool.needs" } },
  points: { k: "h2h", starts: { part: "points" } },
  stats: { k: "sp-league", sport: "season", starts: { part: "points" } },
  some: { k: "fantasy", starts: { part: "points" }, made: (s, pg) => C.applyChange(s, "only", pg) },
  chosen: { k: "objectives", starts: { part: "pick" } },
  asks: { k: "sheet", starts: { part: "asks" } },
  ask: { k: "sheet", starts: { part: "asks", ask: 1 } },
  another: { k: "sheet", starts: { part: "asks", ask: "add" } },
  own: { k: "sheet", starts: { part: "asks", ask: 3 }, made: (s, pg) => C.addOwnQuestion(s, "Does somebody win by fire", { answer: "yesNo", by: "research", moment: "wonFireMaking" }, pg).spec },
  "some-none": { k: "fantasy", starts: { part: "points" }, made: (s, pg) => { const x = C.setControl(C.applyChange(s, "only", pg), "only", "of", ["wonFireMaking"], pg); return C.setControl(x, "shows", "points", { id: "wonFireMaking", points: 0 }, pg); } },
  bet: { k: "bank", starts: { part: "asks", ask: 0 } },
  squares: { k: "sp-squares", sport: "game", starts: { part: "squares" } },
};
