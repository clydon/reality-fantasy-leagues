// Dev-only: a season as a show's night in the guests lab reads it (src/new/dev/guests-lab/glass.ts; docs/PLAN-guests.md, "A show's night"): tonight's
// tiles by the rule, unedited, whoever's still in, what really happened, and what trivia can ask. Reads a local database whose seasons have their
// results, read only; writes .ui-atlas/hourglass/<key>.json, which git ignores (it has real people's names and their pictures' addresses).
//   node scripts/dev-test/glass-seasons.js --db=restore_r5_base [--only=survivor-51-12]
// The nights are in NIGHTS, below. `offered` in the file: every question the rulebook gives, how often it happens and what it's worth.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { callOffers } = jiti("../../src/lib/game/show-calls.ts");
const { momentsFor } = require("../../src/lib/game/formats/rulebook-moments.js");
const G = jiti("../../src/new/dev/guests-lab/glass.ts");
const env = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
const url = /^AUTH_DATABASE_URL=["']?([^"'\r\n]+)/m.exec(env)[1].trim().replace(/\/[^/?]+(\?|$)/, `/${arg("db", "restore_r5_base")}$1`);
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error("A local database only");

const NIGHTS = {
  "survivor-51-3": ["Survivor", 51, 3],
  "survivor-51-12": ["Survivor", 51, 12],
  "survivor-51-13": ["Survivor", 51, 13],
  "traitors-au-6": ["The Traitors", 3, 6],
  "challenge-42-9": ["The Challenge", 42, 9],
  "below-deck-13-7": ["Below Deck", 13, 7],
  // A premiere: nothing of its own yet, so how often things happen is the show's last season's (the third number).
  "traitors-us-6-1": ["The Traitors", 6, 1, 5],
  // Teams of two, no votes, and not one result: only what its rulebook says of it.
  "amazing-race-39-4": ["The Amazing Race", 39, 4],
};
/** How each moment's asked and told, as our bot has answered (moment-words-ask.js --json): .ui-atlas/hourglass/words/<file>.json. */
const WORDS = { "Below Deck": "bd", "The Traitors": "tr", "The Challenge": "ch", Survivor: "sv", "The Amazing Race": "ar" };
const wordsOf = (show) => {
  const f = path.join(ROOT, ".ui-atlas/hourglass/words", `${WORDS[show]}.json`);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {};
};
const most = (p) => (p == null ? 0 : typeof p === "number" ? Math.abs(p) : Math.abs(p.exclusive ?? p.shared ?? 0));

async function night(db, [show, season, ep, past]) {
  const q = async (sql, ...v) => (await db.query(sql, v)).rows;
  const [s] = await q(
    `select s.id, s.episode_count, r.blocks, r.compiled, r.aliases, r.phase_starts from show_seasons s join shows w on w.id = s.show_id
       join rulebooks r on r.season_id = s.id and r.status = 'in_force' where w.name = $1 and s.season_number = $2`,
    show,
    season
  );
  const cast = await q("select name, goes_by, photo_url, tribe_name from season_cast where season_id = $1 order by sort_order, name", s.id);
  const all = await q("select episode_number ep, kind, castaway_name who, method, event_type ev, units from season_decisions where season_id = $1 and status = 'accepted' and kind in ('event', 'elimination', 'group')", s.id);
  const [when] = await q("select runtime_min from season_episodes where season_id = $1 and number = $2", s.id, ep);
  const bank = await q("select episode, kind, question, options, answer, why from trivia_questions where season_id = $1 and status = 'live' and episode < $2 and made_after < $2 order by made_after, episode", s.id, ep);
  const lastSeason = past ? await q("select d.episode_number ep, d.kind, d.castaway_name who, d.method, d.event_type ev, d.units from season_decisions d join show_seasons s on s.id = d.season_id join shows w on w.id = s.show_id where w.name = $1 and s.season_number = $2 and d.status = 'accepted' and d.kind in ('event', 'elimination')", show, past) : [];
  const before = past ? lastSeason : all.filter((d) => d.ep < ep);
  const of = new Set(before.map((d) => d.ep)).size;
  const ev = (m) => s.aliases?.events?.[m] ?? m;
  // A way out is stored by its name, by its own id or by the format's.
  const wayNames = (id) => {
    const w = s.blocks.waysOut.find((x) => x.id === id || s.aliases?.exits?.[x.id] === id);
    return [id, w?.name, w && s.aliases?.exits?.[w.id]].filter(Boolean).map((x) => x.toLowerCase());
  };
  const wayId = (id) => s.blocks.waysOut.find((x) => x.id === id || s.aliases?.exits?.[x.id] === id)?.id ?? id;
  const left = (d, ids) => d.kind === "elimination" && ids.some((id) => wayNames(id).includes(d.method.toLowerCase()));
  const did = (d, ids) => d.kind === "event" && ids.includes(d.ev);
  const worth = (ids) => Math.max(0, ...ids.map((id) => most(s.blocks.points?.[id] ?? s.compiled.events.find((e) => e.id === id)?.defaultPoints)));
  const gone = new Set((past ? [] : before).filter((d) => d.kind === "elimination").map((d) => d.who));
  const inIt = cast.filter((c) => !gone.has(c.name));
  const merged = s.phase_starts?.merged != null && ep >= s.phase_starts.merged;
  const group = (n) => all.filter((d) => d.kind === "group" && d.who === n && d.ep < ep).sort((a, b) => a.ep - b.ep).at(-1)?.method ?? cast.find((c) => c.name === n)?.tribe_name ?? null;
  const groups = merged ? [] : [...new Set(inIt.map((c) => group(c.name)).filter(Boolean))].sort();
  const usual = { moments: {}, out: 0 };
  for (const d of before) if (d.kind === "event") usual.moments[d.ev] = (usual.moments[d.ev] ?? 0) + 1 / of;
  const offers = callOffers({ blocks: s.blocks, episode: ep, lastEpisode: s.episode_count, phaseStarts: s.phase_starts ?? {}, groups, scored: [], aliases: s.aliases, usual, people: inIt.length });
  const eps = (f) => new Set(before.filter(f).map((d) => d.ep)).size;
  const seg = (id) => s.blocks.segments.find((x) => x.id === id);
  const winIds = (id) => [`${id}Won`, `${id}GroupWon`, `${id}First`].flatMap((m) => [m, ev(m)]);
  const about = (o) => {
    if (o.form === "leaves") return { seen: eps((d) => left(d, o.ways)), people: 1, worth: worth(o.ways.map(wayId)) };
    const ids = o.form === "wins" ? winIds(o.segment) : o.moments;
    const n = eps((d) => did(d, ids));
    // Two against each other with the loser out: worth whichever is more.
    const lose = o.form === "wins" && seg(o.segment)?.decidedBy === "headToHead" ? s.blocks.waysOut.filter((w) => w.cause?.segment === o.segment).map((w) => w.id) : [];
    return { seen: n, people: n ? before.filter((d) => did(d, ids)).length / n : 0, worth: Math.max(worth([...o.moments, o.scoreMoment].filter(Boolean)), worth(lose)) };
  };
  const last = s.episode_count === ep;
  const every = (id) => {
    const x = id && seg(id);
    return !!x && (x.often === "everyEpisode" || (x.often === "onePhase" && last && x.phase === "finale"));
  };
  const words = wordsOf(show);
  // What's won and who goes are the offers'; everything else anybody could be named for is a deed.
  const taken = new Set(offers.filter((o) => o.form === "wins" || o.form === "leaves").flatMap((o) => [...o.moments, ...(o.form === "wins" ? winIds(o.segment) : o.ways.map(wayId))]));
  const deeds = momentsFor(s.blocks)
    // Never what only a secret role can do ("As a Traitor, voted out..."): naming who does it would name them.
    .filter((m) => !/^as an? /i.test(m.label) && m.reliability !== "patchy" && !m.from.finale && !m.from.wayOut && !taken.has(m.id) && !taken.has(ev(m.id)) && words[m.id])
    .map((m) => {
      const xs = before.filter((d) => did(d, [ev(m.id)]));
      const n = new Set(xs.map((d) => d.ep)).size;
      return { id: m.id, label: m.label, words: words[m.id], about: { seen: n, people: n ? xs.length / n : 0, worth: worth([m.id]) } };
    });
  const win = s.blocks.waysOut.find((w) => /win/i.test(w.means ?? ""));
  const ending = last && win ? { ask: `Who wins ${show}?`, about: { seen: 0, people: 1, worth: worth([win.id]) } } : null;
  const among = { people: inIt.length, groups: groups.length };
  const tiles = G.tilesOf(offers, about, of, every, deeds, ending, s.blocks.segments, among);
  // Everything else a rulebook knows of a person is Other's, what's happened most first: what else is won, what people do, the other ways out.
  const named = new Set(tiles.map((t) => t.id.replace(/^deed:/, "")));
  const rest = offers.filter((o) => o.form === "wins" && !tiles.some((t) => t.id === o.id)).map((o) => ({ id: o.id, did: `won ${o.segmentName.replace(/^the /i, "")}`, seen: about(o).seen, out: false }));
  const outs = offers.filter((o) => o.form === "leaves" && tiles.some((t) => t.id === o.id)).flatMap((o) => o.ways.map(wayId));
  const ways = s.blocks.waysOut.filter((w) => !outs.includes(w.id) && !/win|end/i.test(w.means ?? "") && words[w.id]).map((w) => ({ id: w.id, did: words[w.id].did, seen: eps((d) => left(d, [w.id])), out: true }));
  const others = [...rest, ...deeds.filter((d) => !named.has(d.id)).map((d) => ({ id: d.id, did: d.words.did, seen: d.about.seen, out: false })), ...ways].sort((a, b) => b.seen - a.seen);
  const other = (d) => others.find((o) => d.kind === "event" && (d.ev === ev(o.id) || d.ev === o.id));
  // What happened, and what trivia counts, by the names people go by.
  const firsts = cast.map((c) => c.goes_by || /[“"](.*?)[”"]/.exec(c.name)?.[1].split(" ").at(-1) || c.name.split(" ")[0]);
  const short = new Map(cast.map((c, i) => [c.name, firsts.filter((f) => f === firsts[i]).length > 1 && !c.goes_by ? `${firsts[i]} ${c.name.split(" ").at(-1)[0]}` : firsts[i]]));
  const tonight = all.filter((d) => d.ep === ep);
  const truth = Object.fromEntries(
    tiles.map((t) => {
      const o = offers.find((x) => x.id === t.id);
      const mine = (d) => (t.id === "ending" ? left(d, [win.id]) : t.id.startsWith("deed:") ? did(d, [ev(t.id.slice(5))]) : t.out ? left(d, o.ways) : did(d, o.form === "wins" ? winIds(o.segment) : o.moments));
      const xs = tonight.filter(mine).map((d) => d.who);
      return [t.id, t.how === "group" ? [...new Set(xs.map(group))] : [...new Set(xs)].map((n) => short.get(n))];
    })
  );
  const stats = momentsFor(s.blocks)
    .filter((m) => !m.from.wayOut && !m.from.finale && m.reliability !== "patchy")
    .map((m) => ({ id: m.id, label: m.label, often: !/^as an? /i.test(m.label) && (!m.from.custom || s.blocks.customMoments?.find((x) => x.id === m.id)?.counted === "eachTime"), n: Object.fromEntries(inIt.map((c) => [short.get(c.name), before.filter((d) => did(d, [ev(m.id)]) && d.who === c.name).reduce((t, d) => t + Number(d.units ?? 1), 0)])) }))
    .filter((m) => Object.values(m.n).some((n) => n > 1));
  return {
    show: s.blocks.show ?? show, season, ep, last, minutes: when?.runtime_min ?? 60, people: s.blocks.cast.plural ?? "people", group: s.blocks.cast.groups?.singular ?? null,
    cast: inIt.map((c) => ({ n: c.name, s: short.get(c.name), p: c.photo_url, g: merged ? null : group(c.name) })),
    groups, tiles, others, truth, tonight: tonight.filter(other).map((d) => ({ id: other(d).id, did: other(d).did, who: short.get(d.who) })), stats, bank,
    offered: offers.filter((o) => o.form !== "own").map((o) => { const a = about(o); return `${o.question} (${o.form}; ${a.seen} of ${of} episodes; worth ${a.worth})`; }),
  };
}

(async () => {
  const pool = new Pool({ connectionString: url, max: 1, options: "-c default_transaction_read_only=on" });
  const out = path.join(ROOT, ".ui-atlas/hourglass");
  fs.mkdirSync(out, { recursive: true });
  const only = arg("only", "");
  for (const [key, at] of Object.entries(NIGHTS)) {
    if (only && !only.split(",").includes(key)) continue;
    const f = await night(pool, at);
    fs.writeFileSync(path.join(out, `${key}.json`), JSON.stringify(f, null, 1));
    console.log(`\n${f.show}, season ${f.season}, episode ${f.ep}: ${f.cast.length} in, ${f.minutes} minutes, ${f.groups.length} groups, ${f.stats.length} counts for trivia, ${f.bank.length} in the bank`);
    for (const t of f.tiles) console.log(`  ${String(t.size).padStart(3)}  ${t.label.padEnd(22)} ${t.ask}  [${t.how}; ${t.seen.join(" of ")}]  tonight: ${f.truth[t.id].join(", ") || "nobody"}`);
    console.log(`       Other: ${f.others.slice(0, 8).map((o) => `${o.did} (${o.seen})`).join(", ")}${f.others.length > 8 ? `, and ${f.others.length - 8} more` : ""}`);
    if (f.tonight.length) console.log(`       tonight: ${f.tonight.map((x) => `${x.who} ${x.did}`).join(", ")}`);
  }
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
