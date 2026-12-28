"use client";

// Your results in a sports league (docs/design-round/sports-results-spec.md, -first-view.md, -shape.md; the user, 2026-12-06, on
// production's Week 13 Games tab: "even tho I see the games I don't know the results. Did I win, lose, my picks? Maybe there's
// something valuable in have my picks stats, essentially how often am I right in my guesses and the performance of my teams").
//   - a finished game's row says how it went: your answer first, its mark (right a teal tile, wrong a grey one: DESIGN.md's Red Is
//     For Leaving), its points, then with the couch who won;
//   - Your picks, one line at the top of the Games tab once three picks have settled: right of picked this season and this week, the
//     weeks as bars of how often you were right;
//   - the Your picks page (pushed over the tab, as a show's Finished games is): the rate, by week, by kind, your teams, against the
//     couch, then a row for every pick it counts, by week; each number opens the rows it counts.
// A result is held exactly where its game's score is (scores.tsx useGameScores: Hide sports scores, a final not seen, behind live, a
// recording): said once on its matchup with its Show, its rows keeping only what you picked, and the record leaves it out. One way of
// writing a record everywhere ("7 of 10 right"); a rate only over three picks or more.

import { someNamed } from "@/lib/game/people-named";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Check, ChevronRight, Clock, EyeOff, Minus, X } from "lucide-react";
import { useHome, useMatchupGames, useSportsResults, type MatchupGame, type ResultGame, type SportPick, type SportResult } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { PushedPage } from "../ui/page";
import { Avatar } from "../ui/bars";
import { People } from "../show/whats-on";
import { sportsGameName, totalSaid } from "@/lib/sports/play-name";
import { athleteWords, listedAndRecord, sportGlance, type SportGlance } from "@/lib/sports/game-glance";
import { startWord } from "@/lib/sports/make-game";
import { endsOf } from "@/lib/sports/call-settle";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { weekAt, type LeagueNow } from "@/lib/sports/league-now";
import { ShowButton, isOn, isOver, useAccountHides, useGameScores, useHideSports, useHideSportsKnown, useNow } from "./scores";
import { useLeagueGames, useLeagueWeek } from "./sheets";
import { eastDay as eastDayOf } from "@/lib/sports/hold";
import { SportsLabel, TeamMark } from "./parts";
import { useTableTeams } from "../screens/league-page";

// ---------- reading ----------

type Side = ResultGame["sides"][number];

/** A result as you see it: its games, whether any of them is held for you, whether it's over, and its kind ("Pick'em"). */
export interface Seen {
  r: SportResult;
  games: ResultGame[];
  held: boolean;
  /** Every game it's on is final. */
  done: boolean;
  kind: string;
  /** Its whole name ("Pick'em · Week 12"). */
  name?: string;
  /** One pick of a game over several (a week's Pick'em), shown under its matchup: named by its whole name, not its kind. */
  part?: true;
}

/** A row's name under its matchup: a game's kind ("Over/under"), or a week's game by its whole name ("Pick'em · Week 12"). */
export const rowName = (s: Seen) => (s.part ? (s.name ?? s.kind) : s.kind);

/** A pick you can see, with where it sits: its week, its kind, its game. */
interface Counted {
  p: SportPick;
  r: SportResult;
  kind: string;
  game: ResultGame | null;
  at: string | null;
  week: Week;
}

interface Week {
  key: string;
  label: string;
  short: string;
}

const eastDay = (at: string) => new Date(at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const fmtDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const settled = (p: SportPick) => p.outcome === "right" || p.outcome === "wrong";
/** The fewest picks a rate is said over (fewer: the count alone, never "0%" on one pick). */
const RATE_FROM = 3;

/** A game's week: the league's own (football's "Week 12"), else its Monday-to-Sunday ("Nov 16–22"). */
function weekOf(at: string | null, lnow: LeagueNow | null): Week {
  if (!at) return { key: "none", label: "Not dated", short: "–" };
  const day = eastDay(at);
  const w = lnow ? weekAt(lnow.weeks, day) : null;
  if (w) return { key: w.from, label: w.label, short: w.label.replace(/^Week /, "Wk ") };
  const t = Date.parse(`${day}T12:00:00Z`);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  const mon = new Date(t - dow * 86_400_000).toISOString().slice(0, 10);
  const sun = new Date(t + (6 - dow) * 86_400_000).toISOString().slice(0, 10);
  return { key: mon, label: `${fmtDay(mon)}–${fmtDay(sun).replace(/^[A-Za-z]+ /, "")}`, short: fmtDay(mon) };
}

/** Your results here, each held where its score is, and the picks you can see. */
export function useResults(league: string, lnow: LeagueNow | null, enabled = true) {
  const q = useSportsResults(league || null, enabled);
  const scores = useGameScores();
  const known = useHideSportsKnown();
  const now = useNow();
  const { yours } = useLeagueGames(league);
  return useMemo(() => {
    const byId = new Map((q.data?.games ?? []).map((g) => [g.id, g]));
    const kindOf = (r: SportResult) => {
      const ref = yours.find((y) => y.g.leagueId === r.leagueId)?.g;
      return sportsGameName({ name: ref?.name ?? r.name, on: ref?.on ?? null }).split(" · ")[0];
    };
    const nameOf = (r: SportResult) => {
      const ref = yours.find((y) => y.g.leagueId === r.leagueId)?.g;
      return sportsGameName({ name: ref?.name ?? r.name, on: ref?.on ?? null });
    };
    const heldOf = (id: string | null) => {
      if (!known) return true;
      const g = id ? byId.get(id) : undefined;
      if (!g) return false;
      const s = scores({ id: g.id, league, at: g.at, state: g.final ? "post" : g.at && Date.parse(g.at) <= now ? "in" : "pre", final: g.final });
      return s.started && !s.open;
    };
    // A held one is over by the clock, never by its ending: its row, or one more hidden, said it had.
    const overOf = (g: ResultGame) => isOver({ at: g.at, state: "in", final: g.final }, heldOf(g.id), now);
    const every: Seen[] = (q.data?.results ?? []).map((r) => {
      const games = r.events.map((id) => byId.get(id)).filter((g): g is ResultGame => !!g);
      return { r, games, held: games.some((g) => heldOf(g.id)), done: games.length > 0 && games.every(overOf), kind: kindOf(r), name: nameOf(r) };
    });
    // An archived game is off every list but stays in your record: `seen` lists, `counted` keeps it.
    const { listed: seen, record } = listedAndRecord(every);
    // The picks the record counts: each one's game open to you (a week's Pick'em counts its games one by one).
    const counted: Counted[] = [];
    for (const s of record) {
      // A Betting pool's bets aren't picks (lane 6 part 49: they counted in "Your picks this season"); its bank is its own.
      if (s.r.bank) continue;
      for (const p of s.r.picks) {
        if (heldOf(p.event)) continue;
        const game = p.event ? (byId.get(p.event) ?? null) : null;
        const at = game?.at ?? s.r.at;
        counted.push({ p, r: s.r, kind: s.kind, game, at, week: weekOf(at, lnow) });
      }
    }
    const heldCount = seen.filter((s) => !s.r.bank && s.r.picks.length > 0 && s.games.some((g) => heldOf(g.id) && overOf(g))).length;
    const sides = new Map<string, Side>();
    for (const g of q.data?.games ?? []) for (const x of g.sides) sides.set(x.id, x);
    return { seen, record, counted, heldCount, sides, heldOf, ready: !!q.data && known, error: q.isError, refetch: q.refetch, byId };
  }, [q.data, q.isError, q.refetch, scores, known, now, yours, lnow]);
}
type Results = ReturnType<typeof useResults>;

/** A live game's score by side (the results read has scores only at the final), and each period's end passed. */
export type LiveScores = Map<string, { score: Map<string, number>; ends: Record<string, number>[] }>;

/**
 * The live scores of your games on now that you see (BACKLOG 590 (e): a shown live Call it said "under way"), from the league's week
 * read (minutes old, as the strip's first draw): "You're winning · Eagles up 4". Asked only while one of your games is on and not
 * held from you; a held game's score never reaches its words (glancesOf's `held` first).
 */
export function useLiveScores(league: string, res: Results, now: number): LiveScores {
  const want = !!league && res.ready && res.seen.some((s) => s.r.events.some((e) => {
    const g = res.byId.get(e);
    return !!g && !g.final && !!g.at && Date.parse(g.at) <= now && !res.heldOf(e);
  }));
  const week = useLeagueWeek(league, eastDayOf(now, -1), eastDayOf(now, 0), want);
  const out: LiveScores = new Map();
  if (!want) return out;
  for (const g of week.games) {
    if (g.final || g.state !== "in") continue;
    const sides = new Map(g.sides.filter((x) => x.score != null && Number.isFinite(Number(x.score))).map((x) => [x.id, Number(x.score)] as [string, number]));
    if (sides.size === 2) out.set(g.id, { score: sides, ends: endsOf(Object.fromEntries(g.sides.map((x) => [x.id, x.by ?? []])), g.clock?.ended ?? 0) });
  }
  return out;
}

/** Each player's yards so far in the games on now that a pick of yours on a player is in and you see, by game: his matchup's own read,
 *  asked only while there is one. */
export function useLiveYards(league: string, res: Results, now: number): Map<string, MatchupGame["yards"]> {
  const on = !league || !res.ready ? [] : [...new Set(res.seen.flatMap((s) => s.r.picks.filter((p) => p.stat && p.outcome === "waiting" && p.event).map((p) => p.event!)))].filter((e) => {
    const g = res.byId.get(e);
    return !!g && !g.final && !!g.at && Date.parse(g.at) <= now && !res.heldOf(e);
  });
  const reads = useMatchupGames(league, on);
  return new Map(
    on.flatMap((e, i) => {
      const g = reads[i]?.data?.game;
      if (!g) return [];
      // By id and by name in one: an id is a number, a name never is.
      const keys = Object.keys(g.yards) as (keyof MatchupGame["yards"])[];
      return [[e, Object.fromEntries(keys.map((k) => [k, { ...g.yards[k], ...g.yardsByName?.[k] }]))] as const];
    })
  );
}

/** glancesOf with the live scores, and your players' numbers, of your games on now. */
export function useGlances(league: string, res: Results, now: number): Map<string, SportGlance> {
  return glancesOf(res, now, useLiveScores(league, res, now), league, useLiveYards(league, res, now));
}

/**
 * Each of your games' glance words (lib/sports/game-glance.ts: your team, how it stands, Right or Wrong; a week's picked, right of
 * settled, then your place; held games never said), by game, from the same results read: the league's Games tab, Home's Games sheet
 * and the watch along say a game the same way (lane 6 of the game-type plan). Empty until the read and Hide sports scores are known.
 */
export function glancesOf(res: Results, now: number, live?: LiveScores, league?: string | null, yards?: ReturnType<typeof useLiveYards>): Map<string, SportGlance> {
  const out = new Map<string, SportGlance>();
  if (!res.ready) return out;
  for (const s of res.seen) {
    const games = s.r.events.map((id) => res.byId.get(id)).filter((g): g is ResultGame => !!g);
    const words = sportGlance({
      events: s.r.events,
      games: games.map((g) => ({ id: g.id, final: g.final, live: !g.final && !!g.at && Date.parse(g.at) <= now, mayBeOn: isOn({ at: g.at, state: "in", final: false }, true, now), ...(yards?.has(g.id) ? { yards: yards.get(g.id) } : {}), ...(live?.has(g.id) && !g.final ? { sides: g.sides.map((x) => ({ ...x, score: live.get(g.id)!.score.get(x.id) ?? x.score })), ends: live.get(g.id)!.ends } : { sides: g.sides }) })),
      picks: s.r.picks,
      asks: s.r.asks,
      over: s.r.over,
      players: s.r.players,
      you: s.r.you,
      seats: s.r.seats,
      winners: s.r.winners,
      held: (e) => res.heldOf(e),
      cats: s.r.cats,
      match: s.r.match,
      squares: s.r.squares,
      bracket: s.r.bracket,
      bank: s.r.bank,
      week: s.r.h2h?.episode ?? null,
      start: startWord(league),
      league: league ?? null,
    });
    if (words) out.set(s.r.leagueId, words);
  }
  return out;
}

/**
 * The rows a finished matchup shows: each of your games on it alone, and each game over several (a week's Pick'em) as its pick on
 * this one, a row of its own (one row a counted pick), ordered by kind so a matchup lists its games the same way everywhere.
 */
export function rowsOn(res: Results, event: string): Seen[] {
  const out: Seen[] = [];
  for (const s of res.seen) {
    if (s.r.events.length === 1 && s.r.events[0] === event) out.push(s);
    else if (s.r.events.length > 1) {
      for (const p of s.r.picks.filter((x) => x.event === event && x.outcome !== "waiting")) {
        const g = res.byId.get(event);
        out.push({ ...s, r: { ...s.r, picks: [p], players: 1, winners: [], level: false, events: [event], at: g?.at ?? s.r.at }, games: g ? [g] : [], held: res.heldOf(event), done: !!g?.final, part: true });
      }
    }
  }
  return out.sort((a, b) => a.kind.localeCompare(b.kind) || (a.name ?? "").localeCompare(b.name ?? ""));
}

/** Right and wrong over some picks; the run of rights from the newest; missed (a finished game you made no pick in). */
function tally(picks: Counted[], seen: Seen[]) {
  const right = picks.filter((c) => c.p.outcome === "right").length;
  const wrong = picks.filter((c) => c.p.outcome === "wrong").length;
  const decided = right + wrong;
  const order = picks.filter((c) => settled(c.p)).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  let run = 0;
  for (const c of order) {
    if (c.p.outcome !== "right") break;
    run++;
  }
  const missed = seen.filter((s) => !s.held && s.done && s.r.asks && !s.r.bank && s.r.picks.length === 0).length;
  return { right, wrong, decided, rate: decided ? Math.round((right / decided) * 100) : null, run, missed };
}

/** What an answer named, in words: a side's name, "Over 47.5", a person's name. */
export function answerWords(p: SportPick, sides: Map<string, Side>): string {
  if (p.mine == null) return "No pick";
  if (p.answer === "side") return sides.get(p.mine)?.short ?? p.mine;
  if (p.answer === "overUnder") return totalSaid(p.mine, p.line, p.asked);
  if (p.answer === "yesNo") return p.mine === "yes" ? "Yes" : "No";
  // An athlete by surname and number ("Mahomes #15"; athlete-last-name-number), never the full name.
  if (p.answer === "person" && p.name) return athleteWords(p.name, p.number, p.last);
  return p.name ?? p.mine;
}

const pts = (n: number) => `${n > 0 ? "+" : ""}${(Math.round(n * 10) / 10).toLocaleString("en-US")}`;
const first = (name: string) => name.split(/\s+/)[0];
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

// ---------- the mark ----------

/** The outcome's mark: a filled tile, never an outlined box (an outline here is a button's), one pair everywhere, with its words. */
export function Mark({ outcome, size = 18 }: { outcome: SportPick["outcome"] | "held"; size?: number }) {
  const box = { width: size + 8, height: size + 8 };
  const icon = { width: size, height: size };
  if (outcome === "right")
    return (
      <span role="img" aria-label="right" className="grid flex-none place-items-center rounded-[4px] bg-good/15 text-good" style={box}>
        <Check style={icon} strokeWidth={3} aria-hidden />
      </span>
    );
  if (outcome === "wrong")
    return (
      <span role="img" aria-label="wrong" className="grid flex-none place-items-center rounded-[4px] bg-foreground/[0.08] text-muted-foreground" style={box}>
        <X style={icon} strokeWidth={2.5} aria-hidden />
      </span>
    );
  const Icon = outcome === "held" ? EyeOff : outcome === "waiting" ? Clock : Minus;
  return (
    <span role="img" aria-label={outcome === "held" ? "result hidden" : outcome === "waiting" ? "settling" : "no result"} className="grid flex-none place-items-center text-muted-foreground" style={box}>
      <Icon style={{ width: size - 2, height: size - 2 }} aria-hidden />
    </span>
  );
}

// ---------- a finished row ----------

/** Who won it, when more than one plays, after your pick: "You won", "Tied with Riley", "Riley won", "Riley won · you 3rd". */
export function placeWords(r: SportResult): string | null {
  if (r.players < 2 || !r.winners.length) return null;
  if (r.level) return r.players === 2 ? `Tied with ${first(r.winners.find((w) => !w.you)?.name ?? "them")}` : `All ${r.players} tied`;
  const others = r.winners.filter((w) => !w.you);
  if (r.winners.some((w) => w.you)) return others.length ? `Tied first with ${someNamed(others.map((w) => first(w.name)))}` : "You won";
  return `${someNamed(others.map((w) => first(w.name)))} won${r.players > 2 && r.you.place ? ` · you ${ordinal(r.you.place)}` : ""}`;
}

/** A finished game's outcome: its line (your answer first), its mark, and its words for a screen reader. */
export function outcomeOf(s: Seen, sides: Map<string, Side>): { line: ReactNode; mark: ReactNode; label: string } {
  const r = s.r;
  const place = s.held ? null : placeWords(r);
  const won = r.winners.some((w) => w.you) && !r.level;
  const placeEl = place && (
    <>
      <span className="flex-none text-muted-foreground">·</span>
      {/* The place gives way, never the pick (lane 6 part 11: "Riley and Sam won · you 3rd" pushed "Over 41.5" out of the row). */}
      <span className={`min-w-0 shrink-[3] truncate ${won ? "font-semibold text-good" : "text-muted-foreground"}`}>{place}</span>
    </>
  );
  // A draft or Squares has no pick to say while its game is held (lane 6 part 62: "Your pick: 0 points").
  if (!r.asks && s.held) return { line: <span className="font-normal text-muted-foreground">Score hidden</span>, mark: null, label: "Score hidden" };
  if (!r.asks) return { line: place ? <span className={won ? "text-good" : ""}>{place}</span> : <span className="text-muted-foreground">{pts(r.you.points)} {r.you.points === 1 ? "point" : "points"}</span>, mark: null, label: place ?? "" };
  // A Betting pool (lane 6 part 49): your bank, then who won ("Bank 550 · up 50 · Jordan won · you 2nd"), never its bets counted as
  // picks ("2 of 3 right · +550"); held, your bets and what's riding.
  if (r.bank) {
    const b = r.bank;
    const n = (v: number) => Math.round(v).toLocaleString("en-US");
    const d = r.you.points - b.start;
    const words = !b.bets ? "No bets" : s.held ? `${b.bets} · ${n(b.staked)} riding` : !r.seats?.length ? `${b.bets} ${b.bets === 1 ? "bet" : "bets"} · ${n(b.staked)} riding` : `Bank ${n(r.you.points)} · ${d > 0 ? `up ${n(d)}` : d < 0 ? `down ${n(-d)}` : "even"}`;
    return {
      line: (
        <span className="flex min-w-0 items-center gap-1.5">
          <span className={`min-w-0 flex-none truncate ${s.held ? "text-muted-foreground" : ""}`}>{words}</span>
          {placeEl}
        </span>
      ),
      mark: null,
      label: `${words}${s.held ? ": result hidden" : ""}${place ? `. ${place}` : ""}`,
    };
  }
  if (!r.picks.length) return { line: <span className="text-muted-foreground">No pick</span>, mark: <Mark outcome="off" />, label: "No pick" };
  if (r.picks.length === 1) {
    const p = r.picks[0];
    const side = p.answer === "side" && p.mine ? sides.get(p.mine) : null;
    const what = answerWords(p, sides);
    // Held: what you picked (a pick isn't a spoiler), never how it went.
    if (s.held)
      return {
        line: (
          <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
            {side && <TeamMark abbr={side.abbreviation ?? side.short.slice(0, 3)} color={side.color} alt={side.alt} size="xs" />}
            <span className="truncate">{what}</span>
          </span>
        ),
        mark: null,
        label: `You picked ${what}: result hidden`,
      };
    const tail = p.outcome === "off" ? (p.answer === "overUnder" && !p.sat ? "Push" : p.sat ? "Called off" : "No result") : p.outcome === "waiting" ? "Settling" : (p.outcome === "right" || p.outcome === "counted") && p.points ? pts(p.points) : null;
    return {
      line: (
        <span className="flex min-w-0 items-center gap-1.5">
          {side && <TeamMark abbr={side.abbreviation ?? side.short.slice(0, 3)} color={side.color} alt={side.alt} size="xs" />}
          <span className={`min-w-0 truncate ${p.outcome === "right" ? "text-foreground" : "text-muted-foreground"}`}>{what}</span>
          {tail && (
            <>
              <span className="text-muted-foreground">·</span>
              <span className={`flex-none ${p.outcome === "right" ? "text-good" : "text-muted-foreground"}`}>{tail}</span>
            </>
          )}
          {/* Settled, the mark says how it went: the couch's places beside it ("Riley and Sam won · you 3rd" on a yes-or-no call)
              crowded the pick out and added nothing (the part 11 check); the game's page has them. */}
          {p.outcome !== "right" && p.outcome !== "wrong" && placeEl}
        </span>
      ),
      mark: <Mark outcome={p.outcome} />,
      label: `You picked ${what}: ${p.outcome === "right" ? "right" : p.outcome === "wrong" ? "wrong" : p.outcome === "off" ? "no result" : "settling"}${place ? `. ${place}` : ""}`,
    };
  }
  // What they did added up (Pick a few): the total, never how many were right.
  const sum = r.picks.some((p) => p.sum) ? Math.round(r.picks.reduce((n, p) => n + (p.points ?? 0), 0) * 100) / 100 : null;
  const right = r.picks.filter((p) => p.outcome === "right").length;
  const decided = r.picks.filter(settled).length;
  const waiting = r.picks.some((p) => p.outcome === "waiting");
  const words = sum !== null ? (waiting ? "Settling" : `${sum.toLocaleString("en-US")} points`) : `${right} of ${decided} right${waiting ? " so far" : ""}`;
  return {
    line: (
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate">{words}</span>
        {r.you.points > 0 && !waiting && (
          <>
            <span className="text-muted-foreground">·</span>
            <span className="flex-none text-good">{pts(r.you.points)}</span>
          </>
        )}
        {placeEl}
      </span>
    ),
    mark: null,
    label: `${words}${place ? `. ${place}` : ""}`,
  };
}

/**
 * A finished game's row: its kind small above, how it went as the row's title (your answer, its points, who won), its mark in a fixed
 * column before the chevron; opens its page. `from`: set as you leave, so Back finds the row again (Your picks).
 */
export function FinishedRow({ s, sides, name, faces, meId, from }: { s: Seen; sides: Map<string, Side>; name: string; faces?: { userId: string; name: string }[]; meId: string; from?: string }) {
  const o = outcomeOf(s, sides);
  const key = `${s.r.leagueId}:${s.r.events[0] ?? ""}`;
  return (
    <NavLink
      href={s.part ? paths.gameOn(s.r.seasonId, s.r.leagueId, s.r.events[0]) : paths.gamePage(s.r.seasonId, s.r.leagueId)}
      data-result-game={s.r.leagueId}
      data-result-row={key}
      data-result-held={s.held ? "yes" : undefined}
      aria-label={`${name}. ${o.label}`}
      onClick={() => {
        if (!from) return;
        const url = new URL(window.location.href);
        url.searchParams.set(from, key);
        window.history.replaceState(window.history.state, "", url);
      }}
      className="nd-press flex min-h-16 scroll-mt-28 items-center gap-3 border-t border-border py-2 first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
    >
      <span className="min-w-0 flex-1">
        <small className="block truncate text-body font-semibold leading-tight">{name}</small>
        <span className="mt-1 flex min-w-0 items-center gap-2 text-row font-semibold leading-tight">
          {s.r.players > 1 && faces && faces.length > 1 && !s.held && <People faces={faces.map((f) => ({ id: f.userId, name: f.name }))} you={{ id: meId, in: true }} />}
          {/* Held, the line is your pick, never read as the result (part 4's critique: "Who wins · Chiefs" under Results, Bills won). */}
          {s.held && s.r.asks && <span className="flex-none font-normal text-muted-foreground">{s.r.bank ? "Your bets:" : "Your pick:"}</span>}
          {o.line}
        </span>
      </span>
      {o.mark}
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}

/** A finished matchup's score for its head; held, why in a word and its Show (the one door every held game has: scores.tsx). */
export function FinalScore({ g, held, league }: { g: ResultGame | null; held: { when: string } | null; league?: string }) {
  if (held)
    return (
      <span className="flex flex-none items-center gap-2">
        {/* A held final, Show alone (one form: scores.tsx ShowButton); "Hidden" where there's no game to show. */}
        {!g && <small className="text-detail text-muted-foreground">Hidden</small>}
        {g && <ShowButton ids={[g.id]} league={league} name={g.sides.length === 2 ? `${g.sides[0].short} at ${g.sides[1].short}` : null} className="-my-1.5" data={{ "data-result-show": g.id }} />}
      </span>
    );
  const [a, b] = g?.sides ?? [];
  if (!g?.final || a?.score == null || b?.score == null) return <small className="flex-none text-detail text-muted-foreground">Final</small>;
  return (
    <span className="flex flex-none items-baseline gap-1.5" aria-label={`Final: ${a.short} ${a.score}, ${b.short} ${b.score}`}>
      <b className={`type-num text-num leading-none ${a.winner ? "" : "text-muted-foreground"}`}>{a.score}</b>
      <span className="text-detail text-muted-foreground">–</span>
      <b className={`type-num text-num leading-none ${b.winner ? "" : "text-muted-foreground"}`}>{b.score}</b>
      <small className="type-caption ml-1 text-detail tracking-[0.04em] text-muted-foreground">Final</small>
    </span>
  );
}

// ---------- Your picks, the line ----------

/** The Games tab's first line once three of your picks have settled where you can see them: right of picked this season, this week's
 *  beside it, how many are held, the last weeks as bars. One target: the whole line opens Your picks. */
export function PicksLine({ league, lnow, onOpen }: { league: string; lnow: LeagueNow | null; onOpen: () => void }) {
  const res = useResults(league, lnow);
  const all = tally(res.counted, res.seen);
  if (!res.ready || all.decided < RATE_FROM) return null;
  const thisWeek = weekOf(new Date().toISOString(), lnow);
  const t = tally(res.counted.filter((c) => c.week.key === thisWeek.key), []);
  const weeks = byWeek(res.counted).slice(-6);
  const more = [t.decided > 0 && t.decided < all.decided ? `${t.right} of ${t.decided} this week` : null, res.heldCount ? `${res.heldCount} hidden` : null].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      data-picks-line
      onClick={onOpen}
      className="nd-press mt-4 flex min-h-[64px] w-full items-center gap-3 rounded-[8px] bg-card px-3.5 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-foreground"
    >
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold leading-tight">Your picks</b>
        <span className="mt-1 block truncate text-body-small leading-snug text-muted-foreground">
          <b className="font-semibold text-foreground">{`${all.right} of ${all.decided} right`}</b>
          {" this season"}
        </span>
        {more && <span className="mt-0.5 block truncate text-detail leading-snug text-muted-foreground">{more}</span>}
      </span>
      <WeekBars weeks={weeks} height={30} />
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Each week's right and wrong, oldest first. */
function byWeek(counted: Counted[]) {
  const m = new Map<string, { w: Week; right: number; wrong: number; at: string }>();
  for (const c of counted) {
    if (!settled(c.p)) continue;
    const x = m.get(c.week.key) ?? { w: c.week, right: 0, wrong: 0, at: c.at ?? "" };
    x[c.p.outcome as "right" | "wrong"]++;
    if ((c.at ?? "") < x.at) x.at = c.at ?? "";
    m.set(c.week.key, x);
  }
  return [...m.values()].sort((a, b) => a.at.localeCompare(b.at));
}

/** The weeks as small bars of how often you were right (every bar the same height: its teal share from the base). */
function WeekBars({ weeks, height }: { weeks: ReturnType<typeof byWeek>; height: number }) {
  if (weeks.length < 2) return null;
  return (
    <span className="flex flex-none items-end gap-[3px]" style={{ height }} aria-hidden>
      {weeks.map((w) => (
        <span key={w.w.key} className="flex h-full w-[7px] flex-col justify-end overflow-hidden rounded-[2px] bg-edge">
          <i className="block bg-good" style={{ height: `${(w.right / Math.max(1, w.right + w.wrong)) * 100}%` }} />
        </span>
      ))}
    </span>
  );
}

// ---------- Your picks, the page ----------

type Filter = { by: "week" | "kind" | "team"; key: string; label: string } | null;

/** The results' filter: kept in the page's state, and in the address (`pf`) so Back from a game finds it as it was. */
function useFilter(): [Filter, (f: Filter) => void] {
  const params = useSearchParams();
  const [f, setF] = useState<Filter>(() => {
    const raw = params.get("pf");
    if (!raw) return null;
    const [by, key, ...label] = raw.split(":");
    return by === "week" || by === "kind" || by === "team" ? { by, key, label: label.join(":") || key } : null;
  });
  const set = (x: Filter) => {
    setF(x);
    const url = new URL(window.location.href);
    if (x) url.searchParams.set("pf", `${x.by}:${x.key}:${x.label}`);
    else url.searchParams.delete("pf");
    window.history.replaceState(window.history.state, "", url);
  };
  return [f, set];
}

/** The page's own address keys (usePushedPage `owns` them): the filter, the row you left from, where it opened, and the page it was opened from. */
export const PICKS_KEYS = ["pf", "pr", "to", "from"];

/** Your picks: the rate, by week, by kind, your teams, against the couch; then a row for each pick, by week, narrowed by a tap above. */
export function YourPicksPage({ league, lnow, open, onClose }: { league: string; lnow: LeagueNow | null; open: boolean; onClose: () => void }) {
  const from = useSearchParams().get("from");
  return (
    <PushedPage open={open} onClose={onClose} title="Your picks" back={(open && from) || "Games"}>
      {open && <PicksBody league={league} lnow={lnow} />}
    </PushedPage>
  );
}

function PicksBody({ league, lnow }: { league: string; lnow: LeagueNow | null }) {
  const res = useResults(league, lnow);
  const hidden = useHideSports(league);
  const account = useAccountHides();
  const params = useSearchParams();
  const { teams, meId } = useTableTeams(league);
  const [filter, setFilter] = useFilter();
  const [weeksShown, setWeeksShown] = useState(4);
  const [allTeams, setAllTeams] = useState(false);
  // Back from a game: the row you left from, in view again; All results: the list.
  const landed = useRef(false);
  useEffect(() => {
    if (!res.ready || landed.current) return;
    landed.current = true;
    const row = params.get("pr");
    const to = params.get("to");
    requestAnimationFrame(() => {
      const el = row ? document.querySelector(`[data-your-picks] [data-result-row="${CSS.escape(row)}"]`) : to === "results" ? document.querySelector("[data-picks-results]") : null;
      el?.scrollIntoView({ block: row ? "center" : "start" });
    });
  }, [res.ready, params]);
  // (Somebody who's only in a game with them is on no couch, and it never says there is one.)
  const { data: home } = useHome();
  const them = home && !home.couches.length ? "others" : "the couch";
  if (res.error)
    return (
      <div className="px-4 pt-6" data-picks-error>
        <p className="text-row">Your picks didn&rsquo;t load.</p>
        <button type="button" onClick={() => res.refetch()} className="nd-press mt-3 grid h-11 place-items-center rounded-[4px] px-4 text-row font-bold outline-[1.5px] -outline-offset-[1.5px] outline-input">
          Try again
        </button>
      </div>
    );
  if (!res.ready) return <div aria-busy className="mx-4 mt-4 h-60 animate-pulse rounded-[8px] bg-card" />;
  const t = tally(res.counted, res.seen);
  const weeks = byWeek(res.counted);
  // By kind and by team: each one's right and wrong, most picked first.
  const groups = (key: (c: Counted) => string | null) => {
    const m = new Map<string, { right: number; wrong: number }>();
    for (const c of res.counted) {
      const k = key(c);
      if (!k || !settled(c.p)) continue;
      const x = m.get(k) ?? { right: 0, wrong: 0 };
      x[c.p.outcome as "right" | "wrong"]++;
      m.set(k, x);
    }
    return [...m].map(([k, v]) => ({ k, ...v, n: v.right + v.wrong })).sort((a, b) => b.n - a.n || b.right - a.right || a.k.localeCompare(b.k));
  };
  const kinds = groups((c) => c.kind);
  const mine = new Set(teams.filter((x) => x.followers.some((f) => f.id === meId)).map((x) => x.id));
  const byTeam = groups((c) => (c.p.answer === "side" ? c.p.mine : null));
  const teamsShown = allTeams || byTeam.length <= 6 ? byTeam : byTeam.slice(0, 5);
  // Against the couch: each finished game you played with others, and who won the ones you didn't.
  const people = new Map<string, { id: string; name: string; them: number; level: number }>();
  // (Counted as Who's won counts them, whos-won.ts: level at the top is a win for each, a game nobody scored in is one you both played, and one that's been
  // put away still counts.)
  const shared = res.record.filter((s) => !s.held && s.done && s.r.players > 1);
  for (const s of shared) {
    const youWon = s.r.winners.some((w) => w.you);
    for (const w of s.r.winners.filter((x) => !x.you)) {
      const p = people.get(w.id) ?? { id: w.id, name: w.name, them: 0, level: 0 };
      if (youWon) p.level++;
      else p.them++;
      people.set(w.id, p);
    }
  }
  const sharedWon = shared.filter((s) => s.r.winners.some((w) => w.you)).length;
  // Everything held by Hide sports scores: said once, with no list of held rows.
  const allHeld = t.decided === 0 && res.heldCount > 0;

  // The rows: one a pick it counts (a week's Pick'em's picks under their matchups), filtered, by week, newest first.
  const keepPick = (c: Counted) => !filter || (filter.by === "week" ? c.week.key === filter.key : filter.by === "kind" ? c.kind === filter.key : c.p.answer === "side" && c.p.mine === filter.key);
  const keepRow = (s: Seen) => {
    const p = s.r.picks;
    if (!filter) return true;
    if (filter.by === "kind") return s.kind === filter.key;
    if (filter.by === "team") return p.some((x) => x.answer === "side" && x.mine === filter.key);
    return weekOf(s.games[0]?.at ?? s.r.at, lnow).key === filter.key;
  };
  const events = [...new Set(res.seen.flatMap((s) => (s.r.events.length === 1 ? s.r.events : s.r.picks.filter((p) => p.outcome !== "waiting").map((p) => p.event))).filter((e): e is string => !!e))];
  const matchups = events
    .map((id) => ({ g: res.byId.get(id) ?? null, id, rows: rowsOn(res, id).filter((s) => (s.done || (!s.held && s.r.picks.some(settled))) && keepRow(s)) }))
    .filter((m) => m.rows.length > 0 && m.g);
  const weekGroups = new Map<string, { w: Week; at: string; items: typeof matchups }>();
  for (const m of matchups) {
    const w = weekOf(m.g!.at, lnow);
    const g = weekGroups.get(w.key) ?? { w, at: m.g!.at ?? "", items: [] };
    g.items.push(m);
    if ((m.g!.at ?? "") > g.at) g.at = m.g!.at ?? "";
    weekGroups.set(w.key, g);
  }
  const ordered = [...weekGroups.values()].sort((a, b) => b.at.localeCompare(a.at));
  const shownWeeks = filter ? ordered : ordered.slice(0, weeksShown);
  const choose = (f: Filter) => {
    setFilter(filter && f && filter.by === f.by && filter.key === f.key ? null : f);
    requestAnimationFrame(() => document.querySelector("[data-picks-results]")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  return (
    <div data-your-picks className="pb-16">
      <section data-picks-head className="px-4 pt-4">
        {allHeld && hidden ? (
          <p className="type-body ">
            {account ? "Your results are hidden while Hide sports scores is on." : `Your results are hidden: ${lnow?.leagueName ?? "this league"}\u2019s scores show after you watch.`} A game whose score you show on the Games tab counts here.
          </p>
        ) : t.decided === 0 ? (
          <p className="text-row text-muted-foreground">Nothing settled yet, as far as you&rsquo;ve seen.</p>
        ) : (
          <>
            <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              {t.decided >= RATE_FROM && <b className="type-num text-[44px] leading-none">{t.rate}%</b>}
              <span className="text-row font-semibold">{`${t.decided >= RATE_FROM ? "right · " : ""}${t.right} of ${t.decided}${t.decided >= RATE_FROM ? "" : " right so far"}`}</span>
            </p>
            {(t.run >= 3 || t.missed > 0 || res.heldCount > 0) && (
              <p className="mt-1.5 text-detail text-muted-foreground">
                {[t.run >= 3 ? `${t.run} right in a row` : null, t.missed > 0 ? `${t.missed} missed` : null, res.heldCount > 0 ? `${res.heldCount} hidden` : null].filter(Boolean).join(" · ")}
              </p>
            )}
          </>
        )}
      </section>

      {weeks.length > 1 && (
        <section data-picks-weeks className="px-4">
          <SportsLabel aside={<span className="text-detail text-muted-foreground">How often you were right</span>}>By week</SportsLabel>
          <WeekChart weeks={weeks} on={filter?.by === "week" ? filter.key : null} onPick={(w) => choose({ by: "week", key: w.key, label: w.label })} />
        </section>
      )}

      {kinds.length > 0 && (
        <section data-picks-kinds className="px-4">
          <SportsLabel>By kind</SportsLabel>
          <div className="flex flex-col">
            {kinds.map((k) => (
              <SplitRow key={k.k} data={`kind:${k.k}`} name={k.k} on={filter?.by === "kind" && filter.key === k.k} label={<span className="truncate text-row font-semibold">{k.k}</span>} right={k.right} wrong={k.wrong} onClick={() => choose({ by: "kind", key: k.k, label: k.k })} />
            ))}
          </div>
        </section>
      )}

      {byTeam.length > 0 && (
        <section data-picks-teams className="px-4">
          <SportsLabel aside={<span className="text-detail text-muted-foreground">When you pick them</span>}>Your teams</SportsLabel>
          <div className="flex flex-col">
            {teamsShown.map((k) => {
              const side = res.sides.get(k.k);
              return (
                <SplitRow
                  key={k.k}
                  data={`team:${k.k}`}
                  name={side?.short ?? "A team"}
                  on={filter?.by === "team" && filter.key === k.k}
                  label={
                    <span className="flex min-w-0 items-center gap-2">
                      <TeamMark abbr={side?.abbreviation ?? side?.short.slice(0, 3)} color={side?.color} alt={side?.alt} size="xs" team={teamKeyOf(league, k.k)} />
                      <span className="min-w-0">
                        <span className="block truncate text-row font-semibold leading-tight">{side?.short ?? k.k}</span>
                        {mine.has(k.k) && <small className="block text-detail leading-tight text-muted-foreground">Your team</small>}
                      </span>
                    </span>
                  }
                  right={k.right}
                  wrong={k.wrong}
                  onClick={() => choose({ by: "team", key: k.k, label: side?.short ?? k.k })}
                />
              );
            })}
            {teamsShown.length < byTeam.length && (
              <button type="button" data-picks-teams-all onClick={() => setAllTeams(true)} className="nd-press flex min-h-11 items-center gap-1 text-body-small font-semibold text-muted-foreground">
                {`All ${byTeam.length} teams`} <ChevronRight className="size-4" aria-hidden />
              </button>
            )}
          </div>
        </section>
      )}

      {shared.length > 0 && (
        <section data-picks-couch className="px-4">
          <SportsLabel>{them === "others" ? "Against the others" : "Against the couch"}</SportsLabel>
          <p className="text-row">
            {shared.length === 1
              ? `You ${sharedWon ? "won" : "didn’t win"} the one game you played with ${them}${people.size ? ":" : "."}`
              : `You won ${sharedWon} of the ${shared.length} games you played with ${them}${people.size ? ":" : "."}`}
          </p>
          {people.size > 0 && (
            <div className="mt-1 flex flex-col">
              {[...people.values()].map((p) => (
                <div key={p.id} data-picks-person={p.name} className="flex min-h-12 items-center gap-2.5 border-t border-border first:border-t-0">
                  <Avatar id={p.id} name={p.name} size={26} />
                  <span className="min-w-0 flex-1 truncate text-row font-semibold">{first(p.name)}</span>
                  <span className="text-body-small text-muted-foreground">{`won ${p.them}${p.level ? ` · tied with you ${p.level}` : ""}`}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {!(allHeld && hidden) && (
        <section data-picks-results className="scroll-mt-16 px-4">
          <SportsLabel
            aside={
              filter ? (
                <button type="button" data-picks-clear aria-label={`Clear the filter: ${filter.label}`} onClick={() => setFilter(null)} className="nd-press -my-2 flex h-11 items-center gap-1.5 text-body-small">
                  <span className="font-semibold">{filter.label}</span>
                  <span className="rounded-[3px] px-1.5 py-0.5 text-detail font-semibold text-muted-foreground outline-1 -outline-offset-1 outline-edge">Clear</span>
                </button>
              ) : null
            }
          >
            Results
          </SportsLabel>
          <p className="sr-only" aria-live="polite">
            {filter ? `Showing ${filter.label}` : "Showing every result"}
          </p>
          {!matchups.length && <p className="text-detail text-muted-foreground">Nothing here yet.</p>}
          {shownWeeks.map((g) => (
            <WeekResults key={g.w.key} w={g.w} items={g.items} res={res} meId={meId} league={league} count={keepPick} />
          ))}
          {!filter && ordered.length > shownWeeks.length && (
            <button type="button" data-picks-more onClick={() => setWeeksShown((n) => n + 4)} className="nd-press mt-4 grid h-12 w-full place-items-center rounded-[4px] text-row font-bold outline-[1.5px] -outline-offset-[1.5px] outline-input">
              Earlier weeks
            </button>
          )}
        </section>
      )}
    </div>
  );
}

/** A week's results: its matchups, newest first, each head with its final (or held with its Show) and a row for each pick on it. */
function WeekResults({ w, items, res, meId, league, count }: { w: Week; items: { g: ResultGame | null; id: string; rows: Seen[] }[]; res: Results; meId: string; league: string; count: (c: Counted) => boolean }) {
  const scores = useGameScores();
  const now = useNow();
  const t = tally(res.counted.filter((c) => c.week.key === w.key && count(c)), []);
  const heads = [...items].sort((a, b) => (b.g?.at ?? "").localeCompare(a.g?.at ?? ""));
  return (
    <div data-picks-week={w.label} className="mt-2">
      <h3 className="flex items-baseline justify-between gap-2 pb-1 pt-3">
        <b className="type-caption text-[19px] font-black italic tracking-[0.03em]">{w.label}</b>
        {t.decided > 0 && <small className="text-detail text-muted-foreground">{`${t.right} of ${t.decided} right`}</small>}
      </h3>
      {heads.map(({ g, id, rows }) => {
        const s0 = g ? scores({ id: g.id, league, at: g.at, state: g.final ? "post" : g.at && Date.parse(g.at) <= now ? "in" : "pre", final: g.final }) : null;
        const held = s0 && s0.started && !s0.open ? { when: s0.when } : null;
        const [a, b] = g?.sides ?? [];
        return (
          <div key={id} data-picks-matchup={id} className="flex flex-col">
            <div className="mt-2 flex min-h-10 items-center gap-2">
              {a && b && (
                <span className="flex flex-none items-center gap-1">
                  <TeamMark abbr={a.abbreviation ?? a.short.slice(0, 3)} color={a.color} alt={a.alt} size="xs" team={teamKeyOf(league, a.id)} />
                  <TeamMark abbr={b.abbreviation ?? b.short.slice(0, 3)} color={b.color} alt={b.alt} size="xs" team={teamKeyOf(league, b.id)} />
                </span>
              )}
              <b className="min-w-0 flex-1 truncate text-row font-bold">{a && b ? `${a.short} at ${b.short}` : "A game"}</b>
              <FinalScore g={g} held={held} league={league} />
            </div>
            {rows.map((s) => (
              <FinishedRow key={`${s.r.leagueId}:${s.r.events[0]}`} s={s} sides={res.sides} name={rowName(s)} meId={meId} from="pr" />
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** A week a bar, every bar the same height: how often you were right (teal from the base), the count over it, the week under it; a
 *  tap lists it. Opens scrolled to the newest week. */
function WeekChart({ weeks, on, onPick }: { weeks: ReturnType<typeof byWeek>; on: string | null; onPick: (w: Week) => void }) {
  const H = 72;
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (strip.current) strip.current.scrollLeft = strip.current.scrollWidth;
  }, [weeks.length]);
  return (
    <div ref={strip} className="flex items-end gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label="Your picks by week">
      {weeks.map((w) => {
        const n = w.right + w.wrong;
        const sel = on === w.w.key;
        return (
          <button
            key={w.w.key}
            type="button"
            data-picks-week-bar={w.w.label}
            aria-pressed={sel}
            aria-label={`${w.w.label}: ${w.right} of ${n} right`}
            onClick={() => onPick(w.w)}
            className={`nd-press flex min-w-[52px] max-w-[64px] flex-1 flex-col items-center gap-1.5 rounded-[4px] px-1 pb-1.5 pt-1.5 ${sel ? "bg-foreground/10 outline-1 -outline-offset-1 outline-foreground" : ""}`}
          >
            <span className="type-num whitespace-nowrap text-detail leading-none text-muted-foreground">
              <b className="text-foreground">{w.right}</b> of {n}
            </span>
            <span className="flex w-full max-w-[26px] flex-col justify-end overflow-hidden rounded-[3px] bg-edge" style={{ height: H }}>
              <i className="block bg-good" style={{ height: `${(w.right / Math.max(1, n)) * 100}%` }} />
            </span>
            <span className="whitespace-nowrap text-detail leading-none text-muted-foreground">{w.w.short}</span>
          </button>
        );
      })}
    </div>
  );
}

/** A row of a breakdown: its label, how often right as one full-width bar (every row the same length, so the rows compare at a glance),
 *  then "7 of 10" and, over three picks or more, its rate; a tap lists them. */
function SplitRow({ data, name, label, right, wrong, on, onClick }: { data: string; name: string; label: ReactNode; right: number; wrong: number; on: boolean; onClick: () => void }) {
  const n = right + wrong;
  return (
    <button
      type="button"
      data-picks-split={data}
      aria-pressed={on}
      aria-label={`${name}: ${right} of ${n} right`}
      onClick={onClick}
      className={`nd-press -mx-2 grid min-h-12 w-[calc(100%+16px)] grid-cols-[minmax(0,112px)_minmax(0,1fr)_76px] items-center gap-3 rounded-[4px] border-t border-border px-2 py-1.5 text-left first:border-t-0 ${on ? "bg-foreground/10" : ""}`}
    >
      {label}
      <span className="flex h-2.5 w-full overflow-hidden rounded-[2px] bg-edge" aria-hidden>
        <i className="block bg-good" style={{ width: `${(right / Math.max(1, n)) * 100}%` }} />
      </span>
      <span className="text-right">
        <b className="type-num block whitespace-nowrap text-num leading-none">{`${right} of ${n}`}</b>
        {n >= RATE_FROM && <small className="mt-1 block text-detail leading-none text-muted-foreground">{`${Math.round((right / n) * 100)}%`}</small>}
      </span>
    </button>
  );
}
