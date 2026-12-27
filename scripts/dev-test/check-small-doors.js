// Dev-only: two doors nobody plans to come to (docs/design-round/new-password.md). An address that isn't there, signed in and out: ours, a real 404, one
// way on, and a friend's code offered. And a new password from an emailed link: on a phone, what's wrong said beside it, in at Home, the old one
// refused, and a link that's used, too old or never was one, with another in one tap.
//
//   BASE=http://localhost:3033 node --env-file=.env.local scripts/dev-test/check-small-doors.js [--only=gone,password] [--shots=<folder>]
//
// Against a dev server or a built release (scripts/server/try-release.sh, with BASE its address and SIGN_IN_RETRY=1) on a local database. The person is zt_door, made and
// taken away here; nothing's mailed (example.invalid, and no key locally). Exits 1 if anything's wrong.
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const ONLY = arg("only", "gone,password").split(",");
const SHOTS = arg("shots", null);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const pool = new Pool({ connectionString: DB });
let bad = 0;
const ok = (is, what, saw) => {
  if (!is) bad++;
  console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`);
};
const shot = (page, name) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const EMAIL = "zt-door@example.invalid";
const [OLD, NEW] = ["zt-pass-12345", "zt-pass-67890"];
const down = async () => {
  await pool.query(`DELETE FROM verification WHERE value IN (SELECT id FROM "user" WHERE username = 'zt_door')`);
  await pool.query(`DELETE FROM "user" WHERE username = 'zt_door'`);
};
const post = (at, body) => fetch(`${BASE}${at}`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify(body) });
const canSignIn = async (password) => (await post("/api/auth/sign-in/email", { email: EMAIL, password })).status;
async function person() {
  await down();
  const r = await post("/api/auth/sign-up/email", { name: "Zt Door", username: "zt_door", email: EMAIL, password: OLD });
  if (!r.ok) throw new Error(`zt_door wasn't made: ${r.status}`);
  await pool.query(`UPDATE "user" SET approved = true WHERE username = 'zt_door'`);
}
/** A built release lets three links a minute be asked for, and this walk asks for more. */
let asked = 0;
const slowly = async () => {
  await new Promise((r) => setTimeout(r, Math.max(0, asked + (process.env.SIGN_IN_RETRY ? 21_000 : 0) - Date.now())));
  asked = Date.now();
};
async function token() {
  await slowly();
  await post("/api/auth/request-password-reset", { email: EMAIL, redirectTo: "/reset-password" });
  const { rows } = await pool.query(`SELECT identifier FROM verification WHERE identifier LIKE 'reset-password:%' AND value = (SELECT id FROM "user" WHERE username = 'zt_door') ORDER BY "createdAt" DESC LIMIT 1`);
  return rows[0].identifier.split(":")[1];
}

async function gone() {
  const old = ["/scoreboardz", "/no-such-page", "/a/b/c/d/e", "/overview/week/3", "/show/nothing/of/the/kind/here", "/KQ7RMX"];
  for (const [w, h] of [[390, 844], [320, 640], [1280, 800]]) {
    const { page, close, errors } = await open({ width: w, height: h, motion: "reduce" });
    try {
      for (const at of w === 390 ? old : ["/no-such-page"]) {
        const res = await page.goto(`${BASE}${at}`, { waitUntil: "load" });
        await page.locator("[data-not-here]").waitFor();
        const frame = await page.evaluate(() => /Overview|Scoreboard|Active Roster|Research/.test(document.body.innerText));
        ok(res.status() === 404 && !frame && (await wide(page)) <= 0, `${w}: ${at} is ours, and a 404`, [res.status(), frame]);
        const code = await page.locator("[data-not-here-code]").count();
        ok(!!code === (at === "/KQ7RMX"), `${w}: ${code ? "a friend's code is offered" : "no code offered"}`);
        await shot(page, `gone-${w}${code ? "-code" : ""}`);
        if (code) ok((await page.locator("[data-not-here-code]").getAttribute("href")) === "/join/KQ7RMX", "and goes to their invite");
      }
      await page.locator("[data-not-here-home]").click();
      await page.waitForURL((u) => ["/", "/welcome", "/welcome/old", "/home"].includes(u.pathname));
      ok(true, `${w}: Go home goes there`, page.url());
      ok(!errors.filter((e) => !/40[14]/.test(e)).length, `${w}: no errors`, errors.filter((e) => !/40[14]/.test(e)).slice(0, 2));
    } finally {
      await close();
    }
  }
  await person();
  await pool.query(`UPDATE "user" SET "emailVerified" = true WHERE username = 'zt_door'`);
  const { page, close } = await open({ user: "zt_door", pass: OLD, width: 390, height: 844, motion: "reduce" });
  try {
    const res = await page.goto(`${BASE}/lineupz`, { waitUntil: "load" });
    await page.locator("[data-not-here]").waitFor();
    ok(res.status() === 404 && !(await page.evaluate(() => /Overview|Active Roster/.test(document.body.innerText))), "signed in: the same, never in the old frame");
    const show = await page.goto(`${BASE}/show/nonsense/tonight`, { waitUntil: "load" });
    await page.locator("[data-not-here]").waitFor({ timeout: 15000 }).then(() => ok(show.status() === 404, "a show that couldn't be one is the same page", show.status()), () => ok(false, "a show that couldn't be one is the same page", page.url()));
  } finally {
    await close();
  }
}

async function password() {
  await person();
  for (const [w, h] of [[390, 667], [390, 844], [320, 640], [1280, 800]]) {
    const { page, close, errors } = await open({ width: w, height: h, motion: "reduce" });
    try {
      const t = await token();
      await page.goto(`${BASE}/reset-password?token=${t}`, { waitUntil: "load" });
      await page.locator('[data-new-password="ready"]').waitFor();
      const said = await page.locator("[data-new-password]").innerText();
      const save = await page.locator("[data-save]").boundingBox();
      ok(/zt_door/.test(said) && (await wide(page)) <= 0 && save.y + save.height <= h, `${w} by ${h}: whose it is, and Save on the first screen`, save);
      await shot(page, `password-${w}-${h}`);
      if (w !== 390) continue;
      const box = page.locator("#new-password");
      await box.fill("short");
      await box.press("Enter");
      ok(/^8 letters/.test(await page.locator('[data-field-says="new-password"]').innerText()), "too short is said beside it");
      await shot(page, `password-short-${h}`);
      if (h === 667) continue;
      ok((await box.getAttribute("type")) === "text", "it shows as it's typed");
      await page.locator("[data-see-password]").click();
      ok((await box.getAttribute("type")) === "password", "Hide hides it");
      ok(await page.locator("#new-password-again").isVisible(), "and hidden, it's asked for twice");
      await page.locator("[data-see-password]").click();
      ok(/other phones will need the new one/.test(await page.locator("[data-new-password]").innerText()), "it says the other phones go");
      // Another phone of theirs, in with the old one and getting notifications.
      await pool.query(`UPDATE "user" SET "emailVerified" = true WHERE username = 'zt_door'`);
      const other = await open({ user: "zt_door", pass: OLD, width: 390, height: 844, motion: "reduce" });
      await pool.query(`UPDATE "user" SET "emailVerified" = false WHERE username = 'zt_door'`);
      await pool.query(`INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) SELECT id, 'https://example.invalid/zt-door', 'x', 'x' FROM "user" WHERE username = 'zt_door'`);
      await box.fill(NEW);
      await page.locator("[data-save]").dblclick();
      await page.waitForURL(/\/home/, { timeout: 60000 });
      ok(true, "saved with a double tap, and straight in at Home");
      ok((await page.evaluate(() => fetch("/api/me").then((r) => r.json()))).user?.username === "zt_door", "signed in as them");
      ok((await canSignIn(OLD)) === 401 && (await canSignIn(NEW)) === 200, "the new one works and the old one doesn't");
      await other.page.goto(`${BASE}/home`, { waitUntil: "load" });
      await other.page.locator("[data-signin]").waitFor({ timeout: 45000 });
      ok(true, "the other phone is out, and at sign-in", other.page.url());
      await shot(other.page, "password-other-phone");
      await other.close();
      const { rows: rings } = await pool.query(`SELECT 1 FROM push_subscriptions p JOIN "user" u ON u.id = p.user_id WHERE u.username = 'zt_door'`);
      ok(!rings.length, "and it hears nothing more");
      ok((await page.evaluate(() => fetch("/api/me").then((r) => r.status))) === 200, "this one's still in");
      const { rows } = await pool.query(`SELECT "emailVerified" v FROM "user" WHERE username = 'zt_door'`);
      ok(rows[0].v, "their address counts as confirmed: they've just used it");
      await page.goto(`${BASE}/reset-password?token=${t}`, { waitUntil: "load" });
      await page.locator('[data-new-password="gone"]').waitFor();
      ok(true, "the same link again says it's finished");
      await shot(page, "password-gone");
      const real = errors.filter((e) => !/40[14]|410/.test(e));
      ok(!real.length, "no errors", real.slice(0, 3));
    } finally {
      await close();
    }
  }
  const { page, close } = await open({ width: 390, height: 844, motion: "reduce" });
  try {
    await page.goto(`${BASE}/forgot-password`, { waitUntil: "load" });
    await page.locator("[data-forgot-sheet]").waitFor();
    ok(new URL(page.url()).pathname === "/signin", "the old page for asking is sign-in's sheet");
    await shot(page, "forgot");
    await page.locator("#reset-email").fill(EMAIL);
    await slowly();
    await page.locator("[data-send-link]").click();
    await page.locator("[data-reset-sent]").waitFor();
    // Too old: an hour and a minute.
    const t = await token();
    await pool.query(`UPDATE verification SET "expiresAt" = now() - interval '1 minute' WHERE identifier = $1`, [`reset-password:${t}`]);
    await page.goto(`${BASE}/reset-password?token=${t}`, { waitUntil: "load" });
    const again = page.locator("[data-send-link]");
    await again.waitFor();
    await page.waitForTimeout(300);
    ok((await again.innerText()).includes(EMAIL), "too old: another, to the same address, in one tap", await again.innerText());
    await shot(page, "password-old");
    await slowly();
    await again.click();
    await page.locator("[data-reset-sent]").waitFor();
    ok(true, "and it's sent");
    for (const at of ["", "?error=INVALID_TOKEN", "?token=nonsense"]) {
      await page.goto(`${BASE}/reset-password${at}`, { waitUntil: "load" });
      await page.locator('[data-new-password="gone"]').waitFor();
    }
    ok(true, "no token, Better Auth's own error and nonsense are all the same page");
    const race = await token();
    const both = await Promise.all([post("/api/password", { token: race, password: NEW }), post("/api/password", { token: race, password: OLD })]);
    ok(both.map((r) => r.status).sort().join() === "200,410", "a link used twice at once counts once", both.map((r) => r.status));
  } finally {
    await close();
  }
}

(async () => {
  try {
    if (ONLY.includes("gone")) await gone();
    if (ONLY.includes("password")) await password();
  } catch (e) {
    ok(false, "it ran to its end", e.message.split("\n")[0]);
  }
  await down();
  await pool.end();
  console.log(bad ? `${bad} wrong` : "all as it should be");
  process.exit(bad ? 1 : 0);
})();
