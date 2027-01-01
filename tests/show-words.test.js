// What a show calls things (src/lib/game/show-words.ts, db/migrations/0142): its episodes and its people, the tabs that use them
// (Schedule when the word won't fit or would read as the Games tab; Cast when the people's word won't fit), and a sport's word
// read from its listing's titles. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const SW = jiti("../src/lib/game/show-words.ts");
const { showWords, pluralWord, episodeWordFromTitles, epName, epCount, epList, allOutWords, unbroken } = SW;

test("a show made of episodes keeps Episode, Ep and its people's word", () => {
  const w = showWords({ castaway: "Castaway", episode: "Episode" });
  assert.deepEqual([w.episode, w.episodes, w.ep, w.people, w.peopleTab, w.episodesTab], ["Episode", "Episodes", "Ep", "Castaways", "Castaways", "Episodes"]);
  assert.equal(showWords(null).episode, "Episode");
  assert.equal(showWords(null).peopleTab, "Cast", "Cast members won't fit a tab");
  // The Traitors calls its people "Cast": a group word, not "Casts".
  assert.deepEqual([showWords({ castaway: "Cast" }).people, showWords({ castaway: "Cast" }).person], ["Cast", "Cast member"]);
});

// The strip's unit is the world's short form (U1's sports slice, 2026-11-09: "Wk", "G", "Ep").
test("a baseball series: Game (G for short), Players, and Schedule for its tab (Games is the app's tab)", () => {
  const w = showWords({ castaway: "Player", episode: "Game" });
  assert.deepEqual([w.episode, w.ep, w.episodes, w.episodesTab, w.peopleTab], ["Game", "G", "Games", "Schedule", "Players"]);
  // A chip says the one-letter short form in full (the live test: a sport's draft tagged "G 1"); a narrow cell keeps it.
  assert.deepEqual([epName(w, 1, "tag"), epName(w, 1, "short"), epName(w, 4, "narrow")], ["Game 1", "Game 1", "G 4"]);
});

test("a slate's weeks, days or rounds are its Schedule as a tab (BACKLOG 382), Wk for short", () => {
  const w = showWords({ castaway: "Player", episode: "Week" });
  assert.deepEqual([w.episode, w.ep, w.episodes, w.episodesTab], ["Week", "Wk", "Weeks", "Schedule"]);
  assert.deepEqual(["Day", "Round"].map((e) => showWords({ episode: e }).episodesTab), ["Schedule", "Schedule"]);
  assert.equal(epName(w, 9, "tag"), "Wk 9");
});

test("F1: Races and Drivers; a long word falls back", () => {
  const w = showWords({ castaway: "driver", episode: "race" });
  assert.deepEqual([w.episode, w.episodesTab, w.peopleTab], ["Race", "Races", "Drivers"]);
  assert.equal(showWords({ episode: "Tournament round" }).episodesTab, "Schedule");
});

test("the show's own word for many (0429): People for Person, else worked out", () => {
  assert.equal(showWords({ castaway: "Person", people: "People" }).people, "People");
  assert.equal(showWords({ castaway: "Person" }).people, "Persons");
  assert.equal(showWords({ castaway: "Islander", people: "islanders" }).people, "Islanders");
  assert.equal(showWords({ castaway: "Islander", people: " " }).people, "Islanders");
});

test("plurals, and a word that's already plural", () => {
  assert.deepEqual(["Celebrity", "Match", "Contestants", "Houseguest"].map(pluralWord), ["Celebrities", "Matches", "Contestants", "Houseguests"]);
});

test("a season with every episode out says episodes: \"13 out\", on Survivor, is thirteen people gone home", () => {
  assert.deepEqual([allOutWords("Episode", 13), allOutWords("Race", 24), allOutWords("Match", 5), allOutWords("Episode", 1)], ["all 13 episodes are out", "all 24 races are out", "all 5 matches are out", "1 episode out"]);
  assert.deepEqual([epCount("Episode", 13), epCount("Episode", 1), epCount("Night", 0)], ["13 episodes", "1 episode", "0 nights"]);
});

test("several episodes said together, and never one that isn't among them", () => {
  const w = showWords({ episode: "Episode" });
  const say = (...ns) => epList(w, ns);
  assert.deepEqual([say(4), say(11, 12), say(7, 8, 9), say(1, 3), say(12, 8, 11)], ["Episode 4", "Episodes 11 and 12", "Episodes 7–9", "Episodes 1 and 3", "Episodes 8, 11 and 12"]);
  assert.deepEqual([say(1, 2, 3, 4, 8, 11, 12), say(5, 5, 6, 7, 8), say(1, 2, 4, 5)], ["Episodes 1–4, 8 and 11–12", "Episodes 5–8", "Episodes 1–2 and 4–5"]);
  assert.equal(say(1, 3, 5, 7, 9, 11), "6 episodes", "in more pieces than three it's how many");
  assert.equal(say(), "Episodes");
  assert.equal(epList(showWords({ episode: "Race" }), [2, 3]), "Races 2 and 3");
  const names = Object.fromEntries([1, 2, 3, 4].map((n) => [n, { long: `Jets at Bills, Week ${n}`, short: `Jets ${n}`, tag: "" }]));
  const t = showWords({ episode: "Game" }, names);
  assert.deepEqual([epList(t, [2]), epList(t, [2, 3]), epList(t, [1, 2, 3, 4])], ["Jets at Bills, Week 2", "Jets 2 and Jets 3", "Jets 1 to Jets 4"]);
});

test("a sport's word from its titles: more than half start with it before a number", () => {
  assert.equal(episodeWordFromTitles(["Game 1: Rays at Brewers", "Game 2: Rays at Brewers", null, "Game 3: Brewers at Rays"]), "Game");
  assert.equal(episodeWordFromTitles(["Race 1", "Bahrain Grand Prix", "Saudi Grand Prix"]), null);
  assert.equal(episodeWordFromTitles([]), null);
  assert.equal(episodeWordFromTitles(["Week 1: Bills at Jets", "Week 2: Jets at Pats"]), null, "a word that says when isn't one");
});

test("a team's game is named by its two teams, never its number (the user, 2026-11-23)", () => {
  const names = { 10: { long: "Commanders at Bengals, Week 11", short: "Commanders at Bengals", tag: "WSH @ CIN" } };
  const w = showWords({ episode: "Game" }, names);
  assert.deepEqual([epName(w, 10), epName(w, 10, "short"), epName(w, 10, "tag")], ["Commanders at Bengals, Week 11", "Commanders at Bengals", "WSH @ CIN"]);
  // A game with no name (not linked yet), and a show's episode, keep the word and number.
  assert.equal(epName(w, 11), "Game 11");
  assert.equal(epName(showWords({ episode: "Episode" }), 4, "short"), "Ep 4");
});

test("an episode's number stays beside its word, and an hour beside its AM or PM, where a sentence is drawn", () => {
  const say = (t) => unbroken(t).replace(/\u00a0/g, "_");
  assert.equal(say("Avoid Elimination Streak · before you watch Ep 13"), "Avoid Elimination Streak · before you watch Ep_13");
  assert.equal(say("By 8 PM tonight, then Week 16 and Eps 4 to 7"), "By 8_PM tonight, then Week_16 and Eps_4 to 7");
  assert.equal(say("After you reveal Leg 3 · until Sun 11:30 AM"), "After you reveal Leg_3 · until Sun 11:30_AM");
  assert.equal(say("3 PMs ago: 2 games to join"), "3 PMs ago: 2 games to join", "nothing else is touched");
});

// An award show: one night, once a year. Its word is "Show" and it has no number, whoever's asking: the screens by the show's word, a notification by the night's name.
test('an award show never says episode, finale, premiere or season', () => {
  const { showWords, epName, epTitle, epList, allOutWords, inShowWords, nightLabel, namedAfter, startsWell, ONE_NIGHT } = SW;
  const w = showWords({ episode: ONE_NIGHT, castaway: 'Nominee' });
  for (const form of [undefined, 'short', 'tag']) assert.equal(epName(w, 1, form), 'the show');
  assert.equal(epName(w, 1, 'narrow'), 'Show');
  assert.equal(epTitle(w, 1), 'The show');
  assert.equal(epList(w, [1]), 'the show');
  assert.equal(allOutWords(ONE_NIGHT, 1), 'it’s been on');
  // Told only the night's name (a notification, a chat line): the same.
  const names = { 1: nightLabel('The Lantern Awards') };
  assert.equal(epName({ episode: 'Episode', ep: 'Ep', names }, 1, 'tag'), 'the show');
  assert.equal(namedAfter(names[1]), 'The Lantern Awards');
  assert.equal(namedAfter({ long: 'Week 11 at Bengals', short: 'at Bengals', tag: '@CIN' }), 'Week 11 at Bengals');
  assert.equal(startsWell('the show is out · the show'), 'The show is out · The show');
  for (const [was, now] of [
    ['5 questions an episode', '5 questions'],
    ["Fill in episode 1's results", "Fill in the show's results"],
    ['Episode 1 has aired', 'The show has aired'],
    ['See Episode 1 first', 'See the show first'],
    ['Tonight · Ep 1', 'Tonight · The show'],
    ['What happens in an episode', 'What happens in the show'],
    ['No card for this episode yet', 'No card for the show yet'],
    ['Calls change till the finale', 'Calls change till the show'],
    ['Points each episode', 'Points'],
    ['A bingo card an episode', 'A bingo card'],
    ['A new bingo card every episode.', 'A new bingo card.'],
    // A game's life, as Home and the watch along say it.
    ['Starts Ep 1 · 5 questions', 'Starts with the show · 5 questions'],
    ['Ended Ep 1 · you won by 2 points', 'You won by 2 points'],
    ['Finale · 2 points behind Jordan', '2 points behind Jordan'],
    ['Finale next', 'The show\'s next'],
  ]) assert.equal(inShowWords(was, w), now);
});

test('any other show reads as it did', () => {
  const { showWords, epName, epTitle, inShowWords } = SW;
  const w = showWords(null);
  assert.equal(epTitle(w, 4), 'Episode 4');
  assert.equal(epName(w, 4, 'short'), 'Ep 4');
  assert.equal(inShowWords('5 questions an episode · the finale', w), '5 questions an episode · the finale');
  assert.equal(inShowWords('5 questions an episode', showWords({ episode: 'Race' })), '5 questions an race');
});
