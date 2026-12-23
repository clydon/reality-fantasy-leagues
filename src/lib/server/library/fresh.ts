import { pool } from "../db";
import type { InboxItem } from "../desk-inbox";
import { notifyLibrary } from "../push-events";

// The library doesn't go stale by itself (docs/PLAN-show-library.md, "It stays fresh"; the user, 2026-12-23: "we should get a reminder every 6
// months import new shows so the frontpage stays fresh and relevant and not stale"). A show that's here gets its next season from the listings with
// nobody doing anything (tv-listings.ts keepSeasons). What nobody can automate is which new shows matter, so whoever runs the site is told: six
// months after a season was last brought in, and sooner when little is on now or starts within a month. A line in the desk's Inbox while it's so,
// and once on their phone, then no more for a month.
//
// It says nothing until something has been imported, and the first time it runs it only notes the day.

const DAY = 86_400_000;
export const HALF_YEAR = 183;
/** Fewer than this on now or starting within a month: running short. */
export const ENOUGH = 4;
const SOON = 30;
const KEY = "library";
/** After it's been said on a phone, how long before it's said there again. */
const AGAIN = 30;

export interface Standing {
  onNow: number;
  soon: number;
  coming: number;
  /** When a season was last brought in by an import (ms), or null: never. */
  last: number | null;
}
export type Due = { why: "short" | "old"; title: string; line: string };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Whether new shows are wanted, and what's said of it. Pure: tests/library-fresh.test.js. */
export function libraryDue(s: Standing, now: number): Due | null {
  if (s.last === null) return null;
  const days = Math.floor((now - s.last) / DAY);
  const has = `${plural(s.onNow, "show is on now", "shows are on now")}, ${s.soon} ${s.soon === 1 ? "starts" : "start"} within a month`;
  if (s.onNow + s.soon < ENOUGH) return { why: "short", title: "Time to bring in new shows", line: `Only ${has}. The front page leads with those` };
  if (days >= HALF_YEAR) return { why: "old", title: "Six months since new shows came in", line: `${has[0].toUpperCase()}${has.slice(1)}. See what's new and coming` };
  return null;
}

export async function libraryStanding(now = new Date()): Promise<Standing> {
  const { rows } = await pool.query<{ on_now: number; soon: number; coming: number; last: Date | null }>(
    `SELECT count(*) FILTER (WHERE ss.status = 'airing')::int AS on_now,
            count(*) FILTER (WHERE ss.status = 'upcoming' AND ss.premiere_date <= $1::date + ${SOON})::int AS soon,
            count(*) FILTER (WHERE ss.status = 'upcoming')::int AS coming,
            (SELECT max(created_at) FROM library_imports WHERE undone_at IS NULL AND added ? 'season') AS last
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
      WHERE s.kind <> 'sport' AND NOT s.archived AND (s.set_up_at IS NOT NULL OR EXISTS (SELECT 1 FROM library_imports i WHERE i.season_id = ss.id AND i.undone_at IS NULL))`,
    [now.toISOString().slice(0, 10)]
  );
  const r = rows[0];
  return { onNow: r.on_now, soon: r.soon, coming: r.coming, last: r.last ? r.last.getTime() : null };
}

/** The daily listings run's last word: whoever runs the site told on their phone, once a month at most while it's so. */
export async function remindLibrary(now = new Date()): Promise<Due | null> {
  const { rows } = await pool.query("SELECT value FROM app_settings WHERE key = $1", [KEY]);
  const was = (rows[0]?.value ?? null) as { since?: string; told?: string } | null;
  const due = libraryDue(await libraryStanding(now), now.getTime());
  const keep = (value: object) => pool.query("INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [KEY, JSON.stringify(value)]);
  if (!was) {
    await keep({ since: now.toISOString() });
    return null;
  }
  if (!due || (was.told && now.getTime() - Date.parse(was.told) < AGAIN * DAY)) return null;
  const { rows: admins } = await pool.query<{ id: string }>(`SELECT id FROM "user" WHERE role = 'admin'`);
  await keep({ ...was, told: now.toISOString() });
  notifyLibrary(admins.map((a) => a.id), { title: due.title, body: `${due.line}.`, key: `library:${now.toISOString().slice(0, 10)}` });
  return due;
}

/** The desk's Inbox: new shows wanted, and where an import and the site say different things (a line a season; where and how many, never what). */
export async function libraryItems(now = new Date()): Promise<InboxItem[]> {
  const out: InboxItem[] = [];
  const { rows } = await pool.query<{ id: string; label: string; season_id: string; differs: { line: string }[] }>(
    "SELECT id, label, season_id, differs FROM library_imports WHERE undone_at IS NULL AND looked_at IS NULL AND season_id IS NOT NULL AND jsonb_array_length(differs) > 0 ORDER BY created_at DESC LIMIT 20"
  );
  for (const r of rows)
    out.push({ kind: "library", title: `${r.label}: its import says otherwise`, line: `${r.differs[0].line}${r.differs.length > 1 ? `, and ${r.differs.length - 1} more` : ""} · nothing here was changed`, href: "/desk/imports" });
  const due = libraryDue(await libraryStanding(now), now.getTime());
  if (due) out.push({ kind: "library", title: due.title, line: due.line, href: "/desk/imports" });
  return out;
}

export interface LibraryRow {
  id: string;
  seasonId: string | null;
  label: string;
  made: string;
  status: "upcoming" | "airing" | "completed" | null;
  premiere: string | null;
  /** How far it is: listed, ready to play, whole. */
  depth: "listed" | "ready" | "whole";
  people: number;
  episodes: number;
  differs: { line: string; episode?: number }[];
  /** Somebody follows or plays it. */
  used: boolean;
}
export interface LibraryPage {
  standing: Standing;
  due: Due | null;
  rows: LibraryRow[];
}

/** The desk's page of what's been imported (/desk/imports): each season once, by what's on, coming, and over. */
export async function libraryPage(now = new Date()): Promise<LibraryPage> {
  const standing = await libraryStanding(now);
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (i.season_id) i.id, i.season_id, i.label, to_char(i.made, 'YYYY-MM-DD') AS made, ss.status, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere,
            s.set_up_at IS NOT NULL AND ss.rulebook_id IS NOT NULL AS ready,
            (SELECT count(*)::int FROM season_cast c WHERE c.season_id = ss.id) AS people,
            (SELECT count(DISTINCT d.episode_number)::int FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted') AS episodes,
            (SELECT COALESCE(jsonb_agg(e.x), '[]'::jsonb) FROM library_imports j CROSS JOIN LATERAL jsonb_array_elements(j.differs) AS e(x) WHERE j.season_id = i.season_id AND j.undone_at IS NULL AND j.looked_at IS NULL) AS differs,
            EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id AND f.following)
              OR EXISTS (SELECT 1 FROM leagues l WHERE l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text) AS used
       FROM library_imports i JOIN show_seasons ss ON ss.id = i.season_id JOIN shows s ON s.id = ss.show_id
      WHERE i.undone_at IS NULL ORDER BY i.season_id, i.created_at DESC`
  );
  const rank = { airing: 0, upcoming: 1, completed: 2 } as Record<string, number>;
  const list: LibraryRow[] = rows.map((r) => ({
    id: r.id,
    seasonId: r.season_id,
    label: r.label,
    made: r.made,
    status: r.status,
    premiere: r.premiere,
    depth: r.episodes > 0 || (r.ready && r.status === "completed") ? "whole" : r.ready ? "ready" : "listed",
    people: r.people,
    episodes: r.episodes,
    differs: r.differs,
    used: r.used,
  }));
  list.sort((a, b) => rank[a.status ?? "completed"] - rank[b.status ?? "completed"] || (a.status === "upcoming" ? (a.premiere ?? "9").localeCompare(b.premiere ?? "9") : (b.premiere ?? "").localeCompare(a.premiere ?? "")) || a.label.localeCompare(b.label));
  return { standing, due: libraryDue(standing, now.getTime()), rows: list };
}

/** "I've looked": a season's differences leave the Inbox. What's here stays as it is. */
export async function lookedAt(seasonId: string): Promise<void> {
  await pool.query("UPDATE library_imports SET looked_at = now() WHERE season_id = $1 AND looked_at IS NULL", [seasonId]);
}
