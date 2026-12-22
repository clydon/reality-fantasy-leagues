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

/**
 * The rules a game plays by, whole, as its settings carry them: read, or replaced whole (db/rulebooks.js, ours.ts), never changed in
 * place, so every copy holds the same ones. They're nearly half of a show's state (a Traitors game's 37 KB of 82), copied some forty times
 * for one look at ten games; and the format built from them is kept by the object (formats/index.js), so each copy built it again
 * (docs/PLAN-speed.md step 3: together half of a Games read's work). Under ONCE_FREEZE=1 (the checks' servers) they're frozen as they're
 * shared, so a writer fails loudly.
 */
const SHARED = ["rulebook", "leagueRulesetData", "showFormatData"];
const freezing = typeof process !== "undefined" && process.env && process.env.ONCE_FREEZE === "1";
function freezeDeep(v) {
  if (!v || typeof v !== "object" || Object.isFrozen(v)) return v;
  Object.freeze(v);
  Object.values(v).forEach(freezeDeep);
  return v;
}

/** Settings copied by `copy`, but for the rules (SHARED); the keys in their order. */
function copySettings(settings, copy) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings) || !SHARED.some((k) => settings[k] && typeof settings[k] === "object")) return copy(settings);
  const own = { ...settings };
  for (const k of SHARED) delete own[k];
  const copied = copy(own);
  const out = {};
  for (const k of Object.keys(settings)) {
    if (!SHARED.includes(k)) {
      if (Object.prototype.hasOwnProperty.call(copied, k)) out[k] = copied[k];
    } else if (settings[k] && typeof settings[k] === "object") out[k] = freezing ? freezeDeep(settings[k]) : settings[k];
    else if (settings[k] !== undefined) out[k] = settings[k];
  }
  return out;
}

/** A copy of `state` that shares nothing with it but the rules it plays by (SHARED). */
function copyState(state) {
  if (!state || typeof state !== "object" || !Array.isArray(state.castaways)) return structuredClone(state);
  const { castaways, settings, ...rest } = state;
  const copied = structuredClone(rest);
  // The keys keep their order (a state written back reads as it did).
  const out = {};
  for (const k of Object.keys(state)) out[k] = k === "castaways" ? castaways.map(copyPerson) : k === "settings" ? copySettings(settings, structuredClone) : copied[k];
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
 *  openLate), the roster copied person by person, the rules it plays by shared (SHARED: they came from JSON as they are). */
function copyJson(state) {
  if (!state || typeof state !== "object" || !Array.isArray(state.castaways) || typeof state.toJSON === "function") return JSON.parse(JSON.stringify(state));
  const { castaways, settings, ...rest } = state;
  const copied = JSON.parse(JSON.stringify(rest));
  const out = {};
  for (const k of Object.keys(state)) {
    if (k === "castaways") out[k] = castaways.map(jsonPerson);
    else if (k === "settings") {
      if (settings !== undefined) out[k] = copySettings(settings, (x) => JSON.parse(JSON.stringify(x)));
    }
    else if (Object.prototype.hasOwnProperty.call(copied, k)) out[k] = copied[k];
  }
  return out;
}

module.exports = { copyState, copyJson };
