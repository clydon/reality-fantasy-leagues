import { matchCostumes, wikiNames, type WikiFile } from "@/lib/game/costume-match";

// A scripted show's characters as they look in it, from its own wiki (docs/PLAN-getting-it-ready.md, "In costume"): the listings have the actors' headshots, and a character's picture only
// once somebody's put one there. Nobody's asked anything: the wiki is found by the show's name, known to be the right one by its actors' names (a wiki of the books and the films has pages for
// all of them), and the page that has the most of them named in its files is this version's. Whoever isn't there has their own page's picture, where that page says this show's actor plays
// them: a wiki of several versions doesn't, so nobody gets the film's. Fandom gives another site's page a picture 200 px wide, which is a tile's size.
//
// Its own time limit, and never an error: with nothing found they keep their headshots.

const BUDGET_MS = 25_000;
const CALL_MS = 6_000;
const AGENT = "GameYourShow/1.0 (cast pictures)";

type Page = {
  title: string;
  imageinfo?: { url: string; width: number; height: number; mime: string }[];
  original?: { source: string; width: number; height: number };
  revisions?: { slots?: { main?: { "*"?: string } }; "*"?: string }[];
};
type Json = { query?: { search?: { title: string }[]; pages?: Record<string, Page>; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] } };
/** How a wiki's read: a check gives its own. */
export type WikiRead = (wiki: string, query: Record<string, string>) => Promise<Json | null>;

const readWiki: WikiRead = async (wiki, query) => {
  const url = `https://${wiki}.fandom.com/api.php?${new URLSearchParams({ action: "query", format: "json", ...query })}`;
  const r = await fetch(url, { headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(CALL_MS), cache: "no-store" }).catch(() => null);
  // (No wiki by that name is a page, not an answer.)
  return r?.ok && /json/.test(r.headers.get("content-type") ?? "") ? ((await r.json().catch(() => null)) as Json | null) : null;
};

/** Each character's picture, by name; the ones with none aren't in it. `people` in the show's own order: its first few are who the wiki's known by. */
export async function costumePhotos(show: string, people: { name: string; playedBy?: string | null }[], read: WikiRead = readWiki): Promise<Map<string, string>> {
  const till = Date.now() + BUDGET_MS;
  const none = new Map<string, string>();
  const actors = people.map((p) => p.playedBy).filter((x): x is string => !!x && x.includes(" ")).slice(0, 5);
  if (people.length < 3 || actors.length < 3) return none;
  const search = async (wiki: string, ...who: string[]) => ((await read(wiki, { list: "search", srsearch: who.map((x) => `"${x}"`).join(" "), srlimit: "20" }))?.query?.search ?? []).map((x) => x.title);
  for (const wiki of wikiNames(show)) {
    if (Date.now() > till) return none;
    if (!(await search(wiki, actors[0])).length) continue;
    // The pages that name several of them: this version's own, and never an actor's.
    const named = new Map<string, number>();
    const [a, b, c, ...rest] = actors;
    for (const list of await Promise.all([[a, b, c], [a, b], [b, c], ...(rest[0] ? [[a, rest[0]]] : [])].map((x) => search(wiki, ...x)))) for (const t of new Set(list)) named.set(t, (named.get(t) ?? 0) + 1);
    const pages = [...named].filter(([t]) => !actors.includes(t)).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([t]) => t);
    if (!pages.length) continue;
    let best = none;
    const more: Map<string, string>[] = [];
    for (const found of await Promise.all(
      pages.map(async (titles) => {
        const got = await read(wiki, { generator: "images", titles, gimlimit: "500", prop: "imageinfo", iiprop: "url|size|mime" });
        const files: WikiFile[] = Object.values(got?.query?.pages ?? {}).flatMap((p) => (p.imageinfo?.[0] ? [{ title: p.title, ...p.imageinfo[0] }] : []));
        return matchCostumes(files, people.map((p) => p.name));
      })
    )) {
      if (found.size > best.size) (more.push(best), (best = found));
      else more.push(found);
    }
    // Three or more, or it's not a set of them but a picture that happened to be there.
    const out = best.size >= 3 ? new Map(best) : new Map<string, string>();
    if (out.size) for (const m of more) for (const [who, url] of m) if (!out.has(who)) out.set(who, url);
    for (const [who, url] of await ownPages(wiki, people.filter((p) => !out.has(p.name)), read)) out.set(who, url);
    if (out.size >= 3) return out;
  }
  return none;
}

/** The picture at the top of somebody's own page, where the page says up there who plays them. */
async function ownPages(wiki: string, people: { name: string; playedBy?: string | null }[], read: WikiRead): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const asked = people.filter((p) => p.playedBy).slice(0, 40);
  if (!asked.length) return out;
  const got = (await read(wiki, { titles: asked.map((p) => p.name).join("|"), redirects: "1", prop: "pageimages|revisions", piprop: "original", pilimit: "50", rvprop: "content", rvslots: "main", rvsection: "0" }))?.query;
  const to = new Map([...(got?.normalized ?? []), ...(got?.redirects ?? [])].map((x) => [x.from, x.to]));
  const pages = new Map(Object.values(got?.pages ?? {}).map((p) => [p.title, p]));
  for (const p of asked) {
    let title = p.name;
    for (let i = 0; i < 3 && to.has(title); i++) title = to.get(title)!;
    const page = pages.get(title);
    const top = page?.revisions?.[0]?.slots?.main?.["*"] ?? page?.revisions?.[0]?.["*"] ?? "";
    const pic = page?.original;
    if (!pic || pic.width < 250 || pic.height < pic.width * 0.95 || !top.toLowerCase().includes(p.playedBy!.toLowerCase())) continue;
    out.set(p.name, pic.source.split("/revision/")[0]);
  }
  return out;
}
