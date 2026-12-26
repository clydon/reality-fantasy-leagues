/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: a made-up person's face for a fixture, by any word: the same word, the same face. `faceOf("riley")` is what user_settings.face keeps ("own:frog.party.open.tongue"),
// `codeOf("riley")` the code alone, as gameyourshow.com/play and a room have it.
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { dealtFace } = jiti("../../src/lib/faces.ts");
module.exports = { codeOf: (word) => dealtFace(word), faceOf: (word) => `own:${dealtFace(word)}` };
