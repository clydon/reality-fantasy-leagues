/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: a new person's first evening walked in a browser (docs/PLAN-front-door.md part 2), six ways, a picture a step, and what each has to
// be true of. Against a dev server on a local database with the hub round's world up (hub-round-world.js, scene a) and its moment on the server's clock;
// or on any local copy with Survivor and Below Deck in it, at the real time, with a couch to be asked to (new-fixture.js up, --couch="ZT Survivor 51")
// and a show on now with seven or more episodes out (--partway="Below Deck"):
//
//   node --env-file=.env.local scripts/dev-test/first-evening-walk.js [--only=alone,invited,play,game,waiting,watcher] [--out=.ui-atlas/front-door/evening]
//        [--w=390] [--h=844] [--film] [--as=Theo,Mia] [--couch="The Sunday Couch"] [--partway="The Traitors"]
//        [--invite-far=2]   the friend's link answered partway, in place of all caught up
//     alone     nobody to play with: two shows, a name, Just me, then Home and its one next thing: a game, asked of them alone
//     invited   a friend's link: their name, how far they are, the couch, and nothing asked twice
//     play      came from gameyourshow.com/play: the same name and animal, a link sent, the code to say, no game just now
//     game      a link sent, then a first game: another one dealt, a face tapped, sent on, and Home says what's next (needs no world but a local copy's shows)
//     waiting   not let in yet: the two questions, the list, and something to do meanwhile
//     watcher   follows shows, wants no game: what's asked goes away and stays away; and back on another phone, /start goes on from what isn't answered
// People it makes are zt_fd_*; `down` (or the end of a run) takes them and their couches out. Sets Who gets in for each and puts it back.
// Env: BASE; AUTH_DATABASE_URL (local only); GYS_CLOCK_FILE, the file the server's clock reads (the browser's is set to it).
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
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
    const errors = t.errors.filter((e) => !/401|404|test-art|403 .*me.home/.test(e));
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
    ok(!!u.face && !!u.colour, "their animal came with them", u);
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

async function down() {
  const { rows } = await pool.query('SELECT id FROM "user" WHERE username LIKE $1 OR username = ANY($2)', [`${TAG}%`, made]);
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
      if (ONLY && !ONLY.includes(name)) continue;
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
