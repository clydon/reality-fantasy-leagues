import { TeamSport, gameAt, sportOf, storedGame, type EspnSummary, type StoredGame } from "@/lib/sports";
import { OVER_BY_MS, momentFor, toldAt, type At } from "@/lib/sports/moment-read";
import { allowed, keptAnswer, liveAnswer } from "./live-proxy";
import { requestSports } from "./request-sports";
import { noteReach } from "./reaches";
import { sportsTape } from "./index";

// Live points during games (docs/PLAN-sports-ready.md step 1.1, part 3): each game of a season being played now, its lines so far,
// from the server's live poller (live-proxy.ts: the one thing that asks ESPN for a live game, at most once a game every 10 s an
// instance, whoever asks). score.ts counts them with the week they're in as early results, as part 2 counts a game final so far,
// so a matchup moves play by play; it never stores them (a game's final is still kept once, by the hourly job: finals.ts).
//
// The lines are the plays added up (TeamSport.timeline: live, just the plays; once ESPN says final, its box score's correction),
// the same as a phone's poller shows (live.ts), so what the live feed can't give (a defense's points allowed until the final, a
// stat only the box score has) waits for the final's read, as the user said ("minus the moments that the live api cant get").
//
// Only for a viewer the season shows everything to (season-games.ts asks it only for them): never a seat at its own pace or a late
// joiner, never anyone hiding sports scores or behind. Their copies are cut at their mark besides (SpoilerLogic, GhostLogic.viewFor).
// A read never waits for ESPN with a fresh answer in hand (KEPT_FINE_MS: the next one is asked behind it, for the next read), and never
// long: LIVE_WAIT_MS, then the last answer kept, else that game without live lines.
// Team sports only: a field's or a card's live calls (live-event.ts) are a later step.

/** How long a read waits for a new answer before it takes the last one kept. */
export const LIVE_WAIT_MS = 2_500;
/** An answer this new is served as it is, the next one asked for behind it (docs/PLAN-speed.md step 5): a screen on a game asks every ten
 *  seconds or so, so each look shows the play before the last, never a wait of up to two and a half seconds for the newest. */
export const KEPT_FINE_MS = 20_000;
/** A game started longer ago than this isn't asked live (a suspended game, a final the hourly job hasn't kept for hours). */
export const LIVE_FOR_MS = OVER_BY_MS;
/** At most this many games asked for one read (an NFL Sunday's early slate is 9, an MLB day's 15). */
export const MAX_LIVE = 30;

/** A season's game as score.ts reads it (season_events joined to sports_events). */
export interface LiveRow {
  provider: string;
  league: string;
  event_id: string | number;
  starts_at: Date | null;
  state: string | null;
  final: boolean | null;
  /** When the server saw it final (a read at a moment: toldAt). */
  final_at?: Date | null;
  lines: unknown;
}

/** How a row's game is told at a viewer's moment (moment-read.ts toldAt). */
export const rowAt = (r: Pick<LiveRow, "starts_at" | "final_at">, at: number) => toldAt({ startsAt: r.starts_at?.getTime() ?? null, finalAt: r.final_at?.getTime() ?? null }, at);

/** The games being played, each one's lines so far by `provider|league|event`, and a version that moves when any answer does. */
export interface LiveLines {
  games: Map<string, StoredGame>;
  version: string;
}

/** Where live games are asked, for a check in-process: ESPN (undefined), its stand-in (its origin), or nowhere (null). */
let standIn: string | null | undefined = undefined;

/** For checks in-process: ask a stand-in ESPN (fake-espn.js's url), or nobody (null); undefined is ESPN again. */
export function setLiveBase(b: string | null | undefined) {
  standIn = b;
}

export const keyOf = (r: Pick<LiveRow, "provider" | "league" | "event_id">) => `${r.provider}|${r.league}|${r.event_id}`;

/** Whether a row's game is being played as the server knows it (begun, not yet kept, not called off) within LIVE_FOR_MS. */
export function beingPlayed(r: LiveRow, now: number): boolean {
  if (r.final && r.lines) return false;
  if (r.state === "post" && !r.final) return false;
  const at = r.starts_at ? r.starts_at.getTime() : null;
  if (at === null) return r.state === "in";
  return at <= now && now - at < LIVE_FOR_MS;
}

/** A parsed answer by address and when it was taken: a read every few seconds reads one answer once. */
const parsed = new Map<string, { at: number; game: StoredGame | null }>();
const PARSED_MAX = 100;

/**
 * Each of these rows' games being played now, its lines so far, in the provider's ids (score.ts puts them in the league's people);
 * null when none is. A league whose slug starts "zt-" is a check's: asked only of a stand-in, never ESPN. `now` is for checks.
 * `at` (lane 6 part 43, ms): each as it stood then (final.ts gameAt: its plays up to a viewer's moment behind live), one that can't be
 * cut left out; begun with nothing in yet, still a game being played (level, every count none). At a moment a game over since is read
 * too (lane 6 part 58: rowAt "cut"), its settled answer asked once; one that starts after it isn't. Lane 6 part 64: a moment for each
 * game (moment-read.ts Moments), the ones with none as they stand now.
 */
export async function liveLines(rows: LiveRow[], o: { now?: number; at?: At } = {}): Promise<LiveLines | null> {
  const now = o.now ?? Date.now();
  // A check's request through `next dev` (apiRoute: its stand-in, or none), else what a check in-process set, else a local test
  // server's tape (sportsTape), else ESPN.
  const asked = requestSports.getStore();
  const base = asked !== undefined ? asked : standIn !== undefined ? standIn : (sportsTape() ?? undefined);
  if (base === null) return null;
  const seen = new Set<string>();
  const want: { key: string; event: string; sport: TeamSport; host: "site"; url: string; at: number | undefined }[] = [];
  for (const r of rows) {
    const key = keyOf(r);
    const at = momentFor(o.at, r.event_id);
    const ask = at === undefined ? beingPlayed(r, now) : rowAt(r, at) === "cut" && (r.final || beingPlayed(r, now));
    if (seen.has(key) || r.provider !== "espn" || !ask) continue;
    seen.add(key);
    const sport = sportOf(r.league);
    if (!(sport instanceof TeamSport)) continue;
    if (base === undefined && /(^|\/)zt-/.test(r.league)) continue;
    const path = `/apis/site/v2/sports/${r.league.split("/").map(encodeURIComponent).join("/")}/summary`;
    try {
      want.push({ key, event: String(r.event_id), sport, host: "site", url: allowed("site", path, new URLSearchParams({ event: String(r.event_id) })).url, at });
    } catch {
      /* not an address the live route passes: not asked */
    }
    if (want.length >= MAX_LIVE) break;
  }
  if (!want.length) return null;
  const answers = await Promise.all(
    want.map(async (w) => {
      const had = keptAnswer(w.host, w.url, base ?? undefined);
      // A game over never moves: its settled answer is the one to cut.
      if (w.at !== undefined && had?.settled) return { w, a: had };
      const asking = liveAnswer(w.host, w.url, true, base ? { base } : {});
      // Never an unhandled rejection when the read has stopped waiting: a failure falls back to what's kept, below.
      asking.catch(() => {});
      if (had && Date.now() - had.at <= KEPT_FINE_MS) return { w, a: had };
      const a = await Promise.race([asking.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), LIVE_WAIT_MS))]);
      return { w, a: a ?? keptAnswer(w.host, w.url, base ?? undefined) };
    })
  );
  const games = new Map<string, StoredGame>();
  const version: string[] = [];
  for (const { w, a } of answers) {
    if (!a) continue;
    const id = (base ?? "") + w.url;
    let hit = parsed.get(id);
    if (!hit || hit.at !== a.at) {
      let game: StoredGame | null = null;
      try {
        game = storedGame(w.sport, JSON.parse(a.body) as EspnSummary, { plays: true });
      } catch (e) {
        console.error("[sports] live lines:", w.key, e);
      }
      hit = { at: a.at, game };
      noteReach(w.event, a.at, game?.plays);
      parsed.delete(id);
      parsed.set(id, hit);
      if (parsed.size > PARSED_MAX) parsed.delete(parsed.keys().next().value!);
    }
    if (!hit.game || !Object.keys(hit.game.lines).length) continue;
    const game = w.at === undefined ? hit.game : gameAt(hit.game, w.at);
    if (!game) continue;
    games.set(w.key, game);
    version.push(`${w.key}@${a.at}${w.at === undefined ? "" : `<${w.at}`}`);
  }
  return games.size ? { games, version: version.sort().join(",") } : null;
}

/** For tests: forget the answers read. */
export function forgetLiveLines() {
  parsed.clear();
}
