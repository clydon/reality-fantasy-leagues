import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import type { SessionUser } from "../auth-helpers";
import { pool } from "../db";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { sendPush, type PushMessage } from "../push-core";
import { leftOutOfBroadcasts } from "../push-targets";
import { keepsAnswers } from "../answer-points";
import { gameQuestions, summaryOf } from "../answers";
import { callDuePush, pickLeftPush, picksOpenPush, picksWaitPush } from "@/lib/sports/game-push";
import { shortOf } from "@/lib/sports/teams";
import { sportsProviders } from "./index";
import type { SportsProvider } from "./types";

// The pushes before a sports game of picks locks (lane 6, BACKLOG 590 (a)'s rest; the table in docs/design-round/l6-glance-spec.md;
// the words: src/lib/sports/game-push.ts). db/reminders.js reminds a show's lineups, pool picks and predictions by an episode's air
// time and a sport's draft before kickoff, never a sports week's picks: these are those, from the hourly sports job (matchup.ts
// refreshSportsEvents, beside the finals' push):
//   picks open    a week's picks with none of yours made, once, when its first lock is within OPEN_MS (in the day, ET, unless near)
//   a pick left   picks of yours still to make on a week, once a lock, in the LEFT_MS before the next game you haven't picked starts
//   a Call it     its pick still yours to make, in the LEFT_MS before its game starts, once
// A season of picks (a season long Pick'em, head to head) is reminded of the week that's open, as a week's own game is: it never was, so
// somebody who forgets was never told of one (scripts/dev-test/due-check-sports.js, 2026-12-23). A pick left is told once a day a game, at
// that day's first lock (an NBA week left alone told a phone every few hours); and one person's, over every game they play, are one push at
// a time, the rest kept for the bell (docs/PLAN-games-due.md: one reminder).
// Each is a reminder (the person's Reminders switch, push-core.js) and keyed `spick:<league>:<kind>:<lock ms>`, so it's told once and
// the bell drops it once that lock has passed (notify-prefs.ts reminderHolds). Picks say nothing of a score: no held line.

const HOUR = 3_600_000;
const OPEN_MS = 48 * HOUR;
const LEFT_MS = 2 * HOUR;
/** The open push waits for the day (9 AM to 9 PM in the East) unless the first lock is this near. */
const OPEN_NEAR_MS = 12 * HOUR;

type Queryable = { query: typeof pool.query };

/** "Cowboys at Giants": the linked game's name ("Dallas Cowboys at New York Giants"), each side by the league's short name for it. */
function gameName(name: string | null, teams: unknown, short: Map<string, string>): string {
  const sides = String(name ?? "").split(" at ");
  if (sides.length !== 2) return name ?? "your game";
  const listed = Array.isArray(teams) ? (teams as { id?: string; name?: string }[]) : [];
  const one = (full: string) => {
    const id = listed.find((t) => t.name === full)?.id;
    return (id && short.get(id)) || full.split(" ").pop() || full;
  };
  return `${one(sides[0])} at ${one(sides[1])}`;
}

const eastHour = (at: number) => Number(new Date(at).toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false })) % 24;

const eastDay = (at: number) => new Date(at).toLocaleDateString("en-US", { timeZone: "America/New_York" });

/** Tell what's due before the locks (`only`: these leagues, a check's; `now`: a check's clock). Returns how many were told. */
export async function pushSportsPicks(opts: { now?: Date; only?: string[]; providers?: SportsProvider[]; db?: Queryable; send?: typeof sendPush } = {}): Promise<{ games: number; told: number }> {
  const db = opts.db ?? pool;
  const now = opts.now ?? new Date();
  const at = now.getTime();
  const send = opts.send ?? sendPush;
  // Sports games of picks whose span has a game starting within OPEN_MS.
  const { rows } = await db.query(
    `SELECT l.id AS league_id, l.name, l.state, ss.id AS season_id, s.episode_term, regexp_replace(s.sports_league, '^[a-z]+:', '') AS league
       FROM leagues l ${LEAGUE_SEASON_JOIN}
      WHERE s.kind = 'sport' AND l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL
        AND ($2::uuid[] IS NULL OR l.id = ANY($2::uuid[]))
        AND EXISTS (SELECT 1 FROM season_events e WHERE e.season_id = ss.id AND e.starts_at > to_timestamp($1 / 1000.0)
                     AND e.starts_at <= to_timestamp($1 / 1000.0) + make_interval(secs => $3))`,
    [at, opts.only ?? null, OPEN_MS / 1000]
  );
  let games = 0;
  let told = 0;
  type Due = { key: string; words: (tz: string) => { title: string; body: string }; left: number; lock: number };
  const said: { r: (typeof rows)[number]; due: Map<string, Due> }[] = [];
  // Each league's teams by their short names, read once (game-pushes.ts's way).
  const shorts = new Map<string, Promise<Map<string, string>>>();
  const shortsOf = (league: string) => {
    if (!shorts.has(league))
      shorts.set(league, (async () => new Map(((await ((opts.providers ?? sportsProviders())[0]?.teams(league).catch(() => null)))?.teams ?? []).map((t) => [t.id, shortOf(t)] as [string, string])))());
    return shorts.get(league)!;
  };
  for (const r of rows) {
    try {
      const state = r.state as LeagueState;
      if (!keepsAnswers(state) || !StateLogic.piecesOf(state).hasQuestions) continue;
      const from = StateLogic.startEpisode(state) ?? 1;
      const to = StateLogic.endEpisode(state);
      // The one week (or one game) it's on, or a season's next to start.
      const one = to != null && to === from;
      const { rows: on } = one
        ? { rows: [{ episode: from }] }
        : await db.query(`SELECT episode FROM season_events WHERE season_id = $1 AND starts_at > to_timestamp($2 / 1000.0) AND episode >= $3 AND ($4::int IS NULL OR episode <= $4) ORDER BY starts_at LIMIT 1`, [r.season_id, at, from, to]);
      if (!on.length) continue;
      const ep = Number(on[0].episode);
      const { rows: evs } = await db.query(`SELECT event_id, name, teams, starts_at FROM season_events WHERE season_id = $1 AND episode = $2 ORDER BY starts_at`, [r.season_id, ep]);
      if (!evs.length) continue;
      const short = await shortsOf(r.league);
      const nameOf = new Map(evs.map((e) => [e.event_id as string, gameName(e.name, e.teams, short)]));
      const call = evs.length === 1;
      const { rows: members } = await db.query(
        `SELECT m.user_id, m.player_id, u.name FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND m.player_id IS NOT NULL`,
        [r.league_id]
      );
      const seats = members.filter((m) => !leftOutOfBroadcasts(state, m.player_id));
      if (!seats.length) continue;
      // Each seat's questions as their own sheet reads them: what's open, what's theirs, when each game locks.
      const reads = await Promise.all(
        seats.map(async (m) => ({ m, q: await gameQuestions({ id: m.user_id, name: m.name } as SessionUser, r.season_id, r.league_id, undefined, now).catch((e) => (console.error(`[sports-picks] ${r.league_id}:`, e), null)) }))
      );
      const firstName = (playerId: string) => String((StateLogic.getPlayer(state, playerId) as { name?: string } | null)?.name ?? "Someone").split(/\s+/)[0];
      // The week as the game names it ("Pick'em · Week 12"), never the sport's episode word ("Game 12": game-pushes.ts, part 11).
      const week = `${(one ? /\b(?:Week|Wk)\s*\d+/i.exec(String(r.name ?? ""))?.[0].replace(/^Wk\s*/i, "Week ") : null) ?? `${(r.episode_term as string) && r.episode_term !== "Game" ? r.episode_term : "Week"} ${ep}`} picks`;
      // The days this game's picks left were already told on.
      const { rows: before } = await db.query(`SELECT user_id, key FROM notifications WHERE key LIKE $1`, [`spick:${r.league_id}:left:%`]);
      const toldOn = new Set(before.map((n) => `${n.user_id} ${eastDay(Number(String(n.key).split(":").pop()))}`));
      // What each seat is due, as a push made for its reader's zone.
      const due = new Map<string, Due>();
      for (const { m, q } of reads) {
        // (A season's sheet still on an earlier week than the one that starts next asks nothing yet.)
        if (!q || q.out !== null || q.done || (!one && q.episode !== ep)) continue;
        if (call) {
          const ask = q.questions.find((x) => x.status === "open" && !x.each && x.closesAt);
          if (!ask) continue;
          const lock = Date.parse(ask.closesAt!);
          const mine = (x: typeof ask | undefined) => x?.mine != null && x.mine !== "";
          if (mine(ask) || lock <= at || lock - at > LEFT_MS) continue;
          const picked = reads.filter((o) => o.m.user_id !== m.user_id && mine(o.q?.questions.find((x) => x.id === ask.id))).map((o) => firstName(o.m.player_id));
          due.set(m.user_id, { key: `spick:${r.league_id}:call:${lock}`, left: 1, lock, words: (tz) => callDuePush({ ask: ask.ask, game: nameOf.get(evs[0].event_id) ?? "your game", picked, lock: new Date(lock), now, tz }) });
          continue;
        }
        const each = q.questions.find((x) => x.each === "game" && x.status === "open" && x.games?.length);
        // One winner tapped on its own game's page is on the week's sheet (week-picks.ts), and isn't a week begun on: Home leaves it be, and so does this.
        if (!each || summaryOf(q, false)?.one) continue;
        const mine = (each.mine && typeof each.mine === "object" ? each.mine : {}) as Record<string, unknown>;
        const open = (each.games ?? []).filter((g) => !g.started && !g.called && !g.waits && g.startsAt && Date.parse(g.startsAt) > at);
        const left = open.filter((g) => mine[g.id] == null);
        if (!left.length) continue;
        const first = Math.min(...open.map((g) => Date.parse(g.startsAt!)));
        const none = Object.keys(mine).length === 0;
        const next = Math.min(...left.map((g) => Date.parse(g.startsAt!)));
        if (next - at <= LEFT_MS) {
          if (toldOn.has(`${m.user_id} ${eastDay(next)}`)) continue;
          const soonest = left.filter((g) => Date.parse(g.startsAt!) === next).map((g) => nameOf.get(g.id) ?? g.name ?? "a game");
          due.set(m.user_id, { key: `spick:${r.league_id}:left:${next}`, left: left.length, lock: next, words: (tz) => pickLeftPush({ week, left: left.length, lock: new Date(next), soonest, now, tz }) });
        } else if (none && first - at <= OPEN_MS && (first - at <= OPEN_NEAR_MS || (eastHour(at) >= 9 && eastHour(at) < 21))) {
          // Once a week (release 1's review): keyed on the first game still to start, it said "picks open" again after each kickoff.
          due.set(m.user_id, { key: `spick:${r.league_id}:open:${ep}`, left: open.length, lock: first, words: (tz) => picksOpenPush({ week, games: open.length, firstLock: new Date(first), now, tz }) });
        }
      }
      if (!due.size) continue;
      games++;
      // Told already (the sender keeps one of a key): not counted into anybody's one push again.
      const { rows: kept } = await db.query(`SELECT user_id, key FROM notifications WHERE user_id = ANY($1::text[]) AND key = ANY($2::text[])`, [[...due.keys()], [...due.values()].map((d) => d.key)]);
      for (const n of kept) if (due.get(n.user_id)?.key === n.key) due.delete(n.user_id);
      if (due.size) said.push({ r, due });
    } catch (e) {
      console.error(`[sports-picks] league ${r.league_id}:`, (e as Error).message);
    }
  }
  for (const { r, due } of said) {
    const message = (reader: { userId: string; tz?: string | null }): PushMessage | null => {
      const d = due.get(reader.userId);
      if (!d) return null;
      const tz = reader.tz || "America/New_York";
      const next = `/show/${r.season_id}/game/${r.league_id}`;
      const own: PushMessage = { ...d.words(tz), next, tag: `spick-${r.league_id}`, key: d.key, seasonId: r.season_id };
      // Theirs in every game of this run, the soonest to lock first: that one's push says them all, the rest are the bell's.
      const all = said.flatMap((x) => (x.due.has(reader.userId) ? [{ name: String(x.r.name ?? "your game"), d: x.due.get(reader.userId)! }] : [])).sort((a, b) => a.d.lock - b.d.lock);
      if (all.length < 2) return own;
      if (all[0].d !== d) return { ...own, bellOnly: true };
      return { ...own, push: { ...picksWaitPush({ left: all.reduce((n, x) => n + x.d.left, 0), games: all.map((x) => x.name), lock: new Date(d.lock), now, tz }), next } };
    };
    try {
      const out = await send(pool, [...due.keys()], "reminder", message, { seasonId: r.season_id });
      told += out.kept;
    } catch (e) {
      console.error(`[sports-picks] league ${r.league_id}:`, (e as Error).message);
    }
  }
  return { games, told };
}
