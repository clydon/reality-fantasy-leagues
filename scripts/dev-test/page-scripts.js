/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// What a page's scripts weigh on one release's package and on another (BACKLOG 744, 883), with nothing run: a phone that has kept nothing fetches all of them
// before the page works. Zipped, by the layout or page that brings them first.
//
//   node scripts/dev-test/page-scripts.js <gys-a-x64.tgz>[,<gys-b-x64.tgz>] ["<page>" ...]
//       a page as its folder is called in the app: "(new)/(in)/home". Without any: Home, a show's tabs, a game's page and a matchup
//
// Unpacks only the scripts, into a folder of its own that goes when it ends. Reads files alone: no server, no database.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { execFileSync } = require("child_process");

const [packages, ...asked] = process.argv.slice(2);
if (!packages) throw new Error("which package?");
const PAGES = asked.length ? asked : ["(new)/(in)/home", "(new)/(in)/show/[seasonId]/(tabs)/[tab]", "(new)/(in)/show/[seasonId]/game/[leagueId]", "(new)/(in)/league/[sport]/[code]/game/[event]"];
const kb = (n) => `${Math.round(n / 1024)} KB`;

/** Each layout and page on the way to `page`, with what it's the first to bring: null when this package hasn't got the page. */
function weigh(dir, page) {
  const file = path.join(dir, ".next/server/app", page, "page_client-reference-manifest.js");
  if (!fs.existsSync(file)) return null;
  const at = { __RSC_MANIFEST: {} };
  // The manifest writes itself onto globalThis: onto ours instead.
  new Function("globalThis", fs.readFileSync(file, "utf8"))(at);
  const [m] = Object.values(at.__RSC_MANIFEST);
  const size = (f) => zlib.gzipSync(fs.readFileSync(path.join(dir, ".next", f.replace(/^\/?(_next\/)?/, "")))).length;
  const seen = new Set();
  const bring = (name, files) => {
    const fresh = files.filter((f) => !seen.has(f));
    fresh.forEach((f) => seen.add(f));
    return { name, files: fresh.length, size: fresh.reduce((n, f) => n + size(f), 0) };
  };
  const parts = [bring("Next and React", JSON.parse(fs.readFileSync(path.join(dir, ".next/build-manifest.json"), "utf8")).rootMainFiles)];
  for (const [k, v] of Object.entries(m.entryJSFiles)) parts.push(bring(k.split("src/app").pop(), v));
  return parts;
}

const out = fs.mkdtempSync(path.join(os.tmpdir(), "page-scripts-"));
try {
  const dirs = packages.split(",").map((tgz, i) => {
    const dir = path.join(out, String(i));
    fs.mkdirSync(dir);
    // (Git's own tar, run inside the folder: a Windows path's colon reads as another machine's to it.)
    execFileSync("tar", ["-xzf", "-", "--wildcards", "*/static/chunks/*", "*page_client-reference-manifest.js", "*build-manifest.json"], { cwd: dir, input: fs.readFileSync(tgz), maxBuffer: 1e9 });
    return { dir, name: path.basename(tgz).replace(/^gys-|-x64\.tgz$/g, "") };
  });
  for (const page of PAGES) {
    console.log(`\n${page}`);
    for (const { dir, name } of dirs) {
      const parts = weigh(dir, page);
      if (!parts) {
        console.log(`  ${name}: no such page`);
        continue;
      }
      const all = parts.reduce((n, p) => n + p.size, 0);
      console.log(`  ${name}: ${kb(all)}  (${parts.filter((p) => p.size > 10_240).map((p) => `${p.name} ${kb(p.size)}`).join(", ")})`);
    }
  }
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}
