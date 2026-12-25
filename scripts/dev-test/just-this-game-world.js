/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only world: a couch with a guest in two of its games (docs/PLAN-ways-in.md), for check-just-this-game.js, which tries to get past what keeps
// the couch from them, and for the walk of what they see (ways-in-walk.js). On new-fixture.js's couch and pickem-week-world.js's week of football:
//
//   the couch         "Zqxcouch": alex (who started it), riley, jordan, sam; and zqxpal, who's on it and plays none of what the guest plays
//   the guest's games Lineup League on the show (all four play it) and the week's Pick'em (alex, riley and sam)
//   the couch's own   two more games on the show ("Zqxcup", "Zqxpool"), one on a game of football ("Zqxsquares"), a show only the couch watches
//                     ("ZT Zqxshow"), and one of everything a couch says or does: lines in Chat, on an episode's page and in its watch along, a GIF, a
//                     poll, a planned night, a note, a line in the league's room. Every one of them has a word starting zqx, found nowhere else: a
//                     guest who's ever sent one has been told something that isn't theirs.
//   the guest         theo, who came by the couch's link and was then left with just the games (`Just this game`); on no couch, or (`own`) with one of
//                     their own. They follow a show of their own ("ZT Zqyshow"): zqy is what the couch must never be sent.
//
//   const W = require("./just-this-game-world");
//   const app = require("./in-process").app({ whole: true });
//   const at = await W.serve(app, 3172);                 // the app's routes at an address, for the parts of the world that ask one (sets BASE)
//   const w = await W.up(pool, app, { off: "route" });   // off: "route" (the app's own Just this game), "sql" (the row taken out by hand), or null (still on the couch)
//   ...
//   await w.down(); await at.close();
//
// zt_nd_ people, on a local database. One check at a time on that couch.
const http = require("http");
const crypto = require("crypto");

const PASSWORD = "zt-pass-12345";
/** What nobody off the couch may be sent, and what the couch may not be sent of the guest. */
const COUCHS = /zqx/i;
const GUESTS = /zqy/i;
const uid = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");

/** The app's routes at an address of this machine, answered in this process, so a stand-in world that signs in over HTTP can. */
async function serve(app, port) {
  const base = `http://localhost:${port}`;
  process.env.BASE = base;
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const text = Buffer.concat(chunks).toString("utf8");
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !["host", "connection", "content-length", "transfer-encoding"].includes(k)));
    try {
      const r = await app.ask(req.method, req.url, text ? JSON.parse(text) : undefined, { ...headers, origin: process.env.BETTER_AUTH_URL });
      const cookies = r.headers.getSetCookie();
      res.writeHead(r.status, { "content-type": "application/json", ...(cookies.length ? { "set-cookie": cookies } : {}) });
      res.end(r.text);
    } catch (e) {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: e.message }));
    }
  });
  await new Promise((ok, no) => server.once("error", no).listen(port, "127.0.0.1", ok));
  return { base, close: () => new Promise((ok) => (server.closeAllConnections(), server.close(ok))) };
}

async function up(pool, app, { off = "route", own = false, say = () => {} } = {}) {
  const fixture = require("./new-fixture");
  const week = require("./pickem-week-world");
  const { sayOnNight } = require("./said-lines");
  const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
  const w = await fixture.up(pool);
  const { users, couchId: couch, seasonId: season, traitorsSeasonId: traitors, leagues } = w;
  const football = await week.up(pool, {});
  const as = {};
  const person = async (who) => (as[who] ??= await app.signIn(`zt_nd_${who}`, PASSWORD));
  /** A write that has to work, or the world isn't what it says. */
  const did = async (what, r) => {
    const got = await r;
    if (got.status !== 200) throw new Error(`${what}: ${got.status} ${got.text.slice(0, 300)}`);
    return got.json;
  };
  const S = `/api/seasons/${season}`;
  const C = `couch=${couch}`;
  for (const who of ["alex", "riley", "jordan", "sam"]) await person(who);

  // ---- who else is on it, and what only the couch has
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const account = async (who) => {
    users[who] = uid();
    await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, now(), now())`, [users[who], `zt_nd_${who}`, `zt_nd_${who}@example.invalid`]);
    await q(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [uid(), users[who], hash]);
    await q("INSERT INTO user_settings (user_id, tour_seen_at) VALUES ($1, now()) ON CONFLICT (user_id) DO UPDATE SET tour_seen_at = now()", [users[who]]);
    return person(who);
  };
  await account("zqxpal");
  await account("theo");
  await q("INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'member', 'couch')", [couch, users.zqxpal]);
  const show = async (slug, name) => {
    const [s] = await q("INSERT INTO shows (slug, name, created_by) VALUES ($1, $2, $3) RETURNING id", [slug, name, users.alex]);
    const [x] = await q("INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_count) VALUES ($1, 4, $2, 'airing', current_date - 20, '21:00', 'America/New_York', 10) RETURNING id", [s.id, `${name} 4`]);
    return x.id;
  };
  const watched = await show("zt-nd-zqxshow", "ZT Zqxshow");
  const theirs = await show("zt-nd-zqyshow", "ZT Zqyshow");
  const follow = (who, id, seen) => q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, seen_through = $3", [users[who], id, seen]);
  for (const who of ["riley", "zqxpal"]) await follow(who, watched, 2);
  await follow("zqxpal", season, 5);
  await q("INSERT INTO league_follows (user_id, league) SELECT u, $2 FROM unnest($1::text[]) u ON CONFLICT DO NOTHING", [[users.alex, users.riley, users.jordan, users.sam, users.zqxpal], week.FB]);

  // ---- the couch's other games, each with its word
  await q("UPDATE leagues SET name = 'Zqxcup' WHERE id = $1", [leagues.outlast]);
  await q("UPDATE leagues SET name = 'Zqxpool' WHERE id = $1", [leagues.pool]);
  for (const who of ["riley", "sam"]) await football.join(who);
  const sheet = `/api/seasons/${football.game.seasonId}/answers?league=${football.game.leagueId}`;
  for (const [k, who] of ["alex", "riley", "sam"].entries()) {
    const me = await football.call(who);
    const asked = (await me.call("GET", sheet)).body.questions[0];
    const r = await me.call("POST", sheet, { answers: { [asked.id]: Object.fromEntries(asked.games.map((g, i) => [g.id, g.sides[(i + k) % 2].id])) } });
    if (r.status !== 200) throw new Error(`${who}'s picks didn't save: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  }
  const riley = await football.call("riley");
  const night = football.events.find((e) => e.state === "pre");
  const squares = await riley.call("POST", `/api/sports/start?couch=${couch}`, { league: week.FB, team: night.home, games: [night.id], game: "squares", only: true, tell: false });
  if (squares.status !== 200) throw new Error(`Squares didn't start: ${squares.status} ${JSON.stringify(squares.body).slice(0, 300)}`);
  await q("UPDATE leagues SET name = 'Zqxsquares' || COALESCE(substring(name from ' · .*$'), '') WHERE id = $1", [squares.body.leagueId]);
  await q("UPDATE couches SET name = 'Zqxcouch' WHERE id = $1", [couch]);

  // ---- one of everything a couch says
  const min = (m) => m * 60_000;
  const said = {
    chat: await did("a line in Chat", as.riley("POST", `${S}/chat?${C}`, { text: "zqxchat what a vote" })),
    couch: await did("a line to the couch", as.riley("POST", `/api/couches/${couch}/chat`, { text: "zqxtocouch dinner at seven", hold: null })),
    page: await did("a line on an episode's page", as.riley("POST", `${S}/talk/5?${C}`, { text: "zqxpage on Five" })),
    old: await did("one on an episode before", as.riley("POST", `${S}/talk/4?${C}`, { text: "zqxold on Four" })),
    poll: await did("a poll", as.riley("POST", `${S}/polls?${C}`, { question: "zqxpoll who goes", options: ["zqxone", "zqxtwo"] })),
    note: await did("a note", as.riley("POST", `/api/couches/${couch}/notes`, { to: users.sam, seasonId: season, episode: 5, text: "zqxnote for you" })).catch((e) => (say(`(${e.message})`), null)),
    room: await did("a line in the league's room", as.riley("POST", `/api/sports/league/chat?league=${encodeURIComponent(week.FB)}&${C}`, { text: "zqxroom game day" })),
    along: await sayOnNight(pool, { seasonId: season, episode: 5, ms: min(20), userId: users.riley, couchId: couch, text: "zqxalong at twenty" }),
    along4: await sayOnNight(pool, { seasonId: season, episode: 4, ms: min(20), userId: users.riley, couchId: couch, text: "zqxalong on Four" }),
  };
  await q("INSERT INTO chat_messages (league_id, user_id, author_name, type, text) VALUES ($1, $2, 'riley', 'message', 'zqxgamechat from before a line knew its place')", [leagues.lineup, users.riley]);
  await q("INSERT INTO episode_gifs (user_id, season_id, episode, gif) SELECT u, $2, e, $3 FROM unnest($1::text[]) u, unnest('{4,5}'::int[]) e ON CONFLICT DO NOTHING", [[users.zqxpal, users.riley], season, JSON.stringify({ id: "zqxgif", url: "https://media.klipy.com/zqxgif.gif", w: 200, h: 100, title: "zqxgif" })]);
  const plan = await did("a planned night", as.riley("POST", `${S}/plans?${C}`, { episode: 6, how: "live", invite: [users.alex, users.sam] })).catch((e) => (say(`(${e.message})`), null));

  // ---- the guest: by the couch's own link, into two of its games, then left with just those
  const { code } = await did("the couch's code", as.alex("GET", `/api/couches/${couch}/invite`));
  await did("theo onto the couch", as.theo("POST", "/api/couches/join", { code }));
  await follow("theo", season, 5);
  await follow("theo", theirs, 2);
  const game = `/api/couches/${couch}/games/${leagues.lineup}`;
  const first = await did("where theo can start", as.theo("GET", `${game}?start=6`));
  await did("theo into Lineup League", as.theo("POST", game, { action: "join", start: first.starts?.live ?? 6, team: first.pool.slice(0, first.team).map((c) => c.id) }));
  await did("theo into the week's picks", as.theo("POST", `/api/couches/${couch}/games/${football.game.leagueId}`, { action: "join" }, football.headers));
  const [seat] = await q("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagues.lineup, users.theo]);
  const justThisGame = async () => did("Just this game", as.alex("POST", `/api/couches/${couch}/people/${users.theo}`, { action: "justGames" }));
  if (off === "route") await justThisGame();
  else if (off === "sql") await q("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couch, users.theo]);

  let mine = null;
  if (own) mine = (await did("theo's own couch", as.theo("POST", "/api/couches", { name: "ZT Theo's" }))).id;

  return {
    ...w, users, as, person, account, did, q, couch, season, traitors, leagues, football, FB: week.FB, watched, theirs, said, plan, code, own: mine, seat: seat.player_id, justThisGame,
    picks: football.game, squares: squares.body, night,
    /** Whether theo's on the couch, by the row itself. */
    onCouch: async (who = "theo") => (await q("SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couch, users[who]])).length > 0,
    down: async () => {
      await football.down();
      await fixture.down(pool);
    },
  };
}

module.exports = { up, serve, COUCHS, GUESTS, PASSWORD };
