/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of tests/ */
// A final kept and told as it's seen (BACKLOG 963; src/lib/server/sports/finals-now.ts): over twice before anything's kept, once however many see it, to those
// who see the score, a game at a time and out of everybody's way; and only in production, with a switch. The database and ESPN are stood in for here:
// scripts/dev-test/check-final-now.js plays it through on real ones.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const N = jiti("../src/lib/server/sports/finals-now.ts");
const Proxy = jiti("../src/lib/server/sports/live-proxy.ts");

const MIN = 60_000;
/** Hands that write down what they did. `over`: what each look finds; `mine`: whether this kept it. */
function hands({ here = true, over = [true], mine = true } = {}) {
  const did = [];
  let [n, line] = [0, Promise.resolve()];
  return {
    did,
    wanted: async () => (here ? { startsAt: new Date(0), seasons: ["s"], leagues: ["l"] } : null),
    look: async () => (did.push("look"), over[Math.min(n++, over.length - 1)] ? { id: "e", final: true } : null),
    keep: async (_, e) => (did.push(`keep ${e.id}`), mine),
    tell: async (l) => void did.push(`tell ${l}`),
    wait: async (ms) => void did.push(`wait ${ms / MIN}`),
    quiet: async () => void did.push("quiet"),
    turn: (fn) => (line = line.then(fn, fn)),
  };
}

test("seen over: two minutes, a look of its own, kept, then told; each once nobody's waiting", async () => {
  const h = hands();
  assert.equal(await N.settleFinal("football/nfl", "e", h), "kept");
  assert.deepEqual(h.did, ["wait 2", "quiet", "look", "quiet", "keep e", "quiet", "tell l"]);
});

test("taken back by the next look, nothing's kept or told; still not over after a few, it's left to the job", async () => {
  const h = hands({ over: [false] });
  assert.equal(await N.settleFinal("football/nfl", "e", h), "left");
  assert.equal(h.did.filter((x) => x === "look").length, 4);
  assert.ok(!h.did.some((x) => /keep|tell/.test(x)));
  const late = hands({ over: [false, true] });
  assert.equal(await N.settleFinal("football/nfl", "e", late), "kept", "its box score a step behind: the look after");
});

test("a game nothing here is on asks for nothing; one whose counts somebody else kept is theirs to tell", async () => {
  const none = hands({ here: false });
  assert.equal(await N.settleFinal("football/nfl", "e", none), "nothing here");
  assert.deepEqual(none.did, []);
  const theirs = hands({ mine: false });
  assert.equal(await N.settleFinal("football/nfl", "e", theirs), "somebody else's");
  assert.ok(!theirs.did.some((x) => /tell/.test(x)));
});

test("however many answers say so, it's begun once; one that wasn't over after all may be again", async () => {
  const h = hands();
  const all = [N.seenOver("football/nfl", "one", { hands: h, now: 0 }), N.seenOver("football/nfl", "one", { hands: h, now: 1 }), N.seenOver("football/nfl", "one", { hands: h, now: 2 })];
  assert.deepEqual([all.filter(Boolean).length, await all[0]], [1, "kept"]);
  assert.equal(N.seenOver("football/nfl", "one", { hands: h, now: 60 * MIN }), null, "told: every answer after says it's over too");
  const back = hands({ over: [false] });
  assert.equal(await N.seenOver("football/nfl", "two", { hands: back, now: 0 }), "left");
  assert.equal(N.seenOver("football/nfl", "two", { hands: back, now: MIN }), null);
  assert.equal(await N.seenOver("football/nfl", "two", { hands: hands(), now: 30 * MIN }), "kept", "over for good, after its overtime");
});

test("nine games ending together are worked through one at a time, and one that fails holds up none", async () => {
  const order = [];
  let line = Promise.resolve();
  const one = (id) => ({ ...hands(), turn: (fn) => (line = line.then(fn, fn)), look: async () => (order.push(`${id} looks`), await new Promise((r) => setImmediate(r)), { id, final: true }), keep: async () => { if (id === "b") throw new Error("zt: a write that fails"); return true; }, tell: async () => void order.push(`${id} told`) });
  const said = await Promise.all(["a", "b", "c"].map((id) => N.seenOver("football/nfl", `many-${id}`, { hands: one(id), now: 0 })));
  assert.deepEqual(said, ["kept", "left", "kept"]);
  assert.deepEqual(order, ["a looks", "a told", "b looks", "c looks", "c told"]);
});

test("only in production, and one line turns it off", () => {
  const was = { ...process.env };
  try {
    process.env.NODE_ENV = "development";
    assert.equal(N.finalsNowOn(), false);
    assert.equal(N.seenOver("football/nfl", "three"), null);
    process.env.NODE_ENV = "production";
    assert.equal(N.finalsNowOn(), true);
    process.env.FINALS_NOW = "off";
    assert.equal(N.finalsNowOn(), false);
  } finally {
    process.env.NODE_ENV = was.NODE_ENV;
    delete process.env.FINALS_NOW;
  }
});

test("the answer somebody's phone was passed on is still theirs, over or not", async () => {
  const body = (state, completed) => ({ header: { competitions: [{ status: { type: { state, completed } } }] } });
  for (const [state, completed] of [["in", false], ["post", true], ["post", false]]) {
    const a = await Proxy.liveAnswer("site", `/apis/site/v2/sports/football/nfl/summary?event=9${state}${completed}`, true, { now: 1, fetch: async () => ({ ok: true, status: 200, json: async () => body(state, completed) }) });
    assert.equal(JSON.parse(a.body).header.competitions[0].status.type.state, state);
  }
});
