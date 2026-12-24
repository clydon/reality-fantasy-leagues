// A sheet opened from another (src/new/ui/sheet-history.ts): the first one's own step back out of the history can land after the next is up, on a
// phone that's slow with it, and mustn't take that one down with it (BACKLOG 820: a tap on a friend in the couch's sheet opened theirs and went
// straight back). The hook run by hand on a made-up history: scripts/dev-test/check-sheet-back.js has it in a browser. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const src = path.join(__dirname, "..", "src");

/** Just enough of React to run a hook by hand: a component's refs, and its effects after each draw. */
let drawing = null;
const hooks = {
  useRef: (v) => (drawing.cells[drawing.i] ??= { current: v }, drawing.cells[drawing.i++]),
  useEffect: (fn, deps) => {
    const c = drawing;
    const at = c.i++;
    const was = c.cells[at];
    if (was && deps && deps.every((d, k) => Object.is(d, was.deps[k]))) return;
    c.after.push(() => {
      was?.stop?.();
      c.cells[at] = { deps, stop: fn() };
    });
  },
};
function component(hook) {
  const c = { cells: [], after: [], i: 0 };
  return (...props) => {
    c.i = 0;
    drawing = c;
    hook(...props);
    drawing = null;
    for (const f of c.after.splice(0)) f();
  };
}

/** A browser's history whose steps land `late` ms after they're asked for. */
function browser(late) {
  const listeners = [];
  class History {
    entries = [{ state: null }];
    at = 0;
    get state() { return this.entries[this.at].state; }
    get length() { return this.entries.length; }
    pushState(state) { this.entries = [...this.entries.slice(0, this.at + 1), { state }]; this.at++; }
    replaceState(state) { this.entries[this.at] = { state }; }
    back() {
      setTimeout(() => {
        if (!this.at) return;
        this.at--;
        let stopped = false;
        const e = { state: this.state, stopImmediatePropagation: () => (stopped = true) };
        for (const f of listeners) if (!stopped) f(e);
      }, late);
    }
  }
  const history = new History();
  Object.assign(globalThis, { History, window: { history, location: { href: "https://x.test/home", pathname: "/home" }, addEventListener: (k, f) => k === "popstate" && listeners.push(f) } });
  return history;
}
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** The hook on a history of its own: a module anew each time, since it keeps the open sheets to itself. */
function sheets(late) {
  const history = browser(late);
  const jiti = require("jiti")(__filename, { alias: { "@": src }, moduleCache: false, virtualModules: { react: hooks } });
  const { useSheetHistory } = jiti("../src/new/ui/sheet-history.ts");
  const said = [];
  const sheet = (name, back) => component((open) => useSheetHistory(open, () => said.push(`${name} closed`), back && (() => said.push(`${name} back`))));
  return { history, said, sheet };
}

for (const late of [0, 80, 500])
  test(`a sheet opened from another stays up when the first one's own step back lands ${late} ms late, and Back takes it to the first`, async () => {
    const { history, said, sheet } = sheets(late);
    const [couch, friend] = [sheet("couch"), sheet("friend", true)];
    couch(true);
    friend(false);
    assert.equal(history.length, 2, "the couch's sheet has an entry");
    // A tap on somebody in it: it closes, and theirs opens 30 ms later (couch-sheets.tsx openCouchSheet).
    couch(false);
    await wait(30);
    friend(true);
    await wait(late + 60);
    assert.deepEqual(said, [], "theirs is still up");
    assert.equal(typeof history.state?.gysSheet, "string", "with an entry of its own");
    assert.equal(history.length, 2, "and nothing left behind by the first");
    history.back();
    await wait(late + 60);
    assert.deepEqual(said, ["friend back"], "Back is its own arrow, once");
  });

test("with one still up under them, neither it nor the new one goes; then Back closes them one at a time", async () => {
  const { history, said, sheet } = sheets(80);
  const [under, first, next] = [sheet("under"), sheet("first"), sheet("next")];
  under(true);
  first(true);
  assert.equal(history.length, 3);
  first(false);
  await wait(30);
  next(true);
  await wait(140);
  assert.deepEqual([said, history.at], [[], 2], "the one under it and the new one, an entry each");
  history.back();
  await wait(140);
  assert.deepEqual([said, history.at], [["next closed"], 1]);
  history.back();
  await wait(140);
  assert.deepEqual([said, history.at], [["next closed", "under closed"], 0]);
});

test("a link in a sheet that has a way back goes where it goes, with no sheet up over it", async () => {
  const { history, said, sheet } = sheets(0);
  const friend = sheet("friend", true);
  friend(true);
  // As Next's router puts the page on.
  window.history.pushState({ page: "the NFL" }, "", "/league/football/nfl/schedule");
  await wait(30);
  assert.deepEqual(said, ["friend closed"], "shut, not gone back from: that opened the couch's sheet on the NFL's page");
  assert.deepEqual([history.at, history.state], [1, { page: "the NFL" }], "the page has the sheet's entry, so Back is Home");
});

test("a link in a sheet over another goes with neither up over the page, and Back is the page they were on", async () => {
  const { history, said, sheet } = sheets(0);
  const [card, compare] = [sheet("card"), sheet("compare")];
  card(true);
  compare(true);
  window.history.pushState({ page: "side by side" }, "", "/show/s1/cast/people/a/with/b");
  await wait(30);
  assert.deepEqual(said, ["compare closed", "card closed"]);
  card(false);
  compare(false);
  await wait(30);
  assert.deepEqual(history.state, { page: "side by side" }, "and closing them doesn't leave it");
});

test("a sheet closed by its own button takes its entry with it: no dead Back", async () => {
  const { history, said, sheet } = sheets(80);
  const one = sheet("one");
  one(true);
  assert.equal(history.at, 1);
  one(false);
  await wait(140);
  assert.deepEqual([said, history.at], [[], 0]);
});
