import { ESPN_WEB } from "@/lib/sports/live-event";
import { ESPN_SITE } from "@/lib/sports/live";

// ESPN's site pages (a scoreboard, a team, a roster, a game's summary) from whichever of its two public addresses answers us. Both
// serve the same answers: site.api.espn.com is asked first, and site.web.api.espn.com is the one the app already asks for search and
// an athlete's stats. On 2026-12-21, about 4 PM ET, site.api began refusing our server (403 "Access Denied" on every page and any
// User-Agent, while a home connection still got answers), so every game's page said it wasn't on the schedule. A 403 from one asks the
// other, and an address that refused us isn't asked again for REMEMBER_MS: one try then, the others meanwhile answered without it.
// Refused at both, a page is a 403 at once (nothing asked), and bothRefused says so: a game's phone then asks ESPN itself
// (lib/sports/direct.ts). Anything else (404, 5xx, no answer) is the caller's to read, as before.

export const REMEMBER_MS = 60 * 60_000;

type Host = "site" | "web";
const NAMES: Record<Host, string> = { site: "site.api.espn.com", web: "site.web.api.espn.com" };
/** Each address refusing us: when it last did (or its try after an hour went out), and since when; absent while it answers. */
const refused = new Map<Host, { at: number; since: number }>();

const quiet = (h: Host, now: number) => now - (refused.get(h)?.at ?? -Infinity) < REMEMBER_MS;
/** Whether both addresses refuse us now. */
export const bothRefused = (now = Date.now()): boolean => quiet("site", now) && quiet("web", now);

/** One line in the app's log each time what answers us changes (scripts/server/status.sh shows the last). */
let said = "";
function say() {
  const since = (h: Host) => new Date(refused.get(h)!.since).toISOString();
  const [s, w] = [refused.has("site"), refused.has("web")];
  const line =
    s && w
      ? `both addresses refuse the server (${NAMES.site} since ${since("site")}, ${NAMES.web} since ${since("web")}); phones ask ESPN themselves`
      : s || w
        ? `${NAMES[s ? "web" : "site"]} answers; ${NAMES[s ? "site" : "web"]} refuses the server since ${since(s ? "site" : "web")}`
        : `${NAMES.site} answers`;
  if (line === said || (!said && !s && !w)) return;
  said = line;
  console.warn(`[espn] ${line}`);
}

export async function espnFetch(url: string, init: RequestInit, opts: { fetch?: typeof fetch; now?: number } = {}): Promise<Response> {
  const ask = opts.fetch ?? fetch;
  // An address of another kind (its core, a check's stand-in) goes as it is.
  if (!url.startsWith(`${ESPN_SITE}/`)) return ask(url, init);
  const now = opts.now ?? Date.now();
  let last: Response | null = null;
  for (const h of ["site", "web"] as Host[]) {
    if (quiet(h, now)) continue;
    const had = refused.get(h);
    // Its one try after an hour: whoever asks meanwhile goes without it.
    if (had) had.at = now;
    const r = await ask(h === "site" ? url : ESPN_WEB + url.slice(ESPN_SITE.length), init);
    if (r.status !== 403) {
      refused.delete(h);
      say();
      return r;
    }
    refused.set(h, { at: now, since: refused.get(h)?.since ?? now });
    say();
    last = r;
  }
  return last ?? new Response(null, { status: 403 });
}

/** Tests only. */
export function forgetRefused(): void {
  refused.clear();
  said = "";
}
