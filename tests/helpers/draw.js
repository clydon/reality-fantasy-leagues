// A screen as somebody would first see it, drawn from the answers you give its reads: the app's own component, no server and no browser. For proving what's
// on a page, or what a page asks for, where reading its source can't (sports-held-from.test.js: a hidden game's score in a number worked out from it).
//
//   const { draw } = require("./helpers/draw.js");
//   const page = draw("src/new/stats/league-players.tsx", "LeaguePlayers", { league: "football/nfl" }, {
//     at: "2026-12-20T17:00:00Z",                                   the moment it's drawn at
//     answers: [[["profile"], { hideSportsScores: true }], ...],    each read's key (after "new-design") and its answer
//     address: "/league/football/nfl/players?team=2",
//   });
//   page.text     what it says (its labels for whoever hears it in page.labels); page.html, all of it
//   page.asked    every read it has, by its key; page.fetching, those of them it would ask the server for now (switched on, and no answer given)
//
// It's the first drawing: nothing that happens after it's up (an effect, a tap, a read coming in) has happened. The first component takes ten seconds or so to
// load (it brings most of the app with it), the rest are quick.
const path = require("path");
const root = path.join(__dirname, "..", "..");
globalThis.React = require("react");
const React = globalThis.React;
const { renderToStaticMarkup } = require("react-dom/server");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { AppRouterContext } = require("next/dist/shared/lib/app-router-context.shared-runtime");
const { PathnameContext, SearchParamsContext } = require("next/dist/shared/lib/hooks-client-context.shared-runtime");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, moduleCache: true, alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });

/** Everything that asks the time is told `at`, until `then` is done. */
function atMoment(at, then) {
  const Real = Date;
  const off = Real.parse(at) - Real.now();
  globalThis.Date = class extends Real {
    constructor(...a) {
      if (a.length) super(...a);
      else super(Real.now() + off);
    }
    static now() {
      return Real.now() + off;
    }
  };
  try {
    return then();
  } finally {
    globalThis.Date = Real;
  }
}

const NOTHING = () => {};
const router = { push: NOTHING, replace: NOTHING, back: NOTHING, forward: NOTHING, refresh: NOTHING, prefetch: NOTHING };
const plain = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

function draw(file, name, props, { at, answers = [], address = "/" }) {
  const Component = jiti(path.join(root, file))[name];
  if (!Component) throw new Error(`${file} has no ${name}`);
  const url = new URL(address, "http://a.test");
  return atMoment(at, () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    for (const [key, data] of answers) client.setQueryData(["new-design", ...key], data);
    const el = [
      [QueryClientProvider, { client }],
      [AppRouterContext.Provider, { value: router }],
      [PathnameContext.Provider, { value: url.pathname }],
      [SearchParamsContext.Provider, { value: url.searchParams }],
    ].reduceRight((inside, [C, p]) => React.createElement(C, p, inside), React.createElement(Component, props));
    const html = renderToStaticMarkup(el);
    const all = client.getQueryCache().getAll();
    const [asked, fetching] = [all, all.filter((q) => q.state.data === undefined && q.options.enabled !== false)].map((qs) => qs.map((q) => q.queryKey.slice(1)));
    client.clear();
    return {
      html,
      text: plain(html.replace(/<[^>]+>/g, " ")),
      labels: [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => plain(m[1])),
      asked,
      fetching,
    };
  });
}

module.exports = { draw };
