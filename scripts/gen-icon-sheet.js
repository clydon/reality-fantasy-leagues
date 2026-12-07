// Generates one icon sheet through Gemini's image models: the same call the nano-banana MCP server makes, for when the server can't
// start with the key (its env shows the literal "${GEMINI_API_KEY}": the key lives in .claude/settings.local.json, which reaches the
// shell but not the MCP launch). Writes the PNG and a sidecar JSON (model, prompt, size, SHA-256, time) for the manifest
// (docs/VISUAL-ASSETS.md). Never prints or stores the key.
//
//   node scripts/gen-icon-sheet.js --prompt=<file with the prompt> --out=<path.png> [--model=gemini-3.1-flash-image]
//
// Needs GEMINI_API_KEY in the environment. Spends one paid image generation per run: run it only when an image is wanted.
const fs = require("fs");
const crypto = require("crypto");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const MODEL = opt("model", "gemini-3.1-flash-image");
const PROMPT = fs.readFileSync(opt("prompt", ""), "utf8").trim();
const OUT = opt("out", "");
if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY isn't set");
if (!OUT) throw new Error("--out=<path.png>");

(async () => {
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: PROMPT }] }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } } }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${body.error?.status ?? ""}: ${String(body.error?.message ?? "").slice(0, 200)}`);
  const part = (body.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data);
  if (!part) throw new Error(`no image in the answer (${body.candidates?.[0]?.finishReason ?? "no candidate"})`);
  const buf = Buffer.from(part.inlineData.data, "base64");
  fs.writeFileSync(OUT, buf);
  const meta = { model: MODEL, prompt: PROMPT, bytes: buf.length, sha256: crypto.createHash("sha256").update(buf).digest("hex"), mime: part.inlineData.mimeType, made: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000) };
  fs.writeFileSync(OUT.replace(/\.png$/, ".json"), JSON.stringify(meta, null, 2));
  console.log(`${MODEL}: ${OUT} (${Math.round(buf.length / 1024)} KB, ${meta.seconds} s)`);
})().catch((e) => {
  console.error(String(e.message || e));
  process.exitCode = 1;
});
