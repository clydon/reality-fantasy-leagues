import { asDoing } from "../game/due-words.js";
import { someNamed } from "../game/people-named";
import { num } from "../game/glance";
import { amountOf, leadOf, leadWords, ordinal, placeWords, type LeadWords } from "../game/modules";
import { matchOf, sportMatch, type MatchIn } from "../game/match-words";
import type { GameView } from "../game/game-view";
import { bracketGlance } from "./bracket-words";
import { surname } from "./matchup-game";
import { satWords, totalSaid, type Asked } from "./play-name";
import { payNames } from "./squares-view";
import { callAt } from "./call-settle";
import { LEADER_STATS, partOfAsk } from "./game-asks";
import type { MatchupGame } from "./matchup-game";

// A sports game's words at the glance size (lane 6 of the game-type plan: docs/PLAN-game-types.md; the catalog's `slate`, `live-line`
// and `answers`; docs/design-round/l6-glance-spec.md): what the league's Games tab, Home's Games sheet and sports rows and the watch
// along say of a game of yours, in the composer's one grammar (modules.ts `leadWords`: "Tied 2nd · 1 point behind Jordan"; its end
// words: "You won", "You and Riley tied for 1st", "Jordan won · you were 2nd"). Three shapes by what the game is played on:
//   call    one game, your side on it (a Call it, a one-game Pick'em): your team before kickoff, how it stands at your moment, Right
//           or Wrong at the final
//   week    a week of games, a pick each (a week's Pick'em): picked before the first lock, then right of settled, your place once
//           nothing you've seen is held, the end grammar when the week is over
//   place   a game by place only (a draft, squares): your place and the gap; a categories game (lane 6 S4) in categories, never
//           points: head to head your place and your latest week ("2nd · beat Cy · took 8 of 9"), roto in roto points
// Nothing here says a result built from a game the viewer holds (the spoiler shield: sports are held by default): a held game is
// "game score hidden", live or final alike (the glance's one shield word: l6-glance-first-view.md; the cold read took a bare "score
// hidden" for its own points, and "score" beside "results" on Home looked like two states: the main session, 2026-12-20), and a week says neither a tally nor a
// place while any begun game of it is hidden (a place from the seen games alone would jump when an earlier one is shown). Pure: no React, no fetching; tests/sports-game-glance.test.js.

export type GlanceShape = "call" | "week" | "place";
/** "counted": one of several whose stats add up (Pick a few), worth what they did, nobody right or wrong. */
export type PickOutcome = "right" | "wrong" | "off" | "waiting" | "counted";

export interface GlanceGame {
  id: string;
  final: boolean;
  /** Under way at the viewer's moment (begun, not final). */
  live?: boolean;
  /** Begun, and by the clock alone it may still be being played: all that's ever said of one that's held (an end known otherwise would tell it). */
  mayBeOn?: boolean;
  /** Away first, as the league lists them; a side's score once final (or live, where the caller has it and the viewer shows it). */
  sides: { id: string; short: string; score: number | null; winner?: boolean | null }[];
  /** While it's on: each period's end passed, each side's score then (call-settle.ts endsOf), so a part's call is settled at its end. */
  ends?: Record<string, number>[];
  /** While it's on and shown: everyone's yards so far, a leaders' category each (their matchup's: matchup-game.ts), by the provider's
   *  id and by full name in lower case. */
  yards?: MatchupGame["yards"];
}

/** A categories game's facts (lane 6 S4; results.ts catsOf): how many categories; head to head's latest week of yours (null before
 *  one; `against` a name, null where you played the others' middle) and everyone's record in them, best first. */
export interface GlanceCats {
  by: "categories" | "matchups" | "roto";
  n: number;
  week?: { episode: number; against: string | null; median: boolean; won: number; lost: number; tied: number } | null;
  /** This week as it stands, while its games are on (lane 6 part 42: categories-view.ts nowFor; its lines so far, never guessed). */
  now?: { episode: number; against: string | null; median: boolean; won: number; lost: number; tied: number } | null;
  records?: { name: string; place: number; wins: number; losses: number; ties: number; you: boolean; champion?: boolean }[];
  /** The season's last week with nothing after it (lane 6 part 45: categories-view.ts seasonStake): the fewest categories you must take
   *  this week to finish 1st whatever happens (0: you have), or null and who must slip for you to (by name). Absent in any other week. */
  stake?: { need: number | null; slip: string[] };
}

/** The final week's stake in words (lane 6 part 45; the door's "Final week:" line): what taking how many does, said plainly. */
export function stakeWords(stake: { need: number | null; slip: string[] }, n: number): string {
  if (stake.need === 0) return "You've won the season, whatever happens";
  if (stake.need !== null) return `Take ${stake.need === n ? `all ${n}` : `${stake.need} of ${n}`} and you win the season`;
  if (!stake.slip.length) return "1st is out of reach";
  const who = stake.slip.map(first);
  // "It" read as this week (lane 6 part 64's critique): the season, by name.
  return `You win the season only if ${someNamed(who)} ${who.length > 1 ? "slip" : "slips"}`;
}

/** The same for a row, before the week begins (part 63): "final week: take 8 of 9 to win". */
export function stakeShort(stake: { need: number | null; slip: string[] }, n: number): string {
  if (stake.need === 0) return "you've won the season";
  if (stake.need !== null) return `final week: take ${stake.need === n ? `all ${n}` : `${stake.need} of ${n}`} to win`;
  return stake.slip.length ? `final week: you need ${someNamed(stake.slip.map(first))} to slip too` : "1st is out of reach";
}

/** Head to head by points as your seat stands (lane 6 part 47; results.ts, watch-yours.tsx): whom you play next and in which round, out
 *  of the playoffs or not (match-words.ts matchOf), your week as it's played (each side's points so far: GameView.weekLive), your last
 *  result and everyone's record, so a glance says the matchup ("Ann · up 1.9", "The championship · Ann next"), never a points race. */
export interface GlanceMatch {
  match: MatchIn | null;
  live: { you: number; them: number } | null;
  result: "win" | "loss" | "tie" | null;
  seats: { name: string; place: number; you: boolean; record: { wins: number; losses: number; ties: number } | null }[];
  /** Lane 6 part 52: the next matchup's week, and its games once the read knows them (results.ts resultFrom), so a season's weeks
   *  played before it never read as this week under way. */
  episode?: number | null;
  games?: string[];
}

/** A head to head season's glance in the head-to-head module's words (modules.ts leadWords, the shows' grammar): live "Ann · up 1.9"
 *  under the chip "Up 1.9"; between weeks "2nd · Ann next", the last result on the chip; "Out of the playoffs". A sport's last round is
 *  the championship (the matchup sheet's word), never "Final", which reads as a game's final. */
export function matchLead(m: GlanceMatch, o: { on?: boolean } = {}): LeadWords {
  const match = sportMatch(m.match);
  const words = leadWords({
    lead: "head-to-head",
    parts: ["week", "weeks"],
    seats: m.seats.map((s) => ({ name: s.name, place: s.place, value: s.record ? s.record.wins + s.record.ties / 2 : 0, you: s.you, lives: null, record: s.record })),
    next: match?.next ?? null,
    result: m.result,
    match,
  });
  // While it's played: the chip keeps your place (the chip column asks one question down every row) and the words say the matchup and
  // its round, one line on every view ("The championship · up 1.9 on Ann"; the module's "Up 1.9" chip read "UP1.9" in the chip's caps).
  // No week decided yet for anyone (the season's first week): no place to keep, so the chip is the race ("Up 1", "Level"), never
  // "Tied 1st" or a place by points (lane 6 part 51: a head-to-head pick'em's chip said "4th" with everyone 0-0); with no race read
  // here either, "–" and whom you play ("Playing Sam" while the week is on, `o.on`; else "Sam next").
  const played = m.seats.some((s) => s.record && s.record.wins + s.record.losses + s.record.ties > 0);
  if (!played && !m.live && match?.next && !match.round) {
    const line = o.on ? `Playing ${match.next.split(" ")[0]}` : `${match.next.split(" ")[0]} next`;
    return { ...words, chip: "–", line, fact: line };
  }
  if (!match?.next || !m.live) return words;
  const d = Math.round((m.live.you - m.live.them) * 10) / 10;
  const who = match.next.split(" ")[0];
  const how = raceWords(m.live.you, m.live.them, who);
  const line = match.round ? `${match.round} · ${how.charAt(0).toLowerCase()}${how.slice(1)}` : how;
  // On the watch along of a playoff game the chip is the race too (lane 6 part 58's critique: a big "1st", the season's place, over
  // "The championship · down 1.9 to Bo" read as winning it).
  return { ...words, line, fact: line, ...(played && !(o.on && match.round) ? {} : { chip: d > 0 ? `Up ${num(d)}` : d < 0 ? `Down ${num(-d)}` : "Level" }) };
}

/** Your week against your opponent's as it's played, one grammar for points and picks (lane 6 parts 47 and 51): "Up 1.9 on Ann",
 *  "Down 1 to Sam", "Level with Sam". */
export function raceWords(you: number, them: number, who: string): string {
  const d = Math.round((you - them) * 10) / 10;
  return d > 0 ? `Up ${num(d)} on ${who}` : d < 0 ? `Down ${num(-d)} to ${who}` : `Level with ${who}`;
}

/** Head to head's week at your moment on the watch along (lane 6 part 51): the race against this week's opponent once anything of it
 *  counts ("Down 2 to Sam", the chip "Down 2"), whom you're playing before ("Playing Sam", "–"); never a place by the week's points. */
export function raceAt(you: number, them: number, who: string, counts: boolean): { line: string; chip: string; fact: string } {
  if (!counts) return { line: `Playing ${who}`, chip: "–", fact: `Playing ${who}` };
  const d = Math.round((you - them) * 10) / 10;
  const line = raceWords(you, them, who);
  return { line, chip: d > 0 ? `Up ${num(d)}` : d < 0 ? `Down ${num(-d)}` : "Level", fact: line };
}

/** Head to head's week once it's over at your moment (lane 6 part 51): the result against your opponent and the count it's read from
 *  ("You beat Sam · 3 right to 2", "Sam beat you", "You and Sam tied"), the chip the result. `points`: a lineup's ("76.6 to 64.7"). */
export function raceEnd(you: number, them: number, who: string, points = false): { line: string; chip: string; fact: string } {
  const line = `${you > them ? `You beat ${who}` : you < them ? `${who} beat you` : `You and ${who} tied`} · ${num(you)}${points ? "" : " right"} to ${num(them)}`;
  return { line, chip: you > them ? "Won" : you < them ? "Lost" : "Tied", fact: line };
}

/** Whom you play in the week a game is in (lane 6 part 54): its week's matchup on your schedule, else your next. A week already decided
 *  is watched against its own opponent: after Week 12's results, a Week 12 game on the watch along said "Down 1 to Jordan", Week 13's
 *  opponent, over Week 12's picks. A bye's week has none (null). */
export function weekOpponent(m: { next: { episode: number; opponent: string | null } | null; schedule?: { episode: number; opponent: string | null }[] } | null | undefined, episode: number | null): string | null {
  if (!m) return null;
  const w = episode == null ? null : (m.schedule ?? []).find((x) => x.episode === episode);
  return w ? w.opponent : (m.next?.opponent ?? null);
}

/** What one settled game did to a head-to-head pick'em's race (lane 6 part 54, the main session: "Wrong" didn't say who it cost):
 *  "You +1", "Sam +1", "Both +1", "Neither". A missed pick is a pick that didn't come true. */
export function swingWords(mine: boolean, theirs: boolean, who: string): string {
  return mine && theirs ? "Both +1" : mine ? "You +1" : theirs ? `${who} +1` : "Neither";
}

/** Before any head-to-head week is decided (lane 6 part 54): no record to say, so when it starts, the first week's last game's day as
 *  hide.ts dayOf says it ("Your record starts when Week 12 ends, Mon"; "ends today", "ends tomorrow"), never "No week decided yet" over
 *  the week's race. No day known, the week alone. `ended`: its games are over but no week decided at your mark (held), so it starts
 *  with that week's results ("Your record starts with Week 12's results"), never a day gone by. */
export function recordStarts(week: string, day: string | null, ended = false): string {
  if (ended) return `Your record starts with ${week}'s results`;
  const at = !day ? "" : day === "Today" || day === "Tomorrow" ? ` ${day.toLowerCase()}` : `, ${day}`;
  return `Your record starts when ${week} ends${at}`;
}

/** Head to head on a week's picks (lane 6 part 51, the gallery's Head-to-head pick'em: every game picked each week, the most right
 *  wins the week against one of the couch). Before the week begins, your picks stay the row's move and it names whom you play ("All 7
 *  picked · against Sam"); a begun game held here, only how many wait (weekWords: the race would move when it's shown); once a pick
 *  has settled, the race ("Up 1 on Sam", results.ts match.live: right picks so far, a seat each); begun with none settled, whom you're
 *  playing. The chip keeps the place by record once anyone has one (matchLead). */
function pickMatchWords(x: SportGlanceIn, m: GlanceMatch): SportGlance | null {
  const w = weekWords(x);
  const who = m.match?.next?.split(" ")[0] ?? null;
  if (!w || !who || m.match?.out) return w;
  // This week's games alone (lane 6 part 52: between weeks, last week's finals read "Playing Jordan · under way").
  const week = m.games ? x.games.filter((g) => m.games!.includes(g.id)) : x.games;
  const begun = week.some((g) => g.final || g.live);
  if (begun && week.some((g) => (g.final || g.live) && x.held(g.id))) return w;
  // Between weeks, once a week is decided: the season's matchup words ("2nd · Jordan next"); the next week's picks are the row's move.
  if (!begun && m.seats.some((s) => s.record && s.record.wins + s.record.losses + s.record.ties > 0)) return { shape: "week", ...matchLead(m) };
  if (!begun) {
    const line = `${w.line} · against ${who}`;
    return { ...w, line, fact: line, watcher: line };
  }
  const lead = matchLead(m);
  if (m.live) return { shape: "week", ...lead };
  const line = `Playing ${who} · under way`;
  return { shape: "week", ...lead, line, fact: line };
}

/** Head to head by points as the seat stands (lane 6 part 47): its view's matchup for the glance (results.ts, watch-yours.tsx).
 *  `held` (lane 6 part 48: a seat holding this week's scores, or behind live on its own clock): the matchup and the season through
 *  its mark, which are its own ("Out of the playoffs", the round, each side's record), never the week's points so far. */
export function matchNow(g: Pick<GameView, "matchups" | "weekLive" | "playerId">, table: GameView["table"], held = false): GlanceMatch {
  const name = (id: string) => table.find((r) => r.playerId === id)?.name ?? null;
  const match = matchOf(g.matchups, g.playerId ?? null, name);
  const lv = !held && g.weekLive && g.matchups?.next && g.weekLive.episode === g.matchups.next.episode ? g.weekLive : null;
  return {
    match,
    live: lv ? { you: lv.you, them: lv.them ?? 0 } : null,
    result: g.matchups?.last?.result ?? null,
    episode: g.matchups?.next?.episode ?? null,
    seats: table.map((r) => ({ name: r.name, place: r.place, you: !!r.you, record: r.record ? { wins: r.record.wins, losses: r.record.losses, ties: r.record.ties } : null })),
  };
}

/** The starters still to kick off in a week being played, each side's ("you have 2 players left, Bo 1", "1 player left each"); null while anyone's playing, with
 *  nobody left, or without the two lineups. */
export function leftToPlay(live: NonNullable<GameView["weekLive"]>, mine: string[] | null, who: string | null): string | null {
  if (!mine || !who) return null;
  const all = Object.entries(live.players);
  if (all.some(([, p]) => p.state === "live")) return null;
  const pre = (yours: boolean) => all.filter(([id, p]) => p.state === "pre" && mine.includes(id) === yours).length;
  const [you, them] = [pre(true), pre(false) + (live.theirsHidden ?? 0)];
  const players = (n: number) => `${n} ${n === 1 ? "player" : "players"} left`;
  if (you && them) return you === them ? `${players(you)} each` : `you have ${players(you)}, ${who} ${them}`;
  return you ? `you have ${players(you)}` : them ? `${who} has ${players(them)}` : null;
}

/** Head to head by points on the watch along, in the week of the game you're watching (lane 6 part 58): the matchup as it's played
 *  ("Up 11.9 on Bo"), and once that week is decided as far as the view goes, its result ("You beat Bo · 76.6 to 64.7"), never next
 *  week's opponent over the final you've just watched. */
export function matchHere(g: Pick<GameView, "matchups" | "weekLive" | "playerId"> & Partial<Pick<GameView, "lineup">>, table: GameView["table"], episode: number | null): LeadWords {
  const race = matchLead(matchNow(g, table), { on: true });
  // Between the week's games (nobody of either side on): who can still change it (part 59: "Up 11.9 on Bo" at a title game's final said
  // nothing of the starters still to play).
  const next = g.matchups?.next;
  const left = g.weekLive && next && g.weekLive.episode === next.episode ? leftToPlay(g.weekLive, g.lineup?.episode === next.episode ? g.lineup.starters : null, table.find((r) => r.playerId === next.opponent)?.name.split(" ")[0] ?? null) : null;
  // A title game's chip is the race already ("Up 11.9"), so its one short line beside it says the round and who's left.
  const round = next?.round != null && /^(Up|Down|Level)/.test(race.chip) ? race.line.split(" · ")[0] : null;
  const now = left ? { ...race, line: `${race.line} · ${left}`, fact: `${round ?? race.fact} · ${left}` } : race;
  const l = g.matchups?.last;
  const who = l?.opponent ? table.find((r) => r.playerId === l.opponent)?.name.split(" ")[0] : null;
  if (!l || !who || episode === null || l.episode !== episode || l.points == null || l.against == null) return now;
  return { ...now, ...raceEnd(l.points, l.against, who, !g.matchups!.right) };
}

/** A squares game's facts (lane 6 S5; results.ts): how many squares are yours, and whether the digits are drawn (the lock). */
export interface GlanceSquares {
  mine: number;
  drawn: boolean;
  /** Once drawn: the side whose last digit picks the row (null: the home side's), the digits, each square's holder ("you" for yours). */
  board?: { rows: string | null; digits: { rows: number[][]; cols: number[][] }; holders: Record<string, string> };
  /** Each pay settled through your mark: when, its points, whose ("you", a first name, null for nobody's), the digits away first. */
  paid?: { at: number | "half" | "final"; points: number; who: string | null; digits: string }[];
}

/** A bracket (lane 6 part 24, S8; results.ts): your champion and how your picks stand on the draw as it's been played. */
export interface GlanceBracket {
  champion: string | null;
  right: number;
  decided: number;
  out: boolean;
  over: boolean;
}

export interface SportGlanceIn {
  /** Its games, in the order they start. */
  events: string[];
  games: GlanceGame[];
  /** Your answers: what you named on which game. */
  picks: { answer: string; event: string | null; mine: string | null; outcome: PickOutcome; q?: string; line?: number | null; asked?: Asked; name?: string | null; number?: string | null; last?: string | null; stat?: string; of?: string; sat?: string[]; /** One of several whose stats add up (Pick a few): what they were worth, nobody right or wrong. */ sum?: boolean; points?: number | null }[];
  /** A game of questions (picks); a draft or squares is by place only. */
  asks: boolean;
  over: boolean;
  players: number;
  you: { points: number; place: number | null };
  /** Everyone's total and place; `weeks`, each one's weeks won where the game is won by them (lane 6 part 50). */
  seats?: { name: string; points: number; place: number; you: boolean; weeks?: number }[];
  winners: { name: string; you: boolean }[];
  /** Whether the viewer holds a game's score (the shield; a game not yet started is never held). */
  held: (event: string) => boolean;
  cats?: GlanceCats;
  squares?: GlanceSquares;
  bracket?: GlanceBracket;
  /** A Betting pool (lane 6 part 49): its start and your bets; its words are your bank's (bankGlance). */
  bank?: GlanceBank;
  /** Head to head by points (lane 6 part 47): the matchup as your seat stands; its words lead while the season's on and nothing of it is
   *  held on this phone. */
  match?: GlanceMatch;
  /** Head to head by points: the latest week of yours its standing is read through (results' `h2h.episode`); a categories game's is
   *  `cats.week`. */
  week?: number | null;
  /** The sport's start in its own word (make-game.ts startWord: "tip-off"), for squares' lock ("6 squares · digits at tip-off"). */
  start?: string;
  /** The league ("football/nfl"), for squares' pays in its own periods ("the half", "the 3rd inning"); none, a period's word. */
  league?: string | null;
}

export interface SportGlance extends LeadWords {
  shape: GlanceShape;
  /** The words say a settled result the viewer has seen (a view may colour Right green, Wrong red). */
  outcome?: "right" | "wrong" | null;
  /** Squares: how many are yours ("22 squares"), for a matchup's row beside picks while the score is on someone else's square. */
  mine?: string;
  /** Several picks on one question (Pick a few's three): how many, and how many came right once they're settled as far as you've seen
   *  (null till then), so a matchup's row counts each ("7 picks", "4 of 7 right"), not the game as one. */
  count?: { picks: number; right: number | null };
  /** Settled with no winner (a tie, a half tied, called off): it doesn't count, so a matchup's row counts it neither right nor to go
   *  (lane 6 part 41: a tied 1st half read "3 of 4 right · 1 to go" under FINAL). */
  noContest?: boolean;
}

/** What a game is played on: one game with your side on it, a week of games, or places only. */
export function shapeOf(x: Pick<SportGlanceIn, "events" | "picks" | "asks">): GlanceShape {
  if (!x.asks) return "place";
  if (x.events.length <= 1) return "call";
  return "week";
}

const teamOf = (g: GlanceGame | undefined, id: string | null) => g?.sides.find((s) => s.id === id)?.short ?? null;
const score = (g: GlanceGame, firstId: string) => {
  const a = g.sides.find((s) => s.id === firstId);
  const b = g.sides.find((s) => s.id !== firstId);
  return a?.score != null && b?.score != null ? `${a.score}–${b.score}` : null;
};
const same = (line: string): SportGlance => ({ shape: "call", line, chip: line, watcher: line, fact: line });
/** A question about the whole game's winner (not a part's, a stat's or the total: game-asks.ts ids "part.", "most.", "line.", "total"). */
const wholeGame = (q: string | undefined) => !q || !/^(part\.|most\.|line\.|total)/.test(q);
/** Your answer as its button said it: a team, "Over 41.5", "Yes", a person. */
function answerOf(p: SportGlanceIn["picks"][number], g: GlanceGame | undefined): string | null {
  const team = teamOf(g, p.mine);
  if (team) return team;
  // An athlete by surname and number (the app's rule; lane 6 part 56: a person's pick carries both now), the roster's last name where it has one.
  if (p.name) return athleteWords(p.name, p.number, p.last);
  if (p.mine === "over" || p.mine === "under") return totalSaid(p.mine, p.line ?? null, p.asked);
  if (p.mine === "yes" || p.mine === "no") return p.mine === "yes" ? "Yes" : "No";
  return null;
}

/** The winner of a shown final and by how much ("Eagles won by 7"), "Tied 20–20", or null. */
function finalWords(g: GlanceGame): string | null {
  const [a, b] = g.sides;
  if (a?.score == null || b?.score == null) return null;
  if (a.score === b.score) return `Tied ${a.score}–${b.score}`;
  const [w, l] = a.score > b.score ? [a, b] : [b, a];
  return `${w.short} won by ${w.score! - l.score!}`;
}

/**
 * A one-game pick you didn't make before kickoff (rule 2, lane 6 part 19: it locked at kickoff for everyone, so a pick missed then is
 * no pick): "No pick" once the game has begun, never "Live now" (it read as a door still open), with the result once you've seen it
 * ("No pick · Eagles won by 7"); held, "No pick · game score hidden". Before kickoff, null: the move says it.
 */
function missed(x: SportGlanceIn, g: GlanceGame | undefined): SportGlance | null {
  if (!g || !(g.final || g.live)) return null;
  const done = g.final && !x.held(g.id) ? finalWords(g) : null;
  const line = x.held(g.id) ? "No pick · game score hidden" : done ? `No pick · ${done}` : "No pick";
  return { ...same(line), chip: "No pick" };
}

/** A one-game pick: your side, then how it stands at your moment, then the result. Null with no pick of yours before kickoff (the move
 *  says it); after it, "No pick" (missed). */
function callWords(x: SportGlanceIn): SportGlance | null {
  const several = x.picks.filter((p) => p.answer === "person" && p.mine);
  if (several.length > 1 && new Set(several.map((p) => p.q)).size === 1) return severalWords(x, several);
  const pick = x.picks.find((p) => p.answer === "side" && p.mine) ?? x.picks.find((p) => p.mine) ?? null;
  const event = pick?.event ?? x.events[0] ?? null;
  const g = x.games.find((y) => y.id === event);
  const team = pick ? answerOf(pick, g) : null;
  if (!pick) return missed(x, g);
  if (!team) return null;
  const side = pick.answer === "side" && wholeGame(pick.q) && !!teamOf(g, pick.mine);
  const yours = `Your pick: ${team}`;
  const begun = !!g && (g.final || !!g.live);
  if (!g || !begun) return { ...same(yours), chip: team };
  if (event && x.held(event)) return { ...same(`${yours} · game score hidden`), chip: team };
  if (g.final) {
    const winner = g.sides.find((s) => s.winner) ?? (g.sides[0]?.score != null && g.sides[1]?.score != null ? [...g.sides].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0] : null);
    const tied = g.sides.length === 2 && g.sides[0].score != null && g.sides[0].score === g.sides[1].score;
    if (!side) {
      // A part's winner, the total, a stat's leader: right or wrong with what you said (the matchup's head has the score), as yours:
      // "You were wrong · 44 or fewer" read as the answer (lane 6 part 59's critique), as "You were wrong · Bills won" is.
      if (pick.outcome === "right" || pick.outcome === "wrong") return { ...same(`${pick.outcome === "right" ? "Right" : "Wrong"} · you said ${team}`), chip: pick.outcome === "right" ? "Right" : "Wrong", outcome: pick.outcome };
      // A player it names never got in (lane 6 part 63): called off, and who.
      if (pick.outcome === "off" && pick.sat) return { ...same(`Called off · ${satWords(pick.sat)}`), chip: "Off", outcome: null, noContest: true };
      // A part with no winner (its half tied) or called off: it doesn't count (lane 6 part 41).
      if (pick.outcome === "off") return { ...same("No winner · it doesn't count"), chip: "Off", outcome: null, noContest: true };
      return { ...same(`${yours} · final`), chip: team };
    }
    if (pick.outcome === "off" || tied) {
      const line = tied ? `Tied ${score(g, g.sides[0].id)} · no winner` : "Called off · it doesn't count";
      return { ...same(line), chip: tied ? "Tied" : "Off", outcome: null, noContest: true };
    }
    const right = pick.outcome === "right" ? true : pick.outcome === "wrong" ? false : winner ? winner.id === pick.mine : null;
    const loser = winner ? g.sides.find((s) => s.id !== winner.id) : null;
    const by = winner?.score != null && loser?.score != null ? winner.score - loser.score : null;
    const result = winner ? `${winner.short} won${by ? ` by ${by}` : ""}` : "Final";
    if (right == null) return { ...same(`${yours} · ${result}`), chip: team };
    return { ...same(`You were ${right ? "right" : "wrong"} · ${result}`), chip: right ? "Right" : "Wrong", outcome: right ? "right" : "wrong" };
  }
  // Under way and shown: how your side stands, where the caller has the live score.
  if (!side) {
    // A player's number: theirs so far, as the matchup says it ("Your pick: Allen #17 · 187 yds so far"; lane 6 part 62). Never settled
    // before the final: yards can go back.
    const now = yardsOf(pick, g);
    if (now !== null) return { ...same(`${yours} · ${now.toLocaleString("en-US")} yds so far`), chip: team };
    // Settled before the final (lane 6 part 60: the 1st half's call said "under way" in the 3rd quarter, an Over past its line "so far"),
    // by the watch along's and the bell's rule (call-settle.ts), in the words the final keeps.
    const early = settledNow(pick, g, x.league ?? null);
    if (early === "off") return { ...same("No winner · it doesn't count"), chip: "Off", outcome: null, noContest: true };
    if (early) return { ...same(`${early === "right" ? "Right" : "Wrong"} · you said ${team}`), chip: early === "right" ? "Right" : "Wrong", outcome: early };
    // The total's running points (lane 6 part 6, the check: "under way" after Show said nothing): "Over 41.5 · 31 so far".
    const total = pick.q === "total" ? callStanding({ answer: "overUnder", mine: pick.mine ?? "", label: team, sides: g.sides }) : null;
    return { ...same(total ?? `${yours} · under way`), chip: team };
  }
  const mine = g.sides.find((s) => s.id === pick.mine);
  const line = callStanding({ answer: "side", mine: pick.mine ?? "", label: team, sides: g.sides });
  if (!line || mine?.score == null) return { ...same(`${yours} · under way`), chip: team };
  const d = mine.score - (g.sides.find((s) => s.id !== pick.mine)?.score ?? 0);
  return { ...same(line), chip: d > 0 ? "Winning" : d < 0 ? "Losing" : "Tied" };
}

/** The yards so far of the player a pick is about, where the caller has the game's box; 0 for one not in it yet, as his matchup says. */
function yardsOf(pick: SportGlanceIn["picks"][number], g: GlanceGame): number | null {
  const key = LEADER_STATS.find((c) => c.stat === pick.stat)?.key;
  if (!key || !pick.of || !g.yards || !Object.keys(g.yards).length) return null;
  return g.yards[key]?.[pick.of.replace(/^[a-z]+:/, "").toLowerCase()] ?? 0;
}

/** A part's call or a total settled while its game is on, from the score the caller has; null while it isn't, or can't be read. */
function settledNow(pick: SportGlanceIn["picks"][number], g: GlanceGame, league: string | null): "right" | "wrong" | "off" | null {
  if (!pick.mine || g.sides.length !== 2 || g.sides.some((s) => s.score == null)) return null;
  const at = { sides: g.sides.map((s) => s.id), score: Object.fromEntries(g.sides.map((s) => [s.id, s.score!])), ends: g.ends ?? [], over: false };
  if (pick.q === "total" && pick.answer === "overUnder" && pick.line != null) return callAt({ line: pick.line, mine: pick.mine }, at).state;
  const part = league && pick.answer === "side" ? partOfAsk(league, pick.q) : null;
  return part ? callAt({ part, mine: pick.mine }, at).state : null;
}

/** A game of several questions on one game (a Prop sheet: who wins, the top passer, the total; lane 6 part 38), as the answers glance
 *  says it (the catalog's answers G: "4 of 6 right · 2 waiting"): before anything's settled as far as you've seen, your calls in ("Your
 *  3 calls in", "2 of 3 calls in", "No calls"); then right of settled and what's still waiting ("2 of 3 right", "1 of 2 right · 1
 *  waiting"). `seen`: the settled count is yours to see (your own clock reached the final, the score not held); else the settled are
 *  still waiting to you. A question called off counts neither way (matchup-couch.ts tallyOf leaves it out). */
export function tallyWords(t: { asked: number; answered: number; settled: number; right: number }, seen: boolean): string {
  const settled = seen ? Math.min(t.settled, t.answered) : 0;
  if (!t.answered) return "No calls";
  if (!settled) return t.answered >= t.asked ? `Your ${t.answered} calls in` : `${t.answered} of ${t.asked} calls in`;
  const waiting = t.answered - settled;
  return `${Math.min(t.right, settled)} of ${settled} right${waiting ? ` · ${waiting} waiting` : ""}`;
}

/** How a call stands while its game is on and its score is yours to see, one way everywhere (the glance's row, the game's page: lane 6
 *  part 37): a side, "You're winning · PHI up 4", "You're losing · NYJ up 4", "Tied at 7"; the total, "Your pick: Over 41.5 · 10 so
 *  far". `label`: your pick as it's said (the side's, "Over 41.5"). Null where the score isn't read. */
export function callStanding(p: { answer: "side" | "overUnder"; mine: string; label: string; sides: { id: string; short: string; score?: number | null }[] }): string | null {
  const [a, b] = p.sides;
  if (a?.score == null || b?.score == null) return null;
  if (p.answer === "overUnder") return `Your pick: ${p.label} · ${a.score + b.score} so far`;
  const mine = p.sides.find((s) => s.id === p.mine);
  const them = p.sides.find((s) => s.id !== p.mine);
  if (mine?.score == null || them?.score == null) return null;
  const d = mine.score - them.score;
  return d > 0 ? `You're winning · ${p.label} up ${d}` : d < 0 ? `You're losing · ${them.short} up ${-d}` : `Tied at ${mine.score}`;
}

/** Where your pick counted, when you're in several games on this one: " in each game", or how many of them had it (lane 6 part 62: "+1 in
 *  each game" over a Who wins with the other side picked, its own row saying 0 points). */
export function calledSaid(picks: (string | null)[], side: string | null): string {
  const had = picks.filter((p) => p && p === side).length;
  return picks.length < 2 ? "" : had === picks.length ? " in each game" : ` in ${had} of your ${picks.length} games`;
}

/** Several people named on one question (Pick a few, lane 6 part 23): your picks by surname before it begins ("Your picks: Kelce,
 *  Cook, Shakir"), how many while it's on or hidden ("3 picks · under way", "3 picks · game score hidden"), and once each is settled
 *  as far as you've seen, how many were right and who ("1 of 3 right · Kelce"). */
function severalWords(x: SportGlanceIn, ps: SportGlanceIn["picks"]): SportGlance {
  const g = x.games.find((y) => y.id === x.events[0]);
  const n = ps.length;
  const picks = `${n} picks`;
  const count = { picks: n, right: null };
  const said = (p: SportGlanceIn["picks"][number]) => (p.name ? athleteWords(p.name, p.number, p.last) : "?");
  if (!g || !(g.final || g.live)) return { ...same(`Your picks: ${ps.map(said).join(", ")}`), chip: picks, count };
  if (x.held(g.id)) return { ...same(`${picks} · game score hidden`), chip: picks, count };
  if (ps.some((p) => p.outcome === "waiting")) return { ...same(`${picks} · ${g.final ? "settling" : "under way"}`), chip: picks, count };
  // What they did added up (Pick a few since 2026-12-25): your total, and the one of yours who did the most.
  if (ps.some((p) => p.sum)) {
    if (ps.every((p) => p.outcome === "off")) return { ...same("The game wasn't played · it doesn't count"), chip: "Off", outcome: null, noContest: true };
    const total = Math.round(ps.reduce((t, p) => t + (p.points ?? 0), 0) * 100) / 100;
    const best = [...ps].sort((a, b) => (b.points ?? 0) - (a.points ?? 0))[0];
    return { ...same(`${num(total)} points${best?.points && best.name ? ` · ${said(best)} ${num(best.points)}` : ""}`), chip: num(total), outcome: null, noContest: true };
  }
  const right = ps.filter((p) => p.outcome === "right");
  const line = `${right.length} of ${n} right${right.length ? ` · ${right.filter((p) => p.name).map(said).join(", ")}` : ""}`;
  return { ...same(line), chip: `${right.length} of ${n}`, outcome: right.length ? "right" : "wrong", count: { picks: n, right: right.length } };
}

/** A Betting pool's bets (lane 6 part 49): how many, and what's on them. */
export interface GlanceBank {
  start: number;
  bets: number;
  staked: number;
}

/**
 * A Betting pool's row (lane 6 part 49, the bank module's G: "Bank 640 · 2 bets open"): your bank, never one of your bets as if it were
 * the game's pick ("Your pick: Under 47.5", "You were wrong · Under 47.5"). Before and while it's on, your bets and what's riding
 * ("3 bets · 250 riding": every bet settles at the final, so nothing's won till then); held, the shield's words; at a final you've seen,
 * your bank and place ("Bank 550 · up 50 · tied 2nd"; one played alone has nobody to be placed against, and is settled once every bet
 * says how it went). No bets before the start: null (the row's move says it); after, "No bets".
 */
export function bankGlance(x: SportGlanceIn, b: GlanceBank): SportGlance | null {
  const g = x.games.find((y) => y.id === x.events[0]);
  const begun = !!g && (g.final || !!g.live);
  const n = (v: number) => Math.round(v).toLocaleString("en-US");
  const line = (words: string, chip: string): SportGlance => ({ shape: "call", line: words, chip, watcher: words, fact: words });
  if (!b.bets) return begun ? line(x.held(g!.id) ? "No bets · game score hidden" : "No bets", "No bets") : null;
  const riding = `${b.bets} ${b.bets === 1 ? "bet" : "bets"} · ${n(b.staked)} riding`;
  if (!begun) return line(riding, `${n(b.staked)} riding`);
  if (x.held(g!.id)) return line(`${riding} · score hidden`, "Hidden");
  const alone = x.players < 2 && x.picks.length > 0 && x.picks.every((p) => p.outcome !== "waiting") ? { points: x.you.points, place: null } : undefined;
  const me = (x.seats ?? []).find((s) => s.you) ?? alone;
  if (!x.over || !me) return line(`${riding} · ${g!.final ? "settling" : "under way"}`, `${n(b.staked)} riding`);
  const d = me.points - b.start;
  if (me.place === null) return line(`Bank ${n(me.points)} · ${d > 0 ? `up ${n(d)}` : d < 0 ? `down ${n(-d)}` : "even"}`, `Bank ${n(me.points)}`);
  const tied = (x.seats ?? []).filter((s) => s.place === me.place).length > 1;
  const words = `Bank ${n(me.points)} · ${d > 0 ? `up ${n(d)}` : d < 0 ? `down ${n(-d)}` : "even"} · ${tied ? "tied " : ""}${ordinal(me.place)}`;
  return { ...line(words, `Bank ${n(me.points)}`), outcome: me.place === 1 && !tied ? "right" : null };
}

/** An athlete named in a row: surname and number where the roster has it ("Mahomes #15", "Cook III #4"; athlete-last-name-number),
 *  never the full name (lane 6 part 49: the results rows said "Patrick Mahomes"). */
export function athleteWords(name: string, number?: string | null, last?: string | null): string {
  return `${surname(name, last)}${number ? ` #${number}` : ""}`;
}

/** A bracket's row (lane 6 part 24): the glance, the page's plate line (bracket-words.ts); held, your champion and nothing more. */
function bracketRow(x: SportGlanceIn, b: GlanceBracket): SportGlance {
  const held = x.events.some((e) => x.held(e));
  const line = bracketGlance({
    champion: b.champion,
    held,
    tally: b,
  });
  const chip = held ? "Hidden" : `${b.right} of ${b.decided}`;
  return { shape: "place", line, chip, watcher: line, fact: line, outcome: held || !b.decided ? null : b.out ? "wrong" : "right" };
}

/** A place race's words from everyone's totals, or the end grammar once it's over. */
function placeLead(x: SportGlanceIn, shape: GlanceShape, fact0: string | null, unit?: "roto"): SportGlance | null {
  const seats = x.seats ?? [];
  // A game won by weeks won: an outright winner's tally is their weeks ("You won · 3 weeks won").
  const mine = seats.find((s) => s.you)?.weeks;
  const fact = fact0 ?? (mine != null ? `${mine} ${mine === 1 ? "week" : "weeks"} won` : null);
  if (x.over && x.winners.length) {
    const you = seats.find((s) => s.you) ?? (x.you.place != null ? { place: x.you.place, points: x.you.points } : null);
    const tied = !!you && seats.filter((s) => s.place === you.place).length > 1;
    const won = x.winners.some((w) => w.you);
    // "You won" / "You and Riley tied for 1st" / "Jordan won · you were 2nd" (the end grammar, the game's name left to the view).
    const others = x.winners.filter((w) => !w.you).map((w) => w.name.split(" ")[0]);
    const head = won ? (others.length ? `${someNamed(["You", ...others])} tied for 1st` : "You won") : others.length > 1 ? `${someNamed(others)} tied for 1st` : `${others[0]} won`;
    const line = !won && you ? `${head} · you were ${placeWords(you.place, tied).toLowerCase()}` : head;
    const chip = won ? (x.winners.length > 1 ? "Tied 1st" : "Won") : you ? ordinal(you.place) : "Over";
    // The tally only beside an outright win (the spec's table: a tie and a loss say who, and your place).
    const withFact = won && x.winners.length === 1 && fact ? `${line} · ${fact}` : line;
    return { shape, line: withFact, chip, watcher: line, fact: won && x.winners.length === 1 && fact ? fact : line };
  }
  if (!seats.length || x.you.place == null) return null;
  // Won by weeks won (lane 6 part 50, the gallery's Weekly high score): the weeks-won module's words, in weeks ("2nd · 1 week won · Ann
  // has 3"), never a points race ("92.8 points behind Ann": the season is the weeks').
  if (seats.some((s) => s.weeks != null)) {
    const w = leadWords({ lead: "weeks-won", parts: ["week", "weeks"], seats: seats.map((s) => ({ name: s.name, place: s.place, value: s.weeks ?? 0, you: s.you })) });
    return { shape, ...w };
  }
  const w = leadWords({ lead: "points-race", unit, seats: seats.map((s) => ({ name: s.name, place: s.place, value: s.points, you: s.you })) });
  return { shape, ...w };
}

const first = (name: string) => name.split(" ")[0];
/** A record in a categories game's own unit: "21 categories won, 15 lost, 1 tied"; by matchups "3 wins, 1 loss". */
export function recordWords(c: GlanceCats, r: { wins: number; losses: number; ties: number }): string {
  if (c.by === "categories") return `${r.wins} ${r.wins === 1 ? "category" : "categories"} won, ${r.losses} lost${r.ties ? `, ${r.ties} tied` : ""}`;
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  return [n(r.wins, "win", "wins"), n(r.losses, "loss", "losses"), r.ties ? n(r.ties, "tie", "ties") : ""].filter(Boolean).join(", ");
}

/** A finished categories game's tally in its own unit (lane 6 part 46: Bo's page said "You won · 0 points", a categories game has no
 *  points): head to head its record ("28 categories won, 25 lost, 1 tied"), roto its roto points; null for any other game. */
export function catsTally(c: GlanceCats | undefined, r: { total: number; record?: { wins: number; losses: number; ties: number } | null } | null): string | null {
  if (!c || !r) return null;
  if (c.by === "roto") return `${num(r.total)} roto ${r.total === 1 ? "point" : "points"}`;
  return r.record ? recordWords(c, r.record) : null;
}

/**
 * Head to head by categories (lane 6 S4): your place, then your latest week in categories ("2nd · beat Cy · took 8 of 9"; "lost to Cy
 * · took 2 of 9"; "tied Cy · took 4 of 9"; "beat the middle · took 7 of 9"); the chip your place, as every lead's (a list
 * sets it big beside the fact: "2nd" · "Beat Cy, 8 of 9 categories"); a watcher
 * who leads and their record in categories. The end grammar once it's over (the champion, with playoffs). A week is scored once its
 * lines are in, so the latest is the last one played (a week under way says nothing yet).
 */
function catsWords(x: SportGlanceIn, c: GlanceCats): SportGlance | null {
  const records = c.records ?? [];
  const leaders = records.filter((r) => r.place === 1);
  const watcher = leaders.length ? `${someNamed(leaders.map((r) => first(r.name)))} ${leaders.length > 1 ? "lead" : "leads"} · ${recordWords(c, leaders[0])}` : "";
  const you = records.find((r) => r.you);
  if (x.over && x.winners.length) {
    const end = placeLead(x, "place", you ? recordWords(c, you) : null);
    return end ? { ...end, watcher: end.watcher || watcher } : null;
  }
  const w = c.week;
  if (!w || !you) return null;
  // The season's last week next: what it asks of you, never last week's result (part 63; the watch along's door says it while it's on).
  if (c.stake) {
    const at = placeWords(you.place, records.filter((r) => r.place === you.place).length > 1);
    const asks = stakeShort(c.stake, c.n);
    return { shape: "place", line: `${at} · ${asks}`, chip: ordinal(you.place), watcher: watcher || `${at} · ${asks}`, fact: asks.charAt(0).toUpperCase() + asks.slice(1) };
  }
  // The count is yours, said with "took" (the check: after "lost to Ann" a bare "3 of 9" read as three lost), and the row fits beside its
  // chip at 390 (38 characters: "categories" was cut on the odd one out's, so the unit is the page's to say; the odd one out plays "the
  // middle" here, "the others' middle" on the page, where there's room).
  const them = w.median || !w.against ? "the middle" : first(w.against);
  const took = `took ${w.won} of ${c.n}`;
  const result = w.won > w.lost ? `beat ${them} · ${took}` : w.won < w.lost ? `lost to ${them} · ${took}` : `tied ${them} · ${took}`;
  const place = placeWords(you.place, records.filter((r) => r.place === you.place).length > 1);
  return { shape: "place", line: `${place} · ${result}`, chip: ordinal(you.place), watcher: watcher || `${place} · ${result}`, fact: result.charAt(0).toUpperCase() + result.slice(1) };
}

/** A categories game's place and latest week while it's on (lane 6 part 40: the watch along's chip, its row's fact), catsWords' own
 *  words: "1st", "Beat Cy · took 8 of 9"; null before a week of yours is played. While this week's games are on (lane 6 part 42: S4's
 *  live line), this week so far in its place, the count yours as "took" is: "Winning 5 of 9 against Bo", "Losing to Bo · taking 3
 *  of 9", "Level with Bo · taking 4 of 9", and "Level with Bo in all 9" before a category moves. */
export function catsLead(c: GlanceCats): SportGlance | null {
  const n = c.now;
  const you = (c.records ?? []).find((r) => r.you);
  if (n && you) {
    const them = n.median || !n.against ? "the middle" : first(n.against);
    // The season's last week, still in your hands (lane 6 part 64): the count you need, never only how many there are.
    const need = c.stake?.need ? c.stake.need : null;
    const said = need !== null ? `${n.won > n.lost ? `ahead of ${them}` : n.won < n.lost ? `behind ${them}` : `level with ${them}`} · ${n.won >= need ? `taking the ${need} you need` : `${n.won} of the ${need} you need`}` : c.stake?.need === 0 ? "you've won the season" : n.won > n.lost ? `winning ${n.won} of ${c.n} against ${them}` : n.won < n.lost ? `losing to ${them} · taking ${n.won} of ${c.n}` : n.won + n.lost === 0 ? `level with ${them} in all ${c.n}` : `level with ${them} · taking ${n.won} of ${c.n}`;
    const place = placeWords(you.place, (c.records ?? []).filter((r) => r.place === you.place).length > 1);
    return { shape: "place", line: `${place} · ${said}`, chip: ordinal(you.place), watcher: `${place} · ${said}`, fact: said.charAt(0).toUpperCase() + said.slice(1) };
  }
  return catsWords({ over: false, winners: [] } as unknown as SportGlanceIn, c);
}

/**
 * A game that's over, on the watch along (lane 6 part 62: a season decided by the game you watched still said "3 roto points behind Cy",
 * where its page says "Cy won"): the chip your place, or Won; the row who won and by how much of yours ("Cy won · 3 roto points ahead of
 * you", "You won by 164.6 over Bo"), the amount only where points decide it. `fact`, beside that chip, never says your place again (lane 6
 * part 64): what decided it instead ("Bo won · 33 categories to your 22", "Bo won · you went 7–5"). Null while it's on, and for a watcher.
 */
export function endedLead(v: Pick<GameView, "over" | "table" | "page"> & Partial<Pick<GameView, "categories">>): { line: string; chip: string; fact: string } | null {
  const you = v.table.find((r) => r.you);
  const tops = v.table.filter((r) => r.place === 1);
  if (!v.over || !you || v.table.length < 2 || !tops.length) return null;
  const others = tops.filter((r) => !r.you).map((r) => first(r.name));
  const names = someNamed(others);
  const tied = v.table.filter((r) => r.place === you.place).length > 1;
  const byPoints = leadOf(v.page) === "points-race" || v.page.rank === "roto";
  const gap = (a: number, b: number) => Math.round((a - b) * 10) / 10;
  const next = v.table.filter((r) => !r.you).sort((a, b) => b.total - a.total)[0];
  const said =
    you.place === 1
      ? others.length ? `You and ${names} tied for 1st` : byPoints && next ? `You won by ${v.page.rank === "roto" ? amountOf(gap(you.total, next.total), "roto") : num(gap(you.total, next.total))} over ${first(next.name)}` : "You won"
      : `${names} ${others.length > 1 ? "tied for 1st" : "won"} · ${byPoints ? `${amountOf(gap(tops[0].total, you.total), v.page.rank === "roto" ? "roto" : "points")} ahead of you` : `you were ${placeWords(you.place, tied).toLowerCase()}`}`;
  const beside = byPoints ? said : you.place === 1 ? (others.length ? said : endedBy(v, "You won", next)) : endedBy(v, `${names} ${others.length > 1 ? "tied for 1st" : "won"}`, null);
  return { line: said, fact: beside, chip: you.place === 1 && !others.length ? "Won" : placeWords(you.place, tied) };
}

/** What a season without points was decided by, after who won it: a categories game's counts, theirs then yours (yours then `next`'s,
 *  who came behind you), else your record; who won alone without either. */
function endedBy(v: Pick<GameView, "table"> & Partial<Pick<GameView, "categories">>, won: string, next: GameView["table"][number] | null): string {
  const you = v.table.find((r) => r.you)!;
  const them = next ?? v.table.find((r) => r.place === 1)!;
  const [a, b] = [you.record, them.record];
  if (!a) return won;
  // A tie counts half, as the season's graph counts it.
  const worth = (r: { wins: number; ties: number }) => num(r.wins + r.ties / 2);
  if (v.categories?.by === "categories" && b) return next ? `${won} · ${worth(a)} categories to ${first(them.name)}'s ${worth(b)}` : `${won} · ${worth(b)} categories to your ${worth(a)}`;
  if (v.categories?.by === "categories") return `${won} · you went ${a.wins}–${a.losses}${a.ties ? `–${a.ties}` : ""}`;
  return `${won} · you won ${a.wins}, lost ${a.losses}${a.ties ? `, tied ${a.ties}` : ""}`;
}

/** A week of picks: picked, then right of settled, then the place once nothing seen is held, then the end. */
function weekWords(x: SportGlanceIn): SportGlance | null {
  const n = x.events.length;
  const picked = new Set(x.picks.filter((p) => p.mine && p.event).map((p) => p.event)).size;
  const waits = x.games.filter((g) => (g.final || g.live) && x.held(g.id));
  const hidden = waits.length;
  const settled = x.picks.filter((p) => p.event && !x.held(p.event) && (p.outcome === "right" || p.outcome === "wrong"));
  const right = settled.filter((p) => p.outcome === "right").length;
  const tally = settled.length ? `${right} of ${settled.length} right` : null;
  const begun = x.games.some((g) => g.final || g.live);
  if (!begun) {
    const line = picked >= n ? `All ${n} picked` : `${picked} of ${n} picked`;
    return { shape: "week", line, chip: `${picked} of ${n}`, watcher: line, fact: line };
  }
  if (hidden) {
    // A begun game you hide: neither a tally nor a place (either would move when it's shown), only how many wait.
    const count = resultsHidden(hidden, !x.over && waits.every((g) => g.mayBeOn));
    const line = x.over ? `Week over · ${count}` : count;
    return { shape: "week", line, chip: `${hidden} hidden`, watcher: line, fact: line };
  }
  if (!settled.length) {
    const line = `${picked >= n ? `All ${n}` : `${picked} of ${n}`} picked · under way`;
    return { shape: "week", line, chip: `${picked} of ${n}`, watcher: line, fact: line };
  }
  return placeLead(x, "week", tally) ?? { shape: "week", line: tally ?? "", chip: `${right} of ${settled.length}`, watcher: tally ?? "", fact: tally ?? "" };
}

/**
 * Several of your one-game picks on one matchup as one row (Home: "5 picks · game score hidden", "3 of 5 right"), so a game night's picks
 * don't each take a row: their own words when there's one, else how many and how they went as far as you've seen. `final`: the matchup
 * has ended, so a pick still to settle (a stat, a part) is "settling", never "to go", and none settled yet reads "2 picks · settling",
 * never "2 picks in" (the main session: what's to go after FINAL?; lane 6 part 41 found the Games sheet still saying "1 to go": only
 * Home's plate had the rule).
 */
export function matchupWords(all: SportGlance[], o: { final?: boolean } = {}): string {
  const said = matchupSaid(all);
  return o.final ? said.replace(/ · (\d+) to go$/, " · $1 settling").replace(/^(\d+ picks?) in$/, "$1 · settling") : said;
}

function matchupSaid(all: SportGlance[]): string {
  // A game by place on the matchup (Squares) isn't a pick (lane 6 part 15: "Eagles at Jets · 6 picks" counted its Squares): the picks
  // counted, then its own words, short ("6 squares", "On your square · 7–3").
  // A missed pick (rule 2: "No pick") isn't one either: said alone when there's nothing else.
  const xs = all.filter((x) => x.shape !== "place" && x.chip !== "No pick");
  if (!xs.length && !all.some((x) => x.shape === "place")) return all[0]?.line ?? "";
  // A game by place you hold (a draft's "Score hidden") says nothing of its own: the row's one "game score hidden" covers it (lane 6
  // part 26: "8 picks · Score hidden · Score hidden", a draft's each).
  const heldPlace = all.some((x) => x.shape === "place" && /^score hidden$/i.test(x.line));
  const places = all.filter((x) => x.shape === "place" && !/^score hidden$/i.test(x.line));
  const rest = places.map((x) => x.line.replace(/^(\d+ squares?) · .*$/, "$1")).filter(Boolean);
  // Beside the picks, which already say the score, a live square is said only when it's yours ("· on your square"); on someone else's
  // or an open one, your count ("· 22 squares": part 15's check, "5 picks" while holding 22 said nothing of them), never whose.
  // A squares final beside picks says only who won (lane 6 part 38: "0 of 4 right · 2 to go · You won the half · 1 point" ran to two
  // lines, and its "1 point" beside the picks' tally read as theirs): "You won the half", "Sam won 2 points"; alone it keeps it all.
  const won = (s: string) => s.replace(/^(.+? won [^·]+?) · .+$/, "$1");
  const beside = places.map((x, i) => (/^On your square /.test(rest[i] ?? "") ? "on your square" : /^On /.test(rest[i] ?? "") ? (x.mine ?? "") : won(rest[i] ?? ""))).filter(Boolean);
  // Four of your games or more on one matchup, picks among others: how many, then one fact, never each game's (the live test of 12-22: "5 picks
  // · Raptors lead by 2 · on your square · 1st · 9.1 points ahead of Sam", and whose 1st?). The square the score is on when it's yours, which
  // pays as the period ends; else how the picks went, or how the game stands.
  if (all.length >= 4 && xs.length && (rest.length || heldPlace)) {
    const n = `${all.length} games`;
    const picks = xs.length === 1 ? xs[0].line : matchupSaid(xs);
    if (heldPlace || / score hidden$/.test(picks)) return `${n} · game score hidden`;
    if (beside.includes("on your square")) return `${n} · on your square`;
    const said = picks.split(" · ").filter((x) => !/^\d+ picks?( in)?$/.test(x));
    // Over, the ones you won lead: "5 games · 0 of 5 right" over a draft and Squares you'd won read as five lost.
    const wins = places.filter((x) => x.chip === "Won").length;
    if (wins) return [n, `you won ${wins}`, ...(/^[1-9]\d* of \d+ right$/.test(said[0] ?? "") ? [said[0]] : [])].join(" · ");
    return `${n} · ${said[0] ?? "all set"}`;
  }
  if (rest.length || heldPlace) {
    // A missed pick beside your squares leads ("No pick · 22 squares").
    if (!xs.length) {
      const said = [...(all.some((x) => x.chip === "No pick") ? ["No pick"] : []), ...rest];
      return said.length ? [...said, ...(heldPlace ? ["game score hidden"] : [])].join(" · ") : "Game score hidden";
    }
    // Held, "game score hidden" stays last (Home drops it beside its Show).
    const picks = xs.length === 1 ? xs[0].line : matchupSaid(xs);
    const hidden = heldPlace || / · game score hidden$/.test(picks);
    return [picks.replace(/ · game score hidden$/, ""), ...beside, ...(hidden ? ["game score hidden"] : [])].join(" · ");
  }
  if (xs.length === 1) return xs[0].line;
  // Several picks on one question count as each (Pick a few's three: "7 picks", "4 of 7 right").
  const many = xs.reduce((n, x) => n + (x.noContest ? 0 : (x.count?.picks ?? 1)), 0);
  const picks = `${xs.reduce((n, x) => n + (x.count?.picks ?? 1), 0)} picks`;
  if (xs.some((x) => / score hidden$/.test(x.line))) return `${picks} · game score hidden`;
  // One with no winner (a tied half) counts neither right nor to go: "3 of 4 right", never "· 1 to go".
  const settled = xs.filter((x) => x.outcome);
  // On and shown: the game as your whole-game pick reads it ("Eagles lead by 4", "Tied at 7"), else that it's under way. Not "up 4"
  // beside "5 picks": the cold read took it for 4 of the 5 winning.
  const stands = xs.map((x) => /^You're (?:winning|losing) · (.+) up (\d+)$/.exec(x.line)?.slice(1).join(" lead by ") ?? /^(Tied at \d+)$/.exec(x.line)?.[1]).find(Boolean);
  if (!settled.length) return stands ? `${picks} · ${stands}` : xs.some((x) => /under way$/i.test(x.line)) ? `${picks} · under way` : `${picks} in`;
  const right = settled.reduce((n, x) => n + (x.count ? (x.count.right ?? 0) : x.outcome === "right" ? 1 : 0), 0);
  const done = settled.reduce((n, x) => n + (x.count?.picks ?? 1), 0);
  // Some settled while it's on (lane 6 part 60: the 1st half's): what's settled, then the game as your pick reads it, never lost to
  // "4 to go".
  return `${right} of ${done} right${stands ? ` · ${stands}` : done < many ? ` · ${many - done} to go` : ""}`;
}

/** The square a live game's score is on: "On your square · 7–3", "On Sam's square · 7–3", "On an open square · 7–3" (the page's lead;
 *  the digits in the scoreboard's order, away first). Null without both scores. */
function squareNow(b: NonNullable<GlanceSquares["board"]>, g: GlanceGame | undefined): string | null {
  if (!g || g.sides.length !== 2) return null;
  const away = g.sides[0];
  const home = g.sides[1];
  if (away.score == null || home.score == null) return null;
  const down = b.rows ? g.sides.find((s) => s.id === b.rows) ?? home : home;
  const across = down === away ? home : away;
  const r = b.digits.rows.findIndex((d) => d.includes(down.score! % 10));
  const c = b.digits.cols.findIndex((d) => d.includes(across.score! % 10));
  if (r < 0 || c < 0) return null;
  const who = b.holders[String(r * b.digits.cols.length + c)];
  const whose = !who ? "nobody's square" : who === "you" ? "your square" : `${who}'s square`;
  return `On ${whose} · ${away.score % 10}–${home.score % 10}`;
}

/** A squares game's final in the board's words (squares-view.ts squaresLead's): yours, "You won the half · 1 point", "You won 3 points ·
 *  Q1, Half, Q3"; whoever won more than you leads, "Nina won with 2 points · you had 1"; none of yours, "Riley won 3 points · none for you" (tied: "Alex and Sam won 2 points each"); nobody paid, null. */
export function squaresFinal(paid: NonNullable<GlanceSquares["paid"]>, names: ReturnType<typeof payNames>): string | null {
  const pts = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
  const mine = paid.filter((p) => p.who === "you");
  const by = new Map<string, number>();
  for (const p of paid) if (p.who) by.set(p.who, (by.get(p.who) ?? 0) + p.points);
  const top = Math.max(0, ...by.values());
  const lead = [...by].filter(([, n]) => n === top).map(([who]) => who);
  const who = someNamed(lead);
  if (mine.length) {
    const won = mine.reduce((t, p) => t + p.points, 0);
    if (top > won) return `${who} won with ${pts(top)}${lead.length > 1 ? " each" : ""} · you had ${won}`;
    return mine.length === 1 ? `You won ${names(mine[0].at).words} · ${pts(won)}` : `You won ${pts(won)} · ${mine.map((p) => names(p.at).tag).join(", ")}`;
  }
  if (!top) return null;
  return `${who} won ${pts(top)}${lead.length > 1 ? " each" : ""} · none for you`;
}

/** How many of a week's begun games wait for you, the shield's word ("2 results hidden"): the week's glance, its recap and the
 *  watch along's row say it the same (lane 6 part 44). While they may all still be on (`on`), a score's hidden and there's no result yet: "1 result hidden"
 *  stood there before the ball was kicked (December 24, 2026), as the week's own page has it. */
export const resultsHidden = (n: number, on = false) => `${n} ${on ? "score" : "result"}${n === 1 ? "" : "s"} hidden`;

/** A week's row once its last final is in and seen (lane 6 part 44, the watch along's Pick'em row at the end): who won, beside a chip
 *  that says your place: "You won the week", "Jordan won", "Alex and Jordan tied for 1st" (recapStanding's words); null when you
 *  share 1st (the chip says "Tied 1st" and the row names who, as before). */
export function weekEndFact(table: { place: number; name: string; you?: boolean }[]): string | null {
  const me = table.find((r) => r.you) ?? null;
  const tops = table.filter((r) => r.place === 1 && !r.you).map((r) => r.name.split(" ")[0]);
  if (me?.place === 1) return tops.length ? null : "You won the week";
  if (!tops.length) return null;
  return tops.length === 1 ? `${tops[0]} won` : `${someNamed(tops)} tied for 1st`;
}

/** A seat in a week's race (weekRace): this week's points so far, its place among them. */
export interface WeekRaceRow {
  playerId: string;
  userId: string | null;
  name: string;
  you: boolean;
  /** This week's points so far. */
  total: number;
  place: number;
  rank: string;
}

/**
 * A season won by weeks won (lane 6 part 50, the gallery's Weekly high score: each week's top score wins it) while a week is being
 * played and counted in the read (a viewer shown everything: the view's totals take in the games under way): each seat's points this
 * week so far, its total less the weeks its plays have scored, best first, level ones sharing a place. Null for any other game, or
 * while nobody's total has moved past their scored weeks (nothing of this week counted yet: the season's words say it).
 */
export function weekRace(g: Pick<GameView, "weeksWon" | "table" | "plays">): WeekRaceRow[] | null {
  if (!g.weeksWon) return null;
  const r1 = (n: number) => Math.round(n * 100) / 100;
  const pts = g.table.map((r) => ({ r, n: r1(r.total - (g.plays.rows[r.playerId]?.at(-1)?.total ?? 0)) }));
  if (!pts.some((x) => x.n !== 0)) return null;
  return pts
    .map(({ r, n }) => {
      const place = 1 + pts.filter((o) => o.n > n).length;
      const level = pts.filter((o) => o.n === n).length > 1;
      return { playerId: r.playerId, userId: r.userId, name: r.name, you: r.you, total: n, place, rank: `${level ? "T" : ""}${place}` };
    })
    .sort((a, b) => a.place - b.place || a.name.localeCompare(b.name));
}

/**
 * A season won by weeks won on the watch along (lane 6 part 50): while a week is counted, this week's race (the chip your place in
 * it, "1st"; the fact the gap, "Up 1.9 on Ann this week", "1.9 behind Ann this week", "Level with Ann this week"); else the season
 * in weeks ("2nd · 1 week won · Ann has 3", the weeks-won module's words), never a points race ("536.9 episodes won": the season's
 * points read as weeks). `held`: behind live on your own clock, nobody is you (the read is live's).
 */
export function weeksLead(g: Pick<GameView, "weeksWon" | "table" | "plays">, held = false): { line: string; chip: string; fact: string; week: boolean } | null {
  if (!g.weeksWon) return null;
  const race = held ? null : weekRace(g);
  const you = race?.find((r) => r.you) ?? null;
  if (race && you) {
    const n = (x: number) => num(Math.round(x * 10) / 10);
    const level = race.filter((r) => !r.you && r.total === you.total).map((r) => r.name.split(" ")[0]);
    const above = race.filter((r) => r.total > you.total).sort((a, b) => a.total - b.total)[0] ?? null;
    const below = race.filter((r) => r.total < you.total).sort((a, b) => b.total - a.total)[0] ?? null;
    const chip = placeWords(you.place, level.length > 0);
    const fact = level.length && you.place === 1 ? `Level with ${level.length > 1 ? `${level.length} others` : level[0]} this week` : above ? `${n(above.total - you.total)} behind ${above.name.split(" ")[0]} this week` : below ? `Up ${n(you.total - below.total)} on ${below.name.split(" ")[0]} this week` : "This week so far";
    return { line: `${chip} this week · ${fact.replace(/ this week$/, "").replace(/^./, (c) => c.toLowerCase())}`, chip, fact, week: true };
  }
  const w = weeksSeason(g, held)!;
  return { line: w.line, chip: w.chip, fact: w.fact, week: false };
}

/** A season won by weeks won, in weeks ("2nd · 1 week won · Ann has 3"; the fact "1 week won · Ann has 3"); null for any other game. */
export function weeksSeason(g: Pick<GameView, "weeksWon" | "table">, held = false): LeadWords | null {
  if (!g.weeksWon) return null;
  return leadWords({ lead: "weeks-won", parts: ["week", "weeks"], seats: g.table.map((r) => ({ name: r.name, place: r.place, value: g.weeksWon![r.playerId] ?? 0, you: r.you && !held })) });
}

/** A sports game's glance words for you, or null where the row's own words (the move, a time) say it all. */
export function sportGlance(x: SportGlanceIn): SportGlance | null {
  if (x.bracket) return bracketRow(x, x.bracket);
  if (x.bank) return bankGlance(x, x.bank);
  const shape = shapeOf(x);
  if (shape === "call") return callWords(x);
  if (shape === "week") return x.match && !x.over ? pickMatchWords(x, x.match) : weekWords(x);
  // By place only. The seats are read through your mark (results.ts: the view at it), so a standing says nothing past it, and a row
  // says it as the page one tap down does (the main session, 2026-12-20: roto Ann "1st of 3 · 23 roto points", not "Score hidden"; a
  // mark only moves forward, unlike a week's holds that skip around). "Score hidden" only while a game you hold is on and nothing's
  // scored through your mark; nothing to say before anything's scored (a league still to draft).
  const seated = (x.seats ?? []).length > 0;
  // Squares while the game's on and shown (lane 6 part 15): the square the score is on, the page's lead ("On your square · 7–3", away first).
  const sq = x.squares?.board ? squareNow(x.squares.board, x.games.find((g) => g.live && !x.held(g.id))) : null;
  const count = x.squares ? `${x.squares.mine} ${x.squares.mine === 1 ? "square" : "squares"}` : undefined;
  if (sq) return { shape, line: sq, chip: "Live", watcher: sq, fact: sq, mine: x.squares!.mine ? count : undefined };
  // Squares before a pay (lane 6 S5): your squares and the lock ("6 squares · digits at tip-off"); none yet is the row's move.
  if (x.squares && !seated && !x.over && x.squares.mine > 0) {
    // Begun and held (the shield): its score is hidden, never "digits drawn" over a game that's been played (lane 6 part 37).
    const heldOn = x.events.some((e) => x.held(e) && x.games.some((g) => g.id === e && (g.final || g.live)));
    const line = `${x.squares.mine} ${x.squares.mine === 1 ? "square" : "squares"} · ${heldOn ? "score hidden" : x.squares.drawn ? "digits drawn" : `digits at ${x.start ?? "the start"}`}`;
    return { shape, line, chip: "", watcher: line, fact: line };
  }
  if (!seated && x.events.some((e) => x.held(e) && x.games.find((g) => g.id === e && (g.final || g.live)))) return { shape, line: "Score hidden", chip: "Hidden", watcher: "Score hidden", fact: "Score hidden" };
  if (!x.over && !seated) return null;
  // Over as the read has it while a begun game of it is still held on this phone (the shield): who won and your place wait with it,
  // the held count alone, the shield's words (lane 6 part 46: "Bo won · you were 3rd" beside the row's own Show all; "Season over ·"
  // before it wrapped beside Show all at 390, and the page one tap down says it).
  const heldNow = x.games.filter((g) => (g.final || g.live) && x.held(g.id)).length;
  if (x.over && heldNow) {
    const line = x.events.length > 1 ? resultsHidden(heldNow) : "Score hidden";
    return { shape, line, chip: "Hidden", watcher: line, fact: line };
  }
  // Head to head by points (lane 6 part 47): the matchup in the head-to-head module's words ("Ann · up 1.9", "The championship · Ann
  // next"), never a points race ("82 points behind Ann": the season is the record's); a game of it held here keeps the standing through
  // the week you've seen (throughWeek, below).
  if (x.match && !x.over && !x.games.some((g) => (g.final || g.live) && x.held(g.id))) return { shape, ...matchLead(x.match) };
  // Head to head by categories while a week is on (lane 6 part 43): this week so far, as the watch along says it (catsLead), when the read
  // has it (a viewer shown everything: their read counts the games being played); else the latest week.
  const words = x.cats && x.cats.by !== "roto" ? (x.cats.now && !x.over ? catsLead(x.cats) : catsWords(x, x.cats)) : placeLead(x, "place", null, x.cats?.by === "roto" ? "roto" : undefined);
  // Squares at a final you've seen (lane 6 part 37): the board's own lead, as its page and the watch along say it (squares-view.ts
  // squaresLead), never a points race ("Alex and Sam tied for 1st · you were 3rd" over riley's "You won the half · 1 point").
  const board = x.over && x.squares?.paid?.length && !x.events.some((e) => x.held(e)) ? squaresFinal(x.squares.paid, payNames(x.league ?? "")) : null;
  if (board && words) return { ...words, line: board, fact: board, watcher: board };
  // Roto ranks by roto points (a category's rank earns them): "3rd · 4 roto points behind Cy", never bare points.
  return words && !x.over ? throughWeek(x, words) : words;
}

/**
 * Head to head with a later week you hide (lane 6 part 19; part 15's PFD finding 3: Home's "1st · lost to the middle · took 3 of 9"
 * under the bell's "Week 4's result is hidden" read as Week 4 leaking): the standing names the week it's read through, "2nd through
 * Week 3", and the week's result is the page's, one tap down. The chip keeps the place; a game without weeks is unchanged.
 */
function throughWeek(x: SportGlanceIn, w: SportGlance): SportGlance {
  const week = x.cats?.week?.episode ?? x.week ?? null;
  if (week == null || !x.games.some((g) => (g.final || g.live) && x.held(g.id))) return w;
  const all = x.cats?.records?.map((r) => ({ place: r.place, you: r.you })) ?? x.seats ?? [];
  const me = all.find((r) => r.you);
  if (!me) return w;
  const place = placeWords(me.place, all.filter((r) => r.place === me.place).length > 1);
  return { ...w, line: `${place} through Week ${week}`, fact: `Through Week ${week}` };
}

/**
 * Your games' results split for the screens: `listed`, the ones a list shows (an archived game left out), and `record`, every one,
 * archived too, for "Your picks this season" (the main session, 2026-12-20: "archive hides a game from lists, not from your record";
 * "8 of 16" never becomes "3 of 8").
 */
export function listedAndRecord<T extends { r: { archived?: boolean } }>(every: T[]): { listed: T[]; record: T[] } {
  return { listed: every.filter((s) => !s.r.archived), record: every };
}

/**
 * A player's chip on a narrow row (the watch along's pick chips, three across at 390; the main session, 2026-12-21, from the user: "Don't
 * you feel like the jersey number too consistently cuts off the name?"): the surname alone on line 1, never cut, a size step down for a
 * long one ("long": 9 letters or more), and the number leading line 2 ahead of what's under it ("#44 · D · WSH", "#17 · 88 yds · 1st").
 * Past the line's room the position goes first, never the team (the main session, 2026-12-21: in a watch along you track which side
 * helps you, and Eagles at Jets both wear green, so the face can't carry it; the position is a tap away on the player's sheet):
 * "#6 · PHI", "#44 · WSH"; hockey's one letter keeps both where they fit ("#9 · C · TOR"). Pure.
 */
export function chipLines(name: string, number: string | null, second: string | null, room = 12): { name: string; long: boolean; second: string | null } {
  const parts = [number ? `#${number}` : null, ...(second ? second.split(" · ") : [])].filter((x): x is string => !!x);
  let line = parts;
  // "position · team" at the end: a team is a 2-4 capital code, a position up to 3 capitals or digits ("LW", "1B", "DST").
  const n = line.length;
  if (line.join(" · ").length > room && n >= 3 && /^[A-Z]{2,4}$/.test(line[n - 1]) && /^[A-Z0-9]{1,3}$/.test(line[n - 2])) line = [...line.slice(0, n - 2), line[n - 1]];
  return { name, long: name.replace(/[^A-Za-zÀ-ÿ]/g, "").length >= 9, second: line.length ? line.join(" · ") : null };
}

/**
 * A week's picks move as a row says it, short enough for its lock beside it at 390 (lane 6 part 12: "Finish your picks (3 to go) ·
 * locks Wed 1…" was cut): "Pick 3 more", "Make your 7 picks"; one question by what you do ("Pick who wins": due-words.js); any other move's
 * words as they are, a bracket's count after a dot.
 */
export function moveWords(text: string): string {
  const left = /^Finish your picks \((\d+) to go\)$/.exec(text);
  if (left) return `Pick ${left[1]} more`;
  const all = /^Make your picks \((\d+) games?\)$/.exec(text);
  if (all) return all[1] === "1" ? "Make your pick" : `Make your ${all[1]} picks`;
  // A lineup's move names a show's episode (action-items.js: "Set your episode 1 lineup"); a sport's row says its lock beside it, so
  // the lineup alone (lane 6 part 13: "episode" in a basketball game's row).
  // Its empty count left to the lineup itself, so the lock beside it isn't cut ("Set your lineup · 10 empty slots · locks …").
  // Full, but someone in it won't play: "Fix your lineup" (part 58: the league's row said "Fix your episode 12 lineup · 2 to fix").
  const lineup = /^(Set|Fix) your episode \d+ lineup/.exec(text);
  if (lineup) return `${lineup[1]} your lineup`;
  return asDoing(text.replace(/ \(([^)]+)\)$/, " · $1"));
}

/**
 * A one-game sports game at its final, as its page's plate says it once shown (lane 6 part 32: the draft's and Pick a few's reveal,
 * the slate's and Squares' pattern): what your picks did first (`outcome`: "1 of 3 right", "24.8 points"), then the lead ("Tied 1st
 * with Alex", "Won by 6.2 over Riley", "2nd of 3 · 6.2 behind Alex"). The tie is said once (the main session, part 32). Pure.
 */
export function oneGameFinal(g: { table: { place: number; name: string; total: number; you?: boolean }[]; players: number }, outcome: string | null, first = false): string {
  const you = g.table.find((r) => r.you);
  const names = (rs: { name: string }[]) => someNamed(rs.map((r) => r.name.split(" ")[0]));
  const gap = (a: number, b: number) => num(Math.round((a - b) * 10) / 10);
  let lead: string | null = null;
  if (you && g.players > 1) {
    const top = g.table.filter((r) => r.place === 1 && !r.you);
    if (you.place === 1 && top.length) lead = `Tied 1st with ${names(top)}`;
    else if (you.place === 1) {
      const next = g.table.filter((r) => !r.you).sort((a, b) => b.total - a.total)[0];
      lead = next ? `Won by ${gap(you.total, next.total)} over ${names([next])}` : "You won";
    } else if (top.length) lead = `${ordinal(you.place)} of ${g.players} · ${gap(top[0].total, you.total)} behind ${names(top)}`;
  }
  return (first ? [lead, outcome] : [outcome, lead]).filter(Boolean).join(" · ") || "Final";
}

/** What yours did in a game that's over, on its card in the recap (lane 6 part 63: a season's end said "Bo won · you were 3rd" and nothing of
 *  your team or the categories): your players in it who count, the most points first ("Alvarez 22.7, Brooks 17.5 and 4 more"), and a week
 *  by categories against whom ("Took 1 of 9 against Bo"). Null with neither. */
export function recapYours(x: { team: { name: string; points: number | null; bench?: boolean }[]; week?: GlanceCats["week"]; n?: number }): string | null {
  const w = x.week;
  if (w && x.n) return `Took ${w.won} of ${x.n}${w.against ? ` against ${w.against.split(" ")[0]}` : ""}`;
  const on = x.team.filter((h) => !h.bench && h.points != null).sort((a, b) => b.points! - a.points!);
  if (!on.length) return null;
  const said = on.slice(0, on.length === 3 ? 3 : 2).map((h) => `${h.name} ${num(Math.round(h.points! * 10) / 10)}`);
  const more = on.length - said.length;
  return more ? `${said.join(", ")} and ${more} more` : said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said.at(-1)}` : said[0];
}

/**
 * A game of yours in the watch along's recap (watch-from.tsx Recap: "Your games on it"): who's on top and your place. The table is the
 * server's, every settled game counted, so while any game it counts is held from you (a week's Pick'em whose other games you hide: lane
 * 6 part 31), neither a place nor who's on top: only how many wait, as the Games tab's row says it (no badge beside it: the line says it).
 */
export function recapStanding(
  g: { table: { place: number; name: string; you?: boolean; total?: number }[]; you: { place: number } | null; players: number; over?: boolean; one?: boolean },
  heldCount: number,
  chip: string | null = null
): { sub: string; badge: string | null; won: boolean } {
  if (heldCount > 0) return { sub: resultsHidden(heldCount), badge: null, won: false };
  // A game on this one alone with nobody's points in: still to be settled (a minute or two after the end, or till your page has read it), never
  // "Tied 1st" at nothing each under "Alex won with 4 points" (the live test of 12-22); settled so, nobody scored.
  if (g.one && g.table.length > 1 && g.table.every((r) => r.total === 0)) return { sub: g.over ? "Nobody scored" : "Settling", badge: null, won: false };
  // A matchup's own result ("Won"), never the season's place beside it: "You're 1st" in green at a title game still to be decided (lane 6
  // part 59). Undecided, no badge: the line beside it says the race.
  if (chip && /^(Up|Down|Level|Won|Lost|Tied)( [\d.,]+)?$/.test(chip)) return { sub: "", badge: /^(Up|Down|Level)/.test(chip) ? null : chip, won: chip === "Won" };
  const top = g.table.find((r) => r.place === 1) ?? null;
  const won = !!g.you && g.you.place === 1;
  // Level at the top says so (lane 6 part 30: "Top: Alex" beside "You're 1st" read as two winners), the tie said once, by the badge
  // (the main session, part 32: "Tied 1st · Tied with Alex" said it twice): "Top: you and Alex" beside "Tied 1st".
  const level = won ? g.table.filter((r) => r.place === 1 && !r.you).map((r) => r.name.split(" ")[0]) : [];
  // Everyone level is one fact, said once with no badge ("All 3 tied": part 32's frame read "Top: you and Alex and Riley · Tied 1st").
  const all = won && g.players > 2 && level.length === g.players - 1;
  // A game that's over says who won, as its page does (lane 6 part 37: the week's door at its final said "Top: Jordan" beside the
  // page's "It's over: you finished 3rd"); others level at the top, "Alex and Jordan tied for 1st".
  const tops = g.table.filter((r) => r.place === 1 && !r.you).map((r) => r.name.split(" ")[0]);
  const ended = !won && g.over && tops.length ? (tops.length === 1 ? `${tops[0]} won` : `${someNamed(tops)} tied for 1st`) : null;
  const sub = all ? `All ${g.players} tied` : level.length ? `Top: ${someNamed(["you", ...level])}` : ended ? ended : top && !top.you ? `Top: ${top.name}` : `${g.players} ${g.players === 1 ? "player" : "players"}`;
  const badge = g.you && !all ? (won ? (level.length ? "Tied 1st" : g.over ? "Won" : "You're 1st") : `You: ${ordinal(g.you.place)} of ${g.players}`) : null;
  return { sub, badge, won };
}
