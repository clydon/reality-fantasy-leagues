// A league's state, copied so whoever asked can change it (league-states.ts hands out copies; a "would this write anything?" check
// runs on one). structuredClone spent 95% of its time on the roster: a sport's game holds its whole league's players (2,673 of them,
// 1.2 MB), 5 ms a copy, over a hundred copies a home read, half of production's CPU (docs/HOSTING.md, 2026-12-17). Each person is a
// flat row with one small list, so copying them one by one is as separate and about 20 times cheaper. Everything else is cloned as before.

/** One person of a roster: their own row, with their own lists. */
function copyPerson(c) {
  if (!c || typeof c !== "object") return c;
  const out = { ...c };
  for (const k in out) {
    const v = out[k];
    if (v && typeof v === "object") out[k] = Array.isArray(v) && v.every((x) => !x || typeof x !== "object") ? v.slice() : structuredClone(v);
  }
  return out;
}

/** A copy of `state` that shares nothing with it. */
function copyState(state) {
  if (!state || typeof state !== "object" || !Array.isArray(state.castaways)) return structuredClone(state);
  const { castaways, ...rest } = state;
  const copied = structuredClone(rest);
  // The keys keep their order (a state written back reads as it did).
  const out = {};
  for (const k of Object.keys(state)) out[k] = k === "castaways" ? castaways.map(copyPerson) : copied[k];
  return out;
}

/** One value as JSON.stringify then JSON.parse give it back (undefined, a function or a symbol: absent; a number that isn't finite: null). */
function jsonValue(v) {
  if (v === null || typeof v === "string" || typeof v === "boolean") return v;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  return JSON.parse(JSON.stringify(v));
}
/** One person of a roster as JSON gives it back, without a round trip of the whole roster. */
function jsonPerson(c) {
  if (c === null || typeof c !== "object" || typeof c.toJSON === "function" || Array.isArray(c)) return c === undefined || typeof c === "function" || typeof c === "symbol" ? null : jsonValue(c);
  const out = {};
  for (const k of Object.keys(c)) {
    const v = c[k];
    if (v === undefined || typeof v === "function" || typeof v === "symbol") continue;
    out[k] = Array.isArray(v) && v.every((x) => typeof x === "string") ? v.slice() : jsonValue(v);
  }
  return out;
}
/** As JSON.parse(JSON.stringify(state)), which the spoiler guard's copies used (state-logic.js viewThrough, viewAt; game-view.ts
 *  openLate), the roster copied person by person. */
function copyJson(state) {
  if (!state || typeof state !== "object" || !Array.isArray(state.castaways) || typeof state.toJSON === "function") return JSON.parse(JSON.stringify(state));
  const { castaways, ...rest } = state;
  const copied = JSON.parse(JSON.stringify(rest));
  const out = {};
  for (const k of Object.keys(state)) {
    if (k === "castaways") out[k] = castaways.map(jsonPerson);
    else if (Object.prototype.hasOwnProperty.call(copied, k)) out[k] = copied[k];
  }
  return out;
}

module.exports = { copyState, copyJson };
