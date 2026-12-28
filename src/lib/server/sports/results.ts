import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import type { Question, Verdict } from "@/lib/game/game-spec/index.js";
import type { SessionUser } from "../auth-helpers";
import { pool } from "../db";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { raceOf, type RaceSeat } from "@/lib/game/game-race";
import { gameView, type GameRefIn, type GameView } from "@/lib/game/game-view";
import type { LeagueState } from "@/lib/game/types";
import { keepsAnswers, leagueAnswers, storedAnswers, walked, type AnswerRow } from "../answer-points";
import { ALL, madeOf, sportsCards, type HomeList } from "../cards";
import { seasonMarks } from "../marks";
import { seasonSchedules } from "../schedule";
import { gamesHere, markOver, viewWithCalls, type GameHere, type Seat } from "../season-games";
import { games, type Game } from "../show-space";
import { shortOf } from "@/lib/sports/teams";
import { askedAs, satNames } from "@/lib/sports/play-name";
import { glanceCats } from "@/lib/sports/categories-view";
import { matchNow, type GlanceBank, type GlanceBracket, type GlanceCats, type GlanceMatch, type GlanceSquares } from "@/lib/sports/game-glance";
import Bracket from "@/lib/game/sequence/bracket.js";
import { drawNow } from "./score";
import { sportsProviders } from "./index";
import { momentsIn } from "./places";
import { stopwatch } from "../timing";
import type { SportsProvider } from "./types";

// A sports league's results for you (docs/design-round/sports-results-spec.md; the user, 2026-12-06, on production's Week 13 Games
// tab: "even tho I see the games I don't know the results. Did I win, lose, my picks? ... how often am I right in my guesses"). Each
// of your games in the league, graded as its own page grades it (answers.ts: the same walk at your mark, the same verdicts), kept
// small: each answer of yours with its game, what it named and how it went; your points and place, and who won it. Nothing here is
// held back for a hidden score: the client holds a game's result exactly where it holds its score (scores.tsx useGameScore), and the
// record counts only what it shows. Read whole each time (a game costs about 10 ms twice: its view and its grade).

/** "counted": one of several whose stats add up (Pick a few), worth what they did, nobody right or wrong. */
export type PickOutcome = "right" | "wrong" | "off" | "waiting" | "counted";

/** One answer of yours, about one game. */
export interface SportPick {
  /** The question's id. */
  q: string;
  /** How it's answered (side, overUnder, yesNo, choice, person, number...). */
  answer: string;
  /** The game it's about (the provider's id): each game's own for a question about each game, else the game's when it's on one. */
  event: string | null;
  /** What you named: a side's team id, "over" or "under", "yes" or "no", an option, a person's id. */
  mine: string | null;
  /** A person's name when it named one. */
  name: string | null;
  /** That person's jersey number, where the roster has one (lane 6 part 49: a row names an athlete by surname and number). */
  number?: string | null;
  /** That person's last name as the roster gives it (cast-props.ts castLast), for their surname (matchup-game.ts surname). */
  last?: string | null;
  /** An over/under's line, as it played. */
  line: number | null;
  /** The total asked as a question ("More than 44 points?": game-asks.ts), or a player to a number ("reach"), so what you said is said
   *  in its words (play-name.ts askedAs, totalSaid). */
  asked?: true | "reach";
  /** A question about one of a player's numbers (the most passing yards; a star to his own): the stat, and whose: the one you named by
   *  their full name, the star by the provider's id (`espn:930191`), so a list can say it as it stands (lane 6 part 62: "under way", where the matchup had his 187). */
  stat?: string;
  of?: string;
  /** Right or wrong once known; off (a push, called off, a voided pick); waiting (not played or not settled yet). */
  outcome: PickOutcome;
  /** Off because a player its question names never got into the game (lane 6 part 63): who, by surname. */
  sat?: string[];
  /** One of several whose stats add up (Pick a few): `points` is what they were worth to you. */
  sum?: true;
  /** What it earned (null: counted on the question's whole, a week's pick). */
  points: number | null;
}

/** One of the games your results are on: its sides as the league lists them, away first, with the score once it's final. */
export interface ResultGame {
  id: string;
  at: string | null;
  final: boolean;
  sides: { id: string; short: string; abbreviation: string | null; color: string | null; alt?: string | null; home: boolean; score: number | null; winner: boolean | null }[];
}

export interface SportResult {
  leagueId: string;
  seasonId: string;
  name: string;
  /** Its games (provider ids), in the order they start, and the last one's start. */
  events: string[];
  at: string | null;
  over: boolean;
  players: number;
  /** Your points and place (null place: alone, or nothing scored yet). */
  you: { points: number; place: number | null; rank: string | null };
  /** Who's first (ties share it), when more than one plays. */
  winners: { id: string; name: string; you: boolean; bot: boolean }[];
  /** Everyone's total and place, best first (lane 6's glance words: the gap to the person ahead, who leads), once anything has
   *  scored; at most 30. A game won by weeks won (rank.by 'weeks', the gallery's Weekly high score) carries each seat's weeks won. */
  seats?: { name: string; points: number; place: number; you: boolean; weeks?: number }[];
  /** Everybody in it on one line, the first first, as far as you've seen (lib/game/game-race.ts), scored yet or not; absent with nobody else in it, and
   *  once it's over. A screen holding its score doesn't draw it. */
  race?: RaceSeat[];
  /** Everyone level (nobody won outright). */
  level: boolean;
  picks: SportPick[];
  /** Whether it's a game of questions (picks); a draft or Squares is by place only. */
  asks: boolean;
  /** Archived: off every list, still in your record (the main session, 2026-12-20: "archive hides a game from lists, not from your
   *  record"; "Your picks this season" counts its picks). */
  archived?: boolean;
  /** A categories game (lane 6 S4): its categories, your latest week's and everyone's record in them; absent for any other game. */
  cats?: GlanceCats;
  /** A squares game (lane 6 S5): your squares and whether the digits are drawn; absent for any other game. */
  squares?: GlanceSquares;
  /** A bracket (lane 6 part 24): your champion and how your picks stand on the draw as played; absent for any other game. */
  bracket?: GlanceBracket;
  /** Head to head by points (lane 6 S3): your latest week played (whom, each side's points, how it went; `against` null for the others'
   *  middle or a bye), as far as you've seen; absent for any other game. The week's result push reads it (game-pushes.ts). */
  h2h?: WeekGame | null;
  /** Head to head by points (lane 6 part 47): the matchup as your seat stands, for the glance's words (game-glance.ts matchLead). */
  match?: GlanceMatch;
  /** A season game by points with no matchup (lane 6 S6: best ball, a whole team): your latest week scored as far as you've seen, its
   *  points and best ball's n (null: every line counts); absent for any other game. The week's result push reads it. */
  /** `top`: a game won by weeks won (lane 6 part 50), who won the week (the engine's, ties as its rule has them) and their points. */
  week?: { episode: number; points: number; best: number | null; top?: { names: string[]; you: boolean; points: number | null } } | null;
  /** A Betting pool (lane 6 part 49): what every bank starts at, and your bets (how many, what's on them); absent for any other game. */
  bank?: GlanceBank;
}

/** One seat's latest head-to-head week by points (MatchupView.last), turned to them. */
export interface WeekGame {
  episode: number;
  against: string | null;
  median: boolean;
  bye: boolean;
  /** A playoff round's number (1 the first), null in the regular season. */
  round: number | null;
  /** The playoffs' last round: the championship (lane 6 part 16: the page's "The championship"). */
  final?: boolean;
  result: "win" | "loss" | "tie" | null;
  points: number | null;
  theirs: number | null;
  /** Lane 6 part 52: the points are picks right (MatchupView.right: the Head-to-head pick'em), said "6 right to 4". */
  right?: boolean;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** What an answer named: a wager's or a ranked pick's own answer, else itself. */
const named = (a: unknown): string | null => {
  const x = isObj(a) && "answer" in a ? a.answer : a;
  return x == null ? null : typeof x === "string" || typeof x === "number" ? String(x) : null;
};
const outcomeOf = (v: Verdict | undefined, right: () => boolean | null): PickOutcome => {
  if (!v || v.state === "waiting") return "waiting";
  if (v.state === "off") return "off";
  const r = right();
  return r === null ? "off" : r ? "right" : "wrong";
};

/** Your sports seasons in a league ("football/nfl"): the seasons your games there are on, archived ones too (your record keeps them). */
async function seasonsIn(userId: string, league: string): Promise<string[]> {
  const { rows } = await pool.query(
    `SELECT DISTINCT ss.id AS season_id
       FROM league_memberships m
       JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL
       ${LEAGUE_SEASON_JOIN}
      WHERE m.user_id = $1 AND s.kind = 'sport' AND regexp_replace(s.sports_league, '^[a-z]+:', '') = $2`,
    [userId, league]
  );
  return rows.map((r) => r.season_id as string);
}

/** Each episode's games on a season (provider ids, in the order they start) and each game's start. */
const eventsOf = async (seasonId: string): Promise<SeasonEvents> => (await eventsFor([seasonId])).get(seasonId)!;

/** The same for several seasons, in one read: the user's fourteen of the NFL's were fourteen, and five more each for their games' names (2026-12-24). */
async function eventsFor(seasonIds: string[]): Promise<Map<string, SeasonEvents>> {
  const { rows } = await pool.query(
    `SELECT e.season_id, e.episode, e.event_id, COALESCE(f.starts_at, e.starts_at) AS at, COALESCE(f.final, false) AS final, COALESCE(f.teams, e.teams) AS teams
       FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.season_id = ANY($1::uuid[]) ORDER BY e.season_id, e.episode, at NULLS LAST, e.event_id`,
    [seasonIds]
  );
  const out = new Map<string, SeasonEvents>(seasonIds.map((id) => [id, { byEp: new Map(), at: new Map(), raw: new Map() }]));
  for (const r of rows) {
    const { byEp, at, raw } = out.get(r.season_id)!;
    const list = byEp.get(r.episode) ?? [];
    if (!list.includes(r.event_id)) list.push(r.event_id);
    byEp.set(r.episode, list);
    at.set(r.event_id, r.at ? new Date(r.at).toISOString() : null);
    raw.set(r.event_id, { final: !!r.final, teams: r.teams });
  }
  return out;
}

/** A game's sides, away first, named and coloured from the league's own list (its team ids are the provider's). */
export function gameOf(id: string, at: string | null, raw: { final: boolean; teams: unknown } | undefined, listed: Map<string, { short: string; abbreviation: string | null; color: string | null; alt?: string | null }>): ResultGame {
  const teams = Array.isArray(raw?.teams) ? (raw!.teams as { id?: unknown; name?: unknown; abbreviation?: unknown; home?: unknown; score?: unknown; winner?: unknown }[]) : [];
  const sides = teams
    .map((t) => {
      const tid = String(t.id ?? "");
      const l = listed.get(tid);
      const score = raw?.final && t.score != null && Number.isFinite(Number(t.score)) ? Number(t.score) : null;
      return { id: tid, short: l?.short ?? String(t.name ?? tid), abbreviation: l?.abbreviation ?? (typeof t.abbreviation === "string" ? t.abbreviation : null), color: l?.color ?? null, alt: l?.alt ?? null, home: t.home === true, score, winner: raw?.final && typeof t.winner === "boolean" ? t.winner : null };
    })
    .sort((a, b) => Number(a.home) - Number(b.home));
  return { id, at, final: !!raw?.final, sides };
}

/** The season's games as a result reads them (eventsOf). */
export interface SeasonEvents {
  byEp: Map<number, string[]>;
  at: Map<string, string | null>;
  raw: Map<string, { final: boolean; teams: unknown }>;
}

/**
 * One game's result for one seat at one mark, before what the read adds from its season (its games, when the last starts) and its
 * listing (its name). Made from the game read in full and its view, by today's read (resultOf) and a card's making (sportCard: cards.ts
 * HomeList `sport`) alike, so neither can drift alone (as BACKLOG 506 shares Home's moves).
 */
export interface SportPart {
  /** Its span: the season's games it's on are its episodes' (to null: to the season's end). */
  from: number;
  to: number | null;
  over: boolean;
  players: number;
  you: SportResult["you"];
  /** Who's first, each with their seat: the read puts its own account on a seat it shares (season-games.ts seatsIn's userOf). */
  winners: (SportResult["winners"][number] & { seat: string })[];
  seats: NonNullable<SportResult["seats"]>;
  race: RaceSeat[] | null;
  level: boolean;
  /** Your answers, each with the episode it's for, whose game the read names from its season; null for a question about each game,
   *  which names its own. */
  picks: (SportPick & { episode: number | null })[];
  asks: boolean;
  bank?: GlanceBank;
  cats?: GlanceCats;
  squares?: GlanceSquares;
  bracket?: GlanceBracket;
  h2h?: WeekGame | null;
  match?: GlanceMatch;
  week?: SportResult["week"];
  /** Its span's games that had begun before it was made and nobody picked: not in it (answer-points.ts missedGames). */
  missed?: string[];
}

/** One game's result at the seat and mark `h` reads it at, from its view there (`g`). */
export async function sportPart(h: { leagueId: string; state: LeagueState; playerId: string; mark: number | null; answers?: AnswerRow[] }, g: GameView): Promise<SportPart> {
  const picks: SportPart["picks"] = [];
  let bracket: GlanceBracket | undefined;
  // A week's right picks so far, a seat each (lane 6 part 3): the engine scores a week's Pick'em only once every game of it is final,
  // so mid-week its table is all 0 and Home said "0 of 2 right" where the page said 4th. Counted game by game over the week's settled
  // finals, the page's own count (slate-standings.ts tally). The glance shows a place only while nothing begun is hidden from you
  // (game-glance.ts), so a place from every final is the place from the finals you've shown.
  const weekRight = new Map<string, number>();
  let weekSettled = 0;
  let weekEp: number | null = null;
  const asks = keepsAnswers(h.state) && !!StateLogic.piecesOf(h.state).hasQuestions;
  // Your answer rows (a Betting pool's stakes: lane 6 part 49).
  let yours: { answer: unknown }[] = [];
  let missed: string[] | undefined;
  if (asks && h.playerId) {
    const w = await walked({ leagueId: h.leagueId, state: h.state, playerId: h.playerId, mark: h.mark, rows: h.answers });
    yours = w.rows.filter((r) => r.playerId === h.playerId);
    missed = w.facts.missed;
    const qs = new Map<string, Question>(StateLogic.AnswerLogic.questions(w.view).map((q: Question) => [q.id, q]));
    const { verdicts, earned } = StateLogic.AnswerLogic.grade(w.view, w.rows, w.facts);
    const cast = new Map((w.view.castaways ?? []).map((c) => [c.id, c.name]));
    // Each athlete's number (stamped per read: cast-props.ts castNumbers; the view's cast as a fallback).
    const stamped = (w.view as { castNumbers?: Record<string, string> }).castNumbers ?? (h.state as { castNumbers?: Record<string, string> }).castNumbers ?? {};
    const numberOf = (id: string | null) => (id ? (stamped[id] ?? g.cast.find((c) => c.id === id)?.number ?? null) : null);
    const lasts = (w.view as { castLast?: Record<string, string> }).castLast ?? (h.state as { castLast?: Record<string, string> }).castLast ?? {};
    const lastOf = (id: string | null) => (id ? (lasts[id] ?? g.cast.find((c) => c.id === id)?.last ?? null) : null);
    // Whose number, and which, a question is about: the person you named's, or the one player a line is on.
    const ofStat = (q: Question, id: string | null): { stat?: string; of?: string } => {
      const s = q.settle as { by?: string; stat?: unknown; of?: unknown };
      const who = q.answer === "person" ? id : typeof s.of === "string" ? s.of : null;
      const name = who ? (cast.get(who) ?? (/^[a-z]+:/.test(who) ? who : null)) : null;
      return s.by === "stat" && typeof s.stat === "string" && name ? { stat: s.stat, of: name } : {};
    };
    for (const a of w.rows.filter((r) => r.playerId === h.playerId)) {
      const q = qs.get(a.question);
      if (!q) continue;
      const list = w.rows.filter((r) => r.question === a.question && r.episode === a.episode).map((r) => ({ playerId: r.playerId, answer: r.answer }));
      const me = { playerId: a.playerId, answer: a.answer };
      const v: Verdict | undefined = verdicts.get(`${q.id}|${a.episode}`) ?? Spec.verdictOf(q, a.episode, w.facts);
      const lineOf = (x: Verdict | undefined) => (x && "line" in x && typeof x.line === "number" ? x.line : typeof (q as { line?: unknown }).line === "number" ? ((q as { line?: number }).line as number) : null);
      // A question about each game: one pick a game, each graded alone (its own verdict, the rest of the week's left out).
      if (q.each === "game" && isObj(a.answer)) {
        const weekEach = v?.state === "known" ? v.each : v?.state === "waiting" ? v.live?.each : undefined;
        if (v?.state !== "known" && isObj(weekEach)) {
          for (const [event, ev] of Object.entries(weekEach)) {
            const own = ev as Verdict | undefined;
            if (!own || own.state !== "known") continue;
            weekSettled++;
            weekEp = a.episode;
            const one: Verdict = { state: "known", right: [], each: { [event]: own } } as Verdict;
            for (const r of list) if (isObj(r.answer) && r.answer[event] != null && Spec.isRight(q, one, r, list, w.facts)) weekRight.set(r.playerId, (weekRight.get(r.playerId) ?? 0) + 1);
          }
        }
        for (const [event, pick] of Object.entries(a.answer)) {
          // The week's verdict once every game of it is final; until then each game settled so far is in its `live.each` (a game on
          // now is there too, still waiting).
          const each = v?.state === "known" ? v.each : v?.state === "waiting" ? v.live?.each : undefined;
          const own = isObj(each) ? (each[event] as Verdict | undefined) : undefined;
          const pv = own ?? (v && v.state !== "known" ? v : undefined);
          const outcome = outcomeOf(pv, () => Spec.isRight(q, { state: "known", right: [], each: { [event]: pv as Verdict } }, me, list, w.facts));
          picks.push({ q: q.id, answer: q.answer, event, mine: named(pick), name: null, line: lineOf(pv), outcome, points: null, episode: null });
        }
        continue;
      }
      // A bracket (lane 6 part 24): one answer of every round's winners, read as your champion and how your picks stand on the draw as
      // it's been played (the kept final's once it's final, else the provider's as it stands), never "No pick".
      if (q.answer === "bracket") {
        const ans = isObj(a.answer) ? (a.answer as Record<string, string[]>) : null;
        const of = (q.settle as { of?: string }).of;
        const field = ans && of ? await drawNow(h.state, a.episode || 1, of, { games: w.facts.games, playoffs: w.facts.playoffs ?? null }).catch(() => null) : null;
        const s = field ? Bracket.bracketStanding(q as { points?: number; rounds?: "double" | "same" }, field, ans) : null;
        const champ = ans && Array.isArray(ans[1]) && typeof ans[1][0] === "string" ? ans[1][0] : null;
        bracket = { champion: champ ? (cast.get(champ) ?? null) : null, right: s?.right ?? 0, decided: s?.decided ?? 0, out: !!s?.championOut, over: !!s?.over };
        continue;
      }
      // Several people named at once (Pick a few's three: lane 6 part 23): a pick each, each right when the verdict names them, worth
      // the question's points each (its rule: "3 points for each one"), so a row and the bell can say "1 of 3 right" and whose.
      if (q.answer === "person" && Array.isArray(a.answer)) {
        for (const x of a.answer) {
          const id = named(x);
          if (!id) continue;
          // What they do adds up: nobody's right or wrong, each worth what they did.
          if (q.settle?.by === "stat" && q.settle.take === "sum") {
            const worth = v?.state === "known" ? Math.round((v.worth?.[id] ?? 0) * q.points * 100) / 100 : null;
            picks.push({ q: q.id, answer: q.answer, event: null, mine: id, name: cast.get(id) ?? null, number: numberOf(id), last: lastOf(id), line: null, outcome: !v || v.state === "waiting" ? "waiting" : v.state === "off" ? "off" : "counted", points: worth, sum: true, episode: a.episode });
            continue;
          }
          const each = !v || v.state === "waiting" ? "waiting" : v.state === "off" ? "off" : v.right.includes(id) ? "right" : "wrong";
          picks.push({ q: q.id, answer: q.answer, event: null, mine: id, name: cast.get(id) ?? null, number: numberOf(id), last: lastOf(id), ...ofStat(q, id), line: null, outcome: each, points: each === "right" ? q.points : each === "wrong" ? 0 : null, episode: a.episode });
        }
        continue;
      }
      const it = named(a.answer);
      const sat = v?.state === "off" && v.sat ? { sat: satNames(w.view as Parameters<typeof satNames>[0], v.sat) } : {};
      const outcome = outcomeOf(v, () => Spec.isRight(q, v as Verdict, me, list, w.facts));
      const points = outcome === "right" || outcome === "wrong" ? (earned.get(`${q.id}|${a.episode}`)?.get(h.playerId) ?? 0) : null;
      picks.push({ q: q.id, answer: q.answer, event: null, mine: it, name: q.answer === "person" && it ? (cast.get(it) ?? null) : null, ...(q.answer === "person" ? { number: numberOf(it), last: lastOf(it) } : {}), ...ofStat(q, it), line: lineOf(v), ...sat, ...((asked) => (asked ? { asked } : {}))(askedAs(q as { id: string; shown?: unknown })), outcome, points, episode: a.episode });
    }
  }
  // Head to head is scored once anyone has a record (a categories game's table has no points: lane 6 S4).
  // Roto shares every category's points out from the start, so level at 20 each before a game's played isn't a place (lane 6 part 63).
  const roto = g.categories?.by === "roto" ? (g.categories.roto ?? []) : null;
  const scored = roto ? roto.some((r) => Object.values(r.values).some((v) => !!v)) : g.table.some((r) => r.total !== 0 || (!!r.record && r.record.wins + r.record.losses + r.record.ties > 0));
  // Mid-week (nothing scored by the engine yet, a final settled): the table as the page counts it, places shared on a tie.
  // Head to head on a week's picks (lane 6 part 51, the gallery's Head-to-head pick'em): the season is the record's, never a table by
  // this week's picks ("4th · 1 point behind Jordan"); this week's right picks so far are the matchup's race instead (match.live), a
  // seat against its opponent, as a lineup's week as it's played is (GameView.weekLive).
  const next = asks && g.matchups?.next ? g.matchups.next : null;
  const race = next && weekSettled > 0 && weekEp === next.episode ? { episode: next.episode, you: weekRight.get(h.playerId) ?? 0, them: next.opponent ? (weekRight.get(next.opponent) ?? 0) : null, players: {} } : null;
  const gv: GameView = race ? { ...g, weekLive: race } : g;
  const table = !scored && weekSettled > 0 && g.players > 1 && !g.matchups
    ? g.table.map((r) => {
        const points = weekRight.get(r.playerId) ?? 0;
        return { ...r, total: points, place: 1 + g.table.filter((o) => (weekRight.get(o.playerId) ?? 0) > points).length };
      })
    : null;
  const part = table ? partOf(h, gv, table, picks, asks, true) : partOf(h, gv, g.table, picks, asks, scored);
  // A Betting pool (lane 6 part 49): your stakes, so its row says your bank, never one bet as the game's pick.
  const bankSpec = Spec.bankOf(StateLogic.gameOf(h.state)) as { start: number } | null;
  const bank: GlanceBank | undefined = bankSpec ? bankOfRows(bankSpec.start, yours) : undefined;
  return { ...part, ...(bracket ? { bracket } : {}), ...(bank ? { bank } : {}), ...(missed?.length ? { missed } : {}) };
}

/** A squares game's glance facts (lane 6 S5): your squares, and once the digits are drawn the board (each square's holder by first name,
 *  yours "you"; the side whose last digit picks the row), so a row can say the square the live score is on. */
function squaresOf(g: GameView, v: NonNullable<GameView["squares"]>): GlanceSquares {
  if (!v.digits) return { mine: v.mine.length, drawn: false };
  const names = new Map(g.table.map((r) => [r.playerId, r.you ? "you" : r.name.split(" ")[0]]));
  const holders = Object.fromEntries(Object.entries(v.holders).map(([c, seat]) => [c, names.get(seat) ?? "someone"]));
  // A pay's score is the rows' side's then the columns' (the home side's first); said away first, as the scoreboard does.
  const paid = v.pays
    .filter((p) => (p.state === "paid" || p.state === "empty") && p.score)
    .map((p) => ({ at: p.at, points: p.points, who: p.state === "paid" && p.seat ? (names.get(p.seat) ?? "someone") : null, digits: `${p.score![1] % 10}–${p.score![0] % 10}` }));
  return { mine: v.mine.length, drawn: true, board: { rows: v.rows, digits: v.digits, holders }, paid };
}

/** A Betting pool's bets from a seat's answer rows: each wager's stake ({ answer, stake }, a ticket's { legs, stake }). */
export function bankOfRows(start: number, rows: { answer: unknown }[]): GlanceBank {
  const stakes = rows.map((r) => (r.answer && typeof r.answer === "object" && !Array.isArray(r.answer) ? Number((r.answer as { stake?: unknown }).stake) : NaN)).filter((n) => Number.isFinite(n) && n > 0);
  return { start, bets: stakes.length, staked: stakes.reduce((n, x) => n + x, 0) };
}

function partOf(h: { state: LeagueState }, g: GameView, table: GameView["table"], picks: SportPart["picks"], asks: boolean, scored: boolean): SportPart {
  // Head to head with playoffs: its champion wins, whatever the regular season's record.
  const champion = table.filter((r) => r.record?.champion);
  const top = champion.length ? champion : table.filter((r) => r.place === 1);
  const you = table.find((r) => r.you) ?? null;
  const cats = glanceCats(g);
  // Head to head by points: the latest week played (a categories game's week is its `cats`).
  const last = !cats && g.matchups ? g.matchups.last : undefined;
  const h2h: WeekGame | null | undefined =
    last === undefined
      ? undefined
      : last && {
          episode: last.episode,
          against: last.opponent ? (table.find((r) => r.playerId === last.opponent)?.name ?? null) : null,
          median: last.stand === "median",
          bye: last.stand === "bye",
          round: last.round,
          final: last.round != null && !!g.matchups?.playoffs && last.round >= g.matchups.playoffs.rounds,
          result: last.result,
          points: last.points,
          theirs: last.against,
          ...(g.matchups?.right ? { right: true } : {}),
        };
  // ...and as your seat stands (lane 6 part 47): next, the round, your week as it's played, everyone's record.
  const match = h2h !== undefined ? matchNow(g, table) : undefined;
  // A points season with no matchup (best ball, a whole team over weeks): its latest week scored, as far as this seat has seen.
  const weeks = you?.weeks ?? [];
  const lastWeek = !cats && !g.matchups && !g.squares && weeks.length && StateLogic.endEpisode(h.state) !== StateLogic.startEpisode(h.state) ? weeks[weeks.length - 1] : null;
  const won = lastWeek && g.weeksWon ? table.filter((r) => g.plays.rows[r.playerId]?.find((x) => x.episode === lastWeek.episode)?.won) : [];
  const weekTop = won.length ? { names: won.filter((r) => !r.you).map((r) => r.name), you: won.some((r) => !!r.you), points: won[0].weeks.find((w) => w.episode === lastWeek!.episode)?.total ?? null } : null;
  const week = lastWeek ? { episode: lastWeek.episode, points: lastWeek.total, best: g.best ?? null, ...(weekTop ? { top: weekTop } : {}) } : undefined;
  return {
    ...(week ? { week } : {}),
    ...(cats ? { cats } : {}),
    ...(h2h !== undefined ? { h2h } : {}),
    ...(match ? { match } : {}),
    ...(g.squares ? { squares: squaresOf(g, g.squares) } : {}),
    from: StateLogic.startEpisode(h.state) ?? 1,
    to: StateLogic.endEpisode(h.state) ?? null,
    over: g.over,
    players: g.players,
    you: { points: you?.total ?? 0, place: g.players > 1 && scored ? (you?.place ?? null) : null, rank: g.players > 1 && scored && you ? (table === g.table ? (g.you?.rank ?? null) : `${table.filter((r) => r.place === you.place).length > 1 ? "T" : ""}${you.place}`) : null },
    winners: g.players > 1 && scored ? top.map((r) => ({ id: r.userId ?? r.playerId, name: r.name, you: r.you, bot: !!r.bot, seat: r.playerId })) : [],
    seats: g.players > 1 && scored ? [...table].sort((a, b) => a.place - b.place).slice(0, 30).map((r) => ({ name: r.name, points: r.total, place: r.place, you: !!r.you, ...(g.weeksWon ? { weeks: g.weeksWon[r.playerId] ?? 0 } : {}) })) : [],
    race: g.over ? null : raceOf(table.map((r) => ({ userId: r.userId ?? null, name: r.name, place: r.side?.place ?? r.place, rank: r.rank, total: r.total, seat: r.playerId, you: !!r.you, ...(r.side ? { side: r.side.id, sidePoints: r.side.points } : {}), ...(g.weeksWon ? { weeks: g.weeksWon[r.playerId] ?? 0 } : {}), ...(r.lives !== undefined ? { lives: r.lives } : {}), ...(r.record ? { record: r.record } : {}), ...(r.outAt != null || r.lives === 0 ? { out: true } : {}), ...(r.bot ? { bot: true as const } : {}) })), ""),
    level: g.players > 1 && scored && top.length === table.length,
    picks,
    asks,
  };
}

/** A game's result from its part: its games on the season (those of its span), the last one's start, each answer's game. `idOf`: the
 *  account a winner is shown as (the part's own, unless the read knows better: a seat shared with the viewer is theirs). */
export function resultFrom(p: SportPart, game: { leagueId: string; name: string }, seasonId: string, events: SeasonEvents, idOf: (w: SportPart["winners"][number]) => string = (w) => w.id): SportResult {
  const eps = [...events.byEp.keys()].filter((n) => n >= p.from && (p.to == null || n <= p.to)).sort((a, b) => a - b);
  const mine = [...new Set(eps.flatMap((n) => events.byEp.get(n) ?? []))].filter((e) => !p.missed?.includes(e));
  const one = mine.length === 1 ? mine[0] : null;
  const last = mine.map((e) => events.at.get(e) ?? null).filter((x): x is string => !!x).sort().pop() ?? null;
  return {
    leagueId: game.leagueId,
    seasonId,
    name: game.name,
    events: mine,
    at: last,
    over: p.over,
    players: p.players,
    you: p.you,
    winners: p.winners.map((w) => ({ id: idOf(w), name: w.name, you: w.you, bot: w.bot })),
    seats: p.seats ?? [],
    ...(p.race ? { race: p.race } : {}),
    level: p.level,
    picks: p.picks.map((x) => ({ q: x.q, answer: x.answer, event: x.episode === null ? x.event : (one ?? events.byEp.get(x.episode)?.[0] ?? null), mine: x.mine, name: x.name, ...(x.number ? { number: x.number } : {}), ...(x.last ? { last: x.last } : {}), line: x.line, ...(x.asked ? { asked: x.asked } : {}), ...(x.stat ? { stat: x.stat, of: x.of } : {}), ...(x.sat ? { sat: x.sat } : {}), ...(x.sum ? { sum: true as const } : {}), outcome: x.outcome, points: x.points })),
    asks: p.asks,
    ...(p.cats ? { cats: p.cats } : {}),
    ...(p.squares ? { squares: p.squares } : {}),
    ...(p.bracket ? { bracket: p.bracket } : {}),
    ...(p.bank ? { bank: p.bank } : {}),
    ...(p.h2h !== undefined ? { h2h: p.h2h } : {}),
    // The next matchup's week's games (lane 6 part 52), so the glance reads this week alone.
    ...(p.match ? { match: p.match.episode != null && events.byEp.has(p.match.episode) ? { ...p.match, games: events.byEp.get(p.match.episode)! } : p.match } : {}),
    ...(p.week ? { week: p.week } : {}),
  };
}

/** One game's result for one account graded whole, every final counted whatever they hold (the push at a sports game's final:
 *  game-pushes.ts, which decides what each reader may be told), with its season's games. Null: no seat of theirs to play. */
export async function resultForGame(user: SessionUser, seasonId: string, leagueId: string): Promise<{ result: SportResult; events: SeasonEvents } | null> {
  const [{ here }, events] = await Promise.all([gamesHere(user, seasonId, null, null, new Set([leagueId]), { whole: true }), eventsOf(seasonId)]);
  const h = here.find((x) => x.game.leagueId === leagueId && !x.readOnly && !x.watcher && !!x.playerId);
  return h ? { result: await resultOf(user, seasonId, { ...h, mark: null }, events), events } : null;
}

/** One game's result for you, read today's way. */
async function resultOf(user: SessionUser, seasonId: string, h: GameHere, events: SeasonEvents): Promise<SportResult> {
  const g = await viewWithCalls(user, seasonId, h);
  const r = resultFrom(await sportPart({ leagueId: h.game.leagueId, state: h.state, playerId: h.playerId, mark: h.mark, answers: h.answers }, g), h.game, seasonId, events);
  return (h.state.settings as { archivedAt?: string | null } | undefined)?.archivedAt ? { ...r, archived: true } : r;
}

/** A card's sports part (cards.ts HomeList `sport`): `today`, why the game is read today's way where it is, else its part (null for
 *  no seat, or where making it failed, logged as today's read logs it: the read leaves the game out, as today's does). */
export interface SportCard {
  /** "pace": at its own pace, its view waits on the others' marks (paceMarks: their spoiler settings and the games they've shown move
   *  only them, BACKLOG 508), and its seats are readied before your mark is read (listHere). "stages": its stages' games, a stage on
   *  another season at your mark there. "calls": Weekly Calls, Weekly Bingo or a pool settled by calls, settled by the couch's calls
   *  (BACKLOG 507, as the hub's). "failed": making it failed (logged, cards.ts homeList): read today's way, as if it had no card. */
  today: "pace" | "stages" | "calls" | "failed" | null;
  part: SportPart | null;
}

/**
 * A card's sports part for one seat at one mark (null: everything as it comes), made as today's read makes it (season-games.ts readHere,
 * then resultOf): the game readied as a read readies it, its due work done first by the card's making (cards.ts makeCards: settleLeague)
 * and its stamps by `ready` (cards.ts homeList's, shared with the Games tab's part: league-read.ts stampedLeague, the games being played
 * counted for a seat that sees everything, liveAt, then walked), its view at the mark (its table, whether it's over, how many play) and
 * your answers graded. Two inputs differ, neither reaching
 * a result: the others' marks (gameView's `marks`: only a game at its own pace reads them, and those are read today's way) and the show's
 * default for a moment it adds (the rules' words). Who holds a seat is its first account (`holders`, in cardContexts' order, seatsIn's):
 * the read puts the viewer on a seat they share. `caught`: something was caught (logged), so the card isn't kept.
 */
export async function sportCard(
  leagueId: string,
  state: LeagueState,
  seat: string | null,
  mark: number | null,
  o: { solo: GameRefIn["solo"]; holders: Record<string, string[]>; ready: () => Promise<{ state: LeagueState; answers?: AnswerRow[] }> }
): Promise<{ card: SportCard; caught: boolean }> {
  const pieces = StateLogic.piecesOf(state);
  const asks = keepsAnswers(state);
  // viewWithCalls' calls: a game of questions' answers; else bingo's, or the show's calls (leagueCalls: Weekly Calls, or a pool settled by them).
  const today = StateLogic.GhostLogic.ownPace(state) ? "pace" : StateLogic.StageLogic.on(state) ? "stages" : !asks && (pieces.hasBingo || pieces.hasCalls || StateLogic.pickEmCallsOn(state)) ? "calls" : null;
  if (today || !seat) return { card: { today, part: null }, caught: false };
  let walkedState: LeagueState;
  let answers: AnswerRow[] | undefined;
  try {
    ({ state: walkedState, answers } = await o.ready());
  } catch (e) {
    console.error(`[season-games] league ${leagueId}:`, e);
    return { card: { today: null, part: null }, caught: true };
  }
  let caught = false;
  try {
    const rows = asks ? (answers ?? (await storedAnswers(leagueId).catch(() => undefined))) : undefined;
    const calls = asks
      ? await leagueAnswers({ leagueId, state: walkedState, playerId: seat, mark, rows }).catch((e) => {
          console.error(`[season-games] calls ${leagueId}:`, e);
          caught = true;
          return null;
        })
      : null;
    const ref: GameRefIn = { leagueId, name: "", gameType: "", gameName: "", yourRole: null, solo: o.solo };
    const view = gameView(ref, walkedState, seat, mark, (p) => o.holders[p]?.[0] ?? null, calls ?? undefined, { marks: new Map(), watcher: false, aheadBlind: false });
    return { card: { today: null, part: await sportPart({ leagueId, state: walkedState, playerId: seat, mark, answers }, view) }, caught };
  } catch (e) {
    console.error(`[sports-results] league ${leagueId}:`, e);
    return { card: { today: null, part: null }, caught: true };
  }
}

/** The sports results read through cards (docs/PLAN-settle-once.md step 3, sports results; CARDS_SPORTS): `readOnly` for an admin
 *  looking as someone (cards.ts Reading), and `where`, filled with each game's card as the shadow's log names it ("game=… seat=… mark=…"). */
export interface SportsVia {
  readOnly?: boolean;
  where?: Map<string, string>;
}

type Watch = ReturnType<typeof stopwatch>;

/** Your games on a season read today's way (all of them, or `only` these), each graded: in the season's order, by league. One that can't
 *  be read costs only itself. */
async function readToday(user: SessionUser, seasonId: string, seasonEvents: SeasonEvents | Promise<SeasonEvents>, sw: Watch, only?: ReadonlySet<string>): Promise<Map<string, SportResult>> {
  const [{ here }, events] = await Promise.all([sw.time(`gamesHere`, gamesHere(user, seasonId, null, null, only)), seasonEvents]);
  const played = here.filter((h) => !h.readOnly && !h.watcher && !!h.playerId);
  const results = await Promise.all(
    played.map((h) =>
      sw.time("resultOf", resultOf(user, seasonId, h, events)).catch((e) => {
        console.error(`[sports-results] league ${h.game.leagueId}:`, e);
        return null;
      })
    )
  );
  return new Map(results.filter((r): r is SportResult => !!r).map((r) => [r.leagueId, r]));
}

/**
 * Your games on these seasons through cards: each game's result is its card's sports part (cards.ts HomeList `sport`), served while
 * nothing it was made from has moved, with what the read adds (its name, the season's games, you on a seat you share). Your seats are
 * one query, your marks kept marks (marks.ts, as the hub's). Read today's way, as the card says (SportCard `today`): a game at its own
 * pace, read first, since today's read readies such a game before it reads your mark; a game in stages; Weekly Calls and Bingo.
 */
async function viaCards(user: SessionUser, seasons: string[], via: SportsVia, sw: Watch): Promise<{ events: SeasonEvents; results: SportResult[] }[]> {
  const [all, events, behind] = await Promise.all([
    // Every game of yours, asked once for all of these seasons.
    games(user.id, { mine: true }),
    eventsFor(seasons),
    // Lane 6 part 64: and every game of a season with a game you're behind on, read at your moment (a card says it as it stands live).
    momentsIn(user.id),
  ]);
  // listHere's: your games on the season, a call (a moment of its game's watch along) left out.
  const listed = seasons.map((seasonId) => ({ seasonId, events: events.get(seasonId)!, list: all.filter((g) => g.seasonId === seasonId && g.yourRole && !g.liveCall) }));
  const inFull = (seasonId: string, g: Game) => g.ownPace || behind.has(seasonId);
  const paced = await Promise.all(
    listed.map(({ seasonId, events, list }) => {
      const ids = new Set(list.filter((g) => inFull(seasonId, g)).map((g) => g.leagueId));
      return ids.size ? readToday(user, seasonId, events, sw, ids) : new Map<string, SportResult>();
    })
  );
  const ids = listed.flatMap((s) => s.list.map((g) => g.leagueId));
  const [seated, marks] = await Promise.all([
    ids.length
      ? pool.query("SELECT league_id, player_id, results_seen_through FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2 ORDER BY seat_slot, created_at", [ids, user.id])
      : { rows: [] },
    seasonMarks(user.id, seasons, seasonSchedules(seasons), { readOnly: via.readOnly }),
  ]);
  // Your seat in each (seatsIn's: the last of yours), with its mark of its own.
  const seat = new Map<string, Seat>();
  for (const r of seated.rows) if (r.player_id) seat.set(r.league_id, { playerId: r.player_id, marked: r.results_seen_through });
  const wants = listed.flatMap(({ seasonId, list }) =>
    list
      .filter((g) => !inFull(seasonId, g) && seat.has(g.leagueId))
      .map((g) => {
        const mine = seat.get(g.leagueId)!;
        const seen = marks.get(seasonId) ?? 0;
        return { leagueId: g.leagueId, seat: mine.playerId, markOf: (lj: HomeList["lj"]) => markOver(lj && { catchingUp: lj.catchingUp, startEpisode: lj.start }, mine, seen) ?? ALL };
      })
  );
  const cards = await sportsCards(wants, { readOnly: via.readOnly });
  sw.mark(`cards(${cards.size}, ${madeOf(cards)})`);
  const cardOf = (leagueId: string) => cards.get(`${leagueId}|${seat.get(leagueId)?.playerId ?? ""}`);
  // The games their cards say are read today's way, and a game you have a seat in with no card or no sports part (making it failed,
  // logged: a part only another screen reads costs these results nothing, the hub's review).
  const todays = (seasonId: string, g: Game) => {
    if (inFull(seasonId, g) || !seat.has(g.leagueId)) return false;
    const s = cardOf(g.leagueId)?.list.sport;
    return !s || !!s.today;
  };
  const today = await Promise.all(
    listed.map(({ seasonId, events, list }) => {
      const ids = new Set(list.filter((g) => todays(seasonId, g)).map((g) => g.leagueId));
      return ids.size ? readToday(user, seasonId, events, sw, ids) : new Map<string, SportResult>();
    })
  );
  return listed.map(({ seasonId, events, list }, i) => {
    const results: SportResult[] = [];
    for (const g of list) {
      if (inFull(seasonId, g) || todays(seasonId, g)) {
        const r = (inFull(seasonId, g) ? paced : today)[i].get(g.leagueId);
        if (r) results.push(r);
        continue;
      }
      const card = cardOf(g.leagueId);
      const part = card?.list.sport?.part;
      if (!card || !part) continue;
      if (via.where) via.where.set(g.leagueId, `game=${g.leagueId} seat=${seat.get(g.leagueId)!.playerId} mark=${card.mark === ALL ? "all" : card.mark}`);
      // A seat you share with others is yours (seatsIn's userOf).
      const shared = card.list.progress.holders;
      const r = resultFrom(part, g, seasonId, events, (w) => (shared[w.seat]?.includes(user.id) ? user.id : w.id));
      results.push(g.archived ? { ...r, archived: true } : r);
    }
    return { events, results };
  });
}

/** Your games in a sports league, each graded as far as you've seen; one that can't be read costs only itself. Through cards with
 *  `cards` (viaCards). */
export async function sportsResults(
  user: SessionUser,
  league: string,
  providers: SportsProvider[] = sportsProviders(),
  o: { cards?: SportsVia; quiet?: boolean } = {}
): Promise<{ results: SportResult[]; games: ResultGame[] }> {
  const sw = o.quiet ? stopwatch(`results-shadow ${league}`, Infinity) : stopwatch(`results ${league}`);
  const out: SportResult[] = [];
  const games = new Map<string, ResultGame>();
  // The league's teams by id, for a game's sides (cached by the provider's wrapper; none: the stored names).
  const listed = new Map<string, { short: string; abbreviation: string | null; color: string | null; alt?: string | null }>();
  try {
    for (const t of (await providers[0]?.teams(league))?.teams ?? []) listed.set(t.id, { short: shortOf(t), abbreviation: t.abbreviation, color: t.color ?? null, alt: t.alt ?? null });
  } catch (e) {
    console.error("[sports-results] teams:", (e as Error).message);
  }
  sw.mark("teams");
  // Every season, and every game on it, side by side (BACKLOG 475: one after another, five seasons took 2 to 4.5 s on production).
  const seasons = await seasonsIn(user.id, league);
  const read = o.cards
    ? await viaCards(user, seasons, o.cards, sw)
    : await Promise.all(
        seasons.map(async (seasonId) => {
          const events = eventsOf(seasonId);
          const results = await readToday(user, seasonId, events, sw);
          return { events: await events, results: [...results.values()] };
        })
      );
  for (const { events, results } of read)
    for (const r of results) {
      out.push(r);
      for (const id of r.events) if (!games.has(id)) games.set(id, gameOf(id, events.at.get(id) ?? null, events.raw.get(id), listed));
    }
  sw.done();
  return { results: out.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "") || a.name.localeCompare(b.name)), games: [...games.values()] };
}
