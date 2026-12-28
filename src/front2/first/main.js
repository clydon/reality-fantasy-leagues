// The first screen that opens onto the lobbies (docs/PLAN-lobbies.md), over the page as it was: what's under it is ../yours's own. Everything on it is there before this runs (hero.html, and the server's
// src/lib/server/front-wall.ts); this turns the headline over, shows only shows or only sports, and finds what somebody's watching.
import "../yours/main.js";
import { $, $$, reduce } from "../kit/kit.js";
import { ROOMS } from "../kit/party.js";
import { codeOf, doorOf } from "../yours/codes.js";
import { dayWord } from "../../lib/day-word.ts";
import { step } from "../../lib/step.ts";

const hero = $("#hero");
const rows = $(".l-rows", hero);
// (How far people get, with no names: lib/steps.ts.)
step("lobby.front");

// ---------- when each is on, by this phone's own clock ----------

for (const t of $$("time", hero)) {
  const at = new Date(t.dateTime);
  t.textContent = `${at.getHours() >= 17 ? "Tonight" : "Today"} ${at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/, "")}`;
}
for (const s of $$("[data-airs]", hero)) s.textContent = `${s.dataset.line}, ${dayWord(s.dataset.airs, Date.now()) ?? s.dataset.ep}`;

// ---------- shows, sports or both ----------

/** As many lobbies as there's room for, of what's asked for. */
const room = () => Math.round(Number(getComputedStyle(hero).getPropertyValue("--rows")) || 2);
let kind = "all";
function sort() {
  const of = (x) => kind === "all" || x.dataset.k === kind;
  let left = room();
  $$(".l-row", rows).forEach((r) => (r.hidden = !of(r) || left-- <= 0));
  $$(".l-posters .l-poster", hero).forEach((p) => (p.hidden = !of(p)));
}
$(".l-kinds", hero).addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  kind = b.dataset.kind;
  $$(".l-kinds button", hero).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  $(".l-posters", hero).scrollTo({ left: 0 });
  sort();
});
sort();
addEventListener("resize", sort);
// Nothing on it of that kind (no football till September): the button isn't there to find that out by.
for (const k of ["show", "sport"]) if (!$(`.l-poster[data-k="${k}"]`, hero)) $(".l-kinds", hero).hidden = true;

// ---------- the headline's last words ----------

const INTO = [["a game.", 2500], ["a draft.", 1000], ["a bracket.", 1000], ["a survival pool.", 1150], ["pick’em.", 1000], ["trivia.", 1000], ["your own game.", 2300]];
const word = $(".l-word", hero);
/** Never any taller, and never past the edge: a longer one's a size down. */
function say(text) {
  word.textContent = text;
  word.style.fontSize = "";
  const size = parseFloat(getComputedStyle(word).fontSize);
  const left = hero.querySelector(".l-turns").clientWidth - $(".l-into", hero).offsetWidth - size * 0.2;
  if (word.offsetWidth > left) word.style.fontSize = `${Math.floor((size * left) / word.offsetWidth)}px`;
}
if (!reduce) {
  let i = 0;
  const next = () => {
    // (Nobody's looking: it waits where it is.)
    if (document.hidden || scrollY > innerHeight * 0.6) return void setTimeout(next, 800);
    i = (i + 1) % INTO.length;
    say(INTO[i][0]);
    word.animate([{ transform: "perspective(400px) rotateX(82deg)", opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.16,1,.3,1)" });
    setTimeout(next, INTO[i][1]);
  };
  setTimeout(next, INTO[0][1]);
}

// ---------- finding one ----------

const sheet = $(".l-sheet");
const input = $("#l-look");
const grid = $(".l-grid", sheet);
// Beside the page and not in it: while it's open there's nothing behind it to tap or to tab to.
document.body.append(sheet);
const behind = [$("#page"), $(".k-top")];
const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "").replace(/^the /, "").trim();
let friends = false;
let coded = false;
let from = null;
/** With friends, everything there leads to a lobby of their own. */
const theirs = (href) => (friends ? `${href}${href.includes("?") ? "&" : "?"}with=friends` : href);
function look() {
  const t = plain(input.value);
  let n = 0;
  $$(".l-poster", grid).forEach((p) => {
    p.hidden = !!t && !plain(p.dataset.name).includes(t);
    if (!p.hidden) n++;
  });
  const code = codeOf(input.value, { known: n > 0, asked: coded, rooms: ROOMS });
  const door = $(".l-code", sheet);
  door.hidden = !code?.first;
  if (code?.first) [door.textContent, door.href] = [`Join your friend’s, ${code.code}`, doorOf(code).replace("https://gameyourshow.com", "")];
  const none = $(".l-none", sheet);
  none.hidden = n > 0 || !!code?.first;
  $("b", none).textContent = `“${input.value.trim()}” isn’t here yet`;
}
function open(what, by) {
  [friends, coded, from] = [what === "friends", what === "code", by];
  $("#l-what").textContent = friends ? "What will you watch?" : coded ? "Got a code?" : "What are you watching?";
  input.placeholder = coded ? "Your friend’s letters" : "A show, a game or a code";
  input.autocapitalize = coded ? "characters" : "words";
  $(".l-sheet-say", sheet).hidden = !friends;
  grid.replaceChildren(...$$(".l-posters .l-poster", hero).map((p) => {
    const x = p.cloneNode(true);
    x.hidden = false;
    x.href = theirs(p.getAttribute("href"));
    return x;
  }));
  input.value = "";
  look();
  sheet.hidden = false;
  document.documentElement.style.overflow = "hidden";
  behind.forEach((x) => (x.inert = true));
  history.pushState({ look: true }, "");
  // Somebody who tapped a box means to type; somebody making a lobby is shown what there is.
  if (friends) $("[data-shut]", sheet).focus({ preventScroll: true });
  else input.focus({ preventScroll: true });
  sheet.scrollTop = 0;
}
const shut = () => {
  if (sheet.hidden) return;
  sheet.hidden = true;
  document.documentElement.style.overflow = "";
  behind.forEach((x) => (x.inert = false));
  from?.focus({ preventScroll: true });
};
// The phone's own Back shuts it, as the one on it does.
addEventListener("popstate", shut);
// (Gone through to a show and come back to by the phone's Back: it's as it was left, open.)
$("[data-shut]", sheet).addEventListener("click", () => (history.state?.look ? history.back() : shut()));
addEventListener("keydown", (e) => e.key === "Escape" && !sheet.hidden && $("[data-shut]", sheet).click());
input.addEventListener("input", look);
$(".l-find", sheet).addEventListener("submit", (e) => {
  e.preventDefault();
  const door = $(".l-code", sheet);
  const one = door.hidden ? $$(".l-poster", grid).filter((p) => !p.hidden) : [door];
  if (input.value.trim() && one.length === 1) location.href = one[0].href;
  else input.blur();
});
$("[data-find]", hero).addEventListener("click", (e) => open("find", e.currentTarget));
$('[data-way="make"]', hero).addEventListener("click", (e) => (e.preventDefault(), open("friends", e.currentTarget)));
$("[data-code]", hero).addEventListener("click", (e) => open("code", e.currentTarget));
