/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: Home for somebody with nothing to put up yet (src/new/hub/channels/first-page.tsx; docs/PLAN-hub.md, "The first page"), each kind of them on a
// phone at 412 x 760, and what each is one step away from: the first thing they add, and a friend who shares what they watch.
//   BASE=http://localhost:3035 node scripts/dev-test/check-first-page.js [--db=<a local copy>] [--only=new,two] [--shots=<dir>] [--width=412] [--height=760]
//                                                                       [--look] (only looks: pictures and what each says, nothing checked) [--keep]
//
//   new         brand new, on no couch: one card, the two ways in, and nothing else at all
//   one         on a couch of their own, alone
//   two         a friend is on it, who's said nothing they watch
//   joined      just joined a friend's couch by its link, everybody on it keeping what they watch to themselves: who they are, then the one thing to do
//   off         a team whose league is out of season, on no couch: the team's line under the card, and when it's back
//   offcouch    the same, on a couch
//   league      a league out of season, no team
//   over        their one show is over: it says so, asks what's next, and has the finished one under it
//   overtwo     two of them, on a couch; overmany: five, three across and the rest a tap away
//   guest       here for one game of a sport that isn't playing now, their pick in: that game is Home itself, large, their side lit, what they said and the way
//               in; who's in it with them; and nobody asks what they watch, or who with
//   guestdue    the same, with nothing said yet: Who wins? is the one yellow thing, and opens it
//   guestover   the same, once it's over: only that it is, till they ask for the score; then who won, against what they said
//   guests      here for two of them: a line each on a first page
//   watchers    a friend shares what they watch: Home itself, on the friend's show
//   on          a team whose league is playing: Home itself, on the team
//   showgame    here for one game on a show: Home itself, on that show
//   unread      Home can't be read and the phone has none of its own: said, and tried again
//   old         the addresses that used to choose a Home (?hub=today, ?hub=focus) and the TV guide's: Home, each of them
//
// On every first page: no heading over nothing, no arrow that isn't a way somewhere, one yellow thing at most and on the first screen, everything to tap 44
// tall, nothing wider than the phone, and no error. Signs people in by the session cookie (BETTER_AUTH_SECRET from .env.local), so a built release will do as
// well as a development server. Needs a local database with a few shows in it, on the air and over; makes zt_fp_ people and what's theirs, and takes them out
// again. Exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
if (arg("db", "")) url.pathname = `/${arg("db", "")}`;
const { onScreen, open, BASE } = require("./browser");
const S = require("../../src/lib/game/state-logic.js");
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const SHOTS = arg("shots", "");
const LOOK = args.includes("--look");
const ONLY = arg("only", "").split(",").filter(Boolean);
const TAG = "zt_fp_";
const uid = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (ok, what, got) => {
  if (LOOK) return;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got)})`}`);
  if (!ok) failed++;
};

/** A league that isn't playing and one that is, whatever month this is run in, with a team of each. */
const TEAMS = {
  mlb: ["baseball/mlb", "2", "Boston Red Sox", "Red Sox", "BOS", "bd3039"],
  nfl: ["football/nfl", "17", "New England Patriots", "Patriots", "NE", "002a5c"],
  nba: ["basketball/nba", "2", "Boston Celtics", "Celtics", "BOS", "008348"],
};
/** Who they're playing in a game made up here. */
const RIVAL = { "baseball/mlb": ["10", "New York Yankees", "Yankees"], "football/nfl": ["20", "New York Jets", "Jets"], "basketball/nba": ["18", "New York Knicks", "Knicks"] };
const month = new Date().getMonth() + 1;
const OFF = TEAMS[month >= 11 || month <= 2 ? "mlb" : month <= 8 ? "nfl" : "nba"];
const ON = TEAMS[month >= 9 || month === 1 ? "nfl" : month <= 3 ? "nba" : "mlb"];

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const down = async () => {
    const mine = `${TAG.replace(/_/g, "\\_")}%`;
    await q("DELETE FROM leagues WHERE slug LIKE 'zt-fp-%'");
    await q("DELETE FROM sports_events WHERE event_id LIKE 'zt-fp-%'");
    // (A game of football's season is on the league's own show, where there's one.)
    await q("DELETE FROM show_seasons WHERE id IN (SELECT season_id FROM season_events WHERE event_id LIKE 'zt-fp-%')");
    await q("DELETE FROM shows WHERE slug LIKE 'zt-fp-%'");
    await q(`DELETE FROM couches WHERE created_by IN (SELECT id FROM "user" WHERE username LIKE $1)`, [mine]);
    await q(`DELETE FROM "user" WHERE username LIKE $1`, [mine]);
  };
  await down();

  // ---- who, and what's theirs
  const names = ["Theo", "Mia", "Ana", "Leo", "Zoe", "Max", "Ivy", "Ned", "Eva", "Gus", "Kit", "Lou", "Pam", "Ray", "Jo", "Bea", "Sid", "Una", "Wes", "Amy", "Del", "Fay"];
  const person = async (who, name = names.shift() ?? who) => {
    const id = uid();
    await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [id, name, `${TAG}${who}@example.invalid`, `${TAG}${who}`]);
    await q("INSERT INTO user_settings (user_id, tour_seen_at) VALUES ($1, now()) ON CONFLICT (user_id) DO UPDATE SET tour_seen_at = now()", [id]);
    return { id, name };
  };
  const couch = async (name, ...on) => {
    const [{ id }] = await q("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [name, on[0].id]);
    for (const [i, p] of on.entries()) await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [id, p.id, i ? "member" : "owner"]);
    return id;
  };
  const team = async (p, [league, id, name, short, abbr, color]) => {
    await q("INSERT INTO team_follows (user_id, league, team_id, name, short, abbreviation, color, my_team) VALUES ($1, $2, $3, $4, $5, $6, $7, true)", [p.id, league, id, name, short, abbr, color]);
    await q("INSERT INTO league_follows (user_id, league) VALUES ($1, $2) ON CONFLICT DO NOTHING", [p.id, league]);
  };
  const seasons = (status) =>
    q(`SELECT ss.id, ss.episode_count AS n, s.name FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.status = $1 AND s.kind <> 'sport' AND ss.episode_count > 5 AND s.art_url IS NOT NULL AND s.slug NOT LIKE 'zt-%' ORDER BY ss.premiere_date DESC, ss.id LIMIT 6`, [status]);
  const [over, on] = [await seasons("completed"), await seasons("airing")];
  if (over.length < 5 || !on.length) throw new Error("this database wants five finished seasons with pictures, and one on the air");
  const follow = (p, s, n, days = 0) => q("INSERT INTO show_follows (user_id, season_id, following, seen_through, created_at, seen_at) VALUES ($1, $2, true, $3, now() - $4 * interval '1 day', now() - $4 * interval '1 day')", [p.id, s.id, n, days]);
  /** A game somebody else runs, on a season made for it, with `p` a guest in it: "Call it" on one game of a league (`sport`; `final`: how it ended, theirs first; `picked`:
   *  whether they've said), or a Survival Pool on a show. */
  const gameOf = async (p, key, { sport = null, days, name, final = null, picked = true }) => {
    const host = await person(`${key}_host`);
    const id = await couch(`${host.name}’s couch`, host);
    const at = new Date(Date.now() + days * 86_400_000);
    const day = (n) => new Date(at.getTime() + n * 86_400_000).toISOString().slice(0, 10);
    const listed = sport ? `espn:${sport[0]}` : null;
    const there = sport ? (await q("SELECT id, slug FROM shows WHERE sports_league = $1", [listed]))[0] : null;
    const show = there ?? (await q("INSERT INTO shows (slug, name, kind, sports_league, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING id, slug", [`zt-fp-${key}`, sport ? sport[0].split("/")[1].toUpperCase() : name, sport ? "sport" : "competition", listed, host.id]))[0];
    const [us, them] = sport ? [sport, RIVAL[sport[0]]] : [];
    const [season] = await q(
      `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, finale_date, episode_count, air_time, air_tz)
       SELECT $1, COALESCE(max(season_number), 0) + 1, $2, $3, $4, $5, $6, '20:00', 'America/New_York' FROM show_seasons WHERE show_id = $1 RETURNING id, season_number AS n`,
      [show.id, sport ? `${them[2]} at ${us[3]}` : `${name} 1`, sport && days < 0 ? "completed" : "airing", day(sport ? 0 : -21), sport ? day(0) : null, sport ? 1 : 10]
    );
    if (sport) {
      await q("INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, 1, $2) ON CONFLICT DO NOTHING", [season.id, at]);
      await q("INSERT INTO season_events (season_id, episode, provider, league, event_id, starts_at, teams) VALUES ($1, 1, 'espn', $2, $3, $4, $5)", [season.id, us[0], `zt-fp-${key}`, at, JSON.stringify([{ id: us[1], name: us[2], home: true }, { id: them[0], name: them[1], home: false }])]);
      if (final)
        await q("INSERT INTO sports_events (provider, league, event_id, name, starts_at, state, final, final_at, teams) VALUES ('espn', $1, $2, $3, $4, 'post', true, $4, $5)", [
          us[0], `zt-fp-${key}`, `${them[1]} at ${us[2]}`, at, JSON.stringify([{ id: us[1], name: us[2], home: true, score: final[0], winner: final[0] > final[1] }, { id: them[0], name: them[1], home: false, score: final[1], winner: final[1] > final[0] }]),
        ]);
    }
    const state = S.defaultState();
    state.settings.showId = show.slug;
    state.settings.wikiSeason = season.n;
    for (let i = 0; i < 6; i++) S.addCastaway(state, `Person ${i + 1}`);
    state.players = [host, p].map((x) => ({ id: x.id.slice(0, 8), name: x.name, color: "#888" }));
    S.updateSettings(state, "setupComplete", true);
    if (sport) {
      // "Call it" as the app keeps one (its question is checked against the sport where it's started, which nobody does here).
      const winner = { id: "winner", ask: "Who wins?", asked: "each", shown: "picked", answer: "side", closes: "start", points: 1, settle: { by: "final", take: "winner" } };
      Object.assign(state.settings, { leagueTypeId: "questions", questions: [winner], startEpisode: 1, endEpisode: 1 });
      state.settings.game = { spec: 1, preset: null, get: { by: "none" }, pool: { of: "cast", where: { stillIn: true } }, ask: [winner], score: { by: "answers" }, rank: { by: "total" }, span: { from: 1, to: 1 }, count: null, closes: "start", extras: {} };
    } else {
      const wrong = S.setGame(state, { preset: "survival-pool", score: { by: "survive", means: "staysIn", points: 1, lives: 1 } }, {});
      if (wrong.length) throw new Error(`the game's rules: ${JSON.stringify(wrong)}`);
      for (let n = 1; n <= 3; n++) S.ensureEpisodeNumber(state, n, false);
    }
    const [league] = await q("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id", [sport ? "Call it" : "Survival Pool", `zt-fp-${key}`, `ZFP${key.slice(-4).toUpperCase()}`, JSON.stringify(state), host.id, id]);
    for (const [i, x] of [host, p].entries()) await q("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, $4)", [league.id, x.id, state.players[i].id, i ? "member" : "commissioner"]);
    if (sport) for (const [i, x] of [host, p].entries()) if (!i || picked) await q("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by) VALUES ($1, $2, 'winner', 1, $3, $4)", [league.id, state.players[i].id, JSON.stringify(i ? us[1] : them[0]), x.id]);
    return { league: league.id, season: season.id, host: host.name };
  };

  // ---- their phone
  const phone = async (p, before) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, p.id]);
    const b = await open({ width: W, height: H });
    onScreen(b.page);
    const cookie = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
    await b.page.context().addCookies([{ name: "better-auth.session_token", value: cookie, url: BASE }]);
    if (before) await before(b.page);
    return b;
  };
  const home = async (b, at = "/home") => {
    await b.page.goto(`${BASE}${at}`, { waitUntil: "load", timeout: 180_000 });
    await b.page.locator("[data-hub]").first().waitFor({ timeout: 90_000 });
    await b.quiet(900, 30_000);
    await b.page.waitForTimeout(1200);
  };
  const says = (page) => page.evaluate(() => document.querySelector("[data-hub]")?.innerText.replace(/\s*\n\s*/g, " | ") ?? "");
  const shot = async (page, name) => {
    if (!SHOTS) return;
    await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
    await page.screenshot({ path: path.join(SHOTS, `${name}-whole.png`), fullPage: true });
  };
  const goes = async (page, to) => (await page.waitForURL(to, { timeout: 30_000 }).catch(() => {}), to.test(page.url()));

  /** What every first page keeps to. */
  const rules = async (page, k) => {
    const r = await page.evaluate(() => {
      const root = document.querySelector("[data-first-page]");
      if (!root) return null;
      const seen = (e) => e.getClientRects().length > 0;
      const text = (e) => (e?.innerText ?? "").replace(/\s+/g, " ").trim();
      const taps = [...root.querySelectorAll("a, button")].filter(seen);
      // (A quiet one's reach is wider than what's drawn: its ::before.)
      const tall = (e) => ((b) => e.getBoundingClientRect().height + (b.content !== "none" && b.position === "absolute" ? Math.abs(parseFloat(b.top)) * 2 : 0))(getComputedStyle(e, "::before"));
      return {
        // What a heading's over: the rest of its own section.
        empty: [...root.querySelectorAll("h2, h3")].filter(seen).flatMap((h) => {
          const at = h.closest("section") ?? h.parentElement;
          return text(at).length > text(h).length || at.querySelector("img, a, button") ? [] : [text(h)];
        }),
        nowhere: [...root.querySelectorAll("svg.lucide-chevron-right")].filter((s) => seen(s) && !s.closest("a, button")).length,
        yellow: taps.filter((e) => e.classList.contains("bg-chyron")).map((e) => Math.round(e.getBoundingClientRect().bottom)),
        small: taps.filter((e) => tall(e) < 43.5).map(text),
        wide: document.documentElement.scrollWidth - innerWidth,
      };
    });
    check(!!r, `${k}: the first page`);
    if (!r) return;
    check(!r.empty.length, `${k}: no heading over nothing`, r.empty);
    check(!r.nowhere, `${k}: no arrow that goes nowhere`, r.nowhere);
    check(r.yellow.length <= 1 && r.yellow.every((y) => y <= H), `${k}: one yellow thing at most, on the first screen`, r.yellow);
    check(!r.small.length, `${k}: everything to tap is 44 tall`, r.small);
    check(r.wide <= 0, `${k}: nothing wider than the phone`, r.wide);
  };
  const has = async (page, k, yes, no = []) => {
    for (const [sel, what] of yes) check((await page.locator(sel).count()) > 0, `${k}: ${what}`, sel);
    for (const [sel, what] of no) check((await page.locator(sel).count()) === 0, `${k}: ${what}`, sel);
  };
  const read = async (page, k, ...words) => {
    const said = await says(page);
    for (const w of words) check(w.test(said), `${k}: says ${w}`, said.slice(0, 400));
  };
  const CARD = ['[data-next-thing="show"] [data-next-go]', "what do they watch, and one way to say"];
  const WAYS = [["[data-foot-start]", "a game on their own"], ["[data-foot-join]", "a friend's couch to join"]];
  const FRIENDS = "[data-first-friends]";

  const KINDS = {
    new: {
      make: () => person("new"),
      ok: async (page, k) => {
        await has(page, k, [CARD, ...WAYS], [[FRIENDS, "nobody's here with them"], ["[data-below], [data-foot], [data-feed-list], [data-leagues]", "nothing else"]]);
        await page.locator("[data-next-go]").tap();
        check(await goes(page, /\/start/), `${k}: and it goes to the shows to pick`, page.url());
      },
    },
    one: {
      make: async () => ((p) => couch(`${p.name}’s couch`, p).then(() => p))(await person("one")),
      ok: async (page, k) => has(page, k, [CARD], [[FRIENDS, "nobody else is on it, and nothing says there is"]]),
    },
    two: {
      make: async () => {
        const [f, p] = [await person("two_friend"), await person("two")];
        await couch("Sunday Night", f, p);
        return Object.assign(p, { friend: f.name });
      },
      ok: async (page, k, p) => {
        await has(page, k, [CARD, ['[data-first-friends="1"]', "their friend is there"]]);
        await read(page, k, new RegExp(p.friend), /On the couch with you/i);
        await page.locator(FRIENDS).tap();
        const sheet = page.locator("[role=dialog]").filter({ hasText: "Sunday Night" }).first();
        check(await sheet.waitFor({ timeout: 10_000 }).then(() => true, () => false), `${k}: a tap on them has the couch`);
      },
    },
    joined: {
      make: async () => {
        const there = [];
        for (const w of ["joined_a", "joined_b", "joined_c"]) there.push(await person(w));
        const p = await person("joined");
        const id = await couch("Movie House", ...there, p);
        await q("UPDATE couch_members SET via = 'couch', joined_at = now() WHERE couch_id = $1 AND user_id = $2", [id, p.id]);
        for (const f of there) await q("UPDATE user_settings SET share_where = false WHERE user_id = $1", [f.id]);
        for (const f of there.slice(0, 2)) await follow(f, on[0], 2, 3);
        return Object.assign(p, { there: there.map((f) => f.name) });
      },
      ok: async (page, k, p) => {
        await has(page, k, [CARD, ['[data-first-friends="3"]', "everybody already there"]]);
        await read(page, k, ...p.there.map((n) => new RegExp(n)));
        const [who, go] = [await page.locator(FRIENDS).boundingBox(), await page.locator("[data-next-go]").boundingBox()];
        check(!!who && !!go && who.y < go.y, `${k}: them first, then the one thing to do`, [who?.y, go?.y]);
      },
    },
    off: {
      make: async () => ((p) => team(p, OFF).then(() => p))(await person("off")),
      ok: async (page, k) => {
        await has(page, k, [CARD, ...WAYS, [`[data-league="${OFF[0]}"]`, "their team's line"]]);
        await read(page, k, new RegExp(OFF[3], "i"), /back/i);
        await page.locator(`[data-league="${OFF[0]}"] a`).first().tap();
        check(await goes(page, /\/league/), `${k}: and it goes to the league`, page.url());
      },
    },
    offcouch: {
      make: async () => {
        const [f, p] = [await person("off_friend"), await person("offcouch")];
        await team(p, OFF);
        await couch("Sunday Night", f, p);
        return p;
      },
      ok: async (page, k) => has(page, k, [CARD, [`[data-league="${OFF[0]}"]`, "their team's line"], [FRIENDS, "their friend"]], [["[data-foot-join]", "nobody asks them to join a couch: they're on one"]]),
    },
    league: {
      make: async () => ((p) => q("INSERT INTO league_follows (user_id, league) VALUES ($1, $2)", [p.id, OFF[0]]).then(() => p))(await person("league")),
      ok: async (page, k) => (await has(page, k, [CARD, [`[data-league="${OFF[0]}"]`, "the league's line"]]), await read(page, k, /back/i)),
    },
    over: {
      make: async () => ((p) => follow(p, over[0], over[0].n, 60).then(() => p))(await person("over")),
      ok: async (page, k) => {
        await has(page, k, [['[data-next-thing="over"] [data-next-go]', "it's over: what's next?"], ['[data-first-finished="1"] a', "the finished one under it"]], [["[data-first-finished-all]", "no See all for one"]]);
        await read(page, k, /is over/i, /What are you watching next\?/i);
        await page.locator("[data-first-finished] a").first().tap();
        check(await goes(page, new RegExp(over[0].id)), `${k}: and a tap opens it`, page.url());
      },
    },
    overtwo: {
      make: async () => {
        const [f, p] = [await person("over_friend"), await person("overtwo")];
        await couch("Sunday Night", f, p);
        for (const s of over.slice(0, 2)) await follow(p, s, s.n, 60);
        return p;
      },
      ok: async (page, k) => has(page, k, [['[data-next-thing="over"]', "what's next?"], ['[data-first-finished="2"]', "both of them under it"], [FRIENDS, "their friend"]]),
    },
    overmany: {
      make: async () => {
        const p = await person("overmany");
        for (const s of over.slice(0, 5)) await follow(p, s, s.n, 60);
        return p;
      },
      ok: async (page, k) => {
        await has(page, k, [['[data-first-finished="5"]', "five finished"]]);
        const three = await page.locator("[data-first-finished] a[data-shelf]:visible").count();
        check(three === 3, `${k}: three across`, three);
        await page.locator("[data-first-finished-all]").tap();
        await page.waitForTimeout(900);
        const all = await page.locator("[role=dialog] a[data-shelf]:visible").count();
        check(all === 5, `${k}: and all of them a tap away`, all);
      },
    },
    guest: {
      home: true,
      make: async () => {
        const p = await person("guest");
        return Object.assign(p, await gameOf(p, "guest", { sport: OFF, days: 1 }));
      },
      ok: async (page, k, p) => {
        await has(page, k, [['[data-band="zt-fp-guest"]', "the game, its two halves"], ['[data-act="matchup"]', "the way in"], [`[data-league="${OFF[0]}"]`, "its league's line"]], [["[data-next-thing]", "nobody asks what they watch, or who with"], ["[data-door] [data-go]", "nowhere else to go to"], ["[data-show-score]", "no score to ask for yet"]]);
        await read(page, k, new RegExp(`${RIVAL[OFF[0]][2]} at ${OFF[3]}`, "i"), new RegExp(`You said ${OFF[3]} tomorrow`), /See your pick[\s|]+Change it until/i, new RegExp(`${p.host} is in it[\\s|]+2 of you playing`));
        check((await page.locator("[data-yours]:visible").first().innerText()).trim().toUpperCase() === OFF[3].toUpperCase(), `${k}: their side is the one that's lit`, await page.locator("[data-yours]:visible").allInnerTexts());
        check((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${k}: nothing wider than the phone`);
        await page.locator('[data-act="matchup"]').first().tap();
        check(await goes(page, new RegExp(p.league)), `${k}: and it opens`, page.url());
      },
    },
    guestdue: {
      home: true,
      make: async () => {
        const p = await person("guestdue");
        return Object.assign(p, await gameOf(p, "guestdue", { sport: OFF, days: 1, picked: false }));
      },
      ok: async (page, k, p) => {
        await has(page, k, [['[data-band="zt-fp-guestdue"]', "the game, its two halves"], ['[data-act="move"]', "what's theirs to do"]], [["[data-yours]:visible", "neither side lit"], ["[data-next-thing]", "nobody asks what they watch, or who with"]]);
        await read(page, k, new RegExp(`${RIVAL[OFF[0]][2]} at ${OFF[3]}`, "i"), /Tomorrow at/, /Who wins|Pick who wins/i);
        const yellow = await page.evaluate(() => [...document.querySelectorAll("[data-stage] a, [data-stage] button")].filter((e) => !e.closest("[data-beside]") && [e, ...e.querySelectorAll("*")].some((x) => x.classList.contains("bg-chyron") && x.getBoundingClientRect().width > 100)).length);
        check(yellow === 1, `${k}: and it's the one yellow thing`, yellow);
        await page.locator('[data-act="move"]').first().tap();
        check(await goes(page, new RegExp(p.season)), `${k}: and it opens`, page.url());
      },
    },
    guestover: {
      home: true,
      make: async () => {
        const p = await person("guestover");
        return Object.assign(p, await gameOf(p, "guestover", { sport: OFF, days: -2, final: [5, 3] }));
      },
      ok: async (page, k) => {
        await has(page, k, [["[data-show-score]", "a way to ask for the score"]], [["[data-next-thing]", "nobody asks what they watch"]]);
        await read(page, k, /It.s over/, new RegExp(`You said ${OFF[3]}`), /See your pick[\s|]+Who took who/i);
        const held = await page.evaluate(() => [document.querySelector("[data-stage]").innerText, ...[...document.querySelectorAll("[data-stage] [aria-label]")].map((e) => e.getAttribute("aria-label"))].join(" "));
        check(!/\b(won|lost)\b|\b[53]\b/.test(held), `${k}: and nothing of how it went`, held.slice(0, 300));
        await page.locator("[data-show-score]").first().tap();
        await page.locator("[data-show-ask-show]").tap({ timeout: 4000 }).catch(() => {});
        await page.waitForFunction(() => /won/.test(document.querySelector("[data-says]")?.innerText ?? ""), null, { timeout: 15_000 }).catch(() => {});
        await read(page, k, new RegExp(`${OFF[3]} won, as you said`), /See how it ended[\s|]+Who called it, and who didn.t/i);
        await shot(page, `${k}-told`);
      },
    },
    guests: {
      make: async () => {
        const p = await person("guests");
        await gameOf(p, "guests_b", { sport: OFF, days: 2 });
        return Object.assign(p, await gameOf(p, "guests", { sport: OFF, days: 1 }));
      },
      ok: async (page, k, p) => {
        await has(page, k, [['[data-first-games="2"]', "their games, a line each"], ...WAYS], [["[data-next-thing]", "nobody asks what they watch, or who with"]]);
        await read(page, k, /Your games/i, new RegExp(`${RIVAL[OFF[0]][2]} at ${OFF[3]}`), /tomorrow/i, new RegExp(`Your pick: ${OFF[3]}`));
        await page.locator(`[data-first-games] a[href*="${p.league}"]`).tap();
        check(await goes(page, new RegExp(p.league)), `${k}: and it opens`, page.url());
      },
    },
    watchers: {
      home: true,
      make: async () => {
        const [f, p] = [await person("watchers_friend"), await person("watchers")];
        await couch("Sunday Night", f, p);
        await follow(f, on[0], 2, 3);
        return Object.assign(p, { friend: f.name });
      },
      ok: async (page, k, p) => (await has(page, k, [["[data-says]", "what the show says"], ["[data-act]", "and the one thing to do on it"]]), await read(page, k, new RegExp(p.friend))),
    },
    on: {
      home: true,
      make: async () => ((p) => team(p, ON).then(() => p))(await person("on")),
      ok: async (page, k) => has(page, k, [["[data-says]", "what their team's up to"]]),
    },
    showgame: {
      home: true,
      make: async () => {
        const p = await person("showgame");
        return Object.assign(p, await gameOf(p, "showgame", { days: 0, name: "ZT Lighthouse" }));
      },
      ok: async (page, k) => read(page, k, /Lighthouse/i),
    },
    unread: {
      make: async () => ((p) => couch("Sunday Night", p).then(() => p))(await person("unread")),
      alone: async (p, k) => {
        let fails = true;
        // (Home's first ask may come with others in one call: both fail.)
        const b = await phone(p, (page) => page.route(/\/api\/(me\/home|screen)/, (r) => (fails ? r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"It didn’t answer"}' }) : r.continue())));
        try {
          await b.page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180_000 });
          const again = b.page.getByRole("button", { name: "Try again" });
          const said = await again.waitFor({ timeout: 60_000 }).then(() => true, () => false);
          check(said, `${k}: says it couldn't, and offers to try again`, await b.page.evaluate(() => document.body.innerText.slice(0, 300)));
          await shot(b.page, k);
          fails = false;
          if (said) await again.tap();
          check(await b.page.locator("[data-next-thing]").first().waitFor({ timeout: 60_000 }).then(() => true, () => false), `${k}: and trying again has it`);
        } finally {
          await b.close();
        }
      },
    },
    old: {
      make: async () => {
        const [f, p] = [await person("old_friend"), await person("old")];
        await couch("Sunday Night", f, p);
        await follow(p, on[0], 1, 3);
        // Somebody who had put the older Home back, for as long as there's a column that says so (docs/BACKLOG.md 762).
        if ((await q("SELECT 1 FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name = 'hub'")).length) await q("UPDATE user_settings SET hub = 'today' WHERE user_id = $1", [p.id]);
        return p;
      },
      alone: async (p, k) => {
        const b = await phone(p);
        try {
          for (const [at, sel, what] of [
            ["/home", "[data-channels]", "somebody who'd put the older Home back has this one"],
            ["/home?hub=today", "[data-channels]", "?hub=today is Home"],
            ["/home?hub=focus", "[data-channels]", "?hub=focus is Home"],
            ["/home?page=guide&day=1", "[data-below-week]", "the TV guide's address is Home's week"],
          ]) {
            await home(b, at);
            check(await b.page.locator(sel).first().waitFor({ timeout: 30_000 }).then(() => true, () => false), `${k}: ${what}`, at);
          }
          await b.page.waitForTimeout(1500);
          const y = await b.page.locator('[data-below="week"]').evaluate((e) => Math.round(e.getBoundingClientRect().top)).catch(() => null);
          check(y != null && Math.abs(y) < 60 && !/page=guide/.test(b.page.url()), `${k}: and it's at the week, by a plain address`, [y, b.page.url()]);
        } finally {
          await b.close();
        }
      },
    },
  };

  try {
    for (const [k, x] of Object.entries(KINDS)) {
      if ((ONLY.length && !ONLY.includes(k)) || (LOOK && x.alone)) continue;
      try {
        const p = await x.make();
        console.log(`\n-- ${k}`);
        if (x.alone) {
          await x.alone(p, k);
          continue;
        }
        const b = await phone(p);
        try {
          await home(b);
          await shot(b.page, k);
          if (LOOK) {
            console.log(`   ${await b.page.locator("[data-hub]").first().getAttribute("data-hub")}: ${await says(b.page)}`);
            continue;
          }
          if (x.home) check((await b.page.locator("[data-channels]").count()) === 1 && (await b.page.locator("[data-first-page]").count()) === 0, `${k}: Home itself`);
          else await rules(b.page, k);
          await x.ok(b.page, k, p);
          check(!b.errors.length, `${k}: no errors`, b.errors.slice(0, 3));
        } finally {
          await b.close();
        }
      } catch (e) {
        failed++;
        console.log(`FAIL  ${k} ran  (${String(e.stack || e).slice(0, 600)})`);
      }
    }
  } finally {
    if (!args.includes("--keep")) await down();
    await c.end();
  }
  if (!LOOK) console.log(failed ? `\n${failed} failed` : "\nall passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
