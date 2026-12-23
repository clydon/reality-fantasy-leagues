// What the page keeps on the phone (docs/PLAN-guests.md, slice 1): you, and each game you're in. Its own names, none of them the app's, and
// never needed: with nothing kept (a private window), a game lasts as long as the page does.
import type { Saved } from "./alone";

const PRE = "gys-play:";
const GAMES = 8;

export interface Me {
  animal: string;
  colour: string;
  name: string;
}

function read<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(PRE + key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(PRE + key, JSON.stringify(v));
  } catch {
    // Full, or a private window.
  }
}

export const readMe = () => read<Me>("me");
export const writeMe = (me: Me) => write("me", me);

export const keyOf = (event: string, mode: Saved["mode"]) => `game:${event}:${mode}`;
export function readGame(event: string, mode: Saved["mode"]): Saved | null {
  const s = read<Saved>(keyOf(event, mode));
  return s?.v === 1 && Array.isArray(s.asked) ? { ...s, joined: s.joined ?? NaN } : null;
}
/** The other tab's news of the same game: whichever is further on has the plays, and an answer given in either counts. */
export function merge(mine: Saved, theirs: Saved | null): boolean {
  if (!theirs) return false;
  let changed = false;
  for (const a of theirs.asked) {
    const had = mine.asked.find((x) => x.q.id === a.q.id);
    if (!had) mine.asked.push(a);
    else if ((a.mine && !had.mine) || (a.gone && !had.gone) || (a.told && !had.told)) Object.assign(had, { mine: had.mine ?? a.mine, gone: had.gone || a.gone, told: had.told || a.told, seen: had.seen || a.seen });
    else continue;
    changed = true;
  }
  if (changed) mine.asked.sort((a, b) => a.q.at - b.q.at);
  if (theirs.upTo > mine.upTo) [mine.upTo, changed] = [theirs.upTo, true];
  if (!mine.first && theirs.first) [mine.first, changed] = [theirs.first, true];
  if (theirs.done && !mine.done) [mine.done, changed] = [true, true];
  return changed;
}
export function writeGame(s: Saved) {
  const key = keyOf(s.event, s.mode);
  write(key, s);
  // The oldest go: a few games is all anyone comes back to.
  const list = [key, ...(read<string[]>("games") ?? []).filter((k) => k !== key)];
  for (const k of list.slice(GAMES))
    try {
      localStorage.removeItem(PRE + k);
    } catch {}
  write("games", list.slice(0, GAMES));
}
/** The game you were last in, while it isn't over. */
export function lastGame(): Saved | null {
  const s = read<Saved>((read<string[]>("games") ?? [])[0] ?? "");
  return s?.v === 1 && !s.done && s.asked.some((a) => a.seen) ? s : null;
}
/** Played to the end already: not the next one offered. */
export const played = () => new Set((read<string[]>("games") ?? []).filter((k) => read<Saved>(k)?.done).map((k) => k.split(":")[1]));
export const onKept = (key: string, fn: () => void) => {
  const l = (e: StorageEvent) => e.key === PRE + key && fn();
  addEventListener("storage", l);
  return () => removeEventListener("storage", l);
};
