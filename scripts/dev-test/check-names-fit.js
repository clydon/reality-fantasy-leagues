// Dev-only look: a season whose people go by long names, on every screen of the show at phone size: each short name is whole, on one line
// or two, never cut mid-word ("Johnny Bananas" where "John" had been: BACKLOG, 2026-12-22). The season is made up, its cast The Challenge
// 42's as the show bills them (the names tests/cast-name.test.js knows): nicknames in quotes in the name itself (CT, Johnny Bananas,
// Tori, Lete, Leo, Izzy) and names our bot finds (Cara Maria, Anna Leigh: season_cast.goes_by). Six episodes in, Johnny Bananas out in the
// sixth, on game-types-world.js's couch with every kind of game: alex hasn't revealed it (the reveal, and every page with him still
// in), riley has (he's out everywhere), casey only watches, sam is two episodes behind.
//
//   BASE=http://localhost:3041 node scripts/dev-test/check-names-fit.js <outDir> [--who=alex,riley,casey] [--views=home,page-W1,...]
//        [--pages=cast,person,...] [--photos=<json: { name: url }>] [--width=390] [--keep] [--up-only] [--walk-only]
//   BASE=... node scripts/dev-test/check-names-fit.js <outDir> --draft [--photos=...]   the draft rooms alone: draft-fixture.js's couch
//        mid-draft, the same people in its cast, as alex, who's up
//   node scripts/dev-test/check-names-fit.js --down
//
// The frames are game-types-shots.js's (its views, every beat of the reveal among them) and the pages it doesn't take (PAGES below).
// What's cut is overlaps.js cutIn's: said a line each (how, where, how much of it is drawn), and FAIL when it's what someone goes by;
// a full name ("John “Johnny Bananas” DeVenanzio") cut short is said too, as a note. A name drawn over other words fails too (the
// shots tool's views), and a face that a two-line name pushes out of its row. Exit 1 on a failure.
// Each night's votes are in too, written as recaps say them ("Johnny Bananas"), for who voted for whom and the votes' own stats.
//   --through=5  results through Ep 5 instead, seen by everyone: he's still in on every page, the watch along's too
//   --his=11     the episode he goes home in (default 6): 11, with --through=6, deals him onto everyone's team in the lineup games (their
//                rows, scores, matchups and lineup sheets)
//   --photos     faces for the cast (a file of your own, outside git); without it they wear their letter
//   --keep       leaves the world up; --walk-only looks at one that's up (its world.json in <outDir>)
//
// Needs the app at BASE and a local database: zt_nd_ people and zt-nd- rows only (new-fixture.js), taken down at the end. The frames are
// private: <outDir> under .ui-atlas or outside the repo, never committed.
require("dotenv").config({ path: ".env.local", quiet: true });
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const world = require("./game-types-world");
const { fromName } = require("../../src/lib/game/cast-name.js");
const { cutIn, offLine, overlapsDown, overlapsIn } = require("./overlaps");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-names-fit runs against a local database only");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => args.includes(`--${k}`);
const OUT = args.find((a) => !a.startsWith("--"));
if (!OUT && !has("down")) throw new Error("usage: check-names-fit.js <outDir> [--who=...] [--views=...] [--pages=...] [--keep] | --down");
const W = Number(arg("width", "390"));
/** The episode he goes home in, and the one the results are through. */
const HIS = Number(arg("his", "6"));
const THROUGH = Number(arg("through", String(Math.min(HIS, 6))));

// In the order they go: one an episode, the last six in the finale (the winner last); he goes in his own (`--his`).
const TEAMS = [["blue-team", "Blue Team", "#4a90d9"], ["orange-team", "Orange Team", "#e0813a"], ["gray-team", "Gray Team", "#9aa3ad"]];
const CAST = [
  ["Reilly Smedley", 0], ["Brad Fiorenza", 0], ["Leonardo “Leo” Dionicio", 2], ["Nurys Mateo", 2], ["Isabella “Izzy” Fairthorne", 1],
  ["John “Johnny Bananas” DeVenanzio", 1], ["Anna Leigh Wilson", 0, "Anna Leigh"], ["Chris Underwood", 2], ["Keanu Soto", 2], ["Justin Hinsley", 1],
  ["Alexis “Lete” Lete", 0], ["Adrienne Naylor", 2], ["Michele Fitzgerald", 1], ["Cassidy Clark", 2], ["Will Gagnon", 1],
  ["Victoria “Tori” Deal", 1], ["Chris “CT” Tamburello", 1], ["Cara Maria Sorbello", 0, "Cara Maria"],
];
CAST.splice(HIS - 1, 0, ...CAST.splice(5, 1));
const EPISODES = 13;
const calls = ([name, , by]) => by ?? fromName(name);
/** Some of what happens in an episode, the long names in most of it (new-fixture.js `real`'s events: [episode, name, type]). */
function events() {
  const at = (n) => CAST.find((c) => calls(c) === n)[0];
  const out = [];
  for (let e = 1; e <= EPISODES; e++) {
    const inIt = (n) => CAST.findIndex((c) => calls(c) === n) + 1 >= e;
    const add = (n, type) => inIt(n) && out.push([e, at(n), type]);
    add(e % 2 ? "Johnny Bananas" : "Cara Maria", "individualImmunity");
    add(e % 2 ? "Cara Maria" : "Anna Leigh", "rewardWin");
    add(["CT", "Johnny Bananas", "Tori"][e % 3], "idolFound");
    add(["Anna Leigh", "Lete", "Cara Maria"][e % 3], "wentOnJourney");
    if (e === HIS) add("Johnny Bananas", "idolPlayed");
    // A reward won together: a plate each, side by side, in the reveal.
    if (e === 5) for (const n of ["Johnny Bananas", "Anna Leigh", "Tori"]) add(n, "rewardWin");
  }
  return out;
}
/** Who wrote down whom in an episode, as research answers it: most of them whoever went home, a few one of the long names, one of them Tori. */
function votes(n) {
  const inIt = CAST.slice(n - 1);
  const [out, ...rest] = inIt;
  const near = ["Johnny Bananas", n % 4 ? "Anna Leigh" : "Cara Maria", "Tori"].map((x) => rest.find((c) => calls(c) === x));
  const other = (n % 2 ? near[0] : near[1]) ?? near[1] ?? rest[0];
  const wrote = inIt.map((c, i) => [c, c === out ? other : c !== other && i % 4 === 1 ? other : i === 6 && n % 2 && near[2] && c !== near[2] ? near[2] : out]);
  return { castaways: wrote.map(([c, to]) => ({ name: c[0], votedFor: calls(to), votesReceived: wrote.filter(([, x]) => x === c).length, ...(c === out ? { leftTheGame: true, exitMethod: "Voted Out" } : {}) })) };
}
const season = (photos) => ({
  premiere: null, airTime: "20:00", airTz: "America/New_York", episodes: EPISODES, merge: 8, chat: [],
  tribes: TEAMS.map(([key, name, colour]) => ({ key, name, colour })),
  cast: CAST.map((c, i) => ({
    name: c[0], photo: photos[c[0]] ?? null, tribe: TEAMS[c[1]][0], goesBy: c[2] ?? null, place: CAST.length - i,
    out: Math.min(i + 1, EPISODES), method: i === CAST.length - 1 ? "Sole Survivor" : i >= CAST.length - 3 ? "Lost Final Tribal (Jury Vote)" : "Voted Out",
  })),
  events: events(),
  recaps: Array.from({ length: EPISODES }, (_, i) => ({ number: i + 1, title: `Night ${i + 1}`, headline: i < THROUGH ? `${calls(CAST[i])} is sent home` : null, summary: i < THROUGH ? `${CAST[i][0]} was voted out after a long night.` : null })),
});

// The pages the shots tool doesn't take, as someone at 390 opens them.
const settle = (p, ms = 1200) =>
  p
    .waitForLoadState("networkidle", { timeout: 5000 })
    .catch(() => {})
    .then(() => p.waitForFunction(() => ![...document.querySelectorAll(".animate-pulse, [aria-busy=true]")].some((e) => e.checkVisibility()), null, { timeout: 20000 }))
    .catch(() => {})
    .then(() => p.waitForTimeout(ms));
const show = (w) => `/show/${w.seasonId}`;
// Faces or Stats: the tab opens on the one used last.
const wall = async (p, w, go, view = "Faces") => {
  await go(`${show(w)}/cast`);
  await p.locator("[data-cast-view] button", { hasText: view }).first().click({ timeout: 15000 });
  await settle(p);
};
/** Someone as the season lists them, by what they go by. */
const full = (name) => CAST.find((c) => calls(c) === name)[0];
// Castaways' own pages (docs/PLAN-every-stat.md): a stat, a person, two of them, the table.
const under = (at) => async (p, w, go) => {
  await go(`${show(w)}/cast/${at}`);
  await p.locator("[data-every-stat]").first().waitFor({ timeout: 30000 });
  await settle(p);
};
const person = (name) => async (p, w, go) => {
  await go(`${show(w)}/cast?who=${encodeURIComponent(full(name))}`);
  await p.locator("[data-face-card]:visible").first().waitFor({ timeout: 30000 });
  await settle(p);
};
const stat = (key, by = "totals") => under(`stats/${encodeURIComponent(key)}?by=${by}`);
// One episode on the Episodes tab, and what a tap there opens (docs/PLAN-episodes-tab.md).
const episode = async (p, w, go, n, more = "") => {
  await go(`${show(w)}/episodes?page=ep${n}${more}`);
  await p.locator(`[data-record="${n}"]`).first().waitFor({ timeout: 30000 });
  await p.locator("[data-foot]").first().waitFor({ timeout: 30000 }).catch(() => {});
  await settle(p);
};
/** Its moment of this kind, opened. Ep 5's reward: he, Anna Leigh and Tori won it together. */
const moment = async (p, w, go, type = "rewardWin", n = 5) => {
  await episode(p, w, go, n);
  await p.locator(`[data-record] [data-moment="${n}:${type}"]`).first().click({ timeout: 15000 });
  await p.locator("[data-moment-sheet]").first().waitFor({ timeout: 15000 });
  await settle(p);
};
const typed = async (p, w, go, words, reads) => {
  await episode(p, w, go, 5, "&add=1");
  await p.locator("[data-add-box]").first().fill(words);
  await p.locator(`[data-read="${reads}"]`).first().waitFor({ timeout: 15000 });
  await settle(p);
};
const PAGES = {
  cast: (p, w, go) => wall(p, w, go),
  numbers: (p, w, go) => wall(p, w, go, "Stats"),
  person: person("Johnny Bananas"),
  "person-2": person("Cara Maria"),
  // Every part of their card open.
  story: async (p, w, go) => {
    await PAGES.person(p, w, go);
    for (const x of await p.locator("[data-face-card] [data-fold][aria-expanded=false]").all()) await x.click();
    await settle(p);
  },
  compare: async (p, w, go) => {
    await PAGES["person-2"](p, w, go);
    await p.locator("[data-compare]").first().click({ timeout: 15000 });
    await p.locator("[data-face-wall]:visible, [data-pick-person]:visible").first().waitFor({ timeout: 15000 });
    await settle(p);
  },
  two: under(`people/${encodeURIComponent(full("Johnny Bananas"))}/with/${encodeURIComponent(full("Cara Maria"))}`),
  stat: stat("votes:stayed"),
  "stat-wins": stat("individualImmunity"),
  "stat-episode": stat("votes:stayed", "episode"),
  "stat-night": async (p, w, go) => {
    await PAGES["stat-episode"](p, w, go);
    await p.locator(`[data-grid-row="${full("Johnny Bananas")}"]`).first().click({ timeout: 15000 });
    await p.locator("[data-face-card]:visible").first().waitFor({ timeout: 15000 });
    await settle(p);
  },
  "stat-votes": stat("votes:chart"),
  table: under("table"),
  "hub-numbers": (p, w, go) => go("/home?page=numbers"),
  // The Episodes tab: the last one they've seen, the one where a reward was won by three, one that hasn't aired.
  episodes: async (p, w, go) => {
    await go(`${show(w)}/episodes`);
    await p.locator("[data-record]").first().waitFor({ timeout: 30000 });
    await p.locator("[data-foot]").first().waitFor({ timeout: 30000 }).catch(() => {});
    await settle(p);
  },
  episode: (p, w, go) => episode(p, w, go, 5),
  "episode-next": async (p, w, go) => {
    await go(`${show(w)}/episodes?page=ep${w.through + 1}`);
    await p.locator("[data-not-seen]").first().waitFor({ timeout: 30000 });
    await settle(p);
  },
  // Someone's night, a moment's sheet, who else it was, what that would do, and Add as it's typed.
  night: async (p, w, go) => {
    await episode(p, w, go, 5);
    await p.locator(`[data-everyone] [data-person="${full("Johnny Bananas")}"]`).first().click({ timeout: 15000 });
    await p.locator("[data-face-card]").first().waitFor({ timeout: 15000 });
    await settle(p);
  },
  moment: (p, w, go) => moment(p, w, go),
  "moment-one": (p, w, go) => moment(p, w, go, "individualImmunity"),
  "moment-which": async (p, w, go) => {
    await moment(p, w, go);
    await p.locator('[data-fix="person"]').first().click({ timeout: 15000 });
    await p.locator("[data-pick-unit]").first().waitFor({ timeout: 15000 });
    await settle(p);
  },
  // (Ep 4's, which Cara Maria won: he's among the faces it could have been.)
  "moment-who": async (p, w, go) => {
    await moment(p, w, go, "individualImmunity", 4);
    await p.locator('[data-fix="person"]').first().click({ timeout: 15000 });
    await p.locator("[data-pick-who]").first().waitFor({ timeout: 15000 });
    await settle(p);
  },
  "moment-fix": async (p, w, go) => {
    await PAGES["moment-who"](p, w, go);
    await p.locator(`[data-pick-who] [data-who="${full("Johnny Bananas")}"]`).first().click({ timeout: 15000 });
    await p.locator("[data-outcome] [data-moves]").first().waitFor({ timeout: 30000 });
    await settle(p);
  },
  add: (p, w, go) => typed(p, w, go, "cara maria found an idol", "sure"),
  "add-who": async (p, w, go) => {
    await typed(p, w, go, "found an idol", "who");
    await p.locator("[data-choice]").first().click({ timeout: 15000 });
    await p.locator("[data-pick-who]").first().waitFor({ timeout: 15000 });
    await settle(p);
  },
  games: (p, w, go) => go(`${show(w)}/games`),
  chat: (p, w, go) => go(`${show(w)}/chat`),
  previously: (p, w, go) => go("/home?page=previously"),
  // An episode seen already, replayed: he wins immunity in it, and a reward with two more.
  "reveal-before": async (p, w, go, frame) => {
    await go(`${show(w)}/tonight?page=reveal&ep=5&watched=1`);
    await p.waitForFunction(() => /Skip/.test(document.body.innerText), null, { timeout: 40000 });
    for (let k = 1; k <= 5; k++) {
      await p.waitForTimeout(2600);
      await frame(`reveal-before-${k}`);
      await require("./browser").tapStage(p.locator('[aria-label="The reveal"] [data-stage]').first());
    }
  },
  // The desk's Cast page of the season, whoever's looking a site admin for the visit.
  "desk-cast": async (p, w, go, frame, pool, user) => {
    await pool.query(`UPDATE "user" SET role = 'admin' WHERE username = $1`, [user]);
    try {
      await go(`/desk/season/${w.seasonId}/cast`);
      await p.locator("[data-castaway]").first().waitFor({ timeout: 30000 });
      await settle(p);
      await frame("desk-cast", true);
      await p.screenshot({ path: path.join(OUT, "pages", "desk-cast-whole.png"), fullPage: true });
    } finally {
      await pool.query(`UPDATE "user" SET role = NULL WHERE username = $1`, [user]);
    }
  },
  // Your sheet in a lineup game, week by week: the latest week's starters as cards.
  "lineup-sheet": async (p, w, go) => {
    await go(`${show(w)}/game/${w.leagues.W1}`);
    await p.locator("[data-week-by-week]").first().click({ timeout: 15000 });
    await p.locator("[data-lineup-sheet]:visible").first().waitFor({ timeout: 15000 });
    await settle(p);
  },
  // The picker a question of a sheet opens.
  picker: async (p, w, go) => {
    await go(`${show(w)}/game/${w.leagues.W8}`);
    await p.locator("[data-sheet-row-open]").first().click({ timeout: 15000 });
    await p.locator("[data-answer-face], [data-ring]").first().waitFor({ timeout: 15000 });
    await settle(p);
  },
};

const NAMES = { short: [...new Set(CAST.map(calls))], full: CAST.map((c) => c[0]) };
let failed = 0;
const said = new Set();
function report(where, cuts, over = [], off = []) {
  const bad = cuts.filter((c) => NAMES.short.includes(c.name));
  if (!cuts.length && !over.length && !off.length) return console.log(`PASS  ${where}`);
  console.log(`${bad.length || over.length || off.length ? "FAIL" : "note"}  ${where}`);
  failed += bad.length || over.length || off.length ? 1 : 0;
  for (const [a, b] of over) console.log(`        "${a}" over "${b}"`);
  for (const [words, by] of off) console.log(`        the face over "${words}" is ${by} px off its row`);
  for (const c of cuts) {
    const line = `${c.name}: ${c.how}, ${Math.round(c.of * 100)}% drawn, in "${c.text}" at ${c.at}`;
    if (!said.has(line)) console.log(`        ${c.frame ? `${c.frame}: ` : ""}${line}`);
    said.add(line);
  }
}

/** `--draft`: draft-fixture's couch with six picks made, its cast given our names (its games' and the season's), and its rooms looked at. */
async function drafts(pool, photos) {
  const df = require("./draft-fixture");
  const { open, api, BASE } = require("./browser");
  const d = await df.up(pool, { live: 6 });
  try {
    // His first: the best still free or first taken is him, Cara Maria and Anna Leigh after.
    const ours = [...CAST].sort((a, b) => calls(b).length - calls(a).length);
    const to = new Map(d.cast.slice(0, ours.length).map((c, i) => [c.name, ours[i]]));
    for (const [from, c] of to) await pool.query("UPDATE season_cast SET name = $3, goes_by = $4, photo_url = COALESCE($5, photo_url) WHERE season_id = $1 AND name = $2", [d.seasonId, from, c[0], c[2] ?? null, photos[c[0]] ?? null]);
    for (const id of Object.values(d.leagues)) {
      const state = (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
      for (const x of state.castaways) {
        const c = to.get(x.name);
        if (c) Object.assign(x, { name: c[0], ...(c[2] ? { goesBy: c[2] } : {}), ...(photos[c[0]] ? { photoUrl: photos[c[0]] } : {}) });
      }
      await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [id, JSON.stringify(state)]);
    }
    const b = await open({ user: "zt_dr_alex", pass: df.PASSWORD, width: W, height: 844 });
    const dir = path.join(OUT, "draft");
    fs.mkdirSync(dir, { recursive: true });
    const names = [...NAMES.short, ...NAMES.full];
    const at = (page, game) => `/show/${d.seasonId}/${page}${game ? `?game=${d.leagues[game]}` : ""}`;
    for (const [name, url, tap] of [
      ["room", at("draft", "outlast")],
      ["room-picked", at("draft", "outlast"), "[data-tile] button:not([disabled]), button[data-tile]:not([disabled])"],
      ["blind", at("blind", "lineup")],
      ["page-outlast", `/show/${d.seasonId}/game/${d.leagues.outlast}`],
      ["page-lineup", `/show/${d.seasonId}/game/${d.leagues.lineup}`],
    ]) {
      await b.page.goto(BASE + url, { waitUntil: "load" });
      await settle(b.page, 2500);
      if (tap) await b.page.locator(tap).first().click({ timeout: 5000 }).catch(() => {});
      if (tap) await b.page.waitForTimeout(900);
      const over = [...(await overlapsIn(b.page, 844)), ...(await overlapsDown(b.page, 844))].filter((o) => o.some((t) => names.some((n) => t.includes(n))));
      report(`draft ${name}`, await cutIn(b.page, names), over);
      await b.page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
    }
    // The blind draft: started, the other three locked in (him on every team), then alex's own, and the teams turn over.
    await b.page.goto(BASE + at("blind", "lineup"), { waitUntil: "load" });
    await settle(b.page, 2000);
    await b.page.locator("[data-draft-start]").first().click({ timeout: 15000 });
    await b.page.locator("[data-my-team]").first().waitFor({ timeout: 15000 });
    const st = (await pool.query("SELECT state FROM leagues WHERE id = $1", [d.leagues.lineup])).rows[0].state;
    const id = (n) => st.castaways.find((c) => (c.goesBy ?? fromName(c.name)) === n).id;
    const teams = { riley: ["Johnny Bananas", "Cara Maria", "CT", "Tori"], jordan: ["Johnny Bananas", "Anna Leigh", "Lete", "Leo"], sam: ["Anna Leigh", "Cara Maria", "Johnny Bananas", "Michele"] };
    for (const [who, team] of Object.entries(teams)) {
      const one = await api({ user: `zt_dr_${who}`, pass: df.PASSWORD });
      const r = await one.call("POST", `/api/seasons/${d.seasonId}/draft`, { leagueId: d.leagues.lineup, action: "lock", playerId: st.players.find((p) => p.name === who).id, castawayIds: team.map(id) });
      if (r.status !== 200) throw new Error(`${who} couldn't lock in: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
    }
    await b.page.reload({ waitUntil: "load" });
    await settle(b.page, 2000);
    // A tap opens their sheet; its button picks them.
    for (const n of ["Johnny Bananas", "Cara Maria", "Anna Leigh", "CT"]) {
      await b.page.locator(`[data-tile="${id(n)}"]`).first().click({ timeout: 8000 });
      await b.page.locator("[data-sheet-pick]:visible").first().click({ timeout: 15000 });
      await b.page.waitForTimeout(900);
    }
    const rooms = async (name) => {
      const over = [...(await overlapsIn(b.page, 844)), ...(await overlapsDown(b.page, 844))].filter((o) => o.some((t) => names.some((n) => t.includes(n))));
      report(`draft ${name}`, await cutIn(b.page, names), over);
      await b.page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
    };
    await b.page.waitForTimeout(800);
    await rooms("blind-picking");
    await b.page.locator("[data-lock]").first().click({ timeout: 8000 });
    await b.page.locator("[data-blind-reveal]").first().waitFor({ timeout: 20000 });
    await b.page.waitForTimeout(6500);
    await rooms("blind-reveal");
    await b.close();
  } finally {
    await df.down(pool);
    console.log("[check-names-fit] draft couch down");
  }
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  try {
    if (has("draft")) {
      fs.mkdirSync(OUT, { recursive: true });
      await drafts(pool, arg("photos", null) ? JSON.parse(fs.readFileSync(arg("photos"), "utf8")) : {});
      console.log(failed ? `\n${failed} views with a name cut short` : "\nevery name whole");
      if (failed) process.exitCode = 1;
      return;
    }
    if (has("down")) {
      await world.down(pool);
      return console.log("[check-names-fit] down");
    }
    fs.mkdirSync(OUT, { recursive: true });
    const file = path.join(OUT, "world.json");
    if (!has("walk-only")) {
      const photos = arg("photos", null) ? JSON.parse(fs.readFileSync(arg("photos"), "utf8")) : {};
      const w = await world.up(pool, { state: "mid", through: THROUGH, held: THROUGH >= HIS, pairwise: true, pools: true, predict: true, goals: true, real: season(photos) });
      for (const n of w.notes ?? []) console.log(`[check-names-fit] ${n}`);
      const { rows: at } = await pool.query("SELECT show_id, season_number FROM show_seasons WHERE id = $1", [w.seasonId]);
      for (let n = 1; n <= THROUGH; n++)
        await pool.query("INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source) VALUES ($1, $2, $3, $4::jsonb, '{}'::jsonb, 'combined')", [at[0].show_id, at[0].season_number, n, JSON.stringify(votes(n))]);
      fs.writeFileSync(file, JSON.stringify({ ...w, login: undefined, names: [...NAMES.short, ...NAMES.full] }, null, 2));
      console.log(`[check-names-fit] up: ${Object.keys(w.leagues).length} games, results through Ep ${THROUGH}; sign in as zt_nd_alex, _riley, _sam, _casey`);
    }
    if (has("up-only")) return;
    const w = JSON.parse(fs.readFileSync(file, "utf8"));
    const who = arg("who", "alex,riley,casey").split(",");

    const pages = arg("pages", Object.keys(PAGES).join(",")).split(",").filter((k) => PAGES[k]);
    const { open, BASE } = require("./browser");
    for (const one of pages.length ? who : []) {
      const b = await open({ user: `zt_nd_${one}`, pass: "zt-pass-12345", width: W, height: 844, patient: true });
      const dir = path.join(OUT, "pages", one);
      fs.mkdirSync(dir, { recursive: true });
      const go = async (url) => {
        await b.page.goto(BASE + url, { waitUntil: "load" });
        await settle(b.page, 1800);
      };
      const frame = async (name, whole = false) => {
        const cuts = await cutIn(b.page, w.names);
        const over = [...(await overlapsIn(b.page, 844)), ...(whole ? await overlapsDown(b.page, 844) : [])].filter((o) => o.some((t) => w.names.some((n) => t.includes(n))));
        await b.page.screenshot({ path: path.join(dir, `${name}.png`) });
        report(`${one} ${name}`, cuts, over, await offLine(b.page));
      };
      for (const k of pages) {
        try {
          await PAGES[k](b.page, w, go, frame, pool, `zt_nd_${one}`);
        } catch (e) {
          console.log(`none  ${one} ${k}: ${String(e.message || e).split("\n")[0]}`);
          continue;
        }
        if (/^(reveal|desk)/.test(k)) continue;
        await frame(k, true);
        await b.page.screenshot({ path: path.join(dir, `${k}-whole.png`), fullPage: true });
      }
      await b.close();
    }

    const views = arg("views", ["home", "games", "bell", "tonight", "board", "open-W1", ...Object.keys(w.leagues).map((x) => `page-${x}`), ...["W1", "W2", "W3", "W4", "W6", "W7", "W8", "W13"].map((x) => `tabs-${x}`), "cast-W1", "wa", "score", "each", "waivers-W3", "claim-W3", "waivers-W5", "claim-W5", "beats"].join(","));
    if (views !== "none") {
      // One person at a time: a run stopped halfway keeps what it saw.
      for (const one of who) {
        const r = spawnSync(process.execPath, [path.join(__dirname, "game-types-shots.js"), `--world=${file}`, `--out=${OUT}`, "--label=views", `--who=${one}`, `--views=${views}`, `--width=${W}`, "--beats=30", "--motion=reduce"], { stdio: ["ignore", "inherit", "inherit"], env: process.env });
        if (r.status) throw new Error(`game-types-shots.js stopped (${r.status})`);
        const shots = JSON.parse(fs.readFileSync(path.join(OUT, "views", `mid${w.held ? "-held" : ""}-shots.json`), "utf8"));
        for (const v of views.split(",")) {
          const s = shots[`${one}/${v}`];
          if (!s || s.none) continue;
          if (s.error) console.log(`none  ${one} ${v}: ${s.error}`);
          else report(`${one} ${v}`, s.cut ?? [], (s.over ?? []).filter((o) => o.some((t) => w.names.some((n) => t.includes(n)))), s.off ?? []);
        }
      }
    }
    console.log(failed ? `\n${failed} views with a name cut short` : "\nevery name whole");
    if (failed) process.exitCode = 1;
  } finally {
    if (!has("keep") && !has("down") && !has("up-only") && !has("walk-only") && !has("draft")) await world.down(pool).then(() => console.log("[check-names-fit] world down"));
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
