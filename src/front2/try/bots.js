// Calling a football game, three ways to say it (docs/design-round/front-page-2.md): a, the moment; b, who you're up against; c, the game that's on next. The
// question, its odds, and what each of them said and won are /play's own engine's (kit/party.js). An answer looks like an answer and never like a result: what's
// right turns green only once it's happened. With rooms open it's friends round the same question, and theirs are the words.
import { $, $$, between, clamp, fade, mix, out, put, view } from "../kit/kit.js";
import { COMPUTERS, FRIENDS, ROOMS } from "../kit/party.js";
import { face } from "../kit/shows.js";
import { timed } from "./timed.js";

const PAYS = { yes: 27, no: -20 };
const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);
const pet = ({ name, html }, you) => `<span class="b2-pet${you ? " you" : ""}">${html}<b>${name}</b>${you ? '<em class="num"></em>' : ""}</span>`;

/** a: the question, everybody going to what they say, and a swipe later, what happened. */
export function moment(el) {
  el.classList.toggle("rooms", ROOMS);
  const crowd = ROOMS ? FRIENDS : COMPUTERS;
  const scene = $(".b2-scene", el);
  scene.innerHTML = `<div class="b2-q"><small>A real game, two minutes to halftime</small><b class="cap b2-ask">A touchdown before halftime?</b><b class="cap b2-came">Touchdown!</b></div>
    <div class="b2-says">${["yes", "no"].map((k) => `<button type="button" data-say="${k}" aria-pressed="false"><b class="cap">${k}</b><small>Right wins ${k === "yes" ? 27 : 15} points</small><span class="b2-in">${k === "yes" ? pet({ name: "You", html: face("you", 40) }, true) : ""}${crowd.filter((c) => c[1] === k).map((c) => pet(c[0])).join("")}</span></button>`).join("")}</div>`;
  const [ask, came] = [$(".b2-ask", el), $(".b2-came", el)];
  const small = $(".b2-q small", el);
  const you = $(".b2-pet.you", el);
  const sides = $$("[data-say]", el);
  let mine = "yes";
  const order = () => $$(".b2-pet", el);
  const worth = (x) => (x === you ? PAYS[mine] : crowd.find((c) => c[0].name === $("b", x).textContent)[2]);
  const clock = timed([1700, 1000], draw);
  function draw() {
    const [here, over] = clock.is;
    order().forEach((x, i, l) => {
      // In twos and threes, as people do, and you last.
      const turn = x === you ? 0.62 : ((i * 3) % (l.length - 1)) * 0.085;
      const t = out(between(here, turn, turn + 0.34));
      put(x, { y: (1 - t) * -96 - Math.sin(between(over, 0.1, 0.6) * Math.PI) * (worth(x) > 0 ? 16 : -5), s: mix(0.6, 1, t), o: clamp(t * 3) });
      // Whoever's right, and yours in points: what the others had on it is a game's business, not a first look's.
      fade(x.firstElementChild, worth(x) > 0 ? 1 : 1 - between(over, 0.2, 0.5) * 0.55);
      if (x !== you) return;
      const g = out(between(over, 0.3, 0.9));
      const m = x.lastElementChild;
      m.textContent = signed(Math.round(worth(x) * g) || 0);
      m.classList.toggle("up", worth(x) > 0);
      fade(m, clamp(g * 3));
    });
    const h = out(between(over, 0, 0.35));
    put(ask, { y: -h * 16, o: 1 - clamp(h * 2) });
    fade(small, 1);
    put(came, { s: mix(1.5, 1, h), r: mix(-5, -2, h), o: h });
    el.classList.toggle("came", over > 0.12);
  }
  const say = (k) => {
    const from = you.getBoundingClientRect();
    mine = k;
    sides.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.say === k)));
    const home = $(`[data-say="${k}"] .b2-in`, el);
    if (you.parentElement !== home) {
      home.prepend(you);
      const to = you.getBoundingClientRect();
      if (from.width) you.firstElementChild.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(.16,1,.3,1)" });
    }
    draw();
  };
  sides.forEach((b) => b.addEventListener("click", () => say(b.dataset.say)));
  say("yes");
  return {
    run(px, size) {
      clock.to(0, Number(px > -view.h * 0.34));
      clock.to(1, Number(px > size * 0.5));
    },
  };
}

/** b: who you're up against. Six of them, each with the temper it plays by (src/play/computers.ts); a swipe later there's a question, and what each says to it is
 *  just like them. */
const TEMPERS = [
  ["Rex", "Bets big till he’s ahead", 40], ["Gus", "Always takes the long shot", 10], ["Joy", "Says yes to everything", 40],
  ["Ada", "Plays the odds", 20], ["Ivy", "Bets small", 10], ["Max", "Just guesses", 10],
];
export function company(el) {
  el.classList.toggle("rooms", ROOMS);
  const scene = $(".b2-scene", el);
  scene.innerHTML = `<div class="b2-all">${TEMPERS.map(([name, temper, bet]) => {
    const [{ html }, says] = COMPUTERS.find((c) => c[0].name === name);
    return `<div class="b2-one" style="--c1:${/background:(#\w+)/.exec(html)[1]}">${html}<b class="cap">${name}</b><small>${temper}</small><span class="b2-call"><b class="cap">${says}</b><small>${bet}<br>points</small></span></div>`;
  }).join("")}</div>`;
  const all = $$(".b2-one", el);
  const [heads, words] = [$$(".g-alone h2", el), $$(".g-alone p", el)];
  const clock = timed([900, 900], draw);
  let state = -1;
  function draw() {
    const [here, called] = clock.is;
    all.forEach((x, i) => {
      const t = out(between(here, i * 0.08, 0.55 + i * 0.08));
      put(x, { y: (1 - t) * 60, r: (1 - t) * (i % 2 ? 5 : -5), o: clamp(t * 3) });
      const g = out(between(called, i * 0.09, 0.5 + i * 0.09));
      put(x.lastElementChild, { y: (1 - g) * 80 });
      fade(x.children[2], 1 - clamp(g * 3));
    });
  }
  return {
    run(px, size) {
      clock.to(0, Number(px > -view.h * 0.4));
      const s = Number(px > size * 0.5);
      clock.to(1, s);
      if (s === state) return;
      state = s;
      [heads, words].forEach((l) => l.forEach((x, i) => x.classList.toggle("on", i === s)));
    },
  };
}

/** c: the game that's on tonight, or the next one there is; and the sort of thing it'll ask you, one after another as a night goes. */
const ASKS = [["First quarter", "Do they score on this drive?"], ["Two minutes to halftime", "A touchdown before halftime?"], ["Fourth quarter", "Who scores next?"]];
export function tonight(el, game) {
  el.classList.toggle("rooms", ROOMS);
  $("[data-tonight]", el).innerHTML = game ? `<span>${game.when}.</span><br>${game.away} at ${game.home}.` : "<span>Football, any night.</span>";
  const scene = $(".b2-scene", el);
  scene.innerHTML = `<div class="b2-feed">${ASKS.map(([when, ask], i) => `<div class="b2-asked"><small>${when}</small><b class="cap">${ask}</b><span>${(i === 2 && game ? [game.awayShort, game.homeShort] : ["Yes", "No"]).map((x) => `<i class="cap">${x}</i>`).join("")}</span></div>`).join("")}</div>`;
  const cards = $$(".b2-asked", el);
  const clock = timed([2100], draw);
  function draw() {
    const t = clock.is[0];
    cards.forEach((c, i) => {
      const g = out(between(t, i * 0.3, i * 0.3 + 0.36));
      put(c, { y: (1 - g) * 90, o: clamp(g * 2) });
    });
  }
  return { run: (px) => clock.to(0, Number(px > -view.h * 0.34)) };
}
