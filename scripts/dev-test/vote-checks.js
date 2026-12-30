/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts here */
// The checks an episode's answer is held to before it's scored (formats/votes.js clearLooseVotes, formats/for-all.js), run over every answer kept: how many
// each would clear or say, by kind and show. An answer that's been right for months and is cleared means a check is too strong. Reads a local database,
// writes nothing.
//
//   node scripts/dev-test/vote-checks.js --db=<name> [--cleared]     --cleared: the nights something is cleared, by season and episode (spoilers)
require("dotenv").config({ path: ".env.local", quiet: true });
const { Client } = require("pg");
const Formats = require("../../src/lib/game/formats/index.js");
const { attendanceOf } = require("../../src/lib/game/formats/rules.js");
const { clearLooseVotes } = require("../../src/lib/game/formats/votes.js");
const { oneForAll } = require("../../src/lib/game/formats/for-all.js");
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
if (arg("db")) url.pathname = `/${arg("db")}`;
(async () => {
  const db = new Client(url.href);
  await db.connect();
  const { rows } = await db.query(
    `SELECT s.name, er.season_number AS season, er.episode_number AS ep, er.payload, r.compiled, r.reader FROM episode_research er JOIN shows s ON s.id = er.show_id
       JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number JOIN rulebooks r ON r.id = ss.rulebook_id
      WHERE er.source = 'combined' AND r.compiled IS NOT NULL ORDER BY 1, 2, 3`
  );
  const tally = {};
  let read = 0;
  for (const r of rows) {
    const format = Formats.formatForRulebook(r.compiled, r.reader);
    const names = new Map((r.payload.castaways || []).map((c) => [String(c.name).toLowerCase(), c.name]));
    read++;
    for (const s of [...clearLooseVotes(r.payload, format, (n) => names.get(String(n).toLowerCase()) ?? null, attendanceOf(format.data)), ...oneForAll(r.payload, format)]) {
      const kind = /at once/.test(s) ? "one for all" : /nobody is recorded/.test(s) ? (/ voters\)/.test(s) ? "more votes than voters" : "a vote from nobody") : /given no votes/.test(s) ? "none, but named" : "a count short of the ballots";
      const did = /: cleared/.test(s) ? "cleared" : "said";
      const at = ((tally[r.name] ??= {})[`${kind}: ${did}`] ??= 0) + 1;
      tally[r.name][`${kind}: ${did}`] = at;
      if (did === "cleared" && process.argv.includes("--cleared")) console.log(`${r.name} ${r.season} episode ${r.ep}: ${s}`);
    }
  }
  console.log(`${read} answers`, tally);
  await db.end();
})().catch((e) => { console.error(e); process.exit(1); });
