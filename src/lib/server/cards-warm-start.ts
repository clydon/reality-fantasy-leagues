import { untilQuiet } from "./looks";

// When the warm-up (cards-warm.ts) starts, from instrumentation.ts: small on purpose. A production build bundles instrumentation.ts apart
// from the routes, so cards-warm.ts and everything it imports (the engine, a second copy) load in that bundle; loading it as the server
// starts competed with the server's first requests, which load their own (the cold-start proof: a first look 0.45 to 0.53 s with the
// warm-up off, 0.6 to 0.9 s with it loading at once). So it waits START_MS after the start and then for quiet (looks.ts) before it loads
// anything, and the warm-up itself waits for quiet before every piece.

/** How long after the start the warm-up waits before it loads, then for quiet: a server's first requests come at once (Caddy holds them
 *  through a restart and sends them on as it starts listening). */
const START_MS = 5000;

/** The warm-up after a start, once a process: under `next start` unless CARDS_WARM=off (or anywhere with CARDS_WARM=on). Never thrown. */
export async function warmWhenQuiet(): Promise<void> {
  const setting = (process.env.CARDS_WARM ?? "").trim().toLowerCase();
  if (setting === "off" || (process.env.NODE_ENV !== "production" && setting !== "on")) return;
  await new Promise((r) => setTimeout(r, START_MS));
  await untilQuiet();
  try {
    await (await import("./cards-warm")).warmAfterStart();
  } catch (e) {
    console.error("[cards] warming after the start:", e);
  }
}
