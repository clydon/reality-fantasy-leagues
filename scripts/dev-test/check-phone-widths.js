/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check: the app's pages on phones of every width (new.css, --nd-col: a page is as wide as its phone; the user, 2026-12-24, of a dark strip down each
// side of theirs, 412 wide). Each screen is opened at 390 and at each other width, what's in it is matched by where it stands in the page, and it fails on:
//   the page, the tab bar, a page's foot, a sheet or a toast that isn't the phone's own width
//   anything that filled its room at 390 and stops short of it now (inside a sideways row it may)
//   something wider than the phone, or cut by its edge, that wasn't at 390
//   a picture pulled out of its shape, words over words that weren't at 390, a line of words past 80 letters
// And it names, to look at, each wide block with a width of its own that kept it while the page grew: most mean to.
//
//   BASE=http://127.0.0.1:3147 node scripts/dev-test/check-phone-widths.js [--world=couch|league|<a file: module.exports = async (pool) => ({ user, pass, screens, down })>]
//        [--user=zt_hi_alex --pages=home,games [--follow=2]] [--clock=<the world's clock.json>] [--widths=412,440,393] [--only=<words of a screen>]
//        [--shots=<dir>] [--keep] [--list] [--max-minutes=12]
//
// `couch` (the one it takes unless told): new-fixture.js's couch and draft-fixture.js's, put up and taken down, with an admin of its own for the desk. `league`:
// the couch that's up on league-looks-world.js or friend-week-world.js, its league's pages. `--pages`: any pages of a world that's up; `--follow`: and every
// page those link to, so many of a kind (/show/*/games is one kind), and Home on each show in its row. A screen is [name, who, address, what to do there].
// Pages from the source (page-here.js) will do. zt_ people only, a local database only. Exit 1 on a finding. It always ends: a screen has a minute and a half,
// the whole of it --max-minutes, and no browser that's been left open keeps it (one whose sign-in failed held a turn for an hour, 2026-12-24).
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open, onScreen, BASE } = require("./browser");
const { overlapsDown } = require("./overlaps");

const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [WIDTHS, ONLY, SHOTS, PASS] = [arg("widths", "412,440,393").split(",").map(Number), arg("only") && new RegExp(arg("only"), "i"), arg("shots"), arg("pass", "zt-pass-12345")];
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
/** What a sheet, a pushed page or the page itself is measured against. */
const FROM = 390;

let failed = 0;
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** What it comes to, or an error once `ms` are up. */
const within = (ms, p) => Promise.race([p, pause(ms).then(() => { throw new Error(`took more than ${Math.round(ms / 1000)} s`); })]);
const ends = Date.now() + Number(arg("max-minutes", "12")) * 60_000;

/** In the page: every box in it, by where it stands, with the room it's in. */
const BOXES = () => {
  const W = document.documentElement.clientWidth;
  const out = [];
  const px = (v) => parseFloat(v) || 0;
  const said = (el) => (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
  const what = (el) => {
    const data = el.closest("[data-part],[data-tile],section,[role=dialog],[class]");
    const names = [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.name).slice(0, 2).join(" ");
    return `${el.tagName.toLowerCase()}${names ? ` [${names}]` : ""} "${said(el)}" .${(el.getAttribute("class") || data?.getAttribute("class") || "").split(/\s+/).slice(0, 7).join(".")}`;
  };
  const walk = (el, at, row, cut) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName)) return;
    const r = el.getBoundingClientRect();
    const up = el.parentElement;
    const [us, ur] = [getComputedStyle(up), up.getBoundingClientRect()];
    const room = [ur.left + px(us.borderLeftWidth) + px(us.paddingLeft), ur.right - px(us.borderRightWidth) - px(us.paddingRight)];
    const hides = cs.overflowX !== "visible";
    const slides = /auto|scroll/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1;
    // (Nothing to see of it, or the last little bit of something: a hairline, a spacer.)
    // (As wide as what it says: a word, or a thing in a line of them that isn't told to grow, or one under another that isn't told to stretch.)
    const [flex, column, side] = [/flex/.test(us.display), us.flexDirection.startsWith("column"), cs.alignSelf === "auto" ? us.alignItems : cs.alignSelf];
    const own = cs.display.startsWith("inline") || (flex && !/%/.test(el.style?.width ?? "") && (column ? !/normal|stretch/.test(side) : cs.flexGrow === "0"));
    if (r.width > 0.5 && r.height > 0.5) out.push({ own, at, tag: el.tagName, what: what(el), l: r.left, r: r.right, w: r.width, h: r.height, room, row, cut, quiet: !!el.closest("[aria-hidden=true]"), set: /(^|\s)(max-)?(w|size|basis)-\[?[1-9]/.test(el.getAttribute("class") || "") || !!el.style?.width || /^(svg|img|canvas|video)$/i.test(el.tagName) });
    if (el.tagName.toLowerCase() === "svg") return;
    [...el.children].forEach((c, k) => walk(c, `${at}/${c.tagName}${k}`, row || slides, hides ? [Math.max(cut[0], r.left), Math.min(cut[1], r.right)] : cut));
  };
  for (const [k, el] of [...document.body.children].entries()) walk(el, `${el.tagName}${k}`, false, [-1e6, 1e6]);
  // (Not a page that's waiting past the edge for its turn.)
  const fixed = [...document.querySelectorAll(".nd, .nd-fixed-x")].map((e) => [e, e.getBoundingClientRect()]).filter(([e, r]) => e.checkVisibility() && r.height > 1 && r.left < W - 1 && r.right > 1).map(([e, r]) => ({ what: what(e), l: r.left, r: r.right }));
  const pulled = [...document.images]
    .filter((i) => i.complete && i.naturalWidth > 1 && i.checkVisibility() && getComputedStyle(i).objectFit === "fill")
    .map((i) => ({ what: what(i), by: i.offsetWidth / Math.max(1, i.offsetHeight) / (i.naturalWidth / i.naturalHeight) }))
    .filter((i) => Math.abs(i.by - 1) > 0.03);
  const long = [];
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    const n = words.currentNode;
    if (n.textContent.trim().length < 80 || !n.parentElement.checkVisibility()) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const tops = new Set([...range.getClientRects()].map((x) => Math.round(x.top)));
    if (tops.size && n.textContent.trim().length / tops.size > 80) long.push(`"${n.textContent.trim().slice(0, 60)}…", ${Math.round(n.textContent.trim().length / tops.size)} a line`);
  }
  return { W, over: document.documentElement.scrollWidth - W, boxes: out, fixed, pulled, long };
};

/** What's changed for the worse from `a` (at 390) to `b`. */
function worse(a, b) {
  const was = new Map(a.boxes.map((x) => [x.at, x]));
  const [short, kept, out] = [[], [], []];
  const near = (p, q) => Math.abs(p - q) < 1.5;
  const under = (list, at) => list.some((x) => at.startsWith(`${x.at}/`));
  for (const x of b.boxes) {
    const o = was.get(x.at);
    if (!o || o.tag !== x.tag || x.row) continue;
    const [fills, filled] = [near(x.l, x.room[0]) && near(x.r, x.room[1]), near(o.l, o.room[0]) && near(o.r, o.room[1])];
    const roomGrew = x.room[1] - x.room[0] - (o.room[1] - o.room[0]);
    if (filled && !fills && roomGrew > 1.5 && o.w > 60 && (!x.own || x.set)) {
      if (!under(short, x.at)) short.push({ at: x.at, say: `${x.what}: ${Math.round(x.room[1] - x.room[0] - x.w)} px short of its room (${Math.round(x.w)} of ${Math.round(x.room[1] - x.room[0])})` });
    } else if (!fills && x.set && Math.abs(x.w - o.w) < 0.6 && o.w >= 200 && x.w <= b.W && roomGrew > 1.5 && !x.quiet) {
      if (!under(kept, x.at) && !under(short, x.at)) kept.push({ at: x.at, say: `${x.what}: still ${Math.round(x.w)} wide` });
    }
    // Past the phone's edge, where nothing cuts it any nearer than that, and not so before.
    const past = (y, W) => Math.max(0, Math.min(y.r, y.cut[1]) - W, -Math.max(y.l, y.cut[0]));
    if (past(x, b.W) > past(o, a.W) + 1.5 && !x.quiet && !under(out, x.at)) out.push({ at: x.at, say: `${x.what}: ${Math.round(past(x, b.W))} px past the edge` });
  }
  return { short, kept, out };
}

/** new-fixture.js's couch, draft-fixture.js's, and an admin: every page it has, and the sheets that open from them. */
async function couchWorld(pool) {
  const [fixture, draft] = [require("./new-fixture"), require("./draft-fixture")];
  const fx = await fixture.up(pool);
  const dfx = await draft.up(pool);
  await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'`);
  const DESK = "zt_nd_desk";
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  await pool.query(`DELETE FROM "user" WHERE username = $1`, [DESK]);
  await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, 'admin', now(), now())`, [id, DESK, `${DESK}@example.invalid`]);
  const hash = (await pool.query(`SELECT a.password FROM account a JOIN "user" u ON u.id = a."userId" WHERE u.username = $1 AND a."providerId" = 'credential'`, [fixture.username("alex")])).rows[0].password;
  await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, hash]);
  const [show, other] = [`/show/${fx.seasonId}`, `/show/${fx.traitorsSeasonId}`];
  const game = (k) => `${show}/game/${fx.leagues[k]}`;
  const tap = (sel) => async (pg) => {
    await pg.locator(sel).first().click({ timeout: 8000 });
    await pg.waitForTimeout(900);
  };
  const signedIn = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD, keep: true });
  const { code } = (await signedIn.call("GET", `/api/couches/${fx.couchId}/invite`)).body;
  return {
    pass: fixture.PASSWORD,
    users: { nobody: null, "dr-alex": draft.username("alex"), desk: DESK, ...Object.fromEntries(["alex", "riley", "jordan", "sam", "casey"].map((w) => [w, fixture.username(w)])) },
    down: async () => {
      await draft.down(pool);
      await fixture.down(pool);
    },
    screens: [
      ["signing in", "nobody", "/signin"],
      ["first run, what you watch", "nobody", "/start/1"],
      ["first run, an account", "nobody", "/start/2"],
      ["an invite", "nobody", `/join/${code}`],
      ["about", "nobody", "/about"],
      ["terms", "nobody", "/terms"],
      ["home", "alex", "/home"],
      ["home, Add a show", "alex", "/home", async (pg) => { await pg.evaluate(() => document.querySelector("[data-add-show-poster]").click()); await pg.waitForTimeout(1200); }],
      ["home, the bell", "alex", "/home", tap("[data-bell]")],
      ...["rankings", "numbers", "trophies", "previously", "guide"].map((p) => [`home, ${p}`, "alex", `/home?page=${p}`]),
      ["games", "alex", "/games"],
      ["show, Tonight", "alex", `${show}/tonight`],
      ["show, Games", "alex", `${show}/games`],
      ["show, Episodes", "alex", `${show}/episodes`],
      ["show, Cast", "alex", `${show}/cast`],
      ["show, Chat", "alex", `${show}/chat`],
      ["show, an episode", "alex", `${show}/episodes?page=ep4`],
      ["show, the stats table", "alex", `${show}/cast/table`],
      ["show, somebody in the cast", "alex", `${show}/cast`, tap("[data-tab=cast] button:has(img), [data-cast-card], [data-castaway]")],
      ["show, a move's sheet", "alex", `${show}/games`, tap('[data-your-move="lineup"], [data-card-move="due"]')],
      ["show, watch along", "alex", `${show}/tonight?page=watch&ep=6`],
      ["a watched show, Tonight", "riley", `${other}/tonight`],
      ["a watch along, on", "jordan", `${show}/tonight?page=watch&ep=5`, async (pg) => { await pg.locator("button", { hasText: /^Start with your TV|^Watch it again|^Start/ }).first().click({ timeout: 8000 }); await pg.waitForTimeout(2500); }],
      ["a reveal", "sam", `${show}/tonight?page=reveal&ep=4&watched=1`, (pg) => pg.waitForTimeout(3000)],
      ["a reveal, further on", "sam", `${show}/tonight?page=reveal&ep=4&watched=1`, async (pg) => { for (let k = 0; k < 3; k++) { await pg.waitForTimeout(1500); await pg.touchscreen.tap(300, 500); } await pg.waitForTimeout(2500); }],
      ["game, a lineup", "alex", game("lineup")],
      ["game, a pool", "alex", game("pool")],
      ["game, Outlast", "alex", game("outlast")],
      ["scoring", "alex", `${show}/scoring`],
      ["a game's scoring", "alex", `${game("lineup")}?page=scoring&game=${fx.leagues.lineup}`],
      ["waivers", "alex", `${show}/waivers`],
      ["games you run", "alex", `${show}/backstage`],
      ["a game you run", "alex", `${show}/backstage?page=game-settings&game=${fx.leagues.lineup}`],
      ["results", "alex", `${show}/backstage/results`],
      ["recent changes", "alex", `${show}/backstage/history`],
      ["making a game", "alex", `${show}/games?page=make`],
      ["start a game", "alex", `${show}/games`, tap("[data-start-game], button:has-text('Start a game')")],
      ["draft room", "dr-alex", `/show/${dfx.seasonId}/draft`],
      ["blind draft", "dr-alex", `/show/${dfx.seasonId}/blind`],
      ["a toast", "dr-alex", `/show/${dfx.seasonId}/blind`, async (pg) => { await pg.locator("[data-tile]:not([disabled])").first().click(); await pg.locator("[role=status] [data-toast=quiet]").waitFor({ timeout: 8000 }); await pg.waitForTimeout(600); }],
      ["settings", "alex", "/settings"],
      ...["notifications", "privacy", "yours", "account", "help", "record"].map((p) => [`settings, ${p}`, "alex", `/settings?page=${p}`]),
      ["desk", "desk", "/desk"],
      ["desk, Find", "desk", "/desk/find"],
      ["desk, Settings", "desk", "/desk/settings"],
      ["desk, the library", "desk", "/desk/library"],
      ["desk, people", "desk", "/desk/people"],
      ["desk, a season", "desk", `/desk/season/${fx.seasonId}`],
      ["desk, a season's cast", "desk", `/desk/season/${fx.seasonId}/cast`],
    ],
  };
}

/** The leagues' pages, on the couch that's up. */
async function leagueWorld() {
  const pages = arg("leagues", "football/nfl").split(",").flatMap((l) => ["schedule", "games", "standings", "players", "chat"].map((t) => [`${l.split("/")[1]}, ${t}`, "alex", t === "standings" ? `/league/${l}/schedule?view=standings` : `/league/${l}/${t}`]));
  const game = arg("event") ? [["a matchup", "alex", `/league/${arg("leagues", "football/nfl").split(",")[0]}/game/${arg("event")}`]] : [];
  return { users: { alex: arg("user", "zt_nd_alex") }, screens: [...pages, ...game] };
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  // (Git Bash makes a folder of a word that begins with a slash: home,games will do.)
  const pages = arg("pages").split(",").filter(Boolean).map((p) => (p.startsWith("/") ? p : `/${p}`));
  const world = pages.length ? { users: { me: arg("user") }, screens: pages.map((p) => [p, "me", p]) } : arg("world", "couch") === "couch" ? await couchWorld(pool) : arg("world") === "league" ? await leagueWorld() : await require(path.resolve(arg("world")))(pool);
  const phones = new Map();
  const phone = async (who, width) => {
    const key = `${who} ${width}`;
    if (!phones.has(key)) {
      // One person's phones at a time.
      for (const [k, b] of phones) {
        if (k.startsWith(`${who} `)) continue;
        await b.close();
        phones.delete(k);
      }
      const b = await open({ user: world.users[who] ?? undefined, pass: world.pass ?? PASS, width, height: 892, motion: "reduce", keep: true });
      onScreen(b.page);
      if (arg("clock")) await b.page.context().addInitScript(require("./league-looks-world").clockScript(arg("clock")));
      phones.set(key, b);
    }
    return phones.get(key);
  };
  const settled = async (b) => {
    await b.page.locator(".nd").first().waitFor({ timeout: 60000 });
    await b.quiet();
    await b.page.waitForFunction(() => !document.querySelector("[aria-busy=true]") && !document.querySelector(".animate-pulse"), null, { timeout: 12000 }).catch(() => {});
    await b.page.waitForTimeout(700);
  };
  const shot = async (b, name, w) => SHOTS && (fs.mkdirSync(SHOTS, { recursive: true }), await b.page.screenshot({ path: path.join(SHOTS, `${name.replace(/^\//, "").replace(/[^\w-]+/g, "-")}-${w}.png`) }));
  try {
    const screens = world.screens.filter(([name]) => !ONLY || ONLY.test(name));
    if (args.includes("--list")) return void console.log(screens.map(([n, w, u]) => `${n}  (${w})  ${u}`).join("\n"));
    const [FOLLOW, kinds] = [Number(arg("follow", "0")), new Map()];
    const kindOf = (u) => u.replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\b\d{3,}\b/g, "*");
    for (const [, , u] of screens) kinds.set(kindOf(u), (kinds.get(kindOf(u)) ?? 0) + 1);
    /** One screen, at every width: what's wrong with it, and what's only to look at. */
    const at = async ([name, who, address, then], found, look) => {
      const seen = {};
      for (const w of [FROM, WIDTHS[0]]) {
        const b = await phone(who, w);
        await b.page.setViewportSize({ width: w, height: 892 });
        await b.page.goto(BASE + address, { waitUntil: "load", timeout: 120000 });
        await settled(b);
        if (then) await then(b.page).then(b.quiet);
        await b.page.waitForTimeout(300);
        seen[w] = { ...(await b.page.evaluate(BOXES)), words: await overlapsDown(b.page, 892).catch(() => []) };
        await b.page.evaluate(() => scrollTo(0, 0));
        if (w !== FROM) await shot(b, name, w);
      }
      // The other widths from the same page: turned to them, as a fold or a window is.
      const b = await phone(who, WIDTHS[0]);
      if (FOLLOW) {
        const links = await b.page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => new URL(a.href)).filter((u) => u.origin === location.origin && !u.hash).map((u) => u.pathname + u.search));
        for (const u of new Set(links)) {
          const k = kindOf(u);
          if ((kinds.get(k) ?? 0) >= FOLLOW || /^\/(api|front|play|r)\b/.test(u)) continue;
          kinds.set(k, (kinds.get(k) ?? 0) + 1);
          screens.push([kinds.get(k) > 1 ? `${k} ${kinds.get(k)}` : k, who, u]);
        }
        const tiles = address === "/home" && !then ? await b.page.locator('[data-row] [data-tile]:not([aria-current]):not([data-tile="finished"])').evaluateAll((l) => l.map((e) => e.dataset.tile)) : [];
        for (const t of tiles) screens.push([`home, on ${screens.length}`, who, "/home", async (pg) => { await pg.evaluate((t) => document.querySelector(`[data-tile="${CSS.escape(t)}"]`).click(), t); await pg.waitForTimeout(1300); }]);
      }
      for (const w of WIDTHS.slice(1)) {
        await b.page.setViewportSize({ width: w, height: 892 });
        await b.page.waitForTimeout(500);
        seen[w] = await b.page.evaluate(BOXES);
        await shot(b, name, w);
      }
      for (const w of WIDTHS) {
        const [s, was] = [seen[w], seen[FROM]];
        const said = [];
        if (s.over > 0) said.push(`the page is ${s.over} px wider than the phone`);
        for (const x of s.fixed) if (Math.abs(x.l) > 1 || Math.abs(x.r - s.W) > 1) said.push(`not the phone's width: ${x.what} (${Math.round(x.l)} to ${Math.round(x.r)} of ${s.W})`);
        const { short, kept, out } = worse(was, s);
        said.push(...out.map((x) => `past the edge: ${x.say}`), ...s.pulled.filter((x) => !was.pulled.some((o) => o.what === x.what)).map((x) => `out of its shape: ${x.what} (${x.by.toFixed(2)})`), ...s.long.map((x) => `a long line: ${x}`));
        said.push(...short.map((x) => `stops short: ${x.say}`));
        for (const x of kept) look.add(x.say);
        if (s.words) said.push(...s.words.filter(([p, q]) => !(was.words ?? []).some(([c, d]) => c === p && d === q)).map(([p, q]) => `words over words: "${p}" and "${q}"`));
        if (said.length) found.push(`  at ${w}`, ...[...new Set(said)].slice(0, 14).map((x) => `    ${x}`));
      }
    };
    for (const screen of screens) {
      const [name, , address] = screen;
      const [found, look] = [[], new Set()];
      if (Date.now() > ends) {
        console.log(`FAIL  out of time before ${name} and what's after it`);
        failed++;
        break;
      }
      try {
        await within(90_000, at(screen, found, look));
      } catch (e) {
        found.push(`  didn't get there: ${String(e).split("\n")[0].slice(0, 220)}`);
        // (Its phones are left as they were: the next screen has new ones.)
        for (const [k, b] of phones) {
          await within(8000, b.close()).catch(() => {});
          phones.delete(k);
        }
      }
      console.log(`${found.length ? "FAIL" : "PASS"}  ${name}${name === address ? "" : `  (${kindOf(address)})`}`);
      if (found.length) console.log(found.join("\n"));
      for (const x of [...look].slice(0, 6)) console.log(`  look: ${x}`);
      failed += found.length ? 1 : 0;
    }
  } finally {
    for (const b of phones.values()) await within(8000, b.close()).catch(() => {});
    if (world.down && !args.includes("--keep")) await within(60_000, world.down()).catch((e) => console.error(String(e)));
    await within(5000, pool.end()).catch(() => {});
  }
  console.log(failed ? `\n${failed} with something to look at` : "\nall passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
