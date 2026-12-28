// Dev-only: what somebody's shown to go by while they pick in a lobby (docs/PLAN-lobbies.md; src/lib/server/lobby-form.ts) stops at the episode before the one they're playing: held against the season's own results,
// counted here with nothing of the app's in between.
//
//   node scripts/dev-test/lobby-form-check.js [--on=survivor:51:4,survivor:48:2,the-challenge:40:6] [--show]
//
// Reads a local database (.env.local's, or AUTH_DATABASE_URL) and writes nothing. For each: every count in the table is that of the episodes before and no other, and at least one of them would be different with the
// episode itself in it (or it proves nothing); the votes against are of nights before; how often is out of no more episodes than there have been; and a season's first has nothing at all. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const ON = arg("on", "survivor:51:4,survivor:48:2,the-challenge:40:6").split(",").map((x) => ((p) => ({ slug: p[0], number: p[1], n: Number(p[2]) }))(x.split(":")));
if (!/@localhost[:/]/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("a database on this PC, never the real one");
let bad = 0;
const ok = (is, what, saw) => (is || bad++, console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw).slice(0, 500)}`}`), is);

(async () => {
  const app = require("./in-process.js").app({ whole: true });
  const { pool } = app.load("src/lib/server/pool.ts");
  const { formOf, facesOf } = app.load("src/lib/server/lobby-form.ts");
  const { boardOf } = app.load("src/lib/server/lobby-board.ts");
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  for (const { slug, number, n } of ON) {
    const id = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number::text = $2", [slug, number]))[0]?.id;
    const at = `${slug} ${number}, Episode ${n}`;
    if (!ok(!!id, `${at} is here`)) continue;
    const counted = async (to) => {
      const rows = await q(
        `SELECT c.id, COALESCE(d.applied->>'eventType', d.event_type) AS event, count(*)::int AS n FROM season_decisions d JOIN season_cast c ON c.season_id = d.season_id AND lower(c.name) = lower(COALESCE(d.applied->>'castawayName', d.castaway_name))
          WHERE d.season_id = $1 AND d.status = 'accepted' AND d.kind = 'event' AND d.episode_number <= $2 AND d.units IS NULL GROUP BY 1, 2`,
        [id, to]
      );
      return new Map(rows.map((r) => [`${r.id} ${r.event}`, r.n]));
    };
    const [form, board, before, with_] = [await formOf(id, n, "few"), await boardOf(id, n), await counted(n - 1), await counted(n)];
    if (process.argv.includes("--show")) console.log(JSON.stringify({ through: form.through, most: form.scoring.most, average: form.average, row: form.table?.rows[0], chips: form.table?.chips.map((c) => c.label) }, null, 1).slice(0, 3000));
    const [{ n: known }] = await q("SELECT count(DISTINCT episode_number)::int AS n FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event','noexit','elimination') AND episode_number BETWEEN 1 AND $2", [id, n - 1]);
    ok(form.through === n - 1 && form.from === known, `${at}: through the one before, from ${known} of ${n - 1}`, { through: form.through, from: form.from });
    ok(form.scoring.most.length >= 3 && form.scoring.moments.every((m) => !m.did.length), `${at}: how it's scored, and nobody said to have done any of it`, form.scoring.most);
    const inIt = new Set(board.people.map((p) => p.id));
    ok(form.table && form.table.rows.length === inIt.size && form.table.rows.every((r) => inIt.has(r.id) && !r.left), `${at}: everybody still in as it starts, and nobody else`, form.table?.rows.length);
    // (A key the table hasn't got for anybody is one the rulebook doesn't count.)
    const keys = new Set((form.table?.rows ?? []).flatMap((r) => Object.keys(r.stats)));
    const wrong = [];
    let differs = 0;
    for (const r of form.table?.rows ?? [])
      for (const k of keys) {
        const [was, is] = [before.get(`${r.id} ${k}`) ?? 0, with_.get(`${r.id} ${k}`) ?? 0];
        if (!was && !is) continue;
        if ((r.stats[k] ?? 0) !== was) wrong.push([r.name, k, r.stats[k] ?? 0, was, is]);
        if (was !== is) differs++;
      }
    ok(!wrong.length, `${at}: every count is the episodes' before it`, wrong.slice(0, 5));
    ok(differs > 0, `${at}: and would have been another with the episode in it (${differs} of them)`);
    const see = await formOf(id, n, "see");
    ok(!see.table && !see.average && (!see.often || Object.values(see.often).every((x) => x.of <= n - 1 && x.yes <= x.of)), `${at}: how often, out of no more than there have been`, see.often);
    const pot = await formOf(id, n, "pot");
    ok(!pot.table && (!pot.against || Object.keys(pot.against).every((x) => inIt.has(x))), `${at}: votes against whoever's still in`, pot.against);
    if (process.argv.includes("--show")) console.log(`votes against, from ${pot.from} of ${pot.through}`, JSON.stringify(Object.fromEntries(Object.entries(pot.against ?? {}).map(([x, v]) => [board.people.find((p) => p.id === x)?.name, v]))));
    // (Where votes are kept at all, somebody still in has nearly always had one: "No votes" under everybody was once a name that didn't match.)
    if (pot.against && n > 2) ok(Object.values(pot.against).some((v) => v > 0), `${at}: and somebody's had some`);
    // Anybody's card, opened from there: nothing on it is of the episode, or of any after it, and it'd say more with the episode in.
    const [card, next] = [await facesOf(id, n), await facesOf(id, n + 1)];
    const past = [
      ...card.every.did.filter((d) => d[0] >= n).map((d) => ["did", ...d]),
      ...card.every.left.filter((d) => d[0] >= n).map((d) => ["left", ...d]),
      ...card.every.votes.filter((v) => v.ep >= n).map((v) => ["votes", v.ep]),
      ...card.every.people.filter((p) => (p.out ?? 0) >= n || p.finish).map((p) => ["out", p.out]),
      ...card.stats.cast.filter((c) => (c.out ?? 0) >= n || c.finish || (c.perEp ?? []).length > n).map((c) => ["cast", c.out]),
      ...(card.stats.through >= n || card.every.mark >= n ? [["through", card.stats.through, card.every.mark]] : []),
    ];
    ok(!past.length, `${at}: a card opened from there says nothing of it, or of anything after`, past.slice(0, 5));
    ok(card.every.did.length > 0 && next.every.did.length > card.every.did.length, `${at}: and would, with the episode in it (${card.every.did.length}, then ${next.every.did.length})`);
    const first = await formOf(id, 1, "few");
    ok(!first.average && !first.table && !first.often && first.scoring.most.length > 0, `${slug} ${number}: a season's first has only how it's scored`);
  }
  await pool.end();
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
