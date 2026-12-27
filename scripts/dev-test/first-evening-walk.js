/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: a new person's first evening walked in a browser (docs/PLAN-front-door.md part 2), seven ways, a picture a step, and what each has to
// be true of. Against a dev server on a local database with the hub round's world up (hub-round-world.js, scene a) and its moment on the server's clock;
// or on any local copy with Survivor and Below Deck in it, at the real time, with a couch to be asked to (new-fixture.js up, --couch="ZT Survivor 51")
// and a show on now with seven or more episodes out (--partway="Below Deck"):
//
//   node --env-file=.env.local scripts/dev-test/first-evening-walk.js [--only=alone,invited,play,game,waiting,watcher,account] [--out=.ui-atlas/front-door/evening]
//        [--w=390] [--h=844] [--film] [--as=Theo,Mia] [--couch="The Sunday Couch"] [--partway="The Traitors"]
//        [--invite-far=2]   the friend's link answered partway, in place of all caught up
//     alone     nobody to play with: two shows, a name, Just me, then Home and its one next thing: a game, asked of them alone
//     invited   a friend's link: their name, how far they are, the couch, and nothing asked twice
//     play      came from gameyourshow.com/play: the same name and face, a link sent, the code to say, no game just now
//     game      a link sent, then a first game: another one dealt, a face tapped, sent on, and Home says what's next (needs no world but a local copy's shows)
//     waiting   not let in yet: the two questions, the list, and something to do meanwhile
//     watcher   follows shows, wants no game: what's asked goes away and stays away; and back on another phone, /start goes on from what isn't answered
//     account   making one, with everything that goes wrong: a name somebody has, a password seen and hid, a slip in the email, from first run and from a friend's link; then signing in
//               refused and right, Settings' email put right, and the desk saying it isn't confirmed (needs no world; --couch="" is any couch with a link)
//     google    the same three doors with Continue with Google on them, and coming back from it to say what friends call them: needs the server
//               google-stand-in.js says how to start, and never goes to Google. Somebody new by the invite; somebody whose account here was never confirmed. Not in a run of everything.
// People it makes are zt_fd_*; `down` (or the end of a run) takes them and their couches out. Sets Who gets in for each and puts it back.
// Env: BASE; AUTH_DATABASE_URL (local only); GYS_CLOCK_FILE, the file the server's clock reads (the browser's is set to it).
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const { asGoogle } = require("./google-stand-in");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
const OUT = path.resolve(arg("out", ".ui-atlas/front-door/evening"));
const [W, H] = [Number(arg("w", "390")), Number(arg("h", "844"))];
const ONLY = arg("only", null)?.split(",");
const FILM = process.argv.includes("--film");
const COUCH = arg("couch", "The Sunday Couch");
const PARTWAY = arg("partway", "The Traitors");
const INVITE_FAR = Number(arg("invite-far", "0"));
const PASS = "zt-pass-12345";
const TAG = "zt_fd_";
let off = 0;
try {
  const c = JSON.parse(fs.readFileSync(process.env.GYS_CLOCK_FILE || ".ui-atlas/ti/clock.json", "utf8"));
  if (c.at) off = Date.parse(c.at) - c.set;
} catch {
  // The real time.
}
let bad = 0;
const ok = (is, what, saw = "") => {
  if (!is) bad++;
  console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === "" ? "" : `: ${JSON.stringify(saw)}`}`);
};
const signups = (mode) => pool.query("INSERT INTO app_settings (key, value) VALUES ('signups', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [JSON.stringify(mode)]);

/** A phone of theirs. `kept`: what's on it already. */
async function phone(name, { kept = {} } = {}) {
  const t = await open({ width: W, height: H, lean: true, video: FILM ? path.join(OUT, "film") : null });
  const p = t.page;
  p.setDefaultTimeout(45_000);
  await p.clock.install({ time: Date.now() + off });
  await p.clock.resume();
  await p.addInitScript((k) => Object.entries(k).forEach(([a, b]) => localStorage.getItem(a) ?? localStorage.setItem(a, b)), kept);
  // No share sheet here: the link's copied, as on a computer.
  await p.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined, configurable: true }));
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  let n = 0;
  const size = `${W === 390 ? "" : `-${W}`}${H === 844 ? "" : `-${H}`}`;
  const shot = async (what, { full = false, wait = 700 } = {}) => {
    await p.waitForTimeout(wait);
    fs.mkdirSync(OUT, { recursive: true });
    await p.screenshot({ path: path.join(OUT, `${name}-${++n}-${what}${size}.png`), fullPage: full });
  };
  const at = (re) => p.waitForURL(re, { timeout: 60_000 });
  const see = (sel, timeout = 45_000) => p.waitForSelector(sel, { timeout });
  const end = async () => {
    const errors = t.errors.filter((e) => !/401|404|422 .*sign-up|test-art|403 .*me.home/.test(e));
    ok(!errors.length, "no errors", errors.slice(0, 2));
    const video = FILM ? await p.video().path() : null;
    await t.close();
    if (video) fs.renameSync(video, path.join(OUT, "film", `${name}.webm`));
  };
  return { p, shot, at, see, end };
}
/** `--as=Theo,Mia,Ana`: names people have, for pictures (taken out the same). */
const AS = arg("as", "").split(",").filter(Boolean);
const made = [];
const tag = () => {
  const name = AS.shift() ?? TAG + Math.random().toString(36).slice(2, 7);
  made.push(name.toLowerCase());
  return name;
};
const pick = (p, name) => p.locator(`[data-show-wall] [data-pick^="${name}"]`).first().click();
/** Step 1: shows, each with how far. */
async function shows(x, picks) {
  await x.p.goto(`${BASE}/start/1`, { waitUntil: "load", timeout: 120_000 });
  await x.see("[data-show-wall] [data-pick]");
  await x.p.waitForTimeout(1500);
  await x.shot("shows");
  for (const [show, far] of picks) {
    await pick(x.p, show);
    await x.see("[data-how-far]");
    if (show === picks[0][0]) await x.shot("how-far");
    if (typeof far === "number") {
      await x.p.locator(`[data-how-far] [data-episode="${far}"]`).click();
      ok((await x.p.locator("[data-far-line]").innerText()) === `Through Episode ${far}`, "a number tapped says so, and waits for its Done");
      await x.shot("partway");
      await x.p.locator("[data-far-done]").click();
    } else await x.p.locator(`[data-far="${far}"]`).click();
  }
  await x.shot("picked");
  await x.p.locator("[data-next]").click();
}
/** Step 2: a name, and the account. */
async function who(x, name) {
  await x.at(/start\/2/);
  await x.see("[data-who]");
  await x.p.waitForTimeout(800);
  if (name) await x.p.fill("#you-name", name);
  await x.shot("who");
  await x.p.fill("#you-password", PASS);
  await x.p.locator("[data-next]").click();
}
const user = async (username) => (await pool.query('SELECT u.id, u.name, u.approved, s.face, s.colour FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.username = $1', [username.toLowerCase()])).rows[0];

const WALKS = {
  async alone() {
    await signups("open");
    const x = await phone("alone");
    const name = tag();
    await shows(x, [["Survivor", "all"], [PARTWAY, 6]]);
    await who(x, name);
    await x.at(/start\/3/);
    await x.see('[data-people="ask"]');
    await x.shot("who-with");
    await x.p.locator('[data-choice="solo"]').click();
    await x.at(/\/home/);
    await x.see("[data-next-thing]");
    await x.p.waitForTimeout(2500);
    ok(!(await x.p.locator('[role="dialog"]:visible').count()), "nothing comes up over it by itself");
    await x.shot("home");
    await x.shot("home-whole", { full: true });
    const u = await user(name);
    const { rows } = await pool.query("SELECT f.seen_through AS n, s.name FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id WHERE f.user_id = $1 ORDER BY 2", [u.id]);
    ok(rows.length === 2 && rows.every((r) => (r.name.includes(PARTWAY) ? r.n === 6 : r.n > 0)), "both shows are there, as far as they said", rows);
    ok((await x.p.locator('[data-next-thing="game"]').count()) === 1, "just them, they've said: it asks for a game, not who with again");
    await x.p.locator("[data-next-go]").click();
    await x.p.locator('[role="dialog"]:visible').first().waitFor({ timeout: 30_000 });
    await x.shot("game", { wait: 2500 });
    ok((await pool.query("SELECT 1 FROM couch_members WHERE user_id = $1", [u.id])).rowCount === 1, "and has a couch of their own to play it on");
    await x.end();
  },
  async invited() {
    await signups("invites");
    const { rows: [c] } = await pool.query("SELECT c.id, c.name, i.code FROM couches c LEFT JOIN couch_invites i ON i.couch_id = c.id WHERE c.name = $1 ORDER BY c.created_at DESC LIMIT 1", [COUCH]);
    if (!c) return ok(false, `the couch that asks them is up (${COUCH})`);
    let code = c.code;
    if (!code) {
      code = `ZT${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      await pool.query("INSERT INTO couch_invites (couch_id, code, created_by) SELECT $1, $2, user_id FROM couch_members WHERE couch_id = $1 LIMIT 1", [c.id, code]);
    }
    const x = await phone("invited");
    await x.p.goto(`${BASE}/join/${code}`, { waitUntil: "load", timeout: 120_000 });
    await x.see("[data-join-couch]");
    await x.shot("invite", { wait: 2000 });
    await x.p.locator("[data-join-couch]").click();
    await x.see("[data-invite-account]");
    await x.shot("account");
    const name = tag();
    await x.p.fill("#you-name", name);
    await x.p.fill("#you-password", PASS);
    await x.p.locator("[data-who-go]").click();
    await x.see("[data-invite-where]");
    await x.shot("where", { wait: 1200 });
    if (INVITE_FAR) {
      // Partway: a number waits for its Done, as a slip could show them what they haven't seen; the Done's the way in.
      await x.p.locator(`[data-invite-where] [data-episode="${INVITE_FAR}"]`).first().click();
      await x.shot("where-partway");
      ok((await x.p.locator("[data-far-line]").first().innerText()) === `Through Episode ${INVITE_FAR}` && (await x.p.locator("[data-on-couch]").count()) === 0, "a number tapped says so, and lets nobody in by itself");
      await x.p.locator("[data-invite-where] [data-far-done]").first().click();
    } else await x.p.locator('[data-invite-where] [data-far="all"]').first().click();
    await x.see("[data-on-couch]");
    await x.shot("in", { wait: 1500 });
    await x.p.goto(`${BASE}/home`, { waitUntil: "load" });
    await x.see("[data-hub]");
    await x.p.waitForTimeout(3500);
    await x.shot("home");
    ok(!(await x.p.locator('[data-next-thing="people"], [data-next-thing="show"]').count()), "Home asks for neither shows nor people: they have both");
    const u = await user(name);
    ok(u.approved, "the invite let them in");
    ok(!!u.face && !!u.colour, "their face came with them", u);
    await x.end();
  },
  async play() {
    await signups("open");
    const x = await phone("play", { kept: { "gys-play:me": JSON.stringify({ face: "frog.party.open.tongue", colour: "#5089c9", name: "Theo" }) } });
    await shows(x, [["Survivor", "none"]]);
    await x.at(/start\/2/);
    await x.see('[data-you="frog.party.open.tongue"]');
    ok((await x.p.locator("#you-name").inputValue()) === "Theo", "their name and face are the ones they played with");
    const name = tag();
    await who(x, name);
    await x.at(/start\/3/);
    await x.see('[data-people="ask"]');
    await x.p.locator("[data-send]").click();
    await x.see('[data-people="sent"]');
    await x.shot("sent", { wait: 1200 });
    const link = await x.p.evaluate(() => navigator.clipboard.readText()).catch(() => "");
    ok(/\/join\/[A-Z0-9]{6}$/.test(link), "the link's copied, ready to paste", link);
    // Somebody opens it: they sit down while it's looked at.
    const { rows: [m] } = await pool.query("SELECT couch_id FROM couch_members WHERE user_id = $1", [(await user(name)).id]);
    const { rows: [f] } = await pool.query("SELECT id FROM \"user\" WHERE username = 'zt_nd_riley'");
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [m.couch_id, f.id]);
    await x.see('[data-seats="2"]', 30_000);
    await x.shot("sat-down");
    ok(true, "whoever opens it sits down while they look");
    await x.p.locator('[data-choice="solo"]').click();
    await x.at(/start\/4/);
    await x.p.locator('[data-choice="no-game"]').click();
    await x.at(/\/home/);
    await x.see('[data-next-thing="game"]');
    await x.shot("home", { wait: 2500 });
    ok(/with/i.test(await x.p.locator("[data-next-thing] h2").innerText()), "the next thing is a game with them");
    const u = await user(name);
    ok(u.face === "own:frog.party.open.tongue" && u.colour === "#5089c9", "the face is theirs here too", u);
    await x.end();
  },
  async game() {
    await signups("open");
    const x = await phone("game");
    const name = tag();
    const [show, far] = [arg("show", "Survivor"), arg("far", "6")];
    await shows(x, [[show, /^\d+$/.test(far) ? Number(far) : far]]);
    await who(x, name);
    await x.at(/start\/3/);
    await x.see('[data-people="ask"]');
    await x.p.locator("[data-send]").click();
    await x.see('[data-people="sent"]');
    ok((await x.p.locator('[data-choice="solo"]').innerText()) === "Next", "there's one more to answer");
    await x.shot("sent", { wait: 1200 });
    await x.p.locator('[data-choice="solo"]').click();
    await x.at(/start\/4/);
    await x.see("[data-ready]");
    await x.shot("first-game", { wait: 1800 });
    await x.shot("first-game-whole", { full: true });
    const card = () => x.p.locator("[data-ready]").getAttribute("data-ready");
    const dealt = [await card()];
    for (let i = 0; i < 3 && (await x.p.locator("[data-ready-another]").count()); i++) {
      await x.p.locator("[data-ready-another]").click();
      await x.p.waitForTimeout(500);
      dealt.push(await card());
      await x.shot(`another-${i + 1}`);
    }
    console.log(`       dealt ${dealt.join(", ")}`);
    ok(new Set(dealt).size > 1, "another game is another game", dealt);
    // Round to one a single face starts.
    for (let i = 0; i < 12 && !/pick/.test(await x.p.locator("[data-ready]").getAttribute("data-ready-ask")); i++) await x.p.locator("[data-ready-another]").click();
    await x.p.locator("[data-ready-face]").nth(1).click();
    await x.see("[data-made]");
    await x.shot("made", { wait: 1200 });
    ok((await x.p.locator("[data-made] [data-send-it], [data-made] button").count()) > 0, "it's made, and there to send");
    const u = await user(name);
    const { rows } = await pool.query("SELECT l.name FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE m.user_id = $1 AND l.deleted_at IS NULL", [u.id]);
    ok(rows.length === 1, "one tap, one game", rows);
    await x.p.goto(`${BASE}/start/4`, { waitUntil: "load" });
    await x.at(/\/home/);
    ok(true, "asked once: it isn't there to come back to");
    await x.see("[data-hub]");
    await x.shot("home", { wait: 3000 });
    await x.end();
  },
  async waiting() {
    await signups("approve");
    const x = await phone("waiting");
    await shows(x, [[PARTWAY, "all"]]);
    const name = tag();
    await who(x, name);
    await x.at(/start\/3/);
    await x.see("[data-early-access]");
    await x.shot("questions", { wait: 1500 });
    await x.p.locator('[data-ea-heard="friend"]').click();
    await x.p.locator("[data-ea-send]").click();
    await x.see("[data-waiting]");
    await x.shot("list", { wait: 1000 });
    ok((await x.p.locator("[data-play-now]").count()) === 1, "there's something to do meanwhile");
    await x.p.goto(`${BASE}/home`, { waitUntil: "load" });
    await x.at(/start\/3/);
    ok(true, "Home sends them back to the list");
    await x.end();
  },
  async watcher() {
    await signups("open");
    const x = await phone("watcher");
    const name = tag();
    await shows(x, [["Below Deck", "all"]]);
    await who(x, name);
    await x.at(/start\/3/);
    await x.see('[data-people="ask"]');
    // The phone's put down here, and it's another phone that comes back.
    await x.end();
    const y = await phone("watcher-later");
    await y.p.goto(`${BASE}/signin?next=/start`, { waitUntil: "load" });
    await y.p.fill("#signin-identifier", name);
    await y.p.locator('input[type="password"]').fill(PASS);
    await y.p.keyboard.press("Enter");
    await y.at(/start\/3/);
    ok(true, "on another phone it goes on from who with: the shows and the name are said already");
    await y.see('[data-people="ask"]');
    await y.p.locator('[data-choice="solo"]').click();
    await y.at(/\/home/);
    await y.see('[data-next-thing="game"]');
    await y.p.locator("[data-next-no]").click();
    await y.p.waitForTimeout(500);
    ok(!(await y.p.locator("[data-next-thing]").count()), "told no: nothing more is asked");
    await y.p.reload({ waitUntil: "load" });
    await y.see("[data-hub]");
    await y.p.waitForTimeout(3000);
    ok(!(await y.p.locator("[data-next-thing]").count()), "nor the next time");
    await y.shot("home");
    await y.end();
  },
};

/** What a box is, and what's in it. */
const box = (p, id) => p.locator(id).evaluate((e) => ({ type: e.type, value: e.value }));
WALKS.account = async () => {
  await signups("open");
  // Somebody has the name already.
  const taken = "Theo";
  if ((await pool.query("SELECT 1 FROM \"user\" WHERE username LIKE 'theo%' OR username = 'kim'")).rowCount) return ok(false, "nobody here is called Theo or Kim to begin with");
  made.push("theo", "theo2", "theo3", "kim");
  const r = await fetch(`${BASE}/api/auth/sign-up/email`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ name: taken, username: taken, email: "theo.x@no-email.invalid", password: PASS }) });
  ok(r.ok, "somebody has the name", r.status);

  // ---- first run ----
  const x = await phone("account");
  const { p } = x;
  await shows(x, [["Survivor", "none"]]);
  await x.at(/start\/2/);
  await x.see("[data-who]");
  await x.shot("blank", { wait: 1200 });
  await p.locator("#you-name").pressSequentially("Mo", { delay: 60 });
  await p.locator("#you-password").focus();
  await x.see('[data-you-hint="short"] [data-use-name]');
  ok(/^3 letters or more/.test(await p.locator("[data-you-hint]").innerText()), "two letters: said once they've left it, with one that would do", await p.locator("[data-you-hint]").innerText());
  await p.fill("#you-name", "");
  await p.locator("#you-name").pressSequentially("The o B-é", { delay: 60 });
  ok((await box(p, "#you-name")).value === "TheoBe", "a space and a sign go as they're typed, and an accent comes off", await box(p, "#you-name"));
  await p.fill("#you-name", "");
  await p.locator("#you-name").pressSequentially("Theo", { delay: 60 });
  await x.see('[data-use-name="Theo2"]');
  await x.shot("taken");
  await p.locator("[data-use-name]").click();
  ok((await box(p, "#you-name")).value === "Theo2", "one that's free is a tap away");
  await p.locator("#you-password").pressSequentially(PASS, { delay: 30 });
  ok((await box(p, "#you-password")).type === "text", "the password shows as it's typed");
  await p.locator("[data-see-password]").click();
  ok((await box(p, "#you-password")).type === "password", "Hide hides it");
  await x.see("#you-password-again");
  await p.locator("#you-password-again").pressSequentially("zt-pasx", { delay: 20 });
  ok(/Not the same/.test(await p.locator('[data-field-says="you-password-again"]').innerText()), "hidden, it's asked for again, and one that isn't the same is said there and then");
  await x.shot("hidden");
  await p.locator("[data-see-password]").click();
  ok((await box(p, "#you-password")).type === "text", "and Show shows it");
  ok(!(await p.locator("#you-password-again").count()), "shown, once is enough");
  await p.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.visibilityState;
  });
  ok((await box(p, "#you-password")).type === "password", "put down and picked up, it's hidden");
  await p.locator("[data-see-password]").click();
  const slip = `${TAG}t@gmial.com`;
  await p.locator("#you-email").pressSequentially(slip, { delay: 10 });
  await p.locator("[data-who-go]").click();
  await x.see("[data-email-slip]");
  await p.waitForTimeout(1500);
  ok(/start\/2/.test(p.url()) && !(await user("Theo2")), "a slip in the email: asked before going on");
  await x.shot("slip");
  // It's ignored here, so there's one to put right.
  await p.locator("[data-slip-no]").click();
  await p.locator("[data-who-go]").click();
  await x.at(/start\/3/);
  const u = await user("Theo2");
  ok(u?.name === "Theo2", "what they typed is what friends see", u);
  await x.end();

  // ---- a friend's link ----
  await signups("invites");
  const { rows: [c] } = await pool.query("SELECT code FROM couch_invites i JOIN couches c ON c.id = i.couch_id WHERE $1 = '' OR c.name = $1 LIMIT 1", [arg("couch", "")]);
  if (!c) ok(false, "a couch with a link");
  else {
    const y = await phone("account-link", { kept: { "gys-play:me": JSON.stringify({ face: "frog.party.open.tongue", colour: "#5089c9", name: "Kim" }) } });
    await y.p.goto(`${BASE}/join/${c.code}`, { waitUntil: "load", timeout: 120_000 });
    await y.see("[data-join-couch]");
    await y.p.waitForTimeout(1500);
    await y.p.locator("[data-join-couch]").click();
    await y.see("[data-invite-account] #you-name");
    ok((await box(y.p, "#you-name")).value === "Kim", "the name they played with at /play is in it");
    await y.shot("sheet", { wait: 1200 });
    await y.p.fill("#you-password", "short");
    await y.p.locator("[data-who-go]").click();
    await y.see('[data-field-says="you-password"]');
    ok(true, "too short is said beside the password");
    await y.p.fill("#you-password", PASS);
    await y.p.fill("#you-email", slip);
    await y.p.locator("[data-who-go]").click();
    await y.see("[data-email-slip]");
    await y.p.locator("[data-slip-no]").click();
    await y.p.locator("[data-who-go]").click();
    await y.see('[data-field-says="you-email"]');
    await y.shot("same-email");
    await y.p.fill("#you-email", "");
    await y.p.locator("[data-who-go]").click();
    await y.see("[data-invite-where], [data-on-couch]");
    ok((await user("Kim"))?.name === "Kim", "in, by the link");
    await y.end();
  }

  // ---- signing in ----
  const z = await phone("account-back");
  await z.p.goto(`${BASE}/signin`, { waitUntil: "load", timeout: 120_000 });
  await z.p.waitForTimeout(1500);
  const right = `${TAG}t@example.invalid`;
  await z.p.fill("#signin-identifier", slip.replace("gmial", "gmail"));
  await z.p.fill("#signin-password", "not-the-one");
  ok((await box(z.p, "#signin-password")).type === "password", "signing in, it's hidden");
  await z.p.locator('button[type="submit"]').click();
  await z.see("[data-refused]");
  await z.shot("refused");
  await z.p.locator("[data-new-one]").click();
  await z.see("[data-forgot-sheet] [data-send-link]");
  ok((await z.p.locator("[data-send-link]").innerText()).includes(slip.replace("gmial", "gmail")), "a new password's one more tap, with the email they typed");
  await z.shot("new-one", { wait: 900 });
  await z.p.goBack();
  await z.p.waitForTimeout(800);
  await z.p.fill("#signin-identifier", "theo 2");
  await z.p.fill("#signin-password", PASS);
  await z.p.locator("[data-see-password]").click();
  await z.shot("show");
  await z.p.locator('button[type="submit"]').click();
  await z.at(/\/(home|start)/);
  ok(true, "the right one, in small letters and with a space in it: in");

  // ---- Settings ----
  await z.p.goto(`${BASE}/settings?page=account`, { waitUntil: "load", timeout: 120_000 });
  await z.see('[data-row="email-again"]');
  ok(/Not confirmed/.test(await z.p.locator('[data-row="email"]').innerText()), "the email's row says it isn't confirmed");
  ok(/Theo2/.test(await z.p.locator('[data-row="name"]').innerText()), "and what they sign in as is as they typed it");
  await z.shot("settings", { wait: 1500 });
  await z.p.locator('[data-row="email-again"]').click();
  await z.p.getByText(/^Sent/).first().waitFor();
  await z.p.locator('[data-row="email"]').click();
  await z.see("[data-email-sheet]");
  await z.p.waitForTimeout(1200);
  await z.shot("settings-email");
  await z.p.fill("#my-email", right);
  await z.p.locator("[data-email-save]").click();
  await z.p.locator("[data-email-sheet]").waitFor({ state: "hidden" });
  const now = (await pool.query("SELECT email, \"emailVerified\" AS ok FROM \"user\" WHERE username = 'theo2'")).rows[0];
  ok(now.email === right && !now.ok, "put right, and unconfirmed till its own is opened", now);
  await z.see(`[data-row="email"]:has-text("${right}")`);
  await z.shot("settings-after", { wait: 1200 });
  await z.p.locator('[data-row="password"]').click();
  await z.see("[data-password-sheet]");
  await z.p.fill("#pw-next", "a-new-one-9");
  await z.shot("settings-password", { wait: 1200 });
  ok((await box(z.p, "#pw-next")).type === "text" && (await box(z.p, "#pw-current")).type === "password", "Change password: the new one shows, the one there is doesn't");

  // ---- the desk ----
  await pool.query("UPDATE \"user\" SET role = 'admin', approved = true WHERE username = 'theo'");
  await z.end();
  const d = await open({ user: "theo", pass: PASS, width: W, height: H, lean: true });
  await d.page.goto(`${BASE}/desk/person/${u.id}`, { waitUntil: "load", timeout: 120_000 });
  const line = d.page.locator('[data-desk-row="account"], [data-row="account"], button:has-text("Name and email")').first();
  await line.waitFor({ timeout: 60_000 });
  ok(/not confirmed/.test(await line.innerText()), "the desk says it isn't confirmed", await line.innerText());
  await line.scrollIntoViewIfNeeded();
  await line.click();
  await d.page.waitForSelector("[data-account-sheet]");
  await d.page.waitForTimeout(1200);
  await d.page.screenshot({ path: path.join(OUT, `account-desk-${W}.png`) });
  await d.close();
};

WALKS.google = async () => {
  await signups("open");
  const { rows: [c] } = await pool.query("SELECT code FROM couch_invites i JOIN couches c ON c.id = i.couch_id WHERE $1 = '' OR c.name = $1 LIMIT 1", [arg("couch", "")]);
  const x = await phone("google");
  await shows(x, [["Survivor", "none"]]);
  await x.see("[data-google-first]");
  await x.shot("first-run", { wait: 1200 });
  await x.p.locator("[data-by-hand]").click();
  await x.see("[data-who] #you-password");
  await x.shot("by-hand", { wait: 900 });
  await x.p.fill("#you-name", "Fay");
  await x.p.fill("#you-password", PASS);
  await x.p.fill("#you-email", "fay@gmial.com");
  await x.p.locator("[data-who-go]").click();
  await x.see("[data-email-slip]");
  const [ask, foot] = [await x.p.locator("[data-slip-yes]").boundingBox(), await x.p.locator("[data-who-go]").boundingBox()];
  ok(ask.y + ask.height <= foot.y, "the slip's question is clear of the button at the foot", [ask, foot]);
  await x.shot("slip");
  await x.p.goto(`${BASE}/join/${c.code}`, { waitUntil: "load" });
  await x.see("[data-join-couch]");
  await x.p.waitForTimeout(1500);
  await x.p.locator("[data-join-couch]").click();
  await x.see("[data-invite-account] [data-google]");
  await x.shot("invite", { wait: 1200 });
  await x.p.goto(`${BASE}/signin`, { waitUntil: "load" });
  await x.see("[data-google]");
  await x.shot("signin", { wait: 1200 });
  // Somebody new, by the invite: one tap, and back to say what friends call them.
  made.push("fay", "fay2");
  await asGoogle(x.p, { sub: "zt-fd-1", email: `${TAG}g@example.invalid`, email_verified: true, name: "Fay Example" });
  await x.p.goto(`${BASE}/join/${c.code}`, { waitUntil: "load" });
  await x.see("[data-join-couch]");
  await x.p.waitForTimeout(1500);
  await x.p.locator("[data-join-couch]").click();
  await x.p.locator("[data-invite-account] [data-google]").click();
  await x.at(/welcome=1/);
  await x.see("[data-who] #you-name");
  ok((await box(x.p, "#you-name")).value === "Fay" && !(await x.p.locator("#you-password").count()), "back from Google: what friends call them, filled in, and nothing else to type");
  await x.shot("back", { wait: 1200 });
  await x.p.locator("[data-who-go]").click();
  await x.see("[data-invite-where], [data-on-couch]");
  await x.shot("next", { wait: 1200 });
  ok(!!(await user("Fay")), "one tap, and on with the invite");
  await x.end();
  // Somebody whose account here has the address and never confirmed it: straight in on it, and its old password's gone.
  const old = tag();
  await fetch(`${BASE}/api/auth/sign-up/email`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ name: old, username: old, email: `${TAG}old@example.invalid`, password: PASS }) });
  await pool.query('UPDATE "user" SET approved = true WHERE username = $1', [old.toLowerCase()]);
  const y = await phone("google-old");
  await asGoogle(y.p, { sub: "zt-fd-2", email: `${TAG}old@example.invalid`, email_verified: true, name: "Rose Example" });
  await y.p.goto(`${BASE}/signin`, { waitUntil: "load" });
  await y.p.waitForTimeout(1500);
  await y.p.locator("[data-google]").click();
  await y.at((u) => u.origin === new URL(BASE).origin && !/signin|api/.test(u.pathname));
  await y.p.waitForTimeout(3000);
  await y.shot("in");
  ok(!/error/.test(y.p.url()), "no error: in", y.p.url());
  await y.p.goto(`${BASE}/settings?page=account`, { waitUntil: "load" });
  await y.see('[data-row="email"]');
  const says = await y.p.locator('[data-rows="sign-in"]').innerText();
  ok(says.toLowerCase().includes(old.toLowerCase()) && !/Not confirmed/.test(says) && /Choose a password/.test(says) && /Linked/.test(says), "the account they had, confirmed, with Google on it and the old password gone", says);
  await y.shot("settings", { wait: 1200 });
  await y.end();
};

async function down() {
  const { rows } = await pool.query('SELECT id FROM "user" WHERE username LIKE $1 OR username = ANY($2) OR email LIKE $1', [`${TAG}%`, made]);
  const ids = rows.map((r) => r.id);
  if (!ids.length) return;
  const couches = (await pool.query("SELECT id FROM couches WHERE owner_id = ANY($1) OR created_by = ANY($1)", [ids]).catch(() => pool.query("SELECT DISTINCT couch_id AS id FROM couch_members WHERE user_id = ANY($1) AND role = 'owner'", [ids]))).rows.map((r) => r.id);
  await pool.query("DELETE FROM leagues WHERE couch_id = ANY($1)", [couches]).catch((e) => console.log("games left:", e.message));
  await pool.query("DELETE FROM couches WHERE id = ANY($1)", [couches]).catch((e) => console.log("couches left:", e.message));
  await pool.query('DELETE FROM "user" WHERE id = ANY($1)', [ids]).catch((e) => console.log("people left:", e.message));
  console.log(`${ids.length} people and ${couches.length} couches taken out`);
}

(async () => {
  if (process.argv[2] === "down") return down();
  const { rows: [was] } = await pool.query("SELECT value FROM app_settings WHERE key = 'signups'");
  try {
    for (const [name, walk] of Object.entries(WALKS)) {
      if (ONLY ? !ONLY.includes(name) : name === "google") continue;
      console.log(name);
      await walk().catch((e) => ok(false, "it got to its end", e.message.split("\n").slice(0, 6).join(" ")));
    }
  } finally {
    if (was) await pool.query("UPDATE app_settings SET value = $1 WHERE key = 'signups'", [JSON.stringify(was.value)]);
    else await pool.query("DELETE FROM app_settings WHERE key = 'signups'");
    if (!process.argv.includes("--keep")) await down();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exitCode = bad ? 1 : 0;
})()
  .catch((e) => ((process.exitCode = 1), console.error(e)))
  .finally(() => pool.end())
  // A part that failed has left its browser open, which by itself keeps this running for good, and the browser with it.
  .finally(() => process.exit());
