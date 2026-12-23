// Dev-only: a real season as it happened, from a local database's show research, for a fixture to play its zt couch on (the
// Impeccable-only Tonight pass's re-shoot, 2026-12-21: "use Survivor 51 as it happened"). Reads only the show's own tables
// (show_seasons, season_cast, season_decisions accepted, season_episodes), never a league, a person or anything of theirs, from a
// local database: the app's own (the default) or a local copy that holds more of the season's research (--source=restore_finale).
//
// What the research hasn't got yet comes from a fill file kept outside the repo (.ui-atlas/, ignored; real show data is never
// committed): { titles: { "1": "..." }, exits: [[ep, name, method]], order: { "3": [first out, second out] }, drop: { "12": why } }.
//   titles  the listing's episode titles (the app's listing source, TVMaze), shown once an episode's seen
//   exits   eliminations the research hasn't accepted yet (the finale's), in the order they went
//   events  results the research hasn't accepted yet (the finale's), [ep, name, type], after the research's own
//   order   who went first on a night with two out (decisions carry no order)
//   chat    { ep: [[game (outlast|lineup|pool), who, message|reveal, text, offset from its airing]] }: the couch's lines about what
//           the research says happened (a fixture's; an offset starting '-' is before the airing)
//   drop    episodes whose write-up the accepted results contradict (shown as no recap, never rewritten)
//   goesBy  { name: what the show calls them } where it isn't their first name (season_cast.goes_by; the research hasn't said)
//   noHeadline  episodes whose headline the research disagrees with itself on (a vote's count): the write-up kept, the line not
//
//   const real = await require("./real-season").load({ show: "survivor", season: 51, source: "restore_finale", fill: ".ui-atlas/ti/s51-fill.json" });
//   → { premiere: "YYYY-MM-DD", airTime: "HH:MM", airTz, episodes: 13, merge: the first post-merge episode, tribes: [{ key, name, colour }], cast: [{ name, photo, tribe,
//       out, method, place }] (as billed), events: [[ep, name, type]], recaps: [{ number, title, headline, summary }] }
//   node scripts/dev-test/real-season.js [--source=restore_finale] [--fill=...]   (prints the boot order and counts: a check)
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { Pool } = require("pg");

// The starting tribes' colours (the show's buffs); a tribe not named here takes grey.
const COLOURS = { Toka: "#e0b23a", Savu: "#9b6bd0", Dina: "#f3214a" };
const slug = (name) => name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

/** The local database `source` names, on the app's own server, or another local one's by port ("5432/restore_speed"). */
const sourceUrl = (base, source) => {
  if (!source) return base;
  const u = new URL(base);
  const [name, port] = source.split("/").reverse();
  if (port) u.port = port;
  u.pathname = `/${name}`;
  return u.toString();
};

async function load({ show = "survivor", season = 51, source = null, fill = null, photos = (name) => `/mock/showcase/img/survivor-51/${slug(name)}.jpg` } = {}) {
  const base = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(base)) throw new Error("a local database only");
  const pool = new Pool({ connectionString: sourceUrl(base, source) });
  const extra = fill && fs.existsSync(fill) ? JSON.parse(fs.readFileSync(fill, "utf8")) : {};
  try {
    const one = async (sql, p) => (await pool.query(sql, p)).rows;
    const [s] = await one(
      `SELECT ss.id, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere, to_char(ss.air_time, 'HH24:MI') AS air_time, ss.air_tz, ss.episode_count
         FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = $1 AND ss.season_number = $2`,
      [show, season]
    );
    if (!s) throw new Error(`${show} ${season} isn't in ${source ?? "the app's database"}`);
    const castRows = await one("SELECT name, tribe_name FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [s.id]);
    const decisions = await one(
      "SELECT episode_number AS ep, kind, castaway_name AS name, method, event_type AS type, post_merge FROM season_decisions WHERE season_id = $1 AND status = 'accepted' ORDER BY episode_number, created_at",
      [s.id]
    );
    const eps = await one("SELECT number, title, headline, summary FROM season_episodes WHERE season_id = $1 ORDER BY number", [s.id]);
    const names = new Set(castRows.map((c) => c.name));
    // The eliminations, in the order they went: the research's accepted ones, then the fill's, each night's pair as the fill orders it.
    const exits = [...decisions.filter((d) => d.kind === "elimination").map((d) => [d.ep, d.name, d.method]), ...(extra.exits ?? [])].filter(([, n]) => names.has(n));
    const seenOut = new Set();
    const order = exits.filter(([, n]) => !seenOut.has(n) && seenOut.add(n));
    const rank = (ep, n) => (extra.order?.[ep] ?? []).indexOf(n);
    order.sort((a, b) => a[0] - b[0] || rank(a[0], a[1]) - rank(b[0], b[1]));
    const out = new Map(order.map(([ep, n, m], i) => [n, { out: ep, method: m, place: castRows.length - i }]));
    const tribes = [...new Set(castRows.map((c) => c.tribe_name).filter(Boolean))].map((name) => ({ key: slug(name), name, colour: COLOURS[name] ?? "#888" }));
    const episodes = Math.max(s.episode_count ?? 0, ...eps.map((e) => e.number));
    const merged = decisions.filter((d) => d.post_merge).map((d) => d.ep);
    return {
      premiere: s.premiere,
      merge: merged.length ? Math.min(...merged) : null,
      airTime: s.air_time ?? "20:00",
      airTz: s.air_tz ?? "America/New_York",
      episodes,
      tribes,
      chat: extra.chat ?? {},
      cast: castRows.map((c) => ({ name: c.name, photo: photos(c.name), tribe: c.tribe_name ? slug(c.tribe_name) : null, goesBy: extra.goesBy?.[c.name] ?? null, ...(out.get(c.name) ?? { out: null, method: null, place: null }) })),
      events: [...decisions.filter((d) => d.kind === "event" && names.has(d.name) && d.type).map((d) => [d.ep, d.name, d.type]), ...(extra.events ?? [])],
      recaps: Array.from({ length: episodes }, (_, i) => {
        const n = i + 1;
        const e = eps.find((x) => x.number === n);
        const dropped = !!extra.drop && String(n) in extra.drop;
        const noHeadline = dropped || (extra.noHeadline ?? []).includes(n);
        return { number: n, title: e?.title ?? extra.titles?.[n] ?? null, headline: noHeadline ? null : (e?.headline ?? null), summary: dropped ? null : (e?.summary ?? null) };
      }),
    };
  } finally {
    await pool.end();
  }
}

/**
 * A real season's show research copied onto a zt show in the local database (`pool`), whole: the show's words and kind, the season's
 * schedule, its cast, episodes (titles, headlines, write-ups), accepted results (every kind: a "noexit" says nobody left), and a made
 * format and the season's rulebook when it has them (show_formats under made-zt-, removed by new-fixture's down). The zt show is made
 * by `by` (a zt user id), so new-fixture's down takes it with the rest. For a show that isn't Survivor (Below Deck: nobody leaves).
 *   const { seasonId } = await copySeason(pool, { source: "restore_finale", show: "below-deck", season: 13, slug: "zt-nd-below-deck", name: "ZT Below Deck", by });
 */
async function copySeason(pool, { source = null, show, season, slug, name, by, once = false }) {
  if (!/^zt-/.test(slug)) throw new Error(`a copy goes on a zt show, not ${slug}`);
  const base = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(base)) throw new Error("a local database only");
  const src = new Pool({ connectionString: sourceUrl(base, source) });
  // Each local table's columns and whether they're json, so a row from the source goes in as itself.
  const cols = async (table) => new Map((await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1", [table])).rows.map((r) => [r.column_name, /json/.test(r.data_type)]));
  // Columns that point at a person or a league (approved_by, decided_by, ...): never carried over (the zt maker, or nobody).
  const people = async (table) =>
    (
      await pool.query(
        `SELECT kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON kcu.constraint_name = tc.constraint_name
           JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
          WHERE tc.table_name = $1 AND tc.constraint_type = 'FOREIGN KEY' AND ccu.table_name IN ('user', 'leagues', 'couches')`,
        [table]
      )
    ).rows.map((r) => r.column_name);
  const insert = async (table, row, set = {}, skip = ["id"]) => {
    const have = await cols(table);
    const blank = Object.fromEntries((await people(table)).map((k) => [k, k === "created_by" ? by : null]));
    const entries = Object.entries({ ...row, ...blank, ...set }).filter(([k]) => have.has(k) && !skip.includes(k));
    const values = entries.map(([k, v]) => (have.get(k) && v != null && typeof v !== "string" ? JSON.stringify(v) : v));
    const sql = `INSERT INTO ${table} (${entries.map(([k]) => `"${k}"`).join(", ")}) VALUES (${entries.map((_, i) => `$${i + 1}`).join(", ")})${have.has("id") ? " RETURNING id" : ""}`;
    return (await pool.query(sql, values)).rows[0]?.id;
  };
  try {
    const one = async (sql, p) => (await src.query(sql, p)).rows;
    const [sh] = await one("SELECT * FROM shows WHERE slug = $1", [show]);
    if (!sh) throw new Error(`${show} isn't in ${source ?? "the app's database"}`);
    const [ss] = await one("SELECT * FROM show_seasons WHERE show_id = $1 AND season_number = $2", [sh.id, season]);
    if (!ss) throw new Error(`${show} ${season} isn't in ${source ?? "the app's database"}`);
    let format = sh.format;
    if (format && /^made-/.test(format)) {
      const [f] = await one("SELECT * FROM show_formats WHERE id = $1", [format]);
      format = `made-zt-${slug.replace(/^zt-/, "")}`;
      await pool.query("DELETE FROM show_formats WHERE id = $1", [format]);
      if (f) await insert("show_formats", f, { id: format }, []);
    }
    await pool.query("DELETE FROM shows WHERE slug = $1", [slug]);
    const showId = await insert("shows", sh, { slug, name, format, created_by: by, tvmaze_id: null, tmdb_id: null, listing: null, subreddit: null });
    const seasonId = await insert("show_seasons", ss, { show_id: showId, name: `${name} ${season}`, rulebook_id: null, listing_id: null, auto_research: false, bot_research_on: false });
    for (const c of await one("SELECT * FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [ss.id])) await insert("season_cast", c, { season_id: seasonId });
    for (const e of await one("SELECT * FROM season_episodes WHERE season_id = $1 ORDER BY number", [ss.id])) await insert("season_episodes", e, { season_id: seasonId }, []);
    // `once`: a person leaves once (The Traitors 5's research accepted Kim, Madeline, Arisa and Logan's exits again an episode later):
    // the first is kept, a repeat dropped.
    const left = new Set();
    for (const d of await one("SELECT * FROM season_decisions WHERE season_id = $1 AND status = 'accepted' ORDER BY episode_number, created_at", [ss.id])) {
      if (once && d.kind === "elimination") {
        if (left.has(d.castaway_name)) continue;
        left.add(d.castaway_name);
      }
      await insert("season_decisions", d, { season_id: seasonId, research_id: null, extraction_id: null, decided_by: null, locked_by: null });
    }
    const [rb] = await one("SELECT * FROM rulebooks WHERE season_id = $1 AND owner_kind = 'season' ORDER BY updated_at DESC LIMIT 1", [ss.id]);
    if (rb) {
      const rid = await insert("rulebooks", rb, { season_id: seasonId, league_id: null, created_by: null, approved_by: null, locked_by: null });
      if (ss.rulebook_id) await pool.query("UPDATE show_seasons SET rulebook_id = $2 WHERE id = $1", [seasonId, rid]);
    }
    return { showId, seasonId, format };
  } finally {
    await src.end();
  }
}

module.exports = { load, copySeason };

if (require.main === module) {
  const args = process.argv.slice(2);
  const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
  load({ source: arg("source", null), fill: arg("fill", ".ui-atlas/ti/s51-fill.json") })
    .then((r) => {
      const gone = r.cast.filter((c) => c.place).sort((a, b) => b.place - a.place);
      console.log(`premiere ${r.premiere} ${r.airTime} ${r.airTz}; ${r.episodes} episodes; merge Ep ${r.merge}; tribes ${r.tribes.map((t) => t.name).join(", ")}`);
      for (const c of gone) console.log(`  ${String(c.place).padStart(2)}  Ep ${String(c.out).padStart(2)}  ${c.name} (${c.method})`);
      const still = r.cast.filter((c) => !c.place);
      if (still.length) console.log(`  still in: ${still.map((c) => c.name).join(", ")}`);
      console.log(`${r.events.length} events; ${r.recaps.filter((e) => e.summary).length} write-ups; ${r.recaps.filter((e) => e.title).length} titles`);
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
