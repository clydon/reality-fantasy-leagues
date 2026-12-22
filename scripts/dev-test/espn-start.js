// Dev-only: a real game ESPN has the final of, starting now: a stand-in in front of ESPN itself that answers everything as ESPN does but
// that one game, moved to start `inMs` from now (its summary as espn-replay.js has it, before its first play and then play by play; each
// side's schedule; football's own list of who started, a 404 until `listMs` after the start). For what has only ever been seen before a
// start or after one: "Expected to start" becoming "Starters" (check-players-start.js).
//
//   const world = await require("./espn-start").start({ league: "football/nfl", event: "401873139", inMs: 90_000, listMs: 20_000 });
//   browser.js open({ headers: world.headers })      // x-gys-sports: the app's reads go through it (a dev server only)
//   world.startsAt, world.sides [{ id, home }], world.asked [{ at, path }], await world.close()
//
// Reads ESPN from this PC, read only. No database.
"use strict";
const http = require("http");
const path = require("path");
const { asOf, bounds } = require("./espn-replay");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const HOSTS = [
  [/^\/v2\//, "https://sports.core.api.espn.com"],
  [/^\/apis\//, "https://site.web.api.espn.com"],
];

async function start({ league, event, inMs = 90_000, listMs = 20_000 }) {
  const sport = jiti("../../src/lib/sports/index.ts").sportOf(league);
  const startsAt = Date.now() + inMs;
  const iso = new Date(startsAt).toISOString().replace(/:\d\d\.\d+Z$/, "Z");
  const whole = await (await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/${league}/summary?event=${event}`)).json();
  const b = bounds(whole, sport);
  const asked = [];
  const kept = new Map();
  const from = async (url) => {
    if (kept.has(url)) return kept.get(url);
    const host = HOSTS.find(([re]) => re.test(url))?.[1];
    const res = host ? await fetch(host + url) : null;
    const out = { status: res?.status ?? 404, body: res ? await res.text() : "{}" };
    kept.set(url, out);
    return out;
  };
  const summary = () => {
    const gone = Date.now() - startsAt;
    const s = asOf(whole, gone < 0 ? b.first - 60_000 : b.first + gone, { sport });
    s.header.competitions[0].date = iso;
    // Before the start nobody's lineup is in the box score.
    if (gone < 0 && s.boxscore) delete s.boxscore.players;
    return s;
  };
  const schedule = (body) => {
    const j = JSON.parse(body);
    for (const e of j.events ?? []) {
      if (String(e.id) !== event) continue;
      e.date = iso;
      const on = Date.now() >= startsAt;
      for (const c of e.competitions ?? []) {
        c.date = iso;
        c.status = { ...c.status, type: { ...c.status?.type, state: on ? "in" : "pre", completed: false, name: on ? "STATUS_IN_PROGRESS" : "STATUS_SCHEDULED" } };
        for (const x of c.competitors ?? []) {
          delete x.score;
          delete x.winner;
        }
      }
      if (e.status) e.status = e.competitions[0].status;
    }
    return JSON.stringify(j);
  };
  const own = new RegExp(`/events/${event}/competitions/${event}/competitors/[^/]+/roster$`);
  const server = http.createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(typeof body === "string" ? body : JSON.stringify(body));
    };
    const u = new URL(req.url, "http://x");
    asked.push({ at: Date.now(), path: u.pathname });
    try {
      if (u.pathname === `/apis/site/v2/sports/${league}/summary` && u.searchParams.get("event") === event) return send(200, summary());
      if (own.test(u.pathname) && Date.now() < startsAt + listMs) return send(404, { error: { code: 404 } });
      const r = await from(req.url);
      return send(r.status, /\/teams\/[^/]+\/schedule$/.test(u.pathname) && r.status === 200 ? schedule(r.body) : r.body);
    } catch (e) {
      return send(502, { error: String(e.message) });
    }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const url = `http://127.0.0.1:${server.address().port}`;
  const sides = whole.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), home: c.homeAway === "home" }));
  const close = () =>
    new Promise((ok) => {
      server.closeAllConnections();
      server.close(ok);
    });
  return { url, headers: { "x-gys-sports": url }, startsAt, asked, sides, close };
}
module.exports = { start };
