/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the check that tries to get past the talk's guard (docs/PLAN-talk.md, "The check that tries to get past it"; src/lib/game/said.ts,
// src/lib/server/said.ts). A couch of four on a season whose Episode 5 has aired: alex has seen it and hides where they are, riley has seen it,
// jordan is watching it now with their clock at 20:00, sam hasn't. A line of every kind is said on it, each with a word that appears nowhere
// else. Then, as sam, every door is asked and its whole answer searched for any of those words, for a minute, and for a count: said again with
// fifty more lines, it must answer the same to the letter. Among them are lines from before migration 0510, which know no place, and lines that
// know theirs, wherever they were typed: one said on it before it aired, one on the episode after it, one said to everybody. A league's room the
// same, for somebody holding a game's score and behind on it on their own clock. The couch's one Chat is asked whole, by show, read back and by a line's
// id; a line said there on no show waits for whoever's still to see the one it's held to, and for nobody who doesn't watch it. Last, everything is asked again with the guard left open (stand-ins/said-open.ts): each door must then let its word out, or the
// check isn't looking.
//
//   node scripts/dev-test/check-said-doors.js [--keep] [--quick]
//
// No server: it calls the routes in this process (in-process.js). Needs .env.local's local database, migrated; brings new-fixture.js's couch up
// (zt_nd_ rows) and takes it down after (`--keep` leaves it). `--quick` skips the pass with the guard open. Exit 1 on a failure.
const path = require("path");
const crypto = require("crypto");
const { app, phone, unphone } = require("./in-process");
const { up, down, PASSWORD } = require("./new-fixture");
const { sayOnNight, NIGHT } = require("./said-lines");
const { Pool } = require("pg");

const keep = process.argv.includes("--keep");
const quick = process.argv.includes("--quick");
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 700)})`}`);
  if (!ok) failed++;
};
const min = (m, s = 0) => (m * 60 + s) * 1000;
const NBA = "basketball/nba";
const GAME = "zt9001";
const SPORT = `league=${encodeURIComponent(NBA)}`;

(async () => {
  const w = await up(pool);
  const { users, couchId: couch, seasonId: season, traitorsSeasonId: traitors, leagues } = w;
  await q("UPDATE show_follows SET seen_through = 4 WHERE season_id = $1 AND user_id = ANY($2::text[])", [season, [users.sam, users.jordan]]);
  await q("INSERT INTO user_settings (user_id, share_where) VALUES ($1, false) ON CONFLICT (user_id) DO UPDATE SET share_where = false", [users.alex]);
  await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 0) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, seen_through = 0", [users.sam, traitors]);
  // Casey's on the couch, has seen Episode 5, and watches privately.
  await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [couch, users.casey]);
  await q("INSERT INTO show_follows (user_id, season_id, following, private, seen_through) VALUES ($1, $2, true, true, 5) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, private = true, seen_through = 5", [users.casey, season]);
  await q("INSERT INTO league_follows (user_id, league) VALUES ($1, $3), ($2, $3) ON CONFLICT DO NOTHING", [users.sam, users.jordan, NBA]);
  // Jordan doesn't watch the other show; and what the fixture's people said is on its couch and season, as 0510 leaves a line.
  await q("DELETE FROM show_follows WHERE season_id = $1 AND user_id = $2", [traitors, users.jordan]);
  await q("UPDATE chat_messages SET couch_id = $1, season_id = $2 WHERE league_id = ANY($3::uuid[]) AND couch_id IS NULL", [couch, season, Object.values(leagues)]);
  const start = Date.now() - min(60);

  // ---- a line of every kind on what sam hasn't reached, each with its own word
  const gif = (word) => ({ id: word, url: `https://media.klipy.com/${word}.gif`, w: 200, h: 100, title: word });
  const chat = async (o) =>
    (
      await q(
        `INSERT INTO chat_messages (league_id, couch_id, season_id, user_id, author_name, type, text, gif, author_seen, sports_league, sports_event, sports_event_at, sports_event_name, sports_moment, created_at, episode, at_ms, said_in, to_user)
         VALUES ($1, $2, $3, $4, $5, 'message', $6, $7, $8, $9, $10, $11, $12, $13, COALESCE($14::timestamptz, now()), $15, $16, $17, $18) RETURNING id`,
        // (A line in a game is on its couch and season too: 0510 filled them in, and nothing's written there since.)
        [o.league ?? null, couch, o.season ?? (o.league ? season : null), users[o.who], o.who, o.text ?? "GIF", o.gif ? JSON.stringify(gif(o.gif)) : null, o.mark ?? null, o.sport ? NBA : null, o.event ?? null, o.event ? new Date(start) : null, o.event ? "Zetas at Omegas" : null, o.moment ?? null, o.at ?? null, o.on ?? null, o.ms ?? null, o.where ?? null, o.to ? users[o.to] : null]
      )
    )[0].id;
  const watch = (who, ms, kind, word) => sayOnNight(pool, { seasonId: season, episode: 5, ms, userId: users[who], couchId: couch, kind, text: word, gif: kind === "gif" ? gif(word) : null });
  const lastYear = new Date(Date.now() - 365 * 864e5);
  const said = {
    zqxchat: await chat({ league: leagues.lineup, who: "riley", text: "zqxchat what a vote" }),
    zqxgif: await chat({ league: leagues.lineup, who: "riley", gif: "zqxgif" }),
    zqxhides: await chat({ league: leagues.pool, who: "alex", text: "zqxhides said by somebody who hides where they are" }),
    zqxpace: await chat({ season: traitors, who: "riley", text: "zqxpace from further along", mark: 3 }),
    zqxwatch: await watch("riley", min(41), "text", "zqxwatch at forty-one"),
    zqxnote: await watch("riley", min(42), "note", "zqxnote noted"),
    zqxwgif: await watch("alex", min(43), "gif", "zqxwgif"),
    zqxearly: await watch("riley", min(10), "text", "zqxearly at ten"),
    zqxshow: await chat({ season, who: "riley", text: "zqxshow in Chat, held to Five", on: 5, where: "show" }),
    zqxplace: await chat({ season, who: "riley", text: "zqxplace on Five, by its date said long before it aired", on: 5, ms: min(41), where: "episode", at: lastYear }),
    zqxto: await chat({ season, who: "riley", text: "zqxto to sam, on Five", on: 5, where: "episode", to: "sam", at: lastYear }),
    zqxguess: await chat({ league: leagues.lineup, who: "riley", text: "zqxguess from before, on Five by our reckoning", on: 5, at: lastYear }),
    zqxsix: await chat({ season, who: "riley", text: "zqxsix on the one after", on: 6, where: "episode", at: lastYear }),
    zqxdates: await chat({ season, who: "riley", text: "zqxdates in Chat, before the app knew the show's dates", on: 0, where: "show" }),
    zqxalone: await sayOnNight(pool, { seasonId: season, episode: 5, ms: min(9), userId: users.riley, couchId: null, text: "zqxalone watching alone" }),
    zqxcouch: await chat({ who: "riley", text: "zqxcouch to the couch, on no show, held to nothing we know", on: 5, where: "couch" }),
    zqxdinner: await chat({ season, who: "riley", text: "zqxdinner to the couch, waiting for Five", on: 5, where: "couch", at: lastYear }),
    zqxother: await chat({ season: traitors, who: "riley", text: "zqxother to the couch, waiting for another show", on: 3, where: "couch" }),
    zqxgame: await chat({ sport: true, event: GAME, who: "riley", text: "zqxgame they won it" }),
    zqxtwenty: await chat({ sport: true, event: GAME, who: "riley", text: "zqxtwenty at twenty", moment: start + min(20) }),
    zqxlap: await chat({ sport: true, event: GAME, who: "riley", text: "zqxlap take that" }),
  };
  // Typed before anything aired, on no episode, or said to everybody and shown now: it waits for nobody, and nor does it say so.
  const now5 = await chat({ season, who: "riley", text: "ztnow who's in on Sunday?", on: 0, where: "show", at: lastYear });
  const free = await chat({ who: "riley", text: "ztfree to the couch, waiting for nobody", on: 0, where: "couch" });
  const before = await chat({ sport: true, event: GAME, who: "riley", text: "ztopen before it began", at: new Date(start - min(30)) });
  await q("INSERT INTO sports_laps (couch_id, league, game_id, user_id, team_id, message_id, team, opponent, score) VALUES ($1, $2, $3, $4, '1', $5, $6, $7, '{104,99}')", [couch, NBA, GAME, users.riley, said.zqxlap, JSON.stringify({ id: "1", short: "Omegas" }), JSON.stringify({ id: "2", short: "Zetas" })]);
  // What the fixture's own people say after Episode 5 airs is secret too.
  const [{ aired }] = await q("SELECT ((premiere_date + 28) + air_time) AT TIME ZONE air_tz AS aired FROM show_seasons WHERE id = $1", [season]);
  const others = await q("SELECT text FROM chat_messages WHERE league_id = ANY($1::uuid[]) AND created_at >= $2 AND user_id <> $3 AND type = 'message' AND text NOT LIKE 'zqx%' AND text <> 'GIF'", [Object.values(leagues), aired, users.sam]);
  const WORDS = [...Object.keys(said), ...others.map((o) => JSON.stringify(o.text).slice(1, -1))];
  const out = (text) => WORDS.filter((x) => text.includes(x));
  // A minute: where any of those lines is, or the moment it would be heard.
  const minutes = (text) => [min(41), min(42), min(43), min(41, 30), min(42, 30), min(43, 30)].filter((m) => new RegExp(`\\b${m}\\b`).test(text));
  await phone(pool, users.sam, "sam");
  await phone(pool, users.riley, "riley");

  const open = app();
  const sam = await open.signIn("zt_nd_sam", PASSWORD);
  const riley = await open.signIn("zt_nd_riley", PASSWORD);
  const jordan = await open.signIn("zt_nd_jordan", PASSWORD);
  const casey = await open.signIn("zt_nd_casey", PASSWORD);
  const S = `/api/seasons/${season}`;
  const C = `couch=${couch}`;
  const stale = "0".repeat(32);
  const ONE = `/api/couches/${couch}/chat`;
  const LONG_AGO = encodeURIComponent("2020-01-01T00:00:00.000000Z|l:");

  /** Every door sam has to anything the couch said: the answer whole, and what a guard left open must let out of it (`leaks`). */
  const doors = [
    ["the page before it", "GET", `${S}/chat?${C}`, undefined, "zqxchat zqxshow zqxplace zqxto zqxguess zqxsix"],
    ["the page before it, from a version they never had", "GET", `${S}/chat?${C}&v=${stale}`, undefined, "zqxgif"],
    ["the page before it, since the held line", "GET", `${S}/chat?${C}&since=${said.zqxchat}`, undefined, "zqxhides"],
    ["the page before it, since a made-up one at a time of their own", "GET", `${S}/chat?${C}&since=${crypto.randomUUID()}&at=2020-01-01T00:00:00Z`, undefined, "zqxchat"],
    ["earlier than a time to come", "GET", `${S}/chat?${C}&before=${crypto.randomUUID()}&at=2099-01-01T00:00:00Z`, undefined, "zqxchat"],
    ["the show's Chat at its own pace", "GET", `/api/seasons/${traitors}/chat?${C}`, undefined, "zqxpace"],
    // (A night's own words, and a game's, are its card's, and a card that waits isn't there for a guard left open to let out: seen, they're there.)
    ["Chat", "GET", ONE, undefined, "zqxchat zqxgif zqxhides zqxpace zqxshow zqxguess zqxdates zqxdinner zqxother zqxcouch"],
    ["Chat, from a version they never had", "GET", `${ONE}?v=${stale}`, undefined, "zqxdinner"],
    ["Chat, read back to the start", "GET", `${ONE}?from=${LONG_AGO}`, undefined, "zqxguess zqxdinner zqxshow"],
    ["Chat, from a place that isn't one", "GET", `${ONE}?from=${said.zqxchat}`, undefined, "zqxchat"],
    ["Chat, on the show", "GET", `${ONE}?season=${season}`, undefined, "zqxchat zqxshow zqxguess"],
    ["Chat, on the show, read back", "GET", `${ONE}?season=${season}&from=${LONG_AGO}`, undefined, "zqxguess"],
    ["Chat, on the show at its own pace", "GET", `${ONE}?season=${traitors}`, undefined, "zqxpace"],
    ["Home's couch", "GET", `/api/couches/${couch}/hub`, undefined, "zqxdates zqxhides zqxgif"], // Each person's last words on each show, and their last GIF.
    ["Home", "GET", "/api/me/home?tz=America%2FNew_York"],
    ["who's on now", "GET", `/api/couches/${couch}/now`],
    ["the couch's games", "GET", `/api/couches/${couch}/games?calls=1`],
    ["the couch", "GET", `/api/couches/${couch}`],
    ["the profile", "GET", "/api/me/profile"],
    ["the bell", "GET", "/api/me/notifications"],
    ["Tonight's watch along card", "GET", `${S}/watch?${C}`],
    ["the watch along, not started", "GET", `${S}/watch/5?${C}&at=0&open=1`, undefined, "zqxwatch"],
    ["the watch along, from the start", "GET", `${S}/watch/5?${C}&at=0&since=-1&rv=`, undefined, "zqxwgif"],
    ["the watch along, in a session that isn't theirs", "GET", `${S}/watch/5?${C}&at=1000&since=-1&together=${crypto.randomUUID()}`, undefined, "zqxnote"],
    ["its calls", "GET", `${S}/watch/5/calls?${C}&at=0`],
    ["the show", "GET", `${S}/space?${C}`],
    ["the episodes", "GET", `${S}/episodes?${C}`],
    ["the episode's results", "GET", `${S}/record/5?${C}`],
    ["the episode's GIFs", "GET", `${S}/gifs/5?${C}`],
    ["the polls", "GET", `${S}/polls?${C}`],
    ["a league's Chat", "GET", `/api/sports/league/chat?${SPORT}&${C}`, undefined, "zqxgame"],
    ["its newest few", "GET", `/api/sports/league/chat?${SPORT}&${C}&latest=1`, undefined, "zqxtwenty"],
    ["its earlier ones", "GET", `/api/sports/league/chat?${SPORT}&${C}&before=${crypto.randomUUID()}&at=2099-01-01T00:00:00Z`, undefined, "zqxgame"],
    ["the victory laps", "GET", `/api/sports/laps?${SPORT}&${C}&teams=`, undefined, "zqxlap"],
    // (Shut before the rule's asked, so a guard left open can't let a word out of it: the episode seen, its own pass below does.)
    ["the episode's page", "GET", `${S}/talk/5?${C}`],
    ["the page of the one after", "GET", `${S}/talk/6?${C}`],
    ["the episode's page, on no couch", "GET", `${S}/talk/5`],
  ];
  const ask = async (as, [, method, url, body]) => as(method, url, body);

  console.log("\n-- as somebody who hasn't seen it, every door --");
  for (const d of doors) {
    const r = await ask(sam, d);
    const [words, at] = [out(r.text), minutes(r.text)];
    // An episode's results and its GIFs aren't there at all till it's seen (403).
    check((r.status === 200 || r.status === 403) && !words.length && !at.length, d[0], { status: r.status, words, at, ...(r.status === 200 ? {} : { said: r.text.slice(0, 200) }) });
  }

  check((await sam("GET", `${S}/chat?${C}`)).json.messages.some((m) => m.id === now5), "a line typed before anything aired is there for them");
  const lines = async (as, rest = "") => (await as("GET", `${ONE}${rest}`)).json.items.filter((x) => x.kind === "line").map((x) => x.id);
  const theirs = await lines(sam);
  check([now5, free].every((id) => theirs.includes(id)), "in the one Chat too, with one on no show at all");
  check((await lines(jordan)).includes(said.zqxother) && !(await lines(jordan)).includes(said.zqxdinner), "a line to the couch that waits for a show jordan doesn't watch is jordan's at once, and one that waits for the show they do isn't");
  check(!(await lines(sam)).includes(said.zqxcouch) && !(await lines(jordan)).includes(said.zqxcouch), "one that says it waits and not for what is nobody's");
  check(!(await lines(riley, `?season=${season}`)).includes(said.zqxdinner) && !(await lines(riley, `?season=${season}`)).includes(free), "and none of them is in a show's own Chat");
  const nights = async () => (await q(`SELECT id FROM chat_messages WHERE season_id = $1 AND ${NIGHT}`, [season])).map((r) => r.id);

  console.log("\n-- a line by its id --");
  const none = crypto.randomUUID();
  for (const [what, method, rest, body] of [
    ["an edit", "PATCH", "", { text: "zt" }],
    ["a delete", "DELETE", "", undefined],
    ["an emoji", "POST", "/react", { emoji: "🔥" }],
  ]) {
    const [held, gone] = [await sam(method, `${S}/chat/${said.zqxchat}${rest}?${C}`, body), await sam(method, `${S}/chat/${none}${rest}?${C}`, body)];
    check(held.status === 404 && held.text === gone.text, `${what} on a held line answers as one that isn't there`, [held.status, held.text, gone.text]);
    for (const at of ["", `?season=${season}`])
      for (const [kind, id] of [["loose line", said.zqxchat], ["line to the couch", said.zqxdinner], ["night's line", said.zqxwatch]]) {
        const [h, g] = [await sam(method, `${ONE}/${id}${rest}${at}`, body), await sam(method, `${ONE}/${none}${rest}${at}`, body)];
        check(h.status === 404 && h.text === g.text, `${what} on a held ${kind}, by the one Chat${at ? ", on the show" : ""}: the same`, [h.status, h.text]);
      }
    const [h2, g2] = [await sam(method, `/api/sports/league/chat/${said.zqxgame}${rest}?${SPORT}&${C}`, body), await sam(method, `/api/sports/league/chat/${none}${rest}?${SPORT}&${C}`, body)];
    check(h2.status === 404 && h2.text === g2.text, `${what} on a held game's line, the same`, [h2.status, h2.text]);
  }
  {
    const [a, b] = [await sam("GET", `${S}/chat?${C}&before=${said.zqxchat}`), await sam("GET", `${S}/chat?${C}&before=${none}`)];
    check(a.status === 404 && a.text === b.text, "earlier than the held line, the same", [a.status, a.text]);
    const [{ n }] = await q("SELECT count(*)::int AS n FROM chat_messages WHERE id = ANY($1::uuid[])", [[said.zqxchat, said.zqxgame]]);
    check(n === 2, "and both are still there");
  }

  console.log("\n-- further on than their next --");
  {
    await q("UPDATE show_follows SET seen_through = 3 WHERE user_id = $1 AND season_id = $2", [users.sam, season]);
    for (const at of [0, min(41), min(89)]) {
      const r = await sam("GET", `${S}/watch/5?${C}&at=${at}&open=1`);
      check(r.status >= 400 && !out(r.text).length, `Episode 5's watch along at ${at / 60000} minutes, by somebody on 3: refused`, [r.status, out(r.text)]);
    }
    await q("UPDATE show_follows SET seen_through = 4 WHERE user_id = $1 AND season_id = $2", [users.sam, season]);
  }

  console.log("\n-- who, and nothing else --");
  {
    const c = (await sam("GET", `${S}/chat?${C}`)).json;
    check(c.fold?.who?.length === 2 && c.fold.others === true && !("count" in c.fold), "Chat says two of them and that there are others, never how many", c.fold);
    check(!c.messages.some((m) => m.folded), "and sends no line that waits, words or not");
    const one = (await sam("GET", ONE)).json;
    const waits = one.items.filter((x) => x.kind === "held");
    check(waits.every((x) => Object.keys(x).sort().join() === "at,episode,event,held,key,kind,league,name,seasonId") && new Set(waits.map((x) => x.key)).size === waits.length, "the one Chat has a row a night that waits: whose, where it opens, and where it stands", waits);
    const five = waits.find((x) => x.seasonId === season && x.episode === 5);
    check(/^\w+ and \w+$|and others$/i.test(five?.held ?? "") && Math.abs(Date.parse(five.at) - new Date(aired).getTime()) < 1000, "Episode 5's stands where it aired, never where anything was said", five);
    check(!waits.some((x) => /alex|casey/i.test(x.held)), "never alex, who hides where they are, nor casey, who watches privately", waits.map((x) => x.held));
    check(waits.some((x) => x.event === GAME && /^\w+$/.test(x.held) && Date.parse(x.at) === new Date(start).getTime()), "and the game's where it began", waits);
    check(!one.items.some((x) => x.kind === "night" && x.episode >= 5), "and no card for the episode");
    const game = one.items.find((x) => x.kind === "game" && x.event === GAME);
    check(game?.lines.map((l) => l.id).join() === before && game.more === 0, "while the game's card has what was said before it began, and says there's no more", game);
    check(!JSON.stringify(one.box).includes(users.alex), "who's asked about in the box is never alex, who hides where they are", one.box);
    const hub = (await sam("GET", `/api/couches/${couch}/hub`)).json;
    const riley5 = hub.talk.waiting.filter((x) => x.userId === users.riley && x.seasonId === season);
    check(riley5.filter((x) => x.episode === 5).length === 1 && riley5.every((x) => !("n" in x)), "Home says riley has something at Episode 5, once, not how much", hub.talk.waiting);
    check(!hub.talk.waiting.some((x) => x.userId === users.alex), "and says nothing of alex, who hides where they are");
    const card = (await sam("GET", `${S}/watch?${C}`)).json;
    check(card.episode === 5 && card.left.who.length === 1 && /riley/i.test(card.left.who[0]) && !("count" in card), "Tonight's watch along card says who's talked in it, and never alex, who hides where they are", card);
    const page = await sam("GET", `${S}/talk/5?${C}`);
    check(Object.keys(page.json).join() === "held" && /riley/i.test(page.json.held) && !/alex/i.test(page.json.held), "the episode's page says who talked about it, and nothing else, and never alex", page.text);
    check((await sam("GET", `${S}/talk/7?${C}`)).text === '{"held":null}' && (await sam("GET", `${S}/talk/5`)).text === '{"held":null}', "and of one nobody's talked about, or asked with no couch, nothing");
    const room = (await sam("GET", `/api/sports/league/chat?${SPORT}&${C}`)).json;
    check(room.held.length === 1 && room.held[0].event === GAME && room.held[0].who.length === 1 && room.messages.map((m) => m.id).join() === before, "a league's Chat: whose, on which game; and what was said before it began", room);
  }

  console.log("\n-- fifty more, a GIF among them: every answer the same --");
  {
    const door = (name) => doors.find((d) => d[0] === name);
    const steady = [
      ["the page before it", (r) => r.text, doors[0]],
      ["Chat", (r) => r.text, door("Chat")],
      ["Chat, on the show", (r) => r.text, door("Chat, on the show")],
      ["Chat, on the show at its own pace", (r) => r.text, door("Chat, on the show at its own pace")],
      ["its badge", (r) => r.text, ["", "GET", `${S}/chat/unread?${C}&reveal=5`]],
      ["the show's Chat at its own pace", (r) => r.text, door("the show's Chat at its own pace")],
      ["all of Home's couch: what waits, the feed, By the numbers, Couch points, the dot on Chat", (r) => r.text, door("Home's couch")],
      ["Tonight's watch along card", (r) => r.text, door("Tonight's watch along card")],
      ["the watch along, not started", (r) => JSON.stringify({ ...r.json, night: null, asOf: null }), door("the watch along, not started")],
      ["a league's Chat", (r) => r.text, ["", "GET", `/api/sports/league/chat?${SPORT}&${C}`]],
      ["its badge ", (r) => r.text, ["", "GET", `/api/sports/league/chat/unread?${SPORT}&${C}`]],
      ["its games' counts", (r) => r.text, ["", "GET", `/api/sports/league/chat/counts?${SPORT}&${C}`]],
      ["the episode's page", (r) => r.text, ["", "GET", `${S}/talk/5?${C}`]],
    ];
    const was = [];
    for (const [, of, d] of steady) was.push(of(await ask(sam, d)));
    const [v, v1] = [JSON.parse(was[0]).v, JSON.parse(was[1]).v];
    const more = [];
    for (let i = 0; i < 50; i++) {
      more.push(await chat(i % 10 ? { league: leagues.lineup, who: "riley", text: `zqxmore ${i}` } : { league: leagues.lineup, who: "riley", gif: "zqxmore" }));
      more.push(await chat({ season, who: "riley", text: `zqxmore ${i}`, on: 5, where: "show" }));
      if (i < 15) more.push(await chat({ season, who: "riley", text: `zqxmore ${i}`, on: 5, where: "couch" }));
      if (i < 15) more.push(await chat({ sport: true, event: GAME, who: "riley", text: `zqxmore ${i}` }), await chat({ season: traitors, who: "riley", text: `zqxmore ${i}`, mark: 3 }));
      if (i < 15) await watch("riley", min(50) + i * 1000, "text", `zqxmore ${i}`);
      if (i < 15) more.push(await chat({ season, who: "riley", text: `zqxmore ${i}`, on: 5, where: "episode" }));
    }
    for (const [i, [what, of, d]] of steady.entries()) {
      const now = of(await ask(sam, d));
      const at = [...now].findIndex((c, k) => c !== was[i][k]);
      check(now === was[i], what, now === was[i] ? undefined : { was: was[i].slice(Math.max(0, at - 200), at + 80), now: now.slice(Math.max(0, at - 200), at + 80) });
    }
    check((await sam("GET", `${S}/chat?${C}&v=${v}`)).json.unchanged === true && (await sam("GET", `${ONE}?v=${v1}`)).json.unchanged === true, "and the open Chat's poll says nothing's changed");
    await q("DELETE FROM chat_messages WHERE id = ANY($1::uuid[])", [more]);
    await q(`DELETE FROM chat_messages WHERE season_id = $1 AND text LIKE 'zqxmore%' AND ${NIGHT}`, [season]);
  }

  console.log("\n-- watching it now, their clock at 20:00 --");
  const nextOf = async (at) => (await jordan("GET", `${S}/watch/5?${C}&at=${at}&since=-1&rv=`)).json;
  {
    const r = await jordan("GET", `${S}/watch/5?${C}&at=${min(20)}&open=1`);
    check(r.text.includes("zqxearly") && out(r.text).join() === "zqxearly", "what was said at 10:00, and nothing further on", out(r.text));
    check(!minutes(r.text).length, "nor any minute of it", minutes(r.text));
    check((await nextOf(min(20))).next.ms === null, "nor when to look again, twenty minutes off");
    check((await nextOf(min(40))).next.ms === null, "nor a minute and a half off");
    check((await nextOf(min(40, 20))).next.ms === min(41, 30), "but once it's 70 seconds off, so it comes on time", (await nextOf(min(40, 20))).next);
    check(!(await nextOf(min(41, 29))).reactions.some((x) => x.id === said.zqxwatch), "at 41:29 it hasn't come");
    check((await nextOf(min(41, 30))).reactions.some((x) => x.id === said.zqxwatch), "at 41:30 it has");
    const cals = await jordan("GET", `${S}/watch/5/calls?${C}&at=${min(20)}`);
    check(cals.status === 200 && (cals.json.next?.ms ?? null) === null, "its calls say no minute either", cals.json?.next);
    // What's been written since they last asked (`heard`), whatever its minute: one they'd passed, never one further on.
    const had = r.json.asOf;
    const late = [await watch("riley", min(12), "text", "ztlate at twelve, sent just now"), await watch("riley", min(41), "text", "zqxwatch again, sent just now")];
    const since = async (heard) => (await jordan("GET", `${S}/watch/5?${C}&at=${min(20)}&since=${min(19)}${heard ? `&heard=${heard}` : ""}`)).json.reactions.map((x) => x.id);
    check((await since(had)).includes(late[0]) && !(await since(null)).includes(late[0]), "a friend's line sent late, at a minute they'd passed: it comes as they next ask");
    check(!(await since(had)).includes(late[1]) && !(await since(1)).includes(late[1]) && !(await since(1)).includes(said.zqxwatch), "and nothing further on comes that way, however long since they say they asked");
    await q("DELETE FROM chat_messages WHERE id = ANY($1::uuid[])", [late]);
  }

  console.log("\n-- what a line says of itself --");
  {
    const row = async (id) => (await q("SELECT league_id, couch_id, season_id, episode, at_ms, said_in, author_seen, created_at FROM chat_messages WHERE id = $1", [id]))[0];
    const said = async (as, url, body) => {
      const r = await as("POST", url, body);
      if (r.status !== 200) throw new Error(`not said: ${r.status} ${r.text}`);
      const id = (r.json.message ?? r.json.reaction).id;
      return [id, await row(id)];
    };
    const is = (r, o) => r && Object.entries(o).every(([k, v]) => r[k] === v);
    const mine = { league_id: null, couch_id: couch, season_id: season, at_ms: null };
    const [a, inChat] = await said(riley, `${S}/chat?${C}`, { text: "zt in Chat" });
    check(is(inChat, { ...mine, said_in: "show", episode: 5, author_seen: null }), "in a show's Chat: the couch, the season, no game, and the last one out", inChat);
    const [b, asked] = await said(riley, `${S}/chat?${C}`, { text: "zt How was it?", about: 5 });
    check(is(asked, { ...mine, said_in: "episode", episode: 5, author_seen: 5 }), "asked from Home about an episode: on it", asked);
    const talk = async (as, url, text) => {
      const r = await as("POST", url, { text });
      if (r.status !== 200) throw new Error(`not said: ${r.status} ${r.text}`);
      return [r.json.line.id, await row(r.json.line.id)];
    };
    const [k, dinner] = await said(riley, ONE, { text: "zt dinner at seven?", hold: season });
    check(is(dinner, { ...mine, said_in: "couch", episode: 5, author_seen: null }), "to the couch, waiting for a show: held to the last one out, on the couch", dinner);
    const [l, now] = await said(riley, ONE, { text: "zt dinner now", hold: null });
    check(is(now, { ...mine, season_id: null, said_in: "couch", episode: 0 }), "to the couch, shown now: on no show, waiting for nobody", now);
    check((await jordan("POST", ONE, { text: "zt", hold: traitors })).status === 409, "waiting for a show that isn't theirs: refused, and not said to everybody instead");
    const [h, page] = await talk(riley, `${S}/talk/5?${C}`, "zt on its page");
    check(is(page, { ...mine, said_in: "episode", episode: 5, author_seen: 5 }), "on the episode's page: on it, at no minute", page);
    const [i, back] = await talk(riley, `${S}/talk/4?${C}`, "zt about the one before");
    check(is(back, { ...mine, said_in: "episode", episode: 4, author_seen: 4 }), "on an earlier one's, by somebody further on: on that one", back);
    check((await sam("GET", `${S}/talk/4?${C}`)).json.lines.some((l) => l.id === i), "where sam, who's seen that far and no further, reads it");
    const [j, alone] = await talk(riley, `${S}/talk/5`, "zt to myself");
    check(is(alone, { ...mine, couch_id: null, said_in: "episode", episode: 5 }), "watching alone: on no couch", alone);
    const has = async (as, at) => ((await as("GET", `${S}/talk/5${at}`)).json.lines ?? []).some((l) => l.id === j);
    check((await has(riley, "")) && (await has(riley, `?${C}`)) && !(await has(casey, `?${C}`)), "it's there for riley, on the couch's page too, and for nobody else");
    for (const [who, as] of [["sam", sam], ["jordan, watching it now", jordan]]) {
      const no = await as("POST", `${S}/talk/5?${C}`, { text: "zt not yet" });
      check(no.status === 403, `${who}: nothing to say on one they haven't seen`, [no.status, no.text]);
    }
    check((await sam("DELETE", `${S}/watch/4/${i}`)).status === 404 && !!(await row(i)), "sam can't take back riley's");
    check((await riley("DELETE", `${S}/watch/4/${i}`)).status === 200 && !(await row(i)), "riley can");
    const [c, along] = await said(jordan, `${S}/watch/5?${C}`, { at: min(20), kind: "text", text: "zt at twenty" });
    check(is(along, { ...mine, said_in: "watch", episode: 5, at_ms: min(20), author_seen: 5 }), "in a watch along: its episode and minute, and marked with the episode though jordan's on 4", along);
    const [d, noted] = await said(jordan, `${S}/watch/5`, { at: min(20), kind: "note", text: "zt noted alone" });
    check(is(noted, { ...mine, couch_id: null, said_in: "note", episode: 5, at_ms: min(20) }), "noted watching alone: on no couch", noted);
    const [was] = await q("SELECT release, drop_at FROM show_seasons WHERE id = $1", [traitors]);
    await q("UPDATE show_seasons SET release = 'binge', drop_at = now() - interval '30 days' WHERE id = $1", [traitors]);
    await q("UPDATE show_follows SET seen_through = 2 WHERE user_id = $1 AND season_id = $2", [users.sam, traitors]);
    const [e, pace] = await said(sam, `/api/seasons/${traitors}/chat?${C}`, { text: "zt at my own pace" });
    check(is(pace, { season_id: traitors, said_in: "show", episode: 2, author_seen: 2 }), "on a season at its own pace: as far as sam had seen", pace);
    await q("INSERT INTO user_settings (user_id, share_where) VALUES ($1, false) ON CONFLICT (user_id) DO UPDATE SET share_where = false", [users.sam]);
    const [g, quiet] = await said(sam, `/api/seasons/${traitors}/chat?${C}`, { text: "zt and nobody's told where" });
    check(quiet.episode > 2 && quiet.author_seen === 2, "but by somebody who hides where they are: the last one out, as their line has always been held", quiet);
    await q("UPDATE user_settings SET share_where = true WHERE user_id = $1", [users.sam]);
    await q("UPDATE show_follows SET seen_through = 0 WHERE user_id = $1 AND season_id = $2", [users.sam, traitors]);
    await q("UPDATE show_seasons SET release = $2, drop_at = $3 WHERE id = $1", [traitors, was.release, was.drop_at]);
    const [f, game] = await said(riley, `/api/sports/league/chat?${SPORT}&${C}`, { text: "zt on the game", event: GAME, eventAt: new Date(start).toISOString(), eventName: "Zetas at Omegas" });
    check(is(game, { league_id: null, couch_id: couch, season_id: null, said_in: "show", episode: null }), "in a league's Chat: its game says where it is", game);
    // One kept before 0510 is still in the old table: taken back, it goes from both, or the next copy would bring it back.
    await q("INSERT INTO watch_reactions (id, season_id, episode, runtime_ms, user_id, couch_id, kind, text) VALUES ($1, $2, 5, $3, $4, $5, 'text', 'zt at twenty')", [c, season, min(20), users.jordan, couch]);
    check((await riley("DELETE", `${S}/watch/5/${c}`)).status === 404 && !!(await row(c)), "riley can't take back jordan's");
    const gone = await jordan("DELETE", `${S}/watch/5/${c}`);
    const [{ n }] = await q("SELECT (SELECT count(*) FROM chat_messages WHERE id = $1)::int + (SELECT count(*) FROM watch_reactions WHERE id = $1)::int AS n", [c]);
    check(gone.status === 200 && n === 0, "jordan can, from both tables it was kept in", [gone.status, n]);
    await q("DELETE FROM chat_messages WHERE id = ANY($1::uuid[])", [[a, b, d, e, f, g, h, j, k, l]]);
  }

  console.log("\n-- somebody watching privately --");
  {
    const row = async (id) => (await q("SELECT couch_id, season_id, episode, said_in FROM chat_messages WHERE id = $1", [id]))[0];
    const [a, b] = [await casey("POST", `${S}/watch/5?${C}`, { at: min(30), kind: "text", text: "zqpalong to myself" }), await casey("POST", `${S}/watch/5?${C}`, { at: min(31), kind: "note", text: "zqpnote to myself" })];
    await q("UPDATE couch_members SET chat_notify = 'all' WHERE couch_id = $1 AND user_id = $2", [couch, users.sam]);
    open.pushes.length = 0;
    const c = await casey("POST", `${S}/talk/5?${C}`, { text: "zqppage to myself" });
    await open.settled(1500);
    const ids = [a.json.reaction.id, b.json.reaction.id, c.json.line.id];
    const rows = await Promise.all(ids.map(row));
    check(rows.every((r) => r && r.couch_id === null && r.season_id === season && r.episode === 5), "what casey says in the watch along, notes, and says on the page is on no couch", rows);
    check(!open.pushes.length, "and nobody's told", open.pushes);
    const back = (await casey("GET", `${S}/talk/5?${C}`)).json;
    check(ids.every((id) => back.lines.some((l) => l.id === id)), "the page gives them back to casey");
    check((await casey("GET", `${S}/watch/5?${C}&at=${min(40)}&open=1`)).json.reactions.filter((x) => ids.includes(x.id)).length === 2, "and the watch along does");
    const reach = async () => (await Promise.all([riley("GET", `${S}/talk/5?${C}`), riley("GET", `${S}/chat?${C}`), riley("GET", `${S}/watch/5?${C}&at=${min(80)}&open=1`), riley("GET", `/api/couches/${couch}/hub`), jordan("GET", `${S}/watch/5?${C}&at=${min(60)}&open=1`)])).map((r) => r.text).join("");
    check(!/zqp/.test(await reach()), "riley, who's seen it, and jordan, watching it now, hear none of it");
    await q("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [users.casey, season]);
    check(!/zqp/.test(await reach()), "nor once casey lets the couch see the show");
    const d = await casey("POST", `${S}/talk/5?${C}`, { text: "zqpopen to everybody" });
    check((await row(d.json.line.id)).couch_id === couch && /zqpopen/.test(await reach()), "from then on, the couch hears");
    await q("DELETE FROM chat_messages WHERE id = ANY($1::uuid[])", [[...ids, d.json.line.id]]);
    // Not on their shows at all: the same.
    await q("UPDATE show_follows SET following = false WHERE user_id = $1 AND season_id = $2", [users.casey, season]);
    const e = await casey("POST", `${S}/watch/5?${C}`, { at: min(30), kind: "text", text: "zqpoff" });
    check((await row(e.json.reaction.id)).couch_id === null, "on a show that isn't on casey's shows, the same");
    await q("DELETE FROM chat_messages WHERE id = $1", [e.json.reaction.id]);
    await q("UPDATE show_follows SET following = true, private = true WHERE user_id = $1 AND season_id = $2", [users.casey, season]);
  }

  console.log("\n-- a line changed --");
  {
    const old = await chat({ season, who: "riley", text: "ztold said at the start", on: 1, where: "show", at: lastYear });
    const before0 = await chat({ league: leagues.lineup, who: "riley", text: "ztolder from before lines knew their place", on: 1, at: lastYear });
    const early = await chat({ sport: true, event: GAME, who: "riley", text: "ztearly before it began", at: new Date(start - min(20)) });
    const on1 = await chat({ season, who: "riley", text: "ztone on One", on: 1, where: "episode", at: lastYear });
    const inChat = async () => (await sam("GET", `${S}/chat?${C}`)).json.messages.map((m) => m.id);
    const inRoom = async () => (await sam("GET", `/api/sports/league/chat?${SPORT}&${C}`)).json.messages.map((m) => m.id);
    check((await inChat()).includes(old) && (await inChat()).includes(before0) && (await inRoom()).includes(early), "three old lines are sam's to read");
    for (const id of [old, before0, on1]) await riley("PATCH", `${S}/chat/${id}?${C}`, { text: "zqxedit who went home on Five" });
    await riley("PATCH", `/api/sports/league/chat/${early}?${SPORT}&${C}`, { text: "zqxedit the final score" });
    const text = (await sam("GET", `${S}/chat?${C}`)).text + (await sam("GET", `/api/sports/league/chat?${SPORT}&${C}`)).text;
    const now = await inChat();
    check(!now.includes(old) && !now.includes(before0) && !(await inRoom()).includes(early), "changed now, they wait as lines typed now would", now.length);
    const [{ episode }] = await q("SELECT episode FROM chat_messages WHERE id = $1", [on1]);
    check(episode === 1, "one that says it's on an episode stays on it", episode);
    check((text.match(/zqxedit/g) ?? []).length === 1, "and only that one's there", (text.match(/zqxedit/g) ?? []).length);
    // The same by the one Chat: on the show, to the couch while it waits for a show, to everybody, and on a sport.
    const said1 = await chat({ season, who: "riley", text: "ztold1 said at the start", on: 1, where: "show", at: lastYear });
    const couch1 = await chat({ season, who: "riley", text: "ztcouch1 to the couch, waiting for One", on: 1, where: "couch", at: lastYear });
    const all1 = await chat({ who: "riley", text: "ztall1 to the couch, for everybody", on: 0, where: "couch" });
    const early1 = await chat({ sport: true, event: GAME, who: "riley", text: "ztearly1 before it began", at: new Date(start - min(20)) });
    const sport1 = await chat({ sport: true, who: "jordan", text: "ztsport1 on no game" });
    const mine = [said1, couch1, all1, sport1];
    const inOne = async () => (await sam("GET", ONE)).json.items.filter((x) => x.kind === "line" && mine.includes(x.id)).map((x) => x.id);
    check((await inOne()).length === 4, "the one Chat: four old lines are sam's to read");
    const did = await Promise.all(mine.map((id) => (id === sport1 ? jordan : riley)("PATCH", `${ONE}/${id}`, { text: "zqxedit1 who went home on Five" })));
    check(did.every((r) => r.status === 200), "whoever said them changes them there, a sport's too", did.map((r) => r.status));
    const left = await inOne();
    check(left.length === 2 && left.includes(all1) && left.includes(sport1), "the two about a show wait as lines typed now would; one to everybody is still everybody's", left.length);
    check((await sam("PATCH", `${ONE}/${all1}`, { hold: null })).status === 403 && (await jordan("PATCH", `${ONE}/${couch1}`, { hold: null })).status >= 403, "nobody but its writer can show a line now");
    const wrote = (await riley("GET", ONE)).json.items.find((x) => x.id === couch1);
    check(wrote?.waits?.who.length >= 1 && !JSON.stringify(wrote.waits).match(/alex|casey/i), "it tells its writer who's still to read it, and never of alex or casey", wrote?.waits);
    check(!(await sam("GET", ONE)).json.items.some((x) => x.waits && x.userId !== users.sam), "and nobody else");
    check((await riley("PATCH", `${ONE}/${couch1}`, { hold: null })).status === 200 && (await inOne()).includes(couch1), "shown now by its writer, sam has it");
    check((await sam("POST", `${ONE}/${sport1}/react`, { emoji: "🔥" })).status === 200, "and one on a sport takes an emoji there");
    check((await riley("PATCH", `${ONE}/${early1}`, { text: "zqxedit1 the final score" })).status === 404, "a game's line is its thread's to change, not Chat's");
    await q("DELETE FROM chat_messages WHERE id = ANY($1::uuid[])", [[old, before0, early, on1, ...mine, early1]]);
  }

  console.log("\n-- the push --");
  const pushed = async (say) => {
    open.pushes.length = 0;
    const r = await say();
    if (r.status !== 200) throw new Error(`not said: ${r.status} ${r.text}`);
    await open.settled(1500);
    await q("DELETE FROM chat_messages WHERE id = $1", [r.json.message.id]);
    return open.pushes.filter((p) => p.endpoint.endsWith("/sam"));
  };
  const setting = (c) => q("UPDATE couch_members SET chat_notify = $3 WHERE couch_id = $1 AND user_id = $2", [couch, users.sam, c]);
  for (const [what, say] of [
    ["the episode's page's", async () => {
      const r = await riley("POST", `${S}/talk/5?${C}`, { text: "zqxpush the vote" });
      return { ...r, json: { message: r.json.line } };
    }],
    ["the couch's", () => riley("POST", ONE, { text: "zqxpush the vote", hold: season })],
    ["the show's", () => riley("POST", `${S}/chat?${C}`, { text: "zqxpush the vote" })],
    ["a held game's", () => riley("POST", `/api/sports/league/chat?${SPORT}&${C}`, { text: "zqxpush the score", event: GAME, eventAt: new Date(start).toISOString(), eventName: "Zetas at Omegas" })],
  ]) {
    await setting("quiet");
    check((await pushed(say)).length === 0, `${what} line, on Skip possible spoilers: nothing`);
    await setting("all");
    const got = await pushed(say);
    check(got.length === 1 && !JSON.stringify(got).includes("zqxpush") && /riley/i.test(got[0].body), `${what} line, on Every message: that riley wrote, never what`, got);
  }

  console.log("\n-- on a game, on their own clock --");
  {
    const at = async (ms) => (await sam("GET", `/api/sports/league/chat?${SPORT}&${C}&on=${GAME}&clock=${start + ms}`)).text;
    check(!out(await at(min(10))).length, "ten minutes in: nothing");
    check(out(await at(min(25))).join() === "zqxtwenty", "twenty-five in: what was said at twenty, by somebody else behind", out(await at(min(25))));
    await q("INSERT INTO sports_places (user_id, game_id, league, place, clock) VALUES ($1, $2, $3, $4, $5)", [users.sam, GAME, NBA, JSON.stringify({ wall: Date.now(), moment: start + min(25), words: null, mode: "synced", running: false }), JSON.stringify({ mode: "synced", at: start + min(25), wall: Date.now(), running: false })]);
    check(out((await sam("GET", `/api/sports/league/chat?${SPORT}&${C}`)).text).join() === "zqxtwenty", "and its Chat goes as far as the clock they left");
    await q("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, false) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = false", [users.sam]);
    check(!out((await sam("GET", `/api/sports/league/chat?${SPORT}&${C}`)).text).includes("zqxgame"), "though they don't hide scores");
    await q("DELETE FROM sports_places WHERE user_id = $1", [users.sam]);
    check(out((await sam("GET", `/api/sports/league/chat?${SPORT}&${C}`)).text).length === 3, "live and hiding nothing: all of it");
    await q("INSERT INTO sports_recordings (user_id, game_id, league) VALUES ($1, $2, $3)", [users.sam, GAME, NBA]);
    check(!out((await sam("GET", `/api/sports/league/chat?${SPORT}&${C}`)).text).length, "watching it as if live: none of it");
    await q("DELETE FROM sports_recordings WHERE user_id = $1", [users.sam]);
    await q("UPDATE user_settings SET hide_sports_scores = true WHERE user_id = $1", [users.sam]);
    await q("INSERT INTO sports_shown (user_id, league, event_id) VALUES ($1, $2, $3)", [users.sam, NBA, GAME]);
    check(out((await sam("GET", `/api/sports/league/chat?${SPORT}&${C}`)).text).length === 3, "its score shown: all of it");
    check((await sam("GET", `/api/sports/laps?${SPORT}&${C}&teams=`)).text.includes("zqxlap"), "and the lap");
    await q("DELETE FROM sports_shown WHERE user_id = $1", [users.sam]);
  }

  console.log("\n-- seen, and unseen again --");
  {
    const chatNow = async () => out((await sam("GET", `${S}/chat?${C}`)).text);
    check(!out((await sam("GET", `${S}/chat?${C}&unfold=5`)).text).length && (await sam("POST", `${S}/chat/${said.zqxchat}/react?${C}&unfold=5`, { emoji: "🔥" })).status === 404, "Show them anyway is gone: asking for it shows nothing, and an emoji finds nothing");
    const one = async (rest = "") => (await sam("GET", `${ONE}${rest}`)).json;
    await q("UPDATE show_follows SET seen_through = 5 WHERE user_id = $1 AND season_id = $2", [users.sam, season]);
    const seen = await chatNow();
    check(["zqxchat", "zqxgif", "zqxhides", "zqxshow", "zqxplace", "zqxto", "zqxguess", "zqxdates"].every((x) => seen.includes(x)), "Episode 5 seen: all of it in Chat", seen);
    check(!seen.includes("zqxsix") && !seen.includes("zqxalone"), "but the line on Episode 6, nor what riley said watching alone", seen);
    const here = (await sam("GET", `${S}/chat?${C}`)).json.messages.map((m) => m.id);
    check(!(await nights()).some((id) => here.includes(id)), "nor, on the page before this one, what was said in the watch along");
    for (const rest of ["", `?season=${season}`]) {
      const c = await one(rest);
      const card = c.items.find((x) => x.kind === "night" && x.seasonId === season && x.episode === 5);
      const last = (await q("SELECT max(created_at) AS at FROM chat_messages WHERE season_id = $1 AND couch_id = $2 AND episode = 5 AND said_in IN ('watch', 'note', 'episode')", [season, couch]))[0].at;
      check(card?.lines.length === 2 && card.who.includes(users.riley) && card.who.includes(users.alex) && Math.abs(Date.parse(card.at) - last.getTime()) < 1000, `the one Chat${rest ? ", on the show" : ""}: the night is one card, where the last of it was said`, card);
      const [{ n: total }] = await q("SELECT count(*)::int AS n FROM chat_messages WHERE season_id = $1 AND couch_id = $2 AND episode = 5 AND said_in IN ('watch', 'note', 'episode')", [season, couch]);
      check(card && card.more === total - card.lines.reduce((k, l) => k + 1 + Number(!!l.answer), 0), "with how many more there are", [card?.more, total]);
      check(!c.items.some((x) => x.kind === "held" && x.seasonId === season && x.episode === 5) && !JSON.stringify(c).includes("zqxsix"), "no row for it any more, and nothing of Six", c.items.filter((x) => x.kind === "held"));
      const ids = c.items.filter((x) => x.kind === "line").map((x) => x.id);
      check(ids.includes(said.zqxshow) && ids.includes(said.zqxdinner) === !rest && !(await nights()).some((id) => ids.includes(id)), "and what's only held to it is a line of its own, what's to the couch in the couch's alone", ids.length);
    }
    check((await sam("GET", `/api/couches/${couch}/hub`)).json.chatUnread === true, "Home's way in has its dot");
    check((await sam("POST", `${ONE}/read`, {})).status === 200 && (await one()).unread === false && !(await one()).shows.some((s) => s.unread), "looked at: no dot on any show, nor on the couch's own");
    check(!(await sam("GET", `/api/couches/${couch}/hub`)).json.chatUnread, "nor on Home");
    const page = async (as = sam) => as("GET", `${S}/talk/5?${C}`);
    const told = out((await page()).text);
    check(["zqxwatch", "zqxnote", "zqxwgif", "zqxearly", "zqxplace", "zqxto"].every((x) => told.includes(x)), "on the episode's page, all that was said on it, its watch along's too", told);
    check(!["zqxchat", "zqxshow", "zqxguess", "zqxsix", "zqxalone", "zqxcouch"].some((x) => told.includes(x)), "and none of what's only held to it, or said to riley's own self", told);
    const first = (await page()).json.lines.find((l) => l.id === said.zqxwatch);
    check(first?.at === min(41) && first.from === "watch", "a line at its minute", first);
    await q("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [users.riley, season]);
    const quiet = out((await page()).text);
    check(!quiet.includes("zqxwatch") && !quiet.includes("zqxnote") && quiet.includes("zqxplace"), "riley watching it privately: not what they said in the watch along, but what they said on the page", quiet);
    if (!quick) {
      const wide = app({ standIns: { "@/lib/game/said": path.join(__dirname, "stand-ins", "said-open.ts") } });
      check(out((await page(await wide.signIn("zt_nd_sam", PASSWORD))).text).includes("zqxwatch"), "(which a guard left open lets out)");
      await wide.close();
    }
    await q("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [users.riley, season]);
    check(out((await sam("GET", `/api/couches/${couch}/hub`)).text).includes("zqx") || out((await sam("GET", `/api/couches/${couch}/hub`)).text).length > 0, "and on Home");
    // Said on an episode, it's on Home as one: its place there is that episode's page, not the show's Chat.
    const onHome = async () => (await sam("GET", `/api/couches/${couch}/hub`)).json.talk;
    const [{ id: five }] = await q("INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, episode, said_in) VALUES ($1, $2, $3, 'riley', 'message', 'zqxfive on the page of Five', 5, 'episode') RETURNING id", [couch, season, users.riley]);
    const bit = (await onHome()).bits.find((x) => x.text?.startsWith("zqxfive"));
    check(bit?.on === 5 && bit.seasonId === season && bit.userId === users.riley, "a line said on an episode shows on Home as one, on Episode 5", bit);
    await q("UPDATE show_follows SET seen_through = 4 WHERE user_id = $1 AND season_id = $2", [users.sam, season]);
    const before = await onHome();
    check(!JSON.stringify(before).includes("zqxfive") && before.waiting.some((x) => x.userId === users.riley && x.seasonId === season && x.episode === 5), "and before Five it's only that riley's waits there", before.waiting);
    await q("UPDATE show_follows SET seen_through = 5 WHERE user_id = $1 AND season_id = $2", [users.sam, season]);
    await q("DELETE FROM chat_messages WHERE id = $1", [five]);
    await q("DELETE FROM couch_chat_reads WHERE user_id = $1", [users.sam]);
    check((await sam("GET", `${S}/chat/unread?${C}`)).json.unread > 0, "and the badge counts it");
    await q("UPDATE show_follows SET seen_through = 4 WHERE user_id = $1 AND season_id = $2", [users.sam, season]);
    check(!(await chatNow()).length, "marked unseen: gone again", await chatNow());
    check(!out(JSON.stringify(await one())).length && (await one()).items.some((x) => x.kind === "held" && x.episode === 5), "from the one Chat too, and its row is back");
    check(Object.keys((await page()).json).join() === "held" && !out((await page()).text).length, "from the episode's page too");
    const [now] = [(await sam("GET", `${S}/chat?${C}`)).json.messages.map((m) => m.id)];
    check(now.includes(now5), "but for what waits for nobody");
    check(!out((await sam("GET", `/api/couches/${couch}/hub`)).text).length, "from Home too");
  }

  if (!quick) {
    console.log("\n-- the guard left open: every one of those doors must let its word out, or this isn't looking --");
    const wide = app({ standIns: { "@/lib/game/said": path.join(__dirname, "stand-ins", "said-open.ts") } });
    const again = await wide.signIn("zt_nd_sam", PASSWORD);
    for (const d of doors.filter((x) => x[4])) {
      const r = await ask(again, d);
      for (const word of d[4].split(" ")) check(r.text.includes(word), `${d[0]}: ${word}`, { status: r.status, got: out(r.text) });
    }
    check((await again("PATCH", `${S}/chat/${said.zqxchat}?${C}`, { text: "zt" })).status !== 404, "an edit on a held line finds it");
    const say = await wide.signIn("zt_nd_riley", PASSWORD);
    await setting("all");
    const got = await pushed(() => say("POST", `${S}/chat?${C}`, { text: "zqxpush the vote" }));
    check(JSON.stringify(got).includes("zqxpush"), "the push carries the words", got);
    await wide.close();
  }
  await open.close();
})()
  .catch((e) => {
    console.error(e);
    failed++;
  })
  .finally(async () => {
    await unphone(pool).catch(() => {});
    if (!keep) await down(pool).catch((e) => console.error(e));
    await pool.end();
    console.log(failed ? `\n${failed} failed` : "\nEvery door holds.");
    process.exit(failed ? 1 : 0);
  });
