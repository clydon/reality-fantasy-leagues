/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// What's fun to count on a story, asked and read by hand (src/lib/game/formats/fun-counts.js; src/lib/server/fun-counts.ts asks it by itself on the bot's clock): prints the very question, and what
// an answer would come to, to try a change to its wording before it ships. Reads files only: no database, no bot, and nothing written.
//
//   node scripts/fun-counts-question.js --show="Scrubs" --season="season 1" [--today="Used magic;Met a creature"]     the question
//   ... --read=<an answer's file> [--names="Harry Potter,Ron Weasley"]                                                what's counted (*), the spares, and what code threw out, with why
//   ... --said=<a file of answers, a line each: { show, season, said }> [--names=...]                                 the same for every one
const fs = require("fs");
const { funCountsPrompt, readFunCounts, pickCounts } = require("../src/lib/game/formats/fun-counts.js");

const opt = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || null;
const names = (opt("names") || "").split(",").filter(Boolean);
function read(show, said) {
  try {
    const { picks, spares, out } = pickCounts(readFunCounts(said), { show, names });
    for (const p of picks) console.log(`  * ${p.label}  (${p.kind ?? "no kind"})`);
    for (const s of spares) console.log(`    ${s.label}  (${s.kind ?? "no kind"})`);
    for (const o of out) console.log(`  x ${o.label}: ${o.why}`);
  } catch (e) {
    console.log(`  ${e.message}`);
  }
}
if (opt("said")) for (const l of fs.readFileSync(opt("said"), "utf8").trim().split("\n")) {
  const j = JSON.parse(l);
  console.log(`${j.v ? `v${j.v} ` : ""}${j.show}, ${j.season}`);
  read(j.show, j.said);
} else if (!opt("show")) throw new Error("--show and --season, or --said");
else if (opt("read")) read(opt("show"), fs.readFileSync(opt("read"), "utf8"));
else console.log(funCountsPrompt({ show: opt("show"), season: opt("season") || "season 1", today: (opt("today") || "").split(";").filter(Boolean) }));
