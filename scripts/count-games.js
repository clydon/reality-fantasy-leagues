// How many different games Start a game can make for a show: the front page's one number, worked out from the engine and never multiplied
// out on paper. No database, no server, no browser.
//
//   node scripts/count-games.js                 the count by kind, by family and by setting, the total, the number to print, the time taken
//   node scripts/count-games.js --extras=0      no extras at all (default 1: at most one of them on a game; 2 or more is slow, and higher)
//   node scripts/count-games.js --book=<key>    on another show's rulebook (challenge, traitors, amazingRace, belowDeck, ...: the capability
//                                               tracker's samples); fewer where nobody votes or nobody goes home
//   node scripts/count-games.js --json=<file>   also every game counted: its parts and the app's own words for it
//   node scripts/count-games.js --page=src/front2/counts.json   how many there are with what the front page has shown so far, a step at a time (games.js)
//   node scripts/count-games.js --over=<n>      exit 1 when the total isn't over <n> (a check that the page's claim is still true)
//
// How: it starts from every ready-made game the gallery offers a show (start-gallery/bases.json, by menu.js's tiles and their options) and
// makes the changes a person can make in Start a game with the maker's own functions (start-gallery/index.js applyChange, setControl,
// fitToLimits: what a tap runs). Every step is a real spec put through the maker's check (specProblems, specWaitsFor, typeOf and what has no
// screen yet), on Survivor's rulebook, 14 episodes, 18 castaways and a couch of four. One the check refuses isn't counted, and nothing is
// built on it. So every game counted can be reached tap by tap.
//
// What makes two games different (PARTS below):
//   a draft   how you get them (in turns, in private, out of a hat, by bids), prices (none, a cap, buying and selling), what scores (the
//             show's points, how long they last, out first), who scores (the ones you play, your best few, everyone), how
//             you win, whether a team changes, teams or everyone for themselves, and at most one extra
//   a pick    what a pick is (stays, scores, their points), picking the same one again, how you win, teams, one extra
//   guesses   what kind of guess, how you win, how it's bet on, teams, one extra
// An extra: a captain, bounties, secret traitors, the finale counting double, one from each tribe, a guess beside your team, finale picks, only
// some of the moments scoring; a second pick; a new sheet each episode, guessing what most of you say, beating the bot, worth more early,
// locked before the finale.
// Two games with the same parts are one game, and so are two the app describes in the same words once the numbers are taken out.
//
// What it leaves out, on purpose (each would make the number bigger):
//   every number (team size, how many play, lives past one, points, targets, prices, stakes, payouts, how often a cut comes). The one kept:
//     one life (a miss and you're out) or more than one, and whether you can buy back in;
//   the points table (the show's own is the one; "only some moments" is one extra, whichever they are), which moment or question is asked and how many
//     are on a sheet, a person's own questions;
//   what the engine takes and a person wouldn't call a choice: a cap on a team dealt from a hat, weeks to win when every guess is settled at the
//     end;
//   more than one extra on a game; tie-breaks, odd weeks and what happens when nobody answers; how a team's points are added; head starts;
//     sharing a team; playing alone or with computer players; who can join; the draft's clock; waiver order; one half of the cast only;
//   seasons in parts (a redraft or two halves is one game each, not a copy of every draft; trivia alongside isn't counted);
//   what has no screen yet (keepers, a rotating host), what's coming, what needs another season, what the gallery moved out (bingo, trivia,
//     the title quote, live calls: they're played elsewhere in the app) or dropped (twist of the week), and every sport.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/game-spec/index.js");
const C = require("../src/lib/game/start-gallery/index.js");
const M = require("../src/lib/game/start-gallery/menu.js");
const { pageCtx } = jiti("../src/lib/game/capability-rows.ts");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const MOST_EXTRAS = Number(opt("extras", "1"));
const BOOK = opt("book", "survivor");
const T0 = Date.now();

// The smallest couch every one of these plays on (teams need four), and a season long enough to have a merge.
const PAGE = { ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: BOOK }), couch: 4, pool: 18 }, pack: { episodes: { total: 14, aired: 0, next: { number: 1 } } } };
const pg = C.pageFacts(PAGE, { show: "Survivor" });
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

// ---------- the changes, as a tap makes them ----------

let checked = 0;
/** A spec held to the couch's and the cast's limits as the sheet holds it, or null when the maker's check refuses it. */
function made(spec) {
  const s = C.fitToLimits(spec, pg).spec;
  checked++;
  return C.check(s, pg).ok ? s : null;
}
/** A change turned on (or already on), then any of its controls; null when the maker says it doesn't go with this game. */
const on = (id, ...sets) => (s) => {
  const c = C.changeById(id);
  if (!c.on(s, pg)) {
    if (c.fits && c.fits(s, pg)) return null;
    s = C.applyChange(s, id, pg);
  }
  for (const [control, value] of sets) s = C.setControl(s, id, control, value, pg);
  return s;
};
/** Each of these turned off, where it's on. */
const off = (...ids) => (s) => ids.reduce((x, id) => (C.changeById(id).on(x, pg) ? C.dropChange(x, id, pg) : x), s);
const asIs = (s) => s;

const EXTRAS = {
  draft: { only: "only some moments score", captain: "a captain", bounty: "bounties on the vote", traitors: "secret traitors", times: "the finale counts double", spread: "one from each tribe", bootcall: "a guess at who goes home too", finalepicks: "finale picks" },
  pick: { only: "only some moments score", second: "a second pick when two go", times: "the finale counts double" },
  questions: { card: "a new sheet each episode", majority: "a guess at what most of you say", beatbot: "beat the bot", early: "worth more early", callearly: "locked before the finale" },
};
const WINS = { total: on("total"), matchups: on("matchups", ["playoffs", 0]), final: on("matchups", ["playoffs", 2]), weeks: on("weeks"), knockouts: on("knockouts"), race: on("race") };
const LIVES = { oneLife: on("standing", ["lives", 1], ["buyback", 0]), lives: on("standing", ["lives", 2], ["buyback", 0]), buyback: on("standing", ["lives", 2], ["buyback", 1]) };
const TEAMS = [asIs, on("couch"), on("teams")];
const extrasOf = (kind) => [asIs, off(...Object.keys(EXTRAS[kind])), ...Object.keys(EXTRAS[kind]).map((id) => on(id))];

/** Each kind's settings, in order; each a list of the ways it can be set, "as it is" first. */
const DIALS = {
  draft: [
    [asIs, ...["snake", "blind", "draw", "auction"].map((v) => on("draft", ["order", v]))],
    [asIs, off("cap", "market"), on("cap"), on("market")],
    [asIs, on("what", ["by", "moments"]), on("what", ["by", "place"]), (s) => on("reverse")(on("what", ["by", "place"])(s))],
    [asIs, on("size", ["plays", "start"]), on("size", ["plays", "best"]), on("size", ["plays", "all"])],
    [asIs, ...Object.values(WINS), on("worth")],
    TEAMS,
    [asIs, off("refill", "waivers", "replacements"), on("replacements"), on("refill"), (s) => on("waivers")(off("refill", "waivers", "replacements")(s))],
    ...Array(Math.max(1, MOST_EXTRAS)).fill(extrasOf("draft")),
  ],
  pick: [
    [asIs, ...["staysIn", "scores", "points"].map((v) => on("pickmeans", ["means", v]))],
    [asIs, ...["cycle", "never", "any"].map((v) => on("repeat", ["repeat", v]))],
    [asIs, WINS.total, on("streak"), WINS.matchups, WINS.final, WINS.weeks, ...Object.values(LIVES)],
    TEAMS,
    ...Array(Math.max(1, MOST_EXTRAS)).fill(extrasOf("pick")),
  ],
  questions: [
    [asIs, on("nobets"), ...["stake", "double", "bank", "pot", "lone", "parlay", "ticket", "jackpot"].map((id) => (s) => on(id)(C.offBets(s)))],
    [asIs, ...Object.values(WINS), ...Object.values(LIVES), on("coop")],
    TEAMS,
    ...Array(Math.max(1, MOST_EXTRAS)).fill(extrasOf("questions")),
  ],
  stages: [],
};

// ---------- what makes a game different ----------

/** How you win: the ranking, a final after it, and one life or more. */
function winOf(s) {
  const r = s.rank || {};
  if (r.race) return "first to a target";
  if (Array.isArray(r.cut)) return "the lowest is knocked out";
  if (r.by === "standing") return s.score.buyback ? "last one standing, with a way back in" : s.score.lives === 1 ? "last one standing, one miss and out" : s.score.lives ? "last one standing, with lives" : "last one standing";
  if (r.by === "matchups") return r.playoffs ? "head to head, then a final" : "head to head";
  return { total: "most points", weeks: "most weeks won", streak: "longest streak", coop: "together against the show", worth: "most worth" }[r.by] || r.by;
}
/** Whether a team changes once it's drafted. */
function changeOf(s) {
  const w = s.extras && s.extras.waivers;
  if (!isObj(w)) return "you keep your team";
  if (isObj(w.from)) return "refilled at the merge";
  if (w.windows && w.windows.swaps > 0) return "swaps each week";
  return w.replace && w.replace !== "never" ? "replacements when one goes home" : "you keep your team";
}
/** The kinds of guess a game asks, whichever moment and however many: plain guesses (a person, yes or no, a number) are one kind. */
function guessesOf(s) {
  const plain = ["person", "yesNo", "number", "choice", "group", "overUnder"];
  const mine = (s.ask || []).filter((q) => q.answer !== "ticket" && !q.card && !(q.settle && q.settle.by === "players"));
  const kinds = mine.map((q) => `${plain.includes(q.answer) ? "guesses" : q.answer} ${q.asked === "each" ? "each episode" : "for the season"}`);
  if (!kinds.length && (s.ask || []).some((q) => !q.card && q.settle && q.settle.by === "players")) kinds.push("guesses each episode");
  if (!kinds.length && (s.ask || []).some((q) => q.card)) kinds.push("guesses each episode");
  return [...new Set(kinds)].sort().join(" and ") || (S.typeOf(s) === "weekly-calls" ? "the show's calls" : "guesses each episode");
}
/** How guesses are bet on; null when it's two ways at once (a ticket is always from a bank). */
function betOf(s) {
  const names = { stake: "a stake", double: "double or nothing", bank: "a bank", pot: "split the pot", lone: "only a lone right answer", parlay: "a parlay", ticket: "a bank and tickets", jackpot: "a jackpot" };
  let ids = Object.keys(names).filter((id) => C.changeById(id).on(s, pg));
  if (ids.includes("ticket")) ids = ids.filter((id) => id !== "bank");
  return ids.length > 1 ? null : ids.length ? names[ids[0]] : "no bets";
}
/** A game's parts, the same for two games that play the same way; null for one past what's counted (two extras, two ways to bet). */
function partsOf(spec) {
  const s = S.fullSpec(spec);
  const kind = C.kindOf(s);
  if (kind === "stages") {
    const again = s.stages.some((x) => isObj(x.on));
    return { kind, shape: again ? "a new draft at each shake-up" : "a new draft at the merge", win: s.overall && s.overall.by === "wins" ? "most halves won" : "points added up" };
  }
  if (!EXTRAS[kind]) return { kind, win: winOf(s) };
  const extras = Object.keys(EXTRAS[kind]).filter((id) => C.changeById(id).on(s, pg)).map((id) => EXTRAS[kind][id]);
  if (extras.length > MOST_EXTRAS) return null;
  const teams = s.rank.teams ? "in teams" : "everyone for themselves";
  const last = { win: winOf(s), teams, extra: extras.join(" and ") || "no extra" };
  if (kind === "draft") {
    const b = s.get.budget;
    // A price is something to weigh when you choose: a hat chooses for you, so a cap on one is the hat's game again.
    if (isObj(b) && !b.trade && s.get.order === "draw") return null;
    const all = !isObj(s.count) || s.count.all || (s.count.best || s.count.start) >= s.get.each;
    return {
      kind,
      draft: { snake: "drafted in turns", blind: "picked in private", draw: "dealt from a hat", auction: "bid for" }[s.get.order] || s.get.order,
      prices: isObj(b) && b.trade ? "bought and sold" : isObj(b) && s.get.order !== "auction" ? "a salary cap" : "no prices",
      scores: s.score.by === "place" ? (s.score.reverse ? "out first scores most" : "lasting scores") : "the show's points",
      who: all ? "everyone counts" : s.count.start ? "you choose who plays" : "your best few count",
      changes: changeOf(s),
      ...last,
    };
  }
  if (kind === "pick") {
    const what = s.score.by === "survive" ? (s.score.means === "scores" ? "pick who scores" : "pick who stays") : s.score.only === "card" ? "pick who hits the week's goals" : "a pick's points";
    return { kind, what, again: { cycle: "again once everyone's been picked", never: "never the same one twice", any: "the same one any time" }[s.get.repeat] || "the same one any time", ...last };
  }
  const bets = betOf(s);
  if (bets === null) return null;
  // Guesses made once and settled at the end have no weeks to win, no lead to race for and nobody to knock out on the way.
  if (!(s.ask || []).some((q) => q.asked === "each") && S.typeOf(s) === "questions" && last.win !== "most points") return null;
  return { kind, guess: guessesOf(s), bets, ...last };
}
/** The app's own words for a game (describe.js), its numbers taken out: two that read the same are one game. */
const NUMBER = /\b(\d[\d,.]*|a|an|one|two|three|four|five|six|seven|eight|nine|ten|once|twice)\b/gi;
const wordsOf = (spec) => {
  const v = C.check(spec, pg);
  return `${v.sentence} ${(v.rules || []).join(" ")}`.replace(NUMBER, "#").replace(/\s+/g, " ");
};

// ---------- every game ----------

const state = new Map(C.galleryFor(pg).map((g) => [g.id, g.state]));
const bases = C.BASES.filter((b) => M.tileOf(b.id) && ["plays", "small"].includes(state.get(b.id)));
const notCounted = C.BASES.filter((b) => !bases.includes(b));

const games = new Map(); // its parts -> { parts, spec }
const been = new Set(); // a setting's number and the parts so far: never walked twice from two bases
function walk(spec, kind, k) {
  const dials = DIALS[kind];
  const parts = partsOf(spec);
  const key = JSON.stringify(parts);
  // Past one extra or one way to bet part-way: a later setting may still take it off.
  if (k === dials.length) {
    if (parts && !games.has(key)) games.set(key, { parts, spec });
    return;
  }
  if (parts) {
    if (been.has(`${k} ${key}`)) return;
    been.add(`${k} ${key}`);
  }
  for (const set of dials[k]) {
    if (set === asIs) {
      walk(spec, kind, k + 1);
      continue;
    }
    let next = null;
    try {
      next = set(spec);
    } catch {
      next = null; // a control on a change this game can't have
    }
    const s = next && made(next);
    if (s && C.kindOf(s) === kind) walk(s, kind, k + 1);
  }
}
const own = new Map(); // a base's own parts
for (const b of bases) {
  const spec = C.baseSpec(b, { from: 1, to: null }, pg);
  if (!C.check(spec, pg).ok) continue;
  own.set(b.id, partsOf(spec));
  walk(spec, C.kindOf(spec), 0);
}

// The same words are the same game.
const seen = new Map();
for (const g of games.values()) {
  const w = wordsOf(g.spec);
  if (!seen.has(w)) seen.set(w, g);
}
const list = [...seen.values()];

// ---------- what it says ----------

/** Each game under the ready-made one it's most like: the fewest parts different, the gallery's own order between two as near. */
const order = [...M.TILES, ...Object.keys(M.FOLDS)].filter((id) => own.get(id));
const under = new Map(order.map((id) => [id, []]));
for (const g of list) {
  let best = null;
  for (const id of order) {
    const p = own.get(id);
    if (p.kind !== g.parts.kind) continue;
    const far = Object.keys(g.parts).filter((k) => p[k] !== g.parts[k]).length;
    if (!best || far < best.far) best = { id, far };
  }
  g.like = best.id;
  under.get(best.id).push(g);
}
const LABEL = { draft: "ways to get them", prices: "prices", scores: "what scores", who: "who scores", changes: "team changes", what: "what a pick is", again: "picking again", guess: "kinds of guess", bets: "bets", win: "ways to win", teams: "teams or not", extra: "extras (or none)", shape: "shapes" };
const FAMILY = { draft: "Draft a team", pick: "A pick each episode", questions: "Guesses", stages: "Seasons in parts", card: "Cards" };
const N = (n) => n.toLocaleString("en-US");
const valuesOf = (gs, key) => [...new Set(gs.map((g) => g.parts[key]))];
const dialsOf = (gs) => Object.keys(LABEL).filter((k) => gs.some((g) => g.parts[k] !== undefined)).map((k) => [LABEL[k], valuesOf(gs, k).length]).filter(([, n]) => n > 1).map(([l, n]) => `${l} ${n}`).join(", ");

console.log(`Different games Start a game makes for a show (${BOOK === "survivor" ? "Survivor" : BOOK}'s rules, 14 episodes, 18 castaways, four of you; at most ${MOST_EXTRAS} extra${MOST_EXTRAS === 1 ? "" : "s"} on a game)\n`);
console.log("By the ready-made game each is most like (0: the same game as another once numbers and questions are taken out)");
for (const id of order) {
  const gs = under.get(id);
  const at = M.TILES.includes(id) ? C.baseById(id).name : `  ${M.wayName(id)}`;
  console.log(`  ${at.padEnd(26)} ${N(gs.length).padStart(6)}  ${gs.length > 1 ? dialsOf(gs) : ""}`);
}
console.log("\nBy family, and what each setting takes");
for (const kind of Object.keys(FAMILY)) {
  const gs = list.filter((g) => g.parts.kind === kind);
  if (!gs.length) continue;
  console.log(`  ${FAMILY[kind]}: ${N(gs.length)} (${N(gs.filter((g) => !g.parts.extra || g.parts.extra === "no extra").length)} with no extra)`);
  for (const k of Object.keys(LABEL)) {
    const vs = valuesOf(gs, k).filter((v) => v !== undefined);
    if (vs.length > 1) console.log(`    ${LABEL[k]}: ${vs.map((v) => `${v} (${N(gs.filter((g) => g.parts[k] === v).length)})`).join(" · ")}`);
  }
}
console.log("\nWith one setting not counted at all (its values made one), so nobody has to take our word that it matters");
const without = (k) => new Set(list.map((g) => JSON.stringify({ ...g.parts, [k]: null }))).size;
for (const k of Object.keys(LABEL).filter((x) => x !== "shape")) console.log(`  ${LABEL[k].padEnd(26)} ${N(without(k)).padStart(6)}`);
console.log(`\nNot counted: ${notCounted.map((b) => b.name).join(", ")}`);

const total = list.length;
// Down to a 1, 2 or 5 and noughts, so the page isn't one engine change from being wrong.
const digit = 10 ** Math.floor(Math.log10(Math.max(1, total - 1)));
const claim = [5, 2, 1].find((n) => n * digit < total) * digit;
console.log(`\nReady-made games walked   ${own.size}`);
console.log(`Specs checked             ${N(checked)}`);
console.log(`Different by their parts  ${N(games.size)}`);
console.log(`... and in the app's words ${N(total)}   <- the total`);
console.log(`With no extra on any     ${N(list.filter((g) => !g.parts.extra || g.parts.extra === "no extra").length)}`);
console.log(`To print                  "over ${N(claim)}"`);
console.log(`Took                      ${((Date.now() - T0) / 1000).toFixed(1)} s, ${Math.round(process.memoryUsage().rss / 1048576)} MB`);

const file = opt("json", null);
if (file) fs.writeFileSync(path.resolve(file), JSON.stringify(list.map((g) => ({ like: g.like, parts: g.parts, says: C.check(g.spec, pg).sentence })), null, 1));
const page = opt("page", null);
if (page) {
  // What the page shows, in its order, each step taking in the ones before it: the game as it's first drawn, then with each switch on; and when it's gone by,
  // everything else that can be changed about that kind.
  const NO = "no extra";
  const bare = (p) => p.bets === "no bets" && p.extra === NO;
  const weekly = (p, ...more) => ["guesses each episode", ...more].includes(p.guess);
  const stays = (p) => p.kind === "pick" && p.what === "pick who stays";
  const lives = (p) => p.win === "longest streak" || p.win.startsWith("last one standing");
  const drafted = (p, who, ...extra) => p.kind === "draft" && who.includes(p.who) && [NO, ...extra].includes(p.extra);
  const ALL = ["everyone counts", "your best few count", "you choose who plays"];
  const asked = (p) => p.kind === "questions";
  const noBets = (p) => asked(p) && p.bets === "no bets";
  const picks = (p) => p.kind === "pick";
  const before = { pickem: picks, bracket: (p) => picks(p) || noBets(p), bets: (p) => picks(p) || noBets(p), teams: (p) => picks(p) || asked(p) };
  const steps = {
    pool: [(p) => stays(p) && p.win === "longest streak" && p.extra === NO, (p) => stays(p) && lives(p) && p.extra === NO, (p) => stays(p) && lives(p) && [NO, "a second pick when two go"].includes(p.extra)],
    pickem: [(p) => asked(p) && bare(p) && weekly(p) && p.win === "most points", (p) => asked(p) && bare(p) && weekly(p, "confidence each episode") && p.win === "most points", (p) => asked(p) && bare(p) && weekly(p, "confidence each episode") && ["most points", "the lowest is knocked out"].includes(p.win)],
    bracket: [() => false],
    bets: [(p) => asked(p) && p.bets === "a bank", (p) => asked(p) && ["a bank", "double or nothing"].includes(p.bets), (p) => asked(p) && ["a bank", "double or nothing", "a parlay"].includes(p.bets)],
    teams: [(p) => drafted(p, ALL.slice(0, 2)), (p) => drafted(p, ALL), (p) => drafted(p, ALL, "a captain"), (p) => drafted(p, ALL, "a captain", "one from each tribe")],
  };
  const count = (is) => list.filter((g) => is(g.parts)).length;
  const out = Object.fromEntries(Object.entries(steps).map(([id, l]) => {
    const sums = l.map((is) => count((p) => (before[id] ? before[id](p) : false) || is(p)));
    // The first, then what each switch adds.
    return [id, sums.map((n, i) => (i ? n - sums[i - 1] : n))];
  }));
  fs.writeFileSync(path.resolve(page), `${JSON.stringify({ total, steps: out })}\n`);
  console.log(`\nFor the page: ${Object.entries(out).map(([k, l]) => `${k} ${l.join(" + ")}`).join(", ")}; ${N(total)} in all`);
}
const over = Number(opt("over", "0"));
if (over && total <= over) {
  console.error(`\nThe page says over ${N(over)}, and there are ${N(total)}.`);
  process.exit(1);
}
