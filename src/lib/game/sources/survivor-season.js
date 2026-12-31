// A whole finished season of Survivor from its sources, with no AI (docs/PLAN-back-seasons.md, part A; scripts/library.js survivor): who was in it, how
// that season was played, and each episode's answers, in the shapes the show library's file is made of (season-file.ts).
//
// Three sources are read an episode at a time by their own readers (survivor-r.js, wiki-survivor.js). Where they speak of the same thing:
//
//   two say the same        that's the answer, whatever a third says (its difference is counted)
//   only one speaks to it   its answer, and the file says which (nearly always the dataset: who sat out, a challenge's places, a journey)
//   they differ, no two     not known: left for the reader who's asked the gaps
//
// An old season isn't played as today's is, so its rulebook is worked out from its own data (`rulesFor`): no idols before there were any, a final
// two, a jury that begins later than the merge. What a moment is worth is the show's, the same every season.
//
// Pure: the tables and pages are handed in. No season's results are ever in this repo. tests/survivor-season.test.js makes one up.

/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, like the sources */
const SurvivoR = require('./survivor-r.js');
const Wikis = require('./wiki-survivor.js');
const { scaledTable } = require('../formats/scale.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const TABLES = ['castaways', 'castaway_details', 'boot_mapping', 'vote_history', 'challenge_results', 'advantage_movement', 'advantage_details', 'journeys', 'jury_votes', 'episodes'];
const rowsOf = (t) => (Array.isArray(t) ? t : t && typeof t === 'object' ? Object.values(t).find(Array.isArray) || [] : []);
const uniq = (xs) => [...new Set(xs)];
const first = (xs) => xs.reduce((m, x) => Math.min(m, x), Infinity);

/**
 * One season's rows of every table, by the listing's episode numbers. `show`: which country's, as survivor-r.js has them. `from`: { id, silent } where the
 * rows are another source's than survivoR's (survivor-wiki-tables.js): it isn't asked a second time as itself, and what it never says is left unsaid.
 */
function seasonOf(tables, season, listing, show = { version: 'US' }, from = null) {
  const vs = SurvivoR.vsOf(show, season);
  const t = Object.fromEntries(TABLES.map((k) => [k, rowsOf(tables[k]).filter((r) => r.version_season === vs)]));
  const ids = new Set(t.castaways.map((c) => c.castaway_id));
  t.castaway_details = rowsOf(tables.castaway_details).filter((c) => ids.has(c.castaway_id));
  const nights = nightsOf(t, listing);
  return { season, show, tables: renumbered(t, nights), nights, ...(from ? { from } : {}) };
}

/**
 * The listing's episodes beside the dataset's, by the night they aired: [{ n, date, name, was: [the dataset's numbers], from?, kind }].
 * kind: 'played', 'recap' (a clip show), 'reunion' (the talk after the finale). Two in one night are taken in order. One of the dataset's that the
 * listing has as two hours is split by its councils (`from`: the first of its votes that's in this hour); two of the dataset's that are one here are both its.
 */
function nightsOf(t, listing) {
  const eps = listing.filter((e) => e.number && (!e.type || e.type === 'regular')).sort((a, b) => a.number - b.number);
  const used = new Set();
  const out = eps.map((e) => ({ n: e.number, date: e.airdate, name: e.name, runtime: e.runtime || 0, was: [], kind: 'played' }));
  const byDate = (d) => t.episodes.filter((x) => x.episode_date === d).sort((a, b) => a.episode - b.episode);
  // The two agree on what the episodes are and not on the days (a week off from the middle on): one for one, in order.
  const theirsAll = [...t.episodes].sort((a, b) => a.episode - b.episode);
  const titled = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const alike = eps.filter((e, i) => theirsAll[i] && titled(e.name) === titled(theirsAll[i].episode_label)).length;
  const inStep = eps.length === theirsAll.length && alike * 4 >= eps.length * 3 && eps.some((e) => !theirsAll.some((x) => x.episode_date === e.airdate));
  if (inStep) out.forEach((x, i) => (x.was.push(theirsAll[i].episode), used.add(theirsAll[i].episode)));
  for (const date of inStep ? [] : uniq(eps.map((e) => e.airdate))) {
    const here = out.filter((x) => x.date === date);
    const theirs = byDate(date);
    // The listing's own reunion on the finale's night, which the data doesn't have.
    while (here.length > theirs.length && here.length > 1 && /reunion/i.test(here[here.length - 1].name || '')) here.pop().kind = 'reunion';
    theirs.forEach((x) => used.add(x.episode));
    // And theirs, where the listing has none, or has had it taken out (a file made a second time): it's no part of the finale.
    while (theirs.length > here.length && theirs.length > 1 && /reunion/i.test(theirs[theirs.length - 1].episode_label || '') && !/finale/i.test(theirs[theirs.length - 1].episode_label)) theirs.pop();
    if (here.length <= theirs.length) theirs.forEach((x, i) => here[Math.min(i, here.length - 1)].was.push(x.episode));
    else if (theirs.length === 1) {
      const councils = uniq(t.vote_history.filter((v) => v.episode === theirs[0].episode).map((v) => v.sog_id)).sort((a, b) => a - b);
      const finale = /finale/i.test(theirs[0].episode_label || '');
      if (!finale && councils.length === here.length) here.forEach((x, i) => Object.assign(x, { was: [theirs[0].episode], from: i ? councils[i] : 0, to: councils[i + 1] || Infinity }));
      // A finale in two parts is one night's work: all of it is the last part's.
      else here[here.length - 1].was.push(theirs[0].episode);
    }
  }
  // A date one of them has a little off: whatever is left over, in order.
  const spare = t.episodes.filter((x) => !used.has(x.episode)).sort((a, b) => a.episode - b.episode);
  for (const x of out.filter((y) => !y.was.length && y.kind !== 'reunion')) if (spare.length && !out.some((y) => y !== x && y.date === x.date)) x.was.push(spare.shift().episode);
  for (const x of out) {
    const labels = x.was.map((w) => (t.episodes.find((e) => e.episode === w) || {}).episode_label || '');
    if (labels.length && labels.every((l) => /reunion/i.test(l) && !/finale/i.test(l))) x.kind = 'reunion';
    else if (labels.length && labels.every((l) => /recap/i.test(l))) x.kind = 'recap';
  }
  return out;
}

function renumbered(t, nights) {
  const to = (r) => {
    const at = nights.filter((x) => x.was.includes(Number(r.episode)));
    if (at.length < 2) return at[0] ? at[0].n : null;
    return (at.find((x) => r.sog_id >= (x.from || 0) && r.sog_id < x.to) || at[at.length - 1]).n;
  };
  const out = {};
  for (const [k, rows] of Object.entries(t)) out[k] = ['castaway_details', 'advantage_details', 'jury_votes', 'episodes'].includes(k) ? rows : rows.map((r) => ({ ...r, episode: to(r) })).filter((r) => r.episode != null);
  // Who left in which hour of a night that's split goes by the votes: their own row has only the episode.
  out.castaways = t.castaways.map((c) => {
    const at = nights.filter((x) => x.was.includes(Number(c.episode)));
    if (at.length < 2) return { ...c, episode: at[0] ? at[0].n : null };
    const vote = t.vote_history.find((v) => v.voted_out_id === c.castaway_id && Number(v.episode) === Number(c.episode));
    return { ...c, episode: to({ ...c, sog_id: vote ? vote.sog_id : Infinity }) };
  });
  return out;
}

const splitName = (c) => String(c.full_name || '').replace(/\s+/g, ' ').trim();
/** What the show calls them, where that isn't their first name. */
const calledOf = (c) => {
  const said = String(c.castaway || '').trim();
  return said && said.toLowerCase() !== splitName(c).split(' ')[0].toLowerCase() ? said : '';
};
const GENDER = { male: 'Man', female: 'Woman', 'non-binary': 'Nonbinary', nonbinary: 'Nonbinary' };

/** Who was in it, as the library's cast answer has them: in order of name, since any other order can say who went when. */
function castOf(s) {
  const seen = new Map();
  for (const c of s.tables.castaways) if (!seen.has(c.castaway_id)) seen.set(c.castaway_id, c);
  const start = s.tables.boot_mapping.filter((b) => b.sog_id === first(s.tables.boot_mapping.map((x) => x.sog_id)));
  return [...seen.values()]
    .map((c) => {
      const d = s.tables.castaway_details.find((x) => x.castaway_id === c.castaway_id) || {};
      const gender = GENDER[String(d.gender || '').toLowerCase()];
      const tribe = c.original_tribe || (start.find((b) => b.castaway_id === c.castaway_id) || {}).tribe || '';
      return {
        name: splitName(c),
        goesBy: calledOf(c),
        photoUrl: '',
        startingGroup: tribe,
        properties: gender ? { gender, genderFrom: 'billed' } : {},
        bio: { hometown: [c.city, c.state].filter(Boolean).join(', '), residence: '', age: Number.isInteger(c.age) ? c.age : null, occupation: d.occupation || '', line: '', source: (s.from && s.from.url) || 'https://github.com/doehm/survivoR' },
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** How this season was played, by its own data (and, for Exile, by whether the wikis' guides have a column for it: the dataset doesn't say in the early ones). */
function shapeOf(s, pages = {}) {
  const { castaways, boot_mapping: boot, vote_history: votes, advantage_details: adv, advantage_movement: moves, journeys } = s.tables;
  const start = first(boot.map((b) => b.sog_id));
  const merged = boot.filter((b) => /^merge/i.test(b.tribe_status || '') && !/mergatory/i.test(b.tribe_status));
  const at = first(merged.map((b) => b.sog_id));
  const jurors = castaways.filter((c) => c.jury);
  const kinds = uniq(adv.map((a) => a.advantage_type));
  const status = (b) => `${b.game_status || ''} ${b.tribe_status || ''}`;
  return {
    season: s.season,
    cast: uniq(castaways.map((c) => c.castaway_id)).length,
    tribes: uniq(boot.filter((b) => b.sog_id === start && !/exile/i.test(status(b))).map((b) => b.tribe)).length,
    merge: merged.length ? { episode: first(merged.map((b) => b.episode)), left: merged.filter((b) => b.sog_id === at).length } : null,
    jury: jurors.length ? { episode: first(jurors.map((c) => c.episode)), size: jurors.length } : null,
    finalists: castaways.filter((c) => c.finalist).length,
    swapped: boot.some((b) => /swap/i.test(b.tribe_status || '')),
    idols: kinds.length > 0,
    advantages: kinds.some((k) => !/idol/i.test(k)),
    journeys: journeys.length > 0,
    exile: boot.some((b) => /exile/i.test(status(b))) || votes.some((v) => /^exiled/i.test(v.vote_event || '')) || Object.values(pages).some(Wikis.hasExile),
    fireAtFour: votes.some((v) => /^fire challenge \(f4\)/i.test(v.vote_event || '')),
    fire: votes.some((v) => /^fire challenge/i.test(v.vote_event || '')) || castaways.some((c) => /fire/i.test(c.result || '')),
    shotInTheDark: votes.some((v) => /^shot in the dark/i.test(v.vote_event || '')) || (s.season >= 41 && (s.show || {}).version !== 'AU'),
    lostVotes: votes.some((v) => /^lost vote/i.test(v.vote_event_outcome || '')) || journeys.some((j) => j.lost_vote),
    ...(s.from && s.from.silent.includes('individualChallengeFinish') ? { places: false } : {}),
    comesBack: [...stintsOf(s).values()].filter((x) => x.backs.length).length,
    given: moves.some((m) => ['Gave', 'Received'].includes(m.event)),
    // Where whoever's voted out waits for a way back, and only where that's how the season is from its first weeks: one that springs it later on is a
    // surprise, and its rules say it from its own episode on (`sprung`, rulesLater).
    version: (s.show || {}).version || null,
    waits: waitsAt(boot),
    sprung: sprungAt(s),
  };
}

const WAITING = /redemption|edge of extinction/i;
function waitsAt(boot) {
  const there = boot.filter((b) => WAITING.test(b.game_status || ''));
  return there.length && first(there.map((b) => b.episode)) <= 2 ? there[0].game_status : null;
}
/**
 * A way back in that nobody was told of from the start: { from, place }, `from` being the episode that springs it (whoever's voted out in it is sent to wait and
 * not home, or everybody who's gone turns up again) and `place` where the data has them waiting. Null on a season with none, or one that says so from Episode 1.
 */
function sprungAt(s) {
  const { boot_mapping: boot } = s.tables;
  if (waitsAt(boot)) return null;
  const stints = stintsOf(s);
  const back = [...stints.values()].filter((x) => x.backs.length);
  if (!back.length) return null;
  const outcasts = boot.filter((b) => /outcast/i.test(b.tribe || ''));
  if (outcasts.length) return { from: first(outcasts.map((b) => b.episode)), place: null };
  const there = boot.filter((b) => WAITING.test(b.game_status || '') && !/^returned/i.test(b.game_status));
  // Sent there by a council, the last of theirs before they're seen in it.
  const sent = uniq(there.map((b) => b.castaway_id)).map((id) => {
    const c = s.tables.castaways.find((x) => x.castaway_id === id);
    const seen = first(there.filter((b) => b.castaway_id === id).map((b) => b.episode));
    return Math.max(...(stints.get(splitName(c)) || { outs: [] }).outs.filter((n) => n <= seen));
  });
  if (sent.length) return { from: first(sent.filter(Number.isFinite)), place: there[0].game_status };
  return { from: first(back.flatMap((x) => x.backs)), place: null };
}
/**
 * Who left and came back, council by council: Map(name → { outs: [episode], backs: [episode], forGood: episode | null }), only of those who did more
 * than leave once, or who waited somewhere for a way back. The data has everybody's standing at every council: in the game, or at the place the season
 * sends them to. An exit is told on the night of the council it came from; a return on the night they're in again; and out for good on the night the
 * place has them no more, or on the finale's when it never says.
 */
function stintsOf(s) {
  const { castaways, boot_mapping: boot, vote_history: votes } = s.tables;
  const sogs = uniq(boot.map((b) => b.sog_id)).sort((a, b) => a - b);
  // A council is in the episode its votes say: the list of who's in is a night ahead of it here and there.
  const epOf = new Map([...boot, ...votes].map((b) => [b.sog_id, b.episode]));
  const last = Math.max(...epOf.values());
  const duels = (s.tables.challenge_results || []).filter((r) => /^duel$/i.test(r.challenge_type || ''));
  const duel = (c, result, from, to) => duels.filter((r) => r.castaway_id === c.castaway_id && r.result === result && r.episode >= from && r.episode <= to).map((r) => r.episode).pop();
  const out = new Map();
  for (const c of castaways) {
    const rows = sogs.map((g) => boot.find((b) => b.castaway_id === c.castaway_id && b.sog_id === g));
    // (Pearl Islands' Outcasts played as a tribe of their own for a night: they weren't in it again till they'd won.)
    const said = rows.map((b) => (!b ? null : /outcast/i.test(b.tribe || '') ? 'Edge of Extinction' : String(b.game_status || '')));
    // ("Returned", of the one who lost the duel for it: the other one did.)
    const beaten = (i) => i > 0 && WAITING.test(said[i - 1] || '') && !!duel(c, 'Lost', rows[i - 1].episode, rows[i].episode);
    const standing = said.map((x, i) => (x === null ? 'gone' : /^returned/i.test(x) ? (beaten(i) ? 'gone' : 'in') : WAITING.test(x) ? 'waiting' : 'in'));
    // Voted out is the votes' to say; anybody who went another way (a swap with somebody waiting there) went when they weren't in it any more.
    // (One who's in it at the next council, and never said to have come back, didn't go: a vote that counted for nothing.)
    const voted = uniq(votes.filter((v) => v.voted_out_id === c.castaway_id).map((v) => v.sog_id)).filter((g) => {
      const next = sogs.indexOf(g) + 1;
      return next >= sogs.length || standing[next] !== 'in' || standing[next - 1] !== 'in' || /^returned/i.test(said[next] || '') || !!duel(c, 'Won', epOf.get(g), epOf.get(sogs[next]));
    });
    const mine = { outs: voted.map((g) => epOf.get(g)), backs: [], forGood: null };
    standing.forEach((now, i) => {
      const was = i ? standing[i - 1] : null;
      if (was === 'in' && now !== 'in' && !voted.some((g) => g === sogs[i] || g === sogs[i - 1] || g === sogs[i - 2])) mine.outs.push(epOf.get(sogs[i - 1]));
      // Back: from the place they waited, from nowhere, or won straight back in before the next council ("Returned").
      const left = i > 0 && (was !== 'in' || voted.includes(sogs[i - 1]));
      if (now === 'in' && left && standing.slice(0, i).includes('in')) {
        const from = mine.outs.filter((n) => n <= epOf.get(sogs[i])).pop();
        const by = duel(c, 'Won', from, epOf.get(sogs[i]));
        mine.backs.push(by ?? epOf.get(sogs[i]));
        if (by) (mine.duel = mine.duel || []).push(by);
        // There was a duel for it, and it wasn't theirs: they were let back in.
        if (!by && duel(c, 'Lost', from, epOf.get(sogs[i]))) (mine.let = mine.let || []).push(epOf.get(sogs[i]));
      }
      // (Beaten there between two councils: the list's own night, which is when it was seen.)
      if (was === 'waiting' && now === 'gone') mine.forGood = rows[i - 1].episode;
    });
    mine.outs = uniq(mine.outs).sort((a, b) => a - b);
    const waited = standing.includes('waiting');
    if (standing[standing.length - 1] === 'waiting' && mine.forGood === null) mine.forGood = last;
    if (waited || mine.backs.length) out.set(splitName(c), mine);
  }
  return out;
}

/**
 * The season with everybody who left more than once, or waited somewhere, by their stints: a row of `castaways` an exit, each told on its own night (how
 * each went is the vote's to say, but for the last, which is their row's own). `s.stints` comes with it, and stillIn, topOf and episodeOf go by it.
 */
function byStints(s) {
  const stints = stintsOf(s);
  if (![...stints.values()].some((x) => x.backs.length)) return s;
  const { vote_history: votes } = s.tables;
  const castaways = s.tables.castaways.flatMap((c) => {
    const mine = stints.get(splitName(c));
    if (!mine) return [c];
    // Back in it and there at the end: their last night is the finale's, as anybody's who made it. `end`: that's how they finished, and nobody sent them home.
    if (mine.outs.length === mine.backs.length) mine.outs.push(Math.max(mine.backs[mine.backs.length - 1], Number(c.episode) || 0));
    mine.end = !!c.finalist || /sole survivor|runner-up/i.test(c.result || '');
    return mine.outs.map((episode, i) => ({ ...c, episode, ...(i < mine.outs.length - 1 ? { result: votes.some((v) => v.voted_out_id === c.castaway_id && Number(v.episode) === episode) ? '1st voted out' : 'Left', jury: false, finalist: false } : {}) }));
  });
  return { ...s, stints, tables: { ...s.tables, castaways } };
}
/**
 * One person's episode `n`: whether they're in it as it begins (`was`), come back in it (`won`: from where
 * they waited, and not by being let back in, or by changing places the night they went), go in it (`again`: sent home, and not the first time), and whether the place they wait has them no more (`over`).
 * They go and come back by turns; in one night, whoever went into it out comes back before they can go.
 */
function nightFor(stint, n) {
  const turns = [];
  for (let i = 0; i < Math.max(stint.outs.length, stint.backs.length); i++) {
    if (i < stint.outs.length) turns.push({ out: true, n: stint.outs[i] });
    if (i < stint.backs.length) turns.push({ out: false, n: stint.backs[i] });
  }
  const before = turns.filter((t) => t.n < n);
  const now = turns.filter((t) => t.n === n);
  const was = !before.length || !before[before.length - 1].out;
  return { was, back: now.some((t) => !t.out), out: now.some((t) => t.out), won: now.some((t) => !t.out) && (was ? (stint.duel || []).includes(n) : !(stint.let || []).includes(n)), again: now.some((t) => t.out) && stint.outs.indexOf(n) > 0 && !(stint.end && stint.outs.indexOf(n) === stint.outs.length - 1), over: stint.forGood === n, is: now.length ? !now[now.length - 1].out : was };
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const inWords = (n) => NUMBERS[n] || String(n);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** Moments added to the show's rules over the years, each only where the season could have it. As Survivor 51's rulebook has them. */
const ADDED = [
  { id: 'mutinied', label: 'Mutinied to another tribe', counted: 'yesNo', answeredBy: 'research', reliability: 'reliable' },
  { id: 'playedShotInTheDark', label: 'Played a Shot in the Dark', during: { segment: 'tribalCouncil' }, counted: 'eachTime', answeredBy: 'research', reliability: 'reliable', when: (h) => h.shotInTheDark },
  { id: 'shotInTheDarkSafe', label: 'Was safe with a Shot in the Dark', during: { segment: 'tribalCouncil' }, counted: 'yesNo', answeredBy: 'research', reliability: 'reliable', when: (h) => h.shotInTheDark },
  { id: 'lostVote', label: 'Lost their vote', during: { segment: 'tribalCouncil' }, counted: 'yesNo', answeredBy: 'research', reliability: 'usually', when: (h) => h.lostVotes || h.journeys },
  { id: 'gaveAwayAdvantage', label: 'Gave an idol or advantage to another player', counted: 'eachTime', answeredBy: 'research', reliability: 'usually', when: (h) => h.idols },
  { id: 'searchedAnotherPlayersBag', label: "Searched another player's belongings", counted: 'eachTime', answeredBy: 'research', reliability: 'patchy' },
];

/** Australia's, in steps (formats/scale.js): Survivor's numbers were chosen for Survivor alone, and Australia's seasons are priced as they were. */
const ELSEWHERE = {
  rewardChallengeWon: { exclusive: 1, shared: 1.5 }, chosenForReward: 0.5, immunityChallengeWon: { exclusive: 3, shared: 4 }, immunityChallengeSecond: { exclusive: 1.5, shared: 2 }, immunityChallengeThird: 1, satOut: -0.5,
  tribalCouncilZeroVotes: { exclusive: 0.5, shared: 1 }, tribalCouncilSurvivedVotes: 1.5, tribalCouncilVotedWithMajority: { exclusive: 0.5, shared: 1 }, advantagesUsedAgainst: -0.5, exileWent: 0, lostFireMaking: -1, quit: -5,
  medicallyEvacuated: 0, mutinied: 0, playedShotInTheDark: -0.5, shotInTheDarkSafe: 1, lostVote: -0.5, gaveAwayAdvantage: -0.5, searchedAnotherPlayersBag: 0,
  finalist: { exclusive: 2, shared: 3 }, soleSurvivor: { exclusive: 1, shared: 3 }, finaleJuryVote: { exclusive: 0.5, shared: 1 }, finaleNoJuryVotes: { exclusive: -2, shared: -3 },
};

/**
 * The season's own rulebook: the show's (`base`, the built-in's blocks), with what wasn't so that season taken out or said as it was. It's read by
 * somebody who hasn't seen the season, so nothing in it says when: a phase begins "when about 12 remain", or when the show says so, and which episode that
 * was is `startsOf`, which the app tells nobody before they get there. Nor does it say how many reach the end, which was a surprise more than once.
 */
function rulesFor(shape, base) {
  const b = structuredClone(base);
  const h = shape;
  b.premise = `${cap(inWords(h.cast))} castaways start in ${inWords(h.tribes)} tribes. Nearly every episode someone is voted out, until the people voted out late in the game, the jury, choose the Sole Survivor.`;
  b.cast.usualSize = h.cast;
  const merged = b.season.phases.find((p) => p.id === 'merged');
  // (On the Edge everybody voted out is a juror in the end, and nobody's told so till then: the jury begins with the merge, as it's understood.)
  const together = !h.jury || !h.merge || h.jury.episode === h.merge.episode || (/edge/i.test(h.waits || '') && h.jury.episode < h.merge.episode);
  if (h.merge) {
    merged.starts = { type: 'remaining', n: h.merge.left };
    merged.changes = together ? ['groupsEnd', 'juryStarts'] : ['groupsEnd'];
    merged.summary = `No tribes. Challenges are individual.${together ? ' Everyone voted out from here sits on the jury.' : ''}`;
    if (!together) {
      const jury = { id: 'jury', name: 'The jury', starts: { type: 'announced' }, changes: ['juryStarts'], summary: 'Everyone voted out from here sits on the jury.' };
      const i = b.season.phases.indexOf(merged);
      b.season.phases.splice(h.jury.episode > h.merge.episode ? i + 1 : i, 0, jury);
    }
  }
  b.season.finale = {
    ...b.season.finale,
    finalists: h.finalists,
    summary: `${h.fireAtFour ? 'Fire-making at the final four decides one finalist. ' : ''}The jury votes for a winner from those still in at the end.`,
  };
  if (!h.fireAtFour) {
    // Fire was only ever how a tie was broken, or never came up.
    if (h.fire) Object.assign(b.segments.find((x) => x.id === 'fireMaking'), { often: 'someEpisodes', phase: undefined, summary: 'A tie at Tribal Council is broken by making fire. The loser goes home.' });
    else {
      b.segments = b.segments.filter((x) => x.id !== 'fireMaking');
      b.waysOut = b.waysOut.filter((x) => x.id !== 'lostFireMaking');
    }
  }
  // Nobody wrote down who came second: a challenge is won, and that's all it asks.
  if (h.places === false) {
    const won = b.segments.find((x) => x.id === 'immunityChallenge');
    won.decides = 'winner';
    delete won.places;
  }
  const off = new Set([...(h.idols ? [] : ['advantages']), ...(h.journeys ? [] : ['journeys']), ...(h.exile ? [] : ['exile'])]);
  b.twists = b.twists.filter((x) => !off.has(x.id));
  const adv = b.twists.find((x) => x.id === 'advantages');
  if (adv && !h.advantages) Object.assign(adv, { name: 'Hidden immunity idols', oneIsCalled: 'an idol', summary: 'Found by looking for it. Played at Tribal Council to stay safe.' });
  else if (adv && !h.journeys) adv.summary = 'Found at camp or won along the way. Played at Tribal Council to stay safe or cancel votes.';
  if (h.waits) {
    const lost = /edge/i.test(h.waits) ? `Whoever is voted out can wait at the ${h.waits} for the chance to win a place back in the game.` : `Whoever is voted out goes to ${h.waits}. They face each other there, and whoever is left in the end comes back into the game.`;
    b.twists.push({ id: 'wayBack', type: 'comeback', name: h.waits, summary: lost, who: 'peopleWhoLeft', how: 'winHeadToHead', place: h.waits });
    b.premise = `${b.premise} Being voted out isn't always the end: ${/edge/i.test(h.waits) ? `the ${h.waits}` : h.waits} is a way back in.`;
  }
  // (The show's own have them all since Season 51: which of them this season could have, and where, is said here.)
  const added = new Set(ADDED.map((m) => m.id));
  b.customMoments = [
    ...b.customMoments.filter((m) => !added.has(m.id) && (h.idols || m.id !== 'learnedOfAdvantage')),
    ...ADDED.filter((m) => !m.when || m.when(h)).map(({ when: _w, ...m }) => m),
  ];
  if (h.version && h.version !== 'US') {
    b.points = scaledTable(ELSEWHERE);
    b.momentNotes = Object.fromEntries(Object.entries(b.momentNotes).map(([id, { fixed: _f, ...note }]) => [id, note]).filter(([, note]) => Object.keys(note).length));
  }
  // Words and prices for what isn't in it any more.
  const gone = (id) => (added.has(id) && !b.customMoments.some((m) => m.id === id)) || (h.places === false && /^immunityChallenge(Second|Third|Place)/.test(id)) || (off.has('advantages') && /^advantages|^learnedOf/.test(id)) || (off.has('journeys') && /^journeys/.test(id)) || (off.has('exile') && /^exile/.test(id)) || (!b.segments.some((x) => x.id === 'fireMaking') && /fireMaking/i.test(id));
  for (const k of Object.keys(b.points)) if (gone(k)) delete b.points[k];
  for (const k of Object.keys(b.momentNotes || {})) if (gone(k)) delete b.momentNotes[k];
  for (const part of ['questions', 'checks', 'notes', 'sentences']) for (const k of Object.keys((b.research || {})[part] || {})) if (gone(k)) delete b.research[part][k];
  return JSON.parse(JSON.stringify(b));
}

/**
 * What a season sprang partway through, as its file says it (season-file.ts LaterRules): told in its own episode to whoever's seen it, and to nobody else that
 * there's anything to tell. Where they waited is in its words and not a place of its own (`place`): that's for a season where everybody who goes waits there,
 * and here it's one or two of them for an episode. `said`: the season's own words for it, where these aren't.
 */
function rulesLater(shape, said = {}) {
  const at = shape.sprung;
  if (!at) return [];
  const name = said.name || at.place || 'A way back in';
  const w = {
    says: `Whoever was just voted out isn't gone yet: they wait at ${name}, for a duel with the next person voted out`,
    summary: 'Two people voted out one after the other face each other in a duel. Whoever wins it comes back into the game.',
    ...said,
  };
  return [{ from: at.from, says: w.says, blocks: { twists: [{ id: 'wayBack', type: 'comeback', name, summary: w.summary, who: 'peopleWhoLeft', how: 'winHeadToHead' }] } }];
}

/** Which episode each phase of `rulesFor` began in. */
const startsOf = (h) => ({ ...(h.merge ? { merged: h.merge.episode } : {}), ...(h.jury && h.merge && h.jury.episode !== h.merge.episode && !(/edge/i.test(h.waits || '') && h.jury.episode < h.merge.episode) ? { jury: h.jury.episode } : {}) });

const same = (a, b) => a === b || (a == null && b == null) || (typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase());

/** What three sources say of one thing: { value, by, how: 'agreed' | 'outvoted' | 'lone' | 'split' }. `alt`: a source's other answers to the same (a second vote). */
function settle(said) {
  if (said.length === 1) return { value: said[0].value, by: [said[0].id], how: 'lone' };
  const like = (x, y) => same(x.value, y.value) || (x.alt || []).some((v) => same(v, y.value)) || (y.alt || []).some((v) => same(v, x.value));
  for (const x of said) {
    const with_ = said.filter((y) => like(x, y));
    if (with_.length >= 2) return { value: x.value, by: with_.map((y) => y.id), how: with_.length === said.length ? 'agreed' : 'outvoted' };
  }
  return { value: undefined, by: [], how: 'split', said: Object.fromEntries(said.map((x) => [x.id, x.value])) };
}

/**
 * Everybody in the order they went, the first out first. Two gone in one night are told apart by it: the app gives them their places in the order its
 * results have them, and a list by name put a 12th place 11th, and a finale's last three the wrong way round.
 */
function outOrder(s) {
  const nth = (c) => {
    const r = String(c.result || '');
    const n = Number((/^(\d+)/.exec(r) || [])[1]);
    if (/sole survivor/i.test(r)) return 1e6;
    if (/runner-up/i.test(r)) return 1e6 - (n || 1);
    return null;
  };
  // By the last count of who was in that has them: everybody's, however they went.
  const last = (c) => Math.max(0, ...s.tables.boot_mapping.filter((b) => b.castaway_id === c.castaway_id && !/redemption|edge of extinction/i.test(b.game_status || '')).map((b) => b.sog_id));
  const place = (c) => Number((/^(\d+)\w* voted out/i.exec(String(c.result || '')) || [])[1]) || 0;
  const all = s.tables.castaways.map((c) => ({ name: splitName(c), end: nth(c), at: last(c), place: place(c) }));
  // Two councils in one night can be counted either way round there: the show's own number says which was first.
  const numbered = all.filter((x) => x.place).sort((a, b) => a.place - b.place);
  const ats = numbered.map((x) => x.at).sort((a, b) => a - b);
  numbered.forEach((x, i) => (x.at = ats[i]));
  return all
    .sort((a, b) => (a.end ?? 0) - (b.end ?? 0) || a.at - b.at || a.place - b.place)
    .map((x) => x.name);
}

/**
 * The night each person went, where both wikis' guides have it on another than the data does: theirs, since two agree (somebody taken out by a doctor
 * between two episodes is told of in the second, and saying it an episode early gives it away). Answers the season with those exits moved, and how many.
 */
function datedBy(s, pages) {
  const people = s.tables.castaways.map(splitName);
  const called = Object.fromEntries(s.tables.castaways.map((c) => [splitName(c), String(c.castaway || '')]));
  const theirs = ['wikipedia', 'survivor-wiki'].map((id) => (pages[id] ? Wikis.outsBy(pages[id], people, called) : new Map()));
  // One of the data's nights the listing has in two hours is told apart by the votes, and by nothing on a wiki.
  const at = (was) => {
    const nights = s.nights.filter((x) => x.was.includes(was));
    return nights.length === 1 ? nights[0].n : null;
  };
  let moved = 0;
  // Somebody who comes back, or waits to, has more nights than one, and a guide says only one of them.
  const more = stintsOf(s);
  const castaways = s.tables.castaways.map((c) => {
    if (more.has(splitName(c))) return c;
    const [a, b] = theirs.map((m) => m.get(splitName(c)));
    const n = a && a === b ? at(a) : null;
    if (!n || c.episode == null || n === c.episode || Math.abs(n - c.episode) > 1) return c;
    moved++;
    return { ...c, episode: n };
  });
  return { ...s, tables: { ...s.tables, castaways }, moved };
}

/** Who's still in as episode `n` begins, by name. */
const stillIn = (s, n) => uniq(s.tables.castaways.map(splitName)).filter((name) => (s.stints && s.stints.has(name) ? nightFor(s.stints.get(name), n).was : s.tables.castaways.some((c) => splitName(c) === name && c.episode != null && c.episode >= n)));

/**
 * One episode by all three: { people: { name: { key: value } }, unsure: { name: [key] }, how: [{ name, key, how, by }], episode }.
 * `ctx`: { checklist, episodeFields, exitMethods }, the season's own questions. `pages`: { wikipedia, 'survivor-wiki' }, each as its API gave it.
 */
function episodeOf(s, n, pages, ctx, people = stillIn(s, n)) {
  const night = s.nights.find((x) => x.n === n);
  const called = Object.fromEntries(s.tables.castaways.map((c) => [splitName(c), String(c.castaway || '')]));
  const ask = { show: s.show || { version: 'US' }, season: s.season, episode: n, people, called, checklist: ctx.checklist, episodeFields: ctx.episodeFields || [], exitMethods: ctx.exitMethods || [], hasMerge: true };
  const read = [];
  const own = SurvivoR.feed.read(s.tables, ask);
  if (own.found) {
    const quiet = new Set(s.from ? s.from.silent : []);
    read.push({ id: s.from ? s.from.id : 'survivoR', answer: quiet.size ? { ...own, people: own.people.map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !quiet.has(k)))) } : own });
  }
  // The wikis number their episodes as the dataset does; an hour of a split night isn't theirs to tell apart.
  if (night && night.was.length === 1 && night.from === undefined)
    for (const id of ['wikipedia', 'survivor-wiki']) {
      if (!pages[id] || (s.from && s.from.id === id)) continue;
      const a = Wikis.read({ page: pages[id] }, { ...ask, episode: night.was[0] });
      if (a.found) read.push({ id, answer: a });
    }
  const skip = new Set(['name', 'sources', 'confidence']);
  const out = { people: {}, unsure: {}, how: [], episode: own.found ? own.episode : {}, repeats: own.repeats || [], sources: read.map((r) => r.id) };
  for (const name of people) {
    const mine = {};
    const not = [];
    for (const { key } of ctx.checklist) {
      if (skip.has(key)) continue;
      const said = read.flatMap(({ id, answer }) => {
        const p = answer.people.find((x) => x.name === name);
        return p && key in p && p[key] !== undefined ? [{ id, value: p[key], alt: (answer.repeats || []).filter((r) => r.name === name && r.key === key).map((r) => r.value) }] : [];
      });
      if (!said.length) {
        not.push(key);
        out.how.push({ name, key, how: 'none', by: [] });
        continue;
      }
      let got = settle(said);
      // Who left, and how, has to be settled: the wikis' tables list a finale's finalists by the vote that sent the others out.
      if (got.how === 'split' && ['leftTheGame', 'exitMethod'].includes(key)) got = { value: said[0].value, by: [said[0].id], how: said[0].id === read[0].id ? 'lone' : 'split' };
      out.how.push({ name, key, how: got.how, by: got.by, ...(got.said ? { said: got.said } : {}) });
      if (got.how === 'split') not.push(key);
      else if (got.value != null) mine[key] = got.value;
    }
    // Somebody with more nights than one: when they went, and came back, is their stints' to say.
    const stint = s.stints && s.stints.get(name);
    if (stint) {
      const at = nightFor(stint, n);
      mine.leftTheGame = at.out ? 'yes' : 'no';
      if (at.out && !mine.exitMethod) mine.exitMethod = SurvivoR.exitFrom((s.tables.castaways.find((c) => splitName(c) === name && c.episode === n) || {}).result, ask.exitMethods);
    }
    // How somebody left goes with whether they did.
    if (stint) for (const k of ['leftTheGame', 'exitMethod']) if (not.includes(k)) not.splice(not.indexOf(k), 1);
    if (mine.leftTheGame !== 'yes') delete mine.exitMethod;
    // Gone by both wikis an episode from where the data has it: how is still the data's to say, once a season.
    else if (!mine.exitMethod) {
      const row = s.tables.castaways.find((c) => splitName(c) === name && c.result);
      const by = row && SurvivoR.exitFrom(row.result, ask.exitMethods);
      if (by) mine.exitMethod = by;
    }
    out.people[name] = mine;
    if (not.length) out.unsure[name] = not;
  }
  return out;
}

/** What the tribes and the idols did in an episode, for the answer's own fields: who's with whom at its end, the merge, what changed hands. */
function topOf(s, n) {
  const { boot_mapping: boot, advantage_movement: moves, advantage_details: kinds, castaways } = s.tables;
  const nameOf = new Map(castaways.map((c) => [c.castaway_id, splitName(c)]));
  const gone = (c) => (s.stints && s.stints.has(splitName(c)) ? !nightFor(s.stints.get(splitName(c)), n).is : c.episode != null && c.episode <= n);
  const left = new Set(castaways.filter(gone).map((c) => c.castaway_id));
  const stage = (ep, which) => {
    const rows = boot.filter((b) => b.episode === ep);
    if (!rows.length) return null;
    const sogs = uniq(rows.map((b) => b.sog_id)).sort((a, b) => a - b);
    return rows.filter((b) => b.sog_id === (which === 'last' ? sogs[sogs.length - 1] : sogs[0]));
  };
  const before = [...uniq(boot.map((b) => b.episode))].filter((e) => e < n).sort((a, b) => b - a)[0];
  const now = stage(n, 'last');
  const was = before ? stage(before, 'last') : null;
  const isMerged = (rows) => !!rows && rows.some((b) => /^merge/i.test(b.tribe_status || '') && !/mergatory/i.test(b.tribe_status));
  const top = {};
  if (now) {
    const merged = isMerged(now);
    const tribeOf = (rows) => new Map((rows || []).filter((b) => b.tribe && !/exile|mergatory|redemption|edge of extinction/i.test(`${b.game_status} ${b.tribe_status} ${b.tribe}`)).map((b) => [b.castaway_id, b.tribe]));
    const [here, then] = [tribeOf(now), tribeOf(was)];
    const changes = [];
    if (!was) changes.push({ kind: 'teams-formed', from: n, when: 'start', what: `The castaways start in ${inWords(uniq([...here.values()]).length)} tribes.`, sure: 'high' });
    else if (merged && !isMerged(was)) changes.push({ kind: 'merge', from: n, when: 'start', what: `The tribes merge into one${here.size ? `, ${[...here.values()][0]}` : ''}.`, sure: 'high' });
    else if (!merged && [...here].some(([id, t]) => then.has(id) && then.get(id) !== t)) changes.push({ kind: 'swap', from: n, when: 'start', what: 'The tribes are swapped.', sure: 'high' });
    const stay = [...here].filter(([id]) => !left.has(id));
    const groups = merged ? [] : uniq(stay.map(([, t]) => t)).map((t) => ({ name: t, members: stay.filter(([, x]) => x === t).map(([id]) => nameOf.get(id)) }));
    // Two or more on a tribe is a tribe; somebody left by themselves is on their own.
    const real = groups.filter((g) => g.members.length > 1);
    const alone = merged ? [] : [...groups.filter((g) => g.members.length === 1).flatMap((g) => g.members), ...now.filter((b) => !here.has(b.castaway_id) && !left.has(b.castaway_id)).map((b) => nameOf.get(b.castaway_id))];
    top.merged = merged ? 'yes' : 'no';
    top.formatState = { playedAs: merged ? 'individuals' : 'tribes', phase: merged ? 'post-merge' : 'pre-merge', groups: real, alone: uniq(alone), newcomers: [], wentHomeAs: castaways.some((c) => c.episode === n) ? 'individuals' : 'nobody', changes };
  }
  if (kinds.length) {
    const typeOf = new Map(kinds.map((k) => [k.advantage_id, k.advantage_type]));
    const HOW = [[/^found/i, 'found'], [/^received/i, 'given'], [/^gave/i, 'gave'], [/^played|^activated/i, 'played'], [/^expired|^destroyed|^discarded/i, 'expired'], [/voted out|left game|evacuated|quit/i, 'lost']];
    const rows = moves.filter((m) => typeOf.has(m.advantage_id)).sort((a, b) => a.advantage_id - b.advantage_id || a.sequence_id - b.sequence_id);
    const changes = [];
    const holder = new Map();
    for (const m of rows.filter((r) => r.episode <= n)) {
      const how = (HOW.find(([re]) => re.test(m.event || '')) || [])[1];
      if (!how) continue;
      const giver = how === 'given' ? holder.get(m.advantage_id) : null;
      const name = typeOf.get(m.advantage_id);
      if (m.episode === n) {
        const for_ = how === 'played' && m.played_for_id && m.played_for_id !== m.castaway_id ? nameOf.get(m.played_for_id) : null;
        if (giver && giver !== m.castaway_id) changes.push({ who: nameOf.get(giver), name, how: 'gave', other: nameOf.get(m.castaway_id) || null });
        changes.push({ who: nameOf.get(m.castaway_id), name, how, other: (giver && giver !== m.castaway_id ? nameOf.get(giver) : for_) || null });
      }
      if (['found', 'given'].includes(how)) holder.set(m.advantage_id, m.castaway_id);
      else holder.delete(m.advantage_id);
    }
    top.holdings = { changes: changes.filter((c) => c.who), atEnd: [...holder].filter(([, id]) => nameOf.has(id)).map(([id, who]) => ({ holder: nameOf.get(who), name: typeOf.get(id) })) };
  }
  return top;
}

module.exports = { TABLES, sprungAt, rulesLater, seasonOf, nightsOf, castOf, shapeOf, rulesFor, startsOf, settle, outOrder, datedBy, stintsOf, byStints, nightFor, stillIn, episodeOf, topOf, ADDED };
