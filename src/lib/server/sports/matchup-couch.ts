import { gameQuestions, type QuestionFace, type QuestionView } from "../answers";
import type { SessionUser } from "../auth-helpers";
import { couchGamesOnSeasons, type JoinGame } from "../couch-joins";
import { pool } from "../db";
import { couchAsks, providerIdsOf, type CouchAsk } from "./asks";
import { couchPicked } from "./calls";
import type { SumTable } from "@/lib/sports/moment-table";
import { pickersIn } from "@/lib/sports/week-pick";
import type { BankQuestion, BetKind, MatchupBank } from "@/lib/sports/bank-view";

// The couch on one sports game (docs/design-round/redesign-map.md, piece 1: the matchup screen): every couch game this game counts in,
// each with your pick in it and everyone's pick you may see, by that game's own rule (a call's and a rivalry's picks are public as
// they're made; any other game's show its players at the lock, as the game's page shows them: answers.ts gameQuestions). One read
// for the screen, where it was a phone-side gather of three (the couch's games, the game's seasons, each game's questions) capped at
// two rows with no picks. Nothing about the game's result: the screen holds scores as the spoiler shield says.
//
//   GET /api/sports/matchup/couch?couch=&league=&event=

export type MatchupPick = { userId: string | null; name: string; side: string; you: boolean };

export interface MatchupCouchGame {
  leagueId: string;
  seasonId: string;
  /** This game's episode in that game's season. */
  episode: number;
  /** The couch's game as listed (its maker's name for it, else the engine's): the screen names it by its kind and maker. */
  join: JoinGame;
  /** call: the couch's one-game Call it; rivalry: two fans' public sides; week: a question about each game of a slate (your
   *  week's picks); pick: any other game asking who wins this one; other: a game this one counts in (a draft, a lineup). */
  kind: "call" | "rivalry" | "week" | "pick" | "other";
  /** How many real games it's on (1: this one alone). */
  games: number;
  you: {
    playing: boolean;
    /** Your side in it (a team's id), or null. */
    pick: string | null;
    /** Yours to pick or change now (it's open and this game hasn't started). */
    open: boolean;
  };
  /** Everyone's pick on this game you may see, you first. */
  picks: MatchupPick[];
  /** Picks made but not shown yet (they show at the lock): a count, nobody named. Null where unknown (a week's sheet counts its
   *  answers for the whole week, not this game). */
  unseen: number | null;
  /** When picks on this game lock (its kickoff). */
  locksAt: string | null;
  /** What a right pick is worth here. */
  points: number | null;
  /** The question that asks who wins it (a one-game Pick'em's pick is written to it; a call's and a week's have their own writes). */
  question: string | null;
  /** Your points in it so far, as far as you've seen (null where you're not in it, or it counts none). */
  yours: number | null;
  /** Its question naming players a stat settles, where it asks one of you (Pick a few: "Pick three: who has the most receiving
   *  yards?"; lane 6 part 23): the stat and how it's taken, what each right one is worth, your picks (ids as the game's cast has them,
   *  each name and face), and once it's settled as far as you've seen, who was right. Null for any other game. */
  named: MatchupNamed | null;
  /** What this game put in each seat's total, by player id, once its question about it is settled as far as you've seen (a one-game
   *  pick's, a week's pick of it, Pick a few's earned); null while it counts nothing yet (lane 6 part 33, the NFL live test's bug 3: the
   *  watch along behind live takes it back out until your own clock reaches the final, so the table is your moment's). */
  counted: Record<string, number> | null;
  /** A week's Pick'em (lane 6 part 34, the NFL live test's bug 3: its chip read "–" till the week's last final, as the engine counts the
   *  week only then): the week's games, each with its winner once it's final (the phone holds a final as the shield says: useGameScores,
   *  so only the finals you've seen count), and everyone's picks on the games begun; the watch along's tally at your moment
   *  (moment-table.ts weekShare). Null for any other game. */
  week: MatchupWeek | null;
  /** A game of several questions on this one (a Prop sheet: who wins, the top passer, the total; lane 6 part 38): yours across them,
   *  as the answers glance counts them ("2 of 3 right · 1 waiting", "Your 3 calls in"): how many it asks, how many you answered, how
   *  many of those are settled and how many came right (the server's; the watch along counts the settled only once your own clock
   *  reaches the final, since each settles there). Null for a game of one question (its pick says it) and any other game. */
  tally: MatchupTally | null;
  /** A sheet's over/unders on the game's total that you answered (a Prop sheet's "Total points: over or under?"), each with its line,
   *  so the watch along's row has a chip for it beside the side and the top player (lane 6 part 38). Absent elsewhere. */
  totals?: { id: string; ask: string; mine: "over" | "under"; line: number; points: number; picks: { playerId: string; answer: "over" | "under" }[] }[];
  /** A Betting pool on this game (a bank: lane 6 part 49): its questions, everyone's bets you may see and the picked faces' provider
   *  ids, so the watch along settles each bet at your moment (bank-view.ts) and says your bank, never a Prop sheet's "3 of 4 calls in"
   *  over everyone at 500. Absent elsewhere. */
  bank?: MatchupBank;
}

export interface MatchupTally {
  asked: number;
  answered: number;
  settled: number;
  right: number;
}

export interface MatchupWeek {
  games: { id: string; league: string | null; at: string | null; state: "pre" | "in" | "post"; final: boolean; called: string | null; winner: string | "void" | null }[];
  /** Each seat's picks by game (a side's id), and where it ranks by confidence, each pick's weight. */
  picks: { playerId: string; picks: Record<string, string>; times: Record<string, number> }[];
}

export interface MatchupNamed {
  question: string;
  ask: string;
  /** Whose most settles it; none ("") where what they do adds up (`table`). */
  stat: string;
  take: string;
  points: number;
  /** Pick a few: what each one does is worth, added up. */
  table?: SumTable;
  mine: { id: string; name: string; photo: string | null }[];
  /** Who was right, once it's settled as far as you've seen; null while it isn't. */
  right: string[] | null;
  /** Everyone's picks you may see (the game's rule: at the lock), by player id: the watch along's places at your moment (lane 6 part 33). */
  picks: { playerId: string; ids: string[] }[];
  /** Each picked castaway's provider id (`espn:4241478`), by castaway id: a game's lines at your moment are the provider's people, so
   *  the watch along reads each pick's line through it (lane 6 part 34: every pick read "0 yds" and the place "–" while the plays said
   *  "D. Smith · 27 yds"). */
  lines: Record<string, string>;
}

const SIDE = /^[\w.-]{1,40}$/;

/** A wagered answer's own answer ({ answer, stake }: a bank's bet), else the answer itself. */
const unwrap = (a: unknown) => (a && typeof a === "object" && !Array.isArray(a) && "answer" in a ? (a as { answer: unknown }).answer : a);

/** A Betting pool's questions and everyone's bets on them (lane 6 part 49), or null for a game without a bank. Each bet keeps the
 *  engine's verdict as far as the seat has seen and what it put in the bank; the watch along holds both until your clock's final. */
function bankOf(view: { bank: { start: number } | null; questions: QuestionView[] }): MatchupBank | null {
  if (!view.bank) return null;
  const own = view.questions.filter((q) => q.each == null && q.wager != null);
  const kindOf = (q: QuestionView): BetKind =>
    q.answer === "ticket" ? "ticket" : q.answer === "overUnder" && q.settle?.by === "final" && q.settle.take === "total" ? "total" : q.settle?.by === "final" && q.settle.take === "margin" ? "margin" : q.answer === "person" && q.settle?.by === "stat" ? "top" : "other";
  const questions: BankQuestion[] = own.map((q) => ({ id: q.id, kind: kindOf(q), ask: q.ask, line: q.line, options: q.options, stat: q.settle?.by === "stat" ? (q.settle.stat ?? null) : null, odds: typeof q.odds === "number" ? q.odds : null, off: q.verdict?.state === "off" }));
  const seats = new Map<string, MatchupBank["seats"][number]>();
  for (const q of own)
    for (const p of q.people) {
      const a = p.answer && typeof p.answer === "object" && !Array.isArray(p.answer) ? (p.answer as { answer?: unknown; legs?: unknown; stake?: unknown }) : null;
      const stake = Number.isFinite(Number(a?.stake)) ? Math.max(0, Number(a!.stake)) : 0;
      if (!a || !(stake > 0)) continue;
      const answer = Array.isArray(a.legs) ? a.legs.filter((x): x is string => typeof x === "string") : typeof a.answer === "string" ? a.answer : null;
      const seat = seats.get(p.playerId) ?? { playerId: p.playerId, you: p.you, bets: [] };
      seat.bets.push({ question: q.id, answer, stake, right: q.verdict?.state === "known" ? p.right : null, earned: p.earned });
      seats.set(p.playerId, seat);
    }
  return { start: view.bank.start, questions, seats: [...seats.values()], lines: {} };
}

/** The question in a game that asks who wins this one, if it asks. */
export function sideQuestion(qs: QuestionView[], event: string): QuestionView | null {
  return qs.find((q) => q.answer === "side" && (q.each === "game" ? (q.games ?? []).some((g) => g.id === event) : q.each == null)) ?? null;
}

/** The game's question naming players a stat settles (Pick a few), with your picks in it, if it asks one. */
function namedOf(view: { questions: QuestionView[]; cast: QuestionFace[] }): MatchupNamed | null {
  const q = view.questions.find((x) => x.answer === "person" && x.each == null && x.settle?.by === "stat");
  if (!q || q.settle?.by !== "stat") return null;
  const m = unwrap(q.mine);
  const ids = (Array.isArray(m) ? m : m != null ? [m] : []).filter((x): x is string => typeof x === "string");
  const face = (id: string) => view.cast.find((c) => c.id === id) ?? (q.faces ?? []).find((c) => c.id === id) ?? null;
  const mine = ids.map((id) => ({ id, name: face(id)?.name ?? "", photo: face(id)?.photo ?? null }));
  const idsOf = (x: unknown) => ((a) => (Array.isArray(a) ? a : a != null ? [a] : []))(unwrap(x)).filter((x): x is string => typeof x === "string");
  const picks = q.people.map((p) => ({ playerId: p.playerId, ids: idsOf(p.answer) })).filter((p) => p.ids.length);
  return { question: q.id, ask: q.ask, stat: q.settle.stat ?? "", take: q.settle.take, points: q.points, ...(q.settle.take === "sum" ? { table: { points: q.settle.points, ...(q.settle.byPosition ? { byPosition: q.settle.byPosition } : {}) } } : {}), mine, right: q.verdict?.state === "known" ? q.verdict.right : null, picks, lines: {} };
}

/** A sheet's over/unders on the game's total that you answered, with their lines (a line not out yet: left out). */
function totalsOf(qs: QuestionView[]): NonNullable<MatchupCouchGame["totals"]> {
  return qs.flatMap((q) =>
    q.each == null && q.answer === "overUnder" && q.settle?.by === "final" && q.settle.take === "total" && (q.mine === "over" || q.mine === "under") && typeof q.line === "number"
      ? [{ id: q.id, ask: q.ask, mine: q.mine, line: q.line, points: q.points, picks: q.people.flatMap((p) => (p.answer === "over" || p.answer === "under" ? [{ playerId: p.playerId, answer: p.answer as "over" | "under" }] : [])) }]
      : []
  );
}

/** What a sheet of questions put in each seat's total on this game, its settled questions' earned summed (lane 6 part 38: a Prop
 *  sheet's three, never its winner's alone); null while none is settled as far as you've seen. */
export function sheetCounted(qs: QuestionView[]): Record<string, number> | null {
  const known = qs.filter((q) => q.each == null && q.verdict?.state === "known");
  if (!known.length) return null;
  const out: Record<string, number> = {};
  for (const q of known) for (const p of q.people) out[p.playerId] = (out[p.playerId] ?? 0) + p.earned;
  return out;
}

/** Yours across a game's own questions on this game, where it asks two or more (lane 6 part 38): a question answered is one with
 *  something of yours in it; settled, one known (a question called off counts neither way: it's out of the tally); right, yours in it. */
function tallyOf(qs: QuestionView[]): MatchupTally | null {
  const own = qs.filter((q) => q.each == null);
  if (own.length < 2) return null;
  const has = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v != null && v !== "");
  const mine = own.filter((q) => has(q.mine) && q.verdict?.state !== "off");
  const settled = mine.filter((q) => q.verdict?.state === "known");
  const right = settled.filter((q) => q.people.find((p) => p.you)?.right === true).length;
  return { asked: own.length, answered: mine.length, settled: settled.length, right };
}

export const sideOf = (v: unknown): string | null => {
  const s = v && typeof v === "object" ? (v as { answer?: unknown }).answer : v;
  return typeof s === "string" && SIDE.test(s) ? s : null;
};

/** What a question put in each seat's total on this game once it's settled as far as you've seen (lane 6 part 33): a question on
 *  the game alone, each one's earned; a question about each game of a week, this game's right picks (by confidence where it ranks),
 *  once the week's verdict has it. Null while it counts nothing. */
export function countedOf(q: QuestionView | null, event: string): Record<string, number> | null {
  if (!q || q.verdict?.state !== "known") return null;
  if (q.each !== "game") return Object.fromEntries(q.people.map((p) => [p.playerId, p.earned]));
  const v = q.verdict.each?.[event];
  if (!v || v.state !== "known") return null;
  return Object.fromEntries(
    q.people.map((p) => {
      const x = p.answer && typeof p.answer === "object" && !Array.isArray(p.answer) ? (p.answer as Record<string, unknown>)[event] : undefined;
      const side = sideOf(x);
      const times = q.confidence ? Number((x as { confidence?: unknown } | undefined)?.confidence) || 0 : 1;
      return [p.playerId, side && v.right.includes(side) ? times * q.points : 0];
    })
  );
}

export async function matchupCouch(user: SessionUser, couchId: string, league: string, event: string, now = new Date(), sports?: string | null): Promise<MatchupCouchGame[]> {
  const reading = pool.query<{ season_id: string; episode: number; starts_at: Date | null }>("SELECT season_id, episode, starts_at FROM season_events WHERE league = $1 AND event_id = $2", [league, event]);
  const games = await couchGamesOnSeasons(user, couchId, reading.then(({ rows }) => new Set(rows.map((r) => r.season_id))));
  const { rows: here } = await reading;
  const at = new Map(here.map((r) => [r.season_id, r]));
  // The couch's games this game counts in: on a season it's in, inside the game's span, not over.
  const covering = games.filter((c) => {
    // A question on one game (the total, a part's winner) is drawn in its own row: asks.ts couchAsks reads it.
    if (c.ended || !c.seasonId || c.ask) return false;
    const e = at.get(c.seasonId);
    if (!e) return false;
    const from = c.span?.from ?? c.start ?? 1;
    const to = c.span?.to ?? Infinity;
    return e.episode >= from && e.episode <= to;
  });
  if (!covering.length) return [];
  const publicPicks = covering.some((c) => c.picked) ? await couchPicked(couchId, league, event, now) : [];
  // How many real games each is on: its season's games inside its span (a week's Pick'em is one episode of many games).
  const { rows: counts } = await pool.query<{ season_id: string; episode: number; n: number }>(
    "SELECT season_id, episode, count(*)::int AS n FROM season_events WHERE season_id = ANY($1::uuid[]) GROUP BY season_id, episode",
    [[...new Set(covering.map((c) => c.seasonId!))]]
  );
  const sizeOf = (c: JoinGame) => {
    const from = c.span?.from ?? c.start ?? 1;
    const to = c.span?.to ?? Infinity;
    return counts.filter((r) => r.season_id === c.seasonId && r.episode >= from && r.episode <= to).reduce((n, r) => n + r.n, 0);
  };

  return Promise.all(
    covering.map(async (c): Promise<MatchupCouchGame> => {
      const e = at.get(c.seasonId!)!;
      const locksAt = e.starts_at ? e.starts_at.toISOString() : null;
      const begun = !!locksAt && Date.parse(locksAt) <= now.getTime();
      const base = { leagueId: c.leagueId, seasonId: c.seasonId!, episode: e.episode, join: c, games: Math.max(1, sizeOf(c)), locksAt };
      const playing = !!c.you?.playing;
      // A call's or a rivalry's picks are public as they're made, in it or not.
      if (c.picked) {
        const g = publicPicks.find((x) => x.leagueId === c.leagueId);
        const picks = (g?.picks ?? []).map((p) => ({ userId: p.userId, name: p.name, side: p.side, you: p.userId === user.id }));
        const mine = picks.find((p) => p.you)?.side ?? null;
        return { ...base, kind: c.picked, you: { playing, pick: mine, open: !begun }, picks: sortYouFirst(picks), unseen: 0, points: 1, question: null, yours: null, named: null, counted: null, week: null, tally: null };
      }
      if (!playing) return { ...base, kind: "other", you: { playing, pick: null, open: false }, picks: [], unseen: null, points: null, question: null, yours: null, named: null, counted: null, week: null, tally: null };
      // Yours: the game's own view of its questions, as its page reads it (what you may see of others' answers is its rule).
      const view = await gameQuestions(user, c.seasonId!, c.leagueId, e.episode, now, sports).catch(() => null);
      const q = view ? sideQuestion(view.questions, event) : null;
      // Its question naming players a stat settles, each pick's provider id read for its line at your moment.
      const namedLined = async () => {
        const named = view ? namedOf(view) : null;
        if (named) {
          const ids = [...new Set([...named.mine.map((x) => x.id), ...named.picks.flatMap((x) => x.ids)])];
          const state = (await pool.query("SELECT state FROM leagues WHERE id = $1", [c.leagueId])).rows[0]?.state;
          if (state) named.lines = Object.fromEntries(await providerIdsOf(state, c.seasonId!, ids).catch(() => new Map<string, string>()));
          if (state && named.table?.byPosition) named.table.groups = Object.fromEntries(ids.flatMap((id) => (state.statGroups?.[id] ? [[id, state.statGroups[id]]] : [])));
        }
        return named;
      };
      if (!q) {
        const named = await namedLined();
        // A Betting pool (lane 6 part 49): its bets, the top player's faces read by the named question's provider ids.
        const bank = view ? bankOf(view) : null;
        if (bank) {
          bank.lines = named?.lines ?? {};
          return { ...base, kind: "other", you: { playing, pick: null, open: false }, picks: [], unseen: null, points: null, question: null, yours: view!.points, named, counted: sheetCounted(view!.questions), week: null, tally: null, bank };
        }
        return { ...base, kind: "other", you: { playing, pick: null, open: false }, picks: [], unseen: null, points: null, question: null, yours: view?.points ?? null, named, counted: named ? countedOf(view!.questions.find((x) => x.id === named.question) ?? null, event) : null, week: null, tally: view ? tallyOf(view.questions) : null };
      }
      if (q.each === "game") {
        const mine = q.mine && typeof q.mine === "object" && !Array.isArray(q.mine) ? sideOf((q.mine as Record<string, unknown>)[event]) : null;
        const started = (q.games ?? []).find((g) => g.id === event)?.started ?? begun;
        const byside = pickersIn(q.people, event);
        const picks: MatchupPick[] = [...byside.entries()].flatMap(([side, ps]) => ps.map((p) => ({ userId: q.people.find((x) => x.userId === p.id || x.playerId === p.id)?.userId ?? null, name: p.name, side, you: p.you })));
        if (mine && !picks.some((p) => p.you)) picks.push({ userId: user.id, name: "You", side: mine, you: true });
        return { ...base, kind: "week", you: { playing, pick: mine, open: q.status === "open" && !started }, picks: sortYouFirst(picks), unseen: null, points: q.points, question: q.id, yours: view!.points, named: null, counted: countedOf(q, event), week: await weekOf(c.seasonId!, e.episode, q), tally: null };
      }
      const mine = sideOf(q.mine);
      const picks: MatchupPick[] = q.people.flatMap((p) => {
        const side = sideOf(p.answer);
        return side ? [{ userId: p.userId, name: p.name, side, you: p.you }] : [];
      });
      if (mine && !picks.some((p) => p.you)) picks.push({ userId: user.id, name: "You", side: mine, you: true });
      const shown = picks.filter((p) => !p.you).length;
      // A sheet of several questions (a Prop sheet): its top player's pick and its total ride along for the row's chips, and what it
      // counted is the sheet's, not its winner's alone.
      const tally = tallyOf(view!.questions);
      const named = tally ? await namedLined() : null;
      return { ...base, kind: "pick", you: { playing, pick: mine, open: q.status === "open" }, picks: sortYouFirst(picks), unseen: Math.max(0, q.answered - shown - (mine ? 1 : 0)), points: q.points, question: q.id, yours: view!.points, named, counted: tally ? sheetCounted(view!.questions) : countedOf(q, event), week: null, tally, ...(tally ? { totals: totalsOf(view!.questions) } : {}) };
    })
  );
}

/** A week's games as kept (each final's winner as its sides say it: sports_events.teams; a final with none, level: "void", as a
 *  called game is) and everyone's picks on the games begun that the question shows (answers.ts: a pick shows once its game starts),
 *  for the watch along's tally (lane 6 part 34). */
async function weekOf(seasonId: string, episode: number, q: QuestionView): Promise<MatchupWeek> {
  const { rows } = await pool.query<{ event_id: string; state: string | null; final: boolean | null; teams: { id?: unknown; winner?: unknown }[] | null }>(
    `SELECT e.event_id, f.state, f.final, f.teams FROM season_events e
       LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.season_id = $1 AND e.episode = $2`,
    [seasonId, episode]
  );
  const kept = new Map(rows.map((r) => [String(r.event_id), r]));
  const games = (q.games ?? []).map((g) => {
    const r = kept.get(g.id);
    const final = !!r?.final;
    const won = (Array.isArray(r?.teams) ? r!.teams : []).find((t) => t.winner === true);
    const winner = g.called ? "void" : final ? (won && typeof won.id === "string" ? won.id : "void") : null;
    const state: "pre" | "in" | "post" = final || r?.state === "post" ? "post" : r?.state === "in" || g.started ? "in" : "pre";
    return { id: g.id, league: g.league, at: g.startsAt, state, final, called: g.called, winner };
  });
  const picks = q.people.map((p) => {
    const a = p.answer && typeof p.answer === "object" && !Array.isArray(p.answer) ? (p.answer as Record<string, unknown>) : {};
    const out: Record<string, string> = {};
    const times: Record<string, number> = {};
    for (const [id, x] of Object.entries(a)) {
      const side = sideOf(x);
      if (!side) continue;
      out[id] = side;
      if (q.confidence) times[id] = Number((x as { confidence?: unknown } | undefined)?.confidence) || 0;
    }
    return { playerId: p.playerId, picks: out, times };
  });
  return { games, picks };
}

function sortYouFirst(ps: MatchupPick[]): MatchupPick[] {
  return [...ps.filter((p) => p.you), ...ps.filter((p) => !p.you)];
}

/** The couch's questions on this game (asks.ts), each with every answer: public as made, in it or not. */
export async function matchupAsks(couchId: string, league: string, event: string, now = new Date()): Promise<CouchAsk[]> {
  return couchAsks(couchId, league, event, now);
}
