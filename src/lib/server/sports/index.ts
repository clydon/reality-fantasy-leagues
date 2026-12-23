import { withCache } from "./cache";
import { espn } from "./espn";
import type { SportsProvider } from "./types";

// Sports data (docs/PLAN-sports-data.md): the providers, in order, behind one interface (types.ts). The first build is ESPN
// alone; a second provider (the league's own free API) goes after it here when a gap shows (docs/BACKLOG.md, "Sports data
// beyond ESPN"), with the chain's tests and a circuit breaker.

export * from "./types";

/** A loopback address's origin, else null (a stand-in is only ever this machine's). */
function loopback(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost") ? u.origin : null;
  } catch {
    return null;
  }
}

/**
 * A local test server's stand-in ESPN for every read it makes (scripts/dev-test/sports-tape.js serve: E3's sports tape, a recorded
 * season replayed on the run's clock; e2e-serve.js --tape passes it): SPORTS_TAPE_URL, a loopback address. Never on Vercel, and
 * production never sets it. Its answers are cached under "zt-tape:", never where ESPN's own are.
 */
export function sportsTape(): string | null {
  const url = process.env.SPORTS_TAPE_URL;
  return url && !process.env.VERCEL ? loopback(url) : null;
}
const TAPE_PREFIX = "zt-tape:";
/** Where what's kept for a request without a stand-in of its own is (cache.ts keptDay). */
export const keptPrefix = () => (sportsTape() ? TAPE_PREFIX : "");

/**
 * The providers to ask, in order, each through the cache. `base` is a check's stand-in for ESPN (scripts/dev-test/fake-espn.js),
 * whose answers are cached under their own keys ("zt-standin:" unless `prefix` says), never where ESPN's own are. With no `base`, a
 * local test server's tape (sportsTape) when it has one, else ESPN.
 */
export function sportsProviders(opts: { base?: string; prefix?: string } = {}): SportsProvider[] {
  const tape = sportsTape();
  const base = opts.base ?? tape ?? undefined;
  return [withCache(espn(base), { prefix: opts.prefix ?? (base && base === tape ? TAPE_PREFIX : base ? "zt-standin:" : "") })];
}

/**
 * Where a request's sports data comes from: undefined for ESPN itself. Under `next dev` only, a loopback stand-in named by the
 * request's `x-gys-sports` header (fake-espn.js); and none at all (null) for a request from a check's stand-in world (its
 * `x-gys-listings` or `x-gys-bot` header, with no stand-in ESPN), so a check never reaches the real ESPN. Production never reads
 * the headers. A local test server with a tape (sportsTape) reads it for every request.
 */
export function sportsFor(req: Request): string | null | undefined {
  const tape = sportsTape();
  if (tape) return tape;
  if (process.env.NODE_ENV !== "development") return undefined;
  const asked = req.headers.get("x-gys-sports");
  if (asked) return loopback(asked);
  return req.headers.get("x-gys-listings") || req.headers.get("x-gys-bot") ? null : undefined;
}

/** A request's providers (sportsFor's answer): its stand-in's, none for a check's world without one, else ESPN's. */
export function providersFor(sports: string | null | undefined): SportsProvider[] {
  return sports === null ? [] : sportsProviders({ base: sports });
}
