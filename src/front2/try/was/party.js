// The party game (gameyourshow.com/play), being played: a real game's real question, everybody choosing a side, and the points landing. The question, its odds,
// what each computer said and what it won or lost are /play's own engine's, on the game that comes with it (Denver at Las Vegas, December 20, two minutes from
// halftime: src/play/kept-game.json); no names of people, and it's football whatever the month.
//
// ROOMS: friends with four letters to send. The page says it only while they're open: who hands it out says so on it (`<html data-rooms>`, src/lib/server/
// front.ts), and with them shut it's you and the bots, and nothing anywhere offers more. On a page of our own it's drawn open, and #see-bots shows it shut.
import { $, $$, between, both, clamp, fade, make, mix, out, put, reduce } from "../../kit/kit.js";
import { PEOPLE, face } from "../../kit/shows.js";

const said = document.documentElement.dataset;
export const ROOMS = !/^#see-bots/.test(location.hash) && (said.rooms != null || said.signups == null);

const pet = (name, animal, colour) => ({ name, html: `<span class="k-face" style="background:${colour}"><img src="${animal}" alt=""></span>` });
const PLAY = "https://gameyourshow.com/play";
/** Who said what, and what it did: 43 in 100 said yes, so a yes pays more. */
const COMPUTERS = [
  [pet("Rex", "a/shark.svg", "#5089c9"), "no", -40], [pet("Joy", "a/chick.svg", "#e86f9a"), "yes", 53], [pet("Ada", "a/elephant.svg", "#cfc8bb"), "no", -20],
  [pet("Gus", "a/moose.svg", "#f2804b"), "yes", 13], [pet("Max", "a/monkey.svg", "#a76bb0"), "no", -10], [pet("Ivy", "a/hedgehog.svg", "#8db85e"), "no", -10],
];
const FRIENDS = ["maya", "dev", "riley", "sam"].map((k, i) => [{ name: PEOPLE[k].name, html: face(k, 40) }, ["no", "yes", "no", "yes"][i], [-20, 27, -10, 13][i]]);
/** You: yes, unless you say. */
const PAYS = { yes: 27, no: -20 };
const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);

export function party(el) {
  const crowd = ROOMS ? FRIENDS : COMPUTERS;
  el.classList.toggle("rooms", ROOMS);
  const card = $(".g-card", el);
  let mine = "yes";
  let had = 0;
  const all = [[{ name: "You", html: face("you", 40) }, null, 0], ...crowd];
  $(".g-pets", el).innerHTML = all.map(([p], i) => `<span class="g-pet${i ? "" : " you"}">${p.html}<b>${p.name}</b><em class="num"></em></span>`).join("");
  const pets = $$(".g-pet", el);
  const sides = $$("[data-say]", el);
  const answer = (i) => (i ? crowd[i - 1][1] : mine);
  const worth = (i) => (i ? crowd[i - 1][2] : PAYS[mine]);
  /** Where each one stands: in a row over the question, then in a line under what they said. */
  let spots = [];
  const measure = () => {
    const w = $(".g-pets", el).clientWidth;
    const [size, small] = [pets[0].offsetWidth, $("[data-say] small", el)];
    // Under what the answer says and pays, side by side, closer the more of them there are.
    const foot = card.offsetTop + small.offsetTop + small.offsetHeight + 9;
    const seen = { yes: 0, no: 0 };
    const top = Math.min(size, w / all.length);
    spots = all.map((_, i) => {
      const k = answer(i);
      const many = all.filter((_, m) => answer(m) === k).length;
      const step = Math.min(size, (w / 2 - 6) / many);
      const left = (k === "yes" ? 0 : w / 2) + (w / 2 - many * step) / 2 + seen[k]++ * step - (size - step) / 2;
      return { from: [(w - all.length * top) / 2 + i * top - (size - top) / 2, 0], to: [left, foot] };
    });
  };
  const choose = (k) => {
    mine = k;
    sides.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.say === k)));
    measure();
    run(had);
  };
  sides.forEach((b) => b.addEventListener("click", () => choose(b.dataset.say)));
  const came = $(".g-came", el);
  const code = $$(".g-code b", el);
  function run(p) {
    had = p;
    code.forEach((b, i) => put(b, { y: mix(60, 0, out(between(p, i * 0.025, 0.08 + i * 0.025))), o: between(p, i * 0.025, 0.05 + i * 0.025) }));
    put(card, { y: mix(50, 0, out(between(p, 0, 0.14))), o: between(p, 0, 0.1) });
    // In twos and threes, as people do, and you last.
    pets.forEach((el, i) => {
      if (!spots[i]) return;
      const turn = i ? 0.2 + ((i * 5) % 7) * 0.035 : 0.42;
      const t = both(between(p, turn, turn + 0.12));
      const drop = ROOMS && i ? out(between(p, 0.02 + i * 0.02, 0.1 + i * 0.02)) : 1;
      const [a, b] = [spots[i].from, spots[i].to];
      put(el, { x: mix(a[0], b[0], t), y: mix(a[1], b[1], t) - Math.sin(t * Math.PI) * 34 - (1 - drop) * 220, o: clamp(drop * 2) });
    });
    const t = between(p, 0.66, 0.7);
    const over = reduce ? Number(t > 0.5) : t;
    fade(card, p < 0.1 ? between(p, 0, 0.1) : 1);
    fade($(".g-ask", el), 1 - over);
    put(came, { s: mix(1.5, 1, out(over)), r: mix(-6, -3, out(over)), o: over });
    el.classList.toggle("came", over > 0.5);
    pets.forEach((x, i) => {
      const g = out(between(p, 0.72 + (i % 4) * 0.02, 0.84 + (i % 4) * 0.02));
      const n = worth(i);
      const words = signed(Math.round(n * g) || (n < 0 ? -0 : 0));
      const m = x.lastElementChild;
      if (m.textContent !== words) m.textContent = words;
      m.classList.toggle("up", n > 0);
      fade(m, clamp(g * 3));
    });
  }
  choose("yes");
  return { run, measure: () => (measure(), run(had)) };
}
export { make, PLAY, COMPUTERS, FRIENDS };
