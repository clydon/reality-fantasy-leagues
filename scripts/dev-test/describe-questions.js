// Could a question or two, structured, let our own models find the game without ChatGPT? (docs/PLAN-describe-anything.md, Ideas 1
// and 2; the user, 2026-12-06: "removing the chatgpt dependency completely", with questions in "a structured multichoice or
// variable-control form"). Offline: no ChatGPT, no GPU, no database.
//
// For each blind-bank row: the two local readers' kept rankings (describe-shortlist.js's cache: our model's and the meaning
// reader's top 10, merged model first), then up to --questions questions the catalog writes, no AI: the difference between the
// leading --top candidates that splits them best, in the catalog's own words (a gallery shelf's line, a row's changes, a change's
// setting, a question game's kind of answer and when it's asked). After each answer the candidates that don't fit drop; the
// catalog's other games stand behind the readers' (so a question can reach a game both readers missed). Who answers (--person):
//   - key (the default): the person answers as their game (the bank's key) would, "Something else" when it isn't shown. A best
//     case: a real person may not know a detail they never thought about.
//   - standin: a stand-in person who has only the words. ChatGPT through the PC's bot (as describe-bank.js asks it) is handed the
//     description and every question with all its options on that page, and answers each as that person would, or "?" when the
//     words don't say ("Whatever you think is best": that question narrows nothing). --ask asks it for the rows it hasn't
//     answered (the never-trained-on rows first; --part=all for the rest), paced (--gap, default 20-45 s) and resumable, each
//     answer kept in --standin=<jsonl> (default .ui-atlas/describe-bank/standin-chatgpt.jsonl); three answers in a row from the
//     bot's fallback stop it. Without --ask it scores the rows already answered.
//
// It prints, on the descriptions the model never trained on (--split's part B and the held rows) and on every row:
//   - first right (the leading candidate is the game meant) and in a choice of --choices, after 0, 1 and 2 questions;
//   - the same by voice (plain, casual, vague, blind);
//   - "ask when they disagree": no question when both readers' first picks agree, else the questions;
//   - the questions asked most, and the games no question tells apart (a choice is their only answer);
//   - --show=<n> rows in full: the words, the readers' candidates, each question with its options and the answer;
//   - with the stand-in: each question's reliability (how often it answered, and how often its answer was the meant game's).
// Rows whose game isn't built yet (the bank's not-yet rows) are left out and counted: a local reader can't say "not yet" today.
// How an answer counts: by default it drops the games that don't fit; --soft=<w> only weighs them down by w (0.25: a quarter), so
// one loose answer can't lose the game. --skip=<dim,...> never asks those questions (a trailing * takes a prefix: ask:*).
// Measured 2026-12-06 (docs/PLAN-describe-anything.md, Ideas 2): the stand-in, --soft=0.25 and the least reliable questions
// skipped, took round 6's readers from 47% to 55% first right.
//
//   node scripts/dev-test/describe-questions.js [--tag=r6] [--split=<split.json>] [--top=4] [--questions=2] [--choices=3]
//        [--from=plain|any] [--person=key|standin [--ask] [--part=unseen|all] [--standin=<jsonl>] [--max=<n>]] [--show=<n>]
//        [--soft=<w>] [--skip=<dim,...>] [--json=<out.json>] [--prompt=<row id>: print the stand-in's ask, nothing asked]
//
// Needs describe-shortlist.js's kept rankings (.ui-atlas/describe-bank/shortlist-<tag>.jsonl) and, for the part never trained on,
// round 6's split (writer-spike/bank-pairs.js's split.json). Seconds; --ask about a minute a row (the PC's bot, signed in to
// ChatGPT, with LLM_BROWSER_API_KEY in .env.local). The stand-in only ever reads the bank's words: nothing real is sent.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const { BANK, pageFor, notYet } = require("./describe-bank-rows.js");
const { merged, readJsonl, cacheFile } = require("./describe-shortlist.js");
const C = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "index.js"));

const args = process.argv.slice(2);
const opt = (k, d) => {
  const a = args.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};
const TAG = opt("tag", "r6");
const TOP = Number(opt("top", "4"));
const QUESTIONS = Number(opt("questions", "2"));
const CHOICES = Number(opt("choices", "3"));
const SHOW = Number(opt("show", "0"));
const pad = (s, n) => String(s).padEnd(n);
const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "-");

// ---------- each game in the catalog's own words ----------

const optionLabel = (k, v) => {
  for (const o of k.options || []) {
    const [ov, ol] = Array.isArray(o) ? o : [o.id ?? o.value, o.label ?? o.name];
    if (ov === v) return ol;
  }
  return null;
};

/** A game's features: dimension -> { key, label, q }. The key is what tells games apart, the label the option's words, q the
 *  question's. Amounts (a stepper's number) are left out: they're a setting changed on the game, not which game it is. */
function featuresOf(base, pg) {
  const f = new Map();
  const cat = C.CATS.find((c) => c.id === base.cat);
  f.set("cat", { key: base.cat, label: cat ? `${cat.short}: ${cat.says}` : base.cat, q: "Which sounds most like your game?" });
  let spec = null;
  try {
    // On a span, as the gallery builds it (the season's rows read the span).
    spec = C.baseSpec(base, { from: 1, to: null }, pg);
  } catch {
    spec = null;
  }
  if (!spec) {
    try {
      spec = C.expand(base.spec);
    } catch {
      spec = null;
    }
  }
  if (!spec) return f;
  try {
    f.kind = C.kindOf(spec);
  } catch {
    f.kind = null;
  }
  for (const row of C.ROWS) {
    let st = null;
    try {
      st = C.changeStates(spec, row.id, pg);
    } catch {
      st = null;
    }
    if (!st) continue;
    const on = st.filter((c) => c.on);
    f.set(`row:${row.id}`, { key: on.map((c) => c.id).sort().join("+") || "none", label: on.map((c) => c.name).join(" · ") || "None of these", lines: on.map((c) => c.line || c.name).join("; ") || "None of these", q: `${row.name}?` });
    // Your team's and Scoring's pieces, each a yes or no in the catalog's own line ("Is this part of your game: ..."): a game
    // without the piece answers no (keyOn), so near twins (a cap, one from each tribe, reversed points) can be told apart.
    if (row.id === "play" || row.id === "scoring") for (const c of on) f.set(`chg:${c.id}`, { key: "yes", label: "Yes", q: `Is this part of your game: "${c.line || c.name}"?` });
    for (const c of on) {
      for (const k of c.controls || []) {
        if (k.kind === "stepper" || k.kind === "text" || k.value === undefined || k.value === null) continue;
        let key;
        let label;
        if (k.kind === "switch") {
          key = k.value ? "on" : "off";
          label = `${k.label}: ${k.value ? "yes" : "no"}`;
        } else if (Array.isArray(k.value)) {
          key = [...k.value].sort().join("+");
          label = k.value.map((v) => optionLabel(k, v) || String(v)).join(", ");
        } else if (typeof k.value === "object") {
          continue; // a room's whole settings: details, never which game it is
        } else {
          key = String(k.value);
          label = optionLabel(k, k.value) || String(k.value);
        }
        f.set(`ctl:${c.id}.${k.id}`, { key, label, q: `${c.name}: ${k.label}?` });
      }
    }
  }
  const asks = Array.isArray(spec.ask) ? spec.ask : [];
  const kinds = (xs) => [...new Set(xs.filter(Boolean))].sort().join("+") || "none";
  f.set("ask:answer", { key: kinds(asks.map((q) => q.answer)), label: kinds(asks.map((q) => q.answer)), q: "How does everyone answer?" });
  f.set("ask:asked", { key: kinds(asks.map((q) => q.asked || (q.closes ? "once" : "each"))), label: kinds(asks.map((q) => q.asked || (q.closes ? "once" : "each"))), q: "When does everyone guess?" });
  f.set("ask:settle", { key: kinds(asks.map((q) => q.settle && q.settle.by)), label: kinds(asks.map((q) => q.settle && q.settle.by)), q: "What settles a guess?" });
  const g = spec.get || {};
  f.set("get", { key: `${g.by || "none"}${g.own ? `/${g.own}` : ""}${g.repeat ? `/${g.repeat}` : ""}`, label: g.by || "none", q: "How does everyone get their castaways?" });
  f.set("score", { key: (spec.score && spec.score.by) || "none", label: (spec.score && spec.score.by) || "none", q: "What earns points?" });
  f.set("rank", { key: (spec.rank && spec.rank.by) || "none", label: (spec.rank && spec.rank.by) || "none", q: "How do you win?" });
  return f;
}

/** The questions a person could answer from their own idea of the game, each in plain words (--from=plain, the default): the
 *  gallery's shelves, how you win, bets, twists, who's playing, the season's shape, the settings a person would know (who scores,
 *  whether castaways are shared, how the draft runs, what earns points, what a pick means, picking again, a final), how everyone
 *  gets castaways, how a guess is answered, when, and what settles it. --from=any asks about any difference, the catalog's
 *  internal rows included: an upper bound no person could reach. */
const KINDS = {
  person: "Name someone",
  yesNo: "Yes or no",
  number: "A number",
  order: "Put them in order",
  confidence: "Rank them by how sure you are",
  overUnder: "Over or under a number",
  pairs: "Pair people up",
  split: "Split your points across them",
  ticket: "Several guesses on one ticket",
  trivia: "Answer a trivia question",
  none: "No guesses",
};
const SETTLES = { results: "Who goes home or wins", moment: "What happens in an episode", fact: "Who said a line", trivia: "The trivia answer", players: "What most of you say", none: "No guesses" };
const plainOf = (words) => (key) => [...new Set(key.split("+").filter((k) => k !== "legs").map((k) => words[k] || k))].join(" and ");
const PLAIN = {
  cat: { q: "Which sounds most like your game?" },
  "row:who": { q: "Who's playing?", lines: true },
  "row:compete": { q: "How does someone win?" },
  "row:bets": { q: "Is there betting?" },
  "row:twists": { q: "Is there a twist?" },
  "row:season": { q: "Does it change over the season?" },
  "ctl:size.plays": { q: "Who scores each week?" },
  "ctl:draft.own": { q: "Can two of you have the same castaway?" },
  "ctl:draft.order": { q: "How does everyone choose castaways?" },
  "ctl:what.by": { q: "What earns a castaway points?" },
  "ctl:pickmeans.means": { q: "What does a pick mean?" },
  "ctl:repeat.repeat": { q: "Can you pick the same castaway again?" },
  "ctl:matchups.playoffs": { q: "Is there a final at the end?" },
  get: {
    q: "How does everyone get castaways?",
    label: (key) => ({ draft: "A team, picked once", pick: "One pick each episode", card: "A card of things to spot", none: "No castaways, just guesses" })[key.split("/")[0]] || key,
  },
  "ask:answer": { q: "How does everyone answer a guess?", label: plainOf(KINDS) },
  "ask:asked": { q: "When does everyone guess?", label: (key) => ({ once: "Once, before it starts", each: "Every episode", "each+once": "Both", none: "No guesses" })[key] || key },
  "ask:settle": { q: "What settles a guess?", label: plainOf(SETTLES) },
};
const FROM = opt("from", "plain");

/** The pieces a person can say yes or no to: those some game of the same kind goes without (a cap, bounties, reversed points).
 *  A piece every game of its kind has (a draft's order, a team's size) says nothing a person would know. */
const optionalCache = new Map();
function optionalPieces(pg) {
  if (optionalCache.has(pg.__key)) return optionalCache.get(pg.__key);
  const byKind = new Map();
  for (const b of C.BASES) {
    if (notYet(b.id)) continue;
    const f = featuresOf(b, pg);
    if (!byKind.has(f.kind)) byKind.set(f.kind, []);
    byKind.get(f.kind).push(new Set([...f.keys()].filter((d) => d.startsWith("chg:"))));
  }
  const out = new Set();
  for (const sets of byKind.values()) for (const s of sets) for (const d of s) if (sets.some((t) => !t.has(d))) out.add(d);
  optionalCache.set(pg.__key, out);
  return out;
}
/** What a game without a question's piece answers: a row "None of these", a piece "no", anything else "Doesn't apply". */
const missingKey = (dim) => (dim.startsWith("chg:") ? "no" : FROM === "plain" && dim.startsWith("row:") ? "None of these" : "n/a");
const missingLabel = (dim) => (dim.startsWith("chg:") ? "No" : FROM === "plain" && dim.startsWith("row:") ? "None of these" : "Doesn't apply");

const featureCache = new Map();
function features(id, pg) {
  const k = `${id}|${pg.__key}`;
  if (!featureCache.has(k)) {
    const all = featuresOf(C.baseById(id), pg);
    if (FROM === "plain") {
      const optional = optionalPieces(pg);
      for (const d of [...all.keys()]) {
        if (d.startsWith("chg:")) {
          // Already a yes or no in the catalog's words, when a person could know it.
          if (!optional.has(d)) all.delete(d);
          continue;
        }
        const p = PLAIN[d];
        if (!p) all.delete(d);
        else {
          // A person answers only what the option says: two games whose options read the same are one answer.
          const x = all.get(d);
          const label = p.label ? p.label(x.key) : p.lines ? x.lines : x.label;
          all.set(d, { key: label, label, q: p.q });
        }
      }
    }
    featureCache.set(k, all);
  }
  return featureCache.get(k);
}
const keyOn = (id, dim, pg) => {
  const x = features(id, pg).get(dim);
  return x ? x.key : missingKey(dim);
};
/** A game's option on a question: its own words, or what a game without the piece answers (missingKey). */
const optionOn = (id, dim, pg) => {
  const x = features(id, pg).get(dim);
  if (x) return { key: x.key, label: x.label };
  return { key: missingKey(dim), label: missingLabel(dim) };
};

// ---------- the questions ----------

/** The question that splits the leading candidates best: the most information (entropy of the answer, each candidate weighted by its
 *  place), a dimension every leader has before one some lack ("n/a" is an answer a person may not know to give). */
function bestQuestion(cands, pg, asked) {
  const lead = cands.slice(0, TOP);
  if (lead.length < 2) return null;
  const w = lead.map((_, i) => 1 / (i + 1));
  const total = w.reduce((a, b) => a + b, 0);
  const dims = new Set(lead.flatMap((id) => [...features(id, pg).keys()]));
  let best = null;
  for (const d of dims) {
    if (asked.has(d) || skipDim(d)) continue;
    const parts = new Map();
    lead.forEach((id, i) => {
      const k = keyOn(id, d, pg);
      parts.set(k, (parts.get(k) || 0) + w[i]);
    });
    if (parts.size < 2) continue;
    let h = 0;
    for (const v of parts.values()) {
      const p = v / total;
      h -= p * Math.log2(p);
    }
    const missing = parts.has("n/a") ? 1 : 0;
    const score = h - 0.25 * missing;
    if (!best || score > best.score + 1e-9) best = { dim: d, score, parts };
  }
  return best;
}

/** "Nothing of the kind" said any way is one answer: a final of None and a game with no final ("Doesn't apply") mean the same to a
 *  person, as do No guesses, No bets and None of these. */
const NONE = new Set(["n/a", "None", "None of these", "No guesses", "No bets", "Doesn't apply"]);
const same = (a, b) => a === b || (NONE.has(a) && NONE.has(b));
const SOFT = Number(opt("soft", "0"));
const SKIP = (opt("skip", "") || "").split(",").filter(Boolean);
const skipDim = (dim) => SKIP.some((s) => (s.endsWith("*") ? dim.startsWith(s.slice(0, -1)) : dim === s));

/** The key's person: their game's option when it's shown, else "Something else". */
const keyPerson = (row, pg) => (dim, shown) => {
  const mine = keyOn(row.base, dim, pg);
  const seen = [...shown].find((k) => same(k, mine));
  return seen !== undefined ? seen : "something else";
};

/** One row through the readers, then up to QUESTIONS questions, each answered by `person(dim, shownKeys)`: an option's key,
 *  "something else" (every game whose option was shown) or "whatever" (narrows nothing; the question was still asked). An answer
 *  drops the games it rules out (--soft=0, the default), or with --soft=<w> only weighs them down by w: each game carries the
 *  readers' weight (1 / its place; the catalog's others 0.02) and the list is re-sorted, so one loose answer can't lose the game. */
function walk(row, ranking, pg, person = keyPerson(row, pg)) {
  const known = (id) => !!C.baseById(id) && !notYet(id);
  const readers = merged(ranking).filter(known);
  const rest = C.BASES.map((b) => b.id).filter((id) => known(id) && !readers.includes(id));
  let cands = [...readers, ...rest];
  const weight = new Map(cands.map((id, i) => [id, i < readers.length ? 1 / (i + 1) : 0.02]));
  const keep = (fits) => {
    if (!SOFT) return cands.filter(fits);
    for (const id of cands) if (!fits(id)) weight.set(id, weight.get(id) * SOFT);
    return [...cands].sort((a, b) => weight.get(b) - weight.get(a));
  };
  const steps = [{ cands: cands.slice(0, Math.max(TOP, CHOICES)) }];
  const asked = new Set();
  const qs = [];
  for (let q = 0; q < QUESTIONS; q++) {
    const best = bestQuestion(cands, pg, asked);
    if (!best) {
      steps.push({ cands: cands.slice(0, Math.max(TOP, CHOICES)) });
      continue;
    }
    asked.add(best.dim);
    const options = cands.slice(0, TOP).map((id) => ({ id, ...optionOn(id, best.dim, pg) }));
    const shown = new Set(options.map((o) => o.key));
    const answer = person(best.dim, shown);
    const x0 = cands.slice(0, TOP).map((id) => features(id, pg).get(best.dim)).find(Boolean) || features(row.base, pg).get(best.dim);
    const answerLabel = answer === "something else" ? "Something else" : answer === "whatever" ? "Whatever you think is best" : (options.find((o) => o.key === answer) || { label: answer }).label;
    qs.push({ dim: best.dim, q: x0 ? x0.q : best.dim, options, answer, answerLabel });
    if (answer === "something else") cands = keep((id) => ![...shown].some((k) => same(k, keyOn(id, best.dim, pg))));
    else if (answer !== "whatever") cands = keep((id) => same(keyOn(id, best.dim, pg), answer));
    steps.push({ cands: cands.slice(0, Math.max(TOP, CHOICES)) });
  }
  return { readers, steps, qs, agree: (ranking.modelTop || [])[0] && (ranking.modelTop || [])[0] === (ranking.meaningTop || [])[0] };
}

// ---------- the run ----------

const bank = JSON.parse(fs.readFileSync(opt("bank", BANK), "utf8"));
const ranks = new Map(readJsonl(opt("cache", cacheFile(TAG))).map((x) => [x.id, x]));
const splitFile = opt("split", path.join(process.env.HOME || process.env.USERPROFILE || "", "local-llm", "data-r6-bank", "split.json"));
const split = fs.existsSync(splitFile) ? JSON.parse(fs.readFileSync(splitFile, "utf8")) : null;
const unseenIds = split ? new Set([...split.B, ...split.held]) : new Set(bank.rows.filter((r) => r.held).map((r) => r.id));

const pages = new Map();
const pageOf = (p) => {
  const k = JSON.stringify(p);
  if (!pages.has(k)) {
    const pg = pageFor(p);
    if (pg) Object.defineProperty(pg, "__key", { value: k });
    pages.set(k, pg);
  }
  return pages.get(k);
};

const built = bank.rows.filter((r) => !notYet(r.base));
const skipped = bank.rows.length - built.length;
// ---------- the stand-in person ----------

const PERSON = opt("person", "key");
if (PERSON === "standin" && FROM !== "plain") throw new Error("--person=standin asks the plain questions only (--from=plain)");
const STANDIN = opt("standin", path.join(ROOT, ".ui-atlas", "describe-bank", "standin-chatgpt.jsonl"));

/** Every question on a page with all its options (the plain questions over every built game there), in PLAIN's order, then the
 *  pieces' yes or no. */
const pageQuestions = new Map();
function questionsOn(pg) {
  if (pageQuestions.has(pg.__key)) return pageQuestions.get(pg.__key);
  const dims = new Map();
  const built = C.BASES.filter((b) => !notYet(b.id));
  for (const b of built) {
    for (const [d, x] of features(b.id, pg)) {
      if (!dims.has(d)) dims.set(d, { dim: d, q: x.q, options: [] });
      if (!dims.get(d).options.includes(x.label)) dims.get(d).options.push(x.label);
    }
  }
  // What a game without the piece answers, when some game is without it ("No", "None of these", "Doesn't apply").
  for (const x of dims.values()) {
    const none = missingLabel(x.dim);
    if (!x.options.includes(none) && built.some((b) => !features(b.id, pg).has(x.dim))) x.options.push(none);
  }
  const order = Object.keys(PLAIN);
  const at = (d) => (order.indexOf(d) < 0 ? 999 : order.indexOf(d));
  const list = [...dims.values()].filter((x) => x.options.length > 1).sort((a, b) => at(a.dim) - at(b.dim) || a.dim.localeCompare(b.dim));
  pageQuestions.set(pg.__key, list);
  return list;
}

/** The show's nouns, roughly: the catalog's words are Survivor's. */
const nounsFor = (show) => (t) => (/survivor/i.test(show) ? t : t.replace(/Castaway/g, "Contestant").replace(/castaway/g, "contestant").replace(/tribe/g, "team"));

/** The stand-in's ask: the bank's words (never anyone's real words) and every question on the page with its options. */
function standinPrompt(row, pg) {
  const say = nounsFor(row.page.show);
  const qs = questionsOn(pg);
  const lines = [
    `Someone described a game they want to play with friends while watching ${row.page.show}. Their words:`,
    "",
    `"${row.words}"`,
    "",
    "Answer each question below as that person would, from their words only. When their words don't say or clearly imply an",
    'answer, answer ? (they would tap "Whatever you think is best"). Don\'t guess past their words.',
    "",
    "Reply with one line per question, in order: the question's number, a colon, then the number of their option, or ?. Nothing else.",
    "",
  ];
  qs.forEach((x, i) => {
    lines.push(`${i + 1}. ${say(x.q)}`);
    x.options.forEach((o, j) => lines.push(`   ${j + 1}) ${say(o)}`));
  });
  return { prompt: lines.join("\n"), questions: qs.map((x) => ({ dim: x.dim, q: x.q, options: x.options })) };
}

/** "3: 2" or "3: ?" per line, to { dim: the option's words | "?" }. */
function parseStandin(answer, questions) {
  const picks = {};
  for (const line of String(answer || "").split("\n")) {
    const m = line.match(/^\s*\**\s*(\d+)\s*[:.)-]\s*\**\s*(\?|\d+)/);
    if (!m) continue;
    const q = questions[Number(m[1]) - 1];
    if (!q) continue;
    const o = m[2] === "?" ? undefined : q.options[Number(m[2]) - 1];
    picks[q.dim] = o === undefined ? "?" : o;
  }
  return picks;
}

/** The stand-in as the person: their option when it's shown, "Something else" when it isn't, "whatever" for a ? (or a question it
 *  left out). A piece's Yes and No are its keys' yes and no. */
const standinKey = (dim, p) => (p === missingLabel(dim) ? missingKey(dim) : dim.startsWith("chg:") ? p.toLowerCase() : p);
const standinPerson = (entry) => (dim, shown) => {
  const p = entry.picks[dim];
  if (p === undefined || p === "?") return "whatever";
  const key = standinKey(dim, p);
  const seen = [...shown].find((k) => same(k, key));
  return seen !== undefined ? seen : "something else";
};

/** The PC's bot, as describe-bank.js asks it (ChatGPT; LLM_BROWSER_API_KEY from .env.local). */
async function gptAsk(prompt) {
  const t0 = Date.now();
  try {
    const res = await fetch(`${opt("bot", "http://127.0.0.1:8765")}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-API-Key": process.env.LLM_BROWSER_API_KEY || "" },
      body: JSON.stringify({ provider: "chatgpt", prompt, search: false, max_wait: 300 }),
      signal: AbortSignal.timeout(340_000),
    });
    const b = await res.json().catch(() => ({}));
    return { answer: res.ok && b.response ? b.response : null, provider: b.provider || null, detail: b.detail || (res.ok ? null : `HTTP ${res.status}`), seconds: (Date.now() - t0) / 1000 };
  } catch (e) {
    return { answer: null, provider: null, detail: e && e.message, seconds: (Date.now() - t0) / 1000 };
  }
}

/** Ask the stand-in for every row it hasn't answered: the never-trained-on rows (held first), or every row with --part=all. */
async function askStandins() {
  require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
  const done = new Set(readJsonl(STANDIN).filter((x) => x.answered).map((x) => x.id));
  const all = opt("part", "unseen") === "all";
  const rows = built.filter((r) => ranks.has(r.id) && !ranks.get(r.id).noPage && pageOf(r.page) && (all || unseenIds.has(r.id)));
  const order = [...rows.filter((r) => r.held), ...rows.filter((r) => !r.held)];
  const [gmin, gmax] = opt("gap", "20-45").split("-").map(Number);
  const max = Number(opt("max", "0")) || Infinity;
  fs.mkdirSync(path.dirname(STANDIN), { recursive: true });
  let asked = 0;
  let fellBack = 0;
  console.log(`The stand-in: ${order.filter((r) => !done.has(r.id)).length} rows to ask, ${done.size} answered (${path.relative(ROOT, STANDIN)})`);
  for (const row of order) {
    if (done.has(row.id) || asked >= max) continue;
    if (fellBack >= 3) {
      console.log("stopped: the last 3 were answered by the bot's fallback, not chatgpt; sign ChatGPT back in and run again (it resumes)");
      break;
    }
    if (asked) await new Promise((r) => setTimeout(r, 1000 * (gmin + Math.random() * Math.max(0, gmax - gmin))));
    asked++;
    const { prompt, questions } = standinPrompt(row, pageOf(row.page));
    const a = await gptAsk(prompt);
    const ours = !!a.answer && (!a.provider || a.provider === "chatgpt");
    fellBack = a.answer && !ours ? fellBack + 1 : 0;
    const picks = ours ? parseStandin(a.answer, questions) : {};
    const entry = { id: row.id, base: row.base, voice: row.voice, page: row.page.show, answered: ours && Object.keys(picks).length > 0, provider: a.provider, seconds: Math.round(a.seconds), detail: a.detail, chars: prompt.length, questions: questions.length, picks, answer: a.answer };
    fs.appendFileSync(STANDIN, JSON.stringify(entry) + "\n");
    if (entry.answered) done.add(row.id);
    const said = Object.values(picks).filter((x) => x !== "?").length;
    console.log(`${pad(done.size, 4)} ${pad(row.id, 26)} ${pad(a.provider || "-", 8)} ${pad(`${Math.round(a.seconds)}s`, 6)} said ${said} of ${questions.length}${a.detail ? `  (${String(a.detail).slice(0, 80)})` : ""}`);
  }
}

// ---------- the report ----------

function report() {
  const standins = PERSON === "standin" ? new Map(readJsonl(STANDIN).filter((x) => x.answered).map((x) => [x.id, x])) : null;
  const results = [];
  for (const row of built) {
    const ranking = ranks.get(row.id);
    const pg = pageOf(row.page);
    if (!ranking || ranking.noPage || !pg) continue;
    if (standins && !standins.has(row.id)) continue;
    results.push({ row, unseen: unseenIds.has(row.id), ...walk(row, ranking, pg, standins ? standinPerson(standins.get(row.id)) : undefined) });
  }

  console.log(`\nA question or two instead of ChatGPT: the two local readers (${TAG}), then up to ${QUESTIONS} questions the catalog writes`);
  console.log(`(${FROM === "plain" ? "in plain words only" : "about any difference, an upper bound"}), answered as`);
  console.log(standins ? `a stand-in who has only the words would (ChatGPT; ${standins.size} rows answered). Candidates weighed: the first ${TOP}. A choice shows ${CHOICES}.` : `the game meant would (a best case). Candidates weighed: the first ${TOP}. A choice shows ${CHOICES}.`);
  if (standins) {
    const qn = results.reduce((n, r) => n + r.qs.length, 0);
    const wh = results.reduce((n, r) => n + r.qs.filter((q) => q.answer === "whatever").length, 0);
    const se = results.reduce((n, r) => n + r.qs.filter((q) => q.answer === "something else").length, 0);
    console.log(`Of the ${qn} questions asked: "Whatever you think is best" ${wh}, "Something else" ${se}.`);
    // Each question, asked or not: how often the stand-in answered it, and how often its answer was the meant game's.
    const per = new Map();
    for (const row of built) {
      const e = standins.get(row.id);
      const pg = pageOf(row.page);
      if (!e || !pg) continue;
      for (const [dim, p] of Object.entries(e.picks)) {
        if (!per.has(dim)) per.set(dim, { n: 0, said: 0, agree: 0 });
        const x = per.get(dim);
        x.n++;
        if (p === "?") continue;
        x.said++;
        if (same(standinKey(dim, p), keyOn(row.base, dim, pg))) x.agree++;
      }
    }
    console.log(`\nEach question: answered (not ?), and of those, the meant game's answer:`);
    for (const [dim, x] of [...per].sort((a, b) => b[1].agree / (b[1].said || 1) - a[1].agree / (a[1].said || 1))) console.log(`  ${pad(dim, 24)}${pad(`${pct(x.said, x.n)} answered`, 16)}${pct(x.agree, x.said)} the meant game's`);
  }
  if (SOFT || SKIP.length) console.log(`\nAnswers ${SOFT ? `weigh a game that doesn't fit down by ${SOFT}` : "drop a game that doesn't fit"}${SKIP.length ? `; never asked: ${SKIP.join(", ")}` : ""}.`);
  console.log(`${results.length} rows with a built game (${skipped} not-yet rows left out: a local reader can't say "not yet" today).`);

  const firstRight = (r, s) => r.steps[s].cands[0] === r.row.base;
  const inChoice = (r, s) => r.steps[s].cands.slice(0, CHOICES).includes(r.row.base);
  const gone = (r, s) => !r.steps[s].cands.includes(r.row.base);

  for (const [label, list] of [[split ? "never trained on (part B and the held rows)" : "held rows", results.filter((r) => r.unseen)], ["every row", results]]) {
    console.log(`\n${label}: ${list.length}`);
    console.log(`${pad("", 30)}${pad("first right", 14)}${pad(`in a choice of ${CHOICES}`, 20)}`);
    for (let s = 0; s <= QUESTIONS; s++) {
      const name = s === 0 ? "the readers alone" : `after ${s} question${s > 1 ? "s" : ""}`;
      console.log(`${pad(name, 30)}${pad(pct(list.filter((r) => firstRight(r, s)).length, list.length), 14)}${pad(pct(list.filter((r) => inChoice(r, s)).length, list.length), 20)}`);
    }
    // Ask only when the readers disagree: when their first picks agree, that game, no question.
    const agreeRows = list.filter((r) => r.agree);
    const policy = (s) => list.filter((r) => (r.agree ? firstRight(r, 0) : firstRight(r, s))).length;
    console.log(`${pad("ask when they disagree", 30)}${pad(pct(policy(QUESTIONS), list.length), 14)}(they agree on ${agreeRows.length}: right ${agreeRows.filter((r) => firstRight(r, 0)).length})`);
    console.log(`\n  by voice, first right: readers alone -> after ${QUESTIONS} questions (in a choice of ${CHOICES})`);
    for (const v of ["plain", "casual", "vague", "blind"]) {
      const vs = list.filter((r) => r.row.voice === v);
      if (!vs.length) continue;
      console.log(`  ${pad(v, 8)}${pad(vs.length, 5)}${pad(pct(vs.filter((r) => firstRight(r, 0)).length, vs.length), 6)}-> ${pad(pct(vs.filter((r) => firstRight(r, QUESTIONS)).length, vs.length), 6)}(${pct(vs.filter((r) => inChoice(r, QUESTIONS)).length, vs.length)})`);
    }
  }

  // The questions asked, and what no question tells apart.
  const dimCount = new Map();
  for (const r of results) for (const q of r.qs) dimCount.set(q.dim, (dimCount.get(q.dim) || 0) + 1);
  console.log(`\nThe questions asked most:`);
  for (const [d, n] of [...dimCount].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${pad(n, 5)}${d}`);

  const twins = new Map();
  const anyPage = pageOf(bank.rows[0].page);
  for (const b of C.BASES) {
    if (notYet(b.id)) continue;
    const sig = [...features(b.id, anyPage)].filter(([d]) => d !== "cat").map(([d, x]) => `${d}=${x.key}`).sort().join(";") + `;cat=${b.cat}`;
    if (!twins.has(sig)) twins.set(sig, []);
    twins.get(sig).push(b.id);
  }
  const twinSets = [...twins.values()].filter((ids) => ids.length > 1);
  console.log(`\nGames no question here tells apart (on ${bank.rows[0].page.show}): ${twinSets.length ? twinSets.map((ids) => ids.join(" = ")).join("; ") : "none"}`);

  const missedAfter = results.filter((r) => !firstRight(r, QUESTIONS));
  const why = { gone: 0, behind: 0 };
  for (const r of missedAfter) why[gone(r, QUESTIONS) ? "gone" : "behind"]++;
  console.log(`Still not first after ${QUESTIONS}: ${missedAfter.length} (${why.behind} still a candidate, ${why.gone} answered away: a twin or a feature the readers' games share).`);

  if (SHOW) {
    console.log(`\n${SHOW} rows in full:`);
    for (const r of results.filter((x) => x.unseen).slice(0, SHOW)) {
      console.log(`\n  [${r.row.voice}] "${r.row.words.slice(0, 160)}" -> meant: ${r.row.base}`);
      console.log(`    readers: ${r.readers.slice(0, TOP).join(", ")}${r.agree ? " (they agree)" : ""}`);
      r.qs.forEach((q, i) => {
        const opts = [...new Map(q.options.map((o) => [o.key, o.label])).values()];
        console.log(`    Q${i + 1} ${q.q}  [${opts.join(" | ")}]  -> "${q.answerLabel}"  => ${r.steps[i + 1].cands.slice(0, CHOICES).join(", ")}`);
      });
    }
  }

  if (opt("json", null)) {
    fs.writeFileSync(opt("json"), JSON.stringify(results.map((r) => ({ id: r.row.id, base: r.row.base, voice: r.row.voice, unseen: r.unseen, agree: r.agree, readers: r.readers.slice(0, 10), qs: r.qs.map((q) => ({ dim: q.dim, q: q.q, answer: q.answer })), steps: r.steps.map((s) => s.cands) })), null, 1));
    console.log(`\nwrote ${opt("json")}`);
  }
}

if (opt("prompt", null)) {
  // --prompt=<row id>: the stand-in's ask for that row, printed, nothing asked.
  const row = bank.rows.find((r) => r.id === opt("prompt"));
  if (!row) throw new Error(`no bank row ${opt("prompt")}`);
  const { prompt, questions } = standinPrompt(row, pageOf(row.page));
  console.log(prompt);
  console.log(`\n(${questions.length} questions, ${prompt.length} characters)`);
} else if (args.includes("--ask")) {
  if (PERSON !== "standin") throw new Error("--ask asks the stand-in: add --person=standin");
  askStandins()
    .then(report)
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
} else report();
