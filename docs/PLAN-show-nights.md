# Plan: what a watch along asks, by what the app can know

> **Status (2026-12-27): step 1 is live since release 5.54, 10:18 PM ET (migration 0545). The owner agreed to what's recommended for all three questions at the end ("I agree with your recs"). Steps 2 to 4 aren't built.** What
> step 1 asks, show by show, and where it differs from what's below: "Step 1, as built". The mock it was held against is on branch `along-split` (`src/new/dev/along-lab/`: `live`, `own`, `asked`, `dance`, `liars`;
> `node scripts/dev-test/along-lab.js up`), with the timing test (`scripts/dev-test/told-when/`). It takes the place of [PLAN-show-night.md](PLAN-show-night.md)'s picks and points on a
> live show; that plan's slice 0 (how each moment is asked and told) is used here as it stands.

**The owner, 2026-12-27:** "sports have lots of opportunities because the live scoring is automatic. However with shows that's not the case and we will often have to rely on community scoring unless it's on your own
pace. But if we are promoting live watch alongs ... it should be more passive involvement. Maybe community polls. ... we don't want these intricate watch along components if we don't have the data to auto score."

## The rule

**If the app can't know the answer by itself, it doesn't ask for a scored prediction.** It's asked of each question, not of the night: *do we hold the answer, and do we know its second?*

| We hold | What the question is |
|---|---|
| Nothing yet | An opinion ("Who **should** go home?"), or what you saw ("Who **won** immunity?"). No points, nobody wrong |
| The answer, not its second | Scored, landing at the end of the part it belongs to |
| The answer and its second | Scored, landing as it's said on your television |

People meet that as three kinds of night, and nobody's told which they're on:

1. **A sport, live.** The plays score it.
2. **A show, live or before its results are in.** Polls, the roar, the talk, Reddit.
3. **A show at your own pace, its results in.** It scores itself. Nobody taps.

What a person can see: the header says **Live** or **Your own time**. "Should" and "would" are opinions, "who's" is a prediction. Points are only ever beside a prediction. White is only ever what happened.

## Everything there is, and where it belongs

| Today | Its answer comes from | Sport | Show, no results | Show, results in |
|---|---|---|---|---|
| Calls that come up by themselves on a game, the plays' | The plays | Yes | | |
| Your games' rows, draft points | The plays; on a show, Score it, then the results | Yes | On what people agreed, "for now" | By themselves |
| **Show calls** the app offers (who wins, who leaves, who does it, anybody, head to head, **over/under**) | Somebody scoring it, or tomorrow's results | | **No longer offered.** Who leaves and who wins become polls; the rest wait for a night with results | Yes |
| **A call a friend types** | The friends | Yes | Stays: a friend may ask a friend anything. "You called it", never points | Stays, the same |
| **Score it** (the yellow button) | Whoever taps | | Not the yellow one: it's in Tonight's door. "Who won immunity?" does its job | Gone: nothing to score. Something wrong? is on the result |
| **What happens next?** | The results, or the people who watched | | Answered before the episode, settled after, as now. Not asked during it | Settles at its second |
| **The couch's poll** (one somebody starts) | Nobody: opinions | | Yes; its votes open when it closes | Yes |
| Bingo | You tick, friends agree | | Stays: your own card, your own eyes | Stays |
| Take a sip | Whoever sees it | Yes | Stays: nobody wins | Stays |
| A story's counts | Whoever counts | | Stays | Stays |
| Trivia (rooms, half-time) | The season so far | Yes | Yes, in an ad break | Yes |
| Talk, Reddit, GIFs, the cast | | Yes | Yes | Yes |

**The eight moving ideas:**

| Idea | Its answer comes from | Belongs on |
|---|---|---|
| Plant your flag, Is it good?, Call the spot | The plays | A sport, live |
| The votes are read | The results and the subtitles' seconds | Results in only. Tapping names while he reads is dropped: it's work, at the best minute of the night |
| When does it happen? | The subtitles | Results in only. Live it needs somebody to press "He said it" |
| Who do you suspect? | You | Both show nights, as a poll. The show's own answer pays only with results in |
| You be the judge | You; the judges' numbers are the results' | Both, as "What would you give that?". Against the judges only with results in |
| The roar | Your taps | Everywhere |

## Which night, and when it changes

One pure function, `askable(question, viewer)`: is it a sport; are the season's results for this episode in; has its second a source; and where is this person's clock. Everything above reads it.

- **Results land while you're watching.** Nothing's announced: "results are in" would only make somebody nervous. A part you've already begun stays as it was. From the next part on, questions are scored. A
  poll you answered is never turned into a prediction afterwards.
- **Before noon the day after, results can still move** (`researchEarly`). A question's scored on early results only where there's one plain answer; a count waits for noon.
- **You catch up with what's on air.** The results run out, so the next part's questions are opinions. Points you have stay.
- **Two friends on different nights.** Each has their own. The talk, the roar and the polls are shared; predictions aren't compared until both have had them. Watching a live show *together* on one clock is a live
  night for both, whoever has seen what.
- **One question at a moment.** With results in, "Who's going home?" takes the place before the vote, and what friends said to "Who should go home?" is a line in the talk as you pass it. After the vote it's the poll
  again, with how everybody voted.
- **Nobody hears it before their own television has said it.** Everything that comes from a person or a result goes by the viewer's clock, 30 seconds after for a person's (`LATE_MS`).

## Polls

**From the rulebook's shapes, never a show's name.** A segment's entry says what kind of moment it is (`entryShapes`), and that picks the question.

| The rulebook has | Before | After |
|---|---|---|
| A vote or a way out | Who should go home? | Right call? |
| Somebody or a team wins it | Who do you want to win this? | Did the right one win? |
| Judges, a number | | What would you give that? · Were they fair? |
| Somebody's put up or chosen | Who would you put up? | Fair? |
| A secret role | Who would you banish? · Who do you suspect? | Do you feel better or worse? |
| People living or working together (nobody wins) | Whose side are you on? | Who was in the right? · Would you have walked out? |
| A talk show's or a music number | | How was that one? |
| An award with a published list | Who deserves it? | Did they get it right? |
| A story | Who are you worried about? | How are you holding up? |
| Any of them, at the end | | Who had the best night? · How was that one? |

The words use the show's own (`moment-words.js`): "go home", "be banished", "pack their knives". About four ways of saying each, so a season doesn't repeat.

**What a poll may never do**
- Pick somebody out. Everybody still in is a choice, always in the same order. Whoever can't be voted for is still there: leaving them out would say who won immunity.
- Name what happened. "Right call?", never "Right to send Thien An home?". Live, the app doesn't know; later, it mustn't say.
- Come, or not come, because of what's about to happen. What's asked before a moment is asked every ordinary episode, whatever goes on. What's asked after can follow what people saw (nobody left, so no "Right call?"): by then you've
  seen it too.
- Offer somebody you haven't met (somebody who comes in later: `no-peeking`'s rule).

**How many.** Three in an hour, four in anything longer: one before the big moment, one after it, one at the end. At least ten minutes apart, never in the first five, never while you're typing or somebody's roaring.
Two closed without an answer and it's quiet for the night. Unanswered after 45 seconds it folds to a line in the talk, still open.

**When, with nobody driving.** *Before* is safe early: a few minutes ahead of when that part usually starts (Survivor's votes: read from minute 40.5 of an hour, eight in ten within 40.0 and 41.2). *After* isn't: it
waits for people to have said it's happened (the pattern below), or for the latest that part ever ends, or the end of the episode.

**How it looks.** Your faces go and stand with who you mean. Nobody else's place is shown till you've said (or closed it).
- *Two:* both faces. "You say Eric, Rose says Jelly." Nobody grows: one vote isn't "the most".
- *Twelve:* smaller faces along each photo, and the most of you grows.
- *A hundred:* your friends' faces first, then everybody as small squares piling on the photos, then numbers over the top five. Below five answers, no numbers.

**Later watchers** get the same polls at the same place in the episode, and see how everybody voted once they've answered. The night ends on one line from them: "Eric should've gone. Wrong call. Mike's night.", under
"What you five made of it".

## One pattern for what people saw

After it's happened, one question, one tap on a face: **"Who won immunity?"** The same on every show.

1. **When.** At the latest that part usually ends this season (its earlier episodes' own marks, else the show's last season), on each person's clock. Anybody can open it sooner themselves.
2. **Who.** Everybody whose clock has passed it. Choices: everybody still in (or the teams), **Nobody**, and **Not yet**. "Not yet" sends it away for four minutes; two of them and it waits for everyone.
3. **How many agree.** *Alone:* you. *Two to six here:* two the same. If only one has answered after three minutes, theirs stands with their name on it ("Rose saw it"), so somebody asleep holds up nobody.
   *A public room:* five answers and three in four the same, one a phone.
4. **Two answers in a couch.** Both are shown, and neither counts until a third person or the results. *(Today the last one confirmed counts, settled 2026-11-28. This changes it: a question for the owner.)*
5. **Then the results.** They agree: the white tag lands where your faces were. They don't: the right name takes the place, the points move, and it says only "The results say Cristian". Never who was wrong.

**A joker or somebody a minute ahead.** Nobody's answer is shown until you've given yours, and it reaches you 30 seconds after its moment on your own clock, so being ahead spoils nothing. A lone joker in a couch of
three needs a second. In a room they need three in four. The worst they can do is a wrong "for now" until morning.

**It feeds:** the live standings of the games in that couch (marked "for now"); "Right call?" coming at the right time; and the *second* it happened, for whoever watches later, on any couch (only the time crosses, as
`markTimes` does today). **It never feeds:** final points, the season's results or records, a scored prediction, another couch's standings, a push, or the recap.

**Six shows it was tried against, by their rules**

| Show | Works | Breaks |
|---|---|---|
| Survivor | Immunity, who went home | Two votes in a night (needs "the second one"); a fire-making; tribes with two winners (tap both) |
| The Traitors | Who was banished | **The murder is told next morning, often next episode.** Asked at the segment's end it's "Not yet" from everybody. It has to belong to the breakfast, not the night. A role revealed isn't a face |
| Big Brother | Head of Household, the veto, who's evicted | A competition cut off at the credits; two or three nominees at once; **people who follow the live feeds know days before**, and would answer before it's shown |
| The Amazing Race | Who came first, who's out | Finishing places past the first are too many taps; legs where nobody goes; "to be continued" |
| Dancing with the Stars | Who went home | **Thirty-odd judges' numbers a night: never ask.** Two go, or nobody; and it's told in the last minute, so it's asked after the credits |
| Below Deck | Somebody fired or leaving | **Nearly everything else.** Nobody decides anything, "told off" is anybody's opinion, and most of it needn't happen. Polls only |

So: it's for a moment that **comes in every ordinary episode, has one or two names for an answer, and is said out loud on the show.** The rulebook can tell which (`often: everyEpisode`, entry `one`, `group`, `faceOff`, or a
way out). Everything else is a poll or is left to the results. Two a night at most, or it's work.

## When things happen: what the test found

Survivor's subtitles, 47 seasons, for counting only and never quoted. The program is **told who won and who left** and looks for the second it's said. It was written on 35 seasons and graded, by eye, on the
other 12. The last grading, with the program frozen, was 54 episodes nobody had looked at:

| | |
|---|---|
| **Immunity** (60 wins) | 34 within three seconds. 16 late: 9 by up to two minutes, 7 by longer. 4 not found. **5 early**: three by under ten seconds, one by 31 seconds, one by minutes. 1 couldn't be told |
| **The votes** (61 readings) | 58 found. The program checks its own reading against the count it was given, and passes 47. In those 47 (310 votes): **every vote in order and on its line in 46**; one left out two votes, for a nickname it didn't have |
| **Who's out** | On the right line in all 47 |
| Votes apart | 6 seconds, half the time; the whole reading takes 38 |

Over all 12 held-back seasons the check passes 119 readings of 176; over the 35 it was written on, 371 of 499. The five early ones have since been put right (four of the five), which **hasn't been tried on new episodes**.
Early ones came from somebody saying "if Kelly's right, she wins" or "has won it twice": so the answer isn't put up on a line with an *if* in it.

**What that means**
- **Who's out and the votes: ready to use,** wherever the check passes. Where it doesn't, the whole reading waits for its end.
- **Immunity: not by itself.** Around one in twelve was early. It's put up only when a second line soon after agrees ("come on over", "safe tonight"), else at the end of the part.
- **One small ask of an AI, where the program fails:** what happened, and that part's lines with their times; which line tells each? I read seven the program had missed and could place six; the seventh is
  never said aloud, only seen. That's seven, read by me: it needs measuring before it's relied on. The program checks the line it names, and the last word on "early" is the program's.
- **On other shows: not measured.** Nothing but Survivor was to hand. A host who says a name before a result (a judge, Jeff, a Traitors round table) should be as easy; a race told in pictures won't be.

**With no subtitles** (hardly any for The Traitors; none found for The Challenge 42 or Below Deck 13; for others, hours to a day after):
1. Somebody who watched has marked it: that second, plus 30.
2. The usual time, late: after a season's first three episodes, the vote's reading was never more than 1.4 minutes later than usual in 233 episodes, so usual plus two minutes. Immunity runs up to 12 minutes later, so it
   gets the end of its part.
3. The end of the episode.

**Your clock and the recording's**
- *No adverts:* one clock. A different cut shifts everything by the same few seconds.
- *With adverts:* subtitles don't know where the breaks were. Today's hold (6 to 8 minutes, `broadcastAt`) is the only safe one, so the votes can't turn over in step. They land once the reading is surely over.
- *You paused the television and not the phone:* **the one real danger.** The phone runs ahead and tells you. Nothing in the app can see it.
- So: **everything lands ten seconds after its second**, and the big one asks first: the picture comes down with every photo and no names, and one button, **He's reading them**. From that tap the votes turn over in step, whatever
  your clock said. Not tapped, nothing turns until the reading's end plus two minutes. *(The mock shows it with no button at all: a question for the owner.)*
- Late is always better than early: any doubt goes to the end of the part.

**Before any of this is built:** SubDL and OpenSubtitles each need an account and a key, which are the owner's to make, and their terms are to be read. We'd keep seconds and never words.

## The order to build it in

1. **The rule, and three polls on a live show.** `askable`, the bank, one component (faces on photos, with Yes/No and a number as its other two forms), the summary line. Over/unders and the app's own calls stop being offered
   on a show with no results. Needs a table for polls the app asks and their votes, beside `couch_polls`. Useful the first night with nobody scoring anything.
2. **"Who won immunity?"** On today's `live_results` and taps: the agreeing, "Not yet", "Nobody", and the tag.
3. **Scored at your own pace** with people's marks and the usual times. No subtitles needed.
4. **The votes turning over,** with subtitles, on shows where the check passes.

The roar can go in with any of them.

## Step 1, as built

`askable()` is `src/lib/game/askable.ts`; the questions, how many and when, `src/lib/game/night-polls.ts`; the server, `src/lib/server/night-polls.ts`; the card, its lines and the night's line,
`src/new/show/night-polls.tsx`. `node scripts/dev-test/nights-ask.js` prints what every show in a local database would ask. `scripts/dev-test/night-polls-look.js` puts up a made-up night and looks at it.

**What a night asks**

| The rules have | In an hour | Longer, one more |
|---|---|---|
| A vote, or somebody picks who goes | Who should go home? · Right call? · Who had the best night? | Early on: Who do you want to win tonight? |
| The two of them settle it, after others put them up | Who would you put up? · Who had the best night? | Early on: Who do you want to win tonight? |
| A secret at the table | Who's playing this best? · Who would you banish? · Who had the best night? | |
| A race | Who are you rooting for tonight? · Who do you want to come first? · Who had the best night? | |
| Judges, and people who cook | as the vote's | Early on: Whose would you eat? |
| Nobody wins and nobody has to leave | Who would you hire? (or share a room with) · Would you last a week there? · Who had the best night? | Whose side are you on? |
| A story | Who are you worried about? · Could you turn it off right now? · Who did you like best tonight? | |
| A talk show | Good one so far? · Worth staying up for? · Who had the best night? | |
| Its last night | Who's playing this best? · Who should win the whole thing? · Right winner? | |

Each has another way of being asked for the week after, by the episode's number, and every other week ends on "Rate Episode 9", out of ten. Nobody's asked how they're
feeling (the user, 2026-12-31, 1151): "You feel better" was nothing to anybody.

**Where it differs from the plan**
- **"Who do you suspect?" isn't asked.** On The Traitors whoever's watching has been told since the first episode. "Who's playing this best?" is as good a question for somebody who knows.
- **"Whose side are you on?" and "Who was in the right?" aren't an ordinary week's.** Each says there's been a row, and nobody's told the app there has. The first is only asked in a long one, late on.
- **"Right call?" is only for a night somebody goes every week, by somebody's call.** Otherwise nothing's asked there. It's the rules that say which, never the results.
- **The last two can be close.** Where the vote's the last thing in the episode, "Right call?" is asked a minute or two before it ends and the last one as it ends, when it's over nothing.
- **On your own clock, with no word of whether the adverts are in it,** what's asked *before* comes early enough for a copy with none, and what's asked *after* waits for the page at the end.
- **On a night planned with the couch** ("watch together", live) a pause is the adverts, since that's the button there is: they're asked by the airing's clock on every phone, in the break too.
- **One left up as the app was closed** is a line in the talk after three minutes, never asked again in front of the one that's due.
- **An award with a published list isn't told from any other show:** no rulebook has one yet.
- **The hundred of a public room** isn't drawn: only a couch has these.

## Asked of the owner

*Answered 2026-12-27: as recommended, all three.*

1. **The votes at your own pace: one tap as he starts reading, or none?** One tap makes it exact and safe if you'd paused. None is what was first described, and somebody will be told early one day. *Recommended: one tap.*
2. **Two friends saw different things: neither counts till the results, or the last one to say it?** *Recommended: neither.* It changes a rule settled on November 28.
3. **Do the app's own calls and over/unders go from live shows altogether?** *Recommended: yes*, keeping what a friend types.
