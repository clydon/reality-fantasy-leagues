// Dev-only test bank: real art on test seasons, so previews and test screenshots look like the app (the user, 2026-12-08: "test
// artwork to be set up beforehand so we have a 'complete' visual ... season art and cast art, saved locally, compressed").
//
// For each zt season (a copy a check made: playtest.js copySeason, e2e-create.js up), it turns its show's art on and runs the app's
// own finders (src/lib/server/show-art.ts: fillShowArt, fillSeasonArt, fillCastPhotos: TMDB with the free TMDB_READ_TOKEN, TVmaze),
// then downloads every image they found once, compressed with sharp (a cast photo 360 px wide, a poster 600, a backdrop 1280, WebP),
// into a cache outside the repo (~/rfl-art-cache, ART_CACHE to move it) and serves it from public/test-art/ (git-ignored: real
// people's photos never go in the public repo), pointing the season's rows at /test-art/<hash>.webp (the art's framing kept).
// A second run, or another season of the same show, reuses the cache: nothing asked twice.
//
//   node scripts/dev-test/test-art.js --fixture              the seasons e2e-create.js up made (.ui-atlas/e2e/create/fixture.json)
//   node scripts/dev-test/test-art.js --seasons=<id,id,...>  any zt seasons by id
//        [--db=reality_fantasy_leagues] [--refind]           --refind asks the finders again even where a season has its art
//
// Needs: TMDB_READ_TOKEN in .env.local (without it only TVmaze's posters and guest cast come), the network the first time. Touches only
// zt shows (slug zt-...); refuses a non-local database. Nothing here is a paid service.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const has = (k) => args.includes(`--${k}`);
// The database .env.local names (the main folder's reality_fantasy_leagues; a lane's own copy, which its dev server reads), unless --db.
const DBNAME = opt("db", /\/([^/?]+)(\?.*)?$/.exec(process.env.AUTH_DATABASE_URL || "")?.[1] || "reality_fantasy_leagues");
process.env.AUTH_DATABASE_URL = (process.env.AUTH_DATABASE_URL || "").replace(/\/([^/?]+)(\?.*)?$/, (m, d, q) => `/${DBNAME}${q ?? ""}`);
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL)) throw new Error("test-art runs against a local database only");

const ROOT = path.join(__dirname, "..", "..");
const CACHE = process.env.ART_CACHE || path.join(os.homedir(), "rfl-art-cache");
const PUBLIC = path.join(ROOT, "public", "test-art");
/** How wide each kind of image is kept (WebP), by the column it's in. */
const WIDTH = { photo_url: 360, art_url: 600, logo_url: 600, backdrop_url: 1280 };

const H = require("./playtest").harness;
const pool = () => H.appCode().pool;
const one = async (sql, p) => (await pool().query(sql, p)).rows[0] ?? null;

/** An image fetched once into the cache, compressed; its served path. */
async function localize(url, width) {
  const hash = crypto.createHash("sha1").update(url).digest("hex").slice(0, 16);
  const name = `${hash}.webp`;
  const cached = path.join(CACHE, name);
  if (!fs.existsSync(cached)) {
    const r = await fetch(url, { headers: { "User-Agent": "GameYourShow-dev-tests/1.0" } });
    if (!r.ok) throw new Error(`${r.status} for ${url}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const sharp = require("sharp");
    await sharp(buf).resize({ width, withoutEnlargement: true }).webp({ quality: 74 }).toFile(cached);
  }
  fs.copyFileSync(cached, path.join(PUBLIC, name));
  return `/test-art/${name}`;
}
const FRAGMENT = /#frame=.*$/;
/** A row's image made local: its URL served from public/test-art (the framing after # kept), or as it was where it isn't a web URL. */
async function local(url, width) {
  if (!url || !/^https?:\/\//.test(url)) return url;
  const frame = (url.match(FRAGMENT) || [""])[0];
  return (await localize(url.replace(FRAGMENT, ""), width)) + frame;
}

async function artFor(seasonId) {
  const s = await one("SELECT ss.id, ss.show_id, s.slug, s.name, ss.season_number, ss.art_url FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  if (!s) throw new Error(`no season ${seasonId}`);
  if (!/^zt-/.test(s.slug)) throw new Error(`${s.name} ${s.season_number} isn't a zt season (${s.slug}): test-art only touches test copies`);
  const art = H.tsApp("lib/server/show-art");
  await pool().query("UPDATE shows SET art_off = false WHERE id = $1", [s.show_id]);
  const castN = await one("SELECT count(*)::int n, count(*) FILTER (WHERE photo_url IS NOT NULL)::int ph FROM season_cast WHERE season_id = $1", [seasonId]);
  if (has("refind") || !s.art_url || castN.ph < castN.n) {
    await art.fillShowArt(s.show_id).catch((e) => console.log(`  show art: ${e.message}`));
    await art.fillSeasonArt(seasonId).catch((e) => console.log(`  season art: ${e.message}`));
    const found = await art.fillCastPhotos(seasonId, undefined, { roster: true }).catch((e) => (console.log(`  cast photos: ${e.message}`), null));
    if (found) console.log(`  cast photos: ${found.found} of ${found.looked} found`);
  }
  // Every image the rows point at, local.
  fs.mkdirSync(CACHE, { recursive: true });
  fs.mkdirSync(PUBLIC, { recursive: true });
  let n = 0, failed = 0;
  const sh = await one("SELECT art_url, backdrop_url, logo_url FROM shows WHERE id = $1", [s.show_id]);
  const set = {};
  for (const k of ["art_url", "backdrop_url", "logo_url"])
    try {
      const v = await local(sh[k], WIDTH[k]);
      if (v !== sh[k]) (set[k] = v), n++;
    } catch (e) {
      failed++;
      console.log(`  ${k}: ${e.message}`);
    }
  if (Object.keys(set).length) await pool().query(`UPDATE shows SET ${Object.keys(set).map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1`, [s.show_id, ...Object.values(set)]);
  const ss = await one("SELECT art_url FROM show_seasons WHERE id = $1", [seasonId]);
  try {
    const v = await local(ss.art_url, WIDTH.art_url);
    if (v !== ss.art_url) (await pool().query("UPDATE show_seasons SET art_url = $2 WHERE id = $1", [seasonId, v]), n++);
  } catch (e) {
    failed++;
    console.log(`  season poster: ${e.message}`);
  }
  for (const c of (await pool().query("SELECT id, name, photo_url FROM season_cast WHERE season_id = $1", [seasonId])).rows)
    try {
      const v = await local(c.photo_url, WIDTH.photo_url);
      if (v !== c.photo_url) (await pool().query("UPDATE season_cast SET photo_url = $2 WHERE id = $1", [c.id, v]), n++);
    } catch (e) {
      failed++;
      console.log(`  ${c.name}: ${e.message}`);
    }
  const after = await one("SELECT count(*)::int n, count(*) FILTER (WHERE photo_url LIKE '/test-art/%')::int ph FROM season_cast WHERE season_id = $1", [seasonId]);
  const poster = await one("SELECT COALESCE(NULLIF(ss.art_url, ''), s.art_url) AS a, s.backdrop_url AS b FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
  console.log(`${s.name} ${s.season_number}: poster ${poster.a ? "yes" : "none"}, backdrop ${poster.b ? "yes" : "none"}, cast ${after.ph} of ${after.n} with a local photo; ${n} image(s) made local${failed ? `, ${failed} failed` : ""}`);
  return { season: `${s.name} ${s.season_number}`, cast: after, poster: !!poster.a, backdrop: !!poster.b, failed };
}

async function main() {
  let ids = (opt("seasons", "") || "").split(",").filter(Boolean);
  if (has("fixture")) {
    const fx = JSON.parse(fs.readFileSync(path.join(ROOT, ".ui-atlas/e2e/create/fixture.json"), "utf8"));
    ids = [...ids, ...Object.values(fx.seasons).map((x) => x.seasonId)];
  }
  if (!ids.length) return console.log("Usage: node scripts/dev-test/test-art.js --fixture | --seasons=<id,...> (see the header comment)");
  for (const id of ids) await artFor(id);
}
module.exports = { artFor, localize };
if (require.main === module)
  main()
    .then(async () => {
      await pool().end().catch(() => {});
      process.exit(0);
    })
    .catch(async (e) => {
      console.error(e && e.stack ? e.stack : e);
      await pool().end().catch(() => {});
      process.exit(1);
    });
