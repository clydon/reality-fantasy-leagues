// Dev-only: people asking, in a room on a live game (docs/design-round/football-questions-spec.md, section 4), for looking at: the built page on up to three phones of three widths at once, this PC's
// own rooms, a recorded game moved to now so that a break where one of theirs can come up is a minute off, and pretend phones for the rest of whoever's in it. Stills of each part of it, and a film.
//
//   node scripts/dev-test/ask-look.js [--here=6] [--widths=412,390,360] [--lobby] [--mine] [--was] [--film] [--break=5] [--event=401873105] [--port=8791] [--dir=.play] [--out=.ui-atlas/ask]
//     (the page built for it: node scripts/play/build.js --rooms=http://localhost:<port> --out=<dir>)
//   --here: everybody in it, the phones among them (in a private room one of them's the host, and isn't a phone of these)      --lobby: a public room of the game's; else a private one
//   --mine: nobody asks but the phones' own: theirs comes up at the break; else the others have asked before they do
//   --shut: the other ways it can be, one to a phone, as the game runs out: no time left with one waiting, turned off by whoever's room it is, and no signal (a private room; three widths)
//   --pick: which the phones ask for (drive)
//   --league: another sport's, and its kept game: --league=basketball/nba --event=401810157 (play-stage.js says where they are)
//   --was: a page from before there was an Ask: the same minute without it
//   --break: which of the game's turns, from the first; --into: how long before it they come in (s, 75)
// It measures as it goes, and says what's wrong: anything off the side or cut, a name on a public room's screen, and how many taps it took. Reads and writes nothing of the app's.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { stage, phone, liveGame, there, wait, jiti } = require("./check-rooms-page");
const { recorded, teamPage } = require("./play-stage");
const { Phone } = require("./room-stage");
const { askedAt, asksOf, questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
const { factsOf, inputOf } = jiti("../../src/play/facts.ts");
const { averagesOf } = jiti("../../src/play/espn.ts");

const ROOT = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => args.includes(`--${k}`);
const HERE = Number(arg("here", "6"));
const WIDTHS = arg("widths", "412,390,360").split(",").map(Number).slice(0, HERE);
const HEIGHT = { 412: 760, 390: 844, 360: 640 };
const OUT = path.resolve(ROOT, arg("out", ".ui-atlas/ask"));
const LEAGUE = arg("league", "football/nfl");
const FOOTBALL = LEAGUE === "football/nfl";
/** What there is to ask as the phones come in (another sport's: football's are named below). */
let menu = [];
const NAMES = "Rose Theo Hank Priya Faye Gwen Mo Christopher Jo Lee Nia Abe Val Gus Tess Bea Kit Al Sid Una Ray Ned Ida Max Eve Ted Omar Lena Kofi Ruth Cal Wes Ivy Rob Sana Lou Fern Wren Leo".split(" ");
const FACES = ["octopus.bow.stars.laugh", "bear.headphones.shades.smirk", "tv.none.googly.teeth", "owl.wizard.brows.oh", "frog.crown.open.smile", "toast.cap.wink.tongue", "alien.none.hearts.grin", "dino.cowboy.glasses.mustache"];
const COLOURS = ["#e86f9a", "#f2804b", "#8db85e", "#a78bea", "#42b7a4", "#d8a24a", "#6fc3d6", "#c96a5a"];
const TEAMS = { BUF: "00338d", NE: "002a5c" };
let wrong = 0;
const say = (bad, what) => (bad && wrong++, console.log(`${bad ? "WRONG" : "  ok "}  ${what}`));

/** The recorded game, its teams' colors with it (the recording hasn't them), what its players have made of the season, and the turn that's wanted. */
function game() {
  if (!FOOTBALL) return other();
  const s = JSON.parse(fs.readFileSync(path.join(ROOT, `tests/fixtures/espn/nfl-${arg("event", "401873105")}.json`), "utf8"));
  for (const c of s.header.competitions[0].competitors) c.team.color ??= TEAMS[c.team.abbreviation] ?? "";
  const facts = factsOf(String(s.header.id ?? s.header.competitions[0].id), s);
  const made = (p, k) => facts.plays.reduce((n, x) => n + (x.deltas?.[p.id]?.[k] ?? 0), 0);
  const men = Object.values(facts.people).map((p) => ({ ...p, PYDS: made(p, "PYDS"), RYDS: made(p, "RYDS"), RECYDS: made(p, "RECYDS") }));
  // As ESPN has a team's players: what each has made in so many games.
  const table = (team, name, k) => ({ name, leaders: men.filter((p) => p.team === team && p[k] > 0).map((p) => ({ value: p[k] * 14, athlete: { id: p.id, displayName: p.name, position: { abbreviation: p.position } }, statistics: [{ name: "general", stats: [{ name: "gamesPlayed", value: 14 }] }] })) });
  const teams = (u) => ((id) => (id ? { results: [table(id, "passing", "PYDS"), table(id, "rushing", "RYDS"), table(id, "receiving", "RECYDS")] } : { results: [] }))(/teams\/(\d+)/.exec(u.pathname)?.[1]);
  const o = inputOf(facts, facts.plays, men.map((p) => ({ ...p, side: p.team, position: null })), []);
  if (has("shut")) {
    const end = facts.plays.findIndex((_, i) => asksOf(LEAGUE).over(facts.plays.slice(0, i + 1)));
    console.log(`no more turns from: ${facts.plays[end].text.slice(0, 90)} (${facts.plays[end].period}, ${facts.plays[end].clock})`);
    return () => liveGame(Date.parse(facts.plays[end].at) - Date.parse(facts.plays[0].at) - Number(arg("into", "60")) * 1_000, { s, teams });
  }
  const turns = questionsOf(o).filter((q) => ((i) => i != null && i >= 0 && asksOf(LEAGUE).turn(o, i, q))(askedAt(q, facts.plays)));
  const t = turns[Number(arg("break", "5"))];
  const from = t.at - Date.parse(facts.plays[0].at);
  console.log(`the break: ${facts.plays[askedAt(t, facts.plays)].text.slice(0, 90)} (${facts.plays[askedAt(t, facts.plays)].period}, ${facts.plays[askedAt(t, facts.plays)].clock})`);
  return () => liveGame(from - Number(arg("into", "75")) * 1_000, { s, teams });
}
/** The same of another sport's: what's asked is by what its players make a game. */
function other() {
  const g = recorded(arg("event", LEAGUE === "hockey/nhl" ? "401803462" : "401810157"), LEAGUE);
  const s = g.summary;
  const facts = factsOf(g.event, s, LEAGUE);
  const teams = (u) => ((id) => (id ? teamPage(id, [g], LEAGUE) : { results: [] }))(/teams\/(\d+)/.exec(u.pathname)?.[1]);
  const men = facts.sides.flatMap((x) => averagesOf(teamPage(x.id, [g], LEAGUE), x.id, null, LEAGUE));
  const o = inputOf(facts, facts.plays, men, []);
  const first = Date.parse(facts.plays[0].at);
  const go = (at, into) => {
    const plays = facts.plays.filter((p) => Date.parse(p.at) <= at - into * 1_000);
    menu = asksOf(LEAGUE).menu(inputOf({ ...facts, plays }, plays, men, []));
    console.log(`to ask for: ${menu.map((m) => `${m.kind}${m.man ? ` ${facts.people[m.man]?.name}` : ""}`).join(", ")}`);
    return () => liveGame(at - first - into * 1_000, { s, teams, league: LEAGUE });
  };
  if (has("shut")) return go(Date.parse(facts.plays.find((_, i) => asksOf(LEAGUE).over(facts.plays.slice(0, i + 1))).at), Number(arg("into", "60")));
  const turns = questionsOf(o).filter((q) => ((i) => i != null && i >= 0 && asksOf(LEAGUE).turn(o, i, q))(askedAt(q, facts.plays)));
  const t = turns[Number(arg("break", "4"))];
  const p = facts.plays[askedAt(t, facts.plays)];
  console.log(`the break, one of ${turns.length} turns: ${p.text.slice(0, 90)} (${p.period}, ${p.clock}); ours there: ${t.text}`);
  return go(t.at, Number(arg("into", "75")));
}
/** What runs off the side, or is cut where it says something. */
const cut = (p) =>
  p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
    for (const el of document.querySelectorAll("b,span,p,button,h2,small")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !el.textContent.trim() || el.closest("[aria-hidden=true],.sr-only") || el.children.length) continue;
      if (r.right > innerWidth + 1 || r.left < -1) out.push(`off the side "${el.textContent.trim().slice(0, 40)}"`);
      const box = el.closest("button,dialog,[data-you-bar]")?.getBoundingClientRect();
      if (box && (r.right > box.right + 1 || r.left < box.left - 1)) out.push(`out of its box "${el.textContent.trim().slice(0, 40)}"`);
      if (getComputedStyle(el).textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) out.push(`cut "${el.textContent.trim().slice(0, 40)}"`);
    }
    // One word by itself under a line of them.
    for (const el of document.querySelectorAll("dialog[open] h2 + p, [data-ask-one] b, [data-ask-waits] b")) {
      const g = document.createRange();
      g.selectNodeContents(el);
      const lines = [...new Set([...g.getClientRects()].map((r) => Math.round(r.top)))].length;
      const last = [...g.getClientRects()].at(-1);
      if (lines > 1 && last.width < el.getBoundingClientRect().width * 0.22) out.push(`a word by itself: "${el.textContent.trim().slice(0, 60)}"`);
    }
    return [...new Set(out)].slice(0, 6);
  });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { T, r, page } = await stage([], has("lobby") ? { LOBBIES: "yes", HOLDS: "120" } : {});
  const open = [];
  const done = async () => {
    for (const s of open) await s.close().catch(() => {});
    await page.close();
    await r.close();
  };
  try {
    const t = game()();
    const c = t.moved.header.competitions[0].competitors;
    const on = { event: t.event, league: LEAGUE, mode: "live", starts: Date.parse(t.plays[0].at), teams: [...c].sort((a) => (a.homeAway === "away" ? -1 : 1)).map((x) => [x.team.name ?? x.team.displayName.split(" ").pop(), x.team.color ?? ""]) };
    const guests = Array.from({ length: HERE - WIDTHS.length }, (_, i) => new Phone(r, { ip: `10.4.${i >> 6}.${(i % 64) + 1}`, name: NAMES[i % NAMES.length] + (i < NAMES.length ? "" : 1 + Math.floor(i / NAMES.length)), face: FACES[i % FACES.length], colour: COLOURS[i % COLOURS.length] }));
    let code = null;
    const into = async (g) => (has("lobby") ? g.lobby(on) : g.join(code));
    const own = ["Sam", "Ann", "Kim"];
    if (!has("lobby")) {
      const host = guests[0] ?? new Phone(r, { ip: "10.4.9.1" });
      code = (await (await r.ask("/open", { ip: host.ip, method: "POST", body: JSON.stringify({ game: on, key: host.key }) })).json()).code;
    }
    for (const g of guests) await into(g);
    // The phones, one to a width.
    const phones = [];
    for (const [i, w] of WIDTHS.entries()) {
      const s = await phone(T, { width: w, height: HEIGHT[w] ?? 800, name: own[i], ip: `10.9.${i}.1`, espn: t.answer, pics: true, at: has("lobby") ? `/play#join-${t.event}` : `/${code.toLowerCase()}` });
      open.push(s);
      phones.push({ ...s, w, name: own[i] });
      if (!has("lobby")) await s.p.waitForSelector('[data-bar="join"]:not([disabled])'), await s.p.locator('[data-bar="join"]').first().evaluate((e) => e.click());
      await there(s.p, "[data-open-lobby],[data-lobby],[data-watch-along]", 15_000);
    }
    if (guests[0]) guests[0].send({ k: "start" }), guests[1]?.send({ k: "start" });
    for (const s of phones) await there(s.p, "[data-watch-along]", 20_000);
    const main = phones[0];
    const frames = [];
    const cdp = await main.p.context().newCDPSession(main.p);
    if (has("film")) {
      cdp.on("Page.screencastFrame", (f) => (frames.push({ t: f.metadata.timestamp, b: Buffer.from(f.data, "base64") }), void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {})));
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90 });
    }
    // How they're watching: cable. It comes by itself once they've settled in, and isn't what's being looked at.
    const settled = (p) => p.locator('[data-btn="tv-level"]').first().evaluate((e) => e.click(), null, { timeout: 300 }).catch(() => {});
    const shot = async (name) => {
      for (const s of phones) {
        await settled(s.p);
        await s.p.screenshot({ path: path.join(OUT, `${s.w}-${name}.png`) });
        const bad = await cut(s.p);
        say(bad.length > 0, `${name} at ${s.w}${bad.length ? `: ${bad.join("; ")}` : ""}`);
        if (!has("lobby")) continue;
        // Nobody's name where a question's asked, waited for or offered. (What they say has theirs on it, as it always has.)
        const words = await s.p.evaluate(() => [...document.querySelectorAll("dialog[open],[data-ask],[data-clock],[data-ask-said]")].map((e) => e.innerText).join(" "));
        const named = guests.map((g) => g.name).filter((n) => new RegExp(`\\b${n}\\b`).test(words));
        say(named.length > 0, `${name} at ${s.w}: nobody's named${named.length ? ` but ${named.join(", ")}` : ""}`);
      }
    };
    const all = (f) => Promise.all(phones.map(f));
    if (has("shut")) {
      const [late, hushed, dark] = phones;
      await main.p.locator("[data-ask-open]").click();
      await main.p.locator(`[data-ask-one="${arg("pick", FOOTBALL ? "drive" : menu[1].kind)}"]`).first().click();
      await wait(600);
      say(!(await there(main.p, '[data-ask-open="asked"]', 3_000)), "one's waiting");
      guests[0].send({ k: "hush", who: guests[0].s.who.find((w) => w.name === hushed.name).id, on: true });
      await dark.p.evaluate(() => window.__tunnel(true));
      say(!(await there(main.p, '[data-ask-open="over"]', 90_000)), "the time runs out");
      say(!(await there(hushed.p, '[data-ask-open="hush"]', 3_000)), "turned off where it's turned off");
      say(!(await there(dark.p, '[data-ask-open="dark"]', 12_000)), "no signal where there's none");
      await shot("10-shut");
      await all((s) => s.p.locator("[data-ask-open]").click());
      await wait(700);
      await shot("11-why");
      await done();
      console.log(wrong ? `${wrong} wrong` : "all right");
      process.exit(wrong ? 1 : 0);
    }
    for (const [i, g] of guests.slice(0, 5).entries()) g.send({ k: "say", x: ["Called it", "Our ball", "Nobody can cover him", "There we go", "Just kick it"][i] }), await wait(150);
    await wait(2_500);
    await shot("1-room");
    if (!has("was")) {
      const KINDS = FOOTBALL ? ["football-line", "football-line", "drive", "football-how", "football-line", "football-first"] : menu.filter((m) => !m.man).map((m) => m.kind);
      // (Nobody can stop a hundred of them all asking.)
      if (!has("mine")) for (const [i, g] of guests.entries()) if (HERE <= 12 ? i < 4 : i % 3) g.send({ k: "want", kind: KINDS[i % KINDS.length] });
      await wait(900);
      await all((s) => s.p.locator("[data-ask-open]").click());
      await wait(700);
      await shot("2-ask");
      // One tap, and it's asked.
      await all((s, i) => (!has("mine") || i === 0) ? s.p.locator(`[data-ask-one="${arg("pick", FOOTBALL ? "drive" : menu[1].kind)}"]`).first().click() : s.p.keyboard.press("Escape"));
      await wait(650);
      await shot("3-asked");
      say(!(await main.p.locator("[data-ask-said]").innerText().catch(() => "")).startsWith("Asked."), `two taps, and it says: ${await main.p.locator("[data-ask-said]").innerText().catch(() => "nothing")}`);
      await wait(4_600);
      await shot("4-waiting");
      await main.p.locator("[data-ask-open]").click();
      if (!has("mine")) for (const s of phones.slice(1)) await s.p.locator("[data-ask-open]").click();
      await wait(700);
      await shot("5-yours");
      await all((s) => s.p.keyboard.press("Escape"));
    }
    say(!(await there(main.p, '[data-ask][data-phase="ask"]', 110_000)), "it comes up at the break");
    await wait(1_200);
    await shot("6-up");
    const id = await main.p.locator("[data-ask]").getAttribute("data-ask");
    const q = (guests[0]?.s.calls ?? []).find((x) => x.id === id);
    if (q) {
      const v = Object.keys(q.body.odds);
      console.log(`      ${q.body.text}  ${JSON.stringify(q.body.odds)}  ${JSON.stringify(q.by ?? null)}`);
      for (const [i, g] of guests.entries()) g.send({ k: "a", q: id, a: v[i % 3 ? 0 : 1], b: [20, 40, 20][i % 3], at: Date.now() }), await wait(HERE > 20 ? 10 : 260);
    }
    await all((s) => s.p.locator("[data-mid-answer]").first().click());
    await wait(1_800);
    await shot("7-answered");
    await there(main.p, '[data-play="watch"]', 90_000);
    await wait(1_500);
    await shot("8-riding");
    await wait(Number(arg("after", "0")) * 1_000);
    if (arg("after", "")) await shot("9-after");
    for (const s of phones) {
      const errors = s.errors.filter((e) => !/ERR_FAILED|nowhere|\/api\/party\/|status of 4\d\d/.test(e));
      say(errors.length > 0, `the page at ${s.w} threw nothing ${errors.join(" / ").slice(0, 300)}`);
    }
    if (has("film")) {
      await cdp.send("Page.stopScreencast");
      const dir = path.join(process.env.LOCALAPPDATA, "ms-playwright"), at = fs.readdirSync(dir).filter((x) => /^ffmpeg-/.test(x)).sort().at(-1);
      const ffmpeg = path.join(dir, at, fs.readdirSync(path.join(dir, at)).find((x) => /^ffmpeg-/.test(x)));
      const list = [];
      for (let t = frames[0].t, i = 0; t < frames.at(-1).t; t += 1 / 30) {
        while (frames[i + 1]?.t <= t) i++;
        list.push(frames[i].b);
      }
      const f = path.join(OUT, "film.webm");
      const x = spawnSync(ffmpeg, ["-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", "30", "-i", "pipe:0", "-y", "-an", "-pix_fmt", "yuv420p", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "34", "-deadline", "realtime", "-cpu-used", "6", "-row-mt", "1", "-threads", "4", f], { input: Buffer.concat(list), maxBuffer: 1 << 30 });
      console.log(x.status ? String(x.stderr).slice(0, 400) : `film: ${f}, ${(list.length / 30).toFixed(0)} s`);
    }
  } finally {
    await done();
  }
  console.log(wrong ? `${wrong} wrong` : "all right");
  process.exit(wrong ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
