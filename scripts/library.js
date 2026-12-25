/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Making a season's file for the show library, on our side (docs/IMPORT-A-SHOW.md is the guide: read that to make one; docs/PLAN-show-library.md).
// Each command runs the app's own code on a local database inside a transaction that's taken back: nothing's written there but by `put`, and
// nothing outside is asked but TVmaze and TMDB by `start` and `check`. Our bot and the site's AI keys are never asked: the readers are you.
//
//   node scripts/library.js start --tv=2950 --season=17 [--called="New Blood"]   what the listings know of it, in a folder of its own; what to do next
//   node scripts/library.js ask <name> [rules|scores|cast|episodes|recaps]   the next questions, in <folder>/ask/, as the app would ask our bot
//   node scripts/library.js take <name> rules|scores|recaps <answer.json>   an answer into the file, read as the app reads it
//   node scripts/library.js take <name> cast <a.json> <b.json>  two readers' casts, only what both found kept
//   node scripts/library.js take <name> cast <a.json> <b.json> --again   the same, for a season whose people on the site are wrong: they come out for
//                                                              these, while nobody has used the season (a show of teams that came in as people)
//   node scripts/library.js take <name> cast listing                  a scripted show's characters, as the TV listings have them
//   node scripts/library.js read <name>                        the readers' answers in <folder>/answers/<a|b|c>/e01.json held together: what a
//                                                              third reader is to be asked (<folder>/ask/third.txt), else the episodes go in
//   node scripts/library.js check <name>                       everything missing or odd, before anyone sees it (exits 1 if it can't go in)
//   node scripts/library.js try <name> [--go]                  what an import would add here; --go puts it in this local database
//   node scripts/library.js set <name> [--called="5"] [--show="Love Island USA"]   what its network calls the season; what people call the show
//   node scripts/library.js art <name>                         every wide picture of the show; then set <name> --backdrop=<one of them>
//   node scripts/library.js survivor <n|AU14>                a back season of Survivor whole, by program and with no reader (docs/PLAN-back-seasons.md);
//                                                              what no source could say, by moment
//   node scripts/library.js challenge <n|AS5|USA2|WC>          a back season of The Challenge as far as its two wikis go (docs/SURVEY-challenge.md): who's in it,
//                                                              its results where a rulebook can say how it's played, else what happened in facts.json
//   node scripts/library.js list                               every file, and how far it is
//   node scripts/library.js front                              what the front page is made from (docs/FRONT-SHOWS.md): <library>/front/seasons.json, each
//                                                              season's dates by its own episodes, and casts.json, who's in it with a photo each
//
// Files live in ~/.gys/library (LIBRARY_DIR), never in this repo, which is public: a season's results are spoilers. That folder is a git of its
// own. The database is --db=<name> on AUTH_DATABASE_URL's server, else that one; a local one only, best a restored copy of production (so a
// show the site has already is asked about the way the site plays it).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });

const arg = (k, d = null) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const words = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const [cmd, name, ...rest] = words;

const url = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("A local database only");
if (arg("db")) url.pathname = `/${arg("db")}`;
process.env.AUTH_DATABASE_URL = url.toString();
// Nothing here may reach a person, our bot or a paid key.
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY", "VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]) process.env[k] = "";

const DIR = process.env.LIBRARY_DIR || path.join(os.homedir(), ".gys", "library");
const dirOf = (n) => path.join(DIR, n);
const fileOf = (n) => path.join(dirOf(n), "season.json");
const load = (n) => {
  if (!n || !fs.existsSync(fileOf(n))) throw new Error(`No ${n || "name"} in ${DIR}: see \`list\``);
  return JSON.parse(fs.readFileSync(fileOf(n), "utf8"));
};
const names = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((x) => fs.existsSync(fileOf(x))) : []);
const save = (n, f) => {
  fs.mkdirSync(dirOf(n), { recursive: true });
  fs.writeFileSync(fileOf(n), JSON.stringify(f, null, 1));
};
const write = (n, file, text) => {
  const p = path.join(dirOf(n), "ask", file);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
  return p;
};
/** A chat's JSON, fenced or with words round it. */
const json = (p) => {
  const t = fs.readFileSync(p, "utf8").replace(/^﻿/, "");
  return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
};
const about = (n) => `${Math.max(1, Math.round(n.length / 4000))}k tokens`;

function server() {
  // The app's server code, outside the app: after() runs at once, and its log lines stay out of what's said here.
  if (!process.argv.includes("--log")) console.log = ((log) => (...a) => (/^\[(research|show-art|embeddings|bot)/.test(String(a[0])) ? undefined : log(...a)))(console.log);
  return require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "dev-test", "next-after-stub.js") } });
}
const make = () => server()(path.join(ROOT, "src/lib/server/library/make.ts"));
const season = () => server()(path.join(ROOT, "src/lib/game/season-file.ts"));

function answersOf(n) {
  const out = new Map();
  const bad = [];
  for (const by of ["a", "b", "c"]) {
    const d = path.join(dirOf(n), "answers", by);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).filter((x) => /^e\d+\.json$/.test(x))) {
      const ep = Number(f.slice(1, -5));
      try {
        const a = json(path.join(d, f));
        if (a.episode != null && a.episode !== ep) bad.push(`${by}/${f} says it's Episode ${a.episode}`);
        out.set(ep, { ...(out.get(ep) || {}), [by]: a });
      } catch (e) {
        bad.push(`${by}/${f} isn't JSON (${e.message})`);
      }
    }
  }
  return { out, bad };
}

function thirdQuestion(f, open) {
  const show = (v) => (v == null ? "nothing" : typeof v === "string" ? v : JSON.stringify(v));
  const eps = [...new Set(open.map((o) => o.n))];
  return [
    `Two people each looked up ${f.show.tv.name}, season ${f.season.tv.number}, on their own, and don't agree on the things below. Search the web and settle each. They aren't told apart, and neither is the likelier one.`,
    "",
    "- Read at least two pages about each episode concerned: recaps, the show's own site, the season's Wikipedia page or fan wiki.",
    "- Answer only what's asked. If you can't establish it, say \"unknown\": that's a good answer, and it's then left out as not known.",
    "- A field that's a name, a number or words: give the value itself, or null if there's none.",
    "- Nothing else goes in the file: no notes, no field that isn't listed below.",
    "",
    `One JSON file an episode, at answers/c/e<NN>.json:`,
    '{ "episode": 3, "people": { "Full Name": { "<field>": "yes|no|unknown or the value", "sources": ["https://..."] } }, "top": { "<field>": ... }, "sources": ["every page you read"] }',
    "",
    ...eps.flatMap((n) => {
      const e = f.season.episodes.find((x) => x.number === n);
      return [`Episode ${n}${e?.name ? ` "${e.name}"` : ""}, aired ${e?.airdate}`, ...open.filter((o) => o.n === n).map((o) => `  - ${o.who ?? "(top)"} · ${o.field}: one says ${show(o.a)}, the other ${show(o.b)}  [decides: ${o.decides.join("; ")}]`), ""];
    }),
  ].join("\n");
}

const slug = (s) => s.toLowerCase().replace(/['’]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);

const commands = {
  async start() {
    const f = await make().begin(Number(arg("tv")), arg("season") ? Number(arg("season")) : null);
    let n = `${slug(f.show.tv.name)}-${f.season.tv.number}`;
    // Another country's show of the same name (The Traitors): its country goes in.
    if (fs.existsSync(fileOf(n)) && load(n).show.tv.id !== f.show.tv.id) n = `${slug(f.show.tv.name)}-${((f.show.tv.network ?? f.show.tv.webChannel)?.country?.code ?? "x").toLowerCase()}-${f.season.tv.number}`;
    if (fs.existsSync(fileOf(n)) && !process.argv.includes("--again")) throw new Error(`${n} is there already (--again starts it over)`);
    if (arg("called")) f.season.called = arg("called");
    save(n, f);
    if (!fs.existsSync(path.join(DIR, ".git"))) execFileSync("git", ["init", "-q"], { cwd: DIR });
    const art = { ...f.show.art, season: f.season.art };
    console.log(`${n}: ${f.season.episodes.filter((e) => e.number).length} episodes listed; art: ${Object.keys(art).filter((k) => art[k]).join(", ") || "none"}; TMDB ${f.show.tmdb ?? "not found"}`);
    console.log(`Next: node scripts/library.js ask ${n}`);
  },

  async ask() {
    const f = load(name);
    const q = await make().questions(f, rest);
    console.log(`${q.label}: ${q.status}`);
    for (const a of q.ask) console.log(`  ${a.name}: ${write(name, `${a.name}.txt`, a.text)} (${about(a.text)})`);
    if (f.rules && !f.cast && make().isScripted(f)) console.log(`  cast: node scripts/library.js take ${name} cast listing (its characters, as the TV listings have them)`);
    if (!q.ask.length) console.log(`  Nothing to ask. node scripts/library.js check ${name}`);
  },

  async take() {
    const f = load(name);
    const [what, from, other] = rest;
    let a = what === "cast" && from === "listing" ? null : json(from);
    if (what === "rules" && f.scores) {
      f.scores = null;
      console.log("  What scores was worked out from the old rules, so it's asked again");
    }
    if (what === "rules" || what === "scores") f[what] = { answer: a, ...(what === "rules" ? { sources: a.sources ?? [] } : {}) };
    else if (what === "cast" && !a) {
      const answer = await make().listedCast(f);
      if (!answer.length) throw new Error("Nobody's credited in this season yet: leave the cast out, and add \"Who's in it isn't listed yet\" to `unknown`");
      f.cast = { from: "listing", answer, credits: [] };
      console.log(`  ${answer.length} characters, by this season's credits: ${answer.map((c) => c.name).join(", ")}`);
    } else if (what === "cast") {
      // Two readers' casts, held together: the same people, and nothing else kept that only one of them found.
      if (!other) throw new Error("A cast takes two readers' answers: take <name> cast a.json b.json");
      const two = season().castOfTwo(a, json(other));
      if (two.apart.length) throw new Error(`The two casts aren't the same people: ${two.apart.join(", ")}. Settle who's in it, and take it again`);
      for (const b of two.named) console.log(`  one person: ${b}`);
      if (two.blank.length) console.log(`  left blank: ${two.blank.join("; ")}`);
      if (two.one.length) console.log(`  only one of them found it, and it's kept: ${two.one.join("; ")}`);
      a = two.cast;
      // A cast is shown in this order, and one copied off a results table is the order they went out in.
      if (make().airedIn(f).length) {
        a.castaways.sort((x, y) => x.name.localeCompare(y.name));
        console.log("  in order of name: the season's begun, and any other order could say who went when");
      }
      f.cast = { from: "chat", answer: a, credits: await make().creditsOf(f), ...(process.argv.includes("--again") ? { again: true } : {}) };
    } else if (what === "recaps") {
      const seen = new Map(f.episodes.map((e) => [e.n, e]));
      for (const e of a.episodes ?? []) seen.set(e.number, { ...(seen.get(e.number) ?? { n: e.number, readers: [] }), recap: { headline: e.headline || null, summary: e.summary } });
      f.episodes = [...seen.values()].sort((x, y) => x.n - y.n);
    } else throw new Error("take rules, scores, cast or recaps");
    // Read as the app reads it, before it's kept.
    if (what !== "recaps") await make().questions(f, []);
    save(name, f);
    console.log(`${what} is in. Next: node scripts/library.js ask ${name}`);
  },

  /** A back season of Survivor from its own sources (scripts/survivor-season.js). Again as often as you like: what a reader found (answers/gaps.json) stays. */
  async survivor() {
    const [, au, digits] = /^(AU)?(\d+)$/.exec(name ?? "") ?? [];
    const n = Number(digits);
    if (!n) throw new Error("Which season: survivor 48, or survivor AU14 (Australian Survivor, by the listings' number)");
    const show = require("./survivor-season.js").SHOWS[au ? "australian-survivor" : "survivor"];
    const key = `${slug(show.name)}-${n}`;
    const M = make();
    if (!fs.existsSync(fileOf(key)) || process.argv.includes("--again")) save(key, { ...(await M.begin(show.tv, n)), ...(fs.existsSync(fileOf(key)) ? { season: { ...(await M.begin(show.tv, n)).season, art: load(key).season.art } } : {}) });
    if (arg("called")) save(key, ((x) => ((x.season.called = arg("called")), x))(load(key)));
    const { matchCredit } = server()(path.join(ROOT, "src/lib/game/show-art.ts"));
    const gapsAt = path.join(dirOf(key), "answers", "gaps.json");
    const out = await require("./survivor-season.js").build(load(key), n, {
      make: M,
      show,
      photo: (who, credits) => matchCredit(who, credits)?.photo ?? null,
      gaps: fs.existsSync(gapsAt) ? json(gapsAt) : null,
    });
    fs.mkdirSync(path.join(dirOf(key), "answers"), { recursive: true });
    fs.writeFileSync(path.join(dirOf(key), "answers", "how.json"), JSON.stringify({ shape: out.shape, how: out.how }));
    const f = out.file;
    // Hints for a person reviewing one answer: a tie voted on twice has more votes than voters, and somebody swapped and voted out the same night is on no
    // tribe at its end. Said once, in counts; anything else is wrong. Never by name: what's printed may be read by somebody who hasn't watched.
    const hint = /votes? counted against people|'s Tribal but was still on/;
    const wrong = [...new Set(out.read.problems.filter((p) => !hint.test(p)).map((p) => p.replace(/, reader [ab]/, "")))];
    const kinds = {};
    for (const p of wrong) for (const k of [p.replace(/^(Episode \d+): .*?: /, "$1: ")]) kinds[k] = (kinds[k] ?? 0) + 1;
    for (const [k, v] of Object.entries(kinds)) console.log(`  ! ${k}${v > 1 ? ` (${v} of them)` : ""}`);
    for (const o of out.read.open) console.log(`  ! Episode ${o.n}: ${o.field} still open`);
    const tally = {};
    for (const h of out.how) tally[h.how] = (tally[h.how] ?? 0) + 1;
    console.log(`${show.name} ${n}: ${f.cast.answer.castaways.length} people, ${f.cast.answer.castaways.filter((c) => c.photoUrl).length} with a photo; ${f.episodes.length} episodes; ${out.read.results.reduce((m, x) => m + x.agreed, 0)} results`);
    console.log(`  answers: ${Object.entries(tally).map(([k, v]) => `${v} ${k}`).join(", ")}`);
    if (out.shape.comesBack && !out.shape.sprung && !f.season.rules.blocks.twists.some((t) => t.type === "comeback")) console.log(`  ${out.shape.comesBack} came back into the game: held until the app can say that (docs/SHOW-GAPS.md, row 1)`);
    // What nobody could say, counted by question: a line each, and never a no.
    const blank = {};
    for (const h of out.how) if (["none", "split"].includes(h.how)) (blank[h.key] ??= new Set()).add(h.n);
    f.unknown = [...f.unknown.filter((u) => !/^(Not known|Episode)/.test(u)), ...Object.entries(blank).map(([k, eps]) => `Not known: ${k}, in ${eps.size} episode${eps.size === 1 ? "" : "s"}`)];
    // Write-ups the reader made in the same go.
    const told = fs.existsSync(gapsAt) ? json(gapsAt) : null;
    for (const w of told?.episodes ?? []) {
      const e = f.episodes.find((x) => x.n === w.number);
      if (e && w.summary) e.recap = { headline: w.headline && w.headline.length <= 45 ? w.headline : null, summary: w.summary };
    }
    // A clip show has nothing of its own to write up.
    if (told) for (const e of f.episodes) if (!e.recap && out.season.nights.find((x) => x.n === e.n)?.kind === "recap") e.recap = { headline: null, summary: "A clip show of the season so far. Nobody went home." };
    save(key, f);
    if (!told) {
      const { ask } = await M.questions(f, ["recaps"]);
      console.log(`  to one reader: ${write(key, "gaps.txt", require("./survivor-season.js").gapsQuestion(f, out.how, ask[0]?.text ?? "", show))}, its answer to ${gapsAt}`);
    }
    if (wrong.length || out.read.open.length) process.exitCode = 1;
  },

  /**
   * A back season of The Challenge as far as its wikis go (scripts/challenge-season.js): its cast, its episodes, and what happened beside the file, in
   * facts.json; and its rules and results where it's played one way all season. Counts only, never a name with what happened to them.
   */
  async challenge() {
    const C = require("./challenge-season.js");
    const [tv, n] = C.listed(name);
    const M = make();
    const key = { 2100: "the-challenge", 54162: "the-challenge-all-stars", 60545: "the-challenge-usa", 67255: "the-challenge-world-championship" }[tv] + `-${n}`;
    if (!fs.existsSync(fileOf(key)) || process.argv.includes("--again")) save(key, await M.begin(tv, n));
    const { matchCredit } = server()(path.join(ROOT, "src/lib/game/show-art.ts"));
    const exitsAt = path.join(dirOf(key), "answers", "exits.json");
    const out = await C.build(load(key), name, { make: M, photo: (who, credits) => matchCredit(who, credits)?.photo ?? null, exits: fs.existsSync(exitsAt) ? json(exitsAt) : {} });
    const cast = out.file.cast.answer.castaways;
    const eps = out.file.season.episodes.filter((e) => e.number).length;
    out.file.unknown = [...out.file.unknown.filter((u) => !/^(Its rules|Whether they're|Not known)/.test(u)), ...(out.made ? [] : ["Its rules and results: what happened is read (facts.json) and waits for the rulebook to say how it's played"])];
    const gapsAt = path.join(dirOf(key), "answers", "gaps.json");
    const told = fs.existsSync(gapsAt) ? json(gapsAt) : null;
    for (const w of told?.episodes ?? []) {
      const e = out.file.episodes.find((x) => x.n === w.number);
      if (e && w.summary) e.recap = { headline: w.headline && w.headline.length <= 45 ? w.headline : null, summary: w.summary };
    }
    // One the reader found nothing about: its own results, in plain words.
    if (told && out.made) for (const e of out.file.episodes) e.recap ??= C.plainWriteUp(out.file, e.n, out.made.nights.nights.find((x) => x.n === e.n)?.kind);
    const sexless = cast.filter((c) => !c.properties.gender).length;
    if (sexless) out.file.unknown.push(`Whether they're a man or a woman, for ${sexless}: no page lists them by it`);
    save(key, out.file);
    fs.mkdirSync(path.join(dirOf(key), "answers"), { recursive: true });
    fs.writeFileSync(path.join(dirOf(key), "facts.json"), JSON.stringify(out.facts, null, 1));
    console.log(`${key}: ${cast.length} people, ${cast.filter((c) => c.photoUrl).length} with a photo; ${eps} episodes listed, ${out.read.last} on the charts; ${out.facts.facts.length} things that happened`);
    console.log(`  both pages: ${out.facts.how.agreed} the same, ${out.facts.how.lone} on one only, ${out.facts.how.split} that differ; the week by week guide: ${out.guide.same} the same, ${out.guide.differ.length} it says another way`);
    const kinds = {};
    for (const x of out.facts.odd) kinds[x.what] = (kinds[x.what] ?? 0) + 1;
    for (const [k, v] of Object.entries(kinds)) console.log(`  ! ${k} (${v})`);
    if (out.made) {
      const r = out.made.read;
      console.log(`  its own rules, and ${r.results.reduce((m, x) => m + x.agreed, 0)} results over ${r.results.length} episodes${r.open.length ? `; ${r.open.length} still open` : ""}`);
      for (const [p, v] of Object.entries(r.problems.reduce((m, p) => ({ ...m, [p.replace(/, reader [ab]/, "").replace(/^(Episode \d+): .*?: /, "$1: ")]: 1 }), {}))) if (v) console.log(`  ! ${p}`);
      if (!told) {
        const { ask } = await M.questions(out.file, ["recaps"]);
        console.log(`  to one reader: ${write(key, "gaps.txt", C.writeUpsQuestion(out.file, ask[0]?.text ?? ""))}, its answer to ${gapsAt}`);
      }
    }
  },

  async read() {
    const f = load(name);
    const { out, bad } = answersOf(name);
    const r = await make().readAnswers(f, out);
    for (const p of [...bad, ...r.problems]) console.log(`  ! ${p}`);
    for (const x of r.results) console.log(`  Episode ${x.n}: ${Object.entries(x.by).map(([k, v]) => `${k} ${v}`).join(", ")}; ${x.agreed} agreed`);
    if (r.small) console.log(`  ${r.small} small things only one of them noticed, left as not known (the couch says those)`);
    if (r.open.length) {
      console.log(`${r.open.length} to settle, over ${new Set(r.open.map((o) => o.n)).size} episodes: ${write(name, "third.txt", thirdQuestion(f, r.open))}`);
      return;
    }
    if (bad.length || r.problems.some((p) => /has to be settled|hasn't answered|nobody has answered|third reader says|can't be read/.test(p))) return void (process.exitCode = 1);
    r.file.unknown = [...f.unknown.filter((u) => !/^Episode \d+: /.test(u)), ...r.dropped];
    // As an import reads it: three answers can still split two ways and one.
    const { problems } = await server()(path.join(ROOT, "src/lib/server/library/import.ts")).importSeason(r.file, { go: false });
    if (problems.length) {
      for (const p of problems) console.log(`  ! ${p}`);
      console.log("Not in the file yet: send each back to the reader whose own answers don't hold together, and read again");
      return void (process.exitCode = 1);
    }
    save(name, r.file);
    console.log(`In the file${r.dropped.length ? `; not known: ${r.dropped.join("; ")}` : ""}`);
  },

  async check() {
    const f = load(name);
    const S = season();
    const out = S.fileProblems(f);
    // A file that only gives a season its name, for one the site has already (this fall's Traitors, "New Blood").
    const nameOnly = !!f.season.called && !f.rules && !f.scores && !f.cast && !f.episodes.length;
    const warn = [];
    const M = make();
    const aired = M.airedIn(f);
    const lack = (what, ns) => ns.length && out.push(`${what}: Episode ${ns.join(", ")}`);
    // Ready to play is a depth of its own: nothing of what's aired is in it, and our bot looks that up once somebody follows it.
    if (nameOnly) warn.push(`Only its name: "${f.season.called}"`);
    else if (aired.length && !f.episodes.length) warn.push(`Ready to play, not whole: ${aired.length} aired ${aired.length === 1 ? "episode isn't" : "episodes aren't"} in it`);
    else {
      // One that's aired since the file was made is our bot's, once somebody follows the season; a hole before the last one here is ours.
      const last = Math.max(...f.episodes.map((e) => e.n));
      const since = aired.filter((n) => n > last);
      if (since.length) warn.push(`Aired since it was made, and not in it: Episode ${since.join(", ")}. Our bot looks them up once somebody follows it`);
      const ours = aired.filter((n) => n <= last);
      if (f.cast) lack("Nobody's looked up", ours.filter((n) => !f.episodes.find((e) => e.n === n)?.readers.length));
      lack("No write-up", ours.filter((n) => !f.episodes.find((e) => e.n === n)?.recap));
    }
    if (!nameOnly && !f.cast && !f.unknown.some((u) => /cast|who's in it/i.test(u))) out.push("Nobody's in it, and `unknown` doesn't say why");
    // The listing as it is today: an episode moved, or added since.
    const now = await M.begin(f.show.tv.id, f.season.tv.number);
    for (const e of now.season.episodes.filter((x) => x.number)) {
      const was = f.season.episodes.find((x) => x.number === e.number);
      if (!was && f.season.leftOut?.includes(e.number)) continue;
      if (!was) out.push(`TVmaze has Episode ${e.number} (${e.airdate}) and the file doesn't: start it again, or add it`);
      else if (was.airdate !== e.airdate) out.push(`Episode ${e.number} airs ${e.airdate} on TVmaze, ${was.airdate} in the file`);
    }
    if (f.cast && f.cast.from === "chat") {
      const people = f.cast.answer.castaways;
      const key = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z ]/g, "").trim();
      const credited = f.cast.credits.map((c) => c.names.map(key));
      if (credited.length) {
        const not = people.filter((p) => !credited.some((ns) => ns.some((n) => n === key(p.name) || n.split(" ")[0] === key(p.name).split(" ")[0])));
        if (not.length) warn.push(`Not in the listings' credits: ${not.map((p) => p.name).join(", ")}`);
      } else warn.push("The listings credit nobody in it, so its cast isn't held against anything");
      const nophoto = people.filter((p) => !p.photoUrl).length;
      // Every face or none: a page with some of them says who mattered.
      if (nophoto) (nophoto < people.length ? out : warn).push(`${nophoto} of ${people.length} have no photo${nophoto < people.length ? ", and the rest do: find them, or take them all out" : ""}`);
    }
    if (!f.show.art.poster) warn.push("No poster");
    if (!f.show.art.backdrop) warn.push("No wide picture");
    if (!out.length) {
      const I = server()(path.join(ROOT, "src/lib/server/library/import.ts"));
      const r = await I.importSeason(f, { go: false });
      out.push(...r.problems);
      for (const a of r.adds) console.log(`  + ${a}`);
      for (const a of r.leaves) console.log(`  = ${a}`);
      for (const d of r.differs) console.log(`  ≠ ${d.line}`);
    }
    for (const u of f.unknown) console.log(`  ? ${u}`);
    // Made by program, and somebody comes back in it: not till its rules can say so (docs/SHOW-GAPS.md, row 1).
    const howAt = path.join(dirOf(name), "answers", "how.json");
    const back = fs.existsSync(howAt) ? (JSON.parse(fs.readFileSync(howAt, "utf8")).shape?.comesBack ?? 0) : 0;
    if (back && ![f.season.rules?.blocks, ...(f.season.rules?.later ?? []).map((l) => l.blocks)].some((b) => (b?.twists ?? []).some((t) => t.type === "comeback"))) out.push(`${back} come back into the game, and its rules don't say how`);
    // Everybody leaves once or is there at the end, and somebody wins: what no reader notices.
    const itself = require("./season-whole.js").heldAgainstItself(f);
    out.push(...itself.wrong);
    warn.push(...itself.odd);
    for (const w of warn) console.log(`  ~ ${w}`);
    for (const p of out) console.log(`  ! ${p}`);
    console.log(out.length ? `${name} can't go in yet` : `${name} can go in (${Math.round(fs.statSync(fileOf(name)).size / 1024)} KB)`);
    if (out.length) process.exitCode = 1;
  },

  async try() {
    const I = server()(path.join(ROOT, "src/lib/server/library/import.ts"));
    const t = Date.now();
    const r = await I.importSeason(load(name), { go: process.argv.includes("--go") });
    console.log(JSON.stringify({ ...r, seconds: (Date.now() - t) / 1000 }, null, 1));
    if (r.problems.length) process.exitCode = 1;
  },

  async set() {
    const f = load(name);
    if (arg("called") != null) f.season.called = arg("called") || null;
    if (arg("show")) f.show.tv.name = arg("show");
    if (arg("backdrop") != null) {
      if (arg("backdrop") && !/^https:\/\/image\.tmdb\.org\//.test(arg("backdrop"))) throw new Error("--backdrop is one of `art`'s addresses, or nothing at all");
      f.show.art.backdrop = arg("backdrop") || null;
    }
    save(name, f);
    console.log(season().fileLabel(f));
  },

  async art() {
    for (const u of await make().pictures(load(name))) console.log(u);
  },

  async front() {
    const S = season();
    const L = server()(path.join(ROOT, "src/lib/game/listing.ts"));
    const N = require("../src/lib/game/season-name.js");
    const [seasons, casts] = [[], {}];
    for (const n of names()) {
      const f = load(n);
      const { tv, episodes } = f.season;
      const span = L.seasonSpan(tv, episodes);
      const dates = L.episodesOf(episodes).length ? episodes.filter((e) => e.number && (!e.type || e.type === "regular") && e.airdate).map((e) => e.airdate).sort() : [];
      const over = L.seasonStatus({ ...span, lastAt: tv.episodeOrder && dates.length >= tv.episodeOrder ? dates.at(-1) : null }) === "completed";
      const named = { seasonNumber: tv.number, seasonCalled: f.season.called ?? null };
      seasons.push({ name: f.show.tv.name, tvmazeId: f.show.tv.id, season: tv.number, said: N.seasonWord(named), label: S.fileLabel(f), start: span.premiereDate, ...(over ? { end: dates.at(-1) ?? span.endDate } : { dates }), poster: f.season.art ?? f.show.art.poster, backdrop: f.show.art.backdrop });
      const people = f.cast ? (f.cast.from === "chat" ? f.cast.answer.castaways : f.cast.answer) : [];
      // Names and faces only: never how any of them did.
      if (people.length) casts[`${f.show.tv.id}-${tv.number}`] = people.filter((c) => c.photoUrl).map((c) => ({ name: c.name, photo_url: c.photoUrl, from: c.photoFrom ?? null }));
    }
    const to = path.join(DIR, "front");
    fs.mkdirSync(to, { recursive: true });
    fs.writeFileSync(path.join(to, "seasons.json"), JSON.stringify(seasons, null, 1));
    fs.writeFileSync(path.join(to, "casts.json"), JSON.stringify(casts, null, 1));
    for (const x of seasons) console.log(`${x.label}: ${x.end ? `over ${x.end}` : x.start ? `${x.start > new Date().toISOString().slice(0, 10) ? "from" : "on since"} ${x.start}` : "no date yet"}; ${casts[`${x.tvmazeId}-${x.season}`]?.length ?? 0} photos`);
    console.log(to);
  },

  async list() {
    const S = season();
    for (const n of names()) {
      const f = load(n);
      const eps = f.episodes.filter((e) => e.readers.length).length;
      console.log(`${n}: ${S.fileLabel(f)}, made ${f.made}; ${[f.rules && "rules", f.scores && "scores", f.cast && "cast", eps && `${eps} episodes`].filter(Boolean).join(", ") || "just begun"}`);
    }
  },
};

if (!commands[cmd]) {
  console.log(fs.readFileSync(__filename, "utf8").split("\n").filter((l) => l.startsWith("//")).slice(0, 16).map((l) => l.slice(3)).join("\n"));
  process.exit(cmd ? 1 : 0);
}
commands[cmd]().catch((e) => {
  console.error(process.argv.includes("--log") ? e : e.message);
  process.exitCode = 1;
});
