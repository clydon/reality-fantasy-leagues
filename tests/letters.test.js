// The four letters on a couch's own watch along (src/lib/letters.ts), and what keeps them from being tried till they work and the talk from being filled
// (src/lib/server/letters-gate.ts). No browser, no server; somebody trying each of it on the real routes is scripts/dev-test/check-letters.js's.
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });

const { isLobbys, isOurs, isPartys, tidyLetters } = jiti("../src/lib/letters.ts");
const { Door, HOW_MANY, Made, newLetters, newLobbyLetters, Talk, whence } = jiti("../src/lib/server/letters-gate.ts");
const { LETTERS } = jiti("../rooms/src/protocol.ts");
const { codeOk } = jiti("../rooms/src/filter.ts");
const { NEW_DESIGN_PREFIXES } = jiti("../src/new/routes.ts");
const { OLD_PAGES } = jiti("../src/lib/old-addresses.ts");

/** The same letters every time: a small generator with a seed (mulberry32). */
const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;

// The server's own rule for a party's address, read from the file it's set by: change it there and this says so.
const rule = (() => {
  const m = /path_regexp (\S+)/.exec(fs.readFileSync(path.join(__dirname, "..", "scripts", "server", "Caddyfile"), "utf8"));
  assert.ok(m, "the Caddyfile has its rule for a room's letters");
  return new RegExp(m[1]);
})();

test("an address is a party's or ours, never both: the server's own rule never matches ours, and always a party's", () => {
  const random = seeded(7);
  for (let i = 0; i < 5000; i++) {
    const ours = newLetters(random);
    assert.ok(isOurs(ours) && !isPartys(ours), ours);
    for (const x of [ours, ours.toLowerCase(), ours[0] + ours.slice(1).toLowerCase()]) assert.equal(rule.test(`/${x}`), false, x);
    const partys = Array.from({ length: 4 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join("");
    assert.ok(isPartys(partys) && !isOurs(partys), partys);
    for (const x of [partys, partys.toLowerCase()]) assert.equal(rule.test(`/${x}`), true, x);
    // A private lobby's: neither, and it comes to the app as a couch's does.
    const lobbys = newLobbyLetters(random);
    assert.ok(isLobbys(lobbys) && !isOurs(lobbys) && !isPartys(lobbys) && !isLobbys(ours) && !isLobbys(partys), lobbys);
    for (const x of [lobbys, lobbys.toLowerCase()]) assert.equal(rule.test(`/${x}`), false, x);
    assert.equal(tidyLetters(`https://gameyourshow.com/${lobbys.toLowerCase()}`), lobbys);
  }
  // Every letter there is, first: whichever it is, only one of the two can have it.
  for (const first of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") for (const rest of ["KRM", "TWX", "BCD"]) assert.ok(!(isOurs(first + rest) && rule.test(`/${first}${rest}`)), first + rest);
});

test("no page of the app's, now or before, can be anybody's letters", () => {
  const pages = [...NEW_DESIGN_PREFIXES.map((p) => p.slice(1)), ...OLD_PAGES, "play", "api", "was", "b", "r"];
  for (const p of pages) assert.equal(isOurs(p.toUpperCase()) || isLobbys(p.toUpperCase()), false, p);
});

test("the app has them at the top of the site, after every page of its own", () => {
  const said = /fallback: \[\{ source: "([^"]+)", destination: "\/letters\/:letters" \}\]/.exec(fs.readFileSync(path.join(__dirname, "..", "next.config.ts"), "utf8"));
  assert.equal(said?.[1], "/:letters([A-Za-z0-9]{4})");
  assert.ok(fs.existsSync(path.join(__dirname, "..", "src", "app", "(new)", "letters", "[letters]", "page.tsx")));
});

test("nothing anybody would read into them, and about 23,000 there are", () => {
  assert.equal(HOW_MANY, 4 * 18 ** 3);
  const random = seeded(11);
  const seen = new Set();
  for (let i = 0; i < 5000; i++) seen.add(newLetters(random));
  assert.ok(seen.size > 4000, `${seen.size} different ones in 5,000`);
  // The party's own list of what three letters can't be, asked of ours.
  for (const x of seen) assert.ok(codeOk(`T${x.slice(1)}`), x);
});

test("typed small, with a space, a whole address pasted, an O for a Q and an I for an L", () => {
  for (const x of ["AKRM", "akrm", " Akrm ", "a k r m", "https://www.gameyourshow.com/AKRM", "gameyourshow.com/akrm?from=text", "https://gameyourshow.com/AKRM#x"]) assert.equal(tidyLetters(x), "AKRM", x);
  assert.equal(tidyLetters("ako1"), "AKQL");
  assert.equal(tidyLetters("AK"), "AK", "half of it is half of it");
  for (const x of ["", "%27OR", "1234", "<b>"]) assert.equal(isOurs(tidyLetters(x)), false, x);
});

test("five wrong ones in ten minutes and that address waits, twice as long each time, to an hour", () => {
  const door = new Door();
  let now = 1e12;
  const waits = [];
  for (let round = 0; round < 9; round++) {
    for (let i = 0; i < 4; i++) assert.equal(door.wrong("a", now), 0);
    waits.push(door.wrong("a", now) / MIN);
    assert.equal(door.wait("a", now + SEC), waits.at(-1) * MIN - SEC);
    assert.equal(door.wait("b", now), 0, "nobody else waits for it");
    now += waits.at(-1) * MIN;
    assert.equal(door.wait("a", now), 0);
  }
  assert.deepEqual(waits, [1, 2, 4, 8, 16, 32, 60, 60, 60]);
  // Four, and then ten minutes of nothing: a slip of the thumb now and then never waits.
  const slow = new Door();
  for (let i = 0; i < 40; i++) assert.equal(slow.wrong("a", 1e12 + i * 3 * MIN), 0);
  // An hour with nothing wrong, and it's a stranger again.
  const later = new Door();
  for (let i = 0; i < 5; i++) later.wrong("a", 1e12);
  for (let i = 0; i < 4; i++) later.wrong("a", 1e12 + MIN + HOUR + SEC);
  assert.equal(later.wrong("a", 1e12 + MIN + HOUR + SEC) / MIN, 1);
});

test("a whole three-hour game of trying is one chance in five hundred of one couch's", () => {
  const door = new Door();
  let tries = 0;
  for (let now = 1e12; now < 1e12 + 3 * HOUR; ) {
    const wait = door.wait("a", now);
    now += wait;
    if (!wait) {
      door.wrong("a", now);
      tries++;
    }
  }
  assert.ok(tries <= 45, `${tries} tries`);
  assert.ok(tries / HOW_MANY < 1 / 500);
});

test("eight new accounts an hour from one address", () => {
  const made = new Made(8);
  for (let i = 0; i < 8; i++) {
    assert.equal(made.may("a", 1e12 + i * MIN), true);
    made.one("a", 1e12 + i * MIN);
  }
  assert.deepEqual([made.may("a", 1e12 + 10 * MIN), made.may("b", 1e12 + 10 * MIN), made.may("a", 1e12 + HOUR + SEC)], [false, true, true]);
});

test("counted as they're asked for, not as they're made: sixty at once are ten; one that wasn't made is given back, and one nobody ever says of is too, in a minute", () => {
  const made = new Made(10);
  const t = 1e12;
  assert.equal(Array.from({ length: 60 }, () => made.take("a", t)).filter(Boolean).length, 10);
  assert.equal(made.take("b", t), true, "another address has its own");
  made.back("a", t);
  assert.deepEqual([made.take("a", t), made.take("a", t)], [true, false]);
  for (let i = 0; i < 4; i++) made.keep("a", t + SEC);
  assert.equal(Array.from({ length: 60 }, () => made.take("a", t + 61 * SEC)).filter(Boolean).length, 6, "four were made, and the six nobody said of are back");
  assert.equal(made.may("a", t + HOUR - SEC), true);
  made.keep("c", t);
  assert.equal(made.may("c", t) && !new Made(1).back("c", t), true, "one that was never taken counts, and giving back none is nothing");
});

test("a private lobby's letters are never ones somebody would read a word into: every one there is", () => {
  const { newLobbyLetters } = jiti("../src/lib/server/letters-gate.ts");
  const { LOBBYS } = jiti("../src/lib/letters.ts");
  /** Asked for exactly these, by what chance would have to say: whether it deals them. */
  const deals = (four) => {
    let i = 0;
    try {
      newLobbyLetters(() => {
        if (i > 3) throw new Error("not those");
        return (LOBBYS.indexOf(four[i++]) + 0.5) / LOBBYS.length;
      });
      return true;
    } catch {
      return false;
    }
  };
  for (const x of ["SHTS", "SHVT", "CVNT", "KVNT", "NGRS", "NZSM", "FVCK", "FCKS", "SCVM", "SLTS", "SPCS", "RPST", "WHRS", "SVCK", "KKSK", "BSTD"]) assert.equal(deals(x), false, x);
  for (const x of ["KSRM", "SBNQ", "WVQH", "VHWP", "TSPR"]) assert.equal(deals(x), true, x);
  let all = 0;
  for (const a of LOBBYS) for (const b of LOBBYS) for (const c of LOBBYS) for (const d of LOBBYS) if (/[SV]/.test(a + b + c + d) && deals([a, b, c, d])) all++;
  assert.ok(all > 40_000, `${all}, and an evening's lobbies want plenty`);
});

test("letters are cut before they're read: a hundred thousand question marks are no time at all", () => {
  const { tidyLetters } = jiti("../src/lib/letters.ts");
  const t = Date.now();
  assert.equal(tidyLetters(`${"?".repeat(200_000)}\nx`), "");
  assert.ok(Date.now() - t < 200);
  assert.equal(tidyLetters("https://www.gameyourshow.com/akrm?x=1"), "AKRM");
});

test("an address is Caddy's word for it, and an IPv6 one its home's half", () => {
  const of = (x) => whence(new Headers(x === null ? {} : { "x-forwarded-for": x }));
  assert.equal(of("203.0.113.9"), "203.0.113.9");
  assert.equal(of("2001:db8:1:2:aaaa::1"), of("2001:db8:1:2:bbbb:cccc:dddd:eeee"));
  assert.notEqual(of("2001:db8:1:2::1"), of("2001:db8:1:3::1"));
  assert.equal(of("::ffff:203.0.113.9"), "::ffff:203.0.113.9");
  assert.equal(of(null), "?", "none said: everybody with none is one");
});

test("typing: a line every five seconds, slower with nobody answering, and never the same thing twice running", () => {
  const talk = new Talk();
  let now = 1e12;
  const say = (who, text) => {
    const no = talk.may("n", who, text, now);
    if (!no) talk.said("n", who, text, now);
    return no;
  };
  assert.equal(say("dev", "hi"), null);
  assert.deepEqual(say("dev", "two"), { wait: 5 * SEC });
  now += 5 * SEC;
  assert.deepEqual(say("dev", "HI"), { again: true });
  assert.equal(say("dev", "two"), null);
  now += 5 * SEC;
  assert.equal(say("dev", "three"), null);
  const waits = [];
  for (let i = 0; i < 8; i++) {
    const { wait } = say("dev", `more ${i}`);
    waits.push(wait / SEC);
    now += wait;
    assert.equal(say("dev", `more ${i}`), null);
  }
  assert.deepEqual(waits, [10, 20, 40, 80, 120, 120, 120, 120]);
  // Another night, or somebody else, is another count.
  assert.equal(talk.may("other", "dev", "hi", now), null);
  assert.equal(talk.may("n", "casey", "hi", now), null);
  // Sam answers him, and he's as he was: and may say again what he'd said.
  talk.said("n", "sam", "alright", now);
  now += 5 * SEC;
  assert.equal(say("dev", "more 7"), null);
});
