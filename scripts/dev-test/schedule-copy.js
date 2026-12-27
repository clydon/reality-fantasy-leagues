// Dev-only: a league's Schedule in pictures, on a local copy of production, as somebody on its biggest couch sees it: the real teams, logos, faces and picks,
// at an hour and in a state this script sets (the page's reads are changed on their way in; the copy isn't). Every score of a game that's on or over is made
// up. The one thing changed there is whose teams you follow, put back after. For holding a new page beside the old one, run it once on each build.
//
//   node scripts/dev-test/schedule-copy.js --db=<local copy> --out=<dir> [--who=1] [--only=before,during] [--width=412] [--height=760]
//        [--tap='[data-lobby-row]']      a third picture: what a tap on the first of these opens (here, who to watch along with)
//        [--away]                        each once more, back after two minutes in another app (BACKLOG 1104): <name>-back as the phone's line is still coming up, and
//                                        <name>-now once it's answered. The old clock is never on the page in between, nothing moves, and a held score never shows
//
// The situations are SITUATIONS below: the league, the hour it is on the phone, the teams followed, scores held or not, and what else is on the page (a lobby,
// somebody watching, talk, a game to join). Two pictures each, the first view and the whole page; a line each says how tall the page and its games are, and
// what a machine can see is wrong: words cut short, words over words, wider than the phone, a small target. Needs the server at BASE on that copy. The pictures
// have real people's faces in them: they stay on this machine. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^\w+$/.test(arg("db", ""))) throw new Error("--db=<a copy on this machine>");
url.pathname = `/${arg("db", "")}`;
const OUT = path.resolve(arg("out", ".ui-atlas/schedule-copy"));
const only = arg("only", "").split(",").filter(Boolean);
const W0 = Number(arg("width", "412"));
const H = Number(arg("height", "760"));

const NFL = "football/nfl";
const NBA = "basketball/nba";
const NHL = "hockey/nhl";
const EPL = "soccer/eng.1";
const PATS = { league: NFL, id: "17", name: "New England Patriots", short: "Patriots", abbreviation: "NE", color: "002a5c" };
const WAS = { league: NFL, id: "28", name: "Washington Commanders", short: "Commanders", abbreviation: "WSH", color: "5a1414" };
const POR = { league: NBA, id: "22", name: "Portland Trail Blazers", short: "Trail Blazers", abbreviation: "POR", color: "e03a3e" };
const VGK = { league: NHL, id: "37", name: "Vegas Golden Knights", short: "Golden Knights", abbreviation: "VGK", color: "344043" };
const WED = "2026-12-23T12:00:00-05:00";
const SAT = "2026-12-26T14:00:00-05:00";
const EARLY = "2026-12-27T14:40:00-05:00";
const LATE = "2026-12-27T16:50:00-05:00";
/** Each: `at`, the phone's hour. `follow`: your teams (absent: as the copy has them). `held`: scores hidden. `busy`: a lobby, somebody watching, talk. */
const SITUATIONS = {
  before: { league: NFL, at: WED },
  today: { league: NFL, at: SAT },
  during: { league: NFL, at: EARLY },
  after: { league: NFL, at: LATE },
  "held-before": { league: NFL, at: WED, held: true },
  held: { league: NFL, at: EARLY, held: true },
  two: { league: NFL, at: WED, follow: [PATS, WAS] },
  none: { league: NFL, at: WED, follow: [] },
  busy: { league: NFL, at: EARLY, busy: true },
  nba: { league: NBA, at: "2026-12-26T19:20:00-05:00", follow: [] },
  "nba-team": { league: NBA, at: "2026-12-26T12:00:00-05:00", follow: [POR] },
  "nba-on": { league: NBA, at: "2026-12-26T14:20:00-05:00", follow: [POR] },
  nhl: { league: NHL, at: "2026-12-26T17:00:00-05:00", follow: [VGK] },
  soccer: { league: EPL, at: "2026-12-26T11:20:00-05:00", follow: [] },
  "before-360": { league: NFL, at: WED, width: 360 },
  // (Not a Schedule: the same games where they stand on Home, on the channel of a team that's playing, and on the league's own page with the couch watching.)
  home: { league: NFL, at: EARLY, page: "/home", follow: "on" },
  "home-held": { league: NFL, at: EARLY, page: "/home", follow: "on", held: true },
  us: { league: NFL, at: EARLY, page: "/league/football/nfl/games", busy: true },
  "during-360": { league: NFL, at: EARLY, width: 360 },
  "nba-360": { league: NBA, at: "2026-12-26T19:20:00-05:00", follow: [POR], width: 360 },
  "nhl-360": { league: NHL, at: "2026-12-26T17:00:00-05:00", follow: [VGK], width: 360 },
  "before-320": { league: NFL, at: WED, width: 320 },
  "during-320": { league: NFL, at: EARLY, width: 320 },
  "held-320": { league: NFL, at: EARLY, held: true, width: 320 },
};

// ---------- a game as it would be at that hour, its score made up ----------

const LENGTH = { football: 190, basketball: 140, hockey: 155, soccer: 112, baseball: 175 };
/** The same made-up numbers for a game every time. */
const roll = (id, n, k) => parseInt(crypto.createHash("md5").update(`${id}|${k}`).digest("hex").slice(0, 6), 16) % n;
function played(g, now) {
  const sport = g.league.split("/")[0];
  const min = g.at ? (now - Date.parse(g.at)) / 60_000 : -1;
  const parts = sport === "hockey" ? 3 : sport === "soccer" ? 2 : 4;
  const by = (k) => Array.from({ length: parts }, (_, i) => (sport === "football" ? [0, 0, 3, 7, 7, 10][roll(g.id, 6, k + i)] : sport === "basketball" ? 22 + roll(g.id, 14, k + i) : roll(g.id, 3, k + i)));
  // A record with this game taken back out of it, where the real one's been played.
  const before = (s, i) => {
    const m = /^(\d+)-(\d+)(.*)$/.exec(s.record ?? "");
    if (!m || !(g.state === "post" || g.final) || !g.sides.some((x) => x.winner)) return s.record;
    return g.sides[i].winner ? `${m[1] - 1}-${m[2]}${m[3]}` : sport === "soccer" ? s.record : `${m[1]}-${m[2] - 1}${m[3]}`;
  };
  const sides = g.sides.map((s, i) => ({ ...s, record: before(s, i), score: null, winner: null, by: undefined }));
  if (min < 0) return { ...g, sides, state: "pre", final: false, clock: null };
  const full = [by("a"), by("h")];
  const over = min >= LENGTH[sport] + (roll(g.id, 40, "long") - 20);
  const share = Math.min(0.97, Math.max(0.03, min / LENGTH[sport]));
  const at = Math.min(parts - 1, Math.floor(share * parts));
  const lines = over ? full : full.map((l) => l.slice(0, at + 1));
  const total = lines.map((l) => l.reduce((a, b) => a + b, 0));
  // (Nobody ties, but in soccer.)
  if (over && total[0] === total[1] && sport !== "soccer") {
    const n = sport === "football" ? 3 : 1;
    total[1] += n;
    lines[1][parts - 1] += n;
  }
  const long = sport === "football" ? 15 : sport === "basketball" ? 12 : sport === "hockey" ? 20 : 45;
  const left = Math.max(0.2, long * (1 - (share * parts - at)));
  const display = sport === "soccer" ? `${Math.round(share * 90)}'` : `${Math.floor(left)}:${String(Math.floor((left % 1) * 60)).padStart(2, "0")}`;
  const nth = ["1st", "2nd", "3rd", "4th"][at];
  return {
    ...g,
    line: null,
    state: over ? "post" : "in",
    final: over,
    sides: sides.map((s, i) => ({ ...s, score: String(total[i]), by: lines[i], winner: over ? total[i] > total[1 - i] : null })),
    clock: over ? null : { period: at + 1, display, detail: sport === "soccer" ? display : `${display} - ${nth}`, half: false, ended: at },
  };
}
/** A football game's own page read, at that hour. */
function matchupOf(game, g) {
  if (g.state === "pre") return game;
  const [a, h] = g.sides;
  const row = (key, label, group, shown, value, lower = false) => ({ key, label, group, shown, value, lower });
  const k = g.final ? 1 : 0.62;
  const yards = [300 + roll(g.id, 120, "ya"), 280 + roll(g.id, 120, "yh")].map((y) => Math.round(y * k));
  const football = g.league === NFL;
  const who = (l, i) => (l ? { ...l, stat: `${Math.round(yards[i] * 0.66)} yds`, line: `${Math.round(26 * k)}/${Math.round(38 * k)} · ${1 + roll(g.id, 2, "td" + i)} TD`, value: 1 } : null);
  return {
    ...game,
    state: g.state,
    detail: g.final ? "Final" : g.clock.detail,
    sides: game.sides.map((s, i) => ({ ...s, score: Number([a, h][i].score), winner: [a, h][i].winner, lines: [a, h][i].by })),
    stats: football
      ? [
          row("totalYards", "Total yards", "lead", yards.map(String), yards),
          row("turnovers", "Turnovers", "lead", [String(roll(g.id, 2, "ta")), String(1 + roll(g.id, 2, "th"))], [roll(g.id, 2, "ta"), 1 + roll(g.id, 2, "th")], true),
          row("firstDowns", "First downs", "offense", yards.map((y) => String(Math.round(y / 16))), yards),
        ]
      : [],
    leaders: football && game.leaders?.length ? game.leaders.map((r) => ({ ...r, sides: r.sides.map(who) })) : [],
    leadersOf: football ? "game" : null,
    live: g.final ? null : { play: null, down: football ? "2nd & 7" : null, ball: football ? a.id : null },
  };
}

// ---------- the reads, changed on their way in ----------

function changes(sit, me, others) {
  let now = Date.parse(sit.at);
  // (Home's first games come with its own read, so its week's known before the page asks.)
  const games = new Map((sit.week ?? []).map((g) => [g.id, played(g, now)]));
  const one = (at, body) => {
    if (at.startsWith("/api/sports/week") && !body.days) {
      const known = [...games.values()].filter((g) => new URL(at, BASE).searchParams.get("events")?.split(",").includes(g.id));
      return { ...body, games: known.map((g) => ({ ...body.games.find((x) => x.id === g.id), id: g.id, state: g.state, final: g.final, called: null, line: null, clock: g.clock, sides: g.sides })) };
    }
    if (at.startsWith("/api/sports/week")) return { ...body, days: body.days.map((d) => ({ ...d, games: d.games.map((g) => (games.set(g.id, played(g, now)), games.get(g.id))) })) };
    if (at.startsWith("/api/me/profile")) return sit.held === undefined ? { ...body, hideSportsScores: false, ownScores: undefined } : { ...body, hideSportsScores: sit.held, ownScores: undefined };
    if (at.startsWith("/api/sports/held")) return { ...body, shown: [] };
    // (How a pick came out is the real game's.)
    if (at.startsWith("/api/sports/results")) return { ...body, results: [] };
    if (at.startsWith("/api/sports/places")) return { places: [] };
    if (at.startsWith("/api/sports/now")) {
      const g = games.get(new URL(at, BASE).searchParams.get("event"));
      // (Asked before the week was in: no answer yet, never the real game's.)
      if (!g || g.state === "pre") return null;
      return { status: g.state, final: g.final, period: null, detail: null, half: false, ...g.clock, clock: g.clock?.display ?? null, scores: Object.fromEntries(g.sides.map((s) => [s.id, Number(s.score)])), possession: null, down: null, asOf: new Date(now).toISOString() };
    }
    if (at.startsWith("/api/sports/matchup/game")) {
      const g = games.get(new URL(at, BASE).searchParams.get("event"));
      return g && body.game ? { ...body, game: matchupOf(body.game, g) } : null;
    }
    if (sit.busy) {
      const on = [...games.values()].filter((g) => g.state === "in");
      const [o1, o2] = others;
      if (at.startsWith("/api/sports/lobbies")) return { open: true, games: on.slice(0, 6).map((g, i) => ({ league: g.league, event: g.id, here: [118, 9, null, 41, null, 3][i], href: "#" })) };
      // A game on one of them to join, made of one the couch has.
      if (/^\/api\/couches\/[^/]+\/games(\?|$)/.test(at) && on.length > 3) {
        const own = { ended: false, played: false, you: null, picked: null, ask: null, mode: "open", seasonId: body.games.find((x) => x.event)?.seasonId ?? null, players: 2, runners: [o1.name], faces: [o1, o2].map((x) => ({ userId: x.id, name: x.name })) };
        return { ...body, games: [...body.games, { ...body.games[0], ...own, leagueId: "zt-join", name: "Squares", gameName: "Squares", on: null, event: on[3].id, kickoff: new Date(now + 3_600_000).toISOString() }] };
      }
      if (at.startsWith("/api/sports/watching")) return { ...body, watching: on.slice(0, 2).flatMap((g, i) => (i ? [{ userId: o1.id, name: o1.name, game: g.id, league: g.league }] : [{ userId: o2.id, name: o2.name, game: g.id, league: g.league }])) };
      if (at.startsWith("/api/sports/league/chat/counts")) return { counts: Object.fromEntries([...games.values()].filter((_, i) => i % 5 === 0).map((g, i) => [g.id, i + 1])) };
    }
    return body;
  };
  const all = (at, body) => (at.startsWith("/api/screen") ? { ...body, parts: body.parts.map(([p, s, b]) => [p, s, s === 200 ? one(p, b) : b]) } : one(at, body));
  /** Two minutes on, and every game with it. */
  all.later = (ms) => {
    now += ms;
    for (const [id, g] of games) games.set(id, played({ ...g, final: false, state: "in" }, now));
  };
  return all;
}

/** What a machine can see is wrong on the page. */
const faults = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`too wide: ${document.documentElement.scrollWidth}`);
  const list = document.querySelector("[data-league-scores], [data-scores-off]") ?? document.body;
  for (const e of list.querySelectorAll("*")) {
    const r = e.getBoundingClientRect();
    if (!r.width || e.closest("svg") || e.closest("[data-scores-switcher]")) continue;
    const cs = getComputedStyle(e);
    if (e.children.length === 0 && e.textContent.trim() && cs.display !== "inline" && !/sr-only/.test(e.className) && e.scrollWidth > e.clientWidth + 1) out.push(`cut: ${e.textContent.trim().slice(0, 30)}`);
    const card = e.closest("[data-game-card]");
    if (card && e.children.length === 0 && e.textContent.trim() && !/sr-only/.test(e.className)) {
      const c = card.getBoundingClientRect();
      if (r.right > c.right + 1 || r.left < c.left - 1) out.push(`runs out of its card: ${e.textContent.trim().slice(0, 30)}`);
    }
  }
  for (const b of list.querySelectorAll("button, a")) {
    const r = b.getBoundingClientRect();
    if (r.width && (r.height < 39.5 || r.width < 39.5)) out.push(`small: ${(b.innerText || b.ariaLabel || "").replace(/\s+/g, " ").slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return [...new Set(out)].slice(0, 12);
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  const token = crypto.randomBytes(24).toString("base64url");
  let bad = 0;
  let teams = null;
  const follow = async (id, rows) => {
    await q("DELETE FROM team_follows WHERE user_id = $1", [id]);
    for (const t of rows) await q("INSERT INTO team_follows SELECT * FROM jsonb_populate_record(NULL::team_follows, $1)", [JSON.stringify(t)]);
  };
  try {
    const [{ couch_id: couch }] = await q("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
    const people = await q('SELECT u.id, u.name FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 ORDER BY m.joined_at', [couch]);
    const me = people[Number(arg("who", "1")) - 1];
    teams = { id: me.id, rows: (await q("SELECT to_jsonb(f) AS f FROM team_follows f WHERE user_id = $1", [me.id])).map((r) => r.f) };
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, me.id]);
    const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
    for (const [name, sit] of Object.entries(SITUATIONS)) {
      if (only.length && !only.includes(name)) continue;
      const width = sit.width ?? W0;
      const like = teams.rows[0];
      if (sit.follow === "on") {
        const r = await fetch(`${BASE}/api/sports/week?part=schedule&from=${sit.at.slice(0, 10)}&also=${encodeURIComponent(sit.league)}`, { headers: { cookie: `better-auth.session_token=${value}` } }).then((x) => x.json());
        sit.week = r.days.flatMap((d) => d.games);
        const g = sit.week.find((x) => x.league === sit.league && played(x, Date.parse(sit.at)).state === "in");
        sit.follow = g ? [{ ...g.sides[1], league: g.league, name: g.sides[1].name ?? g.sides[1].short }] : null;
      }
      await follow(me.id, sit.follow && like ? [...teams.rows.filter((t) => t.league !== sit.league), ...sit.follow.map((t, i) => ({ ...like, league: t.league, team_id: t.id, name: t.name, short: t.short, abbreviation: t.abbreviation, color: t.color, logo: null, my_team: i === 0 }))] : teams.rows);
      const b = await open({ width, height: H, motion: "reduce", worker: false });
      const p = b.page;
      const errors = [];
      p.on("pageerror", (e) => errors.push(`error: ${e.message.slice(0, 160)}`));
      try {
        await p.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }]);
        await p.addInitScript((at) => {
          const Real = Date;
          const off = at - Real.now();
          class Then extends Real {
            constructor(...a) {
              super(...(a.length ? a : [Then.now()]));
            }
            static now() {
              return Real.now() + off + (window.__gone ?? 0);
            }
          }
          window.Date = Then;
        }, Date.parse(sit.at));
        let hung = null;
        const change = changes(sit, { id: me.id, name: me.name.split(" ")[0] }, people.filter((x) => x.id !== me.id).map((x) => ({ id: x.id, name: x.name.split(" ")[0] })));
        await p.route("**/api/**", async (r) => {
          const at = r.request().url().replace(BASE, "");
          // The phone's line, not up yet: nothing asked is answered.
          if (hung) return void hung.push(r);
          if (r.request().method() !== "GET" || !/^\/api\/(screen|sports|me\/profile|couches\/[^/]+\/games)/.test(at)) return r.continue();
          const a = await r.fetch().catch(() => null);
          if (!a) return r.abort();
          const body = a.ok() || /lobbies/.test(at) ? await a.json().catch(() => null) : null;
          if (!body && !/lobbies/.test(at)) return r.fulfill({ response: a });
          const made = change(at, body ?? { open: false, games: [] });
          return made ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(made) }) : r.abort();
        });
        await p.goto(`${BASE}${sit.page ?? `/league/${sit.league}/schedule`}`, { waitUntil: "load" });
        const LIVE = sit.page === "/home" ? "[data-channels]" : sit.page ? "[data-fields]" : "[data-game-card]";
        await p.locator(LIVE).first().waitFor({ timeout: 60000 });
        // (The one it's on already is a way into the matchup.)
        if (sit.page === "/home" && !(await p.locator("[data-channel]").first().getAttribute("data-channel"))?.startsWith("team:")) await p.locator('[data-tile^="team:"]').first().click({ timeout: 20000 }).catch(() => console.log("     no team on Home"));
        let was = "";
        for (let still = 0, end = Date.now() + 25_000; Date.now() < end && still < 3; await p.waitForTimeout(400)) {
          const is = await p.evaluate(() => `${document.querySelectorAll('[aria-busy="true"], [data-league-scores] .animate-pulse:not([class*=rounded-full])').length}|${[...document.images].filter((i) => !i.complete).length}|${document.body.innerText}`);
          still = is === was && is.startsWith("0|0|") ? still + 1 : 0;
          was = is;
        }
        await p.screenshot({ path: path.join(OUT, `${name}.png`) });
        if (args.includes("--away")) {
          /** What says how a game stands, and where each is, for whether anything moved. */
          const seen = () => p.evaluate((sel) => ({ text: [...document.querySelectorAll(sel)].map((e) => e.innerText).join("\n"), says: document.querySelectorAll("[data-catching-up]").length, at: [...document.querySelectorAll(`${sel}, [data-card-side], [data-league], [data-big], [data-between]`)].map((e) => ((r) => [r.x, r.y, r.width, r.height].map(Math.round).join())(e.getBoundingClientRect())).join(" ") }), LIVE);
          const clocks = (t) => t.match(/\b\d{1,2}:\d\d\b(?! ?[AP]M)/g) ?? [];
          await p.waitForTimeout(1500);
          const before = await seen();
          hung = [];
          const turn = (state, gone) => p.evaluate(([s, ms]) => { window.__gone = ms; Object.defineProperty(document, "visibilityState", { configurable: true, get: () => s }); Object.defineProperty(document, "hidden", { configurable: true, get: () => s === "hidden" }); document.dispatchEvent(new Event("visibilitychange", { bubbles: true })); }, [state, gone]);
          await turn("hidden", 0);
          await p.waitForTimeout(500);
          await turn("visible", 130_000);
          await p.waitForTimeout(450);
          const back = await seen();
          await p.screenshot({ path: path.join(OUT, `${name}-back.png`) });
          change.later(130_000);
          const asked = hung.length;
          const waiting = hung;
          hung = null;
          for (const r of waiting) void (async () => { const a = await r.fetch().catch(() => null); const b_ = a?.ok() ? await a.json().catch(() => null) : null; const made = b_ && change(r.request().url().replace(BASE, ""), b_); await (made ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(made) }) : r.abort()).catch(() => {}); })();
          await p.waitForFunction(() => !document.querySelector("[data-catching-up]"), null, { timeout: 20000 }).catch(() => {});
          await p.waitForTimeout(700);
          const now = await seen();
          await p.screenshot({ path: path.join(OUT, `${name}-now.png`) });
          const [c0, c1, c2] = [before, back, now].map((x) => clocks(x.text));
          const told = !sit.held;
          const off = [told && !c0.length && "no clock before", told && !back.says && "it didn't say it's catching up", c1.length && `old clocks on the page: ${c1.slice(0, 4)}`, told && !c2.length && "no clock after", told && c2.join() === c0.join() && "the clock never moved on", now.says && "still catching up", back.at !== before.at && "something moved going", now.at !== before.at && "something moved coming", !told && (back.says || c0.length || c2.length) && "a held game says something"].filter(Boolean);
          bad += off.length;
          console.log(`${off.length ? "LOOK" : "ok  "} ${name}, back after two minutes: ${c0.slice(0, 3).join(" ")} -> ${back.says} catching up, ${asked} asked at once -> ${c2.slice(0, 3).join(" ")}${off.length ? ` | ${off.join(" | ")}` : ""}`);
        }
        const tap = arg("tap", "").replace(/^['"]|['"]$/g, "");
        if (tap && (await p.locator(tap).count())) {
          await p.locator(tap).first().click();
          await p.waitForTimeout(1200);
          await p.screenshot({ path: path.join(OUT, `${name}-tap.png`) });
          await p.keyboard.press("Escape");
          await p.waitForTimeout(600);
        }
        const tall = await p.evaluate(() => document.documentElement.scrollHeight);
        const list = await p.evaluate(() => Math.round(document.querySelector("[data-scores-list]")?.getBoundingClientRect().height ?? 0));
        await p.setViewportSize({ width, height: Math.min(tall, 6000) });
        await p.waitForTimeout(500);
        await p.screenshot({ path: path.join(OUT, `${name}-whole.png`) });
        const over = (await overlapsIn(p, tall)).map((o) => `over: ${o.join(" / ")}`);
        const wrong = [...(await p.evaluate(faults)), ...over.slice(0, 5), ...errors];
        bad += wrong.length;
        console.log(`${wrong.length ? "LOOK" : "ok  "} ${name} (${width}): page ${tall} px, its games ${list} px, ${await p.locator("[data-game-card]").count()} games${wrong.length ? ` | ${wrong.join(" | ")}` : ""}`);
      } finally {
        await b.close();
      }
    }
  } finally {
    if (teams) await follow(teams.id, teams.rows);
    await q("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
