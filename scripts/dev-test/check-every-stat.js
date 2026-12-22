// Dev-only: Castaways' Stats read (GET /api/seasons/[id]/every-stat; docs/PLAN-every-stat.md) on whichever stage episodes-lab-world.js has
// up, as each of its people (a player, someone behind, a watcher): nothing past their mark; every count the season's older stats read
// gives (the Cast table's, castStats: worked out apart from this one) is the same here; nothing that gives away a secret role on someone
// still in, by the results themselves (whoever the season records with the role); a night with no results is missing, never a zero.
//
//   BASE=http://localhost:3032 node scripts/dev-test/check-every-stat.js [--world=.ui-atlas/ti/world.json] [--print]
//
// `--print`: the first person's book, as the page lists it. Needs the world up and the app at BASE. Reads only; zt people only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { createJiti } = require("jiti");
const { api } = require("./browser");
const jiti = createJiti(__filename, { alias: { "@": path.resolve("src"), "@db": path.resolve("db") } });
const { allOf, bookOf, leadWords, numberOf, rankOf, totalOf } = jiti("@/lib/stats/every");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
let bad = 0;
const check = (ok, words) => {
  if (!ok) bad++;
  console.log(`  ${ok ? "ok " : "NOT"} ${words}`);
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const roles = new Set((await pool.query("SELECT castaway_name FROM season_decisions WHERE season_id = $1 AND kind = 'role' AND status = 'accepted'", [W.seasonId])).rows.map((r) => r.castaway_name));
  // What only the secret role's people have ever been recorded with, on this season (three times or more): one more way to know a telling one.
  const { rows: results } = await pool.query("SELECT DISTINCT episode_number AS ep, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'eventType', event_type) AS type FROM season_decisions WHERE season_id = $1 AND kind = 'event' AND status = 'accepted'", [W.seasonId]);
  const { rows: did } = await pool.query("SELECT event_type AS type, count(*)::int AS n, bool_and(castaway_name = ANY($2)) AS theirs FROM season_decisions WHERE season_id = $1 AND kind = 'event' AND status = 'accepted' GROUP BY 1", [W.seasonId, [...roles]]);
  const telling = new Set(did.filter((d) => d.theirs && d.n > 2).map((d) => d.type));
  await pool.end();
  for (const [i, who] of ["alex", "jordan", "casey"].entries()) {
    const me = await api({ user: `zt_nd_${who}`, pass: "zt-pass-12345", keep: true });
    const t0 = Date.now();
    const { status, body: read } = await me.call("GET", `/api/seasons/${W.seasonId}/every-stat?couch=${W.couchId}`);
    const ms = Date.now() - t0;
    const { body: old } = await me.call("GET", `/api/seasons/${W.seasonId}/stats?couch=${W.couchId}`);
    console.log(`${who}: ${status}, ${ms} ms, ${Math.round(JSON.stringify(read).length / 1024)} KB, through Ep ${read.mark}${read.missing?.length ? `, nothing in for ${read.missing.join(", ")}` : ""}`);
    if (status !== 200) {
      bad++;
      continue;
    }
    const book = bookOf(read, false);
    const past = [...read.did.map((d) => d[0]), ...read.left.map((l) => l[0]), ...read.votes.map((v) => v.ep), ...read.games.flatMap((g) => g.nights.map((n) => n[0]))].filter((n) => n > (old.seenThrough ?? Infinity));
    check(!past.length, "nothing past their mark");
    const off = [];
    for (const c of old.cast)
      for (const s of old.stats) {
        if (s.key === "points" || !book.by.has(s.key)) continue;
        const [was, now] = [c.counts[s.key] ?? 0, totalOf(book.by.get(s.key), book.who.get(c.name), allOf(book.mark))];
        if (was !== now) off.push(`${c.name} ${s.key}: ${was}, here ${now}`);
      }
    check(!off.length, `every count as the older read has it${off.length ? `: ${off.slice(0, 4).join("; ")}` : ""}`);
    const missing = old.stats.filter((s) => s.key !== "points" && !book.statOf(s.key)).map((s) => s.name);
    check(!missing.length, `nothing the older read counts is left out${missing.length ? `: ${missing.join(", ")}` : ""}`);
    // The season's own results, each somebody's that night here, but for what's a secret of someone still in.
    const secretly = new Set(read.parts.flatMap((p) => p.stats.filter((s) => s.secret).map((s) => s.key)));
    const has = new Set(read.did.map(([ep, p, key]) => `${ep}|${read.people[p].name}|${key}`));
    const lost = results.filter((r) => r.ep <= read.mark && !has.has(`${r.ep}|${r.name}|${r.type}`));
    const held = lost.filter((r) => read.people.find((p) => p.name === r.name)?.out === null && (secretly.has(r.type) || !book.by.has(r.type)));
    check(lost.length === held.length, `every result of the season is here (${results.filter((r) => r.ep <= read.mark).length}, ${held.length} held back)${lost.length > held.length ? `: not ${lost.filter((r) => !held.includes(r)).slice(0, 5).map((r) => `${r.name} ${r.type} Ep ${r.ep}`).join("; ")}` : ""}`);
    if (held.length) console.log(`      held back: ${[...new Set(held.map((r) => r.type))].join(", ")}`);
    const inNow = new Set(read.people.flatMap((p, k) => (p.out === null ? [k] : [])));
    const told = read.did.filter(([, p, key]) => inNow.has(p) && telling.has(key));
    check(!told.length, `nothing telling on anyone still in (${telling.size} kinds only the secret role has)${told.length ? `: ${told.map(([ep, p, k]) => `${read.people[p].name} ${k} Ep ${ep}`).join("; ")}` : ""}`);
    if (who === "casey") check(!read.games.length, "a watcher has no games' points");
    if (i || !args.includes("--print")) continue;
    console.log(`  Leaders: ${book.favourites.map((s) => `${s.label} (${leadWords(s, rankOf(s, book.people, allOf(book.mark)))} ${numberOf(s, rankOf(s, book.people, allOf(book.mark))[0])})`).join(" | ")}`);
    for (const p of book.parts) {
      console.log(`  ${p.label}`);
      for (const s of p.stats) {
        const rank = rankOf(s, book.people, allOf(book.mark));
        console.log(`    ${s.label}${s.unit === "faces" ? "" : rank.length ? `: ${leadWords(s, rank)} ${numberOf(s, rank[0])}` : ": none"}  [${s.unit}${s.bad ? ", setback" : ""}] ${s.key}`);
      }
    }
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exitCode = bad ? 1 : 0;
})();
