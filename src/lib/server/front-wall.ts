import type { LobbyMatch } from "@/lib/lobbies";
import { episodeLine, epSaid, howMany, inFew, lobbyPaths, matchLine, nameSaid, others, seasonLine } from "@/lib/lobbies";
import { sidesOf, teamLook } from "@/lib/team-look/colours";
import { lettersSvg, markSvg, splitOf, sportOf } from "@/lib/team-look/draw";
import { wallNow, type Wall, type WallPoster } from "./lobby-pages";

// What changes through the day on the front page (docs/PLAN-lobbies.md; src/front2/first), written into the file as it's handed out (front.ts): the posters, the open lobbies and where Join goes. So it's all there
// before any of the page's code runs, and nothing on it is ever empty or jumps. Plain markup, in the page's own classes: src/front2/first/style.css has what each is.
// A lobby is drawn in one place here (`rowOf`), as it is in the app (src/new/lobbies/row.tsx).

const e = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** A time as it is in the East, where most who come are. The page puts the phone's own in its place before it's seen (first.js). */
const hour = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
const said = (iso: string) => ((t) => `${/PM$/.test(t) && Number(t.split(":")[0]) % 12 >= 5 ? "Tonight" : "Today"} ${t.replace(/\s?[AP]M$/, "")}`)(hour.format(new Date(iso)));

/** Two teams on their two fields, the split between them and the sport's mark on it: the app's own (src/lib/team-look/view.tsx Versus), corner to corner. */
function versus(m: LobbyMatch): string {
  const kits = [m.away, m.home].map((t) => teamLook({ abbr: t.abbr, color: t.color, alt: t.alt }));
  const [a, b] = sidesOf(kits[0], kits[1]);
  const sport = sportOf(m.league);
  return `<span class="l-vs" style="background:${splitOf(a, b, 3)}">${lettersSvg(kits[0], 30, a, 'class="l-a"')}${sport ? markSvg(sport, 34, { ring: true }, 'class="l-m"') : ""}${lettersSvg(kits[1], 30, b, 'class="l-b"')}</span>`;
}
/** Pictures it may ask for (scripts/front/live.js, the page's rule): its own, the site's, and TMDB's. */
const mayAsk = (src: string | null | undefined) => !!src && /^(a\/|\/(?!\/)|https:\/\/image\.tmdb\.org\/)/.test(src);
/** One of the page's own files has where they are put before it; an address is as it is. */
const placed = (src: string, at: string) => (src.startsWith("a/") ? at + src : src);

function posterOf(p: WallPoster, i: number, at: string): string {
  const href = p.match ? lobbyPaths.match(p.match.league, p.match.event) : lobbyPaths.show(p.season!);
  const art = p.match ? versus(p.match) : mayAsk(p.art) ? `<img src="${e(placed(p.art!, at))}" alt="" width="101" height="122" decoding="async"${i > 3 ? ' loading="lazy"' : ' fetchpriority="high"'}>` : `<b class="cap l-name">${e(p.name)}</b>`;
  const when = p.when === "live" ? "<i></i>Live" : p.when === "tonight" ? p.at ? `<time datetime="${e(p.at)}">${said(p.at)}</time>` : "Tonight" : "Any time";
  return `<a class="l-poster" data-k="${p.kind === "game" ? "sport" : "show"}" data-name="${e(p.name)}" href="${href}" aria-label="${e(p.name)}"><span class="l-art">${art}</span><span class="l-when${p.when === "any" ? " l-any" : ""}">${when}</span></a>`;
}

type Cast = { name: string; photo: string | null }[];
const NOBODY = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.6"/><path d="M3 24c0-6 4-9.500 9-9.500s9 3.500 9 9.500z"/></svg>';
const face = (cast: Cast, i: number, at: string, more = "", cls = "") => `<span class="${cls}">${cast[i]?.photo ? `<img src="${e(placed(cast[i].photo!, at))}" alt="" loading="lazy" decoding="async">` : NOBODY}${more}</span>`;
/** The game as the thing you'd do in it, as Start a game draws it (src/new/covers), small. Nobody on it is said to have gone: whoever's grey is nobody. */
function cover(kind: string, cast: Cast, at: string, art: string | null): string {
  if (kind === "s-live") return '<b class="num l-q">?</b>';
  // Whose people can't be drawn on this page has its own picture there, and never a row of grey ones.
  if (cast.filter((c) => c.photo).length < (kind === "few" ? 3 : 2) && mayAsk(art)) return `<img src="${e(placed(art!, at))}" alt="" decoding="async">${kind === "see" ? '<b class="num on l-yes">YES</b><b class="num l-no">NO</b>' : ""}`;
  if (kind === "pot") return `${face(cast, 0, at)}${face([], 0, at, "", "l-out")}${face(cast, 1, at)}`;
  if (kind === "see") return `${face(cast, 0, at, '<b class="num on">YES</b>')}${face(cast, 1, at, '<b class="num">NO</b>')}`;
  if (kind === "watch") return '<svg class="l-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
  return [0, 1, 2].map((i) => face(cast, i, at, "", "l-on")).join("");
}
/** An open lobby: its cover, its name, what it's on, and what a tap does. */
function rowOf(t: Wall["tiles"][number], at: string): string {
  const { lobby } = "match" in t ? t : t.show;
  const n = howMany(lobby);
  // (Which day it's on is the East's, where most who come are, till the page puts the phone's own in its place: main.js. Whoever hears the page has the episode by its number, which is so on any clock.)
  const [on, heard] = "match" in t ? [matchLine(t.match), matchLine(t.match)] : [episodeLine(t.show, Date.now(), "America/New_York"), `${seasonLine(t.show.season)}, ${epSaid(t.show)}`];
  const airs = "show" in t && t.show.airs ? ` data-airs="${e(t.show.airs)}" data-line="${e(seasonLine(t.show.season))}" data-ep="${e(epSaid(t.show))}"` : "";
  const href = lobby.go ?? ("show" in t ? lobbyPaths.door(t.show.season.id, lobby.kind, { episode: t.show.episode }) : "#");
  const fields = "match" in t ? ((k) => ` style="background:${splitOf(...sidesOf(k(t.match.away), k(t.match.home)), 2)}"`)((x: LobbyMatch["away"]) => teamLook({ abbr: x.abbr, color: x.color, alt: x.alt })) : "";
  const say = lobby.watch ? `<small>${n ? "<i></i>Watch" : "Watch"}</small>${n ? `<span><b class="num">${n}</b> watching</span>` : ""}` : n ? `<small>Join</small><span><b class="num">${n.toLocaleString("en-US")}</b> ${others(n)}</span>` : "<span>Join</span>";
  return `<a class="l-row" data-k="${"match" in t ? "sport" : "show"}" data-kind="${lobby.kind}" href="${href}" aria-label="${e(`${nameSaid(lobby)}, ${heard}. ${inFew(lobby)}`)}"><span class="l-cover l-${lobby.kind}"${fields}>${cover(lobby.kind, "cast" in t ? t.cast : [], at, "art" in t ? t.art : null)}</span><span class="l-says"><b class="cap">${e(nameSaid(lobby))}</b><span${airs}>${e(on)}</span></span><span class="l-join">${say}</span></a>`;
}
/** Where the yellow button goes, and what it says of it: a football game's lobby that's on, or tonight's; else the first of the open ones. */
function joining(w: Wall): { href: string; line: string } {
  const game = w.tiles.find((t) => "match" in t);
  if (game && "match" in game) return { href: game.lobby.go!, line: `${matchLine(game.match)}, ${game.match.state === "in" ? "on now" : game.match.at ? said(game.match.at).split(" ")[0].toLowerCase() : "today"}` };
  const first = w.tiles.find((t) => "show" in t);
  return first && "show" in first ? { href: lobbyPaths.door(first.show.season.id, first.show.lobby.kind, { episode: first.show.episode }), line: `${nameSaid(first.show.lobby)}, ${seasonLine(first.show.season)}` } : { href: "/play", line: "Football, no account needed" };
}

/** The new front page with today's wall in it. `at`: where its own pictures are, which the page says. With nothing to be read (the database away), what it opens on is what's always so: the box, the two buttons and the rest of the page. */
export async function withWall(html: string): Promise<string> {
  const at = /data-files="([^"]*)"/.exec(html)?.[1] ?? "/play/";
  const w = await wallNow();
  const join = w ? joining(w) : { href: "/play", line: "Football, no account needed" };
  const fill: Record<string, string> = {
    posters: w ? w.posters.map((p, i) => posterOf(p, i, at)).join("") : "",
    lobbies: w ? w.tiles.map((t) => rowOf(t, at)).join("") : "",
    "join-line": e(join.line),
    "join-href": e(join.href),
    "make-href": w?.posters[0] ? (w.posters[0].season ? lobbyPaths.show(w.posters[0].season, { friends: true }) : "/start/1") : "/start/1",
  };
  return html.replace(/\[\[([\w-]+)\]\]/g, (all, k: string) => fill[k] ?? all);
}
