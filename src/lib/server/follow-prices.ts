import * as Formats from "@/lib/game/formats/index.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments";
import { diffBlocks } from "@/lib/game/formats/rulebook-patch";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { researchItems } from "@db/episode-research.js";
import { answersFor, beforeOurs, gamesOwn, momentCounts, repriced } from "@db/prices.js";
import { getRulebook, leaguesUsing, saveChain, syncLeagueRulebook } from "@db/rulebooks.js";
import { seasonFormat } from "@db/season-rule-changes.js";
import type { ChangeSpec } from "./change-log";
import { pool, withLeagueLock } from "./db";
import { logDesk } from "./desk";
import { reachCopies } from "./ours";
import { syncSeasonLeagues } from "./season-decisions";

// The lists that were priced before a built moment stood where it does, priced again, and their games counted again (prices_to_follow: migration 0557, and 0558 for the two sides of
// a show with a secret role; the user, 2026-12-30: "apply it to leagues and games"). A list an earlier pass got to is priced from what it was before that, so both end the same. One list at a time: its prices (db/prices.js: never a number somebody chose) and what it says twice, then the votes by side its past
// episodes had, then its games. No notice goes out; the desk's History and each game's have their line. A list whose games can't all be brought in line is asked
// again at the next call, and going over one again changes nothing more.

const TEXT = "What some things are worth changed with the show's rules";

/** The moments a vote by side builds that are new with this: what a past episode's results don't say yet. */
const bySide = (blocks: RulebookBlocks) => momentsFor(blocks).filter((m) => m.from.twist && /^(WrongAt|TurnedAt|SpottedAt)/.test(m.id.slice(m.from.twist.length)));

/**
 * Who voted out one of their own side, or for somebody with the role who stayed, in the episodes this season has results for: read from the answers kept, as the votes the other
 * way were, and only for somebody whose own result that night says they were at that vote (with its majority, where that's known and their vote sent somebody home; the one it sent
 * home was at it too, and may have been right about somebody else). Each stands as that result does, on the answers it stands on. What's there already, or was taken out, isn't touched.
 */
async function votesBySide(seasonId: string, blocks: RulebookBlocks): Promise<number> {
  const ids = bySide(blocks).map((m) => m.id);
  if (!ids.length) return 0;
  const { rows } = await pool.query<{ episode_number: number; payload: unknown; show_id: string; season_number: number }>(
    `SELECT er.episode_number, er.payload, er.show_id, er.season_number FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
      WHERE ss.id = $1 AND er.source = 'combined' ORDER BY er.episode_number`,
    [seasonId]
  );
  let put = 0;
  for (const r of rows) {
    const format = await seasonFormat(pool, seasonId, { episode: r.episode_number });
    const items = await researchItems(pool, seasonId, { showId: r.show_id, season: r.season_number, episodeNumber: r.episode_number, format }, r.payload);
    for (const i of items.filter((x) => x.kind === "event" && ids.includes(x.eventType ?? ""))) {
      const vote = blocks.segments.find((s) => i.eventType!.endsWith(`At${s.id[0].toUpperCase()}${s.id.slice(1)}`));
      if (!vote) continue;
      const { rowCount } = await pool.query(
        `WITH at_it AS (
           SELECT d.* FROM season_decisions d
            WHERE d.season_id = $1 AND d.episode_number = $2 AND d.castaway_name = $3 AND d.status = 'accepted'
              AND ((d.kind = 'event' AND d.event_type LIKE $5 || '%') OR ($7 AND d.kind = 'elimination'))
              AND ($7 OR d.event_type = $6 OR NOT EXISTS (SELECT 1 FROM season_decisions x WHERE x.season_id = $1 AND x.episode_number = $2 AND x.event_type = $6 AND x.status = 'accepted'))
            ORDER BY (d.event_type = $6) DESC, d.kind = 'event' DESC, d.event_type LIMIT 1),
         made AS (
         INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, confidence, from_research, research_id, sources, status, fact_status, locked_at, decided_at)
         SELECT d.season_id, d.episode_number, d.post_merge, 'event', d.castaway_name, '', $4, d.confidence, true, d.research_id, d.sources, 'accepted', d.fact_status, d.locked_at, clock_timestamp()
           FROM at_it d
         ON CONFLICT (season_id, episode_number, kind, castaway_name, event_type) DO NOTHING
         RETURNING id),
         said AS (
         INSERT INTO fact_sources (decision_id, research_id, method, confidence)
         SELECT made.id, f.research_id, '', f.confidence FROM made, at_it JOIN fact_sources f ON f.decision_id = at_it.id)
         SELECT id FROM made`,
        [seasonId, r.episode_number, i.name, i.eventType, vote.id, `${vote.id}VotedWithMajority`, /SpottedAt/.test(i.eventType!)]
      );
      put += rowCount ?? 0;
    }
  }
  return put;
}

/** One game on the list as it is now: its rules, and the show's numbers where nobody chose its own. `known`: every number the app itself could have put in it. */
async function bringGame(leagueId: string, blocks: RulebookBlocks, was: (RulebookBlocks["points"] | null)[]): Promise<void> {
  const { rows } = await pool.query("SELECT 1 FROM league_changes WHERE league_id = $1 AND kind = 'rules.points' AND undone_at IS NULL LIMIT 1", [leagueId]);
  const worth = (s: LeagueState) => (StateLogic.piecesOf(s).scores === "moments" ? JSON.stringify(Object.keys(StateLogic.defaultEventPoints(s)).sort().map((id) => [id, StateLogic.ActiveRosterLogic.pointsFor(s, id)])) : "");
  const line = (before: LeagueState, after: LeagueState): ChangeSpec | null => (worth(before) === worth(after) ? null : { userId: null, kind: "rules.fix", tier: 2, text: TEXT });
  await withLeagueLock(
    leagueId,
    async (s, client) => {
      const own = s.settings.eventPoints ?? {};
      const chosen = rows.length > 0 || !!s.settings.pointsSet || gamesOwn(own, blocks, was, Object.values(Formats.FORMATS));
      await syncLeagueRulebook(client, leagueId, s.settings as never);
      // The new moments are part of what a vote always was: they count wherever the results have them, not from the next episode.
      if (s.settings.momentsFrom) for (const m of bySide(blocks)) delete s.settings.momentsFrom[m.id];
      if (!chosen && Object.keys(own).length) StateLogic.updateSettings(s, "eventPoints", {});
    },
    line
  );
}

async function followOne(p: { rulebook_id: string; drops: string[]; was: RulebookBlocks["points"] | null }): Promise<string[]> {
  const r = await getRulebook(pool, p.rulebook_id);
  if (!r?.blocks || !r.seasonId) return [];
  const failed: string[] = [];
  const before = r.blocks as RulebookBlocks;
  // Kept before anything's written: what the games were given is told from what they chose by it, however many tries this takes.
  if (!p.was) await pool.query("UPDATE prices_to_follow SET was = $2::jsonb WHERE rulebook_id = $1", [r.id, JSON.stringify(before.points ?? {})]);
  const drops = p.drops.filter((id) => momentsFor(before).some((m) => m.id === id));
  const first = await beforeOurs(pool, { id: r.id, blocks: before });
  const start: RulebookBlocks = drops.length ? { ...first.blocks, momentNotes: { ...first.blocks.momentNotes, ...Object.fromEntries(drops.map((id) => [id, { ...first.blocks.momentNotes?.[id], off: true }])) } } : first.blocks;
  const blocks = repriced(start, await answersFor(pool, r), await momentCounts(pool, r.seasonId)).blocks;
  const was = [p.was, before.points ?? {}, first.blocks.points ?? {}, ...first.gave];
  const worth = (b: RulebookBlocks) => new Map(momentsFor(b).map((m) => [m.id, typeof m.defaultPoints === "object" ? `${m.defaultPoints.exclusive},${m.defaultPoints.shared}` : `${m.defaultPoints},${m.defaultPoints}`]));
  const [then, now] = [worth(before), worth(blocks)];
  const moved = [...now].filter(([id, v]) => then.has(id) && then.get(id) !== v);
  const known = JSON.stringify(r.compiled ?? {});
  if (moved.length || diffBlocks(before, blocks).length || bySide(blocks).some((m) => !known.includes(`"${m.id}"`))) {
    const saved = await saveChain(pool, r.id, { blocks });
    if (!saved || "refused" in saved) throw new Error(`its new prices don't fit it: ${saved && "refused" in saved ? saved.refused[0]?.message : "it's gone"}`);
    const bits = [moved.length ? `${moved.length} ${moved.length === 1 ? "moment" : "moments"} priced again` : "", drops.length ? `${drops.length} switched off, the same as another` : ""].filter(Boolean);
    await logDesk(pool, { entity: "rulebook", entityId: r.id, action: "fix", text: `What scores: ${bits.join(" · ") || "a vote by which side they were on scores"}`, before: { version: r.version }, undo: { type: "rulebookBase", id: r.id, blocks: before }, userId: null });
    const ops = diffBlocks(before, blocks);
    if (ops.length) await reachCopies(r.id, { kind: "fix", ops, before, after: blocks }, null);
  }
  const votes = await votesBySide(r.seasonId, blocks);
  const using = await leaguesUsing(pool, r.id);
  for (const l of [...(using?.following ?? []), ...(using?.ownCopies ?? [])]) {
    try {
      await bringGame(l.id, blocks, was);
    } catch (e) {
      failed.push(`${l.id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (votes) for (const g of await syncSeasonLeagues(r.seasonId, null, { quiet: true })) if (g.error) failed.push(`${g.leagueId}: ${g.error}`);
  return failed;
}

/** Every list asked for and not held, the ones with games first, for as long as `budgetMs` lasts: what's left is the next call's. One caller at a time. */
export async function followPrices(budgetMs = 60_000): Promise<{ done: number; failed: number }> {
  const out = { done: 0, failed: 0 };
  const t0 = Date.now();
  const { rows: any } = await pool.query("SELECT 1 FROM prices_to_follow WHERE NOT held LIMIT 1");
  if (!any.length) return out;
  const lock = await pool.connect();
  try {
    const { rows: got } = await lock.query<{ ok: boolean }>("SELECT pg_try_advisory_lock(hashtext('prices_to_follow')) AS ok");
    if (!got[0].ok) return out;
    try {
      const { rows } = await pool.query<{ rulebook_id: string; drops: string[]; was: RulebookBlocks["points"] | null }>(
        `SELECT p.rulebook_id, p.drops, p.was FROM prices_to_follow p JOIN rulebooks r ON r.id = p.rulebook_id JOIN show_seasons ss ON ss.id = r.season_id JOIN shows s ON s.id = ss.show_id
          WHERE NOT p.held
          ORDER BY EXISTS (SELECT 1 FROM leagues l WHERE l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text) DESC, p.asked_at, p.rulebook_id`
      );
      for (const p of rows) {
        if (Date.now() - t0 > budgetMs) break;
        let failed: string[];
        try {
          failed = await followOne(p);
        } catch (e) {
          failed = [e instanceof Error ? e.message : String(e)];
        }
        if (failed.length) {
          out.failed++;
          console.error(`[follow] prices of ${p.rulebook_id}:`, failed.join(" · "));
        } else {
          await pool.query("DELETE FROM prices_to_follow WHERE rulebook_id = $1 AND NOT held", [p.rulebook_id]);
          out.done++;
        }
      }
    } finally {
      await lock.query("SELECT pg_advisory_unlock(hashtext('prices_to_follow'))");
    }
  } finally {
    lock.release();
  }
  return out;
}
