/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check: is what the app says about what's due true? For every game the gallery offers, at each moment of an episode, for each
// seat: what the engine would still take from that seat (tried on the app's own write routes), beside what every place that says it says.
// No server and no browser: the explorer plays the game (tools/gameplay-bench), its rows are written as zt-gb- rows (live-db.cjs), and the
// app's routes are called in this process (in-process.js).
//
//   node --max-old-space-size=900 scripts/dev-test/due-check.js [--games=pool,outlast] [--pace=live,strict,own] [--moments=open,soon,...]
//                                                              [--cards] [--out=.ui-atlas/due/run.json] [--say]
//
// The seats, all in one game: alex (runs it) has watched everything and set nothing; riley has watched everything and made every move;
// jordan is an episode behind; sam is two behind. The moments: `draft` (not drafted), `start` (drafted, the first episode to come), `open`
// (days to go), `soon` (three hours before it airs), `on` (ten minutes in), `aired` (over, no results yet), `finale` (the last one to come)
// and `over`. The paces: live (a move stays yours until you watch), strict (locks at airtime), own (everybody at their own pace).
//
// What says it: Home's list (/api/me/home), the strip under the show bar, Tonight's "Before you watch", the Games tab's card, the game's own glance (its page and the
// moves list), the moves run, the reminder job's push, and who's set (Home's progress).
//
// Prints each kind of disagreement once, worst first, with where it happened; exits 1 while there are any not on KNOWN (below). Needs this
// checkout's own local database migrated. `--say` prints every seat's words as it goes.
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const list = (k, d) => opt(k, d).split(",").filter(Boolean);
if (args.includes("--cards")) for (const k of ["CARDS_HOME", "CARDS_GAMES", "CARDS_PAGE"]) process.env[k] = "on";
const root = path.join(__dirname, "..", "..");
const { app: open } = require("./in-process");
const Def = require("../../tools/gameplay-bench/preview/definition.cjs");
const Gallery = require("../../src/lib/game/start-gallery/index.js");
const R = require("../../tools/gameplay-bench/explorer/runtime.cjs");
const Live = require("../../tools/gameplay-bench/live-db.cjs");
const Players = require("../../tools/gameplay-bench/preview/players.cjs");
const Season = require("../../tools/gameplay-bench/preview/season.cjs");
const S = require("../../src/lib/game/state-logic.js");
const { seatDone } = require("../../src/lib/game/seat-done.js");
const HOUR = 3600_000;
const SEATS = ["alex", "riley", "jordan", "sam"];
const BEHIND = { alex: 0, riley: 0, jordan: 1, sam: 2 };
const MOMENTS = list("moments", "draft,start,open,soon,on,aired,finale,over");
const PACES = list("pace", "live,strict,own");
const SAY = args.includes("--say");
const spent = {};
/** How long a step took in all, for `--say`. */
const timed = async (k, p) => {
  const t = performance.now();
  try {
    return await p;
  } finally {
    spent[k] = (spent[k] ?? 0) + performance.now() - t;
  }
};

const season = require("../../tests/fixtures/preview-season/season.js").season();
const results = Def.resultsFor(season);
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, moduleCache: true, alias: { "@": path.join(root, "src") } });
// (The strip's file draws it too, so it brings the app's screens with it: nothing here is rendered.)
globalThis.React = require("react");
const strip = jiti("../../src/new/show/strip.tsx");
const { startSituation, plateOf } = jiti("../../src/new/show/start-card.tsx");
const { movesOf } = jiti("../../src/new/show/your-move.ts");
const { cardMoves, paceMove } = jiti("../../src/new/show/card-words.ts");
const { runSteps } = jiti("../../src/new/show/moves-run-store.tsx");
const { glanceOf } = jiti("../../src/lib/game/glance.ts");
const { showWords, epName } = jiti("../../src/lib/game/show-words.ts");
const { movesByDue } = jiti("../../src/new/hub/next-show.ts");
const { lockTime } = jiti("../../src/new/clock.ts");
const { runReminders } = require("../../db/reminders.js");

/** The show as the show's screens hold it (screens/show-space.tsx useShow), from the same reads. */
function showOf(home, space, play, seasonId) {
  const cached = home.shows.find((s) => s.seasonId === seasonId);
  const games = space.games ?? cached?.games ?? [];
  const yours = games.filter((g) => g.yourRole);
  const couch = home.couches[0] ?? null;
  return {
    home, couch, space, header: space, games, runs: games.filter((g) => g.yourRole === "commissioner"), people: space.people, readOnly: false,
    solo: !couch || couch.members.length <= 1, seenThrough: space.you.seenThrough, words: showWords(space.show.terms, space.gameNames),
    upNext: space.schedule?.upNext ?? null, latestAired: space.schedule?.latestAired ?? 0,
    moves: movesByDue(home.moves.filter((m) => yours.some((g) => g.leagueId === m.leagueId))), play: play.games, known: true, plays: true, ready: true,
  };
}

/** What each place says for one seat, in one shape: { due, words, at } (`at`: the time it gives, ms). */
function said(show, leagueId, extra) {
  const g = show.play.find((x) => x.leagueId === leagueId);
  const out = {};
  const own = show.moves.filter((m) => m.leagueId === leagueId && m.kind !== "results");
  out.home = { due: own.length > 0, words: own.map((m) => `${m.text}${m.deadline ? ` by ${lockTime(Date.parse(m.deadline))}` : ""}`).join(" + "), kinds: own.map((m) => m.kind), at: own[0]?.deadline ? Date.parse(own[0].deadline) : null, items: own };
  const s = strip.stripState(show);
  out.strip = { due: s?.tone === "due", tone: s?.tone ?? null, words: s ? [s.tag, s.title, s.line].filter(Boolean).join(" | ") : "(nothing)" };
  // Tonight's own list, "Before you watch", on a night with an episode for them (the walk found it saying "All set" over open questions).
  const sit = startSituation(show, Date.now());
  const plate = sit && plateOf(show, sit, { game() {}, bingo() {}, ask() {} });
  out.tonight = plate ? { due: plate.tone === "due", tone: plate.tone, n: sit.n, words: `Before you watch | ${strip.plateWords(plate.night.groups)}` } : null;
  if (!g) return out;
  const words = show.words;
  Object.assign(out, { ahead: g.ahead ?? null, lateNext: !!g.lateNext, held: g.revealFirst != null });
  // Something of this seat's that's in, in any game here, is what a tick may stand on.
  out.made = show.play.some((y) => (y.lineup?.set && y.lineup.starters.length) || y.pick?.pick || (y.sheet?.of && y.sheet.answered === y.sheet.of) || (y.call?.of && y.call.made === y.call.of));
  const ms = movesOf(g, { seasonId: show.header.seasonId, episode: words.ep, names: words.names, sport: null, when: (iso) => lockTime(Date.parse(iso)), draft: extra.draft, waivers: extra.waivers, twist: show.moves.find((m) => m.kind === "twist" && m.leagueId === leagueId) });
  const gl = glanceOf(g, { next: show.upNext?.number ?? null });
  const at = gl.now.locks ? lockTime(Date.parse(gl.now.locks)) : null;
  const until = g.ownPace || g.sheet?.late ? "Until you start watching" : at ? `${gl.now.state === "due" ? "Locks" : "Change until"} ${at}` : null;
  const mine = !g.over && !g.done;
  const pace = mine ? paceMove(g, (k) => epName({ ...words, ep: words.episode }, k, "short"), { draftHref: "", waiversHref: "" }) : null;
  const rows = mine ? cardMoves(ms, gl.now, { name: (id) => g.cast.find((c) => c.id === id)?.name ?? id, until, pace, own: !!g.ownPace, said: null, people: words.people.toLowerCase() }) : [];
  out.card = { due: rows.some((r) => r.due), words: rows.map((r) => `${r.due ? "DUE " : r.set ? "set " : ""}${r.title} / ${r.line} [${r.action}]`).join(" + ") || "(nothing)", held: g.revealFirst != null };
  out.glance = { due: gl.now.state === "due", state: gl.now.state, words: [gl.now.title, gl.now.sub].filter(Boolean).join(" / "), at: gl.now.locks ? Date.parse(gl.now.locks) : null };
  const steps = runSteps(show);
  out.run = { due: steps.some((x) => x.leagueId === leagueId), words: steps.map((x) => x.kind).join("+") };
  const p = show.home.shows.flatMap((x) => x.progress).find((x) => x.leagueId === leagueId);
  const me = p?.people.find((x) => x.userId === show.home.user.id);
  out.progress = me ? { set: !!(me.set ?? me.in ?? me.done), words: JSON.stringify(me) } : null;
  return out;
}

/** What the engine would still take from a seat that it hasn't given: [{ kind, episode, why }], each tried on the app's write routes. The
 *  first episode a route takes something for is the one to ask about: already given there, nothing's due (the next one's comes after). */
async function takes(x) {
  const { s, game, pid, ask, ids, seen, snap, extra } = x;
  const L = ids.leagues[game.id], season = ids.seasons[game.contextId].id, full = snap.games[game.id].state, out = [], refused = [];
  const p = S.piecesOf(full), view = S.GhostLogic.viewFor(full, pid, seen);
  const tryIt = async (kind, episode, method, url, body, landed, had = false) => {
    const r = await ask(method, url, body);
    const ok = r.status === 200 && (!landed || (await landed()));
    if (!(ok && had)) (ok ? out : refused).push({ kind, episode, ...(ok ? {} : { why: r.json?.error ?? `${r.status}` }) });
    return ok;
  };
  const stateNow = async () => (await x.pool.query("SELECT state FROM leagues WHERE id = $1", [L])).rows[0].state;
  // Not a team yet: a draft to start, a turn, a private pick. (The room's own state is the truth: draftView's.)
  const d = extra.draft;
  if (d && d.phase !== "done") {
    if (d.phase === "waiting" && !d.scheduledAt && pid === "alex" && !d.waits && !(d.startNeeds)) out.push({ kind: "draftStart", episode: null });
    else if (d.phase !== "waiting" && d.kind === "snake" && d.clock?.playerId === d.you) out.push({ kind: "draftTurn", episode: null });
    else if (d.phase !== "waiting" && d.kind !== "snake" && !d.locked.includes(d.you)) out.push({ kind: "blindDraft", episode: null });
  }
  // The episodes still theirs to see, up to the next to air (a route takes a pick for a later one too: nothing asks for that yet).
  const clock = Date.parse(snap.clock);
  const airs = new Map(snap.contexts[game.contextId].events.map((e) => [e.number, Date.parse(e.airAt)]));
  const coming = Math.min(...full.episodes.map((e) => e.number).filter((n) => airs.get(n) > clock), Infinity);
  const eps = full.episodes.filter((e) => e.number > seen && e.number <= coming && S.inPlay(full, e.number)).sort((a, b) => a.number - b.number);
  if (p.hasActiveRoster && !p.hasBestBall) {
    const alive = view.castaways.filter((c) => c.ownerIds.includes(pid) && c.status !== "eliminated").map((c) => c.id);
    const need = Math.min(S.ActiveRosterLogic.activeSlots(full), alive.length);
    for (const e of eps) {
      if (!need) break;
      const has = S.activeRosterLineupFor(view, e.id, pid).filter((id) => alive.includes(id));
      const cap = has.length >= need && S.ActiveRosterLogic.captainNeeded(view, e.id, pid);
      const body = { castawayIds: has.length >= need ? has : [...has, ...alive.filter((id) => !has.includes(id))].slice(0, need), ...(cap ? { captainId: has[0] } : {}) };
      if (await tryIt(cap ? "captain" : "lineup", e.number, "PUT", `/api/leagues/${L}/episodes/${e.id}/lineups/${pid}`, body, null, has.length >= need && !cap)) break;
    }
  }
  if (p.hasWeeklyPicks && !seatDone(full, pid)) {
    const each = S.gameOf(full).get.each || 1;
    for (const e of eps) {
      const el = S.pickEmEligibility(view, e.id, pid), had = S.PickEmLogic.picked(S.PickEmLogic.pickFor(view, e.id, pid)) || [];
      const want = Math.min(each, had.length + el.available.filter((id) => !had.includes(id)).length);
      if (el.out != null || !want) continue;
      const pick = [...had, ...el.available.filter((id) => !had.includes(id))].slice(0, want);
      const landed = async () => (S.PickEmLogic.picked(S.PickEmLogic.pickFor(await stateNow(), e.id, pid)) || []).length >= want;
      if (await tryIt("pick", e.number, "PUT", `/api/leagues/${L}/episodes/${e.id}/picks`, each > 1 ? { playerId: pid, castawayIds: pick } : { playerId: pid, castawayId: pick[0] }, landed, had.length >= want)) break;
      // Behind in a game played together: the pick open ahead of the locked week, made without spoilers.
      if (await tryIt("aheadPick", e.number, "PUT", `/api/leagues/${L}/episodes/${e.id}/picks`, { playerId: pid, castawayId: pick[0], blind: true }, null, had.length >= want)) break;
    }
  }
  // Questions: every one open and unanswered on the sheet, then one of them answered to see it's taken.
  if (S.AnswerLogic.questions(full).length && !p.hasCalls) {
    const q = await ask("GET", `/api/seasons/${season}/answers?league=${L}`);
    const none = (v) => v === null || v === undefined || (Array.isArray(v) && !v.length);
    const openQ = (q.json?.questions ?? []).filter((y) => y.status === "open" && none(y.mine));
    if (openQ.length) {
      const mine = Players.answerMoves(s, game.id, pid, 5).filter((a) => openQ.some((y) => y.id === a.question));
      let ok = null;
      for (const a of mine.slice(0, 3)) {
        if (openQ.find((y) => y.id === a.question)?.trivia) { ok = true; break; } // (its own sheet takes it: a question at a time)
        const r = await ask("POST", `/api/seasons/${season}/answers?league=${L}`, { episode: a.episode || q.json.episode, answers: { [a.question]: a.answer } });
        ok = r.status === 200;
        if (ok) break;
        refused.push({ kind: "questions", episode: a.episode, why: `${a.question}: ${r.json?.error}` });
      }
      // A bank's bets are one move, every bet optional: due until one is on.
      const bank = q.json.bank, staked = bank && (q.json.questions ?? []).some((y) => !none(y.mine) && y.mine.stake > 0);
      if (ok !== false && !staked) out.push({ kind: "questions", episode: q.json.episode, n: openQ.length, finale: openQ.every((y) => ["winner", "top3"].includes(y.id)), once: openQ.every((y) => y.asked === "once") });
    }
  }
  if (p.hasCalls)
    for (const e of eps) {
      const c = (await ask("GET", `/api/seasons/${season}/calls/${e.number}?couch=${ids.couchId}`)).json;
      if (c?.status !== "open" || !c.questions.length) continue;
      const left = c.questions.filter((y) => !c.mine[y.id]);
      if (left.length) out.push({ kind: "calls", episode: e.number, n: left.length });
      break;
    }
  if (p.hasGroupSlots) {
    const g = extra.show.play.find((y) => y.leagueId === L), o = g?.twists?.offered;
    if (o) {
      const slot = (o.slots ?? []).findIndex((y) => !(y?.groupId ?? y));
      const free = (o.groups ?? o.available ?? [])[0];
      if (slot >= 0 && free) await tryIt("groupSlot", o.episode ?? null, "PUT", `/api/leagues/${L}/episodes/${o.epId}/group-slots/${pid}`, { slot, groupId: free.id ?? free });
    }
  }
  // Somebody of theirs is out and teams are shared: somebody new there and then (AsYouGoLogic).
  const A = S.AsYouGoLogic, turn = A.on(full) ? A.window(full, pid, seen, clock) : null;
  const gap = turn ? A.open(S.GhostLogic.viewFor(full, pid, turn.after), pid, turn.after).lossIds[0] : null;
  if (gap) for (const c of S.availableFor(S.GhostLogic.viewFor(full, pid, turn.after), pid, "replace").slice(0, 15)) if (await tryIt("pickup", turn.after + 1, "POST", `/api/leagues/${L}/replace`, { drop: gap, add: c.id })) break;
  const w = extra.waivers;
  // After the claims run, whoever's still short takes someone free, first come, till the week closes.
  if (w && !w.revealFirst && w.stage === "processed" && w.replace.length && w.free.length) for (const f of w.free.slice(0, 15)) if (await tryIt("pickup", w.period.episode, "POST", `/api/leagues/${L}/waivers/free-agency`, { addId: f.id, dropId: w.replace[0] })) break;
  if (w && !w.revealFirst && w.stage === "open" && w.replace.length && !w.nobodyFree) {
    const claims = w.replace.filter((id) => !w.spots.find((y) => y.dropId === id)?.addIds.length);
    if (claims.length) for (const f of w.free.slice(0, 15)) if (await tryIt("pickup", w.period.episode, "PUT", `/api/leagues/${L}/waivers/claims`, { spot: { dropId: claims[0], addIds: [f.id] } })) break;
  }
  if (S.TwistLogic.of(full)) {
    const t = await ask("GET", `/api/leagues/${L}/twist`);
    if (t.json?.next?.youChoose && !t.json.next.choice) out.push({ kind: "twist", episode: t.json.next.episode });
  }
  // Which of them the screens ask for only later: once the episode before is watched, or, before it airs, once that one's results are in.
  const settled = (n) => n < S.startEpisode(full) || !!full.episodes.find((e) => e.number === n && S.episodeHasResults(e));
  for (const k of out) if (["lineup", "captain", "pick", "aheadPick", "calls"].includes(k.kind) && (airs.get(k.episode) <= clock ? seen < k.episode - 1 : !settled(k.episode - 1))) k.after = true;
  return { out, refused };
}

// What's been looked at and left, by where it happens (game/pace/moment/seat).
const KNOWN = [
  /^calls\/.*\/over\//, // Weekly Calls past the season's last episode, for somebody still behind: Home doesn't list them (BACKLOG 861).
  /\/own\/draft\/alex$/, // A draft in turns at your own pace: the show says "Draft together", Home doesn't (BACKLOG 863).
  /^norepeat\/strict\/over\//, // Out of a pool without having seen it: the strip still offers the next pick, Home has stopped (BACKLOG 865).
  /^guillotine\/own\/(finale|over)\//, // Replacements in a game at your own pace whose people are episodes apart (BACKLOG 864).
];
const RANK = ["quiet over a move", "due with nothing to do", "a time that's gone", "another episode", "a tick with nothing made"];
const TIMED = ["lineup", "captain", "pick", "aheadPick", "questions", "calls"];
/** Where the places disagree with what's true, for one seat in one game. `all`: what's true across the seat's games here (the strip is the
 *  show's, not a game's). */
function wrong(t, a, now, all) {
  const found = [];
  const add = (rank, place, words) => found.push({ rank, place, words });
  const why = t.refused.length ? ` (${t.refused[0].kind}: ${t.refused[0].why})` : "";
  for (const place of ["home", "strip", "card", "glance"]) {
    const x = a[place];
    if (!x) continue;
    let true_ = place === "strip" ? all : t.out;
    // The glance speaks for a game's own week: a draft, a claim, a twist and a week further on are said beside it. Weekly Calls has no card
    // of its own on the Games tab: its calls are in This week, off Home's list.
    if (place === "glance") true_ = true_.filter((k) => k.kind === "questions" || (TIMED.includes(k.kind) && k.kind !== "calls" && !a.ahead && !a.lateNext));
    if (place === "card") true_ = true_.filter((k) => k.kind !== "calls");
    const kinds = true_.map((k) => k.kind).join("+");
    // Further back than one behind, a route takes a move for an episode that's aired, but the screens ask once she's watched the one before it
    // (Home leads with that reveal): the strip may say it waits, or nothing, never that it's done. Before it airs, a lineup that stands from
    // last week is said to carry over: what's missing in it is news she hasn't had.
    const quiet = (k) => k.after || (a.ahead && a.ahead.has) || (place === "strip" && x.tone === "waits") || (place !== "strip" && a.strip.tone === "waits" && a.held);
    if (!x.due && true_.some((k) => !quiet(k) || (place === "strip" && x.tone === "set"))) add(0, place, `${kinds} open; it says "${x.words}"`);
    if (!true_.length && x.due) add(1, place, `nothing to give${why}; it says "${x.words}"`);
  }
  // Tonight's list is one episode's: only what's open for that one, and what has none of its own.
  const tonight = a.tonight ? all.filter((k) => !k.after && k.kind !== "draftStart" && k.kind !== "draftTurn" && k.kind !== "blindDraft" && (k.episode == null || k.episode === a.tonight.n)) : [];
  if (a.tonight && !a.tonight.due && tonight.length && !a.held) add(0, "tonight", `${tonight.map((k) => k.kind).join("+")} open; it says "${a.tonight.words}"`);
  if (a.tonight?.tone === "set" && !a.made) add(4, "tonight", `"${a.tonight.words}"`);
  if (a.home.at != null && a.home.at < now) add(2, "home", `"${a.home.words}"`);
  for (const m of a.home.items) {
    const k = t.out.find((y) => (m.captain ? "captain" : m.kind) === (y.kind === "aheadPick" ? "pick" : y.kind));
    if (k && !k.after && k.episode && m.episode && m.episode !== k.episode && m.kind !== "pickup") add(3, "home", `${m.kind} is for another episode than the one that's open`);
  }
  if (a.strip.tone === "set" && !a.made) add(4, "strip", `"${a.strip.words}"`);
  return found;
}

(async () => {
  const out = [];
  const A = open();
  const pool = A.load("src/lib/server/pool.ts").pool;
  const quiet = console.log;
  const only = list("games", "");
  const games = Gallery.galleryFor(season.page).filter((b) => b.state === "plays" && (!only.length || only.includes(b.id)));
  for (const b of games)
    for (const pace of PACES) {
      const t0 = Date.now();
      let d;
      try {
        d = Def.build(season, { base: b.id, gameId: b.id, seed: 7 });
        d.games[0].timing = pace === "own" ? "own-pace" : "live-only";
      } catch (e) {
        quiet(`${b.id} ${pace}: can't build (${e.message})`);
        continue;
      }
      let s, ids;
      const at = {};
      try {
        s = R.open(d);
        const doc = s.export().input;
        const w = Season.walk(s, { resultsFor: results, seed: 7 });
        const snap0 = s.snapshot();
        ids = await Live.up(snap0, doc);
        const asks = {};
        for (const pid of SEATS) asks[pid] = await A.signIn(ids.users[pid].username, Live.PASSWORD);
        const top = w.top;
        /** Writes the case as it stands (or `snap`), then reads and tries every seat. */
        const look = async (moment, snap = s.snapshot()) => {
          if (!MOMENTS.includes(moment)) return;
          const copy = JSON.parse(JSON.stringify(snap));
          for (const g of doc.games) if (pace === "live") delete copy.games[g.id].state.settings.lockAtAir;
          const shift = Date.now() - Date.parse(copy.clock);
          s.calendar?.(shift);
          const sync = () => timed("sync", Live.sync(ids, copy, doc, shift));
          await sync();
          const seasonId = ids.seasons[top.contextId].id;
          // What the hourly job would push, a day before and two hours before.
          const lines = [];
          console.log = (l) => lines.push(String(l));
          try {
            await timed("push", runReminders(pool, { dry: true, leagueIds: Object.values(ids.leagues) }));
          } finally {
            console.log = quiet;
          }
          const seats = [], t1 = performance.now();
          for (const pid of SEATS) {
            const ask = asks[pid];
            const [play, space] = [await ask("GET", `/api/seasons/${seasonId}/games?couch=${ids.couchId}`), await ask("GET", `/api/seasons/${seasonId}/space?couch=${ids.couchId}`)];
            const home = await ask("GET", "/api/me/home");
            if ([play, space, home].some((r) => r.status !== 200)) throw new Error(`${moment} ${pid}: ${[play, space, home].map((r) => r.status + " " + (r.json?.error ?? "")).join(", ")}`);
            const show = showOf(home.json, space.json, play.json, seasonId);
            const drafts = (await ask("GET", `/api/seasons/${seasonId}/draft?couch=${ids.couchId}`)).json?.games ?? [];
            const waivers = (await ask("GET", `/api/seasons/${seasonId}/waivers?couch=${ids.couchId}`)).json?.games ?? [];
            seats.push({ pid, show, drafts, waivers, seen: copy.contexts[top.contextId].marks.find((m) => m.personId === pid).through });
          }
          spent.reads = (spent.reads ?? 0) + performance.now() - t1;
          for (const x of seats) {
            const rows = [];
            for (const g of doc.games.filter((y) => !y.spec.stages)) {
              const L = ids.leagues[g.id];
              const extra = { show: x.show, draft: x.drafts.find((y) => y.leagueId === L), waivers: x.waivers.find((y) => y.leagueId === L) };
              const a = said(x.show, L, extra);
              a.push = lines.filter((l) => l.includes(ids.users[x.pid].id)).map((l) => l.replace(/^.* -- /, "")).join(" + ") || null;
              const t = await timed("takes", takes({ s, game: g, pid: x.pid, ask: asks[x.pid], ids, seen: x.seen, snap: copy, extra, pool }));
              rows.push({ game: g.id, pace, moment, seat: x.pid, truth: t.out, refused: t.refused, said: a });
              if (SAY) quiet(`${b.id} ${pace} ${moment} ${x.pid}: takes ${t.out.map((k) => `${k.kind}${k.episode ?? ""}`).join("+") || "nothing"}${t.refused.length ? ` (refused ${t.refused.map((k) => `${k.kind}${k.episode ?? ""}: ${k.why}`).join("; ")})` : ""}\n   home   ${a.home.words || "-"}\n   strip  [${a.strip.tone}] ${a.strip.words}\n   card   ${a.card?.words}\n   glance [${a.glance?.state}] ${a.glance?.words}\n   run    ${a.run?.words || "-"}   who's set ${a.progress?.words ?? "-"}\n   push   ${a.push ?? "-"}`);
              if (t.out.length) await sync();
            }
            const all = rows.flatMap((y) => y.truth);
            for (const y of rows) out.push({ ...y, bad: wrong({ out: y.truth, refused: y.refused }, y.said, Date.now(), all) });
          }
        };
        const clock = (n, ms) => w.must({ type: "clock", at: new Date(Date.parse(w.events().find((e) => e.number === n).airAt) + ms).toISOString() });
        const kinds = S.gameOf(snap0.games[top.id].state).get;
        if (MOMENTS.includes("draft") && kinds.by === "draft") {
          const sn = s.snapshot();
          const st = sn.games[top.id].state;
          if (Season.isBlind(st)) await look("draft", Season.draftOpenAtStart(sn, top.id));
          else {
            for (const c of st.castaways) c.ownerIds = [];
            Object.assign(st, { draftPicksMade: 0, draftLog: [] });
            delete st.draftStartedAt;
            await look("draft", sn);
          }
        }
        await look("start");
        // Two episodes played by everybody, then two more that jordan and sam haven't all watched.
        for (let n = w.first; n < w.first + 4; n++) {
          if (w.over()) break;
          Players.play(s, w.people, 7);
          w.night(n, SEATS.filter((p) => n <= w.first + 3 - BEHIND[p]));
        }
        const next = w.first + 4;
        if (!w.over() && next <= w.last) {
          Players.play(s, ["riley"], 7);
          await look("open");
          clock(next, -3 * HOUR);
          await look("soon");
          clock(next, HOUR / 6);
          await look("on");
          clock(next, 5 * HOUR);
          await look("aired");
        }
        if (MOMENTS.includes("finale") || MOMENTS.includes("over")) {
          for (let n = next; n < w.last && !w.over(); n++) {
            Players.play(s, w.people, 7);
            w.night(n, SEATS.filter((p) => n <= w.last - 1 - BEHIND[p]));
            for (const p of SEATS) while (w.markOf(p) < n - BEHIND[p] && s.apply({ type: "reveal", contextId: w.ctxId, personId: p }).status === "accepted");
          }
          if (!w.over()) {
            Players.play(s, ["riley"], 7);
            await look("finale");
            w.night(w.last, SEATS.filter((p) => !BEHIND[p]));
          }
          await look("over");
        }
        void at;
      } catch (e) {
        quiet(`${b.id} ${pace}: stopped (${String(e.stack || e).split("\n").slice(0, 3).join(" ")})`);
        out.push({ game: b.id, pace, stopped: String(e.message || e) });
      } finally {
        console.log = quiet;
        if (ids) await Live.down(ids.key).catch((e) => quiet("down:", e.message));
        s?.dispose();
      }
      const mine = out.filter((r) => r.game && (r.game === b.id || r.game.startsWith(b.id)) && r.pace === pace);
      quiet(`${b.id} ${pace}: ${mine.length} seats, ${mine.reduce((n, r) => n + (r.bad?.length ?? 0), 0)} disagreements, ${Math.round((Date.now() - t0) / 1000)}s, ${Math.round(process.memoryUsage().rss / 1048576)} MB`);
    }
  if (SAY) quiet(Object.entries(spent).map(([k, v]) => `${k} ${Math.round(v / 100) / 10}s`).join(" · "));
  const file = opt("out", ".ui-atlas/due/run.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  const groups = new Map();
  for (const r of out)
    for (const f of r.bad ?? []) {
      const k = `${f.rank}|${f.place}|${r.truth.map((t) => t.kind).join("+")}|${f.words.replace(/\d+/g, "#")}`;
      if (!groups.has(k)) groups.set(k, { f, at: [] });
      groups.get(k).at.push(`${r.game}/${r.pace}/${r.moment}/${r.seat}`);
    }
  for (const [, { f, at }] of [...groups].sort((x, y) => x[1].f.rank - y[1].f.rank || y[1].at.length - x[1].at.length)) quiet(`${RANK[f.rank]} · ${f.place} · ${at.length}×: ${f.words}\n     ${at.slice(0, 4).join("  ")}`);
  const n = [...groups.values()].reduce((a, g) => a + g.at.filter((x) => !KNOWN.some((k) => k.test(x))).length, 0);
  quiet(`\n${out.length} seats looked at, ${groups.size} kinds of disagreement, ${n} not known already`);
  await Live.close().catch(() => {});
  await A.close();
  process.exit(n ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
