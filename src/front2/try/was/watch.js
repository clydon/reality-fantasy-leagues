// For whoever only watches: the app's own Home, a show filling the screen and the rest along the foot, each with your place in it and whoever else is on it; then
// the stats, moving as the episode does, and stopping where you stopped.
//
// The people are Survivor 51's own cast, six of them dealt afresh each time the page opens; the numbers are made up, and the table says so where it says whose
// they are. (Real ones would tell somebody who's behind on it how it went, on the part that promises they won't be told.)
import { $, $$, between, clamp, fade, make, mix, out, put, reduce, src, view } from "../../kit/kit.js";
import { PEOPLE, face } from "../../kit/shows.js";

// ---------- your shows ----------

/** What's said of each of the four by where it stands, and who else is on it. */
const SAID = [
  { you: (s) => (s.at?.is === "soon" ? s.at.says : `${s.at?.is === "on" ? `${s.at.says}. ` : ""}You’re one behind`), who: ["maya", "dev"], words: (s) => (s.at?.is === "soon" ? "Maya’s seen the first season twice" : "Maya’s two ahead of you, and not saying a word") },
  { you: () => "You left off at Episode 3", who: ["sam"], words: "Sam just started this one too" },
  { you: (s) => (s.at?.is === "soon" ? s.at.says : "Whenever you like"), who: ["riley", "maya", "dev"], words: "Everybody’s waiting for this one" },
  { you: () => "Riley’s on Episode 2", who: ["riley"], words: "You’d never heard of it. Riley can’t stop" },
];
export function channels(el, shows) {
  const now = $(".c-now", el);
  now.innerHTML = shows.map((s, i) => `<div><b class="cap"></b><p>${SAID[i].you(s)}</p><span class="c-who">${SAID[i].who.map((k) => face(k, 34)).join("")}<em></em></span></div>`).join("");
  $$("b", now).forEach((b, i) => {
    b.textContent = shows[i].name;
    b.classList.toggle("long", shows[i].name.length > 12);
  });
  $$("em", now).forEach((e, i) => (e.textContent = typeof SAID[i].words === "function" ? SAID[i].words(shows[i]) : SAID[i].words));
  const rail = $(".c-rail", el);
  rail.innerHTML = shows.map((s, i) => `<li><span class="c-pic" style="--c:${s.c}">${s.art?.poster ? `<img ${src(s.art.poster)} alt="">` : `<b class="cap"></b>`}</span><span class="c-on">${SAID[i].who.map((k) => face(k, 26)).join("")}</span></li>`).join("");
  $$(".c-pic > b", rail).forEach((b) => (b.textContent = shows[$$("li", rail).indexOf(b.closest("li"))].name));
  const [one, tile] = [[...now.children], [...rail.children]];
  const [pics, on] = [tile.map((t) => t.firstElementChild), tile.map((t) => [...t.lastElementChild.children])];
  let step = 0;
  const measure = () => (step = tile[1].offsetLeft - tile[0].offsetLeft);
  /** Which one's on the screen, 0 to 3, and on the way to the next. */
  function run(p) {
    const t = clamp(p * 3.25 - 0.15, 0, 3);
    one.forEach((o, i) => {
      const d = t - i;
      const g = reduce ? Number(Math.abs(d) < 0.5) : clamp(1.7 - Math.abs(d) * 3);
      put(o, { x: clamp(-d, -1, 1) * 60, o: g });
    });
    tile.forEach((li, i) => {
      const near = clamp(1 - Math.abs(t - i));
      put(pics[i], { y: -near * 13, s: mix(0.92, 1.1, near) });
      fade(pics[i], mix(0.78, 1, near));
      on[i].forEach((f, k) => {
        const g = out(between(p, 0.02 + i * 0.05 + k * 0.05, 0.12 + i * 0.05 + k * 0.05));
        put(f, { y: (1 - g) * -70 - near * 13, s: mix(0.4, 1, g), o: clamp(g * 3) });
      });
    });
    put(rail, { x: -Math.max(0, t - 1) * step * (view.w < 900 ? 0.42 : 0) });
  }
  measure();
  return { run, measure };
}

// ---------- the stats ----------

/** By their pictures' numbers (scripts/front/casts.py), as people call them. */
const CAST = ["Thien An", "Carter", "Kilby", "Mike", "Cristian", "Brady", "Ori", "Kristin", "Linnea", "Jelly", "Eric", "Rob"];
const any = (n) => Math.floor(Math.random() * n);
const shuffled = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
/** After each of five episodes: up by at most one, never down, and to `most` at the end. */
const climb = (most) => {
  const ups = shuffled([0, 1, 2, 3, 4]).slice(0, most);
  return [0, 1, 2, 3, 4].map((e) => ups.filter((u) => u <= e).length);
};
/** Six of them, and three stats with somebody different in front of each. */
export function dealt() {
  const six = shuffled(CAST.map((_, i) => i)).slice(0, 6);
  const fronts = shuffled([0, 1, 2, 3, 4, 5]).slice(0, 3);
  const TOP = [2, 5, 4];
  return six.map((n, i) => [CAST[n], n, ...TOP.map((top, c) => climb(fronts[c] === i ? top : c ? any(top) : any(5) < 2 ? 1 : 0))]);
}
const SIX = dealt();
// a/cast/survivor-51/
const COLUMNS = [["Idols", "Most idols found"], ["Rewards", "Most rewards won"], ["Votes", "Voted right most"]];
const EPISODES = 13;
const YOURS = 5;
export function stats(el) {
  const pic = (f) => `a/cast/survivor-51/${f}.webp`;
  const table = $(".q-rows", el);
  table.innerHTML = SIX.map(([name, f]) => `<div class="q-row"><span class="q-face"><img ${src(pic(f))} alt=""></span><b>${name}</b><i class="num"></i><i class="num"></i><i class="num"></i></div>`).join("");
  $(".q-heads", el).insertAdjacentHTML("beforeend", COLUMNS.map(([c], i) => `<button type="button" data-by="${i}">${c}</button>`).join(""));
  const lead = $(".q-lead", el);
  $(".q-pics", lead).innerHTML = SIX.map(([, f]) => `<img ${src(pic(f))} alt="">`).join("");
  const track = $(".q-track", el);
  track.innerHTML = `<span class="q-ticks">${Array.from({ length: EPISODES }, (_, i) => `<i${i >= YOURS ? ' class="shut"' : ""}></i>`).join("")}</span><u></u><b class="num"></b>`;
  const [rows, heads, pics, knob] = [$$(".q-row", el), $$("[data-by]", el), $$(".q-pics img", el), $("b", track)];
  const [nums, stop] = [rows.map((r) => $$("i", r)), $(".q-stop", el)];
  let [ep, by, held, picked] = [0, -1, null, null];
  let high = 44;
  const order = (e, k) => SIX.map((r, i) => i).sort((a, b) => SIX[b][2 + k][e - 1] - SIX[a][2 + k][e - 1] || SIX[a][2 + k].indexOf(SIX[a][2 + k][e - 1]) - SIX[b][2 + k].indexOf(SIX[b][2 + k][e - 1]) || a - b);
  function set(e, k) {
    if (e === ep && k === by) return;
    [ep, by] = [e, k];
    const list = order(e, k);
    list.forEach((i, at) => (rows[i].style.transform = `translate3d(0,${at * high}px,0)`));
    nums.forEach((l, i) =>
      l.forEach((n, c) => {
        const v = String(SIX[i][2 + c][e - 1]);
        if (n.textContent !== v) {
          n.textContent = v;
          if (!reduce) n.animate([{ transform: "scale(1.5)" }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.16,1,.3,1)" });
        }
        n.classList.toggle("by", c === k);
      })
    );
    heads.forEach((h, c) => h.setAttribute("aria-pressed", String(c === k)));
    const top = list[0];
    const most = SIX[top][2 + k][e - 1];
    pics.forEach((p, i) => p.classList.toggle("on", !!most && i === top));
    $(".q-of", lead).textContent = COLUMNS[k][1];
    $(".q-name", lead).textContent = most ? SIX[top][0] : "Nobody yet";
    $(".q-most", lead).textContent = most || "";
    knob.textContent = `Ep ${e}`;
    track.setAttribute("aria-valuenow", e);
  }
  /** `x`: how far along the season somebody's asked for, 1 to 13; it goes as far as they've watched. */
  function drag(x) {
    const e = clamp(Math.round(x), 1, YOURS);
    const at = (clamp(x, 1, YOURS + (x > YOURS ? 0.22 : 0)) - 0.5) / EPISODES;
    put(knob, { x: at * track.clientWidth });
    stop.classList.toggle("on", x >= YOURS - 0.1);
    set(e, picked ?? (by < 0 ? 0 : by));
  }
  function run(p) {
    if (picked == null) {
      const k = p > 0.82 ? 1 : p > 0.64 ? 2 : 0;
      if (ep) set(ep, k);
      else by = -1;
    }
    if (held == null) drag(1 + between(p, 0.04, 0.56) * 4.3);
  }
  const from = (x) => {
    const b = track.getBoundingClientRect();
    held = ((x - b.left) / b.width) * EPISODES + 0.5;
    drag(held);
  };
  track.addEventListener("pointerdown", (e) => {
    track.setPointerCapture(e.pointerId);
    from(e.clientX);
  });
  track.addEventListener("pointermove", (e) => track.hasPointerCapture(e.pointerId) && from(e.clientX));
  track.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    drag((held = clamp((held ?? ep) + d, 1, YOURS + 1)));
  });
  heads.forEach((h) => h.addEventListener("click", () => set(ep || 1, (picked = Number(h.dataset.by)))));
  const measure = () => {
    high = table.clientHeight / SIX.length;
    table.style.setProperty("--row", `${high}px`);
    const [e, k] = [ep, by];
    ep = 0;
    if (e) set(e, k);
    if (held != null) drag(held);
  };
  return { run, measure };
}
export { PEOPLE, make };
