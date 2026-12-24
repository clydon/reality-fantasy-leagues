import { answerOnly } from "../answers";
import type { SessionUser } from "../auth-helpers";
import { requireCouch } from "../couches";
import { joinGame } from "../couch-joins";
import { HttpError, pool } from "../db";
import { deleteLeague } from "../end-game";
import { personName } from "../person-name";
import { stepOut } from "./calls";
import { A_CALL, A_PART, ASKS, JUST_PICKS, SETTINGS_ROW, WHO_WINS } from "./couch-picks";
import { sportOf } from "@/lib/sports";
import { namedDay } from "@/lib/sports/big-days";
import { eastDay } from "@/lib/sports/hold";
import { startWord } from "@/lib/sports/make-game";
import { begun as hasBegun } from "@/lib/sports/hide";
import { addSlate } from "./find";
import { leagueNow } from "./league-now";
import { startSport } from "./start";
import type { SportsProvider } from "./types";

// Who wins, picked once (docs/design-round/league-games-spec.md, 6; the user, 2026-12-24: "a week's picks are always there with nobody starting them").
// A pick on a real game goes in the couch's sheet for the week that game's in, which is made by whoever picks first and which everybody after them is
// in from their first pick; and every other game of theirs on that couch that asks who wins the same one has it too, so nobody's asked twice and the
// two never disagree. A week's Pick'em somebody already started is that week's sheet.
//
//   POST /api/sports/couch/picks?couch=   { league, picks: { [event]: a side's id | null } }     null takes it back
//                                         { league, open: event }                                the sheet its week is on, with a seat of yours in it
//
// A pick made on a game's own page (POST /api/seasons/[id]/answers) goes to the others the same way (alsoElsewhere), and a game you've just started or
// joined comes with the picks you've made (bringPicks). Not a game ranked by how sure
// (each pick there is a rank as well), nor a bet. Every write is answers.ts's own, with its locks: what a game won't take, it doesn't get.

export interface WeekPicked {
  /** The week's sheet these are in. */
  sheet: { leagueId: string; seasonId: string } | null;
  /** Games that couldn't be picked any more, or yet, and why. */
  refused: { event: string; why: string }[];
}
interface Opts {
  providers?: SportsProvider[];
  now?: Date;
}
/** A question of the couch's that asks who wins one of these. */
interface Asking {
  leagueId: string;
  seasonId: string;
  episode: number;
  event: string;
  question: string;
  /** Asked of each game of a week, its answer by game; else the game's own. */
  each: boolean;
  /** Your seat in it; null: you aren't in it. */
  player: string | null;
  /** The picks themselves and nothing more, which anybody can walk into; and how many real games that turn of it has. */
  sheet: boolean;
  many: number;
  /** Whether it's a week's, for a day with a sheet of its own: Christmas's, in a league with a game most nights. */
  other: boolean;
}
const LEAGUE = /^[a-z0-9-]+\/[a-z0-9.-]+$/;
const ID = /^[\w.-]{1,40}$/;
const MOST = 40;

/** Every game of the couch's that asks who wins one of these real games: yours, and the sheets you could walk into. */
async function asking(couchId: string, league: string, userId: string, events: string[]): Promise<Asking[]> {
  const { rows } = await pool.query(
    `WITH here AS MATERIALIZED (
       SELECT l.id, l.created_at, t.* FROM leagues l CROSS JOIN LATERAL ${SETTINGS_ROW} WHERE l.couch_id = $1 AND l.deleted_at IS NULL
     ), l AS (
       SELECT x.*, ${ASKS} AS asks, ss.id AS season_id, COALESCE(x."startEpisode", 1) AS first, x."endEpisode" AS last
         FROM here x JOIN shows s ON s.slug = x."showId" AND s.kind = 'sport' AND split_part(s.sports_league, ':', 2) = $2
         JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = x."wikiSeason"
        WHERE x."archivedAt" IS NULL
     )
     SELECT l.id AS "leagueId", l.season_id AS "seasonId", e.episode, e.event_id AS event, q->>'id' AS question, COALESCE(q->>'each' = 'game', false) AS each, m.player_id AS player,
            (${JUST_PICKS} AND (m.player_id IS NOT NULL OR (l."allowLateJoiners" IS DISTINCT FROM 'false' AND l."joinMode" IS DISTINCT FROM 'ask'))) AS sheet,
            (SELECT count(DISTINCT o.event_id)::int FROM season_events o WHERE o.season_id = e.season_id AND o.league = $2 AND o.episode = e.episode) AS many,
            e.starts_at AS at, EXISTS (SELECT 1 FROM sports_slates z WHERE z.season_id = l.season_id AND z.cadence = 'week') AS week
       FROM l CROSS JOIN LATERAL jsonb_array_elements(l.asks) q
       JOIN season_events e ON e.season_id = l.season_id AND e.league = $2 AND e.event_id = ANY($4::text[]) AND e.episode >= l.first AND (l.last IS NULL OR e.episode <= l.last)
       LEFT JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $3
      WHERE ${WHO_WINS} AND NOT ${A_PART} AND NOT ${A_CALL} AND COALESCE(q->>'confidence', 'false') <> 'true'
      ORDER BY l.created_at, l.id`,
    [couchId, league, userId, events]
  );
  const nights = sportOf(league)?.lock === "daily";
  return rows.map(({ at, week, ...x }) => ({ ...x, other: nights && week && !!at && !!namedDay(league, eastDay(new Date(at).getTime())) }));
}
/** The sheet a game's week is picked on: the one you're in, then the one with the most of the week in it, then the first made. A game on this one alone
 *  isn't a week's, where the week has more (`alone`: it hasn't). */
const sheetFor = (xs: Asking[], event: string, alone: boolean): Asking | null =>
  xs.filter((x) => x.event === event && x.sheet && x.each && !x.other && (alone || x.many > 1)).sort((a, b) => Number(!!b.player) - Number(!!a.player) || b.many - a.many)[0] ?? null;

/** The league's own season, week by week, and which week of it each of these is in; made if nobody ever has. One with a game most nights is cut by the
 *  day: what's asked of it is Christmas Day's five, never the forty-five of that week. */
async function weeksOf(user: SessionUser, league: string, events: string[], o: Opts): Promise<{ seasonId: string; at: Map<string, { episode: number; many: number; begun: boolean }> }> {
  const lnow = await leagueNow(league, { providers: o.providers, now: o.now });
  const { seasonId } = await addSlate(user.id, { league, slate: lnow && !lnow.weeks.length ? { cadence: "day" } : {} }, { providers: o.providers, follow: false });
  const { rows } = await pool.query(
    `SELECT e.event_id, e.episode, (SELECT count(DISTINCT x.event_id)::int FROM season_events x WHERE x.season_id = $1 AND x.episode = e.episode) AS many,
            EXISTS (SELECT 1 FROM season_events x WHERE x.season_id = $1 AND x.episode = e.episode AND x.starts_at <= $3) AS begun
       FROM season_events e WHERE e.season_id = $1 AND e.event_id = ANY($2::text[])`,
    [seasonId, events, o.now ?? new Date()]
  );
  return { seasonId, at: new Map(rows.map((r) => [r.event_id as string, { episode: r.episode as number, many: r.many as number, begun: r.begun as boolean }])) };
}

/** A winner tapped isn't a sport taken up: being on the sheet follows its season, and for somebody who follows neither the league nor a team in it, and
 *  hadn't it already, that's put back once they're on (`await (await notTheirs(...))()`), so it's not among what they watch. Where they are in it stays. */
async function notTheirs(userId: string, league: string, seasonId: string): Promise<() => Promise<void>> {
  const { rows } = await pool.query(
    `SELECT EXISTS (SELECT 1 FROM show_follows WHERE user_id = $1 AND season_id = $2) OR EXISTS (SELECT 1 FROM league_follows WHERE user_id = $1 AND league = $3)
         OR EXISTS (SELECT 1 FROM team_follows WHERE user_id = $1 AND league = $3) AS theirs`,
    [userId, seasonId, league]
  );
  return async () => {
    if (!rows[0].theirs) await pool.query("UPDATE show_follows SET following = false WHERE user_id = $1 AND season_id = $2", [userId, seasonId]);
  };
}

/** Which of these can't be picked, and why: begun by this server's clock, called off, or not a team that's playing. One nobody's kept is left to weeksOf. */
async function shutTo(league: string, picks: Record<string, string | null>, now: Date): Promise<WeekPicked["refused"]> {
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (e.event_id) e.event_id, COALESCE(f.starts_at, e.starts_at) AS at, COALESCE(f.state, 'pre') AS state, f.called, COALESCE(f.teams, e.teams) AS teams
       FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.league = $1 AND e.event_id = ANY($2::text[]) ORDER BY e.event_id, f.final DESC NULLS LAST, e.starts_at DESC`,
    [league, Object.keys(picks)]
  );
  return rows.flatMap((g) => {
    const side = picks[g.event_id];
    const why =
      g.called === "postponed" || g.called === "canceled"
        ? "That game’s been called off"
        : hasBegun({ state: g.state, at: g.at && new Date(g.at).toISOString() }, now.getTime())
          ? `Picks closed at ${startWord(league)}`
          : side !== null && side !== "draw" && !(g.teams as { id: unknown }[]).some((t) => String(t.id) === side)
            ? "Pick one of its two teams"
            : null;
    return why ? [{ event: g.event_id as string, why }] : [];
  });
}

/** Yours on each game of a question, as it's kept. */
async function kept(x: Asking): Promise<Record<string, unknown>> {
  const { rows } = await pool.query("SELECT answer FROM game_answers WHERE league_id = $1 AND player_id = $2 AND question = $3 AND episode = $4", [x.leagueId, x.player, x.question, x.episode]);
  const a = rows[0]?.answer;
  return a && typeof a === "object" && !Array.isArray(a) ? { ...a } : {};
}
/** These sides on one game's question: the whole week's again, since a sheet is one answer. */
async function write(user: SessionUser, xs: Asking[], picks: Record<string, string | null>, now: Date): Promise<void> {
  const [x] = xs;
  if (!x.each) return void (await answerOnly(user, x.seasonId, x.leagueId, { episode: x.episode, answers: { [x.question]: picks[x.event] } }, now));
  const all = await kept(x);
  const was = JSON.stringify(all);
  for (const { event } of xs) {
    if (picks[event] === null) delete all[event];
    else all[event] = picks[event];
  }
  if (JSON.stringify(all) !== was) await answerOnly(user, x.seasonId, x.leagueId, { episode: x.episode, answers: { [x.question]: Object.keys(all).length ? all : null } }, now);
}
/** The only pick somebody had on a sheet, taken back on the game's own page: they're off it again, as before the tap, so it never asks them for the rest
 *  of the week; and a sheet with nobody on it goes. Not somebody who came for the sheet itself. */
async function offAgain(user: SessionUser, couchId: string, x: Asking): Promise<void> {
  if (Object.keys(await kept(x)).length) return;
  if ((await pool.query("SELECT 1 FROM leagues l, jsonb_array_elements(l.state->'players') p WHERE l.id = $1 AND p->>'id' = $2 AND p ? 'came'", [x.leagueId, x.player])).rowCount) return;
  const { rows } = await pool.query("SELECT user_id FROM league_memberships WHERE league_id = $1 AND user_id <> $2 ORDER BY created_at", [x.leagueId, user.id]);
  const text = `${personName(user)} took back their pick`;
  if (rows[0]) await stepOut(user, x.leagueId, rows[0].user_id as string, text);
  else await deleteLeague(user, { leagueId: x.leagueId, gameName: "the week’s picks", couchId, seasonId: x.seasonId, text: `${text}, so the week’s sheet went` });
}
/** What you've said already on this couch of games still to come, given to every other game of yours there that asks the same and hasn't your answer: one
 *  you've just started or joined, or the week's sheet, when you'd picked a game at a time before. Where two of yours differ the sheet's stands, and
 *  with none on it neither moves. */
async function bringAlong(user: SessionUser, couchId: string, league: string, now: Date): Promise<void> {
  const { rows: coming } = await pool.query("SELECT DISTINCT event_id FROM season_events WHERE league = $1 AND starts_at > $2 AND starts_at < $2::timestamptz + interval '9 days'", [league, now]);
  const xs = (await asking(couchId, league, user.id, coming.map((r) => r.event_id as string))).filter((x) => x.player);
  const groups = byAnswer(xs);
  if (groups.length < 2) return;
  const has = new Map<Asking, string | null>();
  await Promise.all(
    groups.map(async (g) => {
      const { rows } = await pool.query("SELECT answer FROM game_answers WHERE league_id = $1 AND player_id = $2 AND question = $3 AND episode = $4", [g[0].leagueId, g[0].player, g[0].question, g[0].episode]);
      const a = rows[0]?.answer;
      for (const x of g) has.set(x, ((v) => (typeof v === "string" ? v : null))(x.each ? (a && typeof a === "object" ? (a as Record<string, unknown>)[x.event] : null) : a));
    })
  );
  const said: Record<string, string> = {};
  for (const event of new Set(xs.map((x) => x.event))) {
    const its = xs.filter((x) => x.event === event && has.get(x));
    const [onSheet, all] = [its.filter((x) => x.sheet && x.each), its.map((x) => has.get(x)!)];
    const one = [...new Set(onSheet.length ? onSheet.map((x) => has.get(x)!) : all)];
    if (one.length === 1) said[event] = one[0];
  }
  await Promise.all(
    groups.map((g) => g.filter((x) => said[x.event] && !has.get(x))).filter((g) => g.length).map((g) => write(user, g, said, now).catch((e) => console.error(`[picks] ${g[0].leagueId} didn't take what was picked:`, (e as Error).message)))
  );
}
/** The same, for a game just started or joined; nothing for a show's. */
export async function bringPicks(user: SessionUser, leagueId: string, now = new Date()): Promise<void> {
  const { rows } = await pool.query("SELECT l.couch_id, split_part(s.sports_league, ':', 2) AS league FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' AND s.kind = 'sport' WHERE l.id = $1 AND l.couch_id IS NOT NULL", [leagueId]);
  const g = rows[0] as { couch_id: string; league: string } | undefined;
  if (g) await turnAt(g.couch_id, user.id, () => bringAlong(user, g.couch_id, g.league, now)).catch((e) => console.error("[picks] not brought along:", (e as Error).message));
}
/** By game, turn and question: one write each. */
const byAnswer = (xs: Asking[]) => [...xs.reduce((m, x) => ((k) => m.set(k, [...(m.get(k) ?? []), x]))(`${x.leagueId}|${x.episode}|${x.question}`), new Map<string, Asking[]>()).values()];

// A turn holds a connection of the pool's ten for as long as it takes, and what it does needs more of them: so many turns at once, the rest waiting
// here with none (ten people picking in the same second would each have held one, and waited for each other for good).
const AT_ONCE = 2;
let going = 0;
const waiting: (() => void)[] = [];
/** Somebody's turn at their picks on a couch, one at a time: two quick picks of theirs are both kept. */
async function turnAt<T>(couchId: string, userId: string, go: () => Promise<T>): Promise<T> {
  if (going >= AT_ONCE) await new Promise<void>((ready) => waiting.push(ready));
  else going++;
  try {
    return await oneAtATime(`picks:${couchId}:${userId}`, go);
  } finally {
    const next = waiting.shift();
    if (next) next();
    else going--;
  }
}
/** One at a time for these words, whoever's asking: two first taps make one sheet. */
async function oneAtATime<T>(words: string, go: () => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [words]);
    return await go();
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext($1))", [words]).catch(() => undefined);
    client.release();
  }
}

export async function pickWinners(user: SessionUser, couchId: string, body: { league?: unknown; picks?: unknown; open?: unknown }, o: Opts = {}): Promise<WeekPicked> {
  const league = typeof body.league === "string" ? body.league.toLowerCase() : "";
  const picks = (body.picks && typeof body.picks === "object" && !Array.isArray(body.picks) ? body.picks : {}) as Record<string, string | null>;
  const open = typeof body.open === "string" ? body.open : null;
  let events = open ? [open] : Object.keys(picks);
  if (!LEAGUE.test(league)) throw new HttpError(400, "Say which league");
  if (open && !ID.test(open)) throw new HttpError(400, "open: a game's id");
  if (!events.length || events.length > MOST || !events.every((e) => ID.test(e) && (open || picks[e] === null || (typeof picks[e] === "string" && ID.test(picks[e]!))))) throw new HttpError(400, `picks: a side for each game, up to ${MOST}`);
  await requireCouch(user, couchId);
  const now = o.now ?? new Date();
  return turnAt(couchId, user.id, async () => {
    // Each by itself: one that's closed never takes the others down with it.
    const refused = open ? [] : await shutTo(league, picks, now);
    events = events.filter((e) => !refused.some((r) => r.event === e));
    let xs = await asking(couchId, league, user.id, events);
    // Where the couch has no sheet for a game's week yet, one is made; and you're in it from your first pick.
    const need = events.filter((e) => picks[e] !== null && !sheetFor(xs, e, false)?.player);
    if (need.length)
      await oneAtATime(`sheet:${couchId}:${league}`, async () => {
        xs = await asking(couchId, league, user.id, events);
        const weeks = await weeksOf(user, league, need, o);
        for (const e of need) {
          const w = weeks.at.get(e);
          if (!w) {
            refused.push({ event: e, why: "That game can’t be picked yet" });
            continue;
          }
          const there = sheetFor(xs, e, w.many === 1);
          if (there?.player) continue;
          const quiet = await notTheirs(user.id, league, there?.seasonId ?? weeks.seasonId);
          // (Joined by picking, as a game of public picks is: news on the tab, never a push to whoever picked before.)
          // One tapped isn't the week taken up; the sheet asked for is (types.ts Player `came`).
          if (there) await joinGame(user, couchId, there.leagueId, {}, { quiet: true, tapped: !open });
          else await startSport(user, couchId, { seasonId: weeks.seasonId, game: "pickem", only: true, tell: false, ...(w.begun ? {} : { from: w.episode }) }, { ...o, tapped: !open });
          await quiet();
          xs = await asking(couchId, league, user.id, events);
        }
      });
    // New on a sheet: what they'd picked a game at a time comes with them.
    if (need.length) await bringAlong(user, couchId, league, now);
    const mine = xs.filter((x) => x.player);
    const sheets = events.map((e) => sheetFor(mine, e, true)).filter((x): x is Asking => !!x);
    const inSheet = new Set(sheets.map((x) => `${x.leagueId}|${x.question}|${x.event}`));
    if (open) return { sheet: sheets[0] ? { leagueId: sheets[0].leagueId, seasonId: sheets[0].seasonId } : null, refused };
    // The sheet first, and what it won't take is said; the rest follow it, and one that won't have it is only left as it was.
    for (const group of byAnswer(sheets))
      await write(user, group, picks, now).catch((e) => {
        if (!(e instanceof HttpError)) throw e;
        for (const { event } of group) refused.push({ event, why: e.message });
      });
    const no = new Set(refused.map((r) => r.event));
    await Promise.all(byAnswer(mine.filter((x) => !inSheet.has(`${x.leagueId}|${x.question}|${x.event}`) && !no.has(x.event))).map((g) => write(user, g, picks, now).catch((e) => console.error(`[picks] ${g[0].leagueId} didn't take it:`, (e as Error).message))));
    if (events.every((e) => picks[e] === null)) for (const [x] of byAnswer(sheets)) await offAgain(user, couchId, x);
    return { sheet: sheets[0] ? { leagueId: sheets[0].leagueId, seasonId: sheets[0].seasonId } : null, refused };
  });
}

/** A pick just made on a game's own page, given to every other game of yours on that couch that asks the same thing. `answers`: what was sent. */
export async function alsoElsewhere(user: SessionUser, leagueId: string, answers: Record<string, unknown>, now = new Date()): Promise<void> {
  const { rows } = await pool.query(
    `SELECT l.couch_id, split_part(s.sports_league, ':', 2) AS league, COALESCE(l.settings->'game'->'ask', l.settings->'questions', '[]'::jsonb) AS asks
       FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' AND s.kind = 'sport' WHERE l.id = $1 AND l.couch_id IS NOT NULL`,
    [leagueId]
  );
  const g = rows[0] as { couch_id: string; league: string; asks: { id: string; answer?: string; each?: string; confidence?: unknown; wager?: unknown; settle?: { by?: string; take?: string; of?: unknown } }[] } | undefined;
  if (!g) return;
  const who = g.asks.filter((q) => q.id in answers && q.answer === "side" && q.settle?.by === "final" && q.settle.take === "winner" && !q.settle.of && !q.wager && !q.confidence);
  if (!who.length) return;
  const { rows: at } = await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, user.id]);
  if (!at.length) return;
  await turnAt(g.couch_id, user.id, async () => {
    const picks: Record<string, string | null> = {};
    for (const q of who) {
      const v = answers[q.id];
      if (q.each === "game") {
        // (A game left out of the whole week's answer was taken back, or never picked: what the others say of it stands.)
        for (const [e, s] of Object.entries(v && typeof v === "object" ? v : {})) if (typeof s === "string") picks[e] = s;
      } else {
        const { rows: ev } = await pool.query("SELECT DISTINCT e.event_id FROM game_answers a JOIN leagues l ON l.id = a.league_id JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' JOIN season_events e ON e.season_id = ss.id AND e.episode = a.episode WHERE a.league_id = $1 AND a.player_id = $2 AND a.question = $3 AND a.answer = $4::jsonb", [leagueId, at[0].player_id, q.id, JSON.stringify(v ?? null)]);
        if (typeof v === "string" && ev.length === 1) picks[ev[0].event_id as string] = v;
      }
    }
    const events = Object.keys(picks);
    if (!events.length) return;
    const others = (await asking(g.couch_id, g.league, user.id, events)).filter((x) => x.player && x.leagueId !== leagueId);
    await Promise.all(byAnswer(others).map((x) => write(user, x, picks, now).catch((e) => console.error(`[picks] ${x[0].leagueId} didn't take it:`, (e as Error).message))));
  });
}
