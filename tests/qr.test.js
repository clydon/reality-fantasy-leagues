// A link as a QR code (src/lib/qr.ts). Each of these was read back by a camera library (OpenCV) as it was written (2026-12-31), one for each size and
// number of blocks; what's kept here is a print of the squares, so a change to any of them is seen. After a change on purpose, read them again.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("crypto");
const { qrOf } = require("jiti")(__filename)("../src/lib/qr.ts");

const print = (t) => createHash("sha256").update(qrOf(t).map((r) => r.map(Number).join("")).join("\n")).digest("hex").slice(0, 16);

test("the codes that were read back are the ones it still draws", () => {
  const read = [
    ["hi", 21, "81240590f3a630b0"],
    ["https://gameyourshow.com/join/T4KW9P", 29, "90ad989168f3a385"],
    ["abcdefghijabcdefghijabcdefghijabcdefghijabc", 33, "0522813e8753ecf2"],
    ["https://gameyourshow.com/join/T4KW9P?game=0f8fad5b-d9cb-469f-a165-70867728950e", 37, "290f5d6c43d01a7c"],
    ["x".repeat(106), 41, "536f804ac066bd50"],
  ];
  for (const [text, size, was] of read) assert.deepEqual([qrOf(text).length, print(text)], [size, was], text);
});

test("a link too long for it is none, never a code that can't be read", () => {
  assert.equal(qrOf("x".repeat(107)), null);
});
