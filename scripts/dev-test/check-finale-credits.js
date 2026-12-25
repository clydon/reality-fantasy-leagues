/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: every finished season's last-vote credits (scripts/finale-credits.js's files) put in on a throwaway copy of production by the site's own way in
// (src/lib/server/library/finale.ts), and held to doing that and nothing else.
//
//   node scripts/restore-leagues.js <backup> --into=restore_fix_<name>
//   node scripts/dev-test/check-finale-credits.js --db=restore_fix_<name> [--dir=<the library, else ~/.gys/library>]
//
//   a try            writes nothing
//   for real         what's new is what the files say, to the credit: only votes' own moments, only in the episode each season is won in, only for people the
//                    vote didn't send home. No result there before is gone or different, and no game anywhere is touched
//   again            nothing
//   somebody plays   a season with a game on it, one still going, a file about another episode, and one with a person sent home by the vote, are refused
//   Undo             from the desk's History, one season's are out and everything else stays
//
// Prints seasons and counts, never a name. The copy is left with them in. Exits 1 on a failure.
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
const arg = (k, d = "") => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
if (!/^restore_fix_\w+$/.test(arg("db"))) throw new Error("--db is a copy made for this (restore_fix_<name>)");
const u = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) throw new Error("only on a database on this machine");
u.pathname = `/${arg("db")}`;
for (const k of ["ANTHROPIC_API_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "RESEND_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY"]) process.env[k] = "";
process.env.AUTH_DATABASE_URL = u.toString();
process.env.LIBRARY_KEY = require("crypto").randomBytes(32).toString("hex");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const DIR = arg("dir", path.join(os.homedir(), ".gys", "library"));
const files = fs.readdirSync(DIR).filter((d) => fs.existsSync(path.join(DIR, d, "finale.json"))).map((d) => JSON.parse(fs.readFileSync(path.join(DIR, d, "finale.json"), "utf8")));
let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 600)})`}`);
};

(async () => {
  const { pool } = jiti("../../src/lib/server/db.ts");
  // Through the route itself, as scripts/server/library-post.js asks it on the server.
  const { POST } = jiti("../../src/app/api/library/import/route.ts");
  const addFinale = async (finale, { go }) =>
    (await POST(new Request("http://127.0.0.1/api/library/import", { method: "POST", headers: { "x-forwarded-for": "127.0.0.1", authorization: `Bearer ${process.env.LIBRARY_KEY}` }, body: JSON.stringify({ finale, go }) }), {})).json();
  const { undoDesk } = jiti("../../src/lib/server/desk-undo.ts");
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const picture = async () => ({
    results: new Map((await q("SELECT id, season_id, episode_number AS ep, kind, castaway_name AS name, event_type AS type, status, method, applied, units, jury_votes FROM season_decisions")).map((r) => [r.id, r])),
    games: (await q("SELECT md5(string_agg(id::text || state::text, '' ORDER BY id)) AS h FROM leagues"))[0].h,
    applied: (await q("SELECT count(*)::int AS n FROM league_applied_decisions"))[0].n,
    told: (await q("SELECT count(*)::int AS n FROM notifications"))[0].n,
    lines: (await q("SELECT count(*)::int AS n FROM admin_changes"))[0].n,
  });
  const live = (p) => new Map([...p.results].filter(([, r]) => r.status === "accepted"));
  const word = { zero: /ZeroVotes$|^zeroVotesSafe$/, survived: /SurvivedVotes$|^survivedVotes$/, with: /VotedWithMajority$|^votedWithMajority$/, against: /VotedAgainstMajority$|^votedAgainstMajority$/ };
  try {
    const before = await picture();
    const seasons = new Map((await q("SELECT ss.id, s.slug, ss.season_number AS n FROM show_seasons ss JOIN shows s ON s.id = ss.show_id")).map((r) => [`${r.slug} ${r.n}`, r.id]));
    const here = files.filter((f) => seasons.has(`${f.show} ${f.season}`));
    const tries = [];
    for (const f of here) tries.push([f, await addFinale(f, { go: false })]);
    const same = (a, b) => JSON.stringify([...a.results]) === JSON.stringify([...b.results]) && a.games === b.games && a.applied === b.applied && a.told === b.told && a.lines === b.lines;
    check(same(before, await picture()), `a try of ${here.length} files (of ${files.length}: the others' seasons aren't here) writes nothing`);
    for (const [f, r] of tries) if (r.problems.length) console.log(`      ${f.name}: ${r.problems.join("; ")}`);
    const good = tries.filter(([, r]) => !r.problems.length).map(([f]) => f);
    const t = Date.now();
    for (const f of good) await addFinale(f, { go: true });
    const after = await picture();
    console.log(`      ${good.length} seasons in ${((Date.now() - t) / 1000).toFixed(0)} s`);
    const [a, b] = [live(before), live(after)];
    check([...before.results].every(([id, r]) => { const now = after.results.get(id); return now && (JSON.stringify(now) === JSON.stringify(r) || (r.status !== "accepted" && now.status === "accepted")); }), "every result that was there is there, as it was");
    const fresh = [...b].filter(([id]) => !a.has(id)).map(([, r]) => r);
    const said = good.flatMap((f) => f.adds.map((x) => ({ ...x, season: seasons.get(`${f.show} ${f.season}`), ep: f.episode })));
    const known = (x) => [...a.values()].some((r) => r.season_id === x.season && r.ep === x.ep && r.kind === "event" && r.name === x.name && word[x.was].test(r.type));
    const due = said.filter((x) => !known(x));
    check(fresh.length === due.length && due.every((x) => fresh.some((r) => r.season_id === x.season && r.ep === x.ep && r.kind === "event" && r.name === x.name && word[x.was].test(r.type))), `what's new is what the files say, to the credit (${fresh.length})`, [fresh.length, due.length]);
    const won = new Map([...a.values()].filter((r) => r.kind === "elimination").map((r) => [r.season_id, 0]));
    for (const r of a.values()) if (r.kind === "elimination") won.set(r.season_id, Math.max(won.get(r.season_id), r.ep));
    check(fresh.every((r) => r.ep === won.get(r.season_id)), "only in the episode each season is won in");
    check(fresh.every((r) => { const out = [...a.values()].find((x) => x.season_id === r.season_id && x.kind === "elimination" && x.name === r.name && x.ep === r.ep); return out && !/^voted out$/i.test(out.method); }), "only for people who were there to the last night and whom no vote sent home");
    check(after.games === before.games && after.applied === before.applied && after.told === before.told, "no game anywhere is touched, and nobody's told");
    check(after.lines - before.lines === new Set(due.map((x) => x.season)).size, "one line a season in the desk's History", after.lines - before.lines);
    for (const f of good) await addFinale(f, { go: true });
    check(same(after, await picture()), "the same files again change nothing");

    // ---------- what's refused ----------
    const [played] = await q(`SELECT s.slug, ss.season_number AS n FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.deleted_at IS NULL AND ss.status = 'completed' AND s.kind IS DISTINCT FROM 'sport' LIMIT 1`);
    const no = async (file, why, what) => {
      const r = await addFinale(file, { go: true });
      check(why.test(r.problems.join(" ")) && same(after, await picture()), what, r.problems);
    };
    await no({ ...good[0], show: played.slug, season: played.n }, /somebody plays it/, "a season somebody plays is refused");
    await no({ ...good[0], episode: good[0].episode - 1 }, /won in Episode/, "so is a file about another episode");
    const out = [...a.values()].find((r) => r.season_id === seasons.get(`${good.at(-1).show} ${good.at(-1).season}`) && r.kind === "elimination" && r.ep === good.at(-1).episode && /^voted out$/i.test(r.method));
    if (out) await no({ ...good.at(-1), adds: [{ name: out.name, was: "zero" }] }, /sent home by the vote/, "and one with somebody the vote sent home");
    await no({ finale: 1 }, /isn't a finale/, "and one that isn't one");

    // ---------- Undo ----------
    const [admin] = await q(`SELECT id, name, role FROM "user" WHERE role = 'admin' LIMIT 1`);
    const [line] = await q("SELECT id, entity_id FROM admin_changes ORDER BY created_at DESC LIMIT 1");
    await undoDesk(admin, line.id);
    const back = live(await picture());
    check([...b].filter(([id]) => !back.has(id)).every(([, r]) => r.season_id === line.entity_id) && [...back.values()].filter((r) => r.season_id === line.entity_id).length === [...a.values()].filter((r) => r.season_id === line.entity_id).length, "Undo takes one season's out and leaves the rest");
  } catch (e) {
    check(false, e.message, e.stack?.split("\n").slice(1, 5));
  } finally {
    await pool.end();
  }
  console.log(bad ? `\n${bad} failed` : "\neverything passes");
  process.exitCode = bad ? 1 : 0;
})();
