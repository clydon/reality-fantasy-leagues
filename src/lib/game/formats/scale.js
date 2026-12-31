// How big a show's points are (the user, 2026-12-30: "higher number means more engagement"): everything a show pays is counted in steps, a small one 1 and the week's biggest win 4
// (rulebook-scores.js LADDER), and a step is worth SCALE points. This is the one place that says so: every other number a show's moments are worth by default is written in steps and goes
// through here, and so does whatever a game pays beside its moments (questions, side bets, a head start), or it would count for half. A sport's points are its own, never scaled.
//
// What's kept says which it's in (points_scale, migration 0559): lists, games, formats, saved points and AI answers from before then are in steps, and become points once
// (src/lib/server/follow-prices.ts).
//
// Plain CommonJS with no dependencies, browser-safe, like everything in formats/.
const SCALE = 2;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const times = (n, by) => Math.round(n * by * 1000) / 1000;

/** One worth, a number or { exclusive, shared }, `by` times over; anything else as it is. */
const scaled = (v, by = SCALE) => (typeof v === 'number' ? times(v, by) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, n]) => [k, typeof n === 'number' ? times(n, by) : n])) : v);
/** A table of them, by id. */
const scaledTable = (points, by = SCALE) => (isObj(points) ? Object.fromEntries(Object.entries(points).map(([id, v]) => [id, scaled(v, by)])) : points);
/** A list of events with their points in steps, in points. */
const scaledEvents = (events, by = SCALE) => events.map((e) => ('defaultPoints' in e ? { ...e, defaultPoints: scaled(e.defaultPoints, by) } : e));
/** What a rulebook's moments are multiplied by, by what it's of. */
const scaleOf = (blocks) => (blocks && blocks.kind === 'sport' ? 1 : SCALE);

module.exports = { SCALE, scaled, scaledTable, scaledEvents, scaleOf };
