// What's waiting on a player in one league: Home's moves (due-moves.ts) and the hourly reminder job (db/reminders.js) both read this, so
// it's plain CommonJS for the same reason state-logic.js and air-schedule.js are: the job requires it under bare node. Types in
// action-items.d.ts. Where a move is made is the screen's to say (src/new/show/moves.ts).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const StateLogic = require("./state-logic.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { pickAskOf, twistWhy } = require("./move-words.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const LineupDue = require("../sports/lineup-due.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { calledOf } = require("./cast-name.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { askedToPick, askedToReplace, seatDone } = require("./seat-done.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { replaceWords } = require("./replace-words.js");

// Everything in one league that's waiting on this player right now, as a pure function of league
// state. Most urgent first: turns (others are waiting on you) before weekly choices (a deadline, but
// nobody's blocked).
//
// Each check mirrors the screen that resolves it, so an item disappears as soon as the thing is done (side bets' guesses went with
// BACKLOG 607). `episode` is the episode number a weekly item is for (reminders key on it).
//
// `opts.commissioner`: this player runs the league, so an aired episode with no results is theirs to
// fill in -- listed first, since everyone's week waits on it.
//
// `opts.twists`: a game's twist_choices rows ({ episode, playerId, filed }), which only the server holds (twists.ts), so the top
// scorer's twist is asked for only where it read them.
//
// Each item says whose job it is (`who`: "you" for your own moves, "commish" for the commissioner's,
// which Overview's control room shows apart from Up next) and when it's due (`deadline`, for byDue).
function actionItems(state, playerId, seenThrough, opts = {}) {
  const me = state.players.find((p) => p.id === playerId);
  if (!me || me.disabled || me.active === false) return [];
  // An archived game (docs/PLAN-new-design.md step 10 part 2b) stands still: nothing's due in it.
  if (state.settings && state.settings.archivedAt) return [];
  const due = opts.commissioner ? resultsDueEpisode(state, opts.now) : null;
  return [...(due ? [resultsItem(state, due)] : []), ...playerItems(state, playerId, seenThrough, opts.now), ...twistItems(state, playerId, seenThrough, opts)].map((it) => ({
    ...it,
    who: it.kind === "results" ? "commish" : "you",
    deadline: it.deadline ?? null,
  }));
}

// A game's draft as the draft room runs it (draft-view.ts draftKind is this): a turn-based draft ("snake", one owner each), a
// blind draft (shared teams, everyone picks in private), a draw or an auction; null for a game with nothing to draft.
function draftKindOf(state) {
  const get = StateLogic.gameOf(state).get;
  if (get.by !== "draft") return null;
  if (get.order === "draw") return "draw";
  if (get.order === "auction") return "auction";
  return get.own === "shared" ? "blind" : "snake";
}

// Whether a game asks you something an episode (the main session, 2026-12-20: a game with no possible move never says "All set"):
// "each" (a lineup to set, a pick, questions, calls, a card, group slots), "finale" (only the finale's call: Outlast's "Who wins?"),
// or null (best ball, Outlast after its draft, Out of a hat: nothing of yours to set, so its plate says where you stand).
function asksOf(state) {
  const p = StateLogic.piecesOf(state);
  // Questions asked once, before the season (Season predictions, Over or under), leave nothing to set each episode: it said "All set for Ep 6"
  // of a game with nothing in Ep 6 (lane 7 part 15). One that opens at the finale is asked then.
  if (p.hasQuestions && !p.hasRoster && !p.hasWeeklyPicks && !p.hasCalls) {
    const qs = StateLogic.AnswerLogic.questions(state);
    if (qs.length && qs.every((q) => q.asked === "once")) return qs.some((q) => q.opens && q.opens.last) ? "finale" : null;
  }
  // Best ball's lineup is its best scores, counted for you (lane 7 part 6: it said "each", so the Games row offered "Set your lineup").
  if ((p.hasActiveRoster && !p.hasBestBall) || p.hasWeeklyPicks || p.hasCalls || p.hasQuestions || p.hasDraftQuestions || p.hasBingo || p.hasGroupSlots) return "each";
  return p.supportsFinalePredictions ? "finale" : null;
}

// Whether a game can still move for a seat, as far as it has watched (`seen`; left out, as it stands): not over, and not one they're out
// of (seat-done.js). Home's hero leads with a show you play on (new/hub/next-show.ts; the main session, 2026-12-21).
function playsOn(state, playerId, seen) {
  if (!playerId || seatDone(state, playerId, seen)) return false;
  return !StateLogic.gameOver(Number.isInteger(seen) ? StateLogic.GhostLogic.viewFor(state, playerId, seen) : state);
}

// A draft that waits for whoever runs the game (docs/design-round/draft-start-spec.md). One with a time set starts by itself then
// (state-logic.js draftTimeCame); one without doesn't start until its Commissioner presses Start, and until then nobody can pick.
// Theirs to start while it could: not started, no time set, not a later stage's draft still waiting on the results before it
// (DraftLogic.waits), someone active to draft and two seats or more. A game at your own pace drafts together from a plate of its
// own (pace-plate.tsx), which has its own Start.
function draftStartDue(state) {
  return draftNeeds(state) === null && (!draftAt(state) || !!draftLate(state));
}

// Before a draft that waits for its runner can start: "cast" (nobody active to draft) or "players" (fewer than two seats), else
// null; and "started" or "waits" when it isn't the runner's to start at all. Backstage's Invite people and Add the cast fix the first two.
function draftNeeds(state) {
  if (!draftKindOf(state) || (state.settings && state.settings.archivedAt)) return "started";
  if (StateLogic.isDraftStarted(state) || StateLogic.GhostLogic.ownPace(state)) return "started";
  if (StateLogic.DraftLogic.waits(state)) return "waits";
  if (!(state.castaways || []).some((c) => c.status === "active")) return "cast";
  return (state.players || []).filter((p) => !p.disabled && !p.ghost && p.active !== false).length >= 2 ? null : "players";
}

// The draft's time, if one is set (it starts by itself then).
function draftAt(state) {
  const room = StateLogic.gameOf(state).extras.draft;
  return (room && room.at) || null;
}

// A time set at or after the game's first episode airs: nobody would have a team for it (round 5's check). The episode it misses, or
// null (no time, no first episode, or no air time to say).
function draftLate(state) {
  const at = draftAt(state);
  const first = StateLogic.startEpisode(state);
  const ep = at && first !== null ? (state.episodes || []).find((e) => e.number === first) : null;
  return ep && ep.airsAt && Date.parse(at) >= Date.parse(ep.airsAt) ? first : null;
}

// What's waiting on whoever runs the game, as a move of their own: starting a draft that waits for them. The new design's home
// lists it among their moves (the strip, the hub's plate), and the gameplay bench's due check reads it. Kept out of actionItems,
// so the classic action bar (whose control room has "Draft not scheduled", commissioner-items.ts) and the reminder job read
// exactly what they did.
function runnerItems(state) {
  if (!draftStartDue(state)) return [];
  const late = draftLate(state);
  return [{ kind: "draftStart", text: late ? `Move the draft before episode ${late}` : "Start the draft", draft: draftKindOf(state), who: "you", deadline: null, ...(late ? { episode: late, draftLate: true } : {}) }];
}

// How long after an episode ends our bot has to bring its results before they're the commissioner's: its usual quick run at the
// end and first full run an hour later (desk-bot-words.ts USUAL), with time to finish. The AI settles by default; a person steps in
// only where it didn't (the user, 2026-11-20).
const BOT_TURN_MS = 2 * 3600 * 1000;

// Whether an episode's results are a commissioner's to fill in by `t`: it has ended (never while it's on: 2026-12-02, Survivor's
// Ep 11 said "Fill in episode 11's results" while it aired), and in a game research answers (a show and season, resultsHref's
// research page) our bot has had its turn. Nothing says an episode with no air time has aired.
function resultsDueBy(state, ep, t) {
  const at = resultsDueAt(state, ep);
  return at !== null && StateLogic.hasEnded(ep, t) && t >= at;
}

// When that is (ms): its end (an hour after it starts without one of its own, as hasEnded reads it), and in a game research answers
// our bot's turn after; null with no air time. A card's next moment takes it (cards.ts), since no state holds it.
function resultsDueAt(state, ep) {
  if (!ep || !ep.airsAt) return null;
  const end = ep.endsAt ? Date.parse(ep.endsAt) : Date.parse(ep.airsAt) + 3600 * 1000;
  const { showId, wikiSeason } = state.settings || {};
  return !showId || wikiSeason == null ? end : end + BOT_TURN_MS;
}

// How far a game at its own pace has been played, for its runner's to-dos: the episode after the furthest person's mark (the next
// anyone needs), or Infinity for a game the calendar runs (and one made at its own pace before its first results, which still is). A
// computer player keeps pace with people, so it's nobody's reach.
function paceReach(state) {
  if (!StateLogic.GhostLogic.ownPace(state)) return Infinity;
  const marks = (state.players || [])
    .filter((p) => !p.automated && !p.disabled && !p.ghost && p.active !== false && p.lateJoin && Number.isInteger(p.lateJoin.startEpisode))
    .map((p) => (Number.isInteger(p.lateJoin.seenThrough) ? p.lateJoin.seenThrough : p.lateJoin.startEpisode - 1));
  return marks.length ? Math.max(...marks) + 1 : Infinity;
}

// The episode a commissioner should fill in now: the earliest one in play that has ended (resultsDueBy) and has
// nothing recorded. Results come from the commissioner by default; when someone gets there first (an
// admin on an admin-run season, one day paid automation) there's simply nothing due. Never in a
// catching-up league, whose results come with each reveal, and never an episode with no air time,
// since nothing says it has aired. Read from the full state: due is due whether or not the
// commissioner has revealed what's in. But in a game at its own pace, only once somebody has got there (paceReach): on a finished
// season every episode has long ended, and one nobody's reached is no job yet, nor anything to say (the user, 2026-12-15: at Episode 1
// of 12, "Fill in episode 9's results").
function resultsDueEpisode(state, now) {
  // Weekly Calls and Weekly Bingo (step 12) have no results of their own: the couch's calls, its bingo cards and what it says
  // happened score them.
  // A game graded by a sport's own games (a pick on the winner, a stat, a lineup scored by stats: StatsLogic.readsGames) has its
  // results from the game's final, by itself (sports/finals.ts): nobody fills them in, and the show's research page asks a show's
  // questions (2026-11-23: an NFL pick'em said "Fill in episode 10's results").
  const type = StateLogic.getLeagueType(state);
  if (StateLogic.RevealLogic.isCatchingUp(state) || type.hasCalls || type.hasBingo || StateLogic.StatsLogic.readsGames(state)) return null;
  const t = now || Date.now();
  const reach = paceReach(state);
  return (
    [...state.episodes]
      .sort((a, b) => a.number - b.number)
      .find((ep) => ep.number <= reach && StateLogic.inPlay(state, ep.number) && !StateLogic.episodeHasResults(ep) && resultsDueBy(state, ep, t)) || null
  );
}

function resultsItem(state, ep) {
  return { kind: "results", text: `Fill in episode ${ep.number}'s results`, episode: ep.number };
}

// The top scorer's twist (lane 7 part 19): nobody but its chooser can make it, and nothing said it was waiting. Due while the episode's
// choice is open and theirs isn't in, by when it closes (hours before the episode airs). Whose it is says who scored most in the
// episode before, so not until they've watched that one.
function twistItems(state, playerId, seenThrough, opts) {
  const T = StateLogic.TwistLogic;
  const cfg = Array.isArray(opts.twists) ? T.of(state) : null;
  if (!cfg || StateLogic.gameOver(state) || StateLogic.GhostLogic.needsStart(state, playerId) || StateLogic.GhostLogic.isCatchingUp(state, playerId)) return [];
  const row = (n) => opts.twists.find((r) => r.episode === n);
  const n = T.open(state, (x) => !!(row(x) && row(x).filed), opts.now);
  if (n === null || (Number.isInteger(seenThrough) && seenThrough < n - 1)) return [];
  const mine = row(n);
  const who = T.chooserAt(state, n);
  if ((mine && mine.playerId === playerId) || who.playerId !== playerId) return [];
  const closes = T.closesAt(state, n);
  return [{ kind: "twist", text: `Choose episode ${n}'s twist`, episode: n, detail: twistWhy(cfg, n - 1, null, who.tied), deadline: closes === null ? null : new Date(closes).toISOString() }];
}

// A player's own to-dos.
function playerItems(state, playerId, seenThrough, now) {
  // A late joiner (StateLogic.GhostLogic): first, choose where to start. While catching up, these
  // checks would read the league's real latest episode, which is ahead of them (an alert about it
  // would be a spoiler) -- so they're run on the league as THEY see it, ending at their own week
  // (viewFor), and only for the choices that week has: a lineup and a pick. Without their mark
  // (`seenThrough`, from the membership -- the reminder job has none) there's nothing to say.
  const G = StateLogic.GhostLogic;
  if (G.needsStart(state, playerId)) return [{ kind: "lateJoin", text: "Choose where to start" }];
  // A sport's season lineup is due by the live state, wherever this seat is (rule 2: it locks at the real starts for everyone), by the
  // reminder's own rule (lineup-due.js): never "All set" while the open week needs them.
  const sport = LineupDue.sportLineup(state) ? sportLineupItems(state, playerId, seenThrough, now) : null;
  const withSport = (items) => (sport ? [...items.filter((it) => it.kind !== "lineup"), ...sport] : items);
  if (G.isCatchingUp(state, playerId)) {
    if (!Number.isInteger(seenThrough)) return sport ?? [];
    const view = G.viewFor(state, playerId, seenThrough);
    return [...newItems(state, playerId, seenThrough, now), ...withSport(liveItems(view, playerId).filter((it) => it.kind === "lineup" || it.kind === "pick"))];
  }
  // A game that's over asks nothing either: one that ends before its season (a race's finish reached, the last seat standing) still has an
  // episode to come, and Tonight's strip asked the winner's couch for a lineup in it. Read at your mark: a move stays asked until your
  // reveal says it ended, as a seat's going does (seat-done.js).
  if (StateLogic.gameOver(state) && (!Number.isInteger(seenThrough) || StateLogic.gameOver(G.viewFor(state, playerId, seenThrough)))) return [];
  return [...newItems(state, playerId, seenThrough, now), ...withSport(liveItems(state, playerId, seenThrough)), ...waiverItems(state, playerId, seenThrough)];
}

// What a sport's season lineup needs of this player on its open week (lineup-due.js), as one move: `needs` for the words
// (sports/lineup-words.ts), its deadline the first of their locks. The state needs its week's games and its people's injuries stamped
// (server/sports/lineup-stamp.ts). `seenThrough`: the seat's mark, for whether it can still score (seat-done.js, read by the rule).
function sportLineupItems(state, playerId, seenThrough, now) {
  const read = LineupDue.lineupNeeds(state, playerId, now || Date.now(), seenThrough);
  if (!read || !read.needs.length) return [];
  const { needs, episode } = read;
  const unset = needs[0].kind === "unset";
  const empty = unset ? StateLogic.ActiveRosterLogic.activeSlots(state) : needs.filter((n) => n.kind === "empty").length;
  const why = unset || empty === needs.length ? `${empty} empty slot${empty === 1 ? "" : "s"}` : `${needs.length} to fix`;
  const lock = LineupDue.firstLock(needs);
  return [
    {
      kind: "lineup",
      text: `${empty ? "Set" : "Fix"} your episode ${episode} lineup (${why})`,
      episode,
      deadline: lock === null ? null : new Date(lock).toISOString(),
      needs,
    },
  ];
}

// Somebody of yours is out, in a game that replaces as you go (StateLogic.AsYouGoLogic; docs/design-round/replacements-spec.md): "Replace Brady", from when
// they've seen it till their next one starts, at whichever pace; first of all, since the lineup after it may want whoever comes in. Due by the next one's
// airtime, or (`watch`, no deadline) as they watch it. Nothing once they've picked, whether or not it's settled yet (AsYouGoLogic.askedBy: a friend goes
// first), and never a swap; nor once the next one has started with nobody having looked since, when the first look fills it for them
// (AsYouGoLogic.unfilled): Tonight asked for somebody its own game page had just been given.
function newItems(state, playerId, seenThrough, now) {
  const A = StateLogic.AsYouGoLogic;
  const w = A.window(state, playerId, Number.isInteger(seenThrough) ? seenThrough : null, now);
  if (!w || (w.watch && A.unfilled(state, now).some((x) => x.playerId === playerId))) return [];
  const view = StateLogic.GhostLogic.viewFor(state, playerId, w.after);
  const asked = A.askedBy(state, playerId, w.after).out;
  const lossIds = askedToPick(view, playerId, w.after).lossIds.filter((id) => !asked.includes(id));
  if (!lossIds.length) return [];
  const names = lossIds.map((id) => calledOf(StateLogic.getCastaway(view, id))).filter(Boolean);
  return [{ kind: "pickup", text: replaceWords(names), drop: lossIds[0], drops: lossIds, by: w.until, deadline: w.until, detail: "pick someone new", episode: w.after + 1, asYouGo: true, watch: w.watch }];
}

// Waivers (docs/PLAN-midseason-waivers.md, PLAN-waivers-v2.md): only someone you can replace, the one
// claim that isn't optional -- while claims are open and you've no claim in, then in free agency while
// it's still unfilled. Swaps never make an item. It says one of yours left, so nothing until you've revealed the week's
// episode (`seenThrough` null: you see results as they come). `by` is the deadline, for the strip to
// put in the viewer's own time ("Replace Jelly by Tue 8 PM"); `detail` follows the league's name.
function waiverItems(state, playerId, seenThrough) {
  const W = StateLogic.WaiverLogic;
  const p = W.enabled(state) && !StateLogic.AsYouGoLogic.on(state) ? W.current(state) : null;
  if (!p || (Number.isInteger(seenThrough) && seenThrough < p.episode)) return [];
  const owed = askedToReplace(state, playerId, p, seenThrough);
  if (!owed.count) return [];
  const names = owed.lossIds.map((id) => calledOf(StateLogic.getCastaway(state, id))).filter(Boolean);
  // Only when short (round e3m), the move is spots to fill: the engine pairs a claim with the oldest exits, so their names read as
  // news ("Replace Ana", out in Ep 2) while someone else had just gone.
  const text = W.fillsSpots(state, p)
    ? `Fill ${owed.count === 1 ? "a spot" : `${owed.count} spots`}`
    : names.length > 1 ? `Replace ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : `Replace ${names[0] ?? "your castaway"}`;
  if (p.phase === "open") {
    if (p.claimsIn.includes(playerId)) return [];
    const shared = state.settings.ownershipMode === "shared";
    return [
      {
        kind: "pickup",
        text,
        drop: owed.lossIds[0],
        by: p.hold ? p.closesAt : p.processAt,
        deadline: p.hold ? p.closesAt : p.processAt,
        detail: shared ? "pick who you want" : "first choice, then backups",
        episode: p.episode,
      },
    ];
  }
  if (!W.freeAgencyOn(state)) return [];
  return [{ kind: "pickup", text, drop: owed.lossIds[0], by: p.closesAt, deadline: p.closesAt, detail: "free agency · first come", episode: p.episode }];
}

// The checks themselves, on whichever copy of the league the player is playing in. A seat that can't score any more owes no lineup and
// no pick (seat-done.js: read at its mark, so the ask going never tells someone behind that they're out).
function liveItems(state, playerId, seenThrough) {
  const type = StateLogic.getLeagueType(state);
  const items = [];
  const done = (type.hasActiveRoster || type.hasWeeklyPicks) && !!seatDone(state, playerId, seenThrough);

  // Draft: a snake-draft turn, or a blind draft still open to your picks (a draw, A10 part 3: nothing to do, the draw deals).
  if (type.hasRoster && StateLogic.isDraftStarted(state)) {
    if (StateLogic.BlindDraftLogic.on(state)) {
      const B = StateLogic.BlindDraftLogic;
      if (!B.isRevealed(state) && B.eligiblePlayers(state).some((p) => p.id === playerId) && !B.hasLocked(state, playerId)) {
        items.push({ kind: "blindDraft", text: "Lock in your draft picks" });
      }
    } else if (StateLogic.AuctionLogic.on(state)) {
      // An auction's sealed bids (lane 7 part 15: nothing said they were due, and no screen took them), a blind draft's kind of move in
      // the turn-based room's place (`draft`), with the money there is for how many (`budget`).
      const A = StateLogic.AuctionLogic;
      if (A.ready(state) && A.eligiblePlayers(state).some((p) => p.id === playerId) && !A.hasLocked(state, playerId)) {
        // It closes as the game's first episode starts, with whatever is in; `remind`, what not bidding costs (db/reminders.js).
        const first = StateLogic.startEpisode(state);
        const ep = first === null ? null : (state.episodes || []).find((e) => e.number === first);
        const fill = StateLogic.PriceLogic.config(state).fallback !== "short";
        items.push({ kind: "blindDraft", draft: "auction", text: "Place your bids", remind: `Place your bids, or ${fill ? "be given whoever's left" : "start with no team"}`, ...(ep ? { episode: first, deadline: ep.airsAt || null } : {}), budget: { total: StateLogic.PriceLogic.config(state).total, each: StateLogic.rosterSize(state) } });
      }
    } else {
      const turn = StateLogic.currentDraftTurn(state);
      if (turn && !turn.isComplete && turn.playerId === playerId) {
        items.push({ kind: "draftTurn", text: "It's your turn to draft" });
      }
    }
  }

  // Active Roster: this episode's lineup has open slots you could fill.
  if (type.hasActiveRoster && !done) {
    const ep = StateLogic.currentEpisode(state);
    if (ep && !StateLogic.ActiveRosterLogic.isLineupLocked(state, ep.id)) {
      const available = state.castaways.filter((c) => c.ownerIds.includes(playerId) && c.status !== "eliminated");
      const fielded = StateLogic.activeRosterLineupFor(state, ep.id, playerId).filter((id) => available.some((c) => c.id === id));
      const need = Math.min(StateLogic.ActiveRosterLogic.activeSlots(state), available.length);
      // Behind, a gap is news: someone of theirs went home in an episode they haven't watched. So only whether a lineup stands at all is
      // said, as the show's strip says it (game-view.ts aheadOf's `has`), never how many places are empty (the due check, 2026-12-23).
      if (Number.isInteger(seenThrough) && seenThrough < StateLogic.SpoilerLogic.latestWithResults(state)) {
        if (need && !StateLogic.activeRosterLineupFor(state, ep.id, playerId).length) items.push({ kind: "lineup", text: `Set your episode ${ep.number} lineup`, episode: ep.number, deadline: ep.airsAt || null });
      } else if (fielded.length < need) {
        const open = need - fielded.length;
        items.push({
          kind: "lineup",
          text: `Set your episode ${ep.number} lineup (${open} empty slot${open === 1 ? "" : "s"})`,
          episode: ep.number,
          // Lineups lock when the episode starts airing.
          deadline: ep.airsAt || null,
        });
      } else if (fielded.length && StateLogic.ActiveRosterLogic.captainNeeded(state, ep.id, playerId)) {
        // Everyone's in but nobody counts double (lane 7 part 17): none picked yet, or the one they had went home or was benched. It read
        // "All set" while their points were the ones being lost. The lineup sheet has the captain's row, so it opens as a lineup does.
        items.push({ kind: "lineup", captain: true, text: "Pick a captain", episode: ep.number, deadline: ep.airsAt || null });
      }
    }
  }

  // Eliminator Pool: no pick yet for the upcoming episode, and someone left to pick.
  if (type.hasWeeklyPicks && !done) {
    const ep = StateLogic.pickEmUpcomingEpisode(state);
    if (
      ep &&
      !StateLogic.pickEmDecided(ep, state) &&
      !StateLogic.closedForPlay(ep) &&
      !StateLogic.pickEmPickFor(state, ep.id, playerId) &&
      StateLogic.pickEmEligibility(state, ep.id, playerId).available.length > 0
    ) {
      // The move in the words of what the game asks (l4-shape.md A1: "Pick who stays", "Pick 2"), which every view reads.
      items.push({ kind: "pick", text: pickAskOf(StateLogic.gameOf(state)), episode: ep.number, deadline: ep.airsAt || null });
    }
  }

  // Squares (lane 6 part 14, S5): a seat with none while they can still be taken (before the game's first lock, or a seat with none
  // after it while a game's open), in a game where they're picked (a dealt game deals them).
  if (StateLogic.SquaresLogic.on(state)) {
    const p = StateLogic.SquaresLogic.parts(state);
    const from = StateLogic.SquaresLogic.openFrom(state);
    const ep = from === null ? null : state.episodes.find((e) => e.number === from);
    if (p && p.take === "pick" && ep && !StateLogic.SquaresLogic.mine(state, playerId).length && [null, "Take at least one square"].includes(StateLogic.SquaresLogic.takeProblem(state, playerId, []))) {
      items.push({ kind: "squares", text: "Take your squares", episode: ep.number, deadline: ep.airsAt || null });
    }
  }

  return items;
}

module.exports = { actionItems, runnerItems, draftStartDue, draftNeeds, draftLate, draftKindOf, asksOf, playsOn, resultsDueEpisode, resultsDueBy, resultsDueAt };
