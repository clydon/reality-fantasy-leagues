// Dev-only: real NFL plays of every kind, for the field view's play-animation mock (.impeccable/mocks/field-plays; the user,
// 2026-11-30: "mock some beautiful animations that are unique to different plays ... rushes, throws, penalties, kicks,
// interceptions, fumbles"). Reads ESPN's public scoreboard and summaries for --dates (a week's games), picks the first play
// that fits each kind below (a run for a first down, a loss, a long touchdown run, a short pass with yards after the catch,
// a deep one, a touchdown pass, an incompletion, a sack, an interception, a lost fumble, punts, kickoffs, field goals, flags,
// a safety, a timeout, a kneel), and writes them with each game's two sides (ids, codes, colours, names) as
// `window.FIELD_DATA` in --out. A kind no game had is listed as missing. No app server, no database, nothing stored but the file.
//
//   node scripts/dev-test/mock-field-plays-data.js [--dates=20261126-20261130] [--out=.impeccable/mocks/field-plays/data.js]
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DATES = arg("dates", "20261126-20261130");
const OUT = path.resolve(arg("out", ".impeccable/mocks/field-plays/data.js"));
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const UA = { "User-Agent": "GameYourShow/1.0" };

/** Each kind: a test on the play (its type, words, yards, ends). The first match across the week's games wins. */
const T = (p) => p.type?.text ?? "";
const KINDS = [
  ["rush-first", (p) => T(p) === "Rush" && p.statYardage >= 6 && p.statYardage <= 14 && p.end?.down === 1 && /(left|right) (end|tackle|guard)/.test(p.text)],
  ["rush-loss", (p) => T(p) === "Rush" && p.statYardage <= -2 && !/kneels|FUMBLE/i.test(p.text)],
  ["rush-td", (p) => T(p) === "Rushing Touchdown" && p.statYardage >= 12],
  ["pass-short", (p) => T(p) === "Pass Reception" && /pass short (left|right)/.test(p.text) && p.statYardage >= 6 && p.statYardage <= 14 && p.yardsAfterCatch >= 3],
  ["pass-deep", (p) => T(p) === "Pass Reception" && /pass deep/.test(p.text) && p.statYardage >= 28 && !/PENALTY/i.test(p.text)],
  ["pass-td", (p) => T(p) === "Passing Touchdown" && /pass deep/.test(p.text) && p.statYardage >= 20],
  ["incomplete", (p) => T(p) === "Pass Incompletion" && /pass incomplete deep/.test(p.text) && !/PENALTY/i.test(p.text)],
  ["sack", (p) => T(p) === "Sack" && p.statYardage <= -6 && !/FUMBLE/i.test(p.text)],
  ["interception", (p) => /Interception/i.test(T(p)) && /INTERCEPTED/.test(p.text) && /for \d+ yards/.test(p.text.split("INTERCEPTED")[1] ?? "")],
  ["fumble-lost", (p) => /Fumble Recovery \(Opponent\)/i.test(T(p)) && /FUMBLES/.test(p.text)],
  ["punt-return", (p) => T(p) === "Punt" && / to [A-Z]{2,4} -?\d+ for \d{2} yards/.test(p.text) && !/PENALTY|fair catch|Touchback/i.test(p.text)],
  ["punt-fair", (p) => T(p) === "Punt" && /fair catch/i.test(p.text) && !/PENALTY/i.test(p.text)],
  ["kickoff-touchback", (p) => T(p) === "Kickoff" && /Touchback/.test(p.text) && !/PENALTY/i.test(p.text)],
  ["kickoff-return", (p) => T(p) === "Kickoff" && / for \d{2} yards/.test(p.text) && !/PENALTY|Touchback/i.test(p.text)],
  ["fg-good", (p) => T(p) === "Field Goal Good" && /(4\d|5\d) yard field goal/.test(p.text)],
  ["fg-missed", (p) => T(p) === "Field Goal Missed" && /Wide (Right|Left)/i.test(p.text)],
  ["flag-wiped", (p) => /PENALTY on [A-Z]{2,4}-/.test(p.text) && /No Play/.test(p.text) && /pass (short|deep) \w+ to .+ for \d+ yards/.test(p.text)],
  ["flag-presnap", (p) => /^(\([^)]*\) )?PENALTY on [A-Z]{2,4}-[^,]+, False Start/.test(p.text)],
  ["safety", (p) => /SAFETY/.test(p.text) && /(sacked|tackled| for -?\d+ yards)/.test(p.text)],
  ["timeout", (p) => T(p) === "Timeout"],
  ["kneel", (p) => /kneels/.test(p.text)],
];

const days = (() => {
  const [a, b] = DATES.split("-");
  const out = [];
  const d = new Date(`${a.slice(0, 4)}-${a.slice(4, 6)}-${a.slice(6, 8)}T12:00:00Z`);
  const end = new Date(`${(b ?? a).slice(0, 4)}-${(b ?? a).slice(4, 6)}-${(b ?? a).slice(6, 8)}T12:00:00Z`);
  for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10).replace(/-/g, ""));
  return out;
})();

(async () => {
  const events = [];
  for (const day of days) {
    const j = await fetch(`${ESPN}/scoreboard?dates=${day}`, { headers: UA }).then((r) => r.json());
    for (const e of j.events ?? []) if (e.status?.type?.state !== "pre") events.push(String(e.id));
  }
  const picked = new Map();
  const games = {};
  for (const event of events) {
    if (picked.size === KINDS.length) break;
    const j = await fetch(`${ESPN}/summary?event=${event}`, { headers: UA }).then((r) => r.json());
    const sides = (j.header?.competitions?.[0]?.competitors ?? []).map((c) => ({
      id: String(c.id), home: c.homeAway === "home", abbr: c.team?.abbreviation, color: c.team?.color, alt: c.team?.alternateColor, name: c.team?.displayName, short: c.team?.shortDisplayName,
    }));
    const seen = new Set();
    const plays = [...(j.drives?.previous ?? []), ...(j.drives?.current ? [j.drives.current] : [])].flatMap((d) => d.plays ?? []).filter((p) => !seen.has(p.id) && seen.add(p.id));
    plays.forEach((p, i) => {
      for (const [kind, test] of KINDS) {
        if (picked.has(kind) || !p.text) continue;
        let ok = false;
        try { ok = test(p); } catch { ok = false; }
        if (!ok) continue;
        games[event] = { event, sides };
        const keep = (q) => q && ({
          type: q.type?.text, text: q.text, period: q.period?.number, clock: q.clock?.displayValue, scoring: !!q.scoringPlay,
          awayScore: q.awayScore, homeScore: q.homeScore, statYardage: q.statYardage, yardsAfterCatch: q.yardsAfterCatch ?? null,
          start: q.start && { down: q.start.down, distance: q.start.distance, yardLine: q.start.yardLine, team: q.start.team?.id, text: q.start.downDistanceText },
          end: q.end && { down: q.end.down, distance: q.end.distance, yardLine: q.end.yardLine, team: q.end.team?.id, text: q.end.downDistanceText },
          penalty: q.penalty ? { yards: q.penalty.yards, type: q.penalty.type?.text, status: q.penalty.status?.slug } : null,
        });
        picked.set(kind, { kind, event, ...keep(p), next: keep(plays.slice(i + 1).find((x) => x.start?.down != null || /Kickoff|Extra|Two/i.test(x.type?.text ?? ""))) });
      }
    });
  }
  const order = KINDS.map(([k]) => k);
  const plays = order.filter((k) => picked.has(k)).map((k) => picked.get(k));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `// Real NFL plays (ESPN), written by scripts/dev-test/mock-field-plays-data.js ${new Date().toISOString().slice(0, 10)}.\nwindow.FIELD_DATA = ${JSON.stringify({ games, plays }, null, 1)};\n`);
  console.log(`${events.length} games read · ${plays.length} of ${KINDS.length} kinds · ${OUT}`);
  const missing = order.filter((k) => !picked.has(k));
  if (missing.length) console.log(`missing: ${missing.join(", ")}`);
  for (const p of plays) console.log(`  ${p.kind.padEnd(18)} ${p.text.slice(0, 110)}`);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
