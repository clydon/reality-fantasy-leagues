/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: every GET the app answers, from its own folders (src/app/api), as addresses to ask: each with the ids of a world put into it, and the ways
// it can be asked (with a couch, without, a game, a league). For a check that asks them all as one person and searches the answers for what isn't
// theirs (check-just-this-game.js). A route nobody's told it about is asked all the same, by its path; one it can't fill in is given back in `unfilled`,
// so nothing's quietly left out.
//
//   const { doors, skipped, unfilled } = require("./every-door").everyDoor({ seasons: [...], couches: [...], games: [...], ... });
//   for (const d of doors) await ask("GET", d.url)      // d.route is its pattern ("/api/seasons/[seasonId]/chat")
const fs = require("fs");
const path = require("path");

const API = path.join(process.env.IN_PROCESS_ROOT ? path.resolve(process.env.IN_PROCESS_ROOT) : path.join(__dirname, "..", ".."), "src", "app", "api");

/** Asks somebody else's server, streams, or belongs to no person: not asked here, and why. */
const SKIP = {
  "/api/auth/[...all]": "signing in",
  "/api/[...gone]": "what's gone",
  "/api/cron/bot-research": "the clock's, by its key",
  "/api/cron/listings": "the clock's, by its key",
  "/api/gifs": "asks GIF search",
  "/api/listings/search": "asks the listings",
  "/api/listings/week": "asks the listings",
  "/api/listings/[tvmazeId]": "asks the listings",
  "/api/moved": "says nothing",
  "/api/preview-live/enter": "a preview's own door",
  "/api/preview-live/[id]": "a preview",
  "/api/reddit/episode": "asks Reddit",
  "/api/reddit/find": "asks Reddit",
  "/api/reddit/game": "asks Reddit",
  "/api/reddit/night": "asks Reddit",
  "/api/sports/live/[host]/[...path]": "asks ESPN",
  "/api/shows/[id]/cut": "a picture",
  "/api/screen": "its parts are each asked by their own address",
};

function routes() {
  const out = [];
  const walk = (dir, parts) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      if (f.isDirectory()) walk(path.join(dir, f.name), [...parts, f.name]);
      else if (f.name === "route.ts" && /export (const|async function|function) GET\b/.test(fs.readFileSync(path.join(dir, f.name), "utf8"))) out.push(`/api/${parts.join("/")}`);
    }
  };
  walk(API, []);
  return out.sort();
}

const enc = encodeURIComponent;

/**
 * `w`: seasons, couches (a guest's own among them), games [{ id, season, epIds, seats }], people, sport { league, event, team, athlete }, and ids of the
 * things a couch has (messages, plans, polls ...). `asks`: the couches to ask with, null for none.
 */
function everyDoor(w) {
  const NONE = "00000000-0000-4000-8000-000000000000";
  const fill = {
    seasonId: w.seasons,
    couchId: w.couches,
    leagueId: w.games.map((g) => g.id),
    userId: w.people,
    playerId: [...new Set(w.games.flatMap((g) => g.seats ?? []))].slice(0, 6),
    epId: [...new Set(w.games.flatMap((g) => g.epIds ?? []))].slice(-3),
    n: ["4", "5", "6"],
    episode: ["4", "5"],
    code: w.codes ?? [],
    messageId: w.messages ?? [NONE],
    reactionId: w.reactions ?? [NONE],
    batch: [NONE], callId: [NONE], resultId: [NONE], noteId: [NONE], requestId: [NONE], runId: [NONE],
    planId: w.plans ?? [NONE],
    pollId: w.polls ?? [NONE],
    id: [NONE],
  };
  /** More to ask of a route than its couch: whole query strings, each asked with every couch. */
  const S = w.sport;
  const league = S ? `league=${enc(S.league)}` : "";
  const g1 = w.games[0].id;
  const more = {
    "/api/seasons/[seasonId]/games": ["running=1", "others=1", "others=1&over=1", ...w.games.flatMap((g) => [`only=${g.id}`, `only=${g.id}&ahead=blind`])],
    "/api/seasons/[seasonId]/answers": w.games.flatMap((g) => [`league=${g.id}`, `league=${g.id}&episode=6`]),
    "/api/seasons/[seasonId]/archive": ["record=1", "kind=weeklyLineup"],
    "/api/seasons/[seasonId]/stats": ["from=1&to=5"],
    "/api/seasons/[seasonId]/start": ["wizard=1", "late=1", ...w.games.map((g) => `again=${g.id}`)],
    "/api/seasons/[seasonId]/watch/[n]": ["at=0&open=1", "at=5400000&open=1", "at=5400000&since=-1&rv=", `at=5400000&since=-1&together=${NONE}`],
    "/api/seasons/[seasonId]/watch/[n]/calls": ["at=0", "at=5400000"],
    "/api/seasons/[seasonId]/watch/[n]/results": ["at=5400000", "entry=1&at=5400000"],
    "/api/seasons/[seasonId]/watch/[n]/results/[resultId]": ["at=5400000"],
    "/api/seasons/[seasonId]/watch/[n]/together": (w.plans ?? [NONE]).map((p) => `plan=${p}`),
    "/api/seasons/[seasonId]/bingo/[n]": w.people.map((p) => `of=${p}`),
    "/api/seasons/[seasonId]/chat": [`since=${(w.messages ?? [NONE])[0]}`, `before=${NONE}&at=2099-01-01T00:00:00Z`, `since=${NONE}&at=2020-01-01T00:00:00Z`],
    "/api/seasons/[seasonId]/chat/unread": ["reveal=5"],
    "/api/seasons/[seasonId]/what-ifs": ["kind=season"],
    "/api/seasons/[seasonId]/backstage": ["episode=5", "show=1"],
    "/api/seasons/[seasonId]/backstage/prompt": ["episode=5&kind=quick"],
    "/api/seasons/[seasonId]/backstage/rules/scores": ["prompt=1"],
    "/api/seasons/[seasonId]/recaps": ["prompt=1"],
    "/api/seasons/[seasonId]/roster": ["prompt=1"],
    "/api/seasons/[seasonId]/fill": ["prompt=1"],
    "/api/seasons/[seasonId]/ask": ["episode=5"],
    "/api/seasons/[seasonId]/make": ["poll=1", "prompt=1"],
    "/api/couches/[couchId]/games/[leagueId]": ["start=6"],
    "/api/games/join": (w.codes ?? []).flatMap((c) => [`code=${c}`, `code=${c}&start=6`]),
    "/api/leagues/[leagueId]/keepers": (w.games[0].seats ?? []).slice(0, 2).map((p) => `playerId=${p}`),
    "/api/night/[seasonId]/[n]": ["t=0", "beat=1", "on=1"],
    "/api/me/home": ["tz=America%2FNew_York", "first=1"],
    "/api/me": ["tz=America%2FNew_York"],
    "/api/me/league-art": [league],
    "/api/people/[userId]/league-art": [league],
    ...(S
      ? {
          "/api/sports/calls": [league, `${league}&teams=${S.team}`],
          "/api/sports/couch/picks": [league, `${league}&season=1`, `${league}&round=${S.round}`],
          "/api/sports/game/seasons": [`${league}&event=${S.event}`, ...w.seasons.map((s) => `season=${s}&episode=1`)],
          "/api/sports/laps": [`${league}&teams=`, `${league}&event=${S.event}`],
          "/api/sports/league": [league],
          "/api/sports/league/chat": [league, `${league}&latest=1`, `${league}&before=${NONE}&at=2099-01-01T00:00:00Z`, `${league}&on=${S.event}&clock=${Date.now()}`],
          "/api/sports/league/chat/counts": [league],
          "/api/sports/league/chat/unread": [league],
          "/api/sports/league/now": [league],
          "/api/sports/league/player": [`${league}&athlete=${S.athlete}`],
          "/api/sports/league/players": [league, `${league}&team=${S.team}`],
          "/api/sports/league/rosters": [league],
          "/api/sports/league/standings": [league],
          "/api/sports/league/teams": [league, `${league}&all=1`],
          "/api/sports/make": [`${league}&athlete=${S.athlete}`],
          "/api/sports/matchup": [`${league}&event=${S.event}`],
          "/api/sports/matchup/couch": [`${league}&event=${S.event}`],
          "/api/sports/matchup/game": [`${league}&event=${S.event}`],
          "/api/sports/matchup/record": [league],
          "/api/sports/midgame": [`${league}&event=${S.event}`, `${league}&event=${S.event}&at=${Date.now()}`],
          "/api/sports/now": [`${league}&event=${S.event}`],
          "/api/sports/own": [`${league}&teams=${S.team}`],
          "/api/sports/results": [league],
          "/api/sports/schedule": [`${league}&team=${S.team}`],
          "/api/sports/search": ["q=ZT"],
          "/api/sports/shown": [`event=${S.event}`],
          "/api/sports/start": [`${league}&count=1`, `${league}&slate=1`],
          "/api/sports/watching": [league],
          "/api/sports/week": ["from=2026-01-01&to=2027-12-31"],
        }
      : {}),
  };
  const doors = [];
  const skipped = [];
  const unfilled = [];
  void g1;
  for (const route of routes()) {
    if (SKIP[route]) {
      skipped.push([route, SKIP[route]]);
      continue;
    }
    const names = [...route.matchAll(/\[(\w+)\]/g)].map((m) => m[1]);
    const missing = names.filter((n) => !fill[n]?.length);
    if (missing.length) {
      unfilled.push([route, missing]);
      continue;
    }
    // Every id in every place, one place at a time from the first of each, so a route with three of them isn't asked a hundred ways.
    const first = Object.fromEntries(names.map((n) => [n, fill[n][0]]));
    const sets = names.length ? names.flatMap((n) => fill[n].map((v) => ({ ...first, [n]: v }))) : [{}];
    const paths = [...new Set(sets.map((s) => route.replace(/\[(\w+)\]/g, (_, n) => enc(s[n]))))];
    const extra = ["", ...(more[route] ?? [])];
    // A couch asked with: only what takes one by its query; one in its path is its own.
    const asks = route.includes("[couchId]") ? [null] : w.asks;
    for (const p of paths)
      for (const x of extra)
        for (const c of asks) {
          const q = [x, c ? `couch=${c}` : ""].filter(Boolean).join("&");
          doors.push({ route, url: q ? `${p}?${q}` : p, couch: c });
        }
  }
  return { doors, skipped, unfilled };
}

module.exports = { everyDoor, SKIP };
