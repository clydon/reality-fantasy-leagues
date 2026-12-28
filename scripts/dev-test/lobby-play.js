// Dev-only: a show's public lobbies, walked into and played to the end by phones with no account, through the app's own routes with no server and no browser (docs/PLAN-lobbies.md; src/lib/server/show-lobbies.ts).
//
//   node scripts/dev-test/lobby-play.js [--play=survivor:48:3,the-challenge:40:6,the-traitors-2:3:5,hell-s-kitchen:25:3] [--only=play,private,seats,guest,others,story,share,keep,friends,live,night,lines] [--show] [--keep]
//
//   play      on each finished episode, every game on it: three phones join, pick, start and finish. What each got is held against THE SAME PICKS IN A REAL GAME made at Start a game and revealed (Pick 3 and
//             the Elimination pool), or against who the results say it was (What happens next?). A kind isn't open until this passes on three shows
//   private   nothing of anybody's picks, nor of what happened, before you've finished; never anybody's account, typed name, photo or email
//   seats     twelve at the same second fill one and open the next, bots step out one by one, a double tap is one seat, one comes back to their own, and somebody leaves
//   guest     what somebody who's only walked in can't do; what's counted apart; the admin's one quiet alert; cleared after thirty days, and never with somebody who came back in it
//   others    everybody who's here already: Home, a show's own page and their marks, the same before and after
//   story     "What happens next?" on a story, on Below Deck, and on an episode whose results never came: the app's own five; "What happened?" as they finish; their own word for them, three the same for everybody
//   share     twenty people in, over three lobbies: how many of them each did better than, by another count
//   keep      a guest's account made theirs: a username and a password on it, everything they'd played still there, and it signs in anywhere
//   friends   a private one: made and walked into by four letters with no account, by the names they give; no bots, in none of the public counts; twenty-five and no more; somebody taken out, and the letters new
//   live      an episode still to air: shut as it airs, and nothing said of how it went till it's in
//
//   night     how many comments an episode's night had, and one: asked of a stand-in Reddit as somebody opens it, after they're answered, once in two days, and never by the front page
//   lines     one of Reddit's lines taken down: off everybody's feed with one tap, five an episode from one person, only theirs past that; put back from the desk, it stays
//
// Needs .env.local's database to be one on this PC, with migrations 0546 to 0553 and at least one site admin (a copy of the real one: AUTH_DATABASE_URL=... node ...). It makes its own people (zt_lob_*) and whoever walks in,
// and takes them, their lobbies and their games out again as it ends. --show prints an episode's read and a finished lobby. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
process.env.NEW_ACCOUNT_SETTLE_MS = "50";
process.env.NEW_ACCOUNT_WHERE_MS = "50";
process.env.ARRIVALS_GROW_MS = "50";
const crypto = require("crypto");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => process.argv.includes(`--${k}`);
const only = arg("only", "play,private,seats,guest,others,story,share,keep,friends,live,night,lines").split(",");
const EPISODES = arg("play", "survivor:48:3,the-challenge:40:6,the-traitors-2:3:5,hell-s-kitchen:25:3").split(",").map((x) => ((p) => ({ slug: p[0], number: p[1], n: Number(p[2]) }))(x.split(":")));
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
let bad = 0;
const say = (ok, what, detail) => (ok || bad++, log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || detail === undefined ? "" : `  ${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 600)}`}`), ok);

const KINDS = ["few", "pot", "see"];
const Gallery = require("../../src/lib/game/start-gallery/index.js");
const base = (id) => ((b) => (Array.isArray(b) ? b : b.bases).find((x) => x.id === id).spec)(require("../../src/lib/game/start-gallery/bases.json"));
const cents = (n) => Math.round(n * 100) / 100;

(async () => {
  const app = require("./in-process.js").app({ whole: true });
  const { pool } = app.load("src/lib/server/pool.ts");
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const { forgetPages } = app.load("src/lib/server/show-lobbies.ts");
  const { forgetBoards } = app.load("src/lib/server/lobby-board.ts");
  const t0 = (await q("SELECT now() AS t"))[0].t;
  const down = async () => {
    await q("DELETE FROM leagues WHERE created_by LIKE 'zt\\_lob\\_%'");
    await q("DELETE FROM couches WHERE created_by LIKE 'zt\\_lob\\_%'");
    await q("DELETE FROM lobbies WHERE made_at >= $1", [t0]);
    await q("DELETE FROM lobby_asks WHERE made_at >= $1", [t0]);
    await q("DELETE FROM lines_down WHERE at >= $1", [t0]);
    await q("DELETE FROM lobby_says WHERE said_at >= $1", [t0]);
    await q("DELETE FROM lobby_settled WHERE settled_at >= $1", [t0]);
    await q("DELETE FROM reddit_threads WHERE id IN ('ztlines', 'ztnight')");
    await q("DELETE FROM lobby_nights WHERE looked_at >= $1 OR line->>'text' LIKE 'That boat%'", [t0]);
    await q(`DELETE FROM "user" WHERE id LIKE 'zt\\_lob\\_%' OR id IN (SELECT user_id FROM new_accounts WHERE way = 'lobby' AND made_at >= $1)`, [t0]);
    await q("DELETE FROM push_subscriptions WHERE endpoint LIKE 'https://push.zt.invalid/%'");
  };

  let phones = 0;
  let reddit = "http://127.0.0.1:59999";
  /** A phone nobody's signed in on, somewhere of its own: `ask(method, path, body)`; it keeps the cookies it's given. */
  const phone = (at) => {
    const p = { cookie: "", once: crypto.randomBytes(18).toString("hex"), from: at ?? `10.9.${Math.floor(++phones / 250)}.${phones % 250}` };
    p.ask = async (method, path, body) => {
      // (Nobody's real Reddit: a stand-in nobody's behind, or the check's own.)
      const r = await app.ask(method, path, body, { "x-gys-once": p.once, "x-gys-reddit": reddit, "x-forwarded-for": p.from, ...(p.cookie ? { cookie: p.cookie } : {}) });
      const set = r.headers.getSetCookie().map((c) => c.split(";")[0]);
      if (set.length) p.cookie = set.join("; ");
      return r;
    };
    p.join = (season, episode, kind, more = {}) => p.ask("POST", "/api/lobbies/join", { season, episode, kind, ...more });
    return p;
  };
  const whoIs = async (p) => (await q(`SELECT "userId" AS id FROM session WHERE token = $1`, [decodeURIComponent(/session_token=([^;]+)/.exec(p.cookie)?.[1] ?? "").split(".")[0]]))[0]?.id;
  /** Somebody with an account of their own, signed in. */
  const account = async (id, name) => {
    await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", approved, "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, true, now(), now()) ON CONFLICT DO NOTHING`, [id, name]);
    await q(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $1, 'credential', $1, 'x', now(), now()) ON CONFLICT DO NOTHING`, [id]);
    return signedIn(id);
  };
  const signedIn = async (id) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now() - interval '1 hour', now())`, [`zt_lob_${crypto.randomUUID()}`, token, id]);
    const p = phone();
    p.cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
    p.id = id;
    return p;
  };
  const botAsked = async () => (await q("SELECT count(*)::int AS n FROM ai_usage"))[0].n;
  const seasonOf = async (slug, number) => (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number::text = $2", [slug, String(number)]))[0]?.id;
  /** Who the results say went home that night, by their row in the cast: not somebody they had going the week before too, unless they'd come back. */
  const wentHome = async (season, n) =>
    (await q(`SELECT DISTINCT c.id FROM season_decisions d JOIN season_cast c ON c.season_id = d.season_id AND c.name = COALESCE(d.applied->>'castawayName', d.castaway_name) WHERE d.season_id = $1 AND d.episode_number = $2 AND d.kind = 'elimination' AND d.status = 'accepted'
        AND NOT EXISTS (SELECT 1 FROM season_decisions b WHERE b.season_id = d.season_id AND b.kind = 'elimination' AND b.status = 'accepted' AND b.castaway_name = d.castaway_name AND b.episode_number < d.episode_number
          AND NOT EXISTS (SELECT 1 FROM season_decisions r WHERE r.season_id = d.season_id AND r.status = 'accepted' AND r.kind = 'event' AND r.castaway_name = d.castaway_name AND r.event_type ILIKE '%return%' AND r.episode_number BETWEEN b.episode_number AND d.episode_number))`, [season, n])).map((r) => r.id);
  /** Three different picks from what there is, so that somebody's right and somebody isn't. */
  const picksFor = (l, i, home) => {
    const at = (k) => l.people[(i * 5 + k * 3) % l.people.length].id;
    if (l.kind === "few") return { people: [...new Set([0, 1, 2, 3, 4, 5, 6, 7].map(at))].slice(0, 3) };
    if (l.kind === "pot") return { people: [i < 2 && home[0] ? home[0] : l.people.find((p) => !home.includes(p.id)).id] };
    return { answers: Object.fromEntries(l.asks.map((a, k) => [a.id, a.choices[(i + k) % a.choices.length].key])) };
  };
  /** The same picks in a real game of it, one episode long at its own pace: what its table gives them. */
  const reallyGot = async (me, season, n, kind, picks) => {
    const names = (await q("SELECT id, name FROM season_cast WHERE id = ANY($1::uuid[])", [picks.people])).reduce((m, r) => m.set(r.id, r.name), new Map());
    const people = picks.people.map((id) => names.get(id));
    // As Start a game itself makes it on this season: from the page it works out its games on.
    const page = (await me.ask("GET", `/api/seasons/${season}/start?wizard=1&start=${n}`)).json;
    if (!page?.wizard) return { error: `Start a game: ${page?.blocked ?? page?.error ?? "no page"}` };
    const spec = { spec: 1, ...Gallery.baseSpec(Gallery.BASES.find((b) => b.id === kind), { from: n, to: n }, { ...Gallery.pageFacts(page.wizard.page, { show: page.label }), ownPace: page.ownPace }) };
    const made = await me.ask("POST", `/api/seasons/${season}/start`, { spec, tell: false, another: true, first: kind === "few" ? { people } : { answers: { [spec.ask[0].id]: people[0] } } });
    if (made.status !== 200) return { error: `${made.status} ${made.text.slice(0, 200)}` };
    for (let e = (await q("SELECT seen_through AS s FROM show_follows WHERE user_id = $1 AND season_id = $2", [me.id, season]))[0].s + 1; e <= n; e++) {
      const r = await me.ask("POST", `/api/seasons/${season}/reveal`, { episode: e });
      if (r.status !== 200) return { error: `its reveal: ${r.status} ${r.text.slice(0, 200)}` };
    }
    const g = (await me.ask("GET", `/api/seasons/${season}/games?only=${made.json.leagueId}`)).json.games?.[0];
    await q("DELETE FROM leagues WHERE id = $1", [made.json.leagueId]);
    return g ? { total: g.you.total } : { error: "no page" };
  };

  try {
    await down();
    const sam = await account("zt_lob_sam", "Sam Knows Who Won");
    const [first] = EPISODES;
    const S1 = await seasonOf(first.slug, first.number);

    // ---------- played to the end ----------
    if (only.includes("play"))
      for (const { slug, number, n } of EPISODES) {
        const season = await seasonOf(slug, number);
        const at = `${slug} ${number}, Episode ${n}`;
        if (!season) {
          say(false, `${at}: isn't here`);
          continue;
        }
        const home = await wentHome(season, n);
        const page = await phone().ask("GET", `/api/lobbies?show=${slug}&number=${number}&episode=${n}`);
        if (!say(page.status === 200, `${at}: its page`, page.text)) continue;
        if (has("show")) log(JSON.stringify({ ...page.json, episodes: `${page.json.episodes.length} of them`, lobbies: page.json.lobbies.map((l) => ({ ...l, who: l.who.length ? [l.who[0], `and ${l.who.length - 1} more`] : [] })) }, null, 1));
        const open = page.json.lobbies.filter((l) => l.open === true).map((l) => l.kind);
        log(`      open: ${open.join(", ")}`);
        say(open[0] === "watch" && (!open.includes("see") || open[1] === "see") && page.json.lobbies.findIndex((l) => l.open !== true) >= open.length, `${at}: the watch along first, and what's to come after everything that's open`, page.json.lobbies.map((l) => l.kind));
        for (const kind of KINDS.filter((k) => open.includes(k))) {
          const three = [phone(), phone(), phone()];
          const ids = [];
          let lobby = null;
          for (const [i, p] of three.entries()) {
            const j = await p.join(season, n, kind);
            if (j.status !== 200) say(false, `${at}, ${kind}: phone ${i + 1} joins`, j.text);
            ids.push(j.json.lobby);
            lobby = (await p.ask("GET", `/api/lobbies/${j.json.lobby}`)).json;
            const picks = picksFor(lobby, i, home);
            p.picks = picks;
            const r = await p.ask("POST", `/api/lobbies/${j.json.lobby}`, { do: "pick", picks });
            if (r.status !== 200) say(false, `${at}, ${kind}: phone ${i + 1} picks`, r.text);
          }
          say(new Set(ids).size === 1 && lobby.seats.people === 3 && lobby.seats.bots === 2, `${at}, ${kind}: three phones in the one lobby, and two bots left`, [ids, lobby.seats]);
          for (const p of three) await p.ask("POST", `/api/lobbies/${ids[0]}`, { do: "start" });
          const late = await three[0].ask("POST", `/api/lobbies/${ids[0]}`, { do: "pick", picks: three[1].picks });
          say(late.status === 409 && late.json.why === "closed", `${at}, ${kind}: started, a pick's too late`, late.text);
          for (const p of three) p.end = (await p.ask("POST", `/api/lobbies/${ids[0]}`, { do: "done" })).json;
          // Whoever finished first looks again: everybody's in by now.
          for (const p of three) p.end = (await p.ask("GET", `/api/lobbies/${ids[0]}`)).json;
          const end = three[0].end;
          if (has("show")) log(JSON.stringify({ ...end, people: `${end.people.length} of them`, season: end.season.name, who: end.who.slice(0, 3) }, null, 1));
          say(end.results && end.results.of === 5 && end.results.toCome === 0, `${at}, ${kind}: how it went is there as they finish, of all five`, end.results);
          const table = JSON.stringify(three.map((p) => p.end.who.map((w) => [w.seat, w.points, w.place])));
          say(new Set(JSON.parse(table).map((t) => JSON.stringify(t))).size === 1, `${at}, ${kind}: everybody's table is the same`);
          const ranked = end.who.map((w) => w.points);
          say(ranked.every((x, i) => i === 0 || x <= ranked[i - 1]) && end.who.every((w) => w.place === 1 + end.who.filter((x) => x.points > w.points).length), `${at}, ${kind}: best first, and the same place for the same points`, end.who.map((w) => [w.points, w.place]));
          if (kind === "few") {
            for (const [i, p] of three.entries()) {
              const real = await reallyGot(await account(`zt_lob_real${i}`, `Real ${i}`), season, n, kind, p.picks);
              say(real.total === p.end.results.points, `${at}, ${kind}: phone ${i + 1}'s ${p.end.results.points} points are what the same three get in a real game`, real);
            }
            say(end.results.yours.every((y) => y.did.length > 0 || y.points === 0) || slug.startsWith("the-traitors"), `${at}, ${kind}: each of theirs says what for`, end.results.yours);
          }
          if (kind === "pot") {
            const right = end.who.filter((w) => home.includes(w.picks.people[0]));
            const share = right.length ? cents(10 / right.length) : 0;
            say(end.who.every((w) => w.points === (right.includes(w) ? share : 0)), `${at}, ${kind}: ${right.length} right, and they share the ten (${share} each)`, end.who.map((w) => [w.points, right.includes(w)]));
            const real = await reallyGot(await account("zt_lob_real0", "Real 0"), season, n, kind, three[0].picks);
            say(home.length ? real.total === 10 : real.total === 0, `${at}, ${kind}: the same pick, alone in a real game, has all ten`, real);
          }
          if (kind === "see") {
            const open = end.results.say.length;
            if (open) log(`      What happens next?: the app's own five here, ${open} of them for whoever watched (--only=story)`);
            else say(end.asks.every((a) => Array.isArray(end.results.right[a.id]) && end.results.by[a.id] === "results"), `${at}, ${kind}: all ${end.asks.length} questions answered by the results, with nobody asked`, [end.asks.map((a) => a.id), end.results.right]);
            const out = end.asks.filter((a) => a.question === "Who goes home?" && end.results.by[a.id]);
            say(out.every((a) => JSON.stringify([...end.results.right[a.id]].sort()) === JSON.stringify([...home].sort())), `${at}, ${kind}: who went home is who the results say`, end.results.right);
            const own = three.map((p) => p.end.results.points === p.end.asks.reduce((s, a) => s + ((p.end.results.right[a.id] ?? []).includes(p.picks.answers[a.id]) ? a.points : 0), 0));
            say(own.every(Boolean), `${at}, ${kind}: each has what their right ones are worth`, three.map((p) => p.end.results.points));
          }
        }
      }

    // ---------- nothing told ----------
    if (only.includes("private")) {
      forgetPages();
      const n = first.n;
      const home = await wentHome(S1, n);
      for (const kind of KINDS) {
        const [a, b] = [phone(), phone()];
        const j = await a.join(S1, n, kind);
        await b.join(S1, n, kind);
        // (Somebody else each time: once they've finished one, the episode's other games are closed to them.)
        const sam = await account(`zt_lob_sam_${kind}`, "Sam Knows Who Won");
        await sam.join(S1, n, kind);
        const L = `/api/lobbies/${j.json.lobby}`;
        const look = (await a.ask("GET", L)).json;
        const empty = (await phone().ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).text;
        for (const [i, p] of [a, b, sam].entries()) await p.ask("POST", L, { do: "pick", picks: picksFor(look, i === 0 ? 2 : 0, home) });
        await b.ask("POST", L, { do: "done" });
        await sam.ask("POST", L, { do: "done" });
        forgetPages();
        const mine = await a.ask("GET", L);
        const others = mine.json.who.filter((w) => !w.you);
        say(mine.json.results === null && others.every((w) => !("picks" in w) && !("points" in w) && !("place" in w)), `${kind}: two have finished, and somebody who hasn't is told no pick, no points and no place`, others);
        say(others.every((w) => Object.keys(w).every((k) => ["seat", "name", "colour", "face", "bot", "picked", "in"].includes(k))), `${kind}: of anybody else, only that they've picked, and are in`, others.map((w) => Object.keys(w)));
        const saysOut = ["out", "right", "eliminat", "results\":{"].filter((w) => mine.text.replace(/"right":\s*\{\}/g, "").includes(`"${w}`));
        say(!saysOut.length, `${kind}: not a word of what happened`, saysOut);
        const page = (await phone().ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).text;
        const strip = (t) => JSON.stringify(JSON.parse(t).lobbies.map(({ who, seats, playing, watch, you, ...l }) => l)); // eslint-disable-line @typescript-eslint/no-unused-vars
        say(strip(page) === strip(empty), `${kind}: the page reads the same however they picked and whoever's finished, but for how many`);
        const accounts = await Promise.all([whoIs(b), sam.id]);
        const names = await q(`SELECT id, name, username, email FROM "user" WHERE id = ANY($1)`, [accounts]);
        const told = [mine.text, page, (await b.ask("GET", L)).text, (await b.ask("GET", "/api/lobbies?mine=1")).text];
        const leaks = names.flatMap((u) => [u.id, u.username, u.email, u.id === sam.id ? u.name : null].filter(Boolean)).filter((x) => told.some((t) => t.includes(x)));
        say(!leaks.length, `${kind}: nobody's account, username, email or typed name is in any of it`, leaks);
        const photos = told.some((t) => /\/api\/people\//.test(t));
        say(!photos, `${kind}: nor a picture of theirs`);
        const stranger = await phone().ask("GET", L);
        const elsewhere = await (await account("zt_lob_rose", "Rose")).ask("GET", L);
        say(stranger.status === 401 && elsewhere.status === 404, `${kind}: a lobby's nobody's to read but those in it`, [stranger.status, elsewhere.status]);
      }
    }

    // ---------- seats ----------
    if (only.includes("seats")) {
      const n = first.n + 1;
      const twelve = Array.from({ length: 12 }, () => phone());
      const joined = await Promise.all(twelve.map((p) => p.join(S1, n, "few")));
      const by = new Map();
      joined.forEach((j) => by.set(j.json.lobby, (by.get(j.json.lobby) ?? 0) + 1));
      say(joined.every((j) => j.status === 200) && [...by.values()].sort((a, b) => b - a).join() === "10,2", "twelve at the same second: ten in one, two in the next", [joined.map((j) => j.status), [...by.values()]]);
      const [full] = [...by].find(([, c]) => c === 10);
      const one = twelve[joined.findIndex((j) => j.json.lobby === full)];
      const l = (await one.ask("GET", `/api/lobbies/${full}`)).json;
      say(l.seats.bots === 0 && l.who.length === 10 && new Set(l.who.map((w) => w.name)).size === 10, "full: no bots, and no two go by the same name", l.who.map((w) => w.name));
      forgetPages();
      const tile = (await phone().ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.lobbies.find((x) => x.kind === "few");
      say(tile.playing === 12 && tile.count === 12 && tile.seats.people === 2 && tile.seats.bots === 2 && tile.who.length === 4, "the page: twelve playing, and whoever's next would be with two people and two bots", tile);
      // The same tap twice, its first answer still on its way.
      const twice = phone();
      const two = await Promise.all([twice.join(S1, n, "pot"), twice.join(S1, n, "pot"), twice.join(S1, n, "pot")]);
      const seats = await q("SELECT count(*)::int AS n, count(DISTINCT user_id)::int AS who FROM lobby_seats WHERE lobby_id = $1", [two[0].json.lobby]);
      say(new Set(two.map((j) => j.json.lobby)).size === 1 && seats[0].n === 1, "three taps at once with no account: one account, one seat", [two.map((j) => j.json), seats]);
      const again = await twice.join(S1, n, "pot");
      say(again.json.already === true && again.json.lobby === two[0].json.lobby && again.json.made === false, "back again: their own seat", again.json);
      const mine = (await twice.ask("GET", "/api/lobbies?mine=1")).json.lobbies;
      say(mine.length === 1 && mine[0].at === "pick", "and it's on their list, with a pick to make", mine);
      const yours = (await twice.ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.lobbies.find((x) => x.kind === "pot").yours;
      say(yours === two[0].json.lobby, "the page says it's theirs");
      const left = await twice.ask("POST", `/api/lobbies/${two[0].json.lobby}`, { do: "leave" });
      say(left.json.left === true && (await twice.ask("GET", `/api/lobbies/${two[0].json.lobby}`)).status === 404, "leaving gives the seat up");
      const dealt = phone();
      forgetPages();
      const would = (await dealt.ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.lobbies.find((x) => x.kind === "few").you;
      const dj = await dealt.join(S1, n, "few");
      const is = (await dealt.ask("GET", `/api/lobbies/${dj.json.lobby}`)).json.who.find((x) => x.you);
      say(would && is.name === would.name && is.colour === would.colour && is.face === would.face, "who they were told they'd be is who they are", [would, is]);
      const next = (await dealt.ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.lobbies.find((x) => x.kind === "see").you;
      say(next.name === is.name && next.face === is.face, "and who they'd be in the next one", next);
      const nameless = phone();
      nameless.once = "x";
      say((await nameless.join(S1, n, "few")).status === 400, "with no account, a tap says which it is");
      const none = await phone().join(S1, 99, "few");
      say(none.status === 404 && !(await q("SELECT 1 FROM new_accounts WHERE way = 'lobby' AND made_at > now() - interval '1 second' AND user_id NOT IN (SELECT user_id FROM lobby_seats) AND user_id <> $1", [await whoIs(twice)])).length, "an episode that isn't there: a no, and no account made for it", none.text);
      const w = phone();
      const watch = await w.join(S1, n, "watch");
      say(watch.status === 200 && /page=watch&ep=/.test(watch.json.go), "a watch along: a seat, and on to it", watch.json);
      const wr = await w.ask("GET", `/api/seasons/${S1}/watch/${n}?at=0&open=1`);
      say(wr.status === 200, "which they may open", wr.text);
      const beat = await w.ask("POST", `/api/lobbies/${watch.json.lobby}`, { do: "here" });
      say(beat.json.here === 1, "and say they're there", beat.text);
      forgetPages();
      const wt = (await phone().ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.lobbies.find((x) => x.kind === "watch");
      say(wt.watch.here === 1 && wt.watch.before >= 12, "and they're here now, with everybody else on the episode before them", wt.watch);
    }

    // ---------- said once ----------
    if (only.includes("seats")) {
      const n = first.n;
      const p = phone();
      const pot = await p.join(S1, n, "pot");
      const see = await p.join(S1, n, "see");
      const [P, S] = [`/api/lobbies/${pot.json.lobby}`, `/api/lobbies/${see.json.lobby}`];
      const l = (await p.ask("GET", S)).json;
      const qn = l.asks.find((a) => a.question === "Who goes home?");
      if (!qn) say(false, `${first.slug} ${first.number}, Episode ${n} doesn't ask who goes home: play one that does first`);
      else {
        const [a, b] = l.people;
        await p.ask("POST", P, { do: "pick", picks: { people: [a.id] } });
        const s = (await p.ask("GET", S)).json;
        say(s.you.picks?.answers?.[qn.id] === a.id && s.who.find((w) => w.you).picked === false, "who goes home, said in the pool, is filled in in What happens next?, which isn't picked yet for that", s.you);
        const rest = Object.fromEntries(l.asks.map((x) => [x.id, x.id === qn.id ? b.id : x.choices[0].key]));
        await p.ask("POST", S, { do: "pick", picks: { answers: rest } });
        const both = [(await p.ask("GET", P)).json.you.picks.people[0], (await p.ask("GET", S)).json.you.picks.answers[qn.id]];
        say(both[0] === a.id && both[1] === b.id, "theirs to change there, and what they'd said in the first stays", both);
        const r = phone();
        const rs = await r.join(S1, n, "see");
        await r.ask("POST", `/api/lobbies/${rs.json.lobby}`, { do: "pick", picks: { answers: rest } });
        const rp = await r.join(S1, n, "pot");
        const rr = (await r.ask("GET", `/api/lobbies/${rp.json.lobby}`)).json;
        say(rr.you.picks?.people?.[0] === b.id && rr.you.open, "and the other way about, as they join", rr.you);
        await r.ask("POST", `/api/lobbies/${rp.json.lobby}`, { do: "here" });
        await p.ask("POST", P, { do: "here" });
        await p.ask("POST", S, { do: "here" });
        forgetPages();
        const w = (await phone().ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.lobbies.find((x) => x.kind === "watch");
        say(w.watch.here === 2 && w.count === 2, "one watch along for the episode: two people here, by three lobbies", w.watch);
      }
    }

    // ---------- a guest ----------
    if (only.includes("guest")) {
      const g = phone();
      const j = await g.join(S1, first.n, "few");
      const id = await whoIs(g);
      const tries = [
        ["add a show", "POST", "/api/me/shows", { name: "Zt Anything" }],
        ["make a couch", "POST", "/api/couches", { name: "Zt couch" }],
        ["start a game", "POST", `/api/seasons/${S1}/start`, { spec: { spec: 1, ...base("few"), span: { from: 1, to: 1 } } }],
        ["ask our AI for a game", "POST", `/api/seasons/${S1}/ask`, { text: "anything" }],
        ["ask for results", "POST", `/api/seasons/${S1}/backstage/ask`, { episode: 1 }],
        ["reveal a season", "POST", `/api/seasons/${S1}/reveal`, { episode: 1 }],
      ];
      for (const [what, method, path, body] of tries) {
        const r = await g.ask(method, path, body);
        say(r.status === 403 && r.json.why === "account", `a guest can't ${what}`, `${r.status} ${r.text}`);
      }
      const other = (await q(`SELECT id FROM "user" WHERE role = 'admin' LIMIT 1`))[0].id;
      const page = await g.ask("GET", `/api/couches/${crypto.randomUUID()}/people`).catch(() => ({ status: 404 }));
      say([403, 404, 405].includes(page.status), "nor read a couch's people", page.status);
      const pic = await g.ask("GET", `/api/people/${other}/picture`);
      say(pic.status !== 200, "nor somebody's picture", pic.status);
      const { openNow } = app.load("src/lib/server/sign-ups.ts");
      const { mayMakeOne } = app.load("src/lib/server/sign-ups.ts");
      const crowd = "10.77.0.1";
      let made = 0;
      for (let i = 0; i < 12; i++) made += (await phone(crowd).join(S1, first.n + 2, "few")).status === 200 ? 1 : 0;
      say(made === 10 && mayMakeOne(crowd) === null, "ten guests an hour from one connection, and it can still make as many accounts of its own", made);
      await q(`INSERT INTO "user" (id, name, username, email, "emailVerified", "createdAt", "updatedAt") SELECT 'zt_lob_g' || i, 'Quick Zt', 'zt_lob_g' || i, 'zt_lob_g' || i || '@example.com', false, now(), now() FROM generate_series(1, 120) i`);
      await q("INSERT INTO new_accounts (user_id, way, told_at) SELECT 'zt_lob_g' || i, 'lobby', now() FROM generate_series(1, 120) i");
      const mode = (await q("SELECT value FROM app_settings WHERE key = 'signups'"))[0]?.value;
      say((await openNow()) === (mode === undefined || mode === "open"), "a hundred and twenty guests today, and somebody who's come to stay is still let straight in", mode);
      const { mailNewAccounts } = app.load("src/lib/server/new-accounts.ts");
      say((await q("SELECT count(*)::int AS n FROM new_accounts WHERE way = 'lobby' AND mailed_at IS NOT NULL"))[0].n === 0 && typeof mailNewAccounts === "function", "no email says a word of them");
      // The admin's phone: once, and without a sound.
      await require("./in-process.js").phone(pool, other, "zt-admin");
      app.pushes.length = 0;
      const { newHere } = app.load("src/lib/server/visits.ts");
      newHere({ userId: id, name: "Quick Rose", at: Date.now(), waiting: false, way: "lobby" });
      await app.settled(1500);
      const told = app.pushes.filter((p) => p.endpoint.includes("zt-admin"));
      const last = told.at(-1);
      say(told.length > 0 && told.every((p) => p.quiet === true) && /new here|new people in public lobbies/.test(last.title) && new Set(told.map((p) => p.tag)).size === 1, "somebody new is said with no sound, all of them in the one notice", told.length ? last : "nothing was sent (is Somebody's here on for that admin?)");
      const { came } = app.load("src/lib/server/visits.ts");
      app.pushes.length = 0;
      came({ userId: id, sessionId: "zt", signedInAt: Date.now() - 86_400_000 }, Date.now() - 7_200_000, false);
      await app.settled(3500);
      say(!app.pushes.length, "and never again, however often they're back", app.pushes);
      // Thirty days on.
      const { pruneLobbies } = app.load("src/lib/server/guests.ts");
      const stay = phone();
      const s = await stay.join(S1, first.n + 3, "pot");
      const back = phone();
      const b = await back.join(S1, first.n + 3, "few");
      const goes = phone();
      const gj = await goes.join(S1, first.n + 3, "few");
      const old = [await whoIs(stay), await whoIs(goes), id];
      await q(`UPDATE "user" SET "createdAt" = now() - interval '40 days' WHERE id = ANY($1)`, [old]);
      await q("UPDATE user_last_seen SET last_seen_at = now() - interval '40 days' WHERE user_id = ANY($1)", [old]);
      await q(`UPDATE session SET "updatedAt" = now() - interval '40 days' WHERE "userId" = ANY($1)`, [old]);
      await q("UPDATE lobbies SET made_at = now() - interval '40 days' WHERE id = ANY($1::uuid[])", [[s.json.lobby, b.json.lobby]]);
      const gone = await pruneLobbies();
      const left = (await q("SELECT id FROM lobbies WHERE id = ANY($1::uuid[])", [[s.json.lobby, b.json.lobby, j.json.lobby]])).map((r) => r.id);
      const still = (await q(`SELECT id FROM "user" WHERE id = ANY($1)`, [old])).map((r) => r.id);
      say(!left.includes(s.json.lobby) && left.includes(b.json.lobby) && b.json.lobby === gj.json.lobby, "thirty days on: one nobody came back to goes, one somebody did stays", gone);
      say(!still.includes(old[0]) && still.includes(old[1]) && still.includes(old[2]), "and so does its guest; one with a seat in a lobby that's kept stays in it", still);
      // It's theirs from the moment it has a password.
      await q(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ('zt_lob_acc', $1, 'credential', $1, 'x', now(), now())`, [await whoIs(back)]);
      const now = await back.ask("POST", "/api/me/shows", {});
      say(now.json?.why !== "account", "with a password it's an account like any other", now.text);
      const kept = (await back.ask("GET", "/api/lobbies?mine=1")).json.lobbies;
      say(kept.length === 1, "and the seat's still theirs", kept);
    }

    // ---------- everybody else ----------
    if (only.includes("others")) {
      const people = await q(`SELECT u.id, (SELECT f.season_id FROM show_follows f WHERE f.user_id = u.id AND f.following ORDER BY f.updated_at DESC LIMIT 1) AS season FROM "user" u WHERE EXISTS (SELECT 1 FROM league_memberships m WHERE m.user_id = u.id) AND u.id NOT LIKE 'zt%' ORDER BY u."createdAt" LIMIT 3`);
      const marks = () => q("SELECT user_id, season_id, seen_through, following, updated_at FROM show_follows WHERE user_id = ANY($1) ORDER BY 1, 2", [people.map((p) => p.id)]);
      const read = async () => {
        const out = [];
        for (const p of people) {
          const me = await signedIn(p.id);
          for (const path of ["/api/me/home", ...(p.season ? [`/api/seasons/${p.season}/space`, `/api/seasons/${p.season}/games`] : [])]) out.push(`${path} ${(await me.ask("GET", path)).text}`);
        }
        return out;
      };
      const same = (t) => t.replace(/"(now|at|asOf|lastSeenAt|checkedAt|since)":("[^"]*"|\d+)/g, '"$1":0');
      const before = await read();
      const again = await read();
      const wasMarks = JSON.stringify(await marks());
      for (const p of people) {
        if (!p.season) continue;
        const page = (await phone().ask("GET", `/api/lobbies?season=${p.season}`)).json;
        for (const l of page?.lobbies ?? []) if (l.open === true && l.kind !== "own") for (let i = 0; i < 3; i++) await phone().join(p.season, page.episode.n, l.kind);
      }
      const after = await read();
      // (What isn't the same twice running with nothing happening in between says nothing about lobbies.)
      const steady = before.map((x, i) => same(x) === same(again[i]));
      say(steady.filter(Boolean).length > 0 && after.every((x, i) => !steady[i] || same(x) === same(before[i])), `strangers in lobbies on their shows, and Home and the show's page are the same for ${people.length} people who are here (${steady.filter(Boolean).length} of ${steady.length} reads compared)`, after.findIndex((x, i) => steady[i] && same(x) !== same(before[i])));
      say(JSON.stringify(await marks()) === wasMarks, "and where they are on every show");
      const lists = await q("SELECT (SELECT count(*)::int FROM leagues WHERE created_at >= $1) AS leagues, (SELECT count(*)::int FROM league_memberships WHERE created_at >= $1) AS seats, (SELECT count(*)::int FROM chat_messages WHERE created_at >= $1) AS said", [t0]);
      say(lists[0].leagues === 0 && lists[0].seats === 0, "a lobby is no game of anybody's: nothing in what Home, the desk, the sync and the pushes walk", lists[0]);
      // Somebody who plays the season on a couch joins a lobby on it: their mark stays their game's.
      const plays = (await q(`SELECT m.user_id AS id, f.season_id AS season, f.seen_through AS seen, ss.episode_count AS eps FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL JOIN shows s ON s.slug = l.settings->>'showId' AND s.kind = 'competition' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        JOIN show_follows f ON f.user_id = m.user_id AND f.season_id = ss.id WHERE f.seen_through BETWEEN 1 AND ss.episode_count - 2 LIMIT 1`))[0];
      if (plays) {
        const me = await signedIn(plays.id);
        const far = await me.join(plays.season, plays.seen + 2, "few");
        say(far.status === 409 && far.json.why === "ahead" && far.json.may === false && far.json.at === plays.seen + 1, "somebody with a game of their own on it, further back: told so, and not let past it", far.text);
        const next = await me.join(plays.season, plays.seen + 1, "few");
        if (next.status === 200) {
          await me.ask("POST", `/api/lobbies/${next.json.lobby}`, { do: "done" });
          const now = (await q("SELECT seen_through AS s FROM show_follows WHERE user_id = $1 AND season_id = $2", [plays.id, plays.season]))[0].s;
          say(now === plays.seen, "and finishing a lobby leaves where they are to their own game", [now, plays.seen]);
          await q("DELETE FROM lobby_seats WHERE user_id = $1", [plays.id]);
        }
      }
    }

    // ---------- on any show ----------
    if (only.includes("story"))
      for (const [slug, number, n] of [["harry-potter", 1, 1], ["below-deck", 13, 4], ["the-challenge", 40, 19], ["the-amazing-race", 39, 3], ["below-deck", 13, null]]) {
        const season = await seasonOf(slug, number);
        const page = (await phone().ask("GET", `/api/lobbies?season=${season}${n ? `&episode=${n}` : ""}`)).json;
        const at = `${slug} ${number}, Episode ${page.episode.n} (${page.episode.state})`;
        const tile = page.lobbies[1];
        if (!say(tile.kind === "see" && tile.open === true && tile.line === "A few quick guesses", `${at}: What happens next? is there, second to the watch along`, tile)) continue;
        const ps = Array.from({ length: 5 }, () => phone());
        const bot = await botAsked();
        for (const [i, p] of ps.entries()) {
          const j = await p.join(season, page.episode.n, "see");
          p.L = `/api/lobbies/${j.json.lobby}`;
          p.l = (await p.ask("GET", p.L)).json;
          p.picks = Object.fromEntries(p.l.asks.map((a) => [a.id, a.choices[i < 3 ? 0 : 1].key]));
          await p.ask("POST", p.L, { do: "pick", picks: { answers: p.picks } });
        }
        if (page.episode.state === "next") {
          say(ps[0].l.closes === page.episode.airAt && ps[0].l.asks.length === 5, `${at}: open till it airs`, ps[0].l.closes);
          continue;
        }
        const early = await ps[0].ask("POST", ps[0].L, { do: "say", says: { q1: "yes" } });
        say(early.status === 409, `${at}: what happened is for once they've watched it`, early.text);
        // (In it for forty minutes, each of them: a word counts for everybody only from somebody who was.)
        for (const p of ps) await p.ask("POST", p.L, { do: "start" });
        await q("UPDATE lobby_seats SET locked_at = locked_at - interval '40 minutes' WHERE season_id = $1 AND episode = $2 AND locked_at > now() - interval '1 minute'", [season, page.episode.n]);
        for (const p of ps) p.end = (await p.ask("POST", p.L, { do: "done" })).json;
        const r = ps[0].end.results;
        say(!!r && r.say.length > 0 && r.say.every((q) => /^(Did|Was|Were|Who|Which|How)/.test(q.question) && q.said === null) && r.say.length + Object.keys(r.by).length === 5, `${at}: as they finish, "What happened?" for the ${r?.say.length} nobody has`, r);
        const q1 = r.say[0].id;
        const all = (key) => Object.fromEntries(r.say.map((q) => [q.id, key ?? "unsure"]));
        const first = (await ps[0].ask("POST", ps[0].L, { do: "say", says: { ...all(), [q1]: ps[0].picks[q1] } })).json;
        const worth = ps[0].l.asks.find((a) => a.id === q1).points;
        say(first.results.by[q1] === "you" && first.results.points === r.points + worth && first.results.say.find((q) => q.id === q1).said === ps[0].picks[q1], `${at}: their own word is worth ${worth} to them at once, and marked as theirs`, first.results);
        const other = (await ps[4].ask("GET", ps[4].L)).json;
        say(!other.results.by[q1] && other.results.points === ps[4].end.results.points, `${at}: and nothing to anybody else, who isn't told`, other.results);
        // (From the one connection as the first: theirs alone.)
        ps[3].from = ps[0].from;
        await ps[3].ask("POST", ps[3].L, { do: "say", says: { [q1]: ps[0].picks[q1] } });
        await ps[1].ask("POST", ps[1].L, { do: "say", says: { [q1]: ps[0].picks[q1] } });
        const two = (await ps[4].ask("GET", ps[4].L)).json;
        say(!two.results.by[q1], `${at}: three say the same, but two of them from one place: not settled`, two.results.by);
        const third = (await ps[2].ask("POST", ps[2].L, { do: "say", says: { [q1]: ps[0].picks[q1] } })).json;
        const last = (await ps[4].ask("GET", ps[4].L)).json;
        say(third.results.by[q1] === "people" && last.results.by[q1] === "people" && !last.results.say.some((q) => q.id === q1), `${at}: a third, and it's settled for everybody`, last.results);
        // One a couch who watched it (or our bot) has answered already, in the app's own list of that episode's.
        const yn = ps[0].l.asks.find((a) => a.id !== q1 && a.choices.length === 2 && a.choices[0].key === "yes" && last.results.say.some((q) => q.id === a.id));
        if (yn) {
          const held = (await q("INSERT INTO story_questions (season_id, episode_number, position, question, source, shape, points, answer, settled_by, settled_at) VALUES ($1, $2, 1, $3, 'list', 'any', 1, 'no', 'gpt', now()) RETURNING id", [season, page.episode.n, yn.question]))[0].id;
          forgetBoards();
          const has = (await ps[4].ask("GET", ps[4].L)).json.results;
          await q("DELETE FROM story_questions WHERE id = $1", [held]);
          say(has.by[yn.id] === "held" && has.right[yn.id].join() === "no" && !has.say.some((x) => x.id === yn.id), `${at}: one the app has the answer to already isn't asked`, has.by);
        }
        const bad = await ps[4].ask("POST", ps[4].L, { do: "say", says: { q5: "nonsense" } });
        say(bad.status === 400, `${at}: only its own choices`, bad.text);
        say((await botAsked()) === bot, `${at}: and our bot's asked for nothing`);
      }

    // ---------- better than how many ----------
    if (only.includes("share")) {
      const n = first.n + 4;
      const all = Array.from({ length: 21 }, () => phone());
      const home = await wentHome(S1, n);
      let lobby = null;
      for (const [i, p] of all.entries()) {
        p.lobby = (await p.join(S1, n, "few")).json.lobby;
        lobby ??= (await p.ask("GET", `/api/lobbies/${p.lobby}`)).json;
        await p.ask("POST", `/api/lobbies/${p.lobby}`, { do: "pick", picks: picksFor(lobby, i, home) });
        // (The nineteenth has finished with nineteen in: not enough to say.)
        const end = (await p.ask("POST", `/api/lobbies/${p.lobby}`, { do: "done" })).json;
        if (i === 18) say(end.results.better === null, "nineteen people have played: nothing's said of how many they beat", end.results.better);
      }
      forgetBoards();
      for (const p of all) p.end = (await p.ask("GET", `/api/lobbies/${p.lobby}`)).json;
      const points = all.map((p) => p.end.results.points);
      const should = points.map((x) => Math.round((100 * points.filter((y) => y < x).length) / 20));
      say(all.every((p, i) => p.end.results.better === should[i]) && new Set(all.map((p) => p.lobby)).size === 3, `twenty-one over three lobbies: each one's share is their points against the other twenty (${should.join(" ")})`, all.map((p) => p.end.results.better));
      const pot = Array.from({ length: 20 }, () => phone());
      for (const [i, p] of pot.entries()) {
        p.lobby = (await p.join(S1, n, "pot")).json.lobby;
        await p.ask("POST", `/api/lobbies/${p.lobby}`, { do: "pick", picks: { people: [i < 5 ? home[0] : lobby.people.find((x) => !home.includes(x.id)).id] } });
        await p.ask("POST", `/api/lobbies/${p.lobby}`, { do: "done" });
      }
      forgetBoards();
      const [right, wrong] = [(await pot[0].ask("GET", `/api/lobbies/${pot[0].lobby}`)).json.results, (await pot[19].ask("GET", `/api/lobbies/${pot[19].lobby}`)).json.results];
      say(right.better === 79 && wrong.better === 0, "five of twenty right in the pool: better than fifteen of the other nineteen", [right.better, wrong.better]);
    }

    // ---------- kept ----------
    if (only.includes("keep")) {
      const p = phone();
      const j = await p.join(S1, first.n, "few");
      const L = `/api/lobbies/${j.json.lobby}`;
      const l = (await p.ask("GET", L)).json;
      await p.ask("POST", L, { do: "pick", picks: { people: l.people.slice(0, 3).map((x) => x.id) } });
      const was = (await p.ask("POST", L, { do: "done" })).json;
      const id = await whoIs(p);
      const [name, pass] = [`kept${crypto.randomInt(1e9)}`, "zt-a-good-one"];
      const keep = (body) => p.ask("POST", "/api/lobbies/keep", body);
      const short = await keep({ username: name, password: "short" });
      const taken = await keep({ username: "zt_lob_sam", password: pass });
      const rude = await keep({ username: "hitler", password: pass });
      say(short.status === 400 && short.json.field === "password" && taken.status === 409 && taken.json.field === "username" && rude.status === 400 && rude.json.field === "username", "a short password, a name that's taken and one that won't do: each a no, and which box", [short.json, taken.json, rude.json]);
      say((await p.ask("POST", "/api/me/shows", {})).json.why === "account", "and it's a guest's still");
      const kept = await keep({ username: name, password: pass });
      say(kept.status === 200 && kept.json.username === name && (await keep({ username: name, password: pass })).status === 200, "kept; the same tap again is no harm", kept.text);
      const now = (await p.ask("GET", L)).json;
      say(was.you.guest === true && now.you.guest === false && JSON.stringify(now.results) === JSON.stringify(was.results) && now.who.find((w) => w.you).name === was.who.find((w) => w.you).name, "still signed in, and its points, place and picks are as they were; strangers there still know them by the name we dealt");
      const there = phone();
      there.cookie = (await app.load("src/lib/auth.ts").auth.api.signInUsername({ body: { username: name, password: pass }, asResponse: true })).headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
      say((await there.ask("GET", "/api/lobbies?mine=1")).json.lobbies?.[0]?.points === was.results.points, "on another phone, with the password: the same score");
      const row = (await q("SELECT way, (SELECT count(*)::int FROM session WHERE \"userId\" = $1) AS n FROM new_accounts WHERE user_id = $1", [id]))[0];
      say(row.way === "password" && (await p.ask("POST", "/api/me/shows", {})).json?.why !== "account", "it's an account like any other, and told of as one", row);
      say((await sam.ask("POST", "/api/lobbies/keep", { username: "zt_other", password: pass })).json.why === "account", "somebody with an account hasn't one to keep");
      await q(`DELETE FROM "user" WHERE id = $1`, [id]);
    }

    // ---------- friends' own ----------
    if (only.includes("friends")) {
      const n = first.n;
      const [host, dev, mo] = [phone(), phone(), phone()];
      const make = (p, more) => p.ask("POST", "/api/lobbies/private", { season: S1, episode: n, kind: "few", ...more });
      const came = (p, letters, more) => p.ask("POST", "/api/lobbies/private", { letters, ...more });
      const before = (await q("SELECT count(*)::int AS n FROM new_accounts WHERE way = 'lobby'"))[0].n;
      const rude = await make(host, { name: "Hitler" });
      say(rude.status === 400 && rude.json.field === "name" && (await q("SELECT count(*)::int AS n FROM new_accounts WHERE way = 'lobby'"))[0].n === before, "a name that won't do is a no, and no account's made for it", rude.text);
      const made = await make(host, { name: "Rose" });
      say(made.status === 200 && /^[B-DF-HJ-NP-TV-XZ]{4}$/.test(made.json.letters) && /[SV]/.test(made.json.letters), `made, with no account: gameyourshow.com/${made.json.letters}`, made.text);
      const L = `/api/lobbies/${made.json.lobby}`;
      const door = await dev.ask("GET", `/api/lobbies/private?letters=${made.json.letters.toLowerCase()}`);
      say(door.json.host?.name === "Rose" && door.json.door === "open" && door.json.of === 25 && door.json.who.length === 1 && !!door.json.you, "its door says whose it is, the game, and who they'd be", door.text);
      const same = await came(dev, made.json.letters, { name: "R o s e" });
      say(same.status === 409 && same.json.field === "name", "a name somebody there has: another one", same.text);
      const inn = await came(dev, made.json.letters, { name: "Dev" });
      const l = (await host.ask("GET", L)).json;
      say(inn.status === 200 && inn.json.lobby === made.json.lobby && l.who.map((w) => w.name).join() === "Rose,Dev" && l.seats.bots === 0 && l.seats.of === 25 && l.private.host === true && l.private.letters === made.json.letters, "in, by the name they gave; no bots, and the host has its letters", l.who);
      say((await came(dev, made.json.letters)).json.already === true, "back by the same letters: their own seat");
      const own = await sam.ask("POST", "/api/lobbies/private", { letters: made.json.letters });
      const pub = await sam.join(S1, n, "few");
      say(own.status === 200 && pub.status === 200 && pub.json.lobby !== own.json.lobby, "somebody can be in their friends' and a public one of the same game", [own.text, pub.text]);
      forgetPages();
      const tile = (await phone().ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.lobbies.find((x) => x.kind === "few");
      const seats = (await q("SELECT count(*)::int AS n FROM lobby_seats WHERE season_id = $1 AND episode = $2 AND kind = 'few' AND NOT private", [S1, n]))[0].n;
      say(tile.playing === seats && !tile.who.some((w) => w.name === "Rose"), "and it's in no public count, nor anybody in it", [tile.playing, seats]);
      say((await mo.ask("GET", L)).status === 401 && (await dev.ask("GET", `/api/lobbies/private?letters=BCDF`)).status === 404, "nobody's in without its letters");
      const people = l.people.map((x) => x.id);
      for (const [i, p] of [host, dev].entries()) await p.ask("POST", L, { do: "pick", picks: { people: people.slice(i * 3, i * 3 + 3) } });
      await dev.ask("POST", L, { do: "done" });
      const h = (await host.ask("GET", L)).json;
      say(h.results === null && h.who.every((w) => w.you || !("picks" in w)), "friends' picks wait till you've finished, as a stranger's do", h.who);
      const devSeat = l.who.find((w) => w.name === "Dev").seat;
      say((await dev.ask("POST", L, { do: "out", seat: l.who[0].seat })).status === 403, "only the host takes somebody out");
      const out = (await host.ask("POST", L, { do: "out", seat: devSeat })).json;
      say(out.private.letters !== made.json.letters && !out.who.some((w) => w.name === "Dev") && (await dev.ask("GET", L)).status === 404, "taken out at once", out.private);
      say((await came(dev, made.json.letters, { name: "Dev" })).status === 404 && (await came(mo, out.private.letters, { name: "Mo" })).status === 200, "the old letters open nothing, and the new ones do");
      const crowd = await Promise.all(Array.from({ length: 24 }, () => phone()).map((p) => came(p, out.private.letters)));
      const full = (await q("SELECT count(*)::int AS n, count(DISTINCT name)::int AS names FROM lobby_seats WHERE lobby_id = $1", [made.json.lobby]))[0];
      say(full.n === 25 && full.names === 25 && crowd.filter((r) => r.status === 409 && r.json.why === "full").length === 2, "twenty-five and no more, each by a name of their own", [full, crowd.map((r) => r.status)]);
      const guess = phone();
      const tried = [];
      for (let i = 0; i < 7; i++) tried.push((await guess.ask("GET", `/api/lobbies/private?letters=SB${"BCDFGHJ"[i]}B`)).status);
      say(tried.at(-1) === 429, "trying letters till some work is slowed down", tried);
    }

    // ---------- one still to air ----------
    if (only.includes("live")) {
      const airing = (await q(`SELECT ss.id, s.slug, ss.season_number AS number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.status = 'airing' AND s.kind = 'competition' LIMIT 1`))[0];
      if (!airing) log("SKIP  live: nothing's airing in this copy");
      else {
        const eps = await q("SELECT number, air_at FROM season_episodes WHERE season_id = $1 ORDER BY number", [airing.id]);
        const has = new Set((await q("SELECT DISTINCT episode_number AS n FROM season_decisions WHERE season_id = $1 AND kind = 'event' AND status = 'accepted'", [airing.id])).map((r) => r.n));
        const next = Math.max(0, ...has) + 1;
        const set = async (when) => {
          await q("INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, $2, $3) ON CONFLICT (season_id, number) DO UPDATE SET air_at = EXCLUDED.air_at", [airing.id, next, when]);
          forgetBoards();
          forgetPages();
        };
        try {
          const soon = new Date(Math.floor(Date.now() / 1000) * 1000 + 3 * 3600_000).toISOString();
          await set(soon);
          const p = phone();
          const page = (await p.ask("GET", `/api/lobbies?season=${airing.id}`)).json;
          const few = page.lobbies?.find((l) => l.kind === "few");
          say(page.opens === next && page.episode.state === "next" && few?.closes === new Date(soon).toISOString(), `${airing.slug} ${airing.number}: its page opens on the next to air, and says when picks close`, [page.opens, page.episode, few?.closes]);
          const j = await p.join(airing.id, next, "few");
          const L = `/api/lobbies/${j.json.lobby}`;
          const l = (await p.ask("GET", L)).json;
          const pick = await p.ask("POST", L, { do: "pick", picks: { people: l.people.slice(0, 3).map((x) => x.id) } });
          say(pick.json.you?.picks?.people.length === 3 && (await p.ask("POST", L, { do: "done" })).status === 409, "picked before it airs, and nobody's finished it before it has", pick.text);
          await set(new Date(Date.now() - 60_000).toISOString());
          await q("UPDATE lobbies SET shut_at = now() - interval '1 minute' WHERE id = $1", [j.json.lobby]);
          const late = await p.ask("POST", L, { do: "pick", picks: { people: l.people.slice(1, 4).map((x) => x.id) } });
          say(late.status === 409, "it airs: picks are as they are", late.text);
          const nobody = await phone().join(airing.id, next, "few");
          say(nobody.status === 409 && nobody.json.why === "aired", "and nobody new's let in", nobody.text);
          const during = (await phone().ask("GET", `/api/lobbies?season=${airing.id}&episode=${next}`)).json.lobbies.filter((x) => x.open === true).map((x) => x.kind);
          say(during.join() === "watch,own", "that night it's the watch along that's open", during);
          const done = (await p.ask("POST", L, { do: "done" })).json;
          say(done.waiting === true && done.results === null && done.who.every((w) => !w.picks), "finished, and it's waiting on the results", [done.waiting, done.results]);
        } finally {
          const was = eps.find((e) => e.number === next);
          if (was) await q("UPDATE season_episodes SET air_at = $3 WHERE season_id = $1 AND number = $2", [airing.id, next, was.air_at]);
          else await q("DELETE FROM season_episodes WHERE season_id = $1 AND number = $2", [airing.id, next]);
        }
      }
    }

    // ---------- its night ----------
    if (only.includes("night")) {
      const [show] = await q("SELECT s.id, s.subreddit, s.name FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [S1]);
      const n = first.n;
      const air = Date.parse((await phone().ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.episode.airAt);
      const someone = (await q("SELECT name FROM season_cast WHERE season_id = $1 LIMIT 1", [S1]))[0].name.split(" ")[0];
      const said = [[20, 80, `${someone} looks so happy`], [40, 9, "This music is so good"], [70, 31, "That boat looks tiny!"], [90, 60, "I hope he wins this"], [400, 500, "Why is it so dark, lol"]];
      const fake = await require("./fake-reddit").start({
        threads: [{ sub: "ztlobby", id: "ztnight", title: `${show.name} ${first.number} | E${n} | Live Discussion`, created: air - 600_000, comments: 1204 }],
        comments: { ztnight: said.map(([s, score, body], i) => ({ id: `c${i}`, at: air + s * 1000, score, body })) },
      });
      try {
        await q("UPDATE shows SET subreddit = 'ztlobby' WHERE id = $1", [show.id]);
        await q("DELETE FROM lobby_nights WHERE season_id = $1 AND episode = $2", [S1, n]);
        const open = async () => {
          forgetPages();
          const r = (await phone().ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.lobbies[0].watch;
          await app.settled(1200);
          return r;
        };
        reddit = fake.url;
        forgetPages();
        await phone().ask("GET", "/api/lobbies?front=1");
        await app.settled(300);
        say(!fake.asked.length, "the front page asks Reddit for nothing", fake.asked);
        const before = await open();
        const asks = fake.asked.length;
        const after = await open();
        say(before.comments === null && after.comments === 1204, "somebody opens it, and the next to has how many comments its night had", [before, after]);
        say(after.comment?.text === "That boat looks tiny!" && after.comment.at === 70_000, "and the most upvoted of its first two minutes that names nobody and says nothing", after.comment);
        say(asks > 0 && fake.asked.length === asks, "asked once, whoever opens it after", [asks, fake.asked.length]);
        const p = phone();
        await p.join(S1, n, "watch");
        const id = (await q("SELECT line->>'id' AS id FROM lobby_nights WHERE season_id = $1 AND episode = $2", [S1, n]))[0].id;
        await p.ask("POST", "/api/lobbies/lines", { season: S1, episode: n, line: id });
        const taken = await open();
        say(taken.comment === null && taken.comments === 1204, "taken down, it's off the tile too", taken);
        await q("DELETE FROM lines_down WHERE line = $1", [id]);
        await q("UPDATE lobby_nights SET line_at = now() - interval '3 days' WHERE season_id = $1 AND episode = $2", [S1, n]);
        await app.load("src/lib/server/lobby-nights.ts").forgetLines();
        const kept = (await q("SELECT comments, line FROM lobby_nights WHERE season_id = $1 AND episode = $2", [S1, n]))[0];
        say(kept.comments === 1204 && kept.line === null, "two days on the number's kept, and nobody's words", kept);
      } finally {
        reddit = "http://127.0.0.1:59999";
        await q("UPDATE shows SET subreddit = $2 WHERE id = $1", [show.id, show.subreddit]);
        await fake.close();
      }
    }

    // ---------- a line taken down ----------
    if (only.includes("lines")) {
      const { windowComments, likedComments } = app.load("src/lib/server/reddit.ts");
      const n = first.n;
      await q("INSERT INTO reddit_threads (id, sub, title, backfilled_at) VALUES ('ztlines', 'zt', 'zt', now())");
      const air = new Date((await phone().ask("GET", `/api/lobbies?season=${S1}&episode=${n}`)).json.episode.airAt);
      await q("INSERT INTO reddit_comments (thread_id, id, at, score, body, url) SELECT 'ztlines', 'ztl' || i, $1::timestamptz + i * interval '1 second', 10 + i, 'zt line ' || i, '' FROM generate_series(1, 8) i", [air]);
      const t = { id: "ztlines", sub: "zt", title: "zt", url: "" };
      // (A stand-in Reddit nobody's behind: what's kept is all there is.)
      const feed = async () => (await windowComments(t, air.getTime(), air.getTime() + 60_000, "http://127.0.0.1:59999")).map((c) => c.id);
      say((await feed()).length === 8, "eight lines to begin with", await feed());
      const p = phone();
      await p.join(S1, n, "watch");
      const down = (line) => p.ask("POST", "/api/lobbies/lines", { season: S1, episode: n, line });
      const one = await down("ztl1");
      say(one.json.everybody === true && !(await feed()).includes("ztl1"), "one tap from somebody with no account: it's off everybody's feed", one.text);
      say(!(await likedComments(t, 0, Date.now(), 30, "http://127.0.0.1:59999")).some((c) => c.id === "ztl1"), "and off the page that says what a night liked most");
      await down("ztl1");
      for (const i of [2, 3, 4, 5]) await down(`ztl${i}`);
      const six = await down("ztl6");
      say(six.json.everybody === false && (await feed()).join() === "ztl6,ztl7,ztl8", "five an episode go for everybody; the sixth only for them", [six.json, await feed()]);
      // Two more on the same connection: ten from there, and then only theirs.
      await q("INSERT INTO reddit_comments (thread_id, id, at, score, body, url) SELECT 'ztlines', 'ztm' || i, $1::timestamptz + interval '2 hours', 10, 'zt', '' FROM generate_series(1, 9) i", [air]);
      const more = [];
      for (const [k, x] of [phone(p.from), phone(p.from)].entries()) {
        await x.join(S1, n, "watch");
        for (let i = 1; i <= 4; i++) more.push((await x.ask("POST", "/api/lobbies/lines", { season: S1, episode: n, line: `ztm${k * 4 + i}` })).json.everybody);
      }
      say(more.join() === "true,true,true,true,true,false,false,false", "ten an episode from one connection, however many are on it", more);
      const hidden = (await p.ask("GET", `/api/lobbies/lines?season=${S1}&episode=${n}`)).json.hidden;
      say(hidden.join() === "ztl6", "which their own phone's told of", hidden);
      const admin = await signedIn((await q(`SELECT id FROM "user" WHERE role = 'admin' AND banned IS NOT TRUE LIMIT 1`))[0].id);
      const place = (n) => q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, seen_through = $3", [admin.id, S1, n]);
      const wasAt = (await q("SELECT following, seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [admin.id, S1]))[0];
      await place(1);
      const early = (await admin.ask("GET", "/api/desk/lines")).json.lines.find((l) => l.line === "ztl1");
      say(early.said === null && early.held === true, "an admin still watching that season isn't shown what a line said", early);
      await place(99);
      const desk = await admin.ask("GET", "/api/desk/lines");
      if (wasAt) await q("UPDATE show_follows SET following = $3, seen_through = $4 WHERE user_id = $1 AND season_id = $2", [admin.id, S1, wasAt.following, wasAt.seen_through]);
      else await q("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [admin.id, S1]);
      const row = desk.json.lines.find((l) => l.line === "ztl1");
      say(desk.status === 200 && row?.said === "zt line 1" && row.by === 1 && !desk.text.includes(await whoIs(p)), "the desk has each, with what it said and never who", row);
      say((await p.ask("GET", "/api/desk/lines")).status === 403, "and nobody else sees that");
      await admin.ask("POST", "/api/desk/lines", { back: "ztl1" });
      say((await feed()).includes("ztl1"), "put back, it's there again");
      const rose = phone();
      await rose.join(S1, n, "watch");
      const again = await rose.ask("POST", "/api/lobbies/lines", { season: S1, episode: n, line: "ztl1" });
      say(again.json.everybody === false && (await feed()).includes("ztl1"), "and it stands: the next to take it down only hides it from themselves", again.text);
      say((await phone().ask("POST", "/api/lobbies/lines", { season: S1, episode: n, line: "ztl7" })).status === 401, "somebody who's walked into nothing can't");
    }
  } finally {
    await app.settled(300);
    if (!has("keep")) await down();
    await app.close();
  }
  log(bad ? `${bad} to look at` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
