// The party: a watch along you throw for tonight's game (the user, 2026-12-24: "Party games are always live ... I think that's how we should frame and sell it on
// the homepage tour"). Three swipes: they gather, everybody calls it, it happens, and the same people walk from one to the next.
//
// Only what a room does (docs/RELEASE-ROOMS.md, branch rooms): four letters and no account, people standing on each other, trivia with a paper crown, one
// question to everybody at the same moment, football. Till rooms are open (kit/party.js) it's the same picture with bots in it, and nothing's said of friends.
import { $, $$, between, both, clamp, mix, out, put, shortScreen, view, wideScreen } from "../kit/kit.js";
import { COMPUTERS, ROOMS } from "../kit/party.js";
import { PEOPLE, face } from "../kit/shows.js";
import { timed } from "./timed.js";
import { evening } from "./party-phones.js";

const PLAY = "https://gameyourshow.com/play";
const friend = (k, says) => ({ name: PEOPLE[k].name, html: face(k, 80), says });
const YOU = { ...friend("you", "yes"), you: true };
const bot = (n) => { const [{ name, html }, says] = COMPUTERS.find((c) => c[0].name === n); return { name, html, says }; };
/** Friends, or the bots with the temper each plays by (src/play/computers.ts), and what each said to it. `piles`: who stands on whom, a place along the floor and
 *  how far up; `says` and `after`: what two of them say while you wait, and once it's happened. */
const PARTY = ROOMS
  ? {
      all: [friend("riley", "no"), friend("dev", "yes"), YOU, friend("sam", "yes"), friend("maya", "no")],
      piles: [[0.17, 0], [0.17, 1], [0.5, 0], [0.83, 0], [0.83, 1]],
      says: { 1: "Got pizza. Start it", 4: "I’m winning this" },
      after: { 1: "CALLED IT", 4: "nooooo" },
      heads: ["Turn the game<br>into a party.", "Call what<br>happens next."],
      lines: ["Send four letters and your friends are in, on the same couch or miles apart. No accounts.", "The same question on every phone, at the same moment. Party games are always live."],
      wait: "Trivia while you wait, for a paper crown",
      doors: `<a class="k-go" href="${PLAY}#start" data-door="room">Start a room</a><a class="p-alone" href="${PLAY}#bots" data-door="play">Nobody around? Play against bots</a>`,
    }
  : {
      all: [bot("Rex"), bot("Joy"), YOU, bot("Gus"), bot("Ivy")],
      piles: [[0.17, 0], [0.17, 1], [0.5, 0], [0.83, 0], [0.83, 1]],
      says: { 1: "Always says yes", 4: "Never bets big" },
      after: {},
      heads: ["Rex bets big.<br>Gus loves a long shot.", "Call what<br>happens next."],
      lines: ["Four bots are always up for a football game. You’re in within ten seconds, with no account.", "A real game, one question at a time, and all of you at the same moment."],
      wait: "They’re in already",
      doors: `<a class="k-go" href="${PLAY}#bots" data-door="play">Play now</a>`,
    };
const CODE = `<small>gameyourshow.com/play, and enter</small><p class="p-code" role="img" aria-label="A room’s letters, K Q R M">${[..."KQRM"].map((x) => `<b class="wide">${x}</b>`).join("")}</p>`;
const CROWN = `<svg class="p-crown" viewBox="0 0 60 36" aria-hidden="true"><path fill="#f6ecd0" d="M3 34 1 9l13 11L22 3l9 15L41 2l7 18L59 8l-3 26z"/><path fill="#d9c99c" d="M3 34l-.6-7h54.3L56 34z"/></svg>`;
/** How big they are in the lobby and at an answer: on a phone, on one that isn't tall, on a computer. */
const sizes = () => (wideScreen() ? [132, 84] : shortScreen() ? [56, 36] : [78, 54]);

/** With rooms open, the call and what comes of it are on the party's own screen, in a phone (party-phones.js); with them shut, they're answers the bots walk to. */
export function party(el) {
  const phones = ROOMS;
  const { all, piles, says, after, wait, doors } = PARTY;
  const heads = phones ? [PARTY.heads[0], PARTY.heads[1].replace("<br>", " "), "Touchdown!"] : PARTY.heads;
  const lines = phones ? [PARTY.lines[0], "Same question, every phone, same moment.", "You called it. Maya didn’t."] : PARTY.lines;
  $(".pin", el).innerHTML = `<div class="y-say">${heads.map((h, i) => `<div><h2 class="cap">${h}</h2><p>${lines[i]}</p></div>`).join("")}</div>
    <div class="p-scene"><div class="p-lobby">${ROOMS ? CODE : ""}<p class="p-here"><span><b class="num">1</b> here</span><span>${wait}</span></p></div>
      ${phones ? '<div class="p-call p-phones"></div>' : `<div class="p-call"><div class="p-q"><small>A real game, two minutes to halftime</small><b class="cap p-ask">A touchdown before halftime?</b><b class="cap p-came">Touchdown!</b></div>
      <div class="p-says">${["yes", "no"].map((k) => `<button type="button" data-say="${k}" aria-pressed="false"><b class="cap">${k}</b></button>`).join("")}</div></div>`}
      <div class="p-pets" aria-hidden="true">${all.map((p, i) => `<span class="p-pet${p.you ? " you" : ""}">${p.html}<b>${p.name}</b>${ROOMS && i === 4 ? CROWN : ""}${says[i] ? `<q>${says[i]}</q>` : ""}${after[i] ? `<q class="after">${after[i]}</q>` : ""}${p.you ? '<em class="num">+27</em>' : ""}</span>`).join("")}</div></div>
    ${phones ? '<div class="ph-ground" aria-hidden="true"></div>' : ""}${doors}`;
  el.classList.toggle("on-phones", !!phones);
  const words = $$(".y-say > div", el);
  const scene = $(".p-scene", el);
  const [lobby, call, here] = [$(".p-lobby", el), $(".p-call", el), $(".p-here b", el)];
  const code = $$(".p-code b", el);
  const [ask, came] = [$(".p-ask", el), $(".p-came", el)];
  const sides = $$("[data-say]", el);
  const pets = $$(".p-pet", el).map((x, i) => ({ el: x, of: all[i], face: x.firstElementChild, name: x.children[1], hat: $(".p-crown", x), q: $("q:not(.after)", x), after: $("q.after", x), won: $("em", x) }));
  let mine = "yes";
  const answer = (x) => (x.of.you ? mine : x.of.says);
  let [from, to, named] = [[], [], false];
  const clock = timed([1600, 960, 800], draw);
  const night = phones ? evening(call, $(".ph-ground", el), (yes) => ($("p", words[2]).textContent = yes ? lines[2] : "You said no. Dev and Sam called it.")) : null;
  function measure() {
    night?.measure(scene.offsetTop);
    const [w, high] = [scene.clientWidth, scene.clientHeight];
    const [most, alike] = sizes();
    // Two of them say something over their heads, clear of the lobby's own line. Whoever's on somebody else has their name there too (over the crown, for whoever
    // has it), and what they say over that, where there's room for it all; a bit smaller, if that's all it takes.
    const talk = Math.max(...pets.map((x, i) => (x.q?.offsetHeight ? x.q.offsetHeight + (i === 4 ? 24 : 9) + 10 : 0)));
    const spare = (b) => high - 22 - b * 2 - lobby.offsetHeight;
    const full = Math.min(most, spare(0) / 2 - talk / 2);
    const big = spare(full) <= 84 && spare(full - 9) > 84 ? full - 9 : full;
    named = spare(big) > 84;
    pets.forEach((x, i) => x.q && (x.q.style.bottom = named ? `calc(100% + ${x.hat ? 47 : i === 4 ? 41 : 28}px)` : ""));
    from = piles.map(([x, up]) => ({ x: 4 + x * (w - 8) - 40, y: high - 20 - big - up * (big + 1), k: big / 80 }));
    if (night) {
      to = from;
      return draw();
    }
    const box = scene.getBoundingClientRect();
    // (Where the answers will be, not where they are on their way in.)
    const lift = call.getBoundingClientRect().top - box.top;
    const seen = { yes: 0, no: 0 };
    const many = (s) => pets.filter((x) => answer(x) === s).length;
    const topOf = (b) => b.firstElementChild.getBoundingClientRect().bottom - b.getBoundingClientRect().top + 6;
    // All of them alike, and no bigger than the fuller answer has room for with their names.
    const tile = Math.min(alike, ...sides.map((b) => ((b.offsetHeight - topOf(b) - 14) / Math.max(1, Math.ceil(many(b.dataset.say) / 2)) - 15) / 1.17));
    to = pets.map((x) => {
      const s = answer(x);
      const b = sides[s === "yes" ? 0 : 1];
      const r = b.getBoundingClientRect();
      const n = many(s);
      const i = seen[s]++;
      const rows = Math.ceil(n / 2);
      const [cell, tall] = [tile * 1.32 + 5, tile * 1.17 + 15];
      const alone = i === n - 1 && n % 2;
      const top = topOf(b);
      const down = Math.max(0, (r.height - top - rows * tall) * 0.7);
      const y0 = r.top - box.top - lift + top + down;
      // (What they say of it goes over their head, if that isn't the answer's own word.)
      x.clear = i < 2 && down + 6 > (x.after?.offsetHeight ?? 0) + 7;
      return { x: r.left - box.left + r.width / 2 + (alone ? 0 : (i % 2 ? 0.5 : -0.5) * cell) - 40, y: y0 + Math.floor(i / 2) * tall, k: tile / 80 };
    });
    draw();
  }
  function draw() {
    if (!from.length) return;
    const [come, calls, over] = clock.is;
    let n = 0;
    code.forEach((b, i) => put(b, { y: (1 - out(between(come, i * 0.05, 0.2 + i * 0.05))) * -50, o: between(come, i * 0.05, 0.12 + i * 0.05) }));
    const gone = between(calls, 0, 0.24);
    put(lobby, { y: -gone * 22, o: 1 - gone });
    const there = between(calls, 0.16, 0.46);
    if (!night) put(call, { y: (1 - out(there)) * 34, o: there });
    const hit = out(between(over, 0, 0.35));
    put(ask, { y: -hit * 16, o: 1 - clamp(hit * 2) });
    put(came, { s: mix(1.5, 1, hit), r: mix(-5, -2, hit), o: hit });
    el.classList.toggle("came", over > 0.12);
    pets.forEach((x, i) => {
      // The bottom ones first, and you've been here a while.
      const turn = x.of.you ? 0 : 0.16 + (piles[i][1] ? 0.3 : 0) + (i % 3) * 0.07;
      const land = out(between(come, turn, turn + 0.2));
      if (land > 0.4) n++;
      if (night) {
        // They go down as the phones come up: it's in their hands from here.
        const down = both(between(calls, 0, 0.5));
        put(x.el, { x: from[i].x, y: from[i].y - (1 - land) * 260 + down * view.h * 0.5, o: clamp(land * 4) * (1 - between(calls, 0.3, 0.5)) });
        put(x.face, { s: from[i].k });
        const above = piles[i][1];
        put(x.name, { y: above ? (x.hat ? -123 : -104) : 80 * from[i].k - 80, o: (above ? Number(named) : 1) * land });
        if (x.hat) put(x.hat, { y: (1 - out(between(come, 0.84, 1))) * -40, r: -7, o: between(come, 0.84, 0.92) });
        if (x.q) put(x.q, { s: mix(0.6, 1, out(between(come, i === 1 ? 0.66 : 0.88, i === 1 ? 0.8 : 1))), o: clamp(between(come, i === 1 ? 0.66 : 0.88, i === 1 ? 0.76 : 0.96) * 2) * (1 - clamp(calls * 8)) });
        if (x.after) put(x.after, { o: 0 });
        if (x.won) put(x.won, { o: 0 });
        return;
      }
      const go = 0.22 + ((i * 5) % 7) * 0.07;
      const t = both(between(calls, go, go + 0.34));
      const [a, b] = [from[i], to[i]];
      const right = (answer(x) === "yes" ? 1 : -1) * Math.sin(between(over, 0.1, 0.62) * Math.PI);
      const k = mix(a.k, b.k, t);
      put(x.el, { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) - (1 - land) * 260 - Math.sin(t * Math.PI) * 30 - right * (right > 0 ? 18 : 6), o: clamp(land * 4) });
      put(x.face, { s: k, o: answer(x) === "yes" ? 1 : 1 - between(over, 0.2, 0.5) * 0.5 });
      // Under them, or over their heads if they're on somebody's; at an answer, everybody has theirs under them.
      const above = piles[i][1] && t < 0.5;
      put(x.name, { y: above ? (x.hat ? -123 : -104) : 80 * k - 80 + (t < 0.5 ? 0 : 3), o: t < 0.5 ? (above ? Number(named) : 1) * (1 - clamp(t * 4)) * land : x.won && over > 0.2 ? 0 : clamp(t * 4 - 3) });
      if (x.hat) put(x.hat, { y: (1 - out(between(come, 0.84, 1))) * -40, r: -7, o: between(come, 0.84, 0.92) * (1 - clamp(t * 4)) });
      if (x.q) put(x.q, { s: mix(0.6, 1, out(between(come, i === 1 ? 0.66 : 0.88, i === 1 ? 0.8 : 1))), o: clamp(between(come, i === 1 ? 0.66 : 0.88, i === 1 ? 0.76 : 0.96) * 2) * (1 - clamp(calls * 8)) });
      if (x.after) put(x.after, { s: mix(0.6, 1, out(between(over, 0.5, 0.75))), o: x.clear ? clamp(between(over, 0.5, 0.7) * 2) : 0 });
      if (x.won) put(x.won, { y: 80 * k - 80, o: mine === "yes" ? clamp(between(over, 0.35, 0.6) * 2) : 0 });
    });
    if (here.textContent !== String(Math.max(1, n))) here.textContent = Math.max(1, n);
  }
  const say = (k) => {
    mine = k;
    sides.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.say === k)));
    if (from.length) measure();
  };
  sides.forEach((b) => b.addEventListener("click", () => say(b.dataset.say)));
  say("yes");
  let told = -1;
  return {
    measure,
    run(px, size) {
      const s = px < size * 0.5 ? 0 : px < size * 1.5 ? 1 : 2;
      clock.to(0, Number(px > -view.h * 0.4));
      clock.to(1, Number(s > 0));
      clock.to(2, Number(s > 1));
      night?.to(s);
      if (s === told) return;
      told = s;
      // Two for the three: the call, and then it coming, are said the same.
      words.forEach((x, i) => x.classList.toggle("on", i === (night ? s : Math.min(s, 1))));
      call.inert = s === 0;
    },
  };
}
