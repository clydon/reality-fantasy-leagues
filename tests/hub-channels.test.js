// Channels, the hub's model (src/lib/hub/channels.ts; the rules: docs/design-round/hub-channels.md): which channel it opens on, the row's
// order and that it holds still, one yellow a screen, where everyone is at 3, 6 and 12, the fifth line's order, and that nothing past my
// mark is ever more than who and how many. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { hubOf, gamesOf, nowOf, rejoinAct, nightOf, stopsOf, lineOf, lifeOf, canAsk, canWrite, questionsFor, steady, placeSentence, outWords } = jiti("../src/lib/hub/channels.ts");
const { matchOf, shortState, clockWords, scoredWords, runsFor } = jiti("../src/lib/hub/sports.ts");
const { agoOf, byWords, when, startsIn, cutAt } = jiti("../src/lib/hub/words.ts");
const { isReadyQuestion, readyQuestions } = jiti("../src/lib/hub/questions.ts");

const NOW = new Date(2026, 10, 10, 19, 30).getTime(); // a Tuesday evening, on this machine's clock
const at = (days, hour = 20, min = 0) => new Date(2026, 10, 10 + days, hour, min).toISOString();
const show = (id, o = {}) => ({
  seasonId: id, seasonNumber: 1, status: "airing", episodeCount: 13, premiereDate: "2026-09-20", following: true, seenThrough: 7, latestAired: 7, latestAt: at(-6), startedAt: at(-40), movedAt: at(-6), results: {}, games: [], progress: [], week: [],
  upNext: { number: 8, airAt: at(5), runtimeMin: 60, live: false },
  ...o,
  show: { id: `s-${id}`, name: id, kind: "competition", artUrl: null, terms: {}, ...o.show },
});
const over = { status: "completed", upNext: null, latestAired: 13, seenThrough: 13, latestAt: at(-20), finishedAt: at(-18) };
const member = (id, marks = {}, moved = {}) => ({ userId: id, name: id[0].toUpperCase() + id.slice(1), at: marks, moved });
const game = (o = {}) => ({ leagueId: "l1", name: "Lineup League", gameName: "Weekly Lineup", yourRole: "member", ...o });
const lineup = (o = {}) => ({ kind: "lineup", text: "Set your episode 8 lineup (2 empty slots)", leagueId: "l1", leagueName: "Lineup League", episode: 8, deadline: at(1), ...o });
const make = ({ shows = [], couchShows = [], moves = [], plans = [], people = [], hub, now = NOW, games = [], sports = null }) => {
  const couch = { id: "c", name: "Couch", members: [member("alex"), ...people], games, seasons: [] };
  return hubOf({ user: { id: "alex", name: "Alex" }, couches: [couch], shows, couchShows, moves, plans }, couch, hub, now, sports);
};
const order = (h) => h.row.map((c) => c.id);
const the = (h, id) => h.row.find((c) => c.id === id);

test("it opens on what can't wait: on now, then the soonest due, then tonight's, then one unseen, then what's next", () => {
  const live = show("live", { latestAired: 8, latestAt: at(0, 19), upNext: { number: 8, airAt: at(0, 19), runtimeMin: 90, live: true } });
  const due = show("due", { games: [game()] });
  const tonight = show("tonight", { upNext: { number: 8, airAt: at(0, 23), runtimeMin: 60, live: false } });
  const unseen = show("unseen", { seenThrough: 6 });
  const later = show("later", { upNext: { number: 8, airAt: at(2), runtimeMin: 60, live: false } });
  const m = lineup({ deadline: at(0, 21) });
  const lead = (shows, moves = [m]) => make({ shows, moves: shows.includes(due) ? moves : [] }).lead;
  assert.equal(lead([later, unseen, tonight, due, live]), "live");
  assert.equal(lead([later, unseen, tonight, due]), "due");
  assert.equal(lead([later, unseen, tonight]), "tonight");
  assert.equal(lead([later, unseen]), "unseen");
  assert.equal(lead([show("far"), later]), "later");
  assert.equal(lead([]), null, "nothing watched: no channel, today's Home");
});

test("on now is yours only where you're up to it: six behind, it's your own next one", () => {
  const s = show("s", { latestAired: 8, seenThrough: 2, upNext: { number: 8, airAt: at(0, 19), runtimeMin: 90, live: true } });
  const c = the(make({ shows: [s] }), "s");
  assert.equal(c.live, false);
  assert.equal(c.act.title, "Watch Episode 3");
});

test("an episode that has started is on now before the server says so, and over once it's run its length", () => {
  const s = show("s", { upNext: { number: 8, airAt: at(0, 19), runtimeMin: 60, live: false } });
  assert.equal(the(make({ shows: [s] }), "s").live, true);
  assert.equal(the(make({ shows: [s], now: NOW + 45 * 60_000 }), "s").live, false);
});

test("results of one I haven't seen: it's one to watch, quietly, with its reveal for having seen it; before a move, except one that locks by tonight", () => {
  const s = (o) => show("s", { latestAired: 8, games: [game()], results: { reveal: { episode: 8, stage: "final", finalAt: null }, final: null }, ...o });
  const wait = the(make({ shows: [s()], moves: [lineup({ deadline: at(7) })] }), "s");
  assert.deepEqual([wait.act.kind, wait.act.due, wait.act.title, wait.act.line], ["watch", false, "Watch Episode 8", "Results after, then 1 move"]);
  assert.match(wait.act.seen, /page=reveal&ep=8$/, "it asks first: never &watched=1");
  assert.equal(the(make({ shows: [s({ seenThrough: 8 })] }), "s").act.kind, "reveal", "one I've seen is mine to reveal");
  assert.equal(the(make({ shows: [s()], moves: [lineup({ deadline: at(0, 22) })] }), "s").act.kind, "move");
});

test("the row: what it opens on, mine with something for me, mine without, then theirs; each in the order I took them up", () => {
  const h = make({
    shows: [show("quiet-new", { startedAt: at(-3) }), show("behind-new", { seenThrough: 6, startedAt: at(-4) }), show("quiet-old", { startedAt: at(-90) }), show("behind-old", { seenThrough: 5, startedAt: at(-80) }), show("lead", { games: [game()], startedAt: at(-10) })],
    couchShows: [show("theirs"), show("nobody")],
    people: [member("casey", { theirs: 3 })],
    moves: [lineup()],
  });
  assert.deepEqual(order(h), ["lead", "behind-old", "behind-new", "quiet-old", "quiet-new", "theirs"]);
  assert.deepEqual(h.row.map((c) => c.lit), [true, true, true, false, false, false]);
});

test("the couch's read moves no poster: who's in something and how my game stands change what's said, never the order", () => {
  const w = { shows: [show("a", { startedAt: at(-9) }), show("b", { startedAt: at(-8), games: [game()] }), show("c", { startedAt: at(-7) })], people: [member("casey", { c: 8 })] };
  const before = make(w);
  const after = make({ ...w, hub: { watching: [{ userId: "casey", name: "Casey", what: "c · Ep 8", seasonId: "c" }], games: [{ leagueId: "l1", seasonId: "b", name: "Lineup League", rank: "2", fact: "7 points behind Riley", chip: "2nd" }] } });
  assert.deepEqual(order(before), order(after));
  assert.equal(the(before, "b").waits, true, "its place's room is held");
  assert.equal(the(after, "b").waits, false);
  assert.equal(the(after, "b").standing.place, "2nd");
  assert.equal(the(after, "c").lit, true);
});

test("once touched the row holds its order; what's new joins its own part, what's gone goes", () => {
  const c = (id, theirs = false) => ({ id, theirs });
  assert.deepEqual(steady([c("b"), c("new"), c("a"), c("t2", true), c("t", true)], ["a", "b", "gone", "t"]).map((x) => x.id), ["a", "b", "new", "t", "t2"]);
  assert.deepEqual(steady([c("b"), c("a")], null).map((x) => x.id), ["b", "a"]);
});

test("one yellow a screen: the bar's where something's due on it or it's on now, never for one to watch, start or join", () => {
  const h = make({
    shows: [show("due", { games: [game()] }), show("unseen", { seenThrough: 6 }), show("live", { upNext: { number: 8, airAt: at(0, 19), runtimeMin: 90, live: true } }), show("join")],
    couchShows: [show("theirs")],
    people: [member("casey", { theirs: 3, join: 2 })],
    moves: [lineup()],
    games: [{ leagueId: "g", seasonId: "join", name: "Pool Party", gameName: "Outlast", yourRole: null }],
  });
  const due = Object.fromEntries(h.row.map((c) => [c.id, [c.act.kind, c.act.due]]));
  assert.deepEqual(due, { due: ["move", true], unseen: ["watch", false], live: ["join", true], join: ["game", false], theirs: ["start", false] });
});

test("the bar says what else is due here, and when it locks once that's close", () => {
  const s = show("s", { games: [game(), game({ leagueId: "l2" })], upNext: { number: 8, airAt: at(1), runtimeMin: 60, live: false } });
  const two = the(make({ shows: [s], moves: [lineup(), lineup({ kind: "pick", text: "Pick who stays", leagueId: "l2", leagueName: "Pool Party", deadline: at(2) })] }), "s");
  assert.equal(two.act.title, "Set your lineup");
  assert.equal(two.act.line, "Lineup League, by 8 PM tomorrow, then 1 more");
  assert.equal(the(make({ shows: [s], moves: [lineup()] }), "s").act.line, "Lineup League, by 8 PM tomorrow");
  assert.equal(the(make({ shows: [s], moves: [lineup({ deadline: at(0, 20, 10) })] }), "s").act.line, "Lineup League, locks in 40 minutes");
});

test("how long ago: never sixty minutes", () => {
  assert.deepEqual([3, 41, 57, 58, 59, 60, 130].map((m) => agoOf(NOW - m * 60_000, NOW)), ["just now", "40 minutes ago", "55 minutes ago", "an hour ago", "an hour ago", "an hour ago", "2 hours ago"]);
});

test("one word for each way a show of mine can stand, on its poster and in its line", () => {
  const says = (o) => ((c) => [c.head, c.tag])(the(make({ shows: [show("s", o)] }), "s"));
  assert.deepEqual(says({ seenThrough: 4 }), ["3 episodes to watch", "3 to watch"]);
  assert.deepEqual(says({ seenThrough: 0 }), ["7 episodes to watch", "7 to watch"]);
  // One of them is news the day it's out and the day after; from then on it's one to watch, never how long it's been out.
  const one = (days, hour) => says({ seenThrough: 6, latestAt: at(days, hour) });
  assert.deepEqual(one(-6), ["1 episode to watch", "1 to watch"]);
  assert.deepEqual([one(-1, 20)[0], one(-1, 9)[0], one(0, 9)[0]], ["New from last night", "New from yesterday", "New today"]);
  assert.equal(says({ seenThrough: 6, latestAt: null })[0], "1 episode to watch", "nobody knows when it came out");
  assert.deepEqual(says({}), ["You’re up to date", "Sun 8 PM"], "more to come, and when");
  assert.deepEqual(says({ upNext: null, episodeCount: null }), ["You’re up to date", "Up to date"], "more to come, nobody knows when");
  assert.deepEqual(says({ ...over, games: [game()], finishedAt: at(-2) }), ["You finished it", "Finished"], "the last one's out, and I've seen it");
  assert.deepEqual(says({ status: "airing", upNext: null, latestAired: 13, seenThrough: 13, games: [game()], finishedAt: at(-2) }), ["You finished it", "Finished"], "whatever its listing still says");
});

test("something else first, and there's one to watch: it's said under the bar, with I've seen it", () => {
  const h = (o, m = {}) => make({ shows: [show("s", { latestAired: 8, games: [game()], ...o })], moves: [lineup({ deadline: at(0, 22), ...m })], people: [member("casey", { s: 8 }, { s: at(0, 19) })] });
  const c = the(h({}), "s");
  assert.deepEqual([c.act.kind, c.also.title, c.also.line], ["move", "Watch Episode 8", "Casey has seen it"]);
  assert.match(c.also.seen, /page=reveal&ep=8$/, "a show I play: its reveal, which asks first");
  assert.equal(lineOf(h({}), c).kind, "watch");
  assert.equal(the(h({ seenThrough: 8 }), "s").also, null, "nothing to watch");
  assert.equal(the(make({ shows: [show("s", { latestAired: 8 })] }), "s").also, null, "the bar has it");
});

test("a finished season goes to the shelf once everyone's through it, and comes back when someone starts it", () => {
  const s = show("s", over);
  assert.deepEqual(make({ shows: [s], people: [member("casey", { s: 13 })] }).finished.map((w) => w.id), ["s"]);
  const back = make({ shows: [s], people: [member("casey", { s: 1 }, { s: new Date(NOW - 3_600_000).toISOString() })] });
  assert.equal(back.finished.length, 0);
  assert.equal(the(back, "s").head, "Casey just started it");
  assert.equal(the(back, "s").tag, "Casey started");
});

test("someone who stopped partway doesn't hold a season in the row for good; one you've just finished playing stays a while", () => {
  const old = show("s", { ...over, latestAt: at(-90) });
  assert.equal(make({ shows: [old], people: [member("joanna", { s: 4 })] }).finished.length, 1);
  assert.equal(make({ shows: [show("s", over)], people: [member("joanna", { s: 4 })] }).finished.length, 0, "still in its time");
  const played = make({ shows: [show("s", { ...over, finishedAt: at(-2), games: [game()] })], hub: { watching: [], games: [{ leagueId: "l1", seasonId: "s", name: "Lineup League", ended: true, won: true, fact: "You won", line: "You won" }] } });
  assert.equal(the(played, "s").head, "You won Lineup League");
});

test("someone with no spoiler protection is never behind; a talk show is only ever tonight's", () => {
  assert.equal(the(make({ shows: [show("s", { seenThrough: null })] }), "s").act, null);
  const talk = the(make({ shows: [show("t", { seenThrough: 10, latestAired: 50, show: { kind: "talk" } })] }), "t");
  assert.equal(talk.act.n, 50);
  assert.equal(talk.tag, "1 to watch");
});

test("a show I play and don't follow is still mine", () => {
  assert.equal(the(make({ shows: [show("s", { following: false, games: [game()] })] }), "s").theirs, false);
});

// ---- where everyone is

const couchOf = (marks) => Object.entries(marks).map(([id, n]) => member(id, { s: n }));
const stops = (mine, marks, o = {}) => {
  const h = make({ shows: [show("s", { seenThrough: mine, ...o })], people: couchOf(marks), hub: o.hub });
  return stopsOf(the(h, "s").w, h.here, h.now).map((x) => (x.dot ? `(${x.dot.n}) ${x.label}` : `${x.who.length}: ${x.label}${x.ep ? ` ${x.ep}` : ""}`));
};

test("three of us: each by name over the episode, the next one waiting at the end", () => {
  assert.deepEqual(stops(7, { riley: 7, casey: 7 }), ["3: All on 7", "(8) Sun 8 PM"]);
  assert.deepEqual(stops(6, { riley: 7, casey: 5 }), ["1: Casey 5", "1: You 6", "1: Riley 7", "(8) Sun 8 PM"]);
  assert.deepEqual(stops(7, { riley: 7 }), ["2: Both on 7", "(8) Sun 8 PM"]);
  assert.deepEqual(stops(5, { riley: 5 }), ["2: Both on 5", "(7) Out now"]);
  assert.deepEqual(stops(7, {}), [], "alone: the season is the company");
});

test("six or more: who's behind, me with whoever's level, who's ahead; one person alone in a group is their name", () => {
  assert.deepEqual(stops(6, { a: 6, b: 5, c: 4, d: 7, e: 7 }), ["2: 2 are behind", "2: You and A 6", "2: 2 are ahead"]);
  assert.deepEqual(stops(6, { a: 6, b: 5, c: 6, d: 6, e: 6 }), ["1: B 5", "5: You and 4 6"]);
  const twelve = Object.fromEntries("abcdefghijk".split("").map((x, i) => [x, i < 6 ? 7 : i < 9 ? 3 : 5]));
  assert.deepEqual(stops(5, twelve), ["3: 3 are behind", "3: You and 2 5", "6: 6 are ahead"]);
});

test("whoever's in the one that's on stands on it", () => {
  const o = { latestAired: 8, upNext: { number: 8, airAt: at(0, 19), runtimeMin: 90, live: true }, hub: { games: [], watching: [{ userId: "casey", name: "Casey", what: "s · Ep 8", seasonId: "s" }] } };
  assert.deepEqual(stops(7, { riley: 7, casey: 7 }, o), ["2: You, Riley 7", "1: Casey 8"]);
});

test("a show that's one night: who's seen it, who hasn't and who's watching now, never a number, however many of us", () => {
  const o = { latestAired: 1, episodeCount: 1, upNext: null, show: { kind: "awards", terms: { episode: "Show" } } };
  assert.deepEqual(stops(0, { riley: 1, casey: 0 }, o), ["2: Haven\u2019t seen it", "1: Riley has seen it"]);
  assert.deepEqual(stops(1, { riley: 0 }, o), ["1: Riley hasn\u2019t seen it", "1: You\u2019ve seen it"]);
  // (Everybody's seen it: it's on the shelf.)
  const shelf = make({ shows: [show("s", { seenThrough: 1, ...o })], people: couchOf({ riley: 1, casey: 1 }) });
  assert.deepEqual(stopsOf(shelf.finished[0], shelf.here, shelf.now).map((x) => [x.label, x.ep]), [["Seen it", null]]);
  assert.deepEqual(stops(0, { a: 1, b: 1, c: 0, d: 0, e: 0, f: 1 }, o), ["4: Haven\u2019t seen it", "3: Seen it"]);
  const live = { ...o, latestAired: 1, upNext: { number: 1, airAt: at(0, 19), runtimeMin: 180, live: true }, hub: { games: [], watching: [{ userId: "casey", name: "Casey", what: "s", seasonId: "s" }] } };
  assert.deepEqual(stops(0, { riley: 0, casey: 0 }, live), ["2: Haven\u2019t seen it", "1: Casey\u2019s watching now"]);
  assert.deepEqual(stops(0, { riley: 1, casey: 0 }, live), ["1: Haven\u2019t seen it", "1: Watching now", "1: Seen it"], "three of them: nobody\u2019s named, and who\u2019s in the middle of it hasn\u2019t seen it");
});

test("someone who doesn't share where they are is on none of it", () => {
  const h = make({ shows: [show("s")], people: [{ userId: "quinn", name: "Quinn" }, member("casey", { s: 7 })] });
  assert.ok(!JSON.stringify(stopsOf(the(h, "s").w, h.here, h.now)).includes("Quinn"));
  assert.equal(h.news.length, 0);
});

// ---- the fifth line

const lately = (h) => new Date(NOW - h * 3_600_000).toISOString();

test("the fifth line, in order: a due move when something live took the page, who's in, a planned night, who just finished one", () => {
  const live = show("live", { latestAired: 8, latestAt: at(0, 19), upNext: { number: 8, airAt: at(0, 19), runtimeMin: 90, live: true } });
  const other = show("other", { seenThrough: 7, games: [game()] });
  const people = [member("casey", { other: 7, live: 7 }, { other: lately(0.4) })];
  const inIt = { games: [], watching: [{ userId: "casey", name: "Casey", what: "the other · Ep 7", seasonId: "other" }] };
  const say = (o) => ((h) => lineOf(h, h.row[0]))(make({ shows: [live, other], people, ...o }));
  assert.equal(say({ moves: [lineup()], hub: inIt }).kind, "due");
  assert.equal(say({ hub: inIt }).title, "Casey is in");
  assert.equal(say({}), null, "news of another show never takes a live one's line");
  const calm = (o) => ((h) => lineOf(h, h.row[0]))(make({ shows: [show("lead", { upNext: { number: 8, airAt: at(1), runtimeMin: 60, live: false } }), show("other", { upNext: { number: 8, airAt: at(3), runtimeMin: 60, live: false } })], people, ...o }));
  const plan = { id: "p", couchId: "c", seasonId: "lead", episode: 8, startsAt: at(1), people: [{ answer: "in" }, { answer: "invited" }] };
  assert.equal(calm({ plans: [plan] }).title, "Watch along, 1 going");
  assert.deepEqual([calm({}).title, calm({}).under, calm({}).other], ["Casey just watched", "other, Episode 7", true]);
});

test("a plan past my next episode isn't said: I haven't got there", () => {
  const h = make({ shows: [show("s", { seenThrough: 5 })], plans: [{ id: "p", couchId: "c", seasonId: "s", episode: 8, startsAt: at(1), people: [] }] });
  assert.equal(lineOf(h, h.row[0]), null);
});

test("said once: news the bar has just told gives up its line", () => {
  const h = make({ shows: [show("s", { seenThrough: 6 })], people: [member("riley", { s: 7 }, { s: lately(2) })] });
  assert.equal(h.row[0].act.line, "Riley has seen it");
  assert.equal(lineOf(h, h.row[0]), null);
});

test("news of an episode past mine says who and which, never more, and isn't one to ask about", () => {
  const h = make({ shows: [show("a", { seenThrough: 6 }), show("b", { seenThrough: 7 })], people: [member("riley", { a: 7 }, { a: lately(2) })] });
  assert.equal(h.hot.open, false);
  assert.equal(h.news[0].n, 7);
});

const bit = (who, season, episode, o = {}) => ({ userId: who, seasonId: season, episode, at: lately(o.hours ?? 30), ...(o.gif ? { gif: { id: "g", url: "u", w: 200, h: 100, title: o.gif }, react: true } : { text: o.text ?? `${who} on ${episode}` }) });
const talk = (bits, waiting = []) => ({ games: [], watching: [], talk: { bits, waiting } });

test("the last word takes the line news has left, with its episode; a GIF where nobody's said a word; then what waits", () => {
  const w = { shows: [show("s", { seenThrough: 6 })], people: [member("riley", { s: 7 }, { s: lately(2) }), member("casey", { s: 6 })] };
  const line = (o) => ((h) => lineOf(h, h.row[0]))(make({ ...w, ...o }));
  const waits = [{ userId: "riley", seasonId: "s", episode: 7 }];
  const word = line({ hub: talk([bit("casey", "s", 6, { gif: "gasp", hours: 1 }), bit("casey", "s", 6, { text: "What a merge" })], waits) });
  assert.deepEqual([word.kind, word.title, word.under], ["said", "Casey: What a merge", "Episode 6"]);
  const gif = line({ hub: talk([bit("casey", "s", 6, { gif: "gasp" })], waits) });
  assert.deepEqual([gif.title, gif.under, gif.said.gif.title], ["Casey sent a GIF", "Episode 6", "gasp"]);
  const ahead = line({ hub: talk([], waits) });
  assert.deepEqual([ahead.kind, ahead.title, ahead.under], ["ahead", "Riley said something", "Watch Episode 7 to see it"], "one thing or ten, it reads the same");
  const fresh = line({ shows: [show("s")], hub: talk([bit("casey", "s", 6)]) });
  assert.equal(fresh.kind, "news", "someone who's just finished one comes before the last word");
  assert.equal(line({ hub: talk([bit("casey", "s", null, { hours: 3 })]) }).under, "3 hours ago", "no episode for someone who hides where they are");
});

test("a word past my mark is never drawn, whatever an older couch's read on the phone says", () => {
  const h = make({ shows: [show("s", { seenThrough: 5 })], people: [member("casey", { s: 7 })], hub: talk([bit("casey", "s", 6, { text: "the secret" })], [{ userId: "casey", seasonId: "s", episode: 5, n: 1 }]) });
  assert.doesNotMatch(JSON.stringify([h.said, lineOf(h, h.row[0]), lifeOf(h)]), /the secret/);
  assert.equal(h.ahead.length, 0, "and what I've reached no longer waits");
});

test("on the couch: two of us on one episode before one alone, each person once in each part, and nothing the first line has said", () => {
  const people = [member("casey", { s: 7, t: 3 }, { t: lately(3), s: lately(80) }), member("riley", { s: 7, t: 4 }, { t: lately(5) })];
  const h = make({
    shows: [show("s"), show("u", { seenThrough: 4, startedAt: at(-90) })],
    couchShows: [show("t")],
    people,
    hub: talk(
      [bit("alex", "s", 7, { gif: "mine" }), bit("riley", "s", 7, { gif: "gasp" }), bit("casey", "u", 4, { gif: "alone", hours: 1 }), bit("casey", "s", 7, { text: "one" }), bit("casey", "u", 4, { text: "two" }), bit("riley", "s", 7, { text: "three" })],
      [{ userId: "riley", seasonId: "u", episode: 7, n: 1 }, { userId: "riley", seasonId: "u", episode: 5, n: 1 }]
    ),
  });
  const first = lineOf(h, h.row.find((c) => c.id === h.lead));
  assert.equal(first.news.p.name, "Casey");
  const life = lifeOf(h);
  assert.deepEqual([life.gifs.w.id, life.gifs.n, life.gifs.who.map((x) => x.p.name)], ["s", 7, ["Riley", "Alex"]]);
  assert.deepEqual(life.said.map((x) => x.text), ["one", "three"]);
  assert.deepEqual(life.ahead.map((x) => x.n), [5], "the first that opens");
  assert.equal(lifeOf(make({ shows: [show("s")], people: [member("casey", { s: 7 })] })), null);
});

test("ask on what we've both seen, or what isn't mine; the question says who and which episode", () => {
  const of = (o) => make({ shows: [show("s", o)], couchShows: [show("t")], people: [member("riley", { s: 7, t: 3 }), member("casey", { s: 5 })] });
  const h = of({});
  const [s, t] = [the(h, "s").w, the(h, "t").w];
  const [riley, casey] = h.friends;
  assert.deepEqual([canAsk(riley, s, 7), canAsk(casey, s, 5), canAsk(riley, t, 3), canAsk(casey, s, 0), canAsk(h.you, s, 7)], [true, true, true, false, false]);
  // One behind the newest: the chat keeps from me what's said since it aired, an answer with it.
  const behind = the(of({ seenThrough: 6 }), "s").w;
  assert.deepEqual([canAsk(riley, behind, 7), canAsk(casey, behind, 5)], [false, false]);
  // Long over, nobody playing: its chat goes by how far each of us is, so an answer from where I am comes through.
  const paced = the(of({ ...over, seenThrough: 6 }), "s").w;
  assert.deepEqual([canAsk(riley, paced, 7), canAsk(casey, paced, 5)], [false, true]);
  assert.deepEqual([canWrite({ p: casey, w: s, n: 5 }), canWrite({ p: riley, w: s, n: 7 }), canWrite({ p: riley, w: t, n: 3 })], [false, true, true], "further on than they are, only the ready ones");
  assert.equal(questionsFor({ p: casey, w: s, n: 5 })[0].text, "Casey, what did you think of Episode 5?");
  assert.equal(questionsFor({ p: riley, w: t, n: 3 })[0].text, "Riley, is it good?");
});

test("only a ready question, naming no more than an episode, passes for one", () => {
  for (const yours of [true, false]) for (const q of readyQuestions("Casey", "Leg 7", yours)) assert.equal(isReadyQuestion(q.text), true, q.text);
  for (const text of ["Casey, what did you think of Brady going home?", "Casey, tell me everything about Episode 14 and Brady", "is it good?", "Casey, is it good? Brady went", "Casey, did you see that coming in Brady Booker 14?"]) assert.equal(isReadyQuestion(text), false, text);
});

test("a season I played and lost: who won it, and where I came; one I won before one I lost", () => {
  const lost = { leagueId: "l1", seasonId: "s", name: "Pool Party", ended: true, won: false, fact: "2nd of 4", line: "Riley won with 9 right in a row · you were 2nd", winners: [{ userId: "riley", name: "Riley" }] };
  const h = (games) => the(make({ shows: [show("s", { ...over, finishedAt: at(-2), games: [game()] })], hub: { games, watching: [] } }), "s");
  assert.deepEqual([h([lost]).head, h([lost]).act.line, h([lost]).won], ["Riley won Pool Party", "You were 2nd", false]);
  const both = h([lost, { leagueId: "l2", seasonId: "s", name: "Lineup League", ended: true, won: true, fact: "You won", line: "You won by 20 points" }]);
  assert.deepEqual([both.head, both.act.line, both.won], ["You won Lineup League", "You won by 20 points", true]);
});

test("the finale's out and the listing still says it's airing: the season's over, and how it went leads", () => {
  const aired = { status: "airing", upNext: null, latestAired: 13, seenThrough: 13, latestAt: at(-6), finishedAt: at(-5), games: [game()] };
  const won = (id, o = {}) => ({ leagueId: id, seasonId: "s", name: id, ended: true, won: true, fact: "You won", line: "You won", ...o });
  const h = make({ shows: [show("s", aired)], hub: { watching: [], games: [won("Lineup League"), won("Pool Party"), won("Bank Night", { won: false })] } });
  assert.deepEqual([the(h, "s").w.over, the(h, "s").head, the(h, "s").act.title], [true, "You won Lineup League and 1 more", "See how it ended"]);
  const swept = (n) => the(make({ shows: [show("s", aired)], hub: { watching: [], games: ["A", "B", "C"].slice(0, n).map((x) => won(x)) } }), "s").head;
  assert.deepEqual([swept(1), swept(2), swept(3)], ["You won A", "You won both games", "You won all 3 games"]);
  assert.equal(the(make({ shows: [show("s", { ...aired, seenThrough: 12, finishedAt: null })] }), "s").act.title, "Watch the finale");
  // One that's on now, or a count that's behind the season, isn't.
  assert.equal(the(make({ shows: [show("s", { ...aired, upNext: { number: 14, airAt: at(1), runtimeMin: 60, live: false } })] }), "s").w.over, false);
});

test("my games: one named by the bar goes unnamed, two say which, three are a tally; under the page each stands by itself", () => {
  const g = (id, rank, o = {}) => ({ leagueId: id, seasonId: "s", name: id, ended: false, rank, chip: `${rank}nd`, fact: "4 points behind Ivy", ...o });
  const s = (games, o = {}) => make({ shows: [show("s", { seenThrough: 6, games: [game()], ...o.show })], moves: o.moves ?? [], hub: { watching: [], games } });
  assert.equal(the(s([g("A", "2")]), "s").under, "You’re 2nd, 4 points behind Ivy");
  assert.equal(the(s([g("A", "2"), g("B", "3")]), "s").under, "A: you’re 2nd, 4 points behind Ivy");
  assert.equal(the(s([g("A", "2"), g("l1", "3")], { moves: [lineup()] }), "s").under, "You’re 3rd, 4 points behind Ivy", "the game the bar's move is for");
  const three = [g("A", "2", { out: true }), g("B", "3"), g("C", "1"), g("D", "T1")];
  const h = s(three);
  assert.equal(the(h, "s").under, "You’re 1st in 2 of your 4 games");
  assert.equal(the(s(three.slice(0, 3).map((x) => (x.name === "C" ? g("C", "4") : x))), "s").under, "3rd in B, your best of 3");
  const [on] = gamesOf(h, three);
  assert.deepEqual([on.games.map((x) => x.name), on.rest, on.over], [["C", "D", "B"], 1, false]);
  assert.equal(the(s([g("A", "1", { chip: null, fact: "No points yet" }), g("B", "2"), g("C", "4")]), "s").under, "2nd in B, your best of 3", "everyone level is no place");
  assert.deepEqual(gamesOf(h, [three[0]]), [], "one in all: the page has said it");
  // Nothing on: its place is a line of its own, and the tally opens the show's games.
  const quiet = the(s(three, { show: { seenThrough: 7 } }), "s");
  assert.deepEqual([quiet.standing.name, quiet.standing.fact, quiet.standing.href], ["You’re 1st in 2 of your 4 games", "", "/show/s/games"]);
});

test("two seasons of one show are told apart; a finished one a friend has just finished says so", () => {
  const t = (id, n, o = {}) => show(id, { seasonNumber: n, ...o, show: { name: "The Traitors" } });
  const h = make({ shows: [t("t5", 5), t("t3", 3, { seenThrough: 4 }), show("other")] });
  assert.deepEqual(h.watches.map((w) => w.name), ["The Traitors 5", "The Traitors 3", "other"]);
  const au = make({ shows: [t("us", 5), show("au", { seasonNumber: 3, show: { name: "The Traitors", country: "AU" } })] });
  assert.deepEqual(au.watches.map((w) => [w.name, w.full, w.place]), [["The Traitors", "The Traitors 5", null], ["The Traitors Australia", "The Traitors Australia 3", "Australia"]]);
  // With what the network calls them (season-name.js): the fall's by its name, January's by its number, Australia's by where, said once.
  const all = make({ shows: [t("nb", 5, { seasonCalled: "New Blood" }), t("jan", 6, { seasonCalled: "5" }), show("au", { seasonNumber: 3, show: { name: "The Traitors", country: "AU" } }), show("uk", { seasonNumber: 5, show: { name: "The Traitors UK", country: "GB" } })] });
  assert.deepEqual(all.watches.map((w) => [w.name, w.full]), [["The Traitors: New Blood", "The Traitors: New Blood"], ["The Traitors 5", "The Traitors 5"], ["The Traitors Australia", "The Traitors Australia 3"], ["The Traitors UK", "The Traitors UK 5"]]);
  assert.equal(the(make({ couchShows: [show("s", over)], people: [member("casey", { s: 4 })] }), "s").tag, "13 episodes", "never All 13 out: out is who's gone home");
  const done = make({ shows: [show("s", over)], people: [member("casey", { s: 13 }, { s: at(0, 19) })] });
  assert.equal(the(done, "s").tag, "Finished", "how it stands for me: that Casey has just finished it is their face on it");
  // Last week's finale, one behind: only finishing it. Weeks after, the season's back; a long name's left to its face.
  const late = (id, out) => the(make({ shows: [show("s", { ...over, latestAt: out })], people: [member(id, { s: 12 }, { s: at(0, 19) })] }), "s");
  assert.deepEqual([late("casey", at(-3)).head, late("casey", at(-3)).tag], ["You finished it", "Finished"]);
  assert.deepEqual([late("casey", at(-30)).tag, late("bernadette", at(-30)).tag], ["Casey’s on it", "Watching it"]);
});

test("how much of a show there is to watch is said of its episodes, never a bare number out", () => {
  const theirs = (o) => the(make({ couchShows: [show("s", o)], people: [member("casey", { s: 4 })] }), "s");
  const says = (o) => ((c) => [outWords(c.w), c.act.line])(theirs(o));
  assert.deepEqual(says({}), ["7 of 13 episodes out", "7 of 13 episodes out"]);
  assert.deepEqual(says(over), ["all 13 episodes are out", "All 13 episodes are out"]);
  assert.deepEqual(says({ ...over, show: { terms: { episode: "Race" } } })[0], "all 13 races are out");
  assert.deepEqual(says({ episodeCount: null }), ["7 episodes out", "7 episodes out"], "nobody knows how many there'll be: not all of them");
  assert.deepEqual(says({ ...over, episodeCount: 1, latestAired: 1 }), ["1 episode out", "1 episode out"]);
  assert.deepEqual(says({ status: "upcoming", latestAired: 0 }), ["no episodes out yet", "Before it begins"]);
});

test("two of us on it and no game: making one is what there is to do; not where it's over, played, asked before, or I'm alone or behind", () => {
  const act = (o = {}, m = {}) => the(make({ shows: [show("s", o)], people: [member("casey", { s: 7 })], ...m }), "s").act;
  assert.deepEqual([act().title, act().line, act().due, act().href], ["Make it a game", "You and Casey watch it", false, "/show/s/games?page=make"]);
  assert.equal(act({ nudgeOff: true }), null);
  assert.equal(act({}, { people: [] }), null);
  assert.equal(act({ seenThrough: 6 }).kind, "watch");
  assert.equal(act({ ...over }), null);
  assert.equal(act({}, { games: [{ seasonId: "s", leagueId: "x", name: "Old", archived: true }] }), null);
});

test("mine's in: who else is, under what the show says; and whoever hasn't been on since the last one came out is only that", () => {
  const set = show("s", { games: [game()], progress: [{ leagueId: "l1", done: 2, of: 3, label: "lineups set" }] });
  assert.equal(the(make({ shows: [set] }), "s").under, "2 of 3 lineups set");
  const h = make({ shows: [show("s")], people: [{ ...member("riley", { s: 6 }), away: ["s"] }, member("casey", { s: 6 })] });
  assert.deepEqual(the(h, "s").w.who.map((x) => [x.p.id, !!x.away]), [["alex", false], ["riley", true], ["casey", false]]);
});

test("on my own with nothing else to say: the night my last one aired; not with a friend, nor before I've seen one", () => {
  const alone = make({ shows: [show("s", { seenThrough: 4 }), show("new", { seenThrough: 0 })] });
  assert.deepEqual([nightOf(alone, the(alone, "s")), nightOf(alone, the(alone, "new"))], [4, null]);
  const two = make({ shows: [show("s", { seenThrough: 4 })], people: [member("casey", {})] });
  assert.equal(nightOf(two, the(two, "s")), null);
});

test("notes: one that waits comes before the last word, one I've reached before the news; never past my mark, whatever the phone kept", () => {
  const shows = (n) => [show("s", { seenThrough: n, latestAired: 9 }), show("t", { seenThrough: 6 })];
  const talk = { bits: [{ userId: "casey", seasonId: "s", episode: 7, at: at(-3), text: "Eric didn't blink" }], waiting: [] };
  const people = [member("riley", { s: 9 }, { s: at(0, 19) }), member("casey", { s: 7 })];
  const waits = make({ shows: shows(7), people, hub: { watching: [], games: [], talk, notes: { waiting: [{ userId: "riley", seasonId: "s", episode: 9, n: 1 }], found: [], left: [] } } });
  const line = lineOf(waits, the(waits, "s"));
  assert.deepEqual([line.kind, line.title, line.under], ["ahead", "Riley left you a note", "It opens at Episode 9"]);
  const found = [{ id: "n1", userId: "riley", seasonId: "s", episode: 9, text: "The feast.", at: at(-1), opened: null }];
  const got = (n, o = {}) => make({ shows: shows(n), people, hub: { watching: [], games: [], talk, notes: { waiting: [], found: [{ ...found[0], ...o }], left: [] } } });
  const here = lineOf(got(9), the(got(9), "s"));
  assert.deepEqual([here.kind, here.title, here.under], ["note", "Riley: The feast.", "Left at Episode 9"]);
  assert.equal(got(8).notes.length, 0, "the couch's read kept from before my mark went back");
  // Unread, it's on whichever the page opens on, wearing its show; read, on its own a day and a half.
  const lead = lineOf(got(9), the(got(9), "t"));
  assert.deepEqual([got(9).lead, lead.kind, lead.other, lead.under], ["t", "note", true, "Left at s, Ep 9"]);
  assert.notEqual(lineOf(got(9, { opened: at(-1) }), the(got(9), "t"))?.kind, "note");
  assert.equal(lineOf(got(9, { opened: at(-1) }), the(got(9), "s")).kind, "note");
  assert.notEqual(lineOf(got(9, { opened: at(-4) }), the(got(9), "s"))?.kind, "note");
});

test("a friend starts one I finished: a note further on is what there is to do, unless I keep where I am to myself", () => {
  const s = (user = {}, o = {}) => {
    const couch = { id: "c", name: "Couch", members: [member("alex"), member("casey", { s: 2 }, { s: at(0, 19) })], games: [], seasons: [] };
    return the(hubOf({ user: { id: "alex", name: "Alex", ...user }, couches: [couch], shows: [show("s", { ...over, latestAt: at(-60), finishedAt: at(-58), ...o })], couchShows: [], moves: [], plans: [] }, couch, undefined, NOW, null), "s");
  };
  assert.deepEqual([s().act.kind, s().act.title, s().act.to.id], ["note", "Leave Casey a note", "casey"]);
  assert.equal(s({ shareWhere: false }).act, null);
  assert.equal(s({}, { private: true }).act, null);
});

// ---- my sport

const NFL = "football/nfl";
const T = { NE: ["17", "Patriots", "NE"], NYJ: ["20", "Jets", "NYJ"], DET: ["8", "Lions", "DET"], KC: ["12", "Chiefs", "KC"], CHI: ["3", "Bears", "CHI"], BOS: ["1", "Bruins", "BOS"], NYR: ["13", "Rangers", "NYR"], OKC: ["25", "Thunder", "OKC"], DAL: ["6", "Mavericks", "DAL"] };
/** A game as the week's read has it; `score`: the league's own word of it, on (or `final`) with these points. */
const raw = (id, away, home, when, o = {}) => ({
  id, league: o.league ?? NFL, at: when, state: o.score ? (o.final ? "post" : "in") : "pre", final: !!o.final, called: o.called ?? null, tbd: o.tbd, network: "CBS", place: o.place, line: o.line ?? null, clock: o.clock ?? null,
  sides: [away, home].map((k, i) => ({ id: T[k][0], short: T[k][1], abbreviation: T[k][2], color: "002244", home: i === 1, score: o.score ? String(o.score[i]) : null, record: o.records?.[i] ?? null })),
});
const say = (g, o = {}) => matchOf(g, { open: true, waiting: false, place: null, now: NOW, key: (l, id) => `team:${l}:${id}`, ...o });
const held = (g, now = NOW) => say(g, { open: false, now });
const team = (k, o = {}) => ({ league: NFL, id: T[k][0], name: T[k][1], abbr: T[k][2], color: "002244", key: k, first: true, since: Date.parse(at(-30)), fans: [], ...o });
const nfl = (o = {}) => ({ league: NFL, name: "NFL", follows: true, fans: [], art: null, week: "Week 10", weeks: [{ label: "Week 10", from: "2026-11-04", to: "2026-11-10" }, { label: "Week 11", from: "2026-11-11", to: "2026-11-17" }], on: true, post: false, back: null, ...o });
const sportsOf = (o = {}) => ({ teams: [team("NE")], leagues: [nfl()], matches: [], seen: () => false, plays: new Map(), ...o });
const NEID = `team:${NFL}:17`;
const all = (h) => JSON.stringify(h, (k, v) => (v instanceof Map ? [...v] : v));

test("a team's channel before its game: the day, the city, who shows it; a record or the line, never a price", () => {
  const c = the(make({ sports: sportsOf({ matches: [say(raw("g", "NE", "DET", at(5, 9, 30), { place: "Munich", records: ["5-4", "6-2"] }))] }) }), NEID);
  assert.deepEqual([c.full, c.head, c.under, c.tag, c.lit, c.live], ["Patriots at Lions", "Sunday, in Munich, on CBS", "Patriots 5-4, Lions 6-2", "Sun 9:30 AM", false, false]);
  assert.deepEqual([c.act.kind, c.act.title, c.act.due], ["matchup", "See the matchup", false]);
  const line = (league, l) => the(make({ sports: sportsOf({ teams: [team("NE", { league })], leagues: [nfl({ league })], matches: [say(raw("g", "NE", "DET", at(1, 13), { league, line: l }))] }) }), `team:${league}:17`);
  assert.deepEqual([line(NFL, "DET by 3").under, line("hockey/nhl", "DET by 155").under, line(NFL, null).under], ["Lions favored by 3", "Lions favored", null]);
  assert.deepEqual([line(NFL, null).tag, line(NFL, null).lit], ["Tomorrow", true]);
  assert.equal(the(make({ sports: sportsOf({ matches: [say(raw("g", "NE", "DET", at(0, 20, 15)))] }) }), NEID).tag, "Tonight 8:15");
  const tbd = the(make({ sports: sportsOf({ matches: [say(raw("g", "NE", "DET", at(5, 13), { tbd: true }))] }) }), NEID);
  assert.deepEqual([tbd.head, tbd.tag], ["Sunday, time still to be set", "Sunday"]);
});

test("back after a while: a game that's on and told says it's catching up, never the old clock; one that's held says nothing of it", () => {
  const g = raw("g", "NYJ", "NE", at(0, 18), { score: [3, 10], clock: { period: 2, display: "0:24", detail: "0:24 - 2nd", half: false } });
  const old = say(g, { old: true });
  assert.equal(shortState(old), "Catching up");
  assert.equal(the(make({ sports: sportsOf({ matches: [old] }) }), NEID).head, "Catching up");
  assert.deepEqual(say(g, { open: false, old: true }), say(g, { open: false }));
  assert.equal(say({ ...g, state: "post", final: true }, { old: true }).old, false);
});

test("held, a game says it's on by the clock alone: a blowout, overtime and a final all read the same, on the hub, its poster and the league's line", () => {
  const start = at(0, 18);
  const states = [{ score: [3, 10] }, { score: [45, 0], final: true }, {}];
  const drawn = states.map((o) => {
    const h = make({ sports: sportsOf({ matches: [held(raw("g", "NYJ", "NE", start, o)), held(raw("x", "KC", "CHI", start, o))] }) });
    const c = the(h, NEID);
    assert.deepEqual([c.head, c.under, c.tag, c.act.title, c.act.due, h.lead], ["On now", "The score’s hidden till you ask", "On now", "Watch along", true, NEID]);
    assert.deepEqual([h.leagues[0].line, h.leagues[0].told.length, h.leagues[0].held], ["1 more on now", 0, ["x"]]);
    return all([h.row, h.leagues, lineOf(h, c)]);
  });
  assert.equal(new Set(drawn).size, 1, "nothing of how it stands is in what's handed to the page");
  assert.doesNotMatch(drawn[0], /"score":\d/);
});

test("held, once a game like it has run its length nobody says it's on, nor that it's over, till no game could be", () => {
  const g = raw("g", "NYJ", "NE", at(0, 13));
  const c = (hours) => the(make({ now: Date.parse(at(0, 13)) + hours * 3_600_000, sports: sportsOf({ matches: [held(g, Date.parse(at(0, 13)) + hours * 3_600_000)] }) }), NEID);
  assert.deepEqual([c(1).tag, c(3.5).tag, c(6).tag], ["On now", "Since 1 PM", "Final"]);
  assert.deepEqual([c(3.5).head, c(3.5).act.kind, c(3.5).act.due, c(3.5).live], ["Started at 1 PM", "join", false, false], "the way in stays, with no yellow");
  assert.deepEqual([c(6).head, c(6).act], ["It’s over", null]);
  assert.ok(runsFor("basketball/nba") < runsFor(NFL));
});

test("told, the clock and the score; over, who won and the next one", () => {
  const on = make({ sports: sportsOf({ matches: [say(raw("g", "NYJ", "NE", at(0, 18), { score: [3, 10], clock: { period: 2, display: "0:24", detail: "0:24 - 2nd", half: false } }))] }) });
  const c = the(on, NEID);
  assert.deepEqual([c.head, c.under, c.match.away.score, c.match.home.score, c.act.due], ["0:24 left · 2nd", "On CBS", 3, 10, true]);
  assert.doesNotMatch([c.tag, c.full, c.head, c.act.title, c.act.line].join(), /\b10\b/, "its words never carry the score");
  const over = (score) => the(make({ sports: sportsOf({ matches: [say(raw("g", "NYJ", "NE", at(0, 13), { score, final: true })), say(raw("n", "NE", "CHI", at(2)))] }) }), NEID);
  assert.deepEqual([over([19, 26]).head, over([19, 26]).under, over([19, 26]).act, over([19, 26]).tag], ["The Patriots won", "Next: at the Bears, Thursday", null, "Final"]);
  assert.deepEqual([over([26, 19]).head, over([20, 20]).head], ["The Patriots lost", "It ended in a tie"]);
  const waits = the(make({ sports: sportsOf({ matches: [say(raw("g", "NYJ", "NE", at(0, 18)), { waiting: true })] }) }), NEID);
  assert.deepEqual([waits.head, waits.under, waits.match.told], ["On now", "On CBS", false], "on its way: no score, and nothing to ask for");
});

test("in the playoffs a held one says nothing of the next: that there is one is how it went", () => {
  const go = (g, post) => the(make({ sports: sportsOf({ leagues: [nfl({ post })], matches: [g, say(raw("n", "NE", "CHI", at(6)))] }) }), NEID).under;
  const [hid, told] = [held(raw("g", "NYJ", "NE", at(0, 12), { score: [1, 2], final: true })), say(raw("g", "NYJ", "NE", at(0, 12), { score: [1, 2], final: true }))];
  assert.deepEqual([go(hid, false), go(hid, true), go(told, true)], ["Next: at the Bears, Monday", "The score’s hidden till you ask", "Next: at the Bears, Monday"]);
  assert.equal(go(hid, null), "The score’s hidden till you ask", "nor while the phone doesn't know whether it's the playoffs");
});

test("a team whose league's days aren't all here is a channel without its game, in its own place, and its game comes to it; never off-season, nor out of the playoffs", () => {
  const shows = [show("a", { startedAt: at(-90) }), show("b", { startedAt: at(-3) }), show("lead", { seenThrough: 6 })];
  const go = (o) => make({ shows, sports: sportsOf({ matches: [], coming: new Set([NFL]), ...o }) });
  const c = the(go(), NEID);
  assert.deepEqual([order(go()), c.full, c.match, c.head, c.act, c.lit, c.live], [["lead", "a", NEID, "b"], "Patriots", null, "", null, false, false]);
  assert.equal(go().leagues[0].line, "", "its league's week isn't counted till it's all here");
  const come = go({ matches: [say(raw("g", "NYJ", "NE", at(5)))], coming: undefined });
  assert.deepEqual([order(come), the(come, NEID).full], [order(go()), "Jets at Patriots"], "the same channel, where it was");
  // A game found before the first missing day is its next; what's on is counted whatever's still to come.
  const on = go({ matches: [held(raw("g", "NYJ", "NE", at(0, 18))), held(raw("k", "KC", "CHI", at(0, 18)))] });
  assert.deepEqual([on.lead, on.leagues[0].line], [NEID, "1 more on now"]);
  // One team's week off is its own: its league's days are here, and so are the others' games.
  const bye = go({ teams: [team("NE"), team("KC", { first: false })], coming: new Set([`${NFL}|17`]), matches: [say(raw("k", "KC", "CHI", at(5)))] });
  assert.deepEqual([the(bye, NEID).match, the(bye, `team:${NFL}:12`).match.id, bye.leagues[0].line === ""], [null, "k", false]);
  assert.deepEqual([{ on: false }, { post: true }, { post: null }].map((o) => !!the(go({ leagues: [nfl(o)] }), NEID)), [false, false, true]);
  // Its due move is its bar all the same, and a league I follow alone is there too, its week by name.
  const season = show("nfl", { show: { kind: "sport" }, games: [game({ leagueId: "n" })], upNext: null });
  const picks = lineup({ kind: "questions", text: "Make your picks", leagueId: "n", leagueName: "Week 10 picks", deadline: at(0, 22) });
  const due = make({ shows: [...shows, season], moves: [picks], sports: sportsOf({ matches: [], coming: new Set([NFL]), plays: new Map([["n", { league: NFL, events: ["g"] }]]) }) });
  assert.deepEqual([due.lead, the(due, NEID).act.title, order(due).some((id) => id.startsWith("league:"))], [NEID, "Make your picks", false]);
  const alone = the(go({ teams: [], matches: [say(raw("k", "KC", "CHI", at(2)))] }), `league:${NFL}`);
  assert.deepEqual([alone.head, alone.under, alone.games.length], ["Week 11", null, 1]);
});

test("one that's over and I may be told, its score on its way, is already where it will be: nothing moves when it lands", () => {
  const g = raw("g", "NYJ", "NE", at(-1, 13), { score: [1, 2], final: true });
  const w = { shows: [show("lead", { startedAt: at(-90) }), show("b", { startedAt: at(-60) })] };
  const go = (m) => order(make({ ...w, sports: sportsOf({ matches: [m] }) }));
  assert.deepEqual([go(say(g, { waiting: true })), go(say(g))], [["lead", "b", NEID], ["lead", "b", NEID]]);
  assert.deepEqual(go(held(g)), ["lead", NEID, "b"], "held, how it went is waiting for me");
});

test("which game: today's before one that's over; that one a day and a half, till it's been seen; then the next; none in sight, no channel", () => {
  const last = raw("last", "NYJ", "NE", at(-1, 13), { score: [1, 2], final: true });
  const of = (games, o) => the(make({ shows: [show("s")], sports: sportsOf({ matches: games.flatMap((g) => say(g) ?? []), ...o }) }), NEID)?.match.id;
  assert.equal(of([last, raw("next", "NE", "CHI", at(5))]), "last");
  assert.equal(of([last, raw("next", "NE", "CHI", at(5))], { seen: (id) => id === "last" }), "next");
  assert.equal(of([last, raw("tonight", "NE", "CHI", at(0, 21))]), "tonight");
  assert.equal(of([raw("old", "NYJ", "NE", at(-3), { score: [1, 2], final: true }), raw("bye", "NE", "CHI", at(12))]), "bye", "a week off: the one after it");
  assert.equal(of([]), undefined, "out of season");
  assert.equal(of([raw("off", "NYJ", "NE", at(0, 21), { called: "postponed" })]), undefined, "called off: not played");
});

test("what it opens on: a game that's on, before a show that is; one today, four hours before a move; a team's poster is in the order I took it up", () => {
  const live = show("live", { latestAired: 8, latestAt: at(0, 19), upNext: { number: 8, airAt: at(0, 19), runtimeMin: 90, live: true } });
  const due = show("due", { games: [game()] });
  const s = (g, o) => sportsOf({ matches: [g], ...o });
  assert.equal(make({ shows: [live, due], moves: [lineup({ deadline: at(0, 21) })], sports: s(held(raw("g", "NYJ", "NE", at(0, 18)))) }).lead, NEID);
  assert.equal(make({ shows: [due], moves: [lineup({ deadline: at(0, 21) })], sports: s(say(raw("g", "NYJ", "NE", at(0, 22)))) }).lead, NEID);
  assert.equal(make({ shows: [due], moves: [lineup({ deadline: at(0, 20) })], sports: s(say(raw("g", "NYJ", "NE", at(5)))) }).lead, "due");
  const h = make({ shows: [show("a", { startedAt: at(-90) }), show("b", { startedAt: at(-3) }), show("lead", { seenThrough: 6 })], sports: s(say(raw("g", "NYJ", "NE", at(5)))) });
  assert.deepEqual(order(h), ["lead", "a", NEID, "b"]);
  assert.equal(make({ sports: s(say(raw("g", "NYJ", "NE", at(5)))) }).lead, NEID, "only a team: it's the page");
});

test("a league I follow with no team in it leads the day it plays, over a season that's over and under anything a show still wants of me", () => {
  const follows = (when, o = {}) => sportsOf({ teams: [], leagues: [nfl()], matches: [say(raw("g", "NYJ", "NE", when, o))] });
  const done = show("done", { ...over, latestAt: at(-6), finishedAt: at(-5), games: [game({ leagueId: "old" })] });
  assert.equal(make({ shows: [done], sports: follows(at(0, 20, 15)) }).lead, `league:${NFL}`, "a game tonight");
  assert.equal(make({ shows: [done], sports: follows(at(2)) }).lead, "done", "none today");
  assert.equal(make({ shows: [done, show("unseen", { seenThrough: 6 })], sports: follows(at(0, 20, 15)) }).lead, "unseen");
  assert.equal(make({ shows: [done, show("due", { games: [game()] })], moves: [lineup({ deadline: at(1, 20) })], sports: follows(at(0, 20, 15)) }).lead, "due");
});

test("who's watching it lights its poster and never moves it; their game is on its channel, anyone else's on the first's line", () => {
  const w = { shows: [show("a", { startedAt: at(-90) }), show("b", { seenThrough: 6 })], people: [member("riley", {})], sports: sportsOf({ matches: [say(raw("g", "NYJ", "NE", at(5)))] }) };
  const hub = { games: [], watching: [{ userId: "riley", name: "Riley", what: "Jets at Patriots", league: NFL, game: "g" }] };
  assert.deepEqual(order(make(w)), order(make({ ...w, hub })));
  const h = make({ ...w, hub });
  assert.deepEqual([the(h, NEID).lit, the(h, NEID).watchers.map((p) => p.name)], [true, ["Riley"]]);
  const l = lineOf(h, h.row[0]);
  assert.deepEqual([l.kind, l.title, l.under], ["now", "Riley is watching", "Jets at Patriots"]);
  // Someone with no sport has only that.
  const none = make({ ...w, sports: null, hub });
  assert.deepEqual([none.leagues, none.row.every((c) => c.kind === "show"), lineOf(none, none.row[0]).title], [[], true, "Riley is watching"]);
  const on = make({ ...w, hub, sports: sportsOf({ matches: [held(raw("g", "NYJ", "NE", at(0, 18)))] }) });
  assert.deepEqual([the(on, NEID).act.line, lineOf(on, the(on, NEID))], ["Riley is in", null], "the bar has said it");
});

test("two teams: one poster for a game they're both in, my own team's; a league I follow with no team in it is a channel of its own", () => {
  const both = make({ sports: sportsOf({ teams: [team("NYJ", { first: false }), team("NE")], matches: [say(raw("g", "NYJ", "NE", at(5)))] }) });
  assert.deepEqual(order(both), [NEID]);
  const apart = make({ sports: sportsOf({ teams: [team("KC", { first: false, since: 1 }), team("NE")], matches: [say(raw("g", "NYJ", "NE", at(5))), say(raw("k", "KC", "CHI", at(5)))] }) });
  assert.deepEqual(order(apart).sort(), [`team:${NFL}:12`, NEID]);
  const alone = make({ sports: sportsOf({ teams: [], leagues: [nfl({ fans: [{ id: "riley", name: "Riley", you: false }] })], matches: [say(raw("g", "NYJ", "NE", at(2))), say(raw("k", "KC", "CHI", at(5)))] }) });
  const c = the(alone, `league:${NFL}`);
  assert.deepEqual([c.full, c.head, c.under, c.act.title, c.games.length], ["NFL, Week 11", "2 games, from Thursday", "Week 11", "See the games", 2]);
  assert.deepEqual([lineOf(alone, c).title, lineOf(alone, c).under, alone.leagues], ["Riley follows it too", "Both of you on the couch", []], "said there, so not again in a line");
  const four = make({ people: ["riley", "casey", "sam"].map((x) => member(x)), sports: alone.sports });
  assert.equal(lineOf(four, the(four, `league:${NFL}`)).under, "2 of the 4 of you on the couch", "never as if the two of us were all of it");
  const off = make({ shows: [show("s")], sports: sportsOf({ teams: [], leagues: [nfl({ on: false, week: null, back: "2027-08-05" })] }) });
  assert.deepEqual([order(off), off.leagues[0].line], [["s"], "Back August 5"]);
});

test("a league whose week's picks I'm in: they're the way back once every one's in, never the yellow; and who else has picked, before who follows it", () => {
  const go = (picks, o = {}) => {
    const h = make({ people: [member("riley")], sports: sportsOf({ teams: [], leagues: [nfl({ fans: [{ id: "riley", name: "Riley", you: false }] })], matches: [say(raw("g", "NYJ", "NE", at(2)))], picks: [...(o.first ?? []), { league: NFL, label: "Week 10", href: "/show/s/game/n", mine: true, in: 0, of: 16, who: [], ...picks }] }) });
    const c = the(h, `league:${NFL}`);
    const l = lineOf(h, c);
    return { act: [c.act.title, c.act.line, c.act.due, c.act.href], line: [l.title, l.under, l.href ?? null] };
  };
  const all = go({ in: 16, who: ["riley"] });
  assert.deepEqual(all.act, ["See your picks", "Week 10, all 16 in", false, "/show/s/game/n"]);
  assert.deepEqual(all.line, ["Riley has picked too", "See who they took in Week 10", "/show/s/game/n"]);
  assert.deepEqual([go({ in: 14 }).act[1], go({ in: 2, of: 2 }).act[1], ...go({ in: 1, of: 1 }).act.slice(0, 2)], ["Week 10, 14 of 16 in", "Week 10, both in", "See your pick", "Week 10, it’s in"]);
  assert.equal(go({ in: 1, few: true }).act[0], "See the games", "one tapped by itself is nothing begun");
  assert.deepEqual(go({ in: 0, who: ["riley"] }).line.slice(0, 1), ["Riley has picked"], "not \"too\" till I have");
  assert.equal(go({ in: 16, who: ["gone"] }).line[0], "Riley follows it too", "nobody else on the couch has");
  // A couch's I'm not in: who has, and nothing of mine. Christmas's as well as the week's: the one that's over first; mine before one that isn't.
  assert.deepEqual([go({ mine: false, who: ["riley"] }).line[0], go({ mine: false, who: ["riley"] }).act[0]], ["Riley has picked", "See the games"]);
  const xmas = (o) => [{ league: NFL, label: "Christmas", href: "/x", mine: true, in: 3, of: 3, who: [], ...o }];
  assert.deepEqual([go({ in: 16 }, { first: xmas() }).act[1], go({ in: 16 }, { first: xmas({ mine: false, in: 0 }) }).act[1], go({ in: 16 }, { first: xmas({ league: "basketball/nba" }) }).act[1]], ["Christmas, all 3 in", "Week 10, all 16 in", "Week 10, all 16 in"]);
});

test("in somebody's week of picks and on no couch: who else is in it is said of the game, by the names its people go by", () => {
  const go = (mates, who) => {
    const home = { user: { id: "kit", name: "Kit" }, couches: [], shows: [], couchShows: [], moves: [], plans: [], mates };
    const h = hubOf(home, null, undefined, NOW, sportsOf({ teams: [], leagues: [nfl()], matches: [say(raw("g", "NYJ", "NE", at(2)))], picks: [{ league: NFL, label: "Week 10", href: "/show/s/game/n", mine: true, in: 1, of: 16, who }] }));
    const l = lineOf(h, the(h, `league:${NFL}`));
    return l && [l.title, l.under, l.href, l.who.map((p) => p.id).join()];
  };
  const mates = [{ userId: "alex", name: "Alex", colour: null, face: null }, { userId: "riley", name: "Riley", colour: null, face: null }];
  assert.deepEqual(go(mates, ["alex", "riley"]), ["Alex and Riley have picked too", "See who they took in Week 10", "/show/s/game/n", "alex,riley"]);
  assert.equal(go(undefined, ["alex"]), null, "somebody Home was told nothing of isn't named");
});

test("a sport's due move is on the team its game is on, else my own in its league, else the league; while its game's on, the fifth line has it", () => {
  const season = show("nfl", { show: { kind: "sport" }, games: [game({ leagueId: "n" })], upNext: null });
  const m = lineup({ kind: "questions", text: "Make your picks", leagueId: "n", leagueName: "Week 10 picks", deadline: at(0, 22) });
  const plays = new Map([["n", { league: NFL, events: [] }]]);
  const go = (o) => make({ shows: [show("s", { upNext: { number: 8, airAt: at(5), runtimeMin: 60, live: false } }), season], moves: [m], sports: sportsOf({ plays, matches: [say(raw("g", "NYJ", "NE", at(5)))], ...o }) });
  const c = the(go(), NEID);
  assert.deepEqual([go().lead, c.act.kind, c.act.title, c.act.line, c.act.due], [NEID, "move", "Make your picks", "Week 10 picks, by 10 PM tonight", true]);
  assert.match(c.act.href, /to=move/, "to the picks, not the season they're filed under");
  assert.equal(the(go({ teams: [] }), `league:${NFL}`).act.kind, "move");
  const two = go({ plays: new Map([["n", { league: NFL, events: ["k"] }]]), teams: [team("NE"), team("KC", { first: false })], matches: [say(raw("g", "NYJ", "NE", at(5))), say(raw("k", "KC", "CHI", at(5)))] });
  assert.deepEqual([the(two, NEID).act.kind, the(two, `team:${NFL}:12`).act.kind], ["matchup", "move"]);
  // A game on one matchup: on its own channel it's the Pick'em; on any other it says whose.
  const one = { ...m, leagueName: "Pick'em · Jets at Patriots, Week 10" };
  const say1 = (events, when) => the(make({ shows: [season], moves: [one], sports: sportsOf({ plays: new Map([["n", { league: NFL, events }]]), matches: [when] }) }), NEID).act.line;
  assert.deepEqual([say1(["g"], say(raw("g", "NYJ", "NE", at(5)))), say1(["later"], say(raw("g", "NYJ", "NE", at(5)))), say1(["g"], held(raw("g", "NYJ", "NE", at(0, 12))))], ["Pick'em, by 10 PM tonight", "Jets at Patriots, by 10 PM tonight", "Jets at Patriots, by 10 PM tonight"]);
  const on = go({ matches: [held(raw("g", "NYJ", "NE", at(0, 18)))] });
  const l = lineOf(on, the(on, NEID));
  assert.deepEqual([the(on, NEID).act.title, l.kind, l.title, l.under, l.chan], ["Watch along", "sport", "Make your picks", "Week 10 picks, by 10 PM tonight", null]);
  // Before my sport's reads are in, the first channel's line says it, as it did.
  const h = make({ shows: [show("s"), season], moves: [m] });
  assert.deepEqual([order(h), lineOf(h, h.row[0]).kind, lineOf(h, h.row[0]).title, h.dueCount], [["s"], "sport", "Make your picks", 1]);
});

test("a sport's lineup that needs me says its week in the sport's word", () => {
  const season = show("nfl", { show: { kind: "sport", terms: { episode: "Week" } }, games: [game({ leagueId: "n" })], upNext: null });
  const m = lineup({ leagueId: "n", episode: 12, needs: [{ kind: "out", code: "O", name: "Jalen Hurts", lock: Date.parse(at(1)) }] });
  const c = the(make({ shows: [season], moves: [m], sports: sportsOf({ plays: new Map([["n", { league: NFL, events: [] }]]), matches: [say(raw("g", "NYJ", "NE", at(5)))] }) }), NEID);
  assert.equal(c.act.title, "Fix your Week 12 lineup");
});

test("a live page's fifth line has the soonest move of all, a show's or a sport's, and where it is", () => {
  const season = show("nfl", { show: { kind: "sport" }, games: [game({ leagueId: "n" })], upNext: null });
  const picks = lineup({ kind: "questions", text: "Make your picks", leagueId: "n", leagueName: "Week 10 picks", deadline: at(0, 22) });
  const s = sportsOf({ teams: [team("NE"), team("BOS", { league: "hockey/nhl" })], leagues: [nfl(), nfl({ league: "hockey/nhl", name: "NHL", weeks: [] })], plays: new Map([["n", { league: NFL, events: [] }]]), matches: [say(raw("g", "NYJ", "NE", at(5))), held(raw("b", "BOS", "NYR", at(0, 19), { league: "hockey/nhl" }))] });
  const go = (deadline) => make({ shows: [show("due", { games: [game()] }), season], moves: [picks, lineup({ deadline })], sports: s });
  const [a, b] = [go(at(1)), go(at(0, 21))];
  assert.equal(a.lead, "team:hockey/nhl:1");
  assert.deepEqual([lineOf(a, a.row[0]).kind, lineOf(a, a.row[0]).chan.id], ["sport", NEID]);
  assert.deepEqual([lineOf(b, b.row[0]).kind, lineOf(b, b.row[0]).w.id], ["due", "due"]);
});

test("each league in a line: its week's games past mine, the next week's once this one's done; a sport that plays daily, its next day; what's on, and its scores where they've been asked for", () => {
  const lines = (matches, o = {}) => make({ shows: [show("s")], sports: sportsOf({ matches, ...o }) }).leagues.map((l) => `${l.title}: ${l.line}`);
  const mine = say(raw("g", "NYJ", "NE", at(5)));
  assert.deepEqual(lines([mine, say(raw("a", "KC", "CHI", at(2))), say(raw("b", "DET", "KC", at(5)))]), ["NFL Week 11: 2 more games, from Thursday"]);
  assert.deepEqual(lines([mine, say(raw("a", "KC", "CHI", at(0, 20, 15)))]), ["NFL Week 10: 1 game, tonight at 8:15 PM"]);
  assert.deepEqual(lines([say(raw("g", "NYJ", "NE", at(0, 13), { score: [1, 2], final: true }))]), ["NFL Week 10: That’s the week"]);
  const nba = nfl({ league: "basketball/nba", name: "NBA", week: "Week 4", weeks: [] });
  const okc = team("OKC", { league: "basketball/nba" });
  const g = (id, when, o) => raw(id, "DAL", "OKC", when, { league: "basketball/nba", ...o });
  const daily = lines([say(g("a", at(1, 20))), say({ ...g("b", at(1, 21)), sides: raw("b", "KC", "CHI", at(1, 21)).sides }), say({ ...g("c", at(2)), sides: raw("c", "KC", "CHI", at(2)).sides })], { teams: [okc], leagues: [nba] });
  assert.deepEqual(daily, ["NBA: 1 more game, tomorrow at 9 PM"]);
  const h = make({ shows: [show("s")], sports: sportsOf({ matches: [held(raw("g", "NYJ", "NE", at(0, 18))), held(raw("a", "KC", "CHI", at(0, 18))), say(raw("b", "DET", "KC", at(0, 18), { score: [7, 3] }))] }) });
  assert.deepEqual([h.leagues[0].line, h.leagues[0].held, h.leagues[0].told.map((m) => m.id)], ["2 more on now", ["a"], ["b"]]);
  assert.deepEqual(lines([mine], { leagues: [nfl(), nba] }).length, 2);
  // Only my own game's still to come: what's on is all there is, not "more". One asked for as on, by the clock, that had ended stays, last.
  const late = make({ shows: [show("s")], sports: sportsOf({ matches: [mine, say(raw("a", "KC", "CHI", at(0, 17), { score: [1, 0], final: true })), say(raw("b", "DET", "KC", at(0, 18), { score: [7, 3] }))] }) }).leagues[0];
  assert.deepEqual([late.line, late.told.map((m) => m.id)], ["1 on now", ["b", "a"]]);
});

test("where a game is, and what a score was, in the sport's own words", () => {
  const c = (league, period, display, o = {}) => clockWords(league, { period, display, detail: null, half: false, ...o });
  assert.deepEqual([c(NFL, 5, "3:10"), c(NFL, 2, "0:00"), c(NFL, 2, "0:00", { half: true }), c("hockey/nhl", 4, "1:00"), c("basketball/nba", 3, "4:12")], ["3:10 left · overtime", "End of the 2nd", "Halftime", "1:00 left · overtime", "4:12 left · 3rd"]);
  assert.equal(c("baseball/mlb", 5, null, { detail: "Top 5th" }), "Top 5th");
  assert.deepEqual([scoredWords(NFL, 6), scoredWords(NFL, 3), scoredWords(NFL, 1), scoredWords("hockey/nhl", 1), scoredWords("basketball/nba", 2), scoredWords("baseball/mlb", 3)], ["Touchdown", "Field goal", null, "Goal", null, "3 runs score"]);
});

// ---- words

test("by when, and when", () => {
  assert.equal(byWords({ kind: "lineup", deadline: at(1) }, NOW), "by 8 PM tomorrow");
  assert.equal(byWords({ kind: "lineup", deadline: at(3) }, NOW), "by Friday, 8 PM");
  assert.equal(byWords({ kind: "draftTurn", deadline: null }, NOW), "now");
  assert.equal(byWords({ kind: "lineup", deadline: at(3), late: true }, NOW), "before you watch it");
  // Somebody new to pick doesn't lock: past its time we pick for you.
  assert.equal(byWords({ kind: "lineup", deadline: at(0, 20, 7) }, NOW), "locks in 35 minutes");
  assert.equal(byWords({ kind: "pickup", deadline: at(0, 20, 7) }, NOW), "by 8:07 PM tonight");
  assert.equal(when(at(0, 20, 7) && Date.parse(at(0, 20, 7)), NOW), "in 35 minutes");
  assert.deepEqual(startsIn(Date.parse(at(21, 21)), NOW), ["Starts in three weeks", "Tuesday, December 1 at 9 PM"]);
});

test("what someone said, cut after a whole word", () => {
  assert.equal(cutAt("Victor and his Fruitgate theory. He was right the whole time?", 44), "Victor and his Fruitgate theory. He was…");
  assert.equal(cutAt("Bye  Tomica.", 44), "Bye Tomica.");
  assert.equal(cutAt("NOOOOOOOOOOOOOOOOOOOOOOOOOOOOO", 10), "NOOOOOOOO…");
  assert.equal(cutAt("One thing, another", 11), "One thing…");
});

test("my place, as a sentence", () => {
  assert.equal(placeSentence({ rank: "2", chip: "2nd", fact: "7 points behind Riley" }), "You’re 2nd, 7 points behind Riley");
  assert.equal(placeSentence({ rank: "T1", chip: "Tied 1st", fact: "With Alex" }), "You’re tied 1st with Alex");
  assert.equal(placeSentence({ rank: "3", chip: "2 lives", fact: "Safe · one out each week" }), "2 lives, safe, one out each week");
  assert.equal(placeSentence({ rank: null, chip: null, fact: "" }), null);
});

test("my place, in every kind of game's own words (game/modules.ts leadWords)", () => {
  const says = (rank, chip, fact) => placeSentence({ rank, chip, fact });
  // Head to head: whoever's next is somebody's name, never small.
  assert.equal(says("T1", "Tied 1st", "Riley next"), "You’re tied 1st, Riley next");
  assert.equal(says("1", "1st", "Beat Sam in Ep 5 · Riley next"), "You’re 1st, beat Sam in Ep 5, Riley next");
  assert.equal(says("1", "Up 3", "Up 3 on Riley"), "Up 3 on Riley");
  // Couch teams, by the people on yours; a game in stages, its own place.
  assert.equal(says("1", "1st", "You and Jordan · 1.75 points ahead"), "You and Jordan are 1st, 1.75 points ahead");
  assert.equal(says("2", "2nd", "Overall · 4 points behind Jordan"), "You’re 2nd overall, 4 points behind Jordan");
  // Money, a streak shared.
  assert.equal(says("2", "2nd", "Worth $106 · $74 behind Riley"), "You’re 2nd, worth $106, $74 behind Riley");
  assert.equal(says("T1", "Tied 1st", "With Riley · 5 episodes survived"), "You’re tied 1st with Riley, 5 episodes survived");
  // How I stand first, then what's coming, where there's room for it.
  assert.equal(says("2", "2nd", "Ep 6 counts double · 4.5 behind Jordan"), "You’re 2nd, 4.5 behind Jordan, Ep 6 counts double");
  assert.equal(says("2", "2nd", "Finale next · 3 episodes won · Riley has 5"), "You’re 2nd, 3 episodes won, Riley has 5");
  assert.equal(says(null, null, "No points yet"), "No points yet");
});

test("names out of a hat are drawn, never drafted", () => {
  const soon = (kind) => ({ kind, at: null, waits: null, runBy: "Riley", startDue: false, late: null, needs: null });
  const act = (kind) => the(make({ shows: [show("a", { games: [game({ draftSoon: soon(kind) })] })] }), "a").act;
  assert.deepEqual([act("draw").title, act("draw").line], ["The draw", "Riley draws the teams"]);
  assert.deepEqual([act("auction").title, act("auction").line], ["The draft", "Riley starts it"]);
});

test("playing alone: the game's own number, never a place (lane 7 part 19)", () => {
  const alone = { leagueId: "l1", seasonId: "a", name: "Lineup League", rank: null, of: 1, chip: "24 points", fact: "Through Ep 5" };
  assert.equal(placeSentence(alone), "24 points, through Ep 5");
  const h = make({ shows: [show("a", { games: [game()] })], hub: { games: [alone] } });
  assert.deepEqual([the(h, "a").standing.place, the(h, "a").standing.fact], [null, "24 points, through Ep 5"]);
  // Its season just finished: nobody won, and the button says what it came to.
  const done = { ...alone, ended: true, won: false, winners: [{ userId: "alex", name: "Alex" }], chip: "119.5 points", fact: "76% of possible points", line: "119.5 points · 76% of possible points" };
  const s = show("a", { ...over, finishedAt: at(-1), games: [game()] });
  const c = the(make({ shows: [s], hub: { games: [done] } }), "a");
  assert.deepEqual([c.head, c.won, c.act.line], ["You finished it", false, "119.5 points, 76% of possible points"]);
  // Someone in it still has episodes to watch: whoever leads hasn't won.
  const waits = { ...done, of: 3, waiting: true, chip: "2nd", winners: [{ userId: "sam", name: "Sam" }], fact: "Sam leads · Riley still has to watch", line: "Sam leads · Riley still has to watch" };
  const y = the(make({ shows: [s], hub: { games: [waits] } }), "a");
  assert.deepEqual([y.head, y.act.line], ["You finished it", "Riley still has to watch"]);
});

test("while a watch along is going the bar is the way back in, and a move that's due is said under it", () => {
  const w = (o) => the(make({ shows: [show("s", { seenThrough: 7, latestAired: 8, games: [game()], ...o })] }), "s");
  const c = w({});
  assert.equal(nowOf(c.w), 8);
  const back = rejoinAct(c, 8, "Paused at 23:25");
  assert.deepEqual([back.act.title, back.act.line, back.act.due, back.act.kind, back.aside], ["Rejoin Episode 8", "Paused at 23:25", true, "watch", null]);
  assert.equal(back.act.seen, c.act.seen, "I've seen it stays beside it, as it was");
  const move = { title: "Pick who stays", line: "Pool Party, by Monday", due: true, href: "/x", kind: "move", soon: false, at: null };
  const both = rejoinAct({ ...c, act: move, also: c.act }, 8, "23:10");
  assert.deepEqual([both.act.title, both.act.line, both.act.kind, both.aside], ["Rejoin Episode 8", "23:10", "watch", move]);
  const casey = { id: "casey", name: "Casey", you: false };
  const live = rejoinAct({ ...c, act: { kind: "join", due: true, title: "Watch along", line: "Casey is in", href: "/x", faces: [casey] }, also: null }, 8, "23:10").act;
  assert.deepEqual([live.line, live.faces], ["23:10, Casey is in", [casey]], "who's in it is still said");
  // On air, the one that's on; on a show nobody follows here, none.
  assert.equal(nowOf(w({ seenThrough: 8, upNext: { number: 9, airAt: at(0, 19), runtimeMin: 90, live: true } }).w), 9);
  assert.equal(nowOf(the(make({ couchShows: [show("s")], people: [member("casey", { s: 7 })] }), "s").w), null);
});

test("whoever's in a planned night that's open is joined in that night, on its one clock", () => {
  const night = (o = {}) => ({ id: "p", couchId: "c", seasonId: "s", episode: 8, how: "start", startsAt: new Date(NOW + 5 * 60_000).toISOString(), people: [{ userId: "casey", name: "Casey", answer: "in" }], you: "invited", ...o });
  const line = (plans) => ((h) => lineOf(h, h.row[0]))(make({ shows: [show("s", { seenThrough: 7 })], people: [member("casey", { s: 7 })], hub: { games: [], watching: [{ userId: "casey", name: "Casey", what: "s · Ep 8", seasonId: "s" }] }, plans }));
  assert.deepEqual([line([night()]).kind, line([night()]).title, line([night()]).plan?.id], ["now", "Casey is in", "p"]);
  // Not open yet, another episode's, or one they haven't said yes to: they're on it by themselves.
  for (const o of [{ startsAt: new Date(NOW + 3 * 3_600_000).toISOString() }, { episode: 7 }, { people: [{ userId: "casey", name: "Casey", answer: "invited" }] }]) assert.equal(line([night(o)]).plan, null);
});
