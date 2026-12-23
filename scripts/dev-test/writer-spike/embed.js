// The small language model the writer spike's "meaning" reader matches sentences with (meaning.js; docs/PLAN-local-game-writer.md,
// PLAN-describe-anything.md): Xenova/bge-small-en-v1.5, 8-bit, 34 MB, run here by transformers.js and ONNX. No key, no service, no
// cost: it loads in about 0.2 s from .models/ and reads a page of text in tens of milliseconds. The first use on a machine that hasn't
// got it downloads it into .models/ once (ignored by git):
//
//   node scripts/dev-test/writer-spike/embed.js      fetch it, or say it's there
//
// Until 2026-12-23 the app ran it too (db/embeddings.js), over each episode's research, for the old design's "Suggested answer" on a side
// bet; it left the app and its releases with that button (docs/DEAD-CODE.md, 4f). Only these experiments use it now, so its package is a
// development one.
//
// The model is trained with an instruction on the asking side only (QUERY): a short question and a descriptive note are different kinds of
// text. Getting that backwards doesn't error, it quietly matches worse.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the spike */
const path = require("path");

const MODEL = "Xenova/bge-small-en-v1.5";
const DIR = path.join(__dirname, "..", "..", "..", ".models");
const QUERY = "Represent this sentence for searching relevant passages: ";

// Loaded once a process: loading is the only slow part.
let extractor = null;
function load() {
  extractor ??= (async () => {
    // A dynamic import: transformers.js is ESM and this file is CommonJS.
    const { pipeline, env } = await import("@huggingface/transformers");
    env.cacheDir = DIR;
    return pipeline("feature-extraction", MODEL, { dtype: "q8" });
  })().catch((e) => {
    extractor = null; // the next call tries again
    throw new Error(`Couldn't load the ${MODEL} model (${e.message})`);
  });
  return extractor;
}

/** One unit vector of 384 numbers a text, in the same order. `kind`: "query" for what's asked, "document" for what's searched. */
async function embedTexts(texts, kind) {
  if (!texts.length) return [];
  const model = await load();
  const out = await model(kind === "query" ? texts.map((t) => QUERY + t) : texts, { pooling: "cls", normalize: true });
  return out.tolist();
}

module.exports = { embedTexts, MODEL, DIR };

if (require.main === module) {
  embedTexts(["warm up"], "document").then(
    () => console.log(`${MODEL} is in ${DIR}`),
    (e) => {
      console.error(e.message);
      process.exitCode = 1;
    }
  );
}
