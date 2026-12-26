// Dev-only: a question ChatGPT couldn't tell among eight, asked by itself: does it find it then? (the user, 2026-12-26: "for things that are not reliable we can one by one ask gpt or community
// settle"). The other two trials' account and caution (ask-chatgpt.js).
//
//   node scripts/dev-test/story-one-trial.js [--only=scrubs-306] [--about=peeves,coffee] [--runs=1] [--by=site|codex] [--show]
//
// Asks each of tests/fixtures/story-asks.json's "ones" alone, looking for a transcript first, and answered by picking one of three addresses whole (nothing to write, so nothing to break).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { makeClaims } = require("../../src/lib/game/formats/answer-codes.js");
const { by } = require("./ask-chatgpt.js");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const { ones, episodes } = JSON.parse(fs.readFileSync(path.join(__dirname, "../../tests/fixtures/story-asks.json"), "utf8"));

function words({ show, season, episode, q, at }) {
  return [
    `Search the web for ${show} season ${season}, episode ${episode}, and find out ONE thing about it: ${q}`,
    "",
    "RULES, in order of importance:",
    "1. SEARCH, and read whole pages. Look for this episode's transcript first, then its page on the show's own wiki, then full recaps. Do not answer from memory.",
    `2. ONLY episode ${episode}. A page can cover several episodes, or the book: something from any other one is not an answer.`,
    "3. YES when a page shows it happened. NO when it is something said out loud and the transcript leaves it out, or when a page says otherwise. A transcript can't show what is only seen (somebody eating, dropping or wearing something, who is in the background): unless a page describes it, you can't tell. Never guess.",
    "",
    "Then reply with ONLY one of these three lines, copied exactly, and nothing else:",
    `If yes: \`${at.y}\``,
    `If no: \`${at.n}\``,
    `If you can't tell: \`${at.u}\``,
  ].join("\n");
}
(async () => {
  const n = new Map();
  for (const o of ones.filter((x) => (!opt("only") || x.of === opt("only")) && (!opt("about") || opt("about").split(",").some((w) => x.q.toLowerCase().includes(w)))))
    for (let i = 0; i < Number(opt("runs", 1)); i++) {
      const e = episodes.find((x) => x.id === o.of);
      const books = ["y", "n", "u"].map((k) => [k, makeClaims({ claims: [{ id: k, text: k }] })]);
      const at = Object.fromEntries(books.map(([k, b]) => [k, `https://www.gameyourshow.com/?r=${books[0][1].run}-${b.anchors[0].code}`]));
      const prompt = words({ ...e, q: o.q, at });
      if (process.argv.includes("--show")) return console.log(prompt);
      const t = Date.now();
      const said = await by(opt("by", "site"))(prompt);
      const got = Object.keys(at).find((k) => said.includes(at[k])) ?? "-";
      const so = o.is === null ? "?" : o.is ? "y" : "n";
      const mark = got === "-" ? "NO LINK" : got === "u" ? "couldn't tell" : so === "?" ? "says it knows" : got === so ? "right" : "WRONG";
      n.set(mark, (n.get(mark) ?? 0) + 1);
      console.log(`${mark.padEnd(14)} ${got} (${so})  ${String(Math.round((Date.now() - t) / 1000)).padStart(3)} s  ${o.of}  ${o.q}${got === "-" ? `  ${said.slice(0, 160).replace(/\s+/g, " ")}` : ""}`);
    }
  console.log([...n].map(([m, c]) => `${c} ${m}`).join(", "));
})();
