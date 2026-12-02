// Today's show games, the doors behind the first view (round 17 of docs/WALKTHROUGH.md, with show-games-today.js): the point values a
// game scores by, its waiver schedule, the show's rules; then the same games as a friend who's behind and missing moves, and as
// people who only watch (walk-watchers.js). Every expectation was written before the walk was first played.
//
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/show-games-doors.js --base=<server> --var=season:<id>
//        --var=lineup:<league> --var=pool:<league> [--var=show:Survivor]
//        --only=points-table,waiver-schedule,how-show-works          as the person who runs and plays them (--lend=<username> on a copy)
//        --only=behind-glance,behind-pool                            as a friend a week behind who forgets (--lend=<their username>)
//        --only=watch-couch                                          --user=zt_watch_couch --pass=zt-pass-12345
//        --only=watch-solo                                           --user=zt_watch_solo --pass=zt-pass-12345
const text = (p) => p.evaluate(() => {
  const d = [...document.querySelectorAll('[role="dialog"]')].filter((x) => x.getBoundingClientRect().height > 40).pop();
  return ((d || document.body).innerText || "").replace(/\s+/g, " ");
});
const tapText = async (p, re) => {
  const el = p.getByText(re).filter({ visible: true }).first();
  await el.scrollIntoViewIfNeeded({ timeout: 4000 });
  await el.click({ timeout: 6000 });
};
const back = (p) => p.goBack({ waitUntil: "commit", timeout: 8000 }).catch(() => {});

module.exports = (ctx) => {
  const v = ctx.vars;
  const S = v.season;
  const show = v.show || "Survivor";
  const game = (id) => `/show/${S}/game/${id}`;
  return [
    {
      id: "points-table",
      title: "The points each moment is worth, from the game's page",
      why: "Conor: 'how many points does an immunity win get me?' The page lists categories; he follows its rules door.",
      path: game(v.lineup), couch: v["couch-lineup"],
      steps: [
        { you: "Tap the rules door under How it plays", expect: "Every rule, the points table among them: each moment with its points", do: (p) => tapText(p, /^All \d+ rules$/), wait: 2500, full: true, check: async (p) => /immunity[^.]{0,60}[+−-]?\d/i.test(await text(p)) },
        { you: "Look for the points table further down", expect: "Moments grouped (challenges, tribal council...) with + and − values", do: (p) => p.mouse.wheel(0, 1600), wait: 800, full: true },
        { you: "Phone Back", expect: "The game's page, where I was", do: back, wait: 1500 },
      ],
    },
    {
      id: "waiver-schedule",
      title: "When do waivers run, and how many swaps do I get?",
      why: "A castaway of his went home. He wants this window's deadline and the next windows, in plain words.",
      path: game(v.lineup), couch: v["couch-lineup"],
      steps: [
        { you: "Tap the swaps line under my place", expect: "Waivers: this window's deadline, swaps left, and when the next one opens", do: (p) => tapText(p, /swaps open|swap up to|waiver/i), wait: 2500, full: true },
        { you: "Tap how waivers work here", expect: "The schedule (every 3 episodes, from which episode), who picks first, how a claim wins", do: (p) => tapText(p, /how waivers work/i), wait: 2000, full: true, check: async (p) => /every|after (episode|ep)/i.test(await text(p)) },
        { you: "Phone Back, twice", expect: "The game's page", do: async (p) => (await back(p), await p.waitForTimeout(700), await back(p)), wait: 1500 },
      ],
    },
    {
      id: "how-show-works",
      title: "How does the show work?",
      why: "The rulebook: where the season's shape and its moments are explained. He looks on the show's Games tab.",
      path: `/show/${S}/games`,
      steps: [
        { you: `Scroll to the bottom for How ${show} works`, expect: `A door: How ${show} works`, do: (p) => p.mouse.wheel(0, 3000), wait: 800, check: async (p) => new RegExp(`how ${show} works`, "i").test(await text(p)) },
        { you: "Tap it", expect: "The season's shape (tribes, merge, jury), its moments and how results come in", do: (p) => tapText(p, new RegExp(`how ${show} works`, "i")), wait: 2500, full: true },
        { you: "Phone Back", expect: "The Games tab", do: back, wait: 1500 },
      ],
    },
    {
      id: "behind-glance",
      title: "A week behind, the day before the next episode",
      why: "A friend who forgets: watched Episode 10 but never told the app, and hasn't made a pool pick in weeks. She opens the app.",
      path: "/home",
      steps: [
        { you: "Open the app", expect: "What's due (my lineup, my pick), asked plainly; nothing of Episode 10 before I say I've seen it", do: async () => {}, full: true },
        { you: "Tap the show", expect: "Did I watch Episode 10? Then what's due for Episode 11", do: (p) => p.locator(`a[href*="/show/${S}"]`).filter({ visible: true }).first().click({ timeout: 8000 }), wait: 4000, full: true },
        { you: "Tap Games", expect: "My three games with my place and what I owe each", do: (p) => p.goto(`${ctx.base}/show/${S}/games`, { waitUntil: "load" }), wait: 4000, full: true },
      ],
    },
    {
      id: "behind-pool",
      title: "The pool she keeps missing",
      why: "Six picks missed. Does the pool say so, and make the next pick one tap?",
      path: game(v.pool), couch: v["couch-pool"],
      steps: [{ you: "Open the pool", expect: "My pick for the next episode, due, in one tap; how many I've missed; where I stand", do: async () => {}, full: true }],
    },
    {
      id: "watch-couch",
      title: "On the couch, playing nothing",
      why: "Someone on the couch who watches the show but plays none of the games. They still want to see who's winning.",
      path: "/home",
      steps: [
        { you: "Open the app", expect: "The show, and the couch's games with who leads", do: async () => {}, full: true },
        { you: "Tap the show", expect: "The show's Tonight: the episode, the couch, and how the couch's games stand", do: (p) => p.locator(`a[href*="/show/${S}"]`).filter({ visible: true }).first().click({ timeout: 8000 }), wait: 4000, full: true },
        { you: "Tap Games", expect: "The couch's games, each with who leads; a way to join one", do: (p) => p.goto(`${ctx.base}/show/${S}/games`, { waitUntil: "load" }), wait: 4000, full: true },
        { you: "Tap a game the couch plays", expect: "Its standings and the season, as the players see it (nothing of mine)", do: (p) => p.locator(`[data-game-open], a[href*="/game/"]`).filter({ visible: true }).first().click({ timeout: 8000 }), wait: 4000, full: true },
      ],
    },
    {
      id: "watch-solo",
      title: "Following the show, no couch",
      why: "Found the show, nobody to play with yet. What does a game look like here?",
      path: "/home",
      steps: [
        { you: "Open the app", expect: "The show; a way to start or join a game", do: async () => {}, full: true },
        { you: "Tap the show", expect: "The show's Tonight: the episode and its moments", do: (p) => p.locator(`a[href*="/show/${S}"]`).filter({ visible: true }).first().click({ timeout: 8000 }), wait: 4000, full: true },
        { you: "Tap Games", expect: "No games here: an example of one, and Start a game", do: (p) => p.goto(`${ctx.base}/show/${S}/games`, { waitUntil: "load" }), wait: 4000, full: true },
      ],
    },
  ];
};
