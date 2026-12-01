// Today's show games, walked as the couch walks them (docs/design-round/show-games-journey.md, round 17 of docs/WALKTHROUGH.md):
// how each game reads at a glance and on its own page, how it scores, when waivers run, where the rules are, and how you compare
// with everyone else; then as someone who only watches. Every expectation was written before the walk was first played.
//
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/show-games-today.js --base=<server> [--lend=<username>
//        --db=restore_<name>] --var=season:<season id> --var=lineup:<league> --var=pool:<league> --var=draft:<league>
//        [--var=show:<the show's name, as the hub says it>] [--only=glance,scoring,...]
// Any show's games: pass the season and up to three games by kind (a lineup scored by moments, a pool, a draft); a kind not passed
// skips its scenarios. Reusable on a restored copy of production (a seat lent) or a test world (playtest replays, fixtures).
const text = (p) => p.evaluate(() => {
  const d = [...document.querySelectorAll('[role="dialog"]')].filter((x) => x.getBoundingClientRect().height > 40).pop();
  return ((d || document.querySelector("main") || document.body).innerText || "").replace(/\s+/g, " ");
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
  const show = new RegExp(v.show || "Survivor", "i");
  const game = (id) => `/show/${S}/game/${id}`;
  const out = [];
  out.push({
    id: "glance",
    title: "The night before the next episode: how am I doing in each game?",
    why: "Conor tinkers. He plays three games on the show and wants to know where he stands in each, and what's due, without digging.",
    path: "/home",
    steps: [
      { you: "Open the app", expect: "My couch and the show; each of my games with my place and who leads", do: async () => {}, full: true },
      { you: "Tap the show", expect: "The show's Tonight: the next episode and when, what's due in each game, where I stand", do: (p) => p.locator(`a[href*="/show/${S}"]`).filter({ visible: true }).first().click({ timeout: 8000 }), wait: 4000, full: true },
      { you: "Tap Games", expect: "My games, each a card with my place, the others' and the gap (1st of 3, +4)", do: (p) => p.goto(`${ctx.base}/show/${S}/games`, { waitUntil: "load" }), wait: 3000, full: true },
    ],
  });
  if (v.lineup)
    out.push(
      {
        id: "lineup-page",
        title: "Into the lineup game: the standings and my lineup",
        why: "From the Games tab, the game he plays by points: is he winning, and is his lineup set for the next episode?",
        path: `/show/${S}/games`,
        couch: v["couch-lineup"],
        steps: [
          { you: "Tap the lineup game's card", expect: "Its page: everyone's points and the gap first, then my lineup for the next episode", do: (p) => p.locator(`[data-game-open="${v.lineup}"]`).filter({ visible: true }).first().click({ timeout: 8000 }), wait: 4000, full: true },
        ],
      },
      {
        id: "scoring",
        title: "What is an immunity win worth?",
        why: "Nobody in the couch knows the points a moment is worth. He looks on the game's page first.",
        path: game(v.lineup), couch: v["couch-lineup"],
        steps: [
          { you: "Look at the page for how it scores", expect: "A 'How it scores' or 'Scoring' I can see, or one tap away", do: async () => {}, check: async (p) => /scor|points/i.test(await text(p)) },
          { you: "Tap how it plays or scores", expect: "Each moment with its points: an individual immunity, voted out, finding an idol...", do: (p) => tapText(p, /how (it|this game) (plays|scores|works)|scoring|^rules$/i), wait: 2000, full: true, check: async (p) => /immunity[^.]{0,40}\d|\d[^.]{0,40}immunity/i.test(await text(p)) },
          { you: "Phone Back", expect: "The game's page as I left it", do: back, wait: 1500 },
        ],
      },
      {
        id: "waivers",
        title: "When can I swap someone?",
        why: "His castaway went home; he wants to know when the next waiver window is and how many swaps he has.",
        path: game(v.lineup), couch: v["couch-lineup"],
        steps: [
          { you: "Look for the next swap window", expect: "When the next window opens (after which episode, which day) and swaps left", do: async () => {}, check: async (p) => /waiver|swap/i.test(await text(p)) },
          { you: "Tap waivers or swaps", expect: "The waivers page: when it runs, my order, who's free, swaps left", do: (p) => tapText(p, /waiver|swap/i), wait: 2500, full: true },
          { you: "Phone Back", expect: "The game's page", do: back, wait: 1500 },
        ],
      },
      {
        id: "rival",
        title: "How does my friend's team compare with mine?",
        why: "The fun of it: he wants to see a friend's team and their points beside his.",
        path: game(v.lineup), couch: v["couch-lineup"],
        steps: [
          { you: "Tap a friend in the standings", expect: "Their team and points by episode, beside mine", do: (p) => p.locator("[data-player]:not([data-you]), [data-door-person]").nth(1).click({ timeout: 8000 }), wait: 2000, full: true },
          { you: "Phone Back", expect: "The game's page", do: back, wait: 1500 },
        ],
      },
    );
  if (v.pool)
    out.push({
      id: "pool-page",
      title: "The survival pool: who's still alive?",
      why: "A pick a week; he wants everyone's streak, who's out, and his pick for the next episode.",
      path: game(v.pool), couch: v["couch-pool"],
      steps: [{ you: "Open the pool's page", expect: "Everyone's streak and who's still alive; my pick for the next episode due", do: async () => {}, full: true }],
    });
  if (v.draft)
    out.push({
      id: "draft-page",
      title: "The draft: whose castaways are still in?",
      why: "Each of us drafted castaways; the one whose last lasts longest wins. Who's ahead?",
      path: game(v.draft), couch: v["couch-draft"],
      steps: [{ you: "Open the draft game's page", expect: "Each person's castaways, who's still in, places so far, and the predictions (final three, winner)", do: async () => {}, full: true }],
    });
  out.push({
    id: "rulebook",
    title: "How does this show work, and what counts?",
    why: "The rulebook: what the show's moments are and how the season runs, from the show's own page.",
    path: `/show/${S}/tonight`,
    steps: [
      { you: "Look for how the show works or its rules", expect: "A 'How it works' or 'Rules' on the show, a tap away", do: async () => {}, check: async (p) => /how .* works|rules|rulebook/i.test(await text(p)) },
      { you: "Tap it", expect: "The show's rules: the moments, the season's shape, how results come in", do: (p) => tapText(p, /how .{0,20}works|rulebook|^rules$/i), wait: 2500, full: true },
    ],
  });
  return out;
};
