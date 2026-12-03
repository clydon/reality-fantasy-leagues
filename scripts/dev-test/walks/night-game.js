// The night-game journey's paths (docs/design-round/night-game-journey.md, "Paths a person takes"), walked on its mock:
//   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/night-game/index.html --walk=scripts/dev-test/walks/night-game.js
// Each expectation is written before the step is played. When the design is built, these become walkthrough.js scenarios on the app
// (the show world: alex, Episode 6 on air).
const says = (p) => p.locator("#app").textContent().then((t) => (t ?? "").replace(/\s+/g, " "));
const sheetOpen = (p) => p.locator("[role=dialog]").count().then((n) => n > 0);
const card = (p) => p.locator("[data-call]").first();
const picked = (p) => p.locator('[data-call] [role=radio][aria-checked="true"]');
const toastSays = (p) => p.locator(".toast").first().textContent().then((t) => t ?? "", () => "");

module.exports = [
  {
    id: "main", frame: "live-door", title: "Live, 22:04: everyone call who wins Reward", why: "Conor, the couch on the sofa, the challenge about to start.",
    steps: [
      { you: "Look at the live view", expect: "A game button beside the chat button and Score it", do: async () => {}, check: async (p) => (await p.locator("[data-game-btn]").isVisible()) },
      { you: "Tap the game button", expect: "Make a game rises; For now leads with Who wins Reward?, the tribes in colour", do: (p) => p.locator("[data-game-btn]").click(), check: async (p) => (await sheetOpen(p)) && /Who wins Reward\?/.test(await p.locator(".square").first().textContent()) },
      { you: "Tap Who wins Reward?", expect: "Its setup: the three tribes, 2 min, Start it in view", do: (p) => p.locator('[data-square="reward"]').click(), check: async (p) => (await p.locator("[data-start]").isVisible()) && /24:04/.test(await says(p)) },
      { you: "Tap Savu (mine, in the setup)", expect: "Savu fills", do: (p) => p.locator('[role=dialog] [data-answer="Savu"]').click(), check: async (p) => (await p.locator('[role=dialog] [data-answer="Savu"][aria-checked="true"]').count()) === 1 },
      { you: "Tap Start it", expect: "The sheet goes; the card at the top of the feed with Savu as mine, the ring at 2:00; Made · Undo at the bottom", do: (p) => p.locator("[data-start]").click(), check: async (p) => !(await sheetOpen(p)) && (await card(p).count()) === 1 && (await picked(p).count()) === 1 && /Undo/.test(await toastSays(p)) },
      // Back after Start leaves the live view for Tonight in the app (one level); the mock has nothing behind it, so it is walked on the app.
    ],
  },
  {
    id: "answer-mistap", frame: "card-picked", title: "A mis-tap on an answer, then the right one", why: "Thumb lands on Toka; it should come straight off.",
    steps: [
      { you: "Tap Toka", expect: "Toka is my call now, Savu empty; the card doesn't move", do: (p) => p.locator('[data-answer="Toka"]').click(), check: async (p) => (await p.locator('[data-answer="Toka"][aria-checked="true"]').count()) === 1 && (await picked(p).count()) === 1 },
      { you: "Tap Toka again", expect: "No call at all", do: (p) => p.locator('[data-answer="Toka"]').click(), check: async (p) => (await picked(p).count()) === 0 },
      { you: "Tap Savu", expect: "Savu is my call; the screen reader hears \"double tap to take it back\"", do: (p) => p.locator('[data-answer="Savu"]').click(), check: async (p) => (await picked(p).count()) === 1 && /take it back/.test(await p.locator('[data-answer="Savu"]').getAttribute("aria-label")) },
    ],
  },
  {
    id: "button-mistap", frame: "live-door", title: "The game button by mistake", why: "Reaching for Score it, the thumb hits the button next to it.",
    steps: [
      { you: "Tap the game button", expect: "Make a game opens", do: (p) => p.locator("[data-game-btn]").click(), check: sheetOpen },
      { you: "Phone Back", expect: "It closes; the live view as it was; nothing made", do: (p) => p.goBack(), check: async (p) => !(await sheetOpen(p)) && (await card(p).count()) === 0 },
      { you: "Tap the game button, then outside the sheet", expect: "Closed again, nothing made", do: async (p) => { await p.locator("[data-game-btn]").click(); await p.waitForTimeout(150); await p.mouse.click(195, 40); }, check: async (p) => !(await sheetOpen(p)) && (await card(p).count()) === 0 },
      { you: "Tap it, then Escape", expect: "Closed, nothing made", do: async (p) => { await p.locator("[data-game-btn]").click(); await p.waitForTimeout(150); await p.keyboard.press("Escape"); }, check: async (p) => !(await sheetOpen(p)) },
    ],
  },
  {
    id: "back-partway", frame: "live-door", title: "Back part-way through the setup", why: "Into a setup, change the time, then think better of it.",
    steps: [
      { you: "Game button › Who wins Reward?", expect: "The setup", do: async (p) => { await p.locator("[data-game-btn]").click(); await p.waitForTimeout(150); await p.locator('[data-square="reward"]').click(); }, check: async (p) => (await p.locator("[data-start]").count()) === 1 },
      { you: "Tap 5 min", expect: "5 min chosen; the line says 27:04", do: (p) => p.locator('[data-span="5"]').click(), check: async (p) => /27:04/.test(await says(p)) },
      { you: "Phone Back", expect: "The squares again, the sheet still open", do: (p) => p.goBack(), check: async (p) => (await sheetOpen(p)) && (await p.locator(".square").count()) > 0 },
      { you: "Tap Who wins Reward? again", expect: "My 5 min kept", do: (p) => p.locator('[data-square="reward"]').click(), check: async (p) => (await p.locator('[data-span="5"][aria-checked="true"]').count()) === 1 },
      { you: "The sheet's ‹, then the phone's Back", expect: "The squares, then the live view; nothing made", do: async (p) => { await p.locator("[data-back]").click(); await p.waitForTimeout(150); await p.goBack(); }, check: async (p) => !(await sheetOpen(p)) && (await card(p).count()) === 0 },
    ],
  },
  {
    id: "undo", frame: "setup-picked", title: "A change of mind after Start", why: "Made it, then realised Riley already asked in the chat.",
    steps: [
      { you: "Tap Start it", expect: "The card, and Made · Undo", do: (p) => p.locator("[data-start]").click(), check: async (p) => (await card(p).count()) === 1 },
      { you: "Tap Undo", expect: "The card goes; it says nobody was told", do: (p) => p.locator("[data-undo]").click(), check: async (p) => (await card(p).count()) === 0 && /nobody was told/.test(await toastSays(p)) },
    ],
  },
  {
    id: "end-call", frame: "card-picked", title: "Ending a call after the Undo has gone", why: "Ten seconds passed; three have answered.",
    steps: [
      { you: "Tap ⋯ on the card", expect: "It asks: End it? 3 have answered, Keep it / End it", do: (p) => p.locator("[data-call-more]").click(), check: async (p) => /End it\?/.test(await says(p)) },
      { you: "Tap Keep it", expect: "The card as it was, my call still Savu", do: (p) => p.locator("[data-keep]").click(), check: async (p) => (await picked(p).count()) === 1 },
    ],
  },
  {
    id: "too-late", frame: "setup-moved", title: "Too late: Reward was scored at my point", why: "The sheet sat open while the challenge played.",
    steps: [
      { you: "Read the setup", expect: "It says Reward's been scored and asks about Immunity instead; Reward can't be chosen", do: async () => {}, check: async (p) => /Immunity instead/.test(await says(p)) && /Who wins Immunity\?/i.test(await p.locator(".sh-hd h2").textContent()) },
    ],
  },
  {
    id: "offline", frame: "setup-failed", title: "No connection", why: "The phone dropped off the wifi.",
    steps: [
      { you: "Read the setup", expect: "Didn't start. Try again., my Savu still picked", do: async () => {}, check: async (p) => /Didn't start/.test(await says(p)) && (await p.locator('[role=dialog] [aria-checked="true"]').count()) >= 1 },
      { you: "Tap Try again", expect: "It starts: the card", do: (p) => p.locator("[data-start]").click(), check: async (p) => (await card(p).count()) === 1 },
    ],
  },
  {
    id: "push", frame: "card-push", title: "Andrew, from the push", why: "At his desk; one tap and gone.",
    steps: [
      { you: "Read the page", expect: "Conor's call, the ring, the three tribes; nobody's answers", do: async () => {}, check: async (p) => /Conor's/.test(await says(p)) && (await p.locator(".tile .who .av").count()) === 0 },
      { you: "Tap Toka", expect: "Toka is mine; 4 in", do: (p) => p.locator('[data-answer="Toka"]').click(), check: async (p) => (await picked(p).count()) === 1 && /4 in/.test(await says(p)) },
    ],
  },
  {
    id: "covered", frame: "card-covered", title: "Joanna reaches the result at her point", why: "Behind, she must never see it before she chooses to.",
    steps: [
      { you: "Look at the card", expect: "Decided · tap to see; no tribe named anywhere on the card's answers", do: async () => {}, check: async (p) => /Decided · tap to see/.test(await says(p)) && !/Savu won/.test(await says(p)) },
      { you: "Tap it", expect: "Savu won · You called it, +1, no Draft mark (decided the moment it was scored)", do: (p) => p.locator("[data-uncover]").click(), check: async (p) => /You called it, \+1/.test(await says(p)) && !/DRAFT/i.test(await card(p).textContent()) },
    ],
  },
  {
    id: "nobody-scored", frame: "card-waiting", title: "Nobody scored it", why: "The challenge is over on Riley's screen; nobody opened Score it.",
    steps: [
      { you: "Read the card", expect: "What happened? with the tribes live again", do: async () => {}, check: async (p) => /What happened\?/.test(await says(p)) },
      { you: "Tap Savu", expect: "Savu won Reward · Undo, the card decided at once", do: (p) => p.locator('[data-answer="Savu"]').click(), check: async (p) => /Savu won Reward/.test(await toastSays(p)) && /Savu won/.test(await says(p)) },
      { you: "Tap Undo (a mis-tap on what happened)", expect: "What happened? again, nothing scored", do: (p) => p.locator("[data-undo]").click(), check: async (p) => /What happened\?/.test(await says(p)) },
    ],
  },
  {
    id: "which", frame: "card-which", title: "Your own question, two answers", why: "Riley said Yes, I said No.",
    steps: [
      { you: "Read the card", expect: "Which is right? Riley said Yes, you said No, with both choices", do: async () => {}, check: async (p) => /Which is right\?/.test(await says(p)) },
      { you: "Tap Riley's right", expect: "Yes counts; it says I changed it", do: (p) => p.locator('[data-which="Yes"]').click(), check: async (p) => /Yes won/.test(await says(p)) },
    ],
  },
  {
    id: "behind", frame: "tonight-behind", title: "Joanna, the next day, phone in hand before she starts", why: "She never opens the live view.",
    steps: [
      { you: "Look at Tonight", expect: "2 calls from the couch's night, under Start watching", do: async () => {}, check: async (p) => /2 calls from the couch's night/.test(await says(p)) },
      { you: "Tap it", expect: "Both cards, open until I start, nobody's answers shown", do: (p) => p.locator("[data-open-calls]").click(), check: async (p) => (await p.locator("[data-call]").count()) === 2 },
      { you: "Tap Savu on the first", expect: "Savu is mine", do: (p) => p.locator('[data-call="0"] [data-answer="Savu"]').click(), check: async (p) => (await p.locator('[data-call="0"] [aria-checked="true"]').count()) === 1 },
      { you: "Phone Back", expect: "Tonight", do: (p) => p.goBack(), check: async (p) => /Start watching/i.test(await says(p)) },
    ],
  },
  {
    id: "solo", frame: "solo-setup", title: "Riley alone with The Traitors", why: "No couch: someone to beat.",
    steps: [
      { you: "Read the setup", expect: "Who's murdered tonight?, the cast's faces, Computer players 2", do: async () => {}, check: async (p) => /Computer players/i.test(await says(p)) && /Who's murdered/i.test(await says(p)) },
      { you: "Tap Kim, then Start it", expect: "The card, Kim mine, the computer players in", do: async (p) => { await p.locator('[role=dialog] [data-answer="Kim"]').click(); await p.waitForTimeout(100); await p.locator("[data-start]").click(); }, check: async (p) => (await picked(p).count()) === 1 && /computer players/i.test(await toastSays(p)) },
    ],
  },
  {
    id: "doors", frame: "tonight", title: "The other doors", why: "Andrew looks at Tonight first; Conor at the Games tab.",
    steps: [
      { you: "Tap Make a game on Episode 6", expect: "The same sheet", do: (p) => p.locator("[data-make-tonight]").click(), check: async (p) => /Make a game/i.test(await p.locator(".sh-hd h2").textContent()) },
      { you: "Phone Back", expect: "Tonight, nothing made", do: (p) => p.goBack(), check: async (p) => !(await sheetOpen(p)) },
    ],
  },
  // Round 2 (2026-12-02, the user's answers): decided at once and corrected later, optional computer players, the stage, carry-over.
  {
    id: "corrected", frame: "card-corrected", title: "Research corrects a call the next morning", why: "Savu was scored live; research says Toka.",
    steps: [
      { you: "Open it from the notice", expect: "Toka, not Savu · research changed it; my +1 gone; no alarm", do: async () => {}, check: async (p) => /Toka, not Savu/.test(await says(p)) && /your \+1 went/.test(await says(p)) },
    ],
  },
  {
    id: "bots", frame: "setup-call", title: "Computer players, only if I want them", why: "Two of the couch are out tonight; Conor adds a couple of bots.",
    steps: [
      { you: "Look for computer players", expect: "An optional row, off: nothing added unless I tap it", do: async () => {}, check: async (p) => /Add computer players/.test(await says(p)) },
      { you: "Tap Add computer players", expect: "A stepper at 2; the line says Everyone and 2 computer players", do: (p) => p.locator("[data-addbots]").click(), check: async (p) => /Everyone and 2 computer players/.test(await says(p)) },
      { you: "Tap minus twice", expect: "0: just the couch", do: async (p) => { await p.locator('[data-bots="-1"]').click(); await p.locator('[data-bots="-1"]').click(); }, check: async (p) => /Everyone and 0 computer players|Everyone calls/.test(await says(p)) },
    ],
  },
  {
    id: "stage", frame: "menu-merged", title: "After the merge, the menu changes by itself", why: "Episode 9: no tribes; Immunity has one winner.",
    steps: [
      { you: "Read For now", expect: "Who wins Immunity? drawn as faces, not tribes; no Reward square", do: async () => {}, check: async (p) => /Who wins Immunity\?/.test(await p.locator(".square").first().textContent()) && !/Reward/.test(await p.locator(".squares").textContent()) },
      { you: "Tap it", expect: "Its answers are the castaways' faces", do: (p) => p.locator('[data-square="immunityInd"]').click(), check: async (p) => (await p.locator("[role=dialog] .face-tile img").count()) >= 7 },
    ],
  },
  {
    id: "anchored", frame: "solo-setup", title: "The Traitors at 31:10: a murder already happened tonight", why: "Riley asks who's murdered; she means the next one.",
    steps: [
      { you: "Read the setup", expect: "Who's murdered next?, saying it's the one after 31:10, not tonight's first, and that research is asked about that one", do: async () => {}, check: async (p) => /murdered next\?/i.test(await says(p)) && /not tonight's first/.test(await says(p)) },
    ],
  },
  {
    id: "open-at-end", frame: "traitors-open", title: "The episode ends with the call still open", why: "A cliffhanger: nobody can score it.",
    steps: [
      { you: "Read the card", expect: "No carry offer yet: it says Score it, or tomorrow's results fill it in; the anchor line too", do: async () => {}, check: async (p) => /tomorrow's results/.test(await card(p).textContent()) && !/Carry it/.test(await says(p)) && /not tonight's first/.test(await says(p)) },
    ],
  },
  {
    id: "carry", frame: "card-carry", title: "Next morning: research says the murder wasn't shown", why: "Only then is carrying offered.",
    steps: [
      { you: "Read the card", expect: "Not shown in Episode 4: Let it go / Carry it to Ep 5; my Kim still on it", do: async () => {}, check: async (p) => /Not shown in Episode 4/.test(await says(p)) && (await picked(p).count()) === 1 },
      { you: "Tap Carry it to Ep 5", expect: "Carried, the couch told, Undo", do: (p) => p.locator("[data-carry]").click(), check: async (p) => /Carried to Episode 5/.test(await says(p)) && /Undo/.test(await toastSays(p)) },
      { you: "Tap Undo", expect: "Back to the choice", do: (p) => p.locator("[data-undo]").click(), check: async (p) => /Not shown in Episode 4/.test(await says(p)) },
      { you: "Tap Let it go", expect: "It ends, no points either way", do: (p) => p.locator("[data-letgo]").click(), check: async (p) => (await card(p).count()) === 0 && /no points/.test(await toastSays(p)) },
    ],
  },
  {
    id: "carried", frame: "carried", title: "Next day: the carried game in the Games tab", why: "Riley looks before Episode 5.",
    steps: [
      { you: "Read For Ep 5", expect: "Who's murdered next? carried from Ep 4, my call Kim, changeable until Ep 5 starts", do: async () => {}, check: async (p) => /Carried from Ep 4/.test(await says(p)) && /change it until Ep 5 starts/.test(await says(p)) },
    ],
  },
  // Round 3 (2026-12-02, the user: "score it should have shortcuts for ongoing calls ... the card could show a hint").
  {
    id: "score-shortcut", frame: "score-badge", title: "The reward's over: score my call from Score it", why: "Conor watched Savu win; Score it is where he goes.",
    steps: [
      { you: "Look at the card and Score it", expect: "The card says Score it when it happens, or tomorrow's results fill it in; Score it wears a 1", do: async () => {}, check: async (p) => /tomorrow's results/.test(await card(p).textContent()) && (await p.locator("[data-score] .badge").count()) === 1 },
      { you: "Tap Score it", expect: "What happened?, with Calls waiting first: Who wins Reward? and the three tribes", do: (p) => p.locator("[data-score]").click(), check: async (p) => /Calls waiting/.test(await p.locator("[role=dialog]").textContent()) && (await p.locator("[data-shortcut]").count()) === 3 },
      { you: "Phone Back (changed my mind)", expect: "Score it closes, nothing scored, the badge still there", do: (p) => p.goBack(), check: async (p) => !(await sheetOpen(p)) && (await p.locator("[data-score] .badge").count()) === 1 },
      { you: "Score it › Savu", expect: "It closes; Savu won · your call's decided · Undo; the card says You called it, +1; no badge", do: async (p) => { await p.locator("[data-score]").click(); await p.waitForTimeout(150); await p.locator('[data-shortcut="Savu"]').click(); }, check: async (p) => /your call's decided/.test(await toastSays(p)) && /You called it, \+1/.test(await says(p)) && (await p.locator("[data-score] .badge").count()) === 0 },
      { you: "Tap Undo (I tapped the wrong tribe)", expect: "Waiting again, the badge back", do: (p) => p.locator("[data-undo]").click(), check: async (p) => (await p.locator("[data-score] .badge").count()) === 1 && /tomorrow's results/.test(await says(p)) },
    ],
  },
];
