// The hub's scores strip: which games it shows and in what order (docs/PLAN-sports-couch.md A1; docs/design-round/
// hub-scorebug-shape.md, "Which games"). Yours only: your teams' games and the games you play (a Pick'em, a lineup, a draft on
// them). A rivalry needs no rule of its own: it's your team's game against a team someone else on the couch follows, so it's
// already here, marked by the faces on both sides. Order: on now, then just finished, then today's by kickoff, then every game you play
// tomorrow (Home's piece: "the games you're in, tomorrow's too"), then each of your teams' next game (and each game you play's next).
// A final stays until you've seen it, at most 36 hours.
//
// Nothing here may tell a game's state to someone it's hidden from (Sports scores too, or watching it as if live: hide.ts). A
// hidden game that has begun is only "started": for its first 6 hours it sorts by kickoff among the live ones, whether it's still on or
// over, after that among the finals, and it leaves on the same 36 hours, so where it sits says only when it began. (Yesterday's games led
// tonight's live one, held or while their results were still loading: the user, 2026-12-21, "not sure why live games aren't first".)
//
// Pure: the strip (src/new/hub/scores-strip.tsx) and the tests (tests/sports-strip.test.js) share it.
import { begun } from "./hide";

export interface StripGameIn {
  id: string;
  league: string;
  at: string | null;
  state: "pre" | "in" | "post";
  final: boolean;
  called?: string | null;
  sides: { id: string }[];
}

/** A game you play, by its provider's id: the season it's in and that game's episode. */
export interface PlayedGame {
  seasonId: string;
  episode: number;
  /** How many games that week of the season's has: one is a game of its own on this matchup, more a slate it's part of. */
  games?: number;
}

/**
 * - live: on now, and shown to you;
 * - started: begun, but hidden from you (on or over: you aren't told which);
 * - final: just finished, shown to you, not yet seen;
 * - today: still to start today;
 * - next: a later day, the next game of one of your teams or of a game you play.
 */
export type StripBucket = "live" | "started" | "final" | "today" | "next";

export interface StripOptions<G extends StripGameIn> {
  /** Every game read (the week from yesterday, and the week after when a team of yours has none left in it). */
  games: G[];
  /** Your teams, as "league|teamId". */
  yours: Set<string>;
  /** The games you play, by their provider's id. */
  played: Map<string, PlayedGame>;
  /** Whether a game's score is hidden from you now (hide.ts: Sports scores too and not shown this visit, or watching as if live). */
  hidden: (g: G) => boolean;
  /** A final (or a hidden game) you saw on an earlier visit: it's done with. */
  seen: (id: string) => boolean;
  now: number;
  /** Your phone's day ("2026-11-22"): a game starting on it is today's. */
  dayOf: (at: string) => string;
}

/** How long a finished game stays, from its start. */
export const FRESH_MS = 36 * 3600_000;

/** How long after its start a hidden game may still be on, as far as the clock can say. */
export const MAYBE_ON_MS = 6 * 3600_000;

const RANK: Record<StripBucket, number> = { live: 0, started: 0, final: 1, today: 2, next: 3 };
const ms = (at: string | null) => (at ? Date.parse(at) : NaN);
const rankOf = (x: { g: StripGameIn; bucket: StripBucket }, now: number) => (x.bucket === "started" && now - ms(x.g.at) >= MAYBE_ON_MS ? RANK.final : RANK[x.bucket]);
/** On now by kickoff, a game of your own or of a team of yours before one of a week's picks (`close`; the live test of 12-22: Alex had five
 *  games on Raptors at Wizards and the strip led with one of 34 picks); what's finished (or began too long ago to be on) the latest first; to come by kickoff. */
const inOrder = (now: number, close: (g: StripGameIn) => boolean = () => false) => (a: { g: StripGameIn; bucket: StripBucket }, b: { g: StripGameIn; bucket: StripBucket }) => {
  const r = rankOf(a, now);
  return r - rankOf(b, now) || (r === RANK.live ? Number(close(b.g)) - Number(close(a.g)) : 0) || (r === RANK.final ? ms(b.g.at) - ms(a.g.at) : ms(a.g.at) - ms(b.g.at)) || a.g.id.localeCompare(b.g.id);
};

export function stripGames<G extends StripGameIn>(o: StripOptions<G>): { g: G; bucket: StripBucket }[] {
  const today = o.dayOf(new Date(o.now).toISOString());
  const mineSide = (g: G) => g.sides.some((s) => o.yours.has(`${g.league}|${s.id}`));
  const ours = new Map<string, G>();
  for (const g of o.games) if (!ours.has(g.id) && (mineSide(g) || o.played.has(g.id))) ours.set(g.id, g);
  const all = [...ours.values()];
  // Called off (postponed, canceled): not played, so neither on nor a result; its makeup comes as a game of its own.
  const playable = (g: G) => !(g.called && g.called !== "suspended");
  const toCome = all.filter((g) => playable(g) && !begun(g, o.now)).sort((a, b) => ms(a.at) - ms(b.at));
  const out: { g: G; bucket: StripBucket }[] = [];
  for (const g of all) {
    if (!playable(g)) continue;
    if (begun(g, o.now)) {
      if (!(o.now - ms(g.at) < FRESH_MS)) continue;
      const hidden = o.hidden(g);
      // Seen on an earlier visit: a final is done with, and a hidden game (on or over: where it sits says nothing). One still on and
      // shown stays, however often it was seen (the user, 2026-11-23: a game of theirs on now was off the strip after a reopen).
      if (o.seen(g.id) && (hidden || g.state === "post" || g.final)) continue;
      if (hidden) out.push({ g, bucket: "started" });
      else if (g.state === "in" && !g.final) out.push({ g, bucket: "live" });
      else if (g.state === "post" || g.final) out.push({ g, bucket: "final" });
      // Begun by the clock, not yet by the provider: on, as far as anyone can say.
      else out.push({ g, bucket: "live" });
    } else if (g.at && o.dayOf(g.at) === today) out.push({ g, bucket: "today" });
  }
  const shown = new Set(out.map((x) => x.g.id));
  // Every game you play tomorrow (Home's piece, 2026-12-19: a week's picks that also had a game today hid tomorrow's game you'd picked).
  const tomorrow = o.dayOf(new Date(o.now + 86_400_000).toISOString());
  for (const g of toCome) if (o.played.has(g.id) && g.at && o.dayOf(g.at) === tomorrow && !shown.has(g.id)) (shown.add(g.id), out.push({ g, bucket: "next" }));
  // Then each of your teams' next game, and each season you play's next, for those with nothing on the strip yet (a team on now
  // doesn't also bring the game after).
  const on = (g: G, key: string) => g.sides.some((s) => `${g.league}|${s.id}` === key);
  for (const key of o.yours) {
    if (out.some((x) => on(x.g, key))) continue;
    const n = toCome.find((g) => on(g, key));
    if (n && !shown.has(n.id)) (shown.add(n.id), out.push({ g: n, bucket: "next" }));
  }
  const seasons = new Set(out.map((x) => o.played.get(x.g.id)?.seasonId).filter(Boolean));
  for (const g of toCome) {
    const p = o.played.get(g.id);
    if (!p || seasons.has(p.seasonId)) continue;
    seasons.add(p.seasonId);
    if (!shown.has(g.id)) (shown.add(g.id), out.push({ g, bucket: "next" }));
  }
  return out.sort(inOrder(o.now, (g) => o.played.get(g.id)?.games === 1 || g.sides.some((x) => o.yours.has(`${g.league}|${x.id}`))));
}

/**
 * The other games in your leagues, for the strip's Scores sheet (the user, 2026-11-29: "Scores expanded might want to show other
 * games rather than just ours. Tho I do think the ticker should just show ours"): every game not already the strip's, on now, still
 * to come today or finished in the last FRESH_MS, under the same rule for hidden scores (Started, never a score); with none of
 * those (a midweek day), the next game day's. In the strip's order: on now, finals the latest first, then to come by kickoff.
 */
export function aroundGames<G extends StripGameIn>(o: Omit<StripOptions<G>, "yours" | "played" | "seen"> & { skip: Set<string> }): { g: G; bucket: StripBucket }[] {
  const today = o.dayOf(new Date(o.now).toISOString());
  const playable = (g: G) => !(g.called && g.called !== "suspended");
  const seenIds = new Set<string>();
  const games = o.games.filter((g) => !o.skip.has(g.id) && playable(g) && !seenIds.has(g.id) && (seenIds.add(g.id), true));
  const out: { g: G; bucket: StripBucket }[] = [];
  for (const g of games) {
    if (begun(g, o.now)) {
      if (!(o.now - ms(g.at) < FRESH_MS)) continue;
      if (o.hidden(g)) out.push({ g, bucket: "started" });
      else if (g.state === "post" || g.final) out.push({ g, bucket: "final" });
      else out.push({ g, bucket: "live" });
    } else if (g.at && o.dayOf(g.at) === today) out.push({ g, bucket: "today" });
  }
  if (!out.some((x) => x.bucket === "live" || x.bucket === "started" || x.bucket === "today")) {
    const next = games.filter((g) => !begun(g, o.now) && g.at).sort((a, b) => ms(a.at) - ms(b.at))[0];
    if (next) for (const g of games) if (!begun(g, o.now) && g.at && o.dayOf(g.at) === o.dayOf(next.at!)) out.push({ g, bucket: "next" });
  }
  return out.sort(inOrder(o.now));
}

/** Whether a team of yours has no game left in these (a bye week): the strip then reads the week after for its next. */
export function needsLaterWeek(games: StripGameIn[], yours: Set<string>, now: number): boolean {
  return [...yours].some((key) => !games.some((g) => !begun(g, now) && g.sides.some((s) => `${g.league}|${s.id}` === key)));
}
