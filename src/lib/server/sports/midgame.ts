import type { PoolClient } from "pg";
import Spec from "@/lib/game/game-spec";
import { sportOf, specContextOf, windowOpenedAt, type PlayWindow, type WindowPlay } from "@/lib/sports";
import { botAnswer, botBet, botId, BOTS } from "@/lib/sports/call-bots";
import { chipsFine, chipsOf, ledgerOf, mostOf, type PointCall } from "@/lib/sports/call-points";
import { byNewRules, onTheWall } from "@/lib/sports/call-fair";
import { askedOf, askId, AWAY_MS, ASKS_MOST, canAsk, lineFor, type AskedCall, type AskedFor, type AskRow, type CouchAsks } from "@/lib/sports/ask-couch";
import { IN_TIME_MS } from "@/lib/sports/ask-line";
import { asksIn, asksOnCouch, THEIRS } from "@/lib/sports/ask-pace";
import { NAMED_MOST } from "@/lib/sports/ask-words";
import { SAME_BREAK_MS } from "@/lib/sports/call-prompt";
import { wholeOf, type Whole } from "@/lib/sports/final";
import { callKindOf, callOptions, makeSpec, makeWords, type MakeAsk } from "@/lib/sports/make-game";
import { heldTo, offIn, shutsAt, type Before } from "@/lib/sports/mid-judge";
import { QUICK_WORDS, quickCame, quickOf } from "@/lib/sports/quick";
import { cameIn, LATE_MOST, lateWords, older, tapOf, toldFirst } from "@/lib/sports/late";
import { windowCall, windowDecidedAt } from "@/lib/sports/window";
import { changed } from "../../../../rooms/src/protocol";
import { moveMoment } from "../air-times";
import type { SessionUser } from "../auth-helpers";
import { requireCouch } from "../couches";
import { HttpError, pool, tx } from "../db";
import { onItNow, toldTill } from "./here";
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
// What shuts one is the play that settles it or plainly changes it, and one that makes no sense any more is called off (call-fair.ts, the same rule a party's
// room has). A play gets here half a minute and more after it's run, so an answer that's taken can turn out to have come after the snap: it's kept, with when it was tapped (`moment`,
// watching live: by the clock on the wall), and every count leaves it out, here and on each phone, once the play says so. It's theirs to change for its whole minute, so what it was before each
// change is kept with it (`was`), and the one that counts is the last from before the snap (mid-judge.ts heldTo).
//
// The quick ones (lib/sports/quick.ts; the user, 2026-12-31) and chips that add up came on the last day of 2026: a page says it has them by `v=2`. One from before isn't sent a call it couldn't draw,
// and its answer at a break that has one is refused in words: what it was asked there isn't what the couch was.
//
// People ask each other for one too (docs/design-round/football-questions-spec.md, section 4; migration 0580): what's waiting, as it stands where whoever's reading is in the game, and whose a question
// was. Who's next is ask-couch.ts's to say and what fits at a break is each phone's, by the same picker as a room's; the first of them to get there says what it came to (`come`), and it's that break's
// question for everybody, answered or not. Whose it was is written here from what's been asked, never taken from a phone. From `v=3` on a page is sent nothing from further on than it is: not a call, nor
// one that's waiting, nor that one of theirs has been asked already; one from before gets what it always did, and hides it itself.
//
// Points (docs/design-round/calls-points.md): an answer carries what was put on it, held here to what they have left at their moment. No
// bank is kept: call-points.ts works everyone's out from the answers, here and on each phone.
//
//   GET  /api/sports/midgame?couch=&league=&event=&at=&v=
//   POST /api/sports/midgame?couch=   { league, event, play, at, make, answer, bet?, moment?, alone?, live?, stopped?, tapped?, want?, v? }
//   and to ask the couch one, to take it back, and as one comes up (`want`: what it was asked for as): { league, event, moment?, v, ask: { kind, man? } | unask: true | come: { play, at, make, want } }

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
  answers: (MidWho & { answer: string; bet: number | null; t: number | null; /** It came late, tapped in time with no signal. */ late?: true; /** What it was before it was changed. */ was?: Before[] })[] | null;
  /** What was right, once it's known and your moment's past it ("off" when it counts for nobody). */
  came: string | null;
  /** The play that settled it (ms), known as `came` is. */
  cameAt: number | null;
  /** Whose it is, where somebody asked for it; and that it's the nearest to the one they'd picked. */
  by?: AskedFor & { swapped?: true };
}

/** One there are questions in. */
const asks = (league: string) => /^[a-z]+\/[a-z0-9.-]+$/.test(league) && asksIn(league);
const ID = /^[\w.-]{1,40}$/;
const CALLS = ["yes", "more", "outscores", "next"];
/** A page that has the quick ones. */
const PAGE = 2;
/** And one that people ask from. */
const ASKS = 3;
const isQuick = (r: { make: MakeAsk }) => r.make.part?.asks?.kind === "quick";

/** One of theirs can lean this much (ask-pace.ts THEIRS), and another phone's numbers are a few either side of this one's: a room takes as much (play/room/questions.ts). */
const LEANS = 100 * THEIRS + 6;

const gameOf = (g: { league?: unknown; event?: unknown }) => {
  if (typeof g.league !== "string" || !asks(g.league) || typeof g.event !== "string" || !ID.test(g.event)) throw new HttpError(400, "Which game? { league, event }");
  return { league: g.league, event: g.event };
};

type Game = { plays: WindowPlay[]; final: boolean; whole: Whole | null } | null;
/** The game's plays so far, as the live view's poller has them (kept 10 s); null while ESPN doesn't say. */
async function playsOf(league: string, event: string): Promise<Game> {
  const live = await liveLines([{ provider: "espn", league, event_id: event, starts_at: null, state: "in", final: null, lines: null }]).catch(() => null);
  const g = live ? [...live.games.values()][0] : null;
  return g?.plays?.length ? { plays: g.plays, final: g.final, whole: wholeOf(g) } : null;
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

const askOf = (r: Pick<Row, "play" | "at" | "make">) => ({ play: r.play, at: r.at.getTime(), make: r.make });
/** The play that shuts one (ms), or null while none has; without the plays whole, the first inside it. */
const shutsIn = (r: Pick<Row, "play" | "at" | "make">, game: Game, league: string): number | null => (!game || !r.make.part ? null : game.whole ? shutsAt(askOf(r), game.whole.plays, league) : windowOpenedAt(game.plays, r.make.part));
/** Why it's been called off, or null. */
const offNow = (r: Pick<Row, "play" | "at" | "make">, game: Game, league: string) => (game?.whole ? offIn(askOf(r), game.whole.plays, { sides: game.whole.teams, people: game.whole.people }, league) : null);

/** Somebody's answer as it's kept. */
type Kept = { answer: string; bet: number | null; t: number | null; was?: Before[] | null };
async function callsOf(user: SessionUser, rows: Row[], league: string, game: Game, moment: number): Promise<MidCall[]> {
  if (!rows.length) return [];
  const { rows: said } = await pool.query(
    `SELECT a.call_id, a.who, a.user_id, a.answer, a.bet, a.moment, a.was, a.late_at, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name
       FROM midgame_call_answers a LEFT JOIN "user" u ON u.id = a.user_id WHERE a.call_id = ANY($1::uuid[]) ORDER BY a.answered_at, a.who`,
    [rows.map((r) => r.id)]
  );
  return rows.map((r) => {
    const opens = shutsIn(r, game, league);
    const all = said
      .filter((a) => a.call_id === r.id)
      .map((a) => ({ who: a.who as string, name: (a.name as string | null) ?? String(a.who).replace(/^bot:/, ""), userId: (a.user_id as string | null) ?? null, you: a.user_id === user.id, bot: !a.user_id, answer: a.answer as string, bet: (a.bet as number | null) ?? null, t: (a.moment as Date | null)?.getTime() ?? null, ...(a.late_at ? { late: true as const } : {}), ...(a.was ? { was: a.was as Before[] } : {}) }))
      // (Changed after the snap, it's what it was before: told so here too, for a page that wouldn't know.)
      .map((a) => heldTo({ at: r.at.getTime() }, a, opens, league) ?? a);
    const mine = all.find((a) => a.you)?.answer ?? null;
    const known = r.came_at != null && r.came_at.getTime() <= moment;
    const shut = known || (opens != null && opens <= moment);
    const who = all.map((a) => ({ who: a.who, name: a.name, userId: a.userId, you: a.you, bot: a.bot }));
    return { id: r.id, play: r.play, at: r.at.getTime(), make: r.make, text: makeWords(league, r.make).sentence, mine, who, answers: mine != null || shut ? all : null, came: known ? r.came : null, cameAt: known ? r.came_at!.getTime() : null };
  });
}

/** What came of a call by these plays, and when; null while it's open. */
function cameOf(r: Row, game: NonNullable<Game>, league: string): { came: string; at: number } | null {
  const part = r.make.part;
  const off = offNow(r, game, league);
  if (off) return { came: "off", at: off.at };
  if (part && isQuick(r)) {
    const q = game.whole && quickCame(part, game.whole.plays, game.final);
    return q?.answer ? { came: q.answer, at: q.at! } : null;
  }
  const at = part ? windowDecidedAt(game.plays, part, game.final) : null;
  if (!part || at == null) return null;
  const said = windowCall(game.plays, part, game.final);
  return { came: said == null || said === "draw" ? "off" : said, at };
}

/** What came of each call, kept once it's known, and put right where the plays now say otherwise (a score taken back, a catch given to
 *  someone else): only by plays that reach as far as the one that had settled it. */
async function settle(rows: Row[], game: Game, league: string): Promise<void> {
  if (!game) return;
  const reach = Math.max(...game.plays.map((p) => (p.at ? Date.parse(p.at) : 0)));
  for (const r of rows) {
    const now = cameOf(r, game, league);
    if ((now?.came ?? null) === r.came || (r.came_at != null && r.came_at.getTime() > reach)) continue;
    r.came = now?.came ?? null;
    r.came_at = now ? new Date(now.at) : null;
    await pool.query("UPDATE midgame_calls SET came = $2, came_at = $3 WHERE id = $1 AND came IS DISTINCT FROM $2", [r.id, r.came, r.came_at]);
  }
}

type Where = { league?: unknown; event?: unknown; at?: unknown; v?: unknown };
/** A game's calls so far, oldest first, as you may see them at your moment (`at`, ms; live without one), and what's been asked of the couch, for a page that has it. */
export async function midgameNow(user: SessionUser, couchId: string, o: Where): Promise<{ calls: MidCall[]; asks?: CouchAsks }> {
  const { league, event } = gameOf(o);
  const role = await requireCouch(user, couchId);
  const page = Number(o.v);
  const moment = moveMoment(o.at);
  const { rows: every } = await pool.query<Row>("SELECT id, play, at, make, came, came_at FROM midgame_calls WHERE couch_id = $1 AND league = $2 AND event_id = $3 ORDER BY at", [couchId, league, event]);
  // (Live has no moment of its own: a play's time can be a breath ahead of this clock.)
  const upTo = Number(o.at) > 0 ? moment : Infinity;
  const rows = page >= ASKS ? every.filter((r) => r.at.getTime() <= upTo) : page >= PAGE ? every : every.filter((r) => !isQuick(r));
  const game = rows.some((r) => r.came == null || Date.now() - r.came_at!.getTime() < AGAIN_MS) ? await glanceOf(league, event) : null;
  await settle(rows, game, league);
  const calls = await callsOf(user, rows, league, game, moment);
  if (!(page >= ASKS) || !asksOnCouch(league)) return { calls };
  const asks = await askRows(pool, couchId, league, event);
  const on = onItNow({ couchId, league, event }, AWAY_MS);
  const all = every.map(askedCall);
  const counted = on.size > NAMED_MOST;
  // Only somebody behind what the couch has had needs telling whether it's over.
  const past = every.some((r) => r.at.getTime() > upTo);
  const final = past && !!(game ?? (await glanceOf(league, event)))?.final;
  const ahead = [...on].some(([who, x]) => who !== user.id && x.told && !x.live && x.at != null && x.at > upTo);
  const offered = role !== "viewer" && canAsk({ calls: all, moment: upTo, final, ahead });
  return {
    calls: calls.map((c, i) => ((by) => (by ? { ...c, by } : c))(askedOf({ ...askedCall(rows[i]), make: rows[i].make }, { asks, calls: all, me: user.id, counted }))),
    asks: lineFor({ asks, calls: all, me: user.id, moment: upTo, here: new Set(on.keys()), offered }),
  };
}
export const midgameCalls = async (user: SessionUser, couchId: string, o: Where): Promise<MidCall[]> => (await midgameNow(user, couchId, o)).calls;

// ---- what people ask each other ----

type Db = Pick<PoolClient, "query"> | typeof pool;
const askedCall = (r: Row): AskedCall => ({ id: r.id, at: r.at.getTime(), off: r.came === "off" ? (r.came_at?.getTime() ?? null) : null });
/** All that's been asked of a couch on a game, whatever became of it. */
async function askRows(db: Db, couchId: string, league: string, event: string): Promise<AskRow[]> {
  const { rows } = await (db as PoolClient).query(
    `SELECT a.id, a.user_id AS who, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name, a.kind, a.man,
            (extract(epoch FROM a.moment) * 1000)::float8 AS moment, (extract(epoch FROM a.asked_at) * 1000)::float8 AS asked, a.call_id AS call, a.gone_at IS NOT NULL AS gone
       FROM midgame_asks a JOIN "user" u ON u.id = a.user_id WHERE a.couch_id = $1 AND a.league = $2 AND a.event_id = $3 ORDER BY a.asked_at`,
    [couchId, league, event]
  );
  return rows as AskRow[];
}
/** One thing at a time on a couch's game: one call a break whoever's first, and one waiting a person. */
const oneAtATime = (c: PoolClient, couchId: string, event: string) => c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`midgame:${couchId}:${event}`]);
/** Where somebody is as they ask, on their word only where they've a clock of their own on the game; live, now. */
async function whereNow(user: SessionUser, event: string, moment: unknown): Promise<number> {
  return (await momentsOn(user.id, [event])).has(event) ? moveMoment(moment) : Date.now();
}
const whereRead = (body: Record<string, unknown>): Where => ({ league: body.league, event: body.event, v: body.v, at: body.moment });
/** Theirs that's waiting, or as good as: one that's come up further on than they are hasn't, as far as they know. */
const stillTheirs = (asks: AskRow[], calls: AskedCall[], who: string, moment: number) => asks.filter((a) => a.who === who && !a.gone && (!a.call || (calls.find((c) => c.id === a.call)?.at ?? -Infinity) > moment));
const callsIn = async (c: PoolClient, couchId: string, league: string, event: string): Promise<Row[]> =>
  (await c.query<Row>("SELECT id, play, at, make, came, came_at FROM midgame_calls WHERE couch_id = $1 AND league = $2 AND event_id = $3 ORDER BY at", [couchId, league, event])).rows;
const gone = (c: PoolClient, ids: string[]) => c.query("UPDATE midgame_asks SET gone_at = now() WHERE id = ANY($1::uuid[])", [ids]);

/** Ask the couch one, in place of any of yours that's waiting: in for the breaks after where you are. */
export async function askMidgame(user: SessionUser, couchId: string, body: Record<string, unknown>) {
  const { league, event } = gameOf(body);
  if ((await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "Join the couch to ask it something");
  const of = asksOnCouch(league);
  const x = (body.ask ?? {}) as { kind?: unknown; man?: unknown };
  // One that's about somebody says who, and nothing else does.
  if (!of || typeof x.kind !== "string" || !Object.hasOwn(of.near, x.kind) || (of.men.includes(x.kind as never) ? !(typeof x.man === "string" && /^\d{1,12}$/.test(x.man)) : x.man !== undefined)) throw new HttpError(400, "That isn't one you can ask");
  const [kind, man] = [x.kind, (x.man as string | undefined) ?? null];
  const moment = await whereNow(user, event, body.moment);
  await tx(async (c: PoolClient) => {
    await oneAtATime(c, couchId, event);
    const [asks, calls] = [await askRows(c, couchId, league, event), (await callsIn(c, couchId, league, event)).map(askedCall)];
    const was = stillTheirs(asks, calls, user.id, moment);
    if (was.some((a) => askId(a) === askId({ kind, man }))) return;
    if (asks.filter((a) => a.who === user.id).length >= ASKS_MOST) throw new HttpError(409, "That\u2019s all you can ask tonight");
    if (was.length) await gone(c, was.map((a) => a.id));
    await c.query("INSERT INTO midgame_asks (couch_id, league, event_id, user_id, kind, man, moment) VALUES ($1, $2, $3, $4, $5, $6, to_timestamp($7::float8 / 1000))", [couchId, league, event, user.id, kind, man, moment]);
  });
  return midgameNow(user, couchId, whereRead(body));
}
/** Yours, taken back. */
export async function unaskMidgame(user: SessionUser, couchId: string, body: Record<string, unknown>) {
  const { league, event } = gameOf(body);
  await requireCouch(user, couchId);
  const moment = await whereNow(user, event, body.moment);
  await tx(async (c: PoolClient) => {
    await oneAtATime(c, couchId, event);
    const was = stillTheirs(await askRows(c, couchId, league, event), (await callsIn(c, couchId, league, event)).map(askedCall), user.id, moment);
    if (was.length) await gone(c, was.map((a) => a.id));
  });
  return midgameNow(user, couchId, whereRead(body));
}
/** Everybody waiting on one that were in time for a break: whoever's there, or all of them where the last of them has just gone. */
async function inFor(c: PoolClient, o: { couchId: string; league: string; event: string; at: number; want: unknown }): Promise<AskRow[]> {
  if (typeof o.want !== "string") return [];
  const all = (await askRows(c, o.couchId, o.league, o.event)).filter((a) => !a.gone && !a.call && askId(a) === o.want && a.moment <= o.at + IN_TIME_MS);
  const on = onItNow(o, AWAY_MS);
  const there = all.filter((a) => on.has(a.who));
  return there.length ? there : all;
}
/** One that somebody asked for has come up on a phone: it's the break's question from here on, whether anybody answers it or not. Nothing where the couch has had one there, or it's under way where they
 *  are, or nobody's asked for it after all: what there is comes back either way. */
export async function openMidgame(user: SessionUser, couchId: string, body: Record<string, unknown>) {
  const { league, event } = gameOf(body);
  if ((await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "Join the couch to answer its calls");
  const come = (body.come ?? {}) as Record<string, unknown>;
  const { play, at } = breakOf(come);
  const [game, moment] = await Promise.all([playsOf(league, event), whereNow(user, event, body.moment)]);
  const { make } = makeOf(league, come.make, teamsOf(game));
  await tx(async (c: PoolClient) => {
    await oneAtATime(c, couchId, event);
    const asking = { play, at: new Date(at), make };
    const shuts = shutsIn(asking, game, league);
    if (breaksCall(await callsIn(c, couchId, league, event), play, at, game, league) || offNow(asking, game, league) || (shuts != null && shuts <= moment)) return;
    const theirs = await inFor(c, { couchId, league, event, at, want: come.want });
    if (theirs.length) await callFor(c, { couchId, league, event, play, at, make }, theirs);
  });
  return midgameNow(user, couchId, whereRead(body));
}
/** The call the couch has at a break already. (One that's been called off is out of the way: the next break's its own.) */
function breaksCall<R extends Row>(rows: R[], play: string, at: number, game: Game, league: string): R | null {
  const away = (r: Row) => (r.play === play ? 0 : Math.abs(r.at.getTime() - at));
  return rows.filter((r) => r.play === play || (away(r) < SAME_BREAK_MS && !offNow(r, game, league))).sort((x, y) => away(x) - away(y))[0] ?? null;
}
/** A break's call made, and whose it is. */
async function callFor(c: PoolClient, o: { couchId: string; league: string; event: string; play: string; at: number; make: MakeAsk }, theirs: AskRow[]): Promise<Row> {
  const row = (
    await c.query<Row>("INSERT INTO midgame_calls (couch_id, league, event_id, play, at, make) VALUES ($1, $2, $3, $4, to_timestamp($5::float8 / 1000), $6) RETURNING id, play, at, make, came, came_at", [o.couchId, o.league, o.event, o.play, o.at, JSON.stringify(o.make)])
  ).rows[0];
  if (theirs.length) await c.query("UPDATE midgame_asks SET call_id = $1 WHERE id = ANY($2::uuid[])", [row.id, theirs.map((a) => a.id)]);
  return row;
}
const breakOf = (x: Record<string, unknown>): { play: string; at: number } => {
  const at = Math.round(Number(x.at));
  if (typeof x.play !== "string" || !ID.test(x.play) || !Number.isFinite(at) || at <= 0 || at > Date.now() + 60_000) throw new HttpError(400, "Which break? { play, at }");
  return { play: x.play, at };
};
/** The two sides' ids: as the game has them, else by its last score. */
const teamsOf = (game: Game): string[] => game?.whole?.teams.map((t) => t.id) ?? Object.keys([...(game?.plays ?? [])].reverse().find((p) => p.score)?.score ?? {});

/** What a phone says it asks, held to what a call can be: only its own fields, and our own check takes the game it would make. */
function makeOf(league: string, raw: unknown, teams: string[]): { make: MakeAsk; answers: string[] | null } {
  const bad = () => new HttpError(400, "That call isn't one on this game");
  const m = raw as MakeAsk | null;
  if (!m || typeof m !== "object" || m.kind !== "call" || !m.part || !m.words || JSON.stringify(m).length > 3000 || !chipsFine(m)) throw bad();
  const odds = oddsOf(m);
  const quick = quickOf(m.part.asks);
  if (quick) {
    // One of a sport's own: nothing in it but what that sport says it has, and always with what it pays.
    const [a, from, to] = [quick.a, m.part.from, m.part.to];
    const ids = odds ? Object.keys(odds) : [];
    const says = quick.sport.says(a, "", [], teams.map((id) => ({ id, short: "" }))).answers.map((x) => x.value);
    const two = says.length === 2 ? says : ids.filter((x) => /^\d{1,6}$/.test(x));
    const whence = from?.kind === "start" || (from?.kind === "moment" && Number.isFinite(from.at) && (from.after === undefined || ID.test(String(from.after))));
    const till = to?.kind === "unit" || to?.kind === "score" || to?.kind === "end" || (to?.kind === "period" && Number.isInteger(to.period) && to.period >= 1 && to.period <= 4);
    if (m.call !== "quick" || !whence || !till || !quick.sport.fine(a, teams) || two.length !== 2 || ids.sort().join() !== two.sort().join()) throw bad();
    const make: MakeAsk = { kind: "call", stat: "", call: "quick", part: m.part as PlayWindow, words: QUICK_WORDS, ...(typeof m.ofName === "string" && m.ofName.length <= 40 ? { ofName: m.ofName } : {}), odds: odds!, ...(m.chips && { chips: m.chips }) };
    return { make, answers: two };
  }
  if (!CALLS.includes(m.call ?? "")) throw bad();
  const make: MakeAsk = { kind: "call", stat: "", call: m.call, part: m.part as PlayWindow, words: m.words, ...(typeof m.ofName === "string" ? { ofName: m.ofName } : {}) };
  const made = makeSpec(league, make);
  const sport = sportOf(league);
  if ("why" in made || !sport || Spec.specProblems({ ...made.spec, span: { from: 1, to: 1 } } as never, specContextOf(sport, league) as never).length) throw bad();
  if (odds) make.odds = odds;
  if (odds && m.chips) make.chips = m.chips;
  return { make, answers: answersOf(league, make) };
}
/** What the picker can say of one that somebody asked for, and no more: a bet's paid by them. Ours are nearer even than that (`near`, call-prompt.ts FAIR). */
function oddsOf(m: MakeAsk): Record<string, number> | null {
  const odds = m.odds && typeof m.odds === "object" ? Object.entries(m.odds) : [];
  return odds.length === 2 && odds.every(([k, n]) => k.length <= 40 && Number.isInteger(n) && n >= 100 - LEANS && n <= LEANS) && Number(odds[0][1]) + Number(odds[1][1]) === 100 ? Object.fromEntries(odds) : null;
}
const near = (m: MakeAsk) => Object.values(m.odds ?? {}).every((n) => n <= 67);
/** A call's answers. Two sides' are their teams' ids: the odds have them; null where there are no odds (then the plays' own). */
function answersOf(league: string, make: MakeAsk): string[] | null {
  if (isQuick({ make })) return make.odds ? Object.keys(make.odds) : null;
  const text = makeWords(league, make).sentence;
  const kind = callKindOf(text);
  return kind === "yes" || kind === "more" ? callOptions(kind, [], text).map((x) => x.value) : make.odds ? Object.keys(make.odds) : null;
}

/** A call and what some of its people said, as what they have left to bet is worked out from. */
type Told = Row & { /** How many have answered it. */ n: number; said: (Kept & { who: string; /** When it was tapped. */ given: number })[] | null };
/** What someone has left to bet at a moment, but for this call's own: 200 and their settled bets since, less what's on the ones still open
 *  there. */
function leftOf(who: string, rows: Told[], but: string, moment: number, game: Game, league: string): number {
  const calls = rows
    .filter((r) => r.id !== but)
    .map((r): PointCall => {
      const came = (game && cameOf(r, game, league)) ?? (r.came != null && r.came_at ? { came: r.came, at: r.came_at.getTime() } : null);
      const known = came && came.at <= moment ? came : null;
      const shuts = shutsIn(r, game, league);
      return { at: r.at.getTime(), odds: r.make.odds ?? null, settled: known?.at ?? null, off: known?.came === "off", right: known && known.came !== "off" ? [known.came] : null, answers: (r.said ?? []).flatMap((a) => heldTo({ at: r.at.getTime() }, a, shuts, league) ?? []).map((a) => ({ who: a.who, answer: a.answer, bet: a.bet, t: a.t, name: "", you: false })) };
    });
  return ledgerOf(calls, who).left;
}

/** Answer a break's call, or change your answer to it or what's on it, until its window opens at your moment. The first answer makes it; anyone else's at
 *  the same break is on that one. */
export async function answerMidgame(user: SessionUser, couchId: string, body: Record<string, unknown>): Promise<MidCall> {
  const { league, event } = gameOf(body);
  if ((await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "Join the couch to answer its calls");
  const { play, at } = breakOf(body);
  const said = typeof body.answer === "string" ? body.answer : "";
  const bet = body.bet == null ? null : Number(body.bet);
  if (bet != null && !(Number.isInteger(bet) && bet >= 0)) throw new HttpError(400, "A bet is a whole number of points");
  const at0 = moveMoment(body.moment);
  const tapped = tapOf(body.tapped, Date.now());
  const [game, seen, clocks] = await Promise.all([playsOf(league, event), seenTo(user.id, { event }), body.live === true ? null : momentsOn(user.id, [event])]);
  /** Watching it live: by their word, or with no clock of their own on it. */
  const live = !clocks?.has(event);
  const teams = Object.keys([...(game?.plays ?? [])].reverse().find((p) => p.score)?.score ?? {});
  const asked = makeOf(league, body.make, teamsOf(game));
  const page = Number(body.v) >= PAGE;
  const row = await tx(async (c: PoolClient) => {
    // One call a break, whoever answers first; one answer at a time, so two of yours at once can't both spend the same points.
    await oneAtATime(c, couchId, event);
    // (And one of yours on another couch, so two at once can't both be the eighth late one.)
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`late:${user.id}:${event}`]);
    // The night's calls, with your answers and the computer players': which one's this break's, and what's left to bet.
    const { rows } = await c.query<Told>(
      `SELECT c.id, c.play, c.at, c.make, c.came, c.came_at, (SELECT count(*)::int FROM midgame_call_answers a WHERE a.call_id = c.id) AS n,
              (SELECT json_agg(json_build_object('who', a.who, 'answer', a.answer, 'bet', a.bet, 'was', a.was, 't', extract(epoch FROM a.moment) * 1000, 'given', extract(epoch FROM a.answered_at) * 1000)) FROM midgame_call_answers a WHERE a.call_id = c.id AND a.who = ANY($4)) AS said
         FROM midgame_calls c WHERE c.couch_id = $1 AND c.league = $2 AND c.event_id = $3 ORDER BY c.at`,
      [couchId, league, event, [user.id, ...BOTS.map(botId)]]
    );
    const was = breaksCall(rows, play, at, game, league);
    if (was && isQuick(was) && !page) throw new HttpError(409, "The app\u2019s been updated. Close it and open it again to answer this one");
    const make = was ? was.make : asked.make;
    const answers = (was ? answersOf(league, was.make) : asked.answers) ?? teams;
    // (A yes to one thing's never a yes to another: two phones with their own numbers for somebody can ask about two people at one break.)
    if (!answers.includes(said) || (was && page && makeWords(league, was.make).sentence !== makeWords(league, asked.make).sentence)) throw new HttpError(was ? 409 : 400, was ? "Your couch was asked it a little differently" : "That isn't one of its answers");
    const asking = { play: was?.play ?? play, at: was?.at ?? new Date(at), make };
    if (offNow(asking, game, league)) throw new HttpError(409, "Called off: it can\u2019t be answered now");
    const opens = shutsIn(asking, game, league);
    const fair = byNewRules(asking.at.getTime(), league);
    /** Where in the game they were: live, it's the wall's clock, as the snap that shuts it is told by. (A call from before that rule: never past the play that shut it, since nobody had
     *  that one yet.) */
    const reckoned = opens != null ? Math.min(at0, opens - 1) : at0;
    const moment = live && !fair ? reckoned : live ? Math.round(onTheWall(game?.plays ?? [], tapped ?? Date.now(), reckoned)) : at0;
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
    // (The phone that it came up on may not have got through to say so: whose it is goes with the first answer, then.)
    const theirs = was ? [] : await inFor(c, { couchId, league, event, at, want: body.want });
    // (Odds that none of ours would have, on one that nobody asked for: a quick one's nothing without them, and a longer one carries no points.)
    if (!was && !theirs.length && !near(make)) {
      if (isQuick({ make })) throw new HttpError(400, "That call isn't one on this game");
      delete make.odds;
      delete make.chips;
    }
    const row = was ?? (await callFor(c, { couchId, league, event, play, at, make }, theirs));
    // Points only where the answers say how likely they are, never more than the most there is on one nor than they have.
    const put = (who: string, n: number | null) => (n == null || !make.odds ? null : Math.min(n, mostOf(make), leftOf(who, rows, row.id, moment, game, league)));
    // What it was goes with it: changed after the snap, before the play's here to say so, it's that that counts.
    const before = had?.t == null ? null : changed(had.was ?? undefined, [had.answer, had.bet, had.t]);
    await c.query(
      `INSERT INTO midgame_call_answers (call_id, who, user_id, answer, moment, bet, late_at, answered_at, was) VALUES ($1, $2, $2, $3, to_timestamp($4::float8 / 1000), $5, CASE WHEN $6 THEN now() END, COALESCE(to_timestamp($7::float8 / 1000), now()), $8)
       ON CONFLICT (call_id, who) DO UPDATE SET answer = EXCLUDED.answer, moment = EXCLUDED.moment, bet = EXCLUDED.bet, answered_at = EXCLUDED.answered_at, late_at = EXCLUDED.late_at, was = EXCLUDED.was`,
      [row.id, user.id, said, moment, put(user.id, bet), came === "late", tapped, before && JSON.stringify(before)]
    );
    if (!was?.n && body.alone === true)
      for (const name of BOTS) {
        const [who, call] = [botId(name), `${event}|${row.play}`];
        await c.query("INSERT INTO midgame_call_answers (call_id, who, answer, moment, bet) VALUES ($1, $2, $3, to_timestamp($4::float8 / 1000), $5) ON CONFLICT DO NOTHING", [row.id, who, botAnswer(name, call, answers, make.odds), moment, put(who, botBet(name, call, chipsOf(make)))]);
      }
    return row;
  });
  const [call] = await callsOf(user, [row], league, game, at0);
  if (!page || !(Number(body.v) >= ASKS) || !asksOnCouch(league)) return call;
  const [asks, calls] = await Promise.all([askRows(pool, couchId, league, event), pool.query<Row>("SELECT id, play, at, make, came, came_at FROM midgame_calls WHERE couch_id = $1 AND league = $2 AND event_id = $3 ORDER BY at", [couchId, league, event])]);
  const by = askedOf({ ...askedCall(row), make: row.make }, { asks, calls: calls.rows.map(askedCall), me: user.id, counted: onItNow({ couchId, league, event }, AWAY_MS).size > NAMED_MOST });
  return by ? { ...call, by } : call;
}
