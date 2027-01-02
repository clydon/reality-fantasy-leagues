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

/** A browser's history whose steps land `late` ms after they're asked for. Its listeners are called in the order they were added, capturing or not, as
 *  Chrome calls a window's. */
function browser(late) {
  const listeners = [];
  class History {
    entries = [{ state: null, url: "https://x.test/home" }];
    at = 0;
    get state() { return this.entries[this.at].state; }
    get url() { return this.entries[this.at].url; }
    get length() { return this.entries.length; }
    pushState(state, _, url) { this.entries = [...this.entries.slice(0, this.at + 1), { state, url: new URL(url ?? this.url, this.url).href }]; this.at++; }
    replaceState(state, _, url) { this.entries[this.at] = { state, url: new URL(url ?? this.url, this.url).href }; }
    back() { this.go(-1); }
    go(by) {
      setTimeout(() => {
        if (!this.entries[this.at + by]) return;
        this.at += by;
        let stopped = false;
        const e = { state: this.state, stopImmediatePropagation: () => (stopped = true) };
        for (const f of listeners) if (!stopped) f(e);
      }, late);
    }
  }
  const history = new History();
  Object.assign(globalThis, { History, window: { history, location: { get href() { return history.url; }, get pathname() { return new URL(history.url).pathname; } }, addEventListener: (k, f) => k === "popstate" && listeners.push(f) } });
  return history;
}
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** The hook on a history of its own: a module anew each time, since it keeps the open sheets to itself. */
function sheets(late) {
  const history = browser(late);
  const held = { on: false };
  const jiti = require("jiti")(__filename, { alias: { "@": src }, moduleCache: false, virtualModules: { react: hooks, "./busy": { pageLocked: () => held.on } } });
  const { hearSteps, useSheetHistory } = jiti("../src/new/ui/sheet-history.ts");
  const said = [];
  const sheet = (name, back) => component((open) => useSheetHistory(open, () => said.push(`${name} closed`), back && (() => said.push(`${name} back`))));
  return { history, said, sheet, hearSteps, held };
}
/** Next's router: what it hears, listening from the page's first draw on. */
function router(history) {
  const heard = [];
  window.addEventListener("popstate", () => heard.push(history.url.replace("https://x.test", "")));
  return heard;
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

test("Next's router hears none of the sheets' own steps back, and every other", async () => {
  const { history, said, sheet, hearSteps } = sheets(0);
  // As the app's own first effects run, then the router's, which is round them (nav.tsx NavMotion; next/dist/client/components/app-router.js).
  hearSteps();
  const heard = router(history);
  const one = sheet("one");
  one(true);
  one(false);
  await wait(30);
  assert.deepEqual([history.at, heard], [0, []], "closed by its own button");
  one(true);
  history.back();
  await wait(30);
  assert.deepEqual([history.at, said, heard], [0, ["one closed"], []], "closed by the phone's Back");
  one(false);
  window.history.pushState({ page: "tonight" }, "", "/show/s1/tonight");
  history.back();
  await wait(30);
  assert.deepEqual([history.at, heard], [0, ["/home"]], "a Back with no sheet up is the router's");
});

test("while a write holds the page, Back isn't the sheets': the page puts it back (ui/busy.tsx PageLock), and the sheet stays", async () => {
  const { history, said, sheet, hearSteps, held } = sheets(0);
  hearSteps();
  const save = sheet("save");
  save(true);
  held.on = true;
  // PageLock's own ear, wherever it comes in the order.
  window.addEventListener("popstate", (e) => held.on && (e.stopImmediatePropagation(), history.go(1)));
  const heard = router(history);
  history.back();
  await wait(60);
  assert.deepEqual([history.at, said, heard], [1, [], []]);
  held.on = false;
});

test("a page that closes by taking itself off the address, with a sheet up over it, stays closed: Not yet to a link's results", async () => {
  /** The page at its own address, its question asked in a sheet, and Not yet; what the router read on the way. */
  const notYet = async (first) => {
    const { history, sheet, hearSteps } = sheets(0);
    window.history.replaceState({ page: 1 }, "", "/show/s1/tonight?page=reveal&ep=4");
    if (first) hearSteps();
    const heard = router(history);
    const ask = sheet("ask");
    ask(true);
    // ui/page.tsx close(), then the question goes with the page.
    window.history.replaceState(null, "", "/show/s1/tonight");
    ask(false);
    await wait(30);
    return { at: history.at, now: history.url.replace("https://x.test", ""), heard };
  };
  assert.deepEqual(await notYet(true), { at: 0, now: "/show/s1/tonight", heard: [] });
  // Listening only from its first sheet on, as it did: the router is told the address the page has just left, and draws it again.
  assert.deepEqual((await notYet(false)).heard, ["/show/s1/tonight?page=reveal&ep=4"], "which is why it has to be there first");
});

test("a page gone back out of with a sheet still up over it is the router's to close, and the sheet goes with it", async () => {
  const { history, said, sheet, hearSteps } = sheets(0);
  window.history.replaceState({ page: 1 }, "", "/show/s1/tonight");
  hearSteps();
  const heard = router(history);
  window.history.pushState({ page: 2 }, "", "/show/s1/tonight?page=reveal&ep=4");
  sheet("ask", true)(true);
  // Opened by a link from the page itself, it closes by going back to that, past the sheet's entry (ui/page.tsx stepsTo).
  history.go(-2);
  await wait(30);
  assert.deepEqual([said, heard, history.url], [["ask closed"], ["/show/s1/tonight"], "https://x.test/show/s1/tonight"]);
});

test("an address changed under a sheet (a filter) stays once the sheet is down, by its button and by Back", async () => {
  for (const by of ["its button", "Back"]) {
    const { history, sheet, hearSteps } = sheets(0);
    hearSteps();
    const heard = router(history);
    const one = sheet("one");
    one(true);
    window.history.replaceState({ page: 1 }, "", "/home?show=mine");
    if (by === "Back") history.back();
    else one(false);
    await wait(30);
    assert.deepEqual([history.at, history.url, heard], [0, "https://x.test/home?show=mine", []], by);
  }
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

test("steps inside a page (the reveal's cards): Back is one of them at a time, then the page; and its own close goes past them all", async () => {
  /** The reveal on its third card, opened by a tap on Tonight. `close`: its Close (ui/page.tsx), else the phone's Back pressed `backs` times. */
  const reveal = async ({ backs = 0, close = false }) => {
    const history = browser(0);
    const jiti = require("jiti")(__filename, { alias: { "@": src }, moduleCache: false, virtualModules: { react: hooks, "./busy": { pageLocked: () => false } } });
    const { hearSteps, sheetsOnPage, useSheetHistory } = jiti("../src/new/ui/sheet-history.ts");
    window.history.replaceState({ page: 1 }, "", "/show/s1/tonight");
    hearSteps();
    const heard = router(history);
    window.history.pushState({ page: 2 }, "", "/show/s1/tonight?page=reveal");
    let at = 2;
    const cards = component((k, back) => useSheetHistory(k > 0, () => {}, back));
    const draw = () => cards(at, () => (at--, queueMicrotask(draw)));
    draw();
    for (let i = 0; i < backs; i++) {
      history.back();
      await wait(20);
    }
    if (close) history.go(-1 - sheetsOnPage());
    await wait(20);
    return { at, now: history.url.replace("https://x.test", ""), heard };
  };
  const [here, tonight] = ["/show/s1/tonight?page=reveal", "/show/s1/tonight"];
  assert.deepEqual(await reveal({ backs: 1 }), { at: 1, now: here, heard: [] });
  assert.deepEqual(await reveal({ backs: 2 }), { at: 0, now: here, heard: [] });
  assert.deepEqual(await reveal({ backs: 3 }), { at: 0, now: tonight, heard: [tonight] }, "from the first, it leaves");
  assert.deepEqual(await reveal({ close: true }), { at: 2, now: tonight, heard: [tonight] }, "closed from the third, in one go");
  assert.deepEqual(await reveal({ backs: 1, close: true }), { at: 1, now: tonight, heard: [tonight] });
});

test("a page loaded again partway (the reveal on its third card): it says where it was, Back is a card at a time from there, and no press does nothing", async () => {
  const [tonight, here] = ["/show/s1/tonight", "/show/s1/tonight?page=reveal"];
  /** The app's code anew on a history that's already there. */
  const load = (history) => {
    const jiti = require("jiti")(__filename, { alias: { "@": src }, moduleCache: false, virtualModules: { react: hooks, "./busy": { pageLocked: () => false } } });
    const m = jiti("../src/new/ui/sheet-history.ts");
    m.hearSteps();
    const went = [];
    const show = { at: 0 };
    // As the reveal does it: on the history's own entry, after the step is there.
    const cards = component((k, back) => (m.useSheetHistory(k > 0, () => {}, back), hooks.useEffect(() => m.keepPlace({ card: k }), [k])));
    const draw = () => cards(show.at, () => (show.at--, went.push(show.at), queueMicrotask(draw)));
    return { m, show, draw, went };
  };
  const history = browser(0);
  window.history.replaceState({ page: 1 }, "", tonight);
  window.history.pushState({ page: 2 }, "", here);
  const first = load(history);
  first.draw();
  for (first.show.at = 1; first.show.at < 3; first.show.at++) first.draw();
  first.show.at = 2;
  assert.deepEqual([history.length, history.at], [3, 2], "the page, and one step over it however many cards");
  // Loaded again: the same history, nothing of the page's own memory.
  const kept = browser(0);
  kept.entries = history.entries.map((e) => ({ ...e }));
  kept.at = history.at;
  const then = load(kept);
  assert.deepEqual(then.m.keptPlace(), { card: 2 }, "the entry says which card");
  then.show.at = then.m.keptPlace().card;
  then.draw();
  assert.deepEqual([kept.length, kept.at], [3, 2], "the step that was there is this page's now, with none over it");
  const where = [];
  for (let i = 0; i < 3; i++) {
    kept.back();
    await wait(20);
    where.push(kept.url.replace("https://x.test", ""));
  }
  assert.deepEqual([then.went, where], [[1, 0], [here, here, tonight]], "two cards back, then the page under it");
  // (Next writes the entry again on a refresh: the place stays; another address takes it off.)
  const other = load(browser(0));
  window.history.pushState({ page: 2 }, "", here);
  other.m.keepPlace({ card: 1 });
  window.history.replaceState({ page: 3 }, "", here);
  assert.deepEqual([other.m.keptPlace(), window.history.state.page], [{ card: 1 }, 3]);
  window.history.replaceState(null, "", tonight);
  assert.equal(other.m.keptPlace(), null);
});

test("Back over a gone sheet's entry leaves the page under it just the page, whatever Next writes meanwhile: the next Back from a sheet on it stays there", async () => {
  const { history, said, sheet, hearSteps } = sheets(5);
  window.history.pushState({ page: "the show" }, "", "/show/s1/tonight");
  hearSteps();
  // Next writes each entry it hears of again, from the state on screen as it does (app-router.js HistoryUpdater), the sheets' marks with it.
  window.addEventListener("popstate", () => window.history.replaceState({ ...window.history.state, next: true }, "", history.url));
  // The reveal at your own pace, a card in; then Watch the next episode, in the tap that closes it: its page takes the top entry, and the first one's is left under it.
  const [reveal, card] = [sheet("reveal"), sheet("card")];
  reveal(true);
  card(true);
  reveal(false);
  card(false);
  window.history.pushState({ page: "the next one" }, "", "/show/s1/tonight?page=watch");
  await wait(30);
  assert.deepEqual([history.at, history.url], [3, "https://x.test/show/s1/tonight?page=watch"]);
  history.back();
  await wait(60);
  assert.deepEqual([history.at, history.state], [1, { page: "the show", next: true }], "back on the show's page, which is nobody's sheet");
  // The reveal again, on the card it was: closed by Back, it's the show under it and not what was before the show.
  said.length = 0;
  const again = sheet("again");
  again(true);
  assert.equal(history.at, 2);
  history.back();
  await wait(60);
  assert.deepEqual([said, history.at, history.url], [["again closed"], 1, "https://x.test/show/s1/tonight"]);
});
