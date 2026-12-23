/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a note left for a friend at an episode is read by nobody it isn't between, and by whoever it's for no sooner than they're there
// (docs/PLAN-hub.md, slice 5; src/lib/server/episode-notes.ts), on the world hub-i-world.js has up at stage A3.
//   BASE=http://localhost:3035 node scripts/dev-test/check-episode-notes.js
// riley leaves alex a note at Episode 9 of The Traitors, with a phrase of its own in it. Then everything that returns the couch's words (its read, the
// show's chat and its earlier messages, each game's chat on it, the unread counts, the feed, the bell, the Episodes tab, the show, this week,
// Home and its page) is read as alex behind it, at it, past it and moved back behind it; as casey, on the couch; as somebody off it; and as an admin
// looking as alex. Leaving one says nothing anywhere: no chat line, no notice, nothing queued.
// And what's refused: at an episode the writer hasn't seen, or whoever it's for has; from or to someone who keeps where they are to themselves or
// watches it privately; to somebody off the couch, or yourself; on a sport; nothing, or too much, said; opening one early, or somebody else's; taking
// back one that's been read, or somebody else's.
// Needs the app at BASE on the world's clock and a local database; writes to zt_hi_ people's rows only, and puts back what it changes. Exit 1
// on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const BASE = process.env.BASE || "http://localhost:3035";
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "world.json"), "utf8"));
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
if (WORLD.stage !== "A3") throw new Error("needs hub-i-world.js up --stage=A3");
const pool = new Pool({ connectionString: url });
const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
const { alex, riley, casey } = WORLD.users;
const couch = WORLD.couchId;
const season = WORLD.seasons["the-traitors"].seasonId;
const WORDS = "zqxnote the feast is all of it";

const silent = new Set();
let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 500)})`}`);
  if (!ok) failed++;
};
const caller = (cookie) => async (method, p, body) => {
  const r = await fetch(`${BASE}${p}`, { method, headers: { cookie, origin: BASE, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
  const text = await r.text();
  return { status: r.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
};
async function signIn(who) {
  const res = await fetch(`${BASE}/api/auth/sign-in/username`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ username: `zt_hi_${who}`, password: "zt-pass-12345" }) });
  if (!res.ok) throw new Error(`sign in ${who}: ${res.status}`);
  return caller(res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "));
}

(async () => {
  const people = { alex: await signIn("alex"), riley: await signIn("riley"), casey: await signIn("casey") };
  const games = (await q("SELECT id FROM leagues WHERE couch_id = $1", [couch])).map((r) => r.id);
  const before = await q("SELECT * FROM show_follows WHERE user_id = ANY($1::text[])", [[alex, riley, casey]]);
  const tokens = [];
  const set = (who, n, id = season) => q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [who, id, n]);
  const leave = (as, body) => as("POST", `/api/couches/${couch}/notes`, { seasonId: season, episode: 9, text: WORDS, ...body });
  /** Every read there is that returns something the couch said, whole. */
  const everything = async (as) => {
    const chat = await as("GET", `/api/seasons/${season}/chat?couch=${couch}`);
    const last = chat.json?.messages?.at(-1);
    const paths = {
      hub: `/api/couches/${couch}/hub`,
      earlier: `/api/seasons/${season}/chat?couch=${couch}${last ? `&before=${last.id}` : ""}`,
      episodes: `/api/seasons/${season}/episodes?couch=${couch}`,
      episode: `/api/seasons/${season}/episodes/9?couch=${couch}`,
      space: `/api/seasons/${season}/space?couch=${couch}`,
      gifs: `/api/seasons/${season}/gifs/9?couch=${couch}`,
      week: `/api/couches/${couch}/this-week`,
      bell: "/api/me/notifications",
      home: "/api/me/home",
      page: "/home",
      showPage: `/show/${season}/chat`,
      ...Object.fromEntries(games.flatMap((g, i) => [[`game${i}`, `/api/leagues/${g}/chat`], [`unread${i}`, `/api/leagues/${g}/chat/unread`]])),
    };
    const out = { chat };
    for (const [k, p] of Object.entries(paths)) out[k] = await as("GET", p);
    // One that isn't answering says nothing, and proves nothing.
    for (const [k, x] of Object.entries(out)) if (x.status !== 200 && !silent.has(k)) (silent.add(k), console.log(`      (${k} answers ${x.status}: ${x.text.slice(0, 80)})`));
    return out;
  };
  const says = (r) => Object.entries(r).filter(([, x]) => x.text.includes("zqxnote")).map(([k]) => k);
  const notes = async (as) => (await as("GET", `/api/couches/${couch}/hub`)).json?.notes ?? { waiting: [], found: [], left: [] };
  const counts = async () => (await q("SELECT (SELECT count(*) FROM chat_messages) AS chat, (SELECT count(*) FROM notifications) AS bell, (SELECT count(*) FROM reminder_log) AS sent"))[0];
  const back = () => q("DELETE FROM episode_notes WHERE couch_id = $1", [couch]);
  try {
    await back();
    await set(alex, 8);
    await set(riley, 9);
    await set(casey, 8);
    const quiet = await counts();
    const made = await leave(people.riley, { to: alex });
    check(made.status === 200 && !!made.json.id, "riley leaves alex one at Episode 9", made.text);
    const id = made.json.id;
    check(JSON.stringify(await counts()) === JSON.stringify(quiet), "nothing said in a chat, on a bell or to a phone");

    let r = await everything(people.alex);
    check(r.hub.status === 200 && !says(r).length, `alex, at 8: no word of it in any of ${Object.keys(r).length} reads`, says(r));
    check(JSON.stringify(r.hub.json.notes) === JSON.stringify({ waiting: [{ userId: riley, seasonId: season, episode: 9, n: 1 }], found: [], left: [] }), "only that one of riley's waits at 9", r.hub.json.notes);
    check((await people.alex("POST", `/api/couches/${couch}/notes/${id}`)).status === 404, "it can't be opened early: there's no such note");
    r = await everything(people.casey);
    check(!says(r).length && !r.hub.json.notes, "casey, on the couch, isn't told there is one", [says(r), r.hub.json.notes]);
    await set(casey, 12);
    r = await everything(people.casey);
    check(!says(r).length && !r.hub.json.notes, "nor past it", [says(r), r.hub.json.notes]);
    check((await people.casey("POST", `/api/couches/${couch}/notes/${id}`)).status === 404 && (await people.casey("DELETE", `/api/couches/${couch}/notes/${id}`)).status === 404, "nor can casey open it or take it away");
    r = await everything(people.riley);
    check(JSON.stringify(says(r)) === '["hub"]' && r.hub.json.notes.left[0].text === WORDS && r.hub.json.notes.left[0].opened === false, "riley reads their own, and that it hasn't been read", [says(r), r.hub.json.notes]);

    await set(alex, 9);
    r = await everything(people.alex);
    check(JSON.stringify(says(r)) === '["hub"]' && r.hub.json.notes.found[0]?.text === WORDS && !r.hub.json.notes.waiting.length, "alex, at 9: the words, in the couch's read and nowhere else", [says(r), r.hub.json.notes]);
    check((await notes(people.riley)).left[0].opened === false, "not read till it's been shown");
    check((await people.alex("POST", `/api/couches/${couch}/notes/${id}`)).status === 200 && (await notes(people.riley)).left[0].opened === true, "shown: riley hears it was read");
    check((await people.riley("DELETE", `/api/couches/${couch}/notes/${id}`)).status === 404, "and can't take it back now");
    await set(alex, 12);
    check((await notes(people.alex)).found.length === 1, "past it, it's still there");
    await set(alex, 8);
    r = await everything(people.alex);
    check(!says(r).length && r.hub.json.notes.waiting.length === 1, "moved back behind it: shut again", says(r));

    // An admin looking as alex, at it.
    await set(alex, 9);
    const token = crypto.randomBytes(24).toString("base64url");
    tokens.push(token);
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt", "impersonatedBy") VALUES ($1, $2, $3, now() + interval '400 days', now(), now(), $4)`, [crypto.randomUUID(), token, alex, casey]);
    const as = caller(`better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`);
    r = await everything(as);
    check(r.hub.status === 200 && !says(r).length && !r.hub.json.notes, "an admin looking as alex is told of none", [r.hub.status, says(r), r.hub.json?.notes]);
    check((await leave(as, { to: riley, episode: 9 })).status === 403 && (await as("POST", `/api/couches/${couch}/notes/${id}`)).status === 404, "nor leaves one as them, nor opens theirs");

    // Hidden, private, and off the couch.
    await back();
    await set(alex, 8);
    await leave(people.riley, { to: alex });
    for (const [how, on, off] of [
      ["keeps where they are to themselves", (u) => q("UPDATE user_settings SET share_where = false WHERE user_id = $1", [u]), (u) => q("UPDATE user_settings SET share_where = true WHERE user_id = $1", [u])],
      ["watches it privately", (u) => q("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [u, season]), (u) => q("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [u, season])],
    ]) {
      await on(riley);
      check(!(await notes(people.alex)).waiting.length, `riley ${how}: nothing of theirs waits at an episode`);
      check((await leave(people.riley, { to: casey, episode: 9 })).status === 409, "  nor can they leave one");
      await set(alex, 9);
      check((await notes(people.alex)).found[0]?.text === WORDS, "  got to, it's still what they wrote");
      await set(alex, 8);
      await off(riley);
      await on(alex);
      const no = await leave(people.riley, { to: alex, episode: 8 });
      const same = await leave(people.riley, { to: alex, episode: 9 });
      check(no.status === 409 && no.text === same.text && !/seen|already/.test(no.text), `alex ${how}: refused, whatever the episode, and not told how far they are`, [no.text, same.text]);
      await off(alex);
    }
    for (const [who, u] of [["riley", riley], ["alex", alex]]) {
      const [row] = await q("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2 RETURNING *", [couch, u]);
      try {
        await set(alex, 9);
        const got = await people.alex("GET", `/api/couches/${couch}/hub`);
        check(who === "alex" ? got.status === 404 : got.status === 200 && !got.json.notes, `${who} off the couch: it goes with them`, got.json?.notes);
        check((await leave(who === "riley" ? people.alex : people.riley, { to: u, episode: 9 })).status === 404, "  and none can be left for them");
        if (who === "alex") check((await people.alex("POST", `/api/couches/${couch}/notes`, { to: riley, seasonId: season, episode: 9, text: "hi" })).status === 404, "  nor by them");
      } finally {
        await q("INSERT INTO couch_members (couch_id, user_id, role, joined_at, via) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", [row.couch_id, row.user_id, row.role, row.joined_at, row.via]);
        await set(alex, 8);
      }
    }

    // What's refused, and one that takes another's place.
    for (const [what, body, status] of [
      ["at one riley hasn't seen", { to: alex, episode: 10 }, 409],
      ["at one alex has", { to: alex, episode: 8 }, 409],
      ["at none", { to: alex, episode: 0 }, 409],
      ["with nothing said", { to: alex, text: "  " }, 400],
      ["with too much", { to: alex, text: "x".repeat(501) }, 400],
      ["for themselves", { to: riley }, 400],
      ["for nobody", {}, 400],
      ["on no show", { to: alex, seasonId: "zt" }, 400],
      ["on a show there isn't", { to: alex, seasonId: crypto.randomUUID() }, 404],
    ]) {
      const no = await leave(people.riley, body);
      check(no.status === status, `refused ${what}`, [no.status, no.text]);
    }
    await back();
    await leave(people.riley, { to: alex });
    await leave(people.riley, { to: alex, text: "zqxnote said better" });
    const mine = (await notes(people.riley)).left;
    check(mine.length === 1 && mine[0].text === "zqxnote said better" && (await notes(people.alex)).waiting[0].n === 1, "another at the same episode takes its place", mine);
    check((await people.riley("DELETE", `/api/couches/${couch}/notes/${mine[0].id}`)).status === 200 && !(await notes(people.alex)).waiting.length, "taken back, it was never there");
    const sport = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.kind = 'sport' LIMIT 1"))[0];
    if (sport) check((await leave(people.riley, { to: alex, seasonId: sport.id })).status === 404, "refused on a sport");
  } finally {
    await back();
    await q("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    // (Twice: a mark that moves on is timed by the database, 0497.)
    for (const f of [...before, ...before]) await q("UPDATE show_follows SET seen_through = $3, private = $4, seen_at = $5, updated_at = $6, finished_at = $7 WHERE user_id = $1 AND season_id = $2", [f.user_id, f.season_id, f.seen_through, f.private, f.seen_at, f.updated_at, f.finished_at]);
    await q("UPDATE user_settings SET share_where = true WHERE user_id = ANY($1::text[])", [[alex, riley]]);
    await pool.end();
  }
  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
