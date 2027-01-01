// People asking, in a room (docs/design-round/football-questions-spec.md, section 4), against the room itself (rooms/src/room.ts) on a clock that's ours: who's next, and what somebody could do to
// it. In a public room they're strangers: the line can't be filled, nobody gets ahead in it by leaving and coming back, a question can't be made to say anything, nobody's told who asked, and only the
// room says who did. What a phone makes of one at a break, by its plays: tests/ask-anybody.test.js; a whole game of it: tests/rooms-ask-night.test.js.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { room, body } = require("./fixtures/room-plain");
const { MOST } = jiti("../rooms/src/room.ts");
const { PAGE, ASKS } = jiti("../rooms/src/protocol.ts");
const { inOrder, IN_TIME_MS } = jiti("../src/lib/sports/ask-line.ts");

const MIN = 60_000;
const [LINE, FIRST, DRIVE, HOW, CATCH] = ["football-line", "football-first", "drive", "football-how", "football-catch"];
const KINDS = [LINE, FIRST, DRIVE, HOW];
const names = "Mo Dee Kit Jo Bea Al Noor Lena Omar Tess Ravi Coop Mina Dex Ivy Hank Zoe Gus Nia Leo Fern Abe Wren Sol Uma Ned Pip Ora Roy Sue Tia Val Wes Yan Zed".split(" ");
const v = { join: { v: PAGE } };

/** A room that's on, with so many in it, each on a connection of their own and a second apart. */
function on(n, o = {}) {
  const r = room(o);
  if (r.host) (r.host.drop(), r.host.join({ v: PAGE }));
  const all = r.host ? [r.host] : [];
  while (all.length < n) (r.on(1_000), all.push(r.phone(names[all.length - (r.host ? 1 : 0)] ?? `Kid ${String.fromCharCode(65 + (all.length % 26))}${String.fromCharCode(65 + ((all.length / 26) | 0))}`, { ...v, key: `phone${all.length}` })));
  r.start(...all.slice(0, Math.max(2, Math.ceil(n / 10))));
  assert.ok(r.room.s.meta.started, "it's on");
  return { r, all };
}
const want = (p, kind, man) => p.send({ k: "want", kind, ...(man && { man }) });
let breaks = 0;
/** A break now, named by these phones as the one at the head of the line, which opens and shuts; `as`: whose it's said to be. What the room opened. */
function brk(r, all, { as = (s) => inOrder(s.wants ?? [], r.now + IN_TIME_MS)[0]?.id, by = all.slice(0, Math.max(2, Math.ceil(all.length / 10))), more = {}, shut = true } = {}) {
  const at = r.now;
  const id = `40187313${7000 + breaks++}`;
  r.on(9_000);
  for (const p of by) {
    const w = as(p.s);
    const kind = p.s.wants?.find((x) => x.id === w)?.kind ?? LINE;
    p.send({ k: "q", body: body(id, { at, kind, ...more }), ...(w && { want: w }) });
  }
  r.on(1_000);
  const c = all[0].s.calls.find((x) => x.id === id);
  // (The next break's another: room.ts holds one to every four minutes.)
  if (shut) r.on(5 * MIN);
  return c;
}
const line = (p) => (p.s.wants ?? []).map((w) => w.kind);
const nameOf = (p, id) => p.s.who.find((w) => w.id === id)?.name;
const whose = (p, c) => (c.by?.who ?? []).map((id) => nameOf(p, id));

// ---- who's next ----

test("two of them take turns without being told to", () => {
  const { r, all: [sam, mo] } = on(2);
  const got = [];
  for (let i = 0; i < 6; i++) {
    want(sam, LINE), want(mo, FIRST);
    got.push(whose(sam, brk(r, [sam, mo]))[0]);
  }
  assert.deepEqual(got, ["Sam", "Mo", "Sam", "Mo", "Sam", "Mo"]);
});

test("twelve who always want one: everybody's had theirs before anybody has a second", () => {
  const { r, all } = on(12);
  const got = [];
  for (let i = 0; i < 24; i++) {
    // One each of a kind and a man nobody else has asked about, so that none of them are together.
    for (const [k, p] of all.entries()) want(p, CATCH, String(4_000_000 + k));
    got.push(whose(all[0], brk(r, all))[0]);
  }
  assert.equal(new Set(got.slice(0, 12)).size, 12);
  assert.deepEqual(got.slice(12), got.slice(0, 12), "and round again in the same order");
});

test("a hundred: the same one's asked together, so nobody's ever forty back", () => {
  const { r, all } = on(100, { lobby: true });
  for (const [k, p] of all.entries()) want(p, KINDS[k % 4]);
  const s = all[7].s;
  assert.deepEqual(s.wants.map((w) => w.n), [25, 25, 25, 25]);
  for (let i = 0; i < 4; i++) assert.equal(brk(r, all).by.n, 25);
  assert.deepEqual(all[7].s.wants, [], "all hundred have had theirs in four");
});

test("it's whoever's gone longest: since one of theirs came up, or since they came in; and level, whoever asked first", () => {
  const { r, all: [sam, mo, dee] } = on(3);
  // Mo asks first, and Sam's been there longer.
  want(mo, FIRST), want(sam, LINE), want(dee, HOW);
  assert.deepEqual(line(dee), [LINE, FIRST, HOW]);
  brk(r, [sam, mo, dee]);
  // Sam's had one: he's behind both of them now, and behind somebody who came after it began.
  const kit = r.phone("Kit", v);
  want(sam, LINE), want(kit, DRIVE);
  assert.deepEqual(line(mo), [FIRST, HOW, LINE, DRIVE]);
});

test("asked with somebody, it goes at the earliest turn any of them had, and it's all of their turns", () => {
  const { r, all: [sam, mo, dee] } = on(3);
  want(sam, LINE), brk(r, [sam, mo, dee]);
  want(sam, LINE), want(dee, FIRST), want(mo, LINE);
  assert.deepEqual(line(dee), [LINE, FIRST], "Mo's never had one, so Sam's goes when Mo's would have");
  const c = brk(r, [sam, mo, dee]);
  assert.deepEqual(whose(dee, c), ["Mo", "Sam"], "whoever's turn it was is named first");
  want(mo, HOW);
  assert.deepEqual(line(dee), [FIRST, HOW]);
});

test("one that's taken off the line before its break: its next is whoever's after it, and nobody loses their place", () => {
  const { r, all: [sam, mo, dee] } = on(3);
  want(sam, LINE), want(mo, FIRST), want(dee, HOW);
  sam.send({ k: "unwant" });
  assert.deepEqual(line(mo), [FIRST, HOW]);
  // And asked for another, it's where it was.
  want(sam, DRIVE), want(sam, HOW);
  assert.deepEqual(line(mo), [HOW, FIRST]);
  assert.deepEqual(mo.s.wants[0].who.map((id) => nameOf(mo, id)), ["Sam", "Dee"]);
  assert.equal(whose(mo, brk(r, [sam, mo, dee]))[0], "Sam");
});

test("asked before the break it's in for it; asked once the ads are on, it waits for the next, and every phone can tell", () => {
  const { r, all: [sam, mo] } = on(2);
  want(mo, FIRST);
  const at = r.now;
  r.on(IN_TIME_MS + 500);
  want(sam, LINE);
  // He's ahead of Mo from here on; at this break he wasn't in it.
  assert.deepEqual(line(mo), [LINE, FIRST]);
  assert.deepEqual(inOrder(mo.s.wants, at + IN_TIME_MS).map((w) => w.kind), [FIRST]);
  r.on(1_000);
  for (const [p, w] of [[sam, mo.s.wants[0].id], [mo, mo.s.wants[0].id]]) p.send({ k: "q", body: body("401873138001", { at, kind: LINE }), want: w });
  r.on(1_000);
  assert.equal(sam.s.calls.at(-1).by, undefined, "the room puts nobody's name on one that wasn't in time");
  assert.equal(sam.s.wants.length, 2, "and neither's lost their turn");
});

test("a break named by phones that heard of an ask at different times opens once, as most of them have it", () => {
  const { r, all } = on(5);
  const [sam, mo, dee, kit, jo] = all;
  want(mo, FIRST);
  const at = r.now;
  r.on(9_000);
  const w = sam.s.wants[0].id;
  kit.send({ k: "q", body: body("401873138002", { at, kind: LINE }) });
  sam.send({ k: "q", body: body("401873138002", { at, kind: FIRST }), want: w });
  for (const p of [mo, dee, jo]) p.send({ k: "q", body: body("401873138002", { at, kind: FIRST }), want: w });
  r.on(3_000);
  const mine = dee.s.calls.filter((c) => c.id === "401873138002");
  assert.equal(mine.length, 1);
  assert.deepEqual([mine[0].body.kind, whose(dee, mine[0])], [FIRST, ["Mo"]]);
});

// ---- going, and coming back ----

test("they leave and theirs goes with them; others who asked it keep it; back within two minutes it's where it was", () => {
  const { r, all: [sam, mo, dee] } = on(3);
  want(sam, LINE), want(mo, FIRST), want(dee, LINE);
  sam.drop();
  assert.deepEqual(line(mo), [FIRST, LINE], "it's Dee's now, and at hers");
  assert.deepEqual(mo.s.wants[1].who.map((id) => nameOf(mo, id)), ["Dee"]);
  r.on(100_000);
  sam.join(v.join);
  assert.deepEqual(line(mo), [LINE, FIRST]);
  assert.ok(sam.s.yours?.id, "and he's told it's his still");
  sam.send({ k: "leave" });
  r.on(2 * MIN + 1_000);
  sam.join(v.join);
  assert.deepEqual(line(mo), [FIRST, LINE]);
  assert.equal(sam.s.yours?.id, undefined);
  // A phone in a pocket hasn't gone anywhere.
  mo.send({ k: "away", on: true });
  r.on(10 * MIN);
  assert.deepEqual(line(dee), [FIRST, LINE]);
});

test("nobody gets ahead by leaving and coming back as somebody else", () => {
  const { r, all } = on(4, { lobby: true });
  const [mo, dee, kit, jo] = all;
  for (const [p, k] of [[mo, LINE], [dee, FIRST], [kit, HOW], [jo, DRIVE]]) want(p, k);
  brk(r, all);
  // Mo's had his. He's back with another name and another key, on the same connection or on another: last, either way.
  mo.send({ k: "leave" });
  for (const ip of [mo.ip, "another"]) {
    const again = r.phone(`Moe ${ip.length > 6 ? "A" : "B"}`, { ...v, ip });
    want(again, LINE);
    assert.deepEqual(line(dee), [FIRST, HOW, DRIVE, LINE]);
    again.send({ k: "leave" });
    r.on(2 * MIN + 1_000);
  }
});

test("one connection's eight phones have one turn between them, among strangers; at a friend's house everybody has their own", () => {
  const { r, all } = on(4, { lobby: true });
  r.on(20_000);
  const gang = [];
  for (let i = 0; i < 6; i++) (r.on(5_000), gang.push(r.phone(`Gang ${"ABCDEFGH"[i]}`, { ...v, ip: "den" })));
  for (const [i, p] of gang.entries()) want(p, CATCH, String(77_000 + i));
  // The rest come after all of them.
  const late = [r.phone("Ava", v), r.phone("Bo", v)];
  for (const [i, p] of late.entries()) want(p, KINDS[i]);
  const got = [];
  for (let i = 0; i < 3; i++) got.push(brk(r, [...all, ...gang, ...late]).body.kind);
  assert.deepEqual(got, [CATCH, LINE, FIRST], "one of the den's, then both of whoever came last");

  const h = on(1).r;
  const sofa = ["Mo", "Dee"].map((x) => h.phone(x, { ...v, ip: "home" }));
  for (const [i, p] of sofa.entries()) want(p, KINDS[i]);
  const late2 = h.phone("Kit", v);
  want(late2, HOW);
  assert.deepEqual([0, 1, 2].map(() => brk(h, [h.host, ...sofa, late2]).body.kind), [LINE, FIRST, HOW]);
});

// ---- filling it, and being a nuisance ----

test("one waiting each, however many they send", () => {
  const { r, all: [sam, mo] } = on(2);
  for (const k of KINDS) want(mo, k);
  assert.deepEqual(line(sam), [HOW]);
  for (let i = 0; i < 30; i++) (r.on(300), want(mo, HOW));
  assert.equal(sam.s.wants[0].n, 1);
  // Asked again with one of theirs up and open: that's the next one, and it's only one.
  brk(r, [sam, mo], { shut: false });
  want(mo, LINE), want(mo, FIRST);
  assert.deepEqual(line(sam), [FIRST]);
});

test("ten a game each, and forty from one connection in a public room: then it's no, and nobody else hears a thing", () => {
  const { r, all: [sam, mo] } = on(2);
  for (let i = 0; i < 40; i++) (r.on(1_000), want(mo, KINDS[i % 4]));
  assert.equal(mo.no?.why, "lots");
  assert.equal(r.room.s.people.find((p) => p.name === "Mo").asks, MOST.asks);
  const heard = sam.got.length;
  for (let i = 0; i < 10; i++) (r.on(1_000), want(mo, KINDS[i % 4]));
  assert.equal(sam.got.length, heard, "the rest aren't told of what didn't happen");
  // Off and on again is counted the same: there's nothing to take back that wasn't asked.
  const l = on(3, { lobby: true });
  const den = [];
  for (let i = 0; i < 6; i++) (l.r.on(5_000), den.push(l.r.phone(`Den ${"ABCDEFGH"[i]}`, { ...v, ip: "den" })));
  let took = 0;
  for (let i = 0; i < 60; i++) {
    const p = den[i % 6];
    l.r.on(1_000);
    want(p, KINDS[i % 4]);
    if (!p.no) took++;
    p.send({ k: "unwant" });
  }
  assert.equal(took, MOST.askLine);
  want(l.all[0], LINE);
  assert.deepEqual(line(l.all[1]), [LINE], "and nobody else's is shut for it");
});

test("the line can't be filled: everybody in a full room asking for something of their own, and whoever's there longest is still first", () => {
  const { r, all } = on(60, { lobby: true });
  for (const [i, p] of all.slice(1).entries()) want(p, CATCH, String(9_000 + i));
  want(all[0], HOW);
  assert.equal(line(all[5])[0], HOW);
  assert.ok(JSON.stringify({ wants: all[5].s.wants }).length < 12_000, "and what it comes to on the line is small");
  brk(r, all);
  assert.equal(all[5].s.wants.length, 59);
});

// ---- making one say something ----

test("nothing anybody sends is in it: a kind there is, and a number", () => {
  const { r, all: [sam, mo] } = on(2);
  const bad = [
    { kind: "You all stink" }, { kind: "" }, { kind: 7 }, { kind: null }, { kind: ["drive"] }, { kind: "football-opensesame" }, { kind: "__proto__" }, { kind: "constructor" },
    { kind: CATCH, man: "Bo Nix" }, { kind: CATCH, man: "espn:4426338 hi" }, { kind: CATCH, man: "1".repeat(40) }, { kind: CATCH, man: { a: 1 } }, { kind: CATCH, man: -4 },
    // Basketball's, in a room that's on football.
    { kind: "basketball-three" },
  ];
  for (const x of bad) {
    mo.send({ k: "want", ...x });
    assert.deepEqual(sam.s.wants ?? [], [], JSON.stringify(x));
  }
  // And whatever else is sent with one that's good is left behind.
  mo.send({ k: "want", kind: CATCH, man: "4426338", text: "RUDE WORDS", name: "RUDE WORDS", by: [sam.me], n: 99, t: 1, turns: [[1, 0]] });
  const all = sam.got.filter((t) => t.includes("wants")).join("");
  assert.ok(!all.includes("RUDE"));
  assert.deepEqual(Object.keys(sam.s.wants[0]).sort(), ["id", "kind", "man", "n", "turns", "who"]);
  assert.equal(sam.s.wants[0].n, 1);
  assert.ok(!JSON.stringify(r.room.s.wants).includes("RUDE"));
});

test("no phone can say who's asking: the room has it from its own line, or it's nobody's", () => {
  const { r, all: [sam, mo, dee] } = on(3);
  want(mo, LINE);
  const at = r.now;
  r.on(9_000);
  for (const p of [sam, dee]) p.send({ k: "q", body: body("401873138010", { at, by: [mo.me], from: "Mo" }), by: { n: 3, who: [dee.me, mo.me] }, want: "w999" });
  r.on(1_000);
  const c = sam.s.calls.at(-1);
  assert.equal(c.by, undefined);
  assert.deepEqual(line(sam), [LINE], "and Mo's is where it was");
  // Two of them can't put one of their own ahead of his, either: it opens, as it's a question like any, with nobody's name to it.
  r.on(5 * MIN);
  want(dee, HOW);
  const hers = mo.s.wants.find((w) => w.kind === HOW).id;
  const c2 = brk(r, [sam, mo, dee], { as: () => hers, by: [sam, dee] });
  assert.deepEqual([c2.by, line(sam)], [undefined, [LINE, HOW]]);
});

test("one about somebody can be waited past, when it's the other side's ball: it's next again after, and no other can be passed by", () => {
  const { r, all: [sam, mo, dee] } = on(3);
  want(sam, CATCH, "4426338"), want(mo, LINE), want(dee, HOW);
  const of = (kind) => (s) => s.wants.find((w) => w.kind === kind)?.id;
  assert.equal(brk(r, [sam, mo, dee], { as: of(HOW) }).by, undefined, "Mo's couldn't be gone past");
  assert.deepEqual(whose(sam, brk(r, [sam, mo, dee], { as: of(LINE) })), ["Mo"]);
  assert.deepEqual(line(mo), [CATCH, HOW]);
});

// ---- among strangers, how many and never who ----

test("in a public room nobody's told who: not in the line, not on the question, whoever reads what was sent", () => {
  const { r, all } = on(12, { lobby: true });
  const [mo, dee, ...rest] = all;
  const sent = () => all.map((p) => p.got.length);
  const from = sent();
  want(mo, LINE), want(dee, HOW);
  const c = brk(r, all);
  for (const [i, p] of rest.entries()) {
    const told = p.got.slice(from[i + 2]).map((t) => JSON.parse(t));
    for (const o of told) {
      for (const w of o.wants ?? []) assert.ok(!("who" in w) && !("some" in w) && ![mo.me, dee.me].some((id) => JSON.stringify(w).includes(`"${id}"`)), JSON.stringify(w));
      for (const x of o.calls ?? []) assert.ok(!x.by?.who && !x.by?.some, JSON.stringify(x.by));
      // And nothing in it is a time that's only one person's: when they came in, or last had a turn.
      const came = new Set(p.s.who.map((w) => w.came));
      for (const w of o.wants ?? []) for (const t of w.turns) assert.ok(!came.has(t[1]));
      assert.equal("yours" in o, false, "nor that it's somebody's");
    }
  }
  assert.deepEqual(c.by, { n: 1 });
  // Whoever it is knows it's theirs, and that's between them and the room.
  assert.ok(mo.s.yours.calls.includes(c.id));
  assert.equal(mo.s.yours.id, undefined);
  assert.equal(dee.s.yours.id, dee.s.wants[0].id);
  // Three of them, and there are a few faces to go with the number, as there are on the chips.
  for (const p of rest.slice(0, 7)) want(p, FIRST);
  const w = mo.s.wants.find((x) => x.kind === FIRST);
  assert.deepEqual([w.n, w.some.length], [7, 3]);
});

test("whoever's been silenced there doesn't find out by asking, and their face isn't put to one", () => {
  const { r, all } = on(8, { lobby: true });
  r.room.silenced(r.room.s.people[0].id, r.now);
  for (const p of all.slice(0, 3)) want(p, LINE);
  const w = all[5].s.wants[0];
  assert.deepEqual([w.n, w.some], [3, undefined], "two that can be shown isn't a few");
  want(all[3], LINE);
  assert.ok(!all[5].s.wants[0].some.includes(all[0].me));
  assert.equal(all[0].s.yours.id, w.id);
});

// ---- shut ----

test("removed, or hushed: theirs goes, and they can't ask; let back in, they can", () => {
  const { r, all: [sam, mo, dee] } = on(3);
  want(mo, LINE), want(dee, FIRST);
  sam.send({ k: "hush", who: mo.me, on: true });
  assert.deepEqual(line(sam), [FIRST]);
  want(mo, HOW);
  assert.deepEqual([mo.no?.why, line(sam)], ["shut", [FIRST]]);
  sam.send({ k: "out", who: [dee.me] });
  assert.deepEqual(line(sam), []);
  want(dee, LINE);
  assert.deepEqual(line(sam), []);
  sam.send({ k: "hush", who: mo.me, on: false });
  want(mo, HOW);
  assert.deepEqual(line(sam), [HOW]);
});

test("only on a live game, once it's on and till it's over; and a page is told whether this room takes any", () => {
  const r = room();
  const mo = r.phone("Mo", v);
  want(mo, LINE);
  assert.deepEqual([mo.s.wants ?? [], mo.s.meta.asks], [[], true]);
  r.start();
  want(mo, LINE);
  assert.equal(mo.s.wants.length, 1);
  r.host.send({ k: "end" });
  want(mo, FIRST);
  assert.deepEqual(line(mo), [LINE]);
  const back = room({ mode: "back" });
  const jo = back.phone("Jo", v);
  back.host.send({ k: "start", list: [], tail: 10_000 });
  back.on(5_000);
  want(jo, LINE);
  assert.deepEqual([jo.s.wants ?? [], jo.s.meta.asks], [[], undefined]);
});

test("one that's called off gives them their turn back", () => {
  const { r, all: [sam, mo] } = on(2);
  want(sam, LINE);
  const c = brk(r, [sam, mo], { shut: false });
  for (const p of [sam, mo]) p.send({ k: "off", q: c.id, why: "back" });
  want(mo, FIRST), want(sam, LINE);
  assert.deepEqual(line(mo), [LINE, FIRST]);
});

test("a room that's slept has the line it had", () => {
  const { r, all: [sam, mo] } = on(2);
  want(sam, LINE), want(mo, FIRST);
  brk(r, [sam, mo]);
  want(sam, HOW);
  r.sleep();
  r.on(1_000);
  sam.drop(), sam.join(v.join);
  assert.deepEqual(line(sam), [FIRST, HOW]);
});

// ---- yesterday's page beside today's ----

test("phones with a page from before asks: among friends whoever knows of the line is waited for a moment, and theirs is the one that's asked", () => {
  const r = room();
  const [mo, dee] = [r.phone("Mo", { join: { v: 2 } }), r.phone("Dee", v)];
  r.start();
  want(dee, HOW);
  const at = r.now;
  r.on(8_500);
  // Both of the old ones say ours, first.
  for (const p of [r.host, mo]) p.send({ k: "q", body: body("401873138020", { at, kind: FIRST }) });
  assert.equal(mo.s.calls.length, 0);
  r.on(1_000);
  dee.send({ k: "q", body: body("401873138020", { at, kind: HOW }), want: dee.s.wants[0].id });
  assert.deepEqual([mo.s.calls[0].body.kind, whose(dee, mo.s.calls[0])], [HOW, ["Dee"]]);
  // And if it never says anything, it's theirs after six seconds.
  r.on(5 * MIN);
  want(dee, HOW);
  const t = r.now;
  r.on(8_500);
  for (const p of [r.host, mo]) p.send({ k: "q", body: body("401873138021", { at: t, kind: FIRST }) });
  r.on(7_000);
  assert.deepEqual([mo.s.calls.length, mo.s.calls.at(-1).by, line(dee)], [2, undefined, [HOW]]);
  // With nobody waiting there's nothing to wait for.
  dee.send({ k: "unwant" });
  r.on(5 * MIN);
  for (const p of [r.host, mo]) p.send({ k: "q", body: body("401873138022", { at: r.now, kind: FIRST }) });
  assert.equal(mo.s.calls.length, 3);
  assert.ok(ASKS > 2);
});
