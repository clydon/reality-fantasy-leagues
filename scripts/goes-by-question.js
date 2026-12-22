/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// What a season's people go by, asked and read by hand (src/lib/game/formats/goes-by.js; src/lib/server/goes-by.ts asks it by itself on
// the bot's clock): prints the very question our bot would be asked, and what its answers would fill in, to try on a real season before
// it ships or when a name looks wrong. Reads only, whatever it's given: it writes nothing anywhere.
//
//   node scripts/goes-by-question.js <show slug> <season number>        the question for a season in this folder's database
//   node scripts/goes-by-question.js --names="Danny Kilby, Thien An Nguyen, ..." --show=Survivor --season=51 [--network=CBS] [--year=2026] [--name=...]
//                                                                       the same for names typed here: no database needed
//   ... --read=<first answer's file>[,<second answer's file>]           what they'd fill in, with the sentence that shows it, and what
//                                                                       they said that's left out, and why. One file: what that one
//                                                                       answer alone would be believed about.
//
//   node scripts/goes-by-question.js survivor 51 > question.txt         then ask it, twice, and:
//   node scripts/goes-by-question.js survivor 51 --read=a.txt,b.txt
//
// The season's form needs .env.local (AUTH_DATABASE_URL). Only people nobody has said anything about are asked about, as the bot's are:
// not one with a nickname in quotes in their name, set by hand on the desk, or locked.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { buildGoesByPrompt, readGoesBy, agreeGoesBy } = require("../src/lib/game/formats/goes-by.js");

const args = process.argv.slice(2);
const opt = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || null;
const [slug, number] = args.filter((a) => !a.startsWith("--"));

async function question() {
  if (opt("names")) {
    const names = opt("names").split(",").map((n) => n.trim()).filter(Boolean);
    if (!opt("show") || !Number(opt("season"))) throw new Error("--names needs --show and --season too");
    return {
      cast: names.map((name, i) => ({ id: String(i), name, goesBy: null, ask: true })),
      prompt: buildGoesByPrompt({ show: opt("show"), number: Number(opt("season")), name: opt("name"), network: opt("network"), year: opt("year"), names }),
    };
  }
  if (!slug || !Number(number)) throw new Error("which season? <show slug> <season number>, or --names=... --show=... --season=...");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
  const { pool } = jiti("../src/lib/server/pool.ts");
  try {
    const { rows } = await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [slug, Number(number)]);
    if (!rows[0]) throw new Error(`${slug} ${number} isn't in this database`);
    const q = await jiti("../src/lib/server/goes-by.ts").goesByQuestion(rows[0].id);
    if (!q) throw new Error(`nobody to ask about in ${slug} ${number}: everyone's name is known, or there's no cast`);
    return q;
  } finally {
    await pool.end();
  }
}

(async () => {
  const q = await question();
  if (!opt("read")) return void console.log(q.prompt);
  const reads = opt("read").split(",").map((f) => ({ file: f.trim(), ...readGoesBy(fs.readFileSync(f.trim(), "utf8"), q.cast) }));
  const { fills, left } = agreeGoesBy(reads[0].heard, reads[1] ? reads[1].heard : [], q.cast);
  console.log(fills.length ? "Filled in:" : "Nobody filled in.");
  for (const f of fills) console.log(`  ${f.name} goes by ${f.goesBy}: “${f.says}”`);
  const out = [...reads.flatMap((r) => r.left.map((l) => ({ ...l, file: r.file }))), ...left];
  if (out.length) console.log("Left out:");
  for (const l of out) console.log(`  ${l.name}: “${l.said}” ${l.why}${l.file ? ` (${path.basename(l.file)})` : ""}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
