// Dev-only check of "Will we see it?" (docs/PLAN-story-games.md; src/lib/server/story.ts; migration 0530) over the real routes, on story-fixture.js's couch and season:
//   - Ada starts a game of it from Episode 1, at everybody's own pace; Rose and Mo join; lee has one of her own on another couch;
//   - five questions are there at once with no bot to write them; one's swapped; each of them answers before they watch, and nobody sees anybody's till they've seen it;
//   - nobody can look ahead, get the answers, or say what happened, of an episode they haven't seen;
//   - Get the answers by a link: its question's right, a reply written as ChatGPT writes one lands through /r, and it counts in this couch's game and not in lee's; a second couch's
//     agreeing makes it everybody's;
//   - one that's still open: Ada asks the couch, Rose is asked on Tonight, two agreeing settles it, the points follow; a tie waits on everybody else; nobody sure is nobody's;
//   - one that's wrong: said so, asked, and put right;
//   - the next episode opens with no results from anywhere, and the table adds up;
//   - a game out of the book has five of its own, says so to whoever could come in, and gives none of them to a game that isn't;
//   - a game of one episode: waiting on its answers once it's been watched, nobody anywhere in it, not over; with them in, over, its reveal "3 of 5 right" and nothing of who went home, and
//     Home, the Games tab and the finished games all have who won.
//
//   BASE=http://localhost:3152 node scripts/dev-test/check-story-game.js [--keep]
//
// Needs the dev server on BASE running this checkout with no bot (LLM_BROWSER_API_URL empty) and the same database (refuses one that isn't on this PC). Cleans up after itself.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api } = require("./browser");
const fixture = require("./story-fixture");

let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `  ${String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 700)}`}`);
  if (!ok) failures++;
};
const SPEC = { spec: 1, span: { from: 1, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: "Will we see it?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1 }] };

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const fx = await fixture.up(pool);
  const S = `/api/seasons/${fx.seasonId}`;
  try {
    const as = Object.fromEntries(await Promise.all(fixture.PEOPLE.map(async (who) => [who, await api({ user: fixture.username(who), pass: fixture.PASSWORD })])));
    /** "I've seen Episode n", as anybody says it: the show's one reveal. */
    const seen = async (who, n, couch = fx.couchId) => {
      const r = await as[who].call("POST", `${S}/reveal`, { episode: n, couch });
      check(r.status === 200, `${who} has seen Episode ${n}: the reveal plays with no results from anywhere`, r);
      return r;
    };

    // ---------- started and joined ----------
    const start = async (who, couch) => {
      const r = await as[who].call("POST", `${S}/start?couch=${couch}`, { spec: SPEC, name: "What’ll happen?", tell: false });
      return r;
    };
    const made = await start("ada", fx.couchId);
    check(made.status === 200 && made.body.leagueId, "Ada starts it", made);
    const L = made.body.leagueId;
    if (!L) throw new Error("no game to check");
    for (const who of ["rose", "mo"]) {
      const j = await as[who].call("POST", `/api/couches/${fx.couchId}/games/${L}`, { action: "join", start: 1 });
      check(j.status === 200, `${who} joins`, j);
    }
    const other = await start("lee", fx.otherCouch);
    const L2 = other.body.leagueId;
    check(other.status === 200 && L2, "lee starts one on another couch", other);

    // ---------- before ----------
    const page = (who, n, league = L) => as[who].call("GET", `${S}/story?league=${league}&episode=${n}`);
    let p = await page("ada", 1);
    check(p.status === 200 && p.body.moment === "before" && p.body.items?.length === 5 && !p.body.writing, "five questions there at once, with no bot to write them", p);
    check(p.body.items.every((x) => x.answer === null && !x.yes.length && !x.no.length), "nothing of an answer or of anybody's in them", p.body.items);
    check((await page("lee", 1, L2)).body.items.map((x) => x.id).join() === p.body.items.map((x) => x.id).join(), "the same five for everybody on that season");
    const ids = p.body.items.map((x) => x.id);
    const answer = (who, says, n = 1, league = L) => as[who].call("POST", `${S}/answers?league=${league}`, { episode: n, answers: { see: Object.fromEntries(says.map((v, i) => [ids[i], v ? "yes" : "no"]).slice(0, says.length)) } });
    for (const [who, says] of [["ada", [1, 1, 0, 1, 0]], ["rose", [1, 0, 0, 0, 1]], ["mo", [0, 1, 1, 1, 0]]]) {
      const r = await answer(who, says);
      check(r.status === 200, `${who} answers all five`, r);
    }
    check((await as.ada.call("POST", `${S}/story`, { league: L, episode: 1, do: "swap", id: ids[1] })).status === 409, "none's swapped once somebody's answered");
    check((await page("ada", 1)).body.done.length === 3, "who's done is said, before anybody's watched");
    p = await page("ada", 1);
    check(p.body.items.map((x) => x.mine).join() === "yes,yes,no,yes,no" && p.body.items.every((x) => !x.yes.length), "hers are kept, and nobody else's shown yet", p.body.items);
    const junk = await as.ada.call("POST", `${S}/answers?league=${L}`, { episode: 1, answers: { see: { [ids[0]]: "maybe" } } });
    check(junk.status === 400, "yes or no, nothing else", junk);

    // ---------- not yet ----------
    const post = (who, body, league = L) => as[who].call("POST", `${S}/story`, { league, episode: 1, ...body });
    check((await post("ada", { do: "get", way: "link" })).status === 403, "no answers to an episode she hasn't seen");
    check((await post("ada", { do: "say", says: { [ids[0]]: "yes" } })).status === 403, "nor a say in it");
    const ahead = await page("ada", 3);
    check(ahead.body.moment === "behind" && !ahead.body.items.length, "nothing of an episode past the next", ahead);

    // ---------- seen it: get the answers, by a link ----------
    await seen("ada", 1);
    await seen("rose", 1);
    p = await page("ada", 1);
    check(p.body.moment === "after" && p.body.items[0].yes.length === 2 && p.body.items[0].no.length === 1 && !p.body.got, "once she's seen it: who said what, and nothing answered", p.body.items?.[0]);
    /** The address tapped in a browser that isn't signed in: "/r/?r=" goes on to "/r?r=" first, as Next has it. */
    const tap = async (path) => {
      const first = await fetch(process.env.BASE + path, { redirect: "manual" });
      const on = first.status === 308 ? await fetch(new URL(first.headers.get("location"), process.env.BASE), { redirect: "manual" }) : first;
      return `${on.status} ${on.headers.get("location")}`;
    };
    const link = async (who, league, reply, one) => {
      const r = await post(who, { do: "get", way: "link", ...(one ? { one } : {}) }, league);
      if (r.status !== 200) return r;
      const [brief] = await q("SELECT body FROM ai_briefs WHERE code = $1", [r.body.code]);
      return { ...r, brief: brief.body, landed: await tap(reply(brief.body, r.body.run)) };
    };
    /** A reply as ChatGPT writes one: the address it was given, each code with its letter, a few words of why. */
    const writes = (letters) => (text, run) => {
      const codes = [...text.split("What to settle:")[1].matchAll(/^([A-Z]{2}) = /gm)].map((m) => m[1]);
      const found = new RegExp(`\\?r=${run}-([A-Z0-9]+)`).exec(text)[1];
      return `/r/?r=${run}-${found}&a=${codes.map((c, i) => `${c}${letters[i] ?? "u"}`).join(",")}&w=${codes.map((c) => `${c}_Dr_Cobb_says_so`).join(".")}&utm_source=chatgpt.com`;
    };
    const got = await link("ada", L, writes("yynuu"));
    check(got.status === 200 && /ONLY episode 1/.test(got.brief) && !/&w=/.test(got.brief), "the question for ChatGPT, with no why asked for while later episodes are out", got.brief ?? got);
    p = await page("ada", 1);
    check(p.body.items.map((x) => x.answer).join() === "yes,yes,no,," && p.body.items[0].by === "gpt", "home through its link: three answered, two still open", { landed: got.landed, items: p.body.items?.map((x) => [x.answer, x.by]) });
    check(/^303 .*\/welcome\/answer\?s=in&to=%2Fshow%2F/.test(got.landed ?? ""), "signed in nowhere, a plain page says it's in, and goes back to it", got.landed);
    check((await page("rose", 1)).body.items[0].answer === "yes", "for the whole couch");
    check((await page("mo", 1)).body.items.every((x) => x.answer === null), "never to somebody who hasn't seen it");
    await seen("lee", 1, fx.otherCouch);
    const theirs = (await page("lee", 1, L2)).body;
    check(theirs.items.every((x) => x.answer === null) && !theirs.got, "a link's word is nobody else's: another couch still has them open, and hasn't asked", theirs);
    await link("lee", L2, (text, run) => `/r/?r=${run}-${/the two lines are[\s\S]*?\?r=[A-Z0-9]+-([A-Z0-9]+)/.exec(text)[1]}`);
    const nothing = (await page("lee", 1, L2)).body;
    check(nothing.got && nothing.items.every((x) => x.answer === null), "ChatGPT couldn't find the episode: it's been asked, and all five are still open", nothing);
    const again = await link("ada", L, writes("yy"));
    check(again.status === 200 && (again.brief.match(/^[A-Z]{2} = /gm) ?? []).length === 2, "asked again, only what's still open", again.brief?.split("What to settle:")[1] ?? again);

    // The two just came home as yes: ada's asks for the rest of this start from the first three.
    await q("DELETE FROM story_asks WHERE league_id = $1 AND question_id = ANY($2::uuid[])", [L, ids.slice(3)]);
    await link("lee", L2, writes("yynuu"));
    const [shared] = await q("SELECT count(*)::int AS n FROM story_questions WHERE id = ANY($1::uuid[]) AND answer IS NOT NULL", [ids]);
    check(shared.n === 3, "a second couch's ChatGPT agreeing makes it everybody's", shared);

    // ---------- ask the couch ----------
    const said = await post("ada", { do: "say", says: { [ids[3]]: "yes" } });
    check(said.status === 200 && said.body.items[3].answer === null && said.body.items[3].asked?.you === "yes" && said.body.items[3].asked.left.length === 1, "Ada says what she saw: Rose is asked, and Mo, who hasn't seen it, isn't waited for", said.body.items?.[3] ?? said);
    const asked = await as.rose.call("GET", `${S}/story?asks=1`);
    check(asked.body.asks?.length === 1 && asked.body.asks[0].by.name === "Ada" && /^Did /.test(asked.body.asks[0].past), "Ada is asking, on Rose's Tonight", asked);
    check((await as.mo.call("GET", `${S}/story?asks=1`)).body.asks.length === 0, "and not on Mo's");
    const hers = (await page("rose", 1)).body.items[3].asked;
    check(hers && hers.sides === null && hers.said.length === 1, "Rose sees that Ada's said, and not what", hers);
    const settled = await post("rose", { do: "say", says: { [ids[3]]: "yes" } });
    check(settled.body.items[3].answer === "yes" && settled.body.items[3].by === "couch" && settled.body.items[3].asked.sides.yes.length === 2, "two agreeing settles it, and who said what is shown", settled.body.items?.[3]);
    check((await page("lee", 1, L2)).body.items[3].answer === null, "for their game alone");
    // A tie, and nobody else to break it.
    await post("ada", { do: "say", says: { [ids[4]]: "yes" } });
    const tie = await post("rose", { do: "say", says: { [ids[4]]: "no" } });
    check(tie.body.items[4].none === true && tie.body.items[4].answer === null, "one each, and nobody else who's said: nobody's", tie.body.items?.[4]);
    // Everybody else breaks it: five other people who saw it.
    const crowd = await q(`SELECT id FROM "user" WHERE username NOT LIKE 'zt\\_st\\_%' LIMIT 4`);
    for (const u of crowd) await q("INSERT INTO story_says (question_id, user_id, says) VALUES ($1, $2, 'no') ON CONFLICT DO NOTHING", [ids[4], u.id]);
    await post("lee", { do: "say", says: { [ids[4]]: "no" } }, L2);
    p = await page("ada", 1);
    check(crowd.length < 4 || (p.body.items[4].answer === "no" && p.body.items[4].by === "people" && p.body.items[4].asked.others.no === 5), "five others who saw it break the tie", p.body.items?.[4]);

    // ---------- wrong, and put right ----------
    await post("ada", { do: "say", says: { [ids[0]]: "no" } });
    const wrong = await post("rose", { do: "say", says: { [ids[0]]: "no" } });
    check(wrong.body.items[0].answer === "no" && wrong.body.items[0].by === "couch", "one they both say was wrong is put right", wrong.body.items?.[0]);
    const one = await link("ada", L, (text) => `/r/?r=${/If yes: .*?\?r=([A-Z0-9]+-[A-Z0-9]+)/.exec(text)[1]}`, ids[0]);
    check(/transcript first/.test(one.brief ?? "") && (await page("ada", 1)).body.items[0].answer === "yes", "one asked about alone, its three addresses, the one picked its answer", one.brief ?? one);

    // ---------- the next one, and the table ----------
    p = await page("ada", 2);
    check(p.body.moment === "before" && p.body.items.length === 5, "Episode 2's are open to her with no results from anywhere", p);
    // One that's no good is swapped, before anybody in the game's answered: these are this game's own from here, and everybody else's are as they were.
    const everybodys = p.body.items.map((x) => x.question);
    const swapped = await as.ada.call("POST", `${S}/story`, { league: L, episode: 2, do: "swap", id: p.body.items[0].id });
    check(swapped.status === 200 && swapped.body.items.length === 5 && swapped.body.items[0].question !== everybodys[0] && swapped.body.items.slice(1).map((x) => x.question).join() === everybodys.slice(1).join(), "one swapped for another in its place", swapped);
    check((await page("lee", 2, L2)).body.items.map((x) => x.question).join() === everybodys.join(), "in this game alone: everybody else's five are as they were");
    const twos = swapped.body.items.map((x) => x.id);
    const two = await as.ada.call("POST", `${S}/answers?league=${L}`, { episode: 2, answers: { see: Object.fromEntries(twos.map((x) => [x, "yes"])) } });
    check(two.status === 200, "and she answers them", two);
    const games = await as.ada.call("GET", `${S}/games?couch=${fx.couchId}`);
    const g = (games.body.games ?? []).find((x) => x.leagueId === L);
    const row = (name) => g?.table?.find((x) => x.name === name)?.total;
    // Ada said yes yes no yes no; it was yes yes no yes no: five. Rose yes no no no yes: two.
    check(g && row("Ada") === 5 && row("Rose") === 2, "the table: Ada 5, Rose 2", g ? { table: g.table?.map((x) => [x.name, x.total]) } : games);

    // ---------- out of the book ----------
    const [was] = await q("SELECT s.id, s.from_book FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [fx.seasonId]);
    const BOOK = { ...SPEC, ask: SPEC.ask.map((x) => ({ ...x, book: true })) };
    const startIt = (who, spec, name) => as[who].call("POST", `${S}/start?couch=${fx.couchId}`, { spec, name, tell: false });
    await q("UPDATE shows SET from_book = NULL WHERE id = $1", [was.id]);
    const no = await startIt("ada", BOOK, "By the book");
    check(no.status >= 400 && /book/i.test(JSON.stringify(no.body)), "a show that isn't from a book has no game out of one", no);
    await q("UPDATE shows SET from_book = true WHERE id = $1", [was.id]);
    const yes = await startIt("ada", { ...BOOK, span: { from: 2, to: null } }, "By the book");
    const L3 = yes.body.leagueId;
    check(yes.status === 200 && L3, "a show that is, does", yes);
    const hersToo = await page("ada", 2, L3);
    const plain = await page("ada", 2);
    check(hersToo.body.book === true && hersToo.body.items.length === 5 && !hersToo.body.items.some((x) => plain.body.items.some((y) => y.id === x.id)), "it has five of its own", hersToo);
    const [kept] = await q("SELECT count(*) FILTER (WHERE book)::int AS book, count(*)::int AS n FROM story_questions WHERE id = ANY($1::uuid[])", [hersToo.body.items.map((x) => x.id)]);
    const [others] = await q("SELECT count(*) FILTER (WHERE book)::int AS book FROM story_questions WHERE id = ANY($1::uuid[])", [plain.body.items.map((x) => x.id)]);
    check(kept.book === 5 && others.book === 0, "every one of them kept as the book's, and none in a game that isn't", { kept, others });
    const toJoin = await as.mo.call("GET", `/api/couches/${fx.couchId}/games`);
    const list = (toJoin.body.games ?? (toJoin.body.seasons ?? []).flatMap((s) => s.games)) || [];
    check(list.find((x) => x.leagueId === L3)?.book === true && !list.find((x) => x.leagueId === L)?.book, "whoever could come in is told it's out of the book, and only there", list.map((x) => [x.name, x.book]));
    await q("UPDATE shows SET from_book = $2 WHERE id = $1", [was.id, was.from_book]);

    // ---------- one episode's game ----------
    const night = await startIt("ada", { ...SPEC, span: { from: 2, to: 2 } }, "Just tonight");
    const N = night.body.leagueId;
    check(night.status === 200 && N, "a game of Episode 2 alone", night);
    await as.rose.call("POST", `/api/couches/${fx.couchId}/games/${N}`, { action: "join", start: 2 });
    const five = (await page("ada", 2, N)).body.items.map((x) => x.id);
    const say = (who, says) => as[who].call("POST", `${S}/answers?league=${N}`, { episode: 2, answers: { see: Object.fromEntries(says.map((v, i) => [five[i], v ? "yes" : "no"])) } });
    await say("ada", [1, 1, 1, 0, 0]);
    await say("rose", [1, 0, 0, 0, 0]);
    const first = (await seen("ada", 2)).body;
    check(first.night?.leaves === false, "nobody goes home from a story", first.night);
    const viewOf = async (who, id) => ((await as[who].call("GET", `${S}/games?couch=${fx.couchId}`)).body.games ?? []).find((x) => x.leagueId === id);
    const waits = await viewOf("ada", N);
    check(waits && !waits.over && waits.toGet?.episode === 2 && waits.toGet.of === 5, "watched, and nobody's said yet what happened: it isn't over, and its answers are there to get", waits && { over: waits.over, toGet: waits.toGet });
    const mine = first.slides?.find((x) => x.leagueId === N);
    const saidOn = mine?.game?.answers ?? mine?.answers ?? [];
    check(saidOn.length === 5 && saidOn.every((x) => x.mark === "open" && /^Did /.test(x.ask)), "the reveal has what she said, each still open", saidOn);
    const hubSays = async () => JSON.stringify((await as.ada.call("GET", `/api/couches/${fx.couchId}/hub`)).body);
    check(/No points yet/.test(await hubSays()), "Home has nobody anywhere in it");
    // yes, no, yes, no, no: four of Ada's five, four of Rose's... then one put her way: three of Rose's.
    await q("UPDATE story_questions SET answer = CASE WHEN position IN (1, 2, 3) THEN 'yes' ELSE 'no' END, settled_by = 'gpt', settled_at = now() WHERE id = ANY($1::uuid[])", [five]);
    const told = (await seen("rose", 2)).body.slides?.find((x) => x.leagueId === N);
    const words = JSON.stringify([told?.night, told?.game]);
    check(/3 of 5 right/.test(words) && (told?.game?.answers ?? told?.answers ?? []).filter((x) => x.mark === "right").length === 3, "with them in, the reveal says three of her five were right", words);
    const over = await viewOf("ada", N);
    const done = await as.ada.call("GET", `${S}/archive?couch=${fx.couchId}&record=1`);
    const ended = (done.body.games ?? []).find((x) => x.leagueId === N);
    check((!over || over.over) && ended && ended.ended === 2, "and it's over, with the finished games", { over: over?.over, games: done.body.games?.map((x) => [x.name, x.ended]) });
    check(/You won by 2 points/.test(await hubSays()), "Home says she won it, and by how much");
    console.log(failures ? `\n${failures} FAILED` : "\nall held");
  } finally {
    if (!process.argv.includes("--keep")) await fixture.down(pool).catch((e) => console.error("down:", e.message));
    await pool.end();
  }
  process.exitCode = failures ? 1 : 0;
})().catch((e) => { console.error(e); process.exitCode = 1; });
