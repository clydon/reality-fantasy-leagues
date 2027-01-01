import { fromName, countrySaid, localeSaid } from "@/lib/whereabouts";
import { GUEST_SQL } from "./guests";
import { pool } from "./pool";

// Everybody together, for the site's admins (GET /api/desk/people/crowd; the user, 2026-12-27: "As an admin I feel like I should know some demographics as well"): how many there are, roughly where, on what, how
// the new ones found us, and when people come. All of it counted from what whereabouts.ts and visits.ts keep, and from nobody by name. What a phone hasn't said is counted as not known, never guessed; and
// nobody's age or gender is here, since nobody's asked.

export interface Counted {
  name: string;
  n: number;
}
export interface Crowd {
  people: number;
  /** Made in the last seven days. */
  fresh: number;
  /** Here on one of the last seven. */
  here: number;
  /** Whose phone has said anything of itself yet. */
  said: number;
  places: Counted[];
  devices: Counted[];
  /** Of those, who has the app installed. */
  installed: number;
  languages: Counted[];
  /** How accounts were come to, of the ones made since anybody asked, and when that was (a day). */
  ways: Counted[];
  since: string | null;
  /** Visits begun in each hour of the day, by each person's own clock, in thirty days. */
  hours: number[];
}

const DAYS = 30;
/** A check's people aren't anybody (visits.ts madeUp); a check of this says which of its own to count. */
// (Nor is whoever's only walked into a public lobby, till they've made it their own: a busy night there would be all there was to see.)
export const realPeople = () => {
  const counts = process.env.NODE_ENV !== "production" ? process.env.ARRIVALS_COUNT : undefined;
  return `u.banned IS NOT TRUE AND NOT ${GUEST_SQL("u")} AND (COALESCE(u.username, '') !~* '^zt[-_]'${counts && /^[\w-]+$/.test(counts) ? ` OR u.username LIKE '${counts.replace(/_/g, "\\_")}%'` : ""})`;
};

const tally = (names: (string | null)[]): Counted[] => {
  const by = new Map<string, number>();
  for (const name of names) if (name) by.set(name, (by.get(name) ?? 0) + 1);
  return [...by].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
};

export async function deskCrowd(): Promise<Crowd> {
  const [{ rows: [c] }, { rows: about }, { rows: made }, { rows: hours }] = await Promise.all([
    pool.query(
      `SELECT count(*)::int AS people, count(*) FILTER (WHERE u."createdAt" > now() - interval '7 days')::int AS fresh,
              count(*) FILTER (WHERE EXISTS (SELECT 1 FROM user_last_seen l WHERE l.user_id = u.id AND l.last_seen_at > now() - interval '7 days'))::int AS here
         FROM "user" u WHERE ${realPeople()}`
    ),
    pool.query(`SELECT a.region, a.country, a.locale, a.device, a.app FROM user_about a JOIN "user" u ON u.id = a.user_id WHERE ${realPeople()}`),
    pool.query(`SELECT n.way, n.code IS NOT NULL AS invited, a.came_from, min(n.made_at) OVER () AS since FROM new_accounts n JOIN "user" u ON u.id = n.user_id LEFT JOIN user_about a ON a.user_id = n.user_id WHERE ${realPeople()}`),
    // A visit's first page is one with nobody heard from in the half hour before it (lib/visits.ts VISIT_GAP_MS).
    pool.query(
      `SELECT extract(hour FROM x.at AT TIME ZONE COALESCE(s.tz, 'America/New_York'))::int AS hour, count(*)::int AS n
         FROM (SELECT t.user_id, t.at, max(t.until) OVER (PARTITION BY t.user_id ORDER BY t.at ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS before
                 FROM user_steps t WHERE t.at > now() - make_interval(days => $1)) x
         JOIN "user" u ON u.id = x.user_id LEFT JOIN user_settings s ON s.user_id = u.id
        WHERE (x.before IS NULL OR x.at - x.before >= interval '30 minutes') AND ${realPeople()} GROUP BY 1`,
      [DAYS]
    ),
  ]);
  const by = new Map(hours.map((h) => [h.hour as number, h.n as number]));
  return {
    ...c,
    said: about.length,
    // Somebody at home by their region, and anybody else's by their country beside it: two Victorias are two places.
    places: tally(about.map((a) => (a.country === "US" && a.region ? a.region : a.region && a.region !== countrySaid(a.country) ? `${a.region}, ${countrySaid(a.country)}` : countrySaid(a.country)))),
    devices: tally(about.map((a) => (a.device ? (a.device as string).split(" · ")[0] : null))),
    installed: about.filter((a) => a.app).length,
    languages: tally(about.map((a) => localeSaid(a.locale))),
    ways: tally(made.map((m) => (m.invited ? "A friend’s invite" : m.way === "letters" ? "A watch along’s letters" : m.way === "party" ? "The party game" : m.way === "lobby" ? "A public lobby" : m.way === "game" ? "A game’s link" : m.came_from === null ? "Not known" : fromName(m.came_from)))),
    since: made[0]?.since ? (made[0].since as Date).toISOString() : null,
    hours: Array.from({ length: 24 }, (_, h) => by.get(h) ?? 0),
  };
}
