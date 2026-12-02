// The show-games redesign's paths (docs/design-round/show-games-journey.md, "Paths a person takes"), walked on its mock:
//   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/show-games/index.html --walk=scripts/dev-test/walks/show-games.js
// Each expectation is written before the step is played. When the design is built, these become walkthrough.js scenarios on the app
// (walk-app.js's walks/show-games-today.js and show-games-doors.js already walk today's).
const says = (p) => p.locator("#app").innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const sheetSays = (p) => p.locator('[role="dialog"]').last().innerText().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
const inView = async (p, sel) => {
  const b = await p.locator(sel).first().boundingBox();
  return !!b && b.y >= 0 && b.y + b.height <= 844;
};
const back = (p) => p.goBack();

module.exports = [
  {
    id: "glance", frame: "A-games", title: "Where am I in each game? (The Race)", why: "Conor, the night before Ep 11: one look at his three games.",
    steps: [
      { you: "Look at the first game", expect: "My place, the gap to the one above, everyone's face on one line", do: async () => {}, check: async (p) => (await inView(p, ".a-card")) && /4\.5 pts to catch riley/.test(await says(p)) },
      { you: "Look for what's due", expect: "Each game says it: lineup set, pick set, 2 finale picks", do: async () => {}, check: async (p) => /Lineup set/.test(await says(p)) && /Pick set/.test(await says(p)) && /2 finale picks/.test(await says(p)) },
      { you: "Tap Weekly Start/Bench", expect: "Its page: the field first, my gap, then my lineup", do: (p) => p.locator('[data-open="lineup"]').first().click(), check: async (p) => (await inView(p, ".ladder")) && /4\.5 pts to catch/.test(await says(p)) },
      { you: "Phone Back", expect: "The Games tab", do: back, check: async (p) => (await p.locator(".a-card").count()) === 3 },
    ],
  },
  {
    id: "mistap", frame: "A-games", title: "The wrong card, then the right one", why: "Joanna taps the pool when she meant the lineup.",
    steps: [
      { you: "Tap Avoid Elimination Streak by mistake", expect: "The pool's page (nothing changed, nothing to undo)", do: (p) => p.locator('[data-open="pool"]').first().click(), check: async (p) => /best streak/.test(await says(p)) },
      { you: "Phone Back", expect: "The Games tab", do: back, check: async (p) => (await p.locator(".a-card").count()) === 3 },
      { you: "Tap Weekly Start/Bench", expect: "Its page", do: (p) => p.locator('[data-open="lineup"]').first().click(), check: async (p) => /WEEKLY START\/BENCH/i.test(await says(p)) },
    ],
  },
  {
    id: "why", frame: "A-lineup", title: "What's an immunity win worth?", why: "Conor, from the game's page: the points table, one tap.",
    steps: [
      { you: "Look for how it scores", expect: "The moments that score most here, with their points, on the page", do: (p) => p.locator(".ticket").scrollIntoViewIfNeeded(), check: async (p) => /\+6.{0,30}immunity/i.test(await says(p)) },
      { you: "Tap the ticket", expect: "Every moment with its points, grouped", do: (p) => p.locator(".ticket").click(), check: async (p) => /Won individual immunity \+6/.test(await sheetSays(p)) && /Voted out −3/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The game's page", do: back, check: async (p) => (await p.locator('[role="dialog"]').count()) === 0 },
    ],
  },
  {
    id: "rival", frame: "A-lineup", title: "Me beside the friend I'm chasing", why: "The fun of it: his team and points beside mine.",
    steps: [
      { you: "Tap riley in the field", expect: "Both of us: totals, each episode's points side by side, both teams", do: (p) => p.locator(".rung", { hasText: "riley" }).click(), check: async (p) => /You and riley/i.test(await sheetSays(p)) && /won 4 of 9/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The field again", do: back, check: async (p) => (await p.locator('[role="dialog"]').count()) === 0 && (await p.locator(".ladder").count()) === 1 },
    ],
  },
  {
    id: "waivers", frame: "A-lineup", title: "When can I swap Carter?", why: "His castaway went home. When's the window, how many swaps?",
    steps: [
      { you: "Scroll to Waivers", expect: "This window (until Tue 8 PM, 5 swaps) and the schedule (after every 3rd episode)", do: (p) => p.locator(".timeline").scrollIntoViewIfNeeded(), check: async (p) => /until Tue 8:00 PM/.test(await says(p)) && /every 3rd episode/.test(await says(p)) },
      { you: "Tap it", expect: "Waivers: the schedule, losing someone, swapping, two of you wanting one", do: (p) => p.locator(".timeline").click(), check: async (p) => /Down to 2 still in/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The game's page", do: back, check: async (p) => (await p.locator('[role="dialog"]').count()) === 0 },
    ],
  },
  {
    id: "watcher", frame: "A-watch", title: "On the couch, playing nothing", why: "Watches with the couch; wants to see who's winning, maybe join next week.",
    steps: [
      { you: "Look at the couch's games", expect: "Who leads each, everyone on the line, nobody marked as me", do: async () => {}, check: async (p) => /jordan leads by 9 pts/.test(await says(p)) && (await p.locator(".face.you").count()) === 0 },
      { you: "Tap Weekly Start/Bench", expect: "Its page as the players see it, Join from Ep 12 instead of a move", do: (p) => p.locator('[data-open="lineup"]').first().click(), check: async (p) => /Join from Ep 12/.test(await says(p)) && (await p.locator(".face.you").count()) === 0 },
      { you: "Phone Back", expect: "The couch's games", do: back, check: async (p) => /The couch's games/i.test(await says(p)) },
    ],
  },
  {
    id: "league", frame: "B-games", title: "The League: the same path", why: "The fantasy-app direction: cards, then a league home.",
    steps: [
      { you: "Look at the first card", expect: "3rd of 3, 13.5 back, the top three", do: async () => {}, check: async (p) => /13\.5 back/.test(await says(p)) },
      { you: "Tap it", expect: "You and the leader side by side, then the standings", do: (p) => p.locator('[data-open="lineup"]').first().click(), check: async (p) => /BEHIND BY/i.test(await says(p)) && /13\.5/.test(await says(p)) },
      { you: "Tap riley's row", expect: "Him beside me", do: (p) => p.locator('tr[data-person]', { hasText: "riley" }).click(), check: async (p) => /You and riley/i.test(await sheetSays(p)) },
      { you: "Phone Back twice", expect: "The Games tab", do: async (p) => (await back(p), await back(p)), check: async (p) => (await p.locator(".b-card").count()) === 3 },
    ],
  },
  {
    id: "crowd", frame: "kinds", title: "Eight players on one line", why: "A bigger couch: does the line still read?",
    steps: [
      { you: "Look at the Challenge's 8-player game", expect: "Every face apart, mine marked, the gap to the one above", do: async () => {}, check: async (p) => {
        const boxes = await p.locator(".a-card", { hasText: "Challenge 41" }).locator(".mark .face").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right]));
        boxes.sort((a, b) => a[0] - b[0]);
        return boxes.length === 8 && boxes.every((b, i) => i === 0 || b[0] >= boxes[i - 1][1] - 1) && /1 pt to catch/.test(await says(p));
      } },
    ],
  },
];
