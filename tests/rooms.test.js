// What somebody could spoil in a friends' room, each really tried (docs/PLAN-guests.md, "At the door, and in a room": the names are that table's),
// against the room itself (rooms/src/room.ts) on a made-up clock. What's about the door, the network and a room that's been asleep is
// scripts/dev-test/check-rooms.js's; a night's questions and points, tests/rooms-night.test.js's.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { Room, MOST: ROOM } = jiti("../rooms/src/room.ts");
const { heightOf } = jiti("../rooms/src/piles.ts");
const { isPaletteColour } = jiti("../src/lib/people.ts");
const { nameOf, textOf, codeOk, codeFrom, alike, works } = jiti("../rooms/src/filter.ts");
const { ASK_MS, HALF, LETTERS, runOf } = jiti("../rooms/src/protocol.ts");
const { told } = jiti("../src/play/room/link.ts");

const MIN = 60_000;
/** How much longer a question's open than the twenty-five seconds it was when these were written. */
const MORE = ASK_MS.live - 25_000;
const NOTHING = { me: null, you: null, who: [], calls: [], lines: [], meta: null, on: {}, vote: null, quiz: null, asks: [], undo: null };
// Each at a break of its own, five minutes after the last.
const breaks = [];
const breakOf = (id) => (breaks.includes(id) ? breaks.indexOf(id) : breaks.push(id) - 1) * 300_000 + 1;
const body = (id, more = {}) => ({ id, kind: "drive", at: breakOf(id), until: 2, text: "Do the Broncos score on this drive?", odds: { yes: 40, no: 60 }, make: {}, team: null, people: [], ...more });

/** A room on a clock that's ours, and phones that only say what they're told to. Each has a connection of its own unless `ip` says. */
function room({ mode = "live", host = "Sam", ip = "home", holds } = {}) {
  const r = { now: 1_800_000_000_000, n: 0, ends: new Map() };
  const make = () => new Room({ send: (id, t) => r.ends.get(id)?.hear(t), close: (id, code) => r.ends.get(id)?.shut(code), random: Math.random });
  r.room = make();
  r.room.s = Room.fresh({ code: "KQRM", game: { event: "401873137", league: "football/nfl", mode, starts: r.now, teams: [["Broncos", ""], ["Raiders", ""]] }, key: "sam".padEnd(24, "x"), now: r.now, holds });
  // What's written down is what there is: a room that's slept is made again from its own notes and nothing else (rooms/src/worker.ts send).
  const kept = structuredClone(r.room.s);
  r.keep = () => {
    for (const p of r.room.dirty) kept[p] = structuredClone(r.room.s[p]);
    r.room.dirty.clear();
    assert.deepEqual(kept, r.room.s, "all of it's kept");
  };
  r.run = (ms = 0) => {
    for (const end = r.now + ms; ; ) {
      const next = r.room.nextAt();
      if (next > end) break;
      r.now = Math.max(r.now, next);
      r.room.tick(r.now);
      r.room.flush(r.now);
      r.keep();
      if (r.room.nextAt() <= r.now) break;
    }
    r.now = Math.max(r.now, r.now + 0);
    return r;
  };
  r.on = (ms) => {
    const end = r.now + ms;
    r.run(ms);
    r.now = end;
    r.room.tick(r.now);
    r.room.flush(r.now);
    r.keep();
  };
  r.phone = (name, o = {}) => {
    const p = { name, key: (o.key ?? `${name}${r.n}`).toLowerCase().padEnd(24, "x"), ip: o.ip ?? `ip${++r.n}`, s: NOTHING, got: [], no: null, closed: null };
    p.join = (more = {}) => {
      const id = (p.id = `c${++r.n}`);
      p.closed = null;
      r.ends.set(p.id, {
        hear: (t) => {
          p.got.push(t);
          const m = JSON.parse(t);
          if (m.no) p.no = m.no;
          p.s = m.you && m.you.at !== "in" ? { ...NOTHING, you: m.you } : told(p.s, m);
        },
        shut: (code) => (id === p.id && (p.closed = code), r.ends.delete(id), r.room.gone(id, r.now)),
      });
      r.room.connect({ id: p.id, ip: p.ip, who: null });
      p.send({ k: "join", key: p.key, name, face: "tv.egg.happy.smile", colour: "#5089c9", ...more });
      return p;
    };
    p.send = (m) => {
      p.no = null;
      r.room.message(p.id, typeof m === "string" ? m : JSON.stringify(m), r.now);
      r.room.flush(r.now);
      r.keep();
      return p;
    };
    p.drop = () => (r.ends.delete(p.id), r.room.gone(p.id, r.now), r.room.flush(r.now), r.keep(), p);
    Object.defineProperty(p, "me", { get: () => p.s.me });
    return p.join(o.join);
  };
  r.host = r.phone(host, { key: "sam", ip });
  r.start = () => {
    r.host.send({ k: "start" });
    r.on(4_000);
  };
  /** A question everybody can see. */
  r.ask = (id, a, b, more) => {
    a.send({ k: "q", body: body(id, more) });
    b.send({ k: "q", body: body(id, more) });
  };
  return r;
}
const names = "Priya Mo Dee Kit Jo Bea Al Noor Lena Omar Tess Ravi Coop Mina Dex Ivy Hank Zoe Gus Nia Leo Fern Abe Wren".split(" ");
const who = (p, name) => p.s.who.find((w) => w.name === name);
const here = (p) => p.s.who.filter((w) => !w.out && w.line === "here").length;

test("codes: four letters of eighteen, never three the same, nor any that spell something", () => {
  assert.equal(LETTERS.length, 18);
  assert.ok(!/[AEIOUYSV]/.test(LETTERS));
  let n = 0;
  for (const a of LETTERS) for (const b of LETTERS) for (const c of LETTERS) for (const d of LETTERS) n += Number(codeOk(a + b + c + d));
  assert.ok(n > 100_000, `${n} of them`);
  assert.equal(codeOk("BBBK"), false);
  assert.equal(codeOk("FCKN"), false);
  for (let i = 0; i < 500; i++) assert.ok(codeOk(codeFrom(Math.random)));
});

test("names: slurs in four alphabets, look-alikes of the host's, spacing, a duplicate, a number, a handle", () => {
  assert.ok(works());
  const r = room();
  r.phone("Mo");
  // Latin, Cyrillic letters, Greek ones, and full-width; spelled out, starred, numbered.
  for (const x of ["faggot", "fаggоt", "fαggοt", "ｆａｇｇｏｔ", "f a g g o t", "f.a.g", "n1gg3r", "Hitler", "h1tler", "cunt", "kill yourself"]) assert.equal(r.phone(x).no?.why, "name-word", x);
  for (const x of ["Sam", "SAM", "Sаm", "S a m", "Sarn", "S.a.m", "Samm"]) assert.equal(r.phone(x).no?.why, "name-host", x);
  assert.equal(r.phone("Mo 2").s.you.at, "in");
  for (const x of ["mo", "M o", "Мо"]) assert.equal(r.phone(x).no?.why, "name-taken", x);
  for (const x of ["5550104477", "@sam_real", "foo.com", "   ", "...", "x".repeat(0)]) assert.equal(r.phone(x).no?.why, "name-word", JSON.stringify(x));
  for (const x of ["Priya", "Lou Ann", "Kassandra", "Dickson", "Lucía", "李雷", "J.J.", "Big Tuna", "Essex Joe"]) assert.equal(nameOf(x), x);
  assert.equal(r.phone("A".repeat(60)).s.who.at(-1).name.length, 15);
  // Nobody typing a name is one of a kind anyway, and no two are the same face in the same color.
  const quick = [r.phone("", { join: { name: "", auto: true } }), r.phone("", { join: { name: "", auto: true } })];
  assert.deepEqual(quick.map((p) => p.s.who.find((w) => w.id === p.me).name), ["Quick Lake", "Quick Lake 2"]);
  const looks = r.host.s.who.map((w) => w.face + w.colour);
  assert.equal(new Set(looks).size, looks.length);
  assert.equal(alike("Sаm"), alike("sam"));
});

test("faces: only ever parts from the lists, on one of the colors there are; anything else is dealt, and a page from before keeps its animal", () => {
  const r = room();
  let n = 0;
  const of = (join) => { const p = r.phone(names[n++], { join }); return p.s.who.find((w) => w.id === p.me); };
  const mine = of({ face: "cat.duck.shades.gum", colour: "#4c8a58" });
  assert.deepEqual([mine.face, mine.colour], ["cat.duck.shades.gum", "#4c8a58"]);
  const seen = new Set();
  for (const face of ["bot.none.open.flat", "bot", "cat.long.shades.gum", 'cat"/><script>.duck.shades.gum', "x".repeat(1000), "own:cat.duck.shades.gum", 7, null, { base: "cat" }]) {
    const w = of({ face });
    assert.match(w.face, /^[a-z]+\.[a-z]+\.[a-z]+\.[a-z]+$/, String(face).slice(0, 40));
    assert.ok(!/^(bot|man|woman|older)\./.test(w.face), w.face);
    seen.add(w.face);
  }
  assert.equal(seen.size, 9, "each their own");
  for (const colour of ["red", "#e8b33f", "#35b5a5", 'x"', null, "#5089C9"]) assert.ok(isPaletteColour(of({ colour }).colour), String(colour));
  // The same face in the same color as somebody's: the next color.
  const twin = of({ face: "cat.duck.shades.gum", colour: "#4c8a58" });
  assert.equal(twin.face, mine.face);
  assert.notEqual(twin.colour, mine.colour);
  // A page left open since before: an animal, and the name it's told them.
  const old = r.phone("", { join: { face: undefined, animal: "polar-bear", colour: "#e86f9a", name: "", auto: true } });
  const w = old.s.who.find((x) => x.id === old.me);
  assert.deepEqual([w.animal, w.name, w.colour], ["polar-bear", "Quick Polar Bear", "#e86f9a"]);
  assert.match(w.face, /^[a-z]+(\.[a-z]+){3}$/);
  for (const x of r.host.s.who) assert.match(x.animal, /^[a-z-]+$/, "and it has one to draw for everybody");
});

test("stranger-sees: before you've joined, the game, the host and how many; nothing of anybody else, and nothing after either", () => {
  const r = room();
  const mo = r.phone("Mo");
  mo.send({ k: "say", x: "The key is under the mat" });
  const door = JSON.stringify(r.room.found());
  assert.ok(!/Mo|mat|key/.test(door), door);
  assert.match(door, /"here":2/);
  // Connected and silent, or asking for things without having joined.
  const got = [];
  r.ends.set("spy", { hear: (t) => got.push(t), shut: () => {} });
  r.room.connect({ id: "spy", ip: "x", who: null });
  for (const m of [{ k: "say", x: "hi" }, { k: "start" }, { k: "set", door: "no" }, { k: "vote", who: mo.me }, { k: "q", body: body("1") }]) r.room.message("spy", JSON.stringify(m), r.now);
  mo.send({ k: "down" });
  r.on(6_000);
  mo.send({ k: "say", x: "Hello?" });
  assert.deepEqual(got, []);
  assert.equal(r.room.s.meta.started, null);
  // Nobody's key, connection or count ever goes to anybody.
  for (const p of [r.host, mo]) assert.ok(!/"key"|"ip"|"sent"|"typed"|xxxx/.test(p.got.join("")));
});

test("burst: past four from one connection the rest wait for the host, but the host's own Wi-Fi comes straight in", () => {
  const r = room();
  const flood = names.slice(0, 9).map((n) => r.phone(n, { ip: "one" }));
  assert.equal(here(r.host), 5);
  assert.equal(r.host.s.asks.length, 5);
  assert.ok(r.host.s.asks.every((a) => a.why === "many"));
  assert.ok(flood.slice(4).every((p) => p.s.you.at === "asking"));
  r.host.send({ k: "let", who: r.host.s.asks[0].id, yes: true });
  r.host.send({ k: "let", who: r.host.s.asks[0].id, yes: false });
  assert.equal(here(r.host), 6);
  assert.equal(flood[4].s.you.at, "in");
  assert.equal(flood[5].s.you.at, "refused");
  // Asked once: the same phone can't go on asking.
  flood[5].join();
  assert.equal(flood[5].s.you.at, "refused");
  const home = room();
  for (const n of names.slice(0, 12)) home.phone(n, { ip: "home" });
  assert.equal(here(home.host), 13);
});

test("early-call: one phone can't open a question by itself; it opens when a second names it, and everyone has the whole time from then", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  r.start();
  mo.send({ k: "q", body: body("p1") });
  mo.send({ k: "q", body: body("p1") });
  mo.send({ k: "q", body: body("p1", { text: "Another?" }) });
  r.on(3_000);
  assert.equal(r.host.s.calls.length, 0, "the same phone three times is one phone");
  mo.send({ k: "a", q: "p1", a: "yes", b: 40 });
  dee.send({ k: "q", body: body("p1") });
  const c = r.host.s.calls[0];
  assert.equal(c.t, r.now);
  assert.equal(c.closes - c.t, ASK_MS.live);
  assert.deepEqual(c.in, [], "an answer sent before it opened isn't one");
  // Nobody else has it (bad signal, or it's made up): it opens by itself in six seconds, and a phone that can't find it in the plays shows nothing.
  r.on(MORE + 26_000);
  mo.send({ k: "q", body: body("p2") });
  r.on(5_900);
  assert.equal(r.host.s.calls.length, 1);
  r.on(200);
  assert.equal(r.host.s.calls.length, 2);
  // One alone has it at once.
  const alone = room();
  alone.start();
  alone.host.send({ k: "q", body: body("p1") });
  assert.equal(alone.host.s.calls.length, 1);
  // What most of them have is what's asked.
  r.on(MORE + 40_000);
  const [kit, jo] = [r.phone("Kit"), r.phone("Jo")];
  mo.send({ k: "q", body: body("p3", { odds: { yes: 1, no: 99 } }) });
  dee.send({ k: "q", body: body("p3") });
  assert.equal(r.host.s.calls.at(-1).body.odds.yes, 1, "level, whoever's first: each phone checks it (list-lies, rooms-night.test.js)");
  void [kit, jo];
  // And no phone can name more than a night's worth, nor anything that isn't a question.
  const n = r.room.s.calls.length;
  for (const b of [{}, { id: "x" }, body("x", { odds: { yes: 50 } }), body("x", { odds: { yes: 50, no: 60 } }), body("x", { text: "y".repeat(500) }), body("x", { junk: "z".repeat(5_000) })]) kit.send({ k: "q", body: b });
  r.on(10_000);
  assert.equal(r.room.s.calls.length, n);
});

test("closed-is-closed: the room's clock shuts it, and an answer a second late, or held back by no signal, isn't one", () => {
  const r = room();
  const [mo, dee, bea] = [r.phone("Mo"), r.phone("Dee"), r.phone("Bea")];
  bea.send({ k: "behind", s: 40 });
  r.start();
  r.ask("p1", mo, dee);
  mo.send({ k: "a", q: "p1", a: "yes", b: 20 });
  // Told as it comes (the user, 2026-12-27), a person at a time and never as `said`: a page from before that takes `said` for everybody's, and over.
  assert.deepEqual([dee, bea, r.host].map((p) => p.s.calls[0].yet?.map((x) => [x.who, x.answer, x.bet])), Array(3).fill([[mo.me, "yes", 20]]));
  assert.ok(![mo, dee, bea, r.host].some((p) => p.got.some((t) => /"said":\[/.test(t))), "and not as an answer that's final");
  mo.send({ k: "a", q: "p1", a: "no", b: 40 });
  bea.send({ k: "a", q: "p1", a: "yes", b: 10 });
  const news = JSON.parse(dee.got.at(-1)).calls[0];
  assert.deepEqual([news.yet.map((x) => x.who), news.in.length], [[bea.me], 2], "only whose is new, not everybody's again");
  const kit = r.phone("Kit");
  assert.deepEqual(kit.s.calls[0].yet.map((x) => [x.who, x.answer, x.bet]).sort(), [[mo.me, "no", 40], [bea.me, "yes", 10]].sort(), "and all of it to somebody who's just come in");
  kit.send({ k: "leave" });
  r.on(MORE + 26_000);
  dee.send({ k: "a", q: "p1", a: "no", b: 20 });
  const said = () => r.host.s.calls[0].said.map((x) => x.who);
  assert.deepEqual(said(), [mo.me, bea.me]);
  assert.equal(r.host.s.calls[0].shut, true);
  // Bea's television is forty seconds behind, and said so before it was asked: her own minute starts when she sees the break.
  r.on(30_000);
  bea.send({ k: "a", q: "p1", a: "no", b: 10 });
  assert.deepEqual(said(), [mo.me, bea.me]);
  r.on(10_000);
  bea.send({ k: "a", q: "p1", a: "yes", b: 40 });
  assert.equal(r.host.s.calls[0].said.find((x) => x.who === bea.me).answer, "no", "and no longer than that");
  // Saying you're behind once it's been asked gets you nothing.
  r.on(5 * MIN);
  r.ask("p2", mo, bea);
  dee.send({ k: "behind", s: 60 });
  r.on(MORE + 26_000);
  dee.send({ k: "a", q: "p2", a: "yes", b: 40 });
  assert.ok(!r.host.s.calls[1].said.some((x) => x.who === dee.me));
  // Nor does saying ten minutes: a minute's the most anyone's waited for.
  dee.send({ k: "behind", s: 600 });
  r.on(5 * MIN);
  r.ask("p3", mo, bea);
  r.on(MORE + 86_000);
  dee.send({ k: "a", q: "p3", a: "yes", b: 40 });
  assert.ok(!r.host.s.calls[2].said.some((x) => x.who === dee.me));
});

test("an answer that's changed keeps what it was, with when, and how far behind they were: the phones go back to it where the ball had been snapped", () => {
  const r = room();
  const [mo, bea] = [r.phone("Mo"), r.phone("Bea")];
  bea.send({ k: "behind", s: 30 });
  r.start();
  r.ask("p1", mo, bea);
  const open = r.now;
  r.on(10_000);
  mo.send({ k: "a", q: "p1", a: "yes", b: 40, at: r.now });
  // The same again, as a phone that's been off the line says it: it's what's there already, and was then.
  r.on(20_000);
  mo.send({ k: "a", q: "p1", a: "yes", b: 40, at: r.now });
  r.on(5_000);
  mo.send({ k: "a", q: "p1", a: "no", b: 10, at: r.now });
  // Said twice, further behind is no more time and no more grace.
  bea.send({ k: "behind", s: 45 });
  bea.send({ k: "behind", s: 60 });
  bea.send({ k: "a", q: "p1", a: "yes", b: 20, at: r.now });
  const has = (p) => (r.host.s.calls[0].said ?? r.host.s.calls[0].yet).find((x) => x.who === p.me);
  assert.deepEqual(has(mo), { who: mo.me, answer: "no", bet: 10, t: open + 35_000, was: [["yes", 40, open + 10_000]] });
  assert.equal(has(bea).b, 30);
  // One on its way a few seconds is as old as its phone says, up to ten; any more's a phone that would like it to be.
  r.on(5_000);
  r.host.send({ k: "a", q: "p1", a: "yes", b: 20, at: r.now - 4_000 });
  assert.equal(has(r.host).t, r.now - 4_000);
  r.host.send({ k: "a", q: "p1", a: "no", b: 20, at: open });
  assert.equal(has(r.host).t, r.now - 10_000);
  // But one whose line was down when they tapped it.
  bea.send({ k: "behind", s: 0 });
  r.on(6 * MIN);
  r.ask("p2", mo, bea);
  const t = r.now + 5_000;
  r.on(2_000);
  bea.drop();
  r.on(38_000);
  bea.join();
  bea.send({ k: "a", q: "p2", a: "yes", b: 20, at: t });
  assert.equal(r.host.s.calls[1].yet.find((x) => x.who === bea.me).t, t);
  // A chip at a time is a change each, and what they'd said first is there however many there are: nobody taps till it's off the end.
  r.on(5 * MIN);
  r.ask("p3", mo, bea);
  for (let i = 0; i < 60; i++) (r.on(900), mo.send({ k: "a", q: "p3", a: "yes", b: i % 2 ? 10 : 20, at: r.now }));
  const { b, was } = r.room.s.calls[2].ans[mo.me];
  assert.deepEqual([b, was.length, was[0][2], was.at(-1)[2]], [10, 40, r.now - 59 * 900, r.now - 900]);
});
test("called off: two phones say so, or one where there's nobody else; it's shut there and then, it's nobody's missed one, and the next break's can come", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  r.start();
  r.ask("p1", mo, dee);
  mo.send({ k: "a", q: "p1", a: "yes", b: 20 });
  r.on(4_000);
  for (const why of ["hurt", "hurt", "because", undefined]) mo.send({ k: "off", q: "p1", why });
  assert.equal(r.host.s.calls[0].shut, undefined, "one phone's word, however often, is one phone's");
  dee.send({ k: "off", q: "p1", why: "hurt" });
  assert.deepEqual([r.host.s.calls[0].shut, r.host.s.calls[0].off], [true, "hurt"]);
  assert.equal(r.host.s.calls[0].said.length, 1, "what everybody'd said is there: whose chips go back is each phone's to say");
  // A minute later, inside the four that one break has to itself.
  const soon = body("p1b", { at: body("p1").at + MIN });
  for (const p of [mo, dee]) p.send({ k: "q", body: soon });
  assert.equal(r.host.s.calls.length, 2);
  // And the one after that waits its turn, as ever.
  for (const p of [mo, dee]) p.send({ k: "q", body: body("p1c", { at: body("p1").at + 2 * MIN }) });
  assert.equal(r.host.s.calls.length, 2);
  const alone = room();
  alone.start();
  alone.ask("p1", alone.host, alone.host);
  alone.host.send({ k: "off", q: "p1", why: "back" });
  assert.equal(alone.host.s.calls[0].off, "back");
  // Two called off and one let go by: she isn't somebody who only watches.
  const s = room();
  const [al, nan] = [s.phone("Al"), s.phone("Nan")];
  s.start();
  for (const id of ["p1", "p2"]) (s.ask(id, al, nan), [al, nan].forEach((p) => p.send({ k: "off", q: id, why: "none" })), s.on(5 * MIN));
  s.ask("p3", al, nan);
  for (const p of [al, s.host]) p.send({ k: "a", q: "p3", a: "yes", b: 10 });
  s.on(3_000);
  assert.ok(!s.host.s.calls[2].shut, "Nan might be about to");
});

test("dead-zone, down the old line: the answer that was waiting in it is believed for ten seconds; past that it's believed when it's said again on another", () => {
  const r = room();
  const [mo, dee, kit] = ["Mo", "Dee", "Kit"].map((n) => r.phone(n));
  r.start();
  const said = (k, p) => r.host.s.calls[k].said?.find((x) => x.who === p.me);
  r.ask("b0", mo, kit);
  const t = r.now + MORE + 20_000;
  r.on(MORE + 28_400);
  dee.send({ k: "a", q: "b0", a: "yes", b: 20, at: t });
  assert.deepEqual([said(0, dee)?.answer, said(0, dee)?.t], ["yes", t], "three seconds after it shut, on a line that never seemed to go");
  r.on(5 * MIN);
  r.ask("b1", mo, kit);
  const t1 = r.now + 3_000;
  r.on(MORE + 45_000);
  dee.send({ k: "a", q: "b1", a: "yes", b: 20, at: t1 });
  assert.equal(said(1, dee), undefined);
  dee.id = null;
  dee.join();
  dee.send({ k: "a", q: "b1", a: "yes", b: 20, at: t1 });
  assert.equal(said(1, dee)?.answer, "yes");
});
test("dead-zone: tapped in time and held up by no signal, it counts for five minutes; a phone that was connected is still late", () => {
  const MOST = ROOM.late;
  const r = room();
  const [mo, dee, kit] = ["Mo", "Dee", "Kit"].map((n) => r.phone(n));
  r.start();
  const said = (k, p) => r.host.s.calls[k].said?.find((x) => x.who === p.me);
  const ids = { mo: mo.me, dee: dee.me };
  // Dropped before the tap: tapped in the dark, back a minute later.
  r.ask("p0", dee, kit);
  mo.drop();
  const t = r.now + 8_000;
  r.on(MORE + 60_000);
  mo.join();
  mo.send({ k: "a", q: "p0", a: "yes", b: 20, at: t });
  assert.deepEqual([said(0, mo).answer, said(0, mo).t, said(0, mo).late], ["yes", t, r.now], "it counts, at the moment it was tapped, and says it was late");
  // Connected all along, and late: refused, whatever moment it gives.
  dee.send({ k: "a", q: "p0", a: "yes", b: 20, at: t });
  assert.equal(said(0, dee), undefined);
  // Between the tap and the send: the room thinks the line's open (nothing's told it otherwise), and the phone comes back on another.
  r.on(5 * MIN);
  r.ask("p1", dee, kit);
  const t1 = r.now + 3_000;
  r.on(MORE + 40_000);
  mo.id = null;
  mo.join();
  mo.send({ k: "a", q: "p1", a: "no", b: 40, at: t1 });
  assert.equal(said(1, mo).bet, 40);
  // Down across two of them, and one it never saw.
  r.on(5 * MIN);
  mo.drop();
  const two = ["p2", "p3"].map((id) => (r.ask(id, dee, kit), r.on(MORE + 90_000), r.now - MORE - 80_000));
  mo.join();
  two.forEach((at, i) => mo.send({ k: "a", q: `p${i + 2}`, a: "yes", b: 10, at }));
  assert.ok(said(2, mo) && said(3, mo));
  // A moment that isn't in it: before it opened, after it shut, or none at all.
  r.on(5 * MIN);
  r.ask("p4", dee, kit);
  mo.drop();
  const open = r.now;
  r.on(MORE + 60_000);
  mo.join();
  for (const at of [open - 5_000, open + MORE + 26_000, r.now, undefined, "soon", NaN]) mo.send({ k: "a", q: "p4", a: "yes", b: 40, at });
  assert.equal(said(4, mo), undefined);
  // Six minutes is too long.
  r.on(5 * MIN);
  r.ask("p5", dee, kit);
  mo.drop();
  const t5 = r.now + 2_000;
  r.on(MORE + 6 * MIN);
  mo.join();
  mo.send({ k: "a", q: "p5", a: "yes", b: 40, at: t5 });
  assert.equal(said(5, mo), undefined);
  // Down and back before it shut, then more than ten seconds late: that's late.
  r.ask("p6", dee, kit);
  mo.drop();
  r.on(5_000);
  mo.join();
  const t6 = r.now;
  r.on(MORE + 31_500);
  mo.send({ k: "a", q: "p6", a: "yes", b: 40, at: t6 });
  assert.equal(said(6, mo), undefined);
  // Everybody else is in: a phone in a tunnel has the whole of its time all the same, to the last of it.
  r.on(5 * MIN);
  r.ask("p7", dee, kit);
  mo.drop();
  for (const p of [r.host, dee, kit]) p.send({ k: "a", q: "p7", a: "no", b: 10 });
  const t7 = r.now + ASK_MS.live - 1_000;
  r.on(MORE + 60_000);
  assert.ok(r.host.s.calls[7].closes > t7);
  mo.join();
  mo.send({ k: "a", q: "p7", a: "yes", b: 10, at: t7 });
  assert.equal(said(7, mo).answer, "yes");
  // After the end, for the same five minutes.
  r.ask("p8", dee, kit);
  dee.drop();
  const t8 = r.now + 1_000;
  r.on(30_000);
  r.host.send({ k: "end" });
  r.on(MIN);
  dee.join();
  dee.send({ k: "a", q: "p8", a: "no", b: 20, at: t8 });
  assert.equal(r.host.s.calls[8].said.find((x) => x.who === ids.dee).late, r.now);
  // And so many a night.
  const n = room();
  const [al, jo, bea] = ["Al", "Jo", "Bea"].map((x) => n.phone(x));
  n.start();
  for (let i = 0; i < MOST + 3; i++) {
    n.ask(`x${i}`, jo, bea);
    al.drop();
    const at = n.now + 1_000;
    n.on(MORE + 40_000);
    al.join();
    al.send({ k: "a", q: `x${i}`, a: "yes", b: 10, at });
  }
  assert.equal(n.host.s.calls.filter((c) => c.said.some((x) => x.who === al.me)).length, MOST);
});

test("trivia: nobody sees what anybody said till it's up, it waits for nobody, and it rests when nobody plays", () => {
  const r = room();
  const ids = Array.from({ length: 12 }, (_, i) => `receptions:${i + 1}:${i + 101}`);
  const mo = r.phone("Mo");
  mo.send({ k: "quiz", ids });
  assert.equal(r.room.s.quiz, null, "the host's phone deals it");
  r.host.send({ k: "quiz", ids: ["<b>x</b>", "drop table", 7, null] });
  assert.equal(r.room.s.quiz, null);
  r.host.send({ k: "quiz", ids });
  assert.equal(mo.s.quiz.ids.length, 12);
  r.on(3_600);
  assert.equal(mo.s.quiz.k, 0);
  const from = mo.got.length;
  r.on(2_000);
  r.host.send({ k: "t", n: 0, a: 1 });
  assert.deepEqual(mo.s.quiz.in, [r.host.me]);
  assert.ok(!mo.got.slice(from).some((t) => t.includes(`["${r.host.me}",`)), "quiz-hides: that they've tapped, never what");
  mo.send({ k: "t", n: 1, a: 0 });
  mo.send({ k: "t", n: 0, a: 5 });
  assert.equal(mo.s.quiz.in.length, 1);
  r.on(1_000);
  mo.send({ k: "t", n: 0, a: 0 });
  r.on(1_300);
  assert.ok(mo.s.quiz.shut, "everybody's in, so it's up");
  assert.deepEqual(mo.s.quiz.said[0].sort(), [[r.host.me, 1, 2_100], [mo.me, 0, 3_100]].sort());
  mo.send({ k: "t", n: 0, a: 1 });
  assert.equal(mo.s.quiz.said[0].find((x) => x[0] === mo.me)[1], 0);
  r.on(13_000);
  assert.equal(mo.s.quiz.k, 1);
  // Nobody taps for three: it stops, and costs nothing till somebody asks.
  r.on(6 * MIN);
  assert.equal(mo.s.quiz.rest, true);
  const k = mo.s.quiz.k;
  assert.ok(k <= 4, `${k}`);
  mo.send({ k: "more" });
  r.on(1_000);
  assert.equal(mo.s.quiz.k, k + 1);
  // All there was has been asked: it waits, and whoever wants more says what (and where a page doesn't, it's the first ones again).
  const all = r.room.s.quiz.ids.length;
  for (let i = 0; i < 400 && !(r.room.s.quiz.rest && r.room.s.quiz.k + 1 === r.room.s.quiz.ids.length); i++) {
    if (r.room.s.quiz.rest) mo.send({ k: "more" });
    if (!r.room.s.quiz.shut) mo.send({ k: "t", n: r.room.s.quiz.k, a: 0 });
    r.on(1_000);
  }
  assert.deepEqual([mo.s.quiz.k + 1, mo.s.quiz.rest], [all, true]);
  const others = ["sacks:91:92", "sacks:93:94", "sacks:95:96"];
  mo.send({ k: "more", ids: others });
  r.on(1_000);
  assert.deepEqual([r.host.s.quiz.k, r.host.s.quiz.ids.slice(all), !!r.host.s.quiz.rest], [all, others, false]);
  // Somebody late has what everybody's said so far, so the same crown.
  assert.deepEqual(r.phone("Dee").s.quiz.said, r.room.s.quiz.said);
  // Off for everyone, and gone the moment it starts.
  r.host.send({ k: "set", quiz: false });
  r.on(40_000);
  const at = r.room.s.quiz.k;
  r.on(60_000);
  assert.equal(r.room.s.quiz.k, at);
  r.host.send({ k: "set", quiz: true });
  r.start();
  const now = r.room.s.quiz.k;
  mo.send({ k: "t", n: now, a: 0 });
  r.on(60_000);
  assert.equal(r.room.s.quiz.k, now);
});

test("trivia: how the two compare is up for one and a half times what the question was, eight seconds to thirty-six, and Next goes on once everybody playing has tapped it", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  r.host.send({ k: "quiz", ids: Array.from({ length: 30 }, (_, i) => `receptions:${i + 1}:${i + 101}`) });
  r.on(3_600);
  const q = () => mo.s.quiz;
  const shutAfter = (ms, taps) => {
    const k = q().k;
    r.on(ms - 700);
    for (const p of taps) p.send({ k: "t", n: k, a: 0 });
    for (let i = 0; i < 400 && !q().shut; i++) r.on(100);
    assert.equal(q().k, k);
    return q().until - q().shut - 350;
  };
  // Everybody in at three seconds, then at twelve: the run to the answers comes on top.
  const quick = shutAfter(3_000, [r.host, mo, dee]);
  assert.ok(quick >= 8_000 && quick <= 8_000 + 3_500, `${quick}`);
  mo.send({ k: "next", n: 5 });
  mo.send({ k: "next", n: 0 });
  assert.deepEqual(r.host.s.quiz.go, [mo.me], "who's done is said");
  r.host.send({ k: "next", n: 0 });
  r.on(500);
  assert.equal(q().k, 0, "one of them's still looking");
  dee.send({ k: "next", n: 0 });
  r.on(4_100);
  assert.equal(q().k, 1, "then on it goes, once it's run and folded away");
  assert.deepEqual([q().go, q().until], [[], null]);
  const slow = shutAfter(12_000, [r.host, mo, dee]);
  const was = (q().shut - q().t) * 1.5;
  assert.ok(was > 17_000 && slow >= was && slow <= was + 3_500, `${slow} after ${was}`);
  // Whoever it was waiting on has gone: nobody else sits through it.
  for (const p of [r.host, mo]) p.send({ k: "next", n: 1 });
  dee.send({ k: "leave" });
  r.on(4_100);
  assert.equal(q().k, 2);
  // Nobody in: twenty-four seconds to answer, and never more than thirty-six of it after.
  const left = q().closes - q().t;
  assert.equal(left, 24_000);
  const none = shutAfter(24_000, []);
  assert.ok(none >= 35_000 && none <= 36_000, `${none}`);
});

test("your face and your name, in the lobby: everybody has it at once, a name's looked at as it was on the way in, and not once it's on", () => {
  const r = room();
  const mo = r.phone("Mo");
  const seen = () => r.host.s.who.find((w) => w.id === mo.me);
  const wear = (p, more) => p.send({ k: "me", name: p.name, face: seen().face, colour: "#5089c9", ...more });
  const face = seen().face;
  const other = r.host.s.who.find((w) => w.id === r.host.me).face;
  wear(mo, { name: "Moe", face: other === face ? face : other, colour: "#5089c9" });
  assert.deepEqual([seen().name, seen().face], ["Moe", other]);
  assert.equal(mo.no, null);
  for (const [name, why] of [["Hitler", "name-word"], ["S a m", "name-host"], ["", "name-word"]]) {
    mo.no = null;
    wear(mo, { name });
    assert.equal(mo.no?.why, why, name);
    assert.equal(seen().name, "Moe");
  }
  r.phone("Dee");
  mo.no = null;
  wear(mo, { name: "DEE" });
  assert.equal(mo.no?.why, "name-taken");
  // A face and a color that aren't ones are nobody's.
  wear(mo, { name: "Moe", face: "<svg>", colour: "red" });
  assert.deepEqual([seen().face, /^#[0-9a-f]{6}$/.test(seen().colour)], [other, true]);
  wear(mo, { auto: true, name: "" });
  assert.match(seen().name, /^Quick /);
  // Stopped from typing, it isn't said as a name instead; and nobody changes in the middle of a game.
  r.host.send({ k: "hush", who: mo.me, on: true });
  mo.no = null;
  wear(mo, { name: "Sam cheats" });
  assert.equal(mo.no?.why, "name-word");
  r.start();
  const was = seen().name;
  mo.no = null;
  wear(mo, { name: "Moses" });
  assert.deepEqual([mo.no?.why, seen().name], ["not-now", was]);
});

// ---- trivia at half-time ----

const DEALT = Array.from({ length: 12 }, (_, i) => `receptions:${i + 1}:${i + 101}`);
const NEXT = Array.from({ length: 10 }, (_, i) => `sacks:${i + 1}:${i + 101}`);
/** What a phone whose plays have got to half-time says. */
const half = (p, ids = NEXT, n = p.s.quiz?.rounds?.length ?? 0) => p.send({ k: "half", n, ids });
const rounds = (r) => r.room.s.quiz?.rounds ?? [];

test("half-alone: one phone can't start it, however often it says so, nor one connection with two; two people's phones can", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  half(mo);
  assert.equal(r.room.s.half, null, "nor before the game's on");
  r.start();
  r.on(20 * MIN);
  for (let i = 0; i < 5; i++) half(mo);
  r.on(5 * MIN);
  assert.equal(rounds(r).length, 0, "in the middle of a drive, or whenever it likes");
  assert.equal(dee.s.quiz, null, "and nobody's told");
  // Their other phone, on the same Wi-Fi.
  half(r.phone("Mo 2", { ip: mo.ip }));
  r.on(5 * MIN);
  assert.equal(rounds(r).length, 0);
  // Somebody else's plays say so too.
  half(dee);
  r.on(HALF.wait - 500);
  assert.equal(rounds(r).length, 0, "not at once: the half has a question of its own coming");
  r.on(1_000);
  assert.deepEqual([rounds(r).length, mo.s.quiz.ids.length, dee.s.quiz.rounds[0].of], [1, 10, 10]);
  // At a house, everybody's on the host's own Wi-Fi.
  const home = room();
  const kid = home.phone("Kid", { ip: "home" });
  home.start();
  half(kid);
  half(home.host);
  home.on(HALF.wait + 500);
  assert.equal(rounds(home).length, 1);
  // Two of you, and one's put their phone down as the half ends: there's nobody else to say so, and it's the other's to answer. Back up, it takes two again.
  const two = room();
  const lee = two.phone("Lee");
  two.start();
  lee.send({ k: "away", on: true });
  half(two.host);
  two.on(HALF.wait + 500);
  assert.equal(rounds(two).length, 1);
  const awake = room();
  const ann = awake.phone("Ann");
  awake.start();
  ann.send({ k: "away", on: true });
  ann.send({ k: "away", on: false });
  half(awake.host);
  awake.on(5 * MIN);
  assert.equal(rounds(awake).length, 0);
  // A game played back hasn't one, nor has a room where the host's turned it off.
  const back = room({ mode: "back" });
  const kit = back.phone("Kit");
  back.host.send({ k: "start", list: [], tail: 60_000 });
  back.on(5_000);
  for (const p of [kit, back.host]) half(p);
  back.on(MIN);
  assert.equal(back.room.s.quiz, null);
  const off = room();
  const jo = off.phone("Jo");
  off.start();
  off.host.send({ k: "set", quiz: false });
  for (const p of [jo, off.host]) half(p);
  off.on(MIN);
  assert.equal(rounds(off).length, 0);
});

test("half-list: ids and nothing else, never one the lobby's asked; what most of them would ask, and on a level the host's", () => {
  const r = room();
  const [mo, dee, kit] = ["Mo", "Dee", "Kit"].map((n) => r.phone(n));
  r.host.send({ k: "quiz", ids: DEALT });
  r.on(3_600);
  // Two questions in the lobby, the second still up as it starts.
  for (const p of [r.host, mo, dee, kit]) p.send({ k: "t", n: 0, a: 0 });
  r.on(14_000);
  assert.equal(mo.s.quiz.k, 1);
  r.start();
  const theirs = [...DEALT.slice(0, 4), ...NEXT.slice(0, 7)];
  half(mo, ["<b>x</b>", "sacks:1:101", 7, null, "sacks:1:101", "receptions:1:101"]);
  assert.equal(r.room.s.half, null, "too few that are anything, once it's looked at");
  half(mo, theirs);
  half(dee, NEXT);
  half(kit, NEXT);
  r.on(HALF.wait + 500);
  const { ids, k, rounds: all } = dee.s.quiz;
  assert.deepEqual(ids, [...DEALT.slice(0, 2), ...NEXT], "the lobby's two, and what two of the three said");
  assert.deepEqual([k, all], [1, [{ k: 2, of: 10, t: all[0].t }]]);
  // Two that differ: the host's, whoever was first.
  const l = room();
  const jo = l.phone("Jo");
  l.start();
  half(jo, theirs);
  half(l.host, NEXT);
  l.on(HALF.wait + 500);
  assert.deepEqual(l.room.s.quiz.ids, NEXT);
  // Nobody in it can make it as long as they like.
  const long = room();
  const al = long.phone("Al");
  long.start();
  for (const p of [al, long.host]) half(p, Array.from({ length: 60 }, (_, i) => `sacks:${i + 1}:${i + 101}`));
  long.on(HALF.wait + 500);
  assert.equal(long.room.s.quiz.ids.length, HALF.round);
  // The half's own question comes up after they've said what they'd ask. With points on those two, a tick on one of them would read as how it came out.
  const own = room();
  const [bo, cy] = ["Bo", "Cy"].map((n) => own.phone(n));
  own.start();
  const both = [...NEXT, ...DEALT.slice(0, HALF.spare)];
  for (const p of [bo, cy]) half(p, both);
  own.ask("p1", bo, cy, { kind: "pair", people: ["102", "2"] });
  own.on(75_000 + HALF.after + 500);
  assert.deepEqual(own.room.s.quiz.ids, both.filter((id) => !/:2:102$/.test(id)).slice(0, HALF.round), "neither thing about the two of them, and ten all the same");
  // All there is to ask is about them: then it's asked.
  const few = room();
  const [ed, flo] = ["Ed", "Flo"].map((n) => few.phone(n));
  few.start();
  const only = ["sacks:2:102", "receptions:2:102", "carries:2:102", "sacks:3:103"];
  for (const p of [ed, flo]) half(p, only);
  few.ask("p1", ed, flo, { kind: "pair", people: ["2", "102"] });
  few.on(75_000 + HALF.after + 500);
  assert.deepEqual(few.room.s.quiz.ids, only);
});

test("half-when: after the half's own question has shut on every phone, and every television's got there", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  dee.send({ k: "behind", s: 50 });
  r.start();
  r.on(5 * MIN);
  for (const p of [mo, dee, r.host]) half(p);
  // The half's own comes up a few seconds after they've said so, and everybody but Dee, who hasn't seen it, is in.
  r.on(4_000);
  const t = r.now;
  r.ask("p1", mo, dee);
  for (const p of [mo, r.host]) p.send({ k: "a", q: "p1", a: "yes", b: 20 });
  r.on(MORE + 74_000 + HALF.after);
  assert.equal(rounds(r).length, 0, "Dee's has a minute more after her fifty");
  r.on(2_000);
  assert.equal(rounds(r)[0].t, t + MORE + 75_000 + HALF.after);
  // Nobody behind, and everybody in: it's still open its minute, and then there's nothing to wait for.
  const s = room();
  const [al, jo] = [s.phone("Al"), s.phone("Jo")];
  s.start();
  s.on(5 * MIN);
  for (const p of [al, jo]) half(p);
  s.ask("p2", al, jo);
  for (const p of [al, jo, s.host]) p.send({ k: "a", q: "p2", a: "yes", b: 20 });
  s.on(ASK_MS.live - 500);
  assert.equal(rounds(s).length, 0);
  s.on(Math.max(HALF.wait, HALF.after) + 1_000);
  assert.equal(rounds(s).length, 1);
  // With no question at all it's the furthest television, and a minute at the very most.
  const u = room();
  const [bea, tess] = [u.phone("Bea"), u.phone("Tess")];
  tess.send({ k: "behind", s: 600 });
  u.start();
  for (const p of [bea, tess]) half(p);
  u.on(60_000 + HALF.wait - 500);
  assert.equal(rounds(u).length, 0);
  u.on(1_000);
  assert.equal(rounds(u).length, 1);
});

/** On to the next question of the round. */
const upTo = (r, k) => {
  for (let i = 0; i < 200 && !(r.room.s.quiz.k === k && r.room.s.quiz.shut == null); i++) r.on(500);
  assert.equal(r.room.s.quiz.k, k);
};
test("a round: ten, each shut when whoever's playing is in; nobody's told what anybody said till then; and it's over", () => {
  const r = room();
  const [mo, dee] = ["Mo", "Dee", "Nan"].map((n) => r.phone(n));
  r.start();
  for (const p of [mo, dee]) half(p);
  r.on(HALF.wait + 500);
  assert.equal(mo.s.quiz.k, -1);
  upTo(r, 0);
  assert.equal(r.now - rounds(r)[0].t >= HALF.title, true, "its card first");
  const from = mo.got.length;
  r.on(2_000);
  dee.send({ k: "t", n: 0, a: 1 });
  dee.send({ k: "t", n: 0, a: 0 });
  assert.ok(!mo.got.slice(from).some((t) => t.includes(`["${dee.me}",`)), "that she's tapped, never what");
  for (const p of [mo, r.host]) p.send({ k: "t", n: 0, a: 1 });
  r.on(3_000);
  assert.equal(mo.s.quiz.shut, undefined, "Nan might be about to");
  r.on(HALF.ask);
  assert.deepEqual(mo.s.quiz.said[0].map((x) => x[1]).sort(), [0, 1, 1], "the last thing each of them tapped");
  const said = structuredClone(mo.s.quiz.said[0]);
  mo.send({ k: "t", n: 0, a: 0 });
  mo.send({ k: "t", n: 1, a: 0 });
  assert.deepEqual(mo.s.quiz.said[0], said, "and it's shut");
  const first = mo.s.quiz.shut;
  // Nan lets two go by: nobody waits for her.
  upTo(r, 1);
  assert.equal(r.room.s.quiz.t - first, HALF.closed + HALF.told + HALF.gap, "and there's time to talk before the next");
  for (const p of [mo, dee, r.host]) p.send({ k: "t", n: 1, a: 0 });
  upTo(r, 2);
  for (const p of [mo, dee, r.host]) p.send({ k: "t", n: 2, a: 0 });
  r.on(2_000);
  assert.ok(mo.s.quiz.shut, "everybody who's playing is in");
  const { t } = r.room.s.quiz;
  upTo(r, 3);
  assert.equal(r.room.s.quiz.t - t, HALF.every, "and however quick they are, no sooner than that");
  for (let k = 3; k < 10; k++) {
    upTo(r, k);
    mo.send({ k: "t", n: k, a: 0 });
  }
  r.on(HALF.ask + 2_000);
  const { over } = mo.s.quiz.rounds[0];
  assert.equal(over, mo.s.quiz.shut + HALF.closed + HALF.told);
  r.on(10 * MIN);
  assert.equal(r.room.s.quiz.k, 9, "ten, and no more by itself");
  // Somebody who comes in late has all of it, to the byte.
  assert.deepEqual(r.phone("Kit").s.quiz, { ...mo.s.quiz, ids: r.room.s.quiz.ids });
  // A television, a table and a crown are nowhere in what the room holds.
  assert.ok(!/crown|"right"/.test(JSON.stringify(r.room.s)));
});

test("a round nobody's playing rests, and one with the room gone quiet waits; neither turns up in the third quarter", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  r.start();
  for (const p of [mo, dee]) half(p);
  r.on(HALF.wait + HALF.title + 1_000);
  mo.send({ k: "t", n: 0, a: 0 });
  r.on(6 * MIN);
  assert.equal(r.room.s.quiz.k, 3, "one they answered, and three nobody did");
  assert.ok(rounds(r)[0].over);
  // All of them in the kitchen.
  const s = room();
  const [al, jo] = [s.phone("Al"), s.phone("Jo")];
  s.start();
  for (const p of [al, jo]) half(p);
  s.on(HALF.wait + HALF.title + 1_000);
  for (const p of [al, jo, s.host]) p.send({ k: "away", on: true });
  s.on(5 * MIN);
  assert.equal(s.room.s.quiz.k, 0, "nothing's asked with nobody there");
  al.send({ k: "away", on: false });
  s.on(1_000);
  assert.equal(s.room.s.quiz.k, 1, "and it's there when they're back");
  al.send({ k: "away", on: true });
  s.on(25 * MIN);
  al.send({ k: "away", on: false });
  s.on(MIN);
  assert.equal(s.room.s.quiz.k, 1);
  assert.ok(rounds(s)[0].over);
});

test("a round goes on with whoever's there: a phone that's put down stops nobody and isn't waited for; back, it's in from the next one", () => {
  const r = room();
  const mo = r.phone("Mo");
  r.start();
  for (const p of [mo, r.host]) half(p);
  const { host } = r;
  const shut = () => r.room.s.quiz.shut != null;
  r.on(HALF.wait + 500);
  upTo(r, 0);
  host.send({ k: "t", n: 0, a: 0 });
  r.on(3_000);
  assert.ok(!shut(), "Mo might be about to");
  mo.send({ k: "away", on: true });
  r.on(2_000);
  assert.ok(shut(), "and now he isn't");
  // Sam by himself, at the pace there was.
  const at = [r.room.s.quiz.t];
  for (const k of [1, 2, 3]) {
    upTo(r, k);
    at.push(r.room.s.quiz.t);
    host.send({ k: "t", n: k, a: 0 });
    r.on(2_000);
    assert.ok(shut(), "everybody who's there is in");
  }
  assert.deepEqual(at.slice(2).map((t, i) => t - at[i + 1]), [HALF.every, HALF.every]);
  // Mo's back between two of them, and has as long over the next as somebody who's just come in, however quick Sam is.
  r.on(3_000);
  mo.send({ k: "away", on: false });
  upTo(r, 4);
  host.send({ k: "t", n: 4, a: 0 });
  r.on(8_000);
  assert.ok(!shut(), "he's waited for");
  mo.send({ k: "t", n: 4, a: 1 });
  r.on(2_000);
  assert.deepEqual([shut(), r.room.s.quiz.said[4].map((x) => x[0]).sort()], [true, [host.me, mo.me].sort()]);
  // The page closed, and opened again in the middle of one: the same.
  mo.drop();
  upTo(r, 6);
  mo.join();
  assert.deepEqual([mo.s.quiz.k, mo.s.quiz.shut, Object.keys(mo.s.quiz.said).length], [6, undefined, 6], "with all there's been of it");
  host.send({ k: "t", n: 6, a: 0 });
  mo.send({ k: "t", n: 6, a: 0 });
  r.on(2_000);
  assert.equal(r.room.s.quiz.said[6].length, 2);
  // And if they both go on looking and neither taps, it rests as it did.
  r.on(3 * MIN);
  assert.deepEqual([r.room.s.quiz.k, !!rounds(r)[0].over], [9, true]);
  // Two have said it's half-time and one of them's gone for a drink before it's called.
  const s = room();
  const al = s.phone("Al");
  s.start();
  for (const p of [al, s.host]) half(p);
  al.send({ k: "away", on: true });
  s.on(HALF.wait + HALF.title + 1_000);
  assert.deepEqual([rounds(s).length, s.room.s.quiz.k], [1, 0]);
});

test("another round: one of them asking is told it's waiting for one more, and everybody else that they did; the next is new questions", () => {
  const r = room();
  const [mo, dee, kit] = ["Mo", "Dee", "Kit"].map((n) => r.phone(n));
  r.start();
  const three = NEXT.slice(0, 3);
  for (const p of [mo, dee]) half(p, three);
  r.on(HALF.wait + HALF.title + 1_000);
  // Somebody asking in the middle of one is asking for the one after it.
  half(kit, DEALT, 0);
  assert.equal(r.room.s.half, null, "and what's said about the last one isn't said about the next");
  for (let k = 0; k < 3; k++) (upTo(r, k), mo.send({ k: "t", n: k, a: 0 }));
  r.on(HALF.ask + HALF.closed + HALF.told + HALF.crown + 1_000);
  assert.equal(mo.s.quiz.want, null);
  half(kit, DEALT);
  r.on(MIN);
  assert.equal(rounds(r).length, 1, "one of them can't have everybody through another ten");
  assert.deepEqual([mo.s.quiz.want, kit.s.quiz.want], [{ who: [kit.me], needs: 2 }, { who: [kit.me], needs: 2 }]);
  half(kit, DEALT);
  assert.equal(mo.s.quiz.want.who.length, 1);
  half(mo, DEALT);
  r.on(2_000);
  assert.equal(rounds(r).length, 2, "straight away, once there are two");
  assert.deepEqual(mo.s.quiz.rounds.map((x) => [x.k, x.of]), [[0, 3], [3, 10]]);
  assert.deepEqual(mo.s.quiz.ids, [...three, ...DEALT.slice(0, 10)]);
  assert.equal(mo.s.quiz.want, null);
  // So many a night from each of them, whatever they say it is.
  const s = room();
  const [al, jo] = [s.phone("Al"), s.phone("Jo")];
  s.start();
  for (let i = 0; i < 12; i++) {
    for (const p of [al, jo]) half(p, Array.from({ length: 3 }, (_, k) => `sacks:${i * 3 + k + 1}:1`));
    s.on(5 * MIN);
  }
  assert.ok(rounds(s).length <= 6, `${rounds(s).length} rounds`);
});

test("a hundred: one in ten says so, one question to all of them, and each shuts by its clock with every answer kept", () => {
  const r = room({ holds: 100 });
  const all = [r.host, ...Array.from({ length: 99 }, (_, i) => r.phone(`Guest ${i}`))];
  r.start();
  for (const p of all.slice(0, 9)) half(p);
  r.on(MIN);
  assert.equal(rounds(r).length, 0, "nine of a hundred aren't enough");
  half(all[9]);
  r.on(HALF.wait + HALF.title + 1_000);
  assert.equal(r.room.s.quiz.k, 0);
  all.forEach((p, i) => i < 60 && p.send({ k: "t", n: 0, a: i % 2 }));
  r.on(HALF.ask);
  assert.equal(all[99].s.quiz.said[0].length, 60);
  assert.ok(all.every((p) => p.s.quiz.k === 0 && p.s.quiz.shut));
});

test("phone-lies: only a real answer at a real size, the last before it shuts, and none for anybody else", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  r.start();
  r.ask("p1", mo, dee);
  for (const b of [1000, 41, -20, 2.5, "40", null]) mo.send({ k: "a", q: "p1", a: "yes", b });
  for (const a of ["maybe", "__proto__", "constructor", "", 7, "yes".repeat(40)]) mo.send({ k: "a", q: "p1", a, b: 20 });
  mo.send({ k: "a", q: "nope", a: "yes", b: 20 });
  assert.deepEqual(r.host.s.calls[0].in, []);
  mo.send({ k: "a", q: "p1", a: "yes", b: 40, who: dee.me });
  mo.send({ k: "a", q: "p1", a: "no", b: 10 });
  dee.send({ k: "a", q: "p1", a: "yes", b: 20 });
  r.on(MORE + 30_000);
  assert.deepEqual(r.host.s.calls[0].said.map((x) => [x.who, x.answer, x.bet]), [[mo.me, "no", 10], [dee.me, "yes", 20]]);
  // Nothing that's a score, a place or a result is anywhere in what the room holds or sends.
  assert.ok(!/"(bank|points|right|won|score|place)"/.test(JSON.stringify(r.room.s) + r.host.got.join("")));
  // What isn't JSON, or isn't anything, does nothing.
  for (const m of ["", "null", "[]", "{", '{"k":"toString"}', '{"k":"a"}', '{"k":"out","who":"x"}']) mo.send(m);
  assert.equal(mo.closed, null);
  // And a script that floods it is put off the line.
  for (let i = 0; i < 40; i++) mo.closed ?? mo.send({ k: "down" });
  assert.equal(mo.closed, 4003);
});

test("chips that add up: a question says what chips it has, and the most on it is two of the biggest; one that says nothing has the ones there were", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  r.start();
  const on = (id, b) => (mo.send({ k: "a", q: id, a: "yes", b }), r.room.s.calls.find((c) => c.id === id).ans[mo.me]?.b ?? null);
  r.ask("p1", mo, dee, { make: { chips: [5, 10, 20] } });
  // Two 20s are 40, and one of them comes back; nothing down is an answer too.
  assert.deepEqual([5, 20, 40, 45, 20, 0].map((b) => on("p1", b)), [5, 20, 40, 40, 20, 0]);
  r.on(6 * MIN);
  r.ask("p2", mo, dee, { make: { chips: [10, 20, 40] } });
  assert.deepEqual([60, 80, 90].map((b) => on("p2", b)), [60, 80, 80], "double in the 4th");
  // As every page that's open now asks one: 10, 20 and 40.
  r.on(6 * MIN);
  r.ask("p3", mo, dee);
  assert.deepEqual([10, 20, 40, 80].map((b) => on("p3", b)), [10, 20, 40, 40]);
  // And whatever somebody's made up, it's never more than there ever is.
  r.on(6 * MIN);
  r.ask("p4", mo, dee, { make: { chips: [5, 10, 9_000] } });
  assert.deepEqual([on("p4", 80), on("p4", 40)], [null, 40]);
  r.on(6 * MIN);
  r.ask("p5", mo, dee, { make: { chips: [60, 70, 80] } });
  assert.deepEqual([on("p5", 200), on("p5", 80)], [null, 80]);
});

test("which page each has open is said as they come in, and to everybody: to somebody who was there, and to whoever comes after", () => {
  const r = room();
  const mo = r.phone("Mo", { join: { v: 2 } });
  const dee = r.phone("Dee");
  const v = (p, name) => who(p, name).v;
  assert.deepEqual([v(r.host, "Mo"), v(dee, "Mo"), v(r.host, "Dee")], [2, 2, undefined]);
  // The page's been updated under them: the same phone, said again.
  dee.drop();
  dee.join({ v: 2 });
  assert.equal(v(r.host, "Dee"), 2);
  for (const bad of ["2", -1, 2.5, 1e9, null]) (mo.drop(), mo.join({ v: bad }), assert.equal(v(r.host, "Mo"), undefined));
});

test("live, it's open its own minute, whoever's in and however quick: nothing shuts it under somebody's thumb", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  r.start();
  r.ask("p1", mo, dee);
  for (const p of [r.host, mo, dee]) p.send({ k: "a", q: "p1", a: "yes", b: 20 });
  r.on(ASK_MS.live - 2_000);
  assert.ok(!r.host.s.calls[0].shut);
  mo.send({ k: "a", q: "p1", a: "yes", b: 40 });
  r.on(4_000);
  assert.ok(r.host.s.calls[0].shut);
  assert.equal(r.host.s.calls[0].said.find((x) => x.who === mo.me).bet, 40);
});

/** Somebody's recording, with a question up. */
const back = (...ids) => {
  const r = room({ mode: "back" });
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  r.host.send({ k: "start", list: ids.map((id) => ({ body: body(id), after: 1_000, quick: 500 })), tail: 1_000 });
  const up = (id) => {
    for (let i = 0; i < 200 && !r.host.s.calls.some((c) => c.id === id); i++) r.on(500);
    return () => r.host.s.calls.find((c) => c.id === id);
  };
  return { r, mo, dee, up };
};
test("played back, everyone in, it shuts four seconds after the last touch; a phone that's put away isn't waited for", () => {
  const { r, mo, dee, up } = back("p1");
  const c = up("p1");
  r.host.send({ k: "a", q: "p1", a: "yes", b: 20 });
  mo.send({ k: "a", q: "p1", a: "yes", b: 20 });
  r.on(5_000);
  assert.ok(!c().shut, "Dee's still to");
  dee.send({ k: "away", on: true });
  r.on(3_000);
  mo.send({ k: "a", q: "p1", a: "yes", b: 40 });
  r.on(3_000);
  assert.ok(!c().shut, "another chip's another four seconds");
  r.on(1_500);
  assert.ok(c().shut);
  assert.equal(c().said.find((x) => x.who === mo.me).bet, 40);
});

test("played back, somebody who only watches isn't waited for after two, and is again once they've tapped one", () => {
  const { r, mo, dee: nan, up } = back("p1", "p2", "p3", "p4", "p5");
  const both = (id) => {
    const c = up(id);
    for (const p of [r.host, mo]) p.send({ k: "a", q: id, a: "yes", b: 10 });
    r.on(4_500);
    return !!c().shut;
  };
  assert.equal(both("p1"), false, "Nan might be about to");
  assert.equal(both("p2"), false);
  assert.equal(both("p3"), true, "two gone by: everyone who's playing is in");
  const c = up("p4");
  nan.send({ k: "a", q: "p4", a: "no", b: 10 });
  r.on(4_500);
  assert.ok(!c().shut, "Nan's tapping doesn't shut it on the others");
  assert.equal(both("p5"), false, "and Nan's playing");
});

test("host-gone: a stand-in can start it, after three minutes, and nothing else; the host's phone has its room back with nothing to do", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  const powers = [{ k: "set", door: "no" }, { k: "set", type: false }, { k: "out", who: [dee.me] }, { k: "hush", who: dee.me, on: true }, { k: "end" }, { k: "undo" }, { k: "skip" }];
  mo.send({ k: "start" });
  assert.equal(r.room.s.meta.started, null, "not while the host's here");
  r.host.drop();
  r.on(2.9 * MIN);
  assert.equal(mo.s.meta.keys, null);
  r.on(0.2 * MIN);
  assert.equal(mo.s.meta.keys, mo.me, "whoever's been there longest");
  for (const m of powers) mo.send(m);
  const was = JSON.stringify([r.room.s.meta.door, r.room.s.meta.type, r.room.s.meta.ended, r.room.s.people.map((p) => [p.out, p.hush])]);
  assert.equal(was, JSON.stringify(["yes", true, null, [[undefined, undefined], [undefined, undefined], [undefined, undefined]]]));
  dee.send({ k: "start" });
  assert.equal(r.room.s.meta.started, null, "only the one who has it");
  // A second phone saying it's Sam.
  assert.equal(r.phone("Sam").no.why, "name-host");
  r.host.join();
  assert.equal(r.host.s.meta.host, r.host.me);
  assert.equal(r.host.s.meta.keys, null);
  mo.send({ k: "start" });
  assert.equal(r.room.s.meta.started, null);
  // Gone again: it's started, and once it is nobody has anything of the host's.
  r.host.drop();
  r.on(4 * MIN);
  mo.send({ k: "start" });
  r.on(4_000);
  assert.ok(mo.s.meta.started);
  for (const m of powers) mo.send(m);
  assert.equal(JSON.stringify([r.room.s.meta.door, r.room.s.meta.type, r.room.s.meta.ended, r.room.s.people.map((p) => [p.out, p.hush])]), was);
});

test("out-is-out: that phone, that name and that connection need the host's yes, and can ask once; Undo is ten seconds", () => {
  const r = room();
  const [tuna, mo] = [r.phone("BigTuna", { ip: "his" }), r.phone("Mo")];
  tuna.send({ k: "say", x: "yo whose room is this" });
  r.host.send({ k: "out", who: [tuna.me] });
  assert.deepEqual([tuna.s.you.at, tuna.s.you.by, tuna.s.who.length], ["out", "host", 0]);
  assert.ok(who(r.host, "BigTuna").out, "still in the list, and the table");
  r.host.send({ k: "undo" });
  assert.equal(tuna.s.you.at, "in");
  assert.ok(!who(mo, "BigTuna").out);
  const id = tuna.me;
  r.host.send({ k: "out", who: [id] });
  r.on(10_500);
  r.host.send({ k: "undo" });
  assert.equal(tuna.s.you.at, "out");
  // Told nothing more of the room, and can do nothing to it.
  const heard = tuna.got.length;
  mo.send({ k: "say", x: "Phew" });
  for (const m of [{ k: "say", x: "hello?" }, { k: "start" }, { k: "up", who: mo.me }, { k: "vote", who: mo.me }, { k: "away", on: false }]) tuna.send(m);
  assert.equal(tuna.got.length, heard);
  assert.ok(!mo.s.lines.some((l) => l.text === "hello?"));
  // The same phone again; the same name from another; another name from the same connection.
  tuna.drop().join();
  assert.equal(tuna.s.you.at, "out");
  assert.equal(r.phone("Big Tuna").no.why, "name-taken");
  for (const p of [r.phone("Chad", { ip: "his" }), r.phone("Brad", { ip: "his" })]) assert.equal(p.s.you?.at, "asking", p.name);
  assert.equal(r.host.s.asks.length, 2);
  // Asks once.
  tuna.send({ k: "ask" });
  tuna.send({ k: "ask" });
  assert.equal(r.host.s.asks.length, 3);
  r.host.send({ k: "let", who: id, yes: false });
  assert.equal(tuna.s.you.no, true);
  tuna.send({ k: "ask" });
  assert.equal(r.host.s.asks.length, 2);
  // Nobody but the host can say yes, and nobody can take the host out.
  mo.send({ k: "let", who: r.host.s.asks[0].id, yes: true });
  assert.equal(r.host.s.asks.length, 2);
  r.host.send({ k: "out", who: [r.host.me] });
  assert.ok(!who(mo, "Sam").out);
  // What they typed went with them, for whoever comes in now.
  assert.ok(!r.phone("Kit").s.lines.some((l) => /whose room/.test(l.text)));
  // In a house, taking one out doesn't shut the rest out.
  const home = room();
  const kid = home.phone("Kid", { ip: "home" });
  home.host.send({ k: "out", who: [kid.me] });
  assert.equal(home.phone("Gran", { ip: "home" }).s.you.at, "in");
});

test("vote-gang: six phones on one connection against each person in turn", () => {
  const r = room();
  const friends = [r.phone("Mo"), r.phone("Dee")];
  const gang = ["Al", "Jo", "Kit", "Bea"].map((n) => r.phone(n, { ip: "gang" }));
  for (const n of ["Coop", "Dex"]) gang.push(r.phone(n, { ip: "gang" }));
  while (r.host.s.asks.length) r.host.send({ k: "let", who: r.host.s.asks[0].id, yes: true });
  r.start();
  r.on(6 * MIN);
  for (const f of friends) {
    const by = gang.find((g) => (g.send({ k: "vote", who: f.me }), g.s.vote && !g.s.vote.came));
    assert.ok(by, "one of them can ask");
    for (const g of gang) g.send({ k: "ballot", out: true });
    r.on(61_000);
    assert.equal(r.host.s.vote.came, "kept", `${f.name} stays`);
    assert.ok(!who(r.host, f.name).out);
    // Nor can they ask again: not at once, and never about the same person.
    gang[0].send({ k: "vote", who: friends[1].me });
    assert.equal(gang[0].no?.why, "vote-soon");
    r.on(10 * MIN);
    gang[0].send({ k: "vote", who: f.me });
    assert.equal(gang[0].no?.why, "vote-kept");
    r.on(1_000);
  }
  // Never the host.
  r.on(10 * MIN);
  gang[0].send({ k: "vote", who: r.host.me });
  assert.ok(!r.room.s.vote || r.room.s.vote.came);
});

test("a vote: more than half of whoever can answer, never under three; new people can't; the host settles it", () => {
  const r = room();
  const [tuna, ...six] = ["BigTuna", "Mo", "Dee", "Kit", "Jo", "Bea", "Al"].map((n) => r.phone(n));
  r.start();
  r.on(6 * MIN);
  const late = r.phone("Zoe");
  tuna.send({ k: "say", x: "You’re all clowns" });
  const line = six[0].s.lines.at(-1).id;
  six[0].send({ k: "vote", who: tuna.me, line });
  const v = six[1].s.vote;
  assert.deepEqual([v.needs, v.of, v.about, v.you, v.by], [4, 7, "You’re all clowns", true, six[0].me]);
  assert.equal(late.s.vote.you, false);
  late.send({ k: "ballot", out: true });
  six[1].send({ k: "ballot", out: true });
  six[2].send({ k: "ballot", out: true });
  six[2].send({ k: "ballot", out: true });
  assert.ok(!six[1].s.vote.came, "one each, however often they press");
  six[3].send({ k: "ballot", out: true });
  assert.equal(six[1].s.vote.came, "out");
  assert.equal(tuna.s.you.by, "vote");
  assert.ok(!/"yes":|ballots|electors/.test(six[1].got.filter((t) => /"vote"/.test(t) && !/"came"/.test(t.slice(t.indexOf('"vote"')))).join("")), "nothing says how it's going");
  // The host, at once, either way.
  r.on(11 * MIN);
  six[0].send({ k: "vote", who: late.me });
  r.host.send({ k: "ballot", out: false });
  assert.equal(six[1].s.vote.came, "kept");
  // Three of you isn't enough to have one.
  const small = room();
  const [a, b] = [small.phone("Mo"), small.phone("Dee")];
  small.start();
  small.on(6 * MIN);
  a.send({ k: "vote", who: b.me });
  assert.equal(a.no.why, "vote-few");
  // Never over an open question.
  r.on(11 * MIN);
  r.ask("p1", six[0], six[1]);
  six[0].send({ k: "vote", who: six[5].me });
  assert.ok(six[1].s.vote.t >= six[1].s.calls[0].closes, "it waits for it");
});

test("vote-leader: whoever's taken out keeps their answers, and their row", () => {
  const r = room();
  const [mo, dee, kit, jo] = ["Mo", "Dee", "Kit", "Jo"].map((n) => r.phone(n));
  const id = mo.me;
  r.start();
  r.ask("p1", mo, dee);
  mo.send({ k: "a", q: "p1", a: "yes", b: 40 });
  r.on(6 * MIN);
  for (const p of [dee, kit, jo]) p.send(p === dee ? { k: "vote", who: mo.me } : { k: "ballot", out: true });
  assert.equal(dee.s.vote.came, "out");
  assert.ok(who(dee, "Mo").out);
  assert.equal(dee.s.calls[0].said.find((x) => x.who === id).bet, 40);
  assert.ok(r.phone("Zoe").s.calls[0].said.some((x) => x.who === id), "and somebody late has it too");
});

test("vote-dodge: leaving in the middle doesn't stop it, and coming back is to the page that says so", () => {
  const r = room();
  const [tuna, mo, dee, kit] = ["BigTuna", "Mo", "Dee", "Kit"].map((n) => r.phone(n, { ip: n }));
  r.start();
  r.on(6 * MIN);
  mo.send({ k: "vote", who: tuna.me });
  tuna.send({ k: "leave" });
  for (const p of [dee, kit]) p.send({ k: "ballot", out: true });
  assert.equal(mo.s.vote.came, "out");
  tuna.join();
  assert.equal(tuna.s.you.at, "out");
  assert.equal(r.phone("Brand New", { ip: "BigTuna" }).s.you.at, "asking");
});

test("vote-told: the phone it's about is sent the same as any other but that", () => {
  const r = room();
  const [tuna, mo, dee, kit] = ["BigTuna", "Mo", "Dee", "Kit"].map((n) => r.phone(n));
  r.start();
  r.on(6 * MIN);
  const [a, b] = [tuna.got.length, dee.got.length];
  mo.send({ k: "vote", who: tuna.me });
  dee.send({ k: "ballot", out: false });
  kit.send({ k: "say", x: "Pass the crisps" });
  tuna.send({ k: "vote", who: mo.me });
  assert.equal(tuna.no.why, "vote-soon", "asking for one of their own gets anyone's answer");
  const theirs = tuna.got.slice(a).filter((t) => !/"no":/.test(t));
  assert.ok(!/vote|ballot|remov/i.test(theirs.join("")), theirs.join(""));
  assert.deepEqual(theirs, dee.got.slice(b).filter((t) => !/"vote"/.test(t)), "to the byte");
  // Somebody who comes back in the middle is told no more.
  tuna.drop().join();
  assert.equal(tuna.s.vote, null);
  r.on(61_000);
  assert.equal(mo.s.vote.came, "kept");
  assert.equal(tuna.s.vote, null, "somebody the room kept never has to find out");
});

test("climb: one every two seconds, five high, half a minute's peace once you've hopped off, and the host can stop it", () => {
  const r = room();
  const six = ["Mo", "Dee", "Kit", "Jo", "Bea", "Al"].map((n) => r.phone(n));
  const [mo, ...rest] = six;
  mo.send({ k: "up", who: r.host.me });
  mo.send({ k: "up", who: rest[0].me });
  assert.equal(r.room.s.on[mo.me], r.host.me, "the second's too soon");
  for (const p of rest) (r.on(2_100), p.send({ k: "up", who: r.host.me }));
  assert.equal(Math.max(...Object.keys(r.room.s.on).map((id) => heightOf(r.room.s.on, id))) + 1, 5);
  r.host.send({ k: "down" });
  assert.ok(!Object.values(r.room.s.on).includes(r.host.me));
  for (let i = 0; i < 12; i++) (r.on(2_100), mo.send({ k: "up", who: r.host.me }));
  assert.notEqual(r.room.s.on[mo.me], r.host.me, "left alone for half a minute");
  r.on(8_000);
  mo.send({ k: "up", who: r.host.me });
  assert.equal(r.room.s.on[mo.me], r.host.me);
  mo.send({ k: "set", climb: false });
  assert.equal(r.room.s.meta.climb, true);
  r.host.send({ k: "set", climb: false });
  assert.deepEqual(mo.s.on, {});
  r.on(3_000);
  mo.send({ k: "up", who: r.host.me });
  assert.deepEqual(r.room.s.on, {});
});

test("code-posted: thirty phones in a minute, all typing; the host's three taps; who's left", () => {
  const r = room();
  const friends = names.slice(0, 5).map((n) => r.phone(n));
  r.start();
  r.on(6 * MIN);
  const mob = Array.from({ length: 30 }, (_, i) => {
    r.on(2_000);
    const p = r.phone(`Xq${"bcdfghjklmnpqrtvwxz"[i % 19]}${"aeiou"[i % 5]}${i}`);
    if (p.s.you?.at === "in") p.send({ k: "say", x: "follow me at foo.com" }).send({ k: "say", x: "lol who are you" });
    return p;
  });
  const inside = mob.filter((p) => p.s.you?.at === "in");
  assert.equal(inside.length, 25 - 6, "it's full at 25");
  assert.ok(mob.filter((p) => p.no?.why === "full").length > 0);
  assert.ok(!friends[0].s.lines.some((l) => /foo/.test(l.text)));
  r.host.send({ k: "set", door: "no" });
  r.host.send({ k: "set", type: false });
  r.host.send({ k: "out", who: r.host.s.who.filter((w) => !w.out && w.id !== r.host.me && r.now - w.came < 5 * MIN).map((w) => w.id) });
  assert.equal(here(r.host), 6);
  assert.ok(friends.every((f) => f.s.you.at === "in"));
  r.on(6_000);
  friends[0].send({ k: "say", x: "What was that" });
  assert.equal(r.host.s.lines.at(-1).text, "What was that", "friends go on talking");
  assert.equal(r.phone("Another").no.why, "shut");
  // Somebody who was here is still somebody who was here.
  friends[1].drop().join();
  assert.equal(friends[1].s.you.at, "in");
  // Asked first instead: each one's a card, and who comes in then can't type till the host says.
  r.host.send({ k: "set", door: "ask" });
  const gran = r.phone("Gran");
  assert.equal(gran.s.you.at, "asking");
  r.host.send({ k: "let", who: r.host.s.asks.at(-1).id, yes: true });
  assert.equal(gran.s.you.at, "in");
  assert.equal(gran.send({ k: "say", x: "Hello loves" }).no.why, "not-now");
  r.host.send({ k: "hush", who: gran.me, on: false });
  gran.send({ k: "say", x: "Hello loves" });
  assert.equal(r.host.s.lines.at(-1).text, "Hello loves");
});

test("one question a break: the host's own first one and the break's, named by phones that haven't heard of each other's", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
  r.host.send({ k: "start" });
  r.on(4_000);
  const [first, theirs] = [body("mine"), body("theirs", { at: breakOf("mine") + 6_000 })];
  r.host.send({ k: "q", first: true, body: first });
  mo.send({ k: "q", body: theirs });
  dee.send({ k: "q", body: theirs });
  assert.deepEqual(r.host.s.calls.map((c) => c.id), ["theirs"], "two phones have the same one: that's the break's");
  r.on(8_000);
  assert.deepEqual(r.host.s.calls.map((c) => c.id), ["theirs"], "and his, which only he had named, never opens on top of it");
  r.on(5 * 60_000);
  for (const p of [mo, dee]) p.send({ k: "q", body: body("next") });
  assert.equal(r.host.s.calls.length, 2, "the next break has its own");
});

test("a room holds twenty-five, or as many as it was told to", () => {
  for (const [holds, n] of [[undefined, 25], [100, 100]]) {
    const r = room({ holds });
    for (let i = r.room.s.people.length; i < n; i++) assert.equal(r.phone(`Guest ${i}`).no, null, `number ${i + 1}`);
    assert.equal(r.phone("Pia").no.why, "full");
    assert.deepEqual([r.room.found().here, r.room.found().full], [n, true]);
  }
});

test("a vote in a crowd: a quarter of it and more than said keep; most of a crowd never answers", () => {
  const r = room({ holds: 100 });
  const all = Array.from({ length: 80 }, (_, i) => r.phone(`Guest ${i}`));
  const troll = all[0];
  r.host.send({ k: "start" });
  r.on(6 * 60_000);
  all[1].send({ k: "vote", who: troll.me });
  assert.equal(r.host.s.vote.needs, 20, "of the eighty who could");
  for (const p of all.slice(2, 12)) p.send({ k: "ballot", out: false });
  for (const p of all.slice(12, 31)) p.send({ k: "ballot", out: true });
  assert.equal(r.host.s.vote.came, "out");
  // And a second one of them needn't wait ten minutes.
  r.on(2 * 60_000 + 1_000);
  all[1].send({ k: "vote", who: all[40].me });
  for (const p of all.slice(2, 27)) p.send({ k: "ballot", out: false });
  for (const p of all.slice(50, 72)) p.send({ k: "ballot", out: true });
  assert.equal(r.host.s.vote.came, undefined, "more said keep, so far");
  r.on(61_000);
  assert.equal(r.host.s.vote.came, "kept");
});

test("talk, in a crowd: whoever goes on typing waits twice as long each time, whoever's said one thing doesn't; a few friends never do", () => {
  const all = (n) => {
    const r = room({ holds: 100 });
    const [mo, dee] = [r.phone("Mo"), r.phone("Dee")];
    for (let i = 3; i < n; i++) r.phone(`Guest ${i}`);
    let [said, k] = [0, 0];
    // As often as five friends may, for five minutes, something new each time.
    for (let t = 0; t < 58; t++) {
      r.on(5_100);
      const was = r.host.s.lines.length;
      mo.send({ k: "say", x: `shouting number ${++k}` });
      said += r.host.s.lines.length - was;
    }
    dee.send({ k: "say", x: "good game everyone" });
    assert.equal(r.host.s.lines.at(-1).text, "good game everyone", "somebody else isn't slowed by it");
    return said;
  };
  assert.ok(all(5) >= 50, "among five friends, one every five seconds");
  assert.ok(all(25) >= 45, "and a friends' room that's full");
  const crowd = all(40);
  assert.ok(crowd >= 5 && crowd <= 12, `in a crowd of forty: ${crowd} in five minutes`);
});

test("talk, lobby-talk: five seconds between, a line long, no links, handles or long numbers, a hundred and twenty a night, and one that's stopped is told", () => {
  const r = room();
  const mo = r.phone("Mo");
  for (let i = 0; i < 20; i++) mo.closed ?? mo.send({ k: "say", x: `Shouting ${"abcdefghijklmnopqrst"[i]}` });
  assert.equal(r.host.s.lines.length, 1, "as fast as it can is one line");
  assert.equal(mo.no.why, "soon");
  assert.ok(mo.no.wait > 0 && mo.no.wait <= 5_000);
  const dee = r.phone("Dee");
  for (const x of ["go to foo.com", "https://x.y", "@bigtuna", "call 212 555 0147", "two one two five five five oh one four seven", "k y s", "ｋｙｓ", "kys", "", "   ", null, 7]) {
    r.on(5_100);
    assert.ok(dee.send({ k: "say", x }).no, JSON.stringify(x));
  }
  r.on(5_100);
  dee.send({ k: "say", x: "ha ho ".repeat(150) });
  assert.equal(r.host.s.lines.at(-1).text.length, 140);
  r.on(5_100);
  dee.send({ k: "say", x: `nooo${"o".repeat(900)} way!!!!!!!!` });
  assert.equal(r.host.s.lines.at(-1).text, "nooo", "a letter held down is three of it, and the rest was past the end");
  r.on(5_100);
  assert.equal(dee.send({ k: "say", x: "NOOO" }).no.why, "again", "the same again is said once");
  r.on(4 * 60_000);
  dee.send({ k: "say", x: "nooo" });
  assert.equal(r.host.s.lines.at(-1).text, "nooo", "and later on it's news again");
  r.on(5_100);
  dee.send({ k: "say", x: "Damn, he\n\n\ndropped   it‮" });
  assert.equal(r.host.s.lines.at(-1).text, "Damn, he dropped it");
  r.host.send({ k: "hush", who: dee.me, on: true });
  assert.equal(who(dee, "Dee").hush, true, "they're told");
  r.on(5_100);
  assert.equal(dee.send({ k: "say", x: "Why" }).no.why, "not-now");
  const kit = r.phone("Kit");
  for (let i = 0; i < 130; i++) (r.on(5_100), kit.send({ k: "say", x: `Again ${i}` }));
  assert.equal(r.room.s.lines.filter((l) => l.who === kit.me).length, 120);
  assert.equal(kit.no.why, "lots");
  assert.ok("text" in textOf("It’s 27-24 with 2:10 left, 4th and 12 at the 35"));
});

test("filter-closed: with the filter broken, nobody can type and no name's typed either", () => {
  const was = globalThis.String.prototype.normalize;
  let r;
  try {
    // Broken on purpose, in the one thing it can't do without.
    globalThis.String.prototype.normalize = () => {
      throw new Error("broken");
    };
    assert.equal(works(), false);
    r = room();
  } finally {
    globalThis.String.prototype.normalize = was;
  }
  assert.equal(r.host.s.meta.mute, true);
  assert.equal(who(r.host, "Quick Lake").id, r.host.me);
  const mo = r.phone("Mo");
  assert.equal(mo.send({ k: "say", x: "Hello" }).no.why, "not-now");
  assert.equal(r.room.s.lines.length, 0);
  r.start();
  r.ask("p1", r.host, mo);
  assert.equal(mo.s.calls.length, 1, "and the game goes on");
});

test("full, over, and the same phone twice", () => {
  const r = room();
  const all = names.map((n) => r.phone(n));
  assert.equal(here(r.host), 25);
  assert.equal(r.phone("Extra").no.why, "full");
  assert.ok(r.room.found().full);
  all[0].send({ k: "leave" });
  assert.equal(r.phone("Extra").s.you.at, "in");
  // The same phone in a second tab: the first gives up its seat, and nobody's counted twice.
  const mo = all[1];
  const old = mo.id;
  const got = r.ends.get(old);
  let shut = null;
  r.ends.set(old, { ...got, shut: (code) => (shut = code) });
  mo.join();
  assert.equal(shut, 4001);
  assert.equal(here(r.host), 25);
  r.host.send({ k: "end" });
  assert.equal(r.phone("Later").no.why, "over");
  // Its night's a bounded one.
  assert.ok(r.room.diesAt() - r.room.s.meta.opened <= 7 * 60 * MIN);
});

test("played back: the room keeps the time by itself, from the list it's handed", () => {
  const r = room({ mode: "back" });
  const mo = r.phone("Mo");
  const list = [0, 1, 2].map((i) => ({ body: body(`p${i}`), after: 30_000, quick: 4_000 }));
  mo.send({ k: "start", list, tail: 20_000 });
  assert.equal(r.room.s.meta.started, null);
  for (const bad of [{}, { list }, { list: [{ ...list[0], after: -1 }], tail: 1 }, { list: [list[0], list[0]], tail: 1 }, { list: Array(40).fill(list[0]), tail: 1 }]) r.host.send({ k: "start", ...bad });
  assert.equal(r.room.s.meta.started, null, "nothing that isn't a night");
  r.host.send({ k: "start", list, tail: 20_000 });
  const t0 = r.room.s.meta.started;
  assert.equal(mo.s.meta.run.list.length, 3);
  r.on(t0 + 29_900 - r.now);
  assert.equal(mo.s.calls.length, 0);
  r.on(200);
  assert.equal(mo.s.calls.length, 1);
  assert.equal(mo.s.calls[0].t, t0 + 30_000);
  // No phone opens one, however it asks.
  mo.send({ k: "q", body: body("p1") });
  mo.send({ k: "skip" });
  r.on(31_000);
  assert.equal(mo.s.calls.length, 1);
  r.on(4 * MIN);
  assert.equal(mo.s.calls.length, 3);
  assert.ok(mo.s.meta.ended);
  // Late, or back from no signal: the list and the clock are all it takes.
  assert.equal(r.phone("Zoe").no.why, "over");
});

test("trivia's run: each sets off as long after as they took to tap, the last with the stage to themselves, and it's never over three and a half seconds", () => {
  const near = (xs, ys) => xs.every((x, i) => Math.abs(x - ys[i]) <= 2);
  // Quick enough to be told as it was: the gaps are the real ones.
  const quick = runOf([600, 1_300, 2_900]);
  assert.ok(near(quick.at, [600, 1_300, 2_900]), quick.at.join());
  // Slower: squeezed, in proportion.
  const slow = runOf([1_000, 3_000, 9_000]);
  assert.ok(Math.abs((slow.at[2] - slow.at[1]) / (slow.at[1] - slow.at[0]) - 3) < 0.05, slow.at.join());
  for (const took of [[1], [4_000, 4_010], [900, 8_990, 9_000], [11_800, 11_900, 12_000], Array.from({ length: 25 }, (_, i) => 1_200 + i * 420), Array.from({ length: 25 }, () => 5_000)]) {
    const { at, whole } = runOf(took);
    assert.ok(whole <= 3_500, `${whole}`);
    assert.ok(at[0] >= 0 && at[0] <= 610, "nobody looks at a still pile for long");
    assert.ok(at.every((t, i) => !i || t >= at[i - 1]), "in the order they tapped");
    if (at.length > 1) assert.ok(at.at(-1) - at.at(-2) >= 500, `the last goes alone: ${at.slice(-2)}`);
  }
  assert.deepEqual(runOf([]), { at: [], whole: 0 });
});
