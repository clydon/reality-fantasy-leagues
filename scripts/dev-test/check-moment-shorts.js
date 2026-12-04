// Dev-only check of a show's column names (docs/PLAN-watch-along-split.md W7; docs/design-round/watch-split-spec.md, "Column names
// everyone can read"): every rulebook the app ships (the built-in Survivor, Traitors and Challenge blocks, the library's researched
// ones, and the test samples) as its stats table's chips (src/lib/stats/show.ts showChips, every moment as if someone had it), then
// for each column:
//   short   the moment's short name (rulebook-moments.js shortOf, or research's own), flagged when it doesn't read alone under its
//           chip: an abbreviation ("TC", "Pts/ep") or a phrase cut off part-way ("Received votes" of "...and survived"), the rule
//           src/lib/stats/words.ts shortFlags states (and the research prompt asks for)
//   head    the column's head as the tables draw it (fullWords: the label less the chip's words), drawn in Chromium at the calm
//           table's width at --width (the name column 128 px, the rest shared, 66 px at least) in its type (11.5 px, three lines),
//           flagged "head cut" when it needs more than three lines (the sorted column shows whole; the others end in "...")
//
//   node scripts/dev-test/check-moment-shorts.js [--width=390] [--only=survivor,below-deck] [--out=<dir>] [--strict]
// Writes nothing to the database and needs no server. --out keeps the drawn sheet (chips.html) and its picture (chips.png) there.
// Prints each rulebook's chips with every flagged column, then a count; --strict exits 1 when anything is flagged (the shorts are
// research's to write, so a flag is a note for the desk, not a broken build).
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { open } = require("./browser");
const { BUILT_IN_BLOCKS } = require("../../src/lib/game/formats/blocks/index.js");
const { LIBRARY } = require("../../src/lib/game/formats/library/index.js");
const SAMPLES = require("../../tests/fixtures/rulebook-samples.js");
const { showChips } = jiti("../../src/lib/stats/show.ts");
const { fullWords, shortFlags } = jiti("../../src/lib/stats/words.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WIDTH = Number(arg("width", "390"));
const ONLY = arg("only", "") ? arg("only", "").split(",") : null;
const OUT = arg("out", "");
const STRICT = args.includes("--strict");

const books = [
  ...Object.entries(BUILT_IN_BLOCKS).map(([id, b]) => ({ id, blocks: b.blocks, aliases: b.aliases })),
  ...Object.entries(LIBRARY).map(([id, b]) => ({ id, blocks: b.blocks })),
  ...Object.entries(SAMPLES).map(([id, b]) => ({ id: `sample:${id}`, blocks: b.blocks ?? b })),
].filter((b) => b.blocks && (!ONLY || ONLY.includes(b.id)));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

(async () => {
  const rows = [];
  for (const b of books) {
    const keyOf = (id) => b.aliases?.[id] ?? id;
    let chips;
    try {
      chips = showChips(b.blocks, keyOf, () => true);
    } catch (e) {
      console.log(`  FAIL ${b.id}: its chips don't build (${e.message})`);
      continue;
    }
    for (const c of chips) for (const col of c.cols) rows.push({ book: b.id, chip: c.label, id: col.id, short: col.short, label: col.label, head: fullWords(col.label, c.label), flags: shortFlags(col.short, col.label, c.label) });
  }

  // The heads as the calm table draws them: the name column 128 px and a 16 px gutter, as many columns as fit at 66 px sharing the rest.
  const fit = Math.max(1, Math.floor((WIDTH - 128 - 16) / 66));
  const colW = Math.floor((WIDTH - 128 - 16) / fit);
  const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:12px 16px;background:#16141d;color:#f4f2f8;font:14px system-ui,sans-serif}
    h2{font-size:15px;margin:18px 0 6px} .chip{display:inline-block;border-radius:99px;background:#f4f2f8;color:#16141d;padding:4px 12px;font-weight:600;margin:4px 0}
    .heads{display:flex;flex-wrap:wrap;gap:6px 0} .h{width:${colW}px;box-sizing:border-box;padding:0 6px 0 4px;text-align:right;font-size:11.5px;font-weight:600;line-height:1.15;overflow-wrap:anywhere;color:#a7a3b3}
    .h.bad{color:#ff6b6b} .h span{display:block}
  </style>${(() => {
    let out = "";
    let book = null;
    let chip = null;
    for (const [i, r] of rows.entries()) {
      if (r.book !== book) out += `${chip !== null ? "</div>" : ""}<h2>${esc(r.book)}</h2>`, (book = r.book), (chip = null);
      if (r.chip !== chip) out += `${chip !== null ? "</div>" : ""}<div class="chip">${esc(r.chip)}</div><div class="heads">`, (chip = r.chip);
      out += `<div class="h" data-i="${i}"><span>${esc(r.head)}</span></div>`;
    }
    return out + (chip !== null ? "</div>" : "");
  })()}`;
  const { page, close } = await open({ width: WIDTH, height: 900, motion: "off" });
  try {
    await page.setContent(html);
    const lines = await page.$$eval(".h span", (els) => els.map((e) => Math.round(e.getBoundingClientRect().height / (11.5 * 1.15))));
    lines.forEach((n, i) => {
      rows[i].lines = n;
      if (n > 3) rows[i].flags.push("head cut");
    });
    if (OUT) {
      fs.mkdirSync(OUT, { recursive: true });
      await page.$$eval(".h", (els, bad) => els.forEach((e, i) => bad.includes(i) && e.classList.add("bad")), rows.flatMap((r, i) => (r.flags.length ? [i] : [])));
      fs.writeFileSync(path.join(OUT, "chips.html"), await page.content());
      await page.screenshot({ path: path.join(OUT, "chips.png"), fullPage: true });
    }
  } finally {
    await close();
  }

  let flagged = 0;
  let book = null;
  for (const r of rows) {
    if (r.book !== book) console.log(`\n${(book = r.book)}  (${rows.filter((x) => x.book === book).length} columns)`);
    if (!r.flags.length) continue;
    flagged++;
    console.log(`  FLAG ${r.chip} · ${r.id}: ${r.flags.join(", ")}  short "${r.short}"  head "${r.head}" (${r.lines} lines)  label "${r.label}"`);
  }
  console.log(`\n${rows.length} columns in ${books.length} rulebooks at ${WIDTH} px (${fit} columns of ${colW} px); ${flagged} flagged${OUT ? `; drawn in ${path.join(OUT, "chips.png")}` : ""}`);
  if (STRICT && flagged) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
