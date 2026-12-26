// Dev-only check of Take a sip over its real routes (docs/PLAN-show-calls.md, "Take a sip"; src/lib/server/sip.ts; migration 0531), in this process with no server up (in-process.js):
//   show   new-fixture.js's couch with Episode 6 on air: alex deals, riley and jordan come to it; one of them behind on their own clock; the same thing tapped by two; a tap from somebody who had no
//          signal for a minute, sent twice; Undo, before and after it got there; words somebody wrote waiting for whoever isn't there yet; dealt again and put back; sitting it out; somebody who
//          arrives halfway; watched privately, or on no couch; who can't; the same cards next time; and that the watch along's own read brings it, moves the room, and says when to look again
//   game   a real game of a made-up league: the couch's talk brings it, by each person's place in the game; a game on no couch
//   lists  what's dealt on a show of each kind, from its own rulebook (the library's), with its own moments counted only in the episodes before
//
//   node scripts/dev-test/check-take-a-sip.js [--only=show,game,lists]
//
// Local database only (.env.local's, or AUTH_DATABASE_URL); zt rows only, removed after. Needs migration 0531 (npm run migrate).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const { app } = require("./in-process");

const ONLY = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7).split(",").filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
const MIN = 60_000;
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail.slice(0, 500) : JSON.stringify(detail).slice(0, 500)})` : ""}`);
  if (!ok) failed++;
};
const key = () => crypto.randomUUID();
const cardOf = (sip, id) => sip.cards.find((c) => c.who.includes(id));
const all = (sip) => sip.cards.find((c) => c.who === "all");
const laid = (sip) => sip.cards.map(({ words, who }) => ({ words, who }));
/** A deal as a phone makes one, with the app's own rules. */
const dealt = (D, b, people, seed, not = []) => D.deal({ bank: b.bank, people, seed, not }).map(({ words, who }) => ({ words, who }));

async function show(pool, a, D) {
  const fixture = require("./new-fixture");
  const fx = await fixture.up(pool);
  await fixture.oftenIdols(pool, fx.seasonId);
  await require("../../db/rulebooks.js").ensureSeasonRulebook(pool, fx.seasonId);
  await pool.query(
    `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::time WHERE id = $1`,
    [fx.seasonId]
  );
  const as = {};
  for (const who of ["alex", "riley", "jordan", "sam", "casey"]) as[who] = await a.signIn(fixture.username(who), fixture.PASSWORD);
  const { alex, riley, jordan } = fx.users;
  const base = `/api/seasons/${fx.seasonId}/watch/6`;
  const q = `?couch=${fx.couchId}`;
  const read = async (who, at) => (await as[who]("GET", `${base}/sip${q}${at == null ? "" : `&at=${at}`}`)).json?.sip;
  const act = (who, body) => as[who]("POST", `${base}/sip${q}`, body);
  const tap = (who, card, at, more = {}) => act(who, { tap: card, at, key: key(), tapped: Date.now(), ...more });
  const undo = (who, k, at) => as[who]("DELETE", `${base}/sip/${k}${q}&at=${at}`);
  const clock = (who, at) => as[who]("POST", `${base}/session${q}`, { at, mode: "stream", running: true, ad: false });

  // ---------- the deal ----------
  check((await read("alex", 0)) === null, "nobody's dealt: nothing's there");
  await clock("alex", 10 * MIN);
  await clock("riley", 4 * MIN);
  let r = await as.alex("GET", `${base}/sip${q}&bank=1`);
  const bank = r.json;
  check(r.status === 200 && bank.bank.length > 30 && bank.bank.some((c) => c.own && /idol/.test(c.words)), "what it's dealt from: the show's own first, by what's been in the episodes before", bank.bank?.slice(0, 4));
  check(bank.people.map((p) => p.id).join() === [alex, riley].join(), "for whoever has it open: you, and riley", bank.people);
  check(bank.same === null && bank.not.length === 0, "no last time");
  r = await act("alex", { put: dealt(D, bank, [alex, riley], "one"), round: 0, at: 10 * MIN });
  let sip = r.json?.sip;
  check(r.status === 200 && sip.in && sip.cards.length === 3 && cardOf(sip, alex) && cardOf(sip, riley) && all(sip), "alex deals: a card each and one for everybody", r.text);
  check(sip.cards.every((c) => c.n >= 1), "each says how often");
  for (const p of [alex, riley]) check(cardOf(sip, p).n + all(sip).n <= 10, "ten sips at the most");
  check((await read("riley", 4 * MIN))?.in === true, "riley has hers at once, behind or not");
  r = await act("riley", { put: dealt(D, bank, [riley], "other"), round: 0, at: 4 * MIN });
  check(r.status === 409, "two at once deal: the first is what's out", r.text);

  // ---------- taps, each at their own moment ----------
  const mine = cardOf(sip, alex).id;
  const hers = cardOf(sip, riley).id;
  r = await tap("alex", hers, 10 * MIN);
  check(r.status === 200 && r.json.sip.counts[hers] === 1 && r.json.sip.yours.length === 1, "alex sees riley's: it's there as he taps it", r.text);
  check(!(await read("riley", 4 * MIN)).counts[hers], "riley's six minutes behind: not a word of it yet");
  let hear = await read("riley", 10 * MIN);
  check(hear.counts[hers] === 1 && hear.sips[0].who === alex && hear.sips[0].card === hers, "...and once she's there, it's hers, and alex saw it", hear);
  r = await tap("riley", hers, 10 * MIN + 3_000);
  check(r.status === 200 && r.json.sip.counts[hers] === 1, "she taps the same thing three seconds later on her own clock: one sip, not two", r.text);
  r = await tap("riley", hers, 11 * MIN);
  check(r.json.sip.counts[hers] === 2, "a minute on, it's another", r.text);
  r = await Promise.all([tap("alex", mine, 12 * MIN), tap("riley", mine, 12 * MIN + 1_000)]);
  check((await read("alex", 13 * MIN)).counts[mine] === 1, "two thumbs at the very same moment: one", r.map((x) => x.text));
  const [k1, k2] = [key(), key()];
  await act("alex", { tap: mine, at: 14 * MIN, key: k1, tapped: Date.now() });
  await act("alex", { tap: mine, at: 14 * MIN + 400, key: k2, tapped: Date.now() + 1 });
  check((await read("alex", 15 * MIN)).counts[mine] === 2, "one thumb down twice is one tap");

  // ---------- Undo ----------
  r = await undo("alex", k1, 15 * MIN);
  check(r.status === 200 && r.json.sip.counts[mine] === 1, "Undo: gone", r.text);
  r = await act("alex", { tap: mine, at: 14 * MIN, key: k1, tapped: Date.now() });
  check(r.status === 200 && r.json.sip.counts[mine] === 1, "...and said again after, it stays gone", r.text);
  const early = key();
  await undo("alex", early, 15 * MIN);
  r = await act("alex", { tap: mine, at: 16 * MIN, key: early, tapped: Date.now() });
  check(r.json.sip.counts[mine] === 1, "taken back before it ever got here: it never comes", r.text);
  // Both saw it; one takes theirs back, and it's still the other's.
  const both = key();
  await act("alex", { tap: hers, at: 18 * MIN, key: both, tapped: Date.now() });
  await tap("riley", hers, 18 * MIN + 2_000);
  await undo("alex", both, 19 * MIN);
  hear = await read("alex", 19 * MIN);
  check(hear.counts[hers] === 3 && hear.sips.at(-1).who === riley, "two saw it and one takes theirs back: it's the other one's still", hear.sips);
  r = await undo("riley", k2, 19 * MIN);
  check((await read("alex", 19 * MIN)).counts[hers] === 3, "nobody undoes anybody else's");

  // ---------- no signal for a minute ----------
  const gone = key();
  const late = { tap: mine, at: 20 * MIN, key: gone, tapped: Date.now() - MIN };
  r = [await act("riley", late), await act("riley", late)];
  hear = await read("alex", 21 * MIN);
  check(r.every((x) => x.status === 200) && hear.counts[mine] === 2, "tapped with no signal, sent a minute after and then again: it's in, once, where it was", hear);
  check(hear.sips.at(-1).at === 20 * MIN, "...at its own moment, not when it came");

  // ---------- somebody arrives halfway ----------
  check((await read("jordan", 0)).in === false, "jordan opens it: not dealt in yet");
  const before = await read("alex", 21 * MIN);
  r = await act("jordan", { in: true, at: 0 });
  sip = r.json.sip;
  check(r.status === 200 && sip.in && sip.cards.length === 4 && cardOf(sip, jordan).n + all(sip).n <= 10, "dealt in: a card of his own", r.text);
  check(Object.keys(sip.counts).length === 0, "...at the start of it, with nothing said of what's come");
  const after = await read("alex", 21 * MIN);
  check(before.cards.every((c) => after.cards.some((x) => x.id === c.id && x.words === c.words)) && after.counts[mine] === before.counts[mine], "nobody else's card changes, nor its count");
  r = await act("jordan", { in: true, at: 0 });
  check(r.json.sip.v === sip.v, "asked again, nothing happens");

  // ---------- words of your own ----------
  const his = cardOf(after, jordan);
  r = await act("riley", { put: laid(after).map((c) => (c.words === his.words ? { ...c, words: "Mike finds the idol" } : c)), round: after.round, at: 25 * MIN });
  check(r.status === 200 && cardOf(r.json.sip, jordan).words === "Mike finds the idol" && cardOf(r.json.sip, jordan).n === null, "riley writes one for jordan, 25 minutes in", r.text);
  check(cardOf(await read("jordan", 5 * MIN), jordan).words === his.words, "jordan's five minutes in: his card's still the one it was");
  r = await tap("jordan", his.id, 6 * MIN);
  check(r.status === 200 && r.json.sip.counts[his.id] === 1, "...and it still counts when it happens", r.text);
  check(cardOf(await read("jordan", 25 * MIN), jordan).words === "Mike finds the idol", "...till he gets there");
  r = await act("riley", { put: laid(await read("riley", 26 * MIN)).map((c, i) => (i ? c : { ...c, words: "x".repeat(60) })), round: r.json.sip.round, at: 26 * MIN });
  check(r.status === 400, "too long to read at a glance: no", r.text);

  // ---------- dealt again, and put back ----------
  const was = await read("alex", 30 * MIN);
  r = await act("alex", { put: dealt(D, bank, [alex, riley, jordan], "two", was.cards.map((c) => c.words)), round: was.round, at: 30 * MIN });
  sip = r.json.sip;
  check(r.status === 200 && sip.cards.length === 4 && !sip.cards.some((c) => was.cards.some((x) => x.words === c.words)), "dealt again: four new cards", r.text);
  check(sip.did.length >= 2, "what came on the old ones is still what the show did", sip.did);
  r = await act("alex", { put: laid(was), round: sip.round, at: 30 * MIN });
  sip = r.json.sip;
  check(sip.cards.map((c) => c.id).sort().join() === was.cards.map((c) => c.id).sort().join() && sip.counts[mine] === was.counts[mine], "put back: the same cards, their counts with them", r.text);
  check(cardOf(await read("jordan", 7 * MIN), jordan).words === his.words, "...and riley's words wait for jordan still");

  // ---------- sitting it out ----------
  r = await act("riley", { out: true, at: 30 * MIN });
  check(r.json.sip.out && !r.json.sip.in && r.json.sip.cards.length === 3, "riley sits it out: her card goes", r.text);
  r = await act("riley", { in: true, at: 30 * MIN });
  check(r.json.sip.in && !r.json.sip.out, "...and she's back in with a tap");

  // ---------- not telling the couch they're watching ----------
  await act("jordan", { out: true, at: 0 });
  await pool.query("UPDATE sip_games SET sat_out = '[]' WHERE season_id = $1", [fx.seasonId]);
  await pool.query("INSERT INTO user_settings (user_id, share_where) VALUES ($1, false) ON CONFLICT (user_id) DO UPDATE SET share_where = false", [jordan]);
  check((await read("jordan", 0)).quiet === true && !(await read("riley", 0)).quiet, "with When I'm watching off, a card's there to ask for and never just dealt");
  r = await act("jordan", { in: true, at: 0 });
  check(r.json.sip.in && !r.json.sip.quiet, "...and it's his once he asks");
  await pool.query("UPDATE user_settings SET share_where = true WHERE user_id = $1", [jordan]);

  // ---------- the watch along's own read ----------
  const room = async () => (await pool.query("SELECT v::int AS v FROM room_versions WHERE season_id = $1 AND couch_id = $2", [fx.seasonId, fx.couchId])).rows[0]?.v ?? 0;
  const v = await room();
  await tap("alex", mine, 32 * MIN);
  check((await room()) > v, "a tap moves the room, so every phone on it reads again");
  r = await as.riley("GET", `${base}/calls${q}&at=${32 * MIN - 4_000}`);
  check(r.json.sip?.id === sip.id && r.json.next?.ms === 32 * MIN, "the calls' read brings it, and says to look again as she gets to the next", { next: r.json.next });
  check((await as.riley("GET", `${base}/calls${q}&at=${20 * MIN}`)).json.next?.ms !== 32 * MIN, "...but not twelve minutes before, which would say when something happens");

  // ---------- who can't, and whose it is ----------
  r = await as.sam("GET", `${base}/sip${q}&at=0`);
  check(r.status === 403, "sam's three episodes back: no", r.text);
  r = await as.casey("GET", `${base}/sip${q}&at=0`);
  check(r.status >= 400, "casey isn't on the couch: no", r.text);
  r = await act("alex", { put: [{ words: "A hug", who: [alex, fx.users.casey] }, { words: "Somebody whispers", who: "all" }], round: sip.round, at: 0 });
  check(r.status === 400, "no card for somebody who isn't on it", r.text);
  r = await tap("alex", mine, 5 * 60 * MIN);
  check(r.status === 409, "a tap past what's aired: no", r.text);
  await pool.query("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [jordan, fx.seasonId]);
  check((await read("jordan", 40 * MIN)) === null, "watched privately: the couch's isn't his to see, nor his theirs");
  await pool.query("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [jordan, fx.seasonId]);
  r = await as.sam("POST", `/api/seasons/${fx.seasonId}/watch/4/sip`, { put: dealt(D, bank, [fx.users.sam], "solo"), round: 0, at: 0 });
  check(r.status === 200 && r.json.sip.cards.length === 2, "on no couch: one card, and the one for everybody", r.text);
  r = await act("alex", { put: [{ words: `Those ${Buffer.from("base64", "base64").toString()}s`.slice(0, 42), who: [alex] }, { words: "A hug", who: "all" }], round: sip.round, at: 0 });
  check(r.status === 400, "no slur goes, as anywhere", r.text);

  // ---------- next time ----------
  r = await act("riley", { again: true, at: 50 * MIN });
  check(r.json.sip.again === true, "the same cards next time");
  await pool.query("UPDATE sip_games SET episode = 5 WHERE id = $1", [sip.id]);
  r = await as.alex("GET", `${base}/sip${q}&bank=1`);
  check(r.json.same?.length === 4 && r.json.not.length === 0, "the next episode's deal has them", r.json.same);
  await pool.query("UPDATE sip_games SET again = false WHERE id = $1", [sip.id]);
  r = await as.alex("GET", `${base}/sip${q}&bank=1`);
  check(r.json.same === null && r.json.not.length === 4, "...or, asked for new ones, none of them", r.json.not);
  const said = JSON.stringify(sip.did);
  check(!Object.values(fx.users).some((id) => said.includes(id)), "and the end names nobody");
  await fixture.down(pool);
}

async function game(pool, a, D) {
  const fixture = require("./new-fixture");
  const fx = await fixture.up(pool);
  const as = {};
  for (const who of ["alex", "riley", "sam"]) as[who] = await a.signIn(fixture.username(who), fixture.PASSWORD);
  const { alex, riley } = fx.users;
  const [league, event] = ["football/zt-sip", "zt-sip-1"];
  const on = `league=${encodeURIComponent(league)}&event=${event}`;
  const talk = async (who, more = "") => (await as[who]("GET", `/api/sports/league/chat?league=${encodeURIComponent(league)}&couch=${fx.couchId}&on=${event}${more}`)).json;
  const act = (who, body, couch = `&couch=${fx.couchId}`) => as[who]("POST", `/api/sports/sip?${on}${couch}`, body);
  try {
    check((await talk("alex")).sip === null, "game: the couch's talk says there's none");
    await talk("riley");
    const bank = (await as.alex("GET", `/api/sports/sip?${on}&couch=${fx.couchId}&bank=1`)).json;
    check(bank.bank.some((c) => c.words === "A flag") && bank.people.length === 2, "game: a football game's own cards, for the two who have it open", bank.people);
    const now = Date.now();
    let r = await act("alex", { put: dealt(D, bank, [alex, riley], "g"), round: 0, at: now });
    const sip = r.json.sip;
    check(r.status === 200 && sip.cards.length === 3, "game: dealt", r.text);
    const hers = sip.cards.find((c) => c.who.includes(riley)).id;
    r = await act("alex", { tap: hers, at: now, key: key(), tapped: now });
    check(r.json.sip.counts[hers] === 1, "game: a tap", r.text);
    r = await act("alex", { tap: hers, at: null, key: key(), tapped: Date.now() - 20_000 });
    check(r.status === 200 && r.json.sip.counts[hers] === 2, "game: live, a phone needn't say where it is: it's when the thumb came down", r.text);
    await act("alex", { put: laid(r.json.sip), round: r.json.sip.round, at: null });
    let t = await talk("riley");
    check(t.sip?.counts[hers] === 2 && !!t.sipAs, "game: live, the talk brings it to riley", t.sip);
    check((await talk("riley", `&sip=${t.sipAs}`)).sip === "same", "game: ...and says only that it's the same till it isn't");
    t = await talk("riley", `&clock=${now - 5 * MIN}`);
    check(t.sip && !t.sip.counts[hers], "game: on a clock of her own five minutes behind, not a word of it", t.sip);
    r = await as.sam("POST", `/api/sports/sip?${on}`, { put: dealt(D, bank, [fx.users.sam], "s"), round: 0, at: now });
    check(r.status === 200 && r.json.sip.cards.length === 2, "game: by yourself, on no couch", r.text);
    check((await as.sam("GET", `/api/sports/sip?${on}&at=${now}`)).json.sip.cards.length === 2 && (await as.riley("GET", `/api/sports/sip?${on}&at=${now}`)).json.sip === null, "game: ...and nobody else's");
    r = await as.alex("GET", `/api/sports/sip?league=nope&event=${event}`);
    check(r.status === 400, "game: which game?", r.text);
  } finally {
    await pool.query("DELETE FROM sip_games WHERE league = $1", [league]);
    await fixture.down(pool);
  }
}

/** A show of each kind with the library's own rulebook on it, two episodes in. */
async function lists(pool, a, D) {
  const fixture = require("./new-fixture");
  const { libraryRulebook } = require("../../src/lib/game/formats/library/index.js");
  const fx = await fixture.up(pool);
  const alex = await a.signIn(fixture.username("alex"), fixture.PASSWORD);
  const kinds = [
    ["below-deck", "series", "Reality", "unprofessional"],
    ["scrubs", "series", "Scripted", "interrupted"],
    ["saturday-night-live", "talk", "Variety", "host"],
    [null, "series", "Scripted", "interrupted"],
    [null, "talk", "Talk Show", "host"],
    [null, "competition", "Reality", "journey"],
  ];
  try {
    for (const [id, kind, type, has] of kinds) {
      const slug = `zt-sip-${id ?? `${kind}-none`}`;
      const { rows: s } = await pool.query("INSERT INTO shows (slug, name, kind, listing) VALUES ($1, $2, $3, $4) RETURNING id", [slug, `ZT ${id ?? kind}`, kind, JSON.stringify({ type })]);
      const { rows: ss } = await pool.query("INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_count) VALUES ($1, 1, 'ZT', 'airing', (now() - interval '15 days')::date, '20:00', 'America/New_York', 10) RETURNING id", [s[0].id]);
      if (id) await pool.query("INSERT INTO rulebooks (name, kind, owner_kind, season_id, status, blocks) VALUES ('ZT', $1, 'season', $2, 'in_force', $3)", [kind, ss[0].id, JSON.stringify(libraryRulebook(id).blocks)]);
      await pool.query("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 1)", [fx.users.alex, ss[0].id]);
      const r = await alex("GET", `/api/seasons/${ss[0].id}/watch/2/sip?bank=1`);
      check(r.status === 200 && r.json.bank.length >= 20 && r.json.bank.some((c) => c.words.includes(has)), `${id ?? `a ${type} show with no rulebook`}: its kind's cards`, r.text);
      if (r.status === 200) console.log(`      ${D.deal({ bank: r.json.bank, people: ["1", "2", "3"], seed: slug }).map((c) => `${c.words} (${c.n})`).join(" · ")}`);
    }
  } finally {
    await pool.query("DELETE FROM show_seasons WHERE show_id IN (SELECT id FROM shows WHERE slug LIKE 'zt-sip-%')");
    await pool.query("DELETE FROM shows WHERE slug LIKE 'zt-sip-%'");
    await fixture.down(pool);
  }
}

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const a = app({ whole: true });
  const D = a.load("src/lib/game/sip/deal.ts");
  try {
    if (want("show")) await show(pool, a, D);
    if (want("game")) await game(pool, a, D);
    if (want("lists")) await lists(pool, a, D);
  } catch (e) {
    failed++;
    console.error(e);
    await require("./new-fixture").down(pool).catch(() => {});
  } finally {
    await a.settled();
    await a.close();
    await pool.end();
  }
  console.log(failed ? `\n${failed} failed` : "\nAll good");
  process.exit(failed ? 1 : 0);
})();
