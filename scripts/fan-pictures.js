/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Pictures on a show's fan wiki (fandom.com), for the library's back seasons: a file's address and size, or the main picture of a page, asked of the
// wiki's API 50 at a time and kept in a folder outside this repo. An old season's faces are nowhere else as a whole set, and a set with only some of
// them says who mattered.
//
//   const P = fanPictures({ host: "survivor.fandom.com", dir })
//   await P.files(["File:X.jpg"])   { title: { url, width, height } | null }
//   await P.pages(["Somebody"])     the same, for each page's own main picture (redirects followed)
//   await P.lists(["Somebody"], ["Male Contestants"])   which of those lists (categories) each page is on: { title: [list] | null }
//   P.clear(x), P.sized(x)          whether it's big enough for a face, and its address at 400 pixels wide
"use strict";
const fs = require("fs");
const path = require("path");

const UA = { headers: { "user-agent": "Mozilla/5.0 (compatible; GameYourShow library; +https://www.gameyourshow.com)" } };

function fanPictures({ host, dir }) {
  async function ask(kind, titles, of_ = "") {
    const p = path.join(dir, `${kind}.json`);
    const have = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
    const want = [...new Set(titles)].filter((t) => !(t in have));
    for (let i = 0; i < want.length; i += 50) {
      const some = want.slice(i, i + 50);
      const what = kind === "lists" ? `redirects=1&prop=categories&cllimit=500&clcategories=${encodeURIComponent(of_)}` : kind === "files" ? "prop=imageinfo&iiprop=url|size" : "redirects=1&prop=pageimages&piprop=original&pilimit=50";
      const r = await fetch(`https://${host}/api.php?action=query&${what}&format=json&formatversion=2&titles=${encodeURIComponent(some.join("|"))}`, UA);
      if (!r.ok) throw new Error(`${host}: ${r.status}`);
      const { query } = await r.json();
      const of = new Map(query.pages.map((x) => [x.title, kind === "lists" ? (x.categories ?? null) : x.imageinfo?.[0] ?? (x.original ? { ...x.original, url: x.original.source } : null)]));
      const via = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map((x) => [x.from, x.to]));
      for (const t of some) {
        let at = t;
        for (let hops = 0; via.has(at) && hops < 3; hops++) at = via.get(at);
        const x = of.get(at);
        have[t] = !x ? null : kind === "lists" ? x.map((c) => c.title.replace(/^Category:/, "")) : { url: x.url, width: x.width, height: x.height };
      }
      await new Promise((done) => setTimeout(done, 300));
    }
    if (want.length) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(p, JSON.stringify(have, null, 1));
    }
    return have;
  }
  return { files: (titles) => ask("files", titles), pages: (titles) => ask("pages", titles), lists: (titles, names) => ask("lists", titles, names.map((n) => `Category:${n}`).join("|")), clear, sized };
}
const clear = (x) => !!x && Math.min(x.width, x.height) >= 150;
const sized = (x) => (x.width <= 400 ? x.url : x.url.replace(/\/revision\/latest(?=\?|$)/, "/revision/latest/scale-to-width-down/400"));

module.exports = { fanPictures };
