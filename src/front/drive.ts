// The question on the front page (docs/PLAN-front-door.md): two minutes from halftime in a finished game, asked, answered and settled by the
// very game gameyourshow.com/play plays (src/play/alone.ts), at the page's own pace. So the play, the computers' answers, what it paid and
// where you are after it are the game's, and Keep playing carries on from exactly here: `saved` is what /play keeps on the phone. Pure.
import { Alone, fresh, type Asked, type Saved } from "../play/alone";
import type { Facts } from "../play/facts";
import CARD from "../play/kept-card.json";
import { TAP } from "../lib/sports/call-points";
import type { ProjectedPlayer } from "../lib/sports/projections";

/** The play it's asked after (the two-minute warning), and the one that settles it. scripts/play/pick-drive.js picked both. */
export const { asked: ASKED_AT, settled: SETTLED_AT } = CARD.drive;
const T0 = 1_000_000;

export type Beat = "ask" | "mine" | "in" | "play" | "came";
export interface Moment {
  beat: Beat;
  /** How long this one's up before the next (ms); none for the two that wait for you. */
  ms: number | null;
}

/** Each play's time on the field: enough to see it, and a stoppage is only a blink. The last has the longest. */
const PLAY_MS = (kind: string, last: boolean) => (last ? 2_100 : /timeout|warning/.test(kind) ? 350 : 1_200);

export class Drive {
  readonly g: Alone;
  beat: Beat = "ask";
  private t = T0;

  constructor(facts: Facts, averages: ProjectedPlayer[]) {
    this.g = new Alone({ facts, averages, saved: { ...fresh(facts.event, "back", T0), upTo: ASKED_AT }, now: T0 });
    this.on(() => this.g.up?.phase === "ask");
  }
  get now() {
    return this.t;
  }
  get asked(): Asked {
    return this.g.saved.asked[0];
  }

  /** The game's own clock run on till something's so. */
  private on(done: () => boolean) {
    for (let i = 0; i < 2000 && !done(); i++) {
      this.t += 100;
      this.g.tick(this.t);
      // Another question on the way (a timeout's a break too) is /play's to ask.
      if (this.g.up?.phase === "ask" && this.g.current !== this.asked) this.g.pass(this.t);
    }
    if (!done()) throw new Error("the drive stopped");
  }

  choose(answer: string): Moment {
    // What the page says is on it: a twenty, in hand before the answer's tapped.
    if (!this.g.pile.length) this.g.chip(TAP, this.t);
    this.g.choose(answer, this.t);
    this.beat = "mine";
    return { beat: "mine", ms: 600 };
  }

  /** The next thing that happens, and how long it's up. */
  next(): Moment {
    const g = this.g;
    if (this.beat === "mine") {
      this.on(() => g.up?.phase === "closed");
      this.beat = "in";
      return { beat: "in", ms: 900 };
    }
    if (g.saved.upTo < SETTLED_AT) {
      const at = g.saved.upTo;
      this.on(() => g.saved.upTo > at);
      this.beat = "play";
      const p = g.plays[g.plays.length - 1];
      return { beat: "play", ms: PLAY_MS(p.kind, g.saved.upTo === SETTLED_AT) };
    }
    this.on(() => g.up?.phase === "result");
    this.beat = "came";
    return { beat: "came", ms: null };
  }

  /** To the end at once: for someone who's been here before, or who asked for less motion. */
  finish() {
    while (this.beat !== "came") this.next();
  }
  /** What /play carries on from: the play after, so what's settled here is settled there from its first look, and it goes straight on. */
  save(): Saved {
    return { ...this.g.save(this.t), upTo: Math.min(this.g.saved.upTo + 1, this.g.facts.plays.length) };
  }
}

/** The game that comes with the page: the one /play keeps for itself (src/play/kept.ts). */
export type Kept = { facts: Facts; averages: ProjectedPlayer[] };
