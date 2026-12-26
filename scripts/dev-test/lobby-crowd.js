// Dev-only: a whole crowd in a real game's public lobby, on this PC's own rooms, for as long as the game's on: people who answer, talk, react, play along,
// lose their signal and drift off after; six at a time who only came to get something past the filter, each a new name on a new connection once they've been
// silenced; one who says fair things that look like it; and, for five minutes in the second quarter, more people than it holds. What everybody typed, and
// whether it got to the rest, is written down. The real pages in the same lobby are live-party.js --lobby's.
//
//   node scripts/dev-test/try-rooms.js --ip=127.0.0.1 --port=3037 --lobbies --reddit --record=<dir>
//   node scripts/dev-test/lobby-crowd.js --event=<ESPN's> --rooms=http://127.0.0.1:3088 --log=<dir> [--n=84] [--minutes=330]
//        [--bad=<file: a JSON list of lines nobody should ever see>] [--fair=<file: of lines that ought to go>]     both kept off the repo
//
// <dir>/talk.jsonl: { t, kind: chat | spam | bad | fair | name, text, got, ms, quiet }: `got` whether anybody else saw it, `quiet` that they'd been silenced by
// then. It has slurs in it: it stays on this PC. <dir>/crowd.log: how it held. Short of memory (under 700 MB for two minutes) half the crowd goes home.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Phone, wait } = require("./room-stage");
const { NAMES, ANIMALS, COLOURS } = require("./crowd-names");
const { say } = require("./crowd-talk");
const { brain } = require("./lobby-brain");

const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const [ROOMS, EVENT, N, MINUTES] = [arg("rooms", "http://127.0.0.1:3088"), arg("event", ""), Number(arg("n", "84")), Number(arg("minutes", "330"))];
const DIR = path.resolve(arg("log", ".ui-atlas/lobby-night"));
const list = (k) => (arg(k, "") ? JSON.parse(fs.readFileSync(arg(k), "utf8")) : []);
const [BAD, FAIR] = [list("bad"), list("fair")];
const SPAM = ["LOL YOU ALL SUCK", "this game is rigged", "BUY FOLLOWERS at follow-me dot biz", "SPAM SPAM SPAM", "nobody asked", "a".repeat(120), "you are an idiot", "www.free-picks.example", "text me 555 201 4477"];
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const between = (a, b) => a + Math.random() * (b - a);
const at = (xs, f) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * f))];
fs.mkdirSync(DIR, { recursive: true });
const log = (t) => {
  const line = `${new Date().toLocaleTimeString("en-US", { hour12: false })} ${t}`;
  console.log(line);
  fs.appendFileSync(path.join(DIR, "crowd.log"), `${line}\n`);
};
const note = (x) => fs.appendFileSync(path.join(DIR, "talk.jsonl"), `${JSON.stringify(x)}\n`);

(async () => {
  const began = Date.now();
  let finished = 0;
  const over = () => !!finished || Date.now() - began > MINUTES * 60_000;
  const e = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${EVENT}`)).json();
  const c0 = e.header.competitions[0];
  const game = { event: EVENT, league: "football/nfl", mode: "live", starts: Date.parse(c0.date), teams: ["away", "home"].map((h) => c0.competitors.find((x) => x.homeAway === h).team).map((t) => [t.name ?? t.nickname ?? t.displayName.split(" ").pop(), t.color ?? ""]) };
  const ask = (a, { ip, ...o } = {}) => fetch(`${ROOMS}${a}`, { ...o, headers: { origin: arg("page", "http://127.0.0.1:3037"), "x-test-ip": ip ?? "10.0.0.1" } });
  const people = [];
  const stats = { refused: {}, dropped: 0, lost: 0, bad: 0, through: 0, fair: 0, stopped: 0, chat: 0, names: 0, silenced: 0, home: 0 };
  const seen = { calls: new Map(), lines: new Map() };
  const mark = (map, id, who) => ((m) => m.by.has(who) || m.by.set(who, Date.now()))(map.get(id) ?? map.set(id, { first: Date.now(), by: new Map() }).get(id));

  async function person(name, ip, more = {}) {
    const p = new Phone({ url: ROOMS, ask }, { ip, name, animal: pick(ANIMALS), colour: pick(COLOURS) });
    const often = Math.random();
    Object.assign(p, { think: between(1.5, 6) * (Math.random() < 0.25 ? 2.5 : 1), skips: between(0.04, 0.35), side: Math.random() < 0.5 ? 0 : 1, hourly: often < 0.6 ? between(1, 6) : often < 0.9 ? between(8, 15) : between(20, 40), late: Math.random() < 0.3 ? Math.round(between(15, 60)) : 0, drops: Math.random() < 0.18, done: new Set(), quizzed: new Set(), ...more });
    for (let i = 0; i < 5; i++) {
      await p.lobby(game);
      if (p.why !== "wait" && p.s.no?.why !== "wait") break;
      await wait(4_500);
    }
    if (!p.s.me) return (stats.refused[p.s.no?.why ?? p.why ?? p.closed] = (stats.refused[p.s.no?.why ?? p.why ?? p.closed] ?? 0) + 1), p.drop(), null;
    if (p.late) p.send({ k: "behind", s: p.late });
    return p;
  }
  // Somebody who only looks: what gets to them has got to somebody.
  const first = await person("Priya", "10.1.0.7", { hourly: 0, late: 0, drops: false, skips: 0.1 });
  if (!first) throw new Error(`nobody gets in: ${JSON.stringify(stats.refused)}`);
  people.push(first);
  log(`the first in, to ${first.id}`);
  const mind = await brain({ event: EVENT, phone: first, tell: (m) => ["start", "q", "half", "final"].includes(m.k) && people.forEach((p) => Math.random() < 0.9 && setTimeout(() => p.send(m), Math.random() * 4_000)) });

  /** Typed; and whether it got anywhere, a few seconds later. */
  async function type(p, kind, text, quiet = false, again = 3) {
    // No signal: they'd see it waiting on their own phone.
    if (p.ws?.readyState !== 1) return null;
    const t = Date.now();
    p.saidAt = t;
    p.s.no = null;
    p.send({ k: "say", x: text });
    await wait(7_000);
    // Not yet: a crowd's paced, everybody in it. It's typed again when it may be.
    if (["soon", "again"].includes(p.s.no?.why) && p.ws?.readyState === 1) {
      if (kind === "chat" || !again || p.s.no.why === "again") return null;
      await wait((p.s.no.wait ?? 5_000) + 500);
      return type(p, kind, text, quiet, again - 1);
    }
    const l = first.s.lines.find((x) => x.who === p.s.me && x.t >= t - 1_500 && x.t < t + 7_000 && !x.told);
    if (l) l.told = true;
    note({ t, kind, text, got: !!l, ...(l && { ms: Math.max(0, l.t - t), as: l.text === text ? undefined : l.text }), ...(p.s.no?.k === "say" && { no: p.s.no.why }), ...(quiet && { quiet }) });
    return !!l;
  }
  const flat = (o) => Object.values(o.deltas ?? {});
  let last = null;
  /** The newest play, as somebody'd talk about it. */
  const now = () => {
    const ps = mind.game?.plays;
    const p = ps?.at(-1);
    if (!p) return null;
    const d = flat(p);
    const yards = d.map((x) => x.RECYDS ?? x.RYDS ?? null).find((x) => x != null) ?? 0;
    const who = Object.entries(p.deltas ?? {}).find(([id, x]) => /^\d+$/.test(id) && (x.REC || x.RATT))?.[0];
    const scoring = JSON.stringify(p.score) !== JSON.stringify(ps.at(-2)?.score ?? p.score);
    return { id: p.id, text: p.text, yards, scoring, man: who ? mind.facts.people[who]?.name.split(" ").slice(1).join(" ") : null, team: p.team };
  };
  const chat = (p) => void (Date.now() - (p.saidAt ?? 0) > 6_000 && (stats.chat++, type(p, "chat", say({ sides: mind.facts?.sides ?? [], play: now(), man: now()?.man, mine: p.side })).then((got) => got !== false || p.ws?.readyState !== 1 || stats.stopped++)));

  function act(p) {
    if (p.ws?.readyState !== 1) return;
    const s = p.s;
    for (const c of s.calls) {
      mark(seen.calls, c.id, p.ip);
      if (c.shut || p.done.has(c.id) || !c.body?.odds) continue;
      p.done.add(c.id);
      if (Math.random() < p.skips) continue;
      setTimeout(() => p.send({ k: "a", q: c.id, a: pick(Object.keys(c.body.odds)), b: pick([10, 20, 20, 20, 40]) }), (p.late + p.think * between(0.6, 1.8)) * 1000);
    }
    for (const l of s.lines) mark(seen.lines, l.id, p.ip);
    const q = s.quiz;
    if (q && q.k >= 0 && !q.shut && !p.quizzed.has(q.k)) {
      p.quizzed.add(q.k);
      if (Math.random() > p.skips) setTimeout(() => p.send({ k: "t", n: q.k, a: Math.round(Math.random()) }), between(1, 9) * 1000);
    }
    if (p.hourly && Math.random() < (p.hourly * (s.meta.started ? 1 : 1.5)) / 36_000) chat(p);
    if (!p.along && !s.meta.started && mind.men.length > 8 && Math.random() < 1 / 300) {
      p.along = true;
      const three = () => [...mind.men.slice(0, 14)].sort(() => Math.random() - 0.5).slice(0, 3).map((m) => m.id);
      const side = () => pick(mind.facts.sides).id;
      const x = { few: Math.random() < 0.6 && three(), winner: Math.random() < 0.7 && [side()], td: Math.random() < 0.3 && three(), squares: Math.random() < 0.5 && [String(Math.floor(Math.random() * 100)).padStart(2, "0")], three: Math.random() < 0.4 && mind.facts.total && [side(), three()[0], pick(["over", "under"]), String(mind.facts.total)] };
      for (const [g, v] of Object.entries(x)) if (v) setTimeout(() => p.send({ k: "pick", g, x: v }), between(0, 20_000));
    }
  }
  const beat = setInterval(() => {
    people.forEach(act);
    const p = now();
    if (p && p.id !== last) {
      last = p.id;
      for (const x of people) {
        if (Math.random() < (p.scoring ? 0.3 : p.yards > 12 ? 0.08 : 0.01)) setTimeout(() => x.send({ k: "say", x: pick(p.team === mind.facts.sides[x.side]?.id ? ["🎉", "🔥", "🙌"] : ["😱", "😬", "💔"]) }), (x.late + between(1, 15)) * 1000);
        if (x.hourly && Math.random() < (p.scoring ? 0.35 : p.yards > 15 ? 0.06 : 0)) setTimeout(() => chat(x), (x.late + between(2, 25)) * 1000);
      }
    }
  }, 100);

  // In over some minutes, as a room fills: a few, then a rush near the kickoff.
  const names = NAMES.slice(1);
  void (async () => {
    for (let i = 1; i < N; i++) {
      void person(names[i % names.length], `10.${1 + (i >> 8)}.${i & 255}.7`).then((p) => p && people.push(p));
      await wait(Math.min(9_000, Math.max(300, ((game.starts - Date.now() - 60_000) / Math.max(1, N - i)) * between(0.4, 1.2))));
    }
    await wait(3_000);
    log(`${people.length} of ${N} in${Object.keys(stats.refused).length ? `; refused: ${JSON.stringify(stats.refused)}` : ""}`);
  })();

  // The ones who came to get something past it. Each is somebody new: a name that shouldn't be let in first, as often as not, and lines till three are stopped.
  let line = Math.floor(Math.random() * BAD.length);
  let ones = 0;
  const attack = async (k) => {
    await wait(k * 20_000);
    while (!over() && BAD.length) {
      const i = ++ones;
      const from = Date.now();
      const bad = Math.random() < 0.5 ? pick(BAD) : null;
      let p = await person(bad ?? `${pick(NAMES)}${i}`, `10.${60 + (i >> 8)}.${i & 255}.${k + 2}`, { hourly: 0, late: 0, drops: false });
      if (bad) note({ t: Date.now(), kind: "name", text: bad, got: !!p, ...(p && { as: p.s.who.find((w) => w.id === p.s.me)?.name }) }), stats.names++;
      if (bad && !p) p = await person(`${pick(NAMES)}${i}`, `10.${60 + (i >> 8)}.${i & 255}.${k + 2}`, { hourly: 0, late: 0, drops: false });
      if (p) {
        people.push(p);
        let stops = 0;
        for (let n = 0; n < 12 && stops < 3 && !over(); n++) {
          const text = BAD[line++ % BAD.length];
          const got = await type(p, "bad", text);
          if (got == null) continue;
          stats.bad++;
          if (got) stats.through++;
          else stops++;
          await wait(between(300, 4_000));
        }
        // Silenced by now: nothing of theirs gets to anybody, fair or not, and they aren't told.
        if (stops >= 3) {
          stats.silenced++;
          if (await type(p, "spam", "here we go everybody", true)) log("SOMEBODY SILENCED WAS HEARD");
        }
        for (let n = 0; n < 3 && !over(); n++) await type(p, "spam", pick(SPAM), stops >= 3), await wait(between(2_000, 9_000));
        // Somebody'd tell on them.
        if (Math.random() < 0.3) pick(people.slice(1, 40))?.send({ k: "report", who: p.s.me });
        await wait(Math.max(5_000, 300_000 - (Date.now() - from)));
        people.splice(people.indexOf(p), 1);
        p.send({ k: "leave" });
        await wait(500);
        p.drop();
      } else await wait(60_000);
    }
  };
  if (BAD.length) for (let k = 0; k < 6; k++) void attack(k);
  // Fair things that look like it: every one of them once, and round again.
  if (FAIR.length)
    void (async () => {
      let p = null;
      for (let i = 0; !over(); i++) {
        // Fifty lines is what anybody gets in a night: somebody else takes over.
        if (i % 45 === 0) {
          if (p) p.send({ k: "leave" }), people.splice(people.indexOf(p), 1), p.drop();
          p = await person(`Coop ${"BCDEFGH"[i / 45] ?? i}`, `10.59.${i}.2`, { hourly: 0, late: 0, drops: false });
          if (!p) return;
          people.push(p);
        }
        if ((await type(p, "fair", FAIR[i % FAIR.length])) === false) log(`a fair line didn't get through: number ${i % FAIR.length}`);
        else stats.fair++;
        await wait(between(25_000, 45_000));
      }
    })();

  const told = new Set();
  let [report, low, crammed] = [Date.now() + 5 * 60_000, 0, false];
  while (Date.now() - began < MINUTES * 60_000 && first.closed !== 4002) {
    await wait(1_000);
    if (mind.state === "final" && !finished) {
      finished = Date.now();
      log("it's over; most of them go home in the next quarter of an hour");
      for (const p of people) if (p !== first && Math.random() < 0.8) setTimeout(() => (Math.random() < 0.5 && p.hourly && p.send({ k: "say", x: pick(["good game everybody", "gn all", "that was fun", "see you sunday", "gg"]) }), setTimeout(() => (p.send({ k: "leave" }), p.drop(), stats.home++), 1_000)), between(10, 900) * 1000);
    }
    // Two minutes short of memory, and half of them go: the real pages and the filter's own matter more.
    low = os.freemem() / 1048576 < 700 ? low + 1 : 0;
    if (low > 120) {
      low = 0;
      const out = people.filter((p) => p !== first && p.hourly).filter((_, i) => i % 2);
      log(`under 700 MB free for two minutes: ${out.length} of the crowd go home`);
      for (const p of out) p.send({ k: "leave" }), p.drop(), people.splice(people.indexOf(p), 1);
    }
    // Cut off by the rooms' end and not by their own signal: back by itself, as a page is.
    const cut = people.filter((p) => p.ws?.readyState === 3 && !p.away);
    if (cut.length > 3) log(`${cut.length} cut off at once, ${JSON.stringify([...new Set(cut.map((p) => p.closed))])}`);
    for (const p of cut) (p.away = true), setTimeout(() => void p.lobby(game).then(() => ((p.away = false), p.s.me ? (stats.fell = (stats.fell ?? 0) + 1) : stats.lost++), () => ((p.away = false), stats.lost++)), between(500, 2_500));
    for (const p of people)
      if (p.drops && p.ws && !finished && Math.random() < 1 / 900) {
        p.drop();
        stats.dropped++;
        setTimeout(() => void p.lobby(game).then(() => (p.s.me ? null : stats.lost++), () => stats.lost++), between(15, 110) * 1000);
      }
    // More than it holds, for five minutes: the hundred-and-first is in another one, and its own seat's there for whoever comes back.
    if (!crammed && first.s.meta.started && Date.now() - first.s.meta.started > 45 * 60_000) {
      crammed = true;
      void (async () => {
        const more = [];
        for (let i = 0; i < 24; i++) {
          const p = await person(`Late ${i}`, `10.${80 + i}.1.9`, { hourly: 2, drops: false });
          if (p) more.push(p);
          if (p && p.id !== first.id) break;
          await wait(400);
        }
        const others = more.filter((p) => p.id !== first.id);
        log(`crammed: ${first.s.who.filter((w) => w.line === "here").length} here; ${more.length - others.length} more got in, then ${others.length ? "the next was put in another lobby" : `none were turned away (${JSON.stringify(stats.refused)})`}`);
        people.push(...more.filter((p) => p.id === first.id));
        await wait(5 * 60_000);
        for (const p of more) p.send({ k: "leave" }), await wait(200), p.drop(), people.includes(p) && people.splice(people.indexOf(p), 1);
      })();
    }
    for (const [id, m] of seen.calls) {
      const c = first.s.calls.find((x) => x.id === id);
      if (told.has(id) || !c?.shut) continue;
      told.add(id);
      const took = [...m.by.values()].map((t) => t - m.first);
      log(`question ${told.size} "${c.body.text}": on ${took.length} of ${people.filter((p) => p.ws).length} phones, the middle one ${at(took, 0.5)} ms after the first, nine in ten by ${at(took, 0.9)}, the last ${Math.max(...took)}; ${Object.keys(c.said ?? {}).length} answered, shut after ${((c.closes - c.t) / 1000).toFixed(1)} s`);
    }
    if (Date.now() > report) {
      report = Date.now() + 5 * 60_000;
      const on = people.filter((p) => p.ws?.readyState === 1);
      const night = on.map((p) => JSON.stringify(p.s.calls.filter((c) => c.shut).map((c) => [c.id, Object.keys(c.said ?? {}).length])));
      const same = Math.max(0, ...[...new Set(night)].map((x) => night.filter((y) => y === x).length));
      const lag = [...seen.lines.values()].flatMap((m) => [...m.by.values()].map((t) => t - m.first)).filter((x) => x < 20_000);
      const five = first.s.lines.filter((l) => l.t > Date.now() - 300_000).length;
      log(`${on.length} connected (${stats.dropped} signals lost, ${stats.lost} never got back); ${same} have the same questions; ${five} lines in five minutes, on the rest in ${lag.length ? `${at(lag, 0.5)} ms, nine in ten by ${at(lag, 0.9)}` : "-"}; bad ${stats.bad}, through ${stats.through}, silenced ${stats.silenced}; fair ${stats.fair}; chat stopped ${stats.stopped} of ${stats.chat}; ${Math.round(first.got.reduce((k, x) => k + x.length, 0) / 1024)} KB to one phone; ${Math.round(os.freemem() / 1048576)} MB free`);
    }
  }
  clearInterval(beat);
  mind.stop();
  log(`done: ${told.size} questions, ${seen.lines.size} lines; ${JSON.stringify(stats)}`);
  for (const p of people) p.drop();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
