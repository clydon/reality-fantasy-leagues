// Dev-only check that nothing anybody says, scores, calls or taps in a watch along reaches somebody before they've passed that moment, whatever their copy of the
// episode is (note 1208; src/lib/game/two-copies.ts; migration 0562). A whole 90-minute episode is watched by a couch on different copies, through the app's own
// routes, in this process with no server up (in-process.js), its clock moved on half a minute at a time: the airing itself; a recording with its ads; a stream with
// none whose length they've typed; one whose length is a guess; one that stops for ads nobody can skip, its clock a little slow all evening; a recording whose owner skips the ads and says so, one who says so every other time, and one who never does;
// a shorter cut; a recording an hour late; and somebody who's never said. Where the ads really fell is
// made up (--seed), and no phone knows it. Each of them says things and sends GIFs, scores moments (some of them the same one as somebody else), makes calls and
// says how they went, answers the night's polls, and after every half minute everybody's phone asks as it does: what's new since, the results
// when they've moved, the calls. What it holds to:
//   early       nothing reaches anybody whose own screen hasn't got there. (From somebody who's never said what their copy is, it's at their minute, as it always
//               was: those are counted apart, and no promise is made of them.)
//   how late    a table: from each kind of copy to each other, in minutes of the episode
//   whole       once everybody's finished, everybody has all of it, and a phone that polled has what one opened again is told
//   the rule    placeSql, the rule as the database counts it, says what placeFor does, for every kind of reader
// The rule by itself, over thousands of made-up airings: tests/two-copies.test.js.
//
//   node scripts/dev-test/check-two-copies.js [--people=9] [--seed=1] [--step=30] [--why=40]
//
// --people  how many on the couch, 2 to 12, 11 for one of every kind (they go round the kinds above, a recording and a stream without ads first)
// --step    seconds of the night between two looks
// --why     so many of whatever came over half an hour late, each: what it was, and when
// To see what another commit does with the same night: a copy of its src and db under this folder, and IN_PROCESS_ROOT=<it>; it says how much came early and by how
// much, and "whole" and "the rule" are left out.
// Local database only (AUTH_DATABASE_URL); zt rows only, removed after. Needs migration 0562 (npm run migrate).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const fixture = require("./new-fixture");

const arg = (k, d) => Number((process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3)) || d;
const PEOPLE = Math.min(12, Math.max(2, arg("people", 9)));
const SEED = arg("seed", 1);
const STEP = arg("step", 30) * 1000;
/** So many of the ones over half an hour late are said one by one. */
const WHY = arg("why", 0);
const OLD = !!process.env.IN_PROCESS_ROOT;
const MIN = 60_000;
const SLOT = 90 * MIN;
const EP = 6;
/** How much of the talk a phone opened part way is told (lib/server/watch-along.ts). */
const READ_MAX = 300;
const GIFS = "http://127.0.0.1:59998";

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail.slice(0, 700) : JSON.stringify(detail).slice(0, 700)})` : ""}`);
  if (!ok) failed++;
};

// ---------- the night's clock ----------
const Real = Date;
const realNow = Real.now.bind(Real);
let ahead = 0;
globalThis.Date = new Proxy(Real, {
  construct: (T, args) => (args.length ? new T(...args) : new T(realNow() + ahead)),
  apply: () => new Real(realNow() + ahead).toString(),
  get: (T, k) => (k === "now" ? () => realNow() + ahead : Reflect.get(T, k)),
});

// ---------- the airing, and everybody's copy of it ----------
let s = SEED * 7919;
const R = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
/** Where the ads fell: a longer first part, then breaks at uneven gaps (tv-clock-nights.js's: 17 minutes of every hour are ads, almost without change). `len`, the show by itself. */
function airing(ads) {
  const len = SLOT - ads;
  const n = Math.max(2, Math.round(ads / MIN / (3.2 + R() * 0.8)));
  const share = (xs, of) => xs.map((x) => (x / xs.reduce((a, b) => a + b)) * of);
  const breaks = share(Array.from({ length: n }, () => 0.75 + R() * 0.5), ads);
  const first = Math.min((8 + R() * 6) * MIN, len * 0.35);
  const at = share(Array.from({ length: n }, () => 0.4 + R() * 1.2), len - first).slice(0, -1).reduce((a, g) => [...a, a.at(-1) + g], [first]);
  return { len: Math.floor(len), at, breaks, aired: (x) => Math.round(x + at.reduce((a, t, i) => a + (t < x ? breaks[i] : 0), 0)) };
}
const air = airing((23 + R() * 4) * MIN);

/**
 * How each of them watches: when they start (minutes after it began), what their phone says of their copy, and, so many ms after they started, what their own clock
 * says (`own`) and where on the airing their screen really is (`real`). A copy with none of the ads ends before the airing does, and its clock goes past both then.
 */
const noAds = (start, says, cut = 0) => ({
  start,
  own: (t) => (t >= air.len - cut ? SLOT + t - (air.len - cut) : t),
  real: (t) => (t >= air.len - cut ? SLOT : air.aired(t + cut)),
  says: () => says,
});
/** One whose number stops for its ads, four minutes of them an hour, at the show's own breaks: our clock's slow for them from the start (tv-clock.ts). */
const stops = (C, start) => {
  const e = C.lengthFor(SLOT, "CBS"), r = C.reading("ads", null, e), spot = C.spotAt(0), each = ((air.len / 3600_000) * 4 * MIN) / air.at.length;
  const shown = (t) => { let c = t; for (const b of air.at) if (c > b) c = Math.max(b, c - each); return c; };
  const clock = (t) => Math.min(r.end, Math.round(t * r.pace));
  return { start, holds: true, own: (t) => (shown(t) >= air.len ? SLOT + t : clock(t)), real: (t) => (shown(t) >= air.len ? SLOT : air.aired(shown(t))), says: (_, t) => ({ copy: C.copyMsOf(r, e, null), hold: C.holdOf(r, spot), late: C.furtherBy(r, spot, clock(t)) }) };
};
/** One whose owner's past every break in half a minute, and says so (`tells`: which of them) or doesn't: our clock runs through what it isn't told of. */
const skips = (C, start, tells = () => false) => {
  const e = C.lengthFor(SLOT, "CBS"), r = C.reading("rec", null, e);
  const shown = (t) => { let c = t; for (const b of air.at) if (c > b) c = Math.max(b, c - MIN / 2); return c; };
  const over = (t) => shown(t) >= air.len;
  // (Half a minute of going past a break: they're somewhere in it.)
  const at0 = (t) => { const i = air.at.indexOf(shown(t)); return i < 0 ? air.aired(shown(t)) : Math.round(air.aired(shown(t)) + ((t - air.at[i] - (i * MIN) / 2) / (MIN / 2)) * air.breaks[i]); };
  // Their clock as they leave it after each break they tell us of.
  const told = [{ t: 0, n: 0, spot: C.spotAt(0) }];
  air.at.forEach((b, i) => {
    const t = b + ((i + 1) * MIN) / 2, was = told.at(-1), to = tells(i) ? C.skipAds(r, was.spot, Math.min(SLOT, was.n + t - was.t)) : null;
    if (to) told.push({ t, n: to.n, spot: to.spot });
  });
  const at = (t) => { const x = told.findLast((y) => y.t <= t); return { n: Math.min(SLOT, x.n + t - x.t), spot: x.spot }; };
  return {
    start,
    own: (t) => (over(t) ? SLOT + t : at(t).n),
    real: (t) => (over(t) ? SLOT : at0(t)),
    says: (_, t) => { const x = at(t), show = C.shownBy(r, x.spot, x.n, e); return { copy: SLOT, late: C.furtherBy(r, x.spot, x.n), hold: C.holdOf(r, x.spot), ...(show !== null && { show }) }; },
  };
};
const ads = (start, says) => ({ start, own: (t) => t, real: (t) => Math.min(t, SLOT), says: () => says });
const KINDS = (guess, C) => ({
  recording: ads(20, { copy: SLOT }),
  "no ads": noAds(34, { copy: air.len }),
  "the airing": { start: 0, own: (t) => t, real: (t) => Math.min(t, SLOT), says: (behind) => ({ lag: behind }) },
  "no ads, a guess": noAds(40, { copy: guess }),
  "ads, can't skip": stops(C, 30),
  // (Nobody skipping the ads in a recording of it is ever ahead of it being on, so they start once there are as many minutes of it behind them as it has ads.)
  "ads, skipped": skips(C, 27, () => true),
  "a shorter cut": noAds(46, { copy: air.len - 4 * MIN }, 4 * MIN),
  "a recording, late": ads(60, { copy: SLOT }),
  "never said": ads(26, {}),
  "ads, skipped, half said": skips(C, 28, (i) => i % 2 === 1),
  "ads, skipped, never said": skips(C, 29),
});
const SAID_NOTHING = "never said";

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const A = require("./in-process").app();
  let extra = [];
  const clear = async () => {
    await pool.query("DELETE FROM live_results WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug LIKE 'zt-nd-%')");
    await pool.query("DELETE FROM show_calls WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug LIKE 'zt-nd-%')");
  };
  try {
    const fx = await fixture.up(pool, { seen: { alex: 5, riley: 5, jordan: 5, sam: 5 } });
    const sid = fx.seasonId;
    const couch = fx.couchId;
    await fixture.oftenIdols(pool, sid);
    await require("../../db/rulebooks.js").ensureSeasonRulebook(pool, sid);
    // On the air a minute ago, 90 minutes long.
    await pool.query("UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '1 minute')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '1 minute')::time WHERE id = $1", [sid]);
    // The couch: as many as were asked for. Whoever isn't wanted is off it; more than four are new.
    const ids = { ...fx.users };
    const names = ["alex", "riley", "jordan", "sam"];
    for (const who of names.splice(PEOPLE)) await pool.query("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couch, ids[who]]);
    while (names.length < PEOPLE) {
      const who = `p${names.length + 1}`;
      const id = crypto.randomUUID();
      const name = fixture.username(who);
      await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, now(), now())`, [id, name, `${name}@example.invalid`]);
      await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") SELECT $1, $2, 'credential', $2, password, now(), now() FROM account WHERE "userId" = $3`, [crypto.randomUUID(), id, ids.alex]);
      await pool.query("INSERT INTO user_settings (user_id) VALUES ($1)", [id]);
      await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member')", [couch, id]);
      await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 5)", [id, sid]);
      ids[who] = id;
      extra.push(id);
      names.push(who);
    }
    const W = A.load("src/lib/game/watch-along.ts");
    const kinds = Object.entries(KINDS(W.guessCopyMs(SLOT), A.load("src/lib/game/tv-clock.ts")));
    const all = [];
    for (const [i, who] of names.entries()) {
      const [kind, how] = kinds[i % kinds.length];
      const ask = await A.signIn(fixture.username(who), fixture.PASSWORD);
      // (Two of a kind aren't at the same minute.)
      const second = i >= kinds.length ? 7 : 0;
      all.push({ who, id: ids[who], kind, ...how, says: (t) => how.says(second * MIN, t), start: (how.start + second) * MIN, ask: (m, u, b) => ask(m, u, b, { "x-gys-gifs": GIFS }), i, since: -1, heard: null, rv: "", lines: new Map(), got: new Map(), sips: 0 });
    }
    console.log(`${PEOPLE} on the couch: ${all.map((p) => `${p.who}, ${p.kind}`).join("; ")}. The show's ${Math.round(air.len / MIN)} of the airing's 90 minutes.\n`);

    const base = `/api/seasons/${sid}/watch/${EP}`;
    const say = (o) => Object.entries(o).map(([k, v]) => `&${k}=${v}`).join("");
    const ok = (r, what) => {
      if (r.status !== 200) throw new Error(`${what}: ${r.status} ${r.text.slice(0, 300)}`);
      return r.json;
    };
    const { rows: cast } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [sid]);
    const gone = new Set((await pool.query("SELECT castaway_name AS n FROM season_decisions WHERE season_id = $1 AND kind = 'elimination'", [sid])).rows.map((r) => r.n));
    const still = cast.map((c) => c.name).filter((n) => !gone.has(n));

    /** Everything anybody's done: by what it is and its name, where on the airing whoever did it was, and their kind. Done by two, the earlier of them; scored again by the same one, it's the later time they say. */
    const made = new Map();
    let now = 0;
    const keep = (what, id, p, real) => {
      const key = `${what} ${id}`;
      const had = made.get(key);
      if (!had || had.real > real || had.by === p.id) made.set(key, { what, id, real, by: p.id, kind: p.kind, w: now });
    };
    const whereIs = (p, w) => (w < p.start ? -1 : p.real(w - p.start));
    const early = [];
    const late = new Map(), outliers = [];
    const reached = (p, what, id, real) => {
      const key = `${what} ${id}`;
      if (p.got.has(key)) return;
      p.got.set(key, real);
      const m = made.get(key);
      if (!m) throw new Error(`nobody made ${key}`);
      if (m.by === p.id) return;
      // (Said behind somebody who'd been past it already, it comes at once: nothing to time.)
      if (whereIs(p, m.w) < m.real) {
        const by = `${m.kind} > ${p.kind}`;
        if (!late.has(by)) late.set(by, []);
        late.get(by).push((real - m.real) / MIN);
        if (real - m.real > 30 * MIN) outliers.push({ what, id, said: `${m.kind} > ${p.kind}: ${m.what} ${String(id).slice(0, 8)}, done at ${(m.real / MIN).toFixed(1)} (their night's ${((m.w - all.find((x) => x.id === m.by).start) / MIN).toFixed(1)}), there at ${(real / MIN).toFixed(1)}` });
      }
      if (real < m.real && m.kind !== SAID_NOTHING) early.push({ what, from: m.kind, to: p.kind, min: +((m.real - real) / MIN).toFixed(1) });
    };

    let nextCall = 0;
    const calls = [];
    let polls = null;
    const acts = async (p, t, own, real) => {
      const m = Math.floor(t / MIN);
      const at = Math.min(own, SLOT);
      const here = { at, ...p.says(t) };
      // Every three minutes, a word; every third of them a GIF.
      if (m % 3 === p.i % 3) {
        const gif = m % 9 === p.i % 3;
        const send = () => p.ask("POST", `${base}?couch=${couch}`, gif ? { kind: "gif", gif: { id: `zt${p.i}x${m}`, url: `${GIFS}/media/zt/200w.gif`, w: 200, h: 150, title: "zt" }, ...here } : { kind: "text", text: `zt ${p.who} ${m}`, ...here });
        let r = await send();
        // (The night goes by faster here than anybody types.)
        for (let i = 0; r.status === 429 && i < 12; i++) {
          await new Promise((done) => setTimeout(done, 1000));
          r = await send();
        }
        ok(r, "a word");
        r = r.json;
        keep(gif ? "a GIF" : "a word", r.reaction.id, p, real);
      }
      // Every seven, somebody sat out: their own, and every other one somebody else has scored too.
      if (m % 7 === p.i % 7) {
        const k = Math.floor(m / 7);
        const name = still[(k % 2 ? k : k * 3 + p.i) % still.length];
        const r = await p.ask("POST", `${base}/results?couch=${couch}`, { entry: "satOut", moment: "satOut", people: [name], mode: p.kind === "the airing" ? "live" : "stream", ...here });
        if (r.status === 200) keep("a moment", r.json.id, p, real);
        else if (r.status !== 409) throw new Error(`a moment: ${r.status} ${r.text}`);
      }
      // A call every eleven, two minutes long, and how it went three minutes after.
      if (m % 11 === p.i % 11 && m > 0) {
        const q = `Is it ${nextCall++} times?`;
        const r = ok(await p.ask("POST", `${base}/calls?couch=${couch}`, { offer: "own", question: q, span: 2, answer: "Yes", ...here }), "a call");
        await pool.query("UPDATE show_calls SET created_at = now() - interval '15 seconds' WHERE id = $1", [r.id]);
        keep("a call", r.id, p, real);
        calls.push({ id: r.id, by: p, due: t + 3 * MIN });
      }
      for (const c of calls.filter((x) => x.by === p && !x.said && t >= x.due)) {
        const r = await p.ask("POST", `${base}/calls/${c.id}?couch=${couch}`, { said: "Yes", ...here });
        c.said = true;
        if (r.status === 200) keep("how a call went", c.id, p, real);
        else throw new Error(`how it went: ${r.status} ${r.text}`);
      }
      // The night's polls, each half a minute after it's asked.
      for (const q of polls ?? []) {
        // (At the same minute of everybody's own clock.)
        const asked = A.load("src/lib/game/night-polls.ts").usualMs(q, SLOT);
        if (p.got.has(`asked ${q.key}`) || own < asked + 30_000 || own > SLOT) continue;
        p.got.set(`asked ${q.key}`, real);
        const answer = q.form === "faces" ? polls.people[0].key : "1";
        const r = await p.ask("POST", `${base}/polls?couch=${couch}`, { poll: q.key, answer, asked, ...here });
        // (Where they were when it came up: an answer given within two minutes of that is about the question, and reaches the others as they're asked it, as it always has.)
        // (A clock that's been put on gets there sooner than the evening does.)
        let when = 0;
        while (when < asked && p.own(when) < asked) when += 1000;
        if (r.status === 200) keep("a poll", `${q.key} ${p.id}`, p, p.real(when));
        else throw new Error(`a poll: ${r.status} ${r.text}`);
      }
    };
    // (A poll that's come up for them is put away, which shows what's been said to it.)
    const looks = async (p, own, real, open = false, t = now - p.start) => {
      const at = Math.round(own);
      const says = say(p.says(t));
      // (Once it's over nothing's unsure of their clock any more: the phone reads it all again.)
      if (!p.over && at >= SLOT) Object.assign(p, { over: true, since: -1, heard: null, rv: "" });
      const asked = realNow();
      const r = ok(await p.ask("GET", `${base}?couch=${couch}&at=${at}&since=${open ? -1 : p.since}${open ? "&open=1" : ""}${p.heard === null || open ? "" : `&heard=${p.heard}`}&rv=${open ? "" : p.rv}${says}`), "a look");
      for (const x of r.reactions) {
        p.lines.set(x.id, x.runtimeMs);
        reached(p, x.gif ? "a GIF" : "a word", x.id, real);
      }
      if (r.results) for (const x of r.results) if (made.has(`a moment ${x.id}`)) reached(p, "a moment", x.id, real);
      if (!open) Object.assign(p, { heard: asked - 2000, since: Math.max(p.since, r.through >= 0 ? r.through : -1), rv: r.rv ?? p.rv });
      const c = ok(await p.ask("GET", `${base}/calls?couch=${couch}&at=${at}${says}&shut=${(polls ?? []).filter((q) => A.load("src/lib/game/night-polls.ts").usualMs(q, SLOT) <= at).map((q) => q.key).join(",")}`), "the calls");
      polls ??= c.polls?.polls?.length ? Object.assign(c.polls.polls, { people: c.polls.people }) : null;
      for (const x of c.calls) {
        reached(p, "a call", x.id, real);
        if (x.decision?.answer) reached(p, "how a call went", x.id, real);
      }
      for (const q of c.polls?.polls ?? []) for (const g of q.given ?? []) if (made.has(`a poll ${q.key} ${g.userId}`)) reached(p, "a poll", `${q.key} ${g.userId}`, real);
      return r;
    };

    const air0 = (await pool.query("SELECT ((premiere_date + 35) + air_time) AT TIME ZONE air_tz AS at FROM show_seasons WHERE id = $1", [sid])).rows[0].at.getTime();
    const end = Math.max(...all.map((p) => p.start)) + SLOT + 2 * MIN;
    const began = realNow();
    for (let w = MIN + STEP; w <= end; w += STEP) {
      ahead = air0 + w - realNow();
      now = w;
      const on = all.filter((p) => w >= p.start);
      for (const p of on) {
        const t = w - p.start;
        if (!p.on) {
          p.on = true;
          ok(await p.ask("POST", `${base}/session?couch=${couch}`, { at: Math.min(p.own(t), SLOT), mode: p.kind === "the airing" ? "live" : "stream", running: true, ad: false, ...p.says(t) }), "a start");
        }
        // Something a minute, at the minute; nothing once it's over.
        if (Math.floor(t / MIN) !== Math.floor((t - STEP) / MIN) && p.own(t) <= SLOT && p.real(t) < SLOT) await acts(p, t, p.own(t), p.real(t));
      }
      for (const p of on) await looks(p, p.own(w - p.start), p.real(w - p.start));
    }
    console.log(`(${made.size} things over ${Math.round(end / MIN)} minutes, in ${Math.round((realNow() - began) / 1000)} s)`);

    // ---------- early ----------
    const sum = (xs) => Object.entries(xs.reduce((a, x) => ({ ...a, [`${x.what}, ${x.from} > ${x.to}`]: Math.max(a[`${x.what}, ${x.from} > ${x.to}`] ?? 0, x.min ?? 0) }), {})).map(([k, v]) => `${k}: up to ${v} min`);
    check(!early.length, `nothing of anybody's reached somebody before they'd got to it${early.length ? `: ${early.length} did` : ""}`, sum(early).join("; "));
    if (early.length && OLD) for (const x of sum(early)) console.log(`      ${x}`);

    // ---------- how late ----------
    const mid = (xs) => xs.sort((a, b) => a - b)[xs.length >> 1];
    console.log("\n  how long after they'd passed it, in minutes of the airing         soonest  usually  latest   things");
    for (const [k, xs] of [...late].sort((a, b) => a[0].localeCompare(b[0]))) console.log(`  ${k.padEnd(62)} ${Math.min(...xs).toFixed(1).padStart(8)} ${mid(xs).toFixed(1).padStart(8)} ${Math.max(...xs).toFixed(1).padStart(7)} ${String(xs.length).padStart(8)}`);
    for (const x of outliers.slice(0, WHY)) {
      console.log(`      ${x.said}`);
      // (Who's scored it, and at which minute of theirs it's kept.)
      if (x.what === "a moment") for (const t of (await pool.query("SELECT user_id, runtime_ms, late_ms, taken_back_at FROM live_result_taps WHERE result_id = $1 ORDER BY runtime_ms", [x.id])).rows) console.log(`        ${all.find((p) => p.id === t.user_id)?.kind}: ${(t.runtime_ms / MIN).toFixed(1)}${t.late_ms ? ` and up to ${(t.late_ms / MIN).toFixed(1)} on` : ""}${t.taken_back_at ? ", taken back" : ""}`);
    }
    console.log("");
    if (OLD) return;

    // ---------- whole ----------
    // Half an hour on, everybody long finished.
    ahead = air0 + end + 30 * MIN - realNow();
    for (const p of all) {
      const over = end + 30 * MIN - p.start;
      await looks(p, p.own(over), p.real(over));
      const missing = [...made].filter(([k]) => !p.got.has(k)).map(([k, m]) => `${k} of ${m.kind}`);
      check(!missing.length, `${p.who} (${p.kind}) has all ${made.size} of them once it's over`, missing);
      const polled = new Map(p.lines);
      p.lines = new Map();
      await looks(p, p.own(over), p.real(over), true);
      // (What's unsure of a clock isn't any more once it's over.)
      // (And one opened again is told the newest hundreds: READ_MAX.)
      const whole = polled.size <= READ_MAX;
      check(whole ? polled.size === p.lines.size : p.lines.size === READ_MAX, `...and a phone opened again has ${whole ? "the same" : `the last ${READ_MAX} of what was said`}`, `${p.lines.size} of ${polled.size}`);
      check([...p.lines].every(([id, at]) => polled.has(id) && (p.holds || Math.abs(polled.get(id) - at) < 1000)), "...at the same minutes", [...p.lines].filter(([id, at]) => Math.abs(polled.get(id) - at) >= 1000).slice(0, 3).map(([id, at]) => [made.get(id)?.kind, polled.get(id), at]));
    }

    // ---------- the rule, twice ----------
    const T = A.load("src/lib/game/two-copies.ts");
    const guess = W.guessCopyMs(SLOT);
    const stamps = [];
    for (let m = 0; m <= 91; m += 3.5) for (const o of [{}, { copy: SLOT }, { copy: air.len }, { copy: guess }, { copy: air.len - 4 * MIN }, { aired: Math.round(m * 1.2 * MIN) }, { late: 7 * MIN }, { copy: guess, late: 3 * MIN }, { copy: SLOT, late: 12 * MIN }, { copy: SLOT, late: 12 * MIN, show: Math.round(m * 0.8 * MIN) }, { copy: SLOT, show: Math.round(m * 0.5 * MIN) }, { aired: Math.round(m * 1.1 * MIN), late: MIN }]) stamps.push({ at: Math.round(m * MIN) + 7, copy: null, aired: null, late: null, show: null, ...o });
    let apart = 0;
    for (const v of [{}, { copy: SLOT }, { copy: air.len }, { copy: guess }, { copy: air.len - 4 * MIN }, { aired: 50 * MIN }, { copy: guess, hold: 105_000 }, { copy: SLOT, hold: 45_000 }, { at: SLOT, copy: SLOT, hold: 45_000 }, { copy: guess, by: { at: 25 * MIN, ads: 8 * MIN } }, { copy: air.len, by: { at: 38 * MIN + 5, ads: 12 * MIN + 7 } }]) {
      const reader = { at: 40 * MIN, copy: null, aired: null, slot: SLOT, ...v };
      const { rows } = await pool.query(`SELECT ${T.placeSql(reader, { at: "t.a", copy: "t.c", aired: "t.r", late: "t.l", show: "t.s" })} AS p FROM unnest($1::int[], $2::int[], $3::int[], $4::int[], $5::int[]) WITH ORDINALITY t(a, c, r, l, s, o) ORDER BY t.o`, [stamps.map((x) => x.at), stamps.map((x) => x.copy), stamps.map((x) => x.aired), stamps.map((x) => x.late), stamps.map((x) => x.show)]);
      apart += rows.filter((r, i) => Number(r.p) !== T.placeFor(stamps[i], reader)).length;
    }
    check(!apart, `the database's own count of the rule is the rule, ${stamps.length * 11} ways`, `${apart} differ`);
  } finally {
    ahead = 0;
    await clear();
    await fixture.down(pool);
    if (extra.length) await pool.query(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [extra]);
    await A.close();
    await pool.end();
  }
  if (!OLD && failed) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
