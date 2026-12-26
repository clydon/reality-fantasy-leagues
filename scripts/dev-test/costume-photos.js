// Dev-only: what a show's own wiki has of its characters in costume (src/lib/server/costume-photos.ts), for any show TVmaze knows, as the app would find them when it's added.
//
//   node scripts/dev-test/costume-photos.js "Harry Potter" "The Pitt" ... [--season=<n>, its latest by default]
//
// Reads TVmaze and Fandom; no database, nothing kept. Prints how many of them it found, and each picture's address with --urls.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const { createJiti } = require("jiti");
const jiti = createJiti(__filename, { alias: { "@": path.resolve(__dirname, "../../src") } });
const { nothingToTell } = jiti("@/lib/game/costume-match");
const { costumePhotos } = jiti("@/lib/server/costume-photos");
const { castFromListing } = jiti("@/lib/game/make-game");
(async () => {
  for (const q of process.argv.slice(2).filter((a) => !a.startsWith("--"))) {
    const hits = await (await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`)).json();
    const show = hits.map((h) => h.show).filter((s) => s.type === "Scripted" && s.name.toLowerCase() === q.toLowerCase()).sort((a, b) => String(b.premiered).localeCompare(String(a.premiered)))[0] ?? hits[0]?.show;
    const rows = await (await fetch(`https://api.tvmaze.com/shows/${show.id}/cast`)).json();
    const cast = castFromListing(rows, "scripted");
    const t = Date.now();
    const seasons = await (await fetch(`https://api.tvmaze.com/shows/${show.id}/seasons`)).json();
    const season = seasons.find((s) => s.number === Number((process.argv.find((a) => a.startsWith("--season=")) ?? "").slice(9))) ?? seasons.filter((s) => s.premiereDate).at(-1);
    const portraits = new Map(rows.flatMap((r) => (r.character?.image?.medium && !r.self ? [[r.character.name, r.character.image.medium]] : [])));
    const [current, light] = [Date.parse(season.premiereDate) > Date.now() - 400 * 86_400_000, nothingToTell(show.genres)];
    const got = await costumePhotos(show.name, cast.map((c) => ({ name: c.name, playedBy: c.note })), { season: season.number, current, light, portraits });
    console.log(`${show.name} ${season.number} (${season.premiereDate}${current ? ", on" : ""}${light ? ", a comedy" : ""}): ${got.size} of ${cast.length}, ${Date.now() - t} ms${got.size ? `: ${[...got.keys()].join(", ")}` : ""}`);
    if (process.argv.includes("--urls")) for (const [n, u] of got) console.log(`   ${n}: ${decodeURIComponent(u.split("/").pop())}`);
  }
})();
