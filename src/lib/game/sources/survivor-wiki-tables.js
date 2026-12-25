// A season of Survivor nobody keeps as data (Australia's first two, 2002 and 2006), as the rows survivoR would have for it (survivor-r.js), read off
// Wikipedia's season page: who was in it, who was on which tribe at each council, every vote, who won what, the jury's votes. survivor-season.js puts it
// together from there as it does any other, with the Survivor Wiki to hold it against.
//
// What the page never says, these rows don't either, and `SILENT` names it: who sat out, and who came second in a challenge. Without that, a row nobody
// wrote would read as a no.
//
// Pure: the page is handed in, as the wiki's API gave it. tests/survivor-season.test.js makes one up.

/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, like the sources */
const { gridsIn } = require('./html-table.js');
const { namesIn, guideFor, votesFor } = require('./wiki-survivor.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const SILENT = ['satOutOfChallenge', 'satOut', 'individualChallengeFinish'];
const uniq = (xs) => [...new Set(xs)];
const parts = (t) => String(t || '').split(/\s*\/\s*/).map((x) => x.trim()).filter(Boolean);
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** "13 February 2002" or "February 13, 2002", as the listings write a day. */
function dayOf(text) {
  const t = String(text || '');
  const [, d, m, y] = /(\d{1,2}) ([A-Za-z]+) (\d{4})/.exec(t) || [];
  const [, m2, d2, y2] = /([A-Za-z]+) (\d{1,2}), (\d{4})/.exec(t) || [];
  const month = MONTHS.indexOf(String(m || m2 || '').toLowerCase()) + 1;
  return month ? `${y || y2}-${String(month).padStart(2, '0')}-${String(d || d2).padStart(2, '0')}` : null;
}
const textOf = (page) => (typeof page.parse.text === 'string' ? page.parse.text : page.parse.text['*']);
const said = (row, c) => (row[c] ? row[c].text : '');

/** The rows of one season, by table (survivor-season.js TABLES). `vs`: what its rows are filed under ("AU-1"). */
function tablesFrom(page, { version, season, vs }) {
  const grids = gridsIn(textOf(page));
  const own = { version, version_season: vs, season };

  // Who was in it. Somebody the list has twice (they came back) is who the last row says they ended up.
  const list = grids.find((g) => /^contestant/i.test(said(g[0], 0)) && g[0].some((c) => c && /^finish/i.test(c.text)));
  const finish = list[0].findIndex((c) => c && /^finish/i.test(c.text));
  const tribeCols = list[0].map((c, i) => (c && /tribe/i.test(c.text) ? i : -1)).filter((i) => i >= 0);
  const people = new Map();
  for (const row of list.slice(1)) {
    const [full, ...rest] = parts(said(row, 0));
    if (!full || !said(row, finish)) continue;
    // Robert "Rob" Dickson is Rob Dickson to everybody.
    const quoted = /^\S+ ["“]([^"”]+)["”] (.+)$/.exec(full);
    const name = quoted ? `${quoted[1]} ${quoted[2]}` : full;
    const [, age, from] = /(\d{2}),\s*(.*)$/.exec(rest.join(' ')) || [];
    const [end, more = ''] = parts(said(row, finish));
    people.set(name, { name, age: age ? Number(age) : null, from: from || '', tribes: tribeCols.map((c) => said(row, c)), end, jury: /jury/i.test(`${more} ${said(row, finish)}`) });
  }
  const names = [...people.keys()];
  const idOf = new Map(names.map((n, i) => [n, `${vs}-${i + 1}`]));
  const who = (t) => namesIn(t, names);

  const guide = grids.find((g) => [/immunity/i, /reward/i, /eliminated/i].every((m) => g.slice(0, 3).some((row) => row.some((c) => c && m.test(c.text)))));
  const numbers = uniq(guide.map((r) => (r[0] && /^\d+$/.test(r[0].text) ? Number(r[0].text) : 0))).filter(Boolean);
  const lastEp = numbers[numbers.length - 1];

  // The voting history, without the jury's vote drawn under it: a juror's row there is a voter's row to nobody.
  const whole = grids.find((g) => g.some((r) => /^eliminated/i.test(said(r, 0))) && g.some((r) => /^episode/i.test(said(r, 0))) && g.some((r) => /^voter/i.test(said(r, 0))));
  const cut = whole.findIndex((r, i) => i > 3 && /^final vote/i.test(said(r, 0)));
  const history = whole;
  const final = cut < 0 ? grids.find((g) => g.some((r) => /^finalist/i.test(said(r, 0)))) || [] : whole.slice(cut);
  const eps = history.find((r) => /^episode/i.test(said(r, 0)));
  const outs = history.find((r) => /^eliminated/i.test(said(r, 0)));
  const stages = history[history.indexOf(eps) - 1] || [];
  // Which of their tribes each council was on: "Original tribes", "Switched tribes", "Merged tribe", the list's own columns in order.
  const kinds = uniq(stages.map((c) => c && c.text).filter((t) => t && /tribe/i.test(t)));

  const councils = [];
  let order = 0;
  for (const n of numbers)
    for (const v of votesFor(history, n, names)) {
      // A challenge drawn as a column of its own (four who were out, playing for a way back in) is no council: who's in it again, the next vote shows.
      const cells = [...v.cast.values()].flat();
      if (cells.length && cells.every((t) => /^(won|lost)$/i.test(t))) continue;
      const col = eps.findIndex((c, i) => i > 0 && c && c.text === String(n) && outs[i] === v.cell);
      const stage = Math.max(0, kinds.indexOf(said(stages, col)));
      const open = councils[councils.length - 1];
      // A tie, its second vote and the countback that broke it are one council: it isn't over till somebody goes.
      const here = open && !open.out.length && open.episode === n ? open : councils[councils.push({ episode: n, stage, out: [], votes: [], there: new Set() }) - 1];
      order++;
      for (const [voter, cells] of v.cast) {
        const on = cells.flatMap((t) => who(t));
        for (const t of cells) if (who(t).length || /^none$/i.test(t)) here.there.add(voter);
        for (const target of on) here.votes.push({ voter, target, order });
      }
      here.out.push(...who(v.out));
    }
  councils.forEach((c, i) => (c.sog = i + 1));

  // Who was still in it, council by council: out once voted out, and in again only when a later council has them.
  const wentIn = new Map();
  for (const n of numbers) for (const t of guideFor(guide, n).out) for (const x of who(t)) wentIn.set(x, n);
  const boot_mapping = [];
  const out = new Set();
  const tribeOf = (name, stage) => people.get(name).tribes.slice(0, stage + 1).filter(Boolean).pop() || '';
  const isMerge = (stage) => /merge/i.test(kinds[stage] || '');
  for (const c of councils) {
    // (A vote of the jury's that breaks a tie doesn't bring them back: it's the council's first that says who's in it.)
    const back = new Set(names.filter((x) => out.has(x) && [...c.votes.flatMap((v) => (v.order === c.votes[0].order ? [v.target, v.voter] : [v.target])), ...c.out].includes(x)));
    for (const x of back) out.delete(x);
    for (const name of names.filter((x) => !out.has(x)))
      boot_mapping.push({ ...own, episode: c.episode, sog_id: c.sog, castaway_id: idOf.get(name), tribe: tribeOf(name, c.stage), tribe_status: isMerge(c.stage) ? 'Merged' : c.stage ? 'Swapped' : 'Original', game_status: back.has(name) ? 'Returned' : 'In the game' });
    for (const x of c.out) out.add(x);
  }
  const vote_history = councils.flatMap((c) => {
    const row = (voter, more) => ({ ...own, episode: c.episode, sog_id: c.sog, castaway_id: idOf.get(voter), voted_out_id: idOf.get(c.out[0]), ...more });
    const cast = c.votes.map((v) => row(v.voter, { vote_order: v.order, vote: v.target, vote_id: idOf.get(v.target) }));
    // There, with no vote to cast: immune in a tie, or one of the last two.
    return [...cast, ...[...c.there].filter((x) => !c.votes.some((v) => v.voter === x)).map((x) => row(x, { vote_order: 0, vote_event: 'No vote' }))];
  });

  // Who won, by the guide: a tribe's name is everybody on it that night; one person is theirs alone, with whoever they took in brackets; several are a team.
  const tribes = uniq([...people.values()].flatMap((p) => p.tribes).filter(Boolean));
  const challenge_results = [];
  let id = 0;
  for (const n of numbers) {
    const night = boot_mapping.filter((b) => b.episode === n && b.sog_id === Math.min(...boot_mapping.filter((x) => x.episode === n).map((x) => x.sog_id)));
    const g = guideFor(guide, n);
    for (const [type, cells] of [['Reward', g.reward], ['Immunity', g.immunity]])
      for (const cell of cells) {
        const side = tribes.find((t) => new RegExp(`\\b${t}\\b`, 'i').test(cell));
        const alone = side ? [] : who(cell.replace(/\[[^\]]*\]|\([^)]*\)/g, ''));
        const along = side ? [] : who((/\[([^\]]*)\]/.exec(cell) || [])[1] || '');
        if (!side && !alone.length) continue;
        id++;
        for (const b of night) {
          const name = names.find((x) => idOf.get(x) === b.castaway_id);
          const won = side ? b.tribe === side : alone.includes(name);
          const key = `won_${side ? 'tribal' : alone.length > 1 ? 'team' : 'individual'}_${type.toLowerCase()}`;
          challenge_results.push({ ...own, episode: n, sog_id: b.sog_id, challenge_id: id, castaway_id: b.castaway_id, challenge_type: type, outcome_type: side ? 'Tribal' : alone.length > 1 ? 'Team' : 'Individual', result: won ? 'Won' : 'Lost', ...(won ? { [key]: 1 } : {}), ...(along.includes(name) ? { chosen_for_reward: true } : {}) });
        }
      }
  }

  // The jury's own table: a juror a row, whoever they chose the one name in it.
  const top = final.find((r) => /^finalist/i.test(said(r, 0))) || [];
  const finalists = uniq(top.slice(1).filter(Boolean).flatMap((c) => who(c.text)));
  const jury_votes = final.slice(final.indexOf(top) + 1).flatMap((row) => {
    const [juror] = who(said(row, 0));
    const chose = uniq(row.slice(1).filter(Boolean).flatMap((c) => who(c.text))).filter((x) => finalists.includes(x) && x !== juror);
    return juror && chose.length === 1 ? finalists.map((f) => ({ ...own, castaway_id: idOf.get(juror), finalist_id: idOf.get(f), vote: f === chose[0] ? 1 : 0 })) : [];
  });

  const titleAt = guide[1].findIndex((c) => c && /title/i.test(c.text));
  const dateAt = guide[1].findIndex((c) => c && /date/i.test(c.text));
  return {
    castaways: names.map((name) => {
      const p = people.get(name);
      return { ...own, full_name: name, castaway_id: idOf.get(name), castaway: name.split(' ')[0], age: p.age, city: p.from.split(',')[0].trim(), state: p.from.split(',').slice(1).join(',').trim(), episode: wentIn.get(name) ?? lastEp, result: p.end, original_tribe: p.tribes[0], jury: p.jury, finalist: /runner-up|sole survivor/i.test(p.end), winner: /sole survivor/i.test(p.end) };
    }),
    castaway_details: [],
    boot_mapping,
    vote_history,
    challenge_results,
    advantage_movement: [],
    advantage_details: [],
    journeys: [],
    jury_votes,
    episodes: numbers.map((n) => {
      const row = guide.find((r) => said(r, 0) === String(n));
      return { ...own, episode: n, episode_date: dayOf(said(row, dateAt)), episode_label: titleAt < 0 ? `Episode ${n}` : said(row, titleAt).replace(/\s*\/\s*/g, ' ').replace(/^["“]|["”]$/g, '') };
    }),
  };
}

module.exports = { tablesFrom, SILENT, dayOf };
