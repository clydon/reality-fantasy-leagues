// Every push mid-season waivers send (docs/PLAN-midseason-waivers.md, phase 3; the canvas's board 11),
// in one place: who hears what when a week processes, the reminders six hours before it does, a
// commissioner's Nudge, the line the results push gains when results open a week, and (waivers v2,
// docs/PLAN-waivers-v2.md phase 3) "Waiver window open" when the commissioner opens, changes or turns
// off a window, with a notice to anyone whose claim it trimmed.
//
// Plain CommonJS, like waivers.js beside it: withLeagueLock (db.ts) sends "Waivers processed" when a
// week processes during a request (lazily, or on Process now), and the hourly job (db/waivers.js) when
// it processes one on schedule with nobody looking. Both call sendProcessed, so a week is announced
// once, by whoever processed it. Keep it free of Next.js imports.
//
// Spoilers: whether you're owed a pickup says one of yours left, so nothing here names a castaway, or
// says you're owed anything, to someone who hasn't revealed the week's episode. They get the same
// words whatever happened ("Waivers processed", "reveal Episode 3 before then"), and they get them
// every week, owed or not, so even being sent one gives nothing away.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const StateLogic = require("../game/state-logic.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { calledOf } = require("../game/cast-name.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { seasonTail } = require("../game/season-name.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { askedToReplace, seatDone } = require("../game/seat-done.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { sendPush } = require("./push-core.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { windowLine } = require("../game/waiver-words.js");

const W = StateLogic.WaiverLogic;
const HOUR = 3600 * 1000;
// How long before processing the reminder goes out.
const REMIND_BEFORE = 6 * HOUR;
const DEFAULT_TZ = "America/New_York";

// ---- Times: in the reader's own zone when their phone has said it (user_settings.tz, step 15 part 2), else the season's ----

/** The league's season (the new design's links go to it) and its time zone, the one its air times are in. */
async function seasonOf(db, state) {
  const { showId, wikiSeason } = state.settings || {};
  if (!showId || wikiSeason == null) return { id: null, tz: DEFAULT_TZ, label: null };
  const { rows } = await db.query(
    "SELECT ss.id, ss.air_tz, s.name AS show_name, ss.season_number, ss.called FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug=$1 AND ss.season_number=$2",
    [showId, wikiSeason]
  );
  const r = rows[0];
  // "Survivor 51": where a push is from, first in its body (the design round's step 8: one grammar for every push).
  const label = r && r.show_name ? `${String(r.show_name).replace(/\s*\([^)]*\)\s*$/, "").replace(/^The /, "")}${seasonTail({ seasonNumber: r.season_number, seasonCalled: r.called })}` : null;
  return { id: (r && r.id) || null, tz: (r && r.air_tz) || DEFAULT_TZ, label };
}

/** The league's season's time zone. */
async function seasonTz(db, state) {
  return (await seasonOf(db, state)).tz;
}

/** The new design's Waivers page for the league's season. */
function waiversNext(seasonId) {
  return seasonId ? `/show/${seasonId}/waivers` : "/home";
}

/** A week's run itself (its beats, then the page): `?page=waivers-run&wv=<league>` on the Waivers page. */
function runNext(seasonId, leagueId) {
  return seasonId ? `/show/${seasonId}/waivers?page=waivers-run&wv=${encodeURIComponent(leagueId)}` : "/home";
}

/** "Survivor 51 · Couch Cup": a push's body leads with where it's from. */
const where = (label, name) => [label, name].filter(Boolean).join(" · ");

/** "Tue 8:00 PM EDT"; `day: false` gives "8:00 PM EDT". */
function clock(iso, tz, day = true) {
  const text = new Intl.DateTimeFormat("en-US", {
    timeZone: tz || DEFAULT_TZ,
    weekday: day ? "short" : undefined,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
  return text.replace(", ", " ");
}

function andList(items) {
  return items.length <= 1 ? items[0] || "" : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function firstName(state, id) {
  const c = StateLogic.getCastaway(state, id);
  return c ? calledOf(c) : "someone";
}

async function leagueName(db, leagueId) {
  const { rows } = await db.query("SELECT name FROM leagues WHERE id=$1", [leagueId]);
  return (rows[0] && rows[0].name) || "your league";
}

// ---- Who's in it ----

/**
 * Everyone in this league's waivers who has an account, with how far they've revealed: `seen` is
 * their mark (results-seen.ts), Infinity when they see results as they come (Account settings), -1 when
 * they've no mark yet (never opened the league since spoiler protection: treated as not revealed, the
 * safe way round). A late joiner always goes by their mark. Computer players and seats with no
 * account have nobody to tell. `done`: they can't score any more, as far as they've seen (seat-done.js), so no push asks them for a
 * claim or offers a swap; a claim they'd put in anyway still says how it went.
 */
async function members(db, leagueId, state) {
  const { rows } = await db.query(
    // When results show: the season's own choice (settings Round 2, A7), else the account's (guard.ts MEMBER_IMMEDIATE_SQL).
    `SELECT m.user_id, m.player_id, m.results_seen_through, us.tz,
            COALESCE((SELECT f.results = 'now' FROM show_follows f
                JOIN shows rs ON rs.slug = l.settings->>'showId'
                JOIN show_seasons rss ON rss.show_id = rs.id AND rss.season_number::text = l.settings->>'wikiSeason'
               WHERE f.user_id = m.user_id AND f.season_id = rss.id AND f.results IS NOT NULL), us.show_results_immediately, false) AS immediate
       FROM league_memberships m JOIN leagues l ON l.id = m.league_id LEFT JOIN user_settings us ON us.user_id = m.user_id
      WHERE m.league_id=$1 AND m.player_id IS NOT NULL`,
    [leagueId]
  );
  const rotation = new Set(W.rotation(state));
  return rows
    .filter((r) => rotation.has(r.player_id))
    .map((r) => {
      const late = StateLogic.GhostLogic.lateJoinOf(state, r.player_id);
      const mark = Number.isInteger(r.results_seen_through) ? r.results_seen_through : -1;
      const seen = r.immediate && !late ? Infinity : mark;
      return { userId: r.user_id, playerId: r.player_id, seen, tz: r.tz || null, done: !!seatDone(state, r.player_id, seen) };
    });
}

// ---- Waivers processed ----

/** Where a week stands before a mutation, to tell afterwards whether it just processed. */
function snapshot(state) {
  const p = W.current(state);
  return p ? { id: p.id, runAt: p.run ? p.run.at : null } : null;
}

/** The week that processed since `before` and is still in free agency, else null. A week that
 *  processed and closed in one go (a later episode's results arrived) has nothing left to announce. */
function justProcessed(before, state) {
  const p = W.enabled(state) ? W.current(state) : null;
  if (!p || p.phase !== "processed" || !p.run) return null;
  if (before && before.id === p.id && before.runAt === p.run.at) return null;
  return p;
}

/**
 * One message per member for a week that just processed, or none for them. Not revealed: the same
 * "Waivers processed" for everyone. Revealed: who you got, or that your claims missed, or that a
 * pickup's still yours to make; nothing at all for someone the week didn't touch, except on an
 * add/drop week with free agency, where an unused add/drop is still theirs.
 * In the bell's grammar (lane 7 part 14): the game and what happened, then what's left to do, on a line each ("Couch Cup: you got Ori" / "On
 * your team for Ep 6"); four games that got Jelly said "You got Jelly" four times.
 */
function processedMessages(state, period, name, people, label = null) {
  const n = period.episode;
  const fa = W.freeAgencyOn(state);
  const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const out = [];
  // Step 2.5 (docs/PLAN-sports-ready.md): a game day's period (waivers every game day) tells only who got someone or missed: a push a
  // day to everyone ("waivers ran", "reveal first") would be noise.
  const daily = !!period.day;
  for (const m of people) {
    if (m.done && !period.run.results.some((r) => r.playerId === m.playerId && (r.outcome === "got" || r.outcome === "missed"))) continue;
    if (m.seen < n) {
      if (daily) continue;
      out.push({ userId: m.userId, message: { title: `${name}: waivers ran`, body: [label, `reveal Ep ${n} to see every move`].filter(Boolean).join(" · "), run: false } });
      continue;
    }
    const mine = period.run.results.filter((r) => r.playerId === m.playerId);
    const got = mine.filter((r) => r.outcome === "got" && r.castawayId);
    const missed = mine.some((r) => r.outcome === "missed");
    const left = m.done ? { count: 0 } : W.replacementsOwed(state, m.playerId, period);
    const owed = left.count;
    const until = `Ep ${n + 1} ${period.closesAt ? "airs" : "is in"}`;
    const fill = W.freeAgencyOn(state)
      ? `pick a free agent before ${until}`
      : W.autoFillOn(state)
        ? `the top free agent comes in when ${until}`
        : "no claim, no replacement this week";
    let title;
    let body;
    if (got.length) {
      title = `${name}: you got ${andList(got.map((r) => firstName(state, r.castawayId)))}`;
      body = owed ? `${owed} more to replace before ${until}` : `On your team for Ep ${n + 1}`;
    } else if (missed) {
      // Who it was for, their first choice (lane 7 part 14): "Your claim didn't go through" left them to work out which.
      const wanted = [...new Set(mine.filter((r) => r.outcome === "missed").flatMap((r) => (r.passed || []).map((x) => x.castawayId)))].slice(0, 1);
      title = `${name}: ${wanted.length ? `you didn’t get ${firstName(state, wanted[0])}` : "your claim didn’t go through"}`;
      body = `Someone ahead of you did${owed ? ` · ${fill}` : ""}`;
    } else if (owed) {
      title = `${name}: still ${owed === 1 ? "someone" : owed} to replace`;
      body = cap(fill);
    } else if (left.nobodyFree) {
      title = `${name}: your spot stays empty`;
      body = `Nobody free you can have before ${until}`;
    } else if (!daily && fa && W.swapsLeft(state, period, m.playerId) > 0) {
      title = `${name}: swaps are still open`;
      body = `One of yours for a free agent, until ${until}`;
    } else continue;
    out.push({ userId: m.userId, message: { title, body: body.trim(), run: true } });
  }
  return out;
}

/** Sends "Waivers processed" for `period`. Never throws (it runs after the write has committed). */
async function sendProcessed(db, leagueId, state, period, opts = {}) {
  try {
    const [name, people, season] = await Promise.all([leagueName(db, leagueId), members(db, leagueId, state), seasonOf(db, state)]);
    const msgs = processedMessages(state, period, name, people, season.label);
    for (const { userId, message } of msgs) {
      // Someone who's seen the episode opens the run itself; anyone else the Waivers page, which asks them to reveal first.
      const { run, ...words } = message;
      const full = { ...words, next: run ? runNext(season.id, leagueId) : waiversNext(season.id), tag: `waivers-${leagueId}`, key: `wran:${leagueId}:${period.id}:${Date.parse(period.run.at) || 0}`, seasonId: season.id };
      if (opts.log) opts.log(`${opts.dry ? "(dry) " : ""}${userId} -- ${full.title}: ${full.body}`);
      if (!opts.dry) await sendPush(db, [userId], "waivers", full, { seasonId: season.id });
    }
    return msgs.length;
  } catch (e) {
    console.error(`[waivers] processed push for ${leagueId} failed:`, e && e.message);
    return 0;
  }
}

// ---- One-of-a-kind teams, live: a pick that waited its turn is settled (StateLogic.AsYouGoLogic) ----

/** The picks that had waited and were theirs by now, before a mutation: to tell afterwards which it settled. */
function settledSoFar(state) {
  const ms = state.midSeason || {};
  return { ids: new Set((ms.log || []).filter((tx) => tx.waited).map((tx) => tx.id)), stayed: ms.queue ? `${ms.queue.after}:${(ms.queue.stayed || []).length}` : "" };
}

/** What's settled since `before`: [{ playerId, tx }], or a swap that didn't happen, [{ playerId, stayed }]. */
function justSettled(before, state) {
  const ms = state.midSeason || {};
  const q = ms.queue;
  const [after, had] = before.stayed.split(":").map(Number);
  return [
    ...(ms.log || []).filter((tx) => tx.waited && !before.ids.has(tx.id)).map((tx) => ({ playerId: tx.playerId, tx })),
    ...(q && q.stayed ? q.stayed.slice(q.after === after ? had : 0) : []).map((stayed) => ({ playerId: stayed.playerId, stayed })),
  ];
}

/** One line each, said once, when it's settled: "Kilby’s in for Rob"; or, where whoever goes first took who they'd picked, "Linnea’s in for Rob" and "Rose picked
 *  Kilby first". (They've picked, so they've seen the episode.) */
function settledMessage(state, x) {
  const friend = (id) => (StateLogic.getPlayer(state, id) || {}).name || "Somebody";
  const first = x.stayed ? x.stayed.wanted && { castawayId: x.stayed.wanted, byPlayerId: x.stayed.byPlayerId } : (x.tx.passed || [])[0];
  const beat = first ? `${first.byPlayerId ? `${friend(first.byPlayerId)} picked ${firstName(state, first.castawayId)} first` : `${firstName(state, first.castawayId)} had gone`}` : null;
  if (x.stayed) return { title: `${firstName(state, x.stayed.castawayId)} stays on your team`, beat };
  return { title: `${firstName(state, x.tx.addedCastawayId)}’s in for ${firstName(state, x.tx.droppedCastawayId)}`, beat };
}

/** Tells each person what's settled of theirs (justSettled), once it's committed; `opts.except`, whoever's own tap settled it, is looking at it. Never throws. */
async function sendSettled(db, leagueId, state, settled, opts = {}) {
  try {
    const seats = [...new Set(settled.map((x) => x.playerId))];
    const [name, season, { rows }] = await Promise.all([
      leagueName(db, leagueId),
      seasonOf(db, state),
      db.query("SELECT user_id, player_id FROM league_memberships WHERE league_id=$1 AND player_id = ANY($2::text[])", [leagueId, seats]),
    ]);
    let sent = 0;
    for (const x of settled) {
      const { title, beat } = settledMessage(state, x);
      for (const { user_id: userId } of rows.filter((r) => r.player_id === x.playerId && r.user_id !== opts.except)) {
        const message = {
          title,
          body: [beat, where(season.label, name)].filter(Boolean).join(" · "),
          next: season.id ? `/show/${season.id}/game/${leagueId}?moves=replace&game=${leagueId}` : "/home",
          tag: `replace-${leagueId}`,
          key: `came:${leagueId}:${x.tx ? x.tx.id : `${state.midSeason.queue.after}-${x.stayed.castawayId}`}`,
          seasonId: season.id,
        };
        if (opts.log) opts.log(`${opts.dry ? "(dry) " : ""}${userId} -- ${message.title}: ${message.body}`);
        if (!opts.dry) await sendPush(db, [userId], "waivers", message, { seasonId: season.id });
        sent++;
      }
    }
    return sent;
  } catch (e) {
    console.error(`[waivers] settled push for ${leagueId} failed:`, e && e.message);
    return 0;
  }
}

// ---- Six hours before processing ----

/**
 * The reminders before a week processes (once each, reminder_log): anyone owed a pickup with no claim
 * in hears they have one to claim; anyone who hasn't revealed the episode hears to reveal it first,
 * owed or not. An optional swap is never a push (the user, 2026-12-23: optional things mustn't become noise): the show's screens
 * say one's open. A held week (after an Undo) has no time to remind about. Returns how many were sent.
 */
async function remindWaivers(db, league, now, opts = {}) {
  const state = league.state;
  const p = W.enabled(state) ? W.current(state) : null;
  if (!p || p.phase !== "open" || p.hold || !p.processAt) return 0;
  // Step 2.5: a game day's period reminds nobody (nobody's owed a replacement in a sport; a reminder a day would be noise).
  if (p.day) return 0;
  const left = Date.parse(p.processAt) - now;
  if (!(left > 0 && left <= REMIND_BEFORE)) return 0;
  const n = p.episode;
  const season = await seasonOf(db, state);
  let sent = 0;
  for (const m of await members(db, league.id, state)) {
    if (m.done) continue;
    let kind;
    let title;
    let body;
    const due = clock(p.processAt, m.tz || season.tz, false);
    const at = where(season.label, league.name);
    const owed = m.seen < n ? null : askedToReplace(state, m.playerId, p, Number.isFinite(m.seen) ? m.seen : null);
    if (m.seen < n) {
      // Never who to replace before they've revealed: that would give away who went home.
      kind = "waiverReveal";
      title = `Ep ${n} waivers close at ${due}`;
      body = `${at} · Reveal Ep ${n} first to claim`;
    } else if (owed.count && !p.claimsIn.includes(m.playerId)) {
      kind = "waiverPickup";
      // The strip's own words for the move (step 8: the same move, the same words everywhere).
      title = W.fillsSpots(state, p) ? `Fill ${owed.count === 1 ? "a spot" : `${owed.count} spots`} by ${due}` : `Replace ${andList(owed.lossIds.map((id) => firstName(state, id)))} by ${due}`;
      body = `${at} · ${W.autoFillOn(state) ? "Or the best one free joins your team" : "Or the spot stays empty"}`;
    } else continue;
    if (!opts.dry) {
      const { rowCount } = await db.query(
        `INSERT INTO reminder_log (user_id, league_id, kind, episode_number, reminder_window)
         VALUES ($1,$2,$3,$4,'6h') ON CONFLICT DO NOTHING`,
        [m.userId, league.id, kind, n]
      );
      if (!rowCount) continue;
    }
    const message = {
      title,
      body,
      next: waiversNext(season.id),
      tag: `waivers-${league.id}`,
      seasonId: season.id,
      // The bell's key (notify-prefs.ts readNotes): it leaves the list once the week's claims are due.
      key: `wremind:${league.id}:${p.id}:${Date.parse(p.processAt)}`,
    };
    if (opts.log) opts.log(`${opts.dry ? "(dry) " : ""}${m.userId} -- ${message.title}: ${message.body}`);
    if (!opts.dry) await sendPush(db, [m.userId], "waiverReminder", message, { seasonId: season.id });
    sent++;
  }
  return sent;
}

// ---- Nudge ----

// ---- Open a waiver window ----

/** The running week as a window, before the commissioner's change: { id, line, processAt }, or null
 *  when no window is open (so whatever happens next is news). */
function windowSnapshot(state) {
  const p = W.current(state);
  if (!p || p.phase !== "open" || !W.isWindow(p)) return null;
  return { id: p.id, line: windowLine(state, p), processAt: p.processAt || null };
}

/**
 * One message per member after the commissioner opened, changed or turned off a waiver window, or
 * none for them. Everyone in the rotation hears the window's line, the same no-names words the sheet
 * previewed ("Waiver window open: Replace who's out · Swap up to 2"), whatever they've revealed:
 * someone who hasn't is told to reveal the episode first, nothing more. A change that leaves the line
 * and the deadline as they were tells nobody. Anyone whose claim lost pairs (`trimmed`) hears that
 * instead. Turning a window off tells the rotation it's off, if it was a window. The commissioner who
 * did it (`opts.actorUserId`) hears nothing.
 */
function windowMessages(state, before, period, name, people, trimmed, tz, opts = {}) {
  const n = period.episode;
  const cut = new Set(trimmed || []);
  const timed = period.phase === "open" && !period.hold && period.processAt;
  // Each reader's own zone when their phone has said it.
  const dueFor = (m) => (timed ? `claims due ${clock(period.processAt, m.tz || tz)}` : "claims are open");
  const on = period.phase === "open" && W.isWindow(period);
  const line = on ? windowLine(state, period) : "";
  const changed = !!before && before.id === period.id;
  const same = on && changed && before.line === line && before.processAt === (period.processAt || null);
  const closed = period.phase === "closed";
  const out = [];
  for (const m of people) {
    if (opts.actorUserId && m.userId === opts.actorUserId) continue;
    if (m.done && !cut.has(m.playerId)) continue;
    let title;
    let body;
    if (on && cut.has(m.playerId)) {
      title = "Your claim changed";
      body = `${name}: the waiver window changed, so claims it no longer allows came out. Check yours${timed ? ` before ${clock(period.processAt, m.tz || tz)}` : ""}.`;
    } else if (!on && cut.has(m.playerId)) {
      title = closed ? "Your claims came out" : "Your add/drops came out";
      body = `${name}: the waiver window was turned off, so your ${closed ? "claims" : "add/drops"} came out.`;
    } else if (on && !same) {
      title = line ? `Waiver window open: ${line}` : "Waiver window open";
      body = m.seen < n
        ? `${name}: ${dueFor(m)}. Reveal Episode ${n} first to make yours.`
        : `${name}: ${changed ? "changed" : "optional"} · ${dueFor(m)}.`;
    } else if (!on && before) {
      title = "Waiver window off";
      body = `${name}: your commissioner turned it off. ${closed ? "Nothing to claim this week." : "No add/drops this week."}`;
    } else continue;
    out.push({ userId: m.userId, message: { title, body } });
  }
  return out;
}

/**
 * Sends windowMessages for the week `periodId` once the commissioner's change has committed. `before`
 * is windowSnapshot from before it; `trimmed`, waivers.js openWindow's. Never throws; resolves to how
 * many were sent.
 */
async function sendWindow(db, leagueId, state, before, periodId, trimmed, opts = {}) {
  try {
    const period = W.periods(state).find((p) => p.id === periodId);
    if (!period) return 0;
    const [name, people, season] = await Promise.all([leagueName(db, leagueId), members(db, leagueId, state), seasonOf(db, state)]);
    const msgs = windowMessages(state, before, period, name, people, trimmed, season.tz, opts);
    for (const { userId, message } of msgs) {
      const full = { ...message, next: waiversNext(season.id), tag: `waivers-${leagueId}`, seasonId: season.id };
      if (opts.log) opts.log(`${opts.dry ? "(dry) " : ""}${userId} -- ${full.title}: ${full.body}`);
      if (!opts.dry) await sendPush(db, [userId], "waivers", full, { seasonId: season.id });
    }
    return msgs.length;
  } catch (e) {
    console.error(`[waivers] window push for ${leagueId} failed:`, e && e.message);
    return 0;
  }
}

// ---- The results push's extra line ----

/** " Waivers process Tue 8:00 PM EDT." when episode `n`'s results opened this week, else "". It goes
 *  out every week, to everyone, so it says nothing about who left. `tz`: the reader's zone, else the season's. */
async function resultsLine(db, state, n, tz) {
  const p = W.enabled(state) ? W.current(state) : null;
  if (!p || p.episode !== n || p.phase !== "open" || p.hold || !p.processAt) return "";
  return ` Waivers close ${clock(p.processAt, tz || (await seasonTz(db, state)))}.`;
}

module.exports = {
  seasonOf,
  seasonTz,
  clock,
  snapshot,
  justProcessed,
  processedMessages,
  sendProcessed,
  settledSoFar,
  justSettled,
  settledMessage,
  sendSettled,
  remindWaivers,
  windowSnapshot,
  windowMessages,
  sendWindow,
  resultsLine,
  REMIND_BEFORE,
};
