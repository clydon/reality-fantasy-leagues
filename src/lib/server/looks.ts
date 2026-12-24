import { AsyncLocalStorage } from "node:async_hooks";
import { AHEAD } from "./ahead";

// The requests this server is answering now (apiRoute counts every one, `counted` the routes outside it: the sign-in's and the session's,
// the briefs', /r's; the signed-in pages' layout its session read), so work done in the background between them never slows a look
// (cards-warm.ts: the cards a release made stale, made again before anyone looks). Background work waits while any request is in flight
// and for QUIET_MS after the last one ends (a screen's reads come in a burst, and the next screen's after it), and a card's making run in
// the background (`inBackground`) pauses at its steps while one is (yieldToLooks: between a game's settle, its state read and each part,
// never inside a write), unless a request waits on that making itself (`promote`): then it runs as a look's own making would.
//
// One server process: a count in memory, kept on the process itself (globalThis), not this module: a production build bundles
// instrumentation.ts (which starts the warm-up) apart from the routes, each with its own copy of this module, and the warm-up must see the
// routes' requests (the cold-start proof's first runs: it never paused, "0.0 s of it waiting for looks"). A second server would count its
// own requests only, and its background work would slow the other's looks on a shared core; production runs one (docs/DEPLOY.md).
// It also keeps when anything last happened that could move what a kept card says (`stirred`), so the cards are made again once it's quiet
// (cards-quiet.ts) with nothing asked of the database meanwhile.
// Not counted (the review of the first look after a release, finding 4): a page's own render past its layout's session read (a server
// component's work, which nothing ends where a wrapper could see it: mostly the app's shell, the screens' reads being routes), the files
// served as they are (Next's static files, the icons, the manifest), and Next's own work before a handler runs (a route's first load after
// the start). Background work can run beside those, one step at a time (yieldToLooks).

/** How long after the last request ends background work waits before it goes on. */
export const QUIET_MS = 2000;
const POLL_MS = 200;

/** The process's count of requests in flight, when the last one ended and when somebody signed in last asked for anything, and its background
 *  work's context, whichever copy of this module asks. */
const shared = ((globalThis as { __gysLooks?: { inFlight: number; lastEnded: number; person: number; background: AsyncLocalStorage<Background> } }).__gysLooks ??= {
  inFlight: 0,
  lastEnded: 0,
  person: Date.now(),
  background: new AsyncLocalStorage<Background>(),
});

/** A request has started: the answer ends it (once, however often it's called). */
export function lookStarted(): () => void {
  shared.inFlight++;
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    shared.inFlight--;
    shared.lastEnded = Date.now();
  };
}

/** A route handler counted as a request while it's answered, as apiRoute's are: the routes outside apiRoute (see above). */
export function counted<A extends unknown[]>(handler: (...a: A) => Response | Promise<Response>): (...a: A) => Promise<Response> {
  return async (...a) => {
    const ended = lookStarted();
    try {
      return await handler(...a);
    } finally {
      ended();
    }
  };
}

// Its own key on the process: an older copy of `shared` (a reload under next dev) hasn't got it.
/** What has stirred since it was last taken: the first and the last of it (`first` null: nothing), and the hourly job's knock (null: none). */
export interface Stirred {
  first: number | null;
  last: number;
  knock: number | null;
}
const stir = ((globalThis as { __gysStirred?: Stirred }).__gysStirred ??= { first: null, last: 0, knock: null });
/** Something may have moved what a kept card says: somebody here (a look settles what's due), or a write answered (a pick, a result, an import).
 *  Noted, never worked out: cards-quiet.ts asks the database what has, once it's quiet. */
export function stirred(now = Date.now()) {
  stir.first ??= now;
  stir.last = now;
}
/** The hourly job's word that it has run (api/moved). Apart from the rest: anybody can knock, so it's heeded a few times an hour at most (passDue). */
export const knocked = (now = Date.now()) => void (stir.knock ??= now);
export const stirredSince = (): Readonly<Stirred> => stir;
/** Taken: whatever happens from here on is new. */
export const takeStirred = () => {
  stir.first = null;
  stir.knock = null;
};

/** Somebody signed in has asked for something (auth-helpers.ts): a person, where the bot's clock and a check of the site are requests too. */
export const personHere = () => {
  shared.person = Date.now();
  stirred();
};
/** When somebody last did (as the server starts, now: a restart holds whoever's here at the door). */
export const personLast = () => shared.person;

/** Whether a request is in flight, or one ended within QUIET_MS. */
export const looking = () => shared.inFlight > 0 || Date.now() - shared.lastEnded < QUIET_MS;

/** A piece of background work: whether a request now waits on it (`promoted`: it runs without pausing), and how long it paused. */
export interface Background {
  promoted: boolean;
  pausedMs: number;
  /** Wakes it from a pause (set while it's paused). */
  wake?: () => void;
}

/** `fn` run as background work (`b`): every yieldToLooks under it pauses while a request is answered, until `b` is promoted. */
export function inBackground<T>(b: Background, fn: () => Promise<T>): Promise<T> {
  return shared.background.run(b, fn);
}

/** The background work this code runs under, if any. */
export const backgroundNow = (): Background | undefined => shared.background.getStore();

/** A request waits on this background work: it goes on at once and pauses no more. */
export function promote(b: Background | undefined) {
  if (!b || b.promoted) return;
  b.promoted = true;
  b.wake?.();
}

/** Until no request is in flight and none ended within QUIET_MS (or `b` is promoted). Resolves at once when nothing's in flight. */
export async function untilQuiet(b?: Background): Promise<void> {
  // (A new release beside the live one has nobody looking: the calls it answers are its own, ahead.ts.)
  if (AHEAD || !looking() || b?.promoted) return;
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
  const b = shared.background.getStore();
  if (b && !b.promoted) await untilQuiet(b);
}
