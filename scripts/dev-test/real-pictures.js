// Dev-only: production's pictures in the local zt couch, for every local screenshot and story (the user, 2026-12-19: "For any further
// local screenshots I want us to have logos, player pictures, etc all loaded so we have an accurate representation of what it could
// look like"). redesign-map-world.js's `up` loads them every time; any other world can do the same:
//   teams    the stand-in's football league and teams as the real ones they stand for (name, abbreviation, colour; every id kept, so
//            each box, answer and key still matches), from the 2025 NFL tape (~/rfl-tapes/sports/football-nfl-2025.json, never in git)
//   players  each team's people as its real players by position (name, number, ESPN's headshot): its leaders the season's real ones
//            (the tape's box scores summed), the rest its roster's
//   logos    each team's logo as the couch's own team picture, composed as the user's couch got them (couch-team-pictures.js), each
//            downloaded once into .ui-atlas/real-pictures/ (ignored)
//   faces    the zt people wear Open Peeps faces (BACKLOG 600), each one's fixed by first name with a fixed colour (LOOKS), so the
//            same person looks the same in every world and frame: any uploaded picture taken out (FACES=initial: their initials, for
//            a before frame)
//   league   the couch's league art: alex's choice of the league's own photo (league-art.ts)
//   show     the zt Survivor's poster and backdrop, as test-art.js saved Survivor's (~/rfl-art-cache, served from public/test-art/,
//            both ignored); its cast already wears the mock's real photos (new-fixture.js)
//   names    the zt people by first name (Alex, Riley, ...): user.name and their seats and chat lines (profile.ts renameEverywhere, never
//            the profile route, which would rename the username); `down` puts the usernames back
// The local database and the zt_nd couch only: nothing here is committed, put in the app's assets or loaded for another couch.
//
//   const rp = require("./real-pictures");
//   rp.dressTeams(teams), rp.dressEvents(events), rp.dressLeagues(names)   before the stand-in starts (pickem-week-world's hooks)
//   rp.leader(team, "QB")                                                  a stand-in team's real leader at QB, RB or WR (null: none)
//   await rp.load(pool, couch)                                             the logos, faces and league art into the couch
//   await rp.loadGame(pool, couch, league, [home, away])                   the same for one replayed game's own two teams (check-just-me.js --shots)
//   node scripts/dev-test/real-pictures.js load [--couch=<id>]             the same on a world already up (default: the zt_nd couch)
//   node scripts/dev-test/real-pictures.js down                            takes them out again (the world's down leaves the zt people)
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");

const FB = "football/zt-scf";
const TAPE = path.join(os.homedir(), "rfl-tapes", "sports", "football-nfl-2025");
const DIR = path.join(__dirname, "..", "..", ".ui-atlas", "real-pictures");
const PEOPLE = ["alex", "riley", "jordan", "sam", "casey"];
/** Each stand-in team (league-story-world.js) and the real team it stands for, by ESPN's abbreviation. */
const STANDS_FOR = { 9301: "PHI", 9302: "DAL", 9303: "NYG", 9304: "NYJ", 9305: "CHI", 9306: "DET", 9307: "BUF", 9308: "KC", 9309: "BAL", 9310: "SF", 9311: "GB", 9312: "LAR", 9313: "CIN", 9314: "PIT" };

let cached;
/** The tape's teams by abbreviation, each with its season leaders (QB, RB, WR by yards) and every box athlete's number. */
function tape() {
  if (cached) return cached;
  const file = path.join(DIR, "nfl-2025-people.json");
  if (fs.existsSync(file)) return (cached = JSON.parse(fs.readFileSync(file, "utf8")));
  const t = JSON.parse(fs.readFileSync(`${TAPE}.json`, "utf8"));
  const yards = {}; // team id → stat → athlete id → { yds, athlete }
  const jersey = {};
  const dir = path.join(TAPE, "summaries");
  for (const f of fs.readdirSync(dir)) {
    const s = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
    for (const side of s.boxscore?.players ?? []) {
      for (const st of side.statistics ?? []) {
        const at = (st.labels ?? []).indexOf("YDS");
        for (const a of st.athletes ?? []) {
          if (a.athlete?.jersey) jersey[a.athlete.id] = a.athlete.jersey;
          if (!["passing", "rushing", "receiving"].includes(st.name) || at < 0) continue;
          const row = (((yards[side.team.id] ??= {})[st.name] ??= {})[a.athlete.id] ??= { yds: 0, athlete: a.athlete });
          row.yds += Number(String(a.stats?.[at] ?? "0").replace(/,/g, "")) || 0;
        }
      }
    }
  }
  const teams = {};
  for (const abbr of Object.values(STANDS_FOR)) {
    const team = t.teams.find((x) => x.abbreviation === abbr);
    if (!team) continue;
    const top = (stat) => {
      const best = Object.values(yards[team.id]?.[stat] ?? {}).sort((a, b) => b.yds - a.yds)[0]?.athlete;
      return best ? { id: best.id, name: best.displayName, jersey: best.jersey ?? jersey[best.id] ?? null, headshot: best.headshot?.href ?? `https://a.espncdn.com/i/headshots/nfl/players/full/${best.id}.png` } : null;
    };
    teams[abbr] = {
      id: team.id,
      name: team.name,
      short: team.short,
      location: team.location,
      abbreviation: team.abbreviation,
      color: team.color,
      logo: team.logo,
      leaders: { QB: top("passing"), RB: top("rushing"), WR: top("receiving") },
      roster: (team.roster ?? []).filter((p) => p.headshot && p.status !== "inactive").map((p) => ({ id: p.id, name: p.name, abbr: p.abbr, headshot: p.headshot, jersey: p.jersey ?? jersey[p.id] ?? null })),
    };
  }
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(teams));
  return (cached = teams);
}

const realOf = (standIn) => (STANDS_FOR[standIn] ? tape()[STANDS_FOR[standIn]] ?? null : null);

/** A stand-in team's real leader at QB, RB or WR: { name, jersey, headshot }, or null. */
function leader(team, pos) {
  const l = realOf(team)?.leaders?.[pos];
  return l ? { name: l.name, jersey: l.jersey, headshot: l.headshot } : null;
}

/** The stand-in's teams as the real ones: names, abbreviation, colour, and each person a real player of their position (ids kept).
 *  A leader (`<team>91` to `93`) is the season's real leader; anyone else the roster's next player at that position. */
function dressTeams(teams) {
  return teams.map((t) => {
    const real = t.league === FB ? realOf(t.id) : null;
    if (!real) return t;
    const used = new Set(Object.values(real.leaders).filter(Boolean).map((l) => l.id));
    const roster = (t.roster ?? []).map((p) => {
      const pos = p.abbr ?? p.position;
      const lead = new RegExp(`^${t.id}9[123]$`).test(p.id) ? real.leaders[pos] : null;
      const r = lead ?? real.roster.find((x) => x.abbr === pos && !used.has(x.id));
      if (!r) return p;
      used.add(r.id);
      return { ...p, name: r.name, headshot: r.headshot, ...(r.jersey ? { jersey: r.jersey } : {}) };
    });
    return { ...t, name: real.name, short: real.short, location: real.location, abbreviation: real.abbreviation, color: real.color, roster };
  });
}

/** A line's favourite in the real team's abbreviation ("ZKC -3.5" → "KC -3.5"). */
function dressEvents(events) {
  const abbr = Object.fromEntries(Object.values(STANDS_FOR).map((a) => [`Z${a}`, a]));
  return events.map((e) => (e.odds?.details ? { ...e, odds: { ...e.odds, details: e.odds.details.replace(/\bZ[A-Z]{2,3}\b/, (z) => abbr[z] ?? z) } } : e));
}

/** The stand-in football league named as the real one. */
const dressLeagues = (names) => names.map((l) => (l.league === FB ? { ...l, name: "National Football League", short: "NFL" } : l));

async function fetchOnce(url, file) {
  if (fs.existsSync(file)) return fs.readFileSync(file);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
  return bytes;
}

/** The show's art: Survivor's poster and backdrop from test-art.js's cache (real art stays out of the repo: public/test-art is ignored). */
async function showArt(pool) {
  const cache = process.env.ART_CACHE || path.join(os.homedir(), "rfl-art-cache");
  const art = {};
  for (const [k, file] of [["art", "fe5d7acacc815609.webp"], ["backdrop", "f09751d570392071.webp"]]) {
    const from = path.join(cache, file);
    if (!fs.existsSync(from)) continue;
    const to = path.join(__dirname, "..", "..", "public", "test-art", file);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (!fs.existsSync(to)) fs.copyFileSync(from, to);
    art[k] = `/test-art/${file}`;
  }
  if (art.art) await pool.query("UPDATE shows SET art_url = $1, backdrop_url = $2 WHERE slug = 'zt-nd-survivor'", [art.art, art.backdrop ?? null]);
}

/** First names, as people's profiles carry them (their seats and chat lines too), before the shots read them. */
async function firstNames(pool, jiti) {
  const { renameEverywhere } = jiti("../../src/lib/server/profile.ts");
  for (const who of PEOPLE) {
    const { rows } = await pool.query(`UPDATE "user" SET name = $2 WHERE username = $1 RETURNING id`, [`zt_nd_${who}`, who[0].toUpperCase() + who.slice(1)]);
    if (rows[0]) await renameEverywhere(rows[0].id, who[0].toUpperCase() + who.slice(1));
  }
}

const ownerOf = async (pool, couch) => (await pool.query("SELECT user_id FROM couch_members WHERE couch_id = $1 ORDER BY (role = 'owner') DESC, joined_at LIMIT 1", [couch])).rows[0].user_id;
/** ESPN's teams, each with its logo for its colour: fetched once and kept. */
async function espnList() {
  const file = path.join(DIR, "espn-nfl-teams.json");
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const list = await require("../couch-team-pictures.js").espnTeams("football/nfl").catch(() => []);
  if (list.length) {
    fs.mkdirSync(DIR, { recursive: true }); // a fresh folder has no .ui-atlas yet
    fs.writeFileSync(file, JSON.stringify(list));
  }
  return list;
}

/** A replayed game's own teams (sport-live-fixture.js: the real ones' ids, in a made-up league): their logos as the couch's team pictures, its people's
 *  names and faces, and the show's name and art. They go with the couch. */
async function loadGame(pool, couch, league, ids) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("real-pictures loads into a local database only");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { compose } = require("../couch-team-pictures.js");
  const { setCouchPicture, teamKey } = jiti("../../src/lib/server/couch-pictures.ts");
  const [owner, list] = [await ownerOf(pool, couch), await espnList()];
  for (const id of ids) {
    const t = list.find((x) => x.id === String(id));
    if (!t) continue;
    const logo = await fetchOnce(t.logo, path.join(DIR, "logos", `nfl-${t.id}${path.extname(new URL(t.logo).pathname) || ".png"}`));
    await setCouchPicture(couch, teamKey(league, t.id), { bytes: await compose(logo, t.color), type: "image/webp" }, owner, "load");
  }
  await faces(pool, null);
  await firstNames(pool, jiti);
  await showArt(pool);
  await pool.query("UPDATE shows SET name = 'Survivor' WHERE slug = 'zt-nd-survivor'");
}

/** The logos (as the couch's team pictures), the made-up faces and the couch's league art, into the zt_nd couch. */
async function load(pool, couch) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("real-pictures loads into a local database only");
  const { rows: on } = await pool.query("SELECT c.id FROM couches c WHERE c.id = $1 AND c.name LIKE 'ZT %'", [couch]);
  if (!on.length) throw new Error("real-pictures loads into a zt couch only");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { compose } = require("../couch-team-pictures.js");
  const { setCouchPicture, teamKey } = jiti("../../src/lib/server/couch-pictures.ts");
  const owner = await ownerOf(pool, couch);
  // ESPN's own logo for each team's colour (couch-team-pictures.js logoFor); else the tape's default logo.
  const list = await espnList();
  for (const [standIn, abbr] of Object.entries(STANDS_FOR)) {
    const real = tape()[abbr];
    if (!real) continue;
    const url = list.find((t) => t.id === real.id)?.logo ?? real.logo;
    const logo = await fetchOnce(url, path.join(DIR, "logos", `${abbr.toLowerCase()}${path.extname(new URL(url).pathname) || ".png"}`));
    await setCouchPicture(couch, teamKey(FB, standIn), { bytes: await compose(logo, real.color), type: "image/webp" }, owner, "load");
  }
  // Everyone's default face (BACKLOG 600), as production draws it for anyone who hasn't chosen: no uploaded picture, no chosen face.
  await faces(pool, process.env.FACES === "initial" ? "initial" : null);
  await firstNames(pool, jiti);
  await showArt(pool);
  // The couch's league art: alex's choice of the league's own photo (everyone on the couch sees it: league-art.ts).
  await pool.query(`INSERT INTO user_settings (user_id) SELECT id FROM "user" WHERE username = 'zt_nd_alex' ON CONFLICT (user_id) DO NOTHING`);
  await pool.query(
    `UPDATE user_settings SET league_art = COALESCE(league_art, '{}'::jsonb) || jsonb_build_object($1::text, 'football-night-v1') WHERE user_id = (SELECT id FROM "user" WHERE username = 'zt_nd_alex')`,
    [FB]
  );
}

/**
 * The same face and colour for each zt person in every world (the main session, 2026-12-20: the worlds make the zt users with new
 * ids on each `up`, and a face and colour are seeded by id, so alex wore another face in each before and after frame). Keyed by
 * first name: one of the bunch each (src/lib/faces.ts BUNCH) and one palette colour each (src/lib/people.ts PALETTE).
 */
const LOOKS = { alex: ["fox", "#8db85e"], riley: ["owl", "#5089c9"], jordan: ["panda", "#e86f9a"], sam: ["tiger", "#f2804b"], casey: ["koala", "#a76bb0"],
  // More people's (more-people.js, draft-fixture.js --people), so a before and an after show the same twelve.
  christopher: ["crab", "#cfc8bb"], priya: ["penguin", "#a76bb0"], jo: ["dog", "#f2804b"], maximilian: ["bison", "#5089c9"], dana: ["bear", "#e86f9a"], theo: ["butterfly", "#8db85e"], nina: ["ladybug", "#cfc8bb"], omar: ["elephant", "#a76bb0"] };

/** Their fixed face and colour for people whose usernames start `prefix` ("zt_nd_", "zt_dr_"), whoever has one. */
async function looks(pool, prefix) {
  const { rows } = await pool.query(`SELECT id, username FROM "user" WHERE starts_with(username, $1)`, [prefix]);
  for (const r of rows) {
    const look = LOOKS[r.username.slice(prefix.length)];
    if (look) await pool.query("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = $3", [r.id, require("./face-of").faceOf(look[0]), look[1]]);
  }
}

/** The zt_nd people's faces: each one's fixed face and colour (LOOKS; no picture over them); "initial", their initials as before faces. */
async function faces(pool, face) {
  await pool.query(`DELETE FROM user_pictures WHERE user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\_nd\_%')`);
  await pool.query(`INSERT INTO user_settings (user_id) SELECT id FROM "user" WHERE username LIKE 'zt\_nd\_%' ON CONFLICT (user_id) DO NOTHING`);
  const { rows } = await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\_nd\_%'`);
  for (const r of rows) {
    const look = LOOKS[r.username.replace(/^zt_nd_/, "")] ?? null;
    await pool.query(`UPDATE user_settings SET face = $2, colour = COALESCE($3, colour) WHERE user_id = $1`, [r.id, face ?? (look ? require("./face-of").faceOf(look[0]) : null), look ? look[1] : null]);
  }
}

async function down(pool) {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { renameEverywhere } = jiti("../../src/lib/server/profile.ts");
  const { rows } = await pool.query(`UPDATE "user" SET name = username WHERE username LIKE 'zt\\_nd\\_%' AND name <> username RETURNING id, username`);
  for (const r of rows) await renameEverywhere(r.id, r.username);
  await pool.query("UPDATE shows SET art_url = NULL, backdrop_url = NULL WHERE slug = 'zt-nd-survivor' AND art_url LIKE '/test-art/%'");
  await pool.query(`DELETE FROM user_pictures WHERE user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_nd\\_%')`);
  await pool.query(`UPDATE user_settings SET league_art = league_art - $1 WHERE user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_nd\\_%') AND league_art ? $1`, [FB]);
  await pool.query(`DELETE FROM couch_pictures WHERE key LIKE $1 AND couch_id IN (SELECT id FROM couches WHERE name LIKE 'ZT %')`, [`team:${FB}:%`]);
}

module.exports = { looks, STANDS_FOR, leader, dressTeams, dressEvents, dressLeagues, load, loadGame, down };

if (require.main === module) {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const args = process.argv.slice(2);
  const couchArg = (args.find((a) => a.startsWith("--couch=")) || "").slice(8);
  (async () => {
    if (args[0] === "down") await down(pool);
    else {
      const couch = couchArg || (await pool.query("SELECT id FROM couches WHERE name = 'ZT Survivor 51' ORDER BY created_at DESC LIMIT 1")).rows[0]?.id;
      if (!couch) throw new Error("no zt_nd couch: bring a world up first");
      await load(pool, couch);
      console.log(`Pictures loaded into ${couch}.`);
    }
    await pool.end();
  })().catch(async (e) => {
    console.error(e);
    await pool.end();
    process.exit(1);
  });
}
