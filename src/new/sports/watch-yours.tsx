"use client";

import { Check, ChevronRight } from "lucide-react";
import { useGameViews, useGamesAt, type LiveGames } from "../data";
import { reachedAt, readsAtMoment, viewAtMoment } from "@/lib/sports/moment-read";
export { reachedAt };
import type { Play, Stats } from "@/lib/sports/sport";
import { Face } from "../show/parts";
import { gapWords } from "../show/watch-overview";
import { castName } from "../show/moves";
import { leadOf, leadWords } from "@/lib/game/modules";
import { TeamMark } from "./parts";
import type { Side } from "./live-strip";
import type { MatchupAsk, MatchupModel } from "./matchup/model";
import type { MatchupCouchGame } from "../data";
import type { GameView } from "@/lib/game/game-view";
import { cellOf, payNames, regulationOf, squaresAtMoment, squaresLead, squaresLeader } from "@/lib/sports/squares-view";
import { num } from "@/lib/game/glance";
import { endsPeriod, namedShareAt, sheetShareAt, sumWorth, type SumTable, tableAtMoment, weekAtMoment, weekRaceAt } from "@/lib/sports/moment-table";
import { countedOnly } from "@/lib/sports/full-lines";
import { leadLine } from "@/lib/sports/box-words";
import { startWord } from "@/lib/sports/make-game";
import { leaderOfAsk } from "@/lib/sports/game-asks";
import { partState, totalOf, totalState } from "@/lib/sports/call-settle";
import { bankWords, banksAt, marginOf, seatBetsAt, type MatchupBank } from "@/lib/sports/bank-view";
import { glanceCats } from "@/lib/sports/categories-view";
import { playName, totalSaid } from "@/lib/sports/play-name";
import { catsLead, chipLines, endedLead, matchHere, raceAt, raceEnd, resultsHidden, weekEndFact, weekOpponent, weeksLead } from "@/lib/sports/game-glance";
import { useGameScores } from "./scores";
import type { NightCall } from "@/lib/sports/call-view";

// The sports twin of the watch along's Yours panel (docs/design-round/wa-overview-shape.md, "The sports twin"; the show's is
// src/new/show/watch-overview.tsx, whose GameChips and YoursPanel this feeds): a chip for each of your games on this matchup with your
// place (the week's Pick'em "1st"), the Calls chip for the couch's calls on this game (the Call it, the total, a half, a leader), and
// under them the chosen one's row, an answer chip each, with how it stands at your moment ("Up 4", "10 so far", "88 yds · 1st"), a
// green tick once it came true, faded once it didn't. Everything here is read at your moment (the live view's plays, score and stat
// lines up to it); where how it stands can't be read there, the second line is left out rather than guessed.

/** One of your players in a team game (a game-night draft, best ball): who, their team, and what they've scored here as the game
 *  counts it (null before it's read); `counts`, best ball's: among your best that count this week (null in a game where all count). */
export type Holding = { id: string; name: string; last?: string | null; role: string | null; number: string | null; photo: string | null; team: string | null; points: number | null; counts: boolean | null; /** On your bench that week (a lineup's): their points don't count. */ bench?: true;
  /** Their stats on this game that scored most (the read's newest line, a game being played's so far), when it's this game's. */
  stats: { key: string; value: number; points: number }[] | null };

/** A game of yours on this matchup: the show's shape (the chips read it), your team for a team game, and whether it's held (behind live
 *  on your own clock: its table is the server's live one, so nothing of it is said). */
type Game = LiveGames["games"][number] & { team: Holding[]; held: boolean;
  /** Read at your moment by the server (moment-read.ts readsAtMoment: a team or a categories game). */
  reads: boolean; named: Named | null; squares: GameView["squares"] | null; me: string | null;
  /** What this game put in each seat's total once it's settled (matchup-couch.ts), taken back out behind live (atYourMoment). */
  counted: Record<string, number> | null;
  /** Head to head (lane 6 part 51): this week's opponent, so at your moment the lead is the race against them (atYourMoment). */
  against?: { id: string; name: string } | null;
  /** A head-to-head pick'em's week alone at your moment, picks right by player id (momentRace): the race and its result read it, never
   *  the season's totals (lane 6 part 57). */
  race?: Record<string, number> | null };

/** A game's question naming players a stat settles (Pick a few: lane 6 part 23), as the matchup read carries it (matchup-couch.ts
 *  `named`), each of your picks with their number, position and side from the game's cast (the draft's chips' anatomy). */
export type Named = { ask: string; stat: string; points: number; /** Where what they do adds up (Pick a few): its table. */ table?: SumTable; right: string[] | null; mine: { id: string; name: string; last?: string | null; photo: string | null; number: string | null; role: string | null; team: string | null; line: string }[] };

/** Your picks in a game's named question, read into the game's own cast (holdingsOf's source) for their numbers and sides. */
export function namedOf(n: MatchupCouchGame["named"], v: GameView | undefined): Named | null {
  if (!n || !n.mine.length) return null;
  const cast = new Map((v?.cast ?? []).map((c) => [c.id, c]));
  return { ask: n.ask, stat: n.stat, points: n.points, ...(n.table ? { table: n.table } : {}), right: n.right, mine: n.mine.map((m) => { const c = cast.get(m.id); return { id: m.id, name: c?.name ?? m.name, last: c?.last ?? null, photo: c?.photo ?? m.photo, number: c?.number ?? null, role: c?.role ?? null, team: c?.tribe?.name ?? null, line: n.lines?.[m.id] ?? m.id }; }) };
}

/** Your team in a game whose team scores (a draft, best ball), with each one's points on the matchup's episode: a game on one game
 *  counts the season's (it is that game), a longer one that week's lines (statWeeksOf: who counted, who just missed). */
export function holdingsOf(v: GameView | undefined, episode: number): Holding[] {
  const me = v?.you;
  if (!v || !me || !me.team.length) return [];
  const cast = new Map(v.cast.map((c) => [c.id, c]));
  const one = v.last != null && v.from === v.last;
  const week = me.weeks.find((w) => w.episode === episode) ?? null;
  // A week still being played (lane 6 part 47: best ball's final week read "–" beside a touchdown): its line's points so far.
  const sofar = (id: string) => {
    const c = cast.get(id);
    return c?.statsOf === episode ? (c.statsPoints ?? null) : null;
  };
  const points = (id: string) => (one ? (cast.get(id)?.points ?? null) : week ? ([...week.started, ...week.bench].find((x) => x.id === id)?.points ?? null) : sofar(id));
  // A lineup's bench that week: their points are nobody's, so the list says so (lane 6 part 63: the rows added to more than the score).
  const benched = new Set(!v.lineup || v.best ? [] : week ? week.bench.map((x) => x.id) : v.lineup.episode === episode ? me.team.filter((id) => !v.lineup!.starters.includes(id)) : []);
  return me.team.map((id) => {
    const c = cast.get(id);
    return { id, name: c?.name ?? "", last: c?.last ?? null, role: c?.role ?? null, number: c?.number ?? null, photo: c?.photo ?? null, team: c?.tribe?.name ?? null, points: points(id), stats: c?.stats && c.statsOf === episode ? c.stats : null, counts: v.best && week ? week.started.some((x) => x.id === id) : null, ...(benched.has(id) ? { bench: true as const } : {}) };
  });
}

/**
 * Your games on this matchup as the overview's chips read them (a show's game shape: its table, you in it): the couch's games it
 * counts in that you play, the calls aside (they're the Calls chip). The places are the server's live tables, so behind live on your
 * own clock (`held`) nobody is you and the lead says nothing (lane 6 part 21: "Alex leads · 4 points ahead of Riley" was the live
 * table's, read at a moment the game hadn't reached); atYourMoment then reads each at your moment (lane 6 part 33). `poll`: asked
 * again every 30 s while it's on. A categories game behind live (lane 6 part 43), and a team game (part 58: a lineup's matchup, best
 * ball's table), is read again at your moment (`moment`: the last play you've reached, reachedAt), so it says this week so far there;
 * it holds until that read is in, at the final too: live's week has the games played since.
 */
export function useYourMatchupGames(model: MatchupModel, held: boolean, poll: boolean, moment: { at: number | null; event: string } = { at: null, event: "" }): Game[] {
  const mine = model.games.filter((g) => g.you.playing && g.kind !== "call" && g.kind !== "rivalry");
  const views = useGameViews(mine.map((g) => ({ seasonId: g.seasonId, leagueId: g.leagueId })), poll ? 30_000 : false);
  const atViews = useGamesAt(held ? momentGames(mine, views) : [], moment.at, moment.event);
  // A week's picks by the name every list has for them (play-name.ts), never "Pick'em · Week 12" beside "Week 12 picks".
  const isWeek = (g: MatchupCouchGame) => !g.join.event && /^Week \d+$/.test(g.join.on?.what ?? "");
  return mine.map((g) => {
    // Behind live, a categories or a team game's view at your moment (its rows yours again: nothing in it is past where you are).
    const atV = viewAtMoment(atViews.get(g.leagueId), g.episode);
    const hold = held && !atV;
    const v = atV ?? views.find((x) => x.leagueId === g.leagueId);
    const rows = (v?.table ?? []).map((r) => ({ playerId: r.playerId, userId: r.userId, name: r.name, color: "", you: r.you && !hold, rank: r.rank, place: r.place, total: r.total }));
    // The lead's words (the game-type plan's composer) over the same table; behind live nobody is you, so it says who leads.
    const leadId = v ? leadOf(v.page) : "points-race";
    const words = leadWords({ lead: leadId, seats: (v?.table ?? []).map((r) => ({ name: r.name, place: r.place, value: r.record ? r.record.wins + r.record.ties / 2 : r.total, you: r.you && !hold, lives: r.lives ?? null, record: r.record ?? null })), unit: v?.page.rank === "roto" ? "roto" : undefined });
    // Nothing counted yet (lane 6 part 26: every chip "1st" at 0 yds): no place, as the page says none (part 22).
    const none = !(v?.table ?? []).some((r) => r.total || (r.record && r.record.wins + r.record.losses + r.record.ties > 0));
    // A categories game (lane 6 part 40, S4) says its place and your latest week in categories ("1st" · "Beat Cy · took 8 of 9"), the
    // glances' words (game-glance.ts catsLead), never a points gap it doesn't have.
    const cats = v && !hold ? glanceCats(v) : undefined;
    const said = cats ? catsLead(cats) : null;
    // Head to head by points (lane 6 part 47): the matchup ("Ann · up 1.9" under "Up 1.9", "The championship · Ann next"), as Home's row
    // says it (game-glance.ts matchLead), never "Tied 2nd · 2 wins, 1 loss" with nothing of whom you play.
    // On the watch along the week is being played (lane 6 part 51: "Playing Sam", never "Sam next" or "4th" before a week is decided),
    // and once it's decided it's this week's result (matchHere).
    const h2h = v && !hold && !cats && leadId === "head-to-head" && v.matchups && !v.over ? matchHere(v, v.table, g.episode) : null;
    // Won by weeks won (lane 6 part 50): this week's race while it's counted ("1st" · "Up 1.9 on Ann this week"), else the season in
    // weeks ("2nd" · "1 week won · Ann has 3"), never the season's points read as weeks ("536.9 episodes won").
    const wk = v && !hold && !cats ? weeksLead(v) : null;
    // Over at your moment: who won, as its page says it (game-glance.ts endedLead), never still a race.
    const end = v && !hold && !v.squares ? endedLead(v) : null;
    const lead = hold || (none && !said && !h2h) ? { module: leadId, line: "", chip: "–", fact: "" } : end ? { module: said ? ("categories" as const) : leadId, ...end } : said ? { module: "categories" as const, line: said.line, chip: said.chip, fact: said.fact } : h2h ? { module: leadId, line: h2h.line, chip: h2h.chip, fact: h2h.fact ?? h2h.line } : wk ? { module: leadId, line: wk.line, chip: wk.chip, fact: wk.fact } : { module: leadId, line: words.line, chip: words.chip, fact: words.fact };
    return { leagueId: g.leagueId, name: isWeek(g) ? playName(g.join) : (v?.name ?? g.join.name), measure: "pts", picture: null, rows, lead, life: null, season: [], team: holdingsOf(v, g.episode), held: hold, reads: !!v && readsAtMoment(v), named: namedOf(g.named, v), squares: v?.squares ?? null, me: v?.playerId ?? null, counted: g.counted ?? null, against: againstOf(v, g.episode) };
  });
}

/** Head to head: the opponent in this game's week (game-glance.ts weekOpponent: its week on your schedule, else your next matchup), by
 *  name (null: none, a bye, or not head to head). */
function againstOf(v: Pick<GameView, "matchups" | "table"> | undefined, episode: number): Game["against"] {
  const id = weekOpponent(v?.matchups, episode);
  const r = id ? v?.table.find((x) => x.playerId === id) : null;
  return r ? { id: r.playerId, name: r.name } : null;
}

/** The games of these read again at your moment behind live (moment-read.ts readsAtMoment: categories and team games). */
export function momentGames(mine: { seasonId: string; leagueId: string }[], views: GameView[]): { seasonId: string; leagueId: string }[] {
  return mine.filter((g) => views.some((v) => v.leagueId === g.leagueId && readsAtMoment(v))).map((g) => ({ seasonId: g.seasonId, leagueId: g.leagueId }));
}

/** The game at your moment, as the answers read it: the sides, the score, the plays you've reached, each person's stat line. */
export type AtMoment = {
  sides: Side[];
  score: Record<string, number>;
  plays: Play[];
  lines: Record<string, Stats>;
  /** Under way at your moment (a play reached, or live once it's begun). */
  started: boolean;
  /** Over at your moment (the final reached). */
  over: boolean;
  /** The period you're in (live: the scoreboard's), and whether it's the half's break. */
  period: number | null;
  halftime: boolean;
};

/** One answer of yours in the row. `mark`: a team's (its TeamMark) or a leader's headshot; none for a total. */
export type Answer = {
  key: string;
  label: string;
  /** How it stands at your moment; null where that can't be read (before it begins). */
  second: string | null;
  state: "right" | "wrong" | null;
  mark: { team: Side } | { photo: string | null; name: string } | null;
  aria: string;
  /** What's on it, or what it came to, where the calls have points ("20 on it", "+41"). */
  points?: { text: string; won?: boolean };
  /** What a tap opens: the plays, or the stats (a leader's numbers). */
  opens: "plays" | "stats";
  /** A person's place among the game's lines at your moment (1: the most), once they've any of it; absent otherwise. */
  rank?: number;
  /** What they've done, where it adds up with the others you named (Pick a few). */
  worth?: number;
  /** A person's surname and number apart (the label has them as one: "Kelce #87"). */
  person?: { name: string; number: string | null };
  /** What it answers, for the door's card where the chip's label alone doesn't say ("Total points", "Most passing yards"). */
  about?: string;
  /** Whose answer to it came late ("Riley, late"): last on its line, after your own. */
  late?: string;
  /** A total's progress toward its line at your moment (the door's bar: lane 6 part 29, live-line's expander); an Under's is the room
   *  it has left (lane 6 part 30). */
  toward?: { now: number; line: number; under?: boolean };
  /** The chip's words where the row's kicker already says the rest (lane 6 part 30: a side to win is its team, "BUF", never cut to
   *  "BUF to …" at five calls); the door's card keeps the label whole. */
  chip?: string;
  /** A bet's stake and, once it's settled at your moment, what it did to the bank (+100, −100: lane 6 part 49's Betting pool). */
  stake?: { on: number; net: number };
  /** Settled with nobody right (a half tied): it doesn't count, right or wrong. */
  off?: true;
  /** The box's words where it has no team or face (a total's "O/U", a margin's "±"). */
  glyph?: string;
};

const ord = (x: number) => `${x}${x % 100 >= 11 && x % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][x % 10] ?? "th")}`;
const lead = (d: number) => (d > 0 ? `Up ${d}` : d < 0 ? `Down ${-d}` : "Level");
const said = (state: Answer["state"]) => (state === "right" ? ", right" : state === "wrong" ? ", wrong" : "");

/** Each side's score after the last play you've reached in or before a period (zeros before any). */
function scoreThrough(plays: Play[], sides: Side[], period: number): Record<string, number> {
  for (let i = plays.length - 1; i >= 0; i--) {
    const p = plays[i];
    if (!p.final && p.period <= period && Object.keys(p.score).length) return p.score;
  }
  return Object.fromEntries(sides.map((s) => [s.id, 0]));
}

/** A side to win: "NYJ to win", how it stands ("Up 4", "Down 4", "Level"); right or wrong once it's over (a tie, neither). */
export function teamAnswer(key: string, side: Side, at: AtMoment): Answer {
  const other = at.sides.find((s) => s.id !== side.id);
  const d = (at.score[side.id] ?? 0) - (other ? (at.score[other.id] ?? 0) : 0);
  const state = at.over && d !== 0 ? (d > 0 ? "right" : "wrong") : null;
  // At the final, how it ended ("Won by 7"), never "Up 7" under a tick as if it's still on (lane 6 part 44).
  const second = at.over ? (d > 0 ? `Won by ${d}` : d < 0 ? `Lost by ${-d}` : "Tied") : at.started ? lead(d) : null;
  return { key, label: `${side.abbr ?? side.short} to win`, chip: side.abbr ?? side.short, second, state, mark: { team: side }, opens: "plays", aria: `${side.name} to win${second ? `, ${second.toLowerCase()}` : ""}${said(state)}` };
}

/** The total: "Over 41.5", "10 so far"; over is right the moment the total passes the line, under only at the end. */
function totalAnswer(key: string, answer: string, line: number, at: AtMoment, asked = false): Answer {
  const sides = at.sides.map((s) => s.id);
  const total = totalOf({ sides, score: at.score });
  const over = answer === "over";
  const state = totalState(answer, line, { sides, score: at.score, over: at.over });
  const second = at.started ? (at.over ? `${total} in all` : `${total} so far`) : null;
  return { key, label: totalSaid(answer, line, asked), second, state, mark: null, opens: "plays", about: "Total points", toward: at.started ? { now: total, line, under: !over } : undefined, aria: `${totalSaid(answer, line, asked)} points${second ? `, ${second}` : ""}${said(state)}` };
}

/** A part (the 1st half): "PHI 1st half", how that side stands in it ("Up 4"); settled once the part is over at your moment (a part
 *  tied: nobody's right). Before it begins, no second line. */
function partAnswer(key: string, side: Side, a: MatchupAsk, at: AtMoment): Answer {
  const [from, to] = a.periods!;
  const label = `${side.abbr ?? side.short} ${a.make.words.label.toLowerCase()}`;
  const begun = at.started && at.period != null && at.period >= from;
  if (!begun) return { key, label, second: null, state: null, mark: { team: side }, opens: "plays", aria: `${side.name}, ${a.make.words.label.toLowerCase()}` };
  // Each period's end passed at your moment: the half's break ends its period, as does a period's own end play.
  const n = at.over
    ? Math.max(0, ...at.plays.map((p) => p.period))
    : Math.max(at.period == null ? 0 : at.halftime ? at.period : at.period - 1, ...at.plays.filter((p) => !p.final && endsPeriod(p.kind)).map((p) => p.period));
  const ends = Array.from({ length: Math.max(0, n) }, (_, i) => scoreThrough(at.plays, at.sides, i + 1));
  const { margin: d, state } = partState({ periods: [from, to], toEnd: a.toEnd }, side.id, { sides: at.sides.map((s) => s.id), score: at.score, ends, over: at.over });
  // Ended, how it came out, never "Down 7" as if it's still on; tied, nobody's right, as the rows say ("No winner · it doesn't count":
  // lane 6 part 61, it was marked wrong here).
  const off = state !== null && d === 0;
  const how = off ? "Tied, no winner" : state ? (d > 0 ? `Won by ${d}` : `Lost by ${-d}`) : lead(d);
  return { key, label, second: how, state: off ? null : state, ...(off ? { off: true as const } : {}), mark: { team: side }, opens: "plays", aria: `${side.name}, ${a.make.words.label.toLowerCase()}, ${how.toLowerCase()}${off ? "" : said(state)}` };
}

/** One player at his own number (lane 6 part 61): his face, what you said ("246 or more") and his number so far at your moment. Right or
 *  wrong only at the final (yards can go back, so no Over is safe before it): the engine's verdict where the read has it, else his line. */
function starAnswer(key: string, value: string, a: MatchupAsk, at: AtMoment): Answer {
  const p = a.player!;
  const said_ = totalSaid(value, a.line, "reach");
  const sat = at.over && !!a.game?.result?.sat;
  const line = at.lines[p.id.replace(/^[a-z]+:/, "")];
  const now = Object.keys(at.lines).length > 0 ? (line?.[a.make.stat] ?? 0) : null;
  const got = at.over && a.game?.result ? a.game.result.value : now;
  // With no line of theirs at the final, only the engine knows whether they played (lane 6 part 63: called off if not), so it waits.
  const right = a.game?.result?.right ?? (got === null || a.line === null || !line ? [] : [got > a.line ? "over" : "under"]);
  const state = at.over && right.length ? (right.includes(value) ? "right" : "wrong") : null;
  const second = sat ? "Didn't play" : at.started && got !== null ? `${got.toLocaleString("en-US")} yds${at.over ? "" : " so far"}` : null;
  const about = `${p.name} ${leaderOfAsk(a.id)?.words ?? ""}`.trim();
  return { key, label: said_, second, state, mark: { photo: p.photo ?? null, name: p.name }, opens: "stats", about, ...(sat ? { off: true as const } : {}), toward: !sat && at.started && got !== null && a.line !== null ? { now: got, line: a.line, under: value !== "over" } : undefined, aria: `${about}, ${said_}${second ? `, ${second}` : ""}${said(state)}` };
}

/** A leader: "Hurts #1", their number so far and where it ranks ("88 yds · 1st"); at the end, the engine's verdict where the couch's
 *  read has it, else the lines at your moment. */
function leaderAnswer(key: string, value: string, a: MatchupAsk, at: AtMoment): Answer {
  const x = a.answers.find((v) => v.value === value);
  const said_ = personAnswer(key, { value, name: x?.label ?? "", jersey: x?.jersey ?? null, photo: x?.photo ?? null }, a.make.stat, a.ask, a.game?.result?.right ?? null, at, null, a.make.between);
  // Called off, one of the two never got in (lane 6 part 63): whoever it was says so, the other keeps their number.
  const sat = at.over ? a.game?.result?.sat : null;
  return !sat ? said_ : { ...said_, state: null, off: true, ...(sat.includes(value) ? { second: "Didn't play", rank: undefined, aria: `${a.ask.replace(/\?$/, "")}: ${said_.label}, didn't play` } : {}) };
}

/** A person a stat settles (a leader's call, a Pick a few pick): their surname and number, their number so far at your moment and
 *  where it ranks among everyone's lines ("88 yds · 1st"), or, on a question between two (`among`), among theirs alone; right or wrong
 *  once it's over at your moment, by the engine's verdict where there is one (`verdict`: who was right), else the lines. Nothing read at
 *  your moment: no second line, never "0 yds". */
function personAnswer(key: string, x: { value: string; name: string; jersey: string | null; photo: string | null; line?: string }, stat: string, ask: string, verdict: string[] | null, at: AtMoment, who: string | null = null, among?: string[]): Answer {
  const name = x.name;
  const label = x.jersey ? `${name} #${x.jersey}` : name;
  const value = x.value;
  const unit = /YDS$/.test(stat) ? "yds" : "";
  // Its line at your moment by the provider's id (a game's castaway's: `line`, lane 6 part 34), else the value's own.
  const id = (x.line ?? value).replace(/^[a-z]+:/, "");
  const v = at.lines[id]?.[stat] ?? 0;
  const all = among ? among.map((p) => at.lines[p.replace(/^[a-z]+:/, "")]?.[stat] ?? 0) : Object.values(at.lines).map((l) => l[stat] ?? 0);
  const best = Math.max(0, ...all);
  const rank = 1 + all.filter((n) => n > v).length;
  const tied = all.filter((n) => n === v).length > 1;
  // No stat line read at your moment at all (the plays you've reached carry none): unknown, never "0 yds".
  const read = Object.keys(at.lines).length > 0;
  // Before it begins, or nothing read at your moment: who they are ("WR · PHI") where that's known, so a face still says who it is.
  const second = at.started && read ? [`${v.toLocaleString("en-US")}${unit ? ` ${unit}` : ""}`, v > 0 ? `${tied ? "T" : ""}${tied ? rank : ord(rank)}` : null].filter(Boolean).join(" · ") : who;
  // Between two, one with no line of theirs: only the engine knows whether they played, so it waits for its verdict (lane 6 part 63).
  const unsaid = !!among && !verdict && among.some((p) => !at.lines[p.replace(/^[a-z]+:/, "")]);
  const state = !at.over || unsaid ? null : verdict ? (verdict.length ? (verdict.includes(value) ? "right" : "wrong") : null) : best > 0 ? (v === best ? "right" : "wrong") : null;
  // Right by the engine's verdict with no line of theirs read here (lane 6 part 32's "Kelce #87 ✓ 0 yds": the stand-in's live box
  // missed him): the tick alone, never a 0 that says otherwise.
  const shown = state === "right" && v === 0 && second && /^0/.test(second) ? null : second;
  return { key, label, second: shown, state, mark: { photo: x.photo, name }, opens: "stats", about: ask.replace(/\?$/, ""), rank: at.started && read && v > 0 ? rank : undefined, person: { name, number: x.jersey }, aria: `${ask.replace(/\?$/, "")}: ${name}${x.jersey ? `, number ${x.jersey}` : ""}${shown ? `, ${shown}` : ""}${said(state)}` };
}

/** Your answers in a game on this matchup: its pick of who wins, where it asks (a week's Pick'em, a pick). */
export function gameAnswers(model: MatchupModel, leagueId: string, at: AtMoment): Answer[] {
  const g = model.games.find((x) => x.leagueId === leagueId);
  const side = g?.you.pick ? at.sides.find((s) => s.id === g.you.pick) : null;
  return side ? [teamAnswer(`g:${leagueId}`, side, at)] : [];
}

/** A sheet of several questions on this game (a Prop sheet: lane 6 part 38), your calls in its order: who wins, its top player (the
 *  game's `named`), the total toward its line; the chip row's and the door's, so the two never disagree. */
export function sheetAnswers(g: Pick<MatchupCouchGame, "leagueId" | "you" | "totals">, named: Named | null, at: AtMoment): Answer[] {
  const side = g.you.pick ? at.sides.find((s) => s.id === g.you.pick) : null;
  const totals = (g.totals ?? []).map((t) => totalAnswer(`t:${g.leagueId}:${t.id}`, t.mine, t.line, at));
  return [...(side ? [teamAnswer(`g:${g.leagueId}`, side, at)] : []), ...namedAnswers({ leagueId: g.leagueId, named }, at), ...totals];
}

/** Your bets in a Betting pool on this game (lane 6 part 49), a chip each in the questions' order: the total toward its line, the
 *  margin ("By 1-6", the margin so far), the top player (their face, surname and number, their stat so far: personAnswer), a ticket;
 *  each settled at your moment (bank-view.ts betAt: an Over the moment it passes its line, the rest at your clock's final) with its
 *  stake and, once settled, what it did ("+100", "−50"). The chip row's and the door's, so the two never disagree. */
export function betAnswers(g: { leagueId: string; bank: MatchupBank; named: Named | null }, at: AtMoment): Answer[] {
  const seat = g.bank.seats.find((x) => x.you);
  if (!seat) return [];
  const moment = { sides: at.sides.map((x) => x.id), score: at.score, over: at.over, lines: at.lines };
  return seatBetsAt(g.bank, seat.bets, moment).flatMap(({ q, bet, state, net }): Answer[] => {
    const key = `b:${g.leagueId}:${q.id}`;
    const stake = { on: bet.stake, net };
    const won = (a: string) => `${a}${state === "right" ? `, won ${net}` : state === "wrong" ? `, lost ${bet.stake}` : `, ${bet.stake} on it`}`;
    if (q.kind === "total" && q.line != null && typeof bet.answer === "string") {
      const t = totalAnswer(key, bet.answer, q.line, at);
      return [{ ...t, state, stake, glyph: "O/U", aria: won(t.aria.replace(/, (right|wrong)$/, "")) }];
    }
    if (q.kind === "margin" && typeof bet.answer === "string") {
      const d = marginOf(moment);
      const second = at.started ? (at.over ? `Margin ${d}` : `Margin ${d} so far`) : null;
      return [{ key, label: `By ${bet.answer}`, second, state, mark: null, glyph: "±", opens: "plays", about: "Winning margin", stake, aria: won(`Winning margin ${bet.answer}${second ? `, ${second.toLowerCase()}` : ""}`) }];
    }
    if (q.kind === "top" && typeof bet.answer === "string") {
      const p = g.named?.mine.find((x) => x.id === bet.answer);
      if (!p) return [];
      const short = castName({ name: p.name, role: p.role ?? "P", last: p.last }, { cast: g.named!.mine.map((x) => ({ name: x.name, role: x.role ?? "P", last: x.last })) });
      const side = at.sides.find((x) => x.name === p.team);
      const who = [p.role, side?.abbr ?? side?.short].filter(Boolean).join(" · ") || null;
      const a = personAnswer(key, { value: p.id, line: p.line, name: short, jersey: p.number, photo: p.photo }, q.stat ?? "", q.ask, null, at, who);
      return [{ ...a, state, stake, aria: won(a.aria.replace(/, (right|wrong)$/, "")) }];
    }
    if (q.kind === "ticket") {
      const legs = Array.isArray(bet.answer) ? bet.answer.length : 0;
      return [{ key, label: `Ticket · ${legs} ${legs === 1 ? "leg" : "legs"}`, second: null, state, mark: null, glyph: "TKT", opens: "plays", about: "Every leg has to come in", stake, aria: won(`A ticket of ${legs} legs`) }];
    }
    return [];
  });
}

/** Your bank on this game at your moment, in bank-view.ts bankWords' words: the chip's one number and the row's fact. */
export function bankSaid(bank: MatchupBank, at: Pick<AtMoment, "sides" | "score" | "over" | "lines">) {
  const seat = bank.seats.find((x) => x.you);
  const moment = { sides: at.sides.map((x) => x.id), score: at.score, over: at.over, lines: at.lines };
  return bankWords((seat ? seatBetsAt(bank, seat.bets, moment) : []).map((b) => ({ stake: b.bet.stake, state: b.state, net: b.net })), bank.start);
}

/** Your players on this game in a team game (a draft, best ball), a chip each: their face, surname and number, and what they've
 *  scored so far ("12.4 points"; best ball's that count ticked "counts"). Held behind live, the faces alone: the points are the
 *  server's live ones, past your moment. Your team's players on either side here, in the game's order. */
export function teamAnswers(g: Game, at: AtMoment, league: string | null = null): Answer[] {
  const here = new Set(at.sides.map((s) => s.name));
  return g.team
    .filter((h) => h.team && here.has(h.team))
    .map((h) => {
      // An athlete by surname, a defense by its nickname (castName); the number beside it (athlete-last-name-number).
      const short = castName({ name: h.name, role: h.role ?? "P", last: h.last }, { cast: g.team });
      const label = h.number ? `${short} #${h.number}` : short;
      const pts = g.held || h.points == null ? null : `${fmtPts(h.points)} ${Math.abs(h.points) === 1 ? "point" : "points"}`;
      // Before they've a line: their position and side ("RB · NYJ"), so a face still says who it is.
      const side = at.sides.find((x) => x.name === h.team);
      const who = [h.role, side?.abbr ?? side?.short].filter(Boolean).join(" · ") || null;
      // Behind live (lane 6 part 33): their best stat at your moment ("88 rec yds"), never live's points.
      const line = g.held ? lineAt(h.id, at.lines, league, 1) : null;
      const second = pts ? (h.counts ? `${pts} · counts` : pts) : (line ?? who);
      return { key: `h:${g.leagueId}:${h.id}`, label, second, state: h.counts ? "right" : null, mark: { photo: h.photo, name: h.name }, opens: "stats", person: { name: short, number: h.number ?? null }, aria: `${h.name}${h.number ? `, number ${h.number}` : ""}${pts ? `, ${pts}` : line ? `, ${line}` : ""}${h.counts ? ", counts" : ""}` };
    });
}
const fmtPts = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** A player's stat line at your moment in box words, yards and touchdowns first (box-words.ts leadLine), the first `most` of what's
 *  not 0 ("88 rec yds · 1 rec TD"), or null before they've any (lane 6 part 33: a team game's faces behind live). `id`: the cast's
 *  ("espn:4040"), the lines' key bare. */
export function lineAt(id: string, lines: Record<string, Stats>, league: string | null, most = 3): string | null {
  const l = lines[id.replace(/^[a-z]+:/, "")];
  if (!l) return null;
  return leadLine(Object.entries(countedOnly(league, l)).filter(([, v]) => typeof v === "number").map(([key, value]) => ({ key, value: value as number })), league, most);
}

/** Your picks in a game asking you to name players a stat settles (Pick a few), a chip each: face, surname and number, their stat so
 *  far at your moment and its rank among the game's lines ("88 yds · 1st"), ticked once right and faded once not (the leaders' chips:
 *  personAnswer). Read at your moment, so behind live they're your moment's, never the live game's; before a line's read, who they
 *  are ("WR · PHI"). */
export function namedAnswers(g: { leagueId: string; named: Named | null }, at: AtMoment): Answer[] {
  const n = g.named;
  if (!n) return [];
  return n.mine.map((p) => {
    const short = castName({ name: p.name, role: p.role ?? "P", last: p.last }, { cast: n.mine.map((x) => ({ name: x.name, role: x.role ?? "P", last: x.last })) });
    const side = at.sides.find((x) => x.name === p.team);
    const who = [p.role, side?.abbr ?? side?.short].filter(Boolean).join(" · ") || null;
    // What they do adds up (Pick a few): what each has so far, no place among everybody, nobody right or wrong.
    if (n.table) {
      const read = at.started && Object.keys(at.lines).length > 0;
      const worth = read ? sumWorth(n.table, p.id, p.line, at.lines) : null;
      return { key: `n:${g.leagueId}:${p.id}`, label: p.number ? `${short} #${p.number}` : short, second: worth === null ? who : num(worth), state: null, mark: { photo: p.photo, name: short }, opens: "stats", about: n.ask, person: { name: short, number: p.number }, worth: worth ?? undefined, aria: `${short}${worth === null ? "" : `, ${num(worth)} points${at.over ? "" : " so far"}`}` };
    }
    return personAnswer(`n:${g.leagueId}:${p.id}`, { value: p.id, line: p.line, name: short, jersey: p.number, photo: p.photo }, n.stat, n.ask, n.right, at, who);
  });
}

/** How your picks stand at your moment, for the row's kicker and the door's folded line: settled, how many were right ("2 of 3
 *  right"); else one leading ("Kelce leads"), several ("2 of yours lead"), or the best placed ("Best: Wilson, 2nd"); read but none on
 *  the board yet, "Your 3 picks · nothing yet". Null before it begins (nothing read at your moment). */
export function namedWords(answers: Answer[]): string | null {
  if (!answers.length) return null;
  // Added up: your total so far, at your moment.
  if (answers.some((a) => a.worth !== undefined)) return `${num(Math.round(answers.reduce((n, a) => n + (a.worth ?? 0), 0) * 100) / 100)} points`;
  if (answers.every((a) => a.state)) return `${answers.filter((a) => a.state === "right").length} of ${answers.length} right`;
  const placed = answers.filter((a) => a.rank != null).sort((x, y) => x.rank! - y.rank!);
  if (!placed.length) return answers.some((a) => a.second && /\d/.test(a.second)) ? `Your ${answers.length} picks · nothing yet` : null;
  const name = (a: Answer) => a.person?.name ?? a.label;
  const leads = placed.filter((a) => a.rank === 1);
  if (leads.length === 1) return `${name(leads[0])} leads`;
  if (leads.length > 1) return `${leads.length} of yours lead`;
  return `Best: ${name(placed[0])}, ${ord(placed[0].rank!)}`;
}

/** Your calls on this game: the couch's Call it (or a rivalry's side), then each question on it you answered (the total, a part, a
 *  leader), in the matchup screen's order. */
export function callAnswers(model: MatchupModel, at: AtMoment): Answer[] {
  const out: Answer[] = [];
  for (const g of model.games) {
    if ((g.kind !== "call" && g.kind !== "rivalry") || !g.you.playing || !g.you.pick) continue;
    const side = at.sides.find((s) => s.id === g.you.pick);
    if (side) out.push(teamAnswer(`g:${g.leagueId}`, side, at));
  }
  for (const a of model.asks) {
    const mine = a.game?.answers.find((x) => x.userId === model.meId)?.answer;
    if (!mine) continue;
    const x = askAnswer(a, mine, at);
    if (x) out.push(x);
  }
  return out;
}
/** An answer to one of the couch's questions on this game, as it stands. */
function askAnswer(a: MatchupAsk, value: string, at: AtMoment): Answer | null {
  const key = `a:${a.id}`;
  if (a.id === "total" && a.line != null) return totalAnswer(key, value, a.line, at, true);
  if (a.player) return starAnswer(key, value, a, at);
  if (a.shape === "side" && a.periods) {
    const side = at.sides.find((s) => s.id === value);
    return side ? partAnswer(key, side, a, at) : null;
  }
  return a.shape === "person" ? leaderAnswer(key, value, a, at) : null;
}

/** The same calls for the night's count (call-view.ts countOf): everyone's answers, and what was right once it's settled at your moment. */
export function yourNights(model: MatchupModel, at: AtMoment): NightCall[] {
  const out: NightCall[] = [];
  const settled = (answers: NightCall["answers"], read: (value: string) => Answer | null) => {
    const states = [...new Set(answers.map((a) => a.answer))].map((v) => [v, read(v)?.state ?? null] as const);
    out.push({ right: states.some(([, s]) => s) ? states.flatMap(([v, s]) => (s === "right" ? [v] : [])) : null, answers });
  };
  for (const g of model.games) {
    if (g.kind !== "call" && g.kind !== "rivalry") continue;
    settled(
      g.picks.map((p) => ({ who: p.userId ?? p.name, name: p.name, you: !!p.userId && p.userId === model.meId, answer: p.side })),
      (v) => { const side = at.sides.find((s) => s.id === v); return side ? teamAnswer("", side, at) : null; }
    );
  }
  for (const a of model.asks) {
    if (!a.game) continue;
    settled(
      a.game.answers.map((x) => ({ who: x.userId ?? x.name, name: x.name, you: !!x.userId && x.userId === model.meId, answer: x.answer })),
      (v) => askAnswer(a, v, at)
    );
  }
  return out;
}

/** The sides you picked to win in any of your games here (the header's white underline). */
export function pickedSides(model: MatchupModel): Set<string> {
  return new Set(model.games.flatMap((g) => (g.you.playing && g.you.pick ? [g.you.pick] : [])));
}

/** Each period's end you've passed at your moment, with its score (lane 6 part 32): the half's break ends the 2nd, the final every
 *  period played. */
export function endsAt(at: Pick<AtMoment, "plays" | "sides" | "period" | "halftime" | "over">): Record<string, number>[] {
  // A period's own end play ends it too (the NHL live test: behind live in the 1st intermission, P1 0:00, its pay waited for the 2nd's
  // faceoff, eighteen minutes on), as a part's answer reads it.
  const n = at.over
    ? Math.max(0, ...at.plays.map((p) => p.period))
    : Math.max(at.period == null ? 0 : at.halftime ? at.period : at.period - 1, ...at.plays.filter((p) => !p.final && endsPeriod(p.kind)).map((p) => p.period));
  return Array.from({ length: Math.max(0, n) }, (_, i) => scoreThrough(at.plays, at.sides, i + 1));
}

/** A squares game's pays at your moment, for a seat behind live on their own clock (`held`: the server's are live's); null live. */
export function squaresMoment(g: Pick<Game, "squares" | "held">, at: AtMoment, league: string): (ReturnType<typeof squaresAtMoment> & { score: Record<string, number>; started: boolean; over: boolean }) | null {
  const v = g.squares;
  if (!v || !g.held) return null;
  // Down the side the board's: the view's side, else the home side (squares.tsx Board's fallback), across the other.
  const down = at.sides.find((s) => s.id === v.rows) ?? at.sides.find((s) => s.home) ?? null;
  const across = at.sides.find((s) => s.id === v.cols) ?? at.sides.find((s) => s !== down) ?? null;
  const sides: [string, string] | null = down && across ? [down.id, across.id] : null;
  return { ...squaresAtMoment(v, { started: at.started, over: at.over, score: at.score, ends: endsAt(at) }, regulationOf(league), sides), score: at.score, started: at.started, over: at.over };
}

/**
 * A squares game in the row (lane 6 part 31): the board's lead at your moment ("On Sam's square · 7–3", "You won the half · 1 point"),
 * never "Nothing scored yet" under a board that says whose square the score is on. Behind live on your own clock the pays are your
 * moment's (lane 6 part 32, the NFL live test's bug 3: a holder on a delay read "–" after his square won the half), and so is the
 * chip's place. The chip keeps the place but for one fact worth the glance: the score on your square ("Yours").
 */
export function squaresWords(g: Pick<Game, "squares" | "me" | "held" | "rows">, at: AtMoment, league: string): { kicker: string; chip: string | null } | null {
  const v = g.squares;
  if (!v) return null;
  const down = at.sides.find((s) => s.id === v.rows) ?? at.sides.find((s) => s.home) ?? null;
  const across = at.sides.find((s) => s.id === v.cols) ?? at.sides.find((s) => s !== down) ?? null;
  const moment = squaresMoment(g, at, league);
  let now: { score: [number, number]; seat: string | null } | null = null;
  if (at.started && !at.over && v.digits && down && across) {
    const score: [number, number] = [at.score[down.id] ?? 0, at.score[across.id] ?? 0];
    now = { score, seat: v.holders[cellOf(v.digits, score[0], score[1])] ?? null };
  }
  const over = at.over;
  const finalLine = over && down && across ? `Final · ${across.short} ${at.score[across.id] ?? 0}, ${down.short} ${at.score[down.id] ?? 0}` : null;
  const first = (name: string) => name.split(/\s+/)[0] ?? name;
  const total = (id: string) => (moment ? (moment.totals[id] ?? 0) : (g.rows.find((r) => r.playerId === id)?.total ?? 0));
  const leader = squaresLeader(g.rows.map((r) => ({ name: r.playerId === g.me ? "You" : first(r.name), points: total(r.playerId) })));
  const seatName = (id: string) => first(g.rows.find((r) => r.playerId === id)?.name ?? "someone");
  const { lead } = squaresLead({ v: moment ? { ...v, pays: moment.pays } : v, me: g.me, picked: v.mine.length, held: false, now, over, begun: at.started, seatName, leader, names: payNames(league), kick: null, finalLine, start: startWord(league) });
  // Your moment's place once anything's paid (the server's would be live's): ranked by points, ties sharing a place.
  let place: string | null = null;
  if (moment && g.me && g.rows.some((r) => total(r.playerId) > 0)) {
    const seats = g.rows.map((r) => ({ name: r.name, place: 1 + g.rows.filter((x) => total(x.playerId) > total(r.playerId)).length, value: total(r.playerId), you: r.playerId === g.me, lives: null, record: null }));
    place = leadWords({ lead: "points-race", seats }).chip;
  }
  return { kicker: lead, chip: now && g.me && now.seat === g.me ? "Yours" : place };
}

/** Your players on this game in a team game (teamAnswers' rule: on either side here). */
const teamHere = (g: Pick<Game, "team">, sides: Side[]) => {
  const here = new Set(sides.map((s) => s.name));
  return g.team.filter((h) => h.team && here.has(h.team));
};

/**
 * A game of yours as it stands at your moment, behind live on your own clock (lane 6 part 33, the NFL live test's bug 3: its chip said
 * "–" and its row "Table hidden" while the game went on for you). A game of picks (a one-game pick, a week's, Pick a few): its table
 * with this game's points taken back out until your clock reaches the final (tableAtMoment), you in it, the lead's words over it, as
 * live said them at that moment. A team game (a lineup, a draft, best ball) is read at your moment by the server (moment-read.ts
 * readsAtMoment, lane 6 part 58), so it isn't held here; until that read is in, or for a viewer who may not read the week, no place
 * but how many of yours are on it, each one's stat line at your moment in the row, at the final too (live's week has the games played
 * since). Squares reads its own (squaresWords).
 */
export function atYourMoment(g: Game, at: Pick<AtMoment, "over" | "sides">, share: Record<string, number> | null = null, race: Record<string, number> | null = null): Game {
  if (g.squares || (!g.held && !share)) return g;
  if (g.held && g.team.length) {
    const n = teamHere(g, at.sides).length;
    return { ...g, lead: { ...g.lead, line: "", chip: n ? `${n} on it` : "None on it", fact: n ? `${n} of yours on it` : "None of yours on it" } };
  }
  const rows = tableAtMoment(g.rows, g.counted, at.over, share).map((r) => ({ ...r, you: !!g.me && r.playerId === g.me }));
  // Head to head (lane 6 part 51): your week so far against this week's opponent at your moment ("Down 2 to Sam", the chip "Down 2"),
  // never a place by this week's points ("4th"); before anything of it counts at your moment, whom you're playing.
  // The week alone (`race`), never the season's totals: right only in a season's first week (lane 6 part 57: three right last week
  // to Jordan's two read "Down 1" while this week was 0 to 2).
  if (g.lead.module === "head-to-head" && g.against && race) {
    const [you, them] = [race[g.me ?? ""] ?? 0, race[g.against.id] ?? 0];
    return { ...g, rows, race, lead: { module: g.lead.module, ...raceAt(you, them, g.against.name.split(" ")[0], Object.values(race).some((n) => n > 0)) }, held: false };
  }
  const words = leadWords({ lead: g.lead.module, seats: rows.map((r) => ({ name: r.name, place: r.place, value: r.total, you: r.you, lives: null, record: null })) });
  const lead = rows.some((r) => r.total) ? { module: g.lead.module, line: words.line, chip: words.chip, fact: words.fact } : { module: g.lead.module, line: "", chip: "–", fact: "" };
  return { ...g, rows, lead, held: false };
}

/**
 * What a game on this matchup alone would give each seat if it ended at your moment, by player id (lane 6 part 33: its chip's place
 * mid-game, live or behind, from everyone's picks): a pick of who wins, its points to each seat on the side ahead (level: nobody); Pick
 * a few, each one's picks among the stat's leaders at your moment, its points each. A week's Pick'em (lane 6 part 34): before the engine
 * has counted the week, the slate's tally over the finals you've seen (`seen`: the shield's test) with this game at your moment
 * (moment-table.ts weekShare); once it has (`counted`), this game's pick alone, as a one-game pick's. Null for any other game, before
 * it's begun at your moment (a week: with no final of it seen either), or Pick a few before a line's read. `rows`: the game's seats (a
 * pick is by account).
 */
export function momentShare(
  m: Pick<MatchupCouchGame, "kind" | "games" | "picks" | "points" | "named"> & Partial<Pick<MatchupCouchGame, "week" | "counted" | "tally" | "totals" | "bank">>,
  rows: { playerId: string; userId: string | null }[],
  at: Pick<AtMoment, "started" | "score" | "lines"> & Partial<Pick<AtMoment, "over">>,
  seen: (id: string) => boolean = () => false,
  event: string | null = null
): Record<string, number> | null {
  if (m.kind === "week" && m.week && event) return weekAtMoment(m.week, m.points ?? 1, m.counted ?? null, event, { started: at.started, score: at.score, over: !!at.over }, seen);
  if (!at.started || m.games !== 1) return null;
  // A Betting pool (lane 6 part 49): what each seat's bets settled at your moment did to its bank, never its top player's pick alone.
  if (m.bank) {
    const banks = banksAt(m.bank, { sides: Object.keys(at.score), score: at.score, over: !!at.over, lines: at.lines });
    return Object.fromEntries(rows.map((r) => [r.playerId, (banks[r.playerId] ?? m.bank!.start) - m.bank!.start]));
  }
  // A sheet of several questions (a Prop sheet: lane 6 part 38): all of them, never its winner's alone (its chip said "Tied 2nd" by
  // the side while the sheet had you 3rd).
  if (m.kind === "pick" && m.tally) {
    const side = m.picks.flatMap((p) => { const r = rows.find((x) => x.userId && x.userId === p.userId); return r ? [{ playerId: r.playerId, side: p.side }] : []; });
    return sheetShareAt({ side: { points: m.points ?? 1, picks: side }, named: m.named, totals: m.totals ?? [] }, at);
  }
  if (m.kind === "pick") {
    const sides = Object.entries(at.score).sort((a, b) => b[1] - a[1]);
    const ahead = sides.length > 1 && sides[0][1] > sides[1][1] ? sides[0][0] : null;
    return Object.fromEntries(rows.map((r) => [r.playerId, ahead && m.picks.some((p) => p.userId && p.userId === r.userId && p.side === ahead) ? (m.points ?? 1) : 0]));
  }
  if (m.named) return namedShareAt(m.named, at.lines);
  return null;
}

/** A head-to-head pick'em's week alone at your moment (moment-table.ts weekRaceAt); null for any other game. */
export function momentRace(
  m: Pick<MatchupCouchGame, "kind" | "points"> & Partial<Pick<MatchupCouchGame, "week">>,
  at: Pick<AtMoment, "started" | "score"> & Partial<Pick<AtMoment, "over">>,
  seen: (id: string) => boolean,
  event: string
): Record<string, number> | null {
  return m.kind === "week" && m.week ? weekRaceAt(m.week, m.points ?? 1, event, { started: at.started, score: at.score, over: !!at.over }, seen) : null;
}

/** Whether a week's final is one you've seen (lane 6 part 34: momentShare's `seen`): its score not held for you, by the shield's test
 *  (useGameScores: hiding scores, a recording, behind on its own clock; holding off holds nothing). */
export function useSeenFinals(): (m: Pick<MatchupCouchGame, "week">) => (id: string) => boolean {
  const score = useGameScores();
  return (m) => (id) => {
    const g = m.week?.games.find((x) => x.id === id);
    return !!g && (g.final || !!g.called) && score({ id: g.id, league: g.league ?? null, at: g.at, state: g.state, final: g.final, called: g.called }).open;
  };
}

/** A game's kicker: its one fact (where you stand against the nearest seat), never its name or the place (the chip has both). With
 *  no gap (everyone level), the lead's own fact ("Tied with Jordan and 2 more"), never "N playing" (lane 6: l6-glance-spec.md). */
export function gameKicker(g: Game, week = false): string {
  // Behind live, a team game says how many of yours are on it (atYourMoment), never "Table hidden" (lane 6 part 33); a week with a
  // game of it hidden, how many (weekHeld).
  if (g.held) return g.lead.fact || "Nothing scored yet";
  // A categories game: your latest week ("Beat Cy · took 8 of 9"), or none played yet.
  if (g.lead.module === "categories") return g.lead.fact || "No week played yet";
  // Head to head: whom you play and how the week stands ("Playing Sam", "Up 1 on Sam"; lane 6 part 51), never "Nobody's right yet".
  if (g.lead.module === "head-to-head" && g.lead.fact) return g.lead.fact;
  // A week of picks counts picks right, not a score (lane 6 part 44: "Nothing scored yet" read as the game's).
  if (!g.rows.some((r) => r.total)) return week ? "Nobody's right yet" : "Nothing scored yet";
  // The lead's own fact first: beside a chip saying the shared place ("Tied 3rd") it names who, never "tied" again (lane 6 part 44:
  // "Tied 3rd" over "Tied with Jordan"; modules.ts tieAfter).
  const gap = g.lead?.fact || gapWords(g) || "";
  return gap ? gap.charAt(0).toUpperCase() + gap.slice(1) : "Nothing scored yet";
}

/** A week's Pick'em with another of its begun games hidden from you (lane 6 part 44): neither a place nor a gap (either would move
 *  when it's shown: game-glance.ts's week rule): the chip "–", the row how many wait ("2 results hidden"), said once. */
export function weekHeld(g: Game, held: number): Game {
  if (held <= 0) return g;
  return { ...g, rows: g.rows.map((r) => ({ ...r, you: false })), lead: { module: g.lead.module, line: "", chip: "–", fact: resultsHidden(held) }, held: true };
}

/** A week whose every game is over at your moment and seen (lane 6 part 44): the row says who won (game-glance.ts weekEndFact). */
export function weekEnded(g: Game, over: boolean): Game {
  if (!over || g.held || !g.rows.some((r) => r.total)) return g;
  // Head to head (lane 6 part 51): the week against your opponent ("You beat Sam · 3 right to 2"), never who topped everyone.
  if (g.lead.module === "head-to-head" && g.against) {
    if (!g.race) return g;
    const [you, them] = [g.race[g.me ?? ""] ?? 0, g.race[g.against.id] ?? 0];
    return { ...g, lead: { module: g.lead.module, ...raceEnd(you, them, g.against.name.split(" ")[0]) } };
  }
  const fact = weekEndFact(g.rows);
  return fact ? { ...g, lead: { ...g.lead, fact } } : g;
}

/** How many of a week's finals other than the one being watched are hidden from you (the shield's test, useGameScores), as the door's
 *  week counts them (week-here.tsx: the game on your screen says "Watching"; a game still on has no result to hide). */
export function useHeldInWeek(): (m: Pick<MatchupCouchGame, "week">, event: string) => number {
  const score = useGameScores();
  return (m, event) =>
    (m.week?.games ?? []).filter((g) => g.id !== event && (g.final || g.state === "post") && !g.called && !score({ id: g.id, league: g.league ?? null, at: g.at, state: g.state, final: g.final, called: g.called }).open).length;
}

function AnswerChip({ a, league, onOpen }: { a: Answer; league: string; onOpen: () => void }) {
  // A player's surname is never cut (the main session, 2026-12-21, from the user: "Huts… #44" on every NHL pick): line 1 the surname
  // alone, a named size down for a long one, the number leading line 2 (game-glance.ts chipLines). A chip of a team or a line keeps
  // its whole words (lane 6 part 30: "BUF to …" at five calls); the chips scroll past the row's room, never cut a name.
  const p = a.person ? chipLines(a.person.name, a.person.number, a.second) : null;
  const label = p ? p.name : (a.chip ?? a.label);
  const second = p ? p.second : a.second;
  return (
    <button type="button" data-wa-answer={a.key} data-wa-answer-state={a.state ?? undefined} aria-label={a.aria} onClick={onOpen} className={`nd-press flex h-11 flex-none items-center gap-1 text-left ${p ? "" : "max-w-[150px]"} ${a.state === "wrong" ? "opacity-55" : ""}`}>
      {a.mark && "team" in a.mark ? (
        <TeamMark abbr={a.mark.team.abbr} color={a.mark.team.color} size="xs" team={`team:${league}:${a.mark.team.id}`} className="!size-6" />
      ) : a.mark ? (
        <Face src={a.mark.photo} name={a.mark.name} aria-hidden alt="" className="size-6 flex-none rounded-full bg-secondary text-[12px]" />
      ) : null}
      <span className="flex min-w-0 flex-col leading-tight">
        <b data-wa-answer-name className={`font-semibold ${p ? `whitespace-nowrap ${p.long ? "text-badge" : "text-detail"}` : "truncate text-[12.5px]"}`}>{label}</b>
        {(second || a.state === "right") && (
          <span className="flex min-w-0 items-center gap-1 text-[12px] tabular-nums text-muted-foreground">
            {a.state === "right" && <Check className="size-3 flex-none text-good" strokeWidth={3} aria-hidden />}
            {a.points && a.state && <span className={`flex-none ${a.points.won ? "font-bold text-good" : ""}`}>{a.points.text}</span>}
            <span className="truncate">{second}</span>
          </span>
        )}
      </span>
    </button>
  );
}

/**
 * Row 2 for a sport: the kicker (the chosen game's name and one fact, or your calls and how many came true), then an answer chip each
 * (about 110 px; the rest scroll), led by Answer while a call waits on you; the door at the end opens the game's cards in the top.
 */
export function SportsYoursRow({ id, kicker, answers, league, waiting, door, onDoor, onOpen, onAnswer }: { id: string; kicker: string; answers: Answer[]; league: string; waiting: { id: string; ask: string } | null; door: string; onDoor: () => void; onOpen: (a: Answer) => void; onAnswer: (id: string) => void }) {
  const items = [
    ...(waiting
      ? [
          <button key="answer" type="button" data-wa-call-answer={waiting.id} onClick={() => onAnswer(waiting.id)} aria-label={`Answer: ${waiting.ask}`} className="nd-press relative flex h-11 flex-none items-center">
            <span className="flex h-8 items-center gap-1.5 rounded-[2px] px-2.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge">
              <i aria-hidden className="size-2 rounded-full bg-chyron-line" />
              Answer
            </span>
          </button>,
        ]
      : []),
    ...answers.map((a) => <AnswerChip key={a.key} a={a} league={league} onOpen={() => onOpen(a)} />),
  ];
  return (
    <div data-wa-row={id} role="tabpanel" aria-label={kicker || door} className={`relative flex items-stretch ${!items.length ? "h-10" : kicker ? "h-[58px]" : "h-[52px]"}`}>
      <div className="flex min-w-0 flex-1 flex-col justify-center pl-3">
        {/* A fact, so sentence case as the show row's kicker (lane 7 part 5: caps are for a short label only; DESIGN.md's type roles). */}
        {kicker && <small className="block truncate text-detail font-medium leading-none text-muted-foreground">{kicker.charAt(0).toUpperCase() + kicker.slice(1)}</small>}
        {items.length > 0 && (
          <div className={`flex ${kicker ? "-mb-1.5 -mt-0.5" : ""} min-w-0 gap-1.5 overflow-x-auto pr-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`} style={{ maskImage: "linear-gradient(to right, #000 calc(100% - 16px), transparent)", WebkitMaskImage: "linear-gradient(to right, #000 calc(100% - 16px), transparent)" }}>
            {items}
          </div>
        )}
      </div>
      <button type="button" data-wa-door={id} aria-label={door} onClick={onDoor} className="nd-press grid w-11 flex-none place-items-center text-muted-foreground">
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** The Yours panel's height held while your games are read (wordless blocks at the chips' and the row's sizes; never a guessed place). */
export function YoursLoading() {
  return (
    <section data-wa-yours-loading aria-busy aria-label="Yours" className="mx-4 flex h-[101px] flex-none flex-col overflow-hidden rounded-[4px] bg-card">
      <span className="flex h-12 flex-none items-center gap-2 px-3">
        <i className="h-8 flex-1 rounded-[2px] bg-secondary" />
        <i className="h-8 w-11 flex-none rounded-[2px] bg-secondary" />
      </span>
      <span className="flex flex-1 items-center gap-2 border-t border-border px-3">
        <i className="h-7 w-[110px] rounded-[2px] bg-secondary" />
        <i className="h-7 w-[110px] rounded-[2px] bg-secondary" />
      </span>
    </section>
  );
}
