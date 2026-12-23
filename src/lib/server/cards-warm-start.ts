import { untilQuiet } from "./looks";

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

/** The warm-up after a start, once a process, where it runs (warmsHere). Never thrown. */
export async function warmWhenQuiet(): Promise<void> {
  if (!warmsHere()) return;
  await new Promise((r) => setTimeout(r, START_MS));
  await untilQuiet();
  try {
    await (await import("./cards-warm")).warmAfterStart();
  } catch (e) {
    console.error("[cards] warming after the start:", e);
  }
  // Then each person's first calls, for what has moved since they last looked (ask-ahead.ts).
  try {
    const a = await (await import("./ask-ahead")).askAhead();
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
}
