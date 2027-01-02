// Who's seen what (src/new/couch/where.ts; the user's picks F, C and B of the 2026-11-01 mocks): how far someone is in words
// ("Up to Episode 5 of 7", never "On Episode 5"), what one person on the couch watches as the hub's person sheet lists it,
// who's up to which episode on a show's Episodes tab, and the header line's faces, groups and words. Made-up home and space
// reads, no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { personShows, personSheet, foldSports, leagueOf, playedRows, followedHere, couchLine, countWords, episodeMarks, marksLine, namesLine, seasonLabel, marksOf, whereGroups, caughtUpLine, knownMark } = jiti("../src/new/couch/where.ts");
const { theLeague } = jiti("../src/lib/sports/matchup.ts");
const { whereWords } = jiti("../src/lib/sharing.ts");
const whereLong = (seen, o) => whereWords(seen, o, "full");

const show = (id, name, over = {}) => ({
  seasonId: id,
  seasonNumber: 51,
  seasonName: null,
  status: "airing",
  episodeCount: 13,
  premiereDate: "2026-09-16",
  release: "weekly",
  show: { id: `show-${id}`, slug: id, name, kind: "competition", artUrl: null, terms: { castaway: null, tribe: null } },
  latestAired: 7,
  ...over,
});
const mine = (id, name, over = {}) => ({ ...show(id, name, over), following: true, private: false, seenThrough: 7, games: [], keepUp: "off", ...over });

test("how far someone is, in full and as a chip", () => {
  const weekly = { aired: 7, total: 13, ownPace: false };
  assert.equal(whereLong(7, weekly), "Caught up · Episode 7");
  assert.equal(whereLong(5, weekly), "Up to Episode 5 of 7");
  assert.equal(whereLong(0, weekly), "Not started");
  assert.equal(whereLong(3, { aired: 0, total: 13, ownPace: false }), "Not on yet");
  assert.equal(whereLong(4, { aired: 8, total: 8, ownPace: true }), "Up to Episode 4 of 8");
  assert.equal(whereLong(8, { aired: 8, total: 8, ownPace: true }), "Finished");
  assert.equal(whereLong(2, { ...weekly, word: "Race" }), "Up to Race 2 of 7");
  // The couch's other words say "Up to" too, never "On Episode 5" (it reads as halfway through it): one rule, three styles.
  assert.equal(whereWords(5, weekly), "Up to Episode 5");
  assert.equal(whereWords(5, weekly, true), "Ep 5");
  assert.equal(whereWords(7, weekly), "Caught up");
  assert.equal(whereWords(3, { aired: 0, total: 13, ownPace: false }), null);
  assert.equal(seasonLabel(show("t", "The Traitors (US)", { seasonNumber: 5 })), "The Traitors 5");
});

const home = {
  user: { id: "alex" },
  shows: [mine("surv", "Survivor", { seenThrough: 5 }), mine("trait", "The Traitors", { seasonNumber: 5, latestAired: 3, seenThrough: 3 }), mine("secret", "Love Island", { private: true, seenThrough: 2 })],
  couchShows: [show("race", "The Amazing Race", { seasonNumber: 39, latestAired: 6 })],
};
const couch = {
  games: [],
  members: [
    { userId: "alex", name: "alex", watching: ["surv", "trait"], at: { surv: 5, trait: 3 } },
    { userId: "riley", name: "riley", watching: ["surv", "race", "trait"], at: { surv: 7, race: 6, trait: 2 } },
    { userId: "jamie", name: "jamie", watching: [], at: {} },
  ],
};

test("someone's shows: watching now first, then what you both watch, then the rest, each with how far", () => {
  const list = personShows(home, couch, "riley", [{ userId: "riley", seasonId: "trait", episode: 3 }]);
  assert.deepEqual(
    list.map((p) => [p.label, p.where, p.line, p.yours]),
    [
      ["The Traitors 5", "Up to Episode 2 of 3", "Watching Episode 3 now", true],
      ["Survivor 51", "Caught up · Episode 7", "2 ahead of you", true],
      ["The Amazing Race 39", "Caught up · Episode 6", "You don't watch it", false],
    ]
  );
  assert.ok(list[0].now);
});

test("someone who shares nothing has nothing to list; someone off the couch neither", () => {
  assert.deepEqual(personShows(home, couch, "jamie"), []);
  assert.deepEqual(personShows(home, couch, "nobody"), []);
});

test("your own sheet: what the couch sees of you, then what you watch privately, said as only yours", () => {
  const list = personShows(home, couch, "alex", [{ userId: "alex", seasonId: "surv", episode: 6 }]);
  assert.deepEqual(
    list.map((p) => [p.label, p.where, p.line]),
    [
      ["Survivor 51", "Up to Episode 5 of 7", null],
      ["The Traitors 5", "Caught up · Episode 3", null],
      ["Love Island 51", "Up to Episode 2 of 7", "Watching privately: only you see it"],
    ]
  );
});

test("your own sheet with Where I am off: the couch sees none of it, and each says so", () => {
  const list = personShows(home, couch, "alex", [], false);
  assert.deepEqual(
    list.map((p) => [p.label, p.line, p.private]),
    [
      ["Love Island 51", "Watching privately: only you see it", true],
      ["Survivor 51", "Only you see it: your Where I am is off", true],
      ["The Traitors 5", "Only you see it: your Where I am is off", true],
    ]
  );
});

test("a finished season the couch plays is weekly, as its show says, even when you don't play it", () => {
  const done = show("old", "Survivor", { seasonNumber: 50, status: "completed", latestAired: 13, episodeCount: 13 });
  const h = { ...home, couchShows: [done] };
  const c = { ...couch, members: [...couch.members, { userId: "sam", name: "sam", watching: ["old"], at: { old: 13 } }] };
  // Nobody plays it: watched at your own pace, where the end of it is "Finished".
  assert.equal(personShows(h, c, "sam")[0].where, "Finished");
  // The couch plays it (though you don't): weekly, as its own show space says.
  assert.equal(personShows(h, { ...c, games: [{ seasonId: "old" }] }, "sam")[0].where, "Caught up · Episode 13");
  assert.equal(personShows(h, c, "sam")[0].word, "Episode");
});

// ---- a sport's seasons, one row a league: a game on a matchup plays on its team's season, so a few games are a dozen seasons ----

const NFL = "football/nfl";
const NBA = "basketball/nba";
const sport = (id, name, league = NFL, over = {}) => ({ ...show(id, name, { seasonNumber: null, episodeCount: 14, latestAired: 13, ...over }), show: { id: "sh-" + league, slug: league, name, kind: "sport", artUrl: null, terms: { castaway: "Player", tribe: "Team", episode: "Game" } }, sportsLeague: league });
const CLUBS = ["Bills", "Buccaneers", "Chargers", "Chiefs", "Cowboys", "Eagles", "Giants", "Jets", "Lions", "Packers", "Patriots", "Rams"];
const clubSeasons = CLUBS.map((t) => sport(t, `${t}, 2026 season`));
/** A team as the couch's read has it, followed by these people: [id, their own team there, when]. */
const team = (id, short, league, ...by) => ({ league, id, name: `City ${short}`, short, abbreviation: short.slice(0, 3).toUpperCase(), color: "123456", myTeam: false, you: false, plays: false, followers: by.map(([who, myTeam, since]) => ({ id: who, name: who, myTeam, since })) });
const leagues = (o) => Object.entries(o).map(([league, by]) => ({ league, you: false, followers: by.map((id) => ({ id, name: id })) }));
/** The couch with riley on these seasons too, and riley's sheet: its shows' names, then each league as [name, its teams, its line]. */
const nflHome = { ...home, couchShows: [...home.couchShows, ...clubSeasons, sport("slate", "NFL 2026"), sport("sixers", "76ers, 2026-27 season", NBA)] };
const rileyOn = (ids, at = {}) => ({ ...couch, members: couch.members.map((m) => (m.userId === "riley" ? { ...m, watching: [...m.watching, ...ids], at: { ...m.at, ...at } } : m)) });
const said = ({ shows, leagues: ls }) => [shows.map((p) => p.label), ls.map((l) => [l.name, l.teams.map((t) => t.short), l.line])];
const SHOWS = ["Survivor 51", "The Traitors 5", "The Amazing Race 39"];

test("many team seasons of one league, and the league's own, are one row: the league, never how far in any", () => {
  const all = personShows(nflHome, rileyOn([...CLUBS, "slate"], { Bills: 13, slate: 14 }), "riley");
  assert.equal(all.length, 16, "every season is on their list");
  const sheet = personSheet(all, "riley");
  assert.deepEqual(said(sheet), [SHOWS, [["NFL", [], null]]]);
  assert.equal(countWords(sheet.shows.length, sheet.leagues.map((l) => l.name)), "3 shows and the NFL");
  assert.ok(!JSON.stringify(said(sheet)).includes("Game"));
});

test("the teams they follow there: their own first, then in the order they followed them; somebody else's aren't theirs", () => {
  const follows = {
    // As the read has them: best known to whoever's looking first.
    teams: [team("1", "Jets", NFL, ["alex", true, "2026-09-01"]), team("2", "Bills", NFL, ["alex", false, "2026-09-02"], ["riley", false, "2026-09-03"]), team("3", "Lions", NFL, ["riley", false, "2026-09-01"]), team("4", "Patriots", NFL, ["riley", true, "2026-10-01"])],
    leagues: leagues({ [NFL]: ["alex", "riley"] }),
  };
  const sheet = personSheet(personShows(nflHome, rileyOn(CLUBS), "riley"), "riley", follows);
  assert.deepEqual(said(sheet)[1], [["NFL", ["Patriots", "Lions", "Bills"], null]]);
  assert.equal(namesLine(sheet.leagues[0].teams.map((t) => t.short)), "Patriots, Lions and Bills");
  assert.equal(namesLine([...sheet.leagues[0].teams.map((t) => t.short), "Rams", "Jets"]), "Patriots, Lions and 3 more");
});

test("nobody follows a team: the league by itself; one followed with no season of it is there too", () => {
  const all = personShows(nflHome, rileyOn(["Bills"]), "riley");
  assert.deepEqual(said(personSheet(all, "riley", { teams: [], leagues: [] }))[1], [["NFL", [], null]]);
  assert.deepEqual(said(personSheet(all, "riley", { teams: [], leagues: leagues({ [NBA]: ["riley"], "hockey/nhl": ["alex"] }) }))[1], [["NBA", [], null], ["NFL", [], null]]);
  // Someone who shares no show: what they follow is all there is.
  const jamie = personSheet(personShows(nflHome, couch, "jamie"), "jamie", { teams: [team("4", "Patriots", NFL, ["jamie", true, "2026-10-01"])], leagues: leagues({ [NFL]: ["jamie"] }) });
  assert.deepEqual(said(jamie), [[], [["NFL", ["Patriots"], null]]]);
  assert.equal(countWords(0, jamie.leagues.map((l) => l.name)), "the NFL");
});

test("two leagues, by name, each with its own teams; a sport on its TV listing alone, with no league, is a show", () => {
  const f1 = { ...show("f1", "Formula 1", { seasonNumber: 2026 }), show: { ...show("f1", "Formula 1").show, kind: "sport" } };
  const h = { ...nflHome, couchShows: [...nflHome.couchShows, f1] };
  const follows = { teams: [team("4", "Patriots", NFL, ["riley", true, "2026-10-01"]), team("20", "76ers", NBA, ["riley", true, "2026-10-02"])], leagues: [] };
  const sheet = personSheet(personShows(h, rileyOn(["Bills", "Jets", "sixers", "f1"]), "riley"), "riley", follows);
  assert.deepEqual(said(sheet), [[...SHOWS.slice(0, 2), "Formula 1 2026", SHOWS[2]], [["NBA", ["76ers"], null], ["NFL", ["Patriots"], null]]]);
  assert.equal(countWords(sheet.shows.length, sheet.leagues.map((l) => l.name)), "4 shows and 2 sports");
});

test("watching a game now is said, and puts its league first: a season's watch along, or the game's own live view", () => {
  const follows = { teams: [team("4", "Patriots", NFL, ["riley", true, "2026-10-01"])], leagues: [] };
  const c = rileyOn(["Bills", "sixers"]);
  const along = personSheet(personShows(nflHome, c, "riley", [{ userId: "riley", seasonId: "Bills", episode: 13 }]), "riley", follows);
  assert.deepEqual(along.leagues.map((l) => [l.name, l.line, l.now]), [["NFL", "Watching Game 13 now", true], ["NBA", null, false]]);
  const games = [{ userId: "alex", league: NBA, what: "Celtics at 76ers" }, { userId: "riley", league: NFL, what: "Bills at Patriots" }];
  assert.deepEqual(personSheet(personShows(nflHome, c, "riley"), "riley", follows, games).leagues.map((l) => [l.name, l.teams.length, l.line]), [["NFL", 1, "Watching Bills at Patriots now"], ["NBA", 0, null]]);
});

test("your own sheet: private seasons fold the same way and say so; with Where I am off, every league does", () => {
  const priv = (s) => ({ ...s, following: true, private: true, seenThrough: 13, games: [], keepUp: "off" });
  const h = { ...home, shows: [...home.shows, ...clubSeasons.slice(0, 3).map(priv)] };
  const own = (follows, c = couch, share = true) => personSheet(personShows(h, c, "alex", [], share), "alex", follows, [], !share);
  const alone = own({ teams: [], leagues: [] });
  assert.deepEqual(said(alone), [["Survivor 51", "The Traitors 5", "Love Island 51"], [["NFL", [], "Watching privately: only you see it"]]]);
  assert.equal(alone.leagues[0].private, true);
  const follows = { teams: [team("4", "Patriots", NFL, ["alex", true, "2026-10-01"])], leagues: leagues({ [NFL]: ["alex"] }) };
  assert.deepEqual(own(follows).leagues.map((l) => [l.teams.length, l.line, l.private]), [[1, "Watching privately: only you see it", true]], "hidden, the couch isn't told who you follow there either");
  // One season of it open: the couch sees the league. So it does one you follow and are on no season of.
  const open = { ...couch, members: couch.members.map((m) => (m.userId === "alex" ? { ...m, watching: [...m.watching, "Bills"] } : m)) };
  assert.equal(own({ teams: [], leagues: [] }, open).leagues[0].private, false);
  const nba = { teams: [team("20", "76ers", NBA, ["alex", true, "2026-10-02"])], leagues: leagues({ [NBA]: ["alex"] }) };
  assert.deepEqual(own(nba, open).leagues.map((l) => [l.name, l.line, l.private]), [["NBA", null, false], ["NFL", null, false]]);
  assert.deepEqual(own(nba, open, false).leagues.map((l) => [l.name, l.line, l.private]), [["NBA", "Only you see it: your Where I am is off", true], ["NFL", "Only you see it: your Where I am is off", true]]);
});

test("the count: what a person would count", () => {
  assert.deepEqual([countWords(6, []), countWords(6, ["NFL"]), countWords(6, ["NBA", "NFL"]), countWords(1, ["NFL"]), countWords(0, ["NFL"]), countWords(0, [])], ["6 shows", "6 shows and the NFL", "6 shows and 2 sports", "1 show and the NFL", "the NFL", ""]);
  assert.deepEqual(["NFL", "Premier League", "NCAA Football", "Liga MX", "The Championship"].map(theLeague), ["the NFL", "the Premier League", "NCAA Football", "Liga MX", "The Championship"]);
});

test("the same fold over any list with a season to each: the shows in their order, a league's rows together", () => {
  const xs = [mine("surv", "Survivor"), ...clubSeasons.slice(0, 2), sport("sixers", "76ers, 2026-27 season", NBA), mine("trait", "The Traitors")];
  const f = foldSports(xs, leagueOf);
  assert.deepEqual(f.shows.map((s) => s.seasonId), ["surv", "trait"]);
  assert.deepEqual(f.leagues.map((l) => [l.league, l.name, l.all.map((s) => s.seasonId)]), [[NBA, "NBA", ["sixers"]], [NFL, "NFL", ["Bills", "Buccaneers"]]]);
});

// ---- the couch's own sheet: what it plays, by the same fold and the same rule for whose teams (BACKLOG 822) ----

/** A game on a season, as Home's read has it: a show's by its own name, a sport's by its kind too (`gameName`, server's kindOf). */
const game = (seasonId, name, gameName = name) => ({ leagueId: `${seasonId}-${name}`, seasonId, name, gameName });
/** A couch as Home has it: its seasons newest first, a team's with its league. */
const on = (seasonId, label, status = "airing", league) => ({ seasonId, label, status, ...(league ? { league } : {}) });
const footballCouch = {
  members: couch.members,
  seasons: [on("49ers", "49ers, 2026 season", "completed", NFL), on("surv", "Survivor 51"), ...CLUBS.map((t) => on(t, `${t}, 2026 season`, "airing", NFL)), on("race", "Amazing Race 39", "completed"), on("trait", "Traitors 5", "completed")],
  games: [
    game("surv", "Lineup League", "Weekly Lineup"), game("surv", "Pool Party", "Survival Pool"), game("race", "Outlast"), game("trait", "Outlast"), game("trait", "Betting pool"),
    game("Bills", "Betting pool"), game("Bills", "Call it · Bills at Jets, Week 12", "Call it"), game("Jets", "Call it · Jets at Lions, Week 13", "Call it"), game("Rams", "Call it · Rams at Eagles, Week 14", "Call it"),
    game("49ers", "Pick'em · Week 13", "Pick'em"), game("Lions", "Pick'em · Week 14", "Pick'em"), game("Eagles", "Squares · Rams at Eagles, Week 14", "Squares"),
  ],
};

test("the couch's own sheet: its shows, newest first, then the league once, however many teams' seasons its games are on", () => {
  const rows = playedRows(footballCouch);
  assert.deepEqual(
    rows.map((r) => [r.name, r.line, r.over]),
    [
      ["Survivor 51", "Now · Lineup League, Pool Party", false],
      ["Amazing Race 39", "Finished · Outlast", true],
      ["Traitors 5", "Finished · Outlast, Betting pool", true],
      // Its games by what you do in each, by the app's one name for it ("Who wins"), the most played first; never the match or the week.
      ["NFL", "Now · Who wins, Pick'em and 2 more", false],
    ]
  );
  assert.deepEqual(rows.map((r) => r.league), [null, null, null, NFL]);
  assert.ok(!/season|Week|Bills/.test(JSON.stringify(rows.map((r) => [r.name, r.line]))));
});

test("a league's row: now while any season of it is on, to come when all that's left is, finished when none is; three names in full", () => {
  const row = (...seasons) => playedRows({ seasons, games: [game("a", "Squares · Jets at Lions, Week 1", "Squares"), game("b", "Squares · Jets at Rams, Week 2", "Squares"), game("b", "Prop sheet")] })[0];
  assert.deepEqual([row(on("a", "", "completed", NFL), on("b", "", "airing", NFL)).line, row(on("a", "", "completed", NFL), on("b", "", "upcoming", NFL)).line, row(on("a", "", "completed", NFL)).line], ["Now · Squares, Prop sheet", "Coming up · Squares, Prop sheet", "Finished · Squares"]);
  assert.equal(row(on("a", "", "completed", NFL)).over, true);
  // Two leagues, by name. A show the read says no league of (one kept from before it was sent, or a sport on its TV listing alone) is a row of its own.
  const two = playedRows({ seasons: [on("a", "Bills, 2026 season", "airing", NFL), on("f1", "Formula 1 2026"), on("b", "76ers, 2026-27 season", "airing", NBA)], games: [] });
  assert.deepEqual(two.map((r) => [r.name, r.line]), [["Formula 1 2026", "Now"], ["NBA", "Now"], ["NFL", "Now"]]);
});

test("the teams on it: anybody's on the couch, each once, somebody's own first, then in the order they were followed", () => {
  const follows = {
    teams: [
      team("1", "Jets", NFL, ["alex", false, "2026-09-04"], ["riley", false, "2026-09-02"]), team("2", "Bills", NFL, ["jamie", true, "2026-10-09"]), team("3", "Lions", NFL, ["riley", false, "2026-09-03"]),
      team("4", "Patriots", NFL, ["riley", true, "2026-10-01"], ["alex", false, "2026-09-01"]),
      // One in a game the couch plays that nobody follows isn't said to be followed; another league's is for that league's row.
      team("5", "Rams", NFL), team("20", "76ers", NBA, ["alex", true, "2026-10-02"]),
    ],
    leagues: leagues({ [NFL]: ["alex", "riley", "jamie"], [NBA]: ["alex"] }),
  };
  const here = (h = nflHome, c = couch) => followedHere(h, c, follows).map((t) => t.short);
  assert.deepEqual(here(), ["Patriots", "76ers", "Bills", "Jets", "Lions"]);
  // What only you know you follow isn't on the couch's sheet: with your Where I am off, none of yours; with the NFL hidden, none of that.
  assert.deepEqual(here({ ...nflHome, user: { id: "alex", shareWhere: false } }), ["Patriots", "Bills", "Jets", "Lions"], "the 76ers are alex's alone");
  const hidden = { ...nflHome, shows: [...nflHome.shows, { ...clubSeasons[0], following: true, private: true, seenThrough: 13, games: [], keepUp: "off" }] };
  const only = { ...follows, teams: [...follows.teams, team("6", "Giants", NFL, ["alex", true, "2026-08-01"])] };
  assert.deepEqual(followedHere(hidden, couch, only).map((t) => t.short), ["Patriots", "76ers", "Bills", "Jets", "Lions"], "the Giants are alex's, and the NFL is hidden");
  assert.equal(followedHere(nflHome, couch, only)[0].short, "Giants");
});

test("a couch in the switcher: the first two things it's playing now, a league as one, else the last it played", () => {
  assert.equal(couchLine(footballCouch), "Survivor 51 · NFL · 3 people");
  assert.equal(couchLine({ ...footballCouch, seasons: footballCouch.seasons.filter((s) => s.league) }), "NFL · 3 people");
  assert.equal(couchLine({ ...footballCouch, seasons: footballCouch.seasons.filter((s) => s.status === "completed" && !s.league) }), "Amazing Race 39 · 3 people");
  assert.equal(couchLine({ seasons: [], games: [], members: [couch.members[0]] }), "1 person");
  // A league by the name people know it by, once that's in: nothing's said of it till then.
  const cup = { ...footballCouch, seasons: [on("a", "Arsenal, 2026-27 season", "airing", "soccer/eng.1")] };
  assert.deepEqual([couchLine(cup, { "soccer/eng.1": "Premier League" }), couchLine(cup, { "soccer/eng.1": null })], ["Premier League · 3 people", "3 people"]);
});

test("who's up to which episode: you first, not started apart, a player who doesn't share said so, a quiet follower left out", () => {
  const people = [
    { userId: "riley", name: "riley", role: "member", watching: true, seen: 7, playing: ["g1"] },
    { userId: "casey", name: "casey", role: "member", watching: true, seen: 5, playing: [] },
    { userId: "max", name: "max", role: "member", watching: true, seen: 0, playing: ["g1"] },
    { userId: "jamie", name: "jamie", role: "member", watching: false, seen: null, playing: ["g1"] },
    { userId: "kim", name: "kim", role: "member", watching: false, seen: null, playing: [] },
    { userId: "alex", name: "alex", role: "owner", watching: true, seen: null, playing: ["g1"] },
  ];
  const m = episodeMarks(people, { id: "alex", name: "alex", seen: 5 });
  assert.deepEqual([...m.at.keys()].sort(), [5, 7]);
  assert.deepEqual(m.at.get(5).map((x) => x.name), ["alex", "casey"]);
  assert.equal(m.at.get(5)[0].you, true);
  assert.deepEqual(m.notStarted.map((x) => x.name), ["max"]);
  assert.deepEqual(m.quiet.map((x) => x.name), ["jamie"]);
  assert.equal(marksLine(m.at.get(5)), "You're here · casey");
  assert.equal(marksLine(m.at.get(7)), "riley");
  // You're on it only if it's yours (null: you neither follow nor play it).
  assert.equal(episodeMarks(people, { id: "alex", name: "alex", seen: null }).at.get(5).length, 1);
  assert.deepEqual(episodeMarks(null, null), { at: new Map(), notStarted: [], quiet: [] });
});

test("names: a few, then a count", () => {
  assert.equal(namesLine([]), "");
  assert.equal(namesLine(["riley"]), "riley");
  assert.equal(namesLine(["riley", "casey"]), "riley and casey");
  assert.equal(namesLine(["riley", "casey", "pat"]), "riley, casey and pat");
  assert.equal(namesLine(["riley", "casey", "pat", "lee"]), "riley, casey and 2 more");
  assert.equal(marksLine([{ userId: "a", name: "alex", you: true }]), "You're here");
});

test("the header line (B): you first, then furthest along; groups by episode, furthest first; its words", () => {
  const people = [
    { userId: "sam", name: "sam", role: "member", watching: true, seen: 3, playing: ["g1"] },
    { userId: "riley", name: "riley", role: "member", watching: true, seen: 7, playing: ["g1"] },
    { userId: "max", name: "max", role: "member", watching: true, seen: 0, playing: [] },
    { userId: "jamie", name: "jamie", role: "member", watching: false, seen: null, playing: ["g1"] },
    { userId: "casey", name: "casey", role: "member", watching: true, seen: 7, playing: [] },
  ];
  const { known, quiet } = marksOf(people, { id: "alex", name: "alex", seen: 5 });
  assert.deepEqual(known.map((w) => [w.name, w.seen, w.you]), [["alex", 5, true], ["riley", 7, false], ["casey", 7, false], ["sam", 3, false], ["max", 0, false]]);
  assert.deepEqual(quiet.map((m) => m.name), ["jamie"]);
  const weekly = { aired: 7, total: 13, ownPace: false };
  assert.deepEqual(
    whereGroups(known, weekly).map((g) => [g.title, g.people.map((w) => w.name)]),
    [["Caught up · Episode 7", ["riley", "casey"]], ["Up to Episode 5 of 7", ["alex"]], ["Up to Episode 3 of 7", ["sam"]], ["Not started", ["max"]]]
  );
  assert.equal(whereGroups(known, { ...weekly, word: "Race" })[1].title, "Up to Race 5 of 7");
  assert.deepEqual(caughtUpLine(known, weekly), { top: "2 caught up", under: "3 catching up" });
  assert.deepEqual(caughtUpLine(known.filter((w) => w.seen === 7), weekly), { top: "All 2 caught up", under: null });
  assert.deepEqual(caughtUpLine(known.filter((w) => w.name === "riley"), weekly), { top: "Caught up", under: null }, "one person: never \"All 1\"");
  assert.deepEqual(caughtUpLine(known.filter((w) => w.seen < 7), weekly), { top: "3 catching up", under: null });
  // A mark past what's aired (an early mark) is caught up, in the same group as the rest at the end.
  const early = [{ userId: "a", name: "a", you: false, seen: 8 }, { userId: "b", name: "b", you: false, seen: 7 }];
  assert.deepEqual(whereGroups(early, weekly).map((g) => [g.title, g.people.length]), [["Caught up · Episode 7", 2]]);
  // At your own pace (all 8 out): the end is Finished, the rest "Up to Episode 4 of 8", in its own words.
  const binge = { aired: 8, total: 8, ownPace: true };
  const streamers = [{ userId: "a", name: "a", you: false, seen: 8 }, { userId: "b", name: "b", you: false, seen: 4 }];
  assert.deepEqual(whereGroups(streamers, binge).map((g) => g.title), ["Finished", "Up to Episode 4 of 8"]);
  assert.deepEqual(caughtUpLine(streamers, binge), { top: "1 finished", under: "1 still watching" });
  // Without your mark (results straight away), you're not in it.
  assert.equal(marksOf(people, { id: "alex", name: "alex", seen: null }).known.some((w) => w.you), false);
});

test("your own mark: yours when you follow or play it and it's known", () => {
  assert.equal(knownMark({ following: true, seenThrough: 4 }), 4);
  assert.equal(knownMark({ following: false, plays: true, seenThrough: 4 }), 4);
  assert.equal(knownMark({ following: false, plays: false, seenThrough: 4 }), null);
  assert.equal(knownMark({ following: true, seenThrough: null }), null, "results straight away: not guessed");
  assert.equal(knownMark({ following: true, seenThrough: Infinity }), null);
});

test("somebody watching a show that's one night, on their sheet: that and nothing else", () => {
  const night = { latestAired: 1, episodeCount: 1, show: { ...show("n", "Night").show, kind: "awards", terms: { castaway: null, tribe: null, episode: "Show" } } };
  const home = { shows: [mine("n", "Night", { ...night, seenThrough: 0 })], couchShows: [], user: { id: "alex" } };
  const member = { userId: "riley", name: "Riley", watching: ["n"], at: { n: 0 } };
  const at = (now) => personShows(home, { games: [], members: [member] }, "riley", now).map((x) => [x.where, x.line]);
  assert.deepEqual(at([{ userId: "riley", seasonId: "n", episode: 1 }]), [["", "Watching now"]]);
  assert.deepEqual(at([]), [["Hasn\u2019t seen it", null]]);
});

test("a show that's one night, on somebody's sheet: seen it or not, and never a number", () => {
  const one = { aired: 1, total: 1, ownPace: false, word: "Show" };
  assert.deepEqual([0, 1].map((n) => whereWords(n, one, "full")), ["Hasn’t seen it", "Seen it"]);
  assert.equal(whereWords(0, { ...one, aired: 0 }, "full"), "Not on yet");
  const on = { ...one, ownPace: true };
  assert.equal(whereWords(1, on, "full"), "Seen it");
});
