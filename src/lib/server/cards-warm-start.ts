import { AHEAD } from "./ahead";
import { looking, stirredSince, takeStirred, untilQuiet, type Stirred } from "./looks";

// When the warm-up (cards-warm.ts) starts, from instrumentation.ts: small on purpose. A production build bundles instrumentation.ts apart
// from the routes, so cards-warm.ts and everything it imports (the engine, a second copy) load in that bundle; loading it as the server
// starts competed with the server's first requests, which load their own (the cold-start proof: a first look 0.45 to 0.53 s with the
// warm-up off, 0.6 to 0.9 s with it loading at once). So it waits START_MS after the start and then for quiet (looks.ts) before it loads
// anything, and the warm-up itself waits for quiet before every piece.

/** How long after the start the warm-up waits before it loads, then for quiet: a server's first requests come at once (Caddy holds them
 *  through a restart and sends them on as it starts listening). */
const START_MS = 5000;

/** Whether this server is production's: a production build (`next start`) on a database that isn't on this machine. Production's is
 *  Neon's; every copy a check runs on is local (a restored backup), and the warm-up there would settle and rewrite the copy's real
 *  leagues unasked (the second review of the rebuild fix, finding 6). No setting needed on production for it. */
export function onProduction(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV !== "production") return false;
  try {
    // No hostname, or a socket's path as one (a Unix socket's URL), is this machine's too (the third review of the rebuild fix, finding 2).
    return !/^(|localhost|127\.0\.0\.1|\[::1\]|::1|%2f.*)$/i.test(new URL(env.AUTH_DATABASE_URL ?? "").hostname);
  } catch {
    return false;
  }
}

/** Whether the warm-up runs on this server: on production unless CARDS_WARM=off; anywhere else only with CARDS_WARM=on (a check's). */
export function warmsHere(env: NodeJS.ProcessEnv = process.env): boolean {
  const setting = (env.CARDS_WARM ?? "").trim().toLowerCase();
  return setting === "on" || (setting !== "off" && onProduction(env));
}

/** Whether the wall's replays are made ahead of anybody asking (what-ifs.ts warmWalls): only where it's been switched on. */
export const madeAhead = (env: NodeJS.ProcessEnv = process.env): boolean => (env.WHAT_IFS_AHEAD ?? "").trim().toLowerCase() === "on";

/** What makes cards in the background, as the pages' own copy of the code has it. */
export interface Keeper {
  warmAfterStart: () => Promise<void>;
  quietFromHere: () => Promise<number | null>;
  quietPass: () => Promise<{ worked: number; next: number | null }>;
}
// On the process: a production build bundles instrumentation.ts, and what it imports, apart from the routes. Made here, the cards took a second copy of the
// engine and of every game read, 42 MB of a server with 1 GB (timed on a release's package, 2026-12-24).
const lent = ((globalThis as { __gysKeeper?: { it: Keeper | null } }).__gysKeeper ??= { it: null });
/** The routes' own, lent as api/moved loads. */
export const lend = (it: Keeper) => void (lent.it = it);
/** It, that route asked for once so it's loaded; this bundle's own where the server's door doesn't answer. */
async function keeper(): Promise<Keeper> {
  if (!lent.it) await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/moved`, { signal: AbortSignal.timeout(60_000) }).catch((e) => console.error("[cards] asking for the pages' own:", (e as Error).message));
  if (lent.it) return lent.it;
  const [warm, quiet] = await Promise.all([import("./cards-warm"), import("./cards-quiet")]);
  return { warmAfterStart: warm.warmAfterStart, quietFromHere: quiet.quietFromHere, quietPass: quiet.quietPass };
}

/** The warm-up after a start, once a process, where it runs (warmsHere). Never thrown. */
export async function warmWhenQuiet(): Promise<void> {
  if (!warmsHere()) return;
  await new Promise((r) => setTimeout(r, START_MS));
  await untilQuiet();
  try {
    await (await keeper()).warmAfterStart();
  } catch (e) {
    console.error("[cards] warming after the start:", e);
  }
  // Then each person's first calls, for what has moved since they last looked (ask-ahead.ts).
  try {
    const a = await (await import("./ask-ahead")).askAhead({ sheets: true });
    console.log(`[cards] first looks made ahead: ${a.people} people, ${a.calls} calls, in ${(a.ms / 1000).toFixed(1)} s (${a.failed} failed)`);
  } catch (e) {
    console.error("[cards] first looks ahead:", e);
  }
  // Then the wall's replays, which a release's new engine makes again (what-ifs.ts): once the cards are done, and nobody's here.
  if (madeAhead())
    try {
      await (await import("./what-ifs")).warmWalls();
    } catch (e) {
      console.error("[what-ifs] making them ahead:", e);
    }
  if (keepsQuiet()) keepQuiet();
}

/** Whether what goes stale from here on is made again once it's quiet (cards-quiet.ts): wherever the warm-up runs, unless CARDS_QUIET=off; never on a new
 *  release beside the live one. */
export const keepsQuiet = (env: NodeJS.ProcessEnv = process.env): boolean => !AHEAD && warmsHere(env) && (env.CARDS_QUIET ?? "").trim().toLowerCase() !== "off";

/** How long after the last thing that stirred the cards are looked at: a pick, the next, a look round after it, all one pass. */
const SETTLED_MS = 30_000;
/** And how long after the first, while somebody goes on using the site: within two minutes of whatever moved one. */
const AT_MOST_MS = 90_000;
/** The least between two passes. */
const REST_MS = 60_000;
/** What passes may work in all: three minutes at a stretch, given back three minutes an hour, so on the busiest night they have about a twentieth of the
 *  core. Never a rest after each for what that one took: fifty cards the hourly job put out were made in 59 s, and an import five minutes later waited
 *  twenty minutes behind them for its own (the timed proof of 2026-12-24). */
const PURSE_MS = 3 * 60_000;
const GIVEN_BACK = 1 / 20;
/** The least between two passes nothing stirred (a card's moment, with nobody here): each wakes a sleeping database for about five minutes. Ten: a
 *  show at 8 and a kickoff at 8:15 are both somebody's evening. */
const CLOCK_MS = 10 * 60_000;

/** The least between two passes for a knock (api/moved), which anybody can give: the job's come an hour apart, and somebody knocking all night wakes the
 *  database three times an hour, not without end. One that comes sooner waits its turn. */
const KNOCK_MS = 20 * 60_000;

/** Where the keeping stands: when it may work next, when the next card's moment is, when it last woke for one, and when it last heeded a knock. */
export interface Keeping {
  restsTill: number;
  /** What's left of PURSE_MS, as it stood at `counted`; below nothing where the last pass took more. */
  purse: number;
  counted: number;
  next: number | null;
  woke: number;
  heeded: number;
}

/** Why there's to be a pass at `now`, or null: something stirred and it has settled (or gone on long enough), or a card's moment has come. */
export function passDue(now: number, k: Keeping, stir: Readonly<Stirred>): "stirred" | "a knock" | "a moment" | null {
  if (now < k.restsTill) return null;
  if (stir.first !== null && (now - stir.last >= SETTLED_MS || now - stir.first >= AT_MOST_MS)) return "stirred";
  if (stir.knock !== null && now - stir.knock >= SETTLED_MS && now >= k.heeded + KNOCK_MS) return "a knock";
  // (A few seconds on, so what made it a moment has passed for everything that asks the time.)
  return k.next !== null && now >= k.next + 5000 && now >= k.woke + CLOCK_MS ? "a moment" : null;
}

/** As it stands after a pass that ended `now` and worked for `worked` ms: the purse less that, and when the next may be. */
export function rested<K extends Pick<Keeping, "purse" | "counted" | "restsTill">>(k: K, now: number, worked: number): K {
  const purse = Math.min(PURSE_MS, k.purse + (now - k.counted) * GIVEN_BACK) - worked;
  return { ...k, purse, counted: now, restsTill: now + Math.max(REST_MS, purse < 0 ? -purse / GIVEN_BACK : 0) };
}

/** As the server starts. */
export const fromNow = (now = Date.now()): Keeping => ({ restsTill: 0, purse: PURSE_MS, counted: now, next: null, woke: 0, heeded: 0 });

/** The passes, for as long as the server's up: a look at the clock every few seconds, in memory alone, and one pass at a time. */
function keepQuiet() {
  const k = fromNow();
  let busy = true;
  takeStirred();
  void (async () => {
    try {
      k.next = await (await keeper()).quietFromHere();
    } catch (e) {
      console.error("[cards] in the quiet:", e);
    }
    busy = false;
  })();
  setInterval(async () => {
    if (busy) return;
    const why = passDue(Date.now(), k, stirredSince());
    if (!why || looking()) return;
    busy = true;
    if (stirredSince().knock !== null) k.heeded = Date.now();
    takeStirred();
    let worked = 0;
    try {
      const did = await (await keeper()).quietPass();
      worked = did.worked;
      k.next = did.next;
      if (why === "a moment") k.woke = Date.now();
    } catch (e) {
      console.error("[cards] in the quiet:", e);
      k.next = null;
    }
    Object.assign(k, rested(k, Date.now(), worked));
    busy = false;
  }, 5000).unref();
}
