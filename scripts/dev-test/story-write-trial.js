// Dev-only: can somebody's own ChatGPT WRITE an episode's five questions, and send them home in a link? The other half of story-ask-trial.js (which see: the same account, the same caution).
//
//   node scripts/dev-test/story-write-trial.js [--only=scrubs] [--runs=1] [--by=site|codex] [--show]
//
// tests/fixtures/story-asks.json's "writes": a show, the episode they're about to watch, whether it's aired (then ChatGPT could know what happens, and mustn't let on), and whether the book's
// allowed. Prints the five as they came home. Whether they're good, and whether one gives anything away, is for whoever reads them.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { makeClaims } = require("../../src/lib/game/formats/answer-codes.js");
const { addressIn, by } = require("./ask-chatgpt.js");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const { writes } = JSON.parse(fs.readFileSync(path.join(__dirname, "../../tests/fixtures/story-asks.json"), "utf8"));

function words({ show, season, next, aired, book, who, home }) {
  return [
    `Some friends are about to watch ${show}, season ${season}, episode ${next}. Write five yes-or-no questions for them to answer before they watch.`,
    "",
    "RULES, in order of importance:",
    `1. Search for what has happened up to episode ${next - 1}, and for what this show does again and again. ${aired ? `Do NOT read about episode ${next} or anything after it. You may already know what happens: do not use it, and do not ask anything somebody would only think to ask if they knew.` : "Nobody has seen the next one, so nobody knows."}`,
    ...(book === undefined ? [] : [book ? "2. There is a book: you may use what is in it, and the friends know that." : "2. There is a book, and these friends have not read it: ask nothing you only know from the book, and name nobody who has not been on screen yet."]),
    `${book === undefined ? 2 : 3}. Each asks ONE thing that somebody watching could point at when it happens. Never an opinion (kind, funny, jealous, closer), never two things in one question, never a thing that is certain or that could not happen.`,
    `${book === undefined ? 3 : 4}. The first three are big enough that a recap would mention them. The last two are small things they would only catch by watching: something said, eaten, dropped, worn, a habit of somebody's.`,
    `${book === undefined ? 4 : 5}. Eleven words or fewer, in plain words, each starting with Does or Do. Name somebody in most of them: ${who.join(", ")}.`,
    "",
    "Then reply with ONLY these two lines and nothing else:",
    `Five questions for Episode ${next}.`,
    "## [Tap here to send them to Game Your Show](THE ADDRESS)",
    "",
    "THE ADDRESS is made in two steps:",
    `1. Copy this exactly: ${home}`,
    "2. Straight after it write &q= and the five questions in order: an underscore for each space, one full stop between a question and the next, no question marks, and only letters, digits and underscores otherwise (write J.D. as JD and Dr. Cox as Dr_Cox).",
  ].join("\n");
}
/** A name as the show writes it: the address can't carry its full stops. */
const named = (q, who) => who.filter((n) => n.includes(".")).reduce((t, n) => t.replace(new RegExp(`\\b${n.replace(/\./g, "").replace(/ /g, " ")}\\b`, "g"), n), q);

(async () => {
  const mine = writes.filter((w) => !opt("only") || w.show.toLowerCase().includes(opt("only").toLowerCase())).flatMap((w) => Array.from({ length: Number(opt("runs", 1)) }, () => w));
  for (const w of mine) {
    const book = makeClaims({ claims: [{ id: "x", text: "x" }] });
    const prompt = words({ ...w, home: `https://www.gameyourshow.com/?r=${book.run}-${book.anchors[0].code}` });
    if (process.argv.includes("--show")) {
      console.log(`${prompt}\n`);
      continue;
    }
    const t = Date.now();
    const said = await by(opt("by", "site"))(prompt);
    const link = addressIn(said, book.run);
    const qs = (/[&?]q=([^&)]*)/.exec((link ?? "").replace(/\\/g, ""))?.[1] ?? "").split(".").filter(Boolean).map((q) => `${named(q.replace(/_/g, " ").trim(), w.who)}?`);
    console.log(`${w.show} ${w.season}x${w.next}${w.book === undefined ? "" : w.book ? " (the book too)" : " (no book)"}: ${link ? `${/\s/.test(link) ? "BROKEN" : "whole"}, ${link.length} long` : `NO LINK: ${said.slice(0, 200)}`}, ${Math.round((Date.now() - t) / 1000)} s\n${qs.map((q, i) => `   ${i < 3 ? "big  " : "small"} ${q}`).join("\n")}`);
  }
})();
