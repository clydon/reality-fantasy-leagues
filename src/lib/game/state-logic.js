// Forked from the live app repo (SurvivorDraft/shared/state-logic.js) -- started as a verbatim
// copy (see git history), but now diverges to support this repo's own league-type/show system
// (LEAGUE_TYPES/SHOWS below), which the live vanilla-JS app has no concept of and never will.
// The live repo is untouched by this fork; there is no sync in either direction anymore. This
// file is imported as `StateLogic` via state-logic.d.ts's ambient types (see that file).
//
// Pure game logic for Survivor Draft League — no DOM, no localStorage, no network.
// Loaded both by the browser (<script src="/shared/state-logic.js">, defines window.StateLogic)
// and by the Node server (require('../../shared/state-logic.js')).
// Every function takes `state` as its first argument instead of closing over a global.
//
// Organized as one class per game-logic domain (Core, ScoringLogic, DraftLogic, RosterLogic,
// MidSeasonLogic, WaiverLogic, EpisodeLogic, BetLogic, FinaleLogic, Migrations). This is
// deliberately still ONE FILE, not one-file-per-class: the browser loads this via a plain
// <script> tag with no bundler, so a real multi-file split would need either `require()` (which
// doesn't exist in that context) or a generated/concatenated bundle (which creates an ongoing
// "forgot to regenerate before committing" drift risk between what the server runs and what the
// browser fetches, every single time this file changes). Classes-in-one-file gets the same
// organizational win — clear domain boundaries, `DraftLogic.currentTurn(state)`-style
// discoverability — with none of that risk. All exported functions are still exact 1:1 aliases
// to class statics, so no existing call site (public/app.js, every server route) needs to change.
//
// Adding a new game-logic feature: add a static method to the relevant class below (or a new
// class for a genuinely new domain), then add its alias in the `return {...}` block at the
// bottom. Cross-domain calls are plain `OtherClass.method(state, ...)` — see MidSeasonLogic
// calling ScoringLogic, or RosterLogic calling DraftLogic, for the existing pattern.
//
// Games as data (docs/PLAN-start-a-game-gpt.md step A2): what kind of game a league is, and every
// setting of it, is its game spec (./game-spec/), read through gameOf(state): settings.game when the
// league carries one (the game-specs flag), else read from its settings. Nothing below reads a game
// setting from state.settings itself, and RosterLogic.setGame is the one way a game changes (every
// settings write goes through it: the spec's validator, then today's fields written with withSpec).
//
// The pieces (step R1): DraftLogic and ScoringLogic below are thin dispatchers, not the real
// implementations -- they delegate to the pieces the game's spec is made of (piecesOf: its draft
// mechanic by how it gets its castaways, its scorer by how it scores), never to a league type.
// getLeagueType still names the kind for the screens (its words and flags, until R3 takes it out);
// nothing plays through it (tests/pieces.test.js holds its flags the pieces'). LEAGUE_TYPES has five
// entries: 'classic-draft' (Outlast: EliminationOrderScoringStrategy, a real roster draft),
// 'active-roster' (Weekly Lineup), 'pickem' (Survival Pool: NoDraftStrategy + PickEmScoringStrategy
// -- no roster, no draft at all; see PickEmLogic for the actual weekly-pick mechanic, which is NOT
// behind this dispatch since it doesn't fit the DraftStrategy shape below, per the note two
// sentences down), 'weekly-calls' and 'weekly-bingo'. Their flags (hasRoster, supportsReplenish,
// ...) are worked out from each one's preset spec (game-spec flagsOf), not written by hand.
//
// A draft's mechanic is its spec's order (get.order: a snake for an exclusive draft, a blind draft
// for a shared one, a draw, an auction), so the same scorer plays under any of them; getLeagueType
// mirrors that with its ownership, draw and auction variants -- see SHARED_OWNERSHIP_VARIANTS.
//
// Adding a further piece means: give the game spec the mechanics (game-spec/schema.js VOCAB,
// typeOf/playsAs), write a new strategy class implementing the same static method shape as
// SnakeDraftStrategy (syncOrder/currentTurn/isStarted/forceStart/reorder/move/pick/undo) and/or
// EliminationOrderScoringStrategy (compute) -- or reuse NoDraftStrategy as-is if it has no
// draft either -- and name it in DRAFT_PIECES or SCORE_PIECES (and, while the screens still read
// one, a LEAGUE_TYPES key with its preset); its flags come from the spec. MidSeasonLogic/WaiverLogic
// deliberately are NOT behind this dispatch -- they're mid-season features of a draft, gated by
// the spec's support flags, not an independently-varying axis on their own. A "weekly pick'em" league (no persistent
// roster, no turn-based picks at all) almost certainly won't fit the DraftStrategy shape above --
// don't force it in; that's why 'pickem' gets NoDraftStrategy (an inert stand-in so nothing that
// dispatches through DraftLogic crashes) plus its own top-level state branch (PickEmLogic,
// `episode.picks`) instead of a real third DraftStrategy pretending to be turn-based.
//
// The scoring sequence (track C, step C2: ./sequence/): every game scores as one sequence of six steps -- hold, score each
// line, multipliers, combine, the week's result, rank -- each a pure step there that the scorers below hand their data to (who
// held whom when, the episode's moments at the game's points, the results). C2 part 1 has the drafts score through it
// (Outlast, a lineup, best ball, group slots, side bets, finale predictions, a handicap, a market's worth, and the knockouts'
// series); the rounding is the sequence's, where each game has always done it (see its header).
//
// Show formats: a league's game vocabulary -- exit methods, the scoring-event catalog, what ends the
// season -- comes from its show's format (./formats/, docs/PLAN-show-formats.md) via formatOf(state),
// never from a constant in here. The format id is cached on the league as settings.showFormat when its
// show is picked (and a stored format's data as settings.showFormatData), because this file can't read
// the database.
(function(root, factory){
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
  if(typeof module === 'object' && module.exports) module.exports = factory(require('./formats/index.js'), require('./game-spec/index.js'), require('./sequence/index.js'), require('./sequence/stats.js'), require('./sequence/categories.js'), require('./sequence/squares.js'));
  else root.StateLogic = factory(root.GameFormats, root.GameSpec, root.GameSequence, root.GameStats, root.GameCategories, root.GameSquares);
})(typeof self !== 'undefined' ? self : this, function(Formats, Spec, Seq, Stats, Cats, Sq){

const PALETTE = ['#45a89a','#d9704a','#a76bb0','#5089c4','#86a34c','#c99a3e','#b0563f','#6b8fc9'];
// A new group's colour: the one its name says ("Blue Team" is blue: group-colour.js), else the palette's next.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as fnv.js below
const colourInName = require('./group-colour.js').colourInName;
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as group-colour.js above
const { fromName } = require('./cast-name.js');
// A copy as JSON gives it back, a roster person by person (docs/PLAN-settle-once.md step 1c).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as group-colour.js above
const { copyJson } = require('./copy-state.js');
// Somebody who leaves and comes back: their nights read into stints (StintLogic).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as group-colour.js above
const { isReturn, stintsOf } = require('./stints.js');
// What a bet paying by how likely it is goes by.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as above
const Likely = require('./likely.js');
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as above
const { toldAt, untoldMoments } = require('./formats/told.js');
// A sport's auction by position (AuctionLogic): what each player's worth, who fills a place, a whole sheet.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see the file's top
const AuctionTeam = require('./auction-team.js');
const groupColour = (state, name) => colourInName(name) || PALETTE[state.tribes.length % PALETTE.length];
// A name as a cast import matches it: trimmed, any case (RosterLogic.applyCastImport's sameName).
const nameKey = (name) => String(name||'').trim().toLowerCase();
// The first of a list with each name (the one a search in order would find), to look up rather than search.
const firstByName = (list) => {
  const out = new Map();
  for(const x of list) if(!out.has(nameKey(x.name))) out.set(nameKey(x.name), x);
  return out;
};
// A league's people looked up rather than searched: by season_cast row (the first linked to it) and by name (everyone with it,
// in the league's order), with add() for someone new.
const castNameIndex = (castaways) => {
  const rows = new Map();
  const names = new Map();
  const add = (x) => {
    if(x.seasonCastId && !rows.has(x.seasonCastId)) rows.set(x.seasonCastId, x);
    const k = nameKey(x.name);
    const list = names.get(k);
    if(list) list.push(x); else names.set(k, [x]);
  };
  castaways.forEach(add);
  return { rows, named: (name) => names.get(nameKey(name)) || [], add };
};
// No longer seeded into new leagues (see Migrations.defaultState) -- a fresh league starts with an
// empty cast so it isn't pre-filled with the wrong show's people. Kept as sample data.
const SEED_CASTAWAYS = ['Aaliyah','Alexis','Ana','Brady','Carter','Cristian','Devin','Eric','Jelly','Jenna','Kilby','Kristin','Lewis','Linnea','Maggie','Mike','Ori','Patt','Rob','Sharonda','Thien An'];

// The rules this league plays by. A league with no showFormat (every league from before formats, and
// a new one whose show isn't picked yet) gets the registry's default, which is Survivor's. A show on a
// stored format (one an admin approved from a research proposal, db/show-formats.js) also caches the
// format's data as settings.showFormatData; a built-in format ignores it.
//
// A league's own ruleset copy (settings.leagueRulesetData, db/league-rulesets.js) wins over all of
// that when present -- a commissioner's fork, forever ahead of whatever the show's format does next.
// A compiled rulebook (settings.rulebook: { data, reader }, written by the server from step R3 on,
// docs/PLAN-rulebooks-implementation.md decision 3) wins over everything: it already holds whatever
// the league follows or made its own.
//
// On top of whichever base that is go the season rule changes this league's commissioner adopted
// (settings.adoptedRuleChanges, docs/PLAN-season-rule-changes.md): additive, and gated by episode, so
// nothing before a change's effective episode scores differently. A league with none -- every league
// until one is adopted -- gets the base itself, untouched.
// Settings Round 3b (A17): the first episode a moment counts in for this game: 1, unless its rules gained it mid-season and the
// game's rule (or its players' vote, or whoever runs it) said from the next episode. { from, settled: { to: 'start' | 'next' } }.
function momentFrom(state, type){
  const added = state && state.settings && state.settings.momentsFrom && state.settings.momentsFrom[type];
  if(!added || !Number.isInteger(added.from)) return 1;
  return added.settled && added.settled.to === 'start' ? 1 : added.from;
}

function formatOf(state){
  const s = state && state.settings ? state.settings : {};
  const base = s.rulebook && s.rulebook.data
    ? Formats.formatForRulebook(s.rulebook.data, s.rulebook.reader)
    : s.leagueRulesetData
      ? Formats.formatForRuleset(s.leagueRulesetData)
      : Formats.formatFor(s.showFormat || null, s.showFormatData || null);
  const adopted = s.adoptedRuleChanges;
  if(!Array.isArray(adopted) || !adopted.length) return base;
  try { return Formats.withChanges(base, adopted); }
  catch(e){
    // Adopting validates a change against this league's base, so this means the base moved under it
    // (an edited ruleset copy). Scoring by the base alone beats a league that won't load; the adopt
    // screen reports the change as not fitting.
    if(typeof console !== 'undefined') console.error('season rule changes not applied:', e && e.message);
    return base;
  }
}

// The game this league plays, as data (docs/PLAN-start-a-game-gpt.md step A2): its game spec, settings.game when it
// carries one (the game-specs flag), else read from its settings (game-spec gameOf). Every game setting below is read
// through here. Read only: RosterLogic.setGame is how a game changes.
function gameOf(state){ return Spec.gameOf(state && state.settings); }

// C7 part 2 (docs/PLAN-start-a-game-gpt.md step C7): a card the bot chooses reads each episode's choice as the server stamps it on
// the league's episode (`episode.cardChoice`, with the air times: src/lib/server/card-choices.ts), so everything that scores it, on
// the server or in the browser, reads it from the league's state. An episode with results and nothing stamped came out without the
// bot's choice (Spec.CARD_FALLBACK); one without results and nothing stamped isn't out yet (undefined). Asked only of a game whose card
// the bot chooses.
function cardChoiceAt(state, n){
  const eps = state && state.episodes;
  if(!Array.isArray(eps) || !Number.isInteger(n)) return undefined;
  const ep = eps.find(e => e.number === n);
  if(!ep) return undefined;
  if(ep.cardChoice && typeof ep.cardChoice === 'object') return ep.cardChoice;
  return EpisodeLogic.hasResults(ep) ? Spec.CARD_FALLBACK : undefined;
}

// The episode this league starts playing at (the spec's span.from; settings.startEpisode, default 1). A league formed
// mid-season -- "we've all watched episode 1, we'll draft before episode 2" -- starts at 2: earlier
// episodes are history everyone has seen, so they're shown but nothing in them scores, and no picks
// or lineups are made for them.
//
// A game can start when a phase of the season's rulebook does instead (step A3: "when Merged starts", span.from
// { phase }): while it waits for that phase this is null -- no episode is in play, nothing is asked or scored, no waiver
// window opens, and it isn't over unless the season ends first (over, never started); the draft room and joining are as
// before any start. Once data says where the phase starts (RosterLogic.settleStart), it's the episode it plays from.
function startEpisode(state){ return Spec.spanStart(gameOf(state).span); }
// The phase this league starts at (its id), or null: it starts at an episode.
function startPhase(state){ return Spec.spanPhase(gameOf(state).span); }
// Waiting for its phase to start: a phase start with no episode yet.
function waitsForPhase(state){ return startEpisode(state) === null; }
// The episode this league plays through (span.to; settings.endEpisode): a game over a span -- one game, a series, a
// stretch of the season (docs/PLAN-sports-data.md step 6) -- ends there. Nothing after it scores, no picks or
// lineups are made for it, and the game is over once it has results. Null (the default): to the season's end. A game that
// ends before a phase starts (step A12 part 1: span.to { phase }) ends at the episode before it once data says where that is
// (RosterLogic.settleStart), and runs on (null) until then.
function endEpisode(state){ return Spec.spanEnd(gameOf(state).span); }
// The phase this league ends before (its id), or null (step A12 part 1).
function endPhase(state){ return Spec.spanEndPhase(gameOf(state).span); }
// The episode the game plays through, as the data has it: its span's end, or earlier where a draft's race was won or its cuts
// left one (step A11 part 1: KnockoutLogic.endsAt), or where head to head's playoffs end (part 4: MatchupLogic.endsAt). It's over there (gameOver) and scores as it stood then (spanView); the
// span's end (endEpisode) stays what the game was made with, for what it says and for Game settings.
function lastEpisode(state){
  // Step 2.7: a sport's game with no end of its own (on through the final) ends with its season once that's over (state.seasonLast,
  // the server's: air-times.ts stampSeasonLast), and runs on while its playoffs may still be listed.
  const to = endEpisode(state) ?? (Number.isInteger(state.seasonLast) && state.seasonLast >= 1 ? state.seasonLast : null);
  // A12 part 1: a game in stages ends with its last stage, which may end early (StageLogic.endsAt).
  const ends = [KnockoutLogic.endsAt(state), StageLogic.endsAt(state)].filter(n => n !== null);
  const early = ends.length ? Math.min(...ends) : null;
  return early === null ? to : to === null ? early : Math.min(to, early);
}
function inPlay(state, episodeNumber){
  const span = gameOf(state).span;
  const from = Spec.spanStart(span);
  const to = Spec.spanEnd(span);
  return from !== null && episodeNumber >= from && (to === null || episodeNumber <= to);
}
// The league as its span saw it: results after its last episode taken out (as the spoiler guard takes out what
// someone hasn't seen), so a game over a span scores, and is shown, as it stood at its end, whatever came after
// -- Outlast's boot order, a pool's streaks and a lineup's points alike. The state itself when there's nothing
// after it.
function spanView(state){
  const end = lastEpisode(state);
  if(end === null || !(state.episodes || []).some(e => e.number > end && EpisodeLogic.hasResults(e))) return state;
  const view = SpoilerLogic.viewThrough(state, end);
  if(view === state) return view;
  // A11 part 2b: a game of questions' walk holds for its copy cut at the game's end (nothing it read is after it); C2 part 4c, a
  // draft's own questions' lines (worked out to its end: AnswerLogic.lines).
  const walked = state.answerWalk ? AnswerLogic.withWalk(view, state.answerWalk) : view;
  return state.answerLines ? AnswerLogic.withLines(walked, state.answerLines) : walked;
}
// The game is over: its season is (seasonEnded), or its span's last episode has results. A12 part 4b: a game in stages with an own
// stage on another season once every own stage is (StageLogic.overAcross), never at its own season's end.
function gameOver(state){
  if(StageLogic.crosses(state)) return StageLogic.overAcross(state);
  if(seasonEnded(state)) return true;
  const end = lastEpisode(state);
  // docs/PLAN-story-games.md: a story's last episode has been, and nobody's said yet what happened in it (state.storyWaits, the server's: air-times.ts).
  if(state.storyWaits && Date.now() < state.storyWaits.until) return false;
  return end !== null && (state.episodes || []).some(e => e.number >= end && EpisodeLogic.hasResults(e));
}

// Who won, and when the season is over. The format's winner exit method crowns the winner (Survivor's
// Sole Survivor). A format nobody wins -- a series, a talk show, a sport's standings: winnerExitMethod
// null (formats/rulebook-compile.js) -- crowns no one, and someone still in the game (exitMethod null)
// never matches. Such a season is over once nobody is left in it (everyone has left, by an ending, a
// finish or a way out); one nobody leaves (a talk show) runs on.
function isWinnerExit(state, method){
  const w = formatOf(state).winnerExitMethod;
  return w != null && method === w;
}
function seasonWinner(state){ return (state.castaways || []).find(c => isWinnerExit(state, c.exitMethod)) || null; }
// BACKLOG 248 (PLAYTEST-REPORT finding 21): once the winner's crowned by mark k (an episode's number, or Infinity: now), anyone still
// in is someone the results never removed (an exit held, one no answer files): a doubt for whoever runs the game (Results names
// them), not a finalist. An Outlast's value for them stops where it stood going into the crowning episode, and below the winner's:
// the most Seq.stillIn gives (the mark's `cap`). Null before a crown, on a show nobody wins, or with the winner's place not recorded.
// `markAt(n)`: the walk's mark at episode n, without a cap.
function crownCap(state, k, markAt){
  const w = seasonWinner(state);
  if(!w || typeof w.placementOrder !== 'number') return null;
  const ep = (state.episodes || []).find(e => e.id === w.exitEpisodeId);
  const n = ep ? ep.number : 0;
  if(n > k) return null;
  const before = markAt(n - 1);
  return Math.max(0, Math.min(Seq.stillIn(before), Seq.placed(w.placementOrder, before) - 1));
}
// An episode's night as the games grade it (R1 part 3: the Decisions table's "A pool's finale", only the winner survives the
// finale): { gone, won }, Sets of castaway ids, the exits its results record as going home and as winning (each winner, on a
// show with several). On a night with a winner everyone else in it went home, a losing finalist's exit or none; on any other
// night (every night, on a show nobody wins) whoever isn't among its exits stayed (wentHome).
// `ways` (docs/PLAN-at-risk.md): a game that counts only some ways out (the exits' own names): anyone who left another way isn't in
// `gone`. The winner's night is the same either way.
function nightOf(state, ep, ways){
  const w = formatOf(state).winnerExitMethod;
  const gone = new Set(), won = new Set();
  ((ep && ep.events) || []).forEach(ev => {
    if(w != null && ev.method === w) won.add(ev.castawayId);
    else if(!ways || ways.includes(ev.method)) gone.add(ev.castawayId);
  });
  return { gone, won };
}
function wentHome(night, castawayId){ return night.won.size ? !night.won.has(castawayId) : night.gone.has(castawayId); }
function seasonEnded(state){
  if(formatOf(state).winnerExitMethod != null) return !!seasonWinner(state);
  const cast = state.castaways || [];
  return cast.length > 0 && cast.every(c => c.status === 'eliminated');
}
// The episode that ended the season: the winner's, or (nobody wins) the last one anyone left in.
// Null while it runs, or when that episode is missing.
function finaleEpisodeOf(state){
  const episodes = state.episodes || [];
  const winner = seasonWinner(state);
  if(winner) return episodes.find(e => e.id === winner.exitEpisodeId) || null;
  if(!seasonEnded(state)) return null;
  const exits = new Set((state.castaways || []).map(c => c.exitEpisodeId));
  return episodes.filter(e => exits.has(e.id)).sort((a,b) => b.number - a.number)[0] || null;
}

// Whether an episode has started airing: ep.airsAt is stamped by the server from the season's
// schedule (src/lib/server/air-times.ts) and absent when there's no schedule or the league is
// catching up -- then nothing is "aired" by the clock, only by its results.
function hasAired(ep, now){ return !!(ep && ep.airsAt) && (now || Date.now()) >= Date.parse(ep.airsAt); }
// Whether an episode has finished airing: ep.endsAt (stamped beside airsAt from the episode's length, air-times.ts), else an hour
// after it starts (schedule.ts DEFAULT_RUNTIME_MIN). Nothing that hasn't started has ended. An episode on now has aired (its picks
// are closed) but hasn't ended, so nothing asks for its results yet (2026-12-02: "Fill in episode 11's results" while it was on).
function hasEnded(ep, now){
  if(!hasAired(ep, now)) return false;
  const end = ep.endsAt ? Date.parse(ep.endsAt) : Date.parse(ep.airsAt) + 60 * 60000;
  return (now || Date.now()) >= end;
}
// Whether an episode's lineups and picks are closed: at its start, unless whoever runs the game overrode that (Backstage ›
// Settings' lock, 2026-10-27): ep.lineupsLocked locks it early, ep.openPastAir keeps it open past its start (the honour
// system: a couch that sat down after it began, or Start a game's Include it). Results close it whatever the lock says
// (isLineupLocked, PickEmLogic.decided).
// L3 part 2b: a sport's game that closes daily or weekly locks each episode at its day's or week's first start (ep.locksAt, the
// server's: air-times.ts stampSportLocks), so a day's or a week's episodes lock together; the hand overrides as they are. The
// stamp is its first game *played* (a game called off locks nothing), so it is the lock whenever it's there, earlier than the
// episode's own start or later: BACKLOG 81 (the user's decision, 2026-11-14), a slate week whose first game is postponed locks at
// its first game played, not at the postponed game's start (its air time, the earliest of its games' starts, called off or not).
function lockAt(ep){
  if(!ep) return null;
  // A part of the game (docs/PLAN-make-a-game.md step 1): its picks close when the part begins, its first play (the server's:
  // air-times.ts stampPartLocks, live or from the kept plays), never at the game's start; open while it hasn't begun (null).
  if(ep.partLock !== undefined){
    const p = Date.parse(ep.partLock || '');
    return Number.isFinite(p) ? p : null;
  }
  const t = Date.parse(ep.locksAt || ep.airsAt || '');
  return Number.isFinite(t) ? t : null;
}
function closedForPlay(ep, now){
  if(!ep) return false;
  if(ep.lineupsLocked) return true;
  const at = lockAt(ep);
  return at !== null && (now || Date.now()) >= at && !ep.openPastAir;
}

// The most recent in-play episode that has actually aired/been logged (EpisodeLogic.hasResults) --
// what a pickup or add/drop made "now" is really tied to: the episode whose results just created the
// opening (an elimination) or window (an active-roster upgrade), not some future episode number that
// may not even exist yet. Null before anything has happened. Used to stamp MidSeasonLogEntry.episode
// (MidSeasonLogic.log) so the transaction history can show "Episode N" instead
// of a bare timestamp.
function lastCompletedEpisode(state){
  const played = [...state.episodes].filter(e => inPlay(state, e.number) && EpisodeLogic.hasResults(e)).sort((a,b) => b.number - a.number);
  return played.length ? played[0].number : null;
}

// The episode "this week's choice" is being made for -- Eliminator Pool's pick, Active Roster's
// lineup, Overview's side bets: the next one to reveal when catching up, otherwise the latest, but
// never before the league's own start episode (a league set to start later picks/fields for that
// one first). One shared definition so all three agree on which episode is "now": its number
// (null past a span's last episode: nothing left to choose for), and the episode itself.
function currentEpisodeNumber(state){
  const start = startEpisode(state);
  if(start === null) return null; // waiting for its phase: nothing to choose for yet
  const number = Math.max(BetLogic.upcomingEpisodeNumber(state), start);
  return inPlay(state, number) ? number : null;
}
function currentEpisode(state){
  const number = currentEpisodeNumber(state);
  if(number === null) return null;
  return state.episodes.find(e => e.number === number) || null;
}

// Reads a castaway object's owner list, tolerating a castaway that predates the field. Kept
// module-private: the filter predicates below already hold the castaway object, so going through
// Core.ownersOf (which looks it up by id) would be pointless indirection -- see the ownership
// comment in Core for which call sites are expected to use the helpers instead.
function ownerListOf(c){ return (c && c.ownerIds) || []; }
function leagueGhostOwners(state, c){ const g = ownersAside(state); return ownerListOf(c).filter(id => g.has(id)); }

// Late joiners (GhostLogic, docs/PLAN-late-joiners.md): a ghost's team lives in ownerIds like anyone
// else's, but it's private -- the rest of the league never sees it -- so it must never take a castaway
// off the board for them. Exclusivity ("is this castaway free?") asks about the league's own players
// only; scoring and "is this mine?" keep reading ownerListOf as before.
function isGhost(p){ return !!(p && p.ghost); }
function ghostIdSet(state){ return new Set((state.players || []).filter(isGhost).map(p => p.id)); }
function leagueOwnersOf(state, c, aside){
  const skip = aside || ownersAside(state);
  return ownerListOf(c).filter(id => !skip.has(id));
}
// The owners the league's own exclusivity looks past: late joiners (their private teams), and (step A11 part 1) players knocked
// out of an exclusive draft, whose castaways are back in the pool (KnockoutLogic.frees) while they keep them for their own
// history. A loop over the cast works it out once and hands it to leagueOwnersOf.
function ownersAside(state){
  const set = ghostIdSet(state);
  if(KnockoutLogic.frees(state)) KnockoutLogic.outs(state).forEach((_, id) => set.add(id));
  return set;
}
// Taking part in the league's shared mechanics: draft order, blind-draft lock-ins, pickup and swap
// rounds. Ghosts play their own season alongside, so they're left out of all of these.
function inLeagueRotation(p){ return !!p && !p.disabled && p.active !== false && !isGhost(p); }

// The castaways a player originally drafted, whatever happened to them since. Derived rather than
// stored: every acquisition that ISN'T the draft (replenish, trade) is written to midSeason.log with
// the castaway it added and the one it dropped, so a player's first logged move for a castaway says
// how they came to hold it -- a drop first means they already had it, i.e. drafted it; an add first
// means they didn't. Castaways a player still holds with nothing logged were drafted too (draft,
// blind-draft reveal and activatePlayer are the only unlogged ways to gain one). The old
// acquiredVia/formerOwnerId pair can't answer this: both are overwritten by the next move.
function originalDraftPicks(state, playerId){
  const first = {};
  ((state.midSeason && state.midSeason.log) || []).forEach(tx => {
    if(tx.playerId !== playerId) return;
    if(tx.droppedCastawayId && !(tx.droppedCastawayId in first)) first[tx.droppedCastawayId] = 'drop';
    if(tx.addedCastawayId && !(tx.addedCastawayId in first)) first[tx.addedCastawayId] = 'add';
  });
  return (state.castaways||[]).filter(c =>
    first[c.id] ? first[c.id] === 'drop' : ownerListOf(c).includes(playerId));
}

// ---------- Core: id generation + basic entity lookups, used by every other class ----------
// Names as compared, never as displayed: accents folded ('Thiên' -> 'thien'), punctuation and
// quotes turned into separators ('Kimberly "Kilby" K.' -> 'kimberly kilby k'), case dropped,
// whitespace collapsed. Wiki tables and hand-typed names disagree about all three, and none of
// those disagreements should be able to lose a castaway. See Core.findCastawayByName.
function normalizeName(name){
  return String(name == null ? '' : name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

class Core {
  static uid(prefix){ return prefix+'_'+Math.random().toString(36).slice(2,9); }
  static getPlayer(state, id){ return state.players.find(p=>p.id===id); }
  // Resolves a name FROM THE WIKI to a castaway in this league.
  //
  // Needed because the wiki is inconsistent about which name it prints where: the cast table gives
  // full names ("Bruce Perreault"), but the episode guide and the vote table's own cells give first
  // names only ("Bruce"). An import keyed on exact names would match nothing at all from those two.
  //
  // Returns {castaway} on a confident match, {ambiguous:[names]} when a first name fits more than one
  // castaway, or {} when nothing fits. Ambiguity is reported rather than resolved -- picking one of
  // two people named Matt is the kind of quiet guess that lands wrong data in a scored league.
  // Resolves a name from OUTSIDE this league -- a wiki table, a commissioner's typing -- to one of
  // its castaways. Returns {castaway}, {ambiguous:[names]}, or {} for no match.
  //
  // Tried in tiers, most exact first, and a tier that matches more than one person REFUSES rather
  // than picking: the wiki prints short names in its vote tables and two castaways can share one, so
  // a coin flip here would silently score the wrong person.
  //
  // The tiers exist because of what the wiki actually does. Its cast table gives a full name
  // ('Kimberly "Kilby" Kilbourne', 'Thien An Nguyen') while its vote grid and episode guide use
  // whatever the show calls that person on screen ('Kilby', 'Thien An'). The old version had one
  // fallback -- a single word matched against first names only -- so a nickname that isn't the first
  // name, a two-word short name, and any name whose accents differ between the two tables all failed
  // outright, and an unmatched name used to fail the whole import.
  static findCastawayByName(state, name){
    const wanted = normalizeName(name);
    if(!wanted) return {};
    const cast = state.castaways || [];
    const wantedTokens = wanted.split(' ');

    // Each tier returns as soon as it finds anything at all -- one match wins, several are ambiguous,
    // and only an empty tier falls through to a looser one.
    const tier = (predicate) => {
      const hits = cast.filter(predicate);
      if(hits.length === 1) return { castaway: hits[0] };
      if(hits.length > 1) return { ambiguous: hits.map(c=>c.name) };
      return null;
    };
    const tokensOf = (c) => normalizeName(c.name).split(' ').filter(Boolean);

    return (
      // 1. the same name, ignoring case, accents and punctuation.
      tier(c => normalizeName(c.name) === wanted) ||
      //    what they're called (cast-name.js): what the season says they go by, else a nickname in quotes in their name, else their
      //    first name. It needn't be in their full name ('Boston Rob' for Rob Mariano), and it tells two people with one first name
      //    apart ('Chris' is Chris Underwood where the other Chris is only ever CT). Two people called the same still refuse.
      tier(c => normalizeName(c.goesBy || fromName(c.name)) === wanted) ||
      // 2. every word of the wanted name appears in theirs: 'Kilby' in 'Kimberly Kilby Kilbourne',
      //    'Thien An' in 'Thien An Nguyen', 'Matt' in 'Matt Blankinship'. Still strict in the way the
      //    old comment cared about -- 'Matt Blankinship' can't match a different Matt, because BOTH
      //    words have to be there.
      tier(c => { const t = tokensOf(c); return wantedTokens.every(w => t.includes(w)); }) ||
      // 3. the reverse, for when the wiki's grid is FULLER than the cast list: 'Thien An Nguyen'
      //    matching a castaway entered as 'Thien An'.
      tier(c => { const t = tokensOf(c); return t.length > 0 && t.every(w => wantedTokens.includes(w)); }) ||
      // 4. last resort, prefixes of at least three letters, for shortenings the tiers above miss
      //    ('Yam' -> 'Yamil'). Three rather than two so an initial can't sweep up a whole tribe.
      tier(c => { const t = tokensOf(c); return wantedTokens.every(w => w.length >= 3 && t.some(x => x.startsWith(w) || w.startsWith(x))); }) ||
      {}
    );
  }
  // Resolves a SEASON's name for someone -- a staged result's castaway_name, which is the season
  // cast's own spelling -- to this league's castaway (docs/PLAN-universal-season-cast.md, piece 7). By
  // the link first: the season_cast row with exactly that name, then whoever here is linked to it
  // (castaway.seasonCastId), whatever this league calls them. Only when that finds nobody -- no season
  // cast given, a league not linked yet, data from before the links -- does it fall back to the loose
  // findCastawayByName. `seasonCast` is that season's rows, [{ id, name }].
  static findSeasonCastaway(state, name, seasonCast){
    const wanted = String(name == null ? '' : name).trim().toLowerCase();
    const row = wanted && (seasonCast || []).find(r => String(r.name).trim().toLowerCase() === wanted);
    const linked = row && (state.castaways || []).find(c => c.seasonCastId === row.id);
    return linked ? { castaway: linked } : Core.findCastawayByName(state, name);
  }
  static getCastaway(state, id){ return state.castaways.find(c=>c.id===id); }
  static getTribe(state, id){ return state.tribes.find(t=>t.id===id); }

  // ---- ownership ----
  // Castaway ownership is `castaway.ownerIds: string[]`, not a scalar owner, for EVERY league
  // type -- exclusive-ownership leagues (today's only shipped mode) are simply the case where the
  // array never exceeds length 1, enforced by the draft strategy rather than by the data shape.
  // That keeps shared-ownership league types (several players owning the same castaway) from
  // needing a second parallel field that every ownership-aware call site would have to branch on.
  // WRITES always go through setOwner/addOwner/removeOwner below -- that's where the one-owner-max
  // invariant of exclusive mode lives. Plain reads of the array (`c.ownerIds[0]`,
  // `c.ownerIds.includes(id)`) are fine where the caller already holds the castaway object; the
  // read helpers here are for callers that only have an id.
  static ownersOf(state, castawayId){ return ownerListOf(Core.getCastaway(state, castawayId)); }
  static ownedCastawayIds(state, playerId){ return state.castaways.filter(c=>ownerListOf(c).includes(playerId)).map(c=>c.id); }
  static isOwnedBy(state, castawayId, playerId){ return Core.ownersOf(state, castawayId).includes(playerId); }
  // Exclusive-mode convenience: drops any existing owners and sets exactly one. A null/undefined
  // playerId clears ownership entirely (used by undraft and by replenish/trade drops).
  static setOwner(state, castawayId, playerId){
    const c = Core.getCastaway(state, castawayId);
    // A ghost's private ownership survives the league's own moves (see leagueOwnersOf), and so does a knocked-out player's (A11
    // part 1: their history; their castaways are free for everyone else).
    if(c) c.ownerIds = [...leagueGhostOwners(state, c), ...(playerId ? [playerId] : [])];
  }
  // Shared-mode primitives: add/remove a single owner without disturbing the others.
  static addOwner(state, castawayId, playerId){
    const c = Core.getCastaway(state, castawayId);
    if(!c || !playerId) return;
    if(!c.ownerIds) c.ownerIds = [];
    if(!c.ownerIds.includes(playerId)) c.ownerIds.push(playerId);
  }
  static removeOwner(state, castawayId, playerId){
    const c = Core.getCastaway(state, castawayId);
    if(!c || !c.ownerIds) return;
    c.ownerIds = c.ownerIds.filter(id=>id!==playerId);
  }
}

// ---------- StintLogic: who's in and who's out, asked of an episode (docs/PLAN-returns.md) ----------
// `castaway.status`, `exitEpisodeId`, `exitMethod` and `placementOrder` say how someone stands at the mark the state is read at.
// Whoever asks about an episode by itself (were they still in going into it, had they gone by the end of it, whose place was
// what then) asks here, never by comparing exitEpisodeId with an episode themselves.
//
// Somebody who's come back has stints too: `castaway.stints`, [{ from, out, method }], each a spell in the game: `from` the episode
// (its id) they came back in, null for the first; `out` the one they left in, null while they're in. Nobody else has the field, so a
// season without a return is stored and read as it always was. An episode's exits (`events`) and its returns (`returns`) are the
// record; the stints, and with them the four fields above, are worked out from it (settle) whenever either changes or a copy is cut
// at somebody's mark. So a copy cut before the return holds nothing that says there will be one.
class StintLogic {
  // The state's reader, for a loop over the cast: its episodes' numbers looked up once.
  //   exit(c, k)        the exit they're out by at episode k's end, { episode, id, method, recorded }, or null while they're in. An
  //                     exit with no episode recorded (history typed in by hand) counts as before the first: episode 0, `recorded` false
  //   gone(c, k)        whether they're out at episode k's end (k left out: now)
  //   goneBefore(c, n)  whether they were out going into episode n
  //   backIn(c, n)      whether they came back in episode n
  //   playedIn(c, n)    whether they were in the game for any of episode n: in going into it, or back in it
  //   playedSince(c, n) whether they were in it for any of episode n or anything after
  //   leftIn(c, n)      their exit in episode n, whatever came of them since, or null
  //   place(c, k)       their place in the order people went (the first out 1) as it stood at episode k's end; null while in, or with
  //                     none recorded
  static at(state){
    const numberOf = new Map((state.episodes || []).map(e => [e.id, e.number]));
    const exitOf = (id, method) => {
      const recorded = numberOf.has(id);
      return { episode: recorded ? numberOf.get(id) : 0, id, method, recorded };
    };
    // A return's episode; a first stint's, before everything.
    const fromOf = s => (s.from === null ? -Infinity : numberOf.has(s.from) ? numberOf.get(s.from) : 0);
    const exit = (c, k = Infinity) => {
      if(!c) return null;
      if(c.stints){
        const s = [...c.stints].reverse().find(x => fromOf(x) <= k);
        const out = s && s.out !== null ? exitOf(s.out, s.method) : null;
        return out && out.episode <= k ? out : null;
      }
      if(c.status !== 'eliminated') return null;
      const out = exitOf(c.exitEpisodeId, c.exitMethod);
      return out.episode <= k ? out : null;
    };
    const gone = (c, k = Infinity) => exit(c, k) !== null;
    const goneBefore = (c, n) => gone(c, n - 1);
    const backSince = (c, n, to) => !!c && !!c.stints && c.stints.some(s => s.from !== null && fromOf(s) >= n && fromOf(s) <= to);
    const returned = StintLogic.any(state);
    const orders = new Map();
    return {
      exit, gone, goneBefore,
      backIn: (c, n) => backSince(c, n, n),
      playedIn: (c, n) => !goneBefore(c, n) || backSince(c, n, n),
      playedSince: (c, n) => !goneBefore(c, n) || backSince(c, n, Infinity),
      leftIn: (c, n) => {
        const outs = c && c.stints ? c.stints.filter(s => s.out !== null).map(s => exitOf(s.out, s.method)) : [exit(c)];
        return outs.find(x => x && x.recorded && x.episode === n) || null;
      },
      place: (c, k = Infinity) => {
        if(!gone(c, k)) return null;
        if(!returned) return typeof c.placementOrder === 'number' ? c.placementOrder : null;
        // Somebody's come back: a place is where they stand among those out at that mark, so it's one less (and they finished one lower) for whoever went after
        // somebody the night that somebody returns, and stays as it was at every mark before.
        if(!orders.has(k)) orders.set(k, StintLogic.order(state, x => exit(x, k)));
        const at = orders.get(k).indexOf(c.id);
        return at < 0 ? null : at + 1;
      },
    };
  }
  /** Whether someone's out at episode k's end, asked once (a loop takes the reader: at). */
  static goneAt(state, c, k){ return StintLogic.at(state).gone(c, k); }
  /** Whether someone was out going into episode n. */
  static goneBefore(state, c, n){ return StintLogic.at(state).goneBefore(c, n); }
  /** Whether anybody in this state has come back, as far as it goes. */
  static any(state){ return (state.castaways || []).some(c => !!c.stints); }
  /** `c` as they stood at episode k's end: themselves when nothing's come of them since, else a copy that says only that. */
  static asOf(state, c, k){
    const at = StintLogic.at(state), out = at.exit(c, k);
    if(out ? !StintLogic.any(state) : c.status !== 'eliminated') return c;
    const then = out
      ? { ...c, status: 'eliminated', exitEpisodeId: out.id, exitMethod: out.method, placementOrder: at.place(c, k) }
      : { ...c, status: 'active', exitEpisodeId: null, exitMethod: null, placementOrder: null };
    delete then.stints;
    return then;
  }
  // BACKLOG 116 (PLAYTEST-REPORT finding 17): where an exit ranks within its night, so a finale's places follow how each finished, not
  // the order research named them in (the bot names the winner first: Dancing with the Stars' winner finished 5th). Anyone knocked out
  // first (0: an exit that isn't one of the format's endgame exits, Survivor's fire-making loser among them), then the endgame exits in
  // the format's order (its lists run lowest place first: "Fifth place" … "Runner-up"), the winner above them all wherever it's listed.
  static finishRank(state){
    const f = formatOf(state);
    const endgame = f.endgameExitMethods || [], winner = f.winnerExitMethod == null ? null : f.winnerExitMethod;
    return method => (!method ? 0 : winner !== null && method === winner ? endgame.length + 1 : endgame.indexOf(method) + 1);
  }
  // The ids of everyone out, the first out first: by the episode, then how they finished in it, then the night's own order.
  // `exitOf`: each one's exit (the reader's), so the order can be asked as it stood at a mark. Somebody out with no place recorded and
  // no stints is left out, as they always have been.
  static order(state, exitOf){
    const finish = StintLogic.finishRank(state);
    const night = new Map((state.episodes || []).flatMap(e => (e.events || []).map((ev, i) => [e.id + '|' + ev.castawayId, i])));
    return (state.castaways || [])
      .flatMap(c => {
        const out = exitOf(c);
        if(!out || !(c.stints || typeof c.placementOrder === 'number')) return [];
        const at = night.get(out.id + '|' + c.id);
        return [{ id: c.id, k: [out.episode, finish(out.method), at === undefined ? -1 : at, c.placementOrder || 0] }];
      })
      .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.k[3] - b.k[3])
      .map(x => x.id);
  }
  // One person's nights as the episodes record them, for stints.js: their exits and their returns. `more`: one to try, { ep, method }
  // (an exit) or { ep } (a return).
  static nights(state, castawayId, more){
    const by = new Map();
    const night = ep => { if(!by.has(ep.id)) by.set(ep.id, { n: ep.number, out: null, back: false }); return by.get(ep.id); };
    (state.episodes || []).forEach(ep => {
      const ev = (ep.events || []).find(e => e.castawayId === castawayId);
      if(ev) night(ep).out = { id: ep.id, method: ev.method };
      if((ep.returns || []).some(r => r.castawayId === castawayId)) night(ep).back = true;
    });
    if(more) Object.assign(night(more.ep), more.method ? { out: { id: more.ep.id, method: more.method } } : { back: true });
    return [...by.values()].sort((a, b) => a.n - b.n);
  }
  // Whether an exit (`method`) or a return (none) of someone's in this episode can be right with everything else recorded of them.
  static fits(state, ep, castawayId, method){
    const { doubts } = stintsOf(StintLogic.nights(state, castawayId, { ep, method }));
    return !doubts.some(d => d.n === ep.number && d.what === (method ? 'exit' : 'return'));
  }
  // The stints of everyone who has a return (or had one: taken back, or past the mark a copy was cut at), and how each stands now by
  // them; then everyone's place. Does nothing at all to a season nobody has come back in.
  static settle(state){
    const eps = state.episodes || [], cast = state.castaways || [];
    const back = new Set(eps.flatMap(e => (e.returns || []).map(r => r.castawayId)));
    if(!back.size && !StintLogic.any(state)) return false;
    const idOf = new Map(eps.map(e => [e.number, e.id]));
    const log = (state.midSeason && state.midSeason.log) || [];
    cast.forEach(c => {
      if(!c.stints && !back.has(c.id)) return;
      const { stints } = stintsOf(StintLogic.nights(state, c.id));
      const last = stints[stints.length - 1];
      if(stints.length > 1) c.stints = stints.map(s => ({ from: s.from === null ? null : idOf.get(s.from), out: s.out === null ? null : idOf.get(s.out), method: s.exit ? s.exit.method : null }));
      else delete c.stints;
      c.status = last.exit ? 'eliminated' : 'active';
      c.exitEpisodeId = last.exit ? last.exit.id : null;
      c.exitMethod = last.exit ? last.exit.method : null;
      c.placementOrder = last.exit ? 0 : null;
      // Replaced for this exit (WaiverLogic.replacedFor), never for one they've come back from: the log's say.
      c.replenishClaimed = !!last.exit && log.some(tx => tx.type === 'replenish' && tx.droppedCastawayId === c.id && (!Number.isInteger(tx.episode) || tx.episode >= last.out));
    });
    const at = StintLogic.at(state);
    const byId = new Map(cast.map(c => [c.id, c]));
    StintLogic.order(state, c => at.exit(c)).forEach((id, i) => { byId.get(id).placementOrder = i + 1; });
    return true;
  }
}

// ---------- EliminationOrderScoringStrategy: the 'classic-draft' league type's scoring ----------
// A castaway earns 1 point, plus 1 for every elimination they outlast, counted as it happens: out
// 4th = 4, the winner of 18 = 18, still in after k eliminations = k + 1 so far. Final totals are
// exactly the old "sum of placementOrder" (an eliminated castaway's placementOrder IS 1 + the
// eliminations before theirs); counting live just stops a mid-season table ranking whoever lost
// someone early first. Plus an optional side-bet bonus layer and an optional finale-prediction layer.
// `locked` is every owned castaway's points so far; `banked` is the part from castaways already out.
//
// In reverse (A9 part 2, the spec's score.reverse: "the earlier your castaways go home, the more you score"), each castaway
// earns 1 plus 1 for everyone who outlasts them: the cast's size + 1 less their Outlast points, so out first of 18 = 18, the
// winner 1. Counted live the same way: someone still in after k eliminations counts what they'd score if they went home next
// (the cast less k), shrinking by 1 for each boot they outlast, so a mid-season table ranks as the end would if everyone went
// home next.
class EliminationOrderScoringStrategy {
  /** Whether the game scores the boot order in reverse (A9 part 2). */
  static reversed(state){ const score = gameOf(state).score; return score.by === 'place' && score.reverse === true; }
  // BACKLOG 62 (the user's decisions, 2026-11-14 for a stage, 2026-11-19 for a game of its own): an Outlast counts boots from its
  // own start, so one that starts mid-season (a stage from the merge, or a game of its own from Episode 4) starts everyone level:
  // the boots before its start, or every boot so far while it hasn't started, aren't counted (the sequence's mark.base). One from
  // the season's start counts nothing less. Never in reverse (a place there is already the cast less the boots before it).
  // `k`: at an episode's end, where somebody has come back (one who'd left before the start and is in again is no boot before it).
  static baseOf(state, k = Infinity){
    if(EliminationOrderScoringStrategy.reversed(state)) return 0;
    const start = startEpisode(state);
    const stints = StintLogic.at(state);
    if(StintLogic.any(state) && start !== null) return state.castaways.filter(c => { const out = stints.exit(c, k); return !!out && out.episode < start; }).length;
    return (state.castaways || []).filter(c => stints.place(c, start === null ? Infinity : start - 1) !== null).length;
  }
  /** The season as this copy sees it, for a place (the sequence's mark): the cast's size, the boots so far, the reverse, and the boots a stage doesn't count. */
  static mark(state){
    const stints = StintLogic.at(state);
    const outBy = k => state.castaways.filter(x => stints.place(x, k) !== null).length;
    const reverse = EliminationOrderScoringStrategy.reversed(state), base = EliminationOrderScoringStrategy.baseOf(state);
    const returned = StintLogic.any(state);
    // The mark going into an episode, for a crowned season's cap (BACKLOG 248): the boots out by its number (none recorded: from the start).
    const at = k => ({ size: state.castaways.length, out: outBy(k), reverse, base: returned ? EliminationOrderScoringStrategy.baseOf(state, k) : base });
    return { size: state.castaways.length, out: outBy(Infinity), reverse, base, cap: crownCap(state, Infinity, at) };
  }
  /** One castaway's Classic points so far, on whatever (spoiler-trimmed) state the viewer sees. */
  static castawayPoints(state, c){
    if(c.status==='eliminated'){
      if(typeof c.placementOrder!=='number') return 0;
      return Seq.placed(c.placementOrder, { size: state.castaways.length, reverse: EliminationOrderScoringStrategy.reversed(state), base: EliminationOrderScoringStrategy.baseOf(state) });
    }
    return EliminationOrderScoringStrategy.stillInPoints(state);
  }
  /** What every castaway still in has earned so far: 1 + the eliminations they've outlasted (in reverse: the cast less them). */
  static stillInPoints(state){ return Seq.stillIn(EliminationOrderScoringStrategy.mark(state)); }
  // The scoring sequence for an Outlast (C2): the draft's one walk at now (ScoringLogic.walk: (1) who each seat holds now; (2) each
  // holding's line, its place as a value as this copy sees it, a pickup bringing its whole place and someone dropped counting for
  // nobody; (4) their sum, never rounded); side bets and finale predictions beside it (addSideLayers); C2 part 4c, its own questions'
  // points (`questions`, as the server graded them on this copy: AnswerLogic.lines); (6) the total, ranked (rounded once its own
  // questions are in it: a pot's share is cents).
  static compute(state){
    const results = {};
    const asks = draftAsks(state);
    state.players.forEach(p=> results[p.id] = asked({playerId:p.id, name:p.name, color:p.color, locked:0, banked:0, bonus:0, finale:0, total:0, roster:[], formerRoster:[]}, asks));
    const now = ScoringLogic.walk(state, { now: true }).now;
    // Per-player, via Core.ownedCastawayIds rather than a single scalar owner per castaway, so a
    // castaway with several owners (shared-ownership league types) contributes its placement to
    // each of them. In exclusive-ownership leagues every castaway has at most one owner, so this
    // sums to exactly what the old single-owner pass produced.
    state.players.forEach(p=>{
      Core.ownedCastawayIds(state, p.id).forEach(cid=> results[p.id].roster.push(Core.getCastaway(state, cid)));
      const at = now.get(p.id);
      results[p.id].locked = at.locked;
      results[p.id].banked = at.banked;
      if(asks) results[p.id].questions = at.questions;
      // A14 part 3: a bounty's points, a gain or a loss.
      if(at.bounty !== undefined) results[p.id].bounty = at.bounty;
      // A14 part 4: secret roles' points, once revealed.
      if(at.role !== undefined) results[p.id].role = at.role;
    });
    state.castaways.forEach(c=>{
      // Dropped via replenish/trade: no longer counts (C3: with a multiplier on how a holding joined, what they earned while
      // that seat held them still does), but still shown (grayed out) for history, under the last seat to let them go.
      if(c.formerOwnerId && results[c.formerOwnerId]){
        results[c.formerOwnerId].formerRoster.push(c);
      }
    });
    const bets = addSideLayers(state, results);
    // Rounded once its own questions (a pot's share), a multiplier on how a holding joined (C3: half a place) or a bounty (A14 part
    // 3: half a point) are in it.
    const rounded = asks || !!joinedFactors(state) || !!BountyLogic.of(state) || !!SecretRoleLogic.known(state);
    Object.values(results).forEach(r=> r.total = Seq.total(r, bets, rounded));
    // The tie-break (the user, 2026-12-11): level on points, whose best castaway finished highest, the most any one of yours earned
    // (a place: in reverse too, the most points is the best finish). Your castaways now; one you dropped counts for nobody.
    Object.values(results).forEach(r=> r.best = r.roster.reduce((m, c) => Math.max(m, EliminationOrderScoringStrategy.castawayPoints(state, c)), 0));
    return Object.values(results).sort((a,b) => PickEmScoringStrategy.compareKeys(rankKey(state, b), rankKey(state, a)));
  }
}
// C3: a draft's multipliers on how a holding joined (score.multiply, read as the one multiplier piece: Spec.multipliersOf), or null
// for none: a lineup's, best ball's or an Outlast's (never in reverse: our check refuses it there). Each holding's line is what it
// earns while it's yours times the factor for how it joined (Seq.stints, from the mid-season log).
function joinedFactors(state){
  // The game that's played (as the walk reads it: a spec no game plays is scored as a plain Outlast).
  const g = playedGame(state);
  if(!g.get || g.get.by !== 'draft' || !(g.score.by === 'moments' || (g.score.by === 'place' && g.score.reverse !== true))) return null;
  const list = Spec.multipliersOf(g).filter(f => f.on === 'joined' && (typeof f.times === 'number' || Array.isArray(f.times)));
  return list.length ? list : null;
}
// What a stint's line multiplies by: each factor on how it joined that names it (at most one does: each way of joining is said once).
function joinedTimesOf(factors, stint){
  return factors.reduce((x, f) => x * Seq.factorOf(f, { stint }), 1);
}
// C2 part 4c: whether the game that's played has a draft's own questions (beyond its finale predictions), whose points are a line of
// their own on its rows (`questions`).
function draftAsks(state){ return Spec.draftQuestions(playedGame(state)).length > 0; }
// A score row with a draft's own questions' points beside its finale predictions (`questions`), where the game has them: every other
// game's row keeps its fields, in their order.
function asked(row, asks){
  if(!asks) return row;
  const out = {};
  for(const k of Object.keys(row)){ out[k] = row[k]; if(k === 'finale') out.questions = 0; }
  return out;
}
// The layers both drafts carry over how they score, as the spec says them: side bets while they're on (extras.bets: a bet
// needs company, it won't pay out unless two guessed), and finale predictions while they're on (the spec's two finale
// questions, A4), at their points, settled by the results (AnswerLogic). Adds each player's into `bonus` and `finale`;
// true when side bets count.
function addSideLayers(state, results){
  const extras = gameOf(state).extras;
  if(extras.bets){
    state.episodes.forEach(ep=>{
      // Only the game's own episodes: nothing before its start scores (a bet made there before the start moved later), and
      // one past a span's end has had its results taken out (spanView).
      if(!inPlay(state, ep.number)) return;
      // Its side bets' lines (a bet needs company: it won't pay out if nobody else guessed).
      Seq.betLines(ep.bets).forEach(l => { if(results[l.playerId]) results[l.playerId].bonus += l.points; });
    });
  }
  AnswerLogic.finalePoints(state).forEach((pts, playerId) => { if(results[playerId]) results[playerId].finale += pts; });
  return !!extras.bets;
}
// ---------- PickEmScoringStrategy: the 'pickem' league type's scoring ----------
// Points = (points per correct pick) x however many of a player's weekly picks survived their
// episode. Reuses ScoreRow's `locked` field as the generic "core score" slot -- same field
// EliminationOrderScoringStrategy sums boot-order into -- rather than widening the shared
// ScoreRow shape for a second league type; PickEmLeaderboardRow (frontend) presents it with its
// own pick'em-appropriate label instead of "Boot Order". `roster`/`formerRoster` stay empty:
// pickem has no roster at all (see PickEmLogic below).
//
// Streaks: a correct pick extends a player's streak; a wrong pick -- or NO pick for an episode that
// happened -- ends it. Players are ranked by their LONGEST streak, with total points (every correct
// pick, all streaks combined) breaking ties. The per-episode walk is PickEmLogic.history, shared with
// the Scoreboard's pick history so the two can't disagree.
//
// A pool with lives (A10 part 2: PickEmLogic.parts) adds each player's lives left, the episode they went out in for good (null
// while they're in), their mulligans and buybacks left; ranked by last one standing (rank 'standing': standingKey) or, as
// today, by streak.
class PickEmScoringStrategy {
  static compute(state){
    const results = {};
    const parts = PickEmLogic.parts(state);
    // A11 part 2: a pool whose end is the pool's walks everyone together, once.
    const all = PickEmLogic.histories(state);
    state.players.forEach(p=> {
      const h = all.get(p.id);
      results[p.id] = {playerId:p.id, name:p.name, color:p.color, locked:h.total, bonus:0, finale:0, total:h.total,
        longestStreak:h.longestStreak, currentStreak:h.currentStreak, roster:[], formerRoster:[]};
      if(parts) Object.assign(results[p.id], { lives: h.lives, out: h.out, mulligans: h.mulligans, buybacks: h.buybacks });
      // A11 part 2: out the night everyone left went out, sharing the win (allOut 'share').
      if(h.shared) results[p.id].shared = true;
    });
    if(gameOf(state).rank.level === 'made'){
      const made = PickEmLogic.made(state);
      state.players.forEach(p => { results[p.id].made = Seq.round(all.get(p.id).rows.reduce((n, r) => n + made(r), 0)); });
    }
    const rows = Object.values(results);
    if(parts && parts.standing) return rows.sort((a,b) => PickEmScoringStrategy.compareKeys(PickEmScoringStrategy.standingKey(b), PickEmScoringStrategy.standingKey(a)));
    // C2 part 4b: a pool ranked by its points (or head to head on them, its teams and handicap: their own apply ranks them after) by
    // its points.
    if(Spec.poolByPoints(gameOf(state))) return Seq.byTotal(rows);
    return rows.sort((a,b)=> b.longestStreak - a.longestStreak || b.total - a.total);
  }
  // Last one standing's order, as a key compared from its first number on (higher first): whoever's still in before whoever's
  // out; those in by their points, then lives left; those out by the episode they went out in (later first), then their points.
  // A11 part 2: those who share the win (out the night everyone left went out, allOut 'share') tie, whatever their points.
  static standingKey(r){ return Seq.standingKey(r); }
  static compareKeys(a, b){ return Seq.compareKeys(a, b); }
}
// The order a game's table ranks a score row in, as a key compared from its first number on (higher first, compareKeys): a
// pool's last one standing (standingKey) or longest streak, then its points; a stock market ranked by worth (A10 part 3c), its
// worth, then its points; an Outlast, its points, then its best castaway's finish; anything else, its points. One definition for the engine's own sorts, the table (game-view.ts
// tableOf) and the waivers' order by standings (Weekly Calls' and Weekly Bingo's tables rank by what's counted outside the state).
function rankKey(state, r){
  const g = gameOf(state);
  // A12 part 1: a game in stages ranks by its overall: points; points for places, then points; stages won, then places, then points.
  if(g.score.by === 'stages'){
    const by = g.overall && g.overall.by;
    return by === 'wins' ? [r.wins || 0, r.placePoints || 0, r.stagePoints || 0] : by === 'places' ? [r.placePoints || 0, r.stagePoints || 0] : [r.total || 0];
  }
  // C2 part 4b: a pool ranked by its points, or head to head on them, ranks as any game does below (its points, its teams', its record).
  if(Spec.isPool(g) && !Spec.poolByPoints(g)) return g.rank.by === 'standing' ? PickEmScoringStrategy.standingKey(r) : [r.longestStreak || 0, r.total];
  if(g.rank.by === 'worth' && MarketLogic.on(state)) return [r.worth || 0, r.total];
  // C2 part 4b: teams knocked out (a draft's cuts on the teams' totals), last team standing: every member shares their team's place
  // (in before out, out later first, then its points: TeamLogic.label puts its `out` on the row's team); someone on no team after
  // every team, by their own points.
  if(g.rank.by === 'standing' && TeamLogic.on(state)) return r.team ? [1, ...Seq.standingKey({ out: r.team.out, total: r.team.points })] : [0, 0, 0, r.total || 0];
  // A11 part 1: a draft that knocks players out, last one standing (its rows carry `out`: KnockoutLogic.apply); part 2b, a game of
  // questions' (AnswerLogic.applyWalk).
  if((g.get.by === 'draft' || g.score.by === 'answers') && g.rank.by === 'standing') return PickEmScoringStrategy.standingKey(r);
  // A11 part 3: co-op, won or lost by all: everyone shares one place, whatever their points.
  if(g.rank.by === 'coop') return [0];
  // A11 part 5: teams of players ranked by their points, every member sharing their team's place (TeamLogic.apply puts it on its
  // rows); someone never on a team after every team, by their own points. Head to head between teams ranks by the team's record.
  if(g.rank.by === 'total' && TeamLogic.on(state)) return r.team ? [1, r.team.points] : [0, r.total || 0];
  // A11 part 4: head to head, how far you went in the playoffs, then the standings: wins (a tie half), then the regular season's
  // points (MatchupLogic.apply puts them on its rows).
  // The playoffs' seats, level on all of it, by their seed (the one tie the seeding broke by who joined first).
  // L3 part 2d: head to head on a sport's categories (by each category) ranks the same way, its record the categories'.
  if((g.rank.by === 'matchups' || g.rank.by === 'categories') && MatchupLogic.on(state)) {
    const m = r.matchups;
    return m ? Seq.recordKey(m) : [0, 0, r.total || 0, 0];
  }
  // C5: weeks won, then the points in those weeks (a team's, between teams of players: WeekLogic.apply puts them on its rows), then
  // the row's own; a row in nobody's weeks (someone on no team) after everyone who was.
  if(g.rank.by === 'weeks' && WeekLogic.on(state)) {
    const w = r.weeks;
    return w ? [1, w.won, w.points, r.total || 0] : [0, 0, 0, r.total || 0];
  }
  // An Outlast (scored by place) level on points: whose best castaway finished highest (EliminationOrderScoringStrategy puts `best` on
  // its rows; the user, 2026-12-11). Level on that too, they share the place.
  if(g.score.by === 'place') return [r.total, r.best || 0];
  return [r.total];
}
// Weekly Calls (docs/PLAN-new-design.md step 12 part 2): a talk show's season game, scored from each person's calls
// (Call it), which live in the episode_calls table, not in a league's state, as a couch's calls are one per person and
// episode whatever game reads them. So in here everyone is level at 0; the server's game view counts the calls
// (src/lib/server/calls.ts callRights) and ranks the table by them (game-view.ts tableOf). Weekly Bingo (part 3) is the
// same, scored from each person's bingo lines (bingo_cards, src/lib/server/bingo.ts bingoLines).
class CallsScoringStrategy {
  static compute(state){
    return state.players.map(p => ({playerId:p.id, name:p.name, color:p.color, locked:0, bonus:0, finale:0, total:0, roster:[], formerRoster:[]}));
  }
}
// A game in stages (docs/PLAN-start-a-game-gpt.md step A12 part 1): its table is the overall, worked out from its stages' tables
// as the server hands them over (StageLogic), sorted as rankKey ranks it.
class StagesScoringStrategy {
  static compute(state){
    const by = new Map(StageLogic.overall(state).map(r => [r.playerId, r]));
    const rows = state.players.map(p => {
      const r = by.get(p.id) || { overall: 0, points: 0, placePoints: 0, wins: 0, stages: [] };
      return { playerId: p.id, name: p.name, color: p.color, locked: r.overall, bonus: 0, finale: 0, total: r.overall, roster: [], formerRoster: [],
        stages: r.stages, stagePoints: r.points, placePoints: r.placePoints, wins: r.wins };
    });
    return rows.sort((a, b) => PickEmScoringStrategy.compareKeys(rankKey(state, b), rankKey(state, a)));
  }
}
// ---------- BountyLogic: points that move between seats by what the results say (docs/PLAN-start-a-game-gpt.md step A14 part 3) ----------
// The spec's score.bounty ({ points, on: 'votedOut' }), a draft's: one of yours votes out one of someone else's, and you take the
// bounty's points from them. Who voted for whom is research's, stamped on each episode with results as its record
// (`episode.voteRecord`: { sure, why?, votes: [[voterId, votedForId]], out }, vote-records.ts from the season's stored research,
// formats/votes.js recordOf), on every read and write as the air times are (and saved with a write, read again on the next). Its
// fallback is void: an
// episode whose record isn't sure (research's votes don't add up to its own count against who went home, a name off the cast, a
// double boot asked as one vote each), or whose league results say someone else went home by a vote than research does, moves
// nothing. Worked out on every read, as the rest of a draft's walk is, so a corrected result or a re-researched episode works it
// out again.
class BountyLogic {
  /** The game's bounty ({ points, on }), or null: the game that's played's (a spec no game plays scores as a plain Outlast). */
  static of(state){ return Spec.bountyOf(playedGame(state)); }
  /** Every way of leaving the show's votes cause (formats/votes.js), as a Set: worked out once a walk. */
  static exitsOf(state){ return new Set(Formats.voteExits(formatOf(state))); }
  /** The episode's votes a bounty reads: [[voterId, votedForId]], each for someone this league's results say went home by a vote
   *  there, when the record is sure and says the same people did; [] for anything else (void). `exits`: exitsOf's. */
  static votesAt(state, ep, exits){
    const rec = ep && ep.voteRecord;
    if(!rec || rec.sure !== true || !Array.isArray(rec.votes)) return [];
    exits = exits || BountyLogic.exitsOf(state);
    const out = new Set((ep.events || []).filter(e => exits.has(e.method)).map(e => e.castawayId));
    if(!out.size) return [];
    const said = new Set(Array.isArray(rec.out) ? rec.out : []);
    if(said.size !== out.size || [...out].some(id => !said.has(id))) return [];
    return rec.votes.filter(v => Array.isArray(v) && out.has(v[1]) && v[0] !== v[1]);
  }
  /** Who of a seat's counts for an episode (step 1, as episodeScore holds them): a lineup's starters, best ball's or an Outlast's
   *  team as it stood then. */
  static heldFor(state, ep, playerId){
    if(playedGame(state).score.by === 'place' || ActiveRosterLogic.bestOf(state)) return ActiveRosterLogic.teamFor(state, ep, playerId);
    return ActiveRosterLogic.lineupFor(state, ep.id, playerId);
  }
  /** One episode's bounties for every seat: Map playerId -> points (a gain or a loss, rounded), or null when nothing moves. */
  static episodeLines(state, ep, bounty, exits){
    const votes = BountyLogic.votesAt(state, ep, exits);
    if(!votes.length) return null;
    const holders = new Map();
    (state.players || []).forEach(p => new Set(BountyLogic.heldFor(state, ep, p.id)).forEach(id => {
      if(!holders.has(id)) holders.set(id, []);
      holders.get(id).push(p.id);
    }));
    const out = new Map();
    Seq.bountyLines(votes, id => holders.get(id) || [], bounty.points).forEach(l => out.set(l.playerId, Seq.round((out.get(l.playerId) || 0) + l.points)));
    return out.size ? out : null;
  }
}

// ---------- SecretRoleLogic: secret roles among the players (docs/PLAN-start-a-game-gpt.md step A14 part 4) ----------
// The spec's score.roles ({ count, name, points, on, deal, reveal, mates }), a draft's: `count` of the game's seats are dealt the
// role at random once the game starts (deal, from a seed, as DrawLogic deals), and each scores `points` whenever someone a seat
// without the role holds goes home (on 'out') or is voted out ('votedOut', a way out the format's votes cause), whatever it holds
// itself. Who holds it is private until the reveal: the deal lives in the server's own table (secret_role_deals, migration 0210:
// secret-roles.ts), never in the state, which every route sends whole, and each seat is told only its own role (and, with `mates`,
// who else has it). At the reveal (the game's last episode's results, or the episode `reveal` names; whichever comes first) the
// server stamps the deal on the state (`state.secretRoles`: { at, holders }), as public as that episode's results (the spoiler view
// takes it off a copy that hasn't seen them), and from then on the walk counts the role's points: everything through the reveal's
// episode in that episode, each one after in its own. So nobody's table says who holds it before then, and no week's result
// before it moves (a race, a cut and head to head are refused beside it: the points would land all at once). Its fallbacks: a seat
// that joins after the deal holds none (nothing is dealt again); a seat that leaves keeps its role (its points are its row's, as its
// other points are); fewer than two seats, nobody gets it; an episode whose exits don't say how they went (votedOut) scores nothing.
class SecretRoleLogic {
  /** The game's secret roles with their defaults ({ count, name, points, on, deal, reveal, mates }), or null: the game played's. */
  static of(state){ return Spec.rolesOf(playedGame(state)); }
  /** The seats a deal deals among: in the game's rotation (no ghost, nobody disabled or still to be brought in); a seat catching up
   *  is one (a game at your own pace is all of them). */
  static seats(state){ return (state.players || []).filter(p => inLeagueRotation(p)).map(p => p.id); }
  /** Whether the server has dealt the game's roles (state.secretRolesDealt, its stamp: says only that they're dealt, never to whom):
   *  once they are, setGame keeps them as they were dealt. */
  static dealt(state){ return state.secretRolesDealt === true; }
  /** Whether the deal is due: the game has roles and has started (its first episode has locked or has results: TeamLogic.started). */
  static due(state, now){ return !!SecretRoleLogic.of(state) && TeamLogic.started(state, now); }
  /** Who `seed` deals the role to, changing nothing: { seats, holders } (the seats dealt among, and those given it, `count` of them
   *  or one fewer than the seats, none under two). */
  static deal(state, seed){
    const cfg = SecretRoleLogic.of(state);
    const seats = SecretRoleLogic.seats(state);
    if(!cfg || seats.length < 2) return { seats, holders: [] };
    const order = [...seats].sort((a, b) => hashUnit(`${seed}|role|${a}`) - hashUnit(`${seed}|role|${b}`) || (a < b ? -1 : a > b ? 1 : 0));
    return { seats, holders: order.slice(0, Math.min(cfg.count, seats.length - 1)).sort() };
  }
  /** The episode the roles are revealed after, once it has results (its number), or null: the one `reveal` names, else (or when the
   *  game ends first) the game's last episode with results once it's over. */
  static revealAt(state){
    const cfg = SecretRoleLogic.of(state);
    if(!cfg) return null;
    const last = lastEpisode(state);
    const played = (state.episodes || []).filter(e => inPlay(state, e.number) && (last === null || e.number <= last) && EpisodeLogic.hasResults(e)).map(e => e.number);
    if(Number.isInteger(cfg.reveal) && played.includes(cfg.reveal)) return cfg.reveal;
    return played.length && gameOver(state) ? Math.max(...played) : null;
  }
  /** The roles as this copy has them (the server's stamp once revealed: { at, holders }), or null. */
  static known(state){
    const r = state.secretRoles;
    return r && Number.isInteger(r.at) && Array.isArray(r.holders) ? r : null;
  }
  /** Who went home in an episode as the role is on: any way out (the night's, a winner aside), or a vote's (`exits`: exitsOf's). */
  static goneAt(state, ep, cfg, exits){
    if(cfg.on === 'votedOut') return (ep.events || []).filter(e => exits.has(e.method)).map(e => e.castawayId);
    return [...nightOf(state, ep).gone];
  }
  /** One episode's role points for each seat with the role (Map playerId -> points), or null when none scores. `holders`: the seats
   *  with it; `exits`: BountyLogic.exitsOf's (votedOut). */
  static episodeLines(state, ep, cfg, holders, exits){
    const gone = SecretRoleLogic.goneAt(state, ep, cfg, exits);
    if(!gone.length) return null;
    const held = new Map();
    (state.players || []).forEach(p => new Set(BountyLogic.heldFor(state, ep, p.id)).forEach(id => {
      if(!held.has(id)) held.set(id, []);
      held.get(id).push(p.id);
    }));
    const seated = new Set((state.players || []).map(p => p.id));
    const out = new Map();
    Seq.roleLines(gone, id => held.get(id) || [], holders.filter(id => seated.has(id)), cfg.points).forEach(l => out.set(l.playerId, Seq.round((out.get(l.playerId) || 0) + l.points)));
    return out.size ? out : null;
  }
  /** What a seat's role has scored in this copy so far (the seat's own read before the reveal: its role and only its own), through
   *  every episode the game plays with results. 0 for a seat without it. */
  static pointsOf(state, playerId, holders){
    const cfg = SecretRoleLogic.of(state);
    if(!cfg || !(holders || []).includes(playerId)) return 0;
    const last = lastEpisode(state);
    const exits = cfg.on === 'votedOut' ? BountyLogic.exitsOf(state) : null;
    let total = 0;
    (state.episodes || []).filter(e => inPlay(state, e.number) && (last === null || e.number <= last) && EpisodeLogic.hasResults(e)).forEach(ep => {
      const got = SecretRoleLogic.episodeLines(state, ep, cfg, holders, exits);
      if(got && got.has(playerId)) total = Seq.round(total + got.get(playerId));
    });
    return total;
  }
}

// ---------- TwistLogic: the top scorer's twist (docs/PLAN-start-a-game-gpt.md step A14 part 5) ----------
// The spec's score.twist ({ of, who, by, tie, closes, fallback }), a game scored by moments' (a lineup, best ball, a pick scored by
// what they do): after each episode's final results, its top scorer (or bottom one; by that episode's points or the standings
// through it, the walk's series), among the seats still playing, chooses one of the spec's twists for the next episode only: every
// point it scores times the twist's `times` (step 3, a factor beside the episode's own multiplier: timesFor), or one moment's points
// times it (step 2, that moment's lines that episode: scoredEvents, never the moment's own points a castaway's stats read). The
// choice is private until it closes (`closes` hours before the episode airs, or when it locks or has results): it lives in the
// server's own table
// (twist_choices, migration 0211: twists.ts), never in the state, and once closed the server files what the episode plays (the
// choice, if whoever made it still chooses by the data then; else the fallback: none, or one of the twists) and stamps it on the
// episode (`episode.twist`: { id, by, how }), public as the air times are. Once filed it stands: a result corrected after it never
// changes the twist that episode played (its players set their lineups for it). The guardrail: a player's choice changes the next
// episode's rules for everyone, never anyone's points directly; data still settles every one. Fallbacks, from the start: the game's
// first episode has none (nobody's scored); results not final by the close, a tie still tied, or a chooser who left: nobody chooses;
// a stamp naming a twist the spec no longer has plays nothing; a league at your own pace (its seats at different weeks) plays the
// fallback every episode, stamped by the server as it reads, nothing filed.
class TwistLogic {
  /** The game's twist with its defaults ({ of, who, by, tie, closes, fallback }), or null: the game played's. */
  static of(state){ return Spec.twistOf(playedGame(state)); }
  /** The twist episode `number` plays (its stamp's, one of the spec's), or null. */
  static at(state, number){
    const cfg = TwistLogic.of(state);
    if(!cfg || !Number.isInteger(number)) return null;
    const ep = (state.episodes || []).find(e => e.number === number);
    const id = ep && ep.twist && ep.twist.id;
    return id ? cfg.of.find(x => x && x.id === id) || null : null;
  }
  /** What every point in episode `number` multiplies by for its twist (1 without one, or one on a moment). */
  static timesAt(state, number){
    const t = TwistLogic.at(state, number);
    return t && !t.moment ? t.times : 1;
  }
  /** What moment `type`'s points in episode `number` multiply by for its twist (1 for any other moment, or none). */
  static momentTimes(state, type, number){
    const t = TwistLogic.at(state, number);
    return t && t.moment === type ? t.times : 1;
  }
  /** The episodes a twist can play: the game's, after its first, to its end. */
  static episodes(state){
    const start = startEpisode(state);
    if(start === null) return [];
    const last = lastEpisode(state);
    return (state.episodes || []).filter(e => e.number > start && inPlay(state, e.number) && (last === null || e.number <= last)).map(e => e.number).sort((a, b) => a - b);
  }
  /** When episode `n`'s choice closes (ms): `closes` hours before it airs, or null when its air time isn't known. */
  static closesAt(state, n){
    const cfg = TwistLogic.of(state);
    const ep = (state.episodes || []).find(e => e.number === n);
    return cfg && ep && ep.airsAt ? Date.parse(ep.airsAt) - cfg.closes * HOUR_MS : null;
  }
  /** Whether episode `n`'s choice has closed: at its close (closesAt), or once it locks or has results. (A league at your own pace
   *  files nothing: twists.ts stamps its fallback.) */
  static closed(state, n, now){
    const ep = (state.episodes || []).find(e => e.number === n);
    if(!ep) return false;
    if(EpisodeLogic.hasResults(ep) || closedForPlay(ep, now)) return true;
    const at = TwistLogic.closesAt(state, n);
    return at !== null && (now === undefined ? Date.now() : now) >= at;
  }
  /** The episode whose twist is being chosen now (the first the game plays that hasn't closed and isn't `filed`), or null; at your own
   *  pace nothing's chosen (twists.ts stampTwists). */
  static open(state, filed, now){
    if(RevealLogic.isCatchingUp(state)) return null;
    const n = TwistLogic.episodes(state).find(x => !filed(x) && !TwistLogic.closed(state, x, now));
    return n === undefined ? null : n;
  }
  /** Who chooses episode `n`'s twist, from episode n - 1's final results (the walk's series; `series` its, worked out once by a
   *  caller filing several): { playerId, tied? (level on the episode, and chosen by the standings) } or { playerId: null, why: 'first' (the game's first episode, or before it) | 'waiting'
   *  (n - 1's results aren't final) | 'tie' | 'nobody' (no seat playing) }. Among the seats in the game's rotation (TeamLogic's:
   *  nobody who left, no ghost); by the episode's points (that episode's total less the one before) or the standings through it,
   *  the most (top) or fewest (bottom); a tie broken by the standings (tie 'total') the same way, else nobody. */
  static chooserAt(state, n, series){
    const cfg = TwistLogic.of(state);
    const start = startEpisode(state);
    if(!cfg || start === null || n <= start) return { playerId: null, why: 'first' };
    const s = series || ScoringLogic.walk(state, { series: true }).series;
    const i = s.findIndex(r => r.number === n - 1);
    if(i < 0) return { playerId: null, why: 'waiting' };
    const seats = SecretRoleLogic.seats(state);
    if(!seats.length) return { playerId: null, why: 'nobody' };
    const total = id => s[i].totals.get(id) || 0;
    const week = id => Seq.round(total(id) - (i > 0 ? (s[i - 1].totals.get(id) || 0) : 0));
    const sign = cfg.who === 'bottom' ? -1 : 1;
    const most = (ids, f) => { const best = Math.max(...ids.map(id => sign * f(id))); return ids.filter(id => sign * f(id) === best); };
    let top = most(seats, cfg.by === 'total' ? total : week);
    const tied = top.length > 1;
    if(tied && cfg.tie === 'total') top = most(top, total);
    return top.length === 1 ? { playerId: top[0], ...(tied ? { tied: true } : {}) } : { playerId: null, why: 'tie' };
  }
  /** What episode `n` plays once its choice closes, changing nothing: { id (null: none), by, how }. `choice`: the one stored ({
   *  playerId, twist }) or null; it stands only if whoever made it still chooses by the data now, with one of the spec's twists. */
  static file(state, n, choice, series){
    const cfg = TwistLogic.of(state);
    const who = TwistLogic.chooserAt(state, n, series);
    if(choice && who.playerId && choice.playerId === who.playerId && cfg.of.some(x => x && x.id === choice.twist)) return { id: choice.twist, by: who.playerId, how: 'chosen' };
    return { id: cfg.fallback === 'none' ? null : cfg.fallback, by: null, how: 'fallback' };
  }
}

// A14 part 6 (docs/PLAN-start-a-game-gpt.md): a rotating host's questions. A card a host writes (game-spec `card.from: 'host'`): each
// episode one of the game's seats, in turn, writes its lines from the card's list (the show's moments research answers: the
// data-can-settle rule holds, the host only chooses which), and everyone answers them as the questions on the card (C7: askOf, a
// question for each line, graded by its moment that episode). The turn goes round the seats in the order the league lists them (the
// order they joined: a seat that joins later comes at the end), from the one after the episode before's host, skipping anyone who
// left. The host's lines live in host_cards (src/lib/server/host-cards.ts) while they write them, never in the state; once the
// host's time is up (`closes` hours before the episode airs, or once it locks or has results) the first read or write files what the
// card plays (file) and stamps it on the episode (`episode.cardChoice`: { moments, host, how }, or { fallback: true, host, how }),
// public, as a card the bot chooses is; filed once, it stands, so a line answered never changes its moment.
class HostLogic {
  /** The game's card when a host writes it ({ from: 'host', each, of, fallback, closes, hostAnswers }), or null. */
  static of(state){
    const c = Spec.cardOf(gameOf(state));
    return Spec.hostCard(c) ? c : null;
  }
  /** The episodes the card plays: the game's, from its first to its end. */
  static episodes(state){
    const start = startEpisode(state);
    if(start === null) return [];
    const last = lastEpisode(state);
    return (state.episodes || []).filter(e => inPlay(state, e.number) && (last === null || e.number <= last)).map(e => e.number).sort((a, b) => a - b);
  }
  /** When the host's time for episode `n`'s card is up (ms): `closes` hours before it airs, or null when its air time isn't known. */
  static closesAt(state, n){
    const cfg = HostLogic.of(state);
    const ep = (state.episodes || []).find(e => e.number === n);
    return cfg && ep && ep.airsAt ? Date.parse(ep.airsAt) - cfg.closes * HOUR_MS : null;
  }
  /** Whether the host's time for episode `n` is up: at closesAt, or once it locks or has results. With no air time known there's no
   *  deadline to wait for, so it's up once its host has chosen a whole card (`choice`, the one stored: { playerId, moments }), else at
   *  the lock (the code review's: waiting for the lock alone left nothing to answer). */
  static closed(state, n, now, choice){
    const ep = (state.episodes || []).find(e => e.number === n);
    if(!ep) return false;
    if(EpisodeLogic.hasResults(ep) || closedForPlay(ep, now)) return true;
    const at = HostLogic.closesAt(state, n);
    if(at === null){
      const cfg = HostLogic.of(state);
      return !!(cfg && choice && choice.playerId === HostLogic.hostAt(state, n) && Spec.hostLines(cfg.of, cfg.each, { moments: choice.moments }).length >= Math.min(cfg.each, cfg.of.length));
    }
    return (now === undefined ? Date.now() : now) >= at;
  }
  /** Who hosts episode `n` (a seat's id), or null (an episode the card doesn't play, or nobody playing). A filed episode's host is its
   *  stamp's; any other's, the seat after the episode before's host in the league's order (the first episode's, the first seat),
   *  skipping anyone not in the rotation (who left, a ghost). */
  static hostAt(state, n){
    if(!HostLogic.of(state)) return null;
    const { hosts } = HostLogic.walk(state, n);
    const last = hosts[hosts.length - 1];
    return last && last[0] === n ? last[1] : null;
  }
  /** Each episode's host through `n` ([[episode, host]], in order) and where the turn goes on from: the last of them the league still
   *  lists (a seat taken out of the league altogether has no place in its order, so the turn goes on from the one before them: the
   *  code review's). */
  static walk(state, n){
    const listed = new Set((state.players || []).map(p => p.id));
    const hosts = [];
    let anchor = null;
    for(const k of HostLogic.episodes(state)){
      if(k > n) break;
      const ep = state.episodes.find(e => e.number === k);
      const stamp = ep && ep.cardChoice;
      const host = stamp && typeof stamp === 'object' && stamp.host !== undefined ? stamp.host : (HostLogic.turn(state, anchor)[0] || null);
      hosts.push([k, host]);
      if(host !== null && listed.has(host)) anchor = host;
    }
    return { hosts, anchor };
  }
  /** Who hosts after episode `n`, in turn, every seat once (the next first). */
  static after(state, n){ return HostLogic.turn(state, HostLogic.walk(state, n).anchor); }
  /** The turn after seat `id` (null: from the start), every seat in the rotation once, in the league's order: the next host first,
   *  `id` itself last when it's still in it. */
  static turn(state, id){
    const all = (state.players || []).filter(p => !isGhost(p)).map(p => p.id);
    const seats = new Set(SecretRoleLogic.seats(state));
    const i = id === null || id === undefined ? -1 : all.indexOf(id);
    const out = [];
    for(let k = 1; k <= all.length; k++){
      const next = all[(i + k) % all.length];
      if(seats.has(next)) out.push(next);
    }
    return out;
  }
  /** What episode `n`'s card plays once the host's time is up, changing nothing: the host's lines, { moments (as hostLines reads
   *  them), host, how: 'host' }, when `choice` ({ playerId, moments }, the one stored, or null) is its host's by the data now and names
   *  one of the list's moments at least; else { fallback: true, host, how: 'fallback' } (the list in turn, or none). */
  static file(state, n, choice){
    const cfg = HostLogic.of(state);
    const host = HostLogic.hostAt(state, n);
    if(cfg && choice && host && choice.playerId === host){
      const moments = Spec.hostLines(cfg.of, cfg.each, { moments: choice.moments });
      if(moments.length) return { moments, host, how: 'host' };
    }
    return { fallback: true, host, how: 'fallback' };
  }
  /** Whether `playerId` sits out episode `n`'s card: they host it and the card says the host doesn't answer their own questions. */
  static sitsOut(state, n, playerId){
    const cfg = HostLogic.of(state);
    if(!cfg || cfg.hostAnswers !== false) return false;
    const c = cardChoiceAt(state, n);
    return !!c && c.host === playerId;
  }
}

// Thin dispatcher -- see "The pieces" comment near the top of this file. Delegates to the scorer the
// spec's score.by names (scorePiece): EliminationOrderScoringStrategy (the boot order: Outlast),
// ActiveRosterEventScoringStrategy (moments: Weekly Lineup, best ball), PickEmScoringStrategy (who
// survives: Survival Pool), StagesScoringStrategy (stages) or CallsScoringStrategy (answers and bingo
// lines, scored outside the state).
class ScoringLogic {
  // The scoring sequence for a draft, walked once (C2 part 2: where the table and the knockouts' series each had a walk of their
  // own), at two kinds of mark: each episode the game has played, once its results are final (`series`: what the week's results
  // read, a race, the cuts, head to head, the teams), and now (`now`: the table's, what each seat's holdings stand at with
  // everything known now). want: { series, now } (left out, both).
  //   series  [{ number, quiet, totals: Map playerId -> points through it, rows: Map playerId -> { locked, banked, bonus, finale,
  //           questions?, handicap? } }]: each episode from the game's start to its span's end with results, in order, all but the newest while
  //           its results are early (only final results move a week's result; an episode where nothing scored can stay early for
  //           good, so once a later one has results it's as final as it will be). Through each: what the holdings scored (locked;
  //           an Outlast's places of those out by then, banked), the side bets settled in the episodes walked, finale predictions
  //           from the finale's episode on, a draft's own questions graded through it (C2 part 4c), a handicap's points (A11 part 5b),
  //           and their total, rounded.
  //   now     Map playerId -> { locked, banked, questions? }: what each seat's holdings score with everything known now: a lineup, every
  //           episode with results, its newest early one too; an Outlast, its team now at the boots so far. Its side bets, finale
  //           predictions, handicap and market are the table's own beside it (addSideLayers, HandicapLogic.apply, MarketLogic), as
  //           they settle: the table counts a bet marked right, or finale predictions graded, before their episode's results are
  //           final, and the week's results wait for them.
  // What a mark reads (steps 1 to 4, then 5): an Outlast, who each seat held then (now, who it holds; at an episode, its moves from
  // that episode on taken back: Seq.heldAt) and each holding's place as a value as the season stood then (out by then, their place,
  // or nothing with no place recorded; still in, 1 plus the boots so far, in reverse the cast less them), never rounded; a lineup,
  // each episode's total as ActiveRosterLogic.episodeScore counts it (the starters or best ball's team, their moments, a captain's
  // and the episode's multiplier, best ball's best n, the group slots beside them), added up episode by episode (Seq.add). C2 part 4c:
  // a draft's own questions, a line of their own beside them, their points as the server graded them on this copy (AnswerLogic.lines:
  // through each episode, and now); a copy without them scores them as nothing. C3: with a multiplier on how a holding joined
  // (joinedFactors), each holding's line is what it earns while it's yours (Seq.stints: drafted, or the move that brought it, until
  // the move that let it go), times its factor: an Outlast's, its place where it was let go (or at the mark) less its place when it
  // joined (Seq.earnedWhileHeld), each line rounded and their sum; a lineup's, each moment line times it too (episodeScore). A14
  // part 3: a bounty's lines (BountyLogic.episodeLines: each vote moving points from who went home's seats to their voter's), added
  // up episode by episode beside them (`bounty`, on each row and now: a gain or a loss), never multiplied. A14 part 4: secret roles'
  // points once the roles are revealed (SecretRoleLogic.episodeLines on the server's stamp: `role`, on each row and now), everything
  // through the reveal's episode added in it, each episode after in its own, never multiplied.
  static walk(state, want){
    const w = want || { series: true, now: true };
    const game = gameOf(state);
    const players = state.players || [];
    const from = Spec.spanStart(game.span);
    const to = Spec.spanEnd(game.span);
    // A sport's week in progress too (step 1.1, part 2: EpisodeLogic.inProgress), as early results: its points so far in the totals,
    // never in the series head to head and a race or a cut read (the newest early episode waits: `final` below).
    const episodes = from === null ? [] : (state.episodes || []).filter(e => e.number >= from && (to === null || e.number <= to) && (EpisodeLogic.hasResults(e) || EpisodeLogic.inProgress(e))).sort((a,b) => a.number - b.number);
    const newest = episodes.length ? episodes[episodes.length - 1].number : null;
    // The game that's played (playedGame: a spec no game plays is scored as an Outlast, as its table's scorer is: scorePiece).
    const outlast = playedGame(state).score.by === 'place';
    const reverse = outlast && EliminationOrderScoringStrategy.reversed(state);
    const cast = state.castaways || [];
    const log = (state.midSeason && state.midSeason.log) || [];
    // An Outlast at mark k (an episode's number, or Infinity: now). Gone by then: out in an episode up to k (one with no episode
    // recorded, from the start); a boot outlasted, gone with a place recorded.
    const { gone: goneBy, place: placeAt } = StintLogic.at(state);
    // (BACKLOG 62: a stage's Outlast counts from its own start, EliminationOrderScoringStrategy.baseOf.)
    const base = outlast ? EliminationOrderScoringStrategy.baseOf(state) : 0;
    const returned = outlast && StintLogic.any(state);
    const plainAt = k => ({ size: cast.length, out: cast.filter(c => placeAt(c, k) !== null).length, reverse, base: returned ? EliminationOrderScoringStrategy.baseOf(state, k) : base });
    // BACKLOG 248: once the winner's crowned by k, someone still in is worth no more than the cap (crownCap).
    const markAt = k => ({ ...plainAt(k), cap: outlast ? crownCap(state, k, plainAt) : null });
    // C3: how each seat's holdings joined it, and each one's place as a value at a mark (out by then: their place, or nothing with
    // none recorded; still in, 1 plus the boots so far), for a multiplier on how a holding joined.
    const joined = joinedFactors(state);
    const stintsOf = joined ? new Map(players.map(p => [p.id, Seq.stints(Core.ownedCastawayIds(state, p.id), log, p.id)])) : null;
    const marks = new Map();
    const markOf = k => { if(!marks.has(k)) marks.set(k, markAt(k)); return marks.get(k); };
    const placedAt = (c, m, mark) => { const p = placeAt(c, m); return p === null ? 0 : Seq.placed(p, mark); };
    const valueAt = (c, m) => goneBy(c, m) ? placedAt(c, m, markOf(m)) : Seq.stillIn(markOf(m));
    const placesAt = (playerId, k, mark) => {
      if(joined){
        // Banked: what can't change any more (one out by then, or let go).
        let locked = 0, banked = 0;
        stintsOf.get(playerId).forEach(s => {
          const c = Core.getCastaway(state, s.id);
          const earned = c ? Seq.earnedWhileHeld(s, k, m => valueAt(c, m)) : 0;
          if(!earned) return;
          const pts = Seq.multiply(earned, [joinedTimesOf(joined, s)]);
          locked += pts;
          if(goneBy(c, k) || (s.ended && s.to < k)) banked += pts;
        });
        return { locked: Seq.round(locked), banked: Seq.round(banked) };
      }
      const stillIn = Seq.stillIn(mark);
      let locked = 0, banked = 0;
      Seq.heldAt(Core.ownedCastawayIds(state, playerId), log, playerId, k).forEach(id => {
        const c = Core.getCastaway(state, id);
        if(!c) return;
        if(!goneBy(c, k)) locked += stillIn;
        else { const pts = placedAt(c, k, mark); locked += pts; banked += pts; }
      });
      return { locked, banked };
    };
    const running = new Map(players.map(p => [p.id, 0]));
    const captains = new Map();
    const slots = !outlast && GroupSlotLogic.config(state) ? GroupSlotLogic.index(state) : undefined;
    // What only the series reads: the side bets settled in the episodes walked, finale predictions from the finale's episode on, a
    // handicap's points through each episode.
    const finaleEp = w.series ? finaleEpisodeOf(state) : null;
    const finale = finaleEp ? AnswerLogic.finalePoints(state) : new Map();
    const tally = w.series ? HandicapLogic.tally(state, episodes.map(e => e.number)) : null;
    // C2 part 4c: a draft's own questions' points, through each episode and now, as the server graded them on this copy.
    const asks = draftAsks(state);
    const lines = asks ? AnswerLogic.linesOf(state) : null;
    const askedAt = (at, id) => (at && typeof at[id] === 'number' ? at[id] : 0);
    const bets = new Map(players.map(p => [p.id, 0]));
    // A14 part 3: a bounty's points through each episode, and now.
    const bounty = BountyLogic.of(state);
    const taken = bounty ? new Map(players.map(p => [p.id, 0])) : null;
    const exits = bounty ? BountyLogic.exitsOf(state) : null;
    // A14 part 4: secret roles' points through each episode, and now, once they're revealed (before then, nobody's).
    const roles = SecretRoleLogic.of(state);
    const known = roles ? SecretRoleLogic.known(state) : null;
    const roled = known ? new Map(players.map(p => [p.id, 0])) : null;
    const owed = known ? new Map() : null;
    const roleExits = known && roles.on === 'votedOut' ? (exits || BountyLogic.exitsOf(state)) : null;
    let finaleIn = false;
    const series = [];
    for(const ep of episodes){
      // (A sport's week in progress never is, newest or not: a makeup game can leave one open behind a later week.)
      const final = !(EpisodeLogic.inProgress(ep) || (EpisodeLogic.resultsStage(ep) === 'early' && ep.number === newest));
      if(bounty && (w.now || final)){
        const moved = BountyLogic.episodeLines(state, ep, bounty, exits);
        if(moved) moved.forEach((pts, id) => { if(taken.has(id)) taken.set(id, Seq.round(taken.get(id) + pts)); });
      }
      if(known && (w.now || final)){
        const got = SecretRoleLogic.episodeLines(state, ep, roles, known.holders, roleExits);
        if(got) got.forEach((pts, id) => owed.set(id, Seq.round((owed.get(id) || 0) + pts)));
        if(ep.number >= known.at){
          owed.forEach((pts, id) => { if(roled.has(id)) roled.set(id, Seq.round(roled.get(id) + pts)); });
          owed.clear();
        }
      }
      if(!outlast && (w.now || final)){
        // L3 part 2: a game scored by a sport's stats, its episode's stat lines (ActiveRosterLogic.episodeScored).
        const scored = ActiveRosterLogic.episodeScored(state, ep);
        if(scored){
          const pre = { times: ActiveRosterLogic.timesFor(state, ep.number), slots, scored, joined, stints: stintsOf, captains };
          players.forEach(p => running.set(p.id, Seq.add(running.get(p.id), ActiveRosterLogic.episodeScore(state, ep, p.id, pre).total)));
        }
      }
      if(!w.series || !final) continue;
      // Side bets settled in it (addSideLayers' rule: a bet needs company).
      if(game.extras.bets) Seq.betLines(ep.bets).forEach(l => { if(bets.has(l.playerId)) bets.set(l.playerId, bets.get(l.playerId) + l.points); });
      if(finaleEp && finaleEp.id === ep.id) finaleIn = true;
      const mark = outlast ? markAt(ep.number) : null;
      const handicaps = tally ? tally(ep.number) : null;
      const totals = new Map();
      const rows = new Map();
      players.forEach(p => {
        const { locked, banked } = outlast ? placesAt(p.id, ep.number, mark) : { locked: running.get(p.id), banked: 0 };
        const bonus = game.extras.bets ? bets.get(p.id) : 0;
        const fin = finaleIn ? (finale.get(p.id) || 0) : 0;
        const handicap = handicaps ? (handicaps.get(p.id) || 0) : 0;
        const q = asks ? askedAt(lines && lines.through[ep.number], p.id) : 0;
        const row = { locked, banked, bonus, finale: fin };
        if(asks) row.questions = q;
        if(tally) row.handicap = handicap;
        const b = bounty ? taken.get(p.id) : 0;
        if(bounty) row.bounty = b;
        const r = known ? roled.get(p.id) : 0;
        if(known) row.role = r;
        rows.set(p.id, row);
        totals.set(p.id, Seq.round(locked + bonus + fin + handicap + q + b + r));
      });
      series.push({ number: ep.number, quiet: !!ep.noExit, totals, rows });
    }
    const now = new Map();
    if(w.now){
      const mark = outlast ? markAt(Infinity) : null;
      players.forEach(p => {
        const at = outlast ? placesAt(p.id, Infinity, mark) : { locked: running.get(p.id), banked: 0 };
        if(asks) at.questions = askedAt(lines && lines.now, p.id);
        if(bounty) at.bounty = taken.get(p.id);
        if(known) at.role = roled.get(p.id);
        now.set(p.id, at);
      });
    }
    return { series, now };
  }
  // A game over a span scores as it stood at its last episode (spanView). A11 part 1: a draft that knocks players out freezes
  // each one's points at their last episode in and ranks last one standing (KnockoutLogic.apply).
  static compute(state){
    const view = spanView(state);
    // A11 part 5b: a draft's handicap on its rows (a game of questions' is on its walk), before anything below ranks them.
    const rows = HandicapLogic.apply(view, scorePiece(state).compute(view));
    if(KnockoutLogic.on(view)){
      const run = KnockoutLogic.run(view);
      const out = KnockoutLogic.apply(view, rows, run);
      // C2 part 4b: teams knocked out or racing, each row its team (TeamLogic.label), ranked as the game ranks the teams (on the
      // same walk).
      return TeamLogic.on(view) ? TeamLogic.apply(view, out, run.teams ? run : null) : out;
    }
    // L3 part 2d: roto, each category ranking everyone on the game so far (RotoLogic).
    if(RotoLogic.on(view)) return RotoLogic.apply(view, rows);
    // A11 part 2b: a game of questions' walk, its points and who's out, as the server worked them out (AnswerLogic.walk).
    const walk = AnswerLogic.walkOf(view);
    // A11 part 4: head to head's records and playoffs (MatchupLogic); part 4b, on a game of questions' points from its walk. Part 5:
    // between teams of players, each row carrying its team (TeamLogic.label) and its team's record.
    if(MatchupLogic.on(view)){
      const own = walk ? AnswerLogic.walkRows(rows, walk) : rows;
      return MatchupLogic.apply(view, TeamLogic.on(view) ? TeamLogic.label(view, own) : own);
    }
    // C5: weeks won, on the same series of totals head to head reads (a team's, between teams of players).
    if(WeekLogic.on(view)){
      const own = walk ? AnswerLogic.walkRows(rows, walk) : rows;
      return WeekLogic.apply(view, TeamLogic.on(view) ? TeamLogic.label(view, own) : own);
    }
    const scored = walk ? AnswerLogic.applyWalk(view, rows, walk) : rows;
    // A11 part 5: teams of players, ranked by their teams' points.
    return TeamLogic.on(view) ? TeamLogic.apply(view, scored) : scored;
  }
}

// ---------- KnockoutLogic: a draft's race and players knocked out (docs/PLAN-start-a-game-gpt.md step A11 part 1) ----------
// The spec's rank.race (the first to `to` points wins, and the game ends after that episode) and rank.cut (players knocked out:
// every n episodes by their points over them, the guillotine; after an episode, or before a phase starts, by their total).
// Worked out from the data on every read, as a pool's lives are (PickEmLogic.history): nothing is stored, so a corrected result
// works everything after it out again, and a viewer's copy (spoiler-trimmed) knocks out only what they've seen.
//   - Only final results move it: the walk stops at the newest episode while its results are still early (who went home, before
//     the scoring: EpisodeLogic.resultsStage), so nothing is called on part of an episode; an earlier one still marked early once
//     a later one has results (nothing scored in it, so nothing marked it final) counts as it stands.
//   - Who's in it: everyone playing the league's own season, from their own start (GhostLogic.startFor); not a late joiner's
//     private season (a ghost), nor someone not yet brought in. Someone still catching up is in it but can't be cut or finish a
//     race until they've caught up (they haven't played those episodes yet); at your own pace on what's already out, where everybody is, a cut
//     waits for everybody instead (waitsForAll). Someone out stays out, and nobody new joins once
//     someone is (GhostLogic.allowed).
//   - A cut every n episodes falls after each n of the game's episodes from its start, on each one's points over those n, ties
//     to the total (the lower goes); a cut after an episode, or before a phase, on the total. A cut before a phase falls after
//     the episode before it starts (state.phaseStarts, the desk's: RosterLogic.settlePhases), so where that's known only once
//     the phase has begun, it lands then, its first episode no longer counting for whoever it cut (the fallback).
//   - How many go: `out`, or the bottom half rounded down, never everyone left. A tie at the line keeps everyone tied there (tie
//     'keep') or sends them all (tie 'all', unless that's everyone left). A night nobody goes home (ep.noExit) is cut like any
//     other, or skipped (quiet 'skip').
//   - The game ends once one is left (of two or more), or after the episode a race was won (the most points then win; a season
//     that ends first is won on the most points): lastEpisode, so it's over (gameOver) and scores as it stood then (spanView),
//     as a span's end does.
//   - Someone out scores nothing after their last episode in (`out`: that episode), makes no more moves (lineups, captains,
//     group slots, waivers, side bets: KnockoutLogic.moveProblem, isOut), and in an exclusive draft their castaways are back in
//     the pool for everyone else (leagueOwnersOf; they keep them for their own history, as a late joiner keeps a private team).
// What it reads is each player's total through each episode as the table counts it, with each team as it stood then: a
// lineup's points episode by episode, Outlast's points from whoever was held then (the mid-season log), side bets and finale
// predictions as they settle.
let knockoutsRunning = false;
class KnockoutLogic {
  static parts(state){ return Spec.knockoutParts(gameOf(state)); }
  static on(state){ return !!KnockoutLogic.parts(state); }
  // Each scored episode the game plays, in order: { number, quiet, totals, rows } with every player's total through it (Map
  // playerId -> points) and its parts as a score row has them (Map playerId -> { locked, banked, bonus, finale }): the scoring
  // sequence's own per-episode totals (C2 part 2: the draft's one walk, ScoringLogic.walk, the table is at now). The episodes from
  // its start to its span's end that have results; one whose results are still early stops it while it's the newest.
  static series(state){ return ScoringLogic.walk(state, { series: true }).series; }
  // The walk: who's out after which episode (Map playerId -> the last episode that counts for them), and where the game ends
  // (the episode a race was won or one was left, else null), with the series it walked. Nothing while a walk is already under
  // way (a read inside it sees the game as its span has it).
  static run(state){
    const parts = KnockoutLogic.parts(state);
    if(!parts || knockoutsRunning) return { out: new Map(), ends: null, series: [], teams: null };
    knockoutsRunning = true;
    try { return KnockoutLogic.walk(state, parts); }
    finally { knockoutsRunning = false; }
  }
  // The week's results on the draft's series (C2 part 2: the scoring sequence's step 5, Seq.knockouts): a race won ends it, its cuts
  // fall, one left of everyone (whatever their start; someone catching up counts) ends it unless the game plays on (A11 part 2:
  // oneLeft 'plays'). Who can be cut, or finish a race, after episode k: in, started by then, and caught up.
  // C2 part 4b: in teams of players, on the teams' totals (teamWalk). `teams`: what the teams' walk found (null without teams).
  static walk(state, parts){
    const series = KnockoutLogic.series(state);
    if(TeamLogic.on(state)) return KnockoutLogic.teamWalk(state, parts, series);
    const everyone = (state.players || []).filter(p => !isGhost(p) && !p.disabled && p.active !== false);
    const wait = KnockoutLogic.waitsForAll(state);
    const field = wait ? everyone.filter(p => !GhostLogic.needsStart(state, p.id)) : everyone;
    const { out, ends, keep, held } = Seq.knockouts(series, {
      start: Spec.spanStart(gameOf(state).span),
      everyone: field.map(p => p.id),
      catching: new Set(wait ? [] : everyone.filter(p => GhostLogic.isCatchingUp(state, p.id)).map(p => p.id)),
      startOf: new Map(everyone.map(p => [p.id, GhostLogic.startFor(state, p.id)])),
      race: parts.race, cuts: parts.cuts, oneLeft: parts.oneLeft, phaseStarts: state.phaseStarts,
      ...(wait ? { waits: (id, k) => !KnockoutLogic.watched(state, id, k), kept: KnockoutLogic.kept(state) } : {}),
    });
    return { out, ends, series, teams: null, ...(wait ? { keep, held } : {}) };
  }
  // ---- A game that waits for everybody: knocked out at your own pace on what's already out ----
  // Everybody's catching up there (GhostLogic.paceAll), each on their own episode, and someone behind hasn't set their lineup for the
  // episode someone ahead has seen. So a cut falls once everybody still in has watched its episode: their moves for it are closed by
  // then, nobody hears of an episode they haven't watched, and whoever's ahead is told it waits (standing's `waits`). The same for a
  // race won and for one left. Somebody who's out is waited for no more, nor somebody who left. What has fallen is kept
  // (state.knockedOut: settle) as it fell, so a result corrected since, somebody leaving, or somebody joining takes no cut back.
  // settings.cutsWait, set as such a game is made: one made before it is as it was (everybody's catching up, so nobody's cut until
  // they've watched every episode that's out, and then it all falls at once). One made before its season aired
  // (GhostLogic.paceTogether) keeps the live rule: whoever's catching up is passed over.
  static waitsForAll(state){
    const s = state.settings || {};
    return GhostLogic.ownPace(state) && (!!s.cutsWait || (TeamLogic.on(state) && !s.startedTogether && !GhostLogic.kicksOff(state)));
  }
  // Whether a seat has watched episode k: its own mark (one with none yet, a late joiner's start).
  static watched(state, playerId, k){
    const lj = GhostLogic.lateJoinOf(state, playerId);
    if(!lj) return true;
    return (Number.isInteger(lj.seenThrough) ? lj.seenThrough : (Number.isInteger(lj.startEpisode) ? lj.startEpisode : 1) - 1) >= k;
  }
  // What has fallen for good ({ through: the last episode everybody then still in had watched, out: { seat or team: its last episode },
  // ends, lost (co-op's lives) }), or null.
  static kept(state){ const k = state.knockedOut; return k && typeof k === 'object' && Number.isInteger(k.through) && k.out ? k : null; }
  // What a copy at `seen` may have of it (SpoilerLogic.viewThrough).
  static keptThrough(kept, seen){
    const ends = Number.isInteger(kept.ends) && kept.ends <= seen ? kept.ends : null;
    return { through: Math.min(kept.through, seen), out: Object.fromEntries(Object.entries(kept.out).filter(([, n]) => n <= seen)), ends, ...(kept.lost ? { lost: kept.lost.filter(x => x.episode <= seen) } : {}) };
  }
  // Whether this league keeps what has fallen: one that waits for everybody and has somebody to knock out, a race to win, or lives the
  // couch shares.
  static keeps(state){
    if(!KnockoutLogic.waitsForAll(state)) return false;
    if(KnockoutLogic.on(state) || KnockoutLogic.pool(state)) return true;
    const a = Spec.answerParts(gameOf(state));
    return !!a && !!(a.coop || a.lives || a.race || a.broke || a.cuts.length);
  }
  // A pool whose lives end it together (PickEmLogic.together): its parts, or null.
  static pool(state){
    const p = PickEmLogic.parts(state);
    return p && p.lives && PickEmLogic.together(p) ? p : null;
  }
  // On every write (src/lib/server/knocked-out.ts), before the change and after it: what has fallen since is kept. `as`: the league as
  // it stands, where its answers say who's out (answer-points.ts asItStands: a game of questions' walk, a draft's own questions'
  // lines). True when anything changed.
  static settle(state, as){
    if(!KnockoutLogic.keeps(state)){
      const had = state.knockedOut !== undefined;
      delete state.knockedOut;
      return had;
    }
    const pool = KnockoutLogic.pool(state);
    const walk = KnockoutLogic.on(state) ? KnockoutLogic.run(as || state) : pool ? PickEmLogic.walk(state, pool) : AnswerLogic.walkOf(as || state);
    const keep = walk && walk.keep;
    const was = KnockoutLogic.kept(state);
    // (Nobody left in it: nothing falls on an empty game.)
    if(!(state.players || []).some(p => !p.disabled && !isGhost(p) && p.active !== false)) return false;
    if(!keep || keep.through < (startEpisode(state) || 1) || (was && keep.through <= was.through)) return false;
    state.knockedOut = keep;
    return true;
  }
  // Whether a seat leaving stays in the table (GhostLogic.holdsSeat): a cut it was there for has been looked at, so who's out was told.
  static holdsSeat(state, playerId){
    const kept = KnockoutLogic.waitsForAll(state) ? KnockoutLogic.kept(state) : null;
    return !!kept && !GhostLogic.needsStart(state, playerId) && (GhostLogic.startFor(state, playerId) || 1) <= kept.through;
  }
  // C2 part 4b: teams of players knocked out, or racing: the week's results on the teams' totals, each night's worked out as the walk
  // goes (as a game of questions' are: Seq.knockouts reads them from who's out so far), its members' growth that episode summed or
  // their mean (TeamLogic.addStep), a night's quiet the seats'. A team's out is every seat's on it at the episode it went out
  // (TeamLogic.teamAt then: a move made for a later episode doesn't take anyone out of a cut), and someone out adds nothing to any
  // team after it; so who's out, their moves, their points frozen there and an exclusive draft's castaways back in the pool are per
  // seat as ever, and a team out keeps its points as they stood then. The teams in it: each anyone is ever on, from the first episode
  // someone was (TeamLogic.firsts), playing an episode only when someone still in the game is on it then (as a seat that left the
  // game is in no walk: a team nobody plays for then can't be cut, finish a race or be the one left). A team's cut, or one team left, ends it as a seat's would; a race ends after the
  // episode a team reaches `to`. `teams`: { out: Map team -> the last episode that counts for it, sides: the teams in it, walked:
  // [{ number, quiet, totals: Map team -> points }] }.
  static teamWalk(state, parts, series){
    const tp = TeamLogic.parts(state);
    const seats = (state.players || []).filter(p => !isGhost(p) && p.active !== false);
    const firsts = TeamLogic.firsts(state);
    const sides = [...firsts.keys()];
    // A team plays an episode when someone still in the game is on it then (as a seat that left the game is in no walk).
    const playing = (t, k) => seats.some(p => !p.disabled && TeamLogic.teamAt(state, p.id, k) === t);
    const out = new Map();
    const outWith = (teamOut) => teamOut.forEach((n, t) => seats.forEach(p => {
      if(!out.has(p.id) && TeamLogic.teamAt(state, p.id, n) === t) out.set(p.id, n);
    }));
    const run = new Map(TeamLogic.ids(state).map(t => [t, 0]));
    let before = null;
    const nights = series.map(x => ({ number: x.number, quiet: x.quiet, totals: (teamOut) => {
      outWith(teamOut);
      TeamLogic.addStep(state, tp, x.totals, before, x.number, run, out);
      before = x.totals;
      return new Map(run);
    } }));
    // A game that waits for everybody waits for a team while anyone still on it then has the episode to watch.
    const wait = KnockoutLogic.waitsForAll(state);
    const k = Seq.knockouts(nights, {
      start: Spec.spanStart(gameOf(state).span), everyone: sides, catching: new Set(), startOf: firsts, playing,
      race: parts.race, cuts: parts.cuts, oneLeft: parts.oneLeft, phaseStarts: state.phaseStarts,
      ...(wait ? { waits: (t, n) => seats.some(p => !p.disabled && TeamLogic.teamAt(state, p.id, n) === t && !KnockoutLogic.watched(state, p.id, n)), kept: KnockoutLogic.kept(state) } : {}),
    });
    // The last night's cut (no night after it read who's out).
    outWith(k.out);
    return { out, ends: k.ends, series, teams: { out: k.out, sides, walked: k.walked }, ...(wait ? { keep: k.keep, held: k.held } : {}) };
  }
  // What the next cut goes by, as things stand (its first cut rule; the Games build's find, 2026-12-22: "3 points from safe" was the
  // season's points where the cut reads the points since the last one): `by` (seat -> points: since the last cut for one every n
  // episodes, else the season's), `going` (who it would take now, by the cut's own rule: Seq.cut, a tie to the season's points),
  // `level` (whoever is tied at its line and stays for it), and `fresh`: right after a cut, when none of the points the next one goes by
  // have been played, so nobody is in danger yet. `since`: the last cut's episode (null: by the season). `tonight`: an episode under way
  // ({ number, totals }: each seat's season points with it in), for the watch along. Null without a cut. In teams of players, a seat's
  // numbers are its team's (an episode under way isn't in them). `waits` (a game that waits for everybody): the last cut that's due waits
  // for somebody to watch its episode: { after: that episode, for: [seats] }, the points up to it and nobody said to be going, since
  // whoever it waits for hasn't played it.
  static standing(state, tonight){
    const parts = KnockoutLogic.parts(state);
    const c = parts && parts.cuts[0];
    if(!c) return null;
    const { out, series, teams, held } = KnockoutLogic.run(state);
    const start = Spec.spanStart(gameOf(state).span);
    const nights = (teams ? teams.walked : series).map(x => ({ number: x.number, totals: x.totals })).filter(x => !held || x.number <= held.k);
    if(tonight && !teams && !held) nights.push({ number: tonight.number, totals: tonight.totals });
    const last = nights.length ? nights[nights.length - 1].number : start - 1;
    const every = Number.isInteger(c.at.every) ? c.at.every : null;
    // An episode under way is in the window its cut closes, even when it's the one the cut falls after.
    const walked = (tonight && !teams) || held ? last - 1 : last;
    const since = every === null ? null : start - 1 + Math.max(0, Math.floor((walked - start + 1) / every)) * every;
    const at = n => { const x = nights.filter(y => y.number <= n).pop(); return x ? x.totals : new Map(); };
    const now = at(last), then = since === null ? new Map() : at(since);
    const total = id => now.get(id) || 0;
    const by = id => roundPoints(total(id) - (then.get(id) || 0));
    const seats = (state.players || []).filter(p => !isGhost(p) && !p.disabled && p.active !== false);
    const sideOf = id => teams ? TeamLogic.teamAt(state, id, last + 1) : id;
    const gone = teams ? teams.out : out;
    const left = [...new Set(seats.map(p => sideOf(p.id)))].filter(id => id !== null && id !== undefined && !gone.has(id) && (teams || KnockoutLogic.waitsForAll(state) || !GhostLogic.isCatchingUp(state, id)));
    const fresh = since !== null && (last <= since || (!!tonight && left.every(id => by(id) === 0)));
    const n = Math.min(c.out === 'half' ? Math.floor(left.length / 2) : c.out, left.length - 1);
    const key = id => [by(id), total(id)];
    const going = new Set(fresh || held || n < 1 ? [] : Seq.cut(left, key, c));
    const line = fresh || held || n < 1 ? null : left.slice().sort((a, b) => Seq.compareKeys(key(a), key(b)))[n - 1];
    const level = line === null || going.has(line) ? [] : left.filter(id => Seq.compareKeys(key(id), key(line)) === 0);
    const mine = seats.filter(p => left.includes(sideOf(p.id)));
    return {
      since, fresh,
      by: Object.fromEntries(mine.map(p => [p.id, by(sideOf(p.id))])),
      going: mine.filter(p => going.has(sideOf(p.id))).map(p => p.id),
      level: mine.filter(p => level.includes(sideOf(p.id))).map(p => p.id),
      ...(held ? { waits: { after: held.k, for: mine.filter(p => !KnockoutLogic.watched(state, p.id, held.k)).map(p => p.id) } } : {}),
    };
  }
  // Where the game ends early: the episode a race was won or one was left, else null. A11 part 2: a pool's too, where one or none
  // left ends it (PickEmLogic.endsAt), so lastEpisode, gameOver, spanView and endedBefore read both; part 2b, a game of questions'
  // as the walk its state carries has it (AnswerLogic.walkOf: none, the span's end).
  static endsAt(state){
    if(KnockoutLogic.on(state)) return KnockoutLogic.run(state).ends;
    // A11 part 4: head to head ends with its playoffs' final.
    if(MatchupLogic.on(state)) return MatchupLogic.endsAt(state);
    const walk = AnswerLogic.walkOf(state);
    return walk ? walk.ends : PickEmLogic.endsAt(state);
  }
  // Each player knocked out, and the last episode that counts for them (Map playerId -> episode number). A11 part 2b: a game of
  // questions' as its walk has it.
  static outs(state){
    if(KnockoutLogic.on(state)) return KnockoutLogic.run(state).out;
    const walk = AnswerLogic.walkOf(state);
    return walk ? new Map(Object.entries(walk.out)) : new Map();
  }
  // The last episode that counts for someone knocked out, or null while they're in.
  static outOf(state, playerId){
    const n = KnockoutLogic.outs(state).get(playerId);
    return Number.isInteger(n) ? n : null;
  }
  static isOut(state, playerId){ return KnockoutLogic.outOf(state, playerId) !== null; }
  // Whether the game ended early before episode `number` (a race won, one left): nothing is played in it.
  static endedBefore(state, number){
    const end = KnockoutLogic.endsAt(state);
    return end !== null && number > end;
  }
  // Why someone can't make a move for episode `number` (a lineup, a captain, a group slot): the game ended before it (a race won,
  // one left), or they're out. Null when they can, or the game knocks nobody out.
  static moveProblem(state, playerId, number){
    // A11 part 4: nor after head to head's final.
    if(!KnockoutLogic.on(state)) return MatchupLogic.on(state) ? MatchupLogic.moveProblem(state, number) : null;
    const { out, ends } = KnockoutLogic.run(state);
    if(ends !== null && number > ends) return 'This game ended with episode ' + ends;
    return out.has(playerId) ? 'You’re out of this game' : null;
  }
  // Whether a knocked-out player's castaways are back in the pool: an exclusive draft's (a shared draft's were never theirs alone).
  static frees(state){
    const g = gameOf(state);
    return g.get.by === 'draft' && g.get.own === 'exclusive' && Array.isArray(g.rank.cut) && g.rank.cut.length > 0;
  }
  // The score rows with each one's `out` (the last episode that counts for them, null while in) and their points frozen there;
  // ranked last one standing when it cuts (standingKey: whoever's still in by their points, then whoever went out last). `run`: the
  // walk when the caller has it (C2 part 4b: ScoringLogic.compute hands it to the teams too).
  static apply(state, rows, run){
    const { out, series } = run || KnockoutLogic.run(state);
    const at = new Map(series.map(x => [x.number, x]));
    rows.forEach(r => {
      const k = out.get(r.playerId);
      r.out = Number.isInteger(k) ? k : null;
      if(r.out === null || !at.has(k)) return;
      // Frozen there, its parts with it: what they had then.
      const was = at.get(k).rows.get(r.playerId);
      if(was){
        r.locked = was.locked;
        if('banked' in r) r.banked = was.banked;
        r.bonus = was.bonus;
        r.finale = was.finale;
        // C2 part 4c: a draft's own questions', as they stood then.
        if(r.questions !== undefined && was.questions !== undefined) r.questions = was.questions;
        // A11 part 5b: a handicap's, as it stood then.
        if(r.handicap !== undefined && was.handicap !== undefined) r.handicap = was.handicap;
      }
      r.total = at.get(k).totals.get(r.playerId) || 0;
    });
    if(!KnockoutLogic.parts(state).cuts.length) return rows;
    return rows.sort((a,b) => PickEmScoringStrategy.compareKeys(PickEmScoringStrategy.standingKey(b), PickEmScoringStrategy.standingKey(a)) || b.total - a.total);
  }
}

// ---------- MatchupLogic: head to head, with playoffs (docs/PLAN-start-a-game-gpt.md step A11 part 4) ----------
// The spec's rank.by 'matchups' (Spec.matchupParts), a draft's: each episode the game plays, everyone plays one of the others on
// that episode's points by the game's own scoring (KnockoutLogic.series: a lineup's or best ball's points that episode, Outlast's
// growth, side bets and finale predictions as they settle, each team as it stood then), and more points wins it. Part 4b, a game
// of questions': each episode's points what its answers settled by then add (its walk's series, the server's: AnswerLogic.walk;
// a state without the walk plays nobody, the safe fallback a reader not taught yet gets). Both through MatchupLogic.series. Worked out from
// the data on every read, as the knockouts are, so a corrected result works everything after it out again and a viewer's copy
// plays only what they've seen; the one thing kept is where the playoffs began, once they have (settle, below).
//   - The schedule: a round robin (the circle method) over the seats in the game at each episode, in the order they joined, a
//     round an episode from the game's first: the same on every read. In it: everyone playing the league's own season, from when
//     they joined it (state.matchupSeats, kept on every write: settle), a disabled seat too (its team plays on and its points
//     keep counting, as disablePlayer has it); not a ghost (a late joiner's private season), a seat still to be brought in, or one
//     still catching up. A seat that comes in later (brought in mid-season, a late joiner once caught up) plays from the first
//     episode still to play then: the round robin over the new list from that episode, the ones played as they were. The first
//     time the seats are kept (a game made head to head, or one before they were), everyone there is in from their own start
//     (GhostLogic.startFor), as they are on a copy that's never been written (a state without them).
//     In a game at your own pace (GhostLogic.ownPace) catching up keeps nobody out who's there when it's made: everyone's in from
//     their own start. On a season that's already out, where everybody is always catching up, a seat that comes in later is in from
//     the first episode nobody in the game has seen yet (settleSeats), so no game anybody has seen the result of changes, and never
//     into playoffs whose bracket somebody has seen drawn.
//   - An odd number of seats: whoever the round robin leaves out plays the median of everyone else's points that episode (odd
//     'median', the default: a win, a loss or a tie on their record alone) or sits it out (odd 'bye').
//   - A matchup: more points that episode wins it, the same points is a tie (half a win). A night nobody in it scores (everyone on
//     0: nobody went home in an Outlast) counts for nobody (quiet 'skip', the default) or ties everyone (quiet 'tie'). Results still
//     early wait: the series stops at the newest episode while its results are early, as a cut does.
//   - The standings: wins (a tie half), then the points over the regular season, then the order they joined.
//   - The playoffs (rank.playoffs): the top `teams` by the standings through the episode before them, seeded, a bracket of
//     `rounds` rounds (the best seed against the lowest), one an episode, over the game's last episodes: its span's end, else the
//     season's last episode as its schedule says (state.seasonEpisodes, the server's: air-times.ts), the earlier of the two when
//     both are known; or from `from` when the spec says it. A bracket short of seeds (fewer of you than it takes) gives the top
//     seeds byes; a playoff tie, or a night nobody scores, goes to the better seed. Where they begin is kept once their first
//     round has results (state.playoffsFrom: settle, on every write), so the season's schedule changing after that moves nothing:
//     a season longer than it said ends the game with its final, and one that ends first (the season over with rounds still to
//     play, its finale earlier than its schedule said, or a schedule that counts a reunion) is won by the best seed still in:
//     nothing after the finale plays. Where nothing says the game's end (no span's end, no schedule), there are no
//     playoffs until something does, and a season that ends first is the standings'. Nor does a regular-season week after the
//     season's finale (a schedule that counts a reunion: part 4b).
//   - The game ends with its final (endsAt, through KnockoutLogic.endsAt and lastEpisode): over there (gameOver), scored as it
//     stood then (spanView), and no move is made for an episode after it (moveProblem).
// Its rows (apply) carry `matchups`: { wins, losses, ties, for, against, seed, tier, alive, champion }, ranked by rankKey: how far
// they went in the playoffs (tier: 0 out of them or before them, 1 in them, one more for each round won, the champion one past the
// last round), then the standings.
let matchupsRunning = false;
class MatchupLogic {
  // L3 part 2d: head to head on a sport's categories too (by each category, or by most of them: StatsLogic.categories), its parts
  // the same (odd, quiet, playoffs) with its categories.
  static parts(state){
    const g = gameOf(state);
    const cats = g.score.by === 'stats' ? Spec.categoryParts(g) : null;
    return cats ? (cats.by === 'roto' ? null : cats) : Spec.matchupParts(g);
  }
  static on(state){ return !!MatchupLogic.parts(state); }
  // Whether the game places its playoffs by the game's end as the data has it (no `from` of its own): what the server stamps the
  // season's length for (state.seasonEpisodes, air-times.ts).
  static readsSeasonLength(state){
    const parts = MatchupLogic.parts(state);
    return !!(parts && parts.playoffs && parts.playoffs.from === null);
  }
  // The game's last episode as the data has it, for its playoffs: its span's end, else the season's from its schedule, the earlier
  // of the two when both are known; null when neither is. Step 2.2 (BACKLOG 214): no later than the last a league's fantasy
  // playoffs may use (state.playoffsBy, the server's: the NFL's Week 17, before Week 18's rested starters), where it says one.
  static lastOf(state){
    const to = endEpisode(state);
    const n = Number.isInteger(state.seasonEpisodes) && state.seasonEpisodes >= 1 ? state.seasonEpisodes : null;
    const last = to === null ? n : n === null ? to : Math.min(to, n);
    const by = Number.isInteger(state.playoffsBy) && state.playoffsBy >= 1 ? state.playoffsBy : null;
    return by === null || last === null ? last : Math.min(last, by);
  }
  // The episode the playoffs' first round is, or null (none, or nothing says the game's end yet): the spec's `from`; else where they
  // began (state.playoffsFrom, once their first round has results); else the game's last `rounds` episodes, as long as at least
  // one episode of matchups comes before them.
  static playoffsFrom(state, parts){
    const p = (parts || MatchupLogic.parts(state) || {}).playoffs;
    if(!p) return null;
    if(p.from !== null) return p.from;
    if(Number.isInteger(state.playoffsFrom)) return state.playoffsFrom;
    const last = MatchupLogic.lastOf(state);
    const start = startEpisode(state);
    if(last === null || start === null) return null;
    const from = last - p.rounds + 1;
    return from > start ? from : null;
  }
  // Where the game ends: the episode its playoffs' final is played in, or null (no playoffs, or not placed yet: its span's end).
  static endsAt(state){
    const parts = MatchupLogic.parts(state);
    const from = parts ? MatchupLogic.playoffsFrom(state, parts) : null;
    return from === null ? null : from + parts.playoffs.rounds - 1;
  }
  // Where the game ended, once it has (A11 part 4b, for what says so: answers.ts): its final played, or the season over before it
  // (nothing after the finale plays: the finale's episode); null while it plays (its final's results still early, or a question
  // about it still to settle), or with nothing placing its end.
  static endedAt(state){
    const end = MatchupLogic.endsAt(state);
    const w = end === null ? null : MatchupLogic.run(state);
    if(!w) return null;
    const last = w.rounds[w.rounds.length - 1];
    if(last && last.number === end && last.played) return end;
    const finale = seasonEnded(state) ? finaleEpisodeOf(state) : null;
    return finale && finale.number < end ? finale.number : null;
  }
  // Whether the playoffs are done with a seat: seeded without them, or beaten in them (theirs, or between teams of players their
  // team's; someone on none plays nobody). Never once there's a champion: the game's end says it. No later lineup, claim or trade of
  // theirs moves anyone (Seq.recordKey), so src/lib/game/seat-done.js asks them for nothing and WaiverLogic takes no move of theirs.
  static isOut(state, playerId){
    const w = MatchupLogic.on(state) ? MatchupLogic.run(state) : null;
    if(!w || !w.seeds || w.champion) return false;
    const side = MatchupLogic.sideOf(state)(playerId);
    return side !== null && !w.alive.has(side);
  }
  // Why a move for episode `number` can't be made: the game ended with its final before it. Null when it can.
  static moveProblem(state, number){
    const end = MatchupLogic.endsAt(state);
    return end !== null && number > end ? 'This game ended with episode ' + end : null;
  }
  // The seats in the game at episode k, in the order they joined: playing the league's own season (not a ghost), brought in, and in
  // its schedule by k (state.matchupSeats: from when it joined; without them, from its own start, once it plays: plays). A
  // disabled seat stays: its team plays on, its points counting (disablePlayer).
  static seatsAt(state, k){
    // A11 part 5: between teams of players, the sides are the teams with someone on them then.
    if(TeamLogic.on(state)) return TeamLogic.teamsAt(state, k);
    const start = startEpisode(state);
    const kept = MatchupLogic.kept(state);
    return (state.players || []).filter(p => {
      if(isGhost(p) || p.active === false) return false;
      if(kept) return Number.isInteger(kept[p.id]) && kept[p.id] <= k;
      return MatchupLogic.plays(state, p) && (GhostLogic.startFor(state, p.id) || start) <= k;
    }).map(p => p.id);
  }
  // Whether a seat can be in the schedule yet: playing the league's own season, and not still catching up with it, except at your own
  // pace, where everybody is (only one still to choose where it starts waits).
  static plays(state, p){
    if(isGhost(p) || p.active === false) return false;
    return GhostLogic.ownPace(state) ? !GhostLogic.needsStart(state, p.id) : !GhostLogic.isCatchingUp(state, p.id);
  }
  // Each episode the game has played, in order, with everyone's points through it ({ number, totals: Map playerId -> points }): a
  // draft's from its own scoring (KnockoutLogic.series), a game of questions' from its answers' walk (A11 part 4b: AnswerLogic.walk's
  // series, on the copy the server walked; none without it, so nobody has played).
  // A11 part 5: between teams of players, each team's (TeamLogic.series: what its members on it earned).
  static series(state){
    return TeamLogic.on(state) ? TeamLogic.series(state) : MatchupLogic.seatSeries(state);
  }
  // Each seat's points through each episode played, whatever the sides: a draft's, a game of questions' walk's, or (C2 part 4b) a
  // pool's, from its picks (PickEmLogic.series).
  static seatSeries(state){
    const g = gameOf(state);
    // C5: a pick scored by what they do walks as a lineup does (the draft's walk, each episode its picks' moments).
    if(Spec.isPool(g)) return PickEmLogic.series(state);
    if(!Spec.questionsGame(g)) return KnockoutLogic.series(state);
    const walk = AnswerLogic.walkOf(state);
    return walk && Array.isArray(walk.series) ? walk.series.map(x => ({ number: x.number, totals: new Map(Object.entries(x.totals)) })) : [];
  }
  // When each seat joined the schedule (state.matchupSeats, settle's: playerId -> the first episode it plays), or null.
  static kept(state){ const m = state.matchupSeats; return m && typeof m === 'object' && !Array.isArray(m) ? m : null; }
  // Round r of a round robin over `ids` (the circle method: the first stays put, the rest turn a place each round), as pairs [a, b],
  // b null for whoever an odd list leaves out that round. One seat alone plays nobody.
  static round(ids, r){ return Seq.roundRobin(ids, r); }
  // The middle of some points (the mean of the middle two of an even count); 0 for none.
  static median(values){ return Seq.median(values); }
  // A bracket's first-round order of seeds for `size` places (a power of two): the best against the lowest, the top two meeting only
  // in the final ([1, 4, 2, 3]; [1, 8, 4, 5, 2, 7, 3, 6]). Consecutive places play each other.
  static bracket(size){ return Seq.bracket(size); }
  // The walk, once a read (nothing while one is already under way: a read inside it sees the game as its span has it), or null for
  // a game that isn't head to head.
  static run(state){
    const parts = MatchupLogic.parts(state);
    if(!parts || matchupsRunning) return null;
    matchupsRunning = true;
    try { return MatchupLogic.walk(state, parts); }
    finally { matchupsRunning = false; }
  }
  // Each regular-season episode's matchups, everyone's record, and the playoffs as far as they've gone, as plain data:
  //   weeks     [{ number, quiet, games: [{ a, b (a seat, or null: nobody to play), aPoints, bPoints (b's, the median's, or null
  //             for a bye), result: 'a' | 'b' | 'tie' | null (counts for nobody: a bye, a quiet night skipped) }] }]
  //   records   Map playerId -> { wins, losses, ties, for (their points over the regular season), against }
  //   from      the playoffs' first round, or null
  //   seeds     [playerId], best first, once every episode before the playoffs has been played (or the season ended first); else null
  //   rounds    [{ number, played, games: [{ a, b (a seed's seat, or null: a bye), aSeed, bSeed, aPoints, bPoints, winner }] }],
  //             up to the first still to play
  //   alive     Set of the seeds still in; champion, the final's winner (or the best seed still in, the season over first), or null
  //   tiers     Map playerId -> how far they went (rankKey's first number)
  // The week's results on the sides' series (C2 part 2: the scoring sequence's step 5, Seq.matchups).
  static walk(state, parts){
    // Nothing after the season's finale plays (a schedule that counts a reunion), the playoffs' rounds nor a regular-season week.
    const ended = seasonEnded(state);
    const finale = ended ? finaleEpisodeOf(state) : null;
    // L3 part 2d: on categories, each episode's totals compared category by category (sequence/categories.js categoryMatchups).
    if(parts.categories){
      const sides = (state.players || []).map(p => p.id);
      // (A week in progress is decided once its last game is final: step 1.1, part 2.)
      const played = StatsLogic.played(state).filter(ep => !EpisodeLogic.inProgress(ep)).map(ep => ({ number: ep.number, totals: StatsLogic.totals(state, [ep], sides, parts.categories) }));
      return Cats.categoryMatchups(played, {
        parts, defs: state.statDefs || {}, start: startEpisode(state), from: MatchupLogic.playoffsFrom(state, parts),
        finale: finale ? finale.number : null, ended, seatsAt: k => MatchupLogic.seatsAt(state, k),
      });
    }
    return Seq.matchups(MatchupLogic.series(state), {
      parts, start: startEpisode(state), from: MatchupLogic.playoffsFrom(state, parts), finale: finale ? finale.number : null, ended,
      // The sides: the seats, or (A11 part 5) the teams of players.
      sides: TeamLogic.on(state) ? TeamLogic.ids(state) : (state.players || []).map(p => p.id),
      seatsAt: k => MatchupLogic.seatsAt(state, k),
    });
  }
  // Lane 6 part 42 (S4's live line, "Winning 5 of 9 against Bo"): head to head by categories' week in progress, as it stands. The
  // walk never counts one (a week is decided once its last game is final); this reads it apart, for the views alone: nothing
  // scores, records or seeds from it. Its episode's lines so far (score.ts counts a game being played early, for a viewer it shows
  // everything to), the walk's own round robin over them, a level start every category tied. { number, games: [{ a, b, cats,
  // aWins, bWins }] } (a bye's cats null), or null: no categories by head to head, no week in progress, or one of the playoffs.
  static weekSoFar(state){
    const parts = StatsLogic.categories(state);
    if(!parts || parts.by === 'roto') return null;
    const ep = StatsLogic.played(state).filter(e => EpisodeLogic.inProgress(e)).pop();
    if(!ep) return null;
    const from = MatchupLogic.playoffsFrom(state, parts);
    if((from !== null && ep.number >= from) || ep.number < startEpisode(state)) return null;
    const sides = (state.players || []).map(p => p.id);
    const totals = StatsLogic.totals(state, [ep], sides, parts.categories);
    const week = Cats.categoryWeek(totals, MatchupLogic.seatsAt(state, ep.number), ep.number - startEpisode(state), parts.categories, state.statDefs || {}, { odd: parts.odd, quiet: 'tie' });
    return { number: ep.number, games: week.games.map(g => ({ a: g.a, b: g.b, cats: g.matchup ? g.matchup.cats : null, aWins: g.matchup ? g.matchup.a.wins : null, bWins: g.matchup ? g.matchup.b.wins : null })) };
  }
  // Lane 6 part 63: who plays whom in a week to come of the regular season, by categories ({ a, b }, b null against the others' middle
  // or on a bye), off the same round robin, for the views alone (the last week's stake before it begins).
  static pairsAt(state, number){
    const parts = StatsLogic.categories(state);
    if(!parts || parts.by === 'roto' || number < startEpisode(state)) return [];
    const totals = StatsLogic.totals(state, [], (state.players || []).map(p => p.id), parts.categories);
    return Cats.categoryWeek(totals, MatchupLogic.seatsAt(state, number), number - startEpisode(state), parts.categories, state.statDefs || {}, { odd: parts.odd, quiet: 'tie' }).games.map(g => ({ a: g.a, b: g.b }));
  }
  // The score rows with each one's `matchups` (their record, seed, how far they went), ranked as the game ranks (rankKey), then by
  // their points.
  static apply(state, rows){
    const w = MatchupLogic.run(state);
    if(!w) return rows;
    // A row that's no seat (a ghost's own, on their copy) has no record: it's in nobody's schedule. A11 part 5: between teams of
    // players, a row's record is its team's (the one it plays for: TeamLogic.sideOf), none for someone on no team.
    const seats = new Set(MatchupLogic.seatsAt(state, Number.MAX_SAFE_INTEGER));
    const sideOf = MatchupLogic.sideOf(state);
    rows.forEach(r => {
      const side = sideOf(r.playerId);
      if(side === null || (!seats.has(side) && !w.records.has(side))){ r.matchups = null; return; }
      const rec = w.records.get(side) || { wins: 0, losses: 0, ties: 0, for: 0, against: 0 };
      const seed = w.seeds ? w.seeds.indexOf(side) + 1 : 0;
      r.matchups = { ...rec, seed: seed || null, tier: w.tiers.get(side) || 0, alive: w.alive.has(side), champion: w.champion === side };
    });
    return rows.sort((a,b) => PickEmScoringStrategy.compareKeys(rankKey(state, b), rankKey(state, a)) || b.total - a.total);
  }
  // Whose side a seat is on (playerId -> side): itself, or (A11 part 5) the team of players it plays for (null: none).
  static sideOf(state){
    return TeamLogic.on(state) ? (id => TeamLogic.sideOf(state, id)) : (id => id);
  }
  // Who a seat plays at episode n, from a walk: { episode, round (the playoffs' round, 1 the first; null in the regular season),
  // opponent (a seat, or null), stand ('median' | 'bye' with no opponent in the regular season; 'bye' in the playoffs) }, or null
  // (not in it then: out of the playoffs, or never in them, or the game over).
  static gameAt(state, w, parts, playerId, n){
    const end = MatchupLogic.endsAt(state);
    if(end !== null && n > end) return null;
    if(w.from !== null && n >= w.from){
      const r = w.rounds[n - w.from];
      const g = r && r.games.find(x => x.a === playerId || x.b === playerId);
      if(!g) return null;
      const opponent = g.a === playerId ? g.b : g.a;
      return { episode: n, round: n - w.from + 1, opponent, stand: opponent === null ? 'bye' : null };
    }
    const start = startEpisode(state);
    if(start === null || n < start) return null;
    const seats = MatchupLogic.seatsAt(state, n);
    const pair = MatchupLogic.round(seats, n - start).find(([a, b]) => a === playerId || b === playerId);
    if(!pair) return null;
    const opponent = pair[0] === playerId ? pair[1] : pair[0];
    return { episode: n, round: null, opponent, stand: opponent === null ? parts.odd : null };
  }
  // What a seat sees of it (the Games tab's, game-view.ts), from their own copy: their record; their next matchup (the first of the
  // game's episodes without its full results) and the latest played, with its points and result; the playoffs (where they are,
  // the seeds once known, the bracket so far, the champion). Null for a game that isn't head to head.
  static view(state, seatId){
    const w = MatchupLogic.run(state);
    if(!w) return null;
    const parts = MatchupLogic.parts(state);
    // A11 part 5: between teams of players, the seat's team is what plays (its record, its matchups); a seat on none plays nobody.
    const playerId = MatchupLogic.sideOf(state)(seatId);
    const record = (playerId !== null && w.records.get(playerId)) || { wins: 0, losses: 0, ties: 0, for: 0, against: 0 };
    const played = [...w.weeks.map(x => x.number), ...w.rounds.filter(r => r.played).map(r => r.number)];
    const start = startEpisode(state);
    const newest = played.length ? Math.max(...played) : null;
    const n = newest !== null ? newest + 1 : start;
    const next = n === null || gameOver(state) || playerId === null ? null : MatchupLogic.gameAt(state, w, parts, playerId, n);
    // Their latest matchup played: the newest episode they were in one (someone out of the playoffs, their last game).
    let last = null;
    for(const k of playerId === null ? [] : played.slice().sort((a,b) => b - a)){
      const week = w.weeks.find(x => x.number === k);
      const round = w.rounds.find(r => r.number === k && r.played);
      const g = (week || round).games.find(x => x.a === playerId || x.b === playerId);
      if(!g) continue;
      const mine = g.a === playerId;
      const opponent = mine ? g.b : g.a;
      const points = mine ? g.aPoints : g.bPoints, against = mine ? g.bPoints : g.aPoints;
      if(week){
        const result = g.result === null ? null : g.result === 'tie' ? 'tie' : (g.result === 'a') === mine ? 'win' : 'loss';
        last = { episode: k, round: null, opponent, stand: opponent === null ? parts.odd : null, points, against, result };
      } else {
        last = { episode: k, round: k - w.from + 1, opponent, stand: opponent === null ? 'bye' : null, points, against, result: g.winner === playerId ? 'win' : 'loss' };
      }
      break;
    }
    const playoffs = w.from === null ? null : {
      from: w.from, rounds: parts.playoffs.rounds, teams: parts.playoffs.teams, seeds: w.seeds,
      bracket: w.rounds.map(r => ({ episode: r.number, played: r.played, games: r.games.map(g => ({ ...g })) })),
      champion: w.champion,
    };
    // Lane 2 (docs/design-round/l2-shape.md §D): the seat's regular season week by week, its opponent (or a bye, or the median), and
    // once played its points, the other side's and the result; the weeks to come from the schedule as it stands. Only this copy's.
    const schedule = [];
    if(playerId !== null && start !== null){
      const pf = MatchupLogic.playoffsFrom(state, parts);
      const to = pf !== null ? pf - 1 : (lastEpisode(state) ?? Math.max(start, ...(state.episodes || []).map(ep => ep.number)));
      for(let k = start; k <= Math.min(to, start + 39); k++){
        const week = w.weeks.find(x => x.number === k);
        const g = week && week.games.find(x => x.a === playerId || x.b === playerId);
        if(g){
          const mine = g.a === playerId;
          const opponent = mine ? g.b : g.a;
          const result = g.result === null ? null : g.result === 'tie' ? 'tie' : (g.result === 'a') === mine ? 'win' : 'loss';
          schedule.push({ episode: k, opponent, stand: opponent === null ? parts.odd : null, played: true, points: mine ? g.aPoints : g.bPoints, against: mine ? g.bPoints : g.aPoints, result });
        } else {
          const at = MatchupLogic.gameAt(state, w, parts, playerId, k);
          if(at) schedule.push({ episode: k, opponent: at.opponent, stand: at.stand, played: false, points: null, against: null, result: null });
        }
      }
    }
    // Lane 6 part 52: head to head on picks each worth a point (the Head-to-head pick'em), whose week's points are its picks right, so
    // its words say "6 right to 4" and "1–0 · 6 right", never points. A view only: the scoring is the walk's.
    return { record, next, last, playoffs, side: TeamLogic.on(state) ? playerId : null, schedule, ...(MatchupLogic.byRight(state) ? { right: true } : {}) };
  }
  // Lane 6 part 52: whether head to head's points are picks right: a game of questions alone (no bank, no lineup), every question one point.
  static byRight(state){
    const g = gameOf(state);
    if(!Spec.questionsGame(g) || Spec.bankOf(g)) return false;
    const qs = AnswerLogic.questions(state);
    return qs.length > 0 && qs.every(q => !!q && q.points === 1);
  }
  // On every write (db.ts withLeagueLock): keeps when each seat joined the schedule (state.matchupSeats: the first time, everyone
  // there from their own start; after that, a seat new to it, or caught up, from the first episode still to play, never one
  // played), and where the playoffs began once their first round has results (state.playoffsFrom), so the season's schedule
  // changing after that moves nothing; lets the playoffs' go when those results are taken back, or the game no longer places its
  // playoffs itself (none, or a `from` of its own), and both go when it's no longer head to head. True when anything changed.
  static settle(state){
    const seats = MatchupLogic.settleSeats(state);
    return MatchupLogic.settlePlayoffs(state) || seats;
  }
  // At your own pace "played" is what anybody has seen (GhostLogic.seenByAnyone), not what has results: on a season that's out they
  // all have. While nobody has seen a game between two seats there's nothing to keep, so everyone is in from their own start: a game
  // kept with nobody in it ({}, before this rule) heals on its next write. While its season is still being played live (made before it
  // aired, or a sport's, whose moves lock at the real starts) a later seat comes in as in any live game: once it has caught up, from
  // the next episode.
  static settleSeats(state){
    const start = MatchupLogic.on(state) ? startEpisode(state) : null;
    const kept = MatchupLogic.kept(state);
    if(start === null){
      if(state.matchupSeats === undefined) return false;
      delete state.matchupSeats;
      return true;
    }
    const pace = GhostLogic.ownPace(state);
    const live = !GhostLogic.paceOut(state);
    let open = SpoilerLogic.latestWithResults(state) + 1;
    let fresh = !kept;
    if(kept && pace){
      const since = (state.players || []).map(p => kept[p.id]).filter(Number.isInteger).sort((a, b) => a - b);
      if(live) fresh = !since.length;
      else {
        const seen = GhostLogic.seenByAnyone(state);
        const from = MatchupLogic.playoffsFrom(state);
        fresh = since.length < 2 || since[1] > seen;
        // Somebody who has seen the episode before the playoffs has seen who's in them.
        open = from !== null && seen === from - 1 ? from + 1 : seen + 1;
      }
    }
    const map = fresh ? {} : { ...kept };
    (state.players || []).forEach(p => {
      if(Number.isInteger(map[p.id]) || !MatchupLogic.plays(state, p) || (live && !fresh && GhostLogic.isCatchingUp(state, p.id))) return;
      const own = GhostLogic.startFor(state, p.id) || start;
      map[p.id] = fresh ? own : Math.max(own, open);
    });
    if(kept && JSON.stringify(map) === JSON.stringify(kept)) return false;
    state.matchupSeats = map;
    return true;
  }
  // Whether a seat leaving has to stay in the table, its team playing on (disablePlayer), even while it's catching up: at your own
  // pace, once somebody has seen a game since it joined the schedule. Taken out whole, every week's pairs would be drawn again.
  static holdsSeat(state, playerId){
    const kept = MatchupLogic.on(state) && GhostLogic.ownPace(state) ? MatchupLogic.kept(state) : null;
    return !!kept && Number.isInteger(kept[playerId]) && kept[playerId] <= GhostLogic.seenByAnyone(state);
  }
  static settlePlayoffs(state){
    const parts = MatchupLogic.parts(state);
    const had = state.playoffsFrom;
    const placed = !!(parts && parts.playoffs && parts.playoffs.from === null);
    const resultsAt = n => { const ep = (state.episodes || []).find(e => e.number === n); return !!ep && EpisodeLogic.hasResults(ep); };
    if(had !== undefined){
      if(placed && Number.isInteger(had) && resultsAt(had)) return false;
      delete state.playoffsFrom;
    }
    if(placed){
      const from = MatchupLogic.playoffsFrom(state, parts);
      if(from !== null && resultsAt(from)){ state.playoffsFrom = from; return from !== had; }
    }
    return had !== undefined;
  }
}

// ---------- RotoLogic: roto on a sport's categories (docs/PLAN-start-a-game-gpt.md track L, L3 part 2d) ----------
// The spec's rank.by 'roto' on score { by: 'stats', categories } (Spec.categoryParts): each seat's counted holdings' lines over the
// game so far (each episode's starters then, or the whole team) add up into a total for each category (a rate from its parts added,
// never an average), and each category ranks everyone, the best as many points as there are seats down to 1, the tied sharing
// theirs (sequence/categories.js roto). The row's total is its roto points; `roto` carries each category's total and points. Worked
// out from the stamped lines on every read, as far as the copy has them (a viewer's mark, a span's end).
class RotoLogic {
  static on(state){ const c = StatsLogic.categories(state); return !!c && c.by === 'roto'; }
  static table(state){
    const c = StatsLogic.categories(state);
    const seats = (state.players || []).filter(p => !isGhost(p) && p.active !== false).map(p => p.id);
    const totals = StatsLogic.totals(state, StatsLogic.played(state), seats, c.categories);
    return { totals, rows: Cats.roto(totals, c.categories, state.statDefs || {}) };
  }
  // Each seat's roto points as they stood after each episode played (lane 6 part 61: a season's graph; it drew three flat lines, each
  // week's points being nobody's): [{ episode, totals: { [seat]: roto points } }], the last one the table's own.
  static byEpisode(state){
    const c = StatsLogic.categories(state);
    const seats = (state.players || []).filter(p => !isGhost(p) && p.active !== false).map(p => p.id);
    const defs = state.statDefs || {};
    const sofar = new Map(seats.map(id => [id, []]));
    return StatsLogic.played(state).map(ep => {
      seats.forEach(id => sofar.set(id, Cats.addedLines([...sofar.get(id), ...StatsLogic.countedLines(state, ep, id)], defs)));
      const rows = Cats.roto(new Map(seats.map(id => [id, Cats.categoryTotals(sofar.get(id), c.categories, defs)])), c.categories, defs);
      return { episode: ep.number, totals: Object.fromEntries(rows.map(r => [r.id, r.total])) };
    });
  }
  // The score rows with their roto points as their total and `roto` ({ points: { [stat]: points }, totals: { [stat]: value } }),
  // ranked by them (a tie keeps the seats' order); a row that's no seat keeps its own.
  static apply(state, rows){
    const { totals, rows: table } = RotoLogic.table(state);
    const by = new Map(table.map((r, i) => [r.id, { ...r, i }]));
    rows.forEach(r => {
      const t = by.get(r.playerId);
      if(!t) return;
      r.total = t.total;
      r.roto = { points: t.points, totals: totals.get(r.playerId) };
    });
    const at = id => (by.has(id) ? by.get(id).i : Number.MAX_SAFE_INTEGER);
    return rows.sort((a,b) => b.total - a.total || at(a.playerId) - at(b.playerId));
  }
}

// ---------- WeekLogic: weeks won (docs/PLAN-start-a-game-gpt.md track C, C5) ----------
// The spec's rank.by 'weeks' (Spec.weekParts): each episode, whoever of the seats in the game then added the most points to their total
// wins the week; the season by weeks won, then the points in those weeks. On the same series of totals head to head reads
// (MatchupLogic.series: a draft's walk, a game of questions' answers' walk, a pool's picks, a pick scored by moments; between teams of
// players, each team's), and the same seats (MatchupLogic.seatsAt: playing the league's own season from when it joined, a team
// with someone on it then), so someone joining late plays the weeks from theirs. A week two or more top: each of them wins it (ties
// 'all', the default: the user's), they share one (split), or nobody does (none); a week nobody scored anything (a quiet night, a
// format change that voided everything) is won by nobody, and the game carries on. Nothing after the season's finale counts. Worked
// out from the data on every read, as head to head is.
class WeekLogic {
  static parts(state){ return Spec.weekParts(gameOf(state)); }
  static on(state){ return !!WeekLogic.parts(state); }
  // { weeks: [{ number, winners, top }], won: Map side -> weeks won, points: Map side -> its points in the weeks it was in }, or null.
  static run(state){
    const parts = WeekLogic.parts(state);
    if(!parts) return null;
    const finale = seasonEnded(state) ? finaleEpisodeOf(state) : null;
    return Seq.weeks(MatchupLogic.series(state), { ties: parts.ties, finale: finale ? finale.number : null, seatsAt: k => MatchupLogic.seatsAt(state, k) });
  }
  // The score rows with each one's `weeks` ({ won, points, last: the latest week's winners }: their side's: a team's, between teams of
  // players; null for a row in nobody's weeks), ranked as rankKey ranks them.
  static apply(state, rows){
    const w = WeekLogic.run(state);
    if(!w) return rows;
    const sideOf = MatchupLogic.sideOf(state);
    const last = w.weeks.length ? w.weeks[w.weeks.length - 1] : null;
    rows.forEach(r => {
      const side = sideOf(r.playerId);
      if(side === null || !w.points.has(side)){ r.weeks = null; return; }
      r.weeks = { won: w.won.get(side) || 0, points: w.points.get(side) || 0, last: last ? { episode: last.number, won: last.winners.includes(side) } : null };
    });
    return rows.sort((a,b) => PickEmScoringStrategy.compareKeys(rankKey(state, b), rankKey(state, a)) || b.total - a.total);
  }
}

// ---------- TeamLogic: teams of players (docs/PLAN-start-a-game-gpt.md step A11 part 5) ----------
// The spec's rank.teams (Spec.teamParts): the couch split into teams that score together. Each of you still plays your own game
// (your own draft, lineup or answers); your points go to your team while you're on it, and the game ranks the teams: by their points
// (rank.by 'total'), or head to head between them (rank.by 'matchups': MatchupLogic plays the teams in place of the seats). Worked
// out from the data on every read, as the knockouts are, so a corrected result works it all out again and a viewer's copy counts
// only what they've seen; what's kept is who's on which team.
//   - Who's on which team (state.teamSeats, kept on every write: settle): each seat's spells, [{ team, from }] (team null: on none),
//     the latest at or before an episode its team then. Nothing is kept for a drawn game until it starts: its draw is worked out on
//     every read from its seed (state.teamDraw.seed, set as it's made in teams: setGame; a state without one draws from a fixed
//     one), over the seats in the game's rotation there from its start, dealt in the seed's order a team each in turn (sizes one
//     apart at most), so the same seats give the same teams on every read, and someone joining or leaving before the start can
//     deal others onto other teams. Once the game has started (its first episode locked, or with results) the draw as it stood is
//     kept, each from their own start. A game made in teams mid-season keeps it at once, counting its past.
//   - Chosen (made 'choose'): each seat picks its team before the game starts (choose: the seat, or whoever runs the game); kept as
//     chosen, from their start.
//   - Someone on no team when they start counting (unplaced): a seat that didn't choose by the start, a late joiner once caught up,
//     a seat brought in later, one whose team the spec no longer has: onto the smallest team then (the first of them on a tie),
//     from their start at the game's start and from the first episode still to play after it; or onto none (unplaced 'none': they
//     play for nobody, ranked after every team). A ghost (a late joiner's private season) never joins one; someone still catching up
//     joins once caught up.
//   - A disabled seat leaves its team from the first episode still to play, its points before staying with the team; reclaimed, it
//     goes back to that team from the first episode still to play then. A seat removed outright is gone, its points with it.
//   - Whoever runs the game can move a seat to another team (choose): before the start, as chosen; after it, from the first episode
//     still to play (not locked, nor with results: openFor), so nothing played or in play changes. A late joiner, a disabled seat
//     and one reclaimed are placed from there too.
//   - At your own pace on what's already out (GhostLogic.paceOut) everybody's catching up, so that keeps nobody off a team, and played
//     is what anybody has seen: the teams are set once somebody has seen the first episode, and a change after counts from the first
//     episode nobody has (begun, nextEpisode).
//   - A team's points: each episode the game has played (its series: MatchupLogic.seatSeries, a draft's from its own scoring, a
//     game of questions' from its answers' walk), what its members on it then earned in it, summed (score 'sum') or their mean
//     (score 'mean': over the members on it that episode, so a team of three and one of two weigh the same); then what they've
//     earned since the last episode walked as the table has it (results still early, a question settled since), on the team
//     they're on now. A team nobody's on scores nothing.
//   - Ranked: every member shares their team's place (rankKey: its points; head to head, its record and how far it went in the
//     playoffs, as MatchupLogic ranks it), listed by their own points; a seat's team is the last it played for. Someone never on a
//     team ranks after every team.
// A draw before it's kept, memoised by state: its seats, start and seed say whether it's still the one worked out.
const teamDraws = new WeakMap();
class TeamLogic {
  static parts(state){ return Spec.teamParts(gameOf(state)); }
  static on(state){ return !!TeamLogic.parts(state); }
  // The teams' ids, in order ('t1', 't2', ...), and each one's name as the spec gives it (null: none given; the words call it Team N).
  static ids(state){ const p = TeamLogic.parts(state); return p ? Array.from({ length: p.of }, (_, i) => 't' + (i + 1)) : []; }
  static nameOf(state, id){
    const p = TeamLogic.parts(state);
    const i = typeof id === 'string' && /^t\d+$/.test(id) ? Number(id.slice(1)) - 1 : -1;
    return p && i >= 0 && i < p.of ? p.names[i] : null;
  }
  // The kept spells (state.teamSeats: playerId -> [{ team, from, left? }]), or null.
  static kept(state){ const m = state.teamSeats; return m && typeof m === 'object' && !Array.isArray(m) ? m : null; }
  // Whether the teams are kept for good (the game has started and settle kept them): anyone with no spell is on none yet.
  static fixed(state){ return !!(state.teamDraw && state.teamDraw.kept); }
  // Whether the game has started: its first episode has results, or has locked (closedForPlay, its air time stamped).
  static started(state, now){
    const start = startEpisode(state);
    if(start === null) return false;
    if(SpoilerLogic.latestWithResults(state) >= start) return true;
    const ep = (state.episodes || []).find(e => e.number === start);
    return !!ep && closedForPlay(ep, now);
  }
  // Whether the teams are set: the game has started; at your own pace on what's already out (GhostLogic.paceOut), once somebody has
  // seen its first episode, whose results have been in all along.
  static begun(state, now){
    if(!GhostLogic.paceOut(state)) return TeamLogic.started(state, now);
    const start = startEpisode(state);
    return start !== null && GhostLogic.seenByAnyone(state) >= start;
  }
  // The seats a team can hold: in the game's rotation playing the league's own season (not a ghost, not one still to be brought in),
  // in the order they joined; `all` keeps a disabled one.
  static seats(state, all){
    return (state.players || []).filter(p => !isGhost(p) && p.active !== false && (all || !p.disabled));
  }
  // The draw's seed, set once (setGame, as a game is made in teams; settle, for a state without one): true when it was set now.
  static seed(state){
    if(state.teamDraw && typeof state.teamDraw.seed === 'string') return false;
    state.teamDraw = { ...(state.teamDraw || {}), seed: Core.uid('teams') };
    return true;
  }
  // A draw's teams before it's kept (Map playerId -> team): the seats there from the game's start, not catching up (at your own pace
  // everybody is: MatchupLogic.plays), in the order the seed deals them, a team each in turn. Worked out once for the same seats, start and seed.
  static drawn(state){
    const ids = TeamLogic.ids(state);
    const start = startEpisode(state);
    const seed = state.teamDraw && typeof state.teamDraw.seed === 'string' ? state.teamDraw.seed : 'teams';
    const seats = TeamLogic.seats(state).filter(p => MatchupLogic.plays(state, p) && (start === null || (GhostLogic.startFor(state, p.id) || start) <= start)).map(p => p.id);
    const sig = `${seed}|${start}|${ids.length}|${seats.join(',')}`;
    const was = teamDraws.get(state);
    if(was && was.sig === sig) return was.map;
    const order = [...seats].sort((a, b) => hashUnit(`${seed}|team|${a}`) - hashUnit(`${seed}|team|${b}`) || (a < b ? -1 : a > b ? 1 : 0));
    const map = new Map(ids.length ? order.map((id, i) => [id, ids[i % ids.length]]) : []);
    teamDraws.set(state, { sig, map });
    return map;
  }
  // A seat's team at episode n: its kept spell then (none before its first), else, before they're kept, a draw's provisional team.
  static teamAt(state, playerId, n){
    if(!TeamLogic.on(state)) return null;
    const ids = TeamLogic.ids(state);
    const spells = (TeamLogic.kept(state) || {})[playerId];
    if(Array.isArray(spells) && spells.length){
      let t = null;
      for(const s of spells) if(Number.isInteger(s.from) && s.from <= n) t = s.team;
      return ids.includes(t) ? t : null;
    }
    if(TeamLogic.fixed(state) || TeamLogic.parts(state).made !== 'draw') return null;
    return TeamLogic.drawn(state).get(playerId) || null;
  }
  // The team a seat plays for: the last one it was on (a disabled seat's, the one it left), or null for none.
  static sideOf(state, playerId){
    if(!TeamLogic.on(state)) return null;
    const ids = TeamLogic.ids(state);
    const spells = (TeamLogic.kept(state) || {})[playerId];
    if(Array.isArray(spells) && spells.length){
      const last = spells.filter(s => ids.includes(s.team)).pop();
      return last ? last.team : null;
    }
    return TeamLogic.teamAt(state, playerId, Number.MAX_SAFE_INTEGER);
  }
  // Who's on each team at episode n (Map team -> [playerId]), every team listed.
  static membersAt(state, n){
    const out = new Map(TeamLogic.ids(state).map(t => [t, []]));
    (state.players || []).forEach(p => { const t = TeamLogic.teamAt(state, p.id, n); if(t) out.get(t).push(p.id); });
    return out;
  }
  // The teams with someone on them at episode n, in order: head to head's sides (MatchupLogic.seatsAt).
  static teamsAt(state, n){
    return [...TeamLogic.membersAt(state, n)].filter(([, m]) => m.length).map(([t]) => t);
  }
  // Adds one step's points to each team (`run`, Map team -> points): each member on a team at episode k, what they earned since
  // `before` (Map playerId -> points; null: from nothing), summed or their mean. `out` (C2 part 4b: teams knocked out): the seats
  // out before k (Map playerId -> the last episode that counts for them), who add nothing.
  static addStep(state, parts, now, before, k, run, out){
    const by = new Map();
    (state.players || []).forEach(p => {
      if(out && out.has(p.id) && out.get(p.id) < k) return;
      const t = TeamLogic.teamAt(state, p.id, k);
      if(!t || !run.has(t)) return;
      if(!by.has(t)) by.set(t, []);
      by.get(t).push(Seq.grown(now, before, p.id));
    });
    // The scoring sequence's step 5 for a team (C2 part 2): its members' growth summed, or their mean.
    Seq.teamStep(run, by, parts.score);
  }
  // Each episode the game has played, with each team's points through it ({ number, totals: Map team -> points }): head to head's
  // series between the teams (MatchupLogic.series), an episode's points a team's growth. C2 part 4b: teams knocked out or racing,
  // the knockouts' walk's (someone out adding nothing after).
  static series(state){
    const parts = TeamLogic.parts(state);
    if(!parts) return [];
    const ko = TeamLogic.knocked(state);
    if(ko) return ko.teams.walked.map(x => ({ number: x.number, totals: new Map(x.totals) }));
    const run = new Map(TeamLogic.ids(state).map(t => [t, 0]));
    const out = [];
    let before = null;
    for(const x of MatchupLogic.seatSeries(state)){
      TeamLogic.addStep(state, parts, x.totals, before, x.number, run);
      before = x.totals;
      out.push({ number: x.number, totals: new Map(run) });
    }
    return out;
  }
  // C2 part 4b: each team anyone is ever on, in order, with the first episode someone is (Map team -> episode): what a team knocked
  // out or racing is in the knockouts' walk from (KnockoutLogic.teamWalk). A kept spell's start, or a draw's before it's kept (the
  // game's start).
  static firsts(state){
    const ids = TeamLogic.ids(state);
    const start = startEpisode(state);
    const first = new Map();
    const at = (t, n) => { if(ids.includes(t) && Number.isInteger(n) && !(first.get(t) <= n)) first.set(t, n); };
    const kept = TeamLogic.kept(state) || {};
    const drawn = !TeamLogic.fixed(state) && TeamLogic.parts(state).made === 'draw' && start !== null ? TeamLogic.drawn(state) : null;
    (state.players || []).forEach(p => {
      const spells = kept[p.id];
      if(Array.isArray(spells) && spells.length) spells.forEach(s => at(s.team, s.from));
      else if(drawn && drawn.has(p.id)) at(drawn.get(p.id), start);
    });
    return new Map(ids.filter(t => first.has(t)).map(t => [t, first.get(t)]));
  }
  // C2 part 4b: whether a game's teams are knocked out or race (on the knockouts' walk: KnockoutLogic.teamWalk).
  static knocks(state){ return KnockoutLogic.on(state) && TeamLogic.on(state); }
  // C2 part 4b: the knockouts' walk of the teams (KnockoutLogic.run: `out` the seats', `teams` { out, sides, walked }, `series` the
  // seats'), or null in a game whose teams nobody knocks out or races (or inside a walk already under way).
  static knocked(state){
    const run = TeamLogic.knocks(state) ? KnockoutLogic.run(state) : null;
    return run && run.teams ? run : null;
  }
  // The teams as they stand, given the score rows (each one's points as the table shows them): [{ id, name, points, place, rank,
  // members: [playerId] (on it now), played: [playerId] (whose team it is: sideOf) }], best first, ties sharing a place: by their
  // points, or head to head (MatchupLogic) as it ranks them (how far in the playoffs, then wins, then the regular season's points,
  // then the seed). C2 part 4b: teams knocked out or racing (knocked) carry `out` (the last episode that counts for the team, null
  // while it's in), a team out keeping its points as they stood there; teams knocked out rank last team standing (in before out, out
  // later first, then their points; a team nobody plays for after them all), on the knockouts' walk (`knocked`: the caller's, else
  // worked out), someone out adding nothing after.
  static standings(state, rows, knocked){
    const parts = TeamLogic.parts(state);
    if(!parts) return null;
    const ids = TeamLogic.ids(state);
    const run = new Map(ids.map(t => [t, 0]));
    const ko = knocked === undefined ? TeamLogic.knocked(state) : knocked;
    let before = null;
    let last = null;
    if(ko){
      const night = ko.teams.walked[ko.teams.walked.length - 1];
      if(night){
        night.totals.forEach((v, t) => run.set(t, v));
        const seat = ko.series.find(x => x.number === night.number);
        before = seat ? seat.totals : null;
        last = night.number;
      }
    } else {
      const base = MatchupLogic.seatSeries(state);
      for(const x of base){
        TeamLogic.addStep(state, parts, x.totals, before, x.number, run);
        before = x.totals;
      }
      last = base.length ? base[base.length - 1].number : null;
    }
    // What's been earned since the last episode walked, as the table has it, on the team each is on then (nobody who's out).
    const start = startEpisode(state);
    const k = last !== null ? last + 1 : start !== null ? start : 1;
    const now = new Map((rows || []).map(r => [r.playerId, Number(r.total) || 0]));
    TeamLogic.addStep(state, parts, now, before, k, run, ko ? ko.out : null);
    const members = TeamLogic.membersAt(state, k);
    const played = new Map(ids.map(t => [t, []]));
    (state.players || []).forEach(p => { const t = TeamLogic.sideOf(state, p.id); if(t && played.has(t)) played.get(t).push(p.id); });
    const w = MatchupLogic.on(state) ? MatchupLogic.run(state) : null;
    // C2 part 4b: each team's out (a team out keeps its points as they stood then: nobody on it adds anything after).
    const outOf = id => (ko && ko.teams.out.has(id) ? ko.teams.out.get(id) : null);
    const cutting = !!ko && KnockoutLogic.parts(state).cuts.length > 0;
    const keyOf = t => {
      if(cutting) return ko.teams.sides.includes(t.id) ? Seq.standingKey({ out: t.out, total: t.points }) : [-1];
      if(!w) return [t.points];
      const r = w.records.get(t.id) || { wins: 0, ties: 0, for: 0 };
      const seed = w.seeds ? w.seeds.indexOf(t.id) + 1 : 0;
      return Seq.recordKey({ tier: w.tiers.get(t.id) || 0, wins: r.wins, ties: r.ties, for: r.for, seed });
    };
    const list = ids.map((id, i) => ({ id, name: parts.names[i], points: run.get(id) || 0, members: members.get(id) || [], played: played.get(id) || [], ...(ko ? { out: outOf(id) } : {}) }));
    const keys = new Map(list.map(t => [t.id, keyOf(t)]));
    const cmp = (a, b) => PickEmScoringStrategy.compareKeys(keys.get(b.id), keys.get(a.id));
    const sorted = [...list].sort((a, b) => cmp(a, b) || ids.indexOf(a.id) - ids.indexOf(b.id));
    return sorted.map(t => {
      const place = 1 + sorted.filter(x => cmp(x, t) < 0).length;
      const tied = sorted.filter(x => cmp(x, t) === 0).length > 1;
      return { ...t, place, rank: `${tied ? 'T' : ''}${place}` };
    });
  }
  // Each score row's team (`team`: { id, name, points, place, rank, now (on it at the next episode to play) }, or null on none), from the
  // standings; not ranked (head to head ranks them itself).
  static label(state, rows, standings){
    const st = standings || TeamLogic.standings(state, rows);
    if(!st) return rows;
    const byId = new Map(st.map(t => [t.id, t]));
    rows.forEach(r => {
      const t = byId.get(TeamLogic.sideOf(state, r.playerId));
      r.team = t ? { id: t.id, name: t.name, points: t.points, place: t.place, rank: t.rank, now: t.members.includes(r.playerId), ...('out' in t ? { out: t.out } : {}) } : null;
    });
    return rows;
  }
  // The score rows with their teams, ranked as the game ranks (rankKey: the team's points), then by their own points. `knocked`: the
  // knockouts' walk of the teams when the caller has it (C2 part 4b: ScoringLogic.compute's).
  static apply(state, rows, knocked){
    TeamLogic.label(state, rows, knocked === undefined ? undefined : TeamLogic.standings(state, rows, knocked));
    return rows.sort((a, b) => PickEmScoringStrategy.compareKeys(rankKey(state, b), rankKey(state, a)) || b.total - a.total);
  }
  // What a seat sees of the teams (the Games tab's, game-view.ts), from their own copy: how they're made and scored, whether
  // they're set yet, their own, and every team as it stands (its members now, its points, its place). Null for a game without them.
  // `rows`: the score rows the table ranked (each with its `team`, label's: the standings read from them, not worked out again),
  // or rows of points alone ({ playerId, total }); left out, the scores.
  static view(state, playerId, rows){
    const parts = TeamLogic.parts(state);
    if(!parts) return null;
    const list = rows || ScoringLogic.compute(state);
    const st = (list.some(r => r && 'team' in r) ? TeamLogic.fromRows(state, list) : TeamLogic.standings(state, list)) || [];
    return {
      made: parts.made, score: parts.score, of: parts.of,
      set: TeamLogic.fixed(state),
      yours: playerId ? TeamLogic.sideOf(state, playerId) : null,
      teams: st.map(t => ({ id: t.id, name: t.name, members: t.members.slice(), points: t.points, place: t.place, rank: t.rank, ...('out' in t ? { out: t.out } : {}) })),
    };
  }
  // The teams as labelled rows say them (label's `team` on each, as compute ranked them): each team its points, place and rank,
  // whose team it is and who's on it now; a team nobody plays for, its points 0, after the rest.
  static fromRows(state, rows){
    const parts = TeamLogic.parts(state);
    if(!parts) return null;
    const ids = TeamLogic.ids(state);
    const seen = new Map();
    // C2 part 4b: teams knocked out or racing carry their `out` (a team nobody plays for, never in it: null).
    const ko = TeamLogic.knocks(state);
    rows.forEach(r => {
      const t = r && r.team;
      if(!t || !ids.includes(t.id)) return;
      if(!seen.has(t.id)) seen.set(t.id, { id: t.id, name: t.name, points: t.points, place: t.place, rank: t.rank, members: [], played: [], ...(ko ? { out: t.out === undefined ? null : t.out } : {}) });
      const x = seen.get(t.id);
      x.played.push(r.playerId);
      if(t.now) x.members.push(r.playerId);
    });
    const after = seen.size ? Math.max(...[...seen.values()].map(x => x.place)) + 1 : 1;
    const empty = ids.filter(id => !seen.has(id));
    empty.forEach((id) => seen.set(id, { id, name: parts.names[ids.indexOf(id)], points: 0, place: after, rank: `${empty.length > 1 ? 'T' : ''}${after}`, members: [], played: [], ...(ko ? { out: null } : {}) }));
    return [...seen.values()].sort((a, b) => a.place - b.place || ids.indexOf(a.id) - ids.indexOf(b.id));
  }
  // The first episode that hasn't been played or locked: from the latest with results on, past any that has locked (closedForPlay),
  // never before the game's start. Null while it waits for its phase.
  static openEpisode(state, now){
    const start = startEpisode(state);
    if(start === null) return null;
    let n = Math.max(start, SpoilerLogic.latestWithResults(state) + 1);
    for(;;){
      const ep = (state.episodes || []).find(e => e.number === n);
      if(!ep || !(EpisodeLogic.hasResults(ep) || closedForPlay(ep, now))) return n;
      n++;
    }
  }
  // The first episode a change to the teams counts from: openEpisode, or at your own pace on what's already out, the first nobody in
  // the game has seen (never into playoffs whose bracket somebody has seen drawn), so nothing anybody has seen changes.
  static nextEpisode(state, now){
    if(!GhostLogic.paceOut(state)) return TeamLogic.openEpisode(state, now);
    const start = startEpisode(state);
    if(start === null) return null;
    const seen = GhostLogic.seenByAnyone(state);
    const from = MatchupLogic.playoffsFrom(state);
    return Math.max(start, from !== null && seen === from - 1 ? from + 1 : seen + 1);
  }
  // The first episode a move made now counts from: the seat's own start before the teams are set, else the first still to play
  // (nextEpisode), never before the seat's own start.
  static openFor(state, playerId, now){
    const start = startEpisode(state);
    if(start === null) return null;
    const own = GhostLogic.startFor(state, playerId) || start;
    if(!TeamLogic.begun(state, now)) return own;
    return Math.max(own, TeamLogic.nextEpisode(state, now));
  }
  // Why a seat can't be put on `team` now, or null: by itself (`opts.by` 'self': only in a game whose teams are chosen, before it
  // starts) or by whoever runs the game ('runs': before the start in a chosen game, and from the next episode once it's started).
  static chooseProblem(state, playerId, team, opts){
    const parts = TeamLogic.parts(state);
    if(!parts) return "This game isn't played in teams";
    const p = Core.getPlayer(state, playerId);
    if(!p) return 'No such player';
    if(isGhost(p)) return 'A late joiner playing their own season is on no team';
    if(p.active === false) return "They aren't in the game yet";
    if(p.disabled) return "They've left the game";
    if(!TeamLogic.ids(state).includes(team)) return 'No such team';
    // C2 part 4b: a team knocked out takes nobody.
    const ko = TeamLogic.knocked(state);
    if(ko && ko.teams.out.has(team)) return 'That team is out of the game';
    if(startEpisode(state) === null) return "This game hasn't started: it waits for its phase of the season";
    const now = opts && opts.now;
    const started = TeamLogic.begun(state, now);
    const self = !opts || opts.by !== 'runs';
    if(self){
      if(parts.made !== 'choose') return "The teams are drawn at the game's start";
      if(started) return 'The teams are set: the game has started';
    } else if(!started && parts.made !== 'choose') return "The teams are drawn at the game's start: move someone once it has";
    if(TeamLogic.waits(state, p, !started)) return "They're still catching up: they join a team once they have";
    const over = KnockoutLogic.moveProblem(state, playerId, TeamLogic.openFor(state, playerId, now));
    return over;
  }
  // Puts a seat on `team` (chooseProblem's rules): before the start, from its start; after, from the first episode still to play.
  static choose(state, playerId, team, opts){
    if(TeamLogic.chooseProblem(state, playerId, team, opts)) return false;
    const from = TeamLogic.openFor(state, playerId, opts && opts.now);
    const kept = { ...(TeamLogic.kept(state) || {}) };
    kept[playerId] = TeamLogic.withSpell(kept[playerId], team, from);
    state.teamSeats = kept;
    return true;
  }
  // Whether a seat waits to be put on a team until it has caught up: a late joiner to a live season. At your own pace everybody is
  // catching up, so only one still choosing where to start waits, and a newcomer while its season is still airing (`first`: the teams
  // are being set, so everyone there is in them).
  static waits(state, p, first){
    if(!MatchupLogic.plays(state, p)) return true;
    if(first || GhostLogic.paceOut(state) || !GhostLogic.isCatchingUp(state, p.id)) return false;
    return !((TeamLogic.kept(state) || {})[p.id] || []).length;
  }
  // How many seats were on a team (or on none, where that's the rule) for an episode somebody has seen, at your own pace.
  static played(state){
    const seen = GhostLogic.seenByAnyone(state);
    return Object.values(TeamLogic.kept(state) || {}).filter(l => Array.isArray(l) && l.some(s => s.from <= seen)).length;
  }
  // Whether a seat leaving stays in the table even while it's catching up (GhostLogic.holdsSeat): its team has points somebody has seen.
  static holdsSeat(state, playerId){
    if(!TeamLogic.on(state) || !GhostLogic.ownPace(state)) return false;
    const seen = GhostLogic.seenByAnyone(state);
    return ((TeamLogic.kept(state) || {})[playerId] || []).some(s => s.team && s.from <= seen);
  }
  // A seat's spells with `team` from `from` on: a spell from then or later is replaced, the same team as before changes nothing.
  static withSpell(spells, team, from, extra){
    const list = (Array.isArray(spells) ? spells : []).filter(s => Number.isInteger(s.from) && s.from < from);
    const prev = list.length ? list[list.length - 1] : null;
    if(prev && prev.team === team && !extra) return list;
    return [...list, { team, from, ...(extra || {}) }];
  }
  // On every write (db.ts withLeagueLock): a seed for the draw; once the game has started, the teams kept (the draw as it stood, or
  // the choices, everyone unplaced placed by the spec's fallback), a seat new to the game (a late joiner caught up, one brought in)
  // placed from the first episode still to play, a disabled seat off its team from then and back on reclaimed, a seat whose team the
  // spec no longer has placed again. Everything goes when the game isn't played in teams. True when anything changed.
  // At your own pace on what's already out, they're kept once somebody has seen the first episode, with everyone there on one, and
  // whoever comes later is placed from the first episode nobody has seen; teams kept with nobody on them, as they were before this
  // rule, are made again on the next write.
  static settle(state, now){
    const parts = TeamLogic.parts(state);
    if(!parts){
      const had = state.teamSeats !== undefined || state.teamDraw !== undefined;
      delete state.teamSeats;
      delete state.teamDraw;
      return had;
    }
    let changed = TeamLogic.seed(state);
    const start = startEpisode(state);
    if(start === null) return changed;
    const fixed = TeamLogic.fixed(state);
    const out = GhostLogic.paceOut(state);
    const empty = fixed && GhostLogic.ownPace(state) && (out ? !TeamLogic.played(state) : !Object.keys(TeamLogic.kept(state) || {}).length);
    if(!TeamLogic.begun(state, now)){
      if(!empty || !out) return changed;
      state.teamDraw = { seed: state.teamDraw.seed };
      if(parts.made === 'draw' || !Object.keys(TeamLogic.kept(state) || {}).length) delete state.teamSeats;
      return true;
    }
    const ids = TeamLogic.ids(state);
    const first = !fixed || empty;
    // One of you playing alone had no team to beat: whoever joins is in from their own start.
    const alone = out && !first && TeamLogic.played(state) < 2;
    if(empty){
      state.teamDraw = { seed: state.teamDraw.seed };
      delete state.teamSeats;
    }
    const draw = first && parts.made === 'draw' ? TeamLogic.drawn(state) : null;
    const kept = { ...(TeamLogic.kept(state) || {}) };
    const open = TeamLogic.nextEpisode(state, now);
    // Who's on each team at `open`, as the spells stand so far: the smallest is counted on them.
    const size = () => {
      const n = new Map(ids.map(t => [t, 0]));
      TeamLogic.seats(state).forEach(p => {
        const spells = kept[p.id];
        let t = null;
        if(Array.isArray(spells)) for(const s of spells) if(s.from <= open) t = s.team;
        if(n.has(t)) n.set(t, n.get(t) + 1);
      });
      return n;
    };
    // C2 part 4b: never onto a team knocked out.
    const ko = TeamLogic.knocked(state);
    const place = () => {
      if(parts.unplaced === 'none') return null;
      const n = size();
      return ids.filter(t => !(ko && ko.teams.out.has(t))).reduce((best, t) => (best === null || n.get(t) < n.get(best) ? t : best), null);
    };
    // Those with a team already (kept, or the draw's) first, so whoever's placed is counted against them.
    const all = TeamLogic.seats(state, true);
    const has = p => (Array.isArray(kept[p.id]) && kept[p.id].length > 0) || (!!draw && draw.has(p.id));
    [...all.filter(has), ...all.filter(p => !has(p))].forEach(p => {
      if(TeamLogic.waits(state, p, first)) return;
      const own = GhostLogic.startFor(state, p.id) || start;
      const from = first || alone ? own : Math.max(own, open);
      const spells = Array.isArray(kept[p.id]) ? kept[p.id] : [];
      const last = spells.length ? spells[spells.length - 1] : null;
      let want;
      if(p.disabled){
        // Off their team from the first episode still to play (their points before stay with it).
        if(!last || last.team === null) return;
        kept[p.id] = TeamLogic.withSpell(spells, null, from, { left: last.team });
        changed = true;
        return;
      }
      if(last && last.team === null && last.left){
        // Reclaimed: back to the team they left (or placed, if the spec no longer has it).
        want = ids.includes(last.left) ? last.left : place();
      } else if(last && (last.team === null || ids.includes(last.team))){
        return;
      } else if(!last && draw && draw.has(p.id)){
        want = draw.get(p.id);
      } else {
        want = place();
      }
      const next = TeamLogic.withSpell(spells, want, from);
      if(JSON.stringify(next) !== JSON.stringify(spells)){ kept[p.id] = next; changed = true; }
    });
    if(first){ state.teamDraw = { ...state.teamDraw, kept: true }; changed = true; }
    if(changed) state.teamSeats = kept;
    return changed;
  }
}

// ---------- HandicapLogic: a handicap (docs/PLAN-start-a-game-gpt.md step A11 part 5b) ----------
// The spec's rank.handicap: `points` each episode the game plays, from a seat's own start, added to what it scores, for whoever it
// names: newcomers, by the couch's history. Who's new is data the server works out (src/lib/server/handicaps.ts stampSeatHistory:
// for each seat, how many games its accounts have had on this couch, and of this show on it, on a season that premiered before this
// game's), stamped into the state on writes (state.seatHistory: { playerId: { couch, show } }), never a person's word; and kept once
// the game has started (state.handicapSeats: { newTo, seats: { playerId: true | false }, from: { playerId: episode } }), so the
// history changing mid-season (a game deleted, a membership moved, an account added to a seat) changes nothing that counts. The
// points are worked out from the data on every read, as the teams' are, so a corrected result works them out again and a viewer's
// copy counts only what they've seen.
//   - A seat is new when the history has it with no game before for any account on it (a team two people share is new only if
//     both are: the server stamps the most of its accounts'). A seat the history doesn't have is not new: an empty seat, or a
//     history the server couldn't read (the stamp absent: it fails closed, no points from data nobody read). A computer player is
//     never new and never kept, so a person who takes its seat over is read as they take it.
//   - Kept for each seat the history has, once the game has started (TeamLogic.started: its first episode locked or with results);
//     before then it's the history as it stands. A seat kept later (a late joiner, one brought in, a computer player's taken over, a
//     history read late) is kept at the first write that reads it, counting from its own start for a late joiner (their season),
//     else from the first episode still to play then (`from`: the episodes before it were someone else's, or nobody's). The spec
//     changing what newcomers are new to keeps them all again from the history then (their `from` kept).
//   - Its points: `points` for each episode with results in the game's span from the seat's start (GhostLogic.startFor, or its
//     `from`; nothing for one still choosing where to start, or not yet brought in), up to where the game ends (spanView: a race
//     won, one left, a span's end; the season's finale, whatever comes after it); a seat that left keeps earning it, as its team
//     plays on. Someone knocked out keeps what they had
//     at their last episode in (KnockoutLogic.apply, the walk's `out`). On each row as `handicap`, and in `total`.
//   - A draft's: on its rows (ScoringLogic.compute: apply) and its series (KnockoutLogic.series, which head to head and teams of
//     players read); a game of questions': on its walk's series and totals (AnswerLogic.walk), so the table, the hub and the couch's
//     numbers read it as they read the points.
class HandicapLogic {
  static parts(state){ return Spec.handicapParts(gameOf(state)); }
  static on(state){ return !!HandicapLogic.parts(state); }
  // The server's stamp (playerId -> { couch, show }: games before this one), or null when it's absent (not read, or no handicap).
  static history(state){ const h = state && state.seatHistory; return h && typeof h === 'object' && !Array.isArray(h) ? h : null; }
  // What's kept ({ newTo, seats: { playerId: true | false }, from? }), or null before the game starts.
  static kept(state){
    const k = state && state.handicapSeats;
    return k && typeof k === 'object' && k.seats && typeof k.seats === 'object' && !Array.isArray(k.seats) ? k : null;
  }
  // Whether the history makes a seat new (no game before, to the couch or to the show as the spec says), or null where the history
  // doesn't have it.
  static fromHistory(state, playerId, parts){
    const h = HandicapLogic.history(state);
    const row = h && Object.prototype.hasOwnProperty.call(h, playerId) ? h[playerId] : null;
    if(!row || typeof row !== 'object') return null;
    const n = parts.newTo === 'show' ? row.show : row.couch;
    return Number.isInteger(n) && n >= 0 ? n === 0 : null;
  }
  // Whether a seat is one the handicap names: as kept once the game has started, else as the history has it now.
  static isNew(state, playerId, parts = HandicapLogic.parts(state)){
    if(!parts) return false;
    const k = HandicapLogic.kept(state);
    if(k && k.newTo === parts.newTo && typeof k.seats[playerId] === 'boolean') return k.seats[playerId];
    const p = Core.getPlayer(state, playerId);
    if(!p || p.automated) return false;
    return HandicapLogic.fromHistory(state, playerId, parts) === true;
  }
  // The seats the handicap pays, each with the episode it counts from: new, playing their season (not still choosing where to start,
  // nor not yet brought in), from their own start or the episode they were kept from, whichever is later.
  static named(state, parts = HandicapLogic.parts(state)){
    if(!parts) return [];
    const k = HandicapLogic.kept(state);
    const from = k && k.from && typeof k.from === 'object' ? k.from : {};
    return (state.players || [])
      .filter(p => p.active !== false && !GhostLogic.needsStart(state, p.id) && HandicapLogic.isNew(state, p.id, parts))
      .map(p => {
        const own = GhostLogic.startFor(state, p.id);
        return { id: p.id, from: own === null ? null : Number.isInteger(from[p.id]) ? Math.max(own, from[p.id]) : own };
      })
      .filter(x => x.from !== null);
  }
  // The game's episodes with results, in order (its span's: what a handicap counts on). C2 part 4b: a pool's, those it has decided
  // (who went home, its early results too: PickEmLogic.decided), as its picks are graded.
  static played(state){
    const from = startEpisode(state);
    if(from === null) return [];
    const to = endEpisode(state);
    const pool = gameOf(state).get.by === 'pick';
    return (state.episodes || []).filter(e => e.number >= from && (to === null || e.number <= to) && (pool ? PickEmLogic.decided(e, state) : EpisodeLogic.hasResults(e))).map(e => e.number).sort((a,b) => a - b);
  }
  // Each newcomer's handicap through each of `numbers` (the game's episodes walked): (k) => Map playerId -> points through episode
  // k (Infinity: all of them); null when nobody gets one. Nothing after the season's finale (a reunion with results of its own, as
  // The Challenge's schedule counts): the game is over there.
  static tally(state, numbers){
    const parts = HandicapLogic.parts(state);
    const seats = HandicapLogic.named(state, parts);
    if(!seats.length) return null;
    const finale = finaleEpisodeOf(state);
    const list = numbers.filter(e => !finale || e <= finale.number).sort((a,b) => a - b);
    return k => {
      const out = new Map();
      seats.forEach(x => {
        const n = list.filter(e => e >= x.from && e <= k).length;
        if(n) out.set(x.id, roundPoints(n * parts.points));
      });
      return out;
    };
  }
  // A draft's score rows with each one's handicap on them (`handicap`, in `total`), ranked by their points again, and (C2 part 4b) a
  // pool's ranked by its points; any other game's as they are (a game of questions' handicap is on its walk).
  static apply(state, rows){
    const by = gameOf(state).get.by;
    if(!HandicapLogic.on(state) || !(by === 'draft' || by === 'pick')) return rows;
    const tally = HandicapLogic.tally(state, HandicapLogic.played(state));
    const all = tally ? tally(Infinity) : new Map();
    rows.forEach(r => {
      const n = all.get(r.playerId) || 0;
      r.handicap = n;
      r.total = Seq.add(r.total, n);
    });
    return Seq.byTotal(rows);
  }
  // What a game's handicap is, for its screens (U1's to show): its points an episode, what newcomers are new to, the seats it pays
  // (as the copy has them: `named`), whether `playerId` is one, and whether who's new is kept yet (once the game has started); null
  // without one.
  static view(state, playerId){
    const parts = HandicapLogic.parts(state);
    if(!parts) return null;
    const k = HandicapLogic.kept(state);
    const newcomers = HandicapLogic.named(state, parts).map(x => x.id);
    return { points: parts.points, newTo: parts.newTo, newcomers, yours: !!playerId && newcomers.includes(playerId), kept: !!k && k.newTo === parts.newTo };
  }
  // Whether a write still needs the couch's history (the server reads it only then: handicaps.ts): a game with a handicap before it
  // starts (who's new is the history as it stands), or after it with a seat a person holds, still in the game, that isn't kept yet (a
  // seat that left isn't waited for; reclaimed, it is).
  static needsHistory(state, now){
    const parts = HandicapLogic.parts(state);
    if(!parts) return false;
    if(!TeamLogic.started(state, now)) return true;
    const k = HandicapLogic.kept(state);
    if(!k || k.newTo !== parts.newTo) return true;
    return (state.players || []).some(p => !p.automated && !p.disabled && typeof k.seats[p.id] !== 'boolean');
  }
  // On every write (db.ts, after the server's stamp): once the game has started, each seat's status kept as the history has it then;
  // a seat kept after the first keep (not a late joiner, whose season is their own) counts from the first episode still to play
  // (`from`). A computer player is never kept, a seat the history doesn't have yet waits for a write that does. Everything kept goes
  // when the game has no handicap, and again when what newcomers are new to changes. True when anything changed.
  static settle(state, now){
    const parts = HandicapLogic.parts(state);
    if(!parts){
      const had = state.handicapSeats !== undefined;
      delete state.handicapSeats;
      return had;
    }
    if(!TeamLogic.started(state, now)) return false;
    const was = HandicapLogic.kept(state);
    const first = !was || was.newTo !== parts.newTo;
    const seats = first ? {} : { ...was.seats };
    const from = { ...(was && was.from && typeof was.from === 'object' ? was.from : {}) };
    let changed = !!was && was.newTo !== parts.newTo;
    const open = first ? null : TeamLogic.openEpisode(state, now);
    (state.players || []).forEach(p => {
      if(p.automated || typeof seats[p.id] === 'boolean') return;
      const v = HandicapLogic.fromHistory(state, p.id, parts);
      if(v === null) return;
      seats[p.id] = v;
      if(open !== null && !GhostLogic.lateJoinOf(state, p.id) && !Number.isInteger(from[p.id])) from[p.id] = open;
      changed = true;
    });
    if(changed) state.handicapSeats = Object.keys(from).length ? { newTo: parts.newTo, seats, from } : { newTo: parts.newTo, seats };
    return changed;
  }
}

// ---------- SnakeDraftStrategy: the 'classic-draft' league type's draft mechanic ----------
class SnakeDraftStrategy {
  // Keeps draftOrder in sync in case players were added/removed some other way. Inactive players
  // (joined after the draft concluded, not yet activated) are deliberately left out until
  // RosterLogic.activatePlayer() folds them in -- otherwise they'd silently re-enter the snake rotation.
  // Written only where it changes: asking whose turn it is (currentTurn) is a look, often at a state many looks share.
  static syncOrder(state){
    const order = state.draftOrder.filter(pid => Core.getPlayer(state, pid));
    state.players.forEach(p=>{ if(p.active !== false && !isGhost(p) && !order.includes(p.id)) order.push(p.id); });
    if(order.length !== state.draftOrder.length || order.some((id, i) => id !== state.draftOrder[i])) state.draftOrder = order;
  }
  // Snake draft turn: round 0 goes draftOrder[0..N-1], round 1 goes reversed, etc.
  static currentTurn(state){
    SnakeDraftStrategy.syncOrder(state);
    const order = state.draftOrder;
    const n = order.length;
    if(n===0) return null;
    // A10 part 4: with keepers, a seat takes a turn only in the rounds its keepers leave it (KeeperLogic.turns).
    if(KeeperLogic.anyKept(state)){
      const turns = KeeperLogic.turns(state, order);
      if(state.draftPicksMade >= turns.length) return { isComplete:true };
      const t = turns[state.draftPicksMade];
      return { isComplete:false, playerId: t.playerId, personalPickNumber: t.round + 1, overallPickNumber: state.draftPicksMade + 1 };
    }
    const totalPicksNeeded = n * rosterSize(state);
    if(state.draftPicksMade >= totalPicksNeeded) return { isComplete:true };
    const round = Math.floor(state.draftPicksMade / n);
    const posInRound = state.draftPicksMade % n;
    const roundOrder = round % 2 === 0 ? order : [...order].reverse();
    const playerId = roundOrder[posInRound];
    return {
      isComplete:false,
      playerId,
      personalPickNumber: round + 1,
      overallPickNumber: state.draftPicksMade + 1
    };
  }
  // True once picks are allowed: a real pick has already been made, the commissioner forced it
  // open early, or the scheduled start time (if any) has arrived. With no schedule set and no
  // force-start, the draft simply never auto-starts -- the commissioner has to force it.
  static isStarted(state){
    if(state.draftPicksMade > 0) return true;
    if(state.draftForceStarted) return true;
    return draftTimeCame(state);
  }
  static forceStart(state){ state.draftForceStarted = true; stampDraftTurn(state, true); }
  static reorder(state, fromIdx, toIdx){
    if(fromIdx===toIdx) return;
    const [moved] = state.draftOrder.splice(fromIdx, 1);
    state.draftOrder.splice(toIdx, 0, moved);
  }
  static move(state, idx, delta){
    const target = idx + delta;
    if(target < 0 || target >= state.draftOrder.length) return;
    const arr = state.draftOrder;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
  }
  // `opts.by`: the account that made the pick for whoever's on the clock (a commissioner or Game admin helping someone
  // over the phone); `opts.auto`: the pick timer ran out and it came from their queue. Both go in the draft's log.
  static pick(state, castawayId, opts){
    // A10 part 4: keepers lock before the first pick (the server's writes lock them already: KeeperLogic.settle).
    KeeperLogic.settle(state);
    const turn = SnakeDraftStrategy.currentTurn(state);
    const c = Core.getCastaway(state, castawayId);
    // G3 part 3b: only someone in the game's pool (PoolLogic).
    if(!turn || turn.isComplete || !c || leagueOwnersOf(state, c).length || !PoolLogic.has(state, c)) return;
    // A10 part 3: a draft spread across the cast's groups takes only a pick that keeps the team spread (pickProblem says why).
    if(SpreadLogic.pickProblem(state, turn.playerId, castawayId)) return;
    // Cast properties (chunk 4): a pick that would leave the team's needs unfillable (pickProblem says why).
    if(CompositionLogic.pickProblem(state, turn.playerId, castawayId)) return;
    // Part 3b: a salary cap takes only a pick that keeps the team within it (pickProblem says why); its price goes in the log.
    const prices = BudgetLogic.cap(state) === null ? null : PriceLogic.prices(state);
    if(prices && BudgetLogic.pickProblem(state, turn.playerId, castawayId, prices)) return;
    const price = prices ? prices.get(castawayId) : null;
    Core.setOwner(state, castawayId, turn.playerId);
    c.acquiredVia = 'draft';
    state.draftPicksMade++;
    const entry = { n: turn.overallPickNumber, playerId: turn.playerId, castawayId, at: new Date().toISOString() };
    if(price != null) entry.price = price;
    if(opts && opts.by) entry.by = opts.by;
    if(opts && opts.auto) entry.auto = true;
    if(!Array.isArray(state.draftLog)) state.draftLog = [];
    state.draftLog.push(entry);
    stampDraftTurn(state);
  }
  static undo(state, castawayId){
    const c = Core.getCastaway(state, castawayId);
    // A10 part 4: a keeper isn't a pick, so it isn't taken back as one.
    if(!c || c.status!=='active' || c.acquiredVia==='keeper') return;
    if(c.acquiredVia==='draft'){
      state.draftPicksMade = Math.max(0, state.draftPicksMade - 1);
      if(Array.isArray(state.draftLog)) state.draftLog = state.draftLog.filter(e => e.castawayId !== castawayId);
      stampDraftTurn(state);
    }
    Core.setOwner(state, castawayId, null);
    c.acquiredVia = null;
  }
}

// A draft's scheduled start (the spec's draft room: extras.draft.at) has come.
function draftTimeCame(state){
  const room = gameOf(state).extras.draft;
  const scheduled = room && room.at;
  return !!(scheduled && Date.now() >= new Date(scheduled).getTime());
}

// The turn-based draft's clock (the new design's draft room): when the turn now on the clock began, which a pick timer
// counts from, stamped by the start, each pick and each take-back; a nudge belongs to one turn, so it goes with it.
// `started` also records when the draft was opened by hand. The log of picks (draftLog) is the draft's own record, in
// order, kept beside ownership: who took whom at which pick, and who made a pick for someone. Drafts from before it have
// none, and their picks show without names.
function stampDraftTurn(state, started){
  const now = new Date().toISOString();
  state.draftTurnAt = now;
  if(started && !state.draftStartedAt) state.draftStartedAt = now;
  delete state.draftNudge;
}

// ---------- NoDraftStrategy: the 'pickem' league type's (non-)draft mechanic ----------
// Pick'em has no draft and no roster at all -- see this file's own top-of-file comment, which
// specifically calls out a weekly pick'em league as a shape that doesn't fit DraftStrategy and
// shouldn't be forced into it. This exists only so DraftLogic's dispatch (and everything that
// calls through it: RosterLogic.addPlayer, the Draft tab's panels if visited directly by URL
// even though the frontend hides that tab for this league type) has something safe to call
// instead of crashing on `undefined.currentTurn(...)`. Every method is an inert no-op/safe
// default; `currentTurn` returning `null` (not `{isComplete:true}`) matters specifically because
// RosterLogic.addPlayer checks `turn && turn.isComplete` to decide whether a new player starts
// inactive -- null keeps every pick'em player active from the moment they join, which is correct
// here since there's no fair-turn-order concept to have missed.
class NoDraftStrategy {
  static syncOrder(){ /* no draft order to maintain */ }
  static currentTurn(){ return null; }
  static isStarted(){ return false; }
  static forceStart(){ /* nothing to force-start */ }
  static reorder(){ /* no draft order */ }
  static move(){ /* no draft order */ }
  static pick(){ /* pickem ownership isn't assigned through this path -- see PickEmLogic */ }
  static undo(){ /* no draft picks to undo */ }
}

// ---------- BlindDraftLogic + BlindDraftStrategy: Classic Draft's SHARED-ownership mechanic -------
// `settings.ownershipMode` picks which draft mechanic 'classic-draft' runs (a fixed pairing, not
// two independent choices):
//   'exclusive' (default) -> SnakeDraftStrategy: turn-based, one owner per castaway.
//   'shared'              -> BlindDraftStrategy: every player privately submits their whole set of
//                            picks, nothing is revealed until EVERY eligible player has locked in,
//                            then all reveal at once and the same castaway may end up on several
//                            rosters (hence step 1's ownerIds array -- see Core's ownership note).
//
// WHERE THE UNREVEALED PICKS LIVE, and why not here: not in `state` at all, but in the
// blind_draft_picks table (db/migrations/0004_blind_draft_picks.sql explains the reasoning in
// full). `state` is broadcast wholesale to every league member, so picks kept in it would be
// readable from any player's Network tab before the reveal. That means this class deliberately
// does NOT hold the pick contents: it holds the PUBLIC half of the mechanic
// (`state.blindDraft.lockedPlayerIds` -- who has locked in, for the "waiting on N players" UI --
// and `state.blindDraft.revealedAt`), plus the pure rules for validating a submission and for
// applying a reveal once the server hands it the picks it read from that table. The server-side
// half lives in src/lib/server/blind-draft.ts.
class BlindDraftLogic {
  // A blind draft: a shared draft people pick in private (not A10 part 3's shared draw, which nobody picks in). What every
  // "is this a blind draft" asks, rather than reading the ownership alone.
  static on(state){ const g = gameOf(state).get; return g.by === 'draft' && g.own === 'shared' && g.order === 'blind'; }
  // A game on part of a game (Make a game's pool picked in private, docs/PLAN-make-a-game.md): its picks are revealed when the part
  // begins, never once everyone in it so far has locked in, since the couch can still join and pick, and anyone change theirs, until
  // then (round 19, 2026-12-03: the maker, alone in it at first, locked in and the pool was revealed at once; nobody could join it,
  // nor the maker change the pick the toast said could be changed). The server reveals it once the part's first play is in
  // (blind-draft.ts revealAtClose), with whatever's been locked in by then.
  // Where what you paid holds (PaidLogic) nobody locks in: everybody's first team is theirs to change till the game's first episode starts, each hidden from the rest.
  static revealsAtClose(state){ return !!gameOf(state).part || PaidLogic.on(state); }
  // One of those whose part has begun (its first episode's partLock, stamped on every read and write: air-times.ts) and still
  // unrevealed: due to be revealed now (withLeagueLock, and a read that finds it so: league-read.ts readyLeague).
  static dueAtClose(state, now){
    if(!BlindDraftLogic.on(state) || !BlindDraftLogic.revealsAtClose(state) || BlindDraftLogic.isRevealed(state)) return false;
    if(PaidLogic.on(state)) return AsYouGoLogic.begun(state, now) !== null;
    const n = startEpisode(state) || 1;
    const ep = (state.episodes || []).find(e => e.number === n);
    const at = ep && ep.partLock ? Date.parse(ep.partLock) : NaN;
    return Number.isFinite(at) && at <= (now == null ? Date.now() : now);
  }
  // Who must lock in before the reveal fires. Excludes inactive seats (joined after a draft
  // concluded, not yet activated) and disabled ones (player left or was removed) -- a disabled
  // seat can never lock in, so counting it would deadlock the draft for everyone else forever.
  static eligiblePlayers(state){
    // A10 part 4: a seat its keepers filled has nothing to pick.
    return state.players.filter(p => inLeagueRotation(p) && KeeperLogic.places(state, p.id) > 0);
  }
  static isRevealed(state){ return !!(state.blindDraft && state.blindDraft.revealedAt); }
  static lockedPlayerIds(state){ return (state.blindDraft && state.blindDraft.lockedPlayerIds) || []; }
  static hasLocked(state, playerId){ return BlindDraftLogic.lockedPlayerIds(state).includes(playerId); }
  static waitingOn(state){
    const locked = BlindDraftLogic.lockedPlayerIds(state);
    return BlindDraftLogic.eligiblePlayers(state).filter(p => !locked.includes(p.id));
  }
  // Rewrites the public mirror of who's locked in from the authoritative list the server read out
  // of blind_draft_picks, rather than incrementally adding/removing ids -- the table is the source
  // of truth, this field is a cache of it, and recomputing wholesale means the two can't drift.
  static setLockedPlayerIds(state, playerIds){
    if(!state.blindDraft) state.blindDraft = { lockedPlayerIds: [], revealedAt: null };
    state.blindDraft.lockedPlayerIds = [...playerIds];
  }
  // True once every eligible player has a submission in. Deliberately takes the ids the server
  // just read inside the transaction rather than reading the cached mirror, so the decision to
  // reveal is made against the table, never against a field that might be mid-update.
  static allLockedIn(state, lockedPlayerIds){
    const eligible = BlindDraftLogic.eligiblePlayers(state);
    if(eligible.length === 0) return false;
    return eligible.every(p => lockedPlayerIds.includes(p.id));
  }
  // Validates one player's submission. Returns null if it's fine, or a human-readable reason --
  // unlike most of this file (which silently no-ops on a bad request, see SnakeDraftStrategy.pick),
  // a rejected blind submission needs to tell the player WHY: they can't see what anyone else did,
  // so a silent no-op would be indistinguishable from a successful lock-in.
  // How many a seat's sheet names: the places its keepers leave, or everyone left to pick (still in, in the game's pool, not one
  // of its keepers) when that's fewer (BACKLOG 60).
  static sheetSize(state, playerId){
    const keep = KeeperLogic.keptIds(state, playerId);
    const left = PoolLogic.offered(state).filter(c => !keep.includes(c.id)).length;
    return Math.min(KeeperLogic.places(state, playerId), left);
  }
  static validateSubmission(state, playerId, castawayIds){
    if(!BlindDraftLogic.on(state)) return 'This league is not running a blind draft';
    if(!DraftLogic.isStarted(state)) return "The draft hasn't started yet";
    if(BlindDraftLogic.isRevealed(state)) return 'The draft has already been revealed';
    const player = Core.getPlayer(state, playerId);
    if(!player) return 'No such player';
    if(player.disabled) return 'That seat has been disabled';
    if(player.active === false) return 'That player is not active in this draft';
    const ids = Array.isArray(castawayIds) ? castawayIds : [];
    // A10 part 4: the places its keepers leave.
    const keep = KeeperLogic.keptIds(state, playerId);
    const teamSize = KeeperLogic.places(state, playerId);
    // BACKLOG 60 (the user's decision, 2026-11-14): a draft from who's still in (a later stage's, opening at its start) can have
    // fewer left to pick than a team takes ("6 each from the merge" with five left). The sheet then names everyone left, as a
    // lineup takes fewer starters late in a season and a late joiner's team takes everyone left (GhostLogic.teamAt). It asked for
    // exactly a team, so every sheet was refused and the stage never had teams.
    const need = BlindDraftLogic.sheetSize(state, playerId);
    if(ids.length !== need){
      if(need < teamSize) return `Only ${need} ${need === 1 ? 'is' : 'are'} left to pick: pick ${need === 1 ? 'them' : `all ${need}`}`;
      return `Pick exactly ${teamSize} castaway${teamSize===1?'':'s'}${keep.length ? ` beside your keeper${keep.length === 1 ? '' : 's'}` : ''}`;
    }
    if(new Set(ids).size !== ids.length) return 'Same castaway picked more than once';
    const inPool = PoolLogic.test(state);
    for(const id of ids){
      const c = Core.getCastaway(state, id);
      if(!c) return 'Unknown castaway in submission';
      if(keep.includes(id)) return `${c.name} is one of your keepers already`;
      // No free-agent check: shared mode never removes anyone from availability, so the whole
      // active cast is offered to every player every time (see RosterLogic.freeAgents' comment).
      if(c.status !== 'active') return `${c.name} is already eliminated`;
      // G3 part 3b: only those in the game's pool (PoolLogic).
      if(!inPool(c)) return PoolLogic.reason(state, c);
    }
    // A10 part 3: spread across the cast's groups, as the data has them now; part 3b: within a salary cap at today's prices.
    return SpreadLogic.teamProblem(state, ids, keep) || CompositionLogic.teamProblem(state, ids, keep) || BudgetLogic.teamProblem(state, ids, keep);
  }
  // Applies every player's picks at once. `picksByPlayer` is {[playerId]: castawayId[]}, read from
  // blind_draft_picks by the caller inside the same transaction that holds the league row lock.
  // Uses addOwner (not setOwner) because shared mode is the whole point -- several players can and
  // will land on the same castaway.
  // Each seat's picks land in the order they made them (1186: PickOrder), which the sheet sends them in.
  static reveal(state, picksByPlayer, revealedAt){
    if(BlindDraftLogic.isRevealed(state)) return false;
    // A10 part 4: keepers lock before the reveal (the server's writes lock them as the draft opens); keepers that filled every
    // team reveal it as they lock.
    KeeperLogic.settle(state);
    if(BlindDraftLogic.isRevealed(state)) return false;
    let assigned = 0;
    // A10 part 3c: under a salary cap, what each team cost at the reveal (a blind draft has no log; a stock market's cash reads it).
    const held = PaidLogic.on(state);
    const prices = held || BudgetLogic.cap(state) === null ? null : PriceLogic.prices(state);
    const paid = {};
    Object.keys(picksByPlayer).forEach(playerId => {
      if(!Core.getPlayer(state, playerId)) return; // seat removed between locking and reveal
      // (Where what was paid holds, whoever has a team has it already.)
      if(held){ PaidLogic.pickFirst(state, playerId, picksByPlayer[playerId] || []); return; }
      (picksByPlayer[playerId] || []).forEach(castawayId => {
        const c = Core.getCastaway(state, castawayId);
        if(!c) return;
        Core.addOwner(state, castawayId, playerId);
        c.acquiredVia = 'draft';
        assigned++;
        if(prices) paid[playerId] = roundPoints((paid[playerId] || 0) + (prices.get(castawayId) || 0));
      });
      PickOrder.keep(state, playerId, picksByPlayer[playerId]);
    });
    if(!state.blindDraft) state.blindDraft = { lockedPlayerIds: [], revealedAt: null };
    state.blindDraft.revealedAt = revealedAt || new Date().toISOString();
    if(prices) state.blindDraft.paid = paid;
    // Keeps isStarted() true and gives the same "picks made" figure the snake draft exposes. Not a
    // turn pointer here -- there are no turns to advance -- just a count of what landed.
    state.draftPicksMade = assigned;
    return true;
  }
}

// Same static shape as SnakeDraftStrategy so DraftLogic's dispatch needs no special-casing, but
// the parts that only mean something for a turn-based draft are inert: there is no turn order to
// sync or reorder, and picks arrive through the blind-draft routes rather than through pick().
class BlindDraftStrategy {
  static syncOrder(){ /* no turn order in a simultaneous draft */ }
  // `null` while picks are still being submitted -- same choice, for the same reason, as
  // NoDraftStrategy's: RosterLogic.addPlayer reads `turn && turn.isComplete` to decide whether a
  // new player starts inactive, and null keeps someone who joins mid-submission active so they
  // can still lock in (the reveal then waits on them, which is correct). Once revealed, the draft
  // really is complete, so a later joiner gets the same inactive-until-activated treatment a
  // post-snake-draft joiner does.
  static currentTurn(state){
    return BlindDraftLogic.isRevealed(state) ? { isComplete: true } : null;
  }
  // Identical rule to SnakeDraftStrategy: "started" means submissions are open.
  static isStarted(state){
    if(BlindDraftLogic.isRevealed(state)) return true;
    if(state.draftForceStarted) return true;
    // (Where what you paid holds there's no draft to start: everybody picks their team from the moment there's a game.)
    return PaidLogic.on(state) || draftTimeCame(state);
  }
  static forceStart(state){ state.draftForceStarted = true; stampDraftTurn(state, true); }
  static reorder(){ /* no turn order */ }
  static move(){ /* no turn order */ }
  static pick(){ /* submissions go through BlindDraftLogic + the blind-draft routes */ }
  // Deliberately inert: post-reveal a castaway may have several owners, and undo() only receives a
  // castawayId, so there'd be no way to say WHICH owner to strip. The frontend hides Undraft in
  // shared mode for the same reason.
  static undo(){ /* ambiguous with multiple owners -- see comment */ }
}

// ---------- SpreadLogic: a draft spread across the cast's groups (A10 part 3: the spec's get.across) ----------
// "Everyone drafts one castaway from each tribe" (docs/PLAN-start-a-game-gpt.md step A10 part 3). The groups are the league's
// own as the data has them when it drafts: each castaway's group now (castaway.tribeId: the season cast's starting tribes and
// research's moves since, GroupLogic), the ones the draft room shows the cast by. A team of `each` over k groups takes no
// more than ceil(each / k) from one and at least floor(each / k) from each while that group has someone it could take
// (game-spec spreadBounds). Its fallbacks, from the start: a show not divided when it drafts (fewer than two groups among
// those still in) drafts plainly; a group with too few left (taken in an exclusive draft, or small) asks only what it has; and
// the spread never blocks a draft: when nobody left keeps a team spread, anyone can be taken. After the draft a castaway is
// yours wherever they go (then: keep): a swap or the merge changes nobody's team, and a replacement comes from anyone.
// ---------- CastPropLogic: a castaway's cast properties as a game reads them (docs/PLAN-cast-properties.md chunk 4) ----------
// The server stamps them on every read and write (server/cast-props.ts stampCastProps: state.castProps, castaway id -> { key: value },
// and state.castPropDefs, the season's properties), never saved; a copy without them reads nobody as anything. `group` is the
// castaway's group now (a tribe). A property's flex says a value also counts as others: Gender's Nonbinary as a man or a woman (the
// user, 2026-11-16: "it could be male or female").
class CastPropLogic {
  static defs(state){ return Array.isArray(state.castPropDefs) ? state.castPropDefs : []; }
  static def(state, key){ return CastPropLogic.defs(state).find(d => d && d.key === key) || null; }
  static has(state){ return !!state.castProps && typeof state.castProps === 'object'; }
  // Someone's own value of `key` (a castaway or its id), or null: the latest dated change (chunk 6: ep.props, a season result) at or
  // before `asOf` (an episode number; every episode this copy has when left out: a viewer's copy has none past their mark), else
  // the season's starting value (the stamp).
  static valueOf(state, c, key, asOf){
    const id = typeof c === 'string' ? c : c && c.id;
    if(key === 'group'){
      const k = typeof c === 'string' ? (state.castaways || []).find(x => x.id === c) : c;
      return k && k.tribeId ? k.tribeId : null;
    }
    const changed = PropChangeLogic.latest(state, id, key, asOf);
    if(changed) return changed;
    const p = state.castProps && state.castProps[id];
    return p && typeof p[key] === 'string' && p[key] ? p[key] : null;
  }
  // The values someone counts as for `key`: their own, then any its flex adds ([] with none).
  static countsAs(state, c, key, asOf){
    const v = CastPropLogic.valueOf(state, c, key, asOf);
    if(!v) return [];
    const d = CastPropLogic.def(state, key);
    const f = d && d.flex && Array.isArray(d.flex[v]) ? d.flex[v] : [];
    return [v, ...f.filter(x => x !== v)];
  }
  static matches(state, c, key, value, asOf){ return CastPropLogic.countsAs(state, c, key, asOf).includes(value); }
  // A value that counts as others (a flex's key: Nonbinary).
  static flexes(state, key, value){ const d = CastPropLogic.def(state, key); return !!(d && d.flex && Array.isArray(d.flex[value]) && d.flex[value].length); }
}

// ---------- PropChangeLogic: a property's value changing mid-season (docs/PLAN-cast-properties.md chunk 6) ----------
// A firing is a way out; a promotion, a demotion or a move is a dated fact like a tribe move: `ep.props = [{ castawayId, key,
// value }]`, a season result (kind 'prop') accepted on the desk and applied per episode (decision-apply.ts), emptied on an episode a
// viewer hasn't seen (SpoilerLogic.viewThrough). A team's shape is judged at the draft: a later change never breaks a team.
class PropChangeLogic {
  static add(state, epId, castawayId, key, value){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep || !Core.getCastaway(state, castawayId) || !key || !value) return false;
    ep.props = ep.props || [];
    if(ep.props.some(p => p.castawayId === castawayId && p.key === key)) return false;
    ep.props.push({ castawayId, key, value: String(value) });
    return true;
  }
  static remove(state, epId, castawayId, key){
    const ep = state.episodes.find(e => e.id === epId);
    if(ep) ep.props = (ep.props || []).filter(p => !(p.castawayId === castawayId && (!key || p.key === key)));
  }
  // Someone's latest changed value of `key` at or before episode `asOf` (all of this copy's when left out), or null.
  static latest(state, castawayId, key, asOf){
    let best = null;
    for(const ep of state.episodes || []){
      if(asOf != null && ep.number > asOf) continue;
      const hit = (ep.props || []).find(p => p.castawayId === castawayId && p.key === key);
      if(hit && (!best || ep.number > best.n)) best = { n: ep.number, value: hit.value };
    }
    return best ? best.value : null;
  }
  // Every change of someone's, oldest first: [{ episode, key, value }].
  static changes(state, castawayId){
    const out = [];
    [...(state.episodes || [])].sort((a, b) => a.number - b.number).forEach(ep => (ep.props || []).forEach(p => { if(p.castawayId === castawayId) out.push({ episode: ep.number, key: p.key, value: p.value }); }));
    return out;
  }
}

class SpreadLogic {
  static config(state){
    const g = gameOf(state).get;
    return g.by === 'draft' && g.across && typeof g.across === 'object' ? g.across : null;
  }
  // The groups now: { of: castawayId -> its group (null: none), for everyone still in; groups: the ids in play; least; most },
  // or null when the draft isn't spread across groups, or the show isn't divided.
  static groupsNow(state){
    const a = SpreadLogic.config(state);
    if(!a) return null;
    const of = new Map();
    // Flex values (cast properties: Nonbinary) count as any side: a wildcard, never past a side's most, covering a side's least.
    const wild = new Set();
    if(a.of === 'group'){
      const tribes = new Set((state.tribes || []).map(t => t.id));
      // G3 part 3b: the groups of those in the game's pool (PoolLogic).
      PoolLogic.offered(state).forEach(c => { of.set(c.id, c.tribeId && tribes.has(c.tribeId) ? c.tribeId : null); });
    } else {
      // Cast properties (chunk 4): a property's values, as the season's cast has them (stamped: none without the stamp).
      if(!CastPropLogic.has(state)) return null;
      PoolLogic.offered(state).forEach(c => {
        const v = CastPropLogic.valueOf(state, c, a.of);
        if(v && CastPropLogic.flexes(state, a.of, v)){ wild.add(c.id); of.set(c.id, null); }
        else of.set(c.id, v);
      });
    }
    const groups = [...new Set([...of.values()].filter(Boolean))].sort();
    const each = rosterSize(state);
    const bounds = Spec.spreadBounds(each, groups.length);
    return bounds ? { of, groups, each, least: bounds.least, most: bounds.most, wild } : null;
  }
  // A team with `picked`, and who it could take now (`candidates`): what each group has given it, and has left to give.
  static tally(g, picked, candidates){
    const counts = new Map(g.groups.map(x => [x, 0]));
    const free = new Map(g.groups.map(x => [x, 0]));
    const taken = new Set(picked);
    picked.forEach(p => { const t = g.of.get(p); if(t) counts.set(t, counts.get(t) + 1); });
    candidates.forEach(c => { const t = g.of.get(c); if(t && !taken.has(c)) free.set(t, free.get(t) + 1); });
    // Wildcards on the team (a flex value): each covers one side's share still owed.
    const wild = g.wild ? picked.filter(p => g.wild.has(p)).length : 0;
    return { counts, free, left: g.each - picked.length - 1, wild };
  }
  // Whether taking `id` (one of the tally's candidates) keeps the team spread: no group past its most, and each group's share
  // still owed, as far as it has people left to give, no more than the picks left after it.
  static keeps(g, tally, id){
    const mine = g.of.get(id);
    if(mine && tally.counts.get(mine) + 1 > g.most) return false;
    let owed = 0;
    g.groups.forEach(x => {
      const has = tally.counts.get(x) + (x === mine ? 1 : 0);
      const free = tally.free.get(x) - (x === mine ? 1 : 0);
      owed += Math.max(0, Math.min(g.least, has + free) - has);
    });
    const wild = (tally.wild || 0) + (g.wild && g.wild.has(id) ? 1 : 0);
    return Math.max(0, owed - wild) <= tally.left;
  }
  // `candidates` (castaway ids that could be taken now) that keep a team with `picked` spread, in their order: all of them
  // when nothing is spread, or when none does (the spread never blocks a draft). `g`: groupsNow, when it's read once a pass.
  static allowed(state, picked, candidates, g){
    const now = g === undefined ? SpreadLogic.groupsNow(state) : g;
    if(!now) return candidates.slice();
    const tally = SpreadLogic.tally(now, picked, candidates);
    const ok = candidates.filter(id => SpreadLogic.keeps(now, tally, id));
    return ok.length ? ok : candidates.slice();
  }
  // Who a turn-based draft's player could take next and keep their team spread, of `candidates` (the free agents when left out).
  static allowedFor(state, playerId, candidates){
    return SpreadLogic.allowed(state, Core.ownedCastawayIds(state, playerId), candidates || RosterLogic.freeAgents(state).map(c => c.id));
  }
  static reason(state, g){
    const a = SpreadLogic.config(state);
    const def = a && a.of !== 'group' ? CastPropLogic.def(state, a.of) : null;
    const word = def ? String(def.plural || `${def.name}s`).toLowerCase().replace(/s$/, '') : String(formatOf(state).terms.tribe || 'group').toLowerCase();
    return g.least
      ? `Spread your team across the ${word}s: at least ${g.least} from each, and no more than ${g.most} from one`
      : `Spread your team across the ${word}s: no more than ${g.most} from one`;
  }
  // Why a turn-based pick (an exclusive draft's: SnakeDraftStrategy) doesn't keep its team spread, or null: the pick itself
  // tested first, the rest only when it fails (a pick is refused only while someone else would keep the team spread).
  static pickProblem(state, playerId, castawayId){
    const g = SpreadLogic.groupsNow(state);
    if(!g) return null;
    const free = RosterLogic.freeAgents(state).map(c => c.id);
    if(!free.includes(castawayId)) return null;
    const tally = SpreadLogic.tally(g, Core.ownedCastawayIds(state, playerId), free);
    if(SpreadLogic.keeps(g, tally, castawayId) || !free.some(id => SpreadLogic.keeps(g, tally, id))) return null;
    return SpreadLogic.reason(state, g);
  }
  // Why a whole team chosen at once (a blind draft's submission, everyone still in on offer) isn't spread, or null. A team spread
  // as a whole passes in any order.
  // A10 part 4: `keep`, the seat's keepers, already on the team.
  static teamProblem(state, castawayIds, keep){
    const g = SpreadLogic.groupsNow(state);
    if(!g) return null;
    const cast = PoolLogic.offered(state).map(c => c.id);
    const picked = [...(keep || [])];
    for(const id of castawayIds){
      if(!SpreadLogic.allowed(state, picked, cast.filter(c => !picked.includes(c)), g).includes(id)) return SpreadLogic.reason(state, g);
      picked.push(id);
    }
    return null;
  }
}

// ---------- CompositionLogic: what a team needs (docs/PLAN-cast-properties.md chunk 4: the spec's get.needs) ----------
// "One Interior and one Deck", "two men and two women": each need is { of: a cast property's key, value, n }. Like the spread it
// never blocks a draft: a need nobody offered can fill shrinks to who's there (and drops with nobody), a pick that would leave a
// need unfillable is refused with the reason while someone else would keep it fillable, and when nobody would, anyone can be taken.
// Someone fills one need at most, and a flex value fills any it counts as (Nonbinary a man's or a woman's): who fills what is a
// matching, worked out again for each pick, so a Nonbinary castaway counts on whichever side lets the team fit. Replacements keep
// the shape (decided item 2): a waiver move that leaves a need short is refused while another free agent would keep it.
class CompositionLogic {
  static config(state){
    const g = gameOf(state).get;
    return g.by === 'draft' && Array.isArray(g.needs) && g.needs.length ? g.needs : null;
  }
  // The need slots in play: each need's value n times, as many as the pool offers people who count as it (none: dropped). Null
  // without needs, or without the cast's properties stamped (a copy without them checks nothing).
  static slots(state){
    const needs = CompositionLogic.config(state);
    if(!needs || !CastPropLogic.has(state)) return null;
    const offered = PoolLogic.offered(state);
    const out = [];
    needs.forEach(n => {
      // Round e3x: a need may take any of several values (a sport's flex: { label: 'W/R', values: ['WR', 'RB', 'FB'] }), as a lineup's
      // slots do; its name the label (or the values joined).
      const vals = n && Array.isArray(n.values) && n.values.length ? n.values : n && typeof n.value === 'string' ? [n.value] : null;
      if(!n || typeof n.of !== 'string' || !vals || !(n.n >= 1)) return;
      const name = typeof n.value === 'string' ? n.value : typeof n.label === 'string' && n.label ? n.label : vals.join('/');
      const can = offered.filter(c => vals.some(v => CastPropLogic.matches(state, c, n.of, v))).length;
      for(let i = 0; i < Math.min(n.n, can); i++) out.push({ of: n.of, value: name, values: vals });
    });
    return out.length ? out : null;
  }
  // The most slots `ids` can fill, one each (Kuhn's matching: a team and its needs are small). -> { size, slotOf: id -> slot index }
  static match(state, slots, ids){
    const owner = new Array(slots.length).fill(null);
    const fits = new Map(ids.map(id => [id, slots.map((s, i) => ((s.values || [s.value]).some(v => CastPropLogic.matches(state, id, s.of, v)) ? i : -1)).filter(i => i >= 0)]));
    const tryId = (id, seen) => {
      for(const i of fits.get(id) || []){
        if(seen.has(i)) continue;
        seen.add(i);
        if(owner[i] === null || tryId(owner[i], seen)){ owner[i] = id; return true; }
      }
      return false;
    };
    let size = 0;
    ids.forEach(id => { if(tryId(id, new Set())) size++; });
    return { size, owner };
  }
  // Whether a team with `picked` that takes `id` can still meet its needs: what's short, fillable from who's left, fits the picks
  // left after this one. `free`: who could be taken (id among them).
  static keeps(state, slots, picked, id, free, each){
    const team = [...picked, id];
    const left = each - team.length;
    if(left < 0) return false;
    const have = CompositionLogic.match(state, slots, team).size;
    const rest = free.filter(x => x !== id && !team.includes(x));
    const best = CompositionLogic.match(state, slots, [...team, ...rest]).size;
    return best - have <= left;
  }
  static allowed(state, picked, candidates){ return CompositionLogic.allowedAmong(state, picked, candidates, candidates); }
  // Of `list`, who keeps a team with `picked` able to meet its needs from `pool` (everyone it could take): all of `list` when none
  // does, as the spread never blocks.
  static allowedAmong(state, picked, list, pool){
    const slots = CompositionLogic.slots(state);
    if(!slots) return list.slice();
    const each = rosterSize(state);
    const ok = list.filter(id => CompositionLogic.keeps(state, slots, picked, id, pool, each));
    return ok.length ? ok : list.slice();
  }
  // What a team with `ids` is still short of, as { value, n } in the needs' order ([] when it has them all, or without needs).
  static short(state, ids){
    const slots = CompositionLogic.slots(state);
    if(!slots) return [];
    const { owner } = CompositionLogic.match(state, slots, ids);
    const out = [];
    slots.forEach((s, i) => {
      if(owner[i] !== null) return;
      const o = out.find(x => x.value === s.value && x.of === s.of);
      if(o) o.n++;
      else out.push({ of: s.of, value: s.value, n: 1 });
    });
    return out;
  }
  // "Needs: 1 Interior, 1 Deck" for a team, or null when it has what it needs (the draft room's and waivers' line).
  static needsLine(state, ids){
    const s = CompositionLogic.short(state, ids);
    return s.length ? `Needs: ${s.map(x => `${x.n} ${CompositionLogic.word(state, x)}`).join(', ')}` : null;
  }
  // A need's value in words, for its count: the property's plural for it where it has one ("2 Men"), else the value ("2 Interior").
  static word(state, x){
    const d = CastPropLogic.def(state, x.of);
    return x.n > 1 && d && d.plurals && d.plurals[x.value] ? d.plurals[x.value] : x.value;
  }
  static reason(state, ids){
    const s = CompositionLogic.short(state, ids);
    const left = rosterSize(state) - ids.length;
    const what = s.map(x => (x.n > 1 ? `${x.n} ${CompositionLogic.word(state, x)}` : `someone from ${x.value}`)).join(' and ');
    return s.length ? `You still need ${what}, and ${left} ${left === 1 ? 'pick is' : 'picks are'} left` : 'That pick would leave your team short of what it needs';
  }
  // Why a turn-based pick doesn't keep the team's needs fillable, or null: refused only while someone else would.
  static pickProblem(state, playerId, castawayId){
    const slots = CompositionLogic.slots(state);
    if(!slots) return null;
    const free = RosterLogic.freeAgents(state).map(c => c.id);
    if(!free.includes(castawayId)) return null;
    const mine = Core.ownedCastawayIds(state, playerId);
    const each = rosterSize(state);
    if(CompositionLogic.keeps(state, slots, mine, castawayId, free, each) || !free.some(id => CompositionLogic.keeps(state, slots, mine, id, free, each))) return null;
    return CompositionLogic.reason(state, mine);
  }
  // Why a whole team chosen at once doesn't meet its needs, or null (a blind draft's submission), in its order like the spread.
  static teamProblem(state, castawayIds, keep){
    const slots = CompositionLogic.slots(state);
    if(!slots) return null;
    const cast = PoolLogic.offered(state).map(c => c.id);
    const picked = [...(keep || [])];
    for(const id of castawayIds){
      if(!CompositionLogic.allowed(state, picked, cast.filter(c => !picked.includes(c))).includes(id)) return CompositionLogic.reason(state, picked);
      picked.push(id);
    }
    return null;
  }
  // A move after the draft (a waiver claim, free agency): dropping `drop` for `add` mustn't leave the team shorter of what it needs,
  // while another free agent would keep it as it was. Null when it's fine.
  static moveProblem(state, playerId, drop, add){
    const slots = CompositionLogic.slots(state);
    if(!slots || !add) return null;
    const mine = Core.ownedCastawayIds(state, playerId);
    const without = mine.filter(id => id !== drop);
    const before = CompositionLogic.match(state, slots, mine).size;
    const after = CompositionLogic.match(state, slots, [...without, add]).size;
    if(after >= before) return null;
    const free = RosterLogic.freeAgents(state).map(c => c.id).filter(id => id !== add);
    if(!free.some(id => CompositionLogic.match(state, slots, [...without, id]).size >= before)) return null;
    const lost = CompositionLogic.short(state, [...without, add]).filter(x => !CompositionLogic.short(state, mine).some(y => y.value === x.value && y.of === x.of && y.n >= x.n));
    const v = (lost[0] || CompositionLogic.short(state, [...without, add])[0] || {}).value;
    return v ? `Your team needs someone from ${v}: replace them with someone from ${v}` : 'That add/drop would leave your team short of what it needs';
  }
}

// ---------- SlotLogic: a lineup's slots (docs/PLAN-cast-properties.md chunk 5: the spec's count.slots) ----------
// "1 QB, 2 RB, 2 WR, 1 TE and a W/R/T", "start one Interior": each slot takes anyone whose `of` property counts as one of its values
// (a FLEX takes several; a flex value, Nonbinary, counts as its others). A lineup is still stored as ids; who fills which slot is a
// matching worked out from them, so nothing about a stored lineup changes. A lineup may be short (late in a season), but never has
// someone no open slot takes. Best ball and the bots take the best legal lineup: players in points order, each kept if the slots can
// still take everyone kept (a matching's greedy, which is the best one). Without the stamp (a copy with no cast properties) or no
// slots, nothing changes.
class SlotLogic {
  static config(state){
    const c = gameOf(state).count;
    return c && typeof c === 'object' && Array.isArray(c.slots) && c.slots.length ? c.slots : null;
  }
  static on(state){ return !!SlotLogic.config(state) && CastPropLogic.has(state); }
  // Each slot n times: { label, of, values }.
  static expanded(state){
    const out = [];
    (SlotLogic.config(state) || []).forEach(x => {
      if(!x || typeof x.of !== 'string' || !Array.isArray(x.values)) return;
      for(let i = 0; i < (x.n >= 1 ? x.n : 0); i++) out.push({ label: x.label || x.values.join('/'), of: x.of, values: x.values });
    });
    return out;
  }
  // Whether a slot takes someone: a value they count as, or (a sport's position) their roster's position group, or another position
  // their league lets them fill (step 2.3, docs/PLAN-sports-ready.md: state.castEligible, stamped per read: baseball's shortstop
  // listed at second base, a two-way player's SP and the pitchers').
  static fits(state, id, slot, asOf){
    return slot.values.some(v => CastPropLogic.matches(state, id, slot.of, v, asOf) || (slot.of === 'position' && SlotLogic.positionFits(state, id, v)));
  }
  static positionFits(state, id, v){
    if(state.statGroups && state.statGroups[id] === v) return true;
    const also = state.castEligible && state.castEligible[id];
    return Array.isArray(also) && also.includes(v);
  }
  // The most of `ids` the slots can take, one each, earlier ids first: { size, owner: slot index -> id }.
  static match(state, ids, slots, asOf){
    const sl = slots || SlotLogic.expanded(state);
    const owner = new Array(sl.length).fill(null);
    const fits = new Map(ids.map(id => [id, sl.map((s, i) => (SlotLogic.fits(state, id, s, asOf) ? i : -1)).filter(i => i >= 0)]));
    const tryId = (id, seen) => {
      for(const i of fits.get(id) || []){
        if(seen.has(i)) continue;
        seen.add(i);
        if(owner[i] === null || tryId(owner[i], seen)){ owner[i] = id; return true; }
      }
      return false;
    };
    let size = 0;
    ids.forEach(id => { if(tryId(id, new Set())) size++; });
    return { size, owner, slots: sl };
  }
  // Who fills which slot: [{ label, id | null }] in the slots' order (a lineup sheet's slots, a matchup's pairs).
  static assignment(state, ids){
    const { owner, slots } = SlotLogic.match(state, ids);
    // Tidied for a reader: an earlier starter in a narrower slot than a later one in a wider (a flex), and same-sized slots in the
    // lineup's order, swapping only where each fits the other's slot (the matching stays whole).
    const rank = id => (id === null ? Infinity : ids.indexOf(id));
    for(let changed = true, guard = 0; changed && guard < 50; guard++){
      changed = false;
      for(let i = 0; i < slots.length; i++) for(let j = 0; j < slots.length; j++){
        if(i === j || owner[i] === null || owner[j] === null) continue;
        const narrower = slots[i].values.length < slots[j].values.length || (slots[i].values.length === slots[j].values.length && i < j);
        if(narrower && rank(owner[j]) < rank(owner[i]) && SlotLogic.fits(state, owner[j], slots[i]) && SlotLogic.fits(state, owner[i], slots[j])){
          [owner[i], owner[j]] = [owner[j], owner[i]];
          changed = true;
        }
      }
    }
    return slots.map((s, i) => ({ label: s.label, of: s.of, values: s.values, id: owner[i] }));
  }
  // "1 QB, 2 RB, 2 WR, 1 TE, 1 W/R/T".
  static summary(state){
    return (SlotLogic.config(state) || []).map(x => `${x.n} ${x.label || x.values.join('/')}`).join(', ');
  }
  // Why a lineup has someone no open slot takes, or null. `asOf`: the lineup's episode (a property as it stood then: chunk 6).
  static problem(state, ids, asOf){
    if(!SlotLogic.on(state) || !ids.length) return null;
    const { size, owner } = SlotLogic.match(state, ids, undefined, asOf);
    if(size === ids.length) return null;
    const left = ids.find(id => !owner.includes(id));
    const c = Core.getCastaway(state, left);
    return `${c ? c.name : 'Someone'} has no open slot: the lineup is ${SlotLogic.summary(state)}`;
  }
  // The best legal lineup of up to `n` from `ranked` (best first): each kept while the slots can take everyone kept.
  static best(state, ranked, n){
    if(!SlotLogic.on(state)) return ranked.slice(0, n);
    const slots = SlotLogic.expanded(state);
    const kept = [];
    for(const id of ranked){
      if(kept.length >= n) break;
      if(SlotLogic.match(state, [...kept, id], slots).size === kept.length + 1) kept.push(id);
    }
    return kept;
  }
  // Step 2.3 (docs/PLAN-sports-ready.md): a computer player's draft keeps its team able to fill every lineup slot. Of `candidates`,
  // only those some slot takes (never an offensive tackle for a lineup of QB, RB, WR, TE, K and DEF: he'd never start), and of
  // those, the ones after whom the slots `mine` can't fill are no more than the picks still to come (`left`, counting this one);
  // while there's room to spare, any of them. None that keep it (a pool short of catchers): all of them, as before.
  static draftKeeps(state, mine, candidates, left){
    if(!SlotLogic.on(state)) return candidates;
    const slots = SlotLogic.expanded(state);
    const starts = candidates.filter(id => slots.some(s => SlotLogic.fits(state, id, s)));
    const pool = starts.length ? starts : candidates;
    const open = ids => slots.length - SlotLogic.match(state, ids, slots).size;
    if(open(mine) < left) return pool;
    const ok = pool.filter(id => open([...mine, id]) <= left - 1);
    return ok.length ? ok : pool;
  }
  // Best ball with slots: the best legal n count (Seq.best's, by the slots).
  static countBest(state, lines, n){
    const order = [...lines].sort((a, b) => b.points - a.points).map(l => l.castawayId);
    const keep = new Set(SlotLogic.best(state, order, n));
    lines.forEach(l => { l.counted = keep.has(l.castawayId); });
    return lines;
  }
}

// ---------- IrLogic: injured reserve (docs/PLAN-sports-ready.md step 2.4: the spec's get.ir) ----------
// A draft's IR places (get.ir: { n, takes, healthy }): someone their roster lists as one of `takes` (their injury now:
// state.castInjuries, stamped per read; the NFL's IR, O or PUP) can sit on IR, outside the roster's count, so their seat has an open
// spot to add someone into (a waiver claim or a free-agency move with no drop: WaiverLogic). Someone on IR never starts and scores
// nothing, in a lineup or a whole team. They stay as long as their seat likes (Yahoo's rule); bringing them back needs room on the
// roster (a drop with it, when it's full). While a seat has someone on IR their roster no longer lists as hurt, `healthy` 'blocks'
// (Yahoo's and ESPN's rule, the default) refuses the seat's adds until it brings them back or drops them; 'stays' lets them sit.
// The moves are their own log (midSeason.ir: { id, playerId, castawayId, on, episode, at, seen?, tx? }), read episode by episode
// as the mid-season log is (a move made after episode k counts from k + 1; an own-pace seat's from after its mark), so a week
// already played keeps whom it fielded, and a viewer's copy takes back the moves past their mark (WaiverLogic.redact). Without
// get.ir nothing here does anything.
class IrLogic {
  static config(state){
    const g = gameOf(state).get;
    return g.by === 'draft' && g.ir && typeof g.ir === 'object' && Number.isInteger(g.ir.n) && g.ir.n >= 1 ? g.ir : null;
  }
  static on(state){ return !!IrLogic.config(state); }
  static places(state){ const c = IrLogic.config(state); return c ? c.n : 0; }
  static moves(state){ return (state.midSeason && Array.isArray(state.midSeason.ir) && state.midSeason.ir) || []; }
  // Whom a seat had on IR after the moves `keep` says count, in order.
  static replay(state, playerId, keep){
    const on = new Set();
    for(const m of IrLogic.moves(state)){
      if(m.playerId !== playerId || !keep(m)) continue;
      if(m.on) on.add(m.castawayId);
      else on.delete(m.castawayId);
    }
    return on;
  }
  // On IR for episode `number`: the moves that count before it (a move logged at k, or at a seat's own mark past it, counts from
  // the episode after; one from before any results stands for every episode, as a move before the game does: Seq.heldAt).
  static onFor(state, playerId, number){
    if(!IrLogic.moves(state).length) return new Set();
    return IrLogic.replay(state, playerId, m => {
      const at = Number.isInteger(m.seen) && Number.isInteger(m.episode) && m.seen > m.episode ? m.seen : m.episode;
      return !Number.isInteger(at) || at < number;
    });
  }
  static onNow(state, playerId){
    if(!IrLogic.moves(state).length) return new Set();
    return IrLogic.replay(state, playerId, () => true);
  }
  // On IR at instant `t` (ms), by the moves' own times: a lineup that locks at each game (letGoAt's).
  static onAt(state, playerId, t){
    if(!IrLogic.moves(state).length) return new Set();
    return IrLogic.replay(state, playerId, m => { const at = Date.parse(m.at); return Number.isFinite(at) && at < t; });
  }
  // Whether someone's roster lists them as the IR takes (their injury now).
  static eligible(state, castawayId){
    const c = IrLogic.config(state);
    const hurt = state.castInjuries && state.castInjuries[castawayId];
    return !!c && !!hurt && Array.isArray(c.takes) && c.takes.includes(hurt.code);
  }
  // Whom a seat has on IR now that their roster no longer lists as it takes. Only on a copy stamped with the rosters' injuries (the
  // server stamps an empty list for a season with nobody hurt: cast-props.ts); a copy without them can't tell, so nobody.
  static healthy(state, playerId){
    if(!IrLogic.on(state) || !state.castInjuries || typeof state.castInjuries !== 'object') return [];
    return [...IrLogic.onNow(state, playerId)].filter(id => !IrLogic.eligible(state, id));
  }
  // Why a seat can't add anyone now (healthy 'blocks', someone healthy on IR), or null.
  static addProblem(state, playerId){
    const c = IrLogic.config(state);
    if(!c || c.healthy === 'stays') return null;
    const back = IrLogic.healthy(state, playerId)[0];
    if(!back) return null;
    const x = Core.getCastaway(state, back);
    return `${x ? x.name : 'Someone on your IR'} is healthy: bring them back from IR, or drop them, before you add anyone`;
  }
  // How many more a seat's roster takes now: the roster's size, less everyone it holds who's still in and not on IR.
  static openSpots(state, playerId){
    if(!IrLogic.on(state)) return 0;
    const ir = IrLogic.onNow(state, playerId);
    const held = state.castaways.filter(c => c.status === 'active' && ownerListOf(c).includes(playerId) && !ir.has(c.id)).length;
    return Math.max(0, rosterSize(state) - held);
  }
  // The episode a move made now first counts in: the one after the latest with results.
  static nextEpisode(state){
    const done = lastCompletedEpisode(state);
    return state.episodes.filter(e => done === null || e.number > done).sort((a, b) => a.number - b.number)[0] || null;
  }
  // Why taking someone out of a seat's lineup now would change a week already under way, or null: in a lineup that locks at each
  // game, they're in it and their game has started today; else the week's lineups have locked and they count in it (its lineup,
  // or a game that counts the whole team).
  static lockedProblem(state, playerId, castawayId, now){
    const ep = IrLogic.nextEpisode(state);
    if(!ep) return null;
    const x = Core.getCastaway(state, castawayId);
    const name = x ? x.name : 'They';
    if(ActiveRosterLogic.eachGame(state, ep)){
      const t = now || Date.now();
      return ActiveRosterLogic.heldLocked(ep, castawayId, t) && ActiveRosterLogic.lineupAt(state, ep, playerId, t).includes(castawayId) ? `${name}'s game has started: move them once the day's over` : null;
    }
    if(!ActiveRosterLogic.isLineupLocked(state, ep.id, now)) return null;
    const whole = !!ActiveRosterLogic.bestOf(state) || StatsLogic.wholeTeam(state);
    return whole || ActiveRosterLogic.lineupFor(state, ep.id, playerId).includes(castawayId) ? `${name} is in a lineup that's locked: move them once its results are in` : null;
  }
  // Why a seat makes no more IR moves, or null: knocked out, or out of the playoffs (lane 6 part 61: Yahoo's "Lock eliminated teams"
  // stops these with the claims: WaiverLogic.doneProblem, the same rule). A result: the route asks a seat behind to see it first.
  static doneProblem(state, playerId){
    if(KnockoutLogic.isOut(state, playerId)) return 'You’re out of this game';
    return MatchupLogic.isOut(state, playerId) ? 'Out of the playoffs: no more roster moves' : null;
  }
  // Why a seat can't put someone on IR now, or null.
  static placeProblem(state, playerId, castawayId, now){
    const c = IrLogic.config(state);
    if(!c) return 'This game has no IR';
    if(!inLeagueRotation(Core.getPlayer(state, playerId))) return 'No such player';
    const done = IrLogic.doneProblem(state, playerId);
    if(done) return done;
    const x = Core.getCastaway(state, castawayId);
    if(!x || !ownerListOf(x).includes(playerId)) return 'They’re not on your roster';
    const ir = IrLogic.onNow(state, playerId);
    if(ir.has(castawayId)) return `${x.name} is already on IR`;
    if(ir.size >= c.n) return `Your IR is full: it holds ${c.n}`;
    if(!IrLogic.eligible(state, castawayId)) return `Only someone listed ${c.takes.join(', ')} can go on IR`;
    return IrLogic.lockedProblem(state, playerId, castawayId, now);
  }
  static place(state, playerId, castawayId, now){
    const why = IrLogic.placeProblem(state, playerId, castawayId, now);
    if(why) return why;
    IrLogic.record(state, playerId, castawayId, true, now);
    return null;
  }
  // Why a seat can't bring someone back from IR now (`dropId`: whom it drops to make room, or none), or null.
  static backProblem(state, playerId, castawayId, dropId, now){
    if(!IrLogic.on(state)) return 'This game has no IR';
    const done = IrLogic.doneProblem(state, playerId);
    if(done) return done;
    const x = Core.getCastaway(state, castawayId);
    const ir = IrLogic.onNow(state, playerId);
    if(!x || !ir.has(castawayId)) return 'They’re not on your IR';
    if(dropId){
      const d = Core.getCastaway(state, dropId);
      if(!d || dropId === castawayId || !ownerListOf(d).includes(playerId)) return 'Drop someone on your roster';
      if(ir.has(dropId)) return IrLogic.openSpots(state, playerId) < 1 ? `${d.name} is on IR too: dropping them makes no room` : null;
      return IrLogic.lockedProblem(state, playerId, dropId, now);
    }
    return IrLogic.openSpots(state, playerId) < 1 ? `Your roster is full: drop someone to bring ${x.name} back` : null;
  }
  static back(state, playerId, castawayId, dropId, now){
    const why = IrLogic.backProblem(state, playerId, castawayId, dropId, now);
    if(why) return why;
    if(dropId) MidSeasonLogic.applyDrop(state, playerId, dropId, { via: 'ir', at: new Date(now || Date.now()).toISOString() });
    IrLogic.record(state, playerId, castawayId, false, now);
    return null;
  }
  // Why a seat can't drop someone now (to free a spot, or someone healthy on IR it doesn't want back), or null. Only in a game with
  // IR: elsewhere a drop is always half of a move.
  static dropProblem(state, playerId, castawayId, now){
    if(!IrLogic.on(state)) return 'This game has no IR';
    if(!inLeagueRotation(Core.getPlayer(state, playerId))) return 'No such player';
    const done = IrLogic.doneProblem(state, playerId);
    if(done) return done;
    const x = Core.getCastaway(state, castawayId);
    if(!x || !ownerListOf(x).includes(playerId)) return 'They’re not on your roster';
    return IrLogic.onNow(state, playerId).has(castawayId) ? null : IrLogic.lockedProblem(state, playerId, castawayId, now);
  }
  static drop(state, playerId, castawayId, now){
    const why = IrLogic.dropProblem(state, playerId, castawayId, now);
    if(why) return why;
    MidSeasonLogic.applyDrop(state, playerId, castawayId, { via: 'ir', at: new Date(now || Date.now()).toISOString() });
    return null;
  }
  // A move dropped someone a seat had on IR: they leave it with the move (and come back with it, when it's taken back: revert).
  static leave(state, playerId, castawayId, tx){
    if(!IrLogic.moves(state).length || !IrLogic.onNow(state, playerId).has(castawayId)) return;
    const m = { id: Core.uid('ir'), playerId, castawayId, on: false, episode: tx.episode, at: tx.at, tx: tx.id };
    if(Number.isInteger(tx.seen)) m.seen = tx.seen;
    state.midSeason.ir.push(m);
  }
  // One move, stamped as the mid-season log stamps its own (MidSeasonLogic.log: its episode, and a seat's own mark past it).
  static record(state, playerId, castawayId, on, now){
    if(!state.midSeason) state.midSeason = {};
    const m = { id: Core.uid('ir'), playerId, castawayId, on, episode: lastCompletedEpisode(state), at: new Date(now || Date.now()).toISOString() };
    const mover = Core.getPlayer(state, playerId);
    const mark = mover && mover.lateJoin && Number.isInteger(mover.lateJoin.seenThrough) ? mover.lateJoin.seenThrough : null;
    if(Number.isInteger(m.episode) && mark !== null && mark > m.episode) m.seen = mark;
    (state.midSeason.ir = state.midSeason.ir || []).push(m);
    return m;
  }
}

// ---------- DrawLogic + DrawDraftStrategy: names out of a hat (A10 part 3: the spec's get.order 'draw') ----------
// Nobody picks: when the draft starts (the Commissioner's Start, or its scheduled time, drawn at the next write or read of the
// league), every seat in the rotation is dealt `each` at random. The draw is seeded and recorded (state.draw: its seed, when,
// the order it dealt in, who it came up short for), and who draws whom is a pure function of the seed and the league as it was
// (outcome), so the same seed deals the same teams, and every read after reads them from ownership. Exclusive: one hat for
// everyone, nobody shares, and a team the hat runs out on is short (the fallback: carry on with what's left; the
// exclusive-or-shared count refuses such a game where it knows the couch); shared: each seat's own hat, the whole cast still
// in. A spread draw (get.across) takes from each hat the first that keeps the team spread, and one with a salary cap (part 3b)
// the first that keeps it within the cap (BudgetLogic: with nobody who does, the next in the hat). Someone who joins after the draw
// joins as after any finished draft (inactive until whoever runs it adds them, or a late joiner).
class DrawLogic {
  static on(state){ const g = gameOf(state).get; return g.by === 'draft' && g.order === 'draw'; }
  static drawn(state){ return !!(state.draw && state.draw.at); }
  // Who draws whom from `seed`, changing nothing: { order: the seats in the order they're dealt to, teams: { playerId:
  // [castawayId] } in the order drawn, short: seats dealt fewer than `each` }.
  static outcome(state, seed, priced){
    const each = rosterSize(state);
    const shared = gameOf(state).get.own === 'shared';
    // A10 part 4: each team starts with its keepers, and nobody else draws someone kept in an exclusive draw.
    const aside = ownersAside(state);
    const kept = new Set((state.castaways || []).filter(c => leagueOwnersOf(state, c, aside).length).map(c => c.id));
    const shuffled = (ids, key) => [...ids].sort((a, b) => hashUnit(`${seed}|${key}|${a}`) - hashUnit(`${seed}|${key}|${b}`) || (a < b ? -1 : a > b ? 1 : 0));
    // The seats in the rotation, in the order the seed deals to (whatever order the league lists them in).
    const order = shuffled((state.players || []).filter(inLeagueRotation).map(p => p.id), 'seat');
    // G3 part 3b: the hat holds only those in the game's pool (PoolLogic).
    const cast = PoolLogic.offered(state).map(c => c.id).sort();
    const g = SpreadLogic.groupsNow(state);
    // `priced`: a salary cap's prices when the caller read them already (draw records them in the log).
    const prices = priced !== undefined ? priced : BudgetLogic.cap(state) === null ? null : PriceLogic.prices(state);
    const teams = Object.fromEntries(order.map(id => [id, KeeperLogic.keptIds(state, id)]));
    const dealt = Object.fromEntries(order.map(id => [id, []]));
    const common = shared ? null : shuffled(cast.filter(id => !kept.has(id)), 'hat');
    const hats = shared ? Object.fromEntries(order.map(id => [id, shuffled(cast, id)])) : null;
    for(let round = 0; round < each; round++){
      order.forEach(pid => {
        if(teams[pid].length >= each) return;
        const left = shared ? hats[pid].filter(id => !teams[pid].includes(id)) : common;
        if(!left.length) return;
        const take = draftFits(state, teams[pid], left, g, prices || undefined)[0];
        teams[pid].push(take);
        dealt[pid].push(take);
        if(!shared) common.splice(common.indexOf(take), 1);
      });
    }
    return { order, teams, dealt, short: order.filter(id => teams[id].length < each) };
  }
  // Draws, once: ownership as the outcome deals it, each a line in the draft's log in the order dealt (drawn: true), and the
  // draw's order as the draft's (the waivers' priority reads it). `seed`: the draw's own (a fresh one when left out).
  static draw(state, seed){
    // A10 part 4: keepers lock before the draw deals the rest.
    KeeperLogic.settle(state);
    if(!DrawLogic.ready(state)) return false;
    const s = seed || Core.uid('draw');
    // Who's in the hat, and what they cost: as the game's start has them (GhostLogic.draftCast).
    const on = GhostLogic.draftCast(state);
    // A10 part 3c: under a salary cap each one's price goes in the log, as a snake pick's does (a stock market's cash reads it).
    const prices = BudgetLogic.cap(state) === null ? null : PriceLogic.prices(on);
    const out = DrawLogic.outcome(on, s, prices);
    const shared = gameOf(state).get.own === 'shared';
    const at = new Date().toISOString();
    if(!Array.isArray(state.draftLog)) state.draftLog = [];
    let n = 0;
    for(let round = 0; round < rosterSize(state); round++){
      out.order.forEach(pid => {
        const cid = out.dealt[pid][round];
        if(!cid) return;
        if(shared) Core.addOwner(state, cid, pid);
        else Core.setOwner(state, cid, pid);
        Core.getCastaway(state, cid).acquiredVia = 'draft';
        state.draftLog.push(prices ? { n: ++n, playerId: pid, castawayId: cid, at, drawn: true, price: prices.get(cid) || 0 } : { n: ++n, playerId: pid, castawayId: cid, at, drawn: true });
      });
    }
    state.draftPicksMade = n;
    state.draftOrder = [...out.order, ...(state.draftOrder || []).filter(id => !out.order.includes(id))];
    state.draw = { seed: s, at, order: out.order, short: out.short };
    stampDraftTurn(state, true);
    return true;
  }
  // A draw that can deal: not drawn, a cast and someone to deal to, and nobody on a team yet (a league whose teams were made
  // another way before it became a draw keeps them: it's never dealt over).
  static ready(state){
    // A12 part 1: never before a draft that opens at its game's start has opened (DraftLogic.waits).
    return DrawLogic.on(state) && !DrawLogic.drawn(state) && !state.draftPicksMade && !DraftLogic.waits(state)
      && (state.players || []).some(inLeagueRotation) && !KeeperLogic.draftedAny(state)
      && (GhostLogic.draftCast(state).castaways || []).some(c => c.status === 'active');
  }
  // A draw that's started, by its scheduled time or the Commissioner's Start (one that couldn't deal then: nobody in the
  // rotation yet), and can deal now.
  static due(state){
    return (!!state.draftForceStarted || draftTimeCame(state)) && DrawLogic.ready(state);
  }
  // Every write to a league (withLeagueLock) and every read that finds it due (readyLeague) draws it: nobody has to start it.
  static settle(state){ return DrawLogic.due(state) ? DrawLogic.draw(state) : false; }
  // A11 part 5c: whether a late joiner is dealt their team (GhostLogic.begin): a draw that has dealt (before it, they're in it).
  static dealsLate(state){ return DrawLogic.on(state) && DrawLogic.drawn(state); }
  // A late joiner's team out of a hat (A10 part 3's item 7, as recommended): as many as the draft deals each, from who was still in
  // before their start (GhostLogic.draftPool: owned or not for a late joiner playing their own season; `freeAgents`, nobody's for
  // someone let straight into an exclusive game), shuffled by the draw's own seed and their seat, so the same join deals the same
  // team; a shared draw's own hat, an exclusive one what's left. A spread (get.across) and a salary cap (at the prices as of their
  // start) take the first that keeps the team within them, as the draw did. Short when fewer are left.
  static lateDeal(state, playerId, start, freeAgents){
    const seed = (state.draw && state.draw.seed) || 'draw';
    const pool = GhostLogic.draftPool(state, start, !!freeAgents)
      .sort((a, b) => hashUnit(`${seed}|late|${playerId}|${a}`) - hashUnit(`${seed}|late|${playerId}|${b}`) || (a < b ? -1 : a > b ? 1 : 0));
    const then = SpoilerLogic.viewThrough(state, Math.max(0, start - 1));
    const prices = BudgetLogic.cap(state) === null ? undefined : PriceLogic.prices(then);
    const g = SpreadLogic.groupsNow(then);
    const team = [];
    const each = GhostLogic.teamSize(state);
    while(team.length < each){
      const left = pool.filter(id => !team.includes(id));
      if(!left.length) break;
      team.push(draftFits(then, team, left, g, prices)[0]);
    }
    return team;
  }
}

// The same static shape as the other draft strategies. Nothing to pick or take back: the draw deals the teams.
class DrawDraftStrategy {
  static syncOrder(state){ SnakeDraftStrategy.syncOrder(state); }
  // null until the draw (someone joining then is in it, as before a blind reveal), complete after it.
  static currentTurn(state){ return DrawLogic.drawn(state) ? { isComplete: true } : null; }
  static isStarted(state){ return DrawLogic.drawn(state) || !!state.draftForceStarted || draftTimeCame(state); }
  static forceStart(state){ state.draftForceStarted = true; stampDraftTurn(state, true); DrawLogic.draw(state); }
  static reorder(){ /* the draw decides the order */ }
  static move(){ /* the draw decides the order */ }
  static pick(){ /* nobody picks: the draw deals */ }
  static undo(){ /* a draw isn't taken back pick by pick */ }
}

// ---------- PriceLogic, BudgetLogic, AuctionLogic: a draft's prices (A10 part 3b: the spec's get.budget) ----------
// "Auction draft: everyone gets $100 to bid on castaways", "Salary cap: couples cost more the better they're doing"
// (docs/PLAN-start-a-game-gpt.md step A10 part 3b). What a castaway costs comes from data, never a person's word: in an auction,
// the bids (AuctionLogic: sealed, settled at once, the highest first, ties by a seed); in a salary cap, each castaway's points
// so far by the game's own rules (PriceLogic: where they stand, the best at the highest price and the last at the lowest, and
// before anyone's scored everyone the same), which move with every episode's results. A cap (BudgetLogic) holds a team's prices
// together to the budget when it's drafted and whenever it changes after (waivers, free agency, a replacement filled for them);
// its fallbacks, from the start: the cap never blocks a draft (with nobody left who fits, anyone can be taken), and a team that
// went over as its prices moved keeps its team, though a change can't take it further over.
class PriceLogic {
  static config(state){ return Spec.budgetParts(gameOf(state)); }
  // A salary cap: a budget beside any draft but an auction, its prices from the data.
  static capOn(state){ const b = PriceLogic.config(state); return !!b && !b.auction; }
  // Each castaway's points so far by the game's own rules: the moments recorded for them in every episode with results through
  // `through` (the whole season's, not only the game's span: how they're doing), at the game's points for each.
  static points(state, through){
    const out = new Map((state.castaways || []).map(c => [c.id, 0]));
    (state.episodes || []).forEach(ep => {
      if(ep.resultsHidden || !EpisodeLogic.hasResults(ep) || (through != null && ep.number > through)) return;
      ActiveRosterLogic.episodeEvents(state, ep).forEach(ev => {
        if(out.has(ev.castawayId)) out.set(ev.castawayId, out.get(ev.castawayId) + ActiveRosterLogic.eventPoints(state, ev, ep.number));
      });
    });
    out.forEach((v, k) => out.set(k, roundPoints(v)));
    return out;
  }
  // The latest episode with results (0: none yet).
  static latest(state){
    return (state.episodes || []).filter(ep => !ep.resultsHidden && EpisodeLogic.hasResults(ep)).reduce((n, ep) => Math.max(n, ep.number), 0);
  }
  // A salary cap's prices as of episode `through` (the latest with results when left out), as { castawayId -> price }: those still
  // in then by their points so far, the best at the highest price and the last at the lowest, evenly between, ties sharing the
  // middle of their places (before anyone's scored everyone costs the middle), whole numbers; someone gone home by then by the
  // cap's gone rule (nothing, or what they cost going into the episode they went home in). Empty without a cap.
  static prices(state, through){
    const b = PriceLogic.config(state);
    // A10 part 3c: an auction that trades (a stock market) prices from the data after its bids, as a cap does.
    if(!b || (b.auction && !b.trade)) return new Map();
    const at = through == null ? PriceLogic.latest(state) : through;
    const stints = StintLogic.at(state);
    const standings = new Map();
    const standing = (n) => {
      if(standings.has(n)) return standings.get(n);
      const pts = PriceLogic.points(state, n);
      // (Nobody who hadn't come in by then, unless a team has them: they'd move everybody's place, in a copy that hasn't got to them.)
      const later = ComeInLogic.later(state, n);
      const inThen = (state.castaways || []).filter(c => !stints.gone(c, n) && !(later.has(c.id) && !ownerListOf(c).length));
      const sorted = [...inThen].sort((x, y) => pts.get(y.id) - pts.get(x.id) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
      const k = sorted.length;
      const out = new Map();
      for(let i = 0; i < k;){
        let j = i;
        while(j + 1 < k && pts.get(sorted[j + 1].id) === pts.get(sorted[i].id)) j++;
        const place = (i + j) / 2;
        const price = k <= 1 ? b.ceiling : Math.round(b.floor + (b.ceiling - b.floor) * (k - 1 - place) / (k - 1));
        for(let x = i; x <= j; x++) out.set(sorted[x].id, price);
        i = j + 1;
      }
      standings.set(n, out);
      return out;
    };
    const now = new Map(standing(at));
    (state.castaways || []).forEach(c => {
      if(now.has(c.id)) return;
      const out = stints.exit(c, at), e = out ? out.episode : 0;
      now.set(c.id, b.gone === 'last' && e > 0 ? (standing(e - 1).get(c.id) ?? b.floor) : 0);
    });
    return now;
  }
}

class BudgetLogic {
  // A salary cap's budget, or null (no cap: an auction's budget is spent in the auction). A stock market drafted under a cap (A10
  // part 3c) has one at its draft too: a team costs no more than the budget it starts with.
  static cap(state){ return PriceLogic.capOn(state) ? PriceLogic.config(state).total : null; }
  // Whether a change to a team is checked against prices: a salary cap's, or a stock market's cash (part 3c).
  static priced(state){ return BudgetLogic.cap(state) !== null || MarketLogic.on(state); }
  static cost(ids, prices){ return Seq.sum(ids.map(id => prices.get(id) || 0)); }
  // `candidates` (castaway ids that could be taken now) that keep a team with `picked` within the cap, with room left to fill its
  // other places at the cheapest of the rest, in their order: all of them without a cap, or when none does (the cap never blocks
  // a draft: the team goes over, and its changes after can't take it further over).
  // `pool`: everyone who could fill the team's other places (`candidates` when left out; the spread can narrow the next pick's
  // candidates, not who fills the places after it).
  static allowed(state, picked, candidates, prices, pool){
    const cap = BudgetLogic.cap(state);
    if(cap === null) return candidates.slice();
    const p = prices || PriceLogic.prices(state);
    if(PaidLogic.on(state)){
      const now = BudgetLogic.paidTeam(state, picked, [...picked, ...(pool || candidates), ...candidates], p);
      const can = now ? candidates.filter(id => Cap.can(Cap.shop(now), id)) : [];
      return can.length ? can : candidates.slice();
    }
    const ok = candidates.filter(id => BudgetLogic.least(state, picked, id, pool || candidates, p) <= cap);
    return ok.length ? ok : candidates.slice();
  }
  // Where what was paid holds (PaidLogic): `ids` bought one after the other from `pool`, as a first team is, or null when one of them can't be.
  static paidTeam(state, ids, pool, prices){
    const from = new Set(pool), at = { prices: new Map([...prices].filter(([id]) => from.has(id)).sort((a, b) => b[1] - a[1])), total: BudgetLogic.cap(state), team: [], since: [] };
    at.places = Math.min(rosterSize(state), at.prices.size);
    const team = Cap.bought(at, ids) || Cap.bought(at, [...ids].sort((a, b) => (prices.get(b) || 0) - (prices.get(a) || 0)));
    return team && { ...at, team };
  }
  // The least a team with `picked` costs once it takes `id`: its prices, and the cheapest of the rest of `pool` for each place
  // still to fill.
  static least(state, picked, id, pool, prices){
    const left = rosterSize(state) - picked.length - 1;
    const rest = pool.filter(c => c !== id && !picked.includes(c)).map(c => prices.get(c) || 0).sort((a, b) => a - b).slice(0, Math.max(0, left));
    return roundPoints(BudgetLogic.cost(picked, prices) + (prices.get(id) || 0) + rest.reduce((n, v) => n + v, 0));
  }
  static reason(state, cost, more){
    return `Your team would cost ${more ? 'at least ' : ''}${cost}${more ? `, with ${more} more to pick at the cheapest` : ''}: the cap is ${BudgetLogic.cap(state)}`;
  }
  // Why a turn-based pick takes a team past the cap, or null: refused only while someone else who keeps the team spread (the
  // spread's own check comes first) would keep it within, with room for the rest of the team at the cheapest.
  static pickProblem(state, playerId, castawayId, p){
    if(BudgetLogic.cap(state) === null) return null;
    const free = RosterLogic.freeAgents(state).map(c => c.id);
    if(!free.includes(castawayId)) return null;
    const mine = Core.ownedCastawayIds(state, playerId);
    const prices = p || PriceLogic.prices(state);
    const spread = SpreadLogic.allowed(state, mine, free);
    if(!spread.includes(castawayId) || BudgetLogic.allowed(state, mine, spread, prices, free).includes(castawayId)) return null;
    return BudgetLogic.reason(state, BudgetLogic.least(state, mine, castawayId, free, prices), Math.max(0, rosterSize(state) - mine.length - 1));
  }
  // Why a whole team chosen at once (a blind draft's) costs more than the cap, or null; never when even the cheapest team (kept
  // spread) would (the cap never blocks a draft).
  // A10 part 4: `keep`, the seat's keepers, already on the team (and counted against the cap). A11 part 5c: `pool`, who the team could
  // be made of (a late joiner's: GhostLogic.draftPool), the cheapest team counted from them (every castaway still in when left out).
  static teamProblem(state, castawayIds, keep, pool){
    const cap = BudgetLogic.cap(state);
    if(cap === null) return null;
    const prices = PriceLogic.prices(state);
    const mine = keep || [];
    const cost = BudgetLogic.cost([...mine, ...castawayIds], prices);
    if(PaidLogic.on(state)) return BudgetLogic.paidTeam(state, castawayIds, Array.isArray(pool) ? pool : PoolLogic.offered(state).map(c => c.id), prices) ? null : `That team costs $${cost}, and you have $${cap}`;
    if(cost <= cap) return null;
    const g = SpreadLogic.groupsNow(state);
    const from = Array.isArray(pool) ? new Set(pool) : null;
    const cheap = PoolLogic.offered(state).filter(c => !mine.includes(c.id) && (!from || from.has(c.id))).map(c => c.id).sort((x, y) => (prices.get(x) || 0) - (prices.get(y) || 0));
    const team = [...mine];
    while(team.length < rosterSize(state)){
      const next = SpreadLogic.allowed(state, team, cheap.filter(id => !team.includes(id)), g)[0];
      if(!next) break;
      team.push(next);
    }
    return BudgetLogic.cost(team, prices) > cap ? null : BudgetLogic.reason(state, cost);
  }
  // Why a change to a team after the draft (a waiver claim's pair, free agency, a replacement filled for them: drop `dropId`, add
  // `addId`) takes it past the cap at today's prices, or null: within the cap, or no further over than it is (a team that went
  // over as its prices moved keeps its team; a change can't take it further over).
  static moveProblem(state, playerId, dropId, addId, prices){
    // A10 part 3c: a stock market's moves are bought with cash, not held to a cap.
    if(MarketLogic.on(state)) return MarketLogic.moveProblem(state, playerId, dropId, addId, prices);
    // Nor is one where what was paid holds: today's price, out of what's left with theirs back.
    if(PaidLogic.on(state)){
      const seat = PaidLogic.seat(state, playerId, PaidLogic.turn(state, playerId));
      return seat ? PaidLogic.buy(state, { ...seat, team: seat.team.filter(h => h.id !== dropId) }, addId).error || null : null;
    }
    const cap = BudgetLogic.cap(state);
    if(cap === null) return null;
    const p = prices || PriceLogic.prices(state);
    const team = Core.ownedCastawayIds(state, playerId);
    const before = BudgetLogic.cost(team, p);
    const after = roundPoints(before - (dropId && team.includes(dropId) ? (p.get(dropId) || 0) : 0) + (p.get(addId) || 0));
    if(after <= cap || after <= before) return null;
    // A replacement for someone gone home is never refused when nobody they could take is cheaper: the cap never leaves a place
    // empty (the same one autoPick would fill it with).
    const drop = dropId ? Core.getCastaway(state, dropId) : null;
    if(!drop || drop.status !== 'active'){
      const cheapest = Math.min(...MidSeasonLogic.availableFor(state, playerId, 'replace').map(c => p.get(c.id) || 0));
      if((p.get(addId) || 0) <= cheapest) return null;
    }
    const c = Core.getCastaway(state, addId);
    return `${c ? c.name : 'They'} cost${c ? 's' : ''} ${p.get(addId) || 0}: your team would cost ${after}, and the cap is ${cap}`;
  }
}

// ---------- MarketLogic: buying and selling each week (A10 part 3c: the spec's get.budget.trade, a stock market) ----------
// "Stock market: buy and sell castaways each week" (docs/PLAN-start-a-game-gpt.md step A10 part 3c), on part 3b's prices: each
// castaway's price is where they stand on points so far by the game's own rules (PriceLogic), moving with every episode's results.
// Everyone starts with the budget and buys a team at the draft (a salary cap's draft, within the budget, or an auction's bids);
// after it they trade in the waiver weeks (open after an episode's results until the next airs, closed while one is on): a
// trade is one of the waivers' moves (a swap sells someone still in, a replacement someone gone home), selling at today's price
// and buying at theirs, each paying the trade's fee; how often trading opens and how many trades a week are the waiver windows'.
// Cash is never stored: it's a ledger worked out from the logs, the budget (or nothing, when what the draft left is lost) less
// what the draft's log recorded each castaway at, plus what each move's log entry recorded it sold for, less what it paid and its
// fee. So Undo last waiver run and the spoiler views take it back with the move. Its fallbacks, from the start: nobody spends
// more than they have (a move that would take cash below nothing, or lower when it's already below, is refused, and a
// replacement nobody can afford isn't filled: they hold who they have); someone who doesn't trade keeps what they have; someone
// gone home sells for nothing or their last price (the budget's gone); whether two can hold the same castaway is the draft's
// ownership. Worth (rank 'worth') is cash plus the team at today's prices.
class MarketLogic {
  static config(state){ const b = PriceLogic.config(state); return b && b.trade ? b : null; }
  static on(state){ return Spec.marketOf(gameOf(state)); }
  // What a player paid at the draft: the prices its log recorded (a snake's picks and a draw's under a cap, an auction's bids),
  // and a blind draft's, recorded at its reveal (it has no log).
  static draftPaid(state, playerId){
    // A10 part 4: and what its keepers cost, where they cost their price. A11 part 5c: and what a late joiner's team cost them, or
    // castaways given to a seat after the draft (player.joinPaid: GhostLogic.begin, RosterLogic.activatePlayer).
    const pl = Core.getPlayer(state, playerId);
    let n = KeeperLogic.paid(state, playerId) + (pl && typeof pl.joinPaid === 'number' ? pl.joinPaid : 0);
    (state.draftLog || []).forEach(e => { if(e.playerId === playerId && typeof e.price === 'number') n += e.price; });
    const paid = state.blindDraft && state.blindDraft.paid;
    if(paid && typeof paid[playerId] === 'number') n += paid[playerId];
    return roundPoints(n);
  }
  // A player's cash: the budget less what the draft cost (nothing, when the draft's money left over is lost), and every move's
  // sale less what it bought and its fee. Null without a market.
  static cash(state, playerId){
    const all = MarketLogic.cashAll(state, [playerId]);
    return all ? all.get(playerId) : null;
  }
  // Everyone's cash (`playerIds`, every seat when left out) in one pass over the logs, as { playerId -> cash }, or null.
  static cashAll(state, playerIds){
    const b = MarketLogic.config(state);
    if(!b) return null;
    const kept = b.left !== 'lost';
    const out = new Map((playerIds || (state.players || []).map(p => p.id)).map(id => [id, kept ? b.total : 0]));
    // What the draft cost each (draftPaid: its log, a blind draft's, keepers and, A11 part 5c, a team given after it).
    if(kept) out.forEach((n, id) => out.set(id, n - MarketLogic.draftPaid(state, id)));
    ((state.midSeason && state.midSeason.log) || []).forEach(tx => {
      if(out.has(tx.playerId)) out.set(tx.playerId, out.get(tx.playerId) + (tx.sold || 0) - (tx.paid || 0) - (tx.fee || 0));
    });
    out.forEach((n, id) => out.set(id, roundPoints(n)));
    return out;
  }
  // What a move sells and buys at, at today's prices (`prices`: read once a pass), and its fee: what its log entry records.
  static terms(state, dropId, addId, prices){
    const b = MarketLogic.config(state);
    const p = prices || PriceLogic.prices(state);
    const out = { sold: dropId ? (p.get(dropId) || 0) : 0, paid: p.get(addId) || 0 };
    if(b && b.trade.fee) out.fee = b.trade.fee;
    return out;
  }
  // Why a player can't make a move (sell `dropId`, buy `addId`), or null: what they'd have after it is nothing or more, or no
  // less than they have now (cash below nothing, only ever from a draft that went over or a result corrected after a move, can't
  // go lower).
  static moveProblem(state, playerId, dropId, addId, prices){
    const drop = dropId ? Core.getCastaway(state, dropId) : null;
    const t = MarketLogic.terms(state, drop && ownerListOf(drop).includes(playerId) ? dropId : null, addId, prices);
    const before = MarketLogic.cash(state, playerId);
    const after = roundPoints(before + t.sold - t.paid - (t.fee || 0));
    if(after >= 0 || after >= before) return null;
    const c = Core.getCastaway(state, addId);
    return `${c ? c.name : 'They'} cost${c ? 's' : ''} ${t.paid}${t.fee ? `, and a trade ${t.fee}` : ''}: you'd have ${roundPoints(before + t.sold)} to spend`;
  }
  // Cash plus the team at today's prices (someone gone home by the budget's gone rule). `prices` and `cash`, when read once a pass.
  static worth(state, playerId, prices, cash){
    const p = prices || PriceLogic.prices(state);
    return Seq.add(cash == null ? MarketLogic.cash(state, playerId) : cash, BudgetLogic.cost(Core.ownedCastawayIds(state, playerId), p));
  }
  // The market as it stands, for the screens and the checks: { prices: { castawayId: price }, cash and worth: { playerId: n } },
  // or null without one. On a viewer's copy (GhostLogic.viewFor) it's as of their mark.
  static view(state){
    if(!MarketLogic.on(state)) return null;
    const prices = PriceLogic.prices(state);
    const ids = (state.players || []).filter(p => !isGhost(p)).map(p => p.id);
    const cash = MarketLogic.cashAll(state, ids);
    return {
      prices: Object.fromEntries(prices),
      cash: Object.fromEntries(cash),
      worth: Object.fromEntries(ids.map(id => [id, MarketLogic.worth(state, id, prices, cash.get(id))])),
    };
  }
}

// ---------- PaidLogic: what you paid is what they cost (the spec's get.budget.holds 'paid': docs/design-round/salary-cap-spec.md) ----------
// "Three people for $100. Change one each episode." (the user, 2026-12-31). A cap at today's prices made somebody with a good team pay for it: whoever did well got
// dearer, and a team nobody had touched was over. Here what was paid is what somebody costs their seat for as long as they're on its team, and it comes back whole
// when they're changed or go home; anybody new costs today's price (PriceLogic's), and never more than there is, so there's always somebody for every place. Money
// never grows, is never owed and is never a score. However many of a team go at once every place is filled again, and the change is besides. An empty place is filled as
// the episode starts, the dearest that fits. The sums are cap.js's.
//
// One mechanism for every team, its first too: nobody drafts. A seat's first team is what it does in the turn before its first episode (`first`: nobody in it was
// there before, so anybody can go again, and nothing's logged), and every turn after that is a move in midSeason.log as any replacement or swap is (AsYouGoLogic), so
// scores, history and the spoiler views read it as they read those:
//   player.paidFor             { castawayId: price } its first team; player.paidAuto, whoever of them it didn't pick itself
//   midSeason.log's `paid`     what each one since cost it. `trade` with nobody added: somebody taken out, and nobody in for them yet
//   midSeason.backs[seat]      { after, of, was: [the team before each thing it's done this turn] }, for its Back; `thought`, a computer player's: what it chose from
// What somebody does in a turn is theirs alone till that episode starts for whoever's looking (hide), so a first team can be in the state from the moment it's picked.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const Cap = require('./cap.js');
class PaidLogic {
  static config(state){ const b = PriceLogic.config(state); return b && b.holds === 'paid' ? b : null; }
  static on(state){ return PaidLogic.config(state) !== null; }
  static playing(p){ return !!p && !p.disabled && p.active !== false; }
  /** How many of theirs each seat can change after an episode (whoever goes home is besides). */
  static changes(state){ const s = AsYouGoLogic.swaps(state); return s ? Math.min(s.of, rosterSize(state)) : 0; }
  /** What everybody a team could have costs as episode `after` ended, the dearest first. (All of them the same, before anybody's done anything: in the seat's own
   *  order, or everybody who leaves it to the app would be given the same team.) */
  static prices(view, playerId, after){
    const inPool = PoolLogic.test(view), all = PriceLogic.prices(view, after);
    const l = [...all].filter(([id]) => { const c = Core.getCastaway(view, id); return !!c && c.status === 'active' && inPool(c); });
    if(new Set(l.map(x => x[1])).size > 1) return new Map(l);
    return new Map(l.sort((a, b) => hashUnit(`${playerId}|${a[0]}`) - hashUnit(`${playerId}|${b[0]}`) || (a[0] < b[0] ? -1 : 1)));
  }
  // A seat as it stands in the turn after `after`, read from its own copy (`view`: GhostLogic.viewFor at `after`), or null before it's known where it starts:
  // { after, first, total, places, prices, since: who the last episode left it with, team: who it has now, gone: the places that emptied, `each` filled by (in) or
  //   not, and what they'd cost it, left: whoever's been taken out with nobody in for them yet, changes: how many it can still change }. Somebody on a team:
  //   { id, paid, and, came in this turn, fresh, via, at, by, tx }.
  static seat(view, playerId, after){
    const b = PaidLogic.config(view), start = GhostLogic.startFor(view, playerId), p = Core.getPlayer(view, playerId);
    if(!b || !p || start === null) return null;
    const isIn = id => (Core.getCastaway(view, id) || {}).status === 'active';
    const prices = PaidLogic.prices(view, playerId, after), places = Math.min(rosterSize(view), prices.size), first = after < start;
    const owned = Core.ownedCastawayIds(view, playerId), at = { after, first, total: b.total, places, prices };
    const paidOf = (id, log) => {
      const tx = [...log].reverse().find(x => x.addedCastawayId === id);
      const n = tx ? tx.paid : (p.paidFor || {})[id];
      return typeof n === 'number' ? n : prices.get(id) || 0;
    };
    if(first){
      const order = p.teamOrder || [], auto = new Set(p.paidAuto || []);
      const team = owned.filter(isIn).sort((a, c) => order.indexOf(a) - order.indexOf(c)).map(id => ({ id, paid: paidOf(id, []), fresh: true, ...(auto.has(id) ? { via: 'auto' } : {}) }));
      return { ...at, since: [], team, gone: [], left: [], changes: 0 };
    }
    const log = ((view.midSeason && view.midSeason.log) || []).filter(tx => tx.playerId === playerId && Number.isInteger(tx.episode));
    const then = log.filter(tx => tx.episode < after), now = log.filter(tx => tx.episode === after);
    const order = [...(p.teamOrder || []), ...then.map(tx => tx.addedCastawayId)];
    const held = [...Seq.heldAt(owned, log, playerId, after)].sort((a, c) => order.lastIndexOf(a) - order.lastIndexOf(c));
    const since = held.filter(isIn).map(id => ({ id, paid: paidOf(id, then) }));
    const outs = new Set(now.map(tx => tx.droppedCastawayId)), came = now.filter(tx => tx.addedCastawayId);
    const team = [...since.filter(h => !outs.has(h.id)), ...came.map(tx => ({ id: tx.addedCastawayId, paid: typeof tx.paid === 'number' ? tx.paid : prices.get(tx.addedCastawayId) || 0, fresh: true, via: tx.via, at: tx.at, ...(tx.by ? { by: tx.by } : {}), tx: tx.id }))];
    // The places the ones who went left, whoever went first first. (Fewer than the team's size still in: no place for the rest of them.)
    const stints = StintLogic.at(view), emptied = Math.max(0, places - since.length);
    const went = held.filter(id => !isIn(id)).map(id => ({ id, out: stints.exit(Core.getCastaway(view, id), after) || { episode: 0 }, place: stints.place(Core.getCastaway(view, id), after) || 0 }))
      .sort((a, c) => a.out.episode - c.out.episode || a.place - c.place).map(x => x.id);
    const gone = (emptied ? went.slice(-emptied) : []).map(id => ({ id, paid: paidOf(id, then), in: (came.find(tx => tx.droppedCastawayId === id) || {}).addedCastawayId || null }));
    const s = AsYouGoLogic.swapsAt(view, after);
    const before = s ? then.filter(tx => tx.type === 'trade' && tx.droppedCastawayId && tx.episode > after - s.every).length : 0;
    // (Whoever came in is in for somebody who went home first, whichever way round it was tapped.)
    const left = since.filter(h => outs.has(h.id)).slice(Math.max(0, came.length - gone.length)).map(h => h.id);
    return { ...at, since, team, gone, left, changes: s ? Math.max(0, s.of - before - since.filter(h => outs.has(h.id)).length) : 0 };
  }
  /** seat, of the league as it stands. */
  static at(state, playerId, after){ return PaidLogic.seat(GhostLogic.viewFor(state, playerId, after), playerId, after); }
  /** The turn a seat's own copy is in: after the last episode in it, or before its first. */
  static turn(view, playerId){ const start = GhostLogic.startFor(view, playerId); return start === null ? 0 : Math.max(start - 1, PriceLogic.latest(view)); }
  /** { money, need, offer: what anybody new costs it }. */
  static shop(seat){ return Cap.shop(seat); }
  static canBuy(seat, id){ return Cap.can(Cap.shop(seat), id); }
  /** Somebody who came in this turn, any time; and one of whoever it had, while it has a change left and there's anybody else to have. */
  static canTakeOut(seat, id){
    const h = seat.team.find(x => x.id === id);
    if(!h) return false;
    if(h.fresh) return true;
    const now = Cap.shop(seat);
    return seat.changes > 0 && now.offer.size > now.need;
  }

  // ---- What can be done in a turn ----
  // Each gives the team it would leave ({ team }), why it can't be ({ error }), or that there's nothing to do ({ same: true }: a second tap, a second phone).
  static buy(view, seat, id){
    const c = Core.getCastaway(view, id);
    if(!c) return { error: 'Pick somebody on the show' };
    if(seat.team.some(h => h.id === id)) return { same: true };
    if(c.status !== 'active') return { error: `${c.name} is out` };
    if(seat.since.some(h => h.id === id)) return { error: `You took ${c.name} out: tap Back to have them again` };
    const now = Cap.shop(seat), price = now.offer.get(id);
    if(now.need < 1) return { error: 'Your team is full: take somebody out first' };
    if(price === undefined) return { error: PoolLogic.reason(view, c) || `${c.name} can’t come in` };
    if(!Cap.can(now, id)) return { error: price > now.money ? `${c.name} costs $${price}, and you have $${now.money}` : `${c.name} costs $${price}, which wouldn’t leave enough for your other place${now.need > 2 ? 's' : ''}` };
    return { team: [...seat.team, { id, paid: price, fresh: true }] };
  }
  static takeOut(view, seat, id){
    if(!seat.team.some(h => h.id === id)) return { same: true };
    if(PaidLogic.canTakeOut(seat, id)) return { team: seat.team.filter(h => h.id !== id) };
    const c = Core.getCastaway(view, id);
    if(seat.changes > 0) return { error: 'Nobody else is left to have' };
    return { error: PaidLogic.changes(view) ? 'You’ve made your change for this episode' : `${c.name} stays: nobody’s changed in this game` };
  }
  static fill(seat){
    const team = Cap.filled(seat);
    return team.length === seat.team.length ? { same: true } : { team: [...seat.team, ...team.slice(seat.team.length).map(h => ({ ...h, fresh: true }))] };
  }
  /** `addId` for `dropId`, in one: whoever's out, or still in, or came in this turn for them or as them. */
  static swap(view, seat, dropId, addId){
    const place = seat.gone.find(g => g.id === dropId), took = seat.since.some(h => h.id === dropId) && !seat.team.some(h => h.id === dropId);
    const tx = PaidLogic.made(view, seat, dropId), had = tx ? tx.addedCastawayId : place || took ? null : dropId;
    if(had === addId && had !== null) return { same: true };
    let now = seat;
    if(had !== null){
      const out = seat.team.some(h => h.id === had) ? PaidLogic.takeOut(view, seat, had) : { error: 'They’re not on this team' };
      if(out.error) return out;
      now = { ...seat, team: out.team };
    }
    return PaidLogic.buy(view, now, addId);
  }
  /** The move of this turn that let somebody go, or brought them in. */
  static made(view, seat, id){ const ids = new Set(seat.team.map(h => h.tx)); return ((view.midSeason && view.midSeason.log) || []).find(tx => ids.has(tx.id) && (tx.droppedCastawayId === id || tx.addedCastawayId === id)) || null; }

  // One thing done by a seat in the turn after `after`, there and then: { buy: id }, { out: id }, { swap: [out, in] }, { fill: true } or { back: how many things its
  // Back said there were to take back } (a second tap asks for one that's been taken back already, and does nothing). { seat } as it is then, or { error }.
  // opts: { via: 'pick' | 'for' | 'auto', by, at }.
  static act(state, playerId, after, move, opts){
    const view = GhostLogic.viewFor(state, playerId, after), seat = PaidLogic.seat(view, playerId, after);
    if(!seat) return { error: 'Nothing’s open here yet' };
    const was = PaidLogic.backs(state, playerId, seat);
    if(move.back !== undefined){
      if(move.back !== was.length || !was.length) return { seat };
      const team = was[was.length - 1];
      PaidLogic.write(state, playerId, seat, team, opts);
      PaidLogic.keep(state, playerId, seat, was.slice(0, -1));
      return { seat: PaidLogic.at(state, playerId, after) };
    }
    const r = move.buy !== undefined ? PaidLogic.buy(view, seat, move.buy) : move.out !== undefined ? PaidLogic.takeOut(view, seat, move.out)
      : Array.isArray(move.swap) ? PaidLogic.swap(view, seat, move.swap[0], move.swap[1]) : move.fill ? PaidLogic.fill(seat) : { error: 'Nothing to do' };
    if(r.error) return { error: r.error };
    if(r.same) return { seat };
    PaidLogic.write(state, playerId, seat, r.team, { ...opts, ...(Array.isArray(move.swap) ? { pair: move.swap } : {}) });
    PaidLogic.keep(state, playerId, seat, [...was, seat.team]);
    return { seat: PaidLogic.at(state, playerId, after) };
  }
  /** What a seat's Back could take back this turn, oldest first: nothing once the last episode's results were put right and its team with them. */
  static backs(state, playerId, seat){
    const b = state.midSeason && state.midSeason.backs && state.midSeason.backs[playerId];
    return b && b.after === seat.after && b.of === PaidLogic.sign(seat) ? b.was : [];
  }
  static sign(seat){ return `${seat.first ? 'first' : ''}|${seat.places}|${seat.since.map(h => `${h.id}:${h.paid}`).join()}`; }
  static keep(state, playerId, seat, was){
    state.midSeason = state.midSeason || {};
    const backs = state.midSeason.backs = state.midSeason.backs || {};
    if(was.length) backs[playerId] = { after: seat.after, of: PaidLogic.sign(seat), was: was.map(team => team.map(({ id, paid, fresh, via, at, by }) => ({ id, paid, ...(fresh ? { fresh } : {}), ...(via ? { via } : {}), ...(at ? { at } : {}), ...(by ? { by } : {}) }))) };
    else delete backs[playerId];
  }
  // A seat's team for the next episode, as its turn's moves: whoever came in and is in it still keeps the move that brought them; the rest are taken back and made
  // again. Somebody new takes the place of whoever went first, then of whoever was taken out (opts.pair: [out, in], said). The moves made.
  static write(state, playerId, seat, team, opts){
    const o = opts || {}, p = Core.getPlayer(state, playerId), at = o.at || new Date().toISOString();
    if(seat.first){
      const ids = new Set(team.map(h => h.id));
      Core.ownedCastawayIds(state, playerId).filter(id => !ids.has(id)).forEach(id => {
        Core.removeOwner(state, id, playerId);
        const c = Core.getCastaway(state, id);
        if(!ownerListOf(c).length) c.acquiredVia = null;
      });
      team.forEach(h => { Core.addOwner(state, h.id, playerId); Core.getCastaway(state, h.id).acquiredVia = 'draft'; });
      p.paidFor = Object.fromEntries(team.map(h => [h.id, h.paid]));
      p.teamOrder = team.map(h => h.id);
      const auto = team.filter(h => (h.via || (seat.team.some(x => x.id === h.id) ? null : o.via)) === 'auto').map(h => h.id);
      if(auto.length) p.paidAuto = auto; else delete p.paidAuto;
      return [];
    }
    const made = AsYouGoLogic.made(state, playerId, seat.after);
    const fresh = team.filter(h => !seat.since.some(x => x.id === h.id)), outs = seat.since.filter(h => !team.some(x => x.id === h.id)).map(h => h.id);
    const places = [...seat.gone.map(g => g.id), ...outs];
    const [out, into] = o.pair || [];
    const pairs = [];
    const pair = (drop, h, tx) => { pairs.push({ drop, h, tx }); if(drop !== null) places.splice(places.indexOf(drop), 1); if(h) fresh.splice(fresh.indexOf(h), 1); };
    made.filter(tx => tx.addedCastawayId && (tx.droppedCastawayId === null || places.includes(tx.droppedCastawayId)) && fresh.some(h => h.id === tx.addedCastawayId && h.paid === tx.paid))
      .forEach(tx => pair(tx.droppedCastawayId, fresh.find(h => h.id === tx.addedCastawayId), tx));
    if(places.includes(out) && fresh.some(h => h.id === into)) pair(out, fresh.find(h => h.id === into));
    while(fresh.length) pair(places.length ? places[0] : null, fresh[0]);
    places.filter(id => outs.includes(id)).forEach(id => pair(id, null, made.find(tx => tx.droppedCastawayId === id && !tx.addedCastawayId)));
    const kept = new Set(pairs.map(x => x.tx).filter(Boolean));
    [...made].reverse().filter(tx => !kept.has(tx)).forEach(tx => AsYouGoLogic.unmake(state, tx.id));
    state.midSeason = state.midSeason || {};
    return pairs.filter(x => !x.tx).map(({ drop, h }) => {
      const meta = { via: (h && h.via) || o.via || 'pick', episode: seat.after, at: (h && h.at) || at, onTime: true, ...((h && h.by) || o.by ? { by: (h && h.by) || o.by } : {}), ...(h ? { paid: h.paid } : {}) };
      if(!h) return MidSeasonLogic.applyDrop(state, playerId, drop, meta);
      if(drop === null) return MidSeasonLogic.applyAdd(state, playerId, h.id, meta);
      return outs.includes(drop) ? MidSeasonLogic.applyAddDrop(state, playerId, drop, h.id, meta) : MidSeasonLogic.applyPickup(state, playerId, h.id, drop, meta);
    });
  }

  /** A seat's whole first team at once (a sheet's ids, in the order they were picked). A reason, or null. */
  static pickFirst(state, playerId, ids){
    const start = GhostLogic.startFor(state, playerId), seat = start === null ? null : PaidLogic.at(state, playerId, start - 1);
    if(!seat) return 'Nothing’s open here yet';
    const team = new Set(ids).size === ids.length ? Cap.bought({ ...seat, team: [] }, ids) : null;
    if(!team) return 'That team costs more than you have';
    PaidLogic.write(state, playerId, seat, team.map(h => ({ ...h, fresh: true })));
    PaidLogic.keep(state, playerId, seat, [...PaidLogic.backs(state, playerId, seat), seat.team]);
    return null;
  }

  /** Whether anybody has picked anybody yet, whoever's in `but` aside. */
  static picked(state, but){ return (state.players || []).some(p => !(but && but.has(p.id)) && Object.keys(p.paidFor || {}).length > 0); }
  /** Seats' first teams taken back, as if they'd never picked: a computer player's, in a game made into another before anybody's played it (game-fresh.ts botsAgain). */
  static unpick(state, ids){
    (state.players || []).filter(p => ids.includes(p.id) && p.paidFor).forEach(p => {
      (state.castaways || []).filter(c => ownerListOf(c).includes(p.id)).forEach(c => { Core.removeOwner(state, c.id, p.id); if(!ownerListOf(c).length) c.acquiredVia = null; });
      delete p.paidFor; delete p.paidAuto; delete p.teamOrder;
      for(const k of ['backs', 'thought']) if(state.midSeason && state.midSeason[k]) delete state.midSeason[k][p.id];
    });
  }

  // ---- Whoever forgets ----
  /** A change that was started and never finished is no change: whoever was taken out with nobody in for them is theirs again, where what came back for them hasn't
   *  been spent since. (A phone put away halfway through says nothing; its Back says it there and then.) */
  static kept(seat){
    return seat.since.filter(h => seat.left.includes(h.id)).reduce((at, h) => {
      const now = Cap.shop(at);
      return now.need > 0 && h.paid <= now.money ? { ...at, team: [...at.team, h] } : at;
    }, seat);
  }
  /** How many places are somebody's to fill: whoever went home's, or a first team's, and never one they've only just made. */
  static owed(seat){ return Cap.shop(PaidLogic.kept(seat)).need; }
  /** A seat's empty places filled as its episode starts: the dearest that fits, one after the other. It counts from that episode whenever the server gets to it: who it
   *  would be was settled as the turn ended. The moves made (none of them logged in a first team). */
  static fillSeat(state, playerId, after, opts){
    const seat = PaidLogic.at(state, playerId, after), kept = seat && PaidLogic.kept(seat), r = seat ? PaidLogic.fill(kept) : { same: true };
    if(!seat || (r.same && kept === seat)) return [];
    PaidLogic.keep(state, playerId, seat, []);
    return PaidLogic.write(state, playerId, seat, r.same ? kept.team : r.team, { ...(opts && opts.at ? { at: opts.at } : {}), via: 'auto' });
  }
  /** Whether a seat has a place to fill in the turn after `after`, and anybody to fill it (whoever it had there, where it only took them out). */
  static short(state, playerId, after){
    const seat = PaidLogic.at(state, playerId, after), now = seat ? Cap.shop(seat) : null;
    return !!now && now.need > 0 && (Cap.dearest(now) !== null || PaidLogic.kept(seat) !== seat);
  }
  /** Everybody playing live with a place still empty as episode `after` + 1 starts (ids). */
  static shortSeats(state, after){
    const then = SpoilerLogic.viewThrough(state, after), each = Math.min(rosterSize(state), then.castaways.filter(c => c.status === 'active').length), at = StintLogic.at(state);
    return state.players.filter(p => PaidLogic.playing(p) && !GhostLogic.isCatchingUp(state, p.id) && (GhostLogic.startFor(state, p.id) || Infinity) <= after + 1).map(p => p.id)
      // (A full team is nothing to work out, on every read of the game.)
      .filter(id => { const held = AsYouGoLogic.heldAfter(state, id, after); return state.castaways.filter(c => held.has(c.id) && !at.gone(c, after)).length < each; })
      .filter(id => PaidLogic.short(state, id, after));
  }

  /** The results put right while a turn's still open, and somebody who'd been replaced never went: they're back at what they cost, and whoever came in for them isn't.
   *  (Once the next one's started it stands as it was played.) Run on every write (waivers.js syncWaivers). Whether anything changed. */
  static mend(state, now){
    const begun = AsYouGoLogic.begun(state, now), stints = StintLogic.at(state), on = GhostLogic.ownPace(state) || !begun ? -Infinity : begun.number;
    const wrong = ((state.midSeason && state.midSeason.log) || []).filter(tx => tx.type === 'replenish' && AsYouGoLogic.isOne(tx) && tx.episode >= on && !stints.gone(Core.getCastaway(state, tx.droppedCastawayId), tx.episode)
      && !(Number.isInteger((GhostLogic.lateJoinOf(state, tx.playerId) || {}).seenThrough) && GhostLogic.lateJoinOf(state, tx.playerId).seenThrough > tx.episode));
    wrong.forEach(tx => { AsYouGoLogic.unmake(state, tx.id); if(state.midSeason.backs) delete state.midSeason.backs[tx.playerId]; });
    return wrong.length > 0;
  }

  // ---- What a seat can be told of the others ----
  /** The last episode that's started for whoever's looking: the one they've seen, and the next once they've said they're watching it, or, in a game played live with
   *  nothing of theirs still open for it, once it's on. */
  static started(state, viewerId, seenThrough, opts){
    const seen = Number.isInteger(seenThrough) ? seenThrough : SpoilerLogic.latestWithResults(state);
    const next = (state.episodes || []).find(e => e.number === seen + 1);
    if(!next) return seen;
    if((opts && opts.full && EpisodeLogic.hasResults(next)) || (viewerId && next.lockedIn && next.lockedIn[viewerId])) return seen + 1;
    if(GhostLogic.ownPace(state) || (viewerId && GhostLogic.isCatchingUp(state, viewerId))) return seen;
    const late = viewerId ? GhostLogic.lateWindow(state, viewerId, Number.isInteger(seenThrough) ? seenThrough : Infinity) : null;
    return !(late && late.episode === seen + 1) && (closedForPlay(next) || EpisodeLogic.hasResults(next)) ? seen + 1 : seen;
  }
  // A viewer's copy (`s`) without what the others have done for an episode that hasn't started for them: their moves since, and their first teams. Never what a seat
  // could take back, nor what a computer player chose from. `state` is never changed: `s` is copied first where it's the league itself.
  static hide(s, state, viewerId, seenThrough, opts){
    const on = PaidLogic.started(state, viewerId, seenThrough, opts), ms = s.midSeason || {};
    const later = (ms.log || []).filter(tx => tx.playerId !== viewerId && Number.isInteger(tx.episode) && tx.episode >= on);
    const unstarted = new Set((s.players || []).filter(p => p.id !== viewerId && p.paidFor && !((GhostLogic.startFor(state, p.id) ?? Infinity) <= on)).map(p => p.id));
    const kept = k => ms[k] && Object.keys(ms[k]).some(id => id !== viewerId);
    if(!later.length && !unstarted.size && !kept('backs') && !kept('thought')) return s;
    const out = s === state ? copyJson(state) : s;
    later.map(tx => tx.id).reverse().forEach(id => AsYouGoLogic.unmake(out, id));
    for(const k of ['backs', 'thought']) if(kept(k)) out.midSeason[k] = viewerId && ms[k][viewerId] ? { [viewerId]: ms[k][viewerId] } : {};
    if(unstarted.size){
      out.castaways.forEach(c => {
        if(!ownerListOf(c).some(id => unstarted.has(id))) return;
        c.ownerIds = ownerListOf(c).filter(id => !unstarted.has(id));
        if(!c.ownerIds.length) c.acquiredVia = null;
      });
      out.players.forEach(p => { if(unstarted.has(p.id)){ delete p.paidFor; delete p.paidAuto; delete p.teamOrder; } });
    }
    return out;
  }
}

// ---------- KeeperLogic: keepers across seasons (A10 part 4: the spec's get.keep) ----------
// "Dynasty: keep 2 of your players when they come back next season" (docs/PLAN-start-a-game-gpt.md step A10 part 4). A game that
// continues last season's (get.keep.from: the couch's game on an earlier season of the show): before the draft, each seat names
// up to `each` of its team there who are on this season's cast. Who can be kept is never a name a person types: the server works
// each seat's options out from the two leagues (src/lib/server/keepers.ts: the same account's seat last season, its team as it
// stands there, matched to this league's cast by name as each season's cast records it (nameKey), best first by last season's
// points: optionsFrom) and writes them in (setOptions) until the keepers lock. They lock when the draft starts (its scheduled
// time, the Commissioner's Start, the first pick: settle, on every write and on the read that finds it due), before anything is
// drafted: each seat's keepers become its own (acquiredVia 'keeper'), recorded with what they cost under a budget that charges
// one, and the draft fills the rest of each team, whatever its kind (a snake passes over a full team, or sits a seat out of its
// first rounds: turns; a blind sheet, a draw, an auction and a salary cap each fill only the places left: places). Its fallbacks,
// from the start: someone not back can't be kept, and their place goes to the draft (an option that leaves the cast before the
// lock is dropped); someone who names nobody keeps their best who are back, or nobody (the spec's fallback); in an exclusive game
// nobody keeps someone another seat named first; a seat with no options (new to the couch, a computer player, last season's game
// not found) keeps nobody and drafts a whole team; a game whose teams were made before its keepers locked keeps its teams.
//   state.keepers  { options: { playerId: [castawayId] } best first, chosen: { playerId: { ids, at, by } } (by: the account that
//                  named them), kept: { playerId: [{ castawayId, price? }] }, at: when they locked }
class KeeperLogic {
  static config(state){ return Spec.keepParts(gameOf(state)); }
  static locked(state){ return !!(state.keepers && state.keepers.at); }
  static options(state, playerId){ return ((state.keepers && state.keepers.options) || {})[playerId] || []; }
  // The keepers a seat named (null: none named yet, so the fallback decides at the lock; [] is keeping nobody).
  static chosen(state, playerId){ const c = state.keepers && state.keepers.chosen && state.keepers.chosen[playerId]; return c && Array.isArray(c.ids) ? c.ids : null; }
  // A seat's keepers once they're locked ([] before): [{ castawayId, price? }].
  static kept(state, playerId){ return (KeeperLogic.locked(state) && state.keepers.kept && state.keepers.kept[playerId]) || []; }
  static keptIds(state, playerId){ return KeeperLogic.kept(state, playerId).map(k => k.castawayId); }
  static anyKept(state){ return KeeperLogic.locked(state) && Object.values(state.keepers.kept || {}).some(list => Array.isArray(list) && list.length); }
  // The places a seat's draft fills: the team's size less its keepers.
  static places(state, playerId){ return Math.max(0, rosterSize(state) - KeeperLogic.kept(state, playerId).length); }
  // What a seat's keepers cost from its budget (a price each, where the game charges one), for an auction's bids and a market's cash.
  static paid(state, playerId){ return roundPoints(KeeperLogic.kept(state, playerId).reduce((n, k) => n + (typeof k.price === 'number' ? k.price : 0), 0)); }
  // Whether anyone holds a castaway other than as a keeper: a draft has made teams (a draw and an auction never deal over them).
  static draftedAny(state){
    const keep = new Set();
    if(KeeperLogic.locked(state)) Object.entries(state.keepers.kept || {}).forEach(([pid, list]) => (list || []).forEach(k => keep.add(`${pid}|${k.castawayId}`)));
    const aside = ownersAside(state);
    return (state.castaways || []).some(c => leagueOwnersOf(state, c, aside).some(pid => !keep.has(`${pid}|${c.id}`)));
  }
  // Each seat's options (the server's: keepers.ts), `{ playerId: [castawayId] }` best first, written while the keepers are open:
  // only castaways on this league's cast and still in. What a seat named stays as it named it (one bad read of last season's game
  // never erases it): the lock keeps only those still among its options (someone who left the cast frees the place). Whether
  // anything changed.
  static setOptions(state, options){
    if(!KeeperLogic.config(state) || KeeperLogic.locked(state)) return false;
    const was = JSON.stringify(state.keepers || null);
    const rec = state.keepers || (state.keepers = { options: {}, chosen: {} });
    // G3 part 3b: only those in the game's pool (PoolLogic).
    const inPool = PoolLogic.test(state);
    const inCast = id => { const c = Core.getCastaway(state, id); return !!c && c.status === 'active' && inPool(c); };
    rec.options = {};
    Object.entries(options || {}).forEach(([pid, ids]) => {
      if(!Core.getPlayer(state, pid) || !Array.isArray(ids)) return;
      const list = [...new Set(ids.filter(inCast))];
      if(list.length) rec.options[pid] = list;
    });
    rec.chosen = rec.chosen || {};
    return JSON.stringify(state.keepers) !== was;
  }
  // What a seat named that it can still keep (its named keepers among its options now), or null when it named none.
  static named(state, playerId){
    const ids = KeeperLogic.chosen(state, playerId);
    if(ids === null) return null;
    const opts = KeeperLogic.options(state, playerId);
    return ids.filter(id => opts.includes(id));
  }
  // Why a seat can't name these keepers, or null (and they're named, `by` the account that named them): before the draft, up to
  // `each` of its options (none is keeping nobody), and in an exclusive game nobody another seat named first.
  static choose(state, playerId, castawayIds, by){
    const k = KeeperLogic.config(state);
    if(!k) return "This game doesn't keep anyone from last season";
    if(KeeperLogic.locked(state)) return 'The keepers are locked: the draft has started';
    const p = Core.getPlayer(state, playerId);
    if(!p || p.disabled) return 'No such player';
    const ids = Array.isArray(castawayIds) ? castawayIds : null;
    if(!ids) return 'Keepers are a list of castaways';
    const most = Math.min(k.each, rosterSize(state));
    if(ids.length > most) return `Keep up to ${most}`;
    if(new Set(ids).size !== ids.length) return 'The same one is in your keepers twice';
    const opts = KeeperLogic.options(state, playerId);
    for(const id of ids){
      const c = Core.getCastaway(state, id);
      if(!opts.includes(id)) return `${c ? c.name : 'They'} ${c ? "isn't" : "aren't"} one of yours from last season who's back`;
    }
    if(gameOf(state).get.own !== 'shared'){
      const chosen = (state.keepers && state.keepers.chosen) || {};
      for(const id of ids){
        const other = Object.keys(chosen).find(pid => pid !== playerId && (KeeperLogic.named(state, pid) || []).includes(id));
        if(other){ const c = Core.getCastaway(state, id); const o = Core.getPlayer(state, other); return `${c.name} is kept by ${o ? o.name : 'someone else'} already`; }
      }
    }
    const rec = state.keepers || (state.keepers = { options: {}, chosen: {} });
    rec.chosen = rec.chosen || {};
    rec.chosen[playerId] = { ids: [...ids], at: new Date().toISOString(), ...(by ? { by } : {}) };
    return null;
  }
  // Keepers that should lock now: the draft has started.
  static due(state){ return !!KeeperLogic.config(state) && !KeeperLogic.locked(state) && DraftLogic.isStarted(state); }
  // Locks them, once: seats that named theirs first (in the order they named them), then the fallback's (in the draft's order),
  // each keeping up to `each` of its options still in, in an exclusive game none another seat has. Their price under a budget that
  // charges one is today's. Nobody keeps anyone in a game whose teams were made before.
  static lock(state){
    const k = KeeperLogic.config(state);
    if(!k || KeeperLogic.locked(state)) return false;
    const rec = state.keepers || (state.keepers = { options: {}, chosen: {} });
    const drafted = state.draftPicksMade || KeeperLogic.draftedAny(state);
    rec.kept = {};
    rec.at = new Date().toISOString();
    if(drafted) return true;
    const shared = gameOf(state).get.own === 'shared';
    const prices = k.cost === 'price' ? PriceLogic.prices(state) : null;
    const most = Math.min(k.each, rosterSize(state));
    const taken = new Set();
    const order = [...(state.draftOrder || []), ...(state.players || []).map(p => p.id).filter(id => !(state.draftOrder || []).includes(id))]
      .filter(id => inLeagueRotation(Core.getPlayer(state, id)));
    const named = order.filter(id => KeeperLogic.chosen(state, id) !== null)
      .sort((a, b) => String(rec.chosen[a].at || '').localeCompare(String(rec.chosen[b].at || '')));
    const rest = order.filter(id => KeeperLogic.chosen(state, id) === null);
    const inPool = PoolLogic.test(state);
    [...named, ...rest].forEach(pid => {
      const opts = KeeperLogic.options(state, pid).filter(id => { const c = Core.getCastaway(state, id); return !!c && c.status === 'active' && inPool(c); });
      const want = KeeperLogic.chosen(state, pid) !== null ? KeeperLogic.named(state, pid).filter(id => opts.includes(id)) : k.fallback === 'best' ? opts : [];
      const list = [];
      for(const id of want){
        if(list.length >= most) break;
        if(!shared && taken.has(id)) continue;
        taken.add(id);
        if(shared) Core.addOwner(state, id, pid);
        else Core.setOwner(state, id, pid);
        Core.getCastaway(state, id).acquiredVia = 'keeper';
        list.push(prices ? { castawayId: id, price: prices.get(id) || 0 } : { castawayId: id });
      }
      if(list.length) rec.kept[pid] = list;
    });
    // A blind draft or an auction whose every seat its keepers filled has nobody to wait for: done at once (a snake's turns and a
    // draw's deal come out empty by themselves).
    if(!(state.players || []).some(p => inLeagueRotation(p) && KeeperLogic.places(state, p.id) > 0)){
      if(BlindDraftLogic.on(state)) BlindDraftLogic.reveal(state, {});
      else if(AuctionLogic.on(state)) AuctionLogic.settle(state, {});
    }
    return true;
  }
  static settle(state){ return KeeperLogic.due(state) ? KeeperLogic.lock(state) : false; }
  // A snake's turns with keepers: round by round in the snake's order, a seat taking a turn in a round its keepers leave it one
  // (cost 'round': it sits out its first rounds, one a keeper; else it's passed over once its team is full, its last rounds).
  static turns(state, order){
    const each = rosterSize(state);
    // A game whose keepers came out of its spec after they locked: their places stay taken, its last rounds.
    const k = KeeperLogic.config(state);
    const byRound = !!k && k.cost === 'round';
    const kept = new Map(order.map(pid => [pid, KeeperLogic.kept(state, pid).length]));
    const out = [];
    for(let r = 0; r < each; r++){
      (r % 2 === 0 ? order : [...order].reverse()).forEach(pid => {
        const k = kept.get(pid);
        if(byRound ? r >= k : r < each - k) out.push({ playerId: pid, round: r });
      });
    }
    return out;
  }
  // A name as each season's cast records it, made comparable across seasons: accents, case, punctuation, a nickname in double
  // quotes and a Jr. or Sr. left out ('Johnny "Bananas" Devenanzio' and "Johnny Devenanzio" are one person). Nothing looser: two
  // names match only when these are the same, so a near miss is someone not back (the fallback), never somebody else.
  static nameKey(name){
    return normalizeName(String(name || '').replace(/["“”„][^"“”„]*["“”„]/g, ' ')).replace(/ (jr|sr|ii|iii|iv)$/, '');
  }
  // Last season's castaways, best first: a game scored by place by how long they lasted, then their points by its rules; any other
  // by their points, then how long they lasted; ties by name.
  static rankFrom(old){
    const pts = PriceLogic.points(old);
    const number = new Map((old.episodes || []).map(e => [e.id, e.number]));
    const lasted = c => (c.status === 'active' ? Infinity : number.get(c.exitEpisodeId) || 0);
    const byPlace = gameOf(old).score.by === 'place';
    return [...(old.castaways || [])].sort((a, b) => {
      const p = (pts.get(b.id) || 0) - (pts.get(a.id) || 0);
      const l = lasted(b) - lasted(a);
      return (byPlace ? (l || p) : (p || l)) || String(a.name).localeCompare(String(b.name));
    }).map(c => c.id);
  }
  // A seat's options from last season's game: the team its seats there (`oldPlayerIds`: the same account's) hold as it stands,
  // best first, each matched by nameKey to someone on this league's cast still in. Pure: the server reads the two leagues.
  static optionsFrom(old, oldPlayerIds, state){
    const seats = new Set(oldPlayerIds || []);
    const mine = new Set((old.castaways || []).filter(c => ownerListOf(c).some(id => seats.has(id))).map(c => c.id));
    const here = new Map();
    // G3 part 3b: only those in this game's pool (PoolLogic).
    PoolLogic.offered(state).forEach(c => { const key = KeeperLogic.nameKey(c.name); if(key && !here.has(key)) here.set(key, c.id); });
    const out = [];
    KeeperLogic.rankFrom(old).forEach(id => {
      if(!mine.has(id)) return;
      const match = here.get(KeeperLogic.nameKey(Core.getCastaway(old, id).name));
      if(match && !out.includes(match)) out.push(match);
    });
    return out;
  }
}

// What a team with `picked` could take next of `candidates`, kept spread across the cast's groups (SpreadLogic) and within a
// salary cap (BudgetLogic), in their order: every candidate when neither applies, and never none while there's someone to take
// (each one's fallback). `g` and `prices`, when they're read once a pass.
function draftFits(state, picked, candidates, g, prices){
  const fit = BudgetLogic.allowed(state, picked, SpreadLogic.allowed(state, picked, candidates, g), prices, candidates);
  // Cast properties (chunk 4): of those, who keeps the team's needs fillable from everyone it could take (never none).
  return CompositionLogic.allowedAmong(state, picked, fit, candidates);
}
// Who a turn-based draft's player could take next, of `candidates` (the free agents when left out).
function draftFitsFor(state, playerId, candidates){
  return draftFits(state, Core.ownedCastawayIds(state, playerId), candidates || RosterLogic.freeAgents(state).map(c => c.id));
}

// An auction (the spec's get.order 'auction', exclusive): once the bidding opens (the draft's start: its scheduled time or the
// Commissioner's Start), everyone bids in private on whom they want, as many as three for each place on their team, each bid a
// whole number from the lowest price up to what's left after the lowest price for every other place. The bids live outside the
// state (blind_draft_picks, as a blind draft's picks do: src/lib/server/auction.ts); the state holds who has locked in. It
// settles at once, the moment everyone has locked in, or when the game's first episode starts with bids still out (the
// fallback: nobody waits for someone; whoever runs the game can also lock in an empty sheet for them): every bid from the
// highest down, each won at what was bid (ties: a seeded order, recorded, so the same bids settle the same way), and a team its
// bids didn't fill is filled from what's left at the lowest price, or left short (the spec's fallback). Someone who joins after
// it joins as after any finished draft.
// A sport's auction (lane 7 part 21) goes by position, for a team of fifteen can't be left without a quarterback: a bid that would
// leave the lineup a place nobody could fill any more is passed over, and what the bids didn't win is filled a place in the lineup
// first, best first by the season's points at the game's table (auction-team.js; state.castValues, stamped on every write). A bid can
// carry its `place` on the team: one win a place, so a lower bid there is a backup, in only if the one over it was lost. A show's
// auction settles as it always has.
class AuctionLogic {
  static on(state){ const g = gameOf(state).get; return g.by === 'draft' && g.order === 'auction'; }
  static settled(state){ return !!(state.auction && state.auction.at); }
  static lockedPlayerIds(state){ return (state.auction && state.auction.lockedPlayerIds) || []; }
  static hasLocked(state, playerId){ return AuctionLogic.lockedPlayerIds(state).includes(playerId); }
  static setLockedPlayerIds(state, playerIds){
    if(!state.auction) state.auction = { lockedPlayerIds: [] };
    state.auction.lockedPlayerIds = [...playerIds];
  }
  // A10 part 4: a seat its keepers filled has nothing to bid on.
  static eligiblePlayers(state){ return (state.players || []).filter(p => inLeagueRotation(p) && KeeperLogic.places(state, p.id) > 0); }
  static waitingOn(state){
    const locked = AuctionLogic.lockedPlayerIds(state);
    return AuctionLogic.eligiblePlayers(state).filter(p => !locked.includes(p.id));
  }
  static allLockedIn(state, lockedPlayerIds){
    const eligible = AuctionLogic.eligiblePlayers(state);
    return eligible.length > 0 && eligible.every(p => lockedPlayerIds.includes(p.id));
  }
  // The most one bid can be: the budget, less the lowest price for every other place on the team.
  // A10 part 4: for a seat with keepers (`playerId`), the places they leave and what they cost.
  static maxBid(state, playerId){
    const b = PriceLogic.config(state);
    if(playerId === undefined) return b.total - b.floor * Math.max(0, rosterSize(state) - 1);
    return b.total - KeeperLogic.paid(state, playerId) - b.floor * Math.max(0, KeeperLogic.places(state, playerId) - 1);
  }
  // Whether it goes by position: a sport's players, scored by its stats.
  static byPosition(state){ return AuctionLogic.on(state) && StatsLogic.on(state); }
  // The lineup's places as a team fills them: { labels, kindOf(id): the places someone can start in }. A game with no positions has as
  // many places as it drafts, anyone in any.
  static places(state){
    if(!SlotLogic.on(state)){
      const all = Array.from({ length: rosterSize(state) }, (_, i) => i);
      return { labels: all.map(() => ''), kindOf: () => all };
    }
    const slots = SlotLogic.expanded(state);
    return { labels: slots.map(s => s.label), kindOf: id => slots.map((s, i) => (SlotLogic.fits(state, id, s) ? i : -1)).filter(i => i >= 0) };
  }
  // What everyone who can be bid on is worth here (auction-team.js auctionTable), by the season's points at the game's table.
  static table(state){
    const { labels, kindOf } = AuctionLogic.places(state);
    const values = state.castValues && typeof state.castValues === 'object' ? state.castValues : {};
    const person = c => ({ id: c.id, value: typeof values[c.id] === 'number' ? values[c.id] : null, pos: CastPropLogic.valueOf(state, c, 'position') || (state.statGroups && state.statGroups[c.id]) || '', kind: kindOf(c.id) });
    const aside = ownersAside(state);
    const free = PoolLogic.offered(state).filter(c => !leagueOwnersOf(state, c, aside).length);
    const ids = new Set(free.map(c => c.id));
    const also = (state.castaways || []).filter(c => !ids.has(c.id) && leagueOwnersOf(state, c, aside).length);
    return AuctionTeam.auctionTable({ labels, free: free.map(person), also: also.map(person), seats: AuctionLogic.eligiblePlayers(state).length });
  }
  // How many bids a sheet holds: three for each place on the team (backups), up to the spec's most.
  static maxBids(state){ return Math.min(Spec.MAX_BIDS, Math.max(1, rosterSize(state) * 3)); }
  // Why one player's sealed bids can't be locked in, or null: [{ castawayId, bid }], none (fill me) up to maxBids, each on someone
  // still in and on nobody's team, once, a whole number from the lowest price to maxBid.
  static validateBids(state, playerId, bids){
    if(!AuctionLogic.on(state)) return 'This game is not an auction';
    if(!DraftLogic.isStarted(state)) return "The bidding hasn't opened yet";
    if(AuctionLogic.settled(state)) return 'The auction is over';
    if(!AuctionLogic.ready(state)) return 'The teams are made already';
    const player = Core.getPlayer(state, playerId);
    if(!player) return 'No such player';
    if(player.disabled) return 'That seat has been disabled';
    if(!inLeagueRotation(player)) return 'That player is not in this auction';
    if(!Array.isArray(bids)) return 'Bids are a list of { castawayId, bid }';
    const b = PriceLogic.config(state);
    const most = AuctionLogic.maxBids(state);
    if(bids.length > most) return `Bid on up to ${most}`;
    const max = AuctionLogic.maxBid(state, playerId);
    const seen = new Set();
    const inPool = PoolLogic.test(state);
    // Who's still in as the game's start has them (GhostLogic.draftCast): "already out" of somebody who leaves later gave them away.
    const on = GhostLogic.draftCast(state);
    for(const x of bids){
      const c = x && typeof x === 'object' ? Core.getCastaway(on, x.castawayId) : null;
      if(!c) return 'Unknown castaway in your bids';
      if(seen.has(c.id)) return `${c.name} is in your bids twice`;
      seen.add(c.id);
      if(c.status !== 'active') return `${c.name} is already out`;
      // G3 part 3b: only those in the game's pool (PoolLogic).
      if(!inPool(c)) return PoolLogic.reason(state, c);
      if(leagueOwnersOf(state, c).length) return `${c.name} is on a team already`;
      if(x.place !== undefined && !(Number.isInteger(x.place) && x.place >= 0 && x.place < rosterSize(state) * 2)) return "A bid's place is one on your team";
      if(!Number.isInteger(x.bid) || x.bid < b.floor || x.bid > max) return `A bid is a whole number from ${b.floor} to ${max} (you need ${b.floor} for each other place on your team)`;
    }
    return null;
  }
  // A sheet from an order of castaways (best first): the budget spread over the first team's worth by rank (the first the most),
  // the rest of the order (up to maxBids) as backups at the lowest price, every bid within maxBid. How computer players bid
  // (bot-logic.js auctionBids) and the replays' seats (playtest.js), each by its own order.
  // A10 part 4: `playerId`, a seat's sheet for the places its keepers leave, from what they leave of the budget.
  static sheetFor(state, order, playerId){
    const b = PriceLogic.config(state);
    const size = playerId === undefined ? rosterSize(state) : KeeperLogic.places(state, playerId);
    const max = AuctionLogic.maxBid(state, playerId);
    const list = order.slice(0, AuctionLogic.maxBids(state));
    const weights = list.slice(0, size).map((_, i) => size - i);
    const sum = weights.reduce((n, w) => n + w, 0) || 1;
    const spare = b.total - (playerId === undefined ? 0 : KeeperLogic.paid(state, playerId)) - b.floor * size;
    return list.map((id, i) => ({ castawayId: id, bid: i < size ? Math.min(max, b.floor + Math.floor((spare * weights[i]) / sum)) : b.floor }));
  }
  // A whole legal team as a sheet (auction-team.js wholeSheet), for a computer player: the stars it goes for and each price turned by
  // its own chance (`roll`), a backup behind each dear one.
  static wholeSheetFor(state, playerId, roll){
    const b = PriceLogic.config(state);
    const t = AuctionLogic.table(state);
    const size = rosterSize(state);
    const kept = KeeperLogic.keptIds(state, playerId);
    const max = AuctionLogic.maxBid(state, playerId);
    const total = b.total - KeeperLogic.paid(state, playerId);
    const prices = AuctionTeam.pricesOf(t, { size, total: b.total, floor: b.floor, max });
    // Its keepers have their places already, and cost what they cost.
    const rows = kept.map((id, i) => ({ castawayId: id, bid: 0, place: i }));
    return AuctionTeam.wholeSheet(t, { rows, size, total, floor: b.floor, max, most: AuctionLogic.maxBids(state), prices, roll }).filter(x => !kept.includes(x.castawayId));
  }
  // Who wins whom from everyone's sealed bids ({ playerId: [{ castawayId, bid }] }), changing nothing: { order (the seats in the
  // seed's order, the order a fill goes round in), won: [{ playerId, castawayId, price, filled? }] in the order settled, spent:
  // { playerId: n }, short: the seats with fewer than a team }. Every bid from the highest down, ties in the seed's order; each
  // won at what was bid while its castaway is still free, the bidder's team has a place, they can still pay the lowest price
  // for every place after it, and it keeps a spread team spread. Then, with the fallback 'fill', every team still short takes,
  // a round at a time, the first in a seeded hat of what's left that keeps it spread, at the lowest price (a sport's: by position,
  // best first, round by round and back again). `passed`, when a sport's bid that could have won was passed over: [{ playerId,
  // castawayId, why: 'behind' (a backup, and the one over it was won) | 'place' (it would have left a position nobody could fill) }].
  static outcome(state, bidsByPlayer, seed){
    const b = PriceLogic.config(state);
    const each = rosterSize(state);
    const rank = key => hashUnit(`${seed}|${key}`);
    const byRank = prefix => (x, y) => rank(`${prefix}|${x}`) - rank(`${prefix}|${y}`) || (x < y ? -1 : x > y ? 1 : 0);
    const order = AuctionLogic.eligiblePlayers(state).map(p => p.id).sort(byRank('seat'));
    const aside = ownersAside(state);
    // G3 part 3b: only those in the game's pool (PoolLogic).
    const free = new Set(PoolLogic.offered(state).filter(c => !leagueOwnersOf(state, c, aside).length).map(c => c.id));
    const g = SpreadLogic.groupsNow(state);
    // A10 part 4: each team starts with its keepers, and what they cost.
    const teams = Object.fromEntries(order.map(id => [id, KeeperLogic.keptIds(state, id)]));
    const spent = Object.fromEntries(order.map(id => [id, KeeperLogic.paid(state, id)]));
    const won = [];
    const canPay = (pid, price) => price <= b.total - spent[pid] - b.floor * (each - teams[pid].length - 1);
    const take = (pid, cid, price, filled) => {
      teams[pid].push(cid);
      spent[pid] += price;
      free.delete(cid);
      won.push(filled ? { playerId: pid, castawayId: cid, price, filled: true } : { playerId: pid, castawayId: cid, price });
    };
    const table = AuctionLogic.byPosition(state) ? AuctionLogic.table(state) : null;
    const passed = [];
    const placed = new Set();
    const bids = [];
    order.forEach(pid => ((bidsByPlayer && bidsByPlayer[pid]) || []).forEach(x => {
      if(x && free.has(x.castawayId) && Number.isInteger(x.bid) && x.bid >= b.floor) bids.push({ pid, cid: x.castawayId, bid: x.bid, place: table && Number.isInteger(x.place) ? `${pid}|${x.place}` : null });
    }));
    bids.sort((x, y) => y.bid - x.bid || rank(`bid|${x.cid}|${x.pid}`) - rank(`bid|${y.cid}|${y.pid}`));
    bids.forEach(x => {
      if(!free.has(x.cid) || teams[x.pid].length >= each || !canPay(x.pid, x.bid)) return;
      if(!SpreadLogic.allowed(state, teams[x.pid], [...free], g).includes(x.cid)) return;
      if(x.place !== null && placed.has(x.place)) return;
      if(table && !AuctionTeam.keepsRoom(table, teams[x.pid], x.cid, each - teams[x.pid].length, [...free])){ passed.push({ playerId: x.pid, castawayId: x.cid, why: 'place' }); return; }
      if(x.place !== null) placed.add(x.place);
      take(x.pid, x.cid, x.bid, false);
    });
    // A backup whose place was won was never needed, whoever got them in the end.
    const mine = new Set(won.map(x => `${x.playerId}|${x.castawayId}`));
    bids.forEach(x => { if(x.place !== null && placed.has(x.place) && !mine.has(`${x.pid}|${x.cid}`)) passed.push({ playerId: x.pid, castawayId: x.cid, why: 'behind' }); });
    if(b.fallback === 'fill' && table){
      const hat = [...free].sort(byRank('hat'));
      for(let round = 0; round < each; round++){
        (round % 2 ? [...order].reverse() : order).forEach(pid => {
          if(teams[pid].length >= each || !canPay(pid, b.floor)) return;
          const next = AuctionTeam.nextFor(table, teams[pid], SpreadLogic.allowed(state, teams[pid], hat.filter(id => free.has(id)), g));
          if(next) take(pid, next, b.floor, true);
        });
      }
    } else if(b.fallback === 'fill'){
      const hat = [...free].sort(byRank('hat'));
      for(let round = 0; round < each; round++){
        order.forEach(pid => {
          if(teams[pid].length >= each || !canPay(pid, b.floor)) return;
          const left = hat.filter(id => free.has(id));
          if(left.length) take(pid, SpreadLogic.allowed(state, teams[pid], left, g)[0], b.floor, true);
        });
      }
    }
    return { order, won, spent, short: order.filter(id => teams[id].length < each), ...(passed.length ? { passed } : {}) };
  }
  // Settles it, once: ownership as the outcome says, each a line in the draft's log in the order settled (its price, and filled:
  // true for one the bids didn't win), the seed's seat order as the draft's (the waivers' priority reads it), and state.auction's
  // record (when, the seed, the order, what each spent, who's short). `seed`: its own (a fresh one when left out).
  // An auction that can settle: open, someone to sell to, and nobody on a team yet (a league whose teams were made another way
  // before it became an auction keeps them: it's never settled over, as a draw is never dealt over).
  static ready(state){
    return AuctionLogic.on(state) && !AuctionLogic.settled(state) && !state.draftPicksMade && (state.players || []).some(inLeagueRotation)
      && !KeeperLogic.draftedAny(state);
  }
  static settle(state, bidsByPlayer, seed){
    // A10 part 4: keepers lock before the bids are settled.
    KeeperLogic.settle(state);
    if(!AuctionLogic.ready(state)) return false;
    const s = seed || Core.uid('auction');
    const out = AuctionLogic.outcome(GhostLogic.draftCast(state), bidsByPlayer || {}, s);
    const at = new Date().toISOString();
    if(!Array.isArray(state.draftLog)) state.draftLog = [];
    out.won.forEach((x, i) => {
      Core.setOwner(state, x.castawayId, x.playerId);
      Core.getCastaway(state, x.castawayId).acquiredVia = 'draft';
      state.draftLog.push({ n: i + 1, playerId: x.playerId, castawayId: x.castawayId, at, price: x.price, ...(x.filled ? { filled: true } : {}) });
    });
    state.draftPicksMade = out.won.length;
    state.draftOrder = [...out.order, ...(state.draftOrder || []).filter(id => !out.order.includes(id))];
    // Lane 7 part 15: what everyone bid, by castaway, highest first (ties in the seed's order): nobody's before now, everyone's from
    // here, for the auction's opening (the sheets themselves go: auction.ts). Only the seats that could win, and bids that were bids.
    const { floor } = PriceLogic.config(state);
    const bids = {};
    out.order.forEach(pid => ((bidsByPlayer && bidsByPlayer[pid]) || []).forEach(x => {
      if(x && Number.isInteger(x.bid) && x.bid >= floor && Core.getCastaway(state, x.castawayId)) (bids[x.castawayId] = bids[x.castawayId] || []).push([pid, x.bid]);
    }));
    Object.entries(bids).forEach(([cid, list]) => list.sort((x, y) => y[1] - x[1] || hashUnit(`${s}|bid|${cid}|${x[0]}`) - hashUnit(`${s}|bid|${cid}|${y[0]}`)));
    state.auction = { lockedPlayerIds: [], at, seed: s, order: out.order, spent: out.spent, short: out.short, bids, ...(out.passed ? { passed: out.passed } : {}) };
    stampDraftTurn(state, true);
    return true;
  }
  // The bidding's close with bids still out: once the game's first episode has started (its lock), an auction still open
  // settles with the bids it has (the server reads them: auction.ts), so no game waits for someone. At your own pace from an episode that had aired, no
  // airtime closes it: it waits for everyone's bids, as the game waits for people.
  static due(state, now){
    if(GhostLogic.ownPace(state) && !(state.settings && state.settings.startedTogether)) return false;
    if(!AuctionLogic.ready(state) || !DraftLogic.isStarted(state) || !(state.castaways || []).some(c => c.status === 'active')) return false;
    const first = startEpisode(state);
    const ep = first === null ? null : (state.episodes || []).find(e => e.number === first);
    return !!ep && closedForPlay(ep, now);
  }
}

// The same static shape as the other draft strategies. Nothing to pick, order or take back: the bids settle the teams.
class AuctionDraftStrategy {
  static syncOrder(state){ SnakeDraftStrategy.syncOrder(state); }
  // null while the bidding's open (someone joining then bids too, as before a blind reveal), complete once it's settled.
  static currentTurn(state){ return AuctionLogic.settled(state) ? { isComplete: true } : null; }
  static isStarted(state){ return AuctionLogic.settled(state) || !!state.draftForceStarted || draftTimeCame(state); }
  static forceStart(state){ state.draftForceStarted = true; stampDraftTurn(state, true); }
  static reorder(){ /* the bids decide */ }
  static move(){ /* the bids decide */ }
  static pick(){ /* bids go through AuctionLogic and the auction's routes */ }
  static undo(){ /* an auction isn't taken back pick by pick */ }
}

// ---------- Active Roster: event catalog, weekly lineups, event scoring ----------
// The 'active-roster' league type: you draft a roster like Classic Draft, but only some of it is
// ACTIVE each episode, and points come from what your active castaways DID that week (won immunity,
// found an idol, ...) rather than from elimination placement.
//
// The event catalog is the league's format's (formatOf(state).events -- see formats/survivor.js for
// Survivor's); these are the catalog defaults for a league that hasn't customised a type.
// A format may give one default for every league, or one per ownership mode ({exclusive, shared}):
// in an exclusive league one team owns the eventual winner outright, so categories that pile up on
// long-lasting, challenge-winning players are worth less there than when that player is shared.
function defaultPointsFor(def, mode){
  const d = def && def.defaultPoints;
  if(d && typeof d === 'object') return mode === 'shared' ? d.shared : d.exclusive;
  return typeof d === 'number' ? d : 0;
}
// A draft's ownership (the spec's get.own); a game with no draft has nobody's castaways, so exclusive's defaults.
function ownershipModeOf(state){
  const get = gameOf(state).get;
  return get.by === 'draft' && get.own === 'shared' ? 'shared' : 'exclusive';
}
function defaultEventPoints(state, mode){
  const m = mode || ownershipModeOf(state);
  const out = {};
  formatOf(state).events.forEach(e => { out[e.id] = defaultPointsFor(e, m); });
  return out;
}
// Points are decimals now (0.5 steps and the like); sums of them pick up float noise, so every total
// is rounded to hundredths where it's made: the scoring sequence's one rounding (Seq.round).
function roundPoints(n){ return Seq.round(n); }

// ---------- StatsLogic: a game scored by a sport's stats (docs/PLAN-start-a-game-gpt.md track L, L3 part 2) ----------
// The server reads each final game's counts (src/lib/server/sports/score.ts leagueGames: kept once at its final) and stamps them on
// the copy of the league it reads (stamp): each episode's lines by castaway (`ep.statLines`: castaway id to counts, derived stats
// worked out), on a card each one's bouts (`ep.statBouts`), and the cast's position groups (`state.statGroups`). Plain data, never
// stored: a write takes them off before it saves (stampedKeys), so a final corrected later scores the new way on the next read. An
// episode with its lines has results (EpisodeLogic.hasResults), so the spoiler view hides them past a viewer's mark as it hides any
// result (SpoilerLogic.viewThrough), and a game's span cuts them at its end (spanView). The scoring sequence's step 2 reads them as
// each holding's moments at the game's table (scored: sequence/stats.js statMoments), so a lineup's starters, a captain, the
// episode's multiplier and best ball's best n take it from there (ActiveRosterLogic.episodeScore).
// L3 part 2c: a game asking about a sport's games (its final, a stat in it: answers.js sportsVerdict, on the server's facts.games) is
// stamped too, with each episode whose game is final (`ep.gameFinal`), so its episode has results as a show's does once its game is
// over (the reveal, the week's results, a viewer's mark, a span's end), and the spoiler view drops it past a viewer's mark.
// L3 part 2d: a categories game, the sport's stats as the engine reads them (`state.statDefs`: Sport.categoryDefs, each one's better,
// group and a rate's parts), so it works a window's rates out without the sport's code.
// L3 part 2e: a squares game, each final game's score as the squares read it (`ep.gameScore`: its status, its two sides with their
// scores, each period's end), the sport's regulation periods (`state.statPeriods`: halftime's), and each locked episode's digits as
// the server drew them (`ep.squareDigits`: SquaresLogic.settle keeps them in the league at the next write).
// L3 part 2f: a league's slate (several games an episode), each game's lines beside the week's (`ep.statGames`: event id to castaway
// id to counts), so a table scores each game on its own and adds them up (a double-double, a bonus at 100 yards, a defense's points
// allowed: each a game's); stamped only once every game of the week is over, so a partial week is never its results.
// G3 part 3b: a game whose pool is some teams' or positions' players (PoolLogic), every castaway's position group from their
// roster (`state.statGroups`, a kept final or not) and the ESPN id of the team they're listed on now (`state.statTeams`).
// docs/PLAN-sports-ready.md step 1.1, part 2: a slate's week in progress, its games final so far (`ep.statEarly`: its lines are the
// games final so far, its results early: EpisodeLogic.resultsStage), so a table moves as each game ends while head to head, a
// race and a cut wait for the week's last game, as they wait on a show's early results.
const STAMPED = { episode: ['statLines', 'statBouts', 'gameFinal', 'gameScore', 'squareDigits', 'statGames', 'statEarly', 'statGameStates', 'been'], state: ['statGroups', 'statDefs', 'statPeriods', 'statPeriodWords', 'statTeams'] };
// docs/PLAN-story-games.md: and `ep.been`, a story's episode once it's aired, on a game that asks about each (air-times.ts stampBeen).
// The settles a sport's game answers (L1 part 4b).
const SPORTS_SETTLES = ['final', 'stat'];
class StatsLogic {
  // The game that's played scores by a sport's stats.
  static on(state){ return playedGame(state).score.by === 'stats'; }
  // L3 part 2c: the game that's played reads a sport's games: scored by their stats, or asking a question one settles (a game of
  // questions', a draft's own).
  // G3 part 3b: or picks from some teams' or positions' players (the stamp's teams and groups only: readsGames says whether its
  // games' finals are stamped too).
  static reads(state){ return StatsLogic.readsGames(state) || !!PoolLogic.filter(state); }
  static readsGames(state){
    const g = playedGame(state);
    return g.score.by === 'stats' || g.score.by === 'squares' || Spec.askOf(g).some(q => q && q.settle && SPORTS_SETTLES.includes(q.settle.by));
  }
  // An episode's stat lines as its moments at the game's table ([{ castawayId, points }], one per holding that scored), or null
  // before its lines are in.
  static scored(state, ep){
    if(!ep || !ep.statLines || typeof ep.statLines !== 'object') return null;
    const groups = state.statGroups || {};
    const score = playedGame(state).score;
    // L3 part 2f: a week of a slate's, each game at the table on its own (a moment a game for each holding that scored in it).
    if(ep.statGames && typeof ep.statGames === 'object') return Object.values(ep.statGames).flatMap(lines => Stats.statMoments(lines, score, id => groups[id] || null));
    const bouts = ep.statBouts && typeof ep.statBouts === 'object' ? ep.statBouts : null;
    return Stats.statMoments(ep.statLines, score, id => groups[id] || null, bouts ? id => bouts[id] || null : undefined);
  }
  // One holding's line in an episode at the game's table: { points, parts: [{ stat, value, points, bout? }] } (statLine's), or null
  // when the episode's lines aren't in or they have none for them.
  static lineOf(state, ep, castawayId){
    const line = ep && ep.statLines && ep.statLines[castawayId];
    if(!line) return null;
    const groups = state.statGroups || {};
    // L3 part 2f: a slate's week, each game's line at the table, their points and parts added up by stat.
    if(ep.statGames && typeof ep.statGames === 'object'){
      const score = playedGame(state).score;
      const by = new Map();
      let points = 0;
      Object.values(ep.statGames).forEach(lines => {
        if(!lines || !lines[castawayId]) return;
        const one = Stats.statLine(score, lines[castawayId], { group: groups[castawayId] || null });
        points += one.points;
        one.parts.forEach(p => { const had = by.get(p.stat); by.set(p.stat, had ? { stat: p.stat, value: had.value + p.value, points: Stats.cents(had.points + p.points) } : { ...p }); });
      });
      return { points: Stats.cents(points), parts: [...by.values()] };
    }
    const bouts = ep.statBouts && ep.statBouts[castawayId];
    return Stats.statLine(playedGame(state).score, line, { group: groups[castawayId] || null, bouts: bouts || undefined });
  }
  // The server's stamp, in place: `o.lines` { [episode number]: { castawayId: counts } } (only the league's castaways are kept: no
  // one else can be held), `o.bouts` the same for a card's bouts, `o.groups` { castawayId: position group }, `o.finals` the episode
  // numbers whose game is final (L3 part 2c); L3 part 2e, `o.games` { [episode number]: { status, sides, periods } } (a final game's
  // score, a squares game's), `o.digits` { [episode number]: digits } (a locked episode's, drawn by the server) and `o.periods` (the
  // sport's regulation periods). An episode left out keeps no lines (its game isn't final for this copy). G3 part 3b: `o.teams`
  // { castawayId: ESPN team id } (the pool's teams: PoolLogic). Returns the state.
  static stamp(state, o){
    const cast = new Set((state.castaways || []).map(c => c.id));
    const only = rec => Object.fromEntries(Object.entries(rec || {}).filter(([id]) => cast.has(id)));
    StatsLogic.unstamp(state);
    const lines = (o && o.lines) || {};
    const bouts = (o && o.bouts) || {};
    const finals = new Set((o && o.finals) || []);
    const byGame = (o && o.byGame) || {};
    const early = new Set((o && o.early) || []);
    const games = (o && o.games) || {};
    const digits = (o && o.digits) || {};
    // Lane 6 part 8: a week in progress, each of its games' state by event id ('pre', 'in', 'final', 'off'), for a matchup's words.
    const states = (o && o.states) || {};
    (state.episodes || []).forEach(ep => {
      if(states[ep.number] && typeof states[ep.number] === 'object') ep.statGameStates = states[ep.number];
      if(finals.has(ep.number)) ep.gameFinal = true;
      if(games[ep.number] && typeof games[ep.number] === 'object') ep.gameScore = games[ep.number];
      if(digits[ep.number] && typeof digits[ep.number] === 'object') ep.squareDigits = digits[ep.number];
      const at = lines[ep.number];
      if(!at || typeof at !== 'object') return;
      ep.statLines = only(at);
      if(early.has(ep.number)) ep.statEarly = true;
      if(bouts[ep.number]) ep.statBouts = only(bouts[ep.number]);
      if(byGame[ep.number] && typeof byGame[ep.number] === 'object') ep.statGames = Object.fromEntries(Object.entries(byGame[ep.number]).map(([event, l]) => [event, only(l)]));
    });
    const groups = only(o && o.groups);
    if(Object.keys(groups).length) state.statGroups = groups;
    // G3 part 3b: each castaway's team as an ESPN id (`o.teams`), for a pool of some teams' players.
    // Stamped whenever it's given, none matched or not (the season names its teams: someone on none of them is out of the pool).
    if(o && o.teams && typeof o.teams === 'object') state.statTeams = only(o.teams);
    if(o && o.defs && typeof o.defs === 'object') state.statDefs = o.defs;
    if(o && Number.isInteger(o.periods) && o.periods > 0) state.statPeriods = o.periods;
    // Lane 6 part 18: their word ("quarter"), for How it plays.
    if(o && o.periodWords && typeof o.periodWords.word === 'string') state.statPeriodWords = { word: o.periodWords.word, plural: o.periodWords.plural || o.periodWords.word + 's' };
    return state;
  }
  // Takes the stamp off, in place.
  static unstamp(state){
    (state.episodes || []).forEach(ep => STAMPED.episode.forEach(k => { delete ep[k]; }));
    STAMPED.state.forEach(k => { delete state[k]; });
    return state;
  }
  // The keys a stamp writes, for a save that leaves them out (JSON.stringify's replacer: db.ts withLeagueLock).
  // L8 part 1's engine items: the server's game starts for a lineup locking at each game's (air-times.ts), never saved either.
  // Cast properties (docs/PLAN-cast-properties.md chunk 3: server/cast-props.ts stampCastProps): each castaway's values and the
  // season's properties, read from the season's cast on every read, never saved. `groupsOver` (the phases that end
  // its groups: one-group.ts) is stamped with them.
  // Step 1.5 (docs/PLAN-sports-ready.md): a sport's player's injury (state.castInjuries, cast-props.ts) and each week's teams on a
  // bye (ep.byeTeams, air-times.ts), stamped per read too.
  static stampedKeys(){ return [...STAMPED.episode, ...STAMPED.state, 'gameStarts', 'holdingGames', 'gameTeams', 'shownGames', 'castProps', 'castPropDefs', 'castThrough', 'castInjuries', 'castEligible', 'castNumbers', 'castLast', 'groupsOver', 'byeTeams', 'playingTeams', 'paceFloor', 'paceBegun', 'paceHours', 'seasonLast', 'storyWaits', 'castValues', 'castProjections']; }
  // A player's projected points for their next game at this game's table (BACKLOG 471, the user 2026-12-13: server/sports/projections.ts
  // stamps `castProjections`, a projected stat line each), else null (nobody projected them). Scored as a real line is (statLine).
  static projectedPoints(state, castawayId){
    const pr = state.castProjections && state.castProjections[castawayId];
    if(!pr || !pr.stats) return null;
    const groups = state.statGroups || {};
    return Stats.cents(Stats.statLine(playedGame(state).score, pr.stats, { group: groups[castawayId] || null }).points);
  }
  // Their projected line's parts at this game's table, as lineOf gives a real line's (lane 6 part 6: "245 pass yds · 1.8 pass TD"
  // under a projection, the user's Yahoo-style switch, BACKLOG 472), else null. Display only.
  static projectedLine(state, castawayId){
    const pr = state.castProjections && state.castProjections[castawayId];
    if(!pr || !pr.stats) return null;
    const groups = state.statGroups || {};
    return Stats.statLine(playedGame(state).score, pr.stats, { group: groups[castawayId] || null });
  }
  // L3 part 2d: a game ranked by a sport's categories (Spec.categoryParts: head to head by each, by most, or roto), or null.
  static categories(state){
    const g = playedGame(state);
    return g.score.by === 'stats' ? Spec.categoryParts(g) : null;
  }
  // Who of a seat's counts in an episode: its starters then, or (everyone drafted) its whole team.
  static heldAt(state, ep, playerId){
    return [...new Set(StatsLogic.wholeTeam(state) ? ActiveRosterLogic.teamFor(state, ep, playerId) : ActiveRosterLogic.lineupFor(state, ep.id, playerId))];
  }
  // The game's episodes with their lines in, in order (the span's, as far as this copy has them).
  static played(state){
    return (state.episodes || []).filter(e => inPlay(state, e.number) && e.statLines && typeof e.statLines === 'object').sort((a,b) => a.number - b.number);
  }
  // Each seat's category totals over some episodes (Cats.categoryTotals over each one's counted holdings' lines then): Map seat ->
  // { [stat]: value | null }.
  static totals(state, eps, seats, cats){
    const defs = state.statDefs || {};
    return new Map(seats.map(id => [id, Cats.categoryTotals(eps.flatMap(ep => StatsLogic.countedLines(state, ep, id)), cats, defs)]));
  }
  // A seat's counted lines in an episode: each holding's line there; L8 part 1's engine items, a lineup locking at each game's start,
  // each game's lines of whoever was in the lineup when it started (ActiveRosterLogic.gameHeld).
  static countedLines(state, ep, playerId){
    const each = ep.statGames && typeof ep.statGames === 'object' ? ActiveRosterLogic.gameHeld(state, ep, playerId) : null;
    if(each) return Object.entries(ep.statGames).flatMap(([event, lines]) => [...each.get(event)].map(c => lines && lines[c]).filter(Boolean));
    return StatsLogic.heldAt(state, ep, playerId).map(c => ep.statLines[c]).filter(Boolean);
  }
  // L8 part 1's engine items: a slate's week's moments game by game ([[event id, moments]]), for a lineup that locks at each game's
  // start (each game counts its own lineup's).
  static scoredByGame(state, ep){
    const groups = state.statGroups || {};
    const score = playedGame(state).score;
    return Object.entries(ep.statGames || {}).map(([event, lines]) => [event, Stats.statMoments(lines || {}, score, id => groups[id] || null)]);
  }
  // A draft whose whole team counts (count { all: true }: tonight's three, everyone you draft scoring), no lineups to set.
  static wholeTeam(state){
    const g = playedGame(state);
    return g.score.by === 'stats' && g.get.by === 'draft' && Spec.countKind(g.count) === 'all';
  }
}
// ---------- SquaresLogic: squares on a team game's two scores (docs/PLAN-start-a-game-gpt.md track L, L3 part 2e) ----------
// The spec's `get: { by: 'squares', grid, take, each }` with `score: { by: 'squares', pays }` (game-spec schema.js squaresParts),
// scored by sequence/squares.js. Everyone's squares are kept in the league (`state.squares`):
//   picks   { playerId: { cells, from } }: a pick's squares (take 'pick'), first come, each one seat's, up to `each`, changed as often
//           as you like until the game's first episode locks; then they're yours for the game. A seat with none then (a late joiner)
//           takes squares left over, counting `from` the first episode still open (the pays before it were nobody's).
//   dealt   { seats }: a deal's (take 'deal'), at the game's first lock, its seats then (sequence/squares.js dealSquares, seeded by the
//           first episode's id: the same every read), kept at the next write (settle) so nobody joining later moves anyone's squares;
//           until it's kept, the seats in the rotation now. A late joiner has none.
//   digits  { [episode number]: { rows, cols } }: each episode's digits, drawn by the server at its lock from a secret nobody reads
//           (sports/score.ts squareDigits: never in the league before then, so nobody picks a good number), stamped on the copy it
//           reads (`ep.squareDigits`) and kept here at the next write, so a secret changed later moves no pay already drawn. A game of
//           many episodes (a team's schedule) draws them again each episode.
// Each episode's pays are its game's final score's (the server's stamp, `ep.gameScore`: each period's end, its final), at the
// sport's regulation periods (`state.statPeriods`), so its results are in once its game is final (`ep.gameFinal`), and the spoiler
// view takes them out past a viewer's mark as it does any result. The table is each seat's pays added up (SquaresScoringStrategy).
class SquaresLogic {
  static on(state){ return playedGame(state).get.by === 'squares'; }
  // The spec's squares, read the one way (Spec.squaresParts: { grid, take, each, pays, empty, unread }), or null.
  static parts(state){ return Spec.squaresParts(playedGame(state)); }
  static data(state){ return state.squares && typeof state.squares === 'object' ? state.squares : {}; }
  // The game's first episode, or null (none made yet, or the game waits for its phase).
  static first(state){
    const n = startEpisode(state);
    return n === null ? null : (state.episodes || []).find(e => e.number === n) || null;
  }
  // The game's first episode has locked (or has results): squares are taken, the deal dealt.
  static locked(state, now){
    const ep = SquaresLogic.first(state);
    return !!ep && (closedForPlay(ep, now) || EpisodeLogic.hasResults(ep));
  }
  // The seats a deal deals to now: everyone in the rotation.
  static seats(state){ return (state.players || []).filter(inLeagueRotation).map(p => p.id); }
  // Each seat's squares in episode `n`: { playerId: [cells] }.
  static heldAt(state, n){
    const p = SquaresLogic.parts(state);
    if(!p) return {};
    const d = SquaresLogic.data(state);
    if(p.take === 'deal'){
      const first = SquaresLogic.first(state);
      if(!first || !SquaresLogic.locked(state)) return {};
      const seats = d.dealt && Array.isArray(d.dealt.seats) ? d.dealt.seats : SquaresLogic.seats(state);
      return Sq.dealSquares(first.id, seats, p.grid, p.each);
    }
    const out = {};
    Object.entries(d.picks || {}).forEach(([id, pk]) => {
      if(pk && Array.isArray(pk.cells) && pk.cells.length && (Number.isInteger(pk.from) ? pk.from : 0) <= n) out[id] = pk.cells.slice();
    });
    return out;
  }
  // A seat's squares as they stand (every one it holds, whatever episode they count from).
  static mine(state, playerId){
    const p = SquaresLogic.parts(state);
    if(!p) return [];
    if(p.take === 'deal') return SquaresLogic.heldAt(state, Infinity)[playerId] || [];
    const pk = (SquaresLogic.data(state).picks || {})[playerId];
    return pk && Array.isArray(pk.cells) ? pk.cells.slice() : [];
  }
  // The episode a square taken now counts from: the game's first before it locks; after, the first in play still open (no results,
  // not locked), or null when none is.
  static openFrom(state, now){
    if(!SquaresLogic.locked(state, now)) return startEpisode(state);
    const open = (state.episodes || []).filter(e => inPlay(state, e.number) && !closedForPlay(e, now) && !EpisodeLogic.hasResults(e)).sort((a, b) => a.number - b.number)[0];
    return open ? open.number : null;
  }
  // Why a seat can't take these squares now, or null: a pick's (take 'pick'), a seat in the rotation, on the grid, each once, at most
  // `each`, none another seat holds; before the game's first lock, or after it only a seat with none yet, while an episode's open.
  // An empty list gives them all back (before the lock).
  static takeProblem(state, playerId, cells, now){
    const p = SquaresLogic.parts(state);
    if(!p) return "This game isn't squares";
    if(p.take !== 'pick') return 'Squares are dealt at random in this game';
    if(!(state.players || []).some(pl => pl.id === playerId && inLeagueRotation(pl))) return "You're not playing this game";
    const locked = SquaresLogic.locked(state, now);
    if(locked && SquaresLogic.mine(state, playerId).length) return 'Squares are set once the game starts';
    if(SquaresLogic.openFrom(state, now) === null) return 'There are no games left to take squares for';
    if(Array.isArray(cells) && !cells.length) return locked ? 'Take at least one square' : null;
    const taken = new Set();
    Object.entries(SquaresLogic.data(state).picks || {}).forEach(([id, pk]) => {
      if(id !== playerId && pk && Array.isArray(pk.cells)) pk.cells.forEach(c => taken.add(c));
    });
    return Sq.pickProblem(cells, p.grid, p.each, taken);
  }
  // Takes them, in place: the problem (nothing changed), or null.
  static take(state, playerId, cells, now){
    const why = SquaresLogic.takeProblem(state, playerId, cells, now);
    if(why) return why;
    const d = state.squares = SquaresLogic.data(state);
    d.picks = d.picks || {};
    if(!cells.length){ delete d.picks[playerId]; return null; }
    d.picks[playerId] = { cells: cells.slice().sort((a, b) => a - b), from: SquaresLogic.openFrom(state, now) };
    return null;
  }
  // An episode's digits, once it's locked (or has results): kept in the league, else the server's stamp; null before then.
  static digitsAt(state, ep, now){
    if(!ep || !(closedForPlay(ep, now) || EpisodeLogic.hasResults(ep))) return null;
    const kept = (SquaresLogic.data(state).digits || {})[ep.number];
    return kept || ep.squareDigits || null;
  }
  // The episodes in play whose digits the server draws now: locked (or with results) and not kept yet: [{ number, id }].
  static toDraw(state, now){
    if(!SquaresLogic.on(state)) return [];
    const kept = SquaresLogic.data(state).digits || {};
    return (state.episodes || []).filter(e => inPlay(state, e.number) && !kept[e.number] && (closedForPlay(e, now) || EpisodeLogic.hasResults(e))).map(e => ({ number: e.number, id: e.id }));
  }
  // An episode's pays (sequence/squares.js squaresPays: { pays, totals }), from its game's score as the server stamped it.
  static pays(state, ep, now){
    const p = SquaresLogic.parts(state);
    if(!p || !ep) return { pays: [], totals: {} };
    const holders = Sq.holdersOf(SquaresLogic.heldAt(state, ep.number));
    return Sq.squaresPays(p, ep.gameScore || null, { digits: SquaresLogic.digitsAt(state, ep, now), holders, regulation: state.statPeriods });
  }
  // Each seat's points over the game's episodes in play: Map playerId -> points.
  static totals(state){
    const out = new Map((state.players || []).map(p => [p.id, 0]));
    (state.episodes || []).filter(e => inPlay(state, e.number) && e.gameScore).forEach(ep => {
      Object.entries(SquaresLogic.pays(state, ep).totals).forEach(([id, n]) => out.set(id, roundPoints((out.get(id) || 0) + n)));
    });
    return out;
  }
  // Whether the next write has something to keep: the deal's seats once the game's first episode locks, a locked episode's digits.
  static due(state, now){
    if(!SquaresLogic.on(state)) return false;
    const p = SquaresLogic.parts(state);
    if(p && p.take === 'deal' && SquaresLogic.locked(state, now) && !SquaresLogic.data(state).dealt) return true;
    return SquaresLogic.toDraw(state, now).length > 0;
  }
  // Keeps it, in place (a write's: db.ts withLeagueLock): the deal's seats, each locked episode's digits as stamped. True when
  // anything changed.
  static settle(state, now){
    if(!SquaresLogic.on(state)) return false;
    const p = SquaresLogic.parts(state);
    const d = SquaresLogic.data(state);
    let changed = false;
    if(p && p.take === 'deal' && SquaresLogic.locked(state, now) && !d.dealt){
      d.dealt = { seats: SquaresLogic.seats(state) };
      changed = true;
    }
    SquaresLogic.toDraw(state, now).forEach(({ number }) => {
      const ep = state.episodes.find(e => e.number === number);
      if(!ep || !ep.squareDigits) return;
      d.digits = d.digits || {};
      d.digits[number] = ep.squareDigits;
      changed = true;
    });
    if(changed) state.squares = d;
    return changed;
  }
}
// The table of a squares game: each seat's pays added up (SquaresLogic.totals), most first.
class SquaresScoringStrategy {
  static compute(state){
    const totals = SquaresLogic.totals(state);
    const rows = state.players.map(p => {
      const total = totals.get(p.id) || 0;
      return { playerId: p.id, name: p.name, color: p.color, locked: total, bonus: 0, finale: 0, total, roster: [], formerRoster: [], squares: SquaresLogic.mine(state, p.id).length };
    });
    return rows.sort((a, b) => b.total - a.total);
  }
}
// ---------- PickOrder: the order a seat picked its team in (BACKLOG 1186) ----------
// What a team's captain goes by until somebody's named, and a first lineup and a bench as they fill. A draft by turns, a draw and an auction have it in
// their log (state.draftLog). A team made any other way had none: a private draft's sheet, a team of its own at its own pace, a late joiner's, one it was
// given; each keeps it on the seat as it lands (player.teamOrder). Kept, never worked out again: nothing that happens later changes who was picked first.
class PickOrder {
  /** A seat's picks as they land, after any it has already. */
  static keep(state, playerId, ids){
    const p = Core.getPlayer(state, playerId);
    if(!p || !Array.isArray(ids) || !ids.length) return;
    p.teamOrder = [...new Set([...(Array.isArray(p.teamOrder) ? p.teamOrder : []), ...ids])];
  }
  /** Whom it drafted, first pick first: [] where nothing kept it (a team made before this was). */
  static drafted(state, playerId){
    const p = Core.getPlayer(state, playerId);
    const log = (state.draftLog || []).filter(e => e.playerId === playerId).sort((a, b) => a.n - b.n).map(e => e.castawayId);
    return [...new Set([...log, ...((p && p.teamOrder) || [])])];
  }
  /** Everyone it has picked: its keepers, whom it drafted, then whoever has come in since, in the order they came. */
  static of(state, playerId){
    const since = ((state.midSeason && state.midSeason.log) || []).filter(tx => tx.playerId === playerId && tx.addedCastawayId).map(tx => tx.addedCastawayId);
    return [...new Set([...KeeperLogic.keptIds(state, playerId), ...PickOrder.drafted(state, playerId), ...since])];
  }
}
// A game whose lineups score moments: by the show's moments, or by a sport's stats (L3 part 2: its stat lines as its moments).
const lineupScores = g => g.score.by === 'moments' || g.score.by === 'stats';

class ActiveRosterLogic {
  // Points for one event type: the league's own value if set (the spec's points: settings.eventPoints, in a game that
  // scores by moments), else the catalog default. A type
  // explicitly set to 0 stays 0 (that's how a commissioner switches a category off), which is why
  // this tests for a number rather than using `||`. A game that doesn't score by moments (a Survival Pool that survives
  // by scoring asks whether a pick scored) has no points of its own: the catalog's.
  //
  // A league playing by a rulebook (settings.rulebook) scores nothing for a moment its rules don't have, whatever
  // its points say: a couch's own copy that stopped counting a moment (docs/PLAN-new-design.md step 6b part 3)
  // keeps the results it recorded, so counting it again is only switching it back on. Leagues on a show's format
  // or a ruleset copy are as they always were.
  // C7: `episode`, the episode it's scored in (only the card's moments that week count, score.only 'card': Spec.onlyAt; left out,
  // every moment the card's list names).
  // An episode's card (C7, score.only 'card': objectives and weeks won), as it scores: each of its moments and what ticking it is worth
  // then (pointsFor at that episode), in the card's order; null for a game without a card, [] for a card not chosen yet (a bot's or a
  // host's, before its stamp). Read-only: the page's card strip (docs/design-round/objectives-page.md).
  static cardAt(state, episode){
    const game = gameOf(state);
    if(!(game.score && game.score.by === 'moments' && game.score.only === 'card') || !Spec.cardOf(game)) return null;
    const choice = Spec.chosenCard(game.card) ? cardChoiceAt(state, episode) : undefined;
    if(Spec.chosenCard(game.card) && choice === undefined) return [];
    return (Spec.onlyAt(game, episode, choice) || []).map(id => ({ id, worth: ActiveRosterLogic.pointsFor(state, id, episode) }));
  }
  static pointsFor(state, type, episode){
    if(state.settings && state.settings.rulebook && !formatOf(state).events.some(e => e.id === type)) return 0;
    // Settings Round 3b (A17, BACKLOG 230): a moment this game's rules gained mid-season counts from the episode the game's rule
    // says (settings.momentsFrom, written when its rulebook gains it: db/rulebooks.js recordAddedMoments), so a moment nobody could
    // set a lineup for doesn't score weeks already played. Asked without an episode (a points table), it's its points.
    if(Number.isInteger(episode) && episode < momentFrom(state, type)) return 0;
    const game = gameOf(state);
    const score = game.score;
    // C5: only these moments count (score.only), and hits counted (score.hits): each moment's worth (Spec.momentWorth).
    if(score.by === 'moments' && (score.only !== undefined || score.hits !== undefined)){
      // C7 part 2: a card the bot chooses reads the episode's choice (cardChoiceAt).
      const choice = score.only === 'card' && Spec.botCard(game.card) ? cardChoiceAt(state, episode) : undefined;
      const def = formatOf(state).events.find(e => e.id === type);
      const at = Spec.onlyAt(game, episode, choice);
      const only = Array.isArray(at) ? at : score.only;
      // (One that stands in for a moment on the list is on it: the same thing happened.)
      const on = def && def.instead && Array.isArray(only) && only.includes(def.instead) ? [...only, type] : at;
      return Spec.momentWorth(score, type, defaultPointsFor(def, ownershipModeOf(state)), on);
    }
    const configured = score.by === 'moments' && score.points ? score.points[type] : undefined;
    if(typeof configured === 'number' && Number.isFinite(configured)) return configured;
    const def = formatOf(state).events.find(e => e.id === type);
    return defaultPointsFor(def, ownershipModeOf(state));
  }
  // Points for one recorded or implied event: its type's points, times its units when it counts more
  // than one (a `per` rule's count, formats/rules.js: 3 home runs, 6.67 innings). One unit is the type's
  // points exactly.
  static eventPoints(state, ev, episode){
    // One of a couch's own moments (Make it ours) counts only while the league's rules have it: following the
    // season's rulebook again leaves the couch's answers in place, scoring nothing, so Undo can count them again.
    if(ev && ev.couch && !formatOf(state).events.some(e => e.id === ev.type)) return 0;
    const units = ev && Number.isFinite(ev.units) && ev.units > 0 ? ev.units : 1;
    const points = ActiveRosterLogic.pointsFor(state, ev.type, episode);
    if(units === 1) return points;
    // A per-amount moment's unit (the rulebook's `per`, compiled as the event's `unit`): the amount counts per that many.
    const def = formatOf(state).events.find(e => e.id === ev.type);
    const unit = def && Number.isFinite(def.unit) && def.unit > 0 ? def.unit : 1;
    return Math.round(points * units / unit * 1000) / 1000;
  }
  // An episode's moments (episodeEvents) as the scoring sequence reads them: each { castawayId, points } at the game's points, in
  // order. Worked out once an episode for every seat (compute's `pre.scored`).
  // C7: `episode`, the one they're in (its card's moments, where only they count).
  // A14 part 5: the top scorer's twist on one moment that episode, on its lines (step 2: each such moment's points, or a hit's worth,
  // times the twist's), never on the moment's own points (eventPoints: a castaway's stats read those, and a player's choice
  // mustn't move them).
  static scoredEvents(state, events, episode){
    const twist = TwistLogic.at(state, episode);
    const on = twist && twist.moment ? twist : null;
    const times = (ev, n) => (on && ev.type === on.moment ? Seq.round(n * on.times) : n);
    // C5: counting each objective once (score.hits 'pick' or 'objective'), each moment's id and what a hit on it is worth.
    const hits = ActiveRosterLogic.hits(state);
    if(hits === 'pick' || hits === 'objective'){
      const worth = new Map();
      const of = ev => { if(!worth.has(ev.type)) worth.set(ev.type, ev.couch && !formatOf(state).events.some(e => e.id === ev.type) ? 0 : ActiveRosterLogic.pointsFor(state, ev.type, episode)); return worth.get(ev.type); };
      return events.map(ev => ({ castawayId: ev.castawayId, points: times(ev, ActiveRosterLogic.eventPoints(state, ev, episode)), type: ev.type, worth: times(ev, of(ev)) }));
    }
    return events.map(ev => ({ castawayId: ev.castawayId, points: times(ev, ActiveRosterLogic.eventPoints(state, ev, episode)) }));
  }
  // An episode's moments at the game's points as step 2 reads them, or null when it has none yet: a game scored by a sport's stats,
  // its stat lines' (StatsLogic.scored, L3 part 2); else its moments (`events`, else episodeEvents) when it has any.
  static episodeScored(state, ep, events){
    if(StatsLogic.on(state)) return StatsLogic.scored(state, ep);
    const evs = events || ActiveRosterLogic.episodeEvents(state, ep);
    return evs.length ? ActiveRosterLogic.scoredEvents(state, evs, ep.number) : null;
  }
  // C5: how a game scored by moments counts hits (score.hits: every, pick, objective), or null (by points, every game before C5).
  static hits(state){
    const score = gameOf(state).score;
    return score.by === 'moments' && score.hits !== undefined ? score.hits : null;
  }
  // A lineup's starters (the spec's count.start) and its bench (the rest of the team); none outside a Weekly Lineup.
  // `number`: in that episode, where no more than half of who's left ever start (count.upTo 'half'; the user's yes, 2026-12-31): with five or four going into it, two; with three,
  // one. From the episodes before it alone, so it's the same before it airs and after. Said by nothing: the number a lineup's made for.
  static activeSlots(state, number){
    const g = gameOf(state);
    const start = g.get.by === 'draft' && g.count && g.count.start ? g.count.start : 0;
    return start && g.count.upTo === 'half' && Number.isInteger(number) ? Math.min(start, Math.max(1, Math.floor(AnswerLogic.goingInto(state, number).of / 2))) : start;
  }
  /** A lineup as it plays in an episode fewer start in: its first ones still in. (Kept as it was set: who's gone may not be known to whoever set it, and it can be put right.) */
  static firstOf(state, ep, playerId, ids){
    const slots = ActiveRosterLogic.activeSlots(state, ep.number);
    if(ids.length <= slots || slots === ActiveRosterLogic.activeSlots(state)) return ids;
    const held = ActiveRosterLogic.heldFor(state, playerId, ep.number);
    const can = ids.filter(id => ActiveRosterLogic.carriesInto(state, id, playerId, ep.number, held));
    return (can.length ? can : ids).slice(0, slots);
  }
  static benchSlots(state){
    const g = gameOf(state);
    return g.get.by === 'draft' && g.count && g.count.start ? Math.max(0, (g.get.each || 0) - g.count.start) : 0;
  }

  // ---- scoring that combines, per lineup (docs/PLAN-start-a-game-gpt.md step A9 part 2) ----
  // Best ball's n (the spec's count.best: your best n each episode, no lineups), else 0.
  static bestOf(state){
    const g = gameOf(state);
    return g.get.by === 'draft' && g.count && g.count.best ? g.count.best : 0;
  }
  // A team's captain (the spec's score.captain): what their points multiply by, else 0 (no captain in this game). One of a lineup's
  // starters, or anyone on a team with no lineup: a sport's that all counts (BACKLOG 471, 13: DraftKings' Showdown captain), and best
  // ball's (1186: doubled first, then the best few count).
  static captainTimes(state){
    const g = gameOf(state);
    return lineupScores(g) && g.score.captain && ((g.count && g.count.start) || ActiveRosterLogic.bestOf(state) || StatsLogic.wholeTeam(state)) ? g.score.captain.times : 0;
  }
  // Whether the game's lineups score any way but plainly (a captain, best ball, points that multiply by when, group slots: A10
  // part 1): compute's own path. A plain lineup keeps the arithmetic it always had.
  // `but` 'captain': by anything besides one.
  static combines(state, but){
    const g = gameOf(state);
    // L3 part 2: a sport's stats always (their lines are no moments of the show's to list).
    if(g.score.by === 'stats') return true;
    return g.score.by === 'moments' && (!!ActiveRosterLogic.bestOf(state) || (but !== 'captain' && !!ActiveRosterLogic.captainTimes(state)) || Array.isArray(g.score.times) || !!GroupSlotLogic.config(state) || !!joinedFactors(state) || !!TwistLogic.of(state));
  }
  // What an episode's points multiply by (the spec's score.times): each window it's in, together -- an episode, a run of them,
  // a phase of the season, the finale -- else 1. A phase counts from where data says it starts (state.phaseStarts, the desk's:
  // RosterLogic.settlePhases) to where the next one known does, once this copy is up to the episode before its start (as a
  // phase window shows: nobody behind learns a phase began); the finale is the episode that ended the season (finaleEpisodeOf),
  // known once its results are. Scoring only reads episodes with results, so the guard never changes a score. C3: each window is a
  // factor of the one multiplier piece, on 'when' (Spec.multipliersOf, Seq.factorOf: Seq.inWindow says whether it's in it).
  static timesFor(state, number){
    const list = gameOf(state).score.times;
    // A14 part 5: the top scorer's twist on every point that episode, a factor beside the spec's windows (TwistLogic.timesAt).
    const twist = gameOf(state).score.by === 'moments' ? TwistLogic.timesAt(state, number) : 1;
    if(!Array.isArray(list) || !lineupScores(gameOf(state))) return twist;
    const seen = SpoilerLogic.latestWithResults(state);
    const starts = Object.values(state.phaseStarts || {}).filter(n => Number.isInteger(n) && n <= seen + 1);
    const inPhase = id => {
      const from = state.phaseStarts && state.phaseStarts[id];
      if(!Number.isInteger(from) || from > seen + 1 || number < from) return false;
      const next = starts.filter(n => n > from);
      return !next.length || number < Math.min(...next);
    };
    let finale;
    const finaleNumber = () => {
      if(finale === undefined){ const f = finaleEpisodeOf(state); finale = f ? f.number : null; }
      return finale;
    };
    const facts = { episode: number, phase: inPhase, finale: finaleNumber };
    let x = 1;
    Spec.multipliersOf(gameOf(state)).forEach(f => { if(f.on === 'when') x *= Seq.factorOf(f, facts); });
    return x * twist;
  }
  // The mid-season log as a seat's lineups read it: a move its seat made while ahead of the move's episode (a log entry's `seen`:
  // MidSeasonLogic.log) counts from after the seat's own mark then, so a week the seat had played keeps who it fielded.
  static movesFor(state){
    const log = (state.midSeason && state.midSeason.log) || [];
    const ahead = tx => Number.isInteger(tx.seen) && Number.isInteger(tx.episode) && tx.seen > tx.episode;
    return log.some(ahead) ? log.map(tx => ahead(tx) ? { ...tx, episode: tx.seen } : tx) : log;
  }
  // Who a seat held for episode `number` (a Set of ids): who it holds now, with each of its moves from that episode on taken back
  // (Seq.heldAt on the mid-season log, as movesFor reads it). A move nothing logged (the draft, a roster set by hand) stands for
  // every episode.
  static heldFor(state, playerId, number){
    return Seq.heldAt(Core.ownedCastawayIds(state, playerId), ActiveRosterLogic.movesFor(state), playerId, number);
  }
  // Whom a seat had let go by episode `number`, as the log has it (a Set of ids): dropped in a move that counts before it (logged
  // at an earlier episode: a move made after episode k counts from k + 1) and not brought back by one since. Only what the log
  // says: a roster changed by hand, which nothing logged, lets nobody go here.
  static letGoBefore(state, playerId, number){
    const gone = new Set();
    for(const tx of ActiveRosterLogic.movesFor(state)){
      if(tx.playerId !== playerId || !Number.isInteger(tx.episode) || tx.episode >= number) continue;
      if(tx.droppedCastawayId) gone.add(tx.droppedCastawayId);
      if(tx.addedCastawayId) gone.delete(tx.addedCastawayId);
    }
    // Step 2.4 (docs/PLAN-sports-ready.md): someone on IR for the episode is out of its lineup as someone let go is (IrLogic.onFor).
    IrLogic.onFor(state, playerId, number).forEach(id => gone.add(id));
    return gone;
  }
  // The team a player held for an episode (best ball, which has no lineups to store it): who they hold now, with every move
  // from that episode on taken back, newest first (the mid-season log: a move made after episode k counts from k + 1, as the
  // spoiler view and the waiver weeks have it), less anyone out before it. In the cast's order.
  static teamFor(state, ep, playerId){
    const team = ActiveRosterLogic.heldFor(state, playerId, ep.number);
    // Step 2.4: nor anyone on IR for it.
    const ir = IrLogic.onFor(state, playerId, ep.number);
    const stints = StintLogic.at(state);
    return state.castaways.filter(c => team.has(c.id) && !ir.has(c.id) && stints.playedIn(c, ep.number)).map(c => c.id);
  }
  // One player's points for one episode, as the game counts them: { total, lines: [{ castawayId, points, counted, captain }],
  // captain, times, slots }. A lineup's starters, a captain's points times its multiplier; best ball's whole team, its best n
  // counted; a game's group slots (A10 part 1: GroupSlotLogic.episodeLines, each slot's group's points); and the episode's own
  // multiplier (timesFor) on all of it. `pre`: what the caller has worked out already for the episode (compute, every player):
  // its multiplier, its moments at the game's points (`scored`: scoredEvents; else its `events`, scored here), group slots' index,
  // and the captains it has worked out so far (`captains`, a Map: captainFor).
  // The scoring sequence's steps 1 to 4 for one seat and one episode (C2 part 1): what counts (the starters, or best ball's whole
  // team), each holding's moments, times its captain's and the episode's multiplier (C3: and the factor for how it joined, where the
  // game has one: `pre.joined`, `pre.stints` the walk's), then best ball's best n with the group slots' lines beside them.
  static episodeScore(state, ep, playerId, pre){
    const best = ActiveRosterLogic.bestOf(state);
    // Each holding once (C2 part 2: a stored lineup listing a starter twice, which validateLineup refuses, scores them once).
    // C5: a pick each episode scored by what they do holds that episode's picks.
    // L3 part 2: a draft scored by a sport's stats whose whole team counts holds its team, as best ball does, every line counted.
    const team = best || StatsLogic.wholeTeam(state);
    // L8 part 1's engine items: a lineup locking at each game's start, a slate's week game by game, each game's moments of whoever was
    // in the lineup when it started (gameHeld); everyone who counted in any of them is a line.
    const each = !team && gameOf(state).get.by !== 'pick' && ep.statGames && typeof ep.statGames === 'object' ? ActiveRosterLogic.gameHeld(state, ep, playerId) : null;
    const held = gameOf(state).get.by === 'pick' ? PickEmLogic.picked(PickEmLogic.pickFor(state, ep.id, playerId)) : team ? ActiveRosterLogic.teamFor(state, ep, playerId) : each ? [...each.values()].flatMap(s => [...s]) : ActiveRosterLogic.lineupFor(state, ep.id, playerId);
    const ids = [...new Set(held)];
    const captain = ActiveRosterLogic.captainFor(state, ep.id, playerId, pre && pre.captains);
    const times = pre && pre.times !== undefined ? pre.times : ActiveRosterLogic.timesFor(state, ep.number);
    const scored = each ? StatsLogic.scoredByGame(state, ep).flatMap(([event, moments]) => moments.filter(m => each.get(event).has(m.castawayId)))
      : (pre && pre.scored) || ActiveRosterLogic.episodeScored(state, ep, pre && pre.events) || [];
    const raw = Seq.momentRaw(ids, scored, ActiveRosterLogic.hits(state));
    // The captain's factor (C3: the one multiplier piece, on 'captain').
    const cap = { on: 'captain', times: captain ? ActiveRosterLogic.captainTimes(state) : 1 };
    const joined = pre && pre.joined !== undefined ? pre.joined : joinedFactors(state);
    const mine = joined ? ((pre && pre.stints && pre.stints.get(playerId)) || Seq.stints(Core.ownedCastawayIds(state, playerId), state.midSeason && state.midSeason.log, playerId)) : null;
    const joinedOf = id => { const s = mine.find(x => x.id === id && Seq.heldIn(x, ep.number)); return s ? joinedTimesOf(joined, s) : 1; };
    const factors = id => joined ? [Seq.factorOf(cap, { captain: id === captain }), times, joinedOf(id)] : [Seq.factorOf(cap, { captain: id === captain }), times];
    const lines = ids.map(id => ({ castawayId: id, points: Seq.multiply(raw.get(id), factors(id)), counted: false, captain: id === captain }));
    // Best ball: the n highest count (a tie can't change the total; the cast's order breaks it). A lineup: every starter.
    if(best && SlotLogic.on(state)) SlotLogic.countBest(state, lines, best);
    else Seq.best(lines, best);
    const slots = GroupSlotLogic.scoredLines(state, ep, playerId, scored, times, pre && pre.slots);
    const total = Seq.episodeTotal(lines, slots);
    return { total, lines, captain, times, slots };
  }

  // ---- weekly lineups ----
  // Lineups are stored PER EPISODE (`episode.lineups[playerId] = castawayId[]`), never as one
  // mutable "current active set" plus a separate snapshot. That's the whole point, and it makes the
  // retroactive-scoring bug the plan warns about structurally impossible rather than merely avoided:
  // last week's lineup lives on last week's episode object, so editing this week's cannot reach back
  // and change what last week scored. There is no single "current" set to drift out of sync.
  //
  // `episode.lineupsLocked` is a SEPARATE, EXPLICIT commissioner action -- deliberately NOT derived
  // from "does this episode have eliminations yet" the way EpisodeLogic.ensureUpcoming infers "has
  // this episode happened". Deriving it would be backwards: the lock is meant to land BEFORE the
  // episode airs (you commit your lineup without knowing the outcome), while eliminations are
  // entered after, so a derived lock would leave a window in which someone could rewrite their
  // lineup already knowing what happened.
  // A player who never set a lineup for this episode fields their most recent earlier one -- only
  // whom they held for it and is still in the game (carriesInto), capped at the active slots. Resolved at READ time, so it holds however the
  // episodes came to exist (carryForwardLineups only copies at creation, and misses an episode created
  // before the previous lineup was set). Once set for an episode, even to empty, that's what counts.
  // "Held for it" is as of THAT episode, never as of now (BACKLOG 57, 2026-11-14): a week already played keeps whoever was fielded
  // in it when its seat lets them go later, so points never move without new results. It read who the seat holds now, and replacing
  // a starter took their points out of every week carried from the lineup they were in.
  // A lineup SET for an episode leaves out whoever its seat let go before that episode (BACKLOG 69, 2026-11-14: letGoBefore, the
  // log's say alone): a gap to fill, as a carried one leaves, never someone scoring for a team that no longer holds them (a live
  // game saves every seat's next lineup as the episode is made, so a swap before it airs left the old starter in it). Read, never
  // written: taking the move back brings them back, and a viewer who hasn't seen the move still sees them.
  static lineupFor(state, epId, playerId){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return [];
    if(ep.lineups && Object.prototype.hasOwnProperty.call(ep.lineups, playerId)){
      const set = ep.lineups[playerId] || [];
      const bk = ep.lineupBackups && ep.lineupBackups[playerId];
      if(!bk && (!set.length || (!((state.midSeason && state.midSeason.log) || []).length && !IrLogic.moves(state).length))) return ActiveRosterLogic.firstOf(state, ep, playerId, set);
      const gone = ActiveRosterLogic.letGoBefore(state, playerId, ep.number);
      const kept0 = gone.size && set.some(id => gone.has(id)) ? ActiveRosterLogic.inPlace(state, ep, playerId, set, -Infinity).filter(id => !gone.has(id)) : set;
      return bk ? ActiveRosterLogic.withBackups(state, ep, playerId, kept0, bk) : ActiveRosterLogic.firstOf(state, ep, playerId, kept0);
    }
    return ActiveRosterLogic.carriedLineup(state, ep, playerId);
  }
  // Backups (E3, the user 2026-12-08): a lineup set ahead without spoilers by a seat behind names its bench in order, and for each
  // starter gone before the episode (gone home before it, or let go) the next backup who carries into it takes the spot; a spot stays
  // empty only when every backup is gone too. `bk`: { order, size } (size: how many it started, which may count someone the lineup route
  // left out because they were already off the team). A read rule like carriedLineup's: nothing is written at the lock, and a viewer at
  // an earlier mark (GhostLogic.viewFor) sees the starters as chosen.
  static withBackups(state, ep, playerId, set, bk){
    const held = ActiveRosterLogic.heldFor(state, playerId, ep.number);
    const kept = set.filter(cid => ActiveRosterLogic.carriesInto(state, cid, playerId, ep.number, held));
    const slots = ActiveRosterLogic.activeSlots(state, ep.number) || Infinity;
    const room = Math.min(Number.isInteger(bk.size) ? bk.size : set.length, slots) - kept.length;
    if(!(room > 0)) return ActiveRosterLogic.firstOf(state, ep, playerId, kept);
    const order = Array.isArray(bk.order) ? bk.order : [];
    return kept.concat(order.filter(cid => !kept.includes(cid) && ActiveRosterLogic.carriesInto(state, cid, playerId, ep.number, held)).slice(0, room));
  }
  /** The starters a lineup's backups put in for an episode (withBackups): [] when none came in. For the reveal's "so Joe started". */
  static backupsIn(state, epId, playerId){
    const ep = state.episodes.find(e => e.id === epId);
    const bk = ep && ep.lineupBackups && ep.lineupBackups[playerId];
    if(!bk) return [];
    const chosen = new Set((ep.lineups && ep.lineups[playerId]) || []);
    return ActiveRosterLogic.lineupFor(state, epId, playerId).filter(cid => !chosen.has(cid));
  }
  /** A lineup's backups set (or taken away with null): the bench in the order they'd come in, and how many it started. */
  static setBackups(state, epId, playerId, order, size){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return false;
    if(order === null){
      if(ep.lineupBackups) delete ep.lineupBackups[playerId];
      return true;
    }
    ep.lineupBackups = { ...(ep.lineupBackups || {}), [playerId]: { order: [...order], size } };
    return true;
  }
  // The lineup a player carries into an episode from their most recent earlier one (lineupFor's, for one not set for it).
  static carriedLineup(state, ep, playerId){
    const earlier = state.episodes
      .filter(e => e.number < ep.number && e.lineups && Object.prototype.hasOwnProperty.call(e.lineups, playerId))
      .sort((a,b) => b.number - a.number)[0];
    if(!earlier) return [];
    const held = ActiveRosterLogic.heldFor(state, playerId, ep.number);
    const slots = ActiveRosterLogic.activeSlots(state, ep.number) || undefined;
    const was = earlier.lineups[playerId] || [], now = ActiveRosterLogic.inPlace(state, ep, playerId, was, earlier.number, held);
    const kept = now.filter(cid => ActiveRosterLogic.carriesInto(state, cid, playerId, ep.number, held)).slice(0, slots);
    // (One that had been short, with too few of them left in, is full again once somebody's come in as you go: inPlace hands back its own list where nobody has.)
    // (Fewer may have started than can now, where no more than half of who's left do and somebody's back in: it fills to what starts.)
    return kept.concat(ActiveRosterLogic.benchFill(state, ep, playerId, held, kept, Math.min(now === was && gameOf(state).count.upTo !== 'half' ? was.length : Infinity, slots === undefined ? Infinity : slots) - kept.length));
  }
  // Till 2026-12-26 the next episode of a game was made with a copy of everybody's last lineup in it, gap and all: "set", for nobody who'd set it (carryForwardLineups). Those of
  // the one still to be played that are no more than that copy are let go, so they carry in as they're read, always full. Once, as a game goes over to replacing as you go.
  static dropCopies(state, now){
    const full = state.settings && state.settings.benchFill, slots = ActiveRosterLogic.activeSlots(state);
    const ep = (state.episodes || []).filter(e => !EpisodeLogic.hasResults(e) && !closedForPlay(e, now)).sort((a, b) => a.number - b.number)[0];
    const prev = ep && state.episodes.find(e => e.number === ep.number - 1);
    if(!Number.isInteger(full) || !(slots > 0) || !prev || !prev.lineups || !ep.lineups || ep.number < full) return;
    for(const playerId of Object.keys(ep.lineups)){
      const set = ep.lineups[playerId] || [], had = prev.lineups[playerId];
      if(!had || set.length >= slots || GhostLogic.isCatchingUp(state, playerId)) continue;
      const copy = had.filter(cid => ActiveRosterLogic.carriesInto(state, cid, playerId, ep.number));
      if(copy.length !== set.length || copy.some((cid, i) => cid !== set[i])) continue;
      delete ep.lineups[playerId];
      // (A gap from longer ago is in the lineup before it too, so carrying that in would only have it again.)
      const now = ActiveRosterLogic.carriedLineup(state, ep, playerId);
      const more = ActiveRosterLogic.benchFill(state, ep, playerId, ActiveRosterLogic.heldFor(state, playerId, ep.number), now, slots - now.length);
      if(more.length) ep.lineups[playerId] = now.concat(more);
    }
  }
  // Whoever came in for a starter as you go (AsYouGoLogic) stands where they stood: "Kilby's in for Brady" is Brady's place in the lineup too, till the
  // seat sets another. `ids`: a lineup from episode `from` (one set for this episode: from before anything). Only those moves: one a waiver week made
  // leaves a gap, as it always has, so no lineup already played reads another way.
  static inPlace(state, ep, playerId, ids, from, held){
    const moves = ActiveRosterLogic.movesFor(state).filter(tx => tx.playerId === playerId && AsYouGoLogic.isOne(tx) && tx.episode >= from && tx.episode < ep.number && tx.droppedCastawayId && tx.addedCastawayId);
    if(!moves.length) return ids;
    const has = held || ActiveRosterLogic.heldFor(state, playerId, ep.number);
    const next = id => { const tx = moves.find(m => m.droppedCastawayId === id); return tx ? tx.addedCastawayId : null; };
    const out = [];
    ids.forEach(id => {
      let who = id;
      for(let k = 0; k < moves.length && !has.has(who) && next(who); k++) who = next(who);
      if(!out.includes(who) && (who === id || !ids.includes(who))) out.push(who);
    });
    return out;
  }
  // Settings Round 3b (BACKLOG 165): an empty starting slot fills from the bench by itself, where the game says so
  // (settings.benchFill: the first episode it does it in, from when it was turned on, so no week already played moves). Only the
  // slots a starter left (gone home, let go, on IR) and the seat didn't fill by setting a lineup: the first on their bench in
  // draft order, then whoever else they hold, still in. [] when it's off. `vacated`: how many slots the carried lineup lost.
  static benchFill(state, ep, playerId, held, kept, vacated){
    const from = state.settings && state.settings.benchFill;
    if(!Number.isInteger(from) || ep.number < from || !(vacated > 0)) return [];
    const order = new Map(PickOrder.drafted(state, playerId).map((id, i) => [id, i]));
    const bench = [...held]
      .filter(cid => !kept.includes(cid) && ActiveRosterLogic.carriesInto(state, cid, playerId, ep.number, held))
      .sort((a, b) => (order.has(a) ? order.get(a) : Infinity) - (order.has(b) ? order.get(b) : Infinity));
    return bench.slice(0, vacated);
  }
  /** The starters the bench filled for a seat this episode (BACKLOG 165's "filled for you"): [] when none, or it was set by hand. */
  static filledFor(state, epId, playerId){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep || (ep.lineups && Object.prototype.hasOwnProperty.call(ep.lineups, playerId))) return [];
    const earlier = state.episodes
      .filter(e => e.number < ep.number && e.lineups && Object.prototype.hasOwnProperty.call(e.lineups, playerId))
      .sort((a,b) => b.number - a.number)[0];
    if(!earlier) return [];
    const was = new Set([...(earlier.lineups[playerId] || []), ...ActiveRosterLogic.inPlace(state, ep, playerId, earlier.lineups[playerId] || [], earlier.number)]);
    return ActiveRosterLogic.carriedLineup(state, ep, playerId).filter(cid => !was.has(cid));
  }
  // Whether a starter from an earlier lineup carries into episode `number`: held by the seat for that episode (heldFor: let go
  // before it, they don't; let go after it, they still do), and not
  // eliminated before it. An eliminated starter leaves their slot EMPTY rather than sitting in it
  // scoring nothing -- the player sees a gap to fill. (Someone voted out IN episode `number` itself
  // still carries: they played it. validateLineup allows them for the same reason.) `held`: heldFor's, for a caller with it in hand.
  static carriesInto(state, castawayId, playerId, number, held){
    const c = Core.getCastaway(state, castawayId);
    if(!c || !(held || ActiveRosterLogic.heldFor(state, playerId, number)).has(castawayId)) return false;
    // Step 2.4: nor someone on IR for it.
    if(IrLogic.onFor(state, playerId, number).has(castawayId)) return false;
    return !StintLogic.goneBefore(state, c, number);
  }
  /** True when this episode's lineup was carried over from an earlier one rather than set for it. */
  static lineupIsCarried(state, epId, playerId){
    const ep = state.episodes.find(e => e.id === epId);
    return !!ep && !(ep.lineups && Object.prototype.hasOwnProperty.call(ep.lineups, playerId));
  }
  // Locked once the episode starts airing (ep.airsAt, stamped by the server from the season's
  // schedule -- src/lib/server/air-times.ts), once it has results (a league whose season has no
  // schedule), or when a commissioner locked it by hand (the same fallback, kept for old leagues).
  // L8 part 1's engine items: a lineup locking at each game's start locks the episode at its last game's start (each holding at its
  // own: heldLocked).
  static isLineupLocked(state, epId, now){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return false;
    if(EpisodeLogic.hasResults(ep)) return true;
    const last = ActiveRosterLogic.eachGame(state, ep) ? ActiveRosterLogic.lastStartOf(ep) : null;
    if(last !== null) return !!ep.lineupsLocked || (now || Date.now()) >= last;
    return closedForPlay(ep, now);
  }

  // ---- a lineup that locks at each game's start (L8 part 1's engine items: the spec's closes 'game') ----
  // The server stamps each episode's games (`ep.gameStarts`: event id to { at, until }, its start and the end of its day in the East)
  // and each holding's games in it (`ep.holdingGames`: castaway id to event ids), never saved (air-times.ts stampSportLocks). A holding
  // locks at its own game's start for the rest of that day (nobody moves in or out of the lineup while it's locked: Yahoo's daily
  // lineups, so one place in it isn't counted twice in a day), and each game counts for whoever was in the lineup when it started.
  // Every lineup set is kept with its time (`ep.lineupsAt[playerId]`: [{ at, ids }] in order, the latest also `ep.lineups` as ever),
  // so a change mid-week counts from the next game to start; a set no game started after is replaced by the next. The episode locks
  // at its last game's start (isLineupLocked). Kept open past its start by whoever runs the game (openPastAir), or with no games
  // stamped (no schedule, a league at its own pace), it plays as one lineup, as at the start.
  static eachGame(state, ep){
    return !!ep && gameOf(state).closes === 'game' && !ep.openPastAir && !!ep.gameStarts && typeof ep.gameStarts === 'object' && Object.keys(ep.gameStarts).length > 0;
  }
  // The episode's last game's start (ms), or null.
  static lastStartOf(ep){
    const t = Object.values(ep.gameStarts || {}).map(g => Date.parse(g && g.at)).filter(Number.isFinite);
    return t.length ? Math.max(...t) : null;
  }
  // Whether a holding is locked now: one of its games in the episode has started and its day isn't over.
  static heldLocked(ep, castawayId, now){
    const t = now || Date.now();
    return ((ep.holdingGames && ep.holdingGames[castawayId]) || []).some(e => {
      const g = ep.gameStarts && ep.gameStarts[e];
      return !!g && t >= Date.parse(g.at) && t < Date.parse(g.until);
    });
  }
  // The lineup a player had in force at instant `t` (ms): the last they set before it; before their first set this episode, the one
  // set for it, else the one they carried in. Less anyone the seat had let go by `t` (letGoAt: idea 209, BACKLOG 69's residual,
  // docs/PLAN-sports-ready.md step 1.6): a lineup that locks game by game keeps its timed log as set, and a player dropped mid-week
  // still counts in the games he played for them, never in a later one, nor for two seats once someone claims him.
  static lineupAt(state, ep, playerId, t){
    const log = ep.lineupsAt && ep.lineupsAt[playerId];
    const before = Array.isArray(log) ? log.filter(x => Date.parse(x.at) < t) : [];
    const set = ep.lineups && Object.prototype.hasOwnProperty.call(ep.lineups, playerId) && !(Array.isArray(log) && log.length);
    const ids = before.length ? (before[before.length - 1].ids || []) : set ? (ep.lineups[playerId] || []) : ActiveRosterLogic.carriedLineup(state, ep, playerId);
    const gone = ActiveRosterLogic.letGoAt(state, playerId, t);
    return gone.size && ids.some(id => gone.has(id)) ? ids.filter(id => !gone.has(id)) : ids;
  }
  // Whom a seat had let go by instant `t` (ms; a Set of ids): dropped in a move made before it and not brought back by one since,
  // by the log's own times (letGoBefore's, by the instant rather than the episode: a game that starts mid-week).
  static letGoAt(state, playerId, t){
    const gone = new Set();
    for(const tx of ActiveRosterLogic.movesFor(state)){
      if(tx.playerId !== playerId) continue;
      const at = Date.parse(tx.at);
      if(!Number.isFinite(at) || at >= t) continue;
      if(tx.droppedCastawayId) gone.add(tx.droppedCastawayId);
      if(tx.addedCastawayId) gone.delete(tx.addedCastawayId);
    }
    // Step 2.4: and anyone on IR by then, by the move's own time.
    IrLogic.onAt(state, playerId, t).forEach(id => gone.add(id));
    return gone;
  }
  // Each game's counted holdings for a player (Map event id -> Set of castaway ids: the lineup in force at its start; a game with no
  // start stamped, the lineup as it stands), or null when the episode plays as one lineup.
  static gameHeld(state, ep, playerId){
    if(!ActiveRosterLogic.eachGame(state, ep) || !ep.statGames || typeof ep.statGames !== 'object') return null;
    return new Map(Object.keys(ep.statGames).map(event => {
      const g = ep.gameStarts[event];
      const t = g ? Date.parse(g.at) : NaN;
      return [event, new Set(Number.isFinite(t) ? ActiveRosterLogic.lineupAt(state, ep, playerId, t) : ActiveRosterLogic.lineupFor(state, ep.id, playerId))];
    }));
  }
  // Returns null if the lineup is acceptable, else a human-readable reason. Like blind draft (and
  // unlike most of this file) this reports WHY rather than silently no-opping -- a rejected lineup is
  // something the player needs to understand and fix.
  static validateLineup(state, epId, playerId, castawayIds, now){
    if(!piecesOf(state).hasActiveRoster) return 'This league type has no active roster';
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return 'No such episode';
    if(ActiveRosterLogic.isLineupLocked(state, epId, now)){
      // A sport's lineup its day or week locked before its own game (closedForPlay's ep.locksAt): the episode hasn't started, and
      // saying so sent people looking for a game that hadn't begun (BACKLOG 76).
      const closes = gameOf(state).closes;
      const early = (closes === 'daily' || closes === 'weekly') && !ep.lineupsLocked && !!ep.airsAt && (now || Date.now()) < Date.parse(ep.airsAt) && !EpisodeLogic.hasResults(ep);
      return early ? `This ${closes === 'daily' ? 'day' : 'week'}'s lineups are locked -- its first game has started` : 'This episode has started -- lineups are locked';
    }
    if(!inPlay(state, ep.number)){
      const start = startEpisode(state);
      if(start === null) return "This game hasn't started: it waits for its phase of the season";
      return ep.number < start ? 'This league starts at episode ' + start : 'This game ended with episode ' + endEpisode(state);
    }
    if(!Core.getPlayer(state, playerId)) return 'No such player';
    const over = KnockoutLogic.moveProblem(state, playerId, ep.number);
    if(over) return over;
    const ids = Array.isArray(castawayIds) ? castawayIds : [];
    if(new Set(ids).size !== ids.length) return 'Same castaway listed twice';
    const slots = ActiveRosterLogic.activeSlots(state);
    // "At most", not "exactly": late in a season a player may own fewer surviving castaways than they
    // have slots, and they shouldn't be blocked from fielding what they do have.
    if(ids.length > slots) return 'At most ' + slots + ' active castaway' + (slots === 1 ? '' : 's');
    for(const id of ids){
      const c = Core.getCastaway(state, id);
      if(!c) return 'Unknown castaway in lineup';
      // Ownership is the only real constraint. Eliminated castaways are deliberately still allowed:
      // someone voted out in THIS episode was on the field for it and may well have earned events
      // before going, so excluding them would lose real points.
      if(!ownerListOf(c).includes(playerId)) return c.name + " isn't on your roster";
    }
    // Step 2.4 (docs/PLAN-sports-ready.md): nobody on IR for the episode starts.
    const ir = IrLogic.onFor(state, playerId, ep.number);
    const hurt = ids.find(id => ir.has(id));
    if(hurt) return Core.getCastaway(state, hurt).name + ' is on IR: bring them back to start them';
    // Cast properties (chunk 5): everyone in a lineup with slots has an open slot that takes them.
    const unslotted = SlotLogic.problem(state, ids, ep.number);
    if(unslotted) return unslotted;
    // L8 part 1's engine items: a lineup locking at each game's start never moves anyone whose game has started today, in or out
    // (impeccable clarify: who, why, and when it frees up).
    if(ActiveRosterLogic.eachGame(state, ep)){
      const had = ActiveRosterLogic.lineupFor(state, epId, playerId);
      const moved = [...had.filter(id => !ids.includes(id)), ...ids.filter(id => !had.includes(id))];
      const stuck = moved.find(id => ActiveRosterLogic.heldLocked(ep, id, now));
      if(stuck) return Core.getCastaway(state, stuck).name + "'s game has started: they stay " + (had.includes(stuck) ? 'in' : 'out of') + " your lineup until the day's over";
    }
    return null;
  }
  // `now` (ms) is a check's; a write's is the clock's.
  static setLineup(state, epId, playerId, castawayIds, now){
    if(ActiveRosterLogic.validateLineup(state, epId, playerId, castawayIds, now)) return false;
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep.lineups) ep.lineups = {};
    // L8 part 1's engine items: a lineup locking at each game's start keeps each set with its time (eachGame, above).
    if(ActiveRosterLogic.eachGame(state, ep)) ActiveRosterLogic.logLineup(ep, playerId, castawayIds, now || Date.now());
    ep.lineups[playerId] = [...castawayIds];
    // BACKLOG 469 (h): set by the seat now, no longer the one its draft filled (bot-logic.js draftFill marks that one after this).
    if(ep.draftFilled && ep.draftFilled[playerId]) delete ep.draftFilled[playerId];
    return true;
  }

  // ---- a team's captain (A9 part 2: the spec's score.captain; BACKLOG 1186: one rule for every kind of game) ----
  // There's always one, and nobody has to do anything: until a seat names somebody it's the first it picked who's playing that episode
  // (PickOrder: the order it picked in, never points so far, which would give everybody the same captain and could change who it was
  // when a result's put right). Whoever it names stays captain until it names another; an episode they've gone home before, or sit out
  // of its lineup, is its next pick's who's playing.
  //
  // Named per episode, like the lineup (`episode.captains[playerId] = castawayId`; null: back to its first pick), and locked with it.
  //
  // score.captain.rest (on with a captain switched on, until it's taken off): nobody is a seat's captain two episodes in a row, named or not, unless
  // they're the only one it has playing. score.captain.from: the first episode there's a captain in, in a game it was put in partway,
  // so nothing already played is scored again.
  //
  // `memo` (a Map): the captains worked out so far, for a walk over the episodes (each asks who the one before it was).
  static captainFor(state, epId, playerId, memo){
    if(!ActiveRosterLogic.captainTimes(state)) return null;
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep || !ActiveRosterLogic.captainIn(state, ep.number)) return null;
    const key = `${playerId}|${ep.number}`;
    if(memo && memo.has(key)) return memo.get(key);
    const could = ActiveRosterLogic.captainChoices(state, ep, playerId, undefined, memo).filter(x => !x.rests).map(x => x.castawayId);
    const named = e => !!e.captains && Object.prototype.hasOwnProperty.call(e.captains, playerId);
    const from = named(ep) ? ep : state.episodes.filter(e => e.number < ep.number && named(e)).sort((a,b) => b.number - a.number)[0];
    const chosen = from ? from.captains[playerId] : null;
    const id = chosen && could.includes(chosen) ? chosen : PickOrder.of(state, playerId).find(c => could.includes(c)) || could[0] || null;
    if(memo) memo.set(key, id);
    return id;
  }
  // Whether an episode has a captain: from the one the game's started in (score.captain.from), or every one.
  static captainIn(state, number){
    const c = gameOf(state).score.captain;
    return !!c && !(Number.isInteger(c.from) && number < c.from);
  }
  // Who a seat's captain can be for an episode, in the order it picked them: [{ castawayId, rests }], `rests` whoever was last episode's in a game where
  // nobody is twice in a row (score.captain.rest), while there's anybody else. One of its lineup (`lineup`: the one being set), or of a team with none.
  static captainChoices(state, ep, playerId, lineup, memo){
    const team = !ActiveRosterLogic.activeSlots(state);
    const playing = StintLogic.at(state);
    const ids = team ? ActiveRosterLogic.teamFor(state, ep, playerId)
      : (Array.isArray(lineup) ? lineup : ActiveRosterLogic.lineupFor(state, ep.id, playerId)).filter(id => playing.playedIn(Core.getCastaway(state, id), ep.number));
    const order = PickOrder.of(state, playerId), at = id => { const i = order.indexOf(id); return i < 0 ? order.length : i; };
    const last = ids.length > 1 ? ActiveRosterLogic.captainBefore(state, ep, playerId, memo) : null;
    return [...new Set(ids)].map((castawayId, i) => ({ castawayId, i, rests: castawayId === last })).sort((a, b) => at(a.castawayId) - at(b.castawayId) || a.i - b.i)
      .map(({ castawayId, rests }) => ({ castawayId, rests }));
  }
  // Whose turn it isn't: a seat's captain in the game's episode before this one, where nobody's captain twice in a row; null where anybody can be, in the first
  // episode with a captain, and in a seat's own first.
  static captainBefore(state, ep, playerId, memo){
    const c = gameOf(state).score.captain;
    if(!c || c.rest !== true) return null;
    const start = GhostLogic.startFor(state, playerId);
    const before = state.episodes.filter(e => e.number < ep.number && inPlay(state, e.number) && (start === null || e.number >= start)).sort((a,b) => b.number - a.number)[0];
    return before ? ActiveRosterLogic.captainFor(state, before.id, playerId, memo) : null;
  }
  // Null when naming `castawayId` captain for the episode is fine (null: back to its first pick), else why not. A lineup's with the lineup
  // (as validateLineup says it, against `lineup`, the one being set with it, or the one they have); a team's with none until the episode locks.
  static validateCaptain(state, epId, playerId, castawayId, lineup, now){
    if(!ActiveRosterLogic.captainTimes(state)) return 'This game has no captain';
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return 'No such episode';
    const team = !ActiveRosterLogic.activeSlots(state);
    const ids = team ? ActiveRosterLogic.teamFor(state, ep, playerId) : Array.isArray(lineup) ? lineup : ActiveRosterLogic.lineupFor(state, epId, playerId);
    if(team){
      if(ActiveRosterLogic.isLineupLocked(state, epId, now)) return StatsLogic.on(state) ? 'This game has started -- your captain is locked' : 'This episode has started -- your captain is locked';
      if(!inPlay(state, ep.number)) return 'This game doesn\'t play that episode';
      if(!Core.getPlayer(state, playerId)) return 'No such player';
      const over = KnockoutLogic.moveProblem(state, playerId, ep.number);
      if(over) return over;
    } else {
      const problem = ActiveRosterLogic.validateLineup(state, epId, playerId, ids, now);
      if(problem) return problem;
    }
    if(castawayId === null || castawayId === undefined) return null;
    if(!ActiveRosterLogic.captainIn(state, ep.number)) return 'This one has no captain yet';
    if(!ids.includes(castawayId)) return team ? 'Your captain is one of your team' : 'Your captain is one of your starters';
    const one = ActiveRosterLogic.captainChoices(state, ep, playerId, ids).find(x => x.castawayId === castawayId);
    return one && one.rests ? `${Core.getCastaway(state, castawayId).name} was your captain last time. Pick somebody else this time` : null;
  }
  static setCaptain(state, epId, playerId, castawayId, now){
    if(ActiveRosterLogic.validateCaptain(state, epId, playerId, castawayId, undefined, now)) return false;
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep.captains) ep.captains = {};
    ep.captains[playerId] = castawayId || null;
    return true;
  }
  // Keeps a set in the episode's log at `t` (ms): one a game started after stays (it counted for that game); one none did is
  // replaced. A lineup set before the log began (the game changed to lock at each game's start) counts from the episode's start.
  static logLineup(ep, playerId, ids, t){
    if(!ep.lineupsAt) ep.lineupsAt = {};
    const log = ep.lineupsAt[playerId] || (ep.lineupsAt[playerId] = []);
    if(!log.length && ep.lineups && Object.prototype.hasOwnProperty.call(ep.lineups, playerId)) log.push({ at: new Date(0).toISOString(), ids: [...(ep.lineups[playerId] || [])] });
    const last = log[log.length - 1];
    const counted = !!last && Object.values(ep.gameStarts || {}).some(g => { const s = Date.parse(g && g.at); return s > Date.parse(last.at) && s <= t; });
    if(last && !counted) log.pop();
    log.push({ at: new Date(t).toISOString(), ids: [...ids] });
  }
  static lockLineups(state, epId){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep || ep.lineupsLocked) return false;
    ep.lineupsLocked = true;
    return true;
  }
  static unlockLineups(state, epId){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep || !ep.lineupsLocked) return false;
    ep.lineupsLocked = false;
    return true;
  }
  // BACKLOG 471 (round e3x: positions as a lineup's slots): a sport's one-game draft that picks who plays (a lineup with slots,
  // count { start, slots }, on a game of one episode) gives each seat its lineup for that game once the draft's done and before it
  // starts, so a friend who never sets one still plays: who they drafted first that fits each slot, one-position slots before a
  // flex. Written once (a seat that set one, or one written here, keeps it); a write, never a read rule, so no game already played
  // scores again. Positions from the stamped roster (castProps). True when it wrote any.
  static firstLineups(state){
    const g = gameOf(state);
    if(!g || !g.score || g.score.by !== 'stats' || !g.get || g.get.by !== 'draft' || !g.count || !g.count.start || !Array.isArray(g.count.slots)) return false;
    const from = startEpisode(state);
    if(from === null || lastEpisode(state) !== from || !GhostLogic.draftDone(state)) return false;
    const ep = (state.episodes || []).find(e => e.number === from);
    if(!ep || ActiveRosterLogic.isLineupLocked(state, ep.id)) return false;
    const props = state.castProps || {};
    const posOf = id => (props[id] && props[id].position) || null;
    // The best projected first where the game has projections (server/sports/projections.ts, stamped for it), else draft order.
    const projOf = id => StatsLogic.projectedPoints(state, id);
    const slots = [...g.count.slots].sort((a, b) => (a.values || []).length - (b.values || []).length);
    let wrote = false;
    for(const p of state.players || []){
      if(ep.lineups && Object.prototype.hasOwnProperty.call(ep.lineups, p.id)) continue;
      const drafted = PickOrder.drafted(state, p.id);
      const held = Core.ownedCastawayIds(state, p.id);
      const byDraft = [...drafted.filter(id => held.includes(id)), ...held.filter(id => !drafted.includes(id))];
      const order = byDraft.some(id => projOf(id) !== null) ? [...byDraft].sort((a, b) => (projOf(b) ?? -1) - (projOf(a) ?? -1)) : byDraft;
      const picked = [];
      for(const sl of slots){
        for(let k = 0; k < (sl.n || 0); k++){
          const id = order.find(c => !picked.includes(c) && (sl.values || []).includes(posOf(c)));
          if(id) picked.push(id);
        }
      }
      if(!picked.length) continue;
      if(!ep.lineups) ep.lineups = {};
      ep.lineups[p.id] = picked.slice(0, g.count.start);
      wrote = true;
    }
    return wrote;
  }
  // Seeds an episode's lineups from the previous episode's so players adjust rather than retype the
  // same lineup every week. Only fills players with no lineup for this episode yet, and never touches
  // a locked episode. Carries forward only whom the player holds for it (carriesInto) -- a castaway lost to replenish
  // or swap since then isn't theirs to field any more.
  static carryForwardLineups(state, epId){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep || ep.lineupsLocked) return false;
    // A lineup that's always full (settings.benchFill) carries in as it's read (carriedLineup), so the bench, or whoever came in, has the place of
    // somebody who's gone. Kept here as the episode was made, it held the gap for good: "set" for nobody who'd set it.
    const full = state.settings && state.settings.benchFill;
    if(Number.isInteger(full) && ep.number >= full) return false;
    const prev = state.episodes.filter(e => e.number < ep.number).sort((a,b) => b.number - a.number)[0];
    if(!prev || !prev.lineups) return false;
    if(!ep.lineups) ep.lineups = {};
    let filled = 0;
    Object.keys(prev.lineups).forEach(playerId => {
      if(ep.lineups[playerId]) return;
      const stillOwned = (prev.lineups[playerId] || []).filter(cid => ActiveRosterLogic.carriesInto(state, cid, playerId, ep.number));
      ep.lineups[playerId] = stillOwned;
      filled++;
    });
    return filled > 0;
  }

  // ---- per-episode scoring events ----
  // NOTE ON THE FIELD NAME: these live in `episode.scoringEvents`, NOT `episode.events`, even though
  // the plan doc sketched the latter. `episode.events` already exists and already means ELIMINATIONS
  // ({castawayId, method}) -- it drives placementOrder, is reset by EpisodeLogic.remove, and is the
  // "has this episode happened yet" signal for both EpisodeLogic.ensureUpcoming and
  // PickEmScoringStrategy. Writing an "immunity win" into it would make Pick'em score that castaway
  // as voted out and make episode deletion try to un-eliminate them. Two genuinely different things
  // (a structural season fact vs. a point-earning occurrence), so they get two fields.
  // `units`: how many it counts for, when more than one (a count research reported, eventPoints).
  static addEvent(state, epId, type, castawayId, units){
    const ep = state.episodes.find(e => e.id === epId);
    const c = Core.getCastaway(state, castawayId);
    if(!ep || !c || !type) return null;
    // Implied events (see episodeEvents) are never recorded: they'd score twice. Nor is one a season
    // rule change retired, from its retirement on (formats/season-changes.js).
    const def = formatOf(state).events.find(e => e.id === type);
    if(!def || def.implied) return null;
    if(Number.isInteger(def.retiredFrom) && ep.number >= def.retiredFrom) return null;
    // The moment that says someone came back puts them back in the game with it (EpisodeLogic.addReturn); one that can't be right (they
    // never left) isn't recorded at all.
    if(isReturn(type) && !EpisodeLogic.addReturn(state, epId, castawayId)) return null;
    if(!ep.scoringEvents) ep.scoringEvents = [];
    const ev = { id: Core.uid('sev'), type, castawayId };
    if(Number.isFinite(units) && units > 0 && units !== 1) ev.units = units;
    ep.scoringEvents.push(ev);
    return ev;
  }
  // A recorded event's count, corrected (a re-research found 3 home runs, not 2). 1 or nothing clears it.
  static setEventUnits(state, epId, eventId, units){
    const ep = state.episodes.find(e => e.id === epId);
    const ev = ep && (ep.scoringEvents || []).find(x => x.id === eventId);
    if(!ev) return false;
    if(Number.isFinite(units) && units > 0 && units !== 1) ev.units = units;
    else delete ev.units;
    return true;
  }
  static removeEvent(state, epId, eventId){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return;
    const gone = (ep.scoringEvents || []).find(ev => ev.id === eventId);
    ep.scoringEvents = (ep.scoringEvents || []).filter(ev => ev.id !== eventId);
    if(gone && isReturn(gone.type)) EpisodeLogic.removeReturn(state, epId, gone.castawayId);
  }
  // Everything that scores in an episode: the recorded events plus any the format implies from the
  // episode's exits and roles (The Traitors: murdered, finalist, winner, caught, recruited). Implied
  // ones are derived on every read rather than stored, so correcting an exit or a role can't leave a
  // stale event behind. They carry `implied: true` and a stable id, and can't be removed by hand.
  // One thing that happened scores once: where two moments say it, the one that stands in for the other (`instead`) is the one that does.
  static episodeEvents(state, ep){
    const format = formatOf(state);
    const all = ep.scoringEvents || [];
    const instead = format.events.filter(d => d.instead && all.some(ev => ev.type === d.id));
    const recorded = instead.length ? all.filter(ev => !instead.some(d => d.instead === ev.type && all.some(x => x.type === d.id && x.castawayId === ev.castawayId))) : all;
    if(!format.impliedEvents) return recorded;
    // An implied event can repeat (one per jury vote), so ids get a counter from the second on.
    const seen = {};
    const implied = format.impliedEvents(ep, { roleOf: (cid, n) => RoleLogic.roleOf(state, cid, n) })
      .map(ev => {
        const key = ev.type + '_' + ev.castawayId;
        const n = seen[key] = (seen[key] || 0) + 1;
        return { id: 'implied_' + key + (n > 1 ? '_' + n : ''), type: ev.type, castawayId: ev.castawayId, implied: true };
      });
    return [...recorded, ...implied];
  }
}

// ---------- GroupSlotLogic: group slots (docs/PLAN-start-a-game-gpt.md step A10 part 1, "When a grouping lasts") ----------
// The user's third idea: a solo draft, plus a +1 or +2 slot on each team that holds a pair or a team the show forms. When the
// show announces its groups, the slots open for the next episode; while a group lasts you ride with it (its members' points
// are the slot's); when it ends, its slot drops, and a new pick opens with the next groups. Pairs that last make it a side
// draft, pairs that change every episode a pick each episode: one mechanic, nothing to predict.
//
// The groups are the show's as the season's format state over time has them (formats/format-timeline.js, from each episode's
// research), never the league's own tribes. The season sync writes each episode's into the league (`episode.formatGroups`,
// settle below: only on an episode with results, and wholesale, so a corrected report reaches it at the next sync), and
// everything here reads only those, so it's pure. A group is its exact members (F1's Q1 and Q4, as F3 takes them: a tribe
// losing someone carries on, a pair down to one doesn't, any join or move ends it, the same people again later are a new
// group); a slot opens after the episode that showed its groups and scores from the next, so a group revealed partway can't be
// picked before it; a group shown that changed before it played (F1's Q2) is void for that episode, no points either way, and
// its slot reopens for the next; a change partway through an episode leaves it to the group in force at its start (Q3). When
// the show re-pairs everyone or goes each for themselves, every slot drops at once. Each pick is stored on the episode it's
// for (`episode.groupSlots[playerId][slot]`) and carried, like a lineup, until a later one.
//
// The spec's get.groups says the rest (their defaults are the user's: the plan's Noticed for A10): `slots`, 1 or 2; `own`,
// shared (anyone can hold the same group) or exclusive (one team's at a time, first come, and only while the groups on offer
// cover every team's slots: otherwise that opening is shared and says why, the 9:10 PM decision); `swap`, whether a slot can
// change its group while it lasts; `fallback`, what a slot does in an episode whose groups at the lock or as played aren't
// sure (void: nothing either way; carry-on: it scores anyway, and a group that didn't play as picked is followed by its
// people); `points`, a group's points as its members' mean (a slot scores like one more person) or their sum.
class GroupSlotLogic {
  /** The game's group slots (the spec's get.groups), or null: a draft scored by moments only. */
  static config(state){
    const g = gameOf(state);
    return g.get.by === 'draft' && g.get.groups && typeof g.get.groups === 'object' && g.score.by === 'moments' ? g.get.groups : null;
  }
  /** What every reader below looks up, worked out once a pass (compute passes it for every player and episode): the episodes
   *  by number, and each castaway out by the episode they went home in. */
  static index(state){
    const eps = new Map(state.episodes.map(e => [e.number, e]));
    const stints = StintLogic.at(state);
    const cast = new Map(state.castaways.map(c => [c.id, c]));
    // (One whose exit has no episode recorded stays among their group's people.)
    const leftBefore = (id, k) => { const out = stints.exit(cast.get(id), k - 1); return !!out && out.recorded; };
    return { eps, leftBefore };
  }
  /** Episode n's groups as the sync wrote them, or null: nothing written (no results yet, or the timeline knows nothing). */
  static record(state, n, ix){
    const ep = ix ? ix.eps.get(n) : state.episodes.find(e => e.number === n);
    return ep && ep.formatGroups && EpisodeLogic.hasResults(ep) ? ep.formatGroups : null;
  }
  /** The group in `groups` a pick is: by its id, else by its members as picked, less anyone out before episode k (a corrected
   *  report can move a group's id: the episode that first showed it). */
  static find(groups, pick, leftBefore, k){
    // leftBefore: whether someone had gone home before an episode (index().leftBefore).
    if(!pick || !Array.isArray(groups)) return null;
    const byId = groups.find(g => g.id === pick.id);
    if(byId) return byId;
    const key = ids => [...ids].sort().join('|');
    const want = key(pick.members);
    const left = key(pick.members.filter(m => !leftBefore(m, k)));
    return groups.find(g => g.members.length > 1 && (key(g.members) === want || key(g.members) === left)) || null;
  }
  /**
   * What a slot can pick going into episode n: the groups at episode n - 1's end, while the show is divided into them.
   * { groups, sure, why, shared }: at an unsure lock nothing is offered (void, the default) or the groups as known (carry-on,
   * flagged); `shared`: an exclusive game's opening plays shared, the groups on offer not covering every team's slots. A group
   * none of whose members is on the league's cast can't be picked (nothing of theirs scores here).
   */
  static offered(state, n, ix){
    const cfg = GroupSlotLogic.config(state);
    const none = (why, sure) => ({ groups: [], sure: !!sure, why, shared: false });
    if(!cfg) return none(['This game has no group slots']);
    const prev = GroupSlotLogic.record(state, n - 1, ix);
    if(!prev) return none(['Nothing is known yet about who is with whom going into it']);
    const end = prev.end;
    if(!end.divided) return none(["The show isn't divided into groups going into it"], end.sure);
    if(!end.sure && cfg.fallback !== 'carry-on') return none(end.why.length ? end.why : ["Who is with whom going into it isn't sure"]);
    const groups = end.groups.filter(g => g.members.length);
    // A11 part 1: nobody knocked out of the game counts (they hold no slot any more).
    const outs = KnockoutLogic.outs(state);
    const people = state.players.filter(p => inLeagueRotation(p) && !outs.has(p.id)).length;
    const shared = cfg.own === 'exclusive' && !Spec.covers({ pool: groups.length, people, each: cfg.slots });
    return { groups, sure: end.sure, why: end.sure ? [] : end.why, shared };
  }
  /** The latest pick for a player's slot at or before episode n: { pick (null: emptied), from }, or null for none. */
  static latestPick(state, playerId, slot, n){
    const has = e => !!e.groupSlots && !!e.groupSlots[playerId] && Object.prototype.hasOwnProperty.call(e.groupSlots[playerId], slot);
    const ep = state.episodes.filter(e => e.number <= n && has(e)).sort((a,b) => b.number - a.number)[0];
    return ep ? { pick: ep.groupSlots[playerId][slot] || null, from: ep.number } : null;
  }
  /**
   * What a player's slot holds in episode n, as the records say: { pick, from, status, members, unsure, why }.
   *   held     its group played n as picked (or, following the people, its members did): it scores, `members` its people
   *   void     it doesn't count in n either way: the lock or the episode's play wasn't sure, or the group was shown but changed
   *            before n started (it drops after n)
   *   dropped  its group ended before n (it didn't play an episode since it was picked as picked, or isn't among the groups
   *            going into n): the slot is empty, open for a pick from the groups going into n
   *   waiting  n has no record yet (no results); empty: nothing picked
   */
  static standing(state, playerId, slot, n, ix){
    const cfg = GroupSlotLogic.config(state);
    const latest = cfg ? GroupSlotLogic.latestPick(state, playerId, slot, n) : null;
    const base = { pick: latest ? latest.pick : null, from: latest ? latest.from : null, members: [], size: 0, unsure: false, why: [] };
    if(!latest || !latest.pick) return { ...base, status: 'empty' };
    const pick = latest.pick;
    const at = ix || GroupSlotLogic.index(state);
    const out = at.leftBefore;
    // From the lock it was picked at to n's: it played every episode in between as picked, and was still one of the groups
    // at each one's end (a group can end at an episode's end: a re-pairing).
    for(let k = latest.from - 1; k < n; k++){
      const r = GroupSlotLogic.record(state, k, at);
      if(!r) continue;
      if(k >= latest.from && r.played && (r.played.apart || !GroupSlotLogic.find(r.played.groups, pick, out, k))) return { ...base, status: 'dropped', endedAt: k };
      if(!r.end.divided || !GroupSlotLogic.find(r.end.groups, pick, out, k + 1)){
        // Not among the groups it was picked from, as the records say now (a corrected report): void for the episode it was
        // picked for, and gone after it.
        if(k === latest.from - 1 && n === latest.from) return { ...base, status: 'void', why: ["It isn't one of the groups going into this episode, as research now says"] };
        return { ...base, status: 'dropped', endedAt: k };
      }
    }
    const r = GroupSlotLogic.record(state, n, at);
    if(!r) return { ...base, status: 'waiting' };
    const lock = GroupSlotLogic.record(state, n - 1, at);
    const lockSure = !!lock && lock.end.sure;
    const played = r.played && !r.played.apart ? GroupSlotLogic.find(r.played.groups, pick, out, n) : null;
    const follow = () => pick.members.filter(m => !out(m, n));
    if(!played){
      const why = !r.played ? ["How this episode was played isn't known"] : r.played.apart ? ['It was played without groups'] : ["The group didn't play it as it was picked"];
      // Following the people: the pick's as it was offered, its size as it was (anyone not on the league's cast, or gone home
      // since, counting for nothing).
      if(cfg.fallback === 'carry-on') return { ...base, status: 'held', members: follow(), size: pick.size || pick.members.length, unsure: true, why };
      return { ...base, status: 'void', why };
    }
    const sure = lockSure && r.played.sure;
    if(!sure && cfg.fallback !== 'carry-on') return { ...base, status: 'void', why: lockSure ? ["How this episode was played isn't sure"] : ["Who was with whom going into it wasn't sure"] };
    return { ...base, status: 'held', members: played.members.slice(), size: Math.max(played.members.length, played.size || 0), unsure: !sure };
  }
  /**
   * A player's slots in episode n, each with its points: [{ slot, status, pick, from, members, size, unsure, why, points }]. A
   * held slot scores its members' points by the game's rules (the episode's events, `events` when the caller has them), their
   * sum, or their mean over the group as research has it (`size`: someone not on the league's cast scores nothing here, and
   * still counts in the mean), times the episode's multiplier (`times`). `ix`: index(), when the caller has it.
   */
  static episodeLines(state, ep, playerId, events, times, ix){
    if(!GroupSlotLogic.config(state)) return [];
    return GroupSlotLogic.scoredLines(state, ep, playerId, ActiveRosterLogic.scoredEvents(state, events || ActiveRosterLogic.episodeEvents(state, ep), ep.number), times, ix);
  }
  /** episodeLines on the episode's moments already at the game's points (`scored`: ActiveRosterLogic.scoredEvents), as
   *  episodeScore has them: the scoring sequence's steps 2 and 3 for a slot (C2 part 1), its group's raw points times the
   *  episode's multiplier. */
  static scoredLines(state, ep, playerId, scored, times, ix){
    const cfg = GroupSlotLogic.config(state);
    if(!cfg) return [];
    const x = times === undefined ? ActiveRosterLogic.timesFor(state, ep.number) : times;
    const at = ix || GroupSlotLogic.index(state);
    const out = [];
    for(let i = 0; i < cfg.slots; i++){
      const st = GroupSlotLogic.standing(state, playerId, i, ep.number, at);
      let points = 0;
      if(st.status === 'held' && st.members.length) points = Seq.multiply(Seq.groupRaw(st.members, st.size, scored, cfg.points), [x]);
      out.push({ slot: i, ...st, points });
    }
    return out;
  }
  /**
   * The other team holding group `groupId` for episode n, in an exclusive game while the groups cover every team's slots (one
   * team's at a time, first come), or null. The teams that count are the ones in the game's rotation and still in, as offered
   * counts them: a late joiner's picks are private, as their team is. validatePick refuses a group one holds; the game's page says
   * so before you choose (Round 5, B2).
   */
  static heldBy(state, playerId, n, groupId, ix){
    const cfg = GroupSlotLogic.config(state);
    if(!cfg || cfg.own !== 'exclusive' || groupId === null || groupId === undefined) return null;
    const at = ix || GroupSlotLogic.index(state);
    const offer = GroupSlotLogic.offered(state, n, at);
    if(offer.shared) return null;
    const g = offer.groups.find(x => x.id === groupId);
    if(!g) return null;
    const holds = (pid, i) => {
      const s = GroupSlotLogic.standing(state, pid, i, n, at);
      return !!s.pick && s.status !== 'dropped' && s.status !== 'empty' && !!GroupSlotLogic.find([g], s.pick, at.leftBefore, n);
    };
    const outs = KnockoutLogic.outs(state);
    return state.players.filter(p => p.id !== playerId && inLeagueRotation(p) && !outs.has(p.id)).find(p => Array.from({ length: cfg.slots }, (_, i) => i).some(i => holds(p.id, i))) || null;
  }
  /** Null when a player's slot can take `groupId` for the episode (null: empty it), else why not. */
  static validatePick(state, epId, playerId, slot, groupId){
    const cfg = GroupSlotLogic.config(state);
    if(!cfg) return 'This game has no group slots';
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return 'No such episode';
    // Locked as its lineups are.
    if(ActiveRosterLogic.isLineupLocked(state, epId)) return 'This episode has started: its slots are locked';
    if(!inPlay(state, ep.number)){
      const start = startEpisode(state);
      if(start === null) return "This game hasn't started: it waits for its phase of the season";
      return ep.number < start ? 'This league starts at episode ' + start : 'This game ended with episode ' + endEpisode(state);
    }
    if(!Core.getPlayer(state, playerId)) return 'No such player';
    const over = KnockoutLogic.moveProblem(state, playerId, ep.number);
    if(over) return over;
    if(!(Number.isInteger(slot) && slot >= 0 && slot < cfg.slots)) return `A team has ${cfg.slots} group slot${cfg.slots === 1 ? '' : 's'}`;
    const n = ep.number;
    const ix = GroupSlotLogic.index(state);
    const now = GroupSlotLogic.standing(state, playerId, slot, n, ix);
    // A slot rides with its group while it lasts, unless the game lets it change (a pick made for this episode can, until its
    // lock: it hasn't started).
    const rides = s => !!s.pick && s.from < n && (s.status === 'waiting' || s.status === 'held' || s.status === 'void');
    if(!cfg.swap && rides(now)) return 'Your slot rides with its group while that group lasts';
    if(groupId === null || groupId === undefined) return null;
    const offer = GroupSlotLogic.offered(state, n, ix);
    if(!offer.groups.length) return offer.why[0] || 'No groups to pick from going into this episode';
    const g = offer.groups.find(x => x.id === groupId);
    if(!g) return "That group isn't one going into this episode";
    const holds = (pid, i) => {
      const s = GroupSlotLogic.standing(state, pid, i, n, ix);
      return !!s.pick && s.status !== 'dropped' && s.status !== 'empty' && !!GroupSlotLogic.find([g], s.pick, ix.leftBefore, n);
    };
    for(let i = 0; i < cfg.slots; i++) if(i !== slot && holds(playerId, i)) return 'That group is already in your other slot';
    const other = GroupSlotLogic.heldBy(state, playerId, n, groupId, ix);
    if(other) return `${other.name} has that group`;
    return null;
  }
  static setPick(state, epId, playerId, slot, groupId){
    if(GroupSlotLogic.validatePick(state, epId, playerId, slot, groupId)) return false;
    const ep = state.episodes.find(e => e.id === epId);
    const g = groupId === null || groupId === undefined ? null : GroupSlotLogic.offered(state, ep.number).groups.find(x => x.id === groupId);
    ep.groupSlots = ep.groupSlots || {};
    ep.groupSlots[playerId] = ep.groupSlots[playerId] || {};
    ep.groupSlots[playerId][slot] = g ? { id: g.id, members: g.members.slice(), size: Math.max(g.size || 0, g.members.length) } : null;
    return true;
  }
  /**
   * Writes each episode's groups (`records`: episode number -> { end, played }, the season sync's from the timeline, members as
   * the league's castaway ids) onto the episodes that have results, and takes them off any other (results taken back, or a
   * report gone). Wholesale, so a corrected report reaches every episode after it. A game without group slots keeps none. True
   * when anything changed.
   */
  static settle(state, records){
    const slots = !!GroupSlotLogic.config(state);
    const get = n => (slots && (records instanceof Map ? records.get(n) : records && records[n])) || null;
    let changed = false;
    state.episodes.forEach(ep => {
      const want = EpisodeLogic.hasResults(ep) ? get(ep.number) : null;
      if(JSON.stringify(ep.formatGroups || null) === JSON.stringify(want)) return;
      if(want) ep.formatGroups = JSON.parse(JSON.stringify(want));
      else delete ep.formatGroups;
      changed = true;
    });
    return changed;
  }
}

// ---------- GroupLogic: tribe/team changes during a season ----------
// Swaps, merges, new teams, weekly pairs, playing as individuals. Recorded per episode
// (episode.groups, [{castawayId, tribeId}] -- tribeId null means "no group now"), the same way roles
// and exile are, so they reach a league through the reveal-gated season decisions: a league catching
// up sees the swap when it reaches the swap episode.
//
// castaway.tribeId stays what everything reads (the board, the admin review) and always means the
// CURRENT group: it's recomputed from the latest change, or from castaway.startTribeId when there are
// none. startTribeId is captured the first time someone moves, which is why it can be absent: absent
// means tribeId is still their starting group.
class GroupLogic {
  static changesFor(state, castawayId){
    return [...state.episodes]
      .sort((a,b) => a.number - b.number)
      .flatMap(e => (e.groups || []).filter(g => g.castawayId === castawayId));
  }
  static recompute(state, castawayId){
    const c = Core.getCastaway(state, castawayId);
    if(!c) return;
    const changes = GroupLogic.changesFor(state, castawayId);
    if(changes.length){ c.tribeId = changes[changes.length - 1].tribeId; return; }
    if(c.startTribeId !== undefined){ c.tribeId = c.startTribeId; delete c.startTribeId; }
  }
  // The league's group with this name, created if it's new (a merged tribe, a new team, a pair).
  // Null for no name: playing as an individual.
  static tribeNamed(state, name){
    const wanted = String(name == null ? '' : name).trim();
    if(!wanted) return null;
    const existing = state.tribes.find(t => t.name.trim().toLowerCase() === wanted.toLowerCase());
    return existing || RosterLogic.addTribe(state, wanted, groupColour(state, wanted));
  }
  static add(state, epId, castawayId, groupName){
    const ep = state.episodes.find(e => e.id === epId);
    const c = Core.getCastaway(state, castawayId);
    if(!ep || !c) return false;
    ep.groups = ep.groups || [];
    if(ep.groups.some(g => g.castawayId === castawayId)) return false;
    if(c.startTribeId === undefined) c.startTribeId = c.tribeId || null;
    const tribe = GroupLogic.tribeNamed(state, groupName);
    ep.groups.push({ castawayId, tribeId: tribe ? tribe.id : null });
    GroupLogic.recompute(state, castawayId);
    return true;
  }
  static remove(state, epId, castawayId){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return;
    ep.groups = (ep.groups || []).filter(g => g.castawayId !== castawayId);
    GroupLogic.recompute(state, castawayId);
  }
}

// ---------- RoleLogic: secret roles (The Traitors) ----------
// A role is recorded per episode (episode.roles, [{castawayId, role}]) as the episode it took effect
// in, the same way exile is -- so it reaches a league through the reveal-gated season decisions, and a
// league catching up doesn't learn a role before it reaches the episode that showed it.
class RoleLogic {
  // The role someone holds as of episode `throughEpisode` (or now, when omitted): the latest recorded
  // at or before it, else the format's default. Null for a format without roles.
  static roleOf(state, castawayId, throughEpisode){
    const roles = formatOf(state).roles;
    if(!roles) return null;
    let latest = null;
    [...state.episodes]
      .filter(e => throughEpisode == null || e.number <= throughEpisode)
      .sort((a,b) => a.number - b.number)
      .forEach(e => (e.roles || []).forEach(r => { if(r.castawayId === castawayId) latest = r.role; }));
    return latest ? roles.roleFor(latest) : roles.default;
  }
  static add(state, epId, castawayId, role){
    const ep = state.episodes.find(e => e.id === epId);
    const c = Core.getCastaway(state, castawayId);
    const roles = formatOf(state).roles;
    if(!ep || !c || !roles || !roles.values.includes(role)) return false;
    ep.roles = ep.roles || [];
    if(ep.roles.some(r => r.castawayId === castawayId)) return false;
    ep.roles.push({ castawayId, role });
    return true;
  }
  static remove(state, epId, castawayId){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return;
    ep.roles = (ep.roles || []).filter(r => r.castawayId !== castawayId);
  }
}

// ---------- ActiveRosterEventScoringStrategy: the 'active-roster' league type's scoring ----------
// Per episode, a player scores every scoring event whose castaway was in THAT episode's lineup for
// them. Elimination placement deliberately doesn't feature -- this league type scores what your
// active castaways did, not how long they lasted (survival is represented in the catalog instead, by
// the zero-votes-safe event).
//
// Reads each episode's own `lineups`, which is why editing a later episode's lineup can't change an
// earlier episode's score. Benched castaways score nothing by construction: "benched" just means
// "not in this episode's lineup", so there's no separate bench list to keep in sync.
class ActiveRosterEventScoringStrategy {
  static compute(state){
    const results = {};
    // C2 part 4c: a draft's own questions' points beside its finale predictions (`questions`), where it has them.
    const asks = draftAsks(state);
    state.players.forEach(p=> results[p.id] = asked({playerId:p.id, name:p.name, color:p.color, locked:0, bonus:0, finale:0, total:0, roster:[], formerRoster:[]}, asks));
    state.players.forEach(p=>{
      Core.ownedCastawayIds(state, p.id).forEach(cid=>{
        results[p.id].roster.push(Core.getCastaway(state, cid));
      });
    });
    state.castaways.forEach(c=>{
      if(c.formerOwnerId && results[c.formerOwnerId]) results[c.formerOwnerId].formerRoster.push(c);
    });
    // The scoring sequence (C2): the draft's one walk at now (ScoringLogic.walk), each episode with results as
    // ActiveRosterLogic.episodeScore counts it (steps 1 to 4: the starters or best ball's team, a captain, points that multiply by
    // when, group slots), its total added to the running total (step 5). C2 part 2: a plain lineup's too, where its table added up
    // each starter's moments on its own (the same to the cent but on a half cent: the episode's total, as its series always read it).
    const now = ScoringLogic.walk(state, { now: true }).now;
    state.players.forEach(p=>{
      results[p.id].locked = now.get(p.id).locked;
      if(asks) results[p.id].questions = now.get(p.id).questions;
      // A14 part 3: a bounty's points, a gain or a loss.
      if(now.get(p.id).bounty !== undefined) results[p.id].bounty = now.get(p.id).bounty;
      // A14 part 4: secret roles' points, once revealed.
      if(now.get(p.id).role !== undefined) results[p.id].role = now.get(p.id).role;
    });
    // The same optional layers classic-draft carries: side bets and finale predictions are orthogonal
    // to how the main score is earned, so an Active Roster league can still use them.
    const bets = addSideLayers(state, results);
    Object.values(results).forEach(r=> r.total = Seq.total(r, bets, true));
    // A10 part 3c: a stock market's cash and worth beside each row, ranked by worth when the game ranks by it (ties to the points).
    if(MarketLogic.on(state)){
      const prices = PriceLogic.prices(state);
      const cash = MarketLogic.cashAll(state);
      Object.values(results).forEach(r => { r.cash = cash.get(r.playerId); r.worth = MarketLogic.worth(state, r.playerId, prices, r.cash); });
      if(gameOf(state).rank.by === 'worth') return Seq.byKey(Object.values(results), r => rankKey(state, r));
    }
    return Seq.byTotal(Object.values(results));
  }
}

// ---------- PickEmLogic: the 'pickem' league type's weekly pick mechanic ----------
// Each episode, each player picks one still-active castaway they think survives that episode's
// tribal -- unlike Feature A's blind draft, the plan never asks for these to be hidden from other
// players before the episode airs, so (unlike blind draft) this needs no private-storage design;
// everyone's pick can live in the ordinary broadcast `state` same as everything else. Stored
// per-episode
// (`episode.picks: {playerId, castawayId}[]`), one pick per player per episode, upserted in
// place rather than accumulating a history of guesses -- unlike BetLogic's predictions (which
// this class deliberately does NOT extend: BetLogic's guesses are free-text, manually graded by
// the commissioner, and only pay out with >=2 guessers; pickem picks are a specific castaway
// reference, auto-graded from ep.events, graded solo, and carry a no-repeat-previous-episode
// business rule with no equivalent in BetLogic -- different enough that reusing it would mean
// bending its semantics rather than sharing them).
//
// No stored "correct" -- see PickEmScoringStrategy's compute() for why.
class PickEmLogic {
  static findEpisode(state, epId){ return state.episodes.find(e=>e.id===epId); }
  static pickFor(state, epId, playerId){
    const ep = PickEmLogic.findEpisode(state, epId);
    return ep ? (ep.picks||[]).find(pk=>pk.playerId===playerId) || null : null;
  }
  // A pick made ahead without spoilers (E3's Survival pool, the user 2026-12-09) names backups in order: the pick that stands for its
  // episode is the first of them still in at that episode's start (whoever went home in an earlier episode is passed over), with
  // `cameInFor` the one chosen; nobody still in, no pick at all (a miss, as the rules count one). A read rule, as a lineup's backups
  // are (ActiveRosterLogic.withBackups): nothing is written at the lock, and a viewer at an earlier mark (GhostLogic.viewFor, where
  // nobody has gone home since) sees the pick as chosen. A pick without backups stands as it is.
  static standing(state, ep, pick){
    if(!pick || !ep || !Array.isArray(pick.backups) || !pick.backups.length) return pick;
    const stints = StintLogic.at(state);
    const goneBefore = (id) => {
      const c = (state.castaways || []).find(x => x.id === id);
      return !c || stints.goneBefore(c, ep.number);
    };
    const id = [pick.castawayId, ...pick.backups].find(x => x && !goneBefore(x)) || null;
    if(id === pick.castawayId) return pick;
    return { ...pick, castawayId: id, cameInFor: pick.castawayId };
  }
  // The pick made ahead without spoilers, as chosen (the route checks it against the seat's own view: who it has seen still in and
  // what the rules allow there), and its backups in order; replaces the seat's pick for the episode. A pick made any other way
  // drops them (setPick).
  static setBlind(state, epId, playerId, castawayId, backups){
    const ep = PickEmLogic.findEpisode(state, epId);
    if(!ep || !castawayId) return;
    const order = (Array.isArray(backups) ? backups : []).filter((id, i, a) => typeof id === 'string' && id !== castawayId && a.indexOf(id) === i);
    ep.picks = (ep.picks || []).filter(pk => pk.playerId !== playerId);
    ep.picks.push(order.length ? { playerId, castawayId, backups: order } : { playerId, castawayId });
  }
  // C5: everyone a pick names, in order: its first (castawayId) and, in a game picking several each episode, the rest (`more`).
  static picked(pick){ return pick ? [pick.castawayId, ...(Array.isArray(pick.more) ? pick.more : [])].filter(Boolean) : []; }
  // C5: a pick scored by what they do in the episode (score.by 'moments'), one person or several, rather than whether they stay in.
  static byMoments(state){ return Spec.momentsPick(gameOf(state)); }
  // The episode picks are being made for. See the module-level currentEpisode() -- shared with
  // Active Roster's lineup grid and Overview's side bets.
  static upcomingEpisode(state){ return currentEpisode(state); }
  // An episode has "happened" for scoring once its eliminations are logged -- a pick for a future
  // episode would otherwise count as correct the moment it's made (nothing yet contradicts it) -- or
  // once it's known nobody went home (ep.noExit, step 6c), when every pick survives. A pool that survives by scoring (a
  // sport, settings.poolSurvive 'scores': docs/PLAN-new-design.md step 10 part 2b) is decided once its scores are in.
  static decided(ep, state){
    if(!ep) return false;
    // C5: a pick scored by what they do is decided once the episode's results are in (its moments), as a lineup's.
    if(PickEmLogic.byMoments(state)) return EpisodeLogic.hasResults(ep);
    if(ep.noExit || (ep.events||[]).length > 0) return true;
    return PickEmLogic.byScore(state) && (ep.scoringEvents||[]).length > 0;
  }
  // Nobody goes home in a sport: a pick survives an event by scoring in it (a driver in the points), not by staying in.
  static byScore(state){ return gameOf(state).score.means === 'scores'; }
  static scored(state, ep, castawayId){
    const points = ActiveRosterLogic.episodeEvents(state, ep).filter(ev => ev.castawayId === castawayId).reduce((n, ev) => n + ActiveRosterLogic.eventPoints(state, ev, ep.number), 0);
    return points > 0;
  }

  // Who a player may pick for an episode, under both rules:
  //
  //   the cycle rule   -- no one twice until you've picked everyone still in the game once. Replayed
  //                       over the player's picks before this episode, in order: a cycle ends when it
  //                       covers everyone remaining, and the next pick starts a new one. "Remaining" is
  //                       who's still in the game NOW, so an eliminated person never holds a cycle open.
  //   no back-to-back  -- never the same person as your previous pick, even across a new cycle.
  //
  // Returns {available, blocked}: `blocked` maps each remaining person who can't be picked to the
  // episode they were picked in and why. If the rules would leave nobody (only your last pick is
  // left in the game), that person is allowed rather than making the episode unplayable.
  //
  // A pool's second pick (A10 part 2) counts in the cycle, and blocks back to back, once its episode is decided and it counted
  // (a night two went home, or always with fallback 'counts'): a void one never played. Someone out of a pool with lives
  // (history's `out`, before this episode) can pick nobody: { available: [], blocked: {}, out }.
  //
  // A11 part 2: a pick that never repeats (parts.never) blocks everyone they've picked in their own season (reason 'used'), with no
  // fallback here: once they've picked everyone still in there's nobody to pick (its fallback is history's: a miss, or a night
  // that doesn't count). After a pool's early end (one or none left) nobody picks: { available: [], blocked: {}, ended }.
  static eligibility(state, epId, playerId){
    const ep = PickEmLogic.findEpisode(state, epId);
    // G3 part 3b: only those in the game's pool (PoolLogic); a cycle is over the pool's.
    const remaining = PoolLogic.offered(state).map(c => c.id);
    const blocked = {};
    if(!ep) return { available: remaining, blocked };
    const parts = PickEmLogic.parts(state);
    // Where the game ends early (KnockoutLogic.endsAt: one or none left; C2 part 4b, head to head's final): nobody picks after it.
    const ended = KnockoutLogic.endsAt(state);
    if(ended !== null && ep.number > ended) return { available: [], blocked, ended };
    if(parts && parts.lives !== null){
      const out = PickEmLogic.history(state, playerId, parts).out;
      if(out !== null && out < ep.number) return { available: [], blocked, out };
    }
    // C5: a pick that repeats freely (repeat 'any'): anyone still in, every episode.
    const repeat = gameOf(state).get.repeat;
    if(repeat === 'any') return { available: remaining, blocked };
    // Only the game's own episodes (its span): a pick before the game starts uses nobody (lane 4, l4-shape.md A5: "Used Ep 4" on a
    // game starting Ep 6).
    const prior = [...state.episodes]
      .filter(e => e.number < ep.number && inPlay(state, e.number))
      .sort((a,b) => a.number - b.number)
      .flatMap(e => {
        // The pick that stood (made ahead with backups, the first of them still in).
        const pick = PickEmLogic.standing(state, e, (e.picks||[]).find(pk => pk.playerId === playerId));
        if(!pick || !pick.castawayId) return [];
        // C5: each of several picks an episode, in order.
        const made = PickEmLogic.picked(pick).map(id => ({ number: e.number, castawayId: id }));
        if(pick.second && PickEmLogic.secondCounted(state, e, parts)) made.push({ number: e.number, castawayId: pick.second });
        return made;
      });
    if((parts && parts.never) || repeat === 'never'){
      // Only the picks their own season played (from their start, in the game's span), as history counts them.
      const from = GhostLogic.startFor(state, playerId);
      const picked = new Map(prior.filter(x => from !== null && x.number >= from && inPlay(state, x.number)).map(x => [x.castawayId, x.number]));
      remaining.forEach(id => { if(picked.has(id)) blocked[id] = { episode: picked.get(id), reason: 'used' }; });
      return { available: remaining.filter(id => !picked.has(id)), blocked };
    }
    const covers = (cycle) => remaining.every(id => cycle.has(id));
    let cycle = new Map(); // castawayId -> episode number picked in, this cycle
    prior.forEach(x => {
      if(covers(cycle)) cycle = new Map();
      cycle.set(x.castawayId, x.number);
    });
    if(covers(cycle)) cycle = new Map();
    // The last episode picked in: its pick (and a second that counted) can't be picked again straight away.
    const lastNumber = prior.length ? prior[prior.length - 1].number : null;
    const last = prior.filter(x => x.number === lastNumber && remaining.includes(x.castawayId));
    remaining.forEach(id => {
      if(cycle.has(id)) blocked[id] = { episode: cycle.get(id), reason: 'cycle' };
    });
    last.forEach(x => { blocked[x.castawayId] = { episode: x.number, reason: 'backToBack' }; });
    let available = remaining.filter(id => !blocked[id]);
    if(!available.length && last.length){
      available = last.map(x => x.castawayId);
      last.forEach(x => { delete blocked[x.castawayId]; });
    }
    // C5: a pick of several that the rules leave short of a full set (late in a season, fewer still in than two episodes' picks):
    // back to back is let go first, then the cycle, so a full pick can always be made while that many are still in.
    const each = gameOf(state).get.each;
    if(each > 1 && available.length < each){
      for(const reason of ['backToBack', 'cycle']){
        if(available.length >= each) break;
        remaining.forEach(id => { if(blocked[id] && blocked[id].reason === reason) delete blocked[id]; });
        available = remaining.filter(id => !blocked[id]);
      }
    }
    return { available, blocked };
  }

  // A10 part 2: a pool's lives, buyback, mulligans and second pick (the spec's score.lives, .buyback, .mulligans, get.second),
  // or null for a pool with none of them (today's: a streak nobody is knocked out of). lives null: nobody's out.
  // Read the one way the words read them (game-spec poolParts), a buyback's defaults filled even on settings written by hand.
  static parts(state){ return Spec.poolParts(gameOf(state)); }
  // The night as this pool counts it: anyone who left, or (score.ways, docs/PLAN-at-risk.md) only those who left one of its ways.
  static night(state, ep){ return nightOf(state, ep, Spec.poolWays(gameOf(state))); }
  // How someone left an episode when it's a way this pool doesn't count (their pick is right, and they're gone all the same), or null.
  static leftAnyway(state, ep, castawayId){
    if(!castawayId || !Spec.poolWays(gameOf(state)) || PickEmLogic.wentHome(state, ep, castawayId) || nightOf(state, ep).won.size) return null;
    const ev = ((ep && ep.events) || []).find(e => e.castawayId === castawayId);
    return ev ? ev.method : null;
  }
  // Whether two or more went home in an episode: a night a second pick counts. Known only from its results (nothing at a lock
  // says a night is a double: the schedule doesn't, nor does a rulebook); a winner's exit isn't one going home.
  static double(state, ep){ return PickEmLogic.night(state, ep).gone.size >= 2; }
  // Whether a pick went home in an episode, as the pool grades it (nightOf: on the finale, anyone but the winner did). False
  // before its results; a pool that survives by scoring grades by points instead (scored), so this is a staying-in pool's.
  static wentHome(state, ep, castawayId){ return wentHome(PickEmLogic.night(state, ep), castawayId); }
  // BACKLOG 115: whether the finale is winner-only for this game (nightOf), for its words to say so: a pool that stays in, on a show
  // that crowns a winner. (A pool that survives by scoring, or a show nobody wins, keeps the rule of every night.)
  static winnerFinale(state){ return gameOf(state).score.by === 'survive' && !PickEmLogic.byScore(state) && formatOf(state).winnerExitMethod != null; }
  // The finale's episode, for its pick to say the rule: the season's last as its schedule says (state.seasonEpisodes, the server's,
  // air-times.ts), when this game is winner-only there and its span reaches it; else null.
  static finaleEpisode(state){
    const n = Number.isInteger(state.seasonEpisodes) && state.seasonEpisodes >= 1 ? state.seasonEpisodes : null;
    if(n === null || !PickEmLogic.winnerFinale(state) || endPhase(state) !== null) return null;
    const to = endEpisode(state);
    return to === null || to >= n ? n : null;
  }
  // Whether an episode's second picks counted: it's decided, and two or more went home in it (or the pool's second pick counts
  // every night: fallback 'counts'). `parts`: the pool's, when the caller has them (a walk over every episode reads them once).
  static secondCounted(state, ep, parts){
    if(parts === undefined) parts = PickEmLogic.parts(state);
    if(!parts || !parts.second || !PickEmLogic.decided(ep, state)) return false;
    return parts.second.fallback === 'counts' || PickEmLogic.double(state, ep);
  }
  // Whether someone out in episode `number` can buy back: before the buyback's episode, or before its phase's first episode
  // where data says it starts (state.phaseStarts, the desk's: RosterLogic.settlePhases). A phase whose start isn't known yet
  // hasn't started as far as data says, so the buyback stands; a start confirmed later takes it back (history is worked out
  // live, as every result is).
  static canBuyBack(state, buyback, number){
    const b = buyback && buyback.before;
    if(!b) return true;
    if(Number.isInteger(b.episode)) return number < b.episode;
    const from = state.phaseStarts && state.phaseStarts[b.phase];
    return !Number.isInteger(from) || number < from;
  }

  // A player's season, episode by episode, with their streaks. A row per episode that has happened
  // (picked or not -- a missed one breaks the streak) plus any pick still waiting on its episode.
  //
  // A pool's parts (A10 part 2: parts), each on a row only when the pool has them, and on the history: `lives` left (null
  // without lives), `out` the episode they went out in for good (null while in: no rows after it, nothing more counts),
  // `mulligans` and `buybacks` left, `cost` what buybacks took off the total. A wrong pick (or none) a mulligan doesn't forgive
  // resets the streak and costs a life; a night that empties them ends with a buyback (before its deadline, while one's left:
  // back in from the next episode with one life, its cost off their total, `boughtBack` on the row) or out (`out` on the row),
  // once, however many of its picks were wrong. A second pick (`second` on the row: { castawayId, correct, points } and `void`
  // when it didn't count) is judged with the first: a night's right picks count first, then its wrong ones, so a night with a
  // wrong pick ends the streak whichever it was; a missing second pick is nothing, never a miss (nobody knew it was a double).
  // `parts`: the pool's, when the caller has them.
  //
  // A11 part 2: a pick that never repeats (parts.never), on a night they'd picked everyone still in at its start: with its
  // fallback 'miss' it's a missed pick, as any night without one; with 'skip' nothing counts that night (a row with `skipped`,
  // correct null: no points, no life lost, the streak holds). And a pool whose end is the pool's, not each player's (together:
  // one left ends it, or the night everyone left goes out isn't all of them out by their points) reads each one's season from
  // the pool's walk (PickEmLogic.walk): nothing after the episode it ended, and a night everyone left went out spared (`spared`
  // on its row: back with the lives they had that night) or shared (`shared` on the history: they share the win).
  static history(state, playerId, parts){
    if(parts === undefined) parts = PickEmLogic.parts(state);
    if(!PickEmLogic.together(parts)) return PickEmLogic.solo(state, playerId, parts, null);
    const w = PickEmLogic.walk(state, parts);
    return w.of.has(playerId) ? w.of.get(playerId) : PickEmLogic.solo(state, playerId, parts, w.ends);
  }
  // One player's season on its own: every episode it plays, in order, through `to` (null: its span's end).
  static solo(state, playerId, parts, to){
    const st = PickEmLogic.stepper(state, playerId, parts, to);
    [...state.episodes].sort((a,b) => a.number - b.number).forEach(st.step);
    return st.result();
  }
  // One player's season walked an episode at a time (history's): `step(ep)` plays an episode, in order; `t` what it carries
  // (lives, out, ...); `spare(n, was)` takes back the night that sent them out (the lives and mulligans they had before it);
  // `result()` the history. `to`: the episode the pool ended at, nothing after it played (null: its span's end).
  static stepper(state, playerId, parts, to){
    const score = gameOf(state).score;
    const perCorrect = score.by === 'survive' && typeof score.points === 'number' ? score.points : 1;
    const byScore = PickEmLogic.byScore(state);
    // The seat's tally, a night at a time (the scoring sequence's step 5, C2 part 2: Seq.poolTally), with its rows. A pick's outcome:
    // right (the streak grows), or wrong: a mulligan forgives it, else the streak resets and, with lives left, it costs one.
    const t = Object.assign(Seq.poolTally(parts), { rows: [] });
    // Episodes before the league started are history, not missed picks (settings.startEpisode).
    // A late joiner's season starts at their own episode (GhostLogic.startFor).
    const from = GhostLogic.startFor(state, playerId);
    // A11 part 5c: someone still catching up has played only as far as their own week (the episode after their mark, kept on
    // their lateJoin by the server: seenThrough; or the latest they've picked in, should that mark lag), in every copy of the
    // league: an episode past it isn't theirs yet, and their week with no pick in it is still open, so neither is a missed pick
    // (nor a life lost), whatever results everyone else has.
    const lj = GhostLogic.lateJoinOf(state, playerId);
    let reach = null;
    if(lj && lj.catchingUp && from !== null){
      const picked = (state.episodes || []).filter(e => (e.picks || []).some(pk => pk.playerId === playerId)).map(e => e.number);
      reach = Math.max(Number.isInteger(lj.seenThrough) ? lj.seenThrough + 1 : from, from, ...picked);
    }
    // A pick that never repeats: who they've used (a first pick once made, a second once it counted), and who was still in at an
    // episode's start (nobody who'd left in one before it).
    const never = parts && parts.never;
    const used = new Set();
    const stints = never ? StintLogic.at(state) : null;
    const spent = (ep) => !(state.castaways || []).some(c => !used.has(c.id) && !stints.goneBefore(c, ep.number));
    const step = (ep) => {
      if(t.out !== null || from === null || ep.number < from || !inPlay(state, ep.number) || (Number.isInteger(to) && ep.number > to)) return null;
      if(reach !== null && ep.number > reach) return null;
      // The pick that stands (made ahead with backups: the first still in at the episode's start), else nobody: a miss.
      const stood = PickEmLogic.standing(state, ep, (ep.picks||[]).find(pk => pk.playerId === playerId) || null);
      const pick = stood && stood.castawayId ? stood : null;
      if(reach !== null && ep.number === reach && !pick) return null;
      const second = parts && parts.second && pick && pick.second ? pick.second : null;
      if(!PickEmLogic.decided(ep, state)){
        if(pick){
          const row = { episode: ep.number, postMerge: !!ep.postMerge, castawayId: pick.castawayId, correct: null, points: 0, streak: t.current };
          if(pick.guessed) row.guessed = true;
          if(second) row.second = { castawayId: second, correct: null, points: 0 };
          t.rows.push(row);
          used.add(pick.castawayId);
        }
        return null;
      }
      // Nobody left they could pick (a pick that never repeats, skipped): nothing counts that night.
      if(!pick && never && never.fallback === 'skip' && spent(ep)){
        const row = { episode: ep.number, postMerge: !!ep.postMerge, castawayId: null, correct: null, points: 0, streak: t.current, skipped: true };
        if(t.lives !== null) row.lives = t.lives;
        t.rows.push(row);
        return row;
      }
      // Correct = the picked person isn't among this episode's eliminations (or, surviving by scoring, scored in it). Derived
      // live from the episode rather than stored, so logging or undoing a result can't leave it stale. R1 part 3: only the
      // winner survives the finale (nightOf); a show nobody wins keeps the rule of every night.
      const night = byScore ? null : PickEmLogic.night(state, ep);
      const survived = (id) => !!id && (byScore ? PickEmLogic.scored(state, ep, id) : !wentHome(night, id));
      const row = { episode: ep.number, postMerge: !!ep.postMerge, castawayId: pick ? pick.castawayId : null, correct: false, points: 0, streak: 0 };
      // Who a backup stood in for (the reveal's "In for Charlie, gone Ep 5"), or the pick that had gone with nobody left to stand.
      if(stood && stood.cameInFor) row.cameInFor = stood.cameInFor;
      // Put in for them, since they'd left it (GuessLogic).
      if(pick && pick.guessed) row.guessed = true;
      const counts = !!second && PickEmLogic.secondCounted(state, ep, parts);
      if(pick) used.add(pick.castawayId);
      if(counts) used.add(second);
      const judged = [['first', survived(pick && pick.castawayId)]];
      if(counts) judged.push(['second', survived(second)]);
      // The night's right picks first, then its wrong ones.
      const outcome = Seq.poolNight(t, judged, perCorrect);
      Object.assign(row, outcome.first);
      if(second) row.second = counts ? { castawayId: second, ...outcome.second } : { castawayId: second, correct: null, points: 0, void: true };
      // Right, and gone all the same: a way out this pool doesn't count (docs/PLAN-at-risk.md), for the words to say it.
      const how = byScore || !row.correct ? null : PickEmLogic.leftAnyway(state, ep, row.castawayId);
      if(how) row.leftAnyway = how;
      row.streak = t.current;
      // A night that emptied their lives: bought back from the next episode, or out for good.
      const fate = Seq.poolEmptied(t, ep.number, parts && parts.buyback, n => PickEmLogic.canBuyBack(state, parts.buyback, n));
      if(fate && 'back' in fate) row.boughtBack = fate.back;
      else if(fate) row.out = true;
      if(t.lives !== null) row.lives = t.lives;
      t.rows.push(row);
      return row;
    };
    // The night taken back: its lives, mulligans and streak as they were before it (a right second pick's points stay).
    const spare = (n, was) => {
      const row = t.rows[t.rows.length - 1];
      if(!row || row.episode !== n || !Seq.poolSpare(t, n, was)) return;
      for(const r of [row, row.second]) if(r){ delete r.lifeLost; delete r.forgiven; }
      delete row.out;
      row.streak = was.current;
      row.lives = was.lives;
      row.spared = true;
    };
    const result = () => {
      const h = { rows: t.rows, total: t.total, longestStreak: t.longest, currentStreak: t.current };
      if(parts) Object.assign(h, { lives: t.lives, out: t.out, mulligans: t.mulligans, buybacks: t.buybacks, cost: t.cost });
      if(t.shared) h.shared = true;
      return h;
    };
    return { t, step, spare, result };
  }
  // A11 part 2: whether a pool's end is the pool's, not each player's: one left ends it, or the night everyone left goes out
  // isn't all of them out by their points (parts.oneLeft, parts.allOut, a pool with lives ranked by who's still standing).
  static together(parts){ return !!(parts && parts.oneLeft && (parts.oneLeft === 'ends' || parts.allOut !== 'points')); }
  // The pool's walk (A11 part 2), everyone together an episode at a time, worked out from the data on every read as a draft's
  // knockouts are: { of: Map playerId -> history, ends: the episode the game ended at (one or none left), else null }.
  //   - Who's in it: everyone playing the league's own season (not a late joiner's private one, a ghost, nor someone not yet
  //     brought in), as KnockoutLogic's. Someone still catching up counts as still in (their season isn't played yet), so they
  //     hold the end off and nobody else's night is everyone's.
  //   - The night everyone left goes out (two or more still in at its start, none catching up, all of them out after it): allOut
  //     'back', they're all back in for the next episode with the lives, mulligans and streak they had before it; 'share', all
  //     out, sharing the win (standingKey ties them); 'points', all out, ranked by their points. One left going out is just
  //     going out.
  //   - oneLeft 'ends': once one or none of everyone is left (of two or more), the game ends after that episode (lastEpisode,
  //     through KnockoutLogic.endsAt): it's over (gameOver), scores as it stood then (spanView), and nothing after it is played.
  //   - At your own pace on what's already out (KnockoutLogic.waitsForAll) everybody's catching up, so the end and everyone's night wait
  //     for whoever's still in to watch that episode, as a cut does; a life is your own, gone as soon as you've watched, except where
  //     everyone going out the same night brings you all back: nobody's out on a night somebody has still to watch. What has fallen is
  //     kept (KnockoutLogic.settle: `keep`), so it stays as it fell.
  //   - It reads who went home, as every pool pick is graded (A10 part 2): an episode's early results (who went home, before the
  //     scoring) decide its picks, so they can end the game too; a correction at its final results works it out again.
  static walk(state, parts){
    const everyone = (state.players || []).filter(p => !isGhost(p) && !p.disabled && p.active !== false);
    const wait = KnockoutLogic.waitsForAll(state);
    const kept = wait ? KnockoutLogic.kept(state) : null;
    const keep = { through: 0, out: {}, ends: null };
    let blocked = false;
    const catching = new Set(wait ? [] : everyone.filter(p => GhostLogic.isCatchingUp(state, p.id)).map(p => p.id));
    const steps = new Map(everyone.map(p => [p.id, PickEmLogic.stepper(state, p.id, parts)]));
    const isIn = p => catching.has(p.id) || steps.get(p.id).t.out === null;
    let ends = null;
    const episodes = [...(state.episodes || [])].filter(ep => inPlay(state, ep.number)).sort((a,b) => a.number - b.number);
    for(const ep of episodes){
      const before = everyone.filter(isIn);
      const was = new Map(before.map(p => { const t = steps.get(p.id).t; return [p.id, { lives: t.lives, mulligans: t.mulligans, current: t.current }]; }));
      steps.forEach(st => st.step(ep));
      if(!PickEmLogic.decided(ep, state)) continue;
      const went = before.filter(p => !catching.has(p.id) && steps.get(p.id).t.out === ep.number);
      if(wait){
        const k = ep.number;
        if(kept && k <= kept.through){
          before.forEach(p => {
            const st = steps.get(p.id), gone = kept.out[p.id] === k;
            if(gone && st.t.out === null) st.t.out = k;
            else if(!gone && st.t.out === k) st.spare(k, was.get(p.id));
          });
          if(parts.allOut === 'share' && Seq.allOut(went.length, before.length)) went.forEach(p => { if(steps.get(p.id).t.out === k) steps.get(p.id).t.shared = true; });
          if(kept.ends === k){ ends = k; break; }
          continue;
        }
        if(before.some(p => (GhostLogic.startFor(state, p.id) || 1) <= k && !KnockoutLogic.watched(state, p.id, k))) blocked = true;
        if(blocked){
          if(parts.allOut === 'back') went.forEach(p => steps.get(p.id).spare(k, was.get(p.id)));
          continue;
        }
        keep.through = k;
      }
      if(Seq.allOut(went.length, before.length)){
        if(parts.allOut === 'back') went.forEach(p => steps.get(p.id).spare(ep.number, was.get(p.id)));
        else if(parts.allOut === 'share') went.forEach(p => { steps.get(p.id).t.shared = true; });
      }
      if(parts.oneLeft === 'ends' && Seq.lastLeft(everyone, isIn)){ ends = ep.number; break; }
    }
    const of = new Map([...steps].map(([id, st]) => [id, st.result()]));
    if(!wait) return { of, ends };
    if(kept) keep.through = Math.max(keep.through, kept.through);
    keep.ends = ends;
    steps.forEach((st, id) => { if(st.t.out !== null && st.t.out <= keep.through) keep.out[id] = st.t.out; });
    return { of, ends, keep };
  }
  // What a night's picks made by the show's own points (rank.level 'made': who's ahead where they've lasted as long and been right as often):
  // a history's row to a number. Nothing for a night still to decide, or one nobody has scored yet.
  static made(state){
    const by = new Map();
    const of = n => {
      if(!by.has(n)){
        const ep = (state.episodes || []).find(e => e.number === n), m = new Map();
        if(ep && EpisodeLogic.resultsStage(ep) === 'final') ActiveRosterLogic.episodeEvents(state, ep).forEach(ev => { if(ev.castawayId) m.set(ev.castawayId, (m.get(ev.castawayId) || 0) + ActiveRosterLogic.eventPoints(state, ev, n)); });
        by.set(n, m);
      }
      return by.get(n);
    };
    return r => (r.correct === null ? 0 : of(r.episode).get(r.castawayId) || 0) + (r.second && r.second.correct !== null ? of(r.episode).get(r.second.castawayId) || 0 : 0);
  }
  // Every player's history at once (Map playerId -> history), one walk for a pool that walks everyone together: the table's.
  static histories(state){
    const parts = PickEmLogic.parts(state);
    const w = PickEmLogic.together(parts) ? PickEmLogic.walk(state, parts) : null;
    return new Map((state.players || []).map(p => [p.id, w ? (w.of.get(p.id) || PickEmLogic.solo(state, p.id, parts, w.ends)) : PickEmLogic.solo(state, p.id, parts, null)]));
  }
  // Where a pool ends early (A11 part 2: one or none left, with oneLeft 'ends'), else null.
  static endsAt(state){
    const parts = PickEmLogic.parts(state);
    return parts && parts.oneLeft === 'ends' ? PickEmLogic.walk(state, parts).ends : null;
  }
  // C2 part 4b: the pool's series of totals, the shape a draft's (ScoringLogic.walk's series) and a game of questions' walk have:
  // [{ number, quiet, totals: Map playerId -> points through it }], each episode the game plays that the pool has decided, in order
  // (a pool grades on who went home, so an episode's early results decide it, as its own walk does: HandicapLogic.played), from each
  // seat's history (its pick's points, a second pick's that counted, less what a buyback cost, in the order its tally adds them), a
  // handicap's points through it added (HandicapLogic.tally) as the table adds them (HandicapLogic.apply). What head to head
  // (MatchupLogic.seatSeries) and teams of players read a pool by; its last entry is the table's total.
  static series(state){
    const all = PickEmLogic.histories(state);
    const numbers = HandicapLogic.played(state);
    const tally = HandicapLogic.tally(state, numbers);
    const players = state.players || [];
    const run = new Map(players.map(p => [p.id, 0]));
    const rowsAt = new Map(players.map(p => [p.id, new Map(((all.get(p.id) || {}).rows || []).map(r => [r.episode, r]))]));
    const quiet = new Map((state.episodes || []).map(e => [e.number, !!e.noExit]));
    return numbers.map(n => {
      const handicaps = tally ? tally(n) : null;
      const totals = new Map();
      players.forEach(p => {
        const r = rowsAt.get(p.id).get(n);
        let t = run.get(p.id);
        if(r){
          t += r.points;
          if(r.second) t += r.second.points;
          if(r.boughtBack) t -= r.boughtBack;
        }
        run.set(p.id, t);
        totals.set(p.id, handicaps ? Seq.add(t, handicaps.get(p.id) || 0) : t);
      });
      return { number: n, quiet: quiet.get(n) || false, totals };
    });
  }

  // Silently no-ops on an invalid request (unknown episode/castaway/player, an already-eliminated
  // castaway, or one the cycle / back-to-back rules exclude -- see eligibility) rather than throwing,
  // matching this file's existing convention (see e.g. SnakeDraftStrategy.pick on an already-owned
  // castaway). The frontend is expected to not offer the invalid options in the first place; this is
  // the backstop, not the primary validation surface.
  // No lock once an episode's eliminations are logged -- a pick can still be changed after the
  // outcome is known, same trust model the rest of this app already uses for bet predictions
  // (also editable at any time, no lock tied to an episode airing). The plan doesn't ask for one
  // and this app has no adversarial-security posture anywhere else either; not adding a new kind
  // of protection unprompted.
  //
  // A pool's second pick (A10 part 2: opts.second, a pool with get.second): beside a first pick already made, never the same
  // person, by the same rules (`pick.second`). Changing the first to the second's person drops the second. Someone out (a
  // pool with lives) can pick nobody (eligibility).
  static setPick(state, epId, playerId, castawayId, opts){
    const ep = PickEmLogic.findEpisode(state, epId);
    const c = Core.getCastaway(state, castawayId);
    const player = Core.getPlayer(state, playerId);
    if(!ep || !c || !player || c.status!=='active' || !inPlay(state, ep.number)) return;
    if(closedForPlay(ep, opts && opts.now) || PickEmLogic.decided(ep, state)) return; // picks close when the episode starts (or its lock says)
    const available = PickEmLogic.eligibility(state, epId, playerId).available;
    if(!available.includes(castawayId)) return;
    ep.picks = ep.picks || [];
    const existing = ep.picks.find(pk=>pk.playerId===playerId);
    // C5: a game picking several each episode (get.each): `opts.picks` the whole pick at once (each still in and theirs to pick,
    // none twice, up to `each`), else `castawayId` added to the pick while it has room.
    const each = gameOf(state).get.each;
    if(each > 1 && !(opts && opts.second)){
      let ids;
      if(opts && Array.isArray(opts.picks)){
        ids = opts.picks;
        if(ids[0] !== castawayId || ids.length > each || new Set(ids).size !== ids.length || !ids.every(id => available.includes(id))) return;
      } else {
        const now = PickEmLogic.picked(existing);
        if(now.includes(castawayId) || now.length >= each) return;
        ids = [...now, castawayId];
      }
      const pick = existing || { playerId };
      delete pick.guessed;
      pick.castawayId = ids[0];
      if(ids.length > 1) pick.more = ids.slice(1);
      else delete pick.more;
      if(!existing) ep.picks.push(pick);
      return;
    }
    if(opts && Array.isArray(opts.picks) && !(opts.picks.length === 1 && opts.picks[0] === castawayId)) return;
    if(opts && opts.second){
      const parts = PickEmLogic.parts(state);
      if(!parts || !parts.second || !existing || existing.castawayId === castawayId) return;
      existing.second = castawayId;
      return;
    }
    if(existing){
      existing.castawayId = castawayId;
      delete existing.guessed; // theirs now, not the guess put in for them (GuessLogic)
      if(existing.second === castawayId) delete existing.second;
      // A pick made the usual way, by someone who can see who's in, needs no backups (setBlind's).
      delete existing.backups;
    }
    else ep.picks.push({playerId, castawayId});
  }
  // opts.second: only the second pick (A10 part 2); else the whole pick, a second with it. In a pool with a second pick, neither
  // once the episode is locked or decided: a missing second pick counts nothing, so clearing a wrong one after the results
  // would take back what it cost (in a pool without one, a cleared pick is a miss, which changes nothing in anyone's favour).
  static removePick(state, epId, playerId, opts){
    const ep = PickEmLogic.findEpisode(state, epId);
    if(!ep) return;
    const parts = PickEmLogic.parts(state);
    if(parts && parts.second && (closedForPlay(ep) || PickEmLogic.decided(ep, state))) return;
    // C5: a pick scored by what they do, cleared after its lock, would take back what it scored (a negative week, or a week won).
    if(PickEmLogic.byMoments(state) && (closedForPlay(ep) || PickEmLogic.decided(ep, state))) return;
    if(opts && opts.second){
      const existing = (ep.picks||[]).find(pk=>pk.playerId===playerId);
      if(existing) delete existing.second;
      return;
    }
    // C5: one of several picks (`opts.castawayId`), the rest kept in order: not once the episode's locked or decided.
    if(opts && opts.castawayId){
      if(closedForPlay(ep) || PickEmLogic.decided(ep, state)) return;
      const existing = (ep.picks||[]).find(pk=>pk.playerId===playerId);
      const ids = PickEmLogic.picked(existing).filter(id => id !== opts.castawayId);
      if(!existing) return;
      if(!ids.length){ ep.picks = ep.picks.filter(pk=>pk.playerId!==playerId); return; }
      existing.castawayId = ids[0];
      if(ids.length > 1) existing.more = ids.slice(1);
      else delete existing.more;
      return;
    }
    ep.picks = (ep.picks||[]).filter(pk=>pk.playerId!==playerId);
  }

  // Who goes home? (a public pool's prediction, docs/PLAN-new-design.md step 9 part 3; settings.calls): beside the pick of
  // who survives, one call a week of who leaves. Since step 12 part 2 the call itself is a person's Call it (the
  // episode_calls table, src/lib/server/calls.ts), the same call whatever reads it, so a pool only says it takes one.
  static callsOn(state){ return !!gameOf(state).extras.calls; }
}

// ---------- League type + show registries ----------
// See the "League types" comment near the top of this file for the extension pattern. Both
// registries are plain data (id/name/description/etc.) so new entries are additive, not
// rewrites -- SHOWS today is display/terminology metadata only, not wired to any behavior yet
// (a future per-show wiki-sourcing config would attach here without changing this shape).
//
// Each type's flags are its preset spec's (game-spec flagsOf: hasRoster, hasActiveRoster, hasWeeklyPicks, hasCalls,
// hasBingo, supportsReplenish, supportsTrade, supportsFinalePredictions), filled in below the table, so what a game
// can do comes from what it is. The table says only what the spec doesn't: the name and the words. Step R1: no strategies
// here, a game plays the pieces its spec names (piecesOf).
const LEAGUE_TYPES = {
  'classic-draft': {
    id: 'classic-draft',
    name: 'Classic',
    description: 'Commissioner sets a draft order, players snake-draft castaways, score by elimination placement.'
  },
  'pickem': {
    id: 'pickem',
    name: "Eliminator Pool",
    description: 'No draft, no roster -- every episode, each player picks one castaway they think survives. No repeats until you\'ve picked everyone still in the game, and never the same one twice in a row. Ranked by longest streak of correct picks, then total correct.'
  },
  // A talk show's season game (docs/PLAN-new-design.md step 12 part 2): no draft and no cast to own, two calls about each
  // show before it starts (Call it), most right by the finale wins. The calls aren't in the state (CallsScoringStrategy).
  'weekly-calls': {
    id: 'weekly-calls',
    name: 'Weekly Calls',
    description: 'No draft, no team -- before each show, two calls about what will happen in it. Most right by the finale wins.'
  },
  // A game of questions (docs/PLAN-start-a-game-gpt.md step A4): no draft and no team, the spec's own questions answered
  // before their lock and settled by the results (AnswerLogic), most points wins. The answers live in game_answers, not
  // the state (private until each locks), so the server's game view grades and ranks them (answers.ts); in here everyone
  // is level at 0, as in Weekly Calls.
  'questions': {
    id: 'questions',
    name: 'Questions',
    description: 'No draft, no team -- questions answered before they lock, settled by the results. Most points wins.'
  },
  // The talk show's other season game (step 12 part 3): no draft and no team, a new bingo card every show (bingo.ts), most
  // lines by the finale wins. The cards aren't in the state either (CallsScoringStrategy).
  'weekly-bingo': {
    id: 'weekly-bingo',
    name: 'Weekly Bingo',
    description: 'No draft, no team -- a new bingo card every show, ticked as it happens. Most lines by the finale wins.'
  },
  // Squares (docs/PLAN-start-a-game-gpt.md track L, L3 part 2e): a sport's, no draft and no team, squares on a grid of a game's two
  // scores' last digits, each pay the square of the score's (SquaresLogic).
  'squares': {
    id: 'squares',
    name: 'Squares',
    description: "No draft, no team -- take squares on a grid of the two scores' last digits. The square of the score wins at each pay; most points wins."
  },
  // A game in stages (docs/PLAN-start-a-game-gpt.md step A12 part 1): no draft and no team of its own, each stage a game played as a
  // league of its own (stages.ts), its table the overall from the stages' tables (StageLogic).
  'stages': {
    id: 'stages',
    name: 'Stages',
    description: 'A game in stages, each a game of its own with its own rules and its own draft; the overall adds them up.'
  },
  'active-roster': {
    id: 'active-roster',
    name: 'Active Roster',
    description: 'Draft a roster, then each episode field only some of it. Points come from what your active castaways do that week (winning challenges, surviving a vote, the show\'s own moments), not from elimination placement.'
  }
};
// The flags, from each type's preset (its exclusive draft, for the two drafts: the shared variants below are the other).
// A game of questions has no preset: its flags are any such game's (nothing held, scored by its own answers).
// A game in stages (A12 part 1) has its own: nothing held, scored by its stages.
Object.values(LEAGUE_TYPES).forEach(lt => Object.assign(lt, Spec.flagsOf(Spec.PRESETS[Spec.TYPE_PRESETS[lt.id]] || (lt.id === 'stages' ? { get: { by: 'none' }, count: null, score: { by: 'stages' }, ask: [] } : lt.id === 'squares' ? { get: { by: 'squares' }, count: null, score: { by: 'squares', pays: [] }, ask: [] } : { get: { by: 'none' }, count: null, score: { by: 'answers' }, ask: [] }))));
// NOT the catalog, and no longer a default either: a new league starts with showId null and the
// commissioner picks from the catalog (defaultState / SetupLogic). The real catalog of shows and
// seasons lives in Postgres (db/migrations/0006_shows_and_seasons.sql), is managed by a super-admin
// in the Admin tab, and is what the UI reads over /api/shows -- including each show's terminology,
// via useShowTerms(). This file deliberately cannot read it, because keeping the game logic free of
// any DB dependency is what lets it stay a pure fork of the file the live app loads straight into a
// browser.
//
// What's left here is the DB-free fallback: the terms to use when there is no catalog to consult
// (the demo league, which is a Survivor season). Leagues store the show's SLUG, which is why
// 'survivor' here and the seeded row there are the same string.
const SHOWS = {
  survivor: { id: 'survivor', name: 'Survivor', castawayTerm: 'Castaway', tribeTerm: 'Tribe' }
};

// A roster league type running in shared-ownership mode. Same league type (same id, same scoring),
// but a different draft mechanic (the spec's get.order follows get.own: a blind draft, draftPiece) and
// two mid-season features switched off:
//
// - supportsReplenish/supportsTrade -> false. Both are free-agent mechanics, and shared mode has no
//   free agents (nothing is ever removed from availability). Left on, they'd be live buttons that
//   silently accomplish nothing: a pickup or add/drop takes only a castaway nobody owns, and in
//   shared mode every castaway is owned. A shared-mode replenish
//   COULD instead mean "add any still-active castaway" -- that's a real design question this plan
//   doesn't answer, so it's left out rather than guessed at.
//
// Built once per roster league type rather than per call, since getLeagueType runs on nearly every
// render. Keyed by league type id so Active Roster gets the same treatment as Classic Draft without
// either needing to know about the other.
const SHARED_OWNERSHIP_VARIANTS = {};
// Its flags are the shared draft's (flagsOf): waivers stay on for Active Roster, where shared replenish/swap has a
// defined meaning (add anyone still in the game who isn't already yours: MidSeasonLogic.availableFor), and go off for
// Classic Draft, whose replenish replaces a loss 1-for-1 from a free-agent pool, which shared mode lacks.
Object.values(LEAGUE_TYPES).forEach(lt => {
  if(!lt.hasRoster) return;
  const preset = Spec.PRESETS[Spec.TYPE_PRESETS[lt.id]];
  SHARED_OWNERSHIP_VARIANTS[lt.id] = {
    ...lt,
    ...Spec.flagsOf({ ...preset, get: { ...preset.get, own: 'shared', order: 'blind' } })
  };
});
// Best ball (docs/PLAN-start-a-game-gpt.md step A9 part 2: count { best: n }): Weekly Lineup's league type, the same id and
// scorer (ActiveRosterEventScoringStrategy, through ActiveRosterLogic.episodeScore), with no lineups to set -- each
// episode a team's best n count. Its flags are its spec's (flagsOf: no active roster, hasBestBall), for each ownership, as the
// variants above are built once.
const BEST_BALL_VARIANTS = {};
['exclusive', 'shared'].forEach(own => {
  const lt = own === 'shared' ? SHARED_OWNERSHIP_VARIANTS['active-roster'] : LEAGUE_TYPES['active-roster'];
  const preset = Spec.PRESETS['weekly-lineup'];
  BEST_BALL_VARIANTS[own] = { ...lt, ...Spec.flagsOf({ ...preset, get: { ...preset.get, own, order: Spec.ORDER_OF[own] }, count: { best: 1 } }) };
});
// Resolves the league type the game's spec plays (game-spec playsAs: from its mechanics, never a stored name), applying
// the ownership override above: its name, its words and its flags, which the screens still read (step R3 takes them to
// the spec). Returns the registry entry itself in every other case, so `getLeagueType(state).id` and the supports*/has*
// flags stay the single thing those callers read. Nothing plays through it: drafting and scoring are the spec's pieces
// (piecesOf). A spec no game plays yet can't be stored (setGame refuses it), so the fallback, Outlast, is only for a league
// with no settings. A10 part 3's draw and 3b's auction play the type their ownership and count make (their draft is a piece).
function getLeagueType(state){
  const g = gameOf(state);
  const base = LEAGUE_TYPES[Spec.playsAs(g)] || LEAGUE_TYPES['classic-draft'];
  if(base.id === 'active-roster' && Spec.countKind(g.count) === 'best') return BEST_BALL_VARIANTS[g.get.own === 'shared' ? 'shared' : 'exclusive'];
  if(g.get.by === 'draft' && g.get.own === 'shared' && SHARED_OWNERSHIP_VARIANTS[base.id]) return SHARED_OWNERSHIP_VARIANTS[base.id];
  return base;
}

// ---------- The pieces a game is made of (docs/PLAN-start-a-game-gpt.md step R1) ----------
// A game plays the composition its spec names, never a league type: its draft mechanic from how it gets its castaways (a draft's
// order: a snake, a blind draft, a draw or an auction; nothing to draft otherwise), its scorer from how it scores (score.by: the
// boot order, moments, who survives, answers and bingo lines counted outside the state, stages), and what it has from the rest of
// it (game-spec flagsOf: a lineup is a draft whose starters count, best ball one whose best n do, a pool a pick each episode;
// waivers, side bets and finale predictions beside a draft). Drafting and scoring ask this, and so does everything outside this
// file that scores a game or reads what it holds (the Games tab's table, an episode's lines, the couch's standings, the computer
// players). A spec no game plays can't be stored (setGame refuses it), so the fallback, an Outlast drafted the way the spec
// says (a shared draft blind, a draw or an auction as such, as the league types' fallback played it), is only for a league
// with no settings.
const DRAFT_PIECES = { snake: SnakeDraftStrategy, blind: BlindDraftStrategy, draw: DrawDraftStrategy, auction: AuctionDraftStrategy };
const SCORE_PIECES = {
  place: EliminationOrderScoringStrategy, moments: ActiveRosterEventScoringStrategy, stats: ActiveRosterEventScoringStrategy, survive: PickEmScoringStrategy,
  answers: CallsScoringStrategy, lines: CallsScoringStrategy, stages: StagesScoringStrategy,
  // L3 part 2e: squares, their pays.
  squares: SquaresScoringStrategy,
};
let OUTLAST_GAME = null;
// The game a league's pieces come from: its own, or (no game plays it) Outlast, drafted with the spec's ownership and, for a
// draw or an auction, its order.
function playedGame(state){
  const g = gameOf(state);
  if(Spec.playsAs(g)) return g;
  const outlast = OUTLAST_GAME || (OUTLAST_GAME = Spec.fullSpec({ preset: 'outlast' }));
  if(!g || !g.get || g.get.by !== 'draft') return outlast;
  const own = g.get.own === 'shared' ? 'shared' : 'exclusive';
  const order = g.get.order === 'draw' || g.get.order === 'auction' ? g.get.order : Spec.ORDER_OF[own];
  return { ...outlast, get: { ...outlast.get, own, order } };
}
function draftOf(g){
  return (g.get.by === 'draft' && Object.prototype.hasOwnProperty.call(DRAFT_PIECES, g.get.order) && DRAFT_PIECES[g.get.order]) || NoDraftStrategy;
}
/** The draft mechanic the game's spec names (NoDraftStrategy for a game with nothing to draft). */
function draftPiece(state){ return draftOf(playedGame(state)); }
/** The scorer the game's spec names (its score.by). */
function scorePiece(state){ return SCORE_PIECES[playedGame(state).score.by]; }
/**
 * Everything a game is made of: { draft, scorer } (the two strategies), { holds, counts, scores, ranks } (its spec's get.by,
 * count's kind, score.by and rank.by) and its flags (game-spec flagsOf: hasRoster, hasActiveRoster, hasWeeklyPicks, ...,
 * supportsReplenish, supportsFinalePredictions). Frozen and kept per game: a carried spec (settings.game) is replaced, never
 * changed in place, so its pieces are worked out once; a game read from its fields is read fresh on each call, as gameOf is.
 */
const PIECES = new WeakMap();
function piecesOf(state){
  const g = playedGame(state);
  let p = PIECES.get(g);
  if(!p){
    p = Object.freeze({
      draft: draftOf(g), scorer: SCORE_PIECES[g.score.by],
      holds: g.get.by, counts: Spec.countKind(g.count), scores: g.score.by, ranks: g.rank.by,
      ...Spec.flagsOf(g),
    });
    PIECES.set(g, p);
  }
  return p;
}

// How many castaways each player drafts: the spec's get.each (none without a draft). For Active Roster that's the
// active slots plus the bench, by definition (the spec's team is the lineup and the bench together), so a commissioner
// can't set a team that could never fill its lineup. Every draft mechanic asks through here.
function rosterSize(state){
  const get = gameOf(state).get;
  return get.by === 'draft' ? get.each : 0;
}

// Whether replacements (pre-v2 "pickups") / swaps (pre-v2 "add/drops") happen in this league. Two
// independent things have to be true, and keeping them separate matters:
//   1. CAPABILITY -- the league type/ownership mode can support it at all (supportsReplenish /
//      supportsTrade). Shared Classic and Eliminator Pool can't. Not the commissioner's call.
//   2. CHOICE -- the league's waiver settings (WaiverLogic.config, docs/PLAN-waivers-v2.md):
//      replacements unless replaceRule is 'never'; swaps when windows with swaps open on a schedule,
//      or a window the commissioner opened allows them right now.
// Everything that shows or opens waivers asks through here (or WaiverLogic) rather than reading the
// settings itself, so the UI can't offer a move the route would refuse (or vice versa).
function replenishAvailable(state){
  return WaiverLogic.replaceRule(state) !== 'never';
}
function tradeAvailable(state){
  if(!WaiverLogic.supported(state)) return false;
  const w = WaiverLogic.windows(state);
  return (w.schedule !== 'manual' && w.swaps > 0) || WaiverLogic.swapsAllowed(WaiverLogic.current(state)) > 0;
}
function finalePredictionsAvailable(state){
  return !!finaleOfGame(state);
}
// A draft's finale predictions, as the spec's two questions say them ({ top3, winner, from }: their points), or null. C2 part 4c: the
// first two of its questions, its own after them.
function finaleOfGame(state){
  const g = gameOf(state);
  return g.get.by === 'draft' ? Spec.finaleIn(g.ask) : null;
}
// Side bets, where they count ({ points }: each new one's), or null: only beside a draft (A4: a pool, Weekly Calls and
// Weekly Bingo never scored them, so they don't offer them). What everything that shows or takes a bet asks.
function betsOn(state){
  const g = gameOf(state);
  return Spec.betsFit(g) ? g.extras.bets : null;
}

// ---------- DraftLogic ----------
// Thin dispatcher -- see "The pieces" comment near the top of this file. Delegates every method to
// the draft mechanic the spec names (draftPiece: a snake, a blind draft, a draw, an auction, or
// NoDraftStrategy for a game with nothing to draft).
class DraftLogic {
  // A12 part 1: a draft that opens at its game's start (the draft room's opens 'start': a later stage's, by default) drafts from
  // who's still in then. Why it isn't open yet, or null (open, or a draft that opens any time): it opens once the game's start is
  // known and the episode before it has results, and stays open once anyone is on a team from it, whatever those results do after.
  // A Start before then waits for it (isStarted stays false; a draw deals and an auction settles only once it's open).
  static waits(state){
    const g = gameOf(state);
    const room = g.get.by === 'draft' ? g.extras.draft : null;
    if(!room || (room.opens !== 'start' && !PaidLogic.on(state)) || DraftLogic.begun(state)) return null;
    const first = startEpisode(state);
    if(first === null) return "The draft opens once it's known where the game starts";
    if(first <= 1) return null;
    const before = (state.episodes || []).find(e => e.number === first - 1);
    return before && EpisodeLogic.hasResults(before) ? null : `The draft opens once Episode ${first - 1}'s results are in`;
  }
  // Anyone is on a team from the draft: a pick, a draw, a blind draft's reveal, an auction settled.
  static begun(state){ return (state.draftPicksMade || 0) > 0 || DrawLogic.drawn(state) || BlindDraftLogic.isRevealed(state) || AuctionLogic.settled(state); }
  static syncOrder(state){ return draftPiece(state).syncOrder(state); }
  // Rule 2 for a draft (the main session, 2026-12-20, lane 6 part 22): a sport's game whose every move closes at its start (a one-game
  // draft, a team's next few: every pick counts, no lineup after it) takes no pick once its first game has kicked off, for everyone,
  // whatever their pace: a pick made after then knows the action. The kickoff it shuts at (the start episode's airsAt, kept on a seat
  // behind's copy: GhostLogic.kicksOff), else null. Shut, the draft is over (currentTurn): nobody's on the clock, a pick it didn't make
  // stays empty, and someone joining after takes no turn in it.
  static shutsAt(state){
    if(!GhostLogic.kicksOff(state) || gameOf(state).closes !== 'start') return null;
    const n = startEpisode(state) ?? 1;
    const ep = (state.episodes || []).find(e => e.number === n);
    return ep && ep.airsAt && Number.isFinite(Date.parse(ep.airsAt)) ? ep.airsAt : null;
  }
  static shut(state, now){ const at = DraftLogic.shutsAt(state); return !!at && (now || Date.now()) >= Date.parse(at); }
  // A draft its set time has opened that nobody has been told of (lane 7 part 19): a turn-based one, a blind one or an auction (a draw
  // deals itself), not started by hand, no pick made, within a day of its time (one long past was never news). The server opens it once
  // (openByTime, under the league's lock: league-read.ts on the first read, db/reminders.js hourly) and tells its people.
  static openDue(state, now){
    if(state.draftStartedAt || state.draftForceStarted || (state.settings && state.settings.archivedAt)) return false;
    if(gameOf(state).get.by !== 'draft' || DrawLogic.on(state) || !DraftLogic.isStarted(state) || DraftLogic.begun(state) || DraftLogic.shut(state, now)) return false;
    const at = Date.parse(gameOf(state).extras.draft.at);
    return (now || Date.now()) - at < 24 * HOUR_MS && (state.castaways || []).some(c => c.status === 'active');
  }
  // Opens it: started at its set time, its first turn's clock from then. Whether it did.
  static openByTime(state, now){
    if(!DraftLogic.openDue(state, now)) return false;
    state.draftStartedAt = new Date(gameOf(state).extras.draft.at).toISOString();
    KeeperLogic.settle(state);
    return true;
  }
  static currentTurn(state){
    const turn = draftPiece(state).currentTurn(state);
    return turn && !turn.isComplete && DraftLogic.shut(state) ? { isComplete: true, shut: true } : turn;
  }
  static isStarted(state){ return !DraftLogic.waits(state) && draftPiece(state).isStarted(state); }
  // A10 part 4: keepers lock as the draft starts (a draw locks them itself, before it deals).
  static forceStart(state){ const out = draftPiece(state).forceStart(state); KeeperLogic.settle(state); return out; }
  static reorder(state, fromIdx, toIdx){ return draftPiece(state).reorder(state, fromIdx, toIdx); }
  static move(state, idx, delta){ return draftPiece(state).move(state, idx, delta); }
  static pick(state, castawayId, opts){ if(DraftLogic.waits(state) || DraftLogic.shut(state)) return; return draftPiece(state).pick(state, castawayId, opts); }
  static undo(state, castawayId){ return draftPiece(state).undo(state, castawayId); }
}

// ---------- StageLogic: a game in stages (docs/PLAN-start-a-game-gpt.md step A12 part 1: the spec's stages and overall) ----------
// "Pre-merge and post-merge are separate games with their own drafts, plus an overall winner", "a second draft at the merge". A game
// in stages is a league whose spec names its stages, each a game of its own played as a league of its own tied to it
// (src/lib/server/stages.ts: leagues.stage_of), so every stage plays exactly as that game does alone; this league holds the seats (a
// seat joining it joins every stage) and its table is the overall. The stages' tables reach it as the server reads them (stageWalk,
// as a game of questions' answers do: answer-points.ts asItStands), each as it stood after every episode it played, so a viewer's
// copy reads the overall at their mark (SpoilerLogic.viewThrough cuts the walk too):
//   state.stageWalk  { stages: [{ key, leagueId, from, to, entries: [{ episode, over, rows: [{ playerId, points, place }] }] }] }
// The overall (spec.overall): points (each stage's total as its table shows it, added up, every stage as it stands), places (for
// each stage that's over, points for your place there: `places` [1st, 2nd, ...], else one for each of you below you plus one; ties
// share the higher place) or wins (stages won, ties all win; level on that, places, then points). A stage not started for the viewer
// counts nothing, and someone not in a stage's table scores nothing from it. Nothing is stored: the walk is worked out on each read.
//
// A12 part 2, a stage a format change starts (a stage's `on`): its copies are leagues the server makes when the change comes
// (change-stages.ts), each keyed `<stage id>@<the change's id>` (format-timeline.js stageTriggers: `<episode>:<kind>`), one for the
// first such change after the stage before it started, or one at every such change ("again"); the walk carries each copy, and the
// standings each in order. Where each starts and ends is the plan (changePlan), worked out from the season's format state over time
// each time the server settles: only a change research is sure of, from the episode it takes effect or the first still open; the
// stage before ends where the copy starts; a change no longer in the data (a corrected report) takes its copy away. What the game
// remembers of it (the server writes it; the plan reads it):
//   state.changeStages { seen: { key: the first episode still open when the change was first seen }, decided: { key: { do: 'start' |
//                        'skip', by, at } } (the maker's, or A14 part 1's vote once it's decided: by 'vote'), told: [what Recent
//                        changes has said], undone: [copies taken away] }
//
// A14 part 1, the players' vote (extras.changes.ok 'vote'): a change waits for the game's players as it waits for the maker's OK,
// until the lock of the episode it would start with. Each seat in the game (no late joiner playing a season of their own, no
// computer player) votes start or skip, and can change it until the vote's decided: once more than half of them say the same, it is
// (recorded in `decided`, by 'vote', so nobody joining or leaving later moves it); at the lock, the votes cast decide (every one cast
// before it: changePlan's input), and a tie or nobody voting is the game's default (unanswered). The maker's own answer stands over
// the vote (their undo). The votes themselves are never in the state (the server keeps them in stage_change_votes, migration 0205:
// every route returns the state whole), so what each said stays hidden until it's decided: answers that depend on each other stay
// hidden until the lock. A player-decided outcome changes the game only.
//
// A12 part 3, a side stage (a stage's `side` { held }): it plays beside the game's own stages, a copy of it for each spell of a grouping
// research is sure has held `held` episodes and goes on (format-timeline.js sideTriggers), keyed `<stage id>@<the spell's id>` (`s<the
// episode that showed it>`), from the episode after (or the first still open; never before the game starts), until research is sure the
// grouping changed (the later of its last episode and the one whose research said so: a side stage carries on while research isn't
// sure), or its own end. The game's own stages are untouched by it; its copies count in the overall as any stage's, and the game ends
// with its own last stage. Taken as a format change is (extras.changes), through the same record.
//
// A12 part 4b, one game across two shows (a stage's `season`): a stage on another season is a league on that season, its entries that
// season's episodes, so the walk says which (`season`, its key, on such a stage only) and when each aired (`at`, where known). Nothing
// is compared across seasons by episode number: a viewer's copy cuts the game's own season's stages at their mark (cutWalk) and the
// server cuts each other season's at the viewer's mark there (answer-points.ts stageWalk, spoiler-safe: nothing of it without one);
// the standings read such a stage as the walk has it. A game with an own stage on another season (Spec.crosses) is over once every own
// stage is (overAcross: never at its own season's end, gameOver), ends on its own season where its last own stage there does (endsAt),
// and a stage beside it on another season counts what aired by the time the game ended (its entries' `at`).
class StageLogic {
  static on(state){ return !!state && scorePiece(state) === StagesScoringStrategy; }
  static stages(state){ return StageLogic.on(state) ? gameOf(state).stages : []; }
  static overallOf(state){ const o = gameOf(state).overall; return o && typeof o === 'object' ? o : Spec.OVERALL; }
  static walkOf(state){ return state && state.stageWalk && Array.isArray(state.stageWalk.stages) ? state.stageWalk : null; }
  static withWalk(state, walk){ return walk ? { ...state, stageWalk: walk } : state; }
  // The walk as a viewer through episode n sees it: each stage's tables through n (A12 part 4b: a stage on another season is cut at
  // the viewer's mark there, by the server: n is the game's own season's).
  // BACKLOG 61 (2026-11-14): with the game's stages (`stages`, the spec's), where a stage starts and ends is cut too. A start or an
  // end the spec fixes at an episode is the game's rule, known to everyone. Any other (a phase's, a format change's, the game ending
  // early) is what the season's results said: its start stays out until the viewer has seen the episode before it, its end until
  // they've seen that episode, as SpoilerLogic.spanAhead cuts a stage's own league.
  static cutWalk(walk, n, stages){
    if(!walk || !Array.isArray(walk.stages) || !Number.isInteger(n)) return walk;
    const fixed = (st, end) => {
      const spec = (stages || []).find(x => x.id === st.key);
      const at = spec && spec.game && spec.game.span ? spec.game.span[end] : undefined;
      return Number.isInteger(at) && !Spec.stageOn(spec);
    };
    return { ...walk, stages: walk.stages.map(st => {
      if(st.season) return st;
      const cut = { ...st, entries: (st.entries || []).filter(e => e.episode <= n) };
      if(!stages) return cut;
      const noStart = Number.isInteger(st.from) && n < st.from - 1 && !fixed(st, 'from');
      const noEnd = noStart || (Number.isInteger(st.to) && n < st.to && !fixed(st, 'to'));
      if(noStart) cut.from = null;
      if(noEnd) cut.to = null;
      return cut;
    }) };
  }
  // A12 part 4b: an own stage of the game plays on another season.
  static crosses(state){ return StageLogic.on(state) && Spec.crosses(StageLogic.stages(state)); }
  // Each stage as it stood after the latest episode this copy has results for: { key, name, leagueId, from, to, started, over,
  // rows }, in the spec's order.
  static standings(state){
    const walk = StageLogic.walkOf(state);
    const latest = SpoilerLogic.latestWithResults(state);
    // A12 part 4a: a stage scored outside the game (its walk says `outside`: bingo, Weekly Calls) counts each episode as it airs,
    // results or not (a talk show's lines and calls are the couch's say).
    const aired = Math.max(latest, ...(state.episodes || []).filter(e => hasAired(e)).map(e => e.number));
    // A12 part 4b: a stage on another season as the walk has it (its own season's results, cut at the viewer's mark there); `atCap`,
    // only what aired by then (a stage beside a game that ended on another season).
    const row = (st, w, copy, cap, atCap) => {
      const season = Spec.seasonKey(Spec.stageSeason(st));
      const upTo = season ? Infinity : Math.min(w && w.outside ? aired : latest, cap);
      const entries = w ? (w.entries || []).filter(e => e.episode <= upTo && !(atCap !== undefined && e.at && Date.parse(e.at) > atCap)) : [];
      const last = entries.length ? entries[entries.length - 1] : null;
      // A12 part 4c (part 4b's item 8): a stage on another season that never started is over once its league is (its season ended
      // before its start, the walk's `ended`, as far as the viewer has seen there), counting nothing, so the game can end.
      const over = !!(last && last.over) || (!!season && !last && !!(w && w.ended));
      return { key: w ? w.key : st.id, stage: st.id, copy, side: !!Spec.stageSide(st), alongside: !!Spec.stageAlongside(st), season, name: st.name || null, leagueId: w ? w.leagueId : null, from: w ? w.from : null, to: w ? w.to : null, started: !!last, over, rows: last ? last.rows : [], ...(last && last.at ? { at: last.at } : {}) };
    };
    // A12 part 2: a stage a format change starts is its copies, in the order they start (none until its change comes); A12 part 3: a
    // side stage too (none until a grouping lasts).
    const rowsOf = (st, cap, atCap) => {
      if(!Spec.stageOn(st) && !Spec.stageSide(st)) return [row(st, walk ? walk.stages.find(x => x.key === st.id) : null, null, cap, atCap)];
      const mine = (walk ? walk.stages : []).filter(x => StageLogic.copyOf(x.key) === st.id).sort((a, b) => (a.from ?? Infinity) - (b.from ?? Infinity));
      return mine.map((w, i) => row(st, w, i + 1, cap, atCap));
    };
    const stages = StageLogic.stages(state);
    const own = stages.filter(st => !Spec.isBeside(st)).flatMap(st => rowsOf(st, Infinity));
    // A12 part 4a: once the game's own last stage is over, each stage beside it (side or alongside) counts as it stood there and is
    // over too (a game that ended early, its race won or one left standing: by places or wins it still counts). A12 part 4b: a game
    // with an own stage on another season once every own stage is over; a stage beside it on another season (or any, in such a game)
    // counts what aired by the time the last of them ended.
    const crossing = Spec.crosses(stages);
    const last = own[own.length - 1];
    const done = crossing ? own.length > 0 && own.every(x => x.over) : !!(last && last.over);
    // Where the game's own stages on its own season end, once the last of them there is over (part 4b: a stage beside them there plays
    // inside that, schema.js alongsideSpan).
    const homes = own.filter(x => !x.season);
    const lastHome = homes[homes.length - 1];
    const end = lastHome && lastHome.over && Number.isInteger(lastHome.to) ? lastHome.to : null;
    // When the game ended, for a stage beside it on another season: the latest of its own stages' last airings, once every one is known
    // (else, as it stands: Noticed).
    const ats = own.map(x => (x.at ? Date.parse(x.at) : NaN));
    const endAt = done && ats.length && ats.every(t => !Number.isNaN(t)) ? Math.max(...ats) : undefined;
    const beside = stages.filter(st => Spec.isBeside(st)).flatMap(st => {
      if(!Spec.stageSeason(st)) return rowsOf(st, end ?? Infinity).map(x => ((crossing ? done : end !== null) ? { ...x, over: true } : x));
      return rowsOf(st, Infinity, endAt).map(x => (done ? { ...x, over: true } : x));
    });
    return [...own, ...beside];
  }
  // A12 part 2: the stage a copy's key is of (`<stage id>@<change id>`), or null for a stage's own key.
  static copyOf(key){ const at = String(key || '').indexOf('@'); return at > 0 ? String(key).slice(0, at) : null; }
  static copyKey(stageId, changeId){ return `${stageId}@${changeId}`; }
  // The stages a format change starts (their `on` whole).
  static onStages(state){ return StageLogic.stages(state).filter(st => !!Spec.stageOn(st)); }
  // A12 part 2b: the stages the one before's 'next-stage' fallback starts (Spec.nextStageAts): that stage ends where its group
  // question or its group slots can't be played as the groups stand, and this one starts then (format-timeline.js groupsGone,
  // one more of its triggers: the server's, change-stages.ts).
  static fallbackStarts(state){
    const list = StageLogic.stages(state);
    return new Set(list.filter((st, i) => !!Spec.stageOn(st) && Spec.fallsTo(list, i)).map(st => st.id));
  }
  // A12 part 3: the side stages (their `side` whole).
  static sideStages(state){ return StageLogic.stages(state).filter(st => !!Spec.stageSide(st)); }
  // How the game takes a format change (extras.changes, its defaults Spec.CHANGES), or null for a game no change moves (A12 part 3: a
  // side stage is taken the same way).
  static changesOf(state){
    if(!StageLogic.onStages(state).length && !StageLogic.sideStages(state).length) return null;
    const c = gameOf(state).extras.changes;
    return { ...Spec.CHANGES, ...(c && typeof c === 'object' ? c : {}) };
  }
  // What the game remembers of its format changes (state.changeStages), whole.
  static changeRecord(state){
    const r = state && state.changeStages && typeof state.changeStages === 'object' ? state.changeStages : {};
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    return { seen: obj(r.seen), decided: obj(r.decided), told: Array.isArray(r.told) ? r.told : [], undone: Array.isArray(r.undone) ? r.undone : [] };
  }
  // A14 part 1: who votes on the game's format changes (extras.changes.ok 'vote'): each seat in it, but a late joiner playing a season
  // of their own (a ghost), a computer player and anyone disabled.
  static voters(state){
    return (state.players || []).filter(p => !isGhost(p) && p.automated !== true && !p.disabled && p.active !== false).map(p => p.id);
  }
  // A14 part 1: a change's votes (`ballots`, { playerId: 'start' | 'skip' }: the server's, stage_change_votes, every one cast, each by
  // a seat that could vote then) as they stand: { start, skip, voted, of (how many can vote now), decided: 'start' | 'skip' once more
  // than half of them say the same, else null }.
  static tally(state, ballots){
    const list = Object.values(ballots && typeof ballots === 'object' ? ballots : {}).filter(v => v === 'start' || v === 'skip');
    const start = list.filter(v => v === 'start').length;
    const skip = list.length - start;
    const of = StageLogic.voters(state).length;
    const decided = start * 2 > of ? 'start' : skip * 2 > of ? 'skip' : null;
    return { start, skip, voted: list.length, of, decided };
  }
  // A14 part 1: a seat's vote on a change (`key`, a copy's) that waits for the players' vote: 'start' or 'skip', on the change's votes
  // so far (`ballots`, the server's), changeable until the vote's decided. Once more than half of the game's players say the same with
  // it, the vote is decided: recorded in the game's `decided` (by 'vote'). Whether it's still open (before the lock) is the plan's, the
  // server's to check; the vote itself is the server's to keep. A problem (in words), or null once it's taken.
  static vote(state, key, what, playerId, ballots, at){
    if(what !== 'start' && what !== 'skip') return "Vote 'start' or 'skip'";
    const conf = StageLogic.changesOf(state);
    if(!conf || conf.ok !== 'vote') return "This game's players don't vote on its format changes";
    const stage = StageLogic.copyOf(key);
    if(!stage || ![...StageLogic.onStages(state), ...StageLogic.sideStages(state)].some(st => st.id === stage)) return "That isn't one of this game's format changes";
    if(!StageLogic.voters(state).includes(playerId)) return 'Only a seat in the game votes';
    const rec = StageLogic.changeRecord(state);
    if(rec.decided[key]) return "It's been decided";
    const t = StageLogic.tally(state, { ...(ballots && typeof ballots === 'object' ? ballots : {}), [playerId]: what });
    if(t.decided) state.changeStages = { ...rec, decided: { ...rec.decided, [key]: { do: t.decided, by: 'vote', at: at || null } } };
    return null;
  }
  // The maker's answer on a change that starts a stage (`key`, a copy's): 'start' or 'skip' (an undo, once it's started), by whom
  // and when. A problem (in words), or null once it's recorded.
  static decide(state, key, what, by, at){
    if(what !== 'start' && what !== 'skip') return "Say 'start' or 'skip'";
    const stage = StageLogic.copyOf(key);
    if(!stage || ![...StageLogic.onStages(state), ...StageLogic.sideStages(state)].some(st => st.id === stage)) return "That isn't one of this game's format changes";
    const rec = StageLogic.changeRecord(state);
    rec.decided = { ...rec.decided, [key]: { do: what, by: by || null, at: at || null } };
    state.changeStages = rec;
    return null;
  }
  /**
   * Where the stages a format change starts play (A12 part 2), worked out from the season's format state over time each time the
   * server settles (change-stages.ts), never stored: pure. `input`:
   *   triggers  { stageId: format-timeline.js stageTriggers(timeline, its on.change) }: `act` the changes research is sure of,
   *             `held` the ones it isn't (flagged, never acted on)
   *   starts    { stageId: the episode it plays from (its league's), or null while it waits } for the stages before
   *   copies    { key: { from } } the copies made and still live (their leagues' starts)
   *   open      the first episode still open for moves (the one after the latest that's aired or has results)
   *   last      the season's last episode, when it's known
   * A stage a change starts begins at the first change of its kinds research is sure of after the stage before it started (one per
   * episode: two in one episode start one copy); with `again`, a copy at every such change after it, until the next stage a change
   * starts begins (at most Spec.MAX_COPIES). Each plays from the episode its change takes effect or the first still open, whichever
   * is later, and never moves once that's aired; the stage before (or the copy before) ends with the episode before it. With the
   * maker's OK (extras.changes.ok 'maker'), a change nobody has answered waits until the lock of the episode it would start with
   * (`until`: from when it was first seen), then the game's default (unanswered: 'start' from the first episode still open, or
   * 'carry-on'); a skip is never started (and takes a started copy away). A14 part 1, the players' vote ('vote'): the same wait, the
   * vote decided once more than half the game's players say the same (StageLogic.vote records it), else at the lock by the votes cast
   * (`votes` { key: { start, skip } }, the server's count of every vote cast: more skips, skipped; more starts, from the first still
   * open; a tie or none, the default). Two still to come that both start at the first episode
   * still open: the later change is the format now, so it alone starts. Returns { entries: [{ key, stage, copy (1, 2, ... for a
   * copy; null for a stage before them), trigger, from, to (the plan's end: an episode, the stage's own end for the last copy;
   * undefined where the plan says nothing), side (A12 part 3) }], pending, lapsed, skipped, held, late (past the season's end),
   * capped, superseded, unplayed (A12 part 3: a side copy whose grouping changed before it could play), seen: { key: open } first
   * seen now }.
   * A12 part 3, a side stage: its triggers are format-timeline.js sideTriggers' (a spell that held `held` episodes, research sure it
   * goes on), a copy for each, once the game's first stage has started: from the spell's next episode or the first still open (never
   * before the game's start), never moving once that's aired, with the maker's OK as a change's; to where research is sure the grouping
   * changed (`closes`: the later of its last episode and the one whose research said so), else the stage's own end; unsure (`closing`),
   * it plays on, held and said. The game's own stages are never moved by one.
   */
  static changePlan(state, input){
    const inp = input || {};
    const open = Number(inp.open);
    const last = Number.isInteger(inp.last) ? inp.last : null;
    const out = { entries: [], pending: [], lapsed: [], skipped: [], held: [], late: [], capped: [], superseded: [], unplayed: [], seen: {} };
    const stages = StageLogic.stages(state);
    const first = stages.findIndex(st => !!Spec.stageOn(st));
    const sides = StageLogic.sideStages(state);
    if((first < 1 && !sides.length) || !Number.isInteger(open)) return out;
    const conf = StageLogic.changesOf(state);
    const rec = StageLogic.changeRecord(state);
    const starts = inp.starts || {};
    const made = inp.copies || {};
    // Where a copy for change `c` plays from: its start once that's aired, else the change's or the first still open (or `floor`);
    // null while the maker's OK (or A14 part 1's vote) holds it, once it lapsed, or when it's skipped (each recorded in `out` when
    // `record`).
    const startOf = (st, c, key, record, floor) => {
      const d = rec.decided[key];
      const had = made[key];
      const from = () => Math.max(c.from, open, Number.isInteger(floor) ? floor : 0);
      if(d && d.do === 'skip'){ if(record) out.skipped.push({ key, stage: st.id, trigger: c }); return null; }
      if(had && Number.isInteger(had.from) && had.from < open) return had.from;
      if(conf.ok !== 'auto' && !(d && d.do === 'start') && !had){
        const seen = Number.isInteger(rec.seen[key]) ? rec.seen[key] : open;
        if(record && !Number.isInteger(rec.seen[key])) out.seen[key] = open;
        const until = Math.max(c.from, seen);
        if(open <= until){ if(record) out.pending.push({ key, stage: st.id, trigger: c, until }); return null; }
        // A14 part 1: the players' vote at the lock, the votes cast deciding (a tie, or nobody voting: the game's default).
        if(conf.ok === 'vote'){
          const t = (inp.votes && inp.votes[key]) || { start: 0, skip: 0 };
          if(t.skip > t.start){ if(record) out.skipped.push({ key, stage: st.id, trigger: c }); return null; }
          if(t.start > t.skip) return from();
        }
        if(conf.unanswered !== 'start'){ if(record) out.lapsed.push({ key, stage: st.id, trigger: c, until }); return null; }
      }
      return from();
    };
    if(first >= 1) StageLogic.chainPlan(inp, out, { stages, first, last, made, startOf });
    // A12 part 3: the side stages, once the game's first stage has started.
    const gameStart = stages.length && Number.isInteger(starts[stages[0].id]) ? starts[stages[0].id] : null;
    if(gameStart !== null) for(const st of sides) out.entries.push(...StageLogic.sidePlan(st, inp, out, { open, last, gameStart, made, startOf }));
    return out;
  }
  // A12 part 2's plan for the stages a format change starts (changePlan's), into `out`.
  static chainPlan(inp, out, { stages, first, last, made, startOf }){
    const starts = inp.starts || {};
    stages.slice(0, first).forEach(st => {
      const from = Number.isInteger(starts[st.id]) ? starts[st.id] : null;
      out.entries.push({ key: st.id, stage: st.id, copy: null, trigger: null, from, to: undefined });
    });
    // The stage right before: nothing starts on a change until it has (a phase start not known yet holds everything back).
    const base = out.entries[out.entries.length - 1];
    let after = base ? base.from : null;
    // A stage's copies after episode `after` (its outcomes recorded in `out` only when `record`: the look ahead doesn't).
    const copiesOf = (st, from0, record) => {
      const o = Spec.stageOn(st);
      const t = (inp.triggers && inp.triggers[st.id]) || { act: [], held: [] };
      const byFrom = new Map();
      (t.act || []).filter(c => Number.isInteger(c.from) && c.from > from0).sort((a, b) => a.from - b.from).forEach(c => { if(!byFrom.has(c.from)) byFrom.set(c.from, c); });
      let cands = [...byFrom.values()];
      if(record) (t.held || []).filter(c => Number.isInteger(c.from) && c.from > from0).forEach(c => out.held.push({ stage: st.id, trigger: c }));
      // Once: a copy already made stays the stage's (a change that turns sure later doesn't take its place).
      if(!o.again){
        const had = cands.find(c => made[StageLogic.copyKey(st.id, c.id)]);
        if(had) cands = [had];
      }
      const mine = [];
      for(const c of cands){
        const key = StageLogic.copyKey(st.id, c.id);
        const from = startOf(st, c, key, record);
        if(from === null) continue;
        if(last !== null && from > last){ if(record) out.late.push({ key, stage: st.id, trigger: c }); continue; }
        const prev = mine[mine.length - 1];
        if(prev && prev.from >= from){
          mine.pop();
          if(record) out.superseded.push({ key: prev.key, stage: st.id, trigger: prev.trigger, by: key });
        }
        if(mine.length >= Spec.MAX_COPIES){ if(record) out.capped.push({ key, stage: st.id, trigger: c }); continue; }
        mine.push({ key, stage: st.id, copy: 0, trigger: c, from, to: undefined });
        if(!o.again) break;
      }
      return mine;
    };
    // A12 part 4a: only the stages a change starts (a stage beside the game's own, side or alongside, is never one).
    const on = stages.slice(first).filter(st => !!Spec.stageOn(st));
    const copies = [];
    for(let j = 0; j < on.length && after !== null; j++){
      let mine = copiesOf(on[j], after, true);
      if(!mine.length) break;
      // Until the next stage a change starts begins: a change of this stage's kinds after that is no longer this stage's.
      const next = on[j + 1] ? copiesOf(on[j + 1], mine[0].from, false)[0] : null;
      if(next) mine = mine.filter(x => x.from < next.from);
      mine.forEach((x, i) => { x.copy = i + 1; });
      copies.push(...mine);
      after = mine[0].from;
    }
    copies.forEach((x, i) => {
      const nx = copies[i + 1];
      const st = stages.find(s => s.id === x.stage);
      const own = st.game.span ? st.game.span.to : null;
      x.to = nx ? nx.from - 1 : own && typeof own === 'object' ? { ...own } : own;
    });
    if(base) base.to = copies.length ? copies[0].from - 1 : null;
    out.entries.push(...copies);
  }
  // A12 part 3: a side stage's copies (changePlan's): one for each grouping its triggers say lasted, in the order they open. Its end
  // never past the game's own (its own episode, else the game's once known: `inp.end`, a phase end settled).
  static sidePlan(st, inp, out, { open, last, gameStart, made, startOf }){
    const t = (inp.triggers && inp.triggers[st.id]) || { act: [], held: [] };
    (t.held || []).forEach(c => out.held.push({ stage: st.id, trigger: c }));
    const own = st.game.span ? st.game.span.to : null;
    const ends = [own, inp.end].filter(x => Number.isInteger(x));
    const ownEnd = ends.length ? Math.min(...ends) : null;
    const mine = [];
    for(const c of (t.act || []).filter(x => Number.isInteger(x.from)).sort((a, b) => a.from - b.from)){
      const key = StageLogic.copyKey(st.id, c.id);
      // Where it would play from (startOf's, before the maker is asked): past the season or the game's end, or its grouping changed
      // before then, it never plays, and nobody is asked about it.
      const had = made[key];
      const first = had && Number.isInteger(had.from) && had.from < open ? had.from : Math.max(c.from, open, gameStart);
      if((last !== null && first > last) || (ownEnd !== null && first > ownEnd)){ out.late.push({ key, stage: st.id, trigger: c }); continue; }
      let to = own && typeof own === 'object' ? { ...own } : own;
      if(ownEnd !== null && !(own && typeof own === 'object')) to = ownEnd;
      if(c.closes){
        const at = Math.max(c.closes.at, c.closes.episode);
        to = ownEnd !== null ? Math.min(at, ownEnd) : at;
        if(to < first){ out.unplayed.push({ key, stage: st.id, trigger: { ...c, episode: c.closes.episode } }); continue; }
      }
      const from = startOf(st, c, key, true, gameStart);
      if(from === null) continue;
      // Research isn't sure its grouping changed: it plays on, said.
      if(c.closing) out.held.push({ key, stage: st.id, trigger: { ...c, episode: c.closing.episode } });
      if(mine.length >= Spec.MAX_COPIES){ out.capped.push({ key, stage: st.id, trigger: c }); continue; }
      mine.push({ key, stage: st.id, copy: mine.length + 1, trigger: c, from, to, side: true });
    }
    return mine;
  }
  // Points for a place in a stage that's over: the overall's `places`, else one for each of `count` below it, plus one.
  static placePoints(o, place, count){
    if(!Number.isInteger(place) || place < 1) return 0;
    if(Array.isArray(o.places) && o.places.length) return Number(o.places[place - 1]) || 0;
    return Math.max(0, count - place + 1);
  }
  // The overall, a row for each seat playing the game's own season: { playerId, overall, points, placePoints, wins, stages: [{ key,
  // points, place, over }] }.
  static overall(state){
    const o = StageLogic.overallOf(state);
    const stands = StageLogic.standings(state);
    // C2 part 3: each stage's table a line for each seat (its points, and once it's over its place's points and a win), added up
    // across the stages (Seq.sum), the overall by points, places or wins.
    return (state.players || []).filter(p => !isGhost(p)).map(p => {
      const points = [];
      const placePoints = [];
      let wins = 0;
      const stages = stands.map(st => {
        const r = st.rows.find(x => x.playerId === p.id);
        if(!r) return { key: st.key, points: null, place: null, over: st.over };
        points.push(Number(r.points) || 0);
        if(st.over){
          placePoints.push(StageLogic.placePoints(o, r.place, st.rows.length));
          if(r.place === 1) wins += 1;
        }
        return { key: st.key, points: r.points, place: r.place, over: st.over };
      });
      const total = Seq.sum(points);
      const placed = Seq.sum(placePoints);
      const overall = o.by === 'places' ? placed : o.by === 'wins' ? wins : total;
      return { playerId: p.id, overall, points: total, placePoints: placed, wins, stages };
    });
  }
  // Every stage is over, as far as this copy has seen.
  static over(state){ const st = StageLogic.standings(state); return st.length > 0 && st.every(x => x.over); }
  // The episode the game ends with once its last stage is over (where that stage ended: early, if it did), else null.
  static endsAt(state){
    if(!StageLogic.on(state)) return null;
    // A12 part 3: the game's own last stage (a side stage plays inside it; part 4a: a stage alongside it too). A12 part 4b: on its own
    // season, its last own stage there (gameOver reads overAcross for the rest).
    const st = StageLogic.standings(state).filter(x => !x.side && !x.alongside && !x.season);
    const last = st[st.length - 1];
    return last && last.over && Number.isInteger(last.to) ? last.to : null;
  }
  // A12 part 4b: a game with an own stage on another season is over once every own stage is, as far as this copy has seen (never at
  // its own season's end: a stage on another season plays on).
  static overAcross(state){
    const st = StageLogic.standings(state).filter(x => !x.side && !x.alongside);
    return st.length > 0 && st.every(x => x.over);
  }
  // Its first stage has started: the game's first episode has results, or has aired. From then on someone new joins as its stages
  // take them (closed).
  static started(state){
    if(!StageLogic.on(state)) return false;
    const first = startEpisode(state);
    if(first === null) return false;
    if(SpoilerLogic.latestWithResults(state) >= first) return true;
    return hasAired((state.episodes || []).find(e => e.number === first));
  }
  // A12 part 4c: how a stage's own league takes someone new now, by its own rules (what addPlayer does with them there): 'over' once
  // it's over (nobody new is seated in it: it counts nothing for them), 'draft' before it's underway (into its draft, as anyone),
  // 'late' once it is and it takes late joiners (they start live, as that game alone takes one: a team from who's free, dealt from
  // the hat, a pick or answers from the next episode), 'waits' where it doesn't (someone's out of it, or its joining is shut).
  static joinsOf(stage){
    if(gameOver(stage)) return 'over';
    // A stage of bingo or Weekly Calls ends as its last episode airs (no results to wait for: A12 part 4a); the walk also says 'over'
    // once its last entry is (answer-points.ts stageWalk, where the season's schedule ends one with no end of its own).
    const pieces = piecesOf(stage);
    const end = lastEpisode(stage);
    if((pieces.hasBingo || pieces.hasCalls) && end !== null && hasAired((stage.episodes || []).find(e => e.number === end))) return 'over';
    if(!GhostLogic.isUnderway(stage)) return 'draft';
    return GhostLogic.allowed(stage) ? 'late' : 'waits';
  }
  // A12 part 4c: whether a game in stages takes nobody new now. Before its first stage starts, as any game (into each stage's
  // draft). Once it has, as its stages do (the walk's `joins` for each stage league there now, the server's: answer-points.ts
  // stageWalk): nobody new while any keeps a newcomer waiting (someone's out of it: A11 part 5c's rule, one rule for the game);
  // else they join each stage underway as its late joiner, live, every stage still to start from its start, none that's over.
  // Without the walk (the stored state), nobody new once it's started: the safe fallback. `opts.stagesOpen`: the caller read the
  // walk already (a join route, whose write runs on the stored state).
  static closed(state, opts){
    if(!StageLogic.started(state)) return false;
    if(opts && typeof opts.stagesOpen === 'boolean') return !opts.stagesOpen;
    const walk = StageLogic.walkOf(state);
    // No stage league read (none made, or all taken away): nowhere to seat them.
    if(!walk || !walk.stages.length || walk.stages.some(st => !st.joins)) return true;
    return walk.stages.some(st => st.joins === 'waits');
  }
}

// ---------- ComeInLogic: somebody who only comes in partway through a season (BACKLOG 1095) ----------
// A season's list has them from the start, so a copy of a game as somebody at Episode 3 may see it had a person in it who turns up in Episode 5: nameable in a pick, a guess, a draft. The episode
// they come in at is the season's (season_cast.shown_from, src/lib/server/came-in.ts), and each game has it on the person (`castaway.inFrom`, only where it isn't the first: syncSeasonCast), as it has
// their name and picture. A viewer's copy leaves out whoever comes in after their mark, and any team that isn't there yet (SpoilerLogic.viewThrough); and nobody can be picked before they're in
// (PoolLogic). One rule everywhere: they're there from when you've seen the episode they come in at.
//
// Somebody a team already has stays: a draft made when the season listed them is played as it was made.
class ComeInLogic {
  /** Whether anybody comes in after the season's start. */
  static any(state){ return (state.castaways || []).some(c => c.inFrom > 1); }
  /** Who hasn't come in by `through` (Infinity or none: everybody has), as a Set of castaway ids. */
  static later(state, through){
    const out = new Set();
    if(!Number.isInteger(through)) return out;
    const by = Math.max(1, through);
    for(const c of state.castaways || []) if(c.inFrom > by) out.add(c.id);
    return out;
  }
  // How far this copy of the game has got: a viewer's, to their mark (viewThrough says it: `castThrough`); the league's own, to its latest results, never short of the episode before it starts.
  static reached(state){
    if(!ComeInLogic.any(state)) return null;
    if(Number.isInteger(state.castThrough)) return state.castThrough;
    const start = startEpisode(state);
    return Math.max(SpoilerLogic.latestWithResults(state), start === null ? 0 : start - 1, RevealLogic.revealedThrough(state) || 0);
  }
  // Whether a game's own moves, as far as this copy shows them, have this person in them: on a team or let go by one, drafted, or in a pick, a lineup or a guess up to the week being played.
  static named(s, c, seen){
    if((c.ownerIds || []).length || c.formerOwnerId) return true;
    const id = JSON.stringify(c.id);
    if(JSON.stringify([s.draftLog || [], s.finalePredictions || []]).includes(id)) return true;
    return (s.episodes || []).some(ep => ep.number <= seen + 1 && JSON.stringify([ep.lineups || {}, ep.captains || {}, ep.picks || [], ep.bets || []]).includes(id));
  }
  // Whether a team's name is made of somebody's ("Lou & Zed"): it can't be there before they are.
  static nameHas(teamName, c){
    const words = String(teamName || '').split(/\s*(?:&|\+|,|\band\b)\s*/i).map(x => normalizeName(x)).filter(Boolean);
    if(words.length < 2) return false;
    const theirs = new Set([c.name, c.goesBy, String(c.name || '').trim().split(/\s+/)[0]].filter(Boolean).map(normalizeName));
    return words.some(w => theirs.has(w));
  }
  // Takes whoever hasn't come in by `seen` out of a copy, and every team that isn't there yet: one only they're on, one named after them, one first moved into in an episode past the mark
  // (`movedLater`: the ids of the teams those episodes' moves name). Changes `s`, a copy of the caller's.
  static cut(s, seen, movedLater){
    if(!Number.isInteger(seen)) return s;
    const later = ComeInLogic.later(s, seen);
    const gone = (s.castaways || []).filter(c => later.has(c.id) && !ComeInLogic.named(s, c, seen));
    const ids = new Set(gone.map(c => c.id));
    if(ids.size){
      s.castaways = s.castaways.filter(c => !ids.has(c.id));
      for(const k of ['castProps', 'castValues', 'castLast', 'castNumbers']) if(s[k] && typeof s[k] === 'object') s[k] = Object.fromEntries(Object.entries(s[k]).filter(([id]) => !ids.has(id)));
    }
    if(ComeInLogic.any(s)) s.castThrough = Number.isInteger(s.castThrough) ? Math.min(s.castThrough, seen) : seen;
    const maybe = new Set([...(movedLater || []), ...gone.flatMap(c => [c.tribeId, c.startTribeId])].filter(Boolean));
    const after = gone.length ? (s.tribes || []).filter(t => gone.some(c => ComeInLogic.nameHas(t.name, c))).map(t => t.id) : [];
    if(after.length) s.castaways.forEach(c => { if(after.includes(c.tribeId)) c.tribeId = null; if(after.includes(c.startTribeId)) c.startTribeId = null; });
    const out = [...maybe].filter(id => !s.castaways.some(c => c.tribeId === id || c.startTribeId === id) && !(s.episodes || []).some(ep => (ep.groups || []).some(g => g.tribeId === id)));
    if(out.length || after.length) s.tribes = (s.tribes || []).filter(t => !out.includes(t.id) && !after.includes(t.id));
    return s;
  }
}

// ---------- PoolLogic: who can be picked (G3 part 3b: the spec's pool.where, a sport's teams and positions) ----------
// "Draft 3 strikers each", "the Lakers' players": a game picks only from some teams' or positions' players (Spec.poolFilter).
// Each one's team is the server's stamp (state.statTeams: castaway id to the ESPN id of the team they're listed on now, as the
// season's linked games name it) and their position group its stamp too (state.statGroups: their roster's position, groupOf),
// neither ever stored (StatsLogic.stamp). Every place a draft, a pickup or a pick offers someone asks it, for who it lists and who
// it takes: the free agents, a move's people, a late joiner's pool, a blind team, a draw's hat, an auction's bids, keepers, a
// pool's pick, a bot's, and the exclusive-or-shared count as a draft opens (a filtered pool counts smaller). Fallbacks from the
// start: someone whose team or position isn't known isn't in the pool; a league with no stamp of it at all (nothing read yet, a
// season with no linked games) holds no filter on it, so a draft never stalls; someone already on a team stays on it (a trade
// moves nobody: only new picks are filtered).
class PoolLogic {
  // The game's filter ({ teams?, positions? }), or null: everyone still in. Read once per spec (a league's spec is replaced, never
  // changed in place, whenever its game changes: Spec.gameOf).
  static filter(state){
    const g = gameOf(state);
    if(g && typeof g === 'object' && POOL_FILTERS.has(g)) return POOL_FILTERS.get(g);
    const f = Spec.poolFilter(playedGame(state));
    if(g && typeof g === 'object') POOL_FILTERS.set(g, f);
    return f;
  }
  // A test of whether a castaway (or its id) is in the pool (Spec.inFilter), read once for a pass over the cast: each part of the
  // filter whose stamp is missing holds nothing (statTeams for its teams, statGroups for its positions).
  static test(state){
    const f = PoolLogic.filter(state);
    const later = ComeInLogic.later(state, ComeInLogic.reached(state));
    if(!later.size) return PoolLogic.filtered(state, f);
    // And nobody who hasn't come in yet (ComeInLogic): a draft, a hat or a computer player naming them would say they're coming.
    const inPool = PoolLogic.filtered(state, f);
    return c => !later.has(typeof c === 'string' ? c : c && c.id) && inPool(c);
  }
  static filtered(state, f){
    if(!f) return () => true;
    const teams = f.teams && state.statTeams && typeof state.statTeams === 'object' ? state.statTeams : null;
    const groups = f.positions && state.statGroups && typeof state.statGroups === 'object' ? state.statGroups : null;
    // Cast properties (chunk 4): "Interior only", read from the stamp (a copy without it holds nothing back).
    const props = f.props && CastPropLogic.has(state) ? f.props : null;
    if(!teams && !groups && !props) return () => true;
    const held = { ...(teams ? { teams: f.teams } : {}), ...(groups ? { positions: f.positions } : {}), ...(props ? { props } : {}) };
    return c => {
      const id = typeof c === 'string' ? c : c && c.id;
      const as = props ? Object.fromEntries(Object.keys(props).map(k => [k, CastPropLogic.countsAs(state, id, k)])) : undefined;
      return Spec.inFilter(held, { team: teams ? teams[id] || null : null, position: groups ? groups[id] || null : null, props: as });
    };
  }
  static has(state, c){ return PoolLogic.test(state)(c); }
  // Everyone still in who can be picked.
  static offered(state){ const inPool = PoolLogic.test(state); return (state.castaways || []).filter(c => c.status === 'active' && inPool(c)); }
  // Why someone can't be picked here, for a refusal that says it, in the words' style ("forwards only"): the teams by their names
  // (the groups their players are listed in), the positions by their keys (GK, FWD, guards: the sport's own).
  static reason(state, c){
    const f = PoolLogic.filter(state) || {};
    const list = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);
    const tribes = new Map((state.tribes || []).map(t => [t.id, t.name]));
    const teams = f.teams ? [...new Set((state.castaways || []).filter(x => state.statTeams && f.teams.includes(state.statTeams[x.id])).map(x => tribes.get(x.tribeId)).filter(Boolean))] : [];
    const what = f.props && !f.teams && !f.positions
      ? Object.values(f.props).map(v => list(v)).join(' ')
      : [f.teams ? (teams.length ? list(teams) : "some teams'") : null, f.positions ? list(f.positions) : 'players'].filter(Boolean).join(' ');
    return `${c && c.name ? c.name : 'They'} can't be picked in this game: it's ${what} only`;
  }
}
// PoolLogic.filter's reading of each spec.
const POOL_FILTERS = new WeakMap();

// ---------- RosterLogic: players, tribes, castaways, league settings ----------
class RosterLogic {
  // Both of these are EXCLUSIVE-ownership concepts and stay that way: in a shared-ownership league
  // nothing is ever removed from availability (every pick offers the full cast every time), so
  // there is no such thing as a free agent. Shared-mode draft/roster UI simply doesn't call these.
  // G3 part 3b: only those in the game's pool (PoolLogic).
  static freeAgents(state){ const aside = ownersAside(state); const inPool = PoolLogic.test(state); return state.castaways.filter(c=>leagueOwnersOf(state, c, aside).length===0 && c.status==='active' && inPool(c)); }
  static activeOwnedCount(state, playerId){ return state.castaways.filter(c=>ownerListOf(c).includes(playerId) && c.status==='active').length; }
  static totalCastCount(state){ return state.castaways.length; }

  // Joining after the draft has already fully concluded has no fair turn order to slot into, so
  // the new player starts inactive (no roster, excluded from draftOrder/scoring) until the
  // commissioner manually activates them via activatePlayer(). Joining before/during the draft
  // is unaffected -- they just fold into the normal snake order as always.
  // opts.automated: a computer player (src/lib/game/bot-logic.js), which makes its own moves until a
  // person takes the seat over.
  // A11 part 5c: once someone is out of the game (GhostLogic.someoneOut; `opts.someoneOut` when the caller read it as it stands: a
  // game of questions' walk isn't in its state), nobody new plays in it: the seat waits, inactive, as one after a finished draft does,
  // never playing from the start (a pool's or a game of questions' missed episodes would knock it out at once).
  static addPlayer(state, name, opts){
    const newPlayer = { id:Core.uid('p'), name, color: PALETTE[state.players.length % PALETTE.length], disabled:false, active:true };
    if(opts && opts.automated) newPlayer.automated = true;
    const turn = DraftLogic.currentTurn(state); // reflects players/draftOrder BEFORE this one is added
    const underway = GhostLogic.isUnderway(state);
    // A12 part 1: a game in stages whose first stage has started takes nobody new either (a code join, which nothing else gates,
    // waits inactive, as one once someone's out does). A12 part 4c: unless its stages take them (StageLogic.closed: the walk's, or
    // `opts.stagesOpen`, the caller's reading of it): a late joiner then, playing live (its own start is the stages' first still open).
    const out = (underway && (opts && typeof opts.someoneOut === 'boolean' ? opts.someoneOut : GhostLogic.someoneOut(state))) || StageLogic.closed(state, opts);
    const late = !newPlayer.automated && !out && GhostLogic.allowed(state, opts) && underway;
    state.players.push(newPlayer);
    if(late){
      // A late joiner: invisible to the league, and they choose where to start (GhostLogic).
      newPlayer.ghost = true;
      newPlayer.lateJoin = { startEpisode: null, catchingUp: true };
    }else if((turn && turn.isComplete) || (out && !newPlayer.automated)){
      newPlayer.active = false;
    }else{
      state.draftOrder.push(newPlayer.id);
    }
    return newPlayer;
  }
  // Commissioner-only override for a player who joined after the draft concluded: directly
  // assigns chosen free agents (not a live snake pick -- there's no fair turn order left) and
  // marks the player active, folding them into draftOrder for future Replenish/Trade rounds.
  // A11 part 5c: under a price (a salary cap's, a stock market's cash), they pay what each costs now (player.joinPaid, which a
  // market's cash counts); whoever runs the game gives them, so the cap doesn't refuse it (the plan's Noticed).
  static activatePlayer(state, playerId, castawayIds){
    const p = Core.getPlayer(state, playerId);
    if(!p) return null;
    const prices = BudgetLogic.priced(state) ? PriceLogic.prices(state) : null;
    const given = [];
    // G3 part 3b: only those in the game's pool (PoolLogic).
    const inPool = PoolLogic.test(state);
    (castawayIds||[]).forEach(cid=>{
      const c = Core.getCastaway(state, cid);
      if(c && leagueOwnersOf(state, c).length===0 && inPool(c)){ Core.setOwner(state, cid, playerId); c.acquiredVia = 'draft'; given.push(cid); }
    });
    if(prices && given.length && PaidLogic.on(state)) p.paidFor = { ...(p.paidFor || {}), ...Object.fromEntries(given.map(id => [id, prices.get(id) || 0])) };
    else if(prices && given.length) p.joinPaid = roundPoints((p.joinPaid || 0) + BudgetLogic.cost(given, prices));
    PickOrder.keep(state, playerId, given);
    p.active = true;
    if(!state.draftOrder.includes(playerId)) state.draftOrder.push(playerId);
    return p;
  }
  static updatePlayer(state, id, field, value){ const p=Core.getPlayer(state,id); if(p) p[field]=value; }
  static removePlayer(state, id){
    state.castaways.forEach(c=>{ Core.removeOwner(state, c.id, id); });
    state.players = state.players.filter(p=>p.id!==id);
    state.draftOrder = state.draftOrder.filter(pid=>pid!==id);
  }
  // Used when a player leaves mid-draft (self-serve) or an admin removes them: the roster slot,
  // its history, and any points it already earned all stay intact and keep counting -- only the
  // name changes and the seat is flagged disabled, so nobody can draft/bet/predict as them again.
  // The original name and (when given) the account it was unlinked from are kept so the same
  // account can reclaim the seat later (reclaimPlayer). Disabling an already-disabled seat keeps
  // the first formerName rather than overwriting it with a disabled_player_#### name.
  static disablePlayer(state, playerId, disabledFromUserId){
    const p = Core.getPlayer(state, playerId);
    if(!p) return null;
    const suffix = Math.floor(1000 + Math.random()*9000);
    if(!p.disabled) p.formerName = p.name;
    p.name = 'disabled_player_' + suffix;
    p.disabled = true;
    if(disabledFromUserId) p.disabledFromUserId = disabledFromUserId;
    return p;
  }
  // Restores a disabled player's original name/active status when the same account (matched by
  // disabledFromUserId, not name -- names are guessable, account ids aren't) rejoins the league.
  // Does NOT touch ownerIds/status/placementOrder/points -- those were never cleared by
  // disablePlayer, so there's nothing to restore there; this only undoes the disable/rename.
  static reclaimPlayer(state, playerId){
    const p = Core.getPlayer(state, playerId);
    if(!p || !p.disabled) return null;
    p.name = p.formerName || p.name;
    delete p.formerName;
    delete p.disabledFromUserId;
    p.disabled = false;
    return p;
  }
  static addTribe(state, name, color){
    const t = {id:Core.uid('t'), name, color};
    state.tribes.push(t);
    return t;
  }
  static updateTribe(state, id, field, value){ const t=Core.getTribe(state,id); if(t) t[field]=value; }
  static removeTribe(state, id){
    state.castaways.forEach(c=>{
      if(c.tribeId===id) c.tribeId=null;
      if(c.startTribeId===id) c.startTribeId=null;
    });
    // Moves into it now read as "no group", so a later recompute can't point back at a tribe that's gone.
    state.episodes.forEach(ep=>(ep.groups||[]).forEach(g=>{ if(g.tribeId===id) g.tribeId=null; }));
    state.tribes = state.tribes.filter(t=>t.id!==id);
  }
  static addCastaway(state, name){
    const c = {id:Core.uid('c'), name, tribeId:null, ownerIds:[], photoUrl:'', status:'active', placementOrder:null, exitMethod:null, exitEpisodeId:null, replenishClaimed:false, acquiredVia:null, formerOwnerId:null, departedVia:null};
    state.castaways.push(c);
    return c;
  }
  // seasonCastId is refused here: this is the generic field setter the league's castaway PATCH route
  // calls with whatever the client sends, and the link to the season cast is only ever set by
  // matching (planSeasonCastLinks) -- a hand-set one would let a league claim to BE someone else.
  static updateCastaway(state, id, field, value){
    if(field === 'seasonCastId') return;
    const c=Core.getCastaway(state,id); if(c) c[field]=value;
  }
  static removeCastaway(state, id){ state.castaways = state.castaways.filter(c=>c.id!==id); }
  // Applies a commissioner-approved cast proposal from the wiki connector (see db/wiki-sync.js).
  //
  // ADDITIVE ONLY, matched on name case-insensitively: anything already in the league is left
  // exactly as it is, never overwritten. Two reasons, and the second is the important one:
  //   1. A commissioner may have already typed part of the cast by hand, possibly with their own
  //      spellings or photo URLs, and an import shouldn't discard that.
  //   2. Overwriting would mean deleting and recreating castaways, which changes their ids -- and
  //      ids are what castaway.ownerIds, episode.events, episode.picks, episode.lineups and
  //      episode.scoringEvents all reference. Replacing a drafted cast would silently orphan every
  //      one of those. Additive can't.
  // Returns what it actually added, so the route can tell the commissioner rather than making them
  // diff it themselves.
  //
  // A row carrying an `id` is a season_cast row (src/lib/server/season-cast.ts): someone already
  // linked to it (castaway.seasonCastId) is skipped whatever their name is now, and anyone created
  // from it is born linked. A row without one (a league's own "Import a cast" paste) matches by name
  // only, as it always has.
  static applyCastImport(state, proposal){
    const added = { tribes: [], castaways: [], skipped: [] };
    const sameName = (a, b) => String(a||'').trim().toLowerCase() === String(b||'').trim().toLowerCase();
    (proposal.tribes || []).forEach(t=>{
      if(!t || !t.name) return;
      if(state.tribes.some(x=>sameName(x.name, t.name))) return;
      const created = RosterLogic.addTribe(state, t.name, t.color || groupColour(state, t.name));
      added.tribes.push(created.name);
    });
    // Who's here, by season_cast row and by name (castNameIndex), kept up to date as people are added: a look through the whole
    // league for each row was 220 ms for an NFL season's 2,673 (2026-12-17). The tests hold it to the old one-by-one look.
    const here = castNameIndex(state.castaways);
    const tribeNamed = firstByName(state.tribes);
    (proposal.castaways || []).forEach(c=>{
      if(!c || !c.name) return;
      if(c.id && here.rows.has(c.id)){ added.skipped.push(c.name); return; }
      // A namesake already linked to another season_cast row is someone else (a sport's people are unique by the provider's id, not
      // by name: docs/PLAN-sports-ready.md step 1.3), so only an unlinked one, or any one for a row with no id, is this person.
      if(here.named(c.name).some(x=>!(c.id && x.seasonCastId && x.seasonCastId !== c.id))){ added.skipped.push(c.name); return; }
      const created = RosterLogic.addCastaway(state, c.name);
      if(c.id) created.seasonCastId = c.id;
      if(c.photoUrl) created.photoUrl = c.photoUrl;
      if(c.goesBy) created.goesBy = c.goesBy;
      if(c.shownFrom > 1) created.inFrom = c.shownFrom;
      if(c.tribeName){
        const t = tribeNamed.get(nameKey(c.tribeName));
        if(t) created.tribeId = t.id;
      }
      here.add(created);
      added.castaways.push(created.name);
    });
    return added;
  }
  // Applies the starting-tribe half of a cast import to castaways ALREADY in the league.
  //
  // applyCastImport can't do this: it skips anyone already present (deliberately -- it must never
  // rewrite a castaway, because ids are referenced by rosters, picks and events), so a league that
  // received its cast without tribes and is later told what they were would get the tribes created
  // and nobody in them. That's the shape catch-up mode needs, though: a league playing from episode
  // 0 shouldn't be handed the starting division before the premiere reveals it, and should get it
  // the moment it does -- see season_cast.tribes_from_episode and the reveal route.
  //
  // Additive like everything else here: a castaway who already has a tribe keeps it (a commissioner
  // may have sorted them by hand), tribes that already exist are reused rather than duplicated, and
  // running it twice changes nothing the second time.
  static applyCastTribes(state, proposal){
    const result = { tribes: [], linked: [], unchanged: [] };
    // As applyCastImport: who's here and the groups by name, looked up rather than searched for each row.
    const here = castNameIndex(state.castaways);
    const tribeNamed = firstByName(state.tribes);
    (proposal.castaways || []).forEach(c=>{
      if(!c || !c.name || !c.tribeName) return;
      // A season_cast row (with an id) finds its castaway by the link first, so a rename can't lose it.
      const castaway = (c.id && here.rows.get(c.id)) ||
        here.named(c.name).find(x=>!c.id || !x.seasonCastId);
      if(!castaway) return;                       // not in this league; nothing to link
      // Someone who has already moved (GroupLogic) with no starting group on record gets it filled in
      // underneath their moves; otherwise a group already set is left alone.
      const startMissing = castaway.startTribeId === null;
      if(castaway.tribeId && !startMissing){ result.unchanged.push(castaway.name); return; }
      let tribe = tribeNamed.get(nameKey(c.tribeName));
      if(!tribe){
        tribe = RosterLogic.addTribe(state, c.tribeName, groupColour(state, c.tribeName));
        tribeNamed.set(nameKey(tribe.name), tribe);
        result.tribes.push(tribe.name);
      }
      if(startMissing){ castaway.startTribeId = tribe.id; GroupLogic.recompute(state, castaway.id); }
      else castaway.tribeId = tribe.id;
      result.linked.push(castaway.name);
    });
    return result;
  }
  // ---- the link from a league's castaway to its season's cast (docs/PLAN-universal-season-cast.md) ----
  //
  // castaway.seasonCastId is the season_cast row a castaway IS. Once it's set, the season cast finds
  // its people by it rather than by name, so renaming someone in the season cast renames them here
  // instead of adding a second person. Nothing else keys on it: owners, picks, lineups and events
  // all reference the league's own castaway.id, which a link never changes.
  //
  // Works out which castaways go with which season_cast rows, without changing anything -- the
  // linking pass (db/link-season-cast.js) prints this as its dry-run report, and applySeasonCastLinks
  // writes it. Tiers, each strictly one-to-one:
  //   id        -- already linked; kept as it is.
  //   exact     -- the same name ignoring case and outer spaces (applyCastImport's own test for "this
  //                person is already here", so linking on it is no bolder than what an approve does).
  //   forgiving -- only with { forgiving: true }: Core.findCastawayByName, and only when it agrees in
  //                BOTH directions (the row's name finds exactly one free castaway, and that
  //                castaway's name finds exactly that row among every row in the cast). A one-way
  //                match is how "Jess" would end up as Jess White when the season also has a Jess
  //                Smith -- a wrong link hands someone's drafted castaway a different identity.
  // Anything left over is reported, never guessed: `unmatched` rows, `ambiguous` rows (with the
  // candidates), and `unlinked` castaways nobody claimed (an extra a league added by hand).
  static planSeasonCastLinks(state, cast, opts = {}){
    const sameName = (a, b) => String(a||'').trim().toLowerCase() === String(b||'').trim().toLowerCase();
    const castaways = state.castaways || [];
    const rows = (cast || []).filter(r => r && r.id && r.name);
    const plan = { links: [], unmatched: [], ambiguous: [], unlinked: [] };
    const claimed = new Set();
    const link = (row, c, how) => {
      claimed.add(c.id);
      plan.links.push({ seasonCastId: row.id, seasonName: row.name, castawayId: c.id, castawayName: c.name, how });
    };
    // Linked to a row that's no longer in the cast (an admin removed it) still counts as taken: that
    // person is somebody, just not anybody in this list, and must not be handed to another row.
    castaways.forEach(c => { if(c.seasonCastId) claimed.add(c.id); });

    let pending = [];
    rows.forEach(row => {
      const c = castaways.find(x => x.seasonCastId === row.id);
      if(c) link(row, c, 'id'); else pending.push(row);
    });

    // One tier at a time: collect every row's candidates first, so two rows reaching for the same
    // castaway both become ambiguous instead of the first one winning.
    // candidatesFor returns the castaways a row reaches, or { hits, refuse: true } for a match that
    // mustn't be taken even if it's the only one (it failed the reverse check) -- still reported as
    // ambiguous with its candidate, so whoever reviews it sees who it nearly was.
    const tier = (how, candidatesFor) => {
      const found = pending.map(row => {
        const got = candidatesFor(row, castaways.filter(c => !claimed.has(c.id)));
        return Array.isArray(got) ? { row, hits: got, refuse: false } : { row, hits: got.hits, refuse: true };
      });
      const reach = {};
      found.forEach(f => { if(f.hits.length === 1) reach[f.hits[0].id] = (reach[f.hits[0].id] || 0) + 1; });
      const left = [];
      found.forEach(f => {
        if(f.hits.length === 1 && !f.refuse && reach[f.hits[0].id] === 1) link(f.row, f.hits[0], how);
        else if(f.hits.length >= 1) plan.ambiguous.push({ seasonCastId: f.row.id, seasonName: f.row.name, how, candidates: f.hits.map(c => c.name) });
        else left.push(f.row);
      });
      // A row that's ambiguous at this tier stays ambiguous: a looser tier would only guess harder.
      pending = left;
    };
    tier('exact', (row, free) => free.filter(c => sameName(c.name, row.name)));
    if(opts.forgiving){
      const asCast = { castaways: rows.map(r => ({ id: r.id, name: r.name })) };
      tier('forgiving', (row, free) => {
        const found = Core.findCastawayByName({ castaways: free }, row.name);
        if(found.ambiguous) return free.filter(c => found.ambiguous.includes(c.name));
        if(!found.castaway) return [];
        const back = Core.findCastawayByName(asCast, found.castaway.name);
        return back.castaway && back.castaway.id === row.id ? [found.castaway] : { hits: [found.castaway] };
      });
    }
    plan.unmatched = pending.map(row => ({ seasonCastId: row.id, seasonName: row.name }));
    plan.unlinked = castaways.filter(c => !claimed.has(c.id)).map(c => ({ castawayId: c.id, castawayName: c.name }));
    return plan;
  }
  // Writes a plan's new links (everything but 'id', which is already there). Nothing else changes.
  static applySeasonCastLinks(state, plan){
    const done = [];
    (plan.links || []).forEach(l => {
      if(l.how === 'id') return;
      const c = Core.getCastaway(state, l.castawayId);
      if(!c || c.seasonCastId) return;
      c.seasonCastId = l.seasonCastId;
      done.push(c.name);
    });
    return done;
  }
  // Brings every LINKED castaway in line with their season_cast row: the name, what they go by (cast-name.js; none when the
  // row has none, and left alone when the row doesn't say), the photo, and -- when
  // `withTribes` (the league may see starting tribes yet; see season-cast.ts's tribesDue) -- the
  // starting tribe. This is what makes the season cast the one copy: an admin's rename, new photo or
  // starting-tribe fix reaches every league in place.
  //
  // Careful in the ways the rest of this class is: it never touches anyone unlinked, never removes
  // anyone, never clears a photo the season has none for, never renames onto a name another castaway
  // already has (reported as a conflict instead), and a starting-tribe fix rewrites only the starting
  // group -- moves recorded since (GroupLogic) still decide where they are now. A castaway with no
  // starting tribe yet is applyCastTribes' job, not a fix, and is left to it.
  static syncSeasonCast(state, cast, opts = {}){
    const sameName = (a, b) => String(a||'').trim().toLowerCase() === String(b||'').trim().toLowerCase();
    const result = { renamed: [], photos: [], retribed: [], conflicts: [] };
    (cast || []).forEach(row => {
      if(!row || !row.id || !row.name) return;
      const c = state.castaways.find(x => x.seasonCastId === row.id);
      if(!c) return;
      if(c.name !== row.name){
        if(state.castaways.some(x => x !== c && sameName(x.name, row.name))) result.conflicts.push({ from: c.name, to: row.name });
        else { result.renamed.push({ from: c.name, to: row.name }); c.name = row.name; }
      }
      if(row.goesBy) c.goesBy = row.goesBy;
      else if(row.goesBy === null) delete c.goesBy;
      // The episode they come in at (ComeInLogic); left alone when the row doesn't say.
      if(row.shownFrom > 1) c.inFrom = row.shownFrom;
      else if(row.shownFrom !== undefined) delete c.inFrom;
      if(row.photoUrl && c.photoUrl !== row.photoUrl){ c.photoUrl = row.photoUrl; result.photos.push(c.name); }
      if(opts.withTribes && row.tribeName){
        const startId = c.startTribeId !== undefined ? c.startTribeId : c.tribeId;
        const start = startId ? Core.getTribe(state, startId) : null;
        if(start && !sameName(start.name, row.tribeName)){
          const tribe = GroupLogic.tribeNamed(state, row.tribeName);
          if(c.startTribeId !== undefined){ c.startTribeId = tribe.id; GroupLogic.recompute(state, c.id); }
          else c.tribeId = tribe.id;
          result.retribed.push({ name: c.name, from: start.name, to: tribe.name });
        }
      }
    });
    return result;
  }
  // Applies a season's cast (season_cast rows: { id, name, tribeName, photoUrl }) to one league:
  // src/lib/server/season-cast.ts's applyCastToState is this plus the tribes-due check, and
  // db/link-season-cast.js previews with it. In order, each step additive and idempotent:
  //   1. link anyone unlinked whose name is exactly a row's (planSeasonCastLinks, exact tier only);
  //   2. bring linked castaways in line with their row (syncSeasonCast: name, photo, starting tribe);
  //   3. add whoever the league doesn't have yet (applyCastImport), born linked -- EXCEPT a row an
  //      unlinked castaway here might already be (a forgiving or ambiguous match, "Jess" for "Jess
  //      White"): adding it would give the league the same person twice, so it's `needsReview`, for
  //      the reviewed linking pass, and arrives on a later apply once nobody unlinked could be them;
  //   4. give a starting tribe to anyone with none yet (applyCastTribes).
  // `withTribes` false strips the division entirely -- no tribe list, no tribeName -- which is what a
  // league that may not see the starting tribes yet gets. Empty tribes are never created: a tribe with
  // nobody in it is a spoiler of its own (it names the division and how many there are).
  static applySeasonCast(state, cast, opts = {}){
    const withTribes = !!opts.withTribes;
    const payload = (rows, tribes) => {
      const list = [];
      if(tribes) rows.forEach(c => {
        if(c.tribeName && !list.some(t => t.name.toLowerCase() === c.tribeName.toLowerCase())) list.push({ name: c.tribeName });
      });
      return { tribes: list, castaways: rows.map(c => ({ id: c.id, name: c.name, tribeName: tribes ? c.tribeName : null, photoUrl: c.photoUrl, goesBy: c.goesBy, shownFrom: c.shownFrom })) };
    };
    const linked = RosterLogic.applySeasonCastLinks(state, RosterLogic.planSeasonCastLinks(state, cast));
    const synced = RosterLogic.syncSeasonCast(state, cast, { withTribes });
    const maybe = RosterLogic.planSeasonCastLinks(state, cast, { forgiving: true });
    const held = new Set([
      ...maybe.links.filter(l => l.how === 'forgiving').map(l => l.seasonCastId),
      ...maybe.ambiguous.map(a => a.seasonCastId),
    ]);
    const added = RosterLogic.applyCastImport(state, payload(cast.filter(c => !held.has(c.id)), withTribes));
    const tribed = withTribes ? RosterLogic.applyCastTribes(state, payload(cast, true)).linked : [];
    const needsReview = cast.filter(c => held.has(c.id)).map(c => c.name);
    return { ...added, linked, synced, needsReview, tribed };
  }
  // Whether removing this castaway would strand anything: an owner, or any reference anywhere else in
  // the league -- results, picks, lineups, the mid-season log, finale picks, whatever comes next. A
  // castaway id is a random token (Core.uid), so "appears anywhere in the state outside its own record"
  // is an exact test that can't fall behind as new kinds of reference are added. Used before a season
  // cast removal reaches a league (season-cast.ts's removeUnlinkedRows).
  static castawayInUse(state, castawayId){
    const c = Core.getCastaway(state, castawayId);
    if(!c) return false;
    if((c.ownerIds || []).length) return true;
    const rest = { ...state, castaways: state.castaways.filter(x => x.id !== castawayId) };
    return JSON.stringify(rest).includes(JSON.stringify(castawayId));
  }
  // castawayInUse for everyone at once: whether `json`, a league written without its people, still points at one of them (an owner,
  // or an id anywhere in it, run into other letters or not: each start of a run of id letters is tried). One pass over the text. A game
  // that names nobody is saved without its people only while nothing does (db.ts, docs/PLAN-settle-once.md step 1), and
  // scripts/slim-rosters.js asks it before taking them out.
  static peopleNamedIn(json, people){
    if(people.some(c => (c.ownerIds || []).length)) return true;
    const ids = new Set(people.map(c => c.id));
    for(const m of String(json).matchAll(/c_[a-z0-9]+/g)) for(let n = m[0].length; n > 2; n--) if(ids.has(m[0].slice(0, n))) return true;
    return false;
  }
  // Whether a league may see its season's starting tribes yet. src/lib/server/season-cast.ts's
  // tribesDue documents the rule and is what the app calls; it lives here so the bare-node linking
  // pass (db/link-season-cast.js) reads the same one.
  static castTribesDue(state, tribesFromEpisode){
    if(tribesFromEpisode == null) return true;
    const revealed = RevealLogic.revealedThrough(state);
    if(revealed !== null) return revealed >= tribesFromEpisode;
    return (state.episodes || []).some(ep => ep.number >= tribesFromEpisode && EpisodeLogic.hasResults(ep));
  }
  // The secret-role half of a cast import (formats/cast-prompt.js), a sibling of applyCastTribes: for
  // each castaway matched by name, records their role as a fact at `episode` -- the same
  // { episode, name, role } fact traitors.js's wikiRoles() produces for an original Traitor, landing in
  // episode.roles, so the existing reveal-gating governs it with nothing new. Run it AFTER
  // applyCastImport in the same write: matching by name means anyone that call creates must exist first.
  //
  // Additive and safe to re-run: someone who already has a role at that episode keeps it, and a role
  // that isn't one of the format's values is refused (RoleLogic.add) rather than recorded as written.
  static applyCastRoles(state, proposal, episode = 1){
    const result = { recorded: [], unchanged: [], unresolved: [] };
    const roles = formatOf(state).roles;
    const sameName = (a, b) => String(a||'').trim().toLowerCase() === String(b||'').trim().toLowerCase();
    const rows = (proposal.castaways || []).filter(c => c && c.name && roles && roles.values.includes(c.role));
    if(!rows.length) return result;
    const ep = EpisodeLogic.ensureEpisodeNumber(state, episode, false);
    rows.forEach(c=>{
      const castaway = state.castaways.find(x=>sameName(x.name, c.name));
      if(!castaway){ result.unresolved.push(c.name); return; }
      if(RoleLogic.add(state, ep.id, castaway.id, c.role)) result.recorded.push(castaway.name);
      else result.unchanged.push(castaway.name);
    });
    return result;
  }
  // Generic setter (the PATCH route passes whatever the UI sends). A field of the game (game-spec OWNED, and the waiver
  // suggestion) is a change to the game: written the way it always was on a copy (writeSetting), then checked and
  // written through setGame, so a change that would leave a game nobody can play is refused. Returns the problems it
  // was refused for ([] when it's written; game-spec specProblems' { at, problem }). Anything else (the show, the
  // season, what it reveals, setup) is the league's, written as it's given, with one normalized field:
  // revealedThroughEpisode decides what a league is allowed to SEE, so a junk value must not
  // quietly become a number that lets more through than the commissioner picked. See RevealLogic.
  static updateSettings(state, field, value){
    if(GAME_WRITES.has(field)) return RosterLogic.editSettings(state, s => writeSetting(s, field, value));
    if(field === 'revealedThroughEpisode') value = RevealLogic.normalize(value);
    // The teams a waiver suggestion is for (WaiverLogic.teamsFor): checked there, not part of the game.
    if(field === 'expectedTeams'){ WaiverLogic.updateSetting(state, field, value); return []; }
    state.settings[field]=value;
    return [];
  }

  // ---- Writing a league's game (docs/PLAN-start-a-game-gpt.md step A2) ----
  // Every write to a game setting comes here: setGame for a whole spec (Start a game, the GPT's games later), editSettings
  // for a change made the way the settings always were (updateSettings, a waiver suggestion). Either way the spec it
  // leaves is checked first (game-spec specProblems, as a league's own: what the league already plays stays as it is, and
  // the one set of size limits holds for what grows), and nothing is written when that finds a problem the league didn't
  // already have: the problems come back instead ([] when it's written). Then today's fields are written from the spec
  // (game-spec withSpec: only the parts that change), which classic still reads, and the league's settings.game while it
  // carries one (the game-specs flag). What a change does to the rest of the league happens here too: a draft changing
  // hands (every point still at the old ownership's default moves to the new one's; anything set by hand stays), a later
  // start (its episode is made, so picks and lineups have somewhere to go before it airs), and the waiver suggestion
  // still to be fitted at the draft (given up when the waivers change: withSpec).
  //
  //   opts.base   the settings to write onto (editSettings' copy, with its change made); default the league's
  //   opts.ctx    what the spec refers to, for the data-can-settle rule (game-spec specProblems' ctx)
  static setGame(state, spec, opts){
    const o = opts || {};
    const st = state.settings;
    const was = gameOf(state);
    const want = Spec.fullSpec(spec);
    const ctx = o.ctx || null;
    // The data-can-settle rule holds for every question (A4): a game's own questions are checked against what the show's
    // results can settle, so writing new or changed ones needs what the show is (ctx: its moments, whether it crowns a
    // winner). The presets' questions (a draft's finale predictions, the show's calls) are today's games.
    if(!ctx && ownQuestions(want) && !Spec.sameValue(want.ask, was.ask)){
      return [{ at: 'ask', problem: "A game's own questions are checked against what the show's results can settle: write them with the show's moments" }];
    }
    // A14 part 4: secret roles dealt (the server's stamp) stay as they were dealt: changing them would deal again, or say who has one.
    if(SecretRoleLogic.dealt(state) && !Spec.sameValue(Spec.rolesOf(want), Spec.rolesOf(was))){
      return [{ at: 'score.roles', problem: "The secret roles are dealt: they stay as they are until the game ends" }];
    }
    const had = new Set(Spec.specProblems(was, ctx, { league: true, was }).map(problemKey));
    const problems = Spec.specProblems(want, ctx, { league: true, was }).filter(p => !had.has(problemKey(p)));
    if(problems.length) return problems;
    // Only the game's own fields go through withSpec: the rest of the settings (the show and its rules, which can be
    // big) stay where they are.
    const base = o.base || st;
    const fields = {};
    GAME_FIELDS.forEach(k => { if(Object.prototype.hasOwnProperty.call(base, k)) fields[k] = base[k]; });
    let out = Spec.withSpec(fields, want);
    if(!out){
      // Nothing plays it, or it keeps a problem the league already had (an Outlast that never had a team size): a change
      // made the old way is written as it was made, as it always was; a whole spec isn't.
      const waits = Spec.specWaitsFor(want).map(w => ({ at: w.at, problem: w.problem }));
      if(!o.base || waits.length || !Spec.playsAs(want)) return waits.length ? waits : Spec.specProblems(want, ctx, { league: true, was });
      out = fields;
    }
    const ownBefore = st.ownershipMode === 'shared' ? 'shared' : 'exclusive';
    const ownAfter = out.ownershipMode === 'shared' ? 'shared' : 'exclusive';
    // The points the league stores (its spec's, or a copy a game that doesn't score by moments keeps), unless this
    // change set them itself.
    if(ownBefore !== ownAfter && out.eventPoints && Spec.sameValue(out.eventPoints, st.eventPoints)){
      const before = defaultEventPoints(state, ownBefore);
      const after = defaultEventPoints(state, ownAfter);
      const pts = { ...out.eventPoints };
      Object.keys(after).forEach(id => { if(pts[id] === undefined || pts[id] === before[id]) pts[id] = after[id]; });
      out.eventPoints = pts;
    }
    GAME_FIELDS.forEach(k => {
      if(Object.prototype.hasOwnProperty.call(out, k)) st[k] = out[k];
      else delete st[k];
    });
    RosterLogic.syncGame(state);
    const first = Spec.spanStart(want.span);
    if(first !== null && first !== Spec.spanStart(was.span)) EpisodeLogic.ensureEpisodeNumber(state, first, false);
    // A11 part 5: a game made in teams gets its draw's seed now (a league made outside a write's settle has one too), so the same
    // seats give the same teams from its first read.
    if(TeamLogic.on(state)) TeamLogic.seed(state);
    return [];
  }
  // Where a game that starts at a phase plays from (step A3: docs/PLAN-start-a-game-gpt.md, "The phase start, decided"),
  // written through setGame. `where.from`: the phase's first episode by the league's rulebook (rulebook-compile.js
  // phaseRanges: a start a person confirmed on the desk, or one the rulebook fixes), or null while that's unknown;
  // `where.open`: the first episode still open for moves (the one after the latest that's aired or has results). It plays
  // from the later of the two -- a phase confirmed once its first episode has aired starts with the next, so nobody is
  // scored on an episode they couldn't make moves for -- or waits again when the phase's start is cleared. Never once the
  // episode it plays from has aired. An end the new start passes goes (to the season's end), and so does any end when it
  // waits again: a game waiting for its phase has none (Start a game and Game settings set one only once it's settled), so it
  // can't be over before it starts. Returns setGame's problems ([] when it's written, or when there's nothing to change: a
  // game that starts at an episode, or one already right).
  //
  // A12 part 1: an end at a phase (span.to { phase }) settles the same way, from `where.end` (that phase's first episode, or
  // null): the game's last episode is the one before where a game starting at that phase would play from, so a stage that ends
  // before a phase and the next that starts at it always meet. It never moves once the episode after it has aired (the next stage
  // has started), waits again (runs on) when the phase's start is cleared, and is never before its own start (a game whose end's
  // phase came first never plays: its last episode the one before its first). An end at a phase stays when the start waits again.
  static settleStart(state, where){
    const game = gameOf(state);
    const open = Number(where && where.open);
    if(!Number.isInteger(open) || open < 1) return [];
    const span = { ...game.span };
    const phase = Spec.spanPhase(span);
    if(phase){
      const at = Spec.spanStart(span);
      const known = where && Number.isInteger(where.from) && where.from >= 1 ? where.from : null;
      const want = known === null ? null : Math.max(known, open);
      if(!(at !== null && at < open) && want !== at){
        span.from = want === null ? { phase } : { phase, at: want };
        if(!Spec.spanEndPhase(span) && (want === null || (span.to !== null && span.to < want))) span.to = null;
      }
    }
    const endPhase = Spec.spanEndPhase(span);
    if(endPhase){
      const last = Spec.spanEnd(span);
      const known = where && Number.isInteger(where.end) && where.end >= 1 ? where.end : null;
      const first = Spec.spanStart(span);
      let want = known === null ? null : Math.max(known, open) - 1;
      if(want !== null && first !== null && want < first - 1) want = first - 1;
      if(want !== null && want < 1) want = null;
      if(!(last !== null && last + 1 < open) && want !== last) span.to = want === null ? { phase: endPhase } : { phase: endPhase, at: want };
    }
    if(Spec.sameValue(span, game.span)) return [];
    return RosterLogic.setGame(state, { ...game, span });
  }
  // A12 part 1: a draft that opens at its game's start (DraftLogic.waits) drafts from who's still in then, so whether an exclusive
  // one covers every pick is counted as it opens (the 9:10 PM decision: shared whenever the math says so, counted where the game
  // drafts and as the pool shrinks): when the seats in its rotation times the picks each are more than who's still in, it's
  // played shared from then on (a snake becomes a private draft revealed at once, a draw deals each seat from its own hat; an
  // auction stays as it is and fills what it can, its own fallback; waivers go where a shared draft has none). Once, before anyone
  // is on a team, written through setGame. What it did ({ was, pool, teams, each }) for whoever runs the game to be told, or null.
  static settleDraftShare(state){
    const g = gameOf(state);
    if(g.get.by !== 'draft' || g.get.own !== 'exclusive' || g.get.order === 'auction' || !g.extras.draft || g.extras.draft.opens !== 'start') return null;
    if(DraftLogic.waits(state) || DraftLogic.begun(state)) return null;
    // G3 part 3b: a filtered pool counts smaller (PoolLogic).
    const pool = PoolLogic.offered(state).length;
    const teams = (state.players || []).filter(inLeagueRotation).length;
    const each = g.get.each;
    if(!teams || Spec.covers({ pool, people: teams, each })) return null;
    const next = { ...g, get: { ...g.get, own: 'shared', order: g.get.order === 'draw' ? 'draw' : 'blind' } };
    if(!Spec.waiversFit(next)) next.extras = { ...g.extras, waivers: null };
    if(RosterLogic.setGame(state, next).length) return null;
    return { was: g.get.order, pool, teams, each };
  }
  // A game that asks by phase (A7, AnswerLogic.byPhase) records what it needs of the season's phases, as a start at a phase
  // does (settleStart): `where` { phases: [{ id, from }] in order (the rulebook it plays by: phase-starts.ts), open: the first
  // episode still open for moves }.
  //   state.phaseStarts  { phaseId: the episode it starts } for each start known (the grader counts one only once the viewer has
  //                      seen it: AnswerLogic.facts)
  //   state.phaseWindows { phaseId: the episode its window opens at }, for each later phase that starts inside the game: where it
  //                      starts, or the first episode still open when that's only known once it's begun (an answer is never
  //                      given after what it's about has aired). One that's opened (this week's, or past) never moves, and
  //                      keeps its start, so answers given for it are always graded.
  // Whether anything changed.
  // A draft whose points multiply in a phase (A9 part 2: score.times) records the starts alone (ActiveRosterLogic.timesFor reads
  // them), and so does a pool whose buyback lasts until a phase (A10 part 2: PickEmLogic.canBuyBack); only questions have windows.
  static settlePhases(state, where){
    if(!readsPhases(state)) return false;
    const list = (where && Array.isArray(where.phases) ? where.phases : []).filter(p => p && typeof p.id === 'string');
    const open = Number(where && where.open);
    const starts = {};
    list.forEach(p => { if(Number.isInteger(p.from) && p.from >= 1) starts[p.id] = p.from; });
    const first = startEpisode(state);
    const last = endEpisode(state);
    const was = state.phaseWindows || {};
    const windows = {};
    if(AnswerLogic.byPhase(state)) list.forEach((p, i) => {
      const had = was[p.id];
      // Opened (this week's, or past): it stays where it is, answers and all, and so does the start it opened for.
      if(Number.isInteger(had) && Number.isInteger(open) && had <= open){
        windows[p.id] = had;
        if(!Number.isInteger(starts[p.id]) && state.phaseStarts && Number.isInteger(state.phaseStarts[p.id])) starts[p.id] = state.phaseStarts[p.id];
        return;
      }
      const from = starts[p.id];
      if(i === 0 || !Number.isInteger(from) || first === null || from <= first) return;
      const at = Math.max(from, Number.isInteger(open) ? open : from);
      if(last === null || at <= last) windows[p.id] = at;
    });
    const changed = !Spec.sameValue(starts, state.phaseStarts || {}) || !Spec.sameValue(windows, was);
    state.phaseStarts = starts;
    state.phaseWindows = windows;
    return changed;
  }
  // A change made the way the settings always were: `fn(copy)` changes a copy of the league (its settings a copy, without
  // the spec it carries, so everything reads the change), and what the copy's settings then play is written through
  // setGame. What it changed outside the game (the teams a suggestion is for, ...) is written as it was made. Returns
  // setGame's problems ([] when it's written).
  static editSettings(state, fn, opts){
    const settings = state.settings;
    const copy = { ...state, settings: { ...settings } };
    delete copy.settings.game;
    fn(copy);
    const after = copy.settings;
    const problems = RosterLogic.setGame(state, Spec.specOf(after), { ...opts, base: after });
    if(problems.length) return problems;
    Object.keys(after).forEach(k => { if(!GAME_FIELD_SET.has(k) && after[k] !== settings[k]) settings[k] = after[k]; });
    Object.keys(settings).forEach(k => { if(!GAME_FIELD_SET.has(k) && k !== 'game' && !(k in after)) delete settings[k]; });
    return [];
  }
  // A league that carries its spec (settings.game: the game-specs flag) carries the one its fields play, after they were
  // written some other way (an Undo putting fields back as they were, setGame's ownership change). Nothing when it
  // carries none.
  static syncGame(state){
    const st = state && state.settings;
    if(st && st.game !== undefined) st.game = Spec.specOf(st);
  }
}

// Whether a game reads the season's phase starts, so the settle passes record them (RosterLogic.settlePhases: phase-starts.ts,
// the season sync, Start a game, the lab): it asks by phase (A7, AnswerLogic.byPhase), or its points multiply in a phase (A9
// part 2, score.times), or its waivers start with one (WaiverLogic.startsAt).
function readsPhases(state){
  if(AnswerLogic.byPhase(state)) return true;
  const score = gameOf(state).score;
  // A pool's buyback until a phase starts (A10 part 2: PickEmLogic.canBuyBack).
  if(score.by === 'survive' && score.buyback && score.buyback.before && typeof score.buyback.before.phase === 'string') return true;
  // A draft whose waivers start when a phase does (WaiverLogic.startsAt).
  if((WaiverLogic.startsAt(state) || {}).phase) return true;
  // A draft that cuts players before a phase starts (A11 part 1: KnockoutLogic).
  const rank = gameOf(state).rank;
  if(Array.isArray(rank.cut) && rank.cut.some(c => c && c.at && typeof c.at.phase === 'string')) return true;
  return score.by === 'moments' && Array.isArray(score.times) && score.times.some(t => t && typeof t.phase === 'string');
}

// A game's own questions (A4): any but the presets' (a draft's finale predictions, Weekly Calls' calls). C2 part 4c: a draft's are
// those beyond its finale predictions.
function ownQuestions(spec){
  const ask = Array.isArray(spec.ask) ? spec.ask : [];
  if(spec.get && spec.get.by === 'draft') return Spec.draftQuestions(spec).length > 0;
  return ask.length > 0 && !Spec.callsAsk(ask);
}

// The settings fields a game is made of (game-spec OWNED) and the waiver suggestion's mark (waiverFit, which withSpec
// takes away when the waivers change): what setGame writes. GAME_WRITES: what updateSettings writes through it.
const GAME_FIELDS = [...Spec.OWNED, 'waiverFit'];
const GAME_FIELD_SET = new Set(GAME_FIELDS);
const GAME_WRITES = new Set([...Spec.OWNED, 'waiverRecommendation']);
const problemKey = p => p.at + '|' + p.problem;

// One settings field written the way it always was (whatever the UI sends): each field's own normalizing, and what
// moves with it. Only on editSettings' copy: what the change means for the game is then checked and written by setGame
// (which also moves a draft's points when its ownership changes, and makes a later start's episode).
function writeSetting(state, field, value){
  if(field === 'allowLateJoiners') value = value !== false;
  if(field === 'lockedDown') value = value === true;
  // Who can join (step 9): open, ask or locked. Classic's late-joiner switch follows it, so a game nobody new may
  // join is closed in classic too (its join code gives an inactive seat).
  if(field === 'joinMode'){
    value = value === 'open' || value === 'ask' || value === 'locked' ? value : GhostLogic.recommendedJoinMode(state);
    state.settings.allowLateJoiners = value !== 'locked';
  }
  // Waiver settings, new and pre-v2, are checked and kept in step there.
  if(WaiverLogic.updateSetting(state, field, value)) return;
  if(field === 'eventPoints' && value && typeof value === 'object'){
    const clean = {};
    Object.keys(value).forEach(id => {
      const n = Number(value[id]);
      clean[id] = Number.isFinite(n) ? roundPoints(n) : 0;
    });
    value = clean;
  }
  if(field === 'defaultBetPoints') value = clampBetPoints(value);
  // The turn-based draft's pick timer (seconds: off, 2 minutes or 60 seconds) and what happens when it runs out
  // (wait for them, or pick from their queue). Casual first: off and wait.
  if(field === 'draftTimer') value = Spec.DRAFT_TIMERS.includes(Number(value)) ? Number(value) : 0;
  if(field === 'draftAway') value = value === 'queue' ? 'queue' : 'wait';
  // Where it starts: an episode (a phase start it had goes), or a phase of the season's rulebook (startPhase: it waits for
  // that phase until RosterLogic.settleStart says where it plays from, with no end until then; an empty phase starts it at
  // Episode 1).
  if(field === 'startEpisode'){
    const n = Math.floor(Number(value));
    value = Number.isFinite(n) && n >= 1 ? n : 1;
    delete state.settings.startPhase;
  }
  if(field === 'startPhase'){
    if(typeof value !== 'string' || !value){
      delete state.settings.startPhase;
      state.settings.startEpisode = 1;
      return;
    }
    state.settings.startEpisode = null;
    state.settings.endEpisode = null;
  }
  // A span's last episode (endEpisode): a whole number, else none (to the season's end).
  if(field === 'endEpisode'){
    const n = Math.floor(Number(value));
    value = value !== null && value !== '' && Number.isFinite(n) && n >= 1 ? n : null;
  }
  state.settings[field]=value;
  // Active Roster defaults to shared ownership: nobody gets shut out of a castaway they wanted, and
  // lineups (not exclusivity) are where the skill is. Only while the league is still in guided
  // setup -- an established league never has its ownership changed under it -- and the commissioner
  // can still pick exclusive in the next setup step. (setGame moves its points with it.)
  if(field === 'leagueTypeId' && value === 'active-roster' && !SetupLogic.isComplete(state) && state.settings.ownershipMode !== 'shared'){
    state.settings.ownershipMode = 'shared';
  }
}

// ---------- MidSeasonLogic: who may add whom, and in what order ----------
// The moves waivers (WaiverLogic) are made of: pickups and add/drops.
//
// WHO IS AVAILABLE. Exclusive ownership: anyone still in the game that nobody owns (a free agent).
// Shared ownership has no free agents -- nobody is ever taken off the board -- so there it's anyone
// still in the game who isn't already on THIS player's roster. Same moves, one rule per mode.
//
// WAIVER ORDER (settings.replenishOrderBy):
//   'rolling'     -- the default. Starts in reverse draft order; whoever's claim goes through goes to
//                    the back, and the list carries over from week to week (being patient keeps you
//                    near the front). WaiverLogic.process writes it.
//   'leastPoints' -- standings, fewest points first, recomputed every week (a catch-up reset).
//   'mostPoints'  -- standings, most points first (the old default; rewards a strong draft).
// Order only decides anything when two players want the same castaway, which happens in exclusive
// leagues. In a shared league everyone can add the same person, so it just orders the run.
// The castaway fields a pickup or add/drop overwrites (MidSeasonLogic.applyPickup/applyAddDrop), kept
// on its log entry as they were -- only the keys the castaway had, so undoing it puts back exactly what
// was there: a key it didn't have is removed again, even after the state's trip through JSON.
const ADDED_KEYS = ['acquiredVia'];
const DROPPED_KEYS = ['replenishClaimed', 'formerOwnerId', 'departedVia'];
function fieldsOf(c, keys){
  const out = {};
  keys.forEach(k => { if(Object.prototype.hasOwnProperty.call(c, k)) out[k] = c[k]; });
  return out;
}
function restoreFields(c, was, keys){
  keys.forEach(k => { if(was && Object.prototype.hasOwnProperty.call(was, k)) c[k] = was[k]; else delete c[k]; });
}
class MidSeasonLogic {
  // C4: ownership per holding. A move's `kind` ('replace': for someone gone home; 'swap': for someone still in) holds whom it
  // brings in as the waivers say (the spec's extras.waivers.own: { replace, swap }), each left out the draft's (get.own); no kind,
  // the draft's. Exclusive: only someone on nobody's team (a free agent); shared: anyone still in who isn't yours already.
  static ownOf(state, kind){
    if(!kind) return ownershipModeOf(state);
    return Spec.waiverOwnOf(gameOf(state), kind) === 'shared' || MidSeasonLogic.bothGet(state, kind) ? 'shared' : 'exclusive';
  }
  static isShared(state, kind){ return MidSeasonLogic.ownOf(state, kind) === 'shared'; }
  // One-of-a-kind teams at your own pace, on a show (the user, 2026-12-25): the people you drafted are yours alone, and somebody new can end up on two teams.
  // Everybody gets there in their own time, so nobody's made to wait for anybody, and nobody's told that somebody ahead of them already has whoever it is: that
  // would say they lasted, and that a friend lost somebody. (Left out, either kind of move.)
  static bothGet(state, kind){
    if(!GhostLogic.ownPace(state) || !AsYouGoLogic.kind(state)) return false;
    return (kind ? [kind] : ['replace', 'swap']).some(k => Spec.waiverOwnOf(gameOf(state), k) === 'exclusive');
  }
  /** Whether somebody's on a team by a move (a replacement or a swap), not the draft: the last thing that team did about them brought them in. */
  static cameIn(state, playerId, castawayId){
    const last = [...((state.midSeason && state.midSeason.log) || [])].reverse().find(tx => tx.playerId === playerId && (tx.addedCastawayId === castawayId || tx.droppedCastawayId === castawayId));
    return !!last && last.addedCastawayId === castawayId;
  }
  /** Whether another team drafted somebody and has them still: the one thing that's one team's alone where both can get somebody new (bothGet). */
  static draftedElsewhere(state, playerId, c, aside){ return leagueOwnersOf(state, c, aside).some(id => id !== playerId && !MidSeasonLogic.cameIn(state, id, c.id)); }
  // Who `playerId` can bring in by a move of `kind`; with no kind, by either move (a shared one's people include an exclusive
  // one's), so a list for both says everyone either could take.
  static availableFor(state, playerId, kind){
    const shared = kind ? MidSeasonLogic.isShared(state, kind) : MidSeasonLogic.isShared(state, 'replace') || MidSeasonLogic.isShared(state, 'swap');
    // (Shared because both can get them, not because the game says anybody's there to take: nobody another team drafted.)
    const both = shared && MidSeasonLogic.bothGet(state, kind) && !(kind ? [kind] : ['replace', 'swap']).some(k => Spec.waiverOwnOf(gameOf(state), k) === 'shared');
    const aside = shared && !both ? null : ownersAside(state);
    // G3 part 3b: only those in the game's pool (PoolLogic).
    const inPool = PoolLogic.test(state);
    return state.castaways.filter(c => c.status === 'active' && inPool(c) && (shared
      ? !ownerListOf(c).includes(playerId) && !(both && MidSeasonLogic.draftedElsewhere(state, playerId, c, aside))
      : leagueOwnersOf(state, c, aside).length === 0));
  }
  static isAvailableFor(state, castawayId, playerId, kind){
    return MidSeasonLogic.availableFor(state, playerId, kind).some(c => c.id === castawayId);
  }
  // Reverse draft order: last pick in the draft gets first dibs. A shared (blind) draft has no pick
  // order, so the player list stands in for it.
  static reverseDraftOrder(state){
    const active = state.players.filter(inLeagueRotation).map(p => p.id);
    const drafted = (state.draftOrder || []).filter(id => active.includes(id));
    const base = drafted.length ? [...drafted, ...active.filter(id => !drafted.includes(id))] : active;
    return [...base].reverse();
  }
  static priorityList(state){
    const active = state.players.filter(inLeagueRotation).map(p => p.id);
    const saved = ((state.midSeason && state.midSeason.priority) || []).filter(id => active.includes(id));
    const fresh = MidSeasonLogic.reverseDraftOrder(state).filter(id => !saved.includes(id));
    return [...saved, ...fresh];
  }
  // Orders a set of player ids by the league's priority rule.
  static order(state, playerIds){
    const mode = WaiverLogic.waivers(state).order;
    if(mode === 'rolling'){
      const list = MidSeasonLogic.priorityList(state);
      return [...playerIds].sort((a,b) => list.indexOf(a) - list.indexOf(b));
    }
    // By the game's own standings (rankKey: its points, or a stock market's worth: A10 part 3c).
    const scores = ScoringLogic.compute(state);
    const keyOf = id => rankKey(state, scores.find(s => s.playerId === id) || { total: 0 });
    const dir = mode === 'leastPoints' ? 1 : -1;
    const tiebreak = MidSeasonLogic.reverseDraftOrder(state);
    return [...playerIds].sort((a,b) => dir * PickEmScoringStrategy.compareKeys(keyOf(a), keyOf(b)) || tiebreak.indexOf(a) - tiebreak.indexOf(b));
  }
  // ---- Active Roster's replenish threshold ----
  // The spec's waivers.short (settings.replenishAt): a roster down to this many castaways still in the game may replenish
  // back up to one more than it (default: one fewer than the active slots, i.e. the moment you can no longer field a full
  // lineup -- replenish keeps everyone playing, it doesn't rebuild a bench). One definition: WaiverLogic.shortAt.
  static replenishAt(state){ return WaiverLogic.shortAt(state); }
  static inGameCount(state, playerId){
    return state.castaways.filter(c => c.status === 'active' && ownerListOf(c).includes(playerId)).length;
  }
  /** How many replenish picks this player is owed right now (Active Roster). */
  // Once nobody is left in the game (the season is over) there's nothing to replenish or swap for.
  static seasonOver(state){ return !state.castaways.some(c => c.status === 'active'); }
  static replenishNeed(state, playerId){
    if(MidSeasonLogic.seasonOver(state)) return 0;
    const inGame = MidSeasonLogic.inGameCount(state, playerId);
    const at = MidSeasonLogic.replenishAt(state);
    return inGame <= at ? (at + 1) - inGame : 0;
  }

  // ---- The add/drop schedule ----
  // An add/drop week comes after every Nth episode the league plays (default 3): the spec's waiver windows (every
  // episode is 1); a league with no waivers reads the pre-v2 switch it stored (settings.swapEvery).
  // Weekly is too often: it turns the league into chasing whoever won immunity last week, and makes
  // the draft matter less. Every three episodes is four or five windows in a normal season -- enough
  // to fix a bad pick or react to the merge.
  static swapEvery(state){
    const w = gameOf(state).extras.waivers;
    if(w) return w.windows.schedule === 'everyEpisode' ? 1 : w.windows.every;
    return Spec.swapEveryOf(state.settings || {});
  }
  // ---- The moves themselves, written in one place ----
  // A pickup: the free agent joins, and the loss it replaces leaves this player's roster (its points
  // stop counting; formerOwnerId/departedVia keep the history for the Scoreboard). An add/drop: one
  // still in the game leaves (their points go with them), a free agent joins. Each appends one
  // MidSeasonLogEntry, with `prev` -- the castaway fields it overwrote -- so revert() can undo it
  // exactly. `extra` lands on the entry too (waivers' via/periodId/episode/at). Callers validate first.
  static applyPickup(state, playerId, addId, lossId, extra){
    const add = Core.getCastaway(state, addId);
    const lost = lossId ? Core.getCastaway(state, lossId) : null;
    const shared = MidSeasonLogic.isShared(state, 'replace');
    const prev = { added: fieldsOf(add, ADDED_KEYS), dropped: lost ? fieldsOf(lost, DROPPED_KEYS) : null };
    if(shared) Core.addOwner(state, addId, playerId);
    else Core.setOwner(state, addId, playerId);
    add.acquiredVia = 'replenish';
    if(lost){
      lost.replenishClaimed = true;
      // formerOwnerId stays a single id (history display only, not scoring).
      lost.formerOwnerId = playerId;
      lost.departedVia = 'replenish';
      // Only this player lets go; anyone else who holds them keeps them (a shared game's, or C4's: someone in an exclusive draft
      // another team took on as a shared replacement).
      if(shared || leagueOwnersOf(state, lost).some(id => id !== playerId)) Core.removeOwner(state, lost.id, playerId);
      else Core.setOwner(state, lost.id, null);
    }
    return MidSeasonLogic.log(state, { type:'replenish', playerId, addedCastawayId: addId, droppedCastawayId: lost ? lost.id : null, prev, ...extra });
  }
  static applyAddDrop(state, playerId, dropId, addId, extra){
    const drop = Core.getCastaway(state, dropId), add = Core.getCastaway(state, addId);
    const prev = { added: fieldsOf(add, ADDED_KEYS), dropped: fieldsOf(drop, DROPPED_KEYS) };
    drop.formerOwnerId = playerId;
    drop.departedVia = 'trade';
    Core.removeOwner(state, dropId, playerId);
    if(MidSeasonLogic.isShared(state, 'swap')) Core.addOwner(state, addId, playerId);
    else Core.setOwner(state, addId, playerId);
    add.acquiredVia = 'trade';
    const tx = MidSeasonLogic.log(state, { type:'trade', playerId, addedCastawayId: addId, droppedCastawayId: dropId, prev, ...extra });
    // Step 2.4: someone dropped off IR leaves it.
    IrLogic.leave(state, playerId, dropId, tx);
    return tx;
  }
  // Step 2.4 (docs/PLAN-sports-ready.md), a game with IR only: a free agent into an open spot (someone on IR left one), and a drop
  // on its own (to make room, or someone healthy on IR a seat doesn't want back). Each a swap's half, logged as one ('trade', the
  // other side null: `via` says which): the history and the spoiler views read it as they read a swap.
  static applyAdd(state, playerId, addId, extra){
    const add = Core.getCastaway(state, addId);
    const prev = { added: fieldsOf(add, ADDED_KEYS), dropped: null };
    if(MidSeasonLogic.isShared(state, 'swap')) Core.addOwner(state, addId, playerId);
    else Core.setOwner(state, addId, playerId);
    add.acquiredVia = 'trade';
    return MidSeasonLogic.log(state, { type:'trade', playerId, addedCastawayId: addId, droppedCastawayId: null, prev, ...extra });
  }
  static applyDrop(state, playerId, dropId, extra){
    const drop = Core.getCastaway(state, dropId);
    const prev = { added: null, dropped: fieldsOf(drop, DROPPED_KEYS) };
    drop.formerOwnerId = playerId;
    drop.departedVia = 'trade';
    Core.removeOwner(state, dropId, playerId);
    const tx = MidSeasonLogic.log(state, { type:'trade', playerId, addedCastawayId: null, droppedCastawayId: dropId, prev, ...extra });
    IrLogic.leave(state, playerId, dropId, tx);
    return tx;
  }
  static log(state, entry){
    // `|| []`: league rows are read from Postgres without migrateLeagueState, so a league that
    // predates the log (and 0008's backfill) has no array to push onto yet.
    // `onTime`: made in the seat's own turn (AsYouGoLogic.window), so it counts from the episode after `episode` however far the season has
    // run (its results may all be in: a game at your own pace, a move made late before you've watched).
    const { onTime, ...said } = entry;
    const tx = { id: Core.uid('tx'), at: new Date().toISOString(), episode: lastCompletedEpisode(state), ...said };
    // A seat at its own pace that moves while ahead of the move's episode (exclusive teams: a waiver week runs at the episode
    // everyone has reached, sync point 2) has already played up to its own mark with who it held. `seen` keeps that mark, so the
    // move counts for its lineups from the episode after it (ActiveRosterLogic.heldFor; BACKLOG 57): never back into a week played.
    // The same for a move made once later episodes have results (a held waiver week runs as it closes, on the next episode's:
    // WaiverLogic.due), logged at its week's episode all the same: those episodes were played with who the seat held.
    const mover = Core.getPlayer(state, tx.playerId);
    const mark = mover && mover.lateJoin && Number.isInteger(mover.lateJoin.seenThrough) ? mover.lateJoin.seenThrough : null;
    const played = lastCompletedEpisode(state);
    const past = Math.max(mark === null ? -Infinity : mark, played === null ? -Infinity : played);
    if(!onTime && Number.isInteger(tx.episode) && past > tx.episode) tx.seen = past;
    // A10 part 3c: a stock market's move records what it sold for and paid, at today's prices, and its fee (MarketLogic.cash
    // reads them; a caller that read the prices once a pass passes them in `entry`).
    if(tx.paid === undefined && MarketLogic.on(state)) Object.assign(tx, MarketLogic.terms(state, tx.droppedCastawayId, tx.addedCastawayId));
    (state.midSeason.log = state.midSeason.log || []).push(tx);
    return tx;
  }
  // Undoes one logged move (several: newest first). Used by Undo last waiver run and by the spoiler
  // views, which take back moves from episodes the viewer hasn't seen. Entries from before `prev` was
  // recorded get their ownership back and lose the departure marks the move made.
  static revert(state, tx){
    const added = Core.getCastaway(state, tx.addedCastawayId);
    if(added){
      Core.removeOwner(state, added.id, tx.playerId);
      if(tx.prev) restoreFields(added, tx.prev.added, ADDED_KEYS);
    }
    const dropped = tx.droppedCastawayId ? Core.getCastaway(state, tx.droppedCastawayId) : null;
    if(dropped){
      Core.addOwner(state, dropped.id, tx.playerId);
      const was = tx.prev && tx.prev.dropped;
      if(was) restoreFields(dropped, was, DROPPED_KEYS);
      else {
        if(tx.type === 'replenish') dropped.replenishClaimed = false;
        dropped.formerOwnerId = null;
        dropped.departedVia = null;
      }
    }
    // Step 2.4: someone the move took off IR with their drop goes back on it (IrLogic.leave).
    const ir = state.midSeason && state.midSeason.ir;
    if(Array.isArray(ir) && ir.some(m => m.tx === tx.id)) state.midSeason.ir = ir.filter(m => m.tx !== tx.id);
  }
}

// ---------- WaiverLogic: mid-season moves as waivers (docs/PLAN-midseason-waivers.md, PLAN-waivers-v2.md) ----------
// Private, ranked claims made while waivers are open, all processed at once in waiver order, then free
// agency -- first come, first served -- until the next episode airs. Replaced the live one-at-a-time
// Pickups and Swap rounds (2026-10-16).
//
// A claim is ranked pairs, "add X, drop Y" (v2). Dropping someone out of the game REPLACES them;
// dropping someone still in SWAPS them. Three settings say when each may happen:
//   replaceRule   -- 'always' (after any episode), 'whenShort' (after any episode, only back up to
//                    replenishAt + 1 still in), 'windows' (only when a waiver window opens), 'never'.
//   waiverWindows -- { schedule: 'everyEpisode' | 'every' | 'manual', every, swaps }: when windows open
//                    on their own (manual: only when the commissioner opens one) and how many swaps
//                    each allows (0 = replacements only).
//   autoFill      -- replacements still owed at airtime are filled automatically (default on).
// recommend() works out good values for all of them from the league's shape; waiverFeel (Casual ·
// Balanced · Competitive) moves that recommendation a step. Leagues from before v2 read their old
// switches (replenishEnabled, tradeEnabled, swapEvery) through the game spec (legacyWaivers) until backfilled; both
// sets are kept in step for one release (mirrorLegacy), and the pre-v2 claim shape
// { pickupIds, dropId, addIds } is still accepted and turned into pairs (pairsOf).
//
// The CLAIMS never enter `state`: they're private, and state is returned wholesale by every route (the
// reasoning is db/migrations/0060's, the same as blind draft's). So process() takes them as an argument,
// and the server (src/lib/server/waivers.js) reads them from waiver_claims. What state holds is public:
// each waiver week (midSeason.waivers.periods), who has claims in, and once processed, every outcome
// and why.
//
// The clock is passed in (`now`, ms). due() says which step is waiting -- open, process, close or
// cancel -- and the server runs it under the league lock, lazily, on any write or load.
const HOUR_MS = 3600 * 1000;
// The vocabularies are the game spec's (one definition). REPLACE_RULES is most generous first: Casual moves one step
// left, Competitive (and Classic) one step right.
const { REPLACE_RULES, WAIVER_FEELS } = Spec;
// A sanity limit on one claim's pairs (the real limit is on distinct adds, checkClaim).
const MAX_CLAIM_PAIRS = 60;
// FNV-1a scaled to [0, 1): the "random" free agent an unfilled pickup gets, fixed per week and player
// so processing the same state twice can never give two answers.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const hashUnit = require('./fnv.js').fnvUnit;
const isId = v => typeof v === 'string' && !!v;
const uniqIds = v => Array.isArray(v) ? [...new Set(v.filter(isId))] : [];
const hasKey = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
class WaiverLogic {
  /** The least time a window opened by hand leaves to claim, in hours (schedule; BACKLOG 58). */
  static MIN_CLAIM_HOURS = 3;
  // ---- The league's settings ----
  /** The game has mid-season moves at all (a draft's, but never a shared Outlast's: game-spec waiversFit). */
  static supported(state){
    const t = piecesOf(state);
    return !!(t.supportsReplenish || t.supportsTrade);
  }
  static normalizeWindows(state, w){ return Spec.normalizeWindows(rosterSize(state), w); }
  // The league's waivers as the spec says them (extras.waivers: { feel, replace, short, windows, order, hours,
  // freeAgency, autoFill }); a league from before waivers v2 reads what its old switches meant (game-spec legacyWaivers:
  // add/drops off means no swaps at all, so a league with both switches off stays off), which the backfill
  // (migrateLeagueState, db/migrations/0063) writes. A game with none (no draft, or a shared Outlast) reads what its
  // settings store, as the spec would for a draft: nothing plays it, but the waiver screens and writes still start from it.
  static waivers(state){
    return gameOf(state).extras.waivers || Spec.waiversOf(state.settings || {}, !!piecesOf(state).hasActiveRoster, rosterSize(state));
  }
  static config(state){
    const w = WaiverLogic.waivers(state);
    // Classic has no lineup to be short of: "only when short" (N = roster - 1) is replace-every-loss (the spec says so).
    return { replaceRule: w.replace, waiverWindows: w.windows, waiverFeel: w.feel, autoFill: w.autoFill };
  }
  static replaceRule(state){ return WaiverLogic.supported(state) ? WaiverLogic.config(state).replaceRule : 'never'; }
  static windows(state){ return WaiverLogic.supported(state) ? WaiverLogic.config(state).waiverWindows : { schedule: 'manual', every: 3, swaps: 0 }; }
  static autoFillOn(state){ return WaiverLogic.config(state).autoFill; }
  /** Replacements happen after every episode (always/whenShort), so a week runs after every episode. */
  static weekly(state){ const r = WaiverLogic.replaceRule(state); return r === 'always' || r === 'whenShort'; }
  // Waivers are on unless nothing could ever happen: no replacements and no swaps. A window the
  // commissioner opens anyway keeps them on while it runs.
  static enabled(state){
    if(!WaiverLogic.supported(state)) return false;
    if(WaiverLogic.replaceRule(state) !== 'never' || WaiverLogic.windows(state).swaps > 0) return true;
    // Waivers that start with a phase open with a window replacing everyone who's out, whatever the rule (startsAt).
    if(WaiverLogic.startsAt(state)) return true;
    const cur = WaiverLogic.current(state);
    return !!(cur && cur.openedBy === 'commissioner');
  }
  static processHours(state){ return WaiverLogic.waivers(state).hours; }
  // Waivers that start when a phase of the season does (the spec's waivers.from, settings.waiverStartPhase: "When Merged
  // starts"): { phase, at: its first episode, or null while that isn't known (state.phaseStarts, the desk's:
  // RosterLogic.settlePhases) }; null when they run from the game's start. Before it no week opens on its own; the results of
  // its first episode open a window that replaces everyone who's out (opensAtStart: whatever the rule, with the windows'
  // swaps), and the usual schedule runs on from there, its windows counted from it. A phase that started before the game did
  // holds nothing back. A window the commissioner opens is theirs to open any time.
  // Or at an episode of their own (waivers.from { episode }, settings.waiverStartEpisode: halfway, on a show with no later stage to wait
  // for): { phase: null, episode, at: that episode }.
  static startsAt(state){
    const from = WaiverLogic.supported(state) ? WaiverLogic.waivers(state).from : null;
    if(from && Number.isInteger(from.episode)) return { phase: null, episode: from.episode, at: from.episode };
    if(!from || typeof from.phase !== 'string' || !from.phase) return null;
    const at = state.phaseStarts && state.phaseStarts[from.phase];
    return { phase: from.phase, at: Number.isInteger(at) ? at : null };
  }
  /** After episode n, waivers are still waiting for the phase they start with (its start not known yet, or still ahead). */
  static waiting(state, n){
    const from = WaiverLogic.startsAt(state);
    return !!from && (from.at === null || !(n >= from.at));
  }
  /** Episode n's results open the window waivers start with: their phase started inside the game, by n, and no week has
   *  opened since it did (one the commissioner opened there was it). */
  static opensAtStart(state, n){
    const from = WaiverLogic.startsAt(state);
    const start = startEpisode(state);
    if(!from || from.at === null || start === null || from.at <= start || !Number.isInteger(n) || n < from.at) return false;
    return !WaiverLogic.periods(state).some(p => p.episode >= from.at);
  }
  static freeAgencyOn(state){ return WaiverLogic.waivers(state).freeAgency; }
  static rolling(state){ return WaiverLogic.waivers(state).order === 'rolling'; }
  /** whenShort's N: replace once down to this many still in (the spec's waivers.short; default: starting spots - 1;
   *  Classic: roster - 1). */
  static shortAt(state){
    const short = WaiverLogic.waivers(state).short;
    if(Number.isInteger(short)) return short;
    const R = rosterSize(state) || 0;
    const S = piecesOf(state).hasActiveRoster ? ActiveRosterLogic.activeSlots(state) : R;
    return Math.max(0, S - 1);
  }

  // Writes the v2 keys a league doesn't have yet from what its old switches meant, and marks its weeks'
  // windows. Idempotent. migrateLeagueState runs it; db/migrations/0063 did the same to stored leagues.
  static backfill(state){
    const st = state.settings;
    if(!st) return;
    const c = WaiverLogic.config(state);
    if(!REPLACE_RULES.includes(st.replaceRule)) st.replaceRule = c.replaceRule;
    if(!st.waiverWindows || typeof st.waiverWindows !== 'object') st.waiverWindows = c.waiverWindows;
    if(!WAIVER_FEELS.includes(st.waiverFeel)) st.waiverFeel = 'balanced';
    if(typeof st.autoFill !== 'boolean') st.autoFill = true;
    WaiverLogic.periods(state).forEach(p => {
      if(typeof p.window !== 'boolean') p.window = !!p.addDrop;
      if(typeof p.swaps !== 'number') p.swaps = p.addDrop ? 1 : 0;
    });
  }
  // The pre-v2 switches, kept in step with the v2 settings for one release: anything still reading them
  // (the phase-2 screens, db/waivers.js's league query) sees what the league really does.
  static mirrorLegacy(state){
    const st = state.settings;
    const c = WaiverLogic.config(state);
    st.replenishEnabled = c.replaceRule !== 'never';
    st.tradeEnabled = c.waiverWindows.schedule !== 'manual' && c.waiverWindows.swaps > 0;
    st.swapEvery = c.waiverWindows.schedule === 'everyEpisode' ? 1 : c.waiverWindows.every;
  }
  // RosterLogic.updateSettings hands every waiver setting here; true when it was one. The v2 keys are
  // checked and stored; the pre-v2 switches (still sent by the phase-2 settings screen) move the v2
  // setting they map to. 'waiverRecommendation' applies recommend() for the feel it's given.
  static updateSetting(state, field, value){
    const st = state.settings;
    const c = WaiverLogic.config(state);
    const w = c.waiverWindows;
    // A setting changed by hand: the league is no longer on a suggestion to re-fit when the draft starts.
    if(['replaceRule', 'waiverWindows', 'autoFill', 'replenishAt', 'waiverProcessHours', 'replenishOrderBy', 'freeAgencyEnabled',
      'replenishEnabled', 'tradeEnabled', 'swapEvery'].includes(field)) delete st.waiverFit;
    switch(field){
      case 'replaceRule':
        if(!REPLACE_RULES.includes(value)) return true;
        st.replaceRule = value === 'whenShort' && !piecesOf(state).hasActiveRoster ? 'always' : value;
        break;
      case 'expectedTeams': {
        const n = Math.floor(Number(value));
        if(Number.isFinite(n) && n >= 1 && n <= 30) st.expectedTeams = n;
        return true;
      }
      case 'waiverWindows':
        st.waiverWindows = WaiverLogic.normalizeWindows(state, { ...w, ...(value && typeof value === 'object' ? value : {}) });
        break;
      case 'waiverFeel':
        if(!WAIVER_FEELS.includes(value)) return true;
        st.waiverFeel = value;
        break;
      case 'autoFill':
        st.autoFill = value !== false;
        break;
      // When waivers start: a phase of the season ("When Merged starts": WaiverLogic.startsAt), or null for from the start.
      // Which phases there are is the season's (the writer checks it: backstage-games.ts).
      case 'waiverStartPhase':
        if(typeof value === 'string' && value) st.waiverStartPhase = value;
        else delete st.waiverStartPhase;
        break;
      // Or an episode: whose results everybody's team is filled up after (halfway).
      case 'waiverStartEpisode':
        if(Number.isInteger(value) && value >= 1) st.waiverStartEpisode = value;
        else delete st.waiverStartEpisode;
        break;
      case 'waiverRecommendation':
        WaiverLogic.applyRecommendation(state, WAIVER_FEELS.includes(value) ? value : c.waiverFeel);
        return true;
      case 'replenishEnabled':
        st.replaceRule = value === true
          ? (c.replaceRule !== 'never' ? c.replaceRule : (piecesOf(state).hasActiveRoster ? 'whenShort' : 'always'))
          : 'never';
        break;
      case 'tradeEnabled':
        st.waiverWindows = value === true
          ? { schedule: w.schedule !== 'manual' ? w.schedule : (st.swapEvery === 1 ? 'everyEpisode' : 'every'), every: w.every, swaps: Math.max(1, w.swaps) }
          : { ...w, schedule: 'manual', swaps: 0 };
        break;
      case 'swapEvery': {
        const n = Math.floor(Number(value));
        if(!(n >= 1)) return true;
        st.waiverWindows = { ...w, every: Math.max(2, n), schedule: w.schedule === 'manual' ? 'manual' : (n === 1 ? 'everyEpisode' : 'every') };
        break;
      }
      default:
        return false;
    }
    WaiverLogic.mirrorLegacy(state);
    return true;
  }

  // ---- The recommendation (PLAN-waivers-v2.md "Defaults") ----
  // Pure. { C: cast size, T: teams, R: roster size, S: starting spots (Classic: R), E: episodes, start,
  // shared, scores: the game's score.by ('place': Outlast, 'moments': a lineup), feel, market }. null where there are
  // no waivers (a pool, shared Classic); { feasible: false, need, have } when the teams can't be drafted from the cast;
  // else { feasible: true, s, freeAgents, settings } with settings ready to write onto the league.
  // The thresholds (0.3, 1, the clamp) are first guesses: tune after a season.
  static recommend(input){
    const o = input || {};
    // Step R1: by how the game scores, never a league type: the boot order (Outlast) or moments (a lineup).
    const outlast = o.scores === 'place', lineup = o.scores === 'moments', shared = !!o.shared;
    const C = Number(o.C), T = Number(o.T), R = Number(o.R);
    if(!outlast && !lineup) return null;
    if(outlast && shared) return null;
    if(!(C > 0 && T > 0 && R > 0)) return null;
    const S = lineup ? Number(o.S) || R : R;
    const E = Number(o.E) || 13;
    const feel = WAIVER_FEELS.includes(o.feel) ? o.feel : 'balanced';
    // Feasibility: exclusive teams all come out of one cast, and an exclusive Active Roster league needs
    // a free agent per team even with every lineup full.
    if(shared ? R > C : T * R > C) return { feasible: false, need: shared ? R : T * R, have: C };
    if(lineup && !shared && T * S > C - T) return { feasible: false, need: T * (S + 1), have: C };

    // Free agents per drafted spot, with about half of everyone gone by the merge.
    const s = C / (T * R) - 1;
    const step = (r, d, ladder) => ladder[Math.min(ladder.length - 1, Math.max(0, ladder.indexOf(r) + d))];
    let rule = shared ? 'whenShort' : s >= 1 ? 'always' : s >= 0.3 ? 'whenShort' : s > 0 ? 'windows' : 'never';
    // Classic: one step stricter (its scoring is about outlasting), on a ladder without "only when
    // short", which for Classic is replace-every-loss (config()).
    const ladder = outlast ? ['always', 'windows', 'never'] : REPLACE_RULES;
    if(outlast){ rule = step(rule, 1, REPLACE_RULES); if(rule === 'whenShort') rule = 'always'; }
    if(feel === 'casual') rule = step(rule, -1, ladder);
    if(feel === 'competitive') rule = step(rule, 1, ladder);

    let waiverWindows;
    if(!shared && s <= 0) waiverWindows = { schedule: 'manual', every: 3, swaps: 0 };
    // Classic: the commissioner opens windows (the sheet suggests the whole team: a rebuild after the merge).
    else if(outlast) waiverWindows = { schedule: 'manual', every: 3, swaps: R };
    else {
      // Every X episodes, X = how often a typical team loses someone.
      const r = Math.max(0.1, (C - 3) / Math.max(1, E - 1));
      let X = Math.min(4, Math.max(2, Math.round(C / (R * r))));
      if(feel === 'casual') X += 1;
      if(feel === 'competitive') X -= 1;
      waiverWindows = X <= 1 ? { schedule: 'everyEpisode', every: 2, swaps: 1 } : { schedule: 'every', every: X, swaps: 1 };
    }
    // Shared teams replace as you go (AsYouGoLogic), and swaps are off till somebody turns them on (the user, 2026-12-25: twelve offered, none used).
    if(shared) waiverWindows = { ...waiverWindows, swaps: 0 };
    // A10 part 3c: a stock market trades: a window after every episode, the whole team each, and someone gone home sold and
    // replaced whenever, whatever the feel (game-spec marketWaivers).
    if(o.market){
      rule = 'always';
      waiverWindows = { schedule: 'everyEpisode', every: 3, swaps: R };
    }
    const waiverProcessHours = feel === 'casual' ? 48 : feel === 'competitive' ? (T <= 4 ? 12 : 24) : (T > 6 ? 48 : 24);
    return {
      feasible: true, s, freeAgents: shared ? null : C - T * R,
      settings: {
        replaceRule: rule, replenishAt: Math.max(0, S - 1), waiverWindows, waiverProcessHours,
        // Simple waivers (docs/PLAN-new-design.md step 6a): lowest score picks first whatever the feel, and forgetting
        // to pick gets you the most points left (the fallback) except in Competitive, where the spot stays empty.
        // Leagues already running keep what they have until their commissioner picks a feel.
        replenishOrderBy: 'leastPoints', freeAgencyEnabled: true,
        autoFill: feel !== 'competitive', waiverFeel: feel,
      },
    };
  }
  // recommend() for a league as it stands. The cast is everyone still in at the league's first episode;
  // `episodes` (the season's episode count, which only the catalog knows) defaults to the schedule's
  // length, at least 13.
  // Teams the recommendation is for: everyone in waivers once the draft has started; before then, the
  // count the commissioner gave when creating the league (settings.expectedTeams), while fewer have joined.
  static teamsFor(state, opts){
    if(opts && opts.teams > 0) return opts.teams;
    const n = WaiverLogic.rotation(state).length || state.players.length;
    const e = Number(state.settings && state.settings.expectedTeams);
    return Number.isInteger(e) && e > n && !DraftLogic.isStarted(state) ? e : n;
  }
  static recommendFor(state, feel, opts){
    const o = opts || {};
    // A game waiting for its phase (step A3) starts after the latest results at the earliest.
    const start = startEpisode(state) ?? SpoilerLogic.latestWithResults(state) + 1;
    const stints = StintLogic.at(state);
    const C = o.castSize || state.castaways.filter(c => { const out = stints.exit(c, start - 1); return !(out && out.recorded); }).length;
    const pieces = piecesOf(state);
    const roster = !!pieces.hasActiveRoster;
    const R = rosterSize(state);
    return WaiverLogic.recommend({
      C, T: WaiverLogic.teamsFor(state, o), R,
      S: roster ? ActiveRosterLogic.activeSlots(state) : R,
      E: o.episodes || Math.max(13, ...state.episodes.map(e => e.number)), start,
      shared: MidSeasonLogic.isShared(state),
      scores: pieces.scores,
      feel: feel || WaiverLogic.config(state).waiverFeel,
      market: MarketLogic.on(state),
    });
  }
  /** Writes the recommendation for `feel` onto the league. False when there's none (or it can't fit). */
  static applyRecommendation(state, feel, opts){ return !WaiverLogic.writeRecommendation(state, feel, opts).length; }
  // applyRecommendation, saying why when it's refused: the cast too small for it, or the game's writer's problems.
  static writeRecommendation(state, feel, opts){
    const r = WaiverLogic.recommendFor(state, feel, opts);
    if(!r || !r.feasible) return [{ at: 'extras.waivers', problem: 'The cast is too small for that' }];
    const started = DraftLogic.isStarted(state);
    // Through the game's writer, like any change to it (RosterLogic.setGame).
    return RosterLogic.editSettings(state, s => {
      Object.assign(s.settings, r.settings);
      WaiverLogic.mirrorLegacy(s);
      // Before the draft a suggestion is provisional (the teams, the ownership and the roster can all still
      // change): it is fitted again to the league as it really is when the draft starts.
      if(!started) s.settings.waiverFit = true;
      else delete s.settings.waiverFit;
    });
  }
  // The draft has started: a league still on the suggestion it got at creation (never touched by hand)
  // gets the suggestion for the teams, ownership and cast it really has. Run by the server's waiver clock (waivers.js
  // syncWaivers) on every write. True when it changed the settings. (A show's game has no weeks to fit: it keeps the rule it was made with.)
  static refit(state){
    const st = state.settings;
    if(!st || !st.waiverFit || !DraftLogic.isStarted(state)) return false;
    delete st.waiverFit;
    return !AsYouGoLogic.kind(state) && WaiverLogic.applyRecommendation(state);
  }
  /** Whether the league's settings are its recommendation, for its feel (else the card says "Customized"). */
  static isRecommended(state, opts){
    const c = WaiverLogic.config(state);
    const r = WaiverLogic.recommendFor(state, c.waiverFeel, opts);
    if(!r || !r.feasible) return false;
    const want = r.settings;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    return want.replaceRule === c.replaceRule && same(want.waiverWindows, c.waiverWindows) && want.autoFill === c.autoFill
      && want.waiverProcessHours === WaiverLogic.processHours(state) && want.replenishOrderBy === WaiverLogic.waivers(state).order
      && WaiverLogic.freeAgencyOn(state) && (c.replaceRule !== 'whenShort' || want.replenishAt === WaiverLogic.shortAt(state));
  }

  // ---- Weeks and windows ----
  static periods(state){ return (state.midSeason && state.midSeason.waivers && state.midSeason.waivers.periods) || []; }
  /** The waiver week still running (open or in free agency), or null. */
  static current(state){
    const ps = WaiverLogic.periods(state);
    const p = ps[ps.length - 1];
    return p && p.phase !== 'closed' ? p : null;
  }
  // A11 part 1: nobody knocked out of the game (KnockoutLogic): they make no more moves.
  static rotation(state){ const outs = KnockoutLogic.outs(state); return state.players.filter(p => inLeagueRotation(p) && !outs.has(p.id)).map(p => p.id); }
  // Who a week's run and its automatic fills are for: the rotation less anyone the playoffs are done with (lane 7 part 13, the main
  // session, 2026-12-21: as Yahoo's "Lock eliminated teams", so nobody out takes a castaway a finalist could use). Whoever they hold
  // stays theirs. The rotation itself keeps them: the settings' suggestion counts the league's teams by it (teamsFor).
  static movers(state){ return WaiverLogic.rotation(state).filter(id => !MatchupLogic.isOut(state, id)); }
  // Why a seat makes no more moves (a claim, free agency, a trade of one for another), or null: knocked out, or out of the playoffs.
  // Read as the league stands. Whoever hasn't watched the week's episode never gets here (waiver-actor.ts: "Reveal episode 11 first",
  // the same for everyone), so the words tell nobody a result.
  static doneProblem(state, playerId){
    if(KnockoutLogic.isOut(state, playerId)) return 'You’re out of this game';
    return MatchupLogic.isOut(state, playerId) ? (AsYouGoLogic.kind(state) ? 'Out of the playoffs' : 'Out of the playoffs: no more pickups') : null;
  }
  // A window opens on its own after episode n of the league's own season: every episode, or every
  // `every`. Not when it would allow nothing (no swaps, and replacements don't wait for windows).
  static isWindowEpisode(state, n){
    const w = WaiverLogic.windows(state);
    if(w.schedule === 'manual' || !Number.isInteger(n)) return false;
    const end = endEpisode(state);
    if(end !== null && n >= end) return false;
    if(!(w.swaps > 0 || WaiverLogic.replaceRule(state) === 'windows')) return false;
    const start = startEpisode(state);
    if(start === null) return false; // waiting for its phase (step A3): no windows before it starts
    // Waivers that start with a phase (startsAt): none before it, and the schedule's windows counted after the one it opens with.
    const from = WaiverLogic.startsAt(state);
    if(from && (from.at === null || from.at > start)){
      const k = from.at === null ? 0 : n - from.at;
      return k >= 1 && (w.schedule === 'everyEpisode' || k % w.every === 0);
    }
    const k = n - start + 1;
    return k >= 1 && (w.schedule === 'everyEpisode' || k % w.every === 0);
  }
  /** A window with swaps opens after episode n (pre-v2's "add/drop week"). */
  static isAddDropEpisode(state, n){
    return WaiverLogic.isWindowEpisode(state, n) && WaiverLogic.windows(state).swaps > 0;
  }
  /** The next episode after `after` that opens a window on its own, or null (manual only, or none left). */
  static nextWindowEpisode(state, after, total){
    const last = total || Math.max(13, ...state.episodes.map(e => e.number));
    for(let n = after + 1; n < last; n++) if(WaiverLogic.isWindowEpisode(state, n)) return n;
    return null;
  }
  // A week from before v2 has no `window`: its add/drop flag was one, with one swap.
  static isWindow(period){ return !!period && (typeof period.window === 'boolean' ? period.window : !!period.addDrop); }
  static swapsAllowed(period){
    if(!WaiverLogic.isWindow(period)) return 0;
    return typeof period.swaps === 'number' ? period.swaps : (period.addDrop ? 1 : 0);
  }
  // A swap from the old live rounds after the same episode counts too (no periodId), so a league that
  // switched to waivers mid-window can't swap twice.
  static swapsMade(state, period, playerId){
    // Step 2.5: waivers every game day count a window's swaps across the week's days (each day's period of the same episode).
    const ids = period.day ? new Set(WaiverLogic.periods(state).filter(p => p.day && p.episode === period.episode).map(p => p.id)) : new Set([period.id]);
    // A drop on its own (step 2.4: IrLogic, `addedCastawayId` null) uses none.
    return ((state.midSeason && state.midSeason.log) || []).filter(tx => tx.type === 'trade' && tx.playerId === playerId && tx.addedCastawayId
      && (ids.has(tx.periodId) || (!tx.periodId && tx.episode === period.episode))).length;
  }
  /** Whether replacements happen in this week: its own say (a window the commissioner opened), else the rule. */
  static windowReplaces(state, period){
    if(WaiverLogic.isWindow(period) && typeof period.replace === 'boolean') return period.replace;
    const rule = WaiverLogic.replaceRule(state);
    return rule === 'always' || rule === 'whenShort' || (rule === 'windows' && WaiverLogic.isWindow(period));
  }
  /** The week's replacements fill spots (only when short, and not a window that replaces everyone out): the words say "Fill 2
   *  spots", not the oldest exits' names the claim pairs with (round e3m). */
  static fillsSpots(state, period){
    return WaiverLogic.replaceRule(state) === 'whenShort' && !(WaiverLogic.isWindow(period) && period.replace === true);
  }
  static swapsLeft(state, period, playerId){
    return period ? Math.max(0, WaiverLogic.swapsAllowed(period) - WaiverLogic.swapsMade(state, period, playerId)) : 0;
  }
  /** Every swap this window allows is made (pre-v2: "made this week's add/drop"). */
  static addDropUsed(state, period, playerId){
    const made = WaiverLogic.swapsMade(state, period, playerId);
    return made > 0 && made >= WaiverLogic.swapsAllowed(period);
  }

  // ---- Replacements ----
  // { count, lossIds, outIds }: how many castaways this player may replace in `period` (null: no week
  // running), the oldest `count` losses (lossIds, what's replaced first), and every loss a claim may
  // name (outIds). A loss is a castaway of theirs out of the game (not the winner), not yet replaced.
  //   always    -- every loss
  //   whenShort -- only once down to shortAt() still in, and only back up to one more than that
  //   windows   -- every loss, but only in a window
  //   never     -- none
  // A window the commissioner opened may say otherwise (period.replace, windowReplaces): on, every loss
  // can be replaced in it whatever the rule; off, none can. And nothing's owed while nobody is free to
  // come in (every castaway still in on a team: late in a season, the five left all drafted), so no
  // screen asks for a replacement nobody can make; { ..., nobodyFree: true } says that's why.
  // C4: whether someone gone home counts as replaced for `playerId`. Replacing someone marks them (replenishClaimed; formerOwnerId:
  // whoever replaced them last, who let them go). The mark is only its maker's (per holder): anyone still holding them is still
  // owed a replacement (two seats in a shared game, or C4's: someone in an exclusive draft another team took on as a shared
  // replacement). The user's rule (2026-11-06, the Decisions table's "A shared game's two holders"): every game is per holder,
  // except an exit a game had already played when the rule came in. A game made before it carries its cutover
  // (settings.perHolderFrom, written once by migration 0207: the first episode it hadn't played), and an exit before that episode
  // (or one with no episode to tell by) keeps the old rule, the mark counting for every holder, so no past loss is owed again,
  // whatever its game becomes later (its waivers saying where each move comes from, C4's, included). A game with no cutover (every
  // game made since, C4's among them) is per holder throughout. A mark naming nobody (a league from before formerOwnerId) counts
  // for everyone.
  static perHolderFrom(state){
    const from = state && state.settings && state.settings.perHolderFrom;
    return Number.isInteger(from) ? from : null;
  }
  /** Whether `c`'s exit is replaced per holder (WaiverLogic.perHolderFrom); with no `c`, whether every exit is. */
  static perHolder(state, c){
    const from = WaiverLogic.perHolderFrom(state);
    if(from == null) return true;
    const ep = c && c.exitEpisodeId ? (state.episodes || []).find(e => e.id === c.exitEpisodeId) : null;
    return !!ep && ep.number >= from;
  }
  static replacedFor(state, c, playerId){
    if(!c || !c.replenishClaimed) return false;
    return !(c.formerOwnerId && c.formerOwnerId !== playerId && WaiverLogic.perHolder(state, c));
  }
  /** The cutover a game made before the per-holder rule takes (migration 0207's, as data): the first episode it hasn't played, the
   *  latest with results plus one; at your own pace, the furthest any seat has played (a seat still catching up, its mark; any
   *  other, the latest with results), so nothing a seat has played changes. */
  static cutoverAt(state){
    const latest = SpoilerLogic.latestWithResults(state);
    if(!GhostLogic.ownPace(state)) return latest + 1;
    const marks = (state.players || []).map(p => {
      const lj = p.lateJoin;
      return lj && lj.catchingUp && Number.isInteger(lj.seenThrough) ? Math.min(lj.seenThrough, latest) : latest;
    });
    return Math.max(0, ...marks) + 1;
  }
  /** Someone who went home on a team and isn't replaced yet for whoever still holds them (WaiverLogic.replacedFor). */
  static lossOpen(state, c){
    const holders = ownerListOf(c);
    return holders.length > 0 && holders.some(id => !WaiverLogic.replacedFor(state, c, id));
  }
  // BACKLOG 380 (PLAYTEST-REPORT finding 19): the episode a game that's over ended with (its winner's crowning, or its span's last),
  // else null while it runs. No waiver week opens after it, one opened on it is called off, and nobody's owed a replacement.
  static endedAt(state){
    if(!gameOver(state)) return null;
    const fin = seasonEnded(state) ? finaleEpisodeOf(state) : null;
    const at = [fin && fin.number, lastEpisode(state)].filter(n => Number.isInteger(n));
    return at.length ? Math.min(...at) : lastCompletedEpisode(state);
  }
  static replacementsOwed(state, playerId, period){
    const none = { count: 0, lossIds: [], outIds: [] };
    let rule = WaiverLogic.replaceRule(state);
    const own = WaiverLogic.isWindow(period) && typeof period.replace === 'boolean' ? period.replace : null;
    if(own === false) return none;
    // On: everyone who's out, in this window, whatever the rule (only when short included: the one-off
    // "replace everyone" window, e.g. after the merge).
    if(own === true) rule = 'always';
    if(rule === 'never' || MidSeasonLogic.seasonOver(state) || gameOver(state)) return none;
    if(!inLeagueRotation(Core.getPlayer(state, playerId))) return none;
    if(rule === 'windows' && !WaiverLogic.isWindow(period)) return none;
    const losses = state.castaways
      // BACKLOG 71: a loss is someone knocked out, never one of the format's endgame exits (a finalist reached the end).
      .filter(c => ownerListOf(c).includes(playerId) && c.status === 'eliminated' && !WaiverLogic.replacedFor(state, c, playerId) && !isWinnerExit(state, c.exitMethod) && !(formatOf(state).endgameExitMethods || []).includes(c.exitMethod))
      .sort((a,b) => (a.placementOrder || 0) - (b.placementOrder || 0))
      .map(c => c.id);
    let count = losses.length;
    if(rule === 'whenShort'){
      const inGame = MidSeasonLogic.inGameCount(state, playerId);
      const at = WaiverLogic.shortAt(state);
      count = Math.min(losses.length, inGame <= at ? at + 1 - inGame : 0);
    }
    if(count && !MidSeasonLogic.availableFor(state, playerId, 'replace').length) return { ...none, nobodyFree: true };
    return { count, lossIds: losses.slice(0, count), outIds: count ? losses : [] };
  }
  /** Whether `playerId` could still use a swap in `period`: swaps left, someone of theirs still in to drop, and a free agent to bring in. */
  static couldSwap(state, period, playerId){
    if(!(WaiverLogic.swapsLeft(state, period, playerId) > 0)) return false;
    if(!inLeagueRotation(Core.getPlayer(state, playerId))) return false;
    // Step 2.4: an open spot (someone on IR) takes an add with no drop.
    if(!state.castaways.some(c => c.status === 'active' && ownerListOf(c).includes(playerId)) && !IrLogic.openSpots(state, playerId)) return false;
    if(IrLogic.addProblem(state, playerId)) return false;
    return MidSeasonLogic.availableFor(state, playerId, 'swap').length > 0;
  }
  // At your own pace with exclusive teams, a week has no airtime of its own to wait for (the server's syncPaced runs it on the copy at
  // everyone's episode): it runs before its time once everyone owed a replacement has a claim in. BACKLOG 83 (the user's decision,
  // 2026-11-14): only when nobody could still use a swap, either (everyone who could has a claim in), so own pace never costs
  // someone a swap because of someone else's timing; otherwise the week waits for its set time. A held week (an Undo) never does.
  static runsEarly(state, period){
    if(!period || period.phase !== 'open' || period.hold) return false;
    const people = state.players.filter(p => !p.automated && !p.disabled && !WaiverLogic.doneProblem(state, p.id));
    const inn = new Set(period.claimsIn || []);
    const owed = people.filter(p => WaiverLogic.replacementsOwed(state, p.id, period).count > 0);
    if(!owed.length || !owed.every(p => inn.has(p.id))) return false;
    return people.every(p => inn.has(p.id) || !WaiverLogic.couldSwap(state, period, p.id));
  }
  /** replacementsOwed in the week running now (pre-v2's "pickups owed"). */
  static pickupsOwed(state, playerId){
    return WaiverLogic.replacementsOwed(state, playerId, WaiverLogic.current(state));
  }
  /** Pre-v2 pickup lists: up to 3 ranked; owed more than one, two spare beyond what's owed. */
  static maxPickupClaims(owed){ return owed > 0 ? owed + 2 : 0; }

  // ---- The clock ----
  // processAt: waiverProcessHours before the next episode airs (or, results having come late, halfway
  // between opening and airtime); closesAt: when it airs. With no air time to go by (no schedule, a
  // catch-up league, or it already aired): processAt is waiverProcessHours after opening, and closesAt
  // is null -- free agency then runs until the next episode's results arrive.
  // BACKLOG 58 (the user's decision, 2026-11-14): a window opened by hand (period.byHandAt: when whoever runs the game opened it,
  // made the week a window, or opened it again) always leaves time to claim: about half the time left before the next episode, and
  // at least MIN_CLAIM_HOURS (never past the episode's airtime, when the week closes anyway), so it can't run before anyone has seen
  // it. A week the clock opened keeps its own time. A window opened by hand before byHandAt was kept goes by when it opened.
  static byHandAt(period){
    if(period.byHandAt) return Date.parse(period.byHandAt);
    return period.openedBy === 'commissioner' && WaiverLogic.isWindow(period) ? Date.parse(period.openedAt) : NaN;
  }
  static schedule(state, period){
    const H = WaiverLogic.processHours(state) * HOUR_MS;
    const MIN = WaiverLogic.MIN_CLAIM_HOURS * HOUR_MS;
    const opened = Date.parse(period.openedAt);
    const hand = WaiverLogic.byHandAt(period);
    // Step 2.5: a game day's period (period.day) processes `hours` before the day's first game (halfway there, opened later) and
    // closes when its last game starts; a day whose games are gone (moved, called off) closes at its end.
    if(period.day){
      const d = WaiverLogic.gameDays(state).find(x => x.until === period.day);
      if(!d) return { processAt: new Date(Math.min(Date.parse(period.day), opened + H)).toISOString(), closesAt: period.day };
      const at = d.first - H >= opened ? d.first - H : opened + Math.max(0, d.first - opened) / 2;
      return { processAt: new Date(at).toISOString(), closesAt: new Date(Math.max(d.last, at)).toISOString() };
    }
    const next = state.episodes.find(e => e.number === period.episode + 1);
    const airs = next && next.airsAt ? Date.parse(next.airsAt) : NaN;
    if(Number.isFinite(airs) && airs > opened){
      let at = airs - H >= opened ? airs - H : opened + (airs - opened) / 2;
      if(Number.isFinite(hand) && airs > hand) at = Math.max(at, Math.min(airs, hand + Math.max((airs - hand) / 2, MIN)));
      // Step 2.5: a lineup locking at each game takes free agents until the week's last game starts (each one's lock its own game's:
      // freeAgencyMove), not only until its first.
      const last = ActiveRosterLogic.eachGame(state, next) ? ActiveRosterLogic.lastStartOf(next) : null;
      return { processAt: new Date(at).toISOString(), closesAt: new Date(last !== null && last > airs ? last : airs).toISOString() };
    }
    return { processAt: new Date(Math.max(opened + H, Number.isFinite(hand) ? hand + MIN : -Infinity)).toISOString(), closesAt: null };
  }
  // Air times are stamped fresh on every read and write, so the running week's times follow them.
  static refresh(state){
    const p = WaiverLogic.current(state);
    if(!p) return;
    const s = WaiverLogic.schedule(state, p);
    if(p.phase === 'open') p.processAt = s.processAt;
    p.closesAt = s.closesAt;
  }
  // ---- Every game day (step 2.5, docs/PLAN-sports-ready.md; BACKLOG 219: the NBA's, NHL's and MLB's, as Yahoo's daily waivers) ----
  // The spec's waivers.daily, on a lineup that locks at each game (each holding at its own game, the rest of that day: Yahoo's "Daily -
  // Today") and a window every episode: a period each day the game's episodes have games, one after another. It opens when the day
  // before's last game starts (or as soon as the draft's done), its claims clear `hours` before the day's first game (the morning,
  // for an evening's games), and free agents come in until its last game starts, someone whose game has started that day locked
  // either way (freeAgencyMove). Its episode is the one before its day's (a move made in it counts from the day's episode on, game by
  // game: a lineup that locks at each game counts each game for whoever was in it when it started), so the window's swaps are the
  // week's, across its days (swapsMade). The days come from the episodes' games as the server stamps them (ep.gameStarts, its `until`
  // each game's day's end in the East): a copy without them (own pace, no schedule) has none, and its waivers run by the episode.
  static daily(state){
    if(!WaiverLogic.supported(state) || !WaiverLogic.waivers(state).daily || gameOf(state).closes !== 'game') return false;
    return WaiverLogic.windows(state).schedule === 'everyEpisode' && WaiverLogic.gameDays(state).length > 0;
  }
  // The game's days in play, in order: { until (the day's end, ISO: its key), first, last (its first and last games' starts, ms),
  // episode }.
  // A game at your own pace with exclusive teams runs its waivers on the league as it stood at the episode everyone has reached
  // (server waivers.js pacedCopy, and the explorer's runtime-waivers.cjs, both through here): the spoiler view at `n`, with no game day
  // after the week following it (docs/PLAN-sports-ready.md step 2.6), so a daily game's periods are for the days of a week everyone
  // can still play, never one past it. Never the league itself (a copy, so the stamped days are only taken off it).
  static pacedView(state, n){
    const v = SpoilerLogic.viewThrough(state, n);
    const copy = v === state ? JSON.parse(JSON.stringify(state)) : v;
    (copy.episodes || []).forEach(ep => { if(ep.number > n + 1){ delete ep.gameStarts; delete ep.holdingGames; } });
    return copy;
  }
  // Whether a game's waivers have a window every episode (a sports season game's: step 2.5): at its own pace with exclusive teams,
  // each episode everyone has reached is a waiver moment (step 2.6), as a loss is in Outlast.
  static windowEvery(state){
    const w = WaiverLogic.windows(state);
    return w.schedule === 'everyEpisode' && w.swaps > 0;
  }
  static gameDays(state){
    const days = new Map();
    for(const ep of state.episodes || []){
      if(!inPlay(state, ep.number) || !ActiveRosterLogic.eachGame(state, ep)) continue;
      for(const g of Object.values(ep.gameStarts)){
        const t = Date.parse(g && g.at);
        if(!Number.isFinite(t) || !g.until) continue;
        const d = days.get(g.until);
        if(!d) days.set(g.until, { until: g.until, first: t, last: t, episode: ep.number });
        else { d.first = Math.min(d.first, t); d.last = Math.max(d.last, t); d.episode = Math.min(d.episode, ep.number); }
      }
    }
    return [...days.values()].sort((a, b) => a.first - b.first);
  }
  // The game day a period opened at `now` is for: the first whose last game hasn't started.
  static nextGameDay(state, now){
    return WaiverLogic.gameDays(state).find(d => d.last > now) || null;
  }
  static dueDaily(state, now){
    const cur = WaiverLogic.current(state);
    if(cur){
      if(!WaiverLogic.enabled(state)) return 'close';
      // BACKLOG 380: a game that's over plays no more days: its period still open is called off, one processed closes.
      if(gameOver(state)) return cur.phase === 'open' ? 'cancel' : 'close';
      const { processAt, closesAt } = WaiverLogic.schedule(state, cur);
      const closing = !!closesAt && now >= Date.parse(closesAt);
      if(cur.phase === 'open') return closing || (!cur.hold && now >= Date.parse(processAt)) ? 'process' : null;
      return closing ? 'close' : null;
    }
    if(!WaiverLogic.enabled(state) || MidSeasonLogic.seasonOver(state) || gameOver(state)) return null;
    const turn = DraftLogic.currentTurn(state);
    if(!turn || !turn.isComplete) return null;
    const day = WaiverLogic.nextGameDay(state, now);
    if(!day) return null;
    const ps = WaiverLogic.periods(state);
    const prev = ps[ps.length - 1];
    return prev && prev.day === day.until ? null : 'open';
  }
  /** The step waiting at `now`: 'open' | 'process' | 'close' | 'cancel' | null. */
  static due(state, now){
    // An archived game (settings.archivedAt, step 10 part 2b) stands still: nothing runs.
    if(state.settings && state.settings.archivedAt) return null;
    // A show's game has no weeks at all: its turns settle, and whoever forgot is filled in for (AsYouGoLogic).
    if(AsYouGoLogic.kind(state)) return AsYouGoLogic.due(state, now);
    // Step 2.5: waivers every game day.
    if(WaiverLogic.daily(state)) return WaiverLogic.dueDaily(state, now);
    const cur = WaiverLogic.current(state);
    const last = lastCompletedEpisode(state);
    if(cur){
      if(!WaiverLogic.enabled(state)) return 'close';
      // BACKLOG 380: a week on the episode the game ended with (or after it) has nothing left to play for: called off while open (the
      // week the finale's exits opened: "Replace Carter, Eric and Linnea"), closed once processed.
      const ended = WaiverLogic.endedAt(state);
      if(ended !== null && cur.episode >= ended) return cur.phase === 'open' ? 'cancel' : 'close';
      // A later episode's results are in: this week is over, whatever the clock says.
      const later = last !== null && last > cur.episode;
      const { closesAt } = WaiverLogic.schedule(state, cur);
      const closing = later || (!!closesAt && now >= Date.parse(closesAt));
      if(cur.phase === 'open'){
        const ep = state.episodes.find(e => e.number === cur.episode);
        if(!later && !EpisodeLogic.hasResults(ep)) return 'cancel';
        const { processAt } = WaiverLogic.schedule(state, cur);
        return closing || (!cur.hold && now >= Date.parse(processAt)) ? 'process' : null;
      }
      return closing ? 'close' : null;
    }
    if(!WaiverLogic.enabled(state) || last === null || MidSeasonLogic.seasonOver(state) || gameOver(state)) return null;
    // A game over a span opens no week after its last episode: nothing's left to play (A11 part 1: nor after a race won or one
    // left).
    const end = lastEpisode(state);
    if(end !== null && last >= end) return null;
    const ps = WaiverLogic.periods(state);
    const prev = ps[ps.length - 1];
    if(prev && prev.episode >= last) return null;
    // Waivers that start with a phase: nothing before it, then the window they start with (startsAt).
    if(WaiverLogic.waiting(state, last)) return null;
    if(WaiverLogic.opensAtStart(state, last)) return 'open';
    // Replacements that don't wait for windows: every week, owed or not (a week that only opened when
    // someone lost a castaway would say someone had). Otherwise only the scheduled windows open.
    if(!WaiverLogic.weekly(state) && !WaiverLogic.isWindowEpisode(state, last)) return null;
    return 'open';
  }
  // opts: { window, swaps, by: 'commissioner' } -- Open a waiver window (openWindow) opening one itself.
  static open(state, now, opts){
    const o = opts || {};
    // Step 2.5: a game day's period (dueDaily): for its day, its episode the one before the day's.
    const day = WaiverLogic.daily(state) ? WaiverLogic.nextGameDay(state, now) : null;
    const n = day ? day.episode - 1 : lastCompletedEpisode(state);
    if(!state.midSeason.waivers) state.midSeason.waivers = { periods: [] };
    // The window waivers start with (startsAt), when the clock opens it.
    const starts = !day && !o.window && WaiverLogic.opensAtStart(state, n);
    const window = !!o.window || !!day || starts || WaiverLogic.isWindowEpisode(state, n);
    const swaps = window ? (Number.isInteger(o.swaps) ? o.swaps : WaiverLogic.windows(state).swaps) : 0;
    const p = {
      id: Core.uid('wv'), episode: n, openedAt: new Date(now).toISOString(), processAt: null, closesAt: null,
      // addDrop: whether it allows swaps, for one release (pre-v2 readers); `window`/`swaps` are the truth.
      phase: 'open', window, swaps, addDrop: swaps > 0, claimsIn: [], run: null, autoFills: []
    };
    if(day) p.day = day.until;
    if(o.by === 'commissioner') p.openedBy = 'commissioner';
    if(window && typeof o.replace === 'boolean') p.replace = o.replace;
    // It replaces everyone who's out, whatever the rule; `starts` names the phase it starts with.
    if(starts){
      p.replace = true;
      const from = WaiverLogic.startsAt(state);
      p.starts = from.phase || `episode ${from.at}`;
    }
    Object.assign(p, WaiverLogic.schedule(state, p));
    state.midSeason.waivers.periods.push(p);
    return p;
  }
  // The results that opened it were taken back (entered by mistake): the week never happened.
  static cancel(state){
    const p = WaiverLogic.current(state);
    if(!p || p.phase !== 'open') return null;
    state.midSeason.waivers.periods = WaiverLogic.periods(state).filter(x => x !== p);
    return p;
  }
  static setClaimsIn(state, period, playerIds){ period.claimsIn = [...playerIds]; }

  // ---- Commissioner: Open a waiver window ----
  // `swaps` (0 .. roster size, "Whole team") each player may make. The week already open for the latest
  // episode becomes a window (or changes its swaps); with none open, one opens now on the normal clock.
  // `swaps: null` turns the open week's window off: it goes on as a plain week if replacements run
  // weekly, else it's over (closed on the spot, `turnedOff`, so the schedule doesn't open it again; whoever runs the game can).
  // Never once the week has processed. { period, closed? } or { error }. The server trims claims that no
  // longer fit (waivers.js openWindow).
  // opts.replace (the sheet's "Replace castaways who are out"): true or false is this window's own say
  // on replacements (replacementsOwed); left out, the league's rule decides. A window that would allow
  // nothing -- no swaps, replacements off -- is refused.
  static openWindow(state, swaps, now, opts){
    if(!WaiverLogic.supported(state)) return { error: 'This league doesn’t use waivers' };
    if(AsYouGoLogic.kind(state)) return { error: 'There’s nothing to open here: everybody picks someone new as they go' };
    // BACKLOG 71: nothing's left to play once the game's over (a window still open can be turned off).
    if(swaps !== null && gameOver(state)) return { error: 'This game is over' };
    const R = rosterSize(state);
    if(swaps !== null && !(Number.isInteger(swaps) && swaps >= 0 && swaps <= R)) return { error: `Choose 0 to ${R} add/drops` };
    const replace = opts && typeof opts.replace === 'boolean' ? opts.replace : undefined;
    if(swaps === 0 && replace === false) return { error: 'Allow replacements or add/drops: this window has nothing to claim' };
    const cur = WaiverLogic.current(state);
    const done = 'This episode’s waivers have processed: open a window after the next episode';
    if(cur && cur.phase !== 'open') return { error: done };
    const at = new Date(now === undefined ? Date.now() : now).toISOString();
    if(cur){
      if(swaps === null){
        if(!WaiverLogic.isWindow(cur)) return { error: 'There’s no waiver window to turn off' };
        Object.assign(cur, { window: false, swaps: 0, addDrop: false, openedBy: 'commissioner' });
        delete cur.replace;
        delete cur.byHandAt;
        if(!WaiverLogic.weekly(state)){
          cur.phase = 'closed';
          cur.turnedOff = true;
          return { period: cur, closed: true };
        }
        return { period: cur };
      }
      // A week becoming a window now (BACKLOG 58): its time to claim counts from here. A window changed keeps its own.
      if(!WaiverLogic.isWindow(cur)) cur.byHandAt = at;
      Object.assign(cur, { window: true, swaps, addDrop: swaps > 0, openedBy: 'commissioner' });
      if(replace === undefined) delete cur.replace;
      else cur.replace = replace;
      delete cur.turnedOff;
      Object.assign(cur, WaiverLogic.schedule(state, cur));
      return { period: cur };
    }
    if(swaps === null) return { error: 'There’s no waiver window to turn off' };
    const last = lastCompletedEpisode(state);
    if(last === null) return { error: 'Open a waiver window once an episode has results' };
    if(MidSeasonLogic.seasonOver(state)) return { error: 'The season is over' };
    const ps = WaiverLogic.periods(state);
    const prev = ps[ps.length - 1];
    // Designs needed item 32 (the user's decision, 2026-11-14): a window turned off can be opened again, for the same episode: the
    // week it closed opens again as a window, its claims gone with it (the server dropped them), its time to claim from now.
    if(prev && prev.turnedOff && prev.phase === 'closed' && prev.episode === last){
      Object.assign(prev, { phase: 'open', window: true, swaps, addDrop: swaps > 0, openedBy: 'commissioner', byHandAt: at, claimsIn: [], run: null, autoFills: [] });
      delete prev.turnedOff;
      delete prev.hold;
      if(replace === undefined) delete prev.replace;
      else prev.replace = replace;
      Object.assign(prev, WaiverLogic.schedule(state, prev));
      return { period: prev, reopened: true };
    }
    if(prev && prev.episode >= last) return { error: done };
    const p = WaiverLogic.open(state, Date.parse(at), { window: true, swaps, replace, by: 'commissioner' });
    p.byHandAt = p.openedAt;
    Object.assign(p, WaiverLogic.schedule(state, p));
    return { period: p };
  }

  // ---- Claims ----
  // One player's claim as ranked pairs, without checking them. The v2 shape is { pairs: [{ addId,
  // dropId }] }; the pre-v2 one, { pickupIds, dropId, addIds } (any of those keys, and no pairs), becomes
  // each pickup paired with every loss it could replace (oldest first, so rounds take them in the old
  // order), then the add/drop's adds paired with its drop. A stored row carries both: pairs win.
  static pairsOf(state, period, playerId, input){
    const i = input || {};
    const legacy = !(Array.isArray(i.pairs) && i.pairs.length) && ['pickupIds', 'dropId', 'addIds'].some(k => hasKey(i, k));
    if(!legacy){
      const seen = new Set(), pairs = [];
      // Step 2.4: in a game with IR, a pair may drop nobody (dropId null): an add into an open spot.
      const open = IrLogic.on(state);
      (Array.isArray(i.pairs) ? i.pairs : []).forEach(x => {
        const dropId = x && isId(x.dropId) ? x.dropId : open && x && x.dropId === null ? null : undefined;
        if(!x || !isId(x.addId) || dropId === undefined || seen.has(x.addId + '|' + dropId)) return;
        seen.add(x.addId + '|' + dropId);
        pairs.push({ addId: x.addId, dropId });
      });
      return { pairs, legacy: false };
    }
    const pickupIds = uniqIds(i.pickupIds), addIds = uniqIds(i.addIds);
    const dropId = isId(i.dropId) ? i.dropId : null;
    const outIds = WaiverLogic.replacementsOwed(state, playerId, period).outIds;
    const pairs = [];
    pickupIds.forEach(a => outIds.forEach(d => pairs.push({ addId: a, dropId: d })));
    if(dropId) addIds.filter(a => !pairs.some(x => x.addId === a && x.dropId === dropId)).forEach(a => pairs.push({ addId: a, dropId }));
    return { pairs, legacy: true, pickupIds, dropId, addIds };
  }
  // Why one pair can't be claimed this week, or null. owed/swapsLeft: the player's, passed in.
  static pairProblem(state, period, playerId, pair, owed, swapsLeft, prices){
    // Step 2.4: someone healthy on IR blocks a seat's adds (IrLogic.addProblem); a pair dropping nobody fills an open spot, as a
    // swap counts (its window's swaps).
    const blocked = IrLogic.addProblem(state, playerId);
    if(blocked) return blocked;
    if(pair.dropId === null){
      if(!IrLogic.openSpots(state, playerId)) return 'Your roster is full: drop someone';
      if(!WaiverLogic.swapsAllowed(period)) return 'No add/drops this week';
      if(!swapsLeft) return 'You’ve used this window’s add/drops';
      return MidSeasonLogic.isAvailableFor(state, pair.addId, playerId, 'swap') ? null : 'Claim free agents only';
    }
    const drop = Core.getCastaway(state, pair.dropId);
    if(!drop || !ownerListOf(drop).includes(playerId)) return 'Drop someone on your team';
    if(drop.status === 'active'){
      if(!WaiverLogic.swapsAllowed(period)) return 'No add/drops this week';
      if(!swapsLeft) return 'You’ve used this window’s add/drops';
    } else {
      if(!owed.count) return 'You can’t replace anyone this week';
      if(!owed.outIds.includes(drop.id)) return `${drop.name} can’t be replaced`;
    }
    // C4: whom it brings in is held as its kind of move says (a replacement's, a swap's).
    if(!MidSeasonLogic.isAvailableFor(state, pair.addId, playerId, drop.status === 'active' ? 'swap' : 'replace')) return 'Claim free agents only';
    // Cast properties (chunk 4, decided item 2): a replacement keeps what the team needs, while someone else free would.
    const needs = CompositionLogic.moveProblem(state, playerId, pair.dropId, pair.addId);
    if(needs) return needs;
    // A10 part 3b: within a salary cap at today's prices, or no further over (`prices`: read once a claim).
    return BudgetLogic.moveProblem(state, playerId, pair.dropId, pair.addId, prices);
  }
  // The stored claim: its pairs, and the pre-v2 view of them for one release (what GET /waivers gives the
  // phase-2 screens): the replacements' adds, and the first swap's drop and its adds.
  static claimOf(state, pairs){
    const out = id => { const c = Core.getCastaway(state, id); return !!c && c.status !== 'active'; };
    const swaps = pairs.filter(x => !out(x.dropId));
    // Step 2.4: the first swap that drops someone (an add into an open spot drops nobody).
    const first = swaps.find(x => x.dropId) || swaps[0];
    const dropId = first ? first.dropId : null;
    return {
      pairs,
      pickupIds: uniqIds(pairs.filter(x => out(x.dropId)).map(x => x.addId)),
      dropId,
      addIds: swaps.filter(x => x.dropId === dropId).map(x => x.addId),
    };
  }
  // Normalizes one player's claim against the league as it stands: { claim } or { error }. Each pair must
  // drop someone of theirs -- out of the game and replaceable this week, or still in with a swap left --
  // and add a free agent. Up to owed + swaps left + 2 different adds (two spare). An empty claim is
  // valid; the server deletes the row then.
  static checkClaim(state, period, playerId, input){
    if(!period || period.phase !== 'open') return { error: 'Claims are closed for this week' };
    if(!inLeagueRotation(Core.getPlayer(state, playerId))) return { error: 'Not in this league’s waivers' };
    const done = WaiverLogic.doneProblem(state, playerId);
    if(done) return { error: done };
    const parsed = WaiverLogic.pairsOf(state, period, playerId, input);
    const owed = WaiverLogic.replacementsOwed(state, playerId, period);
    const swapsLeft = WaiverLogic.swapsLeft(state, period, playerId);
    // A10 part 3b: a salary cap's prices, read once a claim (part 3c: a stock market's too).
    const prices = BudgetLogic.priced(state) ? PriceLogic.prices(state) : undefined;
    if(parsed.legacy){
      // The pre-v2 shape keeps its own limits: a pickup list, and one add/drop of up to 3 adds.
      if(parsed.pickupIds.length){
        if(!owed.count) return { error: 'You can’t replace anyone this week' };
        const max = WaiverLogic.maxPickupClaims(owed.count);
        if(parsed.pickupIds.length > max) return { error: `Claim up to ${max}` };
      }
      if(parsed.dropId || parsed.addIds.length){
        if(!WaiverLogic.swapsAllowed(period)) return { error: 'No add/drops this week' };
        if(!swapsLeft) return { error: 'You’ve used this window’s add/drops' };
        if(!parsed.dropId) return { error: 'Choose who to drop' };
        if(!parsed.addIds.length) return { error: 'Choose who to add' };
        if(parsed.addIds.length > 3) return { error: 'Claim up to 3' };
      }
    } else if(parsed.pairs.length > MAX_CLAIM_PAIRS) return { error: `Claim up to ${MAX_CLAIM_PAIRS} pairs` };
    for(const x of parsed.pairs){
      const why = WaiverLogic.pairProblem(state, period, playerId, x, owed, swapsLeft, prices);
      if(why) return { error: why };
    }
    if(!parsed.legacy){
      const max = owed.count + swapsLeft + 2;
      if(new Set(parsed.pairs.map(x => x.addId)).size > max) return { error: `Claim up to ${max}` };
    }
    return { claim: WaiverLogic.claimOf(state, parsed.pairs) };
  }
  // ---- Claims by spot (PLAN-waivers-v2.md "2A") ----
  // What a person ranks is one spot at a time: "replacing Patt: Sharonda, then Rob"; "swap: Maggie for
  // Lewis, then Kilby for Mike". As pairs, in the order processing tries them: each replacement's group
  // (oldest loss first), then the swaps, each group in its own order. A pair whose drop is out of the
  // game is a replacement; any other, a swap.
  static groupPairs(state, period, playerId, pairs){
    const outIds = WaiverLogic.replacementsOwed(state, playerId, period).outIds;
    const isOut = id => { const c = Core.getCastaway(state, id); return !!c && c.status !== 'active'; };
    const reps = pairs.filter(x => isOut(x.dropId));
    const rank = id => { const i = outIds.indexOf(id); return i < 0 ? outIds.length : i; };
    const drops = [...new Set(reps.map(x => x.dropId))].sort((a, b) => rank(a) - rank(b));
    return [...drops.flatMap(d => reps.filter(x => x.dropId === d)), ...pairs.filter(x => !isOut(x.dropId))];
  }
  // One spot's choices set (an empty list clears it): every pair dropping `dropId` goes, and its adds,
  // in order, take their place -- a swap's where its first pair was, else after the other swaps.
  // Used by the claim screen and by the commissioner's Claim for, which can't see the rest of the claim.
  static setSpot(state, period, playerId, pairs, dropId, addIds){
    const fresh = uniqIds(addIds).map(addId => ({ addId, dropId }));
    const at = pairs.findIndex(x => x.dropId === dropId);
    const rest = pairs.filter(x => x.dropId !== dropId);
    const i = at < 0 ? rest.length : at; // nothing before the first of them dropped `dropId`
    return WaiverLogic.groupPairs(state, period, playerId, [...rest.slice(0, i), ...fresh, ...rest.slice(i)]);
  }
  static isEmptyClaim(claim){
    return !claim || !((claim.pairs || []).length || (claim.pickupIds || []).length || claim.dropId || (claim.addIds || []).length);
  }
  // A saved claim after the week changed under it (a window turned off, fewer swaps): the pairs that
  // still fit, in order, and how many went. Used by the server when the commissioner changes a window.
  static trimClaim(state, period, playerId, claim){
    const { pairs } = WaiverLogic.pairsOf(state, period, playerId, claim);
    const owed = WaiverLogic.replacementsOwed(state, playerId, period);
    const swapsLeft = WaiverLogic.swapsLeft(state, period, playerId);
    const max = owed.count + swapsLeft + 2;
    const adds = new Set();
    const prices = BudgetLogic.priced(state) ? PriceLogic.prices(state) : undefined;
    const keep = pairs.filter(x => {
      if(WaiverLogic.pairProblem(state, period, playerId, x, owed, swapsLeft, prices)) return false;
      if(!adds.has(x.addId) && adds.size >= max) return false;
      adds.add(x.addId);
      return true;
    });
    return { claim: WaiverLogic.claimOf(state, keep), removed: pairs.length - keep.length };
  }

  // ---- Processing ----
  // Runs every claim at once. claimsByPlayer: { playerId: claim } in either shape (pairsOf); a player
  // with no row has no claim. One waiver order, frozen at the start, and no priority for replacements:
  // in ROUNDS, each player in order gets their first pair that can still go through, then everyone's
  // next, until nobody has one. A pair can't go through when its add was taken (or isn't free), its
  // drop already went, or the week's limit for its kind is used (replacements owed; swaps left).
  // Exclusive: someone dropped in the run waits for free agency. Rolling waivers: everyone with a
  // successful claim goes to the back once, in their order. Returns the run (also stored on the week),
  // or null when there's no open week.
  static process(state, claimsByPlayer, opts){
    const p = WaiverLogic.current(state);
    if(!p || p.phase !== 'open') return null;
    const at = new Date((opts && opts.now) || Date.now()).toISOString();
    const meta = { via: 'waivers', periodId: p.id, episode: p.episode, at };
    const orderBefore = MidSeasonLogic.order(state, WaiverLogic.movers(state));
    // C4: each kind of move holds as the waivers say (MidSeasonLogic.ownOf).
    const moveOf = kind => (kind === 'pickup' ? 'replace' : 'swap');
    const sharedFor = { pickup: MidSeasonLogic.isShared(state, 'replace'), addDrop: MidSeasonLogic.isShared(state, 'swap') };
    const results = [];
    const movers = new Set();
    const firstTaker = {};
    const justDropped = new Set();
    // A pair's kind is fixed for the run: nobody's status changes in it.
    const isOut = id => { const c = Core.getCastaway(state, id); return !!c && c.status !== 'active'; };
    const kindOf = x => (isOut(x.dropId) ? 'pickup' : 'addDrop');
    // A10 part 3b: a salary cap's prices, read once (nothing's results change in a run). Part 3c: a stock market's, each move
    // recording what it sold and bought at; a pass for want of cash says so ('cash').
    const prices = BudgetLogic.priced(state) ? PriceLogic.prices(state) : null;
    const market = MarketLogic.on(state);
    const run = {};
    orderBefore.forEach(pid => {
      const c = claimsByPlayer && claimsByPlayer[pid];
      const repLeft = WaiverLogic.replacementsOwed(state, pid, p).count;
      const swapLeft = WaiverLogic.swapsLeft(state, p, pid);
      run[pid] = { claimed: !!c, pairs: c ? WaiverLogic.pairsOf(state, p, pid, c).pairs : [], done: new Set(), why: {}, told: new Set(), mine: new Set(), repLeft, swapLeft, couldSwap: swapLeft > 0, swapped: 0 };
    });
    // null when the pair can go through now; { silent } when it's simply not needed any more (its drop
    // went, or its kind's limit is used); else why not, as a WaiverPass.
    const blocked = (pid, x) => {
      const r = run[pid];
      // Step 2.4: an add into an open spot, while the seat still has one (a swap's limit).
      if(x.dropId === null){
        if(r.swapLeft <= 0 || IrLogic.openSpots(state, pid) < 1) return { silent: true };
      } else {
        const drop = Core.getCastaway(state, x.dropId);
        if(!drop || !ownerListOf(drop).includes(pid)) return { silent: true };
        if(drop.status !== 'active' ? r.repLeft <= 0 : r.swapLeft <= 0) return { silent: true };
      }
      const kind = kindOf(x);
      if((sharedFor[kind] || !justDropped.has(x.addId)) && MidSeasonLogic.isAvailableFor(state, x.addId, pid, moveOf(kind))){
        return prices && BudgetLogic.moveProblem(state, pid, x.dropId, x.addId, prices) ? { castawayId: x.addId, reason: market ? 'cash' : 'cap' } : null;
      }
      if(r.mine.has(x.addId)) return { castawayId: x.addId, reason: 'yours' };
      if(firstTaker[x.addId]) return { castawayId: x.addId, reason: 'ahead', byPlayerId: firstTaker[x.addId] };
      return { castawayId: x.addId, reason: 'gone' };
    };
    for(let round = 1; round <= 500; round++){
      let moved = false;
      orderBefore.forEach(pid => {
        const r = run[pid];
        for(let i = 0; i < r.pairs.length; i++){
          if(r.done.has(i)) continue;
          const x = r.pairs[i];
          const why = blocked(pid, x);
          if(why){ if(!why.silent) r.why[i] = why; continue; }
          const kind = kindOf(x);
          const m = market ? { ...meta, ...MarketLogic.terms(state, x.dropId, x.addId, prices) } : meta;
          const tx = kind === 'pickup'
            ? MidSeasonLogic.applyPickup(state, pid, x.addId, x.dropId, m)
            : x.dropId === null ? MidSeasonLogic.applyAdd(state, pid, x.addId, m)
            : MidSeasonLogic.applyAddDrop(state, pid, x.dropId, x.addId, m);
          r.done.add(i);
          // Why the ones ranked above it for the same drop didn't go (each told once), and which choice
          // it was among that drop's adds.
          const passed = [];
          const above = new Set();
          for(let j = 0; j < i; j++){
            if(r.pairs[j].dropId !== x.dropId) continue;
            if(r.pairs[j].addId !== x.addId) above.add(r.pairs[j].addId);
            if(r.why[j] && !r.told.has(j)){ passed.push(r.why[j]); r.told.add(j); }
          }
          results.push({ playerId: pid, kind, outcome: 'got', castawayId: x.addId, droppedCastawayId: x.dropId, choice: above.size + 1, round, passed, txId: tx.id });
          if(!firstTaker[x.addId]) firstTaker[x.addId] = pid;
          r.mine.add(x.addId);
          if(kind === 'pickup') r.repLeft--;
          else { r.swapLeft--; r.swapped++; if(x.dropId) justDropped.add(x.dropId); }
          movers.add(pid);
          moved = true;
          break;
        }
      });
      if(!moved) break;
    }
    // What didn't happen, and why: a row per replacement still owed, and one for a window's swap not made.
    orderBefore.forEach(pid => {
      const r = run[pid];
      const untold = kind => {
        const seen = new Set();
        return r.pairs.map((x, i) => [x, i])
          .filter(([x, i]) => r.why[i] && !r.told.has(i) && kindOf(x) === kind)
          .map(([, i]) => r.why[i])
          .filter(w => !seen.has(w.castawayId) && seen.add(w.castawayId));
      };
      const reps = r.pairs.some(x => kindOf(x) === 'pickup');
      for(let k = 0; k < r.repLeft; k++){
        results.push({ playerId: pid, kind: 'pickup', outcome: r.claimed && reps ? 'missed' : 'noClaim', passed: k === 0 ? untold('pickup') : [] });
      }
      if(r.couldSwap && !r.swapped){
        const swaps = r.pairs.some(x => kindOf(x) === 'addDrop');
        results.push({ playerId: pid, kind: 'addDrop', outcome: !r.claimed ? 'noClaim' : swaps ? 'missed' : 'skipped', passed: untold('addDrop') });
      }
    });

    const orderAfter = WaiverLogic.rolling(state)
      ? [...orderBefore.filter(id => !movers.has(id)), ...orderBefore.filter(id => movers.has(id))]
      : MidSeasonLogic.order(state, WaiverLogic.movers(state));
    if(WaiverLogic.rolling(state)) state.midSeason.priority = orderAfter;
    p.run = { at, by: (opts && opts.by) || 'schedule', orderBefore, orderAfter, results };
    p.phase = 'processed';
    delete p.hold;
    return p.run;
  }

  // ---- Free agency ----
  // Instant, first come, first served, and it never touches the waiver order. The same pair as a claim,
  // against the same limits: drop someone out of the game you may replace, or someone still in with a
  // swap left. No dropId (the pre-v2 shape) replaces your oldest loss. A reason on refusal, else null.
  static freeAgencyMove(state, playerId, addId, dropId, now){
    const p = WaiverLogic.current(state);
    if(!p || p.phase !== 'processed') return 'Free agency isn’t open';
    if(!WaiverLogic.freeAgencyOn(state)) return 'This league has no free agency';
    if(!inLeagueRotation(Core.getPlayer(state, playerId))) return 'Not in this league’s waivers';
    const done = WaiverLogic.doneProblem(state, playerId);
    if(done) return done;
    if(!addId || !MidSeasonLogic.isAvailableFor(state, addId, playerId)) return 'They’re not a free agent any more';
    const meta = { via: 'freeAgency', periodId: p.id, episode: p.episode, at: new Date(now || Date.now()).toISOString() };
    // A10 part 3b and 3c: a salary cap's or a stock market's prices, read once (a market's move records what it sold and paid).
    const prices = BudgetLogic.priced(state) ? PriceLogic.prices(state) : undefined;
    const entryOf = (sold) => (MarketLogic.on(state) ? { ...meta, ...MarketLogic.terms(state, sold, addId, prices) } : meta);
    // Step 2.4: someone healthy on IR blocks a seat's adds.
    const blocked = IrLogic.addProblem(state, playerId);
    if(blocked) return blocked;
    // Step 2.5: in a lineup locking at each game, free agency runs while the week's (or the day's) games go on: nobody whose game has
    // started that day comes in, nor goes out of a lineup they're in (IrLogic.lockedProblem), as Yahoo's "Daily - Today".
    const playing = IrLogic.nextEpisode(state);
    if(playing && ActiveRosterLogic.eachGame(state, playing)){
      const t = now || Date.now();
      if(ActiveRosterLogic.heldLocked(playing, addId, t)) return `${(Core.getCastaway(state, addId) || {}).name || 'They'}'s game has started: add them once the day's over`;
      const locked = dropId ? IrLogic.lockedProblem(state, playerId, dropId, t) : null;
      if(locked) return locked;
    }
    const owed = WaiverLogic.replacementsOwed(state, playerId, p);
    if(!dropId){
      // Step 2.4: no drop and an open spot (someone on IR) is an add into it, as a swap counts.
      if(!owed.count && IrLogic.openSpots(state, playerId) > 0){
        if(!WaiverLogic.swapsAllowed(p)) return 'No add/drops this week';
        if(!WaiverLogic.swapsLeft(state, p, playerId)) return 'You’ve used this window’s add/drops';
        if(!MidSeasonLogic.isAvailableFor(state, addId, playerId, 'swap')) return 'They’re not a free agent any more';
        MidSeasonLogic.applyAdd(state, playerId, addId, meta);
        return null;
      }
      if(!owed.count) return 'Choose who to drop';
      dropId = owed.lossIds[0];
    }
    const drop = Core.getCastaway(state, dropId);
    if(!drop || !ownerListOf(drop).includes(playerId)) return 'Drop someone on your team';
    if(drop.status !== 'active'){
      if(!owed.count) return 'You can’t replace anyone this week';
      if(!owed.outIds.includes(drop.id)) return `${drop.name} can’t be replaced`;
      // C4: a replacement brings in whom the waivers' replacements can hold (above: either move's).
      if(!MidSeasonLogic.isAvailableFor(state, addId, playerId, 'replace')) return 'They’re not a free agent any more';
      // A10 part 3b: within a salary cap at today's prices, or no further over; part 3c: a stock market's, within cash.
      const over = BudgetLogic.moveProblem(state, playerId, drop.id, addId, prices);
      if(over) return over;
      MidSeasonLogic.applyPickup(state, playerId, addId, drop.id, entryOf(drop.id));
      return null;
    }
    if(!WaiverLogic.swapsAllowed(p)) return 'No add/drops this week';
    if(!WaiverLogic.swapsLeft(state, p, playerId)) return 'You’ve used this window’s add/drops';
    if(!MidSeasonLogic.isAvailableFor(state, addId, playerId, 'swap')) return 'They’re not a free agent any more';
    const over = BudgetLogic.moveProblem(state, playerId, dropId, addId, prices);
    if(over) return over;
    MidSeasonLogic.applyAddDrop(state, playerId, dropId, addId, entryOf(dropId));
    return null;
  }

  // ---- Closing ----
  // The next episode is airing (or its results are in). With autoFill on, any replacement still owed is
  // filled automatically, in waiver order, so nobody plays a castaway short. Classic: a free agent at
  // random (hashUnit, so fixed); Active Roster: the free agent with the most points. Nobody left at all:
  // it stays empty. Off (Competitive's default), a missed deadline plays short. Only after a real free
  // agency, though: a week that processes and closes at the same moment (the next episode's results were
  // already in -- e.g. the first week a league ever had, opened late) gave nobody a chance to choose, so
  // what's owed carries over to the next week's claims instead. Under 'windows', replacements are only
  // owed in a window, so only a window's close fills them. A show's week, the last it had as it went over to
  // replacing as you go, fills nobody: whoever hadn't picked has till the next one starts (AsYouGoLogic).
  static close(state, now){
    const p = WaiverLogic.current(state);
    if(!p) return null;
    const at = now || Date.now();
    const hadFreeAgency = !!p.run && Date.parse(p.run.at) < at;
    if(p.phase === 'processed' && hadFreeAgency && WaiverLogic.enabled(state) && WaiverLogic.autoFillOn(state) && !AsYouGoLogic.kind(state)){
      const meta = { via: 'auto', periodId: p.id, episode: p.episode, at: new Date(at).toISOString() };
      MidSeasonLogic.order(state, WaiverLogic.movers(state)).forEach(pid => {
        for(let n = 0; n < 50; n++){
          const owed = WaiverLogic.replacementsOwed(state, pid, p);
          const pick = owed.count ? WaiverLogic.autoPick(state, p, pid, n, owed.lossIds[0] || null) : null;
          if(!pick) break;
          p.autoFills.push(MidSeasonLogic.applyPickup(state, pid, pick, owed.lossIds[0] || null, meta).id);
        }
      });
    }
    p.phase = 'closed';
    return p;
  }
  /** `ok`: who it may be at all, and `best`, whoever's done most on the show even where that isn't how the game scores (AsYouGoLogic.nextBest: whoever a tap
   *  wouldn't be refused, and whoever its page has first). */
  static autoPick(state, period, playerId, n, dropId, ok, best){
    let pool = MidSeasonLogic.availableFor(state, playerId, 'replace').map(c => c.id).filter(id => !ok || ok(id)).sort();
    if(!pool.length) return null;
    // A10 part 3b: a salary cap fills with someone who keeps the team within it (or no further over); with nobody who does, the
    // cheapest, so nobody plays short (the cap's fallback: it never leaves a place empty). Part 3c: a stock market fills only
    // with someone they can afford; with nobody, nobody (its fallback: they hold who they have, and nobody spends what they
    // haven't got).
    if(BudgetLogic.priced(state)){
      const prices = PriceLogic.prices(state);
      const fits = pool.filter(id => !BudgetLogic.moveProblem(state, playerId, dropId, id, prices));
      if(MarketLogic.on(state)){
        if(!fits.length) return null;
        pool = fits;
      } else {
        const cheapest = Math.min(...pool.map(id => prices.get(id) || 0));
        pool = fits.length ? fits : pool.filter(id => (prices.get(id) || 0) === cheapest);
      }
    }
    // A game scored by moments (a lineup, best ball) takes the free agent with the most points (L3 part 2: or by a sport's stats).
    if(best || lineupScores(gameOf(state))){
      const pts = {};
      pool.forEach(id => { pts[id] = WaiverLogic.castawayPoints(state, id); });
      return [...pool].sort((a,b) => pts[b] - pts[a] || hashUnit(period.id + a) - hashUnit(period.id + b))[0];
    }
    return pool[Math.floor(hashUnit(`${period.id}|${playerId}|${n}`) * pool.length)];
  }
  /** Active Roster: a castaway's points so far, from every in-play episode's events. */
  static castawayPoints(state, castawayId){
    let total = 0;
    const stats = StatsLogic.on(state);
    state.episodes.forEach(ep => {
      if(!inPlay(state, ep.number)) return;
      // L3 part 2: a game scored by a sport's stats, their stat lines at the game's table.
      if(stats){ const l = StatsLogic.lineOf(state, ep, castawayId); if(l) total += l.points; return; }
      ActiveRosterLogic.episodeEvents(state, ep).forEach(ev => {
        if(ev.castawayId === castawayId) total += ActiveRosterLogic.eventPoints(state, ev, ep.number);
      });
    });
    return roundPoints(total);
  }

  // ---- Commissioner: Undo last waiver run ----
  // While free agency is still open: every move of the week (the run's and free agency's) is taken
  // back, newest first, the waiver order is put back, and claims reopen. The week is then held: it
  // processes on Process now, or at the latest when the next episode airs. A reason on refusal.
  static undo(state){
    const p = WaiverLogic.current(state);
    if(!p || p.phase !== 'processed' || !p.run) return 'There’s no waiver run to undo';
    const log = state.midSeason.log || [];
    log.filter(tx => tx.periodId === p.id).reverse().forEach(tx => MidSeasonLogic.revert(state, tx));
    state.midSeason.log = log.filter(tx => tx.periodId !== p.id);
    if(WaiverLogic.rolling(state)) state.midSeason.priority = p.run.orderBefore;
    p.run = null;
    p.phase = 'open';
    p.hold = true;
    p.autoFills = [];
    return null;
  }

  // ---- Spoilers ----
  // One viewer's copy (SpoilerLogic.viewThrough) as of their mark: every move from an episode they
  // haven't revealed is taken back (a pickup says someone left), the waiver order is put back to before
  // the first such run, and those weeks keep only their existence and times -- no claims in, no run.
  // Mutates `s`, which must be a copy.
  static redact(s, seenThrough){
    if(!Number.isInteger(seenThrough) || !s.midSeason) return;
    const ms = s.midSeason;
    const later = (ms.log || []).filter(tx => Number.isInteger(tx.episode) && tx.episode > seenThrough);
    [...later].reverse().forEach(tx => MidSeasonLogic.revert(s, tx));
    if(later.length) ms.log = ms.log.filter(tx => !later.includes(tx));
    // Step 2.4: IR moves from those episodes too (IrLogic).
    if(Array.isArray(ms.ir)) ms.ir = ms.ir.filter(m => !(Number.isInteger(m.episode) && m.episode > seenThrough));
    // Who goes first, and who's picked, after one of those: that there's a turn at all says somebody's gone (AsYouGoLogic).
    if(ms.queue && ms.queue.after > seenThrough) delete ms.queue;
    let restored = false;
    WaiverLogic.periods(s).forEach(p => {
      if(p.episode <= seenThrough) return;
      if(p.run && !restored && WaiverLogic.rolling(s)){ ms.priority = p.run.orderBefore; restored = true; }
      p.hidden = true;
      p.claimsIn = [];
      // Who was nudged hints at who has a pickup to make.
      delete p.nudged;
      p.run = null;
      p.autoFills = [];
    });
  }
}

// ---------- AsYouGoLogic: somebody of yours is out, pick someone new (docs/design-round/replacements-shape.md) ----------
// A show's game: no waiver weeks at all (the user, 2026-12-25). A place on a team is its seat's to fill from when they've seen the episode that emptied it
// till their next one starts, and the pick can be changed till then. Forget, and the best one free comes in as that episode starts. A swap (somebody still in
// for somebody else), where the game has them, is the same move, so many every so many episodes counted from the seat's own last ones.
//
// Where anybody can have anybody, a pick is theirs there and then. Where teams are one of a kind, two of them can want the same person, so a pick is theirs
// the moment nobody who goes before them could still take whoever it is ("One of a kind, live", below): usually at once, since usually only one team has
// somebody to replace.
//
// Everything is read at the seat's own episode and logged there ("after" below: the episode it was made after, so it counts from the next), never at the
// season's latest: at your own pace a season can have finished before anybody's watched the first (BACKLOG 130: its weeks all ran within the hour, and
// nobody was asked). There, one-of-a-kind teams or not, a pick is theirs there and then: somebody new can be on two of them (MidSeasonLogic.bothGet).
//
// A game can wait for a phase of the season to start (the merge): nothing till then, and as they've seen its first episode every place that's emptied since
// the game began is theirs to fill ("fills"), in the same way; after it, by the rule ('never': somebody who goes home stays gone). A sport keeps its weeks
// (WaiverLogic).
class AsYouGoLogic {
  static on(state){
    return AsYouGoLogic.kind(state) && (WaiverLogic.replaceRule(state) !== 'never' || !!AsYouGoLogic.swaps(state) || AsYouGoLogic.fills(state) !== null);
  }
  /** Whether it's a game that would (its settings page), whether or not it's set to replace anybody now: any show's. */
  static kind(state){ return WaiverLogic.supported(state) && !GhostLogic.kicksOff(state); }
  /** The episode after which a game that waits for a phase fills everybody's team up (its first; Infinity while that isn't known), or null where nothing waits
   *  (it's from the start: the phase the game itself began with, too). */
  static fills(state){
    const from = WaiverLogic.startsAt(state), start = startEpisode(state);
    if(!from) return null;
    return from.at === null ? Infinity : start !== null && from.at <= start ? null : from.at;
  }
  /** Whether a logged move is one of these (a waiver week's carry the week they belong to). */
  static isOne(tx){ return !!tx && !tx.periodId && (tx.via === 'pick' || tx.via === 'for' || tx.via === 'auto'); }
  /** The game's swaps: `of` each, every `every` episodes; null with none (windows only whoever runs it opened are none now: there are no windows). `once`: only
   *  as everybody fills their team up (fills). */
  static swaps(state){
    const w = WaiverLogic.windows(state);
    if(!(w.swaps > 0)) return null;
    if(w.schedule === 'manual') return AsYouGoLogic.fills(state) !== null ? { of: w.swaps, every: 1, once: true } : null;
    return { of: w.swaps, every: w.schedule === 'everyEpisode' ? 1 : w.every };
  }
  /** Its swaps in the turn after `after`: none till the phase it waits for has started. */
  static swapsAt(state, after){
    const s = AsYouGoLogic.swaps(state), fills = AsYouGoLogic.fills(state);
    return s && Number.isInteger(after) && (fills === null || (s.once ? after === fills : after >= fills)) ? s : null;
  }

  // ---- Since when ----
  // The first turn the app fills in for whoever forgets it: the one that was open as the game went over to this, or as whoever runs it changed who's replaced. A place that had been
  // empty before that is one nobody had been asked about, so it's theirs to fill now, never filled behind them (a league opened for the first time on the new rules, 2026-12-25: a place
  // left empty since Episode 4 had somebody in it they'd never picked). midSeason.turns: { by: the rule it's been kept for, since: the episode that turn is after, or null, from the start }.
  static ruleNow(state){
    const w = WaiverLogic.windows(state), rule = WaiverLogic.replaceRule(state);
    return [rule, rule === 'whenShort' ? WaiverLogic.shortAt(state) : '', rule === 'windows' ? w.schedule + w.every : '', (state.settings || {}).waiverStartPhase || (state.settings || {}).waiverStartEpisode || ''].join(':');
  }
  /** Kept by the server's clock on every write (waivers.js syncWaivers). Whether this is the first it's seen of the game, or of its rule. */
  static keepSince(state, now){
    const had = state.midSeason && state.midSeason.turns;
    if(!AsYouGoLogic.on(state)){
      // (Turned off, it starts again when it's turned on.)
      if(had) delete state.midSeason.turns;
      return false;
    }
    const by = AsYouGoLogic.ruleNow(state);
    if(had && had.by === by) return false;
    const ep = AsYouGoLogic.begun(state, now);
    state.midSeason = state.midSeason || {};
    state.midSeason.turns = { by, since: ep ? ep.number : null };
    return true;
  }

  // ---- A seat's turn ----
  // { after, until, watch }: the episode its moves are made after, and what closes them: the next one's airtime (`until`, ISO, where it's known), or the
  // seat watching it (`watch`: at its own pace, or late in a live one: GhostLogic.lateWindow). Null when nothing of its is open: it has started
  // watching, the next has aired, it has results to see first, or nothing's left to play for. `mark`: how far they've watched; null sees everything.
  static window(state, playerId, mark, now){
    // (Where what you paid holds, a seat's first turn is the one before its first episode: PaidLogic. Somebody catching up from a later one has theirs too.)
    const held = PaidLogic.on(state), me = Core.getPlayer(state, playerId);
    if(!AsYouGoLogic.on(state) || !(held ? PaidLogic.playing(me) : inLeagueRotation(me))) return null;
    const t = now || Date.now();
    const epOf = n => (state.episodes || []).find(e => e.number === n);
    const own = GhostLogic.startFor(state, playerId), from = held && own !== null ? own - 1 : own;
    if(from === null) return null;
    if(GhostLogic.isCatchingUp(state, playerId)){
      const seen = GhostLogic.lateJoinOf(state, playerId).seenThrough, after = held && !Number.isInteger(seen) && !GhostLogic.needsStart(state, playerId) ? from : seen;
      const next = Number.isInteger(after) ? epOf(after + 1) : null;
      if(!next || after < from || !inPlay(state, after + 1) || (next.lockedIn && next.lockedIn[playerId])) return null;
      return { after, until: null, watch: true };
    }
    if(gameOver(state)) return null;
    const played = lastCompletedEpisode(state), last = played === null && held ? SpoilerLogic.latestWithResults(state) : played;
    if(last === null) return null;
    const late = GhostLogic.lateWindow(state, playerId, Number.isInteger(mark) ? mark : Infinity, t);
    // (Further back than one, nothing: the episode it would be after is one they haven't seen. And where teams are one of a kind, nothing once that one's
    // results are in: whoever's seen them is picking from who's left, and "Mo has Kilby" would say Mo lost somebody in it.)
    if(late && AsYouGoLogic.inTurn(state) && EpisodeLogic.hasResults(epOf(late.episode))) return null;
    if(late) return late.episode - 1 >= from && !(Number.isInteger(mark) && mark < late.episode - 1) ? { after: late.episode - 1, until: late.until, watch: true } : null;
    if((Number.isInteger(mark) && mark < last) || last < from || !inPlay(state, last + 1)) return null;
    const next = epOf(last + 1);
    if(next && (closedForPlay(next, t) || EpisodeLogic.hasResults(next))) return null;
    // (At their own pace nothing closes it but watching the next one, whenever that's on.)
    return GhostLogic.ownPace(state) ? { after: last, until: null, watch: true } : { after: last, until: (next && next.airsAt) || null, watch: false };
  }
  /** Who a seat held as episode `after` ended, its moves after it included (a Set of ids). */
  static heldAfter(state, playerId, after){
    return Seq.heldAt(Core.ownedCastawayIds(state, playerId), state.midSeason && state.midSeason.log, playerId, after + 1);
  }
  // What's empty on a seat's team as episode `after` ended: { count, lossIds, outIds, nobodyFree }, as replacementsOwed has it, but the places asked about
  // are the last to have emptied (lossIds): with only some to fill, somebody who went weeks ago would read as news. Read from who it held then and who was in
  // then, on the league as it stands or any copy of it.
  static open(state, playerId, after){
    const none = { count: 0, lossIds: [], outIds: [] };
    if(PaidLogic.on(state)){
      const seat = PaidLogic.at(state, playerId, after), now = seat && PaidLogic.shop(seat), empty = seat ? seat.gone.filter(g => !g.in).map(g => g.id) : [], count = now ? Math.min(PaidLogic.owed(seat), empty.length) : 0;
      return !count ? none : Cap.dearest(now) === null ? { ...none, nobodyFree: true } : { count, lossIds: empty.slice(-count), outIds: empty };
    }
    // Till the phase it waits for, nothing; then everybody who'd gone by its first episode, whatever the rule (one still empty after it stays theirs to fill),
    // and whoever's gone since by the rule. In set windows (an older game's): everybody, after an episode that opens one.
    const fills = AsYouGoLogic.fills(state);
    const said = WaiverLogic.replaceRule(state), rule = said !== 'windows' ? said : WaiverLogic.isWindowEpisode(state, after) ? 'always' : 'never';
    if((rule === 'never' && fills === null) || !Number.isInteger(after) || (fills !== null && after < fills) || !inLeagueRotation(Core.getPlayer(state, playerId))) return none;
    const at = StintLogic.at(state);
    const held = AsYouGoLogic.heldAfter(state, playerId, after);
    const mine = state.castaways.filter(c => held.has(c.id));
    const reached = formatOf(state).endgameExitMethods || [];
    const losses = mine
      .map(c => ({ c, out: at.exit(c, after) }))
      // Somebody who left, never one who reached the end (BACKLOG 71). Still theirs is still to replace, but for an exit played before the per-holder rule.
      .filter(({ c, out }) => out && !isWinnerExit(state, out.method) && !reached.includes(out.method) && !(c.replenishClaimed && !WaiverLogic.perHolder(state, c)))
      .sort((a, b) => a.out.episode - b.out.episode || (at.place(a.c, after) || 0) - (at.place(b.c, after) || 0));
    const filling = fills === null ? [] : losses.filter(x => x.out.episode <= fills), since = losses.filter(x => !filling.includes(x));
    let more = rule === 'never' ? 0 : since.length;
    if(rule === 'whenShort'){
      const inGame = filling.length + mine.filter(c => !at.gone(c, after)).length, short = WaiverLogic.shortAt(state);
      more = Math.min(since.length, inGame <= short ? short + 1 - inGame : 0);
    }
    const asked = [...filling, ...(more ? since.slice(-more) : [])].map(x => x.c.id), count = asked.length;
    if(!count) return none;
    const inPool = PoolLogic.test(state);
    const shared = MidSeasonLogic.isShared(state, 'replace'), both = MidSeasonLogic.bothGet(state, 'replace'), aside = shared && !both ? null : ownersAside(state);
    const theirs = c => (both ? !held.has(c.id) && !MidSeasonLogic.draftedElsewhere(state, playerId, c, aside) : shared ? !held.has(c.id) : !leagueOwnersOf(state, c, aside).length);
    if(!state.castaways.some(c => inPool(c) && !at.gone(c, after) && theirs(c))) return { ...none, nobodyFree: true };
    return { count, lossIds: asked, outIds: (rule === 'never' ? filling : losses).map(x => x.c.id) };
  }
  /** The moves a seat has made in the turn after `after`, oldest first: its picks, a friend's for it, the app's, its swaps. */
  static made(state, playerId, after){
    return ((state.midSeason && state.midSeason.log) || []).filter(tx => tx.playerId === playerId && tx.episode === after && AsYouGoLogic.isOne(tx));
  }
  /** Whoever a seat has let go in the turn after `after` (a Set of ids). */
  static letGo(state, playerId, after){ return new Set(AsYouGoLogic.made(state, playerId, after).map(tx => tx.droppedCastawayId)); }
  /** How many swaps a seat has left in the turn after `after`: the game's number, less those it made in its last `every` episodes. */
  static swapsLeft(state, playerId, after){
    const s = AsYouGoLogic.swapsAt(state, after);
    if(!s) return 0;
    // (Taking somebody out is the change, whether or not anybody's in for them yet; and a first team hasn't any.)
    if(PaidLogic.on(state)) return after < (GhostLogic.startFor(state, playerId) ?? Infinity) ? 0
      : Math.max(0, s.of - ((state.midSeason && state.midSeason.log) || []).filter(tx => tx.playerId === playerId && tx.type === 'trade' && tx.droppedCastawayId && tx.episode <= after && tx.episode > after - s.every).length);
    const used = ((state.midSeason && state.midSeason.log) || []).filter(tx => tx.playerId === playerId && tx.type === 'trade' && tx.addedCastawayId && Number.isInteger(tx.episode) && tx.episode <= after && tx.episode > after - s.every).length;
    return Math.max(0, s.of - used);
  }
  /** A copy of the league as this seat has it after `after`, its own to change. */
  static copyAt(state, playerId, after){
    const view = GhostLogic.viewFor(state, playerId, after);
    return view === state ? copyJson(state) : view;
  }

  // ---- A move ----
  // Why a seat can't have `addId` for `dropId` in the turn after `after`, or null. `view`: the seat's own copy (copyAt).
  static problem(view, playerId, after, dropId, addId){
    const done = WaiverLogic.doneProblem(view, playerId);
    if(done) return done;
    if(PaidLogic.on(view)){
      const seat = PaidLogic.seat(view, playerId, after);
      return seat ? PaidLogic.swap(view, seat, dropId, addId).error || null : 'Nothing’s open here yet';
    }
    const drop = Core.getCastaway(view, dropId), add = Core.getCastaway(view, addId);
    if(!drop || !ownerListOf(drop).includes(playerId)) return 'They’re not on this team';
    if(!add) return 'Pick somebody on the show';
    const gone = drop.status !== 'active';
    if(gone){
      const o = AsYouGoLogic.open(view, playerId, after);
      if(!o.count || !o.outIds.includes(dropId)) return o.nobodyFree ? 'Nobody’s left to pick' : 'There’s nobody to replace';
    } else if(!AsYouGoLogic.swaps(view)) return 'This game has no swaps';
    else if(!AsYouGoLogic.swapsLeft(view, playerId, after)) return 'You’ve used your swaps for now';
    if(add.status !== 'active') return `${add.name} is out`;
    // Somebody they've let go this turn comes back by taking that move back, never in somebody else's place: two moves about one person would each be
    // undone as if the other weren't there (a random walk's find, 2026-12-25: a team came out one short).
    if(AsYouGoLogic.letGo(view, playerId, after).has(addId)) return `You swapped ${add.name}: take that back to have them`;
    if(!MidSeasonLogic.isAvailableFor(view, addId, playerId, gone ? 'replace' : 'swap')){
      if(ownerListOf(add).includes(playerId)) return `${add.name} is on this team already`;
      const has = AsYouGoLogic.holderOf(view, addId, after);
      return !has ? `${add.name} can’t come in` : `${(Core.getPlayer(view, has.playerId) || {}).name || 'Somebody'} ${has.just ? 'just picked' : 'has'} ${add.name}`;
    }
    return CompositionLogic.moveProblem(view, playerId, dropId, addId) || BudgetLogic.moveProblem(view, playerId, dropId, addId);
  }
  /** Whose one-of-a-kind team somebody's on, and whether they've come in this turn ({ playerId, just }), or null. */
  static holderOf(state, castawayId, after){
    const ids = leagueOwnersOf(state, Core.getCastaway(state, castawayId) || { ownerIds: [] });
    const id = ids.find(x => !MidSeasonLogic.cameIn(state, x, castawayId)) || ids[0];
    return id ? { playerId: id, just: AsYouGoLogic.made(state, id, after).some(tx => tx.addedCastawayId === castawayId) } : null;
  }
  // `addId` in for `dropId`, there and then: somebody who's out, or (a swap) somebody still in. Whoever already came in this turn, for them or as them, is
  // changed rather than let go: the move is made again with whoever's chosen now. { tx } or { error }, the league untouched on a refusal.
  // opts: { via: 'pick' | 'for' | 'auto', by: whose doing it was where it's a friend's (a player id), at, waited: it was picked before it could be theirs
  // (settle), passed: whoever they'd have had sooner, and who took them ([{ castawayId, byPlayerId }]) }.
  static take(state, playerId, after, dropId, addId, opts){
    const o = opts || {};
    if(PaidLogic.on(state)){
      const why = WaiverLogic.doneProblem(GhostLogic.viewFor(state, playerId, after), playerId), r = why ? { error: why } : PaidLogic.act(state, playerId, after, { swap: [dropId, addId] }, { via: o.via, by: o.by, at: o.at });
      return r.error ? { error: r.error } : { tx: AsYouGoLogic.made(state, playerId, after).find(tx => tx.addedCastawayId === addId) || null };
    }
    const was = AsYouGoLogic.made(state, playerId, after).find(tx => tx.droppedCastawayId === dropId || tx.addedCastawayId === dropId);
    const lost = was ? was.droppedCastawayId : dropId;
    const view = AsYouGoLogic.copyAt(state, playerId, after);
    if(was) AsYouGoLogic.unmake(view, was.id);
    const why = AsYouGoLogic.problem(view, playerId, after, lost, addId);
    if(why) return { error: why };
    // A stock market's move is at its own turn's prices, never the season's latest.
    const terms = MarketLogic.on(view) ? MarketLogic.terms(view, lost, addId) : {};
    const swap = Core.getCastaway(view, lost).status === 'active';
    if(was) AsYouGoLogic.unmake(state, was.id);
    const entry = {
      via: o.via || 'pick', episode: after, at: o.at || new Date().toISOString(), ...terms, ...(o.by ? { by: o.by } : {}),
      ...(o.waited ? { waited: true } : {}), ...(o.passed && o.passed.length ? { passed: o.passed } : {}), ...(o.late ? {} : { onTime: true }),
    };
    const tx = swap ? MidSeasonLogic.applyAddDrop(state, playerId, lost, addId, entry) : MidSeasonLogic.applyPickup(state, playerId, addId, lost, entry);
    return { tx };
  }
  // The move of this turn that let `castawayId` go, or brought them in, taken back: their place is open again (or they're back). The move, or null.
  static giveBack(state, playerId, after, castawayId){
    const tx = AsYouGoLogic.made(state, playerId, after).find(x => x.droppedCastawayId === castawayId || x.addedCastawayId === castawayId);
    if(tx && PaidLogic.on(state) && state.midSeason.backs) delete state.midSeason.backs[playerId];
    return tx && !AsYouGoLogic.backProblem(state, tx) ? AsYouGoLogic.unmake(state, tx.id) : null;
  }
  /** Why a move can't be taken back, or null: whoever they swapped is on somebody else's one-of-a-kind team now. */
  static backProblem(state, tx){
    // (Where what you paid holds, they're back at what they cost: not once that's been spent on somebody else.)
    if(PaidLogic.on(state)){
      const seat = tx.droppedCastawayId && tx.type === 'trade' ? PaidLogic.at(state, tx.playerId, tx.episode) : null, was = seat && seat.since.find(h => h.id === tx.droppedCastawayId);
      return was && was.paid - (tx.paid || 0) > PaidLogic.shop(seat).money ? `There isn’t enough left to have ${Core.getCastaway(state, was.id).name} back` : null;
    }
    if(tx.type !== 'trade' || !tx.droppedCastawayId || MidSeasonLogic.isShared(state, 'swap')) return null;
    const c = Core.getCastaway(state, tx.droppedCastawayId), id = c && leagueOwnersOf(state, c).find(x => x !== tx.playerId);
    return id ? `${(Core.getPlayer(state, id) || {}).name || 'Somebody'} has ${c.name} now` : null;
  }
  // One logged move undone and off the log. People share a castaway here and change their minds in any order, so what the move left on the two of them is
  // worked out again from the moves that stand, never put back as it was when this one was made.
  static unmake(state, txId){
    const log = (state.midSeason && state.midSeason.log) || [];
    const tx = log.find(x => x.id === txId);
    if(!tx) return null;
    MidSeasonLogic.revert(state, tx);
    state.midSeason.log = log.filter(x => x !== tx);
    const rest = [...state.midSeason.log].reverse();
    const lost = tx.droppedCastawayId && Core.getCastaway(state, tx.droppedCastawayId), came = tx.addedCastawayId && Core.getCastaway(state, tx.addedCastawayId);
    if(lost){
      const by = rest.find(x => x.droppedCastawayId === lost.id);
      lost.replenishClaimed = !!by && by.type === 'replenish' && lost.status === 'eliminated';
      lost.formerOwnerId = by ? by.playerId : null;
      lost.departedVia = by ? by.type : null;
    }
    if(came){
      const by = rest.find(x => x.addedCastawayId === came.id);
      came.acquiredVia = by ? by.type : ownerListOf(came).length ? 'draft' : null;
    }
    return tx;
  }

  // ---- One of a kind, live: who goes first ----
  // Two teams can want the same person, so a pick settles as you go: it's theirs the moment nobody who goes before them could still take whoever it is.
  // Everybody's first empty place goes first, whoever's first in the game's order before the next (fewest points, unless it's set otherwise), then everybody's
  // second; a swap, which nobody has to make, goes after every empty place. Whoever goes first never waits. Anybody else has their pick, and who they'd have
  // instead, kept for them (private: waiver_claims) till the ones before them have picked, or till a day before the next episode, when whoever hasn't picked
  // has had their chance. From then on it's whoever's there.
  //
  // midSeason.queue is what the league itself says of a turn: { after, at: when it opened, order: who goes first as things stood then, in: { seat: { out: the
  // places it has picked for, swaps: how many swaps it has asked for } }, stayed: swaps that didn't happen, since somebody had whoever it was first }.
  /** How long before the next episode whoever goes first can keep the others waiting, in hours. */
  static WAIT_HOURS = 24;
  /** Whether moves of `kind` ('replace' | 'swap'; left out, either) go in turn: the game has them, live, and whoever they bring in is one team's alone. */
  static inTurn(state, kind){
    if(!kind) return AsYouGoLogic.inTurn(state, 'replace') || AsYouGoLogic.inTurn(state, 'swap');
    if(GhostLogic.ownPace(state) || !AsYouGoLogic.kind(state) || MidSeasonLogic.isShared(state, kind)) return false;
    return kind === 'swap' ? !!AsYouGoLogic.swaps(state) : WaiverLogic.replaceRule(state) !== 'never' || AsYouGoLogic.fills(state) !== null;
  }
  /** What the league says of the turn after `after`, or null before anything's been said of it. */
  static queueOf(state, after){
    const q = state.midSeason && state.midSeason.queue;
    return q && q.after === after ? q : null;
  }
  /** What a seat has picked and not been given yet, as the league says it: { out: [who's out], swaps }. */
  static askedBy(state, playerId, after){
    const q = AsYouGoLogic.queueOf(state, after), a = q && q.in && q.in[playerId];
    return { out: (a && a.out) || [], swaps: (a && a.swaps) || 0 };
  }
  // Who goes first after episode `after`, everybody who can still move (ids): by the game's order as things stood when it ended, so nobody's pick this turn
  // changes who's next. Taking turns (rolling): whoever's picked in an earlier turn is behind everybody who hasn't since.
  static orderFor(state, after){
    const seen = SpoilerLogic.viewThrough(state, after), was = seen === state ? copyJson(state) : seen;
    WaiverLogic.redact(was, after - 1);
    let ids = MidSeasonLogic.order(was, WaiverLogic.movers(was));
    if(!WaiverLogic.rolling(was)) return ids;
    const picks = ((was.midSeason && was.midSeason.log) || []).filter(tx => AsYouGoLogic.isOne(tx) && tx.via !== 'auto' && Number.isInteger(tx.episode));
    [...new Set(picks.map(tx => tx.episode))].sort((a, b) => a - b).forEach(n => {
      const went = new Set(picks.filter(tx => tx.episode === n).map(tx => tx.playerId));
      ids = [...ids.filter(id => !went.has(id)), ...ids.filter(id => went.has(id))];
    });
    return ids;
  }
  /** The turn opens (its results are in), or its order's read again (they were put right): the league says since when, and who goes first. */
  static lineUp(state, now){
    const after = lastCompletedEpisode(state), q = AsYouGoLogic.queueOf(state, after);
    const order = AsYouGoLogic.orderFor(state, after);
    if(q) q.order = order;
    else state.midSeason.queue = { after, at: new Date(now || Date.now()).toISOString(), order, in: {} };
    return state.midSeason.queue;
  }
  // Every place still empty after `after`, in the order they're filled: [{ playerId, dropId, round, rank, asked }]. `asks`: who's picked for which, as settle has
  // them; left out, as the league says. A seat's own places: the ones it's picked for first.
  static line(state, after, asks){
    const q = AsYouGoLogic.queueOf(state, after), movers = WaiverLogic.movers(state);
    const order = q ? [...q.order.filter(id => movers.includes(id)), ...movers.filter(id => !q.order.includes(id))] : AsYouGoLogic.orderFor(state, after);
    return order.flatMap((playerId, rank) => {
      if((GhostLogic.startFor(state, playerId) || Infinity) > after) return [];
      const o = AsYouGoLogic.open(state, playerId, after);
      if(!o.count) return [];
      const said = (asks ? (asks[playerId] || []).map(a => a.dropId) : AsYouGoLogic.askedBy(state, playerId, after).out).filter(id => o.outIds.includes(id));
      const done = AsYouGoLogic.made(state, playerId, after).filter(tx => tx.type === 'replenish').length;
      return [...said, ...o.lossIds.filter(id => !said.includes(id))].slice(0, o.count).map((dropId, k) => ({ playerId, dropId, round: done + k, rank, asked: said.includes(dropId) }));
    }).sort((a, b) => a.round - b.round || a.rank - b.rank);
  }
  /** Whether an empty place holds up the ones after it: a person's, who hasn't picked, with somebody they could have. */
  static holdsUp(state, after, x){
    const p = Core.getPlayer(state, x.playerId);
    if(x.asked || !p || p.automated) return false;
    // (Read only where who can come in depends on whose place it is.)
    if(!BudgetLogic.priced(state) && !CompositionLogic.config(state)) return true;
    return !!AsYouGoLogic.nextBest(GhostLogic.viewFor(state, x.playerId, after), x.playerId, after, x.dropId);
  }
  /** Somebody was knocked out of the game by episode `after`, so their whole team is there for a swap: everybody's after the same people, and it goes in turn. */
  static freedAt(state, after){
    return KnockoutLogic.frees(state) && [...KnockoutLogic.run(state).out.values()].includes(after);
  }
  /** When whoever goes first has had their chance (ms): a day before the next episode; halfway to it, where the results came later than that; with no airtime to
   *  go by, a day after they came. */
  static waitsTill(state, after){
    const H = AsYouGoLogic.WAIT_HOURS * HOUR_MS, q = AsYouGoLogic.queueOf(state, after), opened = q ? Date.parse(q.at) : NaN;
    const next = (state.episodes || []).find(e => e.number === after + 1), airs = next && next.airsAt ? Date.parse(next.airsAt) : NaN;
    if(!Number.isFinite(airs)) return Number.isFinite(opened) ? opened + H : Infinity;
    return !Number.isFinite(opened) || airs - H >= opened ? airs - H : airs > opened ? opened + (airs - opened) / 2 : airs;
  }
  // A seat's own places still empty, in the order they're filled, each with who goes before it and hasn't picked yet, first first (`first`: ids; nobody, and a
  // pick for it is theirs there and then). `asked`: it's picked for that one, and is waiting.
  static waitsFor(state, playerId, after, now){
    const wait = AsYouGoLogic.inTurn(state, 'replace') && (now || Date.now()) < AsYouGoLogic.waitsTill(state, after);
    const ahead = [], own = [];
    for(const x of AsYouGoLogic.line(state, after)){
      if(x.playerId === playerId) own.push({ dropId: x.dropId, asked: x.asked, first: [...new Set(ahead)] });
      else if(wait && AsYouGoLogic.holdsUp(state, after, x)) ahead.push(x.playerId);
    }
    return own;
  }
  // Who goes before a seat's pick for `dropId` (somebody out, or somebody still in it would swap) and hasn't picked yet, first first (ids). Nobody: it's theirs
  // there and then, as changing one that's theirs already is.
  static before(state, playerId, after, dropId, now){
    if(AsYouGoLogic.made(state, playerId, after).some(tx => tx.droppedCastawayId === dropId || tx.addedCastawayId === dropId)) return [];
    const drop = Core.getCastaway(state, dropId);
    if(!drop || drop.status !== 'active'){
      const own = AsYouGoLogic.inTurn(state, 'replace') ? AsYouGoLogic.waitsFor(state, playerId, after, now) : [];
      return (own.find(x => x.asked && x.dropId === dropId) || own.find(x => !x.asked) || { first: [] }).first;
    }
    if(!AsYouGoLogic.inTurn(state, 'swap') || (now || Date.now()) >= AsYouGoLogic.waitsTill(state, after)) return [];
    const places = AsYouGoLogic.line(state, after).filter(x => x.playerId !== playerId && AsYouGoLogic.holdsUp(state, after, x)).map(x => x.playerId);
    return [...new Set([...places, ...AsYouGoLogic.beforeSwap(state, playerId, after)])];
  }
  /** Who could still take whoever a seat would swap for, where a whole team has just come free (freedAt): whoever goes first with a swap they haven't used. */
  static beforeSwap(state, playerId, after, asks){
    if(!AsYouGoLogic.swaps(state) || !AsYouGoLogic.freedAt(state, after)) return [];
    const q = AsYouGoLogic.queueOf(state, after), movers = WaiverLogic.movers(state), order = (q ? q.order : AsYouGoLogic.orderFor(state, after)).filter(id => movers.includes(id));
    const used = id => AsYouGoLogic.made(state, id, after).filter(tx => tx.type === 'trade').length;
    const asked = id => (asks ? (asks[id] || []).some(a => a.swap) : AsYouGoLogic.askedBy(state, id, after).swaps > 0);
    const mine = used(playerId), me = order.indexOf(playerId);
    return order.filter((id, k) => id !== playerId && !(Core.getPlayer(state, id) || {}).automated && !asked(id) && (GhostLogic.startFor(state, id) || Infinity) <= after
      && (used(id) < mine || (used(id) === mine && k < me)) && AsYouGoLogic.swapsLeft(state, id, after) > 0);
  }
  /** Why a seat can't pick `adds` (who it wants first, then who it'd have instead) for `dropId` to wait their turn, or null: each as if it were theirs now. */
  static askProblem(state, playerId, after, dropId, adds){
    const view = AsYouGoLogic.copyAt(state, playerId, after);
    if(!adds.length) return 'Pick somebody on the show';
    for(const add of adds){
      const why = AsYouGoLogic.problem(view, playerId, after, dropId, add);
      if(why) return why;
    }
    return null;
  }
  // One tap: `addId` in for `dropId`, theirs there and then (take); or, while somebody who goes before them hasn't picked, kept for them with who they'd have
  // instead (opts.ifNot: left out, as it was; null, the best one left). `asks`: everybody's waiting picks, as settle has them, changed with it. One person
  // stands in for whichever of a seat's picks goes to somebody else first (a swap's is whoever it's for: they stay). { tx }, { asked: true } or { error }.
  static pick(state, playerId, after, dropId, addId, asks, opts){
    const o = opts || {}, by = o.by ? { by: o.by } : {}, mine = asks[playerId] || [], was = mine.find(a => a.dropId === dropId), others = mine.filter(a => a !== was);
    const swap = (Core.getCastaway(state, dropId) || {}).status === 'active';
    if(!AsYouGoLogic.before(state, playerId, after, dropId, o.now).length){
      const r = AsYouGoLogic.take(state, playerId, after, dropId, addId, { via: o.by ? 'for' : 'pick', ...by, ...(o.at ? { at: o.at } : {}) });
      if(r.tx && was) asks[playerId] = others;
      return r;
    }
    if(others.some(a => a.adds[0] === addId)) return { error: 'You’ve picked them already' };
    const list = [...others, { dropId, ...(swap ? { swap } : {}), adds: [addId], ...by }];
    const why = AsYouGoLogic.askProblem(state, playerId, after, dropId, [addId]);
    if(why) return { error: why };
    // (Who they'd said before, while they can still have them.)
    const said = o.ifNot !== undefined ? o.ifNot : (mine.find(a => !a.swap && a.adds[1]) || { adds: [] }).adds[1];
    const not = said && !swap ? AsYouGoLogic.askProblem(state, playerId, after, dropId, [said]) : null;
    if(not && o.ifNot) return { error: not };
    const ifNot = said && !not && !list.some(a => a.adds[0] === said) ? said : null;
    // (What they've picked themselves is theirs: picking for a friend changes only what's been picked for them.)
    asks[playerId] = list.map(a => (a.swap || (o.by && !a.by) ? a : { ...a, adds: [a.adds[0], ...(ifNot ? [ifNot] : [])] }));
    return { asked: true };
  }
  /** Whoever a seat's picked for `castawayId`, or whoever came in this turn for them or as them, taken back. { asked: true }, { tx } or { error }. */
  static unpick(state, playerId, after, castawayId, asks){
    const mine = asks[playerId] || [], was = mine.find(a => a.dropId === castawayId);
    if(was){ asks[playerId] = mine.filter(a => a !== was); return { asked: true }; }
    const tx = AsYouGoLogic.made(state, playerId, after).find(x => x.droppedCastawayId === castawayId || x.addedCastawayId === castawayId);
    const why = tx ? AsYouGoLogic.backProblem(state, tx) : 'Nobody’s in for them';
    return why ? { error: why } : { tx: AsYouGoLogic.giveBack(state, playerId, after, castawayId) };
  }
  // A seat's waiting picks as they're kept (waiver_claims, a week's claims' ranked pairs), and back.
  static pairsOf(list){
    return (list || []).flatMap(a => a.adds.map(addId => ({ dropId: a.dropId, addId, ...(a.swap ? { swap: true } : {}), ...(a.by ? { by: a.by } : {}) })));
  }
  static asksOf(pairs){
    const list = [];
    for(const p of Array.isArray(pairs) ? pairs : []){
      let a = list.find(x => x.dropId === p.dropId);
      if(!a) list.push(a = { dropId: p.dropId, ...(p.swap ? { swap: true } : {}), adds: [], ...(p.by ? { by: p.by } : {}) });
      a.adds.push(p.addId);
    }
    return list;
  }
  /** What the league says of who's picked and is waiting, from their picks (`asks`: settle's). */
  static setAsks(state, after, asks, now){
    const waiting = Object.values(asks).some(list => list && list.length);
    const q = AsYouGoLogic.queueOf(state, after) || (waiting ? AsYouGoLogic.lineUp(state, now) : null);
    if(!q) return;
    q.in = Object.fromEntries(Object.entries(asks).filter(([, list]) => list && list.length).map(([id, list]) => [id, { out: list.filter(a => !a.swap).map(a => a.dropId), swaps: list.filter(a => a.swap).length }]));
  }
  // Everybody's waiting picks, each given the moment it can be. `asks`: { seat: [{ dropId, swap, adds: [who they want, who they'd have instead], by }] }, whoever
  // picked for a friend in `by`; each leaves it as it's given, or once there's nothing left to give it for. A computer player's places are filled as their turn
  // comes (`choose`: its own ranking, (state, seat, after, dropId) => ids), so nobody waits for one. What came of each that had waited, in order:
  // [{ playerId, dropId, tx, passed }], `tx` null where a swap didn't happen: whoever it was had gone, and they stay as they are.
  static settle(state, after, asks, opts){
    const o = opts || {}, now = o.now || Date.now(), at = new Date(now).toISOString(), told = [];
    const next = (state.episodes || []).find(e => e.number === after + 1), late = !!next && EpisodeLogic.hasResults(next);
    const over = () => now >= AsYouGoLogic.waitsTill(state, after);
    const drop = (id, a) => { asks[id] = asks[id].filter(x => x !== a); };
    const passedBy = castawayId => { const h = AsYouGoLogic.holderOf(state, castawayId, after); return { castawayId, byPlayerId: h ? h.playerId : null }; };
    // Whoever they wanted; else who they'd have instead; else, for a place, the best one free.
    const give = (id, a) => {
      const passed = [], meta = { late, at, waited: true, ...(a.by ? { via: 'for', by: a.by } : { via: 'pick' }) };
      let tx = null;
      for(const add of a.adds){
        const r = AsYouGoLogic.take(state, id, after, a.dropId, add, { ...meta, passed });
        if(r.tx){ tx = r.tx; break; }
        passed.push(passedBy(add));
      }
      if(!tx && !a.swap){
        const best = AsYouGoLogic.nextBest(GhostLogic.viewFor(state, id, after), id, after, a.dropId);
        tx = best ? AsYouGoLogic.take(state, id, after, a.dropId, best, { ...meta, passed }).tx || null : null;
      }
      drop(id, a);
      told.push({ playerId: id, dropId: a.dropId, tx, passed });
    };
    for(let i = 0; i < 500; i++){
      let moved = false;
      for(const x of AsYouGoLogic.line(state, after, asks)){
        const a = x.asked && asks[x.playerId].find(y => y.dropId === x.dropId);
        if(a){ give(x.playerId, a); moved = true; break; }
        if(Core.getPlayer(state, x.playerId).automated){
          const best = AsYouGoLogic.nextBest(GhostLogic.viewFor(state, x.playerId, after), x.playerId, after, x.dropId);
          const ids = [...(o.choose ? o.choose(state, x.playerId, after, x.dropId) : []), ...(best ? [best] : [])];
          if(ids.some(id => !AsYouGoLogic.take(state, x.playerId, after, x.dropId, id, { late, at }).error)){ moved = true; break; }
        } else if(!over() && AsYouGoLogic.holdsUp(state, after, x)) break;
      }
      if(!moved) break;
    }
    // Then the swaps, everybody's first before anybody's second.
    const order = (AsYouGoLogic.queueOf(state, after) || { order: Object.keys(asks) }).order;
    for(let i = 0; i < 500; i++){
      const waiting = over() ? [] : AsYouGoLogic.line(state, after, asks).filter(x => AsYouGoLogic.holdsUp(state, after, x));
      const used = id => AsYouGoLogic.made(state, id, after).filter(tx => tx.type === 'trade').length;
      const ready = Object.keys(asks).filter(id => asks[id].some(a => a.swap)).sort((a, b) => used(a) - used(b) || order.indexOf(a) - order.indexOf(b))
        .find(id => !waiting.some(x => x.playerId !== id) && (over() || !AsYouGoLogic.beforeSwap(state, id, after, asks).length));
      if(!ready) break;
      give(ready, asks[ready].find(a => a.swap));
    }
    // Somebody who's out no more (the results were put right), or whose team has nothing left to swap: there's nothing to give it for.
    for(const id of Object.keys(asks)){
      const { outIds } = AsYouGoLogic.open(state, id, after), left = AsYouGoLogic.swapsLeft(state, id, after);
      asks[id] = asks[id].filter(a => (a.swap ? left > 0 && ownerListOf(Core.getCastaway(state, a.dropId) || { ownerIds: [] }).includes(id) : outIds.includes(a.dropId)));
      // Nor for whoever they'd have had instead, once they're somebody's.
      asks[id] = asks[id].map(a => (a.adds[1] && !MidSeasonLogic.isAvailableFor(state, a.adds[1], id, 'replace') ? { ...a, adds: [a.adds[0]] } : a));
    }
    AsYouGoLogic.setAsks(state, after, asks);
    const q = AsYouGoLogic.queueOf(state, after), stayed = told.filter(x => !x.tx && Core.getCastaway(state, x.dropId).status === 'active');
    if(q && stayed.length) q.stayed = [...(q.stayed || []), ...stayed.map(x => ({ playerId: x.playerId, castawayId: x.dropId, ...x.passed[0] && { wanted: x.passed[0].castawayId, byPlayerId: x.passed[0].byPlayerId } }))];
    return told;
  }
  /** Whether settling now would give anybody anything: somebody's waiting whose turn has come, or a computer player's place has. */
  static settles(state, after, now){
    const over = (now || Date.now()) >= AsYouGoLogic.waitsTill(state, after), q = AsYouGoLogic.queueOf(state, after);
    for(const x of AsYouGoLogic.line(state, after)){
      if(x.asked) return true;
      if(Core.getPlayer(state, x.playerId).automated){
        if(AsYouGoLogic.nextBest(GhostLogic.viewFor(state, x.playerId, after), x.playerId, after, x.dropId)) return true;
      } else if(!over && AsYouGoLogic.holdsUp(state, after, x)) break;
    }
    const swapping = Object.keys((q && q.in) || {}).filter(id => q.in[id].swaps > 0);
    if(!swapping.length) return false;
    const waiting = over ? [] : AsYouGoLogic.line(state, after).filter(x => AsYouGoLogic.holdsUp(state, after, x));
    return swapping.some(id => !waiting.some(x => x.playerId !== id) && (over || !AsYouGoLogic.beforeSwap(state, id, after).length));
  }

  // ---- Whoever forgets ----
  /** Whoever comes in for `dropId` if the seat doesn't pick: the free one with the most points then, as every page says. `view`: the seat's copy. */
  static nextBest(view, playerId, after, dropId, n){
    // (Where what you paid holds: the dearest that fits, as an empty place is filled.)
    if(PaidLogic.on(view)){
      const seat = PaidLogic.seat(view, playerId, after);
      return seat ? Cap.dearest(Cap.shop({ ...seat, team: seat.team.filter(h => h.id !== dropId) })) : null;
    }
    const gone = AsYouGoLogic.letGo(view, playerId, after);
    const best = WaiverLogic.autoPick(view, { id: 'ep' + after }, playerId, n || 0, dropId, id => !gone.has(id) && !CompositionLogic.moveProblem(view, playerId, dropId, id), true);
    // (A cap takes the cheapest there is where nobody fits; somebody cheaper they can't have, and it takes nobody. Said here, or it'd be tried for ever.)
    return best && BudgetLogic.priced(view) && BudgetLogic.moveProblem(view, playerId, dropId, best) ? null : best;
  }
  /** Whoever a seat gets for `dropId` if nobody picks from here on: the best one free, or, where it goes in turn, the best left after whoever goes before them. */
  static ifNobody(state, playerId, after, dropId){
    if(!AsYouGoLogic.inTurn(state, 'replace')) return AsYouGoLogic.nextBest(GhostLogic.viewFor(state, playerId, after), playerId, after, dropId);
    const s = copyJson(state);
    for(const x of AsYouGoLogic.line(s, after, {})){
      const best = AsYouGoLogic.nextBest(GhostLogic.viewFor(s, x.playerId, after), x.playerId, after, x.dropId);
      if(x.playerId === playerId && x.dropId === dropId) return best;
      if(best) AsYouGoLogic.take(s, x.playerId, after, x.dropId, best, { via: 'auto' });
    }
    return null;
  }
  // A seat's places still empty as its next episode starts: the best one free in each. `late`: that episode has been played without them, so they count
  // from the one after. The moves made.
  static fillSeat(state, playerId, after, opts){
    if(PaidLogic.on(state)) return PaidLogic.fillSeat(state, playerId, after, opts);
    const made = [];
    for(let n = 0; n < 50; n++){
      const o = AsYouGoLogic.open(state, playerId, after);
      if(!o.count) break;
      const view = GhostLogic.viewFor(state, playerId, after);
      const best = AsYouGoLogic.nextBest(view, playerId, after, o.lossIds[0], n);
      const r = best ? AsYouGoLogic.take(state, playerId, after, o.lossIds[0], best, { ...opts, via: 'auto' }) : { error: 'nobody' };
      if(r.error) break;
      made.push(r.tx);
    }
    return made;
  }
  /** The episode whose start has closed everybody's turn, in a game played live (the latest that has begun), or null. */
  static begun(state, now){
    const t = now || Date.now();
    const on = (state.episodes || []).filter(e => inPlay(state, e.number) && (EpisodeLogic.hasResults(e) || closedForPlay(e, t))).sort((a, b) => b.number - a.number)[0];
    return on || null;
  }
  // The seats playing live whose places are still empty as an episode starts: [{ playerId, after }]. (A seat catching up, and every one in a game at your
  // own pace, has its own start: moveOn.)
  static unfilled(state, now){
    if(GhostLogic.ownPace(state) || gameOver(state)) return [];
    const ep = AsYouGoLogic.begun(state, now);
    if(!ep) return [];
    const after = ep.number - 1, turns = state.midSeason && state.midSeason.turns;
    if(turns && turns.since !== null && after < turns.since) return [];
    if(PaidLogic.on(state)) return PaidLogic.shortSeats(state, after).map(playerId => ({ playerId, after }));
    // Nobody's gone from a team by then: nothing to work out, on every read of the game.
    const at = StintLogic.at(state);
    if(!state.castaways.some(c => ownerListOf(c).length && at.gone(c, after))) return [];
    return WaiverLogic.movers(state).filter(id => {
      if(GhostLogic.isCatchingUp(state, id) || (GhostLogic.startFor(state, id) || Infinity) > after) return false;
      const o = AsYouGoLogic.open(state, id, after);
      return o.count > 0 && !!AsYouGoLogic.nextBest(GhostLogic.viewFor(state, id, after), id, after, o.lossIds[0]);
    }).map(playerId => ({ playerId, after }));
  }
  /** Live: everybody who hasn't picked by the time the next one starts gets the best one free, in the order they'd have picked in. The moves made. */
  static fill(state, now){
    const ep = AsYouGoLogic.begun(state, now);
    const late = !!ep && EpisodeLogic.hasResults(ep), opts = { late, at: new Date(now || Date.now()).toISOString() };
    if(!AsYouGoLogic.inTurn(state, 'replace')) return AsYouGoLogic.unfilled(state, now).flatMap(x => AsYouGoLogic.fillSeat(state, x.playerId, x.after, opts));
    const made = [];
    if(!AsYouGoLogic.unfilled(state, now).length) return made;
    for(let n = 0; n < 200; n++){
      let tx = null;
      for(const x of AsYouGoLogic.line(state, ep.number - 1)){
        const best = AsYouGoLogic.nextBest(GhostLogic.viewFor(state, x.playerId, ep.number - 1), x.playerId, ep.number - 1, x.dropId, n);
        tx = best ? AsYouGoLogic.take(state, x.playerId, ep.number - 1, x.dropId, best, { ...opts, via: 'auto' }).tx || null : null;
        if(tx) break;
      }
      if(!tx) break;
      made.push(tx);
    }
    return made;
  }
  // At your own pace: a seat moving on from `from` to `to` (it reveals, or jumps ahead) has each place filled as the episode after it starts. `at`: when.
  static moveOn(state, playerId, from, to, at){
    const made = [];
    if(!AsYouGoLogic.on(state)) return made;
    const start = (GhostLogic.startFor(state, playerId) || 1) - (PaidLogic.on(state) ? 1 : 0);
    for(let k = Math.max(from, start); k < to; k++) made.push(...AsYouGoLogic.fillSeat(state, playerId, k, at ? { at } : {}));
    return made;
  }
  // The step waiting at `now`, for WaiverLogic.due: a week this game had open before it went as you go is run out (its claims taken there and then); where
  // teams are one of a kind, a turn with somebody to replace is lined up ('line'), and whoever's turn has come is given who they picked ('settle'); then
  // anybody who forgot is filled in for.
  static due(state, now){
    const cur = WaiverLogic.current(state);
    if(cur) return cur.phase === 'open' ? 'process' : 'close';
    if(!AsYouGoLogic.on(state)) return null;
    const after = AsYouGoLogic.inTurn(state) ? AsYouGoLogic.turnNow(state) : null;
    if(after !== null){
      const q = AsYouGoLogic.queueOf(state, after);
      if(!q) return 'line';
      if(AsYouGoLogic.settles(state, after, now)) return 'settle';
    }
    return AsYouGoLogic.unfilled(state, now).length ? 'fill' : null;
  }
  /** The turn a one-of-a-kind game played live is in, if anything goes in turn in it: somebody has a place to fill, or a whole team's come free. The episode
   *  it's after, or null. */
  static turnNow(state){
    const after = gameOver(state) ? null : lastCompletedEpisode(state);
    if(after === null || !inPlay(state, after + 1)) return null;
    if(AsYouGoLogic.queueOf(state, after) || (AsYouGoLogic.swaps(state) && AsYouGoLogic.freedAt(state, after))) return after;
    // Nobody's gone from a team by then: nothing to work out, on every read of the game.
    const at = StintLogic.at(state);
    if(!state.castaways.some(c => ownerListOf(c).length && at.gone(c, after))) return null;
    return WaiverLogic.movers(state).some(id => (GhostLogic.startFor(state, id) || Infinity) <= after && AsYouGoLogic.open(state, id, after).count > 0) ? after : null;
  }

  // ---- A game that ran its weeks on the season as it stood (BACKLOG 130) ----
  // At your own pace a week used to run on the season's results, so seats have moves logged past where they are, made before anybody got there. Nobody has
  // played with them and nobody's seen them, so they're taken back: each seat chooses as it gets there. A move at or before the seat's own episode stands,
  // whoever made it, and with it every point played. The weeks go with them, once they're ahead of everybody. How many moves.
  static takeBackAhead(state){
    if(!AsYouGoLogic.on(state) || !GhostLogic.ownPace(state) || !state.midSeason) return 0;
    const markOf = new Map((state.players || []).map(p => [p.id, p.lateJoin && p.lateJoin.catchingUp && Number.isInteger(p.lateJoin.seenThrough) ? p.lateJoin.seenThrough : Infinity]));
    const ahead = (state.midSeason.log || []).filter(tx => Number.isInteger(tx.episode) && tx.episode > (markOf.has(tx.playerId) ? markOf.get(tx.playerId) : Infinity));
    [...ahead].reverse().forEach(tx => AsYouGoLogic.unmake(state, tx.id));
    const furthest = Math.max(-Infinity, ...(state.players || []).filter(p => !p.disabled).map(p => markOf.get(p.id)));
    const gone = new Set(ahead.map(tx => tx.id));
    if(state.midSeason.waivers) state.midSeason.waivers.periods = WaiverLogic.periods(state).filter(p => p.episode <= furthest).map(p => {
      if(!p.run || !p.run.results.some(r => p.episode > (markOf.get(r.playerId) ?? Infinity))) return p;
      return { ...p, autoFills: (p.autoFills || []).filter(id => !gone.has(id)), run: { ...p.run, results: p.run.results.filter(r => !(p.episode > (markOf.get(r.playerId) ?? Infinity))) } };
    });
    return ahead.length;
  }
}

// ---------- EpisodeLogic: episodes + eliminations ----------
class EpisodeLogic {
  // The shape of a new episode, in ONE place. add(), ensureUpcoming() and the wiki import all create
  // episodes, and they used to each spell out this literal -- so a new per-episode field had to be
  // remembered in three places or it would be missing from episodes created by two of the three
  // paths. Creating through here also always carries lineups forward, which is what the Active Roster
  // league type expects of any episode however it came to exist.
  static create(state, number, postMerge){
    // `events` is eliminations; `exiled` is the inert who-was-sent-away record (see addExiled);
    // `roles` is who took on a secret role this episode (see RoleLogic); `groups` is who changed tribe
    // or team (see GroupLogic).
    const ep = { id:Core.uid('ep'), number, postMerge: !!postMerge, events:[], exiled:[], roles:[], groups:[], bets:[], picks:[], scoringEvents:[], lineups:{}, lineupsLocked:false };
    state.episodes.push(ep);
    // Active Roster: start this episode's lineups from the previous one's so players adjust rather
    // than retype. No-op for every other league type (nothing has lineups to carry).
    ActiveRosterLogic.carryForwardLineups(state, ep.id);
    return ep;
  }
  static add(state){
    const maxNum = state.episodes.length ? Math.max(...state.episodes.map(e=>e.number)) : 0;
    const previousEp = state.episodes.find(e=>e.number===maxNum);
    // Once the season hits the merge, every later episode is post-merge too — carry the flag forward.
    return EpisodeLogic.create(state, maxNum+1, previousEp ? previousEp.postMerge : false);
  }
  // An episode "has results" once anything that happened in it is recorded: an elimination, a
  // scoring event, an exile, a role or a group change, or the word that nobody went home (`noExit`,
  // docs/PLAN-new-design.md step 6c: a shared fact the season sync applies). That's what "this
  // episode has been played" means everywhere below.
  static hasResults(ep){
    return !!ep && (!!ep.noExit || (ep.events||[]).length > 0 || (ep.scoringEvents||[]).length > 0 || (ep.exiled||[]).length > 0 || (ep.returns||[]).length > 0
      || (ep.roles||[]).length > 0 || (ep.groups||[]).length > 0 || (ep.props||[]).length > 0
      // L3 part 2: a game scored by a sport's stats, once its game's lines are in (StatsLogic.stamp); part 2c, any game reading a
      // sport's, once its game is final.
      // Step 1.1, part 2: not a week in progress (its lines so far count in the scoring walk alone, as early results: resultsStage),
      // so its lineups, this week's choice, a waiver week and a move's episode all go on as before its last game is final.
      || (!!ep.statLines && typeof ep.statLines === 'object' && ep.statEarly !== true) || ep.gameFinal === true
      // docs/PLAN-story-games.md: a story's episode that's aired, on a game asking about each. Nobody goes home in a story, so there's nothing
      // to wait for: the game goes on to the next one, and what it asked is settled by its own answers.
      || ep.been === true);
  }
  // Nobody went home in this episode (on), or that's taken back (off). Only the season sync's shared
  // "nobody went home" fact sets it (decision-apply.ts).
  static setNoExit(state, epId, on){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return false;
    if(on) ep.noExit = true;
    else delete ep.noExit;
    return true;
  }
  // Results arrive in stages (docs/PLAN-new-design.md step 2): 'early' while only who went home is in (a quick
  // check: Survival Pool and Outlast settle, Weekly Lineup scores so far), 'final' once the full results are
  // (every scoring moment). Null with nothing in yet. The mark (ep.resultsStage = 'early') is set by whoever
  // applies the early results and taken off when the full ones are applied; absent means final, which is every
  // episode from before stages existed and any entered by hand.
  // A sport's week in progress is early (`ep.statEarly`, StatsLogic.stamp: its games final so far, the rest to play), though it
  // hasn't results yet (hasResults): only the scoring walk reads it (ScoringLogic.walk: its points so far, never head to head's).
  static resultsStage(ep){
    if(EpisodeLogic.inProgress(ep)) return 'early';
    if(!EpisodeLogic.hasResults(ep)) return null;
    return ep.resultsStage === 'early' ? 'early' : 'final';
  }
  // A sport's week in progress (docs/PLAN-sports-ready.md step 1.1, part 2): some of its games final, the rest to play.
  static inProgress(ep){ return !!ep && ep.statEarly === true && !!ep.statLines && typeof ep.statLines === 'object'; }
  static setResultsStage(state, epId, stage){
    const ep = state.episodes.find(e => e.id === epId);
    if(!ep) return false;
    if(stage === 'early') ep.resultsStage = 'early';
    else delete ep.resultsStage;
    return true;
  }
  // Whether THIS league has started playing -- the League Settings lock on show, league type and
  // ownership, which exists so a switch can't orphan what the league has done in its current setup:
  // a draft, Pick'em picks, Active Roster lineups.
  //
  // Episode results deliberately DON'T count. They arrive from the season's admin decisions the
  // moment a live league picks a season that has already aired, and they mean the same thing under
  // every league type -- counting them locked League Type before a new league had even chosen one.
  // (Changing the show or season takes back the old season's applied results; see the settings route.)
  static seasonUnderway(state){
    // (Where what you paid holds there's no draft to start: from the first team anybody picks.)
    if(PaidLogic.on(state) ? PaidLogic.picked(state) || BlindDraftLogic.isRevealed(state) : DraftLogic.isStarted(state)) return true;
    return state.episodes.some(ep =>
      (ep.picks||[]).length > 0 || Object.values(ep.lineups||{}).some(ids => (ids||[]).length > 0));
  }
  // Live mode's half of ensureNextEpisode: the latest episode is the upcoming one until it has
  // results, then the next one is created. Stops once the season is over (seasonEnded: a winner is
  // crowned by the format's winner exit method -- Survivor's is Sole Survivor -- or, where nobody wins,
  // nobody is left).
  static ensureUpcoming(state){
    if(gameOver(state)) return false;
    const maxNum = state.episodes.length ? Math.max(...state.episodes.map(e=>e.number)) : 0;
    const latest = state.episodes.find(e=>e.number===maxNum);
    if(latest && !EpisodeLogic.hasResults(latest)) return false;
    EpisodeLogic.create(state, maxNum+1, latest ? latest.postMerge : false);
    return true;
  }
  // THE rule: there is always an episode to play next, so bets, picks and lineups always have
  // somewhere to go without anyone creating an episode by hand. Enforced server-side after every
  // league write (withLeagueLock), at league creation, and on load for leagues that predate it.
  //
  //   catching up -- the next episode is the one after the reveal pointer: it exists (so it can be
  //                  bet on) but its results stay hidden until it's revealed. Revealing it creates
  //                  the one after.
  //   live        -- the latest episode, until it has results; then the next one (ensureUpcoming).
  //
  // Once the season is over (a winner crowned, or, where nobody wins, nobody left) nothing more is
  // created, and any trailing episode that is completely empty (no results, bets or picks) and
  // numbered after the finale is removed -- the reveal of the finale creates a "next" episode before
  // anyone has confirmed the winner, and it shouldn't outlive that. Returns true if it changed anything.
  static ensureNextEpisode(state){
    if(!Array.isArray(state.episodes)) state.episodes = [];
    // A game over a span that's over makes no more episodes (its season's results still arrive as they're accepted).
    if(!seasonEnded(state) && gameOver(state)) return false;
    if(seasonEnded(state)){
      const finale = finaleEpisodeOf(state);
      if(!finale) return false;
      const before = state.episodes.length;
      state.episodes = state.episodes.filter(e =>
        e.number <= finale.number || EpisodeLogic.hasResults(e) || (e.bets||[]).length > 0 || (e.picks||[]).length > 0);
      return state.episodes.length !== before;
    }
    const revealed = RevealLogic.revealedThrough(state);
    if(revealed !== null){
      const next = revealed + 1;
      if(state.episodes.some(e => e.number === next)) return false;
      const prev = state.episodes.find(e => e.number === revealed);
      EpisodeLogic.ensureEpisodeNumber(state, next, prev ? prev.postMerge : false);
      return true;
    }
    return EpisodeLogic.ensureUpcoming(state);
  }
  // ---------- wiki import: eliminations and scoring events (connector phase 2) ----------
  // Both of these are the apply half of a reviewed proposal (db/wiki-sync.js -> wiki_proposals ->
  // commissioner confirms). Both are ADDITIVE and IDEMPOTENT, for the same reason applyCastImport is:
  // re-running a scheduled import, or applying a second proposal that overlaps the first, must never
  // rewrite what's already there. Anything already recorded is reported as skipped, not replaced.
  //
  // Names are resolved HERE rather than being baked into the proposal as ids, matching cast import:
  // a proposal can sit pending while the cast changes, and a stale id would be silently wrong where a
  // stale name simply fails to resolve and gets reported.

  // Finds the league's episode with this number, creating it (and any gap before it) if missing.
  // Episodes are created in ascending order so postMerge and lineup carry-forward both inherit from
  // the right predecessor.
  static ensureEpisodeNumber(state, number, postMerge, created){
    const existing = state.episodes.find(e => e.number === number);
    if(existing) return existing;
    const maxNum = state.episodes.length ? Math.max(...state.episodes.map(e=>e.number)) : 0;
    for(let n = maxNum + 1; n <= number; n++){
      const prev = state.episodes.find(e => e.number === n - 1);
      // A filled gap inherits its predecessor's merge state; the requested episode uses what the
      // proposal says, since that's the one the wiki actually told us about.
      const flag = n === number ? postMerge : (prev ? prev.postMerge : false);
      const ep = EpisodeLogic.create(state, n, flag);
      if(created) created.push(ep.number);
    }
    return state.episodes.find(e => e.number === number);
  }

  static applyEliminationsImport(state, proposal){
    const result = { episodesCreated: [], eliminations: [], skipped: [], unresolved: [] };
    // Ascending, because addElimination assigns placementOrder sequentially from what's already
    // recorded -- applying episode 7 before episode 3 would invert the finishing order.
    const episodes = [...(proposal.episodes || [])].sort((a,b) => a.number - b.number);
    episodes.forEach(pe => {
      if(!pe || typeof pe.number !== 'number') return;
      const ep = EpisodeLogic.ensureEpisodeNumber(state, pe.number, pe.postMerge, result.episodesCreated);
      if(pe.title && !ep.title) ep.title = pe.title;
      if(pe.airDate && !ep.airDate) ep.airDate = pe.airDate;
      (pe.eliminations || []).forEach(el => {
        const { castaway } = Core.findCastawayByName(state, el && el.name);
        if(!castaway){ result.unresolved.push(String((el && el.name) || '?')); return; }
        // Already out -- from an earlier import, or entered by hand. Either way, leave it alone: its
        // placementOrder and exitEpisodeId are already correct and re-recording would double-count.
        // (Somebody back in the game since can leave again.)
        if(!EpisodeLogic.addElimination(state, ep.id, castaway.id, el.method)){ result.skipped.push(castaway.name); return; }
        result.eliminations.push({ episode: ep.number, name: castaway.name, method: el.method });
      });
    });
    return result;
  }

  static applyScoringEventsImport(state, proposal){
    const result = { episodesCreated: [], events: [], skipped: [], unresolved: [] };
    const episodes = [...(proposal.episodes || [])].sort((a,b) => a.number - b.number);
    episodes.forEach(pe => {
      if(!pe || typeof pe.number !== 'number') return;
      const ep = EpisodeLogic.ensureEpisodeNumber(state, pe.number, pe.postMerge, result.episodesCreated);
      (pe.events || []).forEach(sev => {
        const { castaway } = Core.findCastawayByName(state, sev && sev.name);
        if(!castaway){ result.unresolved.push(String((sev && sev.name) || '?')); return; }
        // Idempotency is per (episode, type, castaway): the same person can legitimately have two
        // different event types in one episode, but not the same one twice.
        const already = (ep.scoringEvents || []).some(x => x.type === sev.type && x.castawayId === castaway.id);
        if(already){ result.skipped.push(`${castaway.name} (${sev.type}, ep ${ep.number})`); return; }
        // addEvent rejects a type that isn't in the format's catalog, so an unknown type can't land
        // here even if it survived the connector's own validation. `units`: a count research reported.
        const added = ActiveRosterLogic.addEvent(state, ep.id, sev.type, castaway.id, sev.units);
        if(added) result.events.push({ episode: ep.number, name: castaway.name, type: sev.type });
        else result.skipped.push(`${castaway.name} (unknown event type "${sev.type}")`);
      });
    });
    return result;
  }

  static renumberPlacements(state){
    const eliminated = state.castaways.filter(c=>c.status==='eliminated' && typeof c.placementOrder==='number');
    eliminated.sort((a,b)=>a.placementOrder-b.placementOrder);
    eliminated.forEach((c,i)=> c.placementOrder = i+1);
  }
  static remove(state, epId){
    const ep = state.episodes.find(e=>e.id===epId);
    if(ep){
      ep.events.forEach(ev=>{
        const c = Core.getCastaway(state, ev.castawayId);
        if(c){ c.status='active'; c.placementOrder=null; c.exitMethod=null; c.exitEpisodeId=null; c.replenishClaimed=false; }
      });
    }
    state.episodes = state.episodes.filter(e=>e.id!==epId);
    EpisodeLogic.renumberPlacements(state);
    StintLogic.settle(state);
  }
  static update(state, epId, field, value){ const ep=state.episodes.find(e=>e.id===epId); if(ep) ep[field]=value; }
  static nextPlacementOrder(state){
    const used = state.castaways.filter(c=>typeof c.placementOrder==='number').map(c=>c.placementOrder);
    return (used.length ? Math.max(...used) : 0) + 1;
  }
  // `juryVotes`: for a finalist (lost Final Tribal, or won it), the jury votes they received --
  // Survivor scores each one (format.impliedEvents). Omitted when unknown or not a finalist.
  // Somebody already out can't leave again (their first exit stands) unless they came back between the two. True when it went in.
  static canLeave(state, ep, c, method){
    const back = !!c.stints || (state.episodes || []).some(e => (e.returns || []).some(r => r.castawayId === c.id));
    if(!back) return c.status !== 'eliminated';
    return !(ep.events || []).some(ev => ev.castawayId === c.id) && StintLogic.fits(state, ep, c.id, method || 'Other');
  }
  static addElimination(state, epId, castawayId, method, juryVotes){
    const ep = state.episodes.find(e=>e.id===epId);
    const c = Core.getCastaway(state, castawayId);
    if(!ep || !c || !EpisodeLogic.canLeave(state, ep, c, method)) return false;
    const order = EpisodeLogic.nextPlacementOrder(state);
    c.status='eliminated'; c.placementOrder=order; c.exitMethod=method; c.exitEpisodeId=epId;
    const ev = {castawayId, method};
    if(Number.isInteger(juryVotes) && juryVotes >= 0) ev.juryVotes = juryVotes;
    ep.events.push(ev);
    StintLogic.settle(state);
    return true;
  }
  // Somebody who'd left comes back into the game in this episode (docs/PLAN-returns.md): only from a result that says so, and only
  // someone whose exit is recorded, before it or in it. False when it can't be right. They're in from this episode's end: whoever
  // drafts, picks or claims can take them from the next one, and a team that never replaced them still has them.
  static addReturn(state, epId, castawayId){
    const ep = state.episodes.find(e=>e.id===epId);
    const c = Core.getCastaway(state, castawayId);
    if(!ep || !c) return false;
    if((ep.returns || []).some(r => r.castawayId === castawayId)) return true;
    if(!StintLogic.fits(state, ep, castawayId)) return false;
    ep.returns = [...(ep.returns || []), { castawayId }];
    StintLogic.settle(state);
    return true;
  }
  static removeReturn(state, epId, castawayId){
    const ep = state.episodes.find(e=>e.id===epId);
    if(!ep || !(ep.returns || []).some(r => r.castawayId === castawayId)) return;
    ep.returns = ep.returns.filter(r => r.castawayId !== castawayId);
    if(!ep.returns.length) delete ep.returns;
    StintLogic.settle(state);
  }
  // Sets (or clears, with null) a recorded elimination's jury votes -- research can know them after
  // the elimination itself was applied.
  static setJuryVotes(state, epId, castawayId, juryVotes){
    const ep = state.episodes.find(e=>e.id===epId);
    const ev = ep && (ep.events||[]).find(e => e.castawayId === castawayId);
    if(!ev) return false;
    if(Number.isInteger(juryVotes) && juryVotes >= 0) ev.juryVotes = juryVotes;
    else delete ev.juryVotes;
    return true;
  }
  static removeElimination(state, epId, castawayId){
    const ep = state.episodes.find(e=>e.id===epId);
    const c = Core.getCastaway(state, castawayId);
    if(!ep || !c) return;
    ep.events = ep.events.filter(ev=>ev.castawayId!==castawayId);
    c.status='active'; c.placementOrder=null; c.exitMethod=null; c.exitEpisodeId=null; c.replenishClaimed=false;
    EpisodeLogic.renumberPlacements(state);
    // Only this exit: any other of theirs stands, as the episodes have it.
    StintLogic.settle(state);
  }
  // Exile Island and its equivalents: sent away from their tribe for an episode, still very much in
  // the game. This records the fact and nothing else: no owner change, no tribe change, no
  // placement. The one thing that reads ep.exiled is the format's impliedEvents (Survivor's
  // wentToExile), which a league scores at whatever it chooses -- 0 by default.
  //
  // Why 0 by default: what exile is WORTH is a live question (the twist is new this season and its
  // effect on the game isn't settled), and the wiki connector -- an extraction tool -- is the wrong
  // place to invent an answer. Recording it as a fact means that when a league does settle on a
  // value, the history is already sitting in state instead of needing every past episode re-read.
  // It's also the honest reason a castaway can show up in an episode's wiki data without being
  // eliminated, which is exactly the confusion that produced the season 51 misread.
  static addExiled(state, epId, castawayId){
    const ep = state.episodes.find(e=>e.id===epId);
    const c = Core.getCastaway(state, castawayId);
    if(!ep || !c) return;
    ep.exiled = ep.exiled || [];
    if(ep.exiled.some(x=>x.castawayId===castawayId)) return;
    ep.exiled.push({castawayId, at: new Date().toISOString()});
  }
  static removeExiled(state, epId, castawayId){
    const ep = state.episodes.find(e=>e.id===epId);
    if(!ep) return;
    ep.exiled = (ep.exiled||[]).filter(x=>x.castawayId!==castawayId);
  }
}

// ---------- BetLogic: side bets + predictions ----------
// A prediction is worth 1 to MAX_BET_POINTS (whole points). Predictions are near coin flips, so the
// spread they add to the standings grows with their value: at about one a week, 3 points each puts
// predictions at roughly a quarter of what decides a Classic league -- a real side game, not the
// decider -- while an uncapped 10-pointer would put a quarter of the league on a single question.
// The game spec's (extras.bets: one definition).
const MAX_BET_POINTS = Spec.MAX_BET_POINTS;
const clampBetPoints = Spec.clampBet;
class BetLogic {
  // A bet's lock (A4): its episode's, as a lineup's (closedForPlay: at its start, unless whoever runs the game kept it open
  // or locked it early), and for good once it has results. Nothing is bet, guessed or taken back after it.
  static closed(ep){ return !!ep && (closedForPlay(ep) || EpisodeLogic.hasResults(ep)); }
  // A bet goes on an episode this game plays (inPlay): one before its start or after a span's last episode would never pay.
  // Never once it's locked.
  static add(state, epId, label, points, createdByPlayerId){
    const ep = state.episodes.find(e=>e.id===epId);
    if(!ep || !label || !inPlay(state, ep.number) || KnockoutLogic.endedBefore(state, ep.number) || BetLogic.closed(ep)) return;
    ep.bets = ep.bets || [];
    const bet = { id: Core.uid('bet'), label, points: clampBetPoints(points), predictions: [], createdByPlayerId: createdByPlayerId || null };
    ep.bets.push(bet);
    return bet;
  }
  // Only a prediction's wording and value are editable -- never its id or the guesses on it.
  static update(state, epId, betId, field, value){
    const ep = state.episodes.find(e=>e.id===epId);
    const bet = ep && (ep.bets||[]).find(b=>b.id===betId);
    if(!bet) return;
    if(field === 'points') bet.points = clampBetPoints(value);
    else if(field === 'label' && typeof value === 'string' && value.trim()) bet.label = value.trim();
  }
  static remove(state, epId, betId){
    const ep = state.episodes.find(e=>e.id===epId);
    if(ep) ep.bets = ep.bets.filter(b=>b.id!==betId);
  }
  // A guess on a bet this game plays (one on an episode now outside its span, its start moved past it, never pays), until
  // its episode locks.
  static addPrediction(state, epId, betId, playerId, guess){
    const ep = state.episodes.find(e=>e.id===epId);
    const bet = ep && (ep.bets||[]).find(b=>b.id===betId);
    if(!bet || !guess || !inPlay(state, ep.number) || KnockoutLogic.endedBefore(state, ep.number) || BetLogic.closed(ep)) return;
    bet.predictions = bet.predictions || [];
    const pred = { id: Core.uid('pred'), playerId, guess, correct: null };
    bet.predictions.push(pred);
    return pred;
  }
  // Taken back only until its episode locks.
  static removePrediction(state, epId, betId, predId){
    const ep = state.episodes.find(e=>e.id===epId);
    const bet = ep && (ep.bets||[]).find(b=>b.id===betId);
    if(bet && !BetLogic.closed(ep)) bet.predictions = bet.predictions.filter(p=>p.id!==predId);
  }
  // Which episode a new side bet belongs to when someone proposes one from the Overview: the one
  // about to be played. A league catching up bets on the next episode it hasn't revealed yet; a live
  // league bets on its latest episode. Returns a NUMBER, not an episode, because in a brand-new league
  // there may be no episode at all yet -- see addToUpcoming.
  // Live, never past the one after the latest with results: an episode made ahead of that (a game's start moved later
  // makes every episode up to it, and the start can move back) is still to come, not this week's.
  static upcomingEpisodeNumber(state){
    const next = RevealLogic.nextEpisode(state);
    if(next !== null) return next;
    const nums = state.episodes.map(e=>e.number);
    return nums.length ? Math.min(Math.max(...nums), SpoilerLogic.latestWithResults(state) + 1) : 1;
  }
  // The episode a bet proposed now goes on: the one about to be played, never before the game's start (a game that
  // starts later takes bets on its first episode, as currentEpisode asks for its picks), and null once a span's last
  // episode is past (docs/BACKLOG.md item 10: a bet after the end went on a later episode and never paid), or the game is
  // over (gameOver: its last episode has results, which a live league's latest episode can be until the next is made).
  static target(state){
    return gameOver(state) ? null : currentEpisodeNumber(state);
  }
  // Proposing a bet from the Overview. Creates the target episode first if it doesn't exist -- a new
  // league has no episodes until the first one is opened or revealed, and a bet proposed before then
  // used to have nothing to attach to and failed with a bare "Request failed". Nothing once the game is over.
  static addToUpcoming(state, label, points, createdByPlayerId){
    const number = BetLogic.target(state);
    if(number === null) return;
    const ep = EpisodeLogic.ensureEpisodeNumber(state, number, false);
    return BetLogic.add(state, ep.id, label, points, createdByPlayerId);
  }
  // `by`: the seat (or user) of whoever marked it by hand, recorded on the bet (`settledBy`) so the page can say who settled it,
  // or who changed the AI's call (BACKLOG 87). Once a person has marked a bet, the AI never settles it again (aiMaySettle).
  static setPredictionCorrect(state, epId, betId, predId, value, by){
    const ep = state.episodes.find(e=>e.id===epId);
    const bet = ep && (ep.bets||[]).find(b=>b.id===betId);
    const pred = bet && bet.predictions.find(p=>p.id===predId);
    if(!pred) return;
    pred.correct = value===true || value==='true' ? true : (value===false || value==='false' ? false : null);
    if(by) bet.settledBy = String(by);
  }

  // ---- the AI settles side bets (BACKLOG 87, the user's decision 2026-11-15) ----
  // With an episode's final results the AI settles each of its bets from the episode's research, which is asked every open bet
  // (db/episode-research.js openBetsFor) and answers which guesses are right. Whoever runs the game can change any mark; theirs
  // wins, and the AI never settles that bet again. A bet the research couldn't settle stays open for them and counts for nothing
  // until it is: no answer, an answer it wasn't sure of (low: "pieced together, or judged from a name alone"), or a call it was
  // never shown (a league catching up when the research ran isn't asked), whose rightness it can't have judged.
  // How a bet's wording is matched to its research answer: case, spacing and trailing punctuation don't make it another question
  // (db/episode-research.js betKey reads this one).
  static key(label){
    return String(label || '').toLowerCase().replace(/\s+/g, ' ').replace(/[\s?.!]+$/, '').trim();
  }
  // Nobody has marked it by hand: never marked, or marked by the AI. A bet marked before settledBy was recorded was marked by hand.
  static aiMaySettle(bet){
    if(!bet) return false;
    if(bet.settledBy) return bet.settledBy === 'ai';
    return !(bet.predictions || []).some(p => p.correct === true || p.correct === false);
  }
  /**
   * Settles one bet from the research's answer `a` ({ answer, guesses, correctGuesses, evidence, confidence }, as
   * db/episode-research.js betAnswersFrom stores it). Records the AI's call on the bet (`bet.ai`, which the page shows beside the
   * marks or in the Settle box) and, when it's sure, marks every call. 'settled', 'suggested' (recorded, not marked), or null
   * (nothing changed: a bet a person marked, no calls on it, or the same answer it already has).
   */
  static settleByAI(state, epId, betId, a, at){
    const ep = state.episodes.find(e=>e.id===epId);
    const bet = ep && (ep.bets||[]).find(b=>b.id===betId);
    const preds = (bet && bet.predictions) || [];
    if(!bet || !a || !preds.length || !BetLogic.aiMaySettle(bet)) return null;
    const norm = g => String(g || '').trim().toLowerCase();
    const answer = a.answer == null || !String(a.answer).trim() ? null : String(a.answer).trim();
    const right = new Set(answer === null ? [] : (a.correctGuesses || []).map(norm));
    const shown = new Set((a.guesses || []).map(norm));
    const confidence = ['high', 'medium', 'low'].includes(a.confidence) ? a.confidence : 'low';
    const sure = answer !== null && confidence !== 'low' && preds.every(p => shown.has(norm(p.guess)));
    const call = {
      answer,
      right: preds.filter(p => right.has(norm(p.guess))).map(p => p.guess),
      evidence: answer === null ? null : (a.evidence || null),
      confidence,
      settled: sure,
    };
    const was = bet.ai ? { ...bet.ai } : null;
    if(was) delete was.at;
    const marks = preds.map(p => p.correct);
    if(sure) preds.forEach(p => { p.correct = right.has(norm(p.guess)); });
    // A later answer it isn't sure of takes back the marks its earlier one made (nobody else made them).
    else if(bet.settledBy === 'ai'){ preds.forEach(p => { p.correct = null; }); delete bet.settledBy; }
    const same = was && JSON.stringify(was) === JSON.stringify(call) && preds.every((p, i) => p.correct === marks[i]);
    if(same) return null;
    bet.ai = { ...call, at: at || new Date().toISOString() };
    if(sure) bet.settledBy = 'ai';
    return sure ? 'settled' : 'suggested';
  }
  /**
   * Who settled a bet, for the page: 'ai' (the AI's marks stand), 'changed' (the AI settled it and a person changed a mark: `by`
   * is who), 'person' (a person settled one the AI didn't: `by`), or null (not every call is marked, or marked before any of this
   * was recorded). Read from the marks, so a person who taps a mark and taps it back hasn't changed the AI's call.
   */
  static decision(bet){
    const preds = (bet && bet.predictions) || [];
    if(!preds.length || preds.some(p => p.correct !== true && p.correct !== false) || !bet.settledBy) return null;
    const ai = bet.ai && bet.ai.settled ? bet.ai : null;
    const agrees = ai && preds.every(p => p.correct === (ai.right || []).some(g => g.trim().toLowerCase() === String(p.guess || '').trim().toLowerCase()));
    if(bet.settledBy === 'ai') return { by: 'ai', who: null };
    if(ai) return agrees ? { by: 'ai', who: null } : { by: 'changed', who: bet.settledBy };
    return { by: 'person', who: bet.settledBy };
  }
}

// ---------- FinaleLogic ----------
class FinaleLogic {
  static getOrCreatePrediction(state, playerId){
    let fp = state.finalePredictions.find(f=>f.playerId===playerId);
    if(!fp){ fp = {playerId, top3:[null,null,null], winner:null}; state.finalePredictions.push(fp); }
    return fp;
  }
  static setPick(state, playerId, idx, value){
    const fp=FinaleLogic.getOrCreatePrediction(state,playerId);
    // The same castaway can't fill two Top-3 slots -- ScoringLogic counts each slot independently,
    // so a duplicate would double-count one person's correct guess.
    if(value && fp.top3.some((id,i)=>i!==idx && id===value)) return;
    fp.top3[idx]=value;
  }
  static setWinnerPick(state, playerId, value){ const fp=FinaleLogic.getOrCreatePrediction(state,playerId); fp.winner=value; }
  // The finale's real answers come from the results (AnswerLogic.finaleActual, step A4): state.finaleActual, where whoever
  // ran the game used to type them in, is read by nothing now.
}

// ---------- AnswerLogic: a game's questions (docs/PLAN-start-a-game-gpt.md step A4) ----------
// The spec's `ask` (game-spec schema.js): a draft's finale predictions and (C2 part 4c) its own questions after them, Weekly Calls'
// calls (Call it's, graded in src/lib/server/calls.ts) or a game of questions' own. Graded from the league's own results, as the
// viewer's state says them (pass the spoiler guard's view, and nothing past their mark is graded), by game-spec answers.js; never
// stored. Answers to a game of questions, and to a draft's own questions, live in game_answers (src/lib/server/answers.ts reads them
// in); a draft's finale predictions in state.finalePredictions, where classic's finale panel writes them.
class AnswerLogic {
  // What the results say, for grading (answers.js's facts): the game's own episodes with results (who went home in each,
  // who was still in at its start and the group each person was on in it; once the full results are in, every moment's
  // count, who each one happened to and how many times, and everyone's secret role as of it), the season's winner and, once
  // it's over, the order everyone finished in. All of it from the state it's given: the viewer's copy (the spoiler guard's
  // view) has no swap, role or result past their mark, so none is graded or named.
  static facts(state){
    const span = gameOf(state).span;
    const from = Spec.spanStart(span);
    const episodes = new Map();
    const eps = [...(state.episodes || [])].sort((a, b) => a.number - b.number);
    const stints = StintLogic.at(state);
    const cast = state.castaways || [];
    // Each person's group episode by episode: where they started (GroupLogic: startTribeId once they've moved), then each
    // change an episode recorded (a swap, the merge), from that episode on.
    const group = new Map(cast.map(c => [c.id, (c.startTribeId !== undefined ? c.startTribeId : c.tribeId) || null]));
    // Each person's secret role the same way (RoleLogic.roleOf, in one pass): the latest an episode recorded, else the default.
    const roles = formatOf(state).roles;
    const role = new Map();
    // B0 (PLAN-create-a-game.md): the ways out the show's votes cause, for who was voted out in each episode and the votes against
    // them (a question on the next one voted out).
    const voteExits = BountyLogic.exitsOf(state);
    eps.forEach(ep => {
      const before = new Map(group);
      (ep.groups || []).forEach(g => group.set(g.castawayId, g.tribeId || null));
      (ep.roles || []).forEach(r => role.set(r.castawayId, r.role));
      if(!inPlay(state, ep.number)) return;
      const stage = EpisodeLogic.resultsStage(ep);
      if(!stage) return;
      // Still in at its start: nobody who left in an episode before it.
      const stillIn = cast.filter(c => !stints.goneBefore(c, ep.number)).map(c => c.id);
      // Who it could have been, before it: a bet paying by how likely it is goes by how many (AnswerLogic.couldBe, the same before it airs).
      const late = ComeInLogic.later(state, ep.number - 1);
      const could = stillIn.filter(id => !late.has(id));
      // Who went home in it, as a pool grades it (R1 part 3, nightOf): its exits but a winner's, and on the winner's night
      // anyone else still in whose exit isn't recorded.
      const night = nightOf(state, ep);
      const out = [...night.gone, ...(night.won.size ? stillIn.filter(id => !night.won.has(id) && !night.gone.has(id)) : [])];
      // How each of them left, for a question that counts only some ways out (docs/PLAN-at-risk.md).
      const ways = new Map((ep.events || []).filter(e => e && night.gone.has(e.castawayId)).map(e => [e.castawayId, e.method]));
      let events = null;
      let who = null;
      let roleOf = null;
      let points = null;
      if(stage === 'final'){
        events = new Map();
        who = new Map();
        points = new Map();
        // (One that stands in for another says that one happened too: votes cancelled to save somebody were votes cancelled.)
        const instead = new Map(formatOf(state).events.filter(d => d.instead).map(d => [d.id, d.instead]));
        ActiveRosterLogic.episodeEvents(state, ep).forEach(ev => {
          const n = Number.isFinite(ev.units) && ev.units > 0 ? ev.units : 1;
          (instead.has(ev.type) ? [ev.type, instead.get(ev.type)] : [ev.type]).forEach(type => {
            events.set(type, (events.get(type) || 0) + n);
            if(!ev.castawayId) return;
            if(!who.has(type)) who.set(type, new Map());
            const m = who.get(type);
            m.set(ev.castawayId, (m.get(ev.castawayId) || 0) + n);
          });
          if(!ev.castawayId) return;
          // Each person's points by the game's rules (A8: a points leaderboard), as the engine scores a moment.
          points.set(ev.castawayId, (points.get(ev.castawayId) || 0) + ActiveRosterLogic.eventPoints(state, ev, ep.number));
        });
        roleOf = new Map(roles ? cast.map(c => [c.id, role.has(c.id) ? roles.roleFor(role.get(c.id)) : roles.default]) : []);
      }
      // Who was voted out, in the results' order, and the votes against them from research's record when it's sure and names the
      // same people (bounties read it the same way: BountyLogic.votesAt); left out while there's no record.
      const votedOut = [];
      (ep.events || []).forEach(e => { if(e && e.castawayId && voteExits.has(e.method) && !votedOut.includes(e.castawayId)) votedOut.push(e.castawayId); });
      const rec = ep.voteRecord;
      let votesAgainst;
      if(rec){
        const said = new Set(Array.isArray(rec.out) ? rec.out : []);
        const agrees = rec.sure === true && Array.isArray(rec.votes) && said.size === votedOut.length && votedOut.every(id => said.has(id));
        votesAgainst = agrees ? new Map() : null;
        if(agrees) rec.votes.forEach(v => { if(Array.isArray(v) && v[0] !== v[1]) votesAgainst.set(v[1], (votesAgainst.get(v[1]) || 0) + 1); });
      }
      // Who came back into the game in it and was still in at its end (docs/PLAN-returns.md).
      const back = (ep.returns || []).map(r => r.castawayId).filter(id => !stints.gone(Core.getCastaway(state, id), ep.number));
      episodes.set(ep.number, { out, ...(back.length ? { back } : {}), ways, events, who, in: stillIn, of: could.length, teams: new Set(could.map(id => before.get(id)).filter(Boolean)).size, groups: new Map(group), roles: roleOf, points, votedOut, ...(votesAgainst === undefined ? {} : { votesAgainst }) });
    });
    const winner = seasonWinner(state);
    const ended = seasonEnded(state);
    // The episode the season ended in (A11 part 2b: what was known through an episode, answers.js factsThrough).
    const finaleEp = ended ? finaleEpisodeOf(state) : null;
    // Where each phase started (A7: state.phaseStarts, recorded from the season's confirmed starts), once the viewer has seen
    // that episode: a start confirmed ahead, or past their mark, says nothing yet.
    const seen = SpoilerLogic.latestWithResults(state);
    const starts = state.phaseStarts || {};
    const phases = new Map(Object.entries(starts).filter(([, n]) => Number.isInteger(n) && n <= seen));
    // The game's phase windows (state.phaseWindows), in order, each with the start it opened for: one ends where the next opens,
    // once the viewer has seen that next phase begin.
    const windows = Object.entries(state.phaseWindows || {})
      .filter(([, at]) => Number.isInteger(at))
      .map(([phase, at]) => ({ phase, at, from: Number.isInteger(starts[phase]) ? starts[phase] : at }))
      .sort((a, b) => a.at - b.at);
    return {
      from, to: Spec.spanEnd(span), over: gameOver(state), episodes,
      winner: winner ? winner.id : null, ended, order: ended ? AnswerLogic.finishOrder(state) : null,
      endedAt: finaleEp ? finaleEp.number : null,
      names: new Map(cast.map(c => [c.id, c.name])),
      groupNames: new Map((state.tribes || []).map(t => [t.id, t.name])),
      phases, windows, seen,
      startIn: AnswerLogic.startIn(state),
      // A bet paying by who keeps doing it (ask[].record): the likeliest person's chance going into an episode, from the episodes before it.
      likeliest: (q, at) => AnswerLogic.likeliest(state, q, at),
      // C7 part 2: a card the bot chooses, each episode's choice (none for any other game); A14 part 6, or a host writes.
      ...(Spec.chosenCard(Spec.cardOf(gameOf(state))) ? { cardChoices: AnswerLogic.cardChoices(state) } : {}),
      // The finalists' jury votes (A8: the split), once the season is over.
      jury: ended ? new Map(eps.flatMap(e => (e.events || []).filter(ev => Number.isInteger(ev.juryVotes)).map(ev => [ev.castawayId, ev.juryVotes]))) : null,
    };
  }
  // Everyone by where they finished, the winner first: the later they left the better, and in the same episode a finalist
  // (the format's endgame exits: lost the final vote, or won it) above whoever left before the final vote, the finalists by
  // their jury votes; then the order their results came in (placementOrder). Only who has left.
  static finishOrder(state){
    const f = formatOf(state);
    const endgame = new Set(f.endgameExitMethods || []);
    const epNo = new Map((state.episodes || []).map(e => [e.id, e.number]));
    const votes = new Map();
    (state.episodes || []).forEach(e => (e.events || []).forEach(ev => { if(Number.isInteger(ev.juryVotes)) votes.set(ev.castawayId, ev.juryVotes); }));
    const key = c => [isWinnerExit(state, c.exitMethod) ? 1 : 0, epNo.get(c.exitEpisodeId) || 0, endgame.has(c.exitMethod) ? 1 : 0, votes.get(c.id) || 0, c.placementOrder];
    return (state.castaways || [])
      .filter(c => c.status === 'eliminated' && typeof c.placementOrder === 'number')
      .map(c => ({ id: c.id, k: key(c) }))
      .sort((a, b) => { for(let i = 0; i < a.k.length; i++){ if(a.k[i] !== b.k[i]) return b.k[i] - a.k[i]; } return 0; })
      .map(x => x.id);
  }
  // How long the people each of you said would make the end have lasted (rank.level 'lasted'): of the whole cast, how many each has outlasted
  // or finished level with, added up. Playing to now, so it stands all season; whoever's still in counts the most there is. Map playerId -> n.
  static lasted(state, answers){
    const q = gameOf(state).rank.level === 'lasted' ? Spec.lastedQuestion(gameOf(state)) : null;
    if(!q) return null;
    const order = AnswerLogic.finishOrder(state), all = (state.castaways || []).length;
    const at = new Map(order.map((id, i) => [id, order.length - i]));
    const ids = new Set((state.castaways || []).map(c => c.id));
    return new Map((answers || []).filter(a => a.question === q.id).map(a => [a.playerId, [...new Set([].concat(a.answer))].filter(id => ids.has(id)).reduce((n, id) => n + (at.get(id) || all), 0)]));
  }
  // C7 part 2: a card the bot chooses, each episode's choice as the league's stamp has it (cardChoiceAt), for the grader. A14 part 6:
  // a card a host writes, the same (its stamp names the host too).
  static cardChoices(state){
    const card = Spec.cardOf(gameOf(state));
    if(!Spec.chosenCard(card)) return undefined;
    const out = new Map();
    (state.episodes || []).forEach(ep => {
      const c = cardChoiceAt(state, ep.number);
      if(c) out.set(ep.number, c);
    });
    return out;
  }
  // The spec's questions, whole (each with its defaults).
  // C7: each question on the card one for each of its lines (Spec.askOf), so everything that answers, grades or reads them sees the
  // lines as questions; a game without a card, its spec's own list.
  static questions(state){ return Spec.askOf(gameOf(state)); }
  // Who was in at the game's first episode (A8: a pairs question's pairs are drawn from them, by the grader and the server
  // alike): nobody who'd left in an episode before it. None while it waits for its phase.
  static startIn(state){
    const first = startEpisode(state);
    if(first === null) return [];
    const stints = StintLogic.at(state);
    // (Nor somebody who only comes in later: the same pairs in every copy, however far it's got.)
    const later = ComeInLogic.later(state, first - 1);
    return (state.castaways || []).filter(c => !stints.goneBefore(c, first) && !later.has(c.id)).map(c => c.id);
  }
  // Who an answer can name at a lock (A14 part 2: shared by a seat's answers, answers.ts, and the bot's calls, db/bot-calls.js), as
  // `state` has them (a viewer's copy: as far as they've seen): a person answer, who's still in (from your own team, `o.playerId`'s); a
  // group answer, the groups someone still in is on, or on a season played in pairs the format's groups going into it (`o.groups`, F3
  // part 2's FormatGroups: none when they aren't sure, unless the question follows the people); a question about each person, each one
  // still in. [{ id, name, photoUrl (a castaway's, else null) }].
  static faces(state, q, o){
    const opt = o || {};
    const stillIn = (state.castaways || []).filter(c => c.status !== 'eliminated');
    const fg = opt.groups;
    if(fg && Spec.readsTimeline(q)) return fg.lockSure || q.fallback === 'carry-on' ? fg.offered.map(g => ({ id: g.id, name: g.name, photoUrl: null })) : [];
    if(q.answer === 'group' && !q.each){
      const on = new Set(stillIn.map(c => c.tribeId).filter(Boolean));
      return (state.tribes || []).filter(t => on.has(t.id)).map(t => ({ id: t.id, name: t.name, photoUrl: null }));
    }
    const team = q.from === 'team' && !q.each ? new Set(Core.ownedCastawayIds(state, opt.playerId)) : null;
    // A sport's question about an episode names only someone whose team plays in it (the user, 2026-11-21: one game's players for one
    // game's question; ep.playingTeams, the server's stamp: air-times.ts; none stamped, no limit). Never the game's pool (G3 part 3b:
    // a question names anyone, as a game's top scorer may be outside who can be held).
    const plays = !team && q.asked !== 'once' ? AnswerLogic.playingIn(state, opt.episode) : null;
    const tribes = plays ? new Map((state.tribes || []).map(t => [t.id, String(t.name || '').toLowerCase()])) : null;
    return stillIn.filter(c => (!team || team.has(c.id)) && (!plays || plays.has(tribes.get(c.tribeId))))
      .map(c => ({ id: c.id, name: c.name, photoUrl: c.photoUrl || null }));
  }
  // The teams playing in a sport's episode (lowercased names, as its people's groups are named), or null: no episode, or none stamped.
  static playingIn(state, episode){
    if(!Number.isInteger(episode)) return null;
    const ep = (state.episodes || []).find(e => e.number === episode);
    return ep && Array.isArray(ep.playingTeams) && ep.playingTeams.length ? new Set(ep.playingTeams.map(n => String(n).toLowerCase())) : null;
  }
  // Whether the game asks anything by phase (A7: asked once a phase, or settled by where a phase starts): what the season sync
  // and the desk record phase starts and windows for (phase-starts.ts settleIn, StateLogic.settlePhases).
  static byPhase(state){ return AnswerLogic.questions(state).some(q => q.asked === 'phase' || (q.settle && q.settle.by === 'phase')); }
  // Where a question's windows open (A7), in order: asked each, every episode the game plays; every N, each run of N from its
  // first; by phase, its first, then where each later phase's opened (state.phaseWindows); asked once, none (its key is 0).
  // `seen` (a viewer's mark; none: everything): a phase window shows only once they're up to the episode before it, so someone
  // further behind never learns a phase began. One put in while the game was on (`since`) opens from that episode: before it the
  // game never asked it, so no night that's been has a gap where its answer would be.
  static windowStarts(state, q, seen){
    const start = startEpisode(state);
    if(q.asked === 'once' || start === null) return [];
    const first = AnswerLogic.askedBy(q, start) ? start : q.since;
    const last = endEpisode(state);
    const upTo = last !== null ? last : Math.max(first, ...(state.episodes || []).map(e => e.number));
    if(q.asked === 'phase'){
      const shown = (n) => !Number.isInteger(seen) || n <= seen + 1;
      const later = Object.values(state.phaseWindows || {}).filter(n => Number.isInteger(n) && n > first && (last === null || n <= last) && shown(n));
      return [first, ...[...new Set(later)].sort((a, b) => a - b)];
    }
    const step = q.asked === 'every' ? q.every : 1;
    const out = [];
    for(let n = first; n <= upTo; n += step) if(!q.when || AnswerLogic.asksIn(state, q, n)) out.push(n);
    return out;
  }
  // Whether the game asks a question by this episode: one that's been in it from the start always does (`since`: the first it's
  // asked for, for one put in later).
  static askedBy(q, episode){ return !Number.isInteger(q.since) || q.since <= episode; }
  // Whether it's asked that episode: one asked of the teams while they're in teams is two (Spec.askOf), and how they go into the episode says which.
  static asksIn(state, q, episode){ return AnswerLogic.askedBy(q, episode) && (!q.when || (q.when === 'teams') === AnswerLogic.goingInto(state, episode).teams > 1); }
  // Who goes into an episode, from the episodes before it alone (so it's the same before it airs and after): { of: how many people, teams: how many teams they're in }.
  static goingInto(state, episode){
    const on = new Map((state.castaways || []).map(c => [c.id, (c.startTribeId !== undefined ? c.startTribeId : c.tribeId) || null]));
    [...(state.episodes || [])].filter(e => e.number < episode).sort((a, b) => a.number - b.number).forEach(e => (e.groups || []).forEach(g => on.set(g.castawayId, g.tribeId || null)));
    const stints = StintLogic.at(state);
    const late = ComeInLogic.later(state, episode - 1);
    const live = (state.castaways || []).filter(c => !stints.goneBefore(c, episode) && !late.has(c.id));
    return { of: live.length, teams: new Set(live.map(c => on.get(c.id)).filter(Boolean)).size, ids: live.map(c => c.id) };
  }
  // How likely the likeliest person is to do what a question's about again, going into an episode (likely.js likeliest): from the whole season's episodes before it with their full results,
  // the game's own or not, each person still in counted once an episode. 0 before it's happened, or for a question settled any other way.
  static likeliest(state, q, episode){
    const type = q.settle && q.settle.by === 'moment' ? q.settle.moment : null;
    if(!type) return 0;
    const instead = new Map(formatOf(state).events.filter(d => d.instead).map(d => [d.id, d.instead]));
    const went = AnswerLogic.goingInto(state, episode);
    const times = new Map(went.ids.map(id => [id, 0]));
    let seen = 0;
    (state.episodes || []).forEach(ep => {
      if(ep.number >= episode || EpisodeLogic.resultsStage(ep) !== 'final') return;
      const who = new Set(ActiveRosterLogic.episodeEvents(state, ep).filter(ev => ev.castawayId && (ev.type === type || instead.get(ev.type) === type)).map(ev => ev.castawayId));
      if(!who.size) return;
      seen++;
      who.forEach(id => { if(times.has(id)) times.set(id, times.get(id) + 1); });
    });
    return Likely.likeliest({ times: [...times.values()], seen, of: went.of, usual: q.usual });
  }
  // What a bet paying by how likely it is goes by for an episode still to come (Spec.timesOf's `could`; once it's in, the grader's says the same). `finale`: the season's last, from its schedule.
  static couldBe(state, q, episode, finale){
    const first = startEpisode(state);
    const at = q.asked === 'once' ? (first === null ? 1 : first) : episode;
    const g = AnswerLogic.goingInto(state, at);
    const best = q.record ? AnswerLogic.likeliest(state, q, at) : 0;
    return { of: q.answer === 'group' ? g.teams : g.of, last: at === finale, ...(best ? { best } : {}) };
  }
  // Whether a question's window opens at `episode` (its answers' key), and the one an episode is in (the latest that opens at or
  // before it), or null.
  static opensAt(state, q, episode){
    if(q.asked === 'once') return episode === 0;
    if(q.asked === 'each') return inPlay(state, episode) && AnswerLogic.asksIn(state, q, episode);
    return inPlay(state, episode) && AnswerLogic.windowStarts(state, q).includes(episode);
  }
  static windowAt(state, q, episode, seen){
    if(q.asked === 'once' || !Number.isInteger(episode)) return null;
    if(q.asked === 'each') return AnswerLogic.opensAt(state, q, episode) ? episode : null;
    const at = AnswerLogic.windowStarts(state, q, seen).filter(n => n <= episode);
    return at.length ? at[at.length - 1] : null;
  }
  // The episode whose start closes a question's answers: its window's first (asked each, every N or by phase: `episode`, the
  // answers' key), the game's first (asked once: null while it waits for its phase), or the season's last (closes at the
  // finale: `finale`, from its schedule; null when unknown). Called early (`early: N`, the gallery pass): the episode N before the
  // finale, still settled by it; never before the game's first.
  static closesAt(state, q, episode, finale){
    if(q.asked !== 'once') return episode;
    if(q.closes === 'finale'){
      if(!Number.isInteger(finale)) return null;
      if(!Number.isInteger(q.early) || q.early < 1) return finale;
      const first = startEpisode(state);
      return Math.max(finale - q.early, Number.isInteger(first) ? first : 1);
    }
    return startEpisode(state);
  }
  // A question open only for the season's last episodes (`opens: { last: n }`, the finale among them: asked once, closing at the
  // finale; "who wins?" once the episode before the finale has been seen): the episode to have seen before it opens (the finale less n),
  // or null when it's open from the start (no `opens`, or a finale nobody's listed yet: then it stays open, as it never closes).
  static opensAfter(state, q, finale){
    if(!q || !q.opens || q.asked !== 'once' || q.closes !== 'finale' || !Number.isInteger(finale)) return null;
    const n = finale - q.opens.last;
    return n >= 1 ? n : null;
  }
  // Whether a question isn't open yet (opensAfter) for whoever's answering: until they've seen that episode (`mark`, their spoiler
  // mark), or, for someone who sees everything (no mark) and a computer player, until it's aired (its air time passed, or its
  // results are in; `airAt` the schedule's, for one the league hasn't made yet). Separate from closed, which grading reads.
  //   o: { now, finale, mark, airAt (the opening episode's) }
  static notOpenYet(state, q, o){
    const opt = o || {};
    const n = AnswerLogic.opensAfter(state, q, opt.finale);
    if(n === null) return false;
    if(Number.isInteger(opt.mark)) return opt.mark < n;
    const ep = (state.episodes || []).find(e => e.number === n);
    if(ep && EpisodeLogic.hasResults(ep)) return false;
    return !hasAired({ airsAt: (ep && ep.airsAt) || opt.airAt || null }, opt.now);
  }
  // Whether a question's answers are closed (for an episode, asked each): at the start of the episode that closes it
  // (closedForPlay, so whoever runs the game can keep it open past its start or lock it early; `airAt` that episode's air
  // time from the schedule, for one the league hasn't made yet, never for a league catching up at its own pace, which
  // air-times.ts leaves off the broadcast's clock), once it has results, once the game is over, and for an episode the game
  // doesn't play. Nothing settles a question before it closes (each episode's closes at its start; one asked once at the
  // game's first, or, for who wins or makes the final few, the season's last: specProblems), so the lock never needs the
  // results, and says nothing of them to someone who hasn't seen them. A finale nobody's listed yet: at the game's end.
  // The game's pace decides who it stays open for after that (docs/PLAN-own-pace-games.md, "Pace is the game's setting"): in a game
  // that isn't strict, the one answering (`player`, with `mark`, their spoiler mark) keeps the episode that aired open until they've
  // watched it, or in a live game the next one airs (GhostLogic.lateWindow). A game of questions' late lock in hours (A7:
  // extras.lateLock) did this for one kind of game before the pace was the game's; it's retired (BACKLOG 64, 2026-11-13): a spec
  // that still carries one is valid and nothing reads it.
  //   o: { now, finale (the season's last episode, from its schedule), airAt, mark (the one answering's; null: sees all),
  //        lastStart (a question about each game: its episode's last game's start), player (the one answering's seat) }
  static closed(state, q, episode, o){
    const opt = o || {};
    if(q.asked !== 'once' && !AnswerLogic.opensAt(state, q, episode)) return true;
    // Catching up at your own pace (docs/PLAN-own-pace-games.md, part 4: answers lock per person by their mark, not by air time; built
    // 2026-11-18 with computer players answering there, PLAN-start-a-game-redo.md E1b): a question closes for you once you've seen
    // the episode that closes it, and the game once you've seen its last. Nothing else closes it: not its air time, not results
    // you haven't seen, not the season being over on the full state (gameOver, which a finished season is at once).
    if(opt.player && Number.isInteger(opt.mark) && AnswerLogic.ownWeek(state, opt.player)){
      const last = lastEpisode(state);
      if(last !== null && opt.mark >= last) return true;
      const at = AnswerLogic.closesAt(state, q, episode, opt.finale);
      if(at === null) return false;
      // Whoever runs the game locked it by hand before it started (Backstage's lock, ep.lineupsLocked): the one exception to the
      // game's pace, for everyone (as GhostLogic.lateWindow).
      const lockEp = (state.episodes || []).find(e => e.number === at);
      return at <= opt.mark || !!(lockEp && lockEp.lineupsLocked);
    }
    if(gameOver(state)) return true;
    const at = AnswerLogic.closesAt(state, q, episode, opt.finale);
    if(at === null) return false;
    if(opt.player && Number.isInteger(opt.mark)){
      const w = GhostLogic.lateWindow(state, opt.player, opt.mark, opt.now !== undefined ? Number(opt.now) : undefined);
      if(w && w.episode === at) return false;
    }
    const ep = state.episodes.find(e => e.number === at) || { number: at };
    const airsAt = ep.airsAt || (RevealLogic.isCatchingUp(state) ? null : opt.airAt || null);
    // L3 part 2f part 2: a question about each game closes as the episode's last game starts (`o.lastStart`, the server's; each
    // pick locks at its own game's start before then: answers.ts), whoever runs the game's overrides as they are.
    if(q.each === 'game' && opt.lastStart) return EpisodeLogic.hasResults(ep) || closedForPlay({ ...ep, airsAt: opt.lastStart, locksAt: undefined }, opt.now);
    return EpisodeLogic.hasResults(ep) || closedForPlay({ ...ep, airsAt }, opt.now);
  }
  // The episode someone answers for now: the one that aired while they haven't watched it, while the game's pace keeps it open for
  // them (GhostLogic.lateWindow), else this week's (episodeNow).
  //   o: { now, player (the one answering's seat) }
  static lateEpisode(state, mark, o){
    // Catching up at your own pace (part 4, as closed): the one after your mark, while the game plays it.
    if(o && o.player && Number.isInteger(mark) && AnswerLogic.ownWeek(state, o.player)) return inPlay(state, mark + 1) ? mark + 1 : null;
    const now = AnswerLogic.episodeNow(state);
    // Playing at your own pace (docs/PLAN-own-pace-games.md: `o.player`): the episode that aired while you haven't watched it.
    const own = o && o.player && Number.isInteger(mark) ? GhostLogic.lateWindow(state, o.player, mark, o.now) : null;
    if(own && own.episode === mark + 1 && now !== null && own.episode <= now) return own.episode;
    return now;
  }
  // Whether a seat answers by its own mark (closed, lateEpisode): one catching up in a game at your own pace, a computer player too
  // (bot-logic.js catchUpAnswers). A late joiner catching up in a live game still answers once they're on the live episode.
  // Never in a sport's game (rule 2, GhostLogic.kicksOff): its picks close at kickoff for everyone, so a seat behind answers the game's
  // week on the game's clock, as a live seat does.
  static ownWeek(state, playerId){ return GhostLogic.ownPace(state) && GhostLogic.isCatchingUp(state, playerId) && !GhostLogic.kicksOff(state); }
  // Whether a game's questions are settled by a sport's games (a game's final or a stat in it, or one asked of each game): rule 2's.
  static onSports(state){
    return AnswerLogic.questions(state).some(q => !!q && (q.each === 'game' || (!!q.settle && (q.settle.by === 'final' || q.settle.by === 'stat'))));
  }
  // The episode a question asked each episode is answered for now: this week's (currentEpisodeNumber: the one picks and
  // lineups are for), or null (waiting for its phase, past its end).
  static episodeNow(state){ return currentEpisodeNumber(state); }
  // Grading a set of answers ([{ playerId, question, episode, answer, late?, changes? }]: episode 0 for one asked once; late
  // and changes, when it was made: game_answers') to the spec's questions: { points: Map playerId -> points, verdicts: Map
  // 'question|episode' -> verdict, earned: Map 'question|episode' -> Map playerId -> points (each window's, A9's ways of
  // combining in), worth: Map 'question|episode' -> a rollover's window's points with its jackpot }. An answer to a question
  // the game doesn't ask, or for an episode it doesn't play, earns nothing.
  //   A9: a question that rolls over is graded window by window from its first (one nobody answered rolls over too), each
  //   one's points what the windows before it left unclaimed; a window still to settle stops it there, so nothing after it
  //   counts until it does. A parlay multiplies the points of whoever's right on every one of its questions in a window.
  //   C2 part 3, the scoring sequence: 1, the answers held for each window (each question's, the episode it opens at); 2 and 4, each
  //   window graded (game-spec answers.js: the verdict, each answer's right ones) into its lines at the window's worth, combined
  //   across the seats (windowPoints: a pot split, only the only one right, a shrinking call, the bot's call), a rollover's worth its
  //   points with what the windows before it carried (Seq.jackpot, Seq.carry); 3, the parlays (Seq.multiply on each leg's line);
  //   then each seat's sum, window by window (Seq.add).
  //   C6, money: a wager's stake a line of its own beside its points (Spec.wagerParts: even money or the pool, never shared, carried
  //   or shrunk), multiplied by a parlay it's a leg of; a bank's start every seat's line before the first (Spec.bankOf).
  //   Round e3b, bonus bets (score.bank.bonus; the user's rules of 2026-12-11): for each seat and each episode from the first, over
  //   that episode's windows that draw on the bank (a wager's, a ticket's: the window's own episode, the one it opens at), a right
  //   stake wins what its payout says and a wrong one loses the stake, as any stake does, and then the episode's bonus bets cover its
  //   losing stakes first: what they cover (Spec.bonusCover: the seat's losing stakes that episode, up to the bonus, read from the
  //   stake lines themselves, Spec.lostStakes) is a line of its own in `earned`, under the reserved window Spec.BONUS_LINE + '|' +
  //   episode ('$bonus|4': Map playerId -> covered, only seats with something covered; never a question's id). So an episode's net
  //   is its winnings less whatever it lost past the bonus, and everything that adds `earned` up by episode has it. A stake that
  //   didn't count is neither; a question asked once (episode 0) has no bonus bets; a window not graded yet (still to settle, or
  //   after a rollover's first one waiting) covers nothing yet. A bank without bonus bets grades exactly as it did.
  static grade(state, answers, facts){
    const f = facts || AnswerLogic.facts(state);
    const qs = new Map(AnswerLogic.questions(state).filter(q => !Spec.isCalls(q)).map(q => [q.id, q]));
    // Only the players this copy of the league has: a viewer's has the late joiners they can't see taken out (viewFor).
    const seats = new Set((state.players || []).map(p => p.id));
    const groups = new Map();
    // Each question's windows, worked out once (A7).
    const starts = new Map();
    const windows = q => {
      if(!starts.has(q.id)){ const list = AnswerLogic.windowStarts(state, q); starts.set(q.id, { list, set: new Set(list) }); }
      return starts.get(q.id);
    };
    const opens = (q, ep) => (q.asked === 'each' ? AnswerLogic.opensAt(state, q, ep) : windows(q).set.has(ep) && inPlay(state, ep));
    // A14 part 6: a host who sits their own card out (card.hostAnswers false): their answers to its lines that episode earn nothing.
    const hostSits = !!(HostLogic.of(state) && HostLogic.of(state).hostAnswers === false && f.cardChoices instanceof Map);
    (answers || []).forEach(a => {
      const q = qs.get(a.question);
      if(!q || !seats.has(a.playerId)) return;
      // An answer is for its window (the episode it opens at; 0 asked once): one that opens nowhere earns nothing.
      const ep = q.asked === 'once' ? 0 : a.episode;
      if(q.asked !== 'once' && !opens(q, ep)) return;
      if(hostSits && Spec.isCardLine(q) && (f.cardChoices.get(ep) || {}).host === a.playerId) return;
      const key = q.id + '|' + ep;
      if(!groups.has(key)) groups.set(key, { q, ep, list: [] });
      const row = { playerId: a.playerId, answer: a.answer };
      // When it was made (A9's shrinking calls), only when it's said.
      if(Number.isInteger(a.late)) row.late = a.late;
      if(Number.isInteger(a.changes)) row.changes = a.changes;
      groups.get(key).list.push(row);
    });
    const verdicts = new Map();
    const earned = new Map();
    const worth = new Map();
    // A14 part 1: the answers a question the players settle is settled by, in a window: its own, or (`of`) the game's question it
    // names, its seats' but a late joiner's playing a season of their own (a ghost: never in anyone else's copy), so every copy counts
    // the same answers.
    const ghosts = ghostIdSet(state);
    const tallyOf = (q, ep) => {
      const g = groups.get((Spec.isPlayers(q) && q.settle.of ? q.settle.of : q.id) + '|' + ep);
      return g ? g.list.filter(a => !ghosts.has(a.playerId)) : [];
    };
    // A14 part 2: the bot's call on a window of a question played against it (the server's: facts.bot), for its points.
    const botOf = key => (f.bot instanceof Map && f.bot.has(key) ? { bot: f.bot.get(key) } : {});
    groups.forEach(({ q, ep, list }, key) => {
      // C6 part 2: a ticket is graded from its legs, below.
      if(Spec.isTicket(q)) return;
      const v = Spec.verdictOf(q, ep, f, tallyOf(q, ep));
      verdicts.set(key, v);
      if(!q.rollover) earned.set(key, Spec.windowPoints(q, v, list, f, botOf(key)));
    });
    // ...and where nobody answered one about another question (`of`) that has answers, how it stands all the same (what the reads
    // show of it).
    qs.forEach(q => {
      if(!Spec.isPlayers(q) || !q.settle.of) return;
      groups.forEach(({ q: of, ep }) => {
        const key = q.id + '|' + ep;
        if(of.id === q.settle.of && !verdicts.has(key)) verdicts.set(key, Spec.verdictOf(q, ep, f, tallyOf(q, ep)));
      });
    });
    // A9: each question that rolls over, window by window.
    qs.forEach(q => {
      if(!q.rollover || q.asked === 'once') return;
      let carry = 0;
      for(const ep of windows(q).list.filter(n => inPlay(state, n))){
        const key = q.id + '|' + ep;
        const v = verdicts.get(key) || Spec.verdictOf(q, ep, f, tallyOf(q, ep));
        // The first window still to settle has its jackpot (what the read shows it's for); nothing after it is known yet.
        const w = Seq.jackpot(q.points, carry);
        worth.set(key, w);
        if(v.state === 'waiting') break;
        const list = groups.has(key) ? groups.get(key).list : [];
        // C6: a wager's stakes beside its points, carried on its points alone (a stake won is no claim on the jackpot).
        const parts = q.wager ? Spec.wagerParts(q, v, list, f, { worth: w, ...botOf(key) }) : null;
        const got = parts ? Seq.plus(parts.points, parts.stakes) : Spec.windowPoints(q, v, list, f, { worth: w, ...botOf(key) });
        if(groups.has(key)) earned.set(key, got);
        carry = Seq.carry(w, parts ? parts.points : got);
      }
    });
    // C6 part 2: each ticket, window by window, from its legs there (each its verdict and its answers): won, lost or none counted.
    groups.forEach(({ q, ep, list }, key) => {
      if(!Spec.isTicket(q)) return;
      const legs = q.settle.of.map(id => qs.get(id)).filter(Boolean).map(lq => {
        const k = lq.id + '|' + ep;
        return { q: lq, v: verdicts.get(k) || Spec.verdictOf(lq, ep, f, tallyOf(lq, ep)), answers: groups.has(k) ? groups.get(k).list : [] };
      });
      const v = Spec.ticketVerdict(q, legs, list, f);
      verdicts.set(key, v);
      earned.set(key, Spec.windowPoints(q, v, list, f));
    });
    // A9: the parlays, each window their questions share.
    // C3: each a factor of the one multiplier piece, on 'legs' (Spec.multipliersOf), its times when every leg is right.
    const game = gameOf(state);
    Spec.multipliersOf(game).filter(f => f.on === 'legs').forEach(p => {
      const legs = p.of.map(id => qs.get(id));
      if(legs.some(q => !q)) return;
      const eps = new Set([...groups.values()].filter(g => g.q === legs[0]).map(g => g.ep));
      eps.forEach(ep => {
        const keys = legs.map(q => q.id + '|' + ep);
        if(keys.some(k => !groups.has(k))) return;
        const right = Spec.allRight(legs.map((q, i) => ({ q, v: verdicts.get(keys[i]), answers: groups.get(keys[i]).list })), f);
        right.forEach(pid => keys.forEach(k => {
          const m = earned.get(k);
          if(m && m.has(pid)) m.set(pid, Seq.multiply(m.get(pid), [Seq.factorOf(p, { legs: true })]));
        }));
      });
    });
    const points = new Map();
    // C6: a bank's start (score.bank), every seat's line before the first episode, so the table, the walk and a stake read it.
    const bank = Spec.bankOf(game);
    if(bank) seats.forEach(id => points.set(id, bank.start));
    // Round e3b: each episode's bonus bets cover its losing stakes first, a line of its own (after the parlays: one multiplies only
    // whoever's right on every leg, so it never touches a losing stake).
    if(bank && bank.bonus){
      // Each losing stake's bonus share too (held to the bank's most on one bet, `one`: the rest of a bet is the bank's), since a
      // seat has one stake a question in a window.
      const lost = new Map();
      const shares = new Map();
      groups.forEach(({ q, ep, list }, key) => {
        if(ep < 1 || !earned.has(key) || !Spec.drawsOnBank(q, bank)) return;
        Spec.lostStakes(q, verdicts.get(key), list, f).forEach((n, pid) => {
          if(!lost.has(ep)) { lost.set(ep, new Map()); shares.set(ep, new Map()); }
          lost.get(ep).set(pid, (lost.get(ep).get(pid) || 0) + n);
          shares.get(ep).set(pid, (shares.get(ep).get(pid) || 0) + Spec.bonusShare(n, bank));
        });
      });
      [...lost.keys()].sort((a, b) => a - b).forEach(ep => {
        const cover = Spec.bonusCover(lost.get(ep), bank, shares.get(ep));
        if(cover.size) earned.set(Spec.BONUS_LINE + '|' + ep, cover);
      });
    }
    // To the cent: a split pot's shares are.
    earned.forEach(m => m.forEach((n, pid) => points.set(pid, Seq.add(points.get(pid) || 0, n))));
    return { points, verdicts, earned, worth };
  }
  // ---------- A11 part 2b: a game of questions' race, cuts and lives (game-spec answerParts) ----------
  // A game of questions is scored from its answers, which live outside the state (game_answers), so its race, its cuts on points
  // and its lives (a wrong answer, or none, costs one; at none you're out) are walked over its graded answers by whoever holds
  // them: the server (src/lib/server/answer-points.ts), on each copy of the league it reads, the viewer's own (spoiler-trimmed, so
  // nobody is knocked out by what they haven't seen) and the league as it stands (for the refusals). It hands the result to the
  // engine on a copy of that state (withWalk: `answerWalk`, plain data, never stored), so lastEpisode, gameOver, spanView, the
  // scores' `out` and the rank read it as they read a draft's (KnockoutLogic). A copy that hides anything drops it (viewThrough,
  // viewFor): the walk is that copy's to work out again. A state without one reads as the game would without its knockouts (its
  // span's end, nobody out): the safe fallback.
  //   - Episode by episode, the game's with results, as part 1's series: through each, every player's points from the windows
  //     settled by then (factsThrough: rollovers, shares and parlays as the grade has them).
  //   - A race: the first to `to` points ends it after that episode (the most points then win, a tie sharing it).
  //   - Lives: each question it rides on, asked that episode, once settled: a wrong answer, or none, costs a life (each wrong one
  //     its own). Off (nobody went home, nothing settles it), or a void answer (a group that didn't play as offered), costs
  //     nothing. Everyone left losing their last life the same night: rank.allOut (all out by points, all out sharing it, or all
  //     back with the lives they had), as a pool's.
  //   - Cuts: as a draft's (KnockoutLogic.cut), on the answers' points.
  //   - The newest episode with results waits while it's early (a race or cuts: points still to come) or a question a life rides
  //     on is still to settle there; an earlier one, once a later episode has results, counts as it stands (still to settle costs
  //     nothing). One left of everyone (oneLeft 'ends') ends it.
  //   - Who's in it: as part 1's (a ghost outside; someone catching up in, never losing a life or cut until caught up; a late start
  //     from their start). Someone out answers nothing more (answers.ts refuses it): an answer of theirs for a later episode counts
  //     for nobody (liveAnswers), and their points stay at their last episode in.
  //   - A11 part 3, co-op (parts.coop: rank.by 'coop'): the lives are the couch's together and nobody is knocked out. Each question
  //     a life rides on, settled at an episode, costs the couch one unless enough of it saw it coming (coop.saves: one right answer
  //     among those who answered, more than half of them, or all of them; a void answer counts as none, a night every answer was
  //     void costs nothing, and silence neither helps nor hurts, though a night nobody answered costs one: nobody saw it coming).
  //     Off costs nothing, as above. Whoever's answers count: everyone in it from their start and caught up (a late joiner's from
  //     theirs; a ghost's never). At none
  //     left the game ends there, lost by all; at its end (the span's last episode, or the season's, walked with nothing still to
  //     settle) with one left, won by all. Everyone shares the result (`shared`: all of them), each with the couch's lives.
  //   - A11 part 4b, head to head (parts.matchups: rank.by 'matchups'): nobody is knocked out; the walk hands over its series, each
  //     episode's points through it, for MatchupLogic (an episode's points are what the answers settled by then add: a question about
  //     the whole game, or over several episodes, in the one it settles in). The newest episode waits while its results are early or
  //     a question asked about it alone is still to settle (research unsure); nothing after the game's final (MatchupLogic.endsAt), or
  //     the season's finale once it's over, plays, and the totals stand there once it's walked.
  // Returns { ends, out: { playerId: last episode in }, lives: { playerId: left } (with lives), shared: [playerId] (out together,
  // sharing it), totals: { playerId: points as the table shows them }, coop (co-op only: { lives: left, of: lives at the start,
  // lost: [{ episode, question }], result: 'won' | 'lost' | null while it plays }), series (head to head only: [{ number, totals:
  // { playerId: points through it } }], each episode walked) }, or null for a game with none of it.
  //   C2 part 3: the walk is the scoring sequence's step 5 on the game's series, as a draft's is (Seq.knockouts: a race, its lives
  //   lost, its cuts, one left; Seq.coop: co-op's lives together). Here, what only the league says: the episodes it walks (to head
  //   to head's end; the newest left out while it waits), each one's totals through it (graded on the answers that count, as who's
  //   out so far has them: someone out takes no share after), what the night cost each who could lose a life, and co-op's night.
  static walk(state, answers, facts){
    const parts = Spec.answerParts(gameOf(state));
    if(!parts) return null;
    const rows = Array.isArray(answers) ? answers : [];
    const start = startEpisode(state);
    const everyone = (state.players || []).filter(p => !isGhost(p) && !p.disabled && p.active !== false);
    // A game that waits for everybody (KnockoutLogic.waitsForAll): nobody's passed over for catching up but one still to choose a start.
    const wait = KnockoutLogic.waitsForAll(state);
    const catching = new Set(everyone.filter(p => wait ? GhostLogic.needsStart(state, p.id) : GhostLogic.isCatchingUp(state, p.id)).map(p => p.id));
    const kept = wait ? KnockoutLogic.kept(state) : null;
    const startOf = new Map(everyone.map(p => [p.id, GhostLogic.startFor(state, p.id)]));
    const qs = new Map(AnswerLogic.questions(state).map(q => [q.id, q]));
    const lifeQs = parts.on.map(id => qs.get(id)).filter(Boolean);
    const to = endEpisode(state);
    const eps = start === null ? [] : (state.episodes || []).filter(e => e.number >= start && (to === null || e.number <= to) && EpisodeLogic.hasResults(e)).sort((a,b) => a.number - b.number);
    const newest = eps.length ? eps[eps.length - 1].number : null;
    // A14 part 1: the answers a question the players settle is settled by at episode k (its own, or its `of` question's), as the
    // grade has them: the answers that count (`now`, as who's out by then has them: liveRows), of this copy's seats but a ghost's.
    const seats = new Set((state.players || []).filter(p => !isGhost(p)).map(p => p.id));
    const tallyAt = (q, k, now) => {
      const src = q.settle.of ? q.settle.of : q.id;
      return now.filter(a => a.question === src && a.episode === k && seats.has(a.playerId)).map(a => ({ playerId: a.playerId, answer: a.answer }));
    };
    const byPlayers = lifeQs.some(q => Spec.isPlayers(q));
    // A11 part 3: co-op's lives, the couch's together, and the nights they went; whose answers count there at k (in it from their
    // start and caught up, as everywhere in the walk: someone catching up answers nothing yet, answers.ts refuses it); whether the
    // walk reached its newest episode with nothing still to settle.
    const coop = parts.coop;
    const counted = k => everyone.filter(p => !catching.has(p.id) && (startOf.get(p.id) || start) <= k);
    let walkedAll = true;
    // A11 part 4b: head to head's last episode, its final's (MatchupLogic.endsAt), or the season's finale once it's over if that came
    // first (a schedule that counts a reunion); the questions asked each episode about it alone, which its newest episode waits on.
    const finale = parts.matchups && seasonEnded(state) ? finaleEpisodeOf(state) : null;
    const endAt = parts.matchups ? MatchupLogic.endsAt(state) : null;
    const stop = finale && (endAt === null || finale.number < endAt) ? finale.number : endAt;
    // C5: weeks won waits on them too (a week isn't won on part of an episode).
    const aboutOne = parts.matchups || parts.weeks ? [...qs.values()].filter(Spec.livesQuestion) : [];
    // A11 part 5b: a handicap, each newcomer's points through each episode walked.
    const tally = parts.handicap ? HandicapLogic.tally(state, eps.map(e => e.number)) : null;
    // The facts as they stood once each episode was in, worked out once each.
    const factsAt = new Map();
    const fkOf = k => { if(!factsAt.has(k)) factsAt.set(k, Spec.factsThrough(facts, k)); return factsAt.get(k); };
    // Each question a life rides on at k, as it stands (the window's answers: who answered what).
    const lifeNight = (k, now) => lifeQs.map(q => {
      const fk = fkOf(k);
      const v = Spec.verdictOf(q, k, fk, Spec.isPlayers(q) ? tallyAt(q, k, now) : undefined);
      return { q, v, fk, list: rows.filter(a => a.question === q.id && a.episode === k).map(a => ({ playerId: a.playerId, answer: a.answer, ...(a.guessed ? { guessed: true } : {}) })) };
    });
    // The episodes walked, each the sequence's night: to head to head's end, the newest left out while it waits (a question a life
    // rides on still to settle there, or its results early in a game that races, cuts or plays head to head).
    const nights = [];
    for(const ep of eps){
      const k = ep.number;
      if(stop !== null && k > stop) break;
      const fk = fkOf(k);
      if(k === newest){
        // (A question the players settle waits only for its episode, its answers or not: none passed here.)
        let waiting = lifeQs.some(q => Spec.verdictOf(q, k, fk).state === 'waiting');
        if((parts.matchups || parts.weeks) && !waiting) waiting = aboutOne.some(q => Spec.verdictOf(q, k, fk).state === 'waiting');
        // C6: a bank that runs out waits too (a stake lost on early results isn't a bank emptied yet).
        if(waiting || ((parts.race || parts.cuts.length || parts.matchups || parts.weeks || parts.broke) && EpisodeLogic.resultsStage(ep) === 'early')){ walkedAll = false; break; }
      }
      nights.push({
        number: k,
        quiet: !!ep.noExit,
        // Its totals: the answers that count as who's out so far has them, graded on the facts through it (head to head's final is the
        // game's end: its questions about the game settle there, as the table's totals have them), a handicap's points added.
        totals: outNow => {
          const totals = AnswerLogic.grade(state, AnswerLogic.liveRows(state, rows, outNow), k === stop ? { ...fk, over: true } : fk).points;
          if(tally) tally(k).forEach((n, id) => totals.set(id, Seq.add(totals.get(id) || 0, n)));
          return totals;
        },
        // Lives lost at k: each question a life rides on, settled there, wrong (or not answered) for each who could lose one.
        lives: (ids, outNow) => {
          const lost = new Map();
          for(const { q, v, fk: at, list } of lifeNight(k, byPlayers ? AnswerLogic.liveRows(state, rows, outNow) : null)){
            if(v.state !== 'known') continue;
            ids.forEach(id => {
              const mine = list.find(a => a.playerId === id);
              if((mine ? Spec.isRight(q, v, mine, list, at) : false) === false) lost.set(id, (lost.get(id) || 0) + 1);
            });
          }
          return lost;
        },
        // Co-op's night: of those who answered (a void answer is none), how many saw it coming (Seq.saved). A night every answer was
        // void costs nothing, as a void pick does; a night nobody answered at all costs one.
        missed: outNow => {
          const missed = [];
          for(const { q, v, fk: at, list } of lifeNight(k, byPlayers ? AnswerLogic.liveRows(state, rows, outNow) : null)){
            if(v.state !== 'known') continue;
            let said = 0, right = 0, voids = 0;
            counted(k).forEach(p => {
              const mine = list.find(a => a.playerId === p.id);
              if(!mine) return;
              const r = Spec.isRight(q, v, mine, list, at);
              if(r === null){ voids++; return; }
              said++;
              if(r) right++;
            });
            if(!said && voids) continue;
            if(!Seq.saved(said, right, coop.saves)) missed.push(q.id);
          }
          return missed;
        },
      });
    }
    // Step 5 on the series: co-op's lives together, or the knockouts (a race, lives lost, cuts as a draft's, one left).
    const run = coop
      ? Seq.coop(nights, { lives: parts.lives || 0, ...(wait ? { waits: k => counted(k).some(p => !KnockoutLogic.watched(state, p.id, k)), kept: kept && kept.lost ? kept : null } : {}) })
      : Seq.knockouts(nights, {
        start,
        ...(wait ? { waits: (id, k) => !KnockoutLogic.watched(state, id, k), kept } : {}),
        everyone: everyone.filter(p => !wait || !catching.has(p.id)).map(p => p.id),
        catching,
        startOf,
        race: parts.race,
        cuts: parts.cuts,
        oneLeft: parts.oneLeft,
        phaseStarts: state.phaseStarts,
        lives: parts.lives ? { of: parts.lives, allOut: parts.allOut } : null,
        // C6: a bank at zero that's out.
        broke: parts.broke,
      });
    if(run.waiting) walkedAll = false;
    const series = new Map(run.walked.map(x => [x.number, x.totals]));
    const out = coop ? new Map() : run.out;
    const ends = run.ends;
    // The points the table shows: at the game's end (a race won, one left, head to head's final walked: its questions about the game
    // settle there), or as they stand; someone out, as they stood at their last episode in.
    const at = ends !== null ? ends : stop !== null && series.has(stop) ? stop : null;
    const final = at === null ? facts : { ...Spec.factsThrough(facts, at), over: true };
    const points = AnswerLogic.grade(state, AnswerLogic.liveRows(state, rows, out), final).points;
    const totals = {};
    // A11 part 5b: the handicap through the game's end, else every episode with results (as the points stand); someone out, through
    // their last episode in.
    const handicap = tally ? tally(at === null ? Infinity : at) : null;
    const handicaps = {};
    (state.players || []).forEach(p => {
      const k = out.get(p.id);
      const frozen = Number.isInteger(k) && series.has(k);
      totals[p.id] = frozen ? series.get(k).get(p.id) || 0 : roundPoints((points.get(p.id) || 0) + (handicap ? handicap.get(p.id) || 0 : 0));
      if(tally) handicaps[p.id] = (frozen ? tally(k) : handicap).get(p.id) || 0;
    });
    if(coop){
      // Won by all once the game is over (its span's last episode in, or the season's end) with a life left and nothing still to
      // settle, having played at least one episode; lost by all where the last one went; else still playing. Everyone shares it,
      // each with the couch's lives.
      const result = ends !== null ? 'lost' : facts && facts.over && walkedAll && eps.length > 0 ? 'won' : null;
      // Lane 4, A25: each night walked, its first settled question, everyone's answer and whether it was right (null: void), and whether
      // the couch kept its lives, so the couch tab can show who saw it coming.
      const coopNights = run.walked.map(x => {
        const k = x.number;
        // A question the players settle is settled by their answers that count (liveRows, as the walk's own lives read: nobody is out
        // alone in co-op, so no one's left out); passing none threw on every read once a night was in (release 1's review).
        const one = lifeNight(k, byPlayers ? AnswerLogic.liveRows(state, rows, new Map()) : null).find(n => n.v.state === 'known');
        const saved = !run.lost.some(l => l.episode === k);
        if(!one) return { episode: k, question: null, answers: [], saved };
        const answers = counted(k).map(p => {
          const mine = one.list.find(a => a.playerId === p.id);
          return mine ? { seat: p.id, answer: mine.answer, right: Spec.isRight(one.q, one.v, mine, one.list, one.fk), ...(mine.guessed ? { guessed: true } : {}) } : null;
        }).filter(Boolean);
        return { episode: k, question: one.q.ask || one.q.id, answers, saved };
      });
      return {
        ends,
        out: {},
        lives: Object.fromEntries(everyone.map(p => [p.id, run.lives])),
        shared: everyone.map(p => p.id),
        totals,
        coop: { lives: run.lives, of: parts.lives, lost: run.lost, result, nights: coopNights },
        ...(wait ? { keep: run.keep } : {}),
      };
    }
    return {
      ends,
      out: Object.fromEntries(out),
      lives: parts.lives ? Object.fromEntries(run.lives) : {},
      shared: [...run.shared],
      totals,
      // What has fallen for good, and the cut that waits for somebody, in a game that waits for everybody (KnockoutLogic.waitsForAll).
      ...(wait ? { keep: run.keep, held: run.held } : {}),
      // A11 part 4b: head to head's episodes, for MatchupLogic.series; part 5, teams of players' (TeamLogic, through seatSeries).
      // C5: weeks won's too (WeekLogic, through MatchupLogic.series).
      ...(parts.matchups || parts.teams || parts.weeks ? { series: [...series].map(([number, t]) => ({ number, totals: Object.fromEntries(t) })) } : {}),
      // A11 part 5b: each one's handicap, as their points have it.
      ...(parts.handicap ? { handicap: handicaps } : {}),
    };
  }
  // A copy of `state` carrying a game of questions' walk (AnswerLogic.walk, worked out on exactly this state's data): never the
  // state itself, so nothing that's saved carries it.
  static withWalk(state, walk){ return walk ? { ...state, answerWalk: walk } : state; }
  // The walk a state carries (a game of questions that races or knocks players out), or null.
  static walkOf(state){
    const w = state && state.answerWalk;
    return w && Spec.answerParts(gameOf(state)) ? w : null;
  }
  // A game of questions' answers that count: someone out keeps only their answers to windows settled by their last episode in (an
  // episode's own, a run of them that ended by then); one about the game (asked once) or a window still open then counts for
  // nobody, so their points stay where they were and they take no share of anyone else's. `out`: Map or { playerId: episode }.
  static liveRows(state, rows, out){
    const at = id => (out instanceof Map ? out.get(id) : out && out[id]);
    const qs = new Map(AnswerLogic.questions(state).map(q => [q.id, q]));
    const starts = new Map();
    // Where a window opening at `ep` ends: its own end (over N, every N), else where the next phase's opens (null: not known yet).
    const endOf = (q, ep) => {
      if(q.asked === 'each') return ep + (Number.isInteger(q.over) && q.over > 1 ? q.over - 1 : 0);
      if(q.asked === 'every') return ep + q.every - 1;
      if(!starts.has(q.id)) starts.set(q.id, AnswerLogic.windowStarts(state, q));
      const next = starts.get(q.id).find(n => n > ep);
      return next === undefined ? null : next - 1;
    };
    return (rows || []).filter(a => {
      const k = at(a.playerId);
      if(!Number.isInteger(k)) return true;
      const q = qs.get(a.question);
      if(!q) return true;
      if(q.asked === 'once') return false;
      const end = endOf(q, a.episode);
      return end !== null && end <= k;
    });
  }
  // The answers that count as a state's walk has it (all of them without one).
  static liveAnswers(state, rows){
    const w = AnswerLogic.walkOf(state);
    return w ? AnswerLogic.liveRows(state, rows, w.out) : rows || [];
  }
  // The score rows with a game of questions' walk on them: each one's `out`, their points as the walk has them (frozen once out),
  // lives left, and `shared` for those who went out together sharing it; ranked as the game ranks (rankKey).
  static applyWalk(state, rows, walk){
    AnswerLogic.walkRows(rows, walk);
    // A11 part 3: co-op's rows share one place, listed by their points (who called the most).
    return rows.sort((a,b) => PickEmScoringStrategy.compareKeys(rankKey(state, b), rankKey(state, a)) || (walk.coop ? b.total - a.total : 0));
  }
  // The walk's fields on each score row (its `out`, points, lives left, `shared`), not ranked: applyWalk ranks them, head to head
  // ranks them itself (A11 part 4b: MatchupLogic.apply).
  static walkRows(rows, walk){
    rows.forEach(r => {
      const k = walk.out[r.playerId];
      r.out = Number.isInteger(k) ? k : null;
      r.total = walk.totals[r.playerId] || 0;
      if(walk.lives && r.playerId in walk.lives) r.lives = walk.lives[r.playerId];
      if(walk.shared.includes(r.playerId)) r.shared = true;
      // A11 part 5b: a handicap's points, in the total already.
      if(walk.handicap) r.handicap = walk.handicap[r.playerId] || 0;
    });
    return rows;
  }
  // ---------- C2 part 4c: a draft's own questions (beyond its finale predictions) ----------
  // Their answers live in game_answers, as a game of questions' do, and are graded the same way (grade: every way their points
  // combine) by whoever holds them: the server (src/lib/server/answer-points.ts), on each copy of the league it reads, the viewer's
  // own (spoiler-trimmed) and the league as it stands. It hands their points to the engine on a copy of that state (withLines:
  // `answerLines`, plain data, never stored), and the draft's one walk adds them as a line of their own beside its team's
  // (ScoringLogic.walk: the series through each episode, the table at now), so the knockouts, head to head, teams of players and a
  // handicap play on them. A copy that hides anything drops them (viewThrough, viewFor): they're that copy's to work out again. A
  // state without them scores the questions as nothing: the safe fallback a reader not taught yet gets. Returns null for a game with
  // none, else:
  //   through  { [episode]: { playerId: points } }: each of the game's episodes with results, its own questions graded on what was
  //            known through it (answers.js factsThrough; at head to head's final its questions about the whole game settle, as a
  //            game of questions' do there)
  //   now      { playerId: points }: graded on everything known now (the table's), or, once the game is over at an end of its own (its
  //            span's last episode, a race won, one left, head to head's final), as it stood there, its questions about the whole
  //            game settled
  // Only the draft's own questions' answers count (its finale predictions are its state's: AnswerLogic.finalePoints). Someone out
  // keeps their points as they stood at their last episode in (KnockoutLogic.apply, from the series), and a question its seats share
  // can't go beside a draft's cuts (schema.js draftAskPlace), so nobody out takes a share of anyone's points.
  static lines(state, answers, facts){
    const ids = new Set(Spec.draftQuestions(playedGame(state)).map(q => q.id));
    if(!ids.size) return null;
    const rows = (answers || []).filter(a => ids.has(a.question));
    const f = facts || AnswerLogic.facts(state);
    const obj = m => Object.fromEntries(m);
    const start = startEpisode(state);
    const to = endEpisode(state);
    const eps = start === null ? [] : (state.episodes || []).filter(e => e.number >= start && (to === null || e.number <= to) && EpisodeLogic.hasResults(e)).map(e => e.number).sort((a,b) => a - b);
    // Head to head's final, where its questions about the whole game settle (a game that plays head to head knocks nobody out, so it
    // doesn't depend on these lines).
    const stop = MatchupLogic.on(state) ? MatchupLogic.endsAt(state) : null;
    const through = {};
    eps.forEach(k => {
      const fk = Spec.factsThrough(f, k);
      through[k] = obj(AnswerLogic.grade(state, rows, k === stop ? { ...fk, over: true } : fk).points);
    });
    // Where the game ends with these lines in it (a race won and one left are its knockouts', which read them), and whether it's over.
    const lined = AnswerLogic.withLines(state, { through, now: {} });
    const over = gameOver(lined);
    const end = lastEpisode(lined);
    const at = over && end !== null ? end : null;
    const now = obj(AnswerLogic.grade(state, rows, at !== null ? { ...Spec.factsThrough(f, at), over: true } : { ...f, over }).points);
    return { through, now };
  }
  // A copy of `state` carrying a draft's own questions' lines (AnswerLogic.lines, worked out on exactly this state's data): never the
  // state itself, so nothing that's saved carries them.
  static withLines(state, lines){ return lines ? { ...state, answerLines: lines } : state; }
  // The lines a state carries (a draft with its own questions), or null.
  static linesOf(state){
    const l = state && state.answerLines;
    return l && typeof l === 'object' && l.through && typeof l.through === 'object' && draftAsks(state) ? l : null;
  }
  // How many of the game's episodes had started at `o.now` (A9: when an answer was made, for a call whose points shrink), from
  // its first: each one's lock (closedForPlay, the schedule's air time `o.airAtOf(n)` for one the league hasn't made yet,
  // never for a league catching up at its own pace), or its results. None while it waits for its phase.
  //   o: { now, airAtOf }
  static started(state, o){
    const first = startEpisode(state);
    if(first === null) return 0;
    const last = endEpisode(state);
    const now = o && o.now !== undefined ? Number(o.now) : Date.now();
    const catching = RevealLogic.isCatchingUp(state);
    let n = 0;
    for(let at = first; last === null || at <= last; at++){
      const ep = state.episodes.find(e => e.number === at) || { number: at };
      const airsAt = ep.airsAt || (catching || !(o && o.airAtOf) ? null : o.airAtOf(at));
      if(!(EpisodeLogic.hasResults(ep) || closedForPlay({ ...ep, airsAt }, now))) break;
      n++;
    }
    return n;
  }
  // A draft's finale predictions as answers to its two questions (state.finalePredictions: the final three and the winner
  // each player named), or none when it has no finale predictions.
  static finaleAnswers(state){
    if(!finaleOfGame(state)) return [];
    const out = [];
    (state.finalePredictions || []).forEach(fp => {
      const top3 = (fp.top3 || []).filter(Boolean);
      if(top3.length) out.push({ playerId: fp.playerId, question: 'top3', episode: 0, answer: top3 });
      if(fp.winner) out.push({ playerId: fp.playerId, question: 'winner', episode: 0, answer: fp.winner });
    });
    return out;
  }
  // A draft's finale predictions graded: Map playerId -> points. Settled by the results once the season is over (before A4,
  // by the result whoever ran it entered by hand). Read on every score, so only what the season's end says is worked out:
  // its two questions are the season's (who wins, who makes the final three), never an episode's.
  static finalePoints(state){
    const answers = AnswerLogic.finaleAnswers(state);
    if(!answers.length) return new Map();
    const winner = seasonWinner(state);
    const ended = seasonEnded(state);
    const facts = { from: null, to: null, over: ended, episodes: new Map(), winner: winner ? winner.id : null, ended, order: ended ? AnswerLogic.finishOrder(state) : null, names: new Map() };
    return AnswerLogic.grade(state, answers, facts).points;
  }
  // The finale's real answers, as the results say them (the season's winner, and its final three by where they finished),
  // or nulls while the season runs: what classic's finale panel shows, where whoever ran it used to type them in.
  static finaleActual(state){
    const f = AnswerLogic.facts(state);
    const top3 = f.order ? f.order.slice(0, 3) : [];
    return { top3: [0, 1, 2].map(i => top3[i] || null), winner: f.winner };
  }
}

// ---------- SetupLogic: guided first-time setup ----------
// A brand-new league has to answer five questions before anything else in League Settings means
// much: what it's called, which show, which season, which league type, and (for roster types) how
// ownership works. Until those are answered, entering a cast is premature -- the cast depends on the
// season -- and the type/ownership pickers lock themselves the moment a draft runs or an episode is
// logged, so getting them wrong is expensive to undo.
//
// So the Setup tab reveals these one at a time, in this order, and hides the rest of the tab until
// they're done. This is the ORDERING and DONE-NESS logic for that, kept here rather than in the
// component so it's testable without React and so the same definition of "answered" is used by the
// reveal, the checklist and the gate.
//
// Backward compatibility: `setupComplete` is false only on leagues created after this shipped
// (defaultState sets it). Every league that predates it has no such key, and `isComplete` treats
// anything that isn't an explicit `false` as complete -- an established league is never sent back
// through setup just because it never set a wikiSeason.
// ---------- RevealLogic ----------
// Catch-up mode: how much of a season a league is allowed to see.
//
// The wiki connector reads a WHOLE season at once (db/wiki-sync.js), which is right for the data
// and wrong for a league that starts in week 4: its first sync would hand the commissioner every
// elimination to date before anyone has drafted. A league that wants to play episode 1 as though it
// were airing tonight needs the app to forget what it knows for a while.
//
// That's this: one integer per league, settings.revealedThroughEpisode.
//
//   null  -- LIVE. No gate. Every league behaved this way before catch-up existed, and every
//            existing league still does (absent reads as null, so there's no migration).
//   0..n  -- CATCHING UP. Episodes 1..n are visible; n+1 and beyond do not exist as far as this
//            league is concerned. 0 is the starting line -- nothing revealed yet.
//
// Deliberately NOT a per-episode snapshot of the wiki payload, which was the other way to do this.
// Snapshots only work for a season somebody was already tracking before it premiered, which is
// exactly the case this feature ISN'T for, and there's nothing spoiler-bearing to snapshot that
// isn't already keyed by episode: the episode extraction carries an episode number on every
// decision, and the cast extraction reads only name, original tribe and photo -- all pre-premiere
// facts (it never looks at the wiki's Finish column). So the gate derives from the one shared
// season extraction instead, which means one model call still serves a caught-up league and a
// spoiler-free one at the same time. See docs/PLAN-spoiler-free-catch-up.md.
//
// Enforced where results reach a league: src/lib/server/season-decisions.ts applies a season's
// accepted decisions only up to this pointer, and the reveal route -- the only thing that moves it,
// and only ever forward -- applies the newly revealed episode's.
class RevealLogic {
  // The pointer, or null for live mode. Anything stored that isn't a non-negative integer reads as
  // live, matching how an older league with no such setting at all behaves.
  static revealedThrough(state){
    const v = (state.settings || {}).revealedThroughEpisode;
    return Number.isInteger(v) && v >= 0 ? v : null;
  }
  static isCatchingUp(state){ return RevealLogic.revealedThrough(state) !== null; }
  // True once the revealed results have crowned a winner (results only land in state when their
  // episode is revealed, so a winner here is one the league has seen), or a game over a span has revealed
  // its last episode (gameOver). Nothing is left to reveal then -- without this the panel kept offering
  // "episode N+1" past the finale, and past a span's end (docs/BACKLOG.md item 10).
  static isComplete(state){
    const end = endEpisode(state);
    const r = RevealLogic.revealedThrough(state);
    return gameOver(state) || (end !== null && r !== null && r >= end);
  }
  // The episode a reveal would show next, or null in live mode (nothing to reveal -- it's already
  // all visible).
  static nextEpisode(state){
    const r = RevealLogic.revealedThrough(state);
    return r === null ? null : r + 1;
  }
  // Whether this league may see a given episode number. Live mode says yes to everything.
  static isRevealed(state, episodeNumber){
    const r = RevealLogic.revealedThrough(state);
    return r === null || Number(episodeNumber) <= r;
  }
  // Advances by one and returns the new pointer. Refuses in live mode rather than inventing a
  // starting point -- "reveal the next episode" means nothing when nothing is hidden. One-way by
  // design: once the room knows, it knows, and the decisions may already be applied.
  static revealNext(state){
    const r = RevealLogic.revealedThrough(state);
    if(r === null || RevealLogic.isComplete(state)) return null;
    state.settings.revealedThroughEpisode = r + 1;
    return r + 1;
  }
  // What updateSettings stores. null/''/undefined mean live; anything numeric is floored and
  // clamped at 0; anything else is refused back to live rather than guessed at.
  static normalize(value){
    if(value === null || value === undefined || value === '') return null;
    const n = Number(value);
    if(!Number.isFinite(n)) return null;
    return Math.max(0, Math.floor(n));
  }
}

// ---------- SpoilerLogic: one viewer's results, held back until they tap Reveal ----------
// Per PERSON, unlike RevealLogic's per-league catch-up pointer: each member has a "seen through
// episode N" mark (league_memberships.results_seen_through), and the app displays the league as it
// stood then -- results of any later episode taken out of a COPY of the state, so standings,
// scoreboard, board, episode cards and grading all read as though those episodes hadn't been played.
// Nothing here is written back; the real state is untouched. Not a secret, a courtesy: the full
// state is still what the client holds.
class SpoilerLogic {
  // Episodes whose results this viewer hasn't seen yet, oldest first.
  static hiddenEpisodes(state, seenThrough){
    if(seenThrough === null || seenThrough === undefined) return [];
    // (A sport's week in progress too, its games final so far: docs/PLAN-sports-ready.md step 1.1, part 2.)
    return state.episodes.filter(e => e.number > seenThrough && (EpisodeLogic.hasResults(e) || EpisodeLogic.inProgress(e))).sort((a,b) => a.number - b.number);
  }
  // The latest episode with results, i.e. what "seen everything" means right now (0 when none).
  static latestWithResults(state){
    return state.episodes.filter(e => EpisodeLogic.hasResults(e)).reduce((m, e) => Math.max(m, e.number), 0);
  }
  // Chat's spoiler window: the first episode past what this viewer has revealed that has started
  // airing -- from its air time on, anyone watching live may be talking about it. { episode, since }
  // or null (opted out, nothing airing, or no schedule to tell when it started). Used by the chat tab
  // (blurs what was posted since) and chat pushes (leave the text out).
  static chatWindow(state, seenThrough, now){
    if(seenThrough === null || seenThrough === undefined) return null;
    const ep = state.episodes
      .filter(e => e.number > seenThrough && hasAired(e, now))
      .sort((a,b) => a.number - b.number)[0];
    return ep ? { episode: ep.number, since: ep.airsAt } : null;
  }
  // BACKLOG 61 (the user's decision, 2026-11-14): where a game starts or ends by a phase of the season (a stage from the merge,
  // the one until it) says when that phase came, and the team from a draft that opened at that start says who was still in then.
  // Neither is an episode's results, so cutting those left both in a copy. What a viewer at `seenThrough` may not know yet, or null:
  //   start  the game's first episode, until they've seen the episode before it (the results its draft opens on: DraftLogic.waits);
  //   end    its last episode, until they've seen that episode.
  //   draft  who's on a team from a draft that opened at the game's start (drawn from who was still in then), until they've seen
  //          the episode before it: whether a phase set that start or the game fixed it at an episode.
  static spanAhead(state, seenThrough){
    if(!Number.isInteger(seenThrough)) return null;
    const game = gameOf(state), span = game.span;
    const first = Spec.spanStart(span);
    const from = Spec.spanPhase(span) ? first : null;
    const to = Spec.spanEndPhase(span) ? Spec.spanEnd(span) : null;
    const start = from !== null && seenThrough < from - 1, end = to !== null && seenThrough < to;
    const draft = game.get.by === 'draft' && !!game.extras.draft && game.extras.draft.opens === 'start' && first !== null && first > 1 && seenThrough < first - 1 && DraftLogic.begun(state);
    return start || end || draft ? { start, end, draft, from: first } : null;
  }
  // Their copy, as everyone's stood before that start was settled: the game waiting for its phase (an end it had set goes with the
  // start, as settleStart leaves a game that waits again), and nobody on a team from a draft that opens at the start: no pick, no
  // deal, no lineup for an episode of it, no move since. A draft made any other time is left as it is (it drafted from the cast as
  // it stood, which says nothing). Mutates `s`, which must be a copy.
  static unsettle(s, ahead){
    const game = gameOf(s), span = { ...game.span };
    if(ahead.start){
      span.from = { phase: Spec.spanPhase(span) };
      if(!Spec.spanEndPhase(span)) span.to = null;
    }
    if(ahead.end) span.to = { phase: Spec.spanEndPhase(span) };
    if(ahead.start || ahead.end){
      const settings = Spec.withSpec(s.settings, { ...game, span });
      if(settings) s.settings = settings;
    }
    if(!ahead.draft) return;
    (s.castaways || []).forEach(c => { c.ownerIds = []; c.acquiredVia = null; delete c.formerOwnerId; delete c.departedVia; c.replenishClaimed = false; });
    s.draftPicksMade = 0;
    s.draftLog = [];
    (s.players || []).forEach(p => { delete p.teamOrder; });
    delete s.draftForceStarted;
    delete s.draw;
    delete s.auction;
    if(s.blindDraft) s.blindDraft = { lockedPlayerIds: [], revealedAt: null };
    (s.episodes || []).forEach(ep => {
      if(ep.number < ahead.from) return;
      ep.lineups = {};
      delete ep.lineupsAt; delete ep.captains; delete ep.groupSlots; delete ep.lateSet; delete ep.lockedIn;
    });
    if(s.midSeason){
      s.midSeason.log = [];
      if(s.midSeason.waivers) s.midSeason.waivers.periods = [];
    }
  }
  // `own`: `state` is already a copy of the caller's own (viewAt's), so it's cut in place, not copied again.
  static viewThrough(state, seenThrough, own){
    const hidden = SpoilerLogic.hiddenEpisodes(state, seenThrough);
    // A season rule change from an episode this viewer hasn't seen would say a twist is coming
    // (docs/PLAN-season-rule-changes.md, decided 2026-10-06): it's left out of their copy -- offered or
    // adopted -- until they've seen that episode. Scores can't differ for it: everything a change does
    // is gated to its effective episode, and those episodes' results are hidden here anyway.
    const changeHidden = c => Number.isInteger(seenThrough) && c && c.effectiveEpisode > seenThrough;
    const st = state.settings || {};
    const hidesChanges = ['seasonRuleChanges', 'adoptedRuleChanges'].some(k => (st[k] || []).some(changeHidden));
    // A start or an end by a phase they haven't watched up to (spanAhead).
    const ahead = SpoilerLogic.spanAhead(state, seenThrough);
    // A change to the season's rulebook from an episode they haven't seen (told.js toldAt): their copy plays by the rules as
    // they were, with nothing it keeps by the moments that change brings.
    const rules = st.rulebook && Number.isInteger(seenThrough) ? toldAt(st.rulebook.data, seenThrough) : null;
    const untold = !!rules && rules !== st.rulebook.data;
    // Somebody who comes in after their mark (ComeInLogic), or a copy that doesn't say yet how far it goes, on a season somebody comes into.
    const toCome = ComeInLogic.any(state) && Number.isInteger(seenThrough) && !(state.castThrough <= seenThrough);
    if(!hidden.length && !hidesChanges && !ahead && !untold && !toCome) return state;
    const s = own ? state : copyJson(state);
    if(ahead) SpoilerLogic.unsettle(s, ahead);
    if(untold){
      for(const id of untoldMoments(st.rulebook.data, seenThrough))
        for(const k of ['eventPoints', 'momentsFrom']) if(s.settings[k]) delete s.settings[k][id];
      if(s.settings.momentsFrom && !Object.keys(s.settings.momentsFrom).length) delete s.settings.momentsFrom;
      s.settings.rulebook = { ...s.settings.rulebook, data: rules };
    }
    // A game of questions' walk (A11 part 2b), and a draft's own questions' lines (C2 part 4c), were worked out on more than this copy
    // holds: they're the copy's to work out again.
    delete s.answerWalk;
    delete s.answerLines;
    // Who went out after an episode they haven't seen.
    if(KnockoutLogic.kept(s) && Number.isInteger(seenThrough)) s.knockedOut = KnockoutLogic.keptThrough(s.knockedOut, seenThrough);
    // A12 part 1: a game in stages' walk, each stage's tables through this mark only.
    if(s.stageWalk) s.stageWalk = StageLogic.cutWalk(s.stageWalk, seenThrough, StageLogic.stages(s));
    ['seasonRuleChanges', 'adoptedRuleChanges'].forEach(k => {
      if(!s.settings[k]) return;
      s.settings[k] = s.settings[k].filter(c => !changeHidden(c));
      if(!s.settings[k].length) delete s.settings[k];
    });
    const ids = new Set(hidden.map(e => e.id));
    // The teams those episodes' moves name, before the moves go: one nobody was on by their mark isn't there yet.
    const movedLater = [...new Set(s.episodes.filter(ep => ids.has(ep.id)).flatMap(ep => (ep.groups || []).map(g => g.tribeId)))];
    // A14 part 5: a twist chosen after an episode this viewer hasn't seen says who scored most in it.
    s.episodes.forEach(ep => { if(ep.twist && Number.isInteger(seenThrough) && ep.number > seenThrough + 1) delete ep.twist; });
    // A merge badge on a hidden episode would say a merge happened: carry the last visible value.
    const visible = s.episodes.filter(e => !ids.has(e.id) && e.number <= seenThrough).sort((a,b) => b.number - a.number)[0];
    s.episodes.forEach(ep => {
      if(!ids.has(ep.id)) return;
      ep.events = []; ep.scoringEvents = []; ep.exiled = []; ep.roles = []; ep.groups = []; if(ep.props) ep.props = []; delete ep.formatGroups;
      // A14 part 3: who voted for whom says who went home.
      delete ep.voteRecord;
      // A14 part 4: secret roles revealed after an episode this viewer hasn't seen (below).
      if(s.secretRoles && s.secretRoles.at === ep.number) delete s.secretRoles;
      delete ep.resultsStage; delete ep.noExit; delete ep.returns;
      // L3 part 2: a sport's stat lines and its game's final (StatsLogic.stamp).
      delete ep.statLines; delete ep.statBouts; delete ep.gameFinal; delete ep.gameScore; delete ep.statGames; delete ep.statEarly; delete ep.statGameStates;
      delete ep.been;
      ep.postMerge = visible ? !!visible.postMerge : false;
      (ep.bets || []).forEach(b => { (b.predictions || []).forEach(p => { p.correct = null; }); delete b.ai; delete b.settledBy; });
      ep.resultsHidden = true;
    });
    s.castaways.forEach(c => {
      if(c.exitEpisodeId && ids.has(c.exitEpisodeId)){
        c.status = 'active'; c.placementOrder = null; c.exitMethod = null; c.exitEpisodeId = null; c.replenishClaimed = false;
      }
      GroupLogic.recompute(s, c.id);
    });
    // Somebody who comes back past their mark hasn't, and everyone's place is as it stood.
    StintLogic.settle(s);
    // Pickups and add/drops since their mark, and those weeks' waivers (docs/PLAN-midseason-waivers.md).
    WaiverLogic.redact(s, seenThrough);
    // The finale's real answers only exist once the winner is out; hidden, they'd spoil the finale.
    if(!seasonWinner(s)) s.finaleActual = { top3: [null, null, null], winner: null };
    return ComeInLogic.cut(s, seenThrough, movedLater);
  }
}

// ---------- GhostLogic: late joiners, playing the season from their own start (docs/PLAN-late-joiners.md) ----------
// Someone who joins a league that's already underway, when its commissioner allows late joiners
// (settings.allowLateJoiners). They pick an episode to start from, draft a team from the cast as it
// stood then, and play forward one episode at a time: picks or a lineup for "this week", then reveal
// that week's results, then the next. Or they jump straight to the latest episode.
//
// Two flags on the player, independent on purpose:
//   ghost: true      -- invisible. The rest of the league never sees them (GhostLogic.viewFor strips
//                       them from everyone else's copy); their team is private, so it takes nothing
//                       off the board (leagueOwnersOf) and they sit out the draft order, blind-draft
//                       lock-ins and waivers (inLeagueRotation). Cleared by the
//                       commissioner converting them; some ghosts are never converted, and that's fine.
//   lateJoin: { startEpisode, catchingUp }
//                    -- their own season. startEpisode is null until they've chosen one (and drafted);
//                       catchingUp is true while their "seen through" mark (league_memberships.
//                       results_seen_through) is behind the latest episode with results. Kept after
//                       a conversion, so a converted player still catches up safely.
//
// The spoiler guarantee while catching up lives in viewFor: their copy of the league ENDS at the
// episode after their mark. Nothing later exists for them -- no results, no titles, no episode
// numbers past it, no pickups made since -- and that one episode has no air time, so its lineups and
// picks are open as if it airs tonight. The ordinary reveal can therefore only ever reveal that one
// episode, and the server holds the same line (results-seen refuses to move a catching-up mark by more
// than one unless they asked to jump). Their moves are validated against that same copy (applyAs).
class GhostLogic {
  static isGhost(p){ return isGhost(p); }
  static lateJoinOf(state, playerId){
    const p = Core.getPlayer(state, playerId);
    return p && p.lateJoin ? p.lateJoin : null;
  }
  static isCatchingUp(state, playerId){
    const lj = GhostLogic.lateJoinOf(state, playerId);
    return !!(lj && lj.catchingUp);
  }
  // A late joiner none of whose episodes has results yet (they joined live, from the next one): they haven't played, so leaving
  // takes their seat whole, as a catching-up one's goes (backstage-members.ts freeSeat; the join's Undo, BACKLOG 558).
  static yetToPlay(state, playerId){
    const lj = GhostLogic.lateJoinOf(state, playerId);
    return !!lj && Number.isInteger(lj.startEpisode) && lj.startEpisode > SpoilerLogic.latestWithResults(state);
  }
  // Whether they still have to pick a start episode (and draft) before they can play.
  static needsStart(state, playerId){
    const lj = GhostLogic.lateJoinOf(state, playerId);
    return !!lj && !Number.isInteger(lj.startEpisode);
  }
  // The episode a player's own season starts at: the league's, or a late joiner's own (later) one. Null while the
  // league waits for its phase (step A3): nobody's season has started.
  static startFor(state, playerId){
    const start = startEpisode(state);
    if(start === null) return null;
    const lj = GhostLogic.lateJoinOf(state, playerId);
    const own = lj && Number.isInteger(lj.startEpisode) ? lj.startEpisode : 1;
    return Math.max(start, own);
  }
  // A league is underway -- too late to just slot in -- once its draft is done or an episode has results.
  static isUnderway(state){
    const turn = DraftLogic.currentTurn(state);
    // Results before the league's own start are history, not play: a game started mid-season (step 10 part 2b) takes
    // newcomers into its draft until it has a result of its own.
    // One waiting for its phase (step A3) has no results of its own yet.
    const start = startEpisode(state);
    return !!(turn && turn.isComplete) || (start !== null && SpoilerLogic.latestWithResults(state) >= start);
  }
  // On unless a commissioner switched it off (absent = on, so it covers every league that predates it), or locked the game down.
  // A11 part 1: nor once someone is knocked out of the game (a newcomer would join a field already cut: the fallback). Part 5c: the
  // same rule for every game that knocks people out (someoneOut).
  // A12 part 1: nor once a game in stages' first stage has started (a seat joins it to join every stage: StageLogic.started). A12 part
  // 4c: unless its stages take them, each by its own rule (StageLogic.closed: read from the walk, or `opts.stagesOpen`).
  static allowed(state, opts){ return gameOf(state).extras.join !== 'locked' && !GhostLogic.lockedDown(state) && !GhostLogic.someoneOut(state) && !StageLogic.closed(state, opts); }
  // Whether anyone playing the league's own season is out of the game for good: a draft's cuts and a game of questions' walk
  // (KnockoutLogic.outs; a game of questions' only where the state carries its walk, which the server's copy as it stands does:
  // answer-points.ts asItStands, so whatever reads joining walks it first), or a pool's lives run out with no buyback left
  // (PickEmLogic: their history's `out`). A late joiner's private season (a ghost) or a seat that left doesn't count.
  static someoneOut(state){
    if(KnockoutLogic.outs(state).size) return true;
    const parts = PickEmLogic.parts(state);
    if(!parts || parts.lives === null) return false;
    // The pool's walk once when it walks everyone together, else each seat's own season until someone's out.
    const w = PickEmLogic.together(parts) ? PickEmLogic.walk(state, parts) : null;
    return (state.players || []).some(p => {
      if(isGhost(p) || p.disabled || p.active === false) return false;
      const h = w ? w.of.get(p.id) : PickEmLogic.solo(state, p.id, parts, null);
      return !!h && Number.isInteger(h.out);
    });
  }
  // Lock it down (the new design's competitive mode, step 15 part 4): no late joins, no catch-up, rules frozen for the season.
  // Joining closes here (allowed, so joinMode and classic's join code agree); the rest is the new design's Game settings and
  // Scoring rules refusing changes (backstage-games.ts). Kept apart from allowLateJoiners, so turning it off leaves Who can
  // join as it was.
  static lockedDown(state){ return gameOf(state).extras.lockedDown === true; }
  // Whether castaways can be on several teams here (shared ownership, or a game with no teams at all: Survival Pool),
  // so a new player takes nothing from anyone and may catch up on what they missed.
  static sharedJoin(state){
    return !piecesOf(state).hasRoster || ownershipModeOf(state) === 'shared';
  }
  // Who can join (the new design's Game settings, step 9): 'open' anyone on the couch joins on their own, 'ask' they
  // ask and whoever runs the game lets them in, 'locked' nobody new. settings.joinMode when set; else a game closed to
  // late joiners is locked, and the recommended one for its ownership otherwise (shared open, exclusive ask). An exclusive
  // game is never open (its castaways are one team's each), so it falls back to ask.
  static joinMode(state){
    // Exclusive teams at your own pace (sync point 1): anyone on the couch joins until the draft starts, nobody after.
    if(GhostLogic.draftsTogether(state)) return DraftLogic.isStarted(state) || !GhostLogic.allowed(state) ? 'locked' : 'open';
    // Classic's late-joiner switch off closes it, whatever was chosen here (the spec reads it as locked: extras.join).
    if(!GhostLogic.allowed(state)) return 'locked';
    const m = gameOf(state).extras.join;
    if(m === 'open' && GhostLogic.sharedJoin(state)) return m;
    if(m === 'ask') return m;
    // Exclusive teams played together, before their draft starts (the user, 2026-12-11, round e3o: "take your recs"): anyone on the
    // couch joins, as at your own pace; asking first is for once the draft is under way (a seat then changes who's left to draft).
    if(!GhostLogic.sharedJoin(state) && GhostLogic.teamSize(state) > 0 && !DraftLogic.isStarted(state)) return 'open';
    return GhostLogic.recommendedJoinMode(state);
  }
  // Shared ownership (or no teams): anyone on the couch; exclusive: ask first.
  static recommendedJoinMode(state){ return GhostLogic.sharedJoin(state) ? 'open' : 'ask'; }
  // The episodes a late joiner may start at: the league's first through the one after the latest with
  // results (starting there means joining live, nothing to catch up on). While the league waits for its phase (step A3)
  // there's nothing to catch up on: they join live, with the league's own start.
  static startChoices(state){
    const latest = SpoilerLogic.latestWithResults(state);
    const start = startEpisode(state);
    if(start === null) return [latest + 1];
    // A12 part 4c: a game in stages once it's started takes a newcomer live only: catching up would move its mark and each stage's
    // apart (each league reveals on its own), so the next episode to play is the only start (the plan's Noticed).
    if(StageLogic.started(state)) return [latest + 1];
    const out = [];
    for(let n = start; n <= latest + 1; n++) out.push(n);
    return out;
  }
  // The cast a late joiner starting at `start` drafts from: everyone still in the game before that
  // episode, whoever in the league owns them (a ghost's team is private, so nothing is taken). `freeAgents`: only
  // those nobody in the league owns, for someone let straight into an exclusive game (step 9: they're seen at once).
  static draftPool(state, start, freeAgents){
    const before = SpoilerLogic.viewThrough(state, Math.max(0, start - 1));
    const aside = freeAgents ? ownersAside(state) : null;
    // G3 part 3b: only those in the game's pool (PoolLogic).
    const inPool = PoolLogic.test(state);
    return before.castaways
      .filter(c => c.status === 'active' && inPool(c.id) && !(freeAgents && leagueOwnersOf(state, Core.getCastaway(state, c.id) || c, aside).length))
      .map(c => c.id);
  }
  // How many they draft: the league's roster size, or none for a league type with no draft.
  static teamSize(state){
    return draftPiece(state) === NoDraftStrategy ? 0 : rosterSize(state);
  }
  // Starts a late joiner's season: their start episode and their team. Returns a reason on refusal.
  // opts.freeAgents: their team only from castaways nobody in the league owns (draftPool).
  // A11 part 5c: a game whose teams came out of a hat deals theirs too (DrawLogic.lateDeal: `castawayIds` aren't read, nobody
  // picks); under a price (a salary cap, a stock market's cash: BudgetLogic.priced) the team costs what it did at their start, the
  // prices as of the episode before it (as the draft paid then): within the cap (teamProblem: never when even the cheapest team
  // would be over) and paid for (player.joinPaid, which a market's cash counts as it counts the draft's log).
  static begin(state, playerId, start, castawayIds, opts){
    const p = Core.getPlayer(state, playerId);
    if(!p || !p.lateJoin) return 'Not a late joiner';
    if(Number.isInteger(p.lateJoin.startEpisode)) return 'Already started';
    if(!GhostLogic.startChoices(state).includes(start)) return 'Pick an episode from the list';
    const team = GhostLogic.teamAt(state, playerId, start, castawayIds, opts);
    if(team.error) return team.error;
    GhostLogic.takeTeam(state, p, team);
    p.lateJoin.startEpisode = start;
    p.lateJoin.catchingUp = start - 1 < SpoilerLogic.latestWithResults(state);
    return null;
  }
  // A late joiner's team from `start` (begin's, and a seat at your own pace's: pickTeam): dealt from the hat in a game whose teams
  // came out of one (DrawLogic.lateDeal), else `castawayIds`, checked against who was still in before `start` (draftPool), its
  // size (a full roster, or everyone left late in a season) and a price (BudgetLogic: within the cap, what it costs then).
  // { error } or { ids, paid }. Writes nothing.
  static teamAt(state, playerId, start, castawayIds, opts){
    const free = !!(opts && opts.freeAgents);
    const ids = DrawLogic.dealsLate(state) ? DrawLogic.lateDeal(state, playerId, start, free) : Array.isArray(castawayIds) ? castawayIds : [];
    const need = GhostLogic.teamSize(state);
    const pool = GhostLogic.draftPool(state, start, free);
    if(new Set(ids).size !== ids.length) return { error: 'Same pick listed twice' };
    if(ids.some(id => !pool.includes(id))) return { error: 'Pick from who was still in the game' };
    // Late in a season there may be fewer left than a full roster; take everyone then.
    // (Where what you paid holds they can come in with nobody, and pick till their first episode starts: PaidLogic.)
    const held = PaidLogic.on(state);
    if(held ? ids.length > Math.min(need, pool.length) : ids.length !== Math.min(need, pool.length)) return { error: 'Pick ' + Math.min(need, pool.length) };
    let paid = null;
    if(ids.length && BudgetLogic.priced(state)){
      const then = SpoilerLogic.viewThrough(state, Math.max(0, start - 1));
      const over = BudgetLogic.teamProblem(then, ids, [], pool);
      if(over) return { error: over };
      if(held) return { ids, paid: null, paidFor: Object.fromEntries(BudgetLogic.paidTeam(then, ids, pool, PriceLogic.prices(then)).team.map(h => [h.id, h.paid])) };
      paid = BudgetLogic.cost(ids, PriceLogic.prices(then));
    }
    return { ids, paid };
  }
  static takeTeam(state, p, team){
    if(team.paidFor) p.paidFor = team.paidFor;
    if(team.paid !== null) p.joinPaid = roundPoints((p.joinPaid || 0) + team.paid);
    team.ids.forEach(id => Core.addOwner(state, id, p.id));
    PickOrder.keep(state, p.id, team.ids);
  }
  // Their mark reached the latest results (or they jumped there): from now on they play live.
  // The user, 2026-12-13 (BACKLOG 471): at your own pace, showing a game's score while it's played locks you in, "since the score is
  // now spoiled": episode `n` counts as watched for this seat (its mark there, caught up), so its moves for it close and its points
  // count as the game goes; at the game's first results settlePace leaves it caught up. Never back. True when it moved.
  static watchedLive(state, playerId, n){
    const p = Core.getPlayer(state, playerId);
    if(!p || !GhostLogic.ownPace(state) || !Number.isInteger(n)) return false;
    const start = startEpisode(state);
    const lj = p.lateJoin;
    const seen = lj && Number.isInteger(lj.seenThrough) ? lj.seenThrough : (start === null ? 0 : start - 1);
    if(lj && !lj.catchingUp && seen >= n) return false;
    p.lateJoin = { ...(lj || {}), startEpisode: lj && Number.isInteger(lj.startEpisode) ? lj.startEpisode : (start === null ? 1 : start), catchingUp: false, seenThrough: Math.max(seen, n) };
    return true;
  }
  static markCaughtUp(state, playerId, seenThrough){
    const lj = GhostLogic.lateJoinOf(state, playerId);
    if(lj && lj.catchingUp && seenThrough >= SpoilerLogic.latestWithResults(state)) lj.catchingUp = false;
  }
  // A seat's mark moved on to `to`, forward only (its own reveal, or one a linked game carries here: someone behind on a shared team never takes it back).
  // In a game that replaces as you go, a place it hadn't filled is filled as each episode starts (AsYouGoLogic.moveOn), before it moves.
  static moveTo(state, playerId, to){
    const lj = GhostLogic.lateJoinOf(state, playerId);
    if(!lj) return;
    const from = Number.isInteger(lj.seenThrough) ? lj.seenThrough : (Number.isInteger(lj.startEpisode) ? lj.startEpisode : 1) - 1;
    if(lj.catchingUp) AsYouGoLogic.moveOn(state, playerId, from, to);
    GhostLogic.markCaughtUp(state, playerId, to);
    if(!((lj.seenThrough ?? -1) >= to)) lj.seenThrough = to;
  }
  // ---- A game at your own pace (docs/PLAN-own-pace-games.md): every seat a late joiner from the start ----
  // A game started from an episode that has aired (a finished season, or one you're behind on), where everyone plays one
  // episode at a time, whenever they watch: settings.ownPace, written when it's made. Nothing else about it is special: each
  // seat is a late joiner catching up (the class note), computer players included, so every copy, move and reveal is the one a
  // late joiner has. Nothing holds anyone back: the words say where the others are (the sheet's), nothing locks.
  static ownPace(state){ return !!(state.settings && state.settings.ownPace); }
  // The furthest episode anybody in the game has seen, or said they've started watching (lockIn); a seat with no mark of its own has
  // seen up to its start, as settlePace reads it.
  static seenByAnyone(state){
    return Math.max(0, ...(state.players || []).filter(p => p.lateJoin && (Number.isInteger(p.lateJoin.seenThrough) || Number.isInteger(p.lateJoin.startEpisode))).map(p => {
      const seen = Number.isInteger(p.lateJoin.seenThrough) ? p.lateJoin.seenThrough : p.lateJoin.startEpisode - 1;
      return GhostLogic.lockedInFor(state, p.id, seen) ?? seen;
    }));
  }
  // At your own pace on what's already out (made on episodes that had aired, or its season over since): "played" is what anybody has
  // seen (seenByAnyone), not what has results. Not one whose season is still being played live (made before it aired, or a sport's,
  // whose moves lock at the real starts).
  static paceOut(state){
    return GhostLogic.ownPace(state) && !((state.settings.startedTogether || GhostLogic.kicksOff(state)) && !seasonEnded(state));
  }
  // Whether a seat leaving has to stay in the table even while it's catching up: somebody has seen a game it played in, or points it
  // brought its team, or who was out while it was in, and taken out whole they'd change (MatchupLogic, TeamLogic and KnockoutLogic's).
  static holdsSeat(state, playerId){ return MatchupLogic.holdsSeat(state, playerId) || TeamLogic.holdsSeat(state, playerId) || KnockoutLogic.holdsSeat(state, playerId); }
  // Anyone still catching up, a computer player too. A game on a finished season is over on the full state at once
  // (seasonEnded), not for them: whatever reads "over" on the full state asks here first.
  static anyCatchingUp(state){
    return (state.players || []).some(p => !p.disabled && GhostLogic.isCatchingUp(state, p.id));
  }
  // Every seat starts catching up at `from`, their mark the episode before: run once the season's results are in (makeLeague's
  // after). No ghost: they're on the couch in the open. A computer player's mark lives here (it has no membership row);
  // bot-logic.js catchUpTo moves it as people reveal.
  static paceAll(state, from){
    const start = Math.max(1, from);
    const latest = SpoilerLogic.latestWithResults(state);
    (state.players || []).forEach(p => {
      if(p.disabled) return;
      p.lateJoin = { startEpisode: start, catchingUp: start - 1 < latest, seenThrough: start - 1 };
    });
    state.settings.ownPace = true;
    // Whoever's knocked out is once everybody still in has watched (KnockoutLogic.waitsForAll).
    state.settings.cutsWait = true;
    // Shared teams (part 3a): nobody drafts together; each seat picks its own from who was in before its start (pickTeam). The
    // blind draft reads as revealed, so no draft room or Your move ever asks for one.
    if(BlindDraftLogic.on(state) && !BlindDraftLogic.isRevealed(state)) state.blindDraft = { lockedPlayerIds: [], revealedAt: new Date().toISOString() };
  }
  // ---- At your own pace from an episode still to air (the plan's "Pace is the game's setting", step 2: the user, 2026-11-13) ----
  // A game set at its own pace before its first episode airs is made and drafted as a live one is: everyone starts on the same
  // episode, so the draft stays together (the user: a draft that isn't private needs everyone there; a private one is each
  // person's in their own time, revealed together). Nothing is put on its seats here: settlePace makes each a late joiner when its
  // first results are in. settings.startedTogether says which kind it is (set true, never stored false), for whatever would
  // otherwise read "shared teams at your own pace" as "each seat picks its own" (ownTeams).
  static paceTogether(state){
    state.settings.ownPace = true;
    state.settings.startedTogether = true;
    delete state.settings.lockAtAir;
  }
  // Shared teams where each seat picks its own, whenever it starts (a game made on an episode that had aired: paceAll): no draft
  // room, no draft together.
  static ownTeams(state){
    return GhostLogic.ownPace(state) && GhostLogic.sharedJoin(state) && GhostLogic.teamSize(state) > 0 && !(state.settings && state.settings.startedTogether);
  }
  // A game at your own pace keeps waiting all season (the user, 2026-11-13: "just because they catch up to live at one point in the
  // season doesn't mean they won't fall back behind"). markCaughtUp ends a seat's catching up when its mark reaches the latest
  // results; this starts it again when results arrive that it hasn't seen (its mark is in the state: lateJoin.seenThrough, moved by
  // each reveal), so its copy ends at its own episode again and its moves for it stay open until it reveals. Run after every write
  // to the league (db.ts withLeagueLock), as the other settles are. It is also what makes a seat a late joiner in a game made at
  // its own pace before it aired (paceTogether), once its first results are in. Never past the game's own last episode, nor a seat
  // still choosing where to start. Whether anything changed.
  static settlePace(state){
    if(!GhostLogic.ownPace(state)) return false;
    const start = startEpisode(state);
    if(start === null) return false;
    const end = lastEpisode(state);
    const latest = Math.min(SpoilerLogic.latestWithResults(state), end === null ? Infinity : end);
    if(latest < start) return false;
    let changed = false;
    (state.players || []).forEach(p => {
      if(p.disabled || isGhost(p) || p.active === false) return;
      const lj = p.lateJoin;
      if(!lj){ p.lateJoin = { startEpisode: start, catchingUp: true, seenThrough: start - 1 }; changed = true; return; }
      if(!Number.isInteger(lj.startEpisode) || lj.catchingUp) return;
      const seen = Number.isInteger(lj.seenThrough) ? lj.seenThrough : lj.startEpisode - 1;
      if(seen < latest){ lj.catchingUp = true; changed = true; }
    });
    return changed;
  }
  // ---- A team sport at your own pace: never more than one game behind (docs/PLAN-sports-ready.md step 2.6; BACKLOG 218) ----
  // The user, 2026-11-19: "someone watching the Patriots game won't still want to watch last week's game after this week's game is
  // starting." When a game's next one starts, the one before counts as watched: each seat's mark moves on by itself to the floor
  // the server stamps (state.paceFloor, never saved: sports/pace.ts paceFloor, by the game or, baseball's, by the day; none on an
  // individual sport's game), never past the game's own last episode. Its moves for the weeks it passes close with them (applyAs
  // takes only the week after the mark); a lineup it never set is the one carried in. The server runs computer players' weeks up to
  // it first (catchUpBots), then this, then writes the people's marks (sports/pace.ts on the server: keepSportPace).
  static paceTarget(state){
    if(!GhostLogic.ownPace(state) || !Number.isInteger(state.paceFloor)) return null;
    const end = lastEpisode(state);
    return end === null ? state.paceFloor : Math.min(state.paceFloor, end);
  }
  // The seats behind the floor: a seat with a mark of its own (settlePace gives one at the game's first results) that's short of it.
  static paceBehind(state){
    const t = GhostLogic.paceTarget(state);
    if(t === null) return [];
    return (state.players || []).filter(p => {
      if(p.disabled || isGhost(p) || p.active === false) return false;
      const lj = p.lateJoin;
      if(!lj || !Number.isInteger(lj.startEpisode)) return false;
      const seen = Number.isInteger(lj.seenThrough) ? lj.seenThrough : lj.startEpisode - 1;
      return seen < t;
    });
  }
  // Whether a read has a mark to move (league-read.ts readyLeague: withLeagueLock moves it).
  static paceDue(state){ return GhostLogic.paceBehind(state).length > 0; }
  // Moves every seat behind the floor to it. [{ playerId, from, to }] for each one moved.
  static keepPace(state){
    const t = GhostLogic.paceTarget(state);
    return GhostLogic.paceBehind(state).map(p => {
      const lj = p.lateJoin;
      const from = Number.isInteger(lj.seenThrough) ? lj.seenThrough : lj.startEpisode - 1;
      lj.seenThrough = t;
      GhostLogic.markCaughtUp(state, p.id, t);
      return { playerId: p.id, from, to: t };
    });
  }
  // ---- Holding off waits for nothing (the user, 2026-12-20: holding off shows everything, finals too; lane 6 part 59) ----
  // A sport's game at its own pace, for a seat whose people all show sports scores and are watching none of the week behind live: the
  // week its games have begun (state.paceBegun, stamped with the floor, never past the game's end) counts as watched as it's played,
  // as showing its score does (watchedLive), so its table moves live and its final opens by itself. Its moves lock at the real
  // starts anyway (kicksOff). Who shows and who's on a delay is the server's to say (sport-pace.ts seatsShowing).
  static shownTarget(state){
    if(!GhostLogic.ownPace(state) || !GhostLogic.kicksOff(state) || !Number.isInteger(state.paceBegun)) return null;
    const start = startEpisode(state), end = lastEpisode(state);
    const n = end === null ? state.paceBegun : Math.min(state.paceBegun, end);
    return start !== null && n >= start ? n : null;
  }
  // The people's seats not there yet, whoever shows: a seat with no mark of its own (before the first results) or one short of it.
  // Never one still choosing where to start or its team, nor one that starts later.
  static shownShort(state){
    const n = GhostLogic.shownTarget(state);
    if(n === null) return [];
    return (state.players || []).filter(p => {
      if(p.disabled || p.automated || isGhost(p) || p.active === false) return false;
      if(GhostLogic.needsStart(state, p.id) || GhostLogic.needsTeam(state, p.id) || GhostLogic.startFor(state, p.id) > n) return false;
      const lj = p.lateJoin;
      return !lj || lj.catchingUp || (Number.isInteger(lj.seenThrough) ? lj.seenThrough : lj.startEpisode - 1) < n;
    }).map(p => p.id);
  }
  // Moves these seats (seatsShowing's) there. The ids moved.
  static showLive(state, ids){
    const n = GhostLogic.shownTarget(state);
    const short = new Set(GhostLogic.shownShort(state));
    return ids.filter(id => short.has(id) && GhostLogic.watchedLive(state, id, n));
  }
  // The game for someone who shows scores but is watching the week's game behind live (their own clock, or as if live): the week waits,
  // whatever their seat had counted before they fell behind. A copy with the seat at `mark`, the state itself when it has no mark.
  static heldAt(state, playerId, mark){
    const p = Core.getPlayer(state, playerId);
    if(!p || !p.lateJoin) return state;
    const s = copyJson(state);
    const me = Core.getPlayer(s, playerId);
    const seen = Number.isInteger(me.lateJoin.seenThrough) ? Math.min(me.lateJoin.seenThrough, mark) : mark;
    me.lateJoin = { ...me.lateJoin, seenThrough: seen, catchingUp: SpoilerLogic.latestWithResults(s) > seen };
    return s;
  }
  // A seat at your own pace in a game with teams that has none yet (the starter and its computer players: paceAll set their
  // start; a joiner picks theirs as they join, begin). Never while a private draft is still to be revealed (a game made before it
  // aired: its teams come from that).
  static needsTeam(state, playerId){
    const p = Core.getPlayer(state, playerId);
    if(BlindDraftLogic.on(state) && !BlindDraftLogic.isRevealed(state)) return false;
    // (Nor where what you paid holds: a first team's a turn like any other, and whoever watches without one is given it. PaidLogic.)
    if(PaidLogic.on(state)) return false;
    return !!p && GhostLogic.ownPace(state) && GhostLogic.sharedJoin(state) && !!p.lateJoin && GhostLogic.teamSize(state) > 0 && !Core.ownedCastawayIds(state, playerId).length;
  }
  // Exclusive teams at your own pace draft together at the game's start (sync point 1: docs/PLAN-own-pace-games.md): nobody plays
  // an episode before the draft's done.
  static draftsTogether(state){
    return GhostLogic.ownPace(state) && !GhostLogic.sharedJoin(state) && GhostLogic.teamSize(state) > 0;
  }
  // The game as a draft of its reads the cast: as it stands, or at your own pace as it stood before the game's start, where everybody in it is. The season's
  // later statuses never say who can be had (on a finished one only the winner's still in), nor who goes home. BACKLOG 482: a hat dealt nobody and an auction
  // closed as it opened, on a season that had aired. (A turn-based draft's the same: bot-logic.js draftCopy, draft.ts.)
  static draftCast(state){
    if(!GhostLogic.ownPace(state)) return state;
    const start = startEpisode(state);
    return SpoilerLogic.viewThrough(state, Math.max(0, (start === null ? 1 : start) - 1));
  }
  static draftDone(state){
    // On a copy: whoever joined since the order was kept is put in it as it's asked (syncOrder), and this is a look, at a state many looks share.
    const turn = DraftLogic.currentTurn({ ...state });
    return !!(turn && turn.isComplete);
  }
  // Someone joining an exclusive game at your own pace before its draft: a seat in the draft, on the game's start with everyone
  // (no ghost, no late joiner's own start). A reason, or null.
  static paceSeat(state, playerId){
    const p = Core.getPlayer(state, playerId);
    if(!p) return 'No such seat';
    if(DraftLogic.isStarted(state)) return "The draft's started: nobody new joins";
    const start = Math.max(1, startEpisode(state) || 1);
    delete p.ghost;
    p.active = true;
    p.lateJoin = { startEpisode: start, catchingUp: start - 1 < SpoilerLogic.latestWithResults(state), seenThrough: start - 1 };
    return null;
  }
  // Someone joining a game made on an aired episode (paceAll) before any of its results are in: a seat like the maker's, from their own
  // next episode (`seen`: how far they've watched), never the game's start when they've seen it. With results in, begin does this.
  static paceJoin(state, playerId, seen){
    const p = Core.getPlayer(state, playerId);
    const first = startEpisode(state);
    if(!p || p.lateJoin || isGhost(p) || p.active === false || first === null || !GhostLogic.ownPace(state) || (state.settings && state.settings.startedTogether)) return null;
    const end = lastEpisode(state);
    const start = GhostLogic.draftsTogether(state) ? first : Math.min(Math.max(first, (Number.isInteger(seen) ? seen : 0) + 1), end === null ? Infinity : end);
    // Further back than the start: where they are, so the game never moves the show on for them.
    const at = Number.isInteger(seen) ? Math.min(start - 1, seen) : start - 1;
    p.lateJoin = { startEpisode: start, catchingUp: at < SpoilerLogic.latestWithResults(state), seenThrough: at };
    return at;
  }
  // That seat picks its team from who was in before its start: begin's checks, its start left as it is. A reason, or null.
  static pickTeam(state, playerId, castawayIds){
    if(GhostLogic.draftsTogether(state)) return 'Teams here come from the draft';
    if(!GhostLogic.needsTeam(state, playerId)) return GhostLogic.ownPace(state) ? 'You have a team' : 'Not a game at your own pace';
    const p = Core.getPlayer(state, playerId);
    const team = GhostLogic.teamAt(state, playerId, p.lateJoin.startEpisode, castawayIds, { freeAgents: !GhostLogic.sharedJoin(state) });
    if(team.error) return team.error;
    GhostLogic.takeTeam(state, p, team);
    return null;
  }
  // ---- The game's pace (docs/PLAN-own-pace-games.md, "Pace is the game's setting": the user, 2026-11-13) ----
  // One setting per game, for everyone in it:
  //   'own'     at your own pace (settings.ownPace): the game waits for people.
  //   'live'    the calendar runs it, and a move stays open late (below). The default: nothing is stored for it, so every live game
  //             made before the setting plays this way.
  //   'strict'  live, and everything locks at airtime (settings.lockAtAir; set true, never stored false). A ballot played live always is: an
  //             award show says who won as it goes, so nobody picks once it's started, whatever the setting says.
  // It replaced a switch on each seat (player.ownPace, 2026-11-09: "Plays at their own pace", set per game by its Commissioner): how
  // late someone watches is already theirs on the show (their mark), so the game only says what it does about it. A seat still
  // carrying the old flag is covered by 'live'; setPace clears them.
  static pace(state){ return GhostLogic.ownPace(state) ? 'own' : state && state.settings && (state.settings.lockAtAir || GhostLogic.isBallot(state)) ? 'strict' : 'live'; }
  // Who wins each award of an award show (docs/PLAN-award-shows.md). Read off the stored game, which every ballot has: pace is asked for every seat.
  static isBallot(state){ const ask = state && state.settings && state.settings.game && state.settings.game.ask; return Array.isArray(ask) && ask.some(q => !!q && q.awards === true); }
  // Whoever runs the game chooses between live and strict (a Commissioner's write: backstage-games.ts paceWrite). A reason, or null.
  // Own pace is chosen when the game starts (the user, 2026-11-13: a game that starts live stays live).
  static setPace(state, mode){
    if(mode !== 'live' && mode !== 'strict') return mode === 'own' ? 'A game is set at your own pace when it starts' : 'Choose live or strict';
    if(GhostLogic.ownPace(state)) return 'Everyone plays this game at their own pace: it waits for each of you already';
    if(mode === 'strict') state.settings.lockAtAir = true;
    else delete state.settings.lockAtAir;
    (state.players || []).forEach(p => { delete p.ownPace; });
    return null;
  }
  // ---- A move that stays open late (the user, 2026-11-09, as one seat's; everyone's in a game that isn't strict since 2026-11-13) ----
  // For whoever doesn't always watch live (it was Backstage › Members › a person: "Plays at their own pace", player.ownPace).
  // After an episode airs, a seat's moves for it stay open until they've watched it (their spoiler mark
  // passes it) or the next episode airs, whichever is first; then it locks and scores as if made on time. Honour-based. League-wide
  // windows keep their times (a draft, waivers, trades). A seat playing live only: a late joiner still catching up plays this way
  // already (and so does a seat catching up in a game at your own pace; one that has caught up there has this window too,
  // between an episode airing and its results arriving, when settlePace has it catching up again). Their move runs on a copy where the episode is still open (lateCopy, through applyAs), and the
  // episode remembers it was set late (ep.lateSet), the couch's quiet marker.
  static playsOwnPace(state, playerId){
    // (A sport's game plays live for its moves whatever the pace, its lineups and its picks: kicksOff, below; lateWindow never opens for it.)
    const p = Core.getPlayer(state, playerId);
    return !!p && GhostLogic.pace(state) !== 'strict' && !p.disabled && !p.automated && !isGhost(p) && !GhostLogic.isCatchingUp(state, playerId);
  }
  // The episode their moves are open late for at `now` (ms), given their mark (the episode they've watched through; Infinity for
  // someone who sees results as they come in): the latest of the game's episodes that has aired, while they haven't watched it and
  // the next one hasn't aired. { episode, epId, until: the next episode's air time or null } or null. At your own pace nothing
  // closes it but their watching it (the game waits): no `until`, and an episode past the game's span airing doesn't end it.
  static lateWindow(state, playerId, mark, now){
    if(GhostLogic.kicksOff(state)) return null;
    if(!GhostLogic.playsOwnPace(state, playerId) || typeof mark !== 'number' || !Number.isFinite(mark)) return null;
    const t = now || Date.now();
    const aired = (state.episodes || []).filter(e => inPlay(state, e.number) && hasAired(e, t)).sort((a,b) => b.number - a.number)[0];
    if(!aired || mark >= aired.number) return null;
    // Whoever runs the game locked this episode by hand (Backstage's lock): the one exception to the game's pace, for everyone.
    if(aired.lineupsLocked) return null;
    // This seat said it has started watching it (lockIn: the episode-night strip's Lock in): its window closed, as watching closes it.
    if(aired.lockedIn && aired.lockedIn[playerId]) return null;
    if((GhostLogic.startFor(state, playerId) || 1) > aired.number) return null;
    const next = (state.episodes || []).find(e => e.number === aired.number + 1);
    const own = GhostLogic.ownPace(state);
    if(!own && next && hasAired(next, t)) return null;
    return { episode: aired.number, epId: aired.id, until: !own && next && next.airsAt ? next.airsAt : null };
  }
  // The episode-night strip's Lock in (docs/design-round/strip-night-spec.md; the user, 2026-11-18: "I made my picks, I'm about to
  // watch"; built as a real lock 2026-11-19): the seat says it has started watching episode `n`, so its moves for it close for it as
  // its watching would (lateWindow). Per game; the server locks every game of theirs on the season. Honour-based, as the window is.
  // `at`: when (ISO). False when there's no such episode or seat, or it's locked in already.
  static lockIn(state, playerId, n, at){
    const ep = (state.episodes || []).find(e => e.number === n);
    if(!ep || !Core.getPlayer(state, playerId) || (ep.lockedIn && ep.lockedIn[playerId])) return false;
    ep.lockedIn = { ...(ep.lockedIn || {}), [playerId]: at };
    return true;
  }
  // Undo, for a moment only (the toast's): a mis-tap, never a change of heart mid-episode. `now` (ms); `graceMs` since it was made.
  static unlockIn(state, playerId, n, now, graceMs){
    const ep = (state.episodes || []).find(e => e.number === n);
    const at = ep && ep.lockedIn ? ep.lockedIn[playerId] : null;
    if(!at || !(Number(now) - Date.parse(at) <= graceMs)) return false;
    delete ep.lockedIn[playerId];
    if(!Object.keys(ep.lockedIn).length) delete ep.lockedIn;
    return true;
  }
  // A seat catching up: the week it's on (its mark + 1) while that's open to it, to lock in for (the lock-in route): an episode of
  // the game's, from its start, not locked in already. { episode, epId } or null.
  static catchUpWeek(state, playerId, mark){
    if(!GhostLogic.isCatchingUp(state, playerId) || typeof mark !== 'number' || !Number.isFinite(mark)) return null;
    const ep = (state.episodes || []).find(e => e.number === mark + 1);
    if(!ep || !inPlay(state, ep.number) || (GhostLogic.startFor(state, playerId) || 1) > ep.number) return null;
    if(ep.lockedIn && ep.lockedIn[playerId]) return null;
    return { episode: ep.number, epId: ep.id };
  }
  // The episode this seat locked in for while it's one behind it (its mark + 1), else null: the strip's "Locked in".
  static lockedInFor(state, playerId, mark){
    if(typeof mark !== 'number' || !Number.isFinite(mark)) return null;
    const ep = (state.episodes || []).find(e => e.number === mark + 1);
    return ep && ep.lockedIn && ep.lockedIn[playerId] ? ep.number : null;
  }
  // Rule 2 (the user, 2026-12-20, BACKLOG 590): a sport's lineup locks at each player's kickoff for everyone, whether or not they've
  // watched. Own pace and the spoiler shield only hide its results: a seat behind's copy keeps its week's locks (rewindTo), a late
  // move gets no window (lateWindow) and nothing reopens the week (lateCopy, applyAs). A show's game keeps its own-pace lineups.
  // Its picks too (the main session, 2026-12-20, lane 6 part 19): a Pick'em, a Call it, Pick a few or Squares closes at its game's
  // start for everyone, whatever their pace (AnswerLogic.ownWeek steps aside: closed and lateEpisode read the game's clock); a pick
  // missed at the lock is no pick, as anyone's.
  static kicksOff(state){ return StatsLogic.on(state) || SquaresLogic.on(state) || AnswerLogic.onSports(state); }
  // The league as it stood going into episode `n`, with `n` still open: what a late move is checked against (its results hidden,
  // as they would be at airtime; who's on whose team as it is, since waivers and trades keep their times).
  static lateCopy(state, n){
    const s = SpoilerLogic.viewThrough(JSON.parse(JSON.stringify(state)), n - 1);
    delete s.answerWalk;
    delete s.answerLines;
    const ep = s.episodes.find(e => e.number === n);
    if(ep && !GhostLogic.kicksOff(s)){ ep.openPastAir = true; ep.lineupsLocked = false; }
    // (A guess put in for somebody who'd left it isn't their move: GuessLogic.)
    if(ep && ep.picks) ep.picks = ep.picks.filter(k => !k.guessed);
    return s;
  }
  // Whether a seat has made its own move for an episode: a lineup set for it (not one carried in) or a pick.
  static movedFor(state, playerId, epId){
    const ep = (state.episodes || []).find(e => e.id === epId);
    if(!ep) return false;
    return (!!ep.lineups && Object.prototype.hasOwnProperty.call(ep.lineups, playerId)) || (ep.picks || []).some(pk => pk.playerId === playerId && !pk.guessed);
  }
  // The seats the couch is waiting on (head to head's "Waiting on Joanna's lineup"): playing at their own pace, their window open,
  // nothing set for that episode yet. `marks`: each such seat's mark, by player id (the server's). [{ playerId, episode }]. Only a
  // game with a lineup or a pick to set: what else there is to answer lives outside the state.
  static lateWaiting(state, marks, now){
    const pieces = piecesOf(state);
    if(!pieces.hasActiveRoster && !pieces.hasWeeklyPicks) return [];
    return (state.players || []).filter(p => GhostLogic.playsOwnPace(state, p.id)).map(p => {
      const w = GhostLogic.lateWindow(state, p.id, marks && marks.get ? marks.get(p.id) : null, now);
      return w && !GhostLogic.movedFor(state, p.id, w.epId) ? { playerId: p.id, episode: w.episode } : null;
    }).filter(Boolean);
  }
  // The commissioner brings a ghost into the league: visible to everyone, in the waiver order. Their team and points come with them. In an exclusive-ownership league a
  // castaway they share with someone stays shared -- the one place exclusivity bends.
  static convert(state, playerId){
    const p = Core.getPlayer(state, playerId);
    if(!p || !p.ghost) return false;
    delete p.ghost;
    p.active = true;
    if(!state.draftOrder.includes(playerId)) state.draftOrder.push(playerId);
    return true;
  }

  // The league as one viewer may see it. `viewerId` is their player (null for none); `seenThrough`
  // their spoiler mark (null = sees everything). Never mutates `state`.
  //   - Everyone: every ghost but themselves taken out, as if they'd never joined.
  //   - A late joiner catching up: the league ends at the episode after their mark (see the class note).
  //   - Then the usual spoiler view (SpoilerLogic.viewThrough) at their mark.
  // opts.full: the copy the reveal works from instead (the client's fullState) -- the same, except
  // their week's results are still in it, so the reveal has something to show. Never later ones.
  // (And where what you paid holds, nothing anybody's done for an episode that hasn't started for them: PaidLogic.hide.)
  static viewFor(state, viewerId, seenThrough, opts){
    const out = GuessLogic.hide(GhostLogic.viewOf(state, viewerId, seenThrough, opts), state, viewerId, seenThrough);
    return PaidLogic.on(state) ? PaidLogic.hide(out, state, viewerId, seenThrough, opts) : out;
  }
  static viewOf(state, viewerId, seenThrough, opts){
    const out = GhostLogic.viewAt(state, viewerId, seenThrough, opts);
    // A sport's week in progress (docs/PLAN-sports-ready.md step 1.1, part 2) past the mark of a seat playing at its own pace that's
    // caught up stays out of its copy, as the week will once it's final and they're catching up to it: the game waits for them (the
    // season's guard tells a caught-up seat everything, and before part 2 nothing past its mark had a line). Only a week in
    // progress: nothing else past a caught-up seat's mark has results. Step 1.1, part 3: a seat with no pace of its own yet (a game
    // made at its own pace before it aired, before its first results: paceTogether; settlePace gives it one then) is caught up
    // too, so no week in progress at all, live points or a game final so far.
    if(opts && opts.full) return out;
    if(!GhostLogic.ownPace(state)) return out;
    const lj = GhostLogic.lateJoinOf(state, viewerId);
    if(lj ? (lj.catchingUp || !Number.isInteger(lj.seenThrough)) : !Core.getPlayer(state, viewerId)) return out;
    const mark = lj ? lj.seenThrough : -Infinity;
    const past = new Set((out.episodes || []).filter(e => e.number > mark && EpisodeLogic.inProgress(e)).map(e => e.number));
    if(!past.size) return out;
    const s = out === state ? JSON.parse(JSON.stringify(state)) : out;
    delete s.answerWalk;
    delete s.answerLines;
    s.episodes.forEach(ep => { if(past.has(ep.number)){ delete ep.statLines; delete ep.statBouts; delete ep.statGames; delete ep.statEarly; delete ep.statGameStates; } });
    return s;
  }
  static viewAt(state, viewerId, seenThrough, opts){
    const full = !!(opts && opts.full);
    const others = new Set((state.players || []).filter(p => isGhost(p) && p.id !== viewerId).map(p => p.id));
    const catchingUp = GhostLogic.isCatchingUp(state, viewerId) && Number.isInteger(seenThrough);
    if(!others.size && !catchingUp) return full ? state : SpoilerLogic.viewThrough(state, seenThrough);
    let s = copyJson(state);
    // A game of questions' walk (A11 part 2b), and a draft's own questions' lines (C2 part 4c), were worked out on more than this copy
    // holds: they're the copy's to work out again.
    delete s.answerWalk;
    delete s.answerLines;
    if(others.size) GhostLogic.stripPlayers(s, others);
    if(catchingUp || !full) s = SpoilerLogic.viewThrough(s, full ? seenThrough + 1 : seenThrough, true);
    // (And again once their later pickups are undone: somebody who came in past their mark is nobody's by then.)
    if(catchingUp){ GhostLogic.rewindTo(s, seenThrough); ComeInLogic.cut(s, full ? seenThrough + 1 : seenThrough); }
    // A14 part 4: secret roles revealed after the episode they're about to reveal stay hidden with its results.
    if(catchingUp && s.secretRoles && !(s.secretRoles.at <= (full ? seenThrough + 1 : seenThrough))) delete s.secretRoles;
    // Someone who started after your week picked their team from who was still in then: their team would say who survives, so in
    // your copy they hold nobody yet (own-pace games, part 3a: a friend who joins later than you).
    if(catchingUp){
      const later = new Set((s.players || []).filter(p => p.id !== viewerId && p.lateJoin && Number.isInteger(p.lateJoin.startEpisode) && p.lateJoin.startEpisode > seenThrough + 1).map(p => p.id));
      if(later.size) s.castaways.forEach(c => { if(ownerListOf(c).some(id => later.has(id))) c.ownerIds = ownerListOf(c).filter(id => !later.has(id)); });
      (s.players || []).forEach(p => { if(later.has(p.id)) delete p.teamOrder; });
    }
    return s;
  }
  // The late joiners a commissioner manages (Players & invites), from the real state.
  static ghosts(state){ return (state.players || []).filter(p => isGhost(p) && !p.disabled); }
  static stripPlayers(s, ids){
    const keep = id => !ids.has(id);
    s.players = s.players.filter(p => keep(p.id));
    s.draftOrder = (s.draftOrder || []).filter(keep);
    s.castaways.forEach(c => {
      c.ownerIds = ownerListOf(c).filter(keep);
      if(c.formerOwnerId && !keep(c.formerOwnerId)) c.formerOwnerId = null;
    });
    s.episodes.forEach(ep => {
      ids.forEach(id => { if(ep.lineups) delete ep.lineups[id]; if(ep.captains) delete ep.captains[id]; });
      ep.picks = (ep.picks || []).filter(pk => keep(pk.playerId));
      (ep.bets || []).forEach(b => { b.predictions = (b.predictions || []).filter(pr => keep(pr.playerId)); });
    });
    s.finalePredictions = (s.finalePredictions || []).filter(fp => keep(fp.playerId));
    if(s.midSeason){
      if(s.midSeason.log) s.midSeason.log = s.midSeason.log.filter(tx => keep(tx.playerId));
      if(s.midSeason.priority) s.midSeason.priority = s.midSeason.priority.filter(keep);
      for(const k of ['backs', 'thought']) if(s.midSeason[k]) ids.forEach(id => { delete s.midSeason[k][id]; });
    }
  }
  // Ends a (spoiler-trimmed) copy at episode seen+1, which plays as though it airs tonight.
  static rewindTo(s, seen){
    const now = seen + 1;
    // A league in catch-up mode (RevealLogic) is somewhere ahead of them; to them it's simply live at
    // their week -- its pointer would say how far the season has run.
    if(s.settings) s.settings.revealedThroughEpisode = null;
    s.episodes = s.episodes.filter(ep => ep.number <= now);
    // Rule 2 (kicksOff): a sport's lineup keeps its week's locks in their copy (its kickoffs, its day's or week's lock, a hand lock),
    // so it locks at each player's kickoff as everyone's does; only its results wait for them. It replaced the honour window
    // (BACKLOG 469 d: a player shut the sport's hours after his game) and the week played as one lineup until its results (step 2.6).
    const kicks = GhostLogic.kicksOff(s);
    s.episodes.forEach(ep => {
      if(ep.number < now) return;
      if(!kicks){
        delete ep.airsAt;
        delete ep.locksAt;
        delete ep.gameStarts;
        delete ep.holdingGames;
        ep.lineupsLocked = false;
      }
      // A title can give the episode away ("The Blindside"); the number is enough.
      ep.title = null; ep.airDate = null;
    });
    // Pickups and swaps made after their mark: undone, newest first. A pickup says someone left.
    const ms = s.midSeason;
    if(ms){
      const later = (ms.log || []).filter(tx => Number.isInteger(tx.episode) && tx.episode > seen);
      [...later].reverse().forEach(tx => MidSeasonLogic.revert(s, tx));
      ms.log = (ms.log || []).filter(tx => !later.includes(tx));
      // A later waiver week was opened by results they haven't seen.
      if(ms.waivers) ms.waivers.periods = WaiverLogic.periods(s).filter(p => p.episode <= seen);
    }
  }
  // Runs one of a late joiner's own moves (a lineup, a pick) against the league as THEY see it, then
  // copies just their part of the episode back. That's what makes their week's lineup open when the
  // real episode aired long ago, and their eligibility follow the cast as it stood then.
  // opts.late: someone playing a live game at their own pace (playsOwnPace), on the copy where the aired episode is still open
  // (lateCopy); the episode remembers it was set late (ep.lateSet), when anything of theirs changed.
  static applyAs(state, playerId, seenThrough, epId, fn, opts){
    const late = !!(opts && opts.late);
    const view = late ? GhostLogic.lateCopy(state, seenThrough + 1) : GhostLogic.viewFor(state, playerId, seenThrough);
    const vEp = view.episodes.find(e => e.id === epId);
    const ep = state.episodes.find(e => e.id === epId);
    if(!vEp || !ep) return 'That episode is ahead of you';
    if(vEp.number !== seenThrough + 1) return 'Only this week’s episode is open';
    // Catching up, starting to watch the week (lockIn, from Watch along or Lock in) closes its moves, as revealing it would (the user,
    // 2026-12-02: "if I'm watching along it essentially means I'm locking in my lineups"). A late move (opts.late) never gets here
    // locked in: lateWindow closes on it first.
    if(!late && ep.lockedIn && ep.lockedIn[playerId]) return 'You’ve started watching it, so it’s locked';
    const theirs = e => JSON.stringify([
      e.lineups && e.lineups[playerId], e.captains && e.captains[playerId], e.groupSlots && e.groupSlots[playerId], (e.picks || []).filter(pk => pk.playerId === playerId),
    ]);
    const before = late ? theirs(ep) : null;
    const lineupBefore = JSON.stringify(ep.lineups && ep.lineups[playerId]);
    const result = fn(view);
    if(vEp.lineups && Object.prototype.hasOwnProperty.call(vEp.lineups, playerId)){
      ep.lineups = ep.lineups || {};
      ep.lineups[playerId] = vEp.lineups[playerId];
      // A sport's copy keeps the week's kickoffs (rule 2: kicksOff), so its sets keep their times, as a live seat's (ep.lineupsAt: each
      // game counts for whoever was in when it started). A show's copy plays the week as one lineup (no game-by-game locks in it:
      // rewindTo, lateCopy), so one set there is the week's: a set timed before it would otherwise outrank it (step 2.6).
      if(GhostLogic.kicksOff(state)){
        if(vEp.lineupsAt && vEp.lineupsAt[playerId]){ ep.lineupsAt = ep.lineupsAt || {}; ep.lineupsAt[playerId] = vEp.lineupsAt[playerId]; }
      } else if(JSON.stringify(ep.lineups[playerId]) !== lineupBefore && ep.lineupsAt && ep.lineupsAt[playerId]) delete ep.lineupsAt[playerId];
      // BACKLOG 469 (h): set on their copy, so no longer the one their draft filled.
      if(ep.draftFilled && ep.draftFilled[playerId] && !(vEp.draftFilled && vEp.draftFilled[playerId])) delete ep.draftFilled[playerId];
    }
    // A lineup's captain (A9 part 2), as their lineup.
    if(vEp.captains && Object.prototype.hasOwnProperty.call(vEp.captains, playerId)){
      ep.captains = ep.captains || {};
      ep.captains[playerId] = vEp.captains[playerId];
    }
    // Group slots (A10 part 1), as their lineup.
    if(vEp.groupSlots && Object.prototype.hasOwnProperty.call(vEp.groupSlots, playerId)){
      ep.groupSlots = ep.groupSlots || {};
      ep.groupSlots[playerId] = vEp.groupSlots[playerId];
    }
    ep.picks = [...(ep.picks || []).filter(pk => pk.playerId !== playerId), ...(vEp.picks || []).filter(pk => pk.playerId === playerId)];
    if(late && typeof result !== 'string' && theirs(ep) !== before){
      ep.lateSet = ep.lateSet || {};
      ep.lateSet[playerId] = true;
    }
    return typeof result === 'string' ? result : null;
  }
}

// ---------- GuessLogic: what goes in for somebody who forgets (extras.forgot: 'guess') ----------
// Somebody who leaves an episode's pick, or its questions, has a guess put in for them once it has closed (its start; catching up, once they've seen it or
// said they're watching), kept with `guessed` on it: a pick's in the state, an answer's in game_answers. Drawn once (bot-logic.js guesses) from what could be
// seen before that episode, so results that are in by then don't come into it, and it never changes under them. Never a question with a stake on it.
// It's a guess and not whoever's the favorite: with the favorite put in, somebody who never answers wins more than their share of a table that guesses
// (scripts/dev-test/plays-well.js never).
// Somebody whose own pick is still open to them (they watch late: GhostLogic.lateWindow) isn't shown the guess: to them it's still to make, and theirs
// replaces it.
class GuessLogic {
  static on(state){ return Spec.guesses(gameOf(state)); }
  // Whether episode `n` has closed for this seat, as far as putting a guess in goes: for everybody at its start, late window or not.
  static seen(p){
    const lj = p.lateJoin || {};
    return Number.isInteger(lj.seenThrough) ? lj.seenThrough : Number.isInteger(lj.startEpisode) ? lj.startEpisode - 1 : -1;
  }
  static shut(state, p, ep, now){
    if(!GhostLogic.isCatchingUp(state, p.id)) return EpisodeLogic.hasResults(ep) || closedForPlay(ep, now);
    return ep.number <= GuessLogic.seen(p) || !!ep.lineupsLocked || !!(ep.lockedIn && ep.lockedIn[p.id]);
  }
  // Whether it's still theirs to make, for the one looking (`mark`: how far they've watched; null sees everything).
  static openTo(state, playerId, ep, mark, now){
    const p = Core.getPlayer(state, playerId);
    if(!p) return false;
    if(GhostLogic.isCatchingUp(state, playerId)) return ep.number > (Number.isInteger(mark) ? mark : GuessLogic.seen(p)) && !ep.lineupsLocked && !(ep.lockedIn && ep.lockedIn[playerId]);
    if(!(EpisodeLogic.hasResults(ep) || closedForPlay(ep, now))) return true;
    const w = GhostLogic.lateWindow(state, playerId, Number.isInteger(mark) ? mark : Infinity, now);
    return !!w && w.episode === ep.number;
  }
  // What people have left: [{ playerId, ep, q }] (q null: the episode's pick), in order, each closed for them with nothing in. `rows`: the game's answers.
  // `o.seats`: only these (a seat nobody's in is left empty).
  static left(state, rows, o){
    const opt = o || {};
    if(!GuessLogic.on(state)) return [];
    const game = gameOf(state), pick = game.get.by === 'pick';
    const qs = pick ? [null] : AnswerLogic.questions(state).filter(Spec.guessable);
    const have = new Set((rows || []).map(r => `${r.playerId}|${r.question}|${r.episode}`));
    const eps = (state.episodes || []).filter(e => inPlay(state, e.number)).sort((a, b) => a.number - b.number);
    const out = [];
    for(const p of state.players || []){
      if(p.automated || p.disabled || p.active === false || isGhost(p) || GhostLogic.needsStart(state, p.id) || (opt.seats && !opt.seats.has(p.id))) continue;
      const from = GhostLogic.startFor(state, p.id);
      for(const ep of eps){
        if(from === null || ep.number < from || !GuessLogic.shut(state, p, ep, opt.now)) continue;
        for(const q of qs) if(q ? AnswerLogic.opensAt(state, q, ep.number) && !have.has(`${p.id}|${q.id}|${ep.number}`) : !(ep.picks || []).some(k => k.playerId === p.id)) out.push({ playerId: p.id, ep, q });
      }
    }
    if(!out.length) return out;
    // Nothing for somebody already out, or once the game's over.
    if(pick){
      const parts = PickEmLogic.parts(state), ends = PickEmLogic.endsAt(state), all = parts && parts.lives !== null ? PickEmLogic.histories(state) : null;
      return out.filter(x => (ends === null || x.ep.number <= ends) && !(all && all.get(x.playerId) && all.get(x.playerId).out !== null && all.get(x.playerId).out < x.ep.number));
    }
    const w = Spec.answerParts(game) ? AnswerLogic.walk(state, rows || [], AnswerLogic.facts(state)) : null;
    return w ? out.filter(x => (w.ends === null || w.ends === undefined || x.ep.number <= w.ends) && !(w.out && Number.isInteger(w.out[x.playerId]) && w.out[x.playerId] < x.ep.number)) : out;
  }
  // The answers as this seat may see them: a guess put in for them waits while the question's still theirs to answer.
  static answersFor(state, rows, playerId, mark, now){
    if(!playerId || !rows.some(r => r.guessed && r.playerId === playerId)) return rows;
    return rows.filter(r => {
      if(!r.guessed || r.playerId !== playerId) return true;
      const ep = (state.episodes || []).find(e => e.number === r.episode);
      return !ep || !GuessLogic.openTo(state, playerId, ep, mark, now);
    });
  }
  // The same for picks, on a viewer's copy (`out`, made from `state`).
  static hide(out, state, playerId, mark, now){
    const at = (state.episodes || []).filter(e => (e.picks || []).some(k => k.playerId === playerId && k.guessed) && GuessLogic.openTo(state, playerId, e, mark, now)).map(e => e.number);
    if(!at.length) return out;
    const s = out === state ? { ...state, episodes: state.episodes.slice() } : out;
    s.episodes = s.episodes.map(e => (at.includes(e.number) ? { ...e, picks: (e.picks || []).filter(k => k.playerId !== playerId) } : e));
    return s;
  }
}

// ---------- RuleChangeLogic: a commissioner's say over season rule changes ----------
// docs/PLAN-season-rule-changes.md. An admin approves a change for a whole season; every league on it
// is OFFERED it (settings.seasonRuleChanges, server-written), and a league scores only what its
// commissioner ADOPTS (settings.adoptedRuleChanges, each a frozen snapshot) -- decided 2026-10-06: in a
// running league, whether a new rule scores, and for how much, is the commissioner's call. Declining is
// remembered per version (settings.declinedRuleChanges), so an admin's later edit is offered again.
//
// Pure: the league route (api/leagues/:id/rule-changes) wraps these with the database side -- applying
// the season's results again after an adopt, so ones that needed the new events land, and forgetting
// the ledger entries a remove takes back.
class RuleChangeLogic {
  static offered(state){ return (state.settings && state.settings.seasonRuleChanges) || []; }
  static adopted(state){ return (state.settings && state.settings.adoptedRuleChanges) || []; }
  static declined(state){ return (state.settings && state.settings.declinedRuleChanges) || []; }

  // Offered changes waiting on the commissioner: not adopted at this version, and not declined at it.
  static pending(state){
    const adopted = RuleChangeLogic.adopted(state);
    const declined = RuleChangeLogic.declined(state);
    return RuleChangeLogic.offered(state).filter(c =>
      !adopted.some(a => a.id === c.id && (a.version || 1) >= (c.version || 1)) &&
      !declined.some(d => d.id === c.id && (d.version || 1) >= (c.version || 1)));
  }
  // Each adopted change with where it stands against what's offered now: 'current', 'updated' (the
  // admin has edited it since; the league still plays the version it adopted) or 'withdrawn'.
  static adoptedStatus(state){
    const offered = RuleChangeLogic.offered(state);
    return RuleChangeLogic.adopted(state).map(a => {
      const o = offered.find(c => c.id === a.id);
      return { change: a, status: !o ? 'withdrawn' : (o.version || 1) > (a.version || 1) ? 'updated' : 'current' };
    });
  }
  // What adopting `change` would leave out, against this league's rules without it (its own copy may
  // already have something the change adds): [{ change, what, why }]. Throws for a malformed change.
  static fit(state, change){
    const others = RuleChangeLogic.adopted(state).filter(a => a.id !== change.id);
    const base = formatOf({ ...state, settings: { ...state.settings, adoptedRuleChanges: [] } });
    return Formats.applyChanges(base.data, [...others, change]).skipped.filter(s => s.change === change.id);
  }
  // The points a new event starts at in this league: the change's suggestion, by ownership mode.
  static suggestedPoints(state, ev){ return defaultPointsFor(ev, ownershipModeOf(state)); }

  // Adopts the OFFERED change `id` (its current version), replacing any older version this league
  // adopted, with `points` (eventId -> number) for the events it adds; an event left out keeps the
  // change's suggestion. Returns { change, skipped } or null when nothing like that is offered.
  static adopt(state, id, points){
    const change = RuleChangeLogic.offered(state).find(c => c.id === id);
    if(!change) return null;
    const skipped = RuleChangeLogic.fit(state, change);
    const s = state.settings;
    s.adoptedRuleChanges = [...RuleChangeLogic.adopted(state).filter(a => a.id !== id), JSON.parse(JSON.stringify(change))];
    s.declinedRuleChanges = RuleChangeLogic.declined(state).filter(d => d.id !== id);
    if(!s.declinedRuleChanges.length) delete s.declinedRuleChanges;
    const added = ((change.delta && change.delta.addEvents) || []).map(e => e.id);
    const next = { ...(s.eventPoints || {}) };
    for(const eid of added){
      const n = points ? Number(points[eid]) : NaN;
      if(Number.isFinite(n)) next[eid] = roundPoints(n);
    }
    s.eventPoints = next;
    return { change, skipped };
  }
  // Not for this league -- at this version. A later edit by the admin is offered again.
  static decline(state, id){
    const change = RuleChangeLogic.offered(state).find(c => c.id === id);
    if(!change) return false;
    state.settings.declinedRuleChanges = [...RuleChangeLogic.declined(state).filter(d => d.id !== id), { id, version: change.version || 1 }];
    return true;
  }
  // Stops scoring an adopted change: its snapshot goes, and so do the results of the events it added
  // (recorded ones -- implied ones are derived, and vanish with the rules), and their point values.
  // Returns the event ids it took back (the route forgets their ledger entries), or null.
  static remove(state, id){
    const a = RuleChangeLogic.adopted(state).find(x => x.id === id);
    if(!a) return null;
    const added = ((a.delta && a.delta.addEvents) || []).map(e => e.id);
    const s = state.settings;
    s.adoptedRuleChanges = RuleChangeLogic.adopted(state).filter(x => x.id !== id);
    if(!s.adoptedRuleChanges.length) delete s.adoptedRuleChanges;
    if(s.eventPoints){
      const next = { ...s.eventPoints };
      added.forEach(eid => { delete next[eid]; });
      s.eventPoints = next;
    }
    const gone = new Set(added);
    state.episodes.forEach(ep => { if(ep.scoringEvents) ep.scoringEvents = ep.scoringEvents.filter(ev => !gone.has(ev.type)); });
    return added;
  }
}

class SetupLogic {
  // Ordered, and the order is the point: each step is only offered once its predecessor is answered.
  //
  // `applies` lets a step drop out entirely for a league type it's meaningless for, rather than
  // asking a Pick'em commissioner to answer an ownership question that has no effect.
  //
  // `defaulted` marks the two steps that arrive pre-filled. Name/show/season are genuinely blank
  // until someone answers them; league type and ownership can't be, because getLeagueType() and
  // every strategy lookup have to resolve to something from the first render. So they count as done
  // -- the reveal shouldn't stall on them -- but the UI says "(default)" rather than showing a tick
  // that implies a human chose it. Confirming setup is what turns that into a real decision.
  //
  // `value` is what's currently selected, so the checklist can double as a summary of the answers.
  static steps(state, leagueName){
    const st = state.settings || {};
    const hasSeason = st.wikiSeason !== null && st.wikiSeason !== undefined && st.wikiSeason !== '';
    return [
      { id:'name', label:'Name your league', done: !!(leagueName && String(leagueName).trim()),
        value: leagueName || null },
      { id:'show', label:'Pick the show', done: !!st.showId, value: st.showId || null },
      { id:'season', label:'Pick the season', done: hasSeason, value: hasSeason ? String(st.wikiSeason) : null },
      { id:'type', label:'Choose a league type', done: !!st.leagueTypeId, defaulted: true,
        value: getLeagueType(state).name },
      { id:'ownership', label:'Choose how ownership works', done: !!st.ownershipMode, defaulted: true,
        value: st.ownershipMode, applies: piecesOf(state).hasRoster },
      // Only worth asking once there IS a season to be behind, and defaulted like type/ownership so
      // it can never stall the guide. It's asked here rather than left to League Settings because
      // it's a decision about a season already in progress -- the answer stops mattering the moment
      // the connector has filed the results the league was trying not to see.
      { id:'pace', label:'Choose when results arrive', done: true, defaulted: true,
        applies: hasSeason,
        value: RevealLogic.isCatchingUp(state)
          ? `catching up, through episode ${RevealLogic.revealedThrough(state)}`
          : 'live' }
    ].filter(s => s.applies !== false);
  }
  // True once a commissioner has confirmed the basics -- or for any league predating guided setup.
  static isComplete(state){ return (state.settings || {}).setupComplete !== false; }
  // Every step answered. Distinct from isComplete: answered-but-not-confirmed is the state in which
  // the "finish setup" affordance appears.
  static basicsAnswered(state, leagueName){ return SetupLogic.steps(state, leagueName).every(s => s.done); }
  // The id of the first unanswered step, or null. Everything after it stays hidden.
  static nextStep(state, leagueName){
    const s = SetupLogic.steps(state, leagueName).find(x => !x.done);
    return s ? s.id : null;
  }
  // Whether a given step's control should be shown yet: answered steps stay visible (so an answer
  // can be changed), and exactly one unanswered step is offered at a time.
  static isStepVisible(state, leagueName, stepId){
    if(SetupLogic.isComplete(state)) return true;
    const steps = SetupLogic.steps(state, leagueName);
    const i = steps.findIndex(s => s.id === stepId);
    if(i < 0) return false;
    return steps.slice(0, i).every(s => s.done);
  }
  // Marks setup done. Idempotent, and deliberately one-way: there's no "unfinish", because the gate
  // exists to guide a new league, not to be a mode someone toggles.
  static complete(state){ state.settings.setupComplete = true; }
}

// ---------- Migrations: default state + backward-compat upgrades for older saved leagues ----------
// Migrates an episode from the old fixed-category prediction schema (predictions[]
// keyed by a settings.bonusCategories id, plus a single actual{} per category) to
// free-text bets: one bet per old category, one prediction per player guess.
// Not part of the public API (never called directly by app.js or any server route) -- only
// Migrations.migrateLeagueState calls it, so it stays a plain function, not a class method.
function migrateEpisodeToBets(ep, oldCategories, castaways, tribes){
  ep.bets = [];
  if(ep.predictions && ep.predictions.length){
    const byCategory = {};
    ep.predictions.forEach(pred=>{
      (byCategory[pred.category] = byCategory[pred.category] || []).push(pred);
    });
    Object.keys(byCategory).forEach(catId=>{
      const catDef = (oldCategories||[]).find(c=>c.id===catId);
      const actualVal = ep.actual ? ep.actual[catId] : null;
      const resolveText = id => {
        const cw = (castaways||[]).find(c=>c.id===id);
        if(cw) return cw.name;
        const tb = (tribes||[]).find(t=>t.id===id);
        return tb ? tb.name : String(id);
      };
      ep.bets.push({
        id: Core.uid('bet'),
        label: catDef ? catDef.label : 'Prediction',
        points: catDef ? catDef.points : 1,
        predictions: byCategory[catId].map(p=>({
          id: Core.uid('pred'),
          playerId: p.playerId,
          guess: resolveText(p.guess),
          correct: actualVal ? (actualVal === p.guess) : null
        }))
      });
    });
  }
  delete ep.predictions;
  delete ep.actual;
}
class Migrations {
  // A brand-new league, with NOTHING assumed about what it's for.
  //
  // This used to seed SEED_CASTAWAYS -- the Survivor 51 cast -- so every new league, whatever show
  // it was actually for, opened with 21 strangers already in it that a commissioner had to delete by
  // hand. A real league's cast comes from the commissioner or the wiki connector; the demo builds
  // its own (buildMockSeasonState). SEED_CASTAWAYS stays exported but is no longer auto-applied.
  //
  // showId is likewise null rather than 'survivor', because nobody has chosen yet and pretending
  // otherwise is what made "pick your show" invisible. leagueTypeId/ownershipMode DO keep working
  // defaults, because getLeagueType() and every strategy lookup must always resolve to something;
  // setupComplete is what tracks whether a commissioner has actually confirmed them -- see
  // setupChecklist below.
  static defaultState(){
    const players = [];
    return {
      players,
      tribes: [],
      castaways: [],
      episodes: [],
      finalePredictions: [],
      finaleActual: { top3: [], winner: null },
      midSeason: { log:[] },
      draftOrder: players.map(p=>p.id),
      draftPicksMade: 0,
      draftForceStarted: false,
      // The PUBLIC half of a blind draft (shared ownership mode only, inert otherwise) -- who has
      // locked in and whether the reveal has happened. The picks themselves are deliberately not
      // here; see BlindDraftLogic's comment and db/migrations/0004_blind_draft_picks.sql.
      blindDraft: { lockedPlayerIds: [], revealedAt: null },
      settings: {
        teamSize: 3,
        bonusEnabled: true,
        replenishOrderBy: 'rolling',
        defaultBetPoints: 1,
        finaleTop3Points: 1,
        finaleWinnerPoints: 3,
        finalePredictionScope: 'open',
        draftScheduledAt: null,
        leagueTypeId: 'classic-draft',
        // Null until a commissioner picks one from the admin-managed catalog (/api/shows). Existing
        // leagues hold 'survivor', which is why no migration is needed; only leagues created from
        // here on start unanswered.
        showId: null,
        // The show's format id (shows.format), cached here by the server whenever showId is set, so
        // formatOf() can answer without a database. Null reads as the default format.
        showFormat: null,
        // False ONLY on leagues created after the guided-setup change; absent on every league that
        // predates it, and `!== false` is what the UI tests, so an existing league is never sent
        // back through setup. Flipped true when the commissioner confirms the basics.
        setupComplete: false,
        // Which real season this league is tracking, for the wiki connector (db/wiki-sync.js) to
        // know what to fetch -- e.g. 44 means the "Survivor 44" wiki page. Null until a
        // commissioner sets it; the connector refuses to run without it rather than guessing.
        wikiSeason: null,
        // Catch-up mode (see RevealLogic): null means live -- whatever the wiki knows is offered
        // for review as soon as the connector reads it, which is what every league did before this
        // existed. An integer means the league is deliberately behind: it may see episodes 1..n and
        // nothing past that, so a league formed in week 4 can still play episode 1 as though it
        // were airing tonight. 0 is the starting line.
        revealedThroughEpisode: null,
        // Late joiners (GhostLogic): someone joining once the league is underway plays the season
        // from an episode of their choosing, unseen by the league until the commissioner adds them.
        allowLateJoiners: true,
        // Optional mid-season mechanics, both OFF until a commissioner turns them on -- plenty of
        // leagues never run either. Gated together with the league type's own capability; see
        // replenishAvailable/tradeAvailable above.
        replenishEnabled: false,
        tradeEnabled: false,
        // Same opt-in shape, gated with supportsFinalePredictions; see finalePredictionsAvailable above.
        finalePredictionsEnabled: false,
        // 'exclusive' (one owner per castaway, snake draft) or 'shared' (many owners, blind draft).
        // Roster league types only; see SHARED_OWNERSHIP_VARIANTS for what flipping it changes.
        ownershipMode: 'exclusive',
        // Active Roster only. rosterSize() derives the draft's per-player total from these two for
        // that league type, so they replace teamSize there rather than sitting alongside it.
        activeSlots: 3,
        benchSlots: 2,
        eventPoints: defaultEventPoints(),
        // Pick'em-only, but defaulted for every league (same as finaleTop3Points/etc above being
        // defaulted even for classic-draft leagues that will never read them): a league can
        // switch leagueTypeId, so this should already be sane if it does. Value per the plan doc:
        // "assumed +1 for a correct pick... never explicitly confirmed" -- flagged there, not
        // resolved here; change this default if the real answer turns out to be something else.
        pickemCorrectPoints: 1
      }
    };
  }
  // Applies all backward-compat migrations to a raw parsed state object (from localStorage,
  // an uploaded JSON backup, or a league row) and returns it. Pure — no localStorage access.
  static migrateLeagueState(raw){
    const s = raw;
    // Scalar `ownerId` -> `ownerIds` array (see Core's ownership comment). Runs FIRST because
    // everything below that reads ownership (draftPicksMade, acquiredVia) expects the new shape.
    // Old saves are all exclusive-ownership, so a scalar owner becomes a one-element array.
    // Note this only covers uploaded JSON backups and freshly-imported state -- league rows
    // already in Postgres are converted once by db/migrations/0003_castaway_owner_ids.sql, since
    // withLeagueLock reads leagues.state straight out of the JSONB column without migrating.
    (s.castaways||[]).forEach(c=>{
      if(!Array.isArray(c.ownerIds)) c.ownerIds = c.ownerId ? [c.ownerId] : [];
      delete c.ownerId;
    });
    if(!s.midSeason) s.midSeason = {log:[]};
    if(!Array.isArray(s.midSeason.log)) s.midSeason.log = [];
    if(!s.finalePredictions) s.finalePredictions = [];
    if(!s.finaleActual) s.finaleActual = {top3:[], winner:null};
    // Not the engine's default ('rolling', which defaultState writes into every league made here): a save from before
    // 'rolling' existed (SurvivorDraft's, which this file was forked from) ordered waivers by most points when it had no
    // order, so that's what it keeps. Every league made here has the field, so the engine's default never meets one.
    if(!s.settings.replenishOrderBy) s.settings.replenishOrderBy = 'mostPoints';
    if(!s.settings.defaultBetPoints) s.settings.defaultBetPoints = 1;
    if(!s.settings.finalePredictionScope) s.settings.finalePredictionScope = 'open';
    if(!s.settings.leagueTypeId) s.settings.leagueTypeId = 'classic-draft';
    if(!s.settings.showId) s.settings.showId = 'survivor';
    if(typeof s.settings.pickemCorrectPoints !== 'number') s.settings.pickemCorrectPoints = 1;
    // Every pre-existing league is exclusive-ownership by construction (it's the only mode that
    // existed), so defaulting rather than inferring is correct here.
    if(!s.settings.ownershipMode) s.settings.ownershipMode = 'exclusive';
    if(typeof s.settings.wikiSeason === 'undefined') s.settings.wikiSeason = null;
    // Default OFF like a new league, EXCEPT where a round is already running -- backfilling those
    // to false would strand an in-flight replenish/swap with no UI left to finish or cancel it.
    if(typeof s.settings.activeSlots !== 'number') s.settings.activeSlots = 3;
    if(typeof s.settings.benchSlots !== 'number') s.settings.benchSlots = 2;
    // Merge rather than replace, so a league that customised some types keeps those and picks up
    // catalog defaults for any type added since.
    s.settings.eventPoints = { ...defaultEventPoints(s), ...(s.settings.eventPoints || {}) };
    if(typeof s.settings.replenishEnabled !== 'boolean') s.settings.replenishEnabled = !!(s.midSeason && s.midSeason.replenish);
    if(typeof s.settings.tradeEnabled !== 'boolean') s.settings.tradeEnabled = !!(s.midSeason && s.midSeason.trade);
    // Default OFF like a new league, EXCEPT where predictions already exist -- same reasoning as
    // replenishEnabled/tradeEnabled above, backfilling those to false would strand picks already made.
    if(typeof s.settings.finalePredictionsEnabled !== 'boolean'){
      s.settings.finalePredictionsEnabled = (s.finalePredictions && s.finalePredictions.length > 0)
        || !!(s.finaleActual && (s.finaleActual.winner || (s.finaleActual.top3||[]).some(Boolean)));
    }
    if(!s.blindDraft) s.blindDraft = { lockedPlayerIds: [], revealedAt: null };
    if(!s.draftOrder) s.draftOrder = (s.players||[]).map(p=>p.id);
    if(typeof s.draftPicksMade !== 'number') s.draftPicksMade = (s.castaways||[]).filter(c=>ownerListOf(c).length).length;
    if(typeof s.draftForceStarted !== 'boolean') s.draftForceStarted = false;
    if(typeof s.settings.draftScheduledAt === 'undefined') s.settings.draftScheduledAt = null;
    (s.players||[]).forEach(p=>{ if(typeof p.active !== 'boolean') p.active = true; });
    (s.castaways||[]).forEach(c=>{
      // Migrate the old boolean flag to the richer acquiredVia/formerOwnerId/departedVia model.
      // Best-effort only: existing saves can't fully recover pre-replenish/trade history.
      if(typeof c.acquiredVia === 'undefined') c.acquiredVia = c.draftedViaSnake ? 'draft' : (ownerListOf(c).length ? 'draft' : null);
      if(typeof c.formerOwnerId === 'undefined') c.formerOwnerId = null;
      if(typeof c.departedVia === 'undefined') c.departedVia = null;
      delete c.draftedViaSnake;
    });
    (s.episodes||[]).forEach(ep=>{
      if(!ep.bets) migrateEpisodeToBets(ep, s.settings.bonusCategories, s.castaways, s.tribes);
      if(!ep.picks) ep.picks = [];
      // Active Roster's per-episode fields. scoringEvents is deliberately separate from events
      // (eliminations) -- see ActiveRosterLogic.addEvent's note on why.
      if(!ep.scoringEvents) ep.scoringEvents = [];
      if(!ep.lineups) ep.lineups = {};
      if(typeof ep.lineupsLocked !== 'boolean') ep.lineupsLocked = false;
      // Exile Island records (see addExiled). An old save without them had nobody exiled, so
      // starting empty is correct -- there's no history to reconstruct.
      if(!ep.exiled) ep.exiled = [];
      if(!ep.roles) ep.roles = [];
      if(!ep.groups) ep.groups = [];
    });
    delete s.settings.bonusCategories;
    // Waivers v2's settings from the old switches (db/migrations/0063 did the same to stored leagues).
    WaiverLogic.backfill(s);
    // A league carrying its spec (the game-specs flag) carries what the fields above play (the points map grows).
    RosterLogic.syncGame(s);
    return s;
  }
}

return {
  // ---- constants ----
  PALETTE, SEED_CASTAWAYS,
  LEAGUE_TYPES, SHOWS, getLeagueType, piecesOf, gameOf, replenishAvailable, tradeAvailable, finalePredictionsAvailable, finaleOfGame, betsOn, rosterSize, originalDraftPicks,
  formatOf, startEpisode, startPhase, waitsForPhase, endEpisode, endPhase, lastEpisode, inPlay, spanView, gameOver, hasAired, hasEnded, closedForPlay, isWinnerExit, seasonWinner, seasonEnded,
  readsPhases,

  // ---- flat API: exact same names as before this reorganization, so no existing call site
  // (public/app.js's 95+ call sites, every server route) needs to change. Each is a direct
  // alias to a class static -- see the class definitions above for the real implementation. ----
  uid: Core.uid, getPlayer: Core.getPlayer, getCastaway: Core.getCastaway, getTribe: Core.getTribe,
  defaultState: Migrations.defaultState, migrateLeagueState: Migrations.migrateLeagueState,
  defaultEventPoints, roundPoints,
  freeAgents: RosterLogic.freeAgents, activeOwnedCount: RosterLogic.activeOwnedCount, totalCastCount: RosterLogic.totalCastCount,
  nextPlacementOrder: EpisodeLogic.nextPlacementOrder,
  syncDraftOrder: DraftLogic.syncOrder, currentDraftTurn: DraftLogic.currentTurn, isDraftStarted: DraftLogic.isStarted, forceStartDraft: DraftLogic.forceStart,
  computeScores: ScoringLogic.compute,
  addPlayer: RosterLogic.addPlayer, updatePlayer: RosterLogic.updatePlayer, removePlayer: RosterLogic.removePlayer,
  disablePlayer: RosterLogic.disablePlayer, reclaimPlayer: RosterLogic.reclaimPlayer, activatePlayer: RosterLogic.activatePlayer,
  addTribe: RosterLogic.addTribe, updateTribe: RosterLogic.updateTribe, removeTribe: RosterLogic.removeTribe,
  addCastaway: RosterLogic.addCastaway, updateCastaway: RosterLogic.updateCastaway, removeCastaway: RosterLogic.removeCastaway,
  applyCastImport: RosterLogic.applyCastImport, applyCastTribes: RosterLogic.applyCastTribes, applyCastRoles: RosterLogic.applyCastRoles,
  planSeasonCastLinks: RosterLogic.planSeasonCastLinks, applySeasonCastLinks: RosterLogic.applySeasonCastLinks, syncSeasonCast: RosterLogic.syncSeasonCast,
  castTribesDue: RosterLogic.castTribesDue, castawayInUse: RosterLogic.castawayInUse, peopleNamedIn: RosterLogic.peopleNamedIn, applySeasonCast: RosterLogic.applySeasonCast,
  applyEliminationsImport: EpisodeLogic.applyEliminationsImport,
  applyScoringEventsImport: EpisodeLogic.applyScoringEventsImport,
  updateSettings: RosterLogic.updateSettings, setGame: RosterLogic.setGame, syncGame: RosterLogic.syncGame, settleStart: RosterLogic.settleStart, settlePhases: RosterLogic.settlePhases,
  settleDraftShare: RosterLogic.settleDraftShare,
  reorderDraft: DraftLogic.reorder, moveDraftOrder: DraftLogic.move, draftToCurrentTurn: DraftLogic.pick, undraft: DraftLogic.undo,
  MidSeasonLogic, availableFor: MidSeasonLogic.availableFor, replenishNeed: MidSeasonLogic.replenishNeed,
  addEpisode: EpisodeLogic.add, removeEpisode: EpisodeLogic.remove, updateEpisode: EpisodeLogic.update,
  renumberPlacements: EpisodeLogic.renumberPlacements, addElimination: EpisodeLogic.addElimination, removeElimination: EpisodeLogic.removeElimination,
  setJuryVotes: EpisodeLogic.setJuryVotes,
  addReturn: EpisodeLogic.addReturn, removeReturn: EpisodeLogic.removeReturn,
  addExiled: EpisodeLogic.addExiled, removeExiled: EpisodeLogic.removeExiled,
  RuleChangeLogic,
  RoleLogic, roleOf: RoleLogic.roleOf, addRole: RoleLogic.add, removeRole: RoleLogic.remove,
  GroupLogic, addGroupChange: GroupLogic.add, removeGroupChange: GroupLogic.remove,
  PropChangeLogic, addPropChange: PropChangeLogic.add, removePropChange: PropChangeLogic.remove,
  ensureUpcomingEpisode: EpisodeLogic.ensureUpcoming, ensureEpisodeNumber: EpisodeLogic.ensureEpisodeNumber,
  ensureNextEpisode: EpisodeLogic.ensureNextEpisode, seasonUnderway: EpisodeLogic.seasonUnderway, episodeHasResults: EpisodeLogic.hasResults,
  resultsStage: EpisodeLogic.resultsStage, setResultsStage: EpisodeLogic.setResultsStage, setNoExit: EpisodeLogic.setNoExit,
  addBet: BetLogic.add, addBetToUpcoming: BetLogic.addToUpcoming, betTarget: BetLogic.target, updateBet: BetLogic.update, removeBet: BetLogic.remove,
  MAX_BET_POINTS,
  addBetPrediction: BetLogic.addPrediction, removeBetPrediction: BetLogic.removePrediction, setBetPredictionCorrect: BetLogic.setPredictionCorrect,
  settleBetByAI: BetLogic.settleByAI, betDecision: BetLogic.decision, betKey: BetLogic.key,
  getOrCreateFinalePred: FinaleLogic.getOrCreatePrediction, setFinalePick: FinaleLogic.setPick, setFinaleWinnerPick: FinaleLogic.setWinnerPick,
  // Named setPickEmPick/removePickEmPick rather than the shorter setPick/removePick -- "pick" is
  // already heavily overloaded in this file (draft picks, blind-draft picks) and the longer name
  // keeps call sites unambiguous about which kind.
  activeRosterLineupFor: ActiveRosterLogic.lineupFor, setActiveRosterLineup: ActiveRosterLogic.setLineup, setActiveRosterCaptain: ActiveRosterLogic.setCaptain,
  lockActiveRosterLineups: ActiveRosterLogic.lockLineups, unlockActiveRosterLineups: ActiveRosterLogic.unlockLineups,
  addScoringEvent: ActiveRosterLogic.addEvent, removeScoringEvent: ActiveRosterLogic.removeEvent, setScoringEventUnits: ActiveRosterLogic.setEventUnits,
  pickEmPickFor: PickEmLogic.pickFor, pickEmEligibility: PickEmLogic.eligibility, pickEmHistory: PickEmLogic.history,
  pickEmUpcomingEpisode: PickEmLogic.upcomingEpisode, pickEmDecided: (ep, state) => PickEmLogic.decided(ep, state), currentEpisode,
  setPickEmPick: PickEmLogic.setPick, removePickEmPick: PickEmLogic.removePick,
  pickEmCallsOn: PickEmLogic.callsOn,

  // ---- domain classes: reference these directly in new code instead of the flat aliases above ----
  // ScoringLogic/DraftLogic are thin dispatchers to the game's pieces (see "The pieces" comment near
  // the top of this file); SnakeDraftStrategy/BlindDraftStrategy/NoDraftStrategy and
  // EliminationOrderScoringStrategy/PickEmScoringStrategy are those pieces,
  // exported directly for code that wants to bypass the dispatch.
  Core, ScoringLogic, DraftLogic, RosterLogic, WaiverLogic, AsYouGoLogic, EpisodeLogic, BetLogic, FinaleLogic, AnswerLogic, PickEmLogic, BlindDraftLogic, PickOrder, ActiveRosterLogic, StatsLogic, RotoLogic, SquaresLogic, SquaresScoringStrategy, GroupSlotLogic, SetupLogic, RevealLogic, SpoilerLogic, GhostLogic, GuessLogic, Migrations,
  ComeInLogic, PoolLogic, SpreadLogic, CastPropLogic, CompositionLogic, SlotLogic, IrLogic, DrawLogic, PriceLogic, BudgetLogic, MarketLogic, PaidLogic, AuctionLogic, KeeperLogic, KnockoutLogic, MatchupLogic, WeekLogic, TeamLogic, HandicapLogic, StageLogic, BountyLogic, SecretRoleLogic, TwistLogic, HostLogic, draftFits, draftFitsFor, rankKey,
  SnakeDraftStrategy, StagesScoringStrategy, StintLogic, EliminationOrderScoringStrategy, NoDraftStrategy, PickEmScoringStrategy, BlindDraftStrategy, ActiveRosterEventScoringStrategy, DrawDraftStrategy, AuctionDraftStrategy
};

});
