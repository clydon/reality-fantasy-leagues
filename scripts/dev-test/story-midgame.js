// Dev-only: the mid-game calls' real renders for a story or a review (docs/design-round/midgame-calls.md): one game replayed on
// sport-live-fixture's stand-in league, Alex watching with Casey and Sam (the fixture's riley and sam, named for it), their games and a
// chat beside the calls, each situation shot from the real screens at 390 by 844 (and 667). Casey's and Sam's answers go in by the same
// route as anyone's.
//
//   node scripts/dev-test/story-midgame.js --out=<dir> [--game=<a recording: an ESPN summary's json, from the repo's root>] [--only=ask,settled,...]
//   --only=short: where the chat's too short for the card, at each of --heights (667 by default), --width wide: the row asks, or the card comes up over all of the chat
//   --only=film: the chips in motion, with a thumb (put, change, win, miss: <out>/<name>.webm, film.js); --only=looks: the chips at 320 wide and with reduced motion
// Default game: .ui-atlas/midgame/week15/401873136.json (Cowboys at Rams, 2026-12-20: call-prompts-replay.js --keep saves it).
// Needs the dev server (BASE) running this checkout and the local database. Rows: the fixture's only; removed after.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn } = require("./browser");
const { film, thumb } = require("./film");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const { questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
const { standingOf } = jiti("../../src/lib/sports/call-view.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");

const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = arg("out", ".ui-atlas/midgame/story");
const GAME = path.resolve(ROOT, arg("game", ".ui-atlas/midgame/week15/401873136.json"));
const ONLY = arg("only", "").split(",").filter(Boolean);
const BASE = process.env.BASE || "http://localhost:3000";
const FILMS = arg("films", "put,change,win,miss").split(",");
const NAMES = { alex: "Alex", riley: "Casey", sam: "Sam", jordan: "Jordan" };
const LINES = ["Here we go", "How is nobody touching him", "He's so good in space", "This got close fast", "Snacks. Back in 5", "Two minute drill, my favourite", "Where was this in the 1st half", "I looked away for one minute", "Just run it", "Oh no", "Not done yet", "Going to need a nap after this"];

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const w = await live.up(pool, { into: 20, speed: 1, seasons: ["slate"], game: path.relative(path.join(ROOT, "tests", "fixtures", "espn"), GAME), also: ["squares", "short"] });
  w.replay.pause();
  const browsers = [];
  try {
    for (const [who, name] of Object.entries(NAMES)) await pool.query('UPDATE "user" SET name = $2 WHERE username = $1', [fixture.username(who), name]);
    const api = {};
    for (const who of ["alex", "riley", "sam"]) api[who] = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
    const read = (await api.alex.call("GET", `/api/sports/matchup?league=${encodeURIComponent(w.league)}&event=${w.event}&away=${w.away.id}&home=${w.home.id}`)).body;
    const s = JSON.parse(fs.readFileSync(GAME, "utf8"));
    const plays = sportOf("football/nfl").timeline(s).filter((x) => !x.final);
    const people = Object.values(sportOf("football/nfl").readBox(s).people);
    const sides = [w.away, w.home].map((t) => ({ id: t.id, short: t.short, abbr: t.abbreviation }));
    const pc = s.pickcenter?.[0];
    const plan = questionsOf({ league: w.league, plays, sides, total: read?.line?.total ?? pc?.overUnder ?? null, homeBy: pc?.spread != null ? -pc.spread : null, projections: read?.players ?? [], people, injuries: [], calls: [], starts: Date.parse(s.header.competitions[0].date) });
    console.log(plan.map((x) => `  ${plays.find((p) => p.id === x.id).period} ${plays.find((p) => p.id === x.id).clock}  ${x.kind.padEnd(9)} ${x.text}  ${Object.values(x.odds ?? {}).join("/")}`).join("\n"));
    const settles = (x) => {
      for (let i = plays.findIndex((p) => p.id === x.id); i < plays.length; i++) {
        const v = standingOf(x.make, plays.slice(0, i + 1), false);
        if (v.answer) return { at: Date.parse(plays[i].at), answer: v.answer, i };
      }
      return { at: w.last + 60_000, answer: standingOf(x.make, plays, true).answer, i: plays.length - 1 };
    };
    // A chat along the game: a line every eight minutes or so.
    const { rows: us } = await pool.query('SELECT id, username, name FROM "user" WHERE username = ANY($1)', [["riley", "sam"].map(fixture.username)]);
    const [t0, t1] = [Date.parse(plays[0].at), Date.parse(plays[plays.length - 1].at)];
    for (let t = t0 + 60_000, i = 0; t < t1; t += 7.5 * 60_000, i++)
      await pool.query(
        `INSERT INTO chat_messages (couch_id, sports_league, sports_event, sports_event_at, sports_event_name, user_id, author_name, type, text, sports_moment) VALUES ($1, $2, $3, now(), $4, $5, $6, 'message', $7, $8)`,
        [w.couchId, w.league, w.event, `${sides[0].short} at ${sides[1].short}`, us[i % us.length].id, us[i % us.length].name, LINES[i % LINES.length], Math.round(t)]
      );
    const answer = (who, x, value, bet = 20) => api[who].call("POST", `/api/sports/midgame?couch=${w.couchId}`, { v: 2, league: w.league, event: w.event, play: x.id, at: x.at, make: x.make, answer: value, bet, moment: x.at + 9000 }).then((r) => r.status === 200 || console.log("   answer", who, r.status, r.body?.error));
    const wants = (n) => !ONLY.length || ONLY.includes(n);
    const values = (x) => Object.keys(x.odds);
    const other = (x, v) => values(x).find((y) => y !== v);

    /** Alex's phone, on his own clock just before a moment, so each shot is one moment of the game. */
    const phone = async (o = {}) => {
      const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: 390, height: 844, scale: 2, headers: w.headers, ...o });
      browsers.push(b);
      await b.page.context().addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none!important}</style>")));
      const p = b.page;
      return {
        p,
        at: async (t, keep = false) => {
          await pool.query("DELETE FROM sports_places WHERE league = $1", [w.league]);
          await p.goto(`${BASE}/offline.html`);
          await p.evaluate(([k, at, keep]) => { if (!keep) for (const x of Object.keys(localStorage)) if (/prompt/.test(x)) localStorage.removeItem(x); localStorage.setItem(k, JSON.stringify({ mode: "synced", at, wall: Date.now(), running: true })); }, [`gys-sport-clock:${w.league}:${w.event}`, t, keep]);
          await p.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}`, { waitUntil: "load" });
          await p.locator("[data-sport-chat-input]").waitFor({ timeout: 90000 });
        },
        shot: async (name) => (await p.waitForTimeout(500), await p.screenshot({ path: path.join(OUT, `${name}.png`) }), console.log(`   ${name}`)),
        calls: () => p.locator('[data-wa-chip="calls"]:not([aria-selected="true"])').click({ timeout: 5000 }).catch(() => console.log("   no Calls chip")),
        wait: (sel, timeout = 45000) => p.locator(sel).first().waitFor({ timeout }).catch(() => console.log(`   never came: ${sel}`)),
      };
    };
    w.replay.set(w.last + 60_000);
    const PLATE = "[data-mid-plate] [data-mid-ask]";
    const of = (k, n = 0) => plan.filter((x) => x.kind === k)[n];
    const one = of("player") ?? plan[0];
    const a = await phone();

    if (wants("ask")) {
      await answer("riley", one, other(one, settles(one).answer));
      await answer("sam", one, settles(one).answer);
      await a.at(one.at - 14_000);
      await a.wait(PLATE);
      await a.shot("a1-ask");
      if (await a.p.locator("[data-mid-plate] [data-mid-stake]").count()) {
        await a.p.locator('[data-mid-plate] [data-mid-size="20"]').click();
        await a.shot("a1-ask-double");
        await a.p.locator('[data-mid-plate] [data-pile-back]').first().click();
      }
      const mine = other(one, settles(one).answer);
      await a.p.locator(`${PLATE} [data-mid-answer="${mine}"]`).click();
      await a.shot("a2-mine");
      await a.wait('[data-mid-phase="said"]');
      await a.shot("a2-said");
      await a.wait("[data-mid-chip]");
      await a.calls();
      const end = settles(one);
      const got = plays.slice(0, end.i).filter((y) => Date.parse(y.at) > one.at && (y.deltas?.[one.people[0]]?.[one.make.part.asks.stat] ?? 0) > 0).at(-1);
      await a.at((got ? Date.parse(got.at) : one.at + 60_000) + 3000, true);
      await a.calls();
      await a.p.waitForTimeout(1500);
      await a.shot("c3-watch");
      await a.at(end.at - 6000, true);
      await a.calls();
      await a.wait("[data-mid-result]");
      await a.shot("a5-settled-missed");
    }
    if (ONLY.includes("film")) {
      const BOX = [0, 92, 390, 432];
      const mine = other(one, settles(one).answer);
      const no = other(one, mine);
      const clear = () => pool.query('DELETE FROM midgame_call_answers WHERE who = (SELECT id FROM "user" WHERE username = $1)', [fixture.username("alex")]);
      /** From a moment, once `sel` is up: rolling, `act`, cut. */
      const scene = async (name, t, sel, act, keep = false) => {
        await a.at(t, keep);
        const hand = await thumb(a.p);
        const f = await film(a.p);
        await a.wait(sel);
        const from = f.now();
        await act(hand);
        const frames = await f.stop();
        const dir = path.join(OUT, name);
        fs.rmSync(dir, { recursive: true, force: true });
        fs.mkdirSync(dir, { recursive: true });
        for (const x of frames.filter((x) => x.at >= from - 300)) fs.writeFileSync(path.join(dir, `${String(Math.round(x.at - from + 300)).padStart(5, "0")}.jpg`), x.jpg);
        const cut = await f.cut(path.join(OUT, `${name}.webm`), { crop: BOX, from: Math.max(0, from - 300) });
        console.log(`   ${name}.webm ${cut.ms} ms from ${cut.frames} frames`);
      };
      const on = (v) => `[data-mid-answer="${v}"]`;
      if (FILMS.includes("put") || FILMS.includes("change")) {
        await answer("riley", one, no, 40);
        await answer("sam", one, mine, 10);
      }
      if (FILMS.includes("put"))
        await scene("put", one.at - 14_000, PLATE, async (hand) => {
          await a.p.waitForTimeout(1100);
          await hand.tap(on(mine));
          await a.p.waitForTimeout(500);
          await hand.lift();
          await a.wait('[data-mid-phase="said"]');
          await a.p.waitForTimeout(1500);
        });
      if (FILMS.includes("change")) {
        await clear();
        await scene("change", one.at - 14_000, PLATE, async (hand) => {
          await a.p.waitForTimeout(1000);
          await hand.tap(on(mine));
          await a.p.waitForTimeout(550);
          await hand.tap('[data-mid-size="20"]');
          await a.p.waitForTimeout(650);
          await hand.tap(on(no));
          await a.p.waitForTimeout(650);
          await hand.tap('[data-mid-size="10"]');
          await a.p.waitForTimeout(500);
          await hand.lift();
          await a.p.waitForTimeout(700);
        });
      }
      for (const [name, answerOf] of [["win", (x) => settles(x).answer], ["miss", (x) => other(x, settles(x).answer)]]) {
        if (!FILMS.includes(name)) continue;
        const x = plan.filter((y) => y.kind === "player" || y.kind === "points").find((y) => settles(y).answer === "yes" && y.id !== one.id) ?? plan[6];
        await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
        await answer("alex", x, answerOf(x), 40);
        await answer("sam", x, "yes");
        await scene(name, settles(x).at - 14_000, "[data-mid-result]", () => a.p.waitForTimeout(3300));
      }
    }
    if (ONLY.includes("looks")) {
      await answer("riley", one, other(one, settles(one).answer), 40);
      await answer("sam", one, settles(one).answer, 10);
      const clear = () => pool.query('DELETE FROM midgame_call_answers WHERE who = (SELECT id FROM "user" WHERE username = $1)', [fixture.username("alex")]);
      for (const [name, o] of [["320", { width: 320 }], ["320-short", { width: 320, height: 667 }], ["reduced", { motion: "reduce" }]]) {
        await clear();
        const b = await phone(o);
        await b.at(one.at - 14_000);
        await b.wait("[data-mid-answer]");
        await b.shot(`look-${name}-ask`);
        await b.p.locator('[data-mid-answer="no"]').click();
        if (name === "reduced") console.log(`   reduced: ${await b.p.evaluate(() => `chip there ${getComputedStyle(document.querySelector("[data-chip-on]")).opacity}, ${document.querySelector("[data-chip-on]").getAnimations().length} moving`)}`);
        await b.shot(`look-${name}-mine`);
        await b.wait('[data-mid-phase="said"]');
        await b.shot(`look-${name}-said`);
      }
    }
    if (wants("right")) {
      const x = plan.filter((y) => y.kind === "player" || y.kind === "points").find((y) => y.id !== one.id && settles(y).answer === "yes") ?? plan[6];
      await answer("riley", x, "no");
      await answer("sam", x, "yes");
      await answer("alex", x, "yes");
      await a.at(settles(x).at - 14_000, true);
      await a.p.locator('[data-wa-chip="calls"]').waitFor({ timeout: 12_000 }).catch(() => {});
      await a.calls();
      const bank = () => a.p.locator("[data-mid-bank]").first().getAttribute("data-mid-bank", { timeout: 1000 }).catch(() => "none");
      await a.wait("[data-mid-result]");
      await a.shot("a4-settled-right");
      const was = await bank();
      await a.p.waitForTimeout(150);
      await a.shot("a4-on-its-way");
      await a.p.waitForTimeout(900);
      await a.shot("a4-landed");
      console.log(`   the bank as the graphic says it: ${was}, and once it's landed: ${await bank()}`);
    }
    if (wants("pair")) {
      const x = of("pair");
      await answer("riley", x, values(x)[0]);
      await a.at(x.at - 4000);
      await a.wait(PLATE);
      await a.shot("p1-pair");
      await a.p.locator(`${PLATE} [data-mid-answer]`).nth(1).click();
      await a.wait('[data-mid-phase="said"]');
      await a.shot("p2-pair-said");
      const end = settles(x);
      await a.at(end.at - 90_000, true);
      await a.calls();
      await a.p.waitForTimeout(1500);
      await a.shot("p3-pair-watch");
      await a.at(end.at - 6000, true);
      await a.calls();
      await a.wait('[data-mid-result] [data-mid-climb*="-"]');
      await a.shot("p4-pair-settled");
    }
    if (wants("others")) {
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      for (const k of ["drive", "points", "half", "touchdown", "next"]) {
        const x = of(k);
        if (!x) continue;
        await a.at(x.at - 4000);
        await a.wait(PLATE);
        await a.shot(`k-${k}`);
        if (k === "drive") {
          await a.p.waitForTimeout(24_000);
          await a.calls();
          await a.wait("[data-mid-open]", 6000);
          await a.shot("a6-ignored");
        }
        if (k === "half") {
          await a.p.locator("[data-mid-away]").click();
          await a.wait("[data-fewer]");
          await a.shot("a-put");
        }
      }
    }
    if (wants("tally")) {
      for (const x of plan) {
        const right = settles(x).answer;
        if (!values(x).includes(right)) continue;
        await answer("riley", x, plan.indexOf(x) % 3 ? right : other(x, right), plan.indexOf(x) % 4 ? 20 : 40);
        await answer("sam", x, plan.indexOf(x) % 2 ? right : other(x, right), plan.indexOf(x) % 3 ? 10 : 40);
        await answer("alex", x, plan.indexOf(x) % 4 ? right : other(x, right));
      }
      await a.at(t1 - 5000, true);
      await a.wait("[data-mid-tally]", 60000);
      await a.shot("a9-tally");
      await a.p.locator("[data-mid-tally]").click();
      await a.p.waitForTimeout(1800);
      await a.shot("a9-tally-open");
    }
    if (wants("person")) {
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      const x = of("drive", 1) ?? of("drive");
      const after = plays.filter((z) => Date.parse(z.at) <= x.at && z.unit).at(-1).id;
      const team = sides.find((z) => z.id === x.team);
      const the = `the ${team.short}' next drive`;
      w.replay.set(x.at + 5000);
      const made = await api.riley.call("POST", `/api/sports/start?couch=${w.couchId}`, { game: "make", tell: false, league: w.league, team: w.home.id, games: [w.event], only: true, at: x.at + 5000, make: { kind: "call", stat: "", call: "drive", ofName: team.short, part: { from: { kind: "next-unit", after }, to: { kind: "unit" } }, words: { label: the.replace("the ", ""), in: `on ${the}`, the, closes: "at the drive's first snap" } } });
      if (made.status !== 200) console.log("   person", made.status, made.body?.error);
      await a.p.waitForTimeout(12_000);
      w.replay.set(w.last + 60_000);
      await a.at(x.at + 4000);
      await a.wait("[data-mid-person]");
      await a.shot("a-person");
    }
    if (wants("solo")) {
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      await a.at(one.at - 4000);
      await a.wait(PLATE);
      await a.p.locator(`${PLATE} [data-mid-answer]`).first().click();
      await a.wait('[data-mid-phase="said"]');
      await a.shot("a8-solo");
    }
    if (wants("off")) {
      await a.p.locator('[data-sport-door="plays"]').click();
      await a.p.waitForTimeout(700);
      await a.shot("a0-off");
    }
    if (wants("short")) {
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      for (const height of arg("heights", "667").split(",").map(Number)) {
        await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
        const b = await phone({ width: Number(arg("width", "390")), height });
        const tag = height === 667 ? "" : `-${height}`;
        for (const [k, name] of [["player", "short-ask"], ["pair", "short-pair"], ["next", "short-next"], ["half", "short-half"]]) {
          const x = of(k);
          if (!x) continue;
          await b.at(x.at - 4000);
          await b.wait("[data-mid-ask] [data-mid-answer], [data-mid-ask] ~ * [data-mid-answer]");
          await b.shot(`${name}${tag}`);
          const how = await b.p.evaluate(() => { const r = (s) => ((e) => e && ((x) => [Math.round(x.top), Math.round(x.bottom)])(e.getBoundingClientRect()))(document.querySelector(s)); return { card: r("[data-mid-plate] [data-table]"), row: r("[data-mid-row]"), box: r("[data-sport-chat-input]"), talk: r("[data-sport-chat]"), cut: [...document.querySelectorAll("[data-mid-row] b")].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 4).map((e) => e.textContent) }; });
          console.log(`     ${JSON.stringify(how)}`);
          if (how.card && how.box && how.card[1] > how.box[0]) console.log("     LOOK: the card's over the box");
          if (k === "half") continue;
          await b.p.locator("[data-mid-answer]").first().click();
          await b.shot(`${name}-mine${tag}`);
          if (k !== "player") continue;
          await b.p.waitForTimeout(2800);
          await b.shot(`short-said${tag}`);
          // (How it went, at the first of the heights only: by the next, this same person has been there.)
          if (height !== Number(arg("heights", "667").split(",")[0])) continue;
          await b.at(settles(x).at - 6000, true);
          await b.wait("[data-mid-result]");
          await b.shot(`short-settled${tag}`);
        }
      }
    }
    if (wants("out")) {
      // Down to nothing, to 7, and with all of it on calls still open; the last on a short phone too.
      const ask = plan[6];
      const lost = plan.slice(0, 5).find((x) => settles(x).at < ask.at - 60_000 && settles(x).answer !== "off");
      const open = plan.slice(0, 6).find((x) => settles(x).at > ask.at + 60_000);
      const me = (await pool.query('SELECT id FROM "user" WHERE username = $1', [fixture.username("alex")])).rows[0].id;
      for (const [name, x, bet, height] of [["out", lost, 200], ["out-7", lost, 193], ["out-short", lost, 200, 667], ["out-riding", open, 200]]) {
        if (!x) continue;
        await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
        await answer("alex", x, other(x, settles(x).answer), 20);
        await pool.query("UPDATE midgame_call_answers SET bet = $2 WHERE who = $1", [me, bet]);
        const b = height ? await phone({ height }) : a;
        await b.at(ask.at - 4000);
        await b.wait(height ? "[data-mid-row] [data-mid-answer]" : PLATE);
        await b.shot(name);
        await b.p.locator("[data-mid-answer]").first().click().catch(() => {});
        await b.p.waitForTimeout(3600);
        await b.shot(`${name}-said`);
      }
    }
    if (wants("button")) {
      const x = of("points") ?? plan[3];
      await a.at(x.at + 5 * 60_000);
      await a.p.waitForTimeout(2500);
      await a.p.locator("[data-live-calls]").click();
      await a.wait("[data-best-call]");
      await a.shot("button");
    }
    const errors = browsers.flatMap((b) => b.errors);
    console.log(errors.length ? `page errors: ${errors.slice(0, 3).join(" | ")}` : "no page errors");
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    await live.down(pool, w);
    await pool.end().catch(() => {});
  }
}
main().catch((e) => (console.error(e), process.exit(1)));
