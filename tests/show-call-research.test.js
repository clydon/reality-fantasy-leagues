// Show calls' research (db/show-call-research.js; docs/PLAN-show-calls.md step 4): the prompt asks each call with the occurrence it
// means (the second murder, never the opening one) and what an answer can be; the parse keeps only a sure answer that's one of the
// call's own, "not shown" as that, everything else unsure; one key per question and occurrence across couches. No database. Run with
// `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../db/show-call-research.js");

const murder = { key: "leaves_murder_2", ask: { id: "leaves:murder", form: "leaves", question: "Who's murdered next?", answers: "people", options: [] }, anchor: { nth: 2 } };
const reward = { key: "wins_rewardChallenge_1", ask: { id: "wins:rewardChallenge", form: "wins", question: "Who wins Reward challenge?", segmentName: "Reward challenge", answers: "groups", options: ["Dina", "Savu", "Toka"] }, anchor: { nth: 1 } };
const idol = { key: "anyone_advantagesPlayed_1", ask: { id: "anyone:advantagesPlayed", form: "anyone", question: "Anyone played an idol or advantage?", answers: "yesNo", options: ["Yes", "No"] }, anchor: { nth: 1 } };
const own = { key: "own_1234abcd", ask: { id: "own", form: "own", question: "Does Jeff say dig deep?", answers: "yesNo", options: ["Yes", "No"] }, anchor: { nth: 1 } };
const cast = ["Abby Lee", "Kim Daily", "Shane Beatty"];

test("the prompt: each call with the occurrence it means and what it can be answered with", () => {
  const p = R.buildCallsPrompt({ showName: "The Traitors", season: 5, episode: 4, cast, calls: [murder, reward, idol, own] });
  assert.match(p, /leaves_murder_2: In this episode, who was murdered\? This episode had already shown one before; we mean the second one in this episode, not the earlier one\./);
  assert.match(p, /If the episode ended before it was shown, say it wasn't shown/);
  assert.match(p, /wins_rewardChallenge_1: Who won the Reward challenge in this episode\? Answer with one of these groups: Dina, Savu, Toka\./);
  assert.match(p, /anyone_advantagesPlayed_1: Anyone played an idol or advantage\? \(in this episode\) Answer Yes or No\./);
  assert.match(p, /own_1234abcd: A viewer's own question about this episode: "Does Jeff say dig deep\?"/);
  assert.match(p, /2\. Kim Daily/);
  assert.match(p, /"leaves_murder_2": \{"answer": null, "shown": "unknown", "sure": "low", "source": null\}/);
});

test("the parse: sure and one of its own counts; not shown is kept; anything else is unsure", () => {
  const text = "```json\n" + JSON.stringify({
    episodeTitle: "Murder Most Foul",
    calls: {
      leaves_murder_2: { answer: null, shown: "no", sure: "high", source: "https://example.invalid/recap" },
      wins_rewardChallenge_1: { answer: "savu", shown: "yes", sure: "high" },
      anyone_advantagesPlayed_1: { answer: "Yes", shown: "yes", sure: "low" },
      own_1234abcd: { answer: "Maybe", shown: "yes", sure: "high" },
    },
  }) + "\n```";
  const r = R.parseCallsAnswer(text, [murder, reward, idol, own], cast);
  assert.equal(r.found, true);
  assert.equal(r.episodeTitle, "Murder Most Foul");
  assert.deepEqual(r.words.leaves_murder_2, { notShown: true, source: "https://example.invalid/recap" });
  assert.deepEqual(r.words.wins_rewardChallenge_1, { answer: "Savu", source: null }, "matched to its own spelling");
  assert.deepEqual(r.words.anyone_advantagesPlayed_1, { unsure: true }, "not sure: changes nothing");
  assert.deepEqual(r.words.own_1234abcd, { unsure: true });
  assert.deepEqual(r.repairs, ['own_1234abcd: "Maybe" isn\'t one of its answers']);
  assert.equal(R.callsLine(r.words), "Calls: 1 answered, 1 not shown, 2 still not sure");
  // A name for a people call must be on the list.
  const named = R.parseCallsAnswer(JSON.stringify({ calls: { leaves_murder_2: { answer: "kim daily", shown: "yes", sure: "high" } } }), [murder], cast);
  assert.deepEqual(named.words.leaves_murder_2, { answer: "Kim Daily", source: null });
  assert.throws(() => R.parseCallsAnswer("no json here", [murder], cast));
});

test("one key per question and occurrence: the same offer on two couches is asked once; each couch's own question on its own", () => {
  const a = { id: "11111111-aaaa", ask: murder.ask, anchor: { nth: 2 } };
  const b = { id: "22222222-bbbb", ask: murder.ask, anchor: { nth: 2 } };
  const c = { id: "33333333-cccc", ask: murder.ask, anchor: { nth: 1 } };
  assert.equal(R.keyOf(a), R.keyOf(b));
  assert.notEqual(R.keyOf(a), R.keyOf(c));
  assert.equal(R.keyOf({ id: "44444444-dddd", ask: own.ask }), "own_44444444");
});

test("an over/under is asked as a number (each couch's line is its own): the votes against whoever left, or the count", () => {
  const ou = { key: "ou_tribalCouncil_1", ask: { id: "ou:tribalCouncil", form: "ou", question: "Votes against whoever's voted out: over or under 3.5?", segmentName: "Tribal Council", answers: "choices", options: ["Under 3.5", "Over 3.5"] }, anchor: { nth: 1 } };
  const p = R.buildCallsPrompt({ showName: "Survivor", season: 51, episode: 6, calls: [ou] });
  assert.match(p, /ou_tribalCouncil_1: In this episode's vote at the Tribal Council, how many votes were cast against the person who left\? Answer with the number, as "count"\./);
  assert.match(p, /"ou_tribalCouncil_1": \{"count": null, /);
  assert.deepEqual(R.parseCallsAnswer(JSON.stringify({ calls: { ou_tribalCouncil_1: { count: 5, shown: "yes", sure: "high" } } }), [ou], []).words.ou_tribalCouncil_1, { count: 5, source: null });
  assert.deepEqual(R.parseCallsAnswer(JSON.stringify({ calls: { ou_tribalCouncil_1: { count: "lots", shown: "yes", sure: "high" } } }), [ou], []).words.ou_tribalCouncil_1, { unsure: true });
});

// BACKLOG 335's kinds: a count, who did a moment (everyone it was), a head to head (its two, or Even). The words wait on the user's look.
test("the new calls' plain words: a count as a number, everyone who did it, the two of a head to head", () => {
  const idols = { key: "ou_advantagesPlayed_1", ask: { id: "ou:advantagesPlayed", form: "ou", question: "How many play an idol or advantage tonight?", answers: "choices", options: ["Under 1.5", "Over 1.5"], line: 1.5, count: { of: "moment", ids: ["advantagesPlayed"], eachTime: false } }, anchor: { nth: 1 } };
  const home = { key: "ou_out_1", ask: { id: "ou:out", form: "ou", question: "How many go home tonight?", answers: "choices", options: ["Under 1.5", "Over 1.5"], line: 1.5, count: { of: "out", ids: ["murdered"], eachTime: false } }, anchor: { nth: 1 } };
  const noms = { key: "who_nominationCeremonyPicked_1", ask: { id: "who:nominationCeremonyPicked", form: "who", question: "Who's picked at the Nomination Ceremony?", answers: "people", options: [], many: true }, anchor: { nth: 1 } };
  const lasts = { key: "h2h_55555555", ask: { id: "h2h:lasts", form: "h2h", question: "Who lasts longer tonight?", answers: "two", options: ["Kim Daily", "Shane Beatty"], versus: { by: "lasts" } }, anchor: { nth: 1 } };
  const votes = { key: "h2h_66666666", ask: { id: "h2h:votes:roundTable", form: "h2h", question: "Who gets more votes at the Round Table?", segmentName: "Round Table", answers: "two", options: ["Kim Daily", "Abby Lee"], versus: { by: "votes" } }, anchor: { nth: 1 } };
  const p = R.buildCallsPrompt({ showName: "The Traitors", season: 5, episode: 4, cast, calls: [idols, home, noms, lasts, votes] });
  assert.match(p, /ou_advantagesPlayed_1: In this episode, how many play an idol or advantage\? Count each one\. Answer with the number, as "count" \(0 if none\)\./);
  assert.match(p, /ou_out_1: How many people left the game in this episode, by any way out/);
  assert.match(p, /who_nominationCeremonyPicked_1: In this episode, who's picked at the Nomination Ceremony\? Name everyone it was, from the list, as "answers"\./);
  assert.match(p, /h2h_55555555: Of Kim Daily and Shane Beatty, who stayed in the game longer in this episode\? If neither left, or both left at the same time, answer "Even"\./);
  assert.match(p, /h2h_66666666: At the Round Table in this episode, who got more votes against them, Kim Daily or Abby Lee\?/);
  assert.match(p, /"who_nominationCeremonyPicked_1": \{"answers": \[\], /);
  assert.match(p, /- answers: every name it was/);
  const r = R.parseCallsAnswer(
    JSON.stringify({
      calls: {
        ou_advantagesPlayed_1: { count: 2, shown: "yes", sure: "high" },
        who_nominationCeremonyPicked_1: { answers: ["kim daily", "Abby Lee"], shown: "yes", sure: "high" },
        h2h_55555555: { answer: "even", shown: "yes", sure: "high" },
        h2h_66666666: { answer: "Shane Beatty", shown: "yes", sure: "high" },
      },
    }),
    [idols, noms, lasts, votes],
    cast
  );
  assert.deepEqual(r.words.ou_advantagesPlayed_1, { count: 2, source: null });
  assert.deepEqual(r.words.who_nominationCeremonyPicked_1, { answers: ["Kim Daily", "Abby Lee"], source: null });
  assert.deepEqual(r.words.h2h_55555555, { answer: "Even", source: null });
  assert.deepEqual(r.words.h2h_66666666, { unsure: true }, "not one of its two");
  assert.equal(R.keyOf({ id: "55555555-eeee", ask: lasts.ask }), "h2h_55555555", "each couch's two are its own");
  assert.equal(R.callsLine(r.words), "Calls: 3 answered, 1 still not sure");
});

test("a leaves question reads as one question however it's worded", () => {
  for (const question of ["Who's voted out?", "Who is voted out?", "Who will be voted out?", "Who's voted out next?"]) {
    const p = R.buildCallsPrompt({ showName: "Survivor", season: 51, episode: 10, cast, calls: [{ key: "k", ask: { form: "leaves", question, answers: "people", options: [] }, anchor: { nth: 1 } }] });
    assert.match(p, /k: In this episode, who was voted out\? Answer with one name/, question);
  }
});
