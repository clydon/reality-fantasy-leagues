// "Riley joined": who's come in since you did, as a small line of the talk (the user, 2026-12-27: "When a real person enters a public lobby, a line in the chat should welcome them or
// just say 'userxyz joined'"). It's read off who's in the room and when they came (rooms/src/protocol.ts Who), so nobody has to say it: a reload or a dead zone is the same person, who came
// when they came; a computer isn't in the room at all; and somebody who's been put out, or whom the room says nothing of (`still`), has no line.
import type { Line, Who } from "../../../rooms/src/protocol";

/** Whoever comes within this of the first of them is on the first one's line, whatever's been said since: a rush of sixty is a few lines, and the talk stays where it was. */
const ONE_LINE_MS = 2 * 60_000;
/** With nothing said in between it's the same line for longer: a quiet lobby isn't a list of who's walked in. */
const QUIET_MS = 10 * 60_000;
/** The newest of them that are kept. */
const MOST = 20;

export interface Joined {
  key: string;
  /** Where it goes among what's been said (the room's time), and when the last of them came. */
  t: number;
  last: number;
  who: Who[];
}
/** `lines`: what's been said, in its order. `me`: nobody's told of whoever was here before them. `muted`: whoever this phone's muted isn't named to it either. */
export function joinedOf(who: readonly Who[], lines: readonly Line[], me: string | null, muted?: ReadonlySet<string>): Joined[] {
  const mine = who.find((w) => w.id === me)?.came;
  if (mine == null) return [];
  const all: Joined[] = [];
  let from = 0;
  for (const w of who.filter((w) => w.id !== me && w.came >= mine && !w.out && !w.still && !muted?.has(w.id)).sort((a, b) => a.came - b.came)) {
    const g = all.at(-1);
    const quiet = !!g && w.came - g.t < QUIET_MS && !lines.some((l) => l.t > g.t && l.t <= w.came);
    if (g && (quiet || w.came - from < ONE_LINE_MS)) {
      g.who.push(w);
      g.last = w.came;
      if (quiet) g.t = w.came;
    } else {
      all.push({ key: `j${w.id}`, t: w.came, last: w.came, who: [w] });
      from = w.came;
    }
  }
  return all.slice(-MOST);
}
/** "Riley", "Riley and Mo", "Riley, Mo and Kim", "Riley, Mo and 3 others". */
export function namesOf(who: readonly Who[]): string {
  const n = who.map((w) => w.name);
  if (n.length > 3) return `${n[0]}, ${n[1]} and ${n.length - 2} others`;
  return n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n.at(-1)}` : (n[0] ?? "");
}
