// A game's live thread by its title (src/lib/sports/game-threads.ts), over what 124 teams' subreddits really title theirs: tests/fixtures/
// reddit-game-threads.json, each team's last game before 2026-12-22 and every one where two threads fit or none did, the titles near
// it (hours before the start, comments, title; no usernames) and which is the game's (`take`), read by hand. scripts/dev-test/
// reddit-titles.js reads them again. And a comment's id as its moment (src/lib/server/reddit-ids.ts), which the reader goes by.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { datesIn, pregameThread, gameThread, isLiveThread, liveThreads, teamsIn, threadFit, threadQueries } = jiti("../src/lib/sports/game-threads.ts");
const { byId, idAt, idTime, runOf } = jiti("../src/lib/server/reddit-ids.ts");
const { subredditOf } = jiti("../src/lib/sports/subreddits.ts");

const H = 3_600_000;
const GAMES = require("./fixtures/reddit-game-threads.json").map((g) => {
  const startsAt = Date.parse(g.start);
  return { ...g, game: { league: g.league, teams: g.teams.split("@"), startsAt }, posts: g.posts.map(([before, comments, title]) => ({ title, comments, at: startsAt - before * H })) };
});

test("every team's own thread is taken, of the real titles near its game", () => {
  assert.equal(new Set(GAMES.map((g) => `${g.league}:${g.sub}`)).size, 124);
  for (const g of GAMES) {
    const got = gameThread(g.posts, g.game);
    assert.equal(got ? got.post.title : null, g.take == null ? null : g.posts[g.take].title, `r/${g.sub} ${g.teams} ${g.start}`);
  }
});

test("with the game's own thread not up yet, none of the others near it is taken: yesterday's, another team's, a pre- or post-game's", () => {
  let again = 0;
  for (const g of GAMES.filter((x) => x.take != null)) {
    const other = gameThread(g.posts.filter((_, i) => i !== g.take), g.game);
    if (!other) continue;
    // The game's other thread, or the day's other game: never one from the day before.
    again++;
    const days = datesIn(other.post.title);
    const day = (tz) => new Date(g.game.startsAt).toLocaleDateString("en-US", { timeZone: tz, month: "numeric", day: "numeric" });
    assert.ok(days.size ? days.has(day("America/New_York")) || days.has(day("America/Los_Angeles")) : other.post.at > g.game.startsAt - 17 * H, `r/${g.sub} ${g.start}: ${other.post.title}`);
  }
  assert.ok(again >= 15 && again <= 30, `${again} games with a second thread of the day`);
});

test("the teams' subreddits are the ones the titles came from", () => {
  for (const g of GAMES) assert.ok(g.teams.split("@").some((t) => subredditOf(g.league, t) === g.sub), `r/${g.sub} for ${g.teams}`);
});

const S = Date.parse("2026-12-24T00:00:00Z"); // 7 PM Eastern on Dec 23
const at = (hours) => S - hours * H;
const nhl = (teams = ["BOS", "NYI"]) => ({ league: "hockey/nhl", teams, startsAt: S });
const fits = (title, before = 1, game = nhl()) => threadFit({ title, at: at(before), comments: 10 }, game);

test("the words a live thread goes by, and the ones that aren't", () => {
  for (const t of ["Game Thread: A at B", "GAMETHREAD WEEK 15", "GDT: A at B", "GDT | A @ B", "Flames vs Stars - GDT", "Gameday Thread 9/27", "Game Day Thread: A at B", "Game-Day Thread: A vs B", "[Game Thread] A @ B", "Game Chat ⚾ 9/25", "Game Day Talk | A v. B", "Live Thread: A at B", "In-Game Thread"])
    assert.ok(isLiveThread(t), t);
  for (const t of ["Post Game Thread: A 4, B 1", "Week 15 Post-Gamethread: A at B", "PGT: A 4, B 1", "[PPGT] Après Ski", "Pre-Game Thread: A at B", "PREGAME THREAD", "[Next Day/Game Thread] A fall to B", "Next day game thread. A vs B", "[Week 15] Game Thread: Other Teams", "IT'S GAME DAY!!! A at B", "Daily Discussion | Game Day vs B, 7:00 PM", "AHL Game Thread: CHI @ TEX", "Morning After Thread"])
    assert.ok(!isLiveThread(t), t);
});

test("the teams a title names: by nickname, by fans' names, or both by code", () => {
  assert.deepEqual([...teamsIn("Game Thread: Jets (18-15-5) at Preds (19-10-7)", "hockey/nhl")].sort(), ["NSH", "WPG"]);
  assert.deepEqual([...teamsIn("GDT | SEA @ COL | Dec 20, 2026 - 1800 MT", "hockey/nhl")].sort(), ["COL", "SEA"]);
  assert.deepEqual([...teamsIn("Game Day Thread | UTA @ TBL", "hockey/nhl")].sort(), ["TB", "UTAH"]);
  assert.deepEqual([...teamsIn("A’s (61-89) @ Rays (90-59)", "baseball/mlb")].sort(), ["ATH", "TB"]);
  assert.deepEqual([...teamsIn("Game Thread: Reds @ Red Sox", "baseball/mlb")].sort(), ["BOS", "CIN"]);
  // Another club of the same town, a code that isn't the league's, and a word that only looks like one.
  assert.equal(teamsIn("GAMETHREAD: MLS CUP FINALS | New England Revolution @ Vancouver Whitecaps", "hockey/nhl").size, 0);
  assert.equal(teamsIn("AHL Game Thread: CHI @ TEX", "hockey/nhl").size, 0);
  assert.equal(teamsIn("WAKE UP, NO GAME TONIGHT", "basketball/nba").size, 0);
});

test("whose game it is: ours, not another opponent's nor other teams'", () => {
  assert.equal(fits("GDT: Bruins at Islanders"), 2);
  assert.equal(fits("GDT: Bruins vs Isles"), 2);
  assert.equal(fits("GDT: Bruins"), 2);
  assert.equal(fits("GDT: Bruins vs Flyers"), 0);
  assert.equal(fits("Game Thread: Rangers at Devils"), 0);
  assert.equal(fits("Unofficial game thread"), 0);
  // ESPN's schedule calls Utah UTA, its team list UTAH.
  for (const code of ["UTA", "UTAH"]) assert.equal(fits("Game-Day Thread: Mammoth (20-13-5) vs Canucks (7-29-2) - 23 Dec 2026", 6, nhl([code, "VAN"])), 2);
  assert.equal(subredditOf("hockey/nhl", "UTA"), subredditOf("hockey/nhl", "UTAH"));
});

test("when it went up: with the game's day in its title up to three days before, without one never as far as yesterday's", () => {
  for (const d of ["12/23/2026", "12/23", "12/23/26", "Dec 23 2026", "Dec 23, 2026", "December 23rd", "23 Dec 2026", "Wed, Dec 23", "2026-12-23"]) assert.equal(fits(`Game Thread: Bruins at Islanders - ${d}`, 13), 2, d);
  for (const d of ["12/22/2026", "12/22", "Dec 22 2026", "22 Dec 2026", "Dec 24, 2026"]) assert.equal(fits(`Game Thread: Bruins at Islanders - ${d}`, 13), 0, d);
  assert.equal(fits("Game Thread: Bruins at Islanders - Dec 23, 2026", 24), 2); // r/NOLAPelicans, a day before
  assert.equal(fits("Game Thread: Bruins at Islanders", 14), 2);
  assert.equal(fits("Game Thread: Bruins at Islanders", 19), 0);
  assert.equal(fits("Game Thread: Bruins at Islanders", -1.5), 2);
  assert.equal(fits("Game Thread: Bruins at Islanders", -2.5), 0);
  // A date typed wrong, up just before the start: only when nothing else could be it.
  assert.equal(fits("Game Thread: Bruins at Islanders - 12/21", 3), 1);
  // Football, a week between games: r/CHIBears' was up 35 hours before.
  assert.equal(threadFit({ title: "Week 15 Gamethread: Chicago Bears (11-2) at Buffalo Bills (11-2)", at: at(35), comments: 1 }, { league: "football/nfl", teams: ["CHI", "BUF"], startsAt: S }), 2);
  // A late game on the west coast is the next day in the east.
  assert.equal(threadFit({ title: "GDT: Kings at Sharks 12/23", at: S + 4 * H, comments: 1 }, { league: "hockey/nhl", teams: ["LA", "SJ"], startsAt: S + 5.5 * H }), 2);
});

test("a day's two games, and two threads for one", () => {
  const p = (title, before, comments = 100) => ({ title, at: at(before), comments });
  const mlb = (startsAt) => ({ league: "baseball/mlb", teams: ["BAL", "NYY"], startsAt });
  const g1 = p("Game Thread: Orioles at Yankees - 23 Dec 2026 - 4:05PM EST", 5);
  const g2 = p("Game Thread: Orioles at Yankees (Game 2) - 23 Dec 2026 - 4:10PM EST", 5, 90);
  assert.equal(gameThread([g1, g2], mlb(S - 175 * 60_000)).post, g1);
  assert.equal(gameThread([g1, g2], mlb(S + 0.5 * H)).post, g2);
  // Posted together, the one people are in; hours apart, the game's own.
  const [mods, fan] = [p("Game Thread: Bruins at Islanders", 1, 900), p("Game Thread: Bruins @ Islanders (Official?)", 0.5, 200)];
  assert.equal(gameThread([fan, mods], nhl()).post, mods);
  assert.equal(gameThread([p("GDT: Bruins at Islanders", 12, 800), mods], nhl()).post, mods);
  assert.equal(gameThread([mods], nhl()).sure, true);
  assert.equal(gameThread([mods, fan], nhl()).sure, false);
});

test("what Reddit's search is asked, and a list to choose from by hand", () => {
  const [words, both] = threadQueries({ league: "baseball/mlb", teams: ["STL", "MIL"], startsAt: S });
  assert.match(words, /gdt/);
  assert.equal(both, 'title:"Cardinals" AND title:"Brewers"');
  const posts = [
    { title: "GDT: Bruins at Islanders", at: at(12), comments: 40 },
    { title: "Game Thread: Boston at New York", at: at(1), comments: 400 },
    { title: "Pre-Game Thread: Bruins at Islanders", at: at(8), comments: 900 },
    { title: "Game Thread: Bruins vs Flyers - 12/21", at: at(30), comments: 900 },
    { title: "E12 Discussion", at: at(1), comments: 50 },
  ];
  assert.deepEqual(liveThreads(posts, S).map((p) => p.comments), [400, 40]);
  assert.deepEqual(liveThreads(posts, S, (t) => /discussion/i.test(t)).map((p) => p.comments), [400, 50, 40]);
});

test("a comment's id is its moment", () => {
  // Two of Reddit's own AutoModerator's, 2026-12-21 and 22; Reddit says a comment's time in whole seconds.
  for (const [id, seconds] of [["19uj1txnxu2qp", 1797981262], ["19uh901slqrxf", 1797894052]]) assert.equal(Math.floor(idTime(id) / 1000), seconds);
  const ms = Date.parse("2026-12-25T01:15:00.123Z");
  assert.equal(idTime(idAt(ms)), ms);
  assert.ok(byId(idAt(ms), idAt(ms + 1)) < 0);
  // The counter ids were until this autumn sort the same way, and say no time.
  assert.equal(idTime("p1abc00"), null);
  assert.deepEqual(["10", "z", "p1abc01", "p1abc00", idAt(ms)].sort(byId), ["z", "10", "p1abc00", "p1abc01", idAt(ms)]);
});

test("which unread comments are asked for: theirs and the next few minutes, their moment's first, no more than a request's", () => {
  const T = Date.parse("2026-12-25T02:00:00Z");
  const M = 60_000;
  const ids = Array.from({ length: 3000 }, (_, i) => idAt(T + i * 2000)); // 30 a minute, 100 minutes
  const run = (m, most = 300) => runOf(ids, idAt(T + (m - 5) * M), idAt(T + (m + 1) * M), idAt(T + (m + 6) * M), most);
  // 180 up to a minute past them and 150 more ahead: more than a request's, so on from five minutes back.
  assert.deepEqual([run(50)[0], run(50).length], [ids[45 * 30], 300]);
  // Twice as many as a request's before their moment: the last of them, up to it.
  const busy = runOf(ids, idAt(T), idAt(T + 60 * M), idAt(T + 65 * M), 300);
  assert.deepEqual([busy[0], busy.at(-1)], [ids[1500], ids[1799]]);
  // A piece is filled with what comes next; nothing wanted, nothing asked.
  assert.equal(runOf(ids, idAt(T), idAt(T + M), idAt(T + M), 300).length, 100);
  assert.equal(runOf(ids, idAt(T - 20 * M), idAt(T - 10 * M), idAt(T - 5 * M), 300).length, 0);
  assert.equal(run(99).length, 180);
});

// ---- what people said before it (1200) ----

test("the thread for the hours before a game is its own, never another's, and never the live one", () => {
  const T = Date.parse("2026-12-28T01:15:00Z");
  const game = { league: "football/nfl", teams: ["SF", "ARI"], startsAt: T };
  const H = 3_600_000;
  const post = (title, before = 4, comments = 50) => ({ title, at: T - before * H, comments });
  const pre = post("Pregame Thread: Arizona Cardinals at San Francisco 49ers", 5, 9000);
  const live = post("Game Thread: Arizona Cardinals at San Francisco 49ers", 0.5);
  assert.equal(pregameThread([live, pre], game), pre);
  assert.equal(gameThread([live, pre], game).post, live, "however many are in the one before it");
  assert.equal(pregameThread([live], game), null);
  assert.ok(pregameThread([post("Pre-Game Discussion: Cardinals @ 49ers")], game));
  for (const no of ["Pre-Game Thread: Seahawks at Rams", "Pregame betting thread: Cardinals at 49ers", "Pregame Predictions Thread: Cardinals at 49ers", "Pregame Thread: Cardinals at 49ers (injury leaks)", "Postgame Thread: Cardinals at 49ers", "Pregame poll discussion: Cardinals at 49ers"]) assert.equal(pregameThread([post(no)], game), null, no);
  assert.equal(pregameThread([post("Pregame Thread: Cardinals at 49ers", -1)], game), null, "put up once it was on");
});

test("an episode's pre-episode thread is never taken for its live one, and one of leaks or guesses for neither", () => {
  const { episodeFit, beforeFit } = jiti("../src/lib/server/reddit.ts");
  const ask = { n: 9, airAt: Date.parse("2026-11-26T01:00:00Z"), season: 51, show: "The Island" };
  const fits = (t) => [episodeFit(t, ask) > 0, beforeFit(t, ask) > 0];
  assert.deepEqual(fits("The Island 51 | E9 | Episode Discussion"), [true, false]);
  assert.deepEqual(fits("The Island 51 | E9 | Pre-Episode Discussion"), [false, true]);
  assert.deepEqual(fits("The Island 51 Episode 9 Pre-Show Thread (no spoilers)"), [false, true]);
  for (const no of ["The Island 51 | E8 | Pre-Episode Discussion", "The Island 50 | E9 | Pre-Episode Discussion", "The Island 51 | E9 | Pre-Episode Discussion (SPOILERS)", "The Island 51 | E9 | Pre-Episode Predictions Thread", "The Island 51 | E9 | Pre-Episode Discussion: leaked boot list"]) assert.deepEqual(fits(no), [false, false], no);
});
