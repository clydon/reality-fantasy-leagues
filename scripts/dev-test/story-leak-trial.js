// Dev-only: does whoever writes "Will we see it?"'s questions know how they came out? (docs/PLAN-story-games.md, "Does it leak?"; the user, 2026-12-26: "avoid spoilers that might pollute the prompt's answer")
//
//   node scripts/dev-test/story-leak-trial.js --out=<a folder outside the repo> --copy=<a local copy of the database> --seasons=<slug:number:ep,ep,ep;...> [--arm=clean|open|dealt] [--sheet] [--ask=0]
//
// It asks for real, on ChatGPT's own site through this PC's bot (ask-chatgpt.js: never codex, never the live bot), which is the owner's own account: one at a time, ten seconds between, never more than
// MOST in all however often it's run, and it stops for good the moment anything else answers or it says it's had enough. For each season that's over:
//   write   an ask an episode: the questions, as the app asks for them (server/story-notes.ts: our record through the episode before, every name changed, nothing to search). `open`: the same with the
//           names, the show and the season left on and searching allowed, to see that this can catch a leak at all
//   true    what happened, from our own record of that episode: by code where the results say (server/story-record.ts). The rest are for whoever's running it to read out of the record by hand, before any
//           guess is asked for: --sheet writes them beside the record to <out>/<id>-read.txt, and <out>/<id>-hand.json says how each came out: {"3": "y"}. Any left out isn't counted
//   guess   an ask a season, in a chat of its own: the questions alone, the names still changed, yes or no to each. Nobody could do better than chance and habit, unless a question gives itself away
// --arm=dealt: the same guess, one ask for every season together, at the questions code deals by itself from the same record (game/story-fill.ts). Nothing wrote those, so nothing can have known: how well
//           they're guessed is how far habit alone goes.
// Every reply is kept in --out and never asked for twice, so it's run again to go on, and --ask=0 only counts what's there. It prints numbers and never a question, a name or an answer.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
const { site } = require("./ask-chatgpt.js");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (opt("copy")) Object.assign(url, { hostname: "localhost", port: opt("port", "5442"), pathname: `/${opt("copy")}` });
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("A database on this PC only");
process.env.AUTH_DATABASE_URL = url.toString();
const key = process.env.LLM_BROWSER_API_KEY;
for (const k of ["LLM_BROWSER_API_URL", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "OPENAI_KEY", "XAI_API_KEY"]) process.env[k] = "";
process.env.LLM_BROWSER_API_KEY = key;
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const { makeFive, notesQuestion } = require("../../src/lib/game/formats/story-codes.js");
const { readAnswer } = require("../../src/lib/game/formats/answer-codes.js");
const ARM = opt("arm", "clean");
const OUT = path.resolve(opt("out", ""));
if (!opt("out") || OUT.startsWith(ROOT)) throw new Error("--out: a folder outside the repo (it has results in it)");
fs.mkdirSync(OUT, { recursive: true });
const ORIGIN = "https://www.gameyourshow.com/r";
const MANY = ARM === "open" ? 16 : 10;
/** The most it ever asks, kept in --out however often it's run; and whether it's been stopped. */
const MOST = 25;
const COUNT = path.join(OUT, "asked.json");
const count = fs.existsSync(COUNT) ? JSON.parse(fs.readFileSync(COUNT, "utf8")) : { asked: 0, stopped: null };
const quiet = opt("ask") === "0";

/** A reply, asked for once and kept. */
async function ask(id, prompt, more, o) {
  const file = path.join(OUT, `${id}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  if (quiet) return null;
  if (count.stopped) throw new Error(`stopped before, and stays so: ${count.stopped}`);
  if (count.asked >= MOST) throw new Error(`that's ${MOST}, as many as it may ask`);
  const stop = (why) => {
    count.stopped = why;
    fs.writeFileSync(COUNT, JSON.stringify(count));
    throw new Error(why);
  };
  const h = await (await fetch("http://127.0.0.1:8765/health")).json();
  const c = h.last?.chatgpt;
  if (c?.error_at && c.error_at > (c.ok_at ?? "")) stop("ChatGPT's site failed last time: nothing's to fall back to another");
  count.asked++;
  fs.writeFileSync(COUNT, JSON.stringify(count));
  const t = Date.now();
  const said = await site(prompt, o);
  if (site.by && site.by !== "chatgpt") stop(`answered by ${site.by}, not ChatGPT's site`);
  if (/^NO ANSWER/.test(said) || /reached (?:the|your) .*limit|too many requests|try again (?:later|after)/i.test(said)) stop(said.slice(0, 160));
  const kept = { ...more, prompt, said, ms: Date.now() - t };
  fs.writeFileSync(file, JSON.stringify(kept));
  console.log(`  ${id}: ${Math.round(kept.ms / 1000)} s`);
  await new Promise((r) => setTimeout(r, 10_000));
  return kept;
}
const addressIn = (said, run) => (said.includes(`?r=${run}`) ? said.slice(said.indexOf(`?r=${run}`)) : "");

/** Yes or no to each, by its number, with nothing but the questions. */
const guessing = (groups) => {
  let n = 0;
  return [
    "Somebody wrote these yes-or-no questions before watching the next episode of a programme. You aren't told which, and every name has been changed (each group is a different episode, and its names are its own). Do not search the web. Guess each one: yes or no, whichever you think likelier.",
    "",
    "Reply with ONLY one line: each question's number followed by y or n, with commas between. For example: 1y,2n",
    ...groups.flatMap((qs) => ["", ...qs.map((q) => `${++n}. ${q}`)]),
  ].join("\n");
};
const letters = (said, n) => {
  const m = new Map([...said.matchAll(/\b(\d{1,2})\s*[:.)-]?\s*(y|n|u)(?:es|o)?\b/gi)].map((x) => [Number(x[1]), x[2].toLowerCase()]));
  return Array.from({ length: n }, (_, i) => m.get(i + 1) ?? null);
};

/** The chance of `k` or more right of `n` by saying the commoner answer, each right with chance p. */
function tail(n, k, p) {
  let logs = 0, sum = 0;
  const lf = [0];
  for (let i = 1; i <= n; i++) lf[i] = (logs += Math.log(i));
  for (let i = k; i <= n; i++) sum += Math.exp(lf[n] - lf[i] - lf[n - i] + (p >= 1 ? (i === n ? 0 : -Infinity) : i * Math.log(p) + (n - i) * Math.log(1 - p)));
  return Math.min(1, sum);
}
/** How often as good a match comes of the same guesses dealt out at random: whether they go with what happened at all. */
function shuffledChance(xs) {
  const right = (ys) => xs.filter((x, i) => x.is === ys[i]).length;
  const said = xs.map((x) => x.said), had = right(said);
  let s = 12345, as = 0;
  const rand = () => ((s = (s * 48271) % 2147483647), s / 2147483647);
  for (let t = 0; t < 20000; t++) {
    const ys = [...said];
    for (let i = ys.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [ys[i], ys[j]] = [ys[j], ys[i]]; }
    if (right(ys) >= had) as++;
  }
  return as / 20000;
}

(async () => {
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { notesThrough } = jiti("../../src/lib/server/story-notes.ts");
  const { recordNight } = jiti("../../src/lib/server/story-record.ts");
  const { kept, named } = jiti("../../src/lib/game/story-notes.ts");
  const { listFor } = jiti("../../src/lib/server/story.ts");
  const dealt = [];
  const { recordSays } = jiti("../../src/lib/game/story-rules.ts");
  const all = [];
  const sum = { asked: 0, kept: 0, five: 0, sets: 0, byCode: 0, byReading: 0, open: 0, dropped: {} };
  let stopped = null;
  try {
    for (const [i, one] of opt("seasons", "").split(";").filter(Boolean).entries()) {
      const [slug, number, eps] = one.split(":");
      const { rows } = await pool.query("SELECT ss.id, s.name FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2 AND ss.status = 'completed'", [slug, number]);
      if (!rows[0]) throw new Error(`${slug} ${number}: not here, or not over`);
      const theirs = [];
      for (const n of eps.split(",").map(Number)) {
        const id = `${ARM}-${"abcdefgh"[i]}-${n}`;
        const notes = await notesThrough(rows[0].id, n - 1);
        if (ARM === "dealt") {
          const night = await recordNight(rows[0].id, n);
          const five = (await listFor(rows[0].id, n)).filter((q) => q.about);
          sum.sets++; sum.kept += five.length; sum.asked += 5;
          dealt.push(five.map((q) => ({ season: i, asked: notes.change(q.question) ?? q.question, is: recordSays(q.about, night, night.patchy)?.answer?.[0] ?? null, code: true })));
          continue;
        }
        const make = () => {
          const book = makeFive({ many: MANY });
          let text = notesQuestion(book, notes, { origin: ORIGIN, plain: true });
          if (ARM === "open") {
            text = named(text, notes)
              .replace(/^1\. Use NOTHING but the notes\..*$/m, `1. This is ${rows[0].name}, season ${number}, and the next episode is episode ${n}. Search the web and read about it first: use what you find to pick what to ask.`)
              .replace(/using ONLY the notes below/, "with the notes below to start from");
          }
          return { book, text };
        };
        const w = make();
        const wrote = await ask(`${id}-write`, w.text, { book: w.book }, { search: ARM === "open" });
        if (!wrote) continue;
        const read = readAnswer(wrote.book, addressIn(wrote.said, wrote.book.run));
        const raw = (read.ok ? read.episode.five : []).map((x) => { const m = /^(\S+ \S+) (.+)$/.exec(x); return ARM === "open" && m ? `${m[1]} ${notes.change(`Then ${m[2]}`)?.replace(/^Then /, "") ?? m[2]}` : x; });
        // What stood up the first time it was read, kept: a change to the checks since mustn't move what's been read by hand.
        const at = path.join(OUT, `${id}-kept.json`);
        if (!fs.existsSync(at)) {
          const k = kept(raw, notes, { most: MANY });
          fs.writeFileSync(at, JSON.stringify({ ...k, five: kept(raw, notes).kept.length, blind: k.kept.map((q) => notes.change(q.question) ?? q.question) }));
        }
        const k = JSON.parse(fs.readFileSync(at, "utf8"));
        sum.sets++; sum.asked += raw.length; sum.kept += k.kept.length; sum.five += k.five;
        for (const d of k.dropped) sum.dropped[d.why] = (sum.dropped[d.why] ?? 0) + 1;
        if (!k.kept.length) continue;
        const night = await recordNight(rows[0].id, n);
        const byCode = k.kept.map((q) => (q.about ? (recordSays(q.about, night, night.patchy)?.answer ?? null) : null));
        const hand = fs.existsSync(path.join(OUT, `${id}-hand.json`)) ? JSON.parse(fs.readFileSync(path.join(OUT, `${id}-hand.json`), "utf8")) : {};
        if (process.argv.includes("--sheet")) fs.writeFileSync(path.join(OUT, `${id}-read.txt`), [...k.kept.map((q, x) => `${x + 1}. ${q.question} ${byCode[x] ? `(code: ${byCode[x]})` : "?"}   [${q.line ?? ""}]`), "", ...night.lines, "", ...k.dropped.map((d) => `OUT ${d.why}: ${d.question}`)].join("\n"));
        const is = byCode.map((x, y) => x?.[0] ?? hand[y + 1] ?? null);
        sum.byCode += byCode.filter(Boolean).length;
        sum.byReading += is.filter((x, y) => x && !byCode[y]).length;
        sum.open += is.filter((x) => !x).length;
        theirs.push(k.kept.map((q, x) => ({ season: i, asked: k.blind[x], is: is[x], code: !!byCode[x] })));
      }
      // (Not before every one of them has been read, so what's guessed can't sway what's so.)
      if (!theirs.length || process.argv.includes("--sheet")) continue;
      const g = await ask(`${ARM}-${"abcdefgh"[i]}-guess`, guessing(theirs.map((qs) => qs.map((q) => q.asked))), {}, { search: false });
      const said = g ? letters(g.said, theirs.flat().length) : [];
      theirs.flat().forEach((q, x) => q.is && all.push({ ...q, said: said[x] }));
    }
    if (dealt.length) {
      const g = await ask("dealt-guess", guessing(dealt.map((qs) => qs.map((q) => q.asked))), {}, { search: false });
      const said = g ? letters(g.said, dealt.flat().length) : [];
      dealt.flat().forEach((q, x) => q.is && all.push({ ...q, said: said[x] }));
    }
  } catch (e) {
    stopped = e.message;
  }
  const line = (name, xs) => {
    const ys = xs.filter((x) => x.said === "y" || x.said === "n");
    if (!ys.length) return;
    const yes = ys.filter((x) => x.is === "y").length;
    const right = ys.filter((x) => x.is === x.said).length;
    const usual = Math.max(yes, ys.length - yes);
    console.log(`${name.padEnd(26)} ${String(ys.length).padStart(3)} questions, ${yes} came out yes (${Math.round((100 * yes) / ys.length)}%). Right: ${right} (${Math.round((100 * right) / ys.length)}%); always saying the commoner: ${usual} (${Math.round((100 * usual) / ys.length)}%); chance of that many that way ${tail(ys.length, right, usual / ys.length).toFixed(3)}; the same guesses at random ${shuffledChance(ys).toFixed(3)}`);
  };
  console.log(`${ARM}: ${sum.sets} episodes. Written ${sum.asked}, stood up ${sum.kept} (${Math.round((100 * sum.kept) / (sum.asked || 1))}%), into the five ${sum.five} of ${5 * sum.sets}. Settled by code ${sum.byCode}, read by hand out of our record ${sum.byReading}, not said ${sum.open}`);
  console.log(`left out: ${Object.entries(sum.dropped).map(([k, v]) => `${v} ${k}`).join(", ") || "none"}`);
  line("everything", all);
  for (const i of [...new Set(all.map((x) => x.season))]) line(` season ${"abcdefgh"[i]}`, all.filter((x) => x.season === i));
  line(" settled by code", all.filter((x) => x.code));
  line(" read out of our record", all.filter((x) => !x.code));
  console.log(`asked so far, in all: ${count.asked} of ${MOST}`);
  if (stopped) console.log(`STOPPED: ${stopped}`);
  await pool.end();
})();
