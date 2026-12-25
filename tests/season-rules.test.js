// A season's rules changed on the live site (scripts/server/season-rules.sh): what its job checks before it keeps anything, on rows of its own making and no
// database. The change it was written for is The Challenge 42's Final. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const J = require("../scripts/server/season-rules/job.js");
const R = require("../db/rulebooks.js");
const S = require("../src/lib/game/state-logic.js");
const { blocks: BUILT_IN } = require("../src/lib/game/formats/blocks/challenge.blocks.js");

// (Rules of its own, with no base to read by: as a season's are once they're saved from their blocks.)
const blocks = JSON.parse(JSON.stringify(BUILT_IN));
const [daily, out] = [blocks.segments.find((s) => s.onTheLine !== "goingHome"), blocks.segments.find((s) => s.onTheLine === "goingHome")];
const base = { aliases: {}, base: null, reader: "research", compiled: { id: "made-up" } };
const compiled = R.compileChain(base, blocks, [], {}).data;
const change = {
  show: "made-up", season: 1, was: J.print(blocks), parts: [daily.id, out.id], after: out.id, called: /\bfinal\b/i,
  stage: { id: "theLast", name: "The Final", starts: { type: "announced" }, changes: ["segmentsChange"], summary: "The rest is over." },
};
const won = (part) => compiled.events.find((e) => e.id.startsWith(part) && /Won$/.test(e.id)).id;

/** A season, its rules, what's on record and a game that plays by them, answering what the job asks. */
function world({ results = [], title = null, meddle = null, rules = blocks } = {}) {
  const state = S.defaultState();
  S.addPlayer(state, "Alex");
  S.addPlayer(state, "Riley");
  state.settings = { ...state.settings, rulebook: { id: "r", version: 3, reader: "research", data: R.compileChain(base, rules, [], {}).data } };
  const w = {
    row: { id: "r", owner_kind: "season", season_id: "s", status: "in_force", blocks: rules, compiled: R.compileChain(base, rules, [], {}).data, compiled_source: "blocks", base: null, reader: "research", aliases: {}, phase_starts: {}, provenance: {}, version: 3 },
    state, history: [],
  };
  const top = (f) => Math.max(0, ...results.filter(f).map((r) => r.ep)) || null;
  const copy = (v) => JSON.parse(JSON.stringify(v));
  w.db = {
    release() {},
    async query(sql, p) {
      const rows = (() => {
        if (/FROM rulebooks r JOIN show_seasons/.test(sql)) return [{ id: "r", season_id: "s" }];
        if (/FROM rulebook_edits|r\.owner_kind='league'/.test(sql)) return [];
        if (/FROM rulebooks WHERE id/.test(sql)) return [copy(w.row)];
        if (/kind = 'event'/.test(sql)) return [{ n: top((r) => p[1].includes(r.type)) }];
        if (/kind = 'elimination'/.test(sql)) return [{ n: top((r) => r.method === p[1]) }];
        if (/FROM season_episodes/.test(sql)) return title ? [{ title }] : [];
        if (/^UPDATE rulebooks/.test(sql)) return (Object.assign(w.row, { blocks: JSON.parse(p[1]), compiled: JSON.parse(p[2]), phase_starts: JSON.parse(p[3]), version: w.row.version + 1 }), [{ version: w.row.version }]);
        if (/FROM leagues l JOIN show_seasons/.test(sql)) return [{ id: "l", name: "A game", slug: "a-game" }];
        if (/^SELECT state FROM leagues/.test(sql)) return [{ state: copy(w.state) }];
        if (/^UPDATE leagues/.test(sql)) return ((w.state.settings.rulebook = JSON.parse(p[1])), meddle?.(w.state), []);
        if (/^INSERT INTO admin_changes/.test(sql)) return (w.history.push(p[1]), []);
        throw new Error(`not asked for: ${sql.slice(0, 80)}`);
      })();
      return { rows };
    },
  };
  w.go = async (o = {}, c = change) => {
    const said = [];
    const did = await J.change(w.db, c, { back: false, ...o, say: (x) => said.push(x) });
    return { did, said: said.join("\n") };
  };
  return w;
}
const season = [{ ep: 1, type: won(daily.id) }, { ep: 1, type: won(out.id) }, { ep: 4, type: won(daily.id) }, { ep: 4, type: won(out.id) }, { ep: 6, method: compiled.winnerExitMethod }];

test("the stage goes in from the episode after the last of the part that has to be over, its parts stop there, and it's all taken back again", async () => {
  const w = world({ results: season, title: "The Final, Part One" });
  const { did, said } = await w.go();
  assert.equal(did, true);
  assert.deepEqual(w.row.phase_starts, { theLast: 5 });
  assert.deepEqual(w.row.blocks.segments.filter((s) => s.until).map((s) => [s.id, s.until]), [[daily.id, "theLast"], [out.id, "theLast"]]);
  const stops = w.row.compiled.rules.research.filter((r) => r.untilEpisode);
  assert.ok(stops.length > 0 && stops.every((r) => r.untilEpisode === 4));
  assert.deepEqual([w.row.compiled.events, w.row.compiled.exitMethods, w.row.compiled.recap], [compiled.events, compiled.exitMethods, compiled.recap], "what's worth what, and how anybody leaves, are the same");
  assert.deepEqual([w.state.settings.rulebook.version, w.state.settings.rulebook.data], [4, w.row.compiled], "the game that plays by them has them");
  assert.equal(w.history.length, 1);
  assert.equal(/\b[4-6]\b/.test(said.replace(/\d+ (places?|reads)/g, "")), false, "nothing it says tells an episode");
  assert.equal((await w.go()).did, false, "on already");
  assert.equal((await w.go({ back: true })).did, true);
  assert.deepEqual([w.row.blocks, w.row.compiled, w.row.phase_starts], [blocks, compiled, {}], "as it was before, to the letter");
  assert.equal((await w.go({ back: true })).did, false);
});

test("a part with something on record since isn't ended, so nothing on record can go", async () => {
  const w = world({ results: [...season, { ep: 6, type: won(daily.id) }] });
  await w.go();
  assert.deepEqual(w.row.blocks.segments.filter((s) => s.until).map((s) => s.id), [out.id]);
  assert.deepEqual(w.row.phase_starts, { theLast: 5 }, "and it says nothing of when");
});

test("nothing's changed before it's come, on other rules, on a name that doesn't agree, or where a game would read differently", async () => {
  const stops = async (w, about) => {
    const was = JSON.stringify([w.row, w.state]);
    await assert.rejects(w.go(), (e) => e instanceof J.Stop && about.test(e.message));
    return was === JSON.stringify([w.row, w.state]);
  };
  assert.ok(await stops(world({ results: season.slice(0, 4) }), /^Not yet/), "nobody's won");
  assert.ok(await stops(world({ results: [season.at(-1)] }), /^Not yet/), "nothing of the part it comes after");
  assert.ok(await stops(world({ results: season, title: "The Reunion" }), /don't agree/));
  const edited = JSON.parse(JSON.stringify(blocks));
  edited.premise = "Somebody's own words.";
  assert.ok(await stops(world({ results: season, rules: edited }), /aren't the ones this was written for/));
  // (The transaction around it is what takes this one back.)
  await assert.rejects(world({ results: season, meddle: (s) => s.players.pop() }).go(), /would read differently/);
});

test("The Challenge 42's says no episode, and names parts and a stage a rulebook can hold", () => {
  const c = require("../scripts/server/season-rules/the-challenge-42-final.js");
  assert.equal(/episode\s*\d|\bep\s*\d/i.test(require("fs").readFileSync(require.resolve("../scripts/server/season-rules/the-challenge-42-final.js"), "utf8")), false);
  assert.ok(c.parts.includes(c.after) && c.stage.starts.type === "announced" && /^[0-9a-f]{16}$/.test(c.was));
});
