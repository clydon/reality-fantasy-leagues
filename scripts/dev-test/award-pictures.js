// Dev-only: a real award show's nominees, read off its own page and looked up by the app's own matching (src/lib/server/award-facts.ts) with the real answers, and every picture that came of it on one wall to be
// looked at. For what a stand-in can't show: a short film, a film with a common name, a song three people have sung.
//   read    the page read for its nominees as an award show's is (awards.ts readNominations)
//   linked  each looked up as it is for real: by the page's own links where it has them
//   blind   the same list with no links, as it comes from our question alone: by name, year and who's in it. What it finds is put beside what the links did: the same, another one (wrong), or nothing
//   wall    <out>/<name>.html, a picture of it for each award, and <name>.json: who, what was found and its year
//
//   node scripts/dev-test/award-pictures.js --page="84th Golden Globe Awards" --date=2027-01-10 --name=globes --keys=<an .env file with TMDB_READ_TOKEN> --out=<a folder outside the repo> [--songs=<json: { "song": "who sings it" }>]
//
// The key's read in this process and never said. One question at a time, politely: a full ceremony takes some minutes. Needs AUTH_DATABASE_URL (or .env.local) on this machine, only for its server: it makes and
// drops the database zt_award_pictures there. Everybody's pictures: what it writes stays on this machine.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const root = path.join(__dirname, "..", "..");
const [page, date, name, keys, out] = ["page", "date", "name", "keys", "out"].map((k) => arg(k));
if (!page || !/^\d{4}-\d\d-\d\d$/.test(date) || !name || !keys || !out) throw new Error("usage: award-pictures.js --page= --date= --name= --keys= --out=");
if (path.resolve(out).startsWith(root + path.sep)) throw new Error("--out: outside the repo, these are real pictures");
const url = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) throw new Error("award-pictures runs on a local server only");
const NAME = "zt_award_pictures";
const dbAt = (db) => Object.assign(new URL(url.toString()), { pathname: `/${db}` }).toString();
process.env.AUTH_DATABASE_URL = dbAt(NAME);
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "BOT_URL", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
// (Only this one of them, whatever else the file has.)
process.env.TMDB_READ_TOKEN = require("dotenv").parse(fs.readFileSync(keys)).TMDB_READ_TOKEN || "";
if (!process.env.TMDB_READ_TOKEN) throw new Error("no TMDB_READ_TOKEN in --keys");

// One at a time, and as nobody in particular.
const real = globalThis.fetch;
const MAY = new Set(["en.wikipedia.org", "www.wikidata.org", "api.themoviedb.org", "itunes.apple.com", "www.youtube.com"]);
const asked = {};
let last = Promise.resolve();
globalThis.fetch = (input, init = {}) => {
  const u = new URL(typeof input === "string" ? input : (input.url ?? String(input)));
  if (!MAY.has(u.hostname)) return Promise.reject(new Error(`nothing asks ${u.hostname} here`));
  asked[u.hostname] = (asked[u.hostname] || 0) + 1;
  // (Its own time limit starts when its turn comes.)
  const go = last.then(() => real(input, { ...init, signal: AbortSignal.timeout(15_000), headers: { ...init.headers, "User-Agent": "Mozilla/5.0 (compatible; picture-check)" } }));
  last = go.then(() => new Promise((r) => setTimeout(r, 60)), () => undefined);
  return go;
};
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function main() {
  const admin = new Pool({ connectionString: dbAt("postgres") });
  await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${NAME}`);
  const own = new Pool({ connectionString: dbAt(NAME) });
  const { getMigrations } = await import("better-auth/db/migration");
  const { username, admin: roles } = await import("better-auth/plugins");
  await (await getMigrations({ database: own, plugins: [username(), roles()] })).runMigrations();
  await require("../../db/migrate.js").migrate(own);
  const q = async (s, p) => (await own.query(s, p)).rows;
  const A = lib("lib/server/awards.ts");
  const F = lib("lib/server/award-facts.ts");
  const { plain } = require("../../src/lib/game/awards/names.js");
  const season = async (label) => {
    const [s] = await q("INSERT INTO shows (slug, name, kind) VALUES ($1, $2, 'awards') RETURNING id", [`zt-${label}`, `ZT ${label}`]);
    return (await q("INSERT INTO show_seasons (show_id, season_number, premiere_date) VALUES ($1, $2, $3) RETURNING id", [s.id, Number(date.slice(0, 4)), date]))[0].id;
  };
  const linked = await season("linked");
  await q("INSERT INTO award_reads (season_id, source, page) VALUES ($1, 'page', $2)", [linked, page]);
  if (!(await A.readNominations(linked))) throw new Error("its page wasn't read: " + JSON.stringify(await q("SELECT message FROM award_reads")));
  await q("UPDATE award_nominees SET state = 'in' WHERE season_id = $1 AND state = 'ask'", [linked]);
  const blind = await season("blind");
  await q("INSERT INTO season_awards (season_id, key, position, name, kind) SELECT $2, key, position, name, kind FROM season_awards WHERE season_id = $1", [linked, blind]);
  await q("INSERT INTO award_nominees (season_id, award_key, key, name, for_what, who) SELECT $2, award_key, key, name, for_what, who FROM award_nominees WHERE season_id = $1", [linked, blind]);
  if (arg("songs")) for (const [song, who] of Object.entries(JSON.parse(fs.readFileSync(arg("songs"), "utf8")))) for (const s of [linked, blind]) await q("INSERT INTO award_words (season_id, what, key, words) VALUES ($1, 'song', $2, $3)", [s, plain(song), who]);
  for (const [label, s] of [["linked", linked], ["blind", blind]]) {
    const t0 = Date.now();
    console.log(label, JSON.stringify(await F.fillAwardFacts(s, { budgetMs: 40 * 60_000 })), `${Math.round((Date.now() - t0) / 1000)} s`, JSON.stringify(asked));
  }
  const CARD = (t) => `jsonb_build_object('key', ${t}.key, 'name', ${t}.data->'name', 'year', ${t}.data->'year', 'artist', ${t}.data->'artist', 'picture', ${t}.data->'picture', 'still', ${t}.data->'still', 'line', left(${t}.data->>'about', 90))`;
  const cards = (s) => q(`SELECT a.position, a.name AS award, a.kind, n.award_key, n.key, n.name, n.for_what, n.who, n.link, n.for_link, CASE WHEN f.key IS NOT NULL THEN ${CARD("f")} END AS own, CASE WHEN w.key IS NOT NULL AND w.key IS DISTINCT FROM f.key THEN ${CARD("w")} END AS film
     FROM award_nominees n JOIN season_awards a ON a.season_id = n.season_id AND a.key = n.award_key LEFT JOIN award_facts f ON f.key = n.fact LEFT JOIN award_facts w ON w.key = n.work_fact WHERE n.season_id = $1 ORDER BY a.position, n.name`, [s]);
  const [one, two] = [await cards(linked), new Map((await cards(blind)).map((r) => [`${r.award_key}/${r.key}`, r]))];
  const rows = one.map((r) => ({ ...r, blind: two.get(`${r.award_key}/${r.key}`) }));
  const how = (a, b) => (b && a ? (a.key === b.key ? "same" : "ANOTHER") : b ? "only by name" : a ? "not by name" : "none");
  const count = {};
  for (const r of rows) for (const part of ["own", "film"]) if (part === "own" || r.for_what) ((k) => (count[k] = (count[k] || 0) + 1))(`${r.kind} ${part}: ${how(r[part], r.blind[part])}`);
  console.log(JSON.stringify(count, null, 1));
  for (const r of rows) for (const part of ["own", "film"]) if (/ANOTHER|only/.test(how(r[part], r.blind[part]))) console.log(how(r[part], r.blind[part]), "|", r.award, "|", r.name, "|", r.for_what, "|", JSON.stringify([r[part]?.key, r[part]?.name, r[part]?.year]), JSON.stringify([r.blind[part].key, r.blind[part].name, r.blind[part].year, r.blind[part].artist]));
  console.log("without a picture:", rows.filter((r) => !r.own?.picture).map((r) => `${r.name}${r.for_what ? ` (${r.for_what})` : ""}${r.film?.picture ? " [its film has]" : ""}`).join("; ") || "nobody");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(rows, null, 1));
  const shot = (c, still) => (c?.[still ? "still" : "picture"] ? `<img src="${esc(c[still ? "still" : "picture"])}">` : "");
  const tile = (r) => `<figure><div>${shot(r.own)}${shot(r.own, true)}${shot(r.film)}${shot(r.film, true)}</div><b>${esc(r.name)}</b><i>${esc(r.for_what || r.who)}</i><small>${esc([r.own?.name, r.own?.year, r.own?.artist].filter(Boolean).join(", "))}${r.film ? ` / ${esc(r.film.name)}, ${esc(r.film.year)}` : ""}</small><small class="b">${["own", "film"].filter((p) => p === "own" || r.for_what).map((p) => esc(how(r[p], r.blind[p]))).join(" / ")}</small></figure>`;
  const awards = [...new Set(rows.map((r) => r.award))];
  fs.writeFileSync(path.join(out, `${name}.html`), `<!doctype html><meta charset="utf-8"><style>body{background:#111;color:#eee;font:13px sans-serif;margin:12px;width:1500px}section{display:flow-root}h2{margin:10px 0 4px}figure{display:inline-block;vertical-align:top;width:238px;margin:0 8px 10px 0}figure div{height:130px;display:flex;gap:3px;overflow:hidden;background:#222}img{height:130px;max-width:110px;object-fit:cover;object-position:top}b,i,small{display:block}small{color:#9ab}.b{color:#c96}</style>${awards.map((a) => `<section><h2>${esc(a)}</h2>${rows.filter((r) => r.award === a).map(tile).join("")}</section>`).join("")}`);
  const b = await require("./browser").open({ width: 1524, height: 1000 });
  await b.page.goto("file:///" + path.resolve(out, `${name}.html`).replace(/\\/g, "/"));
  await b.page.waitForLoadState("networkidle").catch(() => undefined);
  await b.page.waitForTimeout(3000);
  const sections = b.page.locator("section");
  for (let i = 0; i < (await sections.count()); i++) await sections.nth(i).screenshot({ path: path.join(out, `${name}-${String(i + 1).padStart(2, "0")}.png`) });
  await own.end();
  await lib("lib/server/db.ts").pool.end();
  await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  process.exit(0);
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
