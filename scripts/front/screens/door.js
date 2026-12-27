/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The small phone on the door of gameyourshow.com/play (src/play/landing; scripts/front/screens.js door): the app's own watch along of a show, live, on couch.js's couch, at a small
// phone's size so its words can be read there. The way in, with who's on it; who's still in, and friends and Reddit talking as it goes; and a friend's own question on the table, with your face put down on it. Everything's done through the app: what's made up is
// what the friends type, and the season they're watching (every-show-world.js; Survivor 51 is as it was, by Episode 3).
//
// NOTHING ON IT'S GUESSED OR SCORED (the user, 2026-12-27: a show live has no scoring by itself, so what it promises there is "more passive involvement"). What a friend asks is what the rest of
// them think, about themselves and nobody on it, and it's never said to come out one way or the other.
//
//   node scripts/front/screens/door.js up [--source=<a copy that has the shows>: Big Brother's rules may be in another than the rest] [--only=survivor,challenge,house,traitors]      a local database of this piece's own
//   const { shows } = require("./screens/door"); await shows({ only, size, log })      { shots, stills }: STATES of each
//
// NEVER ON IT: how a season went. They're on Episode 3 of every one, nobody who's in it is said to have done anything, and nobody's shown to have gone.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const ROOT = path.join(__dirname, "..", "..", "..");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
const { FILE, WHO } = require("./couch");
const { sayOnNight, NIGHT } = require("../../dev-test/said-lines");
const { copy } = require("./copy");
const MIN = 60_000;
const STATES = ["in", "here", "one", "ask", "said", "two", "three"];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);

/** Each show's evening: how far into it they are, what's been said (minutes from now), what Reddit says of it, what a friend asks and what you say (the first), and what's said while it's on the screen. By the couch's names. */
const EVENINGS = {
  survivor: {
    into: 37, sub: "survivor",
    said: [[-6, "dev", "that shelter is not surviving the night"], [-2.4, "maya", "oh no. oh no no no"], [-0.8, "sam", "I would last one day out there"]],
    reddit: [[-4, "he’s looking for an idol in front of everybody", 812], [-1.6, "I have never been this stressed about rice", 1400]],
    by: "maya", ask: "How long would you last?", choices: ["All of it", "One night"],
    after: [["dev", "can you imagine the smell"], ["sam", "Jeff is LOVING this"], ["maya", "😭😭😭"]],
  },
  challenge: {
    into: 41, sub: "MtvChallenge",
    said: [[-5, "maya", "she has been waiting six seasons for this"], [-2, "riley", "I would simply let go"], [-0.7, "sam", "nobody look down"]],
    reddit: [[-3.4, "nobody asked you to look down", 640], [-1.3, "he said the name. HE SAID THE NAME", 2300]],
    by: "sam", ask: "Would you jump?", choices: ["In a second", "Never"],
    after: [["maya", "my hands are sweating. I’m on a couch"], ["riley", "😬😬😬"], ["dev", "TJ is enjoying this too much"]],
  },
  house: {
    into: 33, sub: "BigBrother",
    said: [[-5, "dev", "that’s his third final two"], [-2.2, "maya", "she said that to HIS FACE"], [-0.9, "sam", "nobody in there has slept"]],
    reddit: [[-3.6, "the pantry has heard things", 1400], [-1.5, "nobody in this house has ever whispered quietly", 812]],
    by: "riley", ask: "Could you live in that house?", choices: ["I’d win it", "One night"],
    after: [["dev", "unbelievable television"], ["sam", "👀👀👀"], ["maya", "I need to live in that pantry"]],
  },
  traitors: {
    into: 28, sub: "TheTraitors",
    said: [[-5, "dev", "count the chairs at breakfast"], [-2.1, "riley", "why would you say that out loud"], [-0.8, "maya", "he’s SO lying"]],
    reddit: [[-3.2, "that cape has its own agent", 990], [-1.4, "faithfuls doing the traitors’ job again", 1200]],
    by: "sam", ask: "Could you keep a straight face?", choices: ["Easily", "I’d crack"],
    after: [["dev", "that cloak though"], ["riley", "👀👀👀"], ["maya", "I trust NOBODY"]],
  },
};
/** The world's own names for the front page's people. */
const USER = Object.fromEntries(Object.entries(WHO).map(([k, [, key]]) => [key, k]));

/** The shows, two episodes in, on couch.js's couch. */
async function up() {
  const only = arg("only", Object.keys(EVENINGS).join(",")).split(",");
  const source = arg("source", /\/([^/?]+)(\?|$)/.exec(DB)[1]);
  const w = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const pool = new Pool({ connectionString: DB });
  const q = (...a) => pool.query(...a);
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
  const { renameEverywhere } = jiti("../../../src/lib/server/profile.ts");
  for (const key of only) {
    execFileSync(process.execPath, [path.join(ROOT, "scripts/dev-test/every-show-world.js"), "up", `--source=${source}`, `--only=${key}`, "--stage=on", "--mid=2"], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
    const s = JSON.parse(fs.readFileSync(FILE, "utf8"))[key].on;
    await q("UPDATE leagues SET couch_id = $1 WHERE id = ANY($2::uuid[])", [w.couch, Object.values(s.leagues)]);
    await q("DELETE FROM couches WHERE id <> $1 AND created_by = $2", [w.couch, w.users.alex]);
    if (s.leagues.outlast) await q("DELETE FROM leagues WHERE id = $1", [s.leagues.outlast]);
    await q("UPDATE leagues SET name = 'The Couch' WHERE id = $1", [s.leagues.lineup]);
    for (const [who, [name]] of Object.entries(WHO)) {
      await renameEverywhere(w.users[who], name);
      await q("UPDATE show_follows SET seen_through = $3, seen_at = now() - interval '2 days' WHERE user_id = $1 AND season_id = $2", [w.users[who], s.seasonId, s.through]);
      await q("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = $2", [w.users[who], s.leagues.lineup, s.through]);
    }
    (w.door ??= {})[key] = { seasonId: s.seasonId, slug: s.slug, name: s.name, episode: s.through + 1, league: s.leagues.lineup };
    w[key] = { ...w[key], on: s };
    fs.writeFileSync(FILE, JSON.stringify(w, null, 1));
    console.log(`${key} is up`);
  }
  await pool.end();
}

async function shows({ only = Object.keys(EVENINGS), size = { width: 320, height: 694 }, cut = null, log = () => {} }) {
  const { open, api } = require("../../dev-test/browser");
  const fakeReddit = require("../../dev-test/fake-reddit");
  const w = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const pool = new Pool({ connectionString: DB });
  const q = (...a) => pool.query(...a);
  const as = {};
  for (const k of ["maya", "dev", "riley", "sam"]) as[k] = await api({ user: `zt_es_${USER[k]}`, pass: "zt-pass-12345" });
  const [shots, stills] = [{}, {}];
  for (const key of only) {
    const [e, s] = [EVENINGS[key], w.door[key]];
    [shots[key], stills[key]] = [[], []];
    // On the air now, that far in.
    const air = Math.floor(Date.now() / MIN) * MIN - e.into * MIN;
    for (const [n, d] of [[s.episode - 2, -14], [s.episode - 1, -7], [s.episode, 0], [s.episode + 1, 7]]) await q("UPDATE season_episodes SET air_at = $3 WHERE season_id = $1 AND number = $2", [s.seasonId, n, new Date(air + d * 24 * 60 * MIN)]);
    await q("UPDATE show_seasons SET premiere_date = ($2::timestamptz AT TIME ZONE air_tz)::date - ($3::int - 1) * 7, air_time = ($2::timestamptz AT TIME ZONE air_tz)::time WHERE id = $1", [s.seasonId, new Date(air), s.episode]);
    await q("UPDATE shows SET subreddit = $2 WHERE slug = $1", [s.slug, e.sub]);
    await q(`DELETE FROM chat_messages WHERE season_id = $1 AND ${NIGHT}`, [s.seasonId]);
    await q("DELETE FROM show_calls WHERE season_id = $1", [s.seasonId]);
    await q("DELETE FROM watch_sessions WHERE season_id = $1", [s.seasonId]);
    for (const k of ["maya", "dev", "riley", "sam"]) {
      const { rows } = await q("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms, running_since) VALUES ($1, $2, $3, $4, 'live', $5, now()) RETURNING id", [s.seasonId, s.episode, w.couch, w.users[USER[k]], Date.now() - air]);
      await q("INSERT INTO watch_session_people (session_id, user_id, seen_at) VALUES ($1, $2, now() + interval '2 hours')", [rows[0].id, w.users[USER[k]]]);
    }
    const now = () => Date.now() - air;
    const say = (k, text, at = now()) => sayOnNight(pool, { seasonId: s.seasonId, episode: s.episode, ms: Math.round(at), userId: w.users[USER[k]], couchId: w.couch, text });
    for (const [m, k, text] of e.said) await say(k, text, now() + m * MIN);
    const thread = { sub: e.sub, id: `zzdoor${key.slice(0, 3)}${Date.now().toString(36).slice(-3)}`, title: `${s.name} | E${s.episode} | Episode Discussion`, created: air - 5 * MIN };
    const from = Date.now();
    const reddit = await fakeReddit.start({ threads: [thread], comments: { [thread.id]: e.reddit.map(([m, body, score], i) => ({ id: fakeReddit.idOf(from + m * MIN, i), at: from + m * MIN, score, body })) }, upTo: () => Date.now() });
    const b = await open({ user: "zt_es_alex", pass: "zt-pass-12345", ...size, headers: { "x-gys-reddit": reddit.url } });
    const p = b.page;
    const take = async (state) => {
      await p.evaluate(() => Promise.race([new Promise((r) => setTimeout(r, 4000)), Promise.all([...document.images].filter((x) => x.loading !== "lazy").map((x) => x.decode().catch(() => {})))]));
      stills[key].push(await p.screenshot());
      shots[key].push(await copy(p, { cut, hooks: HOOKS }));
      log(`${key}: ${state}`);
    };
    try {
      await p.goto(`${process.env.BASE}/show/${s.seasonId}/tonight?page=watch&ep=${s.episode}`, { waitUntil: "load", timeout: 120_000 });
      await p.locator("[data-watch-start]").waitFor({ timeout: 90_000 });
      await b.quiet();
      await wait(1500);
      await take("in");
      await p.locator("[data-start=join-live]").first().click({ timeout: 8000 }).catch(() => p.getByRole("button", { name: /live/i }).first().click());
      await p.locator("[data-talk]").first().waitFor({ timeout: 60_000 });
      await b.quiet();
      // (Till the app's done saying you're locked in for it.)
      await wait(9000);
      // Who's still in, on the shelf over the talk.
      await p.locator('[data-wa-chip="cast"]').click({ timeout: 8000 });
      await wait(900);
      await take("here");
      const talk = async (state, [k, text]) => {
        // (Friends' words reach a live clock half a minute after their moment.)
        const r = await as[k].call("POST", `/api/seasons/${s.seasonId}/watch/${s.episode}?couch=${w.couch}`, { at: Math.round(now()) - 32_000, kind: "text", text });
        if (r.status !== 200) log(`not said: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
        await p.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout: 30_000 });
        await wait(1200);
        await take(state);
      };
      await talk("one", e.after[0]);
      // A friend's question, out from under the top over the talk. (With who's still in put away first: the talk has the room for it.)
      await p.locator('[data-wa-chip="cast"]').click();
      await wait(600);
      const S = `/api/seasons/${s.seasonId}/watch/${s.episode}/calls`;
      const made = await as[e.by].call("POST", `${S}?couch=${w.couch}`, { offer: "own", question: e.ask, choices: e.choices, at: Math.round(now()) - 4000, span: 2, answer: e.choices[1], mode: "live" });
      if (made.status !== 200) throw new Error(`the call: ${made.status} ${JSON.stringify(made.body).slice(0, 300)}`);
      await q("UPDATE show_calls SET created_at = now() - interval '15 seconds' WHERE id = $1", [made.body.id]);
      await p.locator("[data-show-ask]").waitFor({ timeout: 60_000 });
      await wait(1200);
      await take("ask");
      await p.locator("[data-show-ask] [data-mid-answer]").first().click();
      await wait(1100);
      await take("said");
      await wait(4500);
      await talk("two", e.after[1]);
      await talk("three", e.after[2]);
    } catch (err) {
      if (process.env.DOOR_DUMP) fs.writeFileSync(process.env.DOOR_DUMP, await p.content());
      log(`${key} stopped: ${String(err.message).split("\n")[0]}`);
      stills[key].push(await p.screenshot().catch(() => null));
    }
    await b.close();
    await reddit.close();
  }
  await pool.end();
  return { shots, stills };
}
/** What the page finds again (src/play/landing/real.tsx): the answers, and your face as it's put down on one. */
const HOOKS = { answer: "[data-show-ask] [data-mid-answer]", chip: "[data-chip-of]", "chip-you": "[data-chip-you]" };
module.exports = { shows, STATES };
if (require.main === module) up().then(() => process.exit(0), (e) => (console.error(e), process.exit(1)));
