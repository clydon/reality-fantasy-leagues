/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check: a league's own Scores switch ("After I watch", "Straight away": show_follows.results) goes before the account's, everywhere (BACKLOG 902).
// One person is put in four settings, each on a phone that's never been here, and walked through every page that could say a score:
//
//   holds          the account hides, nothing of the league's own        league-holds   the account shows, the league waits     must be the same
//   shows          the account shows, nothing of its own                 league-shows   the account hides, the league shows     must be the same
//
//   answers   every /api read the pages make says the same, to the letter, in the two that must (but for the switches themselves)
//   pages     so does every page: its words, its labels
//   frames    from the first frame on, with the server's answers held back a moment: no held game's score is ever drawn in either of the two that hold.
//             The same eye has to see them in the two that show, or it's blind and the check fails
//   kept      a phone that kept Home and the league with its scores on, opened again after the switch was turned on another phone: nothing it kept shows
//             one, from the first frame; turned on a season it had no row for too
//
//   BASE=http://127.0.0.1:3155 node scripts/dev-test/check-score-switch.js --league=basketball/nba [--who=alex] [--clock=<league-looks-world's clock.json>]
//        [--only=answers,frames,kept] [--pages=<words of a page's name>,...] [--width=390] [--out=.ui-atlas/score-switch/walk]
//
// Made for league-looks-world.js's couch (a night with games on, over and to come; its header says how to put it up beside a release), and any world
// where the person plays on the league's own season (sports_slates). Every league they have a season of gets the switch, so Home can be told whole; what
// they follow in leagues with none is put away for the walk. Their switches, marks and what they've shown are put back after. zt_ people, local only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-score-switch runs against a local database only");
const LEAGUE = arg("league", "basketball/nba");
const WHO = `zt_nd_${arg("who", "alex")}`;
const PASS = arg("pass", "zt-pass-12345");
const ONLY = arg("only", "answers,frames,kept").split(",");
const PAGES = arg("pages") ? arg("pages").split(",") : null;
const OUT = path.resolve(arg("out", ".ui-atlas/score-switch/walk"));
const CLOCK = arg("clock");
const width = Number(arg("width", "390"));

const pool = new Pool({ connectionString: DB, max: 2 });
const rows = async (sql, values) => (await pool.query(sql, values)).rows;
let failed = 0;
const ok = (yes, what, more = "") => {
  if (!yes) failed++;
  console.log(`${yes ? "ok  " : "FAIL"} ${what}${!yes && more ? `\n       ${more}` : ""}`);
  return yes;
};

/** How far the world's clock is from the real one (its file, read afresh), for the browser. */
const clockOff = () => {
  if (!CLOCK) return 0;
  const { at, set } = JSON.parse(fs.readFileSync(CLOCK, "utf8"));
  return at ? Date.parse(at) - set : 0;
};

/** In the page, before any of it: the world's clock, and, every time what's drawn changes, any of these games' two scores beside one of its teams, in
 *  words or in a label. `games`: { id, teams: [[names of the away side], [of the home]], scores: [away, home] }. */
function eye({ off, games }) {
  const Real = Date;
  if (off)
    window.Date = class extends Real {
      constructor(...a) {
        if (a.length) super(...a);
        else super(Real.now() + off);
      }
      static now() {
        return Real.now() + off;
      }
    };
  const from = performance.now();
  const seen = (window.__seen = {});
  const number = (n) => new RegExp(`(?<![\\d.,:$-])${n}(?![\\d:%]|[.,]\\d)`);
  const of = games.map((g) => ({ ...g, nums: g.scores.map(number), names: g.teams.map((t) => new RegExp(`\\b(${t.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`)) }));
  const said = (g, text) => g.nums.every((n) => n.test(text)) && g.names.every((n) => n.test(text));
  const look = () => {
    const root = document.body;
    if (!root) return;
    const all = root.innerText;
    const labels = [...root.querySelectorAll("[aria-label],[title],[alt]")].map((e) => [e, `${e.getAttribute("aria-label") ?? ""} ${e.getAttribute("title") ?? ""} ${e.getAttribute("alt") ?? ""}`]);
    for (const g of of) {
      if (seen[g.id]) continue;
      const label = labels.find(([, t]) => said(g, t));
      if (label) {
        seen[g.id] = { ms: Math.round(performance.now() - from), words: label[1].trim().slice(0, 160) };
        continue;
      }
      if (!g.nums.every((n) => n.test(all))) continue;
      // The smallest thing on the page that says both teams and both scores: a card, a row, a bug.
      let e = root;
      for (let next = e; next; ) {
        e = next;
        next = [...e.children].find((c) => c instanceof HTMLElement && said(g, c.innerText ?? ""));
      }
      const words = (e.innerText ?? "").replace(/\s+/g, " ").trim();
      if (e !== root && words.length < 320) seen[g.id] = { ms: Math.round(performance.now() - from), words: words.slice(0, 160) };
    }
  };
  let due = false;
  const later = () => {
    if (due) return;
    due = true;
    requestAnimationFrame(() => ((due = false), look()));
  };
  new MutationObserver(later).observe(document, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["aria-label"] });
}

/** What of an answer is the switch itself, or the moment it was asked: never how a game went. */
const APART = new Set(["hideSportsScores", "ownScores", "scores_", "hidden", "asOf", "checkedAt", "serverNow", "generatedAt", "v"]);
const settle = (x, at = "") => {
  if (Array.isArray(x)) return x.map((y) => settle(y, at));
  if (!x || typeof x !== "object") return x;
  return Object.fromEntries(Object.entries(x).filter(([k]) => !APART.has(k) && !(k === "scores" && at === "first") && !(k === "results" && (x[k] === "wait" || x[k] === "now" || x[k] === null))).map(([k, v]) => [k, settle(v, k)]));
};
const same = (a, b) => JSON.stringify(settle(a)) === JSON.stringify(settle(b));
/** The first place two answers differ. */
const where = (a, b, at = "") => {
  if (JSON.stringify(a) === JSON.stringify(b)) return null;
  if (a && b && typeof a === "object" && typeof b === "object") {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const w = where(a[k], b[k], `${at}.${k}`);
      if (w) return w;
    }
  }
  return `${at}: ${JSON.stringify(a)?.slice(0, 120)} / ${JSON.stringify(b)?.slice(0, 120)}`;
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const [u] = await rows(`SELECT id FROM "user" WHERE username = $1`, [WHO]);
  if (!u) throw new Error(`nobody called ${WHO} here`);
  const slates = await rows("SELECT x.season_id, x.league FROM sports_slates x JOIN show_follows f ON f.season_id = x.season_id AND f.user_id = $1", [u.id]);
  const mine = slates.find((x) => x.league === LEAGUE);
  if (!mine) throw new Error(`${WHO} isn't on a season of ${LEAGUE}'s own`);

  // ---- as they were, to be put back ----
  const was = {
    settings: await rows("SELECT hide_sports_scores, hub FROM user_settings WHERE user_id = $1", [u.id]),
    follows: await rows("SELECT * FROM show_follows WHERE user_id = $1", [u.id]),
    seats: await rows("SELECT league_id, results_seen_through FROM league_memberships WHERE user_id = $1", [u.id]),
    shown: await rows("SELECT * FROM sports_shown WHERE user_id = $1", [u.id]),
    places: await rows("SELECT * FROM sports_places WHERE user_id = $1", [u.id]),
    teams: await rows("SELECT * FROM team_follows WHERE user_id = $1", [u.id]),
    leagues: await rows("SELECT * FROM league_follows WHERE user_id = $1", [u.id]),
  };
  const put = async (table, list) => {
    await pool.query(`DELETE FROM ${table} WHERE user_id = $1`, [u.id]);
    for (const r of list) {
      const cols = Object.keys(r);
      await pool.query(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`, cols.map((k) => (r[k] && typeof r[k] === "object" && !(r[k] instanceof Date) ? JSON.stringify(r[k]) : r[k])));
    }
  };
  /** Everything as it was but the switches: `hides` the account's, `own` each league season's. */
  const set = async (hides, own, hub = was.settings[0]?.hub ?? null) => {
    await put("show_follows", was.follows.map((f) => ({ ...f, results: own && slates.some((x) => x.season_id === f.season_id) ? own : null })));
    for (const s of was.seats) await pool.query("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = $2", [u.id, s.league_id, s.results_seen_through]);
    await put("sports_shown", []);
    await put("sports_places", []);
    await pool.query("UPDATE user_settings SET hide_sports_scores = $2, hub = $3 WHERE user_id = $1", [u.id, hides, hub]);
  };
  const back = async () => {
    for (const [t, k] of [["show_follows", "follows"], ["sports_shown", "shown"], ["sports_places", "places"], ["team_follows", "teams"], ["league_follows", "leagues"]]) await put(t, was[k]);
    for (const s of was.seats) await pool.query("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = $2", [u.id, s.league_id, s.results_seen_through]);
    for (const s of was.settings) await pool.query("UPDATE user_settings SET hide_sports_scores = $2, hub = $3 WHERE user_id = $1", [u.id, s.hide_sports_scores, s.hub]);
  };

  try {
    const leagues = [...new Set(slates.map((x) => x.league))];
    await put("team_follows", was.teams.filter((t) => leagues.includes(t.league)));
    await put("league_follows", was.leagues.filter((t) => leagues.includes(t.league)));
    await set(true, null);
    const me = await api({ user: WHO, pass: PASS, keep: true });

    // ---- the league's games on that night, as the app has them ----
    const day = new Date(Date.now() + clockOff() - 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    const week = (await me.call("GET", `/api/sports/week?from=${day}&also=${encodeURIComponent(LEAGUE)}&only=1`)).body;
    const windows = (await me.call("GET", "/api/sports/held")).body.windows;
    const all = (week.days ?? []).flatMap((d) => d.games).filter((g) => g.league === LEAGUE);
    const begun = all.filter((g) => g.state !== "pre" && !g.called && g.sides.every((s) => Number(s.score) > 9) && Date.parse(g.at) >= Date.parse(windows[LEAGUE] ?? 0));
    const games = begun.map((g) => ({ id: g.id, state: g.state, teams: g.sides.map((s) => [...new Set([s.short, s.name, s.abbreviation].filter(Boolean))]), scores: g.sides.map((s) => String(s.score)) }));
    const live = begun.find((g) => g.state === "in");
    const over = begun.find((g) => g.state === "post");
    const ahead = all.find((g) => g.state === "pre");
    console.log(`${LEAGUE}: ${games.length} games held tonight (${begun.filter((g) => g.state === "in").length} on), ${leagues.length} leagues with the switch`);
    if (!games.length) throw new Error("no game to hold: is the world's clock on its night?");
    const team = was.teams.find((t) => t.league === LEAGUE)?.team_id ?? begun[0].sides[0].id;
    const other = begun.flatMap((g) => g.sides).find((s) => s.id !== String(team)).id;
    const played = await rows(
      `SELECT l.id, ss.id AS season_id, l.name FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL JOIN shows s ON s.slug = l.settings->>'showId' AND s.sports_league LIKE $2
         JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE m.user_id = $1 ORDER BY l.created_at LIMIT 6`,
      [u.id, `%:${LEAGUE}`]
    );
    const L = `/league/${LEAGUE}`;
    const pages = [
      ["home", "/home", { hub: "today" }],
      ["channels", "/home", { hub: "channels" }],
      ["on tv", "/home?page=guide", { hub: "today" }],
      ["schedule", `${L}/schedule`],
      ["standings", `${L}/schedule?view=standings`],
      ["playoffs", `${L}/schedule?view=playoffs`],
      ["games", `${L}/games`],
      ["your picks", `${L}/games?page=picks`],
      ["players", `${L}/players`],
      ["chat", `${L}/chat`],
      ["a team", `${L}/schedule?team=${team}`],
      ["another team", `${L}/schedule?team=${other}`],
      ...(live ? [["a game on", `${L}/game/${live.id}`], ["its watch along", `/home?page=live&league=${encodeURIComponent(LEAGUE)}&event=${live.id}`]] : []),
      ...(over ? [["a game over", `${L}/game/${over.id}`], ["the watch along of one over", `/home?page=live&league=${encodeURIComponent(LEAGUE)}&event=${over.id}`]] : []),
      ...(ahead ? [["a game to come", `${L}/game/${ahead.id}`]] : []),
      ...played.map((g, i) => [`game ${i + 1} (${g.name})`, `/show/${g.season_id}/game/${g.id}`]),
      ["the season's games", `/show/${mine.season_id}/games`],
      ["the season's tonight", `/show/${mine.season_id}/tonight`],
    ].filter(([name]) => !PAGES || PAGES.some((w) => name.includes(w)));

    /** Every page in one setting, each on a phone that's never been here. */
    const walk = async (name, hides, own, slow) => {
      const out = {};
      for (const [page, url, o = {}] of pages) {
        await set(hides, own, "hub" in o ? o.hub : null);
        const b = await open({ user: WHO, pass: PASS, width, keep: true });
        const answers = {};
        try {
          await b.page.context().addInitScript(eye, { off: clockOff(), games });
          if (slow) await b.page.route(/\/api\//, async (r) => (await new Promise((done) => setTimeout(done, 600)), r.continue().catch(() => {})));
          b.page.on("response", async (r) => {
            const at = new URL(r.url());
            if (r.request().method() !== "GET" || !at.pathname.startsWith("/api/") || /image|octet/.test(r.headers()["content-type"] ?? "")) return;
            const body = await r.json().catch(() => null);
            if (body) answers[at.pathname + at.search] = body;
          });
          await b.page.goto(BASE + url, { waitUntil: "load", timeout: 120_000 });
          await b.quiet(900, 45_000);
          await b.page.waitForFunction(() => ![...document.querySelectorAll("main [aria-busy=true]")].some((e) => e.getBoundingClientRect().height > 0), null, { timeout: 20_000 }).catch(() => {});
          await b.quiet(900, 20_000);
          const text = await b.page.evaluate(() => {
            const words = document.body.innerText.replace(/[ \t]+/g, " ").split("\n").map((x) => x.trim()).filter(Boolean);
            const labels = [...document.querySelectorAll("[aria-label]")].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.getAttribute("aria-label").trim());
            return { words, labels };
          });
          out[page] = { ...text, answers, seen: await b.page.evaluate(() => window.__seen), errors: b.errors.filter((e) => !/ERR_ABORTED|404/.test(e)) };
          if (args.includes("--shots")) await b.page.screenshot({ path: path.join(OUT, `${name}-${page.replace(/\W+/g, "-")}.png`) });
        } finally {
          await b.close();
        }
      }
      fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(out, null, 1));
      return out;
    };

    if (ONLY.some((x) => x === "answers" || x === "frames")) {
      const slow = ONLY.includes("frames");
      const got = { holds: await walk("holds", true, null, slow), "league-holds": await walk("league-holds", false, "wait", slow), shows: await walk("shows", false, null, slow), "league-shows": await walk("league-shows", true, "now", slow) };
      // Minutes go by between the walks: a time that's told as it passes isn't a difference.
      const still = (x) => x.replace(/\b(?:as of |at )?\d{1,2}:\d{2} [AP]M\b/g, "<time>").replace(/\b\d+ (?:sec|min|minute|second)s?\b/g, "<while>");
      for (const [a, b] of [["holds", "league-holds"], ["shows", "league-shows"]])
        for (const [page] of pages) {
          const [x, y] = [got[a][page], got[b][page]];
          const diff = (p, q) => p.map(still).filter((w) => !q.map(still).includes(w));
          const words = [...diff(x.words, y.words).map((w) => `${a} alone: ${w}`), ...diff(y.words, x.words).map((w) => `${b} alone: ${w}`), ...diff(x.labels, y.labels).map((w) => `${a} alone: [${w}]`), ...diff(y.labels, x.labels).map((w) => `${b} alone: [${w}]`)];
          ok(!words.length, `${page}: ${b} reads as ${a} does`, words.slice(0, 8).join("\n       "));
          const paths = [...new Set([...Object.keys(x.answers), ...Object.keys(y.answers)])];
          const off = paths.filter((p) => p in x.answers && p in y.answers && !same(x.answers[p], y.answers[p]));
          ok(!off.length, `${page}: every answer the same (${paths.length})`, off.slice(0, 4).map((p) => `${p} ${where(settle(x.answers[p]), settle(y.answers[p]))}`).join("\n       "));
          const only = paths.filter((p) => !(p in x.answers) !== !(p in y.answers));
          ok(!only.length, `${page}: nothing asked in one and not the other`, only.slice(0, 6).map((p) => `${p in x.answers ? a : b}: ${p}`).join("\n       "));
        }
      const sawIn = (s) => pages.filter(([page]) => Object.keys(got[s][page].seen ?? {}).length).map(([page]) => page);
      for (const s of ["holds", "league-holds"])
        for (const [page] of pages) {
          const hits = Object.entries(got[s][page].seen ?? {});
          ok(!hits.length, `${page}: ${s}, no held score in any frame`, hits.slice(0, 3).map(([id, h]) => `${id} at ${h.ms} ms: ${h.words}`).join("\n       "));
        }
      for (const s of ["shows", "league-shows"]) {
        const on = sawIn(s);
        console.log(`     ${s}: scores seen on ${on.join(", ") || "nothing"}`);
        if (!PAGES) ok(["schedule", "a game on", "a game over"].every((p) => on.includes(p) || !pages.some(([x]) => x === p)), `${s}: the eye that watched for them sees them where they are`);
      }
      const errors = Object.entries(got).flatMap(([s, by]) => Object.entries(by).flatMap(([page, x]) => x.errors.map((e) => `${s}, ${page}: ${e}`)));
      ok(!errors.length, "no page failed", errors.slice(0, 6).join("\n       "));
    }

    if (ONLY.includes("kept")) {
      // One phone throughout: what it keeps is in its own storage, which a new page on the same phone reads before it draws.
      const phone = async (fn) => {
        const b = await open({ user: WHO, pass: PASS, width, keep: true });
        try {
          await b.page.context().addInitScript(eye, { off: clockOff(), games });
          return await fn(b.page.context());
        } finally {
          await b.close();
        }
      };
      const visit = async (context, url, { hold = 0 } = {}) => {
        const p = await context.newPage();
        if (hold) await p.route(/\/api\//, async (r) => (await new Promise((done) => setTimeout(done, hold)), r.continue().catch(() => {})));
        await p.goto(BASE + url, { waitUntil: "load", timeout: 120_000 });
        await p.waitForTimeout(hold ? hold + 1500 : 6000);
        const seen = await p.evaluate(() => window.__seen);
        await p.close();
        return seen;
      };
      const asked = ["/home", `${L}/schedule`];
      const early = (seen, hold) => Object.values(seen).filter((h) => h.ms < hold);
      // The eye sees what a phone kept: opened again with nothing turned, before any answer.
      const HOLD = 3000;
      await set(false, null);
      await phone(async (context) => {
        for (const url of asked) await visit(context, url);
        let any = 0;
        for (const url of asked) any += early(await visit(context, url, { hold: HOLD }), HOLD).length;
        console.log(`     kept, nothing turned: ${any} scores drawn before the server had answered`);
        await me.call("PUT", `/api/me/follows/${mine.season_id}`, { results: "wait" });
        for (const url of asked) {
          const seen = await visit(context, url, { hold: HOLD });
          ok(!Object.keys(seen).length, `kept: ${url}, the league set to wait on another phone since: no score in any frame`, Object.values(seen).slice(0, 3).map((h) => `${h.ms} ms: ${h.words}`).join("\n       "));
        }
      });
      // A season they'd no row for: made by the switch itself.
      await set(false, null);
      await phone(async (context) => {
        for (const url of asked) await visit(context, url);
        await pool.query("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [u.id, mine.season_id]);
        const r = await me.call("PUT", `/api/me/follows/${mine.season_id}`, { results: "wait" });
        ok(r.status === 200 && r.body.results === "wait" && !("made" in r.body), "the switch, where there was no row", JSON.stringify(r.body));
        const seen = await visit(context, asked[1], { hold: HOLD });
        ok(!Object.keys(seen).length, "kept: and nothing kept from before shows a score", Object.values(seen).slice(0, 3).map((h) => `${h.ms} ms: ${h.words}`).join("\n       "));
      });
    }
  } finally {
    await back();
    await pool.end();
  }
  console.log(failed ? `\n${failed} failed` : "\nALL PASS");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
