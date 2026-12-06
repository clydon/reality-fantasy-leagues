// The blind bank's pages and answer classes (docs/PLAN-describe-anything.md "The blind bank"), shared by describe-bank.js (each
// reader on the bank) and describe-cascade.js (our model first, GPT for the rest), so both score alike.
//
// Needs: the repo only. A library, nothing to run.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the scripts that use it */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const C = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "index.js"));
const SG = require(path.join(ROOT, "src", "lib", "game", "start-gallery", "sports.js"));
const { ctxOf, pageName } = require(path.join(ROOT, "scripts", "engine-capabilities.js"));

const BANK = path.join(ROOT, "tests", "fixtures", "game-words", "blind-bank.json");
/** The sports check's bank (the big 4's games: start-gallery/sports.js), built the same way. */
const SPORTS_BANK = path.join(ROOT, "tests", "fixtures", "game-words", "sports-blind-bank.json");
const SPORT_GAMES = new Map(SG.SPORT_BASES.map((b) => [b.id, b]));

// ---------- pages (as writer-eval.js reads them) ----------

const LAST = "<last season's game>";
const S51_FILE = path.join(ROOT, ".impeccable", "mocks", "wizard-r1", "pages", "s51.json");
const PAGES = new Map();
/** A bank row's page as the gallery reads it: Survivor 51 from the wizard mock's saved page, any other show from the engine's
 *  capability contexts. Null when this machine has no page for it. */
function pageFor(p) {
  const key = JSON.stringify(p);
  if (PAGES.has(key)) return PAGES.get(key);
  let pg = null;
  if (p.show === "Survivor" && Number(p.season) === 51 && fs.existsSync(S51_FILE)) {
    const raw = JSON.parse(fs.readFileSync(S51_FILE, "utf8"));
    const page = raw.wizard ? raw.wizard.page : raw.page || raw;
    pg = C.pageFacts(page, { show: "Survivor 51", lastSeason: LAST, cast: (page.pack && page.pack.cast) || [] });
  } else {
    try {
      const ctx = ctxOf(p);
      pg = ctx ? C.pageFacts(ctx, { show: pageName(p) || p.show, lastSeason: LAST }) : null;
    } catch {
      pg = null;
    }
  }
  PAGES.set(key, pg);
  return pg;
}

// ---------- classes ----------

/** A base the app can't make yet: its gallery card has no game (coming, or needing another game set up first); a sports game by its
 *  own state in the sports catalog (coming, or needing the couch's game last season). */
const notYet = (id) => (SPORT_GAMES.has(id) ? !!(SPORT_GAMES.get(id).coming || SPORT_GAMES.get(id).needs) : !(C.baseById(id) || {}).spec);

/** The class of a reader's answer by the base it named: right, should-ask (sure on a game the words could fairly mean, said vaguely
 *  or blind), wrong (sure on another), choice (unsure, the meant game among its choices), lost. */
function classOf(row, sure, guess, choices) {
  if (sure && guess === row.base) return "right";
  if (sure && (row.alsoCouldBe || []).includes(guess) && (row.voice === "vague" || row.voice === "blind")) return "should-ask";
  if (sure) return "wrong";
  return choices.includes(row.base) ? "choice" : "lost";
}

/**
 * The class of an answer by the game it made: a sure game is placed on the gallery's nearest bases (and the base it named), as the
 * GPT readers are scored; cant is what it said it can't make yet. A game it means that isn't built yet, said so: not-yet, the honest
 * answer, whatever else came with it.
 */
function gptClass(row, sure, nearest, choices, cant) {
  if (cant.length && notYet(row.base) && !(sure && nearest.includes(row.base)) && !choices.includes(row.base)) return "not-yet";
  if (sure) return nearest.includes(row.base) ? "right" : (row.voice === "vague" || row.voice === "blind") && nearest.some((b) => (row.alsoCouldBe || []).includes(b)) ? "should-ask" : "wrong";
  return choices.includes(row.base) ? "choice" : "lost";
}

module.exports = { BANK, SPORTS_BANK, SPORT_GAMES, pageFor, notYet, classOf, gptClass };
