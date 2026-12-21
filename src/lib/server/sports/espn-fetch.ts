import { ESPN_WEB } from "@/lib/sports/live-event";
import { ESPN_SITE } from "@/lib/sports/live";

// ESPN's site pages (a scoreboard, a team, a roster, a game's summary) from whichever of its two public addresses answers us. Both
// serve the same answers: site.api.espn.com is asked first, and site.web.api.espn.com is the one the app already asks for search and
// an athlete's stats. On 2026-12-21, about 4 PM ET, site.api began refusing our server (403 "Access Denied" on every page and any
// User-Agent, while a home connection still got answers), so every game's page said it wasn't on the schedule. Now a 403 from one asks
// the other, and the one that answered is asked first for REMEMBER_MS, so an address that refuses us isn't asked for every phone.
// Anything else (404, 5xx, no answer) is the caller's to read, as before.

export const REMEMBER_MS = 60 * 60_000;
/** When site.api last refused us; asked second until REMEMBER_MS after. */
let siteRefusedAt = -Infinity;

/** A site page's address at ESPN's other public host, or null for an address of another kind (its core, a check's stand-in). */
const swapped = (url: string): string | null =>
  url.startsWith(`${ESPN_SITE}/`) ? ESPN_WEB + url.slice(ESPN_SITE.length) : null;

export async function espnFetch(url: string, init: RequestInit, opts: { fetch?: typeof fetch; now?: number } = {}): Promise<Response> {
  const ask = opts.fetch ?? fetch;
  const other = swapped(url);
  if (!other) return ask(url, init);
  const now = opts.now ?? Date.now();
  const [first, second] = now - siteRefusedAt < REMEMBER_MS ? [other, url] : [url, other];
  const r = await ask(first, init);
  if (r.status !== 403) return r;
  // Refused at the main address: the other goes first for a while. Refused at the other: back to the main one first.
  siteRefusedAt = first === url ? now : -Infinity;
  const again = await ask(second, init);
  return again.status === 403 ? r : again;
}

/** Tests only. */
export function forgetRefused(): void {
  siteRefusedAt = -Infinity;
}
