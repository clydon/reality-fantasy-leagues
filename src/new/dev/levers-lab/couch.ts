// The levers round's made-up couch (docs/design-round/replacements-shape.md): Sam, who runs its games, Mo, Rose, Kim and Dev, on Survivor 51. Who's out when and
// what everybody scored are the season's own, by the show's points (scripts/dev-test/levers-lab-world.js, a file git ignores); every person, team and pick is
// made up.
import type { CameIn } from "../../show/replace/came-in";
import type { Friend, Someone } from "../../show/replace/types";

export interface World {
  show: string;
  art: string;
  cast: { id: string; name: string; call: string; photo: string; out: number | null; weeks: Record<string, number>; did: { ep: number; what: string; n: number; points: number }[] }[];
  top: { id: string; label: string; points: number }[];
  /** How many things are worth points. */
  things: number;
  /** NFL players nobody has, and a few of yours: what they really scored, week by week. */
  nfl: { id: string; name: string; last: string; jersey: string; role: string; team: string; photo: string; weeks: Record<string, number>; mine: boolean }[];
}

export const FACES: Record<string, { name: string; face: string; colour: string }> = {
  sam: { name: "Sam", face: "animal:fox", colour: "#5089c9" },
  mo: { name: "Mo", face: "animal:bear", colour: "#f2804b" },
  rose: { name: "Rose", face: "animal:rabbit", colour: "#e86f9a" },
  kim: { name: "Kim", face: "animal:panda", colour: "#8db85e" },
  dev: { name: "Dev", face: "animal:owl", colour: "#a76bb0" },
};
export const friend = (id: string, me?: string): Friend => ({ id, name: FACES[id].name, you: id === me });
export const COUCH = ["sam", "mo", "rose", "kim", "dev"];

/** What scored, in a few words: once, and more than once. */
const DID: Record<string, [string, (n: number) => string]> = {
  immunityChallengeWon: ["won immunity", (n) => `won immunity ${n} times`],
  immunityChallengeGroupWon: ["tribe won immunity", (n) => `tribe won immunity ${n} times`],
  advantagesGot: ["found an idol or advantage", (n) => `found ${n} idols or advantages`],
  advantagesCancelledVotes: ["an idol that cancelled votes", (n) => `${n} idols that cancelled votes`],
  rewardChallengeWon: ["won a reward", (n) => `won ${n} rewards`],
  tribalCouncilZeroVotes: ["no votes at one Tribal", (n) => `no votes at ${n} Tribals`],
  tribalCouncilSurvivedVotes: ["survived votes once", (n) => `survived votes ${n} times`],
  tribalCouncilVotedWithMajority: ["voted right once", (n) => `voted right ${n} times`],
};
const round = (n: number) => Math.round(n * 10) / 10;

export function castOf(w: World) {
  const by = new Map(w.cast.map((c) => [c.call.toLowerCase(), c]));
  const get = (call: string) => {
    const c = by.get(call.toLowerCase());
    if (!c) throw new Error(`nobody goes by ${call}`);
    return c;
  };
  /** Their points from one episode to another. */
  const points = (call: string, to: number, from = 1) =>
    round(
      Object.entries(get(call).weeks)
        .filter(([e]) => Number(e) >= from && Number(e) <= to)
        .reduce((t, [, x]) => t + x, 0)
    );
  /** The two things that scored them the most. */
  const why = (call: string, to: number): string => {
    const by = new Map<string, { n: number; points: number }>();
    for (const d of get(call).did) if (d.ep <= to) by.set(d.what, { n: (by.get(d.what)?.n ?? 0) + d.n, points: (by.get(d.what)?.points ?? 0) + d.n * d.points });
    const top = [...by].filter(([k]) => DID[k]).sort((a, b) => b[1].points - a[1].points).slice(0, 2);
    const said = top.map(([k, v]) => (v.n > 1 ? DID[k][1](v.n) : DID[k][0])).join(", ");
    return said.charAt(0).toUpperCase() + said.slice(1);
  };
  /** Somebody as they stand after an episode. */
  const at = (call: string, ep: number): Someone => {
    const c = get(call);
    return { id: c.id, name: c.call, photo: c.photo, points: points(call, ep), why: why(call, ep), weeks: Array.from({ length: ep }, (_, i) => (c.out && c.out <= i ? null : (c.weeks[i + 1] ?? 0))) };
  };
  const inAt = (ep: number) => w.cast.filter((c) => !c.out || c.out > ep).map((c) => c.call);
  /** Everybody still in after an episode who isn't one of these, best first. */
  const free = (ep: number, taken: string[]) =>
    inAt(ep)
      .filter((x) => !taken.some((t) => t.toLowerCase() === x.toLowerCase()))
      .map((x) => at(x, ep))
      .sort((a, b) => (b.points ?? 0) - (a.points ?? 0) || a.name.localeCompare(b.name));
  return { at, points, free, inAt };
}

/** Couch Cup, one of a kind: three each, and everybody counts. After Episode 3 Patt was voted out and Rob quit. */
export const CUP: Record<string, string[]> = {
  rose: ["Patt", "Sharonda", "Lewis"],
  mo: ["Rob", "Jelly", "Devin"],
  sam: ["Carter", "Eric", "Cristian"],
  kim: ["Jenna", "Maggie", "Thien An"],
  dev: ["Brady", "Alexis", "Kristin"],
};
/** Fantasy league, where two can have the same person: five each, three play. */
export const LEAGUE: Record<string, string[]> = {
  rose: ["Brady", "Maggie", "Carter", "Sharonda", "Devin"],
  sam: ["Kristin", "Maggie", "Eric", "Jelly", "Kilby"],
  mo: ["Mike", "Thien An", "Devin", "Lewis", "Carter"],
  kim: ["Maggie", "Kilby", "Cristian", "Brady", "Eric"],
  dev: ["Kristin", "Mike", "Lewis", "Jelly", "Thien An"],
};

/** Everybody's points in Couch Cup through an episode, as their three stood when it began. */
export function cupPoints(w: World, ep: number): Record<string, number> {
  const c = castOf(w);
  return Object.fromEntries(COUCH.map((p) => [p, round(CUP[p].reduce((t, x) => t + c.points(x, ep), 0))]));
}

/** What Couch Cup's list says after Episode 5, once Rose and Mo have both picked. */
export function cupList(w: World, me: string, stage: "waiting" | "picked" | "later"): CameIn[] {
  const c = castOf(w);
  const f = (id: string) => friend(id, me);
  if (stage !== "later") {
    const three: CameIn[] = [
      { id: "e3-rose", episode: 3, whose: f("rose"), out: c.at("Patt", 3), now: stage === "picked" ? c.at("Kilby", 3) : null, by: "them", when: "Friday, 10:40 AM", order: [f("rose"), f("mo")], wanted: [f("mo")], undo: true, since: undefined },
      { id: "e3-mo", episode: 3, whose: f("mo"), out: c.at("Rob", 3), now: stage === "picked" ? c.at("Linnea", 3) : null, by: "them", when: "Thursday, 9:14 PM", order: [f("rose"), f("mo")], undo: true, waitsFor: stage === "waiting" ? f("rose") : undefined },
    ];
    return three;
  }
  const since = (call: string, from: number) => ({ points: c.points(call, 5, from + 1), episodes: 5 - from });
  return [
    { id: "e5-dev", episode: 5, whose: f("dev"), out: c.at("Alexis", 5), now: c.at("Ori", 5), by: "them", when: "Thursday, 8:02 AM", undo: true },
    { id: "e4-kim", episode: 4, whose: f("kim"), out: c.at("Jenna", 4), now: c.at("Mike", 4), by: "app", when: "Wednesday, 8:00 PM", since: since("Mike", 4) },
    { id: "e3-rose", episode: 3, whose: f("rose"), out: c.at("Patt", 3), now: c.at("Kilby", 3), by: f("sam"), when: "Friday, 10:40 AM", order: [f("rose"), f("mo")], wanted: [f("mo")], since: since("Kilby", 3) },
    { id: "e3-mo", episode: 3, whose: f("mo"), out: c.at("Rob", 3), now: c.at("Linnea", 3), by: "them", when: "Thursday, 9:14 PM", order: [f("rose"), f("mo")], since: since("Linnea", 3) },
  ];
}
