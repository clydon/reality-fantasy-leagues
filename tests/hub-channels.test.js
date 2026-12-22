// Channels, the hub's model (src/lib/hub/channels.ts; the rules: docs/design-round/hub-channels.md): which channel it opens on, the row's
// order and that it holds still, one yellow a screen, where everyone is at 3, 6 and 12, the fifth line's order, and that nothing past my
// mark is ever more than who and how many. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { hubOf, stopsOf, lineOf, lifeOf, canAsk, canWrite, questionsFor, steady, placeSentence } = jiti("../src/lib/hub/channels.ts");
const { byWords, when, startsIn } = jiti("../src/lib/hub/words.ts");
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
const make = ({ shows = [], couchShows = [], moves = [], plans = [], people = [], hub, now = NOW, games = [] }) => {
  const couch = { id: "c", name: "Couch", members: [member("alex"), ...people], games, seasons: [] };
  return hubOf({ user: { id: "alex", name: "Alex" }, couches: [couch], shows, couchShows, moves, plans }, couch, hub, now);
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
  assert.deepEqual([wait.act.kind, wait.act.due, wait.act.title, wait.act.line], ["watch", false, "Watch Episode 8", "Your results are in, then 1 move"]);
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
  assert.equal(two.act.line, "Lineup League, then 1 more");
  assert.equal(the(make({ shows: [s], moves: [lineup()] }), "s").act.line, "Lineup League, before it airs");
  assert.equal(the(make({ shows: [s], moves: [lineup({ deadline: at(0, 20, 10) })] }), "s").act.line, "Lineup League, locks in 40 minutes");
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
  assert.equal(talk.tag, "Ep 50 out");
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
  assert.deepEqual(stops(6, { a: 6, b: 5, c: 4, d: 7, e: 7 }), ["2: 2 behind", "2: You and A 6", "2: 2 ahead"]);
  assert.deepEqual(stops(6, { a: 6, b: 5, c: 6, d: 6, e: 6 }), ["1: B 5", "5: You and 4 6"]);
  const twelve = Object.fromEntries("abcdefghijk".split("").map((x, i) => [x, i < 6 ? 7 : i < 9 ? 3 : 5]));
  assert.deepEqual(stops(5, twelve), ["3: 3 behind", "3: You and 2 5", "6: 6 ahead"]);
});

test("whoever's in the one that's on stands on it", () => {
  const o = { latestAired: 8, upNext: { number: 8, airAt: at(0, 19), runtimeMin: 90, live: true }, hub: { games: [], watching: [{ userId: "casey", name: "Casey", what: "s · Ep 8", seasonId: "s" }] } };
  assert.deepEqual(stops(7, { riley: 7, casey: 7 }, o), ["2: You, Riley 7", "1: Casey 8"]);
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
  const waits = [{ userId: "riley", seasonId: "s", episode: 7, n: 2 }];
  const word = line({ hub: talk([bit("casey", "s", 6, { gif: "gasp", hours: 1 }), bit("casey", "s", 6, { text: "What a merge" })], waits) });
  assert.deepEqual([word.kind, word.title, word.under], ["said", "Casey: What a merge", "Episode 6"]);
  const gif = line({ hub: talk([bit("casey", "s", 6, { gif: "gasp" })], waits) });
  assert.deepEqual([gif.title, gif.under, gif.said.gif.title], ["Casey sent a GIF", "Episode 6", "gasp"]);
  const ahead = line({ hub: talk([], waits) });
  assert.deepEqual([ahead.kind, ahead.title, ahead.under], ["ahead", "Riley sent 2 things", "Watch Episode 7 to see them"]);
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
  assert.deepEqual(life.ask.map((n) => `${n.p.name} ${n.w.id}`), ["Riley t", "Casey s"]);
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

test("a sport's due move has no channel yet: it's said on the first one", () => {
  const nfl = show("nfl", { show: { kind: "sport" }, games: [game({ leagueId: "n" })], upNext: null });
  const h = make({ shows: [show("s"), nfl], moves: [lineup({ kind: "questions", text: "Make your picks", leagueId: "n", leagueName: "Week 10 picks", deadline: at(0, 22) })] });
  assert.deepEqual(order(h), ["s"]);
  const l = lineOf(h, h.row[0]);
  assert.deepEqual([l.kind, l.title, l.under], ["sport", "Make your picks", "Week 10 picks, by 10 PM tonight"]);
  assert.equal(h.dueCount, 1);
});

// ---- words

test("by when, and when", () => {
  assert.equal(byWords({ kind: "lineup", deadline: at(1) }, NOW), "by 8 PM tomorrow");
  assert.equal(byWords({ kind: "lineup", deadline: at(3) }, NOW), "by Friday, 8 PM");
  assert.equal(byWords({ kind: "draftTurn", deadline: null }, NOW), "now");
  assert.equal(byWords({ kind: "lineup", deadline: at(3), late: true }, NOW), "before you watch it");
  assert.equal(when(at(0, 20, 7) && Date.parse(at(0, 20, 7)), NOW), "in 35 minutes");
  assert.deepEqual(startsIn(Date.parse(at(21, 21)), NOW), ["Starts in three weeks", "Tuesday, December 1 at 9 PM"]);
});

test("my place, as a sentence", () => {
  assert.equal(placeSentence({ rank: "2", chip: "2nd", fact: "7 points behind Riley" }), "You’re 2nd, 7 points behind Riley");
  assert.equal(placeSentence({ rank: "T1", chip: "Tied 1st", fact: "With Alex" }), "You’re tied 1st with Alex");
  assert.equal(placeSentence({ rank: "3", chip: "2 lives", fact: "Safe · one out each week" }), "2 lives, safe, one out each week");
  assert.equal(placeSentence({ rank: null, chip: null, fact: "" }), null);
});
