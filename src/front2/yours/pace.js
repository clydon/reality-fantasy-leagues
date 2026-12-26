// One game, everybody at their own pace: the page's strongest claim, seen and not told (the user, 2026-12-24: "Sell games at your own pace better"). Everybody
// stands along the same season, and there's one scoreboard, which stops where you have. A swipe later you've watched: each episode opens as you go, and you win.
import { $, $$, reduce } from "../kit/kit.js";
import { PEOPLE, face } from "../kit/shows.js";
import { timed } from "./timed.js";
import { paces } from "./hand.js";

const LOCK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V7.5a4.5 4.5 0 0 1 9 0v3"/><rect x="4.5" y="10.5" width="15" height="10.5" rx="1.5"/></svg>`;
const EPISODES = 10;
/** Points by the end of each episode, made up: you're third where you are, and you go past Maya only at the ninth. */
const POINTS = { you: [6, 11, 17, 23, 30, 37, 46, 54, 64, 75], maya: [7, 13, 21, 26, 33, 40, 48, 55, 62, 70], dev: [5, 12, 18, 22, 29, 36, 43, 50, 56, 61] };
const ALL = Object.keys(POINTS);
/** Which episode each of you is on: as it's found, and then an episode of yours at a time to the last, the other two at their own pace. */
const ON = [[3, 7, 5], [4, 7, 5], [5, 8, 6], [6, 8, 7], [7, 9, 8], [8, 9, 8], [9, 10, 9], [10, 10, 10]].map(([you, maya, dev]) => ({ you, maya, dev }));
/** When each of those comes, in ms, slower at the two that matter: the one you go past her in, and the last. */
const WHEN = [0, 300, 680, 1060, 1440, 1860, 2480, 3140];

/** `phones`: hers and yours, with the app's own standings in them (hand.js), in place of the scoreboard. */
export function board(el, phones = null) {
  const pin = $(".pin", el);
  if (phones) return paces(el);
  pin.innerHTML = `<div class="y-say"><div><h2 class="cap">Maya’s four<br>episodes ahead.<br>You can still win.</h2><p>Same game, each at your own pace. Scores stay shut till you say you’ve watched.</p></div>
      <div><h2 class="cap">Nobody waited.<br>Nobody got spoiled.</h2><p>You watched when you felt like it. <span class="r-won">And you won.</span></p></div></div>
    <div class="r-card"><div class="r-road"><i class="r-track">${"<i></i>".repeat(EPISODES)}</i>${["dev", "maya", "you"].map((k) => `<span class="r-here" data-who="${k}">${face(k, 40)}<b class="num"></b></span>`).join("")}</div>
      <p class="r-upto"><b class="cap"></b><small>Example</small></p>
      <div class="r-rows">${ALL.map((w) => `<div class="r-row">${face(w, 40)}<b>${PEOPLE[w].name}</b><i class="num"></i></div>`).join("")}</div>
      <p class="r-shut"></p></div>`;
  const words = $$(".y-say > div", pin);
  const card = $(".r-card", pin);
  const [track, ticks, here, rows, box, shut, upto] = [$(".r-track", card), $$(".r-track > i", card), $$(".r-here", card), $$(".r-row", card), $(".r-rows", card), $(".r-shut", card), $(".r-upto b", card)];
  let state = -1;
  let high = 56;
  function set(s) {
    if (s === state) return;
    const was = state;
    state = s;
    const on = ON[s];
    const e = on.you;
    // Everybody stands where they've got to; two on the same one, one behind the other.
    const wide = track.clientWidth;
    here.forEach((x) => {
      const k = x.dataset.who;
      const beside = ["you", "maya", "dev"].filter((w) => on[w] === on[k]).indexOf(k);
      x.style.transform = `translate3d(${((on[k] - 0.5) / EPISODES) * wide - 20 - beside * 27}px, 0, 0)`;
      x.style.zIndex = 5 - beside;
      $("b", x).textContent = beside ? "" : `Ep ${on[k]}`;
    });
    ticks.forEach((t, i) => t.classList.toggle("seen", i < e));
    const done = e === EPISODES;
    pin.classList.toggle("won", done);
    upto.textContent = done ? "You’re first" : `Your scores, up to Episode ${e}`;
    const order = [...ALL].sort((a, b) => POINTS[b][e - 1] - POINTS[a][e - 1]);
    rows.forEach((r, i) => {
      const w = ALL[i];
      r.style.transform = `translate3d(0, ${order.indexOf(w) * high}px, 0)`;
      r.classList.toggle("first", !order.indexOf(w));
      const n = $(".num", r);
      n.textContent = POINTS[w][e - 1];
      if (w === "you" && s > was && was >= 0 && !reduce) n.animate([{ transform: "scale(1.3)" }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(.16,1,.3,1)" });
    });
    shut.innerHTML = done ? "<span>That’s the season. Everybody’s seen it</span>" : `${LOCK}<span>Episode ${e + 1} opens when you’ve watched it</span>`;
    card.classList.toggle("opens", done && was >= 0);
  }
  /** You catch up in one swipe, and it's seen: an episode, and the next, each opening its scores, and Maya's right there till you go past her. */
  const clock = timed([WHEN.at(-1)], () => set(WHEN.findLastIndex((ms) => ms <= clock.is[0] * WHEN.at(-1) + 0.5)));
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
      words.forEach((x, i) => x.classList.toggle("on", i === s));
    },
  };
}
