// Picking by the numbers, Phase 5's matrix (docs/PLAN-player-stats.md: "no screen hand-made"): every library rulebook (and the
// built-in Survivor, Traitors and Challenge) against every base game Start a game offers (src/lib/game/start-gallery bases.json),
// what each move's Pick · Stats leads on (src/lib/stats/lead.ts): a table on a column, a moment's track record, or nothing. So a new
// show or game shape can't fall through: whatever leads is counted in that show's own keys and named in its own words, a pick that
// asks who stays or goes leads on that show's danger moments where it has any, and a question nothing informs pretends nothing.
// A base's question names a moment of its example show ("cried", "idolFound"); a real game names one of its own show's, so here
// each such question is asked about the show's own moments in turn. `MATRIX=1 npm test` prints the table. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const L = jiti("../src/lib/stats/lead.ts");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { partWord } = require("../src/lib/game/formats/rulebook-schema.js");
const { rulebookFor } = require("../src/lib/game/formats/blocks/index.js");
const Spec = require("../src/lib/game/game-spec/index.js");
const { BASES } = require("../src/lib/game/start-gallery/index.js");

const LIBRARY = path.join(__dirname, "..", "src", "lib", "game", "formats", "library");
const books = [
  ...fs.readdirSync(LIBRARY).filter((f) => f.endsWith(".rulebook.json")).map((f) => {
    const r = JSON.parse(fs.readFileSync(path.join(LIBRARY, f), "utf8"));
    return { name: f.replace(".rulebook.json", ""), blocks: r.blocks ?? r, aliases: r.aliases?.events ?? {} };
  }),
  ...["survivor", "traitors", "challenge"].map((id) => {
    const r = rulebookFor(id);
    return { name: id, blocks: r.blocks, aliases: r.aliases?.events ?? {} };
  }),
];
const games = BASES.filter((b) => b.spec).map((b) => ({ id: b.id, spec: Spec.fullSpec(b.spec) }));

/** The keys a column may count: the show's own moments under its aliases, and the game's points and parts lasted. */
const keysOf = (ctx) => new Set([...ctx.moments.map((m) => ctx.keyOf(m.id)), "points", "GP"]);

function leadsFor(book) {
  const moments = momentsFor(book.blocks);
  const ctx = { moments, keyOf: (id) => book.aliases[id] ?? id, part: partWord(book.blocks), game: "A game" };
  const out = [];
  for (const g of games) {
    const moves = [];
    // The move that picks people (a draft, a pick, a lineup): from how the game scores them.
    if (g.spec.get?.by === "draft" || g.spec.get?.by === "pick") moves.push({ what: `${g.spec.get.by}`, lead: L.leadOfMove(g.spec, ctx) });
    for (const q of g.spec.ask ?? []) {
      // A question about a moment asks it of this show's own moments (the first one counted, and one tagged danger if any).
      const own = q.settle?.by === "moment" ? [moments.find((m) => !m.off), moments.find((m) => (m.tags ?? []).includes("danger"))].filter(Boolean) : [null];
      for (const m of own) {
        const asked = m ? { ...q, settle: { ...q.settle, moment: m.id } } : q;
        moves.push({ what: `${q.answer}:${q.settle?.by}${q.settle?.take ? `/${q.settle.take}` : ""}`, lead: L.leadOfQuestion(asked, ctx) });
      }
    }
    out.push({ game: g.id, moves });
  }
  return { ctx, out };
}

test("every rulebook × every base game: each move leads on a table, a track record or nothing, in that show's own keys and words", () => {
  const rows = [];
  for (const book of books) {
    const { ctx, out } = leadsFor(book);
    const keys = keysOf(ctx);
    const words = new Set(ctx.moments.flatMap((m) => [m.short, m.label]));
    for (const { game, moves } of out) {
      for (const { what, lead } of moves) {
        assert.ok(["table", "track", "none"].includes(lead.kind), `${book.name} ${game} ${what}`);
        if (lead.kind === "none") {
          assert.ok(lead.why, `${book.name} ${game} ${what}: says why`);
          rows.push([book.name, game, what, "none", lead.why]);
          continue;
        }
        const col = lead.col;
        for (const k of Object.keys(col.of)) assert.ok(keys.has(k), `${book.name} ${game} ${what}: counts "${k}", not one of this show's keys`);
        // Its name is the show's own moment's (or the generic words lead.ts writes for a sum: In danger, Points, the part's word).
        const generic = /^(In danger|Safe|Kept safe|Big wins|Pts\/[a-z]+|[A-Z][a-z]+ lasted|[A-Z][a-z]+s)$/.test(col.short) || col.id === "GP";
        assert.ok(words.has(col.short) || generic, `${book.name} ${game} ${what}: "${col.short}" isn't this show's word`);
        rows.push([book.name, game, what, lead.kind, `${col.short} (${col.better === "lower" ? "fewest" : "most"} first)`]);
      }
    }
  }
  if (process.env.MATRIX) for (const r of rows) console.log(r.join(" | "));
  assert.ok(rows.length > books.length * games.length / 2);
});

test("who stays or goes leads on the show's danger moments wherever it has any, and says why where it hasn't", () => {
  for (const book of books) {
    const { ctx, out } = leadsFor(book);
    const danger = ctx.moments.some((m) => !m.off && (m.tags ?? []).includes("danger"));
    const pool = out.find((x) => x.game === "pool").moves[0].lead;
    if (danger) {
      assert.equal(pool.kind, "table", book.name);
      assert.equal(pool.col.better, "lower", `${book.name}: a survival pick, fewest times in danger first`);
    } else assert.equal(pool.kind, "none", `${book.name}: no danger moments, so nothing pretends`);
    const out1 = out.find((x) => x.game === "sheet").moves.find((m) => m.what === "person:results/out").lead;
    if (danger) assert.equal(out1.col.better, "higher", `${book.name}: who goes home, most often in danger first`);
  }
});

test("a question nothing informs shows nothing: a secret role, the show's calls, trivia, the couch's majority, a ticket, a fact", () => {
  for (const book of books) {
    const { out } = leadsFor(book);
    for (const game of ["calls", "trivia", "majority", "quote"]) for (const m of out.find((x) => x.game === game).moves) assert.equal(m.lead.kind, "none", `${book.name} ${game} ${m.what}`);
    for (const m of out.find((x) => x.game === "props").moves.filter((x) => x.what.startsWith("ticket"))) assert.equal(m.lead.kind, "none");
  }
});

test("a game scored by its moments leads on that game's own points a part; outlasting, on parts lasted in the show's word", () => {
  for (const book of books) {
    const { ctx, out } = leadsFor(book);
    assert.equal(out.find((x) => x.game === "fantasy").moves[0].lead.col.id, "points/part", book.name);
    const last = out.find((x) => x.game === "outlast").moves[0].lead.col;
    assert.equal(last.label, `${ctx.part.plural.charAt(0).toUpperCase()}${ctx.part.plural.slice(1)} lasted`, book.name);
  }
});
