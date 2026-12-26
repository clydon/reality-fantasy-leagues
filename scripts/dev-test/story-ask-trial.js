// Dev-only: can somebody's own ChatGPT settle a story's questions? (the user, 2026-12-26: "make sure the DIY gpt can answer these questions and settle the games")
//
//   node scripts/dev-test/story-ask-trial.js [--only=scrubs-306,st-104] [--runs=1] [--at-once=2] [--by=codex|site] [--log=<file>] [--words=<file>] [--show]
//
// It asks for real: tests/fixtures/story-asks.json's questions, written as they'd be before the episode, in the app's own way (codes, one link home: src/lib/game/formats/answer-codes.js
// makeClaims), on a ChatGPT account signed in on this PC (never the site's paid keys), and marks every answer against what's so.
//
//   --by       ChatGPT's own website (the default), or codex, which costs an allowance the live site needs: read ask-chatgpt.js first
//   --words    a JS file exporting (ask) => the question's text, to try other words against these
//   --show     prints the question and asks nothing
//   --again    a --log's replies marked again, after a change to how they're read or to what's so: asks nothing
//
// Prints each ask: whether the link came whole, how long it took, and each question right, WRONG or couldn't tell; then the totals by kind of question.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { makeClaims } = require("../../src/lib/game/formats/answer-codes.js");
const { addressIn, by } = require("./ask-chatgpt.js");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const RUNS = Number(opt("runs", 1));
const AT_ONCE = Number(opt("at-once", 1));
const ORIGIN = "https://www.gameyourshow.com";
const ask = by(opt("by", "site"));
const { episodes } = JSON.parse(fs.readFileSync(path.join(__dirname, "../../tests/fixtures/story-asks.json"), "utf8"));

/** The question, as it's drafted for the app: what each letter means is most of it. */
function words({ show, season, episode, book, guesses }) {
  const found = book.anchors.find((a) => a.who !== null);
  const none = book.anchors.find((a) => a.who === null);
  const address = (a) => `${ORIGIN}/?r=${book.run}-${a.code}`;
  const [a, b] = book.questions;
  return [
    `Search the web for ${show} season ${season}, episode ${episode}, and settle what some friends asked and guessed about it before they watched.`,
    "",
    "RULES, in order of importance:",
    "1. SEARCH. Do not answer from memory. Every answer must come from a page about this exact episode that you read in this conversation: its page on the show's own wiki, a recap, a transcript.",
    "2. y = it happened, and a page says so. n = it didn't, and you can say what happened INSTEAD; or it's so big that every full recap would have it, and you read two that don't. u = you can't tell. A thing no page mentions is u, not n: recaps leave things out.",
    `3. ONLY episode ${episode}. Pages often cover several episodes, or the book: something from any other one is not an answer, and telling the friends about it would spoil it for them.`,
    "4. Never guess. u is a good answer: the friends watched it, and they settle those themselves.",
    ...(guesses ? ["5. For the ones marked GUESS, p = part of what they said happened and part didn't."] : []),
    "",
    "Then reply with ONLY these two lines and nothing else:",
    `Checked Episode ${episode}.`,
    "## [Tap here to send the answers back to Game Your Show](THE ADDRESS)",
    "",
    "THE ADDRESS is made in three steps:",
    `1. Copy this exactly: ${address(found)}`,
    `2. Straight after it write &a= and then your answers with commas between and no spaces, each code followed by its letter, every code once. For example: &a=${a.code}y,${b.code}n`,
    `3. Straight after that write &w= and, for each one you answered y, n or p, its code, an underscore, and what happened in eight words or fewer. An underscore for each space, a full stop between one and the next, and only letters and digits otherwise. For example: &w=${a.code}_he_says_it_at_breakfast.${b.code}_nobody_leaves_the_house`,
    "",
    `If you can't find a page about this exact episode, the two lines are: "I couldn't find Episode ${episode} yet." and "## [Tap here to go back](${address(none)})".`,
    "",
    "What to settle:",
    ...book.questions.map((q) => `${q.code} = ${q.text}`),
  ].join("\n");
}
const write = opt("words") ? require(path.resolve(opt("words"))) : words;

/** The address read back: each code's letter, and its few words. */
function read(book, said) {
  const link = addressIn(said, book.run);
  if (!link) return null;
  const flat = link.replace(/\\/g, "").replace(/\s+/g, "");
  // (Two in twelve leave out the "EP_".)
  const a = (/[&?]a=([^&]*)/.exec(flat)?.[1] ?? "").replace(/^EP_/i, "");
  const w = /[&?]w=([^&)]*)/.exec(flat)?.[1] ?? "";
  const letters = new Map(a.split(",").map((x) => [x.slice(0, 2).toUpperCase(), x.slice(2, 3).toLowerCase()]));
  const why = new Map(decodeURIComponent(w.replace(/%(?![0-9A-Fa-f]{2})/g, "")).split(".").map((x) => [x.slice(0, 2).toUpperCase(), x.slice(3).replace(/_/g, " ")]));
  return { whole: !/\s/.test(link), length: link.length, letters, why };
}

// (Each episode is two asks of eight, "a" and "b": --only takes an episode or one of them.)
const only = opt("only", "").split(",").filter(Boolean);
const asks = episodes
  .flatMap((e) => e.sets.map((set, i) => ({ ...e, set, of: e.id, id: `${e.id}${"ab"[i]}` })))
  .filter((e) => !only.length || only.includes(e.of) || only.includes(e.id))
  .flatMap((e) => Array.from({ length: RUNS }, (_, run) => ({ ...e, id: `${e.id}${RUNS > 1 ? `#${run + 1}` : ""}` })));

const saved = opt("again") ? fs.readFileSync(opt("again"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((j) => !/^NO ANSWER/.test(j.said)) : null;
if (saved) asks.splice(0, asks.length, ...saved.map((j) => ({ ...episodes.find((e) => j.id.startsWith(e.id)), id: j.id, saved: j, set: episodes.find((e) => j.id.startsWith(e.id)).sets["ab".indexOf(j.id.replace(/#.*/, "").slice(-1))] })));

(async () => {
  const all = [];
  let next = 0;
  const one = async () => {
    while (next < asks.length) {
      const e = asks[next++];
      const claims = [...e.set.asks.map((x, i) => ({ id: `q${i}`, text: x.q })), ...e.set.guesses.map((x, i) => ({ id: `g${i}`, text: `GUESS: ${x.q}` }))];
      const book = e.saved?.book ?? makeClaims({ claims });
      const prompt = write({ ...e, book, guesses: e.set.guesses.length > 0 });
      if (process.argv.includes("--show")) return console.log(prompt);
      const t = Date.now();
      const said = e.saved?.said ?? (await ask(prompt));
      const got = read(book, said);
      if (opt("log") && !e.saved) fs.appendFileSync(opt("log"), JSON.stringify({ id: e.id, said, book, ms: Date.now() - t }) + "\n");
      const lines = [];
      for (const q of book.questions) {
        const truth = q.key[0] === "q" ? e.set.asks[q.key.slice(1)] : { ...e.set.guesses[q.key.slice(1)], kind: "guess" };
        const letter = got?.letters.get(q.code) ?? "-";
        const so = truth.is === null ? "u" : truth.is === true ? "y" : truth.is === false ? "n" : truth.is;
        const mark = letter === so ? (so === "u" ? "left to them, rightly" : "right") : letter === "u" ? "couldn't tell" : letter === "-" ? "MISSING" : so === "u" ? "said it knows" : (letter === "p" || so === "p") ? "near" : "WRONG";
        all.push({ kind: truth.kind, mark });
        lines.push(`   ${mark.padEnd(22)} ${letter} (${so})  ${truth.kind.padEnd(6)} ${truth.q}${got?.why.get(q.code) ? `  [${got.why.get(q.code)}]` : ""}`);
      }
      console.log(`${e.id}: ${got ? `${got.whole ? "whole" : "BROKEN"}, ${got.length} long` : `NO LINK: ${said.slice(0, 200)}`}, ${Math.round((e.saved?.ms ?? Date.now() - t) / 1000)} s\n${lines.join("\n")}`);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, one));
  const kinds = [...new Set(all.map((x) => x.kind))];
  for (const k of kinds) {
    const mine = all.filter((x) => x.kind === k);
    const n = new Map();
    for (const x of mine) n.set(x.mark, (n.get(x.mark) ?? 0) + 1);
    console.log(`${k.padEnd(7)} ${mine.length}: ${[...n].sort((a, b) => b[1] - a[1]).map(([m, c]) => `${c} ${m}`).join(", ")}`);
  }
})();
