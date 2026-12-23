/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the hub redesign round's couch (pass B, Impeccable alone; docs/design-round/hub-i-shape.md; the lab: src/new/dev/hub-lab/),
// at the seven moments the round is judged at. The seasons are the real ones (shows, episodes, casts, results: read from a local
// production backup's show files, never its people or leagues), put on zt- shows as they stood that evening; the people, the couch, what
// they said, their GIFs and their games are made up.
//   A   Tuesday 10 November 2026, 7:30 PM: a couch of three. alex plays and watches three shows (one ahead, one behind), two moves due.
//       casey only watches (situation C: sign in as zt_hi_casey): four shows, no games, two episodes behind on The Challenge 42.
//   B   Wednesday 11 November, 7:20 PM: Survivor's Ep 8 in 40 minutes, riley and casey in already, alex's lineup left.
//   D   Tuesday 22 December, 7:30 PM: nothing on, Survivor 51 and The Traitors 5 over, The Traitors 6 on 14 January.
//   D2  the same evening, casey new to it all: only in for The Traitors 6, nothing seen.
//   E   Tuesday 10 November: a new couch of two (nell and theo), one show, nell has seen nothing.
//   E2  the same evening on A's couch: nell came in by a friend's game (Pool Party), follows no show yet.
//   F   the same evening: twelve on the couch, six shows; quinn hides where they are.
//   G   Sunday 15 November, 4:50 PM: riley and alex follow the Cowboys, riley is watching 49ers at Cowboys live; casey follows no sport.
//
//   Round 3 (docs/design-round/hub-j-shape.md; the lab: src/new/dev/hub-stage/), each with the Patriots' real week from hub-j-sports.js:
//   A3  A, with The Challenge finished by alex too, casey twenty minutes ago, and a show only the others follow (The Amazing Race).
//   B3  B on the same people.   C3  casey, two behind on The Challenge.   D3  D, casey and riley on shows alex isn't.   F3  F, one more show.
//   T3  Thursday 22 October, 7:30 PM: the Patriots tonight at 8:15, a new Traitors at 8, last night's Survivor still to watch.
//   G3  Sunday 18 October, 2:26 PM: the Patriots in the 2nd quarter, six other games on, riley watching it; casey follows no sport.
//   Channels' own states (the user picked it, 2026-12-22): B4  B3 with alex's lineup in.   L3  Survivor's Ep 8 on the air, riley and casey in it.
//   W3  the morning after B: Ep 8 seen, both games in, nothing due.
//   M3  the day before G3, the Patriots tomorrow.   O3  G3's evening, the game over.   N3  A3, alex just past the episode riley's note is on.
//   R3  D3's evening, riley just into a season alex finished in September.   S3  alex on a couch alone, four episodes into Survivor 28 (2014:
//   its episodes and poster from .ui-atlas/hub-j/old.json, TVmaze's).   F4  F3 with alex behind the front on Survivor, twelve on it.
//
//   Home below its first screen: H5, Q5, O5, S5, P5, B5, N5, T5 (said where they're made).
//
//   Slice 4 (the real page's sport): in every stage whose number is 3 or 4, but D3, E3, R3 and S3, alex and riley follow the Patriots, riley is
//   watching their game at G3, and the couch has the league's marks as its own team pictures (the user's rule for local frames; ESPN's,
//   downloaded once into .ui-atlas/real-pictures/, never committed). The games are the real ones as they stood that minute: espn-at.js, which
//   the dev server reads as its sports. --teams=<who>:<league>:<ESPN id>[,...] follows others instead (alex:basketball/nba:2); --leagues=<who>:<league>
//   follows a league alone; --holds=no: alex holds no scores; --now: the clock is the real one (a stage dated tonight, D3).
//
//   node scripts/dev-test/hub-i-world.js up --stage=A [--backup=<folder>]     (writes .ui-atlas/hub-i/world.json and clock.json)
//        [--photos=riley:sun-middle,casey:dark-middle]    their uploaded pictures, from hub-i-photos.py (everyone else keeps their animal)
//   GYS_CLOCK_FILE=.ui-atlas/hub-i/clock.json NODE_OPTIONS="--require $PWD/scripts/dev-test/fake-clock.cjs" npx next dev -p 3035
//   node scripts/dev-test/hub-i-world.js down
//
// Needs a local database only (it refuses any other) and the backup folder (default: the newest prod-* under
// ~/reality-fantasy-leagues/backups; only its shows, seasons, episodes, casts, results, formats and rulebooks are opened, read only).
// Every row is keyed zt-hi- or zt_hi_, so `down` takes out just these. Sign in as zt_hi_<who>, password zt-pass-12345.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const DIR = path.join(".ui-atlas", "hub-i");
const CLOCK = path.join(DIR, "clock.json");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

const TUE = "2026-11-10T19:30:00-05:00";
const S = "survivor", T = "the-traitors", B = "below-deck", C = "the-challenge", R = "the-amazing-race", O = "the-traitors-2", T6 = "the-traitors-6", OLD = "survivor-28";
/** Each show's season, its zt name and what people call its seasons. */
const SHOWS = {
  [S]: { from: "survivor", n: 51, name: "Survivor" },
  [T]: { from: "the-traitors", n: 5, name: "The Traitors" },
  [B]: { from: "below-deck", n: 13, name: "Below Deck" },
  [C]: { from: "the-challenge", n: 42, name: "The Challenge" },
  [R]: { from: "the-amazing-race", n: 39, name: "The Amazing Race" },
  [O]: { from: "the-traitors-2", n: 3, name: "The Traitors Australia" },
};
const LOOK = {
  alex: ["#5089c9", "wolf"], riley: ["#f2804b", "fox"], casey: ["#e86f9a", "rabbit"], jordan: ["#a76bb0", "owl"], sam: ["#8db85e", "frog"],
  nell: ["#cfc8bb", "panda"], theo: ["#5089c9", "bear"], quinn: ["#a76bb0", "cat"], drew: ["#8db85e", "turtle"], priya: ["#e86f9a", "parrot"],
  marcus: ["#f2804b", "lion"], tess: ["#cfc8bb", "koala"], omar: ["#5089c9", "penguin"],
};
const G = (id, w, h, title) => ({ id, url: `https://media.giphy.com/media/${id}/200w.gif`, w, h, title });
const GIF = {
  clap: G("7rj2ZgttvgomY", 200, 114, "Slow clap"), what: G("3o7527pa7qs9kCG78A", 200, 200, "What?"), gasp: G("5VKbvrjxpVJCM", 200, 160, "Gasp"),
  mind: G("26ufdipQqU2lhNA4g", 200, 200, "Mind blown"), popcorn: G("pUeXcg80cO8I8", 200, 150, "Popcorn"), pika: G("6nWhy3ulBL7GSCvKw6", 200, 174, "Surprised"),
  stare: G("vyTnNTrs3wqQ0UIvwE", 200, 166, "Stare"), think: G("d3mlE7uhX8KFgEmY", 200, 110, "Think about it"),
};

// Marks: who follows what, how far, and when they last moved ("at", Eastern).
const A_MARKS = {
  alex: { [S]: [7, "2026-11-04T21:40"], [T]: [8, "2026-11-01T21:15"], [B]: [4, "2026-11-08T20:50"] },
  riley: { [S]: [7, "2026-11-04T21:35"], [T]: [9, "2026-11-10T18:05"], [B]: [3, "2026-10-30T21:00"], [C]: [14, "2026-10-29T22:10"] },
  casey: { [S]: [7, "2026-11-05T19:30"], [B]: [5, "2026-11-09T21:05"], [T]: [8, "2026-11-02T20:20"], [C]: [12, "2026-10-19T21:00"] },
};
// What the couch said: [who, show, how far they'd seen, when, words or a GIF]. True to each season.
const A_SAID = [
  ["casey", B, 4, "2026-11-03T21:20", "The allergy scare at dinner. I had to pause it."],
  ["riley", T, 8, "2026-10-29T21:55", "They FINALLY got a Traitor. Bye Tomica."],
  ["casey", T, 8, "2026-11-02T20:25", "Victor and his Fruitgate theory. He was right the whole time?"],
  ["riley", S, 7, "2026-11-04T21:38", "Grubs for dinner and then 9 to 4 on Brady. What a merge."],
  ["casey", S, 7, "2026-11-05T19:35", "Eric took four votes and didn't blink"],
  ["riley", T, 9, "2026-11-10T18:10", "Tell me when you've seen the feast."],
  ["casey", B, 5, "2026-11-09T21:08", "Chef Moe is my hero now"],
  ["riley", C, 14, "2026-10-29T22:15", "Not saying a word until you get here"],
];
const A_GIFS = [
  ["riley", S, 7, "gasp"], ["casey", S, 7, "pika"], ["riley", T, 8, "clap"], ["casey", T, 8, "think"], ["casey", B, 4, "stare"],
  ["riley", T, 9, "what"], ["casey", B, 5, "clap"], ["riley", C, 14, "mind"], ["riley", C, 12, "popcorn"], ["casey", C, 12, "gasp"], ["riley", B, 3, "stare"],
];
const night = (o) => o;
const STAGES = {
  A: { at: TUE, couch: "Couch Club", marks: A_MARKS, said: A_SAID, gifs: A_GIFS, games: ["alex", "riley"], due: ["lineup", "pool"] },
  B: night({
    at: "2026-11-11T19:20:00-05:00", couch: "Couch Club", games: ["alex", "riley"], due: ["lineup"], here: [["riley", S, 8], ["casey", S, 8]], plan: { by: "riley", show: S, ep: 8, at: "2026-11-11T20:00", in: ["riley", "casey"] },
    marks: { ...A_MARKS, alex: { ...A_MARKS.alex, [B]: [5, "2026-11-10T21:10"] } },
    said: [...A_SAID, ["casey", S, 7, "2026-11-11T18:55", "Snacks are out. Couch is warm."]], gifs: A_GIFS,
  }),
  D: {
    at: "2026-12-22T19:30:00-05:00", couch: "Couch Club", games: ["alex", "riley"], due: [], over: true,
    marks: {
      alex: { [S]: [13, "2026-12-16T22:40"], [T]: [12, "2026-11-20T21:30"], [T6]: [0, "2026-11-21T12:00"] },
      riley: { [S]: [13, "2026-12-17T21:00"], [T]: [12, "2026-11-19T22:05"], [T6]: [0, "2026-11-21T12:00"], [B]: [10, "2026-12-21T21:30"] },
      casey: { [S]: [13, "2026-12-16T22:45"], [T]: [12, "2026-11-22T20:00"], [C]: [14, "2026-12-20T20:40"] },
    },
    said: [
      ["riley", T, 12, "2026-11-19T22:10", "Shane was a Traitor for TWO episodes and took all of it"],
      ["casey", T, 12, "2026-11-22T20:05", "Abbey and Wyatt really thought they had won. I can't."],
      ["alex", S, 13, "2026-12-16T22:50", "Devin finally beat Jelly at fire"],
      ["riley", S, 13, "2026-12-17T21:10", "Sharonda. The right winner, no notes."],
      ["casey", S, 13, "2026-12-17T21:30", "Eric went from four votes at the merge to second place"],
    ],
    gifs: [["riley", S, 13, "clap"], ["casey", S, 13, "mind"], ["alex", S, 13, "gasp"], ["casey", T, 12, "pika"], ["riley", T, 12, "stare"]],
  },
  E: {
    at: TUE, couch: "Nell and Theo", people: ["nell", "theo"], joined: { nell: "2026-11-10T19:20", theo: "2026-11-10T18:50" }, games: null,
    marks: { nell: { [S]: [0, "2026-11-10T19:25"] }, theo: { [S]: [3, "2026-11-08T21:20"] } },
    said: [["theo", S, 3, "2026-11-08T21:25", "Start this with me. I'll wait."]], gifs: [["theo", S, 1, "what"], ["theo", S, 2, "gasp"]],
  },
  E2: { at: TUE, couch: "Couch Club", marks: { ...A_MARKS, nell: {} }, joined: { nell: "2026-11-10T19:15" }, said: A_SAID, gifs: A_GIFS, games: ["alex", "riley", "nell"], due: ["lineup", "pool"] },
  F: {
    at: TUE, couch: "The Office", games: ["alex", "riley", "jordan", "sam"], due: ["lineup", "pool"], hides: ["quinn"],
    marks: {
      ...A_MARKS,
      alex: { ...A_MARKS.alex, [R]: [6, "2026-11-01T20:00"], [C]: [14, "2026-10-30T20:00"], [O]: [12, "2026-09-12T20:00"] },
      jordan: { [S]: [7, "2026-11-04T21:33"], [R]: [7, "2026-11-10T19:10"], [T]: [9, "2026-11-06T21:00"] },
      sam: { [S]: [5, "2026-10-25T20:00"], [B]: [5, "2026-11-10T13:00"] },
      priya: { [S]: [7, "2026-11-05T08:00"], [T]: [9, "2026-11-05T21:05"], [B]: [5, "2026-11-09T21:01"] },
      marcus: { [C]: [14, "2026-10-28T21:00"], [S]: [6, "2026-10-30T21:00"] },
      drew: { [O]: [12, "2026-11-09T22:30"], [T]: [9, "2026-11-07T21:00"] },
      tess: { [R]: [7, "2026-11-05T21:00"], [S]: [7, "2026-11-06T21:00"] },
      omar: { [S]: [7, "2026-11-04T21:45"] },
      theo: { [S]: [3, "2026-11-08T21:20"] },
      nell: { [B]: [4, "2026-11-04T21:20"], [T]: [6, "2026-10-20T21:20"] },
      quinn: { [S]: [7, "2026-11-04T21:45"], [T]: [9, "2026-11-08T21:45"] },
    },
    said: [...A_SAID, ["jordan", R, 7, "2026-11-10T19:12", "Leg seven. Call me when you're there."], ["quinn", S, 7, "2026-11-05T09:10", "Mike with the first necklace, called it"], ["priya", T, 9, "2026-11-05T21:12", "THE FEAST"], ["omar", S, 7, "2026-11-04T21:50", "9 to 4!!"]],
    gifs: [...A_GIFS, ["omar", S, 7, "clap"], ["tess", S, 7, "stare"], ["jordan", S, 7, "popcorn"]],
  },
  G: {
    at: "2026-11-15T16:50:00-05:00", couch: "Couch Club", games: ["alex", "riley"], due: ["lineup", "pool"], sport: { fans: ["alex", "riley"], watching: "riley" },
    marks: {
      alex: { [S]: [8, "2026-11-11T21:40"], [T]: [10, "2026-11-13T21:15"], [B]: [5, "2026-11-10T21:10"] },
      riley: { [S]: [8, "2026-11-11T21:35"], [T]: [10, "2026-11-12T21:05"], [B]: [4, "2026-11-14T21:00"], [C]: [14, "2026-10-29T22:10"] },
      casey: { [S]: [8, "2026-11-12T19:30"], [B]: [5, "2026-11-09T21:05"], [T]: [9, "2026-11-10T20:20"], [C]: [13, "2026-11-14T20:40"] },
    },
    said: [...A_SAID, ["riley", S, 8, "2026-11-11T21:40", "Jelly's idol cancelled EIGHT votes"], ["casey", S, 8, "2026-11-12T19:35", "Kristin and Kilby on one vote. One!"], ["riley", T, 10, "2026-11-12T21:10", "Victor got Joe. Of course Victor got Joe."]],
    gifs: [...A_GIFS, ["riley", S, 8, "mind"], ["casey", S, 8, "what"], ["riley", T, 10, "clap"]],
  },
};

const notCasey = (x) => x[0] !== "casey";
STAGES.D2 = { ...STAGES.D, marks: { ...STAGES.D.marks, casey: { [T6]: [0, "2026-12-20T20:40"] } }, said: STAGES.D.said.filter(notCasey), gifs: STAGES.D.gifs.filter(notCasey) };

// Round 3. The Challenge 42 ended on 28 October; The Amazing Race is only riley's and casey's.
const J = {
  alex: { ...A_MARKS.alex, [C]: [14, "2026-11-07T21:30"] },
  riley: { ...A_MARKS.riley, [R]: [7, "2026-11-08T20:05"] },
  casey: { ...A_MARKS.casey, [C]: [14, "2026-11-10T19:10"], [R]: [6, "2026-11-06T21:00"] },
};
const J_SAID = A_SAID.filter((x) => !(x[0] === "riley" && x[1] === C));
STAGES.A3 = { ...STAGES.A, marks: J, said: J_SAID, gifs: [...A_GIFS, ["alex", S, 7, "mind"]] };
STAGES.B3 = { ...STAGES.B, marks: { ...J, alex: { ...J.alex, [B]: [5, "2026-11-10T21:10"] } }, said: [...J_SAID, ["casey", S, 7, "2026-11-11T18:55", "Snacks are out. Couch is warm."]] };
STAGES.C3 = { ...STAGES.A, marks: { ...J, casey: A_MARKS.casey }, said: J_SAID };
STAGES.D3 = STAGES.D;
STAGES.E3 = STAGES.E;
STAGES.F3 = { ...STAGES.F, marks: { ...STAGES.F.marks, casey: { ...A_MARKS.casey, [C]: [14, "2026-11-10T19:10"] }, alex: Object.fromEntries(Object.entries(STAGES.F.marks.alex).filter(([k]) => k !== O)) }, said: STAGES.F.said.filter((x) => !(x[0] === "riley" && x[1] === C)) };
STAGES.T3 = {
  at: "2026-10-22T19:30:00-04:00", couch: "Couch Club", games: ["alex", "riley"], due: ["lineup", "pool"],
  marks: {
    alex: { [S]: [4, "2026-10-14T21:40"], [T]: [6, "2026-10-16T21:15"], [B]: [2, "2026-10-20T20:50"], [C]: [12, "2026-10-18T21:30"] },
    riley: { [S]: [5, "2026-10-21T21:35"], [T]: [6, "2026-10-15T22:05"], [C]: [12, "2026-10-15T22:10"], [R]: [4, "2026-10-19T20:05"] },
    casey: { [S]: [5, "2026-10-22T19:05"], [B]: [2, "2026-10-20T21:05"], [T]: [6, "2026-10-17T20:20"], [C]: [12, "2026-10-19T21:00"], [R]: [4, "2026-10-19T21:00"] },
  },
  said: [["riley", T, 6, "2026-10-15T22:10", "I trust nobody at that table"], ["casey", B, 2, "2026-10-20T21:10", "I need this crew to eat a proper meal"]],
  gifs: [["riley", T, 6, "stare"], ["casey", T, 6, "think"], ["casey", B, 2, "popcorn"], ["riley", C, 12, "popcorn"], ["casey", C, 12, "gasp"], ["riley", S, 4, "clap"]],
};
STAGES.G3 = {
  at: "2026-10-18T14:26:00-04:00", couch: "Couch Club", games: ["alex", "riley"], due: ["lineup", "pool"], fans: ["alex", "riley"], team: "riley",
  marks: {
    alex: { [S]: [4, "2026-10-14T21:40"], [T]: [5, "2026-10-09T21:15"], [B]: [1, "2026-10-13T20:50"], [C]: [12, "2026-10-16T21:30"] },
    riley: { [S]: [4, "2026-10-14T21:35"], [T]: [6, "2026-10-15T22:05"], [C]: [12, "2026-10-15T22:10"], [R]: [3, "2026-10-12T20:05"] },
    casey: { [S]: [4, "2026-10-15T19:30"], [B]: [1, "2026-10-13T21:05"], [T]: [5, "2026-10-10T20:20"], [C]: [12, "2026-10-18T13:40"], [R]: [3, "2026-10-14T21:00"] },
  },
  said: [["riley", T, 5, "2026-10-08T22:10", "I trust nobody at that table"], ["casey", B, 1, "2026-10-13T21:10", "I need this crew to eat a proper meal"]],
  gifs: [["riley", T, 5, "stare"], ["casey", T, 5, "think"], ["casey", B, 1, "popcorn"], ["riley", C, 12, "popcorn"], ["casey", C, 12, "gasp"], ["riley", S, 4, "clap"]],
};

const due0 = { due: [] };
STAGES.B4 = { ...STAGES.B3, ...due0 };
STAGES.L3 = { ...STAGES.B3, ...due0, at: "2026-11-11T20:25:00-05:00" };
STAGES.W3 = {
  ...STAGES.B3, ...due0, here: [], plan: undefined, at: "2026-11-12T10:10:00-05:00",
  marks: { alex: { [S]: [8, "2026-11-11T22:05"], [T]: [9, "2026-11-10T21:40"], [B]: [5, "2026-11-10T21:10"], [C]: [14, "2026-11-07T21:30"] }, riley: { ...J.riley, [S]: [8, "2026-11-11T21:58"] }, casey: { ...J.casey, [S]: [7, "2026-11-05T19:30"] } },
  said: [...J_SAID, ["riley", S, 8, "2026-11-11T22:01", "Jelly's idol cancelled EIGHT votes"]], gifs: [...A_GIFS, ["riley", S, 8, "mind"]],
};
STAGES.M3 = { ...STAGES.G3, at: "2026-10-17T19:30:00-04:00", team: null, marks: { ...STAGES.G3.marks, casey: { ...STAGES.G3.marks.casey, [C]: [12, "2026-10-17T19:10"] } } };
STAGES.O3 = { ...STAGES.G3, at: "2026-10-18T18:40:00-04:00", team: null };
STAGES.N3 = { ...STAGES.A3, ...due0, marks: { ...J, alex: { ...J.alex, [T]: [9, "2026-11-10T19:24"] } } };
STAGES.R3 = {
  ...STAGES.D, marks: { alex: { ...STAGES.D.marks.alex, [O]: [12, "2026-09-12T20:00"], [B]: [11, "2026-12-21T22:10"] }, riley: { ...STAGES.D.marks.riley, [O]: [2, "2026-12-22T18:55"] }, casey: { ...STAGES.D.marks.casey, [T6]: [0, "2026-11-21T12:00"] } },
};
STAGES.S3 = {
  at: "2026-11-10T19:30:00-05:00", couch: "Alex's couch", people: ["alex"], games: null, said: [], gifs: [],
  marks: { alex: { [OLD]: [4, "2026-11-08T21:10"], [S]: [7, "2026-11-04T21:40"], [B]: [4, "2026-11-08T20:50"] } }, since: { [OLD]: "2026-10-12T20:00:00-04:00" },
};
STAGES.F4 = {
  ...STAGES.F3, due: ["pool"],
  marks: { ...STAGES.F3.marks, alex: { ...STAGES.F3.marks.alex, [S]: [6, "2026-10-29T21:40"] }, drew: { ...STAGES.F3.marks.drew, [S]: [7, "2026-11-05T21:00"] }, nell: { ...STAGES.F3.marks.nell, [S]: [6, "2026-11-01T21:00"] }, tess: { ...STAGES.F3.marks.tess, [S]: [7, "2026-11-10T19:12"] } },
};

// Home below its first screen (docs/design-round/home-below.md), on this week's real listings (tv_listings, read by the daily job): the evening of
// Wednesday 23 December. H5: three of us, riley a night into an Australian Traitors, casey just done with The Traitors 5. Q5: the same evening, and
// nobody but alex has added a thing past Survivor. O5: nell, one show. S5: alex on their own. T5: twelve. Nothing said past Episode 7 of Below Deck.
const X_SAID = [
  ["riley", S, 13, "2026-12-17T21:10", "Sharonda. The right winner, no notes."],
  ["casey", S, 13, "2026-12-17T21:30", "Eric went from four votes at the merge to second place"],
  ["casey", B, 5, "2026-11-10T09:15", "Is anyone on that boat going to eat a proper dinner?"],
];
const X_GIFS = [["riley", S, 13, "clap"], ["casey", S, 13, "mind"], ["alex", S, 13, "gasp"], ["casey", B, 5, "popcorn"]];
const X_AT = "2026-12-23T19:30:00-05:00";
const X_ALEX = { [S]: [13, "2026-12-16T22:40"], [B]: [6, "2026-12-20T20:50"], [T6]: [0, "2026-11-21T12:00"] };
STAGES.H5 = {
  at: X_AT, couch: "Couch Club", games: ["alex", "riley"], due: [], over: true, said: X_SAID, gifs: X_GIFS,
  marks: {
    alex: X_ALEX,
    riley: { [S]: [13, "2026-12-17T21:00"], [B]: [7, "2026-12-21T21:30"], [O]: [2, "2026-12-22T21:55"], [C]: [14, "2026-10-29T22:10"], [T6]: [0, "2026-11-21T12:00"] },
    casey: { [S]: [13, "2026-12-16T22:45"], [T]: [12, "2026-12-22T22:20"], [R]: [5, "2026-12-20T21:00"], [B]: [6, "2026-12-19T21:05"] },
  },
  began: { riley: { [O]: "2026-12-22T19:00" } },
};
STAGES.Q5 = {
  ...STAGES.H5, said: X_SAID.slice(0, 2), gifs: X_GIFS.slice(0, 3), began: {},
  marks: { alex: { ...X_ALEX, [O]: [4, "2026-12-22T21:00"] }, riley: { [S]: [13, "2026-12-17T21:00"] }, casey: { [S]: [12, "2026-12-16T22:45"] } },
};
STAGES.O5 = { at: X_AT, couch: "Nell and Theo", people: ["nell", "theo"], joined: { nell: "2026-12-23T19:10", theo: "2026-12-22T18:50" }, games: null, said: [], gifs: [], marks: { nell: { [B]: [2, "2026-12-23T19:15"] }, theo: { [B]: [6, "2026-12-21T21:20"], [T]: [3, "2026-12-22T21:20"] } }, began: { theo: { [T]: "2026-12-21T20:00" } } };
STAGES.S5 = { at: X_AT, couch: "Alex's couch", people: ["alex"], games: null, said: [], gifs: [], marks: { alex: X_ALEX } };
// One show, on their own. Behind on two shows that are out. Nothing of theirs on all week (the listings are the rest of TV's).
STAGES.P5 = { at: X_AT, couch: "Alex's couch", people: ["alex"], games: null, said: [], gifs: [], marks: { alex: { [B]: [6, "2026-12-20T20:50"] } } };
STAGES.B5 = { ...STAGES.H5, marks: { ...STAGES.H5.marks, alex: { ...X_ALEX, [B]: [4, "2026-12-01T20:50"], [O]: [5, "2026-12-13T20:50"] } } };
STAGES.N5 = {
  ...STAGES.H5, said: X_SAID.slice(0, 2), gifs: X_GIFS.slice(0, 3),
  marks: { alex: { [S]: [13, "2026-12-16T22:40"], [T6]: [0, "2026-11-21T12:00"] }, riley: { [S]: [13, "2026-12-17T21:00"], [O]: [2, "2026-12-22T21:55"] }, casey: { [S]: [13, "2026-12-16T22:45"], [T]: [12, "2026-12-22T22:20"] } },
};
STAGES.T5 = {
  ...STAGES.H5, couch: "The Office", hides: ["quinn"], games: ["alex", "riley", "jordan", "sam"],
  marks: {
    ...STAGES.H5.marks,
    jordan: { [S]: [13, "2026-12-16T22:33"], [R]: [9, "2026-12-23T18:10"] }, sam: { [S]: [11, "2026-12-10T20:00"], [B]: [7, "2026-12-22T13:00"] },
    priya: { [S]: [13, "2026-12-17T08:00"], [T]: [12, "2026-11-22T21:05"], [B]: [6, "2026-12-15T21:01"] }, marcus: { [C]: [14, "2026-12-19T21:00"], [S]: [13, "2026-12-18T21:00"] },
    drew: { [O]: [5, "2026-12-22T22:30"], [T]: [12, "2026-11-23T21:00"] }, tess: { [R]: [9, "2026-12-14T21:00"], [S]: [13, "2026-12-18T21:00"] },
    omar: { [S]: [13, "2026-12-16T22:45"] }, theo: { [T]: [3, "2026-12-22T21:20"] }, nell: { [B]: [4, "2026-12-04T21:20"], [T]: [12, "2026-12-01T21:20"] },
    quinn: { [S]: [13, "2026-12-16T21:45"], [C]: [3, "2026-12-22T21:45"] },
  },
};

// The world is written on its stage's clock (the games' waiver weeks and locks are set from now), so the clock moves first.
const STAGE = arg("stage", "A");
fs.mkdirSync(DIR, { recursive: true });
if (args[0] === "up" && STAGES[STAGE]) {
  fs.writeFileSync(CLOCK, JSON.stringify({ at: args.includes("--now") ? new Date().toISOString() : STAGES[STAGE].at, set: Date.now() }));
  process.env.GYS_CLOCK_FILE = CLOCK;
  require("./fake-clock.cjs");
}
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });

const DB = process.env.AUTH_DATABASE_URL || "";
const PASSWORD = "zt-pass-12345";
const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const et = (s) => (/[Z+]|-\d\d:\d\d$/.test(s.slice(16)) ? s : `${s}:00-05:00`.replace(/^(\d{4}-(?:0\d|10)-.*)-05:00$/, "$1-04:00"));

/** The backup's show files, opened once each: only what a show page is made of. */
function backup(folder) {
  const read = {};
  return (table) => {
    if (!["shows", "show_seasons", "season_episodes", "season_cast", "season_decisions", "show_formats", "rulebooks"].includes(table)) throw new Error(`not from the backup: ${table}`);
    return (read[table] ??= JSON.parse(fs.readFileSync(path.join(folder, `${table}.json`), "utf8")));
  };
}

async function down(pool) {
  await pool.query("DELETE FROM leagues WHERE slug LIKE 'zt-hi-%' OR couch_id IN (SELECT id FROM couches WHERE created_by IN (SELECT id FROM \"user\" WHERE username LIKE 'zt\\_hi\\_%'))");
  // (And the seasons a game started here made, a team's or a league's, with the facts kept of their games that no other season has.)
  await pool.query(`DELETE FROM sports_events f USING season_events e JOIN show_seasons ss ON ss.id = e.season_id JOIN shows s ON s.id = ss.show_id JOIN "user" u ON u.id = s.created_by
     WHERE u.username LIKE 'zt\\_hi\\_%' AND f.league = e.league AND f.event_id = e.event_id
       AND NOT EXISTS (SELECT 1 FROM season_events o JOIN show_seasons os ON os.id = o.season_id JOIN shows x ON x.id = os.show_id LEFT JOIN "user" v ON v.id = x.created_by
                        WHERE o.league = f.league AND o.event_id = f.event_id AND v.username NOT LIKE 'zt\\_hi\\_%')`);
  await pool.query("DELETE FROM shows WHERE created_by IN (SELECT id FROM \"user\" WHERE username LIKE 'zt\\_hi\\_%')");
  await pool.query("DELETE FROM couches WHERE created_by IN (SELECT id FROM \"user\" WHERE username LIKE 'zt\\_hi\\_%')");
  await pool.query("DELETE FROM shows WHERE slug LIKE 'zt-hi-%'");
  await pool.query("DELETE FROM show_formats WHERE id LIKE 'made-zt-hi-%'");
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-tape:%'");
  await pool.query("DELETE FROM sports_events WHERE event_id IN ('401873040','401873063') AND provider = 'zt-hi'").catch(() => {});
  await pool.query("DELETE FROM \"user\" WHERE username LIKE 'zt\\_hi\\_%'");
}

/** Rows put in as themselves: json columns as json, no person or league of the backup's carried over. */
function inserter(pool) {
  const kept = {};
  const about = async (table) =>
    (kept[table] ??= {
      cols: new Map((await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1", [table])).rows.map((r) => [r.column_name, /json/.test(r.data_type)])),
      people: (
        await pool.query(
          `SELECT DISTINCT kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON kcu.constraint_name = tc.constraint_name
             JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
            WHERE tc.table_name = $1 AND tc.constraint_type = 'FOREIGN KEY' AND ccu.table_name NOT IN ('shows', 'show_seasons')`,
          [table]
        )
      ).rows.map((r) => r.column_name),
    });
  return async (table, row, set = {}, skip = ["id"]) => {
    const { cols, people } = await about(table);
    const entries = Object.entries({ ...row, ...Object.fromEntries(people.map((k) => [k, null])), ...set }).filter(([k]) => cols.has(k) && !skip.includes(k));
    const values = entries.map(([k, v]) => (cols.get(k) && v != null && typeof v !== "string" ? JSON.stringify(v) : v));
    return (await pool.query(`INSERT INTO ${table} (${entries.map(([k]) => `"${k}"`).join(", ")}) VALUES (${entries.map((_, i) => `$${i + 1}`).join(", ")})${cols.has("id") ? " RETURNING id" : ""}`, values)).rows[0]?.id;
  };
}

/** One real season on a zt show, as it stood at `now`: what has aired, and nothing after it. */
async function season(insert, from, key, by, now, titles) {
  const { from: slug, n, name } = SHOWS[key];
  const sh = from("shows").find((s) => s.slug === slug);
  const ss = from("show_seasons").find((s) => s.show_id === sh.id && s.season_number === n);
  let format = sh.format;
  const made = format && /^made-/.test(format) ? from("show_formats").find((f) => f.id === format) : null;
  if (made) await insert("show_formats", made, { id: (format = `made-zt-hi-${key}`) }, []);
  const showId = await insert("shows", sh, { slug: `zt-hi-${key}`, name, format, created_by: by, tvmaze_id: null, tmdb_id: null, listing: null, subreddit: null });
  const count = ss.episode_count;
  const day = 24 * 3600_000;
  const air = (e) => (e.air_at ? Date.parse(e.air_at) : Date.parse(`${ss.premiere_date}T20:00:00-04:00`) + 7 * day * (e.number - 1));
  const eps = from("season_episodes").filter((e) => e.season_id === ss.id && e.number <= count).sort((a, b) => a.number - b.number);
  const through = Math.max(0, ...eps.filter((e) => air(e) <= now).map((e) => e.number));
  const over = through >= count;
  const seasonId = await insert("show_seasons", ss, { show_id: showId, name: `${name} ${n}`, status: over ? "completed" : "airing", rulebook_id: null, listing_id: null, auto_research: false, bot_research_on: false, cast_approved_at: new Date(now - 30 * day) });
  const cast = from("season_cast").filter((c) => c.season_id === ss.id).sort((a, b) => a.sort_order - b.sort_order);
  for (const c of cast) await insert("season_cast", c, { season_id: seasonId, ...(c.name === "Danny Kilby" ? { goes_by: "Kilby" } : {}) });
  for (const e of eps) await insert("season_episodes", e, { season_id: seasonId, air_at: e.air_at ?? new Date(air(e)).toISOString(), title: e.title ?? titles[key]?.[e.number] ?? null, ...(e.number > through ? { headline: null, summary: null, summary_at: null } : {}) }, []);
  // A person leaves once (some of The Traitors 5's exits were accepted again an episode later): the first is kept.
  const left = new Set();
  const facts = from("season_decisions").filter((d) => d.season_id === ss.id && d.status === "accepted" && d.episode_number <= through && d.episode_number <= count)
    .sort((a, b) => a.episode_number - b.episode_number || String(a.created_at).localeCompare(b.created_at));
  const kept = [];
  for (const d of facts) {
    if (d.kind === "elimination") {
      if (left.has(d.castaway_name)) continue;
      left.add(d.castaway_name);
    }
    kept.push(d);
    await insert("season_decisions", d, { season_id: seasonId, research_id: null, extraction_id: null });
  }
  const rb = from("rulebooks").filter((r) => r.season_id === ss.id && r.owner_kind === "season").sort((a, b) => String(b.updated_at).localeCompare(a.updated_at))[0];
  const rulebook = rb ? await insert("rulebooks", rb, { season_id: seasonId }) : null;
  return { key, showId, seasonId, rulebook: ss.rulebook_id ? rulebook : null, through, count, slug: `zt-hi-${key}`, name, number: n, cast, facts: kept, all: from("season_decisions").filter((d) => d.season_id === ss.id && d.status === "accepted" && d.episode_number <= count) };
}

/** Who follows which team, the couch's own pictures of their leagues' teams, and who's watching the first one's game that day. */
async function sport(pool, { couchId, users, owner, follows, alone, watching, at }) {
  const leagues = [...new Set([...follows, ...alone].map((f) => f[1]))];
  const { compose, espnTeams } = require("../couch-team-pictures.js");
  const get = async (url, file) => {
    if (!fs.existsSync(file)) {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    }
    return fs.readFileSync(file);
  };
  const site = (league) => `https://site.api.espn.com/apis/site/v2/sports/${league}`;
  for (const league of leagues) {
    const dir = path.join(".ui-atlas", "real-pictures", league.replace("/", "-"));
    const list = JSON.parse(await get(`${site(league)}/teams?limit=1000`, path.join(dir, "teams.json"))).sports[0].leagues[0].teams.map((t) => t.team);
    for (const [who, l, team] of follows.filter((f) => f[1] === league)) {
      const t = list.find((x) => x.id === team);
      const first = follows.find((f) => f[0] === who && f[1] === l)[2] === team;
      await pool.query("INSERT INTO team_follows (user_id, league, team_id, name, short, abbreviation, color, my_team, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '2026-09-10T12:00:00-04:00')", [users[who], l, team, t.displayName, t.shortDisplayName, t.abbreviation, t.color, first]);
      await pool.query("INSERT INTO league_follows (user_id, league) VALUES ($1, $2) ON CONFLICT DO NOTHING", [users[who], l]);
    }
    for (const [who, l] of alone.filter((f) => f[1] === league)) await pool.query("INSERT INTO league_follows (user_id, league) VALUES ($1, $2) ON CONFLICT DO NOTHING", [users[who], l]);
    if (args.includes("--no-marks")) continue;
    const need = fs.existsSync(path.join(dir, "done")) ? [] : await espnTeams(league);
    for (const t of need) fs.writeFileSync(path.join(dir, `${t.id}.webp`), await compose(await get(t.logo, path.join(dir, `${t.id}.logo`)), t.color));
    fs.writeFileSync(path.join(dir, "done"), "");
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".webp"))) await pool.query("INSERT INTO couch_pictures (couch_id, key, picture, type, set_by, source) VALUES ($1, $2, $3, 'image/webp', $4, 'load') ON CONFLICT DO NOTHING", [couchId, `team:${league}:${f.slice(0, -5)}`, fs.readFileSync(path.join(dir, f)), owner]);
  }
  if (!watching || !follows.length) return null;
  const [, league, team] = follows[0];
  const day = new Date(at).toLocaleDateString("en-CA", { timeZone: "America/New_York" }).replace(/-/g, "");
  const own = (await (await fetch(`${site(league)}/scoreboard?dates=${day}&limit=300`)).json()).events.find((e) => e.competitions[0].competitors.some((c) => c.team.id === team));
  // (What's kept of that one game is from after this minute: it says it's over.)
  if (own) await pool.query("DELETE FROM sports_events WHERE league = $1 AND event_id = $2 AND NOT EXISTS (SELECT 1 FROM season_events e WHERE e.league = $1 AND e.event_id = $2)", [league, own.id]);
  if (own) await pool.query("INSERT INTO sports_watching (user_id, couch_id, league, game_id, created_at) VALUES ($1, $2, $3, $4, now() + interval '3 hours')", [users[watching], couchId, league, own.id]);
  return own?.id ?? null;
}

const photo = (u) => (u && !/^(https?:|\/)/.test(u) ? `/${u}` : u);

/** A game on Survivor 51 between these people, played by the demo builder's sensible players on the season's own results. */
function game(type, s, players) {
  const { buildDemoState } = jiti("../../src/lib/game/demo-season-builder.ts");
  const L = require("../../src/lib/game/state-logic.js");
  const order = ["Aaliyah Puglia", "Ana Sani", "Rob Antonson", "Patt Cannaday", "Jenna Doore", "Alexis Levine", "Linnea Capobianco", "Ori Jean-Charles", "Brady Booker", "Kristin Flickinger", "Danny Kilby", "Lewis Kelly", "Maggie Nestor", "Carter Krull", "Cristian Chavez", "Thien An Nguyen", "Mike Pinsky", "Jelly Loblack", "Devin Way", "Eric Macksoud", "Sharonda Cox"];
  const exit = new Map(s.all.filter((d) => d.kind === "elimination").map((d) => [d.castaway_name, d]));
  const colours = { Toka: "#e0b23a", Savu: "#9b6bd0", Dina: "#f3214a" };
  const tribes = [...new Set(s.cast.map((c) => c.tribe_name).filter(Boolean))];
  const data = {
    id: "zt-hi", showId: s.slug, showName: s.name, seasonName: `${s.name} ${s.number}`, episodeCount: s.count, mergeEpisode: 7,
    players: players.map((key) => ({ key, name: key, color: "#888" })),
    groups: tribes.map((t) => ({ key: t.toLowerCase(), name: t, color: colours[t] ?? "#888" })),
    castaways: s.cast.map((c, i) => ({ key: `k${i}`, name: c.name, placement: order.indexOf(c.name) + 1 || 1, photoUrl: photo(c.photo_url), groupKey: (c.tribe_name ?? tribes[0]).toLowerCase(), exitEpisode: exit.get(c.name)?.episode_number ?? s.count, exitMethod: exit.get(c.name)?.method || "Sole Survivor" })),
  };
  const state = JSON.parse(JSON.stringify(buildDemoState(data, type, s.through)));
  const by = new Map(state.castaways.map((c) => [c.name, c.id]));
  for (const ep of state.episodes) {
    ep.bets = [];
    ep.scoringEvents = s.facts.filter((d) => d.kind === "event" && d.episode_number === ep.number && by.has(d.castaway_name)).map((d, i) => ({ id: `real_${ep.number}_${i}`, type: d.event_type, castawayId: by.get(d.castaway_name) }));
  }
  L.migrateLeagueState(state);
  state.settings.showId = s.slug;
  state.settings.wikiSeason = s.number;
  return state;
}

async function up(pool, stage) {
  const S1 = STAGES[stage];
  if (!S1) throw new Error(`--stage is one of ${Object.keys(STAGES).join(", ")}`);
  await down(pool);
  const root = path.join(os.homedir(), "reality-fantasy-leagues", "backups");
  const from = backup(arg("backup", path.join(root, "prod-2026-12-20")));
  const now = args.includes("--now") ? Date.now() : Date.parse(S1.at);
  const fill = path.join(".ui-atlas", "ti", "s51-fill.json");
  const titles = { [S]: fs.existsSync(fill) ? JSON.parse(fs.readFileSync(fill, "utf8")).titles : {} };
  const insert = inserter(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const people = S1.people ?? Object.keys(S1.marks);
  const users = {};
  for (const who of people) {
    users[who] = id();
    const name = who[0].toUpperCase() + who.slice(1);
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [users[who], name, `zt_hi_${who}@example.invalid`, `zt_hi_${who}`]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), users[who], hash]);
    const [colour, animal] = LOOK[who];
    await pool.query("INSERT INTO user_settings (user_id, colour, face, tour_seen_at, share_where) VALUES ($1, $2, $3, now(), $4) ON CONFLICT (user_id) DO UPDATE SET colour = $2, face = $3, share_where = $4", [users[who], colour, `animal:${animal}`, !(S1.hides ?? []).includes(who)]);
  }
  for (const [who, file] of arg("photos", "").split(",").filter(Boolean).map((x) => x.split(":")))
    if (users[who]) await pool.query("INSERT INTO user_pictures (user_id, picture, type, updated_at) VALUES ($1, $2, 'image/jpeg', now())", [users[who], fs.readFileSync(path.join(DIR, "photos", `${file}.jpg`))]);
  const owner = users[people[0]];
  const couchId = (await pool.query("INSERT INTO couches (name, created_by, created_at) VALUES ($1, $2, $3) RETURNING id", [S1.couch, owner, S1.joined?.[people[0]] ? et(S1.joined[people[0]]) : "2026-09-01T12:00:00-04:00"])).rows[0].id;
  for (const who of people) await pool.query("INSERT INTO couch_members (couch_id, user_id, role, joined_at) VALUES ($1, $2, $3, $4)", [couchId, users[who], who === people[0] ? "owner" : "member", S1.joined?.[who] ? et(S1.joined[who]) : "2026-09-01T12:00:00-04:00"]);

  const wanted = [...new Set(Object.values(S1.marks).flatMap((m) => Object.keys(m)))];
  if (wanted.includes(T6) && !wanted.includes(T)) wanted.unshift(T); // (its show)
  const seasons = {};
  for (const key of wanted.filter((k) => k !== T6 && k !== OLD)) {
    seasons[key] = await season(insert, from, key, owner, now, titles);
    if (seasons[key].rulebook) await pool.query("UPDATE show_seasons SET rulebook_id = $2 WHERE id = $1", [seasons[key].seasonId, seasons[key].rulebook]);
  }
  if (wanted.includes(T6)) {
    // The next season, on the same show: its premiere, and nothing known of it.
    const sh = from("shows").find((s) => s.slug === "the-traitors");
    const ss = from("show_seasons").find((s) => s.show_id === sh.id && s.season_number === 6);
    const seasonId = await insert("show_seasons", ss, { show_id: seasons[T].showId, name: "The Traitors 6", status: "upcoming", rulebook_id: null, listing_id: null, auto_research: false, bot_research_on: false });
    for (const e of from("season_episodes").filter((e) => e.season_id === ss.id && e.number <= ss.episode_count)) await insert("season_episodes", e, { season_id: seasonId, title: null }, []);
    seasons[T6] = { key: T6, seasonId, through: 0, count: ss.episode_count, name: "The Traitors", number: 6 };
  }
  if (wanted.includes(OLD)) {
    // A season from years back, on the same show: when it aired and its poster, nothing else known of it.
    const old = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-j", "old.json"), "utf8"));
    const ss = from("show_seasons").find((s) => s.show_id === from("shows").find((x) => x.slug === "survivor").id && s.season_number === 51);
    const day = (t) => t.slice(0, 10);
    const seasonId = await insert("show_seasons", ss, { show_id: seasons[S].showId, name: `Survivor ${old.n}`, season_number: old.n, status: "completed", premiere_date: day(old.episodes[0].air_at), finale_date: day(old.episodes[old.episodes.length - 1].air_at), episode_count: old.episodes.length, art_url: old.image, rulebook_id: null, listing_id: null, auto_research: false, bot_research_on: false });
    const row = from("season_episodes").find((e) => e.season_id === ss.id);
    for (const e of old.episodes) await insert("season_episodes", row, { season_id: seasonId, number: e.number, air_at: e.air_at, title: null, headline: null, summary: null, summary_at: null }, []);
    seasons[OLD] = { key: OLD, seasonId, through: old.episodes.length, count: old.episodes.length, name: "Survivor", number: old.n };
  }
  for (const [who, marks] of Object.entries(S1.marks))
    for (const [key, [seen, at]] of Object.entries(marks))
      await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through, created_at, updated_at, seen_at, finished_at) VALUES ($1, $2, $3, $4, $5, $5, $6)", [users[who], seasons[key].seasonId, seen, S1.began?.[who]?.[key] ? et(S1.began[who][key]) : (S1.since?.[key] ?? "2026-09-15T12:00:00-04:00"), et(at), seen >= seasons[key].count ? et(at) : null]);
  // Said on the couch's own chat (no game carries it: casey plays none), each with how far they'd seen.
  for (const [who, key, seen, at, text] of S1.said ?? [])
    if (seasons[key]) await pool.query("INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, created_at, author_seen) VALUES ($1, $2, $3, $4, 'message', $5, $6, $7)", [couchId, seasons[key].seasonId, users[who], who[0].toUpperCase() + who.slice(1), text, et(at), seen]);
  for (const [who, key, ep, gif] of S1.gifs ?? [])
    if (seasons[key]) await pool.query("INSERT INTO episode_gifs (user_id, season_id, episode, gif) VALUES ($1, $2, $3, $4)", [users[who], seasons[key].seasonId, ep, JSON.stringify(GIF[gif])]);
  const leagues = {};
  if (S1.games) {
    const s = seasons[S];
    for (const [key, name, type] of [["lineup", "Lineup League", "active-roster"], ["pool", "Pool Party", "pickem"]]) {
      const players = key === "lineup" ? S1.games.filter((w) => w !== "nell") : S1.games;
      const state = game(type, s, players);
      if (!S1.due?.includes(key) && !S1.over) {
        // alex's move for the next episode, made as last episode's was (state's own shape).
        const next = state.episodes[state.episodes.length - 1];
        const me = state.players[0].id;
        if (key === "pool") {
          const L = require("../../src/lib/game/state-logic.js");
          const out = new Set(state.castaways.filter((c) => L.isEliminated ? L.isEliminated(state, c.id) : c.placementOrder != null).map((c) => c.id));
          const used = new Set(state.episodes.flatMap((e) => (e.picks ?? []).filter((p) => p.playerId === me).map((p) => p.castawayId)));
          const pick = state.castaways.find((c) => !out.has(c.id) && !used.has(c.id)) ?? state.castaways.find((c) => !out.has(c.id));
          next.picks = [...(next.picks ?? []).filter((p) => p.playerId !== me), { playerId: me, castawayId: pick.id }];
        }
      }
      // alex's lineup for the next episode, still to set.
      const ahead = state.episodes[state.episodes.length - 1];
      if (key === "lineup" && S1.due?.includes("lineup") && ahead.lineups) ahead.lineups[state.players[0].id] = ahead.lineups[state.players[0].id].slice(0, 1);
      leagues[key] = (await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id, created_at) VALUES ($1, $2, $3, $4, $5, $6, '2026-09-20T12:00:00-04:00') RETURNING id", [name, `zt-hi-${key}`, `ZHI${key.slice(0, 3).toUpperCase()}`, JSON.stringify(state), owner, couchId])).rows[0].id;
      for (const [i, who] of players.entries()) await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)", [leagues[key], users[who], state.players[i].id, i ? "member" : "commissioner", S1.marks[who][S]?.[0] ?? s.through]);
    }
    await require("./new-fixture").linkCast(pool, s.seasonId);
    // A person's name on their seat, as profile.ts keeps it.
    for (const lid of Object.values(leagues)) {
      const { state } = (await pool.query("SELECT state FROM leagues WHERE id = $1", [lid])).rows[0];
      for (const p of state.players) p.name = p.name[0].toUpperCase() + p.name.slice(1);
      await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [lid, JSON.stringify(state)]);
    }
  }
  if (S1.plan) {
    const p = S1.plan;
    const planId = (await pool.query("INSERT INTO watch_plans (couch_id, season_id, episode, how, starts_at, created_by, created_at) VALUES ($1, $2, $3, 'live', $4, $5, $6) RETURNING id", [couchId, seasons[p.show].seasonId, p.ep, et(p.at), users[p.by], new Date(now - 6 * 3600_000)])).rows[0].id;
    for (const who of p.in) await pool.query("INSERT INTO watch_plan_people (plan_id, user_id, answer, invited, answered_at) VALUES ($1, $2, 'in', $3, now())", [planId, users[who], who !== p.by]);
  }
  // Here now: an open watch along, its last beat ahead of the real clock so it stays open while the frames are taken.
  for (const [who, key, ep] of S1.here ?? []) {
    const sid = (await pool.query("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, together, mode, clock_ms) VALUES ($1, $2, $3, $4, false, 'live', 0) RETURNING id", [seasons[key].seasonId, ep, couchId, users[who]])).rows[0].id;
    await pool.query("INSERT INTO watch_session_people (session_id, user_id, joined_at, seen_at) VALUES ($1, $2, now(), now() + interval '10 hours')", [sid, users[who]]);
  }
  if (S1.sport) {
    // The two real Cowboys games around this Sunday (ESPN's): last week's final, and the one that's on.
    const row = (event_id, name, starts, state, teams) => insert("sports_events", { provider: "zt-hi", league: "football/nfl", event_id, name, starts_at: starts, state, teams, final: state === "post", updated_at: new Date(now) }, {}, []);
    await row("401873040", "Dallas Cowboys at Indianapolis Colts", "2026-11-08T18:00:00Z", "post", [{ id: "11", home: true, name: "Indianapolis Colts", score: 23, winner: false, abbreviation: "IND" }, { id: "6", home: false, name: "Dallas Cowboys", score: 27, winner: true, abbreviation: "DAL" }]);
    await row("401873063", "San Francisco 49ers at Dallas Cowboys", "2026-11-15T21:25:00Z", "in", [{ id: "6", home: true, name: "Dallas Cowboys", score: 0, winner: false, abbreviation: "DAL" }, { id: "25", home: false, name: "San Francisco 49ers", score: 0, winner: false, abbreviation: "SF" }]);
    await pool.query("INSERT INTO sports_watching (user_id, couch_id, league, game_id, created_at) VALUES ($1, $2, 'football/nfl', '401873063', now() + interval '1 hour')", [users[S1.sport.watching], couchId]);
  }
  const fans = S1.fans ?? S1.sport?.fans ?? (/[34]$/.test(stage) && !["D3", "E3", "R3", "S3"].includes(stage) ? ["alex", "riley"] : []);
  const follows = arg("teams", "") ? arg("teams", "").split(",").map((x) => x.split(":")) : S1.sport ? [] : fans.map((w) => [w, "football/nfl", "17"]);
  const alone = arg("leagues", "").split(",").filter(Boolean).map((x) => x.split(":"));
  const own = await sport(pool, { couchId, users, owner, follows, alone, watching: S1.team, at: now });
  if (arg("holds", "yes") === "no") await pool.query("UPDATE user_settings SET hide_sports_scores = false WHERE user_id = $1", [owner]);
  const out = { stage, at: S1.at, couchId, users, leagues, seasons: Object.fromEntries(Object.values(seasons).map((s) => [s.key, { seasonId: s.seasonId, through: s.through, count: s.count }])), fans, game: own, watchingTeam: S1.team ?? null };
  fs.writeFileSync(path.join(DIR, "world.json"), JSON.stringify(out, null, 2));
  return out;
}

module.exports = { up, down, STAGES };

if (require.main === module) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const pool = new Pool({ connectionString: DB });
  (async () => {
    if (args[0] === "down") {
      await down(pool);
      fs.rmSync(CLOCK, { force: true });
      return console.log("[hub-i] down; the clock is now");
    }
    if (args[0] !== "up") throw new Error("usage: up --stage=A|B|D|D2|E|E2|F|G, or round 3's A3|B3|B4|C3|D3|E3|F3|F4|G3|L3|M3|N3|O3|R3|S3|T3|W3, or home below's H5|Q5|O5|S5|P5|B5|N5|T5 | down");
    const w = await up(pool, STAGE);
    // The people cut out of their shows' pictures, as our machine makes them; from what it kept, so only a first time takes a while.
    if (!args.includes("--nocuts")) {
      try {
        require("child_process").execFileSync(process.execPath, [path.join(__dirname, "..", "show-cuts.js"), `--show=${Object.keys(w.seasons).map((k) => `zt-hi-${k}`).join(",")}`], { stdio: ["ignore", "ignore", "inherit"] });
      } catch {
        console.log("[hub-i] no cut-outs: scripts/show-cuts.py says what it needs");
      }
    }
    console.log(`[hub-i] ${w.stage} up at ${w.at}: ${Object.entries(w.seasons).map(([k, s]) => `${k} ${s.through}/${s.count}`).join(", ")}; sign in as zt_hi_${Object.keys(w.users)[0]}`);
  })()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
