/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: one made-up couch (Alex, Riley, Jordan, Sam; Casey only watches) on every kind of show there is, so a show's pages can be drawn on each at the
// points where the show changes. Each show brings its own rulebook, cast, photos and art from a local copy of the site; WHAT HAPPENED IS MADE UP
// (made-up-season.js, seeded: the same again every time), because most of these are partway through for whoever looks. Two are as they happened, on the
// user's word that they've finished them: Survivor 51 and The Traitors: New Blood (REAL below; never add another without asking).
//
//   AUTH_DATABASE_URL=.../restore_shows node scripts/dev-test/every-show-world.js up --source=restore_shows [--only=dance,race] [--stage=whole|on|draft]
//   node scripts/dev-test/every-show-world.js down
//   (--mid=2: `on` that many episodes in, whatever the show's own middle.)
//   (--at=<folder> keeps another database's world beside it, for a before and an after: .ui-atlas/every-show is where it's kept without one)
//
//   whole   the season over. Alex has seen the finale, Riley the episode where the show changed, Jordan the middle, Sam Episode 1, Casey nothing
//   on      partway: results in through the show's `mid`, the next one in four days. Alex, Riley and Casey up to date, Jordan one behind, Sam three
//   draft   before it starts: a draft in turns six picks in
//
// Sign in as zt_es_alex ... zt_es_casey (zt-pass-12345). Writes .ui-atlas/every-show/world.json: { [key]: { [stage]: { seasonId, episodes, marks,
// change, leagues } } }. What a season's rulebook could say of its shape and doesn't yet is said here (`says`, `partner`), as the desk would. zt rows only (zt-es- slugs, zt_es_ people); a local database only. What a real season's copy lacks comes from
// .ui-atlas/every-show/fill-<key>.json (ignored): { decisions: [[ep, kind, name, method]] }.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { madeUp } = require("./made-up-season");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
const OUT = arg("at", path.join(".ui-atlas", "every-show"));
const PEOPLE = ["alex", "riley", "jordan", "sam", "casey"];
const PLAYS = ["alex", "riley", "jordan", "sam"];
const PASSWORD = "zt-pass-12345";
const Cap = (w) => w[0].toUpperCase() + w.slice(1);
const DAY = 86_400_000;
const nameList = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** Titles anybody could give a night of television. */
const TITLES = ["First Impressions", "The Long Way Round", "No Going Back", "A Quiet Word", "All or Nothing", "Say It to My Face", "Under Pressure", "The Short Straw", "Nothing to Lose", "A Closer Look", "Change of Plans", "One Last Time", "Better Than That", "Second Thoughts", "What Did You Expect", "Hold Your Nerve"];

/**
 * The shows. `eps`: how many episodes; `mid`: the middle; `change`: the first episode after the show changes; `quiet`: nobody leaves in it. `tell`: how
 * the made-up write-up says a way out ("Ann was murdered in the night"). `own`: a rulebook of its own in place of the season's (The Challenge's stages).
 * `says`: parts of its rulebook that say more than the season's does (a race knows where everybody came). `partner`: everybody's own, made up.
 */
const placed = (id) => (s) => (s.id === id ? { ...s, places: "place" } : s);
const SHOWS = {
  traitors: { show: "the-traitors", season: 5, called: "New Blood", eps: 12, mid: 6, change: 8, real: true },
  survivor: { show: "survivor", season: 51, eps: 13, mid: 6, change: 7, real: true },
  oz: {
    show: "the-traitors-2", season: 3, eps: 12, mid: 6, change: 10, finalists: 4, winners: 2, quiet: [], seed: 31,
    // (The rulebook has two ways to be banished, by what they turned out to be.)
    fix: (d, role) => (d.kind === "elimination" && /^Banished/.test(d.method) ? { ...d, method: role.get(d.name) === "Traitor" ? "Banished as a Traitor" : "Banished as a Faithful" } : d.type === "selectedAsInitialTraitor" && role.get(d.name) !== "Traitor" ? null : d),
    never: ["votedToEndGame", "votedToBanishAgain", "intrudersArrived"], only: { selectedAsInitialTraitor: [1] },
  },
  race: { show: "the-amazing-race", season: 39, eps: 12, mid: 6, change: 9, finalists: 3, quiet: [3, 7], seed: 5, says: placed("pitStop"), never: ["driversSeatPickedFirst", "driversSeatNotPicked"] },
  dance: { show: "dancing-with-the-stars", season: 35, eps: 12, mid: 6, change: 11, finalists: 5, quiet: [7], twoHome: [8], phaseStarts: { theFinale: 12 }, seed: 11, after: dance, partner: "pro", never: ["topScore", "lowestScore", "perfectScore", "gotTheirFirst10OfTheSeason", "danceOffImmunity"], runs: (s, n) => (s.id === "danceOff" ? n === 10 : s.id === "teamDance" ? n === 9 : null) },
  crew: { show: "below-deck", season: 13, eps: 16, mid: 6, change: 9, leaves: 1, phaseStarts: { charterSeason: 2 }, seed: 3, rare: 0.3 },
  challenge: { show: "the-challenge", season: 42, eps: 14, mid: 5, change: 6, seed: 19, own: "challenge-stages", stages: true },
  // Three episodes a week: who's put up, the Veto, then the vote and who's in charge next.
  house: {
    show: "big-brother", season: 28, eps: 36, mid: 15, change: 22, finalists: 3, seed: 8, everyDays: [3, 1, 3], twoHome: [18, 24, 30], phaseStarts: { jury: 22, finalThree: 34 },
    quiet: Array.from({ length: 35 }, (_, i) => i + 1).filter((n) => n % 3), never: ["wonAmericasFavorite", "evictionVoteAttended"],
    runs: (s, n) => ({ headOfHouseholdCompetition: n % 3 === 0 || n === 1, nominations: n % 3 === 1, powerOfVeto: n % 3 === 2, vetoMeeting: n % 3 === 2, blockBuster: n % 3 === 0, evictionVote: n % 3 === 0 })[s.id] ?? null,
  },
  kitchen: { show: "hell-s-kitchen", season: 25, eps: 16, mid: 6, change: 12, finalists: 2, quiet: [1], phaseStarts: { teamSwitch: 7, blackJackets: 12 }, seed: 23, teams: ["Red Team", "Blue Team"], movesAt: { 7: (alive) => [[alive[0], "Blue Team"], [alive[1], "Red Team"]] }, never: ["earnedBlackJacket", "putUpByRamsay"], runs: (s, n) => ({ punishment: true, dinnerService: n > 1, nominations: n > 1, elimination: n > 1, cookForYourLife: false })[s.id] ?? null },
  bake: { show: "the-great-british-bake-off", season: 17, eps: 10, mid: 5, change: 9, finalists: 3, quiet: [4], phaseStarts: { theFinal: 10 }, seed: 14, twoHome: [5], says: placed("technicalChallenge") },
  drag: { show: "rupaul-s-drag-race", season: 19, eps: 14, mid: 6, change: 13, finalists: 4, quiet: [1, 2], phaseStarts: { smackdownEpisode: 13, grandFinale: 14 }, cuts: { finalistNumbers: 2 }, seed: 17, never: ["missCongeniality", "maxiChallengeSharedReward", "miniChallengeSharedReward"], runs: (s) => (s.id === "rateAQueen" ? false : null) },
  // Not started: its cast is out and nothing has happened.
  ahead: { show: "the-traitors", season: 6, called: "5", eps: 12, mid: 0, change: 0, upcoming: true },
};

/** The judges' marks as the show has them: a number each out of 30, the best and the worst of the night said, a first ten when it comes. */
function dance(night, { R }) {
  const by = Object.entries(night.scores).sort((a, b) => b[1] - a[1]);
  if (!by.length) return;
  night.top = by.filter(([, v]) => v === by[0][1]).map(([x]) => x);
  // (`never` holds these back from chance: here they're said straight.)
  for (const x of night.top) night.say("event", x, "topScore");
  for (const [x, v] of by) if (v === by.at(-1)[1]) night.say("event", x, "lowestScore");
  for (const [x, v] of by) if (v === 30) night.say("event", x, "perfectScore");
  if (night.n > 2 && by[0][1] >= 27 && R.yes(0.6)) night.say("event", by[0][0], "gotTheirFirst10OfTheSeason");
}

const WENT = [
  [/^Banished/, (n) => `${n} was banished at the Round Table`], [/^Murdered/, (n) => `${n} was murdered in the night`], [/^Eliminated at the Pit Stop/, (n) => `${n} came in last and went home`],
  [/^Lost The Gulag|^Lost the elimination/i, (n) => `${n} lost the elimination and went home`], [/^Sashayed/, (n) => `${n} lost the lip sync and sashayed away`], [/^Dismissed/, (n) => `the captain let ${n} go`],
  [/^Leaves by Choice/, (n) => `${n} decided to leave the boat`], [/^Evicted/, (n) => `${n} was evicted`], [/^Eliminated/, (n) => `${n} went home`], [/^Medical/i, (n) => `${n} had to leave to see a doctor`],
  [/^Cut /, (n, w) => `${n} was ${w[0].toLowerCase()}${w.slice(1)}`],
];
/** A made-up night in a few plain sentences, and its line. */
function writeUp(night, call, words) {
  const say = [];
  // ("Won Day One": a numbered part takes no "the", part-words.ts.)
  const the = (seg) => (/^(?:day|round) \w+$/i.test(seg) ? seg : `the ${seg.replace(/^the /i, "")}`);
  for (const w of night.won.slice(0, 2)) {
    const seg = w.seg.name.replace(/^the /i, "");
    if (w.over && Array.isArray(w.over)) say.push(w.group ? `${w.group} beat ${w.overGroup} in the ${seg}.` : `${nameList(w.names.map(call))} beat ${nameList(w.over.map(call))} in the ${seg}.`);
    // (A score that's money for everybody's pot is nobody's.)
    else if (w.score && w.seg.onTheLine !== "points") continue;
    else if (w.score) say.push(`${nameList(w.names.map(call))} had the best score of the night, ${w.score} out of 30.`);
    else if (w.group) say.push(`${w.group} won ${the(seg)}.`);
    else say.push(`${call(w.names[0])} won ${the(seg)}.`);
  }
  const out = night.out.filter((o) => o.means === "out" || /^Cut/.test(o.way));
  for (const o of out) {
    const how = WENT.find(([re]) => re.test(o.way));
    // (Two who went the same way, once.)
    const with_ = out.filter((x) => x.way === o.way);
    if (with_[0] !== o) continue;
    const who = nameList(with_.map((x) => call(x.name)));
    const s = (how ? how[1](who, o.way) : `${who} left`).replace(/ was /, with_.length > 1 ? " were " : " was ");
    say.push(`${s[0].toUpperCase()}${s.slice(1)}.`);
  }
  const won = night.out.filter((o) => o.means === "winner");
  if (won.length) say.push(`${nameList(won.map((o) => call(o.name)))} won it.`);
  if (!out.length && !won.length) say.push(`${words.nobody ?? "Nobody went home"}.`);
  const head = won.length ? `${nameList(won.map((o) => call(o.name)))} won` : out.length ? `${nameList(out.map((o) => call(o.name)))} left` : night.won[0] ? `${night.won[0].group ?? call(night.won[0].names[0])} won ${the(night.won[0].seg.name)}` : null;
  return { headline: head && head.length <= 45 ? head : null, summary: say.join(" ").slice(0, 990) };
}

/** Dancers nobody has heard of, one for everybody in a show of couples. */
const PROS = ["Nadia Brook", "Theo Marsh", "Lena Duarte", "Marco Vance", "Ivy Calder", "Rafe Linden", "Suri Halden", "Cole Arden", "Mira Stone", "Felix Moran", "Tess Okoro", "Dario Quill", "Anya Frost", "Jonah Pike", "Carmen Vale", "Leo Hart", "Wren Abbot", "Milo Sand"];

/** Several win a show with a secret side only once nobody of it is left: whoever still was at the end hands it to whoever was last voted out. */
function oneSide(made, blocks, eps) {
  const t = (blocks.twists ?? []).find((x) => x.type === "secretRole");
  const still = t && made.decisions.find((d) => d.kind === "elimination" && d.ep === eps && made.role.get(d.name) === t.roles[0])?.name;
  const out = still && made.decisions.filter((d) => d.kind === "elimination" && d.ep < eps && /^Banished/.test(d.method)).at(-1);
  if (!out) return made.decisions;
  made.role.set(still, t.roles[1]).set(out.name, t.roles[0]);
  const theirs = (d) => d.name === still && (d.kind === "role" || new RegExp(`^${t.id}(Fooled|Caught|Recruited)`).test(d.type));
  return made.decisions.flatMap((d) => (!theirs(d) ? d : d.ep < out.ep ? { ...d, name: out.name } : []));
}

const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");

async function down(pool) {
  const { rows: us } = await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_es\\_%'`);
  const ids = us.map((u) => u.id);
  await pool.query("DELETE FROM leagues WHERE slug LIKE 'zt-es-%' OR created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM couches WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM shows WHERE slug LIKE 'zt-es-%'");
  await pool.query("DELETE FROM show_formats WHERE id LIKE 'made-zt-es-%'");
  await pool.query("DELETE FROM rulebooks WHERE owner_kind = 'library' AND parent_id LIKE 'made-zt-es-%'");
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_es\\_%'`);
}

async function people(pool) {
  const had = Object.fromEntries((await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_es\\_%'`)).rows.map((u) => [u.username.slice(6), u.id]));
  if (had.alex) return had;
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  for (const who of PEOPLE) {
    had[who] = id();
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [had[who], Cap(who), `zt_es_${who}@example.invalid`, `zt_es_${who}`]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), had[who], hash]);
  }
  return had;
}

/** The season's rulebook rows are the app's own to write (db/rulebooks.js), so a rulebook of our own compiles as the desk's does. */
async function ownRulebook(pool, seasonId, name) {
  const R = require("../../db/rulebooks.js");
  const row = await saveRules(pool, seasonId, () => require(path.join(__dirname, "rulebooks", `${name}.js`)));
  await pool.query("UPDATE rulebooks SET aliases = '{}'::jsonb, phase_starts = '{}'::jsonb WHERE id = $1", [row.id]);
  return R.seasonRulebook(pool, seasonId);
}
/** The season's rules, changed by `change` and written as the desk writes them. */
async function saveRules(pool, seasonId, change) {
  const R = require("../../db/rulebooks.js");
  const row = await R.seasonRulebook(pool, seasonId);
  const saved = await R.saveBlocks(pool, row.id, change(row.blocks), null);
  if (saved.refused) throw new Error(`${row.name}: ${JSON.stringify(saved.refused)}`);
  return saved.rulebook;
}

async function up(pool, app, { source, keys, stage }) {
  const { copySeason } = require("./real-season");
  const S = require("../../src/lib/game/state-logic.js");
  const R = require("../../db/rulebooks.js");
  const users = await people(pool);
  const file = path.join(OUT, "world.json");
  const world = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  const src = new Pool({ connectionString: DB.replace(/\/[^/?]+(\?|$)/, `/${source}$1`) });
  const { syncSeasonLeagues } = app.load("src/lib/server/season-decisions.ts");
  const { called } = require("../../src/lib/game/cast-name.js");
  for (const key of keys) {
    const s = SHOWS[key] && { ...SHOWS[key], mid: Number(arg("mid", SHOWS[key].mid)) };
    if (!s) throw new Error(`no show ${key}: ${Object.keys(SHOWS).join(", ")}`);
    if (s.upcoming && stage === "on") continue;
    const slug = `zt-es-${key}${stage === "whole" ? "" : `-${stage}`}`;
    // Made again: what it had goes first.
    await pool.query("DELETE FROM leagues WHERE slug = ANY($1::text[])", [["draft", "lineup", "outlast"].map((t) => `${slug}-${t}`)]);
    if (world[key]?.[stage]) await pool.query("DELETE FROM couches WHERE id = $1 AND created_by = $2", [world[key][stage].couchId, users.alex]);
    const { seasonId, format } = await copySeason(pool, { source, show: s.show, season: s.season, slug, name: `ZT ${key}`, by: users.alex, once: true });
    const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
    const showId = (await one("SELECT show_id FROM show_seasons WHERE id = $1", [seasonId])).show_id;
    const fromShow = (await src.query("SELECT id, name FROM shows WHERE slug = $1", [s.show])).rows[0];
    // (Its word for an episode as 0520 leaves it: a copy older than that calls a race's a Leg.)
    await pool.query("UPDATE shows SET name = $2, episode_term = CASE WHEN kind IS DISTINCT FROM 'sport' THEN 'Episode' ELSE episode_term END WHERE id = $1", [showId, fromShow.name]);
    await pool.query("UPDATE show_seasons SET called = $2, name = NULL WHERE id = $1", [seasonId, s.called ?? null]);
    if (s.own) await ownRulebook(pool, seasonId, s.own);
    if (s.says) await saveRules(pool, seasonId, (b) => ({ ...b, segments: b.segments.map(s.says) }));
    if (s.partner) {
      await saveRules(pool, seasonId, (b) => ({ ...b, cast: { ...b.cast, partner: { singular: s.partner } } }));
      for (const [i, c] of (await pool.query("SELECT id FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [seasonId])).rows.entries())
        await pool.query("UPDATE season_cast SET bio = COALESCE(bio, '{}'::jsonb) || jsonb_build_object('partner', jsonb_build_object('name', $2::text)) WHERE id = $1", [c.id, PROS[i % PROS.length]]);
    }
    let book = await R.seasonRulebook(pool, seasonId);
    const own = s.stages ? require(path.join(__dirname, "rulebooks", `${s.own}.js`)).plan((await pool.query("SELECT name, props FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [seasonId])).rows) : {};
    // Two teams dealt at random, where a season's own are results of its first night.
    if (s.teams) {
      const { chance } = require("./made-up-season");
      const all = (await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [seasonId])).rows.map((r) => r.name);
      own.groups = new Map(chance(s.seed + 1).some(all, all.length).map((n, i) => [n, s.teams[i % s.teams.length]]));
      own.movesAt = s.movesAt;
    }
    if (own.groups) for (const [name, group] of own.groups) await pool.query("UPDATE season_cast SET tribe_name = $3 WHERE season_id = $1 AND name = $2", [seasonId, name, group]);
    const cast = (await pool.query("SELECT id, name, tribe_name, photo_url, goes_by, last_name, props, bio FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [seasonId])).rows;
    const call = (name) => called(cast.find((c) => c.name === name)?.goes_by ?? name);
    const phaseStarts = { ...(s.phaseStarts ?? {}), ...(own.phaseStarts ?? {}) };
    if (!s.upcoming) for (const [phase, n] of Object.entries(phaseStarts)) {
      const set = await R.setPhaseStart(pool, book.id, phase, n);
      if (set?.refused) throw new Error(`${key} ${phase}: ${JSON.stringify(set.refused)}`);
    }
    book = await R.seasonRulebook(pool, seasonId);

    // What happened.
    const through = stage === "draft" || s.upcoming ? 0 : stage === "on" ? s.mid : s.eps;
    if (!s.real) {
      await pool.query("DELETE FROM season_decisions WHERE season_id = $1", [seasonId]);
      await pool.query("DELETE FROM season_episodes WHERE season_id = $1", [seasonId]);
      if (!s.upcoming) {
        const made = madeUp({
          blocks: book.blocks, aliases: book.aliases, cast: cast.map((c) => ({ name: c.name, group: c.tribe_name })), episodes: s.eps, seed: s.seed, finalists: s.finalists, winners: s.winners, quiet: s.quiet ?? [],
          call, leaves: s.leaves ?? null, never: s.never, only: s.only, runs: s.runs, rare: s.rare, twoHome: s.twoHome, cuts: s.cuts, ...own, phaseStarts: book.phaseStarts,
          after: (night, tools) => s.after?.(Object.assign(night, { say: (kind, name, type) => tools.say(night.n, kind, name, { type }) }), tools),
        });
        let i = 0;
        const at = Date.now() - 400 * DAY;
        const rows = (s.winners > 1 ? oneSide(made, book.blocks, s.eps) : made.decisions).flatMap((d) => (s.fix ? (s.fix(d, made.role) ?? []) : d));
        // (Research says a person's thing of a night once.)
        const seen = new Set();
        for (const d of rows) {
          const k = `${d.ep}|${d.kind}|${d.name}|${d.type}`;
          if (seen.has(k) || d.ep > through) continue;
          seen.add(k);
          await pool.query(
            `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, units, post_merge, status, from_research, decided_at, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'accepted', true, now(), $9)`,
            [seasonId, d.ep, d.kind, d.name, d.method, d.type, d.units, d.postMerge, new Date(at + i++ * 1000).toISOString()]
          );
        }
        for (const [n, castaways] of Object.entries(made.ballots)) if (Number(n) <= through) await pool.query(`INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source) VALUES ($1, $2, $3, $4, '{}'::jsonb, 'combined')`, [showId, s.season, n, JSON.stringify({ castaways })]);
        for (const night of made.nights.slice(0, through)) {
          const { headline, summary } = writeUp(night, call, { nobody: s.leaves != null ? "Everybody was still aboard at the end of it" : undefined });
          await pool.query("INSERT INTO season_episodes (season_id, number, title, headline, summary, summary_at, source) VALUES ($1, $2, $3, $4, $5, now(), 'admin') ON CONFLICT (season_id, number) DO UPDATE SET title = $3, headline = $4, summary = $5, summary_at = now()", [seasonId, night.n, TITLES[(night.n * 7 + s.seed) % TITLES.length], headline, summary]);
        }
      }
    } else {
      // As it happened: its ballots with it, and what the copy hasn't got from the fill.
      await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number > $2", [seasonId, through]);
      const { rows: research } = await src.query("SELECT * FROM episode_research WHERE show_id = $1 AND season_number = $2 AND source = 'combined' AND episode_number <= $3", [fromShow.id, s.season, through]);
      for (const r of research) await pool.query("INSERT INTO episode_research (show_id, season_number, episode_number, payload, provenance, source) VALUES ($1, $2, $3, $4, $5, 'combined') ON CONFLICT DO NOTHING", [showId, s.season, r.episode_number, JSON.stringify(r.payload), JSON.stringify(r.provenance)]);
      const extra = path.join(OUT, `fill-${key}.json`);
      if (fs.existsSync(extra)) for (const [ep, kind, name, method] of JSON.parse(fs.readFileSync(extra, "utf8")).decisions) if (ep <= through) await pool.query(`INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at, created_at) VALUES ($1, $2, $3, $4, $5, '', 'accepted', true, now(), clock_timestamp()) ON CONFLICT DO NOTHING`, [seasonId, ep, kind, name, method]);
      await pool.query("UPDATE season_episodes SET title = NULL, headline = NULL, summary = NULL WHERE season_id = $1 AND number > $2", [seasonId, through]);
    }

    // When each one is on: weekly at 8 PM, the last one three days ago, or the next in four days.
    const hour = new Date(new Date().setHours(20, 0, 0, 0)).getTime();
    const newest = stage === "whole" && !s.upcoming ? s.eps : through;
    const days = s.everyDays ?? [7];
    const gap = (n) => days[((n % days.length) + days.length) % days.length];
    const from = (n) => (n >= newest ? Array.from({ length: n - newest }, (_, i) => gap(newest + i)).reduce((a, b) => a + b, 0) : -Array.from({ length: newest - n }, (_, i) => gap(n + i)).reduce((a, b) => a + b, 0));
    const airs = (n) => new Date(hour - 3 * DAY + from(n) * DAY + (newest ? 0 : 10 * DAY)).toISOString();
    for (let n = 1; n <= s.eps; n++) await pool.query("INSERT INTO season_episodes (season_id, number, air_at, source) VALUES ($1, $2, $3, 'admin') ON CONFLICT (season_id, number) DO UPDATE SET air_at = $3", [seasonId, n, airs(n)]);
    await pool.query("DELETE FROM season_episodes WHERE season_id = $1 AND number > $2", [seasonId, s.eps]);
    await pool.query("UPDATE show_seasons SET premiere_date = ($2::timestamptz AT TIME ZONE air_tz)::date, finale_date = ($3::timestamptz AT TIME ZONE air_tz)::date, status = $4, release = 'weekly', results_by = 'admin', episode_count = $5, tribes_from_episode = NULL WHERE id = $1", [
      seasonId, airs(1), airs(s.eps), newest >= s.eps ? 'completed' : newest ? 'airing' : 'upcoming', s.eps,
    ]);

    // Who's where, on a couch of the show's own.
    const marks = !newest ? { alex: 0, riley: 0, jordan: 0, sam: 0, casey: 0 } : stage === "on" ? { alex: newest, riley: newest, jordan: newest - 1, sam: Math.max(1, newest - 3), casey: newest } : { alex: s.eps, riley: s.change, jordan: s.mid, sam: 1, casey: 0 };
    const couch = (await one("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", ["The Couch", users.alex])).id;
    for (const who of PEOPLE) {
      await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [couch, users[who], who === "alex" ? "owner" : "member"]);
      await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [users[who], seasonId, marks[who]]);
    }

    // The games: a lineup (five each, three of them count each episode) and, where people go home, an Outlast (one team each).
    const raw = require("../../src/lib/game/start-gallery/bases.json");
    const bases = Array.isArray(raw) ? raw : raw.bases || Object.values(raw);
    const data = { ...book.compiled, id: format };
    const start = (own) => {
      const st = S.defaultState();
      st.players = [];
      st.draftOrder = [];
      for (const who of PLAYS) S.addPlayer(st, Cap(who));
      Object.assign(st.settings, { showId: slug, wikiSeason: s.season, setupComplete: true, showFormat: format, showFormatData: data, ownershipMode: own, eventPoints: Object.fromEntries((data.events ?? []).map((e) => [e.id, typeof e.defaultPoints === "object" ? e.defaultPoints[own] : (e.defaultPoints ?? 0)])) });
      S.applyCastImport(st, { tribes: [...new Set(cast.map((c) => c.tribe_name).filter(Boolean))].map((name) => ({ name })), castaways: cast.map((c) => ({ id: c.id, name: c.name, photoUrl: c.photo_url, tribeName: c.tribe_name, goesBy: c.goes_by })) });
      st.draftOrder = ["Riley", "Alex", "Jordan", "Sam"].map((n) => st.players.find((p) => p.name === n).id);
      // Everybody has their team already.
      if (stage !== "draft" && !s.upcoming) Object.assign(st, { draftForceStarted: true, draftPicksMade: 99, blindDraft: { lockedPlayerIds: [], revealedAt: null } });
      return S.migrateLeagueState(st);
    };
    const insert = async (tail, name, st) => {
      const league = (await one("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id", [name, `${slug}-${tail}`, id().slice(0, 6).toUpperCase(), JSON.stringify(st), users.alex, couch])).id;
      // On its season's rulebook, as every game made in the app is (new-game.ts): How it works and Scoring read the season's own from it.
      const on = await require("../../db/rulebooks.js").syncLeagueRulebook(pool, league, st.settings, { on: true });
      if (!on.written) console.log(`[every-show] ${key} ${tail}: not on its rulebook, ${on.reason ?? on.mismatch}`);
      await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [league, JSON.stringify(st)]);
      for (const who of PLAYS) await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)", [league, users[who], st.players.find((p) => p.name === Cap(who)).id, who === "alex" ? "commissioner" : "member", marks[who]]);
      return league;
    };
    const leagues = {};
    const pid = (st, who) => st.players.find((p) => p.name === Cap(who)).id;
    if (stage === "draft" || s.upcoming) {
      const st = start("exclusive");
      const problems = S.setGame(st, { preset: "outlast", get: { by: "draft", each: 3, order: "snake", own: "exclusive" } }, {});
      if (problems.length) throw new Error(`${key} draft: ${JSON.stringify(problems)}`);
      S.forceStartDraft(st);
      for (let k = 0, i = 0; k < 5; k++, i += 2) S.draftToCurrentTurn(st, st.castaways[(i * 5 + 1) % st.castaways.length].id);
      leagues.draft = await insert("draft", "Outlast", st);
    } else {
      const st = start("shared");
      const problems = S.setGame(st, JSON.parse(JSON.stringify({ ...bases.find((b) => b.id === "bestball").spec, get: { by: "draft", each: 5, own: "shared" }, count: { start: 3 } })), {});
      if (problems.length) throw new Error(`${key} lineup: ${JSON.stringify(problems)}`);
      PLAYS.forEach((w, k) => { for (let j = 0; j < 5; j++) { const c = st.castaways[(k * 2 + j * 3) % st.castaways.length]; const p = pid(st, w); if (!(c.ownerIds ??= []).includes(p)) c.ownerIds.push(p); } });
      st.midSeason = { ...(st.midSeason || {}), log: [] };
      leagues.lineup = await insert("lineup", "Weekly Lineup", st);
      if (s.leaves == null) {
        const o = start("exclusive");
        const each = Math.min(4, Math.floor(o.castaways.length / 4));
        const bad = S.setGame(o, { preset: "outlast", get: { by: "draft", each, own: "exclusive" } }, {});
        if (bad.length) throw new Error(`${key} outlast: ${JSON.stringify(bad)}`);
        PLAYS.forEach((w, k) => { for (let j = 0; j < each; j++) o.castaways[(k + j * 4) % o.castaways.length].ownerIds = [pid(o, w)]; });
        leagues.outlast = await insert("outlast", "Outlast", o);
      }
    }
    const synced = await syncSeasonLeagues(seasonId, null, { quiet: true });
    for (const r of synced) if (r.error || r.skipped?.length) console.log(`[every-show] ${key} ${r.leagueName}: ${r.error ?? JSON.stringify(r.skipped).slice(0, 300)}`);
    if (leagues.lineup) {
      // Three of the five in, a different three each week, whoever's still there first.
      const st = (await one("SELECT state FROM leagues WHERE id = $1", [leagues.lineup])).state;
      const outAt = new Map();
      for (const e of st.episodes) for (const x of e.events ?? []) outAt.set(x.castawayId, e.number);
      if (stage === "on") S.ensureEpisodeNumber(st, newest + 1);
      for (const e of st.episodes) {
        e.lineups = {};
        for (const [k, w] of PLAYS.entries()) {
          const mine = st.castaways.filter((c) => c.ownerIds?.includes(pid(st, w)));
          const here = mine.filter((c) => (outAt.get(c.id) ?? 99) >= e.number);
          const order = here.map((_, j) => here[(j + e.number + k) % here.length]);
          if (e.number <= newest || w === "riley") e.lineups[pid(st, w)] = order.slice(0, 3).map((c) => c.id);
        }
      }
      await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [leagues.lineup, JSON.stringify(st)]);
    }
    (world[key] ??= {})[stage] = { seasonId, slug, name: fromShow.name, couchId: couch, episodes: s.eps, through: newest, marks, mid: s.mid, change: s.change, leagues };
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(world, null, 2));
    console.log(`[every-show] ${key} (${stage}): ${fromShow.name}, ${cast.length} in it, ${newest} of ${s.eps} episodes, ${seasonId}`);
  }
  await src.end();
}

(async () => {
  if (!["up", "down"].includes(args[0])) throw new Error("up or down");
  const pool = new Pool({ connectionString: DB });
  if (args[0] === "down") {
    await down(pool);
    fs.rmSync(path.join(OUT, "world.json"), { force: true });
    await pool.end();
    return console.log("[every-show] down");
  }
  const app = require("./in-process").app({ whole: true });
  try {
    if (args.includes("--fresh")) await down(pool).then(() => fs.rmSync(path.join(OUT, "world.json"), { force: true }));
    const stage = arg("stage", "whole");
    if (!["whole", "on", "draft"].includes(stage)) throw new Error("--stage=whole, on or draft");
    await up(pool, app, { source: arg("source", "restore_shows"), keys: arg("only", Object.keys(SHOWS).join(",")).split(","), stage });
  } finally {
    await app.settled(1500);
    await pool.end();
    await app.close();
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

module.exports = { SHOWS };
