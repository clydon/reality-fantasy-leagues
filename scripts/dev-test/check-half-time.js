// Dev-only: a party that starts a minute before half-time and is followed to the second half's kick-off (docs/design-round/halftime-trivia.md), in the
// browser, on the built page, this PC's own rooms and a real clock: a recorded game with a half-time of seven minutes, so it takes nine in all. Sam's and
// Dev's are real pages, Dev's television forty seconds behind; everybody else is a pretend phone (room-stage.js).
//
//   node scripts/play/build.js --out=.ui-atlas/play-half --rooms=http://localhost:3371                                        once, and after a change
//   node scripts/dev-test/check-half-time.js --dir=.ui-atlas/play-half --port=3371 [--shots=<dir>]
//
//   --people=2                 just the two of them (5)     --people=100 --holds=100   a full room     --motion=reduce   with less motion asked for
//   --size=412x760             Sam's phone                 --late=390x664@1.3   Dev's, and how large Dev's words are
//   --closed=60                Dev's page is closed after the third question, for so many seconds, and opened again
//   --solo --people=2          Dev looks on and taps nothing at half-time: the crown takes two. Over once that's said, six minutes in
//   --old=<dir>                another build of the page (the one before a change), as Rose's: the same moment on both, in --shots
//   --event=401873140          that game, and its players' own numbers and pictures, read from ESPN once and kept in .ui-atlas/night/espn. Without it, the
//                              first recorded one there is (tests/fixtures/espn) with made-up numbers: no network at all
//
// Checks: the night's first question on both, each in its own time; nothing of half-time on a phone before its own television is there, nor what's typed as the
// half ends, and what's typed after it at once; nothing like a bet on trivia, and no points moved; the same questions at the same moment; who had it; the
// talk's last line always in view; the crown handed over once; another round asked for by one and joined by another; the kick-off, on each phone in its own
// time; the same crown at the end. Prints what it checked, and fails with what was wrong. Reads and writes nothing of the app's.
const fs = require("fs");
const path = require("path");
const { stage, phone, join, start, guest, liveGame, recorded, tap, there, text, wait, jiti } = require("./check-rooms-page");
const { serve } = require("../play/serve");

const ROOT = path.join(__dirname, "..", "..");
const { football } = jiti("../../src/play/sports.ts");
const { factsOf } = jiti("../../src/play/facts.ts");
const { linesOf } = jiti("../../src/play/espn.ts");
const { poolOf, dealt, written } = jiti("../../src/play/room/trivia.ts");
const { HALF } = jiti("../../rooms/src/protocol.ts");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const [PEOPLE, EVENT, SHOTS, OLD, MOTION] = [Number(arg("people", "5")), arg("event", ""), arg("shots", ""), arg("old", ""), arg("motion", "")];
const sizeOf = (x) => ((m) => ({ width: +m[1], height: +m[2], text: +(m[3] ?? 1) }))(/^(\d+)x(\d+)(?:@([\d.]+))?$/.exec(x));
const [MINE, LATE] = [sizeOf(arg("size", "412x760")), sizeOf(arg("late", "390x664@1.3"))];
const [CLOSED, SOLO] = [Number(arg("closed", "0")) * 1_000, args.includes("--solo")];
/** How long from the start of this to the half, how long the half is, and how far behind Dev's television. */
const [TO_HALF, HALF_MS, BEHIND] = [125_000, 420_000, 40_000];
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  WRONG  ${what}${more !== "" ? `: ${more}` : ""}`);
  return !!cond;
};

/** ESPN's page once, and then this PC's copy of it. */
async function espn(url, name) {
  const file = path.join(ROOT, ".ui-atlas/night/espn", name);
  if (!fs.existsSync(file)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`ESPN answered ${r.status} for ${url}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await r.text());
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
/** What a team's players have done this season, as ESPN lists it: made up for whoever does something in the game, far enough apart that one half turns
 *  none of it round. */
function madeUp(whole, team) {
  const by = { passing: ["PATT", ["passingYards", "passingTouchdowns", "completions"]], rushing: ["RATT", ["rushingYards", "rushingAttempts", "rushingTouchdowns"]], receiving: ["TGT", ["receptions", "receivingYards", "receivingTouchdowns", "receivingYardsAfterCatch"]], defensive: ["SACK", ["sacks"]], kicking: ["FGA", ["fieldGoalsMade"]] };
  const lines = linesOf(whole);
  const n = (p, k) => (whole.sides[0].id === team ? 400 : 300) + ((Number(p.id.slice(-4)) * k) % 9) * 30;
  return { results: Object.entries(by).map(([name, [did, stats]]) => ({ name, leaders: Object.values(whole.people).filter((p) => p.team === team && lines[p.id]?.[did]).map((p) => ({ value: 1, athlete: { id: p.id, displayName: p.name }, statistics: [{ name: "all", stats: stats.map((s, i) => ({ name: s, value: n(p, i + 7) })) }] })) })) };
}
const NAMES = "Priya Jo Bea Al Noor Lena Omar Tess Ravi Coop Mina Dex Ivy Hank Zoe Gus Nia Leo Fern Abe Wren Ana Ben Cleo Dan Eli Faye Gil Hugo Ines Jack Kara Liam Maya Nate Olga Pete Quin Rita Seth Tara Uma Vic Will Xena Yuri Zara Amir Beth Carl Dana Earl Fay Gwen Hal Iris Joel Kai Lou Max Nell Otis Paul Reed Sara Todd Una Vera Walt Yara Zack Alma Boyd Cass Dora Emil Finn Gina Hope Ian Jude Kurt Lars Mona Nora Owen Pam Rory Skye Theo Ursa Val Wade Ying Zeb".split(" ");
const ANIMALS = "dog cat fox bear panda koala tiger lion cow pig frog monkey rabbit mouse hamster wolf unicorn penguin chick raccoon boar horse dragon hedgehog sloth otter chicken octopus zebra moose bison beaver skunk parrot shark whale dolphin fish turtle bee crab snail".split(" ");
const COLOURS = ["#e8b33f", "#8db85e", "#f2804b", "#5089c9", "#a76bb0", "#e86f9a", "#cfc8bb"];

/** What a phone shows of it (runs in the page). */
function read() {
  const $ = (x) => document.querySelector(x);
  const words = (x) => x?.innerText?.replace(/\s+/g, " ").trim() ?? null;
  const card = $("[data-half]");
  const col = $("[data-column]");
  const box = col?.getBoundingClientRect();
  // Whole lines of the talk that can be read: not under the card, a row or the foot.
  const seen = col ? [...col.querySelectorAll("li")].filter((li) => ((r) => r.height && r.top >= box.top - 1 && r.bottom <= box.bottom + 1)(li.getBoundingClientRect())) : [];
  const last = col?.querySelector("li:last-child")?.getBoundingClientRect();
  return {
    now: Date.now(),
    half: card?.dataset.half ?? null, of: card?.dataset.halfOf ?? null, says: words(card), had: $("[data-half-had]")?.dataset.halfHad ?? null,
    bet: !!$("[data-ask]"), came: !!$("[data-came-of]"), row: words($("[data-half-row]")), rowIs: $("[data-half-row]")?.dataset.halfRow ?? null,
    chips: !!card?.querySelector("[data-mid-stake],[data-mid-odds],[data-chip]"), bank: $("[data-bank]")?.dataset.bank ?? null, riding: $("[data-riding]")?.dataset.riding ?? null,
    where: words($("header b.tabular-nums")), plays: Number($("[data-reached]")?.dataset.reached ?? 0), line: words($("[data-crown-line]")), lines: document.querySelectorAll("[data-crown-line]").length,
    all: words(col) ?? "", note: $("[data-card]")?.dataset.card ?? null, talk: seen.length, atFoot: !last || !box || last.bottom <= box.bottom + 2, col: box ? Math.round(box.height) : 0, side: document.documentElement.scrollWidth - innerWidth,
    cardFits: !card || ((r) => r.left >= 0 && r.right <= innerWidth && r.bottom < innerHeight - 60)(card.getBoundingClientRect()), h: card ? Math.round(card.getBoundingClientRect().height) : 0,
  };
}

(async () => {
  const s = EVENT ? await espn(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${EVENT}`, `summary-${EVENT}.json`) : recorded();
  const event = String(s.header.id ?? s.header.competitions[0].id);
  const whole = factsOf(event, s);
  const year = s.header.season?.year ?? 2026;
  const pages = Object.fromEntries(await Promise.all(whole.sides.map(async (x) => [x.id, EVENT ? await espn(`https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/teams/${x.id}/athletes/statistics?season=${year}&seasontype=2`, `stats-${x.id}-${year}.json`) : madeUp(whole, x.id)])));
  const pool = poolOf(whole.sides.map((x) => pages[x.id]));
  const oldPage = OLD ? await serve({ port: 0, dir: path.resolve(OLD), rooms: true }) : null;
  const oldSite = oldPage && new URL(oldPage.url).origin;
  const { T, r, page } = await stage(oldSite ? [oldSite] : []);
  const live = liveGame(0, { toHalf: TO_HALF, half: HALF_MS, s, teams: (u) => pages[/teams\/(\d+)\//.exec(u.pathname)?.[1]] ?? { results: [] } });
  const ends = live.plays.find((p) => p.kind === "end-of-half");
  const kick = Date.parse(live.plays.find((p) => p.period > 2).at);
  // As ESPN stamped it: a flag on the last play moves it on by half a minute after (sport.ts holdOutcomes).
  const end = Date.parse(live.moved.drives.previous.flatMap((d) => d.plays).find((p) => String(p.id) === ends.id).wallclock);
  const t0 = Date.now();
  const at = () => `${((Date.now() - end) / 1000).toFixed(0).padStart(4)} s`;
  const note = (x) => console.log(`${at()}  ${x}`);
  let shot = 0;
  const open = [];
  /** Every real phone at one moment. */
  const pic = async (name, who = open) => {
    if (!SHOTS) return;
    const n = String(++shot).padStart(2, "0");
    await Promise.all(who.map((x) => x.p.screenshot({ path: path.join(SHOTS, `${n}-${name}-${x.name.toLowerCase()}.png`) }).catch(() => {})));
  };
  let people = [];
  night: try {
    // ---- the lobby: Rose has its crown ----
    const real = async (name, ip, size, more = {}) => {
      const x = await phone(T, { ...size, name, ip, espn: live.answer, pics: !!EVENT, ...(MOTION && { motion: MOTION }), ...more });
      x.name = name;
      open.push(x);
      return x;
    };
    const sam = await real("Sam", "10.21.0.1", MINE);
    const code = await start(sam);
    await tap(sam.p, '[data-btn="tv-level"]').catch(() => {});
    const pretend = (name, i, more) => Object.assign(guest(T, name, i, { animal: ANIMALS[i % ANIMALS.length], colour: COLOURS[i % COLOURS.length], ...more }), { think: 1_500 + ((i * 677) % 5_000), knows: (k) => (i * 7 + k * 5) % 10 < 5 });
    // Mo knows nine of half-time's ten and Kim half; in the lobby it's Rose, or with nobody else there, Dev.
    const mo = PEOPLE > 2 ? Object.assign(pretend("Mo", 131, { animal: "bison", colour: "#e86f9a" }), { knows: (k, half) => half && k % 9 !== 4 }) : null;
    const kim = PEOPLE > 3 ? Object.assign(pretend("Kim", 132, { animal: "octopus", colour: "#5089c9" }), { knows: (k) => k % 2 === 0 }) : null;
    people = [mo, kim].filter(Boolean);
    for (const p of people) await p.join(code);
    const late = await real("Dev", "10.21.0.2", LATE);
    await join(late, code);
    await there(late.p, "[data-lobby]");
    ok(await there(late.p, '[data-btn="tv-behind"]'), "asked how they're watching");
    await tap(late.p, '[data-btn="tv-behind"]');
    let rose = null;
    if (OLD) {
      rose = await real("Rose", "10.21.0.3", MINE, { site: oldSite });
      await join(rose, code);
      await there(rose.p, "[data-lobby]");
      await tap(rose.p, '[data-btn="tv-none"]').catch(() => {});
    } else if (PEOPLE > 4) {
      rose = Object.assign(pretend("Rose", 133, { animal: "crab", colour: "#e8b33f" }), { think: 6_000 });
      people.push(rose);
      await rose.join(code);
    }
    if (rose) rose.knows = (k, half) => !half || k % 3 === 0;
    else late.knows = () => true;
    const [lobbys, winner] = [rose ? "Rose" : "Dev", mo ? "Mo" : "Sam"];
    for (let i = open.length + people.length; i < PEOPLE; i++) {
      const p = pretend(NAMES[i] ?? `Guest ${i}`, i + 134, { ip: `10.${22 + (i >> 8)}.${i & 255}.7` });
      people.push(p);
      await p.join(code);
    }
    // What everybody who isn't a page does: bets by the clock, trivia by what they know.
    const beat = setInterval(() => {
      for (const p of people) {
        if (p.ws?.readyState !== 1) continue;
        for (const c of p.s.calls) if (!c.shut && c.body?.odds && !(p.bets ??= new Set()).has(c.id)) p.bets.add(c.id), setTimeout(() => p.send({ k: "a", q: c.id, a: Object.keys(c.body.odds)[p.name.length % 2], b: 20 }), p.think);
        const q = p.s.quiz;
        if (q && q.k >= 0 && !q.shut && !(p.quizzed ??= new Set()).has(q.k)) {
          p.quizzed.add(q.k);
          const half = !!q.rounds?.length;
          const x = written(q.ids[q.k], pool, half);
          if (x) setTimeout(() => p.send({ k: "t", n: q.k, a: p.knows(q.k - (q.rounds?.at(-1)?.k ?? 0), half) ? x.right : 1 - x.right }), half ? p.think : Math.min(p.think, 2_500));
        }
      }
    }, 80);
    const tapsOf = async (x, k) => {
      const q = await x.p.locator('[data-trivia="ask"]').getAttribute("data-asked").catch(() => null);
      const y = q && written(q, pool);
      if (y) await tap(x.p, `[data-answer="${x.knows ? y.right : (k + 1) % 2}"]`).catch(() => {});
    };
    for (let k = 0; k < 4 && Date.now() - t0 < 78_000; k++) {
      if (!(await there(sam.p, '[data-trivia="ask"]', 20_000))) break;
      await wait(700);
      await Promise.all(open.map((x) => tapsOf(x, k)));
      await there(sam.p, '[data-trivia="over"]', 15_000);
    }
    await wait(1_500);
    const crownIn = (x, sel) => x.p.locator(`${sel} [data-crown]`).count();
    await tap(sam.p, '[data-bar="start"]');
    ok(await there(sam.p, "[data-watch-along]", 12_000), "it's on");
    note(`started, with ${open.length + people.length} in`);
    ok(Date.now() < end - 12_000, "before the half", at());

    // ---- and the half ----
    /** Typed by one of them; with nobody else there, by Sam, under a thumb. */
    const say = async (p, x) => (p ? p.send({ k: "say", x }) : (await sam.p.locator("[data-say]").fill(x), await tap(sam.p, "[data-send]")));
    const [log, early, both, moved] = [{ Sam: [], Dev: [] }, [], [], []];
    const last = { Sam: "", Dev: "" };
    const was = {};
    const now = {};
    const [a, b] = [sam, late];
    const look = async () => {
      for (const x of [a, b]) {
        const z = await x.p.evaluate(read).catch(() => null);
        if (!z) continue;
        now[x.name] = z;
        const mine = x === b ? BEHIND : 0;
        // Its own television's half-time, from the moment there's one.
        x.half ||= /^half/i.test(z.where ?? "");
        if ((z.half || z.row || z.line || x.half) && z.now < end + mine) early.push(`${x.name} ${z.half ?? z.row ?? z.line ?? z.where} ${Math.round((z.now - end) / 1000)} s`);
        // Its own half-time, or its own television's ten seconds after the kick (a flag on it, and ESPN has the half end half a minute later than it did).
        if (x === b && !x.half && /WHAT A KICK/.test(z.all) && z.now < end + 10_000 + BEHIND - 1_500) early.push(`${x.name}: what a kick ${Math.round((z.now - end) / 1000)} s`);
        if (z.half && (z.bet || z.came)) both.push(`${x.name} ${z.says}`);
        if (z.half && was[x.name]?.half && z.bank !== was[x.name].bank) moved.push(`${x.name} ${was[x.name].bank} to ${z.bank}`);
        if (!z.atFoot) (x.cut ??= []).push(`${z.half ?? z.row ?? "nothing up"} ${Math.round((z.now - end) / 1000)} s`);
        if (z.side > 0 || !z.cardFits) (x.wide ??= []).push(`${z.half} ${z.side}`);
        const key = `${z.half}:${z.of}:${z.rowIs}`;
        if (key !== last[x.name]) (last[x.name] = key), log[x.name].push({ t: z.now, half: z.half, of: z.of, row: z.rowIs, says: z.says ?? z.row, h: z.h, talk: z.talk }), note(`${x.name}: ${z.half ?? (z.row ? `row, ${z.row}` : "nothing")}${z.half ? ` (${z.h} px; ${z.talk} lines of talk, ${z.col} px): ${z.says}` : ""}`);
        was[x.name] = z;
      }
    };
    /** Looked at four times a second till something's so. */
    const till = async (f, ms, what) => {
      for (const t = Date.now(); Date.now() - t < ms; ) {
        await look();
        if (now.Sam && now.Dev && (await f())) return true;
        await wait(200);
      }
      return ok(false, what, `Sam ${JSON.stringify(now.Sam)} Dev ${JSON.stringify(now.Dev)}`);
    };
    // What somebody types as the half ends, for the phone whose television hasn't shown it.
    const kicked1 = (async () => (await wait(Math.max(0, end + 10_000 - Date.now())), await say(mo, "WHAT A KICK")))();
    // The night's first question: the best there is as it starts, or as soon as there's one to ask (the half's last seconds have none).
    if (await till(() => now.Sam.bet, 130_000, "the first question, on a phone that's just started a room")) {
      const first = Date.now();
      note(`the first question: ${await text(a.p, "[data-ask] .type-head")}`);
      await wait(900);
      await pic("bet");
      await tap(a.p, "[data-mid-answer]");
      if (await till(() => now.Dev.bet, BEHIND + 20_000, "and on the one that's behind, when its television's there")) ok(Date.now() - first > BEHIND - 4_000, "and not before", `${Math.round((Date.now() - first) / 1000)} s after`);
      await wait(700);
      await pic("bet-late", [b]);
      await tap(b.p, "[data-mid-answer]");
      ok(await there(b.p, '[data-play="mine"],[data-play="closed"]', 3_000), "with time to answer it");
    }
    await kicked1;
    await till(() => /^half/i.test(now.Dev.where ?? "") && /WHAT A KICK/.test(now.Dev.all), BEHIND + 25_000, "what was typed as the half ended is there once it's half-time there too");
    await wait(600);
    const banks = { Sam: now.Sam.bank, Dev: now.Dev.bank, riding: now.Sam.riding };
    say(kim ?? mo, "ok who needs a drink");
    // A crowd's own phones say it's half-time too; ours are two pages, and two's enough of a few.
    if (PEOPLE > 20) {
      const today = linesOf({ plays: live.plays.slice(0, live.plays.findIndex((p) => p.kind === "end-of-half") + 1) });
      const ids = dealt(pool, `${code}:0`, HALF.round + HALF.spare, { not: mo.s.quiz?.ids.slice(0, mo.s.quiz.k + 1), today });
      note(`${ids.length} to ask, by a phone's own reckoning`);
      for (const p of people.slice(0, 30)) p.send({ k: "half", n: 0, ids });
    }
    await till(() => now.Sam.half === "title", 110_000, "its card");
    const bets = mo?.s.calls.map((c) => c.body.people).filter((x) => x.length === 2) ?? [];
    await wait(900);
    await pic("title");
    ok(/no points/i.test(now.Sam.says) && /most right wears it/i.test(now.Sam.says), "what it is, and that there's nothing on it", now.Sam.says);
    ok(PEOPLE > 20 ? /of you have one now/.test(now.Sam.says) || /has it now/.test(now.Sam.says) : now.Sam.says.includes(`${lobbys} has it now`), "whose the crown is", now.Sam.says);
    ok(/up for grabs again/.test(now.Sam.says), "and that it's anybody's again", now.Sam.says);

    // ---- the round ----
    const SIZES = CLOSED ? [] : [null, null, [390, 844, "390"], [360, 640, "360"], [320, 568, "320"]];
    const wrong = [];
    const numbers = new Set();
    /** Dev's page closed, and there again. */
    let [gone, back, waited] = [0, 0, false];
    for (let k = 0; k < HALF.round; k++) {
      // A phone of another size, before the question's on it.
      if (SIZES[k]) await a.p.setViewportSize({ width: SIZES[k][0], height: SIZES[k][1] });
      if (!(await till(() => now.Sam.half === "ask" && now.Sam.of !== was.q, 40_000, `question ${k + 1}`))) break;
      was.q = now.Sam.of;
      await wait(650);
      await look();
      const x = written(now.Sam.of, pool, true);
      // Nobody's number twice: it's been on the screen.
      const [stat, ...two] = now.Sam.of.split(":");
      for (const w of two) numbers.has(`${stat}:${w}`) ? wrong.push(`${x.ask} ${w} again`) : numbers.add(`${stat}:${w}`);
      if (now.Sam.chips || /%|wins|\+\d|−\d/.test(now.Sam.says)) wrong.push(now.Sam.says);
      if (bets.some((of) => of.every((w) => two.includes(w)))) wrong.push(`${x.ask} ${two}: they've points on those two`);
      const alone = gone && !back;
      const shown = k < 2 || SIZES[k] || (alone && k === 3);
      if (shown) await pic(`q${k + 1}-asked${SIZES[k] ? `-${SIZES[k][2]}` : ""}`, k < 2 ? open : [a]);
      if (!k) {
        ok(/^trivia 1 of 10 /i.test(now.Sam.says) && now.Sam.says.includes(x.ask) && x.answers.every((y) => now.Sam.says.includes(y.label)), "trivia, by name, and the two of them", now.Sam.says);
        ok(/No points/.test(now.Sam.says), "with nothing on it", now.Sam.says);
      }
      await wait(1_200);
      // Sam knows seven of them in ten, and Dev five.
      const [mine, theirs] = [() => tap(a.p, `[data-half] [data-mid-answer="${k % 3 === 1 ? 1 - x.right : x.right}"]`), () => tap(b.p, `[data-half] [data-mid-answer="${k % 2 ? 1 - x.right : x.right}"]`)];
      if (back && !waited) {
        waited = true;
        await mine();
        await wait(4_000);
        await look();
        ok(now.Dev.half === "ask" && now.Dev.of === now.Sam.of, "back, the next one's on Dev's phone", JSON.stringify([now.Dev.half, now.Dev.of]));
        ok(now.Sam.half === "ask" && (PEOPLE > 2 || /Waiting for Dev/.test(now.Sam.says)), "and Dev's waited for, as somebody who's just come in is", now.Sam.says);
        await pic("back-waited-for");
        await theirs();
      } else await Promise.all([mine(), k === 5 || alone || SOLO ? null : theirs()]).catch(() => {});
      await wait(500);
      await look();
      if (!k) {
        await pic("q1-tapped");
        ok(/Waiting for|can still change/.test(now.Sam.says), "tapped, it says who it's waiting for", now.Sam.says);
      }
      if (await till(() => now.Sam.half === "closed", 20_000, `everyone's answers, ${k + 1}`)) {
        await wait(350);
        if (alone && PEOPLE === 2 && !/Only you answered/.test(now.Sam.says)) wrong.push(now.Sam.says);
        if (k < 2 || (alone && k === 3)) await pic(`q${k + 1}-closed`, alone ? [a] : open);
      }
      if (await till(() => now.Sam.half === "told", 5_000, `which it was, ${k + 1}`)) {
        await wait(500);
        await look();
        const says = now.Sam.says ?? "";
        if (!x.answers.every((y) => says.includes(y.n))) wrong.push(`${says}: without ${x.answers.map((y) => y.n)}`);
        if ((k % 3 !== 1) !== /You had it/.test(says)) wrong.push(`${says}: Sam said ${k % 3 === 1 ? "the other" : "it"}`);
        if (alone && PEOPLE === 2 && /nobody else/i.test(says)) wrong.push(`${says}: there was nobody else`);
        if (shown) await pic(`q${k + 1}-told${SIZES[k] ? `-${SIZES[k][2]}` : ""}`, k < 2 ? open : [a]);
      }
      if (SIZES[k]) await till(() => !now.Sam.half, 12_000, "and gone"), await a.p.setViewportSize(MINE);
      if (k === 0) {
        const t = Date.now();
        await say(mo, "easy");
        if (await till(() => /easy/.test(now.Dev.all), 6_000, "what's said about it, on the phone that's behind")) ok(Date.now() - t < 3_000, "is there beside it", `${Date.now() - t} ms`);
        if (kim) setTimeout(() => say(kim, "I had no idea he had that many"), 1_500);
      }
      if (k === 2 && kim) say(kim, "Rose who are these people");
      if (k === 4 && mo) say(mo, "that one was mean");
      if (k === 7 && kim) say(kim, "Dev is just guessing");
      if (k === 1) (await till(() => !now.Sam.half, 12_000, "and then the talk"), await wait(1_200), await pic("talk"));
      if (CLOSED && k === 2) (await b.p.goto("about:blank"), (gone = Date.now()), note("Dev's page is closed"));
      if (alone && Date.now() - gone > CLOSED - 8_000) {
        await wait(Math.max(0, gone + CLOSED - Date.now()));
        await b.p.goto(`${T.site}/${code}`);
        // The letters again, or the night itself.
        if ((await b.p.waitForSelector('[data-watch-along],[data-door="found"]', { timeout: 15_000 })) && (await b.p.locator("[data-watch-along]").count()) === 0) await tap(b.p, '[data-bar="join"]');
        ok(await there(b.p, "[data-watch-along]", 15_000), "opened again, it's the night");
        back = Date.now();
        note(`and open again after ${Math.round((back - gone) / 1000)} s`);
      }
    }
    ok(wrong.length === 0, "no chip, no chance and no prize on any of them, each told with both numbers", wrong.join(" / "));
    const asks = (x) => log[x].filter((y) => y.half === "ask");
    ok(asks("Sam").length === HALF.round, "ten of them", String(asks("Sam").length));
    const shared = asks("Sam").filter((x) => !gone || x.t < gone || x.t > back - 1_000);
    ok(shared.map((x) => x.of).join() === asks("Dev").map((x) => x.of).join(), "the same ones on the phone that's behind", `${asks("Dev").length} of ${shared.length}`);
    ok(shared.every((x, i) => Math.abs(x.t - (asks("Dev")[i]?.t ?? 0)) < (x.t > back && back ? 6_000 : 2_500)), "at the same moment", shared.map((x, i) => Math.round((asks("Dev")[i]?.t ?? 0) - x.t)).join());
    if (CLOSED) ok(back && asks("Sam").length - shared.length >= 2, "Sam's was asked by itself while Dev's page was closed", String(asks("Sam").length - shared.length));
    const gaps = asks("Sam").slice(1).map((x, i) => x.t - asks("Sam")[i].t);
    note(`a question every ${Math.round(Math.min(...gaps) / 1000)} to ${Math.round(Math.max(...gaps) / 1000)} s`);
    ok(Math.max(...gaps) < 33_000, "and it never stands still", gaps.map((x) => Math.round(x / 1000)).join());

    // ---- the crown ----
    /** Whose heads it's on, in that phone's own table. */
    const crowned = async (x) => {
      await tap(x.p, "[data-you-bar]");
      await there(x.p, "[data-table]");
      const names = await x.p.locator("[data-table] li:has([data-crown])").evaluateAll((xs) => xs.map((y) => y.dataset.row)).then((xs) => xs.map((n) => (n === "You" ? x.name : n)));
      await x.p.keyboard.press("Escape");
      await wait(400);
      return names.sort().join();
    };
    if (SOLO) {
      await till(() => now.Sam.rowIs === "over" && now.Dev.rowIs === "over", 20_000, "no crown's handed over");
      await wait(600);
      await pic("alone-row");
      ok(now.Sam.row?.startsWith("You had 7 right. It takes two to win the crown") && now.Dev.row?.startsWith("Sam had 7 right. It takes two to win the crown"), "it says how many, and why not", `${now.Sam.row} / ${now.Dev.row}`);
      ok(!log.Sam.some((x) => x.half === "crown") && !now.Sam.lines && !now.Dev.lines, "with no card for it, nor a line in the talk");
      const heads = [await crowned(a), await crowned(b)];
      ok(heads.every((x) => x === lobbys), "and it's where it was", heads.join(" / "));
      break night;
    }
    await till(() => now.Sam.half === "crown", 15_000, "the crown's handed over");
    await wait(1_100);
    await pic("crown");
    const [won, wonDev] = [now.Sam.says, now.Dev.says];
    const right = mo ? "9 of 10 right" : "7 of 10 right";
    if (PEOPLE < 21) ok(won?.startsWith(`${mo ? "Mo has" : "You have"} the crown ${right}`) && wonDev?.startsWith(`${winner} has the crown ${right}`), `to ${winner}, on both of them`, `${won} / ${wonDev}`);
    else ok(/of you have crowns/.test(won), "five in a hundred of them", won);
    await till(() => now.Sam.rowIs === "over" && now.Dev.rowIs === "over", 15_000, "then a way to have another");
    await wait(600);
    await pic("row");
    ok(now.Sam.lines === 1 && now.Dev.lines === 1 && (PEOPLE > 20 || now.Dev.line === `${winner} won halftime trivia ${right}, and the crown`), "one line of it in the talk, and not ten", `${now.Dev.lines} ${now.Dev.line}`);
    const heads = [await crowned(a), await crowned(b)];
    ok(heads[0] === heads[1] && (PEOPLE > 20 || heads[0] === winner), `it's on the same head on both, and off ${lobbys}'s`, heads.join(" / "));
    ok(now.Sam.bank === banks.Sam && now.Dev.bank === banks.Dev && now.Sam.riding === banks.riding && moved.length === 0, "nobody's points moved, nor what's riding", JSON.stringify([banks, now.Sam.bank, now.Dev.bank, moved]));

    // ---- another ----
    await tap(a.p, "[data-another]");
    await wait(250);
    await look();
    ok(now.Sam.rowIs === "asked" && /You asked for 10 more\. It takes \w+ more of you/.test(now.Sam.row) && (PEOPLE > 20 || /takes one more/.test(now.Sam.row)), "somebody who asks is told at once that it takes one more", now.Sam.row);
    await till(() => now.Dev.rowIs === "wanted", 5_000, "and everybody else that they did");
    ok(/Sam wants 10 more questions/.test(now.Dev.row) && /Me too/.test(now.Dev.row), "by name, with a way to say yes", now.Dev.row);
    await pic("another-asked");
    await wait(5_000);
    await look();
    ok(now.Sam.rowIs === "asked", "and it waits");
    await tap(b.p, "[data-another]");
    if (PEOPLE > 20) {
      const ids = dealt(pool, `${code}:1`, HALF.round + HALF.spare, { not: mo.s.quiz.ids.slice(0, mo.s.quiz.k + 1) });
      for (const p of people.slice(0, 12)) p.send({ k: "half", n: 1, ids });
    }
    await till(() => now.Sam.half === "title", 12_000, "two of them, and it's on");
    ok(/^Ten more for the crown/.test(now.Sam.says) && /still no points/.test(now.Sam.says) && /ha(s|ve) it now, with \d+ right|of you have one now, with/.test(now.Sam.says), "ten more, on top of the last, for the same crown", now.Sam.says);

    // ---- the kick-off ----
    const kicked = { Sam: 0, Dev: 0 };
    let after = 0;
    while (Date.now() < kick + 110_000 && !(kicked.Sam && kicked.Dev && Date.now() > kicked.Dev + 5_000)) {
      await look();
      for (const x of [a, b]) {
        const z = now[x.name];
        if (!kicked[x.name] && z.where && !/^half/i.test(z.where)) {
          kicked[x.name] = Date.now();
          await look();
          ok(!now[x.name].half && !now[x.name].row, `${x.name}: gone the moment it kicks off there`, now[x.name].half ?? now[x.name].row);
          await wait(300);
          await pic(`kickoff-${x.name.toLowerCase()}`);
        }
        const q = z.half === "ask" && z.of !== x.did ? z.of : null;
        if (q) {
          x.did = q;
          if (x === b && kicked.Sam) after++;
          const y = written(q, pool, true);
          await wait(500);
          // It can have kicked off there in the meantime.
          const pick = `[data-half] [data-mid-answer="${x === b ? y.right : 1 - y.right}"]`;
          if (await x.p.locator(pick).count()) await tap(x.p, pick).catch(() => {});
        }
      }
      await wait(150);
    }
    ok(kicked.Sam && kicked.Dev && kicked.Dev - kicked.Sam > BEHIND - 12_000, "each in its own time", `${Math.round((kicked.Dev - kicked.Sam) / 1000)} s apart`);
    // One that came up in the moment between two phones hearing of it is all there can be.
    ok(after < 2, "nor is anything asked, once it's kicked off, that would count for nobody", String(after));
    await wait(4_000);
    const end2 = [await crowned(a), await crowned(b)];
    ok(end2[0] === end2[1] && end2[0], "the second half starts with the same crown on both", end2.join(" / "));
    await pic("second-half");
    // Somebody who opens the page now.
    await a.p.reload();
    await there(a.p, "[data-watch-along]", 20_000);
    await wait(2_500);
    const again = await crowned(a);
    ok(again === end2[0], "and on one that's opened again", again);

    ok(early.length === 0, "nothing of half-time on a phone before its television's there", early.slice(0, 4).join(" / "));
    ok(both.length === 0, "never beside a question with points on it", both.slice(0, 3).join(" / "));
    for (const x of [a, b]) {
      ok(!(x.cut?.length > 4), `${x.name}: the last thing anybody said stays in view`, `${x.cut?.length} looks: ${x.cut?.slice(0, 5).join(" / ")}`);
      ok(!x.wide?.length, `${x.name}: it fits`, x.wide?.slice(0, 3).join(" / "));
    }
    const least = (x) => Math.min(...log[x].filter((y) => y.half === "ask").map((y) => y.talk));
    note(`the fewest lines of talk in view under a question: Sam ${least("Sam")}, Dev ${least("Dev")}`);
    for (const x of open) ok(x.errors.filter((e) => !/ERR_|WebSocket|status of 4/.test(e)).length === 0, `${x.name}: nothing thrown`, x.errors.filter((e) => !/ERR_|WebSocket|status of 4/.test(e)).join(" / "));
    ok(!/Uncaught|TypeError|ReferenceError/.test(r.said()), "the rooms threw nothing", /.*(Uncaught|TypeError|ReferenceError).*/.exec(r.said())?.[0]);
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, "log.json"), JSON.stringify(log, null, 1));
    clearInterval(beat);
    void crownIn;
  } catch (e) {
    ok(false, "it ran to its end", String(e.stack ?? e).split("\n").slice(0, 5).join(" "));
  } finally {
    for (const p of people) p.drop();
    for (const x of open) await x.close().catch(() => {});
    await page.close();
    await oldPage?.close();
    await r.close();
  }
  console.log(`${passed} right, ${failed} wrong`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
