// survivoR (github.com/doehm/survivoR, by Daniel Oehm and contributors; MIT): every season of Survivor as data, kept by hand
// after each episode. A row a castaway a vote, a row a castaway a challenge, every advantage's moves, journeys, jury votes,
// each person with an id. US, Australian, South African, New Zealand and UK seasons.
//
// It isn't there on episode night: in Survivor 51 an episode's rows arrived 1 to 11 days after it aired (looked at
// 2026-12-14). So it's the answer that confirms or corrects a couch's own, days later, and the whole answer for a season
// that has finished. It's also what a question's wording is measured against (docs/PLAN-diy.md, "A show's own sources").
//
// `read` answers the show's checklist from the tables for one episode: pure, no network. It answers only what the tables
// settle and names the rest in `unanswered` (what a castaway privately learned isn't data here). The files drop a key whose
// value is empty, so a missing key reads as empty everywhere below.

const BASE = 'https://raw.githubusercontent.com/doehm/survivoR/master/dev/json';
const TABLES = ['castaways', 'boot_mapping', 'vote_history', 'challenge_results', 'advantage_movement', 'advantage_details', 'journeys', 'jury_votes'];

const plain = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** A table's rows, whether the file is a bare list or a list under one key. */
const rowsOf = (table) => (Array.isArray(table) ? table : table && typeof table === 'object' ? Object.values(table).find(Array.isArray) || [] : []);

/**
 * Whether somebody was at Tribal Council, from their rows of its votes and the votes against them. A row isn't being there (BACKLOG 891: sent back to
 * camp by a Safety Without Choice in Survivor 51's Episode 11, they counted as safe with no votes): a vote cast is, a vote received is, and so is a row
 * that says what happened to them at it (a shot in the dark, a rock drawn, no vote to cast). One that says they weren't (exiled, kidnapped, ill, taken out of
 * it) is a no. Anything else: undefined, not known.
 */
const AWAY = /^(safety without (power|choice)|exiled|kidnapped|sick day)\b/i;
function atTribal(mine, against) {
  if (against > 0 || mine.some((v) => v.vote)) return true;
  if (!mine.length || mine.every((v) => AWAY.test(v.vote_event || '') || /removed from tribal/i.test(v.vote_event_outcome || ''))) return false;
  return mine.some((v) => v.vote_event && !AWAY.test(v.vote_event) && !/quit/i.test(v.vote_event)) ? true : undefined;
}

/** How someone left, in the show's own exits (the checklist's list), from the data's words ("11th voted out", "Runner-up"). */
function exitFrom(result, exitMethods) {
  const r = String(result || '');
  const want = /^\d+\w* voted out/i.test(r)
    ? 'Voted Out'
    : /sole survivor/i.test(r)
      ? 'Sole Survivor'
      : /runner-up/i.test(r)
        ? 'Lost Final Tribal (Jury Vote)'
        : /fire/i.test(r)
          ? 'Lost Fire-Making'
          : /medical/i.test(r)
            ? 'Medically Evacuated'
            : /quit|withdrew/i.test(r)
              ? 'Quit'
              : 'Other';
  return exitMethods.includes(want) ? want : exitMethods.includes('Other') ? 'Other' : null;
}

/**
 * The app's names matched to the data's people, once: by full name, else by the short name the data uses when only one
 * person in the season has it (or what the show calls them, `called`, is it), else by first name the same way. Returns Map(app name → castaway_id) and who found no match.
 */
function matchPeople(people, cast, called = {}) {
  const ids = new Map();
  const unmatched = [];
  const only = (rows) => (new Set(rows.map((c) => c.castaway_id)).size === 1 ? rows[0].castaway_id : null);
  for (const name of people) {
    const n = plain(name);
    const id =
      only(cast.filter((c) => plain(c.full_name) === n)) ||
      only(cast.filter((c) => plain(c.castaway) === n)) ||
      only(cast.filter((c) => called[name] && plain(c.castaway) === plain(called[name]))) ||
      only(cast.filter((c) => n.startsWith(`${plain(c.castaway)} `) || plain(c.full_name).endsWith(` ${n.split(' ').pop()}`))) ||
      only(cast.filter((c) => plain(c.full_name).split(' ')[0] === n.split(' ')[0]));
    if (id) ids.set(name, id);
    else unmatched.push(name);
  }
  return { ids, unmatched };
}

/** The data's own name for a season: "US48". The listings count two old ones for Australia (2002 and 2006) that the data doesn't have (`before`). */
const vsOf = (show, season) => `${show.version}${String(season - (show.before || 0)).padStart(2, '0')}`;

function read(tables, { show, season, episode, people, called = {}, checklist, episodeFields = [], exitMethods = [], hasMerge = false }) {
  const vs = vsOf(show, season);
  const of = (t) => rowsOf(tables[t]).filter((r) => r.version_season === vs);
  const cast = of('castaways');
  // The last episode the data has something that HAPPENED in: a vote or a challenge. (boot_mapping runs one ahead: it lists
  // who starts the next episode, so it named Survivor 51's finale three days before it aired.)
  const through = [...of('vote_history'), ...of('challenge_results')].reduce((m, r) => Math.max(m, Number(r.episode) || 0), 0);
  if (!cast.length || episode > through) return { found: false, through };

  const at = (t) => of(t).filter((r) => Number(r.episode) === Number(episode));
  const votes = at('vote_history');
  const challenges = at('challenge_results');
  const moves = at('advantage_movement');
  const trips = at('journeys');
  const here = at('boot_mapping');
  const kinds = new Map(of('advantage_details').map((d) => [d.advantage_id, d.advantage_type]));
  const { ids, unmatched } = matchPeople(people, cast, called);
  const nameOf = new Map([...ids].map(([name, id]) => [id, name]));
  const has = new Set(checklist.map((f) => f.key));
  const typeOf = new Map(checklist.map((f) => [f.key, f.type]));
  const yes = (b) => (b ? 'yes' : 'no');
  // A moment the couch added is yes/no in one rulebook and counted each time in another: answered as its field asks.
  const asked = (key, n) => (typeOf.get(key) === 'integer' || typeOf.get(key) === 'number' ? n : yes(n > 0));
  const finaleExits = ['Sole Survivor', 'Lost Final Tribal (Jury Vote)'];
  const repeats = [];

  // Who gave something away this episode: said of the giver, or else of whoever "received" it from the last one to hold it.
  const handed = of('advantage_movement').sort((a, b) => a.advantage_id - b.advantage_id || a.sequence_id - b.sequence_id);
  const given = handed.flatMap((m, i) => {
    if (Number(m.episode) !== Number(episode)) return [];
    if (m.event === 'Gave') return [m.castaway_id];
    const last = handed[i - 1];
    return m.event === 'Received' && last && last.advantage_id === m.advantage_id && last.castaway_id !== m.castaway_id && last.event !== 'Gave' ? [last.castaway_id] : [];
  });

  const isExile = (b) => /exile/i.test(`${b.game_status || ''} ${b.tribe_status || ''}`);
  const exileKept = Number(season) >= 41 || of('boot_mapping').some(isExile);

  const answersFor = (name, id) => {
    const out = cast.filter((c) => c.castaway_id === id && Number(c.episode) === Number(episode) && c.result);
    const mine = votes.filter((v) => v.castaway_id === id).sort((a, b) => (a.sog_id || 0) - (b.sog_id || 0) || (a.vote_order || 0) - (b.vote_order || 0));
    const against = votes.filter((v) => v.vote_id === id).length;
    const played = moves.filter((m) => m.castaway_id === id && m.event === 'Played');
    // Found, or handed to them by the game itself (a journey's prize, a reward's): "received" with nobody holding it before.
    const found = moves.filter((m) => m.castaway_id === id && (/^found/i.test(m.event || '') || (m.event === 'Received' && Number(m.sequence_id) === 1)));
    // A Shot in the Dark is an advantage played, and it costs the vote: as Survivor 51 has been scored.
    const shots = mine.filter((v) => /^shot in the dark/i.test(v.vote_event || ''));
    const ran = challenges.filter((c) => c.castaway_id === id);
    const any = (key) => ran.some((c) => Number(c[key]) === 1 || c[key] === true);
    const there = atTribal(mine, against);
    // "Eliminated" is said of somebody no vote sent home: by the fire where their row of the council says so, else some other way (a rock, a coin).
    const burned = mine.some((v) => /^fire challenge/i.test(v.vote_event || '') && v.vote_event_outcome === 'Lost');
    const exit = out.length ? exitFrom(/^eliminated$/i.test(out[out.length - 1].result) && burned ? 'Lost fire challenge' : out[out.length - 1].result, exitMethods) : null;
    // A place counts only when the data gives it to one person: it ties everyone it has no order for.
    const places = [];
    for (const c of ran.filter((x) => /individual/i.test(x.outcome_type || ''))) {
      if (Number(c.won_individual_immunity) === 1 || Number(c.won_individual_reward) === 1) places.push(1);
      else {
        const n = Number(c.order_of_finish);
        if ((n === 2 || n === 3) && challenges.filter((x) => x.challenge_id === c.challenge_id && Number(x.order_of_finish) === n).length === 1) places.push(n);
      }
    }
    const voted = mine.map((v) => nameOf.get(v.vote_id)).filter(Boolean);
    for (const other of voted.slice(1)) if (other !== voted[0]) repeats.push({ name, key: 'votedFor', value: other });
    const all = {
      leftTheGame: yes(out.length > 0),
      exitMethod: exit,
      attendedTribal: there === undefined ? undefined : yes(there),
      votesReceived: there === undefined ? undefined : there ? against : null,
      votedFor: voted[0] || null,
      juryVotesReceived: exit && finaleExits.includes(exit) ? of('jury_votes').filter((j) => j.finalist_id === id).reduce((n, j) => n + (Number(j.vote) || 0), 0) : null,
      wonIndividualImmunity: yes(any('won_individual_immunity')),
      wonTribeImmunity: yes(any('won_tribal_immunity') || any('won_team_immunity')),
      wonIndividualReward: yes(any('won_individual_reward')),
      wonTribeReward: yes(any('won_tribal_reward') || any('won_team_reward')),
      individualChallengeFinish: places.length ? Math.min(...places) : null,
      satOutOfChallenge: yes(ran.some((c) => c.sit_out === true)),
      chosenForReward: yes(ran.some((c) => c.chosen_for_reward === true)),
      wonFireMaking: yes(mine.some((v) => /^fire challenge/i.test(v.vote_event || '') && v.vote_event_outcome === 'Won')),
      foundAdvantage: yes(found.length > 0),
      advantageFoundName: found.length ? kinds.get(found[0].advantage_id) || null : null,
      playedAdvantage: yes(played.length > 0 || shots.length > 0),
      advantagePlayedName: played.length ? kinds.get(played[0].advantage_id) || null : shots.length ? 'Shot in the Dark' : null,
      votesNullified: played.length ? played.reduce((n, m) => n + (Number(m.votes_nullified) || 0), 0) : null,
      advantageUsedAgainstThem: yes(mine.some((v) => v.nullified === true || (/steal a vote|vote blocker/i.test(v.vote_event || '') && /lost vote|can't vote/i.test(v.vote_event_outcome || '')))),
      wentOnJourney: yes(trips.some((t) => t.castaway_id === id)),
      // Kept only since Survivor 50: before that somebody sent there and back between councils has no row that says so, which isn't a no.
      exiled: exileKept ? yes(here.some((b) => b.castaway_id === id && isExile(b))) : undefined,
      // Moments a couch may have added to its rulebook, by the ids the library gives them.
      satOut: asked('satOut', ran.filter((c) => c.sit_out === true).length),
      lostVote: asked('lostVote', trips.filter((t) => t.castaway_id === id && t.lost_vote === true).length + mine.filter((v) => /^lost vote/i.test(v.vote_event_outcome || '')).length + shots.length),
      playedShotInTheDark: asked('playedShotInTheDark', new Set(shots.map((v) => v.sog_id)).size),
      shotInTheDarkSafe: asked('shotInTheDarkSafe', new Set(shots.filter((v) => v.vote_event_outcome === 'Safe').map((v) => v.sog_id)).size),
      gaveAwayAdvantage: asked('gaveAwayAdvantage', given.filter((g) => g === id).length),
    };
    return Object.fromEntries(Object.entries(all).filter(([k, v]) => has.has(k) && v !== undefined));
  };

  const answered = new Set();
  const peopleOut = [];
  for (const name of people) {
    const id = ids.get(name);
    if (!id) continue;
    const a = answersFor(name, id);
    for (const k of Object.keys(a)) answered.add(k);
    peopleOut.push({ name, ...a, sources: [`${BASE}/vote_history.json`, `${BASE}/challenge_results.json`] });
  }
  const ep = {
    tribalCouncilHeld: yes(votes.length > 0),
    merged: yes(here.some((b) => /^merge/i.test(b.tribe_status || ''))),
  };
  // `merged` isn't one of a format's own episode fields: research asks it of any show whose groups merge (hasMerge).
  const episodeOut = Object.fromEntries(Object.entries(ep).filter(([k]) => episodeFields.some((f) => f.key === k) || (k === 'merged' && hasMerge)));
  const skip = ['name', 'sources', 'confidence'];
  return {
    found: true,
    through,
    people: peopleOut,
    episode: episodeOut,
    repeats,
    answered: [...answered],
    unanswered: checklist.map((f) => f.key).filter((k) => !answered.has(k) && !skip.includes(k)),
    unmatched,
    sources: TABLES.map((t) => `${BASE}/${t}.json`),
  };
}

module.exports = {
  id: 'survivoR',
  name: 'survivoR',
  credit: 'survivoR by Daniel Oehm and contributors (github.com/doehm/survivoR), MIT licence',
  shows: [
    { name: /^survivor$/i, version: 'US' },
    { name: /^australian survivor$/i, version: 'AU', before: 2 },
    { name: /^survivor south africa$/i, version: 'SA' },
    { name: /^survivor (nz|new zealand)$/i, version: 'NZ' },
    { name: /^survivor uk$/i, version: 'UK' },
  ],
  feed: { tables: TABLES.map((name) => ({ name, url: `${BASE}/${name}.json` })), read },
  // for tests
  vsOf,
  exitFrom,
  matchPeople,
  atTribal,
};
