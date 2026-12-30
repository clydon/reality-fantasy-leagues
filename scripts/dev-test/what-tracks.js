/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts here */
// Which kinds of moment go with going far, over every season in a database that has results: what docs/RESEARCH-scoring-values.md and docs/RESEARCH-traitors-scoring-values.md
// asked of one show each, asked of the whole library by a built moment's kind (moment-worth.js). For judging what a kind is worth; it changes nothing.
//
//   node scripts/dev-test/what-tracks.js --db=<restore_ or zt_ copy> [--without=<part of a show's name>] [--least=<people>]
//
// For each kind: how many shows and seasons have it, how many of the people there get it on a night anybody does ("share": near 1 is flat, everybody gets it), and the link
// (Spearman) between how often somebody earned it, of the nights they were in and anybody did, and how far they went in their season; people in 3 or more episodes. Reads only.
// Prints kinds and numbers, never a name.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Client } = require("pg");
const { momentsFor } = require("../../src/lib/game/formats/rulebook-moments.js");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^(restore|zt)_\w+$/.test(arg("db"))) throw new Error("a local restore_ or zt_ copy only");
url.pathname = `/${arg("db")}`;

const ranks = (xs) => {
  const o = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
  const r = [];
  for (let i = 0; i < o.length; ) {
    let j = i;
    while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++;
    for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2;
    i = j + 1;
  }
  return r;
};
const mean = (a) => a.reduce((t, x) => t + x, 0) / a.length;
function spearman(a, b) {
  const [x, y] = [ranks(a), ranks(b)];
  const [mx, my] = [mean(x), mean(y)];
  const d = Math.sqrt(x.reduce((t, v) => t + (v - mx) ** 2, 0) * y.reduce((t, v) => t + (v - my) ** 2, 0));
  return d ? x.reduce((t, v, i) => t + (v - mx) * (y[i] - my), 0) / d : 0;
}
/** A built moment's kind: its id without the part, the twist or the way out it's from. */
const kindOf = (m) => {
  const from = m.from.segment || m.from.twist;
  return m.custom || !from || m.place ? null : m.id.slice(from.length).replace(/^(Caught|Fooled|Wrong|Turned|Spotted)At.*/, "$1");
};

(async () => {
  const c = new Client({ connectionString: url.href });
  await c.connect();
  const { rows: seasons } = await c.query("SELECT ss.id, s.name, r.blocks, r.aliases FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN rulebooks r ON r.id = ss.rulebook_id WHERE r.blocks IS NOT NULL AND r.kind <> 'sport'");
  const kinds = new Map();
  for (const s of seasons) {
    if (arg("without") && s.name.includes(arg("without"))) continue;
    const { rows } = await c.query("SELECT episode_number AS ep, castaway_name AS who, kind, event_type AS type FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event', 'elimination')", [s.id]);
    const people = [...new Set(rows.map((r) => r.who))];
    const last = Math.max(0, ...rows.map((r) => r.ep));
    const outAt = new Map(rows.filter((r) => r.kind === "elimination").map((r) => [r.who, r.ep]));
    // (A season under way, or with hardly anybody gone, says nothing of who went far.)
    if (people.length < 6 || outAt.size < people.length / 2) continue;
    const till = (w) => outAt.get(w) ?? last + 1;
    const far = new Map(people.map((w) => [w, people.filter((x) => till(x) < till(w)).length / (people.length - 1)]));
    for (const m of momentsFor(s.blocks)) {
      const kind = kindOf(m);
      if (!kind) continue;
      const id = (s.aliases && s.aliases.events && s.aliases.events[m.id]) || m.id;
      const did = rows.filter((r) => r.kind === "event" && r.type === id);
      const nights = [...new Set(did.map((r) => r.ep))];
      if (nights.length < 2) continue;
      const k = kinds.get(kind) ?? kinds.set(kind, { shows: new Set(), seasons: 0, rate: [], far: [], got: 0, there: 0 }).get(kind);
      k.shows.add(s.name);
      k.seasons++;
      for (const w of people) {
        const mine = nights.filter((n) => n <= till(w));
        const got = did.filter((r) => r.who === w).length;
        k.got += got;
        k.there += mine.length;
        if (Math.min(till(w), last) < 3 || !mine.length) continue;
        k.rate.push(got / mine.length);
        k.far.push(far.get(w));
      }
    }
  }
  const least = Number(arg("least", "60"));
  console.log("kind".padEnd(24), "shows seasons people share  link");
  for (const [kind, k] of [...kinds].filter(([, k]) => k.rate.length >= least).sort((a, b) => spearman(b[1].rate, b[1].far) - spearman(a[1].rate, a[1].far)))
    console.log(kind.padEnd(24), String(k.shows.size).padStart(5), String(k.seasons).padStart(7), String(k.rate.length).padStart(6), (k.got / k.there).toFixed(2).padStart(5), spearman(k.rate, k.far).toFixed(2).padStart(6));
  await c.end();
})().catch((e) => { console.error(e); process.exit(1); });
