// Sports, in one screen (the user, 2026-12-24: "The sports section is too long. I'm sure the viewer gets the point"): the league that's in season, to play with;
// the others are letters along the top, and a tap plays one of those. Nothing goes round by itself.
import { $, $$, make, view } from "../kit/kit.js";
import { LEAGUES } from "../kit/sports.js";
import { cityOf, lightOf, side } from "../kit/marks.js";

export function match(el, sports) {
  const [fields, row, asks] = [$(".m-fields", el), $(".m-leagues", el), $(".m-said", el)];
  const ASKS = asks.innerHTML;
  const one = (l) => make(`<div class="m-field">${LEAGUES[l].pair.map((k, n) => `<button type="button" class="m-half ${"ab"[n]}" data-team="${cityOf(l, k)}" style="--s:${lightOf(l, k)}" aria-label="${cityOf(l, k)}" aria-pressed="false"><span class="m-mark" aria-hidden="true">${side(l, k)}</span></button>`).join("")}</div>`);
  row.innerHTML = sports.map((s, i) => `<button type="button" class="cap" data-league="${s.league}" aria-pressed="${!i}">${LEAGUES[s.league].short}</button>`).join("") + "<span></span>";
  const says = row.lastElementChild;
  let on = null;
  const play = (l) => {
    if (on?.dataset.league === l) return;
    const was = on;
    on = one(l);
    on.dataset.league = l;
    fields.append(on);
    asks.innerHTML = ASKS;
    says.textContent = sports.find((s) => s.league === l).at.says;
    $$("button", row).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.league === l)));
    // It comes in from both sides over the last, which goes once it's covered.
    on.getBoundingClientRect();
    on.classList.add("on");
    if (was) setTimeout(() => was.remove(), 620);
  };
  play(sports[0].league);
  row.addEventListener("click", (e) => e.target.closest("button") && play(e.target.closest("button").dataset.league));
  fields.addEventListener("click", (e) => {
    const b = e.target.closest(".m-half");
    if (!b) return;
    const [a, z] = $$(".m-half", b.parentElement);
    [a, z].forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    asks.innerHTML = `<b>You’ve got ${b.dataset.team}.</b> Sam’s got ${(b === a ? z : a).dataset.team}. It’s on.`;
  });
  return { run: (px) => el.classList.toggle("in", px > -view.h * 0.62) };
}
