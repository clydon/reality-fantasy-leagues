/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Every kind of game there is, started at your own pace on a season that's aired, and its page opened before anything in it has been done: what it says
// first, what its yellow is, and whether it says something of yours is set, in or full when you haven't touched it. (The Fantasy league said "Your lineup
// for Ep 1 is set" over a team nobody had picked: library-5's walk, 2026-12-25.)
//
//   node scripts/dev-test/own-pace-first.js --db=restore_<name> [--seasons=the-traitors-2:3,the-amazing-race:39] [--only=fantasy,pool] [--bots=2]
//        [--shots=<a folder outside the repo>] [--w=412] [--h=760] [--port=3161] [--root=<another checkout, for the page as it was>] [--json=<file>] [--table]
//        [--seen=4]   as somebody who's watched that much of it, so it starts from their next one (a cap's prices have moved by then)
//        [--also=home,tonight,games]   the same game as Home, the show's Tonight and its Games tab say it, before it's touched
//        [--walk]   and the way through each that starts with a team: watching asked about once, picking from the page, seen already; a draft's room, and a
//                   hat's teams drawn in it
//
// It starts each game of Start a game's gallery (start-gallery BASES) by the app's own route, as Sam, alone on a couch who's watched none of it; opens its
// page; reads it; and takes the game back. One the season or one person can't play says why, and with --bots it's tried with that many computer players.
// The rules it holds every page to (`RULES`) are under "what a first page must be". --table prints a row a game for a person to read.
// The pages are this checkout's source (page-here.js): no build, no dev server. Local restore_ copies only; its people are zt_op_*, gone when it ends.
// Run it through the turn queue (one browser, about 1200 MB).
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const { Client } = require("pg");
const DB = arg("db");
if (!/^restore_\w+$/.test(DB)) throw new Error("--db=restore_<name>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("A local database only");
url.pathname = `/${DB}`;
process.env.AUTH_DATABASE_URL = url.toString();
const PORT = Number(arg("port", "3161"));
process.env.BASE = `http://127.0.0.1:${PORT}`;
// Nothing here may reach a paid key, our bot or a person.
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY", "VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]) process.env[k] = "";
const [W, H] = [Number(arg("w", "412")), Number(arg("h", "760"))];
const SHOTS = arg("shots") && path.resolve(arg("shots"));
const ONLY = arg("only").split(",").filter(Boolean);
const BOTS = Number(arg("bots", "0"));
const SEASONS = arg("seasons", "the-traitors-2:3").split(",").map((s) => s.split(":"));
const ALSO = arg("also").split(",").filter(Boolean);
const SEEN = Number(arg("seen", "0"));
const ME = "zt_op_sam";

/** What the page says, as somebody opening it reads it: read in the browser. `over`: only the yellows of one layer of it. */
function readPage(over) {
  const shown = (e) => {
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[aria-hidden=true],[inert]");
  };
  const words = (e) => (e ? e.innerText.replace(/\s+/g, " ").trim() : "");
  const probe = document.createElement("i");
  probe.className = "bg-chyron";
  document.body.appendChild(probe);
  const yellow = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const yellows = [...(over ? document.querySelector(over) : document).querySelectorAll("button, a")].filter((e) => shown(e) && [e, ...e.children].some((x) => getComputedStyle(x).backgroundColor === yellow));
  const at = (e) => Math.round(e.getBoundingClientRect().top + scrollY);
  return {
    at: location.pathname + location.search,
    head: words(document.querySelector("[data-game-title]")),
    plate: words(document.querySelector("[data-behind-alert]")),
    line: words([...document.querySelectorAll("[data-your-line], [data-before-line]")].find(shown)),
    tabs: [...document.querySelectorAll("[data-league-tab-button]")].map((e) => words(e)),
    on: words(document.querySelector('[data-league-tab-button][aria-selected="true"]')),
    panel: words(document.querySelector('[role="tabpanel"]')),
    yellow: yellows.map((e) => ({ says: words(e), y: at(e) })).sort((a, b) => a.y - b.y),
    wide: document.documentElement.scrollWidth - innerWidth,
    whole: words(document.querySelector("[data-game-page]") ?? document.body),
  };
}

/** What a first page must be. `v`: the game's view, as the page has it (the show space's games). Each answers what's wrong, or nothing. */
const RULES = {
  "nothing's said to be done that hasn't been": (p, v) => {
    // A sheet somebody's answered, a team that's picked and a lineup that filled itself from it are said; before that, none of it is.
    const said = [...p.whole.matchAll(/(Your (?:lineup|pick|bets|answers|card|team)[^.·]{0,40}? (?:is|are) (?:set|in)\b|All set|Same as last time|No one left to start[^.·]{0,20})/gi)].map((m) => m[0]);
    return !v.done && said.length ? said.join(" / ") : null;
  },
  "with no team yet, it's the team first": (p, v) => (v.needs === "team" && !/pick your team/i.test(p.yellow[0]?.says ?? "") ? `the yellow is ${JSON.stringify(p.yellow.map((y) => y.says))}` : null),
  "with no team yet, not a word of a lineup, a bench or who comes in": (p, v) => (v.needs === "team" || v.needs === "draft" ? /\b(your lineup|bench|waivers?|replacements?|starting · \d)/i.exec(`${p.plate} ${p.panel}`)?.[0] ?? null : null),
  "with a draft to make first, watching isn't what's asked": (p, v) => (v.needs === "draft" && /^watch /i.test(p.yellow[0]?.says ?? "") ? `the yellow is ${JSON.stringify(p.yellow.map((y) => y.says))}` : null),
  "what's asked of you is called what it is": (p) => (/^answer .*question/i.test(p.yellow[0]?.says ?? "") && !/question|\?/i.test(p.panel) ? `the yellow says ${JSON.stringify(p.yellow[0].says)}, and what's under it ${JSON.stringify(p.panel.slice(0, 40))}` : null),
  "no episode before the first": (p) => /\bep(?:isode)? 0\b[^,]{0,20}/i.exec(p.whole)?.[0] ?? null,
  "a team of teams": (p) => /\bteams? of (?:\w+ )?teams\b/i.exec(p.whole)?.[0] ?? null,
  "one yellow in the first view": (p) => (p.yellow.filter((y) => y.y < p.h).length > 1 ? JSON.stringify(p.yellow.map((y) => y.says)) : null),
  "nothing wider than the phone": (p) => (p.wide > 0 ? `${p.wide}px` : null),
};
/** The same of Home, the show's Tonight and its Games tab (`--also`), while there's a team to pick or teams to make. */
const RULES_ALSO = {
  "nothing's said to be done that hasn't been": (p) => /All set|Nothing to do|Nobody yet|Your lineup [^.·]{0,20} is set/i.exec(p.whole)?.[0] ?? null,
  "the team's asked for": (p, v, where) => (where !== "home" && !/pick your teams?|draw the teams|open the bidding|start the draft|draft together/i.test(p.whole) ? "not a word of it" : null),
  "one yellow in the first view": (p) => (p.yellow.filter((y) => y.says && y.y < p.h && y.y > 0).length > 1 ? JSON.stringify(p.yellow.map((y) => y.says)) : null),
  "nothing wider than the phone": RULES["nothing wider than the phone"],
};

/** The ways through a game with a team still to pick, from its page, each as somebody takes it: [right, what, what it was instead]. */
async function walk({ page, quiet, shot, season, id, need, lineup, ask, couch }) {
  const out = [];
  const check = (ok, what, got) => void out.push([!!ok, what, got]);
  const words = async (at) => (await page.locator(at).first().innerText({ timeout: 8000 }).catch(() => "")).replace(/\s+/g, " ").trim();
  const up = (at) => page.locator(at).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const gone = (at) => page.locator(at).first().waitFor({ state: "detached", timeout: 8000 }).then(() => true, () => false);
  const view = async () => (await ask("GET", `/api/seasons/${season}/games?couch=${couch}`)).json.games.find((g) => g.leagueId === id);
  const settle = async (ms = 500) => (await quiet(400, 15_000).catch(() => {}), await page.waitForTimeout(ms));
  // (The start lies over the page it's opened from.)
  const yellow = async (over) => (await page.evaluate(readPage, over)).yellow.map((y) => y.says);
  const open = async () => {
    await page.goto(`${process.env.BASE}/show/${season}/game/${id}`, { waitUntil: "load" });
    await page.locator("[data-game-page]").waitFor();
    await settle();
  };
  // Watching with nobody picked: one plain question, before the start.
  await open();
  await page.locator('[data-behind-alert] [data-watch-next]').click();
  check(await up("[data-team-first]"), "Watching with no team asks first");
  await settle(600);
  await shot("asked");
  const sheet = await words("[role=dialog][data-open]");
  check(/^Pick your teams? first\? /i.test(sheet) && /Episode \d+ won't count without (one|them)/.test(sheet) && /Pick my teams?/.test(sheet) && /Watch anyway/.test(sheet), "in plain words: the question, what it costs, and the two ways on", sheet);
  await page.locator("[data-team-first-anyway]").click();
  check(await gone("[data-team-first]"), "Watch anyway: it goes");
  await settle();
  await shot("anyway");
  check((await yellow("[data-watch-start]"))[0] === "Start with your TV", "and the start's the yellow, with nothing over it", await yellow("[data-watch-start]"));
  check(!/Locks when you start/.test(await words("[data-watch-start]")), "nothing said to lock: there's nothing of theirs in it");
  await open();
  await page.locator('[data-behind-alert] [data-watch-next]').click();
  await up("[data-watch-start]");
  await settle(900);
  check((await page.locator("[data-team-first]").count()) === 0, "said once: not asked again for that episode");
  // Seen it already: the team, then what every I've seen it asks.
  await open();
  await page.locator("[data-behind-alert] [data-week-reveal]").click();
  check(await up("[data-pace-team-pick]"), "I've seen it with no team: the picking, before anything's shown");
  await page.keyboard.press("Escape");
  await gone("[data-pace-team-pick]");
  // The same by its link (Home's I've seen it): it said there was nothing to reveal.
  await page.goto(`${process.env.BASE}/show/${season}/tonight?page=reveal&ep=${(await view()).catchUp.week}`, { waitUntil: "load" });
  check(await up("[data-pace-team-pick]"), "Home's I've seen it asks for the team first too");
  await settle(500);
  await shot("home-seen");
  await page.keyboard.press("Escape");
  check((await gone("[data-pace-team-pick]")) && (await page.waitForFunction(() => !/page=reveal/.test(location.search), null, { timeout: 8000 }).then(() => true, () => false)), "closed, it's the show, and nothing's been shown", page.url());
  // Picked from the page.
  await open();
  await page.locator("[data-behind-alert] [data-week-move]").click();
  await up("[data-pace-team-pick]");
  await settle(500);
  await shot("picking");
  const face = page.locator("[data-pace-team-pick] [data-castaway]");
  const save = page.locator("[data-pace-team-save]");
  // Under a price, the dearest first: more than there is to spend can't be saved, and says by how much. Then a team that can be paid for.
  const { pool, budget } = (await view()).pace.team;
  const cheap = pool.map((_, i) => i).sort((a, b) => (budget ? budget.price[pool[a]] - budget.price[pool[b]] : 0) || a - b);
  const dear = budget ? cheap.slice(-need) : [];
  const cost = dear.reduce((n, i) => n + budget.price[pool[i]], 0);
  if (budget && cost > budget.total) {
    for (const i of dear) await face.nth(i).click();
    const says = await save.innerText();
    check(!(await save.isEnabled()) && says === `$${cost - budget.total} over: swap someone`, "a team that costs too much can't be saved, and says by how much", says);
    await shot("too-dear");
    for (const i of dear) await face.nth(i).click();
  }
  for (const i of cheap.slice(0, need)) await face.nth(i).click();
  await shot("picked");
  check(await save.isEnabled(), `the last of ${need}: it's a team`, await save.innerText());
  await save.click();
  check(await gone("[data-pace-team-pick]"), "saved, and back on the page");
  await settle(700);
  await shot("with-a-team");
  const v = await view();
  check(!v.pace.team && v.you.team.length === need, "it's theirs", v.you?.team?.length);
  if (lineup) check(v.lineup.set && v.lineup.starters.length === lineup, `the first ${lineup} picked start, as they do in a team picked with the game`, v.lineup.starters.length);
  const p = await page.evaluate(readPage);
  check(/^Watch Episode \d+$/.test(p.yellow[0]?.says ?? ""), "with a team, watching is what's next", p.yellow.map((y) => y.says));
  check(!lineup || /Your lineup for Ep \d+ is set/.test(p.plate), "and now the lineup is set, it says so", p.plate);
  return out;
}

/** A draft's way in, from its page: a room that has it, never "No draft room here"; and out of a hat, the teams drawn there and then. */
async function walkDraft({ page, quiet, shot, season, id, ask, couch, by }) {
  const out = [];
  const check = (ok, what, got) => void out.push([!!ok, what, got]);
  const settle = async (ms = 500) => (await quiet(400, 15_000).catch(() => {}), await page.waitForTimeout(ms));
  await page.goto(`${process.env.BASE}/show/${season}/game/${id}`, { waitUntil: "load" });
  await page.locator("[data-game-page]").waitFor();
  await settle();
  if (by === "hat") {
    await page.locator('[data-behind-alert] [data-watch-next]').click();
    await page.locator("[data-team-first]").waitFor({ timeout: 15_000 }).catch(() => {});
    await settle(600);
    await shot("asked");
    const said = (await page.locator("[role=dialog][data-open]").first().innerText().catch(() => "")).replace(/\s+/g, " ");
    check(/^Draw the teams first\? /i.test(said) && /Watch anyway/.test(said), "Watching with nothing drawn asks first", said);
    await page.goBack();
    await settle();
    await page.goto(`${process.env.BASE}/show/${season}/game/${id}`, { waitUntil: "load" });
    await settle();
  }
  // Seen it already, by its link (Home's): there are no teams to show anything of, and that's said, with the way to them.
  const v0 = (await ask("GET", `/api/seasons/${season}/games?couch=${couch}`)).json.games.find((g) => g.leagueId === id);
  await page.goto(`${process.env.BASE}/show/${season}/tonight?page=reveal&ep=${v0.catchUp.week}`, { waitUntil: "load" });
  const told = await page.locator("[data-toast]", { hasText: "has no teams yet" }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  check(told && !/page=reveal/.test(page.url()), "Home's I've seen it says there are no teams yet", page.url());
  await shot("home-seen");
  await page.goto(`${process.env.BASE}/show/${season}/game/${id}`, { waitUntil: "load" });
  await page.locator("[data-game-page]").waitFor();
  await settle();
  const way = page.locator("[data-behind-alert] [data-week-move], [data-draft-start], [data-draft-tab] a, [data-mine] a").first();
  await way.click();
  await page.locator("[data-draft]").waitFor({ timeout: 15_000 });
  await settle(700);
  await shot("room");
  const room = (await page.locator("[data-draft]").innerText()).replace(/\s+/g, " ").trim();
  check(!/No draft room here/.test(room), "its way in opens a room that has it", room.slice(0, 160));
  // The whole of it: started in its room, then the picks or the bids as the room sends them (a room's own hands are check-draft's), alone or with bots.
  await page.locator("[data-draft] [data-draft-start]").click();
  const draft = async () => (await ask("GET", `/api/seasons/${season}/draft?couch=${couch}`)).json.games.find((g) => g.leagueId === id);
  const send = (body) => ask("POST", `/api/seasons/${season}/draft`, { leagueId: id, ...body });
  if (by === "hat") {
    check(await page.locator("[data-blind-reveal]").waitFor({ timeout: 15_000 }).then(() => true, () => false), "drawn: the teams turn over");
    await settle(1500);
    await shot("drawn");
    await page.locator("[data-draft-next]").click({ timeout: 10_000 }).catch(() => {});
  } else {
    await settle(900);
    await shot("open");
    const d = await draft();
    check(d.phase === "live" && d.cast.every((c) => !c.left), "it opens, on everybody who was in it then, and stays open", { phase: d.phase, cast: d.cast.length });
    if (by === "bids") {
      const r = await send({ action: "bid", playerId: d.you, bids: d.cast.slice(0, d.size).map((c) => ({ castawayId: c.id, bid: 1 })) });
      check(r.status === 200, "bids on anybody who was in it then are taken", r.json);
    } else
      for (let i = 0; i < d.seats.length * d.size; i++) {
        const now = await draft();
        if (now.phase !== "live" || now.clock?.playerId !== now.you) break;
        const r = await send({ action: "pick", castawayId: now.cast.find((c) => !(now.owners[c.id] ?? []).length).id, n: now.clock.n });
        if (r.status !== 200) {
          check(false, "a pick is taken", r.json);
          break;
        }
      }
    await page.goto(`${process.env.BASE}/show/${season}/game/${id}`, { waitUntil: "load" });
  }
  await page.locator("[data-game-page]").waitFor({ timeout: 15_000 });
  await settle(700);
  await shot("with-a-team");
  const v = (await ask("GET", `/api/seasons/${season}/games?couch=${couch}`)).json.games.find((g) => g.leagueId === id);
  check((v.you?.team.length ?? 0) > 0 && !v.pace.draft, "they have a team", { team: v.you?.team.length, draft: v.pace.draft });
  const p = await page.evaluate(readPage);
  // (A lineup in place holds its own yellow, under your bench: nobody chose an order here, so nobody starts till you say.)
  check(/^(Watch Episode \d+|Set your lineup( for Ep \d+)?)$/.test(p.yellow[0]?.says ?? "") && !/Draw the teams|The draft|bidding/.test(p.whole), "and the episode is what's next", p.yellow.map((y) => y.says));
  return out;
}

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const down = async () => {
    await q("DELETE FROM leagues WHERE id IN (SELECT league_id FROM league_memberships WHERE user_id LIKE 'zt\\_op\\_%')");
    await q("DELETE FROM couches WHERE created_by LIKE 'zt\\_op\\_%'");
    await q(`DELETE FROM "user" WHERE id LIKE 'zt\\_op\\_%'`);
  };
  await down();
  const out = [];
  let bad = 0;
  let here, b;
  try {
    await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, 'Sam', $1, $1, $1 || '@example.invalid', true, now(), now())`, [ME]);
    await q("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, 'animal:cow', '#d9743d')", [ME]);
    const [{ id: couch }] = await q("INSERT INTO couches (name, created_by) VALUES ('Movie night', $1) RETURNING id", [ME]);
    await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner')", [couch, ME]);
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, ME]);
    const cookie = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
    here = await require("./page-here").serve({ port: PORT, db: DB });
    const ask = async (method, at, body) => {
      const res = await fetch(process.env.BASE + at, { method, headers: { cookie: `better-auth.session_token=${cookie}`, origin: process.env.BASE, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      return { status: res.status, json: await res.json().catch(() => null) };
    };
    const G = here.app.load("src/lib/game/start-gallery/index.js");
    const model = here.app.load("src/new/couch/gallery-bold/model.ts");
    const { open } = require("./browser");
    b = await open({ width: W, height: H, motion: "off" });
    const { page, quiet } = b;
    page.setDefaultTimeout(40_000);
    await page.context().addCookies([{ name: "better-auth.session_token", value: cookie, url: process.env.BASE }]);
    for (const [slug, n] of SEASONS) {
      const [season] = await q("SELECT ss.id, s.name FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [slug, Number(n)]);
      if (!season) throw new Error(`no ${slug} ${n} here`);
      const at = `/api/seasons/${season.id}/start?couch=${couch}`;
      // From their own next episode, as Start a game opens on a show somebody's behind on: the first, or the one after what they've seen.
      const asTheyAre = async () => {
        await q("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [ME, season.id]);
        if (SEEN) await q("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [ME, season.id, SEEN]);
      };
      await asTheyAre();
      const wizard = await ask("GET", `${at}&wizard=1&start=here`);
      if (wizard.status !== 200) throw new Error(`Start a game on ${slug} ${n}: ${JSON.stringify(wizard.json)}`);
      // As the sheet reads it (model.ts inputOf): the season's own moments, stages and words, which every base is fitted to.
      const rules = wizard.json.wizard?.page;
      if (!rules) throw new Error(`Nothing to start from on ${slug} ${n}: ${wizard.json.blocked ?? "no rules yet"}`);
      const pg = (G.pageFacts ?? G.default.pageFacts)(rules, { show: wizard.json.label });
      // The setup card's own sentence goes with a game, in the show's words (bold-sheet.tsx startGame).
      const nouns = model.nounsOf(rules.pack.words);
      // (Where the sheet opens for them: the answer's own, never the page's facts.)
      const from = wizard.json.from;
      if (from !== SEEN + 1) console.log(`      (${season.name} ${n} starts from Episode ${from} here)`);
      const bases = (G.BASES ?? G.default.BASES).filter((x) => !ONLY.length || ONLY.includes(x.id));
      for (const base of bases) {
        const spec = (G.baseSpec ?? G.default.baseSpec)(base, { from, to: base.len === "1 episode" ? from : null }, pg);
        const row = { show: `${season.name} ${n}`, base: base.id, name: base.name };
        out.push(row);
        if (!spec) {
          row.not = "not on this show";
          continue;
        }
        await asTheyAre();
        const body = { spec, name: base.name, tell: false, made: { base: base.id, about: model.say(base.about, nouns), unchanged: true }, another: true };
        let r = await ask("POST", at, body);
        if (r.status !== 200 && BOTS) {
          row.alone = r.json?.error ?? r.status;
          r = await ask("POST", at, { ...body, bots: BOTS });
          if (r.status === 200) row.bots = BOTS;
        }
        if (r.status !== 200) {
          row.not = r.json?.error ?? String(r.status);
          continue;
        }
        const id = r.json.leagueId;
        try {
          const games = await ask("GET", `/api/seasons/${season.id}/games?couch=${couch}`);
          const v = (games.json?.games ?? []).find((g) => g.leagueId === id) ?? null;
          row.needs = v?.pace?.team ? "team" : v?.pace?.draft ? "draft" : v?.pick ? "pick" : v?.lineup ? "lineup" : v?.sheet ? (v.sheet.bank ? "bets" : "answers") : v?.call ? "calls" : null;
          row.ownPace = !!v?.ownPace;
          row.pages = v?.gameType;
          await page.goto(`${process.env.BASE}/show/${season.id}/game/${id}`, { waitUntil: "load" });
          await page.locator("[data-game-page]").waitFor();
          await quiet(700, 20_000);
          await page.waitForTimeout(500);
          const p = { ...(await page.evaluate(readPage)), h: H };
          Object.assign(row, { says: p });
          if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${slug}-${n}-${base.id}-${W}.png`) });
          const also = [];
          for (const where of ALSO) {
            await page.goto(`${process.env.BASE}${where === "home" ? "/home" : `/show/${season.id}/${where}`}`, { waitUntil: "load" });
            await page.locator(where === "home" ? "[data-channels]" : "[data-tab]").first().waitFor();
            await quiet(700, 20_000);
            await page.waitForTimeout(500);
            row[where] = await page.evaluate(() => (document.querySelector("[data-channel]") ?? document.querySelector("main") ?? document.body).innerText.replace(/\s+/g, " ").trim().slice(0, 700));
            if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${slug}-${n}-${base.id}-${where}-${W}.png`) });
            if (row.needs !== "team" && row.needs !== "draft") continue;
            const at = { ...(await page.evaluate(readPage)), h: H, whole: row[where] };
            also.push(...Object.entries(RULES_ALSO).flatMap(([what, rule]) => ((got) => (got ? [`${where}, ${what}: ${got}`] : []))(rule(at, { needs: row.needs }, where))));
          }
          row.wrong = Object.entries(RULES).flatMap(([what, rule]) => {
            const got = rule(p, { needs: row.needs, done: false });
            return got ? [`${what}: ${got}`] : [];
          });
          row.wrong.push(...also);
          bad += row.wrong.length;
          if (args.includes("--walk") && (row.needs === "team" || row.needs === "draft")) {
            const shot = async (name) => SHOTS && (await page.screenshot({ path: path.join(SHOTS, `${slug}-${n}-${base.id}-${name}-${W}.png`) }));
            const at_ = { page, quiet, shot, season: season.id, id, ask, couch };
            for (const [ok, what, got] of row.needs === "team" ? await walk({ ...at_, need: v.pace.team.need, lineup: v.lineup?.slots ?? 0 }) : await walkDraft({ ...at_, by: v.pace.by })) {
              console.log(`${ok ? "PASS" : "FAIL"}  ${row.show} · ${row.name}: ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 200)})`}`);
              if (!ok) bad++;
            }
          }
        } finally {
          await q("UPDATE leagues SET deleted_at = now() WHERE id = $1", [id]);
        }
        console.log(`${row.wrong?.length ? "FAIL" : "PASS"}  ${row.show} · ${row.name}${row.bots ? `, with ${row.bots} bots` : ""}${row.wrong?.length ? `\n        ${row.wrong.join("\n        ")}` : ""}`);
      }
    }
    const errors = b.errors.filter((e) => !/404|favicon/.test(e));
    console.log(`${errors.length ? "FAIL" : "PASS"}  no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
    bad += errors.length ? 1 : 0;
  } finally {
    await b?.close().catch(() => {});
    if (!args.includes("--keep")) await down().catch((e) => console.log("down:", e.message));
    await c.end();
    await here?.close().catch(() => {});
  }
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(out, null, 1));
  if (args.includes("--table"))
    for (const r of out)
      console.log(r.not ? `-- ${r.show} · ${r.name}: ${r.not}` : `== ${r.show} · ${r.name}${r.bots ? ` (${r.bots} bots: ${r.alone})` : ""}\n   needs: ${r.needs ?? "nothing"}\n   first: ${r.says?.plate || r.says?.line || r.says?.head}\n   yellow: ${r.says?.yellow.map((y) => y.says).join(" | ") || "none"}\n   ${r.says?.on}: ${r.says?.panel.slice(0, 220)}${ALSO.map((w) => `\n   ${w}: ${r[w]?.slice(0, 300)}`).join("")}`);
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
