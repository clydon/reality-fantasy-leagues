// The writer spike's orders: what a reader hands back (an ORDER, a choice from the menu: a base, its changes and their controls, the
// questions), made into a game through the gallery's catalog, no spec ever written by hand. It lives in the app's library since
// Describe's small ask went live (docs/PLAN-describe-anything.md D3): src/lib/game/game-words/order/order.js, where the order's form
// is written out. This file is it for the spike's readers and scorers (words.js, meaning.js, writer-eval.js, describe-bank.js).
//
// Needs: the repo only. CommonJS.
//   const O = require("./order.js");  O.build(order, pg) -> { spec, problems, check, ok }   O.applyOps(order, ops) -> order
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, like the catalog (src/lib/game/start-gallery) */
const path = require("path");
const ROOT = path.join(__dirname, "..", "..", "..");

module.exports = require(path.join(ROOT, "src", "lib", "game", "game-words", "order", "order.js"));
