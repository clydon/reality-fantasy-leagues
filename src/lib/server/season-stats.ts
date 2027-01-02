import { castOrder } from "@/lib/game/cast-order.js";
import StateLogic from "@/lib/game/state-logic.js";
import { holdsAt, holdsLine, holdingFact, ledger, type Holding, type HoldingFact } from "@/lib/game/holdings";
import { holdingLabel, holdingType } from "@/lib/game/dated-fact-words";
import { castStats, seasonFacts, secretHolding, type CastStats, type StatsBook } from "@/lib/game/cast-stats";
import { groupsAt } from "@/lib/game/formats/rulebook-compile.js";
import { groupsOverIn, groupsOverOf, onOneGroup } from "@/lib/game/one-group";
import type { DecisionFact } from "@/lib/game/decision-apply";
import { isBuiltInFormat } from "@/lib/game/formats/index.js";
import { rulebookFor } from "@/lib/game/formats/blocks/index.js";
import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import type { RulebookBlocks, RulebookPhase } from "@/lib/game/formats/rulebook-schema.js";
import { fromHere } from "@/lib/game/stage-line";
import type { LeagueSettings, LeagueState } from "@/lib/game/types";
import { inForceEdits, rulebookForLeague, seasonRulebook } from "@db/rulebooks.js";
import { resolveFormat } from "@db/show-formats.js";
import { toldAt } from "@/lib/game/formats/told.js";
import { goneIds, heldData, isStory } from "@/lib/game/formats/story-moments.js";
import { asKnown } from "./known-rules";
import type { SessionUser } from "./auth-helpers";
import { unsettledFacts } from "./community-results";
import { fillPeople, pool } from "./db";
import { stampVoteRecords } from "./vote-records";
import { EVERYTHING, seenThrough } from "./guard";
import { readStates } from "./league-states";
import { games } from "./show-space";
import { bioOf, propertyViews, propsOf, seasonCastProperties, type CastPropertyView } from "./cast-props";
import { nomineeFaces, nomineePosters } from "./award-facts";
import { showTable } from "@/lib/stats/show";
import { pluralWord } from "@/lib/game/show-words";
import { phasesFrom, seasonRules, type SeasonBook } from "./phase-starts";
import { frozenForChecks, once } from "./request-once";
import type { StatsTable } from "@/lib/stats/table";
import { shared } from "./ask";
import { copyState } from "@/lib/game/copy-state.js";

// A season's cast stats (docs/PLAN-new-design.md step 3; GET /api/seasons/[id]/stats?from=&to=&couch=), for anyone,
// in a game or not: the Cast tab, Tonight's Stats card, the stats page and By the numbers all read it, and the
// Episodes tab of a show you don't play reads the same facts (season-episodes.ts).
//
// Counted from the season's accepted results (season_decisions; never pending ones, which nobody reviewed) up to
// where you are (guard.ts seenThrough), the way a league holds them (cast-stats.ts seasonFacts). Points are the
// couch's game's here, as How it works tells them (a game you play first, a Weekly Lineup first): its points,
// ownership and rulebook; else the season's rulebook's suggested points. A season with no accepted results yet
// (one whose commissioners enter them) counts from that game's own results instead, as you've seen them.
//
// Not polled: read when the Cast tab, the Stats card or a stats page opens, and when the episode slider lets go. A
// season's results are kept per server while they're unchanged (a count and fingerprint each time, computed in the
// database), since every range and everyone on a couch reads them again; the game's state comes from league-states.ts.

export interface SeasonStats extends CastStats {
  /** What the show sorts its people by (its rulebook's cast.properties, docs/PLAN-cast-properties.md): each person's values are
   *  on them (CastStat.props), the line under a name is the main one's, and the wall groups by the first with values. */
  properties: CastPropertyView[];
  /** Where you are on the season; null when you see everything. */
  seenThrough: number | null;
  /** Whose points "Points" are: a game's (its name), else the rulebook's suggestion. */
  pointsFrom: string | null;
  /** Results the shared check isn't sure of yet (step 6b): by episode, then person, "reported" (1 source) or "disputed". */
  unsure: Record<number, Record<string, "reported" | "disputed">>;
  /** The cast as the stats table (docs/PLAN-player-stats.md: the Cast tab's Stats, a pick's Stats side): the show's own chips, at
   *  your mark. Never a game's points (they're in `cast` for a game's own screens). */
  table: StatsTable;
  /** The season's turning points, as the stats table's span presets (docs/design-round/stats-table.md, chosen 2026-12-01): a phase's
   *  first episode ("Merged", the rulebook's name for it) and the episode a group change took effect ("Tribes changed"), up to your
   *  mark, latest first. A season without them has none. */
  turns: Turn[];
  /** Where the season is at your mark, on one whose rulebook has it in more than one stage: the last to begin, its first episode, and what
   *  everyone's in ("pair"; null: each on their own). */
  stage: SeasonStage | null;
  /** A story: its people are told in words (every-stat.ts `story`), never counted. */
  story?: true;
}

/** An episode the season turned at: a stage of it began (`stage`, with a line on what's different from it on: stage-line.ts), or the groups changed. */
export interface Turn {
  label: string;
  from: number;
  stage?: true;
  about?: string;
}
export interface SeasonStage {
  name: string;
  from: number;
  /** What the season began as: its name says nothing yet ("Regular season"), so no page says it. */
  first?: true;
  groups: { type: string; singular: string } | null;
}

/** What a facts state takes from a game's settings: what scores, and how. */
const SCORING = ["showFormat", "showFormatData", "rulebook", "leagueRulesetData", "adoptedRuleChanges", "ownershipMode"] as (keyof LeagueSettings)[];

const kept = new Map<string, { version: string; rows: DecisionFact[] }>();

/** A season's accepted results, only what applying one reads; again from memory while nothing about them has changed. */
export async function acceptedResults(seasonId: string): Promise<DecisionFact[]> {
  const { rows: v } = await pool.query(
    `SELECT count(*)::int AS n,
            md5(string_agg(concat_ws('|', episode_number, kind, castaway_name, method, event_type, jury_votes, units, applied::text, decided_at), ',' ORDER BY id)) AS print
       FROM season_decisions WHERE season_id = $1 AND status = 'accepted'`,
    [seasonId]
  );
  const version = `${v[0]?.n}:${v[0]?.print}`;
  const had = kept.get(seasonId);
  if (had?.version === version) return had.rows;
  const { rows } = await pool.query<DecisionFact>(
    `SELECT episode_number, post_merge, kind, castaway_name, method, event_type, jury_votes, units, applied
       FROM season_decisions WHERE season_id = $1 AND status = 'accepted'
      ORDER BY episode_number, (kind = 'elimination') DESC, created_at`,
    [seasonId]
  );
  if (kept.size > 50) kept.clear();
  kept.set(seasonId, { version, rows: frozenForChecks(rows) });
  return rows;
}

export interface SeasonFactsFor {
  /** The season's results as a league holds them, up to where you are (or the couch's game, as you've seen it). */
  facts: LeagueState;
  /** The phase that ended the season's groups by your mark (the merge) and its first episode (one-group.ts); null while they stand. */
  over: ReturnType<typeof groupsOverIn>;
  /** Where you are (EVERYTHING when you see it all), as a number to count up to. */
  seen: number;
  mark: number;
  book: StatsBook;
  colours: Record<string, string>;
  pointsFrom: string | null;
  /** What each person does (season_cast.role), by lower-cased name: a crew's role, a sport's position. Never a secret role. */
  positions: Record<string, string>;
  /** Each person's cast properties and bio (season_cast.props, .bio), by lower-cased name: the season's own facts, as billed. */
  about: Record<string, { props: Record<string, string>; bio: import("@/lib/game/formats/cast-prompt").CastBio | null }>;
  /** Holdings (chunk 6b): the ledger of who held what, from accepted holding facts up to your mark. */
  holdings: Holding[];
  holdingFacts: HoldingFact[];
  /** The accepted results themselves up to your mark: one the format scoring the facts has no event for (a moment the season's rulebook got
   *  after your game's copy of it) isn't in `facts`. */
  decided: DecisionFact[];
  /** The latest episode with accepted results, whether you've seen it or not (only compared with your mark, never shown). */
  latest: number;
  /** On a story, the results its people aren't counted by any more (formats/story-moments.js): none of them is in `facts` or `decided`. Empty on any other show. */
  gone: Set<string>;
}

/** A story's results with none it isn't counted by. A night that had only those is one nobody left on, so it reads as in, never as still to come. */
function holding(decisions: DecisionFact[], gone: Set<string>): DecisionFact[] {
  if (!gone.size) return decisions;
  const kept = decisions.filter((d) => !(d.kind === "event" && gone.has(d.applied?.eventType || d.event_type || "")));
  const said = new Set(kept.map((d) => d.episode_number));
  const quiet = [...new Set(decisions.map((d) => d.episode_number))].filter((n) => !said.has(n));
  return [...kept, ...quiet.map((n) => ({ ...decisions.find((d) => d.episode_number === n)!, kind: "noexit" as const, castaway_name: "", method: "", event_type: "", jury_votes: null, units: null, applied: null }))];
}
/** The same of a game's own results, for a season with none of its own. */
const holdingIn = (state: LeagueState, gone: Set<string>): LeagueState =>
  gone.size ? { ...state, episodes: state.episodes.map((e) => ((e.scoringEvents ?? []).some((x) => gone.has(x.type)) ? { ...e, noExit: e.noExit || !(e.events ?? []).length, scoringEvents: e.scoringEvents.filter((x) => !gone.has(x.type)) } : e)) } : state;

/** A rulebook's blocks as they are at where you are: its in-force edits applied (a moment an edit added gets its stat
 *  column, docs/PLAN-maker-scoring.md step 1), as Backstage's scoring reads them. */
async function bookOf(row: { id: string; blocks: unknown; aliases: unknown }, mark: number): Promise<StatsBook> {
  const blocks = blocksAt(row.blocks as RulebookBlocks, await inForceEdits(pool, row.id), Number.isFinite(mark) ? mark : Infinity) as RulebookBlocks;
  return { blocks, aliases: row.aliases as StatsBook["aliases"] };
}

/** The season's rules as blocks, with when each of its phases began, read once a request: the facts, the turning points and Every stat ask. `row`: its
 *  rulebook, already read. */
export async function blocksOf(seasonId: string, mark: number, row: Awaited<ReturnType<typeof seasonRulebook>> = null): Promise<SeasonBook> {
  const whole = await once<SeasonBook>(`blocks:${seasonId}`, async () => (row?.blocks ? { id: row.id, blocks: row.blocks as RulebookBlocks, compiled: row.compiled ?? null, phaseStarts: row.phaseStarts ?? {} } : seasonRules(seasonId)));
  return whole.id ? asKnown({ ...whole, id: whole.id }, mark) : whole;
}

/** The facts a viewer's stats are counted from, and how to name and score them. With nobody and a mark (season-number.ts), as anyone there may
 *  know the season: its own results by its own rules, nothing of a game's. */
export async function seasonFactsFor(user: SessionUser, seasonId: string, couchId: string | null): Promise<SeasonFactsFor>;
export async function seasonFactsFor(user: null, seasonId: string, couchId: null, at: number): Promise<SeasonFactsFor>;
export async function seasonFactsFor(user: SessionUser | null, seasonId: string, couchId: string | null, at = 0): Promise<SeasonFactsFor> {
  const [seen, [here, states]] = !user ? [at, [[], new Map<string, LeagueState>()] as [Awaited<ReturnType<typeof games>>, Map<string, LeagueState>]] : await Promise.all([
    seenThrough(user.id, seasonId),
    games(user.id, couchId ? { couchIds: [couchId], seasonId } : { mine: true, seasonId }).then(async (l) => [l, await readStates(l.map((g) => g.leagueId))] as const),
  ]);
  const mark = seen === EVERYTHING ? Number.POSITIVE_INFINITY : seen;
  // Step R1: a game that scores by moments first (its spec's score.by), never a type compared by name.
  const byMoments = new Set(here.filter((g) => { const s = states.get(g.leagueId); return !!s && StateLogic.piecesOf(s).scores === "moments"; }).map((g) => g.leagueId));
  const moments = (g: (typeof here)[number]) => byMoments.has(g.leagueId);
  const rank = (g: (typeof here)[number]) => (g.yourRole ? 0 : 2) + (moments(g) ? 0 : 1);
  const game = [...here].sort((a, b) => rank(a) - rank(b))[0] ?? null;
  const read = game ? states.get(game.leagueId) : undefined;
  const state = read && copyState(read);

  // A game stored without its people (a Pick'em: db.ts fillPeople) is given its season's, for the stats' people.
  const [{ rows: seasonRows }, { rows: cast }, all, , seat, gameRow] = await Promise.all([
    pool.query(
      `SELECT s.format, ss.tribes_from_episode AS "tribesFrom", ss.cast_approved_at IS NOT NULL AS approved
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
      [seasonId]
    ),
    pool.query(`SELECT id, name, tribe_name AS "tribeName", photo_url AS "photoUrl", goes_by AS "goesBy", role, props, bio, shown_from AS "shownFrom" FROM season_cast c WHERE season_id = $1 ORDER BY ${castOrder()}`, [seasonId]),
    Number.isFinite(mark) && mark < 1 ? Promise.resolve([] as DecisionFact[]) : acceptedResults(seasonId),
    state ? fillPeople(pool, state) : null,
    // Your seat in that game, and the rulebook it plays by.
    game && state && user ? pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [game.leagueId, user.id]).then((r) => (r.rows[0]?.player_id as string | undefined) ?? null) : null,
    game && state ? rulebookForLeague(shared, { leagueId: game.leagueId, settings: state.settings, season: seasonId }) : null,
  ]);
  const past = all.filter((d) => d.episode_number <= mark);
  const season = seasonRows[0] ?? { format: null, tribesFrom: null, approved: false };

  // What scores, and the rulebook that names it: the game's, else the season's own (as How it works reads them).
  let settings: Partial<LeagueSettings>;
  let book: StatsBook;
  let view: LeagueState | null = null;
  // The season's own rulebook, where naming the moments read it already: its phases come from the same row.
  let seasonRow: Awaited<ReturnType<typeof seasonRulebook>> = null;
  if (game && state) {
    view = StateLogic.GhostLogic.viewFor(state, seat, Number.isFinite(mark) ? mark : null);
    settings = Object.fromEntries(SCORING.filter((k) => view!.settings[k] != null).map((k) => [k, view!.settings[k]]));
    // A game that scores by moments: its own points, read as it reads them (game spec: a Weekly Lineup's points).
    if (moments(game)) Object.assign(settings, { leagueTypeId: "active-roster", eventPoints: view.settings.eventPoints });
    const row = gameRow;
    const format = StateLogic.formatOf(view);
    book = row?.blocks ? await bookOf(row, mark) : rulebookFor(format.id, format.data);
    if (row?.blocks && row.ownerKind === "season" && row.seasonId === seasonId) seasonRow = row;
  } else {
    const row = await seasonRulebook(shared, seasonId);
    if (row?.blocks) seasonRow = row;
    const format = await resolveFormat(pool, season.format ?? null);
    settings = row?.compiled
      ? { rulebook: { data: toldAt(row.compiled, mark), reader: row.reader } as LeagueSettings["rulebook"] }
      : ({ showFormat: format.id, showFormatData: isBuiltInFormat(format.id) ? null : format.data } as Partial<LeagueSettings>);
    book = row?.blocks ? await bookOf(row, mark) : rulebookFor(format.id, format.data);
  }
  // What a story keeps of its people, in a game made before it kept only that too: the game's own pages have its rules whole, the show's never do (formats/story-moments.js).
  const gone = goneIds(book.blocks, book.aliases);
  if (gone.size) {
    const blocks = { ...book.blocks, everything: undefined };
    book = { ...book, blocks };
    if (settings.rulebook) settings.rulebook = { ...settings.rulebook, data: heldData(settings.rulebook.data, blocks, book.aliases) };
    if (view) view = holdingIn(view, gone);
  }
  const decisions = holding(past, gone);

  // The season's results, or (none accepted yet) the game's own as you've seen them. Once the phase that ends the groups has begun (the
  // merge), everyone still in is on one, recorded or not (one-group.ts), so a watcher's cast reads as a player's does.
  const phases = await blocksOf(seasonId, mark, seasonRow).catch(() => null);
  const over = phases ? groupsOverOf(phases.blocks, phases.phaseStarts) : [];
  // A group in the couch's games' own colour, so every read draws it alike.
  const colours = Object.fromEntries((view?.tribes ?? []).map((t) => [t.name.toLowerCase(), t.color]));
  const own = onOneGroup(
    season.approved && cast.length && (decisions.length || !view)
      ? seasonFacts({ settings, cast, withTribes: season.tribesFrom == null || mark >= season.tribesFrom, decisions, seen: mark })
      : (view ?? seasonFacts({ settings, cast: season.approved ? cast : [], withTribes: false, decisions: [], seen: 0 })),
    over
  );
  const facts = { ...own, tribes: own.tribes.map((t) => ({ ...t, color: colours[t.name.toLowerCase()] ?? t.color })) };
  return {
    facts,
    over: groupsOverIn(facts, over),
    seen,
    mark,
    book,
    colours,
    pointsFrom: game && moments(game) ? game.name : null,
    positions: Object.fromEntries(cast.filter((c) => c.role).map((c) => [String(c.name).toLowerCase(), c.role as string])),
    about: Object.fromEntries(cast.map((c) => [String(c.name).toLowerCase(), { props: propsOf(c.props), bio: bioOf(c.bio) }])),
    decided: decisions,
    holdingFacts: decisions.filter((d) => d.kind === "holding").map((d) => holdingFact(d as never)),
    holdings: ledger(decisions.filter((d) => d.kind === "holding").map((d) => holdingFact(d as never))),
    latest: all.reduce((n, d) => Math.max(n, d.episode_number), 0),
    gone,
  };
}

/** `asOf`: nobody's in particular, as somebody who'd seen that many episodes would have it, whoever's asking (a lobby's picks: lobby-form.ts). */
export async function seasonStats(user: SessionUser | null, seasonId: string, couchId: string | null, range: { from?: string | null; to?: string | null }, asOf = 0): Promise<SeasonStats> {
  const [f, properties, { rows: [which] }] = await Promise.all([
    user ? seasonFactsFor(user, seasonId, couchId) : seasonFactsFor(null, seasonId, null, asOf),
    seasonCastProperties(seasonId),
    pool.query(`SELECT s.slug, s.kind, ss.season_number AS n FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`, [seasonId]),
  ]);
  // Who voted for whom, from the season's research, on the episodes you've seen (the facts stop at your mark): the stats' `votes`.
  const [unsure] = await Promise.all([unsettledFacts(seasonId, f.mark), which ? stampVoteRecords(pool, f.facts, { always: true, show: which.slug, season: Number(which.n) }) : null]);
  const stats = castStats(f.facts, { seen: f.mark, book: f.book, from: range.from, to: range.to, colours: f.colours });
  const views = propertyViews(properties);
  // What they held that tells a secret role waits until they've left, and so has whoever it names.
  const tells = secretHolding(StateLogic.formatOf(f.facts), f.book);
  const gone = new Set(stats.cast.filter((c) => c.out !== null).map((c) => c.name.toLowerCase()));
  const told = (h: { twist: string; how?: string; name: string }, ...who: string[]) => !tells(holdingType(h.twist, h.how ?? "", h.name)) || who.every((x) => !x || gone.has(x.toLowerCase()));
  const cast = stats.cast.map((c) => {
      const about = f.about[c.name.toLowerCase()];
      // A property's changes up to where you are (chunk 6: accepted 'prop' results, applied to the facts at your mark), over the
      // season's starting values: the latest shown, each change for the story.
      const k = f.facts.castaways.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
      const now: Record<string, string> = { ...(about?.props ?? {}) };
      const changes: [number, string, string, string | null][] = [];
      for (const ch of k ? StateLogic.PropChangeLogic.changes(f.facts, k.id) : []) {
        changes.push([ch.episode, ch.key, ch.value, now[ch.key] ?? null]);
        now[ch.key] = ch.value;
      }
      // Holdings (chunk 6b): what they hold at your mark, and each change for their story.
      const at = Number.isFinite(f.mark) ? f.mark : Number.MAX_SAFE_INTEGER;
      const holds = holdsAt(f.holdings, c.name, at).filter((h) => told(h, c.name, h.from.other)).map(holdsLine);
      const held: [number, string][] = f.holdingFacts.filter((h) => h.holder.toLowerCase() === c.name.toLowerCase() && told(h, c.name, h.other)).map((h) => [h.episode, holdingLabel(holdingType(h.twist, h.how, h.name), h.other)]);
      return {
        ...c,
        position: f.positions[c.name.toLowerCase()] ?? null,
        props: now,
        bio: about?.bio ?? null,
        ...(changes.length ? { changes } : {}),
        ...(holds.length ? { holds } : {}),
        ...(held.length ? { held } : {}),
      };
    });
  const seenThrough = Number.isFinite(f.seen) ? f.seen : null;
  return {
    ...stats,
    properties: views,
    cast,
    // (An award show has nobody in it: who's up for something is who its games are drawn with.)
    ...(which?.kind === "awards" ? { nominees: await nomineeFaces(seasonId), posters: await nomineePosters(seasonId) } : {}),
    seenThrough,
    pointsFrom: f.pointsFrom,
    unsure: Object.fromEntries([...unsure].map(([n, people]) => [n, Object.fromEntries(people)])),
    // "as far as you've watched" only when there's more you haven't (results past your mark).
    table: showTable({ ...stats, cast, seenThrough: seenThrough !== null && f.latest > seenThrough ? seenThrough : null, properties: views }, f.book.blocks, { aliases: f.book.aliases?.events ?? null }),
    turns: await seasonTurns(seasonId, f),
    stage: await stageAt(seasonId, f.mark).catch(() => null),
    ...(isStory(f.book.blocks) ? { story: true as const } : {}),
  };
}

/** The stage a season is in at a mark (SeasonStats.stage): the last to begin of those worth a line (stage-line.ts), or the one it began in; null on one
 *  played the same way all through (but for one of pairs), and before its first episode's seen. */
async function stageAt(seasonId: string, mark: number): Promise<SeasonStage | null> {
  const book = await blocksOf(seasonId, mark);
  const at = Number.isFinite(mark) ? mark : 100_000;
  const phases = phasesFrom(book, null).filter((p) => p.first || fromHere(book.blocks.season?.phases?.find((x) => x.id === p.id)));
  const groups = groupsAt(book.blocks, book.phaseStarts, at);
  // (Pairs all season is worth knowing on one with no stages: with two people who've each lost theirs, their pages can't tell it from the faces.)
  const on = phases.length > 1 || groups?.type === "couples" ? phases.filter((p) => p.from !== null && p.from <= at).sort((a, b) => b.from! - a.from!)[0] : null;
  if (!on) return null;
  return { name: on.name, from: on.from!, ...(on.first ? { first: true as const } : {}), groups: groups ? { type: groups.type, singular: groups.singular } : null };
}

/** The season's turning points for a viewer's facts (every-stat.ts asks too); none where its schedule can't be read. */
export const seasonTurns = (seasonId: string, f: SeasonFactsFor) => turningPoints(seasonId, f.facts, f.mark, f.over).catch(() => []);

/**
 * The season's turning points up to your mark (SeasonStats.turns): each phase that has begun (its first episode, confirmed on the desk
 * or fixed by the rulebook; never the season's first phase), named as the rulebook names it, and each episode whose group changes took
 * effect (state.episodes[].groups: GroupLogic's moves), named by the show's word for a group. One a start episode (a phase wins: a merge
 * moves everyone at once), latest first. `over`: the phase that ended the groups, whose start the results themselves can say
 * before the desk has confirmed it (one-group.ts).
 */
async function turningPoints(seasonId: string, facts: LeagueState, mark: number, over: SeasonFactsFor["over"]): Promise<Turn[]> {
  const at = Number.isFinite(mark) ? mark : Infinity;
  const out = new Map<number, Omit<Turn, "from">>();
  const book = await blocksOf(seasonId, mark);
  const told = (is: (p: RulebookPhase) => boolean) => ((about) => (about ? { stage: true as const, about } : {}))(fromHere(book.blocks.season?.phases?.find(is)));
  if (over && over.from > 1) out.set(over.from, { label: over.phase, ...told((p) => p.name === over.phase) });
  for (const p of phasesFrom(book, null)) if (!p.first && p.from !== null && p.from > 1 && p.from <= at) out.set(p.from, { label: p.name, ...told((x) => x.id === p.id) });
  for (const e of facts.episodes) {
    if (e.number < 2 || e.number > at || !(e.groups ?? []).length || out.has(e.number)) continue;
    // By the word for what they were in by then ("Pairs changed").
    const word = pluralWord(groupsAt(book.blocks, book.phaseStarts, e.number)?.singular ?? "group");
    out.set(e.number, { label: `${word.charAt(0).toUpperCase()}${word.slice(1)} changed` });
  }
  return [...out].sort((a, b) => b[0] - a[0]).map(([from, x]) => ({ ...x, from }));
}
