// Dev-only: a football game watched on the couch, as an evening of pictures at a phone's size: before kickoff, a play, a friend asking something, a question, a touchdown, a ball gone over, halftime, a part you missed, and the
// final. Each is one recorded game (Bills at Patriots, 26-24) with its times moved so that moment's now, as four people have it: with friends there or nobody, and with games on it or none.
//
//   BASE=http://localhost:3079 node scripts/dev-test/football-evening.js [--out=.ui-atlas/football-evening] [--only=before,start,play,asks,question,touchdown,turnover,half,back,away,final]
//        [--with=full,bare,friends,games] [--width=412] [--height=760] [--logos=real|none] [--game=nfl-401873105.json]
//
//   --with: full is friends and games, bare is neither, friends is nobody's game on it, games is nobody else there. Default full,bare. A world each (about 25 s), a page load a picture.
//   --logos=real: the teams' own pictures, fetched to look at and never kept in the repo (couch-score.js's).
//   Prints every play line and everything that's cut off or wider than the phone, and exits 1 with what was wrong. Pictures: <moment>-<with>-<width>.png
//
// Needs the dev server (BASE) running this checkout on the same local database as AUTH_DATABASE_URL here, and its stand-in headers answered (page-here.js, or a package's routes). Rows: sport-live-fixture.js's, taken out after.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const tv = require("./sport-where");
const Ways = require("./game-ways");
const { pictures } = require("./couch-score");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = path.resolve(arg("out", ".ui-atlas/football-evening")), ONLY = arg("only", "").split(",").filter(Boolean), WITH = arg("with", "full,bare").split(",");
const W = Number(arg("width", "412")), H = Number(arg("height", "760")), S = 1000, MIN = 60 * S;
fs.mkdirSync(OUT, { recursive: true });
const kept = require(`../../tests/fixtures/espn/${arg("game", "nfl-401873105.json")}`);
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  NO  ${what}: ${typeof more === "string" ? more : JSON.stringify(more)}`);
};

/** The evening: `at`, the play it's about (its words), `after` it in seconds; `said`, what friends have said by then (seconds from that moment). */
const MOMENTS = {
  start: { at: /^END QUARTER 1/, after: 90, page: "start", said: [] },
  before: { first: -12 * MIN, said: [[-300, "riley", "Wings are in the oven"], [-120, "jordan", "Who has the Bills tonight"], [-40, "sam", "Me. Obviously"]] },
  play: { at: /pass deep left to D\.Douglas to BUF 27 for 40 yards/, after: 24, behind: "sam", said: [[-200, "sam", "Our defense is asleep"], [-60, "riley", "They can’t stop the run either"], [4, "jordan", "WIDE open"], [13, "riley", "I can’t look"]] },
  asks: { at: /pass deep left to D\.Douglas to BUF 27 for 40 yards/, after: 24, said: [[-60, "riley", "They can’t stop the run either"]] },
  question: { at: /30 yard field goal is GOOD/, after: 44, said: [[-90, "riley", "Hold them to three here"], [6, "sam", "I’ll take it"], [22, "jordan", "17 to 7 and it feels like 30"]] },
  touchdown: { at: /^J\.Cook up the middle for 5 yards, TOUCHDOWN/, from: -45, shots: [7, 16], said: [[-170, "riley", "Here we go"], [-80, "sam", "Run it. Run it again"], [4, "sam", "COOOOOK"], [9, "jordan", "Nooo"]] },
  turnover: { at: /intended for D\.Kincaid INTERCEPTED by M\.Jones/, after: 20, said: [[-120, "jordan", "He’s going to force one"], [7, "jordan", "TOLD you"], [12, "sam", "Why would you throw that"]] },
  half: { at: /^END QUARTER 2/, after: 150, said: [[-150, "sam", "At least we got three"], [20, "riley", "More wings?"], [60, "jordan", "Yes please"], [110, "sam", "Back in ten"]] },
  back: { at: /^T\.DeVito pass short left to M\.Hollins to NE 14 for 13 yards|J\.Cook left tackle to BUF 38 for 3 yards/, after: 60, left: 7, said: [[-200, "riley", "Where did alex go"], [-30, "jordan", "He’s missing all of it"]] },
  away: { at: /J\.Cook left tackle to BUF 38 for 3 yards/, after: 60, left: 35, said: [] },
  final: { over: 5, said: [[-340, "sam", "From the ONE yard line"], [-250, "jordan", "Three tries!"], [-60, "riley", "What a game"], [-20, "sam", "I need to lie down"]] },
};
/** What Reddit's saying all through it, and right after a score. */
const FANS = ["That’s a first down every day of the week", "Our line is getting pushed around", "I love this team", "Why are we in zone here", "My heart can’t take this", "Great tackle in space", "Run the ball", "He had all day back there", "That was close", "Somebody cover the middle please", "Stop throwing it short of the sticks", "This crowd is loud", "We’re fine. This is fine", "What a throw", "I’ve aged ten years tonight", "Good hold by the defense", "Two score game if we get this"];
const ROAR = ["LETS GOOOO", "What a drive", "Are you kidding me", "He walked in", "I’m crying"];

/** Every time in a recording moved by `by`. */
const moved = (x, by) => JSON.parse(JSON.stringify(x).replace(/"(20\d\d-\d\d-\d\dT[\d:.]+Z)"/g, (_, t) => `"${new Date(Date.parse(t) + by).toISOString()}"`));
const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

/** Before kickoff: everybody's pick of a winner, squares filled by four, and a draft drafted. */
async function games(pool, w) {
  const as = {};
  for (const who of ["alex", "riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
  const [squares, draft] = w.also, code = async (id) => (await pool.query("SELECT join_code FROM leagues WHERE id = $1", [id])).rows[0].join_code;
  const did = (what, r) => r.status !== 200 && console.log(`  (${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)})`);
  for (const who of ["riley", "jordan", "sam"]) for (const id of [w.leagueId, squares.leagueId]) did(`${who} joins`, await Ways.join(as[who], { code: await code(id) }));
  const url = `/api/seasons/${w.seasonId}/answers?league=${w.leagueId}`;
  for (const [who, side] of [["alex", w.home.id], ["riley", w.home.id], ["jordan", w.home.id], ["sam", w.away.id]]) {
    const q = (await as[who].call("GET", url)).body.questions?.[0];
    did(`${who}'s pick`, await as[who].call("POST", url, { answers: { [q?.id]: side } }));
  }
  const seats = new Map((await pool.query(`SELECT u.username, m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [squares.leagueId])).rows.map((r) => [r.username, r.player_id]));
  const { SquaresLogic } = jiti("../../src/lib/game/state-logic.js").default ?? jiti("../../src/lib/game/state-logic.js"), held = new Set(Object.values(SquaresLogic.heldAt((await pool.query("SELECT state FROM leagues WHERE id = $1", [squares.leagueId])).rows[0].state, 99)).flat());
  for (const [i, who] of ["alex", "riley", "jordan", "sam"].entries()) did(`${who}'s squares`, await as[who].call("PUT", `/api/leagues/${squares.leagueId}/squares`, { playerId: seats.get(fixture.username(who)), cells: Array.from({ length: 100 }, (_, k) => k).filter((k) => !held.has(k)).filter((_, n) => n % 4 === i).slice(0, 10) }));
  await live.drafted(pool, w, draft).catch((e) => console.log(`  (the draft: ${e.message})`));
}

async function scene(pool, name, how) {
  const M = MOMENTS[name], { sportOf } = jiti("../../src/lib/sports/index.ts");
  const was = sportOf("football/nfl").timeline(kept).filter((x) => x.at), it = M.at && was.find((x) => M.at.test(x.text ?? "") || M.at.test((x.text ?? "").replace(/^\([^)]*\)\s*/, "")));
  if (M.at && !it) throw new Error(`${name}: no such play in this recording`);
  const friends = how === "full" || how === "friends", games_ = how === "full" || how === "games";
  // The moment itself, in the recording's time; and when it's to be now: about when the world's made and the page is in.
  const moment = M.over != null ? Date.parse(was.at(-1).at) : it ? Date.parse(it.at) : Date.parse(was[0].at) + M.first;
  const lead = games_ ? 42 * S : 20 * S, due = Date.now() + lead, by = due - moment - (M.over != null ? M.over * MIN : (M.from ?? M.after ?? 0) * S);
  const at = moment + by, now = () => Date.now();
  const summary = moved(kept, by), first = Date.parse(was[0].at) + by;
  const comments = [];
  for (let t = first - 15 * MIN, k = 0; t < at + 20 * MIN; t += 9 * S, k++) comments.push({ id: `ztfe${k}`, at: t, score: [3, 12, 41, 7, 88, 2, 19][k % 7], body: FANS[(k * 5) % FANS.length] });
  let score = 0;
  for (const p of was) {
    const n = Object.values(p.score).reduce((a, b) => a + b, 0);
    if (n > score) ROAR.forEach((body, i) => comments.push({ id: `ztfr${n}x${i}`, at: Date.parse(p.at) + by + (12 + i * 5) * S, score: 60 + i * 47, body }));
    score = Math.max(score, n);
  }
  const names = () => pool.query(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\\_nd\\_%'`);
  const w = await live.up(pool, {
    summary,
    ...(M.over != null ? { over: M.over } : { into: (due - first) / MIN }),
    speed: 1,
    also: games_ ? ["squares", "short"] : [],
    named: { name: "National Football League", short: "NFL" },
    threads: [{ id: "ztfe1", sub: "buffalobills", comments: comments.filter((_, i) => i % 2) }, { id: "ztfe2", sub: "Patriots", comments: comments.filter((_, i) => i % 2 === 0) }],
    before: async (x) => (await names(), games_ ? await games(pool, x) : null),
  });
  let b = null, on = true;
  try {
    if (M.over == null) w.replay.set(now());
    else {
      // Over, and its final kept, as it is a minute after the whistle (finals-now.ts; only production does it by itself).
      const providers = jiti("../../src/lib/server/sports/index.ts").sportsProviders({ base: w.espn.url });
      const day = new Date(w.espn.events.find((e) => e.id === w.event).at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
      await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
      await jiti("../../src/lib/server/sports/matchup.ts").storeEvents(providers[0].id, w.league, (await providers[0].eventsOn(w.league, day)).filter((e) => e.id === w.event));
      const kept = await jiti("../../src/lib/server/sports/finals.ts").saveFinals({ providers, only: [{ provider: providers[0].id, league: w.league, event: w.event }] });
      if (!kept.saved) console.log(`  (${name}: its final isn't kept: ${JSON.stringify(kept)})`);
    }
    // (None on it: the one the fixture starts to have the game here at all.)
    if (!games_) await pool.query("DELETE FROM leagues WHERE id = $1", [w.leagueId]);
    if (arg("logos", "real") === "real") await pictures(pool, w, "real");
    const room = `/api/sports/league/chat?league=${encodeURIComponent(w.league)}&couch=${w.couchId}`;
    if (friends) {
      const as = {};
      for (const who of ["riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
      // All live, or one of them three minutes behind on a recording: each heard from every few seconds, as an open page is.
      const beat = () => Promise.all(Object.entries(as).map(([who, x]) => x.call("GET", `${room}&on=${w.event}${who === M.behind ? `&clock=${now() - 3 * MIN}` : ""}`).catch(() => {})));
      await beat();
      void (async () => { while (on) { await wait(4 * S); if (on) await beat(); } })();
      // Said live, by somebody beside you: it's where the game was as they said it. (What's been said before this began is put back to when it was.)
      const say = async ([s, who, text]) => {
        const r = await as[who].call("POST", room, { text, event: w.event, eventAt: new Date(first).toISOString(), eventName: `${w.away.short} at ${w.home.short}`, ...(who === M.behind ? { moment: Math.round(at + s * S) } : {}) });
        if (r.body?.message?.id) await pool.query("UPDATE chat_messages SET created_at = to_timestamp($2 / 1000.0) WHERE id = $1", [r.body.message.id, at + s * S]);
        if (r.status !== 200) console.log(`  (${who}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)})`);
      };
      for (const x of M.said) at + x[0] * S <= now() ? await say(x) : setTimeout(() => void (on && say(x)), at + x[0] * S - now());
    }
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: H, headers: w.headers });
    const p = b.page;
    p.on("pageerror", (e) => ok(false, `${name} ${how}: no page errors`, e.message.slice(0, 300)));
    const look = async (n) => {
      await p.screenshot({ path: path.join(OUT, `${n}-${how}-${W}.png`) });
      const x = await p.evaluate(() => {
        const page = document.querySelector("[data-sport-live-top]")?.closest('[role="dialog"]') ?? document.body;
        const all = [...page.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== "hidden" && e.children.length === 0 && e.textContent.trim() && !e.closest("[data-may-cut], .overflow-x-auto, [data-slides], .sr-only, svg"));
        const said = (e) => e.textContent.trim().slice(0, 40);
        return { cut: all.filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).overflowX !== "visible").map(said), off: all.filter((e) => ((r) => r.right > innerWidth + 0.5 || r.left < -0.5)(e.getBoundingClientRect())).map(said), wide: document.documentElement.scrollWidth, screen: innerWidth };
      });
      ok(!x.cut.length, `${n} ${how}: nothing cut off`, x.cut);
      ok(!x.off.length, `${n} ${how}: nothing off the side`, x.off);
      ok(x.wide <= x.screen, `${n} ${how}: no wider than the phone`, x.wide);
      const lines = await p.locator("[data-talk-play]").evaluateAll((all) => all.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
      if (lines.length) console.log(`  ${n} ${how}: ${lines.slice(-4).join(" | ")}`);
      ok(!lines.some((t) => /[A-Z]{5,}|\(|eligible|\bat [A-Z]{2,3} \d/.test(t)), `${n} ${how}: every play in our own words`, lines);
    };
    const settled = () => p.waitForFunction(() => !document.querySelector("[data-fp-replay]") || document.querySelector("[data-fp-replay]").style.opacity === "1", null, { timeout: 12 * S }).catch(() => {});
    const url = `${BASE}/home?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}`;
    if (M.left) {
      // On a recording of your own, closed this long ago: what's been played since isn't told till you say where you are.
      await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
      const gone = M.left * MIN, clock = { mode: "synced", at: now() - gone - 30 * S, wall: now() - gone, running: true, copy: "ads" };
      await p.evaluate(([k, l, c, left]) => (localStorage.setItem(k, JSON.stringify(c)), localStorage.setItem(l, JSON.stringify(left))), [`gys-sport-clock:${w.league}:${w.event}`, `gys-sport-left:${w.event}`, clock, { wall: clock.wall, moment: clock.at, words: null, mode: "synced", running: true }]);
    }
    await p.goto(url, { waitUntil: "load", timeout: 90 * S }).catch(() => p.goto(url, { waitUntil: "load", timeout: 90 * S }));
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    if (M.page === "start") {
      await p.locator('[data-play="watch-from"]').filter({ visible: true }).first().waitFor({ timeout: 60 * S });
      await wait(3 * S);
      return await look(name);
    }
    if (!M.left) await Promise.race([tv.start(p, M.over != null ? "end" : "live"), p.locator("[data-sport-chat-input]").filter({ visible: true }).first().waitFor({ timeout: 60 * S })]).catch((e) => console.log(`  (${name}: ${e.message.slice(0, 120)})`));
    await p.locator("[data-sport-live-top]").waitFor({ timeout: 60 * S });
    await p.mouse.move(2, 2);
    if (M.shots) {
      ok(now() < at, `${name} ${how}: in before it happened`, `${Math.round((now() - at) / S)} s after`);
      for (const [i, s] of M.shots.entries()) {
        await wait(at + s * S - now());
        await look(i ? `${name}-${i + 1}` : name);
      }
      return;
    }
    await wait(Math.max(5 * S, at + (M.after ?? 0) * S - now()));
    await settled();
    await look(name);
    if (name === "asks" && friends) {
      // Jordan, at the foot of his own phone: what happens next. It's on Alex's while he looks at the game, as a question is.
      const j = await open({ user: fixture.username("jordan"), pass: fixture.PASSWORD, width: W, height: H, headers: w.headers, motion: "reduce" });
      try {
        await j.page.goto(url, { waitUntil: "load", timeout: 90 * S });
        await tv.start(j.page, "live").catch(() => {});
        await tv.games(j.page, "make");
        await j.page.locator('[data-make-chip="call"]').click({ timeout: 10 * S });
        await j.page.locator('[data-make-square="call-next"] button').first().click({ timeout: 10 * S });
        await j.page.screenshot({ path: path.join(OUT, `asking-${how}-${W}.png`) });
        await j.page.locator("[data-make-start]").click({ timeout: 10 * S });
        await j.page.locator("[data-make-call]").first().click({ timeout: 15 * S });
        for (const s of [8, 25]) {
          await wait(s * S);
          await look(`asks-${s}`);
        }
      } catch (e) {
        await j.page.screenshot({ path: path.join(OUT, `stopped-asking-${how}.png`) }).catch(() => {});
        throw e;
      } finally {
        await j.close();
      }
    }
    if (name === "question") ok(await p.locator("[data-mid-ask]").count(), `${how}: it's asked`);
    if (how === "full" && name === "play") {
      await tv.games(p);
      await wait(700);
      await p.screenshot({ path: path.join(OUT, `games-${how}-${W}.png`) });
    }
  } catch (e) {
    await b?.page.screenshot({ path: path.join(OUT, `stopped-here-${name}-${how}.png`) }).catch(() => {});
    ok(false, `${name} ${how}`, e.message.slice(0, 300));
  } finally {
    on = false;
    await b?.close().catch(() => {});
    // (The app's own connections are kept: the next one's made with the same copy of it.)
    await live.down(pool, { ...w, appPool: null });
  }
}

(async () => {
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("a local database only");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  for (const how of WITH) for (const name of ONLY.length ? ONLY : Object.keys(MOMENTS)) await scene(pool, name, how);
  await pool.end();
  console.log(failed ? `${failed} wrong, ${passed} right` : `ALL RIGHT: ${passed}. Pictures in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
