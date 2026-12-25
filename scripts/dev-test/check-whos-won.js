/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: Who's won (docs/design-round/whos-won.md) on made-up couches, on the engine's own games and the app's own routes (in-process.js: no server). It
// stands on look-couch-world.js's couch (two seasons over, one going; Riley ahead; Sam two episodes behind; Casey plays nothing), and changes it a case at a
// time: two level at the top, somebody who leaves by the app's own way out, a computer player that wins, one-episode games, a game put away halfway with
// somebody behind it, one at its own pace that waits on somebody, three people, thirteen, nothing finished, and somebody who's only in one of their games
// ("Just this game"), as the couch has them and as they have it; and, on sport-live-fixture.js's couch, a sport's final that one of them is holding. After
// each, as each person: the couch's read against every game's own page (whos-won-proof.js), and what that case is for.
//
//   node scripts/dev-test/check-whos-won.js [--only=base,tie,left,bot,week,away,pace,behind,three,many,none,guest,held] [--keep] [--cards]
//       --cards: the couch's read and a season's through their cards, as the live site has them, so whatever's kept has to let go as each case changes things
//
// A local database and zt rows only; it takes the couch down again (--keep leaves the last case up). One world at a time on the zt_nd couch.
// Prints PASS/FAIL; exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
if (process.argv.includes("--cards")) for (const f of ["CARDS_HOME", "CARDS_HUB", "CARDS_SPORTS", "CARDS_GAMES", "CARDS_EPISODES", "CARDS_PAGE"]) process.env[f] = "on";
const { Pool } = require("pg");
const { app } = require("./in-process");
const { prover } = require("./whos-won-proof");
const world = require("./look-couch-world");
const Ways = require("./game-ways");
const live = require("./sport-live-fixture");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-whos-won runs against a local database only");
const args = process.argv.slice(2);
const only = (args.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${String(detail).replace(/\s+/g, " ").slice(0, 400)})` : ""}`);
  if (!ok) failures++;
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  const a = app({ whole: true });
  const q = async (s, p) => (await pool.query(s, p)).rows;
  const { winsIn, winnersOf, withOwn, seasonIn } = a.load("src/lib/game/whos-won.ts");
  const W = a.load("src/lib/game/whos-won-words.ts");
  const stateOf = async (id) => (await q("SELECT state FROM leagues WHERE id = $1", [id]))[0].state;
  const keep = (id, state) => q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [id, JSON.stringify(state)]);
  /** One of the finished games, won by Jordan: his seat and Riley's changed over, name and all. */
  const jordans = async (w, id) => {
    const s = await stateOf(id);
    const [riley, jordan] = ["Riley", "Jordan"].map((n) => s.players.find((p) => p.name === n));
    [riley.name, jordan.name] = [jordan.name, riley.name];
    await keep(id, s);
    for (const [who, seat] of [["riley", "zt-between"], ["jordan", riley.id], ["riley", jordan.id]]) await q("UPDATE league_memberships SET player_id = $3 WHERE league_id = $1 AND user_id = $2", [id, w.users[who], seat]);
  };
  /** `more`: headers with every ask (a stand-in ESPN's). `call`: as browser.js's api answers. */
  const as = async (username, more = {}) => {
    const it = await world.sessionOf(pool, username);
    const headers = { cookie: `${it.name}=${it.value}`, ...more };
    return {
      get: async (p) => ((r) => (r.status === 200 ? r.json : Promise.reject(new Error(`${r.status} ${p} ${r.text.slice(0, 200)}`))))(await a.ask("GET", p, undefined, headers)),
      post: (p, body) => a.ask("POST", p, body, headers),
      call: async (method, p, body) => ((r) => ({ status: r.status, body: r.json }))(await a.ask(method, p, body, headers)),
    };
  };
  /** Everybody's look at the couch against the games' own pages; what each of `who` has. */
  const all = async (w, name) => {
    const p = prover({ load: a.load, q, couch: w.couchId });
    const { people } = await p.ready();
    const told = {};
    for (const [who, id] of Object.entries(w.users)) if (people.includes(id)) told[who] = await p.prove((await as(`zt_nd_${who}`, w.headers)).get, id);
    check(!p.differs(), `${name}: every game says who came where, whether it's over and who won it as its own page does, for ${Object.keys(told).length} people`, `${p.differs()} of ${p.looked()}`);
    const said = (who) => ((x) => ({ w: x.hub.won, me: W.meIn(x.hub.won, w.users[who]), s: winsIn(x.hub.won) }))(told[who]);
    const wins = (who) => Object.fromEntries(said(who).s.rows.map((r) => [r.name.toLowerCase(), r.won]));
    const head = (who) => ((x) => W.headOf(x.w, x.me))(said(who));
    return { told, said, wins, head, game: (who, id) => ((x) => [...x.w.games, ...x.w.on].find((g) => g.id === id))(said(who)) };
  };
  const CASES = {
    async base(w) {
      const t = await all(w, "five of them");
      check(JSON.stringify(t.wins("alex")) === JSON.stringify({ riley: 4, alex: 1, jordan: 0, sam: 0 }), "Riley has four and Alex one; Casey, who's played nothing, has no column", JSON.stringify(t.wins("alex")));
      check(t.head("alex").head === "Riley has won the most" && t.head("alex").line === "4 of 5 games. You’ve won one.", "and that's what it says", JSON.stringify(t.head("alex")));
      check(t.head("casey").line === "4 of 5 games. You haven’t finished one.", "and to Casey", JSON.stringify(t.head("casey")));
    },
    async tie(w) {
      // Riley's picks are Alex's in the pool Alex won: the same run, the same points.
      const id = w.over["zt-nd-s50-pool"];
      const s = await stateOf(id);
      const [alex, riley] = ["Alex", "Riley"].map((n) => s.players.find((p) => p.name === n).id);
      for (const e of s.episodes) if (Array.isArray(e.picks)) e.picks = [...e.picks.filter((p) => p.playerId !== riley), ...e.picks.filter((p) => p.playerId === alex).map((p) => ({ ...p, playerId: riley }))];
      await keep(id, s);
      const t = await all(w, "two level at the top");
      const g = t.game("alex", id);
      check(winnersOf(g).length === 2, "a shared first is lit for both of them", JSON.stringify(g));
      check(t.wins("alex").alex === 1 && t.wins("alex").riley === 5 && /You shared one\./.test(t.head("alex").line), "a win for each, and said to be shared", JSON.stringify([t.wins("alex"), t.head("alex")]));
    },
    async left(w) {
      // Jordan wins one, then leaves the couch by the app's own way out.
      const id = w.over["zt-nd-s49-cup"];
      await jordans(w, id);
      const r = await (await as("zt_nd_jordan")).post(`/api/couches/${w.couchId}/leave`, {});
      if (r.status !== 200) throw new Error(`jordan's leave: ${r.status} ${r.text.slice(0, 300)}`);
      const t = await all(w, "somebody who won one and left");
      const x = t.said("alex");
      check(JSON.stringify(t.wins("alex")) === JSON.stringify({ riley: 3, alex: 1, sam: 0 }) && x.s.gone.length === 1 && x.s.gone[0].name === "Jordan" && x.s.gone[0].won === 1, "Jordan has no column, and keeps the win by name", JSON.stringify([t.wins("alex"), x.s.gone]));
      check(/Jordan, who’s left, won one\./.test(t.head("alex").line) && W.wonWords(x.w, t.game("alex", id), x.me) === "Jordan won", "and it's said: never \"disabled_player\"", t.head("alex").line);
      const page = (await (await as("zt_nd_alex")).get(`/api/seasons/${w.seasons[49]}/games?only=${id}&couch=${w.couchId}`)).games[0];
      check(page.table.some((row) => row.name === "Jordan") && !JSON.stringify(page.table).includes("disabled_player"), "on the game's own page too", JSON.stringify(page.table.map((row) => row.name)));
    },
    async bot(w) {
      // The winner of one is a computer player.
      const id = w.over["zt-nd-s50-lineup"];
      const s = await stateOf(id);
      const riley = s.players.find((p) => p.name === "Riley");
      Object.assign(riley, { name: "Ada", automated: true });
      await keep(id, s);
      await q("DELETE FROM league_memberships WHERE league_id = $1 AND user_id = $2", [id, w.users.riley]);
      const t = await all(w, "a computer player that won one");
      const x = t.said("alex");
      check(x.s.gone.length === 1 && x.s.gone[0].gone === "bot" && t.wins("alex").riley === 3 && /Bots won one\./.test(t.head("alex").line), "it's nobody's on the couch, and said", JSON.stringify([x.s.gone, t.head("alex")]));
    },
    async week(w) {
      // Two of them were on one episode alone.
      for (const [slug, n] of [["zt-nd-s50-pool", 4], ["zt-nd-s49-pool", 6]]) {
        const s = await stateOf(w.over[slug]);
        Object.assign(s.settings, { startEpisode: n, endEpisode: n });
        await keep(w.over[slug], s);
      }
      const t = await all(w, "games of one episode");
      const x = t.said("alex");
      check(x.w.runs.length === 2 && x.w.games.length === 3 && x.s.total === 3, "each season's are a row of their own, in nobody's wins", JSON.stringify([x.w.runs.map((r) => [r.name, r.games.length]), x.s.total]));
    },
    async away(w) {
      // The season game's put away at Episode 5, with Sam at Episode 3.
      const id = w.leagues.W1;
      const s = await stateOf(id);
      s.settings.archivedAt = new Date().toISOString();
      await keep(id, s);
      const t = await all(w, "a game put away halfway");
      check(!!t.game("alex", id)?.ended && !t.game("sam", id)?.ended && t.game("sam", id)?.through === "Episode 3", "it's over where it stood for whoever got that far, and still on for Sam, at Sam's episode", JSON.stringify([t.game("alex", id), t.game("sam", id)]));
      const words = W.onWords(t.said("sam").w, t.said("sam").w.on, t.said("sam").me);
      check(/^After Episode 3, /.test(words), "and what Sam's told is how it stood there", words);
    },
    async pace(w) {
      // At its own pace, with Sam four episodes from its end: nobody's won it till Sam has watched.
      const id = w.over["zt-nd-s50-cup"];
      const s = await stateOf(id);
      s.settings.ownPace = true;
      await keep(id, s);
      await q("UPDATE show_follows SET seen_through = 9 WHERE user_id = $1 AND season_id = $2", [w.users.sam, w.seasons[50]]);
      await q("UPDATE league_memberships SET results_seen_through = 9 WHERE user_id = $1 AND league_id = $2", [w.users.sam, id]);
      const t = await all(w, "a game at its own pace, waiting on somebody");
      check(!t.game("alex", id)?.ended && t.wins("alex").riley === 3, "Alex has watched it all, and it's still on", JSON.stringify([t.game("alex", id), t.wins("alex")]));
    },
    async behind(w) {
      await q("UPDATE show_follows SET seen_through = 6 WHERE user_id = $1 AND season_id = $2", [w.users.sam, w.seasons[50]]);
      await q("UPDATE league_memberships SET results_seen_through = 6 WHERE user_id = $1 AND league_id IN (SELECT id FROM leagues WHERE slug LIKE 'zt-nd-s50-%')", [w.users.sam]);
      const t = await all(w, "somebody who hasn't finished a season");
      const x = t.said("sam");
      const fifty = x.w.on.filter((g) => g.seasonId === w.seasons[50]);
      check(fifty.length === 3 && fifty.every((g) => g.through === "Episode 6" && !g.how && !g.ended) && x.s.total === 2, "Survivor 50 is still on for Sam, at Episode 6, and in nobody's wins", JSON.stringify([fifty, x.s.total]));
      const line = `${JSON.stringify(t.head("sam"))} ${W.onWords(x.w, fifty, x.me)}`;
      check(!/haven’t|spoil|hidden|as far as|catch/i.test(line.replace("You haven’t finished one", "")), "and nothing says so", line);
      check(t.said("alex").s.total === 5, "for Alex it's over");
    },
    async three(w) {
      const t = await all(w, "three of them");
      check(Object.keys(t.wins("alex")).length === 3, "three columns", JSON.stringify(t.wins("alex")));
    },
    async many(w) {
      const t = await all(w, "thirteen of them");
      check(Object.keys(t.wins("alex")).length === 12, "a column for each who's finished one", Object.keys(t.wins("alex")).length);
    },
    async none(w) {
      await q("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [Object.values(w.over)]);
      const t = await all(w, "nothing finished");
      const words = ((x) => W.onWords(x.w, x.w.on, x.me))(t.said("alex"));
      check(t.head("alex").head === "Nobody’s won one yet" && t.said("alex").w.on.length > 0 && /^After Episode 5, .*ahead/.test(words), "nobody's won one, and who's ahead", JSON.stringify([t.head("alex"), words]));
    },
    // Jordan's in one of their games, which he won, and is then left with just that by whoever started the couch, the app's own way. (His seats in the rest
    // are Casey's here, so the rest are nothing to do with him.)
    async guest(w) {
      const id = w.over["zt-nd-s49-cup"];
      const { jordan, casey } = w.users;
      await jordans(w, id);
      for (const { id: other } of await q("SELECT league_id AS id FROM league_memberships WHERE user_id = $1 AND league_id <> $2", [jordan, id])) {
        const s = await stateOf(other);
        s.players.find((p) => p.name === "Jordan" || p.name === "jordan").name = "Casey";
        await keep(other, s);
        await q("UPDATE league_memberships SET user_id = $3 WHERE user_id = $1 AND league_id = $2", [jordan, other, casey]);
      }
      const r = await (await as("zt_nd_alex")).call("POST", `/api/couches/${w.couchId}/people/${jordan}`, { action: "justGames" });
      if (r.status !== 200) throw new Error(`just this game: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);

      // The couch's own page.
      const t = await all(w, "somebody who's only in one of their games");
      const x = t.said("alex");
      const at = x.w.people.findIndex((p) => p.id === jordan);
      check(JSON.stringify(Object.entries(t.wins("alex")).sort()) === JSON.stringify([["alex", 1], ["casey", 0], ["riley", 3], ["sam", 0]]) && x.w.people[at]?.gone === "guest", "Jordan has no column, and is there as himself", JSON.stringify([t.wins("alex"), x.w.people[at]]));
      check(JSON.stringify([...x.w.games, ...x.w.on].filter((g) => g.at[at] !== null).map((g) => g.id)) === JSON.stringify([id]), "in the one game he played, and no other", JSON.stringify(x.w.games.map((g) => [g.name, g.at[at]])));
      check(/ Jordan won one\./.test(t.head("alex").line) && !/left/.test(t.head("alex").line) && W.wonWords(x.w, t.game("alex", id), x.me) === "Jordan won", "what he won is said by his name, and never that he's left", t.head("alex").line);

      // And his: the game, and nothing of the couch's.
      const his = await as("zt_nd_jordan");
      const others = Object.values(w.over).concat(Object.values(w.leagues)).filter((g) => typeof g === "string" && g !== id);
      const tells = (json) => { const s = JSON.stringify(json); return [w.couchId, "Sofa Club", casey, ...others].filter((k) => s.includes(k)); };
      check((await his.call("GET", `/api/couches/${w.couchId}/hub`)).status === 404, "to him there's no such couch");
      const own = await his.get(`/api/seasons/${w.seasons[49]}/archive?record=1`);
      const page = (await his.get(`/api/seasons/${w.seasons[49]}/games?only=${id}`)).games[0];
      const places = Object.fromEntries(own.won.games.flatMap((g) => g.at.map((p, i) => [own.won.people[i].id, p])));
      check(own.won.games.length === 1 && own.won.games[0].id === id && page.table.every((row) => places[row.userId] === row.place) && places[jordan] === 1, "his game's page and its season say who came where, and that he won it", JSON.stringify([own.won.games.map((g) => g.name), places]));
      const rest = await his.call("GET", `/api/seasons/${w.seasons[50]}/archive?record=1`);
      check(!tells(own).length && !tells(rest.body).length && !(rest.body?.won?.games ?? []).length, "and nothing of the couch: not its name, its other games, nor who's only on it", JSON.stringify([tells(own), rest.status, tells(rest.body)]));

      // On a couch of his own, that couch's page hasn't got it, and the season it's on has.
      const made = await his.call("POST", "/api/couches", { name: "Basement" });
      const mine = made.body?.id ?? made.body?.couch?.id ?? made.body?.couchId ?? (await q("SELECT couch_id AS id FROM couch_members WHERE user_id = $1", [jordan]))[0]?.id;
      const hub = await his.get(`/api/couches/${mine}/hub`);
      const here = await his.get(`/api/seasons/${w.seasons[49]}/archive?couch=${mine}&record=1`);
      const season = seasonIn(withOwn(hub.won, here.won, jordan), w.seasons[49]);
      check(!hub.won.games.length && !tells(hub).length && !tells(here).length, "his own couch's page has nothing of theirs", JSON.stringify([hub.won.games.map((g) => g.name), tells(hub), tells(here)]));
      check(season.games.length === 1 && /^You won /.test(W.seasonWords(season, W.meIn(season, jordan))) && season.people.every((p) => p.id === jordan || p.gone), "and the season he played with them has his game, and that he won it", JSON.stringify([W.seasonWords(season, W.meIn(season, jordan)), season.people]));
    },
    // A pick on one football game, over an hour ago and its final kept. Alex and Riley see scores as they come; Sam holds them, and hasn't asked for this one's.
    async held() {
      let g = null;
      const must = (r, what) => (r.status === 200 ? r : Promise.reject(new Error(`${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`)));
      try {
        g = await live.up(pool, {
          signedIn: ({ user, headers }) => as(user, headers),
          over: 60,
          before: async (x) => {
            const [{ join_code: code }] = await q("SELECT join_code FROM leagues WHERE id = $1", [x.leagueId]);
            const url = `/api/seasons/${x.seasonId}/answers?league=${x.leagueId}`;
            for (const [who, side] of [["alex", x.home.id], ["riley", x.away.id], ["sam", x.home.id]]) {
              const me = await as(fixture.username(who), x.headers);
              if (who !== "alex") await must(await Ways.join(me, { code }), `${who} joins`);
              const ask = (await must(await me.call("GET", url), `${who}'s question`)).body.questions[0];
              await must(await me.call("POST", url, { answers: { [ask.id]: side } }), `${who}'s pick`);
            }
          },
        });
        for (const [who, hold] of [["alex", false], ["riley", false], ["sam", true]]) await must(await (await as(fixture.username(who), g.headers)).call("PUT", "/api/me/profile", { hideSportsScores: hold }), `${who}'s scores`);
        const providers = a.load("src/lib/server/sports/index.ts").sportsProviders({ base: g.espn.url });
        const day = new Date(g.espn.events.find((e) => e.id === g.event).at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
        await a.load("src/lib/server/sports/matchup.ts").storeEvents(providers[0].id, g.league, (await providers[0].eventsOn(g.league, day)).filter((e) => e.id === g.event));
        await a.load("src/lib/server/sports/finals.ts").saveFinals({ providers, only: [{ provider: providers[0].id, league: g.league, event: g.event }] });
        const [final] = await q("SELECT final FROM sports_events WHERE league = $1 AND event_id = $2", [g.league, g.event]);
        if (!final?.final) throw new Error("the game's final wasn't kept");
        const users = {};
        for (const who of ["alex", "riley", "sam"]) users[who] = (await q('SELECT id FROM "user" WHERE username = $1', [fixture.username(who)]))[0].id;
        const w = { couchId: g.couchId, users, headers: g.headers };
        const row = (t, who) => t.said(who).w.runs.flatMap((r) => r.games).find((x) => x.id === g.leagueId);
        const t = await all(w, "a sport's final somebody's holding");
        check((row(t, "alex")?.who.length ?? 0) > 0 && JSON.stringify(row(t, "riley")?.who.length) === JSON.stringify(row(t, "alex")?.who.length), "for Alex and Riley it's over, and somebody won it", JSON.stringify([row(t, "alex"), row(t, "riley")]));
        check(!JSON.stringify(t.said("sam").w).includes(g.leagueId), "and nothing Sam's sent has it: not who won, not that it's over", JSON.stringify(t.said("sam").w).slice(0, 300));
        await must(await (await as(fixture.username("sam"), g.headers)).call("POST", "/api/sports/shown", { league: g.league, event: g.event }), "sam's Show the score");
        const after = await all(w, "then Sam asks for the score");
        check((row(after, "sam")?.who.length ?? 0) > 0, "and it's over for Sam too", JSON.stringify(row(after, "sam")));

        // The final's put right the other way round (its score and when it was kept, as finals.ts writes one): who won goes with it, whatever was kept.
        const winners = (x) => (row(x, "alex")?.who ?? []).map((i) => x.said("alex").w.people[i].name).sort().join(" and ");
        const [{ teams }] = await q("SELECT teams FROM sports_events WHERE league = $1 AND event_id = $2", [g.league, g.event]);
        for (const k of ["score", "winner"]) if (k in teams[0] || k in teams[1]) [teams[0][k], teams[1][k]] = [teams[1][k], teams[0][k]];
        await q("UPDATE sports_events SET teams = $3::jsonb, lines_at = now() + interval '1 second', updated_at = now() WHERE league = $1 AND event_id = $2", [g.league, g.event, JSON.stringify(teams)]);
        const right = await all(w, "then the final's put right");
        check(winners(right) && winners(right) !== winners(after), "and who won goes with it", JSON.stringify([winners(after), winners(right)]));
      } finally {
        await live.down(pool, g);
      }
    },
  };
  const PEOPLE = { three: 3, many: 12 };
  try {
    for (const [k, run] of Object.entries(CASES)) {
      if (only.length && !only.includes(k)) continue;
      // (`held` brings its own couch up, and takes it down.)
      await run(k === "held" ? null : await world.up(pool, { people: PEOPLE[k] ?? 5 }));
    }
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    if (!args.includes("--keep")) await world.down(pool);
    await pool.end();
    await a.close();
  }
  console.log(failures ? `${failures} failed` : "all passed");
  process.exit(failures ? 1 : 0);
})();
