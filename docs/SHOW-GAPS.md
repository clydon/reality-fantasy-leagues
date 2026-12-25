# What shows do that the app can't say yet

The user, December 24, 2026: "as we are researching shows and encounter something our app/engine doesn't support, we must raise that to me so we can ensure support so future similar formats are covered."
So: whoever finds one adds a row the same day and tells the main session, which tells the user. No quiet workaround. The default is to build it, the general way (the rulebook's own fields first, a new
field second, code for one show last). No results in here: seasons by name and number only.

| # | What the show does | What the app can't say | Seasons it touches | Where it stands |
| --- | --- | --- | --- | --- |
| 1 | Somebody who's out comes back into the game | One exit a person: they read as gone for good, and could win with nobody crowned | Survivor 7, 22, 23, 27, 38, 40; Australian Survivor 2, 6, 8, 14; Love Island USA 8; The Circle 8; Drag Race All Stars 11; The Challenge 26, 28, 30, 32, 36, 37, 38 (in 30 and 32 it's the point of the season: a house of those who lost, who win their way back) | **Built** ([PLAN-returns.md](PLAN-returns.md), branch `returns`), the user's yes on December 24; to go live December 25. All the Survivors and Challenges here are made with it |
| 2 | It changes shape in the season: teams, then pairs, then each on their own, and a final with stages of its own | One way of competing a season, "teams that change often", "a days-long final" | The Challenge, most seasons (seventeen made with it: PLAN-back-seasons.md) | Built, not live yet (branch `every-show`): a phase says what everyone's in from there on, a part of the show says which phases it runs through, how many it sends home and whether it gives everybody a place, teams drawn for one contest, and the pro each of them has |
| 3 | A crowd goes in one night and no page names them all | Too few shown as gone, too many as left; people who've gone are offered in a pick | Beast Games 3 (held) | Drawn in PLAN-returns.md, "Beside it"; next after 1 |
| 4 | Somebody has left, and nobody says in which episode | "Left, not known which night" isn't an answer, so they read as still in to the end | Alone 13 (held) | Not begun; with 3 |
| 5 | Two votes in one episode, somebody voting in both (a double eviction, two Tribal Councils) | One vote a person an episode: the second is lost | Big Brother 28; Survivor: 60 episodes in 38 seasons, 28 of them not finales | Not begun. On the last night, five people voted once with whoever went and once not, so which side they were on is left unsaid (Survivor 29, 33 and 37, one each; 40, two): the rest of that night's votes went in with `scripts/finale-credits.js`. What it would take is below |
| 6 | Somebody arrives partway and does something that same episode | They can't score until the next one | The Circle 8; The Challenge's replacements (spoken of on about 25 seasons' pages, to be counted) | Not begun |
| 7 | Several people each pick a few (coaches who each choose three) | One panel picking twelve | The Voice 30, 31 | Not begun |
| 8 | A story, not a game: who's in this season, who's written out | The cast is everybody the show ever had; the episode's question speaks of people "still in the game" | The Pitt 3, Yellowjackets 4, Only Murders 6, House of the Dragon 3 | They're on the site ready to play, with no results. Not begun |
| 9 | People who play as teams of two all season | It could, once told: a cast of pairs ([PLAN-teams-of-two.md](PLAN-teams-of-two.md)) | The Amazing Race 39 | Built (release 5.12); the season goes in with the second batch |
| 10 | The same thing is won twice in one episode | It counts once | Survivor: 22 times somebody won two immunities alone, 34 two tribe immunities, 58 two tribe rewards | Not begun |
| 11 | A team wins immunity and still goes to the vote (usually just after a merge) | Immunity won together is read as "wasn't there", so "safe with no votes" is lost | Survivor: 96 times, in 14, 24, 27, 28, 34, 38, 40, 43 to 46, 49 to 51 | **Built** (branch `vote-credits`): whoever cast a vote there was there. New seasons have it; the back seasons' answers had already lost who was at those votes when they were filed, so theirs want filing again. **51 is the couch's own season: nothing of theirs moves without their word** |
| 12 | Somebody goes with no vote: a rock drawn, a coin, removed, left before a vote | Only "Other": no name for it and no points | Survivor 4, 10, 27, 31, 33, 34, 39, 50, 51 | Not begun |
| 13 | An episode that isn't the game: a clip show, a reunion | It reads as a night when nothing happened to anybody | Survivor 1 to 39 | The reunion is left out, so the last episode is the one it's won in; clip shows stay in, empty |
| 14 | Two hours in one night that the listings have as two episodes, and the reverse | One night, two boxes on the strip (or one box for two) | Survivor 35, 36, 49; 29 | Not begun |
| 15 | Somebody goes before there are teams at all | They're in the cast and out in Episode 1, never told apart from a vote | Survivor 10 | Small; goes with 12 |
| 16 | A pair changes: one of the two goes or is swapped, and the other plays on with somebody new | Who's with whom can be told episode by episode, and is (a week's own pairs, a `swap`). What still can't be said is the rule: that a pair can lose one of its two and the other stays. It's in the words of the parts of the show, and nothing in the app needs it | The Challenge 21, 24, 26, 32, 36, 37, 38, 41 | **Made** without a rule for it (December 24): each says its pairs week by week |
| 17 | Somebody new comes in partway for whoever left | That people arrive can be said, not who came in for whom; and till they arrive they're listed with everybody still in, a pair of them as a pair of their own beside the teams (seen on a phone, The Challenge 27) | The Challenge, about 25 seasons, 21 and 24 for certain (to be counted) | Not begun; with 6 |
| 18 | Judges' scores and viewers' votes decide it together | One way of deciding a part of the show | Dancing with the Stars 35 | Not begun |
| 19 | Scores are out of a top that changes by the night | A score with no "out of" | Dancing with the Stars 35 | Not begun |
| 20 | Half the cast perform one night and half the next | "Didn't dance" and "no score yet" look the same | Dancing with the Stars 35 | Not begun |
| 21 | A week is spread over three episodes | Every part is asked of every episode; there's no "once a week" | Big Brother 28 | Not begun |
| 22 | A side wins together, and nobody knows how many till the end | Several winners can be recorded, but the rules can't say who shares it | The Traitors, every season | Not begun |
| 23 | Money that's the night's and nobody's own: the prize pot, the tip, a team's bank | A number for the episode; today it's asked of each person | The Traitors, Below Deck, The Challenge | Not begun |
| 24 | A leg isn't always an episode: two in one night, or one over two | Legs and episodes are counted as one | The Amazing Race | Not begun; an episode is called an episode everywhere since `every-show`, a leg only where it's what's raced |
| 25 | People already out take part again for a night without being back in | They can't be recorded doing anything | Drag Race 19, Hell's Kitchen 25 | Not begun; with 1, once coming back is in |
| 26 | The show springs a rule on everybody halfway: a way back in, an early merge, a second exit in a night | A season's rules are told whole from Episode 1, so How it works, Scoring and Start a game give the surprise away | Two or three of the seasons where somebody comes back; any show with a twist nobody announced | **Built** (BACKLOG 935, branch `told-from`), not released |
| 28 | Somebody leaves and the show never says why | "Quit", "disqualified" and "medically removed" each say something nobody said | The Challenge 37 (two of them) | A way out of its own in that season's rules ("Left, and nobody said why"); any show can have one |
| 27 | People finish level: a team that loses the final came second together, and four voted out at once went out together | Everybody gets a place of their own, by the order their results are in, so the final order says 7th, 8th and 9th of people nobody ever told apart | The Challenge 5 to 11, 14, 15, 18, 20, 23 and 34 (a team's final); 5 and 6 (several in one vote); any show where a team wins or loses the last night | Not begun. The winners share it since `every-show` ("and 5 more"); a place shared below them isn't sayable yet |

## Two votes in one night (row 5): what the app would need

Looked at on December 25, 2026, in the code and in survivoR's votes. Nothing's built.

**When it happens.** Two votes that each send somebody home, with the same people voting in both. A revote isn't that (we ask for the last round), and nor is a tie that fire or a draw
settles, or the fire at the final four (nobody votes). In Survivor: 60 nights in 38 seasons, 32 of them finales. No finale since Survivor 40 has had two; since 41 it has been four
nights, in 47, 50 (twice) and 51, none a finale. Over those 60 nights 306 times somebody voted more than once, and 91 times on both sides. Three nights had three votes. So it's mostly the back seasons and the odd
double night now, and other shows' double evictions (Big Brother).

**Where one answer a night is assumed**

| | Where | Today |
| --- | --- | --- |
| Asked | The checklist asks each person once who they voted for, how many votes they got, whether they were there and whether they won immunity: `rulebook-compile.js` (any show), `survivor.js`, `traitors.js` | One answer each |
| Read | `answer-codes.js` (a chat's answer), `survivor-r.js`, `wiki-survivor.js`, `agree.js` | **Already catch a second vote for somebody else** (`repeats`), but only of who was voted for, and not which vote it was |
| Kept | The answer as stored (`toPayload`) | The second vote is dropped here |
| Scored | `votedForLeaver` in `rules.js`, and the vote's rules in the three files above | One vote against everybody who left that night, so a vote at the first can match somebody who left at the second |
| Checked | The checks that votes add up, and that whoever's immune didn't go | Switched off on a night when two go |
| Results | `season_decisions` holds one row a person, an episode and a moment | "With" and "against" can both be there. The same one twice can't be, but a row has a count (`units`). How somebody left doesn't say at which vote |
| The night's votes | `votes.js` `recordOf`, which bounties and "how many votes" questions read; `vote-records.ts` | It can take several votes a person, but the counts don't add up on such a night, so it isn't sure and a bounty is void |
| Shown and counted | The Episodes tab's who voted for whom (`episode-record.ts`, `votes.ts`, `who-voted.tsx`), and the stats (`cast-stats.ts`, `every-stat.ts`, `moment-votes.ts`, `play-wall.ts`) | One list for the night; `play-wall.ts` takes the first |

**What it would hold instead.** The night's votes in order, each with who went, who voted for whom, how many votes each got and who was immune. A night with one vote stays exactly as it's stored now, so nothing that's in
changes shape.

**Rough size: medium, about eighteen files, in three steps that each stand alone.**

1. **Keep and score it.** The list in the stored answer, filled from what the readers already catch; the rule and the checks go vote by vote. No change to what's asked, no migration that this look found.
   Tests: a night with one vote gives the same results as today, on every season we have.
2. **Ask it.** The question says "each vote, in order" on a night with two. It's the uncertain part: a chat has to answer it reliably, so it wants trying on nights we know (Survivor 51's Episode 10) before it's
   trusted. Survivor's back seasons don't wait for it, since the data has every vote.
3. **Show it, and the back seasons.** The Episodes tab with a heading for each vote; the stats and bounties reading vote by vote; then the older seasons nobody plays, sent as the finale's credits were.

**The user's to decide first:** whether a night with two votes can score twice. Today a credit counts once a night. The smallest change is to keep that and let somebody have both "with" and "against"; counting each vote
makes a double night worth more. **Survivor 51 is the couch's own: its Episode 10 stays as it is unless they say so.**

Row 10 (the same thing won twice in an episode) wants the same shape for challenges. It's worth deciding with this one, not building twice.
