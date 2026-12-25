/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a season that hasn't started plays by its show's rules as they are now, the engine's own new ones included, without anybody saving them
// (db/rulebooks.js freshRules, freshenUnstarted), on a throwaway copy of production: every rulebook there before and after.
//
//   node scripts/restore-leagues.js <backup from before the engine's change> --into=restore_fix_<name>
//   node scripts/dev-test/check-fresh-rules.js --db=restore_fix_<name> [--want=the-traitors:6,australian-survivor:15]
//
//   what changes     only rulebooks of seasons that haven't started; not a word of their blocks, so what a person edited stays; the compiled rules are
//                    what those blocks compile to now. --want: seasons that must be among them. What's new in each is printed
//   a second run     nothing
//   a started one    given its old rules back and a premiere in the past, it keeps them; and one with a result does
//   last season's    a season made as last season's, nothing changed on it, takes what's changed on last season's since; edited by a person, it keeps
//                    its own and only the engine's part is new
//   a game on one    has the new rules too
//
// Everything it makes is taken out again, but the copy is left with its rules fresh. Prints PASS/FAIL; exits 1 on a failure.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const R = require("../../db/rulebooks.js");

const arg = (k, d = "") => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
if (!/^restore_fix_\w+$/.test(arg("db"))) throw new Error("--db is a copy made for this (restore_fix_<name>)");
const u = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) throw new Error("only on a database on this machine");
u.pathname = `/${arg("db")}`;
const pool = new Pool({ connectionString: u.toString() });
const q = async (sql, p) => (await pool.query(sql, p)).rows;
let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 500)})`}`);
};
const paths = (a, b, at = "") => {
  if (R.sameData(a, b)) return [];
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return [at];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => paths(a[k], b[k], at ? `${at}.${k}` : k));
};
const all = async () => new Map((await q("SELECT r.id, r.blocks, r.compiled, r.version, r.season_id, s.slug, ss.season_number AS n FROM rulebooks r LEFT JOIN show_seasons ss ON ss.id = r.season_id LEFT JOIN shows s ON s.id = ss.show_id")).map((r) => [r.id, r]));

(async () => {
  try {
    const before = await all();
    const did = await R.freshenUnstarted(pool);
    const after = await all();
    const moved = [...after.values()].filter((r) => !before.has(r.id) || before.get(r.id).version !== r.version || !R.sameData(before.get(r.id).compiled, r.compiled));
    console.log(`${before.size} rulebooks; brought up to date: ${did.seasons} seasons, ${did.games} games`);
    for (const r of moved) {
      const was = before.get(r.id);
      const name = `${r.slug ?? "a couch's own"} ${r.n ?? ""}`;
      check(!!was && !(await R.seasonStarted(pool, r.season_id)), `${name} hasn't started`);
      check(!!was && R.sameData(was.blocks, r.blocks), `${name}: not a word of what anybody wrote in it changed`);
      const row = await R.getRulebook(pool, r.id);
      check(R.sameData(R.compileChain(row, row.blocks, await R.inForceEdits(pool, r.id), row.phaseStarts || {}).data, r.compiled), `${name}: it's what those rules compile to now`);
      const rules = [...new Set(paths(was.compiled, r.compiled).map((p) => /^rules\.research\.(\d+)/.exec(p)?.[1] ?? p))].map((x) => (/^\d+$/.test(x) ? r.compiled.rules.research[x]?.award ?? `rule ${x}` : x));
      console.log(`      what's new: ${rules.join(", ")}`);
    }
    for (const w of arg("want").split(",").filter(Boolean)) check(moved.some((r) => `${r.slug}:${r.n}` === w), `${w} is among them`);
    const twice = await R.freshenUnstarted(pool);
    check(!twice.seasons && !twice.games && [...(await all()).values()].every((r) => after.get(r.id).version === r.version), "a second run changes nothing", twice);

    // ---------- one that has started ----------
    const one = moved.find((r) => r.season_id);
    if (one) {
      const [s] = await q("SELECT to_char(premiere_date, 'YYYY-MM-DD') AS premiere, status FROM show_seasons WHERE id = $1", [one.season_id]);
      const old = JSON.stringify(before.get(one.id).compiled);
      const kept = async (what) => {
        await R.ensureSeasonRulebook(pool, one.season_id);
        await R.freshenUnstarted(pool);
        check(R.sameData((await R.getRulebook(pool, one.id)).compiled, before.get(one.id).compiled), what);
      };
      await q("UPDATE rulebooks SET compiled = $2::jsonb, version = version + 1 WHERE id = $1", [one.id, old]);
      await q("UPDATE show_seasons SET premiere_date = current_date - 2 WHERE id = $1", [one.season_id]);
      await kept(`${one.slug} ${one.n}, had it premiered two days ago, keeps the rules it was made with`);
      await q("UPDATE show_seasons SET premiere_date = $2::date WHERE id = $1", [one.season_id, s.premiere]);
      const [d] = await q("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, event_type, status) VALUES ($1, 1, 'event', 'Zt Person', 'zt', 'accepted') RETURNING id", [one.season_id]);
      await kept("with a result in, it does too");
      await q("DELETE FROM season_decisions WHERE id = $1", [d.id]);
      await R.ensureSeasonRulebook(pool, one.season_id);
      check(R.sameData((await R.getRulebook(pool, one.id)).compiled, one.compiled), "and with neither, one look at it brings it up to date");
    }

    // ---------- made as last season's ----------
    const last = moved.find((r) => r.season_id && r.slug);
    if (last) {
      const [show] = await q("SELECT show_id FROM show_seasons WHERE id = $1", [last.season_id]);
      const next = crypto.randomUUID();
      await q("INSERT INTO show_seasons (id, show_id, season_number, name, status, premiere_date) VALUES ($1, $2, 990, 'Zt Next', 'upcoming', current_date + 400)", [next, show.show_id]);
      const lastBlocks = (await R.getRulebook(pool, last.id)).blocks;
      try {
        const book = async () => (await R.ensureSeasonRulebook(pool, next)).row;
        const made = await book();
        check(R.sameData(made.blocks, lastBlocks), "a season made as last season's");
        const say = (blocks, tagline) => ({ ...blocks, tagline });
        await R.saveBlocks(pool, last.id, say(lastBlocks, "Zt changed on last season's"), null);
        check((await book()).blocks.tagline === "Zt changed on last season's", "takes what's changed on last season's since");
        check((await book()).version === (await book()).version, "once");
        await R.saveBlocks(pool, made.id, say((await book()).blocks, "Zt a person's own"), "zt-person");
        await R.saveBlocks(pool, last.id, say(lastBlocks, "Zt changed again"), null);
        await q("UPDATE rulebooks SET compiled = jsonb_set(compiled, '{rules,research}', '[]'::jsonb), version = version + 1 WHERE id = $1", [made.id]);
        const mine = await book();
        check(mine.blocks.tagline === "Zt a person's own" && mine.compiled.rules.research.length > 0, "edited by a person, it keeps their words, and the engine's part is new");

        // ---------- a game on one ----------
        const [g] = await q("SELECT id, state FROM leagues WHERE deleted_at IS NULL AND settings->>'showId' = 'survivor' LIMIT 1");
        const [slug] = await q("SELECT slug FROM shows WHERE id = $1", [show.show_id]);
        const id = crypto.randomUUID();
        const state = structuredClone(g.state);
        state.settings = { ...state.settings, showId: slug.slug, wikiSeason: 990, rulebook: { id: mine.id, version: 1, data: { ...mine.compiled, rules: { research: [], implied: [] } }, reader: mine.reader } };
        await q("INSERT INTO leagues (id, slug, name, join_code, state) VALUES ($1, $2, 'Zt Game', $3, $4)", [id, `zt-${id.slice(0, 8)}`, `ZT${id.slice(0, 6)}`, JSON.stringify(state)]);
        try {
          await R.freshenUnstarted(pool);
          const [now] = await q("SELECT state->'settings'->'rulebook' AS r FROM leagues WHERE id = $1", [id]);
          check(now.r.version === mine.version && R.sameData(now.r.data, mine.compiled), "a game already made on it has them too", now.r.version);
        } finally {
          await q("DELETE FROM leagues WHERE id = $1", [id]);
        }
      } finally {
        await q("UPDATE show_seasons SET rulebook_id = NULL WHERE id = $1", [next]);
        await q("DELETE FROM rulebooks WHERE season_id = $1", [next]);
        await q("DELETE FROM show_seasons WHERE id = $1", [next]);
        const row = after.get(last.id);
        await q("UPDATE rulebooks SET blocks = $2::jsonb, compiled = $3::jsonb, version = version + 1 WHERE id = $1", [last.id, JSON.stringify(row.blocks), JSON.stringify(row.compiled)]);
      }
    }
  } catch (e) {
    check(false, e.message, e.stack?.split("\n").slice(1, 4));
  } finally {
    await pool.end();
  }
  console.log(bad ? `\n${bad} failed` : "\neverything passes");
  process.exitCode = bad ? 1 : 0;
})();
