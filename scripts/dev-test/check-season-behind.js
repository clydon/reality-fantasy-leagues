// Dev-only check: a season scored by a sport's stats, read by someone behind live on one of its games on their own clock (lane 6 part
// 64, BACKLOG 676: the season's page said "72.6 so far" beside that game's "Score hidden"). Every read that counts the season (its
// games, its game's page, your results in the league: Home's row and the Games sheet) must say what the watch along's read says at
// that moment (sports-at-read.js: `?at=&event=`), never what's live; a clock paused and left holds its own game; watched as if live,
// the game counts nothing; shown, or live again, everything's back.
//
// Needs (on football/zt-cats: college football's reader finds none of the recording's people) sports-cats-world.js up with its season and sports-cats-live.js on it (a game over live: --over), its person showing scores:
//   node scripts/dev-test/sports-cats-world.js up --games=season --completed=3 --events=6 --recent=2 --ann=3 --shown=ann --link=football/zt-cats
//   node scripts/dev-test/sports-cats-live.js up --game=season --over
//   BASE=http://localhost:3028 node scripts/dev-test/check-season-behind.js [--world=.ui-atlas/sports-cats/world.json] [--game=season] [--who=ann]
// Run it against a server with the cards' reads on too (CARDS_GAMES=on CARDS_PAGE=on CARDS_SPORTS=on CARDS_EPISODES=on), as production
// has them. It leaves the person live, with nothing kept and the game not shown.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const { api } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;

(async () => {
  const w = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/sports-cats/world.json"), "utf8"));
  const g = w.games[arg("game", "season")];
  const a = await api({ user: g.users[arg("who", "ann")], pass: w.password, headers: w.headers ?? {} });
  const sum = await (await fetch(`${w.headers["x-gys-sports"]}/apis/site/v2/sports/${g.league}/summary?event=${g.event}`)).json();
  const plays = (sum.plays ?? (sum.drives?.previous ?? []).flatMap((d) => d.plays)).filter((p) => p.wallclock).map((p) => Date.parse(p.wallclock));
  const ok = async (r) => {
    const x = await r;
    if (x.status !== 200) throw new Error(`${x.status} ${JSON.stringify(x.body).slice(0, 200)}`);
    return x.body;
  };
  const place = (p, clock = null) => ok(a.call("POST", "/api/sports/places", { game: g.event, league: g.league, place: p, clock }));
  const behind = (at, wall = Date.now(), running = true) => place({ wall, moment: at, words: "Q2 9:30", mode: "synced", running }, { mode: "synced", at, wall, running });
  const said = (v) => (v ? { week: v.weekLive ? [v.weekLive.you, v.weekLive.them] : null, next: v.matchups?.next?.episode ?? null, table: v.table.map((t) => `${t.name} ${t.total}`).join(", ") } : null);
  const url = `/api/seasons/${g.seasonId}/games`;
  const mine = (r) => said(r.games.find((x) => x.leagueId === g.leagueId));
  const watch = async (at) => mine(await ok(a.call("GET", `${url}?only=${g.leagueId}&at=${at}&event=${g.event}`)));
  const reads = async () => {
    const [tab, page, results] = await Promise.all([ok(a.call("GET", `${url}?running=1`)), ok(a.call("GET", `${url}?only=${g.leagueId}`)), ok(a.call("GET", `/api/sports/results?league=${encodeURIComponent(g.league)}`))]);
    const r = results.results.find((x) => x.leagueId === g.leagueId);
    return { tab: mine(tab), page: mine(page), row: r ? { match: r.match ?? null, you: r.you } : null };
  };
  let bad = 0;
  const same = (name, x, y) => {
    const good = JSON.stringify(x) === JSON.stringify(y);
    if (!good) bad++;
    console.log(`${good ? "ok  " : "FAIL"} ${name}${good ? "" : `\n       got  ${JSON.stringify(x)}\n       want ${JSON.stringify(y)}`}`);
  };
  const differ = (name, x, y) => {
    const good = JSON.stringify(x) !== JSON.stringify(y);
    if (!good) bad++;
    console.log(`${good ? "ok  " : "FAIL"} ${name}${good ? "" : `: both ${JSON.stringify(x)}`}`);
  };
  await place(null);
  await a.call("DELETE", "/api/sports/shown", { league: g.league, event: g.event });
  await a.call("POST", "/api/sports/recordings", { game: g.event, league: g.league, on: false });
  const live = await reads();
  console.log("live", JSON.stringify(live));
  if (!live.tab || !live.row) throw new Error("the season isn't in its reads: nothing to check");
  for (const [name, f] of [["a quarter in", 0.25], ["the half", 0.5], ["three quarters in", 0.75]]) {
    // Running: the clock moves on between the write and the read, so it's asked where it has got to.
    const at = plays[Math.floor(plays.length * f)];
    await behind(at, Date.now(), false);
    const got = await reads();
    const want = await watch(Math.floor(at / 10_000) * 10_000);
    console.log(`${name}: ${JSON.stringify(want)}`);
    same(`${name}: the Games tab says the watch along's week`, got.tab, want);
    same(`${name}: the game's page too`, got.page, want);
    differ(`${name}: never the live one`, got.tab, live.tab);
    differ(`${name}: Home's row neither`, got.row.match, live.row.match);
  }
  await behind(plays[Math.floor(plays.length / 2)], Date.now() - 60 * 60_000, false);
  const left = await reads();
  differ("paused an hour ago: its own game is still held", left.tab, live.tab);
  await a.call("POST", "/api/sports/shown", { league: g.league, event: g.event });
  same("shown: everything as it stands", (await reads()).tab, live.tab);
  await a.call("DELETE", "/api/sports/shown", { league: g.league, event: g.event });
  await place(null);
  await ok(a.call("POST", "/api/sports/recordings", { game: g.event, league: g.league, on: true }));
  const taped = await reads();
  console.log("as if live", JSON.stringify(taped));
  differ("as if live, not begun: nothing of it", taped.tab, live.tab);
  await ok(a.call("POST", "/api/sports/recordings", { game: g.event, league: g.league, on: false }));
  same("live again", await reads(), live);
  console.log(bad ? `${bad} FAILED` : "PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
