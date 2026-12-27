// Dev-only check that the guesses a show's games and its watch along set go by nothing later than the episode before (docs/PLAN-story-games.md, "What the other guesses go by"; the user, 2026-12-26: "for
// over unders or any kind of guess it should be reasonable to what someone knows up to episode 3 and the decision has no influence on episodes later than 3"). On story-fixture.js's two made-up seasons, a
// competition and a story, each over: what somebody who's seen Episode 3 is handed about Episode 4 with the whole record in the database, then with everything after Episode 3 taken out, compared:
//   the show's calls, the watch along's calls with the numbers of its over/unders, a round of trivia, a poll, and what bingo's writer is told
// And somebody who only comes in at Episode 5, on a team that isn't there till Episode 6 (story-fixture.js `comers`; BACKLOG 1095), in the season's list from the start: every game there is started on that
// season by somebody who's seen four, beside a friend who's seen it all and has them on their team; then every read the app answers (every-door.js) asked as that somebody, and nothing in any of
// them says either's there. As the friend, they are: it isn't that nothing's read.
//
//   node scripts/dev-test/check-guesses-past.js --copy=<a local copy of the database>      (or AUTH_DATABASE_URL on this PC). No server, no bot. Cleans up after itself.
//        [--only=guesses|doors]  one half    [--unsaid]  the doors with nobody having said when they come in: what it would be without this, to see that the check sees
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
const copy = process.argv.find((a) => a.startsWith("--copy="))?.slice(7);
if (copy) process.env.AUTH_DATABASE_URL = Object.assign(new URL(process.env.AUTH_DATABASE_URL), { hostname: "localhost", port: "5442", pathname: `/${copy}` }).toString();
for (const k of ["LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "OPENAI_KEY", "XAI_API_KEY"]) process.env[k] = "";
// (Each look loads the app afresh, with a pool of its own that would hold its connections for minutes: a few dozen of them, and there's none left for anybody on this PC.)
const pg = require("pg");
const Kept = pg.Pool;
pg.Pool = class extends Kept {
  constructor(o) {
    super({ ...o, idleTimeoutMillis: 300 });
  }
};
const fixture = require("./story-fixture");
const Bingo = require("../../db/bingo-research.js");
const Trivia = require("../../db/trivia-research.js");
const SAME = { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } };
const jiti = require("jiti")(__filename, SAME);

let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `\n${String(detail).slice(0, 3000)}`}`);
  if (!ok) failures++;
};
/** What's asked of an AI about a season it could have read the whole of (BACKLOG 1096): each says neither which it is nor anybody's name, and is the same whatever came after. */
const blind = (pool, me, seasonId, fresh) => {
  const { blindThrough } = fresh("../../src/lib/server/blind.ts");
  return {
    "what the writer of a season's own squares is told": async () => Bingo.buildBingoPrompt(await Bingo.bingoContext(pool, seasonId, null, { blind: blindThrough })),
    "what trivia's writer is told": async () => Trivia.buildTriviaPrompt({ ...(await Trivia.castFor(pool, seasonId, 3, { blind: blindThrough })), episode: 3 }),
    "what the writer of made-for games is told": async () => (await fresh("../../src/lib/server/made-games.ts").madeQuestion(me, seasonId, [])).prompt,
  };
};
/** What each hands somebody, less what's only a clock's. (Loaded afresh each time: some keep what they worked out for a minute, which would hide what a second look finds.) */
async function guesses(pool, me, seasonId, couchId, now) {
  const fresh = require("jiti")(__filename, { ...SAME, moduleCache: false });
  const asks = {
    "the show's calls": () => fresh("../../src/lib/server/calls.ts").episodeCalls(me, seasonId, couchId, 4, now),
    "the watch along's calls and their numbers": () => fresh("../../src/lib/server/show-calls.ts").callsRead(me, seasonId, couchId, 4, { at: 0 }, now),
    "a round of trivia": () => fresh("../../src/lib/server/trivia.ts").seasonTrivia(me, seasonId, couchId, now),
    "a poll": () => fresh("../../src/lib/server/polls.ts").seasonPolls(me, seasonId, couchId, now),
    "what bingo's writer is told": async () => Bingo.buildBingoPrompt(await Bingo.bingoContext(pool, seasonId, 4, {})),
    ...blind(pool, me, seasonId, fresh),
  };
  const out = {};
  for (const [k, f] of Object.entries(asks)) out[k] = JSON.stringify(await f().catch((e) => `refused: ${e.message}`), (key, v) => (["at", "now", "asOf"].includes(key) ? undefined : v));
  return out;
}
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);

/** The show's calls (BACKLOG 1094): only what's come up by then or is part of every episode, kept as it was asked, and what a game had asked before they were kept left as it was. */
async function fair(pool, me, seasonId, couchId, now, first) {
  const q = async (sql, more = []) => (await pool.query(sql, [seasonId, ...more])).rows;
  const been = new Set((await q("SELECT DISTINCT event_type AS e FROM season_decisions WHERE season_id = $1 AND episode_number <= 3 AND event_type <> ''")).map((r) => r.e));
  const asks = (text) => JSON.parse(text).questions.filter((x) => x.kind === "yesno").map((x) => x.key.slice(2));
  const [was] = await q("SELECT moments FROM season_calls WHERE season_id = $1 AND episode = 4");
  check(asks(first).length > 0 && asks(first).every((m) => been.has(m)), "the show's calls: what Episode 4 is asked about has come up by Episode 3", first);
  check(JSON.stringify(was?.moments.map((m) => m.id)) === JSON.stringify(asks(first)), "the show's calls: written down as it's asked", JSON.stringify(was));
  // A result put right since would ask something else of it now: it's asked what it was.
  await q("UPDATE season_decisions SET event_type = 'exileWent' WHERE season_id = $1 AND episode_number <= 3 AND event_type = ANY($2::text[])", [asks(first)]);
  const again = await guesses(pool, me, seasonId, couchId, now);
  check(JSON.stringify(asks(again["the show's calls"])) === JSON.stringify(asks(first)), "the show's calls: the same after an earlier result's put right", again["the show's calls"]);
  await q("UPDATE season_decisions SET event_type = $2 WHERE season_id = $1 AND episode_number IN (1, 2) AND event_type = 'exileWent' AND castaway_name <> 'Rose Quill'", [asks(first)[0]]);
  // Before they were kept: somebody called Episode 4 on what it asked then.
  await q("DELETE FROM season_calls WHERE season_id = $1");
  await q("INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($2, $1, 4, 'm:zt-as-it-was', 'yes')", [me.id]);
  const old = asks((await guesses(pool, me, seasonId, couchId, now))["the show's calls"]);
  const { drawnMoments } = jiti("../../src/lib/game/calls.ts");
  const { seasonBook } = jiti("../../src/lib/server/calls.ts");
  check(JSON.stringify(old) === JSON.stringify(drawnMoments(await seasonBook(seasonId, 3), 4, true).map((m) => m.id)), "the show's calls: an episode called before this keeps what it asked", old.join(", "));
  const kept = await q("SELECT episode FROM season_calls WHERE season_id = $1 ORDER BY 1");
  check(kept.map((r) => r.episode).join() === "0,1,2,3,4", "the show's calls: and so does every one before it, and none after", kept.map((r) => r.episode).join());
  await q("DELETE FROM episode_calls WHERE season_id = $1");
}

/** Everything a phone can ask, as somebody who's seen Episode 4, with a game of every kind on the season; and as a friend who's seen it all. */
async function doors(pool) {
  const app = require("./in-process").app({ whole: true });
  const { everyDoor } = require("./every-door");
  const G = app.load("src/lib/game/start-gallery/index.js");
  const { seasonId, users, couchId } = await fixture.up(pool, { aired: 8, contest: true, told: true, comers: true });
  if (!process.argv.includes("--unsaid")) await app.load("src/lib/server/came-in.ts").fillShownFrom(seasonId);
  await pool.query("UPDATE show_follows SET seen_through = 4 WHERE season_id = $1", [seasonId]);
  const [ada, mo] = [await app.signIn(fixture.username("ada"), fixture.PASSWORD), await app.signIn(fixture.username("mo"), fixture.PASSWORD)];
  const at = `/api/seasons/${seasonId}/start?couch=${couchId}`;
  const { json: page } = await ada("GET", `${at}&wizard=1&start=5`);
  if (!page?.wizard) throw new Error(`Start a game: ${JSON.stringify(page).slice(0, 300)}`);
  const pg = { ...G.pageFacts(page.wizard.page, { show: page.label }), ownPace: page.ownPace, from: page.from };
  if (pg.from !== 5) throw new Error(`games here start from Episode ${pg.from}`);
  const [games, refused] = [[], []];
  for (const b of G.BASES) {
    const spec = G.baseSpec(b, { from: pg.from, to: b.len === "1 episode" ? pg.from : null }, pg);
    if (!spec) continue;
    // (A gallery's game names moments every rulebook of its kind has, and teams as big as a whole cast allows: this show's, and small enough for the six still in.)
    let said = JSON.stringify(spec).replace(/"(cried|idolFound)"/g, '"advantagesGot"').replace(/"idolPlayed"/g, '"advantagesPlayed"').replace(/"individualImmunity"/g, '"immunityChallengeWon"');
    const post = (bots) => ada("POST", at, { spec: JSON.parse(said), name: `ZT ${b.id}`, tell: false, bots, made: { base: b.id, about: "As it's said.", unchanged: true }, another: true });
    let r = await post(2);
    if (r.status === 409 && /more than the/.test(r.text)) {
      const small = JSON.parse(said);
      small.get.each = 2;
      if (small.count?.start) small.count.start = 1;
      if (small.count?.best) small.count.best = 1;
      said = JSON.stringify(small);
      r = await post(0);
    }
    if (r.status === 200) games.push({ id: r.json.leagueId, base: b.id });
    else refused.push(`${b.id}: ${r.status} ${String(r.json?.error ?? r.text).slice(0, 100)}`);
  }
  console.log(`${games.length} kinds of game started from Episode ${pg.from}${refused.length ? `; not on this show: ${refused.length}\n  ${refused.join("\n  ")}` : ""}`);
  // The friend who's ahead has them: on a team, in a lineup, in a pick, all from after they came in.
  const { withLeagueLock } = app.load("src/lib/server/db.ts");
  const S = app.load("src/lib/game/state-logic.js").default ?? app.load("src/lib/game/state-logic.js");
  const [world, apart] = [[], []];
  let given = 0;
  for (const g of games) {
    // (He comes in where she does, and gets to the end below.)
    const door = `/api/couches/${couchId}/games/${g.id}`;
    const can = (await mo("GET", `${door}?start=5`).catch(() => null))?.json;
    const joined = await mo("POST", door, { action: "join", start: can?.start ?? 5, team: (can?.pool ?? []).slice(0, can?.team ?? 0).map((c) => c.id) }).catch((e) => ({ status: 599, text: e.message }));
    if (joined.status !== 200) apart.push(`${g.base}: ${joined.status} ${joined.text.slice(0, 80)}`);
    await withLeagueLock(g.id, (s) => {
      const zed = s.castaways.find((c) => c.name === "Zed Later");
      const seat = s.players.find((p) => /^mo$/i.test(p.name)) ?? s.players.find((p) => p.automated);
      if (!zed || !seat) return;
      if (seat.lateJoin) Object.assign(seat.lateJoin, { seenThrough: 8, catchingUp: false });
      const held = s.castaways.find((c) => (c.ownerIds ?? []).includes(seat.id));
      if (held && S.piecesOf(s).hasRoster) {
        S.Core.addOwner(s, zed.id, seat.id);
        given++;
        s.midSeason = s.midSeason ?? {};
        (s.midSeason.log = s.midSeason.log ?? []).push({ id: "zt-tx", type: "replenish", playerId: seat.id, addedCastawayId: zed.id, droppedCastawayId: null, episode: 5, at: new Date().toISOString() });
        const ep = s.episodes.find((e) => e.number === 6);
        if (ep) ep.lineups = { ...(ep.lineups ?? {}), [seat.id]: [zed.id] };
      }
    });
    const { rows: [l] } = await pool.query("SELECT state->'episodes' AS eps, state->'players' AS players, state->'castaways' AS castaways FROM leagues WHERE id = $1", [g.id]);
    world.push({ id: g.id, base: g.base, epIds: (l.eps ?? []).slice(-2).map((e) => e.id), seats: (l.players ?? []).map((p) => p.id), has: JSON.stringify(l.castaways ?? []).includes("Zed Later") });
  }
  console.log(`the friend who's ahead is in ${games.length - apart.length} of them, and they're on a team, his or a computer player's as far on, in ${given}${apart.length ? `; not joined: ${apart.length} (${apart[0]})` : ""}`);
  await pool.query("UPDATE show_follows SET seen_through = 8 WHERE season_id = $1 AND user_id = $2", [seasonId, users.mo]);
  await pool.query("UPDATE league_memberships SET results_seen_through = 8 WHERE user_id = $1", [users.mo]);
  const list = everyDoor({ seasons: [seasonId], couches: [couchId], games: world, people: [users.ada, users.mo], asks: [couchId, null] });
  const ask = async (as, all) => {
    const [found, broke] = [new Map(), new Map()];
    let n = 0;
    const said = console.error;
    console.error = () => {};
    for (const d of all) {
      const r = await as("GET", d.url).catch((e) => ({ status: 599, text: e.message }));
      n++;
      if (r.status >= 500) broke.set(d.route, `${r.status} ${r.text.slice(0, 160)} at ${d.url}`);
      const m = fixture.COMERS.exec(r.text);
      if (m) found.set(d.route, [...(found.get(d.route) ?? []), `${m[0]} at ${d.url}: ...${r.text.slice(Math.max(0, m.index - 160), m.index + 60)}...`]);
    }
    console.error = said;
    return { found, broke, n };
  };
  const mine = await ask(ada, list.doors);
  console.log(`${mine.n} reads of ${new Set(list.doors.map((d) => d.route)).size} addresses as somebody at Episode 4; not asked: ${list.skipped.length} that belong to nobody here, ${list.unfilled.map(([r]) => r).join(", ") || "none"}`);
  check(!mine.found.size, "nothing any read says to somebody at Episode 4 names who comes in at Episode 5, the team that's there from Episode 6, or a word of what's ahead", [...mine.found].map(([r, x]) => `${r} (${x.length})\n    ${x[0]}`).join("\n"));
  if (mine.broke.size) console.log(`NOTE broke, before or after this: \n  ${[...mine.broke].map(([r, x]) => `${r}: ${x}`).join("\n  ")}`);
  const theirs = await ask(mo, list.doors.filter((d) => /\/(stats|games|calls|start|space|episodes|how-it-works)\b/.test(d.route)));
  check([...theirs.found.keys()].some((r) => r.endsWith("/stats")) && [...theirs.found.keys()].some((r) => r.endsWith("/games")), "and somebody who's seen it all has them", [...theirs.found.keys()].join(", "));
  await fixture.down(pool);
}

(async () => {
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { fillShownFrom } = jiti("../../src/lib/server/came-in.ts");
  try {
    if (only !== "guesses") await doors(pool);
    for (const contest of only === "doors" ? [] : [true, false]) {
      const what = contest ? "a competition" : "a story";
      const { seasonId, users, couchId } = await fixture.up(pool, { aired: 8, contest, told: true, comers: true });
      const q = (sql) => pool.query(sql, [seasonId]);
      const [me, now] = [{ id: users.ada, name: "Ada", role: "user" }, new Date()];
      await q("UPDATE show_follows SET seen_through = 3 WHERE season_id = $1");
      await fillShownFrom(seasonId);
      const whole = await guesses(pool, me, seasonId, couchId, now);
      for (const [k, v] of Object.entries(whole)) check(!fixture.COMERS.test(v), `${what}: ${k}: nobody who comes in later, and no team that isn't there yet`, v);
      await q("DELETE FROM season_cast WHERE season_id = $1 AND name = 'Zed Later'");
      await q("DELETE FROM episode_research r USING show_seasons ss WHERE ss.id = $1 AND r.show_id = ss.show_id");
      // (What an episode was asked is written down as it's asked: each look here is a season's first.)
      await q("DELETE FROM season_calls WHERE season_id = $1");
      await q("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number > 3");
      await q("UPDATE season_episodes SET title = CASE WHEN number = 4 THEN title END, headline = NULL, summary = NULL, summary_at = NULL WHERE season_id = $1 AND number > 3");
      // Nobody's name, nor the show's, is in what those three are asked. (Said a word at a time: "The Porter" is anybody's word.)
      const people = (await q("SELECT name, goes_by FROM season_cast WHERE season_id = $1")).rows.flatMap((c) => [...c.name.replace(/[".]/g, " ").split(/\s+/), c.goes_by ?? ""]).filter((x) => x.length > 2 && !/^(the|porter|dr)$/i.test(x));
      const own = new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...people, "ZT", "Isle", "Clinic", "Orla", "Tarn", "Zeal Cove"].join("|")})(?![\\p{L}\\p{N}])`, "u");
      for (const k of Object.keys(whole).filter((x) => /squares|trivia's writer|made-for/.test(x))) check(!own.test(whole[k]) && !/season 1\b/i.test(whole[k]), `${what}: ${k}: no name, and not which season it is`, own.exec(whole[k])?.[0] ?? "season 1");
      const cut = await guesses(pool, me, seasonId, couchId, now);
      for (const k of Object.keys(whole)) {
        check(!/^"refused/.test(whole[k]), `${what}: ${k}: there to be looked at`, whole[k]);
        check(whole[k] === cut[k], `${what}: ${k}: the same for somebody at Episode 3, with what's after it and without`, `${whole[k].slice(0, 1400)}\n=======\n${cut[k].slice(0, 1400)}`);
      }
      if (contest) await fair(pool, me, seasonId, couchId, now, cut["the show's calls"]);
      await fixture.down(pool);
    }
    console.log(failures ? `\n${failures} FAILED` : "\nall held");
  } finally {
    await fixture.down(pool).catch((e) => console.error("down:", e.message));
  }
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
