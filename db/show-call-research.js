// Show calls' research (docs/PLAN-show-calls.md step 4; the design: docs/design-round/night-game-journey.md, "Which occurrence a call
// means"). A call made during an episode is decided the moment someone scores it, and research is the final say (the user,
// 2026-12-02): it corrects a call scored wrong and answers one nobody scored. So the episode's full research run (db/bot-research.js
// runJob), once its answer is stored, asks the calls on that episode research hasn't settled in one short prompt (askCalls), each in
// plain words with the occurrence it means: a Traitors call made after the opening murder asks about the episode's second murder,
// never the first. Its answer is read strictly (parseCallsAnswer): an answer counts only when it's one of the call's own (a name on
// the list, a group, Yes or No, the couch's choices) and research is sure; "not shown in this episode" is kept as that (it opens
// carrying the call to the next episode, where the rulebook lets that moment carry); anything else is "unsure" and changes nothing.
// What's filed goes on each call (show_calls.research), never into the episode's results: a call is the couch's, not the league's.
//
// The same question on several couches (the same offer, the same occurrence) is asked once. The prompt's words are the user's to
// approve when it merges, as the facts run's are.
//
// The prompt and parse are pure (tests/show-call-research.test.js); aboutCalls and storeCalls read and write the database.
const { objectIn } = require("../src/lib/game/game-words/read.js");
const FactsRun = require("./facts-research.js");

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** The longest the short ask may take (it holds the run's results back from the leagues while it asks). */
const ASK_MS = 150_000;
const ORDINAL = ["", "first", "second", "third", "fourth", "fifth", "sixth"];
const ordinal = (n) => ORDINAL[n] || `${n}th`;

/** The answer's JSON: its fenced blocks last first, else objectIn on all of it. Throws when nothing parses. */
function answerObject(text) {
  const blocks = [...String(text || "").matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]).reverse();
  for (const b of blocks) {
    try {
      return objectIn(b).value;
    } catch {
      // the one before it, then
    }
  }
  return objectIn(text).value;
}

/**
 * One call as the prompt asks it: its question in the episode's past tense, the occurrence it means (`anchor.nth`: the second one
 * when one had happened before it was asked), and what an answer can be. Pure.
 */
function questionOf(q) {
  const ask = q.ask || {};
  const nth = (q.anchor && q.anchor.nth) || 1;
  const which = nth > 1 ? ` This episode had already shown ${nth - 1 === 1 ? "one" : nth - 1} before; we mean the ${ordinal(nth)} one in this episode, not the earlier one.` : "";
  if (ask.form === "wins") return `Who won the ${ask.segmentName || "segment"} in this episode?${which} Answer with ${ask.answers === "groups" ? `one of these ${q.groupWord || "groups"}: ${(ask.options || []).join(", ")}` : "one name from the list"}.`;
  if (ask.form === "leaves") {
    const what = String(ask.question || "").replace(/^Who(?:'s|\s+is|\s+will\s+be|\s+gets)\s+/i, "").replace(/\s+next\?$/i, "").replace(/\?$/, "");
    return `In this episode, who was ${what}?${which} Answer with one name from the list. If the episode ended before it was shown, say it wasn't shown.`;
  }
  if (ask.form === "anyone") return `${ask.question} (in this episode) Answer Yes or No.`;
  if (ask.form === "ou") return `${ask.question} (in this episode's vote${ask.segmentName ? `, at the ${ask.segmentName}` : ""}: count every vote cast against the person who left)${which} Answer with exactly one of: ${(ask.options || []).join(", ")}.`;
  return `A viewer's own question about this episode: "${ask.question}" Answer with exactly one of: ${(ask.options || []).join(", ")}.`;
}

/** What an answer can be for a call: its groups, its choices, Yes or No, or the cast. */
const optionsOf = (q, cast) => ((q.ask || {}).answers === "people" ? cast : (q.ask || {}).options || []);

/**
 * The run's prompt: the episode, each call by its key with its question, the names research may answer with, and the JSON to answer
 * in. Pure.
 */
function buildCallsPrompt({ showName, season, episode, title = null, cast = [], term = "cast members", calls = [] }) {
  return [
    `${showName} season ${season}, episode ${episode}${title ? `, titled "${title}"` : ""}.`,
    "",
    "Search the web for recaps of this episode (two or more if you can: the network's, entertainment sites', fan sites') and answer each",
    "question below from what they say happened in this episode, not from memory or other episodes. Viewers asked these while watching.",
    "",
    "The questions:",
    ...calls.map((q) => `${q.key}: ${questionOf(q)}`),
    "",
    `The ${term} in this episode (use their names exactly as written):`,
    ...cast.map((name, i) => `${i + 1}. ${name}`),
    "",
    "Reply with only this JSON, in a ```json code block, one entry for each question by its key:",
    `{"episodeTitle": "", "calls": {${calls.map((q) => `"${q.key}": {"answer": null, "shown": "unknown", "sure": "low", "source": null}`).join(", ")}}}`,
    "- answer: the answer exactly as the question asks for it (a name from the list, one of the options), or null if you can't tell.",
    "- shown: \"yes\" if the recaps show it happening in this episode; \"no\" only if they plainly say the episode ended before it",
    "  happened or it was left for the next episode; \"unknown\" otherwise.",
    "- sure: \"high\" only if a source you read says it plainly; \"low\" if you're piecing it together or going from memory.",
    "- source: the URL of the page that says it, or null.",
  ].join("\n");
}

/**
 * The run's answer, read strictly: for each call asked (`calls`, by key), research's word on it (`{ answer }`, `{ notShown: true }`
 * or `{ unsure: true }`) and why (`repairs`). An answer counts only when research is sure and it's one of the call's own; "shown":
 * "no" is not shown. { found, words: { [key]: ResearchWord }, episodeTitle, repairs }; throws only when there's no JSON at all. Pure.
 */
function parseCallsAnswer(text, calls = [], cast = []) {
  const raw = answerObject(text);
  const section = isObj(raw.calls) ? raw.calls : raw;
  const repairs = [];
  const words = {};
  for (const q of calls) {
    const a = section[q.key];
    if (!isObj(a)) continue;
    const shown = typeof a.shown === "string" ? a.shown.trim().toLowerCase() : null;
    const sure = a.sure === "high";
    if (shown === "no" && sure) {
      words[q.key] = { notShown: true, source: str(a.source) };
      continue;
    }
    const said = str(a.answer);
    const options = optionsOf(q, cast);
    const match = said && options.find((o) => o.toLowerCase() === said.toLowerCase());
    if (said && !match) repairs.push(`${q.key}: "${said}" isn't one of its answers`);
    words[q.key] = match && sure ? { answer: match, source: str(a.source) } : { unsure: true };
  }
  const found = Object.keys(words).length > 0;
  return { found, words, episodeTitle: str(raw.episodeTitle), repairs };
}

/** What a run's answer said, in a line for the desk's runs: "Calls: 3 answered, 1 not shown, 1 still not sure". Pure. */
function callsLine(words) {
  const ws = Object.values(isObj(words) ? words : {});
  if (!ws.length) return "Calls: none in the answer";
  const n = (f) => ws.filter(f).length;
  return `Calls: ${[[n((w) => w.answer), "answered"], [n((w) => w.notShown), "not shown"], [n((w) => w.unsure), "still not sure"]].filter(([k]) => k).map(([k, w]) => `${k} ${w}`).join(", ")}`;
}

/** The key a call is asked by: one per question and occurrence (the same offer on two couches is one), the couch's own each. */
const keyOf = (row) => (row.ask && row.ask.form === "own" ? `own_${row.id.slice(0, 8)}` : `${String(row.ask.id).replace(/[^a-zA-Z0-9]+/g, "_")}_${(row.anchor && row.anchor.nth) || 1}`);

/**
 * What a calls run about episode `n` of a season reads: its show and season, whether research has stored its answer (`stored`),
 * the episode's title, the cast as research was asked about them, and the calls on it research hasn't settled (`calls`: one per key,
 * with the ids of every call it covers), never one let go or carried on.
 */
async function aboutCalls(pool, seasonId, n) {
  const { rows } = await pool.query(
    `SELECT s.name, s.castaway_term, s.castaway_plural, ss.show_id, ss.season_number, er.id AS research_id,
            er.payload->'castaways' AS castaways, er.payload->>'episodeTitle' AS title, se.title AS listed,
            (SELECT array_agg(sc.name ORDER BY sc.sort_order, sc.name) FROM season_cast sc WHERE sc.season_id = ss.id) AS cast_names
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
       LEFT JOIN episode_research er ON er.show_id = ss.show_id AND er.season_number = ss.season_number AND er.episode_number = $2 AND er.source = 'combined'
       LEFT JOIN season_episodes se ON se.season_id = ss.id AND se.number = $2
      WHERE ss.id = $1`,
    [seasonId, n]
  );
  const r = rows[0];
  if (!r) throw new Error("Season not found");
  const { rows: callRows } = await pool.query(
    `SELECT id, ask, anchor FROM show_calls c WHERE season_id = $1 AND episode = $2 AND let_go_at IS NULL
        AND (research IS NULL OR research->>'unsure' = 'true')
        AND NOT EXISTS (SELECT 1 FROM show_calls x WHERE x.carried_from = c.id)
      ORDER BY created_at`,
    [seasonId, n]
  );
  const byKey = new Map();
  for (const c of callRows) {
    const key = keyOf(c);
    if (!byKey.has(key)) byKey.set(key, { key, ask: c.ask, anchor: c.anchor, ids: [] });
    byKey.get(key).ids.push(c.id);
  }
  const castaways = Array.isArray(r.castaways) ? r.castaways : [];
  const asked = castaways.map((c) => c && c.name).filter((x) => typeof x === "string" && x);
  return {
    showName: r.name,
    season: r.season_number,
    showId: r.show_id,
    episode: n,
    term: FactsRun.termOf(r),
    stored: !!r.research_id,
    title: str(r.title) || str(r.listed),
    cast: asked.length ? asked : r.cast_names || [],
    calls: [...byKey.values()],
  };
}

/**
 * Files research's word on each call it covers (`words` by key, `calls` from aboutCalls), never over a word it was sure of: an
 * unsure word fills only a call with none. Returns { changed: [call ids] }.
 */
async function storeCalls(pool, calls, words, note = {}) {
  const changed = [];
  for (const q of calls) {
    const w = words[q.key];
    if (!w) continue;
    const { rows } = await pool.query(
      `UPDATE show_calls SET research = $2::jsonb
        WHERE id = ANY($1::uuid[]) AND (research IS NULL OR (research->>'unsure' = 'true' AND $3::boolean))
        RETURNING id`,
      [q.ids, JSON.stringify({ ...w, at: note.at || new Date().toISOString() }), !w.unsure]
    );
    changed.push(...rows.map((x) => x.id));
  }
  return { changed };
}

/**
 * The full run's pass for the episode's calls (bot-research.js runJob, once the run's answer is stored): the calls research hasn't
 * settled, asked on their own (`ask`: the run's bot) and filed on each call. Null when there's nothing to ask (no stored answer, no
 * calls); else { asked, line, changed, repairs }. Never throws for the bot's answer: what it can't read is said in `line`.
 */
async function askCalls(pool, season, episode, ask) {
  const about = await aboutCalls(pool, season.id, episode);
  if (!about.stored || !about.calls.length) return null;
  const keys = about.calls.map((q) => q.key);
  const { answer } = await ask(buildCallsPrompt({ ...about }), { budgetMs: ASK_MS });
  let parsed;
  try {
    parsed = parseCallsAnswer(answer, about.calls, about.cast);
  } catch {
    return { asked: keys, line: "Calls: no JSON in the answer", changed: [], repairs: [] };
  }
  if (!parsed.found) return { asked: keys, line: "Calls: none in the answer", changed: [], repairs: parsed.repairs };
  if (!FactsRun.sameTitle(about.title, parsed.episodeTitle)) return { asked: keys, line: `Calls: the answer was about "${parsed.episodeTitle}"`, changed: [], repairs: parsed.repairs };
  const filed = await storeCalls(pool, about.calls, parsed.words);
  return { asked: keys, line: callsLine(parsed.words), changed: filed.changed, repairs: parsed.repairs };
}

module.exports = { ASK_MS, questionOf, buildCallsPrompt, parseCallsAnswer, callsLine, keyOf, aboutCalls, storeCalls, askCalls };
