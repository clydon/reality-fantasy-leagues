// A show's own sources, read for one episode (src/lib/game/sources; docs/PLAN-diy.md decision 13). For a season and an
// episode: the pages ChatGPT is pointed at first, and for each source a program can read (survivoR, for Survivor) its files
// fetched and read into the show's checklist, compared field by field with the newest research the season already holds.
//
//   node db/show-sources.js <show_seasons.id> <episode> [--db=<database name, in place of .env.local's>] [--json]
//
// A LOOK, for now: it writes nothing to the database. Filing a source's answer as a voice of its own (beside a couch's, under
// the trust rule) is the plan's next step for this file, with the hourly job that already reads sports calling it.
// Files are kept an hour in the temp folder (survivoR's are 20 MB together), so looking at several episodes fetches once.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const Research = require("./episode-research.js");
const Sources = require("../src/lib/game/sources/index.js");
const Codes = require("../src/lib/game/formats/answer-codes.js");

const args = process.argv.slice(2);
const opt = (name) => (args.find((a) => a.startsWith(`--${name}=`)) || "").slice(name.length + 3) || null;
const [seasonId, episodeArg] = args.filter((a) => !a.startsWith("--"));
const episode = Number(episodeArg);
if (!seasonId || !episode) {
  console.error("usage: node db/show-sources.js <show_seasons.id> <episode> [--db=<name>] [--json]");
  process.exit(1);
}
const DB = opt("db") ? String(process.env.AUTH_DATABASE_URL || "").replace(/\/[^/?]+(\?|$)/, `/${opt("db")}$1`) : process.env.AUTH_DATABASE_URL;
const KEEP_MS = 60 * 60 * 1000;

/** A source's file, from the temp folder when it was fetched within the hour. */
async function table(source, t) {
  const file = path.join(os.tmpdir(), "gys-show-sources", `${source.id}-${t.name}.json`);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < KEEP_MS) return JSON.parse(fs.readFileSync(file, "utf8"));
  const res = await fetch(t.url, { headers: { "User-Agent": "show-sources (a hobby TV fantasy app; reads once an hour at most)" }, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${source.id}: ${t.name} answered ${res.status}`);
  const text = await res.text();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return JSON.parse(text);
}

async function readFeed(source, ask) {
  const tables = {};
  for (const t of source.feed.tables) tables[t.name] = await table(source, t);
  return source.feed.read(tables, ask);
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  try {
    const row = (await pool.query("SELECT s.slug, s.name, ss.season_number AS number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId])).rows[0];
    if (!row) throw new Error(`no season ${seasonId}`);
    const show = { name: row.name };
    const ctx = await Research.resolveSeasonResearchContext(pool, row.slug, row.number, episode);
    const data = ctx.format.data;
    if (!data || !data.research || !data.research.checklist) throw new Error("this season's rulebook has no checklist as data");
    const { checklist, episodeFields = [] } = data.research;
    const pages = Sources.pagesFor(show, { season: row.number, episode });
    console.log(`${row.name} ${row.number}, episode ${episode}: ${ctx.castNames.length} people still in`);
    console.log(pages.length ? `ChatGPT reads first: ${pages.map((p) => `${p.url} (${p.source})`).join(", ")}` : "no page of its own for ChatGPT to read first");
    const feeds = Sources.feedsFor(show);
    if (!feeds.length) console.log("no source a program can read: ChatGPT's answer is the way");
    const stored = (
      await pool.query(
        `SELECT er.payload, er.source, er.researched_at FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
         WHERE ss.id = $1 AND er.episode_number = $2 AND er.withdrawn_at IS NULL AND jsonb_array_length(COALESCE(er.payload->'castaways', '[]'::jsonb)) > 0
         ORDER BY er.researched_at DESC LIMIT 1`,
        [seasonId, episode]
      )
    ).rows[0];
    for (const source of feeds) {
      const answer = await readFeed(source, {
        show: Sources.covers(source, show),
        season: row.number,
        episode,
        people: ctx.castNames,
        checklist,
        episodeFields,
        exitMethods: data.exitMethods || [],
        hasMerge: !!ctx.format.hasMerge,
      });
      console.log(`\n${source.name} (${source.credit})`);
      if (!answer.found) {
        console.log(`  doesn't have episode ${episode} yet: it has through episode ${answer.through}`);
        continue;
      }
      const payload = Codes.toPayload(answer, { checklist, episodeFields, confidence: "high" });
      if (args.includes("--json")) console.log(JSON.stringify(payload, null, 2));
      console.log(`  has through episode ${answer.through}; answers ${answer.answered.length} of the checklist's questions for ${answer.people.length} people`);
      console.log(`  can't answer: ${answer.unanswered.join(", ") || "nothing"}`);
      if (answer.unmatched.length) console.log(`  NOT MATCHED to its people: ${answer.unmatched.join(", ")}`);
      const left = answer.people.filter((p) => p.leftTheGame === "yes").map((p) => `${p.name} (${p.exitMethod})`);
      console.log(`  left: ${left.join(", ") || "nobody"}`);
      if (answer.repeats.length) console.log(`  a second answer kept for: ${answer.repeats.map((r) => `${r.name}'s ${r.key} (${r.value})`).join(", ")}`);
      if (!stored) continue;
      const was = new Map((stored.payload.castaways || []).map((c) => [String(c.name).toLowerCase(), c]));
      let same = 0;
      const differ = [];
      for (const p of answer.people) {
        const old = was.get(p.name.toLowerCase());
        if (!old) continue;
        for (const k of answer.answered) {
          if (!(k in old)) continue;
          const a = p[k];
          const b = old[k];
          const alike = a === b || (a == null && b == null) || (typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase());
          if (alike) same++;
          else differ.push(`    ${p.name} · ${k}: ${source.id} ${JSON.stringify(a)}, held ${JSON.stringify(b)}`);
        }
      }
      console.log(`  against the research the season holds (${stored.source}, ${stored.researched_at.toISOString().slice(0, 10)}): ${same} the same, ${differ.length} differ`);
      for (const line of differ) console.log(line);
    }
  } finally {
    await pool.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
