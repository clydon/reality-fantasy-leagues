/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// A GIF as a line of a private room's talk (src/play/room/gif.ts): through the room's own filter as it stands, back to the same picture, and nothing but KLIPY's.
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } });
const { gifLine, gifOf, inWords } = jiti("../src/play/room/gif.ts");
const { textOf } = jiti("../rooms/src/filter.ts");
const { TEXT_MAX } = jiti("../rooms/src/protocol.ts");

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const url = (hash, a, b, name) => `https://static.klipy.com/ii/${hash}/${a}/${b}/${name}.gif`;
const some = (n) => [...crypto.randomBytes(n)].map((x) => ABC[x % ABC.length]).join("");

test("a thousand of them go through the room's filter as they are, and come out the same picture", () => {
  for (let i = 0; i < 1000; i++) {
    const g = { url: url(crypto.randomBytes(16).toString("hex"), crypto.randomBytes(1).toString("hex"), crypto.randomBytes(1).toString("hex"), some(8 + (i % 9))), w: 1 + (i * 37) % 2000, h: 1 + (i * 91) % 2000 };
    const line = gifLine(g);
    if (!line) continue; // four dots the same in a row, which the room would make three of: not offered
    assert.ok([...line].length <= TEXT_MAX);
    const went = textOf(line);
    assert.equal(went.text, line, `the filter changed it, or stopped it: ${JSON.stringify(went)}`);
    assert.deepEqual(gifOf(went.text), g);
    assert.equal(inWords(line), "Sent a GIF");
  }
});
test("the ones KLIPY has given us are of that shape", () => {
  const g = { url: "https://static.klipy.com/ii/4493325008d34b7bf8cd6813cd5c1619/2a/02/rJIGwNoK1RxCPq7X.gif", w: 498, h: 498 };
  assert.deepEqual(gifOf(gifLine(g)), g);
});
test("nobody's picture but theirs, and a line by hand is words", () => {
  const ok = url("0".repeat(16) + "1234567890abcdef", "ab", "cd", "abcdefgh");
  for (const u of [ok.replace("static.klipy.com", "evil.example"), ok.replace("https", "http"), ok.replace("/ii/", "/other/"), ok.replace(".gif", ".html"), ok.replace("abcdefgh", "../../x")]) assert.equal(gifLine({ url: u, w: 10, h: 10 }), null, u);
  assert.equal(gifLine({ url: ok, w: 10, h: 10 }), null, "one the room would tidy");
  const dots = (...b) => String.fromCharCode(...b.map((x) => 0x2800 + x));
  const rest = [...crypto.randomBytes(18), 0, 200, 0, 200];
  for (const [what, x] of [["a slash in its name", dots(...rest, ...Buffer.from("a/b/../c"))], ["no size", dots(...rest.slice(0, 18), 0, 0, 0, 0, ...Buffer.from("abcdefgh"))], ["too short", dots(1, 2, 3)]]) assert.equal(gifOf(`Sent a GIF ${x}`), null, what);
  for (const x of ["Sent a GIF", "Sent a GIF https://static.klipy.com/ii/x.gif", "touchdown", `look ${gifLine({ url: url("1234567890abcdef1234567890abcdef", "ab", "cd", "abcdefgh"), w: 9, h: 9 })}`]) assert.equal(gifOf(x), null, x);
});
