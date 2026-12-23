/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The shows' own pictures for the front page's three directions (docs/PLAN-front-door.md, "The front page again"), from TVmaze's open API: no key,
// nothing asked of our server. Kept in .ui-atlas/front2/art, which is never committed; the page is built from there.
//
//   node scripts/front/fetch-art.js [<name>=<search words> ...]      (none given: the list below)
//
// Writes <name>-bN.jpg (backgrounds), <name>-pN.jpg (posters) and art.json (each one's address).
const fs = require("fs");
const path = require("path");
const OUT = path.join(__dirname, "..", "..", ".ui-atlas", "front2");
const ASKED = Object.fromEntries(process.argv.slice(2).map((a) => a.split("=")));
const LIST = Object.keys(ASKED).length ? ASKED : {
  survivor: "Survivor", loveisland: "Love Island USA", dragrace: "RuPaul's Drag Race", traitors: "The Traitors", challenge: "The Challenge", bigbrother: "Big Brother",
  belowdeck: "Below Deck", amazingrace: "The Amazing Race", bakeoff: "The Great British Bake Off", dwts: "Dancing with the Stars", whitelotus: "The White Lotus", severance: "Severance",
  topchef: "Top Chef", loveisblind: "Love Is Blind", bachelor: "The Bachelor", bear: "The Bear", taskmaster: "Taskmaster", housewives: "The Real Housewives of Salt Lake City",
};
const json = async (u) => (await fetch(u)).json();
(async () => {
  fs.mkdirSync(path.join(OUT, "art"), { recursive: true });
  const file = path.join(OUT, "art.json");
  const kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  for (const [name, words] of Object.entries(LIST)) {
    // (By its number there, where a namesake would be found first.)
    const found = /^\d+$/.test(words) ? [await json(`https://api.tvmaze.com/shows/${words}`)] : (await json(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(words)}`)).map((x) => x.show);
    const us = found.filter((s) => s.name.toLowerCase() === words.toLowerCase());
    const show = us.find((s) => (s.network?.country?.code ?? "US") === "US") ?? us[0] ?? found[0];
    if (!show) {
      console.log(`${name}: not found`);
      continue;
    }
    const all = await json(`https://api.tvmaze.com/shows/${show.id}/images`);
    const of = (t, n) => all.filter((i) => i.type === t).sort((a, b) => Number(b.main) - Number(a.main) || b.id - a.id).slice(0, n).map((i) => (i.resolutions.original ?? i.resolutions.medium).url);
    kept[name] = { id: show.id, title: show.name, backgrounds: of("background", 6), posters: of("poster", 5) };
    for (const [k, list] of [["b", kept[name].backgrounds], ["p", kept[name].posters]]) for (const [n, u] of list.entries()) fs.writeFileSync(path.join(OUT, "art", `${name}-${k}${n}.jpg`), Buffer.from(await (await fetch(u)).arrayBuffer()));
    console.log(`${name}: ${show.id} ${show.name} (${show.network?.name ?? show.webChannel?.name}), ${kept[name].backgrounds.length} backgrounds, ${kept[name].posters.length} posters`);
    await new Promise((r) => setTimeout(r, 400));
  }
  fs.writeFileSync(file, JSON.stringify(kept, null, 1));
})();
