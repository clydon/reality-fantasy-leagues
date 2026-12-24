// The try-out's own switch, and only the try-out's: where a part has more than one way to be, the bar's left button is its letters, "Now" being what's live. A
// tap makes that part the other one, from its start. ?a=1b,4c says which it opens with; with nothing said, it's the ones I'd pick. ?plain has no letters at all: the
// page as it would be.
import { $$ } from "../kit/kit.js";

/** The five parts, as the user numbered them (the games' words are their second, and go with the first): which part of the page, what it's called, its letters
 *  with how many ordinary swipes each takes (scripts/front/states.js swipes --flick=230x230), and the one that's suggested. */
export const CHOICES = [
  { n: "1", id: "games", name: "The games", ways: { 0: 9, a: 8, b: 8, c: 8 }, pick: "a" },
  { n: "3", id: "sport", name: "Sports", ways: { 0: 6, a: 2 }, pick: "a" },
  { n: "4", id: "party", name: "The bots", ways: { 0: 4, a: 2, b: 2, c: 2 }, pick: "a" },
  { n: "5", id: "pace", name: "Own pace", ways: { 0: 5, a: 3, b: 3, c: 3 }, pick: "a" },
];
const asked = Object.fromEntries((/[?&]a=([\w,]+)/.exec(location.search)?.[1] ?? "").split(",").filter(Boolean).map((x) => [x.slice(0, -1), x.at(-1)]));
/** What each part is right now, by its id. */
export const now = Object.fromEntries(CHOICES.map((c) => [c.id, asked[c.n] in c.ways ? asked[c.n] : c.pick]));

const sections = (id) => $$(`[data-part="${id}"]`);
/** Shows the one that's picked of each part, and hides its others. */
export function dress() {
  for (const { id } of CHOICES) sections(id).forEach((s) => (s.hidden = !s.dataset.v.includes(now[id])));
}
/** `picked(id)`: a part's become another; `el`: where the letters go. */
export function letters(el, picked) {
  const bar = el.closest(".y-bar");
  let on = null;
  const draw = () => {
    const w0 = now[on.id];
    const all = Object.keys(on.ways);
    el.innerHTML = `<small>${on.name}: ${on.ways[w0]} swipes${w0 === on.pick ? ", suggested" : ""}</small><span>${all.map((w) => `<button type="button" data-w="${w}" aria-pressed="${w0 === w}">${w === "0" ? "Now" : all.length > 2 ? w.toUpperCase() : "New"}</button>`).join("")}</span>`;
  };
  el.addEventListener("click", (e) => {
    const w = e.target.closest("[data-w]")?.dataset.w;
    if (!w || now[on.id] === w) return;
    now[on.id] = w;
    dress();
    draw();
    picked(on.id);
  });
  /** Which part's on the screen: its letters, or the bar as it is. */
  const plain = /[?&]plain/.test(location.search);
  return (id) => {
    const c = plain ? null : (CHOICES.find((x) => x.id === id) ?? null);
    if (c === on) return;
    on = c;
    el.hidden = !c;
    bar.classList.toggle("picking", !!c);
    if (c) draw();
  };
}
