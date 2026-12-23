// The small print (src/lib/small-print.json; welcome/about.tsx; the user, 2026-12-23: "subtle... friendly non off-putting"): it says what's so,
// in one place, and only where it's so. How it looks and fits: scripts/dev-test/check-small-print.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const SMALL = require("../src/lib/small-print.json");

const src = (f) => fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8");
const ABOUT = src("new/welcome/about.tsx");
const LIVE = src("new/welcome/landing.tsx");
const PLAY = src("play/door.tsx");

test("each short line is one string, in one place", () => {
  const files = fs.readdirSync(path.join(__dirname, "..", "src"), { recursive: true }).filter((f) => /\.(tsx?|js|html)$/.test(f));
  for (const line of [SMALL.fun, SMALL.ai, SMALL.apart]) for (const f of files) assert.ok(!src(f).includes(line), `${f} has its own copy of "${line}"`);
});

test("the AI's line is on the pages about shows, and not on /play, where nothing is AI's", () => {
  assert.match(ABOUT, /SMALL\.ai/);
  assert.match(LIVE, /SMALL\.ai/);
  assert.match(PLAY, /SMALL\.apartPlay/);
  assert.doesNotMatch(PLAY, /SMALL\.ai\b/);
});

test("the short line leads to the plain one", () => {
  assert.match(ABOUT, /AI can get things wrong/);
  assert.match(ABOUT, /settle\s+it by hand/);
  for (const page of [LIVE, PLAY]) assert.match(page, /about/i);
});

test("TMDB's notice is word for word, with its logo, and TVmaze, KLIPY and Reddit have their links", () => {
  assert.match(ABOUT, /This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB\./);
  assert.match(ABOUT, /src=\{TMDB_LOGO\}/);
  for (const site of ["www.tvmaze.com", "klipy.com", "www.reddit.com", "www.espn.com", "commons.wikimedia.org"]) assert.ok(ABOUT.includes(`https://${site}`), site);
});

test("no promise the site can't keep, no apology, nobody's own address", () => {
  const words = [ABOUT, ...Object.values(SMALL)].join(" ");
  assert.doesNotMatch(words, /free forever|always free|\bbeta\b|\bsorry\b/i);
  assert.ok(SMALL.address === null || /@gameyourshow\.com$/.test(SMALL.address));
});
