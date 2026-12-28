// Researched trivia (experimental): once an episode has aired and its recaps are up, the ask-AI bot
// (src/lib/server/ask-bot.ts) writes a few multiple-choice questions about it and the season so far, for
// the round before the next episode. The computed questions (src/lib/game/trivia.ts: who won, who left
// first, who lasted longer) only know what the results record; these know what a close watcher would.
//
// The prompt asks for more than a round needs (QUESTIONS), split between the episode and the season so
// far, so the strict parse below can drop the bad ones and a viewer behind on the season still has some
// (each question says which episode it's about: the spoiler guard's line). Every answer has to be one of
// its own options, copied exactly, with the page that states it; a person's options are names from the
// cast list, matched back to it, so they can show faces; a number's are digits, so they sort.
//
// A second prompt, in a chat of its own (each ask opens a new one), checks what the first wrote: that a page states each
// answer, that no other option could also be right, and that nothing gives away a later episode. Only a question every check
// passes goes live; the rest are kept as dropped, with why (migration 0140 trivia_questions).
//
// Once a later episode's out (`later`), whoever writes about this one could know how the season went, and a question about Episode 3 written by them can lean on it. So they're not told which season it is and
// don't search (BACKLOG 1096): they're told what our own write-ups and results say of each episode so far, with every name changed (`blind`: src/lib/server/blind.ts, handed in by the app), and ask about that. The
// check reads the same. `readAnswer` puts the names back.
//
// The prompts and parses are pure (tests/trivia-research.test.js); castFor and storeTrivia read and write the database, for
// bot research's 'trivia' run (db/bot-research.js), due a day before the next episode airs.
const { castOrder } = require("../src/lib/game/cast-order.js");
const StateLogic = require("../src/lib/game/state-logic.js");
const { askedAs } = require("../src/lib/game/show-asked.js");
const { whoIsIn } = require("./who-is-in.js");
const { askedSeason } = require("../src/lib/game/season-name.js");
const { calledIn, listedAs, listedNote, rosterOf } = require("../src/lib/game/formats/cast-listed.js");
const Research = require("./episode-research.js");

/** How many questions the prompt asks for: half about the episode, half the season so far. */
const QUESTIONS = 6;
const OPTIONS = 4;
const MAX_QUESTION = 240;
const MAX_OPTION = 80;
const MAX_WHY = 300;

/**
 * The prompt. `cast`: everyone in the season, [{ name, goesBy?, out }] with `out` the episode they left in (null:
 * still in after episode n), so wrong options can be people who were still there.
 */
function buildTriviaPrompt({ showName, season, episode: n, airedAt = null, cast, term = "cast members", later = false, blind = null }) {
  if (later) return blindTriviaPrompt({ episode: n, term, blind: toldOf(blind) });
  const when = airedAt ? ` (aired ${airedAt})` : "";
  const half = QUESTIONS / 2;
  const roster = cast.map((c) => `- ${listedAs(c.name, c.goesBy)}${c.out != null && c.out <= n ? ` (left in episode ${c.out})` : ""}`);
  const note = listedNote(cast.map((c) => c.name), calledIn(cast));
  const about = n > 1 ? `episodes 1 to ${n}` : "episode 1";
  return [
    `Search the web for ${showName} season ${season}. Episode ${n}${when} is the latest to air; episode ${n + 1} hasn't aired yet.`,
    "Read recaps, wiki pages and articles about these episodes before writing anything.",
    "",
    `Write ${QUESTIONS} multiple-choice trivia questions for fans who have watched every episode up to and including episode ${n}:`,
    n > 1 ? `- ${half} about episode ${n} itself` : `- all ${QUESTIONS} about episode 1`,
    n > 1 ? `- ${half} about the season so far (${about})` : null,
    "",
    "Every question must be:",
    "- Obscure: a detail a close watcher would catch, not the headline. Not just \"Who went home?\" or \"Who won immunity?\". Good: who said a",
    "  memorable line, what a reward was, where an idol or clue was hidden, how a vote split, what someone said about themselves on the show.",
    "- Confidently correct: the answer is stated plainly on a page you found about that episode. If you can't find it stated, pick a",
    "  different question. Never answer from memory, from another season, or from a preview of a later episode.",
    "- One right answer: exactly one option is correct. No \"both\", \"none\" or \"all of the above\", no trick wording, nothing that depends",
    "  on how you count or on opinion (\"the biggest blindside\", \"who cried most\").",
    "- Hard to guess: the wrong options are the same kind of thing as the answer and believable. For a person, choose people who were",
    "  still in the game at that point. For a number, choose numbers close to the real one. All four options are about the same",
    "  length and detail, so the answer doesn't stand out as the longest or most specific.",
    "- Spoiler-free past its episode: a question about episode 3 says nothing about what happened after episode 3, in the question, the",
    `  options or the explanation. Nothing at all about episode ${n + 1} or later.`,
    "\"How many\" questions are welcome (\"How many votes did ... get?\"): their options are four whole numbers.",
    "Mix them: at least one whose options are people from the list below, at least one \"How many\", and no more than two about",
    "something someone said.",
    "",
    `The ${term}, with names exactly as to write them when an option is a person:`,
    ...roster,
    note,
    "",
    "Reply with only this JSON, in a ```json code block, and nothing after it:",
    '{"found": true, "questions": [{"episode": 1, "question": "", "options": ["", "", "", ""], "answer": "", "why": "", "source": "https://..."}]}',
    "",
    `- episode: the episode the question is about (1 to ${n}). For a season-so-far question, the latest episode its answer depends on.`,
    `- options: exactly ${OPTIONS} different strings. A person is their name exactly as listed above. A number is digits only ("3").`,
    "- answer: copied exactly from one of the options.",
    "- why: one sentence on what happened, shown after someone answers, at most 30 words.",
    "- source: the URL of the page that states the answer.",
    "- Plain JSON: double quotes, no comments, no trailing commas.",
    `If you can't find recaps of episode ${n} yet, set "found" to false and "questions" to [].`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

const toldOf = (blind) => {
  if (!blind) throw new Error("Trivia on an episode with later ones out is written by somebody who isn't told which season it is: this needs what they're told (src/lib/server/blind.ts)");
  return blind;
};
/** What happened, an episode at a time, as our own record has it, in the names given. */
const notesOf = (blind) => blind.nights.flatMap((x) => x.lines.map((l) => `Episode ${x.n}: ${l}`));

/** The same question for somebody who isn't told what they're writing about, from what's below alone. */
function blindTriviaPrompt({ episode: n, term, blind }) {
  return [
    `Below is what happened on a TV show, episode by episode, up to episode ${n}. Its names have been changed on purpose: use them exactly as they're written.`,
    "Go by what's below and nothing else. Don't search the web, and don't try to work out which show or season it is.",
    "",
    ...notesOf(blind),
    "",
    `Write up to ${QUESTIONS} multiple-choice trivia questions for fans who have watched every episode up to and including episode ${n}: ${n > 1 ? `about half of them about episode ${n} itself, the rest about the episodes before it` : "all about episode 1"}.`,
    "",
    "Every question must be:",
    "- Stated: the answer is said outright in a line above about that episode. If it isn't, ask something else. Fewer questions is fine.",
    "- Not the headline: a detail a close watcher would catch, not just \"Who went home?\".",
    "- One right answer: exactly one option is correct. No \"both\", \"none\" or \"all of the above\", no trick wording, nothing that depends on opinion.",
    "- Hard to guess: the wrong options are the same kind of thing as the answer and believable. For a person, people who were still in it then. For a number, numbers close to the real one.",
    "- About its own episode: a question about episode 3 says nothing of what happened after episode 3.",
    "",
    `The ${term} still in it: ${blind.still.join(", ") || "not listed"}.${blind.gone.length ? ` Gone by now: ${blind.gone.join(", ")}.` : ""}`,
    "",
    "Reply with only this JSON, in a ```json code block, and nothing after it:",
    '{"found": true, "questions": [{"episode": 1, "question": "", "options": ["", "", "", ""], "answer": "", "why": ""}]}',
    "",
    `- episode: the episode the question is about (1 to ${n}): the one its line is from.`,
    `- options: exactly ${OPTIONS} different strings. A number is digits only ("3").`,
    "- answer: copied exactly from one of the options.",
    "- why: one sentence on what happened, shown after someone answers, at most 30 words.",
    "- Plain JSON: double quotes, no comments, no trailing commas.",
    'If there\'s too little above to ask about, set "found" to false and "questions" to [].',
  ].join("\n");
}
/** What came home, with the names that were changed put back: what every read of an answer starts with. */
const readAnswer = (text, blind) => (blind ? blind.back(String(text || "")) : text);

const str = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
const fold = (s) => s.toLowerCase().replace(/\s+/g, " ");

/**
 * One question as answered, checked, or the reason it's dropped. `roster` is { castaways: [{ id, name }] }.
 * `kind`: "cast" (every option a person in the cast, by their roster name), "number" (every option digits,
 * smallest first) or "text".
 */
function checkQuestion(raw, n, roster, ours = false) {
  if (!raw || typeof raw !== "object") return { drop: "not an object" };
  const episode = Number(raw.episode);
  if (!Number.isInteger(episode) || episode < 1 || episode > n) return { drop: `episode must be 1 to ${n}` };
  const question = str(raw.question);
  if (question.length < 10 || question.length > MAX_QUESTION) return { drop: "question missing or too long" };
  if (!Array.isArray(raw.options) || raw.options.length !== OPTIONS) return { drop: `needs exactly ${OPTIONS} options` };
  let options = raw.options.map(str);
  if (options.some((o) => !o || o.length > MAX_OPTION)) return { drop: "an option is empty or too long" };
  if (new Set(options.map(fold)).size !== OPTIONS) return { drop: "two options are the same" };
  if (options.some((o) => /\b(all|none|both) of (the|these|them)\b|^(both|neither|none|all)$/i.test(o))) return { drop: "an all/none/both option" };
  const at = options.findIndex((o) => fold(o) === fold(str(raw.answer)));
  if (at < 0) return { drop: "answer isn't one of the options" };
  // (Written from our own record: there's no page to name.)
  const source = ours ? "" : str(raw.source);
  if (!ours && !/^https?:\/\/\S+$/.test(source)) return { drop: "no source URL" };
  let kind = "text";
  if (options.every((o) => /^\d+$/.test(o))) kind = "number";
  else {
    const people = options.map((o) => StateLogic.Core.findCastawayByName(roster, o).castaway);
    if (people.every(Boolean)) {
      if (new Set(people.map((p) => p.id)).size !== OPTIONS) return { drop: "two options are the same person" };
      kind = "cast";
      options = people.map((p) => p.name);
    }
  }
  const answer = options[at];
  if (kind === "number") options = [...options].sort((a, b) => Number(a) - Number(b));
  const why = str(raw.why).slice(0, MAX_WHY) || null;
  return { question: { episode, kind, question, options, answer, why, source } };
}

/**
 * The bot's answer: { found, questions, dropped }. Never throws on a bad question (it's dropped, with why);
 * throws only when there's no JSON at all. `castNames`: everyone in the season; `called`: what the show calls them.
 * `ours`: written from our own record (`later`), so no page is asked for.
 */
function parseTriviaAnswer(text, n, castNames, called = {}, ours = false) {
  const raw = JSON.parse(Research.extractJsonObject(String(text || "")));
  const roster = rosterOf(castNames, called);
  const list = Array.isArray(raw.questions) ? raw.questions : [];
  const questions = [];
  const dropped = [];
  const asked = new Set();
  list.slice(0, QUESTIONS * 2).forEach((q, i) => {
    const out = checkQuestion(q, n, roster, ours);
    if (out.question && asked.has(fold(out.question.question))) out.drop = "asked twice";
    if (out.drop) return dropped.push({ index: i, why: out.drop, question: str(q && q.question) || null });
    asked.add(fold(out.question.question));
    questions.push(out.question);
  });
  return { found: raw.found !== false && questions.length > 0, questions, dropped };
}

// ---------- the check ----------

/** The check's prompt: every question as written, numbered from 1, each to be checked against the episode's recaps. */
function buildCheckPrompt({ showName, season, episode: n, questions, later = false, blind = null }) {
  // (The names as whoever's checking is told them: where one could be two people's, the question isn't one to keep.)
  const as = (x) => (later ? (toldOf(blind).change(x) ?? "(a name in this could be two people's)") : x);
  const listed = questions.flatMap((q, i) => [
    `${i + 1}. [Episode ${q.episode}] ${as(q.question)}`,
    `   Options: ${q.options.map(as).join(" | ")}`,
    `   Given answer: ${as(q.answer)}`,
    q.why ? `   Explanation: ${as(q.why)}` : null,
    later ? null : `   Source: ${q.source}`,
    "",
  ]);
  if (later)
    return [
      `These are trivia questions about a TV show, episodes 1 to ${n}. Someone else wrote them, from the notes below; check every one against those notes alone. Its names have been changed on purpose.`,
      "Don't search the web, and don't try to work out which show or season it is.",
      "",
      ...notesOf(blind),
      "",
      ...listed.filter((l) => l !== null),
      "For each question:",
      "- correct: true only if a note about that episode plainly states the given answer.",
      "- onlyOne: true if none of the other options could also be counted right, by the notes.",
      "- spoilerFree: true if the question, options and explanation say nothing about anything after the episode it's about.",
      "- note: when anything is false, a few words on why; else an empty string.",
      "",
      "Reply with only this JSON, in a ```json code block, and nothing after it, one entry per question in the same order:",
      '{"checks": [{"n": 1, "correct": true, "onlyOne": true, "spoilerFree": true, "note": ""}]}',
      "Plain JSON: double quotes, no comments, no trailing commas.",
    ].join("\n");
  return [
    `These are trivia questions about ${showName} season ${season}, episodes 1 to ${n}. Someone else wrote them; check every one.`,
    "Search the web: open the source given and at least one other recap of the episode each question is about.",
    "",
    ...listed.filter((l) => l !== null),
    "For each question:",
    "- correct: true only if a page you read plainly states the given answer. False if a page says something else, or you can't",
    "  find it stated anywhere.",
    "- onlyOne: true if none of the other options could also be counted right.",
    "- spoilerFree: true if the question, options and explanation say nothing about anything after the episode it's about.",
    "- note: when anything is false, a few words on why (and the right answer, if you found it); else an empty string.",
    "",
    "Reply with only this JSON, in a ```json code block, and nothing after it, one entry per question in the same order:",
    '{"checks": [{"n": 1, "correct": true, "onlyOne": true, "spoilerFree": true, "note": ""}]}',
    "Plain JSON: double quotes, no comments, no trailing commas.",
  ].join("\n");
}

/** The check's answer: one verdict per question (by `n`, from 1), or null for one it didn't check. */
function parseCheckAnswer(text, count) {
  const raw = JSON.parse(Research.extractJsonObject(String(text || "")));
  const out = Array.from({ length: count }, () => null);
  for (const c of Array.isArray(raw.checks) ? raw.checks : []) {
    const n = Number(c && c.n);
    if (!Number.isInteger(n) || n < 1 || n > count || out[n - 1]) continue;
    out[n - 1] = { correct: c.correct === true, onlyOne: c.onlyOne === true, spoilerFree: c.spoilerFree === true, note: str(c.note).slice(0, 200) || null };
  }
  return out;
}

/** Every question the first prompt wrote, live or dropped, with why: the parse's drops, then each check's verdict. */
function judged(parsed, checks) {
  const failed = (v) =>
    !v ? "not checked" : !v.correct ? "the check couldn't confirm the answer" : !v.onlyOne ? "another option could be right" : !v.spoilerFree ? "gives a later episode away" : null;
  return parsed.questions.map((q, i) => {
    const why = failed(checks[i]);
    const note = checks[i] && checks[i].note;
    return { ...q, status: why ? "dropped" : "live", note: why ? (note ? `${why}: ${note}` : why) : null };
  });
}

// ---------- the database ----------

/**
 * Everyone in the season, with the episode each left in through `n` (what the season's results say, accepted or not: it only
 * guides the wrong options), and the show's name and word for its people. `later`: a later episode's out, so whoever writes about this one isn't told which season it is, only what `blind` (blind.ts
 * blindThrough) says of it. A caller with the season's clock in hand says so itself (one with no episodes listed has only that).
 */
async function castFor(pool, seasonId, n, { blind = null, later: told = false } = {}) {
  const { rows: head } = await pool.query(
    `SELECT s.name, s.listing, s.castaway_term, ss.season_number, ss.called,
            ss.status = 'completed' AND COALESCE(ss.episode_count, 0) > $2 OR EXISTS (SELECT 1 FROM season_episodes e WHERE e.season_id = ss.id AND e.number > $2 AND e.air_at <= now())
              OR EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.episode_number > $2 AND d.status = 'accepted') AS later
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
    [seasonId, n]
  );
  if (!head[0]) throw new Error("Season not found");
  const [{ rows: cast }, at] = await Promise.all([
    pool.query(`SELECT name, goes_by AS "goesBy" FROM season_cast WHERE season_id = $1 ORDER BY ${castOrder()}`, [seasonId]),
    whoIsIn(pool, seasonId, { through: n, staged: true }),
  ]);
  if (!cast.length) throw new Error("No cast to write trivia about: pull the season's cast first");
  // (Somebody who only comes in after it is nobody's wrong option: it would say they're coming.)
  const names = cast.map((c) => c.name).filter((name) => !at.toCome(name));
  const called = calledIn(cast);
  const roster = rosterOf(names, called);
  const out = new Map();
  for (const name of at.names.filter((x) => at.gone(x))) {
    const { castaway } = StateLogic.Core.findCastawayByName(roster, name);
    if (castaway && !out.has(castaway.name)) out.set(castaway.name, at.exit(name).episode);
  }
  const term = head[0].castaway_term ? `${head[0].castaway_term.toLowerCase()}s` : "cast members";
  const later = told || head[0].later === true;
  return { later, ...(later ? { blind: blind ? await blind(seasonId, n) : null } : {}), showName: askedAs(head[0]), season: askedSeason(head[0]), term, cast: names.map((name) => ({ name, ...(called[name] ? { goesBy: called[name] } : {}), out: out.get(name) ?? null })) };
}

/**
 * Files a run's questions for the season after episode `n`, replacing any earlier batch for it; with `keep` (A13: the episode after
 * it has aired, so the batch is the key of a game's trivia round that has locked, maybe graded), adding to it instead, so that round
 * keeps its key (a game reads only what was written before its lock: src/lib/server/trivia-key.ts). Returns how many went live.
 */
async function storeTrivia(pool, seasonId, n, questions, runId, { keep = false } = {}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (!keep) await client.query("DELETE FROM trivia_questions WHERE season_id = $1 AND made_after = $2", [seasonId, n]);
    for (const q of questions) {
      await client.query(
        `INSERT INTO trivia_questions (season_id, made_after, episode, kind, question, options, answer, why, source, status, note, run_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [seasonId, n, q.episode, q.kind, q.question, JSON.stringify(q.options), q.answer, q.why, q.source, q.status, q.note, runId]
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  return questions.filter((q) => q.status === "live").length;
}

module.exports = { QUESTIONS, OPTIONS, buildTriviaPrompt, readAnswer, parseTriviaAnswer, checkQuestion, buildCheckPrompt, parseCheckAnswer, judged, castFor, storeTrivia };
