/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the real ESPN as it stood at a world's minute (fake-clock.cjs's file: hub-i-world.js, or any that writes one), for a local dev
// server to read as its sports (SPORTS_TAPE_URL). A real game that's over by now is put back: to come, on at the play it was on, or over;
// its records, its score, its clock, its summary's plays with it. As the world's clock runs, the game goes on.
//
//   node scripts/dev-test/espn-at.js [--port=3137] [--clock=.ui-atlas/hub-i/clock.json] [--to=<event>:<ms>]
//        --to: hold every clock but let this game run on by that much (a score while you look), changed without a restart by writing
//        { "<event>": <ms> } to .ui-atlas/espn-at/ahead.json
//   then: SPORTS_TAPE_URL=http://localhost:3137 GYS_CLOCK_FILE=<the same clock> … npx next dev -p 3035     (.ui-atlas/hub-dev.sh does)
//
// Reads ESPN's public pages, each fetched once and kept in .ui-atlas/espn-at/ (never committed). A module too: { asOf, start }.
const fs = require("fs");
const http = require("http");
const path = require("path");
const crypto = require("crypto");

const DIR = path.join(__dirname, "..", "..", ".ui-atlas", "espn-at");
const AHEAD = path.join(DIR, "ahead.json");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
/** A game's longest: past this from its start it's over, and needs no plays read. */
const LONGEST = 5.5 * 3_600_000;

const json = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return null;
  }
};
const hostOf = (p) => (p.startsWith("/v2/") ? "https://sports.core.api.espn.com" : /^\/apis\/(search|common|v2)\//.test(p) ? "https://site.web.api.espn.com" : "https://site.api.espn.com");

async function real(url) {
  const f = path.join(DIR, `${crypto.createHash("sha1").update(url).digest("hex").slice(0, 16)}.json`);
  const had = json(f);
  // One that could still change (tonight's own games: a world on the real clock) isn't kept past a minute.
  const over = (b) => (b?.events ? b.events.every((e) => e.status?.type?.completed) : b?.header ? !!b.header.competitions?.[0]?.status?.type?.completed : true);
  if (had && (over(had.body) || Date.now() - fs.statSync(f).mtimeMs < 60_000)) return had.body;
  const r = await fetch(hostOf(url) + url);
  if (!r.ok) return null;
  const body = await r.json();
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ url, body }));
  return body;
}

/** Every play with a time on it, in order: football's by drive, the rest in one list. */
const playsOf = (s) => [...(s.drives?.previous ?? []).flatMap((d) => d.plays ?? []), ...(s.drives?.current?.plays ?? []), ...(s.plays ?? [])].filter((p) => p.wallclock).sort((a, b) => a.wallclock.localeCompare(b.wallclock));

/** A record with this game's result taken off it: ESPN gives a game that's over the one after it. */
function before(summary, c, all) {
  const m = /^(\d+)-(\d+)(?:-(\d+))?$/.exec(summary ?? "");
  if (!m) return summary;
  const n = [Number(m[1]), Number(m[2]), m[3] == null ? null : Number(m[3])];
  const i = c.winner ? 0 : all.some((x) => x.winner) ? 1 : 2;
  if (n[i]) n[i]--;
  return n.filter((x, k) => k < 2 || (x != null && x > 0)).join("-");
}

const PRE = { clock: 0, displayClock: "0:00", period: 0, type: { id: "1", name: "STATUS_SCHEDULED", state: "pre", completed: false, description: "Scheduled", detail: "Scheduled", shortDetail: "Scheduled" } };

/** An event (a scoreboard's, or a summary's header) at `now`. `plays`: what's known of it, read only for one that could be on. */
async function asOf(league, e, now, plays) {
  const comp = e.competitions?.[0];
  const start = Date.parse(e.date ?? comp?.date);
  const done = (e.status ?? comp?.status)?.type?.completed;
  if (!comp || !done || now > start + LONGEST) return e;
  const set = (status, side) => ({
    ...e,
    ...(e.status ? { status } : {}),
    competitions: [{ ...comp, status, competitors: comp.competitors.map((c) => side(c, { ...c, winner: undefined, linescores: undefined, ...(Array.isArray(c.records) ? { records: c.records.map((r) => ({ ...r, summary: before(r.summary, c, comp.competitors) })) } : {}) })) }],
  });
  if (now < start) return set(PRE, (c, x) => ({ ...x, score: "0" }));
  const ps = await plays();
  const past = ps.filter((p) => Date.parse(p.wallclock) <= now);
  if (!ps.length || past.length === ps.length) return e;
  const last = past[past.length - 1] ?? { ...ps[0], awayScore: 0, homeScore: 0 };
  const n = last.period?.number ?? 1;
  const clock = last.clock?.displayValue ?? "0:00";
  const detail = `${clock} - ${["", "1st", "2nd", "3rd", "4th"][n] ?? "OT"}`;
  const half = /end of (the )?half|end of 2nd quarter/i.test(`${last.type?.text ?? ""} ${last.text ?? ""}`);
  const status = { displayClock: clock, period: n, type: { id: "2", name: half ? "STATUS_HALFTIME" : "STATUS_IN_PROGRESS", state: "in", completed: false, description: "In Progress", detail, shortDetail: detail } };
  return set(status, (c, x) => ({ ...x, score: String(c.homeAway === "home" ? last.homeScore : last.awayScore), possession: !half && String(last.end?.team?.id ?? "") === String(c.team?.id ?? c.id) }));
}

const summaryUrl = (league, id) => `/apis/site/v2/sports/${league}/summary?event=${id}`;

async function answer(url, now) {
  const u = new URL(url, "http://x");
  const body = await real(url);
  if (!body) return null;
  const at = (id) => now + (json(AHEAD)?.[id] ?? 0);
  const league = /\/sports\/([a-z-]+\/[a-z0-9.-]+)\//.exec(u.pathname)?.[1];
  if (/\/scoreboard$/.test(u.pathname) && body.events) return { ...body, events: await Promise.all(body.events.map((e) => asOf(league, e, at(String(e.id)), async () => playsOf((await real(summaryUrl(league, e.id))) ?? {})))) };
  if (/\/summary$/.test(u.pathname) && body.header) {
    const t = at(u.searchParams.get("event"));
    const keep = (p) => !p.wallclock || Date.parse(p.wallclock) <= t;
    const header = await asOf(league, { ...body.header, date: body.header.competitions[0].date }, t, async () => playsOf(body));
    if (header.competitions[0].status.type.state === "post") return body;
    const drives = (body.drives?.previous ?? []).map((d) => ({ ...d, plays: (d.plays ?? []).filter(keep) })).filter((d) => d.plays.length);
    return {
      ...body, header, article: undefined, news: undefined, videos: undefined, winprobability: undefined, boxscore: { teams: body.boxscore?.teams?.map((x) => ({ ...x, statistics: [] })) },
      ...(body.drives ? { drives: { previous: drives.slice(0, -1), current: drives.at(-1) } } : {}),
      ...(body.plays ? { plays: body.plays.filter(keep) } : {}),
      scoringPlays: body.scoringPlays?.filter((p) => drives.some((d) => d.plays.some((x) => x.id === p.id))),
    };
  }
  return body;
}

function start({ port = Number(arg("port", "3137")), clock = arg("clock", path.join(".ui-atlas", "hub-i", "clock.json")) } = {}) {
  const now = () => {
    const c = json(clock);
    return c?.at ? Date.parse(c.at) + Date.now() - c.set : Date.now();
  };
  const to = arg("to", "");
  if (to) fs.writeFileSync(AHEAD, JSON.stringify({ [to.split(":")[0]]: Number(to.split(":")[1]) }));
  return http
    .createServer((req, res) => {
      answer(req.url, now())
        .then((b) => {
          res.writeHead(b ? 200 : 404, { "content-type": "application/json" });
          res.end(JSON.stringify(b ?? {}));
        })
        .catch((e) => {
          console.error(req.url, e.message);
          res.writeHead(502).end("{}");
        });
    })
    .listen(port, () => console.log(`[espn-at] http://localhost:${port}, at ${new Date(now()).toISOString()}`));
}

module.exports = { asOf, start, AHEAD };
if (require.main === module) start();
