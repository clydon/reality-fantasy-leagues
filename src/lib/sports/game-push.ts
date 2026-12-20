import { ordinal } from "../game/modules";

// The push and the bell's line when a sports game of picks is over (lane 6 of the game-type plan, BACKLOG 590 (a); the table in
// docs/design-round/l6-glance-spec.md): one at a Call it's final, one at a week's last final, never one a score or a game of a slate.
// Each is said twice: the result, for someone whose shield is off or who has shown every game it rests on, and the held line, for
// everyone else (sports are held by default), which the bell turns into the result once they show it. Pure:
// tests/sports-game-push.test.js; the sender is src/lib/server/sports/game-pushes.ts.

export interface PushLine {
  title: string;
  body: string;
}

export interface FinalPushIn {
  /** A Call it (one game) or a week's picks. */
  shape: "call" | "week";
  /** A week's: "Week 12 picks". */
  week?: string;
  /** A call's game, away first, each side's final score and whether it won. */
  game?: { sides: { id: string; short: string; score: number | null; winner?: boolean | null }[] } | null;
  /** Your pick on a call: what you named (a team's id, "over", "yes"...), its words as its button said them, how it went. */
  pick?: { mine: string | null; words: string; outcome: "right" | "wrong" | "off" | "waiting"; side: boolean } | null;
  /** A week's: your right picks, of how many games. */
  right?: number;
  of?: number;
  /** Everyone's place, best first (you among them). */
  seats: { name: string; place: number; you: boolean }[];
  /** The others' picks on a call (their name and what they named). */
  others?: { name: string; mine: string | null }[];
}

const andList = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
/** "Riley and Sam", "Riley, Sam and 2 more": names in a push stay short. */
const names = (xs: string[]) => (xs.length <= 3 ? andList(xs) : `${xs.slice(0, 2).join(", ")} and ${xs.length - 2} more`);
const matchupOf = (g: FinalPushIn["game"]) => (g && g.sides.length === 2 ? `${g.sides[0].short} at ${g.sides[1].short}` : "Your game");

/** A call's final: "You were right: Eagles won · 24 to 17 · Riley and Sam had the Jets". Null: no pick of yours, or not settled. */
function callPush(x: FinalPushIn): { result: PushLine; held: PushLine } | null {
  const p = x.pick;
  if (!p || !p.mine || p.outcome === "waiting") return null;
  const g = x.game ?? null;
  const matchup = matchupOf(g);
  const held = { title: `${matchup} is over`, body: "Your pick's result is waiting" };
  const winner = g?.sides.find((s) => s.winner) ?? null;
  const loser = winner ? g!.sides.find((s) => s.id !== winner.id) ?? null : null;
  const score = winner?.score != null && loser?.score != null ? `${winner.score} to ${loser.score}` : null;
  const level = !!g && g.sides.length === 2 && g.sides[0].score != null && g.sides[0].score === g.sides[1].score;
  if (p.outcome === "off" || level) {
    const s = g?.sides[0]?.score;
    return { result: level ? { title: `${matchup} ended in a tie`, body: `${s} to ${s} · no winner, no points` } : { title: `${matchup} was called off`, body: "Your pick doesn't count" }, held };
  }
  const right = p.outcome === "right";
  if (!p.side) {
    // An over/under, a part's winner, a yes or no: what you said, then the game.
    return { result: { title: `You were ${right ? "right" : "wrong"}: ${p.words}`, body: [matchup, winner ? `${winner.short} won${score ? ` ${score}` : ""}` : null].filter(Boolean).join(" · ") }, held };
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
  const held = { title: `Results ready: ${week}`, body: "Your result is waiting" };
  const me = x.seats.find((s) => s.you);
  const tally = x.of ? `${x.right ?? 0} of ${x.of} right` : null;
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
 * Picks still to make with the next lock near: "1 pick left · Sun 1:00 PM" over "Week 12 picks: Steelers at Packers". `soonest`: the
 * games that lock first (at `lock`), named; more past two counted.
 */
export function pickLeftPush(x: { week: string; left: number; lock: Date; soonest: string[]; now: Date; tz?: string }): PushLine {
  const when = lockWords(x.lock, x.now, x.tz);
  const named = x.soonest.length <= 2 ? andList(x.soonest) : `${x.soonest.slice(0, 2).join(", ")} and ${x.soonest.length - 2} more`;
  return { title: `${x.left} ${x.left === 1 ? "pick" : "picks"} left · ${x.left > x.soonest.length ? "first locks " : ""}${when}`, body: `${x.week}: ${named}` };
}

/** A Call it with your pick still to make: "Who wins Eagles at Jets?" over "Riley and Sam picked · locks 8:20 PM". */
export function callDuePush(x: { ask: string; game: string; picked: string[]; lock: Date; now: Date; tz?: string }): PushLine {
  const ask = x.ask.replace(/\?\s*$/, "");
  return { title: `${ask} ${x.game}?`, body: [x.picked.length ? `${names(x.picked)} picked` : null, `locks ${lockWords(x.lock, x.now, x.tz)}`].filter(Boolean).join(" · ") };
}
