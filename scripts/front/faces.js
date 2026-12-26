/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The front page's people, drawn as the app draws everybody (src/lib/face): `a/face-maya.svg` and the like, made as the page is built, so there's no picture of them to keep. Who
// they are is src/front2/kit/faces.json; the party's computers are /play's own (src/play/computers.ts).
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
let all = null;
function faces() {
  if (all) return all;
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
  const { svgOf } = jiti("../../src/lib/face/draw.ts");
  const { specOf } = jiti("../../src/lib/faces.ts");
  const { COMPUTERS } = jiti("../../src/play/computers.ts");
  const who = { ...require("../../src/front2/kit/faces.json"), ...Object.fromEntries(COMPUTERS.map((c) => [c.name.toLowerCase(), [c.face, c.colour]])) };
  // (`.s`: as the app draws it small, closer in, for what's copied from the app: scripts/front/screens.js.)
  return (all = Object.fromEntries(Object.entries(who).flatMap(([k, [face, colour]]) => [["", 96], [".s", 32]].map(([s, size]) => [`a/face-${k}${s}.svg`, Buffer.from(svgOf(specOf(face, colour), size))]))));
}
/** The one of that name, or nothing. */
module.exports = { faceFile: (f) => faces()[f] ?? null };
