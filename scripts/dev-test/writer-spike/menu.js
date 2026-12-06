// The writer spike's menu (the reader spike: how far a reader with no generative AI gets at turning a typed request into a game).
// The Start-a-game gallery's catalog (src/lib/game/start-gallery) is a closed menu that reaches every value the engine plays, so
// "words to a game" is choosing from it: a base, its changes, and their controls' values. The menu laid out as data a reader can
// match against lives in the app's library since Describe's small ask went live (docs/PLAN-describe-anything.md D3):
// src/lib/game/game-words/order/menu.js. This file is it for the spike's readers (words.js, meaning.js), with its command line.
//
// Needs: nothing but the repo (no database, no network). CommonJS, like the catalog.
//
//   const M = require("./menu.js");  M.menu()  M.pageMenu(pg)  M.slotsFor(changeId)  M.optionLabel(changeId, controlId, value)
//   node scripts/dev-test/writer-spike/menu.js            print the menu's size and a sample of each part
//   node scripts/dev-test/writer-spike/menu.js --all      print every entry
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, like the catalog (src/lib/game/start-gallery) */
const path = require("path");
const ROOT = path.join(__dirname, "..", "..", "..");
const M = require(path.join(ROOT, "src", "lib", "game", "game-words", "order", "menu.js"));

module.exports = M;

if (require.main === module) {
  const m = M.menu();
  const all = process.argv.includes("--all");
  const n = (xs) => (all ? xs : xs.slice(0, 6));
  console.log(`bases ${m.bases.length} (ready ${m.bases.filter((b) => b.state === "ready").length}, coming ${m.bases.filter((b) => b.state === "coming").length}, needs ${m.bases.filter((b) => b.state === "needs").length}, sport ${m.bases.filter((b) => b.sport).length}); changes ${m.changes.length}; controls ${m.controls.length}; options ${m.options.length}; numeric slots ${m.slots.length}; question kinds ${m.questions.length}; question controls ${m.questionControls.length}`);
  for (const b of n(m.bases)) console.log(`  base ${b.id} [${b.cat}, ${b.kind || b.state}] ${b.name}: ${b.plain}`);
  for (const c of n(m.changes)) console.log(`  change ${c.id} [${c.rowName}${c.kinds ? `, ${c.kinds.join("/")}` : ""}${c.coming ? `, coming ${c.coming}` : ""}] ${c.name}: ${c.line}`);
  for (const k of n(m.slots)) console.log(`  slot ${k.key} "${k.label}" ${k.slot.min}..${k.slot.max}${k.options.length ? ` (${k.options.map((o) => o.label).join(", ")})` : ""}`);
  for (const q of n(m.questions)) console.log(`  question ${q.id}: ${q.name} (${q.answer}, ${q.settle.by}:${q.settle.take || ""})`);
}
