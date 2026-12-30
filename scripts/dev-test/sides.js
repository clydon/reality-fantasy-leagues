/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts here */
// What a night is worth on a season: a person's average points an episode, and which moments they come from. On a show with a secret role, for each side by itself: whether the
// two are worth about the same played equally well is what formats/moment-worth.js SIDES is tuned by. Every number is the engine's own, off the season's rulebook in that copy.
//
//   node scripts/dev-test/sides.js --db=<restore_ or zt_ copy>[,<another>] [--season=<season id>[,<another>]] [--through=<episode>] [--moments]
//
// Several copies side by side is how prices before and after are compared. No season: every one with a secret role and roles on record. --moments: the share of all points gained each
// kind of moment is, with how many of the people there have it on a night anybody does ("flat" from 60% up). An average is a person's points in an episode they were in, how they left
// included; the thirds are of that side's people by their own average; "season" is their whole season's. Reads only. Prints numbers, never a name.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Client } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { seasonFacts } = jiti("../../src/lib/game/cast-stats.ts");
const StateLogic = jiti("../../src/lib/game/state-logic.js");
const { momentsFor } = require("../../src/lib/game/formats/rulebook-moments.js");

const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const home = new URL(process.env.AUTH_DATABASE_URL);
const dbs = arg("db").split(",");
if (!["localhost", "127.0.0.1"].includes(home.hostname) || !dbs.every((d) => /^(restore|zt)_\w+$/.test(d))) throw new Error("a local restore_ or zt_ copy only");
const mean = (a) => (a.length ? a.reduce((t, x) => t + x, 0) / a.length : NaN);
const n2 = (x) => (Number.isNaN(x) ? "-" : x.toFixed(2));

async function season(c, id, seen) {
  const { rows: r } = await c.query("SELECT r.blocks, r.compiled, r.reader FROM show_seasons ss JOIN rulebooks r ON r.id = ss.rulebook_id WHERE ss.id = $1", [id]);
  const { rows: cast } = await c.query('SELECT id::text, name, NULL AS "tribeName", NULL AS "photoUrl", shown_from AS "shownFrom" FROM season_cast WHERE season_id = $1 ORDER BY id', [id]);
  const { rows: decisions } = await c.query("SELECT * FROM season_decisions WHERE season_id = $1 AND status = 'accepted'", [id]);
  const last = Math.min(seen, Math.max(0, ...decisions.map((d) => d.episode_number)));
  const state = seasonFacts({ settings: { rulebook: { data: r[0].compiled, reader: r[0].reader } }, cast, withTribes: false, decisions, seen: last });
  const out = new Map(decisions.filter((d) => d.kind === "elimination" && d.episode_number <= last).map((d) => [d.castaway_name, d.episode_number]));
  const secret = (r[0].blocks.twists ?? []).find((t) => t.type === "secretRole");
  // The side they're on that night: who starts with it from the first, somebody who joins from the night after.
  const joined = new Map(decisions.filter((d) => d.kind === "role").map((d) => [d.castaway_name, /^recruit/i.test(d.method) ? d.episode_number + 1 : 1]));
  const people = new Map();
  const moments = new Map();
  const labels = new Map(momentsFor(r[0].blocks).map((m) => [m.id, m.label]));
  for (const p of state.castaways) {
    const first = cast.find((x) => x.name === p.name)?.shownFrom ?? 1;
    for (let n = first; n <= Math.min(last, out.get(p.name) ?? last); n++) {
      const ep = state.episodes.find((e) => e.number === n);
      if (!ep) continue;
      const got = StateLogic.ActiveRosterLogic.episodeEvents(state, ep).filter((e) => e.castawayId === p.id);
      const side = secret ? (n >= (joined.get(p.name) ?? Infinity) ? secret.roles[0] : secret.roles[1]) : "Everyone";
      let total = 0;
      for (const e of got) {
        const v = StateLogic.ActiveRosterLogic.eventPoints(state, e, n);
        total += v;
        const m = moments.get(e.type) ?? moments.set(e.type, { label: labels.get(e.type) ?? e.type, points: 0, by: {}, had: 0, nights: new Set() }).get(e.type);
        m.points += v;
        m.by[side] = (m.by[side] ?? 0) + v;
        m.had++;
        m.nights.add(n);
      }
      const me = people.get(p.name) ?? people.set(p.name, { sides: {}, total: 0, there: 0 }).get(p.name);
      (me.sides[side] ??= []).push(total);
      me.total += total;
      me.there++;
      me.last = side;
    }
  }
  const there = new Map();
  for (const [name] of people) for (let n = 1; n <= Math.min(last, out.get(name) ?? last); n++) there.set(n, (there.get(n) ?? 0) + 1);
  for (const m of moments.values()) m.share = m.had / [...m.nights].reduce((t, n) => t + (there.get(n) ?? 0), 0);
  return { people: [...people.values()], moments: [...moments.values()], sides: secret ? [...secret.roles.slice(0, 2)] : ["Everyone"], last };
}

(async () => {
  const seen = Number(arg("through", "99"));
  for (const db of dbs) {
    const at = new URL(home);
    at.pathname = `/${db}`;
    const c = new Client({ connectionString: at.href });
    await c.connect();
    const ids = arg("season")
      ? arg("season").split(",")
      : (await c.query("SELECT ss.id FROM show_seasons ss JOIN rulebooks r ON r.id = ss.rulebook_id WHERE r.blocks->'twists' @> '[{\"type\":\"secretRole\"}]' AND EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.kind = 'role' AND d.status = 'accepted') ORDER BY ss.id")).rows.map((x) => x.id);
    for (const id of ids) {
      const s = await season(c, id, seen);
      console.log(`${db}  season ${id.slice(0, 8)} through ${s.last}`);
      for (const side of s.sides) {
        const each = s.people.filter((p) => p.sides[side]).map((p) => mean(p.sides[side])).sort((a, b) => b - a);
        const third = Math.max(1, Math.round(each.length / 3));
        const nights = s.people.flatMap((p) => p.sides[side] ?? []);
        console.log(`  ${side.padEnd(10)} ${String(each.length).padStart(3)} people ${String(nights.length).padStart(4)} nights | an episode ${n2(mean(nights))} | top third ${n2(mean(each.slice(0, third)))} bottom ${n2(mean(each.slice(-third)))} | season ${n2(mean(s.people.filter((p) => p.last === side).map((p) => p.total)))}`);
      }
      if (!args.includes("--moments")) continue;
      const gained = s.moments.filter((m) => m.points > 0).reduce((t, m) => t + m.points, 0);
      const flat = s.moments.filter((m) => m.points > 0 && m.share >= 0.6).reduce((t, m) => t + m.points, 0);
      console.log(`  gained ${n2(gained)}, of it from flat moments ${Math.round((100 * flat) / gained)}%`);
      for (const m of s.moments.sort((a, b) => b.points - a.points).filter((m) => m.points)) console.log(`   ${String(Math.round((100 * m.points) / gained)).padStart(4)}%  ${n2(m.points).padStart(7)}  had ${m.had}, ${Math.round(100 * m.share)}% of those there  ${m.label}  ${s.sides.length > 1 ? s.sides.map((x) => `${x[0]} ${n2(m.by[x] ?? 0)}`).join(" ") : ""}`);
    }
    await c.end();
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
