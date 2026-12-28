/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: check-account-gone.js's --web part, by the pages and routes a phone uses (it says how to run it).
//   what it refuses     a wrong password, and any after ten of them; no password; somebody signed out; a site admin; an admin acting as somebody; a username that isn't theirs, where there's no password
//   what it says first  what goes, what stays and who takes over, on the page, as they are
//   done                it's said, every phone of theirs is out and what this one kept is gone, their username can't sign in, and the same request again finds nobody
//   an email            taken off with their password; not without; an account with none is told to choose one
//   Just me             nothing of it on the admin's list, and somebody watching so isn't here now
//   signed out by time  a sign-in that's run out goes with the daily job, and one that hasn't stays
// Pictures: Account's foot, the page before, a wrong password, after; the email's; at 412 x 760, and nothing wider than 320.
const path = require("path");
const { open, BASE } = require("./browser");

const PASS = "zt-pass-12345";

module.exports = async ({ q, check, up, out, ZELDA, ANNIKA, BOSS, MO }) => {
  const shot = (page, name) => (out ? page.screenshot({ path: path.join(out, `gone-${name}.png`) }) : null);
  const at = await up();
  // Everybody can sign in: the fixture's first person has a password, and the others' is the same one.
  const [{ password }] = await q(`SELECT password FROM account WHERE "userId" = $1 AND "providerId" = 'credential'`, [at.zelda]);
  for (const id of [BOSS, MO, at.annika]) await q(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [`zt-pw-${id}`, id, password]);
  await q(`UPDATE "user" SET role = NULL, approved = true WHERE id = $1`, [at.zelda]);

  let last = 1;
  const signIn = async (username) => {
    const r = await fetch(`${BASE}/api/auth/sign-in/username`, { method: "POST", headers: { "content-type": "application/json", origin: BASE, "x-forwarded-for": `203.0.113.${last++}` }, body: JSON.stringify({ username, password: PASS }) });
    const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    const call = async (method, url, body, headers = {}) => {
      const x = await fetch(BASE + url, { method, headers: { cookie: call.cookie, origin: BASE, referer: `${BASE}/settings`, "x-forwarded-for": "203.0.113.200", ...(body && { "content-type": "application/json" }), ...headers }, body: body && JSON.stringify(body) });
      return { status: x.status, body: await x.json().catch(() => null), set: x.headers.getSetCookie() };
    };
    call.cookie = cookie;
    return { status: r.status, call };
  };

  // ---- what it refuses ----
  const boss = (await signIn("zt_gone_boss")).call;
  const mo = (await signIn("zt_gone_mo")).call;
  let r = await boss("DELETE", "/api/me/account", { password: PASS });
  check(r.status === 409 && (await q(`SELECT 1 FROM "user" WHERE id = $1`, [BOSS])).length === 1, "a site admin can't delete their own", r);
  r = await fetch(`${BASE}/api/me/account`, { method: "DELETE", headers: { origin: BASE } });
  check(r.status === 401, "nobody's signed in: nothing", r.status);
  r = await mo("DELETE", "/api/me/account", {});
  check(r.status === 403 && r.body.why === "password", "no password: it's asked for", r);
  const tries = [];
  for (let i = 0; i < 11; i++) tries.push((await mo("DELETE", "/api/me/account", { password: `wrong${i}` })).status);
  check(tries.slice(0, 10).every((s) => s === 403) && tries[10] === 429, "ten wrong passwords, and then none is read for an hour", tries);
  r = await mo("DELETE", "/api/me/account", { password: PASS });
  check(r.status === 429 && (await q(`SELECT 1 FROM "user" WHERE id = $1 AND banned IS NOT TRUE`, [MO])).length === 1, "not even the right one, and the account's as it was", r);

  // An admin acting as her.
  r = await boss("POST", `/api/desk/people/${at.annika}/act`, {});
  const acting = { ...boss, cookie: [...boss.cookie.split("; "), ...r.set.map((c) => c.split(";")[0])].reverse().filter((c, i, a) => a.findIndex((d) => d.split("=")[0] === c.split("=")[0]) === i).join("; ") };
  const as = await fetch(`${BASE}/api/me/account`, { method: "DELETE", headers: { cookie: acting.cookie, origin: BASE, "content-type": "application/json" }, body: JSON.stringify({ password: PASS }) });
  check(r.status === 200 && as.status === 403 && (await q(`SELECT 1 FROM "user" WHERE id = $1`, [at.annika])).length === 1, "an admin acting as somebody can't delete them", [r.status, as.status, await as.json().catch(() => null)]);
  await q(`DELETE FROM session WHERE "impersonatedBy" IS NOT NULL AND "userId" = $1`, [at.annika]);

  // ---- an email taken off ----
  const annika = (await signIn(ANNIKA.username)).call;
  r = await annika("DELETE", "/api/me/email", { password: "wrong-one" });
  check(r.status === 403 && (await q(`SELECT email FROM "user" WHERE id = $1`, [at.annika]))[0].email === ANNIKA.email, "an email stays without their password", r);
  r = await annika("DELETE", "/api/me/email", { password: PASS });
  const mail = (await q(`SELECT email FROM "user" WHERE id = $1`, [at.annika]))[0].email;
  const links = await q("SELECT 1 FROM verification WHERE identifier = $1 OR value = $2", [ANNIKA.email, at.annika]);
  check(r.status === 200 && /@no-email\.invalid$/.test(mail) && !links.length, "and goes with it, and any link that was on its way", { r, mail, links });
  check((await annika("GET", "/api/me/profile")).body?.account?.email === null, "her Settings has none");

  // ---- no password: her username ----
  await q(`DELETE FROM account WHERE "userId" = $1 AND "providerId" = 'credential'`, [at.annika]);
  await q(`UPDATE "user" SET email = $2, "emailVerified" = true WHERE id = $1`, [at.annika, ANNIKA.email]);
  r = await annika("DELETE", "/api/me/email", {});
  check(r.status === 409 && /password first/.test(r.body.error), "with no password, an email stays till there's one", r);
  r = await annika("GET", "/api/me/account");
  check(r.body?.proof === "name" && r.body.name === ANNIKA.username, "with no password it asks for the username", r.body);
  r = await annika("DELETE", "/api/me/account", { code: "somebody_else" });
  check(r.status === 403, "somebody else's name isn't it", r);

  // ---- Just me ----
  const steps = () => q("SELECT step FROM user_steps WHERE user_id = $1 ORDER BY at", [at.annika]);
  await q("DELETE FROM user_steps WHERE user_id = $1", [at.annika]);
  const watch = `${BASE}/show/${at.season}/tonight?page=watch&ep=1`;
  await annika("GET", "/api/me/profile", null, { referer: `${BASE}/games` });
  await annika("GET", "/api/me/profile", null, { referer: watch });
  await new Promise((f) => setTimeout(f, 5600));
  const was = (await steps()).map((s) => s.step);
  await annika("GET", "/api/me/profile", null, { referer: `${BASE}/`, "x-gys-alone": "episode" });
  await annika("GET", "/api/me/profile", null, { referer: watch });
  await new Promise((f) => setTimeout(f, 5600));
  const now = (await steps()).map((s) => s.step);
  check(was.some((s) => /watch/.test(s)) && now.length === was.length - 1 && !now.some((s) => /watch|alone/.test(s)), "Just me: the page it was chosen on goes from the admin's list, and nothing's in its place", { was, now });
  await q("UPDATE user_last_seen SET last_seen_at = now() - interval '20 minutes' WHERE user_id = $1", [at.annika]);
  await new Promise((f) => setTimeout(f, 200));
  await annika("GET", "/api/me/profile", null, { referer: `${BASE}/`, "x-gys-alone": "episode" });
  await new Promise((f) => setTimeout(f, 600));
  const here = (await boss("GET", "/api/desk/people/here")).body;
  check(!here.here.some((h) => h.id === at.annika), "and somebody watching so isn't here now", here);
  const visits = JSON.stringify((await boss("GET", `/api/desk/people/${at.annika}/visits`)).body);
  check(!/An episode|A game"/.test(visits), "nor said on their visits as an episode or a game", visits.slice(0, 600));

  // ---- by the page ----
  const { page, close, errors } = await open({ user: ZELDA.username, pass: PASS, width: 412, height: 760, motion: "reduce" });
  page.setDefaultTimeout(60_000);
  const other = (await signIn(ZELDA.username)).call;
  try {
    await page.goto(`${BASE}/settings?page=account`, { waitUntil: "load", timeout: 150_000 });
    await page.locator('[data-row="delete-account"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await shot(page, "1-account");
    // Her email first.
    await page.locator('[data-row="email"]').click();
    await page.locator("[data-email-off]").click();
    await page.locator("[data-email-off-sheet]").waitFor();
    await page.waitForTimeout(500);
    await shot(page, "2-email-off");
    await page.locator("[data-email-keep]").click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);

    await page.locator('[data-row="delete-account"]').click();
    await page.locator("[data-delete-account]").waitFor();
    await page.waitForTimeout(600);
    await shot(page, "3-before");
    const says = await page.locator("[data-delete-account]").innerText();
    check(/What’s deleted/.test(says) && /What stays/.test(says) && /Annika will run/.test(says) && /passes to someone else on it/.test(says), "the page says what goes, what stays and who takes over", says);
    await page.locator("#end-password").fill("not-it");
    await page.locator("[data-end-go]").click();
    await page.getByText("That isn’t your password.").waitFor();
    await page.waitForTimeout(300);
    await shot(page, "4-wrong");
    await page.setViewportSize({ width: 320, height: 640 });
    check((await page.evaluate(() => document.documentElement.scrollWidth)) <= 320, "it fits at 320");
    await page.setViewportSize({ width: 412, height: 760 });
    await page.locator("#end-password").fill(PASS);
    await page.locator("[data-end-go]").click();
    await page.locator("[data-end-done]").waitFor();
    await page.waitForTimeout(900);
    await shot(page, "5-done");
    check(!(await q(`SELECT 1 FROM "user" WHERE id = $1`, [at.zelda])).length, "and with her password, it's gone");
    const kept = await page.evaluate(async () => ({ local: Object.keys(localStorage).length, dbs: ((await indexedDB.databases?.()) ?? []).map((d) => d.name) }));
    check(kept.local === 0 && !kept.dbs.includes("gys-kept"), "what this phone kept is gone too", kept);
    const cookies = (await page.context().cookies()).filter((c) => /session_token/.test(c.name) && c.value);
    check(!cookies.length, "and it's signed out", cookies.map((c) => c.name));
    await page.locator("[data-end-done] button").click();
    await page.waitForURL((u) => u.pathname === "/" || u.pathname === "/welcome", { timeout: 60_000 }).catch(() => {});
    check(["/", "/welcome"].includes(new URL(page.url()).pathname), "Done goes to the front page", page.url());
  } finally {
    await close();
  }
  const real = errors.filter((e) => !/401|404|espn\.com|Failed to load resource/.test(e));
  check(!real.length, "no page errors", real.slice(0, 3));
  check((await other("GET", "/api/me/profile")).status === 401, "her other phone is out");
  check((await signIn(ZELDA.username)).status === 401, "her username can't sign in");
  check((await other("DELETE", "/api/me/account", { password: PASS })).status === 401, "asked again, there's nobody to delete");

  // Annika's, by her name: the couch's last but Mo.
  r = await annika("DELETE", "/api/me/account", { code: ` ${ANNIKA.username.toUpperCase()} ` });
  check(r.status === 200 && r.body.ok && !(await q(`SELECT 1 FROM "user" WHERE id = $1`, [at.annika])).length, "typed as it's shown, whatever its capitals, an account with no password goes", r);
  const runs = await q("SELECT DISTINCT user_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE l.slug LIKE 'zt-%' AND m.role = 'commissioner'");
  check(runs.length === 1 && runs[0].user_id === MO, "and what she'd been handed is Mo's", runs);

  // ---- the daily job's ----
  const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  await q(`INSERT INTO session (id, "expiresAt", token, "createdAt", "updatedAt", "userId") VALUES ('zt-ses-old', now() - interval '1 minute', 'zt-old', now() - interval '61 days', now(), $1), ('zt-ses-new', now() + interval '1 day', 'zt-new', now(), now(), $1)`, [MO]);
  await jiti("../../src/lib/server/visits.ts").pruneSignIns();
  const left = (await q("SELECT id FROM session WHERE id LIKE 'zt-ses-%'")).map((s) => s.id);
  check(left.length === 1 && left[0] === "zt-ses-new", "a sign-in that's run out is cleared, and one that hasn't isn't", left);
  await jiti("../../src/lib/server/pool.ts").pool.end().catch(() => {});
};
