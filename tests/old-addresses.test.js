// Where the older design's addresses go (src/lib/old-addresses.ts): bookmarks, a phone's home-screen icon, notifications already sent.
// scripts/dev-test/check-old-addresses.js walks them for real. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { forwardOld, OLD_PAGES, OURS_AGAIN } = jiti("../src/lib/old-addresses.ts");
const { isNewDesignRoute } = jiti("../src/new/routes.ts");
const { saved } = jiti("../src/lib/server/api-route.ts");

const S = "2f7c1e9a-0000-4000-8000-000000000001", S2 = "2f7c1e9a-0000-4000-8000-000000000002";
const A = "aaaaaaaa-0000-4000-8000-000000000001", B = "aaaaaaaa-0000-4000-8000-000000000002";
const mine = (leagueId, seasonId = S, more = {}) => ({ leagueId, seasonId, runs: false, ...more });
const go = (address, games) => {
  const u = new URL(address, "http://x");
  return forwardOld(u.pathname.split("/").filter(Boolean).length ? u.pathname.split("/").filter(Boolean) : ["overview"], u.searchParams.get("league"), games);
};

test("signed out: sign in, and back to the same address after", () => {
  assert.equal(go("/episodes/7", null), `/signin?next=${encodeURIComponent("/episodes/7")}`);
  assert.equal(go(`/?league=${A}`, null), `/signin?next=${encodeURIComponent(`/?league=${A}`)}`);
  assert.equal(go("/sign-in", null), "/signin");
  // It was where an account was made.
  assert.equal(go("/account", null), "/start/1");
});

test("the game a link names, on the page that does that page's job now", () => {
  const games = [mine(A), mine(B, S2)];
  const G = `/show/${S}/game/${A}`;
  for (const [from, to] of [
    [`/?league=${A}`, G],
    [`/lineup?league=${A}`, G],
    [`/team?league=${A}`, G],
    [`/pick?league=${A}`, G],
    [`/scoreboard?league=${A}`, G],
    [`/scoreboard/alex?league=${A}`, `${G}?who=alex`],
    [`/scoreboard/lines?league=${A}`, G],
    [`/episodes?league=${A}`, `/show/${S}/episodes`],
    [`/episodes/7?league=${A}`, `/show/${S}/episodes?page=ep7`],
    [`/reveal/7?league=${A}`, `/show/${S}/tonight?page=reveal&ep=7`],
    [`/draft?league=${A}`, `/show/${S}/draft?game=${A}`],
    [`/draft/board?league=${A}`, `/show/${S}/draft?game=${A}`],
    [`/waivers/results/6?league=${A}`, `/show/${S}/waivers?game=${A}`],
    [`/research/waivers?league=${A}`, `/show/${S}/waivers?game=${A}`],
    [`/research?league=${A}`, `/show/${S}/cast?view=stats`],
    [`/cast?league=${A}`, `/show/${S}/cast`],
    [`/chat?league=${A}`, `/show/${S}/chat`],
  ])
    assert.equal(go(from, games), to, from);
});

test("no game named: the show you play on when it's the only one, else Home", () => {
  assert.equal(go("/episodes/7", [mine(A)]), `/show/${S}/episodes?page=ep7`);
  assert.equal(go("/lineup", [mine(A)]), `/show/${S}/game/${A}`);
  // Two games on it: which one, nobody can say.
  assert.equal(go("/lineup", [mine(A), mine(B)]), `/show/${S}/games`);
  assert.equal(go("/draft", [mine(A), mine(B)]), `/show/${S}/games`);
  assert.equal(go("/episodes/7", [mine(A), mine(B, S2)]), "/home");
  assert.equal(go("/episodes/7", []), "/home");
  // One put away says nothing about where you play now, and opens when it's named.
  assert.equal(go("/chat", [mine(A), mine(B, S2, { away: true })]), `/show/${S}/chat`);
  assert.equal(go(`/chat?league=${B}`, [mine(A), mine(B, S2, { away: true })]), `/show/${S2}/chat`);
});

test("somebody else's game, or one that's gone, is as if none was named", () => {
  assert.equal(go("/chat?league=nonsense", [mine(A), mine(B, S2)]), "/home");
  assert.equal(go(`/chat?league=${B}`, [mine(A)]), `/show/${S}/chat`);
});

test("its settings: whoever runs it, to running it; a player, to the game", () => {
  assert.equal(go(`/setup/players?league=${A}`, [mine(A)]), `/show/${S}/game/${A}`);
  assert.equal(go(`/setup?league=${A}`, [mine(A, S, { runs: true })]), `/show/${S}/backstage?game=${A}`);
  assert.equal(go(`/setup/rules/edit?league=${A}`, [mine(A, S, { runs: true })]), `/show/${S}/backstage/rules?game=${A}`);
  assert.equal(go(`/episodes/7/research?league=${A}`, [mine(A, S, { runs: true })]), `/show/${S}/backstage/results?ep=7`);
  assert.equal(go(`/episodes/7/research?league=${A}`, [mine(A)]), `/show/${S}/episodes?page=ep7`);
});

test("an address that makes no sense still lands on the page it was under", () => {
  assert.equal(go("/episodes/banana", [mine(A)]), `/show/${S}/episodes`);
  assert.equal(go("/reveal/0", [mine(A)]), `/show/${S}/tonight`);
  assert.equal(go("/setup/nothing/at/all", [mine(A)]), `/show/${S}/game/${A}`);
});

test("every old address goes to a page of this design, whoever asks", () => {
  for (const page of OLD_PAGES)
    for (const games of [null, [], [mine(A)], [mine(A), mine(B, S2)]])
      for (const rest of ["", "/7", "/7/research"]) {
        const to = go(`/${page}${rest}`, games);
        assert.ok(isNewDesignRoute(to.split("?")[0]), `/${page}${rest} -> ${to}`);
      }
});

test("one that's a page of ours again is only the old one's with the game it was about", () => {
  assert.deepEqual([...OURS_AGAIN], ["chat"]);
  for (const page of OURS_AGAIN) assert.ok(fs.existsSync(path.join(__dirname, "..", "src", "app", "(new)", "(in)", page)), page);
  assert.match(fs.readFileSync(path.join(__dirname, "..", "next.config.ts"), "utf8"), /OURS_AGAIN\.includes\(page\) \? \{ has: \[LEAGUE\] \}/);
});

test("no page of the app has an old address any more", () => {
  const app = path.join(__dirname, "..", "src", "app");
  for (const page of [...OLD_PAGES, "dashboard"]) assert.ok(!fs.existsSync(path.join(app, page)), `src/app/${page} would never be reached: next.config.ts sends /${page} on`);
});

// The older design took the whole game as a move's answer, and the results in it with it (it went on until its routes did, December 2026).
test("a move answers that it's saved, and never the game", async () => {
  const ask = (from) => saved(new Request("http://x/api/leagues/a/team", { method: "POST", headers: from ? { referer: from } : {} }));
  for (const from of [null, `http://x/show/${S}/games`, "http://x/", "http://x/home", "http://x/chat", "about:blank", "nonsense"]) {
    const r = ask(from);
    assert.equal(r.status, 200, String(from));
    assert.deepEqual(await r.json(), { ok: true });
  }
  // A page of the older design still open would take that for its game: it's told instead.
  for (const from of ["http://x/lineup", "http://x/pick?league=1", "http://x/setup/players"]) {
    const r = ask(from);
    assert.equal(r.status, 409, from);
    assert.match((await r.json()).error, /^Saved\. .*Reload the page/);
  }
  const under = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? under(path.join(d, e.name)) : [path.join(d, e.name)]));
  for (const f of under(path.join(__dirname, "..", "src", "app", "api")))
    assert.doesNotMatch(fs.readFileSync(f, "utf8"), /\.json\(\s*(state|s|(rows\[0\]|league|row)\.state)\s*[,)]/, `${f} answers with a whole game`);
});
