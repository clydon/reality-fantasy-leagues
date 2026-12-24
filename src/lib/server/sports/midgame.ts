import type { PoolClient } from "pg";
import Spec from "@/lib/game/game-spec";
import { sportOf, specContextOf, windowOpenedAt, type PlayWindow, type WindowPlay } from "@/lib/sports";
import { ledgerOf, SIZES, type PointCall } from "@/lib/sports/call-points";
import { SAME_BREAK_MS } from "@/lib/sports/call-prompt";
import { callKindOf, callOptions, makeSpec, makeWords, type MakeAsk } from "@/lib/sports/make-game";
import { cameIn, LATE_MOST, lateWords, older, tapOf, toldFirst } from "@/lib/sports/late";
import { windowCall, windowDecidedAt } from "@/lib/sports/window";
import { moveMoment } from "../air-times";
import type { SessionUser } from "../auth-helpers";
import { requireCouch } from "../couches";
import { HttpError, pool, tx } from "../db";
import { toldTill } from "./here";
import { liveLines } from "./live-lines";
import { momentsOn, seenTo } from "./places";
import { hadAt } from "./reaches";

// The calls the app asks by itself while a couch watches a game (docs/design-round/midgame-calls.md; what and when:
// src/lib/sports/call-prompt.ts, worked out on each phone from the same plays). Kept apart from the couch's games (migration 0491): one
// row a break, made by the first answer to it, so nothing of it can reach the couch's feed, the bell, a push, the games lists or couch
// points. A call someone makes from the game button is a game as ever (start.ts).
//
// Nobody sees another's answer until their own is in, or it's too late to give one (its window has opened at their moment); who has
// answered shows. Behind live an answer carries your moment, on your word as own pace is, and is refused only once the play that opens
// the window is behind you, or had been live before you put your clock back (places.ts seenTo: going behind reopens nothing), or had reached a
// phone of yours that was on it live (lib/sports/late.ts: a moment long gone isn't taken from someone who's been told since). Only from somebody with
// a clock of their own kept on the game (places.ts): anybody else is watching live, whatever their page says. Tapped live with
// no signal, it counts up to five minutes after the call closed, eight times a night, if nothing of yours was heard from as it did
// (docs/PLAN-lost-signal.md). What was right is kept once a read finds it known, and put right with the game's plays.
//
// Points (docs/design-round/calls-points.md): an answer carries what was put on it, held here to what they have left at their moment. No
// bank is kept: call-points.ts works everyone's out from the answers, here and on each phone.
//
//   GET  /api/sports/midgame?couch=&league=&event=&at=
//   POST /api/sports/midgame?couch=   { league, event, play, at, make, answer, bet?, moment?, alone?, live?, stopped?, tapped? }

export interface MidWho {
  who: string;
  name: string;
  userId: string | null;
  you: boolean;
  bot: boolean;
}

export interface MidCall {
  id: string;
  play: string;
  /** The break's time on the game's timeline (ms). */
  at: number;
  make: MakeAsk;
  /** The question whole. */
  text: string;
  mine: string | null;
  /** Who's answered, and what they said once you may see it (null before), with what they put on it and where in the game they were (ms). */
  who: MidWho[];
  answers: (MidWho & { answer: string; bet: number | null; t: number | null; /** It came late, tapped in time with no signal. */ late?: true })[] | null;
  /** What was right, once it's known and your moment's past it ("off" when it counts for nobody). */
  came: string | null;
  /** The play that settled it (ms), known as `came` is. */
  cameAt: number | null;
}

const LEAGUE = /^football\/[a-z0-9.-]+$/;
const ID = /^[\w.-]{1,40}$/;
const CALLS = ["yes", "more", "outscores", "next"];
/** Beside someone watching alone, two computer players, the same two all night, so there's someone to beat. */
const BOTS = ["Ada", "Max"];

const gameOf = (g: { league?: unknown; event?: unknown }) => {
  if (typeof g.league !== "string" || !LEAGUE.test(g.league) || typeof g.event !== "string" || !ID.test(g.event)) throw new HttpError(400, "Which game? { league, event }");
  return { league: g.league, event: g.event };
};

type Game = { plays: WindowPlay[]; final: boolean } | null;
/** The game's plays so far, as the live view's poller has them (kept 10 s); null while ESPN doesn't say. */
async function playsOf(league: string, event: string): Promise<Game> {
  const live = await liveLines([{ provider: "espn", league, event_id: event, starts_at: null, state: "in", final: null, lines: null }]).catch(() => null);
  const g = live ? [...live.games.values()][0] : null;
  return g?.plays?.length ? { plays: g.plays, final: g.final } : null;
}

/** The same for the read every phone asks: the plays half a minute old at most. Reading a game's plays is most of what an ask costs (about
 *  150 ms of the live server's time a new answer of ESPN's), and all a read has from them is what the phone works out for itself from its own:
 *  what was right, and that it's too late. An answer reads them as they are. */
const GLANCE_MS = 30_000;
/** One settled this lately is still looked at: a play can be put right once it's been reviewed. */
const AGAIN_MS = 10 * 60_000;
const glances = new Map<string, { at: number; game: Promise<Game> }>();
function glanceOf(league: string, event: string): Promise<Game> {
  const key = `${league}|${event}`;
  const last = glances.get(key);
  if (last && Date.now() - last.at < GLANCE_MS) return last.game;
  const game = playsOf(league, event);
  const glance = { at: Date.now(), game };
  glances.delete(key);
  glances.set(key, glance);
  // ESPN not saying isn't kept as long: what's settled, and everyone's bets on it, would wait on it.
  void game.then((g) => !g && (glance.at -= GLANCE_MS - 10_000));
  if (glances.size > 50) glances.delete(glances.keys().next().value!);
  return game;
}

interface Row {
  id: string;
  play: string;
  at: Date;
  make: MakeAsk;
  came: string | null;
  came_at: Date | null;
}

async function callsOf(user: SessionUser, rows: Row[], league: string, game: Game, moment: number): Promise<MidCall[]> {
  if (!rows.length) return [];
  const { rows: said } = await pool.query(
    `SELECT a.call_id, a.who, a.user_id, a.answer, a.bet, a.moment, a.late_at, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name
       FROM midgame_call_answers a LEFT JOIN "user" u ON u.id = a.user_id WHERE a.call_id = ANY($1::uuid[]) ORDER BY a.answered_at, a.who`,
    [rows.map((r) => r.id)]
  );
  return rows.map((r) => {
    const all = said
      .filter((a) => a.call_id === r.id)
      .map((a) => ({ who: a.who as string, name: (a.name as string | null) ?? String(a.who).replace(/^bot:/, ""), userId: (a.user_id as string | null) ?? null, you: a.user_id === user.id, bot: !a.user_id, answer: a.answer as string, bet: (a.bet as number | null) ?? null, t: (a.moment as Date | null)?.getTime() ?? null, ...(a.late_at ? { late: true as const } : {}) }));
    const mine = all.find((a) => a.you)?.answer ?? null;
    const known = r.came_at != null && r.came_at.getTime() <= moment;
    const opens = game && r.make.part ? windowOpenedAt(game.plays, r.make.part) : null;
    const shut = known || (opens != null && opens <= moment);
    const who = all.map((a) => ({ who: a.who, name: a.name, userId: a.userId, you: a.you, bot: a.bot }));
    return { id: r.id, play: r.play, at: r.at.getTime(), make: r.make, text: makeWords(league, r.make).sentence, mine, who, answers: mine != null || shut ? all : null, came: known ? r.came : null, cameAt: known ? r.came_at!.getTime() : null };
  });
}

/** What came of a call by these plays, and when; null while it's open. */
function cameOf(r: Row, game: NonNullable<Game>): { came: string; at: number } | null {
  const part = r.make.part;
  const at = part ? windowDecidedAt(game.plays, part, game.final) : null;
  if (!part || at == null) return null;
  const said = windowCall(game.plays, part, game.final);
  return { came: said == null || said === "draw" ? "off" : said, at };
}

/** What came of each call, kept once it's known, and put right where the plays now say otherwise (a score taken back, a catch given to
 *  someone else): only by plays that reach as far as the one that had settled it. */
async function settle(rows: Row[], game: Game): Promise<void> {
  if (!game) return;
  const reach = Math.max(...game.plays.map((p) => (p.at ? Date.parse(p.at) : 0)));
  for (const r of rows) {
    const now = cameOf(r, game);
    if ((now?.came ?? null) === r.came || (r.came_at != null && r.came_at.getTime() > reach)) continue;
    r.came = now?.came ?? null;
    r.came_at = now ? new Date(now.at) : null;
    await pool.query("UPDATE midgame_calls SET came = $2, came_at = $3 WHERE id = $1 AND came IS DISTINCT FROM $2", [r.id, r.came, r.came_at]);
  }
}

/** A game's calls so far, oldest first, as you may see them at your moment (`at`, ms; live without one). */
export async function midgameCalls(user: SessionUser, couchId: string, o: { league?: unknown; event?: unknown; at?: unknown }): Promise<MidCall[]> {
  const { league, event } = gameOf(o);
  await requireCouch(user, couchId);
  const { rows } = await pool.query<Row>("SELECT id, play, at, make, came, came_at FROM midgame_calls WHERE couch_id = $1 AND league = $2 AND event_id = $3 ORDER BY at", [couchId, league, event]);
  const game = rows.some((r) => r.came == null || Date.now() - r.came_at!.getTime() < AGAIN_MS) ? await glanceOf(league, event) : null;
  await settle(rows, game);
  return callsOf(user, rows, league, game, moveMoment(o.at));
}

/** What a phone says it asks, held to what a call can be: only its own fields, and our own check takes the game it would make. */
function makeOf(league: string, raw: unknown): { make: MakeAsk; answers: string[] | null } {
  const bad = () => new HttpError(400, "That call isn't one on this game");
  const m = raw as MakeAsk | null;
  if (!m || typeof m !== "object" || m.kind !== "call" || !CALLS.includes(m.call ?? "") || !m.part || !m.words || JSON.stringify(m).length > 3000) throw bad();
  const make: MakeAsk = { kind: "call", stat: "", call: m.call, part: m.part as PlayWindow, words: m.words, ...(typeof m.ofName === "string" ? { ofName: m.ofName } : {}) };
  const made = makeSpec(league, make);
  const sport = sportOf(league);
  if ("why" in made || !sport || Spec.specProblems({ ...made.spec, span: { from: 1, to: 1 } } as never, specContextOf(sport, league) as never).length) throw bad();
  const odds = m.odds && typeof m.odds === "object" ? Object.entries(m.odds) : [];
  // What the picker can say (call-prompt.ts FAIR) and no more: a bet's paid by them.
  if (odds.length === 2 && odds.every(([k, n]) => k.length <= 40 && Number.isInteger(n) && n >= 33 && n <= 67) && Number(odds[0][1]) + Number(odds[1][1]) === 100) make.odds = Object.fromEntries(odds);
  return { make, answers: answersOf(league, make) };
}
/** A call's answers. Two sides' are their teams' ids: the odds have them; null where there are no odds (then the plays' own). */
function answersOf(league: string, make: MakeAsk): string[] | null {
  const text = makeWords(league, make).sentence;
  const kind = callKindOf(text);
  return kind === "yes" || kind === "more" ? callOptions(kind, [], text).map((x) => x.value) : make.odds ? Object.keys(make.odds) : null;
}

/** The same number for the same person's same call every time, 0 to 1. */
const feel = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
/** A computer player's answer: each as often as it was said to be likely. */
export function botAnswer(who: string, call: string, answers: string[], odds: Record<string, number> | undefined): string {
  const all = [...answers].sort();
  let at = feel(`${who}|${call}`) * (odds ? all.reduce((n, k) => n + (odds[k] ?? 0), 0) : all.length);
  return all.find((k) => (at -= odds ? (odds[k] ?? 0) : 1) < 0) ?? all[all.length - 1];
}

/** What a computer player puts on a call: Ada mostly half, Max mostly double. No more than they have, as anyone's (leftOf). */
function botBet(name: string, call: string): number {
  const x = feel(`${name}|bet|${call}`);
  return name === "Max" ? (x < 0.35 ? SIZES[1] : SIZES[2]) : x < 0.55 ? SIZES[0] : SIZES[1];
}

/** A call and what some of its people said, as what they have left to bet is worked out from. */
type Told = Row & { said: { who: string; answer: string; bet: number | null; t: number | null; /** When it was tapped. */ given: number }[] | null };
/** What someone has left to bet at a moment, but for this call's own: 200 and their settled bets since, less what's on the ones still open
 *  there. */
function leftOf(who: string, rows: Told[], but: string, moment: number, game: Game): number {
  const calls = rows
    .filter((r) => r.id !== but)
    .map((r): PointCall => {
      const came = (game && cameOf(r, game)) ?? (r.came != null && r.came_at ? { came: r.came, at: r.came_at.getTime() } : null);
      const known = came && came.at <= moment ? came : null;
      return { at: r.at.getTime(), odds: r.make.odds ?? null, settled: known?.at ?? null, off: known?.came === "off", right: known && known.came !== "off" ? [known.came] : null, answers: (r.said ?? []).map((a) => ({ ...a, name: "", you: false })) };
    });
  return ledgerOf(calls, who).left;
}

/** Answer a break's call, or change your answer to it, until its window opens at your moment. The first answer makes it; anyone else's at
 *  the same break is on that one. */
export async function answerMidgame(user: SessionUser, couchId: string, body: Record<string, unknown>): Promise<MidCall> {
  const { league, event } = gameOf(body);
  if ((await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "Join the couch to answer its calls");
  const at = Math.round(Number(body.at));
  if (typeof body.play !== "string" || !ID.test(body.play) || !Number.isFinite(at) || at <= 0 || at > Date.now() + 60_000) throw new HttpError(400, "Which break? { play, at }");
  const play = body.play;
  const said = typeof body.answer === "string" ? body.answer : "";
  const asked = makeOf(league, body.make);
  const bet = body.bet == null ? null : Number(body.bet);
  if (bet != null && !(Number.isInteger(bet) && bet >= 0)) throw new HttpError(400, "A bet is a whole number of points");
  const at0 = moveMoment(body.moment);
  const tapped = tapOf(body.tapped, Date.now());
  const [game, seen, clocks] = await Promise.all([playsOf(league, event), seenTo(user.id, { event }), body.live === true ? null : momentsOn(user.id, [event])]);
  /** Watching it live: by their word, or with no clock of their own on it. */
  const live = !clocks?.has(event);
  const teams = Object.keys([...(game?.plays ?? [])].reverse().find((p) => p.score)?.score ?? {});
  const row = await tx(async (c: PoolClient) => {
    // One call a break, whoever answers first; one answer at a time, so two of yours at once can't both spend the same points.
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`midgame:${couchId}:${event}`]);
    // (And one of yours on another couch, so two at once can't both be the eighth late one.)
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`late:${user.id}:${event}`]);
    // The night's calls, with your answers and the computer players': which one's this break's, and what's left to bet.
    const { rows } = await c.query<Told>(
      `SELECT c.id, c.play, c.at, c.make, c.came, c.came_at,
              (SELECT json_agg(json_build_object('who', a.who, 'answer', a.answer, 'bet', a.bet, 't', extract(epoch FROM a.moment) * 1000, 'given', extract(epoch FROM a.answered_at) * 1000)) FROM midgame_call_answers a WHERE a.call_id = c.id AND a.who = ANY($4)) AS said
         FROM midgame_calls c WHERE c.couch_id = $1 AND c.league = $2 AND c.event_id = $3 ORDER BY c.at`,
      [couchId, league, event, [user.id, ...BOTS.map((b) => `bot:${b}`)]]
    );
    const away = (r: Row) => (r.play === play ? 0 : Math.abs(r.at.getTime() - at));
    const was = rows.filter((r) => away(r) < SAME_BREAK_MS).sort((x, y) => away(x) - away(y))[0] ?? null;
    const make = was ? was.make : asked.make;
    const answers = (was ? answersOf(league, was.make) : asked.answers) ?? teams;
    if (!answers.includes(said)) throw new HttpError(was ? 409 : 400, was ? "Your couch was asked it a little differently" : "That isn't one of its answers");
    const opens = game && make.part ? windowOpenedAt(game.plays, make.part) : null;
    /** Where in the game they were: live, never past the play that shut it, since nobody had that one yet. */
    const moment = opens != null && live ? Math.min(at0, opens - 1) : at0;
    // Said again, its first answer lost on the way (docs/PLAN-lost-signal.md): it's in, and that's the answer.
    const had = was?.said?.find((a) => a.who === user.id);
    if (was && had?.answer === said && had.t != null && (tapped != null || had.bet === bet) && [at0, moment].some((t) => Math.abs(had.t! - t) < 2)) return was;
    // A newer one of theirs is in, from another phone.
    if (was && had && older(tapped, had.given)) return was;
    const came = await (async () => {
      if (opens == null) return "open" as const;
      const [had, heard, now] = [hadAt(event, opens), toldTill(user.id, event), Date.now()];
      if (opens <= seen || (!live && opens <= at0)) return "closed" as const;
      // Behind live, their moment is on their word, but for what they'd been told live. Live, it's a reckoning (how long since the last play
      // reached the phone), and the call's shut by when the next one reached us.
      // (Set there with no signal, it's their word alone: late, one of the eight, five minutes from the tap.)
      const stopped = !live && body.stopped === true;
      if (!live && !stopped) return toldFirst(had, heard, now) ? ("closed" as const) : ("open" as const);
      const { rows: late } = await c.query("SELECT count(*)::int AS n FROM midgame_call_answers a JOIN midgame_calls m ON m.id = a.call_id WHERE a.user_id = $1 AND m.event_id = $2 AND a.late_at IS NOT NULL AND a.call_id IS DISTINCT FROM $3::uuid", [user.id, event, was?.id ?? null]);
      return cameIn({ closed: had, stopped, tapped, heard, now, lates: late[0]?.n ?? LATE_MOST });
    })();
    if (came !== "open" && came !== "late") throw new HttpError(409, came !== "closed" ? lateWords(came) : "Too late: it's under way");
    const row =
      was ??
      (
        await c.query<Row>("INSERT INTO midgame_calls (couch_id, league, event_id, play, at, make) VALUES ($1, $2, $3, $4, to_timestamp($5::float8 / 1000), $6) RETURNING id, play, at, make, came, came_at", [couchId, league, event, play, at, JSON.stringify(make)])
      ).rows[0];
    // Points only where the answers say how likely they are, never more than double a tap's nor than they have.
    const put = (who: string, n: number | null) => (n == null || !make.odds ? null : Math.min(n, SIZES[2], leftOf(who, rows, row.id, moment, game)));
    await c.query(
      `INSERT INTO midgame_call_answers (call_id, who, user_id, answer, moment, bet, late_at, answered_at) VALUES ($1, $2, $2, $3, to_timestamp($4::float8 / 1000), $5, CASE WHEN $6 THEN now() END, COALESCE(to_timestamp($7::float8 / 1000), now()))
       ON CONFLICT (call_id, who) DO UPDATE SET answer = EXCLUDED.answer, moment = EXCLUDED.moment, bet = EXCLUDED.bet, answered_at = EXCLUDED.answered_at, late_at = EXCLUDED.late_at`,
      [row.id, user.id, said, moment, put(user.id, bet), came === "late", tapped]
    );
    if (!was && body.alone === true)
      for (const name of BOTS) {
        const [who, call] = [`bot:${name}`, `${event}|${row.play}`];
        await c.query("INSERT INTO midgame_call_answers (call_id, who, answer, moment, bet) VALUES ($1, $2, $3, to_timestamp($4::float8 / 1000), $5) ON CONFLICT DO NOTHING", [row.id, who, botAnswer(name, call, answers, make.odds), moment, put(who, botBet(name, call))]);
      }
    return row;
  });
  return (await callsOf(user, [row], league, game, at0))[0];
}
