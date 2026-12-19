import { AsyncLocalStorage } from "node:async_hooks";

// The requests this server is answering now (apiRoute counts every one), so work done in the background between them never slows a look
// (cards-warm.ts: the cards a release made stale, made again before anyone looks). Background work waits while any request is in flight
// and for QUIET_MS after the last one ends (a screen's reads come in a burst, and the next screen's after it), and a card's making run in
// the background (`inBackground`) pauses at its steps while one is (yieldToLooks: between a game's settle, its state read and each part,
// never inside a write), unless a request waits on that making itself (`promote`): then it runs as a look's own making would.
//
// One server process: a count in memory. A second server would count its own requests only, and its background work would slow the other's
// looks on a shared core; production runs one (docs/DEPLOY.md).

/** How long after the last request ends background work waits before it goes on. */
export const QUIET_MS = 2000;
const POLL_MS = 200;

let inFlight = 0;
let lastEnded = 0;

/** A request has started: the answer ends it (once, however often it's called). */
export function lookStarted(): () => void {
  inFlight++;
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    inFlight--;
    lastEnded = Date.now();
  };
}

/** Whether a request is in flight, or one ended within QUIET_MS. */
export const looking = () => inFlight > 0 || Date.now() - lastEnded < QUIET_MS;

/** A piece of background work: whether a request now waits on it (`promoted`: it runs without pausing), and how long it paused. */
export interface Background {
  promoted: boolean;
  pausedMs: number;
  /** Wakes it from a pause (set while it's paused). */
  wake?: () => void;
}

const background = new AsyncLocalStorage<Background>();

/** `fn` run as background work (`b`): every yieldToLooks under it pauses while a request is answered, until `b` is promoted. */
export function inBackground<T>(b: Background, fn: () => Promise<T>): Promise<T> {
  return background.run(b, fn);
}

/** The background work this code runs under, if any. */
export const backgroundNow = (): Background | undefined => background.getStore();

/** A request waits on this background work: it goes on at once and pauses no more. */
export function promote(b: Background | undefined) {
  if (!b || b.promoted) return;
  b.promoted = true;
  b.wake?.();
}

/** Until no request is in flight and none ended within QUIET_MS (or `b` is promoted). Resolves at once when nothing's in flight. */
export async function untilQuiet(b?: Background): Promise<void> {
  if (!looking() || b?.promoted) return;
  const from = Date.now();
  while (looking() && !b?.promoted) {
    await new Promise<void>((r) => {
      const t = setTimeout(r, POLL_MS);
      if (b)
        b.wake = () => {
          clearTimeout(t);
          r();
        };
    });
  }
  if (b) {
    b.wake = undefined;
    b.pausedMs += Date.now() - from;
  }
}

/** A step of a card's making: under background work, a pause while a request is answered; under a request's own making, nothing. */
export async function yieldToLooks(): Promise<void> {
  const b = background.getStore();
  if (b && !b.promoted) await untilQuiet(b);
}
