// Dev-only: the phone test kit for docs/PLAN-diy.md ("Easier than link, copy and paste?"). It writes the test questions a
// person opens in ChatGPT on a phone, to learn what ChatGPT really does before a screen is designed around it:
//
//   link   who went home, answered as ONE LINK back to the app: the question lists a link per cast member (each with a random
//          code, new every run) and asks ChatGPT to reply with only the link of whoever left, naming nobody. Tests: is the link
//          tappable (ChatGPT blocks links it builds itself, so these are listed word for word), is there a warning, does the tap
//          land on the app with the code, did ChatGPT keep the name to itself.
//   codes  an episode's results answered in codes, one short line: each person and each moment has a code, so the carrier
//          can't read the answer (no spoiler), can't easily change it, and copies one line, not a wall of JSON. Tests: does
//          ChatGPT hold to codes with no names, and is the line right.
//
//   pairs  (with --pairs) the link question with ONE link for the whole answer: a link for each person still in the game, and
//          one for each pair of them, so two people going home is a single tap (the first test gave two links with the same
//          words, which also gives away that two left). People still in come from the season's research, as --real's do.
//   real --link   the real checklist again, but the whole answer rides back INSIDE one link ChatGPT builds itself
//          (<origin>/?r=<run>&a=<answer>, or #a= with --frag): no copy, no paste for full scores too, if ChatGPT will show a
//          link it wrote (it's said to block or warn on those; nobody had tried). The answer is spelled with letters, digits
//          and . _ , - only, so nothing needs encoding: people joined by ".", a person and their answers by "_", "u" after a
//          code for "couldn't tell", "-" before another person's code, "0" for nothing happened.
//   real --link --anchor   the build's shape (docs/PLAN-diy.md, "An anchor and a cross-check"): who left is picked BY NAME from
//          a list of addresses (one for each person and pair still in), and the coded detail rides behind it in the same
//          address (<origin>/?r=<run>-<who left>&a=<the rest>). --decode then refuses an answer whose two halves disagree
//          on who left: that's ChatGPT having mixed people up. Use with --layout=explicit.
//   real   (with --real) the season's REAL research checklist in codes: every per-person question research asks that a code can
//          carry (yes/no/unknown, a number, a choice, another person), for everyone still in the game, one line back. What a
//          code can't carry (free text: what was found, anything else notable; sources; the format section) is left out and
//          listed. Tests: does ChatGPT stay right with ~20 questions a person. The decoder here is the prototype of the real one.
//
//   node scripts/dev-test/diy-phone-test.js --season=<show_seasons.id> --episode=<n> [--origin=https://www.gameyourshow.com]
//        [--moments="Won immunity,Won a reward,Found an idol or advantage,Got votes at tribal council"] [--out=<dir>]
//        [--db=<database name, in place of .env.local's>] [--real [--link [--frag]] | --pairs [--say=plain|polished|polished-app]]
//   node scripts/dev-test/diy-phone-test.js --bot=<code>[,<code>] [--times=3] [--opener="..."] [--inline=<file>] [--log=<file>]
//          asks THIS PC's bot (127.0.0.1:8765 only, never production's VM) the kit's one line for each parked question, --times
//          each (--opener: another line before the address; --inline: the question's text in the message, no page), and prints
//          every reply: how often ChatGPT on the web, signed in, refuses or strays. A reply's links come back
//          as their words only (the bot reads the text), so which link it chose still needs a phone.
//   node scripts/dev-test/diy-phone-test.js --out=<dir> --decode="GYS-XXXX ..." [--db=<name>]
//          reads a real-mode line back against <out>/key.json and compares it with the season's stored research, field by field.
//
// Reads the season's name and cast from the local database (AUTH_DATABASE_URL in .env.local; read only, nothing written).
// Writes <out>/link.txt, codes.txt (the questions), key.json (what each code means: keep it off the phone) and test.md (the
// chatgpt.com links and what to look for). The questions aren't parked by this script: a chat can only read one at
// <origin>/b/<code>, so someone signed in on <origin> sends each as POST /api/briefs {"text": ...} (a row that lasts 7 days);
// the code is the question's hash, so the links in test.md are right before they're parked. One-off kit, reusable for any
// season and episode; delete it once the round's phone tests are done.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");

const arg = (name, fallback) => {
  const hit = process.argv.slice(2).find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const flag = (name) => process.argv.slice(2).includes(`--${name}`);
const decodeLine = arg("decode");
const dbName = arg("db");
const DB_URL = dbName ? String(process.env.AUTH_DATABASE_URL || "").replace(/\/[^/?]+(\?|$)/, `/${dbName}$1`) : process.env.AUTH_DATABASE_URL;
const seasonId = arg("season");
const episode = Number(arg("episode"));
if (!decodeLine && !arg("bot") && !arg("agree") && (!seasonId || !episode)) throw new Error("usage: diy-phone-test.js --season=<show_seasons.id> --episode=<n> [--origin=] [--moments=] [--out=]");
const origin = arg("origin", "https://www.gameyourshow.com").replace(/\/$/, "");
const moments = arg("moments", "Won immunity,Won a reward,Found an idol or advantage,Got votes at tribal council").split(",").map((m) => m.trim()).filter(Boolean);
const out = arg("out", path.join(os.tmpdir(), "diy-phone-test"));

// Codes a person can't read a name into, and can't mistake for each other: no vowels (no words), no 0/O, 1/I/L.
const ALPHABET = "BCDFGHJKMNPQRSTVWXZ23456789";
const code = (n) => Array.from(crypto.randomBytes(n), (b) => ALPHABET[b % ALPHABET.length]).join("");
function codesFor(count, length) {
  const seen = new Set();
  while (seen.size < count) seen.add(code(length));
  return [...seen];
}
// The same hash the app parks a question under (src/lib/server/ai-briefs.ts briefCode).
const briefCode = (body) => crypto.createHash("sha256").update(body).digest("base64url").slice(0, 16);
// The one line a chat link carries. Today's (src/lib/ai-brief.ts briefLine) names the app, "a fantasy app", and what the
// person is doing; ChatGPT on the web refused the link question with it ("I can't help submit elimination results to a fantasy
// or prediction app", 2026-12-13), so the kit's line says only what to do (the user: "It's filler text anyways").
const NEUTRAL = "Please open this page and follow it closely: it says what to search the web for, and exactly what format to reply in:";
const lineFor = (url) => `${NEUTRAL} ${url}`;
const chatLink = (url) => `https://chatgpt.com/?hints=search&q=${encodeURIComponent(lineFor(url))}`;

// ---------- real: the season's own checklist, in codes ----------
// A token is CC (yes, or that choice), CC? (couldn't tell), CC<number>, or CC>PPP (another person). Anything not listed is "no".
const LETTERS = "BCDFGHJKMNPQRSTVWXZ";
const letters = (n) => Array.from(crypto.randomBytes(n), (b) => LETTERS[b % LETTERS.length]).join("");
function letterCodes(count) {
  const seen = new Set();
  while (seen.size < count) seen.add(letters(2));
  return [...seen];
}
const defOf = (t) => t._def || t.def || {};
const kindOf = (t) => String(defOf(t).typeName || defOf(t).type || "").replace(/^Zod/, "").toLowerCase();
const inner = (t) => (/nullable|optional/.test(kindOf(t)) ? inner(defOf(t).innerType) : t);
const optionsOf = (t) => (defOf(t).values ? [].concat(defOf(t).values) : Object.keys(defOf(t).entries || {}));
const isAnswer = (t) => kindOf(t) === "enum" && optionsOf(t).join("|") === "yes|no|unknown";

/** The questions a code can carry, from a zod object's fields; the rest named in `skipped`. */
function questionsOf(shape, skip = []) {
  const asked = [];
  const skipped = [];
  for (const [key, field] of Object.entries(shape)) {
    if (skip.includes(key)) continue;
    const t = inner(field);
    const said = field.description || t.description;
    // A question with no words of its own is asked by its name ("tribalCouncilHeld": "Tribal council held?").
    const text = String(said || `${key.replace(/([A-Z])/g, " $1").toLowerCase().replace(/^./, (c) => c.toUpperCase())}?`).replace(/\s+/g, " ").trim();
    if (isAnswer(t)) asked.push({ key, type: "yes", text });
    else if (kindOf(t) === "number") asked.push({ key, type: "number", text });
    else if (kindOf(t) === "enum") asked.push({ key, type: "choice", options: optionsOf(t), text });
    else if (kindOf(t) === "string" && /name appears in the list/i.test(text)) asked.push({ key, type: "person", text });
    else skipped.push(key);
  }
  return { asked, skipped };
}

async function real(pool, out) {
  const Research = require("../../db/episode-research.js");
  const row = (await pool.query("SELECT s.slug, s.name, ss.season_number AS number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId])).rows[0];
  if (!row) throw new Error(`no season ${seasonId}`);
  const ctx = await Research.resolveSeasonResearchContext(pool, row.slug, row.number, episode);
  const schema = Research.researchSchemaFor(ctx.format);
  const person = questionsOf(schema.shape.castaways.element.shape, ["name", "sources", "confidence"]);
  const ep = questionsOf(schema.shape, ["castaways"]);
  const run = code(4);
  const people = ctx.castNames;
  const pCodes = codesFor(people.length, 3);
  // --drop=<keys>: a question that can't apply to this episode isn't asked at all (a tribe's win after the merge: the user's
  // "pre merge only"). The app knows the phase; here it's said by hand.
  const drop = arg("drop", "").split(",").filter(Boolean);
  const all = [...person.asked.filter((q) => !drop.includes(q.key)).map((q) => ({ ...q, of: "person" })), ...ep.asked.filter((q) => q.type === "yes").map((q) => ({ ...q, of: "episode" }))];
  const count = all.reduce((n, q) => n + (q.type === "choice" ? q.options.length : 1), 0);
  const pool2 = letterCodes(count);
  let k = 0;
  for (const q of all) {
    if (q.type === "choice") q.codes = Object.fromEntries(q.options.map((o) => [pool2[k++], o]));
    else q.code = pool2[k++];
  }
  const inLink = flag("link");
  // --sharp: the questions the runs disagreed on, each told what counts (a trial of the wording: the real fix is in the
  // rulebook's own questions, for every show, not here).
  const SHARP = {
    individualChallengeFinish: " Write it ONLY when a page lists the finishing order by name; never work it out.",
    votesReceived: " Add up every vote held this episode. When a page gives the tally (like 7-1-1), everyone who attended and isn't in it got 0.",
    votedFor: " If there were two votes this episode, write both, the first vote first.",
    wonTribeReward: " Only when the reward challenge was played in tribes or teams; when it was an individual challenge, leave this out for everyone.",
    chosenForReward: " Only people the winner picked to come along. The winner is never 'chosen'.",
  };
  if (flag("sharp")) for (const q of all) if (SHARP[q.key]) q.text += SHARP[q.key];
  // --reword: questions that can be read two ways, said so only one reading is left (the user, 2026-12-14: "won the reward
  // challenge" and "did not win reward but was chosen to participate in reward"). The whole question is replaced, not added
  // to: adding clauses made the runs worse (--sharp). A trial of the wording; the real home is the rulebook's own questions.
  const REWORD = {
    wonIndividualReward: "Did they WIN the reward challenge themselves (an individual challenge)?",
    chosenForReward: "Did they NOT win the reward challenge, but get chosen by the winner to take part in the reward?",
  };
  if (flag("reword")) for (const q of all) if (REWORD[q.key]) q.text = REWORD[q.key];
  const line = (q) =>
    inLink
      ? q.type === "yes"
        ? layout === "explicit"
          ? `${q.code} = ${q.text} (write ${q.code}y for yes, ${q.code}n for no, ${q.code}u if you couldn't establish it either way: one of the three for EVERY person)`
          : `${q.code} = ${q.text} (write ${q.code} for yes, ${q.code}u if you couldn't establish it either way; leave it out for no)`
        : q.type === "number"
          ? `${q.code} = ${q.text} (write ${q.code} then the number, like ${q.code}2; leave it out if unknown or it doesn't apply)`
          : q.type === "person"
            ? `${q.code} = ${q.text} (write ${q.code}- then that person's code, like ${q.code}-${pCodes[0]}; leave it out if unknown)`
            : `${q.text} One of: ${Object.entries(q.codes).map(([c, o]) => `${c} = ${o}`).join("; ")} (leave it out if it doesn't apply)`
      : q.type === "yes"
      ? `${q.code} = ${q.text} (write ${q.code} for yes, ${q.code}? if you couldn't establish it either way; leave it out for no)`
      : q.type === "number"
        ? `${q.code} = ${q.text} (write ${q.code} then the number, like ${q.code}2; leave it out if unknown or it doesn't apply)`
        : q.type === "person"
          ? `${q.code} = ${q.text} (write ${q.code}> then that person's code, like ${q.code}>${pCodes[0]}; leave it out if unknown)`
          : `${q.text} One of: ${Object.entries(q.codes).map(([c, o]) => `${c} = ${o}`).join("; ")} (leave it out if it doesn't apply)`;
  const mine = all.filter((q) => q.of === "person");
  const theirs = all.filter((q) => q.of === "episode");
  // --anchor: an address for each person and pair who could have left, for nobody, and for "can't find it".
  const anchor = flag("anchor") && inLink;
  const anchors = [];
  if (anchor) {
    const pairsOf = [];
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) pairsOf.push([people[i], people[j]]);
    const aCodes = codesFor(people.length + pairsOf.length + 2, 5);
    let n = 0;
    for (const name of people) anchors.push({ code: aCodes[n++], who: [name] });
    for (const pair of pairsOf) anchors.push({ code: aCodes[n++], who: pair });
    anchors.push({ code: aCodes[n++], who: [] });
    anchors.push({ code: aCodes[n++], who: null });
  }
  const addressOf = (a) => `${origin}/?r=${run}-${a.code}`;
  // --layout=person (each person, what's true of them; left out = no) | explicit (each person, EVERY yes/no question answered
  // y, n or u) | question (each question, who it's true of: how a recap tells it). A trial, measured with --agree: the long
  // JSON question makes ChatGPT answer every field for every person and was the steadiest; which short layout comes closest?
  const layout = arg("layout", "person");
  const byQuestion = (q) =>
    q.type === "yes"
      ? `${q.code} = ${q.text} (write ${q.code}= and the codes of everyone it's true for, commas between, like ${q.code}=${pCodes[0]},${pCodes[1]}; put ? after a person you couldn't establish it for; ${q.code}=0 when it's true of nobody)`
      : q.type === "number"
        ? `${q.code} = ${q.text} (write ${q.code}= and each person's code with their number, like ${q.code}=${pCodes[0]}2,${pCodes[1]}0; leave out a person it's unknown or doesn't apply for; ${q.code}=0 when that's everyone)`
        : q.type === "person"
          ? `${q.code} = ${q.text} (write ${q.code}= and each person's code, >, the other person's code, like ${q.code}=${pCodes[0]}>${pCodes[1]}; ${q.code}=0 when unknown for everyone)`
          : `${q.text} A line for each of these (the codes of everyone it's true for, or =0): ${Object.entries(q.codes).map(([c, o]) => `${c} = ${o}`).join("; ")}`;
  const explicit = (q) =>
    q.type === "yes" ? `${q.code} = ${q.text} (write ${q.code}y for yes, ${q.code}n for no, ${q.code}u if you couldn't establish it either way: one of the three for EVERY person)` : line(q);
  // --material=<file>: what a show's own source says, handed over inside the question (the Survivor wiki's episode guide and
  // voting history, fetched through its API: ChatGPT itself is refused by the wiki, a program isn't). A trial: does reading
  // what we hand it steady the answers more than telling it where to search?
  const material = arg("material")
    ? `\n\nSOURCE MATERIAL. The tables below are from the show's fan wiki as it stands now (${arg("material-credit", "the show's wiki, CC BY-SA")}). Read them first: they are the wiki's own record of each episode's challenges and every vote. Search the web only for what they don't settle.\n\n${fs.readFileSync(arg("material"), "utf8")}`
    : "";
  const text = [
    `Search the web for ${ctx.showName || row.name} season ${row.number}, episode ${episode}, and answer a fixed checklist about every person still in the game.`,
    "",
    "RULES, in order of importance:",
    "1. SEARCH. Do not answer from memory. Every answer must come from a page you actually read in this conversation.",
    `2. Leaving something out is a correct answer when it didn't happen. Use the ${inLink ? "u" : "?"} form when you could not establish it either way. Never guess.`,
    arg("layout") === "question"
      ? "3. EVERY QUESTION GETS AN ENTRY, in the order given, and for each one consider EVERY person on the list."
      : "3. EVERY PERSON GETS AN ENTRY, in the order given, including people nothing happened to" + (inLink ? "." : ` (write their code and a dash, like ${pCodes[0]}:-).`),
    ...(flag("certain")
      ? [
          // --certain (the user's own phrase, which worked for them before): no page count, keep going until near-certain of
          // each question, person and moment.
          "",
          "WHERE TO LOOK",
          ...(ctx.domains && ctx.domains.length ? [`Start with these sites, which cover this show episode by episode: ${ctx.domains.join(", ")}. Then search anywhere else that covers this exact episode.`] : []),
          "Keep searching and reading until you reach near-certain confidence for each question, each person and each moment. Don't stop at the first recap: a second and third page often settle what the first left out.",
          "",
          "HOW SURE",
          `If, after that, you still aren't near-certain of one answer, use the ${inLink ? "u" : "?"} form for it. Never guess.`,
        ]
      : flag("thorough")
      ? [
          // --thorough (the user, 2026-12-13: results varied between asks; "tell it to search X number of sites", "a handful of
          // trustworthy sites to begin with", "high confidence answers to all information"): the show's own research sites
          // (shows.research_domains, else the defaults: db/episode-research.js domainsFor), a floor on pages read, and a code
          // only where the pages agree.
          "",
          "WHERE TO LOOK",
          ...(ctx.domains && ctx.domains.length ? [`Start with these sites, which cover this show episode by episode: ${ctx.domains.join(", ")}. Then search anywhere else that covers this exact episode.`] : []),
          "Read at least three different pages about this exact episode before you answer, and keep reading until two of them agree on each thing you write.",
          "",
          "HOW SURE",
          `Write a code only when a page states it plainly and no other page you read says otherwise. If the pages disagree, or only hint at it, use the ${inLink ? "u" : "?"} form.`,
          "Before you reply, go through every person once more against the pages you read.",
        ]
      : ["Two or three good pages are enough."]),
    "",
    "The person asking has NOT watched the episode, so answer in codes only: no names and no words about what happened, in your reply or while you work. The codes themselves are safe to write: use every one that applies, the ones for leaving the game included.",
    "",
    ...(inLink
      ? [
          layout === "explicit"
            ? "Write the whole answer as ONE piece of text with no spaces, in this form: each person's code, an underscore, their answers with commas between; people joined by full stops. Every person gets an answer to every yes-or-no question."
            : "Write the whole answer as ONE piece of text with no spaces, in this form: each person's code, an underscore, their answers with commas between; people joined by full stops; a person nothing happened to is their code, an underscore and 0.",
          layout === "explicit"
            ? `For example: ${theirs.length ? "EP_CODE,CODE." : ""}${pCodes[0]}_CODEy,CODEn,CODE2.${pCodes[1]}_CODEn,CODEn`
            : `For example: ${theirs.length ? "EP_CODE,CODE." : ""}${pCodes[0]}_CODE,CODE.${pCodes[1]}_0`,
          "",
          "Then reply with ONLY these two lines and nothing else:",
          `Found Episode ${episode}'s full results with high confidence.`,
          ...(anchor
            ? [
                "## [Tap here to send the results back to Game Your Show](THE ADDRESS)",
                "",
                "THE ADDRESS is made in two steps:",
                "1. From the list \"Who left\" at the very end, take the ONE address beside the answer that matches who left the game in this episode, copied exactly.",
                "2. Straight after it write &a= and then your answer text, with nothing else added.",
                "",
                `Say "with high confidence" only when at least two pages you read agree; if just one does, the first line is: Found Episode ${episode}'s full results.`,
                `If you can't find a page about this exact episode, the two lines are: "I couldn't find Episode ${episode}'s results yet." and "## [Tap here to go back](the last address in the list)".`,
              ]
            : [
                `## [Tap here to send the results back to Game Your Show](${origin}/?r=${run}${flag("frag") ? "#" : "&"}a= followed at once by your answer text)`,
                "",
                `So the link's address starts ${origin}/?r=${run}${flag("frag") ? "#" : "&"}a= and ends with your answer, with nothing else added. Say "with high confidence" only when at least two pages you read agree; if just one does, the first line is: Found Episode ${episode}'s full results.`,
                `If you can't find a page about this exact episode, the two lines are: "I couldn't find Episode ${episode}'s results yet." and "## [Tap here to go back](${origin}/?r=${run}${flag("frag") ? "#" : "&"}a=NONE)".`,
              ]),
        ]
      : layout === "question"
        ? [
            "Go through the questions below ONE AT A TIME, in the order given, and for each one work out who it is true of. Every question gets an entry, even when the answer is nobody.",
            "Reply with ONLY one line and nothing else, in a code block, in this form (each question's code, an equals sign, the people it's true of with commas between; a space between questions):",
            `GYS-${run} CODE=PERSON,PERSON CODE=0 CODE=PERSON`,
            "If you can't find a source about this exact episode, reply with only:",
            `GYS-${run} NONE`,
          ]
        : [
            "Reply with ONLY one line and nothing else, in a code block, in this form (each person's code, a colon, their answers with commas between):",
            `GYS-${run} ${theirs.length ? "EP:CODE,CODE " : ""}PERSON:CODE,CODE PERSON:-`,
            "If you can't find a source about this exact episode, reply with only:",
            `GYS-${run} NONE`,
          ]),
    "",
    "People:",
    ...people.map((name, i) => `${pCodes[i]} = ${name}`),
    "",
    layout === "question" ? "The questions:" : "About each person:",
    ...mine.map(layout === "question" ? byQuestion : layout === "explicit" ? explicit : line),
    ...(theirs.length ? ["", layout === "question" ? "About the episode itself (write EP= and the codes that are true, or EP=0):" : `About the episode itself (after EP${inLink ? "_" : ":"}):`, ...theirs.map(line)] : []),
    ...(anchor
      ? [
          "",
          "Who left (step 1 of THE ADDRESS). One person left:",
          ...anchors.filter((a) => a.who && a.who.length === 1).map((a) => `${a.who[0]}: ${addressOf(a)}`),
          "",
          "Two people left:",
          ...anchors.filter((a) => a.who && a.who.length === 2).map((a) => `${a.who[0]} and ${a.who[1]}: ${addressOf(a)}`),
          "",
          `Nobody left in this episode: ${addressOf(anchors.find((a) => a.who && !a.who.length))}`,
          `You can't find a page about this exact episode: ${addressOf(anchors.find((a) => a.who === null))}`,
        ]
      : []),
  ].join("\n") + material;
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "real.txt"), text);
  fs.writeFileSync(
    path.join(out, "key.json"),
    JSON.stringify({ run, seasonId, episode, link: inLink, layout, anchors: anchor ? Object.fromEntries(anchors.map((a) => [a.code, a.who])) : null, people: Object.fromEntries(people.map((n, i) => [pCodes[i], n])), questions: all, skipped: { person: person.skipped, episode: [...ep.skipped, ...ep.asked.filter((q) => q.type !== "yes").map((q) => q.key)] } }, null, 2)
  );
  const parked = `${origin}/b/${briefCode(text)}`;
  fs.writeFileSync(path.join(out, "test.md"), [`# The real checklist in codes: ${row.name} ${row.number}, episode ${episode} (run ${run})`, "", `Park real.txt (POST /api/briefs), then open:`, "", chatLink(parked, "getting an episode's results"), "", "Paste the line back: `--decode=\"GYS-...\"` checks it."].join("\n"));
  console.log(`wrote ${out}: real.txt (${text.length} chars; ${people.length} people, ${mine.length} questions each, ${theirs.length} about the episode), key.json, test.md`);
  console.log(`left out (a code can't carry them): each person's ${person.skipped.join(", ") || "nothing"}; the episode's ${[...ep.skipped, ...ep.asked.filter((q) => q.type !== "yes").map((q) => q.key)].join(", ") || "nothing"}`);
  console.log(`real: ${parked}`);
}

async function pairs(pool, out) {
  const Research = require("../../db/episode-research.js");
  const row = (await pool.query("SELECT s.slug, s.name, ss.season_number AS number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId])).rows[0];
  if (!row) throw new Error(`no season ${seasonId}`);
  const ctx = await Research.resolveSeasonResearchContext(pool, row.slug, row.number, episode);
  const people = ctx.castNames;
  const run = code(4);
  // --say=plain | polished | polished-app: the words ChatGPT replies with around the link.
  const say = arg("say", "plain");
  const epWords = `Episode ${episode}`;
  const combos = [];
  for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) combos.push([people[i], people[j]]);
  const codes = codesFor(people.length + combos.length + 2, 5);
  const linkOf = (c) => `${origin}/?r=${run}-${c}`;
  let k = 0;
  const single = people.map((name) => ({ name, code: codes[k++] }));
  const double = combos.map((pair) => ({ pair, code: codes[k++] }));
  const nobody = codes[k++];
  const none = codes[k++];
  const text = [
    `Search the web for ${row.name} season ${row.number}, episode ${episode}.`,
    "Look for recaps and news posts about this exact episode. Never answer from earlier episodes or from memory.",
    "",
    "Find out who left the game in this episode.",
    "The person asking has NOT watched the episode, so answer with a link only: no names and no words about what happened, in your reply or while you work.",
    "",
    ...(say === "plain"
      ? [
          "Below is a link for every possible answer. Reply with ONLY these two lines and nothing else:",
          "Found it.",
          "[Continue](the ONE link that matches the whole answer, copied exactly as written below)",
        ]
      : [
          // The user, 2026-12-13: "Found it" and "Continue" should read finished: what was found and how sure, and a link that says
          // what the tap does. The link is a heading so it's big enough to hit. `--say=polished-app` names the app in it.
          "Below is a link for every possible answer. Reply with ONLY these two lines and nothing else:",
          `Found ${epWords}'s results with high confidence.`,
          `## [Tap here to send the results back${say === "polished-app" ? " to Game Your Show" : ""}](the ONE link that matches the whole answer, copied exactly as written below)`,
          "",
          `Say "with high confidence" only when at least two pages you read agree. If just one page says it, the first line is: Found ${epWords}'s results.`,
          `If you can't find a page about this exact episode, the two lines are: "I couldn't find ${epWords}'s results yet." and "## [Tap here to go back](the last link below)".`,
        ]),
    "",
    "Always exactly one link. If two people left, use their link from the second list, never two links.",
    "",
    "One person left:",
    ...single.map((x) => `${x.name}: ${linkOf(x.code)}`),
    "",
    "Two people left:",
    ...double.map((x) => `${x.pair[0]} and ${x.pair[1]}: ${linkOf(x.code)}`),
    "",
    `Nobody left in this episode: ${linkOf(nobody)}`,
    `You can't find a source about this exact episode: ${linkOf(none)}`,
  ].join("\n");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "pairs.txt"), text);
  fs.writeFileSync(
    path.join(out, "key.json"),
    JSON.stringify(
      {
        run,
        link: Object.fromEntries([
          ...single.map((x) => [`${run}-${x.code}`, x.name]),
          ...double.map((x) => [`${run}-${x.code}`, x.pair.join(" and ")]),
          [`${run}-${nobody}`, "(nobody left)"],
          [`${run}-${none}`, "(could not find it)"],
        ]),
      },
      null,
      2
    )
  );
  const parked = `${origin}/b/${briefCode(text)}`;
  fs.writeFileSync(path.join(out, "test.md"), [`# One link for the whole answer: ${row.name} ${row.number}, episode ${episode} (run ${run})`, "", "Park pairs.txt, then open:", "", chatLink(parked), "", "One Continue link only; what's after ?r= is in key.json."].join("\n"));
  console.log(`wrote ${out}: pairs.txt (${text.length} chars; ${single.length} people, ${double.length} pairs), key.json, test.md`);
  console.log(`pairs: ${parked}`);
}

/** A real-mode line read back into each person's answers ({ name, key: value }), with what couldn't be read. */
function decode(lineText, key) {
  const problems = [];
  let body = String(lineText).replace(/```/g, " ").replace(/\s+/g, " ").trim();
  // The link's spelling (--link): an address, or what's after a=. Put back into the line's: "." between people, "_" after a
  // person, "u" for couldn't tell, "-" before a person, "0" for nothing; whatever ChatGPT added after it (&utm_source) dropped.
  const inAddress = /[?&#]a=([^&#\s]+)/.exec(body);
  if (inAddress || key.link)
    body = `GYS-${key.run} ${(inAddress ? decodeURIComponent(inAddress[1]) : body)
      .split(".")
      .filter(Boolean)
      .map((part) => {
        const cut = part.indexOf("_");
        if (cut < 0) return part;
        const toks = part
          .slice(cut + 1)
          .split(",")
          .map((t) => (t === "0" ? "-" : /^[A-Z]{2}u$/.test(t) ? `${t.slice(0, 2)}?` : /^[A-Z]{2}-/.test(t) ? `${t.slice(0, 2)}>${t.slice(3)}` : t));
        return `${part.slice(0, cut)}:${toks.join(",")}`;
      })
      .join(" ")}`;
  if (!body.startsWith(`GYS-${key.run}`)) problems.push(`doesn't start with GYS-${key.run}`);
  const byCode = new Map();
  for (const q of key.questions) {
    if (q.codes) for (const [c, o] of Object.entries(q.codes)) byCode.set(c, { q, option: o });
    else byCode.set(q.code, { q });
  }
  const blank = (of) =>
    Object.fromEntries(key.questions.filter((q) => q.of === of).map((q) => [q.key, q.type === "yes" ? "no" : null]));
  const people = new Map(Object.entries(key.people).map(([c, name]) => [c, { name, ...blank("person") }]));
  const episode = blank("episode");
  const seen = new Set();
  if (/\bNONE\b/.test(body)) return { found: false, people: [], episode, problems };
  if (key.layout === "question") {
    // CODE=PERSON,PERSON : each question, who it's true of. A yes/no question with an entry is "no" for everyone it doesn't name.
    const names = (c) => people.get(c);
    for (const part of body.split(" ").slice(1)) {
      const eq = part.indexOf("=");
      if (eq < 0) continue;
      const c = part.slice(0, eq);
      const rest = part.slice(eq + 1).split(",").filter((t) => t && t !== "0");
      if (c === "EP") {
        for (const t of rest) byCode.get(t.slice(0, 2)) ? (episode[byCode.get(t.slice(0, 2)).q.key] = t.endsWith("?") ? "unknown" : "yes") : problems.push(`EP: no such code ${t}`);
        continue;
      }
      const hit = byCode.get(c);
      if (!hit) {
        problems.push(`no such question: ${c}`);
        continue;
      }
      seen.add(c);
      for (const t of rest) {
        const who = names(t.slice(0, 3));
        const tail = t.slice(3);
        if (!who) problems.push(`${c}: no such person ${t}`);
        else if (hit.option) who[hit.q.key] = hit.option;
        else if (hit.q.type === "yes") who[hit.q.key] = tail === "?" ? "unknown" : "yes";
        else if (hit.q.type === "number") /^\d+$/.test(tail) ? (who[hit.q.key] = Number(tail)) : problems.push(`${c}: ${t} has no number`);
        else if (hit.q.type === "person") {
          const other = key.people[tail.replace(/^>/, "")];
          if (!other) problems.push(`${c}: ${t} names nobody`);
          else if (!who[hit.q.key]) who[hit.q.key] = other;
        }
      }
    }
    const asked = key.questions.filter((q) => q.of === "person").flatMap((q) => (q.codes ? Object.keys(q.codes) : [q.code]));
    const missed = asked.filter((c) => !seen.has(c));
    if (missed.length) problems.push(`${missed.length} of ${asked.length} questions have no entry`);
    return { found: true, people: [...people.values()], episode, problems };
  }
  // People are found by their own codes before a colon, wherever the reply put its spaces and commas (ChatGPT wrote commas
  // between people once, and a space inside one person's answers: 2026-12-13).
  const marks = [...body.matchAll(/([A-Z0-9]{2,3}):/g)].filter((m) => m[1] === "EP" || people.has(m[1]));
  marks.forEach((m, i) => {
    const who = m[1];
    const target = who === "EP" ? episode : people.get(who);
    seen.add(who);
    const rest = body.slice(m.index + m[0].length, i + 1 < marks.length ? marks[i + 1].index : body.length);
    for (const tok of rest.split(/[,\s]+/).filter((t) => t && t !== "-")) {
      const hit = byCode.get(tok.slice(0, 2));
      const tail = tok.slice(2);
      if (!hit) problems.push(`${who}: no such code ${tok}`);
      else if (hit.option) target[hit.q.key] = hit.option;
      else if (hit.q.type === "yes") target[hit.q.key] = tail === "?" || tail === "u" ? "unknown" : tail === "" || tail === "y" ? "yes" : tail === "n" ? "no" : (problems.push(`${who}: ${tok}`), "unknown");
      else if (hit.q.type === "number") /^\d+$/.test(tail) ? (target[hit.q.key] = Number(tail)) : problems.push(`${who}: ${tok} has no number`);
      else if (hit.q.type === "person") {
        const other = key.people[tail.replace(/^>/, "")];
        if (!other) problems.push(`${who}: ${tok} names nobody`);
        else if (target[hit.q.key] && target[hit.q.key] !== other) (target[`${hit.q.key}Also`] = other), problems.push(`${who}: two answers for ${hit.q.key} (${target[hit.q.key]}, ${other})`);
        else target[hit.q.key] = other;
      }
    }
  });
  for (const c of people.keys()) if (!seen.has(c)) problems.push(`no entry for ${c} (${key.people[c]})`);
  // The cross-check (--anchor): who the address says left, picked by name, against who the coded answers say left. They
  // disagree when ChatGPT put an answer on the wrong person's code: the whole answer is refused.
  const picked = key.anchors && new RegExp(`[?&]r=${key.run}-([A-Z0-9]+)`).exec(String(lineText));
  if (key.anchors) {
    const said = picked ? key.anchors[picked[1]] : undefined;
    const coded = [...people.values()].filter((p) => p.leftTheGame === "yes").map((p) => p.name).sort();
    if (said === undefined) problems.push("REFUSED: the address has no who-left part from the list");
    else if (said === null) problems.push("it says it couldn't find the episode");
    else if (JSON.stringify([...said].sort()) !== JSON.stringify(coded)) problems.push(`REFUSED: the address says ${said.join(" and ") || "nobody"} left, the answers say ${coded.join(" and ") || "nobody"}`);
  }
  return { found: true, people: [...people.values()], episode, problems };
}

async function compare(pool, out) {
  const key = JSON.parse(fs.readFileSync(path.join(out, "key.json"), "utf8"));
  const got = decode(decodeLine, key);
  console.log(got.problems.length ? `could not read: ${got.problems.join("; ")}` : "read whole, every code known");
  if (!got.found) return console.log("it says it found nothing");
  const stored = (
    await pool.query(
      `SELECT er.payload, er.source, er.researched_at FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
       WHERE ss.id = $1 AND er.episode_number = $2 AND er.withdrawn_at IS NULL AND jsonb_array_length(COALESCE(er.payload->'castaways', '[]'::jsonb)) > 0
       ORDER BY er.researched_at DESC LIMIT 1`,
      [key.seasonId, key.episode]
    )
  ).rows[0];
  if (!stored) return console.log(JSON.stringify(got, null, 2));
  console.log(`against the newest stored answer (${stored.source}, ${stored.researched_at.toISOString()}):`);
  const was = new Map((stored.payload.castaways || []).map((c) => [String(c.name).toLowerCase(), c]));
  let same = 0;
  let differ = 0;
  for (const p of got.people) {
    const old = was.get(p.name.toLowerCase());
    if (!old) {
      console.log(`  ${p.name}: not in the stored answer`);
      continue;
    }
    for (const q of key.questions.filter((x) => x.of === "person")) {
      if (!(q.key in old)) continue;
      const a = p[q.key];
      const b = old[q.key];
      const alike = a === b || (a == null && b == null) || (q.type === "number" && (a ?? 0) === (b ?? 0)) || (typeof a === "string" && typeof b === "string" && a.toLowerCase() === b.toLowerCase());
      if (alike) same++;
      else {
        differ++;
        console.log(`  ${p.name} · ${q.key}: codes say ${JSON.stringify(a)}, stored ${JSON.stringify(b)}`);
      }
    }
  }
  console.log(`${same} answers the same, ${differ} differ`);
}

async function askBot() {
  const BOT = "http://127.0.0.1:8765";
  const times = Number(arg("times", "3"));
  const log = arg("log");
  const say = (line) => {
    console.log(line);
    if (log) fs.appendFileSync(log, `${line}\n`);
  };
  // --inline=<file>: the question's own text in the message, under --opener, in place of a parked page: for trying a wording
  // before parking it (ChatGPT reads no page, so it isn't the real path; --bot=<any label> names the run).
  const inline = arg("inline") ? fs.readFileSync(arg("inline"), "utf8") : null;
  const opener = arg("opener", NEUTRAL);
  for (const c of arg("bot").split(",")) {
    const prompt = inline ? `${opener}\n\n${inline}` : arg("opener") ? `${opener} ${origin}/b/${c}` : lineFor(`${origin}/b/${c}`);
    for (let i = 1; i <= times; i++) {
      const t0 = Date.now();
      let reply;
      try {
        const res = await fetch(`${BOT}/ask`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-API-Key": process.env.LLM_BROWSER_API_KEY || "" },
          body: JSON.stringify({ provider: "chatgpt", prompt, search: true, max_wait: 280, keepalive: true }),
          signal: AbortSignal.timeout(300_000),
        });
        const body = JSON.parse((await res.text()).trim() || "{}");
        reply = body.response != null ? `[${body.provider}] ${String(body.response).trim()}` : `FAILED: ${body.detail || res.status}`;
      } catch (e) {
        reply = `FAILED: ${e.message}`;
      }
      say(`--- ${c} #${i} (${Math.round((Date.now() - t0) / 1000)} s)\n${reply}`);
    }
  }
}

/** --agree=<log> --label=<the --bot label in it>: every reply under that label, read with <out>/key.json: how many of each
 *  person's answers every run gave the same, and each run's count of couldn't-tell. For comparing two wordings. */
function agreement() {
  const key = JSON.parse(fs.readFileSync(path.join(out, "key.json"), "utf8"));
  const label = arg("label");
  const runs = fs
    .readFileSync(arg("agree"), "utf8")
    .split(/^--- /m)
    .filter((part) => part.startsWith(`${label} #`))
    // The bot answers through Codex when its ChatGPT is signed out, without saying so anywhere but here: those aren't counted.
    .filter((part) => /^\[chatgpt\]/m.test(part) || (console.log(`  not ChatGPT's, left out: ${part.split("\n")[0]}`), false))
    .map((part) => decode(part.slice(part.indexOf("\n") + 1).replace(/^\[chatgpt\]\s*(Plain text)?/i, ""), key))
    .filter((r) => r.found && r.people.length);
  const qs = key.questions.filter((q) => q.of === "person");
  let all = 0;
  let same = 0;
  const split = [];
  for (const name of Object.values(key.people))
    for (const q of qs) {
      const vals = runs.map((r) => JSON.stringify((r.people.find((p) => p.name === name) || {})[q.key] ?? null));
      all++;
      if (new Set(vals).size === 1) same++;
      else split.push(`${name} · ${q.key}: ${vals.join(" | ")}`);
    }
  const unknowns = runs.map((r) => r.people.reduce((n, p) => n + Object.values(p).filter((v) => v === "unknown").length, 0));
  console.log(`${label}: ${runs.length} runs read; ${same} of ${all} answers the same in every run; couldn't-tell per run: ${unknowns.join(", ")}`);
  for (const line of split) console.log(`  ${line}`);
}

(async () => {
  if (arg("agree")) return agreement();
  if (arg("bot")) return await askBot();
  const pool = new Pool({ connectionString: DB_URL });
  try {
    if (decodeLine) return await compare(pool, out);
    if (flag("real")) return await real(pool, out);
    if (flag("pairs")) return await pairs(pool, out);
    const season = (
      await pool.query(
        "SELECT s.name AS show, ss.season_number AS number FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1",
        [seasonId]
      )
    ).rows[0];
    if (!season) throw new Error(`no season ${seasonId}`);
    const cast = (await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [seasonId])).rows.map((r) => r.name);
    if (!cast.length) throw new Error("that season has no cast");

    const run = code(4);
    const who = `${season.show} season ${season.number}, episode ${episode}`;
    const search = [
      `Search the web for ${who}.`,
      "Look for recaps and news posts about this exact episode. Never answer from earlier episodes or from memory.",
    ];
    // Signed out, ChatGPT left "Left the game" off both people who left (2026-12-13): the first wording ("never write ... how
    // anyone left") read as a ban on that code too. So: words are what's banned, and the codes are said to be safe.
    const quiet =
      "The person asking has NOT watched the episode, so answer in codes and links only: no names and no words about what happened, in your reply or while you work. The codes themselves are safe to write: use every one that applies, the one for leaving the game included.";

    // --- link: who went home, as one link back ---
    const personCodes = codesFor(cast.length, 5);
    const linkOf = (c) => `${origin}/?r=${run}-${c}`;
    const none = code(5);
    const linkText = [
      ...search,
      "",
      "Find out who left the game in this episode.",
      quiet,
      "",
      "Below is one link for each person in the season. Reply with ONLY these two lines and nothing else:",
      "Found it.",
      "[Continue](the link beside the person who left, copied exactly as written below)",
      "",
      "If more than one person left, give a line with a link for each. If you can't find a source about this exact episode, use the last link.",
      "",
      ...cast.map((name, i) => `${name}: ${linkOf(personCodes[i])}`),
      `Could not find it: ${linkOf(none)}`,
    ].join("\n");

    // --- codes: an episode's results as one short line ---
    const pCodes = codesFor(cast.length, 3);
    const mCodes = codesFor(moments.length + 1, 2);
    const leftCode = mCodes[moments.length];
    const codesText = [
      ...search,
      "",
      "Find out who left the game in this episode, and which of the moments below happened to whom.",
      quiet,
      "",
      "Each person and each moment has a code. Reply with ONLY one line and nothing else, in a code block, in this form:",
      `GYS-${run} PERSON=MOMENT,MOMENT PERSON=MOMENT`,
      `For example: GYS-${run} ${pCodes[0]}=${mCodes[0]} ${pCodes[1]}=${mCodes[1]},${leftCode}`,
      "List only people something happened to. If you can't find a source about this exact episode, reply with only:",
      `GYS-${run} NONE`,
      "",
      "People:",
      ...cast.map((name, i) => `${pCodes[i]} = ${name}`),
      "",
      "Moments:",
      ...moments.map((m, i) => `${mCodes[i]} = ${m}`),
      `${leftCode} = Left the game`,
    ].join("\n");

    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, "link.txt"), linkText);
    fs.writeFileSync(path.join(out, "codes.txt"), codesText);
    fs.writeFileSync(
      path.join(out, "key.json"),
      JSON.stringify(
        {
          run,
          season: who,
          link: Object.fromEntries([...cast.map((name, i) => [`${run}-${personCodes[i]}`, name]), [`${run}-${none}`, "(could not find it)"]]),
          codes: {
            people: Object.fromEntries(cast.map((name, i) => [pCodes[i], name])),
            moments: Object.fromEntries([...moments.map((m, i) => [mCodes[i], m]), [leftCode, "Left the game"]]),
          },
        },
        null,
        2
      )
    );
    const tests = [
      { id: "link", text: linkText, task: "finding out who went home" },
      { id: "codes", text: codesText, task: "getting an episode's results" },
    ].map((t) => ({ ...t, code: briefCode(t.text), open: chatLink(`${origin}/b/${briefCode(t.text)}`, t.task) }));
    fs.writeFileSync(
      path.join(out, "test.md"),
      [
        `# The phone test: ${who} (run ${run})`,
        "",
        "Each question must be parked first: signed in on the site, POST /api/briefs with {\"text\": <the file's text>}.",
        "Then, on an iPhone and on an Android phone, signed OUT of ChatGPT (a private tab), open each link.",
        "",
        ...tests.flatMap((t) => [
          `## ${t.id} (${t.id}.txt, parked at ${origin}/b/${t.code})`,
          "",
          t.open,
          "",
          ...(t.id === "link"
            ? [
                "- Signed in on the web the question waits for a tap on Send; signed out and in the ChatGPT app it sends itself.",
                "- Did the question send by itself, or did you have to tap Send?",
                "- Did ChatGPT ask you to sign in before answering?",
                "- Did it name anyone or say what happened (in the answer, or in the grey working-out text)?",
                "- Is \"Continue\" a link you can tap? Any warning (\"Check this link is safe\")? What does it say?",
                "- After the tap: did the app open, and what's after ?r= in the address? (key.json says whose code it is.)",
              ]
            : [
                "- Did it reply with one short line starting GYS-, and nothing else?",
                "- Did it name anyone or say what happened anywhere?",
                "- How easy was the line to copy (is there a Copy button on the block)?",
                "- Send the line back to check it against key.json.",
              ]),
          "",
        ]),
      ].join("\n")
    );
    console.log(`wrote ${out}: link.txt (${linkText.length} chars), codes.txt (${codesText.length} chars), key.json, test.md`);
    for (const t of tests) console.log(`${t.id}: ${origin}/b/${t.code}`);
  } finally {
    await pool.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
