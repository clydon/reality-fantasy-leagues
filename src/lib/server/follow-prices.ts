import * as Formats from "@/lib/game/formats/index.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments";
import { diffBlocks } from "@/lib/game/formats/rulebook-patch";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { SCALE, scaled, scaledEvents, scaledTable } from "@/lib/game/formats/scale";
import { besideUnit, payTimes } from "@/lib/game/game-spec/beside";
import type { GameSpec } from "@/lib/game/game-spec/index";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { researchItems } from "@db/episode-research.js";
import { answersFor, beforeOurs, gameInPoints, gamesOwn, givenBy, momentCounts, repriced } from "@db/prices.js";
import { ensureTemplate, getRulebook, leaguesUsing, saveChain, sourceFor, syncLeagueRulebook, type Rulebook } from "@db/rulebooks.js";
import { seasonFormat } from "@db/season-rule-changes.js";
import type { ChangeSpec } from "./change-log";
import { pool, tx, withLeagueLock } from "./db";
import { logDesk } from "./desk";
import { reachCopies } from "./ours";
import { savedKey } from "./saved-games";
import { syncSeasonLeagues } from "./season-decisions";

// The lists that were priced before a built moment stood where it does, priced again, and their games counted again (prices_to_follow: migration 0557, and 0558 for the two sides of
// a show with a secret role; the user, 2026-12-30: "apply it to leagues and games"). A list an earlier pass got to is priced from what it was before that, so both end the same. One list at a time: its prices (db/prices.js: never a number somebody chose) and what it says twice, then the votes by side its past
// episodes had, then its games. No notice goes out; the desk's History and each game's have their line. A list whose games can't all be brought in line is asked
// again at the next call, and going over one again changes nothing more.
//
// 0559: a show's points are SCALE times bigger (formats/scale.js). What's still in steps (points_scale 1) becomes points here, once, each with its mark in the same transaction: a list with
// everything its History could put back; a game with its own points and everything it pays beside its moments (game-spec/beside.js) and the side bets already made; then the games on no list, the
// formats, the games people saved and the ones made for a season. And past episodes say what a play of an advantage that cancels votes did (savedByPlay).
//
// `sets` (0560): what a person chose a show's moments are worth, for good. It goes on each of the show's lists here once the list is in points, marked so nothing that prices moments moves it
// again (momentNotes.fixed), and the list's games follow. A show is worked out that way by a migration that says its numbers, and by nothing here.

const TEXT = "What some things are worth changed with the show's rules";
const BIGGER = `Everything's worth ${SCALE === 2 ? "twice" : `${SCALE} times`} as much, for everybody, and what some things are worth changed with the show's rules`;

/** The moments a vote by side builds that are new with this: what a past episode's results don't say yet. */
const bySide = (blocks: RulebookBlocks) => momentsFor(blocks).filter((m) => m.from.twist && /^(WrongAt|TurnedAt|SpottedAt)/.test(m.id.slice(m.from.twist.length)));
/** A play that saved somebody, which stands in for one that cancelled votes (`instead`): as a past episode's results have it. */
const byPlay = (blocks: RulebookBlocks) => momentsFor(blocks).filter((m) => m.from.twist && m.instead);
const eventOf = (r: Pick<Rulebook, "aliases">, id: string) => (r.aliases?.events as Record<string, string> | undefined)?.[id] ?? id;

/** What the season's kept answers say, an episode at a time, by its rules as they are now. */
async function* keptItems(seasonId: string) {
  const { rows } = await pool.query<{ episode_number: number; payload: unknown; show_id: string; season_number: number }>(
    `SELECT er.episode_number, er.payload, er.show_id, er.season_number FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
      WHERE ss.id = $1 AND er.source = 'combined' ORDER BY er.episode_number`,
    [seasonId]
  );
  for (const r of rows) {
    const format = await seasonFormat(pool, seasonId, { episode: r.episode_number });
    yield { episode: r.episode_number, items: await researchItems(pool, seasonId, { showId: r.show_id, season: r.season_number, episodeNumber: r.episode_number, format }, r.payload) };
  }
}

/**
 * Which plays that cancelled votes saved somebody from going home, in the episodes this season has results for: told by the votes in the answers kept, as a new episode's are. The result that says
 * votes were cancelled says so instead, where it still stands on research; one taken out, or put in by hand, isn't touched, nor is a play the votes can't settle.
 */
async function savedByPlay(seasonId: string, r: Rulebook): Promise<number> {
  const saved = new Map(byPlay(r.blocks as RulebookBlocks).map((m) => [eventOf(r, m.id), eventOf(r, m.instead!)]));
  if (!saved.size) return 0;
  let put = 0;
  for await (const { episode, items } of keptItems(seasonId))
    for (const i of items.filter((x) => x.kind === "event" && saved.has(x.eventType ?? ""))) {
      const { rowCount } = await pool.query(
        `UPDATE season_decisions d SET event_type = $4, decided_at = clock_timestamp()
          WHERE d.season_id = $1 AND d.episode_number = $2 AND d.castaway_name = $3 AND d.kind = 'event' AND d.event_type = $5 AND d.status = 'accepted' AND d.from_research
            AND NOT EXISTS (SELECT 1 FROM season_decisions x WHERE x.season_id = $1 AND x.episode_number = $2 AND x.castaway_name = $3 AND x.kind = 'event' AND x.event_type = $4)`,
        [seasonId, episode, i.name, i.eventType, saved.get(i.eventType!)]
      );
      put += rowCount ?? 0;
    }
  return put;
}

/**
 * Who voted out one of their own side, or for somebody with the role who stayed, in the episodes this season has results for: read from the answers kept, as the votes the other
 * way were, and only for somebody whose own result that night says they were at that vote (with its majority, where that's known and their vote sent somebody home; the one it sent
 * home was at it too, and may have been right about somebody else). Each stands as that result does, on the answers it stands on. What's there already, or was taken out, isn't touched.
 */
async function votesBySide(seasonId: string, blocks: RulebookBlocks): Promise<number> {
  const ids = bySide(blocks).map((m) => m.id);
  if (!ids.length) return 0;
  let put = 0;
  for await (const { episode, items } of keptItems(seasonId)) {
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
        [seasonId, episode, i.name, i.eventType, vote.id, `${vote.id}VotedWithMajority`, /SpottedAt/.test(i.eventType!)]
      );
      put += rowCount ?? 0;
    }
  }
  return put;
}

/** What everything a game's list ever gave it is told by (db/prices.js givenBy). */
interface Given {
  blocks: RulebookBlocks;
  was: (RulebookBlocks["points"] | null)[];
}
type Aliases = Rulebook["aliases"] | null;

/** What a game keeps in steps, in points: `own`, its own table as it's to be, or null for none; what it pays beside its moments; the bets already made on it. */
function inPoints(s: LeagueState, own: Record<string, number> | null): void {
  const st = s.settings as LeagueState["settings"];
  const refuse = (problems: { at: string; problem: string }[]) => {
    if (problems.length) throw new Error(`it can't be put in points: ${problems.map((p) => `${p.at}: ${p.problem}`).join(" · ")}`);
  };
  if (Object.keys(st.eventPoints ?? {}).length) refuse(StateLogic.updateSettings(s, "eventPoints", own ?? {}));
  if (Array.isArray(st.showFormatData?.events)) st.showFormatData = { ...st.showFormatData!, events: scaledEvents(st.showFormatData!.events) };
  for (const m of Object.values(st.momentsFrom ?? {}) as { points?: number | null }[]) if (typeof m.points === "number") m.points = scaled(m.points);
  const game = StateLogic.gameOf(s) as GameSpec;
  if (besideUnit(game, false) === 1) return;
  // (Whatever it refers to it refers to already: only what it pays changes.)
  refuse(StateLogic.setGame(s, payTimes(game, SCALE), { ctx: {} }));
  for (const ep of s.episodes) for (const b of (ep.bets ?? []) as { points?: number }[]) if (typeof b.points === "number") b.points = scaled(b.points);
}

/** One game on the list as it is now: its rules, and the show's numbers where nobody chose its own. `then`: every number the app itself could have put in it, and `steps` the same from before
 *  points were (null: the list never was). `outright`: a table of its own goes, whoever chose it. */
async function bringGame(leagueId: string, r: Rulebook, then: Given, steps: Given | null, outright: boolean): Promise<void> {
  const blocks = r.blocks as RulebookBlocks;
  const { rows } = await pool.query("SELECT 1 FROM league_changes WHERE league_id = $1 AND kind = 'rules.points' AND undone_at IS NULL LIMIT 1", [leagueId]);
  const worth = (s: LeagueState) => (StateLogic.piecesOf(s).scores === "moments" ? JSON.stringify(Object.keys(StateLogic.defaultEventPoints(s)).sort().map((id) => [id, StateLogic.ActiveRosterLogic.pointsFor(s, id)])) : "");
  const formats = Object.values(Formats.FORMATS);
  let bigger = false;
  const line = (before: LeagueState, after: LeagueState): ChangeSpec | null => (worth(before) === worth(after) ? null : { userId: null, kind: "rules.fix", tier: 2, text: bigger ? BIGGER : TEXT });
  await withLeagueLock(
    leagueId,
    async (s, client) => {
      const { rows: at } = await client.query<{ points_scale: number }>("SELECT points_scale FROM leagues WHERE id = $1", [leagueId]);
      const old = at[0].points_scale === 1;
      const from = old && steps ? steps : then;
      const own = s.settings.eventPoints ?? {};
      const opts = { steps: old && !!steps };
      const chosen = rows.length > 0 || !!s.settings.pointsSet || gamesOwn(own, from.blocks, from.was, formats, opts);
      await syncLeagueRulebook(client, leagueId, s.settings as never);
      // The new moments are part of what a vote always was: they count wherever the results have them, not from the next episode.
      if (s.settings.momentsFrom) for (const m of [...bySide(blocks), ...byPlay(blocks)]) delete s.settings.momentsFrom[eventOf(r, m.id)];
      const keeps = chosen && !(old && outright && besideUnit(StateLogic.gameOf(s) as GameSpec, false) > 1);
      if (old) {
        bigger = true;
        inPoints(s, keeps ? gameInPoints(own, from.blocks, givenBy(from.blocks, from.was, formats, opts), r.aliases as Aliases) : null);
        await client.query("UPDATE leagues SET points_scale = $2 WHERE id = $1", [leagueId, SCALE]);
      } else if (!keeps && Object.keys(own).length) StateLogic.updateSettings(s, "eventPoints", {});
    },
    line
  );
}

/** A list in points, its mark with it, and everything that could put an older one back: History's Undo of a change to it, and a change to it from an episode on. */
async function listInPoints(r: Rulebook, before: RulebookBlocks, blocks: RulebookBlocks, text: string): Promise<Rulebook> {
  return tx(async (db) => {
    const { rows } = await db.query<{ points_scale: number }>("SELECT points_scale FROM rulebooks WHERE id = $1 FOR UPDATE", [r.id]);
    if (rows[0]?.points_scale !== 1) throw new Error("it was put in points meanwhile");
    // Its changes from an episode on first: what it's compiled from is both.
    const { rows: edits } = await db.query<{ id: string; ops: { block?: string; value?: unknown }[] }>(`SELECT id, ops FROM rulebook_edits WHERE rulebook_id = $1 AND ops @> '[{"block": "points"}]'`, [r.id]);
    for (const e of edits)
      await db.query("UPDATE rulebook_edits SET ops = $2::jsonb WHERE id = $1", [e.id, JSON.stringify(e.ops.map((o) => (o.block === "points" && o.value ? { ...o, value: scaledTable(o.value as RulebookBlocks["points"]) } : o)))]);
    const { rows: undos } = await db.query<{ id: string; points: RulebookBlocks["points"] }>(
      `SELECT id, undo->'blocks'->'points' AS points FROM admin_changes WHERE entity = 'rulebook' AND entity_id = $1 AND undo->>'type' = 'rulebookBase' AND jsonb_typeof(undo->'blocks'->'points') = 'object'`,
      [String(r.id)]
    );
    for (const u of undos) await db.query("UPDATE admin_changes SET undo = jsonb_set(undo, '{blocks,points}', $2::jsonb) WHERE id = $1", [u.id, JSON.stringify(scaledTable(u.points))]);
    const saved = await saveChain(db, r.id, { blocks });
    if (!saved || "refused" in saved) throw new Error(`its new prices don't fit it: ${saved && "refused" in saved ? saved.refused[0]?.message : "it's gone"}`);
    await db.query("UPDATE rulebooks SET points_scale = $2 WHERE id = $1", [r.id, SCALE]);
    await logDesk(db, { entity: "rulebook", entityId: r.id, action: "fix", text, before: { version: r.version }, undo: { type: "rulebookBase", id: r.id, blocks: { ...before, ...(before.points ? { points: scaledTable(before.points) } : {}) } }, userId: null });
    return saved.rulebook;
  });
}

type Sets = NonNullable<RulebookBlocks["points"]>;
interface Asked {
  rulebook_id: string;
  drops: string[];
  was: RulebookBlocks["points"] | null;
  outright: boolean;
  /** What a person chose for good, in points: { <moment id>: points } (momentNotes.fixed). */
  sets: Sets | null;
}

/** A list with what a person chose for good on it: nothing that prices moments moves those from then on. */
function chosenOn(blocks: RulebookBlocks, sets: Sets): { blocks: RulebookBlocks; on: Sets; moved: number } {
  const moments = momentsFor(blocks, { includeOff: true }).filter((m) => sets[m.id] !== undefined);
  const on: Sets = Object.fromEntries(moments.map((m) => [m.id, sets[m.id]]));
  return {
    on,
    moved: moments.filter((m) => bothOf(m.defaultPoints) !== bothOf(on[m.id])).length,
    blocks: moments.length ? { ...blocks, points: { ...blocks.points, ...on }, momentNotes: notesOn(blocks.momentNotes, on) } : blocks,
  };
}
/** A moment's points for both kinds of league, to hold beside another's. */
const bothOf = (v: unknown) => (v && typeof v === "object" ? `${(v as { exclusive: number }).exclusive},${(v as { shared: number }).shared}` : `${v},${v}`);
const notesOn = (notes: RulebookBlocks["momentNotes"], on: Sets): RulebookBlocks["momentNotes"] => ({ ...notes, ...Object.fromEntries(Object.keys(on).map((id) => [id, { ...notes?.[id], fixed: true as const }])) });

/** What a person chose put on a list that's in points, and on what a change from an episode on makes of it, with its line in History; a couch's own copy has it where the couch chose nothing. Null: it has it all. */
async function choose(r: Rulebook, sets: Sets): Promise<Rulebook | null> {
  const before = r.blocks as RulebookBlocks;
  const { blocks, on, moved } = chosenOn(before, sets);
  const ops = diffBlocks(before, blocks);
  if (!ops.length) return null;
  const { rows: behind } = await pool.query("SELECT 1 FROM rulebooks WHERE parent_kind = 'rulebook' AND parent_id = $1 AND owner_kind = 'league' AND status <> 'archived' AND points_scale = 1 LIMIT 1", [String(r.id)]);
  if (behind.length) throw new Error("a couch's own copy of it isn't in points yet");
  const saved = await tx(async (db) => {
    const { rows: edits } = await db.query<{ id: string; ops: { op?: string; block?: string; value?: unknown }[] }>(`SELECT id, ops FROM rulebook_edits WHERE rulebook_id = $1 AND (ops @> '[{"block": "points"}]' OR ops @> '[{"block": "momentNotes"}]')`, [r.id]);
    for (const e of edits)
      await db.query("UPDATE rulebook_edits SET ops = $2::jsonb WHERE id = $1", [
        e.id,
        JSON.stringify(e.ops.map((o) => (o.block === "points" ? { ...o, value: { ...(o.value as Sets | null), ...on } } : o.block === "momentNotes" ? { ...o, value: notesOn(o.value as RulebookBlocks["momentNotes"], on) } : o))),
      ]);
    const s = await saveChain(db, r.id, { blocks });
    if (!s || "refused" in s) throw new Error(`what was chosen for it doesn't fit it: ${s && "refused" in s ? s.refused[0]?.message : "it's gone"}`);
    await logDesk(db, {
      entity: "rulebook", entityId: r.id, action: "fix", text: `What scores: the numbers worked out for this show${moved ? ` · ${moved} ${moved === 1 ? "moment" : "moments"} changed` : ""}`, before: { version: r.version },
      undo: { type: "rulebookBase", id: r.id, blocks: before }, userId: null,
    });
    return s.rulebook;
  });
  if (r.ownerKind === "season") await reachCopies(r.id, { kind: "fix", ops, before, after: blocks }, null);
  return saved;
}

async function followOne(p: Asked): Promise<string[]> {
  let r = await getRulebook(pool, p.rulebook_id);
  if (!r?.blocks) return [];
  const failed: string[] = [];
  const before = r.blocks as RulebookBlocks;
  const history = await beforeOurs(pool, { id: r.id, blocks: before });
  let then: Given = { blocks: before, was: [before.points ?? {}, scaledTable(p.was ?? {}), ...history.gave] };
  let steps: Given | null = null;
  // One already in points was priced as it was put in them, and stands: only its games are left.
  if (r.pointsScale === 1) {
    // Kept before anything's written: what the games were given is told from what they chose by it, however many tries this takes.
    if (!p.was) await pool.query("UPDATE prices_to_follow SET was = $2::jsonb WHERE rulebook_id = $1", [r.id, JSON.stringify(before.points ?? {})]);
    const drops = p.drops.filter((id) => momentsFor(before).some((m) => m.id === id));
    const first = history.blocks;
    const start: RulebookBlocks = drops.length ? { ...first, momentNotes: { ...first.momentNotes, ...Object.fromEntries(drops.map((id) => [id, { ...first.momentNotes?.[id], off: true }])) } } : first;
    const blocks = repriced(start, await answersFor(pool, r), await momentCounts(pool, r.seasonId), { steps: true }).blocks;
    const says = (v: unknown) => (typeof v === "object" ? Object.values(v as object).join() : `${v},${v}`);
    const worth = (b: RulebookBlocks, was: boolean) => new Map(momentsFor(b, { asWas: was }).map((m) => [m.id, says(was ? scaled(m.defaultPoints) : m.defaultPoints)]));
    const [had, now] = [worth(before, true), worth(blocks, false)];
    const moved = [...now].filter(([id, v]) => had.has(id) && had.get(id) !== v).length;
    const bits = [`everything's worth ${SCALE === 2 ? "twice" : `${SCALE} times`} as much`, moved ? `${moved} ${moved === 1 ? "moment" : "moments"} priced again` : "", drops.length ? `${drops.length} switched off, the same as another` : ""].filter(Boolean);
    r = await listInPoints(r, before, blocks, `What scores: ${bits.join(" · ")}`);
    // (A couch's own copy is a list of its own here, put in points itself: only what isn't a number reaches it from the season's.)
    const ops = r.ownerKind === "season" ? diffBlocks({ ...before, points: blocks.points }, blocks) : [];
    if (ops.length) await reachCopies(r.id, { kind: "fix", ops, before: { ...before, points: blocks.points }, after: blocks }, null);
    steps = { blocks: first, was: [p.was, before.points ?? {}, first.points ?? {}, ...history.gave] };
    then = { blocks, was: [blocks.points ?? {}, ...steps.was.map((t) => scaledTable(t ?? {}))] };
  }
  if (p.sets) {
    const chosen = await choose(r, p.sets);
    if (chosen) {
      r = chosen;
      then = { blocks: r.blocks as RulebookBlocks, was: [then.blocks.points ?? {}, ...then.was] };
    }
  }
  const votes = r.seasonId ? (await votesBySide(r.seasonId, r.blocks as RulebookBlocks)) + (await savedByPlay(r.seasonId, r)) : 0;
  const using = await leaguesUsing(pool, r.id);
  for (const l of r.ownerKind === "season" ? (using?.following ?? []) : (using?.ownCopies ?? [])) {
    try {
      await bringGame(l.id, r, then, steps, p.outright);
    } catch (e) {
      failed.push(`${l.id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (votes && r.seasonId) for (const g of await syncSeasonLeagues(r.seasonId, null, { quiet: true })) if (g.error) failed.push(`${g.leagueId}: ${g.error}`);
  return failed;
}

/** The games on no list of rules still in steps, and what else is kept in them: formats, the library's copies of them and of the built-ins, the games people saved, the ones made for a season. Each once. */
async function restInPoints(): Promise<string[]> {
  const failed: string[] = [];
  const { rows: games } = await pool.query<{ id: string }>(
    `SELECT l.id FROM leagues l
      WHERE l.points_scale = 1 AND NOT EXISTS (
        SELECT 1 FROM rulebooks r LEFT JOIN show_seasons ss ON ss.id = r.season_id LEFT JOIN shows s ON s.id = ss.show_id
         WHERE r.points_scale = 1 AND r.compiled_source = 'blocks'
           AND (r.id = l.rulebook_id OR (l.rulebook_id IS NULL AND r.owner_kind = 'season' AND r.status <> 'archived' AND s.slug = l.settings->>'showId' AND ss.season_number::text = l.settings->>'wikiSeason')))`
  );
  for (const { id } of games) {
    try {
      await tx(async (db) => {
        const { rows } = await db.query<{ state: LeagueState; points_scale: number }>("SELECT state, points_scale FROM leagues WHERE id = $1 FOR UPDATE", [id]);
        if (rows[0]?.points_scale !== 1) return;
        const s = rows[0].state;
        inPoints(s, scaledTable(s.settings.eventPoints ?? {}));
        await db.query("UPDATE leagues SET state = $2, points_scale = $3 WHERE id = $1", [id, JSON.stringify(s), SCALE]);
      });
    } catch (e) {
      failed.push(`${id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  const { rows: formats } = await pool.query<{ id: string; data: { events?: { id: string }[] } | null }>("SELECT id, data FROM show_formats WHERE points_scale = 1");
  for (const f of formats)
    await pool.query("UPDATE show_formats SET data = $2::jsonb, points_scale = $3 WHERE id = $1 AND points_scale = 1", [f.id, f.data ? JSON.stringify({ ...f.data, ...(f.data.events ? { events: scaledEvents(f.data.events) } : {}) }) : null, SCALE]);
  // A starting point that mirrors its format or a built-in says what that says now: there's one default, whoever reads it.
  const { rows: starts } = await pool.query<{ parent_id: string }>("SELECT parent_id FROM rulebooks WHERE points_scale = 1 AND owner_kind = 'library' AND compiled_source = 'legacy' AND parent_kind IN ('builtin', 'show_format') ORDER BY parent_id");
  for (const { parent_id } of starts) {
    try {
      await ensureTemplate(pool, await sourceFor(pool, parent_id));
    } catch (e) {
      failed.push(`the starting point ${parent_id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  const more = (spec: unknown) => (besideUnit(spec, false) > 1 ? payTimes(spec, SCALE) : spec);
  const { rows: ideas } = await pool.query<{ season_id: string; ideas: { spec?: unknown }[] | null }>("SELECT season_id, ideas FROM season_game_ideas WHERE points_scale = 1");
  for (const g of ideas) await pool.query("UPDATE season_game_ideas SET ideas = $2::jsonb, points_scale = $3 WHERE season_id = $1 AND points_scale = 1", [g.season_id, g.ideas ? JSON.stringify(g.ideas.map((i) => ({ ...i, spec: more(i.spec) }))) : null, SCALE]);
  const { rows: saves } = await pool.query<{ id: string; base: string; spec: Record<string, unknown> }>("SELECT id, base, spec FROM saved_games WHERE points_scale = 1");
  for (const g of saves) {
    const spec = more(g.spec) as Record<string, unknown>;
    const { key, hash } = savedKey(g.base, spec);
    // (The same game saved again since, in points: that one's it.)
    await pool.query(
      `WITH twice AS (DELETE FROM saved_games x USING saved_games me WHERE me.id = $1 AND x.id = me.id AND EXISTS (SELECT 1 FROM saved_games o WHERE o.user_id = me.user_id AND o.key_hash = $4 AND o.id <> me.id) RETURNING x.id)
       UPDATE saved_games SET spec = $2::jsonb, key = $3, key_hash = $4, points_scale = $5 WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM twice)`,
      [g.id, JSON.stringify(spec), key, hash, SCALE]
    );
  }
  return failed;
}

/** Every list asked for and not held, the ones with games first, for as long as `budgetMs` lasts: what's left is the next call's. One caller at a time. */
export async function followPrices(budgetMs = 60_000): Promise<{ done: number; failed: number }> {
  const out = { done: 0, failed: 0 };
  const t0 = Date.now();
  const { rows: any } = await pool.query(
    `SELECT 1 WHERE EXISTS (SELECT 1 FROM prices_to_follow WHERE NOT held) OR EXISTS (SELECT 1 FROM leagues WHERE points_scale = 1) OR EXISTS (SELECT 1 FROM show_formats WHERE points_scale = 1)
        OR EXISTS (SELECT 1 FROM rulebooks WHERE points_scale = 1 AND owner_kind = 'library' AND compiled_source = 'legacy' AND parent_kind IN ('builtin', 'show_format'))
        OR EXISTS (SELECT 1 FROM season_game_ideas WHERE points_scale = 1) OR EXISTS (SELECT 1 FROM saved_games WHERE points_scale = 1)`
  );
  if (!any.length) return out;
  const lock = await pool.connect();
  try {
    const { rows: got } = await lock.query<{ ok: boolean }>("SELECT pg_try_advisory_lock(hashtext('prices_to_follow')) AS ok");
    if (!got[0].ok) return out;
    try {
      const { rows } = await pool.query<Asked>(
        `SELECT p.rulebook_id, p.drops, p.was, p.outright, p.sets FROM prices_to_follow p JOIN rulebooks r ON r.id = p.rulebook_id LEFT JOIN show_seasons ss ON ss.id = r.season_id LEFT JOIN shows s ON s.id = ss.show_id
          WHERE NOT p.held
          ORDER BY r.owner_kind = 'library', (r.owner_kind = 'league' AND r.points_scale = 1) DESC, EXISTS (SELECT 1 FROM leagues l WHERE l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text) DESC, p.asked_at, p.rulebook_id`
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
      const rest = await restInPoints();
      if (rest.length) {
        out.failed += rest.length;
        console.error("[follow] games on no list:", rest.join(" · "));
      }
    } finally {
      await lock.query("SELECT pg_advisory_unlock(hashtext('prices_to_follow'))");
    }
  } finally {
    lock.release();
  }
  return out;
}
