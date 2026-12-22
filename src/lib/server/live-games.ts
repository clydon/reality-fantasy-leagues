import StateLogic from "@/lib/game/state-logic.js";
import { castawayPoints } from "@/lib/game/classic-view";
import { tableOf, weeksOf, type TableRow } from "@/lib/game/game-view";
import { seasonBench } from "@/lib/game/lineup-night";
import { compileGame } from "@/lib/game/game-page/compile";
import { cutSide, endHowOf, firstNightWords, leadOf, leadWords, lifeWords, matchOf, roundName, togetherWords, type LifeState, type MatchIn, type ModuleId } from "@/lib/game/modules";
import { asksWords as asksOf, isBank } from "@/lib/game/first-night";
import { nextCut } from "@/lib/game/game-twists";
import { num } from "@/lib/game/glance";
import { playoffRun, runWords, wonFinal } from "@/lib/game/playoff-runs";
import { teamEpisodeBreakdown } from "@/lib/game/team-episode-breakdown";
import { draftState, type LiveResult } from "@/lib/game/live-results";
import type { LeagueState } from "@/lib/game/types";
import { publicMediaSrc } from "@/lib/game/selectors";
import { colourInName } from "@/lib/game/group-colour.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { pool } from "./db";
import { stageWalk } from "./answer-points";
import { leagueBingo } from "./bingo";
import { leagueCalls } from "./calls";
import { groupColors } from "./desk-cast";
import { groupsAt, scoreBook } from "./live-results";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { seasonSchedules } from "./schedule";
import type { LiveSeen } from "./live-results";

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
  /** The door's number in the game's unit where it isn't points (lane 7 part 4): "4 won", "$180", a record "2–0–2". */
  shown?: string;
  /** Cut from the game (Knockouts) or out of lives: the door says "Out" in the place's column. */
  out?: boolean;
  /** Couch teams: the seat's team. */
  side?: string;
  /** Head to head once the playoffs are seeded (lane 7 part 11): how far the seat went, as you've seen it ("Lost the final"), which is
   *  what orders the ladder; `shown` (the record) goes under it. */
  ran?: string;
}

/** How the door draws a game's ladder (lane 7 part 4, l7-p4-wa-shape.md): bars against the leader (points), the finish (a race) or none
 *  (a record, episodes won, worth: the bar isn't the measure); the next cut as a line; head to head's game tonight; couch teams a row a team. */
export interface LiveDoor {
  bars: "leader" | "finish" | null;
  to?: number | null;
  cut?: { after: number; out: number } | null;
  tonight?: { vs: string | null; bye: number | null } | null;
  /** Head to head's final tonight, played without you (lane 7 part 11): its two and their points so far, for the row's people. */
  final?: { playerId: string; userId: string | null; name: string; points: number }[] | null;
  teams?: { id: string; place: number; points: number; you: boolean; seats: string[] }[] | null;
  /** One line under the card's head (lane 7 part 5): a rule the ladder can't show ("Plus a tribe slot · yours: Toka"). */
  note?: string | null;
  /** A lineup game over before tonight (lane 7 part 10, bench-left at the end): each seat's season on the bench, in the ladder's order
   *  (lib/game/lineup-night.ts seasonBench: what scored there that didn't count, and the episode it cost most). */
  bench?: { playerId: string; points: number; most: { episode: number; points: number; faces: { name: string; points: number }[] } | null }[] | null;
  /** The server's own: each row's extras for the door (never sent). */
  row?: (r: TableRow) => Pick<LiveGameRow, "shown" | "out" | "side" | "ran">;
}

/** One castaway on a card: their name, points, and what scored them tonight (a lineup's) or their group (a team's). */
export interface LiveGameFace {
  name: string;
  points: number;
  sub: string;
  /** What scored most for them tonight (its event id): the card names it by its segment ("Reward"). */
  event?: string;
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
  | { kind: "team"; players: { playerId: string; in: number; team: (LiveGameFace & { outEp: number | null; counts?: boolean })[]; best?: { of: number; tonight: number } }[] }
  /** `sealed`: someone else's pick for an episode whose lock hasn't passed by the real clock (l4-shape.md A4: one gate on every view,
   *  as Picks' "Picked"): picked, but not who. */
  | { kind: "picks"; livesOf?: number | null; /** Fresh picks scored by their moments (lane 4, A21): each pick's points tonight, never a
     *  streak; `second` is the night's second pick. */ scored?: boolean; /** Co-op (lane 4, A27): tonight's answers (`castaway`: the answer,
     *  sealed until the lock) and the couch's lives at your mark. */ coop?: { lives: number; of: number; question: string | null; /** The couch's result once the game's over (lane 7 part 5). */ result?: "won" | "lost" | null } | null; picks: { playerId: string; castaway: string | null; second?: string | null; streak: number; out: boolean; sealed?: boolean; lives?: number | null; runs?: boolean[]; /** A pool's extras still held (lane 7 part 5), for the door: "1 mulligan left", "a buyback left", "1 mulligan and a buyback left". */ extra?: string | null; /** The one that can save you tonight, for the row (Home's rule, A11): a mulligan unspent, or on the last life a buyback. */ save?: string | null; /** Scored: each pick's points tonight, in the picks' order, and their sum. */ points?: number[]; total?: number }[] }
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
  /** The door's ladder (lane 7 part 4); absent where the card draws as before. */
  door?: LiveDoor;
  /** Lane 3 part 3 (season-calls): your season call made ("Who wins?": the person, and whether they're out in the draft of
   *  tonight), so the finale's row says it; null without one made. */
  call?: { name: string; out: boolean } | null;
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
const doorRow = (x: Pick<LiveGameRow, "shown" | "out" | "side" | "ran"> | undefined): Pick<LiveGameRow, "shown" | "out" | "side" | "ran"> => ({ ...(x?.shown ? { shown: x.shown } : {}), ...(x?.ran ? { ran: x.ran } : {}), ...(x?.out ? { out: true } : {}), ...(x?.side ? { side: x.side } : {}) });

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

/** Each game's own picture on its card, from the draft of tonight. */
function pictureOf(draft: LeagueState, n: number, rows: TableRow[]): LiveGamePicture | null {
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
      players: rows.map((r) => {
        const b = teamEpisodeBreakdown(draft, ep.id, r.playerId);
        const face = (l: (typeof b.started)[number]) => {
          const why = [...l.items].filter((i) => i.points !== 0).sort((x, y) => Math.abs(y.points) - Math.abs(x.points))[0];
          return { name: l.c.name, points: l.points, sub: why?.label ?? "nothing yet", ...(why?.type ? { event: why.type } : {}), moments: l.items.map((i) => ({ label: i.label, points: i.points, ...(i.type ? { type: i.type } : {}) })) };
        };
        return { playerId: r.playerId, total: b.total, faces: b.started.map(face), bench: b.benched.map(face) };
      }),
    };
  }
  // Fresh picks (lane 4, A21): everyone's picks tonight with each one's points at your mark, another's sealed until the lock (A4's one
  // gate), so the watch along's row, its door and the nights list say what a picks game has, never "N playing".
  if (pieces.hasWeeklyPicks && StateLogic.PickEmLogic.byMoments(draft)) {
    if (!ep) return null;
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
        return { playerId: r.playerId, castaway: ids[0] ? nameOf(ids[0]) : null, second: ids[1] ? nameOf(ids[1]) : null, streak: 0, out: false, points: ids.map(of), total: score?.total ?? 0 };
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
        const pick = StateLogic.pickEmPickFor(draft, ep.id, r.playerId) as { castawayId: string; second?: string } | null;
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
        return { playerId: r.playerId, castaway: pick ? nameOf(pick.castawayId) : null, second: pick?.second ? nameOf(pick.second) : null, streak: r.week ?? 0, out, ...mine };
      }),
    };
  }
  if (pieces.hasRoster) {
    const scores = StateLogic.computeScores(draft);
    const best = pieces.hasBestBall ? ((StateLogic.gameOf(draft).count as { best?: number } | undefined)?.best ?? null) : null;
    return {
      kind: "team",
      players: rows.map((r) => {
        const row = scores.find((x) => x.playerId === r.playerId);
        // In the order they were drafted, whoever's out where they stood (the card never moves a face), with the episode they went.
        // Your team is who you hold and who went home while you held them (lane 3, l3-shape.md §D): one let go in a trade or an
        // add/drop isn't, so the count matches My team ("2 of 3 still in").
        const team = [...(row?.roster ?? []), ...(row?.formerRoster ?? []).filter((c) => (c as { departedVia?: string | null }).departedVia !== "trade")];
        const epOf = (id: string | undefined) => (id ? ((draft.episodes ?? []).find((e) => e.id === id)?.number ?? null) : null);
        const face = (c: (typeof team)[number]) => ({ name: c.name, points: castawayPoints(draft, c), sub: groupOf(c.id), outEp: c.status === "active" ? null : (epOf(c.exitEpisodeId) ?? 0) });
        // Best ball (the catalog's `best-ball`, l3-shape.md A13): tonight's points a face, and who counts so far (your best n that
        // scored), never the season's total; the team's tonight is the engine's.
        const of = best && ep ? teamEpisodeBreakdown(draft, ep.id, r.playerId) : null;
        if (of) {
          const tonight = new Map([...of.started, ...of.benched].map((l) => [l.c.id, l.points]));
          const counts = new Set(of.started.filter((l) => l.points !== 0).map((l) => l.c.id));
          return {
            playerId: r.playerId,
            in: team.filter((c) => c.status === "active").length,
            team: team.map((c) => ({ ...face(c), points: tonight.get(c.id) ?? 0, counts: counts.has(c.id) })),
            best: { of: best!, tonight: of.lineup },
          };
        }
        return { playerId: r.playerId, in: team.filter((c) => c.status === "active").length, team: team.map(face) };
      }),
    };
  }
  return null;
}

/** A game's first night in its own terms (lane 7 part 4): modules.ts firstNightWords, with who you're with in couch teams. */
function firstNight(leadId: ModuleId, x: { draft: LeagueState; season: TableRow[]; match: MatchIn | null; raceTo: number | null; cutAfter: number | null; coop: { lives: number } | null; asks?: string | null }): string {
  const me = x.season.find((r) => r.you) ?? null;
  const mates = leadId === "teams" && me?.side ? x.season.filter((r) => !r.you && r.side?.id === me.side!.id).map((r) => r.name) : [];
  return firstNightWords({ lead: leadId, match: x.match, mates, raceTo: x.raceTo, cutAfter: x.cutAfter, coop: x.coop, asks: x.asks, playing: x.season.length });
}

/** A game's lead and lifecycle words over the season as you've seen it, tonight's counted results in (the game-type plan's composer),
 *  said as Home's glance says them (couch-hub.ts glanceOfStanding; lane 7 part 4): episodes won counted, couch teams by the team, the
 *  cut with its episode, the end's "Your team won" and "The couch won", and tonight first (head to head's bye or game). `stage`: a game
 *  in stages' stage tonight, named before the fact ("New draft · 2.5 points behind Riley"). `view`: the league as you've seen it, through
 *  the episode before this one: what's settled (whether it's over, how far each seat went, who's next) is read there, never in tonight's
 *  draft, where the first moment scored read as the final's result (lane 7 part 11: "Jordan won" 15 minutes into it). */
function leadOfLive(draft: LeagueState, view: LeagueState, season: TableRow[], n: number, coop: { lives: number; result: "won" | "lost" | null } | null = null, byCalls = false, stage: string | null = null, seasonLast: number | null = null): Pick<LiveGame, "lead" | "life"> & { door: LiveDoor } {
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
  let final: NonNullable<LiveDoor["final"]> = [];
  if (mv && seen) {
    const played = mv.last && mv.last.episode === n ? mv.last : null;
    const tonight = played ?? (seen.next && seen.next.episode === n ? seen.next : null);
    match = matchOf(seen, seat, nameOf);
    if (tonight?.opponent && match) {
      live = { you: played?.points ?? 0, them: played?.against ?? 0 };
      match = { ...match, next: nameOf(tonight.opponent), round: tonight.round != null && mv.playoffs ? roundName(tonight.round, mv.playoffs.rounds) : null };
    }
    // The final being played: its two and their points so far, on the ladder for everyone and in the row of whoever's out of it ("The
    // final: Alex 3, Jordan 1.5").
    const po = mv.playoffs;
    const fin = po && po.bracket.length === po.rounds ? po.bracket[po.rounds - 1] : null;
    const g = fin?.episode === n ? fin.games[0] : null;
    const [a, b] = [g?.a, g?.b].map((id) => (id ? (nameOf(id)?.split(" ")[0] ?? null) : null));
    if (match?.out && g && a && b) finalNow = fin!.played ? `The final: ${a} ${num(g.aPoints ?? 0)}, ${b} ${num(g.bPoints ?? 0)}` : `The final: ${a} and ${b}`;
    const two = g && a && b ? ([[g.a!, g.aPoints], [g.b!, g.bPoints]] as const).map(([id, points]) => ({ row: season.find((r) => r.playerId === id), points: points ?? 0 })) : [];
    if (two.length && two.every((t) => t.row)) final = two.map((t) => ({ playerId: t.row!.playerId, userId: t.row!.userId, name: t.row!.name, points: t.points }));
  }
  // A cut to come (a guillotine): your side of it after tonight's episode, as the page's plate says it ("At risk · 1 point from safe").
  const rule = StateLogic.KnockoutLogic.parts(draft)?.cuts?.[0];
  const lastEp = StateLogic.endEpisode(draft) ?? StateLogic.lastEpisode(draft);
  const coming = rule ? nextCut(rule, StateLogic.GhostLogic.startFor(draft, seat ?? "") ?? 1, n - 1, lastEp) : null;
  const side = rule && seat && !outIds.has(seat) && coming ? cutSide(season.map((r) => ({ value: r.total, you: r.you, out: outIds.has(r.playerId) })), rule.out) : null;
  // The cut's episode with it, as Home and the slide say it ("1 point from safe · cut after Ep 6").
  const cut = side ? { ...side, after: coming?.after ?? null } : null;
  // A game won by episodes won: each seat's count (the table's total is its points: the row said "21 episodes won").
  const weeksWon = StateLogic.gameOf(draft).rank.by === "weeks" ? new Map(StateLogic.computeScores(draft).map((r) => [r.playerId, r.weeks?.won ?? 0])) : null;
  // Couch teams: a seat's place is its team's (the row read seat by seat: "3rd · tied with 2 others").
  const placeOf = (r: TableRow) => r.side?.place ?? r.place;
  const words = leadWords({
    lead: leadId,
    cut,
    tonight: true,
    finalNow,
    seats: season.map((r) => ({ name: r.name, place: placeOf(r), value: weeksWon ? (weeksWon.get(r.playerId) ?? 0) : r.record ? r.record.wins + r.record.ties / 2 : r.total, you: r.you, out: outIds.has(r.playerId), lives: r.lives ?? null, record: r.record ?? null, side: r.side ? { id: r.side.id, points: r.side.points } : null })),
    raceTo: page.facts.raceTo,
    unit: page.main === "card" ? "lines" : byCalls ? "calls" : page.rank === "worth" ? "worth" : "points",
    match,
    live,
    coop,
  });
  // No place before a point (lane 5's end: Long Game's chip said "1st" with every call waiting on the finale): a game of season calls
  // says when it scores; any other points game nobody has scored in yet, that nobody has.
  // A bank where everyone still holds what they started with (the check: "1st" beside "New", every seat "1st · 500") is level too.
  const bankStart = (StateLogic.gameOf(draft) as unknown as { score?: { bank?: { start?: number } | null } }).score?.bank?.start ?? 0;
  const scoreless = leadId === "points-race" && season.length > 1 && season.every((r) => (r.total === 0 || r.total === bankStart) && r.total === season[0].total && !r.record && r.lives == null) && !coop;
  const seasonOnly = page.questions.length > 0 && page.questions.every((q) => q.section === "once");
  const lead0 = scoreless
    ? { module: leadId, line: seasonOnly ? "Points at the finale" : "No points yet", chip: seasonOnly ? "Finale" : "New", fact: seasonOnly ? "Points at the finale" : "No points yet" }
    : { module: leadId, line: words.line, chip: words.chip, fact: words.fact };
  const lead = stage ? { ...lead0, fact: `${stage} · ${lead0.fact.charAt(0).toLowerCase()}${lead0.fact.slice(1)}` } : lead0;
  // The door's ladder: its unit on each row where it isn't points, the bars where they're the measure, the cut, tonight's game, teams.
  const still = season.filter((r) => !outIds.has(r.playerId)).length;
  const cutN = rule && coming?.after != null ? (rule.out === "half" ? Math.floor(still / 2) : Number(rule.out) || 0) : 0;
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
  // Group slots: the slot said once under the card's head, with the group you hold (the show's own word for a group).
  const slotCfg = StateLogic.GroupSlotLogic.config(draft) as { slots?: number } | null;
  let note: string | null = null;
  if (slotCfg && seat) {
    const word = String((StateLogic.formatOf(draft) as { terms?: { tribe?: string } }).terms?.tribe ?? "group").toLowerCase();
    const held = StateLogic.GroupSlotLogic.standing(draft, seat, 0, n) as { pick: string | null; status: string };
    const name = held.pick && held.status !== "dropped" ? (draft.tribes ?? []).find((t) => t.id === held.pick)?.name : null;
    note = `Plus a ${word} slot · ${name ? `yours: ${name}` : "yours is empty"}`;
  }
  const door: LiveDoor = {
    note,
    bars: leadId === "race" ? "finish" : bank || leadId === "head-to-head" || leadId === "weeks-won" || leadId === "worth" ? null : "leader",
    to: leadId === "race" ? (page.facts.raceTo ?? null) : null,
    cut: cutN > 0 && coming?.after != null && still > cutN ? { after: coming.after, out: cutN } : null,
    tonight: mv && seat ? { vs: match?.next ?? null, bye: match?.bye ?? null } : null,
    final: match?.out && final.length ? final : null,
    teams: leadId === "teams" && sides.size ? [...sides.values()].sort((a, b) => a.place - b.place || b.points - a.points) : null,
  };
  // Each row's number in the unit where it isn't points, as the slide's ladder says it ("2–0–2", "4 won", "$180").
  const shown = (r: TableRow): string | undefined =>
    leadId === "head-to-head" ? `${r.record?.wins ?? 0}–${r.record?.losses ?? 0}–${r.record?.ties ?? 0}` : weeksWon ? `${weeksWon.get(r.playerId) ?? 0} won` : bank ? Math.round(r.total).toLocaleString("en-US") : leadId === "worth" ? `$${(Math.round(r.total * 10) / 10).toLocaleString("en-US")}` : undefined;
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
  if (StateLogic.gameOver(view)) state = "end";
  else if (start > n) state = "before";
  // A game's first night at your moment, before anyone in it has scored: "New", never a place everyone shares.
  else if (start === n && season.every((r) => r.total === 0)) return { lead, door, life: { state: "before", line: `First night · ${firstNight(leadId, { draft, season, match, raceTo: page.facts.raceTo ?? null, cutAfter: cut?.after ?? null, coop, asks: asksOf(draft) })}`, chip: "New" } };
  else if (last != null && n === last) state = "final";
  if (state === "mid") return { lead, door, life: null };
  const me0 = season.find((r) => r.you) ?? null;
  const me = me0 ? { ...me0, place: placeOf(me0) } : null;
  const top = season.filter((r) => placeOf(r) === 1);
  // How it was won, as Home and the Games row say it (couch-hub.ts): "reached 50 first", "won the final", "won by 6 points".
  const how = state === "end" ? endHowOf({ lead: leadId, seats: season.map((r) => ({ place: placeOf(r), value: weeksWon ? (weeksWon.get(r.playerId) ?? 0) : r.total, lives: r.lives ?? null, out: outIds.has(r.playerId), side: r.side ? { id: r.side.id, points: r.side.points } : null })), coop, unit: bank ? "bank" : page.main === "card" ? "lines" : byCalls ? "calls" : page.rank === "worth" ? "worth" : "points", raceTo: page.facts.raceTo, cut: !!rule, final: !!seen && wonFinal(seen.playoffs) }) : null;
  const w = lifeWords({
    life: state,
    game: "",
    starts: start,
    playing: season.length,
    winners: top.map((r) => (r.you ? "You" : r.name)),
    how,
    you: me ? { place: me.place, tied: season.some((r) => r.playerId !== me.playerId && placeOf(r) === me.place && r.side?.id !== me.side?.id), won: me.place === 1 } : null,
  });
  // A game won together says so at its end, as Home and the slide do ("The couch won", "Your team won").
  const together = state === "end" ? togetherWords({ how, coop, teams: leadId === "teams" ? season.map((r) => ({ name: r.name, place: placeOf(r), side: r.side?.id ?? null, you: r.you })) : null }) : null;
  // The finale is the episode you're watching (lane 7 part 4): "Finale · 2 points behind Jordan", never "Finale next".
  // A playoff round leads its own line ("Final · up 3 on Jordan", "The final: Alex 3, Jordan 1.5").
  const finale = state !== "final" ? null : (live && match?.round) || finalNow ? lead0.fact : `Finale · ${lead0.fact.charAt(0).toLowerCase()}${lead0.fact.slice(1)}`;
  return { lead, door, life: { state, line: together ?? finale ?? w.line, chip: w.chip } };
}

export async function liveGames(userId: string, seasonId: string, n: number, couchId: string | null, seen: LiveSeen[]): Promise<LiveGames> {
  if (!couchId) return { games: [], yours: {}, moved: {} };
  const [{ rows: leagues }, { rows: cast }, { rows: merged }] = await Promise.all([
    pool.query<{ id: string; name: string; player_id: string }>(
      `SELECT l.id, l.name, m.player_id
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
  // A game in stages is one game here (lane 3 part 5: the watch along listed it and each stage, its own chip "1st · tied" off its own
  // empty table): its stages are left out, and the game reads its overall through the stages' walk at your mark, as its page does.
  // (Tonight's live points in its current stage don't move the overall until results: BACKLOG 579.)
  // The season's last episode (a game without its own end finishes with it: its finale is the season's, as Home reads it).
  const seasonLast = (await seasonSchedules([seasonId])).get(seasonId)?.episodeCount ?? null;
  const stageIds = new Set(leagues.filter((l) => (states.get(l.id) as LeagueState | undefined)?.settings?.stageOf).map((l) => l.id));
  // Each stage's own name and episodes, for its game's row (lane 7 part 4: "New draft · 2.5 points behind Riley").
  const stageSpans = leagues
    .filter((l) => stageIds.has(l.id))
    .map((l) => {
      const st = StateLogic.migrateLeagueState(structuredClone(states.get(l.id))) as LeagueState;
      return { of: (st.settings as { stageOf?: string }).stageOf ?? "", name: l.name.split(" · ").slice(1).join(" · ") || l.name, from: (StateLogic.startEpisode(st) as number | null) ?? 1 };
    });
  const stageTonight = (id: string) => stageSpans.filter((s) => s.of === id && s.from <= n).sort((a, b) => b.from - a.from)[0]?.name ?? null;
  for (const id of stageIds) leagues.splice(leagues.findIndex((l) => l.id === id), 1);
  const walks = new Map(
    await Promise.all(
      leagues
        .filter((l) => StateLogic.StageLogic.on(StateLogic.migrateLeagueState(structuredClone(states.get(l.id)))))
        .map(async (l) => [l.id, await stageWalk(l.id, StateLogic.migrateLeagueState(structuredClone(states.get(l.id))), { userId })] as const)
    )
  );
  // Each seat's account, for faces (a computer player has none).
  const { rows: seats } = await pool.query<{ league_id: string; player_id: string; user_id: string | null }>("SELECT league_id, player_id, user_id FROM league_memberships WHERE league_id = ANY($1::uuid[])", [leagues.map((l) => l.id)]);
  const userOf = (leagueId: string) => (pid: string) => seats.find((s) => s.league_id === leagueId && s.player_id === pid)?.user_id ?? null;
  const counted = countable(seen);
  // A game of questions ranks by its graded answers (round e3b: a bank's rows read "1st · 0.0", every seat level on nothing).
  const { rows: answerRows } = await pool.query<{ league_id: string; player_id: string; question: string; episode: number; answer: unknown; late: number; changes: number }>(
    "SELECT league_id, player_id, question, episode, answer, late, changes FROM game_answers WHERE league_id = ANY($1::uuid[])",
    [leagues.map((l) => l.id)]
  );
  const answersOf = (id: string) => answerRows.filter((a) => a.league_id === id).map((a) => ({ playerId: a.player_id, question: a.question, episode: a.episode, answer: a.answer, late: a.late, changes: a.changes }));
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
  const yours: Record<string, number> = {};
  const moved: Record<string, Record<string, number>> = {};
  const games = leagues.map((l, i): LiveGame => {
    const state = StateLogic.StageLogic.withWalk(StateLogic.migrateLeagueState(structuredClone(states.get(l.id))), walks.get(l.id) ?? null);
    // As you've seen it: through the episode before this one (tonight's research, if it's in, stays out of your copy).
    const out = outside.get(l.id) ?? null;
    const seenView = StateLogic.GhostLogic.viewFor(state, l.player_id, n - 1);
    const view = out?.read.lines ? StateLogic.AnswerLogic.withLines(seenView, out.read.lines) : seenView;
    // A lineup is the night's (Round 2i's card): its table ranks tonight's lineups; the rest rank the season. The same for the
    // draft without a result, so what a result is worth to you compares like with like (it compared tonight with the season: -88).
    const ranked = (draft: LeagueState): { rows: TableRow[]; season: TableRow[]; picture: LiveGamePicture | null } => {
      const graded = StateLogic.piecesOf(draft).hasQuestions ? StateLogic.AnswerLogic.grade(draft, answersOf(l.id), StateLogic.AnswerLogic.facts(draft)).points : null;
      const t = tableOf(draft, l.player_id, userOf(l.id), graded ? (pid: string) => graded.get(pid) ?? 0 : out?.read.right);
      const picture = pictureOf(draft, n, t);
      return { rows: picture?.kind === "lineup" ? tonightOf(t, picture) : t, season: t, picture };
    };
    const table = (with_: typeof counted): TableRow[] => ranked(draftState(view, n, with_, cast, postMerge)).rows;
    // A game over before tonight (a short game; lane 7 part 5) has no tonight: its ladder is the season's, never tonight's lineups' (part
    // 11: a head to head's end ranked everyone on the points of a night it didn't play).
    const over = StateLogic.gameOver(view);
    const drafted = over ? view : draftState(view, n, counted, cast, postMerge);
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
            const a = ask ? answerRows.find((x) => x.league_id === l.id && x.player_id === r.playerId && x.question === ask.id && x.episode === n) : undefined;
            if (a && !r.you && sealedNow) return { playerId: r.playerId, castaway: null, streak: 0, out: false, sealed: true };
            const said = typeof a?.answer === "string" ? drafted.castaways.find((c) => c.id === a.answer) : undefined;
            return { playerId: r.playerId, castaway: said?.name ?? null, streak: 0, out: false };
          }),
        }
      : out
        ? { kind: out.kind, episode: n }
        : (shaped ?? (StateLogic.piecesOf(view).hasQuestions ? { kind: "sheet", episode: n } : null));
    const { lead, life, door: { row: extras, ...door } } = leadOfLive(drafted, view, season, n, coop ? { lives: coop.lives, result: coop.result } : null, out?.kind === "calls", stageTonight(l.id), seasonLast);
    // A game over has no picks, answers or calls tonight, only how it ended (co-op keeps the couch's hearts with its result).
    // A lineup game over (lane 7 part 10): the season's bench for each seat, for the door (its tonight is gone).
    if (over && StateLogic.piecesOf(view).hasActiveRoster) {
      const nameOf = (id: string) => view.castaways.find((c) => c.id === id)?.name ?? "";
      door.bench = season.map((r) => ({ playerId: r.playerId, ...seasonBench(weeksOf(view, r.playerId).map((w) => ({ episode: w.episode, bench: w.bench.map((b) => ({ name: nameOf(b.id), points: b.points })) }))) }));
    }
    const pictured: LiveGamePicture | null = over ? (picture?.kind === "picks" && picture.coop ? { ...picture, coop: { ...picture.coop, result: coop?.result ?? null }, picks: [] } : null) : picture;
    const rowOf = (r: TableRow): LiveGameRow => ({ playerId: r.playerId, userId: r.userId, name: r.name, color: view.players.find((p) => p.id === r.playerId)?.color ?? "#75708a", you: r.you, rank: r.rank, place: r.place, total: r.total, ...doorRow(extras?.(r)) });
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
      call: callee ? { name: callee.name, out: callee.status !== "active" } : null,
      measure: pictured?.kind === "lineup" ? "tonight" : out && !over ? (out.kind === "card" ? "lines" : "right") : measureOf(view),
      picture: pictured,
      rows: rows.map(rowOf),
      lead,
      life,
      door,
      season: pictured?.kind === "lineup" ? season.map(rowOf) : [],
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
    scoreBook(seasonId),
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
    const view = StateLogic.GhostLogic.viewFor(StateLogic.migrateLeagueState(structuredClone(states.get(l.id))), l.player_id, n - 1);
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
