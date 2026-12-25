/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, run by node on the server */
// The server's half of library.sh: posts each file to the app beside it, with the key from the app's own settings (its environment), and says what
// came back. Never prints the key. What differs is only where and how many; why a file is refused can name who it is about.
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const [dir, go, back] = process.argv.slice(2);
const base = process.env.LIBRARY_BASE || "http://127.0.0.1:3000";
const keep = process.env.LIBRARY_KEEP || "/opt/gys/library";

/** By hand and not fetch, which gives up at five minutes: a season with 400 results takes a minute and a half, a long one several. */
const send = (body) =>
  new Promise((done, fail) => {
    const req = http.request(`${base}/api/library/import`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${process.env.LIBRARY_KEY}` } }, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (d) => (text += d));
      res.on("end", () => done({ status: res.statusCode, text }));
    });
    req.on("error", fail);
    req.end(JSON.stringify(body));
  });

async function post(body) {
  const res = await send(body);
  const { text } = res;
  let out;
  try {
    out = JSON.parse(text);
  } catch {
    out = { error: `the app answered ${res.status}` };
  }
  return { status: res.status, out };
}

(async () => {
  if (back && back !== "none") {
    const { status, out } = await post({ takeBack: back });
    console.log(out.text || out.error);
    if (status !== 200) process.exitCode = 1;
    return;
  }
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    const file = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    const t = Date.now();
    const { status, out } = await post({ ...(file.finale ? { finale: file } : { file }), go: go === "1" });
    if (out.error) {
      console.log(`${f}: ${out.error}`);
      process.exitCode = 1;
      continue;
    }
    console.log(`${out.label}: ${out.problems.length ? "can't go in" : out.kept ? `in (${out.importId ?? "undone from the desk's History"})` : out.adds.length ? "would add" : "nothing to add"}, ${((Date.now() - t) / 1000).toFixed(1)} s`);
    for (const x of out.adds) console.log(`  + ${x}`);
    for (const x of out.leaves) console.log(`  = ${x}`);
    for (const x of out.differs) console.log(`  differs: ${x.line}`);
    for (const x of out.problems) console.log(`  ! ${x}`);
    if (status !== 200) process.exitCode = 1;
    if (out.kept) fs.copyFileSync(path.join(dir, f), path.join(keep, f));
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
