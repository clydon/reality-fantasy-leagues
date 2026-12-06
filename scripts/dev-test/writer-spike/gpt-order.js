// Describe's small ask (docs/PLAN-describe-anything.md D3): GPT chooses from the Start-a-game gallery's menu (an ORDER: a base, its
// changes and their controls, the questions; order.js) instead of writing a whole game, so the request carries the menu in brief
// rather than the engine's manual; our catalog builds the game from the order and the engine checks it, and when the words fit two
// or three games it answers with a choice ("Did you want this, or that?"). First a prototype here; since D3 went live (Describe's
// route asks it first for a show's first ask) it lives in the app's library, src/lib/game/game-words/order/index.js. This file is
// it for the dev scripts (describe-bank.js --reader=gpt-order, check-describe-choice.js, open-questions-asked.js), with its command
// line.
//
// Needs: the repo only (no AI here: something else asks); the command line reads Survivor 51's wizard page
// (.impeccable/mocks/wizard-r1/pages/s51.json). CommonJS.
//   const G = require("./gpt-order.js");  G.prompt(words, pg) -> string   G.read(answer, pg) -> { fit, order, built, spec, sure, choices, said, cant }
//   G.toResult(answer, pg, words) -> Describe's result   G.checkOrder(answer, pg, words) -> { result, refused }: the route's call
//   node scripts/dev-test/writer-spike/gpt-order.js --size       the prompt's size on each bank page, against today's request
//   node scripts/dev-test/writer-spike/gpt-order.js --examples   every worked example builds and plays on Survivor 51's page
//   node scripts/dev-test/writer-spike/gpt-order.js --print      the whole prompt for one request on Survivor 51
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, like the catalog (src/lib/game/start-gallery) */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..", "..");
const C = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "index.js"));
const G = require(path.join(ROOT, "src", "lib", "game", "game-words", "order", "index.js"));
const { prompt, read, menuText, pageText, EXAMPLES } = G;

module.exports = G;

// ---------- the command line ----------

if (require.main === module) {
  const args = process.argv.slice(2);
  const s51 = () => {
    const file = path.join(ROOT, ".impeccable", "mocks", "wizard-r1", "pages", "s51.json");
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    const page = raw.wizard ? raw.wizard.page : raw.page || raw;
    return C.pageFacts(page, { show: "Survivor 51", lastSeason: "<last season's game>", cast: (page.pack && page.pack.cast) || [] });
  };
  if (args.includes("--examples")) {
    const pg = s51();
    let bad = 0;
    for (const x of EXAMPLES) {
      const r = read(x.answer, pg);
      const ok = r.built && r.built.ok;
      if (!ok) bad++;
      console.log(`${ok ? "ok  " : "BAD "} ${r.fit.padEnd(6)} ${String(r.order && r.order.base).padEnd(11)} ${x.words.slice(0, 70)}${ok ? "" : `\n      ${JSON.stringify(r.why).slice(0, 200)}`}`);
    }
    console.log(bad ? `${bad} example(s) don't build` : "every example builds and plays");
    process.exit(bad ? 1 : 0);
  }
  if (args.includes("--print")) {
    console.log(prompt("guess the winner and the final three", s51()));
    process.exit(0);
  }
  const pg = s51();
  const p = prompt("guess the winner and the final three, 3 points for the winner", pg);
  console.log(`the small request on Survivor 51: ${p.length} characters (about ${Math.round(p.length / 4)} tokens); the menu ${menuText().length}, the page ${pageText(pg).length}`);
}
