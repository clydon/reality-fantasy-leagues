// Dev-only: a game's settings from a check, by the route its page uses (GET and PATCH /api/seasons/<id>/backstage/game; src/lib/server/game-board.ts). A change is what somebody taps
// (src/lib/game/game-taps.ts); `tapsOf` makes the taps of a plain one, so a check says { joinMode: "ask" } and nothing of how it's sent. Required by checks; runs nothing by itself.
//
//   const { settings } = require("./board-api");
//   const alex = settings((await api({ user, pass })).call, { seasonId, couchId });
//   const g = (await alex.read(leagueId)).body;                       the page's one read (GameBoard)
//   const r = await alex.save(leagueId, { activeSlots: 2 });          { status, body: { board, batch } }
//   await alex.undo(r.body.batch);
//
// `callAs(user, pass)` is somebody signed in: over HTTP at BASE, or, where the check was started with --here, the app's routes in this same process (in-process.js), with no server at all.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */

/** What each plain change is tapped as. */
const TAP = {
  activeSlots: (n) => ({ set: ["size", "n", n] }),
  teamSize: (n) => ({ set: ["size", "each", n] }),
  joinMode: (v) => ({ set: ["join", "join", v] }),
  hideStartersUntilLock: (on) => ({ run: ["hidden", on] }),
  pace: (v) => ({ run: ["pace", v] }),
  /** "auto" (the game's own rule), "locked" (shut now), "open" (to everybody, once it's aired). */
  lock: (v) => ({ run: ["lock", v] }),
  startEpisode: (n) => ({ span: { from: n } }),
  startPhase: (id) => ({ span: { from: { phase: id } } }),
  endEpisode: (n) => ({ span: { to: n } }),
  endPhase: (id) => ({ span: { to: { phase: id } } }),
  /** Somebody's out: always, whenShort, refill, none. */
  out: (v) => ({ out: v }),
  questions: (ids) => ({ asked: ids }),
  waiverHours: (n) => ({ set: ["waivers", "hours", n] }),
};
/** A plain change's taps: { activeSlots: 2, joinMode: "ask" }. */
const tapsOf = (change) => Object.entries(change).map(([k, v]) => {
  if (!TAP[k]) throw new Error(`board-api: nothing on a game's settings changes ${k}`);
  return TAP[k](v);
});

/** `call`: somebody signed in (browser.js api().call). */
function settings(call, { seasonId, couchId }) {
  const url = (leagueId) => `/api/seasons/${seasonId}/backstage/game?couch=${couchId}&game=${leagueId}`;
  const tap = (leagueId, taps, batch) => call("PATCH", url(leagueId), { taps, ...(batch ? { batch } : {}) });
  return {
    read: (leagueId) => call("GET", url(leagueId)),
    tap,
    save: (leagueId, change, batch) => tap(leagueId, tapsOf(change), batch),
    undo: (batch) => call("POST", `/api/seasons/${seasonId}/changes/${batch}/undo?couch=${couchId}`),
    /** Every game they run on the show, frozen for the season or not. */
    freeze: (on) => call("PATCH", `/api/seasons/${seasonId}/backstage/games?couch=${couchId}`, { lockDown: on }),
  };
}

let app = null;
/** Somebody signed in, as `settings` wants them. */
async function callAs(user, pass) {
  if (!process.argv.includes("--here")) return (await require("./browser").api({ user, pass, keep: true, headers: { connection: "close" } })).call;
  app ??= require("./in-process").app({ whole: true });
  const ask = await app.signIn(user, pass);
  return async (method, url, body) => { const r = await ask(method, url, body); return { status: r.status, body: r.json ?? r.text }; };
}
/** The routes' own connections, let go: or a check that ran them never ends. */
const closeHere = async () => void (await app?.close());

module.exports = { settings, tapsOf, callAs, closeHere };
