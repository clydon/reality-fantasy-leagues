// Dev-only check: a site admin acting as someone (the desk's Act as them) changes what their couch sees of them, and nothing else
// (release 1.2; the user, 2026-12-21: "I should be able to change Andrews photo"). On a fixture of its own: zt_ap_desk (a site admin),
// zt_ap_andy and zt_ap_pal on a ZT AP couch.
//   1. As andy: their face saves, with no desk History line (only an acting change has one).
//   2. Acting as andy (POST /api/desk/people/<id>/act, its cookies): their face, colour, picture up and down, and their name save, each a
//      line in their desk History "… · while acting as them" by zt_ap_desk; the name through the desk's Name and email (its Undo
//      stands). Their settings and notifications are refused (403), alone or beside a face.
//   3. The sheet at --width, acting: "Changes go in their desk History" (the Viewing as bar says whose), the name's line ("Your couch sees it, and
//      you sign in with it."), a face worn from the picker saves with no refusal. Shots to <outDir> (profile-acting.png,
//      profile-acting-worn.png); nothing wider than the screen; no page errors.
//
//   node scripts/dev-test/check-acting-profile.js <outDir> [--width=390] [--keep]
//   node scripts/dev-test/check-acting-profile.js --down
//
// up/down: zt_ap_ accounts (their sessions, settings, pictures and History lines go with them) and the ZT AP couch. Refuses a
// non-local database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-acting-profile runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const keep = args.includes("--keep");
const onlyDown = args.includes("--down");
if (!out && !onlyDown) throw new Error("usage: check-acting-profile.js <outDir> [--width=390] [--keep] | --down");

const PASSWORD = "zt-pass-12345";
const U = (k) => `zt_ap_${k}`;
const COUCH = "ZT AP Couch";
// A 1 by 1 PNG: the route takes any small JPEG, WebP or PNG.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function down(pool) {
  await pool.query(`DELETE FROM admin_changes WHERE entity = 'person' AND entity_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_ap\\_%')`);
  await pool.query(`DELETE FROM admin_changes WHERE user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_ap\\_%')`);
  await pool.query("DELETE FROM couches WHERE name = $1", [COUCH]);
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_ap\\_%'`);
}

async function up(pool) {
  await down(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const ids = {};
  for (const [k, role] of [["desk", "admin"], ["andy", null], ["pal", null]]) {
    const id = `zt-ap-${k}-${crypto.randomUUID().slice(0, 8)}`;
    ids[k] = id;
    await pool.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, true, $2, $2, $4, true, now() - interval '30 days', now())`,
      [id, U(k), `${U(k)}@zt-ap.example.com`, role]
    );
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, hash]);
    await pool.query("INSERT INTO user_settings (user_id, ui) VALUES ($1, 'new')", [id]);
  }
  const { rows } = await pool.query("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [COUCH, ids.andy]);
  await pool.query("INSERT INTO couch_members (couch_id, user_id, role, joined_at) VALUES ($1, $2, 'owner', now()), ($1, $3, 'member', now())", [rows[0].id, ids.andy, ids.pal]);
  return ids;
}

/** The desk admin's hour as `id`: Act as them's response cookies over the admin's own, as one Cookie header. */
async function actAs(id) {
  const res = await fetch(`${BASE}/api/auth/sign-in/username`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ username: U("desk"), password: PASSWORD }) });
  if (!res.ok) throw new Error(`sign-in as the desk admin: ${res.status}`);
  const jar = new Map(res.headers.getSetCookie().map((c) => c.split(";")[0].split(/=(.*)/s).slice(0, 2)));
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const act = await fetch(`${BASE}/api/desk/people/${id}/act`, { method: "POST", headers: { cookie: cookie(), origin: BASE, "content-type": "application/json" }, body: "{}" });
  if (!act.ok) throw new Error(`Act as them: ${act.status} ${await act.text()}`);
  for (const c of act.headers.getSetCookie()) {
    const [k, v] = c.split(";")[0].split(/=(.*)/s);
    if (/max-age=0/i.test(c) || v === "") jar.delete(k);
    else jar.set(k, v);
  }
  const call = async (method, url, body, type) => {
    const r = await fetch(BASE + url, {
      method,
      headers: { cookie: cookie(), origin: BASE, ...(body === undefined ? {} : { "content-type": type ?? "application/json" }) },
      body: body === undefined ? undefined : type ? body : JSON.stringify(body),
    });
    const text = await r.text();
    let parsed = text;
    try { parsed = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, body: parsed };
  };
  return { cookie, call };
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  try {
    if (onlyDown) return await down(pool);
    const ids = await up(pool);
    const lines = async () => (await pool.query(`SELECT action, text, user_id, undo IS NOT NULL AS undo FROM admin_changes WHERE entity = 'person' AND entity_id = $1 ORDER BY created_at`, [ids.andy])).rows;

    // 1. Himself: a face saves, no History line.
    const andy = await api({ user: U("andy"), pass: PASSWORD });
    check((await andy.call("PUT", "/api/me/profile", { face: "initial" })).status === 200, "andy wears their initial themself");
    check((await lines()).length === 0, "their own change: no desk History line");

    // 2. Acting as andy.
    const as = await actAs(ids.andy);
    const me = await as.call("GET", "/api/me");
    check(me.status === 200 && (me.body?.user?.id === ids.andy || me.body?.id === ids.andy),"acting: the app answers as andy", JSON.stringify(me.body).slice(0, 120));
    const face = await as.call("PUT", "/api/me/profile", { face: null });
    check(face.status === 200 && face.body.face === null, "acting: their face goes back to the one made for them", JSON.stringify(face.body).slice(0, 160));
    const colour = await as.call("PUT", "/api/me/profile", { colour: "#5089c9" });
    check(colour.status === 200 && colour.body.colour === "#5089c9", "acting: their colour", JSON.stringify(colour.body).slice(0, 160));
    const pic = await as.call("PUT", "/api/me/picture", PNG, "image/png");
    check(pic.status === 200 && typeof pic.body.picture === "number", "acting: a picture put up for them", JSON.stringify(pic.body));
    const gone = await as.call("DELETE", "/api/me/picture");
    check(gone.status === 200, "acting: their picture taken down", JSON.stringify(gone.body));
    for (const [body, what] of [
      [{ hideScores: false }, "When results show"],
      [{ theme: "studio" }, "Appearance"],
      [{ notify: { chat: "all" } }, "a notification"],
      [{ face: "initial", hideSportsScores: false }, "a face beside a setting"],
    ]) {
      const r = await as.call("PUT", "/api/me/profile", body);
      check(r.status === 403 && /theirs to change/.test(r.body?.error ?? ""), `acting: ${what} refused, theirs to change`, `${r.status} ${JSON.stringify(r.body)}`);
    }
    const renamed = await as.call("PUT", "/api/me/profile", { name: "zt_ap_andrew" });
    check(renamed.status === 200 && renamed.body.name === "zt_ap_andrew", "acting: their name, which they sign in with", JSON.stringify(renamed.body).slice(0, 160));
    const taken = await as.call("PUT", "/api/me/profile", { name: U("pal") });
    check(taken.status === 409 && /taken/.test(taken.body?.error ?? ""), "acting: a name someone has is refused", `${taken.status} ${JSON.stringify(taken.body)}`);
    const l = await lines();
    const texts = l.map((x) => x.text);
    const want = [
      ["face", "Changed their face · while acting as them"],
      ["colour", "Changed their colour · while acting as them"],
      ["picture", "Put up a picture for them · while acting as them"],
      ["picture", "Took their picture down · while acting as them"],
      ["account", "Renamed from zt_ap_andy to zt_ap_andrew · while acting as them"],
    ];
    for (const [action, text] of want) {
      const line = l.find((x) => x.action === action && x.text === text);
      check(!!line && line.user_id === ids.desk, `History: "${text}", by the desk admin`, texts.join(" | "));
    }
    check(l.find((x) => x.action === "account")?.undo === true, "the rename keeps the desk's Undo");
    check(!texts.some((t) => /setting|notif|theme/i.test(t)), "nothing refused is in History");
    // Back to their name, so the screens say zt_ap_andy.
    await as.call("PUT", "/api/me/profile", { name: U("andy") });

    // 3. The sheet, acting.
    const { page: pg, errors, close } = await open({ width });
    try {
      await pg.context().addCookies(as.cookie().split("; ").map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1), url: BASE })));
      await pg.goto(`${BASE}/settings`, { waitUntil: "load" });
      await pg.locator("[data-edit-profile]").click();
      await pg.locator("[data-profile-sheet]").waitFor();
      await pg.waitForTimeout(600);
      fs.mkdirSync(out, { recursive: true });
      await pg.screenshot({ path: path.join(out, "profile-acting.png") });
      const sheetText = (await pg.locator('[role="dialog"]').last().innerText()).replace(/\s+/g, " ");
      check(sheetText.includes("Changes go in their desk History"), "the sheet says where changes go", sheetText.slice(0, 160));
      const note = pg.locator("[data-profile-name-note]");
      check((await note.count()) === 1 && (await note.innerText()).trim() === "Your couch sees it, and you sign in with it.", "the name says it's the sign-in too");
      await pg.locator('[data-face-choice^="openPeeps:"]').nth(2).click();
      await pg.locator("[data-face-wear]").click();
      await pg.locator("[data-face-foot]").waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
      await pg.waitForTimeout(800);
      const toastText = (await pg.locator("body").innerText()).replace(/\s+/g, " ");
      check(/Saved: your face/.test(toastText) && !/theirs to change/.test(toastText), "Wear it saves while acting, no refusal", toastText.slice(-200));
      check((await lines()).some((x) => x.action === "face" && x.text === "Changed their face · while acting as them" && x !== l[0]) && (await lines()).filter((x) => x.action === "face").length === 2, "the sheet's face is in History too");
      await pg.screenshot({ path: path.join(out, "profile-acting-worn.png") });
      const wide = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(wide <= 0, `nothing wider than ${width}`, `${wide}px over`);
      check(!errors.length, "no page errors", errors.join(" | ").slice(0, 300));
    } finally {
      await close();
    }
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    if (!keep && !onlyDown) await down(pool).catch((e) => console.error("down:", e));
    await pool.end();
    if (!onlyDown) console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
    process.exitCode = failures ? 1 : 0;
  }
})();
