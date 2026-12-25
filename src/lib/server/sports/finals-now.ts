import { easternDay } from "@/lib/game/tv-listings";
import { AHEAD } from "../ahead";
import { inBackground, stirred, untilQuiet, type Background } from "../looks";
import { pool } from "../pool";
import type { SportsEvent, SportsProvider } from "./types";

// A final kept and told as it's seen (BACKLOG 963). The hourly job did both, so a game over at 11:17 was graded and told at five past twelve, or an hour
// after that. Now the first of ESPN's answers to pass through here that says a game is over (somebody watching it: live-proxy.ts; the day's scores, asked for by
// anybody's screen: cache.ts) starts it for that one game. The job stays the net under it, and finds nothing left to do but what's left to it below.
//
// - Seen over again AGAIN_MS later, its counts all in, before anything's kept: a final is kept for good and a push can't be unsent, and ESPN has called a game
//   over and taken it back. That look is this's own, whoever else is looking. One that isn't over by it is looked at a few times more (its box score can be
//   behind), then left; the next answer to say it's over starts again.
// - Kept and told once, however many see it: a game at a time here; and only whoever kept its counts tells it, which one statement decides (finals.ts:
//   `lines IS NULL`), so never this and the hourly job, nor two servers. A notice is once a person by its key besides.
// - Told to those who see the score. Somebody holding scores is left to the hourly job: "is over", two minutes after the end, says when it ended, which the
//   hour never did. Somebody behind on their own clock has theirs kept in their bell till their own end, as ever (game-pushes.ts, safe.wait).
// - It gives way to anybody's request (looks.ts), as the making of cards does: a game's end is when everybody's looking.
// - By the database's clock, not this machine's: a final's stamped by it, and one stamped a second from now isn't told till the next run.
//
// FINALS_NOW=off in the server's settings (/etc/gys/app.env) turns it off, and the hourly job does it all again.

const AGAIN_MS = 2 * 60_000;
/** How many looks before it's left to the job. */
const LOOKS = 4;
/** One that's done with isn't begun again: every answer about a game that's over says so. One that wasn't over after all may be, soon. */
const DONE_MS = 12 * 3_600_000;
const LATER_MS = 5 * 60_000;

export const finalsNowOn = () => !AHEAD && process.env.NODE_ENV === "production" && (process.env.FINALS_NOW ?? "").trim().toLowerCase() !== "off";

/** What it's made of, for a check to stand in for. */
export interface Hands {
  /** What here is on this game, with no final kept yet: when it began, its seasons, and their games; null when nothing is. */
  wanted(league: string, event: string): Promise<{ startsAt: Date | null; seasons: string[]; leagues: string[] } | null>;
  /** A fresh look: the game as its day's scores have it, once it's over and its counts are in; else null. */
  look(league: string, event: string, startsAt: Date | null): Promise<SportsEvent | null>;
  /** Its final and its counts kept: whether it was this that kept them. */
  keep(league: string, e: SportsEvent, seasons: string[]): Promise<boolean>;
  tell(leagues: string[], seasons: string[]): Promise<void>;
  wait(ms: number): Promise<void>;
  /** `fn` once those before it are done: a Sunday's nine games end within minutes of each other. */
  turn<T>(fn: () => Promise<T>): Promise<T>;
  /** Until nobody's waiting for an answer. */
  quiet(): Promise<void>;
}
export type Settled = "kept" | "left" | "nothing here" | "somebody else's";

/** One game, from being seen over to being told. */
export async function settleFinal(league: string, event: string, h: Hands): Promise<Settled> {
  const w = await h.wanted(league, event);
  if (!w) return "nothing here";
  for (let n = 0; n < LOOKS; n++) {
    await h.wait(AGAIN_MS);
    const said = await h.turn(async (): Promise<Settled | null> => {
      await h.quiet();
      const e = await h.look(league, event, w.startsAt);
      if (!e) return null;
      await h.quiet();
      if (!(await h.keep(league, e, w.seasons))) return "somebody else's";
      await h.quiet();
      await h.tell(w.leagues, w.seasons);
      return "kept";
    });
    if (said) return said;
  }
  return "left";
}

let line: Promise<unknown> = Promise.resolve();
const inTurn = <T>(fn: () => Promise<T>): Promise<T> => {
  const mine = line.then(fn, fn);
  line = mine.catch(() => {});
  return mine;
};

/** The real thing. */
export function handsOf(providers: SportsProvider[]): Hands {
  const p = providers[0];
  const b: Background = { promoted: false, pausedMs: 0 };
  const now = async () => new Date((await pool.query("SELECT now() AS now")).rows[0].now as string);
  return {
    async wanted(league, event) {
      const { rows } = await pool.query(
        `SELECT min(e.starts_at) AS starts_at, array_agg(DISTINCT e.season_id::text) AS seasons,
                COALESCE(array_agg(DISTINCT l.id::text) FILTER (WHERE l.id IS NOT NULL), '{}') AS leagues
           FROM season_events e
           JOIN show_seasons ss ON ss.id = e.season_id JOIN shows s ON s.id = ss.show_id
           LEFT JOIN leagues l ON l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text AND l.deleted_at IS NULL
           LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
          WHERE e.provider = $1 AND e.league = $2 AND e.event_id = $3 AND (f.event_id IS NULL OR f.lines IS NULL)
         HAVING count(*) > 0`,
        [p.id, league, event]
      );
      return rows[0] ? { startsAt: rows[0].starts_at as Date | null, seasons: rows[0].seasons as string[], leagues: rows[0].leagues as string[] } : null;
    },
    async look(league, event, startsAt) {
      if (!startsAt) return null;
      const g = await p.game(league, event, { fresh: true });
      if (!g?.final) return null;
      const e = (await p.eventsOn(league, easternDay(startsAt))).find((x) => x.id === event);
      return e?.final ? e : null;
    },
    async keep(league, e, seasons) {
      const [{ storeEvents, seasonStatuses }, { saveFinals }] = await Promise.all([import("./matchup"), import("./finals")]);
      await storeEvents(p.id, league, [e]);
      const at = await now();
      const { saved } = await saveFinals({ providers, only: [{ provider: p.id, league, event: e.id }], now: at });
      if (saved) await seasonStatuses(at, seasons);
      return saved > 0;
    },
    async tell(leagues, seasons) {
      if (leagues.length) {
        const [{ pushSportsFinals }, { sendPush }] = await Promise.all([import("./game-pushes"), import("../push-core")]);
        // Nobody a result would wait for, but somebody behind on their own clock: theirs is kept in their bell till their own end, and never pushed.
        const sees: typeof sendPush = (db, ids, type, words, o) =>
          sendPush(
            db,
            ids,
            type,
            async (reader) => {
              const m = await (typeof words === "function" ? words(reader) : words);
              return m?.pushSafe && !m.bellOnly ? null : m;
            },
            o
          );
        await pushSportsFinals({ now: await now(), only: leagues, providers, send: sees, rest: () => untilQuiet(b) });
      }
      const { openNextWeeks } = await import("../sport-pace-clock");
      await openNextWeeks(seasons);
      // What screens keep of these games is made again once it's quiet (cards-quiet.ts).
      stirred();
    },
    wait: (ms) => new Promise((r) => void setTimeout(r, ms).unref?.()),
    turn: inTurn,
    quiet: () => untilQuiet(b),
  };
}

/** Those begun, and when each may be begun again. */
const until = new Map<string, number>();

/** An answer of ESPN's says this game's over. `hands` and `now` are for checks. */
export function seenOver(league: string, event: string, o: { hands?: Hands; now?: number } = {}): Promise<Settled> | null {
  if (!o.hands && !finalsNowOn()) return null;
  const now = o.now ?? Date.now();
  const key = `${league}|${event}`;
  if ((until.get(key) ?? 0) > now) return null;
  until.set(key, Infinity);
  if (until.size > 500) for (const [k, t] of until) if (t <= now) until.delete(k);
  const run = async (): Promise<Settled> => {
    const hands = o.hands ?? handsOf((await import("./index")).sportsProviders());
    return inBackground({ promoted: false, pausedMs: 0 }, () => settleFinal(league, event, hands));
  };
  return run().then(
    (said) => {
      until.set(key, (o.now ?? Date.now()) + (said === "left" ? LATER_MS : DONE_MS));
      if (said !== "nothing here") console.log(`[finals] ${league} ${event}: ${said}`);
      return said;
    },
    (e) => {
      // The job will.
      until.set(key, (o.now ?? Date.now()) + LATER_MS);
      console.error(`[finals] ${league} ${event}:`, (e as Error).message);
      return "left" as Settled;
    }
  );
}
