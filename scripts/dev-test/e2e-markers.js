// Dev-only test bank: the page markers the E2E drivers read (e2e-play.js, e2e-create.js), and where the app sets each. The drivers
// find screens by `data-*` attributes; a redesign that drops or renames one breaks a check, or worse, leaves it reading nothing (the
// move sheet's words went unread for weeks that way: BACKLOG 460). tests/e2e-markers.test.js fails the build when the app no longer
// sets one, so a redesign says up front which driver reads it breaks. The list is read from the drivers themselves, never kept by hand.
//
//   node scripts/dev-test/e2e-markers.js            every marker: which driver lines read it, which app files set it
//   node scripts/dev-test/e2e-markers.js --missing  only those the app no longer sets (what a redesign broke)
//
// A marker set by a library rather than the app goes in LIBRARY with why. A marker the app builds from a variable (TwoWay's
// `data-${data}`) isn't found as written: the drivers read a literal one beside it (data-two-way). Needs nothing running.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const DRIVERS = ["scripts/dev-test/e2e-play.js", "scripts/dev-test/e2e-create.js"];
/** Markers a library sets, not the app: kept out of the check, each with why. */
const LIBRARY = { "data-sonner-toast": "sonner (the toast library) sets it on every toast" };

/** Every `data-*` marker a driver reads: in a selector (`[data-x`) or by name (`getAttribute("data-x")`), with the lines that read it. */
function markersRead(files = DRIVERS) {
  const out = new Map();
  for (const f of files) {
    const lines = fs.readFileSync(path.join(ROOT, f), "utf8").split(/\r?\n/);
    lines.forEach((text, i) => {
      // (Comments quote markers too: only code reads them.)
      const code = text.replace(/^\s*(\/\/|\*|\/\*).*$/, "");
      for (const m of code.matchAll(/\[(data-[a-z0-9-]+)|getAttribute\(\s*["'](data-[a-z0-9-]+)["']/g)) {
        const name = m[1] || m[2];
        out.set(name, [...(out.get(name) || []), `${f}:${i + 1}`]);
      }
    });
  }
  return out;
}

let SRC = null;
/** The app's source files (src/, .ts and .tsx and .js), read once. */
function sources() {
  if (SRC) return SRC;
  SRC = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|jsx?)$/.test(e.name)) SRC.push({ file: path.relative(ROOT, p).replace(/\\/g, "/"), text: fs.readFileSync(p, "utf8") });
    }
  };
  walk(path.join(ROOT, "src"));
  return SRC;
}
/** The app files that set a marker: as a JSX attribute or a string ("data-x", data-x=, data-x}). */
function whereSet(name) {
  const re = new RegExp(`${name.replace(/-/g, "\\-")}(?![a-z0-9-])`);
  return sources().filter((s) => re.test(s.text)).map((s) => s.file);
}

/** Every marker read, with where it's read and where it's set; `missing` when the app sets it nowhere and no library does. */
function contract() {
  return [...markersRead()].sort(([a], [b]) => a.localeCompare(b)).map(([name, read]) => {
    const set = whereSet(name);
    return { name, read, set, library: LIBRARY[name] ?? null, missing: !set.length && !LIBRARY[name] };
  });
}

module.exports = { markersRead, whereSet, contract, LIBRARY, DRIVERS };

if (require.main === module) {
  const rows = contract();
  const only = process.argv.includes("--missing");
  for (const r of rows) {
    if (only && !r.missing) continue;
    const set = r.library ? `(library: ${r.library})` : r.set.length ? r.set.slice(0, 3).join(", ") + (r.set.length > 3 ? ` +${r.set.length - 3}` : "") : "MISSING: no app file sets it";
    console.log(`${r.name}  read ${r.read.length}× (${r.read[0]}${r.read.length > 1 ? ", …" : ""})  set: ${set}`);
  }
  const missing = rows.filter((r) => r.missing);
  console.log(`${rows.length} markers the drivers read; ${missing.length} the app no longer sets`);
  if (missing.length) process.exitCode = 1;
}
