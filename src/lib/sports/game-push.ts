import { ordinal } from "../game/modules";
import { satWords, totalSaid } from "./play-name";
import { problemsShort, type LineupProblem } from "./lineup-words";

// The push and the bell's line when a sports game of picks is over (lane 6 of the game-type plan, BACKLOG 590 (a); the table in
// docs/design-round/l6-glance-spec.md): one at a Call it's final, one at a week's last final, never one a score or a game of a slate.
// Each is said twice: the result, for someone whose shield is off or who has shown every game it rests on, and the held line, for
// everyone else (sports are held by default), which the bell turns into the result once they show it. Pure:
// tests/sports-game-push.test.js; the sender is src/lib/server/sports/game-pushes.ts.

export interface PushLine {
  title: string;
  body: string;
}

/** A held line as the bell and the phone say it the morning after, to someone who never came back to its game (lane 6 part 65): that it's
 *  there to see, never that it's hidden ("Bills at Chiefs is over" over "Call it · your pick is in"). */
export const waitedLine = (held: PushLine): PushLine => ({
  title: held.title,
  body: held.body
    .replace(/(your pick)'s result is hidden/i, "$1 is in")
    .replace(/(your result) is hidden/i, "$1 is in")
    .replace("Your bank is hidden", "Your bets are in"),
});

export interface FinalPushIn {
  /** A Call it (one game) or a week's picks. */
  shape: "call" | "week";
  /** A week's: "Week 12 picks". */
  week?: string;
  /** A call's game, away first, each side's final score and whether it won. */
  game?: { sides: { id: string; short: string; score: number | null; winner?: boolean | null }[] } | null;
  /** Your pick on a call: what you named (a team's id, "over", "yes"...), its words as its button said them, how it went. */
  pick?: { mine: string | null; words: string; outcome: "right" | "wrong" | "off" | "waiting"; side: boolean; part?: boolean; total?: boolean; sat?: string[] } | null;
  /** A week's: your right picks, of how many games. */
  right?: number;
  of?: number;
  /** What yours came to, where they add up (Pick a few): "24.2 points", in the place of how many were right. */
  tally?: string;
  /** Everyone's place, best first (you among them). */
  seats: { name: string; place: number; you: boolean }[];
  /** Which of the couch's games on this matchup a call is, by its name there ("Over/under", "More than 44 points?"): two over/unders on one game were
   *  the same two lines in the bell (lane 6 part 59, the NHL live test). */
  which?: string | null;
  /** The others' picks on a call (their name and what they named). */
  others?: { name: string; mine: string | null }[];
}

const andList = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
/** "Riley and Sam", "Riley, Sam and 2 more": names in a push stay short. */
const names = (xs: string[]) => (xs.length <= 3 ? andList(xs) : `${xs.slice(0, 2).join(", ")} and ${xs.length - 2} more`);
const matchupOf = (g: FinalPushIn["game"]) => (g && g.sides.length === 2 ? `${g.sides[0].short} at ${g.sides[1].short}` : "Your game");

/** What a call's final said, back from its title (callPush's below): right or wrong, and on what ("Mahomes #15", "Bills to win"), or
 *  called off over a player who never got in (`off`, "Maye didn't play": neither); null for any other line. The bell counts a matchup's by it (bell-fold.ts; tests/sports-bell-fold.test.js reads both together). */
export function callSaid(title: string): { right: boolean; what: string; off?: true } | null {
  const off = /^Called off: (.+ didn't play)$/.exec(title);
  if (off) return { right: false, what: off[1], off: true };
  const said = /^(Right|Wrong): you said (.+)$/.exec(title);
  if (said) return { right: said[1] === "Right", what: said[2] };
  const won = /^You were (right|wrong): (.+?)( won)?$/.exec(title);
  return won ? { right: won[1] === "right", what: won[3] ? `${won[2]} to win` : won[2] } : null;
}

/** A call's final: "You were right: Eagles won · 24 to 17 · Riley and Sam had the Jets". Null: no pick of yours, or not settled. */
function callPush(x: FinalPushIn): { result: PushLine; held: PushLine } | null {
  const p = x.pick;
  if (!p || !p.mine || p.outcome === "waiting") return null;
  const g = x.game ?? null;
  const matchup = matchupOf(g);
  const held = { title: `${matchup} is over`, body: x.which ? `${x.which} · your pick's result is hidden` : "Your pick's result is hidden" };
  const winner = g?.sides.find((s) => s.winner) ?? null;
  const loser = winner ? g!.sides.find((s) => s.id !== winner.id) ?? null : null;
  const score = winner?.score != null && loser?.score != null ? `${winner.score} to ${loser.score}` : null;
  // As the matchup reads, away first ("Bills at Chiefs, 27 to 24").
  const final = g?.sides.length === 2 && g.sides.every((s) => s.score != null) ? `${g.sides[0].score} to ${g.sides[1].score}` : null;
  const level = !!g && g.sides.length === 2 && g.sides[0].score != null && g.sides[0].score === g.sides[1].score;
  // A player it names never got in (lane 6 part 63): its own news, whatever the score.
  if (p.outcome === "off" && p.sat) return { result: { title: `Called off: ${satWords(p.sat)}`, body: [x.which, matchup, "no points either way"].filter(Boolean).join(" · ") }, held };
  if (p.outcome === "off" || level) {
    const s = g?.sides[0]?.score;
    return { result: level ? { title: `${matchup} ended in a tie`, body: `${s} to ${s} · no winner, no points` } : { title: `${matchup} was called off`, body: "Your pick doesn't count" }, held };
  }
  const right = p.outcome === "right";
  if (!p.side) {
    // An over/under, a part's winner, a yes or no: what you said, as yours ("You were wrong: 44 or fewer" read as what happened, as "You
    // were wrong: Bills won" is), then which question of the couch's on which game, and its score. A part's (the 1st half) says no
    // score: the game's final isn't the half's ("Chiefs" over "Bills won 27 to 24" read as the game's winner). The total says its sum.
    const [a, b] = g?.sides.map((s) => s.score) ?? [];
    const how = p.part ? null : p.total && a != null && b != null ? `${a + b} in all` : final;
    return { result: { title: `${right ? "Right" : "Wrong"}: you said ${p.words}`, body: [x.which, how ? `${matchup}, ${how}` : matchup].filter(Boolean).join(" · ") }, held };
  }
  const others = x.others ?? [];
  // Who had the other side (when you were right), or who had it with you (when you were wrong).
  const said = right
    ? (() => {
        const them = others.filter((o) => o.mine && o.mine !== p.mine).map((o) => o.name);
        return them.length && loser ? `${names(them)} had the ${loser.short}` : null;
      })()
    : (() => {
        const them = others.filter((o) => o.mine && winner && o.mine === winner.id).map((o) => o.name);
        return them.length && winner ? `${names(them)} had the ${winner.short}` : null;
      })();
  return {
    result: { title: `You were ${right ? "right" : "wrong"}: ${winner ? `${winner.short} won` : matchup}`, body: [score, said].filter(Boolean).join(" · ") || matchup },
    held,
  };
}

/** A week's last final: "You won Week 12 picks · 5 of 7 right · Jordan 2nd". */
function weekPush(x: FinalPushIn): { result: PushLine; held: PushLine } | null {
  const week = x.week ?? "Your picks";
  const held = { title: `Results ready: ${week}`, body: "Your result is hidden" };
  const me = x.seats.find((s) => s.you);
  const tally = x.tally ?? (x.of ? `${x.right ?? 0} of ${x.of} right` : null);
  // Nobody's scored, so nobody has a place (Pick a few with nobody right): how yours did, as a matchup's folded picks say it.
  if (!x.seats.length && x.of && !x.right && !x.tally) return { result: { title: `${week}: ${tally}`, body: "None of your picks came in" }, held };
  if (!me || x.seats.length < 2) return { result: { title: `${week} are done`, body: tally ?? "See how you did" }, held };
  const top = x.seats.filter((s) => s.place === 1);
  if (me.place === 1 && top.length === 1) {
    const next = x.seats.filter((s) => !s.you && s.place === Math.min(...x.seats.filter((o) => !o.you).map((o) => o.place)));
    const second = next.length ? `${names(next.map((s) => s.name))} ${next.length > 1 ? "tied " : ""}${ordinal(next[0].place)}` : null;
    return { result: { title: `You won ${week}`, body: [tally, second].filter(Boolean).join(" · ") }, held };
  }
  if (me.place === 1) {
    const rest = top.filter((s) => !s.you).map((s) => s.name);
    const all = top.length === x.seats.length;
    return { result: { title: all ? `Everyone tied ${week}` : `You and ${names(rest)} tied for 1st`, body: [all ? null : week, tally].filter(Boolean).join(" · ") }, held };
  }
  const tied = x.seats.filter((s) => s.place === me.place).length > 1;
  // A tie for 1st says so, its week in the body as yours does (lane 6 part 11: "Alex and Jordan tied Week 12 picks" read cut off).
  const lead = top.length === 1 ? `${top[0].name} won ${week}` : `${names(top.map((s) => s.name))} tied for 1st`;
  return { result: { title: lead, body: [top.length === 1 ? null : week, `You were ${tied ? "tied " : ""}${ordinal(me.place)}`, tally].filter(Boolean).join(" · ") }, held };
}

/**
 * A Betting pool's final (lane 6 part 49, the bank module's bell): who won it, then your bank ("Jordan won the Betting pool on Bills at
 * Chiefs" over "Your bank 550 · up 50 · 2nd of 3"), never one of your bets read as the game's pick ("You were wrong: Under 47.5").
 * `seats`: everyone's bank, best first; `game`: "the Betting pool on Bills at Chiefs". Held: "Results ready", its bank hidden.
 */
export function bankPush(x: { game: string; start: number; seats: { name: string; place: number; you: boolean; points: number }[] }): { result: PushLine; held: PushLine } {
  const held = { title: `Results ready: ${x.game}`, body: "Your bank is hidden" };
  const me = x.seats.find((s) => s.you);
  const num = (n: number) => Math.round(n).toLocaleString("en-US");
  const d = me ? me.points - x.start : 0;
  const yours = me ? `Your bank ${num(me.points)} · ${d > 0 ? `up ${num(d)}` : d < 0 ? `down ${num(-d)}` : "even"}` : null;
  if (!me || x.seats.length < 2) return { result: { title: `${x.game} is over`, body: yours ?? "See how you did" }, held };
  const top = x.seats.filter((s) => s.place === 1);
  const tied = x.seats.filter((s) => s.place === me.place).length > 1;
  if (me.place === 1 && top.length === 1) {
    // Who's next, all of them where they share it ("Alex and Riley 550").
    const second = Math.min(...x.seats.filter((s) => !s.you).map((s) => s.place));
    const next = x.seats.filter((s) => !s.you && s.place === second);
    return { result: { title: `You won ${x.game}`, body: [yours, next.length ? `${names(next.map((s) => s.name))} ${num(next[0].points)}` : null].filter(Boolean).join(" · ") }, held };
  }
  if (me.place === 1) {
    const rest = top.filter((s) => !s.you).map((s) => s.name);
    const all = top.length === x.seats.length;
    return { result: { title: all ? `Everyone tied ${x.game}` : `You and ${names(rest)} tied for 1st`, body: yours! }, held };
  }
  const lead = top.length === 1 ? `${top[0].name} won ${x.game}` : `${names(top.map((s) => s.name))} tied for 1st`;
  return { result: { title: lead, body: [yours, `${tied ? "tied " : ""}${ordinal(me.place)} of ${x.seats.length}`].join(" · ") }, held };
}

/** The result and the held line for one person at a game's final; null when there's nothing to say yet (not settled, no pick). */
export function finalPush(x: FinalPushIn): { result: PushLine; held: PushLine } | null {
  return x.shape === "call" ? callPush(x) : weekPush(x);
}

// ---------- before the locks: picks open, a pick left, a Call it due (BACKLOG 590 (a)'s rest; the spec's table) ----------

/** "8:20 PM" the same day in `tz`, else "Thu 8:15 PM". */
export function lockWords(at: Date, now: Date, tz = "America/New_York"): string {
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: tz });
  const time = at.toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" });
  return day(at) === day(now) ? time : `${at.toLocaleDateString("en-US", { timeZone: tz, weekday: "short" })} ${time}`;
}

/** A week's picks open, none of yours made: "Week 12 picks are open · 7 games, first locks Thu 8:15 PM". */
export function picksOpenPush(x: { week: string; games: number; firstLock: Date; now: Date; tz?: string }): PushLine {
  return { title: `${x.week} are open`, body: `${x.games} ${x.games === 1 ? "game" : "games"}, first locks ${lockWords(x.firstLock, x.now, x.tz)}` };
}

/**
 * Picks still to make with the next lock near: "1 pick left · locks Sun 1:00 PM" over "Week 12 picks: Steelers at Packers". `soonest`: the
 * games that lock first (at `lock`), named; more past two counted.
 */
export function pickLeftPush(x: { week: string; left: number; lock: Date; soonest: string[]; now: Date; tz?: string }): PushLine {
  const when = lockWords(x.lock, x.now, x.tz);
  const named = x.soonest.length <= 2 ? andList(x.soonest) : `${x.soonest.slice(0, 2).join(", ")} and ${x.soonest.length - 2} more`;
  // The lock said as the Games row says it ("Pick 3 more · locks Thu 1:00 PM"): never a bare time (lane 6 part 44: "3 picks left · 1:00 PM").
  return { title: `${x.left} ${x.left === 1 ? "pick" : "picks"} left · ${x.left > x.soonest.length ? "first locks" : "locks"} ${when}`, body: `${x.week}: ${named}` };
}

/** Picks waiting in several of your games at once, one push for them all: "17 picks left in 3 games · first locks 8:15 PM" over their names. */
export function picksWaitPush(x: { left: number; games: string[]; lock: Date; now: Date; tz?: string }): PushLine {
  const named = x.games.length <= 3 ? andList(x.games) : `${x.games.slice(0, 2).join(", ")} and ${x.games.length - 2} more`;
  return { title: `${x.left} picks left in ${x.games.length} games · first locks ${lockWords(x.lock, x.now, x.tz)}`, body: named };
}

/** A Call it with your pick still to make: "Who wins Eagles at Jets?" over "Riley and Sam picked · locks 8:20 PM". */
export function callDuePush(x: { ask: string; game: string; picked: string[]; lock: Date; now: Date; tz?: string }): PushLine {
  const ask = x.ask.replace(/\?\s*$/, "");
  return { title: `${ask} ${x.game}?`, body: [x.picked.length ? `${names(x.picked)} picked` : null, `locks ${lockWords(x.lock, x.now, x.tz)}`].filter(Boolean).join(" · ") };
}

// ---------- a lineup that needs you (lane 6 part 56: lineup-due.js says when, lineup-words.ts the short list) ----------

const problemTitle = (p: LineupProblem): string =>
  p.kind === "unset"
    ? "Your lineup is empty"
    : p.kind === "empty"
    ? p.slot ? `Your ${p.slot} slot is empty` : "A starting slot is empty"
    : p.kind === "bye"
    ? `${p.name} is on a bye`
    : p.kind === "idle"
    ? `${p.name} has no game`
    : `${p.name} is ${p.code === "SUSP" ? "suspended" : "out"}`;

/**
 * A lineup that needs you, before its lock: "Kelce is on a bye · locks 1:00 PM" over "Couch Cup lineup · Week 12"; several, "3 lineup
 * slots need you · first locks 1:00 PM" over "Couch Cup lineup · Week 12: Kelce on a bye, Hill out, 1 empty RB slot". The fact and its lock
 * first (a pick left's way), where it is under it. Never a score or a result: a holder on a delay gets the same words.
 */
export function lineupPush(x: { game: string; week: string; problems: LineupProblem[]; lock: Date; lastLock?: Date; now: Date; tz?: string }): PushLine {
  const when = lockWords(x.lock, x.now, x.tz);
  const where = `${x.game} lineup · ${x.week}`;
  if (x.problems.length === 1) return { title: `${problemTitle(x.problems[0])} · locks ${when}`, body: where };
  const short = problemsShort(x.problems);
  const listed = short.slice(0, 3);
  const more = short.length - listed.length;
  // "first locks" only where they lock at different times (a pick left's way).
  const first = x.lastLock && x.lastLock.getTime() !== x.lock.getTime() ? "first locks" : "locks";
  return { title: `${x.problems.length} lineup slots need you · ${first} ${when}`, body: `${where}: ${listed.join(", ")}${more > 0 ? ` and ${more} more` : ""}` };
}

// ---------- a season-long game's week (lane 6 part 15, S3 and S4: docs/design-round/l6-p15-week-push-shape.md) ----------

export interface WeekPushIn {
  /** The week as the game names it ("Week 4"), and the game's name (its end). */
  week: string;
  name: string;
  over: boolean;
  /** Head to head by points: your week (whom, each side's points, how it went). */
  h2h?: { against: string | null; median: boolean; round: number | null; final?: boolean; result: "win" | "loss" | "tie" | null; points: number | null; theirs: number | null; right?: boolean } | null;
  /** Head to head by categories: your week's count, of how many. */
  cats?: { against: string | null; median: boolean; won: number; lost: number; n: number } | null;
  /** Head to head by points (lane 6 part 47): your next matchup as your seat stands after it (match-words.ts matchOf): the playoffs'
   *  round and whom, or out of them. The week that seeds them says what's next, never a place that's now a seed. */
  next?: { round: string | null; vs: string | null; out: boolean } | null;
  /** Your place after it (null: alone, or nothing scored), and whether you share it. */
  place: number | null;
  tied: boolean;
  /** The glance's line for the game (roto's "3rd · 4 roto points behind Cy", the end's "You won · ..."): said where no matchup is. */
  standing: string | null;
  /** A points season with no matchup (lane 6 S6): the week's points, and best ball's n (null: the whole team counts); won by weeks won
   *  (lane 6 part 50), who won the week (`top`: the others by name, whether you're among them, the top score). */
  points?: { points: number; best: number | null; top?: { names: string[]; you: boolean; points: number | null } } | null;
}

/** "112.4", "98": a week's points as the page says them. */
const pts = (n: number) => (Number.isInteger(n) ? n : Math.round(n * 10) / 10).toLocaleString("en-US");

/**
 * A season-long sports game's week, at its last final: "Week 4 · Beat Cy" over "Couch Cup · you took 8 of 9 categories · you're 2nd" (by
 * categories), "Couch Cup · 112.4 to 98.2 · you're 2nd" (by points); roto "Week 4 is in" over its standing; the last week "Couch Cup is over" over the end's
 * line. Held: "Week 4's result is ready". Null: nothing of yours to say (a bye, a week not scored).
 */
export function weekResultPush(x: WeekPushIn): { result: PushLine; held: PushLine } | null {
  const place = x.place != null ? `you're ${x.tied ? "tied " : ""}${ordinal(x.place)}` : null;
  // The game's name leads the body (two season games each have a Week 4); the end's title names it.
  const held = x.over ? { title: `${x.name}'s result is ready`, body: "Your result is hidden" } : { title: `${x.week}'s result is ready`, body: `${x.name} · your result is hidden` };
  const body = (...xs: (string | null)[]) => [x.name, ...xs].filter(Boolean).join(" · ");
  // The season ended by its championship, to the two who played it (lane 6 part 47: "Ann won · you were 2nd" the week Bo lost the title
  // game): how it was won, your side's points first.
  const fin = x.over && x.h2h?.final && x.h2h.result && x.h2h.result !== "tie" && x.h2h.points != null && x.h2h.theirs != null ? x.h2h : null;
  if (fin) {
    const them = fin.against?.split(" ")[0] ?? "They";
    const [a, b] = fin.result === "win" ? [fin.points!, fin.theirs!] : [fin.theirs!, fin.points!];
    return { result: { title: `${x.name} is over`, body: fin.result === "win" ? `You won the championship · beat ${them} ${pts(a)} to ${pts(b)}` : `${them} won the championship · beat you ${pts(a)} to ${pts(b)}` }, held };
  }
  if (x.over) return x.standing ? { result: { title: `${x.name} is over`, body: x.standing }, held } : null;
  // Said as done ("You beat Cy": "Beat Cy" read as an order, part 15's cold read); against the others' middle, as the glances say it
  // (lane 6 part 47: "Bottom half" never said what it was the bottom half of).
  const verdict = (r: "win" | "loss" | "tie", g: { against: string | null; median: boolean }) => {
    if (g.median || !g.against) return r === "win" ? "You beat the middle" : r === "loss" ? "You lost to the middle" : "You tied the middle";
    const them = g.against.split(" ")[0];
    return r === "win" ? `You beat ${them}` : r === "loss" ? `You lost to ${them}` : `You tied ${them}`;
  };
  if (x.cats) {
    const c = x.cats;
    const r = c.won > c.lost ? "win" : c.won < c.lost ? "loss" : "tie";
    return { result: { title: `${x.week} · ${verdict(r, c)}`, body: body(`you took ${c.won} of ${c.n} categories`, place) }, held };
  }
  if (x.h2h) {
    const h = x.h2h;
    if (!h.result || h.points == null) return null;
    // Picks right (lane 6 part 52, the Head-to-head pick'em): the count, "6 right to 4", never "6 to 4" read as points.
    const score = h.right ? (h.theirs != null ? `${pts(h.points)} right to ${pts(h.theirs)}` : `${pts(h.points)} right`) : h.theirs != null ? `${pts(h.points)} to ${pts(h.theirs)}` : `${pts(h.points)} points`;
    // The playoffs, as the page names them (lane 6 part 16: Week 17's "playoffs · you're 1st" where the page said "The championship ·
    // You won it"): the championship's result is the title, a round's number in the body, and never the place (a seed, not a result).
    const them = h.against?.split(" ")[0] ?? null;
    if (h.final && h.result !== "tie")
      return { result: { title: `${x.week} · You ${h.result === "win" ? "won" : "lost"} the championship`, body: body(them ? `${h.result === "win" ? "beat" : "lost to"} ${them}` : null, score) }, held };
    // The week that seeds the playoffs (lane 6 part 47: "you're 2nd" the week Bo made the championship): what's next, never the seed.
    const n = h.round == null ? (x.next ?? null) : null;
    const vs = n?.vs?.split(" ")[0] ?? null;
    const next = n?.out ? "out of the playoffs" : n?.round ? (n.round === "Final" ? (vs ? `you play ${vs} for the title` : "you're in the championship") : `${n.round}${vs ? ` against ${vs}` : ""} next`) : null;
    return { result: { title: `${x.week} · ${verdict(h.result, h)}`, body: h.round != null ? body(`playoffs round ${h.round}`, score) : body(score, next ?? place) }, held };
  }
  // Won by weeks won (lane 6 part 50): the week's news is who won it, the season after ("Week 4 · Ann won the week" over "Weekly high
  // score · you scored 142.9 to Ann's 151.8 · 1 week won · Ann has 3"; it said "You're 2nd", the season's place, as the week's news).
  const top = x.points?.top;
  if (top && (top.you || top.names.length)) {
    const them = top.names.map((n) => n.split(" ")[0]);
    const who = top.you ? (them.length ? `You and ${them.length > 1 ? `${them.length} others` : them[0]} tied for the week` : "You won the week") : them.length > 1 ? `${names(them)} tied for the week` : `${them[0]} won the week`;
    const score = top.you ? (them.length ? `${pts(x.points!.points)} each` : `${pts(x.points!.points)}, the top score`) : top.points != null ? `you scored ${pts(x.points!.points)} to ${them.length > 1 ? "their" : `${them[0]}'s`} ${pts(top.points)}` : `you scored ${pts(x.points!.points)}`;
    // The standing less its place (the place is the season's, said by the weeks: "1 week won · Ann has 3").
    const rest = x.standing ? x.standing.split(" · ").filter((s) => !/^(Tied )?\d+(st|nd|rd|th)$/.test(s)) : [];
    return { result: { title: `${x.week} · ${who}`, body: body(score, ...rest) }, held };
  }
  // Roto (no matchup): the place is the verdict ("Week 4 · You're 3rd" over "Couch Cup · 4 roto points behind Cy").
  if (!x.standing) return null;
  const [head, ...rest] = x.standing.split(" · ");
  const placed = /^(Tied )?\d+(st|nd|rd|th)$/.test(head);
  // Best ball's week (lane 6 S6): what counted, the catalog's "Your best 9 scored 192.2", before the gap.
  const scored = x.points ? `${x.points.best ? `your best ${x.points.best}` : "your team"} scored ${pts(x.points.points)}` : null;
  return { result: { title: placed ? `${x.week} · You're ${head.replace(/^Tied/, "tied")}` : `${x.week} is in`, body: placed ? body(scored, ...rest) : body(scored, x.standing) }, held };
}

// ---------- Squares (lane 6 part 15, S5: docs/design-round/l6-p15-week-push-shape.md) ----------

/** A pay's words: "the 1st quarter", "the half", "the final score" (`word`: the sport's period, "quarter"). The last pay is the final
 *  score's square, never "the final" alone (lane 6 part 39: "You won the final" read as winning the game). */
export function payWords(at: number | "half" | "final", word = "period", regulation = 4): string {
  if (at === "final") return "the final score";
  if (at === "half" || (regulation % 2 === 0 && regulation > 2 && at === regulation / 2)) return "the half";
  return `the ${ordinal(at)} ${word}`;
}

/**
 * A pay, to its winner alone and only while they see the score (told to them alone, a held winner's push would say they'd won): "Your
 * square won the half" over "Bills at Chiefs · 7–3 · 1 point".
 */
export function squaresPayPush(x: { game: string; at: string; digits: string; points: number }): PushLine {
  return { title: `${x.game} · Your square won ${x.at}`, body: `Squares · ${x.digits} · ${x.points} ${x.points === 1 ? "point" : "points"}` };
}

/**
 * A call on one game that came true before its final (lane 6 part 40: an Over passing its line, a part's winner at its end), to those
 * who made it alone and only while they see the score, as a squares pay is told: "Your call came true: Over 41.5" over "Eagles at
 * Jets · 45 points so far"; "Your call came true: Eagles won the 1st half" over "Eagles at Jets · 14 to 10". One that failed comes
 * with the final's line, never early. `which`: the couch's game it's in, as finalPush says it.
 */
export function callTruePush(x: { game: string; which?: string | null; call: { line: number; asked?: boolean; total: number; word?: string } | { side: string; the: string; score: [number, number] } }): PushLine {
  const c = x.call;
  const on = [x.which, x.game].filter(Boolean).join(" · ");
  if ("line" in c) return { title: `Your call came true: ${totalSaid("over", c.line, c.asked)}`, body: `${on} · ${c.total} ${c.word ?? "points"} so far` };
  return { title: `Your call came true: ${c.side} won ${c.the}`, body: `${on} · ${c.score[0]} to ${c.score[1]}` };
}

/** A one-game game with nothing to pick at its final (a Game-night draft, lane 6 part 59), how it ended first, as Squares' final says:
 *  "Bills at Chiefs · Sam won · you were 2nd" over "A draft"; held, "Bills at Chiefs is over" over "A draft · your result is hidden".
 *  Null: no result to say. */
export function gameEndPush(x: { game: string; which: string; standing: string | null }): { result: PushLine; held: PushLine } | null {
  if (!x.standing) return null;
  return { result: { title: `${x.game} · ${x.standing}`, body: x.which }, held: { title: `${x.game} is over`, body: `${x.which} · your result is hidden` } };
}

/**
 * The final, to everyone playing (held as a final is): "You won 3 points in Squares" over "Bills at Chiefs · the half and the final";
 * "Sam won 3 points in Squares" over "Bills at Chiefs · none for you"; "Squares is over" when no square won. Held: "Bills at Chiefs is
 * over" over "Squares · your result is hidden".
 */
export function squaresEndPush(x: { game: string; name: string; won: { at: string; points: number }[]; leader: { name: string; points: number; each?: boolean } | null }): { result: PushLine; held: PushLine } {
  const held = { title: `${x.game} is over`, body: `${x.name} · your result is hidden` };
  const pts = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
  if (x.won.length) {
    const total = x.won.reduce((t, p) => t + p.points, 0);
    // Somebody won more: they lead, as the board does (lane 6 part 65).
    if (x.leader && x.leader.points > total) return { result: { title: `${x.game} · ${x.leader.name} won with ${pts(x.leader.points)}${x.leader.each ? " each" : ""}`, body: `${x.name} · you had ${total}` }, held };
    return { result: { title: `${x.game} · You won ${pts(total)}`, body: `${x.name} · ${andList(x.won.map((p) => p.at))}` }, held };
  }
  if (x.leader && x.leader.points > 0) return { result: { title: `${x.game} · ${x.leader.name} won ${pts(x.leader.points)}${x.leader.each ? " each" : ""}`, body: `${x.name} · none for you` }, held };
  return { result: { title: `${x.game} is over`, body: `${x.name} · no square won` }, held };
}
