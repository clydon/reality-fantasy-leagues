// Dev-only: the pick chips' long-surname check (the main session, 2026-12-21, from the user: "Huts… #44" on every NHL pick; lane 6
// part 53). The watch along's pick chips sit three across at 390; a surname on one is never cut (game-glance.ts chipLines). This
// reads the big 4's longest real surnames and shoots them on a Pick a few's chips, failing on any cut.
//
//   names   the 10 longest surnames in each of the NFL, NBA, MLB and NHL, from ESPN's public team rosters (every team), with each
//           player's number, position and team, the surname as the app sets it (matchup-game.ts surname: the roster's last name
//           and what follows it; lane 6 part 53). Written to <out>/names.json (default .ui-atlas/chip-surnames). Reads ESPN only.
//           --from=app: what the app shows instead, from this database's sports seasons (season_cast's name, last name, number,
//           position and team, the surname through the app's own surname()); a league with no season here is left out.
//   shoot   on redesign-map-world.js's football week brought up with --few (best with --phase=before, so line 2 says number and
//           team, not yards), alex's three picks on Pick a few's Eagles at Jets (fewEJ) take three of a league's names at a time
//           (their season_cast rows' name, number and position), the watch along opened on that game's chip at --width (390), and
//           each pick chip's name is read off the page: a chip whose name isn't the whole surname, or whose name overflows its box,
//           or that grew taller than its row, fails. Frames <out>/<label>/<league>-<n>.png and <out>/<label>/check.json. The rows
//           are put back as they were after each league (and on a failure), so the world stays as it was brought up. Each chip's
//           share in view before the row scrolls is reported (three across, the third sits partly under the row's fade: a scroll,
//           not a cut, by part 52's rule), never failed.
//
//   node scripts/dev-test/chip-surnames.js names [--from=espn|app] [--out=.ui-atlas/chip-surnames]
//   export MSYS_NO_PATHCONV=1 BASE=http://localhost:3028
//   node scripts/dev-test/redesign-map-world.js up --few --phase=before     (run_in_background; stop it, then `down`)
//   node scripts/dev-test/chip-surnames.js shoot --label=after [--leagues=nfl,nba,mlb,nhl] [--width=390] [--world=...]
//
// Needs the app at BASE (the lane's) and, for shoot, the world up. zt rows only (the world's own Pick a few season); frames are
// private (.ui-atlas is ignored), never committed. Exits 1 on any cut name.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const OUT = arg("out", ".ui-atlas/chip-surnames");
const LEAGUES = { nfl: "football/nfl", nba: "basketball/nba", mlb: "baseball/mlb", nhl: "hockey/nhl" };
const ESPN = "https://site.api.espn.com/apis/site/v2/sports";

/** The app's own surname (matchup-game.ts surname: the provider's last name with what follows it, else all after the first name). */
const { surname } = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } })("../../src/lib/sports/matchup-game.ts");
const letters = (s) => s.replace(/[^\p{L}]/gu, "").length;

async function json(url) {
  const r = await fetch(url, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

/** The 10 longest by letters, then width (a hyphen or a space takes room too), each surname once. */
function longest(people) {
  const seen = new Set();
  return people
    .sort((a, b) => letters(b.surname) - letters(a.surname) || b.surname.length - a.surname.length)
    .filter((p) => (seen.has(p.surname) ? false : seen.add(p.surname)))
    .slice(0, 10);
}

async function names() {
  const out = {};
  const app = arg("from", "espn") === "app";
  const pool = app ? new (require("pg").Pool)({ connectionString: process.env.AUTH_DATABASE_URL }) : null;
  for (const [key, lg] of Object.entries(LEAGUES)) {
    if (app) {
      // What the app shows: this database's sports seasons' people (a team's defense left out), surnamed as the app does.
      const { rows } = await pool.query(
        `SELECT DISTINCT ON (c.provider_ids) c.name, c.last_name, c.jersey, c.role, c.tribe_name FROM season_cast c JOIN show_seasons ss ON ss.id = c.season_id JOIN shows s ON s.id = ss.show_id
          WHERE s.sports_league LIKE $1 AND c.provider_ids IS NOT NULL AND c.role IS NOT NULL AND c.role !~* '^(DEF|DST|D/ST)$'`,
        [`%:${lg}`]
      );
      if (!rows.length) continue;
      out[key] = longest(rows.map((r) => ({ full: r.name, last: r.last_name, surname: surname(r.name, r.last_name), number: r.jersey, position: r.role, team: r.tribe_name })));
      console.log(`${key}: ${rows.length} people here; ${out[key].map((p) => `${p.surname} #${p.number ?? "?"}${p.last ? "" : " (no last name yet)"}`).join(", ")}`);
      continue;
    }
    const teams = (await json(`${ESPN}/${lg}/teams?limit=64`)).sports?.[0]?.leagues?.[0]?.teams?.map((t) => t.team) ?? [];
    const people = [];
    for (const t of teams) {
      const r = await json(`${ESPN}/${lg}/teams/${t.id}/roster`).catch(() => null);
      // A roster is grouped by position (football, baseball, hockey) or flat (basketball).
      const all = (r?.athletes ?? []).flatMap((g) => (Array.isArray(g.items) ? g.items : [g]));
      for (const a of all) {
        const full = a.fullName || a.displayName;
        if (full) people.push({ full, last: a.lastName ?? null, surname: surname(full, a.lastName), number: a.jersey ?? null, position: a.position?.abbreviation ?? null, team: t.abbreviation });
      }
    }
    out[key] = longest(people);
    console.log(`${key}: ${teams.length} teams, ${people.length} people; ${out[key].map((p) => `${p.surname} #${p.number ?? "?"} ${p.position ?? ""} ${p.team}`).join(", ")}`);
  }
  await pool?.end();
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "names.json"), JSON.stringify(out, null, 2));
  console.log(`wrote ${path.join(OUT, "names.json")}`);
}

async function shoot() {
  const { Pool } = require("pg");
  const { execFileSync } = require("child_process");
  const LABEL = arg("label", "after");
  const WIDTH = arg("width", "390");
  const WORLDF = arg("world", ".ui-atlas/redesign-map/world.json");
  const WORLD = JSON.parse(fs.readFileSync(WORLDF, "utf8"));
  const NAMES = JSON.parse(fs.readFileSync(path.join(OUT, "names.json"), "utf8"));
  const which = arg("leagues", "nfl,nba,mlb,nhl").split(",");
  const g = WORLD.games?.fewEJ;
  if (!g) throw new Error("No fewEJ in the world: bring it up with --few");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  // alex's three picks: his answer to the game's question (castaway ids), each castaway's season_cast row (its name, number and
  // position: the chip reads the state's name and the row's number and position).
  const { rows: ls } = await pool.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId]);
  const state0 = ls[0].state;
  const alex = state0.players.find((x) => x.name === "Alex");
  const { rows: an } = await pool.query("SELECT answer FROM game_answers WHERE league_id = $1 AND player_id = $2 AND question = 'few'", [g.leagueId, alex.id]);
  const picked = (an[0]?.answer ?? []).map((id) => state0.castaways.find((c) => c.id === id)).filter(Boolean);
  if (picked.length < 3) throw new Error(`alex has ${picked.length} picks on fewEJ, not 3`);
  const rows0 = (await pool.query("SELECT id, name, jersey, role, last_name FROM season_cast WHERE id = ANY($1::uuid[])", [picked.map((c) => c.seasonCastId)])).rows;
  const put = async (names) => {
    const st = structuredClone(state0);
    for (let k = 0; k < 3; k++) {
      const c = st.castaways.find((x) => x.id === picked[k].id);
      const r = rows0.find((x) => x.id === picked[k].seasonCastId);
      const p = names?.[k];
      // Their full name and the roster's last name, as a roster read writes them: the chip's surname is the app's own.
      if (p) c.name = p.full;
      await pool.query("UPDATE season_cast SET name = $2, jersey = $3, role = $4, last_name = $5 WHERE id = $1", [r.id, p ? c.name : r.name, p ? p.number : r.jersey, p ? (p.position ?? r.role) : r.role, p ? (p.last ?? null) : r.last_name]);
    }
    await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [g.leagueId, names ? st : state0]);
  };
  const dir = path.join(OUT, LABEL);
  fs.mkdirSync(dir, { recursive: true });
  const report = [];
  let bad = 0;
  try {
    for (const lg of which) {
      const list = NAMES[lg] ?? [];
      for (let i = 0; i < list.length; i += 3) {
        // Three at a time; the last few padded with the league's longest, so every frame is three across.
        const three = [0, 1, 2].map((k) => list[i + k] ?? list[k]);
        const frame = `${lg}-${i / 3 + 1}`;
        await put(three);
        // The frame through sports-types-shots.js's live view (the watch along on Eagles at Jets, Pick a few's chip chosen).
        // Once more on a miss (a cold dev server's first compile can pass the page's 30 s).
        for (let tries = 0; tries < 2 && !fs.existsSync(path.join(dir, frame, "alex", "live-fewEJ.png")); tries++)
          execFileSync(process.execPath, ["scripts/dev-test/sports-types-shots.js", `--label=${frame}`, "--who=alex", "--views=live-fewEJ", `--world=${WORLDF}`, `--out=${dir}`, `--width=${WIDTH}`], { stdio: ["ignore", "ignore", "inherit"], env: process.env });
        fs.renameSync(path.join(dir, frame, "alex", "live-fewEJ.png"), path.join(dir, `${frame}.png`));
        const chips = JSON.parse(fs.readFileSync(path.join(dir, frame, "shots.json"), "utf8"))["alex/live-fewEJ:chips"] ?? [];
        fs.rmSync(path.join(dir, frame), { recursive: true, force: true });
        for (const p of three.slice(0, Math.min(3, list.length - i))) {
          const c = chips.find((x) => x.name === p.surname) ?? chips.find((x) => x.name && p.surname.startsWith(x.name.replace(/…$/, "")));
          const cut = !c || c.name !== p.surname || c.overflow;
          // A chip may widen, never grow taller than its row's 44.
          const tall = !!c && c.height > 44.5;
          if (cut || tall) bad++;
          report.push({ league: lg, surname: p.surname, number: p.number, position: p.position, team: p.team, shown: c?.name ?? null, second: c?.second ?? null, width: c ? Math.round(c.width) : null, seen: c?.seen ?? null, cut: !!cut, tall, frame: `${frame}.png` });
          console.log(`${cut || tall ? "FAIL" : "ok  "} ${lg} ${p.surname} -> "${c?.name ?? "(no chip)"}" / "${c?.second ?? ""}" ${c ? `${Math.round(c.width)}px, ${Math.round((c.seen ?? 0) * 100)}% in view` : ""}${tall ? " taller than its row" : ""}`);
        }
      }
    }
  } finally {
    await put(null);
    await pool.end();
  }
  fs.writeFileSync(path.join(dir, "check.json"), JSON.stringify(report, null, 2));
  console.log(`${report.length} chips, ${bad} cut or tall; frames in ${dir}`);
  process.exit(bad ? 1 : 0);
}

const cmd = process.argv[2];
(cmd === "names" ? names() : cmd === "shoot" ? shoot() : Promise.reject(new Error("names | shoot"))).catch((e) => {
  console.error(e.message);
  process.exit(1);
});
