/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: "Three people for $100. Change one each episode." (src/lib/server/cap.ts, state-logic.js PaidLogic), played by the app's own routes in this process
// (in-process.js: no server), on a finished season at your own pace. Made-up people: Jo, who chooses, Rose, who never touches it, and Mo, who joins partway.
//
//   node scripts/dev-test/cap-game.js check --db=restore_<name> [--seasons=survivor:50,the-challenge:41] [--from=2] [--each=3] [--changes=1]
//        each season from its first pick to its end: every price, offer and total beside the page the rule was said yes to (src/new/dev/cap-play/rules.ts), the same tap twice at
//        once, two phones after one place, a phone still on the last episode, and who's told what. Counts only: nobody who went home, and nobody who won, is ever printed.
//   node scripts/dev-test/cap-game.js up --db=restore_<name> [--season=survivor:50] [--through=6] [--people=2] [--bots=3] [--from=2] [--gone=0] [--whole] [--late] [--ahead] [--odd] [--pace=live]
//        leaves one up with Jo that far along (1: nobody's picked yet; 99: to its end). `--gone=2`: Jo has two who go home the same night, and it stops there (a season where that
//        many do). `--whole`: on past --through to a night all of Jo's are still in. `--late`: and Vic, on the couch and not in the game yet (the last of its people). `--ahead`: everybody but Jo plays on to its end. `--odd`: Jo's own are called something long, and two have no picture (in this game only). `--pace=live` with --from=<the next to air> and
//        --through=1: a season that's on now, everything so far watched, and nobody's picked yet. Ids and Jo's cookie: .ui-atlas/cap-game/up.json. Its pages, looked at and pictured: cap-page.js.
//   node scripts/dev-test/cap-game.js down --db=restore_<name>
//
// Its rows are zt_capg…, and go at the end but for `up`'s. A restore_ copy on this machine only, and never a season in NEVER.
require("dotenv").config({ path: ".env.local", quiet: true });
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const root = path.join(__dirname, "..", "..");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
process.env.AUTH_DATABASE_URL = url.toString();
const S = require("../../src/lib/game/state-logic.js");
const G = require("../../src/lib/game/game-spec/index.js");
const Bots = require("../../src/lib/game/bot-logic.js");
const R = require("jiti")(__filename)("../../src/new/dev/cap-play/rules.ts");
const { PaidLogic: P, GhostLogic: Gh } = S;
/** Seasons somebody here is partway through: not even their counts. */
const NEVER = new Set(["the-traitors-2:3", "the-challenge:42", "below-deck:13"]);
const KEPT = path.join(root, ".ui-atlas", "cap-game");
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
const num = (k, d) => Number(arg(k, String(d)));
const SPEC = ({ each = 3, changes = 1, from = 2 } = {}) => ({
  preset: "weekly-lineup",
  get: { by: "draft", each, order: "blind", own: "shared", budget: { total: 100, holds: "paid" } },
  count: { best: each },
  span: { from, to: null },
  ...(changes === 1 ? {} : { extras: { waivers: { ...G.paidWaivers(), windows: { schedule: "everyEpisode", every: 3, swaps: changes } } } }),
});

let c;
const q = async (sql, p) => (await c.query(sql, p)).rows;
const down = async () => {
  await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE created_by LIKE 'zt_capg%')");
  await q("DELETE FROM couches WHERE created_by LIKE 'zt_capg%'");
  await q(`DELETE FROM "user" WHERE id LIKE 'zt_capg%'`);
};
async function seasonOf(key) {
  if (NEVER.has(key)) throw new Error("not that one");
  const [s, n] = key.split(":");
  const [x] = await q("SELECT ss.id, ss.episode_count AS eps, s.slug, ss.season_number AS n FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.slug = $1 AND ss.season_number = $2", [s, Number(n)]);
  if (!x) throw new Error(`no ${key}`);
  return x;
}
const app = () => (app.one ??= require("./in-process.js").app({ whole: true }));
/** Somebody made up, signed in, on the couch (the first of them has it). `ask` throws on anything but a 200; `try_` says what came back. */
async function person(name, season, couch) {
  const id = `zt_capg_${name.toLowerCase()}`;
  await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, now(), now())`, [id, name]);
  couch ??= (await q("INSERT INTO couches (name, created_by) VALUES ('ZT cap game', $1) RETURNING id", [id]))[0].id;
  await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, id]);
  await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 0)", [id, season.id]);
  const token = crypto.randomBytes(24).toString("base64url");
  await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '6 hours', now(), now())`, [crypto.randomUUID(), token, id]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const try_ = async (method, at, body) => {
    const r = await app().ask(method, at, body, { cookie });
    let json = r.json;
    if (json === undefined || json === null || typeof json === "function") try { json = JSON.parse(r.text); } catch { json = { text: r.text }; }
    return { status: r.status, json };
  };
  const ask = async (method, at, body) => {
    const r = await try_(method, at, body);
    if (r.status !== 200) throw new Error(`${name}: ${method} ${at.replace(/[0-9a-f-]{36}/g, "…")} ${r.status} ${r.json?.error ?? ""}`);
    return r.json;
  };
  return { id, name, couch, cookie, ask, try_ };
}
const read = async (league) => S.migrateLeagueState((await q("SELECT state FROM leagues WHERE id = $1", [league]))[0].state);
const seatOf = async (league, who) => (await q("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [league, who.id]))[0]?.player_id;
/** The season as the page it's checked against reads one: who's in it, when each went, and what each made an episode (in hundredths: the page adds whole numbers, and a dancer's 25.4 isn't one). */
function plain(state) {
  // (To its end, or to an episode nobody's entered the results of: a reveal stops there.)
  const eps = new Set(state.episodes.filter((e) => S.EpisodeLogic.hasResults(e)).map((e) => e.number));
  let last = 0;
  while (eps.has(last + 1)) last++;
  const stints = S.StintLogic.at(state);
  const pts = Array.from({ length: last + 1 }, (_, n) => S.PriceLogic.points(state, n));
  const wins = new Set(S.formatOf(state).winnerMethods ?? []);
  return {
    episodes: last,
    // (By id: people level on points are picked between by it in the game, by the cast's order on the page.)
    cast: [...state.castaways].sort((a, b) => (a.id < b.id ? -1 : 1)).map((x) => {
      const exit = stints.exit(x, last);
      const won = exit && exit.episode === last && (wins.has(x.exitMethod) || /winner|sole survivor/i.test(x.exitMethod ?? ""));
      return { id: x.id, name: x.name, photo: null, out: exit && !won ? exit.episode : null, points: pts.slice(1).map((m, i) => Math.round((m.get(x.id) - pts[i].get(x.id)) * 100)), why: [] };
    }),
  };
}
async function world(season, { from = 2, bots = 2, others = ["Rose"], ...o } = {}) {
  await down();
  const jo = await person("Jo", season);
  const rest = [];
  for (const name of others) rest.push(await person(name, season, jo.couch));
  // (What only the couch can say is worth nothing, as Start a game has it: start-gallery/index.js fitCouchWord.)
  const page = (await jo.ask("GET", `/api/seasons/${season.id}/start?couch=${jo.couch}&wizard=1`)).wizard?.page, spec = SPEC({ from, ...o });
  const said = (page?.ctx?.moments ?? []).filter((m) => !(m.answeredBy === "research" || (m.auto && m.answeredBy !== "league")));
  if (said.length) spec.score = { by: "moments", points: Object.fromEntries(said.map((m) => [m.id, 0])) };
  const made = await jo.ask("POST", `/api/seasons/${season.id}/start?couch=${jo.couch}`, { spec, name: "Salary cap", bots, level: "normal", tell: false, pace: arg("pace", "own") });
  const league = made.leagueId;
  if (!(await read(league)).episodes.some((e) => S.EpisodeLogic.hasResults(e))) throw new Error("none of that season's out yet");
  const w = { season, league, couch: jo.couch, jo, rest, from };
  jo.seat = await seatOf(league, jo);
  for (const p of rest) await join(w, p);
  return w;
}
/** Into the game from its start, with whatever comes before it watched. */
async function join(w, p) {
  await p.ask("POST", `/api/couches/${w.couch}/games/${w.league}`, { action: "join", start: w.from });
  p.seat = await seatOf(w.league, p);
  for (let n = 1; n < w.from; n++) if ((Gh.lateJoinOf(await read(w.league), p.seat)?.seenThrough ?? 0) < n) await reveal(w, p, n);
}
const reveal = (w, p, n) => p.ask("POST", `/api/seasons/${w.season.id}/reveal`, { episode: n, couch: w.couch });
const tap = (w, p, body) => p.ask("POST", `/api/leagues/${w.league}/cap`, body).then((r) => r.turn);
const view = async (w, p) => (await p.ask("GET", `/api/seasons/${w.season.id}/games?only=${w.league}&couch=${w.couch}`)).games[0];
/** Taken for how they've done lately: the best of the market there's enough for. */
const liked = (turn) => turn.market.filter((m) => m.can && !turn.team.some((h) => h.id === m.id)).sort((a, b) => b.points - a.points || a.cost - b.cost)[0];
const sameTurn = (turn, season, g, why) => {
  const shop = R.shop(season, g);
  assert.equal(turn.money, shop.money, `${why}: money`);
  assert.equal(turn.need, shop.need, `${why}: places`);
  assert.deepEqual(turn.team.map((h) => `${h.id} ${h.cost}`).sort(), g.teams.you.map((h) => `${h.id} ${h.paid}`).sort(), `${why}: the team`);
  for (const m of turn.market) if (shop.offer.has(m.id)) assert.deepEqual([m.cost, m.can], [shop.offer.get(m.id), shop.can(m.id)], `${why}: an offer`);
};

// ---- What everybody else's phone is sent ----
/** Every address that says anything of a game, asked as `p`. (Not what-ifs: no game of theirs is in it, and asking starts it thinking.) */
const ADDRESSES = (w, n) => {
  const s = `/api/seasons/${w.season.id}`, k = `couch=${w.couch}`;
  return [
    ...["games", `games?only=${w.league}`, `games?only=${w.league}&ahead=blind`, "backstage", `backstage/rules?league=${w.league}`, "changes", "fill", `replacements?league=${w.league}`, "episodes", "roster", "archive", "counts", "notifications", "stats", "record", `record/${Math.max(1, n)}`, "waivers", "story", `watch/${n + 1}?at=0&rv=-`, `watch/${n + 1}/locks`].map((u) => `${s}/${u}${u.includes("?") ? "&" : "?"}${k}`),
    ...[`couches/${w.couch}/games`, `couches/${w.couch}/games/${w.league}`, `couches/${w.couch}/hub`, `couches/${w.couch}/now`, `couches/${w.couch}/chat`, "me", "me/home", "kept-app", `leagues/${w.league}/points`].map((u) => `/api/${u}`),
  ];
};
function differs(a, b, at = "", out = new Set()) {
  if (a === b) return out;
  if (a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differs(a[k], b[k], `${at}.${k}`, out);
    return out;
  }
  return out.add(at || "(all of it)");
}
/** `p`'s phone asked for everything with one thing done by the rest, then with another (`make(state, which)` does it): whatever differs was told to it. */
async function told(w, p, n, make, why) {
  const was = (await q("SELECT state FROM leagues WHERE id = $1", [w.league]))[0].state;
  const save = (s) => q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [w.league, s]);
  const two = [0, 1].map((k) => { const s = S.migrateLeagueState(structuredClone(was)); make(s, k); return s; });
  assert.notDeepEqual(two[0].castaways.map((x) => x.ownerIds), two[1].castaways.map((x) => x.ownerIds), `${why}: the two are the same, so this proves nothing`);
  const urls = ADDRESSES(w, n), reads = [];
  for (const s of [two[0], two[0], two[1]]) {
    await save(s);
    const m = new Map();
    for (const u of urls) m.set(u, await p.try_("GET", u));
    reads.push(m);
  }
  await save(was);
  const bad = [];
  let ok = 0;
  for (const u of urls) {
    const [x, again, y] = reads.map((m) => m.get(u)), own = differs(x.json, again.json);
    ok += x.status === 200;
    const at = [...differs(x.json, y.json)].filter((k) => !own.has(k));
    if (at.length || x.status !== y.status) bad.push(`${u.replace(/[0-9a-f-]{36}/g, "…")}: ${at.slice(0, 5).map((k) => `${k} (${[x, y].map((r) => JSON.stringify(k.split(".").slice(1).reduce((v, key) => v?.[key], r.json)) ?? "nothing").map((v) => v.slice(0, 160)).join(" / ")})`).join(", ")}`);
  }
  assert.deepEqual(bad, [], `${why}: told`);
  assert.ok(ok > urls.length * 0.7, `${why}: only ${ok} of ${urls.length} answered`);
  return ok;
}
/** A seat's turns from here to the end of episode `to`, played by somebody who likes the dearest (0) or the cheapest (1). */
function playOn(s, seat, from, to, k) {
  for (let after = from; after <= to; after++) {
    let t = P.at(s, seat, after);
    if (!t) return;
    if (t.changes && t.team.length) { const out = t.team[k ? 0 : t.team.length - 1]; if (P.canTakeOut(t, out.id)) t = P.act(s, seat, after, { out: out.id }).seat; }
    for (let i = 0; i < 9 && P.shop(t).need; i++) {
      const can = [...P.shop(t).offer].filter(([id]) => P.canBuy(t, id)).sort((a, b) => (k ? a[1] - b[1] || (a[0] < b[0] ? 1 : -1) : b[1] - a[1]));
      if (!can.length) break;
      t = P.act(s, seat, after, { buy: can[0][0] }).seat;
    }
    if (after < to) { Bots.catchUpTo(s, after + 1); Gh.moveTo(s, seat, after + 1); }
  }
}

const CMD = {
  down,
  async check() {
    const from = num("from", 2), each = num("each", 3), changes = num("changes", 1), ours = each === R.EACH && changes === R.CHANGES;
    for (const key of arg("seasons", "survivor:50").split(",")) {
      const season = await seasonOf(key), t0 = Date.now();
      const w = await world(season, { from, each, changes, others: ["Rose"] });
      const { jo, rest: [rose] } = w;
      const full = plain(await read(w.league));
      let taps = 0, asked = 0, two = 0, most = 0, mo = null;
      let g = R.begin(0, [], from), r = R.begin(0, [], from);
      // Before anybody's watched any of it: who Jo has picked is nobody else's to know.
      asked += await told(w, rose, from - 1, (s, k) => playOn(s, jo.seat, from - 1, from - 1, k), "a first team");
      // Whoever runs the game picks one for Rose, and it says so, naming nobody; nobody else can.
      const whom = liked(await tap(w, jo, { back: 0, playerId: rose.seat }));
      assert.ok((await tap(w, jo, { buy: whom.id, playerId: rose.seat })).team.some((h) => h.id === whom.id));
      assert.equal((await rose.try_("POST", `/api/leagues/${w.league}/cap`, { fill: true, playerId: jo.seat })).status, 403, "picking for a friend is for whoever runs it");
      assert.deepEqual((await q("SELECT text FROM league_changes WHERE league_id = $1 AND kind = 'waivers'", [w.league])).map((x) => x.text), ["Picked for Rose"]);
      for (let n = from; n <= full.episodes; n++) {
        const why = `${key} Episode ${n}`, after = n - 1;
        let turn = await tap(w, jo, { back: 0, after });
        assert.equal(turn.after, after, why);
        two += turn.gone.length > 1;
        most = Math.max(most, turn.gone.length);
        const both = async (move, mirror) => {
          // (The same thing from two phones at once is one thing done.)
          const [a, b] = await Promise.all([jo.try_("POST", `/api/leagues/${w.league}/cap`, { ...move, after }), jo.try_("POST", `/api/leagues/${w.league}/cap`, { ...move, after })]);
          assert.deepEqual([a.status, b.status], [200, 200], `${why}: twice at once ${a.json.error ?? b.json.error ?? ""}`);
          assert.deepEqual(a.json.turn, b.json.turn, `${why}: twice at once`);
          taps++;
          if (ours) g = mirror(g);
          turn = a.json.turn;
          if (ours) sameTurn(turn, full, g, why);
        };
        if (ours) sameTurn(turn, full, g, why);
        // Somebody doing badly goes, every other episode; then Back, now and then; then the places are filled, by hand or by the app.
        const out = turn.team.filter((h) => h.out && !h.fresh).sort((a, b) => a.cost - b.cost)[0];
        if (n % 2 && out && turn.need === 0) await both({ out: out.id }, (x) => R.takeOut(full, x, out.id));
        if (n % 4 === 1 && turn.backs) await both({ back: turn.backs }, (x) => R.back(x));
        if (turn.need === 1 && n % 3 === 0) {
          // Two phones after the last place, each with somebody else: one has it, and the other's told.
          const can = turn.market.filter((m) => m.can).slice(0, 2);
          if (can.length === 2) {
            const [a, b] = await Promise.all(can.map((m) => jo.try_("POST", `/api/leagues/${w.league}/cap`, { buy: m.id, after })));
            assert.deepEqual([a.status, b.status].sort(), [200, 409], `${why}: one place, two phones`);
            const won = a.status === 200 ? 0 : 1;
            turn = [a, b][won].json.turn;
            taps++;
            if (ours) { g = R.buy(full, g, can[won].id); sameTurn(turn, full, g, why); }
          }
        }
        while (turn.need) {
          const who = n % 5 === 0 ? null : liked(turn);
          if (!who) {
            const r_ = await tap(w, jo, { fill: true, after });
            taps++;
            // (Everybody costs the same before anybody's done anything: who the app picks is each seat's own order, the cast's on the page.)
            if (ours) for (const h of r_.team) if (!g.teams.you.some((x) => x.id === h.id)) g = R.buy(full, g, h.id);
            turn = r_;
            assert.equal(turn.need, 0, `${why}: the app fills every place`);
          } else await both({ buy: who.id }, (x) => R.buy(full, x, who.id));
        }
        await reveal(w, jo, n);
        // A phone still on that episode: told, and nothing's changed.
        const late = await jo.try_("POST", `/api/leagues/${w.league}/cap`, { fill: true, after });
        assert.equal(late.status, 409, `${why}: a tap for an episode that's been`);
        if (ours) g = R.play(full, g);
        // Rose never opens it, and is two behind for most of it.
        if (n - from >= 2) await reveal(w, rose, n - 2);
        if (n === from + 3) {
          // Two behind, and sent nothing of what Jo's done since.
          asked += await told(w, rose, n - 2, (s, k) => {
            const seen = Gh.lateJoinOf(s, jo.seat).seenThrough;
            assert.equal(seen, n);
            playOn(s, jo.seat, n, n, k);
          }, "somebody ahead, for an episode two on");
        }
        if (n === from + 4) {
          mo = await person("Mo", season, w.couch);
          await join(w, mo);
          const t = await tap(w, mo, { back: 0 });
          assert.deepEqual([t.after, t.first, t.need], [from - 1, true, Math.min(each, t.market.length)], `${why}: somebody who joins late starts with a first team to pick`);
          asked += await told(w, mo, from - 1, (s, k) => {
            // (Everything Jo's done, done another way from Jo's first team on.)
            const x = S.migrateLeagueState(structuredClone(s));
            // (Each move undone, the last first: a log with them only cut out leaves who Jo once had marked Jo's on the cast.)
            x.midSeason.log.filter((tx) => tx.playerId === jo.seat).map((tx) => tx.id).reverse().forEach((id) => S.AsYouGoLogic.unmake(x, id));
            P.unpick(x, [jo.seat]);
            Gh.lateJoinOf(x, jo.seat).seenThrough = from - 1;
            playOn(x, jo.seat, from - 1, n, k);
            Object.assign(s, x);
          }, "somebody who's only just joined");
        }
      }
      for (let n = full.episodes - 1; n <= full.episodes; n++) await reveal(w, rose, n);
      for (let n = from; n <= full.episodes; n++) await reveal(w, mo, n);
      const s = await read(w.league), total = new Map(S.ScoringLogic.compute(S.spanView(Gh.viewFor(s, jo.seat, full.episodes))).map((x) => [x.playerId, x.total]));
      if (ours) {
        assert.equal(total.get(jo.seat), R.total(g, "you") / 100, `${key}: Jo's points`);
        // Rose's, filled by the app from her own first team on (the page's goes by the cast's order where everybody costs the same, so hers is read from the game).
        for (let n = from; n <= full.episodes; n++) {
          if (n === from) for (const id of Object.keys(s.players.find((p) => p.id === rose.seat).paidFor)) r = R.buy(full, r, id);
          r = R.play(full, R.fill(full, r));
        }
        assert.equal(total.get(rose.seat), R.total(r, "you") / 100, `${key}: Rose's points`);
      }
      const shown = await view(w, jo), says = JSON.stringify(shown);
      assert.ok(says.includes(String(total.get(jo.seat))), "the game's page has Jo's total on it");
      for (const p of s.players) assert.equal(P.shop(P.at(s, p.id, full.episodes - 1)).need, 0, "nobody's short at the end");
      log(`${key}: ${full.episodes} episodes, ${taps} things done${ours ? ", every price and offer the page's" : ""}; at most ${most} of Jo's home at once (${two} times more than one); ${asked} addresses asked twice, nothing told; ${Math.round((Date.now() - t0) / 1000)} s`);
    }
    await down();
  },
  async up() {
    const season = await seasonOf(arg("season", "survivor:50")), from = num("from", 2), people = num("people", 2), names = ["Rose", "Dev", "Kim", "Mo", "Bea", "Lou", "Gus", "Ivy", "Nell", "Otis", "Pam"];
    let start = from, to = num("through", 6), going = [];
    if (num("gone", 0)) {
      // The first night that many go home, and a game that starts a few before it: Jo has them from the first, and keeps them.
      const k = num("gone", 0), probe = await read((await world(season, { from, bots: 0, others: [] })).league), { cast, episodes } = plain(probe);
      for (let n = from + 1; n < episodes && !going.length; n++) {
        start = Math.max(from, n - 3);
        // (The two or three there'd be the money for, and somebody beside them.)
        const cost = S.PriceLogic.prices(probe, start - 1), home = cast.filter((x) => x.out === n).sort((a, b) => cost.get(a.id) - cost.get(b.id)).slice(0, k);
        if (home.length === k && home.reduce((t, x) => t + cost.get(x.id), 0) <= 100 - 12 * (num("each", 3) - k)) [to, going] = [n, home.map((x) => x.name)];
      }
      if (!going.length) throw new Error("no night that many go home that Jo could have had them");
    }
    const w = await world(season, { from: start, each: num("each", 3), changes: num("changes", 1), bots: num("bots", 3), others: names.slice(0, people - 1) });
    const all = plain(await read(w.league));
    to = Math.min(to, all.episodes);
    if (arg("pace") === "live") for (let n = 1; n < start; n++) await reveal(w, w.jo, n);
    // (Everybody has another id in another league.)
    going = all.cast.filter((x) => going.includes(x.name)).map((x) => x.id);
    const played = async (p, i, n) => {
      let t = await tap(w, p, { back: 0 });
      const mine = p === w.jo ? going : [];
      const out = t.team.filter((h) => h.out && !h.fresh && !mine.includes(h.id)).sort((a, b) => a.cost - b.cost)[0];
      if (out && !t.need && (n + i) % 2) t = await tap(w, p, { out: out.id });
      for (const id of mine) if (t.need && !t.team.some((h) => h.id === id)) t = await tap(w, p, { buy: id });
      while (t.need) { const can = t.market.filter((m) => m.can && !t.team.some((h) => h.id === m.id)); t = await tap(w, p, { buy: can[(i * 3 + n) % Math.min(5, can.length)].id }); }
      await reveal(w, p, n);
    };
    for (let n = start; n <= to; n++) {
      for (const [i, p] of [w.jo, ...w.rest].entries()) await played(p, i, n);
      // (`--whole`: on to a night Jo has everybody still in.)
      if (n === to && n < all.episodes - 1 && process.argv.includes("--whole") && (await tap(w, w.jo, { back: 0 })).gone.length) to++;
    }
    if (process.argv.includes("--ahead")) for (let n = Math.max(start, to + 1); n <= all.episodes; n++) for (const [i, p] of w.rest.entries()) await played(p, i + 1, n);
    if (process.argv.includes("--late")) w.rest.push(await person("Vic", season, w.couch));
    if (process.argv.includes("--odd")) {
      // (Jo's own, and whoever's just gone: three long ones, and nobody with a picture after the first.)
      const s = await read(w.league), now = await tap(w, w.jo, { back: 0 });
      [...now.team, ...now.gone].slice(0, 3).forEach((h, k) => Object.assign(s.castaways.find((x) => x.id === h.id), { name: `${["Christopher", "Maximiliana", "Bartholomew"][k]} Featherstonehaugh`, goesBy: ["Christopher", "Maximiliana", "Bartholomew"][k] }, k ? { photoUrl: null } : {}));
      await q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [w.league, s]);
    }
    fs.mkdirSync(KEPT, { recursive: true });
    fs.writeFileSync(path.join(KEPT, "up.json"), JSON.stringify({ league: w.league, couch: w.couch, seasonId: season.id, user: w.jo.id, cookie: w.jo.cookie, people: w.rest.map((p) => ({ id: p.id, cookie: p.cookie })) }));
    log(`up: /show/${season.id}/game/${w.league}`);
  },
};

(async () => {
  c = new Client({ connectionString: url.toString() });
  await c.connect();
  const cmd = CMD[process.argv[2]];
  if (!cmd) throw new Error("check, up or down");
  try {
    await cmd();
  } catch (e) {
    if (process.argv[2] === "check" && !process.argv.includes("--keep")) await down();
    throw e;
  } finally {
    await c.end();
    await app.one?.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
