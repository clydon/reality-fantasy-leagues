// What's tapped is kept till it's answered (src/lib/outbox.ts; docs/PLAN-lost-signal.md): in order, one at a time, what each kind of answer
// means, undone before it's sent, two tabs, another account on the same phone, and whether there's a signal. Time stands still but for what a
// test lets by. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { Outbox, meaning, KEEP_MS, MOST, TRY_MS } = jiti("../src/lib/outbox.ts");

const START = 1_800_000_000_000;
const calm = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
/** A phone: its storage (shared by `tabs`), its clock, and a server that answers what `net.answer` says (null: nothing ever comes; 0: it fails). */
function phone(store = { kept: {} }, account = "ann") {
  const p = { now: 0, sent: [], timers: [], net: { answer: () => ({ status: 200 }) }, online: true, store };
  let n = 0;
  const tab = () =>
    new Outbox({
      load: () => store.kept[account] ?? null,
      save: (v) => (v ? (store.kept[account] = v) : delete store.kept[account]),
      send: async (url, method, body, ms) => {
        const at = p.now;
        p.sent.push({ url, method, body, at });
        const a = await p.net.answer(url, body, p.sent.length);
        if (a === null) {
          await new Promise((done) => p.timers.push({ at: at + ms, run: done }));
          return { status: 0, body: {}, date: null };
        }
        return { status: a.status, body: a.body ?? {}, date: a.status ? START + p.now : null };
      },
      steady: () => 5_000 + p.now,
      later: (run, ms) => {
        const t = { at: p.now + ms, run };
        p.timers.push(t);
        return () => (p.timers = p.timers.filter((x) => x !== t));
      },
      turn: async (run) => {
        while (store.turn) await store.turn;
        let free;
        store.turn = new Promise((f) => (free = f));
        try {
          await run();
        } finally {
          store.turn = null;
          free();
        }
      },
      online: () => p.online,
      key: () => `${account}-${++n}-${Math.random().toString(36).slice(2, 8)}`,
    });
  /** Time goes by. */
  p.pass = async (ms) => {
    const end = p.now + ms;
    await calm();
    for (;;) {
      const next = p.timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      p.now = Math.max(p.now, next.at);
      p.timers = p.timers.filter((t) => t !== next);
      next.run();
      await calm();
    }
    p.now = end;
    await calm();
  };
  p.tab = tab;
  p.box = tab();
  return p;
}
const tap = (x, more = {}) => ({ kind: "call", url: `/api/${x}`, body: { answer: x }, ...more });
const urls = (p) => p.sent.map((s) => s.url.slice(5));
/** What was asked, but for when it was tapped. */
const asked = (p) => p.sent.map((s) => `${s.method} ${s.url.split("?")[0]}`);

test("with a signal: sent once, nothing shows, and it's told what came back", async () => {
  const p = phone();
  p.net.answer = () => ({ status: 200, body: { id: "r1" } });
  const { done } = p.box.put(tap("a"));
  await calm();
  assert.deepEqual(await done, { id: "r1" });
  assert.deepEqual(urls(p), ["a"]);
  assert.deepEqual(p.box.state(), { lost: false, since: null, waiting: [], all: [], back: null, sent: null });
  assert.equal(p.store.kept.ann, undefined);
});

test("no signal: kept, tried again further and further apart, and all sent in order once it's back", async () => {
  const p = phone();
  p.box.answered(START);
  p.net.answer = () => ({ status: 0 });
  p.online = false;
  p.box.noSignal();
  for (const x of ["a", "b", "c"]) p.box.put(tap(x));
  await p.pass(40_000);
  assert.ok(urls(p).every((x) => x === "a"), "only the first is ever tried");
  assert.ok(p.sent.length >= 5 && p.sent.length <= 12, `${p.sent.length} tries in 40 s`);
  assert.equal(p.box.state().waiting.length, 3);
  assert.equal(p.box.state().lost, true);
  p.sent.length = 0;
  p.net.answer = () => ({ status: 200 });
  p.online = true;
  p.box.now();
  await calm();
  assert.deepEqual(urls(p), ["a", "b", "c"]);
  assert.equal(p.box.state().waiting.length, 0);
  assert.equal(p.box.state().lost, false);
  assert.ok(p.box.state().sent != null, "and it can say so");
  assert.equal(p.box.state().back.to - p.box.state().back.from, 40_000, "and how long it was gone");
});

test("each carries when the thumb came down, by the server's clock", async () => {
  const p = phone();
  p.box.answered(START + p.now);
  p.net.answer = () => ({ status: 0 });
  await p.pass(10_000);
  p.box.put(tap("a"));
  await p.pass(3 * 60_000);
  p.net.answer = () => ({ status: 200 });
  p.box.now();
  await calm();
  assert.equal(p.sent.at(-1).body.tapped, START + 10_000);
  assert.equal(new Set(p.sent.map((x) => x.body.key)).size, 1, "and the same key, every try");
});

test("a try that hangs is dropped at 8 seconds, and there's no signal then", async () => {
  const p = phone();
  p.net.answer = () => null;
  p.box.put(tap("a"));
  await p.pass(TRY_MS - 100);
  assert.equal(p.sent.length, 1);
  assert.equal(p.box.state().waiting.length, 0, "it's only on its way");
  const heard = p.box.asked();
  await p.pass(200);
  assert.equal(p.box.state().waiting.length, 1);
  assert.equal(p.box.state().lost, true, "at 8 seconds, by the tap's own try");
  heard({ ok: false });
});

test("nothing answered for 8 seconds is no signal; one read that fails among others isn't", async () => {
  const p = phone();
  const one = p.box.asked();
  await p.pass(1_000);
  one({ ok: false });
  await p.pass(4_000);
  assert.equal(p.box.state().lost, false);
  p.box.asked()({ ok: true, date: START });
  await p.pass(20_000);
  assert.equal(p.box.state().lost, false);
  p.box.asked()({ ok: false });
  await p.pass(5_000);
  p.box.asked()({ ok: false });
  await p.pass(3_100);
  assert.equal(p.box.state().lost, true, "8 s from the first that nothing came back for");
  p.box.asked()(null);
  p.box.asked()({ ok: true, date: START });
  assert.equal(p.box.state().lost, false);
});

test("one that can't get through while everything else does keeps to its wait", async () => {
  const p = phone();
  p.box.answered(START);
  p.net.answer = (url) => ({ status: url === "/api/a" ? 0 : 200 });
  p.box.put(tap("a"));
  // A minute of a watch along: something of the page's is asked and answered five times a second.
  for (let i = 0; i < 300; i++) {
    p.box.asked()({ ok: true, date: START + p.now });
    await p.pass(200);
  }
  const at = p.sent.map((s) => s.at);
  assert.ok(at[1] <= 200, "at once, once: it may have been the signal");
  assert.deepEqual(at.slice(2).map((x, i) => Math.round((x - at[i + 1]) / 1000)), [2, 4, 8, 15, 15, 15], "then further and further apart");
  assert.equal(at.length, 8, `${at.length} sends in a minute`);
  assert.equal(p.box.state().waiting.length, 1, "and it's said to be waiting");
  // It gets through in its turn, and the next one goes straight off.
  p.net.answer = () => ({ status: 200 });
  await p.pass(15_000);
  assert.equal(p.box.state().all.length, 0);
  p.box.put(tap("b"));
  await calm();
  assert.equal(urls(p).at(-1), "b");
});

test("the signal gone and back, twice: at once each time", async () => {
  const p = phone();
  p.box.answered(START);
  p.net.answer = () => ({ status: 0 });
  p.box.put(tap("a"));
  await calm();
  for (const again of [1, 2]) {
    p.online = false;
    p.box.noSignal();
    await p.pass(20_000);
    const before = p.sent.length;
    p.online = true;
    p.box.answered(START + p.now);
    await calm();
    assert.equal(p.sent.length, before + 1, `time ${again}: as it comes back`);
  }
});

test("an answer that was on its way as the signal went doesn't bring it back", async () => {
  const p = phone();
  const heard = p.box.asked();
  p.online = false;
  p.box.noSignal();
  heard({ ok: true, date: START });
  assert.equal(p.box.state().lost, true);
  // A phone that says it's offline and isn't: what's asked since gets through.
  await p.pass(1_000);
  p.box.asked()({ ok: true, date: START });
  assert.equal(p.box.state().lost, false);
});

test("back, and one of them's a no: nothing says it's all sent", async () => {
  const p = phone();
  p.online = false;
  p.box.noSignal();
  p.net.answer = () => ({ status: 0 });
  p.box.put(tap("a"));
  p.box.put(tap("b"));
  await p.pass(3_000);
  p.online = true;
  p.net.answer = (url) => (url === "/api/a" ? { status: 409, body: { error: "It had closed by then" } } : { status: 200 });
  p.box.back();
  await p.pass(100);
  assert.equal(p.box.state().waiting.length, 0);
  assert.equal(p.box.state().sent, null);
});

test("what an answer means", () => {
  const h = (status, error) => ({ status, body: { error }, date: null });
  assert.equal(meaning(h(200), "POST"), "yes");
  assert.equal(meaning(h(404), "DELETE"), "yes");
  assert.equal(meaning(h(404), "POST"), "no");
  assert.equal(meaning(h(409, "You're already in it"), "POST"), "yes");
  assert.equal(meaning(h(409, "Too late: it's under way"), "POST"), "no");
  for (const s of [400, 403]) assert.equal(meaning(h(s), "POST"), "no");
  for (const s of [0, 401, 408, 429, 500, 502, 503]) assert.equal(meaning(h(s), "POST"), "again");
});

test("a plain no is done with, and said; what's behind it goes", async () => {
  const p = phone();
  const told = [];
  p.box.onTold((t) => told.push([t.errand.url, t.ok, t.why, t.heard]));
  p.net.answer = (url) => (url === "/api/a" ? { status: 409, body: { error: "Too late: it's under way" } } : { status: 200 });
  const a = p.box.put(tap("a"));
  p.box.put(tap("b"));
  await assert.rejects(a.done, (e) => e.message === "Too late: it's under way" && e.status === 409);
  await calm();
  assert.deepEqual(told, [["/api/a", false, "Too late: it's under way", true], ["/api/b", true, null, true]]);
});

test("the server broken on one doesn't hold up the rest for ever", async () => {
  const p = phone();
  p.net.answer = (url) => (url === "/api/a" ? { status: 500, body: { error: "stack" } } : { status: 200 });
  const a = p.box.put(tap("a"));
  p.box.put(tap("b"));
  await p.pass(2 * 60_000);
  await assert.rejects(a.done, (e) => e.message === "" && e.status === 500);
  assert.equal(urls(p).filter((x) => x === "a").length, 6);
  assert.equal(urls(p).at(-1), "b");
});

test("the same square ticked again takes the first one's place while it's here", async () => {
  const p = phone();
  p.online = false;
  p.box.noSignal();
  p.net.answer = () => ({ status: 0 });
  const one = p.box.put(tap("a", { kind: "bingo", slot: "bingo:1", first: { url: "/api/join", body: {} } }));
  await p.pass(100);
  p.box.put(tap("b"));
  p.box.put(tap("a", { kind: "bingo", slot: "bingo:1", body: { answer: "other" } }));
  await assert.rejects(one.done);
  assert.equal(p.box.state().waiting.length, 2);
  await calm();
  p.sent.length = 0;
  p.net.answer = () => ({ status: 200 });
  p.box.back();
  await calm();
  assert.deepEqual(urls(p), ["join", "a", "b"], "in the first one's place, and what it needed is still asked first");
  assert.equal(p.sent[1].body.answer, "other");
});

test("changed while the first was on its way: only the last is sent again", async () => {
  const p = phone();
  p.net.answer = (url, body, n) => (n === 1 ? null : { status: 200 });
  p.box.put(tap("a", { kind: "bingo", slot: "bingo:1" }));
  await p.pass(2_000);
  p.box.put(tap("a", { kind: "bingo", slot: "bingo:1", body: { answer: "other" } }));
  await p.pass(TRY_MS);
  assert.deepEqual(p.sent.map((s) => s.body.answer), ["a", "other"]);
  assert.equal(p.store.kept.ann, undefined);
});

test("two answers to one call both go, in order, each with its own tap; a no to the second says the first stands", async () => {
  const p = phone();
  p.box.answered(START);
  p.online = false;
  p.box.noSignal();
  p.net.answer = () => ({ status: 0 });
  const one = p.box.put(tap("a", { slot: "call:1", body: { answer: "Yes" }, note: { value: "Yes" } }));
  await p.pass(20_000);
  const two = p.box.put(tap("a", { slot: "call:1", body: { answer: null }, note: { value: null } }));
  await calm();
  p.sent.length = 0;
  p.net.answer = (url, body) => (body.answer === "Yes" ? { status: 200 } : { status: 409, body: { error: "It had closed by then" } });
  p.box.back();
  await calm();
  await one.done;
  await assert.rejects(two.done, (e) => e.stands === true);
  assert.deepEqual(p.sent.map((s) => [s.body.answer, s.body.tapped]), [["Yes", START], [null, START + 20_000]]);
  // The first a no as well: there's nothing of theirs in.
  p.net.answer = () => ({ status: 409, body: { error: "It had closed by then" } });
  const again = ["Yes", "No"].map((x) => p.box.put(tap("b", { slot: "call:2", body: { answer: x }, note: { value: x } })));
  for (const x of again) await assert.rejects(x.done, (e) => !e.stands);
});

test("sent a moment after the thumb came down: it says when that was", async () => {
  const p = phone();
  p.box.answered(START);
  await p.pass(5_000);
  await p.box.put(tap("a", { ago: 3_000 })).done;
  assert.equal(p.sent[0].body.tapped, START + 2_000);
  assert.equal(p.sent[0].body.ago, undefined);
});

test("taken back when it may have got in: it's never tried again, and it's taken back by its key", async () => {
  const p = phone();
  p.box.answered(START);
  const line = (x) => tap(x, { kind: "say", undo: `/api/${x}/:key` });
  p.net.answer = () => null;
  const a = p.box.put(line("a"));
  await p.pass(3_000);
  assert.equal(p.box.takeOut(a.key), true, "on its way");
  await assert.rejects(a.done);
  p.net.answer = () => ({ status: 200 });
  await p.pass(TRY_MS);
  assert.deepEqual(asked(p), ["POST /api/a", `DELETE /api/a/${a.key}`]);
  assert.equal(p.sent[1].url.split("?")[1], `tapped=${START + 3_000}`, "and says when");
  assert.equal(p.store.kept.ann, undefined);
  // Its first try got in after all, and it's still taken back; the app closed meanwhile.
  p.net.answer = () => ({ status: 0 });
  const b = p.box.put(line("b"));
  await p.pass(3_000);
  assert.equal(p.box.takeOut(b.key), true, "tried");
  const again = phone(p.store);
  again.box.now();
  await calm();
  assert.deepEqual(asked(again), [`DELETE /api/b/${b.key}`]);
});

test("as the page closes: ten at most, answers first", async () => {
  const p = phone();
  p.box.noSignal();
  p.net.answer = () => ({ status: 0 });
  for (let i = 0; i < 20; i++) p.box.put(tap(`say${i}`, { kind: "say" }));
  p.box.put(tap("mine"));
  await calm();
  p.sent.length = 0;
  p.box.leaving();
  assert.equal(p.sent.length, 10);
  assert.equal(urls(p)[0], "mine");
});

test("as the page closes: one with nothing to ask first goes, though it says so with an empty list", () => {
  const sent = [];
  let kept = null;
  const box = new Outbox({ load: () => kept, save: (v) => (kept = v), steady: () => 0, later: () => () => {}, online: () => true, key: () => "k", turn: () => new Promise(() => {}), send: async (url) => (sent.push(url), { status: 200, body: {}, date: null }) });
  box.put({ kind: "call", slot: "call:1", url: "/api/answers", body: { live: true }, first: [], note: { value: "yes" } });
  box.leaving();
  assert.deepEqual(sent, ["/api/answers"]);
});

test("the signal's back while a try from before it is still hanging: the next is at once", async () => {
  const p = phone();
  p.net.answer = (url, body, n) => (n === 1 ? null : { status: 200 });
  p.box.put(tap("a"));
  await p.pass(3_000);
  p.box.back();
  await p.pass(TRY_MS - 3_000 + 10);
  assert.equal(p.sent.length, 2);
  assert.equal(p.store.kept.ann, undefined);
});

test("undone before it was sent, it never is", async () => {
  const p = phone();
  p.box.noSignal();
  p.net.answer = () => ({ status: 0 });
  p.box.put(tap("a"));
  await calm();
  const b = p.box.put(tap("b"));
  assert.equal(p.box.takeOut(b.key), true, "it never left");
  await assert.rejects(b.done);
  const first = p.box.state().waiting[0].key;
  assert.equal(p.box.takeOut(first), false, "it was tried: it may have got in");
  p.net.answer = () => ({ status: 200 });
  await p.pass(30_000);
  assert.ok(!urls(p).includes("b"));
  assert.equal(p.box.state().waiting.length, 0);
});

test("the join it needs is a yes when they're in it already, and a no stops the answer", async () => {
  const p = phone();
  p.net.answer = (url) => (url === "/api/join" ? { status: 409, body: { error: "You're already in it" } } : { status: 200 });
  await p.box.put(tap("a", { first: { url: "/api/join", body: {} } })).done;
  assert.deepEqual(urls(p), ["join", "a"]);
  p.net.answer = (url) => (url === "/api/join" ? { status: 403, body: { error: "It's full" } } : { status: 200 });
  await assert.rejects(p.box.put(tap("b", { first: { url: "/api/join", body: {} } })).done, /It's full/);
  assert.deepEqual(urls(p), ["join", "a", "join"]);
});

test("closed and opened again: it's sent as the app opens, and nobody there to hear is told so", async () => {
  const p = phone();
  p.box.noSignal();
  p.net.answer = () => ({ status: 0 });
  p.box.put(tap("a", { note: { bet: 20 } }));
  await calm();
  const again = phone(p.store);
  const told = [];
  again.box.onTold((t) => told.push([t.errand.note.bet, t.ok, t.heard]));
  again.box.now();
  await calm();
  assert.deepEqual(urls(again), ["a"]);
  assert.deepEqual(told, [[20, true, false]]);
});

test("two tabs: one sends it, once, and the other hears it's gone", async () => {
  const p = phone();
  p.box.noSignal();
  p.net.answer = () => ({ status: 0 });
  const a = p.box.put(tap("a"));
  await calm();
  const other = p.tab();
  p.sent.length = 0;
  p.net.answer = () => ({ status: 200 });
  p.box.now();
  other.now();
  await calm();
  assert.deepEqual(urls(p), ["a"]);
  await a.done;
  other.changedElsewhere();
  assert.equal(other.state().waiting.length, 0);
});

test("another account on the same phone never sends what isn't its own", async () => {
  const p = phone();
  p.box.noSignal();
  p.net.answer = () => ({ status: 0 });
  p.box.put(tap("a"));
  await calm();
  const bo = phone(p.store, "bo");
  bo.box.now();
  await calm();
  assert.equal(bo.sent.length, 0);
  assert.equal(JSON.parse(p.store.kept.ann).length, 1);
});

test("a read waits for what's been tapped to be tried, and for nothing else", async () => {
  const p = phone();
  await p.box.saidFirst(["call"]);
  p.net.answer = () => null;
  p.box.put(tap("s", { kind: "score" }));
  await p.box.saidFirst(["call"]);
  p.box.put(tap("a"));
  let read = false;
  void p.box.saidFirst(["call"]).then(() => (read = true));
  await p.pass(TRY_MS - 200);
  assert.equal(read, false);
  await p.pass(400);
  assert.equal(read, true, "it's been tried: the read goes");
});

test("a day is as long as anything's kept, and sixty as many", async () => {
  const p = phone();
  p.box.noSignal();
  p.net.answer = () => ({ status: 0 });
  p.box.answered(START);
  for (let i = 0; i < MOST; i++) p.box.put(tap(`x${i}`));
  await assert.rejects(p.box.put(tap("one-more")).done, /Too much/);
  await p.pass(KEEP_MS + 60_000);
  assert.equal(p.box.state().waiting.length, 0);
});

test("the server's clock is the furthest on it's been heard: one kept on the way says an older time", () => {
  const p = phone();
  p.box.answered(START);
  p.box.answered(START - 60_000);
  assert.equal(p.box.time(), START);
});
