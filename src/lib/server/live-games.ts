import { calledOf } from "@/lib/game/cast-name.js";
import { MOST } from "@/lib/game/likely.js";
import StateLogic from "@/lib/game/state-logic.js";
import { castawayPoints } from "@/lib/game/classic-view";
import { tableOf, weeksOf, type TableRow } from "@/lib/game/game-view";
import { seasonBench } from "@/lib/game/lineup-night";
import { compileGame } from "@/lib/game/game-page/compile";
import { aloneEnd, endHowOf, firstNightWords, leadOf, leadWords, lifeWords, matchOf, ordinal, roundName, togetherWords, type LifeState, type MatchIn, type ModuleId } from "@/lib/game/modules";
import { inShowWords, isOneNight, showWords } from "@/lib/game/show-words";
import { asksWords as asksOf, isBank } from "@/lib/game/first-night";
import { nextCut } from "@/lib/game/game-twists";
import { cutRule, cutSide } from "@/lib/game/cut-stand";
import { askedOnce, num, recordWords, signed, YET } from "@/lib/game/glance";
import { playoffRun, runWords, wonFinal } from "@/lib/game/playoff-runs";
import { teamEpisodeBreakdown } from "@/lib/game/team-episode-breakdown";
import { draftState, type LiveResult } from "@/lib/game/live-results";
import { othersCanSet, withoutLineups } from "@/lib/game/still-to-watch";
import { groupTag } from "@/lib/game/page-season";
import { finaleNeed } from "@/lib/game/finale-need";
import { bountyRows, goalCounts, goalsOf, ruleLine, seasonChanges, stageTrack, type GoalRow, type MovedRow, type StageStep } from "@/lib/game/slide-rows";
import type { Episode, LeagueState } from "@/lib/game/types";
import { publicMediaSrc } from "@/lib/game/selectors";
import { colourInName } from "@/lib/game/group-colour.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { pool } from "./db";
import { serverFacts, stageWalk } from "./answer-points";
import { pointsPerLine } from "@/lib/game/bingo";
import { leagueBingo } from "./bingo";
import { leagueCalls } from "./calls";
import { groupColors } from "./desk-cast";
import { groupsAt, scoreBook } from "./live-results";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { paceMarks, type MarkMemo } from "./own-pace-seats";
import { seasonSchedules } from "./schedule";
import { readDeal } from "./secret-roles";
import { stampAirTimes } from "./air-times";
import type { LiveSeen } from "./live-results";
import type { Split } from "@/lib/game/level-split";

// The live view's game cards (docs/PLAN-community-scoring.md slice 3b; the design: Round 2c's Elevator with bars, the user's pick):
// each of the couch's games on the season that you play, as a draft of tonight. Your own copy of the league as you've seen it (the
// episode before this one: GhostLogic.viewFor, so a result research has for tonight never shows early), with the results you can
// count added (yours and the ones you've opened that count; research's nobody scored, once opened), ranked as the app ranks the
// game (game-view.ts tableOf: ties, a streak, worth). Never written into a league; never a final score.

export interface LiveGameRow {
  playerId: string;
  /** Their account (a computer player has none), for their face. */
  userId: string | null;
  name: string;
  /** Their colour in the game (the face chip's). */
  color: string;
  you: boolean;
  /** "1", "T2". */
  rank: string;
  place: number;
  /** The game's own measure: points, a best streak, worth. */
  total: number;
  /** Level with the next row down, and what put this one above it (level-split.ts). */
  split?: Split;
  /** The door's number in the game's unit where it isn't points (lane 7 part 4): "4 won", "$180", a record "2–0–2". */
  shown?: string;
  /** Cut from the game (Knockouts) or out of lives: the door says "Out" in the place's column. */
  out?: boolean;
  /** Couch teams: the seat's team. */
  side?: string;
  /** Head to head once the playoffs are seeded (lane 7 part 11): how far the seat went, as you've seen it ("Lost the final"), which is
   *  what orders the ladder; `shown` (the record) goes under it. */
  ran?: string;
  /** The small line under the name (lane 8 part 3): that person's night or need in the game's own measure ("Sharonda and Ori · 2 goals",
   *  "1st in New draft", "4 to make up" at the finale). */
  sub?: string;
}

/** A group slot tonight: the group it holds with its colour, its people and its points so far. */
export interface LiveSlot {
  group: string | null;
  word: string;
  colour: string | null;
  points: number;
  members: { name: string; photo: string | null }[];
}

/** How the door draws a game's ladder (lane 7 part 4, l7-p4-wa-shape.md): bars against the leader (points), the finish (a race) or none
 *  (a record, episodes won, worth: the bar isn't the measure); the next cut as a line; head to head's game tonight; couch teams a row a team. */
export interface LiveDoor {
  bars: "leader" | "finish" | null;
  to?: number | null;
  cut?: { after: number; going: string[] } | null;
  tonight?: { vs: string | null; bye: number | null; /** The two of you so far; null while who they started isn't this person's to see. */ score?: { you: number; them: number } | null } | null;
  /** Head to head's final tonight, played without you (lane 7 part 11): its two and their points so far, for the row's people. */
  final?: { playerId: string; userId: string | null; name: string; points: number }[] | null;
  teams?: { id: string; place: number; points: number; you: boolean; seats: string[] }[] | null;
  /** The lines under the card's head (lane 8 part 3, l8-p3-wa-shape.md A4): at the finale what makes you win (finale-need.ts), what a rule
   *  did to tonight ("Double points tonight, chosen by Jordan"), then the game's standing rules, quiet ("When your starter votes out
   *  theirs, you take 2 points"). */
  need?: string | null;
  rule?: string | null;
  rules?: string[];
  /** The rule's news for the row's line, before the standing ("Double points tonight", "2 of 5 goals · Riley has 4"). */
  news?: string | null;
  /** The episode's goals: who of yours hit each, who else on the couch did. */
  goals?: (Omit<GoalRow, "also"> & { also: { id: string; name: string }[] })[] | null;
  /** A game in stages: its track. */
  stages?: StageStep[] | null;
  /** Your group slots tonight; everyone's by seat, for the compare (nobody else's before the lock). */
  slots?: LiveSlot[] | null;
  slotsBy?: Record<string, LiveSlot[]> | null;
  /** A game of secret roles before they're out: the role's name, and whether you hold it (the door keeps it behind a tap). */
  role?: { name: string; mine: boolean } | null;
  /** Points a rule moved for you tonight (a bounty). */
  moved?: MovedRow[] | null;
  /** What the game's rules did this season, newest first, as far as you've seen. */
  changes?: { episodes: number[]; line: string }[] | null;
  /** A lineup game over before tonight (lane 7 part 10, bench-left at the end): each seat's season on the bench, in the ladder's order
   *  (lib/game/lineup-night.ts seasonBench: what scored there that didn't count, and the episode it cost most). */
  bench?: { playerId: string; points: number; most: { episode: number; points: number; faces: { name: string; points: number }[] } | null }[] | null;
  /** The server's own: each row's extras for the door (never sent). */
  row?: (r: TableRow) => Pick<LiveGameRow, "shown" | "out" | "side" | "ran" | "sub">;
}

/** One castaway on a card: their name, points, and what scored them tonight (a lineup's) or their group (a team's). */
export interface LiveGameFace {
  name: string;
  points: number;
  sub: string;
  /** What scored most for them tonight (its event id): the card names it by its segment ("Reward"). */
  event?: string;
  /** A captain, whose points count this many times (`points` has it in). */
  captain?: number;
  /** One from each group (get.across): the group they fill the place of, with its colour. */
  slot?: { word: string; colour: string | null };
  /** Best ball over: how many episodes they counted, of the ones they were on the team and in the show for. */
  counted?: { n: number; of: number };
  /** Lane 7 part 10 (a lineup's night on the watch along): every moment that counted for them tonight, in the show's words, with its
   *  points from the game's own table (0 too), so the door can split it for, none and against (lib/game/lineup-night.ts). */
  moments?: { label: string; points: number; type?: string }[];
}

/**
 * Each game's own picture under its table (Round 2's game cards): a lineup's starters and bench tonight for everyone (compared
 * two at a time), a team's castaways still in and out (Outlast), or tonight's picks with each streak (a Survival Pool).
 */
export type LiveGamePicture =
  | { kind: "lineup"; players: { playerId: string; total: number; faces: LiveGameFace[]; bench: LiveGameFace[] }[] }
  /** `best.all`: everybody on the team counts, and whoever goes home is replaced (three people for $100): who's theirs tonight, and what each has made. */
  | { kind: "team"; players: { playerId: string; in: number; team: (LiveGameFace & { outEp: number | null; counts?: boolean })[]; best?: { of: number; tonight: number; all?: boolean } }[] }
  /** `sealed`: someone else's pick for an episode whose lock hasn't passed by the real clock (l4-shape.md A4: one gate on every view,
   *  as Picks' "Picked"): picked, but not who. */
  | { kind: "picks"; livesOf?: number | null; /** Fresh picks scored by their moments (lane 4, A21): each pick's points tonight, never a
     *  streak; `second` is the night's second pick. */ scored?: boolean; /** Co-op (lane 4, A27): tonight's answers (`castaway`: the answer,
     *  sealed until the lock) and the couch's lives at your mark. */ coop?: { lives: number; of: number; question: string | null; /** The couch's result once the game's over (lane 7 part 5). */ result?: "won" | "lost" | null } | null; picks: { playerId: string; castaway: string | null; second?: string | null; /** They'd left it: it's the app's guess (extras.forgot). */ guessed?: true; streak: number; out: boolean; sealed?: boolean; lives?: number | null; runs?: boolean[]; /** A pool's extras still held (lane 7 part 5), for the door: "1 mulligan left", "a buyback left", "1 mulligan and a buyback left". */ extra?: string | null; /** The one that can save you tonight, for the row (Home's rule, A11): a mulligan unspent, or on the last life a buyback. */ save?: string | null; /** Scored: each pick's points tonight, in the picks' order, and their sum. */ points?: number[]; total?: number; /** An episode's goals (lane 8 part 3): how many each pick hit, in the picks' order, `more` the names past the second. */ goals?: number[]; more?: string[] }[] }
  /** Lane 5 (C20, C21): a game scored by the show's calls, or by bingo cards: tonight's calls or card are the calls' and the card's
   *  own reads (the client's, at your moment), so the picture only names which. */
  | { kind: "calls"; episode: number }
  | { kind: "card"; episode: number }
  /** Lane 5 (C34): a game of questions (a sheet, season calls, a bank, a ranking): its answers are its sheet's, read by the client at
   *  your moment (the same read as its page), so the picture only says which episode. */
  | { kind: "sheet"; episode: number };

export interface LiveGame {
  leagueId: string;
  name: string;
  /** What `total` counts, in words for the card ("pts", "in a row"). */
  measure: string;
  rows: LiveGameRow[];
  picture: LiveGamePicture | null;
  /** The game-type plan's lead (src/lib/game/modules.ts) over the SEASON as you've seen it with tonight's counted results in: its
   *  glance line ("Tied 2nd · 1 point behind Jordan"), its chip form ("2nd") and the module that says it. A lineup game's `rows` rank
   *  tonight's lineups; this never does. */
  lead: { module: ModuleId; line: string; chip: string; fact: string };
  /** Where the game is in its life for you, and its lifecycle words where it isn't mid-season ("Starts Ep 6 · 4 playing", "Finale
   *  next", "You won"); null mid-season. */
  life: { state: LifeState; line: string; chip: string } | null;
  /** The season's places (a lineup game's; the others' `rows` are the season's already). */
  season: LiveGameRow[];
  /** Your place as tonight began, and whether anybody was behind you then: what "Up from 2 tonight" counts from (lib/game/night-stand.ts). */
  began?: { place: number; leads: boolean } | null;
  /** The door's ladder (lane 7 part 4); absent where the card draws as before. */
  door?: LiveDoor;
  /** Lane 3 part 3 (season-calls): your season call made ("Who wins?": the person, and whether they're out in the draft of
   *  tonight), so the finale's row says it; null without one made. */
  call?: { name: string; out: boolean; /** What it pays if they win. */ pays?: number } | null;
}

/** What reaches the live view about your games: each card, and your points from each result (your first game's), by its id. */
export interface LiveGames {
  games: LiveGame[];
  yours: Record<string, number>;
  /** Each result's worth to you in each of your games it moved (the watch along's moment card: "LL +5"), by result id, then league
   *  id; only each game's newest eight results you can count, so a long night's read stays cheap. */
  moved: Record<string, Record<string, number>>;
}

/** A row's door extras, only those it has (a row of a points game carries none). */
const doorRow = (x: Pick<LiveGameRow, "shown" | "out" | "side" | "ran" | "sub"> | undefined): Pick<LiveGameRow, "shown" | "out" | "side" | "ran" | "sub"> => ({ ...(x?.sub ? { sub: x.sub } : {}), ...(x?.shown ? { shown: x.shown } : {}), ...(x?.ran ? { ran: x.ran } : {}), ...(x?.out ? { out: true } : {}), ...(x?.side ? { side: x.side } : {}) });

/** The results you can count, as the rules take them: uncovered (yours, or opened) and counting. */
function countable(seen: LiveSeen[]): (Pick<LiveResult, "kind" | "moment" | "method" | "people" | "units" | "group" | "on" | "onMoment" | "member" | "votes" | "slot"> & { id: string })[] {
  return seen
    .filter((s) => !s.covered && s.result && s.counts && s.verdict !== "contradicts")
    .map((s) => ({ id: s.id, ...s.result!, method: s.result!.method ?? null }));
}

const measureOf = (state: LeagueState): string => {
  const pieces = StateLogic.piecesOf(state);
  const pool = pieces.hasWeeklyPicks && !StateLogic.PickEmLogic.byMoments(state);
  const by = StateLogic.gameOf(state).rank.by;
  return pool && (by === "streak" || by === "standing") ? "in a row" : by === "worth" ? "worth" : "pts";
};

// A league's state, kept until the league is written again (a league is 20-45 KB and barely changes during an episode; the read asks
// when results change). Checked against updated_at on every read, so a write lands at once: starting to watch locks you in and sets
// the computer players' lineups (lock-in/route.ts), and the card's next read must show them (it was kept 30 s, and showed them empty).
const stateKept = new Map<string, { updated: string; state: unknown }>();
async function statesOf(ids: string[]): Promise<Map<string, unknown>> {
  const { rows: when } = await pool.query<{ id: string; updated: string }>("SELECT id, updated_at::text AS updated FROM leagues WHERE id = ANY($1::uuid[])", [ids]);
  const stale = when.filter((w) => stateKept.get(w.id)?.updated !== w.updated).map((w) => w.id);
  if (stale.length) {
    const { rows } = await pool.query<{ id: string; state: unknown; updated: string }>("SELECT id, state, updated_at::text AS updated FROM leagues WHERE id = ANY($1::uuid[])", [stale]);
    for (const r of rows) {
      stateKept.delete(r.id);
      stateKept.set(r.id, { updated: r.updated, state: r.state });
    }
    while (stateKept.size > 300) stateKept.delete(stateKept.keys().next().value as string);
  }
  return new Map(ids.map((id) => [id, stateKept.get(id)?.state]));
}

/** A lineup game's table for tonight: each lineup's points this episode, ranked, ties sharing a place ("T2"). */
function tonightOf(rows: TableRow[], picture: Extract<LiveGamePicture, { kind: "lineup" }>): TableRow[] {
  const tonight = (id: string) => picture.players.find((p) => p.playerId === id)?.total ?? 0;
  const sorted = [...rows].sort((a, b) => tonight(b.playerId) - tonight(a.playerId) || Number(b.you) - Number(a.you));
  return sorted.map((r) => {
    const t = tonight(r.playerId);
    const place = 1 + sorted.filter((x) => tonight(x.playerId) > t).length;
    const tied = sorted.filter((x) => tonight(x.playerId) === t).length > 1;
    return { ...r, total: t, place, rank: `${tied ? "T" : ""}${place}` };
  });
}

const NOBODY: ReadonlySet<string> = new Set();
/** Each game's own picture on its card, from the draft of tonight. `sealed`: whose lineup isn't locked, so it's left out. */
function pictureOf(draft: LeagueState, n: number, rows: TableRow[], over = false, sealed: ReadonlySet<string> = NOBODY): LiveGamePicture | null {
  const pieces = StateLogic.piecesOf(draft);
  const ep = (draft.episodes ?? []).find((e) => e.number === n) ?? null;
  const nameOf = (id: string) => draft.castaways.find((c) => c.id === id)?.name ?? "";
  const groupOf = (id: string) => {
    const c = draft.castaways.find((x) => x.id === id);
    return (c?.tribeId && draft.tribes?.find((t) => t.id === c.tribeId)?.name) || "";
  };
  if (pieces.hasActiveRoster) {
    if (!ep) return null;
    return {
      kind: "lineup",
      players: rows.filter((r) => !sealed.has(r.playerId)).map((r) => {
        const b = teamEpisodeBreakdown(draft, ep.id, r.playerId);
        const face = (l: (typeof b.started)[number]) => {
          const cap = b.captain === l.c.id && b.captainTimes !== 1 ? { captain: b.captainTimes } : {};
          // Each moment at what it paid tonight: a captain's and the episode's times are on the face's number, so its parts add up to it ("+4 −2"
          // beside +2; they said +1 and −0.5: lane 7 part 17).
          const raw = Math.round(l.items.reduce((t, i) => t + i.points, 0) * 100) / 100;
          const by = raw ? l.points / raw : (cap.captain ?? 1) * b.times;
          const why = [...l.items].filter((i) => i.points !== 0).sort((x, y) => Math.abs(y.points) - Math.abs(x.points))[0];
          return { ...cap, name: l.c.name, points: l.points, sub: why?.label ?? "nothing yet", ...(why?.type ? { event: why.type } : {}), moments: l.items.map((i) => ({ label: i.label, points: Math.round(i.points * by * 100) / 100, ...(i.type ? { type: i.type } : {}) })) };
        };
        return { playerId: r.playerId, total: b.total, faces: b.started.map(face), bench: b.benched.map(face) };
      }),
    };
  }
  // Fresh picks (lane 4, A21): everyone's picks tonight with each one's points at your mark, another's sealed until the lock (A4's one
  // gate), so the watch along's row, its door and the nights list say what a picks game has, never "N playing".
  if (pieces.hasWeeklyPicks && StateLogic.PickEmLogic.byMoments(draft)) {
    if (!ep) return null;
    const goals = goalCounts(draft, ep);
    return {
      kind: "picks",
      scored: true,
      livesOf: null,
      picks: rows.map((r) => {
        const pick = StateLogic.pickEmPickFor(draft, ep.id, r.playerId) as { castawayId: string; more?: string[] } | null;
        if (pick && !r.you && ep.airsAt && Date.parse(ep.airsAt) > Date.now()) return { playerId: r.playerId, castaway: null, streak: 0, out: false, sealed: true };
        const ids = pick ? [pick.castawayId, ...(pick.more ?? [])] : [];
        const score = ids.length ? StateLogic.ActiveRosterLogic.episodeScore(draft, ep, r.playerId) : null;
        const of = (id: string) => score?.lines.find((l) => l.castawayId === id)?.points ?? 0;
        const people = goals?.seats.get(r.playerId)?.people;
        return { playerId: r.playerId, castaway: ids[0] ? nameOf(ids[0]) : null, second: ids[1] ? nameOf(ids[1]) : null, streak: 0, out: false, points: ids.map(of), total: score?.total ?? 0, ...(ids.length > 2 ? { more: ids.slice(2).map(nameOf) } : {}), ...(people ? { goals: people.map((p) => p.hit) } : {}) };
      }),
    };
  }
  if (pieces.hasWeeklyPicks && !StateLogic.PickEmLogic.byMoments(draft)) {
    if (!ep) return null;
    const parts = StateLogic.PickEmLogic.parts(draft) as { lives?: number | null; mulligans?: number | null; buyback?: { times: number } | null } | null;
    const livesOf = parts?.lives ?? null;
    return {
      kind: "picks",
      livesOf: typeof livesOf === "number" && Number.isInteger(livesOf) && livesOf > 0 ? livesOf : null,
      picks: rows.map((r) => {
        const pick = StateLogic.pickEmPickFor(draft, ep.id, r.playerId) as { castawayId: string; second?: string; guessed?: boolean } | null;
        // The door's row a person (lane 4, A14): the last five decided nights before tonight, kept or broken, and the lives left.
        const runs = r.picks.filter((k) => k.episode < n && k.correct !== null).slice(-5).map((k) => (k.correct === true || !!k.forgiven || !!k.skipped) && !k.lifeLost);
        // The extra still held while it can save them (Home's rule, A11): a mulligan unspent; on the last life, a buyback unspent.
        const h = parts ? (StateLogic.pickEmHistory(draft, r.playerId) as { mulligans?: number; buybacks?: number; lives?: number }) : null;
        const ml = parts?.mulligans ? Math.max(0, h?.mulligans ?? parts.mulligans) : 0;
        const bb = parts?.buyback ? Math.max(0, h?.buybacks ?? parts.buyback.times) : 0;
        const spent = r.outAt != null || r.lives === 0;
        const mulls = ml > 0 ? `${ml} ${ml === 1 ? "mulligan" : "mulligans"}` : null;
        const buys = bb > 0 ? (bb === 1 ? "a buyback" : `${bb} buybacks`) : null;
        const extra = spent || (!mulls && !buys) ? null : `${[mulls, buys].filter(Boolean).join(" and ")} left`;
        const save = spent ? null : mulls ? `${mulls} left` : r.lives === 1 && buys ? `${buys.charAt(0).toUpperCase()}${buys.slice(1)} left` : null;
        const mine = { runs, lives: r.lives ?? null, extra, save };
        // One sealed gate (A4): another's pick shows once the episode's lock has passed by the real clock (watching on your own clock
        // before it airs, it's only "Picked").
        if (pick && !r.you && ep.airsAt && Date.parse(ep.airsAt) > Date.now()) return { playerId: r.playerId, castaway: null, streak: r.week ?? 0, out: false, sealed: true, ...mine };
        // A pick who went home in the draft of tonight: their streak breaks (Round 2's Survival Pool card).
        const gone = (id: string | undefined) => !!id && draft.castaways.find((c) => c.id === id)?.status !== "active";
        const out = !!pick && (gone(pick.castawayId) || gone(pick.second));
        return { playerId: r.playerId, castaway: pick ? nameOf(pick.castawayId) : null, second: pick?.second ? nameOf(pick.second) : null, ...(pick?.guessed ? { guessed: true as const } : {}), streak: r.week ?? 0, out, ...mine };
      }),
    };
  }
  if (pieces.hasRoster) {
    const scores = StateLogic.computeScores(draft);
    const paid = StateLogic.PaidLogic.on(draft);
    const best = pieces.hasBestBall ? ((StateLogic.gameOf(draft).count as { best?: number } | undefined)?.best ?? null) : null;
    return {
      kind: "team",
      players: rows.map((r) => {
        const row = scores.find((x) => x.playerId === r.playerId);
        // In the order they were drafted, whoever's out where they stood (the card never moves a face), with the episode they went.
        // Your team is who you hold and who went home while you held them (lane 3, l3-shape.md §D): one let go in a trade or an
        // add/drop isn't, so the count matches My team ("2 of 3 still in").
        const had = [...(row?.roster ?? []), ...(row?.formerRoster ?? []).filter((c) => (c as { departedVia?: string | null }).departedVia !== "trade")];
        const epOf = (id: string | undefined) => (id ? ((draft.episodes ?? []).find((e) => e.id === id)?.number ?? null) : null);
        // (Whoever went before tonight has been replaced, and the money's back: three people for $100 is the three it is tonight.)
        const team = paid ? (row?.roster ?? []).filter((c) => c.status === "active" || (epOf(c.exitEpisodeId) ?? 0) >= n) : had;
        const face = (c: (typeof team)[number]) => {
          const t = groupTag(draft, c);
          return { name: c.name, points: castawayPoints(draft, c), sub: groupOf(c.id), outEp: c.status === "active" ? null : (epOf(c.exitEpisodeId) ?? 0), ...(t ? { slot: { word: t.word, colour: t.colour ?? null } } : {}) };
        };
        // Best ball (the catalog's `best-ball`, l3-shape.md A13): tonight's points a face, and who counts so far (your best n that
        // scored), never the season's total; the team's tonight is the engine's.
        if (best && over && !paid) {
          // Over: how often each one counted (l8-p3-wa-shape.md A8), of the episodes they were there for.
          const n_ = new Map<string, { n: number; of: number }>();
          for (const e of draft.episodes.filter((x) => StateLogic.inPlay(draft, x.number) && StateLogic.episodeHasResults(x))) {
            const b = teamEpisodeBreakdown(draft, e.id, r.playerId);
            for (const [l, k] of [...b.started.map((x) => [x, 1] as const), ...b.benched.map((x) => [x, 0] as const)]) {
              const was = n_.get(l.c.id) ?? { n: 0, of: 0 };
              n_.set(l.c.id, { n: was.n + k, of: was.of + 1 });
            }
          }
          return { playerId: r.playerId, in: team.filter((c) => c.status === "active").length, team: team.map((c) => ({ ...face(c), ...(n_.has(c.id) ? { counted: n_.get(c.id)! } : {}) })), best: { of: best, tonight: 0 } };
        }
        const of = best && ep ? teamEpisodeBreakdown(draft, ep.id, r.playerId) : null;
        if (of) {
          const tonight = new Map([...of.started, ...of.benched].map((l) => [l.c.id, l.points]));
          const counts = new Set(of.started.filter((l) => l.points !== 0).map((l) => l.c.id));
          return {
            playerId: r.playerId,
            in: team.filter((c) => c.status === "active").length,
            team: team.map((c) => ({ ...face(c), points: tonight.get(c.id) ?? 0, counts: counts.has(c.id) })),
            best: { of: best!, tonight: of.lineup, ...(paid ? { all: true } : {}) },
          };
        }
        return { playerId: r.playerId, in: team.filter((c) => c.status === "active").length, team: team.map(face) };
      }),
    };
  }
  return null;
}

/** Group slots tonight, before the season's record of the episode is in (l8-p3-wa-shape.md A12): the groups play it as they went in, so a
 *  slot scores as its people do. A swap or a merge tonight is settled with the results. */
function groupsTonight(draft: LeagueState, n: number): LeagueState {
  const G = StateLogic.GroupSlotLogic;
  const ep = G.config(draft) ? draft.episodes.find((e) => e.number === n) : null;
  const was = ep && !ep.formatGroups ? G.record(draft, n - 1)?.end : null;
  if (ep && was?.divided) ep.formatGroups = { played: { groups: was.groups, sure: was.sure, apart: false }, end: was };
  return draft;
}

/** A seat's group slots tonight: the group each holds, its people, its points so far; null where the show isn't in groups any more. */
function slotsTonight(draft: LeagueState, ep: Episode, playerId: string): LiveSlot[] | null {
  const b = teamEpisodeBreakdown(draft, ep.id, playerId);
  const word = String((StateLogic.formatOf(draft) as { terms?: { tribe?: string } }).terms?.tribe ?? "group").toLowerCase();
  const offered = StateLogic.GroupSlotLogic.offered(draft, ep.number).groups.length > 0;
  const slots = b.slots.filter((s) => s.group || offered).map((s) => {
    const held = s.status === "held" || s.status === "waiting" ? s.group : null;
    // Before tonight's first result a slot waits on the episode: its people are the ones it was picked with.
    const people = s.members.length ? s.members : (StateLogic.GroupSlotLogic.latestPick(draft, playerId, s.slot, ep.number)?.pick?.members ?? []).flatMap((id) => draft.castaways.find((c) => c.id === id && c.status === "active") ?? []);
    return { group: held, word, colour: draft.tribes?.find((t) => t.name === held)?.color ?? null, points: Math.round(s.points * 10) / 10, members: held ? people.map((c) => ({ name: c.name, photo: publicMediaSrc(c.photoUrl) })) : [] };
  });
  return slots.length ? slots : null;
}

/** What a game of questions can still move tonight (finale-need.ts): the most a seat can gain on another, from the questions' points and the
 *  bets placed (`answers`, tonight's); null where it has no bound (a ranking, calls, a team that scores). `calls`: what the season's calls
 *  settled by the finale pay at most, which someone with nobody left can still earn. */
function boundsOf(draft: LeagueState, answers: { playerId: string; question: string; episode: number; answer: unknown }[], n: number, me: string, round = 0): { swing: number | null; calls: number } {
  type Ask = { id: string; asked?: string; answer?: string; points?: number; pick?: number; share?: string; rollover?: boolean; wager?: unknown; odds?: number | string; pays?: number[]; split?: { odds?: number } };
  const asks = (StateLogic.gameOf(draft).ask ?? []) as unknown as Ask[];
  const once = asks.filter((q) => q.asked === "once");
  const calls = once.reduce((t, q) => t + (q.points ?? 0) * (q.pick ?? 1), 0);
  const pieces = StateLogic.piecesOf(draft);
  // A bingo card holds eight lines at most.
  if (pieces.hasBingo) return { swing: 8 * pointsPerLine(draft), calls };
  if (!pieces.hasQuestions || pieces.hasRoster || once.length) return { swing: null, calls };
  const nightly = asks.filter((q) => q.wager == null);
  if (round && nightly.length === 1 && nightly[0].answer === "trivia") return { swing: round * (nightly[0].points ?? 1), calls };
  if (nightly.some((q) => !["person", "group", "yesNo", "choice", "number", "overUnder"].includes(q.answer ?? ""))) return { swing: null, calls };
  // A pot can have rolled over since the game began.
  const points = nightly.reduce((t, q) => t + (q.points ?? 0) * (q.pick ?? 1) * (q.rollover ? n : 1), 0);
  const stakes = new Map<string, { win: number; lose: number }>();
  for (const a of answers.filter((x) => x.episode === n)) {
    const q = asks.find((x) => x.id === a.question && x.wager != null);
    const stake = Number((a.answer as { stake?: unknown } | null)?.stake);
    if (!q || !Number.isFinite(stake)) continue;
    const was = stakes.get(a.playerId) ?? { win: 0, lose: 0 };
    stakes.set(a.playerId, { win: was.win + stake * Math.max(q.odds === "likely" ? MOST : Number(q.odds ?? 2) || 2, q.split?.odds ?? 0, ...(q.pays ?? [0]), 2), lose: was.lose + stake });
  }
  const others = [...stakes].filter(([id]) => id !== me).map(([, v]) => v.win);
  return { swing: points + Math.max(0, ...others, stakes.get(me)?.win ?? 0) + Math.max(0, ...[...stakes.values()].map((v) => v.lose)), calls };
}

/** A game's first night in its own terms (lane 7 part 4): modules.ts firstNightWords, with who you're with in couch teams. */
function firstNight(leadId: ModuleId, x: { draft: LeagueState; season: TableRow[]; match: MatchIn | null; raceTo: number | null; cutAfter: number | null; cutOut?: number | "half" | null; coop: { lives: number } | null; asks?: string | null }): string {
  const me = x.season.find((r) => r.you) ?? null;
  const mates = leadId === "teams" && me?.side ? x.season.filter((r) => !r.you && r.side?.id === me.side!.id).map((r) => r.name) : [];
  if (mates.length) return `you and ${mates.map((m) => m.split(" ")[0]).join(" and ")}`;
  return firstNightWords({ lead: leadId, match: x.match, mates, raceTo: x.raceTo, cutAfter: x.cutAfter, cutOut: x.cutOut, coop: x.coop, asks: x.asks, playing: x.season.length });
}

/** A game's lead and lifecycle words over the season as you've seen it, tonight's counted results in (the game-type plan's composer),
 *  said as Home's glance says them (couch-hub.ts standingWords; lane 7 part 4): episodes won counted, couch teams by the team, the
 *  cut with its episode, the end's "Your team won" and "The couch won", and tonight first (head to head's bye or game). `stage`: a game
 *  in stages' stage tonight, named before the fact ("New draft · 2.5 points behind Riley"). `view`: the league as you've seen it, through
 *  the episode before this one: what's settled (whether it's over, how far each seat went, who's next) is read there, never in tonight's
 *  draft, where the first moment scored read as the final's result (lane 7 part 11: "Jordan won" 15 minutes into it). */
function leadOfLive(draft: LeagueState, view: LeagueState, season: TableRow[], n: number, coop: { lives: number; result: "won" | "lost" | null } | null = null, byCalls = false, stage: string | null = null, seasonLast: number | null = null, before: TableRow[] = season, picks: Extract<LiveGamePicture, { kind: "picks" }>["picks"] | null = null, stuck: Set<string> | null = null, bounds: { swing: number | null; calls: number } | null = null, sealed: ReadonlySet<string> = NOBODY): Pick<LiveGame, "lead" | "life"> & { door: LiveDoor } {
  const page = compileGame(StateLogic.gameOf(draft) as unknown as Record<string, unknown>);
  const leadId = leadOf(page);
  const outIds = new Set(season.filter((r) => r.outAt != null || r.lives === 0).map((r) => r.playerId));
  // Head to head (BACKLOG 572.2, l2-shape.md §D): tonight's matchup at your moment, its score as counted so far ("Riley · up 3").
  const seat = season.find((r) => r.you)?.playerId ?? null;
  const mv = seat && StateLogic.MatchupLogic.on(draft) ? StateLogic.MatchupLogic.view(draft, seat) : null;
  const seen = mv && seat ? StateLogic.MatchupLogic.view(view, seat) : null;
  const nameOf = (id: string) => season.find((r) => r.playerId === id)?.name ?? null;
  let match: MatchIn | null = null;
  let live: { you: number; them: number } | null = null;
  let finalNow: string | null = null;
  let inFinal: { vs: string; you: number; them: number } | null = null;
  let final: NonNullable<LiveDoor["final"]> = [];
  if (mv && seen) {
    const played = mv.last && mv.last.episode === n ? mv.last : null;
    const tonight = played ?? (seen.next && seen.next.episode === n ? seen.next : null);
    match = matchOf(seen, seat, nameOf);
    if (tonight?.opponent && match) {
      // (Theirs isn't locked: who you play, and no score for them.)
      live = sealed.has(tonight.opponent) ? null : { you: played?.points ?? 0, them: played?.against ?? 0 };
      match = { ...match, next: nameOf(tonight.opponent), round: tonight.round != null && mv.playoffs ? roundName(tonight.round, mv.playoffs.rounds) : null };
      if (live && mv.playoffs && tonight.round === mv.playoffs.rounds) inFinal = { vs: nameOf(tonight.opponent) ?? "", ...live };
    }
    // The final being played: its two and their points so far, on the ladder for everyone and in the row of whoever's out of it ("The
    // final: Alex 3, Jordan 1.5").
    const po = mv.playoffs;
    const fin = po && po.bracket.length === po.rounds ? po.bracket[po.rounds - 1] : null;
    const g = fin?.episode === n ? fin.games[0] : null;
    const hid = [g?.a, g?.b].some((id) => id && sealed.has(id));
    const [a, b] = [g?.a, g?.b].map((id) => (id ? (nameOf(id)?.split(" ")[0] ?? null) : null));
    if (match?.out && g && a && b) finalNow = fin!.played && !hid ? `The final: ${a} ${num(g.aPoints ?? 0)}, ${b} ${num(g.bPoints ?? 0)}` : `The final: ${a} and ${b}`;
    const two = g && a && b && !hid ? ([[g.a!, g.aPoints], [g.b!, g.bPoints]] as const).map(([id, points]) => ({ row: season.find((r) => r.playerId === id), points: points ?? 0 })) : [];
    if (two.length && two.every((t) => t.row)) final = two.map((t) => ({ playerId: t.row!.playerId, userId: t.row!.userId, name: t.row!.name, points: t.points }));
  }
  // A cut to come (a guillotine): your side of it after tonight's episode, as the page's plate says it ("At risk · 1 point from safe").
  const rule = StateLogic.KnockoutLogic.parts(draft)?.cuts?.[0];
  const lastEp = StateLogic.endEpisode(draft) ?? StateLogic.lastEpisode(draft);
  const coming = rule ? nextCut(rule, StateLogic.GhostLogic.startFor(draft, seat ?? "") ?? 1, n - 1, lastEp) : null;
  const stand = rule && coming ? StateLogic.KnockoutLogic.standing(view, { number: n, totals: new Map(season.map((r) => [r.playerId, r.total])) }) : null;
  const side = seat && !outIds.has(seat) ? cutSide(stand, seat) : null;
  // The cut's episode with it, as Home and the slide say it ("1 point from safe · cut after Ep 6").
  const cut = side ? { ...side, after: coming?.after ?? null, rule: cutRule(stand, coming?.after, rule!.out) } : null;
  // A game won by episodes won: each seat's count (the table's total is its points: the row said "21 episodes won").
  // (As the night began: the episode under way is nobody's yet.)
  const weeksWon = StateLogic.gameOf(draft).rank.by === "weeks" ? new Map(StateLogic.computeScores(view).map((r) => [r.playerId, r.weeks?.won ?? 0])) : null;
  // Couch teams: a seat's place is its team's (the row read seat by seat: "3rd · tied with 2 others").
  const placeOf = (r: TableRow) => r.side?.place ?? r.place;
  const seasonOnly = askedOnce(page);
  const words = leadWords({
    lead: leadId,
    cut,
    tonight: true,
    finalNow,
    once: seasonOnly,
    held: isBank(draft),
    seats: season.map((r) => ({ name: r.name, place: placeOf(r), value: weeksWon ? (weeksWon.get(r.playerId) ?? 0) : r.record ? r.record.wins + r.record.ties / 2 : r.total, you: r.you, out: outIds.has(r.playerId), lives: r.lives ?? null, record: r.record ?? null, side: r.side ? { id: r.side.id, points: r.side.points } : null, split: r.split ?? null, ...(r.alone !== undefined ? { alone: r.alone } : {}) })),
    raceTo: page.facts.raceTo,
    unit: season.length === 1 && isBank(draft) ? "bank" : page.main === "card" ? "lines" : byCalls ? "calls" : page.rank === "worth" ? "worth" : "points",
    match,
    live,
    coop,
  });
  // No place before a point (lane 5's end: Long Game's chip said "1st" with every call waiting on the finale): a game of season calls
  // says when it scores; any other points game nobody has scored in yet, that nobody has.
  // A bank where everyone still holds what they started with (the check: "1st" beside "New", every seat "1st · 500") is level too. (Alone in it, the same of theirs.)
  const bankStart = (StateLogic.gameOf(draft) as unknown as { score?: { bank?: { start?: number } | null } }).score?.bank?.start ?? 0;
  const scoreless = (words.yet && !words.chip) || (leadId === "points-race" && season.length === 1 && season[0].alone === null && (season[0].total === 0 || season[0].total === bankStart) && !season[0].record && season[0].lives == null && !coop);
  const lead0 = scoreless
    ? { module: leadId, line: YET[seasonOnly ? "once" : "each"], chip: seasonOnly ? "Finale" : "New", fact: YET[seasonOnly ? "once" : "each"] }
    : { module: leadId, line: words.line, chip: words.chip, fact: words.fact };
  const lead = stage ? { ...lead0, fact: `${stage} · ${lead0.fact.charAt(0).toLowerCase()}${lead0.fact.slice(1)}` } : lead0;
  // The door's ladder: its unit on each row where it isn't points, the bars where they're the measure, the cut, tonight's game, teams.
  const sides = new Map<string, { id: string; place: number; points: number; you: boolean; seats: string[] }>();
  for (const r of season) {
    if (!r.side) continue;
    const t = sides.get(r.side.id) ?? { id: r.side.id, place: r.side.place, points: r.side.points, you: false, seats: [] };
    t.seats.push(r.playerId);
    t.you ||= r.you;
    sides.set(r.side.id, t);
  }
  // A bank (lane 7 part 5): its standing is the bank, whole, never a points race with bars.
  const bank = isBank(draft);
  const door: LiveDoor = {
    bars: leadId === "race" ? "finish" : bank || leadId === "head-to-head" || leadId === "weeks-won" || leadId === "worth" ? null : "leader",
    to: leadId === "race" ? (page.facts.raceTo ?? null) : null,
    cut: stand && coming?.after != null ? { after: coming.after, going: stand.going } : null,
    tonight: mv && seat ? { vs: match?.next ?? null, bye: match?.bye ?? null, ...(match?.next ? { score: live } : {}) } : null,
    final: match?.out && final.length ? final : null,
    teams: leadId === "teams" && sides.size ? [...sides.values()].sort((a, b) => a.place - b.place || b.points - a.points) : null,
  };
  // Each row's number in the unit where it isn't points, as the slide's ladder says it ("2–0–2", "4 won", "$180").
  const shown = (r: TableRow): string | undefined =>
    leadId === "head-to-head" ? recordWords(r.record) : weeksWon ? `${weeksWon.get(r.playerId) ?? 0} won` : bank ? Math.round(r.total).toLocaleString("en-US") : leadId === "worth" ? `$${(Math.round(r.total * 10) / 10).toLocaleString("en-US")}` : undefined;
  const ran = (r: TableRow) => {
    const run = seen ? playoffRun(seen.playoffs, r.side?.id ?? r.playerId) : null;
    // Tonight's points in the final beside it: what puts one over the other so far (the check: two rows "In the final", 1st and 2nd).
    const tonight = run?.how === "in" ? final.find((f) => f.playerId === r.playerId) : null;
    return run ? [runWords(run), tonight ? num(tonight.points) : null].filter((x) => x != null).join(" · ") : undefined;
  };
  door.row = (r: TableRow) => ({ shown: shown(r), ran: ran(r), out: outIds.has(r.playerId) || undefined, side: r.side?.id });
  const start = StateLogic.GhostLogic.startFor(draft, season.find((r) => r.you)?.playerId ?? "") || 1;
  // The game's last episode: where it ends early or by its span, else the season's last (the finale read as mid-season without it).
  const last = StateLogic.lastEpisode(view) ?? StateLogic.endEpisode(view) ?? seasonLast;
  let state: LifeState = "mid";
  const goalsEp = draft.episodes.find((e) => e.number === n) ?? draft.episodes[0];
  const goals = goalsEp ? goalCounts(draft, goalsEp) : null;
  if (StateLogic.gameOver(view)) state = "end";
  else if (start > n) state = "before";
  // A game's first night at your moment, before anyone in it has scored: "New", never a place everyone shares.
  // (Level on something else, a market's worth or an Outlast's head start, it's still the first night till the episode has a result.)
  else if (start === n && (season.every((r) => r.total === 0) || !draft.episodes.some((e) => e.number === n && StateLogic.episodeHasResults(e)))) return { lead, door, life: { state: "before", line: `First night · ${firstNight(leadId, { draft, season, match, raceTo: page.facts.raceTo ?? null, cutAfter: cut?.after ?? null, cutOut: rule?.out ?? null, coop, asks: goals ? `${goals.of} goals an episode` : StateLogic.SecretRoleLogic.of(draft)?.count === 1 ? `one of you is the ${StateLogic.SecretRoleLogic.of(draft)!.name}` : asksOf(draft) })}`, chip: "New" } };
  else if (last != null && n === last) state = "final";
  // The finale: what makes you win, and what each one has to make up. A pool's lives, a run and episodes won are read as the night began
  // (the draft counts tonight for them already); points as they stand at your moment.
  if (state === "final") {
    const nightly = leadId === "streak" || leadId === "weeks-won" || leadId === "still-in";
    const game = StateLogic.gameOf(draft) as unknown as { get?: { second?: unknown }; score?: { saves?: "one" | "third" | "most" | "all" } };
    const pickOf = (r: TableRow) => {
      const pick = picks?.find((p) => p.playerId === r.playerId)?.castaway ?? null;
      return { pick, ...(pick ? { pickCalled: calledOf(draft.castaways.find((c) => c.name === pick)) } : {}) };
    };
    const need = finaleNeed({
      lead: leadId,
      unit: bank ? "bank" : page.rank === "worth" ? "worth" : "points",
      raceTo: page.facts.raceTo,
      coop: coop ? { lives: coop.lives, saves: game.score?.saves ?? "one" } : null,
      final: match?.out ? null : inFinal,
      picks: game.get?.second ? 2 : 1,
      swing: bounds?.swing ?? null,
      calls: bounds?.calls ?? 0,
      seats: (nightly ? before : season).map((r) => ({ id: r.playerId, name: r.name, you: r.you, value: weeksWon ? (weeksWon.get(r.playerId) ?? 0) : r.total, stuck: stuck?.has(r.playerId) ?? false, out: outIds.has(r.playerId) || r.outAt != null, lives: r.lives ?? null, running: r.week === r.total, ...(picks ? pickOf(r) : {}), side: r.side ? { id: r.side.id, points: r.side.points } : null })),
    });
    door.need = need.line;
    const plain = door.row;
    door.row = (r: TableRow) => ({ ...plain?.(r), ...(need.rows[r.playerId] ? { sub: need.rows[r.playerId] } : {}) });
  }
  if (state === "mid") return { lead, door, life: null };
  const me0 = season.find((r) => r.you) ?? null;
  const me = me0 ? { ...me0, place: placeOf(me0) } : null;
  const top = season.filter((r) => placeOf(r) === 1);
  // How it was won, as Home and the Games row say it (couch-hub.ts): "reached 50 first", "won the final", "won by 6 points".
  const how = state === "end" ? endHowOf({ lead: leadId, seats: season.map((r) => ({ place: placeOf(r), value: weeksWon ? (weeksWon.get(r.playerId) ?? 0) : r.total, lives: r.lives ?? null, out: outIds.has(r.playerId), side: r.side ? { id: r.side.id, points: r.side.points } : null, ...(r.record ? { wins: r.record.wins } : {}) })), coop, unit: bank ? "bank" : page.main === "card" ? "lines" : byCalls ? "calls" : page.rank === "worth" ? "worth" : "points", raceTo: page.facts.raceTo, cut: !!rule, final: !!seen && wonFinal(seen.playoffs) }) : null;
  const alone = season.length === 1 && me?.alone !== undefined ? aloneEnd({ lives: me.lives ?? null, out: outIds.has(me.playerId), alone: me.alone }, words) : null;
  const w = lifeWords({
    alone,
    life: state,
    game: "",
    starts: start,
    playing: season.length,
    winners: top.map((r) => (r.you ? "You" : r.name)),
    how,
    you: me ? { place: me.place, tied: season.some((r) => r.playerId !== me.playerId && placeOf(r) === me.place && r.side?.id !== me.side?.id), won: me.place === 1 } : null,
  });
  // A game won together says so at its end, as Home and the slide do ("The couch won", "Your team won").
  const together = state === "end" ? togetherWords({ how, alone: season.length === 1, coop, teams: leadId === "teams" ? season.map((r) => ({ name: r.name, place: placeOf(r), side: r.side?.id ?? null, you: r.you })) : null }) : null;
  // The finale is the episode you're watching (lane 7 part 4): "Finale · 2 points behind Jordan", never "Finale next".
  // A playoff round leads its own line ("Final · up 3 on Jordan", "The final: Alex 3, Jordan 1.5").
  const finale = state !== "final" ? null : (live && match?.round) || finalNow ? lead0.fact : `Finale · ${lead0.fact.charAt(0).toLowerCase()}${lead0.fact.slice(1)}`;
  return { lead, door, life: { state, line: together ?? finale ?? w.line, chip: w.chip } };
}

export async function liveGames(userId: string, seasonId: string, n: number, couchId: string | null, seen: LiveSeen[]): Promise<LiveGames> {
  if (!couchId) return { games: [], yours: {}, moved: {} };
  const [{ rows: leagues }, { rows: cast }, { rows: merged }] = await Promise.all([
    pool.query<{ id: string; name: string; player_id: string; term: string | null }>(
      `SELECT l.id, l.name, m.player_id, s.episode_term AS term
         FROM leagues l ${LEAGUE_SEASON_JOIN}
         JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $3
        WHERE ss.id = $1 AND l.couch_id = $2 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''
        ORDER BY l.created_at`,
      [seasonId, couchId, userId]
    ),
    pool.query<{ id: string; name: string }>("SELECT id, name FROM season_cast WHERE season_id = $1", [seasonId]),
    pool.query<{ post_merge: boolean }>(
      "SELECT post_merge FROM season_decisions WHERE season_id = $1 AND episode_number < $2 AND status = 'accepted' ORDER BY episode_number DESC LIMIT 1",
      [seasonId, n]
    ),
  ]);
  if (!leagues.length) return { games: [], yours: {}, moved: {} };
  const states = await statesOf(leagues.map((l) => l.id));
  // A bounty's votes and a twist chosen since the league was last written are stamped on read, as every other read does (lane 8 part 3).
  await Promise.all(
    leagues.map(async (l) => {
      const st = StateLogic.migrateLeagueState(structuredClone(states.get(l.id))) as LeagueState;
      if (!StateLogic.BountyLogic.of(st) && !StateLogic.TwistLogic.of(st) && !StateLogic.SecretRoleLogic.of(st)) return;
      await stampAirTimes(pool, st, l.id).then(() => states.set(l.id, st), (e) => console.error("[live-games] couldn't stamp a game's rules:", e));
    })
  );
  // A game in stages is one game here (lane 3 part 5: the watch along listed it and each stage, its own chip "1st · tied" off its own
  // empty table): its stages are left out, and the game reads its overall through the stages' walk at your mark, as its page does.
  // Tonight's points in its current stage are added to the walk below, so they move the overall as the night goes (BACKLOG 579).
  // The season's last episode (a game without its own end finishes with it: its finale is the season's, as Home reads it).
  const seasonEnd = seasonSchedules([seasonId]).then((m) => m.get(seasonId)?.episodeCount ?? null);
  const stageIds = new Set(leagues.filter((l) => (states.get(l.id) as LeagueState | undefined)?.settings?.stageOf).map((l) => l.id));
  // Each stage's own name and episodes, for its game's row (lane 7 part 4: "New draft · 2.5 points behind Riley").
  const stageSpans = leagues
    .filter((l) => stageIds.has(l.id))
    .map((l) => {
      const st = StateLogic.migrateLeagueState(structuredClone(states.get(l.id))) as LeagueState;
      return { id: l.id, state: st, to: StateLogic.lastEpisode(st), of: (st.settings as { stageOf?: string }).stageOf ?? "", name: l.name.split(" · ").slice(1).join(" · ") || l.name, from: (StateLogic.startEpisode(st) as number | null) ?? 1 };
    });
  const stageNow = (id: string) => stageSpans.filter((s) => s.of === id && s.from <= n).sort((a, b) => b.from - a.from)[0] ?? null;
  for (const id of stageIds) leagues.splice(leagues.findIndex((l) => l.id === id), 1);
  const ids = leagues.map((l) => l.id);
  // What the rest hangs on, asked together (they were asked one after another, seven waits a look every few seconds of a night).
  const [seasonLast, walks, { rows: seats }, serverKnows, { rows: answerRows }, deals] = await Promise.all([
    seasonEnd,
    Promise.all(
      leagues
        .filter((l) => StateLogic.StageLogic.on(StateLogic.migrateLeagueState(structuredClone(states.get(l.id)))))
        .map(async (l) => [l.id, await stageWalk(l.id, StateLogic.migrateLeagueState(structuredClone(states.get(l.id))), { userId })] as const)
    ).then((xs) => new Map(xs)),
    // Each seat's account, for faces (a computer player has none).
    pool.query<{ league_id: string; player_id: string; user_id: string | null }>("SELECT league_id, player_id, user_id FROM league_memberships WHERE league_id = ANY($1::uuid[])", [ids]),
    // What only the server knows of a game's answers (a trivia round's key, an episode's facts, the couch's word), as you've seen it: graded
    // without it, a game of trivia said "New · No points yet" on the watch along all season (lane 7 part 17).
    Promise.all(
      leagues.map(async (l) => {
        const st = StateLogic.migrateLeagueState(structuredClone(states.get(l.id))) as LeagueState;
        if (!StateLogic.piecesOf(st).hasQuestions) return [l.id, {}] as const;
        const facts = await serverFacts(st, StateLogic.GhostLogic.viewFor(st, l.player_id, n - 1), l.id, n - 1).catch((e) => (console.error("[live-games] couldn't read a game's facts:", e), {}));
        return [l.id, facts] as const;
      })
    ).then((xs) => new Map(xs)),
    // A game of questions ranks by its graded answers (round e3b: a bank's rows read "1st · 0.0", every seat level on nothing).
    pool.query<{ league_id: string; player_id: string; question: string; episode: number; answer: unknown; late: number; changes: number; guessed: boolean }>(
      "SELECT league_id, player_id, question, episode, answer, late, changes, guessed FROM game_answers WHERE league_id = ANY($1::uuid[])",
      [ids]
    ),
    // A game of secret roles: whether you're one of them, for your own door only (roles.ts: each seat learns its own).
    Promise.all(leagues.filter((l) => StateLogic.SecretRoleLogic.of(StateLogic.migrateLeagueState(structuredClone(states.get(l.id))))).map(async (l) => [l.id, (await readDeal(pool, l.id).catch(() => null))?.holders ?? null] as const)).then((xs) => new Map(xs)),
  ]);
  const userOf = (leagueId: string) => (pid: string) => seats.find((s) => s.league_id === leagueId && s.player_id === pid)?.user_id ?? null;
  const counted = countable(seen);
  // (A guess put in for you waits while the question's still yours to answer: StateLogic.GuessLogic.)
  const answersFor = new Map(
    leagues.map((l) => {
      const all = answerRows.filter((a) => a.league_id === l.id).map((a) => ({ playerId: a.player_id, question: a.question, episode: a.episode, answer: a.answer, late: a.late, changes: a.changes, ...(a.guessed ? { guessed: true as const } : {}) }));
      return [l.id, StateLogic.GuessLogic.answersFor(StateLogic.migrateLeagueState(structuredClone(states.get(l.id))) as LeagueState, all, l.player_id, n - 1)] as const;
    })
  );
  const answersOf = (id: string) => answersFor.get(id) ?? [];
  const postMerge = !!merged[0]?.post_merge;
  // Lane 5 (C17, C20): a game scored by the show's calls or by bingo lines ranks by them (they're outside its state), as its page does
  // (season-games.ts readViewWithCalls): through the episode before this one, never tonight's.
  const outside = new Map(
    await Promise.all(
      leagues.map(async (l) => {
        const st = StateLogic.migrateLeagueState(structuredClone(states.get(l.id))) as LeagueState;
        const pieces = StateLogic.piecesOf(st);
        const calls = pieces.hasCalls && !StateLogic.pickEmCallsOn(st);
        if (!pieces.hasBingo && !calls) return [l.id, null] as const;
        const o = { state: st, couchId, seasonId, playerId: l.player_id, userId, mark: n - 1, userOf: userOf(l.id) };
        const read = await (pieces.hasBingo ? leagueBingo(o) : leagueCalls(o)).catch(() => null);
        return [l.id, read ? { read, kind: pieces.hasBingo ? ("card" as const) : ("calls" as const) } : null] as const;
      })
    )
  );
  // How far everybody in a game with a lineup has watched: who can still change who they start tonight (docs/design-round/h2h-spec.md; every game of them, not only a head to head).
  const memo: MarkMemo = new Map();
  const marks = new Map(
    await Promise.all(
      leagues.map(async (l) => {
        const st = StateLogic.migrateLeagueState(structuredClone(states.get(l.id))) as LeagueState;
        return [l.id, StateLogic.piecesOf(st).hasActiveRoster ? await paceMarks(l.id, st, pool, memo).catch(() => new Map<string, number>()) : null] as const;
      })
    )
  );
  const yours: Record<string, number> = {};
  const moved: Record<string, Record<string, number>> = {};
  const games = leagues.map((l, i): LiveGame => {
    const state = StateLogic.StageLogic.withWalk(StateLogic.migrateLeagueState(structuredClone(states.get(l.id))), walks.get(l.id) ?? null);
    // As you've seen it: through the episode before this one (tonight's research, if it's in, stays out of your copy).
    const out = outside.get(l.id) ?? null;
    const copy = StateLogic.GhostLogic.viewFor(state, l.player_id, n - 1) as LeagueState;
    // Who somebody else starts tonight is theirs till it locks: as it airs, and at your own pace till they've started watching too.
    const airs = copy.episodes.find((e) => e.number === n)?.airsAt;
    const early = !!airs && Date.parse(airs) > Date.now();
    const pace = marks.get(l.id);
    const sealed = new Set(
      StateLogic.piecesOf(copy).hasActiveRoster ? copy.players.filter((p) => p.id !== l.player_id && (early || (!!pace && othersCanSet(state, pace, l.player_id, p.id, n) !== false))).map((p) => p.id) : []
    );
    const seenView = withoutLineups(copy, n, sealed);
    const view = out?.read.lines ? StateLogic.AnswerLogic.withLines(seenView, out.read.lines) : seenView;
    // A lineup is the night's (Round 2i's card): its table ranks tonight's lineups; the rest rank the season. The same for the
    // draft without a result, so what a result is worth to you compares like with like (it compared tonight with the season: -88).
    // `with_`: the results the draft has in it, so a stage's picture has the same ones (with every one, no result was worth anything).
    const ranked = (draft: LeagueState, with_: typeof counted = counted): { rows: TableRow[]; season: TableRow[]; picture: LiveGamePicture | null } => {
      const graded = StateLogic.piecesOf(draft).hasQuestions ? StateLogic.AnswerLogic.grade(draft, answersOf(l.id), { ...StateLogic.AnswerLogic.facts(draft), ...serverKnows.get(l.id) }).points : null;
      const t = tableOf(draft, l.player_id, userOf(l.id), graded ? (pid: string) => graded.get(pid) ?? 0 : out?.read.right);
      const sd = stageView ? stageOn(with_) : null;
      const picture = sd ? pictureOf(sd, n, tableOf(sd, l.player_id, userOf(l.id)), false, early ? new Set(sd.players.filter((p) => p.id !== l.player_id).map((p) => p.id)) : NOBODY) : pictureOf(draft, n, t, StateLogic.gameOver(view), sealed);
      return { rows: picture?.kind === "lineup" ? tonightOf(t, picture) : t, season: t, picture };
    };
    // A game in stages plays tonight's stage (lane 8 part 3): your people and everyone's are the stage's, and its points so far are on the
    // walk, so the overall moves with them. (A stage of questions, calls or cards waits for its results: its night is outside its state.)
    const span = StateLogic.StageLogic.on(state) ? stageNow(l.id) : null;
    const playing = span && (span.to == null || span.to >= n) && span.state.players.some((p) => p.id === l.player_id) ? span : null;
    const stageView = playing && StateLogic.piecesOf(playing.state).hasRoster && !StateLogic.piecesOf(playing.state).hasQuestions ? StateLogic.GhostLogic.viewFor(playing.state, l.player_id, n - 1) : null;
    const stageOn = (with_: typeof counted) => (stageView ? draftState(stageView, n, with_, cast, postMerge) : null);
    const draftOf = (with_: typeof counted): LeagueState => {
      const d = groupsTonight(draftState(view, n, with_, cast, postMerge), n);
      const sd = with_.length ? stageOn(with_) : null;
      if (!sd || !d.stageWalk) return d;
      const rows = tableOf(sd, l.player_id, userOf(l.id)).map((r) => ({ playerId: r.playerId, points: r.total, place: r.place }));
      return { ...d, stageWalk: { ...d.stageWalk, stages: d.stageWalk.stages.map((s) => (s.leagueId === playing!.id ? { ...s, entries: [...s.entries.filter((e) => e.episode < n), { episode: n, over: false, rows }] } : s)) } };
    };
    const table = (with_: typeof counted): TableRow[] => ranked(draftOf(with_), with_).rows;
    // A game over before tonight (a short game; lane 7 part 5) has no tonight: its ladder is the season's, never tonight's lineups' (part
    // 11: a head to head's end ranked everyone on the points of a night it didn't play).
    const over = StateLogic.gameOver(view);
    const drafted = over ? view : draftOf(counted);
    const { rows: nightly, season, picture: shaped } = ranked(drafted);
    const rows = over ? season : nightly;
    // Co-op (lane 4, A27): the couch's lives at your mark (its answers walked as the page walks them) and tonight's answers, another's
    // sealed until the episode's lock (A4's one gate), for the chip's hearts, the row's "Your answer" and the door's rows.
    const walk = StateLogic.piecesOf(view).hasCoop ? StateLogic.AnswerLogic.walk(view, answersOf(l.id), StateLogic.AnswerLogic.facts(view)) : null;
    const coop = walk?.coop ?? null;
    const ask = coop ? ((StateLogic.gameOf(view).ask ?? []) as unknown as { id: string; ask?: string }[])[0] : undefined;
    const tonightEp = drafted.episodes.find((e) => e.number === n);
    const sealedNow = !!tonightEp?.airsAt && Date.parse(tonightEp.airsAt) > Date.now();
    const picture: LiveGamePicture | null = coop
      ? {
          kind: "picks",
          livesOf: null,
          coop: { lives: coop.lives, of: coop.of, question: ask?.ask ?? null },
          picks: season.map((r) => {
            const a = ask ? answersOf(l.id).find((x) => x.playerId === r.playerId && x.question === ask.id && x.episode === n) : undefined;
            if (a && !r.you && sealedNow) return { playerId: r.playerId, castaway: null, streak: 0, out: false, sealed: true };
            const [said, second, ...more] = (Array.isArray(a?.answer) ? a.answer : [a?.answer]).flatMap((id) => drafted.castaways.find((c) => c.id === id)?.name ?? []);
            return { playerId: r.playerId, castaway: said ?? null, ...(second ? { second } : {}), ...(more.length ? { more } : {}), ...(a?.guessed ? { guessed: true as const } : {}), streak: 0, out: false };
          }),
        }
      : out
        ? { kind: out.kind, episode: n }
        : (shaped ?? (StateLogic.piecesOf(view).hasQuestions ? { kind: "sheet", episode: n } : null));
    // A game won by episodes won stands as the night began; tonight's points say who's ahead in this one.
    const began = ranked(view).season;
    const weekly = StateLogic.gameOf(view).rank.by === "weeks" && !over;
    // (A head to head with a lineup still sealed has nobody's win in it yet.)
    const standing = weekly || (sealed.size && StateLogic.MatchupLogic.on(view)) ? began : season;
    const stuck = new Set(shaped?.kind === "team" ? shaped.players.filter((p) => !p.in && !p.best?.all).map((p) => p.playerId) : []);
    const { lead, life, door: { row: extras, ...door } } = leadOfLive(drafted, view, standing, n, coop ? { lives: coop.lives, result: coop.result } : null, out?.kind === "calls", stageNow(l.id)?.name ?? null, seasonLast, began, shaped?.kind === "picks" && !shaped.scored ? shaped.picks : null, stuck, boundsOf(drafted, answersOf(l.id), n, l.player_id, (serverKnows.get(l.id) as { trivia?: Map<number, unknown[]> } | undefined)?.trivia?.get(n)?.length ?? 0), sealed);
    // What the game's own rule does (lane 8 part 3): for the row's line and cells, and the door's parts.
    const me = l.player_id;
    const subs = new Map<string, string>();
    if (tonightEp && !over) {
      const first = (s: string) => s.split(" ")[0];
      const seatName = (id: string) => season.find((r) => r.playerId === id)?.name ?? "";
      const rule = ruleLine(drafted, tonightEp, me);
      const bounty = StateLogic.BountyLogic.of(view);
      const roles = StateLogic.SecretRoleLogic.of(view);
      const holders = deals.get(l.id) ?? null;
      door.rule = rule;
      door.rules = [
        StateLogic.gameOf(view).rank.by === "weeks" && goalCounts(drafted, tonightEp) ? "Most goals wins the episode" : null,
        bounty ? `${num(bounty.points)} ${bounty.points === 1 ? "point" : "points"} when your ${StateLogic.piecesOf(view).hasActiveRoster ? "starter votes out someone else's" : "team votes out someone else's"}` : null,
        roles && !StateLogic.SecretRoleLogic.known(view)
          ? `${roles.count === 1 ? "One" : roles.count} of you ${roles.count === 1 ? "is" : "are"} the ${roles.name}${roles.count === 1 ? "" : "s"}${life?.state === "final" ? ": their points land after tonight" : ""}`
          : null,
      ].filter((x): x is string => !!x);
      door.role = roles && holders && !StateLogic.SecretRoleLogic.known(view) ? { name: roles.name, mine: holders.includes(me) } : null;
      door.news = rule ? rule.replace(/, chosen by .*/, "") : null;
      const goals = goalCounts(drafted, tonightEp);
      if (goals) {
        const mine = goals.seats.get(me)?.hit ?? 0;
        const theirs = sealedNow ? [] : season.filter((r) => !r.you).map((r) => ({ name: first(r.name), hit: goals.seats.get(r.playerId)?.hit ?? 0 })).sort((a, b) => b.hit - a.hit);
        const best = theirs[0] ?? null;
        const top = theirs.filter((x) => x.hit === best?.hit).map((x) => x.name);
        const whom = top.length > 2 ? `${top[0]} and ${top.length - 1} more` : top.join(" and ");
        const count = goals.once ? `${mine} of ${goals.of} goals` : `${mine} ${mine === 1 ? "goal" : "goals"}`;
        door.news = !mine && !best?.hit ? `${goals.of} goals tonight` : `${count}${best ? ` · ${best.hit > mine ? `${whom} ${top.length > 1 ? "have" : "has"} ${best.hit}` : best.hit === mine ? `level with ${whom}` : "the most tonight"}` : ""}`;
        door.goals = (goalsOf(drafted, tonightEp, me) ?? []).map((g) => ({ ...g, also: sealedNow ? [] : g.also.map((id) => ({ id: userOf(l.id)(id) ?? id, name: seatName(id) })) }));
        for (const r of season) {
          const s = goals.seats.get(r.playerId);
          if (!s || (sealedNow && !r.you)) continue;
          const who = s.people.map((p) => calledOf(p));
          if (!who.length) subs.set(r.playerId, r.you ? "No picks" : "No picks yet");
          else subs.set(r.playerId, `${who.join(", ")} · ${s.hit} ${s.hit === 1 ? "goal" : "goals"}`);
        }
      }
      if (stageView && playing) {
        const t = tableOf(stageOn(counted)!, me, userOf(l.id));
        const mineAt = t.find((r) => r.you);
        if (t.some((r) => r.total !== t[0].total) && mineAt) {
          // Your place in the stage and the gap overall, each named (the check: "New draft · 4.5 points behind Jordan" read as the stage's gap).
          const gap = /(\S+) points? (behind|ahead)/.exec(lead.fact);
          const line = `${ordinal(mineAt.place)} in ${playing.name}${gap ? ` · ${gap[1]} ${gap[2]} overall` : ""}`;
          lead.fact = line;
          if (life?.state === "final") life.line = `Finale · ${line}`;
        }
        if (t.some((r) => r.total !== t[0].total)) for (const r of t) subs.set(r.playerId, `${r.outAt != null ? "Out of" : `${ordinal(r.place)} in`} ${playing.name}`);
      }
      const slots = StateLogic.GroupSlotLogic.config(drafted) ? slotsTonight(drafted, tonightEp, me) : null;
      if (slots) {
        door.slots = slots;
        door.slotsBy = Object.fromEntries(season.filter((r) => r.you || !sealedNow).map((r) => [r.playerId, slotsTonight(drafted, tonightEp, r.playerId) ?? []]));
      }
      // What tonight has added to each one's points so far, under their name, where points are the measure.
      if (counted.length && (weekly || ["points-race", "race", "still-in"].includes(lead.module)) && !goals && !(stageView && playing) && !(shaped?.kind === "picks") && !season.some((r) => r.lives != null)) {
        const was = new Map(began.map((r) => [r.playerId, r.total]));
        const added = season.map((r) => ({ id: r.playerId, v: Math.round((r.total - (was.get(r.playerId) ?? 0)) * 10) / 10 }));
        const top = Math.max(...added.map((x) => x.v));
        const leaders = added.filter((x) => x.v === top);
        if (added.some((x) => x.v)) for (const x of added) subs.set(x.id, `${signed(x.v)} tonight${weekly && top > 0 && x.v === top ? (leaders.length > 1 ? " · level" : " · leading") : ""}`);
      }
      door.moved = bountyRows(drafted, tonightEp, me);
    }
    // A game played on goals, over: how many each one hit in all, under their episodes won.
    if (over) {
      const nights = view.episodes.filter((e) => StateLogic.inPlay(view, e.number) && StateLogic.episodeHasResults(e)).flatMap((e) => goalCounts(view, e) ?? []);
      if (nights.length) for (const r of season) subs.set(r.playerId, ((k) => `${k} ${k === 1 ? "goal" : "goals"}`)(nights.reduce((t, x) => t + (x.seats.get(r.playerId)?.hit ?? 0), 0)));
    }
    if (StateLogic.StageLogic.on(view)) door.stages = stageTrack(view, n);
    if (StateLogic.BountyLogic.of(view) || StateLogic.SecretRoleLogic.of(view) || StateLogic.TwistLogic.of(view)) door.changes = seasonChanges(view, me);
    // A game over has no picks, answers or calls tonight, only how it ended (co-op keeps the couch's hearts with its result).
    // A lineup game over (lane 7 part 10): the season's bench for each seat, for the door (its tonight is gone).
    if (over && StateLogic.piecesOf(view).hasActiveRoster) {
      const nameOf = (id: string) => view.castaways.find((c) => c.id === id)?.name ?? "";
      door.bench = season.map((r) => ({ playerId: r.playerId, ...seasonBench(weeksOf(view, r.playerId).map((w) => ({ episode: w.episode, bench: w.bench.map((b) => ({ name: nameOf(b.id), points: b.points })) }))) }));
    }
    const pictured: LiveGamePicture | null = over ? (picture?.kind === "team" && picture.players.some((p) => p.best) ? picture : picture?.kind === "picks" && picture.coop ? { ...picture, coop: { ...picture.coop, result: coop?.result ?? null }, picks: [] } : null) : picture;
    const subOf = (r: TableRow) => { const x = extras?.(r) ?? {}; const s = [subs.get(r.playerId), x.sub].filter(Boolean).join(" · "); return { ...x, ...(s ? { sub: s } : {}) }; };
    const rowOf = (r: TableRow): LiveGameRow => ({ playerId: r.playerId, userId: r.userId, name: r.name, color: view.players.find((p) => p.id === r.playerId)?.color ?? "#75708a", you: r.you, rank: r.rank, place: r.place, total: r.total, ...(r.split ? { split: r.split } : {}), ...doorRow(subOf(r)) });
    // What each result is worth to you (your first game's: the line's +1.5; every game's newest eight: the moment card's "LL +5"),
    // as the draft with it less the draft without it.
    const mine = (t: TableRow[]) => t.find((r) => r.you)?.total ?? 0;
    const all = mine(rows);
    // Nor does a night move a head to head you're out of (the check: "Rivals +1.5" for a seat beaten in the semifinal).
    const run = StateLogic.MatchupLogic.on(view) ? playoffRun(StateLogic.MatchupLogic.view(view, l.player_id)?.playoffs, StateLogic.MatchupLogic.sideOf(view)(l.player_id)) : null;
    for (const r of over || (run && run.how !== "in") ? [] : i === 0 ? counted : counted.slice(-8)) {
      const d = all - mine(table(counted.filter((x) => x.id !== r.id)));
      if (!d) continue;
      const v = Math.round(d * 100) / 100;
      if (i === 0) yours[r.id] = v;
      (moved[r.id] ??= {})[l.id] = v;
    }
    // Your season call (the once-asked "Who wins?" settled by who wins), as you made it.
    const once = ((StateLogic.gameOf(view).ask ?? []) as unknown as { id: string; asked?: string; answer?: string; settle?: { take?: string } }[]).find((q) => q.asked === "once" && q.answer === "person" && q.settle?.take === "winner");
    const said = once ? answerRows.find((a) => a.league_id === l.id && a.player_id === l.player_id && a.question === once.id)?.answer : undefined;
    const callee = typeof said === "string" ? drafted.castaways.find((c) => c.id === said) : undefined;
    return {
      leagueId: l.id,
      name: l.name,
      call: callee ? { name: callee.name, out: callee.status !== "active", ...(once && "points" in once && typeof once.points === "number" ? { pays: once.points } : {}) } : null,
      measure: pictured?.kind === "lineup" ? "tonight" : out && !over ? (out.kind === "card" ? "lines" : "right") : measureOf(view),
      picture: pictured,
      rows: (weekly && pictured?.kind !== "lineup" ? began : rows).map(rowOf),
      lead,
      // An award show's one night has no finale: its words are the show's.
      life: life && isOneNight(showWords({ episode: l.term })) ? { ...life, line: inShowWords(life.line, showWords({ episode: l.term })) } : life,
      door,
      season: pictured?.kind === "lineup" ? standing.map(rowOf) : [],
      began: ((m) => (m ? { place: m.place, leads: m.place === 1 && m.outAt == null && began.some((r) => r.place > 1) } : null))(began.find((r) => r.you)),
    };
  });
  // Games still playing first; a game over before tonight after them (lane 7 part 5).
  const ended = (g: LiveGame) => (g.life?.state === "end" ? 1 : 0);
  return { games: [...games].sort((a, b) => ended(a) - ended(b)), yours, moved };
}

/** What locks when you start an episode (Round 2k's start sheet): each of your couch games on the season with a move for it, and what you've set. */
export interface LiveLock {
  leagueId: string;
  name: string;
  /** The castaways you've set (a lineup's starters, a pool's pick), empty when you haven't. */
  set: string[];
  /** Each of them as a face: their photo and their group's colour as the episode began (the start's rows: faces, not names). */
  faces: { name: string; photo: string | null; color: string | null }[];
}

/** Photos and group colours for the start's lock rows, as Score it reads them (score-it.ts): never a group on a show of secret roles
 *  (the Traitors' faction must not colour a face) or one whose rulebook has no groups. */
async function facesOf(seasonId: string, n: number, names: string[]): Promise<(name: string) => LiveLock["faces"][number]> {
  if (!names.length) return (name) => ({ name, photo: null, color: null });
  const [photos, at, colors, book] = await Promise.all([
    pool.query<{ name: string; photo_url: string | null }>("SELECT name, photo_url FROM season_cast WHERE season_id = $1 AND name = ANY($2)", [seasonId, names]),
    groupsAt(seasonId, n, n - 1),
    groupColors(seasonId),
    scoreBook(seasonId, n),
  ]);
  const blocks = (book?.blocks ?? null) as RulebookBlocks | null;
  const groupsOk = !!blocks?.cast?.groups && !(blocks.twists ?? []).some((t) => t.type === "secretRole");
  const photo = new Map(photos.rows.map((r) => [r.name, publicMediaSrc(r.photo_url)]));
  return (name) => {
    const g = groupsOk ? (at.get(name) ?? null) : null;
    return { name, photo: photo.get(name) ?? null, color: g ? (colors.get(g.toLowerCase()) ?? colourInName(g)) : null };
  };
}

export async function liveLocks(userId: string, seasonId: string, n: number, couchId: string | null): Promise<LiveLock[]> {
  if (!couchId) return [];
  const { rows: leagues } = await pool.query<{ id: string; name: string; player_id: string }>(
    `SELECT l.id, l.name, m.player_id
       FROM leagues l ${LEAGUE_SEASON_JOIN}
       JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $3
      WHERE ss.id = $1 AND l.couch_id = $2 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''
      ORDER BY l.created_at`,
    [seasonId, couchId, userId]
  );
  if (!leagues.length) return [];
  const states = await statesOf(leagues.map((l) => l.id));
  const out: Omit<LiveLock, "faces">[] = [];
  for (const l of leagues) {
    const stored = states.get(l.id) as LeagueState | undefined;
    // No team yet, at your own pace (one to pick, or a draft still to come): there's nothing to lock. The start asks for it first (pace-plate.tsx TeamFirst).
    if (!stored || StateLogic.GhostLogic.needsTeam(stored, l.player_id) || (StateLogic.GhostLogic.draftsTogether(stored) && !StateLogic.GhostLogic.draftDone(stored))) continue;
    const view = StateLogic.GhostLogic.viewFor(StateLogic.migrateLeagueState(structuredClone(stored)), l.player_id, n - 1);
    const pieces = StateLogic.piecesOf(view);
    const ep = (view.episodes ?? []).find((e) => e.number === n) ?? null;
    const nameOf = (id: string) => view.castaways.find((c) => c.id === id)?.name ?? "";
    if (pieces.hasActiveRoster) out.push({ leagueId: l.id, name: l.name, set: ep ? StateLogic.ActiveRosterLogic.lineupFor(view, ep.id, l.player_id).map(nameOf).filter(Boolean) : [] });
    else if (pieces.hasWeeklyPicks) {
      const pick = ep ? StateLogic.pickEmPickFor(view, ep.id, l.player_id) : null;
      out.push({ leagueId: l.id, name: l.name, set: pick ? [nameOf(pick.castawayId)].filter(Boolean) : [] });
    }
  }
  const face = await facesOf(seasonId, n, [...new Set(out.flatMap((l) => l.set))]);
  return out.map((l) => ({ ...l, faces: l.set.map(face) }));
}
