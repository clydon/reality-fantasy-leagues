// Regression harness for the show formats (src/lib/game/formats/). Not a test: it prints everything a
// format feeds into -- every request the connectors would send (system prompt, user prompt, the JSON
// schema in all three provider dialects), the paste prompts and skeleton, parse/repair/validation of
// fixed answers, the staged results, the reviewer notes, implied events,
// default points and Active Roster scores -- for every registered format, on fixed fixtures.
//
// The method docs/PLAN-show-formats.md phase 1 used and docs/PLAN-ai-generated-show-formats.md phase 2
// reuses: run it before a refactor, run it after, and diff. Byte-identical output means nothing a
// format drives has changed.
//
//   node tests/harness/format-regression.js > before.txt
//   ...refactor...
//   node tests/harness/format-regression.js > after.txt
//   git diff --no-index before.txt after.txt
//
// The last section ("function sources") hashes each format function's source text, so a diff there
// names exactly which functions changed; every other section is behaviour, and should never differ.

// Deterministic before anything is loaded: state-logic's ids come from Math.random.
let seed = 42;
Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const crypto = require("node:crypto");
const { z } = require("zod");
const { zodOutputFormat } = require("@anthropic-ai/sdk/helpers/zod");
const R = require("../../db/episode-research.js");
const Formats = require("../../src/lib/game/formats/index.js");
const StateLogic = require("../../src/lib/game/state-logic.js");

const out = [];
const section = (title, value) => {
  out.push(`## ${title}`);
  out.push(typeof value === "string" ? value : JSON.stringify(value, replacer, 1));
  out.push("");
};
function replacer(_key, value) {
  if (typeof value === "function") return `[Function ${value.name || "anonymous"}]`;
  if (value instanceof RegExp) return String(value);
  return value;
}
const attempt = (fn) => {
  try {
    return { ok: fn() };
  } catch (e) {
    return { error: e.message };
  }
};
// What the SDK sends for a schema: everything but the parse function.
const sent = (schema) => {
  const { parse, ...rest } = zodOutputFormat(schema);
  return { ...rest, parse: typeof parse };
};

const FORMAT_IDS = Formats.formatOptions().map((f) => f.id);

// ---------- the registry ----------
section("registry", {
  ids: Object.keys(Formats.FORMATS),
  options: Formats.formatOptions(),
  default: Formats.DEFAULT_FORMAT,
  fallback: [undefined, null, "", "nope", "survivor", "generic"].map((id) => Formats.formatFor(id).id),
});

// ---------- each format's static shape ----------
for (const id of FORMAT_IDS) section(`${id} :: object`, Formats.formatFor(id));

// ---------- research ----------
const { TERM_SETS, CAST, BETS, ctxFor, patterned, scenarios } = require("./research-fixtures.js");

function researchRun(format, payload, label) {
  const text = "Sure!\n```json\n" + JSON.stringify(payload, null, 2) + "\n```";
  const parsed = attempt(() => R.parseJsonAnswer(R.extractJsonObject(text), R.researchSchemaFor(format, false), label));
  if (parsed.error) return { parseError: parsed.error };
  const terms = TERM_SETS.default;
  const review = R.validateResearch(parsed.ok, CAST, terms, format);
  const items = R.candidatesFor(parsed.ok, format);
  const notes = review.entries.map((e) => ({ name: e.name, notes: format.research.notes(e), sentences: format.research.sentences(e) }));
  const logged = [];
  const log = console.log;
  console.log = (...a) => logged.push(a.join(" "));
  try {
    R.printResearch({ ...review, payload: parsed.ok, terms, format, provenance: { pagesRead: ["https://example.com/0"] } });
  } finally {
    console.log = log;
  }
  return { parsed: parsed.ok, review, items, notes, printed: logged.join("\n") };
}

for (const id of FORMAT_IDS) {
  const format = Formats.formatFor(id);
  for (const withBets of [false, true]) {
    const schema = R.researchSchemaFor(format, withBets);
    section(`${id} :: research schema (bets=${withBets}) :: sent to Anthropic`, sent(schema));
    section(`${id} :: research schema (bets=${withBets}) :: strict`, R.jsonSchemaFor(schema, "strict"));
    section(`${id} :: research schema (bets=${withBets}) :: gemini`, R.jsonSchemaFor(schema, "gemini"));
  }
  section(`${id} :: checklist alone`, z.toJSONSchema(format.research.checklistSchema(z, z.enum(["yes", "no", "unknown"])), { io: "output" }));
  section(`${id} :: episode fields`, Object.keys(format.research.episodeFields(z, z.enum(["yes", "no", "unknown"]))));
  for (const [tname, terms] of Object.entries(TERM_SETS)) {
    for (const [bname, bets] of [["no bets", []], ["bets", BETS]]) {
      const ctx = ctxFor(format, terms, tname === "custom" ? ["goldderby.com", "today.com"] : []);
      section(`${id} :: buildPrompt (${tname}, ${bname})`, R.buildPrompt({ ...ctx, bets }));
      section(`${id} :: paste prompt prose (${tname}, ${bname})`, R.buildPastePrompt(ctx, bets));
      section(`${id} :: paste prompt structured (${tname}, ${bname})`, R.buildPastePrompt(ctx, bets, { structured: true }));
      section(`${id} :: paste skeleton (${tname}, ${bname})`, R.pasteSkeleton(ctx, bets));
    }
  }
  for (const offset of [0, 1, 2, 3]) section(`${id} :: research run, patterned ${offset}`, researchRun(format, patterned(format, offset), `p${offset}`));
  for (const [label, payload] of scenarios(format)) section(`${id} :: research run, ${label}`, researchRun(format, payload, label));
}

// research.items called directly, the way the pipeline above never does: with no ctx (or no `same`),
// so each format's fallback name match is used, and with raw answers the schema would have repaired
// (a list answer given as one string).
const DIRECT = [
  { name: "Ada", leftTheGame: "no", votedFor: " grace hopper", attendedTribal: "yes", votesReceived: 0, isTraitor: "no", accusedBy: "Grace Hopper" },
  { name: "Grace Hopper", leftTheGame: "yes", exitMethod: "Voted Out", votedFor: "Ada", isTraitor: "yes" },
  { name: "Alan Turing", leftTheGame: "no", votedFor: "Nobody", wonChallenge: "yes", wonDailyChallenge: "yes", isTraitor: "unknown", wonShield: "yes" },
];
const directPayload = { castaways: [{ name: "Grace Hopper ", leftTheGame: "yes", exitMethod: "Voted Out", isTraitor: "yes", accusedBy: "ada" }, { name: "Ada", leftTheGame: "yes", exitMethod: "Banished", accusedBy: ["Alan Turing"] }, { name: "GRACE HOPPER", leftTheGame: "yes", exitMethod: "Banished", isTraitor: "yes", accusedBy: "ada" }] };
for (const id of FORMAT_IDS) {
  const format = Formats.formatFor(id);
  const run = (entry, ...ctx) => {
    const got = [];
    format.research.items(entry, (...a) => got.push(a), ...ctx);
    return got;
  };
  section(`${id} :: research items, direct`, DIRECT.map((entry) => ({
    noCtx: run(entry),
    payloadOnly: run(entry, { payload: directPayload }),
    // A ctx that's falsy-free but has neither field.
    emptyCtx: run(entry, {}),
  })));
}

// ---------- league state: points, implied events, scores ----------
function leagueFor(format, mode) {
  const exits = format.exitMethods;
  const castaways = exits.map((_, i) => ({ id: `c${i}`, name: `Person ${i}`, ownerIds: [i % 2 ? "p2" : "p1"], status: "active" }));
  castaways.push({ id: "cx", name: "Exiled", ownerIds: ["p1"], status: "active" });
  const manual = format.events.filter((e) => !e.implied);
  const ep1 = {
    id: "ep1", number: 1, title: "", events: [{ castawayId: "c0", method: exits[0] }],
    exiled: [{ castawayId: "cx" }],
    roles: format.roles ? [{ castawayId: "c1", role: format.roles.values[0] }] : [],
    lineups: { p1: castaways.filter((c, i) => i % 2 === 0).map((c) => c.id), p2: castaways.filter((c, i) => i % 2 === 1).map((c) => c.id) },
    scoringEvents: manual.map((e, i) => ({ id: `s${i}`, type: e.id, castawayId: castaways[i % castaways.length].id })),
  };
  const ep2 = {
    id: "ep2", number: 2, title: "",
    events: exits.slice(1).map((method, i) => ({ castawayId: `c${i + 1}`, method, ...(i % 2 ? { juryVotes: i % 3 } : {}) })),
    roles: format.roles ? [{ castawayId: "c2", role: format.roles.values[format.roles.values.length - 1] }] : [],
    lineups: ep1.lineups, scoringEvents: [],
  };
  return StateLogic.migrateLeagueState({
    settings: { leagueTypeId: "active-roster", showFormat: format.id, ownershipMode: mode, activeSlots: 6, benchSlots: 2, startEpisode: 1 },
    players: [{ id: "p1", name: "Ann", color: "#111" }, { id: "p2", name: "Bob", color: "#222" }],
    castaways,
    episodes: [ep1, ep2],
  });
}

for (const id of FORMAT_IDS) {
  const format = Formats.formatFor(id);
  for (const mode of ["exclusive", "shared"]) {
    const s = leagueFor(format, mode);
    section(`${id} :: league (${mode})`, {
      formatOf: StateLogic.formatOf(s).id,
      defaultEventPoints: StateLogic.defaultEventPoints(s),
      pointsFor: Object.fromEntries(format.events.map((e) => [e.id, StateLogic.ActiveRosterLogic.pointsFor(s, e.id)])),
      episodeEvents: s.episodes.map((ep) => StateLogic.ActiveRosterLogic.episodeEvents(s, ep)),
      addEvent: format.events.map((e) => [e.id, !!StateLogic.ActiveRosterLogic.addEvent(leagueFor(format, mode), "ep2", e.id, "c0")]),
      roleOf: format.roles ? s.castaways.map((c) => [c.id, StateLogic.roleOf(s, c.id, 1), StateLogic.roleOf(s, c.id, 2)]) : null,
      scores: attempt(() => StateLogic.computeScores(s)),
    });
  }
  if (format.impliedEvents) {
    const roleOf = (cid) => (cid === "c1" ? "Traitor" : "Faithful");
    const every = { number: 5, events: format.exitMethods.map((method, i) => ({ castawayId: `c${i}`, method, juryVotes: i % 3 })), exiled: [{ castawayId: "cx" }], roles: format.roles ? format.roles.values.map((role, i) => ({ castawayId: `c${i}`, role })) : [] };
    const noWinner = { ...every, events: every.events.filter((e) => e.method !== format.winnerExitMethod) };
    section(`${id} :: impliedEvents`, { every: format.impliedEvents(every, { roleOf }), noWinner: format.impliedEvents(noWinner, { roleOf }), empty: format.impliedEvents({ number: 1 }, { roleOf }) });
    // Everyone even-numbered a Traitor: a Traitor wins, a Traitor is banished, a Faithful finalist is
    // fooled. `roleOf` is checked against the episode number it's asked for, too.
    const evenTraitors = (cid, n) => (n === 5 && Number(cid.slice(1)) % 2 === 0 ? "Traitor" : "Faithful");
    const twoWinners = { ...every, events: [...every.events, { castawayId: "c9", method: format.winnerExitMethod, juryVotes: 0 }, { castawayId: "c8", method: format.exitMethods[0] }] };
    section(`${id} :: impliedEvents, other roles`, { every: format.impliedEvents(every, { roleOf: evenTraitors }), noWinner: format.impliedEvents(noWinner, { roleOf: evenTraitors }), twoWinners: format.impliedEvents(twoWinners, { roleOf: evenTraitors }) });
  }
}

// ---------- function sources ----------
// Not behaviour: which functions changed. A refactor that moves data out of a format should only
// ever show the functions it rebuilt from data here.
function sources(obj, path, acc) {
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "function") acc[`${path}.${k}`] = crypto.createHash("sha256").update(v.toString()).digest("hex").slice(0, 16);
    else if (v && typeof v === "object" && !Array.isArray(v)) sources(v, `${path}.${k}`, acc);
  }
  return acc;
}
section("function sources", Object.fromEntries(FORMAT_IDS.map((id) => [id, sources(Formats.formatFor(id), id, {})])));

process.stdout.write(out.join("\n"));
