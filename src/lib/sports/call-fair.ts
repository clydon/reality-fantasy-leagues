// What's fair on a mid-game call (the user, 2026-12-27: "A minute is probably fine. If something in the game causes the call to be invalid it should be
// closed, refunded and a new one created"). Two things, both read from the plays and from nothing else, so that every
// phone, the room's list and our server say the same of the same call whenever they look:
//
// - `changesAt`: the snap that settles it, or plainly changes how likely it is. An answer given before somebody could have seen that snap counts, whatever
//   it comes to; one given after it comes back to them (`tooLate`). ESPN files a play 30 to 90 seconds after it's run and a television's up to a minute
//   behind, so a call can't be shut as it happens: it's looked at afterwards, by when the snap was, when they tapped, and how far behind they'd said they
//   were. Over 2025's 272 games, asked as late as ESPN's feed has it, 91 in 100 calls have their whole minute before the next snap and 96 before one that
//   changes anything (scripts/dev-test/calls-minute.js).
// - `calledOff`: why it's stopped making sense, if it has: whoever it's about was hurt before he'd touched the ball again; the play that made the break was
//   taken back; the drive it's about was never theirs. Every chip goes back, and it's nobody's right or wrong. Once it's so it stays so, whatever's played
//   after: the next question's been asked by then.
//
// Pure; tests/call-fair.test.js.
import { keptPlays } from "./final";
import { hurtIn } from "./live-status";
import type { MakeAsk } from "./make-game";
import { quickOf } from "./quick";
import type { Play } from "./sport";
import { statBy, windowFirst } from "./window";

/** A call as this file needs it: its break's play and time, and what it asks. */
export interface FairCall {
  id: string;
  at: number;
  make: MakeAsk;
  /** Till when it was worth bringing up: one that never ends wasn't asked at a break (call-prompt.ts bestCalls). A room sends that as 0, and a phone keeps it as nothing. */
  until?: number | null;
  /** When it came up, by the clock the snaps are told by; not said, or null, where nobody knows. */
  opened?: number | null;
}
export type Side = { id: string; abbr?: string | null };
export type Someone = { id: string; name: string; team: string | null; position?: string | null };

/**
 * From when a couch's calls go by these rules: 6:30 PM in the East, December 27, 2026, after they were live and before that night's game. Nobody keeps a table: it's worked out from the answers every time it's read,
 * so a rule that reached back would move somebody's points on a night they've seen the end of. An answer from before is kept with a moment that only had to be before the next play of any kind, which can be
 * after the snap these rules go by. So a call goes for ever by the rule it was asked under, told by its own break's time, on our server and on every phone alike (`byNewRules`). A room's have
 * been by these since the rooms did, and none outlives its night.
 */
export const COUCH_FAIR_FROM = Date.parse("2026-12-27T23:30:00Z");
/** Whether a couch's call is one of those. (A check's stand-in league replays old games, by the rules there are now.) */
export const byNewRules = (at: number, league: string): boolean => at >= COUCH_FAIR_FROM || /\/zt-/.test(league);

/** `hurt`: whoever it's about; `back`: the play it came after; `none`: the drive was never theirs; `late`: it had begun before anybody was asked. */
export type OffWhy = "hurt" | "back" | "none" | "late";
export interface Off {
  why: OffWhy;
  /** The play that says so, on the game's timeline (ms). */
  at: number;
  /** Who's hurt, by ESPN's number for him. */
  who?: string;
}

const PAUSE = /timeout|warning|^end/;
const bare = (id: string) => id.replace(/^[a-z]+:/, "");
/** When a play was run: its own time, before a flag's or a review's moved it on to when TV told its outcome (sport.ts holdOutcomes). */
export const snapOf = (p: Pick<Play, "at" | "ran"> | undefined) => (p?.ran ?? p?.at ? Date.parse((p.ran ?? p.at)!) : NaN);
const timeOf = (p: Play) => (p.at ? Date.parse(p.at) : NaN);
const sum = (p: Play | undefined) => Object.values(p?.score ?? {}).reduce((n, v) => n + v, 0);
const ballOf = (p: Play) => (p.spot?.sport === "football" ? p.spot.ball : null);
/** A kick that begins a drive: nobody's snapped it. One a flag's made them do again is filed as something else. */
const kick = (p: Play) => p.kind === "kickoff" || /\bkicks (onside )?-?\d+ yards? from\b/.test(p.text);
/** The ball's gone over in the middle of things: never a kick's doing. */
const turned = (p: Play) => p.kind !== "punt" && !kick(p) && !PAUSE.test(p.kind) && !!p.team && !!ballOf(p) && ballOf(p) !== p.team;
/** So many yards on one play moves what's likely of a score. */
const BIG = 20;
const big = (p: Play) => Object.values(p.deltas ?? {}).some((d) => (d.PYDS ?? 0) >= BIG || (d.RYDS ?? 0) >= BIG);

/** The play a call came after, by its number: the call's own, but for the second one a long break has, which is that and a ".3" (ask-football.ts, the 2nd half's own). */
export const playOf = (id: string) => id.replace(/\.\d$/, "");
/** Where a call's break is among the plays: the first after it. One ESPN's written again under another id is found by its time. */
function after(plays: Play[], c: Pick<FairCall, "id" | "at">): number {
  const i = plays.findIndex((p) => p.id === playOf(c.id));
  if (i >= 0) return i + 1;
  const k = plays.findIndex((p) => timeOf(p) > c.at);
  return k < 0 ? plays.length : k;
}

/** One part in this many of what somebody has left to get is a good part of it. */
const GOOD_PART = 5;

/** Whoever a call's about, by ESPN's numbers. */
export function peopleOf(make: MakeAsk): string[] {
  const a = make.part?.asks;
  return a?.kind === "total" ? (a.of ? [bare(a.of)] : []) : a?.kind === "more" ? a.of.map((x) => bare(x.id)) : a?.kind === "quick" ? [a.who, a.and].flatMap((x) => (x ? [bare(x)] : [])) : [];
}

/**
 * The first play after a call that settles it or plainly changes it, or null while there's none. A score or the ball going over does, whatever it asks.
 * What's about a drive, or the next score, or one last drive before the half: its first snap from scrimmage (a kick into the end zone tells nobody
 * anything). A player's number: a play that adds to it. Both teams' points: a gain of twenty. (Those two, only from when it came up: a carry that everybody
 * had seen by then gives nobody anything on anybody, and the first question of a night comes up in the middle of a drive.) A quick one, whatever it's about: the next play that's played.
 * Unless it wasn't asked at a break: in a sport whose questions are all quick ones, somebody who walks in is asked about the rest of a half with the ball in play, and a play goes by every few seconds. That one's
 * changed by what settles it, and from when it came up by a fifth of what it's waiting on (two of somebody's ten points) or a score, where one of those is seldom.
 */
export function changer(c: FairCall, all: Play[]): Play | null {
  const plays = all.filter((p) => !p.final);
  const [part, a] = [c.make.part, c.make.part?.asks];
  if (!part) return null;
  let from = after(plays, c);
  // A drive's, or a half's, hasn't begun till its own first play.
  if (part.from.kind === "next-unit" || part.from.kind === "period") {
    const kept = keptPlays(plays);
    const w = windowFirst(kept, part);
    if (w == null) return null;
    from = Math.max(from, plays.findIndex((p) => p.id === kept[w].id));
  }
  const soon = part.to.kind === "unit" || part.to.kind === "score" || a?.kind === "quick" || (a?.kind === "scores" && !a.team);
  const quick = quickOf(a);
  const who = peopleOf(c.make);
  const stat = a && "stat" in a ? a.stat : null;
  const to = a?.kind === "total" && a.of ? a : null;
  const walked = quick && (c.until === 0 || c.until === null || c.until === Infinity) ? { done: quick.sport.came(quick.a, plays, from - 1, false).at, on: (k: number) => quick.sport.standing?.(quick.a, plays.slice(0, k)) } : null;
  let n = to?.of && stat ? statBy(plays, to.of, stat, from) : 0;
  for (let i = from; i < plays.length; i++) {
    const p = plays[i];
    if (walked) {
      if (walked.done != null && timeOf(p) >= walked.done) return p;
      if (c.opened != null && snapOf(p) <= c.opened) continue;
      const [was, now] = [walked.on(i), walked.on(i + 1)];
      if ((quick!.sport.swings && sum(p) !== sum(plays[i - 1])) || (was && now && (now.now - was.now) * GOOD_PART >= was.to - was.now && now.now > was.now)) return p;
      continue;
    }
    // There already is there already, whenever it came up.
    if (to && stat && (n += p.deltas?.[who[0]]?.[stat] ?? 0) >= to.to) return p;
    if (sum(p) !== sum(plays[i - 1]) || turned(p)) return p;
    // The part's own end, with nothing having come of it.
    if (part.to.kind === "period" && p.period >= part.to.period && /^end/.test(p.kind)) return p;
    if (quick ? !quick.sport.snap(p) : PAUSE.test(p.kind) || kick(p)) continue;
    if (soon) return p;
    const seen = c.opened != null && snapOf(p) <= c.opened;
    if (!seen && (who.length ? who.some((id) => stat && (p.deltas?.[id]?.[stat] ?? 0) !== 0) : big(p))) return p;
  }
  return null;
}
export const changesAt = (c: FairCall, plays: Play[]): number | null => ((p) => (p ? snapOf(p) : null))(changer(c, plays));

/** Whether an answer came after whoever gave it could have seen what changed it. `t`: when it was tapped; `behind`: how far behind the game their
 *  television is (seconds), as they'd said before it was asked. A television's never ahead of the snap. */
export const tooLate = (t: number, behind: number | undefined, changes: number | null) => changes != null && t - (behind ?? 0) * 1_000 >= changes;

/** The clock on the wall as a moment of the game: when somebody watching live tapped, to be held to a snap by. A recording's plays weren't run today, and nor is one asked about twenty minutes after
 *  the last of them: then it's `else_`, whatever the phone reckons. */
export function onTheWall(plays: { at: string | null }[], wall: number, else_: number): number {
  const last = plays.findLast((p) => p.at)?.at;
  return last && Math.abs(wall - Date.parse(last)) < 20 * 60_000 ? wall : else_;
}

/** ESPN has hardly ever been longer than this with a play while somebody was there to see it come. */
const COMES_MOST_MS = 4 * 60_000;
/** A moment live, for what to ask. `at`: when the last play was run; `came`: when it reached this phone, null where it was there already. It's as old as when it came, or its break would be over before
 *  it was shown; but one that was minutes old by then only came in because the phone had been put down, and that's as old as it is: taken up again in an intermission, there's its question to answer. */
export const liveMoment = (at: number, came: number | null, now: number): number => Math.min(now, came != null && came - at <= COMES_MOST_MS ? at + (now - came) : now);

/** Hurt this soon after a call was asked (its break's time), he wasn't there to be asked about. Later, he'd been playing, and it stands as it's played. */
const HURT_MS = 4 * 60_000;
/** A break this near a call's is the same one, under another id (call-prompt.ts SAME_BREAK_MS). */
const NEAR_MS = 4 * 60_000;
/** The words of a play that's been looked at again, or never was. */
const TAKEN = /reversed|no play|nullified|overturned/i;

/** `isBreak`: whether a play makes a break at all, which is call-prompt.ts's to say (breakAt). */
export function calledOff(c: FairCall, all: Play[], o: { sides: Side[]; people: Someone[]; isBreak: (plays: Play[], i: number) => boolean }): Off | null {
  const plays = all.filter((p) => !p.final);
  const [part, a] = [c.make.part, c.make.part?.asks];
  if (!part) return null;
  const quick = quickOf(a);
  const i = plays.findIndex((p) => p.id === playOf(c.id));
  const from = after(plays, c);
  const out: Off[] = [];

  // Hurt, or ruled out, before he's added anything since. The break's own play says so too, once somebody's written it there.
  const who = peopleOf(c.make);
  const stat = quick?.sport.touch ?? (a && "stat" in a ? a.stat : null);
  const playing = new Set(who);
  for (let k = Math.max(0, from - 1); who.length && k < plays.length && playing.size && timeOf(plays[k]) <= c.at + HURT_MS; k++) {
    const p = plays[k];
    if (k >= from) for (const id of playing) if (stat && Object.values(p.deltas?.[id] ?? {}).some((n) => n !== 0)) playing.delete(id);
    const hurt = hurtIn(p, o.people, o.sides.map((s) => ({ id: s.id, abbreviation: s.abbr ?? null }))).find((id) => playing.has(id));
    if (hurt) {
      out.push({ why: "hurt", at: Math.max(c.at, timeOf(p)), who: hurt });
      break;
    }
  }

  // The play the break came from isn't one any more: a review, or a flag. At once where its own words say so; else once there's been a snap since, by when it's been put right for good.
  if (Number.isFinite(c.until ?? NaN) && c.until !== 0 && part.from.kind !== "start") {
    const next = plays.slice(from).find((p) => !PAUSE.test(p.kind));
    if (i >= 0 ? !o.isBreak(plays, i) && (TAKEN.test(plays[i].text) || next) : next && !plays.some((p, k) => Math.abs(timeOf(p) - c.at) < NEAR_MS && o.isBreak(plays, k))) out.push({ why: "back", at: Math.max(c.at, i >= 0 ? timeOf(plays[i]) : timeOf(next!)) });
  }

  // A drive that was about to be theirs, and wasn't.
  if (quick?.sport.next(quick.a)) {
    const first = plays.slice(from).find(quick.sport.snap);
    if (first?.team && first.team !== quick.a.team) out.push({ why: "none", at: timeOf(first) });
  }
  // "Do the Jets score on their next drive?", and it was never theirs: a kick got back by the side that kicked it.
  if (part.to.kind === "unit" && a?.kind === "scores" && a.team) {
    const kept = keptPlays(plays);
    const w = windowFirst(kept, part);
    const first = w == null ? -1 : plays.findIndex((p) => p.id === kept[w].id);
    for (let k = first; k >= 0 && k < plays.length; k++) {
      const p = plays[k];
      if (sum(p) !== sum(plays[k - 1])) break;
      if (PAUSE.test(p.kind) || kick(p) || !p.team) continue;
      if (p.team !== a.team) out.push({ why: "none", at: timeOf(p) });
      break;
    }
  }
  return out.sort((x, y) => x.at - y.at)[0] ?? null;
}
