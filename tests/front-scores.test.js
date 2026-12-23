// "Every moment scores itself" on the front page (src/front2/yours/scores.js): its points are the shows' own rulebooks', not made up for the page.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");
const ROOT = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { pageCtx } = jiti("../src/lib/game/capability-rows.ts");
const { points: FOOTBALL } = require("../src/lib/sports/defaults/football.json").scoring;
const LADDER = fs.readFileSync(path.join(ROOT, "src/lib/game/formats/rulebook-scores.js"), "utf8");

const m = { exports: {} };
const js = esbuild.buildSync({ entryPoints: [path.join(ROOT, "src/front2/yours/scores.js")], bundle: true, write: false, format: "cjs", platform: "node" }).outputFiles[0].text;
const page = { matchMedia: () => ({ matches: false }), location: { hash: "" }, document: { readyState: "loading" }, addEventListener() {}, innerWidth: 390, innerHeight: 844 };
new Function("module", "exports", ...Object.keys(page), js)(m, m.exports, ...Object.values(page));
const { BOOKS, points } = m.exports;
const of = (key, words) => BOOKS[key].find((r) => r[1] === words)?.[0];

const book = (show, rulebook) => Object.fromEntries(pageCtx({ show, season: 9, rulebook }).moments.map((x) => [x.label, typeof x.defaultPoints === "object" ? x.defaultPoints.exclusive : x.defaultPoints]));

test("Survivor's, Below Deck's, The Challenge's and The Amazing Race's are the app's own", () => {
  const C = book("The Challenge", "challenge");
  for (const [words, label] of [["Wins an elimination", "Won the Elimination"], ["Wins the daily", "Won the Daily challenge"], ["Nominated, and survives", "Nominated for elimination and survived"], ["Sent home", "Eliminated"]]) assert.equal(of("challenge", words), C[label], words);
  const A = book("The Amazing Race", "amazingRace");
  for (const [words, label] of [["First to the mat", "First in the Pit Stop"], ["Wins the Roadblock", "Won the Roadblock"], ["Plays a U-Turn", "Played a U-Turn"], ["Last to the mat", "Last in the Pit Stop"]]) assert.equal(of("amazingrace", words), A[label], words);
  const S = book("Survivor", "survivor");
  for (const [words, label] of [["Wins immunity", "Won the Immunity challenge"], ["Gets an idol", "Got an idol or advantage"], ["Survives the vote", "Received votes at Tribal Council and survived"], ["Voted out", "Voted out"]]) assert.equal(of("survivor", words), S[label], words);
  const B = book("Below Deck", "belowDeck");
  for (const [words, label] of [["Praised by the captain", "Praised by the captain"], ["A tip over $20,000", "A charter tip over $20K"], ["Cries on camera", "Cries on camera"], ["Called to the captain’s office", "Called to the captain's office"]]) assert.equal(of("belowdeck", words), B[label], words);
});

test("football's are its own defaults", () => {
  for (const [words, k] of [["A touchdown", "RTD"], ["A field goal from 50", "FGM50"], ["Picks off a pass", "DSTINT"], ["Loses a fumble", "FUML"]]) assert.equal(of("nfl", words), FOOTBALL[k], words);
});

test("the researched ones stand on the ladder: a rung, and more for what's rare", () => {
  const rung = Object.fromEntries([...LADDER.matchAll(/\{ id: '(\w+)', points: (-?[\d.]+)/g)].map((x) => [x[1], Number(x[2])]));
  const rare = Object.fromEntries([...LADDER.matchAll(/\{ id: '(\w+)', bump: ([\d.]+)/g)].map((x) => [x[1], Number(x[2])]));
  // As each season's research put it (the library's season.json, December 2026).
  const SAID = {
    bigbrother: { "Head of Household": ["wonAlone"], "Wins the veto": ["earned"], "Put on the block": ["slip"], Evicted: ["out"] },
    dwts: { "A perfect score": ["earned", "someEpisodes"], "Top of the board": ["earned"], "A standing ovation": ["edge"], "Misses a step": ["slip"] },
    bakeoff: { "Star Baker": ["wonAlone"], "A Hollywood handshake": ["earned", "someEpisodes"], "Wins the technical": ["earned"], "A soggy bottom": ["slip"] },
    dragrace: { "Wins the lip sync": ["wonAlone"], "Wins the mini challenge": ["earned", "someEpisodes"], "A reveal on the runway": ["along"], "The wig comes off": ["slip"] },
    pitt: { "Spots what nobody else did": ["earned", "someEpisodes"], "Saves a patient": ["earned"], "Stands up to the boss": ["edge"], "Makes a mistake": ["lost"] },
  };
  for (const [key, l] of Object.entries(SAID)) for (const [words, [r, how]] of Object.entries(l)) assert.equal(of(key, words), rung[r] + (how ? rare[how] : 0), `${key}: ${words}`);
});

test("a half's a half, and what's lost is lost", () => assert.deepEqual([4, 2.5, 0.5, -0.5, -1, -3].map(points), ["+4", "+2½", "+½", "−½", "−1", "−3"]));
