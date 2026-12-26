// Dev-only: what a show's own wiki has of its characters in costume (src/lib/server/costume-photos.ts), for any show TVmaze knows, as the app would find them when it's added.
//
//   node scripts/dev-test/costume-photos.js "Harry Potter" "The Pitt" ... [--id=<TVmaze show id>]
//
// Reads TVmaze and Fandom; no database, nothing kept. Prints how many of them it found, and each picture's address with --urls.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const { createJiti } = require("jiti");
const jiti = createJiti(__filename, { alias: { "@": path.resolve(__dirname, "../../src") } });
const { costumePhotos } = jiti("@/lib/server/costume-photos");
const { castFromListing } = jiti("@/lib/game/make-game");
(async () => {
  for (const q of process.argv.slice(2).filter((a) => !a.startsWith("--"))) {
    const hits = await (await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`)).json();
    const show = hits.map((h) => h.show).filter((s) => s.type === "Scripted" && s.name.toLowerCase() === q.toLowerCase()).sort((a, b) => String(b.premiered).localeCompare(String(a.premiered)))[0] ?? hits[0]?.show;
    const cast = castFromListing(await (await fetch(`https://api.tvmaze.com/shows/${show.id}/cast`)).json(), "scripted");
    const t = Date.now();
    const got = await costumePhotos(show.name, cast.map((c) => ({ name: c.name, playedBy: c.note })));
    console.log(`${show.name} (${show.premiered}): ${got.size} of ${cast.length}, ${Date.now() - t} ms${got.size ? `: ${[...got.keys()].join(", ")}` : ""}`);
    if (process.argv.includes("--urls")) for (const [n, u] of got) console.log(`   ${n}: ${decodeURIComponent(u.split("/").pop())}`);
  }
})();
