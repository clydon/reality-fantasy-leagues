import { auth } from "@/lib/auth";
import { SEASON_NAME_SQL } from "@/lib/game/season-name.js";
import { sportOf } from "@/lib/sports";
import { isStep, stopsOf, type Alike, type DeskStops, type PathId, type Span, type StepId } from "@/lib/steps";
import { isImpersonating, isSuperAdminUser } from "./auth-helpers";
import { realPeople } from "./desk-crowd";
import { whence } from "./letters-gate";
import { ownPage } from "./nights";
import { pool } from "./pool";
import { madeUp } from "./visits";

// How far people get, counted (lib/steps.ts has the steps; migration 0553 what a row is). A page says a step with a beacon (lib/step.ts) and is answered before anything's done with it; rows wait up to five
// seconds here and go down together, so a busy night is one small write every five seconds.
//
// What's taken: a step on the list, from a page of ours, from no robot, so many a minute from one connection (counted in this process alone, and never written down). Whose sign-in it is gets looked at for two
// things, that they aren't one of us or a check's, and yes or no; who they were is let go of there. ARRIVALS=off turns this off with the rest (visits.ts).

const on = () => process.env.ARRIVALS !== "off" && process.env.PREVIEW_SERVICE !== "1";
const ZONE = "America/New_York";
const KEEP_DAYS = 30;
const FLUSH_MS = 5000;
/** Waiting at once, at the most: past it they're let go. */
const MOST = 5000;
/** From one connection in a minute: a party on one Wi-Fi, and not a program. */
export const A_MINUTE = 120;
export const MOST_BYTES = 300;
const VISIT = /^[0-9a-f]{24}$/;
const SEASON = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const LEAGUE = /^[a-z]{2,20}\/[a-z0-9.-]{1,30}$/;
const ROBOT = /bot\b|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|^node|^$/i;

export interface Said {
  visit: string;
  step: StepId;
  show: string;
}
interface Row extends Said {
  hour: string;
  phone: boolean;
  member: boolean;
}
const shared = ((globalThis as { __gysSteps?: { rows: Row[]; timer: NodeJS.Timeout | null; from: Map<string, number>; minute: number } }).__gysSteps ??= { rows: [] as Row[], timer: null, from: new Map(), minute: 0 });

/** What a page said, or null for anything that isn't it. A show we can't make out is none, and the step still counts. */
export function saidOf(text: string): Said | null {
  let x: Partial<Said> | null = null;
  try {
    x = JSON.parse(text) as Partial<Said> | null;
  } catch {
    return null;
  }
  if (!x || typeof x.visit !== "string" || !VISIT.test(x.visit) || !isStep(x.step)) return null;
  const show = typeof x.show === "string" ? x.show.toLowerCase() : "";
  return { visit: x.visit, step: x.step, show: SEASON.test(show) || (LEAGUE.test(show) && sportOf(show)) ? show : "" };
}

/** Whether this connection may say another this minute. */
export function mayGoOn(from: string, now = Date.now()): boolean {
  const minute = Math.floor(now / 60_000);
  if (minute !== shared.minute) {
    shared.minute = minute;
    shared.from.clear();
  }
  const n = (shared.from.get(from) ?? 0) + 1;
  shared.from.set(from, n);
  return n <= A_MINUTE;
}

/** Whether it's a person's browser. */
export const byAPerson = (agent: string | null): boolean => !ROBOT.test(agent ?? "");

/** One said by a page. Never throws, and nobody waits for it. */
export async function noteStep(req: Request, text: string): Promise<void> {
  try {
    const agent = req.headers.get("user-agent");
    if (!on() || !ownPage(req) || text.length > MOST_BYTES || !byAPerson(agent) || !mayGoOn(whence(req.headers))) return;
    const said = saidOf(text);
    if (!said) return;
    const now = Date.now();
    // (Read as it is, and not as a visit: requireSession would write down that they're here, which somebody watching by themselves isn't to anybody.)
    const session = /session_token=/.test(req.headers.get("cookie") ?? "") ? await auth.api.getSession({ headers: req.headers }) : null;
    if (session && (isImpersonating(session) || isSuperAdminUser(session.user) || madeUp(session.user.id, (session.user as { username?: string | null }).username ?? null))) return;
    if (shared.rows.length >= MOST) return;
    shared.rows.push({ ...said, hour: new Date(now - (now % 3_600_000)).toISOString(), phone: /iPhone|iPad|Android|Mobile/.test(agent ?? ""), member: !!session });
    shared.timer ??= setTimeout(() => void flushVisitSteps(), FLUSH_MS).unref();
  } catch (e) {
    console.warn("[steps] one not kept:", (e as Error).message);
  }
}

/** What's waiting, written: the first time a visit gets to a step is the one that's kept. A season that isn't one of ours is none. */
export async function flushVisitSteps(): Promise<void> {
  if (shared.timer) clearTimeout(shared.timer);
  shared.timer = null;
  const rows = shared.rows.splice(0);
  if (!rows.length) return;
  try {
    await pool.query(
      `INSERT INTO step_visits (visit, step, show, hour, phone, member)
       SELECT x.visit, x.step, CASE WHEN x.show LIKE '%/%' OR EXISTS (SELECT 1 FROM show_seasons s WHERE s.id::text = x.show) THEN x.show ELSE '' END, x.hour, x.phone, x.member
         FROM unnest($1::text[], $2::text[], $3::text[], $4::timestamptz[], $5::boolean[], $6::boolean[]) AS x(visit, step, show, hour, phone, member)
       ON CONFLICT DO NOTHING`,
      [rows.map((r) => r.visit), rows.map((r) => r.step), rows.map((r) => r.show), rows.map((r) => r.hour), rows.map((r) => r.phone), rows.map((r) => r.member)]
    );
  } catch (e) {
    console.warn(`[steps] ${rows.length} not written:`, (e as Error).message);
  }
}

/** Visits begun more than thirty days ago (the daily listings job): their numbers go, and how many got to each step that day is what's left. One statement, so nothing's counted twice or lost between. */
export async function pruneVisitSteps(): Promise<void> {
  await pool.query(
    `WITH old AS (SELECT visit, min(hour) AS began FROM step_visits GROUP BY visit HAVING min(hour) < now() - make_interval(days => $1)),
          gone AS (DELETE FROM step_visits v USING old WHERE v.visit = old.visit RETURNING v.visit, v.step, v.show, (old.began AT TIME ZONE '${ZONE}')::date AS day)
     INSERT INTO step_days AS d (day, step, show, n)
     SELECT day, step, show, count(*)::int FROM gone GROUP BY 1, 2, 3
     UNION ALL SELECT day, step, '*', count(DISTINCT visit)::int FROM gone GROUP BY 1, 2
     ON CONFLICT (day, step, show) DO UPDATE SET n = d.n + EXCLUDED.n`,
    [KEEP_DAYS]
  );
}

const leagueName = (key: string) => {
  const code = key.split("/")[1];
  return code.length <= 4 ? code.toUpperCase() : code.replace(/[-.]/g, " ").replace(/^./, (c) => c.toUpperCase());
};

/** One path over these days, for the site's admins: visits begun in them, so everybody in it is there from their first step. */
export async function deskStops(path: PathId, days: Span, show: string | null): Promise<DeskStops> {
  await flushVisitSteps();
  const today = `(date_trunc('day', now() AT TIME ZONE '${ZONE}') AT TIME ZONE '${ZONE}')`;
  const since = `((date_trunc('day', now() AT TIME ZONE '${ZONE}') - make_interval(days => $1::int - 1)) AT TIME ZONE '${ZONE}')`;
  const inThem = `v AS (SELECT s.* FROM step_visits s JOIN (SELECT visit FROM step_visits GROUP BY visit HAVING min(hour) >= ${since}) b USING (visit))`;
  const [{ rows: alike }, { rows: shows }, back] = await Promise.all([
    pool.query<Alike>(
      `WITH ${inThem}
       SELECT steps, "all", phone, member, count(*)::int AS n
         FROM (SELECT array_agg(DISTINCT step) FILTER (WHERE $2::text IS NULL OR show = $2) AS steps, array_agg(DISTINCT step) AS "all", bool_or(phone) AS phone, bool_or(member) AS member FROM v GROUP BY visit) x
        WHERE steps IS NOT NULL GROUP BY 1, 2, 3, 4`,
      [days, show]
    ),
    pool.query<{ id: string; name: string | null; n: number }>(
      `WITH ${inThem}
       SELECT c.show AS id, c.n, ${SEASON_NAME_SQL} AS name
         FROM (SELECT show, count(DISTINCT visit)::int AS n FROM v WHERE show <> '' AND step LIKE $2 || '.%' GROUP BY show) c
         LEFT JOIN show_seasons ss ON ss.id::text = c.show LEFT JOIN shows s ON s.id = ss.show_id ORDER BY c.n DESC, c.show`,
      [days, path]
    ),
    // Read from the accounts, which say it already: nothing's kept on a phone, or here, to know it.
    path === "account"
      ? pool.query<{ made: number; back: number }>(
          `SELECT count(*)::int AS made, count(*) FILTER (WHERE EXISTS (SELECT 1 FROM user_days d WHERE d.user_id = n.user_id AND d.day > (n.made_at AT TIME ZONE '${ZONE}')::date))::int AS back
             FROM new_accounts n JOIN "user" u ON u.id = n.user_id
            WHERE n.way IN ('password', 'google') AND n.made_at >= ${since} AND n.made_at < ${today} AND u.role IS DISTINCT FROM 'admin' AND ${realPeople()}`,
          [days]
        )
      : null,
  ]);
  return {
    path,
    days,
    show,
    ...stopsOf(path, alike, { show: !!show }),
    shows: shows.map((s) => ({ id: s.id, n: s.n, name: s.id.includes("/") ? leagueName(s.id) : (s.name ?? "A show that’s gone") })),
    back: back?.rows[0] ?? null,
  };
}
