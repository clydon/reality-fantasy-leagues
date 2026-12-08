import type { Spec, Verdict } from "./index.js";

/** What a beat draws (B5b): how you get them, the move, what scores, how you win. */
export type BeatPic =
  | "draft" | "snake" | "dealt" | "bid" | "buy" | "grid" | "ask" | "stages"
  | "trade" | "lineup" | "pick" | "card" | "rank"
  | "moments" | "stats" | "place" | "lives" | "streak" | "right" | "tick" | "quarters"
  | "race" | "h2h" | "coop" | "worth" | "cut" | "standing" | "most";

export interface Beat {
  when: "start" | "each" | "watch" | "win";
  pic: BeatPic;
  n?: number | null;
  /** A lineup's whole team (start 3 of 5). */
  of?: number | null;
  /** A call's kind of answer ("overUnder", "yesNo", "person"...) and an over/under's line. */
  answer?: string | null;
  line?: number | null;
  words: string;
}

export interface Glance {
  beats: Beat[];
  /** No move each episode: the watch beat is captioned Just watch. */
  just: boolean;
  /** The beats under the "every episode" bracket, first and last index; null: nothing repeats. */
  repeats: [number, number] | null;
  /** One part (a sport's one game, one episode): the read says "The game", not "Each game". */
  one: boolean;
  part: string;
}

export interface Read {
  start: string[];
  each: string[];
  win: string[];
  odd: string[];
}

export function beatsOf(spec: Spec | null): Beat[];
export function glanceOf(spec: Spec | null, part?: string, o?: { one?: boolean }): Glance;
export function readOf(verdict: Pick<Verdict, "rules" | "ruleAt"> | null): Read;
export function likeOf<R extends { id: string; name: string; state: string; short: Verdict["short"]; spec: Spec | null }>(row: R, rows: R[]): { like: string; plus: string } | null;
