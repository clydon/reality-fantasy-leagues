// A first look the server makes ahead of somebody (src/lib/server/ask-ahead.ts) is let in by a key only this process knows, for a read only, and only
// while the pass is on. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
process.env.AUTH_DATABASE_URL ??= "postgres://nobody@localhost:1/none";
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { askAhead, askedAheadFor, sheetsOf, AHEAD_HEADER } = jiti("../src/lib/server/ask-ahead.ts");
const { pool } = jiti("../src/lib/server/db.ts");

const req = (said, method = "GET") => new Request("http://localhost/api/me/home", { method, headers: said === null ? {} : { [AHEAD_HEADER]: said } });

test("nobody's let in without the key of a pass that's on", () => {
  assert.equal(askedAheadFor(req(null)), null);
  assert.equal(askedAheadFor(req(":someone")), null);
  assert.equal(askedAheadFor(req("null:someone")), null, "no pass on: no key is right");
  globalThis.__gysAhead.key = "right";
  try {
    assert.equal(askedAheadFor(req("right:someone")), "someone");
    assert.equal(askedAheadFor(req("right:a:b")), "a:b");
    for (const said of [null, "", "right", "right:", ":someone", "wrong:someone", "righ:someone", "rightt:someone"]) assert.equal(askedAheadFor(req(said)), null, String(said));
    assert.equal(askedAheadFor(req("right:someone", "POST")), null, "a read only");
  } finally {
    globalThis.__gysAhead.key = null;
  }
  assert.equal(askedAheadFor(req("right:someone")), null, "and gone once the pass ends");
});

// A week's sheet and a call on one game, as /api/sports/mine says them.
const NFL = "football/nfl";
const sheet = (leagueId, more = {}) => ({ league: NFL, games: 16, seasonId: "s-1", leagueId, episode: 16, event: "1", ...more });

/** What the server asks itself for these people, each with what their phone's first read of their sports says: the paths, in order. */
async function asked(mines, o) {
  const paths = [];
  const was = { query: pool.query, fetch: globalThis.fetch };
  pool.query = async () => ({ rows: Object.keys(mines).map((id) => ({ id, couch: "c-1" })) });
  globalThis.fetch = async (url, init) => {
    const at = new URL(url);
    const person = init.headers[AHEAD_HEADER].split(":").at(-1);
    const parts = at.pathname === "/api/screen" ? at.searchParams.getAll("p") : [`${at.pathname}${at.search}`];
    paths.push(...parts);
    return Response.json({ parts: parts.map((p) => [p, 200, p === "/api/sports/mine" ? mines[person] : { shows: [] }]) });
  };
  try {
    const did = await askAhead({ base: "http://here.test", ...o });
    assert.equal(did.failed, 0);
  } finally {
    pool.query = was.query;
    globalThis.fetch = was.fetch;
  }
  return paths;
}

test("a server that has just started asks for a sport's sheets once, whoever's on them", async () => {
  const mine = { seasons: [{ league: NFL }], games: [sheet("g-1"), sheet("g-1", { event: "2" }), sheet("g-2", { games: 1 })] };
  const paths = await asked({ ann: mine, bob: mine }, { sheets: true });
  const sheets = paths.filter((p) => p.includes("/answers"));
  // The address its Games tab asks for (src/new/data.ts useSheetsQuestions), and never a call on one game.
  assert.deepEqual(sheets, [`/api/seasons/s-1/answers?${new URLSearchParams({ league: "g-1", episode: "16" })}`]);
  assert.ok(paths.indexOf(sheets[0]) > paths.findIndex((p) => p.startsWith("/api/sports/results")), "after what the sport's results ask for");
});

test("between releases the sheets are left alone, and there's an end to them", async () => {
  const mine = { seasons: [{ league: NFL }], games: Array.from({ length: 9 }, (_, i) => sheet(`g-${i}`)) };
  assert.equal((await asked({ ann: mine }, {})).filter((p) => p.includes("/answers")).length, 0);
  assert.equal((await asked({ ann: mine, bob: mine }, { sheets: true })).filter((p) => p.includes("/answers")).length, 6);
});

test("a sheet is a week's games in a sport they've a season of", () => {
  assert.deepEqual(sheetsOf(undefined, [NFL]), []);
  assert.deepEqual(sheetsOf({ games: [sheet("g-1", { league: "basketball/nba" })] }, [NFL]), []);
});
