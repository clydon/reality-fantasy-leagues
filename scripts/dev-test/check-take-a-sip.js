// Dev-only check of Take a sip's list over its real routes (docs/design-round/take-a-sip-list-spec.md; src/lib/server/sip.ts; migration 0585), in this process with no server up (in-process.js):
//   show   new-fixture.js's couch with Episode 6 on air: the first to open it makes the list and the others have the same one; a line changed on one phone is changed on the other; two at once; New
//          list and Undo, and both at once; words of your own, and the ones nobody may write; the watch along's own read brings it; watched privately, or on no couch; who can't; the next episode's
//   old    a night that was dealt before it was a list: its next read makes it one, once, with what somebody wrote still on it; a page from before it, still open, comes to no harm
//   game   a real game of a made-up league: the couch's talk brings it, and says "same" till it isn't; a game on no couch
//   lists  a list for a show of each kind, from its own rulebook (the library's), with its own moments counted only in the episodes before
//
//   node scripts/dev-test/check-take-a-sip.js [--only=show,old,game,lists]
//
// Local database only (.env.local's, or AUTH_DATABASE_URL); zt rows only, removed after. Needs migration 0585 (npm run migrate).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { app } = require("./in-process");

const ONLY = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7).split(",").filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail.slice(0, 500) : JSON.stringify(detail).slice(0, 500)})` : ""}`);
  if (!ok) failed++;
};
const words = (sip) => (sip?.list ?? []).map((l) => l.words);
const same = (a, b) => JSON.stringify(a?.list) === JSON.stringify(b?.list);

async function couch(pool, a) {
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
  const base = `/api/seasons/${fx.seasonId}/watch/6`;
  const q = `?couch=${fx.couchId}`;
  return { fixture, fx, as, base, q, read: async (who) => (await as[who]("GET", `${base}/sip${q}`)).json?.sip, act: (who, body) => as[who]("POST", `${base}/sip${q}`, body) };
}

async function show(pool, a) {
  const { fixture, fx, as, base, q, read, act } = await couch(pool, a);
  const { jordan } = fx.users;

  // ---------- the first to open it ----------
  check((await read("alex")) === null, "nobody's opened it: there's no list");
  let r = await Promise.all([act("alex", { list: "new", round: 0 }), act("riley", { list: "new", round: 0 })]);
  let sip = await read("alex");
  check(r.every((x) => x.status === 200 && same(x.json.sip, sip)) && sip.list.length === 7 && sip.list[6].rare && sip.list.filter((l) => l.rare).length === 1, "two open it at the very same moment: one list, six lines and one to finish on, the same for both", r.map((x) => x.text));
  check(!sip.undo, "there's none before it to go back to");
  const { bank } = (await as.alex("GET", `${base}/sip${q}&bank=1`)).json;
  check(bank.some((c) => c.own && /idol/.test(c.words)) && words(sip).some((w) => /idol/.test(w)), "the show's own are on it, by what's been in the episodes before", words(sip));

  // ---------- a line changed ----------
  const line = sip.list[2].words;
  r = await act("riley", { line, words: "  The dog   barks " });
  check(r.status === 200 && r.json.sip.list[2].words === "The dog barks", "riley changes one, in its place", r.text);
  check(words(await read("alex"))[2] === "The dog barks", "...and it's changed on alex's");
  r = await as.alex("GET", `${base}/calls${q}&at=60000`);
  check(words(r.json.sip)[2] === "The dog barks", "the watch along's own read brings it", r.json.sip);
  r = await act("alex", { line, words: "It snows" });
  check(r.status === 409, "alex changes the one that just went: no, and why", r.text);
  sip = await read("alex");
  r = await Promise.all([act("alex", { line: sip.list[0].words, words: "It snows" }), act("riley", { line: sip.list[1].words, words: "It rains" })]);
  check(r.every((x) => x.status === 200) && words(await read("alex")).slice(0, 3).join() === "It snows,It rains,The dog barks", "two lines changed at once: both are", r.map((x) => x.text));
  r = await act("alex", { line: "It snows", words: "x".repeat(27) });
  check(r.status === 400, "too long for a line: no", r.text);
  r = await act("alex", { line: "It snows", words: "it RAINS" });
  check(r.status === 400, "on it already: no", r.text);
  r = await act("alex", { line: "It snows", words: `Those ${Buffer.from("ZmFnZ290cw==", "base64").toString()}` });
  check(r.status === 400, "no slur goes, as anywhere", r.text);
  r = await act("alex", { line: sip.list[6].words, words: "The power goes out" });
  check(r.json.sip.list[6].rare && r.json.sip.list[6].words === "The power goes out", "the one to finish on is still the one to finish on");

  // ---------- another list, and back ----------
  const room = async () => (await pool.query("SELECT v::int AS v FROM room_versions WHERE season_id = $1 AND couch_id = $2", [fx.seasonId, fx.couchId])).rows[0]?.v ?? 0;
  const v = await room();
  const was = await read("alex");
  r = await act("alex", { list: "new", round: was.round });
  const next = r.json.sip;
  check(r.status === 200 && next.round === was.round + 1 && next.undo && words(next).filter((w) => words(was).includes(w)).length <= 1, "New list: another one", { was: words(was), next: words(next) });
  check((await room()) > v, "...and the room moves, so every phone on it reads again");
  check(same(await read("riley"), next), "...on riley's too");
  r = await act("riley", { list: "new", round: was.round });
  check(same(r.json.sip, next), "riley had tapped it as well: it's the one that's out, not a third", r.text);
  r = await act("alex", { undo: next.round });
  check(same(r.json.sip, was) && !r.json.sip.undo, "Undo: the one before, with everything that was changed on it", r.text);
  r = await act("alex", { undo: next.round });
  check(r.status === 200 && same(r.json.sip, was), "...twice is once", r.text);
  const two = await read("alex");
  r = await Promise.all([act("alex", { list: "new", round: two.round }), act("riley", { list: "new", round: two.round })]);
  sip = await read("alex");
  check(sip.round === two.round + 1 && r.every((x) => same(x.json.sip, sip)), "both tap New list at once: one new list", r.map((x) => x.text));
  const swapped = sip.list[3].words;
  await act("riley", { line: swapped, words: "A cat" });
  r = await act("alex", { undo: sip.round });
  check(same(r.json.sip, two), "Undo after somebody's changed a line of the new one: the old one, whole", r.text);

  // ---------- who can't, and whose it is ----------
  r = await as.sam("GET", `${base}/sip${q}`);
  check(r.status === 403, "sam's three episodes back: not till he's there", r.text);
  r = await as.casey("GET", `${base}/sip${q}`);
  check(r.status >= 400, "casey isn't on the couch: no", r.text);
  await pool.query("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [jordan, fx.seasonId]);
  check((await read("jordan")) === null, "watched privately: a list of his own, and none yet");
  await pool.query("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [jordan, fx.seasonId]);
  check(same(await read("jordan"), await read("alex")), "...and the couch's once he isn't");
  r = await as.sam("POST", `/api/seasons/${fx.seasonId}/watch/4/sip`, { list: "new", round: 0 });
  check(r.status === 200 && r.json.sip.list.length === 7, "on no couch: a list of your own", r.text);
  r = await act("alex", {});
  check(r.status === 400, "nothing asked: no", r.text);
  check(!Object.values(fx.users).some((id) => JSON.stringify(two).includes(id)), "and nobody's in what it says");

  // ---------- next time ----------
  await pool.query("UPDATE sip_games SET episode = 5 WHERE season_id = $1 AND couch_id = $2", [fx.seasonId, fx.couchId]);
  const had = words(two);
  r = await act("alex", { list: "new", round: 0 });
  check(words(r.json.sip).filter((w) => had.includes(w)).length <= 1, "the next episode's is another one", { had, now: words(r.json.sip) });
  await fixture.down(pool);
}

async function old(pool, a) {
  const { fixture, fx, read, act } = await couch(pool, a);
  const { alex, riley } = fx.users;
  const cards = [
    { id: "1-1", words: "Somebody says “blindside”", n: 4, who: [alex] },
    { id: "1-2", words: "Grandpa says he knew it", n: null, by: riley, who: [riley] },
    { id: "1-3", words: "A hug", n: 5, who: [riley], off: true },
    { id: "1-4", words: "Somebody cries", n: 3, who: "all" },
  ];
  const { rows } = await pool.query("INSERT INTO sip_games (season_id, episode, couch_id, made_by, cards, round) VALUES ($1, 6, $2, $3, $4, 3) RETURNING id", [fx.seasonId, fx.couchId, alex, JSON.stringify(cards)]);
  await pool.query("INSERT INTO sip_taps (user_id, key, game_id, card, at_ms) VALUES ($1, gen_random_uuid(), $2, '1-1', 60000)", [alex, rows[0].id]);
  const [x, y] = await Promise.all([read("alex"), read("riley")]);
  check(x?.list?.length === 7 && same(x, y), "old: a night that was dealt, read by two at once: one list", [x, y]);
  check(["“Blindside”", "Grandpa says he knew it", "Somebody cries"].every((w) => words(x).includes(w)), "old: what was out on the table is on it, and what somebody wrote", words(x));
  check(same(await read("alex"), x), "old: once");
  // A page that was open through the release: what it sends, and what it reads of an answer.
  for (const body of [{ tap: "1-1", key: "zt", at: 1 }, { in: true }, { out: true }, { put: [], round: 3 }, { again: true }]) {
    const r = await act("alex", body);
    check(r.status === 200 && same(r.json.sip, x) && r.json.sip.out === true && Array.isArray(r.json.sip.cards) && typeof r.json.sip.counts === "object", `old: a page from before sends ${Object.keys(body)[0]}: nothing's done, and it has what it reads`, r.text);
  }
  check((await pool.query("SELECT count(*)::int AS n FROM sip_taps WHERE game_id = $1", [rows[0].id])).rows[0].n === 1, "old: the taps are left where they are");
  const r = await act("riley", { list: "new", round: 3 });
  check(r.status === 200 && r.json.sip.round === 4 && r.json.sip.undo, "old: and it's a list like any other after", r.text);
  await fixture.down(pool);
}

async function game(pool, a) {
  const fixture = require("./new-fixture");
  const fx = await fixture.up(pool);
  const as = {};
  for (const who of ["alex", "riley", "sam"]) as[who] = await a.signIn(fixture.username(who), fixture.PASSWORD);
  const [league, event] = ["football/zt-sip", "zt-sip-1"];
  const on = `league=${encodeURIComponent(league)}&event=${event}`;
  const talk = async (who, more = "") => (await as[who]("GET", `/api/sports/league/chat?league=${encodeURIComponent(league)}&couch=${fx.couchId}&on=${event}${more}`)).json;
  const act = (who, body, couch = `&couch=${fx.couchId}`) => as[who]("POST", `/api/sports/sip?${on}${couch}`, body);
  try {
    check((await talk("alex")).sip === null, "game: the couch's talk says there's none");
    let r = await act("alex", { list: "new", round: 0 });
    const sip = r.json.sip;
    const { LISTS } = a.load("src/lib/game/sip/lists.ts");
    const { short } = a.load("src/lib/game/sip/list.ts");
    check(r.status === 200 && sip.list.every((l) => LISTS.football.some(([w]) => short(w) === l.words)), "game: a football game's own", r.text);
    console.log(`      ${words(sip).join(" · ")}`);
    let t = await talk("riley", `&clock=${Date.now() - 300_000}`);
    check(same(t.sip, sip) && !!t.sipAs, "game: the talk brings it to riley, on any clock", t.sip);
    check((await talk("riley", `&sip=${t.sipAs}`)).sip === "same", "game: ...and says only that it's the same till it isn't");
    await act("alex", { line: sip.list[0].words, words: "The neighbors cheer" });
    t = await talk("riley", `&sip=${t.sipAs}`);
    check(words(t.sip)[0] === "The neighbors cheer", "game: a line changed is changed on hers", t.sip);
    r = await as.sam("POST", `/api/sports/sip?${on}`, { list: "new", round: 0 });
    check(r.status === 200 && r.json.sip.list.length === 7, "game: by yourself, on no couch", r.text);
    check((await as.riley("GET", `/api/sports/sip?${on}`)).json.sip === null, "game: ...and nobody else's");
    r = await as.alex("GET", `/api/sports/sip?league=nope&event=${event}`);
    check(r.status === 400, "game: which game?", r.text);
  } finally {
    await pool.query("DELETE FROM sip_games WHERE league = $1", [league]);
    await fixture.down(pool);
  }
}

/** A show of each kind with the library's own rulebook on it, two episodes in. */
async function lists(pool, a) {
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
      const at = `/api/seasons/${ss[0].id}/watch/2/sip`;
      const r = await alex("GET", `${at}?bank=1`);
      check(r.status === 200 && r.json.bank.length >= 20 && r.json.bank.some((c) => c.words.includes(has)), `${id ?? `a ${type} show with no rulebook`}: its kind's`, r.text);
      const l = await alex("POST", at, { list: "new", round: 0 });
      check(l.json?.sip?.list.length === 7, "...and a list of it", l.text);
      console.log(`      ${words(l.json?.sip).join(" · ")}`);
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
  try {
    if (want("show")) await show(pool, a);
    if (want("old")) await old(pool, a);
    if (want("game")) await game(pool, a);
    if (want("lists")) await lists(pool, a);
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
