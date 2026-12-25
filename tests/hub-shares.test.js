// How the hub's stage is shared out (src/new/hub/channels/shares.ts): a name, "Go to show" under it, a sport's marks or games, and the words at its foot, none of them
// ever over another, on any phone. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { shares, named, stopsShort, tallOf, underOf, underDoor, marksIn, bandsIn, bandName } = jiti("../src/new/hub/channels/shares.ts");

const phone = (w, h, notch = 0) => ({ w, h, notch });
/** A show's channel: `under`: what's under the line that says how it stands. */
const show = (name, { head = "Episode 8, tomorrow at 8 PM", under = "You’re 2nd, 7 points behind Riley", won = false, live = false, games = [], ...w } = {}) => ({ kind: "show", head, under, won, live, act: won ? { kind: "end" } : { kind: "move" }, w: { name, full: `${name} 5`, old: false, games, ...w } });
const HOW = [null, "You’re 2nd, 7 points behind Riley", "Lineup League: you’re 4th, 0.5 points behind Jordan in 3rd"];
const NAMES = ["ER", "Survivor", "Below Deck", "The Traitors", "The Amazing Race", "The Traitors Australia", "Dancing with the Stars", "The Real Housewives of Beverly Hills", "RuPaul's Drag Race All Stars"];
const side = (name) => ({ name });
const team = (away, home) => ({ kind: "team", name: away, head: "On now", under: null, match: { away: side(away), home: side(home) } });
const TEAMS = [team("Patriots", "Jets"), team("Jets", "Bills"), team("Commanders", "Buccaneers"), team("Timberwolves", "Trail Blazers"), { kind: "team", name: "Golden Knights", head: "", under: null, match: null }];
const league = (name, n = 3) => ({ kind: "league", name, head: "7 games on now", under: "5 more games, from 4:05 PM", held: [1], games: Array.from({ length: n }, (_, id) => ({ id })) });
/** Every phone there is, near enough: its width, how tall its browser leaves it, and what its notch takes. */
const PHONES = [320, 360, 375, 390, 393, 412, 430, 440, 480, 599].flatMap((w) => Array.from({ length: 55 }, (_, k) => 553 + k * 7).flatMap((h) => [phone(w, h), ...(h >= 667 ? [phone(w, h, 20)] : []), ...(h >= 800 ? [phone(w, h, 59)] : [])]));

test("on a phone with the height for it, a name is the size it always was", () => {
  for (const p of [phone(390, 844), phone(412, 830), phone(393, 852, 59), phone(412, 785)]) {
    assert.deepEqual(named(show("Survivor"), p), { the: null, lines: ["Survivor"], max: 118 });
    assert.deepEqual(named(show("The Traitors Australia"), p), { the: "The", lines: ["Traitors", "Australia"], max: 84 });
    assert.deepEqual(named(show("Survivor", { full: "Survivor 28", old: true }), p), { the: null, lines: ["Survivor 28"], max: 64 });
    assert.equal(named(TEAMS[0], p).max, 64);
  }
  assert.equal(shares("show", phone(390, 844)).name, 88);
});

test("a team's name on its half of a band is whole on every phone, and never too small to read", () => {
  for (const p of PHONES)
    for (const name of ["Jets", "Eagles", "Commanders", "Buccaneers", "Timberwolves", "Diamondbacks", "Trail Blazers", "Golden Knights"]) {
      const px = bandName(name, p);
      assert.ok(px >= 11 && px <= 24, `${name} at ${p.w}: ${px} px`);
      assert.ok(name.length * 0.47 * px <= (p.w - 32 - 128) / 2, `${name} at ${p.w}: past its half`);
    }
  // At the user's own width, and on a small phone.
  assert.deepEqual(["Texans", "Commanders"].map((n) => bandName(n, phone(412, 760))), [24, 24]);
  assert.deepEqual(["Texans", "Commanders"].map((n) => bandName(n, phone(360, 640))), [24, 21]);
});

test("whatever the phone, the name and what's said, its button stands clear of the words", () => {
  const shows = [...NAMES.flatMap((n) => HOW.map((under) => show(n, { under }))), show("Survivor", { won: true }), show("Survivor", { head: "Ep 8", live: true }), show("Survivor", { head: "Episode 11, Wednesday at 10:30 PM" }), show("x", { full: "Dancing with the Stars 12", old: true })];
  for (const p of PHONES)
    for (const c of [...shows, ...TEAMS]) {
      const { name, gap, clear, words } = shares(c, p);
      const n = named(c, p);
      const at = `${n.lines.join(" / ")} at ${p.w} by ${p.h}, notch ${p.notch}`;
      const under = name + tallOf(n, p) + gap + 38 + clear;
      assert.ok(under <= words + 1, `${at}: its button and what's clear under it end at ${under}, the words begin at ${words}`);
      assert.ok(n.max >= 18, `${at}: ${n.max} px`);
    }
});

test("one line is kept under a show I play on for how my game stands, before it's known", () => {
  const p = phone(390, 664);
  assert.equal(underOf(show("Survivor", { under: null, games: [{}] }), p), 1);
  assert.equal(underOf(show("Survivor", { under: null }), p), 0);
  assert.equal(underOf(show("Survivor", { under: HOW[2] }), p), 2);
  assert.ok(named(show("The Traitors", { under: null }), p).max > named(show("The Traitors"), p).max, "with nothing there, the name has its room");
});

test("where two lines would have to be small, a name's on one if that's larger", () => {
  const p = phone(390, 664);
  assert.deepEqual(named(show("The Amazing Race"), p), { the: "The", lines: ["Amazing Race"], max: 60 });
  // With two lines under what it says there's less still, and its "The" comes down beside it.
  assert.deepEqual(named(show("The Amazing Race", { under: HOW[2] }), p).lines, ["The Amazing Race"]);
  assert.deepEqual(named(show("Dancing with the Stars"), p).lines, ["Dancing with", "the Stars"]);
  assert.ok(named(show("Survivor"), p).max > 80);
});

test("a person stands in front of a name only where it goes on past them", () => {
  const ends = (under, p) => stopsShort(named(show("Survivor", { under }), p), p);
  // On a tall phone, whatever's said; on an iPhone in Safari with a line under it; on that phone with two, and on the smallest, it's too small.
  for (const under of HOW) assert.equal(ends(under, phone(390, 844)), false);
  assert.deepEqual([ends(HOW[1], phone(390, 664)), ends(HOW[2], phone(390, 664)), ends(HOW[2], phone(320, 568))], [false, true, true]);
  assert.equal(stopsShort(named(show("ER"), phone(390, 844)), phone(390, 844)), false, "a name that's short by its letters is as it always was");
});

test("two teams' marks are between the button and the number, or small on the button's line", () => {
  let [large, small] = [0, 0];
  for (const p of PHONES)
    for (const c of TEAMS) {
      const room = underDoor(c, p);
      const m = marksIn(room);
      if (!m) {
        small++;
        continue;
      }
      large++;
      // The tallest of them fills 0.79 of its square: it may come a little under the button, or the number, and no more.
      const [top, end] = [m.y - m.size * 0.395, m.y + m.size * 0.395];
      assert.ok(top >= room.from - 22 && end <= room.to + 22, `${c.name} at ${p.w} by ${p.h}: ${top} to ${end} in ${room.from} to ${room.to}`);
    }
  assert.ok(large > 100 && small > 100);
  assert.ok(marksIn(underDoor(TEAMS[0], phone(412, 830))).size > 210);
  assert.equal(marksIn(underDoor(TEAMS[0], phone(390, 664))), null);
});

test("a league's games are whole under its button, and clear of the words", () => {
  for (const p of PHONES.filter((p) => p.h >= 640))
    for (const c of [league("NFL"), league("NHL", 2), league("Premier League")]) {
      const room = underDoor(c, p);
      const { n, h, top } = bandsIn(room);
      assert.ok(h >= (n > 1 ? 44 : 32) && top(0) >= room.from && top(n - 1) + h <= room.to + 1, `${c.name} at ${p.w} by ${p.h}, notch ${p.notch}: ${n} of ${h}, ${top(0)} to ${top(n - 1) + h}, in ${room.from} to ${room.to}`);
    }
  assert.equal(bandsIn(underDoor(league("NFL"), phone(390, 844))).n, 3);
  assert.equal(bandsIn(underDoor(league("NFL"), phone(390, 664))).n, 2);
});
