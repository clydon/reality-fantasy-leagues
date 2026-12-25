// Who's won's pages as they're drawn (src/new/won/), on nineteen made-up couches (src/new/dev/whos-won/world.ts), with no browser: what's lit under each face
// is the number under it, everybody's wins come to the games there were once what's said beside them is counted, a row is read as a sentence, and nothing on a
// couch where somebody's behind says so. How it looks, and tapping through it: scripts/dev-test/whos-won-looks.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const { draw } = require("./helpers/draw.js");

const AT = "2026-12-24T20:00:00Z";
const page = (c, at = "all") => draw("src/new/dev/whos-won/still.tsx", "Still", { c, at }, { at: AT, address: "/home?page=won" });
const CASES = ["five", "two", "three", "six", "sports", "tie", "level", "left", "guest", "bots", "behind", "team", "one", "all", "long"];
/** The scoreboard as its faces and its rows: [{ who, n }], [[{ place, won }, ...], ...], a row's cells in the faces' order. */
function board(html) {
  const heads = [...html.matchAll(/data-across="([^"]+)"[\s\S]*?data-across-n="?[^>]*>(\d+)</g)].map((m) => ({ who: m[1], n: Number(m[2]) }));
  const rows = html.split("data-game-row=").slice(1).map((r) => [...r.split(/<\/a>/)[0].matchAll(/data-place="(\d*)"( data-won="true")?/g)].map((m) => ({ place: m[1], won: !!m[2] })));
  return { heads, rows };
}

test("the number under a face is the squares under it, on every couch", () => {
  for (const c of CASES) {
    const { heads, rows } = board(page(c).html);
    assert.ok(heads.length > 1 || c === "bots", `${c}: its people`);
    for (const r of rows) assert.equal(r.length, heads.length, `${c}: a cell each`);
    assert.deepEqual(heads.map((_, i) => rows.filter((r) => r[i].won).length), heads.map((h) => h.n), c);
  }
});

test("a season's one-week games are a row with a count of their own, and light nothing", () => {
  const { html, text } = page("sports");
  assert.match(text, /Weekly Pick’em of 17 weeks 4 won 6 won/);
  assert.equal((html.split("data-run-row=")[1].split("</button>")[0].match(/data-won/g) ?? []).length, 0);
  assert.match(page("weeks").text, /Riley has won the most 6 of 17 weeks\. You’ve won 4\. One was shared\. Weeks won You 4 Riley 6/, "unless they're all there is");
});

test("a row is read as a sentence, and what a cell can't say is said", () => {
  const labels = (c) => page(c).labels;
  assert.ok(labels("five").includes("Couch Cup, Survivor 51: Riley 1st, Sam 2nd, you 3rd, Casey 4th, Jordan 5th"));
  assert.ok(labels("tie").includes("Couch Cup, Survivor 51: you and Riley tied 1st, Sam 3rd, Casey 4th, Jordan 5th"));
  assert.ok(labels("sports").some((l) => /^Weekly Pick’em, NFL 2026, 17 weeks: you won 4, Riley won 6/.test(l)));
  assert.match(page("left").text, /Outlast Dana won/);
  assert.match(page("left").text, /Dana, who’s left, won one\./);
  // Theo's only in the one game with them ("Just this game"): there by name, with no column, and he hasn't left.
  assert.match(page("guest").text, /Riley has won the most 4 of 7 games\. You’ve won one\. Theo won one\./);
  assert.match(page("guest").text, /Round Table Theo won/);
  assert.doesNotMatch(page("guest").text, /left/);
  assert.doesNotMatch(page("guest").html, /data-across="Theo"/);
  assert.match(page("guest", "t4").text, /^Theo won Round Table by 3 points/);
  assert.match(page("bots").text, /Shared with Ada/);
  assert.match(page("team").text, /You, Sam and Riley have won the most 1 each, of 4 games\. One was a team’s\. You played one together\. Nobody scored in one\./);
});

test("behind on a season: it's as every season that's still on is, and nothing says there's more", () => {
  const { text } = page("behind");
  assert.match(text, /Survivor 51 After Episode 9, Riley’s ahead in Couch Cup and Alex in Outlast/);
  assert.doesNotMatch(text, /Jordan won|by 4 points|life left|haven’t|hidden|catch up|spoil|as far as/i);
});

test("nothing finished, and nothing at all", () => {
  assert.match(page("none").text, /^Nobody’s won one yet Riley’s ahead in 2 of 3 so far\. Ahead in You 1 Riley 2/);
  assert.equal(page("empty").text, "Nobody’s won one yet Finish a game with somebody, and who won it is kept here.");
});

test("you and somebody: a row lit from the side of whoever beat the other, as many as the score", () => {
  for (const [c, them] of [["five", "riley"], ["five", "sam"], ["tie", "riley"], ["six", "morgan"]]) {
    const { html } = page(c, them);
    const [, you, their] = /data-face-off="(\d+)-(\d+)"/.exec(html).map(Number);
    assert.deepEqual([you, their], ["you", "them"].map((k) => (html.match(new RegExp(`data-beat="${k}"`, "g")) ?? []).length), `${c}, ${them}`);
  }
  assert.match(page("weeks", "riley").text, /You 4 6 Riley Riley’s won more than you 4 Weekly Pick’em NFL 2026, weeks won 6/, "only weeks between you: how many each has won");
});

test("your record, and a season's own page", () => {
  assert.match(page("five", "you").text, /^You’ve won 2 of 7 You finish about 2nd on average \(2\.1\)\. Where you came 3rd of 5 Couch Cup Survivor 51 Riley won/);
  assert.match(page("none", "you").text, /^No games won yet On now/);
  const s51 = page("five", "s51");
  assert.equal((s51.html.match(/data-result=/g) ?? []).length, 2);
  assert.match(s51.text, /Riley won again Couch Cup by 4 points 2nd 3rd 4th 5th Play it again on Survivor 52 Jordan won Outlast with 1 life left/);
  assert.match(page("sports", "nfl").text, /Riley won the most Weekly Pick’em, 6 of 17 weeks Not counted in the games won/);
});

// Two more screens say how many you've won: Tonight, once a season's over, and the reveal's last slide. Never a second number for the page's.
test("Tonight's line at a season's end is Who's won's own count, and says none till that's here", () => {
  const finals = [
    { leagueId: "a", name: "Couch Cup", won: true, words: "Won Couch Cup by 4 points" },
    { leagueId: "b", name: "Outlast", won: false, words: "3rd in Outlast" },
    { leagueId: "c", name: "Pool Party", won: true, words: "Won Pool Party together" },
  ];
  const line = (wins, xs = finals) => draw("src/new/show/tonight/parts.tsx", "FinalsLine", { lab: { finals: xs, wins }, seasonId: "s51" }, { at: AT, address: "/show/s51/tonight" }).text;
  assert.match(line({ won: 1, of: 4 }), /^You won 1 of your 4 games Won Couch Cup by 4 points · Won Pool Party together · 3rd in Outlast · and 1 more$/);
  assert.match(line({ won: 0, of: 3 }), /^Your 3 games are final /);
  assert.match(line(null), /^Your games are final /);
  assert.match(line({ won: 1, of: 1 }, finals.slice(0, 1)), /^You won your game /);
  assert.match(line(null, finals.slice(0, 1)), /^Your game is final /);
});

test("the reveal's last slide says which games it counts, and one you all won together isn't a win over the rest", () => {
  const p = (leagueId, name, place, o = {}) => ({
    leagueId, name, place, unit: "points", each: "episode", ahead: null, h2h: null, together: null, story: null, seats: [], ep: (n) => `Ep ${n}`,
    top: [{ id: "me", name: "Alex", place, total: 10, you: true }, { id: "r", name: "Riley", place: place === 1 ? 2 : 1, total: 9, you: false }],
    you: { place, tied: false, total: 10 }, mine: place === 1, winners: [place === 1 ? "You" : "Riley"], ...o,
  });
  const slide = (podiums) => draw("src/new/show/reveal-slides.tsx", "YourSeasonSlide", { podiums, ended: "Ep 13" }, { at: AT, address: "/show/s51/tonight" }).text;
  const together = p("c", "Pool Party", 1, { mine: false, together: { title: "The couch won", line: "1 life left", won: true } });
  assert.match(slide([p("a", "Couch Cup", 1), p("b", "Outlast", 3), together]), /^Your games that ended with Ep 13 You won 1 of 3 Couch Cup /);
  assert.match(slide([p("a", "Couch Cup", 2), together]), /^Your games that ended with Ep 13 How they ended Couch Cup /);
});
