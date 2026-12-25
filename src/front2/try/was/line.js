// One thin line over the first screen's picture, for somebody who came for the party game, and only when there's a reason: a phone that's played before gets
// theirs back, else there's a football game on now or within the hour. It stands on what's under it, so it comes and goes and nothing moves. What it knows is
// the phone's own and a list that came with the page (scripts/front/games-on.js); then, only on such a night, the phone asks ESPN whether that's still so.
// Our server's asked nothing. On a page of our own, #see-back and #see-live show each.
import { $, make } from "../../kit/kit.js";
import GAMES from "../../football.json";

const PLAY = "https://gameyourshow.com/play";
const see = /^#see-(back|live)/.exec(location.hash)?.[1] ?? null;
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(`gys-play:${k}`));
  } catch {
    return null;
  }
};
const title = (s) => s.replace(/-/g, " ").replace(/(^| )./g, (x) => x.toUpperCase());

/** Whoever last played on this phone (src/play/keep.ts): who they are, and how they did. */
function theirs() {
  if (see === "back") return { me: { animal: "fox", colour: "#a76bb0", name: "Quick Fox" }, bank: 247, done: true };
  const me = read("me");
  const game = read((read("games") ?? [])[0] ?? "");
  // (An animal's a name, never an address: it's about to be in one.)
  if (!me || !/^[a-z-]{2,20}$/.test(me.animal) || !/^#[0-9a-f]{3,8}$/i.test(me.colour ?? "") || !game?.asked?.some((a) => a.mine)) return null;
  if (read("not-me") === `${me.animal}${me.name}`) return null;
  return { me: { ...me, name: me.name?.trim() || `Quick ${title(me.animal)}` }, bank: Number.isFinite(game.bank) ? Math.round(game.bank) : null, done: !!game.done };
}
/** How long a game goes on, in minutes, till ESPN says. */
const LASTS = 195;
/** The game on now, else one within the hour. `games`: [minutes since 1970, away, home], the last two null where nobody knows yet. */
export function tonight(now, games = GAMES) {
  const m = now / 6e4;
  const g = games.filter(([at]) => at <= m && m < at + LASTS).at(-1) ?? games.find(([at]) => at > m && at - m <= 60);
  return g ? { at: g[0], away: g[1], home: g[2], on: g[0] <= m, mins: Math.max(1, Math.round(g[0] - m)) } : null;
}

const bare = () => make(`<div class="y-line"><a href="${PLAY}"><i class="y-dot" hidden></i><span class="k-face y-face" hidden></span><span class="y-words"></span><b></b></a><button type="button" hidden>Not you?</button></div>`);
const two = (el, a, b) => {
  $(".y-words", el).replaceChildren(a, Object.assign(document.createElement("small"), { textContent: b, hidden: !b }));
};
function yours(who) {
  const el = bare();
  const f = $(".y-face", el);
  f.hidden = false;
  f.style.background = who.me.colour;
  f.innerHTML = `<img src="${see ? "a" : "/play/a"}/${who.me.animal}.svg" alt="">`;
  two(el, who.me.name, who.bank == null ? "" : `${who.bank} points${who.done ? " last time" : " so far"}`);
  $("a b", el).textContent = who.done ? "Play again" : "Carry on";
  $("button", el).hidden = false;
  $("button", el).addEventListener("click", () => {
    try {
      localStorage.setItem("gys-play:not-me", JSON.stringify(`${read("me")?.animal}${read("me")?.name}`));
    } catch {}
    el.remove();
  });
  return el;
}
function say(el, g) {
  $(".y-dot", el).hidden = !g.on;
  two(el, `${g.away} at ${g.home}`, `${g.on ? "On now" : `In ${g.mins} minute${g.mins === 1 ? "" : "s"}`}. No account`);
  $("a b", el).textContent = g.on ? "Play along" : "Play";
  return el;
}
/** ESPN's word on it, by the phone, as /play asks: one that's moved or over is null. */
async function still(g) {
  const b = await (await fetch("https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard", { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout?.(6000) })).json();
  const m = Date.now() / 6e4;
  const is = (b.events ?? [])
    .map((e) => {
      const c = e.competitions?.[0];
      const of = (k) => c?.competitors?.find((x) => x.homeAway === k)?.team?.location;
      return { at: Date.parse(e.date) / 6e4, state: c?.status?.type?.state, off: /DELAY|SUSPEND|POSTPON|CANCEL/.test(c?.status?.type?.name ?? ""), away: of("away"), home: of("home") };
    })
    .find((e) => Math.abs(e.at - g.at) < 90 && (!g.away || e.away === g.away || e.home === g.home));
  if (!is) return g.away ? g : null;
  return is.off || is.state === "post" ? null : { ...g, away: g.away ?? is.away, home: g.home ?? is.home, on: is.state === "in", mins: Math.max(1, Math.round(is.at - m)) };
}
/** Puts it where it goes, over what's in `hero`, if there's anything to say. */
export function line(hero) {
  const who = theirs();
  if (who) return hero.prepend(yours(who));
  const g = see === "live" ? { ...tonight(GAMES[0][0] * 6e4 + 18e5) } : tonight(Date.now());
  if (!g) return;
  const el = bare();
  if (g.away) hero.prepend(say(el, g));
  if (see) return;
  still(g)
    .then((x) => (x?.away ? (say(el, x), el.isConnected || hero.prepend(el)) : el.remove()))
    .catch(() => {});
}
