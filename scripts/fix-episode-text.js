// An episode's write-up corrected by hand (season_episodes.headline and .summary: episode-recaps.ts writes them, Tonight's Last
// time and the reveal read them), for when the AI's text says something the accepted results don't. The results themselves are
// never touched here: a wrong result goes through the desk's Check the results, which re-scores and tells players. First used
// for Survivor 51's Episodes 1 and 12 (the user, 2026-12-21: "yes, fix the Survivor 51 write-ups").
//
//   node scripts/fix-episode-text.js <fixes.json> [--expect=<fingerprint>] [--apply] [--production]
//
// The file is a list of { show, season, episode, headline?, summary? }: the show by its name, the season's number, the episode's
// number, and the whole new text of each field to change (a field left out isn't touched). Each headline is one clean line of
// HEADLINE_MAX (45) characters (recap-text.ts plainHeadline); each summary one clean paragraph of 1,000 or fewer.
//
// Dry by default: prints each field's text now and after, and a fingerprint of both. `--expect=<fingerprint>` says whether the
// database still reads as that dry run did. `--apply` needs `--expect`: in one transaction it locks the named episodes, reads
// them again, refuses unless the fingerprint is the same (no blind overwrite: text changed since the dry run is never written
// over), writes only the named fields of the named episodes, reads them back and commits.
//
// The database is AUTH_DATABASE_URL (.env.local's, or set by a clipboard window, never on the command line). One that isn't
// local is refused unless `--production` says so; production only with the user's OK, through a window like
// .session-loop/fix-s51-writeups.ps1 (in the main folder). Nothing here prints the connection string.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { HEADLINE_MAX, plainHeadline, plainRecap } = jiti("../src/lib/game/recap-text.ts");

const SUMMARY_MAX = 1000; // season_episodes.summary's check
const FIELDS = ["headline", "summary"];
const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/;

/** The fixes file's list, each one checked; throws with the first thing wrong. */
function checkFixes(input) {
  const list = Array.isArray(input) ? input : null;
  if (!list || !list.length) throw new Error("the file must be a non-empty list of { show, season, episode, headline?, summary? }");
  const seen = new Set();
  return list.map((f, i) => {
    const at = `fix ${i + 1}`;
    if (!f || typeof f !== "object" || Array.isArray(f)) throw new Error(`${at}: not an object`);
    const extra = Object.keys(f).filter((k) => !["show", "season", "episode", ...FIELDS].includes(k));
    if (extra.length) throw new Error(`${at}: only headline and summary can be changed (not ${extra.join(", ")})`);
    if (typeof f.show !== "string" || !f.show.trim()) throw new Error(`${at}: no show`);
    if (!Number.isInteger(f.season) || f.season < 1) throw new Error(`${at}: the season is a whole number`);
    if (!Number.isInteger(f.episode) || f.episode < 1) throw new Error(`${at}: the episode is a whole number`);
    if (!FIELDS.some((k) => k in f)) throw new Error(`${at}: nothing to change (give a headline, a summary or both)`);
    if ("headline" in f && (typeof f.headline !== "string" || plainHeadline(f.headline) !== f.headline))
      throw new Error(`${at}: the headline must be one clean line of 4 to ${HEADLINE_MAX} characters, no full stop at the end`);
    if ("summary" in f && (typeof f.summary !== "string" || !f.summary || f.summary.length > SUMMARY_MAX || plainRecap(f.summary) !== f.summary))
      throw new Error(`${at}: the summary must be one clean paragraph of 1 to ${SUMMARY_MAX} characters (no links, no doubled or edge spaces)`);
    const key = `${f.show.trim().toLowerCase()}|${f.season}|${f.episode}`;
    if (seen.has(key)) throw new Error(`${at}: ${f.show} ${f.season}, Episode ${f.episode} is named twice`);
    seen.add(key);
    return { show: f.show.trim(), season: f.season, episode: f.episode, set: Object.fromEntries(FIELDS.filter((k) => k in f).map((k) => [k, f[k]])) };
  });
}

/** Each named field's text now and after, from the fixes and what the database holds (rowsFor(fix): its matching episodes). */
function planOf(fixes, rowsFor) {
  return fixes.map((f) => {
    const rows = rowsFor(f);
    const name = `${f.show} ${f.season}, Episode ${f.episode}`;
    if (rows.length !== 1) throw new Error(`${name}: ${rows.length ? `${rows.length} episodes match` : "no such episode"}`);
    const row = rows[0];
    if (!row.summary) throw new Error(`${name} has no write-up to correct`);
    return { name, seasonId: row.season_id, number: row.number, fields: Object.entries(f.set).map(([field, after]) => ({ field, before: row[field] ?? null, after })) };
  });
}

/** One short hash over every named field's text now and after, in the file's order: a dry run and an apply agree only when both
 *  read the same text and mean to write the same text. */
function fingerprint(plan) {
  const flat = plan.flatMap((e) => e.fields.map((x) => [e.seasonId, e.number, x.field, x.before, x.after]));
  return crypto.createHash("sha256").update(JSON.stringify(flat)).digest("hex").slice(0, 16);
}

/** What's to write: every field whose text isn't already the new text. */
const changesIn = (plan) => plan.map((e) => ({ ...e, fields: e.fields.filter((x) => x.before !== x.after) })).filter((e) => e.fields.length);

function printPlan(plan, log) {
  for (const e of plan)
    for (const x of e.fields) {
      log(`${e.name} · ${x.field}${x.before === x.after ? " (already says this)" : ""}`);
      log(`  now:   ${x.before ?? "(none)"}`);
      if (x.before !== x.after) log(`  after: ${x.after}`);
    }
}

const SELECT = `SELECT e.season_id, e.number, e.headline, e.summary
                  FROM season_episodes e JOIN show_seasons ss ON ss.id = e.season_id JOIN shows sh ON sh.id = ss.show_id
                 WHERE lower(sh.name) = lower($1) AND ss.season_number = $2 AND e.number = $3`;

async function readPlan(client, fixes, lock) {
  const found = [];
  for (const f of fixes) found.push((await client.query(`${SELECT}${lock ? " FOR UPDATE OF e" : ""}`, [f.show, f.season, f.episode])).rows);
  return planOf(fixes, (f) => found[fixes.indexOf(f)]);
}

async function main(args, log = console.log) {
  const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? null;
  const has = (k) => args.includes(`--${k}`);
  const [file] = args.filter((a) => !a.startsWith("--"));
  if (!file) throw new Error("usage: node scripts/fix-episode-text.js <fixes.json> [--expect=<fingerprint>] [--apply] [--production]");
  const fixes = checkFixes(JSON.parse(fs.readFileSync(file, "utf8")));
  const expect = opt("expect");
  const apply = has("apply");
  if (apply && !expect) throw new Error("--apply needs --expect=<fingerprint> from a dry run");
  const url = process.env.AUTH_DATABASE_URL || "";
  if (!url) throw new Error("no AUTH_DATABASE_URL");
  const local = LOCAL.test(url);
  if (!local && !has("production")) throw new Error("refusing a database that isn't local: say --production (and only with the user's OK)");
  log(`[fix-episode-text] ${local ? `local database ${new URL(url).pathname.slice(1)}` : "a remote database (--production)"}, ${apply ? "applying" : "dry run"}`);

  const { Client } = require("pg");
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    if (!apply) {
      const plan = await readPlan(client, fixes, false);
      printPlan(plan, log);
      const fp = fingerprint(plan);
      const changes = changesIn(plan);
      const n = changes.reduce((s, e) => s + e.fields.length, 0);
      log(`[fix-episode-text] would change ${n} field${n === 1 ? "" : "s"} in ${changes.length} episode${changes.length === 1 ? "" : "s"} · fingerprint ${fp}${expect ? (expect === fp ? " · matches --expect" : ` · DOES NOT match --expect ${expect}`) : ""}`);
      return expect && expect !== fp ? 2 : 0;
    }
    await client.query("BEGIN");
    try {
      const plan = await readPlan(client, fixes, true);
      const fp = fingerprint(plan);
      if (fp !== expect) {
        printPlan(plan, log);
        throw new Error(`the text now (fingerprint ${fp}) isn't what the dry run read (${expect}): nothing written`);
      }
      let n = 0;
      for (const e of changesIn(plan)) {
        const sets = e.fields.map((x, i) => `${x.field} = $${i + 3}`).join(", ");
        const same = e.fields.map((x, i) => `${x.field} IS NOT DISTINCT FROM $${i + 3 + e.fields.length}`).join(" AND ");
        const { rowCount } = await client.query(`UPDATE season_episodes SET ${sets} WHERE season_id = $1 AND number = $2 AND ${same}`, [
          e.seasonId,
          e.number,
          ...e.fields.map((x) => x.after),
          ...e.fields.map((x) => x.before),
        ]);
        if (rowCount !== 1) throw new Error(`${e.name}: ${rowCount} rows would change, not 1: nothing written`);
        n += e.fields.length;
      }
      const back = await readPlan(client, fixes, false);
      const wrong = back.flatMap((e) => e.fields.filter((x) => x.before !== x.after).map((x) => `${e.name} · ${x.field}`));
      if (wrong.length) throw new Error(`read back different (${wrong.join("; ")}): nothing written`);
      await client.query("COMMIT");
      printPlan(plan, log);
      log(`[fix-episode-text] wrote ${n} field${n === 1 ? "" : "s"} in ${changesIn(plan).length} episode${changesIn(plan).length === 1 ? "" : "s"} · read back the same`);
      return 0;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  } finally {
    await client.end();
  }
}

module.exports = { checkFixes, planOf, fingerprint, changesIn, main };

if (require.main === module)
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      // The message only: a pg error's detail never carries the string, but its stack isn't needed either.
      console.error(`[fix-episode-text] refused: ${err.message}`);
      process.exit(1);
    }
  );
