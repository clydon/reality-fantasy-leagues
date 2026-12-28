// A party's night, kept (docs/PLAN-guests.md, "A night kept" and "The couch line"): what the phone writes down and for whom (src/lib/party.ts), what the server
// will take of it (src/lib/server/nights.ts), and what the party's page may ask of ours. No browser, no server, no database: scripts/dev-test/check-nights.js
// walks it on two phones and tries the routes. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { jsx: { runtime: "automatic" }, alias: { "@": path.join(ROOT, "src") } });

// A phone's storage, and a fetch that answers what it's told to.
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => void store.set(k, String(v)), removeItem: (k) => void store.delete(k) };
let asked = [];
let answer = () => ({ status: 200, body: {} });
globalThis.fetch = async (url, o = {}) => {
  asked.push({ url, method: o.method ?? "GET", as: o.headers?.["x-gys-as"], body: o.body ? JSON.parse(o.body) : null });
  const a = answer(url, o);
  if (!a) throw new TypeError("no signal");
  return { ok: a.status < 400, status: a.status, json: async () => a.body };
};
const party = jiti("../src/lib/party.ts");
const apart = jiti("../src/lib/apart.ts");
const { nightOf, ownPage } = jiti("../src/lib/server/nights.ts");
const { joiningOf } = jiti("../src/play/room/use-room.ts");
const { readMe, writeMe } = jiti("../src/play/keep.ts");

const NOW = Date.now();
const SAM = { id: "u-sam", name: "Sam", face: "fox.beanie.happy.smile", colour: "#5089c9" };
const RILEY = { id: "u-riley", name: "Riley", face: "owl.party.open.smile", colour: "#a76bb0" };
const night = (more = {}) => ({
  letters: "KQRM", started: NOW - 3_600_000, at: NOW - 1_000, event: "401873137", mode: "live", starts: NOW - 7_200_000, teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]], score: [24, 17], end: "final", played: true, right: 3, of: 7,
  best: { what: "There was a touchdown", said: "Yes", pc: 22, win: 71 },
  people: [{ name: "Mo", face: "bear.cap.calm.grin", colour: "#8db85e", points: 260, place: 1 }, { name: "Sam", face: "fox.beanie.happy.smile", colour: "#5089c9", points: 212, place: 2, you: true }],
  ...more,
});
const fresh = () => (store.clear(), (asked = []), (answer = () => ({ status: 200, body: { id: "n1", here: SAM, made: false } })));

// ---- left out of what a room keeps ----

test("Settings' switch, off: the room's told to leave this phone out, once, with nothing said of who or why; and it stands till an account that has it on is in", async () => {
  fresh();
  const { RoomLink } = jiti("../src/play/room/link.ts");
  const line = () => {
    const link = new RoomLink("http://rooms.test", "BCDF", { key: "k".repeat(24), name: "Sam", face: "", colour: "", auto: false });
    const sent = [];
    link.ws = { readyState: 1, send: (t) => t !== "?" && sent.push(JSON.parse(t)) };
    return { link, sent, hear: () => link.hear(JSON.stringify({ now: 1, all: true, me: "p1", who: [], meta: { code: "BCDF" } })) };
  };
  // On, or never touched, or nobody signed in: nothing's said, and there's nothing to tell them apart by.
  for (const fills of [undefined, null, true]) {
    apart.sayFills(fills);
    const a = line();
    a.hear();
    assert.deepEqual([apart.isApart(), a.sent], [false, []]);
  }
  party.writeHere(SAM);
  apart.sayFills(false);
  const b = line();
  b.hear();
  b.hear();
  assert.deepEqual(b.sent, [{ k: "apart" }], "once, however often the line's lost and found");
  // Signed out, it's still them; and a read that couldn't say leaves it as it was.
  party.writeHere(null);
  apart.sayFills(undefined);
  const c = line();
  c.hear();
  assert.deepEqual(c.sent, [{ k: "apart" }]);
  apart.sayFills(true);
  assert.equal(apart.isApart(), false);
  // Turned off on another phone, with the app not opened on this one: it's known as the game's asked about.
  answer = () => ({ status: 200, body: { games: [], fills: false } });
  assert.deepEqual(await party.readPartyGames(SAM, { league: "football/nfl", event: "401873137", at: 5, over: false }), []);
  assert.equal(apart.isApart(), true);
});

test("an emoji that's tapped says so, and one that's typed doesn't", () => {
  fresh();
  const { RoomLink } = jiti("../src/play/room/link.ts");
  const link = new RoomLink("http://rooms.test", "BCDF", { key: "k".repeat(24), name: "Sam", face: "", colour: "", auto: false });
  const sent = [];
  link.ws = { readyState: 1, send: (t) => t !== "?" && sent.push(JSON.parse(t)) };
  link.hear(JSON.stringify({ now: 1, all: true, me: "p1", who: [], meta: { code: "BCDF" } }));
  link.tap("🔥");
  link.say("🔥");
  clearTimeout(link.deaf);
  assert.deepEqual(sent, [{ k: "say", x: "🔥", tap: true }, { k: "say", x: "🔥" }]);
});

// ---- whose it is ----

test("nobody signed in: the night's nobody's, and nothing is ever sent of it by itself", async () => {
  fresh();
  const x = party.noteNight(night());
  assert.equal(x.for, null);
  assert.equal(party.isDue(x, SAM.id), false);
  // Sam signs in on the same phone afterwards: it isn't Sam's for that.
  party.writeHere(SAM);
  await party.sendWaiting(SAM.id);
  assert.equal(asked.length, 0);
  assert.equal(party.noteNight(night({ score: [27, 17] })).for, null, "nor as its table moves");
});
test("signed in, it's theirs, sent once, and again only if the table's moved", async () => {
  fresh();
  party.writeHere(SAM);
  party.noteNight(night());
  await party.sendWaiting(SAM.id);
  await party.sendWaiting(SAM.id);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].url, "/api/party/nights");
  assert.equal(asked[0].body.for, SAM.id);
  assert.ok(!asked[0].body.tap && !asked[0].body.make);
  const n = night();
  n.people[1].points = 252;
  party.noteNight(n);
  await party.sendWaiting(SAM.id);
  assert.equal(asked.length, 2);
});
test("somebody else signs in on that phone: Sam's night isn't theirs, and waits for Sam", async () => {
  fresh();
  answer = () => null;
  party.writeHere(SAM);
  party.noteNight(night());
  await party.sendWaiting(SAM.id);
  party.writeHere(null);
  party.writeHere(RILEY);
  asked = [];
  await party.sendWaiting(RILEY.id);
  assert.equal(asked.length, 0);
  answer = () => ({ status: 200, body: { id: "n1", here: SAM } });
  party.writeHere(SAM);
  await party.sendWaiting(SAM.id);
  assert.equal(asked.length, 1);
});
test("left before the end: as far as it got, sent once nobody's coming back to it; and the end of it's never written over by less", () => {
  fresh();
  party.writeHere(SAM);
  const x = party.noteNight(night({ end: "left" }));
  assert.equal(party.isDue(x, SAM.id), false, "still a night they could come back to");
  assert.equal(party.isDue(x, SAM.id, NOW + party.GONE_MS + 1_000), true);
  party.noteNight(night());
  assert.equal(party.noteNight(night({ end: "left" })).night.end, "final");
});
test("two rooms the same night are two nights; the same letters another week are another", () => {
  fresh();
  party.noteNight(night());
  party.noteNight(night({ letters: "BDFG" }));
  assert.equal(party.nights().length, 2);
  party.writeHere(SAM);
  assert.equal(party.noteNight(night({ started: NOW - 1_000 })).for, SAM.id, "a new night, not the old one's owner");
});
test("a night that's over and not kept is the way back to it from the door, for whoever could keep it", () => {
  fresh();
  assert.equal(party.lastNight(null), null);
  party.noteNight(night({ end: "left" }));
  assert.equal(party.lastNight(null), null, "not one that's still going");
  party.noteNight(night());
  assert.equal(party.lastNight(null).letters, "KQRM");
  assert.equal(party.lastNight(RILEY.id).letters, "KQRM", "nobody's, so Riley can say it was theirs");
  party.change("KQRM", { for: SAM.id });
  assert.equal(party.lastNight(RILEY.id), null, "Sam's isn't");
  party.change("KQRM", { saved: { id: "n1", sig: "x" } });
  assert.equal(party.lastNight(SAM.id), null, "nor one that's kept");
});
test("the server says they're signed out, or somebody else is in: the phone's word for who's here goes, and the night stays", async () => {
  for (const no of [{ status: 401, body: {} }, { status: 409, body: { why: "other" } }]) {
    fresh();
    answer = () => no;
    party.writeHere(SAM);
    party.noteNight(night());
    assert.deepEqual(await party.sendNight("KQRM"), { ok: false, why: "out" });
    assert.equal(party.readHere(), null);
    assert.equal(party.readNight("KQRM").for, SAM.id);
  }
});
test("Keep this night, tapped twice or in two tabs, says the same word both times: it's one account", async () => {
  fresh();
  answer = () => null;
  party.noteNight(night());
  const make = { name: "Quick Lake", face: "fox.beanie.happy.smile", colour: "#5089c9" };
  await party.sendNight("KQRM", { make });
  await party.sendNight("KQRM", { make });
  assert.match(asked[0].body.once, /^[0-9a-f]{36}$/);
  assert.equal(asked[0].body.once, asked[1].body.once);
  assert.equal(asked[0].body.for, null);
});

// ---- who you are ----

test("the party has whoever's signed in; a change to it is tonight's, theirs, and gone with them", () => {
  fresh();
  const guest = { name: "Gran", face: "cat.duck.shades.gum", colour: "#8db85e" };
  writeMe(guest);
  party.writeHere(SAM);
  assert.deepEqual(readMe(), { name: "Sam", face: "fox.beanie.happy.smile", colour: "#5089c9" });
  writeMe({ name: "Sammy", face: "tv.egg.happy.smile", colour: "#5089c9" });
  assert.equal(readMe().name, "Sammy");
  assert.equal(party.readTonight(SAM, NOW + 13 * 3_600_000), null, "tomorrow they're themselves");
  assert.equal(party.readTonight(RILEY), null, "nor is it anybody else's");
  party.writeHere(RILEY);
  assert.equal(readMe().name, "Riley");
  party.writeHere(null);
  assert.deepEqual(readMe(), guest, "and whoever had the phone before is as they were");
});
test("a room hears a name, a face and a colour, and never whose they are", () => {
  fresh();
  party.writeHere({ ...SAM });
  assert.deepEqual(Object.keys(joiningOf(readMe(), "k")).sort(), ["auto", "colour", "face", "key", "name"]);
  assert.ok(!JSON.stringify(joiningOf(readMe(), "k")).includes(SAM.id));
  // Nothing that speaks to a room has the phone's word for who's signed in, or your own games.
  for (const f of ["link.ts", "use-room.ts", "together.ts"]) assert.ok(!/lib\/party|couch-line|kept-night/.test(fs.readFileSync(path.join(ROOT, "src/play/room", f), "utf8")), f);
  for (const f of ["room/couch-line.tsx", "room/keep-line.tsx", "stand-ins/team-pictures.tsx", "team.tsx"]) assert.ok(!/\/link"|RoomLink|\.send\(/.test(fs.readFileSync(path.join(ROOT, "src/play", f), "utf8")), f);
  // A card has each team's id by now, for this phone to find a picture by: a room's told the names and the colours, as it always was.
  const { gameOf } = jiti("../src/play/board.ts");
  assert.deepEqual(gameOf({ event: "1", mode: "live", starts: 5, when: "", teams: [{ name: "Broncos", color: "#fc4c02", id: "7", abbr: "DEN" }, { name: "Raiders", color: null, id: "13", abbr: "LV" }] }).teams, [["Broncos", "fc4c02"], ["Raiders", ""]]);
});
test("your couch's pictures are asked for as you, and written down nowhere", async () => {
  fresh();
  answer = () => ({ status: 200, body: { pictures: { 7: "data:image/webp;base64,AA" } } });
  const was = JSON.stringify([...store]);
  assert.deepEqual(await party.readPartyPictures(SAM, "football/nfl", ["7", "13"]), { 7: "data:image/webp;base64,AA" });
  assert.deepEqual(asked.map((a) => [a.method, a.url, a.as]), [["GET", "/api/party/pictures?league=football%2Fnfl&team=7&team=13", SAM.id]]);
  assert.equal(JSON.stringify([...store]), was, "the next person on this phone isn't them");
  answer = () => ({ status: 401, body: {} });
  assert.equal(await party.readPartyPictures(SAM, "football/nfl", ["7"]), "out");
  answer = () => null;
  assert.equal(await party.readPartyPictures(SAM, "football/nfl", ["7"]), null, "no signal");
});
test("what's written there by anything else isn't somebody", () => {
  for (const x of ["{}", "null", "[]", "nonsense", JSON.stringify({ ...SAM, colour: "url(x)" }), JSON.stringify({ ...SAM, id: 7 })]) {
    fresh();
    store.set(party.HERE, x);
    assert.equal(party.readHere(), null, x);
  }
});

// ---- what the server takes ----

test("a night as it is goes in whole, and nothing else that came with it does", () => {
  const n = nightOf({ ...night(), talk: ["hello"], userId: "u-riley" }, NOW);
  assert.deepEqual(n, night());
});
test("a name can't be markup, a link, a slur or a page long: it's their color's instead", () => {
  for (const name of ["<b>hi</b>", "<script>x</script>", "javascript:x//", "evil.com", "@somebody", "Hitler", "", "   ", 7, null, "call 5550104477", "https://x.co"]) {
    const n = night();
    n.people[0].name = name;
    const got = nightOf(n, NOW).people[0].name;
    assert.equal(got, "Quick Sage", String(name));
  }
  const n = night();
  n.people[0].name = "A".repeat(400);
  assert.ok(nightOf(n, NOW).people[0].name.length <= 15);
});
test("nor a best answer: one that won't go is left out", () => {
  for (const best of [{ what: "see evil.com", said: "Yes", pc: 1, win: 1 }, { what: "k i l l y o u r s e l f", said: "Yes", pc: 1, win: 1 }, { what: "Fine", said: "Yes", pc: 400, win: 1 }, { what: "Fine", said: "Yes", pc: 4, win: -1 }, "x", []]) assert.equal(nightOf(night({ best }), NOW).best, null);
  assert.ok(nightOf(night({ best: { what: "x ".repeat(900), said: "y ".repeat(900), pc: 3, win: 4 } }), NOW).best.what.length <= 140);
});
test("numbers are what a night's can be, and a night that can't have been isn't one", () => {
  const p = night().people;
  const wrong = {
    "a score from nowhere": { score: [900, 0] }, "half a point": { score: [1.5, 0] }, "text for a score": { score: ["<b>", 0] }, "three teams": { teams: [["A1", ""], ["B1", ""], ["C1", ""]] },
    "a team that's markup": { teams: [["<b>x</b>", ""], ["Raiders", ""]] }, "a colour that isn't": { teams: [["Broncos", "red;}"], ["Raiders", ""]] },
    "next year": { started: NOW + 400 * 86_400_000 }, "last year": { started: NOW - 400 * 86_400_000 }, "ended before it began": { at: NOW - 40 * 3_600_000 }, "letters that aren't a party's": { letters: "AKRM" }, "small ones": { letters: "kqrm" },
    "more right than asked": { right: 9, of: 3 }, "nobody": { people: [] }, "nobody who's you": { people: [p[0]] }, "two of you": { people: [{ ...p[0], you: true }, p[1]] },
    "a hundred and one": { people: [p[1], ...Array.from({ length: 100 }, () => p[0])] }, "a million points": { people: [{ ...p[0], points: 1_000_000 }, p[1]] }, "points owed": { people: [{ ...p[0], points: -5 }, p[1]] }, "no place there is": { people: [{ ...p[0], place: 0 }, p[1]] },
    "an event that's a path": { event: "../../x" }, "an end there isn't": { end: "won" },
  };
  for (const [what, more] of Object.entries(wrong)) assert.equal(nightOf(night(more), NOW), null, what);
  for (const x of [null, 7, "x", [], {}]) assert.equal(nightOf(x, NOW), null);
  assert.ok(nightOf(night({ people: [p[1], ...Array.from({ length: 99 }, () => p[0])] }), NOW), "a hundred's fine");
  const odd = nightOf(night({ people: [{ ...p[0], face: "<svg>", colour: "url(evil)" }, p[1]] }), NOW).people[0];
  assert.ok(/^[a-z]+(\.[a-z]+){3}$/.test(odd.face) && /^#[0-9a-f]{6}$/.test(odd.colour));
  // One from a page when everybody was an animal: dealt a face, the same one each time.
  const was = (animal) => nightOf(night({ people: [{ ...p[0], face: undefined, animal }, p[1]] }), NOW).people[0].face;
  assert.match(was("polar-bear"), /^[a-z]+(\.[a-z]+){3}$/);
  assert.equal(was("polar-bear"), was("polar-bear"));
  assert.notEqual(was("polar-bear"), was("owl"));
});
test("only one of our own pages, in a browser, can send one", () => {
  const req = (h) => ({ headers: new Headers({ host: "www.gameyourshow.com", "content-type": "application/json", ...h }) });
  assert.ok(ownPage(req({ origin: "https://www.gameyourshow.com", "sec-fetch-site": "same-origin" })));
  for (const h of [{}, { origin: "null" }, { origin: "https://evil.com" }, { origin: "https://room.gameyourshow.com", "sec-fetch-site": "same-site" }, { origin: "https://www.gameyourshow.com", "sec-fetch-site": "cross-site" }, { origin: "https://www.gameyourshow.com", "content-type": "text/plain" }]) assert.ok(!ownPage(req(h)), JSON.stringify(h));
});

// ---- the podium ----

test("the same place is the same step and the same size, with a name each, however many have it", () => {
  const { standsOf } = jiti("../src/play/stands.ts");
  const of = (...places) => standsOf(places.map((place, i) => ({ who: `p${i}`, name: `P${i}`, you: i === 0, bank: 300 - i, place, right: 0, of: 0 })));
  const seen = ({ stands }) => stands.map((s) => s.row.who);
  const same = ({ stands }, ...who) => new Set(stands.filter((s) => who.includes(s.row.who)).map((s) => JSON.stringify([s.h, s.face, s.wide, s.first, s.alone, s.delay]))).size === 1;
  const plain = of(1, 2, 3, 4);
  assert.deepEqual([seen(plain), plain.stands.map((s) => s.face), plain.stands.map((s) => s.h)], [["p1", "p0", "p2"], [78, 124, 66], [46, 104, 22]], "nobody level: as it always was");
  assert.ok(plain.stands[1].alone && !plain.stands[0].alone);
  const two = of(1, 1, 3);
  assert.deepEqual(seen(two), ["p0", "p1", "p2"]);
  assert.ok(same(two, "p0", "p1") && two.stands.every((s) => !s.alone) && two.stands[2].h < two.stands[0].h);
  const three = of(1, 1, 1, 4);
  assert.ok(seen(three).length === 3 && same(three, "p0", "p1", "p2") && three.stands[0].face < two.stands[0].face, "three: the same, smaller");
  const second = of(1, 2, 2, 4);
  assert.deepEqual(seen(second), ["p1", "p0", "p2"]);
  assert.ok(same(second, "p1", "p2") && second.stands[1].alone);
  assert.ok(same(of(1, 2, 3, 3), "p2", "p3"), "and for third, both of them there");
  for (const n of [2, 3, 5]) assert.ok(same(of(...Array(n).fill(null)), "p0", "p1", "p2", "p3", "p4") && of(...Array(n).fill(null)).stands.length === n, `${n}, all level`);
  const crowd = of(...Array(9).fill(1), 10);
  assert.ok(crowd.stands.length === 4 && crowd.more === 5 && same(crowd, "p0", "p1", "p2", "p3") && seen(crowd).includes("p0"), "more than there's room for: how many, and you among them");
  assert.deepEqual(seen(of(1, 2, null, null)), ["p1", "p0"], "whoever only watched isn't on it");
});

// ---- what it can reach, and who reads it ----

const files = (dir) => fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map((f) => path.join(dir, String(f)).replace(/\\/g, "/")).filter((f) => /\.(ts|tsx|js)$/.test(f));
test("the party's page may reach one folder of ours, by the server's own rule, and there are five things in it", () => {
  const rule = /Content-Security-Policy "([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, "scripts/server/Caddyfile"), "utf8"))[1];
  const connect = /connect-src ([^;]+)/.exec(rule)[1].split(" ");
  assert.deepEqual(connect.filter((x) => /www\.gameyourshow|^\/|self|\*/.test(x)), ["https://www.gameyourshow.com/api/party/"]);
  assert.deepEqual(files("src/app/api/party").sort(), ["src/app/api/party/games/route.ts", "src/app/api/party/gifs/route.ts", "src/app/api/party/nights/route.ts", "src/app/api/party/pictures/route.ts", "src/app/api/party/shows/route.ts"]);
  // (The one of them that anybody may ask knows nobody: it reads no session, and it isn't told who's asking.)
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, "src/app/api/party/shows/route.ts"), "utf8"), /[sS]ession\(|auth-helpers|req\b/);
});
test("nothing the party's made of asks our server for anything else", () => {
  for (const f of [...files("src/play"), "src/lib/party.ts"]) for (const m of fs.readFileSync(path.join(ROOT, f), "utf8").matchAll(/\/api\/([\w-]+)/g)) assert.ok(m[1] === "party" && f === "src/lib/party.ts", `${f} names /api/${m[1]}`);
});
test("kept nights are read by the one place that's yours alone, and counted by nothing", () => {
  assert.deepEqual(files("src").filter((f) => /kept_nights/.test(fs.readFileSync(path.join(ROOT, f), "utf8"))), ["src/lib/server/nights.ts"]);
  const who = files("src").filter((f) => /server\/nights"/.test(fs.readFileSync(path.join(ROOT, f), "utf8"))).sort();
  assert.deepEqual(who, ["src/app/api/me/parties/route.ts", "src/app/api/party/nights/route.ts", "src/new/party/data.ts"]);
  const sql = fs.readFileSync(path.join(ROOT, "src/lib/server/nights.ts"), "utf8");
  for (const m of sql.matchAll(/(?:FROM|UPDATE) kept_nights[^"]*/g)) assert.match(m[0], /user_id = \$1|WHERE id = \$1/, m[0]);
});
