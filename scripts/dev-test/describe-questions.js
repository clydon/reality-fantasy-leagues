// Could a question or two, structured, let our own models find the game without ChatGPT? (docs/PLAN-describe-anything.md, Ideas 1
// and 2; the user, 2026-12-06: "removing the chatgpt dependency completely", with questions in "a structured multichoice or
// variable-control form"). Offline: no ChatGPT, no GPU, no database.
//
// For each blind-bank row: the two local readers' kept rankings (describe-shortlist.js's cache: our model's and the meaning
// reader's top 10, merged model first), then up to --questions questions the catalog writes, no AI: the difference between the
// leading --top candidates that splits them best, in the catalog's own words (a gallery shelf's line, a row's changes, a change's
// setting, a question game's kind of answer and when it's asked). The person answers as their game (the bank's key) would. That's a
// best case: a real person may tap "Whatever you think is best" or answer loosely. After each answer the candidates that don't fit
// drop; the catalog's other games stand behind the readers' (so a question can reach a game both readers missed).
//
// It prints, on the descriptions the model never trained on (--split's part B and the held rows) and on every row:
//   - first right (the leading candidate is the game meant) and in a choice of --choices, after 0, 1 and 2 questions;
//   - the same by voice (plain, casual, vague, blind);
//   - "ask when they disagree": no question when both readers' first picks agree, else the questions;
//   - the questions asked most, and the games no question tells apart (a choice is their only answer);
//   - --show=<n> rows in full: the words, the readers' candidates, each question with its options and the answer.
// Rows whose game isn't built yet (the bank's not-yet rows) are left out and counted: a local reader can't say "not yet" today.
//
//   node scripts/dev-test/describe-questions.js [--tag=r6] [--split=<split.json>] [--top=4] [--questions=2] [--choices=3]
//        [--from=plain|any] [--show=<n>] [--json=<out.json>]
//
// Needs describe-shortlist.js's kept rankings (.ui-atlas/describe-bank/shortlist-<tag>.jsonl) and, for the part never trained on,
// round 6's split (writer-spike/bank-pairs.js's split.json). Seconds.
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
    spec = C.baseSpec(base, null, pg);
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
  for (const row of C.ROWS) {
    let st = null;
    try {
      st = C.changeStates(spec, row.id, pg);
    } catch {
      st = null;
    }
    if (!st) continue;
    const on = st.filter((c) => c.on);
    f.set(`row:${row.id}`, { key: on.map((c) => c.id).sort().join("+") || "none", label: on.map((c) => c.name).join(" · ") || "None of these", q: `${row.name}?` });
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
const KINDS = { person: "Name someone", yesNo: "Yes or no", number: "A number", order: "Put them in order", pair: "Name a pair", text: "In their own words", none: "No guesses" };
const plainKinds = (key) => key.split("+").map((k) => KINDS[k] || k).join(" and ");
const PLAIN = {
  cat: { q: "Which sounds most like your game?" },
  "row:who": { q: "Who's playing?" },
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
  "ask:answer": { q: "How does everyone answer a guess?", label: plainKinds },
  "ask:asked": { q: "When does everyone guess?", label: (key) => ({ once: "Once, before it starts", each: "Every episode", "each+once": "Both", none: "No guesses" })[key] || key },
  "ask:settle": { q: "What settles a guess?", label: (key) => ({ results: "Who goes home or wins", moment: "What happens in an episode", "moment+results": "Both", none: "No guesses" })[key] || key },
};
const FROM = opt("from", "plain");

const featureCache = new Map();
function features(id, pg) {
  const k = `${id}|${pg.__key}`;
  if (!featureCache.has(k)) {
    const all = featuresOf(C.baseById(id), pg);
    if (FROM === "plain") {
      for (const d of [...all.keys()]) {
        if (d.startsWith("chg:")) continue; // already a yes or no in the catalog's words
        const p = PLAIN[d];
        if (!p) all.delete(d);
        else {
          // A person answers only what the option says: two games whose options read the same are one answer.
          const x = all.get(d);
          const label = p.label ? p.label(x.key) : x.label;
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
  return x ? x.key : dim.startsWith("chg:") ? "no" : "n/a";
};
/** A game's option on a question: its own words, "No" for a piece it hasn't, else "Doesn't apply". */
const optionOn = (id, dim, pg) => {
  const x = features(id, pg).get(dim);
  if (x) return { key: x.key, label: x.label };
  return dim.startsWith("chg:") ? { key: "no", label: "No" } : { key: "n/a", label: "Doesn't apply" };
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
    if (asked.has(d)) continue;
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

/** One row through the readers, then up to QUESTIONS questions answered as the row's game would. */
function walk(row, ranking, pg) {
  const known = (id) => !!C.baseById(id) && !notYet(id);
  const readers = merged(ranking).filter(known);
  const rest = C.BASES.map((b) => b.id).filter((id) => known(id) && !readers.includes(id));
  let cands = [...readers, ...rest];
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
    // The person picks their game's option when it's shown; else "Something else", which drops every game whose option was shown.
    const mine = keyOn(row.base, best.dim, pg);
    const answer = shown.has(mine) ? mine : "something else";
    const x0 = cands.slice(0, TOP).map((id) => features(id, pg).get(best.dim)).find(Boolean) || features(row.base, pg).get(best.dim);
    qs.push({ dim: best.dim, q: x0 ? x0.q : best.dim, options, answer, answerLabel: answer === "something else" ? "Something else" : optionOn(row.base, best.dim, pg).label });
    cands = answer === "something else" ? cands.filter((id) => !shown.has(keyOn(id, best.dim, pg))) : cands.filter((id) => keyOn(id, best.dim, pg) === answer);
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
const results = [];
for (const row of built) {
  const ranking = ranks.get(row.id);
  const pg = pageOf(row.page);
  if (!ranking || ranking.noPage || !pg) continue;
  results.push({ row, unseen: unseenIds.has(row.id), ...walk(row, ranking, pg) });
}

console.log(`\nA question or two instead of ChatGPT: the two local readers (${TAG}), then up to ${QUESTIONS} questions the catalog writes`);
console.log(`(${FROM === "plain" ? "in plain words only" : "about any difference, an upper bound"}), answered as`);
console.log(`the game meant would (a best case). Candidates weighed: the first ${TOP}. A choice shows ${CHOICES}.`);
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
const same = [...twins.values()].filter((ids) => ids.length > 1);
console.log(`\nGames no question here tells apart (on ${bank.rows[0].page.show}): ${same.length ? same.map((ids) => ids.join(" = ")).join("; ") : "none"}`);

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
