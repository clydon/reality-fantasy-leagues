// Dev-only check that a face never guesses on a cold load (release 1.3; the user, 2026-12-21: "issue with user faces on first load my
// face flashes as one of those generated faces, but I set mine to a picture"). Before, the header's avatar drew the face a person's id
// makes until the home read came in with their choice. Now your own face comes with the page (the signed-in layout reads it with your
// session: lib/server/own-face.ts) and anyone else's is a quiet block (data-face="pending") until the home read says what they chose.
//
// Three zt people on one couch ("ZT first paint"), each a different choice:
//   zt_fp_pic   an uploaded picture (a made-up teal square, never a real one)
//   zt_fp_peep  an animal picked from the bunch (animal:owl)
//   zt_fp_init  their initial
// Each signs in on a new phone (nothing kept: a cold load) and opens each page (--pages, default home,settings) with the home and
// profile reads held --delay ms (default 2500). From the first byte the page parses to the loaded page, every face tile marked with its
// owner (data-face-of: ui/bars.tsx Avatar, show/people-look.tsx PersonTile/PersonFill, settings/sheets.tsx FaceTile) is watched
// (a MutationObserver installed before the page's own scripts), and every look it takes is judged against its owner's choice:
//   picture  never the face their id makes, never a letter (under the picture while it loads: their colour alone)
//   peep     only the owl, never another animal (their id's), never a letter
//   own      their default: an animal (the one their couches resolve them to), never a letter
//   initial  never a drawn face, never a picture
// A quiet block is always fine. Then the viewer's own avatar in the header must have landed on their choice, and on Settings, the
// profile sheet (opened with its read held) must never guess either. With "game" in --pages, new-fixture's zt_nd couch is put up too
// (alex a picture, riley the owl, jordan an initial, sam his default animal) and alex, riley and jordan each open the Lineup League's
// page cold: everyone's faces there, from the home read.
//
//   node scripts/dev-test/check-face-first-paint.js [run | up | down] [--delay=2500] [--pages=home,settings,game] [--keep] [--shots=<dir>]
//
// Needs the dev server (BASE, from .env.local) and the local database (it refuses any other). Rows: the three accounts (ids zt-fp-*),
// their settings and the picture, and the couch; `run` takes the last run's down first and its own down at the end unless --keep.
// --shots=<dir> writes each viewer's page early and late while the reads are held, and once they're in (the release story's frames).
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const sharp = require("sharp");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { open, BASE } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
const PASSWORD = "zt-pass-12345";
const COUCH = "ZT first paint";
const PEOPLE = [
  { key: "pic", name: "Pia", choice: "picture" },
  { key: "peep", name: "Pete", choice: "peep" },
  { key: "init", name: "Ivy", choice: "initial" },
];
const PEEP = "owl";
const idOf = (p) => `zt-fp-${p.key}`;
const userOf = (p) => `zt_fp_${p.key}`;

const arg = (name, dflt) => {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : dflt;
};
const DELAY = Number(arg("delay", "2500"));
const PAGES = arg("pages", "home,settings,game").split(",").filter(Boolean);
const SHOTS = arg("shots", null);
const KEEP = process.argv.includes("--keep");
const CMD = process.argv.slice(2).find((x) => !x.startsWith("--")) ?? "run";

let failures = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `\n      ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
};

async function down(pool) {
  await pool.query("DELETE FROM couches WHERE name = $1", [COUCH]);
  const ids = PEOPLE.map(idOf);
  await pool.query("DELETE FROM user_pictures WHERE user_id = ANY($1)", [ids]);
  await pool.query("DELETE FROM user_settings WHERE user_id = ANY($1)", [ids]);
  await pool.query('DELETE FROM session WHERE "userId" = ANY($1)', [ids]);
  await pool.query('DELETE FROM account WHERE "userId" = ANY($1)', [ids]);
  await pool.query('DELETE FROM "user" WHERE id = ANY($1)', [ids]);
}

async function up(pool) {
  await down(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  for (const p of PEOPLE) {
    await pool.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, true, $4, $4, 'user', true, now(), now())`,
      [idOf(p), p.name, `${userOf(p)}@example.invalid`, userOf(p)]
    );
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [
      crypto.randomUUID(), idOf(p), hash,
    ]);
    const face = p.choice === "peep" ? `animal:${PEEP}` : p.choice === "initial" ? "initial" : null;
    // The tour seen, so Home is Home (the gys_tour cookie does the same for the browser).
    await pool.query("INSERT INTO user_settings (user_id, face, tour_seen_at) VALUES ($1, $2, now())", [idOf(p), face]);
  }
  // A made-up picture: a teal square with a darker disc, nobody's face.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#2a9d8f"/><circle cx="128" cy="112" r="56" fill="#1d6f65"/><rect x="48" y="184" width="160" height="72" rx="36" fill="#1d6f65"/></svg>`;
  const jpeg = await sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer();
  await pool.query("INSERT INTO user_pictures (user_id, picture, type, updated_at) VALUES ($1, $2, 'image/jpeg', now())", [idOf(PEOPLE[0]), jpeg]);
  const couch = (await pool.query("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [COUCH, idOf(PEOPLE[0])])).rows[0].id;
  for (const [i, p] of PEOPLE.entries())
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, $3, 'couch')", [couch, idOf(p), i ? "member" : "owner"]);
  return couch;
}

// Installed before the page's scripts: every face tile's looks, from the first parsed node on.
const WATCH = () => {
  const seen = new Map();
  window.__faceLooks = [];
  const t0 = performance.now();
  // An animal's drawing (never the robot: a computer player's).
  const isFace = (src) => src.includes("/art/faces/") && !src.endsWith("/robot.svg");
  const look = (el) => {
    const imgs = [...el.querySelectorAll("img")];
    const art = imgs.find((i) => isFace(i.getAttribute("src") || ""));
    const pic = imgs.some((i) => (i.getAttribute("src") || "").includes("/picture"));
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
    const pending = el.getAttribute("data-face") === "pending" || el.getAttribute("data-profile-face") === "pending";
    return { id: el.getAttribute("data-face-of"), art: art ? art.getAttribute("src") : null, pic, text, pending };
  };
  const scan = () => {
    for (const el of document.querySelectorAll("[data-face-of]")) {
      const l = look(el);
      if (!l.id) continue;
      const k = `${l.id}|${l.art ? l.art.length + l.art.slice(-80) : ""}|${l.pic}|${l.text}|${l.pending}`;
      if (seen.has(k)) continue;
      seen.set(k, true);
      window.__faceLooks.push({ ...l, at: Math.round(performance.now() - t0) });
    }
  };
  new MutationObserver(scan).observe(document, { childList: true, subtree: true, attributes: true, characterData: true });
  document.addEventListener("DOMContentLoaded", scan);
};

/** What's wrong with one look of `owner`'s tile ({ choice, own, peep }: their choice, the drawing their default resolves to and the
 *  owl's), or null. */
function wrong(owner, l) {
  if (l.pending) return l.art || l.pic || l.text ? `a pending block that shows something (${l.text || (l.art ? "art" : "picture")})` : null;
  if (owner.choice === "picture") {
    if (l.art) return l.art === owner.own ? "the face their id makes" : "a drawn face";
    if (l.text) return `the letter ${l.text}`;
    return null;
  }
  if (owner.choice === "peep" || owner.choice === "own") {
    const want = owner.choice === "peep" ? owner.peep : owner.own;
    if (l.art && l.art !== want) return l.art === owner.own ? "the face their id makes" : "another drawn face";
    if (l.text) return `the letter ${l.text}`;
    if (l.pic) return "a picture";
    return null;
  }
  if (l.art) return l.art === owner.own ? "the face their id makes" : "a drawn face";
  if (l.pic) return "a picture";
  return null;
}

/** The look a tile should land on once everything's in. */
const landed = (owner, l) =>
  !l.pending && (owner.choice === "picture" ? l.pic : owner.choice === "peep" ? l.art === owner.peep : owner.choice === "own" ? l.art === owner.own : !!l.text && !l.art && !l.pic);

/** Every face tile on the page now, as WATCH reads one. */
const tilesNow = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll("[data-face-of]")].map((el) => {
      const imgs = [...el.querySelectorAll("img")];
      return {
        id: el.getAttribute("data-face-of"),
        art: imgs.find((i) => (i.getAttribute("src") || "").includes("/art/faces/") && !(i.getAttribute("src") || "").endsWith("/robot.svg"))?.getAttribute("src") ?? null,
        pic: imgs.some((i) => (i.getAttribute("src") || "").includes("/picture")),
        text: [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim(),
        pending: el.getAttribute("data-face") === "pending" || el.getAttribute("data-profile-face") === "pending",
      };
    })
  );

/** One cold load: `viewer` ({ key, user, id, choice }) opens `url` on a new phone with the face reads held; every look judged by `owners`. */
async function visit(viewer, page, url, owners) {
  const { page: p, errors, close } = await open({ user: viewer.user, pass: PASSWORD, width: 390, height: 844, motion: "off" });
  try {
    await p.addInitScript(WATCH);
    let held = 0;
    // Direct, or inside one call per screen (/api/screen?p=...: data.ts get()).
    const FACE_READ = /\/api\/me\/(home|profile)(\?|$)/;
    const faceRead = (u) => FACE_READ.test(u.pathname + "?") || (u.pathname === "/api/screen" && FACE_READ.test(decodeURIComponent(u.search)));
    await p.route(faceRead, async (r) => {
      held++;
      await new Promise((ok) => setTimeout(ok, DELAY));
      await r.continue().catch(() => {});
    });
    await p.goto(BASE + url, { waitUntil: "domcontentloaded" });
    const tag = `${viewer.key} · ${page}`;
    if (SHOTS) {
      await p.waitForTimeout(Math.min(700, DELAY / 3));
      fs.mkdirSync(SHOTS, { recursive: true });
      await p.screenshot({ path: path.join(SHOTS, `${viewer.key}-${page}-held.png`) });
    }
    // Late in the hold (the reads still out), then loaded: the reads let through and the page settled on them.
    if (SHOTS && DELAY > 1500) {
      await p.waitForTimeout(DELAY - 700 - 400);
      await p.screenshot({ path: path.join(SHOTS, `${viewer.key}-${page}-held-late.png`) });
      await p.waitForTimeout(2900);
    } else await p.waitForTimeout(DELAY + 2500);
    await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    if (page === "settings") {
      // The profile sheet: its big face is yours (the face picker's and a tried-on face are offers, not marked as yours).
      const edit = p.locator("[data-edit-profile]").first();
      if (await edit.count()) {
        await edit.click();
        await p.locator("[data-profile-sheet]").waitFor({ timeout: 10000 }).catch(() => {});
        await p.waitForTimeout(800);
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${viewer.key}-${page}-sheet.png`) });
      } else check(false, `${tag}: Your settings' profile row ([data-edit-profile]) not found`);
    }
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${viewer.key}-${page}-loaded.png`) });
    const looks = (await p.evaluate(() => window.__faceLooks)).filter((l) => owners.has(l.id));
    const bad = looks.map((l) => ({ l, why: wrong(owners.get(l.id), l) })).filter((x) => x.why);
    check(!bad.length, `${tag}: no face guessed (${looks.length} looks of ${new Set(looks.map((l) => l.id)).size} people's tiles; reads held ${DELAY} ms ×${held})`,
      bad.slice(0, 4).map((x) => `${owners.get(x.l.id).key} at ${x.l.at} ms: ${x.why}`).join("; "));
    const quiet = new Set(looks.filter((l) => l.pending && l.id !== viewer.id).map((l) => owners.get(l.id).key));
    if (quiet.size) console.log(`      quiet until the home read: ${[...quiet].join(", ")}`);
    // Your own face: right from its first look (it never waits on the home read).
    const mine = looks.filter((l) => l.id === viewer.id);
    if (page !== "settings") check(mine.length > 0 && !mine[0].pending && !wrong(owners.get(viewer.id), mine[0]), `${tag}: your own face's first look is your choice, not a block or a guess`, mine[0] ?? "no tile of yours seen");
    // Every tile landed on its owner's choice once the reads are in (a letter on someone out of the game is theirs too: shown, not judged).
    const now = (await tilesNow(p)).filter((l) => owners.has(l.id));
    const stuck = now.filter((l) => !landed(owners.get(l.id), l) && !(l.text && !l.pending));
    check(now.some((l) => l.id === viewer.id) && !stuck.length, `${tag}: every face landed on its choice (${now.length} tiles)`,
      stuck.slice(0, 3).map((l) => `${owners.get(l.id).key}: ${l.pending ? "still a block" : l.art ? "art" : l.pic ? "picture" : "empty"}`).join("; ") || "no tile of yours");
    const errs = errors.filter((e) => !/Failed to load resource/.test(e));
    if (errs.length) console.log(`      page errors: ${errs.slice(0, 3).join(" | ")}`);
  } finally {
    await close();
  }
}

// The game page's world: new-fixture's zt_nd couch (alex, riley, jordan, sam, casey on three games), four given our choices.
const ND = { alex: "picture", riley: "peep", jordan: "initial", sam: "own" };
async function upGame(pool) {
  const nd = require("./new-fixture");
  const world = await nd.up(pool);
  const pic = (await pool.query("SELECT picture FROM user_pictures WHERE user_id = $1", [idOf(PEOPLE[0])])).rows[0].picture;
  for (const [who, choice] of Object.entries(ND)) {
    const uid = world.users[who];
    const face = choice === "peep" ? `animal:${PEEP}` : choice === "initial" ? "initial" : null;
    await pool.query("INSERT INTO user_settings (user_id, face, tour_seen_at) VALUES ($1, $2, now()) ON CONFLICT (user_id) DO UPDATE SET face = $2, tour_seen_at = now()", [uid, face]);
    if (choice === "picture")
      await pool.query("INSERT INTO user_pictures (user_id, picture, type, updated_at) VALUES ($1, $2, 'image/jpeg', now()) ON CONFLICT (user_id) DO UPDATE SET picture = $2, updated_at = now()", [uid, pic]);
  }
  return { nd, world };
}

async function main() {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-face-first-paint runs against a local database only");
  const pool = new Pool({ connectionString: DB });
  try {
    if (CMD === "down") {
      await down(pool);
      if (PAGES.includes("game")) await require("./new-fixture").down(pool);
      return void console.log(`down: the zt_fp people and their couch removed${PAGES.includes("game") ? ", and new-fixture's zt_nd couch" : ""}`);
    }
    await up(pool);
    const game = PAGES.includes("game") ? await upGame(pool) : null;
    if (CMD === "up") return void console.log(`up: ${PEOPLE.map(userOf).join(", ")} (password ${PASSWORD}) on "${COUCH}"${game ? "; zt_nd_alex, riley, jordan with a picture, the owl, an initial" : ""}`);
    const { faceSrc, resolveFaces } = jiti("../../src/lib/faces.ts");
    // Each one's default as their couches resolve it (one animal each: lib/faces.ts), as the app draws it.
    const drawnOf = async (ids) => {
      const { rows } = await pool.query("SELECT u.id, s.face FROM \"user\" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = ANY($1)", [ids]);
      const d = resolveFaces(rows.map((r) => ({ id: r.id, face: r.face })));
      return (id) => { const f = d.get(id); return f && f !== "initial" ? faceSrc(f.slice(f.indexOf(":") + 1)) : null; };
    };
    const fp = await drawnOf(PEOPLE.map(idOf));
    const owners = new Map(PEOPLE.map((p) => [idOf(p), { key: p.key, choice: p.choice, own: fp(idOf(p)), peep: faceSrc(PEEP) }]));
    for (const page of PAGES.filter((x) => x !== "game"))
      for (const v of PEOPLE) await visit({ key: v.key, user: userOf(v), id: idOf(v), choice: v.choice }, page, page === "settings" ? "/settings" : "/", owners);
    if (game) {
      const { nd, world } = game;
      const ndOwn = await drawnOf(Object.values(world.users));
      for (const who of Object.keys(world.users)) owners.set(world.users[who], { key: who, choice: ND[who] ?? "own", own: ndOwn(world.users[who]), peep: faceSrc(PEEP) });
      // The Lineup League's page: its table and lineups name everyone, their faces from the home read.
      for (const who of ["alex", "riley", "jordan"])
        await visit({ key: who, user: nd.username(who), id: world.users[who], choice: ND[who] }, "game", `/show/${world.seasonId}/games?game=${encodeURIComponent(world.leagues.lineup)}`, owners);
      if (!KEEP) await nd.down(pool);
    }
    if (!KEEP) await down(pool);
  } finally {
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exitCode = failures ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
