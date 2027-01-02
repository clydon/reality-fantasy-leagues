// Dev-only: a ballot's pages on a real server (src/new/show/ballot), walked as somebody would use them, with a picture of each and what's wrong on it: words over words, anything cut or off the edge,
// buttons too small to touch, a page error, anything the server failed at. And whether anything a phone is sent says who was likely before that award's been uncovered there (--leak).
//
// Needs a server on a throwaway database with ballot-copy.js's ceremony and game in it, and a folder of the pictures its nominees have (by their own file names): nothing outside is asked for one.
//   BASE=http://localhost:3294 DB=<its address> BETTER_AUTH_SECRET=<its secret> node scripts/dev-test/ballot-pages.js --season=<id> --league=<id> --pics=<folder> --out=<folder>
//     [--width=412] [--height=760] [--tag=6] [--as=zt_bal_you] [--scenes=fill,ballot,sheets,friend,menu,start,around] and, with winners in (ballot-copy.js night, told), [--scenes=night,tell,end,covered,send,taken];
//     `night` wants some of them uncovered first (told --opened=3), or it opens them one at a time from "Don't look yet" itself. `taken`: somebody else (--by=<user>) takes back the one you're looking at
//     a game played with films (ballot-copy.js --way=hat; --films=1, where who's likely is said from the start): [--scenes=hatstart,deal,films] and with winners in, [--scenes=filmnight,filmend,after]
//     where everyone is on it: [--scenes=who --seen=<user,user> --on=<user>]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");

const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `=${d}`).split("=").slice(1).join("=");
const [season, league, out, pics, W, H, tag] = [arg("season"), arg("league"), path.resolve(arg("out")), arg("pics"), Number(arg("width", "412")), Number(arg("height", "760")), arg("tag", "ballot")];
const BASE = process.env.BASE;
const FILMS = !!arg("films");
const LIKELY = /"(likely|likelihood|draw|chance|chances|favorites?)":(?!false|null|true)/;

/** Who was likely, said of an award that's still covered here. (Beside a winner you've uncovered it's what the page is for, and so is how the favorites did once it's over for you.) */
function likelyIn(o, in_ = null, top = o) {
  if (!o || typeof o !== "object") return null;
  for (const [k, v] of Object.entries(o)) {
    if (/^(likely|likelihood|draw|chances?)$/.test(k) && v !== null && typeof v !== "boolean") return [`${k}: ${JSON.stringify(v).slice(0, 60)}`];
    if (k === "favorite" && !FILMS && typeof v === "string" && in_ !== "won") return [`favorite: ${v}`];
    if (k === "favorites" && v && typeof v === "object" && !top.ended) return ["favorites before the end"];
    const deep = likelyIn(v, Array.isArray(o) ? in_ : k, top);
    if (deep) return deep;
  }
  return null;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const db = new Client({ connectionString: process.env.DB });
  await db.connect();
  const token = crypto.randomBytes(24).toString("base64url");
  await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1,$2,$3,now() + interval '3 hours',now(),now())`, [crypto.randomUUID(), token, arg("as", "zt_bal_you")]);
  await db.end();
  const { page: first, close } = await open({ width: W, height: H, touch: true });
  const wrong = [];
  let where = "";
  let page = first;
  page.on("pageerror", (e) => wrong.push(`${where}: page error: ${e.message.slice(0, 240)}`));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|favicon/.test(m.text()) && wrong.push(`${where}: console: ${m.text().slice(0, 300)}`));
  page.on("response", async (r) => {
    if (!r.url().startsWith(BASE)) return;
    if (r.status() >= 400) wrong.push(`${where}: ${r.status()} ${r.url().replace(BASE, "").slice(0, 140)}`);
    if (/json|text\/(html|x-component)/.test(r.headers()["content-type"] ?? "")) {
      const t = await r.text().catch(() => "");
      let said = null;
      if (/json/.test(r.headers()["content-type"] ?? "")) { try { said = likelyIn(JSON.parse(t)); } catch { /* not a whole one */ } } else said = LIKELY.exec(t);
      if (said) wrong.push(`${where}: LEAK ${said[0]} in ${r.url().replace(BASE, "").slice(0, 140)}`);
    }
  });
  const have = new Map(pics ? fs.readdirSync(pics).map((f) => [f, path.join(pics, f)]) : []);
  // A picture of any size is the one there is. Anything else outside isn't asked for.
  const OUTSIDE = /^https?:\/\/(?!localhost|127\.0\.0\.1)/;
  const pictures = (route) => {
    const u = new URL(route.request().url());
    const name = path.basename(u.pathname), file = have.get(name);
    if (!file) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ path: file, headers: { "Access-Control-Allow-Origin": "*", "Content-Type": file.endsWith(".png") ? "image/png" : file.endsWith(".svg") ? "image/svg+xml" : "image/jpeg" } });
  };
  await page.route(OUTSIDE, pictures);
  const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  await page.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
  const at = `${BASE}/show/${season}/game/${league}`;
  const go = async (to) => {
    await page.goto(to, { waitUntil: "domcontentloaded", timeout: 240000 });
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  };
  const still = (ms = 900) => page.waitForTimeout(ms);
  const shot = async (name, o = {}) => {
    where = name;
    await still(o.wait);
    const inside = o.inside ?? (await page.evaluate(() => (document.querySelector("[data-sheet],[role=dialog]") ? "[role=dialog]" : document.querySelector("[data-ballot]") ? "[data-ballot]" : "body")));
    const bad = await page.evaluate((sel) => {
      const all = [...document.querySelectorAll(sel)], root = all[all.length - 1] ?? document.body, out = [];
      const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && !e.closest("[inert]"); };
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push("wider than the phone");
      for (const e of root.querySelectorAll("button,a[href],[role=button]")) {
        if (!seen(e) || e.closest("[aria-hidden=true]")) continue;
        const r = e.getBoundingClientRect();
        if ((r.width < 40 || r.height < 40) && r.top < innerHeight) out.push(`small (${Math.round(r.width)}x${Math.round(r.height)}): ${(e.getAttribute("aria-label") || e.textContent).trim().slice(0, 40)}`);
        if (r.left < -1 || r.right > innerWidth + 1) if (!e.closest(".bal-swipe,[class*=overflow-x-auto]")) out.push(`off the side: ${(e.getAttribute("aria-label") || e.textContent).trim().slice(0, 40)}`);
      }
      for (const e of root.querySelectorAll("*")) {
        if (e.children.length || !e.textContent.trim() || !seen(e)) continue;
        const s = getComputedStyle(e);
        if (e.scrollWidth > e.clientWidth + 1 && s.overflow !== "visible" && s.display !== "inline") out.push(`cut: ${e.textContent.trim().slice(0, 50)}`);
      }
      for (const i of root.querySelectorAll("img")) if (seen(i) && i.complete && !i.naturalWidth) out.push(`no picture: ${i.src.slice(-60)}`);
      return [...new Set(out)];
    }, inside);
    for (const x of await overlapsIn(page, H).catch(() => [])) bad.push(`words over words: ${typeof x === "string" ? x : JSON.stringify(x)}`.slice(0, 200));
    await page.screenshot({ path: path.join(out, `${tag}-${W}-${name}.png`) });
    console.log(`${name}${bad.length ? `\n   ${bad.slice(0, 8).join("\n   ")}` : ""}`);
  };
  const tap = (sel, o = {}) => page.locator(sel).locator("visible=true").nth(o.nth ?? 0).click({ timeout: 8000, ...o.click });
  const named = (name, o = {}) => page.getByRole("button", { name, exact: false }).locator("visible=true").nth(o.nth ?? 0).click({ timeout: 8000 });

  /** You've seen yours dealt, on this phone. */
  const saw = () => page.addInitScript((k) => localStorage.setItem(k, "1"), `gys_dealt:${league}`);
  const SCENES = {
    // Out of a hat, from its own page at Start a game.
    async hatstart() {
      await go(`${BASE}/show/${season}/games`);
      await shot("hat-games", { wait: 2500, inside: "body" });
      // Every kind there is, down the page; and it's found by its name.
      await page.screenshot({ path: path.join(out, `${tag}-${W}-hat-games-all.png`), fullPage: true });
      console.log(`kinds: ${(await page.locator("[data-kind]").evaluateAll((l) => l.map((e) => e.dataset.kind))).join(", ")}`);
      await page.locator("[data-find]").first().fill("hat");
      await shot("hat-find", { wait: 900, inside: "body" });
      await tap("[data-kind=films-hat]");
      await page.locator("[data-one-page=films-hat]").waitFor({ timeout: 60000 });
      await shot("hat-start", { wait: 2500 });
    },
    // Dealt: the page with the one button (--wait=1: dealt already, by somebody else), on the way, and when they're down.
    async deal() {
      await go(at);
      await page.locator("[data-at=hat],[data-at=dealing]").first().waitFor({ timeout: 60000 });
      if (await page.locator("[data-deal]").count()) { await shot("hat", { wait: 1800 }); await tap("[data-deal]"); }
      await page.locator("[data-at=dealing] [data-cell]").first().waitFor({ timeout: 20000 });
      for (const [i, ms] of [700, 1500, 1800].entries()) { await page.waitForTimeout(ms); await page.screenshot({ path: path.join(out, `${tag}-${W}-dealing-${i + 1}.png`) }); }
      await page.locator("[data-at=dealt]").waitFor({ timeout: 20000 });
      await shot("dealt", { wait: 900 });
      await tap("[data-at=dealt] button");
      await page.locator("[data-hand],[data-table]").first().waitFor();
      await shot("films", { wait: 1200 });
    },
    // Everything on your page, and what each thing on it opens.
    async films() {
      await saw();
      await go(at);
      await page.locator("[data-hand]").waitFor({ timeout: 60000 });
      await shot("films", { wait: 1800 });
      await named("By award");
      await shot("films-awards", { wait: 900 });
      await tap("[data-award]", { nth: 1 });
      await page.locator("[data-award-page]").waitFor();
      await shot("films-award", { wait: 1100 });
      await tap("[data-nominee]");
      await page.locator("[data-film-page]").waitFor();
      await shot("films-card-from-award", { wait: 1500 });
      await named("Close");
      await page.locator("[data-award-page]").waitFor();
      await page.goBack();
      await page.locator("[data-paper]").waitFor();
      await still(500);
      await named("Everybody");
      await shot("films-all", { wait: 900 });
      await named("Your", { nth: 0 }).catch(() => {});
      await page.evaluate(() => [...document.querySelectorAll("[data-at] .grid button")][0].click());
      await page.locator("[data-hand]").waitFor();
      await tap("[data-film]");
      await page.locator("[data-film-page]").waitFor();
      await shot("film", { wait: 1600 });
      await tap("[data-along]", { nth: 2 });
      await shot("film-along", { wait: 1200 });
      await named("More");
      await shot("film-more", { wait: 1800 });
      await page.goBack();
      await named("Close");
      await page.locator("[data-hand]").waitFor();
      await still(500);
      await tap("button[data-who]");
      await page.locator("[data-at=friend]").waitFor();
      await shot("films-friend", { wait: 1200 });
      await page.evaluate(() => [...document.querySelectorAll("[data-at=friend] .grid button")][1].click());
      await shot("films-friend-theirs", { wait: 900 });
    },
    // It's on: one that's in, whose it was, your page after it, and saying one.
    async filmnight() {
      await saw();
      await go(at);
      await page.locator("[data-hand],[data-at=covered]").first().waitFor({ timeout: 60000 });
      await shot("films-night", { wait: 1800 });
      if (await page.locator("[data-at=covered]").count()) { await named("One at a time"); await page.locator("[data-at=winner]").waitFor(); await shot("films-winner-1", { wait: 2600 }); for (let i = 2; i < 7 && (await page.getByRole("button", { name: "Next one" }).count()); i++) { await named("Next one"); await shot(`films-winner-${i}`, { wait: 2600 }); } }
      await go(at);
      await page.locator("[data-hand]").waitFor({ timeout: 60000 });
      await shot("films-night-after", { wait: 1500 });
      await named("By award");
      await shot("films-night-awards", { wait: 900 });
      await tap("[data-mark=open]");
      await page.locator("[data-at=tell]").waitFor();
      await shot("films-tell", { wait: 1100 });
      if (arg("say")) { await tap("[data-nominee]"); await page.locator("[data-at=winner]").waitFor(); await shot("films-said", { wait: 2600 }); await named("That\u2019s wrong"); await page.locator("[data-at=tell]").waitFor(); }
    },
    async filmend() {
      await saw();
      await go(`${at}?b=end`);
      await page.locator("[data-at=end]").waitFor({ timeout: 60000 });
      await shot("films-end", { wait: 1800 });
      for (const [i, y] of [620, 1300, 2000].entries()) { await page.evaluate((to) => document.querySelector("[data-ballot]").scrollTo(0, to), y); await shot(`films-end-${i + 2}`, { wait: 500 }); }
    },
    // From nothing picked: the first five, one of them changed, and the stop.
    async fill() {
      await go(at);
      await page.locator("[data-award]").waitFor({ timeout: 60000 });
      await shot("first", { wait: 1800 });
      for (let i = 0; i < 5; i++) {
        await tap("[data-nominee]", { nth: (i * 2 + 1) % 5 });
        if (!i) { await page.waitForTimeout(160); await page.screenshot({ path: path.join(out, `${tag}-${W}-growing.png`) }); }
        await shot(`picked-${i + 1}`, { wait: 1900 });
        if (!i) { await tap("[data-picked] [data-nominee]", { nth: 3 }); await shot("changed", { wait: 1200 }); }
        await named(/^(Next|Done)/);
        if (i < 4) await shot(`open-${i + 2}`, { wait: 1500 });
      }
      await shot("youre-in", { wait: 1800 });
      await named(/^Keep going/);
      await shot("open-6", { wait: 1500 });
      await named(/^Skip/);
      await shot("open-7", { wait: 1500 });
      await named(/^Your ballot/);
      await shot("ballot-after-five", { wait: 1500 });
    },
    async ballot() {
      await go(at);
      await page.locator("[data-ballot] main").waitFor({ timeout: 60000 });
      await shot("ballot", { wait: 2200 });
    },
    // One from the ballot, its three sheets, and back to it.
    async sheets() {
      await go(at);
      await page.locator("[data-ballot] [data-cell],[data-ballot] main button[aria-label*=':']").first().waitFor({ timeout: 60000 });
      await tap("[data-ballot] main button[aria-label*=':']", { nth: 1 });
      await shot("from-ballot", { wait: 1600 });
      await named(/^More$/);
      await shot("more", { wait: 1300 });
      await page.goBack();
      await still(700);
      if (await page.getByRole("button", { name: /^(Trailer|Scene|Listen)$/ }).count()) { await named(/^(Trailer|Scene|Listen)$/); await shot("play", { wait: 1200 }); await page.goBack(); await still(700); }
      const every = page.locator("[data-picked] button:has(.lucide-chevron-right)").locator("visible=true");
      if (await every.count()) { await every.first().click(); await shot("everybody", { wait: 1300 }); await page.goBack(); await still(700); }
      await page.goBack();
      await shot("back-on-ballot", { wait: 1200 });
      for (const n of arg("awards", "").split(",").filter(Boolean)) { await go(`${at}?b=pick.${n}`); await shot(`award-${n.slice(0, 24)}`, { wait: 2000 }); }
    },
    // You and a friend: where you split, the whole of theirs, something said about one.
    async friend() {
      await go(`${at}?b=your-ballot`);
      await page.locator("[data-ballot] [data-who]").first().waitFor({ timeout: 60000 });
      await tap("button[data-who]", { nth: Number(arg("friend", "0")) });
      await shot("friend", { wait: 1800 });
      const say = page.getByRole("button", { name: /^Say something about/ });
      if (await say.count()) {
        await say.first().click();
        await shot("say", { wait: 1200 });
        if (arg("go")) { await page.locator("textarea").fill("Hear me out, I've seen it twice"); await page.getByRole("button", { name: "Send", exact: true }).click(); await shot("said", { wait: 1800 }); await named(/^Done/); } else await page.goBack();
        await still(700);
      }
      await page.locator("[data-at=friend]").evaluate((e) => e.parentElement.scrollTo(0, 99999));
      await shot("friend-foot", { wait: 700 });
      await page.locator("[data-at=friend]").evaluate((e) => e.parentElement.scrollTo(0, 0));
      await named(/ballot$/, { nth: 1 });
      await shot("friend-theirs", { wait: 1200 });
    },
    // It's on, with some in: the ballot, one uncovered, who deserved it, the next, and back.
    async night() {
      await go(at);
      await page.locator("[data-ballot] main").waitFor({ timeout: 60000 });
      await shot("night", { wait: 2200 });
      if (await page.locator("[data-at=covered]").count()) await named("One at a time");
      else await tap("[data-is-in]");
      await page.locator("[data-at=winner]").waitFor({ timeout: 20000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(out, `${tag}-${W}-winner-opening.png`) });
      await shot("winner", { wait: 2200 });
      await named(/^Who deserved it/);
      await shot("deserved", { wait: 1200 });
      await tap("[data-deserved]", { nth: 1 });
      await shot("deserved-said", { wait: 1400 });
      await page.goBack();
      await still(700);
      for (let i = 2; i < 2 + Number(arg("more", "3")) && (await page.getByRole("button", { name: /^Next one/ }).count()); i++) { await named(/^Next one/); await shot(`winner-${i}`, { wait: 2600 }); }
      await go(`${at}?b=your-ballot`);
      await shot("night-after", { wait: 2000 });
    },
    // Somebody here says who won one, and takes it back.
    async tell() {
      await go(`${at}?b=your-ballot`);
      await page.locator("[data-award][data-mark=open]").first().waitFor({ timeout: 60000 });
      await tap("[data-award][data-mark=open]", { nth: 1 });
      await shot("tell", { wait: 1500 });
      await named(/^It was a tie/);
      await tap("[data-nominee]");
      await shot("tell-tie", { wait: 700 });
      await named(/^Just one/);
      await tap("[data-nominee]", { nth: 1 });
      await page.locator("[data-at=winner]").waitFor({ timeout: 20000 });
      await shot("told", { wait: 2400 });
      // (Straight to "Who won?", with no other page on the way.)
      await page.evaluate(() => { const seen = (window.__ats = []); new MutationObserver(() => { const at = document.querySelector("[data-ballot] main")?.dataset.at; if (at && at !== seen.at(-1)) seen.push(at); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-at"] }); });
      await named(/^That.s wrong/);
      await page.locator("[data-at=tell]").waitFor({ timeout: 20000 });
      await shot("taken-back", { wait: 900 });
      const went = await page.evaluate(() => window.__ats);
      if (went.some((x) => x !== "winner" && x !== "tell") || went.at(-1) !== "tell") wrong.push(`taken-back: went by ${went.join(", ")}`);
      await named(/^It was a tie/);
      await tap("[data-nominee]");
      await tap("[data-nominee]", { nth: 2 });
      await page.locator("[data-at=winner]").waitFor({ timeout: 20000 });
      await shot("told-tie", { wait: 2400 });
      await named(/^That.s wrong/);
      await page.locator("[data-at=tell]").waitFor({ timeout: 20000 });
    },
    // You're looking at a winner somebody else has said, and they take it back.
    async taken() {
      const { Client: C } = require("pg"), two = new C({ connectionString: process.env.DB }), by = arg("by", "zt_bal_kim"), secret = crypto.randomBytes(24).toString("base64url");
      await two.connect();
      await two.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1,$2,$3,now() + interval '1 hour',now(),now())`, [crypto.randomUUID(), secret, by]);
      const signed = encodeURIComponent(`${secret}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(secret).digest("base64")}`);
      const post = (body) => fetch(`${BASE}/api/seasons/${season}/ballot`, { method: "POST", headers: { "content-type": "application/json", origin: BASE, cookie: `better-auth.session_token=${signed}` }, body: JSON.stringify({ league, ...body }) }).then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${await r.text()}`))));
      await go(`${at}?b=your-ballot`);
      const award = await page.locator("[data-award][data-mark=open]").first().getAttribute("data-award");
      const ballot = await page.evaluate((u) => fetch(u).then((r) => r.json()), `/api/seasons/${season}/ballot?league=${league}`);
      await post({ do: "won", award, winners: [ballot.awards.find((a) => a.key === award).nominees[0].key] });
      // (Somebody's own clock is half a minute behind it: it's been longer.)
      await two.query("UPDATE award_voices SET since = since - interval '2 minutes' WHERE season_id = $1 AND award_key = $2", [season, award]);
      await two.end();
      await page.evaluate(([u, a]) => fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: a }), [`/api/seasons/${season}/ballot`, JSON.stringify({ do: "open", league, award })]);
      await go(`${at}?b=winner.${award}`);
      await page.locator("[data-at=winner]").waitFor({ timeout: 20000 });
      await post({ do: "won", award, winners: [] });
      await page.locator("[data-at=ballot-night],[data-at=films-night]").first().waitFor({ timeout: 60000 });
      await shot("taken-by-them", { wait: 300 });
    },
    async covered() {
      await go(at);
      await page.locator("[data-at=covered]").waitFor({ timeout: 60000 });
      await shot("covered", { wait: 1800 });
      await named(/^Show me all/);
      await shot("all-of-it", { wait: 2200 });
    },
    async end() {
      await go(`${at}?b=end`);
      await page.locator("[data-at=end]").waitFor({ timeout: 60000 });
      await shot("end", { wait: 2200 });
      const down = (y) => page.locator("[data-at=end]").evaluate((e, y) => e.parentElement.scrollTo(0, y), y);
      for (const [n, y] of [["end-2", 620], ["end-3", 1240], ["end-4", 1900], ["end-foot", 99999]]) { await down(y); await shot(n, { wait: 600 }); }
      await go(`${at}?b=awards`);
      if (await page.locator("[data-at=awards]").count()) { await shot("awards", { wait: 2000 }); await page.locator("[data-at=awards]").evaluate((e) => e.parentElement.scrollTo(0, 660)); await shot("awards-2", { wait: 600 }); }
    },
    async send() {
      await go(`${at}?b=send`);
      await page.locator("[data-at=send] img").waitFor({ timeout: 60000 });
      await shot("send", { wait: 1200 });
      const url = await page.locator("[data-at=send] img").getAttribute("src");
      const b64 = await page.evaluate(async (u) => { const b = await (await fetch(u)).blob(); return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(b); }); }, url);
      fs.writeFileSync(path.join(out, `${tag}-${W}-the-picture.png`), Buffer.from(b64, "base64"));
    },
    async menu() {
      await go(at);
      await page.locator("[data-ballot] main").waitFor({ timeout: 60000 });
      await named("Options");
      await shot("menu", { wait: 1200 });
      await named(/How to play|How it plays/);
      await shot("how-to-play", { wait: 1200 });
      await go(`${at}?page=game-settings&game=${at.split("/").pop()}&from=game`);
      await page.getByText(/Most right wins|Long shots pay more/).first().waitFor({ timeout: 60000 }).catch(() => wrong.push("settings: nothing says how it's won"));
      await shot("settings", { wait: 2500, inside: "body" });
      await go(at);
      const inv = page.getByRole("button", { name: /^Invite/ }).locator("visible=true");
      if (await inv.count()) { await inv.first().click(); await shot("invite", { wait: 1800 }); }
    },
    // Somebody in the room with no phone: their name, five picks on this one, and it's handed back.
    async pass() {
      await go(`${at}?b=here`);
      await page.locator("[data-at=pass-who]").waitFor({ timeout: 60000 });
      await shot("pass-who", { wait: 900 });
      await page.locator("#pass-name").fill("Walt");
      await tap("[data-hand-over]");
      await page.locator("[data-award]").waitFor({ timeout: 30000 });
      await shot("pass-first", { wait: 1800 });
      for (let i = 0; i < 5; i++) { await tap("[data-nominee]", { nth: (i * 2) % 5 }); await still(1700); if (!i) await shot("pass-picked"); await named(/^(Next|Done)/); await still(1300); }
      await page.locator("[data-at=handed]").waitFor({ timeout: 10000 });
      await shot("pass-back", { wait: 900 });
      await named(/got it/);
      await shot("pass-after", { wait: 1800 });
      await named(/Walt/);
      await shot("pass-friend", { wait: 1500 });
      await tap("[data-take-off]");
      await page.locator("[data-at=ballot-before]").waitFor({ timeout: 10000 });
    },
    // Handed a ballot, on a phone nobody's signed in on: the game's own link, a name, and the first award.
    async guest() {
      await go(at);
      await named(/^Invite/);
      const code = (await page.locator("[data-send-code]").textContent({ timeout: 30000 })).trim();
      const theirs = await page.context().browser().newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const mine = page;
      page = await theirs.newPage();
      await page.route(OUTSIDE, pictures);
      page.on("pageerror", (e) => wrong.push(`${where}: ${e.message}`));
      await go(`${BASE}/join/${code}`);
      await page.locator("[data-ballot-door]").waitFor({ timeout: 60000 });
      await shot("guest", { wait: 2500, inside: "body" });
      await page.locator("#ballot-name").fill(`Joan${String(Date.now()).slice(-3)}`);
      await tap("[data-by-name-go]");
      await page.locator("[data-award],[data-hand],[data-at=hat],[data-at=dealing]").first().waitFor({ timeout: 90000 });
      await shot("guest-in", { wait: 2500 });
      await theirs.close();
      page = mine;
    },
    // The show's pages around it, and starting one.
    async around() {
      for (const t of ["tonight", "games"]) { await go(`${BASE}/show/${season}/${t}`); await shot(`show-${t}`, { wait: 2500, inside: "body" }); }
      await go(`${BASE}/home`);
      await shot("home", { wait: 2500, inside: "body" });
      await go(`${BASE}/games`);
      await shot("games-all", { wait: 2500, inside: "body" });
    },
    // Once it's been on and every winner's in: the show's first page, whatever it offers of the results, and that night told as the reveal tells it.
    async after() {
      await go(`${BASE}/show/${season}/tonight`);
      await shot("after-tonight", { wait: 2500, inside: "body" });
      const says = await page.locator("button:visible, a:visible").evaluateAll((l) => l.map((e) => (e.getAttribute("aria-label") || e.innerText).replace(/\s+/g, " ").trim()).filter(Boolean));
      console.log(`offers: ${says.join(" | ").slice(0, 600)}`);
      const to = page.getByRole("button", { name: /show me|reveal/i }).locator("visible=true").first();
      if (!(await to.count())) return;
      await to.click();
      await shot("after-ask", { wait: 1500, inside: "body" });
      const yes = page.locator("[data-reveal-yes]:visible,[data-watched-yes]:visible").first();
      if (await yes.count()) await yes.click();
      for (let i = 1; i <= 4; i++) { await shot(`after-reveal-${i}`, { wait: 3000, inside: "body" }); await page.mouse.click(W * 0.8, H * 0.5); }
      const end = page.locator("[data-reveal-winner]").last();
      if (await end.count()) console.log(`who won: ${(await end.innerText()).replace(/\s+/g, " ").slice(0, 160)}`);
    },
    // Where everyone is on it: --seen=<users>, --on=<users> have seen it and are watching it now (nobody else has); the line on the show's page, Home's, the sheet each opens, and somebody's card.
    async who() {
      const { Client: C } = require("pg"), two = new C({ connectionString: process.env.DB }), [seen, on] = ["seen", "on"].map((k) => arg(k).split(",").filter(Boolean));
      await two.connect();
      const couch = (await two.query("SELECT couch_id FROM leagues WHERE id = $1", [league])).rows[0].couch_id;
      await two.query("DELETE FROM watch_sessions WHERE season_id = $1", [season]);
      await two.query("UPDATE show_follows SET seen_through = CASE WHEN user_id = ANY($2) THEN 1 ELSE 0 END WHERE season_id = $1", [season, seen]);
      for (const u of on) {
        const { rows } = await two.query("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, running_since) VALUES ($1, 1, $2, $3, 'live', now()) RETURNING id", [season, couch, u]);
        await two.query("INSERT INTO watch_session_people (session_id, user_id, seen_at) VALUES ($1, $2, now() + interval '10 minutes')", [rows[0].id, u]);
      }
      await two.end();
      const close = async () => { await page.goBack(); await still(900); };
      await go(`${BASE}/show/${season}/tonight`);
      await page.locator("[data-a2-couch]").first().waitFor({ timeout: 60000 });
      await shot("who-show", { wait: 2500, inside: "body" });
      const line = page.locator("button[data-a2-couch]").locator("visible=true").first();
      if (await line.count()) {
        await line.click();
        await shot("who-show-sheet", { wait: 1600 });
        const one = page.locator("[data-where-person]").locator("visible=true").first();
        if (await one.count()) { await one.click(); await shot("who-card", { wait: 1600 }); await close(); }
      }
      await go(`${BASE}/home`);
      await shot("who-home", { wait: 2500, inside: "body" });
      const mine = page.locator("button[data-where]").locator("visible=true").first();
      if (await mine.count()) { await mine.click(); await shot("who-home-sheet", { wait: 1600 }); await close(); }
      await page.evaluate(() => { for (const e of document.querySelectorAll("*")) if (e.scrollHeight > e.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTo(0, 99999); scrollTo(0, 99999); });
      await shot("who-home-below", { wait: 1500, inside: "body" });
    },
    async start() {
      await go(`${BASE}/show/${season}/games`);
      await shot("games-none", { wait: 2500, inside: "body" });
      await tap("[data-play-start]");
      await page.locator("[data-one-page=winners]").waitFor({ timeout: 30000 });
      await shot("start", { wait: 1800 });
      await tap("[data-way=long]");
      await shot("start-long", { wait: 900 });
      if (arg("go")) { await tap("[data-start-it]"); await page.locator("[data-award]").waitFor({ timeout: 60000 }); await shot("started", { wait: 2500 }); console.log(page.url()); }
    },
  };
  let failed = null;
  for (const s of arg("scenes", "fill").split(",")) {
    await SCENES[s]().catch(async (e) => { failed = e; console.log(`!! ${s}: ${e.message.split("\n").slice(0, 3).join(" ")}`); await page.screenshot({ path: path.join(out, `${tag}-${W}-stopped-${s}.png`) }).catch(() => {}); });
  }
  const all = [...new Set(wrong)];
  console.log(all.length ? `\nwrong:\n  ${all.join("\n  ")}` : "\nnothing wrong");
  await close();
  process.exit(failed || all.length ? 1 : 0);
})();
