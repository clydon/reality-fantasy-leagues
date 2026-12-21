// Dev-only: the pre-kickoff pass of a live test on a real game (the user, 2026-12-20: "We can fake a pre kickoff too maybe, won't be
// as real world but should test that as well"), at phone size, on real-game-world.js's pre-kickoff couch ("ZT Pre-kickoff":
// zt_pk_alex shows sports scores, zt_pk_sam hides them) and a game still to come on ESPN. Everything is made through the screens:
//   before   alex: the matchup; Chiefs-style pick on the home side, Take back, the away side; the over/under's Yes; Start a game's
//            Football squares (Start it), a few squares taken; the Game-night draft (Start it)
//            sam: the home side; joins the squares and takes a few; joins the draft; no over/under (a missed pick for `after`)
//   draft    alex starts the draft and each turn's pick is made in the draft room (the first player offered)
//   after    (run `real-game-world.js lock --event=<id>` first: the kickoff faked) alex taps the other side, a free square and the
//            draft; sam's over/under reads "No pick"; each frame says what a late tap gets
// Each step: <out>/<phase>/<who>-<nn>-<step>.png (the first phone view), its words and the buttons on screen in steps.json.
//
//   node scripts/dev-test/real-pre-kickoff-shots.js --phase=before|draft|after [--pre=.ui-atlas/real-game/pre.json]
//        [--out=.ui-atlas/stories/real-game/pre] [--only=alex|sam] [--steps=squares-taken,...]   (a step again, by its name)
//
// Needs real-game-world.js pre-up (its pre.json) and the app at BASE. zt_pk people only; frames are private (.ui-atlas is ignored).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const PHASE = arg("phase", "before");
const PRE = JSON.parse(fs.readFileSync(arg("pre", ".ui-atlas/real-game/pre.json"), "utf8"));
const OUT = path.join(arg("out", ".ui-atlas/stories/real-game/pre"), PHASE);
const ONLY = arg("only", "");
const { home, away } = PRE.ev;
const MATCHUP = `/league/${PRE.league}/game/${PRE.event}`;
const settle = (p, ms) => p.waitForTimeout(ms);

async function goto(p, url) {
  await p.goto(BASE + url, { waitUntil: "load" });
  await p.waitForFunction(() => !/Loading/.test(document.body.innerText) && !document.querySelector("[aria-busy=true]"), null, { timeout: 15000 }).catch(() => {});
  await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
  await settle(p, 2500);
}
/** Tap the first visible match (a selector, or text=<words>); false when there's none. */
async function tap(p, what, wait = 2500) {
  // text=<regex>: a visible button or link by its words (the words' own element is inside it, so match on the control).
  let loc = what.startsWith("text=") ? p.getByRole("button", { name: new RegExp(what.slice(5), "i") }).filter({ visible: true }).last() : p.locator(`${what} >> visible=true`).first();
  if (what.startsWith("text=") && !(await loc.count())) loc = p.locator("button:visible, a:visible, [role=button]:visible").filter({ hasText: new RegExp(what.slice(5), "i") }).first();
  if (!(await loc.count())) return false;
  const ok = await loc.click({ timeout: 5000 }).then(() => true, () => false);
  if (ok) await settle(p, wait);
  return ok;
}
/** A sheet's own reads in (Start a game's gallery takes a few seconds on a real league). */
const sheetReady = (p) =>
  p.waitForFunction(() => { const d = [...document.querySelectorAll("[role=dialog]")].at(-1); return !!d && !d.querySelector("[aria-busy], .animate-pulse") && d.innerText.length > 60; }, null, { timeout: 25000 }).catch(() => {});
const words = (p) =>
  p.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent.replace(/\s+/g, " ").trim();
      const el = n.parentElement;
      if (!t || !el || el.closest("[aria-hidden=true],.sr-only") || (el.checkVisibility && !el.checkVisibility())) continue;
      const b = el.getBoundingClientRect();
      if (b.width && b.height && b.bottom > 0 && b.top < innerHeight) out.push(t);
    }
    return out.join(" · ");
  });
const buttons = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll("button, a, [role=button]")]
      .filter((e) => e.checkVisibility && e.checkVisibility())
      .map((e) => `${(e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").slice(0, 50)} [${[...e.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.name + (a.value ? "=" + a.value.slice(0, 36) : "")).join(" ")}]`)
  );
/** The game's page a Start it opened, or a couch game of this kind by its name on the couch's games read. */
async function gamePage(p, name) {
  if (!p.url().startsWith(BASE)) await p.goto(BASE + "/home", { waitUntil: "load" });
  const r = await p.evaluate(async (couch) => (await fetch(`/api/couches/${couch}/games`)).json().catch(() => null), PRE.couch);
  const list = r?.games ?? r?.leagues ?? [];
  const g = list.find((x) => new RegExp(name, "i").test(x.name ?? ""));
  return g ? `/show/${g.seasonId}/game/${g.leagueId ?? g.id}` : null;
}

/** A take on Squares' grid: the first `n` free squares tapped, then the take saved (its Take button, when it has one). */
async function takeSquares(p, n) {
  // Each open square a button (aria-label "Row 1, column 1: open"); a tap takes it (a Take button saves them, when there is one).
  let took = 0;
  for (let i = 0; i < n; i++) {
    const cell = p.locator('[data-cell][aria-label$=": open"] >> visible=true').nth(i * 7);
    if (!(await cell.count())) break;
    if (await cell.click({ timeout: 4000 }).then(() => true, () => false)) took++;
    await settle(p, 700);
  }
  await tap(p, "text=^Take [0-9]|^Save", 3000);
  await settle(p, 1500);
  return took;
}

/** Pick a few's three: the rings of the visible rows at `at` tapped (a row itself opens the player), then the sheet's save. */
async function pickRows(p, at) {
  let n = 0;
  // With nothing to rank by yet (before tip-off, or numbers held), the players sit folded under "Everyone else in this game".
  if (!(await p.locator("[data-ring] >> visible=true").count())) await tap(p, "[data-pick-rest]", 1200);
  for (const i of at) {
    const row = p.locator("[data-ring] >> visible=true").nth(i);
    if (!(await row.count())) break;
    await row.scrollIntoViewIfNeeded().catch(() => {});
    if (await row.click({ timeout: 4000 }).then(() => true, () => false)) n++;
    await settle(p, 700);
  }
  await tap(p, "[data-sheet-save]", 3000);
  return n;
}
const onGame = async (p, name, then) => { const g = await gamePage(p, name); return g ? (await goto(p, g), then ? then() : true) : false; };

/** Join a couch game from Home's Games sheet: its row by name (a "join" row), tapped; the sheet's answer shot. */
async function joinFromSheet(p, name) {
  await goto(p, "/home");
  if (!(await tap(p, "[data-top-start]", 500))) return false;
  await sheetReady(p);
  const row = p.locator("[data-play-game] >> visible=true").filter({ hasText: new RegExp(name, "i") }).first();
  if (!(await row.count())) return "no row";
  await row.click({ timeout: 5000 }).catch(() => {});
  await settle(p, 5000);
  return true;
}

/** Join a game by its invite link (/join/<code>: what the maker's Invite shares), the code read from the local database. */
async function joinByLink(p, name) {
  const { Pool } = require("pg");
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const { rows } = await db.query(`SELECT join_code FROM leagues WHERE deleted_at IS NULL AND name ~* $1 AND created_by = (SELECT id FROM "user" WHERE username = $2) ORDER BY created_at DESC LIMIT 1`, [name, PRE.people.alex]);
  await db.end();
  if (!rows[0]) return "no game";
  await goto(p, `/join/${rows[0].join_code}`);
  // The invite page lists the couch's games, each with its Join (opening the join sheet); the sheet's own Join seats you.
  // The row's title says the kind in any sport's words (Football squares, Basketball squares, Game-night draft, Pick a few).
  const title = { squares: "squares", draft: "draft", few: "pick a few", over: "over", "pick.?em|week": "pick" }[name] ?? name;
  const lower = "translate(normalize-space(text()),'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')";
  const open = p.locator(`xpath=//*[contains(${lower},"${title}")]/following::*[@data-join-button][1]`);
  if (!(await open.count())) return `no ${title} row`;
  await open.click({ timeout: 5000 });
  await settle(p, 2500);
  return tap(p, "[data-start=join]", 5000);
}

/** The draft room of the couch's draft game (/show/<season>/draft?game=<league>). */
async function draftRoom(p) {
  const g = await gamePage(p, "draft");
  if (!g) return false;
  const [, season, league] = g.match(/^\/show\/([^/]+)\/game\/([^/?]+)/) ?? [];
  return goto(p, `/show/${season}/draft?game=${league}`);
}

const STEPS = {
  before: {
    alex: [
      ["matchup", (p) => goto(p, MATCHUP)],
      ["pick-home", (p) => tap(p, `[data-matchup-pick="${home.id}"]`, 3000)],
      ["take-back", (p) => tap(p, "text=^Take back$", 3000)],
      ["pick-away", (p) => tap(p, `[data-matchup-pick="${away.id}"]`, 3000)],
      ["total-yes", async (p) => (await p.locator("[data-ask-answer=over]").first().scrollIntoViewIfNeeded().catch(() => {}), tap(p, "[data-ask-answer=over]", 3000))],
      ["start-sheet", async (p) => (await goto(p, MATCHUP), (await tap(p, "[data-more-ways]", 1500)) && (await tap(p, "[data-matchup-start]", 500)) ? sheetReady(p) : false)],
      ["squares-setup", (p) => tap(p, "[data-gallery-base=sp-squares]", 3000)],
      ["squares-made", (p) => tap(p, "[data-gallery-start]", 6000)],
      ["squares-taken", async (p) => { const g = await gamePage(p, "squares"); return g ? (await goto(p, g), takeSquares(p, 6)) : false; }],
      ["draft-setup", async (p) => (await goto(p, MATCHUP), (await tap(p, "[data-more-ways]", 1500)) && (await tap(p, "[data-matchup-start]", 500)) ? (await sheetReady(p), tap(p, "[data-gallery-base=sp-game-draft]", 3000)) : false)],
      ["draft-made", (p) => tap(p, "[data-gallery-start]", 6000)],
      // Pick a few isn't on the game's own short list: Every kind of game, then its tile.
      ["few-setup", async (p) => (await goto(p, MATCHUP), (await tap(p, "[data-more-ways]", 1500)) && (await tap(p, "[data-matchup-start]", 500)) ? (await sheetReady(p), (await tap(p, "[data-gallery-base=sp-pick-a-few]", 3000)) || ((await tap(p, "[data-gallery-every]", 2500)) && tap(p, "[data-gallery-tile=sp-pick-a-few]", 3000))) : false)],
      ["few-made", (p) => tap(p, "[data-gallery-start]", 6000)],
      ["few-page", async (p) => { const g = await gamePage(p, "few"); return g ? goto(p, g) : false; }],
      // The over/under as Start a game makes it (its Total points tile, the line it offers), Over.
      ["total-setup", async (p) => (await goto(p, MATCHUP), (await tap(p, "[data-more-ways]", 1500)) && (await tap(p, "[data-matchup-start]", 500)) ? (await sheetReady(p), tap(p, "[data-gallery-base=make-ou-score]", 3000)) : false)],
      ["total-made", (p) => tap(p, "[data-gallery-start]", 6000)],
      ["total-over", (p) => onGame(p, "over", () => tap(p, "[data-sport-pick=over]", 3000))],
      ["few-pick", (p) => onGame(p, "few", () => pickRows(p, [0, 2, 4]))],
      // The week's Pick'em, where the slate still has games to come: This week, its Pick'em tile, Start it.
      ["pickem-setup", async (p) => (await goto(p, MATCHUP), (await tap(p, "[data-more-ways]", 1500)) && (await tap(p, "[data-matchup-start]", 500)) ? (await sheetReady(p), await tap(p, "[data-gallery-chip=week]", 2500), (await tap(p, "[data-gallery-base=sp-pickem]", 3000)) || ((await tap(p, "[data-gallery-every]", 2500)) && tap(p, "[data-gallery-tile=sp-pickem]", 3000))) : false)],
      ["pickem-made", (p) => tap(p, "[data-gallery-start]", 6000)],
      ["pickem-likely", (p) => onGame(p, "pick.?em|week", () => tap(p, "text=Pick the likely winners", 3000))],
    ],
    sam: [
      ["matchup", (p) => goto(p, MATCHUP)],
      ["pick-home", (p) => tap(p, `[data-matchup-pick="${home.id}"]`, 3000)],
      // Home's Games sheet's row says "1 playing · join", but it opens the game's page, which has no way in for a sports game (the
      // live test's finding: the show pages' Join tab isn't on them), so this shoots that, then joins by the game's invite link.
      ["squares-sheet", (p) => joinFromSheet(p, "Squares")],
      ["squares-join", (p) => joinByLink(p, "squares")],
      ["squares-taken", async (p) => { const g = await gamePage(p, "squares"); return g ? (await goto(p, g), takeSquares(p, 6)) : false; }],
      ["draft-join", (p) => joinByLink(p, "draft")],
      ["total-join", (p) => joinByLink(p, "over")],
      ["total-under", (p) => onGame(p, "over", () => tap(p, "[data-sport-pick=under]", 3000))],
      ["few-join", (p) => joinByLink(p, "few")],
      ["few-pick", (p) => onGame(p, "few", () => pickRows(p, [1, 3, 5]))],
      ["pickem-join", (p) => joinByLink(p, "pick.?em|week")],
      ["pickem-likely", (p) => onGame(p, "pick.?em|week", () => tap(p, "text=Pick the likely winners", 3000))],
      ["ask-under", async (p) => (await goto(p, MATCHUP), await p.locator("[data-ask-answer=under]").first().scrollIntoViewIfNeeded().catch(() => {}), tap(p, "[data-ask-answer=under]", 3000))],
    ],
  },
  draft: {
    alex: [
      ["draft-page", async (p) => { const g = await gamePage(p, "draft"); return g ? goto(p, g) : false; }],
      ["draft-room", (p) => tap(p, "text=Start the draft", 5000)],
      ["draft-start", async (p) => (p.url().includes("/draft?") || (await draftRoom(p)), tap(p, "[data-draft-start]", 5000))],
      ["draft-open", async (p) => (p.url().includes("/draft?") || (await draftRoom(p)), tap(p, "[data-open-row]", 2500))],
      ["draft-pick", (p) => tap(p, "text=^Draft [A-Z]", 5000)],
    ],
    // sam's turn (a snake: alex 1st, sam 2nd and 3rd): the room from the game's page, the first player left, Draft. The rest left
    // undrafted, so the faked kickoff closes the draft partway (rule 2 for a draft).
    sam: [
      ["draft-room", (p) => draftRoom(p)],
      ["draft-open", (p) => tap(p, "[data-open-row]", 2500)],
      ["draft-pick", (p) => tap(p, "text=^Draft [A-Z]", 5000)],
    ],
  },
  after: {
    alex: [
      ["matchup", (p) => goto(p, MATCHUP)],
      ["late-pick", (p) => tap(p, `[data-matchup-pick="${home.id}"]`, 3000)],
      ["squares-late", async (p) => { const g = await gamePage(p, "Squares"); return g ? (await goto(p, g), takeSquares(p, 1)) : false; }],
      ["draft-late", async (p) => { const g = await gamePage(p, "draft"); return g ? goto(p, g) : false; }],
      // A pick in the draft room itself, as alex's turn stood at tip-off (the room's first open player, Draft).
      ["draft-room-late", (p) => draftRoom(p)],
      ["draft-open-late", (p) => tap(p, "[data-open-row]", 2500)],
      ["draft-pick-late", (p) => tap(p, "text=^Draft [A-Z]", 5000)],
      ["squares-drawn", async (p) => { const g = await gamePage(p, "Squares"); return g ? goto(p, g) : false; }],
    ],
    sam: [
      ["matchup", (p) => goto(p, MATCHUP)],
      ["total-none", async (p) => (await p.locator("[data-ask-answer=over]").first().scrollIntoViewIfNeeded().catch(() => {}), settle(p, 800))],
      ["late-pick", (p) => tap(p, `[data-matchup-pick="${away.id}"]`, 3000)],
      // A question still drawn as buttons while the provider says "pre" past the stored start: what its tap answers.
      ["half-late", async (p) => { const b = p.locator(`[data-ask-answer="${home.id}"]`).last(); await b.scrollIntoViewIfNeeded().catch(() => {}); return b.click({ timeout: 4000 }).then(() => settle(p, 1200).then(() => true), () => false); }],
      ["squares-late", async (p) => { const g = await gamePage(p, "Squares"); return g ? (await goto(p, g), takeSquares(p, 1)) : false; }],
      ["squares-drawn", async (p) => { const g = await gamePage(p, "Squares"); return g ? goto(p, g) : false; }],
    ],
  },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const record = fs.existsSync(path.join(OUT, "steps.json")) ? JSON.parse(fs.readFileSync(path.join(OUT, "steps.json"), "utf8")) : {};
  for (const [who, steps] of Object.entries(STEPS[PHASE] ?? {})) {
    if (ONLY && ONLY !== who) continue;
    const { page: p, close } = await open({ user: PRE.people[who], pass: PRE.password, width: 390, height: 844 });
    await p.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none!important}" }))));
    try {
      let n = 0;
      const only = arg("steps", "").split(",").filter(Boolean);
      for (const [name, go] of steps) {
        n++;
        if (only.length && !only.includes(name)) continue;
        const r = await Promise.resolve().then(() => go(p)).catch((e) => `error: ${e.message.split("\n")[0]}`);
        const file = `${who}-${String(n).padStart(2, "0")}-${name}`;
        await p.screenshot({ path: path.join(OUT, `${file}.png`) });
        record[file] = { result: r === undefined ? true : r, url: p.url().replace(BASE, ""), words: await words(p), buttons: await buttons(p) };
        console.log(`${file}: ${JSON.stringify(record[file].result)} ${record[file].url} :: ${record[file].words.slice(0, 220)}`);
      }
    } finally {
      await close();
    }
  }
  fs.writeFileSync(path.join(OUT, "steps.json"), JSON.stringify(record, null, 1));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
