// Dev-only: every read of a restored copy of production, one path a line, for cpu-cost.js same "@<file>" (two builds, the same answers:
// docs/PLAN-speed.md). Home, the hub and the sports reads; for each show the couch plays or somebody follows, its pages' reads with the couch and
// without, each episode's own, the Episodes tab's record and every stat; the newest sports weeks; each game alone. And a few that must be refused.
//
//   node scripts/dev-test/copy-paths.js --db=restore_<name> [--sports=2] > <file>
//   node scripts/dev-test/cpu-cost.js same "@<file>" --users=<id,id,id> --port=<old build> --with=<new build>      (AUTH_DATABASE_URL naming that copy)
//
//   --users   prints the copy's people instead, comma-separated, for --users
//   --back=2  moves everyone's mark back that many episodes first (so the same reads again say what someone behind sees). A copy only
// Prints ids only. A local restore_ database only.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^restore_\w+$/.test(arg("db", ""))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  try {
    if (process.argv.includes("--users")) return console.log((await q('SELECT id FROM "user" ORDER BY "createdAt"')).map((u) => u.id).join(","));
    const back = Number(arg("back", "0"));
    if (back) {
      await c.query("UPDATE show_follows SET seen_through = GREATEST(seen_through - $1, 0) WHERE seen_through IS NOT NULL", [back]);
      await c.query("UPDATE league_memberships SET results_seen_through = GREATEST(results_seen_through - $1, 0) WHERE results_seen_through IS NOT NULL", [back]);
      await c.query("TRUNCATE season_marks");
      return console.log(`everyone's mark ${back} back`);
    }
    // The couch with the most games.
    const couch = (await q("SELECT couch_id AS id FROM leagues WHERE deleted_at IS NULL AND couch_id IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC LIMIT 1"))[0].id;
    const seasons = await q(
      `SELECT ss.id, s.kind, (SELECT max(d.episode_number) FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted') AS last
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
        WHERE EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id)
           OR EXISTS (SELECT 1 FROM leagues l WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text)
        ORDER BY ss.created_at DESC, ss.id`,
      [couch]
    );
    const out = [
      ...["/api/me/home", "/api/me/profile", `/api/couches/${couch}/hub`, `/api/couches/${couch}/now`, `/api/couches/${couch}/games`],
      ...["couch", "mine", "held", "results?league=football%2Fnfl"].map((r) => `/api/sports/${r}`),
    ];
    let sports = Number(arg("sports", "2"));
    for (const { id, kind, last } of seasons) {
      const sport = kind === "sport";
      if (sport && sports-- <= 0) continue;
      const S = `/api/seasons/${id}`;
      const both = (r) => [`${S}/${r}${r.includes("?") ? "&" : "?"}couch=${couch}`, `${S}/${r}`];
      out.push(
        ...["games", "games?running=1", "episodes", "stats", "record", "every-stat", "fixes"].flatMap(both),
        ...["games?others=1&over=1", "games?others=1", "waivers", "backstage", "space", "archive?record=1", "how-it-works", "moment-votes", "start", "watch", "trivia", "chat/unread", "polls", "draft", "stats?from=2&to=4"].map((r) => both(r)[0]),
        ...["aired", "fill", "recaps", "scoring"].map((r) => `${S}/${r}`)
      );
      // One past the last, which nobody may read yet.
      for (let n = 1; n <= (sport ? 1 : (last ?? 0) + 1); n++) out.push(`${S}/record/${n}`, `${S}/results/${n}?couch=${couch}`, `${S}/watch/${n}/calls?couch=${couch}`, `${S}/bingo/${n}?couch=${couch}`, `${S}/gifs/${n}?couch=${couch}`, `${S}/backstage?episode=${n}&couch=${couch}`);
    }
    for (const g of await q("SELECT l.id, ss.id AS season FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.deleted_at IS NULL ORDER BY l.id"))
      out.push(`/api/seasons/${g.season}/games?only=${g.id}&couch=${couch}`, `/api/seasons/${g.season}/answers?league=${g.id}`);
    const none = "00000000-0000-4000-8000-000000000000";
    const one = seasons.find((s) => s.kind !== "sport")?.id;
    for (const r of ["record", "every-stat", "fixes"]) out.push(`/api/seasons/x/${r}`, `/api/seasons/${none}/${r}`, `/api/seasons/${one}/${r}?couch=${none}`, `/api/seasons/${one}/${r}?couch=x`);
    out.push(`/api/seasons/${one}/record/0`, `/api/seasons/${one}/record/x`);
    console.log(out.join("\n"));
  } finally {
    await c.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
