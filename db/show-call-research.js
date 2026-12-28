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
const { castOrder } = require("../src/lib/game/cast-order.js");
const { objectIn } = require("../src/lib/game/game-words/read.js");
const { askedAs } = require("../src/lib/game/show-asked.js");
const { askedSeason } = require("../src/lib/game/season-name.js");
const FactsRun = require("./facts-research.js");
const { listed, listedNote, whoIs } = require("../src/lib/game/formats/cast-listed.js");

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
  // BACKLOG 335: a count is asked as a number (each couch's line is its own), who did a moment as everyone it was, a head to head by
  // its two names.
  if (ask.form === "ou" && ask.count && ask.count.of === "out") return "How many people left the game in this episode, by any way out (voted out, eliminated, quit, removed)? Answer with the number, as \"count\".";
  if (ask.form === "ou" && ask.count) return `${tonight(ask.question)} Count each one${ask.count.eachTime ? ", every time it happens" : ""}. Answer with the number, as "count" (0 if none).`;
  // The segment in the show's own words where the call carries them ("at Tribal Council", "at the Round Table").
  const at = ask.segmentAt || (ask.segmentName ? `the ${ask.segmentName}` : null);
  if (ask.form === "ou") return `In this episode's vote${at ? ` at ${at}` : ""}, how many votes were cast against the person who left?${which} Answer with the number, as "count".`;
  if (ask.form === "who") return `${tonight(ask.question)} Name everyone it was, from the list, as "answers".`;
  if (ask.form === "h2h") {
    const [a, b] = ask.options || [];
    const v = ask.versus || {};
    const same = 'If it\'s level (the same, or neither), answer "Even".';
    if (v.by === "lasts") return `Of ${a} and ${b}, who stayed in the game longer in this episode? If neither left, or both left at the same time, answer "Even". Otherwise answer ${a} or ${b}.`;
    if (v.by === "votes") return `At ${at || "the vote"} in this episode, who got more votes against them, ${a} or ${b}? ${same}`;
    if (v.by === "score") return `${ask.question.replace(/: who's higher tonight\?$/, "")}: who got the higher one in this episode, ${a} or ${b}? ${same}`;
    return `${ask.question.replace(/: who does it more tonight\?$/, "")}: who did it more times in this episode, ${a} or ${b}? ${same}`;
  }
  return `A viewer's own question about this episode: "${ask.question}" Answer with exactly one of: ${ask.answers === "people" ? "one name from the list" : (ask.options || []).join(", ")}.`;
}

/** A call's question about tonight, asked of the episode: "How many play an idol tonight?" → "In this episode, how many play an idol?" */
const tonight = (q) => `In this episode, ${String(q || "").replace(/\s+tonight\?$/, "?").replace(/^./, (c) => c.toLowerCase())}`;

/** How a call's answer comes back: a number (a count), everyone it was (who did a moment), or one answer. */
const shapeOf = (q) => {
  const ask = q.ask || {};
  if (ask.form === "ou") return "count";
  if (ask.form === "who" && ask.many) return "answers";
  return "answer";
};

/** What an answer can be for a call: its groups, its choices, Yes or No, a head to head's two (or Even), or the cast. */
const optionsOf = (q, cast) => {
  const ask = q.ask || {};
  if (ask.answers === "people") return cast;
  if (ask.form === "h2h") return [...(ask.options || []), "Even"];
  return ask.options || [];
};

/**
 * The run's prompt: the episode, each call by its key with its question, the names research may answer with, and the JSON to answer
 * in. Pure.
 */
function buildCallsPrompt({ showName, season, episode, title = null, cast = [], called = {}, term = "cast members", calls = [] }) {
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
    ...listed(cast, called).map((name, i) => `${i + 1}. ${name}`),
    ...(listedNote(cast, called) ? [listedNote(cast, called)] : []),
    "",
    "Reply with only this JSON, in a ```json code block, one entry for each question by its key:",
    `{"episodeTitle": "", "calls": {${calls.map((q) => `"${q.key}": {${{ count: '"count": null', answers: '"answers": []', answer: '"answer": null' }[shapeOf(q)]}, "shown": "unknown", "sure": "low", "source": null}`).join(", ")}}}`,
    "- answer: the answer exactly as the question asks for it (a name from the list, one of the options), or null if you can't tell.",
    ...(calls.some((q) => shapeOf(q) === "answers") ? ["- answers: every name it was, each exactly as on the list; [] if you can't tell."] : []),
    ...(calls.some((q) => shapeOf(q) === "count") ? ["- count: how many, a whole number; null if you can't tell."] : []),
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
function parseCallsAnswer(text, calls = [], cast = [], called = {}) {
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
    const options = optionsOf(q, cast);
    // One of its answers, or someone on the list by what the show calls them.
    const find = (x) => options.find((o) => o.toLowerCase() === String(x).trim().toLowerCase()) ?? whoIs(x, options.filter((o) => cast.includes(o)), called) ?? undefined;
    if (shapeOf(q) === "count") {
      const n = typeof a.count === "number" ? a.count : typeof a.count === "string" && /^\d+$/.test(a.count.trim()) ? Number(a.count) : null;
      if (a.count != null && (n == null || !Number.isInteger(n) || n < 0)) repairs.push(`${q.key}: "${a.count}" isn't a count`);
      words[q.key] = n != null && Number.isInteger(n) && n >= 0 && sure ? { count: n, source: str(a.source) } : { unsure: true };
      continue;
    }
    if (shapeOf(q) === "answers") {
      const named = Array.isArray(a.answers) ? a.answers.filter((x) => typeof x === "string" && x.trim()) : [];
      const matched = named.map(find);
      if (matched.some((m) => !m)) repairs.push(`${q.key}: ${named.filter((_, i) => !matched[i]).map((x) => `"${x}"`).join(", ")} isn't on the list`);
      words[q.key] = named.length && matched.every(Boolean) && sure ? { answers: [...new Set(matched)], source: str(a.source) } : { unsure: true };
      continue;
    }
    const said = str(a.answer);
    const match = said && find(said);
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
  return `Calls: ${[[n((w) => w.answer || w.answers || w.count != null), "answered"], [n((w) => w.notShown), "not shown"], [n((w) => w.unsure), "still not sure"]].filter(([k]) => k).map(([k, w]) => `${k} ${w}`).join(", ")}`;
}

/** The key a call is asked by: one per question and occurrence (the same offer on two couches is one), the couch's own each. */
const keyOf = (row) =>
  row.ask && (row.ask.form === "own" || row.ask.form === "h2h")
    ? `${row.ask.form}_${row.id.slice(0, 8)}`
    : `${String(row.ask.id).replace(/[^a-zA-Z0-9]+/g, "_")}_${(row.anchor && row.anchor.nth) || 1}`;

/**
 * What a calls run about episode `n` of a season reads: its show and season, whether research has stored its answer (`stored`),
 * the episode's title, the cast as research was asked about them, and the calls on it research hasn't settled (`calls`: one per key,
 * with the ids of every call it covers), never one let go or carried on.
 */
async function aboutCalls(pool, seasonId, n) {
  const { rows } = await pool.query(
    `SELECT s.name, s.listing, s.castaway_term, s.castaway_plural, ss.show_id, ss.season_number, ss.called AS season_called, er.id AS research_id,
            er.payload->'castaways' AS castaways, er.payload->>'episodeTitle' AS title, se.title AS listed,
            (SELECT array_agg(sc.name ORDER BY ${castOrder("sc")}) FROM season_cast sc WHERE sc.season_id = ss.id) AS cast_names,
            (SELECT json_object_agg(sc.name, sc.goes_by) FROM season_cast sc WHERE sc.season_id = ss.id AND sc.goes_by IS NOT NULL) AS called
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
    showName: askedAs(r),
    season: askedSeason({ season_number: r.season_number, called: r.season_called }),
    showId: r.show_id,
    episode: n,
    term: FactsRun.termOf(r),
    stored: !!r.research_id,
    title: str(r.title) || str(r.listed),
    cast: asked.length ? asked : r.cast_names || [],
    called: r.called || {},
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
    parsed = parseCallsAnswer(answer, about.calls, about.cast, about.called);
  } catch {
    return { asked: keys, line: "Calls: no JSON in the answer", changed: [], repairs: [] };
  }
  if (!parsed.found) return { asked: keys, line: "Calls: none in the answer", changed: [], repairs: parsed.repairs };
  if (!FactsRun.sameTitle(about.title, parsed.episodeTitle)) return { asked: keys, line: `Calls: the answer was about "${parsed.episodeTitle}"`, changed: [], repairs: parsed.repairs };
  const filed = await storeCalls(pool, about.calls, parsed.words);
  return { asked: keys, line: callsLine(parsed.words), changed: filed.changed, repairs: parsed.repairs };
}

module.exports = { ASK_MS, questionOf, buildCallsPrompt, parseCallsAnswer, callsLine, keyOf, aboutCalls, storeCalls, askCalls };
