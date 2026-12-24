// The try-out's own switch, and only the try-out's: where a part has more than one way to be, the bar's left button is its letters, "Now" being what's live. A
// tap makes that part the other one, from its start. ?a=1b,4c says which it opens with; with nothing said, it's the ones I'd pick. ?plain has no letters at all: the
// page as it would be.
import { $$ } from "../kit/kit.js";

/** The five parts, as the user numbered them (the games' words are their second, and go with the first): which part of the page, what it's called, its letters
 *  with how many swipes each takes, and the one that's suggested. An ordinary swipe goes 0.45 of a screen: a part of 2.35 screens is 5 of them, and one gone
 *  through a state at a time is the 2 it takes to go by and 1 for each change. */
export const CHOICES = [
  { n: "1", id: "games", name: "The games", ways: { 0: 7, a: 9, b: 9, c: 9 }, pick: "a" },
  { n: "3", id: "sport", name: "Sports", ways: { 0: 5, a: 2 }, pick: "a" },
  { n: "4", id: "party", name: "The party", ways: { 0: 4, a: 4, b: 3, c: 3 }, pick: "a" },
  { n: "5", id: "pace", name: "Own pace", ways: { 0: 5, a: 3, b: 3, c: 3, d: 3 }, pick: "d", says: { d: "one scoreboard" } },
  // Three that could be shorter, as they are and as they'd be: the same part, less of it.
  { n: "6", id: "wall", name: "The posters", ways: { 0: 4, s: 3 }, pick: "s", says: { s: "let go sooner" } },
  { n: "7", id: "made", name: "Every moment scores itself", ways: { 0: 6, s: 5 }, pick: "s", says: { 0: "seven shows", s: "four shows" } },
  { n: "8", id: "watch", name: "Or just watch", ways: { 0: 5, s: 4 }, pick: "s", says: { 0: "four shows", s: "three shows" } },
];
const asked = Object.fromEntries((/[?&]a=([\w,]+)/.exec(location.search)?.[1] ?? "").split(",").filter(Boolean).map((x) => [x.slice(0, -1), x.at(-1)]));
/** What each part is right now, by its id. */
export const now = Object.fromEntries(CHOICES.map((c) => [c.id, asked[c.n] in c.ways ? asked[c.n] : c.pick]));

/** Whether friends' rooms are open, for the party: they are, unless it's looked at as it'd be till then (#see-bots, or a tap on the words over its letters). */
let open = !/^#see-bots/.test(location.hash);
export const rooms = () => open;

const sections = (id) => $$(`[data-part="${id}"]`);
/** Shows the one that's picked of each part, and hides its others. */
export function dress() {
  for (const { id } of CHOICES)
    sections(id).forEach((s) => {
      if (s.dataset.v) s.hidden = !s.dataset.v.includes(now[id]);
      else s.classList.toggle("short", now[id] === "s");
    });
}
/** `picked(id)`: a part's become another; `el`: where the letters go. */
export function letters(el, picked) {
  const bar = el.closest(".y-bar");
  let on = null;
  const draw = () => {
    const w0 = now[on.id];
    const all = Object.keys(on.ways);
    el.setAttribute("aria-label", on.name);
    const party = on.id === "party" && w0 !== "0";
    el.innerHTML = `<small>${on.ways[w0]} swipes${on.says?.[w0] ? `, ${on.says[w0]}` : ""}${party ? ` <button type="button" data-rooms>${open ? "Rooms open" : "Till rooms open"}</button>` : ""}</small><span>${all.map((w) => `<button type="button" data-w="${w}" aria-pressed="${w0 === w}"${w === on.pick ? ' data-mine title="Suggested"' : ""}>${w === "0" ? "Now" : w === "s" ? "Shorter" : all.length > 2 ? w.toUpperCase() : "New"}</button>`).join("")}</span>`;
  };
  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-rooms]")) {
      open = !open;
      draw();
      return picked(on.id, true);
    }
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
