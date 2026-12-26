// A game's table at your own moment on one of its games (lane 6 part 33, the NFL live test's bug 3: behind live on your own clock the
// watch along read the server's tables, which are live's, so it said "–" and "Table hidden" where a holder should see where they stand).
// The server's totals are everything counted so far; what this game put in them (matchup-couch.ts `counted`: a pick's, a week's pick
// of it, Pick a few's, once it's settled) comes back out until your clock reaches its final, so nothing past your moment is in the
// places. Before it's settled live nothing of it is counted anywhere, so the server's table is already your moment's. Pure: the watch
// along (src/new/sports/watch-yours.tsx, live-view.tsx) and tests/sports-moment-table.test.js share it.

import { cents, statLine } from "../game/sequence/stats";
import { tally } from "./slate-standings";

export interface MomentSeat {
  playerId: string;
  total: number;
}

/** Everyone's total and place at your moment, best first: level people share a place ("T2"). `counted`: this game's points in each
 *  seat's total, by player id (null: none counted yet); `over`: the final reached on your clock (everything counted is yours to see);
 *  `share`: what this game would give each seat if it ended at your moment (a one-game pick's side ahead, Pick a few's leaders), put
 *  in where it isn't counted for you yet. */
export function tableAtMoment<T extends MomentSeat>(rows: T[], counted: Record<string, number> | null, over: boolean, share: Record<string, number> | null = null): (T & { place: number; rank: string })[] {
  const total = (r: T) => (over && counted ? r.total : r.total - (counted?.[r.playerId] ?? 0) + (share?.[r.playerId] ?? 0));
  const at = rows.map((r) => ({ ...r, total: Math.round(total(r) * 10) / 10 }));
  at.sort((a, b) => b.total - a.total);
  return at.map((r) => {
    const place = 1 + at.filter((x) => x.total > r.total).length;
    const tied = at.filter((x) => x.total === r.total).length > 1;
    return { ...r, place, rank: tied ? `T${place}` : String(place) };
  });
}

/** Your moment on a game's own clock now, on your own clock (lane 6 part 33): a synced clock's, running on from when it was kept (clock.ts
 *  momentOf), else the place's when you left it on your own clock; null live, or with no moment kept. */
export function ownMoment(
  clock: { mode: string; at?: number; wall?: number; running?: boolean } | null,
  place: { mode: "live" | "synced"; moment: number | null; wall: number; running: boolean } | null,
  now: number
): number | null {
  if (clock?.mode === "synced" && typeof clock.at === "number" && typeof clock.wall === "number") return Math.min(clock.running ? clock.at + (now - clock.wall) : clock.at, now);
  if (place?.mode === "synced" && place.moment !== null) return Math.min(place.running ? place.moment + (now - place.wall) : place.moment, now);
  return null;
}

/** Whether your own clock on a game is short of its final now (lane 6 part 33: the bell holds its result till then; sports/places.ts
 *  behindOn). Live, or no moment: not behind. `finalAt`: the game's final as kept (null: not final yet, so behind). */
export function behindAt(
  clock: { mode: string; at?: number; wall?: number; running?: boolean } | null,
  place: { mode: "live" | "synced"; moment: number | null; wall: number; running: boolean } | null,
  finalAt: number | null,
  now: number
): boolean {
  const moment = ownMoment(clock, place, now);
  if (moment === null) return false;
  return finalAt === null || moment < finalAt;
}

/** A play that ends its period: ESPN's "end-period" and "end-of-half" (football, basketball), hockey's "period-end". */
export const endsPeriod = (kind: string | null | undefined) => !!kind && kind !== "end-delay" && (/^end(-|$)/.test(kind) || kind === "period-end");

/** When a period's end shows on your own clock (lane 6 part 34, Squares' pays held for an own clock): its own end play, else the next
 *  period's first play (the watch along counts a period over at either: watch-yours.tsx endsAt; the NHL live test: an intermission's
 *  eighteen minutes held the 1st's pay till the 2nd's faceoff); null while neither has come. `at`: a play's time as ESPN stamps it
 *  (ISO) or ms. */
export function periodEndAt(plays: { at?: string | number | null; period: number; final?: boolean; kind?: string | null }[], period: number): number | null {
  const ms = (at: string | number) => (typeof at === "number" ? at : Date.parse(at));
  const end = plays.find((p) => p.period === period && !p.final && p.at != null && endsPeriod(p.kind) && Number.isFinite(ms(p.at)));
  if (end) return ms(end.at!);
  let out: number | null = null;
  for (const p of plays) {
    if (p.final || p.period <= period || p.at == null) continue;
    const ms = typeof p.at === "number" ? p.at : Date.parse(p.at);
    if (Number.isFinite(ms) && (out === null || ms < out)) out = ms;
  }
  return out;
}

/** When a notice kept till your clock reaches a moment shows in the bell (lane 6 part 34, Squares' pays; notify-prefs.ts readNotes):
 *  null while your clock on its game is short of `until.at`; else when your clock got there (`yours.reached`), never before it was
 *  kept. No `until`, or not on your own clock on that game (live, or the place forgotten): when it was kept. */
export function shownAt(kept: number, until: { event: string; at: number } | null, yours: { moment: number; reached: (m: number) => number } | undefined): number | null {
  if (!until || !yours) return kept;
  return yours.moment < until.at ? null : Math.max(kept, yours.reached(until.at));
}

/** A final kept from someone behind live on one of its games as it ended: `events` theirs to catch up on, `morning` when it's said anyway. */
export interface Waits {
  events: string[];
  morning: number;
}

/**
 * When a final's line shows in the bell of someone who was behind on it as it ended (lane 6 part 65; the main session, 2026-12-22: "a late
 * notice costs nothing, an early one spoils it"), and whether it may only say that it's over. Not before they've caught up on every
 * game of it (`behind` false: their clock at its end, live again, or the score shown), new from when they did (`caught`); still behind the
 * next morning, from then, as a line that says it's there to see. Null while it waits.
 */
export function waitedAt(kept: number, w: Waits, behind: (event: string) => boolean, caught: (event: string) => number | null, now: number): { at: number; waiting: boolean } | null {
  if (w.events.some(behind)) return now < w.morning ? null : { at: Math.max(kept, w.morning), waiting: true };
  const at = Math.max(kept, ...w.events.map((e) => caught(e) ?? 0));
  return { at: Math.min(at, Math.max(kept, w.morning)), waiting: false };
}

/**
 * A week's Pick'em counted as it goes, at your moment (lane 6 part 34, the NFL live test's bug 3: the engine counts the week only at
 * its last final, so its chip read "–" and its row "Nothing scored yet" all week, live and behind): the slate's tally (slate-standings.ts
 * tally, the slate page's own count) over the finals you've seen (`seen`: the shield's test, the phone's useGameScores) and this game
 * as it stands at your moment (`here`: the side ahead, or its winner at your final; "void" level at the final; null before it's
 * begun or level), each right pick worth `points` (times its confidence where the week ranks). By player id. A display: the engine's
 * count stands once it's made (the watch along then takes only this game: `counted`).
 */
export function weekShare(
  week: { games: { id: string; winner: string | null }[]; picks: { playerId: string; picks: Record<string, string>; times: Record<string, number> }[] },
  points: number,
  event: string,
  here: string | null,
  seen: (id: string) => boolean
): Record<string, number> {
  const games = week.games.map((g) => ({ id: g.id, sides: ["", ""] as [string, string], result: g.id === event ? here : seen(g.id) ? g.winner : null }));
  if (!games.some((g) => g.id === event)) games.push({ id: event, sides: ["", ""], result: here });
  const ranked = week.picks.some((p) => Object.keys(p.times).length);
  if (!ranked) return Object.fromEntries(tally(week.picks.map((p) => ({ id: p.playerId, name: p.playerId, you: false, picks: p.picks })), games).map((r) => [r.id, r.points * points]));
  return Object.fromEntries(
    week.picks.map((p) => [p.playerId, games.reduce((n, g) => n + (g.result && g.result !== "void" && p.picks[g.id] === g.result ? (p.times[g.id] ?? 1) * points : 0), 0)])
  );
}

/** The side ahead at your moment; null before the start, or level. */
export function sideAhead(at: { started: boolean; score: Record<string, number> }): string | null {
  const s = Object.entries(at.score).sort((a, b) => b[1] - a[1]);
  return at.started && s.length > 1 && s[0][1] !== s[1][1] ? s[0][0] : null;
}

/** A week's Pick'em's share at your moment (the watch along's momentShare): before the engine has counted the week (`counted` null),
 *  weekShare over the finals you've seen with this game at your moment; once it has, this game's pick alone (the table takes its
 *  counted points out till your final). This game at your moment: the side ahead, "void" level at your final, else nothing. Null
 *  while nothing of the week can count yet for you (this game not begun at your moment and no final of it seen). */
export function weekAtMoment(
  week: { games: { id: string; winner: string | null }[]; picks: { playerId: string; picks: Record<string, string>; times: Record<string, number> }[] },
  points: number,
  counted: Record<string, number> | null,
  event: string,
  at: { started: boolean; score: Record<string, number>; over: boolean },
  seen: (id: string) => boolean
): Record<string, number> | null {
  const sides = Object.entries(at.score).sort((a, b) => b[1] - a[1]);
  const level = sides.length > 1 && sides[0][1] === sides[1][1];
  const here = !at.started || sides.length < 2 ? null : !level ? sides[0][0] : at.over ? "void" : null;
  if (counted) return at.started ? weekShare({ games: [], picks: week.picks }, points, event, here, () => false) : null;
  return at.started || week.games.some((g) => g.id !== event && g.winner && seen(g.id)) ? weekShare(week, points, event, here, seen) : null;
}

/** A head-to-head pick'em's week alone at your moment, by player id (lane 6 part 57): the finals of it you've seen and this game as it
 *  stands, whether or not the engine has counted the week. The race against this week's opponent reads this, never the table, whose
 *  totals are the whole season's (and this week's too once it's counted). Empty before anything of the week counts for you. */
export const weekRaceAt = (
  week: Parameters<typeof weekAtMoment>[0],
  points: number,
  event: string,
  at: Parameters<typeof weekAtMoment>[4],
  seen: (id: string) => boolean
): Record<string, number> => weekAtMoment(week, points, null, event, at, seen) ?? {};

/** Pick a few's share if it ended at your moment (lane 6 part 33): each seat's picks among the stat's leaders in the lines at your
 *  moment, `points` each; null before anyone has any of it, or for a question not taken by the most. A pick's line is by its provider
 *  id (`lines`: a castaway's, lane 6 part 34: read by the castaway's own id every pick was 0), else its own. */
/** A sheet of several questions on one game (a Prop sheet: lane 6 part 38) if it ended at your moment, by player id: its side's points
 *  to each seat on the side ahead (level: nobody), its top player's (namedShareAt) and each total's to the side of its line the score is
 *  on (the line's a half point: never level). Null before anything's read at your moment. */
export function sheetShareAt(
  s: {
    side: { points: number; picks: { playerId: string; side: string }[] } | null;
    named: Parameters<typeof namedShareAt>[0] | null;
    totals: { line: number; points: number; picks: { playerId: string; answer: "over" | "under" }[] }[];
  },
  at: { started: boolean; score: Record<string, number>; lines: Record<string, Record<string, number>> }
): Record<string, number> | null {
  if (!at.started) return null;
  const out: Record<string, number> = {};
  const add = (id: string, n: number) => (out[id] = (out[id] ?? 0) + n);
  const sides = Object.entries(at.score).sort((a, b) => b[1] - a[1]);
  const ahead = sides.length > 1 && sides[0][1] > sides[1][1] ? sides[0][0] : null;
  for (const p of s.side?.picks ?? []) add(p.playerId, ahead && p.side === ahead ? s.side!.points : 0);
  for (const [id, n] of Object.entries((s.named && namedShareAt(s.named, at.lines)) ?? {})) add(id, n);
  const total = Object.values(at.score).reduce((n, v) => n + v, 0);
  for (const t of s.totals) for (const p of t.picks) add(p.playerId, (p.answer === "over") === total > t.line ? t.points : 0);
  return out;
}

/** A question's table where the people named add up (matchup-couch.ts `named.table`): its points, and each one's position group where a stat's
 *  worth more by position. */
export interface SumTable {
  points: Record<string, number>;
  byPosition?: Record<string, Record<string, number>>;
  groups?: Record<string, string>;
}
/** What somebody's worth so far at that table, by the lines read (theirs by the provider's id: `line`). */
export const sumWorth = (t: SumTable, id: string, line: string | undefined, lines: Record<string, Record<string, number>>): number =>
  statLine({ points: t.points, byPosition: t.byPosition }, lines[(line ?? id).replace(/^[a-z]+:/, "")] ?? {}, { group: t.groups?.[id] ?? null }).points;

export function namedShareAt(
  n: { take: string; stat: string; points: number; table?: SumTable | null; picks?: { playerId: string; ids: string[] }[]; lines?: Record<string, string> },
  lines: Record<string, Record<string, number>>
): Record<string, number> | null {
  // What each one's people have done so far, added up (Pick a few since 2026-12-25).
  if (n.table) {
    if (!Object.keys(lines).length) return null;
    return Object.fromEntries((n.picks ?? []).map((p) => [p.playerId, cents(p.ids.reduce((t, id) => t + sumWorth(n.table!, id, n.lines?.[id], lines), 0) * n.points)]));
  }
  if (n.take !== "most" || !Object.keys(lines).length) return null;
  const v = (id: string) => lines[(n.lines?.[id] ?? id).replace(/^[a-z]+:/, "")]?.[n.stat] ?? 0;
  const best = Math.max(0, ...Object.values(lines).map((l) => l[n.stat] ?? 0));
  if (!best) return null;
  return Object.fromEntries((n.picks ?? []).map((p) => [p.playerId, p.ids.filter((id) => v(id) === best).length * n.points]));
}
