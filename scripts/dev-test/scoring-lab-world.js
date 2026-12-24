// Dev-only: the Scoring round's worlds (docs/design-round/scoring-spec.md; src/new/dev/scoring-lab/), as one file the lab page reads.
// Real shows, their own points and what really happened, and a made-up couch (You, Maya, Dev, Riley):
//   survivor    Survivor 51 through Episode 7, a fantasy league: five each, three start       challenge  The Challenge 42 through Episode 7, the same
//   dragrace    RuPaul's Drag Race 19 before it starts: its points, nobody's scored           nfl        Bills at Patriots, a recorded 2026 box score
//   pool        Survivor 51 again, a survival pool: one person an episode                                (tests/fixtures/espn), three players each
//
//   node scripts/dev-test/scoring-lab-world.js [--source=restore_joined] [--through=7]     writes .ui-atlas/scoring/world.json
//
// Reads only a season's own tables (rulebooks, season_cast's names, season_decisions accepted) from a local copy, never a league or a
// person; writes nothing to any database. The file is ignored (real show data is never committed). Faces are the repo's own pictures.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { pointGroups } = jiti("../../src/lib/game/formats/rulebook-describe.js");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const THROUGH = Number(arg("through", "7"));
const PEOPLE = [
  { key: "you", name: "You", face: "fox" },
  { key: "maya", name: "Maya", face: "cat" },
  { key: "dev", name: "Dev", face: "bear" },
  { key: "riley", name: "Riley", face: "chick" },
];
// The event a moment is recorded under, where it isn't the moment's own name.
const EVENT = {
  rewardChallengeWon: "rewardWin", immunityChallengeWon: "individualImmunity", immunityChallengeSecond: "challengeRunnerUp", immunityChallengeThird: "challengeThird", immunityChallengeGroupWon: "tribeImmunity",
  tribalCouncilZeroVotes: "zeroVotesSafe", tribalCouncilSurvivedVotes: "survivedVotes", tribalCouncilVotedWithMajority: "votedWithMajority", tribalCouncilVotedAgainstMajority: "votedAgainstMajority",
  advantagesGot: "idolFound", advantagesPlayed: "idolPlayed", advantagesCancelledVotes: "votesNegated", advantagesUsedAgainst: "advantageTargeted", journeysWent: "wentOnJourney", exileWent: "wentToExile", fireMakingWon: "wonFireMaking",
};
const EXIT = { "Voted Out": "votedOut", Quit: "quit", "Lost The Gulag": "gulagEliminated", Disqualified: "disqualified", "Medically Removed": "medicallyRemoved" };
/** What only the last episode has. */
const END = new Set(["finalist", "runnerUp", "soleSurvivor", "winner", "finaleJuryVote", "finaleNoJuryVotes", "lostFireMaking", "fireMakingWon", "missCongeniality", "lipSyncSmackdownWon", "lipSyncSmackdownLost", "lipSyncSmackdownSharedReward"]);
const slug = (n) => n.toLowerCase().normalize("NFD").replace(/[^a-z\s-]+/g, "").trim().replace(/[\s-]+/g, "-");
const NICK = /[“"](.+?)[”"]/;
const bareName = (n) => n.replace(/\s*[“"].+?[”"]\s*/g, " ").trim();
const callName = (n) => (NICK.test(n) ? NICK.exec(n)[1].split(" ").pop() : n.split(" ")[0]);
const photo = (dir, n) => {
  const nick = NICK.exec(n);
  const tries = [slug(bareName(n)), nick && slug(`${nick[1]} ${bareName(n).split(" ").pop()}`)].filter(Boolean);
  const hit = tries.find((s) => fs.existsSync(path.join("public", "mock", "showcase", "img", dir, `${s}.jpg`)));
  return hit ? `/mock/showcase/img/${dir}/${hit}.jpg` : null;
};

async function show(pool, { slug: s, n, dir, through }) {
  const season = (await pool.query("SELECT ss.id, sh.name FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = $1 AND ss.season_number = $2", [s, n])).rows[0];
  if (!season) throw new Error(`${s} ${n} isn't in this copy`);
  const book = (await pool.query("SELECT blocks FROM rulebooks WHERE season_id = $1 AND status = 'in_force' LIMIT 1", [season.id])).rows[0].blocks;
  const cast = (await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name", [season.id])).rows.map((r) => ({ id: slug(r.name), name: bareName(r.name), call: callName(r.name), photo: photo(dir, r.name) }));
  const rows = through
    ? (await pool.query("SELECT kind, episode_number e, castaway_name who, event_type t, method, units FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event', 'elimination') AND episode_number <= $2 ORDER BY episode_number, castaway_name", [season.id, through])).rows
    : [];
  const out = {};
  for (const r of rows) if (r.kind === "elimination") out[slug(r.who)] = r.e;
  const moments = pointGroups(book).flatMap((g) =>
    g.items.map((i) => {
      const type = EVENT[i.id] ?? i.id;
      const did = rows.filter((r) => (r.kind === "event" ? r.t === type || r.t === i.id : EXIT[r.method] === i.id)).map((r) => ({ ep: r.e, who: slug(r.who), n: Number(r.units ?? 1) || 1 }));
      return { id: i.id, label: i.label, group: g.label, points: i.points, end: END.has(i.id), did };
    })
  );
  const known = new Set(moments.flatMap((m) => [m.id, EVENT[m.id]]));
  const missed = [...new Set(rows.filter((r) => r.kind === "event" && !known.has(r.t)).map((r) => r.t))];
  if (missed.length) console.log(`${s}: no moment for ${missed.join(", ")}`);
  return { name: season.name, cast, moments, out };
}

/** Five each in a snake, best first; three start each episode: the first three of theirs still in. */
function fantasy(w, through, first = 0) {
  const total = (id) => w.moments.reduce((t, m) => t + (m.end ? 0 : m.did.filter((d) => d.who === id).reduce((x, d) => x + d.n * m.points, 0)), 0);
  const best = [...w.cast].sort((a, b) => total(b.id) - total(a.id) || a.id.localeCompare(b.id));
  const teams = PEOPLE.map(() => []);
  for (let i = 0; i < 20 && i < best.length; i++) {
    const seat = Math.floor(i / 4) % 2 ? 3 - (i % 4) : i % 4;
    teams[(seat + first) % 4].push(best[i].id);
  }
  // Nobody's best three are always their starters: every other team's order is turned by one, as a real league's guesses are.
  const lineups = {};
  PEOPLE.forEach((p, k) => {
    const t = teams[k].slice(k % 2).concat(teams[k].slice(0, k % 2));
    lineups[p.key] = {};
    for (let e = 1; e <= through; e++) lineups[p.key][e] = t.filter((id) => !w.out[id] || w.out[id] >= e).slice(0, 3);
  });
  return lineups;
}

function nfl(file) {
  const g = require(path.join("..", "..", "tests", "fixtures", "espn", file));
  const D = require("../../src/lib/sports/defaults/football.json").scoring.points;
  const cast = new Map();
  const n = {};
  const add = (a, team, key, v) => {
    const id = String(a.id);
    if (!cast.has(id)) cast.set(id, { id, name: a.displayName, call: a.displayName.split(" ").slice(1).join(" ").replace(/ (Jr\.|Sr\.|III|II)$/, ""), photo: `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=160&h=116`, team });
    if (v) (n[key] ??= []).push({ ep: 1, who: id, n: v });
  };
  for (const t of g.boxscore.players)
    for (const s of t.statistics)
      for (const x of s.athletes) {
        const v = (l) => {
          const k = s.labels.indexOf(l);
          return k < 0 ? 0 : Number(String(x.stats[k]).split("/")[0]) || 0;
        };
        const put = (...pairs) => pairs.forEach(([key, l]) => add(x.athlete, t.team.abbreviation, key, v(l)));
        if (s.name === "passing") put(["PYDS", "YDS"], ["PTD", "TD"], ["INT", "INT"]);
        if (s.name === "rushing") put(["RYDS", "YDS"], ["RTD", "TD"]);
        if (s.name === "receiving") put(["REC", "REC"], ["RECYDS", "YDS"], ["RECTD", "TD"]);
        if (s.name === "fumbles") put(["FUML", "LOST"]);
        if (s.name === "kicking") put(["FGM", "FG"], ["XPM", "XP"]);
      }
  // [key, in words, group, how many of it the plain line counts, one of them]
  const S = [
    ["RTD", "A rushing touchdown", "Running", 1, "a rushing touchdown"],
    ["RECTD", "A receiving touchdown", "Catching", 1, "a receiving touchdown"],
    ["PTD", "A touchdown pass", "Throwing", 1, "a touchdown pass"],
    ["FGM", "A field goal", "Kicking", 1, "a field goal"],
    ["2PT", "A two point conversion", "Running", 1, "a two point conversion"],
    ["RYDS", "Every 10 rushing yards", "Running", 10, "a rushing yard"],
    ["RECYDS", "Every 10 receiving yards", "Catching", 10, "a receiving yard"],
    ["PYDS", "Every 25 passing yards", "Throwing", 25, "a passing yard"],
    ["XPM", "An extra point", "Kicking", 1, "an extra point"],
    ["REC", "A catch", "Catching", 1, "a catch"],
    ["INT", "Throws an interception", "Throwing", 1, "an interception"],
    ["FUML", "Loses a fumble", "Running", 1, "a lost fumble"],
  ];
  const each = (k) => (k === "FGM" ? 3 : D[k]);
  const moments = S.map(([id, label, group, per, one]) => ({ id, label, group, points: Math.round(each(id) * per * 100) / 100, per, one, end: false, did: n[id] ?? [] }));
  const by = (name) => [...cast.values()].find((c) => c.name.startsWith(name)).id;
  const pick = { you: ["Josh Allen", "Rhamondre Stevenson", "Dalton Kincaid"], maya: ["Tommy DeVito", "Khalil Shakir", "Mack Hollins"], dev: ["James Cook", "DeMario Douglas", "Andy Borregales"], riley: ["DJ Moore", "Eli Raridon", "Tyler Bass"] };
  const mine = new Set(Object.values(pick).flat().map(by));
  return { cast: [...cast.values()], moments, out: {}, lineups: Object.fromEntries(Object.entries(pick).map(([k, l]) => [k, { 1: l.map(by) }])), drafted: [...mine] };
}

(async () => {
  const base = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(base)) throw new Error("a local database only");
  const u = new URL(base);
  u.pathname = `/${arg("source", "restore_joined")}`;
  const pool = new Pool({ connectionString: u.toString() });
  const art = (f) => `/mock/showcase/art/${f}.jpg`;
  const words = { unit: "Episode", units: "episodes" };
  const s51 = await show(pool, { slug: "survivor", n: 51, dir: "survivor-51", through: THROUGH });
  const ch = await show(pool, { slug: "the-challenge", n: 42, dir: "the-challenge-37", through: THROUGH });
  const dr = await show(pool, { slug: "rupaul-s-drag-race", n: 19, dir: "none", through: 0 });
  await pool.end();
  const out = {
    survivor: { ...s51, ...words, kind: "moments", season: 51, short: "Survivor", game: "Fantasy league", art: art("survivor"), through: THROUGH, people: PEOPLE, lineups: fantasy(s51, THROUGH, 1), runner: "Alex" },
    challenge: { ...ch, ...words, kind: "moments", season: 42, short: "The Challenge", game: "Fantasy league", art: art("challenge"), through: THROUGH, people: PEOPLE, lineups: fantasy(ch, THROUGH, 2), runner: "Alex" },
    dragrace: { ...dr, ...words, kind: "moments", season: 19, short: "RuPaul's Drag Race", game: "Fantasy league", art: art("drag-race"), through: 0, starts: "Friday, January 8", people: PEOPLE, lineups: {}, runner: "Alex" },
    nfl: { ...nfl("nfl-401873105.json"), kind: "stats", unit: "Game", units: "games", name: "NFL", season: null, short: "Bills at Patriots", game: "Game-night draft", art: null, sides: [{ k: "BUF", c: "#00338d" }, { k: "NE", c: "#c60c30" }], through: 1, people: PEOPLE, runner: "Alex" },
    pool: { ...s51, ...words, kind: "pool", season: 51, short: "Survivor", game: "Survival pool", art: art("survivor"), through: THROUGH, people: PEOPLE, lineups: {}, runner: "Alex", moments: [] },
  };
  // The pool's picks: somebody new each episode who stayed, but Riley's went home in Episode 6.
  out.pool.picks = {};
  PEOPLE.forEach((p, k) => {
    const used = [];
    out.pool.picks[p.key] = [];
    for (let e = 1; e <= THROUGH; e++) {
      const gone = p.key === "riley" && e === 6 ? s51.cast.find((c) => s51.out[c.id] === 6)?.id : null;
      const open = s51.cast.filter((c) => (!s51.out[c.id] || s51.out[c.id] > e) && !used.includes(c.id));
      const id = gone ?? open[(e * 3 + k * 5) % open.length].id;
      used.push(id);
      out.pool.picks[p.key].push({ ep: e, who: id, stayed: !gone });
      if (gone) break;
    }
  });
  fs.mkdirSync(path.join(".ui-atlas", "scoring"), { recursive: true });
  fs.writeFileSync(path.join(".ui-atlas", "scoring", "world.json"), JSON.stringify(out));
  // A check, by eye: each person's episodes, added up from the same rows the page draws.
  for (const k of ["survivor", "challenge", "nfl"]) {
    const w = out[k];
    console.log(k, w.moments.length, "moments,", w.moments.filter((m) => m.did.length).length, "have happened");
    for (const p of PEOPLE) {
      const eps = [];
      for (let e = 1; e <= w.through; e++) eps.push(w.moments.reduce((t, m) => t + m.did.filter((d) => d.ep === e && w.lineups[p.key][e]?.includes(d.who)).reduce((x, d) => x + (d.n * m.points) / (m.per ?? 1), 0), 0));
      console.log("  ", p.name.padEnd(6), eps.map((x) => x.toFixed(1)).join("  "), " =", eps.reduce((a, b) => a + b, 0).toFixed(1), " ", (w.lineups[p.key][w.through] ?? []).join(", "));
    }
  }
})();
