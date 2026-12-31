// An episode's results checked against a show's own sources (docs/PLAN-diy.md decisions 13 and 14; the user, 2026-12-14:
// "clearly tell us what is missed, what was incorrect"). For every result in the games and every result a source reports:
//
//   missed     a source says it happened, none says otherwise, and it isn't in the games
//   wrong      it's in the games, a source says it didn't happen, and none says it did
//   ok         it's in the games and a source says so, none otherwise
//   split      sources say both: left alone, shown
//   unchecked  it's in the games and no source speaks to it: left alone
//
// A source says a result happened when its own answer makes it (`own`). It says it DIDN'T when laying its answers over an
// answer that makes the result takes the result away: over the research the season holds for a result in the games
// (`onHeld`), over another source's answer for one that isn't (`onOthers`). So a source that never answers a question never
// counts against a result: silence isn't a no, and no list of which questions feed which result is kept anywhere.
//
// `pick`: what a fix takes unless it's unticked (the user's calls, 2026-12-14: "your rec for the best overall decision").
//   missed   one source of the show's own is enough when nobody says otherwise: a lone mention is reported, as the voices
//            rule already has it (fact-status.ts), and a moment is likelier missed than invented. The row says "1 source".
//   wrong    taking a result out takes two sources agreeing (or the only source there is): one voice against the answer in
//            the games is a split, not a correction.
//   never a result an admin decided.
//
// A `soft` source is an AI's fresh look, asked only what no other source answers (the chain's last link; the user,
// 2026-12-14: "more nuanced moments that might not be caught in just the 3 mentioned sources ... show it as an AI derived
// result"). It never counts as a source of the show's own. One AI look alone picks nothing: after an episode's final
// results one late look alone never changes a game (docs/PLAN-results-settle.md). TWO looks that agree do, in or out (the
// same rule's "in once a second agrees"; the user: "we are in the admin flow so longer wait times isnt a concern"), so
// the AI is asked twice. `soft: true` on a result says it rests on AI looks alone.
// Pure, no dependencies. Facts are { kind, name, eventType, method, units, juryVotes, postMerge }.

const keyOf = (f) => `${f.kind}|${String(f.name || '').trim().toLowerCase()}|${f.eventType || ''}`;
const CHECKED = new Set(['elimination', 'event']);
// An episode looked up again is compared whole: every kind of result an answer can make.
const AGAIN = new Set(['elimination', 'event', 'noexit', 'exiled', 'role', 'group', 'prop', 'holding']);

/**
 * `live`: the results in the games now, each with `id` and `locked` (an admin decided it).
 * `held`: the results the research the season holds makes.
 * `again`: an episode looked up again (the new answer is the one source): every kind of result is compared, and one both have but
 * tell differently (how someone left, how many votes) is `differs`. What's settled stands until a person says otherwise: a new answer
 * that goes against it is never ticked (the user, 2026-12-31, after one came back wrong), nor is one of two that can't both be so. What
 * only the games have stays unless it's ticked. `exits`: the two don't agree on who left, so nothing about it is ticked: one in without the other out
 * would be two people gone.
 * `sources`: [{ id, own, onHeld, onOthers: { [another source's id]: facts } }], each source that had the episode.
 */
function checkFacts({ live = [], held = [], sources = [], again = false }) {
  const KINDS = again ? AGAIN : CHECKED;
  const keys = (list) => new Set((list || []).filter((f) => KINDS.has(f.kind)).map(keyOf));
  const heldKeys = keys(held);
  const S = sources.map((s) => ({
    id: s.id,
    soft: !!s.soft,
    own: new Map((s.own || []).filter((f) => KINDS.has(f.kind)).map((f) => [keyOf(f), f])),
    onHeld: keys(s.onHeld),
    onOthers: Object.fromEntries(Object.entries(s.onOthers || {}).map(([id, list]) => [id, keys(list)])),
  }));
  const hardIds = new Set(S.filter((s) => !s.soft).map((s) => s.id));
  const need = Math.min(2, hardIds.size);
  const hard = (ids) => ids.filter((id) => hardIds.has(id)).length;
  const soft = (ids) => ids.length - hard(ids);
  const said = (key, inGames) => {
    const yes = S.filter((s) => s.own.has(key)).map((s) => s.id);
    const no = [];
    for (const s of S) {
      if (s.own.has(key)) continue;
      if (inGames && heldKeys.has(key)) {
        if (!s.onHeld.has(key)) no.push(s.id);
      } else if (yes.length && s.onOthers[yes[0]] && !s.onOthers[yes[0]].has(key)) no.push(s.id);
    }
    return { yes, no };
  };
  const out = [];
  const inGames = new Set();
  for (const f of live) {
    if (!KINDS.has(f.kind)) continue;
    const key = keyOf(f);
    if (inGames.has(key)) continue;
    inGames.add(key);
    const { yes, no } = said(key, true);
    const theirs = yes.length ? S.find((s) => s.id === yes[0]).own.get(key) : null;
    const theirMethod = theirs && f.kind !== 'event' && theirs.method && f.method && theirs.method !== f.method && (again || f.kind === 'elimination') ? theirs.method : null;
    const theirUnits = theirs && theirs.units != null && (again || f.units != null) && Number(theirs.units) !== Number(f.units ?? 1) ? Number(theirs.units) : null;
    const differs = again && yes.length > 0 && !no.length && (theirMethod !== null || theirUnits !== null);
    const mark = yes.length && no.length ? 'split' : no.length ? 'wrong' : differs ? 'differs' : yes.length ? 'ok' : 'unchecked';
    out.push({
      key,
      kind: f.kind,
      name: f.name,
      eventType: f.eventType || null,
      method: f.method || null,
      units: f.units ?? null,
      juryVotes: f.juryVotes ?? null,
      postMerge: !!f.postMerge,
      factId: f.id,
      inGames: true,
      locked: !!f.locked,
      yes,
      no,
      mark,
      // Looked up again, one new answer never takes a result out by itself, or tells it another way: it may have missed what the old one caught.
      pick: !f.locked && !again && mark === 'wrong' && ((need > 0 && hard(no) >= need) || soft(no) >= 2),
      soft: (yes.length > 0 || no.length > 0) && hard(yes) + hard(no) === 0,
      // Where the sources' count or way out isn't the games': said, not changed here.
      theirUnits,
      theirMethod,
    });
  }
  const seen = new Set();
  for (const s of S)
    for (const [key, f] of s.own) {
      if (inGames.has(key) || seen.has(key)) continue;
      seen.add(key);
      const { yes, no } = said(key, false);
      const mark = no.length ? 'split' : 'missed';
      out.push({
        key,
        kind: f.kind,
        name: f.name,
        eventType: f.eventType || null,
        method: f.method || null,
        units: f.units ?? null,
        juryVotes: f.juryVotes ?? null,
        postMerge: !!f.postMerge,
        factId: null,
        inGames: false,
        locked: false,
        yes,
        no,
        mark,
        pick: mark === 'missed' && (hard(yes) >= 1 || soft(yes) >= 2),
        soft: hard(yes) + hard(no) === 0,
        theirUnits: null,
        theirMethod: null,
      });
    }
  if (again) {
    // Two moments that can't both be so (picked, not picked): one thing told two ways, so one choice. `pair`: the other's key.
    for (const m of out) {
      if (m.mark !== 'missed' || m.kind !== 'event') continue;
      const other = /NotPicked$/.test(m.eventType || '') ? m.eventType.replace(/NotPicked$/, 'Picked') : /Picked$/.test(m.eventType || '') ? m.eventType.replace(/Picked$/, 'NotPicked') : null;
      const was = other && out.find((x) => x.inGames && x.kind === 'event' && x.eventType === other && keyOf(x).split('|')[1] === keyOf(m).split('|')[1]);
      if (!was) continue;
      Object.assign(m, { pair: was.key, pick: false });
      Object.assign(was, { pair: m.key, mark: 'wrong', pick: false });
    }
    const exits = out.filter((m) => (m.kind === 'elimination' || m.kind === 'noexit') && (m.mark === 'missed' || m.mark === 'wrong'));
    if (exits.some((m) => m.mark === 'missed') && exits.some((m) => m.mark === 'wrong')) for (const m of exits) Object.assign(m, { pick: false, exits: true });
  }
  return out;
}

/** An answer's definite values laid over a research payload: person by person, question by question; what it left empty stays. */
function layOver(base, answer) {
  const empty = (v) => v == null || v === '' || v === 'unknown' || (Array.isArray(v) && !v.length);
  const by = new Map((answer.people || []).map((p) => [String(p.name).trim().toLowerCase(), p]));
  const episode = Object.fromEntries(Object.entries(answer.episode || {}).filter(([, v]) => !empty(v)));
  return {
    ...base,
    ...episode,
    castaways: (base.castaways || []).map((c) => {
      const p = by.get(String(c.name).trim().toLowerCase());
      if (!p) return c;
      const out = { ...c };
      for (const [k, v] of Object.entries(p)) if (k !== 'name' && k !== 'sources' && k !== 'confidence' && !empty(v)) out[k] = v;
      return out;
    }),
  };
}

module.exports = { checkFacts, layOver, keyOf };
