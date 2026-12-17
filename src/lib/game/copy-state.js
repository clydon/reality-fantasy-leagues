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

module.exports = { copyState };
