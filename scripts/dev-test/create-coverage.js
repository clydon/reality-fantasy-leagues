// Create a game's coverage (docs/design-round/create-a-game-parts.md, round 24b): every way the engine lets a game be made, and the
// part of the create design that shows it. The catalog's own lists are read from the code (start-gallery: BASES, CHANGES,
// QUESTION_KINDS, QUESTION_CONTROLS; sports.json's bases), never typed here, so a base, a change or a question kind added to the
// engine fails --check until it's given a part. Each part names the frame of the mock that draws it
// (.impeccable/mocks/create-a-game/index.html, window.FRAMES), and the check fails when that frame is missing from the mock.
// Every control is declared drawn (its picture changes with the value) or said (the summary says it), round 24c.
// It also re-proves the gaps (what the engine allows that Start a game doesn't offer today) from the code itself: a flag held
// off, a question field with no control, a value gallery-coverage.js finds no home for.
//
//   node scripts/dev-test/create-coverage.js            write docs/design-round/create-a-game-coverage.md
//   node scripts/dev-test/create-coverage.js --check    exit 1 when anything the engine offers has no part, or its frame is gone
//
// Reusable: when the design is built, point MOCK at the built screens' check ids instead of the mock's frames. Pure reads.
const fs = require("fs");
const path = require("path");
const G = require("../../src/lib/game/start-gallery/index.js");
const SPORTS = require("../../src/lib/game/start-gallery/sports.json");

const args = process.argv.slice(2);
const CHECK = args.includes("--check");
const ROOT = path.join(__dirname, "..", "..");
const MOCK = path.join(ROOT, ".impeccable/mocks/create-a-game/index.html");
const OUT = path.join(ROOT, "docs/design-round/create-a-game-coverage.md");

// ---------- the parts (create-a-game-parts.md), each with the frame that draws it ----------
const PART = {
  menu: ["The menu: say it, chips, squares, Your own last", "a-menu"],
  own: ["The game's own numbers", "d-fantasy"],
  way: ["How you get them", "d-draftway"],
  pay: ["How you get them › Pay for them (a points balance for buying)", "d-draftway-bids"],
  market: ["Salary cap and Buy and sell", "d-cap"],
  have: ["How you get them › Who you can have", "d-draftway"],
  pick: ["A pick's own: what a pick is, picking again", "d-pool"],
  questions: ["The questions: each a sentence with slots", "a-ou"],
  add: ["Add a question: your words first, kinds drawn", "a-add"],
  ownq: ["Your own question", "a-own"],
  card: ["Who writes them: a new card, a host", "d-qtwists"],
  answers: ["How answers score", "d-qtwists"],
  bingo: ["Bingo's card", "d-bingo"],
  scoring: ["Scoring: the show's points yours to change, ways to score", "d-scoring"],
  win: ["How you win (drawn)", "d-win"],
  standing: ["How you win › Last one standing", "d-win-standing"],
  knock: ["How you win › Knockouts", "d-win-knock"],
  h2h: ["How you win › Head to head", "d-win-h2h"],
  cats: ["Sports › How you win: categories, roto", "e-cats"],
  bets: ["Bets: a points balance, ways to bet", "d-bank"],
  twists: ["Twists", "d-traitors"],
  who: ["Who's playing", "d-who-teams"],
  season: ["Over the season (the season strip)", "d-stages"],
  minis: ["Over the season › mini-games", "d-stages-minis"],
  more: ["More rules › The details", "d-more"],
  coming: ["A coming square: dashed, with why", "d-coming"],
  stats: ["Sports › Points for each stat", "e-stats"],
  week: ["Sports › A week's picks", "e-week"],
  sportq: ["Sports › A player's line", "b-player"],
  sportown: ["Sports › Your own question", "b-own"],
  sportmenu: ["Sports › The menu on a matchup", "b-menu"],
  season2: ["Sports › The season chip", "b-menu-season"],
  live: ["Watch along › Make a game", "c-menu"],
};

// Each catalog change's part: by its row, then the exceptions.
const ROW_PART = { who: "who", compete: "win", bets: "bets", scoring: "scoring", twists: "twists", season: "season", details: "more" };
const CHANGE_PART = {
  size: "own", draft: "way", cap: "pay", market: "market", spread: "have", slots: "have", keepers: "have", replacements: "have", pool: "have",
  pickmeans: "pick", repeat: "pick", second: "pick", addq: "add", card: "card",
  standing: "standing", knockouts: "knock", matchups: "h2h", categories: "cats", roto: "cats", streak: "pick",
  host: "card", majority: "answers", beatbot: "answers", early: "answers",
  minis: "minis", nobets: "more",
};
const changePart = (c) => CHANGE_PART[c.id] || ROW_PART[c.row] || null;

// Each show base's first setup part: by its kind, then the exceptions.
const KIND_PART = { draft: "own", pick: "pick", questions: "questions", card: "bingo", stages: "season" };
const BASE_PART = {
  overunder: "questions", sheet: "card", seasonpred: "questions", calls: "card", most: "questions", bootorder: "questions", pairs: "questions", split: "questions", quote: "questions", seal: "questions", confidence: "questions",
  bank: "bets", props: "bets", parlay: "bets", pot: "bets", double: "bets", jackpot: "bets",
  cap: "market", market: "market", auction: "pay", guillotine: "knock", lives: "standing", h2h: "h2h", race: "win", coop: "win", teams: "who", h2hpicks: "h2h",
  traitors: "twists", bounty: "scoring", twist: "twists", host: "card", majority: "answers", beatbot: "answers", solo: "who",
  minis: "minis", halves: "season", redraft: "season", twoshows: "season", bingotrivia: "minis", trivia: "card", hat: "way", spread: "have", reverse: "scoring", onemoment: "scoring", keeper: "have",
  livecalls: "live", twovone: "coming", vsbot: "coming",
};
// Each sports base's part: by its category, then the exceptions.
const SPORT_CAT = { fantasy: "stats", pools: "week", predict: "sportq", bets: "sportmenu", versus: "h2h" };
const SPORT_PART = { "sp-cats": "cats", "sp-roto": "cats", "sp-pickem-team": "sportmenu", "sp-squares": "sportmenu", "sp-bracket": "season2", "ev-season": "stats", "sp-live": "live", "sp-weeks": "win" };

// The questions' own rows: today's controls, and the design's new ones (create-a-game-journey.md).
const Q_PART = { asked: "questions", closes: "questions", points: "questions", pick: "questions", from: "questions", each: "questions", fallback: "questions", over: "questions", moment: "questions", about: "questions", line: "questions" };
const Q_NEW = [["moment", "What's counted (with Something else: your words)"], ["about", "About whom"], ["line", "The line, with its last five drawn"], ["words", "Your own question's words and answer kind"]];

// ---------- read the mock and the code ----------
const mock = fs.existsSync(MOCK) ? fs.readFileSync(MOCK, "utf8") : "";
const FRAMES = new Set([...mock.matchAll(/\{ id: "([a-z0-9-]+)"/g)].map((m) => m[1]));
const flags = fs.readFileSync(path.join(ROOT, "src/new/couch/gallery-bold/flags.ts"), "utf8");
const flagOn = (name) => new RegExp(`${name}\\s*=\\s*true`).test(flags);
const covDoc = path.join(ROOT, "docs/design-round/wizard-r2-coverage.md");
const noHome = fs.existsSync(covDoc) ? [...new Set([...fs.readFileSync(covDoc, "utf8").matchAll(/\(([a-zA-Z.]+=[a-zA-Z]+): no home\)/g)].map((m) => m[1]))] : [];
const showCalls = fs.readFileSync(path.join(ROOT, "src/new/show/show-calls.tsx"), "utf8");
const qControls = new Set(G.QUESTION_CONTROLS.map((k) => k.id));

const problems = [];
const frameOf = (p) => (PART[p] ? PART[p][1] : null);
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|");
function row(what, partId, extra = "") {
  if (!partId || !PART[partId]) {
    problems.push(`${what}: no part in the create design`);
    return `| ${cell(what)} | **no part** | | ${extra} |`;
  }
  const f = frameOf(partId);
  if (!FRAMES.has(f)) problems.push(`${what}: its frame ${f} isn't in the mock`);
  return `| ${cell(what)} | ${PART[partId][0]} | ${f}${FRAMES.has(f) ? "" : " (missing)"} | ${extra} |`;
}

// ---------- the gaps, proven from the code ----------
const GAPS = [
  ["A question's thing counted, about whom, its line and its words", !qControls.has("line") && !qControls.has("moment"), "QUESTION_CONTROLS has no line or moment", "a-ou, a-ou-what, a-ou-ownwords, a-own"],
  ["Your own moments when making a game", !flagOn("OWN_MOMENTS"), fs.existsSync(path.join(ROOT, "src/lib/server/own-moments.ts")) ? "flags.ts OWN_MOMENTS is off: Start takes a show's own moments (own-moments.ts, onto the couch's copy); its row is B2's, a sport's draft by stats has none yet (BACKLOG 431)" : "flags.ts OWN_MOMENTS is off (plan step E8)", "a-fantasy-scoring, d-scoring, d-bingo, e-stats"],
  ["A season's suggested moments", !flagOn("SUGGESTED_MOMENTS"), fs.existsSync(path.join(ROOT, "src/lib/server/suggested-moments.ts")) ? "flags.ts SUGGESTED_MOMENTS is off: Setup rates them and Start's read offers them (suggested-moments.ts); the desk's Setup row and Start a game's offer are screens to come (BACKLOG 432)" : "flags.ts SUGGESTED_MOMENTS is off (plan step E5)", "a-menu's Try examples; d-bingo's squares"],
  ["A moment's points while making a game", !G.CHANGES.find((c) => c.id === "shows")?.controls?.length, "The show's points has no controls (only the maker's Scoring page after start)", "d-scoring"],
  ["Sports: points for each stat", noHome.includes("score.by=stats"), "gallery-coverage: score.by=stats has no home", "e-stats"],
  ["Sports: a lock by the week", noHome.includes("closes=weekly"), "gallery-coverage: closes=weekly has no home", "e-cats, e-week"],
  ["A pick game made from a draft's base (and back)", noHome.includes("get.by=pick") || noHome.includes("score.by=survive"), "gallery-coverage: get.by=pick, score.by=survive have no home: they're bases, never changes", "a-menu: a pool is its own square (by design)"],
  ["The show's calls as an answer", noHome.includes("ask.answer=calls"), "gallery-coverage: ask.answer=calls has no home: its base only", "d-qtwists (The show's calls is a base)"],
  ["A call that opens late, before the finale (opens: { last })", !qControls.has("opens"), "QUESTION_CONTROLS has no opens (BACKLOG 326)", "not drawn yet: a question's Opens row"],
  ["Live: your own over/under with a line and unit", !/type OwnKind[^;]*"ou"/.test(showCalls), `show-calls.tsx ${(showCalls.match(/type OwnKind[^;]*/) || ["OwnKind"])[0].replace(/\s+/g, " ")}`, "c-own"],
  // B0's own (PLAN-create-a-game.md, the build's step B0), each proven from the catalog the same way.
  ["A question about whom: everyone, each one still in, one of them, the next one out", !qControls.has("about"), "QUESTION_CONTROLS has no about", "a-ou (the about slot)"],
  ["Votes against the next one voted out, as a season question", !G.QUESTION_KINDS.some((k) => k.settle && k.settle.take === "votes"), "QUESTION_KINDS has no question settled by the votes against whoever goes home", "a-menu's Over/under square, a-ou"],
  ["Your own question in a season game: its words, an over/under with a unit", typeof G.ownQuestion !== "function", "the catalog makes no own question (start-gallery has no ownQuestion)", "a-own, a-ou-ownwords"],
  ["Add a question opens what it added, never a silent duplicate", typeof G.addQuestion !== "function", "the catalog has no addQuestion: the sheet appends a default and opens nothing", "a-add"],
  ["Computer players' seats and how sharp, as the catalog's controls", !((G.changeById("bot") || {}).controls || []).length, "the bot change has no controls (the sheet draws its own)", "d-who-teams"],
  ["Make it…: four shortcuts for each kind of game, then More ways", !G.MAKE_IT, "the catalog has no MAKE_IT (ladders.ts climbs by goal)", "d-fantasy"],
  ["Limits that follow this couch and this cast (a team, Traitors, teams, sharing, keepers)", typeof G.limitsFor !== "function", "the catalog has no limitsFor: steppers stop only at the engine's own limits (BACKLOG 413)", "d-fantasy, d-traitors, d-who-teams"],
];


// ---------- every control: drawn (its picture changes with the value) or said (the summary says it), round 24c ----------
// create-a-game-pictures.md. A drawn control names its picture (the mock's data-pic) and the frame that shoots it; a said one its
// reason. --check fails on a control with neither, a picture the mock doesn't draw, or a frame it doesn't shoot.
const D = (pic, frame) => ["drawn", pic, frame];
const SAID = {
  edge: "what happens in an edge case: said in the summary when it matters",
  num: "a small number the summary already says",
  words: "a choice of words or of who: said in the summary",
  time: "a time: said as the time",
  rule: "a rule of play: said in the summary",
  list: "its own list on the part: each moment or stat with − and + (d-scoring, e-stats)",
};
const s_ = (why) => ["said", why];
const CONTROLS = {
  "teams.of": D("teams", "d-who-teams"), "teams.made": s_("words"), "teams.score": s_("words"), "teams.unplaced": s_("edge"), "teams.names": s_("words"),
  "share.people": D("share", "d-who-share"),
  "handicap.points": D("handicap", "d-who-teams"), "handicap.newTo": s_("words"),
  "bot.n": s_("num"), "bot.level": s_("words"),
  "shows.points": s_("list"), "stats.preset": s_("words"), "stats.points": s_("list"), "lock.closes": s_("time"),
  "matchups.playoffs": D("bracket", "d-win-h2h"), "matchups.odd": s_("edge"), "matchups.quiet": s_("edge"),
  "weeks.ties": s_("edge"),
  "knockouts.at": D("knock", "d-win-knock"), "knockouts.every": D("knock", "d-win-knock"), "knockouts.out": D("knock", "d-win-knock"), "knockouts.tie": s_("edge"), "knockouts.quiet": s_("edge"), "knockouts.oneLeft": D("knock", "d-win-knock"),
  "race.to": D("race", "d-win"),
  "standing.lives": D("lives", "d-win-standing"), "standing.mulligans": D("lives", "d-win-standing"), "standing.buyback": D("lives", "d-win-standing"), "standing.cost": D("lives", "d-win-standing"), "standing.allOut": s_("edge"),
  "coop.lives": D("coop", "d-win-coop"), "coop.saves": s_("rule"),
  "side.points": s_("num"),
  "stake.most": D("stake", "d-bank"), "stake.odds": s_("rule"),
  "bank.start": D("bank", "d-bank"), "bank.take": s_("rule"), "bank.out": s_("rule"),
  "pot.pot": s_("num"), "parlay.times": D("parlay", "d-bank"), "ticket.min": D("ticket", "d-bank"), "ticket.max": D("ticket", "d-bank"),
  "size.each": D("team", "d-fantasy"), "size.plays": D("team", "d-fantasy"), "size.n": D("team", "d-fantasy"),
  "draft.own": s_("rule"), "draft.order": D("draftway", "d-draftway"), "draft.budget": D("draftway", "d-draftway-bids"), "draft.short": s_("edge"),
  "cap.total": D("cap", "d-cap"), "cap.gone": s_("edge"),
  "market.left": s_("rule"), "market.fee": s_("num"),
  "spread.of": D("spread", "d-draftway"),
  "slots.slots": D("slots", "d-draftway"), "slots.own": s_("rule"), "slots.fallback": s_("edge"), "slots.points": s_("words"),
  "keepers.each": D("keepers", "d-draftway"), "keepers.cost": s_("rule"), "keepers.fallback": s_("edge"),
  "replacements.replace": s_("rule"), "replacements.own": s_("rule"),
  "pool.where": s_("words"),
  "pickmeans.means": D("picks", "d-pool"), "pickmeans.each": D("picks", "d-pool"),
  "repeat.repeat": s_("rule"), "repeat.fallback": s_("edge"), "second.fallback": s_("edge"),
  "card.from": D("card", "d-qtwists"), "card.each": D("card", "d-qtwists"), "card.fallback": s_("edge"),
  "what.by": s_("rule"), "only.hits": s_("rule"),
  "captain.times": D("captain", "d-scoring"), "times.when": D("times", "d-scoring"), "times.x": D("times", "d-scoring"),
  "joined.joined": s_("rule"), "joined.per": s_("rule"), "joined.then": s_("edge"),
  "bounty.points": s_("num"),
  "traitors.count": D("traitors", "d-traitors"), "traitors.on": s_("rule"), "traitors.points": s_("num"), "traitors.mates": D("traitors", "d-traitors"), "traitors.name": D("traitors", "d-traitors"),
  "host.each": D("host", "d-qtwists"), "host.closes": s_("time"), "host.hostAnswers": s_("rule"),
  "toptwist.who": s_("words"), "toptwist.by": s_("rule"), "toptwist.tie": s_("edge"), "toptwist.closes": s_("time"),
  "majority.tie": s_("edge"), "beatbot.none": s_("edge"), "early.per": s_("rule"),
  "redraft.overall": s_("rule"),
  "shakeup.kinds": D("shake", "d-stages-shake"), "shakeup.ok": s_("words"), "shakeup.unanswered": s_("edge"),
  "waivers.feel": s_("words"), "waivers.order": s_("rule"), "waivers.hours": s_("time"),
  "room.opens": s_("time"), "room.timer": s_("time"), "room.away": s_("edge"),
  "join.join": s_("words"),
  "q.asked": D("asked", "a-ou"), "q.moment": D("sl:what", "a-ou-what"), "q.about": D("sl:about", "a-ou"), "q.line": D("sl:line", "a-ou"), "q.closes": s_("time"), "q.points": s_("num"), "q.pick": ["drawn", "pickslots", null], "q.from": s_("words"), "q.each": s_("words"), "q.fallback": s_("edge"), "q.over": ["drawn", "window", null],
};
const allControls = [...G.CHANGES.flatMap((c) => (c.controls || []).map((k) => [`${c.id}.${k.id}`, c, k])), ...G.QUESTION_CONTROLS.map((k) => [`q.${k.id}`, { name: "A question" }, k])];
// A slot of the question's sentence (sl:<name>) is drawn by its data-sl in the mock (a-ou: what's counted, about whom, the line).
const picInMock = (pic) => pic === "bank" ? /bankhero/.test(mock) : pic.startsWith("sl:") ? mock.includes(`data-sl="${pic.slice(3)}"`) : new RegExp(`"${pic}"\\)`).test(mock);
const controlRows = [];
let drawnN = 0, saidN = 0;
for (const [id, c, k] of allControls) {
  const e = CONTROLS[id];
  if (!e) { problems.push(`${id} (${c.name} › ${k.label || k.id}): neither drawn nor said`); controlRows.push(`| ${cell(c.name)} › ${cell(k.label || k.id)} | **undeclared** | | |`); continue; }
  if (e[0] === "drawn") {
    drawnN++;
    if (e[2] === null) { controlRows.push(`| ${cell(c.name)} › ${cell(k.label || k.id)} | drawn: ${e[1]} | **to draw** | not in the mock yet |`); continue; }
    if (!picInMock(e[1])) problems.push(`${id}: picture ${e[1]} isn't in the mock`);
    if (!FRAMES.has(e[2])) problems.push(`${id}: frame ${e[2]} isn't in the mock`);
    controlRows.push(`| ${cell(c.name)} › ${cell(k.label || k.id)} | drawn: ${e[1]} | ${e[2]} | |`);
  } else {
    saidN++;
    controlRows.push(`| ${cell(c.name)} › ${cell(k.label || k.id)} | said | | ${SAID[e[1]]} |`);
  }
}

// ---------- write ----------
const lines = [
  "# Create a game: coverage",
  "",
  "Written by `node scripts/dev-test/create-coverage.js` from the engine's catalog and the mock's frames (round 24b,",
  "[create-a-game-parts.md](create-a-game-parts.md)). Don't edit by hand. `--check` fails when the engine offers something with no",
  "part in the design, or a part's frame is gone from the mock.",
  "",
  `**${G.BASES.length} show bases, ${SPORTS.bases.length} sports bases, ${G.CHANGES.length} changes, ${G.QUESTION_KINDS.length} question kinds, ${G.QUESTION_CONTROLS.length} question controls; ${FRAMES.size} mock frames.**`,
  "",
  "## What the engine allows that Start a game doesn't offer today",
  "",
  "| | Proven by | Drawn in |",
  "|---|---|---|",
  ...GAPS.filter((g) => g[1]).map(([what, , why, where]) => `| ${cell(what)} | ${cell(why)} | ${cell(where)} |`),
  "",
  "## Every change (rule), by row",
  "",
  "| Change | Part | Frame | Row · controls |",
  "|---|---|---|---|",
  ...G.CHANGES.map((c) => row(`${c.name} (${c.id})`, changePart(c), `${c.row}${c.coming ? ` · coming (${c.coming}): drawn dashed` : ""} · ${(c.controls || []).map((k) => k.label || k.id).join(", ") || "on/off"}`)),
  "",
  "## Every show base",
  "",
  "| Base | Part it opens on | Frame | Category · kind |",
  "|---|---|---|---|",
  ...G.BASES.map((b) => { const coming = b.coming ? ` · coming (${b.coming}): a dashed square` : b.needs ? ` · needs ${b.needs}` : ""; return row(`${b.name} (${b.id})`, BASE_PART[b.id] || KIND_PART[G.kindOf(b.spec)] || null, `${b.cat} · ${G.kindOf(b.spec)}${coming}`); }),
  "",
  "## Every sports base",
  "",
  "| Base | Part | Frame | Category · where |",
  "|---|---|---|---|",
  ...SPORTS.bases.map((b) => row(`${b.name} (${b.id})`, b.coming ? "coming" : SPORT_PART[b.id] || SPORT_CAT[b.cat] || null, `${b.cat} · ${[].concat(b.pages || b.on || []).join(", ")}${b.coming ? ` · coming: ${b.coming}` : ""}`)),
  "",
  "## Every question kind (Add a question)",
  "",
  "The four drawn first (Who goes home, Does it happen, Over/under, How many) are in a-add's squares; the rest under More kinds.",
  "",
  "| Kind | Part | Frame | Answer · settled by |",
  "|---|---|---|---|",
  ...G.QUESTION_KINDS.map((q) => row(`${q.name} (${q.id})`, "add", `${q.answer} · ${q.settle.by}${q.sport ? " · sports" : ""}`)),
  "",
  "## A question's rows",
  "",
  "| Row | Part | Frame | |",
  "|---|---|---|---|",
  ...G.QUESTION_CONTROLS.map((k) => row(`${k.label || k.id} (${k.id})`, Q_PART[k.id] || null, "today's control; under the question's More in the design")),
  ...Q_NEW.filter(([id]) => !qControls.has(id)).map(([id, label]) => row(`${label} (${id})`, id === "words" ? "ownq" : "questions", "new in the design")),
  "",
];
lines.push("## Every control: drawn or said (round 24c)", "", `${allControls.length} controls: ${drawnN} drawn (the picture changes with the value), ${saidN} said (the summary says it). [create-a-game-pictures.md](create-a-game-pictures.md).`, "", "| Control | | Frame | Why said |", "|---|---|---|---|", ...controlRows, "");
if (problems.length) lines.push("## Problems", "", ...problems.map((p) => `- ${p}`), "");
if (!CHECK) fs.writeFileSync(OUT, lines.join("\n"));
console.log(`${G.BASES.length} show bases, ${SPORTS.bases.length} sports bases, ${G.CHANGES.length} changes, ${G.QUESTION_KINDS.length} question kinds; ${allControls.length} controls (${drawnN} drawn, ${saidN} said); ${GAPS.filter((g) => g[1]).length} gaps proven; ${problems.length} problems${CHECK ? "" : ` · wrote ${path.relative(ROOT, OUT)}`}`);
for (const p of problems) console.log(`  ${p}`);
if (CHECK && problems.length) process.exitCode = 1;
