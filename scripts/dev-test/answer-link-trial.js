// Dev-only: does ChatGPT write the results link whole? The question an episode's link asks (src/lib/game/formats/answer-codes.js) put to
// THIS PC's bot (127.0.0.1:8765 only, never production's) several times over, and each address it writes read back. For trying a
// change to the question's words against the words before it, on the same people (the user, 2026-12-16: a space in the middle of an
// address cut the link short).
//
//   node scripts/dev-test/answer-link-trial.js [--runs=6] [--old=<an earlier answer-codes.js>] [--only=old|new] [--log=<file>]
//        [--show="The Traitors (Australia, Network 10)" --season=3 --episode=1 --checklist=<json, default The Traitors Australia 3's as production asked it>
//         --people="A B,C D" --others="E F,..."]
//
// The bot reads a reply's words, not its links' addresses, so the address is asked for as a line of code instead of a link: the string
// is the same, only how it's shown differs. Each run prints: whole or broken (a space or line break inside, cut short), its length,
// whether it can be used, how many questions were answered; then each way's totals, and how far its runs agree with each other.
// Nothing is saved but --log.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const RUNS = Number(opt("runs", 6)), LOG = opt("log", "");
const list = (v) => v.split(",").map((x) => x.trim()).filter(Boolean);
const NEW = require("../../src/lib/game/formats/answer-codes.js");
const OLD = opt("old", "") ? require(path.resolve(opt("old"))) : null;
const data = JSON.parse(fs.readFileSync(path.resolve(opt("checklist", path.join(__dirname, "..", "..", "tests", "fixtures", "link-checklist-traitors.json"))), "utf8"));
const ask = {
  show: opt("show", "The Traitors (Australia, Network 10)"), season: Number(opt("season", 3)), episode: Number(opt("episode", 1)), origin: "https://www.gameyourshow.com/r",
};
const people = list(opt("people", "Claudia Bonifazio,Luke Packham,Rachael Evren,Lawson Mahoney,Tully Smyth"));
const others = list(opt("others", "Cam Merchant,Kween Kong,Shane Gould,Manaaki Hoepo,Cosima De Vito,Henry Nicholson,Gamble Breaux,Ian Dickson,Rob Farnham,Alvin Quah,AJ Antonios,Alex Nation,Josh Packham,Rhys Nicholson,Krissy Marsh,Keira Maguire,Kirby Bentley"));

async function bot(prompt) {
  const res = await fetch("http://127.0.0.1:8765/ask", { method: "POST", headers: { "Content-Type": "application/json", "X-API-Key": process.env.LLM_BROWSER_API_KEY || "" }, body: JSON.stringify({ provider: "chatgpt", prompt, search: true }) });
  const body = JSON.parse((await res.text()).trim());
  if (body.detail) throw new Error(JSON.stringify(body.detail).slice(0, 200));
  return body.response ?? "";
}

(async () => {
  const ways = [...(OLD ? [["old", OLD]] : []), ["new", NEW]].filter(([w]) => !opt("only", "") || opt("only") === w);
  const out = Object.fromEntries(ways.map(([w]) => [w, []]));
  for (let i = 0; i < RUNS; i++)
    for (const [way, C] of ways) {
      const book = C.makeBook({ checklist: data.checklist, episodeFields: data.episodeFields || [], exitMethods: data.exitMethods, people, others });
      const q = C.buildQuestion(book, ask).replace("## [Tap here to send the results back to Game Your Show](THE ADDRESS)", "`THE ADDRESS` (as a line of code, not a link)");
      const t = Date.now();
      try {
        const reply = await bot(q);
        const at = reply.indexOf(`${ask.origin}/?r=${book.run}`);
        const tail = at < 0 ? "" : reply.slice(at).replace(/[`\s]+$/, "");
        const link = /^\S*/.exec(tail)[0].replace(/[`)]+$/, "");
        const broken = at < 0 ? "no address" : /\s/.test(tail.split(/\n\s*\n/)[0]) ? "broken" : "whole";
        const read = NEW.readAnswer(book, link);
        const said = read.people.map((p) => Object.entries(p).filter(([k, v]) => k !== "name" && v !== "unknown" && v != null).map(([k, v]) => `${p.name}|${k}|${v}`)).flat();
        const junk = (link.match(/null|none|unknown/gi) || []).length;
        out[way].push({ broken, ok: read.ok, length: link.length, said });
        console.log(`${way} ${i + 1}: ${broken}, ${link.length} long, ${read.ok ? "usable" : `refused (${read.refused ?? "not found"})`}, ${said.length} answers, ${junk} junk, ${Math.round((Date.now() - t) / 1000)} s`);
        if (LOG) fs.appendFileSync(LOG, JSON.stringify({ way, i, reply, book }) + "\n");
      } catch (e) {
        console.log(`${way} ${i + 1}: the bot failed: ${e.message}`);
      }
    }
  for (const [way, runs] of Object.entries(out)) {
    if (!runs.length) continue;
    // How alike its runs are: of what any run said about a question, how often the runs that answered it agree with the most common.
    const by = new Map();
    for (const r of runs.filter((x) => x.ok)) for (const s of r.said) { const k = s.slice(0, s.lastIndexOf("|")); by.set(k, [...(by.get(k) ?? []), s]); }
    let same = 0, all = 0;
    for (const v of by.values()) { const c = {}; for (const x of v) c[x] = (c[x] || 0) + 1; same += Math.max(...Object.values(c)); all += v.length; }
    const avg = (f) => Math.round(runs.reduce((n, r) => n + f(r), 0) / runs.length);
    console.log(`\n${way}: ${runs.filter((r) => r.broken === "whole").length} of ${runs.length} whole, ${runs.filter((r) => r.ok).length} usable, ${avg((r) => r.length)} long on average, ${avg((r) => r.said.length)} answers, ${all ? Math.round((100 * same) / all) : 0}% agreement between runs`);
  }
})();
