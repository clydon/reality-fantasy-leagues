// A kept final read again (src/lib/server/sports/finals.ts saveFinals' corrections) keeps the plays a part of the game reads when none
// are kept yet. Release 1.1's checks (scripts/dev-test/check-part-settle.js): lane 6 part 41 kept a part game's plays at its final from
// then on, but a final kept before it (or one whose plays' read failed when it was kept) was read again unchanged, its checked_at
// moved and nothing more, so its "1st half" question stayed unsettled past the read again that was to heal it.
// On a stand-in database: each query answered by what it asks, the writes recorded.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { saveFinals } = jiti("../src/lib/server/sports/finals.ts");

const LEAGUE = "football/nfl";
const EVENT = "401";
const final = { final: true, sides: [{ id: "12", score: 20 }, { id: "4", score: 17 }], lines: { 9: { PYDS: 210 } }, people: { 9: { team: "12", position: "QB" } } };
const plays = [{ id: "p1", period: 1, homeScore: 7, awayScore: 0 }];

/** A stand-in database: a final kept at lines_at, due its read again; `kept` whether its plays are kept, `part` whether a part reads it. */
function standIn({ kept, part }) {
  const writes = [];
  const db = {
    async query(sql, params = []) {
      if (/WHERE f\.final AND f\.lines IS NULL/.test(sql)) return { rows: [], rowCount: 0 };
      if (/CROSS JOIN LATERAL/.test(sql)) return { rows: [{ provider: "espn", league: LEAGUE, event_id: EVENT, lines: final.lines, people: final.people, shape: null, read_error: null }], rowCount: 1 };
      if (/^UPDATE sports_events SET checked_at/.test(sql.trim())) return writes.push("checked"), { rows: [], rowCount: 1 };
      if (/SELECT 1 FROM sports_plays/.test(sql)) return { rows: kept ? [{ "?column?": 1 }] : [], rowCount: kept ? 1 : 0 };
      if (/JOIN leagues l/.test(sql)) return { rows: part ? [{ "?column?": 1 }] : [], rowCount: part ? 1 : 0 };
      if (/INSERT INTO sports_plays/.test(sql)) return writes.push(["plays", params[2], JSON.parse(params[3])]), { rows: [], rowCount: 1 };
      if (/UPDATE sports_events SET lines/.test(sql)) return writes.push("corrected"), { rows: [], rowCount: 1 };
      throw new Error(`unexpected query: ${sql.slice(0, 80)}`);
    },
  };
  let asked = 0;
  const provider = { id: "espn", name: "ESPN", game: async () => final, plays: async () => (asked++, plays) };
  return { db, provider, writes, asked: () => asked };
}

test("a final read again unchanged keeps the plays a part reads when none are kept (release 1.1)", async () => {
  const s = standIn({ kept: false, part: true });
  const out = await saveFinals({ db: s.db, providers: [s.provider] });
  assert.equal(out.corrected, 0, "nothing corrected: the box is the same");
  assert.deepEqual(s.writes, ["checked", ["plays", EVENT, plays]], "read again, then its plays kept");
});

test("a final read again unchanged with its plays kept asks for none", async () => {
  const s = standIn({ kept: true, part: true });
  await saveFinals({ db: s.db, providers: [s.provider] });
  assert.deepEqual(s.writes, ["checked"]);
  assert.equal(s.asked(), 0, "the provider's plays never asked");
});

test("a final no part reads keeps no plays when it's read again", async () => {
  const s = standIn({ kept: false, part: false });
  await saveFinals({ db: s.db, providers: [s.provider] });
  assert.deepEqual(s.writes, ["checked"]);
  assert.equal(s.asked(), 0, "the provider's plays never asked");
});
