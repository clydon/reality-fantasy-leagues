// Dev-only: ESPN's answers kept the first time a built release asks for them, and given back ever after, so two releases (the before and the after of a
// design round) draw the same night, however long the round takes: three NBA games on, twelve over, the same scores, the same standings.
// Preloaded into a release that try-release.sh runs (TRY_ESPN=<folder>), beside fake-clock.cjs (TRY_CLOCK), which holds its clock at the same moment.
//
//   GYS_ESPN_KEPT=<folder> NODE_OPTIONS="--require <abs path>/scripts/dev-test/espn-kept.cjs" node server.js
//   one file an address: <host>-<sha1 of the address>.json { url, status, type, body, at }; <folder>/kept.log has each address the first time it's asked
//   GYS_ESPN_ONLY=1: never asks ESPN: an address not kept answers 404 (a round that must be the same twice)
//   A game that starts after the clock's moment (fake-clock.cjs's, or the real one) is given back as one still to come: set the clock to the afternoon
//   and the night's games haven't begun, so a couch can make its games and picks on them through the real routes (league-looks-world.js).
//
// Real schedules, teams and athletes stay on this machine: the folder is one git ignores (.ui-atlas). Never in production: it does nothing without
// GYS_ESPN_KEPT, and nothing outside scripts/dev-test loads it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS: preloaded by node */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const dir = process.env.GYS_ESPN_KEPT;
if (dir && !globalThis.__gysEspnKept) {
  globalThis.__gysEspnKept = true;
  const real = globalThis.fetch;
  const going = new Map();
  const fileOf = (url) => path.join(dir, `${new URL(url).hostname.split(".").slice(0, 2).join("-")}-${crypto.createHash("sha1").update(url).digest("hex").slice(0, 20)}.json`);
  const TO_COME = { clock: 0, displayClock: "0:00", period: 0, type: { id: "1", name: "STATUS_SCHEDULED", state: "pre", completed: false, description: "Scheduled", detail: "Scheduled", shortDetail: "Scheduled" } };
  /** An answer as it would have read now: a game that starts later than this process's clock, with nothing of how it went. */
  const asOf = (k) => {
    if (k.status !== 200 || !/"(competitions|events)"/.test(k.body) || !/scoreboard|schedule|summary/.test(k.url)) return k.body;
    const now = Date.now();
    let j;
    try {
      j = JSON.parse(k.body);
    } catch {
      return k.body;
    }
    let changed = false;
    const unplay = (c, date) => {
      if (!c || Date.parse(c.date ?? date) <= now || (c.status?.type?.state ?? "pre") === "pre") return;
      changed = true;
      c.status = TO_COME;
      for (const x of c.competitors ?? []) for (const f of ["score", "winner", "linescores", "leaders", "statistics"]) delete x[f];
      for (const f of ["situation", "leaders", "headlines", "highlights"]) delete c[f];
    };
    for (const e of j.events ?? []) {
      for (const c of e.competitions ?? []) unplay(c, e.date);
      if (e.status && Date.parse(e.date) > now) e.status = TO_COME;
    }
    if (j.header) {
      for (const c of j.header.competitions ?? []) unplay(c, c.date);
      if (changed) for (const f of ["boxscore", "plays", "drives", "scoringPlays", "leaders", "winprobability", "article", "videos"]) delete j[f];
    }
    return changed ? JSON.stringify(j) : k.body;
  };
  const answer = (k) => new Response([204, 304].includes(k.status) ? null : asOf(k), { status: k.status, headers: { "content-type": k.type || "application/json" } });
  const say = (line) => {
    try {
      fs.appendFileSync(path.join(dir, "kept.log"), `${line}\n`);
    } catch {}
  };
  async function kept(url, init) {
    const file = fileOf(url);
    try {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {}
    if (process.env.GYS_ESPN_ONLY === "1") {
      say(`MISSING ${url}`);
      return { status: 404, type: "application/json", body: "{}" };
    }
    if (!going.has(url))
      going.set(
        url,
        (async () => {
          const r = await real(url, { headers: init?.headers, signal: AbortSignal.timeout(20000) });
          const k = { url, status: r.status, type: r.headers.get("content-type"), body: await r.text(), at: new Date().toISOString() };
          if (r.status < 500) {
            fs.writeFileSync(`${file}.tmp`, JSON.stringify(k));
            fs.renameSync(`${file}.tmp`, file);
          }
          say(`${r.status} ${k.body.length} ${url}`);
          return k;
        })().finally(() => going.delete(url)),
      );
    return going.get(url);
  }
  globalThis.fetch = async function fetch(input, init) {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input?.url;
    if (url && /^https?:\/\/[a-z.]*\.espn\.com\//.test(url) && (init?.method ?? "GET") === "GET") return answer(await kept(url, init));
    return real(input, init);
  };
}
