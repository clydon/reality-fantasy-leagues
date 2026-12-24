// The party: a watch along you throw for tonight's game (the user, 2026-12-24: "Party games are always live ... I think that's how we should frame and sell it").
// Three ways in. a, the night: they gather, everybody calls it, it happens, the same animals walking from one to the next; b, round the TV: one game on, and every
// phone answering at once; c, the invitation: tonight's own game, as the text you'd send.
//
// Only what a room does (docs/RELEASE-ROOMS.md, branch rooms): four letters and no account, animals standing on each other, trivia with a paper crown, chat, one
// question to everybody at the same moment, football. `open`: rooms are. Till they are it's the same picture with bots in it, and nothing's said of friends.
import { $, $$, between, both, clamp, fade, mix, out, put, shortScreen, view, wideScreen } from "../kit/kit.js";
import { COMPUTERS } from "../kit/party.js";
import { PEOPLE, face } from "../kit/shows.js";
import { timed } from "./timed.js";

const PLAY = "https://gameyourshow.com/play";
const friend = (k, says) => ({ name: PEOPLE[k].name, html: face(k, 80), says });
const YOU = { ...friend("you", "yes"), you: true };
/** Friends, or the bots with the temper each plays by (src/play/computers.ts) and what each said to it. */
const FRIENDS = [friend("riley", "no"), friend("dev", "yes"), friend("sam", "yes"), friend("maya", "no")];
const bots = (...l) => l.map((n) => { const [{ name, html }, says] = COMPUTERS.find((c) => c[0].name === n); return { name, html, says }; });
const BOTS = bots("Rex", "Joy", "Gus", "Ada", "Max", "Ivy");
const crown = `<svg class="pl-crown" viewBox="0 0 60 36" aria-hidden="true"><path fill="#f6ecd0" d="M3 34 1 9l13 11L22 3l9 15L41 2l7 18L59 8l-3 26z"/><path fill="#d9c99c" d="M3 34l-.6-7h54.300L56 34z"/></svg>`;

/** What's said at each state, and the door: one yellow, and for when nobody's about, one quiet line. */
function said(el, open, { heads, lines, door }) {
  $(".pin", el).innerHTML = `<div class="y-say">${heads.map((h) => `<h2 class="cap">${h}</h2>`).join("")}${lines.map((l) => `<p>${l}</p>`).join("")}</div><div class="pl-scene"></div>
    <a class="k-go" href="${PLAY}${open ? "#start" : "#bots"}" data-door="${open ? "room" : "play"}">${open ? "Start a room" : door}</a>${open ? `<a class="pl-alone" href="${PLAY}#bots" data-door="play">Nobody around? Play against bots</a>` : ""}`;
  const [h, p] = [$$(".y-say h2", el), $$(".y-say p", el)];
  let at = -1;
  return (s) => {
    if (s === at) return;
    at = s;
    h.forEach((x, i) => x.classList.toggle("on", i === Math.min(s, h.length - 1)));
    p.forEach((x, i) => x.classList.toggle("on", i === Math.min(s, p.length - 1)));
  };
}
/** A part that's drawn again when rooms open or shut. */
const shown = (draw) => {
  let now = draw();
  return { measure: () => now.measure?.(), run: (...a) => now.run(...a), again: () => ((now = draw()), now.measure?.()) };
};

// ---------- a: the night ----------

/** How big they are in the lobby and at an answer: on a phone, on one that isn't tall, on a computer. */
const SIZES = () => (wideScreen() ? [132, 84] : shortScreen() ? [56, 36] : [78, 54]);
export const night = (el, isOpen) =>
  shown(() => {
    const open = isOpen();
    const tell = said(el, open, open
      ? { heads: ["Turn the game<br>into a party.", "Call what<br>happens next."], lines: ["Send four letters and your friends are in, on the same couch or miles apart. No accounts.", "The same question on every phone, at the same moment. Party games are always live."] }
      : { heads: ["Rex bets big.<br>Gus loves a long shot.", "Call what<br>happens next."], lines: ["Six bots are always up for a football game. You’re in within ten seconds, with no account.", "A real game, one question at a time, and all of you at the same moment."], door: "Play now" });
    const scene = $(".pl-scene", el);
    const all = open ? [FRIENDS[0], FRIENDS[1], YOU, FRIENDS[2], FRIENDS[3]] : [BOTS[0], BOTS[1], YOU, BOTS[3], BOTS[4], BOTS[2], BOTS[5]];
    // Who's on whom: a place along the floor, and how far up.
    const PILES = open ? [[0.17, 0], [0.17, 1], [0.5, 0], [0.83, 0], [0.83, 1]] : [[0.13, 0], [0.13, 1], [0.38, 0], [0.38, 1], [0.63, 1], [0.63, 0], [0.88, 0]];
    const SAYS = open ? { 1: "Got pizza. Start it", 4: "I’m winning this" } : { 1: "Always says yes", 4: "Just guesses" };
    const AFTER = open ? { 1: "CALLED IT", 4: "nooooo" } : {};
    scene.innerHTML = `<div class="pl-lobby">${open ? `<small>gameyourshow.com/play, and enter</small><p class="pl-code" aria-label="A room’s letters, K Q R M">${[..."KQRM"].map((x) => `<b class="wide">${x}</b>`).join("")}</p>` : ""}<p class="pl-here"><span><b class="num">1</b> here</span><span>${open ? "Trivia while you wait, for a paper crown" : "They’re in already"}</span></p></div>
      <div class="pl-call"><div class="b2-q"><small>A real game, two minutes to halftime</small><b class="cap b2-ask">A touchdown before halftime?</b><b class="cap b2-came">Touchdown!</b></div>
      <div class="b2-says">${["yes", "no"].map((k) => `<button type="button" data-say="${k}" aria-pressed="false"><b class="cap">${k}</b></button>`).join("")}</div></div>
      <div class="pl-pets">${all.map((p, i) => `<span class="pl-pet${p.you ? " you" : ""}">${p.html}<b>${p.name}</b>${open && i === 4 ? crown : ""}${SAYS[i] ? `<q>${SAYS[i]}</q>` : ""}${AFTER[i] ? `<q class="after">${AFTER[i]}</q>` : ""}${p.you ? '<em class="num">+27</em>' : ""}</span>`).join("")}</div>`;
    const [lobby, call, here] = [$(".pl-lobby", el), $(".pl-call", el), $(".pl-here b", el)];
    const code = $$(".pl-code b", el);
    const [ask, came] = [$(".b2-ask", el), $(".b2-came", el)];
    const sides = $$("[data-say]", el);
    const pets = $$(".pl-pet", el).map((x, i) => ({ el: x, of: all[i], face: x.firstElementChild, name: x.children[1], hat: $(".pl-crown", x), q: $("q:not(.after)", x), after: $("q.after", x), won: $("em", x) }));
    let mine = "yes";
    const answer = (p) => (p.of.you ? mine : p.of.says);
    let [from, to] = [[], []];
    const clock = timed([2300, 1300, 1000], draw);
    function measure() {
      const [w, h] = [scene.clientWidth, scene.clientHeight];
      const [most, tile] = SIZES();
      const big = Math.min(most, (h - (lobby.offsetHeight + (shortScreen() ? 26 : 34))) / 2 - 14);
      from = PILES.map(([x, up]) => ({ x: 4 + x * (w - 8) - 40, y: h - 20 - big - up * (big + 1), k: big / 80 }));
      const box = scene.getBoundingClientRect();
      // (Where the answers will be, not where they are on their way in.)
      const lift = call.getBoundingClientRect().top - box.top;
      const seen = { yes: 0, no: 0 };
      to = pets.map((p) => {
        const s = answer(p);
        const b = sides[s === "yes" ? 0 : 1];
        const r = b.getBoundingClientRect();
        const n = pets.filter((x) => answer(x) === s).length;
        const i = seen[s]++;
        const rows = Math.ceil(n / 2);
        const [cell, high] = [tile * 1.32 + 5, tile * 1.17 + 15];
        const alone = i === n - 1 && n % 2;
        const top = b.firstElementChild.getBoundingClientRect().bottom - r.top + 6;
        const y0 = r.top - box.top - lift + top + Math.max(0, (r.height - top - rows * high) * 0.7);
        return { x: r.left - box.left + r.width / 2 + (alone ? 0 : (i % 2 ? 0.5 : -0.5) * cell) - 40, y: y0 + Math.floor(i / 2) * high, k: tile / 80 };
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
      put(call, { y: (1 - out(there)) * 34, o: there });
      const h = out(between(over, 0, 0.35));
      put(ask, { y: -h * 16, o: 1 - clamp(h * 2) });
      put(came, { s: mix(1.5, 1, h), r: mix(-5, -2, h), o: h });
      el.classList.toggle("came", over > 0.12);
      pets.forEach((p, i) => {
        // The bottom ones first, and you've been here a while.
        const turn = p.of.you ? 0 : 0.16 + (PILES[i][1] ? 0.3 : 0) + (i % 3) * 0.07;
        const land = out(between(come, turn, turn + 0.2));
        if (land > 0.4) n++;
        const go = 0.22 + ((i * 5) % 7) * 0.07;
        const t = both(between(calls, go, go + 0.34));
        const [a, b] = [from[i], to[i]];
        const right = (answer(p) === "yes" ? 1 : -1) * Math.sin(between(over, 0.1, 0.62) * Math.PI);
        const k = mix(a.k, b.k, t);
        put(p.el, { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) - (1 - land) * 260 - Math.sin(t * Math.PI) * 30 - right * (right > 0 ? 18 : 6), o: clamp(land * 4) });
        put(p.face, { s: k, o: answer(p) === "yes" ? 1 : 1 - between(over, 0.2, 0.5) * 0.5 });
        // In a pile there's no room for a name but the top one's and yours; at an answer, everybody has theirs.
        put(p.name, { y: 80 * k - 80 + (t < 0.5 ? 0 : 3), o: t < 0.5 ? (PILES[i][1] ? 0 : 1) * (1 - clamp(t * 4)) * land : p.won && over > 0.2 ? 0 : clamp(t * 4 - 3) });
        if (p.hat) put(p.hat, { y: (1 - out(between(come, 0.84, 1))) * -40, r: -7, o: between(come, 0.84, 0.92) * (1 - clamp(t * 4)) });
        if (p.q) put(p.q, { s: mix(0.6, 1, out(between(come, i === 1 ? 0.66 : 0.92, i === 1 ? 0.8 : 1))), o: clamp(between(come, i === 1 ? 0.66 : 0.92, i === 1 ? 0.76 : 0.98) * 2) * (1 - clamp(calls * 8)) });
        if (p.after) put(p.after, { s: mix(0.6, 1, out(between(over, 0.5, 0.75))), o: clamp(between(over, 0.5, 0.7) * 2) });
        if (p.won) put(p.won, { y: 80 * k - 80, o: mine === "yes" ? clamp(between(over, 0.35, 0.6) * 2) : 0 });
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
    return {
      measure,
      run(px, size) {
        const s = px < size * 0.5 ? 0 : px < size * 1.5 ? 1 : 2;
        clock.to(0, Number(px > -view.h * 0.34));
        clock.to(1, Number(s > 0));
        clock.to(2, Number(s > 1));
        tell(s);
        lobby.inert = s > 0;
        call.inert = s === 0;
      },
    };
  });

// ---------- b: round the TV ----------

export const round = (el, isOpen) =>
  shown(() => {
    const open = isOpen();
    const tell = said(el, open, open
      ? { heads: ["One game on.<br>Everybody playing."], lines: ["Party games are always live: one question, every phone, the same moment. Four letters and your friends are in."] }
      : { heads: ["One game on.<br>What’s your call?"], lines: ["You and six bots call what happens next, live, in a real football game. No account, and you’re in within ten seconds."], door: "Play now" });
    const scene = $(".pl-scene", el);
    const who = open ? [FRIENDS[3], FRIENDS[1], FRIENDS[0], YOU] : [BOTS[0], BOTS[1], BOTS[2], YOU];
    scene.innerHTML = `<div class="pl-tv"><img src="a/night-football.webp" alt=""><small>Two minutes to halftime</small><b class="cap">Touchdown!</b></div><b class="cap pl-asks">A touchdown before halftime?</b>
      <div class="pl-phones">${who.map((p) => `<span class="pl-phone${p.you ? " you" : ""}" data-says="${p.says}">${p.html}<b>${p.name}</b><i><u></u><u></u><u></u></i><em class="cap">${p.says}</em></span>`).join("")}</div>${open ? '<q class="pl-ouch">Nobody look at me</q>' : ""}`;
    const phones = $$(".pl-phone", el).map((x) => ({ el: x, says: x.lastElementChild, wait: x.children[2], right: x.dataset.says === "yes" }));
    const [tv, came, ouch, asks] = [$(".pl-tv", el), $(".pl-tv b", el), $(".pl-ouch", el), $(".pl-asks", el)];
    const clock = timed([2100, 1200], draw);
    function draw() {
      const [here, over] = clock.is;
      put(tv, { y: (1 - out(between(here, 0, 0.2))) * -30, o: between(here, 0, 0.12) });
      // Not in turn: whoever's quickest, and you last.
      const ORDER = [0.52, 0.4, 0.66, 0.82];
      phones.forEach((p, i) => {
        const up = out(between(here, 0.08 + i * 0.05, 0.36 + i * 0.05));
        const t = out(between(here, ORDER[i], ORDER[i] + 0.14));
        const jump = Math.sin(between(over, 0.16, 0.6) * Math.PI);
        const shake = p.right ? 0 : Math.sin(between(over, 0.2, 0.75) * Math.PI * 5) * (1 - between(over, 0.2, 0.75)) * 5;
        put(p.el, { x: shake, y: (1 - up) * 120 - (p.right ? jump * 20 : -4 * clamp(over * 3)), o: clamp(up * 3) });
        fade(p.wait, 1 - clamp(t * 3));
        put(p.says, { y: (1 - t) * 60, o: clamp(t * 3) });
      });
      const h = out(between(over, 0, 0.35));
      put(came, { s: mix(1.6, 1, h), r: mix(-5, -2, h), o: h });
      if (ouch) put(ouch, { s: mix(0.6, 1, out(between(over, 0.62, 0.84))), o: clamp(between(over, 0.62, 0.8) * 2) });
      fade(asks, 1 - clamp(over * 5));
      el.classList.toggle("came", over > 0.14);
    }
    return {
      run(px, size) {
        clock.to(0, Number(px > -view.h * 0.34));
        clock.to(1, Number(px > size * 0.5));
        tell(0);
      },
    };
  });

// ---------- c: the invitation ----------

export const thread = (el, isOpen, game) =>
  shown(() => {
    const open = isOpen();
    const teams = game ? `${game.away} at ${game.home}` : "the game";
    const when = game?.when ?? "Football’s on";
    const tell = said(el, open, open
      ? { heads: [`${when}.<br>Who’s in?`, "Then you all<br>call it, live."], lines: ["A watch party on everybody’s own phone, on the same couch or miles apart. No accounts.", "One question to everybody at the same moment. Party games are always live."] }
      : { heads: [`${when}.<br>You in?`, "It happens,<br>or it doesn’t."], lines: [`${cap(teams)}. You and six bots call what happens next, live. No account.`, "You find out with everybody else, a minute or two later."], door: "Play now" });
    const scene = $(".pl-scene", el);
    const one = ([k, words]) => (k === "ask" ? `<p class="pl-plate cap">${words}</p>` : k === "came" ? `<p class="pl-plate came cap">${words}</p>` : `<p class="pl-text${k === "you" ? " mine" : ""}">${k === "you" ? "" : face(k, 34)}<span>${k === "you" ? "" : `<small>${PEOPLE[k].name}</small>`}${words}</span></p>`);
    const PARTS = open
      ? [[["you", `Watch ${teams} with me. The code’s <b>KQRM</b>`], ["maya", "I’m in"], ["dev", "Bringing pizza"], ["riley", "I know nothing about football"], ["sam", "Then you’ll probably win"]],
         [["ask", "A touchdown before halftime?"], ["maya", "No chance"], ["riley", "Yes?"], ["came", "Touchdown!"], ["riley", "Did I just win?"]]]
      : [[["ask", "Who scores next?"], ["you", game?.home ?? "The home side"], ["ask", "A touchdown before halftime?"], ["you", "Yes"]], [["ask", "A touchdown before halftime?"], ["you", "Yes"], ["came", "Touchdown!"], ["ask", "You were right: 27 points"]]];
    scene.innerHTML = PARTS.map((l) => `<div class="pl-thread">${l.map(one).join("")}</div>`).join("");
    const threads = $$(".pl-thread", el).map((x) => [...x.children]);
    const clock = timed([2600, 2900], draw);
    function draw() {
      const [first, then] = clock.is;
      threads.forEach((l, k) =>
        l.forEach((x, i) => {
          const t = k ? between(then, 0.12 + (i * 0.88) / l.length, 0.24 + (i * 0.88) / l.length) : between(first, (i * 0.9) / l.length, 0.14 + (i * 0.9) / l.length);
          put(x, { y: (1 - out(t)) * 34, s: mix(0.92, 1, out(t)), o: clamp(t * 2) * (k ? 1 : 1 - clamp(then * 9)) });
        })
      );
    }
    let at = -1;
    return {
      run(px, size) {
        const s = Number(px > size * 0.5);
        clock.to(0, Number(px > -view.h * 0.34));
        clock.to(1, s);
        if (s === at) return;
        at = s;
        tell(s);
      },
    };
  });
const cap = (s) => s[0].toUpperCase() + s.slice(1);
