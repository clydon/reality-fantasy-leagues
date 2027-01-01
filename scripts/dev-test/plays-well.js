// Dev-only: does a kind of game play well? Any show game at Start a game, played by made-up people over every real season a local database has whole results for, and the same few numbers for each.
//
//   node scripts/dev-test/plays-well.js <game> [show] [people]      one game, e.g. outlast Survivor 6 (or a few: outlast,draft). Its settings and changes worth trying are played beside it
//   node scripts/dev-test/plays-well.js all [show] [people]         a line for each
//                                                                   (several shows together: "The Traitors|The Traitors Australia")
//   node scripts/dev-test/plays-well.js list                        the games, and what each `+` after one means (outlast+refill, confidence+left ...)
//   node scripts/dev-test/plays-well.js check [game]                the rules here against the real engine (state-logic.js, game-spec): the same seasons, teams and answers, the same totals
//   node scripts/dev-test/plays-well.js lead                        what each show here would lead with, by rule, and the facts that say so
//   node scripts/dev-test/plays-well.js ticket [show] [people]      somebody who puts a ticket on every episode: how many of a hundred they win, by the most one pays and how they go about it
//   node scripts/dev-test/plays-well.js pays [show] [people]        the betting pool: what each point bet makes, by question, as it paid before 2027-01-01 and now (by who keeps doing it)
//   node scripts/dev-test/plays-well.js hearts [show] [people]      All together: how many in a hundred lose with that many hearts, and how many lives.js gives
//   node scripts/dev-test/plays-well.js never [show] [people]       somebody who never answers: how they do with nothing, the favorite or a guess put in for them (--of=sheet,picks --others=casual --soft=2.5)
//   node scripts/dev-test/plays-well.js people [show]               how well the made-up people guess, which everything else rests on
//     --games=12   leagues a season      --lean=1,.3,1   how much of a pick is what everybody's seen so far, seeing it coming, and only theirs (each on one scale)
//     --upto=N   nothing after that episode of any season      --mixed=30   that many made-up seasons for each real one, its episodes dealt again (a show with one season)      --ask=often
//     --made=30   that many made-up seasons for each real one, in its own shape: as many leave each episode, and each episode's points, but to other people (a show with one season where somebody leaves)
//                  ("story" for a show: eight made-up episodes of one, for "What happens next?" only)
//     --long=N   only seasons of at least that many episodes
//     --left=N   everybody starts with that many episodes to go
//     --partial   a season that's still on too, as far as it's got (nobody's won it: nothing that rests on the winner means anything there)
//     --one   just one episode, as a game by itself: who's alone on top of it, and how often nobody is (ties)
//     --db=restore_x   another local database than .env.local's      --json   a line of JSON a game      --seasons=N   only the first N      --since=33   only from that season on
//
// Who's at the table, in turn: `sharp` sees it coming (1.6 times as well), `casual` guesses, `forgets` is away two episodes in three. Then one of each trick at one table: always whoever's done best
// so far (form), anybody (any), the one nobody'd pick (bold), and a game's own. Everybody starts once Episode 1 is out, as somebody who joins does.
//
// It restates each rule in a few lines, so a rule changed in the engine has to be changed here: `check` says where they part. Reads only; numbers only are printed: no name, no winner, nothing a season
// did (they're spoilers). "What happens next?" makes its questions with the app's own code and keeps them in .ui-atlas/plays-well/ (ignored): the first run of a show takes about half a minute.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const { evenLives } = require("../../src/lib/game/start-gallery/lives.js");
const { nameTimes, likeliest, yesNoTimes, ticketTimes } = require("../../src/lib/game/likely.js");
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const flag = (k) => process.argv.includes(`--${k}`);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (opt("db")) url.pathname = `/${opt("db")}`;
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("A database on this PC only");
const LEAN = opt("lean", "1,.3,1").split(",").map(Number);
const GAMES = Number(opt("games", 12));
const UPTO = Number(opt("upto", 99));

// ---------- little things ----------
const sum = (a, f = (x) => x) => a.reduce((z, x) => z + f(x), 0);
const mean = (a) => (a.length ? sum(a) / a.length : NaN);
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
const r1 = (x) => Math.round(x * 10) / 10;
const pc = (x) => (Number.isFinite(x) ? `${Math.round(100 * x)}` : "-");
let seed = 5;
const reseed = (n) => (seed = n);
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const median = (a) => { const b = [...a].sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const tops = (a) => { const m = Math.max(...a); return a.flatMap((v, i) => (Math.abs(v - m) < 1e-9 ? [i] : [])); };
/** On one scale: how far each is from the middle of them. */
const zs = (ids, f) => { const v = ids.map(f), m = mean(v), d = Math.sqrt(mean(v.map((x) => (x - m) ** 2))) || 1; return new Map(ids.map((p, i) => [p, (v[i] - m) / d])); };
const by = (m) => [...m].sort((a, b) => b[1] - a[1]).map(([p]) => p);

// ---------- the seasons ----------
const END = /winner|won the|sole survivor|finalist|final tribal|jury vote|runner/i, WON = /^winner$|sole survivor|^won /i, VOTED = /voted out|banished|eliminated/i;
/** Every show's seasons with whole results, at the show's own points as they are today: t[how][who][episode], what they did, who left when and how, who voted for whom. */
async function load() {
  const { Client } = require("pg");
  const { momentsFor } = require("../../src/lib/game/formats/rulebook-moments.js");
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const ss = (await c.query("SELECT ss.id, s.name, s.slug, ss.show_id, ss.season_number n, r.blocks, r.compiled, r.aliases FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN rulebooks r ON r.id = ss.rulebook_id WHERE s.kind <> 'sport' AND r.blocks IS NOT NULL ORDER BY s.name, ss.season_number")).rows;
  const D = (await c.query("SELECT season_id s, episode_number ep, castaway_name w, kind, method, event_type t, jury_votes jv, coalesce(units, 1)::float un, post_merge pm FROM season_decisions WHERE status = 'accepted' AND kind IN ('event', 'elimination') ORDER BY created_at, id")).rows;
  const cast = (await c.query("SELECT season_id s, name, tribe_name FROM season_cast")).rows;
  const votes = (await c.query("SELECT show_id, season_number n, episode_number ep, payload->'castaways' p FROM episode_research WHERE source = 'combined'")).rows;
  await c.end();
  const group = (rows, k) => rows.reduce((m, r) => ((m[k(r)] ??= []).push(r), m), {});
  const [dOf, cOf, vOf] = [group(D, (r) => r.s), group(cast, (r) => r.s), group(votes, (r) => `${r.show_id}|${r.n}`)];
  const shows = {};
  for (const x of ss) {
    const R = (dOf[x.id] || []).filter((r) => r.ep <= UPTO), last = Math.max(0, ...R.map((r) => r.ep));
    // Somebody leaves and nobody's won it yet: a season that's still on.
    if (last < 6 || (!flag("partial") && R.some((r) => r.kind === "elimination") && !R.some((r) => r.kind === "elimination" && WON.test(r.method || "")))) continue;
    const implied = x.compiled?.rules?.implied || [], byExit = new Set(implied.filter((e) => e.whenExit).map((e) => e.award)), al = x.aliases?.events || {}, price = { shared: {}, exclusive: {} };
    for (const m of momentsFor(x.blocks)) for (const how of ["shared", "exclusive"]) { const p = m.defaultPoints; price[how][al[m.id] || m.id] = (p && typeof p === "object" ? p[how] ?? p.shared : p || 0) / (m.per || 1); }
    const s = { id: x.id, n: x.n, slug: x.slug, last, price, t: { shared: {}, exclusive: {} }, did: {}, exits: {}, back: {}, out: {}, won: [], tribe: {}, votes: {}, split: null, merge: null, byExit, rows: R, stays: !R.some((r) => r.kind === "elimination") };
    const row = (w) => { if (s.did[w]) return; s.did[w] = Array.from({ length: last + 1 }, () => ({})); s.exits[w] = []; s.back[w] = []; for (const h of ["shared", "exclusive"]) s.t[h][w] = Array(last + 1).fill(0); };
    for (const r of R) {
      row(r.w);
      const add = (id, n) => { for (const h of ["shared", "exclusive"]) s.t[h][r.w][r.ep] += (price[h][id] || 0) * n; };
      if (r.kind === "event") { add(r.t, r.un || 1); s.did[r.w][r.ep][r.t] = (s.did[r.w][r.ep][r.t] || 0) + (r.un || 1); if (r.t === "wayBackCameBack") s.back[r.w].push(r.ep); continue; }
      s.exits[r.w].push({ ep: r.ep, how: r.method || "", jv: r.jv });
      for (const e of implied) { const ex = e.whenExit && [e.whenExit].flat(); if (!ex?.includes(r.method) || (e.when && !(e.when.fact === "juryVotes" && r.jv === e.when.equals))) continue; add(e.award, e.per ? r.jv || 0 : 1); }
      if (WON.test(r.method || "")) s.won.push(r.w);
    }
    for (const w of Object.keys(s.did)) if (s.exits[w].length) s.out[w] = Math.max(...s.exits[w].map((e) => e.ep));
    for (const r of cOf[x.id] || []) if (s.did[r.name] && r.tribe_name) s.tribe[r.name] = r.tribe_name;
    const pm = R.filter((r) => r.pm).map((r) => r.ep);
    s.merge = pm.length && Math.min(...pm) > 2 ? Math.min(...pm) : null;
    for (const v of vOf[`${x.show_id}|${x.n}`] || []) if (Array.isArray(v.p)) { const o = v.p.map((y) => [y.name, [y.votedFor].flat()[0]]).filter(([a, b]) => s.did[a] && s.did[b]); if (o.length) s.votes[v.ep] = o; }
    const jury = Object.values(s.exits).flatMap((e) => e.map((y) => y.jv)).filter((n) => Number.isInteger(n) && n > 0).sort((a, b) => b - a);
    s.split = jury.length ? jury.join("-") : null;
    const nth = new Map(R.filter((y) => y.kind === "elimination").map((y, i) => [y.w, i]));
    finish(s, (w) => nth.get(w) ?? 999);
    if (s.order.length >= 8) (shows[x.name] ??= []).push(s);
  }
  // What a season's game goes by: the show's last five before it, as the app counts them (show-often.ts).
  for (const S of Object.values(shows)) for (const s of S) s.past = S.filter((x) => x.n < s.n).sort((a, b) => b.n - a.n).slice(0, 5);
  // (A show with one season: how often things come up on it is what that season says, as it is in the app once some of it's been.)
  for (const S of Object.values(shows)) for (const s of S) if (s.stays && !s.past.length) s.past = [s];
  return shows;
}
/** Where everybody finished: the later the better; on one night whoever went before the end first, then the finalists by their votes, then whoever won, and then as their results came in. */
function finish(s, nth) {
  const rank = (w) => { const e = s.exits[w].find((y) => y.ep === s.out[w]); return [s.out[w] ?? s.last + 1, e && END.test(e.how) ? 1 : 0, e?.jv || 0, s.won.includes(w) ? 1 : 0, nth(w)]; };
  const ids = Object.keys(s.did), at = new Map(ids.map((w) => [w, rank(w)]));
  s.order = [...ids].sort((a, b) => { const [x1, y1] = [at.get(a), at.get(b)]; for (let i = 0; i < 5; i++) if (x1[i] !== y1[i]) return x1[i] - y1[i]; return 0; });
  s.place = new Map(s.order.map((w, i) => [w, i + 1]));
}
const memo = (s, k, f) => { s.memo ??= new Map(); if (!s.memo.has(k)) s.memo.set(k, f()); return s.memo.get(k); };
/** Who's in the game going into episode e (somebody who left and came back is in again). */
const goneBy = (s, p, e) => { const x = Math.max(0, ...s.exits[p].filter((y) => y.ep < e).map((y) => y.ep)); return x > 0 && !s.back[p].some((b) => b >= x && b < e); };
const inAt = (s, e) => memo(s, `in${e}`, () => Object.keys(s.did).filter((p) => !goneBy(s, p, e)));
/** Who leaves in it: everybody who does, and on the last night everybody who doesn't win. */
const outs = (s, e) => memo(s, `out${e}`, () => inAt(s, e).filter((p) => s.exits[p].some((x) => x.ep === e) && !(e === s.last && !s.night && s.won.includes(p))));
const votedOut = (s, e) => inAt(s, e).filter((p) => s.exits[p].some((x) => x.ep === e && VOTED.test(x.how)));
const far = (s, p, e, how = "shared") => sum(s.t[how][p].slice(1, e));
const moment = (s, e, id) => memo(s, `m${e}${id}`, () => inAt(s, e).filter((p) => s.did[p][e][id] > 0));
/** The moments questions ask about, as the app picks them where a base names Survivor's (start-gallery fitMoments): the rulebook's biggest first, whether or not they ever come up. `--ask=often`: the ones
 *  that come up, and to few people, sooner than the biggest: what it could ask. Where nobody leaves, the first stands in for who goes home. */
const OFTEN = opt("ask") === "often";
const asked = (s) => memo(s, "asked", () => {
  if (s.price.shared.individualImmunity !== undefined && !OFTEN) return ["individualImmunity", "idolFound"];
  const price = s.price.shared, eps = Array.from({ length: s.last }, (_, i) => i + 1), of = (id) => eps.map((e) => moment(s, e, id).length);
  // What comes up, and to few people. (A name's asked while there's somebody to be right.)
  // Something won or earned is asked sooner than anything else that comes up in a third of the episodes ("who wins it", never "who gets votes and stays"); level, the one worth more.
  const WINS = /won|win|first|top|perfect|handshake|praise|immunity|best|mvp/i, GROUP = /group|shared|team|tribe/i;
  const value = (id) => { if (!OFTEN) return price[id]; const n = of(id), some = n.filter(Boolean), share = some.length / eps.length; return (some.length ? share / (1 + Math.abs(mean(some) - 1.5)) : 0) + (share >= 1 / 3 && WINS.test(id) && !GROUP.test(id) ? 1 : 0) + price[id] / 1000; };
  return Object.keys(price).filter((id) => price[id] > 0 && !s.byExit?.has(id) && !/^(winner|finalist|runnerUp|soleSurvivor)$/.test(id)).map((id, i) => [id, value(id), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([id]) => id);
});
/** The yes or no: what comes up nearest to every other episode (in the show's last seasons, as the app goes by; none, this one), of what isn't asked already. */
const askedYes = (s, used) => memo(s, `askedYes${used}`, () => asked(s).filter((id) => !used.includes(id)).map((id) => [id, Math.abs(0.5 - (comes(s, id) ?? mean(Array.from({ length: s.last }, (_, i) => (moment(s, i + 1, id).length ? 1 : 0)))))]).sort((a, b) => a[1] - b[1])[0]?.[0]);
/** Made-up seasons of a real one: its people and its episodes, dealt again. Only where nobody leaves: an episode is as good anywhere. */
const mixed = (S, n) => S.flatMap((s) => !n || !s.stays ? [s] : Array.from({ length: n }, () => {
  const last = 12, from = [0, ...Array.from({ length: last }, () => 1 + Math.floor(rnd() * s.last))], deal = (m) => Object.fromEntries(Object.entries(m).map(([p, v]) => [p, from.map((e) => v[e])]));
  return { ...s, memo: undefined, last, t: { shared: deal(s.t.shared), exclusive: deal(s.t.exclusive) }, did: deal(s.did), five: undefined, src: from };
}));

/** Made-up seasons of a real one where somebody leaves: each episode is a real one's whole (how many go, who scores what), but who it happens to is dealt again, by how good each made-up person is and as
 *  much luck. `--luck=1`: how much. Made from Survivor's own seasons they play as the real ones do, which is how 1 was picked. */
const LUCK = Number(opt("luck", 1));
const made = (S, n) => S.flatMap((s) => !n || s.stays ? [s] : Array.from({ length: n }, (_, k) => {
  const real = Object.keys(s.did), ids = real.map((_, i) => `m${i}`), z = zs(real, (p) => { const on = Array.from({ length: s.last }, (_, i) => i + 1).filter((e) => inAt(s, e).includes(p)); return mean(on.map((e) => s.t.shared[p][e])); }), y = zs(real, (p) => s.place.get(p)), good = new Map(real.map((p) => [p, z.get(p) + y.get(p)]));
  const d = { ...s, memo: undefined, made: k, t: { shared: {}, exclusive: {} }, did: {}, exits: {}, back: {}, out: {}, won: [], tribe: {}, votes: {}, rows: [] }, self = new Map(ids.map((p) => [p, gauss()])), nth = new Map();
  for (const p of ids) { d.did[p] = Array.from({ length: s.last + 1 }, () => ({})); d.exits[p] = []; d.back[p] = []; for (const h of ["shared", "exclusive"]) d.t[h][p] = Array(s.last + 1).fill(0); }
  let on = [...ids];
  for (let e = 1; e <= s.last; e++) {
    const R = inAt(s, e);
    while (on.length < R.length) { const p = shuffle(ids.filter((x) => !on.includes(x)))[0]; d.back[p].push(e - 1); on.push(p); }
    const as = [...R].sort((a, b) => good.get(b) - good.get(a)), now = new Map(on.map((p) => [p, self.get(p) + LUCK * gauss()])), mine = by(now);
    as.forEach((r, i) => { const p = mine[i]; d.did[p][e] = s.did[r][e]; for (const h of ["shared", "exclusive"]) d.t[h][p][e] = s.t[h][r][e]; for (const x of s.exits[r]) if (x.ep === e) { d.exits[p].push(x); nth.set(p, s.place.get(r)); d.out[p] = e; if (WON.test(x.how)) d.won.push(p); on = on.filter((q) => q !== p); } });
  }
  finish(d, (p) => nth.get(p) ?? 999);
  return d;
}));

/** A story nobody has results of: eight episodes of the five its own questions are (story-shapes.ts: four yes or no, a point each, and one face out of 24, two of them right), each yes or no as likely as its
 *  `p` says, which everybody can more or less tell. Made up whole: judge by it, never quote it as measured. `--sure=.3`: nothing less likely than that, or more than the rest of it. */
const story = (n, last = 8) => Array.from({ length: n }, () => {
  const people = Array.from({ length: 21 }, (_, i) => `s${i}`), none = () => Object.fromEntries(people.map((p) => [p, Array(last + 1).fill(0)])), low = Number(opt("sure", 0.3)), five = {};
  for (let e = 1; e <= last; e++) five[e] = [...[0, 1, 2, 3].map(() => { const p = low + (1 - 2 * low) * rnd(); return { shape: "any", n: 2, points: 1, p, right: [rnd() < p ? 0 : 1] }; }), { shape: "who", n: 21, points: Number(opt("who", 5)), right: shuffle(people.map((_, i) => i)).slice(0, 2) }];
  const s = { id: "story", slug: "story", last, price: { shared: {}, exclusive: {} }, t: { shared: none(), exclusive: none() }, did: Object.fromEntries(people.map((p) => [p, Array.from({ length: last + 1 }, () => ({}))])), exits: Object.fromEntries(people.map((p) => [p, []])), back: Object.fromEntries(people.map((p) => [p, []])), out: {}, won: [], tribe: {}, votes: {}, split: null, merge: null, rows: [], stays: true, five };
  finish(s, () => 999);
  return s;
});

// ---------- the people ----------
const KIND = ["sharp", "casual", "forgets"];
/** What everybody can see going into an episode, and what's so, for each thing there is to guess. */
const SEEN = {
  // Who does well tonight: their points so far; what they make in it.
  night: (s, e) => [(p) => far(s, p, e), (p) => s.t.shared[p][e] ?? 0],
  // Who's worth having for good: their points so far; what they make from here.
  season: (s, e) => [(p) => far(s, p, e), (p) => sum(s.t.shared[p].slice(e))],
  // Who lasts.
  last: (s, e) => [(p) => far(s, p, e), (p) => s.place.get(p)],
  // Who's going: the votes they've had and the little they've made; whether they do.
  out: (s, e) => [(p) => sum(s.did[p].slice(1, e), (d) => (d.survivedVotes || 0) + (d.nominationPicked || 0)) * 1.5 - far(s, p, e) / 6, (p) => (outs(s, e).includes(p) ? 1 : 0)],
  // Who goes the other way: nobody can see it coming but by who's done well.
  other: (s, e) => [(p) => far(s, p, e) / 6, (p) => (otherOut(s, e).includes(p) ? 1 : 0)],
  // Who does one thing: how often they have; whether they do.
  do: (s, e, id) => [(p) => 3 * sum(s.did[p].slice(1, e), (d) => d[id] || 0) + far(s, p, e) / 8, (p) => (s.did[p][e][id] > 0 ? 1 : 0)],
  win: (s, e) => [(p) => far(s, p, e), (p) => (s.won.includes(p) ? 1 : 0)],
};
/** How one person rates everybody in `ids` for it: what all of them have seen and talk about, what's really coming, and a hunch of their own. */
function rate(c, i, what, e, ids, id) {
  const k = filled(c, i, e) || c.who[i], s = c.s, key = `${what}|${e}|${id || ""}`;
  if (k === "any") return new Map(ids.map((p) => [p, rnd()]));
  const all = inAt(s, e), [see, is] = SEEN[what](s, e, id);
  const Z = memo(s, `z${key}`, () => [zs(all, see), zs(all, is)]);
  if (k === "form" || k === "copy") return new Map(ids.map((p) => [p, Z[0].get(p) + rnd() * 0.01]));
  // Our guess for somebody who left it: by the record too, as loosely as a computer player goes by it.
  if (k === "guess") return new Map(ids.map((p) => [p, Z[0].get(p) + SOFT * gauss()]));
  if (k === "bold") return new Map(ids.map((p) => [p, -Z[0].get(p) + rnd() * 0.01]));
  // What's going round that week: half of what everybody thinks is the record, half is talk, the same for the whole table.
  const talk = (c.talk[key] ??= new Map(all.map((p) => [p, gauss()])));
  // One name out of a dozen is far off the middle of them, so seeing that coming counts half: a usual person then names who goes home about one time in five.
  const real = LEAN[1] * (k === "sharp" ? 1.6 : 1) * (what === "out" || what === "other" || what === "do" || what === "win" ? 0.5 : 1);
  return new Map(ids.map((p) => [p, LEAN[0] * (Z[0].get(p) + talk.get(p)) * Math.SQRT1_2 + real * Z[1].get(p) + LEAN[2] * gauss()]));
}
/** Yes or no: how often it's happened here so far, then the same three. */
function yesNo(c, i, e, id) {
  const k = filled(c, i, e) || c.who[i], s = c.s, is = moment(s, e, id).length > 0;
  const was = (1 + sum(Array.from({ length: e - 1 }, (_, j) => j + 1), (n) => (moment(s, n, id).length ? 1 : 0))) / (e + 1);
  const lean = Math.log(was / (1 - was));
  if (k === "any") return rnd() < 0.5;
  if (k === "form" || k === "copy") return lean > 0;
  if (k === "guess") return rnd() < was;
  if (k === "bold") return lean <= 0;
  return LEAN[0] * lean + 2 * LEAN[1] * (k === "sharp" ? 1.6 : 1) * (is ? 1 : -1) + LEAN[2] * gauss() > 0;
}
/** Away: two episodes in three, for whoever forgets. Never the first. */
const gone23 = (c, i, e) => c.who[i] === "never" || (c.who[i] === "forgets" && e > c.from && (c.away[`${i}|${e}`] ??= rnd() < 2 / 3));
const away = (c, i, e) => !c.auto && gone23(c, i, e);
/** What's put in for somebody who left it: whoever the record says (form, the favorite), or a guess drawn by it (guess). `--soft=2.5`: how loosely (0 is the favorite, a big number anybody). */
const SOFT = Number(opt("soft", 2.5));
const filled = (c, i, e) => (c.auto && gone23(c, i, e) ? (c.auto === true ? "form" : c.auto) : null);
/** A change worth trying anywhere: whoever forgot gets the obvious answer (whoever the record says), sooner than nothing. */
const auto = (play) => (c) => play({ ...c, auto: true });

// ---------- what a game hands back ----------
// { h: [for each person, where they stand after each episode: a number, more is ahead], todo: [episodes each had something to do], out: [the episode each was knocked out in], log }
const open = (c) => ({ h: c.who.map(() => []), todo: c.who.map(() => new Set()), out: c.who.map(() => null), log: { teams: c.who.map(() => new Set()), lineups: {}, picks: [], answers: [] } });
/** Who plays whom that episode: everybody in turn (a circle); with an odd number, whoever's over plays the middle of the others. */
function duels(N, turn, got, W) {
  const S = N % 2 ? [...Array(N).keys(), -1] : [...Array(N).keys()], m = S.length, r = turn % (m - 1), rest = S.slice(1), line = [S[0], ...rest.slice(rest.length - r), ...rest.slice(0, rest.length - r)];
  const of = (x, y) => (x === -1 ? median(got.filter((_, z) => z !== y)) : got[x]);
  for (let j = 0; j < m / 2; j++) { const [a, b] = [line[j], line[m - 1 - j]], [x, y] = [of(a, b), of(b, a)]; if (a >= 0) W[a] += x > y ? 1 : x === y ? 0.5 : 0; if (b >= 0) W[b] += y > x ? 1 : x === y ? 0.5 : 0; }
}

// ---------- teams ----------
/** Teams as they're picked before episode `e`: by turns (nobody shares), in private (people can), dealt, or by bids. As the app does, fewer each or shared where there aren't enough people. */
function draft(c, o, e) {
  const s = c.s, pool = inAt(s, e), N = c.who.length;
  let { each, order } = o;
  // Dealt out: as many each as there are for everybody (before the line under it, which would have them share).
  if (order === "draw" && each > pool.length) each = Math.max(1, Math.floor(pool.length / N));
  if (order !== "blind" && each * N > pool.length) { const most = Math.floor(pool.length / N); if (most >= 2 || (each === 1 && most === 1)) each = most; else order = "blind"; }
  if (order === "draw") { const d = shuffle(pool); return c.who.map((_, i) => d.slice(i * each, (i + 1) * each)); }
  const want = c.who.map((k, i) => { const m = rate(c, i, o.what, e, pool); return by(o.low ? new Map([...m].map(([p, v]) => [p, -v])) : m); });
  if (order === "blind") return want.map((w) => w.slice(0, each));
  const T = c.who.map(() => []), free = new Set(pool);
  if (order === "auction") {
    // Each puts their hundred on the people they rate, more on the ones they rate more; the highest bid wins, one at a time.
    const bids = want.flatMap((w, i) => { const top = w.slice(0, each + 3), part = top.map((_, j) => 0.72 ** j * (0.8 + 0.4 * rnd())), all = sum(part); return top.map((p, j) => ({ i, p, bid: Math.max(1, Math.round((130 * part[j]) / all)), luck: rnd() })); }).sort((a, b) => b.bid - a.bid || a.luck - b.luck);
    const left = c.who.map(() => 100);
    for (const b of bids) if (free.has(b.p) && T[b.i].length < each && b.bid <= left[b.i] - (each - T[b.i].length - 1)) { T[b.i].push(b.p); left[b.i] -= b.bid; free.delete(b.p); }
    for (let i = 0; i < N; i++) while (T[i].length < each && free.size) { const p = shuffle([...free])[0]; T[i].push(p); free.delete(p); }
    return T;
  }
  const turns = shuffle(c.who.map((_, i) => i));
  for (let r = 0; r < each; r++) for (const i of r % 2 ? [...turns].reverse() : turns) {
    let w = want[i].filter((p) => free.has(p));
    if (o.spread) { const had = new Map(); for (const p of T[i]) had.set(s.tribe[p], (had.get(s.tribe[p]) || 0) + 1); const least = Math.min(...w.map((p) => had.get(s.tribe[p]) || 0)); w = w.filter((p) => (had.get(s.tribe[p]) || 0) === least); }
    if (w[0]) { T[i].push(w[0]); free.delete(w[0]); }
  }
  return T;
}
/** A team that scores by what its people do. o: each, order, start (how many play) or best (how many count), refill (somebody new when one goes), swap, only, cut, race, h2h, sides. */
function team(o) {
  const how = o.order === "snake" || o.order === "auction" ? "exclusive" : "shared";
  return (c) => {
    const s = c.s, R = open(c), N = c.who.length, pts = (p, e) => (o.only ? s.did[p][e][o.only(s)] || 0 : s.t[how][p][e] ?? 0);
    const T = draft(c, { ...o, what: o.what || "season" }, c.from);
    T.forEach((t, i) => t.forEach((p) => R.log.teams[i].add(p)));
    const tot = c.who.map(() => 0), lu = c.who.map(() => []), W = c.who.map(() => 0), alive = c.who.map(() => true);
    const sides = o.sides ? shuffle(c.who.map((_, i) => i)).map((i, j) => [i, j % 2]).sort((a, b) => a[0] - b[0]).map((x) => x[1]) : null;
    if (sides) R.sides = sides;
    let over = false, final = null;
    // `even`: a cut every so many episodes, on what each made since the last, so the last one falls on the finale.
    const gap = o.cut === "even" ? Math.max(1, Math.floor((s.last - c.from + 1) / (N - 1))) : 1, since = c.who.map(() => 0), cutAt = (e) => (gap === 1 ? true : (s.last - e) % gap === 0 && (s.last - e) / gap < N - 1);
    c.who.forEach((_, i) => R.todo[i].add(c.from));
    for (let e = c.from; e <= s.last; e++) {
      const ids = inAt(s, e);
      if (!over) {
        // Theirs who've gone leave everybody's team first, so nobody takes somebody still held.
        const lost = T.map((t) => t.some((p) => !ids.includes(p)));
        T.forEach((t, i) => (T[i] = t.filter((p) => ids.includes(p))));
        const heldBy = (i) => (how === "exclusive" ? new Set(T.flatMap((t, j) => (alive[j] ? t : []))) : new Set(T[i]));
        c.who.forEach((k, i) => {
          if (!alive[i]) return;
          const want = o.refill ? o.each : 0;
          if (T[i].length < want) {
            if (lost[i] && !away(c, i, e)) R.todo[i].add(e);
            const held = heldBy(i), free = ids.filter((p) => !held.has(p)), lead = tops(tot)[0];
            const r = k === "copy" ? new Map(free.map((p) => [p, (T[lead].includes(p) ? 1e6 : 0) + far(s, p, e)])) : away(c, i, e) ? new Map(free.map((p) => [p, far(s, p, e)])) : rate(c, i, "season", e, free);
            for (const p of by(r).slice(0, want - T[i].length)) { T[i].push(p); R.log.teams[i].add(p); }
          } else if (o.swap && e > c.from && !away(c, i, e)) {
            const held = heldBy(i), r = rate(c, i, "night", e, ids), free = ids.filter((p) => !held.has(p)).sort((a, b) => r.get(b) - r.get(a)), low = [...T[i]].sort((a, b) => r.get(a) - r.get(b))[0];
            R.todo[i].add(e);
            if (free[0] && r.get(free[0]) > r.get(low) + 0.3) { T[i] = T[i].map((p) => (p === low ? free[0] : p)); R.log.teams[i].add(free[0]); }
          }
        });
        const got = c.who.map((k, i) => {
          if (!alive[i]) return 0;
          let on = T[i];
          if (o.start) {
            const start = o.fewer ? Math.min(o.start, Math.max(1, Math.floor(ids.length / 2))) : o.start;
            if (T[i].length > start) {
              if (!away(c, i, e)) { R.todo[i].add(e); on = by(rate(c, i, "night", e, T[i])).slice(0, start); }
              // Forgotten: last time's play again, and whoever's done best fills a gap.
              else { on = lu[i].filter((p) => T[i].includes(p)); on = [...on, ...T[i].filter((p) => !on.includes(p)).sort((a, b) => far(s, b, e) - far(s, a, e))].slice(0, start); }
            }
            lu[i] = on;
          } else if (o.best) on = [...T[i]].sort((a, b) => pts(b, e) - pts(a, e)).slice(0, o.best);
          (R.log.lineups[e] ??= {})[i] = [...on];
          return sum(on, (p) => pts(p, e));
        });
        const played = got.some((g) => g !== 0);
        // Side against side: a side's the average of its people's.
        if (sides) { const avg = [0, 1].map((x) => mean(got.filter((_, i) => sides[i] === x))); got.forEach((_, i) => (tot[i] += avg[sides[i]])); } else got.forEach((g, i) => (tot[i] += g));
        if (o.h2h) {
          if (e === s.last && o.h2h.final !== false) { const seeds = [...c.who.keys()].sort((a, b) => W[b] - W[a] || tot[b] - got[b] - (tot[a] - got[a])).slice(0, 2); final = got[seeds[1]] > got[seeds[0]] ? seeds[1] : seeds[0]; R.final = seeds; }
          else if (played) duels(N, e - c.from, got, W);
        }
        if (o.cut) got.forEach((g, i) => (since[i] += g));
        if (o.cut && cutAt(e)) {
          const A = [...c.who.keys()].filter((i) => alive[i]), low = Math.min(...A.map((i) => since[i])), L = A.filter((i) => since[i] === low), least = Math.min(...L.map((i) => tot[i])), go = L.filter((i) => tot[i] === least);
          if (A.length > 1 && go.length === 1) { alive[go[0]] = false; R.out[go[0]] = e; }
          since.fill(0);
          if (alive.filter(Boolean).length === 1) over = true;
        }
        if (o.race && Math.max(...tot) >= o.race) over = true;
        if (over) R.ends = e;
      }
      c.who.forEach((_, i) => R.h[i].push(o.h2h ? (i === final ? 1e9 : 0) + W[i] * 1e4 + tot[i] : o.cut ? (R.out[i] ?? 99) * 1e5 + tot[i] : tot[i]));
    }
    R.raw = tot;
    R.wins = W;
    R.log.how = how;
    return R;
  };
}
/** When a team's filled up again: the merge where there's one; else halfway, by the episodes ("half") or once half of who was there have gone ("gone"). `turn` unset: the merge or never, as it was. */
const turnOf = (s, turn, from) => { const at = s.merge ?? (turn === "half" ? from + Math.round((s.last - from + 1) / 2) : turn === "gone" ? Array.from({ length: s.last }, (_, i) => i + 1).find((e) => inAt(s, e).length <= inAt(s, from).length / 2) : null); return at && at > from + 1 && at <= s.last - (s.merge ? 2 : 1) ? at : null; };
/** A team that scores by where its people finish. o: each, order, low (out first scores), bounty, spread, stages ("wins", "sum"), refill (at the merge). */
function place(o) {
  return (c) => {
    const s = c.s, R = open(c), size = s.order.length, extra = c.who.map(() => 0);
    let b0 = s.order.filter((p) => goneBy(s, p, c.from)).length;
    let T = draft(c, { each: 3, order: "snake", ...o, what: "last" }, c.from);
    R.log.teams = T.map((t) => new Set(t));
    if (o.order !== "draw") c.who.forEach((_, i) => R.todo[i].add(c.from));
    const merge = turnOf(s, o.turn, c.from), bank = c.who.map(() => 0), wins = c.who.map(() => 0);
    const gone = (p, e) => s.out[p] <= e && goneBy(s, p, e + 1);
    const worth = (p, e) => { const left = s.order.filter((x) => gone(x, e)).length; return o.low ? (gone(p, e) ? size + 1 - s.place.get(p) : size - left) : gone(p, e) ? Math.max(0, s.place.get(p) - b0) : 1 + left - b0; };
    const score = (e) => c.who.map((_, i) => sum(T[i], (p) => worth(p, e)) + extra[i]);
    for (let e = c.from; e <= s.last; e++) {
      if (o.stages && merge && e === merge) {
        // A new team at the merge: what the first made is kept, as points (redraft) or as a half won (halves).
        const was = score(e - 1);
        was.forEach((v, i) => (bank[i] += v));
        tops(was).forEach((i) => (wins[i] += 1));
        b0 = s.order.filter((x) => goneBy(s, x, e)).length;
        T = draft(c, { each: 3, order: "snake", what: "last" }, e);
        c.who.forEach((_, i) => { if (!away(c, i, e)) R.todo[i].add(e); });
      } else if (o.refill && merge && e === merge) {
        // Whoever's lost somebody is back up to three at the merge, the one furthest behind first; a new one counts from here.
        const sc = score(e - 1), ids = inAt(s, e), held = new Set(T.flat());
        for (const i of [...c.who.keys()].sort((a, b) => sc[a] - sc[b])) {
          const need = 3 - T[i].filter((p) => ids.includes(p)).length, free = ids.filter((p) => !held.has(p));
          if (need > 0) { R.todo[i].add(e); for (const p of by(rate(c, i, "last", e, free)).slice(0, need)) { held.add(p); T[i].push(p); extra[i] -= worth(p, e - 1); } }
        }
      }
      if (o.bounty && s.votes[e]) for (const p of votedOut(s, e)) { const own = T.findIndex((t) => t.includes(p)); if (own >= 0) for (const [a, b] of s.votes[e]) { const i = T.findIndex((t) => t.includes(a)); if (b === p && i >= 0 && i !== own) { extra[i] += 2; extra[own] -= 2; } } }
      const sc = score(e), end = e === s.last;
      if (end && o.stages && merge) tops(sc).forEach((i) => (wins[i] += 1));
      const fin = o.stages === "wins" ? wins.map((w, i) => w * 1e4 + bank[i] + sc[i]) : sc.map((v, i) => v + bank[i]);
      // Level: whoever's best lasted longest (in reverse: went soonest).
      fin.forEach((v, i) => R.h[i].push(v + Math.max(0, ...T[i].map((p) => worth(p, e))) / 1000));
      if (end) R.raw = sc.map((v, i) => v + bank[i]);
    }
    return R;
  };
}

// ---------- one pick an episode ----------
/** o: lives, buyback, repeat ("cycle", "never", "any"), score ("streak", "points", "goals", "total"), each, h2h, out (pick who goes, not who stays). */
function pick(o) {
  return (c) => {
    const s = c.s, R = open(c), N = c.who.length, zero = () => c.who.map(() => 0), used = c.who.map(() => new Set()), prev = c.who.map(() => null);
    const run = zero(), best = zero(), right = zero(), tot = zero(), W = zero(), lives = c.who.map(() => o.lives || 0), back = c.who.map(() => (o.buyback ? 1 : 0));
    let over = false;
    for (let e = c.from; e <= s.last; e++) {
      const ids = inAt(s, e), gone = outs(s, e), got = zero(), missed = [], before = [...prev], goals = o.score === "goals" ? [0, 1, 2, 3, 4].map((j) => o.of(s)[((e - c.from) * 5 + j) % o.of(s).length]) : null;
      const lead = tops(tot.map((v, j) => v + best[j]))[0];
      if (!over) c.who.forEach((k, i) => {
        if (o.lives && R.out[i] !== null) return;
        let can = ids;
        if (o.repeat === "cycle") { can = ids.filter((p) => !used[i].has(p) && p !== prev[i]); if (!can.length) { used[i].clear(); can = ids.filter((p) => p !== prev[i]); } }
        if (o.repeat === "never") can = ids.filter((p) => !used[i].has(p));
        const no = away(c, i, e) || !can.length;
        if (!no) R.todo[i].add(e);
        let mine = [];
        if (!no) {
          const r = o.score === "points" || goals ? rate(c, i, "night", e, can) : new Map([...rate(c, i, "out", e, can)].map(([p, v]) => [p, o.out ? v : -v]));
          mine = (k === "copy" && lead !== i && before[lead] && can.includes(before[lead]) ? [before[lead], ...by(r).filter((p) => p !== before[lead])] : by(r)).slice(0, o.each || 1);
          mine.forEach((p) => { used[i].add(p); R.log.picks.push({ i, e, p }); });
          prev[i] = mine[0];
        } else prev[i] = null;
        if (o.score === "points") { got[i] = sum(mine, (p) => s.t.shared[p][e] ?? 0); tot[i] += got[i]; if (!no) (((R.hit ??= {}).scored ??= {})[k] ??= []).push(got[i] > 0 ? 1 : 0); return; }
        if (goals) { got[i] = sum(mine, (p) => goals.filter((g) => s.did[p][e][g] > 0).length); tot[i] += got[i]; return; }
        const ok = !no && (o.out ? gone.includes(mine[0]) : !gone.includes(mine[0]));
        if (!no && e < s.last) (((R.hit ??= {}).pick ??= {})[k] ??= []).push(ok ? 1 : 0);
        if (o.tie && mine[0]) tot[i] += (s.t.shared[mine[0]][e] ?? 0) / 1000;
        if (ok) { run[i]++; right[i]++; got[i] = 1; best[i] = Math.max(best[i], run[i]); } else { run[i] = 0; missed.push(i); }
      });
      if (o.lives && !over) {
        for (const i of missed) { lives[i]--; if (lives[i] <= 0) { if (back[i] && (!s.merge || e < s.merge)) { back[i] = 0; lives[i] = 1; tot[i]--; } else R.out[i] = e; } }
        if (o.oneLeft && R.out.filter((x) => x === null).length <= 1) { over = true; R.ends = e; }
      }
      if (goals && Math.max(...got) > 0) tops(got).forEach((i) => W[i]++);
      if (o.h2h && got.some((g) => g)) duels(N, e - c.from, got, W);
      c.who.forEach((_, i) => R.h[i].push(o.lives ? (R.out[i] ?? 99) * 1e4 + (o.allOut === "share" ? 0 : right[i] + tot[i]) : goals ? W[i] * 1e4 + tot[i] : o.h2h ? W[i] * 1e4 + right[i] : o.score === "points" ? tot[i] : o.score === "total" ? right[i] : best[i] * 1e4 + (o.tie ? tot[i] : right[i])));
    }
    R.raw = o.score === "points" ? tot : o.score === "goals" || o.h2h ? W : o.lives ? right.map((v, i) => v + tot[i]) : o.score ? right : best;
    R.best = best;
    return R;
  };
}

// ---------- questions ----------
/** Which moment stands behind each question on this show: where nobody leaves, who goes home is who does the biggest, and the other two move along. */
const about = (s, id) => (id === "idol" && OFTEN ? askedYes(s, asked(s).slice(0, s.stays ? 2 : 1)) : asked(s)[{ boot: 0, imm: s.stays ? 1 : 0, idol: s.stays ? 2 : 1 }[id]]) ?? asked(s)[0];
/** Two ways of leaving that each come round in four episodes of ten (voted out, and not): a sheet asks each ("Who's banished?", "Who's murdered?"), as the app does (fitWays). */
const ways = (s) => memo(s, "ways", () => { const eps = Array.from({ length: s.last - 2 }, (_, i) => i + 2), some = (f) => mean(eps.map((e) => (f(s, e).length ? 1 : 0))); return !s.stays && some(votedOut) >= 0.4 && some(otherOut) >= 0.4; });
/** Won by a team while they're in teams and by somebody after, it's the one thing that happens (the app's shareOf). */
const comes = (s, id) => { const a = usually(s, id).share, b = /Won$/.test(id) && !/Group/.test(id) ? usually(s, id.replace(/Won$/, "GroupWon")).share : null; return a === null ? null : Math.min(1, a + (b || 0)); };
const sure = (s) => (comes(s, about(s, "idol")) ?? 0) > 0.8;
const otherOut = (s, e) => outs(s, e).filter((p) => !votedOut(s, e).includes(p));
const Q = {
  voted: { say: (c, i, e) => by(rate(c, i, "out", e, inAt(c.s, e)))[0], right: votedOut },
  other: { say: (c, i, e) => by(rate(c, i, "other", e, inAt(c.s, e)))[0], right: otherOut },
  /** Who goes home: whoever does; on the last night, anybody who doesn't win. */
  boot: { say: (c, i, e) => (c.s.stays ? by(rate(c, i, "do", e, inAt(c.s, e), about(c.s, "boot")))[0] : by(rate(c, i, "out", e, inAt(c.s, e)))[0]), right: (s, e) => (s.stays ? moment(s, e, about(s, "boot")) : outs(s, e)) },
  /** Who does the show's big thing (immunity): nobody does it alone for the first half of a season, and then it counts for nobody. */
  imm: { say: (c, i, e) => by(rate(c, i, "do", e, inAt(c.s, e), about(c.s, "imm")))[0], right: (s, e) => moment(s, e, about(s, "imm")) },
  /** A yes or no; where it's as good as known (more than eight in ten, as the app has it), who it happens to. */
  idol: { say: (c, i, e) => (sure(c.s) ? by(rate(c, i, "do", e, inAt(c.s, e), about(c.s, "idol")))[0] : yesNo(c, i, e, about(c.s, "idol")) ? "yes" : "no"), right: (s, e) => (sure(s) ? moment(s, e, about(s, "idol")) : [moment(s, e, about(s, "idol")).length ? "yes" : "no"]) },
};
/** Questions each episode that pay when they're right. o: ask [[id, points]], share, rollover, parlay, beat, herd, coop (lives for all; `length`: that many for each episode there is; `third`: a third of you have to be right), name (how many each names). */
function ask(o) {
  return (c) => {
    const s = c.s, R = open(c), tot = c.who.map(() => 0);
    let pot = 0, lives = o.even ? evenLives({ people: c.who.length, left: inAt(s, c.from).length, nights: s.last - c.from + 1, goes: usually(s, "boot").share }) : o.length ? Math.max(1, Math.min(10, Math.round((s.last - c.from + 1) * o.length))) : o.coop || 0, over = false;
    const enough = (n, said) => (o.third ? n > 0 && n * 3 >= said : n > 0);
    R.hit = {};
    for (let e = c.from; e <= s.last; e++) {
      if (!over) {
        const got = c.who.map(() => 0), ok = c.who.map(() => ({}));
        for (const [id, pts] of o.sheet && ways(s) ? [["voted", 2], ["other", 2], ["imm", 2]] : o.ask) {
          const right = Q[id].right(s, e), said = c.who.map((_, i) => (away(c, i, e) ? null : o.name ? by(s.stays ? rate(c, i, "do", e, inAt(s, e), about(s, "boot")) : rate(c, i, "out", e, inAt(s, e))).slice(0, o.name) : Q[id].say(c, i, e)));
          said.forEach((a, i) => { if (a === null) return; R.todo[i].add(e); R.log.answers.push({ i, q: id, e, a }); });
          let key = right;
          if (o.herd) { const n = new Map(); said.forEach((a) => a && n.set(a, (n.get(a) || 0) + 1)); const m = Math.max(0, ...n.values()), t = [...n].filter(([, v]) => v === m); key = sum([...n.values()]) >= 2 && t.length === 1 ? [t[0][0]] : []; }
          const bot = o.beat ? Q[id].say({ ...c, who: ["casual"] }, 0, e) : null;
          if (o.beat) (R.log.bot ??= {})[e] = bot;
          // Nobody could be right (nobody won it, nobody left): it counts for nobody, and a pot that rolls over rolls over.
          if (!key.length) { if (o.rollover) pot += pts; continue; }
          const yes = said.map((a) => a !== null && [a].flat().some((x) => key.includes(x)) && a !== bot), n = yes.filter(Boolean).length;
          said.forEach((a, i) => { if (a !== null && e < s.last) ((R.hit[id] ??= {})[c.who[i]] ??= []).push(key.includes(a) ? 1 : 0); ok[i][id] = yes[i]; });
          const worth = pts + (o.rollover ? pot : 0);
          yes.forEach((y, i) => { if (y) got[i] += o.share ? worth / n : worth; });
          if (o.rollover) pot = n ? 0 : pot + pts;
          if (!lives && !o.count) continue;
          const miss = !enough(n, said.filter((a) => a !== null).length);
          if (o.count) (R.misses ??= []).push({ e, left: inAt(s, e).length, miss: miss ? 1 : 0 });
          else if (miss && --lives <= 0) { over = true; R.lost = e; }
        }
        if (o.parlay) ok.forEach((x, i) => { if (o.parlay.every((id) => x[id])) got[i] *= 3; });
        got.forEach((g, i) => (tot[i] += g));
      }
      tot.forEach((v, i) => R.h[i].push(v));
    }
    R.raw = tot;
    return R;
  };
}
/** Rank everybody by who's likeliest to go: whoever goes pays by how high they were. The first place pays 18 always (the rule); `left`: how many are still in; `name`: only that many named. */
const confidence = (o) => (c) => {
  const s = c.s, R = open(c), tot = c.who.map(() => 0);
  R.night = [];
  for (let e = c.from; e <= s.last; e++) {
    const ids = inAt(s, e), right = outs(s, e), top = o.left ? ids.length : o.name || 18;
    const got = c.who.map((_, i) => { if (away(c, i, e)) return 0; R.todo[i].add(e); const list = by(rate(c, i, "out", e, ids)).slice(0, top); R.log.answers.push({ i, q: "confidence", e, a: list }); return sum(right, (p) => (list.includes(p) ? top - list.indexOf(p) : 0)); });
    if (right.length === 1) c.who.forEach((k, i) => { if (k === "casual") R.night.push({ part: (e - 1) / (s.last - 1), got: got[i], least: Math.max(0, top - ids.length + 1), top }); });
    got.forEach((g, i) => { tot[i] += g; R.h[i].push(tot[i]); });
  }
  R.raw = tot;
  return R;
};
/** How somebody bets, of what they have: a usual person's night is the free hundred spread over the three and a twentieth of their own on two. The rest are tricks. */
const BETS = {
  usual: (b) => ({ boot: 40 + b * 0.05, imm: 30, idol: 30 + b * 0.05 }),
  yesonly: () => ({ idol: 100 }), yesall: (b) => ({ idol: 100 + b }), names: (b) => ({ boot: 50 + b * 0.1, imm: 50 + b * 0.1 }), ticket: () => ({ ticket: 100 }), ticketall: (b) => ({ ticket: 100 + b }), extra: (b) => ({ ...BETS.usual(b), ticket: 25 }), deep: (b) => ({ ...BETS.usual(b), ticket: b * 0.1 }), more: (b) => ({ ...BETS.usual(b), boot: 52 + b * 0.05, idol: 43 + b * 0.05 }), deeper: (b) => ({ ...BETS.usual(b), boot: 40 + b * 0.1, idol: 30 + b * 0.1 }), nameall: (b) => ({ boot: 100 + b }), nobet: () => ({}),
};
/** How often something's come up in a show's last five seasons, and to how many when it does: what a likely bet's pay is worked out from (never their first nights or their last). */
const usually = (s, id) => memo(s, `usually${id}`, () => { const n = (s.past || []).flatMap((x) => Array.from({ length: Math.max(0, x.last - 2) }, (_, j) => (id === "boot" ? outs(x, j + 2) : moment(x, j + 2, id)).length)), on = n.filter(Boolean); return n.length ? { share: on.length / n.length, many: on.length ? sum(on) / on.length : 1 } : { share: null, many: 1 }; });
/** The betting pool: 500, and 100 more each episode that's gone if it isn't bet. o: fair (a name pays by how many are left), each ([boot, imm, idol] payouts). */
const TOP = require("../../src/lib/game/start-gallery/bases.json").bases.find((b) => b.id === "bank").spec.ask.find((q) => q.answer === "ticket").legs.most;
const bank = (o) => (c) => {
  const s = c.s, R = open(c), bal = c.who.map(() => 500), flat = { boot: 3, imm: 3, idol: 2 }, ids = ["boot", "imm", "idol"];
  R.net = {};
  for (let e = c.from; e <= s.last; e++) {
    const n = inAt(s, e).length, right = Object.fromEntries(ids.map((id) => [id, Q[id].right(s, e)]));
    // Fair: a name pays half of how many are left (so twice as good as a blind guess comes out even), a yes or no 1.4 times. Nothing to bet on the last night, when all but the winner are right.
    const before = Array.from({ length: e - 1 }, (_, j) => j + 1), often = (id) => (1 + sum(before, (x) => (Q[id].right(s, x)[0] === "yes" ? 1 : 0))) / (e + 1), many = (id) => { const k = before.map((x) => Q[id].right(s, x).length).filter(Boolean); return (1 + sum(k)) / (1 + k.length); };
    // Who something happens to pays less once somebody keeps doing it (ask[].record): how often the likeliest person still in has, out of the episodes it's happened in.
    const again = (k) => { const nights = before.map((x) => moment(s, x, k)).filter((r) => r.length); return likeliest({ times: inAt(s, e).map((p) => nights.filter((r) => r.includes(p)).length), seen: nights.length, of: n, usual: usually(s, k).many }); };
    const payLikely = (id, a) => { const k = id === "boot" && !s.stays ? "boot" : about(s, id); return id === "idol" && !sure(s) ? yesNoTimes(comes(s, about(s, "idol")) ?? 0.25, a === "yes") : nameTimes({ of: n, usual: usually(s, k).many, last: k === "boot" && e === s.last, best: k === "boot" || o.was ? 0 : again(k) }); };
    const pay = (id, a) => (o.app ? payLikely(id, a) : o.likely ? (id === "idol" ? Math.min(4, Math.max(1.1, 0.95 / (a === "yes" ? often(id) : 1 - often(id)))) : Math.max(1.5, n / 2 / many(id))) : o.pays ? o.pays[id] : o.fair ? (id === "idol" ? 1.4 : Math.max(1.5, n / 2)) : flat[id]);
    c.who.forEach((k, i) => {
      if (away(c, i, e) || ((o.fair || o.likely) && e === s.last && !s.stays)) return;
      R.todo[i].add(e);
      const d = BETS[k] ? { ...c, who: c.who.map((x, j) => (j === i ? "casual" : x)) } : c, a = Object.fromEntries(ids.map((id) => [id, Q[id].say(d, i, e)])), stake = (BETS[k] || BETS.usual)(bal[i]);
      let won = 0, lost = 0, put = 0;
      for (const [id, x] of Object.entries(stake)) {
        const amount = Math.round(o.most ? Math.min(o.most, x) : x);
        if (!amount) continue;
        put += amount;
        R.log.answers.push({ i, q: id, e, a: id === "ticket" ? { legs: Object.fromEntries((o.legs || ["boot", "idol"]).map((y) => [y, a[y]])), stake: amount } : { answer: a[id], stake: amount } });
        // (A ticket's answers are kept with their own questions, staked or not.)
        if (id === "ticket") { for (const y of o.legs || ["boot", "idol"]) if (!stake[y]) R.log.answers.push({ i, q: y, e, a: { answer: a[y], stake: 0 } }); const legs = (o.legs || ["boot", "idol"]).filter((y) => right[y].length); if (!legs.length) continue; if (legs.every((y) => right[y].includes(a[y]))) won += Math.round(amount * (o.app ? ticketTimes(legs.map((y) => payLikely(y, a[y])), o.top ?? TOP) - 1 : legs.length === 2 ? 3 : 1)); else lost += amount; continue; }
        if (!right[id].length) continue;
        const ok = right[id].includes(a[id]), net = ok ? Math.round(amount * (pay(id, a[id]) - 1)) : -amount;
        if (e < s.last) ((R.net[id] ??= {})[k] ??= []).push(net / amount);
        if (ok) won += net; else lost += amount;
      }
      bal[i] += won - Math.max(0, lost - Math.min(100, put));
    });
    bal.forEach((v, i) => R.h[i].push(v));
  }
  R.raw = bal;
  return R;
};
/** What happens next?: the five the app's own code asks of each episode, each worth what it says. What nobody writes up (did somebody fall over?) comes out either way, as likely. */
const see = (o = {}) => (c) => {
  const s = c.s, R = open(c), tot = c.who.map(() => 0), won = c.who.map(() => 0);
  R.hit = {};
  for (let e = c.from; e <= s.last; e++) {
    const was = [...tot];
    (s.five?.[s.src?.[e] ?? e] || []).slice(0, o.first ?? 5).forEach((x, j) => {
      const key = `${e}|${j}`, n = x.n, right = x.right ?? [(c.talk[`coin${key}`] ??= Math.floor(rnd() * n))], talk = (c.talk[`see${key}`] ??= Array.from({ length: n }, (_, a) => (x.p ? (a ? -1 : 1) * Math.log(x.p / (1 - x.p)) + 0.5 * gauss() : gauss()))), m = right.length / n, d = Math.sqrt(m * (1 - m)) || 1;
      if (!right.length) return;
      c.who.forEach((k, i) => {
        if (away(c, i, e)) return;
        R.todo[i].add(e);
        const real = x.right ? LEAN[1] * (k === "sharp" ? 1.6 : 1) : 0, r = talk.map((t, a) => (k === "any" ? rnd() : k === "form" || filled(c, i, e) ? t : k === "bold" ? -t : LEAN[0] * t + (real * ((right.includes(a) ? 1 : 0) - m)) / d + LEAN[2] * gauss()));
        const ok = right.includes(tops(r)[0]);
        if (ok) tot[i] += o.one ? 1 : x.points;
        if (k === "casual") ((R.hit[x.shape] ??= {}).casual ??= []).push(ok ? 1 : 0);
      });
    });
    const night = tot.map((v, i) => v - was[i]), best = tops(night);
    if (Math.max(...night) > 0) best.forEach((i) => (won[i] += o.nights === "alone" ? (best.length === 1 ? 1 : 0) : 1));
    tot.forEach((v, i) => R.h[i].push(o.nights ? won[i] * 1e4 + v : v));
  }
  R.raw = o.nights ? won : tot;
  return R;
};
/** A few yes or no questions an episode, from a list in turn (what the app falls back on). o: of(s) the moments, each, boot (who goes home beside them), bank. */
const card = (o) => (c) => {
  const s = c.s, R = open(c), tot = c.who.map(() => (o.bank ? 500 : 0)), of = o.of(s);
  R.hit = {};
  for (let e = c.from; e <= s.last; e++) {
    const lines = Array.from({ length: o.each }, (_, j) => of[((e - c.from) * o.each + j) % of.length]);
    c.who.forEach((k, i) => {
      if (away(c, i, e)) return;
      R.todo[i].add(e);
      // A bank: a twelfth of it on each.
      const stake = Math.round(tot[i] * 0.08);
      let net = 0;
      lines.forEach((id, j) => { const said = yesNo(c, i, e, id), ok = said === moment(s, e, id).length > 0; R.log.answers.push({ i, q: "host", e, j, a: said ? "yes" : "no" }); net += o.bank ? (ok ? stake : -stake) : ok ? 1 : 0; ((R.hit.yesNo ??= {})[k] ??= []).push(ok ? 1 : 0); });
      if (o.boot && Q.boot.right(s, e).length) net += Q.boot.right(s, e).includes(Q.boot.say(c, i, e)) ? stake : -stake;
      tot[i] += net;
    });
    tot.forEach((v, i) => R.h[i].push(v));
  }
  R.raw = tot;
  return R;
};
/** Guessed once (before Episode 2, or three before the end), and then it plays out. o: say, and score(s, what they said, episode): points known after it. */
const once = (o) => (c) => {
  const s = c.s, R = open(c), at = o.late ? Math.max(c.from, s.last - 2) : c.from;
  const mine = c.who.map((_, i) => { R.todo[i].add(at); return o.say(c, i, at); });
  R.said = mine;
  for (let e = c.from; e <= s.last; e++) c.who.forEach((_, i) => R.h[i].push(e < at ? 0 : o.score(s, mine[i], e, mine)));
  R.raw = R.h.map((h) => h.at(-1));
  return R;
};
const three = (s) => s.order.slice(-3);
const winnerAnd3 = (w, t, lasted) => ({ say: (c, i, e) => { const ids = inAt(c.s, e); return { w: by(rate(c, i, "win", e, ids))[0], top: by(rate(c, i, "last", e, ids)).slice(0, 3) }; }, score: (s, a, e) => (e < s.last ? 0 : (s.won.includes(a.w) ? w : 0) + t * a.top.filter((p) => three(s).includes(p)).length + (lasted ? sum(a.top, (p) => s.place.get(p)) / 1000 : 0)) });
/** A list of moments written for Survivor, as the app fits it to another show: the ones it has, or its own. */
const GOALS = (ids) => (s) => memo(s, `goals${ids.length}${ids[0]}`, () => { const has = ids.filter((id) => s.price.shared[id] !== undefined); return has.length >= 5 ? has : Object.keys(s.price.shared).filter((id) => s.price.shared[id] > 0 && Object.values(s.did).some((d) => d.some((x) => x[id]))); });
const HOST = ["idolFound", "idolPlayed", "votesNegated", "wentOnJourney", "learnedOfAdvantage", "advantageTargeted", "rewardWin", "tribeImmunity", "individualImmunity"];
const OBJ = ["individualImmunity", "rewardWin", "idolFound", "idolPlayed", "zeroVotesSafe", "wentOnJourney", "votesNegated", "survivedVotes", "challengeRunnerUp", "learnedOfAdvantage"];
/** How many of one thing there were all season. */
const times = (s, id) => sum(s.order, (p) => sum(s.did[p], (d) => d?.[id] || 0));
/** Bingo: nine squares an episode, four likely, four maybe, one long shot (72, 45 and 18 in 100 here: what those words say, never measured), the same things happening for everybody. */
const bingo = (o) => (c) => {
  const R = open(c), P = [...Array(14).fill(o.p?.[0] ?? 0.72), ...Array(14).fill(o.p?.[1] ?? 0.45), ...Array(6).fill(o.p?.[2] ?? 0.18)], LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], tot = c.who.map(() => 0);
  R.lines = [];
  for (let e = c.from; e <= c.s.last; e++) {
    const did = P.map((p) => rnd() < p);
    c.who.forEach((k, i) => {
      if (!away(c, i, e)) {
        R.todo[i].add(e);
        const from = (a, b, n) => shuffle(P.map((_, j) => j).slice(a, b)).slice(0, n), cells = shuffle([...from(0, 14, 4), ...from(14, 28, 4), ...from(28, 34, 1)]);
        // Somebody usual sees (and taps) four in five of what happens.
        const seen = cells.map((x) => did[x] && rnd() < (o.even ? 0.9 : k === "sharp" ? 0.95 : 0.8)), n = LINES.filter((x) => x.every((y) => seen[y])).length;
        R.lines.push(n);
        tot[i] += o.squares ? seen.filter(Boolean).length + 2 * n : n;
      }
      R.h[i].push(tot[i]);
    });
  }
  R.raw = tot;
  return R;
};
/** Double or nothing: bet any of your points on who goes home. Somebody usual bets half; a trick bets it all, or nothing. */
const double = (c) => {
  const s = c.s, R = open(c), tot = c.who.map(() => 0), part = { all: 1, nothing: 0 };
  for (let e = c.from; e <= s.last; e++) c.who.forEach((k, i) => {
    if (!away(c, i, e)) {
      R.todo[i].add(e);
      const a = Q.boot.say({ ...c, who: c.who.map((x, j) => (j === i && x in part ? "casual" : x)) }, i, e), right = Q.boot.right(s, e), stake = Math.floor(tot[i] * (part[k] ?? 0.5));
      R.log.answers.push({ i, q: "boot", e, a: { answer: a, stake } });
      if (right.length) tot[i] += right.includes(a) ? 1 + stake : -stake;
    }
    R.h[i].push(tot[i]);
  });
  R.raw = tot;
  return R;
};

// ---------- every game ----------
// A `+` is a setting it has or a change worth trying. `tricks`: who sits at the table of tricks beside sharp and casual.
const WEEK = { each: 5, order: "blind", start: 3, refill: true }, TR = ["form", "any", "bold"];
const G = {
  fantasy: { does: "Pick 5, play 3 an episode; what they do scores", play: team(WEEK), tricks: [...TR, "copy"] },
  "fantasy+fewer": { does: "once fewer than six are left, half of them play (five or four: two; three: one)", play: team({ ...WEEK, fewer: true }) },
  "h2h+before": { does: "as many play right to the end, as it was till 2027", play: team({ ...WEEK, h2h: {} }) },
  "fantasy+three": { does: "pick 3 and all 3 count, somebody new when one goes", play: team({ ...WEEK, each: 3, start: null }) },
  "fantasy+best3": { does: "5 each, the best 3 count by themselves, somebody new when one goes", play: team({ ...WEEK, start: null, best: 3 }) },
  "fantasy+swap": { does: "pick 3, all 3 count, and change one each episode", play: team({ ...WEEK, each: 3, start: null, swap: true }) },
  auction: { does: "Bid for 5, play 3; nobody shares, nobody new", play: team({ each: 5, order: "auction", start: 3 }) },
  guillotine: { does: "Pick 4; the lowest each episode is out", play: team({ each: 4, order: "snake", cut: true, refill: true, swap: true }) },
  "guillotine+even": { does: "a cut every so many episodes, so the last is the finale", play: team({ each: 4, order: "snake", cut: "even", refill: true, swap: true }) },
  teams: { does: "Fantasy league in two sides", play: team({ ...WEEK, sides: true }) },
  race: { does: "Fantasy league, first to 100", play: team({ ...WEEK, race: 100 }) },
  "race+200": { does: "first to 200", play: team({ ...WEEK, race: 200 }) },
  h2h: { does: "Fantasy league, somebody to beat each episode; the top two play the finale. Never more than half of who's left play", play: team({ ...WEEK, h2h: {}, fewer: true }), tricks: [...TR, "copy"] },
  "h2h+nofinal": { does: "no final: most wins", play: team({ ...WEEK, h2h: { final: false }, fewer: true }) },
  draft: { does: "Take turns picking 3; what they do scores; somebody new when one goes", play: team({ each: 3, order: "snake", refill: true }) },
  "draft+before": { does: "nobody new", play: team({ each: 3, order: "snake" }) },
  few: { does: "Pick any 3 in private; what they do scores", play: team({ each: 3, order: "blind" }) },
  "few+refill": { does: "somebody new when one goes", play: team({ each: 3, order: "blind", refill: true }) },
  onemoment: { does: "Pick any 3; one thing scores (here immunity)", play: team({ each: 3, order: "blind", only: (s) => asked(s)[0] }) },
  bestball: { does: "Pick any 5; your best 3 count by themselves", play: team({ each: 5, order: "blind", best: 3 }) },
  "bestball+refill": { does: "somebody new when one goes", play: team({ each: 5, order: "blind", best: 3, refill: true }) },
  outlast: { does: "Take turns picking 3; the longer they last, the more; back up to three at the merge, or halfway through the episodes where there isn't one", play: place({ refill: true, turn: "half" }) },
  "outlast+was": { does: "back up to three at a merge, and nothing where there isn't one", play: place({ refill: true }) },
  "outlast+before": { does: "nobody new", play: place({}) },
  "outlast+gone": { does: "the same, once half of them have gone", play: place({ refill: true, turn: "gone" }) },
  hat: { does: "Everybody on the show dealt out evenly; the longer they last, the more", play: place({ each: 99, order: "draw" }), tricks: [] },
  "hat+one": { does: "dealt one", play: place({ each: 1, order: "draw" }), tricks: [] },
  "hat+three": { does: "dealt three", play: place({ each: 3, order: "draw" }), tricks: [] },
  "hat+points": { does: "dealt out evenly; what they do scores (where nobody leaves)", play: team({ each: 99, order: "draw" }), tricks: [] },
  reverse: { does: "Pick 3 to go home first", play: place({ low: true }) },
  spread: { does: "Outlast, one from each tribe", play: place({ spread: true }) },
  bounty: { does: "Outlast, and 2 off somebody when yours votes theirs out", play: place({ bounty: true }) },
  halves: { does: "Outlast to the merge, then a new one; most halves", play: place({ stages: "wins" }) },
  "halves+half": { does: "a new one halfway where there's no merge", play: place({ stages: "wins", turn: "half" }) },
  redraft: { does: "Outlast to the merge, then new teams; points add up", play: place({ stages: "sum" }) },
  see: { does: "Five questions an episode", play: see() },
  "see+auto": { does: "the obvious answers for whoever forgets", play: auto(see()) },
  "see+one": { does: "a point each, whatever it asks", play: see({ one: true }) },
  "see+three": { does: "three questions", play: see({ first: 3 }) },
  "see+nights": { does: "most episodes won (level on one: both did); level on that, points", play: see({ nights: "any" }) },
  "see+nights+auto": { does: "the same, and the obvious answers for whoever forgets", play: auto(see({ nights: "any" })) },
  pool: { does: "Pick 1 who stays; the longest run wins", play: pick({ repeat: "cycle" }), tricks: [...TR, "copy"] },
  "pool+auto": { does: "the obvious one picked for whoever forgets", play: auto(pick({ repeat: "cycle" })) },
  "pool+total": { does: "most right, no runs", play: pick({ repeat: "cycle", score: "total" }) },
  "pool+tie": { does: "level runs go to whose picks made more points", play: pick({ repeat: "cycle", tie: true }) },
  "pool+points": { does: "pick 1, everybody once first; their points are yours", play: pick({ repeat: "cycle", score: "points" }) },
  "pool+points2+auto": { does: "pick two an episode", play: auto(pick({ repeat: "cycle", score: "points", each: 2 })) },
  "pool+points3+auto": { does: "pick three an episode", play: auto(pick({ repeat: "cycle", score: "points", each: 3 })) },
  "pool+points+auto": { does: "both", play: auto(pick({ repeat: "cycle", score: "points" })) },
  lives: { does: "Pick 1 who stays; two misses and you're out, one way back; level goes to whose picks made more", play: pick({ repeat: "cycle", lives: 2, buyback: true, tie: true }) },
  "lives+was": { does: "level shares it", play: pick({ repeat: "cycle", lives: 2, buyback: true }) },
  "lives+tie+auto": { does: "level goes to whose picks made more, the obvious one picked for whoever forgets", play: auto(pick({ repeat: "cycle", lives: 2, buyback: true, tie: true })) },
  norepeat: { does: "Pick 1 who stays, never twice; one miss and you're out", play: pick({ repeat: "never", lives: 1, oneLeft: true, allOut: "share" }) },
  "norepeat+2": { does: "never twice, two lives", play: pick({ repeat: "never", lives: 2, oneLeft: true }) },
  "norepeat+points": { does: "never twice, nobody out; their points are yours", play: pick({ repeat: "never", score: "points" }) },
  picks: { does: "One and done: pick 1, nobody twice till everybody's been; their points that episode are yours", play: pick({ repeat: "cycle", score: "points" }), tricks: [...TR, "copy"] },
  "picks+any": { does: "anybody, as often as you like", play: pick({ repeat: "any", score: "points" }), tricks: [...TR, "copy"] },
  "picks+auto": { does: "the obvious one picked for whoever forgets", play: auto(pick({ repeat: "cycle", score: "points" })) },
  objectives: { does: "Pick 3 to hit five goals; most episodes won", play: pick({ repeat: "any", score: "goals", each: 3, of: GOALS(OBJ) }) },
  h2hpicks: { does: "Pick 1 who stays against one of the others", play: pick({ repeat: "cycle", h2h: true }) },
  sheet: { does: "Who goes home (2), who wins immunity (2), is an idol found (1)", play: ask({ sheet: true, ask: [["boot", 2], ["imm", 2], ["idol", 1]] }) },
  "sheet+auto": { does: "the obvious answers for whoever forgets", play: auto(ask({ sheet: true, ask: [["boot", 2], ["imm", 2], ["idol", 1]] })) },
  "sheet+5": { does: "a name is worth 5, yes or no 1", play: ask({ ask: [["boot", 5], ["imm", 5], ["idol", 1]] }) },
  out: { does: "Who goes home, a point", play: ask({ ask: [["boot", 1]] }) },
  majority: { does: "Who goes home: a point for what most of you say", play: ask({ ask: [["boot", 1]], herd: true }) },
  beatbot: { does: "Who goes home: 2 points when the bot's wrong", play: ask({ ask: [["boot", 2]], beat: true }) },
  parlay: { does: "Who goes home and who wins immunity: both, and it's triple", play: ask({ ask: [["boot", 2], ["imm", 2]], parlay: ["boot", "imm"] }) },
  pot: { does: "Who goes home: everybody right shares 10", play: ask({ ask: [["boot", 10]], share: true }) },
  jackpot: { does: "Who goes home, 3 points; nobody right and it rolls over", play: ask({ ask: [["boot", 3]], rollover: true }) },
  coop: { does: "All of you: three names each for who goes home; a miss unless a third of you had one; as many lives as make it about even (start-gallery/lives.js)", play: ask({ ask: [["boot", 2]], even: true, third: true, name: 3 }), together: true },
  "coop+was": { does: "lives by how long it is, .31 an episode (to 2027-01-01)", play: ask({ ask: [["boot", 2]], length: 0.31, third: true, name: 3 }), together: true },
  "coop+count": { does: "no lives: only the misses, counted (what the lives are worked out from)", play: ask({ ask: [["boot", 2]], count: true, third: true, name: 3 }), together: true },
  "coop+before": { does: "one name each, one of you right; three misses and you lose", play: ask({ ask: [["boot", 2]], coop: 3 }), together: true },
  "coop+5": { does: "five misses", play: ask({ ask: [["boot", 2]], coop: 5 }), together: true },
  "coop+name2": { does: "each of you names two", play: ask({ ask: [["boot", 2]], coop: 3, name: 2 }), together: true },
  "coop+name3": { does: "each of you names three", play: ask({ ask: [["boot", 2]], coop: 3, name: 3 }), together: true },
  "coop+name3+4": { does: "each of you names three, four misses", play: ask({ ask: [["boot", 2]], coop: 4, name: 3 }), together: true },
  "coop+name3+5": { does: "each of you names three, five misses", play: ask({ ask: [["boot", 2]], coop: 5, name: 3 }), together: true },
  "coop+1": { does: "one night: one of you has to be right", play: ask({ ask: [["boot", 2]], coop: 1 }), together: true },
  "coop+name3+1": { does: "one night, and each of you names three", play: ask({ ask: [["boot", 2]], coop: 1, name: 3 }), together: true },
  confidence: { does: "Name five who might go home, surest first: 5, 4, 3, 2, 1", play: confidence({ name: 5 }) },
  "confidence+before": { does: "rank everybody (18 down)", play: confidence({}) },
  "confidence+left": { does: "the top pays how many are left", play: confidence({ left: true }) },
  "confidence+auto": { does: "the obvious five for whoever forgets", play: auto(confidence({ name: 5 })) },
  "confidence+3": { does: "name three: 3, 2, 1", play: confidence({ name: 3 }) },
  bank: { does: "Bet points on three guesses or a ticket; 500 and 100 free an episode; a name pays by how many it could be, a yes or no by how often it's happened in the show's last five seasons, a ticket its parts multiplied", play: bank({ app: true }), tricks: ["yesonly", "yesall", "names", "nameall", "ticket", "ticketall", "nobet"] },
  "bank+was": { does: "a name pays 3 times, a yes or no twice, a ticket 4", play: bank({}), tricks: ["yesonly", "yesall", "names", "ticket", "nobet"] },
  "bank+fair": { does: "a name pays by how many are left", play: bank({ fair: true }), tricks: ["yesonly", "yesall", "names", "nobet"] },
  "bank+likely": { does: "a name pays by how many it could be and how many it usually is, a yes or no by how often it's happened so far", play: bank({ likely: true }), tricks: ["yesonly", "yesall", "names", "nobet"] },
  "bank+200": { does: "200 at most on one", play: bank({ app: true, most: 200 }), tricks: ["yesonly", "yesall", "names", "nameall", "ticket", "ticketall", "nobet"] },
  "bank+100": { does: "100 at most on one", play: bank({ app: true, most: 100 }), tricks: ["yesonly", "yesall", "names", "nameall", "ticket", "ticketall", "nobet"] },
  "bank+5": { does: "a name pays 5 times, a yes or no 1.5 (what the app can set today)", play: bank({ pays: { boot: 5, imm: 5, idol: 1.5 } }), tricks: ["yesonly", "yesall", "names", "nobet"] },
  props: { does: "A bank of 500; who goes home and four yes or no, even money", play: card({ of: GOALS(HOST.slice(0, 8)), each: 4, boot: true, bank: true }) },
  double: { does: "Who goes home: double any of your points, or lose them", play: double, tricks: ["all", "nothing"] },
  host: { does: "One of you asks three yes or no questions", play: card({ of: GOALS(HOST), each: 3 }) },
  seasonpred: { does: "The winner (5) and the final three (1 each), once; level goes to whose three lasted longest", play: once(winnerAnd3(5, 1, true)) },
  "seasonpred+was": { does: "level shares it", play: once(winnerAnd3(5, 1)) },
  "seasonpred+3": { does: "the winner 5, the final three 3 each", play: once(winnerAnd3(5, 3)) },
  "pool+points+night": { does: "one night: pick 1, their points are yours", play: pick({ repeat: "any", score: "points" }) },
  "seasonpred+change": {
    does: "name the winner and change it whenever: a point an episode you had them, back from the finale; level goes to whose last name got further",
    play: once({
      // Kept while they're in, unless somebody else looks clearly better.
      say: (c, i, e) => { const mine = []; let p = null; for (let n = e; n <= c.s.last; n++) { const ids = inAt(c.s, n); if (!(away(c, i, n) && ids.includes(p))) { const r = rate(c, i, "win", n, ids), top = by(r)[0]; if (!ids.includes(p) || r.get(top) > r.get(p) + 1) p = top; } mine.push(p); } return mine; },
      score: (s, a, e) => { if (e < s.last) return 0; let n = 0; for (let k = a.length - 1; k >= 0 && s.won.includes(a[k]); k--) n++; return n + s.place.get(a.at(-1)) / 1000; },
    }),
  },
  callearly: { does: "The same, before the last three episodes", play: once({ ...winnerAnd3(5, 1), late: true }) },
  bootorder: {
    does: "Everybody in the order they'll go, 2 points within two places",
    play: once({ say: (c, i, e) => by(rate(c, i, "last", e, inAt(c.s, e))).reverse(), score: (s, a, e) => {
      // Whoever went the same night shares the places: nobody says which went first. Whoever wins never went, so has none.
      const n = new Map(a.map((p, j) => [p, j]));
      let from = 0, ok = 0;
      for (let k = 2; k <= e; k++) { const night = outs(s, k); ok += night.filter((p) => n.get(p) >= from - 2 && n.get(p) <= from + night.length - 1 + 2).length; from += night.length; }
      return 2 * ok;
    } }),
  },
  most: {
    does: "Who does one thing most (here immunity), once",
    play: once({ say: (c, i, e) => by(rate(c, i, "season", e, inAt(c.s, e)))[0], score: (s, a, e) => { if (e < s.last) return 0; const id = asked(s)[0], n = new Map(s.order.map((p) => [p, sum(s.did[p], (d) => d?.[id] || 0)])); return n.get(a) === Math.max(...n.values()) ? 5 : 0; } }),
  },
  overunder: {
    does: "How many times the biggest thing happens (idols played): over or under 6.5",
    play: once({ say: (c, i) => LEAN[0] * (c.talk.ou ??= gauss()) + LEAN[1] * 2 * (times(c.s, c.s.price.shared.idolPlayed !== undefined ? "idolPlayed" : asked(c.s)[0]) > 6.5 ? 1 : -1) * (c.who[i] === "sharp" ? 1.6 : 1) + LEAN[2] * gauss() > 0, score: (s, a, e) => (e < s.last ? 0 : a === times(s, s.price.shared.idolPlayed !== undefined ? "idolPlayed" : asked(s)[0]) > 6.5 ? 2 : 0) }),
  },
  pairs: {
    does: "Everybody in pairs: who outlasts whom, once",
    play: once({ say: (c, i, e) => { const P = (c.pairs ??= shuffle(inAt(c.s, e))), r = rate(c, i, "last", e, P); return Array.from({ length: Math.floor(P.length / 2) }, (_, j) => (r.get(P[2 * j]) > r.get(P[2 * j + 1]) ? [P[2 * j], P[2 * j + 1]] : [P[2 * j + 1], P[2 * j]])); }, score: (s, a, e) => a.filter(([x, y]) => s.place.get(x) > s.place.get(y) && s.out[y] <= e).length }),
  },
  split: {
    does: "The jury's vote, exactly, once",
    play: once({ say: (c, i) => c.splits.map(([k, n]) => [k, Math.log(n) + (k === c.s.split ? 3 * LEAN[1] : 0) * (c.who[i] === "sharp" ? 1.6 : 1) + LEAN[2] * gauss()]).sort((a, b) => b[1] - a[1])[0]?.[0], score: (s, a, e) => (e === s.last && a && a === s.split ? 5 : 0) }),
  },
  seal: {
    does: "The winner, whenever you like: 10, one less an episode, shared",
    play: once({ say: (c, i, e) => { const k = c.who[i], at = k === "form" || k === "bold" || k === "now" ? e : k === "wait" ? c.s.last : e + Math.floor(rnd() * (c.s.last - e + 1)), d = k === "now" || k === "wait" ? { ...c, who: c.who.map(() => "casual") } : c; return { at, w: by(rate(d, i, "win", at, inAt(c.s, at)))[0] }; }, score: (s, a, e, all) => (e < s.last || !s.won.includes(a.w) ? 0 : Math.max(0, 10 - (a.at - 1)) / all.filter((x) => s.won.includes(x.w)).length) }),
    tricks: ["now", "wait", "form"],
  },
  bingo: { does: "Nine things that might happen; three in a row is a line", play: bingo({}), tricks: [] },
  "bingo+squares": { does: "a point a square, and 2 a line", play: bingo({ squares: true }), tricks: [] },
  "bingo+even": { does: "were everybody as quick to tap", play: bingo({ even: true }), tricks: [] },
  "bingo+rarer": { does: "were the squares to come up less: 60, 33 and 10 in 100", play: bingo({ p: [0.6, 0.33, 0.1] }), tricks: [] },
};

// ---------- the numbers ----------
const table = (s, who, splits = []) => ({ s, who, from: s.night ? s.last : opt("left") ? Math.max(2, s.last - Number(opt("left")) + 1) : 2, talk: {}, away: {}, splits });
function measure(g, S, N, splits) {
  const game = G[g], runs = [], R = { n: 0, win: {}, n2: {}, half: 0, fin: 0, tie: 0, gap: [], big: [], todo: [], stake: [], ends: [], leads: [], lost: [], hit: {}, net: {}, eve: { sharp: 0, casual: 0, forgets: 0, tie: 0 } };
  reseed(7);
  for (const s of S) for (let x = 0; x < GAMES; x++) {
    const who = Array.from({ length: N }, (_, i) => KIND[(i + x) % 3]), r = game.play(table(s, who, splits));
    R.n++;
    const end = r.h.map((h) => h.at(-1)), W = tops(end), L = r.h[0].length;
    who.forEach((k, i) => { R.n2[k] = (R.n2[k] || 0) + 1; if (W.includes(i)) R.win[k] = (R.win[k] || 0) + 1 / W.length; });
    const at = (j) => tops(r.h.map((h) => h[j])), lasts = r.ends ? r.ends - 1 : L, H = Math.max(0, Math.floor(lasts / 2) - 1), F = Math.max(0, lasts - 2);
    if (!at(H).some((i) => W.includes(i))) R.half++;
    if (!at(F).some((i) => W.includes(i))) R.fin++;
    if (r.sides ? new Set(W.map((i) => r.sides[i])).size > 1 : W.length > 1) R.tie++;
    const so = [...(r.raw || end)].sort((a, b) => b - a);
    R.gap.push(r.sides ? so[0] - so.at(-1) : so[0] - so[1]);
    R.big.push(so[0] > 0 ? R.gap.at(-1) / so[0] : 0);
    who.forEach((k, i) => { if (k !== "forgets") R.todo.push(r.todo[i].size / L); });
    // Something at stake: a night that moved somebody against somebody.
    for (let j = 0; j < lasts; j++) { const d = r.h.map((h) => h[j] - (j ? h[j - 1] : g.startsWith("bank") || g === "props" ? 500 : 0)); R.stake.push(Math.max(...d) - Math.min(...d) > 0.01 ? 1 : 0); }
    // Each episode on its own: who made the most in it, alone.
    if (!r.out.some((x) => x !== null)) for (let j = 0; j < lasts; j++) { const d = r.h.map((h) => h[j] - (j ? h[j - 1] : 0)), w = tops(d); R.eve[w.length === 1 ? who[w[0]] : "tie"]++; }
    let cur = null, ch = 0;
    for (let j = 0; j < L; j++) { const l = at(j); if (l.length === 1) { if (cur !== null && l[0] !== cur) ch++; cur = l[0]; } }
    R.leads.push(ch);
    R.ends.push(r.ends ? (r.ends - 1) / (s.last - 1) : 1);
    if (r.lost !== undefined) R.lost.push((r.lost - 1) / (s.last - 1));
    for (const [to, from] of [[R.hit, r.hit], [R.net, r.net]]) for (const [id, m] of Object.entries(from || {})) for (const [k, v] of Object.entries(m)) ((to[id] ??= {})[k] ??= []).push(...v);
    if (r.night) (R.night ??= []).push(...r.night);
    if (r.lines) (R.lines ??= []).push(...r.lines);
    runs.push({ h: r.h, out: r.out, lasts });
  }
  // Nothing left to play for: knocked out, or further behind than all but one in fifty ever made up with that much left. Asked of the game's own leagues.
  const swing = {}, dead = [];
  for (const r of runs) for (let j = 0; j < r.lasts; j++) { const m = Math.max(...r.h.map((h) => h[j])), e = Math.max(...r.h.map((h) => h[r.lasts - 1])), left = r.lasts - 1 - j; r.h.forEach((h) => (swing[left] ??= []).push(m - h[j] - (e - h[r.lasts - 1]))); }
  const most = Object.fromEntries(Object.entries(swing).map(([k, v]) => [k, q(v, 0.98)]));
  let seats = 0;
  for (const r of runs) r.h.forEach((h, i) => { seats++; for (let j = 0; j < r.lasts - 1; j++) if (r.out[i] !== null ? r.out[i] - 2 <= j : Math.max(...r.h.map((x) => x[j])) - h[j] > most[r.lasts - 1 - j] + 1e-9) { dead.push((j + 1) / r.lasts); break; } });
  // One of each way at a table: does a trick beat thinking about it?
  const ways = ["sharp", "casual", ...(game.tricks ?? TR)], T = Object.fromEntries(ways.map((k) => [k, 0]));
  let tn = 0;
  reseed(9);
  if (ways.length > 2 && !game.together && !g.startsWith("teams")) for (const s of S) for (let x = 0; x < GAMES; x++) { const who = shuffle(ways), W = tops(game.play(table(s, who, splits)).h.map((h) => h.at(-1))); tn++; W.forEach((i) => (T[who[i]] += 1 / W.length)); }
  const means = (o) => Object.fromEntries(Object.entries(o).map(([id, m]) => [id, Object.fromEntries(Object.entries(m).map(([k, v]) => [k, mean(v)]))]));
  // Of each hundred wins, whose: even is 33 at any size, where there's as many of each at the table.
  const per = Object.fromEntries(KIND.map((k) => [k, R.n2[k] ? (R.win[k] || 0) / R.n2[k] : 0])), all = sum(Object.values(per));
  return {
    game: g, people: N, leagues: R.n, sharp: per.sharp / all, casual: per.casual / all, forgets: per.forgets / all, caught: R.half / R.n, finale: R.fin / R.n, tie: R.tie / R.n, gap: q(R.gap, 0.5), gapShare: q(R.big, 0.5), leads: mean(R.leads), todo: mean(R.todo), stake: mean(R.stake),
    ends: mean(R.ends), none: dead.length / seats, noneAt: dead.length ? q(dead, 0.5) : null, lost: R.lost.length / R.n, lostAt: R.lost.length ? q(R.lost, 0.5) : null, tricks: tn ? Object.fromEntries(ways.map((k) => [k, T[k] / tn])) : null, even: 1 / ways.length, hit: means(R.hit), net: means(R.net),
    night: R.night ? [[0, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 0.99]].map(([a, b]) => { const x = R.night.filter((y) => y.part > a && y.part <= b); return { got: mean(x.map((y) => y.got)), least: mean(x.map((y) => y.least)), top: mean(x.map((y) => y.top)) }; }) : null,
    eve: N === 3 && sum(Object.values(R.eve)) ? Object.fromEntries(Object.entries(R.eve).map(([k, v]) => [k, v / sum(Object.values(R.eve))])) : null,
    lines: R.lines ? { none: R.lines.filter((x) => !x).length / R.lines.length, each: mean(R.lines) } : null,
  };
}
const say = (m) => {
  const more = [
    m.tricks && `one of each (even ${pc(m.even)}): ${Object.entries(m.tricks).map(([k, v]) => `${k} ${pc(v)}`).join(", ")}`,
    Object.keys(m.hit).length && `right: ${Object.entries(m.hit).map(([id, x]) => `${id} ${Object.entries(x).filter(([k]) => k !== "forgets").map(([, v]) => pc(v)).join("/")}`).join(", ")}`,
    Object.keys(m.net).length && `a point bet makes: ${Object.entries(m.net).map(([id, x]) => `${id} ${Object.entries(x).filter(([k]) => k !== "forgets").map(([, v]) => v.toFixed(2)).join("/")}`).join(", ")}`,
    m.eve && `an episode's best, alone: sharp ${pc(m.eve.sharp)}, guesses ${pc(m.eve.casual)}, forgets ${pc(m.eve.forgets)}, nobody alone ${pc(m.eve.tie)}`,
    m.night && `a night pays (early, middle, late): ${m.night.map((x) => `${r1(x.got)} of ${r1(x.top)}, never under ${r1(x.least)}`).join("; ")}`,
    m.lines && `no line ${pc(m.lines.none)}, lines a card ${r1(m.lines.each)}`,
  ].filter(Boolean).map((x) => `\n${" ".repeat(22)}${x}`).join("");
  const head = `${m.game.padEnd(18)} ${String(m.people).padStart(2)} |`;
  if (G[m.game].together) return `${head} you all lose ${pc(m.lost)}${m.lostAt !== null ? `, usually ${pc(m.lostAt)} of the way in` : ""} | to do ${pc(m.todo)}${more}`;
  return `${head} sharp/guesses/forgets ${pc(m.sharp)}/${pc(m.casual)}/${pc(m.forgets)} | caught ${pc(m.caught)} finale ${pc(m.finale)} ties ${pc(m.tie)} | ahead by ${r1(m.gap)} (${pc(m.gapShare)}) leads ${r1(m.leads)} | to do ${pc(m.todo)} at stake ${pc(m.stake)}${m.ends < 0.995 ? ` over at ${pc(m.ends)}` : ""} | nothing left ${pc(m.none)}${m.noneAt !== null ? ` from ${pc(m.noneAt)}` : ""}${more}`;
};

// ---------- the questions "What happens next?" asks ----------
let app = null;
async function fives(S, slug) {
  const file = path.join(ROOT, ".ui-atlas", "plays-well", `${slug}.json`);
  const kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  if (S.some((s) => !kept[s.id])) {
    for (const k of ["LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "OPENAI_KEY", "XAI_API_KEY"]) process.env[k] = "";
    process.env.AUTH_DATABASE_URL = url.toString();
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
    const [{ pool }, { pastThrough }, { recordNight }, { fiveOf, rightOf }] = ["server/db.ts", "server/story-past.ts", "server/story-record.ts", "game/story-shapes.ts"].map((f) => jiti(`../../src/lib/${f}`));
    app = pool;
    for (const s of S.filter((x) => !kept[x.id])) {
      const eps = {};
      await Promise.all(Array.from({ length: s.last - 1 }, async (_, i) => {
        const n = i + 2, past = await pastThrough(s.id, n - 1), night = await recordNight(s.id, n);
        eps[n] = fiveOf(past, n).map((x) => { const keys = (x.options ?? [{ key: "yes" }, { key: "no" }]).map((o) => o.key), is = rightOf(x, night); return { shape: x.shape, n: keys.length, points: x.points, right: is ? is.right.map((k) => keys.indexOf(k)).filter((k) => k >= 0) : null }; });
      }));
      kept[s.id] = eps;
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(kept));
  }
  for (const s of S) s.five = kept[s.id];
}

// ---------- against the real engine ----------
/** The same seasons, teams, lineups, picks and answers, put through state-logic.js and the game's own spec (start-gallery/bases.json): each person's total here and there. */
function check(S, only) {
  const E = require("../../src/lib/game/state-logic.js"), Spec = require("../../src/lib/game/game-spec/index.js"), bases = new Map(require("../../src/lib/game/start-gallery/bases.json").bases.map((b) => [b.id, b.spec]));
  const price = Object.assign({}, ...S.map((s) => s.price.shared)), ctx = { moments: Object.keys(price).map((id) => ({ id, label: id, defaultPoints: price[id], answeredBy: "research" })), results: true, winner: true, roles: [], grouped: true, jury: true, votes: true, phases: [{ id: "premerge" }, { id: "merged" }] };
  /** The season in the engine, with this game on it and these people. */
  const league = (s, spec, N) => {
    const st = E.defaultState();
    E.updateSettings(st, "showId", "survivor");
    const type = Spec.typeOf(spec);
    if (spec.get?.by === "none" || spec.get?.by === "pick" || spec.preset === "survival-pool") E.updateSettings(st, "leagueTypeId", Spec.madeAs(type));
    for (const w of s.order) E.addCastaway(st, w);
    st.players = Array.from({ length: N }, (_, i) => ({ id: `s${i}`, name: `s${i}`, color: "#000" }));
    E.updateSettings(st, "setupComplete", true);
    const wrong = E.setGame(st, spec, { ctx });
    if (wrong.length) throw new Error(wrong.map((w) => `${w.at}: ${w.problem}`).join("; "));
    if (s.merge) st.phaseStarts = { merged: s.merge };
    const id = new Map(st.castaways.map((c) => [c.name, c.id])), ep = {};
    for (let e = 1; e <= s.last; e++) { E.ensureEpisodeNumber(st, e, false); ep[e] = st.episodes.find((x) => x.number === e); }
    return { st, id, ep };
  };
  /** What happened, written in: what each did, then who left. */
  const happened = (s, { st, id, ep }, only) => {
    const of = (r) => !only || r.ep === only;
    for (const r of s.rows.filter(of)) if (r.kind === "event") for (let k = 0; k < (r.un || 1); k++) E.addScoringEvent(st, ep[r.ep].id, r.t, id.get(r.w));
    // Each as a person enters them: who finished lowest first.
    for (const r of s.rows.filter((x) => of(x) && x.kind === "elimination").sort((a, b) => s.place.get(a.w) - s.place.get(b.w))) E.addElimination(st, ep[r.ep].id, id.get(r.w), r.method, r.jv ?? undefined);
    for (let e = only || 1; e <= (only || s.last); e++) if (!s.rows.some((r) => r.ep === e && r.kind === "elimination")) E.EpisodeLogic?.setNoExit?.(st, ep[e].id, true);
    for (const [e, v] of Object.entries(s.votes)) if (ep[e]) ep[e].voteRecord = { sure: true, votes: v.map(([a, b]) => [id.get(a), id.get(b)]), out: votedOut(s, Number(e)).map((w) => id.get(w)) };
  };
  const span = (spec) => ({ ...spec, span: { from: 2, to: null } });
  const totals = (st, N, key = "total") => { const rows = new Map(E.computeScores(st).map((r) => [r.playerId, r])); return Array.from({ length: N }, (_, i) => rows.get(`s${i}`)?.[key] ?? 0); };
  const rowsOf = (st, N) => { const rows = new Map(E.computeScores(st).map((r) => [r.playerId, r])); return Array.from({ length: N }, (_, i) => rows.get(`s${i}`)); };
  const graded = (L, N, rows, facts) => { const p = E.AnswerLogic.grade(L.st, rows, facts || E.AnswerLogic.facts(L.st)).points; return Array.from({ length: N }, (_, i) => p.get(`s${i}`) ?? 0); };
  const teamOf = (L, teams) => teams.forEach((t, i) => t.forEach((p) => { const c = L.st.castaways.find((x) => x.id === L.id.get(p)); c.ownerIds = [...new Set([...(c.ownerIds || []), `s${i}`])]; }));
  const WAIVE = { extras: undefined };
  /** A bet that goes by how likely it is, told what usually happens on this show (the app does it as the game's set up: start-gallery/index.js byLikely). Three people, so nobody's bet is on a team here. */
  const likely = (s, spec) => ({ ...spec, ask: spec.ask.map((q) => (q.odds !== "likely" || q.settle.of ? q : q.answer === "yesNo" && sure(s) ? { ...q, answer: "person", ask: "Who does it?", settle: { ...q.settle, take: "who" }, record: true, usual: usually(s, about(s, q.id)).many } : { ...q, usual: q.answer === "yesNo" ? comes(s, about(s, q.id)) ?? 0.25 : usually(s, q.id === "boot" ? "boot" : about(s, q.id)).many, ...(q.id === "imm" ? { record: true } : {}) })) });
  const kinds = {
    // A lineup is set to whoever scored here; somebody new is held from the start and only plays from when they came.
    lineup: (g, base) => (s, r, N) => {
      const spec = span({ ...bases.get(base), ...WAIVE });
      delete spec.extras; delete spec.rank;
      // Held all along and played when they were: a team as long as it ever got, so nothing's refused.
      const L = league(s, spec, N);
      teamOf(L, r.log.teams);
      for (const [e, by] of Object.entries(r.log.lineups)) for (const [i, ids] of Object.entries(by)) E.ActiveRosterLogic.setLineup(L.st, L.ep[e].id, `s${i}`, ids.map((p) => L.id.get(p)));
      happened(s, L);
      return totals(L.st, N);
    },
    // (Somebody new is an extra of the engine's own, checked with its games: here the team's as it was picked.)
    owned: (g, base) => (s, r, N) => { const spec = span({ ...bases.get(base) }); delete spec.extras; const L = league(s, spec, N); teamOf(L, r.log.teams); happened(s, L); return totals(L.st, N); },
    picks: (g, base, key = "total") => (s, r, N) => { const L = league(s, span(bases.get(base)), N); for (let e = 1; e <= s.last; e++) { for (const x of r.log.picks) if (x.e === e) E.setPickEmPick(L.st, L.ep[e].id, `s${x.i}`, L.id.get(x.p)); happened(s, L, e); } return typeof key === "string" ? totals(L.st, N, key) : rowsOf(L.st, N).map(key); },
    answers: (g, base, ids = {}, spec = bases.get(base)) => (s, r, N) => {
      const L = league(s, span(spec), N), to = (a) => (Array.isArray(a) ? a.map(to) : a && typeof a === "object" ? { ...a, ...(a.answer !== undefined ? { answer: to(a.answer) } : { legs: Object.keys(a.legs) }) } : L.id.get(a) ?? a);
      const rows = r.log.answers.map((x) => ({ playerId: `s${x.i}`, question: ids[x.q] || x.q, episode: x.e, answer: to(x.a) }));
      happened(s, L);
      const facts = E.AnswerLogic.facts(L.st);
      if (r.log.bot) facts.bot = new Map(Object.entries(r.log.bot).map(([e, a]) => [`boot|${e}`, L.id.get(a)]));
      return graded(L, N, rows, facts);
    },
    once: (g, base, answers) => (s, r, N) => { const L = league(s, span(bases.get(base)), N); happened(s, L); const said = r.said.flatMap((a, i) => answers(a, L).map(([question, answer]) => ({ playerId: `s${i}`, question, episode: 0, answer }))), far = E.AnswerLogic.lasted(L.st, said); return graded(L, N, said).map((n, i) => n + (far ? far.get(`s${i}`) / 1000 : 0)); },
  };
  const P = { fantasy: kinds.lineup("fantasy", "fantasy"), h2h: kinds.lineup("h2h", "h2h"), "draft+before": kinds.owned("draft", "draft"), few: kinds.owned("few", "few"), bestball: kinds.owned("bestball", "bestball"), "outlast+before": kinds.owned("outlast", "outlast"), reverse: kinds.owned("reverse", "reverse"), hat: kinds.owned("hat", "hat"), bounty: kinds.owned("bounty", "bounty") };
  Object.assign(P, { pool: kinds.picks("pool", "pool", "longestStreak"), lives: kinds.picks("lives", "lives", (r) => r.total + r.made / 1000), norepeat: kinds.picks("norepeat", "norepeat"), picks: kinds.picks("picks", "picks"), sheet: kinds.answers("sheet", "sheet"), beatbot: kinds.answers("beatbot", "beatbot"), majority: kinds.answers("majority", "majority", { boot: "herd" }), parlay: kinds.answers("parlay", "parlay", { boot: "out" }), pot: kinds.answers("pot", "pot"), jackpot: kinds.answers("jackpot", "jackpot") });
  Object.assign(P, { confidence: kinds.answers("confidence", "confidence"), bank: (s, r, N) => kinds.answers("bank", "bank", {}, likely(s, bases.get("bank")))(s, r, N), double: kinds.answers("double", "double"), seasonpred: kinds.once("seasonpred", "seasonpred", (a, L) => [["winner", L.id.get(a.w)], ["top3", a.top.map((p) => L.id.get(p))]]), bootorder: kinds.once("bootorder", "bootorder", (a, L) => [["bootOrder", a.map((p) => L.id.get(p))]]) });
  // All of them together: the episode their lives ran out (0: they never did), the same for each.
  P.coop = (s, r, N) => { const spec = bases.get("coop"), L = league(s, span({ ...spec, score: { ...spec.score, lives: evenLives({ people: N, left: inAt(s, 2).length, nights: s.last - 1, goes: usually(s, "boot").share }) } }), N), to = (a) => (Array.isArray(a) ? a.map((p) => L.id.get(p)) : L.id.get(a)); happened(s, L); const w = E.AnswerLogic.walk(L.st, r.log.answers.map((x) => ({ playerId: `s${x.i}`, question: x.q, episode: x.e, answer: to(x.a) })), E.AnswerLogic.facts(L.st)); return Array(N).fill(w.coop?.lives === 0 ? w.coop.lost.at(-1).episode : 0); };
  // A guess put in for whoever forgets: the app's own (bot-logic.js guesses, every result already in, so one that peeked would score better) beside the draw here. Points each a season, twelve who never answer.
  if (!only || only === "guess") {
    const Bots = require("../../src/lib/game/bot-logic.js");
    for (const g of ["sheet", "confidence", "picks"]) {
      const N = 12, here = [], there = [];
      reseed(9);
      for (const s of S.filter((x) => x.order.every((p) => x.exits[p].length === 1)).slice(-20)) {
        here.push(mean(G[g].play({ ...table(s, Array(N).fill("never"), []), auto: "guess" }).raw));
        const L = league(s, span(bases.get(g)), N);
        happened(s, L);
        const made = Bots.guesses(L.st, []);
        for (const x of made.picks) { const ep = L.st.episodes.find((y) => y.id === x.epId); ep.picks = [...(ep.picks || []), x.pick]; }
        there.push(mean(made.picks.length ? totals(L.st, N) : graded(L, N, made.answers)));
      }
      console.log(`guess: ${g.padEnd(11)} ${r1(mean(here))} points a season here, ${r1(mean(there))} by the app's own`);
    }
    if (only) return;
  }
  // Plain seasons: nobody left and came back, so a rule about returns isn't what's being asked.
  const plain = S.filter((s) => s.order.every((p) => s.exits[p].length === 1)), split = [];
  for (const g of Object.keys(P).filter((k) => !only || k === only)) {
    let same = 0, n = 0, off = [], err = null;
    reseed(3);
    for (const s of plain.slice(0, 8)) for (const who of [KIND, ...(G[g].tricks ? [["ticket", "names", "yesall"].filter((k) => G[g].tricks.includes(k))] : [])].filter((k) => k.length === 3)) {
      const r = G[g].play(table(s, shuffle(who), split));
      try { const there = P[g](s, r, 3); (g === "coop" ? r.raw.map(() => r.lost || 0) : r.raw).forEach((v, i) => { n++; if (Math.abs(v - there[i]) < 0.011) same++; else off.push(`${r1(v)}/${r1(there[i])}`); }); } catch (e) { err ??= e.message; }
    }
    console.log(`${g.padEnd(12)} ${n ? `${same} of ${n} totals the same` : "not checked"}${off.length ? `   here/there: ${off.slice(0, 6).join("  ")}` : ""}${err ? `   ${err.slice(0, 200)}` : ""}`);
  }
}

module.exports = { load, mixed, made, G, Q, table, reseed, inAt, outs, moment, asked, about, away, rate, by, votedOut, goneBy, sum };

// ---------- what a show leads with ----------
/** From four facts of a show, never its name (.gys/small/plays-well/shows.md): does anything score, how often somebody goes home, how many of them score in an ordinary episode, and how many people there
 *  are for everybody playing. `lead` prints them and the answer for every show here, by its last five seasons. */
const leads = ({ scores = true, goes, scoring, cast }, people = 3) => {
  if (!scores) return { season: ["see", "majority", "trivia"], night: ["see", "sip"] };
  const round = cast >= 3 * people, most = scoring >= 2 / 3;
  return { season: [goes >= 0.8 ? "outlast" : round ? "draft" : "two sides", most ? "one and done" : "one and done, two picks", most ? "fantasy" : "h2h"], night: [round ? "draft" : people >= 4 ? "two sides" : "see", "see"].filter((x, i, a) => a.indexOf(x) === i) };
};
const facts = (S) => {
  const T = S.slice(-5), E = T.flatMap((s) => Array.from({ length: s.last - 2 }, (_, i) => [s, i + 2]));
  return { goes: mean(E.map(([s, e]) => (outs(s, e).length ? 1 : 0))), scoring: mean(E.map(([s, e]) => mean(inAt(s, e).map((p) => (s.t.shared[p][e] > 0 ? 1 : 0))))), cast: mean(T.map((s) => inAt(s, 2).length)) };
};

// ---------- run ----------
if (require.main === module)
  (async () => {
    const [what = "list", show = "Survivor", people = "3"] = args;
    if (what === "list") return console.log(Object.entries(G).map(([k, g]) => `${k.padEnd(18)} ${g.does}`).join("\n"));
    if (what === "lead") {
      for (const [n, S] of Object.entries(await load())) { const f = facts(S); console.log(`${n.padEnd(34)} somebody goes ${pc(f.goes)}, score ${pc(f.scoring)}, people ${r1(f.cast)}`); for (const k of [3, 6, 12]) { const l = leads(f, k); console.log(`${" ".repeat(20)}${String(k).padStart(2)} playing: ${l.season.join(" / ")}   |   one night: ${l.night.join(" / ")}`); } }
      return;
    }
    if (what === "check") return check((await load()).Survivor, args[1]);
    reseed(11);
    const all = show === "story" ? null : await load(), S = show === "story" ? story(Number(opt("made", 60))) : made(mixed(show.split("|").flatMap((x) => (all[x] || []).filter((y) => y.n >= Number(opt("since", 0)))).slice(0, Number(opt("seasons", 999))), Number(opt("mixed", 0))), Number(opt("made", 0)));
    if (!S.length) throw new Error(`No season of ${show} with whole results here`);
    if (opt("long")) S.splice(0, S.length, ...S.filter((s) => s.last >= Number(opt("long"))));
    const split = [...S.reduce((m, s) => (s.split ? m.set(s.split, (m.get(s.split) || 0) + 1) : m), new Map())];
    if (what === "people") {
      const N = ["sharp", "casual", "form", "bold", "any"], H = Object.fromEntries(N.map((k) => [k, {}])), two = [];
      for (const s of S) for (let x = 0; x < GAMES; x++) {
        const c = table(s, [...N, "casual"]);
        for (let e = 2; e < s.last; e++) for (const id of ["boot", "imm", "idol"]) { const right = Q[id].right(s, e), said = c.who.map((_, i) => Q[id].say(c, i, e)); if (right.length) N.forEach((k, i) => (H[k][id] ??= []).push(right.includes(said[i]) ? 1 : 0)); if (id === "boot") two.push(said[1] === said[5] ? 1 : 0); }
      }
      console.log(`${show}, ${S.length} seasons, the finale left out. Right in 100: who goes home / who does the big thing / does the other happen`);
      for (const k of N) console.log(`  ${k.padEnd(8)} ${["boot", "imm", "idol"].map((id) => pc(mean(H[k][id] || []))).join(" / ")}`);
      console.log(`  there's an answer, episodes in 100: ${["boot", "imm"].map((id) => pc(mean(S.flatMap((s) => Array.from({ length: s.last - 2 }, (_, j) => (Q[id].right(s, j + 2).length ? 1 : 0)))))).join(" / ")}; the yes or no is yes ${pc(mean(S.flatMap((s) => Array.from({ length: s.last - 2 }, (_, j) => (Q.idol.right(s, j + 2)[0] === "yes" ? 1 : 0)))))}`);
      return console.log(`  two people say the same name ${pc(mean(two))} times in 100`);
    }
    // What a point bet comes to in the betting pool, by question: as it paid by how many it could be alone, and by who keeps doing it too.
    if (what === "pays") {
      console.log(`${show}, ${S.length} seasons. What each point bet makes (0 is even), a sharp's / a casual's: boot, who goes home or the first thing asked; imm, who does the big thing; idol, the yes or no`);
      for (const n of people.split(",").map(Number)) for (const was of [true, false]) {
        const play = bank({ app: true, top: TOP, was }), N = {};
        reseed(7);
        for (const s of S) for (let x = 0; x < GAMES; x++) { const r = play(table(s, Array.from({ length: n }, (_, i) => ["casual", "sharp"][(i + x) % 2]), split)); for (const [id, m] of Object.entries(r.net)) for (const [k, v] of Object.entries(m)) ((N[id] ??= {})[k] ??= []).push(...v); }
        console.log(`${String(n).padStart(3)} people  ${was ? "before" : "now   "}  ${Object.entries(N).map(([id, m]) => `${id} ${mean(m.sharp).toFixed(2)} / ${mean(m.casual).toFixed(2)}`).join("   ")}`);
      }
      return;
    }
    // Somebody at the table has a ticket on every episode, as good at it as anybody: with people of every kind, and with people just like them. Even is one in however many there are.
    if (what === "ticket") {
      const LEGS = opt("legs", "boot+idol,boot+imm,imm+idol,boot+imm+idol").split(",").map((x) => x.split("+")), HOW = opt("how", "casual,ticket,more,extra,deeper,deep").split(",");
      console.log(`${show}, ${S.length} seasons. Wins in 100 against an even share of 1, with everybody / with people like them. ticket: the free hundred on it; extra: 25 more beside the usual bets; deep: a tenth of their bank beside them; more, deeper: the same on the bets themselves and no ticket`);
      for (const n of people.split(",").map(Number)) for (const top of opt("top", "10,8,6").split(",").map(Number)) {
        const rows = LEGS.map((legs) => {
          const play = bank({ app: true, top, legs, was: opt("was", "") === "1" });
          return [legs.join("+"), ...HOW.map((k) => [KIND, ["casual"]].map((kinds) => { let won = 0, of = 0; reseed(7); for (const s of S) for (let x = 0; x < GAMES; x++) { const who = Array.from({ length: n }, (_, i) => (i ? kinds[(i + x) % kinds.length] : k)), W = tops(play(table(s, who, split)).h.map((h) => h.at(-1))); of++; if (W.includes(0)) won += 1 / W.length; } return ((n * won) / of).toFixed(2); }).join("/"))];
        });
        for (const r of rows) console.log(`${String(n).padStart(3)} people, ${String(top).padStart(2)} at most  ${r[0].padEnd(16)} ${HOW.map((k, j) => `${k === "casual" ? "no ticket" : k} ${r[j + 1]}`).join("   ")}`);
      }
      return;
    }
    // Somebody who never answers, and somebody who leaves two in three, with nothing, the favorite or a guess put in for them: how they do against people who answer. Even is 1.
    if (what === "never") {
      const list = opt("of", "sheet,confidence,picks,lives,coop").split(","), FILL = [["nothing", null], ["favorite", "form"], ["guess", "guess"]];
      console.log(`${show}, ${S.length} seasons. Wins against an even share of 1, everybody else answering (${opt("others", "sharp,casual")}): somebody who answers, somebody who leaves two in three, somebody who never does. All together: lost in 100`);
      for (const g of list) for (const n of people.split(",").map(Number)) {
        const run = (kind, fill) => {
          const kinds = opt("others", "sharp,casual").split(","); let won = 0, of = 0; reseed(7);
          for (const s of S) for (let x = 0; x < GAMES; x++) { const who = Array.from({ length: n }, (_, i) => (i ? kinds[(i + x) % kinds.length] : kind)), r = G[g].play({ ...table(s, who, split), auto: fill }); of++; if (G[g].together) won += r.lost !== undefined ? 1 : 0; else { const W = tops(r.h.map((h) => h.at(-1))); if (W.includes(0)) won += 1 / W.length; } }
          return G[g].together ? pc(won / of) : ((n * won) / of).toFixed(2);
        };
        console.log(`${g.padEnd(11)} ${String(n).padStart(3)} people   answers: sharp ${run("sharp", null)}, casual ${run("casual", null)}   ${FILL.map(([t, f]) => `${t}: two in three ${run("forgets", f)}, never ${run("never", f)}`).join("   ")}`);
      }
      return;
    }
    if (what === "hearts") {
      const games = ask({ ask: [["boot", 2]], count: true, third: true, name: 3 });
      console.log(`${show}, ${S.length} seasons of ${q(S.map((s) => s.last), 0.5)} episodes, usually. Lost in 100, by hearts from 2 to 12; then as many as it gives (from, usually, to) and what's lost with those`);
      for (const n of people.split(",").map(Number)) {
        const runs = [];
        reseed(7);
        for (const s of S) for (let x = 0; x < GAMES; x++) { const who = Array.from({ length: n }, (_, i) => KIND[(i + x) % 3]), c = table(s, who, split), r = games(c); runs.push({ miss: sum(r.misses || [], (y) => y.miss), gives: evenLives({ people: n, left: inAt(s, c.from).length, nights: s.last - c.from + 1, goes: usually(s, "boot").share }) }); }
        const g = runs.map((r) => r.gives);
        console.log(`${String(n).padStart(3)} people  ${Array.from({ length: 11 }, (_, j) => `${j + 2}: ${pc(mean(runs.map((r) => (r.miss >= j + 2 ? 1 : 0)))).padStart(3)}`).join("  ")}   gives ${q(g, 0)}, ${q(g, 0.5)}, ${q(g, 1)}: ${pc(mean(runs.map((r) => (r.miss >= r.gives ? 1 : 0))))}`);
      }
      return;
    }
    // One episode's game: each of a season's but the first two and the last, by itself.
    if (flag("one")) S.splice(0, S.length, ...S.flatMap((s) => Array.from({ length: Math.max(0, s.last - 3) }, (_, i) => ({ ...s, memo: undefined, last: i + 3, night: true }))));
    const games = what === "all" ? Object.keys(G) : what.includes(",") ? what.split(",").filter((k) => G[k]) : Object.keys(G).filter((k) => k === what || k.startsWith(`${what}+`));
    if (!games.length) throw new Error(`No game called ${what}: node scripts/dev-test/plays-well.js list`);
    if (show !== "story" && games.some((g) => g.startsWith("see"))) for (const slug of new Set(S.map((s) => s.slug))) await fives(S.filter((s) => s.slug === slug), slug);
    await app?.end();
    if (!flag("json")) console.log(`${show}, ${S.length} seasons, ${S.length * GAMES} leagues each. Out of 100. "caught": whoever led halfway didn't win; "finale": whoever led going into it didn't`);
    for (const g of games) for (const n of people.split(",")) { const m = measure(g, S, Number(n), split); console.log(flag("json") ? JSON.stringify(m) : say(m)); }
  })().catch((e) => { console.error(e.stack); process.exit(1); });
