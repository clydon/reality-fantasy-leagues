// The create-a-game journey's paths (docs/design-round/create-a-game-journey.md, "Paths a person takes"), walked on its mock:
//   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/create-a-game/index.html --walk=scripts/dev-test/walks/create-a-game.js
// Each expectation is written before the step is played. When the design is built, these become walkthrough.js scenarios on the app
// (walkthrough.js --world=create walks today's three doors: cr-ou-votes, cr-own-moment, cr-describe, cr-tinker, cr-live-*, cr-sport-*).
const says = (p) => p.locator("#app").textContent().then((t) => (t ?? "").replace(/\s+/g, " "));
const title = (p) => p.locator("#sheet h2").first().textContent().then((t) => (t ?? "").trim().toLowerCase(), () => "");
const sq = (p, id) => p.locator(`[data-sq="${id}"]`).first();
const inView = async (p, sel) => {
  const b = await p.locator(sel).first().boundingBox();
  return !!b && b.y >= 0 && b.y + b.height <= 844;
};
const line = (p) => p.locator("[data-line]").textContent();
const toast = (p) => p.locator("#toast").textContent();

module.exports = [
  {
    id: "conor-ou", frame: "a-menu", title: "Over/under: the next one voted out gets more than 5.5 votes", why: "Conor knows his question and number; today he couldn't set either.",
    steps: [
      { you: "Look for an over/under", expect: "A square with its line on it, in the first view", do: async () => {}, check: (p) => inView(p, '[data-sq="ou"]') },
      { you: "Tap Over/under", expect: "The question as a sentence I can change: votes against, the next one out, 5.5", do: (p) => sq(p, "ou").click(), check: async (p) => (await title(p)) === "over/under" && /Votes against the next one voted out: over or under 5\.5/.test(await p.locator("[data-sentence]").textContent()) },
      { you: "Tap the sentence's Votes against", expect: "What's counted opens in place, with Something else to type", do: (p) => p.locator('[data-sl="what"]').click(), check: async (p) => (await p.locator("[data-what]").count()) >= 4 && (await p.locator("[data-own-what]").count()) === 1 },
      { you: "Tap Idols played (a mis-tap)", expect: "The sentence and line change to idols; nothing else lost", do: (p) => p.locator('[data-what="idols"]').click(), check: async (p) => /Idols played by/.test(await p.locator("[data-sentence]").textContent()) },
      { you: "Change it back to Votes against", expect: "5.5 again, the last 5 Tribals drawn under the line", do: async (p) => { await p.locator('[data-row="what"]').click(); await p.locator('[data-what="votes"]').click(); }, check: async (p) => /5\.5/.test(await p.locator('[data-n="ou"]').textContent()) && /of 5 went over/.test(await says(p)) },
      { you: "Tap + twice, then − once", expect: "6.5, 7.5, then 6.5; the line over Start says 6.5", do: async (p) => { await p.locator('[data-up="ou"]').click(); await p.locator('[data-up="ou"]').click(); await p.locator('[data-down="ou"]').click(); }, check: async (p) => /over or under 6\.5/.test(await line(p)) },
      { you: "Read who settles it", expect: "Said before Start: research checks it", do: async () => {}, check: async (p) => /Research checks it/.test(await says(p)) },
      { you: "Phone Back", expect: "The squares, For now, the sheet still open", do: (p) => p.goBack(), check: async (p) => (await p.locator("[data-grid]").count()) === 1 },
      { you: "Over/under again", expect: "Its setup fresh from the square (a new start)", do: (p) => sq(p, "ou").click(), check: async (p) => (await title(p)) === "over/under" },
      { you: "START IT", expect: "Made, with Undo, at the top", do: (p) => p.locator("[data-start]").click(), check: async (p) => /Made/.test(await toast(p)) },
      { you: "Undo", expect: "Unmade; the setup as it was", do: (p) => p.locator("[data-undo]").click(), check: async (p) => !/Made/.test(await toast(p)) && (await title(p)) === "over/under" },
    ],
  },
  {
    id: "andrew-say", frame: "a-menu", title: "Just say it", why: "Andrew doesn't know the games: he types it like a text.",
    steps: [
      { you: "Look for a place to type it", expect: "Say the game you want, at the top", do: async () => {}, check: (p) => inView(p, "[data-say]") },
      { you: "Type it", expect: "Make it appears; the examples step aside", do: (p) => p.locator("[data-say]").pressSequentially("over under on votes against the next boot, 5.5", { delay: 5 }), check: async (p) => (await p.locator("[data-say-go]").count()) === 1 && (await p.locator("[data-try]").count()) === 0 },
      { you: "Make it", expect: "A short wait said plainly, then the over/under set from my words", do: async (p) => { await p.locator("[data-say-go]").click(); await p.waitForTimeout(1300); }, check: async (p) => (await title(p)) === "over/under" && /From your words/.test(await says(p)) },
      { you: "Phone Back", expect: "The squares", do: (p) => p.goBack(), check: async (p) => (await p.locator("[data-grid]").count()) === 1 },
    ],
  },
  {
    id: "joanna-own", frame: "a-menu", title: "Does someone cry? every week", why: "Joanna's own question, in her words.",
    steps: [
      { you: "Look for my own", expect: "A Your own square in the grid", do: async () => {}, check: async (p) => (await p.locator('[data-sq="own"]').count()) === 1 },
      { you: "Tap Your own", expect: "My question, how it's answered, who settles it", do: (p) => sq(p, "own").click(), check: async (p) => (await title(p)) === "your own question" && /Who settles it/i.test(await says(p)) },
      { you: "Tap Let the couch settle it instead", expect: "It says the couch settles it; I can switch back", do: (p) => p.locator("[data-settle-alt]").click(), check: async (p) => (await p.locator('[data-settle="couch"]').count()) === 1 && (await p.locator("[data-settle-alt]").count()) === 1 },
      { you: "Switch it back", expect: "Research again", do: (p) => p.locator("[data-settle-alt]").click(), check: async (p) => (await p.locator('[data-settle="research"]').count()) === 1 },
      { you: "Tap the Questions chip... no: phone Back first", expect: "The menu, For now", do: (p) => p.goBack(), check: async (p) => (await p.locator('[data-chip="now"].on').count()) === 1 },
      { you: "Tap Questions", expect: "Question games; Your own still the last square", do: (p) => p.locator('[data-chip="questions"]').click(), check: async (p) => (await p.locator("[data-sq]").last().getAttribute("data-sq")) === "own" },
    ],
  },
  {
    id: "add-mistap", frame: "a-ou", title: "Add a question, a mis-tap, Undo", why: "Today a kind's tap adds a duplicate silently.",
    steps: [
      { you: "Add another question", expect: "My own words first, then kinds drawn as answers", do: (p) => p.locator("[data-addq]").click(), check: async (p) => (await title(p)) === "add a question" && (await p.locator("[data-own-q]").count()) === 1 },
      { you: "Tap Who goes home (meant to scroll)", expect: "Added, said, with Undo", do: (p) => sq(p, "k-out").click(), check: async (p) => /Added: Who goes home/.test(await toast(p)) },
      { you: "Undo", expect: "Gone", do: (p) => p.locator("[data-undo]").click(), check: async (p) => !/Added/.test(await toast(p)) },
      { you: "Phone Back", expect: "The over/under, as it was", do: (p) => p.goBack(), check: async (p) => (await title(p)) === "over/under" },
    ],
  },
  {
    id: "conor-fantasy", frame: "a-fantasy", title: "A fantasy league with my own moment", why: "Conor tinkers: a confessional cry worth a point.",
    steps: [
      { you: "Look at the first view", expect: "Team size, who plays, how you get them, Scoring", do: async () => {}, check: (p) => inView(p, '[data-row="scoring"]') },
      { you: "Tap Scoring", expect: "The show's moments with points, and a field for mine", do: (p) => p.locator('[data-row="scoring"]').click(), check: async (p) => (await p.locator("[data-own-moment]").count()) === 1 },
      { you: "Add Cries on camera", expect: "Added with Undo; it says research checks it", do: async (p) => { await p.locator("[data-own-moment]").fill("Cries on camera"); await p.locator("[data-own-moment]").press("Enter"); }, check: async (p) => /Added: Cries on camera/.test(await toast(p)) && /research checks it/i.test(await says(p)) },
      { you: "Tap − on Castaways each twice (round 24c: teams fit the cast, 3 each for 13 still in and 4 of you)", expect: "1 each; Play each week follows down to 1", do: async (p) => { await p.locator('[data-down="each"]').click(); await p.locator('[data-down="each"]').click(); }, check: async (p) => /drafts 1 in turns; 1 play/.test(await line(p)) },
    ],
  },
  {
    id: "live-endurance", frame: "c-menu", title: "Live: the endurance challenge lasts over 45 minutes", why: "Conor on the sofa, the challenge just starting.",
    steps: [
      { you: "Tap Over/under", expect: "The show's counted lines, and Your own number last", do: (p) => p.locator('[data-chip="ou"]').click(), check: async (p) => (await p.locator("[data-sq]").last().getAttribute("data-sq")) === "ownou" },
      { you: "Tap Your own number", expect: "My words, Over/under chosen, a line and its unit", do: (p) => sq(p, "ownou").click(), check: async (p) => (await title(p)) === "your own question" && (await p.locator('[data-seg="lkind"].on').textContent()) === "Over/under" },
      { you: "+ once", expect: "50 minutes (steps of 5 for minutes)", do: (p) => p.locator('[data-up="live"]').click(), check: async (p) => /50/.test(await p.locator('[data-n="live"]').textContent()) },
      { you: "− once (changed my mind)", expect: "45 again", do: (p) => p.locator('[data-down="live"]').click(), check: async (p) => /45/.test(await p.locator('[data-n="live"]').textContent()) },
      { you: "Tap Over 45 minutes", expect: "My answer, marked", do: (p) => p.locator('[data-mine="1"]').click(), check: async (p) => /on/.test(await p.locator('[data-mine="1"]').getAttribute("class")) },
      { you: "Tap it again (a double tap)", expect: "Unmarked: the same tap undoes it", do: (p) => p.locator('[data-mine="1"]').click(), check: async (p) => !/on/.test(await p.locator('[data-mine="1"]').getAttribute("class")) },
      { you: "Over 45, START IT", expect: "The call card, my answer on it, Undo", do: async (p) => { await p.locator('[data-mine="1"]').click(); await p.locator("[data-start]").click(); }, check: async (p) => (await p.locator("[data-card]").count()) === 1 && /Made/.test(await toast(p)) },
      { you: "Undo", expect: "Back in the setup, as it was", do: (p) => p.locator("[data-undo]").click(), check: async (p) => (await title(p)) === "your own question" },
    ],
  },
  {
    id: "sport-player", frame: "b-menu", title: "Hurts over 250.5 passing yards", why: "Conor follows the Eagles.",
    steps: [
      { you: "Look for a player over/under", expect: "A square with his face and the line", do: async () => {}, check: (p) => inView(p, '[data-sq="player"]') },
      { you: "Tap it", expect: "The player, the stat, the line, his last 5 games", do: (p) => sq(p, "player").click(), check: async (p) => (await title(p)) === "player over/under" && /His last 5 games/i.test(await says(p)) },
      { you: "Tap + three times (by 5 yards)", expect: "265.5; only his 287 went over: 1 of 5", do: async (p) => { for (let i = 0; i < 3; i++) await p.locator('[data-up="pou"]').click(); }, check: async (p) => /265\.5/.test(await line(p)) && /1 of 5 went over/.test(await says(p)) },
      { you: "Tap the stat, Rushing yards", expect: "The line resets to his usual for that stat", do: async (p) => { await p.locator('[data-row="stat"]').click(); await p.locator('[data-stat="rush"]').click(); }, check: async (p) => /30\.5/.test(await line(p)) },
      { you: "Phone Back", expect: "The squares, This game", do: (p) => p.goBack(), check: async (p) => (await p.locator("[data-grid]").count()) === 1 },
      { you: "Tap Your own", expect: "My question; who settles what ESPN doesn't record", do: (p) => sq(p, "own").click(), check: async (p) => /ESPN doesn't record this/.test(await says(p)) },
    ],
  },
];

// Round 24b (2026-12-07): every part of a setup, walked on the same mock (create-a-game-parts.md). Expectations written before
// the steps were played.
const line24 = (p) => p.locator("[data-line]").textContent().then((t) => (t ?? "").replace(/\s+/g, " "));
module.exports.push(
  {
    id: "race-undo", frame: "d-fantasy", title: "Make it a race, then change my mind", why: "Conor doesn't know races exist until Make it shows one.",
    steps: [
      { you: "Look for ways to change the game", expect: "Make it…, drawn, under the four rows: four, then More ways (the user's call, round 24d)", do: async () => {}, check: async (p) => (await p.locator("[data-make]").count()) === 4 && (await p.locator("[data-more-ways]").count()) === 1 },
      { you: "Tap A race to 50", expect: "How you win, Race chosen, its target; Made it with Undo", do: (p) => p.locator("[data-make]", { hasText: "race" }).click(), check: async (p) => (await title(p)) === "how you win" && /first to 50/i.test(await line24(p)) && /Made it/.test(await toast(p)) },
      { you: "Tap 100", expect: "The line says 100, and roughly when it ends", do: (p) => p.locator('[data-cv="race.to"][data-v="100"]').click(), check: async (p) => /first to 100 points wins.*week 17/i.test(await line24(p)) },
      { you: "Undo (changed my mind)", expect: "Back on the league, Most points again", do: (p) => p.locator("[data-undo]").click(), check: async (p) => (await title(p)) === "fantasy league" && /most points at the end/i.test(await line24(p)) },
    ],
  },
  {
    id: "pool-lives", frame: "d-pool", title: "A survival pool with lives and a buyback", why: "Andrew's couch always has someone out by week 2.",
    steps: [
      { you: "Tap How you win", expect: "The drawn ways to win; Last one standing chosen", do: (p) => p.locator('[data-goto="d-win"]').click(), check: async (p) => /on/.test(await p.locator('[data-win="standing"]').getAttribute("class")) },
      { you: "+ on Lives", expect: "3 lives each", do: (p) => p.locator('[data-cup="standing.lives"]').click(), check: async (p) => /3 lives each/.test(await line24(p)) },
      { you: "− on Buy back in twice (once too many)", expect: "0, not below; No way back in", do: async (p) => { await p.locator('[data-cdown="standing.buyback"]').click(); await p.locator('[data-cdown="standing.buyback"]').click({ force: true }); }, check: async (p) => /No way back in/.test(await line24(p)) },
      { you: "Phone Back", expect: "The pool's setup, saying 3 lives", do: (p) => p.goBack(), check: async (p) => (await title(p)) === "survival pool" && /3 lives each/.test(await line24(p)) },
    ],
  },
  {
    id: "bank-balance", frame: "d-bank", title: "A betting pool: a bigger balance, a way to bet tried and taken back", why: "Riley wants the points to feel like money.",
    steps: [
      { you: "Tap 500", expect: "The big number says 500, said once", do: (p) => p.locator('[data-cv="bank.start"][data-v="500"]').click(), check: async (p) => /500/.test(await p.locator(".bankhero").textContent()) && (await p.getByText("Everyone starts with", { exact: true }).count()) === 0 },
      { you: "Tap Double or nothing", expect: "On, with Undo", do: (p) => p.locator('[data-tog="double"]').click(), check: async (p) => /On: Double or nothing/.test(await toast(p)) },
      { you: "Undo", expect: "Off again", do: (p) => p.locator("[data-undo]").click(), check: async (p) => (await p.locator('[data-tog="double"]').getAttribute("aria-pressed")) === "false" },
      { you: "At zero: You're out", expect: "The summary says it", do: (p) => p.locator('[data-cv="bank.out"][data-v="yes"]').click(), check: async (p) => /At zero you're out/.test(await line24(p)) },
    ],
  },
  {
    id: "traitors", frame: "d-traitors", title: "Two secret traitors, called Moles", why: "The couch loves The Traitors.",
    steps: [
      { you: "+ on How many Traitors (it opens on 2)", expect: "Three masked faces; 3 of you", do: (p) => p.locator('[data-cup="traitors.count"]').click(), check: async (p) => (await p.locator(".mask").count()) === 3 },
      { you: "Name them Mole", expect: "The summary says 3 secret Moles", do: async (p) => { await p.locator('[data-ctext="traitors.name"]').fill("Mole"); await p.locator('[data-ctext="traitors.name"]').press("Enter"); await p.locator("h2").click(); }, check: async (p) => /3 secret Moles/.test(await line24(p)) },
      { you: "Turn off Traitors know each other", expect: "The summary drops it", do: (p) => p.locator('[data-csw="traitors.mates"]').click(), check: async (p) => !/know each other/.test(await line24(p)) },
    ],
  },
  {
    id: "worth-dashed", frame: "d-win", title: "Most worth, which needs buying and selling", why: "A dashed choice says why, and a tap fixes it.",
    steps: [
      { you: "Look at Most worth", expect: "Dashed, saying it needs Buy and sell", do: async () => {}, check: async (p) => /Needs Buy and sell/.test(await p.locator('[data-win="worth"]').textContent()) },
      { you: "Tap it", expect: "Chosen; Buy and sell turned on with it", do: (p) => p.locator('[data-win="worth"]').click(), check: async (p) => /on/.test(await p.locator('[data-win="worth"]').getAttribute("class")) && !/Needs/.test(await p.locator('[data-win="worth"]').textContent()) },
    ],
  },
  {
    id: "stages", frame: "d-stages", title: "Two halves; a shape the show can't do", why: "Joanna taps around the season's shapes.",
    steps: [
      { you: "Tap A side game while a pair lasts", expect: "Nothing: it says Survivor 51 doesn't form pairs", do: (p) => p.locator('[data-stage="sidegame"]').click({ force: true }), check: async (p) => /A new draft at a stage/.test(await line24(p)) },
      { you: "Tap Two halves", expect: "The strip splits at the merge: First half, Second half", do: (p) => p.locator('[data-stage="halves"]').click(), check: async (p) => /First half/.test(await p.locator(".stripnames").textContent()) },
    ],
  },
  {
    id: "sports-stats", frame: "e-stats", title: "PPR, and a passing TD worth 5", why: "Conor's football league scores the way his work league does.",
    steps: [
      { you: "Tap PPR", expect: "Reception 1; the summary says PPR", do: (p) => p.locator('[data-ppr="full"]').click(), check: async (p) => (await p.locator("[data-rec]").textContent()) === "1" && /PPR scoring/.test(await line24(p)) },
      { you: "+ on Passing TD", expect: "+5", do: (p) => p.locator('[data-sp="Passing TD"][data-d="1"]').click(), check: async (p) => /\+5/.test(await p.locator(".moment", { hasText: "Passing TD" }).textContent()) },
      { you: "− on Passing yards (1 per 25 → 1 per 30)", expect: "1 per 30", do: (p) => p.locator('[data-sp="Passing yards"][data-d="-1"]').click(), check: async (p) => /1 per 30/.test(await p.locator(".moment", { hasText: "Passing yards" }).textContent()) },
    ],
  },
  {
    id: "sports-cats", frame: "e-cats", title: "Roto with OBP added", why: "A baseball nerd's league.",
    steps: [
      { you: "Tap OBP", expect: "11 columns", do: (p) => p.locator('[data-cat="OBP"]').click(), check: async (p) => /11 chosen/.test(await says(p)) },
      { you: "Tap Roto", expect: "Ranked in 11 stats", do: (p) => p.locator('[data-catmode="roto"]').click(), check: async (p) => /Ranked in 11 stats/.test(await line24(p)) },
      { you: "Lock: Monday, for the week", expect: "Said in the summary", do: (p) => p.locator('[data-lock="week"]').click(), check: async (p) => /on Monday for the week/.test(await line24(p)) },
    ],
  },
  {
    id: "teams", frame: "d-who-teams", title: "Teams of the couch, three of them", why: "Eight people on the couch for the finale party.",
    steps: [
      { you: "+ on How many teams", expect: "3 teams in the summary", do: (p) => p.locator('[data-cup="teams.of"]').click(), check: async (p) => /3 teams/.test(await line24(p)) },
      { you: "Teams are: Chosen", expect: "Said", do: (p) => p.locator('[data-cv="teams.made"][data-v="chosen"]').click(), check: async (p) => /3 teams, chosen/.test(await line24(p)) },
    ],
  },
);

// Round 24c (2026-12-07): every value drawn (create-a-game-pictures.md). Each picture played to its lowest and highest values: the
// picture matches the number, its height holds, and a limit set by the couch or the cast stops there and says why.
const count = (p, sel) => p.locator(sel).count();
const picH = (p, id) => p.locator(`[data-pic="${id}"]`).first().boundingBox().then((b) => Math.round(b?.height ?? -1));
const cap24 = (p, id) => p.locator(`[data-piccap="${id}"]`).first().textContent().then((t) => (t ?? "").replace(/\s+/g, " "));
const tapN = async (p, sel, n) => { for (let i = 0; i < n; i++) await p.locator(sel).click({ force: true }); };
module.exports.push(
  {
    id: "dyn-lives", frame: "d-win-standing", title: "Lives from 2 to 5 and down to 1", why: "The user's own example: four lives, four hearts.",
    steps: [
      { you: "Look at the lives", expect: "2 hearts, a buyback token, its cost", do: async () => {}, check: async (p) => (await count(p, '[data-pic="lives"] .h')) === 2 && (await count(p, '[data-pic="lives"] .tok')) === 1 },
      { you: "+ on Lives twice", expect: "4 hearts; the picture's height the same", do: async (p) => { p.h0 = await picH(p, "lives"); await tapN(p, '[data-cup="standing.lives"]', 2); }, check: async (p) => (await count(p, '[data-pic="lives"] .h')) === 4 && (await picH(p, "lives")) === p.h0 },
      { you: "+ twice more (once past the limit)", expect: "5 hearts and + greyed: the engine's most", do: (p) => tapN(p, '[data-cup="standing.lives"]', 2), check: async (p) => (await count(p, '[data-pic="lives"] .h')) === 5 && (await p.locator('[data-cup="standing.lives"]').isDisabled()) },
      { you: "− down to 1", expect: "1 heart; the tile above shows 1 too", do: (p) => tapN(p, '[data-cdown="standing.lives"]', 4), check: async (p) => (await count(p, '[data-pic="lives"] .h')) === 1 && (await count(p, '[data-win="standing"] .hearts svg')) === 1 },
      { you: "+ on Wrong picks forgiven", expect: "A shield beside the heart", do: (p) => p.locator('[data-cup="standing.mulligans"]').click(), check: async (p) => (await count(p, '[data-pic="lives"] .sh')) === 1 },
      { you: "− on Buy back in", expect: "The token goes; it says no way back in", do: (p) => p.locator('[data-cdown="standing.buyback"]').click(), check: async (p) => (await count(p, '[data-pic="lives"] .tok')) === 0 && /no way back in/.test(await cap24(p, "lives")) },
    ],
  },
  {
    id: "dyn-team", frame: "d-fantasy", title: "Team size against the cast: 13 still in, 4 of you", why: "Conor wants 5 each; in turns the cast can't give it.",
    steps: [
      { you: "Look at the team", expect: "3 faces, 2 lit, 1 on the bench; + greyed with why", do: async () => {}, check: async (p) => (await count(p, '[data-pic="team"] .face')) === 3 && (await count(p, '[data-pic="team"] .face.bench')) === 1 && (await p.locator('[data-cup="size.each"]').isDisabled()) && /13 still in, shared by 4/.test(await p.locator('[data-limit="size.each"]').textContent()) },
      { you: "How you get them › Pick your own, in private; Back", expect: "Two of us can share now, so + works again", do: async (p) => { await p.locator('[data-goto="d-draftway"]').click(); await p.locator('[data-cv-order="blind"]').click(); await p.goBack(); }, check: async (p) => !(await p.locator('[data-cup="size.each"]').isDisabled()) },
      { you: "+ twice", expect: "5 faces; the height the same as at 3", do: async (p) => { p.h0 = await picH(p, "team"); await tapN(p, '[data-cup="size.each"]', 2); }, check: async (p) => (await count(p, '[data-pic="team"] .face')) === 5 && (await picH(p, "team")) === p.h0 },
      { you: "Everyone counts", expect: "No bench: all 5 lit", do: (p) => p.locator('[data-cv="size.plays"][data-v="all"]').click(), check: async (p) => (await count(p, '[data-pic="team"] .face.bench')) === 0 },
      { you: "How you get them › Draft in turns", expect: "Fitted back to 3 each, said, with Undo", do: async (p) => { await p.locator('[data-goto="d-draftway"]').click(); await p.locator('[data-cv-order="snake"]').click(); }, check: async (p) => /fitted to 3 each \(was 5\)/.test(await toast(p)) },
      { you: "Undo", expect: "In private and 5 each again", do: async (p) => { await p.locator("[data-undo]").click(); await p.goBack(); }, check: async (p) => (await count(p, '[data-pic="team"] .face')) === 5 },
    ],
  },
  {
    id: "dyn-race", frame: "d-win", title: "A race's target: when would it end?", why: "Andrew wants it over before the finale.",
    steps: [
      { you: "Tap 25", expect: "About 5 weeks; the track ticked a week a mark; the tile says 25", do: (p) => p.locator('[data-cv="race.to"][data-v="25"]').click(), check: async (p) => /about 5 weeks/.test(await cap24(p, "race")) && (await count(p, ".rt i")) === 5 && /25/.test(await p.locator('[data-win="race"]').textContent()) },
      { you: "Tap 100", expect: "About 17 weeks: past the finale, said", do: (p) => p.locator('[data-cv="race.to"][data-v="100"]').click(), check: async (p) => /17 weeks.*past the finale/.test(await cap24(p, "race")) },
    ],
  },
  {
    id: "dyn-knock", frame: "d-win-knock", title: "Knockouts: every 3 episodes, half go", why: "A slower guillotine.",
    steps: [
      { you: "+ twice on Every how many episodes", expect: "Cuts at Ep 8 and 11", do: (p) => tapN(p, '[data-cup="knockouts.every"]', 2), check: async (p) => (await p.locator(".kc.cut b").allTextContents()).join(",").startsWith("8,11") },
      { you: "Half", expect: "2 out at Ep 8, then 1 at 11; one left at Ep 11, the rest faded", do: (p) => p.locator('[data-cv="knockouts.out"][data-v="half"]').click(), check: async (p) => /one of you left at Ep 11/.test(await cap24(p, "knock")) && (await count(p, ".kc.over")) === 2 },
    ],
  },
  {
    id: "dyn-traitors", frame: "d-traitors", title: "Traitors against a couch of 4", why: "The picture would show nonsense past 3.",
    steps: [
      { you: "+ (from 2)", expect: "3 masks; + greyed: leaves someone to fool", do: (p) => p.locator('[data-cup="traitors.count"]').click(), check: async (p) => (await count(p, ".mask")) === 3 && (await p.locator('[data-cup="traitors.count"]').isDisabled()) && /leaves someone/.test(await p.locator('[data-limit="traitors.count"]').textContent()) },
      { you: "− twice", expect: "1 mask, no link between masks", do: (p) => tapN(p, '[data-cdown="traitors.count"]', 2), check: async (p) => (await count(p, ".mask")) === 1 && (await count(p, ".matelink")) === 0 },
      { you: "Name it Mole", expect: "The label under the mask says Mole", do: async (p) => { await p.locator('[data-ctext="traitors.name"]').fill("Mole"); await p.locator('[data-ctext="traitors.name"]').press("Enter"); await p.locator("h2").click(); }, check: async (p) => /^Mole$/.test((await p.locator(".masklabel").textContent()).trim()) },
    ],
  },
  {
    id: "dyn-teams", frame: "d-who-teams", title: "Teams from 2 to 4", why: "A team needs someone in it.",
    steps: [
      { you: "+ twice", expect: "4 teams of one; + greyed", do: (p) => tapN(p, '[data-cup="teams.of"]', 2), check: async (p) => (await count(p, ".tm")) === 4 && (await count(p, ".tm.empty")) === 0 && (await p.locator('[data-cup="teams.of"]').isDisabled()) },
    ],
  },
  {
    id: "dyn-parlay", frame: "d-bank", title: "A parlay's pay and its legs", why: "Riley likes long shots.",
    steps: [
      { you: "×5", expect: "4 legs linked, ×5 on the end", do: (p) => p.locator('[data-cv="parlay.times"][data-v="5"]').click(), check: async (p) => (await count(p, ".leg")) === 4 && /×5/.test(await p.locator(".legs .pay").textContent()) },
      { you: "×2", expect: "2 legs", do: (p) => p.locator('[data-cv="parlay.times"][data-v="2"]').click(), check: async (p) => (await count(p, ".leg")) === 2 },
      { you: "A guess can take: Up to 10", expect: "10 chips", do: (p) => p.locator('[data-cv="stake.most"][data-v="10"]').click(), check: async (p) => (await count(p, ".chipsrow i")) === 10 },
    ],
  },
  {
    id: "dyn-asked", frame: "a-ou", title: "Asked each episode, or once", why: "The strip says which episodes ask it.",
    steps: [
      { you: "Look at the strip", expect: "All 8 episodes lit", do: async () => {}, check: async (p) => (await count(p, '[data-pic="asked"] i.hot')) === 8 },
      { you: "Once", expect: "Only Episode 6 lit; it says settled when known", do: (p) => p.locator('[data-seg="asked"][data-v="once"]').click(), check: async (p) => (await count(p, '[data-pic="asked"] i.hot')) === 1 && /settled when it's known/.test(await cap24(p, "asked")) },
    ],
  },
);

// Round 24d (2026-12-07, the user's answers: "take your recs", #3 tiles for every kind of game sooner, #4 an icon for a question's
// kind, #6 four Make it… then More ways). Expectations written before the steps were played.
module.exports.push(
  {
    id: "every-tiles", frame: "a-menu", title: "Browse every kind of game", why: "Conor wants to see everything the app can make.",
    steps: [
      { you: "Tap Every kind of game", expect: "Tiles by category, six each with All N, search on top", do: (p) => p.locator("[data-every]").click(), check: async (p) => (await count(p, '[data-every-cat="fantasy"] .tile')) === 6 && /All 13/.test(await p.locator('[data-every-open="fantasy"]').textContent()) },
      { you: "All 13", expect: "Fantasy opens in place to 13", do: (p) => p.locator('[data-every-open="fantasy"]').click(), check: async (p) => (await count(p, '[data-every-cat="fantasy"] .tile')) === 13 },
      { you: "Type lives", expect: "Only games about lives: Last one standing among them", do: (p) => p.locator("[data-every-q]").pressSequentially("lives", { delay: 10 }), check: async (p) => (await count(p, '[data-tile="lives"]')) === 1 && (await count(p, ".tile")) <= 3 },
      { you: "Type something there's no game for", expect: "It says so, and offers to say it instead", do: (p) => p.locator("[data-every-q]").fill("synchronised swimming"), check: async (p) => (await count(p, "[data-every-say]")) === 1 },
      { you: "Clear it; tap Two against one (dashed)", expect: "It says why it's coming; nothing opens", do: async (p) => { await p.locator("[data-every-q]").fill(""); await p.locator('[data-tile="twovone"]').click(); }, check: async (p) => /Two against one is coming/.test(await toast(p)) && (await title(p)) === "every kind of game" },
      { you: "Tap Last one standing", expect: "Its setup", do: (p) => p.locator('[data-tile="lives"]').click(), check: async (p) => (await title(p)) === "survival pool" },
      { you: "Phone Back, Phone Back", expect: "The tiles, then the menu", do: async (p) => { await p.goBack(); await p.waitForTimeout(200); await p.goBack(); }, check: async (p) => (await count(p, "[data-grid]")) === 1 },
    ],
  },
  {
    id: "every-sports", frame: "b-menu", title: "Every kind of sports game", why: "The same page, the sport's games.",
    steps: [
      { you: "Tap Every kind of game", expect: "36 team-sport games; the two Pick'ems told apart", do: (p) => p.locator("[data-every]").click(), check: async (p) => /36 games/.test(await p.locator(".head .sub").textContent()) && (await count(p, ".tile .twin")) >= 2 },
    ],
  },
  {
    id: "q-kinds", frame: "d-qtwists", title: "A sheet of six questions, read at a glance", why: "Joanna reads the sheet before she starts it.",
    steps: [
      { you: "Look at the questions", expect: "Each with its kind's icon and word: Who, Over/under, Yes or no, How many, An order", do: async () => {}, check: async (p) => (await count(p, ".qrow .qk")) === 6 && (await p.locator(".qrow .qkw").allTextContents()).join(",") === "Who,Who,Over/under,Yes or no,How many,An order" },
    ],
  },
  {
    id: "make-four", frame: "d-fantasy", title: "Make it…: four, then More ways", why: "The user's call: four for Joanna, the rest a tap away.",
    steps: [
      { you: "Look at Make it…", expect: "Four shortcuts and More ways", do: async () => {}, check: async (p) => (await count(p, "[data-make]")) === 4 && (await count(p, "[data-more-ways]")) === 1 },
      { you: "Tap More ways", expect: "All eight in place", do: (p) => p.locator("[data-more-ways]").click(), check: async (p) => (await count(p, "[data-make]")) === 8 },
    ],
  },
);
