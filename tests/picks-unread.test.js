/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of tests/ */
// A day's games to pick (src/new/sports/us/big-day.tsx: a league's Games tab, and the Games page for somebody here only for a sport), while who picked what is
// still being read: nothing's said of it, and nothing moves when it comes. Christmas Eve, 2026: a phone still loading said "Nobody picked" under a game five
// people had picked. Drawn here as the app draws it, with no server.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const React = (globalThis.React = require("react"));
const { renderToStaticMarkup } = require("react-dom/server");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { AppRouterContext } = require("next/dist/shared/lib/app-router-context.shared-runtime");
const { PathnameContext, SearchParamsContext } = require("next/dist/shared/lib/hooks-client-context.shared-runtime");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { BigDaySection } = jiti("../src/new/sports/us/big-day.tsx");

const [LEAGUE, WEEK, HOUR] = ["football/nfl", "2026-12-23", 3_600_000];
const side = (id, name) => ({ id, name, short: name, abbr: name.slice(0, 3).toUpperCase(), score: null, winner: false });
const game = (on) => ({ id: "g1", league: LEAGUE, at: new Date(Date.now() + (on ? -HOUR : HOUR)).toISOString(), state: on ? "in" : "pre", final: false, tbd: false, sides: [side("34", "Texans"), side("21", "Eagles")] });
/** The section as somebody on a couch sees it. `round`: the couch's week; null, nobody there has ever picked; undefined, not heard yet. `read`: what's come of that week. */
function drawn({ on, round = WEEK, read }) {
  const client = new QueryClient();
  if (read) client.setQueryData(["new-design", "couch-picks", "c1", LEAGUE, WEEK], { unit: "week", people: [{ id: "u1", name: "Sam" }], games: [], picks: read });
  const router = { push() {}, replace() {}, back() {}, forward() {}, refresh() {}, prefetch() {} };
  const inside = [[AppRouterContext.Provider, { value: router }], [SearchParamsContext.Provider, { value: new URLSearchParams() }], [PathnameContext.Provider, { value: "/games" }], [QueryClientProvider, { client }]];
  const html = renderToStaticMarkup(inside.reduceRight((x, [as, props]) => React.createElement(as, props, x), React.createElement(BigDaySection, { league: LEAGUE, big: { name: "Tonight", day: "2026-12-24", games: [game(on)] }, couchId: "c1", round })));
  client.clear();
  return { says: html.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\u00a0/g, " ").replace(/\s+/g, " "), line: /data-big-says/.test(html), band: /grid h-11/.test(html) };
}
const OF_PICKS = /Nobody picked|No picks yet|Tap who you think wins|You.ve picked/;

test("still being read, a game says nothing of who picked it, whether it's on or to come", () => {
  for (const on of [true, false])
    for (const round of [undefined, WEEK]) {
      const d = drawn({ on, round });
      assert.match(d.says, /Texans Eagles/);
      assert.doesNotMatch(d.says, OF_PICKS, `${on ? "on" : "to come"}, ${round ? "the week's being read" : "which week isn't known"}`);
    }
});

test("read, it says so: nobody has, somebody has, or nobody there ever did", () => {
  assert.match(drawn({ on: true, read: [] }).says, /Nobody picked/);
  assert.match(drawn({ on: false, read: [] }).says, /Tap who you think wins\. .*No picks yet/);
  assert.match(drawn({ on: true, round: null }).says, /Nobody picked/);
  const sam = drawn({ on: false, read: [{ game: "g1", who: "u1", side: "21" }] });
  assert.match(sam.says, /Tap who you think wins\. Sam has picked\./);
  assert.doesNotMatch(sam.says, /No picks yet|Nobody picked/);
});

test("nothing moves when it comes: the line over the games and the strip under one keep their places", () => {
  for (const on of [true, false]) {
    const [before, after] = [drawn({ on }), drawn({ on, read: [] })];
    assert.deepEqual([before.line, before.band], [after.line, after.band]);
    assert.ok(before.band);
  }
});
