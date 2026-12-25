// The lab's couch and cast as a real game hands them over (lib/game/game-board.ts BoardPictures, BoardFacts): who's in the pictures, what's worth points, how it ended. Made up, but for
// the season's faces: the drawings themselves are the app's (src/new/manage/board).
import type { BoardFace, BoardFacts, BoardPictures, BoardSeason, BoardSeat, Spec } from "@/lib/game/game-board";
import { POINTS_NAMES } from "@/lib/game/scoring-worth";
import { statPoints } from "@/lib/sports/points-glance";
import { startWord } from "@/lib/sports/make-game";
import { COUCH, headshot, PEOPLE, STARS, TEAMS, type Who, type World } from "./kit";

const seat = (w: Who): BoardSeat => ({ id: PEOPLE[w].id, userId: w === "bot" ? null : PEOPLE[w].id, name: PEOPLE[w].name });
const id = (w: Who) => PEOPLE[w].id;
const TEAM = (t: keyof typeof TEAMS) => ({ key: `team:football/nfl:${TEAMS[t].id}`, short: t, colour: TEAMS[t].color });
const COST = [34, 28, 22, 16, 12, 9, 7, 5];

/** Everybody in it: you, then the rest of the couch, then more like them for a crowd. */
export const seatsOf = (n: number, runs: Who): BoardSeat[] =>
  Array.from({ length: n }, (_, i) => {
    const w = COUCH[i % COUCH.length];
    const extra = i >= COUCH.length;
    return { ...seat(w), ...(extra ? { id: `${id(w)}-${i}`, name: i % 3 ? PEOPLE[w].name : "Christopher" } : {}), ...(i === 0 ? { you: true as const } : {}), ...(!extra && w === runs ? { role: "runs" as const } : {}) };
  });

export function picturesOf(world: World, spec: Spec, sport: boolean, seats: BoardSeat[]): BoardPictures {
  const inn = world.cast.filter((c) => !c.out || c.out > 7);
  const castaway = (c: World["cast"][number]): BoardFace => ({ id: c.id, name: c.call, photo: c.photo });
  const all: BoardFace[] = sport ? STARS.map((s) => ({ id: s.id, name: s.last, photo: headshot(s.id), colour: TEAMS[s.team].color })) : inn.map(castaway);
  const at = (i: number) => all[i % all.length];
  const gone = sport ? at(8) : castaway(world.cast.find((c) => c.out && c.out <= 7)!);
  const each: number = spec.get?.each ?? 1;
  const best: number = spec.count?.best ?? 0;
  const stages = (spec.stages ?? []) as { id: string }[];
  return {
    people: seats,
    team: Array.from({ length: Math.max(3, each) }, (_, i) => ({ ...at(i), id: `${at(i).id}-${i}`, ...(spec.get?.budget ? { price: COST[i % 8] } : {}), ...(i < best ? { best: true as const } : {}) })),
    captain: at(0),
    others: Array.from({ length: 9 }, (_, i) => at(i)),
    gone,
    came: at(3),
    theirs: { face: { ...gone, out: true as const }, who: id("mo") },
    picks: [1, 4, 7].map((i, k) => ({ ...at(i), right: k !== 1 })),
    places: [[0, 0.92, 9], [3, 0.58, 6], [6, 0.26, 3]].map(([i, far, points]) => ({ face: at(i), far, points })),
    sides: [[id("sam"), id("kim")], [id("mo"), id("rose")]],
    order: (["sam", "mo", "rose"] as Who[]).map(id),
    weeks: (["sam", "mo", "sam", "rose"] as Who[]).map((w, i) => ({ at: i + 1, who: id(w) })),
    finals: (["sam", "rose", "mo", "kim"] as Who[]).slice(0, spec.rank?.playoffs?.teams ?? 2).map(id),
    worth: 148,
    match: { away: TEAM("MIN"), home: TEAM("DET"), mine: "away" },
    stages: Object.fromEntries(stages.map((x, i) => [x.id, [0, 1, 2].map((k) => at(i * 3 + k))])),
  };
}

const TOP: [string, number][] = [["Immunity", 3.5], ["Tribe win", 2], ["Idol", 2.5], ["Idol found", 1], ["A vote", -1], ["Voted out", -2]];
/** What a game's own words can't say by themselves. */
export const factsOf = (world: World, spec: Spec, league: string | null, se: BoardSeason, over: boolean): BoardFacts => ({
  sport: league,
  starts: league ? startWord(league) : null,
  phases: { merged: "the merge", merge: "the merge" },
  points: league ? statPoints(league, spec.score) : { things: TOP.map(([says, v]) => ({ id: says, v, n: `${v < 0 ? "−" : "+"}${Math.abs(v)}`, says, show: v })), all: world.things, name: POINTS_NAMES.show, set: "show" },
  stats: null,
  waivers: "Wed",
  games: 14,
  group: "Tribe",
  turns: Array.isArray(spec.stages) ? Math.round((se.next + se.total) / 2) : null,
  won: over ? { ids: [id("rose")], says: "Rose won" } : null,
});
