// A draft that has just opened, told to its people (lane 7 parts 15 and 19): the words and who hears them, for whoever opened it, by hand
// (draft.ts startDraft) or by its set time (the first read after it, league-read.ts; or the hourly job, db/reminders.js). Plain
// CommonJS like waiver-pushes.js, so the job requires it under bare node; types in draft-pushes.d.ts.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see above */
const StateLogic = require("../game/state-logic.js");
const { called } = require("../game/cast-name.js");
const { sendPush } = require("./push-core.js");

const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** "Couch Cup · pick 2 of 5": the draft's turn in its game, your pick of your team's size (a round where the size isn't known). */
const draftPickLine = (game, pick, of) => (pick ? `${game} · ${of && of >= pick ? `pick ${pick} of ${of}` : `round ${pick}`}` : game);

/**
 * Who hears that a draft is open, and what: [{ playerId, message }], empty for a draft that isn't open to anyone. One made in secret
 * (blind picks, sealed bids): everyone with a sheet to fill in. A turn-based one: whoever is up has their turn, and everyone else who
 * is picking and when they come. `league`: { id, name, seasonId }.
 */
function openedMessages(state, league) {
  if (!StateLogic.isDraftStarted(state)) return [];
  const B = StateLogic.BlindDraftLogic;
  const A = StateLogic.AuctionLogic;
  const room = (page) => (league.seasonId ? `/show/${league.seasonId}/${page}?game=${league.id}` : "/home");
  const base = (page) => ({ url: `/draft?league=${encodeURIComponent(league.id)}`, next: room(page), tag: `draft-${league.id}`, seasonId: league.seasonId });
  // The bell drops it once the draft's done (notify-prefs.ts readNotes: `ddone:`).
  const key = `dopen:${league.id}`;
  const each = StateLogic.rosterSize(state);
  const secret = B.on(state) ? (B.isRevealed(state) ? null : B) : A.on(state) ? (A.ready(state) ? A : null) : undefined;
  if (secret === null) return [];
  if (secret) {
    const bids = secret === A;
    const cfg = bids ? StateLogic.PriceLogic.config(state) : null;
    return secret.waitingOn(state).map((p) => ({
      playerId: p.id,
      message: { title: `${league.name}: ${bids ? "the bidding is open" : "the draft is open"}`, body: bids ? `$${(cfg && cfg.total) || 100} for a team of ${each}` : `Pick your ${each} in secret`, ...base(bids ? "draft" : "blind"), key },
    }));
  }
  const turn = StateLogic.currentDraftTurn(state);
  if (!turn || turn.isComplete || !turn.playerId) return [];
  const up = state.players.find((p) => p.id === turn.playerId);
  // (currentDraftTurn has just put the order right: whoever joined or left since.)
  return state.draftOrder.map((id, i) =>
    id === turn.playerId
      ? // Its own pick (notify-prefs.ts readNotes: gone once it's made), the turn's words in every view.
        { playerId: id, message: { title: "Your turn in the draft", body: draftPickLine(league.name, turn.personalPickNumber ?? null, StateLogic.GhostLogic.teamSize(state)), ...base("draft"), key: `dturn:${league.id}:${turn.overallPickNumber}` } }
      : { playerId: id, message: { title: `${league.name}: the draft has started`, body: `${up ? called(up.name) : "Someone"} picks ${turn.overallPickNumber === 1 ? "first" : "now"} · you're ${nth(i + 1)}`, ...base("draft"), key } }
  );
}

/** Tells them: a push and a line in the bell each, once a person (its key). `skip(playerId, userId)`: nobody who has heard already. */
async function sendOpened(pool, state, league, { skip = () => false, dry = false, log = () => {} } = {}) {
  const msgs = openedMessages(state, league);
  if (!msgs.length) return 0;
  const { rows } = await pool.query("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1 AND user_id IS NOT NULL AND player_id = ANY($2::text[])", [league.id, msgs.map((m) => m.playerId)]);
  let sent = 0;
  for (const r of rows) {
    const m = msgs.find((x) => x.playerId === r.player_id);
    if (!m || skip(r.player_id, r.user_id)) continue;
    log(`${league.name}, ${r.user_id}: ${m.message.title} · ${m.message.body}`);
    if (!dry) await sendPush(pool, [r.user_id], "draftTurn", m.message, { seasonId: league.seasonId });
    sent++;
  }
  return sent;
}

module.exports = { openedMessages, sendOpened, draftPickLine };
