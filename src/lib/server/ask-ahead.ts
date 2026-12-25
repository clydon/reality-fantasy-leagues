import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { pool } from "./db";
import { untilQuiet } from "./looks";

// Each person's first calls, made for them once after a release (2026-12-23). cards-warm.ts makes again the cards that would still be right but
// for what made them. A card whose game or season has moved since its last look (a final, a night's results, a migration's touch) isn't among
// them: it's left for the next look, and the user's first Home after release 5 made 25 of those in 10.6 s, the warm-up done with 17 ten minutes
// before. So once the cards are done, the server asks itself for what each person's phone asks for first: Home and its hub, what a sport
// needs, then Tonight for what they're on. The same routes answer, so nothing a first look would make can be left out, and each route is loaded.
//   - whose: people seen in the last DAYS days, the latest first, PEOPLE at most, for MINUTES at most;
//   - how: one call at a time, each once nobody has asked for anything for looks.ts QUIET_MS, and answered as background work (api-route.ts):
//     a card's making pauses while a person's look is answered, and one a look waits for runs at once;
//   - as whom: nobody signs in. The call carries a key made for this pass, known to this process alone and forgotten as it ends, and
//     auth-helpers.ts answers for the person it names, for a GET only. It never counts as their being here: no last seen, no day opened, no
//     arrival, no time zone. It does what a look at a game does by itself (settle what's due, a mark that keeps up by itself), as cards-warm.ts does.
// One line logged. CARDS_WARM=off turns it off with the cards'. Between releases cards-quiet.ts asks the same for whoever has something its own making
// couldn't name (a card at a new mark, a new game), those people alone.

const DAYS = 14;
const PEOPLE = 40;
const MINUTES = 8;
/** Shows and sports a person's Tonight is made for: those on now or soonest, as Home has them. */
const SHOWS = 4;

export const AHEAD_HEADER = "x-gys-ahead";

// On the process, not this module: the pass runs from instrumentation.ts's bundle, and the routes that check its key are another's (looks.ts).
const shared = ((globalThis as { __gysAhead?: { key: string | null } }).__gysAhead ??= { key: null });
const digest = (s: string) => createHash("sha256").update(s).digest();

/** Whose first look this call makes ahead, or null for every other request (any with no key, a wrong one, or that isn't a read). */
export function askedAheadFor(req: Request): string | null {
  const said = req.headers.get(AHEAD_HEADER);
  if (!said || !shared.key || req.method !== "GET") return null;
  const cut = said.indexOf(":");
  if (cut < 1 || !timingSafeEqual(digest(said.slice(0, cut)), digest(shared.key))) return null;
  return said.slice(cut + 1) || null;
}

interface Asked {
  people: number;
  calls: number;
  failed: number;
  ms: number;
}

/** Sports a person's results are made for, as many as they've games on. */
const SPORTS = 4;
/** Sheets asked for in one pass, whoever's they are (see sheetsOf). */
const SHEETS = 6;

/** The calls (see above), to this server's own door. `only`: these people's, however long since they were here. `sheets`: each sport's sheets too, for a
 *  server that has just started. */
export async function askAhead(o: { base?: string; days?: number; only?: string[]; sheets?: boolean } = {}): Promise<Asked> {
  const base = o.base ?? `http://127.0.0.1:${process.env.PORT || 3000}`;
  const t0 = Date.now();
  const did: Asked = { people: 0, calls: 0, failed: 0, ms: 0 };
  const { rows } = await pool.query<{ id: string; couch: string | null }>(
    `SELECT s.user_id AS id,
            COALESCE((SELECT cm.couch_id FROM user_settings us JOIN couch_members cm ON cm.user_id = us.user_id AND cm.couch_id::text = us.hub_couch::text JOIN couches c ON c.id = cm.couch_id AND c.deleted_at IS NULL WHERE us.user_id = s.user_id),
                     (SELECT cm.couch_id FROM couch_members cm JOIN couches c ON c.id = cm.couch_id AND c.deleted_at IS NULL WHERE cm.user_id = s.user_id
                       ORDER BY (SELECT count(*) FROM leagues l WHERE l.couch_id = c.id AND l.deleted_at IS NULL) DESC, c.id LIMIT 1)) AS couch
       FROM user_last_seen s JOIN "user" u ON u.id = s.user_id
      WHERE CASE WHEN $3::text[] IS NULL THEN s.last_seen_at > now() - make_interval(days => $1) ELSE s.user_id = ANY($3::text[]) END
      ORDER BY s.last_seen_at DESC LIMIT $2`,
    [o.days ?? DAYS, PEOPLE, o.only ?? null]
  );
  shared.key = randomBytes(32).toString("base64url");
  const sheets = new Set<string>();
  try {
    for (const p of rows) {
      if (Date.now() - t0 > MINUTES * 60_000) break;
      const read = async (path: string): Promise<unknown> => {
        await untilQuiet();
        did.calls++;
        const res = await fetch(`${base}${path}`, { headers: { [AHEAD_HEADER]: `${shared.key}:${p.id}` } });
        if (!res.ok) throw new Error(`${res.status} from ${path.split("?")[0]}`);
        return res.json();
      };
      const ask = async (parts: string[]): Promise<Map<string, unknown>> => {
        const { parts: got } = (await read(`/api/screen?${parts.map((x) => `p=${encodeURIComponent(x)}`).join("&")}`)) as { parts: [string, number, unknown][] };
        const bad = got?.find(([, status]) => status >= 500);
        if (bad) throw new Error(`${bad[1]} from ${bad[0].split("?")[0]}`);
        return new Map((got ?? []).map(([path, , body]) => [path, body]));
      };
      try {
        const c = p.couch;
        const home = `/api/me/home${c ? `?first=${c}` : "?first=1"}`;
        const first = await ask([home, ...(c ? [`/api/couches/${c}/hub`, `/api/couches/${c}/now`] : []), "/api/sports/mine"]);
        await ask([...(c ? [`/api/sports/couch?couch=${c}`] : []), "/api/sports/held", "/api/me/profile", "/api/sports/recordings"]);
        // Each sport they've games on: its Games tab's results, a part of its cards no other screen makes (19 of them, 3.8 s, for whoever
        // opened the NFL's first after release 5.12).
        const mine = first.get("/api/sports/mine");
        const leagues = leaguesOf(mine).slice(0, SPORTS);
        for (const l of leagues) await read(`/api/sports/results?league=${encodeURIComponent(l)}`);
        // And, once a start, its sheets: the first read of one works out what everybody did in every game of its season, and the server keeps it. A card's
        // making used to; since they come made ahead of a release nothing had, and whoever opened the NFL's Games tab first waited 4 and 6 s (2026-12-24).
        const fresh = o.sheets ? sheetsOf(mine, leagues).filter((s) => !sheets.has(s)).slice(0, SHEETS - sheets.size) : [];
        fresh.forEach((s) => sheets.add(s));
        if (fresh.length) await ask(fresh);
        for (const s of showsOf(first.get(home)).slice(0, SHOWS))
          await ask([`/api/seasons/${s}/space${c ? `?couch=${c}` : ""}`, `/api/seasons/${s}/games?running=1`, `/api/seasons/${s}/episodes${c ? `?couch=${c}` : ""}`]);
        did.people++;
      } catch (e) {
        did.failed++;
        console.error("[cards] a first look asked for ahead:", (e as Error).message);
      }
    }
  } finally {
    shared.key = null;
  }
  did.ms = Date.now() - t0;
  return did;
}

/** The sports their games are on, the one with the most of their seasons first. */
export function leaguesOf(mine: unknown): string[] {
  const by = new Map<string, number>();
  for (const s of (mine as { seasons?: { league?: unknown }[] } | undefined)?.seasons ?? []) if (typeof s.league === "string") by.set(s.league, (by.get(s.league) ?? 0) + 1);
  return [...by].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([l]) => l);
}

/** The sheets that hold a week's games in these sports, each as its Games tab asks for it (src/new/sports/week-picks.ts). The same address whoever's asking,
 *  so one on a couch is asked for once. */
export function sheetsOf(mine: unknown, leagues: string[]): string[] {
  type Of = { league?: string; games?: number; seasonId?: string; leagueId?: string; episode?: number };
  const games = ((mine as { games?: Of[] } | undefined)?.games ?? []).filter((g) => (g.games ?? 0) > 1 && leagues.includes(g.league ?? ""));
  return [...new Set(games.map((g) => `/api/seasons/${g.seasonId}/answers?league=${g.leagueId}&episode=${g.episode}`))];
}

/** Their shows with a game going or an episode to come, the soonest episode first. */
function showsOf(home: unknown): string[] {
  const shows = ((home as { shows?: { seasonId: string; upNext?: { airAt?: string | null } | null; games?: unknown[]; latestAt?: string | null }[] } | undefined)?.shows ?? []).filter((s) => s.games?.length || s.upNext);
  const at = (s: (typeof shows)[number]) => (s.upNext?.airAt ? Date.parse(s.upNext.airAt) : Infinity);
  return shows.sort((a, b) => at(a) - at(b) || (b.latestAt ?? "").localeCompare(a.latestAt ?? "")).map((s) => s.seasonId);
}
