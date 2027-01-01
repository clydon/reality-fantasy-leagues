// The site owner's one-off: team pictures into ONE couch, by hand (docs/PLAN-team-logos.md L6). Not a feature: the app never
// supplies a team's logo to anyone. This is the owner doing for their own private couch what any member may do one team at a time
// (set a picture only that couch sees); each row is recorded as set by them (source 'load'). Never run it for anyone else's couch,
// and never commit the pictures it makes (the repo is public).
//
//   node scripts/couch-team-pictures.js --couch <couch id> --by <username> --league football/nfl[,basketball/nba,...] [--dry-run] [--out <dir>]
//   node scripts/couch-team-pictures.js --couch <couch id> --remove        takes away every picture this script set on that couch
//   --couch only: the database's one couch (refused, listing them, when there are more); --by owner: that couch's owner
//
// A football team gets its logo by itself as well, nothing behind it, once for each of its two colors (bare(), logoKey): the score over the field puts
// behind it the color the team has in that game (src/new/sports/parts.tsx), which on a night two teams would look alike is its other one. --bare: only
// those, for a couch that has its squares already; a team somebody put their own picture up for is left alone.
//
// For each team in each league: ESPN's team list (its default logo and its colour; the app's own reader drops logos on purpose),
// the logo downloaded once, composed into a finished 256 by 256 square (compose(), the plan's "Composition": the team's colour
// as the plate in the badge's shape, the logo for that colour contained with 8% padding),
// and saved with couch-pictures.ts setCouchPicture under the team's key (team:<league>:<ESPN id>, the key our badges carry).
// --by must be on the couch. --dry-run composes and writes nothing (--out saves the squares as files to look at, outside the repo).
//
// Needs: the database in .env.local (AUTH_DATABASE_URL), or set AUTH_DATABASE_URL for another one: production only with the owner's say-so.
// Talks to ESPN: one team list per league and one download per team (about 32 a league).
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env.local"), quiet: true });
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const team = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { teamInk } = team("../src/lib/sports/team-badge.ts");
const { coloursOf, teamLook } = team("../src/lib/team-look/colours.ts");

const SIZE = 256;
// The composition (docs/PLAN-team-logos.md, "Composition", decided through impeccable 2026-11-22).
// The composition (docs/PLAN-team-logos.md, "Composition"; the user's call 2026-11-22: the team's colour behind, little padding):
// the team's colour as the plate in the badge's own shape (its corner cut from 68% down the right edge to 76% along the bottom, its
// faint white inner edge), the logo contained in a box inset 8% all round. The logo is the version drawn for the team's colour.
const PAD = 0.08;
const CUT = { right: 0.68, bottom: 0.76 };
const SHAPE = `M0 0H${SIZE}V${SIZE * CUT.right}L${SIZE * CUT.bottom} ${SIZE}H0Z`;

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const flag = (name) => process.argv.includes(`--${name}`);

/** A logo (any image bytes) and a team's colour (hex, no #) as the finished square: WebP bytes. */
async function compose(logo, color) {
  const box = Math.round(SIZE * (1 - 2 * PAD));
  const fitted = await sharp(logo).resize(box, box, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const plate = /^[0-9a-f]{6}$/i.test(color ?? "") ? `#${color}` : "#4a4558";
  const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">${body}</svg>`);
  const edge = svg(`<clipPath id="c"><path d="${SHAPE}"/></clipPath><path d="${SHAPE}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="6" clip-path="url(#c)"/>`);
  const shaped = await sharp(svg(`<path d="${SHAPE}" fill="${plate}"/>`))
    .composite([{ input: fitted, left: Math.round(SIZE * PAD), top: Math.round(SIZE * PAD) }, { input: edge }, { input: svg(`<path d="${SHAPE}" fill="#000"/>`), blend: "dest-in" }])
    .png()
    .toBuffer();
  return sharp(shaped).webp({ quality: 90, alphaQuality: 100 }).toBuffer();
}

/** A logo by itself as a mark lays it on a color of its own: the same box, nothing behind it. WebP bytes. */
async function bare(logo) {
  const [box, pad] = [Math.round(SIZE * (1 - 2 * PAD)), Math.round(SIZE * PAD)];
  return sharp(logo).resize(box, box, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).extend({ top: pad, bottom: SIZE - box - pad, left: pad, right: SIZE - box - pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90, alphaQuality: 100 }).toBuffer();
}

/** The logo to put on the team's colour: ESPN's own "on primary colour" version when there is one, else the version for a dark
 *  ground when the colour is dark (most are), else the default. */
function logoFor(logos, color) {
  const rel = (l) => l.rel ?? [];
  const onPrimary = logos.find((l) => rel(l).includes("primary_logo_on_primary_color"));
  if (onPrimary) return onPrimary;
  const dark = teamInk(color) === "#fff";
  return (dark && logos.find((l) => rel(l).includes("dark") && !rel(l).includes("scoreboard"))) || logos.find((l) => rel(l).includes("default") && !rel(l).includes("dark")) || logos[0];
}

/** A football team's logo for each of its colors (coloursOf): ESPN's own version for that one, else the one for a ground as dark or as light. */
function bothOf(logos, t) {
  return coloursOf(teamLook({ abbr: t.abbreviation, color: t.color, alt: t.alternateColor })).map(({ c, second }) => {
    const own = logos.find((l) => (l.rel ?? []).includes(second ? "primary_logo_on_secondary_color" : "primary_logo_on_primary_color"));
    return { color: c.slice(1), logo: (own ?? logoFor(logos.filter((l) => !(l.rel ?? []).includes("primary_logo_on_primary_color")), c.slice(1)))?.href ?? null };
  }).filter((x) => x.logo);
}

/** ESPN's teams in a league ("football/nfl"): id, name, colour and the logo for its colour (logoFor), and football's for both (bothOf). */
async function espnTeams(league) {
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${league}/teams?limit=1000`);
  if (!r.ok) throw new Error(`ESPN ${league}: ${r.status}`);
  const j = await r.json();
  const teams = j.sports?.[0]?.leagues?.[0]?.teams ?? [];
  return teams
    .map(({ team: t }) => {
      const logos = t.logos ?? [];
      const best = logos.length ? logoFor(logos, t.color) : null;
      return { id: String(t.id), name: t.displayName, color: t.color ?? null, logo: best?.href ?? null, both: logos.length && /^football\//.test(league) && t.color ? bothOf(logos, t) : [], active: t.isActive !== false };
    })
    .filter((t) => t.active && t.logo);
}

async function main() {
  let couch = arg("couch");
  if (!couch || (couch !== "only" && !/^[0-9a-f-]{36}$/i.test(couch))) throw new Error("say the couch: --couch <couch id> (or --couch only)");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
  const { pool } = jiti("../src/lib/server/db.ts");
  try {
    if (couch === "only") {
      const { rows: all } = await pool.query("SELECT c.id, c.name, count(m.user_id)::int AS members FROM couches c LEFT JOIN couch_members m ON m.couch_id = c.id GROUP BY c.id ORDER BY c.created_at");
      if (all.length !== 1) throw new Error(`--couch only needs exactly one couch; there are ${all.length}: ${all.map((c) => `"${c.name}" (${c.members} members) ${c.id}`).join("; ")}`);
      couch = all[0].id;
    }
    const { rows: couches } = await pool.query("SELECT name FROM couches WHERE id = $1", [couch]);
    if (!couches[0]) throw new Error(`no couch ${couch}`);
    if (flag("remove")) {
      const { rowCount } = await pool.query("DELETE FROM couch_pictures WHERE couch_id = $1 AND source = 'load'", [couch]);
      console.log(`removed ${rowCount} pictures this script set on "${couches[0].name}"`);
      return;
    }
    const by = arg("by");
    const leagues = (arg("league") ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!by || !leagues.length) throw new Error("say who and which leagues: --by <username> --league football/nfl[,...]");
    const { rows: who } = await pool.query(
      by === "owner"
        ? `SELECT m.user_id AS id FROM couch_members m WHERE m.couch_id = $2 AND m.role = 'owner' AND $1 = 'owner' ORDER BY m.joined_at NULLS LAST LIMIT 1`
        : `SELECT u.id FROM "user" u JOIN couch_members m ON m.user_id = u.id AND m.couch_id = $2 WHERE lower(u.username) = lower($1)`,
      [by, couch]
    );
    if (!who[0]) throw new Error(`${by} isn't on that couch`);
    const dry = flag("dry-run");
    const out = arg("out");
    if (out) fs.mkdirSync(out, { recursive: true });
    const { setCouchPicture, teamKey, logoKey } = jiti("../src/lib/server/couch-pictures.ts");
    console.log(`${dry ? "(dry run) " : ""}team pictures into "${couches[0].name}", set by ${by}`);
    for (const league of leagues) {
      const teams = await espnTeams(league);
      let done = 0;
      const failed = [];
      for (const t of teams) {
        try {
          const get = async (url) => {
            const r = await fetch(url);
            if (!r.ok) throw new Error(`logo ${r.status}`);
            return Buffer.from(await r.arrayBuffer());
          };
          const key = teamKey(league, t.id);
          if (!flag("bare")) {
            const square = await compose(await get(t.logo), t.color);
            if (out) fs.writeFileSync(path.join(out, `${league.replace("/", "-")}-${t.id}.webp`), square);
            if (!dry) await setCouchPicture(couch, key, { bytes: square, type: "image/webp" }, who[0].id, "load");
          }
          const { rows: has } = t.both.length ? await pool.query("SELECT source FROM couch_pictures WHERE couch_id = $1 AND key = $2", [couch, key]) : { rows: [] };
          if (flag("bare") && !dry && has[0]?.source !== "load") throw new Error(has[0] ? "somebody's own picture, left as it is" : "no square yet");
          for (const b of t.both) {
            const logo = await bare(await get(b.logo));
            if (out) fs.writeFileSync(path.join(out, `${league.replace("/", "-")}-${t.id}-on-${b.color}.webp`), logo);
            if (!dry) await setCouchPicture(couch, logoKey(key, b.color), { bytes: logo, type: "image/webp" }, who[0].id, "load");
          }
          done++;
        } catch (e) {
          failed.push(`${t.name}: ${e.message}`);
        }
      }
      console.log(`${league}: ${done} of ${teams.length}${failed.length ? `; not done: ${failed.join("; ")}` : ""}`);
    }
  } finally {
    await pool.end();
  }
}

module.exports = { compose, bare, espnTeams };
if (require.main === module)
  main().catch((e) => {
    console.error(e.message || e);
    process.exitCode = 1;
  });
