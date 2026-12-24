// Dev-only: a made-up season as one file, for checks of the show library (docs/PLAN-show-library.md): ZT Big House 3, ten people, four episodes out and
// a fifth to come, played by the Big Brother rulebook in this repo. Nothing in it is anybody's. Give another its own TVmaze ids (99000xx) through `o`.
//
//   const { fileOf, CAST, day } = require("./library-fixture");
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
const DAY = 86_400_000;
const day = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const CAST = ["Ada Moat", "Bea Tower", "Cal Keep", "Dot Gate", "Eli Hall", "Fay Spire", "Gus Weir", "Hal Ford", "Ivy Glen", "Jo Marsh"];
const airs = [-30, -23, -16, -9, 2];

/** A season as one file (src/lib/game/season-file.ts), whole but for its readers' answers. `o`: what's different about yours. */
function fileOf(o = {}) {
  const { blocks } = require("../../src/lib/game/formats/library/big-brother.rulebook.json");
  const { momentsFor } = require("../../src/lib/game/formats/rulebook-moments.js");
  const S = require("../../src/lib/game/formats/rulebook-scores.js");
  const rung = Object.keys(S.LADDER)[4] ?? "edge";
  const scores = Object.fromEntries(momentsFor(blocks).map((m) => [m.id, { rung: rung === "perUnit" || m.counted === "perUnit" ? "perUnit" : "edge", rarity: "mostEpisodes", ...(m.counted === "perUnit" ? { points: 0.5 } : {}), why: "A small edge" }]));
  return {
    v: 1,
    made: day(0),
    show: { tv: { id: 9900001, name: "ZT Big House", type: "Reality", genres: [], status: "Running", premiered: "2020-01-01", url: "https://www.tvmaze.com/shows/9900001", network: { name: "ZTV", country: { code: "US", timezone: "America/New_York" } }, schedule: { time: "20:00", days: ["Thursday"] } }, tmdb: 990001, art: { poster: "https://image.tmdb.org/t/p/w500/zt.jpg", backdrop: "https://image.tmdb.org/t/p/w1280/ztb.jpg", logo: null }, subreddit: null },
    season: {
      tv: { id: 9900003, number: 3, episodeOrder: 5, premiereDate: day(airs[0]), endDate: day(airs[4]) },
      episodes: airs.map((d, i) => ({ id: 9900100 + i, season: 3, number: i + 1, type: "regular", name: `Night ${i + 1}`, airdate: day(d), airstamp: `${day(d)}T01:00:00Z`, runtime: 60 })),
      art: null,
    },
    rules: { answer: { ...blocks, show: "ZT Big House", customMoments: blocks.customMoments ?? [] } },
    scores: { answer: { schema: 1, scores, add: [], leftOut: [] } },
    cast: { from: "chat", answer: { castaways: CAST.map((name, i) => ({ name, goesBy: "", photoUrl: i < 9 ? `https://example.com/${i}.jpg` : "", properties: {}, bio: { hometown: "Moatville", age: 30 + i, line: "Made up" } })), sources: [] }, credits: CAST.map((n) => ({ names: [n], photo: null })) },
    episodes: [1, 2, 3, 4].map((n) => ({ n, recap: { headline: `Night ${n}, told`, summary: `What happened on night ${n}, made up.` }, readers: [] })),
    unknown: [],
    ...o,
  };
}

module.exports = { DAY, day, CAST, airs, fileOf };
