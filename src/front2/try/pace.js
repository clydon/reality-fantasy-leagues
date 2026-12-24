// One game, everybody at their own pace: the page's strongest claim, seen and not told, four ways. a: the same game on two phones, four episodes apart, and
// yours opening as you watch; d: everybody along the same season, and one scoreboard that stops where you have; b: a season that ended years ago, starting tonight; c: a pick that stays open till you press play.
import { $, $$, between, mix, out, put } from "../kit/kit.js";
import { PEOPLE, face } from "../kit/shows.js";
import { timed } from "./timed.js";

const LOCK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.500 10.500V7.500a4.500 4.500 0 0 1 9 0v3"/><rect x="4.500" y="10.500" width="15" height="10.500" rx="1.500"/></svg>`;
const EPISODES = 10;
/** Points by the end of each episode, made up: you're third, then you're not. */
const POINTS = { you: [6, 11, 17, 26, 33, 41, 52, 58, 67, 75], maya: [7, 13, 21, 25, 31, 39, 47, 55, 62, 70], dev: [5, 12, 18, 22, 30, 36, 43, 50, 55, 61] };
const ALL = Object.keys(POINTS);
/** Which episode each of you is on: as it's found, and then all the way to the last, nobody at anybody else's pace. */
const ON = [{ you: 3, maya: 7, dev: 5 }, { you: 5, maya: 8, dev: 6 }, { you: 7, maya: 9, dev: 8 }, { you: 9, maya: 10, dev: 9 }, { you: 10, maya: 10, dev: 10 }];
const SAYS = ["Same game, each at your own pace. Scores stay shut till you say you’ve watched.", "You watched when you felt like it. And you won."];

export function ahead(el) {
  const pin = $(".pin", el);
  pin.innerHTML = `<div class="y-say"><h2 class="cap">Maya’s four<br>episodes ahead.<br>You can still win.</h2><h2 class="cap">Nobody waited.<br>Nobody got spoiled.</h2>${SAYS.map((s) => `<p>${s}</p>`).join("")}</div>
    <div class="p2-two">${["you", "maya"].map((k) => `<div class="p2-one" data-who="${k}" style="--c1:${PEOPLE[k].colour}"><header>${face(k, 38)}<span><small>${k === "you" ? "You see up to" : `${PEOPLE[k].name} sees up to`}</small><b class="wide"></b></span></header>
      <i class="p2-track">${"<i></i>".repeat(EPISODES)}</i>
      <div class="p2-rows">${ALL.map((w) => `<div class="p2-row${w === k ? " me" : ""}">${face(w, 32)}<span><b>${PEOPLE[w].name}</b><small></small></span><i class="num"></i></div>`).join("")}</div>
      <p class="p2-shut"></p></div>`).join("")}</div>
    <p class="p2-eg">Example numbers</p>`;
  const [first, last] = $$("h2", pin);
  const says = $$(".y-say p", pin);
  const cards = $$(".p2-one", pin).map((c) => ({ el: c, k: c.dataset.who, ep: $("header b", c), ticks: $$(".p2-track > i", c), rows: $$(".p2-row", c), box: $(".p2-rows", c), shut: $(".p2-shut", c) }));
  let state = -1;
  let high = 48;
  function set(s) {
    if (s === state) return;
    const was = state;
    state = s;
    const on = ON[s];
    cards.forEach((c) => {
      const e = on[c.k];
      const text = `Ep ${e}`;
      if (c.ep.textContent !== text) {
        c.ep.textContent = text;
        if (was >= 0) c.ep.animate?.([{ transform: "translate3d(0, 60%, 0)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
        c.el.classList.remove("opens");
        if (was >= 0) {
          // (Asked how wide it is, the browser starts the light over.)
          c.el.getBoundingClientRect();
          c.el.classList.add("opens");
        }
      }
      c.ticks.forEach((t, i) => t.classList.toggle("seen", i < e));
      const worth = (w) => POINTS[w][Math.min(e, on[w]) - 1];
      const order = [...ALL].sort((a, b) => worth(b) - worth(a));
      c.rows.forEach((r, i) => {
        const w = ALL[i];
        r.style.transform = `translate3d(0, ${order.indexOf(w) * high}px, 0)`;
        r.classList.toggle("first", !order.indexOf(w));
        const [who, points] = [$("small", r), $(".num", r)];
        const far = on[w] - e;
        who.textContent = w === c.k || !far ? "" : far > 0 ? `${far} ahead` : `on Ep ${on[w]}`;
        points.textContent = worth(w);
      });
      c.shut.innerHTML = e < EPISODES ? `${LOCK}<span><b>Episode ${e + 1}</b> opens when ${c.k === "you" ? "you’ve" : "Maya’s"} watched it</span>` : "<span><b>That’s the season</b> Everybody’s seen all of it</span>";
    });
  }
  /** You catch up in one swipe, and it's seen: an episode, and the next, each opening its scores. */
  const clock = timed([2500], () => set(Math.min(ON.length - 1, Math.floor(clock.is[0] * (ON.length - 1) + 0.96))));
  let told = -1;
  return {
    measure() {
      high = cards[0].box.clientHeight / ALL.length;
      cards.forEach((c) => c.box.style.setProperty("--row", `${high}px`));
      const s = state;
      state = -1;
      set(Math.max(0, s));
    },
    run(px, size) {
      const s = Number(px > size * 0.5);
      clock.to(0, s);
      if (s === told) return;
      told = s;
      [first, last].forEach((h, i) => h.classList.toggle("on", i === s));
      says.forEach((p, i) => p.classList.toggle("on", i === s));
    },
  };
}

/** d: the same, on one scoreboard: a reader who'd never seen it took a's two for a mistake, one person with two different scores. */
export function board(el) {
  const pin = $(".pin", el);
  pin.innerHTML = `<div class="y-say"><h2 class="cap">Maya’s four<br>episodes ahead.<br>You can still win.</h2><h2 class="cap">Nobody waited.<br>Nobody got spoiled.</h2>${SAYS.map((x) => `<p>${x}</p>`).join("")}</div>
    <div class="p4-one"><div class="p4-road"><i class="p4-track">${"<i></i>".repeat(EPISODES)}</i>${["dev", "maya", "you"].map((k) => `<span class="p4-here" data-who="${k}">${face(k, 40)}<b class="num"></b></span>`).join("")}</div>
      <p class="p4-upto"><b class="cap"></b><small>Example</small></p>
      <div class="p4-rows">${ALL.map((w) => `<div class="p4-row${w === "you" ? " me" : ""}">${face(w, 40)}<b>${PEOPLE[w].name}</b><i class="num"></i></div>`).join("")}</div>
      <p class="p4-shut"></p></div>`;
  const [first, last] = $$("h2", pin);
  const says = $$(".y-say p", pin);
  const card = $(".p4-one", pin);
  const [ticks, here, rows, box, shut, upto] = [$$(".p4-track > i", card), $$(".p4-here", card), $$(".p4-row", card), $(".p4-rows", card), $(".p4-shut", card), $(".p4-upto b", card)];
  let state = -1;
  let high = 56;
  function set(s) {
    if (s === state) return;
    const was = state;
    state = s;
    const on = ON[s];
    const e = on.you;
    // Everybody stands where they've got to; two on the same one, one behind the other.
    const wide = $(".p4-track", card).clientWidth;
    here.forEach((x) => {
      const k = x.dataset.who;
      const beside = ["you", "maya", "dev"].filter((w) => on[w] === on[k]).indexOf(k);
      x.style.transform = `translate3d(${((on[k] - 0.5) / EPISODES) * wide - 20 - beside * 27}px, 0, 0)`;
      x.style.zIndex = 5 - beside;
      $("b", x).textContent = beside ? "" : `Ep ${on[k]}`;
    });
    ticks.forEach((t, i) => t.classList.toggle("seen", i < e));
    upto.textContent = e < EPISODES ? `Your scores, up to Episode ${e}` : "The final scores";
    const order = [...ALL].sort((a, b) => POINTS[b][e - 1] - POINTS[a][e - 1]);
    rows.forEach((r, i) => {
      const w = ALL[i];
      r.style.transform = `translate3d(0, ${order.indexOf(w) * high}px, 0)`;
      r.classList.toggle("first", !order.indexOf(w));
      $(".num", r).textContent = POINTS[w][e - 1];
    });
    shut.innerHTML = e < EPISODES ? `${LOCK}<span>Episode ${e + 1} opens when you’ve watched it</span>` : "<span>Everybody’s seen it all</span>";
    if (was < 0) return;
    card.classList.remove("opens");
    // (Asked how wide it is, the browser starts the light over.)
    card.getBoundingClientRect();
    card.classList.add("opens");
  }
  /** You catch up in one swipe, and it's seen: an episode, and the next, each opening its scores. */
  const clock = timed([2600], () => set(Math.min(ON.length - 1, Math.floor(clock.is[0] * (ON.length - 1) + 0.96))));
  let told = -1;
  return {
    measure() {
      high = box.clientHeight / ALL.length;
      box.style.setProperty("--row", `${high}px`);
      const s = state;
      state = -1;
      set(Math.max(0, s));
    },
    run(px, size) {
      const s = Number(px > size * 0.5);
      clock.to(0, s);
      if (s === told) return;
      told = s;
      [first, last].forEach((h, i) => h.classList.toggle("on", i === s));
      says.forEach((p, i) => p.classList.toggle("on", i === s));
    },
  };
}

/** b: a season that ended years ago, and everybody at its first episode tonight; a swipe later it's Sunday, and nobody's where anybody else is. */
const LONG = 12;
const SUNDAY = { you: 4, maya: 9, dev: 6, riley: 2 };
export function years(el) {
  const pin = $(".pin", el);
  pin.innerHTML = `<div class="y-say"><h2 class="cap on">It ended in 2014.<br>Your game starts<br>tonight.</h2><p>Any season that’s out is a game you can start. Make your picks, press play on Episode 1.</p><p>Then watch as fast or as slow as you like. Nobody sees past their own episode.</p></div>
    <div class="p2-run"><p class="p2-what"><b class="cap">The Amazing Race 24</b><small>12 episodes, all out since 2014</small></p>
      <p class="p2-day cap"><span>Tonight</span><span>Sunday</span></p>
      ${Object.keys(SUNDAY).map((k) => `<div class="p2-lane" data-who="${k}" style="--c1:${PEOPLE[k].colour}"><i class="p2-line">${"<i></i>".repeat(LONG)}</i><span class="p2-at">${face(k, 44)}<b class="num"></b></span></div>`).join("")}</div>`;
  const says = $$(".y-say p", pin);
  const days = $$(".p2-day span", pin);
  const lanes = $$(".p2-lane", pin).map((l) => ({ k: l.dataset.who, line: $(".p2-line", l), ticks: $$(".p2-line > i", l), at: $(".p2-at", l), ep: $("b", l) }));
  const clock = timed([1500], draw);
  function draw() {
    const t = clock.is[0];
    lanes.forEach((l, i) => {
      const g = out(between(t, i * 0.09, 0.72 + i * 0.09));
      const e = mix(1, SUNDAY[l.k], g);
      const wide = l.line.clientWidth;
      put(l.at, { x: ((e - 0.5) / LONG) * wide - 22 });
      l.ticks.forEach((x, n) => x.classList.toggle("seen", n < Math.floor(e + 0.02)));
      const words = `Ep ${Math.floor(e + 0.02)}`;
      if (l.ep.textContent !== words) l.ep.textContent = words;
    });
    const late = between(t, 0.05, 0.3);
    put(days[0], { x: -late * 40, o: 1 - late });
    put(days[1], { x: (1 - late) * 40, o: late });
  }
  let state = -1;
  return {
    measure: draw,
    run(px, size) {
      const s = Number(px > size * 0.5);
      clock.to(0, s);
      if (s === state) return;
      state = s;
      says.forEach((p, i) => p.classList.toggle("on", i === s));
    },
  };
}

/** c: the pick that stays open till you press play, and the button to press. A tap presses it; so does the next swipe. */
export function press(el) {
  const pin = $(".pin", el);
  pin.innerHTML = `<div class="y-say"><h2 class="cap on">Nothing closes<br>till you<br>press play.</h2><p>Pick any time before you watch. Wednesday at 8, or Sunday at midnight.</p><p>Now it’s locked. Your friends’ picks open once you’ve watched it too.</p></div>
    <div class="p2-press"><p class="p2-what"><b class="cap">Episode 5</b><small>Who’s safe this week?</small></p>
      ${[["maya", "Pressed play on Wednesday"], ["dev", "Pressed play on Thursday"]].map(([k, t]) => `<div class="p2-friend">${face(k, 40)}<span><b>${PEOPLE[k].name}</b><small>${t}</small></span><em>${LOCK}Pick hidden</em></div>`).join("")}
      <div class="p2-mine"><span class="p2-photo"></span><span class="p2-you"><b>Your pick</b><small class="p2-when"></small></span><button type="button" class="p2-play" aria-pressed="false" aria-label="Press play"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="go" d="M7 4.500v15l12.500-7.500z"/><path class="ok" d="M4.500 12.500l5 5L19.500 7"/></svg></button></div></div>`;
  const [says, box, play, when] = [$$(".y-say p", pin), $(".p2-mine", pin), $(".p2-play", pin), $(".p2-when", pin)];
  let state = -1;
  let tapped = null;
  let past = 0;
  const show = () => {
    const s = tapped ?? past;
    if (s === state) return;
    state = s;
    says.forEach((p, i) => p.classList.toggle("on", i === s));
    box.classList.toggle("shut", !!s);
    play.setAttribute("aria-pressed", String(!!s));
    when.textContent = s ? "Locked at 11:52 PM" : "Still open";
  };
  play.addEventListener("click", () => ((tapped = state ? 0 : 1), show()));
  return {
    photo: (html) => ($(".p2-photo", pin).innerHTML = html),
    measure() {},
    run(px, size) {
      const s = Number(px > size * 0.5);
      if (s !== past) [past, tapped] = [s, null];
      show();
    },
  };
}
