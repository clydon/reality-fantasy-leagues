// What the engine plays and no new game can have: what the app has no screen for yet (somebody could choose it in Start a game, and then nobody could press what comes
// next: BACKLOG 750 to 754, and 800, the screen each one wants), and what's been dropped (secret roles: BACKLOG 1165, the user, 2026-12-31). So no new game is made with one, whichever way it was
// asked for: the gallery's check says why, its change or control isn't offered, and the bot's menu and manual leave it out. A game that
// already has one plays on as it did, and its own settings still show it. When a screen is built, its line here goes, and `kept` or
// `noScreen` where the choice is defined.
'use strict';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

const less = (o, key) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

/** Each: where it is in a game (`at`), its name to somebody who asked for it (`name`), whether a game has it, why a new one can't, in a person's words, and the same game without it (none
 *  where the game would be nothing without it), for one read from what somebody typed. */
const NO_SCREEN = [
  { id: 'couchWord', at: 'ask', on: (s) => Array.isArray(s.ask) && s.ask.some((q) => isObj(q) && isObj(q.settle) && q.settle.by === 'couch'), why: "There's nowhere to say what happened yet, so a question only you can settle would never be settled", without: (s) => { const ask = s.ask.filter((q) => !(isObj(q) && isObj(q.settle) && q.settle.by === 'couch')); return ask.length ? { ...s, ask } : null; } },
  { id: 'chosenTeams', name: 'Picking your own teams', at: 'rank.teams.made', on: (s) => isObj(s.rank) && isObj(s.rank.teams) && s.rank.teams.made === 'choose', why: "There's nowhere to pick a team yet: teams are drawn at the start", without: (s) => ({ ...s, rank: { ...s.rank, teams: less(s.rank.teams, 'made') } }) },
  { id: 'host', at: 'card.from', on: (s) => isObj(s.card) && s.card.from === 'host', why: "There's nowhere for a host to set the questions yet" },
  { id: 'keepers', name: 'Keepers', at: 'get.keep', on: (s) => isObj(s.get) && isObj(s.get.keep), why: "There's nowhere to choose who you keep yet", without: (s) => ({ ...s, get: less(s.get, 'keep') }) },
  { id: 'paid', name: 'Keeping what you paid', at: 'get.budget.holds', on: (s) => isObj(s.get) && isObj(s.get.budget) && s.get.budget.holds === 'paid', why: "There's nowhere to pick a team at what you paid yet: everybody costs today's price", without: (s) => ({ ...s, get: { ...s.get, budget: less(s.get.budget, 'holds') } }) },
  { id: 'askedChange', name: 'Saying yes to a new draft', at: 'extras.changes.ok', on: (s) => isObj(s.extras) && isObj(s.extras.changes) && ['maker', 'vote'].includes(s.extras.changes.ok), why: "There's nowhere to say yes to a new draft yet: it starts by itself", without: (s) => ({ ...s, extras: less(s.extras, 'changes') }) },
  { id: 'share', name: 'Sharing a team', at: 'extras.seats', on: (s) => isObj(s.extras) && isObj(s.extras.seats), why: "There's nowhere to join somebody's team yet, so nobody could share one", without: (s) => ({ ...s, extras: less(s.extras, 'seats') }) },
  { id: 'roles', name: 'Secret traitors', at: 'score.roles', on: (s) => isObj(s.score) && isObj(s.score.roles), why: "We don't make games with secret traitors any more", without: (s) => ({ ...s, score: less(s.score, 'roles') }) },
];

/** Whether the couch's own word can settle a question of a new game: there's a screen to say it on. */
const couchSays = !NO_SCREEN.some((x) => x.id === 'couchWord');

/** The games in a spec: itself and its stages'. */
const gamesIn = (spec) => (isObj(spec) ? [spec, ...(Array.isArray(spec.stages) ? spec.stages.map((x) => x && x.game).filter(isObj) : [])] : []);

/** The first of them a game has, itself or in one of its stages: { id, at, why }, or null. `had`: the game as it is already, where it's one that's going: what it has, it keeps, whatever else is changed. */
function noScreen(spec, had = null) {
  if (!isObj(spec)) return null;
  const [games, before] = [gamesIn(spec), gamesIn(had)];
  const hit = NO_SCREEN.find((x) => games.some((g) => x.on(g)) && !before.some((g) => x.on(g)));
  return hit ? { id: hit.id, at: hit.at, why: hit.why } : null;
}

/** A game read from what somebody typed, with each of them taken out where it still leaves a game: { spec, out: [{ at, name, why }] }. */
function withoutHeld(spec) {
  const out = [];
  if (!isObj(spec)) return { spec, out };
  const fit = (g) => {
    for (const x of NO_SCREEN) {
      const next = x.without && x.on(g) ? x.without(g) : null;
      if (!next) continue;
      g = next;
      if (!out.some((o) => o.at === x.at)) out.push({ at: x.at, name: x.name, why: x.why });
    }
    return g;
  };
  const whole = fit(spec);
  return { spec: Array.isArray(whole.stages) ? { ...whole, stages: whole.stages.map((st) => (isObj(st) && isObj(st.game) ? { ...st, game: fit(st.game) } : st)) } : whole, out };
}

module.exports = { NO_SCREEN, couchSays, noScreen, withoutHeld };
