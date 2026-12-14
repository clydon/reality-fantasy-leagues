// What several sources say about one episode, put side by side (docs/PLAN-diy.md decision 14; the user, 2026-12-14: "ask the
// same questions on multiple sites, take what's agreed and what is an outlier (data points/moments mentioned that we didn't
// see in others) then maybe gpt the points that directly conflict with each other").
//
// Each source answers what it can for each person (src/lib/game/sources: a feed's `read`). For every person and every
// question at least one source answered:
//
//   agreed     two or more sources say the same, and none says otherwise
//   lone       one source says it and no other speaks to it: an outlier to keep, marked as one voice's
//   conflict   sources say different things: nothing is taken, and it's what's worth asking again
//
// `merged` is the answer made of what's agreed and what's lone (people and episode as a source's own answer is shaped, so
// formats/answer-codes.js toPayload turns it into the research JSON); `conflicts` is the list to ask about; `tally` counts
// each kind. Pure, no dependencies.
//
// Two values are the same when they're equal, or both empty. "Who they voted for" is the same when either source has the
// other's name among its votes that episode (one source lists the first council's vote, another both).

const empty = (v) => v == null || v === '';
const alike = (a, b) => a === b || (empty(a) && empty(b)) || (typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase());

/** Everything a source said for one person's question: its answer and any further ones it kept (`repeats`). */
function saidBy(answer, name, key) {
  const p = answer.people.find((x) => x.name === name);
  if (!p || !(key in p)) return undefined;
  const more = (answer.repeats || []).filter((r) => r.name === name && r.key === key).map((r) => r.value);
  return { value: p[key], all: [p[key], ...more] };
}

/**
 * `sources`: [{ id, answer }] where each answer was found. Returns { merged, rows, conflicts, tally }.
 * rows: [{ name, key, status, value, by: [ids that agree on value], said: { id: value } }]
 */
function agree(sources) {
  const found = sources.filter((s) => s.answer && s.answer.found);
  const names = [...new Set(found.flatMap((s) => s.answer.people.map((p) => p.name)))];
  const keys = [...new Set(found.flatMap((s) => s.answer.answered || []))];
  const rows = [];
  for (const name of names)
    for (const key of keys) {
      const said = found.map((s) => ({ id: s.id, s: saidBy(s.answer, name, key) })).filter((x) => x.s !== undefined);
      if (!said.length) continue;
      const same = (a, b) => alike(a.s.value, b.s.value) || (key === 'votedFor' && (a.s.all.some((v) => alike(v, b.s.value)) || b.s.all.some((v) => alike(v, a.s.value))));
      const all = said.every((x) => same(x, said[0]));
      rows.push({
        name,
        key,
        status: !all ? 'conflict' : said.length > 1 ? 'agreed' : 'lone',
        value: all ? said[0].s.value : undefined,
        by: all ? said.map((x) => x.id) : [],
        said: Object.fromEntries(said.map((x) => [x.id, x.s.value])),
      });
    }
  const people = names.map((name) => ({ name, ...Object.fromEntries(rows.filter((r) => r.name === name && r.status !== 'conflict').map((r) => [r.key, r.value])) }));
  // The episode's own answers the same way.
  const episode = {};
  for (const key of new Set(found.flatMap((s) => Object.keys(s.answer.episode || {})))) {
    const said = found.filter((s) => key in (s.answer.episode || {})).map((s) => s.answer.episode[key]);
    if (said.every((v) => alike(v, said[0]))) episode[key] = said[0];
  }
  const repeats = [];
  for (const s of found) for (const r of s.answer.repeats || []) if (!repeats.some((x) => x.name === r.name && x.key === r.key && alike(x.value, r.value))) repeats.push(r);
  const tally = { agreed: 0, lone: 0, conflict: 0 };
  for (const r of rows) tally[r.status]++;
  return {
    merged: { found: found.length > 0, people, episode, repeats, answered: keys, sources: found.map((s) => s.id) },
    rows,
    conflicts: rows.filter((r) => r.status === 'conflict'),
    tally,
  };
}

module.exports = { agree };
