// Dev-only check of "What happens next?" (docs/PLAN-story-games.md; src/lib/server/story.ts; migration 0530) over the real routes, on story-fixture.js's couch and season:
//   - Ada starts a game of it from Episode 1, at everybody's own pace; Rose and Mo join; lee has one of her own on another couch;
//   - five questions are there at once with no bot to write them; one's swapped; each of them answers before they watch, and nobody sees anybody's till they've seen it;
//   - nobody can look ahead, get the answers, or say what happened, of an episode they haven't seen;
//   - Get the answers by a link: its question's right, a reply written as ChatGPT writes one lands through /r, and it counts in this couch's game and not in lee's; a second couch's
//     agreeing makes it everybody's;
//   - one that's still open: Ada asks the couch, Rose is asked on Tonight, two agreeing settles it, the points follow; a tie waits on everybody else; nobody sure is nobody's;
//   - one that's wrong: said so, asked, and put right;
//   - the next episode opens with no results from anywhere, and the table adds up;
//   - a game that takes the book too has two of its five about the book as a whole, says so at the door, and nobody else is asked them; and questions from before they'd choices of their own play out as asked;
//   - on a competition (--only=contest runs that alone): choices of its own, nobody named and a wall of faces everybody's on; what its results say is answered with nobody asking, follows them when they're
//     put right, and whoever's name changed; what they don't say is the couch's (two at once, nobody at all) or ChatGPT's, by number; each worth what it says; a cliffhanger's few come first;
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
const SPEC = { spec: 1, span: { from: 1, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: "What happens next?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1 }] };

/** The same game on a competition: choices of its own, answered by its results with nobody asking. */
async function contest(pool, q) {
  const bot = await require("./fake-bot").start({ answer: () => "" });
  // (Theirs alone: a game started may have the season's own research asked for too.)
  const asks = () => bot.asked.filter((x) => /What to settle:|find out ONE thing/.test(x.prompt));
  const fx = await fixture.up(pool, { contest: true, aired: 4 });
  const S = `/api/seasons/${fx.seasonId}`;
  const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "..", "src"), "@db": require("path").join(__dirname, "..", "..", "db"), "next/server": require("path").join(__dirname, "next-after-stub.js") } });
  try {
    const headers = { "x-gys-bot": bot.url };
    const as = Object.fromEntries(await Promise.all(["ada", "rose", "mo"].map(async (who) => [who, await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers })])));
    const seen = async (who, n) => {
      const r = await as[who].call("POST", `${S}/reveal`, { episode: n, couch: fx.couchId });
      check(r.status === 200, `a competition: ${who} has seen Episode ${n}`, r);
      return r.body;
    };
    const ahead = (await as.ada.call("GET", `${S}/story?ahead=1`)).body.ahead;
    check(ahead?.episode === 1 && ahead.options.length >= 2 && ahead.options.length <= 6 && ahead.points >= 1, "a competition nobody plays yet leads with a question of its own, with a few choices", ahead);
    // Answered there: it goes in with the game.
    const made = await as.ada.call("POST", `${S}/start?couch=${fx.couchId}`, { spec: SPEC, name: "What happens next?", tell: false, first: { answers: { see: { [ahead?.question]: ahead?.options[0].key } } } });
    const L = made.body.leagueId;
    check(made.status === 200 && L, "a competition: Ada starts it", made);
    if (!L) return;
    for (const who of ["rose", "mo"]) await as[who].call("POST", `/api/couches/${fx.couchId}/games/${L}`, { action: "join", start: 1 });
    // Its results into the game, as they'd come in: the season's own way (season-decisions.ts).
    const { syncSeasonLeagues } = jiti("../../src/lib/server/season-decisions.ts");
    await syncSeasonLeagues(fx.seasonId, null, { quiet: true });
    const page = async (who, n) => (await as[who].call("GET", `${S}/story?league=${L}&episode=${n}`)).body;
    const answer = (who, n, see) => as[who].call("POST", `${S}/answers?league=${L}`, { episode: n, answers: { see } });
    const post = (who, n, body) => as[who].call("POST", `${S}/story`, { league: L, episode: n, ...body });
    /** Everybody's still in, by the season's own cast. */
    const cast = await q("SELECT id, name FROM season_cast WHERE season_id = $1", [fx.seasonId]);

    const one = await page("ada", 1);
    const gone = [];
    const fair = (items, out) => items.every((x) => (x.shape === "who" ? x.choices.length === cast.length - out.length && !x.choices.some((c) => out.includes(c.label)) : x.choices.length <= 6)) && !items.some((x) => cast.some((c) => x.question.includes(c.name.split(" ")[0])));
    check(one.items?.length === 5 && one.items.some((x) => x.choices.length > 2), "a competition's first episode: five there at once, with choices of their own", one.items);
    check(fair(one.items, gone), "nobody's named in one, and a wall of faces is everybody who's in it", one.items.map((x) => [x.question, x.shape, x.choices.length]));
    check(one.items.filter((x) => x.mine).length === 1 && one.items.find((x) => x.mine).question === ahead.question, "what she'd said before there was a game is hers in it", one.items.map((x) => [x.question, x.mine]));
    const junk = await answer("ada", 1, { [one.items.find((x) => x.shape !== "any").id]: "yes" });
    check(junk.status === 400, "one of its own choices, nothing else", junk);
    const guess = (items, i) => Object.fromEntries(items.map((x, j) => [x.id, x.choices[(i + j) % x.choices.length].key]));
    const said = { ada: guess(one.items, 0), rose: guess(one.items, 1) };
    for (const who of ["ada", "rose"]) check((await answer(who, 1, said[who])).status === 200, `${who} answers`);
    check(!asks().length, "our bot's asked nothing: nobody writes these");
    await seen("ada", 1);
    const after = await page("ada", 1);
    const byResults = after.items.filter((x) => x.by === "results");
    check(byResults.length >= 2 && byResults.every((x) => Array.isArray(x.right)), "what its results say is answered by them, with nobody asking", after.items);
    const home = after.items.find((x) => /^Who went home/.test(x.past));
    check(!home || (home.right.length === 1 && (home.shape !== "who" || home.choices.find((c) => c.key === home.right[0])?.label === "Jo")), "who went home is who it was", home);
    const worth = (items, picks) => items.reduce((n, x) => n + (x.right?.includes(picks[x.id]) ? x.points : 0), 0);
    check((await page("mo", 1)).items.every((x) => !x.right && !x.why && !Object.keys(x.picks).length), "never for whoever hasn't seen it");
    await seen("rose", 1);

    // ---------- what's still open: the couch, then ChatGPT ----------
    const open = after.items.filter((x) => !x.right);
    if (open.length) {
      await post("ada", 1, { do: "say", says: Object.fromEntries(open.map((x) => [x.id, "yes"])) });
      const ask = (await as.rose.call("GET", `${S}/story?asks=1`)).body.asks ?? [];
      check(ask.length === open.length && ask[0].choices.length === 2 && ask[0].by.name === "Ada", "Rose is asked, with its choices", ask);
      await post("rose", 1, { do: "say", says: Object.fromEntries(open.map((x) => [x.id, "yes"])) });
    }
    const settled = await page("ada", 1);
    check(settled.items.every((x) => x.right), "all five are in", settled.items);
    // One with faces, said to be wrong by both of them: two at once, then nobody.
    const wall = settled.items.find((x) => x.choices.length > 2);
    const two = wall.choices.slice(0, 2).map((c) => c.key);
    await post("ada", 1, { do: "say", says: { [wall.id]: two } });
    const both = (await post("rose", 1, { do: "say", says: { [wall.id]: [...two].reverse() } })).body.items.find((x) => x.id === wall.id);
    check(both.right?.join() === two.join() && both.by === "couch", "two of them at once, said in either order, is the same word", both);
    for (const who of ["ada", "rose"]) await post(who, 1, { do: "say", says: { [wall.id]: [] } });
    check((await page("ada", 1)).items.find((x) => x.id === wall.id).right?.length === 0, "and nobody at all is an answer");
    check((await post("ada", 1, { do: "say", says: { [wall.id]: ["nobody-here"] } })).status === 400, "somebody who isn't one of them isn't");
    bot.answer = (prompt) => {
      const at = /1\. Copy this exactly: (\S+)/.exec(prompt)?.[1];
      const codes = at ? [...prompt.split("What to settle:")[1].matchAll(/^([A-Z]{2}) = (.*)$/gm)] : [];
      return at ? `Checked.\n\`${at}&a=${codes.map((m) => `${m[1]}${/ 1 /.test(m[2]) ? "2" : "y"}`).join(",")}\`` : "";
    };
    await post("ada", 1, { do: "get", way: "bot", one: wall.id });
    let got = await page("ada", 1);
    for (let i = 0; i < 60 && got.items.some((x) => x.asking); i++) {
      await new Promise((ok) => setTimeout(ok, 500));
      got = await page("ada", 1);
    }
    check(asks().length === 1 && /1 \S+.*, 2 /.test(asks()[0].prompt), "ChatGPT's asked with its choices, by number", asks().map((x) => x.prompt.slice(-300)));
    check(got.items.find((x) => x.id === wall.id).right?.[0] === wall.choices[1].key, "and its number's the choice it is", got.items.find((x) => x.id === wall.id));

    // ---------- the next one: whoever's gone is off the wall ----------
    gone.push("Jo");
    const second = await page("ada", 2);
    check(second.items.length === 5 && fair(second.items, gone), "the next episode's, with whoever's gone off the wall", second.items.map((x) => [x.question, x.shape, x.choices.length]));
    const early = await page("mo", 2);
    check(early.moment === "behind" && !early.items.length, "nobody's shown one before they've seen the episode before it", early);
    const picks2 = { ada: guess(second.items, 2), rose: guess(second.items, 4) };
    for (const who of ["ada", "rose"]) await answer(who, 2, picks2[who]);
    await seen("ada", 2);
    await seen("rose", 2);
    // Its results put right: what they answered follows. Somebody who isn't who we had: and back again.
    const byThem = second.items.map((x) => x.id);
    const rightOf = async () => Object.fromEntries((await page("ada", 2)).items.filter((x) => byThem.includes(x.id) && x.by === "results").map((x) => [x.question, x.right.join("+")]));
    const was = await rightOf();
    await q("UPDATE season_decisions SET castaway_name = 'Dev Marsh' WHERE season_id = $1 AND episode_number = 2 AND kind = 'elimination'", [fx.seasonId]);
    const now = await rightOf();
    await q("UPDATE season_decisions SET castaway_name = 'Vic Hale' WHERE season_id = $1 AND episode_number = 2 AND kind = 'elimination'", [fx.seasonId]);
    const back = await rightOf();
    const homeAsked = second.items.some((x) => /^Who goes home/.test(x.question) && x.shape === "who");
    check((!homeAsked || JSON.stringify(was) !== JSON.stringify(now)) && JSON.stringify(was) === JSON.stringify(back), "results put right put right what they answered", { was, now, back });
    // Somebody's name changed since it was asked: still them.
    await q("UPDATE season_cast SET name = 'Victor Hale' WHERE season_id = $1 AND name = 'Vic Hale'", [fx.seasonId]);
    await q("UPDATE season_decisions SET castaway_name = 'Victor Hale' WHERE season_id = $1 AND castaway_name = 'Vic Hale'", [fx.seasonId]);
    check(JSON.stringify(await rightOf()) === JSON.stringify(was), "somebody whose name's been put right is still who it was", await rightOf());

    const table = ((await as.ada.call("GET", `${S}/games?couch=${fx.couchId}`)).body.games ?? []).find((x) => x.leagueId === L)?.table;
    const [p1, p2] = [await page("ada", 1), await page("ada", 2)];
    const total = (who) => worth(p1.items, said[who]) + worth(p2.items, picks2[who]);
    check(table?.find((x) => x.name === "Ada")?.total === total("ada") && table?.find((x) => x.name === "Rose")?.total === total("rose"), "a competition: and the table adds up, each worth what it says", { table: table?.map((x) => [x.name, x.total]), ada: total("ada"), rose: total("rose") });

    // ---------- an episode that ends with a few left hanging ----------
    await q("UPDATE season_episodes SET summary = summary || ' The episode ended on a cliffhanger with Rose, Kim, Dev and Mo all up for elimination.' WHERE season_id = $1 AND number = 3", [fx.seasonId]);
    await seen("ada", 3);
    const four = (await page("ada", 4)).items;
    check(four[0].shape === "few" && four[0].choices.map((c) => c.label).sort().join() === "Dev,Kim,Mo,Rose" && four.length === 5, "a cliffhanger: who's left hanging are who's asked about, first, and nobody else", four.map((x) => [x.question, x.shape, x.choices.map((c) => c.label)]));
    // Nobody's answered: they keep up with what's known of the episode before.
    await q("UPDATE season_episodes SET summary = split_part(summary, ' The episode ended', 1) WHERE season_id = $1 AND number = 3", [fx.seasonId]);
    check((await page("ada", 4)).items[0].shape !== "few", "with nobody's answer in, they keep up with the record");
  } finally {
    await bot.close();
    if (!process.argv.includes("--keep")) await fixture.down(pool).catch((e) => console.error("down:", e.message));
  }
}

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  if (process.argv.includes("--only=contest")) {
    await contest(pool, q).catch((e) => (console.error(e), failures++));
    console.log(failures ? `\n${failures} FAILED` : "\nall held");
    await pool.end();
    process.exit(failures ? 1 : 0);
  }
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
    check(p.status === 200 && p.body.moment === "before" && p.body.items?.length === 5, "five questions there at once", p);
    check(p.body.items.every((x) => x.right === null && !Object.keys(x.picks).length), "nothing of an answer or of anybody's in them", p.body.items);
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
    check(p.body.items.map((x) => x.mine).join() === "yes,yes,no,yes,no" && p.body.items.every((x) => !Object.keys(x.picks).length), "hers are kept, and nobody else's shown yet", p.body.items);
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
    check(p.body.moment === "after" && p.body.items[0].picks.yes.length === 2 && p.body.items[0].picks.no.length === 1 && !p.body.got, "once she's seen it: who said what, and nothing answered", p.body.items?.[0]);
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
    check(p.body.items.map((x) => x.right?.[0]).join() === "yes,yes,no,," && p.body.items[0].by === "gpt", "home through its link: three answered, two still open", { landed: got.landed, items: p.body.items?.map((x) => [x.right, x.by]) });
    check(/^303 .*\/welcome\/answer\?s=in&to=%2Fshow%2F/.test(got.landed ?? ""), "signed in nowhere, a plain page says it's in, and goes back to it", got.landed);
    check((await page("rose", 1)).body.items[0].right?.[0] === "yes", "for the whole couch");
    check((await page("mo", 1)).body.items.every((x) => x.right === null), "never to somebody who hasn't seen it");
    await seen("lee", 1, fx.otherCouch);
    const theirs = (await page("lee", 1, L2)).body;
    check(theirs.items.every((x) => x.right === null) && !theirs.got, "a link's word is nobody else's: another couch still has them open, and hasn't asked", theirs);
    await link("lee", L2, (text, run) => `/r/?r=${run}-${/the two lines are[\s\S]*?\?r=[A-Z0-9]+-([A-Z0-9]+)/.exec(text)[1]}`);
    const nothing = (await page("lee", 1, L2)).body;
    check(nothing.got && nothing.items.every((x) => x.right === null), "ChatGPT couldn't find the episode: it's been asked, and all five are still open", nothing);
    const again = await link("ada", L, writes("yy"));
    check(again.status === 200 && (again.brief.match(/^[A-Z]{2} = /gm) ?? []).length === 2, "asked again, only what's still open", again.brief?.split("What to settle:")[1] ?? again);

    // The two just came home as yes: ada's asks for the rest of this start from the first three.
    await q("DELETE FROM story_asks WHERE league_id = $1 AND question_id = ANY($2::uuid[])", [L, ids.slice(3)]);
    await link("lee", L2, writes("yynuu"));
    const [shared] = await q("SELECT count(*)::int AS n FROM story_questions WHERE id = ANY($1::uuid[]) AND answer IS NOT NULL", [ids]);
    check(shared.n === 3, "a second couch's ChatGPT agreeing makes it everybody's", shared);

    // ---------- ask the couch ----------
    const said = await post("ada", { do: "say", says: { [ids[3]]: "yes" } });
    check(said.status === 200 && said.body.items[3].right === null && said.body.items[3].asked?.you === "yes" && said.body.items[3].asked.left.length === 1, "Ada says what she saw: Rose is asked, and Mo, who hasn't seen it, isn't waited for", said.body.items?.[3] ?? said);
    const asked = await as.rose.call("GET", `${S}/story?asks=1`);
    check(asked.body.asks?.length === 1 && asked.body.asks[0].by.name === "Ada" && /^Did /.test(asked.body.asks[0].past), "Ada is asking, on Rose's Tonight", asked);
    check((await as.mo.call("GET", `${S}/story?asks=1`)).body.asks.length === 0, "and not on Mo's");
    const hers = (await page("rose", 1)).body.items[3].asked;
    check(hers && hers.sides === null && hers.said.length === 1, "Rose sees that Ada's said, and not what", hers);
    const settled = await post("rose", { do: "say", says: { [ids[3]]: "yes" } });
    check(settled.body.items[3].right?.[0] === "yes" && settled.body.items[3].by === "couch" && settled.body.items[3].asked.sides.yes.length === 2, "two agreeing settles it, and who said what is shown", settled.body.items?.[3]);
    check((await page("lee", 1, L2)).body.items[3].right === null, "for their game alone");
    // A tie, and nobody else to break it.
    await post("ada", { do: "say", says: { [ids[4]]: "yes" } });
    const tie = await post("rose", { do: "say", says: { [ids[4]]: "no" } });
    check(tie.body.items[4].none === true && tie.body.items[4].right === null, "one each, and nobody else who's said: nobody's", tie.body.items?.[4]);
    // Everybody else breaks it: five other people who saw it.
    const crowd = await q(`SELECT id FROM "user" WHERE username NOT LIKE 'zt\\_st\\_%' LIMIT 4`);
    for (const u of crowd) await q("INSERT INTO story_says (question_id, user_id, says) VALUES ($1, $2, 'no') ON CONFLICT DO NOTHING", [ids[4], u.id]);
    await post("lee", { do: "say", says: { [ids[4]]: "no" } }, L2);
    p = await page("ada", 1);
    check(crowd.length < 4 || (p.body.items[4].right?.[0] === "no" && p.body.items[4].by === "people" && p.body.items[4].asked.others.no === 5), "five others who saw it break the tie", p.body.items?.[4]);

    // ---------- wrong, and put right ----------
    await post("ada", { do: "say", says: { [ids[0]]: "no" } });
    const wrong = await post("rose", { do: "say", says: { [ids[0]]: "no" } });
    check(wrong.body.items[0].right?.[0] === "no" && wrong.body.items[0].by === "couch", "one they both say was wrong is put right", wrong.body.items?.[0]);
    const one = await link("ada", L, (text) => `/r/?r=${/If yes: .*?\?r=([A-Z0-9]+-[A-Z0-9]+)/.exec(text)[1]}`, ids[0]);
    check(/transcript first/.test(one.brief ?? "") && (await page("ada", 1)).body.items[0].right?.[0] === "yes", "one asked about alone, its three addresses, the one picked its answer", one.brief ?? one);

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

    // ---------- the book too ----------
    const [was] = await q("SELECT s.id, s.from_book FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [fx.seasonId]);
    const startIt = (who, spec, name) => as[who].call("POST", `${S}/start?couch=${fx.couchId}`, { spec, name, tell: false });
    await q("UPDATE shows SET from_book = true WHERE id = $1", [was.id]);
    const yes = await startIt("ada", { ...SPEC, ask: SPEC.ask.map((x) => ({ ...x, book: true })), span: { from: 2, to: null } }, "By the book");
    const L3 = yes.body.leagueId;
    const hersToo = (await page("ada", 2, L3)).body;
    const ofBook = (x) => /\bbook\b|\bchapter\b/.test(x.question);
    check(hersToo.items?.length === 5 && hersToo.book === true && hersToo.items.filter(ofBook).length === 2 && !hersToo.items.some((x) => x.who), "two of its five are about the book as a whole, and it says it takes it", hersToo);
    check(!(await page("ada", 2)).body.items.some(ofBook) && !(await page("lee", 2, L2)).body.items.some(ofBook), "and nobody else is asked about it");
    const toJoin = await as.mo.call("GET", `/api/couches/${fx.couchId}/games`);
    const list = (toJoin.body.games ?? (toJoin.body.seasons ?? []).flatMap((s) => s.games)) || [];
    check(list.find((x) => x.leagueId === L3)?.book === true && !list.find((x) => x.leagueId === L)?.book, "whoever could come in is told so, and only there", list.map((x) => [x.name, x.book]));
    await q("UPDATE shows SET from_book = $2 WHERE id = $1", [was.id, was.from_book]);

    // ---------- one that was asked the old way: it plays out as it was asked ----------
    await q("UPDATE story_questions SET dropped_at = now() WHERE season_id = $1 AND episode_number = 2 AND book", [fx.seasonId]);
    await q("INSERT INTO story_questions (season_id, episode_number, position, question, who, source, book) SELECT $1, 2, n, 'Does J.B. trip over number ' || n || '?', 'Dr. Jon \"J.B.\" Dolan', 'list', true FROM generate_series(1, 5) n", [fx.seasonId]);
    const old = (await page("ada", 2, L3)).body;
    check(old.items.length === 5 && old.book === true && old.items.every((x) => /number \d/.test(x.question) && x.shape === null && x.choices.length === 2 && x.points === 1), "five from before play out as they were asked, yes or no, a point each", old.items);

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
  } finally {
    if (!process.argv.includes("--keep")) {
      await fixture.down(pool).catch((e) => console.error("down:", e.message));
      await contest(pool, q).catch((e) => (console.error(e), failures++));
    }
    console.log(failures ? `\n${failures} FAILED` : "\nall held");
    await pool.end();
  }
  process.exitCode = failures ? 1 : 0;
})().catch((e) => { console.error(e); process.exitCode = 1; });
