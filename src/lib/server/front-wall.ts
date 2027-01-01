import { epName } from "@/lib/game/show-words";
import type { LobbyMatch, LobbySeason } from "@/lib/lobbies";
import { dotsOf, howMany, inFew, lobbyPaths, matchLine, nameSaid, others, seasonLine } from "@/lib/lobbies";
import { sidesOf, teamLook } from "@/lib/team-look/colours";
import { lettersSvg, markSvg, splitOf, sportOf } from "@/lib/team-look/draw";
import { easternDay } from "@/lib/game/tv-listings";
import { wallNow, type Wall, type WallPoster } from "./lobby-pages";

// What changes through the day on the front page (docs/PLAN-lobbies.md; src/front2/first), written into the file as it's handed out (front.ts): the posters, the open lobbies and where Join goes. So it's all there
// before any of the page's code runs, and nothing on it is ever empty or jumps. Plain markup, in the page's own classes: src/front2/first/style.css has what each is.
// A lobby is drawn in one place here (`rowOf`), as it is in the app (src/new/lobbies/row.tsx).

const e = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** A time as it is in the East, where most who come are. The page puts the phone's own in its place before it's seen (first.js). */
const hour = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
const said = (iso: string) => hour.format(new Date(iso)).replace(":00", "");
const part = (iso: string) => ((t) => (/PM$/.test(t) && Number(t.split(":")[0]) % 12 >= 5 ? "tonight" : "today"))(hour.format(new Date(iso)));
const today = (iso: string) => easternDay(new Date(iso)) === easternDay(new Date());

/** How wide each character of the page's lettering is at 700, in hundredths of its size (src/play/fonts/archivo.woff2), so a name's set to fit here and nothing's measured, or moves, on the phone. */
const WIDE: Record<string, number> = Object.fromEntries(([[27, "ijl’'"], [31, "I,.!:"], [35, "ft-"], [38, "r"], [20, " "], [53, "zvyx"], [58, "aceks"], [61, "bdghnopqu0123456789J?L"], [65, "TFZ"], [70, "EPSVXY"], [75, "ABCDHKNRU&"], [80, "GOQw"], [89, "mM"], [96, "W"]] as const).flatMap(([w, all]) => [...all].map((c) => [c, w])));
const wide = (s: string, px: number) => ([...s].reduce((n, c) => n + (WIDE[c] ?? 65), 0) * px) / 100;
/** How many lines somebody's words take in so much room. */
const linesIn = (s: string, px: number, room: number) => s.split(" ").reduce<[number, number]>(([n, x], w) => (x && x + wide(` ${w}`, px) <= room ? [n, x + wide(` ${w}`, px)] : [n + 1, wide(w, px)]), [0, 0])[0];
/** The least room there is under a poster (style.css's own least). */
const ROOM = 96;
/** What a poster is, under it, two lines whatever it's called: its name and its season. A long name steps down a size, then has both lines with the season on its end; one longer still has a wider poster to stand under. Never cut off. */
function under(p: WallPoster): { html: string; room: number } {
  const px = [13.5, 12.5, 12].find((x) => wide(p.name, x) <= ROOM);
  if (px) return { html: `<b style="font-size:${px}px">${e(p.name)}</b>${p.under ? `<small>${e(p.under)}</small>` : ""}`, room: 0 };
  const whole = p.name + p.tail;
  let room = ROOM;
  while (room < 190 && (linesIn(whole, 12.5, room) > 2 || whole.split(" ").some((w) => wide(w, 12.5) > room))) room += 4;
  return { html: `<b class="l-two">${e(p.name)}<span>${e(p.tail)}</span></b>`, room: room > ROOM ? room : 0 };
}

/** Two teams on their two fields, the split between them and the sport's mark on it: the app's own (src/lib/team-look/view.tsx Versus), corner to corner, with room over the first for when it's on. */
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
  // When, at its top right, in the app's own on-air plate (src/new/hub/channels/below.tsx): red while it's on, dark for later today. With none it's there whenever you like.
  const when = p.when === "live" ? '<span class="cap l-when l-now"><i></i>Live</span>' : p.when === "tonight" ? `<span class="cap l-when">${p.at ? `<time datetime="${e(p.at)}">${said(p.at)}</time>` : "Tonight"}</span>` : "";
  const { html, room } = under(p);
  const whole = p.kind === "game" ? `${p.name}, ${p.under}` : p.name + p.tail;
  // (What it's found by: a game by its league and its letters too.)
  const found = p.match ? `${whole} ${p.match.away.abbr} ${p.match.home.abbr}` : whole;
  return `<a class="l-poster" data-k="${p.kind === "game" ? "sport" : "show"}" data-name="${e(found)}" href="${href}" aria-label="${e(`${whole}${p.when === "live" ? ", on now" : p.when === "tonight" ? `, ${p.at ? `${part(p.at)} at ${said(p.at)}` : "tonight"}` : ""}`)}"${room ? ` style="--w:${room}px"` : ""}><span class="l-art">${art}${when}</span><span class="l-is">${html}</span></a>`;
}

type Cast = { name: string; photo: string | null }[];
const NOBODY = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.6"/><path d="M3 24c0-6 4-9.500 9-9.500s9 3.500 9 9.500z"/></svg>';
const face = (cast: Cast, i: number, at: string, more = "", cls = "") => `<span class="${cls}">${cast[i]?.photo ? `<img src="${e(placed(cast[i].photo!, at))}" alt="" loading="lazy" decoding="async">` : NOBODY}${more}</span>`;
/** The game as the thing you'd do in it, as Start a game draws it (src/new/covers), small. Nobody on it is said to have gone: whoever's grey is nobody. */
function cover(kind: string, cast: Cast, at: string, art: string | null): string {
  // Whose people can't be drawn on this page has its own picture there, and never a row of grey ones.
  if (cast.filter((c) => c.photo).length < (kind === "few" ? 3 : 2) && mayAsk(art)) return `<img src="${e(placed(art!, at))}" alt="" decoding="async">${kind === "see" ? '<b class="num on l-yes">YES</b><b class="num l-no">NO</b>' : ""}`;
  if (kind === "pot") return `${face(cast, 0, at)}${face([], 0, at, "", "l-out")}${face(cast, 1, at)}`;
  if (kind === "see") return `${face(cast, 0, at, '<b class="num on">YES</b>')}${face(cast, 1, at, '<b class="num">NO</b>')}`;
  if (kind === "watch") return '<svg class="l-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
  return [0, 1, 2].map((i) => face(cast, i, at, "", "l-on")).join("");
}
/** A football game's: its two teams' letters on their fields, as its poster has them, and the call between them. */
function calls(m: LobbyMatch): { ground: string; html: string } {
  const kits = [m.away, m.home].map((t) => teamLook({ abbr: t.abbr, color: t.color, alt: t.alt }));
  const [a, b] = sidesOf(kits[0], kits[1]);
  return { ground: splitOf(a, b, 2), html: `${lettersSvg(kits[0], 18, a, 'class="l-a"')}<b class="num l-q">?</b>${lettersSvg(kits[1], 18, b, 'class="l-b"')}` };
}
/** A show and its season as they're said; its only one goes by its name alone. */
const showSaid = (t: { show: { season: LobbySeason }; only: boolean }) => (t.only ? t.show.season.name : seasonLine(t.show.season));
/** Which of it, after its name, where there's room (style.css: it goes whole or not at all). */
function which(t: Wall["tiles"][number]): string {
  if ("match" in t) return t.match.state === "in" ? "on now" : t.match.at ? part(t.match.at) : "today";
  const { airs, episode, season } = t.show;
  return airs && today(airs) ? part(airs) : !airs && t.now ? "on now" : epName(season.words, episode);
}
/** An open lobby: its cover, its name, what it's on, and what a tap does. */
function rowOf(t: Wall["tiles"][number], at: string): string {
  const { lobby } = "match" in t ? t : t.show;
  const n = howMany(lobby);
  const on = "match" in t ? matchLine(t.match) : showSaid(t);
  const href = lobby.go ?? ("show" in t ? lobbyPaths.door(t.show.season.id, lobby.kind, { episode: t.show.episode }) : "#");
  const game = "match" in t ? calls(t.match) : null;
  const real = dotsOf(lobby);
  const dots = real ? `<i class="l-dots" aria-hidden="true">${"<i></i>".repeat(real)}</i>` : "";
  const say = lobby.watch ? `<small>${n ? "<i></i>Watch" : "Watch"}</small>${n ? `<span><b class="num">${n}</b> watching</span>` : ""}` : n ? `<small>Join</small><span><b class="num">${n.toLocaleString("en-US")}</b> ${others(n)}</span>` : "<span>Join</span>";
  return `<a class="l-row" data-k="${"match" in t ? "sport" : "show"}" data-kind="${lobby.kind}" href="${href}" aria-label="${e(`${nameSaid(lobby)}, ${on}, ${which(t)}. ${inFew(lobby)}`)}"><span class="l-cover l-${lobby.kind}"${game ? ` style="background:${game.ground}"` : ""}>${game ? game.html : cover(lobby.kind, "cast" in t ? t.cast : [], at, "art" in t ? t.art : null)}</span><span class="l-says"><b class="cap">${e(nameSaid(lobby))}</b><span class="l-on"><span>${e(on)}</span><span>, ${e(which(t))}</span></span></span><span class="l-join">${say}${dots}</span></a>`;
}
/** Where the yellow button goes, and what it says of it: a football game's lobby that's on, or tonight's; else the first of the open ones. */
function joining(w: Wall): { href: string; line: string } {
  const game = w.tiles.find((t) => "match" in t);
  if (game && "match" in game) return { href: game.lobby.go!, line: `${matchLine(game.match)}, ${which(game)}` };
  const first = w.tiles.find((t) => "show" in t);
  return first && "show" in first ? { href: lobbyPaths.door(first.show.season.id, first.show.lobby.kind, { episode: first.show.episode }), line: `${nameSaid(first.show.lobby)}, ${showSaid(first)}` } : { href: "/play", line: "Football, no account needed" };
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
