import { calledOf } from "@/lib/game/cast-name.js";
import type { MyCall } from "@/lib/game/reveal-cards";
import type { SessionUser } from "./auth-helpers";
import { pool } from "./db";
import { publicMediaSrc } from "@/lib/game/selectors";
import type { ToldGame } from "./reveal-cards";
import { callsRead } from "./show-calls";

// What you called while you watched (show-calls.ts), for Your guesses in the reveal (docs/design-round/reveal-and-bets-spec.md, section 4): each question, what it turned out to be and what you
// said; and how many everybody who's watched it had right. What somebody called who hasn't is neither named nor counted.

export interface NightCalls {
  mine: MyCall[];
  /** How many of the night's calls each of the others had right, by account. */
  right: Record<string, number>;
}

/** Everybody in your games that night who's watched it, in every one of them they're in. */
function watchedBy(told: ToldGame[]): Set<string> {
  const seen = new Set<string>(), late = new Set<string>();
  for (const { h, watched } of told) for (const p of h.state.players) { const u = h.userOf(p.id); if (u) (watched.late.has(p.id) ? late : seen).add(u); }
  return new Set([...seen].filter((u) => !late.has(u)));
}

/** Null with none of yours. */
export async function callsOn(user: SessionUser, seasonId: string, couchId: string | null, n: number, told: ToldGame[]): Promise<NightCalls | null> {
  const { rows } = await pool.query<{ couch_id: string | null }>(
    `SELECT DISTINCT c.couch_id FROM show_calls c JOIN show_call_answers a ON a.call_id = c.id AND a.user_id = $3 AND a.taken_back_at IS NULL WHERE c.season_id = $1 AND c.episode = $2`,
    [seasonId, n, user.id]
  );
  if (!rows.length) return null;
  // (Where you called them: the couch you're on, and any other your games are.)
  const on = new Set([couchId, ...told.map((t) => t.h.game.couchId ?? null), null]), couches = [...new Set(rows.map((r) => r.couch_id))].filter((c) => on.has(c));
  const [reads, cast] = await Promise.all([
    Promise.all(couches.map((c) => callsRead(user, seasonId, c, n, {}))),
    pool.query<{ name: string; goes_by: string | null; photo_url: string | null }>("SELECT name, goes_by, photo_url FROM season_cast WHERE season_id = $1", [seasonId]),
  ]);
  const face = new Map(cast.rows.map((c) => [c.name, { name: calledOf({ name: c.name, goesBy: c.goes_by ?? undefined }), photo: publicMediaSrc(c.photo_url) }]));
  const as = (x: string) => face.get(x) ?? { name: x };
  const watched = watchedBy(told), out: NightCalls = { mine: [], right: {} };
  for (const v of new Map(reads.flatMap((r) => r.calls).map((c) => [c.id, c])).values()) {
    const d = v.decision && !v.decision.covered ? v.decision : null, known = !!d && !d.notShown && d.source !== null, right = (x: string) => known && d.answers.includes(x);
    for (const c of v.called ?? []) if (!c.you && watched.has(c.who) && right(c.answer)) out.right[c.who] = (out.right[c.who] ?? 0) + 1;
    if (v.yours === null || v.letGo) continue;
    const off = !!d?.notShown;
    out.mine.push({ ask: v.question, was: known ? d.answers.map(as) : null, ...(off ? { off: true } : {}), said: { ...as(v.yours), state: known ? (right(v.yours) ? "right" : "wrong") : "open", paid: "" }, from: "Watch along" });
  }
  return out.mine.length ? out : null;
}
