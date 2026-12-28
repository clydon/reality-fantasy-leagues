import { hateful } from "../../../rooms/src/filter";
import { deviceName } from "@/lib/device-name";
import type { About, Place } from "@/lib/whereabouts";
import { isImpersonating, type Session } from "./auth-helpers";
import { isTimeZone } from "./notify-prefs";
import { pool } from "./pool";

// Roughly where somebody is, what they're on and how they found us, for the site's admins (0542; the user, 2026-12-27). Their phone says it once a visit (lib/say-where.ts), so it's for reading and never for
// deciding anything by. What's kept, where and how long is said on /privacy in as many words: **anything more kept here goes there first.**
//
//   user_about     the newest, with the account, gone with it
//   visit_about    one a visit, thirty days (visits.ts pruneSteps)
//
// Never the address on the net: the place is Cloudflare's, made of the connection where our own rooms are (rooms/src/worker.ts GET /where), and all that's sent here is a town, a region and a country. Read by
// the desk alone (desk-visits.ts, desk-people.ts, desk-crowd.ts) and in what the admins are told of a new account (new-accounts.ts). ARRIVALS=off turns it off with the rest.

const on = () => process.env.ARRIVALS !== "off" && process.env.PREVIEW_SERVICE !== "1";

/** A place's name in any alphabet, and nothing else: somebody can say whatever they like in it. */
const name = (x: unknown): string | null => {
  const s = typeof x === "string" ? x.trim() : "";
  return /^[\p{L}\p{M}\p{N} .,'’()/-]{1,60}$/u.test(s) && !hateful(s) ? s : null;
};
export function placeFrom(x: unknown): Place {
  const p = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  // (XX and T1 are Cloudflare's own for nobody knows and for Tor.)
  const country = typeof p.country === "string" && /^[A-Z]{2}$/.test(p.country) && p.country !== "XX" ? p.country : null;
  return country ? { town: name(p.town), region: name(p.region), country } : { town: null, region: null, country: null };
}
export function localeFrom(x: unknown): string | null {
  try {
    return typeof x === "string" && x.length <= 35 ? (Intl.getCanonicalLocales(x)[0] ?? null) : null;
  } catch {
    return null;
  }
}
/** The site they came from, and when that was: only of a page opened before there was an account, or it's no news of how they found us. */
function siteFrom(x: unknown): { site: string; ago: number } | null {
  const f = x as { site?: unknown; ago?: unknown } | null;
  const fine = !!f && typeof f.site === "string" && (f.site === "" || /^[a-z0-9][a-z0-9.-]{1,78}[a-z0-9]$/.test(f.site)) && typeof f.ago === "number" && f.ago >= 0 && f.ago < 8 * 86_400_000;
  return fine ? { site: f.site as string, ago: Math.round(f.ago as number) } : null;
}

/** A visit as short a time after the last as this is the same one, from a phone that keeps nothing. */
const SAME = "30 minutes";
/** Nobody has more in a day. */
const MOST_A_DAY = 40;

/** POST /api/me/where. Nothing's kept of an admin's hour as somebody: it's the admin's phone. */
export async function keepWhere(session: Session, agent: string | null, body: Record<string, unknown>): Promise<void> {
  if (!on() || isImpersonating(session)) return;
  const { town, region, country } = placeFrom(body.place);
  const from = siteFrom(body.from);
  const what = [session.user.id, town, region, country, localeFrom(body.locale), deviceName(agent).slice(0, 60), body.app === true];
  await pool.query(
    `WITH visit AS (
       INSERT INTO visit_about (user_id, town, region, country, locale, device, app, tz)
       SELECT $1, $2, $3, $4, $5, $6, $7, $8
        WHERE NOT EXISTS (SELECT 1 FROM visit_about v WHERE v.user_id = $1 AND v.at > now() - interval '${SAME}' AND v.device IS NOT DISTINCT FROM $6 AND v.town IS NOT DISTINCT FROM $2)
          AND (SELECT count(*) FROM visit_about v WHERE v.user_id = $1 AND v.at > now() - interval '1 day') < ${MOST_A_DAY})
     INSERT INTO user_about AS a (user_id, town, region, country, locale, device, app, came_from)
     VALUES ($1, $2, $3, $4, $5, $6, $7, (SELECT $9::text FROM "user" u WHERE u.id = $1 AND now() - make_interval(secs => $10::float8) <= u."createdAt" + interval '1 minute'))
     ON CONFLICT (user_id) DO UPDATE SET at = now(), locale = COALESCE(EXCLUDED.locale, a.locale), device = EXCLUDED.device, app = EXCLUDED.app, came_from = COALESCE(a.came_from, EXCLUDED.came_from),
       -- A phone that couldn't ask where it is hasn't moved.
       town = CASE WHEN EXCLUDED.country IS NULL THEN a.town ELSE EXCLUDED.town END, region = CASE WHEN EXCLUDED.country IS NULL THEN a.region ELSE EXCLUDED.region END, country = COALESCE(EXCLUDED.country, a.country)`,
    [...what, isTimeZone(body.tz) ? body.tz : null, from?.site ?? null, (from?.ago ?? 0) / 1000]
  );
}

/** Its columns as one thing, for the desk's reads: `(${ABOUT}) AS about` over an account aliased `u`. */
export const ABOUT = `SELECT jsonb_build_object('at', a.at, 'town', a.town, 'region', a.region, 'country', a.country, 'locale', a.locale, 'device', a.device, 'app', a.app, 'cameFrom', a.came_from,
  'tz', (SELECT t.tz FROM user_settings t WHERE t.user_id = u.id)) FROM user_about a WHERE a.user_id = u.id`;
export type { About };
