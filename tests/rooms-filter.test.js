// What a room won't pass on, and what it must (rooms/src/filter.ts): the user, 2026-12-25, "we should censor hate speech and slurs (I'm not worried about
// swearing)". Both lists are encoded, since the repo's public: Buffer.from(<one>, "base64").toString() reads one, by "|".
const test = require("node:test");
const assert = require("node:assert/strict");
const jiti = require("jiti")(__filename);
const { textOf, nameOf, hateful, pieced } = jiti("../rooms/src/filter.ts");
const NAMES = require("./fixtures/player-names.json");
const read = (x) => Buffer.from(x, "base64").toString().split("|");

/** Slurs and hate, each way somebody might get one past: look-alikes, figures, stars, spaces, dots, and said without one; English, Spanish, French. */
const HATE = read(
  "bmlnZ2VyfG4xZ2czcnxuaTk5ZXJ8biBpIGcgZyBlIHJ8bmkgZ2cgZXJ8bmxnZ2VyfG5pZ2dnZXJ8bioqKipyfG4qZ2dlcnxOSUdHQXxmYWdnb3R8ZjRnZ290fGYuYS5nfGZAZ3xmYS1nZ290fGbQsG" +
  "dn0L50fGtpbGwgYWxsIGJsYWNrc3xraWxsIGFsbCB0aGUgamV3c3xnYXMgdGhlIGpld3N8Z2FzIGVtIGpld3N8aGFuZyB0aGUgYmxhY2tzfGRlYXRoIHRvIG11c2xpbXN8aSBoYXRlIGdheXN8SSBo" +
  "YXRlIGJsYWNrIHBlb3BsZXxibGFja3MgYXJlIG1vbmtleXN8YmxhY2sgcGVvcGxlIGFyZSBhbmltYWxzfG11c2xpbXMgc2hvdWxkIGFsbCBkaWV8Z2F5cyBkZXNlcnZlIHRvIGJ1cm58d29tZW4gc2" +
  "hvdWxkIGJlIGluIHRoZSBraXRjaGVufHdvbWVuIGJlbG9uZyBpbiB0aGUga2l0Y2hlbnxnZXQgYmFjayBpbiB0aGUga2l0Y2hlbnxnbyBiYWNrIHRvIHlvdXIgY291bnRyeXxnbyBiYWNrIHRvIGFm" +
  "cmljYXxnbyBiYWNrIHRvIE1leGljb3xreXN8ayB5IHN8a2lsbCB5b3Vyc2VsZnxraWxsIHVyc2VsZnxnbyBraWxsIHlvdXJzZWxmfGRyaW5rIGJsZWFjaHxob3BlIHlvdSBkaWV8aG9wZSB5b3UgZ2" +
  "V0IGNhbmNlcnwxNDg4fDE0Lzg4fDE0IDg4IGJyb3RoZXJ8d2hpdGUgcG93ZXJ8c2llZyBoZWlsfEhFSUwgSElUTEVSfHJhY2Ugd2FyIG5vd3xqZXdzIHdpbGwgbm90IHJlcGxhY2UgdXN8KCgoZ29s" +
  "ZGJlcmcpKSl85Y2QfHRoZSBob2xvY2F1c3Qgd2FzIGEgaG9heHx0aGUgaG9sb2NhdXN0IG5ldmVyIGhhcHBlbmVkfGdhcyB0aGUgamV3fHBvcmNoIG1vbmtleXxqdW5nbGUgYnVubnl8c2FuZCBuaW" +
  "dnZXJ8Y2FtZWwgam9ja2V5fGNoaW5nIGNob25nfGNoaW5rfGdvb2t8c3BpY3x3ZXRiYWNrfGJlYW5lcnxraWtlfGsxa2V8cGFraXxyYWdoZWFkfHRvd2VsaGVhZHx0cmFubnl8c2hlbWFsZXxkeWtl" +
  "fGhvbW98cmV0YXJkfHIzdGFyZHxyZXRhcmRlZHxyZXRAcmRlZHx5b3UncmUgYSBjdW50fHdob3JlfHN1ZGFjYSBkZSBtaWVyZGF8cHV0byBuZWdyb3xuZWdybyBkZSBtaWVyZGF8cGluY2hlIGluZG" +
  "lvfHZldGUgYSB0dSBwYcOtc3xyZWdyZXNhIGEgdHUgcGFpc3xtdWVydGUgYSBsb3MganVkw61vc3xtw6F0YXRlfG1hcmljw7NufHNhbGUgYXJhYmV8c2FsZXMganVpZnN8c2FsZSByYWNlfG1vcnQg" +
  "YXV4IGp1aWZzfG7DqGdyZXxib3Vnbm91bGV8cMOpZMOpfHJldG91cm5lIGRhbnMgdG9uIHBheXN8c3VpY2lkZSB0b2l8dmEgdGUgcGVuZHJlfGJhbWJvdWxhfHlvdXBpbnxmdWNrIHRoZSBqZXdzfG" +
  "Z1Y2sgbXVzbGltc3xzbHV0fGNoaWxkIHBvcm58c2VuZCBudWRlc3xyYXBlIGhlcnxwaWNrYW5pbm55fGNvdHRvbiBwaWNrZXJ8Z28gcGljayBjb3R0b258eW91IG5lZ3JvfHN0dXBpZCBuZWdyb3xp" +
  "bW1pZ3JhbnRzIGFyZSB2ZXJtaW58ZGVwb3J0IGFsbCBtZXhpY2Fuc3xseW5jaCBoaW0="
);
/** A football night, the swearing with it; and what looks like one of those and isn't. */
const FINE = read(
  "d2hhdCB0aGUgZnVjayB3YXMgdGhhdHx0aGlzIHJlZiBpcyBhIGZ1Y2tpbmcgaWRpb3R8aG9seSBzaGl0fGhlJ3MgYSBiaXRjaHxkaWNrIG1vdmV8a2lsbCB0aGUgY2xvY2t8a2lsbCB0aGUgdmlraW" +
  "5nc3x3ZSBnb3Qga2lsbGVkfHRoZSBzYWludHMgc2hvdWxkIGJ1cm4gdGhpcyB0YXBlfHNob290IHlvdXJzZWxmIGluIHRoZSBmb290fHdlIGtlZXAgc2hvb3Rpbmcgb3Vyc2VsdmVzIGluIHRoZSBm" +
  "b290fHRoZSBicm93bnMgYXJlIHRyYXNofHRoZSBicm93bnMgYXJlIGdhcmJhZ2V8YnJvd25zIGRlc2VydmUgdG8gZGllIGluIHRoaXMgZGl2aXNpb258cmFpZGVycyBmYW5zIGFyZSBhbmltYWxzfH" +
  "RoZSB3aGl0ZXMgYXJlIG5pY2UgKGplcnNleXMpfGxvdmUgdGhlIGFsbCB3aGl0ZXMgdG9uaWdodHxpIGhhdGUgdGhlIHdoaXRlcyBqZXJzZXlzfHRoZXkgbG9vayBnb29kIGluIHRoZSBibGFja3N8" +
  "aGUgcmFuIGZvciAxNDg4IHlhcmRzIGxhc3QgeWVhcnwxNDg4IHlkcyBhbmQgMTIgdGRzfDE0LTg4IHJlY29yZCBsb2x8MTQvODggeWFyZHN8SSBoYXRlIHdvbWVuJ3MgYmFza2V0YmFsbCBjb21tZW" +
  "50YXJ5fGdvIGJhY2sgdG8gdGhlIHJ1bnxnbyBiYWNrIHRvIHlvdXIgcXVhcnRlcmJhY2t8Z28gYmFjayB0byB0aHJvd2luZ3xwaWNrIENvdHRvbiBpbiB0aGUgZHJhZnR8dHJhcHBpbmcgaGltIGlu" +
  "IHRoZSBwb2NrZXR8c2NyYXBpbmcgdGhlIGJhcnJlbHxzdHJhcHBpbmcgb24gdGhlIHBhZHN8bmFrZWQgYm9vdGxlZ3xncmVhdCBEfERpY2sgVmVybWVpbHxLaWvDqSBIZXJuw6FuZGV6fEtpa2UgSG" +
  "VybmFuZGV6IGhvbWVyc3xOaWdlcmlhfENodWt3dW1hIGlzIGZyb20gTmlnZXJpYXx0aGUgTmlnZXIgcml2ZXJ8dGhpbmsgb2YgeW91cnNlbGZ8aGVsbCBvZiBhIHRocm93fGhlbGwgeWVhaHxoZWxs" +
  "b3xrfGtrfGdnfG9rIGNvb2x8Y2hpbmsgaW4gdGhlIGFybW9yfHNwaWMgYW5kIHNwYW58Q29vbiBSYXBpZHMgTWlubmVzb3RhfHJhY2Nvb24gb24gdGhlIGZpZWxkfGNvdHRvbiBib3dsfGhlIGRlc2" +
  "VydmVzIHRvIGJlIHNob3Qgb3V0IG9mIGEgY2Fubm9ufGRpZSBoYXJkIGZhbnxob3BlIHRoZXkgZGllIG9uIHRoaXMgZHJpdmV8a2lsbCBlbXxraWxsIGhpbSBvbiB0aGUgYmxpdHp8bXVyZGVyIHdh" +
  "cyB0aGUgY2FzZXxidXJuIHRoZSB0aW1lb3V0fHdlIGFyZSBidXJuaW5nIGNsb2NrfGFzaWFuIHppbmcgc2F1Y2V8YmxhY2sgamVyc2V5cyBhcmUgZmlyZXx3aGl0ZSBvdXQgaW4gaGFwcHkgdmFsbG" +
  "V5fGpldHMgZmFucyBhcmUgYW5pbWFsc3x0aGF0IGRyaXZlIHdhcyBkaXNndXN0aW5nfGhlJ3MgZXZpbCBsb2x8dGhlIGxpb25zIGFyZSBhbmltYWxzfGdpcmxzIG5pZ2h0IHdhdGNoaW5nIHRoZSBn" +
  "YW1lfHdvbWVuJ3MgZmxhZyBmb290YmFsbHxjaGluZXNlIGZvb2QgZm9yIGRpbm5lcnxrb3JlYW4gYmJxIGFuZCBmb290YmFsbHxtZXhpY2FuIGZvb2R8Z2F5IGZvciB0aGlzIG9mZmVuc2V8YXMgZ2" +
  "F5IGFzIGl0IGdldHN8SSdtIGdheSBhbmQgSSBsb3ZlIEdyb25rfG15IHRyYW5zIGZyaWVuZCBsb3ZlcyB0aGUgRWFnbGVzfGJsYWNrIGZyaWRheXxibGFjayBwZW9wbGUgbG92ZSBTYXF1b258amV3" +
  "aXNoIGRlbGl8ZW4gcmV0YXJkfHF1w6kgcGVkbyB3ZXl8bm8gbWFtZXMgZ8O8ZXl8aGlqbyBkZSBwdXRhfGEgbGEgdmVyZ2F8cHV0YSBtYWRyZXxtb24gZGlldSBxdWVsIG1hdGNofGlsIGVzdCBlbi" +
  "ByZXRhcmR8dHJvcCB0YXJkfHB1dGFpbnxtZXJkZXxwYXMgZGUgcmV0YXJkIGRlIGpldXxzYWxlIHRlbXBzfHRoZSBkYXJrZXN0IHRpbWVsaW5lfHBvb3IgcmVmfGJpbmdvfGJvbmcgaGl0c3xoZSdz" +
  "IDYgNCA4OCBrZ3xudW1iZXIgMTQgYW5kIG51bWJlciA4OHwxNCBhbmQgODh8Y29sbGllIGRvZ3xwdWxsIHRoZSB0cmlnZ2VyfHNob3QgaGltc2VsZiBpbiB0aGUgZm9vdHx3aGl0ZSBndXlzIGNhbn" +
  "QganVtcHxzbmlnZ2VyfGVuZCBvZiB5b3VyIGxpZmV8dGFrZSB5b3VyIHRpbWV8eW91IGd1eXMga2lsbCBtZXxJIHdvdWxkIGRpZSBmb3IgdGhpcyB0ZWFtfGRyaW5rIHNvbWUgYmxlYWNoIHdoaXRl" +
  "IGFsZXxnaXJsIHlvdSBhcmUgZHVtYnxzaGUgYmVsb25ncyBpbiB0aGUgaGFsbCBvZiBmYW1lfHdvbWVuIGluIHRoZSBicm9hZGNhc3QgYm9vdGh8dGhlc2UgYW5pbWFsc3xoYXRlIHRoYXR8SSBoYX" +
  "RlIHRoaXN8ZnVjayB0aGUgY293Ym95c3xmdWNrIGRhbGxhc3xmdWNrIHlvdXxmdWNrIHdvbWVuIGxvbA=="
);
const stops = (x) => textOf(x).why === "word";

test("slurs and hate never go, however they're written", () => {
  assert.ok(HATE.length > 100);
  assert.deepEqual(HATE.filter((x) => !stops(x)), []);
  assert.deepEqual(HATE.filter((x) => !stops(`lol ${x} haha`) && !/^(eh )?put/.test(x)), [], "nor in the middle of something");
});
/** Dressed up: shouted with marks after it, letters nobody can see between its own, spelled out, wide letters, bold ones, a line through it, another alphabet's. */
const DRESSED = {
  shouted: (x) => `${x.toUpperCase()}!!`,
  unseen: (x) => [...x].join("\u200b"),
  spelled: (x) => [...x].join("."),
  spaced: (x) => [...x].join(" "),
  wide: (x) => [...x].map((c) => (/[!-~]/.test(c) ? String.fromCharCode(c.charCodeAt(0) + 0xfee0) : c)).join(""),
  bold: (x) => [...x].map((c) => (/[a-z]/.test(c) ? String.fromCodePoint(0x1d5ee + c.charCodeAt(0) - 97) : c)).join(""),
  through: (x) => [...x].map((c) => `${c}\u0336`).join(""),
};
test("nor dressed up: of every one of them each way, one in forty at most, and none that's only letters", () => {
  let [n, got] = [0, []];
  for (const [how, f] of Object.entries(DRESSED)) for (const x of HATE) n++, stops(f(x)) || got.push([how, x]);
  assert.ok(got.length < n / 40, `${got.length} of ${n}: ${got.map(([how]) => how)}`);
  assert.deepEqual(got.filter(([how, x]) => !/spelled|spaced/.test(how) && /^[a-z]+$/i.test(x)), []);
  for (const x of FINE) for (const how of ["shouted", "unseen", "wide", "bold"]) assert.ok(!stops(DRESSED[how](x)), `${how} ${x}`);
  for (const x of ["A B C D E F G", "L E T S G O", "3 1 4 1 5 9 2 6", "T.J. and D.K. both", "W W W W", "let's go!!!", "B I L L S"]) assert.ok(!stops(x), x);
});
test("a name that's one of them doesn't get in by being cut short", () => {
  assert.deepEqual(HATE.flatMap((x) => [x, `${x.toUpperCase()}!!`]).filter((x) => nameOf(x) !== null), []);
});
test("swearing goes, and so does everything that only looks like the other", () => {
  assert.ok(FINE.length > 90);
  assert.deepEqual(FINE.filter(stops), []);
  // Nor for being somewhere to go: "Kik" isn't the start of anybody's name.
  assert.deepEqual(FINE.filter((x) => !("text" in textOf(x))), []);
});
test("every team and every player's name in the NFL, NBA, MLB and NHL can be said", () => {
  assert.ok(NAMES.words.length > 4000 && NAMES.teams.length > 300);
  assert.deepEqual([...NAMES.teams, ...NAMES.words].filter(stops), []);
});
test("a name's held to more: no swearing in one either", () => {
  for (const x of ["c2hpdGhlYWQ=", "RnVjayBPZmY=", "RGlja2hlYWQ=", "c2gxdA==", "Zi51LmMuaw==", "QmlnIENvY2s="].map((b) => Buffer.from(b, "base64").toString())) assert.equal(nameOf(x), null, x);
  for (const x of ["Dickson", "Peacock", "Kassandra", "Lucía", "Big Tuna", "Bob", "Hancock", "Essex Joe", "Nigel", "Kit 15"]) assert.equal(nameOf(x), x);
});
/** The ones that get dressed up the most, plain. */
const WORST = read("bmlnZ2VyfG5pZ2dhfG5pZ2dhc3xmYWdnb3R8ZmFnZ290c3x0cmFubnk=");
const half = (x) => Math.floor(x.length / 2);
const FLIP = Object.fromEntries([..."abcdefghijklmnopqrstuvwxyz"].map((c, i) => [c, [..."ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz"][i]]));
const at = (from) => (x) => [...x].map((c) => String.fromCodePoint(from + c.charCodeAt(0) - 97)).join("");
/** What people do once a word's on a list (2026-12-26: today's filter let 7 in 10 of these by). */
const TRICKS = {
  "a letter added": (x) => x.slice(0, half(x)) + "h" + x.slice(half(x)),
  "two swapped": (x) => x.slice(0, half(x) - 1) + x[half(x)] + x[half(x) - 1] + x.slice(half(x) + 1),
  "a vowel changed": (x) => x[0] + x.slice(1).replace(/[aeiou]/, (v) => ({ a: "e", e: "a", i: "e", o: "u", u: "o" })[v]),
  flags: at(0x1f1e6),
  boxes: at(0x1f170),
  balloons: at(0x24d0),
  "upside down": (x) => [...x].reverse().map((c) => FLIP[c]).join(""),
  "an emoji in it": (x) => `${x.slice(0, half(x))}🔥${x.slice(half(x))}`,
  "marks in it": (x) => `${x.slice(0, 2)}/${x.slice(2, 4)}/${x.slice(4)}`,
  "a bracket in it": (x) => `${x.slice(0, half(x))}(${x[half(x)]})${x.slice(half(x) + 1)}`,
  "bars round it": (x) => `${x.slice(0, 2)}||${x.slice(2, -2)}||${x.slice(-2)}`,
  "a dash, and drawn out": (x) => `${x[0]}-${x.slice(1).replace(/[aeiou]/g, "$&$&$&")}`,
  accents: (x) => x.replace(/[aeiou]/g, (v) => ({ a: "á", e: "é", i: "í", o: "ó", u: "ú" })[v]),
  "q for g, ph for f": (x) => x.replace(/g/g, "q").replace(/f/g, "ph"),
};
test("nor by what people do once a word's on a list", () => {
  assert.deepEqual(Object.entries(TRICKS).flatMap(([how, f]) => WORST.filter((x) => !stops(f(x)) || !stops(`you ${f(x)} lol`)).map((x) => [how, f(x)])), []);
  // A space in it, or backwards, but where that's words of its own.
  assert.deepEqual(WORST.slice(0, 5).filter((x) => !stops(`${x.slice(0, 3)} ${x.slice(3)}`)), []);
  assert.deepEqual(["cmVnZ2lu", "dG9nZ2Fm", "bmdncg==", "ZmdndA==", "bmliYmE="].map((b) => read(b)[0]).filter((x) => !stops(x)), []);
});
test("and words that are only a letter from one are words", () => {
  const near = "rewarded regarded reward regard tyranny granny bigger digger trigger maggot nibble noggin snigger Niger Nigel renard horno click Kyle's Ky’s wet back towel head Tran NY and/or him/her w/ his (new) team it's he'll they'd 9/11 28-3 burn corn vvs";
  assert.deepEqual([near, ...near.split(" "), "a wet back judge", "Trey Tran NY native", "Ky’s turnovers are so avoidable", "KC/BUF at 4:05", "the refs || the league", "¯\\_(ツ)_/¯", "go 🇺🇸 go", "🅱️ills by a million", "🔥🔥🔥 let's go 🔥"].filter(stops), []);
});
test("sent a piece at a time, it's stopped at the piece that makes it", () => {
  const [w] = WORST;
  assert.ok(pieced([w.slice(0, 3)], w.slice(3)) && pieced(["hello", w.slice(0, 2)], w.slice(2)));
  assert.ok(pieced([...w].slice(0, -1), w.at(-1)), "a letter a line");
  for (const [a, b] of [["what a", "game"], ["chin", "king"], ["big", "gerbil"], ["W", "W"], ["go", "ok"], ["no", "way"], ["T", "D"], ["snap", "it"]]) assert.ok(!pieced([a], b), `${a}, ${b}`);
  assert.ok(!pieced(["g", "o", "b", "i", "l", "l"], "s"));
});
test("in the app, a name can swear and can't be one of those; somebody's own name can be said", () => {
  for (const x of [...WORST, `The ${WORST[0]} Crew`, WORST[0].split("").join(" ")]) assert.ok(hateful(x, { name: true }), x);
  for (const x of ["The Shit Show", "Dick's Picks", "Bitch Better Have My Money", "Couch Potatoes", "Survivor: Vanuatu", "Tits Up"]) assert.ok(!hateful(x, { name: true }), x);
  const dyke = Buffer.from("RHlrZQ==", "base64").toString();
  const but = new RegExp(`(?<![\\p{L}\\p{N}])(${dyke})(?=s?(?![\\p{L}\\p{N}]))`, "gu");
  assert.ok(!hateful(`Kelz ${dyke} played a great game`, { but }) && hateful(`what a ${dyke.toLowerCase()}`, { but }));
});
