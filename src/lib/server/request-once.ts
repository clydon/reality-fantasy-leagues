import { AsyncLocalStorage } from "node:async_hooks";

// One request, each shared read once (docs/PLAN-settle-once.md step 2b): a screen's parts read the same things (your games in full,
// your mark, the season's schedule, the couch), and a screen's call (/api/screen) answers all its parts in one request. `once(key,
// read)` keeps each read's promise for the rest of the request that asked it, so the second part to ask gets the first's answer.
// apiRoute opens the store; a route called inside another's request (the screen's parts) shares the outer one. Outside a request (a
// script, a test, a job) `once` just reads.
//
// What's kept is shared by everyone in the request who asks, so it must never be changed in place by them: under ONCE_FREEZE=1 (the
// checks' servers) each kept answer is frozen deep, so a reader that writes to one fails loudly instead of changing another part's.

type Store = Map<string, Promise<unknown>>;
const store = new AsyncLocalStorage<Store>();

/** Runs `fn` with a store for its request's reads, or in the request's own when one's open already (a part inside a screen's call). */
export function inRequest<T>(fn: () => Promise<T>): Promise<T> {
  return store.getStore() ? fn() : store.run(new Map(), fn);
}

/** `read()`'s answer, read once for the request: the same promise to everyone in it who asks with `key`. `own`: a store of the reader's
 *  own, which it writes to (never frozen; what it puts there is its to freeze). */
export function once<T>(key: string, read: () => Promise<T>, own = false): Promise<T> {
  const kept = store.getStore();
  if (!kept) return read();
  const had = kept.get(key);
  if (had) return had as Promise<T>;
  const p = read().then((v) => (process.env.ONCE_FREEZE === "1" && !own ? deepFreeze(v) : v));
  kept.set(key, p);
  // A read that failed is read again by the next to ask (it may have been this one's own refusal).
  p.catch(() => kept.delete(key));
  return p;
}

/** What a write to a game leaves as it was: who's asking, and a season's own facts (ask.ts, its header and its schedule, how its games stand: sports/score.ts). */
const SEASONS_OWN = /^(session:|ahead:|ask:|season-headers$|schedules:|print:|note:)/;
/**
 * For a write that reads as much as a look does (starting a game asks for its season five times over: a call's first tap was 110 trips to the database one
 * after another, 2026-12-24): its reads are shared too (inRequest), and as soon as it has written it says so, and what's asked from there on is read
 * again. `"game"`: a game was made, or written; its season's own facts still hold. `"season"`: a season was, so nothing does but who's asking.
 */
export function wrote(what: "game" | "season"): void {
  const kept = store.getStore();
  if (!kept) return;
  for (const k of [...kept.keys()]) if (what === "season" ? !/^(session:|ahead:|note:)/.test(k) : !SEASONS_OWN.test(k)) kept.delete(k);
}

/** Something this request did that a part of it says in its answer (a game settled as it was looked at: league-read.ts). */
export const note = (what: string) => void store.getStore()?.set(`note:${what}`, Promise.resolve(true));
export const noted = (what: string) => !!store.getStore()?.has(`note:${what}`);

/** Whether a request's reads are being shared now: something asked early (air-times.ts) is only then there for whoever needs it next. */
export const sharing = () => !!store.getStore();

/** Under ONCE_FREEZE=1 (the checks' servers), `v` frozen deep: something kept and shared across reads (a card's list) fails loudly if a
 *  reader changes it. Otherwise `v` as it is. */
export function frozenForChecks<T>(v: T): T {
  return process.env.ONCE_FREEZE === "1" ? deepFreeze(v) : v;
}

/** `v` frozen deep, always: something kept and shared beyond a request (sports/score.ts keptGame: a season's final games, by every league
 *  named alike and every later read), which a reader must never change. A reader that tries fails (TypeError in strict code) rather than
 *  changing everyone's answer. */
export function frozen<T>(v: T): T {
  return deepFreeze(v);
}

function deepFreeze<T>(v: T, seen = new Set<unknown>()): T {
  if (!v || typeof v !== "object" || seen.has(v) || Object.isFrozen(v)) return v;
  seen.add(v);
  if (v instanceof Map) {
    for (const [k, x] of v) {
      deepFreeze(k, seen);
      deepFreeze(x, seen);
    }
  }
  if (v instanceof Set) for (const x of v) deepFreeze(x, seen);
  if (!(v instanceof Map) && !(v instanceof Set)) for (const x of Object.values(v as Record<string, unknown>)) deepFreeze(x, seen);
  return Object.freeze(v);
}
