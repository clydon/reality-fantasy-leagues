// Dev-only: a whole live game in a room, from before it starts to how everybody did: the rooms' own code (rooms/src), phones that think for themselves with the page's own code
// (src/play/room/together.ts), pretend ones for the rest of whoever's in it, and the built page in a browser on as many phones as it's asked for. All of it on one made-up clock, so a night is
// minutes; or on a real game that's on now, in real time, read from ESPN exactly as one phone reads it. Any sport the rooms take.
//
//   node scripts/dev-test/room-game.js --league=basketball/nba --event=401810157 [--here=6] [--lobby] [--step=1000] [--from=-3] [--to=<minutes>] [--seed=7]
//        no browser: the rooms and the phones' own code, in seconds
//   ... --pages=390,360 [--behind=0,40] [--dir=.play] [--port=8799] [--shots=<dir>]
//        the page too, a phone to a width, each with a television that many seconds late. The page built for it: node scripts/play/build.js --rooms=http://localhost:<port> --out=<dir>
//        (nothing listens on that port: what the page says to the rooms is handed to them here)
//   ... --tape=<dir>
//        a game recorded while it was on (record-espn-live.js): every answer of ESPN's when it was really given, minutes late and several plays at a time as they come. The kept games know a play
//        the moment it's run. The third phone is somebody who waits to see the play run, and answers then. Whose season is whose comes from the kept games' averages
//   ... --lag=90     a kept game with ESPN that many seconds behind all night (12), and that third phone
//   ... --now [--minutes=200] [--save=<file>]
//        a game that's on: one phone's worth of asking, of the app's own addresses for it, and no browser. --save keeps the game's page as it was at the end
//
//   --here: everybody in it, the pages among them      --lobby: a public room, else somebody's own      --log=<file>: the whole night as it was told, to be read
//
// It writes the night down (every question as it came up, what was asked for and by how many, what came of each), and it's wrong if: a phone that's behind is told anything before its own
// television has it, or loses what it had; a question's asked that isn't the app's own at that play or one somebody asked for; one's never settled, or not as the plays say; two phones have different tables, or points that
// aren't the sum of what was said; an answer given once the play had been run counts, or nothing says it didn't; a result comes up over a question, or never comes; anybody's named in a public room's questions or on its menu; a page is asked less than the phones are, shows a play early, cuts a word or throws.
// Needs the kept games (play-stage.js says where). No server, no database; nothing's asked of anybody but ESPN with --now.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { fork } = require("child_process");
const { tapeOf } = require("./espn-tape");

const ROOT = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => args.includes(`--${k}`);
const LEAGUE = arg("league", "basketball/nba");
const LOBBY = has("lobby");
const HERE = Number(arg("here", "6"));
const PAGES = arg("pages", "").split(",").filter(Boolean).map(Number);
const BEHIND = arg("behind", "0,40").split(",").map(Number);
const STEP = Number(arg("step", "1000"));
const TAPE = arg("tape", null);
const LAG = Number(arg("lag", "12")) * 1000;
const MIN = 60_000;
const NAMES = "Rose Theo Hank Priya Faye Gwen Mo Christopher Jo Lee Nia Abe Val Gus Tess Bea Kit Al Sid Una Ray Ned Ida Max Eve Ted Omar Lena Kofi Ruth Cal Wes Ivy Rob Sana Lou Fern Wren Leo".split(" ");
const OWN = ["Sam", "Ann", "Kim", "Del"];

// ---- the rooms, and the phones that are only code: a process of its own, since its clock is ours ----

function side() {
  const { stage } = require("./lobby-stage");
  const replay = require("./espn-replay");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
  const { Together } = jiti("../../src/play/room/together.ts");
  const { RoomLink } = jiti("../../src/play/room/link.ts");
  const { PAGE } = jiti("../../rooms/src/protocol.ts");
  const { sportOf } = jiti("../../src/play/sports.ts");
  const { clockAt } = jiti("../../src/play/times.ts");
  const { factsOf, inputOf } = jiti("../../src/play/facts.ts");
  const { askedAt, questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
  const { standingOf } = jiti("../../src/lib/sports/call-view.ts");
  const { quickOf } = jiti("../../src/lib/sports/quick.ts");
  const { changesAt, tooLate } = jiti("../../src/lib/sports/call-fair.ts");
  const { chipsOf, pileOf, START, winOf } = jiti("../../src/lib/sports/call-points.ts");
  const sport = sportOf(LEAGUE);
  const real = { now: Date.now };

  let c, o, on, facts, code = null;
  const [all, brains, log, wrong, wires] = [[], [], [], [], new Map()];
  let asked = 0;
  let over = false;
  const seen = new Map();
  const told = new Map();
  const counts = { early: 0, landed: 0, wants: 0, looks: 0 };
  const rng = ((x) => () => ((x = (x * 1664525 + 1013904223) >>> 0), x / 2 ** 32))(Number(arg("seed", "7")));
  const say = (x) => log.push(`${when()}  ${x}`);
  const bad = (what, more = "") => wrong.some((w) => w.startsWith(what)) || (wrong.push(`${what}${more ? `: ${more}` : ""}`), say(`WRONG ${what}: ${more}`));
  const when = () => {
    const p = facts?.plays.at(-1);
    return p ? `P${p.period} ${(clockAt(LEAGUE, p) ?? "").padStart(5)}` : "before  ";
  };
  let had = -1;
  const tape = TAPE ? tapeOf(TAPE) : null;
  const upTo = (t) => {
    if (tape) {
      const s = tape.at(t);
      if (s === had) return facts;
      had = s;
      over = s.header.competitions[0].status.type.state === "post";
      return factsOf(on.event, s, LEAGUE) ?? facts;
    }
    // (Read again only as there's a play more, or it's about to be over.)
    const n = o.facts.plays.filter((p) => Date.parse(p.at) <= t).length;
    if (over || (n === had && n < o.facts.plays.length)) return facts;
    had = n;
    const s = replay.asOf(o.summary, t, { sport });
    over = s.header.competitions[0].status.type.state === "post";
    return factsOf(on.event, s, LEAGUE) ?? { ...o.facts, plays: [] };
  };

  /** One that thinks for itself: the page's own code, over the same connection as the rest. */
  const think = (p, i) => {
    const l = {
      version: 0, way: "in", heard: c.now, no: null, now: () => {},
      time: (t = c.now) => t,
      send: (m) => (p.send(m), true),
      get s() { return p.s; },
      get host() { return !!p.s.me && p.s.me === p.s.meta?.host; },
      get open() { return !!p.s.meta?.public; },
    };
    l.leads = RoomLink.prototype.leads.bind(l);
    p.heard = (m) => (l.version++, (l.heard = Math.max(l.heard, m.now ?? 0)), m.no && (l.no = { ...m.no, at: c.now }));
    // The second's television is half a minute late; the third lets one in six go by.
    Object.assign(p, { brain: i, think: [2_500, 4_000, 9_000][i % 3], skip: [0, 0, 0.17][i % 3], behind: i % 3 === 1 ? 30 : 0, next: (6 + i * 5) * MIN });
    p.game = new Together({ facts, averages: o.averages, pool: null, link: l, mine: { answers: {}, told: [], behind: 0 }, mode: "live", now: c.now });
    if (p.behind) p.game.setBehind(p.behind, c.now);
    brains.push(p);
  };

  const begin = async (x) => {
    o = x;
    on = o.on;
    c = stage({ LOBBIES: "yes", HOLDS: "120", OPEN: "yes" }, { now: o.now });
    facts = { ...o.facts, plays: [] };
    const bots = Math.max(0, HERE - o.pages);
    for (let i = 0; i < Math.max(bots, LOBBY ? 0 : 1); i++) {
      const p = c.phone({ v: PAGE, name: NAMES[i % NAMES.length] + (i < NAMES.length ? "" : 1 + Math.floor(i / NAMES.length)), ip: `10.4.${i >> 6}.${(i % 64) + 1}` });
      if (!LOBBY && !code) code = (await c.ask("/open", { ip: p.ip, body: { game: on, key: p.key } })).code;
      p.id = LOBBY ? (await c.ask("/seat", { ip: p.ip, body: { game: on, key: p.key } })).id : code;
      if (!p.id) throw new Error("no seat");
      await p.back();
      // (A room of one's own with nobody else in it has its host, who only opened it.)
      if (i >= bots) continue;
      all.push(p);
      if (i < 3) think(p, i);
      else Object.assign(p, { wait: 2_000 + rng() * 18_000, skip: i % 7 === 6 ? 0.6 : 0.1, due: new Map() });
    }
    say(`${all.length} of them here${LOBBY ? ", a public room" : `, ${code}`}`);
    return { code };
  };

  const tick = () => {
    if (!o.live && c.now - asked >= 10_000) (asked = c.now), (facts = upTo(c.now - (tape ? 0 : LAG)));
    for (const p of brains) {
      const g = p.game;
      if (p.took !== facts) g.take(facts, { over, off: false, now: c.now }), (p.took = facts);
      if (facts.plays.length && !p.started) (p.started = true), p.send({ k: "start" });
      g.tick(c.now);
      const up = g.up;
      watch(p);
      // Whoever waits to see it run: a second after the play that changes it, whether or not anybody's phone has heard.
      const waits = p.brain === 2 && (tape || LAG > 12_000) && up?.phase === "ask";
      const run = waits ? changesAt(g.current.q, o.facts.plays) : null;
      if (waits ? run != null && c.now > run + 1_000 && p.answered !== up.key : up?.phase === "ask" && p.answered !== up.key && c.now - up.since > p.think) {
        p.answered = up.key;
        const q = g.current.q;
        const k = Object.keys(q.odds);
        if (run != null || rng() >= p.skip) {
          const bet = [20, 40, 10, 60][Math.floor(rng() * 4)];
          pileOf(bet, chipsOf(q.make)).forEach((x) => g.chip(x, c.now));
          g.choose(k[Math.floor(rng() * k.length)], c.now);
        }
      }
      // One of their own, every quarter of an hour or so.
      const a = c.now - o.first > p.next ? g.asking(c.now) : null;
      if (a && !a.shut && !a.mine && a.items.length) {
        const x = a.items[Math.floor(rng() * a.items.length)];
        g.want(x);
        counts.wants++;
        p.next = c.now - o.first + 15 * MIN;
        say(`    ${p.name} asks for: ${x.words}   (one of ${a.items.length}${a.next ? "; somebody's waiting" : ""})`);
        if (LOBBY) for (const y of a.items) named(y.words, "on the menu");
      }
      if (a?.shut && !p.said) (p.said = true), say(`    Ask is shut for ${p.name}: ${a.shut}`);
      hold(p);
    }
    for (const p of all) {
      if (!p.due) continue;
      for (const q of p.s.calls) {
        if (q.shut || q.said || p.due.has(q.id)) continue;
        p.due.set(q.id, rng() < p.skip ? Infinity : c.now + p.wait * (0.5 + rng()));
      }
      for (const [id, at] of p.due) if (at <= c.now) {
        p.due.set(id, Infinity);
        const q = p.s.calls.find((x) => x.id === id);
        const k = Object.keys(q?.body.odds ?? {});
        // (Never more than he has, nor what's riding on another already: the page sees to it.)
        p.riding ??= new Map();
        for (const x of p.riding.keys()) {
          const a = brains[0]?.game.saved.asked.find((y) => y.q.id === x);
          if (a?.told || (a && !a.mine && brains[0].game.standing(a, c.now).answer)) p.riding.delete(x);
        }
        const has = (brains[0]?.game.table(c.now).find((r) => r.who === p.s.me)?.bank ?? 0) - [...p.riding.values()].reduce((a, b) => a + b, 0);
        const bets = [20, 40, 20, 100, 5].filter((b) => b <= has);
        if (!k.length || !bets.length) continue;
        const bet = bets[Math.floor(rng() * bets.length)];
        p.riding.set(id, bet);
        p.send({ k: "a", q: id, a: k[Math.floor(rng() * k.length)], b: bet, at: c.now });
      }
    }
    const first = brains.find((p) => !p.behind);
    for (const q of first?.s.calls ?? all[0]?.s.calls ?? []) {
      if (!seen.has(q.id)) {
        seen.set(q.id, { t: c.now });
        const by = q.by ? `   (asked for by ${q.by.n ?? q.by.who?.length ?? "somebody"}${q.by.n ? "" : ""})` : q.first ? "   (the first)" : "";
        say(`Q ${q.body.text}   ${Object.entries(q.body.odds).map(([k, v]) => `${wordOf(q.body, k)} ${v}%`).join(" · ")}${by}`);
        if (LOBBY) named([q.body.text, ...Object.keys(q.body.odds).map((k) => wordOf(q.body, k))].join(" "), "in a question");
      }
      const at = first?.game.calls(c.now).find((x) => x.id === q.id || x.at === q.body.at);
      if (first && !told.has(q.id) && (q.off || at?.off || at?.right)) {
        told.set(q.id, c.now);
        say(`  = ${q.body.text}   ${q.off ? `off (${q.off})` : at.off ? "off, chips back" : wordOf(q.body, at.right[0])}`);
      }
    }
  };
  /** What's on one's screen, as it changes: a question's never taken down for a result, and everything he's in on is told him. */
  const watch = (p) => {
    const g = p.game;
    const key = g.up ? `${g.up.key}:${g.up.phase}` : "";
    if (key === p.was) return;
    const [id, phase] = (p.was ?? "").split(":");
    p.was = key;
    if (g.up?.phase !== "result") return;
    if (["ask", "mine"].includes(phase) && id !== g.up.key) bad("a result came up over a question", `${g.current?.q.text}, on ${p.name}'s`);
    const last = p.s.calls.findLast((x) => p.game.shown(x.t, c.now));
    for (const k of [g.up.key, ...(g.up.also ?? [])]) {
      const a = g.saved.asked.find((x) => x.q.id === k);
      const at = a && standingOf(a.q.make, g.plays, g.ended).at;
      (p.results ??= []).push({ id: k, late: at ? Math.round((c.now - at) / 1000) : null });
      if (p === brains[0] && at && c.now - at > 60_000) say(`      told ${Math.round((c.now - at) / 1000)} s after the play${last && last.id !== k ? `, with "${last.body.text}" asked since` : ""}: ${a.q.text}`);
    }
  };
  const labels = new Map();
  const wordOf = (b, k) => {
    const q = quickOf(b.make?.part?.asks);
    if (!labels.has(b.id)) labels.set(b.id, q ? q.sport.says(q.a, b.make.ofName ?? "", [], o.facts.sides).answers : []);
    return labels.get(b.id).find((x) => x.value === k)?.label ?? k;
  };
  const named = (words, where) => {
    const who = all.map((p) => p.name).find((n) => new RegExp(`\\b${n}\\b`).test(words) && !Object.values(o.facts.people).some((m) => m.name?.includes(n)));
    if (who) bad(`nobody's named ${where} in a public room`, `${who}, "${words}"`);
  };
  /** Nothing on a phone that's behind is from its own future: a play, a question, anybody's answer, what came of one. */
  const hold = (p) => {
    if (!p.behind) return;
    counts.looks++;
    const late = p.behind * 1000;
    const g = p.game;
    // (By when it was run: with ESPN later than his television is, it's on both at once.)
    const t = Date.parse(g.plays.at(-1)?.at ?? "");
    if (c.now - t < late - STEP - 200) counts.early++, bad("a phone that's behind has a play early", `${g.plays.at(-1).text}, ${Math.round((c.now - t) / 1000)} s after it was run`);
    // What's been on his screen stays on it, till ESPN itself takes it out.
    const [told, now] = [new Set(g.facts.plays.map((x) => x.id)), new Set(g.plays.map((x) => x.id))];
    for (const x of p.had ?? []) if (told.has(x) && !now.has(x)) counts.early++, bad("a phone that's behind loses a play it had", g.facts.plays.find((y) => y.id === x).text);
    p.had = now;
    if (g.current && askedAt(g.current.q, g.plays) == null) counts.early++, bad("a phone that's behind is asked before it's seen the break", g.current.q.text);
    if (g.up?.phase === "mine") for (const x of g.landed(c.now)) {
      counts.landed++;
      const call = p.s.calls.find((y) => y.id === g.current.q.id);
      if (call && c.now < call.t + late) counts.early++, bad("a phone that's behind has somebody's answer early", g.current.q.text);
    }
    if (g.up?.phase === "result" && !p.s.calls.find((x) => x.id === g.current.q.id)?.off) {
      // (Called off, or come out: by a play that's on his own screen.)
      const st = g.standing(g.current, c.now);
      if (!st.answer || (st.at ?? 0) > t) counts.early++, bad("a result before its play", g.current.q.text);
    }
  };

  /** The night as it ended, held against the whole game's plays, worked out here apart from the page. */
  const end = () => {
    const whole = o.live ? facts : o.facts;
    const first = brains.find((p) => !p.behind);
    const calls = first ? first.s.calls : [];
    const list = questionsOf(inputOf(whole, whole.plays, o.averages, []));
    let [own, theirs, off, last] = [0, 0, 0, -Infinity];
    for (const q of calls) {
      const mine = list.find((x) => x.id === q.id || x.text === q.body.text);
      if (q.by) theirs++;
      else if (mine) own++;
      else if (!q.first) say(`    (ours, and not on the list the whole game makes: "${q.body.text}")`), (own += 1);
      const st = standingOf(q.body.make, whole.plays, over);
      if (q.off || st.answer === "off") off++;
      if (over && !st.answer && !q.off) bad("a question nobody ever settles", q.body.text);
      // (By the game's moments it's three minutes; by when they were sent, a few seconds either way. And between breaks: a room that starts with the game has its opening one then, however soon the first stop comes.)
      if (q.t - last < 3 * MIN - 15_000 && !q.first) bad("two questions in three minutes", `${q.body.text}, ${Math.round((q.t - last) / 1000)} s after the last`);
      if (!q.first) last = q.t;
    }
    // The points: everybody's answers on what the plays say.
    const nameOf = (id) => first?.s.who.find((w) => w.id === id)?.name ?? id;
    const [sum, after] = [{}, []];
    for (const q of calls) {
      const st = standingOf(q.body.make, whole.plays, over);
      const run = changesAt({ id: q.id, at: q.body.at, make: q.body.make, until: q.body.until || Infinity, opened: q.t }, whole.plays);
      for (const a of q.said ?? []) {
        sum[a.who] ??= START;
        if (q.off || !st.answer || st.answer === "off") continue;
        // What he'd said by the time it was run: the last of it, or nothing.
        const x = !tooLate(a.t, a.b, run) ? a : ((w) => w && { answer: w[0], bet: w[1] })((a.was ?? []).findLast((w) => !tooLate(w[2], a.b, run)));
        if (!x) after.push({ q, who: a.who });
        else sum[a.who] += st.answer === x.answer ? winOf(x.bet, q.body.odds[x.answer]) : -x.bet;
      }
    }
    // Given once it had been run: said so on his own phone, and in nobody's points.
    for (const q of new Set(after.map((x) => x.q))) ((n) => n && say(`    ${n} more answered "${q.body.text}" after the play`))(after.filter((x) => x.q === q && !brains.some((p) => p.s.me === x.who)).length);
    for (const { q, who } of after) {
      const p = brains.find((x) => x.s.me === who);
      const a = p?.game.saved.asked.find((x) => x.q.id === q.id);
      if (!p) continue;
      say(`    ${nameOf(who)} answered "${q.body.text}" after the play${a?.late ? ": given back, and told so" : ": NOT given back"}`);
      if (!a?.late) bad("an answer given after the play counts", `${p.name}, ${q.body.text}`);
    }
    // Everything somebody was in on was said, one time.
    for (const p of brains) {
      const mine = p.game.saved.asked.filter((a) => a.mine && a.told);
      const n = (id) => (p.results ?? []).filter((x) => x.id === id).length;
      for (const a of mine) if (n(a.q.id) !== 1) bad(n(a.q.id) ? "a result's told twice" : "a result nobody's shown", `${a.q.text}, ${p.name}`);
    }
    const tableOf = (p) => p.game.table(c.now).map((r) => [r.you ? p.name : r.name, r.bank, r.place]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const table = first ? tableOf(first) : [];
    for (const p of brains) if (p !== first && JSON.stringify(tableOf(p)) !== JSON.stringify(table)) bad("two phones have different tables", `${p.name}: ${JSON.stringify(tableOf(p).filter((r, i) => JSON.stringify(r) !== JSON.stringify(table[i])).slice(0, 4))} and ${first.name}: ${JSON.stringify(table.filter((r, i) => JSON.stringify(r) !== JSON.stringify(tableOf(p)[i])).slice(0, 4))}`);
    // (What's late, or taken back, is the page's own to judge: whoever had one is left to the tables.)
    const lates = new Set((first?.game.lates(c.now) ?? []).map((x) => x.who));
    for (const [id, n] of Object.entries(sum)) {
      const r = table.find((x) => x[0] === nameOf(id));
      // (Stopped partway by --to, the plays are the whole game's, and say more than anybody's been told.)
      if (r && r[1] !== n && (o.live || over)) bad("points that aren't the sum of what was said", `${nameOf(id)} has ${r[1]}, and the plays say ${n}`);
    }
    if (over && first && !first.game.ended) bad("it never ends", when());
    return { calls: calls.map((q) => ({ id: q.id, text: q.body.text, t: q.t, off: !!q.off, by: !!q.by })), own, theirs, off, list: list.length, table, counts, log, wrong, lates: lates.size, over, here: first?.s.who.filter((w) => !w.out).length ?? 0 };
  };

  const DO = {
    begin,
    on: async ({ ms }) => {
      await c.on(ms);
      tick();
      await c.on(0);
      return { over, plays: facts.plays.length, when: when(), log: log.splice(0), done: !!brains.length && brains.every((p) => p.game.finished) };
    },
    page: async ({ summary, state }) => ((facts = factsOf(on.event, summary, LEAGUE) ?? facts), (over = state === "post"), {}),
    end: async () => end(),
    fetch: async ({ at, body, ip }) => ((r) => r.text().then((text) => ({ status: r.status, text })))(await c.fetch(at, { ip, ...(body != null && { body }) })),
    wire: async ({ n, at, ip }) => {
      const w = { ws: null, held: [] };
      wires.set(n, w);
      const ws = await c.wire(at, { ip });
      if (typeof ws === "number") return void process.send({ shut: n, code: ws });
      ws.on.message = (t) => process.send({ hear: n, t: String(t) });
      ws.on.close = (x) => process.send({ shut: n, code: x });
      w.ws = ws;
      for (const t of w.held) ws.send(t);
    },
    say: async ({ n, t }) => ((w) => (w?.ws ? w.ws.send(t) : w?.held.push(t)))(wires.get(n)),
    close: async ({ n }) => wires.get(n)?.ws?.close(1001),
  };
  // One thing at a time, in the order it was said.
  let line = Promise.resolve();
  process.on("message", (m) => {
    line = line.then(async () => {
      try {
        const r = await DO[m.k](m);
        if (m.id) process.send({ id: m.id, r: r ?? {} });
      } catch (e) {
        process.send({ id: m.id, error: String(e.stack ?? e) });
      }
    });
  });
  void real;
}

// ---- the game, and the pages ----

async function main() {
  const { stage, recorded, teamPage, jiti } = require("./play-stage");
  const { factsOf } = jiti("../../src/play/facts.ts");
  const { averages: ofTeams, averagesOf, liveFetch, scoreboard, summary } = jiti("../../src/play/espn.ts");
  const event = arg("event", { "hockey/nhl": "401803462", "basketball/nba": "401810157" }[LEAGUE]);
  const SHOTS = arg("shots", null);
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const LOG = arg("log", null);
  const out = LOG ? fs.createWriteStream(LOG) : null;
  const print = (x) => (out ? out.write(`${x}\n`) : console.log(x));
  const wrong = [];
  const bad = (what) => wrong.includes(what) || (wrong.push(what), print(`WRONG  ${what}`));

  const other = fork(__filename, [...args, "--side"], { stdio: "inherit" });
  const waiting = new Map();
  const wires = new Map();
  let ids = 0;
  const ask = (k, m = {}) => new Promise((res, rej) => (waiting.set(++ids, [res, rej]), other.send({ ...m, k, id: ids })));
  other.on("message", (m) => {
    if (m.hear) return void wires.get(m.hear)?.send(m.t);
    if (m.shut) return void wires.get(m.shut)?.close({ code: m.code >= 1000 && m.code !== 1006 ? m.code : 4000 }).catch(() => {});
    const w = waiting.get(m.id);
    waiting.delete(m.id);
    if (m.error) w ? w[1](new Error(m.error)) : bad(m.error);
    else w?.[0](m.r);
  });
  other.on("exit", () => waiting.forEach(([, rej]) => rej(new Error("the rooms have gone"))));

  const live = has("now");
  const tape = TAPE ? tapeOf(TAPE) : null;
  const g = tape ? { event, league: LEAGUE, summary: tape.last(), tape: tape.at } : live ? { event, league: LEAGUE, summary: await summary(event, undefined, LEAGUE) } : recorded(event, LEAGUE);
  const facts = factsOf(event, g.summary, LEAGUE);
  const sides = facts.sides;
  const year = g.summary.header?.season?.year ?? null;
  const averages = live ? (await ofTeams(sides, year, null, LEAGUE)).players : sides.flatMap((x) => averagesOf(teamPage(x.id, [g], LEAGUE), x.id, null, LEAGUE));
  const comp = g.summary.header.competitions[0];
  const first = live ? Date.parse(facts.plays[0]?.at ?? comp.date) : Date.parse(facts.plays[0].at);
  const now0 = live ? Date.now() : tape ? tape.from + 1_000 : first + Number(arg("from", "-3")) * MIN;
  const on = { event, league: LEAGUE, mode: "live", starts: first, teams: [...comp.competitors].sort((a) => (a.homeAway === "away" ? -1 : 1)).map((x) => [x.team.name ?? x.team.displayName.split(" ").pop(), x.team.color ?? ""]) };
  const { code } = await ask("begin", { on, now: now0, first, live, averages, facts, summary: live ? null : g.summary, pages: PAGES.length });
  print(`${on.teams.map((t) => t[0]).join(" at ")}, ${HERE} in ${LOBBY ? "a public room" : "a room of somebody's"}${PAGES.length ? `, ${PAGES.length} of them on the page at ${PAGES.join(" and ")}` : ""}; ${averages.length} players with a season`);

  // ---- the pages ----
  const port = arg("port", "8799");
  const pages = [];
  let site = null;
  if (PAGES.length) {
    const { serve } = require("../play/serve");
    site = await serve({ port: 0, dir: path.resolve(ROOT, arg("dir", ".play")), rooms: true });
    for (const [i, width] of PAGES.entries()) {
      const ip = `10.9.${i}.1`;
      const s = await stage({
        games: [{ ...g, state: "live", from: now0 - (tape ? 0 : LAG > 12_000 ? LAG : 0) }], now: now0, width, height: { 412: 760, 390: 844, 360: 640 }[width] ?? 800, url: new URL(site.url).origin, hash: LOBBY ? `/play#join-${event}` : `/${code.toLowerCase()}`,
        before: async (_, context) => {
          await context.addInitScript((n) => localStorage.getItem("gys-play:me") ?? localStorage.setItem("gys-play:me", JSON.stringify({ face: "", colour: "#5089c9", name: n })), OWN[i]);
          await context.route((u) => u.port === port, async (route) => {
            const u = new URL(route.request().url());
            const r = await ask("fetch", { at: u.pathname + u.search, body: route.request().postData(), ip });
            await route.fulfill({ status: r.status, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: r.text });
          });
          await context.routeWebSocket((u) => u.port === port, (ws) => {
            const n = ++ids;
            wires.set(n, ws);
            other.send({ k: "wire", n, at: new URL(ws.url()).pathname, ip });
            // ("?" is Cloudflare's to answer, with the room asleep.)
            ws.onMessage((t) => (t === "?" ? ws.send("!") : other.send({ k: "say", n, t: String(t) })));
            ws.onClose(() => other.send({ k: "close", n }));
          });
        },
      });
      // What it's asked for and hasn't had: the clock waits for that (a second here is a hundredth of one, and a page gives ESPN up after eight).
      const open = new Set();
      s.page.on("request", (r) => /^https?:/.test(r.url()) && open.add(r));
      for (const k of ["requestfinished", "requestfailed"]) s.page.on(k, (r) => open.delete(r));
      const had = async () => { for (let k = 0; k < 400 && open.size; k++) await new Promise((r) => setTimeout(r, 5)); };
      pages.push({ ...s, had, width, name: OWN[i], behind: BEHIND[i] ?? 0, shown: new Map(), came: new Set(), at: "", asks: 0, next: 12 * MIN + i * 9 * MIN });
    }
  }
  const tap = (p, sel, n = 0) => p.locator(sel).nth(n).evaluate((e) => e.click(), null, { timeout: 1_000 }).then(() => true, () => false);
  const { cut } = require("./cut-words");
  const names = [...NAMES, ...OWN];
  /** A page as it stands: what it's asked, what's come of it, and that nothing on it is early, cut, or anybody's name. */
  const look = async (s, clock) => {
    const p = s.page;
    const x = await p.evaluate(() => {
      const d = (e) => (e ? { ...e.dataset } : null);
      return {
        in: !!document.querySelector("[data-watch-along]"), lobby: !!document.querySelector("[data-lobby],[data-open-lobby]"), end: !!document.querySelector("[data-end]"), join: !!document.querySelector('[data-bar="join"]:not([disabled])'),
        play: document.querySelector("[data-play]")?.dataset.play ?? null, ask: d(document.querySelector("[data-ask]")), came: d(document.querySelector("[data-came]")), cameSays: document.querySelector("[data-came]")?.innerText ?? null,
        rows: [...document.querySelectorAll("[data-play-line]")].map((e) => e.dataset.playLine), score: document.querySelector("[data-score]")?.dataset.score ?? null, bank: document.querySelector("[data-bank]")?.dataset.bank ?? null,
        tv: !!document.querySelector('[data-btn="tv-level"]'), tells: document.querySelector("[data-tv]")?.innerText ?? null, words: [...document.querySelectorAll("dialog[open],[data-ask],[data-clock],[data-ask-said]")].map((e) => e.innerText).join(" "),
      };
    });
    if (!x.in) {
      if (x.join && !s.joined) s.joined = await tap(p, '[data-bar="join"]');
      return x;
    }
    s.in = true;
    // (Said once it's been tapped: on a slow PC a tap can miss, and the page is right to show what it does to somebody who's never told it they're behind.)
    if (s.told && s.behind && x.tells && !/behind/.test(x.tells)) bad(`${s.name} said it's on an app, and the page still says "${x.tells}"`);
    if (x.tv && !s.told) {
      s.told = await tap(p, s.behind ? '[data-btn="tv-behind"]' : '[data-btn="tv-level"]');
      if (s.told && s.behind) await p.keyboard.press("Escape");
      if (s.behind) return x;
    }
    // (Nor is she held to her television till she's said.)
    if (s.behind && !s.told) return x;
    const t = clock - s.behind * 1000;
    const may = new Set(facts.plays.filter((q) => Date.parse(q.at) <= t).map((q) => q.id));
    for (const id of x.rows) if (!may.has(id)) bad(`${s.name}'s page, ${s.behind} s behind, has a play early: ${facts.plays.find((q) => q.id === id)?.text}`);
    if (x.score) {
      // (A page asks every five seconds, and a free throw can have four more lines after it by then.)
      const run = facts.plays.filter((q) => Date.parse(q.at) <= t);
      const was = run.slice(Math.min(-4, -1 - run.filter((q) => Date.parse(q.at) > t - 8_000).length));
      const scores = new Set(was.map((q) => sides.map((z) => q.score[z.id] ?? 0).join("-")));
      if (was.length && !scores.has(x.score)) bad(`${s.name}'s page, ${s.behind} s behind, has ${x.score} and not ${[...scores].join(" or ")}`);
    }
    const at = `${x.play}:${x.ask?.ask ?? x.came?.cameOf ?? ""}`;
    if (at !== s.at) {
      s.at = at;
      s.since = clock;
      if (x.ask?.ask && !s.shown.has(x.ask.ask)) s.shown.set(x.ask.ask, clock);
      if (x.came?.cameOf) x.came.cameOf.split(" ").forEach((id) => s.came.add(id));
      s.look = x.play !== "watch";
    }
    // Drawn, and looked at, a second after it's come.
    if (s.look && clock - s.since >= 1_000) {
      s.look = false;
      await s.draw(SHOTS ? 450 : 120);
      for (const w of await cut(p)) bad(`${s.width}: ${w}, with ${x.ask ? `"${await p.locator("[data-ask] b").first().innerText().catch(() => "")}"` : (x.cameSays ?? "").replace(/\s+/g, " ").slice(0, 80)}`);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${s.width}-${String(s.shown.size).padStart(2, "0")}-${x.play}.jpg`), type: "jpeg", quality: 82 });
    }
    if (LOBBY) for (const n of names) if (new RegExp(`\\b${n}\\b`).test(x.words) && !Object.values(facts.people).some((m) => m.name?.includes(n)) && n !== s.name) bad(`${s.width}: ${n} is named in a public room: "${x.words.replace(/\s+/g, " ").slice(0, 120)}"`);
    if (x.play === "ask" && s.answered !== x.ask.ask && clock - s.since >= 4_000) {
      s.answered = x.ask.ask;
      s.asks++;
      // One in five goes by.
      if (s.asks % 5) await tap(p, "[data-mid-answer]", s.asks % 2);
    }
    // One of their own, from the menu, a few times a night.
    if (x.play === "watch" && clock - first > s.next && (await p.locator("[data-ask-open]").count())) {
      s.next = clock - first + 30 * MIN;
      const way = await p.locator("[data-ask-open]").getAttribute("data-ask-open");
      await tap(p, "[data-ask-open]");
      await s.draw(500);
      for (const w of await cut(p)) bad(`${s.width}: ${w}, with Ask open`);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${s.width}-${String(s.shown.size).padStart(2, "0")}-menu-${way}.jpg`), type: "jpeg", quality: 82 });
      const n = await p.locator("[data-ask-one]").count();
      if (way === "on" && !n) bad(`${s.width}: nothing on Ask's menu`);
      if (way === "on" && n && (await tap(p, "[data-ask-one]", (s.asks * 3) % n))) (s.wanted = (s.wanted ?? 0) + 1), print(`      ${s.name} asks for one of ${n}, on the page`);
      else await p.keyboard.press("Escape");
    }
    return x;
  };

  // ---- the night ----
  const began = Date.now();
  let clock = now0;
  let quiet = 0;
  const till = Number(arg("to", "0")) * MIN;
  const tell = (r) => r.log.forEach((x) => print(x));
  if (live) {
    const until = Date.now() + Number(arg("minutes", "200")) * MIN;
    let state = comp.status.type.state;
    let last = g.summary;
    const f = liveFetch(event, (body) => ((last = body), (state = body.header.competitions[0].status.type.state)), () => {}, LEAGUE);
    let [at, said, misses, sent] = [0, 0, 0, null];
    for (let r = {}; Date.now() < until && !r.done; ) {
      if (Date.now() - at >= 10_000) {
        at = Date.now();
        await f.fetch().then(() => (misses = 0), (e) => (misses++, misses % 6 === 1 && print(`  (ESPN didn't answer: ${String(e).slice(0, 100)})`)));
        if (last !== sent) await ask("page", { summary: last, state }), (sent = last);
      }
      await new Promise((ok) => setTimeout(ok, STEP));
      const t = Date.now();
      tell((r = await ask("on", { ms: t - clock })));
      clock = t;
      if (t - said > 10 * MIN) (said = t), print(`  ... ${new Date(t).toTimeString().slice(0, 5)}, ${r.when}, ${r.plays} plays`);
    }
    if (arg("save", "")) fs.writeFileSync(arg("save", ""), JSON.stringify(last));
  } else {
    for (;;) {
      clock += STEP;
      const r = await ask("on", { ms: STEP });
      tell(r);
      await Promise.all(pages.map((s) => s.run(STEP, { step: STEP }).then(s.had)));
      const xs = await Promise.all(pages.map((s) => look(s, clock)));
      if (pages.length && !pages.every((s) => s.said) && xs.every((x) => x.in)) pages.forEach((s) => (s.said = true)), print(`  (every page is on, ${r.when})`);
      if (till && clock - first > till) break;
      if (tape && clock > tape.to + 2 * MIN) break;
      // Over on every phone, and then a minute of what comes after.
      if (r.done && ++quiet * STEP >= MIN + 1000 * Math.max(0, ...BEHIND)) break;
      if (clock - first > 6 * 60 * MIN) {
        bad("it never ended");
        break;
      }
    }
  }
  const e = await ask("end");
  tell(e);
  e.wrong.forEach((w) => wrong.push(w));
  for (const s of pages) {
    if (s.behind && !s.told) bad(`${s.name} was never asked how they're watching`);
    const missed = e.calls.filter((q) => !q.off && !s.shown.has(q.id));
    if (!s.in) bad(`${s.name}'s page, ${s.width}, never got into the game: "${(await s.page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 120)}", and last asked for ${s.asked.slice(-3).map((a) => a.host + a.path).join(" ")}`);
    else if (missed.length) bad(`${s.name}'s page, ${s.width}, ${s.behind} s behind, was never asked: ${missed.map((q) => q.text).join(" / ")}`);
    const bank = await s.page.evaluate(() => document.querySelector("[data-bank]")?.dataset.bank ?? null);
    const row = e.table.find((r) => r[0] === s.name);
    if (bank != null && row && Number(bank) !== row[1]) bad(`${s.name}'s page says ${bank}, and the rest have ${row[1]}`);
    const errors = s.errors.filter((x) => !/ERR_FAILED|nowhere|\/api\/party\/|status of 4\d\d/.test(x));
    if (errors.length) bad(`${s.width} threw: ${errors.slice(0, 3).join(" | ").slice(0, 400)}`);
    if (SHOTS) await s.draw(900), await s.page.screenshot({ path: path.join(SHOTS, `${s.width}-99-end.jpg`), type: "jpeg", quality: 82 });
    print(`  ${s.name}, ${s.width}, ${s.behind} s behind: asked ${s.shown.size}, told of ${s.came.size}, ${s.wanted ?? 0} asked for on the page, ${bank ?? row?.[1]} points`);
    await s.close();
  }
  await site?.close();
  other.disconnect();
  const top = [...e.table].sort((a, b) => b[1] - a[1]).slice(0, 6).map((r) => `${r[0]} ${r[1]}`).join(", ");
  print(`${e.calls.length} questions (${e.own} ours, ${e.theirs} asked for, of ${e.counts.wants} that were; the game's own list has ${e.list}), ${e.off} given back; ${e.here} here at the end; ${e.counts.looks} looks at a phone half a minute behind, ${e.counts.landed} answers landing on it`);
  print(`${top}${e.lates ? `; ${e.lates} had one that came too late` : ""}`);
  print(`${((Date.now() - began) / 1000).toFixed(0)} s. ${wrong.length ? `${wrong.length} WRONG` : e.over || till ? "all right" : "not over yet, and nothing wrong"}`);
  if (out) console.log(`${LEAGUE} ${event}, ${HERE}${LOBBY ? " in public" : ""}: ${e.calls.length} questions, ${e.theirs} asked for, ${wrong.length ? `${wrong.length} WRONG: ${wrong.slice(0, 6).join(" / ")}` : "all right"}`);
  out?.end();
  process.exitCode = wrong.length ? 1 : 0;
}

if (has("side")) side();
else
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
