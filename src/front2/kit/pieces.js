// The app's own pieces, doing their one thing: the couch's words and Reddit's as you reach them, a game typed and made, your night told back, a match.
import { $, $$, fade, make, reduce } from "./kit.js";
import { PEOPLE, face } from "./shows.js";
// Reddit's own icon, its shape as published (simple-icons 13.21.0, CC0), white on their orange with room round it. It says where a comment's from.
import REDDIT from "./reddit.html";


/** What was said, at the minute it was said. `at(minute)` shows it all up to there: the newest at the foot, the rest pushed up. */
export function talk(el, list) {
  el.classList.add("t-list");
  el.innerHTML = list.map(([who, m, words]) => `<div class="t-one${who === "r" ? " r" : ""}">${who === "r" ? REDDIT : face(who, 34)}<p><small>${PEOPLE[who].name}<i class="num">${m}:00</i></small><span></span></p></div>`).join("");
  const ones = [...el.children];
  ones.forEach((o, i) => ($("p span", o).textContent = list[i][2]));
  let tall = ones.map((o) => o.offsetHeight + 8);
  let had = -1;
  function at(minute, again = false) {
    const n = list.filter((x) => x[1] <= minute).length;
    if (n === had && !again) return;
    had = n;
    ones.forEach((o, i) => {
      const y = i < n ? -tall.slice(i + 1, n).reduce((a, b) => a + b, 0) : 40;
      o.style.transform = `translate3d(0,${y}px,0)`;
      o.classList.toggle("on", i < n);
    });
  }
  return { at, measure: () => ((tall = ones.map((o) => o.offsetHeight + 8)), at(-1, true)) };
}

/** A game, typed: the letters go in, then it's a card. `play(say)` starts it over. */
export function typed(el) {
  const [line, card] = [$(".s-line span", el), $(".s-card", el)];
  let on = 0;
  function play([words, name, how]) {
    const turn = ++on;
    card.classList.remove("on");
    el.classList.add("typing");
    line.textContent = "";
    const fill = () => {
      $(".s-name", card).textContent = name;
      $(".s-how", card).textContent = how;
      card.classList.add("on");
      el.classList.remove("typing");
    };
    if (reduce) return (line.textContent = words), fill();
    const t0 = performance.now();
    const step = (t) => {
      if (turn !== on) return;
      const n = Math.min(words.length, Math.floor((t - t0) / 26));
      line.textContent = words.slice(0, n);
      if (n < words.length) requestAnimationFrame(step);
      else setTimeout(() => turn === on && fill(), 260);
    };
    requestAnimationFrame(step);
  }
  return { play };
}
/** More that people type, for any show at all. */
export const SAYINGS = [
  ["I pick first, and all of you try to beat me", "Beat the host", "You against everybody · a point for each one you beat"],
  ["Ten points if you call the winner tonight, one less every week you wait", "Call it early", "Name the winner · worth less every week"],
  ["We’re all on one team. Three wrong guesses and the show wins", "Us against the show", "Guess together · three misses and it’s over"],
];

/** Your night: nothing till it's asked for, then a slide at a time. */
export function night(el, ready) {
  const slides = $$(".n-slide", el);
  const bars = $$(".n-bars i", el);
  let at = -1;
  let wait;
  const show = (i) => {
    at = i;
    clearTimeout(wait);
    el.dataset.at = i;
    slides.forEach((s, k) => s.classList.toggle("on", k === i));
    bars.forEach((b, k) => ((b.className = k < i ? "was" : k === i ? "now" : ""), 0));
    if (i >= 0 && i < slides.length - 1) wait = setTimeout(() => show(i + 1), reduce ? 4200 : 2600);
  };
  $("[data-night]", el)?.addEventListener("click", () => {
    ready?.();
    show(0);
  });
  el.addEventListener("click", (e) => at >= 0 && !e.target.closest("[data-night]") && show(at < slides.length - 1 ? at + 1 : 0));
  return { show, shut: () => show(-1), get open() { return at >= 0; } };
}

/** Who wins? One tap, and what your friend has. */
export function match(el) {
  const said = $(".m-said", el);
  $$(".m-half", el).forEach((b) =>
    b.addEventListener("click", () => {
      $$(".m-half", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      const other = $$(".m-half", el).find((x) => x !== b);
      said.innerHTML = `<b>You’ve got ${b.dataset.team}.</b> Sam’s got ${other.dataset.team}. It’s on.`;
    })
  );
}

/** The six letters a friend sent, the address for everybody, and who may get in today (src/lib/signups.ts): the page's own data-signups. */
export function doors(el) {
  const code = $("#code-in", el);
  code.addEventListener("input", () => {
    code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    $("[data-join]", el).disabled = code.value.length < 6;
  });
  $("form", el).addEventListener("submit", (e) => {
    e.preventDefault();
    if (code.value.length === 6) location.href = `https://gameyourshow.com/join/${code.value}`;
  });
  $$("a[href='#code']").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      code.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      setTimeout(() => code.focus({ preventScroll: true }), reduce ? 0 : 900);
    })
  );
  $$("a[href='#hero']").forEach((a) => a.addEventListener("click", (e) => (e.preventDefault(), scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }))));
}
/** The door that follows you, once the first one's gone by and till the last one's here. */
export function follow(bar, hero, last) {
  let [from, to, was, at] = [0, 0, null, scrollY];
  /** Told where the page is by its one clock: asking for it again would have the browser work the whole page out. */
  const look = (y = at) => {
    at = y;
    const on = y > from && y < to;
    if (on === was) return;
    was = on;
    bar.classList.toggle("on", on);
    bar.inert = !on;
  };
  const size = () => {
    from = hero.offsetHeight * 0.7;
    to = last.getBoundingClientRect().top + scrollY - innerHeight * 0.75;
    look(scrollY);
  };
  addEventListener("resize", size);
  // (Whoever's part comes or goes: the page is another length.)
  new ResizeObserver(size).observe(document.body);
  size();
  return look;
}
export { fade, make };
