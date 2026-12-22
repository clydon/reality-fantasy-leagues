// When a sports lineup needs you: the ONE rule (lane 6 parts 56 and 57), which every place that says a lineup is due reads, so they
// can't disagree: the reminder (server/sports/lineup-pushes.ts), your moves (action-items.js: Home's hero, the league's rows, Tonight's
// strip) and the game's own page (game-view.ts `lineupDue`). Its words are lineup-words.ts's (the push's, game-push.ts lineupPush).
// Pure: a league's state as it stands, with the week's games stamped (air-times.ts: each game's start, each holding's games, the teams
// on a bye) and each player's injury and last name (cast-props.ts). Plain CommonJS so the reminder job can require action-items.js
// under bare node. Types in lineup-due.d.ts.
//
// Always the live state, never a seat's view at its mark: rule 2 (GhostLogic.kicksOff) locks a sport's lineup at the real starts for
// everyone, so a seat behind still sets this week's. Nor does it need the season's box scores stamped: a week is over once its last game
// has started, which is how it's told from the open one (part 57: your moves read a state without them, whose current episode is the
// first with no results stored, so every sports season past Week 1 read as locked and Home said "All set"). It says a week, a slot, a
// lock and roster news (a bye, who's ruled out), never a result. The one thing it reads at the seat's mark is whether they can still
// score (seat-done.js: out of the playoffs asks for nothing), from the finals lineup-stamp.ts stamps once the playoffs are on.
//
// What needs you, on the first week still open (a lineup locking at each game: the week until its last game starts):
//   unset   no lineup at all: none set this week and none carried in (a full lineup carried in from last week is set: the user,
//           2026-11-19, db/reminders.js's rule for shows)
//   empty   a starter's slot with nobody in it, while someone on the bench could still go in (lineup-view.ts lineupStatus's `need`)
//   bye     a starter whose team is on a bye (ep.byeTeams); idle: whose team has no game in the week (a day's slate)
//   out     a starter the roster rules out (ruled-out.js: O, IR, PUP, a suspension, baseball's IL)
// Each with its lock: a starter ruled out, his own game's start; anything else, the lineup's next lock (the first game still to start
// among the seat's own players: past it, one of them can't move); null for a week whose games aren't listed yet. Never a starter whose
// game has begun.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const StateLogic = require("../game/state-logic.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { ruledOut } = require("./ruled-out.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { seatDone } = require("../game/seat-done.js");

const AR = StateLogic.ActiveRosterLogic;

/** Whether a game's lineup is this rule's: a season lineup scored by a sport's stats (rule 2: its locks are the real calendar's). */
function sportLineup(state) {
  return StateLogic.StatsLogic.on(state) && !!StateLogic.piecesOf(state).hasActiveRoster;
}

/** The game's starts in a week (ms) for a holding, sorted; [] when it has none stamped. */
function startsOf(ep, id) {
  return ((ep.holdingGames ?? {})[id] ?? [])
    .map((e) => Date.parse(ep.gameStarts?.[e]?.at ?? ""))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
}

/** The week a seat's lineup is still open for at `now`: the first in play, not over, not locked, with a lock still ahead; else the
 *  first whose games aren't listed yet (a league's games are linked a week or so ahead), which has no lock to say. */
function openWeek(state, now) {
  const eps = [...state.episodes].sort((a, b) => a.number - b.number);
  let unlisted = null;
  for (const ep of eps) {
    if (!StateLogic.inPlay(state, ep.number) || StateLogic.episodeHasResults(ep) || AR.isLineupLocked(state, ep.id, now)) continue;
    if (AR.eachGame(state, ep)) {
      if (Object.values(ep.gameStarts ?? {}).some((g) => Date.parse(g.at) > now)) return ep;
      continue;
    }
    const at = Date.parse(ep.locksAt ?? ep.airsAt ?? "");
    if (!Number.isFinite(at)) unlisted ??= ep;
    else if (at > now) return ep;
  }
  return unlisted;
}

/**
 * What a seat's lineup needs on its open week at `now`, each with its lock; null for a game with no lineup (not a season lineup scored
 * by a sport's stats), a seat that doesn't play (a computer player, knocked out), can't score any more (seat-done.js, the one rule every
 * ask reads: out of a head to head's playoffs, at its mark `seen` where it's given, so the ask going never tells someone behind) or has
 * no team yet, or no week open. [] when it's fine.
 */
function lineupNeeds(state, playerId, now, seen) {
  if (!sportLineup(state)) return null;
  const slots = AR.activeSlots(state);
  if (!slots) return null;
  const p = StateLogic.getPlayer(state, playerId);
  if (!p || p.automated || p.disabled || p.active === false || p.ghost || StateLogic.KnockoutLogic.outs(state).has(playerId) || seatDone(state, playerId, seen)) return null;
  const held = state.castaways.filter((c) => c.status === "active" && (c.ownerIds ?? []).includes(playerId)).map((c) => c.id);
  if (!held.length) return null;
  const ep = openWeek(state, now);
  if (!ep) return null;
  const read = (needs) => ({ episode: ep.number, epId: ep.id, needs });
  const each = AR.eachGame(state, ep);
  // The lineup's next lock: the first game still to start among the seat's own players (else the week's), or the week's one lock.
  const ahead = (ts) => ts.filter((t) => t > now);
  const mine = ahead(held.flatMap((id) => startsOf(ep, id)));
  const at = each
    ? Math.min(...(mine.length ? mine : ahead(Object.values(ep.gameStarts ?? {}).map((g) => Date.parse(g.at)))))
    : Date.parse(ep.locksAt ?? ep.airsAt ?? "");
  const lineupLock = Number.isFinite(at) ? at : null;
  if (lineupLock !== null && lineupLock <= now) return read([]);
  const lineup = AR.lineupFor(state, ep.id, playerId);
  if (!lineup.length) return read([{ kind: "unset", id: "unset", lock: lineupLock }]);
  const needs = [];
  // Empty slots, by the slots' own labels where the game has them: as many as someone on the bench could still fill.
  if (StateLogic.SlotLogic.on(state)) {
    StateLogic.SlotLogic.assignment(state, lineup).forEach((s, i) => {
      if (!s.id) needs.push({ kind: "empty", id: `empty-${i}`, slot: s.label || null, lock: lineupLock });
    });
  } else for (let i = lineup.length; i < slots; i++) needs.push({ kind: "empty", id: `empty-${i}`, slot: null, lock: lineupLock });
  needs.splice(held.filter((id) => !lineup.includes(id) && !(each && AR.heldLocked(ep, id, now))).length);
  const byes = new Set(ep.byeTeams ?? []);
  const stamped = each && Object.keys(ep.holdingGames ?? {}).length > 0;
  const injuries = state.castInjuries ?? {};
  for (const id of lineup) {
    if (each && AR.heldLocked(ep, id, now)) continue;
    const c = StateLogic.getCastaway(state, id);
    const team = c?.tribeId ? StateLogic.getTribe(state, c.tribeId)?.name : undefined;
    const starts = startsOf(ep, id);
    // The starter as the words name him: his name, and the roster's last name where the read stamps it (castLast).
    const who = { castawayId: id, name: String(c?.name ?? "A starter"), last: state.castLast?.[id] ?? null };
    if (team && byes.has(team)) needs.push({ kind: "bye", id: `bye-${id}`, ...who, lock: lineupLock });
    else if (stamped && !starts.length) needs.push({ kind: "idle", id: `idle-${id}`, ...who, lock: lineupLock });
    else if (ruledOut(injuries[id]?.code)) {
      // His own game's start (a lineup locking at each game: once it has begun he can't move, and heldLocked skipped him).
      const lock = each ? ahead(starts)[0] : lineupLock;
      if (lock !== undefined) needs.push({ kind: "out", id: `out-${id}`, ...who, code: injuries[id].code, lock });
    }
  }
  return read(needs);
}

/** The first lock among some needs (ms), or null when none has one. */
function firstLock(needs) {
  const at = needs.map((n) => n.lock).filter((t) => t !== null);
  return at.length ? Math.min(...at) : null;
}

/** The needs whose lock is within `lead` ms of `now`, and not yet told (`told`: their ids), soonest first. */
function dueNeeds(needs, now, lead, told = new Set()) {
  return needs.filter((n) => n.lock !== null && n.lock > now && n.lock - now <= lead && !told.has(n.id)).sort((a, b) => a.lock - b.lock);
}

/** A reminder's key (lineup-pushes.ts): the league, the week and the problems told, and the first lock, after which the bell drops it
 *  (notify-prefs.ts reminderHolds): "slineup:<league>:w12-bye-c1+out-c2:<lock ms>". `needs`: soonest first (dueNeeds). */
function needKey(league, week, needs) {
  return `slineup:${league}:w${week}-${needs.map((n) => n.id).join("+")}:${needs[0].lock}`;
}

/** The problems a key told, for its week ("slineup:<league>:w12-bye-c1+out-c2:<lock>" → bye-c1, out-c2); [] for another week's. */
function toldIn(key, week) {
  const m = /^slineup:[^:]+:w(\d+)-([^:]+):\d+$/.exec(key);
  return m && Number(m[1]) === week ? m[2].split("+") : [];
}

module.exports = { sportLineup, openWeek, lineupNeeds, firstLock, dueNeeds, needKey, toldIn };
