// What this phone keeps of a watch along: lib/game/watch-saved.ts says what each is, this is where it's put. In private browsing it lasts the visit.
import { answerIn, answerKept, savedIn, savedKept, type Answer, type Saved } from "@/lib/game/watch-saved";

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const write = (key: string, v: unknown) => {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private browsing */
  }
};

/** Somebody watches a show the same way each week: what they've said of their copy is the show's, and how long it is the episode's. */
const answerKey = (seasonId: string) => `gys-watch-ads:${seasonId}`;
export const readAnswer = (seasonId: string): Answer => answerIn(read(answerKey(seasonId)));
export const writeAnswer = (seasonId: string, a: Answer) => write(answerKey(seasonId), answerKept(a));

const savedKey = (seasonId: string, n: number) => `gys-watch:${seasonId}:${n}`;
export const readSaved = (seasonId: string, n: number): Saved | null => savedIn(read(savedKey(seasonId, n)));
/** `airAt`: when it went on the air, where that's known. */
export const writeSaved = (seasonId: string, n: number, v: Saved | null, airAt: number | null = null) => write(savedKey(seasonId, n), v && savedKept(v, airAt));

/** How far behind live this phone's television runs (ms), as they last put it: a streamed channel's half a minute, and the next live night starts there. One that's further back than this was paused. */
const USUAL_MOST = 3 * 60_000;
const behindKey = (what: string) => `gys-live-behind:${what}`;
export const usualBehind = (what: "show" | "game"): number => ((v) => (typeof v === "number" && v > 0 && v <= USUAL_MOST ? v : 0))(read(behindKey(what)));
export const keepBehind = (what: "show" | "game", ms: number) => void (ms <= USUAL_MOST && write(behindKey(what), Math.round(ms)));
