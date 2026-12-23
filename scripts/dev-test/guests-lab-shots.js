// Dev-only: the guests round's frames and films, shot from its lab (src/new/dev/guests-lab, /welcome/guests-lab: docs/design-round/guests-shape.md).
//
//   BASE=http://localhost:3024 node scripts/dev-test/guests-lab-shots.js --out=.ui-atlas/stories/guests/shots [--only=lobby-25,ask-61] [--h=667]
//   --films=<names>: the films instead (FILMS below), <out>/<name>.webm and its first frame; --films=all
//   --list: what there is
// Each frame is a name with a "-": its lab frame, how many people, then anything else (k3: the fourth call; c1: the second channel; 667: a
// short phone; whole: the full page; straitors_au_6: that season). Needs a dev server of this checkout. Reads and writes no database rows. Prints words that overlap,
// a page that scrolls sideways, and console errors.
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { film, thumb } = require("./film");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => process.argv.includes(`--${k}`);

const FRAMES = (
  "lobby-4 lobby-12 lobby-25 lobby-100 lobby-100-667 said-4 said-25 said-61 said-100 said-100-667 count-61 " +
  "call-ask-61-k6 call-ask-61-k6-667 mine-61-k6 closed-4-k6 closed-12-k6 closed-61-k6 closed-100-k6 result-61-k6 result-61-k1 result-4-k6 back-61 lost-61-k6 talk-61 talk-inside-61 talk-sent-61 " +
  "table-4-k8 table-12-k8 table-25-k8 table-100-k8 host-25 host-25-667 host-play-61-k6 ending-12-k6 line-61 burst-61 " +
  "podium-4 podium-12 podium-61 podium-100 podium-61-667 night-61-whole offer-61-c0 offer-61-c1 offer-61-c2 offer-61-c3 offer-61-c1-667 yes-61-c1 end-61-whole " +
  "text-6 ask-6 ask-6-667 early-6-whole turning-6 behind-6 picked-6 picked-6-667 picked-inside-6 later-6 taken-6 email-6 mailed-6 saved-6 saved-6-667 saved-solo-6 watched-6 right-6-whole right-6-667 wrong-6-whole season-6 for-one-6 for-any-6 " +
  "seat-6 asked-6-whole seated-6-whole let-in-6 full-draft-6 full-draft-6-667 beside-6-whole backing-6 " +
  "front-12 front-12-667 front-new-12 front-code-12 front-code-12-667 front-code-new-12 front-bad-12 front-wrong-12 front-full-12 front-early-12 audience-12 front-quiet-12 front-few-12 front-pick-12 root-12-whole tonight-12-whole tonight-12 tonight-wed-12-whole tonight-host-12-whole find-show-12 find-later-12 find-none-12-whole find-team-12 mine-show-12-h9 mine-12-h1 mine-12 mine-12-667 mine-guest-12 mine-changed-12 mine-far-12 mine-tools-12-h6 mine-tools-12-h6-667 now-12 now-12-667 now-landing-12 now-quiet-12-h1 now-quiet-12-h2 now-quiet-12-h4 now-replay-12 now-second-12 pub-busy-50 pub-busy-50-667 pub-call-50 pub-call-50-667 pub-dead-3 pub-dead-3-667 pub-joined-31 pub-line-50 pub-quiet-50 pub-type-50 pub-gate-41 front-shut-12 front-ask-12 front-asked-12 again-12 again-in-12 reopens-12 gone-12 " +
  "what-12 what-12-667 what-6 what-live-12 what-show-12 season-page-12 season-ask-12 host-game-12 host-game-12-667 host-game-6-gturns lobby-game-12 lobby-game-12-667 how-12 how-6-gturns how-12-gsquares how-12-gsheet how-12-gbingo " +
  "blind-12 blind-12-667 blind-61 blind-in-12 blind-late-12 reveal-4 reveal-12 reveal-12-667 reveal-61 turns-8 turns-8-667 turns-4 turns-2 turns-yours-8 turns-gone-8 turns-over-8 night-draft-12-k6 night-draft-12-k6-667 night-turns-8-k6 night-points-12-k6 night-teams-12-k6 night-teams-61-k6 night-over-12 night-over-teams-12 late-turns-12-k6 " +
  "who-4-k6 who-12-k6 who-50-k6 who-host-12-k6 who-host-12-k6-667 who-shut-12-k6 who-away-12-k6 who-flood-25-k6 who-lobby-12 person-12-k6 person-host-12-k6 person-sam-12-k6 person-lost-12-k6 person-ask-12-k6 person-voted-12-k6 person-pub-50 removed-12-k6 vote-12-k6 vote-12-k6-667 vote-said-12-k6 vote-host-12-k6 voted-out-12-k6 voted-kept-12-k6 out-host-12 out-host-12-667 out-vote-12 out-asked-12 out-no-12 asks-in-12-k6 asks-back-12-k6 keys-lobby-12 host-back-12-k6 desk-12-whole " +
  "front-show-12 sh-gate-12 sh-gate-known-12 sh-line-12 sh-line-12-667 sh-line-set-12 sh-line-set-50 sh-press-12 sh-paused-12 sh-clock-12 sh-people-12-k6 sh-late-gate-12 sh-late-12 sh-back-12 sh-draft-12 sh-draft-full-12 " +
  "g-picks-4 g-picks-4-667 g-picks-done-4 g-picks-4-ssurvivor_51_13 g-picks-4-ssurvivor_51_3 g-picks-4-straitors_au_6 g-picks-4-straitors_au_6-667 g-picks-4-schallenge_42_9 g-picks-4-sbelow_deck_13_7 g-bare-4 g-bare-4-ssurvivor_51_13 g-start-4 g-mid-4 g-mid-4-667 g-open-4 g-open-4-667 g-else-4 g-change-4 g-said-4 g-said-4-667 g-safe-4 g-vote-4 g-idol-4 g-out-4 g-out-4-667 g-end-4 g-morning-4 g-finale-4 g-finale-4-667 g-again-4 g-alone-4 g-alone-4-667 g-alone-open-4 g-alone-end-4 " +
  "g-asks-12 g-crowd-50 g-crowd-out-50 g-shout-50 g-noshout-50 g-ahead-12 g-behind-12 g-tomorrow-4 g-couch-4 g-couch-4-667 " +
  "quiz-root-12 quiz-root-12-667 quiz-4 quiz-12 quiz-12-667 quiz-25 quiz-61 quiz-over-4 quiz-over-12 quiz-over-12-667 quiz-over-25 quiz-over-61 quiz-host-12 crown-12-k6 crown-table-12-k6 root-td-12 root-td-other-12 g-lobby-12 g-lobby-12-667 g-lobby-over-12 g-crown-12 " +
  "my-first-12 my-covered-12 my-full-12-667 my-room-12 my-room-12-667 my-lineup-12 my-boot-12 my-sport-12-k6 my-sport-room-12-k6 rd-panel-12 rd-host-12 pos-row-12 pos-row-open-12 pos-turns-8 pos-lobby-12 pos-blind-12 pos-reveal-61 pos-reveal-12 " +
  "chat-4 chat-12 chat-12-667 chat-25 chat-61 chat-host-12 chat-host-25 chat-host-25-667 chat-show-12 chat-list-12 chat-who-12 chat-who-guest-12 chat-on-12"
).split(" ");
const KNOWN = [
  "chat-host", "chat-show", "chat-list", "chat-who-guest", "chat-who", "chat-on", "front-show", "sh-late-gate", "my-first", "my-covered", "my-full", "sh-gate-known", "sh-gate", "sh-line-set", "sh-line", "sh-press", "sh-paused", "sh-clock", "sh-people", "sh-late", "sh-back", "g-picks-done", "g-picks", "g-bare", "g-start", "g-mid", "g-open", "g-else", "g-change", "g-said", "g-safe", "g-vote", "g-idol", "g-out", "g-end", "g-morning", "g-finale", "g-again", "g-alone-open", "g-alone-end", "g-alone", "g-asks", "g-crowd-out", "g-crowd", "g-shout", "g-noshout", "g-ahead", "g-behind", "g-tomorrow", "g-couch", "g-lobby-over", "g-lobby", "g-crown", "quiz-root", "quiz-over", "quiz-host", "crown-table", "root-td-other", "root-td", "sh-draft-full", "sh-draft", "my-room", "my-lineup", "my-boot", "my-sport-room", "my-sport", "rd-panel", "rd-host", "pos-row-open", "pos-row", "pos-turns", "pos-lobby", "pos-blind", "pos-reveal",
  "now-second", "pub-busy", "pub-call", "pub-dead", "pub-joined", "pub-line", "pub-gate", "pub-quiet", "pub-type", "front-shut", "what-live", "what-show", "season-page", "season-ask", "host-game", "lobby-game", "blind-in", "blind-late", "turns-yours", "turns-gone", "turns-over", "night-draft", "night-turns", "night-points", "night-teams", "night-over-teams", "night-over", "late-turns", "who-host", "who-shut", "who-away", "who-flood", "asks-in", "out-no", "front-asked", "front-ask", "who-lobby", "person-host", "person-sam", "person-lost", "person-ask", "person-voted", "person-pub", "vote-said", "vote-host", "voted-out", "voted-kept", "out-host", "out-vote", "out-asked", "asks-back", "keys-lobby", "host-back", "front-new", "front-code-new", "front-code", "front-bad", "front-wrong", "front-full", "front-early", "front-quiet", "front-few", "front-pick", "tonight-wed", "tonight-host", "find-show", "find-later", "find-none", "find-team", "mine-show", "mine-guest", "mine-changed", "mine-far", "mine-tools", "now-landing", "now-quiet", "now-replay", "again-in", "call-ask", "picked-inside", "saved-solo", "for-one", "for-any", "let-in", "full-draft", "talk-inside", "talk-sent", "host-play", "host-count", "make-any"];

function parse(name) {
  const f = KNOWN.find((k) => name.startsWith(k + "-")) ?? name.split("-")[0];
  const rest = name.slice(f.length + 1).split("-");
  const o = { f, n: rest[0], h: 844, w: 390 };
  for (const x of rest.slice(1)) if (/^k\d/.test(x)) o.k = x.slice(1);
    else if (/^c\d/.test(x)) o.c = x.slice(1);
    else if (/^h\d/.test(x)) o.here = x.slice(1);
    else if (/^g[a-z]/.test(x)) o.g = x.slice(1);
    else if (/^s[a-z]+_/.test(x)) o.k = x.slice(1).replaceAll("_", "-");
    else if (x === "667") o.h = 667;
    else if (x === "whole") o.whole = true;
  if (f === "card") Object.assign(o, { w: 1200, h: 630 });
  return o;
}
const urlOf = (o, more = "") => `/welcome/guests-lab?f=${o.f}&n=${o.n}${o.k ? `&k=${o.k}` : ""}${o.c ? `&c=${o.c}` : ""}${o.here ? `&here=${o.here}` : ""}${o.g ? `&g=${o.g}` : ""}${more}`;

/** A show's frames wait for its season's file too. */
const ready = async (page, url) => {
  await page.waitForSelector("[data-ready]", { state: "attached", timeout: 60_000 });
  if (/f=(sh|my|rd|g|x)-/.test(url)) await page.waitForSelector("[data-show-ready]", { state: "attached", timeout: 60_000 });
};

/** Words on words, and anything wider than the phone. */
const look = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
  const boxes = [];
  const sheet = document.querySelector('[role="dialog"][data-open], [data-base-ui-portal] [role="dialog"]');
  const walk = document.createTreeWalker(sheet ?? document.body, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    if (!t.textContent.trim()) continue;
    const el = t.parentElement;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || el.closest('[aria-hidden="true"], .sr-only, script, style') || !el.checkVisibility({ opacityProperty: true })) continue;
    const r = document.createRange();
    r.selectNodeContents(t);
    const b = r.getBoundingClientRect();
    if (b.width < 2 || b.height < 2 || b.bottom < 0 || b.top > innerHeight) continue;
    const mid = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)));
    if (mid && !el.contains(mid) && !mid.contains(el)) continue;
    boxes.push({ s: t.textContent.trim().slice(0, 30), b });
    if (el.scrollWidth > el.clientWidth + 1 && cs.overflow === "hidden" && cs.textOverflow === "ellipsis") out.push(`cut "${t.textContent.trim().slice(0, 40)}"`);
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i].b, boxes[j].b];
      const [w, h] = [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
      if (w > 3 && h > 5) out.push(`over "${boxes[i].s}" / "${boxes[j].s}"`);
    }
  return out;
};

const wait = (p, ms) => p.waitForTimeout(ms);
const FILMS = {
  // The three ways the row was drawn, on the couch's own watch along.
  rowc: { url: "/welcome/guests-lab?f=g-couch-reel&n=4&play=1&look=c", run: async (p) => { await wait(p, 25600); } },
  // Sketches (shelf-lab.tsx): the shelf's doors; where people's own predictions live, for three and for twelve; what Other opens.
  xshelf: { url: "/welcome/guests-lab?f=x-shelf&n=3&play=1", run: async (p, t) => { await wait(p, 2200); await t.tap('[data-door="tonight"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 4300); await t.tap('[data-door="lineup"]'); await wait(p, 1500); await t.tap('[data-door="cast"]'); await wait(p, 1700); await t.tap('[data-door="cast"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 1500); await t.tap('[data-door="tonight"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 1300); } },
  ...Object.fromEntries(["turn", "strip", "list", "talk"].flatMap((w) => [3, 12].map((n) => [`x${w}${n}`, { url: `/welcome/guests-lab?f=x-${w}&n=${n}&play=1`, run: async (p) => { await wait(p, 12800); } }]))),
  xdoors: { url: "/welcome/guests-lab?f=x-doors&n=3&play=1", run: async (p, t) => { await wait(p, 900); await t.tap("[data-other]"); await wait(p, 1100); await t.tap('[data-which="happened"]'); await wait(p, 1000); await t.tap('[data-what="got an advantage"]'); await wait(p, 1000); await t.tap('[data-cast="Eric"]'); await wait(p, 1700); await t.tap('[data-door="tonight"]'); await t.tap('[data-door="tonight"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 1200); } },
  xverbs: { url: "/welcome/guests-lab?f=x-verbs&n=3&play=1", run: async (p, t) => { await wait(p, 900); await t.tap("[data-other]"); await wait(p, 1300); await t.tap('[data-verb="bet:lost their vote"]'); await wait(p, 1000); await t.tap('[data-cast="Devin"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 2200); await t.tap("[data-other]"); await wait(p, 900); await t.tap('[data-verb="did:got an advantage"]'); await wait(p, 900); await t.tap('[data-cast="Eric"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 1800); } },
  trivia1: { url: "/welcome/guests-lab?f=quiz&n=12&play=1", run: async (p, t) => { await wait(p, 1600); await t.tap('[data-answer="0"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 10800); await t.tap('[data-answer="1"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 9400); } },
  // The address to playing: an animal, Play, in with whoever's there, the first question answered.
  door: { url: "/welcome/guests-lab?f=front&n=12&play=1", run: async (p, t) => { await wait(p, 1000); await t.tap("[data-me]", { beat: 260 }); await wait(p, 900); await t.tap('[data-animal="tiger"]', { beat: 260 }); await wait(p, 800); await t.tap('[data-on="dal-lar"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 9200); } },
  // Told four letters: typed, found before anything's tapped, played.
  code: { url: "/welcome/guests-lab?f=front&n=12&play=1", run: async (p, t) => { await wait(p, 900); await t.tap("[data-code-box]", { beat: 260 }); await p.focus("[data-code-box]"); for (const x of "kqrm") { await p.keyboard.type(x); await wait(p, 330); } await wait(p, 1500); await t.tap('[data-bar="play"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 5600); } },
  // A touchdown with fifty people in, and one tap at it.
  touchdown: { url: "/welcome/guests-lab?f=pub-busy&n=50&play=1", run: async (p, t) => { await wait(p, 2600); await t.tap('[data-react="👏"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 5200); } },
  // A room of your own in two taps, and people coming into it.
  startone: { url: "/welcome/guests-lab?f=front&n=12&play=1", run: async (p, t) => { await wait(p, 700); await t.tap('[data-bar="start-one"]'); await wait(p, 900); await p.mouse.move(195, 500); for (let i = 0; i < 34; i++) { await p.mouse.wheel(0, 24); await wait(p, 16); } await wait(p, 500); for (let i = 0; i < 20; i++) { await p.mouse.wheel(0, -42); await wait(p, 16); } await wait(p, 300); await t.tap('[data-watching="dal-lar"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 9000); } },
  // A show for a room: found by typing, and it's on within the hour.
  startshow: { url: "/welcome/guests-lab?f=tonight-wed&n=12&play=1", run: async (p, t) => { await wait(p, 900); await t.tap("[data-find]"); await p.keyboard.type("surv", { delay: 130 }); await wait(p, 900); await t.tap('[data-show="Survivor"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 6000); } },
  // The host adds a draft, everyone sees it, and it starts.
  addone: { url: "/welcome/guests-lab?f=host-game&g=calls&n=12", run: async (p, t) => { await wait(p, 900); await t.tap('[data-set="game"]'); await wait(p, 1300); await t.tap('[data-game="blind"]'); await wait(p, 900); await t.tap("[data-done]"); await wait(p, 1500); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 900); } },
  // A blind draft from the pick to everyone's at once, and on to the game.
  blind: { url: "/welcome/guests-lab?f=draft-film&n=12", run: async (p, t) => { await wait(p, 900); for (const x of ["Corum", "Pickens", "Lamb"]) { await t.tap(`[data-player="${x}"]`, { beat: 260 }); await wait(p, 520); } await t.tap('[data-bar="lock"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 9600); await t.tap('[data-bar="on"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 2200); } },
  blind61: { url: "/welcome/guests-lab?f=reveal&n=61&play=1", run: async (p) => { await wait(p, 7200); } },
  // Eight people taking turns: two lined up while three others go, then the first of them that's left.
  turns: { url: "/welcome/guests-lab?f=turns-first&n=8", run: async (p, t) => { await wait(p, 1500); await t.tap('[data-player="Corum"]', { beat: 260 }); await wait(p, 800); await t.tap('[data-player="Pickens"]', { beat: 260 }); await p.waitForSelector('[data-bar="take"]', { timeout: 15000 }); await wait(p, 1100); await t.tap('[data-bar="take"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 9500); } },
  // Somebody asks the room, and the room says.
  vote: { url: "/welcome/guests-lab?f=vote-film&n=12&k=6", run: async (p, t) => { await wait(p, 800); await t.tap("[data-you-bar]"); await wait(p, 900); await t.tap('[data-tab="here"]'); await wait(p, 900); await t.tap('[data-person="BigTuna"]'); await wait(p, 1100); await t.tap('[data-act="vote"]'); await wait(p, 1700); await t.tap("[data-ask-room]"); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 5200); } },
  // Everybody taps as it starts on their own TV; yours is 40 seconds behind.
  line: { url: "/welcome/guests-lab?f=sh-line&n=12&play=1", run: async (p, t) => { await wait(p, 8300); await t.tap('[data-bar="started"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 2600); } },
  // Four picks, a face each, on the row that'll be there all night.
  gpicks: { url: "/welcome/guests-lab?f=g-picks&n=4", run: async (p, t) => { await wait(p, 900); for (const x of ["Eric", "Mike", "Mike", "No"]) { await t.tap(`[data-option="${x}"]`, { beat: 260 }); await wait(p, 750); } await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 1500); } },
  // A whole night, its quiet stretches raced: the sand, what's said, the glasses turned over.
  gnight: { url: "/welcome/guests-lab?f=g-reel&n=4&play=1", run: async (p) => { await wait(p, 33000); } },
  // The one tap: Mike's won, it's said, the others turn over, and a pick that can't come true is changed for nothing.
  gsay: { url: "/welcome/guests-lab?f=g-reel-tap&n=4&play=1", run: async (p, t) => { await wait(p, 2200); await t.tap('[data-tile="wins:immunityChallenge"]', { beat: 260 }); await wait(p, 1100); await t.tap('[data-bar="say"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 3600); await t.tap('[data-tile="leaves:tribalCouncil"]', { beat: 260 }); await wait(p, 1200); await t.tap('[data-option="Thien"]', { beat: 260 }); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 2400); } },
  // The lobby's trivia: whose side you're on, then the floor.
  quiz: { url: "/welcome/guests-lab?f=quiz-root&n=12&play=1", run: async (p, t) => { await wait(p, 1500); await t.tap('[data-root="1"]'); await wait(p, 1500); await t.tap('[data-answer="0"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 5800); await wait(p, 1300); await t.tap('[data-answer="0"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 8600); } },
  quiz4: { url: "/welcome/guests-lab?f=quiz&n=4&play=1", run: async (p, t) => { await wait(p, 1600); await t.tap('[data-answer="0"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 8000); } },
  quiz25: { url: "/welcome/guests-lab?f=quiz&n=25&play=1", run: async (p, t) => { await wait(p, 1600); await t.tap('[data-answer="0"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 8000); } },
  quiz61: { url: "/welcome/guests-lab?f=quiz&n=61&play=1", run: async (p, t) => { await wait(p, 1600); await t.tap('[data-answer="0"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 9500); } },
  quizshow: { url: "/welcome/guests-lab?f=g-lobby&n=12&play=1", run: async (p, t) => { await wait(p, 1600); await t.tap('[data-answer="0"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 8400); await t.tap('[data-answer="1"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 7800); } },
  // The same touchdown where it's your side's.
  yourside: { url: "/welcome/guests-lab?f=root-td&n=12", run: async (p) => { await wait(p, 3600); } },
  noqb: { url: "/welcome/guests-lab?f=pos-reveal&n=61&play=1", run: async (p) => { await wait(p, 7200); } },
  // The lobby talks: words over the pile, you say something, everything's a tap away.
  chat: { url: "/welcome/guests-lab?f=chat&n=12&play=1", run: async (p, t) => { await wait(p, 7700); await t.tap("[data-say]", { beat: 260 }); await p.focus("[data-say]"); await p.keyboard.type("Hi from the couch", { delay: 25 }); await wait(p, 150); await t.tap("[data-send]", { beat: 260 }); await wait(p, 3600); await t.tap("[data-lobby-list]"); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 2600); } },
  // Somebody nobody knows: hop on, who's that, and out.
  sus: { url: "/welcome/guests-lab?f=chat-host&n=12&play=1", run: async (p, t) => { await wait(p, 11600); await t.tap('[data-tap="g:bigtuna"]', { beat: 260 }); await wait(p, 1500); await t.tap("[data-whos]"); await wait(p, 2200); await t.tap('[data-act="remove"]'); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 2600); } },
  chat61: { url: "/welcome/guests-lab?f=chat&n=61&play=1", run: async (p) => { await wait(p, 13000); } },
  // The host leaves the quarterbacks out.
  leaveout: { url: "/welcome/guests-lab?f=host-game&g=calls&n=12", run: async (p, t) => { await wait(p, 700); await t.tap('[data-set="game"]'); await wait(p, 900); await t.tap('[data-game="blind"]', { beat: 260 }); await wait(p, 800); await t.tap("[data-who-open]", { beat: 260 }); await wait(p, 700); await t.tap('[data-kind="QB"]', { beat: 260 }); await wait(p, 1200); await t.tap("[data-done]"); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 1200); } },
  // The toy: whoever's waiting stands on each other.
  toy: { url: "/welcome/guests-lab?f=mine-guest&n=12", run: async (p, t) => { await wait(p, 600); for (const id of ["g:priya", "g:you", "g:mo", "g:kit"]) { await t.tap('[data-tap="' + id + '"]', { beat: 260 }); await wait(p, 620); } await t.tap('[data-side="DAL"]'); await wait(p, 1400); } },
  toyall: { url: "/welcome/guests-lab?f=mine-guest&n=12&play=1", run: async (p, t) => { await wait(p, 6200); await t.tap('[data-tap="g:mo"]', { beat: 260 }); await wait(p, 2600); await t.tap('[data-tap="g:you"]', { beat: 260 }); await wait(p, 1000); await t.tap('[data-side="LAR"]'); await wait(p, 1500); } },
  // Arriving: the name, Join, everyone landing round you, the warm-up answered.
  arrive: { url: "/welcome/guests-lab?f=lobby&n=25&play=1", run: async (p, t) => { await wait(p, 5000); await t.tap('[data-side="LAR"]'); await wait(p, 3200); } },
  arrive100: { url: "/welcome/guests-lab?f=lobby&n=100&play=1", run: async (p, t) => { await wait(p, 4600); await t.tap('[data-side="DAL"]'); await wait(p, 3400); } },
  // The host's yellow, the count, the two fields parting on the game.
  start: { url: "/welcome/guests-lab?f=host&n=25&play=1", run: async (p, t) => { await wait(p, 700); await t.tap('[data-bar="start"]'); await wait(p, 250); await p.evaluate(() => window.__thumb(-60, -60)); await wait(p, 4700); } },
  // One call from the ask to what came of it.
  call: { url: "/welcome/guests-lab?f=call&n=61&k=1", run: async (p) => { await wait(p, 13200); } },
  call4: { url: "/welcome/guests-lab?f=call&n=4&k=6", run: async (p) => { await wait(p, 13200); } },
  // Who won, on every phone at once.
  end: { url: "/welcome/guests-lab?f=podium&n=61&play=1", run: async (p) => { await wait(p, 5200); } },
  end4: { url: "/welcome/guests-lab?f=podium&n=4&play=1", run: async (p) => { await wait(p, 5200); } },
  // A game's link: the question first, then the faces turned over, the tap, the save.
  asking: { url: "/welcome/guests-lab?f=ask&n=6&play=1", run: async (p, t) => { await wait(p, 1300); await t.tap('[data-bar="seen"]'); await wait(p, 1500); await t.tap('[data-face-of="Steven Ramm"]'); await wait(p, 1900); } },
  asksolo: { url: "/welcome/guests-lab?f=solo&n=6", run: async (p, t) => { await wait(p, 1200); await t.tap('[data-face-of="Steven Ramm"]'); await wait(p, 1900); } },
  // The offer: what do you watch?
  offer: { url: "/welcome/guests-lab?f=offer&n=61&c=0", run: async (p, t) => { await wait(p, 900); await t.tap('[role="tab"]:nth-child(2)'); await wait(p, 1500); await t.tap('[role="tab"]:nth-child(3)'); await wait(p, 1500); await t.tap('[role="tab"]:nth-child(4)'); await wait(p, 1600); } },
};

(async () => {
  if (has("list")) return console.log(FRAMES.join("\n"), "\nfilms:", Object.keys(FILMS).join(" "));
  const OUT = arg("out", ".ui-atlas/stories/guests/shots");
  fs.mkdirSync(OUT, { recursive: true });
  const films = arg("films", "");
  if (films) {
    for (const name of films === "all" ? Object.keys(FILMS) : films.split(",")) {
      const { page, BASE, close } = await open({});
      await page.goto(BASE + FILMS[name].url);
      await ready(page, FILMS[name].url);
      await page.waitForTimeout(500);
      // Compiled and its pictures in: from the top again, filmed.
      await page.reload();
      await ready(page, FILMS[name].url);
      const t = await thumb(page);
      const f = await film(page);
      await FILMS[name].run(page, t);
      // Ten moments of it, to look at without playing it.
      for (let i = 0; i < 10; i++) {
        const x = f.frames[Math.min(f.frames.length - 1, Math.round(((i + 0.5) / 10) * f.frames.length))];
        fs.writeFileSync(path.join(OUT, `${name}-at${i}.jpg`), x.jpg);
      }
      // The first quarter second is the page being set to the film's size.
      await f.cut(path.join(OUT, `${name}.webm`), { from: 260 });
      console.log("film", name, f.frames.length);
      await close();
    }
    return;
  }
  const only = arg("only", "");
  const names = only ? only.split(",") : FRAMES;
  const byWidth = Map.groupBy(names, (x) => `${parse(x).w}`);
  for (const [w, xs] of byWidth) {
    const { page, BASE, errors, close } = await open({ width: Number(w), height: parse(xs[0]).h });
    for (const name of xs) {
      const o = parse(name);
      await page.setViewportSize({ width: o.w, height: o.h });
      await page.goto(BASE + urlOf(o));
      await ready(page, urlOf(o));
      // Somebody's out: once the room's done jumping.
      await page.waitForTimeout(/out|ahead|said|crowd/.test(o.f) ? 2600 : 1300);
      // A long page's pieces come in as they're scrolled to.
      if (o.whole) await page.evaluate(async () => { document.querySelector("[data-find-bar]")?.style.setProperty("position", "relative"); for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 70)); } scrollTo(0, 0); });
      const said = await page.evaluate(look);
      await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: !!o.whole });
      console.log(name, said.length ? `\n   ${said.join("\n   ")}` : "ok");
      if (errors.length) console.log("   errors:", [...new Set(errors.splice(0))].map((e) => e.slice(0, 220)).join("\n   "));
    }
    await close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
