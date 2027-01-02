/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// Home below its first screen (src/lib/hub/below.ts; the rules: docs/design-round/home-below.md): the week a day at a time, the day's whole list, a
// league in one line, a night planned on its own row, what each of us is on, and nothing of somebody who keeps it to themselves; asking what
// they watch, once ever (src/lib/server/watch-ask.ts); and what was talked about last night, by the show and the count alone (tv-listings.ts
// talkOf, asked of the stand-in Reddit). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { hubOf } = jiti("../src/lib/hub/channels.ts");
const { matchOf } = jiti("../src/lib/hub/sports.ts");
const { weekOn, peopleOn, hasNew, saysOf, farOf, isLeague, toAdd } = jiti("../src/lib/hub/below.ts");
const { talkOf } = jiti("../src/lib/game/tv-listings.ts");

const NOW = new Date(2026, 10, 10, 19, 30).getTime(); // a Tuesday evening, on this machine's clock
const at = (days, hour = 20, min = 0) => new Date(2026, 10, 10 + days, hour, min).toISOString();
const show = (id, o = {}) => ({
  seasonId: id, seasonNumber: 1, status: "airing", episodeCount: 13, premiereDate: "2026-09-20", following: true, seenThrough: 7, latestAired: 7, latestAt: at(-6), startedAt: at(-40), movedAt: at(-6), results: {}, games: [], progress: [], week: [],
  upNext: { number: 8, airAt: at(5), runtimeMin: 60, live: false },
  ...o,
  show: { id: `s-${id}`, name: id, kind: "competition", artUrl: null, terms: {}, ...o.show },
});
const over = { status: "completed", upNext: null, latestAired: 13, seenThrough: 13, latestAt: at(-20) };
const on = (n, when, runtimeMin = 60) => [{ number: n, airAt: when, runtimeMin }];
const member = (id, marks = {}, o = {}) => ({ userId: id, name: id[0].toUpperCase() + id.slice(1), watching: Object.keys(marks), at: marks, moved: {}, ...o });
const listing = (name, when, o = {}) => ({ tvmazeId: name.length * 100 + name.charCodeAt(0), name, network: "Bravo", country: "US", type: "Reality", art: null, weight: 90, airAt: when, runtimeMin: 60, season: 3, numbers: [4], binge: false, competition: false, pick: { kind: "reality", rank: 1 }, ...o });
const trend = (name, o = {}) => ({ tvmazeId: 9000 + name.length, name, type: "Scripted", network: "Hulu", country: "US", art: null, weight: 99, competition: false, streaming: true, ...o });
const world = ({ shows = [], couchShows = [], people = [], plans = [], sports = null, listings = [], trending = [], teams, now = NOW, home: more = {} }) => {
  const couch = { id: "c", name: "Couch", members: [member("alex", Object.fromEntries(shows.map((s) => [s.seasonId, s.seenThrough]))), ...people], games: [], seasons: [] };
  const home = { user: { id: "alex", name: "Alex" }, couches: [couch], shows, couchShows, moves: [], plans, guideHidden: [], ...more };
  const h = hubOf(home, couch, undefined, now, sports);
  return { h, home, couch, week: weekOn(h, home, couch, listings, teams, trending), people: peopleOn(h, couch) };
};
const names = (xs) => xs.map((x) => (isLeague(x) ? x.league : x.name));

test("a day's row: mine, then ours, then what's worth it of TV's own; the day's list is those by the hour, and everything else is under it", () => {
  const { week } = world({
    shows: [show("Mine", { week: on(8, at(1, 21)) })],
    couchShows: [show("Theirs", { week: on(3, at(1, 20)), following: undefined })],
    people: [member("riley", { Theirs: 2 })],
    listings: [
      ...["A", "B", "C", "D", "E", "F", "G"].map((x, i) => listing(`Show ${x}`, at(1, 20), { tvmazeId: i + 1, pick: { kind: "reality", rank: i } })),
      listing("A drop", at(1, 12), { tvmazeId: 50, binge: true, network: "Hulu", numbers: [1, 2, 3], pick: { kind: "competition", rank: 1 } }),
      listing("Late talk", at(1, 23), { tvmazeId: 51, type: "Talk Show", weight: 100, pick: null }),
      listing("Film night", at(1, 22), { tvmazeId: 54, pick: null }),
      listing("The news", at(1, 18), { tvmazeId: 52, type: "News", weight: 100, pick: null }),
      listing("A bowl game", at(1, 19), { tvmazeId: 53, type: "Sports", weight: 100, pick: null }),
    ],
    trending: [trend("Everybody's")],
  });
  assert.deepEqual(week.map((d) => [d.title, d.offset, d.short]), [["Tonight", 0, "Tue"], ["Tomorrow", 1, "Wed"]]);
  const d = week[1];
  assert.deepEqual(names(d.cards), ["Mine", "Theirs", "A drop", "Show G", "Show F", "Show E", "Show D", "Show C"], "six of TV's own, a competition first");
  assert.equal(d.list.length, 8);
  assert.equal(names(d.list).at(-1), "A drop", "what has no hour last");
  assert.deepEqual(names(d.more), ["Show A", "Show B", "Film night", "Late talk"], "nothing's lost but the news and a sport's broadcast, which never are here");
  const c = Object.fromEntries(d.cards.map((x) => [x.name, x]));
  assert.deepEqual([c.Mine.line, c.Mine.short, c.Mine.yours], ["9 PM, Episode 8", "Episode 8", true]);
  assert.deepEqual([c.Theirs.yours, c.Theirs.who.map((p) => p.name)], [false, ["Riley"]]);
  assert.deepEqual([c["A drop"].line, c["A drop"].short, c["A drop"].starts], ["Any time on Hulu", "Hulu", true]);
  assert.equal(c["Show G"].line, "8 PM on Bravo");
});

test("tonight has the two everybody's in the middle of as well, never one of ours, one it has already, one that's on tomorrow, or one I hid; no other day does", () => {
  const { week } = world({
    shows: [show("Mine", { week: on(8, at(1, 21)), show: { tvmazeId: 9001 } })],
    listings: [listing("On tonight", at(0, 21), { tvmazeId: 9002 }), listing("Junk", at(0, 22), { tvmazeId: 3, pick: null }), listing("Tomorrow's", at(1, 21), { tvmazeId: 4 })],
    trending: [trend("Tomorrow's", { tvmazeId: 4 }), trend("Mine", { tvmazeId: 9001 }), trend("On tonight", { tvmazeId: 9002 }), trend("Hidden", { tvmazeId: 9003 }), ...["A", "B", "C", "D", "E", "F"].map((x, i) => trend(`Big ${x}`, { tvmazeId: 9010 + i, network: i ? "Apple TV" : null }))],
    home: { guideHidden: [{ showId: null, tvmazeId: 9003, name: "Hidden" }] },
  });
  assert.deepEqual(names(week[0].cards), ["On tonight", "Big A", "Big B"], "two, and not a row of them to fill it");
  const [a, b] = week[0].cards.slice(1);
  assert.deepEqual([a.line, b.line, b.short, b.any, b.live, b.starts], ["Trending", "Trending on Apple\u00a0TV", "Trending on Apple TV", true, false, false]);
  assert.equal(b.listing.tvmazeId, 9011, "what Add goes by");
  assert.deepEqual([names(week[0].more), names(week[1].cards)], [["Junk"], ["Mine", "Tomorrow's"]]);
});

test("a night that comes once a year starts nothing, though its listing calls it Episode 1", () => {
  const { week } = world({ listings: [listing("The Awards", at(1, 20), { numbers: [1], pick: { kind: "award", rank: 1 } }), listing("New season", at(1, 21), { numbers: [1] })] });
  assert.deepEqual(week[0].cards.map((c) => [c.name, c.starts]), [["New season", true], ["The Awards", false]]);
});

test("a day with nothing on isn't there; one with nothing worth it is, for what's behind its foot", () => {
  const { week } = world({ listings: [listing("Junk", at(2, 21), { pick: null })] });
  assert.deepEqual(week.map((d) => [d.offset, d.cards.length, d.list.length, names(d.more)]), [[2, 0, 0, ["Junk"]]]);
});

test("tonight leaves out what's over, keeps what's on, and a show on my list is never the rest of TV's too", () => {
  const { week } = world({
    shows: [show("On it", { latestAired: 8, week: on(8, at(0, 19)), upNext: { number: 8, airAt: at(0, 19), runtimeMin: 60, live: true }, show: { tvmazeId: 9 } }), show("Been", { week: on(7, at(0, 17)) })],
    listings: [listing("On it", at(0, 19), { tvmazeId: 9 }), listing("Over", at(0, 18), { tvmazeId: 10 }), listing("Next", at(0, 22), { tvmazeId: 11 })],
  });
  assert.deepEqual(names(week[0].list), ["On it", "Next"]);
  assert.deepEqual([week[0].title, week[0].cards[0].live], ["Tonight", true]);
});

test("what I hid from the guide stays out, a show of ours by its season and one of TV's by its listing", () => {
  const hidden = [{ showId: "s-Theirs", tvmazeId: null, name: "Theirs" }, { showId: null, tvmazeId: 7, name: "Gone" }];
  const { week } = world({ couchShows: [show("Theirs", { week: on(3, at(1)) })], people: [member("riley", { Theirs: 2 })], listings: [listing("Gone", at(1), { tvmazeId: 7 }), listing("Here", at(1), { tvmazeId: 8 })], home: { guideHidden: hidden } });
  assert.deepEqual(names(week[0].list), ["Here"]);
});

test("a planned night is on its own show's row, with who's going; one at another time is a row of its own", () => {
  const plan = (id, when, you) => ({ id, couchId: "c", seasonId: "Mine", showId: "s-Mine", name: "Mine", seasonNumber: 1, artUrl: null, episode: 8, how: "live", startsAt: when, endsAt: new Date(Date.parse(when) + 3_600_000).toISOString(), you, people: [{ userId: "riley", name: "Riley", answer: "in" }, { userId: "alex", name: "Alex", answer: you ? "in" : null }] });
  const shows = [show("Mine", { week: on(8, at(1, 21)) })];
  const one = world({ shows, plans: [plan("p", at(1, 21), "in")] }).week[0].list;
  assert.deepEqual([one.length, one[0].plan.going.length, one[0].plan.mine, one[0].n], [1, 2, true, 8]);
  const two = world({ shows, plans: [plan("p", at(1, 19), null)] }).week[0].list;
  assert.deepEqual(two.map((x) => [x.name, x.line, !!x.plan]), [["Mine", "7 PM, Episode 8", true], ["Mine", "9 PM, Episode 8", false]]);
});

test("a night my couch has planned on a show I don't watch is the night, with who's going, not a show to add", () => {
  const night = { id: "p", couchId: "c", seasonId: "Theirs", showId: "s-Theirs", name: "Theirs", seasonNumber: 1, artUrl: null, episode: 3, how: "live", startsAt: at(1, 21), endsAt: at(1, 22), you: null, people: [{ userId: "riley", name: "riley", answer: "in" }] };
  const all = (plans) => world({ couchShows: [show("Theirs", { week: on(3, at(1, 21)) })], people: [member("riley", { Theirs: 2 })], plans }).week[0].list;
  const [without, withIt] = [all([])[0], all([night])[0]];
  assert.deepEqual([without.yours, toAdd(without)], [false, true]);
  assert.deepEqual([withIt.yours, withIt.plan.going.map((p) => p.id), toAdd(withIt)], [false, ["riley"], false]);
  assert.equal(toAdd({ yours: true, plan: null }), false, "one of mine is never to add");
});

// ---- a sport

const NFL = "football/nfl";
const T = { NE: ["17", "Patriots"], NYJ: ["20", "Jets"], DET: ["8", "Lions"], KC: ["12", "Chiefs"], CHI: ["3", "Bears"], BUF: ["2", "Bills"] };
const game = (id, away, home, when, o = {}, told = {}) =>
  matchOf(
    { id, league: NFL, at: when, state: o.state ?? "pre", final: o.state === "post", called: null, network: "CBS", line: null, clock: null, sides: [away, home].map((k, i) => ({ id: T[k][0], short: T[k][1], abbreviation: k, color: "002244", home: i === 1, score: o.state ? "7" : null, record: null })) },
    { open: true, waiting: false, place: null, now: NOW, key: (l, x) => `team:${l}:${x}`, ...told }
  );
const sportsOf = (matches, post = false) => ({ teams: [], leagues: [{ league: NFL, name: "NFL", follows: true, fans: [], art: null, week: null, weeks: [], on: true, post, back: null }], matches, seen: () => false, plays: new Map() });
const follows = (k, ...who) => ({ league: NFL, id: T[k][0], followers: who.map((id) => ({ id, name: id[0].toUpperCase() + id.slice(1) })) });

test("a Sunday of football is one line, with only the teams somebody follows, however many play", () => {
  const five = [game("1", "NE", "BUF", at(5, 13)), game("2", "DET", "CHI", at(5, 13)), game("3", "KC", "NYJ", at(5, 16, 25))];
  const { week } = world({ sports: sportsOf(five), teams: [follows("NE", "alex", "riley"), follows("KC", "riley")] });
  const lines = week[0].list.filter(isLeague);
  assert.equal(lines.length, 1);
  assert.deepEqual(lines[0].games, ["Patriots at Bills, 1 PM", "Chiefs at Jets, 4:25 PM"], "nobody's Lions, nobody's line");
  assert.deepEqual(lines[0].who.map((p) => p.name).sort(), ["Alex", "Riley"]);
  assert.equal(week[0].cards.length, 0, "and it's no poster: the team has a channel");
  const many = world({ sports: sportsOf([...five, game("4", "NE", "KC", at(5, 20))]), teams: [follows("NE", "alex"), follows("KC", "alex"), follows("DET", "alex")] });
  assert.deepEqual(many.week[0].list[0].games, ["Patriots at Bills, 1 PM", "Lions at Bears, 1 PM", "2 more games"]);
});

test("a league that's mine with no team of mine in it is all of its games that day, anybody's here first", () => {
  const three = [game("1", "DET", "CHI", at(1, 13)), game("2", "BUF", "KC", at(1, 16, 30)), game("3", "NE", "NYJ", at(1, 20, 15))];
  const said = (matches, teams = [], sports = {}) => world({ sports: { ...sportsOf(matches), ...sports }, teams }).week.flatMap((d) => d.list.filter(isLeague).map((x) => [d.title, x.games, x.who.length]));
  assert.deepEqual(said(three), [["Tomorrow", ["Lions at Bears, 1 PM", "Bills at Chiefs, 4:30 PM", "Patriots at Jets, 8:15 PM"], 0]]);
  const sunday = [...three, game("4", "KC", "DET", at(1, 13)), game("5", "NYJ", "BUF", at(1, 13))];
  assert.deepEqual(said(sunday, [follows("NE", "riley")]), [["Tomorrow", ["Lions at Bears, 1 PM", "Patriots at Jets, 8:15 PM", "3 more games"], 0]], "Riley's Patriots are named, and it isn't only theirs");
  const none = { leagues: [{ ...sportsOf([]).leagues[0], follows: false }] };
  assert.deepEqual(said(sunday, [], none), [], "a league I neither follow nor play in: a whole Sunday of it isn't mine");
  assert.equal(said(sunday, [], { ...none, plays: new Map([["g", { league: NFL, events: [] }]]) }).length, 1, "and one I've a game in is");
});

test("a day with a few on and none of our teams' is still what's on: a Thursday night, Christmas", () => {
  const list = (matches) => world({ sports: sportsOf(matches), teams: [follows("NE", "alex")] }).week[0]?.list.filter(isLeague).map((x) => x.games) ?? [];
  assert.deepEqual(list([game("1", "DET", "CHI", at(0, 20, 15))]), [["Lions at Bears"]]);
  assert.deepEqual(list([game("1", "DET", "CHI", at(0, 13)), game("2", "BUF", "KC", at(0, 13)), game("3", "DET", "KC", at(0, 16)), game("4", "CHI", "BUF", at(0, 16))]), [], "four of them and none of mine: a day of other people's");
});

test("in the playoffs, a team's next game isn't said while its last one's score is held", () => {
  const last = (told) => game("1", "NE", "BUF", at(0, 13), { state: "post" }, { open: told });
  const next = game("2", "NE", "KC", at(5, 13));
  const said = (told, post) => world({ sports: sportsOf([last(told), next], post), teams: [follows("NE", "alex")] }).week.some((d) => d.offset === 5);
  assert.deepEqual([said(false, true), said(true, true), said(false, false)], [false, true, true]);
});

// ---- each of us

test("each of us by what's most worth knowing: a show I haven't got before one I have, the freshest first", () => {
  const { people, h } = world({
    shows: [show("Mine")],
    couchShows: [show("New", { latestAired: 9 }), show("Old", over)],
    people: [
      member("casey", { Mine: 7 }, { moved: { Mine: at(0, 18) } }),
      member("riley", { Mine: 7, New: 2 }, { moved: { Mine: at(0, 19), New: at(-1, 21) }, began: { New: at(-1, 20) } }),
      member("sam", { Old: 13 }, { moved: { Old: at(-2, 21) } }),
    ],
  });
  assert.deepEqual(people.map((x) => [x.p.name, x.lately.w.id, x.lately.what]), [["Riley", "New", "started"], ["Sam", "Old", "finished"], ["Casey", "Mine", "watched"]]);
  assert.deepEqual(saysOf(people[0].lately, h.now), { does: "started New", under: "Last night, Episode 2" });
  assert.deepEqual(saysOf(people[1].lately, h.now), { does: "finished Old", under: "Sunday" });
  assert.deepEqual([farOf(people[0].lately), farOf(people[1].lately), people[0].all.length], ["Episode 2 of 13", "Finished", 2]);
  assert.equal(hasNew(people), true);
  assert.deepEqual(saysOf(people[2].lately, h.now), { does: "watched Mine", under: "An hour ago, Episode 7" });
});

test("a show that's one night, said of each of us: seen it or not, never an episode of one", () => {
  const night = { latestAired: 1, episodeCount: 1, upNext: null, show: { kind: "awards", terms: { episode: "Show" } } };
  const of = (n, moved, o = {}) => { const { people, h } = world({ couchShows: [show("Night", { ...night, ...o })], people: [member("riley", { Night: n }, { moved: { Night: moved } })] }); return people.length ? [farOf(people[0].lately), saysOf(people[0].lately, h.now).under, saysOf(people[0].lately, h.now).does] : null; };
  for (const [n, far] of [[1, "Seen it"], [0, "Hasn\u2019t seen it"]]) {
    const said = of(n, at(0, 19));
    assert.equal(said?.[0], far);
    assert.ok(!/Episode|\b1\b|Not started/.test(said.join(" ")), said.join(" | "));
  }
});

test("somebody watching a show that's one night is that, whatever it says they've seen", () => {
  const w = { id: "n", name: "Night", word: "Show", ep: "Show", out: 1, total: 1, over: false, next: null };
  assert.deepEqual([farOf({ w, n: 0, what: "on", at: null, now: true }), saysOf({ w, n: 0, what: "on", at: null, now: true }, 0)], ["Watching now", { does: "is watching Night", under: "Right now" }]);
  assert.equal(saysOf({ w: { ...w, next: { n: 1, live: true } }, n: 0, what: "on", at: null }, 0).under, "It\u2019s on now");
});

test("what the first screen has just said of somebody isn't said again, where they have another thing as good", () => {
  const riley = (marks, moved) => world({ shows: [show("Mine")], couchShows: [show("New"), show("Newer")], people: [member("riley", marks, { moved })] }).people[0].lately.w.id;
  assert.equal(riley({ New: 7, Newer: 7 }, { New: at(-1, 21), Newer: at(0, 18) }), "New");
  assert.equal(riley({ Mine: 7, Newer: 7 }, { Newer: at(0, 18), Mine: at(-1, 21) }), "Newer", "the one new thing of theirs stays, to add");
});

test("somebody who shares nothing isn't there, and nothing says there's anybody missing", () => {
  const { people } = world({ shows: [show("Mine")], people: [member("casey", { Mine: 7 }), member("quinn", {})] });
  assert.deepEqual(people.map((x) => x.p.name), ["Casey"]);
  assert.equal(hasNew(people), false);
  assert.ok(!JSON.stringify(people).includes("uinn"));
});

test("a show put on their list already seen isn't one they've just started", () => {
  const { people } = world({ couchShows: [show("New", { latestAired: 9 })], people: [member("riley", { New: 9 }, { began: { New: at(-1, 20) } })] });
  assert.equal(people[0].lately.what, "on");
});

// ---- last night's talk

test("what was talked about is each show's by its name whole, or its subreddit's; one common word in a title is nobody's", () => {
  const shows = [{ tvmazeId: 1, name: "Below Deck" }, { tvmazeId: 2, name: "Below Deck Down Under" }, { tvmazeId: 3, name: "Stick" }, { tvmazeId: 4, name: "The Real Housewives of Salt Lake City" }, { tvmazeId: 5, name: "Quiet One" }];
  const t = (sub, title, comments) => ({ sub, title, comments });
  assert.deepEqual(
    talkOf([t("belowdeck", "Below Deck Down Under S4E3 Episode Discussion", 300), t("belowdeck", "Episode Discussion", 900), t("anime", "Stick to the plan, Episode Discussion", 5000), t("rhoslc", "The Real Housewives of Salt Lake City | Episode Discussion", 1200), t("rhoslc", "The Real Housewives of Salt Lake City live Episode Discussion", 400), t("quietone", "Quiet One Episode Discussion", 12)], shows),
    [{ tvmazeId: 4, comments: 1600 }, { tvmazeId: 1, comments: 900 }, { tvmazeId: 2, comments: 300 }]
  );
});

test("last night's talk is asked for once, and only the show and the count are kept: no title, no words", async () => {
  const reddit = await require("../scripts/dev-test/fake-reddit").start({ threads: [{ sub: "belowdeck", id: "zt1", title: "Below Deck S13E12 Episode Discussion: Captain fires the chef", created: Date.now() - 3_600_000, comments: 4210 }] });
  const { pool } = jiti("../src/lib/server/pool.ts");
  const { lastNightsTalk } = jiti("../src/lib/server/tv-listings.ts");
  const was = pool.query;
  const kept = [];
  pool.query = async (sql, params) => (/FROM tv_listings/.test(sql) ? { rows: [{ tvmazeId: 7, name: "Below Deck" }] } : (kept.push(params), { rows: [] }));
  try {
    await lastNightsTalk(new Date("2026-12-24T09:00:00Z"), "http://stand-in", reddit.url);
    assert.deepEqual(reddit.asked.filter((p) => p !== "/api/v1/access_token"), ["/search"]);
    assert.deepEqual(kept, [["tv_talk", JSON.stringify({ night: "2026-12-23", rows: [{ tvmazeId: 7, comments: 4210 }] })]]);
    await lastNightsTalk(new Date("2026-12-24T09:00:00Z"), "http://stand-in");
    assert.equal(kept.length, 1, "a run on stand-in listings never asks the real one");
  } finally {
    pool.query = was;
    await reddit.close();
  }
});
