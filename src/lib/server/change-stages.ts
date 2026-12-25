import StateLogic from "@/lib/game/state-logic.js";
import type { Ballots, ChangePlan, ChangePlanEntry, ChangePlanInput, StageTrigger } from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import type { GameSpec, SpecStage } from "@/lib/game/game-spec/index.js";
import { at, groupsGone, sideTriggers, stageTriggers, withGone } from "@/lib/game/formats/format-timeline.js";
import type { Timeline } from "@/lib/game/formats/format-timeline.js";
import { epName, showWords } from "@/lib/game/show-words";
import type { GameLabel } from "@/lib/game/show-words";
import type { LeagueState } from "@/lib/game/types";
import { timelineForShow } from "@db/format-timeline.js";
import { recordChange } from "./change-log";
import { HttpError, pool, syncStages, tx, withLeagueLock } from "./db";
import { makeLeague } from "./new-game";
import { leaguePhases, openEpisode, scheduleOf, settleIn } from "./phase-starts";
import type { SeasonSchedule } from "./schedule";
import { sportsGameNames } from "./sports/game-names";
import { seatIn, seatsToMirror, takeStageAway } from "./stages";

// A stage a format change starts (docs/PLAN-start-a-game-gpt.md step A12 part 2; the tracker's p7: "automatically start a new draft
// stage whenever there is a major format change such as split into teams or split into individuals"). A game in stages whose later
// stage says `on` { change: the kinds that count, again } gets a copy of that stage, a league of its own like any stage (stages.ts),
// when research is sure the format changed that way: made here, mid-season, keyed `<stage id>@<the change's id>` and tied to the game,
// its draft opening at its start (the episode before has results by then) and counted then (stages.ts settleStageDraft); the stage
// before it (or the copy before) ends with the episode before. Where everything plays is StateLogic.StageLogic.changePlan, worked out
// from the season's format state over time (db/format-timeline.js, from stored research on every read) and the game's own record
// (state.changeStages: when each change was first seen, the maker's answers, what Recent changes has said, the copies taken away), so
// a corrected report works itself out: a copy whose change research no longer says is taken away (soft-deleted, so the overall no
// longer counts what it scored, as a result taken back is), and the stage before it plays on; one that comes back is restored, from
// the first episode still open. Research missing for a while (an episode's answer withdrawn or being asked again) takes nothing away:
// a copy whose change came from an episode with no report now stands as it was. A change research isn't sure of is held and said,
// never acted on. With the maker's OK (extras.changes.ok 'maker') a change waits for it until the lock of the episode it would start
// with, then the game's default (unanswered); the maker's 'skip' takes a started copy away. A14 part 1, the players' vote
// (extras.changes.ok 'vote'): the change waits the same way for the game's seats to vote (voteChange), decided once more than half of
// them say the same, else at that lock by the votes cast (a tie or none: the default); the maker's own answer still stands over it.
//
// Where it's noticed: the season sync (season-decisions.ts syncSeasonLeagues), after every result and every research answer goes
// in, so a change acts as soon as research that says it is stored and its episode's results are in (the full research lands about
// 9 hours after an episode, with the results: the copy starts at the next lock, its draft open in the week between), and a maker
// who hasn't answered by the lock has the default applied by the next sync (the episode's early results). And the maker's answer
// (the stage-changes route). Nothing else writes it.
//
// A12 part 3, a side stage (a stage's `side` { held }): a copy of it beside the game's own stages for each grouping research is sure
// has held that many episodes and goes on (format-timeline.js sideTriggers), keyed `<stage id>@<the spell's id>`, made the same way
// from the episode after (its draft open at once, from who's still in), its end set where research is sure the grouping changed (its
// points kept: the later of its last episode and the one whose research said so), taken away if a corrected report says it never
// lasted, played on (its end its own again) if one says it never changed. Research missing for a while moves none of it: a copy whose
// grouping's research has a gap now stands as it is. The game's own stages are never moved by one.

type Season = { id: string; number: number; slug: string };
type Reads = { tl: Timeline | null; schedule: SeasonSchedule | undefined; names: Record<number, GameLabel> | null };
/** What a season's settles share: its format state over time, its schedule and a team's games' names, read once (settleSeasonChanges). */
type SeasonReads = Map<string, Promise<Reads>>;

/** The kinds of change in words ("everyone went on to play on their own"), for Recent changes. The words are the user's (U1). */
const CHANGE_WORDS: Record<string, string> = {
  "teams-formed": "teams formed",
  "pairs-formed": "pairs formed",
  "split-into-individuals": "everyone went on to play on their own",
  merge: "the merge",
  swap: "a swap",
  newcomer: "someone new came in",
  "new-phase": "a new phase began",
};
/** A change in words; where the groups are gone with no change recorded (groupsGone), in the show's word for its groups; A12 part 3, a
 *  grouping that lasted (sideTriggers). */
const wordsOfChange = (t: StageTrigger, group: string) =>
  t.kind === "swap" && t.allNew
    ? "a swap that left no group as it was"
    : t.kind === "groups-gone"
      ? `nobody was in a ${group} any more`
      : t.kind === "lasted"
        ? `the ${group}s lasting`
        : (CHANGE_WORDS[t.kind] ?? t.kind);
/** A12 part 3: how a grouping a side stage rode ended, in words (the spell's `ended`). */
const endedWords = (ended: string | null | undefined, group: string) => (ended === "changed" || !ended ? `new ${group}s` : (CHANGE_WORDS[ended] ?? ended));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A12 part 3: a grouping that lasted, in words ("the teams held 2 episodes"). */
const heldWords = (group: string, held: number | undefined, episodeWord: string) => {
  const n = held ?? Spec.SIDE.held;
  return `the ${group}s held ${n} ${episodeWord.toLowerCase()}${n === 1 ? "" : "s"}`;
};
/** The game's word for its groups ("team", "tribe"), for wordsOfChange. */
const groupOf = (state: LeagueState) => (StateLogic.formatOf(state).terms?.tribe || "group").toLowerCase();

interface Stage {
  id: string;
  key: string;
  state: LeagueState;
  deleted: boolean;
}

interface Read {
  parentId: string;
  parent: LeagueState;
  name: string;
  couchId: string | null;
  rulebookId: string | null;
  createdBy: string | null;
  season: Season;
  episodeWord: string;
  /** An episode by name: "Episode 4", a team's game "Chiefs at Bills, Week 12" (epName). */
  epOf: (n: unknown) => string;
  stages: Stage[];
  input: ChangePlanInput;
}

/** What a settle did: the plan, and the copies made, restored, moved and taken away. */
export interface ChangeSettled {
  plan: ChangePlan;
  seasonId: string;
  made: string[];
  restored: string[];
  moved: string[];
  undone: string[];
}

/**
 * The changes each stage a change starts reads: the timeline's (stageTriggers, of its kinds; A12 part 2b, for a stage the one before's
 * 'next-stage' fallback starts, also where the groups are gone: groupsGone, one trigger per change), and, for a live copy whose change
 * came from an episode research has no report for now (withdrawn, or being asked again), its change as the copy has it, so missing
 * research takes nothing away (only a report that says something else does).
 */
function triggersFor(parent: LeagueState, tl: Timeline | null, live: Stage[]): ChangePlanInput["triggers"] {
  const out: ChangePlanInput["triggers"] = {};
  const falls = StateLogic.StageLogic.fallbackStarts(parent);
  const gone = tl && falls.size ? groupsGone(tl) : null;
  for (const s of StateLogic.StageLogic.onStages(parent)) {
    const t = tl ? stageTriggers(tl, Spec.stageOn(s)?.change) : { act: [], held: [] };
    out[s.id] = gone && falls.has(s.id) ? withGone(t, gone) : t;
  }
  // A12 part 3: a side stage's, each grouping that lasted its `held` episodes.
  const sides = StateLogic.StageLogic.sideStages(parent);
  for (const s of sides) out[s.id] = tl ? sideTriggers(tl, { held: Spec.stageSide(s)?.held }) : { act: [], held: [] };
  for (const c of live) {
    const stage = StateLogic.StageLogic.copyOf(c.key);
    const id = c.key.slice(c.key.indexOf("@") + 1);
    const side = sides.find((s) => s.id === stage);
    if (side) {
      // A side copy whose grouping research no longer says lasted, where an episode it was counted over (from the one that showed it to
      // the one before the copy's start) has no report now, stands as it is; one whose close came from an episode with no report now
      // keeps that close (only a report that says something else moves either).
      const m = /^s(\d+)$/.exec(id);
      const from = StateLogic.startEpisode(c.state);
      if (!m || from === null) continue;
      const known = (n: number) => !!(tl && at(tl, n)?.known);
      // Its end where its grouping changed: an episode of its own (a phase end, or the stage's own episode, is no close).
      const end = (StateLogic.gameOf(c.state) as GameSpec).span?.to;
      const closed = Number.isInteger(end) && end !== side.game.span?.to ? (end as number) : null;
      const close = closed !== null ? { at: closed, episode: closed, ended: null } : null;
      const t = out[side.id].act.find((x) => x.id === id);
      if (!t) {
        let gap = false;
        for (let n = Number(m[1]); n < from && !gap; n++) if (!known(n)) gap = true;
        if (!gap) continue;
        const stand: StageTrigger = { id, kind: "lasted", allNew: false, from, when: "end", episode: from - 1, what: "", held: Spec.stageSide(side)?.held, closes: close };
        out[side.id] = { act: [...out[side.id].act, stand], held: out[side.id].held.filter((x) => x.id !== id) };
      } else if (close && !t.closes && !known(close.episode)) {
        const kept: StageTrigger = { ...t, closes: close };
        delete kept.closing;
        out[side.id] = { act: out[side.id].act.map((x) => (x.id === id ? kept : x)), held: out[side.id].held };
      }
      continue;
    }
    const m = /^(\d+):([\w-]+?)(?::\d+)?$/.exec(id);
    if (!stage || !out[stage] || !m) continue;
    const n = Number(m[1]);
    if ((tl && at(tl, n)?.known) || out[stage].act.some((t) => t.id === id)) continue;
    const from = StateLogic.startEpisode(c.state) ?? n + 1;
    out[stage].act.push({ id, kind: m[2], allNew: false, from, when: null, episode: n, what: "" });
  }
  return out;
}

/** A game in stages whose stages a format change starts, read with everything its plan needs; null for any other game. */
async function readGame(parentId: string, now: Date, reads?: SeasonReads): Promise<Read | null> {
  const { rows } = await pool.query(
    `SELECT l.state, l.name, l.couch_id, l.rulebook_id, l.created_by, ss.id AS season_id, ss.season_number, s.slug, s.episode_term, s.kind
       FROM leagues l
       JOIN shows s ON s.slug = l.settings->>'showId'
       JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.id = $1 AND l.deleted_at IS NULL AND l.stage_of IS NULL`,
    [parentId]
  );
  const r = rows[0];
  if (!r) return null;
  const parent = r.state as LeagueState;
  if (!StateLogic.StageLogic.on(parent) || !StateLogic.StageLogic.changesOf(parent) || parent.settings.archivedAt) return null;
  const { rows: st } = await pool.query("SELECT id, stage_key, state, deleted_at FROM leagues WHERE stage_of = $1 ORDER BY id", [parentId]);
  const stages: Stage[] = st.map((x) => ({ id: x.id as string, key: x.stage_key as string, state: x.state as LeagueState, deleted: !!x.deleted_at }));
  const live = stages.filter((x) => !x.deleted);
  const read = async (): Promise<Reads> => ({
    tl: await timelineForShow(pool, parent.settings.showId, parent.settings.wikiSeason, parent.castaways.map((c) => c.name)),
    schedule: await scheduleOf(r.season_id, now),
    names: r.kind === "sport" ? ((await sportsGameNames([r.season_id])).get(r.season_id) ?? null) : null,
  });
  if (reads && !reads.has(r.season_id)) reads.set(r.season_id, read());
  const { tl, schedule, names } = await (reads ? (reads.get(r.season_id) as Promise<Reads>) : read());
  const starts: ChangePlanInput["starts"] = {};
  const copies: ChangePlanInput["copies"] = {};
  for (const s of live) {
    const from = StateLogic.startEpisode(s.state);
    if (StateLogic.StageLogic.copyOf(s.key)) copies[s.key] = { from };
    else starts[s.key] = from;
  }
  // A12 part 3: the game's own end once it's known (a side copy never plays past it).
  const input: ChangePlanInput = { triggers: triggersFor(parent, tl, live), starts, copies, open: openEpisode(parent, schedule, now), last: schedule?.episodeCount ?? null, end: StateLogic.endEpisode(parent) };
  // A14 part 1: the players' votes cast on each change (every one: a vote the lock decides is counted from them), for a game that votes.
  if (StateLogic.StageLogic.changesOf(parent)?.ok === "vote") {
    input.votes = {};
    for (const [key, ballots] of await ballotsFor(parentId)) {
      const n = StateLogic.StageLogic.tally(parent, ballots);
      input.votes[key] = { start: n.start, skip: n.skip };
    }
  }
  return {
    parentId,
    parent,
    name: r.name,
    couchId: r.couch_id,
    rulebookId: r.rulebook_id,
    createdBy: r.created_by,
    season: { id: r.season_id, number: r.season_number, slug: r.slug },
    episodeWord: showWords({ episode: r.episode_term }).episode,
    epOf: (n) => epName({ ...showWords({ episode: r.episode_term }), names }, n as number),
    stages,
    input,
  };
}

/** The plan as the game stands, and its season (read only: what the stage-changes route shows). */
export async function changePlanFor(parentId: string, now = new Date()): Promise<{ plan: ChangePlan; seasonId: string } | null> {
  const g = await readGame(parentId, now);
  return g ? { plan: StateLogic.StageLogic.changePlan(g.parent, g.input), seasonId: g.season.id } : null;
}

const stageName = (state: LeagueState, id: string) => StateLogic.StageLogic.stages(state).find((s: SpecStage) => s.id === id)?.name || "The next stage";

/**
 * Each thing the plan says that Recent changes hasn't yet, as { tell (its key in the record's `told`), episode (the episode whose
 * research said it: a line about a change is as much a spoiler as its result), text }. `gone`: the copies being taken away now.
 */
function linesFor(g: Read, state: LeagueState, plan: ChangePlan, gone: string[]): { tell: string; episode: number | null; text: string }[] {
  const told = new Set(StateLogic.StageLogic.changeRecord(state).told);
  const ep = g.episodeWord;
  const group = groupOf(state);
  const changeWords = (t: StageTrigger) => wordsOfChange(t, group);
  const out: { tell: string; episode: number | null; text: string }[] = [];
  const say = (tell: string, t: StageTrigger | null, text: string) => {
    if (!told.has(tell)) out.push({ tell, episode: t ? t.episode : null, text });
  };
  const unanswered = StateLogic.StageLogic.changesOf(state)?.unanswered;
  // A12 part 3: a grouping that lasted, in words ("The teams held 2 episodes (to Episode 11)").
  const lasted = (t: StageTrigger) => `${cap(heldWords(group, t.held, ep))} (to ${g.epOf(t.episode)})`;
  for (const e of plan.entries.filter((x) => x.copy !== null && x.trigger)) {
    const t = e.trigger as StageTrigger;
    if (e.side) {
      say(`open:${e.key}@${e.from}`, t, `${lasted(t)}: ${stageName(state, e.stage)} opens with ${g.epOf(e.from)}`);
      if (t.closes && Number.isInteger(e.to)) say(`close:${e.key}@${e.to}`, { ...t, episode: t.closes.episode }, `The ${group}s changed (${endedWords(t.closes.ended, group)}, at ${g.epOf(t.closes.episode)}): ${stageName(state, e.stage)} ends with ${g.epOf(e.to)}, its points kept`);
      continue;
    }
    say(`start:${e.key}@${e.from}`, t, `The format changed (${changeWords(t)}, from ${g.epOf(t.from)}): ${stageName(state, e.stage)} starts with ${g.epOf(e.from)}`);
  }
  // A14 part 1: or the players' vote.
  const vote = StateLogic.StageLogic.changesOf(state)?.ok === "vote";
  for (const x of plan.pending) {
    const opens = x.trigger.kind === "lasted" ? "opens" : "starts";
    const tail = vote
      ? unanswered === "start" ? `a tie or no votes and it ${opens} anyway` : "a tie or no votes and the game carries on as it is"
      : unanswered === "start" ? `else it ${opens} by itself` : "else the game carries on as it is";
    const ask = vote ? `Vote before ${g.epOf(x.until)} starts (more than half of you saying the same decides it), ${tail}` : `Say so before ${g.epOf(x.until)} starts, ${tail}`;
    if (x.trigger.kind === "lasted") say(`ask:${x.key}`, x.trigger, `${lasted(x.trigger)}: open ${stageName(state, x.stage)}? ${ask}`);
    else say(`ask:${x.key}`, x.trigger, `The format changed (${changeWords(x.trigger)}, from ${g.epOf(x.trigger.from)}): start ${stageName(state, x.stage)}? ${ask}`);
  }
  const nobody = vote ? "The vote on whether" : "Nobody said whether";
  for (const x of plan.lapsed) say(`lapsed:${x.key}`, x.trigger, `${nobody} to ${x.trigger.kind === "lasted" ? "open" : "start"} ${stageName(state, x.stage)} for ${changeWords(x.trigger)} at ${g.epOf(x.trigger.from)}${vote ? " tied, or nobody voted" : ""}: the game carries on as it is`);
  // A14 part 1: a vote the lock decided against it (one decided before then has its own line, voteChange's).
  if (vote) {
    const rec = StateLogic.StageLogic.changeRecord(state);
    for (const x of plan.skipped) if (x.key && !rec.decided[x.key]) say(`voted:${x.key}`, x.trigger, `The players voted not to ${x.trigger.kind === "lasted" ? "open" : "start"} ${stageName(state, x.stage)} for ${changeWords(x.trigger)} at ${g.epOf(x.trigger.from)}: the game carries on as it is`);
  }
  for (const x of plan.held) {
    const t = x.trigger;
    if (t.kind === "lasted" && x.key && t.closing) say(`held:${x.key}:close`, t, `Research isn't sure the ${group}s changed at ${g.epOf(t.closing.episode)}, so ${stageName(state, x.stage)} plays on`);
    else if (t.kind === "lasted") say(`held:${x.stage}@${t.id}`, t, `Research isn't sure ${heldWords(group, t.held, ep)} (to ${g.epOf(t.episode)}), so ${stageName(state, x.stage)} doesn't open`);
    else say(`held:${t.id}`, t, `Research isn't sure ${changeWords(t)} at ${g.epOf(t.from)}, so the game carries on as it is`);
  }
  for (const x of plan.late) {
    if (x.trigger.kind === "lasted") say(`late:${x.key}`, x.trigger, `${lasted(x.trigger)} too late in the season for ${stageName(state, x.stage)} to open`);
    else say(`late:${x.key}`, x.trigger, `The format changed (${changeWords(x.trigger)}) too late in the season for ${stageName(state, x.stage)} to start`);
  }
  for (const x of plan.capped) {
    if (x.trigger.kind === "lasted") say(`capped:${x.key}`, x.trigger, `${lasted(x.trigger)}, but ${stageName(state, x.stage)} has had its ${Spec.MAX_COPIES} copies: no more open`);
    else say(`capped:${x.key}`, x.trigger, `The format changed again (${changeWords(x.trigger)}, from ${g.epOf(x.trigger.from)}), but ${stageName(state, x.stage)} has had its ${Spec.MAX_COPIES} copies: the last plays on`);
  }
  // A12 part 3: a side copy's close research no longer says (a corrected report): it plays on, said; a close moved is said by its new line.
  for (const t of told) {
    const m = /^close:(.+)@(\d+)$/.exec(t);
    const e = m ? plan.entries.find((x) => x.side && x.key === m[1]) : undefined;
    if (m && e && !Number.isInteger(e.to)) say(`reopen:${m[1]}@${m[2]}`, null, `Research no longer says the ${group}s changed at ${g.epOf(m[2])}: ${stageName(state, e.stage)} plays on`);
  }
  for (const key of gone) {
    const skip = plan.skipped.find((x) => x.key === key);
    const sup = plan.superseded.find((x) => x.key === key);
    const unplayed = plan.unplayed.find((x) => x.key === key);
    const name = stageName(state, StateLogic.StageLogic.copyOf(key) ?? "");
    if (skip) say(`undone:${key}`, skip.trigger, `${name} for ${changeWords(skip.trigger)} at ${g.epOf(skip.trigger.from)} is called off, and what it scored with it`);
    else if (sup) say(`undone:${key}`, sup.trigger, `${name} for ${changeWords(sup.trigger)} at ${g.epOf(sup.trigger.from)} is called off: another change came before it started`);
    else if (unplayed) say(`undone:${key}`, unplayed.trigger, `${name} is called off: the ${group}s changed before it played an ${ep}`);
    else say(`undone:${key}`, null, `${name} (${key.split("@")[1]}) is called off: research no longer says ${key.includes("@s") ? `the ${group}s lasted` : "the format changed"} there, so what it scored is taken back`);
  }
  return out;
}

/** The span a stage league plays, as the plan wants it, from its game now: null when it's already that. */
function wantSpan(state: LeagueState, e: { from?: number | null; to?: ChangePlanEntry["to"] }): GameSpec | null {
  const g = StateLogic.gameOf(state) as GameSpec;
  const span = { ...g.span };
  if (e.from !== undefined && e.from !== null && Spec.spanStart(span) !== e.from) span.from = e.from;
  if (e.to !== undefined && !Spec.sameValue(span.to, e.to)) span.to = e.to as GameSpec["span"]["to"];
  return Spec.sameValue(span, g.span) ? null : { ...g, span };
}

type Client = Parameters<typeof recordChange>[0];
/** A stage league's span written as the plan wants it (inside its own write, on `s`), with a line in its Recent changes. */
async function respanIn(g: Read, stageId: string, s: LeagueState, client: Client, e: { from?: number | null; to?: ChangePlanEntry["to"] }, why: string): Promise<boolean> {
  const next = wantSpan(s, e);
  if (!next) return false;
  const problems = StateLogic.setGame(s, next);
  if (problems.length) {
    console.error(`[change-stages] couldn't move ${stageId}: ${problems.map((p: { problem: string }) => p.problem).join("; ")}`);
    return false;
  }
  if (StateLogic.endPhase(s) || StateLogic.readsPhases(s)) settleIn(s, await leaguePhases(client, stageId, g.season.id), await scheduleOf(g.season.id));
  const from = StateLogic.startEpisode(s);
  const to = StateLogic.endEpisode(s);
  await recordChange(client, stageId, s, { userId: null, kind: "game.settled", tier: 1, text: `Plays ${g.episodeWord}s ${from ?? "?"}${to === null ? " on" : ` to ${to}`}: ${why}` });
  return true;
}
async function respan(g: Read, stage: Stage, e: { from?: number | null; to?: ChangePlanEntry["to"] }, why: string): Promise<boolean> {
  if (!wantSpan(stage.state, e)) return false;
  let moved = false;
  await withLeagueLock(stage.id, async (s, client) => {
    moved = await respanIn(g, stage.id, s, client, e, why);
  });
  return moved;
}

/** A copy of a stage a format change starts, made as the engine lab makes a stage (engine-lab.ts makeStages): a league on the game's
 *  couch, season and rules, the game's seats under the same ids (those the stages mirror: stages.ts seatsToMirror), its game the
 *  stage's from the plan's start to its end, tied to the game. A copy that can't be made takes its half-made league away. */
async function makeCopy(g: Read, e: ChangePlanEntry): Promise<boolean> {
  // Made meanwhile (another settle at the same time): nothing to do.
  const { rows: had } = await pool.query("SELECT 1 FROM leagues WHERE stage_of = $1 AND stage_key = $2", [g.parentId, e.key]);
  if (had.length) return false;
  const st = StateLogic.StageLogic.stages(g.parent).find((x: SpecStage) => x.id === e.stage) as SpecStage;
  const base = Spec.stageLeagueGame(st, e.from as number);
  const game = { ...base, span: { ...base.span, from: e.from as number, to: (e.to ?? null) as GameSpec["span"]["to"] } } as GameSpec;
  const kind = Spec.playsAs(Spec.fullSpec(game));
  if (!kind) throw new Error(`stage ${st.id} plays as no game`);
  // The rules the game plays by on its couch (its own questions are checked against them, as the lab does).
  const { stageContext } = await import("./engine-lab");
  // A13: what research writes (trivia) and how reliably it says an episode fact can change once the game is on; it was checked on
  // them when it started, so a copy made mid-season isn't refused for either.
  const ctx = { ...(await stageContext(g.season.id, g.couchId, Infinity)), trivia: undefined, facts: undefined };
  const t = e.trigger as StageTrigger;
  const name = `${g.name} · ${st.name || "Stage"}${(e.copy ?? 1) > 1 ? ` ${e.copy}` : ""}`;
  let made: string | null = null;
  await makeLeague(g.season, {
    name,
    createdBy: g.createdBy,
    type: Spec.madeAs(kind),
    couchId: g.couchId,
    rulebookId: g.rulebookId,
    before: (s) => {
      for (const p of seatsToMirror(g.parent).filter((x) => !x.disabled)) seatIn(s, p);
    },
    after: async (s, client, leagueId) => {
      made = leagueId;
      const problems = StateLogic.setGame(s, game, { ctx: { ...ctx, pool: undefined } });
      if (problems.length) throw new Error(problems.map((p: { problem: string }) => p.problem).join("; "));
      // A stage's own league says it is one: its Outlast counts boots from the stage's start (BACKLOG 62).
      s.settings.stageOf = g.parentId;
      // Release 1: a show's lineup is always full, from the stage's start (start-game.ts applyPace's rule; never a sport's).
      if (StateLogic.piecesOf(s).hasActiveRoster && !StateLogic.StatsLogic.on(s) && s.settings.benchFill === undefined) s.settings.benchFill = e.from as number;
      await client.query("UPDATE leagues SET stage_of = $2, stage_key = $3 WHERE id = $1", [leagueId, g.parentId, e.key]);
      if (StateLogic.readsPhases(s) || StateLogic.endPhase(s)) settleIn(s, await leaguePhases(client, leagueId, g.season.id), await scheduleOf(g.season.id));
      await recordChange(client, leagueId, s, {
        userId: null,
        kind: "game.start",
        tier: 1,
        episode: t.episode,
        text: e.side
          ? `${st.name || "A side stage"} of ${g.name}, from ${g.epOf(e.from)}: ${heldWords(groupOf(g.parent), t.held, g.episodeWord)}`
          : `${st.name || "A new stage"} of ${g.name}, from ${g.epOf(e.from)}: the format changed (${wordsOfChange(t, groupOf(g.parent))})`,
        detail: { stageOf: g.parentId, change: t },
      });
    },
  }).catch(async (err) => {
    // makeLeague writes the league's row before its setup: a refused setup (or a second copy meanwhile) leaves it behind.
    if (made) await pool.query("DELETE FROM leagues WHERE id = $1 AND stage_of IS NULL", [made]);
    throw err;
  });
  return true;
}

/**
 * Settles a game in stages whose stages a format change starts: the plan worked out from the season's format state over time, what
 * it says the game hasn't said yet recorded on the game (its record and Recent changes), then its stage leagues made, restored, moved
 * or taken away to match. Null for any other game. One stage failing is logged and done again by the next settle. `reads`: a season's
 * format state and schedule shared by every game a season sync settles.
 */
export async function settleChanges(parentId: string, now = new Date(), reads?: SeasonReads): Promise<ChangeSettled | null> {
  const g = await readGame(parentId, now, reads);
  if (!g) return null;
  const S = StateLogic.StageLogic;
  const live = g.stages.filter((x) => !x.deleted);
  const wanted = (p: ChangePlan) => new Set(p.entries.filter((e) => e.copy !== null).map((e) => e.key));
  const goneNow = (p: ChangePlan) => live.filter((x) => S.copyOf(x.key) && !wanted(p).has(x.key)).map((x) => x.key);
  const backNow = (p: ChangePlan) => [...wanted(p)].filter((k) => !live.some((x) => x.key === k) && g.stages.some((x) => x.deleted && x.key === k));
  // The game's own record first, in its write (only when there's something to record).
  const plan0 = S.changePlan(g.parent, g.input);
  const rec0 = S.changeRecord(g.parent);
  const needs = Object.keys(plan0.seen).length > 0 || linesFor(g, g.parent, plan0, goneNow(plan0)).length > 0 || goneNow(plan0).some((k) => !rec0.undone.includes(k)) || backNow(plan0).length > 0;
  let plan = plan0;
  let parent = g.parent;
  if (needs) {
    parent = await withLeagueLock(parentId, async (s, client) => {
      plan = S.changePlan(s, g.input);
      const rec = S.changeRecord(s);
      const gone = goneNow(plan);
      const back = backNow(plan);
      // A copy coming back can be taken away again and said again; one going can be said to start again when it's back (A12 part 3: a
      // side copy's opening and close too). A side copy's close research no longer says is forgotten once its line has been said, and
      // a close said again forgets the line that it was withdrawn, so each can be said again.
      const ends = new Map(plan.entries.filter((e) => e.side).map((e) => [e.key, e.to]));
      const tells = (k: string) => ["start", "open", "close", "reopen"].map((w) => `${w}:${k}@`);
      const forget = (t: string) => back.some((k) => t === `undone:${k}`) || gone.some((k) => tells(k).some((p) => t.startsWith(p)));
      const stale = (t: string) => {
        const m = /^(close|reopen):(.+)@(\d+)$/.exec(t);
        if (!m || !ends.has(m[2])) return false;
        const closedThere = ends.get(m[2]) === Number(m[3]);
        return m[1] === "close" ? !closedThere : closedThere;
      };
      s.changeStages = { ...rec, told: rec.told.filter((t) => !forget(t)) };
      const lines = linesFor(g, s, plan, gone);
      s.changeStages = {
        ...rec,
        seen: { ...rec.seen, ...plan.seen },
        told: [...rec.told.filter((t) => !forget(t) && !stale(t)), ...lines.map((l) => l.tell)],
        undone: [...new Set([...rec.undone.filter((k) => !back.includes(k)), ...gone])],
      };
      for (const l of lines) await recordChange(client, parentId, s, { userId: null, kind: "game.settled", tier: 1, episode: l.episode, text: l.text });
    });
  }
  const out: ChangeSettled = { plan, seasonId: g.season.id, made: [], restored: [], moved: [], undone: [] };
  // Copies taken away: soft-deleted with their memberships (restored, and mirrored again, if their change comes back).
  for (const key of goneNow(plan)) {
    const st = live.find((x) => x.key === key) as Stage;
    try {
      await tx((client) => takeStageAway(client, st.id));
      out.undone.push(key);
    } catch (e) {
      console.error(`[change-stages] couldn't take ${key} of ${parentId} away:`, e);
    }
  }
  for (const e of plan.entries) {
    try {
      if (e.copy === null) {
        // The stage before the first copy: it ends where that starts (or plays on).
        if (e.to === undefined) continue;
        const st = live.find((x) => x.key === e.stage);
        if (st && (await respan(g, st, { to: e.to }, e.to === null ? "no format change has started the next stage" : "the next stage starts at a format change"))) out.moved.push(st.key);
        continue;
      }
      const st = live.find((x) => x.key === e.key);
      const why = e.side ? "where its grouping lasted, until it changed" : "where its format change and the next put it";
      if (st) {
        if (await respan(g, st, { from: e.from, to: e.to }, why)) out.moved.push(st.key);
        continue;
      }
      const was = g.stages.find((x) => x.deleted && x.key === e.key);
      if (was) {
        // Its change is back (a report corrected again): restored in one write, its results caught up, where the plan puts it now; its
        // seats' memberships mirrored below.
        const { syncLeagueDecisions } = await import("./season-decisions");
        await withLeagueLock(was.id, async (s, client) => {
          await client.query("UPDATE leagues SET deleted_at = NULL, deleted_by = NULL WHERE id = $1", [was.id]);
          await syncLeagueDecisions(client, was.id, s);
          await recordChange(client, was.id, s, { userId: null, kind: "game.settled", tier: 1, text: e.side ? "Back: research says its grouping lasted again" : "Back: research says its format change again" });
          await respanIn(g, was.id, s, client, { from: e.from, to: e.to }, why);
        });
        out.restored.push(e.key);
        continue;
      }
      if (await makeCopy(g, e)) out.made.push(e.key);
    } catch (err) {
      console.error(`[change-stages] ${parentId} ${e.key}:`, err);
    }
  }
  // Every stage's seats and memberships as the game's (a copy just made or restored gets them here; a settle that failed partway is
  // put right by the next: stagesToSeat writes only what differs).
  await syncStages(parentId, parent);
  return out;
}

/**
 * Settles every game in stages on a season whose stages a format change starts (each on its own; one failing is logged and never
 * stops the rest; the season's format state and schedule read once): after every season sync. How many games had a copy made,
 * restored, moved or taken away.
 */
export async function settleSeasonChanges(seasonId: string, now = new Date()): Promise<number> {
  const { rows } = await pool.query(
    `SELECT l.id FROM leagues l
       JOIN shows s ON s.slug = l.settings->>'showId'
       JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE ss.id = $1 AND l.deleted_at IS NULL AND l.stage_of IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''
        AND (l.settings->'stages' @> '[{"on": {}}]'::jsonb OR l.settings->'stages' @> '[{"side": {}}]'::jsonb)`,
    [seasonId]
  );
  const reads: SeasonReads = new Map();
  let n = 0;
  for (const r of rows) {
    try {
      const did = await settleChanges(r.id, now, reads);
      if (did && (did.made.length || did.restored.length || did.moved.length || did.undone.length)) n++;
    } catch (e) {
      console.error(`[change-stages] game ${r.id}:`, e);
    }
  }
  return n;
}

/**
 * The maker's answer on a change that starts a stage (the stage-changes route): 'start' or 'skip' (a skip takes a started copy
 * away), only on a change research is sure of for this game, recorded on the game with a line, then the game settled (its plan
 * returned). A problem in words is a 400.
 */
export async function answerChange(parentId: string, key: string, what: string, user: { id: string; name: string }, now = new Date()): Promise<ChangeSettled | null> {
  const got = await changePlanFor(parentId, now);
  const p = got?.plan;
  const item = p ? [...p.entries, ...p.pending, ...p.lapsed, ...p.skipped, ...p.late, ...p.capped, ...p.superseded, ...p.unplayed].find((x) => x.key === key) : undefined;
  if (!item || !item.trigger) throw new HttpError(400, "That isn't a format change research is sure of for this game");
  const t = item.trigger;
  await withLeagueLock(parentId, async (s, client) => {
    const problem = StateLogic.StageLogic.decide(s, key, what, user.id, now.toISOString());
    if (problem) throw new HttpError(400, problem);
    const name = stageName(s, StateLogic.StageLogic.copyOf(key) ?? "");
    await recordChange(client, parentId, s, { userId: user.id, kind: "game.settled", tier: 1, episode: t.episode, text: `${user.name} said ${what === "start" ? (t.kind === "lasted" ? "open" : "start") : "no to"} ${name} for ${wordsOfChange(t, groupOf(s))} at ${t.from}` });
  });
  return settleChanges(parentId, now);
}

/** A14 part 1: the seat someone has in a game (league_memberships: a team two share is either's), or null. */
export async function seatInGame(leagueId: string, userId: string): Promise<string | null> {
  const { rows } = await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2 AND player_id IS NOT NULL LIMIT 1", [leagueId, userId]);
  return (rows[0]?.player_id as string | undefined) ?? null;
}

type Queryable = { query: typeof pool.query };
/** A14 part 1: a game's votes on its format changes (stage_change_votes, migration 0205: never in the state, which every route
 *  returns whole), by change: { key: { playerId: 'start' | 'skip' } }. */
export async function ballotsFor(leagueId: string, db: Queryable = pool): Promise<Map<string, Ballots>> {
  const { rows } = await db.query("SELECT change_key, player_id, vote FROM stage_change_votes WHERE league_id = $1", [leagueId]);
  const out = new Map<string, Ballots>();
  for (const r of rows) out.set(r.change_key, { ...(out.get(r.change_key) ?? {}), [r.player_id]: r.vote });
  return out;
}

/**
 * A14 part 1, the players' vote (extras.changes.ok 'vote'; the stage-changes route): a seat's vote, 'start' or 'skip', on a change
 * that waits for it (until the lock of the episode it would start with: checked again inside the game's lock, so a vote that waited
 * on it past the episode's start is refused), from someone with a seat in the game who has reached the change (`markOf`: their
 * spoiler mark on the season), kept in stage_change_votes (changeable until it's decided: StateLogic.StageLogic.vote). Once more than
 * half of the game's players say the same it's decided, recorded on the game with a line in Recent changes; then the game settled.
 * Returns the settle (its plan) and the voter's seat. A problem in words is a 400 (409 once the vote has closed).
 */
export async function voteChange(parentId: string, key: string, what: string, user: { id: string }, opts: { now?: Date; markOf?: (seasonId: string) => Promise<number> } = {}): Promise<{ settled: ChangeSettled | null; seat: string }> {
  const now = opts.now ?? new Date();
  const got = await changePlanFor(parentId, now);
  const item = got?.plan.pending.find((x) => x.key === key);
  if (!got || !item || !item.trigger) throw new HttpError(400, "That change isn't waiting for your vote");
  // A change is as much a spoiler as the result of the episode whose research said it: nobody votes on one they haven't reached.
  if (opts.markOf && item.trigger.episode > (await opts.markOf(got.seasonId))) throw new HttpError(400, "That change isn't waiting for your vote");
  const seat = await seatInGame(parentId, user.id);
  if (!seat) throw new HttpError(403, "Only someone with a seat in the game votes");
  const t = item.trigger;
  const until = item.until ?? t.from;
  const schedule = await scheduleOf(got.seasonId, now);
  await withLeagueLock(parentId, async (s, client) => {
    if (openEpisode(s, schedule, new Date()) > until) throw new HttpError(409, "The vote closed as its episode started");
    const S = StateLogic.StageLogic;
    const was = S.changeRecord(s).decided[key];
    const problem = S.vote(s, key, what, seat, (await ballotsFor(parentId, client)).get(key) ?? {}, now.toISOString());
    if (problem) throw new HttpError(400, problem);
    await client.query(
      `INSERT INTO stage_change_votes (league_id, change_key, player_id, vote, user_id) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (league_id, change_key, player_id) DO UPDATE SET vote = EXCLUDED.vote, user_id = EXCLUDED.user_id, voted_at = now()`,
      [parentId, key, seat, what, user.id]
    );
    const d = S.changeRecord(s).decided[key];
    if (was || !d) return;
    const name = stageName(s, S.copyOf(key) ?? "");
    const open = t.kind === "lasted" ? "open" : "start";
    await recordChange(client, parentId, s, { userId: user.id, kind: "game.settled", tier: 1, episode: t.episode, text: `The players voted ${d.do === "start" ? "" : "not "}to ${open} ${name} for ${wordsOfChange(t, groupOf(s))} at ${t.from}` });
  });
  return { settled: await settleChanges(parentId, now), seat };
}
