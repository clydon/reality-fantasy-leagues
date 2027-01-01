# Backlog

Everything open that isn't a step in a plan. **Cleaned 2026-11-19:** every item was checked against the code and git, and
anything done, superseded or not worth doing was closed. The big multi-step work is in [PLANS.md](PLANS.md); what's live
and in flight is in [HANDOFF.md](HANDOFF.md).

**How this file works**
- **Numbers are permanent.** Code, tests and commits cite "BACKLOG 57", so a number never changes and is never reused. A new
  item takes the next free number: **the next is 364.** Two lanes running at once take numbers from their own block so they
  never collide (2026-12-04: lane `calls` 364 to 379, lane `fixes` 380 to 399); the main session renumbers nothing at merge. The
  main session numbers past the blocks meanwhile: 400 to 456 (2026-12-10), its next 457. (454 is the Reddit thread's, numbered on master the same day.) On 2026-12-21 the main session took 640 to 649 for itself (lanes reach 626 and up on their own branches); its next is 645.
- **Closing an item:** delete it here and add one line under "Closed since the cleanup" at the end: the number, done or
  dropped, and the commit or the reason. Numbers closed in the cleanup itself are listed, with their full old text, in
  [archive/BACKLOG-2026-11-19.md](archive/BACKLOG-2026-11-19.md).
- **Sizes:** S is under an hour, M about a session, L several sessions. "Waiting on you" items give the question and Claude's
  recommended answer.
- UI gaps the gameplay explorer finds stay on its plan's "Designs needed" list (DN numbers, in
  [PLAN-GAMEPLAY-SCENARIO-EXPLORER.md](PLAN-GAMEPLAY-SCENARIO-EXPLORER.md) §6A). Items here point at them.
- Merges and releases go on any day, once they're checked; always ask the user before a release (the user, 2026-12-22).

---

## For Thursday, December 31, 2026

What the user sends from December 28 on, in their words, written down and not looked into ("it'll just be backlogged to be looked at Thursday and on Thursday we will prioritize it or bulk fix it"). The day starts with the first two.

- **1111** _Done December 31._ **How each day went, by the logs.** December 28 to 31: no failed requests (5xx) and no app errors; about 80 loads took 3 to 7 seconds, mostly a page's first read and a sport's week; six pushes failed on December 28 about 5:33 PM Eastern, two minutes after a release. Below Deck's first night of polls hasn't had its test: nobody had its watch along open from 7:30 to 11:30 PM that night. **Left:** look again the first night somebody has. The front page was opened 45 times and the list of lobbies asked for 54 times (23, 26, 5 and none, a day), some of them ours; who then sat down in one isn't in these logs, since rooms run on Cloudflare. (The server's logs are in UTC: Eastern is five hours earlier.)
- **1112** _Done December 31: on since 5:38 PM, from the next football night._ **Keep football nights with no names.** The user's yes was from December 28. How a night was played is kept as its room closes, with nothing of who; no night before it is. [S]
- **1113** **Salary cap is still confusing.** "Salary cap is still confusing for me, maybe we havent flesched out the best UI for this." Seen in the picture: nothing on the first screen says what anybody costs, or what's left to spend. [M · design · game page] (Pictures, on this PC only: 1113-1.jpg.)
- **1114** _Live in 5.68: straight bars, everywhere they're drawn._ **The slanted little bar charts.** "I don't like the italicized bar chart." On each person's row (Last 5 episodes) and on Your season. [S · everywhere they're drawn] (Pictures, on this PC only: 1114-1.jpg, 1114-2.jpg.)
- **1115** **The page before you start watching doesn't fit on one screen.** "The screen where I'm about to start watching doesn't show everything on one page. The user might miss what's below the fold." What's cut off: "Watching a live recording with ads?" and how long it is, under three games. [M · design · start watching] (Pictures, on this PC only: 1115-1.jpg.)
- **1116** **Change, from the page before you start watching, should lead back there.** "If I'm going into the 'change' of each game, I'm offered the box titled '5 to watch', contextually we should know I'm coming from certain pages and instead offer to go back to X or something else." [S · game page] (Pictures, on this PC only: 1116-1.jpg, 1116-2.jpg.)
- **1117** **The season table on a team's sheet: what are W, L and T?** "The season chart is a bit confusing in the third screenshot. It's not head to head, so is that top line just saying if I had the best or tied with the best score that week? See, confusing." To check first: the same picture says "vs Ivy" and 1-3-3, so this league looks to be head to head and the page never made that plain. [M · design · Fantasy league] (Pictures, on this PC only: 1117-1.jpg.)
- **1118** **The invite at the foot of a game.** "The bottom invite section is confusing. 'Send to someone' am I inviting someone? What am I sending. If this is in fact an invite to game it should open a bit where we can share a QR, or send via phones share or copy the invite link." It is the game's invite. [S · game page] (Pictures, on this PC only: 1118-1.jpg.)
- **1119** _Live in 5.70: "It was 67 min on TV", and the ads aren't counted in against your answer._ **How long is it?: the line under it reads as nonsense.** "I have a video file of this episode so I can accurately get the full length of the show. I modified it. But I have a little helper text saying 'it has the ads' huh?" Typed 1:07:37 with "no ads at all" chosen; it says "As long as on TV (67 min): it has the ads". To check too: whether it then counts the ads in against their answer. [S · start watching] (Pictures, on this PC only: 1119-1.jpg.)
- **1120** _Live in 5.70: one time box everywhere, its colons go in by themselves._ **Use the time box that adds its own colons everywhere a time's typed.** "I like how this time entry works, the : symbol is automatically added, make sure that's used wherever time like that needs to be entered." [S · everywhere] (Pictures, on this PC only: 1120-1.jpg.)
- **1121** _Half live in 5.68: the bar takes its colours from the same place as the tiles. Left: a show's name cut off on its tile (in the next one)._ **The Rejoin bar on Games has different team colours.** "Why is the color different on the top bar?" The Giants are navy on Rejoin, and red on the Play live tile and Week 16 Picks right under it. Likely, not checked: the bar picks its own colours rather than going through the shared part that changes a team to its second colour when two look alike (navy beside the Lions' blue). Also in the picture: the Live tag covers the end of Below Deck's name, whose top is cut off. [S · Games] (Pictures, on this PC only: 1121-1.jpg.)
- **1122** _Drawn, and yes from the user on December 31: "painted in the field look great but we should probably have all plays (runs, receptions, etc)". So every play paints its word, runs and catches too. Being built._ **INCOMPLETE written on the field.** "Even tho we have graphics of an incomplete pass, I want to see what it would look like to have a 'INCOMPLETE' written on the field. It'd be in the background so the X the pass line would be in front." A drawing for them to look at first, on the real field at phone width, with the ball, line, X and yard numbers in front. Worth drawing beside it: the same for other plays (SACK, FIRST DOWN), and whether the word above the field then goes, so it isn't said twice. [S · drawing first · football field] (Pictures, on this PC only: 1122-1.jpg.)
- **1123** _Drawn, and yes, December 31: each logo on the color its team wears tonight. Being built._ **Which team's subreddit a comment is from.** "I wonder if having the team color behind the logo would help identify the reddit subreddit origin." In the picture the Reddit marks already carry a team's colour, blue for the Lions and red for the Giants, but the Giants' logo in the score sits on navy, so nothing at the top says red is the Giants. Taken to mean: put the colour each team has tonight behind its logo in the score (red behind NY), so it matches its comments, its end zone and its letters. Goes with 1121. [S · football room] (Pictures, on this PC only: 1123-1.jpg.)
- **1124** _Drawn three ways, and the user chose by the clock, December 31: "Downs by the clock". Being built; "at DET 34" goes._ **The down is hard to find.** "I am always searching for what down it is. It's not in a natural location I feel, maybe let's [try] some others and see how it feels." Today it's on its own line between the points bar and the field, on the left. Drawings to look at first, each on the real screen at phone width: beside the clock in the score, as TV does it; on the field, on the flag that says who has the ball; large over the field. Draw it together with 1122, since both change the line above the field. [S · drawing first · football room] (Pictures, on this PC only: 1124-1.jpg, 1124-2.jpg.)
- **1125** **Betting in the watch along: no undo, and chips don't add up.** "When betting in the watch along there's no undo. And more importantly there no way to put down two 20 chips to make 40. The window should close when it's set to." Taken to mean: each tap on a chip adds to the bet (20 and 20 make 40), a tap takes one back, and the question stays open and changeable until its own time runs out, not shut by the first chip. The adding up comes first. Seen in tonight's Giants at Lions public lobby, most likely; shows' bets to be checked for the same. [M · first of the football ones]
- **1126** **More predictions in a football watch along, and questions from the people in it.** "I feel like the predictions can be more frequent in the sport watch along. At least for football. We can even implement a audience question, figure out a fair queue." About twelve a game was the earlier choice; 796 (the long quiet stretches) is the same complaint, so take them together.
  A start on the queue, for them to judge: one question waiting per person; whoever's gone longest without one asked goes next; it fills the quiet stretches and never pushes out one of ours. A person picks from questions the play-by-play can settle, rather than typing, so nothing has to be judged by hand, and nobody can write something nasty in a public lobby. [M more often, L audience questions · design · football room]
- **1127** **Tonight on Home still shows things nobody would play.** "I still think this section is too... irrelevant. I want shows that can naturally fit our game engine more: competitions, popular reality, award shows, very trending shows. Right now when I look at it, I feel it's not any value to me." The second time of asking (first on December 26), so the rule let these through: Make Some Noise and Maine Cabin Masters, beside Below Deck, of 8 tonight. Ideas, not decided: a show has to be popular enough, or of the kinds they named; a thin night shows two, or the week's best with their day, rather than filling up. Not a line about games on each: "They don't need to have anything to do with games, because someone could be using the app as a glorified tv tracker with friends and occasionally play games." So the kinds they named are a guide to what's worth watching and talking about, and a show needn't make a good game to be there. Also in the picture: the STARTS tag covers half of Maine Cabin Masters' name (the same as 1121's Live tag). [M · design · Home] (Pictures, on this PC only: 1127-1.jpg.)
- **1128** _Live in 5.70: it asks for the time on your TV first and says starting locks your picks; nothing starts or locks till "Start at 23:10", and a start by mistake can be taken back for as long as nothing about the episode has shown._ **"I'm part way through" starts at once and locks your picks.** "When starting the traitors watch along, I selected partially watched through (or whatever the subtle button was). It automatically started me in without me confirming my time in the game, or confirming this is what I meant at all. I could've misclicked and it locked my picks." Taken to mean: the tap should ask where they are first (the time box from 1120), say that starting locks the picks, and lock nothing till they confirm. To check too: whether there's any way back from a start by mistake, from this button or the other two. [M · near the top: a slip can't be taken back · start watching] (Pictures, on this PC only: 1128-1.jpg.)
- **1129** **Bingo needs thinking through again.** "Bingo needs to be better thought out." Nothing more said yet: what bothers them about it is the first thing to ask. [M · design]
- **1130** **Take a sip has strayed from a plain list.** "Sips is a drinking game, but it strays from the ultra casual 'here's a list of things, drink when it occurs if you remember'." Taken to mean: one list for the episode, readable at a glance and left open on the table; nothing to tap, nothing scored, nobody kept count of. [M · design]
- **1131** **Your clock needs a new design, with Pause and Finish easy to find.** "This needs a refresh design. Also a more prominent pause watching (continue later) or a incompletes the episode/game. The latter needing a confirm press and hold." The last taken to mean "I've completed the episode (or game)": Finish, by pressing and holding, in place of the small "End the episode" at the foot. Pause says you can carry on later. For sports as well as shows. In the picture too: 1119's line about the ads again; the time's typed here as well (1120); and two sentences explaining the box, which a clearer one wouldn't need. [M · design · watch along] (Pictures, on this PC only: 1131-1.jpg.)
- **1132** **Same as Ep 8 can't be chosen in Your moves.** "I can't select same as episode 8." Likely, not checked: the three starting are the same three as in Episode 8 (1115's picture), so Best lately and Same as Ep 8 are one lineup and only the first gets the tick, which looks like a dead button. The one tapped should be the one that lights. [S · Your moves] (Pictures, on this PC only: 1132-1.jpg.)
- **1133** **Save in Your moves closes it with games still to pick.** "The Save button doesn't read as a 'Save and Close' so even tho I wanted to continue with picks I accidentally closed that panel. Maybe a Next and Save and Close." Taken to mean: the yellow is Next while another game still needs a pick, with Save and close beside it; on the last one it's Save and close. Also in the picture: the chosen game's tab is a white block, which isn't our look any more.
  The other way of picking, a game at a time from the show's page ("1 of 4, Next: Confidence picks"), does save and go on: "this process of picking does save and go to the next. So the consistency is off." So: one way of picking for both, this one the model, and its button says Next too, since Save is what it says today. Its chosen face is ringed in green, which is only to mean right. [M · Your moves and the picks from Tonight] (Pictures, on this PC only: 1133-1.jpg, 1133-2.jpg.)
- **1134** _Live in 5.62: it was a count that left out ways of going home; every show's put right._ **The Traitors Australia 3: "Banished as a Traitor" says 0 in 8 episodes, and it's wrong.** "Uhhh there definitely was a traitor banished recently." On Episode 9's prediction sheet. Not looked into. To find out: whether the moment was never written down for the episode, or was and isn't counted here; then whether past answers to "Does a Traitor get banished?" and anybody's points went by the wrong record in their real league, and whether other seasons of The Traitors have the same hole. Put right with no notification; points that would move are told to the user first. No spoilers past Episode 8. [M · near the top: wrong facts, maybe wrong points · data] (Pictures, on this PC only: 1134-1.jpg.)
- **1135** **The Betting pool's bets, less clunky.** "The betting uiux here is fine but maybe a little clunky. Let's explore if we can improve." Drawings to look at, not a fix. What looks clunky in the picture: two counts at once (4 of 4 games, 2 of 3 bets); two kinds of money, with a sentence to explain them; how much is asked before who, and the faces start below the middle. To try: tap a face, then chips onto it that add up, the same way as the watch along's bets (1125), so there's one way of betting everywhere. Also: the faces aren't in order of name here, as they are everywhere else. [M · drawing first · Betting pool] (Pictures, on this PC only: 1135-1.jpg.)
- **1136** **The couch's watch along and the public one should share a bottom row.** "The public watch along has a nice bottom row, sure we have more capabilities here but I miss the fluid reddit controls we had. Let's work on making the ui consistent and equally as useful." The public one (second picture) is Say something and one Reddit button beside it. The couch's (first) has Score it, Say something and games at the foot, with Reddit a small "best ones" menu further up. Taken to mean: the same row in both, with Reddit's button in it and working as it does in the public one; what only the couch has fits round that. Also in the picture: "next: Vote out" on The Traitors, where it's a banishment; and two explanations at once ("Nobody can see you", "What you say here stays yours") on an otherwise empty screen. [M · drawing first · watch along] (Pictures, on this PC only: 1136-1.jpg, 1136-2.jpg.)
- **1137** **The strip at the top of the watch along: what does tapping Games do?** "I'm confused how tapping this works. We need to make this upper control more intuitive." About "Games, 8 more". Between the two pictures the two games on the left changed (Fantasy league and Bingo, then Survival pool and Secret Traitors) and it still said 8 more, so it seems to swap in the next two; not checked. The strip mixes three things that look alike: your games, tonight's score, the cast. There's a games button at the foot as well, and "10 games" in the pulled-down view: three doors to one thing. To try: one row of your games you can plainly slide, or one door that opens the list. Draw it with 1136. [M · drawing first · watch along] (Pictures, on this PC only: 1137-1.jpg, 1137-2.jpg.)
- **1138** **Give somebody a moment straight from the cast, in the watch along.** "I like the cast ui, but I'm thinking it might be nice to open it, then tap and give them a moment." Taken to mean: open Cast in the watch along, tap a face, tap what they just did, and it's scored, the same as Score it but starting from the person. Keep the cast's look. To settle: the face's tap opens their page today, so that needs its own place on the same sheet; the likeliest moments first, by where the episode is; an undo. Draw it with 1136 and 1137. [M · watch along]
- **1139** _Murdered and banished are known since 5.62. Left: a name typed alone, and the order of Other moments._ **Score it: a name alone, and a murder, should both do something.** "I feel like both should've done something." Typing only a first name says "Nothing to score in that"; it should bring that person up with the likeliest moments to tap (the same card as 1138). Typing the name and "murdered" says "No game scores this", though the Betting pool asked "Who's murdered?" the same evening, the Survival pool goes by who stays, and it puts them out of every lineup. It should be known as the show's own moment, say which of your games it settles, and mark them as out. To check: whether The Traitors' own words (murdered, banished) are missing from what Score it knows, which could be 1134's cause too, and "next: Vote out" (1136). [M · near the top · watch along] 
  "Actually it's interesting I don't see murdered in the other moments." The first choices are Mission, Vote out and Other; the first thirteen under Other have no murder and no banishment either (there's more below, not seen). Look there first. The list's order is no help too: "Refused to become a Traitor" leads, and what happens every episode should. (Pictures, on this PC only: 1139-1.jpg to 1139-4.jpg.)
- **1140** _The ask is live in 5.62; no show has been asked it again yet._ **A show's research should say what happens every episode.** "Research should note what could happen every episode because how are we supposed to know that otherwise." Every show, not only The Traitors: as its rulebook is looked up, each moment is marked as happening every episode, some episodes or once a season, in the show's own words (murdered, banished). Where we've episodes on record, what really happened checks the answer. It then orders Score it (1139) and the cast's moments (1138), names what's next (1136), and shows up a hole: an every-episode moment with nothing on record is a missing result, as in 1134. To check first: whether the rulebook already says some of this and Score it doesn't read it. Shows we already have would need asking again, with the user's word, since library research is stopped. Never says a thing is coming in a given episode. [M · data · do before 1138 and 1139] (Pictures, on this PC only: 1140-1.jpg.)
- **1141** **Paused should be plain to see, so nobody forgets to resume.** "When paused we can make it more obvious and have a overlay with the timestamp/gameclock/last play, and maybe pulsing? Just a nice feature so you don't forget to resume." Shows: where they stopped, large (15:09). Sports: the game clock and the last play. The whole of it is the resume button, and it pulses slowly (still, for a phone set to less motion). To settle: people read the comments while they're paused, so it either lets them show through or a tap beside it puts it away to a pulsing bar. Draw it with 1131. [S · drawing first · watch along, shows and sports] (Pictures, on this PC only: 1141-1.jpg.)
- **1142** **Reddit's comments jump about round a poll, with gaps.** "There's an issue with reddit comments. I only see three after the poll, but when I close the pill I briefly see a flash of all comments (second screenshot). It's a little clunky and the spacing is inconsistent." Two layouts take turns: with the poll there, the earlier comments sit in an outlined box above it, then the poll, "3 from Reddit", a big empty gap, and the three since at the foot; for a moment as the pill closes, one plain list with everything and no poll. Four seconds apart. Taken to mean: one list, always, in order of time, with the poll a line in it where it was asked; no box, no gap, no "3 from Reddit"; closing the pill moves nothing. [M · watch along · with 1136] (Pictures, on this PC only: 1142-1.jpg, 1142-2.jpg.)
- **1143** **Letting the couch into your watch along: the switch in Settings doesn't show it's on.** "It was initially off. I tapped it and it brought me to settings. I toggled it on the UI didn't change (the toggle didn't turn on) however I saw the toast that it turned on." It did turn on: the watch along showed it on afterwards. The switch in Settings has to move as it's tapped. And why leave the episode at all: the switch in the watch along should turn it on by itself, both ways. To check: a second tap on a switch that looks off would have turned it off again, so somebody could be seen, or not, without knowing. [S · near the top: it's about who can see you · Settings and watch along] (Pictures, on this PC only: 1143-1.jpg.)
- **1144** **"The couch can walk in" is a weird saying.** "Couch can walk in is a weird saying." Plain words for both ways round. A start: "Friends can join you" when it's on, "Watching alone" when it's off, in place of "Can walk in" and "Nobody can see you". Everywhere it's said. [XS · words] (Pictures, on this PC only: 1144-1.jpg.)
- **1145** **Who hears about it when you make something on a show?** "The couch is alerted even if they don't follow the show? If not we need to make sure it's clear. Idk if anyone should be alerted unless following the show." On "Made, the couch hears in 10 s", in Episode 9's watch along. First find out who's really told, and how (a push, or only in the app). Then the rule, for every alert about a show, not only this one: only people who follow it; and nobody behind is told anything about an episode they've not seen. The words say who: by name for a few ("Tells Sam and Alex"), and nothing about telling when nobody follows it. In the picture too: Undo is a white block. [S · near the top: it reaches other people's phones · notifications] (Pictures, on this PC only: 1145-1.jpg.)
- **1146** **One watch along: the couch's gone through and matched to the public one.** "It's odd that there are two cast sections. Either way we are due a [look] thru and syncing up with the public watch along (with maybe a few extras for those logged in)." The public one is the base; whoever's signed in gets a few extras on top, not another screen. This is the round the others belong to: 1131 (the clock), 1136 (bottom row), 1137 (top strip), 1138 (moments from the cast), 1139 (Score it), 1141 (paused), 1142 (Reddit round a poll), 1144 (words). One drawing for all of them, then built once. Tried by tonight's evening again (1148).
  Said twice with the panel pulled down: the cast (Cast in the strip, Players below), the games (two in the strip, "8 more", "10 games", the button at the foot), and scoring (Tonight's Mission and Vote out, and Score it). Each to have one place. [L · design round, drawing first · watch along] (Pictures, on this PC only: 1146-1.jpg.)
- **1147** _Live in 5.70: the yellow says "Rejoin Episode N" with your time, and goes straight back in. "I've seen it" asks first, and is never yellow._ **Part way through an episode, its button should say Rejoin.** "WATCH EPISODE 9. I feel like this should mention that we are rejoining the watch along." Taken to mean: while a watch along's going or paused, the show's page says "Rejoin Episode 9" with where they are (54:29), in the words Games uses ("Rejoin"). The colours are the wrong way round too: this is the yellow button by the earlier choice, and here it's a white block while "I've seen it" is yellow, so the bright one part way through is the one that ends the episode and shows the results. "I've seen it" goes quiet, or away, while they're in it. To check: whether that yellow asks before it ends things (1128, 1131). [S · near the top: the wrong button's the bright one · Tonight] (Pictures, on this PC only: 1147-1.jpg.)
- **1148** **After you call a result: a pile of covered rows, all at 0:30.** "I made a prediction, I got it wrong, then I called what it actually was. Then this appeared. It's clunky and ugly, timestamps at 0:30, very confusing." At 57 minutes in, on The Traitors. What appeared: "Vote out's result, Hold to see", for the very thing they'd just told it; then four rows of "Tap to reveal", then "5 earlier", every one at 0:30.
  Taken to mean: calling a result settles it, and says once what it did to your games ("You missed. Fantasy league: down 1"). No holding to see what you've said yourself, and no covered rows for the same Round Table. A moment we've no real time for shows none.
  To check first: why 0:30 (likely where everything with no time of its own is put), and whether that could offer a result to somebody thirty seconds in, before they've seen it. That would be a spoiler, and comes before the looks. Also in the pictures: rows cut off before they say what happened, "Research" under each, and "You 0, Bot 1 0, Bot 2 0", which reads as other numbers. [M · near the top: may spoil · watch along, part of 1146] 
  Then, three minutes on: "So after the reveal now I see this. I'm so confused why is everything hidden." The talk says "0:30, a result, covered", then "22 messages after it are held until you've seen it". Likely, not checked: another result is still covered, it too is put at 0:30, and whatever was said after a covered result is held, so that's the whole episode's comments, ones they'd already read included. So a result with no real time must hold nothing back; what's been read never goes away again; and a result they've called themselves uncovers what waits on it.
  **Which way it leans** (the user, the same night): "Oh yes that's clunky, we need to redesign this. When we revisit we'll mimic the playthru tonight. Idk if we should reveal other results. Maybe we just wait until the end of the game to reveal the little bits." So: during the episode, only what they call themselves is settled; everything else we know waits, unmentioned, for the reveal at the end. No covered rows, so nothing for the talk to be held behind. To settle: the running scores ("Down 1") then go by their own calls alone until the end.
  **How it's tried:** tonight's evening again, on a copy on this PC: The Traitors Australia 3, Episode 9, on their own, about 67 minutes; a guess made before, "I'm part way through", two polls answered, the wrong guess at the banishment, then what it really was called at about 57 minutes, then the end. Before and after. (Pictures, on this PC only: 1148-1.jpg to 1148-5.jpg.)
- **1149** _Live in 5.70: "Episode N ended" at the top, with the talk, the questions and Score it still there till you leave._ **The watch along throws you out when the episode's time is up.** "I shouldn't be forced out of the watch along once the episode timing ends. I might want to keep chatting, score, idk. The rug pull is jarring. Yes I do think once we reach the end of our defined episode time we should replace the timer with a 'episode ended reveal results' or something. But def not pull out."
  Taken to mean: at the end nothing moves; the clock's place becomes "Episode ended" with a Reveal results button, and the talk, Score it and the games stay as they were till they choose. It's also where the small results wait (1148), and the same end as pressing and holding Finish (1131). Our length can be short of theirs (ads, a different cut), so the show may still be on: "Still watching" keeps the clock going. Sports the same, at the final. To check: whether being thrown out also marked the episode as seen, or opened its results, by itself. [M · near the top · watch along, part of 1146]
- **1150** _Live in 5.70: "Rate Episode N", the numbers right under it, your face under the one you tap._ **How was that one?: nobody can tell it's a rating.** "What is this feature? A rate an episode?" It is: out of ten, at the end of a watch along. There's a big empty space over the numbers, and "Out of ten" is small, at the foot. Say it plainly ("Rate Episode 9"), and close the gap up. [S · end of a watch along] (Pictures, on this PC only: 1150-1.jpg.)
- **1151** _Live in 5.70: gone, with two more like it._ **"You feel better" is a weird thing to ask.** "Also feel better is a weird thing to ask IMO." On the card "What you made of it": "You'd say Rhys's playing it best. You'd banish Lawson. You feel better." The poll behind the last line goes, and any like it. [XS · polls] (Pictures, on this PC only: 1151-1.jpg.)
- **1152** _Live in 5.70: no standings before the reveal._ **The standings before the reveal: are these the results?** "That top table, is that preliminary results? If so we should state that it's from it or not at all, idk." The tag under it says "Before its results", so it's where they stood before Episode 9, and that didn't come across. Leaning to not at all: the reveal's next, and shows it properly. [S · end of a watch along] (Pictures, on this PC only: 1152-1.jpg.)
- **1153** **The reveal: somebody on your team who went home should say they were benched.** "On my team, if they were benched it should say so I don't feel so worried." The card says only "On your team"; three screens later it says they were on the bench. So: "On your bench", and what it cost, nothing. With several games it says which. [S · reveal] (Pictures, on this PC only: 1153-1.jpg.)
- **1154** **The reveal: from all your games into each one should flow.** "I think the transition from all game overview to drill down into each games results could be more fluid and modern. Right now it's just, 'pop' new screen 'pop' new screen." To try: the game's own row on the overview grows into its page, and the next slides in from there; still, for a phone set to less motion. Thirteen screens for ten games is a lot too. [M · motion, seen moving before it's built · reveal] (Pictures, on this PC only: 1154-1.jpg, 1154-2.jpg.)
- **1155** _Live in 5.62: nobody got one; Josh and Rachael won a night without a murder._ **The Traitors Australia 3, Episode 9: were those shields?** "I don't think Ryan [Rhys, most likely] got a shield this episode... I guess you could say that, but two people earned a 'no one gets murdered tonight' award." We've three down for "Got a shield, +3": Rhys, Lawson and Kirby. To find out: what was really won and by whom, and whether that counts as a shield; the show's own word for it if not. It moves points: their Fantasy league was won by 0.5. Tell them before anything changes; no notification. No spoilers past Episode 9. With 1134. [M · near the top: maybe wrong points · data] (Pictures, on this PC only: 1155-1.jpg.)
- **1156** **The reveal should go over the predictions you made.** "It could be very helpful to recap those predictions you made [in] the end card." Every guess of the night in one place: what was asked, what they said, what happened, right or not. The Prediction sheet's "2 of 4 right" doesn't say which two; the watch along's own calls and the bets belong there too. [M · reveal] (Pictures, on this PC only: 1156-1.jpg.)
- **1157** **Agree with a Reddit comment, and show the best ones when they're folded.** "I think there could be internal up voting too. Or consider it a repost/cosign of a reddit comment. Also in the collapsed section, we could show 2-5 comments, certainly the top comments." To try: one tap on a comment puts your face on it, and your friends see it there as they reach that moment, never before; it isn't a vote on Reddit, and doesn't look like one. Folded, a stretch shows its best two or three by votes, and the ones a friend tapped, in place of one cut-off line. [M · watch along, part of 1146] (Pictures, on this PC only: 1157-1.jpg.)
- **1158** _Live in 5.70: the clock, its bar and its end go by the length you type._ **The clock runs past the length we were told.** "Our timer has surpass the video length we set." Set to 1:06:00 with no ads; the clock says 1:08:38 and still runs, and its bar is only about three quarters along, as if out of the 90 minutes on TV. So the length they give looks to be ignored: likely 1119's cause as well. At their length: "Episode ended" (1149). [M · watch along] (Pictures, on this PC only: 1158-1.jpg.)
- **1159** _Live in 5.70: gone with the table (1152)._ **"Before its results" sits on top of the Reveal button.** "The before the results tag is showing over the button." Goes if the table goes (1152). Also in the picture: "1st of 6" and "1st of 5" beside 0 points in Fantasy league, Bingo and Season predictions, which is everybody level at nothing. [XS · end of a watch along] (Pictures, on this PC only: 1159-1.jpg.)
- **1160** **Back, from one game in the reveal, throws you out of the reveal.** "On the episode reveal screen, there's a section that shows all your games...I click into one wanting to see the details, I then think to myself 'neat, let's go back to the overview list of all games' so I tap back on my phone...that boots me out of the reveal cards." The phone's Back goes to the list, then a card at a time. With 1154. [S · near the top · reveal] (Pictures, on this PC only: 1160-1.jpg.)
- **1161** _Live in 5.62: no vote for Josh, 5 to 2; the general check too._ **The Traitors Australia 3, Episode 10: a vote for Josh from nobody.** "The episode page shows Josh got a vote...but not from anyone. And if I recall correctly, he did not receive a vote." The page agrees with them: 8 votes, and only seven people voted, all named under the other two. It moved points: Josh got "Got votes and stayed" for it, on Ada's team in their Fantasy league. Put right with no notification, after telling them what moves. Then the general check, for every show: more votes than voters, or a vote from nobody, is never taken in as it is. With 1134 and 1155. [M · near the top: wrong points · data] (Pictures, on this PC only: 1161-1.jpg, 1161-2.jpg.)
- **1162** _Done in 5.64: two pairs were the same fact and one of each is off; the other 11 are different facts, kept. What's left is 1168._ **Moments that count twice for one thing.** "Received multiple accusations AND accused at the round table seem like overlapping moments. If that's the case we should remove one and make sure our moment researchers prompt explicitly says avoid moments that have a probability of accidental overlapping (automatically counting for both moments). Thoughts?" Agreed: whoever has several accusations has always been accused, so it takes points twice. One rule for the research: if one moment can't happen without another, only one is kept. And a check that finds pairs that always come together in the episodes on record, for every show. Leagues already going: changing it moves scores they've seen, so that's theirs to say; new ones from the start. With 1140. [M · data] (Pictures, on this PC only: 1162-1.jpg.)
  Tried on ChatGPT, December 30 (the initial ask three times, its prices each time, the episode ask on episodes 1 to 10): the two accusation moments never came back together. Still scoring twice, and from our own code, so no prompt fixes it:
    - Voting out a Traitor, or a Faithful, always comes with "Voted with the majority" (23 of 23). `chainsOf` (rulebook-scores.js) should say so.
    - "Saved by a Shield" with "Targeted at Murder and survived": left to the answer to notice, and one in three didn't. The same place.
    - An added moment that's a kind of voting with the majority ("As a Faithful, voted out another Faithful", 36 of 42) gets through both checks, and pays a Faithful for a wrong vote.
    - One answer in ten was refused for a comma too many in its JSON: forgive it (`parse` of a pasted answer).
- **1163** **Head to head: who am I playing next, and with what?** "In head to head fantasy I don't think I can easily or intuitively see who I'm playing in the upcoming episode. Iirc typical fantasy football leagues you can see who you're playing and their starting lineup/bench." The Matchup tab opens on Episode 10, finished, with Episode 11 up next. It should open on the next one: you against them, both lineups and benches side by side. To settle: whether their lineup shows before it locks (it does in fantasy football). Helps 1117. [M · design · Fantasy league] (Pictures, on this PC only: 1163-1.jpg.)
- **1164** **Head to head: the other games look bad.** "The 'other games' of a head to head look bad. It should feel like a fantasy football style app; a two column layout X vs Y, then their picks/lineups and how it scored." Now it's two names, their wins squeezed over three lines, "and" between, and "Max and Zoe not set". Each one a row: name, score, score, name; opening to the same page as your own matchup. Look at what Yahoo, Sleeper and ESPN do first. With the one before. [M · design · Fantasy league] (Pictures, on this PC only: 1164-1.jpg.)
- **1165** **Secret Traitors: keep it, change it or drop it?** "I'll be honest, I still don't understand 'secret traitors' gametype. Is it something useful or fun. Either the UI lacks explaining it, I just don't get it, or maybe it's not really a valid game type. Feel free to try to justify it and how you see it playing in a fun way."
  What it is, from its rules (start-gallery/index.js): a draft like Outlast, and one of the players (two from six up) is secretly a Traitor, who gets 2 points each time somebody else's pick goes home; it comes out at the end. In their league it and Outlast read the same, "2 still in, 35 points", both 2nd of 5. No way to accuse anybody was seen in its settings (to check), so nobody has anything to do about the secret, and against bots there's nobody to suspect.
  Recommended: out of Start a game as it is. Worth having again only as a game between friends, four or more real people: each episode everybody says who they think the Traitor is; most votes and they're caught, and the ones who said so score; not caught by the end, the Traitor takes a bonus. Never offered with bots. Their own league's is left to finish. [S to drop, L to do properly · the user's call] (Pictures, on this PC only: 1165-1.jpg.)
- **1166** **Later: go over the other shows and seasons with corrections.** "We can have a later job to go over other shows and seasons with corrections. But that can be later. For now we focus on Traitors Australian Season 3." After 1134, 1155, 1161, 1162 and 1140 are done and have held on that season: the same prompts, checks and corrections, a season at a time. Starts on the user's word. [L · data · not Thursday's]
- **1167** **Rechecking the library: cheap, whenever we like, by show, season, episode or kind of fact.** "We should run a lot of show library corrections once this is completed because it tightens up initial scored moments and episode research ... I want to make sure our library keeps accurate information. And furthermore we need an easy way for us to programmatically (and cheaply) run 'rechecks' and reviews of shows, seasons, and episodes in our library to ensure accuracy. Whether this means full run throughs or just checking individual/categorical data, we want to ensure we are providing accurate data."
  One command, and a page on the desk, told what to check (a show, a season, an episode, or one kind of fact: votes, who went and how, prizes). Cheapest first, each step only on what the one before couldn't settle:
    1. By sums, no AI, all of it in minutes: votes that add up, nobody back after going, an every-episode moment that's missing (1140), pairs that always come together (1162), one thing for nearly everybody. Run on 1,760 stored answers while 1161 was fixed: 8 were plainly wrong and 32 wanted a look. Those 32 are where to start.
    2. Against sources a program reads for nothing, where a show has them (PLAN-diy.md).
    3. A short ask about the one doubtful fact, not the episode again.
    4. The whole episode again, only when it fails several.
  It never changes a thing by itself: it lists was, now and why, and says whose points would move. Leagues' scores change only on the user's word; Survivor's three real leagues stay as they were put right. Each season keeps when it was last checked, and by which version of the prompts, so a better prompt says what's worth asking again. 1166 is this, run. Starts after the token reset, once the new prompts have held on The Traitors Australia 3. [L · data]
  - **A recheck questions or adds to what's stored, never replaces it.** On The Traitors Australia 3's first ten episodes, fresh ChatGPT answers matched 166 stored moments, but left out 47 and got 7 wrong. Swapping them in would have lost more than it fixed.
- **1168** **Investigate further: what each moment is worth, on every show.** Asked December 30, after the first round of fixes to moments and their points (branch `fair-moments`): "backlog a 'investigate further' with all the context we have so far."
    **The user's rule:** tracking more facts is good; then it's a judgement call whether each is good, bad or neutral, and by how much. So: every different fact is kept, the same fact is never told twice ("Accused at the Round Table" and "Received multiple accusations" were one fact, 1.5 points lost for it in one episode), and the points are what's judged.
    **What ChatGPT did, The Traitors Australia 3 (the initial ask three times, prices three times, the episode ask on episodes 1 to 10):**
      - The accusation pair never came back. Added moments varied from 1 to 13 a run, so two leagues on one show could get different lists.
      - Prices moved between runs: "Received votes and survived" 1, then 3; "a Traitor voted out a Faithful" called rare, so paid 3 to 4, though it happens most weeks.
      - It priced a Faithful voting out a Faithful at +0.5 and voting against the majority at -0.5, so following the crowd to a wrong vote beat being right alone.
      - "Shared the reward" went to nearly everybody (102 times in nine episodes) at 1 point, and zero votes 84 times: points for only being there. Are they worth having?
      - Episode answers: 199 moments matched, 44 missing, 25 extra. Who went home was right nine times out of nine. Episode 3 gave one Shield where the subtitles say everybody left at the end won one. Episode 5's votes disagree and nobody has confirmed either. Episode 6's shared reward: three people or all, not checked.
    **Changed since, in 5.64:** our own moments have set prices (`formats/moment-worth.js`), rarity is counted from eight episodes' results or more, points go by the person's own side where roles are secret, and a pair that always comes together is priced as one. It took Traitors totals down by about a quarter to a half, with the places nearly the same.
  **Left out of 5.64, built in 5.66 (viewers know who they are, so nothing waits):** credit for voting for a Traitor who stays. A hidden moment's name waits until they leave, but its points are in the total that night, so a point for it would give them away. It needs points that wait too. The role votes that score today can be worked out from totals the same way.
  **Also left:** zero votes, and votes survived, are both 1, so staying in pays about the same either way; a moment a mid-season rule change brought keeps its old price; the ordinary show's prices were never tried on ChatGPT (no reply, twice); Survivor 51's three leagues are held until the user says (`UPDATE prices_to_follow SET held = false;`; tried on a copy, nothing in them moves).
  **Survivor 51, tried the same day** (the initial ask, its prices, episodes 3, 8 and 11; the current list asked): 99 moments matched, 21 missing, 6 extra; who went home right all three times. Of the missing, nine are "Had an advantage used against them" in one episode, and four are worth 0. **One double:** a Shot in the Dark was answered as an advantage played as well, and for one person as cancelling votes, which would pay about 6 points for one card. The episode ask should say it's never either. Its fresh list added soft moments ("Formed an alliance", "Created a fake immunity idol", half a point each): are those worth having? The answers are in ~/.gys/notes/survivor-51-prompts.
  **To look into:** is a Traitor paid too much for most weeks' vote; do big plays outweigh being there, on Survivor, The Traitors, The Challenge, Big Brother and a talent show; what a typical episode is worth to one person on each; whether a season's winner is usually worth having; missions and shields, where answers miss most; the 13 pairs moment-pairs.js finds on other seasons.
    **After 5.66 (December 30):** built: the vote for a hidden player who stays, the two sides level per episode, the studies in the pricing ask. Left: hidden players last longer, so their season totals stay higher (16.4 to 13.8 over 20 seasons); outside secret-role shows only two season lists moved.
    **Everything times two (asked December 30: "higher number means more engagement"):** the user's idea, for them to say yes to. Doubling every price moves no place (docs/RESEARCH-scoring-values.md, section 5) and makes nearly every price a whole number; it doesn't make a big play worth more beside a small one, which is the ladder's job. The couch's own game scored by moments has roughly doubled prices already. Before building: what's paid in fixed points has to double with it (questions, side bets of 1 to 3, a race to a number), games going double whole or not at all, and prices somebody set by hand double too or stay by their choice.
    **Built, December 31 (branch `fair-moments`, migration 0559):** the user said yes. `formats/scale.js` is the one place that says how big a show's points are: every price is written in steps, and a step is 2 points. What a game scored by moments pays beside them doubles too: questions and what's staked on them, what a late answer loses, side bets (1 to 6 now) and the ones already made, a head start, a race's target, a bounty, secret roles. Sports, and games not scored by moments, are as they were. Prices somebody set by hand doubled. **An advantage that cancels votes pays for what it did:** 10 when it saved somebody who'd have gone home, 4 when it cancelled votes and nobody was saved, 0 when it cancelled nothing. It's worked out from the votes, never asked, and past episodes say it too.
    **Survivor's own finish, December 31 (the user's numbers, after research):** 3 for reaching the final three, 3 more for winning, and a point for each jury vote, whoever gets it; a finalist with none loses nothing. It's in Survivor's own rulebook as data (`momentNotes.fixed`), on the default and all 51 seasons, and no pricing of ours moves a price marked that way. The default also has the six moments Season 51 has (a Shot in the Dark played, and safe with one; mutinied; lost their vote; gave an idol or advantage away; searched another player's bag). Every other show, Australian Survivor too, keeps the finish its pricing gives.
    **Left from it:** the scoring lab under `/dev` has old numbers in its made-up games.
    **Survivor on the new prices, tried on a copy:** the one real game scored by moments keeps every final place at the new prices and at double; one early week's lead changes. Two of the three real games don't score by moments at all.
    **How:** the kept answers and scripts are in ~/.gys/notes/traitors-prompts (how/, answers-5.63/), on this PC only. Goes with 1162, 1166 and 1167. [L · data] (Pictures, on this PC only: 1168-1.jpg.)
- **1169** _Live in 5.68: every section of the list shows everything it has, what's on its card at the top included._ **Stats: what's on the cards at the top is missing from its own section.** "In the immunity section, won individual immunity doesn't show up." Confirmed from the season's own data: the four cards at the top are Won Reward, Won Immunity, Votes survived and Got an idol or advantage, and the list under them leaves out whatever a card already says (`said`, src/new/show/every/home.tsx). So tapping Immunity takes you to a section without its main stat. Every section should list everything it has. [S · first batch · stats] (Pictures, on this PC only: 1169-1.jpg.)
- **1170** _Live in 5.68: "9 of 9", out of the nights that person was at a vote._ **No votes: say out of how many.** One castaway is noted as playing a perfect game (never voted against), "however she ties with others in 'no votes' maybe there's a way to display this as a stats.. tribal councils visited might come into play." Three people have 9 nights with no votes, but out of 9, 11 and 12 nights at a vote (Survivor 51, counted from its results). So "9 of 9" beside "9 of 12", the same shape as Voted right's 7/9, with the higher share first when two are level, and never voted against said as its own thing. For any show with a vote. [S · first batch · stats] (Pictures, on this PC only: 1170-1.jpg.)
- **1171** _Live in 5.68: "9 jury votes +18", one line with that night's points once._ **A person's page lists each jury vote with all the votes' points.** "Why did [the winner] have a giant finale points wise." The 42 is right by that league's own points: nine jury votes 18, finalist 6, winning 6, immunity 6, reward 2, voted with the majority 2, no votes against 2. The list under it is what's wrong: "Each jury vote received +18" on nine rows, so it looks like 162. One line: "9 jury votes +18". And a check for every show: a night's lines add up to the number over them (src/new/face/model.ts). [S · first batch · a person's page] (Pictures, on this PC only: 1171-1.jpg.)
- **1172** _Live in 5.68: nothing's ticked where the new answer disagrees with what's there, both sides are shown, Tell players starts off, and what can't be true can't be saved._ **What's different offered wrong results, already ticked, with Tell players on.** "[That castaway] definitely didn't win immunity in the finale, right?" Right: the two immunity wins that night belong to two other people. It came back from asking again on December 30, and it also has one person winning and coming second, three people second at once, and people with no votes who had some. Nothing was saved, but one tap on Save would have put it all in and told everybody. So: whatever goes against a result that's already settled isn't ticked, and shows both sides; a contest that has its winner can't get another; nobody's first and second in the same one; Tell players starts off (now `useState(true)`, src/new/desk/results-check.tsx). [M · first batch · results] (Pictures, on this PC only: 1172-1.jpg.)
- **1173** _Live in 5.68: what can't be true waits for a person, with the reason; what's only unusual is under Worth a look. Left: votes against are counted by people, not ballots; a whole side coming second isn't checked; an episode corrected from the Episodes tab, or one answer at a time on the desk, only shows under Worth a look; the desk's what-if preview doesn't know about the hold._ **A sanity check before a score that can't be right.** "We should maybe have a sanity check built in that would prevent a clear mis-read or miscalculation that makes a player score such a high number." For every show, before an episode's results count: one winner to a contest, nobody first and second in it, the votes against people come to no more than the votes cast, a night's lines add up to its total. And a score far over the season's best so far is looked at again, with what it's made of, before it goes final (a finale's 42 when the next best all season was 19). A finale is often big for good reasons, so it's looked at again, never refused. With the one before. [M · results]
- **1174** _Live in 5.70: a minute or ten seconds either way; anything after that time is hidden again till you get there._ **The watch along's clock should go back as well as on.** "Watch along. We should be able to adjust backwards." What's hidden again when it goes back (talk, calls, results past that minute) to be settled with it. With 1131. [S · watch along]
- **1175** **Comments won't scroll in the watch along.** "I can't scroll comments in those two pictures you can see the right hand scroll bar moving but nothing scrolled on screen." The two are three seconds apart: the bar goes from the foot to the top, over about two and a half screens, and not a word moves. Alone, Reddit on all, two polls answered. Two faults: why the bar moves over nothing isn't found yet (to be made to happen first, at 412 wide); and, certain from the code, what's being said now is in a box of a fixed height that cuts off everything over it (`Run`, src/new/ui/talk.tsx), so "31 from Reddit" shows six and the other 25 can't be reached. The cure's likely the same as 1142's: one plain list, in order of time. [S to M · first batch, near the top · watch along] (Pictures, on this PC only: 1175-1.jpg, 1175-2.jpg.)
- **1176** **Head to head: who you're up against, everywhere it matters.** "The head to head leagues need some work, theres barely any indication of who your up against. That's like the best thing about fantasy football with friend 'oh I'm going up against Chris this week, he has PlayerX who's either a boom or bust! Can't wait to see'. There's so little insite to the matchups of the week." In the picture, the reveal's card for a head to head game never names an opponent. Before: who you've got this week, their lineup beside yours, the one to be afraid of (their best and worst nights). During: the two scores. After: the reveal opens on you against them. Also there: seven ties in ten games for one player, since with few people left everybody starts the same ones; a tie needs settling (the bench's points, say). With 1163 and 1164, as one design. [M · design · Fantasy league] (Pictures, on this PC only: 1176-1.jpg.)
- **1177** **Head to head: "Starting Krissy would've put you 2nd" can't be true.** Seen in the picture before: 5th, out of the playoffs, no game that week, and the bench line says one different start would have put them 2nd. It counts points; places here come from wins. In a head to head game it says whether you'd have won your matchup, and nothing in a week you didn't have one (src/new/show/reveal-slides.tsx and what feeds it). [S · first batch · reveal] (Pictures, on this PC only: 1177-1.jpg.)
- **1178** **Confidence picks: how good you were against the others, drawn.** "The confidence overview is hard to read outside of your first pick being right. There must be a visual way to show how good you were vs others." Now it's words: "Your 4th, 4 were surer". To try: one line from most to least sure for each person who went home, with everybody's face where they'd put them, yours lit. [M · drawing first · reveal] (Pictures, on this PC only: 1178-1.jpg.)
- **1179** **The reveal: how everybody else did, beside how you did.** "I think a lot of the reveal cards need some reworking to show comparisons. At the end of the day, like with fantasy football (just drawing a parallel), we want to know how others are doing while of course seeing our performance." Every game's card, not only the standings at its foot: what the others picked, started or bet, and what it got them. One shape for all the games, then each game's own. With 1154, 1156 and the ones on either side of this. [L · drawing first · reveal]
- **1180** **Betting pool: what the others bet, how sure they were, what they risked.** "Betting pool, it'd be so nice to see what others betted, see their confidence and risk." In the picture somebody makes 997 in a night, takes the lead, and nothing says how. For each player: who they bet on, how much, how much of all they had that was, right or wrong. Private until it locks, as now. [M · drawing first · reveal and the game's page] (Pictures, on this PC only: 1180-1.jpg.)
- **1181** **Betting pool: all in is a dead end, and there's nothing between 100 and all of it.** "Going all in prevents me from continuing this screen. There [isn't a] clear way for me to bet more than 100 but less than all in." With everything on the first bet, the second question still asks, with a grey "Pick an amount" that can't be tapped. So: all in ends the sheet ("You're all in", Done), the other questions waiting behind Change. And the amounts add up: chips onto the bet, as 1125 and 1135 ask, so 300 of 1,220 is a few taps. (src/new/show/bet-flow.tsx) [S for the dead end, first batch · the chips with 1135] (Pictures, on this PC only: 1181-1.jpg.)
- **1182** _Two of three live in 5.68: "Paused" whole, and no idol once the season's over. Left: the dashed box around Add your GIF (in the next one)._ **Small things in the same pictures.** Noticed, not asked for: "Add your GIF" in the reveal still has a dashed border; the bar for a watch along you've left cuts Paused to "Pa..." and sits on a row of the table; a person's page says they have an idol after the season's over. [S each · first batch] (Pictures, on this PC only: 1182-1.jpg, 1182-2.jpg, 1182-3.jpg.)
- **1183** **Known popular shows: scoring worked out by research, a show at a time.** "other shows need their own research. add a todo in the backlog for known shows having a well thought out scoring (automatic scoring will do its best to be fair, while known popular shows we can do intense research)." Survivor is the first (December 31): 3 for the final, 3 more for winning, 1 for every jury vote whoever gets it, nothing taken for none.
    **How Survivor's was done, to do again:** all 51 seasons' results scored under each idea, then 30,600 made-up leagues of three (five each, three start) played through them. Judged on: how the winner's last night compares with the best other night (30 to 12 before, 17 to 12 after); how often the only person starting the winner takes the league (78% before, 61% after, 43% if winning paid nothing); and whether it can be said in one line, with no exception in it (the user turned down "a point a vote, except if you won"). The scripts and their answers are in ~/.gys/notes/scoring-sim, on this PC only; to be made one script in scripts/dev-test.
    **What a show's pass covers:** its finish, its big plays beside being there, the moments added since, each against what makes a good player of that show. The numbers go in the show's own list, set by hand, and the automatic pricing leaves them alone from then on. Every other show stays automatic.
    **Seen already, at the doubled prices, the winner's last night against the best other night:** The Challenge 1.8 times (41 seasons), its spin-offs 2.8 to 3.3 (8 seasons), Australian Survivor 2.0 (14 seasons; the same finale as Survivor, so its numbers likely carry over). One season each of The Traitors and Dancing with the Stars is too few to say.
    **Order to try:** Australian Survivor, The Challenge, The Traitors, Big Brother, then whatever people start games on (The Amazing Race, The Bachelor, Drag Race, Top Chef, Dancing with the Stars). A number chosen this way is kept by `momentNotes.fixed` (5.67): no automatic pass moves it.
    **How the next one is done:** one short migration like 0560: its numbers by moment id, in points, put in `prices_to_follow.sets` for every season's list of that show; the app marks them chosen and its games follow (a new season of a researched show starts from its last one).
    If the show has a rulebook in the code (Survivor, The Traitors, The Challenge), the same numbers go there too, marked `fixed`, with a test like "Survivor worked out by hand" (tests/prices.test.js). **Survivor's whole list is done this way** (live in 5.69, December 31): Season 51's numbers, on the default and all 51 seasons. With 1168. [M a show · data]
- **1184** **Football: four things seen while drawing the field.** Seen by the field drawing (branch field-draw, its spec docs/design-round/field-down-spec.md), not in its build unless said. (1) Ten of the Saints' matchups, home and away against Dallas, Las Vegas, Philadelphia, Pittsburgh and Washington, come out as two colors too close to tell apart: the pair needs its second choice. (2) The field writes "0-yd return" for a punt that's downed or goes out of bounds: nothing was returned, so it says where it ended instead. (3) A touchdown that gets taken back on review looks like our mistake, and can't be said as it happens: the play-by-play we read only says how a review came out, never that they're looking. What's painted changes when the call does. (4) A couch's team logo sits on the color the team wears tonight, so a logo in that same color vanishes: a second copy of each on the team's other color, which the field drawing plans on.
- **1185** **Small ones left by the stats lane, December 31.** Seen while fixing 1121, 1170 and the points table, and left: (1) the front page's wall of posters cuts the name at the top of about 20 of its 103 posters (Below Deck and The Amazing Race among them), since its boxes are a little shorter than a poster; the poster's own shape would show every name, and changes how the front door looks, so it's drawn first. (2) Play live: "Hell's Kitchen 25, Ep 11" takes two lines and touches its Join button; the line needs room for two. (3) At 360 wide, "Could have had 39.5 points more" is cut short under Left on the bench. (4) The season table of a head to head game has a dashed line at Playoffs and a key, "Top that episode", for boxes it doesn't have: both go with head to head's new page (1163). (5) A show with no wide picture of its own still has its poster cut on a tile; none of today's has that.
- **1186** **Shared drafts have a captain, on by default; not the same one twice in a row, as an option.** The user, December 31: "Btw I think shared drafts should have the captain (multiplier on by default as it protects ties. Can't pick same captain twice in a row? Maybe not by default but it's a good twist)".
  
  What it means: in a game where two people can have the same castaway, a captain (one of your starters, whose points are multiplied) is on from the start, because two people with the same lineup still score differently unless they share the captain too. "Not the same captain twice in a row" is an option, off unless somebody turns it on.
  
  What's there now: the engine has a captain (ActiveRosterLogic.captainTimes, captainFor, setCaptain; x1.5, x2 or x3), computer players already give it to their best, the lineup page has a row for it, and "Pick a captain" is asked for when nobody has it. It's off in every kind of game Start a game offers, and the not-twice rule doesn't exist. Games already going aren't changed without the user's word.
<!-- thursday: new ones go above this line -->

---

## Dated

Survivor 51's Ep 10 airs Wed 2026-11-25. Its finale is Wed 2026-12-16.

**250. Admin's Back loops from a page opened from outside admin.** Open a season's admin page from a show's ⋯ ("This season in
Admin") or from a link, and the header's Back bounces between the season and its show for ever (the first page has no page
before it, so Back goes up and replaces it; the parent then treats it as the page before: src/new/desk/trail.ts useDeskTrail,
src/new/nav.tsx). An installed iPhone app has no system Back to escape. Found by the admin audit (admin-audit-tasks.md, worst 1),
confirmed 2026-11-22 by scripts/dev-test/check-admin-back.js, which fails today and is the test. Live in production. [S · admin]

**110. Watch Ep 10's night, the first with episode night.** *Thu 2026-11-26.* Look C, Lock in and carried lineups went live
2026-11-19 (7cfb1bb5). The morning after, check production: did anyone hit a refused move after Lock in, did Undo work, and did
the after-airtime reminder go only to people who hadn't watched? Count the `reminder_log` rows with window `'late'` for
Episodes 9 and 10, and read the push as someone who never asked for it would. A production read, so ask first. Write down what
was seen. (Takes in the old 65.) [S · tonight]

**116. The finale through research: the winner and the places.** *Before Dec 16.* **Live 2026-11-22 (645c1303, the
user's OK of the research words); what's left: Survivor 51's finale path once on the desk, before Dec 16.** A night's places by
how each finished (decision-apply.ts finishRank: knocked out, the endgame exits in the format's order, the winner last); a finale
that scores nothing goes final once a full answer is in; and the checklist says on any show with a winner: leftTheGame "At the
finale the winner and every finalist leave the game too: 'yes' for each of them.", exitMethod "At the finale the winner's is
"Sole Survivor", and each finalist's is how they finished ("Lost Final Tribal (Jury Vote)")." (each show's own exits). Proven on
the tapes (a scratch copy; the local rows taken out after): Dancing with the Stars 34's replay places its winner 1st (was 5th) and
Outlast's winner flips as finding 17 predicted; Challenge 41 on plain Autopilot ends, its finale final, the two Winners on top. The
bot asked again through Codex with the new words crowned every winner (Traitors 4, Challenge 41, Survivor 49), but Codex crowned
the Traitors' with the old words too: ChatGPT's web page gave the wrong answers on tape, and its route fails today (247), so the
words are a belt not yet proven where they matter. Production's 2026-11-21 backup: no league's places would move. Finding 21
moved to 248. [M · research]

**247. The PC bot's ChatGPT route fails: "no thinking effort 'Instant' on offer".** Asking the bot on this PC (llm-browser-api,
127.0.0.1:8765, production's fallback) with ChatGPT on 2026-11-22 failed in 21 s with that message; its Codex answered. ChatGPT's
web page there seems to have dropped the mode the bot picks. Production's first bot (the VM) answered with ChatGPT at 01:08 the
same night, so episode nights aren't at risk while the VM is up. The fix is the bot's (its own repo). [S · hosting]

**403. Our bot's ChatGPT, signed in, takes 75 to 105 s a question on the micro VM** (2026-12-05: about 42 s to load and
prepare the page, 24 s before ChatGPT starts writing; signed out it was 40 to 60 s). Ways: keep a loaded page between questions
instead of opening a new one each time, or the Arm VM. Describe waits on it until the cheaper readers go first
(PLAN-describe-anything.md). [S · hosting]

---

## Now: small and ready

**626. Tonight as the show's night, every game card on Games: the design round, waiting on the user's pick** (the redesign lane, numbered 623 until session 60 (release 1.1 took 623 on master),
2026-12-21; the user, morning: "the game cards should live in one spot… the tonight tab should be more of a show overview and
last-episode than a dumping ground for everything"; "Mock up at least 3-4 designs… pre watch, mid season, and show completion").
Mocks only (docs/design-round/tonight-r2-*.md; story https://claude.ai/artifact/B8qHdJZXAyWag12k86P9Mu): A Broadcast, B Cover
story, C The board, D The season line, on Survivor 51 as it happened and Below Deck, with the Games tab taking every card. The
round recommended D with parts of A, B and C. **The user picked A (2026-12-21, about 11:30 AM, through the main session):** the
couch-first Tonight, with B's rosters and greyed Gone faces, the final order, A's couch reactions, the stats leaderboards, a better
trivia and a top bar for several leaving at once. An A 2.0 is being mocked in motion in rfl-reddit (branch tonight-motion), from A's
plain answer line and named couch row. **The user approved A 2.0 (2:20 PM); its build is docs/PLAN-tonight-a2.md, on
tonight-motion.** The headline's case: a short caps headline with the sentence under it (the main session's call; the user can
overturn it). The five Games items noticed here are done with part 3's one card a game (names whole; no yellow on a card; who's gone
greyed, never "Out Ep 4" for weeks; the strip's "1 more move"; no white See the final buttons). **Built, all five
parts (2026-12-21, tonight-motion): the story is with the main session and the user.** On release: Survivor 51's Goes by for Danny Kilby and
Thien An Nguyen on the desk. [M · redesign]

**840 to 849. Should each of these screens exist, and where?** (2026-12-23; [STRUCTURE-AUDIT.md](STRUCTURE-AUDIT.md) has the verdicts, how often each is opened, and the reasons; drawn: https://claude.ai/artifact/E57aBZ7oa5v2cFAKJDUHNj). **Answered December 23:** 843 and 846 yes, 841 yes to its aim; **840, 842, 844, 845 and 847 not picked on 2026-12-23** ("I'm not sold on more drastic changes") and still open: bring one back when something new speaks for it (the page has changed, somebody trips over it, a neighbouring piece makes it cheap).
- **840. (Not picked on 2026-12-23.) Tonight stops at last time:** what's under the recap card is whole on Episodes and Castaways; trivia to Games; one row for the talk (the talk round's). [M · redesign]
- **841. (Yes to the aim: Josie's "what to do, what's due, and where to go"; branch `games-due`.) A show's Games tab is a line a game,** the one that needs you open; three or fewer stay cards; "Quick ones for Episode 9" unfolded. Takes PERSONA-PASS 16. [M · redesign]
- **842. (Not picked on 2026-12-23.) An episode is told in one place:** the older episode page, Previously on and Results go; Episodes you've watched and Who's seen what are one sheet. Takes PERSONA-PASS 20. [M · redesign]
- **843. (Yes, "especially 4 for consistency and predictability"; **built 2026-12-23 on `one-face`**, live once the user has looked at it: https://claude.ai/artifact/LGLHgc6xC9XBLRPELEdJ22; the five shows drawn: https://claude.ai/artifact/Vj4oCnfpTR6iQEQ7hUaChq; the first: https://claude.ai/artifact/HPkW364WLvwMoh4MaZyQJX, [one-face.md](design-round/one-face.md).) A face opens the same card everywhere,** opened on what was tapped; an athlete's too, with their position's line. Takes PERSONA-PASS 15 and 21. [L · redesign]
  - **Left over from it:** (a) The Amazing Race 39 is on the site as 26 people where its rulebook has 13 teams of two (`cast.unit: "pairs"`): each a row like "Erin & Javi" with both in `bio.two`, and the card, the wall and every list show the two of them. [S · the library's import]
  - (b) A race keeps who came first and last each leg, not everybody's place. With the whole order kept (`decides: "fullOrder"`), the card counts "Place each leg" (`castCard`'s `places`, drawn and tested, nothing gives it yet). [M · results]
  - (c) An athlete's Every game doesn't open the game, as his old log did on a show's season; and two athletes can't be compared. [S each]
  - (d) Not met yet: a jury, a way back won, a season of partners.
- **844. (Not picked on 2026-12-23.) A league's week holds your games:** Week · Standings · Players · Chat; the league's Games tab goes. Changes the tabs approved on December 6. Takes PERSONA-PASS 9 and 18. [L · redesign]
- **845. (Not picked on 2026-12-23.) Who's the best of us is one page** behind the couch's name. The user says whether winning or joining in leads. Takes PERSONA-PASS 23. [M · redesign]
- **846. (Yes; branch `home-below`.) The TV guide goes away** into the new Home's week (`home-below`: altogether under way 1; behind the TV button under way 2). Takes PERSONA-PASS 13. [M · redesign]
- **847. (Not picked on 2026-12-23.) Running a game is one page,** after the scoring round: Games you run and Results go. [M · redesign]
- **848. The small ones that need no pick:** Join and Let in on the bell's own row (PERSONA-PASS 17); one name for Get the results; a number on a draft's faces (24); one bingo card (19); faces before the filters (22); Getting it ready as one line. [S each]
- **849. The small faults seen on the way, and what nothing reaches,** both listed at the foot of STRUCTURE-AUDIT.md. The worst: the bell's "X started a poll" opens a page with no poll on it. [S · fixes]

**700 to 709. The whole app walked as two people: what it left** (2026-12-23; [PERSONA-PASS.md](PERSONA-PASS.md) has the ranked list, the scores and the proof). Create a game's own list is
[create-a-game-verdict.md](design-round/create-a-game-verdict.md), with the Games session.
- **700. The yellow button for somebody who hasn't watched yet: built** (2026-12-23, branch `persona-pass`, not released; [design-round/partway-spec.md](design-round/partway-spec.md)). Watch Episode 8 leads, or the move due before it, and "I've seen it" is beside it, smaller, on Tonight, the line
  under the bar, every show game's page, an episode's page, Your moves, Waivers, the watch along's start and end, a reveal's end and Home. **Left:** "I've seen up to…" at your own pace (each episode has its own move, and the write takes one at a time); a sport's held week looked at on a real one (its button is never yellow now, by
  the rule, not by eye); the numbers beside a choice are 707's. [S]
- **701. The reveal's "Your night": built** (same branch; [design-round/your-night-spec.md](design-round/your-night-spec.md)). After the recap, a line a game led by one sentence, places turning over, a tap to that game's slide; the last of several in a row ends on the run's. With it: an empty bingo board isn't a tap in the way, a slide
  longer than the phone says less so your row stays, "+33 for calling AJ and Alex" for "Your 1st went home", and a finale's game is told by its winner slide alone unless its own has something to say. **Left:** a sport's week keeps its own order. [S]
- **702. The watch along's field, show and sport:** one line on how you're doing where the dashes are; what each pick is, in words; the controller opening Make a game where people look for their games; "On nobody's square · 7–7" without its quarter. After the talk's redraw. [L · design]
- **703. A sport's game on one matchup, its page: built** (2026-12-23, branch `matchup-page`, not released; [design-round/one-matchup-spec.md](design-round/one-matchup-spec.md), story https://claude.ai/artifact/CDKy4F9xo3Bbka7v5xLHFR). One page
  for every kind (`src/new/sports/one-matchup.tsx`): the two teams on top, and the buttons where it asks who wins; answers saved on their tap; everyone's picks, how each bet stands while it's on, what settled it after; Help me choose
  with how your couch has done. **Left:** 755 to 757, and "Pick a few"'s own rule (680, 1).
- **704. A show's Chat fills itself:** what happened each episode, and one thing to answer, where there are only "revealed" lines. [M · design]
- **705. Placing bets, and replacing somebody: built** (same branch; [design-round/place-a-bet-spec.md](design-round/place-a-bet-spec.md)). One question at a time, the amount beside the choice, "Place this bet"; "Jelly went home. Pick someone
  new" and the free people under it, each with a number and why. **Left:** 758 and 759.
- **706. Home's first line,** if today's Home stays: what you owe or "Nothing to do", and each place with how it moved; "and 7 more games" opening those; "771 back" said to be Couch points. [M]
- **707. The numbers beside the choice:** votes against and who's left for each rival in a survival pool; your record on a question beside it; points or episodes on a draft's faces; "could reach 46" on Outlast's first tab; Season predictions saying who has the best chance. [M]
- **708. An hour or two each:** the TV guide's week as a list; Join on the bell's item; seeds and the cut line in Standings, "Scores hidden" only when some are; "What happened" under an episode's title and who voted for whom; a person's two sentences first; a running back's whole line. [S each]
- **709. Small, seen and left:** a bingo square cut at its quote ("Someone says “this is a game"); "1 team is short" without whose; "NFL Week 16 · 21 games" (a week has 16); the cast's filters adding to 24 of 22, under an empty bar; Trophy shelf's "3 seasons played" for three games of one season
  (`seasonsOf`); the write-up can tell a secret role that the points hold back; the couch's first screen for somebody alone in an older hand. `check-reveal-asks.js` still fails (681). From the cold readers of 700 and 701: on Tonight's season strip the tag of somebody further on ("Ep 13", their face) stands over a box and reads as its name; "Max: 1 still in" reads as
  "maximum"; a pool's rows count a night with no pick as wrong ("10 wrong"); a used face and somebody who's gone look the same grey; a table's tiebreak "on points" shows no points. [S]

**755 to 759. What 703 and 705 left** (2026-12-23):
- **755. A person's side on the matchup's screen can come from any of their games there:** somebody with the Eagles in one and the Texans in another shows under one of them, with no word of which game. [S · design]
- **756. A draft's and squares' rows on the matchup's list say "You're in" when it's your turn** (`matchup/games.tsx` `toDo`: the couch's read has no turn in it; a Pick'em, a sheet, Pick a few and a betting pool say what's left to do). [S]
- **757. One matchup, the small ones:** an over/under and the top passer out of fifteen both pay even money in a betting pool (the game's rule); who's hurt lists players out for the season before anybody doubtful for this game; the matchup's
  reads load one after another on a slow line; "Play it again" is still dashed. [S]
- **758. The playthrough driver's betting** (`e2e-play.js` `browserStakes`) is rewritten for one question at a time and only checked for syntax: the next playthrough with a betting pool runs it for the first time. [S]
- **759. A claim from the league's own page is still its own sheet** (league-page.tsx ClaimSheet), beside the page's Pick someone new. [S]

**681. Release 4.1's checks: what they noticed and left** (2026-12-23; docs/RELEASE-4.1.md). None held it:
- **A finished season you only watch** still asks "Seen Ep 3? Yes / Not yet" on Tonight, with no "Watch Episode 3" or "I've seen up to…" (Yes offers it). [S]
- **Channels: Show scores on a league's line** fills one game at a time (six in 1.2 s), each saved before the next shows (`scores.ts showScores`; a week's Show does it too). [S]
- **Channels: Show the score on a game past its hour that hasn't tipped off** says "Score shown" with none to show. [S]
- **Channels: two seasons of one show in the row** are both "The Traitors"; only the posters tell them apart. [S · words]
- **A sport's reveal** still says "In this episode" and "Episode 14's games": right on `release-5` ("In Week 14", "Week 14's games"). [S · words]
- **A game at your own pace whose week has been played:** `check-sports-own-pace.js` expects its lineup to stay open until you watch it; the app locks it. One of them is
  wrong. Live today. [S · which is right is a rule]
- **"This page could not be found" has no way on** (release 4.2, 2026-12-23): Next's own words, dark now, with no Home to tap. Signed in, on an address nothing answers. [S · words and a button]
- **`preview-trace-check.js`** says fantasy with the redraft change isn't previewable (4.2); what previews load is in the package and loads. Previews are off since the move to Oracle. [S · with previews]
- **A check to mend:** `check-watch-return.js` (Back to Episode 3). (`check-reveal-asks.js` passes whole, 2026-12-25.) [S]

**682. One door: what each kind of notification still can't say** (2026-12-23; docs/design-round/settings-one-door.md). The kinds are four lumps:
"New games and watch alongs" is two or three things, and a sport has no switch of its own for a start, a lead change or a final. The data lover
in the walk wanted exactly those. Needs a kind per notification in push-core and `notification_prefs`, and a shape that doesn't turn four rows
into fourteen. [M · notifications, a design first]

**683. Your record, for someone who loves numbers** (the same round; the next thing worth doing on that page). The data lover came for these and
left without them.
- **Counted today, and shown:** wins, best finish, each game with your place, how many played and your points, your record against each friend,
  Couch points by where they came from, predictions you got right, bingo lines (couch-hub.ts CouchHub `games`, `you`, `rankings`).
- **Counted, not shown across games:** average finish and points by season. Both can be worked out from `games` as the page has it, once it's
  settled how a place out of 2 weighs against one out of 8.
- **Not counted anywhere across games:** your best and worst nights (each game knows its own episodes, nothing adds them up), how often a pick is
  right (`you.called` counts the right ones; the wrong ones aren't kept beside it), and what you've watched.
- **Sports on their own:** a sport's games sit among the shows' with nothing to tell them apart but the name. The page needs them split first,
  then wins and losses by league.
- Every number stops at where you've watched, as the page does now, or a season average gives a result away. [M · a read across games, then the page]

**684. One door: small things left** (the same round):
- Holding a finger on a show's poster doesn't open its options. Both walkers half expected it. [S]
- The bell isn't on a show's own page, only on Home. [S]
- A phone keeps its read of your account up to 5 minutes, so a change made on another phone shows late on your page. [S]
- Nothing on Home says "settings": someone who doesn't know a picture is a button has no word to find. [watch for it]
- The redesigned watch along (branch watch-along) moves its sliders; Reddit comments stays on your page and must keep saying the same as it.
  [when it merges]

**685. Next's own error page follows a light phone.** Light mode is retired everywhere we draw; the page Next shows when ours can't draw at all
is still white on a phone set to light. [S]

**686. Light mode's leftovers.** `user_settings.theme` is read by nobody now (the light colours went 2026-12-23). Drop the
column in a later release than the one that stops reading it, after a backup. [S · cleanup]
**And two places still wear light's deep green and red on a plate, which has been dark since December 19** (found by check-every-screen.js, 2026-12-23): Check the
results' "In every game here" (backstage/results.tsx:253) and a scoring play in the football play log (sports/play-log.tsx:20, 99, 100). They read at 2.7:1 and 2.6:1
where 4.5 is wanted; `text-good` and `text-live` read 8.2 and 4.7. Left alone by the clean-up, which changes nothing on a screen. [XS · design]

**687. Dev checks that stop on earlier redesigns** (found 2026-12-23, none by this round): check-new-watching.js at `[data-couch-watching]`,
check-new-shell.js at `[data-poster]`, check-new-hub.js's grow part (`[data-grow]`) and "five episodes", check-new-couches.js at
`[data-foot-join]` and its two Recent changes lines; and, the same lines failing on the commit this round began from (43f750d68):
check-new-draft.js (Backstage's Start the draft jobs), check-new-backstage.js (the quick job, Games you run), check-new-plans.js (six),
check-sports-couch.js (six), check-episode-lock.js (Include Episode 6), check-face-first-paint.js (its game page, six), check-drill-doors.js (seven doors on the game page and an episode); redesign-map-walk.js's route u still taps the gear. Most are a selector
gone from the app; none has been looked into. With 665. [S each · tooling]

Found since, on a built release (the clean-up, 2026-12-23): check-every-screen.js's rows for a due lineup, sam's reveal and the quiet toast; check-questions.js at its side
bet (none since the redesign), and check-new-episode-games.js, which expects calls to close as an episode airs and a bingo card's free square in the centre (it falls
anywhere, so how far that check gets is luck).

**688. Undo after Archive all is slow on a couch with dozens of games** (2026-12-23). Looked into: it brings every one back. It does them one at a time, each
settled again: 57 took 28 seconds on a busy PC (archiving them, 13), and check-game-settings.js stopped looking after 20; it waits 90 now. Nothing on the
screen says it's working meanwhile. Few couches have more than a handful finished. [S · say it's under way]

**680. The live test of 12-22: what it left** (story https://claude.ai/artifact/7cP1tzxEKYFGS5PaJpjByX; the night's note is under 590). In order:
1. **Pick a few can't be won by picking well:** it asks who has the most and takes three names, so at most one can be right (ties aside), and both games
   ended 0–0. The recommendation: it pays what your three add up to (their points, yards), so every play counts. A scoring change: the user's call.
2. **The bell says four lines a matchup at its end** (the calls folded, Pick a few, Squares, the draft), eight for two games. One line a matchup with how
   many you won ("Raptors at Wizards · you won 2 of 5"), opening the matchup (bell-fold.ts has the calls' fold).
3. **Home says nothing of a game you just won:** the bell and the Games sheet have it. The league's folded card could ("NBA · you won 2").
4. **"0 of 3 right · Tied 1st with Sam"** on Pick a few's page with nobody right (the recap says "Nobody scored" now).
5. **A second of "Nothing scored yet" on the Squares chip** as you reach the end behind live, between two reads of the page (watch-yours.tsx, `g.held`; about two
   seconds on the dev server).
6. **Until the hourly job counts a final** your calls' game says "Settling" in the recap, while the draft and Squares are already right.
[S to M · sports]

**821. A league you've hidden shows again with your next game in it** (2026-12-23; settings, Who sees what I watch, Show by show). Its one switch sets every season of the
league you're on, and a game on a new matchup puts you on a new season, which starts open: the NFL hidden on Monday is seen again once you play a new game. Wanted: a new
season of a league you watch only privately starts private too. Ten places start a follow, so a trigger on `show_follows` (as migration 0496's) is the one place for it. And
a league you follow with no season of it has no switch there, though your sheet says it: a flag of its own on `league_follows` would hide both. [S · sports]
**What I'd do:** a list of the leagues you've hidden on your settings row, written by that one switch and read by guard.ts wherever it asks who follows what: it holds for a season that
starts later, a league with none, and somebody who plays there without following it, with no trigger and no seasons to rewrite.

**823. Trophies' "3 seasons played" counts every football team's season as one** (2026-12-23). `seasonsOf` (couch-standings.ts, your own page's number too) counts seasons, and a game on a
matchup is on its team's: two people who play a few weeks of matchups together have played as many "seasons". (The real couch's copy says 3, as many as its shows.) It wants the couch's
sheet's fold (couch/where.ts foldSports), so a standing has to carry its league. [XS · couch]

**740. Release 5's proof: what it noticed and left** (2026-12-23):
- ~~The Schedule says "Final · not seen" on a held game~~ **done** (2026-12-23), and eight more like it: one rule now (lib/sports/hide.ts `isOn`, `isOver`: a held game is on, and over, by the clock alone) for the
  order of a day's games, the yellow Watch along, a team's page (which gave its record and "Season over" to somebody behind on their own clock), its rows ("Played"), Start a game's On now & soon, a followed team's next
  game, the search's cards, Your picks' "2 hidden" and its rows, a week you're not in, "Playing alone" (which said Live and Final to anyone), and Make a game, which asks before it says how far along a held game is.
- ~~A week's page says "No picks yet" under games long finished~~ **done** (2026-12-23): "Nobody picked" once it's begun (sports/slate.tsx).
- ~~Last week's scores stay held on some screens after football's week has turned~~ **done** (2026-12-23): ten screens asked whether a game is held without saying its league, so it never aged out. hide.ts `GameMoment` now
  has to be told.
- **The older start** (start-game.ts) takes your place back on a finished season too, and only the new one's Undo is mended (start-spec.ts `placeBack`). [S, if anything still uses it]
- **`first-evening-walk.js` never ends after a failure,** and the next one waits behind it for good. [XS, test bank]

**741. What fixing 740's first one left** (2026-12-23):
- **Watch from says "Skip to the result" once a held game is over,** "Jump to live" while it's on, and its quarters open as they're played, under "Nothing about the game shows until you start". The user's own journey
  (docs/design-round/spoiler-shield-journey.md), so theirs to say: one line for both ("Skip ahead · shows the score") would hide it. [XS · a question]
- **A team's row in search goes from "Started 8:15 PM vs Bills" to its next game as a held one ends:** the server picks the next game (sports/find.ts `nextGame`), not knowing who holds what. [XS]

~~**742. The first Home of a visit still makes some cards**~~ **done** (2026-12-24, releases 5.15 and 5.16; docs/PLAN-speed.md, step 11). The job's lines on games to come and a library import put a season's cards out; the server now makes them again itself once it's quiet. The user's first look on 5.15 (3:39 PM): 0 of 37 cards to make, the page in 2.2 s.

  **Found (2026-12-24, `after-5.5`): ESPN calls the one book "DraftKings" one hour and "Draft Kings" the next,** on every game at once. The job at 9:17 and 11:17 PM said `slates 17`, the ones between `none`; on a copy of production the kept lines go back and forth between the two all season, three times in four hours on December 6.
  Each change was a change to every game still to play, so to every season with one that week and every card on it. It never showed on a copy because ESPN hadn't happened to change while anyone watched. **Mended:** a line whose numbers haven't moved stays as it was kept (sports/matchup.ts `storeEvents`; check-finals.js proves it by the
  season's version). The hourly job needs it as much as the server: it goes live there with the push to master. **Close this once a morning's first Home and the night's `moved` lines are clean.**

  **The morning of December 24, not clean:** the lines are (none all night, then rosters and finals, never `slates`), and nobody had anything to make at the switch to a release (890 worked). But the first Home, at 10:30 AM, 55 minutes after release 5.12, took about 10 s: 5 of its 35 cards and 7 of the couch page's 41 were
  to make, "its season moved" (home 6.3 s, 5.2 of it those; the couch's page 6.6). A minute and a half later the same two took 0.33 and 0.38. A season had moved while nobody was on, by the library's import (9:38 to 9:41) or the hourly job, and whoever looks first pays. **Next:** the server makes a card again in the quiet, a
  minute or two after whatever moved it; the sports part joins the warm-up beside a release (19 of 19 to make: "no such part", 3.8 s); an import puts out only the cards of seasons it changed for somebody. The bar: well under 2 s.
  **Built** (2026-12-24, branch `quiet-cards`; docs/PLAN-speed.md, step 11): all three, and the hourly job tells the site it has run. The tap that waited (Call it, 2.3 s) is mended with it. **Stays open** till a morning's first Home is fast on the live server: read
  `journalctl -u gys-app | grep -E "in the quiet|the first Home|\[timing\] (home|hub)"`.

**745. Home by cards and Home read in full disagree about a finished own-pace game** (2026-12-23, found by cards-proof.js). Watched to its end, the cards say you play on no more; the full read says you do (me/home/route.ts `gameOut`'s
`plays`, from the stored state). The cards are what's served, and are right, so it's met only when they fall back. [XS]

~~**881. A link tapped in the first half second after a page is loaded goes nowhere**~~ **done** (2026-12-23, branch `after-5.5`; found on branch `talk-round`, where the entry is). Not Next's router: the page of a phone that has kept the show guards against an answer
pushing something under the finger (kept-reads.tsx `onTap`), and it held every tap against the page as it was before the first answer (docs/PLAN-speed.md, "Nothing jumps under a thumb"). A phone that had kept nothing never had it. A tap that was meant for a link opens that link now, even
if something else has just come in where it was.

**882. The structure audit's small faults** (docs/STRUCTURE-AUDIT.md on branch `rfl-sports-l6`'s; gone through 2026-12-23, `after-5.5`). **Done:** the new Home's big number and "The season in numbers" open the season's own stat pages, under Castaways, not the older "Show stats"; the tour's last words say
where it is (Help, under your picture). **Already gone from the code:** "Nothing hidden right now", "With the couch" over nothing but Playing alone. **Left:** the poll's push goes with Talk's 853; the rest are on screens the user is being asked about (On TV, Couch points and the shelf, a face's card, Tonight).

~~**746. ESPN mends a box score minutes after a final, and we read it again a day later**~~ **done** (2026-12-23, branch `after-5.5`; Thunder at Pelicans on a made-up couch: a player's second block came in within 20 minutes of the final, so his
draft points stood 3 low). A team game somebody plays on is read again by the first hourly job past half an hour and past an hour and a half (finals.ts `SOON_MS`), then a day later as before. A mend reaches people as one always has: the tables follow, and nobody's sent
anything, so somebody holding the score hears nothing. The job runs GitHub's copy of the code, so it starts with the push to master, not the release. Whoever won is still told at the final, and a close one can still turn over within the two hours after.

**747. A few checks still ask for what's gone** (2026-12-23; most mended 2026-12-24 on branch `lean`, the rest 2026-12-25 on `quiet-small`: below). **Mended:** check-new-shell.js (its last edits not run yet), check-make-game.js (it goes in by the matchup's own door; passes), check-auction-sport.js (it
tapped twice in half a second, which counts as one tap; passes), check-sports-finals.js's Inbox line (not run yet), and check-small-print.js on master. **Left, failing alike on 5.9:** check-flashes.js's `hub-show` (a poster on a couch's Home) and the loading words it counts as a flash on Home and
Settings; check-every-screen.js's `welcome`, `welcome-guide-end`, `games-your-moves`, `reveal-sam` and `toast-quiet`. **The ones nobody was sure of** (2026-12-25, on packages of 5.19 and `quiet-small`, the routes beside them): **right in the app, and the check too:** check-seen-already.js, check-sport-live.js (its way in and Reddit's), check-midgame-people.js (11 calls of 11), check-one-matchup.js: they pass as they are; it was the PC.
**The check was behind the app, mended, passes:** check-call-prompts.js (the 409 was right: that phone had been told how it went), check-new-shell.js, check-new-watch-along.js (whole, three at once and on your own too), check-start-a-game.js (whole).
**The check was behind, mended in part:** check-new-notify.js passes to its last part, where the ask on an iPhone doesn't come; on its own (the same pick saved on the same phone) it does, so it's something the check leaves behind. check-describe-wait.js: dropping the connection never catches the ask,
and See it isn't tapped in time; check-start-a-game.js has See it working. **The app was wrong, three times:** two in 970, and the tour's Start a game step, whose light was on Home's foot, gone with its redesign (now the Games button). **Every button, 5.12 against 5.19 (check-doors-open.js):** each difference is a later release's redesign; no door is gone.
Three checks had a word break written as a backspace, so what they looked for never matched (back-season-walk.js, e2e-play.js, game-types-shots.js). **Still to run:** check-hub-sport.js on hub-i-world.js (it needs a dev server). Since: check-double-taps.js mended and passes (2026-12-24, on 5.16's package).
**The hourly job goes red once a day, at 4:14 AM:** its sweep of the old live-preview server (reminders-waivers.yml) gets a 402, Vercel being paused. Everything before it has run. Take the step out, or let it fail quietly. [XS]

**743. Twenty screens at random, read as a grandma would** (2026-12-23, after release 5.1; the pictures are on the PC that took them, .session-loop/r5/look-bots/g). Sixteen of the twenty said plainly what they were. Put right:
"show at the lock" (now "once it starts"), "1 team is short in Fantasy league" ("1 team has an empty spot in"), and a cast's "Watched Ep 4 · 10 to watch", whose dot began its second line. Left:
- **A game with secret roles opens its Players on the first challenge's numbers** ("Shared the reward 2, Contributed to money earned 15,000"), where every other game's opens on what it counts. [XS]
- **A Survival pool's Players says "Picked 1"** and nothing of who or when: "Picked by 1 of you" would. [XS]

~~**744. A game's own page takes 0.65 s longer than on 4.4, on a phone that's kept nothing**~~ **done** (timed 2026-12-25; found 2026-12-23, page-speed.js: 5.3 against 4.4, turn about, half this PC's core, 16 ms a trip, medians of six). Game 2.9 to 3.6 s.
Level: Home 4.2 to 4.5, Tonight 4.5 to 4.6, a show's Games 3.6 to 3.3, the Games page 2.6 to 2.9. The server's big read is the same; the page has 156 KB more script (2,029 KB sent, from 1,873) and starts 0.36 s later, and its last call
now brings the couch's games and an invite link too. Ask for the link when somebody goes to send it. The old design's code going should take the script down. A matchup and the Schedule weren't measured (they go on asking, so never stood still). [S]
**Weighed (2026-12-23, `page-scripts.js`):** the old design going does it. The game's page is 1,871 KB on 4.4, 2,029 on 5.5 and 1,906 with the old design out (a matchup 1,864, 1,957 and 1,835). The couch's games and the link are asked for only where Send it to someone is on the page: by whoever
is alone in a game, the person this was timed as among them. Time it once more once the old design is out.
**Timed again (2026-12-25, `page-speed.js`, 4.4 against 5.19, turn about, half this PC's core, 16 ms a trip, medians of six):** a game's page 3.7 to 3.1 s, a matchup 2.8 to 2.0, the Schedule 3.5 to 2.4. Quicker than 4.4 on all three.

~~**883. Every signed-in page brings 1.5 MB of script it mostly isn't using**~~ **done** (2026-12-24, branch `lean`; docs/PLAN-speed.md, step 10): Home 1,933 KB to 1,450, a game's page 1,930 to 1,507, a matchup 1,858 to 1,374, a show's tabs 1,843 to 1,570. Start a game, a sport's live view, Make a game,
a game's settings and a show's watch along come once the page is quiet, or as they're opened (`check-later.js`). Left: the game rules' schema and words, 310 KB before zipping, on every page. [S]

**677. Release 5's merge: what it noticed and left** (2026-12-22; the redesign, the sports redesign and Play over release 4, branch `release-5`). Each was there before the merge, on one branch or live:
- **A sport's game on one match-up opens as "Week 12 picks"** (a Prop sheet, Pick a few, the Betting pool) until its questions have come, then takes its own name: game-page.tsx `slatePending` titles every
  one-week game as a week's picks while it waits. The game's own read already says which it is (`page.questions`, the two teams). Live. [XS]
- **An episode behind, a pool's Picks opens on the wrong night:** My pick is about Ep 6, still to watch, and Picks opens on Ep 7 with "You: Not yet" (league-page.tsx ResultsTab, `ahead`). [S]
- **An episode behind, a sport's page says two things of the same waivers:** "Add/drops open after Episode 6" over "Waivers open until 8 PM tonight" (your-move.ts's `lanes`, the season as they've seen it, beside the week
  that's open). [S]
- **A guillotine that cuts every two episodes or more says nothing of its next cut** until that episode is in the game: game-twists.ts `nextCut` stops at the last episode the game holds, not the season's. "1st" stood
  alone on the plate. [S]

And at the second join (2026-12-23: part 21, the live test, release 4.1):
- **A show's game some of the season's people are in** (one tribe, say) counts everyone who's scored among its people, on its page's row, its table and a tap on a name: week-view.ts `castWeeks` adds whoever has a moment.
  A sport's is right. [S]
- **A game at your own pace ends its reveal on white buttons** (pace-plate.tsx), where every other reveal's one way on is yellow. [XS]
- **A week's picks read which games had begun by themselves** (answer-points.ts `missedGames`): one more trip in a row on each. [S · speed]
- **Channels says one line of how you stand,** so the rest of a long one is left out ("Riley needs 29", after "40 points to the finish"). [XS]
- **A Betting pool's page counts its bets as one question:** "Your answer · 1 question for Cowboys at Giants" under "Everyone answers three questions" (game-page/model.ts reads `sheet.of`, which a bank has at 1 for
  "place your bets"); the Games sheet says "Place your bets · bank 500". Gone from its own page with 703; Tonight's row and the strip still read it. [XS]
- **A one-week game's Standings cut a first name past about nine letters** with half the row empty beside it (game-page-parts.tsx SeasonGrid, the names' column at most 108 px). [XS]
- **A week's picks made from the games' cards** (week-picks.ts) still take one at a time: a second card tapped while the first saves is refused, with a word. On the week's own page each is kept (d919801f4). [S]
- **A sport's one-game game says its kind twice over its options:** "Squares · Cowboys at Giants, Week 12" over "Squares · Cowboys, 2026 season" (game-page.tsx OptionsSheet), and "Your weeks" where there's one game. [XS]

**673. Results looked up by themselves: what it noticed and left** (2026-12-22; src/lib/server/watched-results.ts):
- (An answer that couldn't tell counting as one that says it didn't happen: done for new answers, 2026-12-23, PLAN-results-settle.md. The next three are
  what it noticed.)
- **Questions a look can't answer the same way twice.** About half of what couldn't be told looks like the question, not the sources: whether "Won the Mission", "Won the
  Daily Challenge" and "Shared the reward" count a whole team's win is said nowhere, so one look says yes for everybody and the next "unknown". The Challenge 42
  has the second in for the whole team in four episodes and out in three. "Became a team captain" is answered of whoever is one. Say it in each question, as
  2026-12-15's fix did for picks (rulebook-compile.js). [M · research words, so the user's to see]
- **A look taken weeks on can say what a later episode told.** The Traitors 5's Episode 7: one answer named who had won the power, which the show kept for
  Episode 8. What people hold is asked for "only what has aired"; the moments aren't. [S · research words]
- **What nobody can say about a vote reads as an answer.** A missing ballot is the same null whether nobody knows it or the person had no vote (they'd given it up),
  so a wrong ballot from another answer stands. Two of Survivor 51's three wrong ones. [S · a question of its own, or "no vote" as a choice]
- **While the clock looks one up, Fill in what happened's card says "We'll tell you as each one comes in"** (src/new/show/recaps.tsx), and it
  tells nobody: they never asked. It shows only while one's going. [S · words]
- **The Inbox has no tag of its own for one it couldn't find:** it wears "Research", the tag a missing run wears (src/new/desk). [S]
- **Home says nothing while a show gets ready:** the poster's no-signal card and its Getting ready tag (getting-ready.tsx NoSignal) went with
  the posters, and Channels' poster has neither. The show's own page still says it. [S · with the hub's redesign]
- **A write-up isn't in the clock's `next` until its episode has ended** (episode-recaps.ts recapPlans plans only what's aired), so when nothing
  else calls it comes with the next check-in, up to six hours on, where it's meant to come two hours after. [S]

**674. The odds on the calls: what's still a little off** (2026-12-22; docs/design-round/midgame-calls-build.md, "The odds by the part of the game";
`node scripts/dev-test/call-odds.js --by=window --habits` measures all of it):
- **The home side's answer pays, wherever a call's between two names** (who scores next, the 2nd half, one player against another): 2 to 4 in a
  hundred likelier than it's said. Always taking it made 11% of what was staked on the 925 asked in 2025 and 6% on the 8,063 that could have been,
  about 7 points a game; it was so before. A home edge learned for each stat was tried and didn't hold from one half of the season to the other.
  One shared by the three stats (3 or 4 in a hundred of a player's yards) did a little better on most of it. Wants 2026's games too. [S]
- **The likelier of two receivers in the 2nd and 3rd quarters** comes oftener than it's said (59 said; 68 and 66 came): whoever's ahead stays ahead in
  a short window. **Of two passers,** less often (59 said, 54 came). [S]
- **A runner's yards in the 4th quarter:** 50 said, 41 came, of 386 that could have been asked. Barely past chance. [S]
- **One season is all it's fitted on.** Runners made 93% of their projections in weeks 1 to 9 and 102% in 10 to 18, so odds from either half are about 9 in
  a hundred off on the other. The live fit has both. Fit it again with 2026's games once the season's over. [S]

**672. Release 4's checks: what they noticed and left** (2026-12-22; docs/RELEASE-4.md). None held it, and the first four are live today:
- **A finale with many people runs off the reveal:** The Challenge 42's has nine, and the last two's names are under the progress bars at 390 x 844
  (reveal.tsx VoteCards). Five won, and one is shown as the winner with the others "2nd" to "5th". [S · design]
- **A team's name is cut in What happened** ("ORANGE TE..."), beside its five faces. [S]
- **Five winners on the Episodes tab** are "5 people" over a big empty green plate, their faces small at its foot (record/pieces.tsx). [S · design]
- **The Traitors 3's Episode 1** has 30 results that were out turn into questions the next time everything's settled. No game counts them. [S · see what they are]
- **`time-taps.js` waits 40 s for three games on the Games tab** and stops on a busy PC. [S]
- **Someone with no picture:** two side by side draws the name over their stand-in letter, and Together's reveal puts a two-word name in a square
  too small for it ("Johnny Bananas"). [S]

**671. What the speed work noticed and left** (docs/PLAN-speed.md, 2026-12-22):
- **Someone behind can see that a later exit was taken back:** when a fix takes out who went home in an episode they haven't seen, Home's "Set your
  lineup (1 empty slot)" becomes 2, and a game says somebody else's lineup is or isn't whole. Release 3's code does the same (`fix-rounds.js
  --only=behind`). It names nobody. [S]
- **Whoever runs the games has every correction read whole on Tonight:** 244 KB from the database for Survivor 51's last hundred
  (rulings.ts couchCorrections), where who, what and the points would do. [S]
- **A season's rulebook is read whole by most calls** (43 KB, once each): kept while it hasn't changed, as the record's results are. Everyone who
  writes to one would have to be looked at first. [M]
- **`check-sports-live-points.js` no longer runs:** its draft of three a seat fails against today's season game. tests/sports-live-lines.test.js
  covers the wait; the points as a game is played have no check of their own now. [S]
- **Reading a game's spec (`gameOf`) is about a tenth of what's left of a page's work:** worked out afresh each time it's asked. Kept by the
  settings it was read from, it would need every writer of settings to say so. [M]
- (The Games tab's nine pages fetched for nobody: done, PLAN-speed.md step 7.)
- **The couch's games send every member of every game** (32 KB from the database for 63 games, on the Games tab and Start a game): enough would be
  who's on each by id, and the names once. [S]
- **Checks that fail on release 2 as they do now:** check-shared-seats (2: a couch point for a team's
  place), check-questions --api (2: side bets went), check-moves-run, check-new-reveal and check-own-pace-lock-in (Tonight's new strip), check-show-back (`data-night-line` is gone),
  check-new-shell (the hub's poster link), check-phone-back's five of classic, and check-tune-in's slow show (a kept page opens it at once). [S]
- **Sports results are still 29 trips in a row** (0.6 s live), the slowest read on Home: a game at your own pace is read before the others'
  cards are looked at. [M]

**644. A sports season's reads, faster still** (2026-12-21, after the user's "it took awhile to load in" on a week's picks). Fixed that night: each
write of a game on had every read of the season fetch all of its box scores again (score.ts movedRows now reads only the games that moved;
scripts/dev-test/time-sport-reads.js times it and checks it says the same). Left, from the live server's own `[timing]` lines that evening:
- The trips in a row, Home's sheet moves and the wait for ESPN's newest play: done on branch `speed` (docs/PLAN-speed.md steps 3 and 5,
  2026-12-22). A week's sheet is still read whole for Home while a game on its season is being played, in about half the trips.
- **Two yellow Joins** on a week's picks for someone not playing while it still takes players: the page's own card and the sheet's line. [S]

**655. Twelve players** (the user, 2026-12-22: the sizes the app is tested at are alone, computer players, a few, twelve, and a crowd by public link). Sports: done on a matchup's picks, a week's picks, a season's table and graph, Squares, the watch along's row and door, the bell's and the rows' sentences (lane 6 part 65). Left: the reveal's ladder (with the redesign lane's merge), a categories week's door and the bracket (parked). A crowd is a round of its own.

**643. Mid-game calls, later: how often by who's watching** (the user, 2026-12-21; **points on them are built**, 2026-12-22, on `calls-points`: docs/design-round/calls-points.md). The picked look
(docs/design-round/midgame-calls.md, story https://claude.ai/artifact/9eRXh33fGBz29DS5BkG7QR) is
built on midgame-v1 for everyone on a couch: the graphic that slides out from under the field to ask, the Calls row to watch it, about 12 a
game (docs/design-round/midgame-calls-build.md: what lives where, the odds, the numbers). Left:
- **How often, by who's watching:** "We should later consider something more dynamic based on how many people are watching, you could always
  dismiss or ignore." Alone or with bots, more; a couch that's making its own calls, fewer (it already waits 10 real minutes after one). [S]
- **The chip on the other bets:** `src/new/ui/chip.tsx` is the sign for "points on it", and knows nothing of the calls. The betting pool and
  its bonus bets could wear it: what's on an answer (show/answer-controls.tsx, the bet's own control), everyone's bets at the reveal
  (reveal-slides.tsx, your-answers.tsx), its bank (game-page-parts.tsx). Any amount goes on a bet there, so the colours need their own rule
  (its three kinds are half, a tap's and double), and four digits don't fit the disc. Not changed on purpose. [M · design first]
- **Points on a call a person makes:** calls-points.md says what it would take (its odds kept, a bet beside each answer from the four places
  one's given, what's left read there). [M]
- **An invitation to make a call** ("Ask Casey and Sam?"), drawn in the round and not built. [S]
- **A player who leaves the game** should call his number off. [S]
- **Noticed, left alone:** answering a call a *person* made still joins their game, which tells its players "X joined" by push and bell
  (couch-joins.ts notifyMemberJoined), 12-21; the app's own calls no longer do. And scripts/dev-test/check-strip-calls.js opens the live
  view by a door that's gone (`[data-game-live] button`), so it stops at its first step, as it did before this. [S]

**670. What the show calls people: what it noticed and left** (2026-12-22; decisions.md "One name a person", src/lib/server/goes-by.ts).
None holds the release:
- **Kween Kong** (The Traitors, Australia, 3) reads "Kween". The show uses her whole name, and an answer that gives a whole name back is
  taken for one that says nothing (what keeps a lazy answer out). Typed once on her desk page (Override, Goes by), which takes a whole name
  now, it stands for good. [S]
- **Fix has no box to type a name in**: "Who was it?" is a wall of faces. Whatever sends one may say the show's name ("Kilby": the server
  finds him), so a box there would only need drawing. [S · design]
- **A pool's Every pick** centres each square's face and name on purpose, so a face with two lines under it sits 6 px higher than its
  row's. Held to the top, every short name would have the gap under it instead: with the grid's own pass, below. [S · design]
- **Hide names on Reddit** covers every part of a full name and a nickname in quotes (name-cover.ts), so "Kilby" is covered; not a name
  that's in neither ("Boston Rob"'s "Boston"), nor one of two letters ("CT"). /api/reddit/episode can send `goes_by` with the names. [S]
- **A pool's grid of picks** still cuts one long word to its 33 px square (game-page-parts.tsx Tile, games-pfd's named gap: "Sharonda");
  two words take a line each now. [S · design]
- **Someone who joins a cast after its second asking** isn't asked about: their desk page is the way. [S]
- **Titles in the condensed caps run together** ("COUCH CUPDRAFT" on the draft room's bar): the face's space is that narrow. A page
  title's words stand .14em apart, and names' do now (globals.css `--name-gap`). Given to the whole type (`type-caption`) it would fix
  them all, but not for free: over 21 pages at 390 nothing wraps, Settings' "Your phones and computers" is cut, and the words beside a tag
  move 2 px on 8 of them (the due strip, Home's plate). A look over the type's own pass, the draft room's bar first. [S · design]

**652. Release 2.1's check: what it noticed and left** (2026-12-22; docs/RELEASE-2.1.md). None holds the release:
- **Mid-game calls:** an answer is yours to change for three seconds (it was two), still short for a slow reader (use-midgame.ts MINE_MS); the first to
  answer sees the others' only at the result; computer players still answer for up to two minutes after a friend joins (useWatching's 120 s).
- **A write that waits on a refetch after it** (league-page.tsx setStarters: the save, then every read again) shows nothing meanwhile: its
  button should be a `Btn action`. [S]
- **Home kept across an airing** says "by Wed 8 PM" until its read lands: HOME_READS have no `until`, as the shows' pages do. [S]
- **check-contrast.js can't see a ground drawn as a sibling** (a team's colour), so light mode's list is mostly that.

**651. Release 2's check: what it noticed and left** (release 2's check, 2026-12-22; docs/RELEASE-2.md). None holds the release:
- **Say why an own-pace game or Bingo isn't over, and let whoever runs it end it.** One person who stops watching keeps the end from
  everyone else, and that's right: they can still change who won (the main session, 2026-12-22: don't stop waiting after a week). Home
  says "You lead · still waiting on 1 more" (couch-hub.ts stillWatching); the game's own page and the bell should too ("Riley leads ·
  Joanna still has to watch Ep 9 on", a name only for someone who shares where they are), with an "End it now" for whoever runs it. Ask
  the user before building. [M · own pace]
- **Speed:** RELEASE-2.md's "What's next: speed" has the numbers read by read. The main session starts a lane on it.
- **A stage with playoffs, inside a game in stages scored by points:** a seat out of the playoffs is asked for nothing, though its points
  still count to the overall (seat-done.js; WaiverLogic.doneProblem and movers). The stage's state knows its parent's id, never its
  overall: store the overall on the stage when it's made (engine-lab.ts, change-stages.ts) and skip the rule there. No game has one;
  Randomize's redraft can make one. [S · engine]
- **A Traitor's secret told by name in two places still** (production has both): a vote on a new moment lists who did it earlier
  (moment-votes.ts:123, manage/moments.tsx:181), and a question settled by a secret moment ("who did it": game-spec/answers.js:389, 944)
  names them. Use episode-view.ts telling. calls.ts:67 keeps its own older rule: it names nobody. [S · secret roles]
- **Call the finale early reopens** if the season grows by an episode after it locked, with everyone's answers already shown: the lock is
  counted back from the finale each time (AnswerLogic.closesAt). Keep the lock's time once it's passed. [S · engine]
- **The bell's repeat after 30 days:** its rows, and their keys, go after 30 days; an ending within your mark isn't told again now
  (gameEndRow's `was`), but a night's row read again a month on still could be. [S · bell]
- **The bell is quiet on a finished season watched at your own pace** (production too, for a pool's night): The Traitors 3's Episode 6
  revealed on a copy of production, ten games, wrote one row. gameNightRow takes a game whose season has really ended as on its last night
  (`(lastEpisode(state) ?? seen) <= seen`, and lastEpisode is null to the season's end), whatever episode you're on. gameEndRow's reading
  is right (`?? (seasonEnded ? latestWithResults : null)`): use it in all four places, then look at how many rows ten games make. [S · bell]
- **The calls after an episode load a beat late on Tonight:** useCallsBefore isn't a kept query, so it can't start with the page's other
  reads (tonight/body.tsx useBodyReads). [S · tonight]
- **Home's header at 390, signed in with no couch:** the Games button touches the logo's last letter (production too). [XS]
- **check-new-hub.js** stops at By the numbers, Previously on and the trophy shelf's older steps ("five gone, one a week"; "grows with
  you"): screens from before this release. [S · tests]
- **An auction draft** comes back with the bidding room: revert 1fde9eeb, and undo 265949ac's two lines for it (the bench's analyze.cjs
  BIDS, baseline.json's hash). [lane 7] Done where release 2 meets redesign (2026-12-22): a show offers it, a sport doesn't
  (schema.js SPORT_WAITS; tests/auction-offered.test.js). The bench plays a show's and lists a sport's as waiting; `BIDS` put back plays one.

**650. "Who has more rushing yards?", between two named players: screens still to look at** (the hotfix of 2026-12-21, hotfix/ask-people).
A matchup's most question whose two are projected too far apart now asks who has more of a closer pair (src/lib/sports/ask-people.ts), and
the engine settles it between those two alone (`settle.of` a list of provider ids: answers.js standingIn). Proven on the server's own path
(scripts/dev-test/check-ask-people.js) and the panel read as text, not in a browser:
- **At 390 on a real game:** More picks before kickoff, live (both plates now have their own yards, leading their side or not) and at the
  final; the watch along's chip (its place is among the two); the game's own page (only the two faces offered); the result's push. [S]
- **A starter ruled out late can leave his stat unasked:** the projections are kept six hours (projections.ts KEEP_MS), so until they're
  read again his back-up has none, and the question is left out rather than asked of a third-stringer. A shorter keep in a game's last
  hours would close it (one ask of Sleeper, ~2 MB). [S · hosting]

**660. The Episodes tab shows one of your teams** (its check, 2026-12-22; docs/design-round/episodes-tab-check.md). "Your team", the white edge and
"to you" are the first of your games that scores by moments. Someone in a lineup league and a best ball on one season sees only the first; the others
are in "Your games that night" and on a moment's "What it was worth". A small choice beside the game's name, kept on the phone, would do it: its own
design. The couch has one such game today. [S · redesign]

**661. No way to say an episode had no Reward challenge** (the same check). "Reward: no winner recorded" stays for good on a week that had none. It
needs a result of its own ("There wasn't one", beside "Nobody went home"), that no game scores. [S · redesign]

**662. Faces from waist-up photos are small on the Episodes tab** (the same check): Below Deck's cast in the picker and the vote. A crop that knows
where the face is, for every small face in the app. [S · redesign]

**664. "Here already" in Add can leave whoever runs a game stuck** (found 2026-12-22). "When did Ori go home?" opens Add on that person; if the season has the exit
and only the game lacks it, Add says "Here already". It should offer Make every game match. Rare: the sync brings a game in line by itself. [S · redesign]

**666. Release 3's merge: what it noticed and left** (2026-12-22; `tonight-motion` and `episodes-round` over release 2.1). None is wrong on a screen:
- **The fixes aren't in the backup** (scripts/backup-common.js): `result_fixes`, `result_fix_people` and `result_opinions` (0492). What a fix changed is (season_decisions, league_changes); who asked, and why
  it was settled so, would go with the database. 652 has the same for the mid-game calls. [S]
- **One door by two names:** "Devin's season" on Episodes and "Everything Devin did" on a stat and in his sheet open the same page. Both were approved, each in its own story: the user's word. [XS]
- **The installed app's own Back, with nothing behind an episode the bell opened,** goes to the tab first and Home on the next press (routes.ts upFrom takes `?page=` for a page pushed over the tab, as a
  sport's still is); the header's Back goes Home. [S]
- **Castaways and Episodes each work the season's facts out more than once in one call** (`seasonFactsFor`, for the stats, every stat and the record): for the speed lane, with BACKLOG 651's. [M · speed]
- **Home opened again within a minute isn't asked for again** (its reads' own minute, as it is live): a show's pages are, however lately they were kept (kept-reads.tsx `putBack`). [XS · speed]

**667. Fixing a result: what the long checks found and left** (2026-12-22; release 3; scripts/dev-test/fix-rounds.js, check-result-fixes.js). What they found that was wrong for a person is fixed; these stand:
- **A result decided on the desk held an older episode's other results back too** (The Traitors 3, live now): fixed on branch `settle-by-hand`, not in release 3 (PLAN-results-settle.md, "Two looks after final"; check-settle-order.js).
  Before it merges: read on a copy of production which of Survivor 51's Episodes 1 to 3 were decided on exits only.
- **An episode with only who went home in stays early, however many moments people add to it** (season-decisions.ts `momentsFixed`): it's final once its full results are in, or from the desk. A couch that types a whole
  episode in on the Episodes tab has no way to say that's all of it. [S · design]
- **A waiver week that ran while a wrong fix was in** isn't run again when the fix is undone: whoever got whom by it keeps them. [M · needs the user: run it again, or say so]
- **The desk's own Undo of one result, or of several at a time** (desk-facts.ts `restoreFact`, `restoreFacts`), puts back what it found without looking for a later change, as a fix's did (results-check.ts `restoreFix`,
  fix-write.ts `heldOn`). Site admins only. [S]
- **The desk takes only the format's moments** (Check the results, a result's own page: `choices.events`), not the ones only the season's rulebook names (Survivor 51's lost votes), which the Episodes tab takes now
  (rulebook-entry.js `storedNames`). [S]
- **A rulebook read back from an older format** (The Traitors US, no couch's) lists three moments worked out from how someone left; picked in Add, they're refused in those words. Don't list them. [XS]
- **What a change in one game would do, asked for as the change itself is sent,** can answer 500 (`league_rulings_pkey`, fix-here.ts): the change goes through, and nobody is shown it. [XS]

**669. Fixing a result: what the last checks before the release noticed** (2026-12-22; scripts/dev-test/fix-rounds.js on copies of production). None stops anyone:
- **"Sole Survivor" added in the middle of a season ends the game,** and its Undo brings back the next episode and its lineups but not the waiver claims people had saved. Ask first when it isn't the finale (the other ways out don't touch the week). [S]
- **Undoing someone's exit can forget that a replacement was already taken for them** (state-logic.js `removeElimination` clears `replenishClaimed`), so that player is offered another. Rare: the exit has to be wrong, and undone after the replacement. [S]
- **"Lineup set" can show to someone behind** for an episode past their mark after a fix there. [S]
- **A fix by hand lists pages under "By hand, by you"** that nobody read for it. [XS]
- **"Changes to this episode" can say one fix twice** ("Got no votes" as Fixed, "Zero votes at Tribal Council, added" as Corrected). [S]
- **The Traitors 3 says "Fooled faithful" about people still in:** its rulebook marks no moment as a secret role's, so nothing holds it back. Its viewers know who the Traitors are from the start, so it gives nothing away there; a version of the show that
  keeps them from its viewers would need the mark (rulebook research). [S · check the other Traitors seasons]
- **At 320, some names on cards break** (the redesign's pass at 320 takes it).

**668. Tonight asks for the Episodes tab's reads on every visit** (2026-12-22; record/ahead.ts, release 3). About 1.1 s of the live server each time by PLAN-speed's formula, opened or not, once a minute at most. Only when the phone
has none kept, or the season has moved since, would spare most of it: with the game pages' own reads ahead, which the speed lane does. [S · speed]

**665. Seven old dev checks stop on earlier redesigns** (2026-12-22; docs/PLAN-episodes-tab.md, "The old dev checks", has the list and the counts). Their Episodes parts
pass. What stops them: Castaways' old views and the Games card's Rules (check-new-show), the hub's old rail, watching line and couch rows (check-new-streaming,
check-new-watching; check-where-everyone goes in by today's doors since 2026-12-23), Tonight's Up next (check-tonight-up-next), Tonight's bingo rows, a free centre square and calls that stay open
(check-new-episode-games), the game page's doors (check-drill-doors). [M · redesign]

**625. Release 1.3: what its work noticed and left (release prep, 2026-12-21; docs/RELEASE-1.3.md).**
- **An animal whose body is its ground's colour reads weakly at 30 px:** on Squares, sam's tiger on his orange is mostly its white face.
  The brief puts each animal on the person's couch colour. A thin ring, a lighter ground under the drawing, or the default skipping an
  animal that matches the person's colour would all help. A design call for the user. [the redesign lane]
- **Someone outside your couches is drawn as their id's animal:** their choice is never read (no read carries faces past your couches),
  so a picked animal or a picture doesn't show for them. It's rare (a game's players are its couch's), and it was the same before 1.3.
  A read that carries a stranger's face would close it. [S]
- **Someone on two of your couches has one animal for you,** resolved across everyone on all your couches. A person on two couches
  could be one animal to a viewer on one couch and another to a viewer on both. Each couch is still one animal per person. [note]
- **Other people's faces never actually waited on the home read in the pages walked** (Home, Settings, a game page all hold their
  skeleton until their reads are in), so the quiet block is a safety net there. Any page that shows people before the home read now
  draws the block, not a guess.

**624. Release 1.2: what its work noticed and left (release prep, 2026-12-21; docs/RELEASE-1.2.md).**
- **The watch along's cast card still reds a finalist at a finale:** src/new/show/live-cast-card.tsx reads "out" from Score it's live
  `left` set and the session's `gone`, with no finish, so on finale night everyone who leaves is a red Out, greyed. It should take
  lib/game/exits.ts's rule (the format's end-of-game exits) as Tonight, the episode page and the reveal now do. [the show lane]
- **A finale's places come from two orders:** an exit's `place` (episode-view.ts outsOf) counts back from placementOrder, while
  finishOrder (state-logic.js) orders the finalists by jury votes. They agreed on every frame here; a finale filed out of order could
  show 2nd and 3rd swapped on the tags. [the engine]
- **Survivor's fire-making loser stays Out** (finishes 4th): its rulebook's waysOut says `means: 'out'` for Lost Fire-Making. If the
  user counts fire-making as reaching the end, it's a rulebook change (`finalist`), not code. [the user]
- **There is no display name apart from the sign-in name:** the couch sees the username (profile.ts: one name). The sheet now says so
  ("Your couch sees it, and you sign in with it."). A name the couch sees that differs from the sign-in would be a data-model step
  (seats, chat and every face read the username today). [the user, if wanted]
[S · release 1.2's leftovers]

**623. Release 1.1's checks: what they noticed and left (release prep, 2026-12-21; docs/RELEASE-1.1.md).** Fixed on the cut: a part
game's final kept without its plays now heals at its read again (a28f838f), and three checks (311ebf85, a28f838f). Left:
- **The sports lane's backfill header needs a28f838f's words** when redesign-sports takes this branch in: scripts/backfill-part-plays.js
  (5567bb65) says "the hourly job heals a final it reads again (within 25 hours of keeping it)". Before a28f838f no read again healed
  one, and after it the daily job heals any final of the last 30 days at its next read again. [the sports lane]
- **redesign-map-world.js's `down` leaves riley on Sports scores: Straight away** after `sports-push-check.js --calls`, though the
  check's header says the world's down takes it away (zt_nd_riley is new-fixture's, which stays). Release prep put it back through
  the profile route. [the sports lane]
- **check-sports-tape.js never reaches saveFinals' read again:** its finals are kept on today's clock, so none is due. A step with
  `now` past RECHECK_MS would cover the branch a28f838f changed (check-part-settle.js covers it today). [the sports lane]
- **Two old lint errors in src,** unchanged since 2026-11-15: src/components/ui/use-sheet-swipe.ts:40 (react-hooks: "This value cannot
  be modified") and src/lib/game/formats/format-timeline.js:22 (a `require()` in the engine's CommonJS). [S · whoever next touches them]
[S · release 1.1's leftovers]

**622. Lane 7: the open cells of the 14 kept tiles** (the redesign lane, sessions 49 on, 2026-12-21; the user, 12:35 AM: keep
designing the game types and modifiers out overnight; the list is docs/design-round/l7-open-cells.md, `node scripts/game-types-grid.js
open` rewrites it from the catalog). 543 open at the lane's start (348 missing, 186 partly after part 1: 534; after part 2: 512; after part 3: 500; after part 4: 465; after part 5: 433; after part 6: 397; after part 7 (2): 388; after part 8: 381; after part 9: 368; after part 10: 352; after part 11: 347; after part 12: 316; after part 13: 221; with lane 8's parts 1 and 2: 188; after part 14: 168; after part 15: 147; with lane 8's parts 3 and 4: 59; after part 16: 0; the cells outside the list, 94 to 50 after part 17). From part 13 the grid is split with lane 8 (the main session,
2026-12-21): this lane has the bell and push, Home's plate and strip, and the Games row; lane 8 (C:\\Users\\conor\\rfl-release, branch
grid-8) has the reveal's slide, the watch along and the game page.
- **Part 21 done (session 71): a sport's auction, its engine by position and its sheet, on in Start a game for the NFL, NBA, MLB and NHL; a full-width button that grows with its words** (decisions.md "Lane 7, part
  21"; no cell of the grid moves). That was the last of part 18's order: what's left of this lane is small, below and under each part. Left from it:
  - Hockey's auction was proved by the engine's tests only: ESPN gave no leaders for the NHL that night, so nobody has looked at its sheet with numbers. `draft-rooms-shots.js --only=bids --league=hockey/nhl`. [XS]
  - A category or roto league's auction has no prices of its own: castValues scores by points, and there are none, so every price is an even share and computer players bid flat. [S · cast-values.ts, the sports lane's]
  - Soccer's tile stays held until its sheet has been looked at (eleven places, one of them any outfielder). [S]
  - A player's card says "On nobody's team · 0" in the game before it has started, on every sport's draft. [XS · cast-sheet.tsx]
  - At 320 px a long name is cut in the players' list (every list of players: pick-list.tsx PlayerRow). [XS]
  - Keepers with a sport's auction: the engine counts them; the sheet doesn't show their places as taken. Nothing offers the two together. [S]
  - With no numbers, Fill it for me bids the same on a kicker as on a running back. [XS]
- **Part 20 done (session 70): twelve people on Tonight, the couch's chat, a planned night and the draft rooms, one colour a game, a guillotine's cut by what the engine cuts by, and a season call's count kept till it
  locks** (decisions.md "Lane 7, part 20"; no cell of the grid moves).
  Left from this part:
  - The market's slide says "Team up $15 from $100" and never what moved it (carried from part 19). [S]
  - At 320 px the matchup's reasons are cut ("Receive…") and the other games' records stand a word a line (carried from part 19). [S]
  - Your profile, Backstage's lists and a game's invite still mark a game by its kind's colour, not its own. [XS · game-mark.ts knows only the show that's open]
  - The order in Draft settings is faces with no names; the page behind it has both. [XS]
  - (Done, part 21.) A large phone text (200%) still cuts what a full-width button says. One given its own height (`h-12`) still does. [XS]
  - Who's seen what says "Watching Episode 6 now" for anyone whose watch along is open, before it airs too; Tonight waits for it to be out. The fixture put them there; a real one can be early by minutes. [XS]
  - A cut after a night nobody went home, set to skip it: the next one is still said for its own window. The engine agrees. Not shot. [XS]
  - Not shot: twelve on a couch where several watch together (one clock for all of them); more than twelve.
- **Part 19 done (session 69): the twist as a move, timed drafts, level places, one person in a game, and light, 320 px and 200% text on the cards and the page** (decisions.md "Lane 7, part 19"; no cell of the
  grid moves). Next, in the order's numbers below: 4 (twelve on Tonight, the chat, the people sheet, the draft rooms), then 5 (the sports auction).
  Left from this part:
  - **How you'd have done last season, alone:** "25 points" has nothing outside your own season to stand beside. A finished game of the same kind by the same person is the comparison; it needs a read that finds it
    (the hub's: the speed lane's files). [M]
  - Alone, a pool's My season shows its run as squares, not who you picked under each; the picks are on Picks. [S]
  - Alone, "My answers" and "Answers", "My bets" and "Bets" read as one thing twice (the cold read). "Past answers" is a rename of a tab four people use too: one rule for both. [S]
  - Alone, a finished row on Home whose game holds no yardstick says "Final" (best ball, questions, bingo): the hub's read has no nights to say the best of. [S · the speed lane's files]
  - The market's slide says "Team up $15 from $100" and never what moved it. [S]
  - (Done, part 20.) A game's colour square differs between the reveal's slides and the watch along, and between two reveals. [S · one colour a game]
  - "Who wins immunity? It didn't happen" on a night a tribe won it: nobody won it alone. [XS · the question's words]
  - "Start Jelly, bench Eric" under a set lineup doesn't say it's advice. [XS]
  - A draw or an auction's people hear when it's done, but a draw's set time is told only by its deal. [XS]
  - Scores' plays in the watch along's "Also started" still count someone cut before the night (from the code: no frame). [XS]
  - At 320 px the matchup's reasons are cut ("Receive…") and the other games' records stand a word a line. [S · with "The other games on Matchup" below]
- **Part 18 done (session 68): one truth for a game's end, and twelve people in a game** (decisions.md "Lane 7, part 18"; no cell of the grid moves). The order after it is the
  main session's (2026-12-22, 10:16 AM), each its own part or half of one:
  1. (Done, part 19.) **Three that are how a game works:** the top scorer's twist as a due move (action-items.js has none: the strip, Home, the Games row, the bell, the reminder; who chooses is twists.ts's
     chooserAt over the final results, the choice in twist_choices, so the item needs the server's read, as an auction's sheet did); a draft that opens by its set time tells its people
     (push-events.ts notifyDraftOpen is called only by whoever presses Start: draft.ts; draftTimeCame has no moment of its own, so the hourly job or the first read has to say it once: its key
     `dopen:<league>`); two level on points share the place, or say in three words what split them, on every view. [M each]
  2. (Done, part 19.) **Alone:** one person, no computer players, every way to win. Shaped once, as twelve was. [L]
  3. (Done, part 19.) **Light mode on the cards and the game page, then 320 px and 200% text on the same.** Fix what breaks, don't redraw. [M]
  4. (Done, part 20.) **Twelve on Tonight, the watch along's chat and its people sheet, and the draft rooms.** The auction's and the blind draft's row of who's in is twelve faces with names in 358 px. [M]
  5. (Done, part 21.) **The sports auction,** a part of its own. Its engine: SlotLogic.draftKeeps already picks for a legal team; AuctionLogic.outcome's fill, bot-logic.js auctionBids and a winning
     bid that would leave a position empty should use it, best first by `castValues` (stamped on every write: db.ts), a show's fill untouched. Its sheet: l7-p18-sheet-intent.md and
     l7-p18-sheet-pfd.md (Players and Your team, the need in the position's filter, a first price from the season's points at the game's table, ten beats at the opening); Impeccable
     shape is next. [L]
  Left from this part:
  - "Every pick" cuts "SHARONDA" on a night of two picks (game-page-parts.tsx tile labels), at any size. [XS]
  - Bingo's Cards says "No line" over a full grey line (two of you have to say it happened), and doesn't say who's missing because they're behind. [S]
  - The season grid of couch teams goes team by team with no heading between them. [XS]
  - The other games on Matchup say each record in words over three lines ("2 wins, 2 losses, 2 ties"). [XS]
  - A pool's end card shows lives (1, 1, 1, 1) where points split them; the line says so, the faces don't. [XS]
  - "Compare tonight with" on the door offers the seats beside you only; with twelve there's no way to the leader. [S]
  - Bingo's and Weekly Calls' ends wait by watching; Weekly Calls is settled by what the couch says too, and isn't waited for. Not decided. [XS]
- **Part 17 done (session 67): who's just above by their place, a captain, double points, bingo and trivia** (decisions.md "Lane 7, part 17"; 94 open cells to 50, all
  sport: categories 22, a bracket 13, a slate 9, squares 6, lane 6's). Left from it:
  - (Done, part 21.) **The sports auction (part 18).** Its engine first: AuctionLogic.outcome's fill draws the places nobody bid for at random, so a team of 15 can end with no quarterback; it should fill the
    lineup's slots first, best first. Then the sheet. The room already draws DraftList (search, positions, best first by the season's numbers); Sleeper projects a week, not a season, so a
    price to start from has no source yet: say nothing, or work it from last season's points at the game's table. [M engine + L screens]
  - (Done, part 18.) **A bingo game's end says two things:** Home and the Games row wait for the last of you ("You lead · Sam still has to watch"), the game page, the Games tab's card and the reveal say "You
    won". GameView.waitingOn does this for a game at its own pace; bingo needs it from the couch's marks, as couch-hub.ts stillWatching reads them. [S to M · every end view]
  - A captain nobody picks stays nobody: a default (the best starter) would be a scoring change, the user's word first.
  - The top scorer's twist on the next episode isn't said on Home or the Games row (it's sealed till the lock; the page says who chooses). [XS]
  - A trivia round's "+1" beside "Trivia on Ep 5" can read as a point won; Ep 6's round and "Ep 5: +1 point" sit on one card. [XS]
  - The bell's long rows about bingo lines, one a person a night, bury the rest: group them by episode. [S]
  - Not shot: 200% text, 320 px, nine people or more, a game at its own pace with a captain to pick, six or more starters to pick a captain from, a sport's lineup with a captain.
- **Part 16 done (session 66): the Games tab's card, closed and opened as one list** (decisions.md "Lane 7, part 16"; 59 open to 0, 58 by a frame and 1 marked as not
  applying). **The list of the fourteen tiles is empty.** It never listed what no tile has on by default, so 94 cells of the whole grid are still open: a captain (13) and
  double points (13), which any lineup game on a show can turn on, on every view but the page and the Games tab's card; bingo (12: it lives in the watch along) and trivia
  (6); and the sports modules (categories 22, a bracket 13, a slate 9, squares 6). Left from it:
  - The gap to the next place up reads as the gap to the leader ("3 behind Riley", Jordan leading): the card names the leader too; Home, the Games row, the page's plate and the
    watch along don't. One rule for all of them. [S · every view]
  - "Finale next · " begins every card on the finale's eve. The section could say it once, as Home's band does. [XS]
  - Games that owe a move aren't first in the list (24 games, 11 moves: the first view showed two that owe nothing; the strip above says what's due). [S · the order is
    games-shape.md's]
  - The strip for someone behind wraps before its dot ("2 to set / · Weekly Calls: …"). [XS · Tonight's]
  - A game's page still says the couch teams' tie as a win where the teams finish level; the card says "Tied 1st · The teams finished level on 102.75" (from the code: no frame). [XS]
  - Not shot: nine people or more on a card, 200% text, 320 px, motion, a solo player, a card in light mode.
  - scripts/dev-test/walks/glance-app.js and check-season-said.js read the opened card's new words; neither was run (they need glance-world.js's world).
- **The merge of release 2 and lane 8, part 4 (2026-12-22): noticed and left** (none came from the merge):
  - (The couch's game that ranked and the team that "finished tied 3rd" on the Games tab's card: done, part 16.)
  - Someone who only watches reads "Riley and Sam tied · 110.07 points" on the end card of couch teams, over "Won by 11.7 points" (reveal-slides.tsx podiumsOf
    names a team only for someone in the game). [XS]
  - A watcher's game page asks for the twist and the roles and is refused both (two 403s: game-page.tsx, useLeagueTwist and useLeagueRoles). [XS]
  - The pool's run chart on a season of 20: "Ep 17" runs into "Ep 20" under the end slide. [XS]
  - One claim, two words: "Choose by Tue 8 PM" on Home (hub/sections.tsx) and "due Tue 8 PM" on the Games sheet (couch/start-game.tsx). [XS]
  - walks/glance-app.js looks for a goals game's old card on Scores (`[data-card-strip="played"]`); it's `[data-goals-night]` now. [XS]
- **Part 15 done (session 65): the auction, and Home's and the Games row's last cells** (decisions.md "Lane 7, part 15"; 168 open to 147, 8 by a frame and
  13 marked as not applying). Home's, the Games row's and the bell's columns are closed: this lane's three views are done. Left from it:
  - (Done, part 21.) **A sport's auction** isn't offered in Start a game (sports.json `held`; draft-control.tsx `bids`): its sheet needs a search and positions (SportPick), fifteen
    places, and prices to start from (projections). One already made opens the room with the sport's list, not reviewed.
  - (Done 2026-12-25, `own-pace-start`: BACKLOG 482.) An auction on a season that's aired settled the moment it opened, and its bids would say who's out.
  - "You win if Mike wins" on the finale's eve, on Home and the Games row.
  - A draft that opens by its set time rings nobody (only whoever runs it opening it does: push-events.ts notifyDraftOpen); the due move and the reminders cover it.
  - The top scorer's twist is a move only on the game's page (action-items.js has none), so whoever has to choose isn't told on Home, the strip or by a push.
  - The finished row's place beside the winner's name ("Riley won with 6 wins · 3rd") read as Riley's place to one reviewer; Home's second move sits under rows
    that only wait.
  - The other two draft rooms still mark a chosen face in yellow (WallTile `selected`) and say "waiting for 2 more" where the auction names both.
  - live-games.ts doesn't pass `wins` to endHowOf yet, so the watch along's end of a head to head says only who won (lane 8 has it, at the merge). Done at
    the merge with release 2 (2026-12-22), and in modules.ts glanceHow, which the Games tab's card and Tonight's finals line read.
- **Part 14 done (session 64): the bell's night for every kind of game** (decisions.md "Lane 7, part 14"; 188 open to 168, 20 by a frame). The bell's
  column is closed. Left from it:
  - A bounty on the finale's eve and a secret role once it's out have no frame.
  - "12 episodes survived" on the eve, "5 in a row" mid-season and "13 right in a row" at the end: one word for a run (the shared lead words: every
    view).
  - "33.5 points to go" and "44 points to the finish" in one game: the race's lead words shorten by length (leadWords).
  - The first finale row can still wrap ("Finale next · 30.5 points to the finish · Jordan needs 16.5").
  - "Waivers ran" is still what someone who hasn't revealed reads, in a sport.
  - Couch teams' margins keep two decimals at the end ("By 26.25 points").
  - The bench in a game that counts episodes ("starting Mike would've won you Ep 12") isn't worked out: points games only.
- **Lane 8, part 4 done (grid-8): the game page** (decisions.md "Lane 8, part 4"; 149 open to 100; the page's column is closed but for the
  auction's draft, lane 7's). Left from it:
  - The engine prices everyone at $0 once a market's season is over, the winner too (PriceLogic counts a finalist as gone): "What you held"
    is three $0s. A scoring change: the user's word first, then golden and blind.
  - Two people level on points are 3rd and 4th (One From Each 44 and 44, Weeks Won 4 and 4) and nothing says what split them.
  - Rows elsewhere (Tonight, Home, the bell, the watch along) should open the page on the episode they're about:
    `paths.gamePage(id, league, { ep })` is ready.
  - At the merge with redesign: keep its auction bidding room and AuctionDraftTab; add `...(r.record ? { wins: r.record.wins } : {})` to
    endHowOf's seats in live-games.ts; CARDS_FORMAT is 25 here, 24 there. Done (2026-12-22; CARDS_FORMAT 27 there).
  - "Waivers open" and "add/drop" on My team are not a new player's words. (A sport's; a show has neither.)
  - At 320 px the tabs cut "Castaways" and Sure Thing's grid cells touch. Scores cuts "SHARO..." at 390.
  - Weeks Won's grid says again what the strip of winners says; the bank grid's key reads "+4 Top that episode" where every number is a bank.
  - Not shot: 200% text, a solo player, nine people or more, a bounty that paid.
- **Lane 8, part 3 done (grid-8): the watch along's row and door** (decisions.md "Lane 8, part 3"; 283 open to 244, both columns closed). Left
  from it:
  - At the merge with lane 7's words: pass `cutOut` to firstNightWords in live-games.ts; the chip and the ladder then agree on ties; a shared
    place's "with Sam" on Pool Party's line becomes theirs. Done (part 4 passes it; the words came with the merge).
  - "You and Riley and Sam tied for 1st" (modules.ts lifeWords) should be "You, Riley and Sam"; a tie at the top says a green WON on the chip.
  - Couch Cup's finale draws 33 and 33 as 2nd and 3rd: the engine splits them on something the ladder never says.
  - The benches are still a row a person in every lineup door (the PFD check: fold them into one line).
  - Not shot: a bounty paid on the night (the season's real votes gave none a gain), 200% text, a solo player, nine people or more.
- **Part 13 done (session 63): Home with a real person's games** (decisions.md "Lane 7, part 13"; 316 open to 221, 60 by a frame and
  35 marked as not applying). Rows before the start, standings under a due move, a game that just ended, the season's end as rows,
  the hero's rule, and a seat out of the playoffs locked. Left from it:
  - The bell: a pool with two picks a night names only the first ("you lost a life / Jelly went home" about someone who stayed). Lane 8's
    slide-rows.ts poolPicks and leftWords name both: use them once grid-8 is merged (push-events.ts, the night row's pool branch).
  - "You win if Mike wins" on the finale's eve (BACKLOG 576).
  - The couch's win shows two of its faces.
  - The page and the watch along still say "Your winner: Mike"; Home and the Games row say "Your pick to win" (told to lane 8).
  - Confidence picks' night in the bell says "Alexis, your 1st"; lane 8's slide says "Your 1st went home" ("1st at what?"). Take it in
    sheetNightWords and delete lane 8's `ranked` lines in answers.ts revealAnswers.
  - Injured reserve: a seat out of the playoffs can still drop a player there (passed to the sports lane by the main session).
- **Lane 8, part 2 done (grid-8): the reveal's end slides** (decisions.md "Lane 8, part 2"): the winner large on their own colour, how it was
  won drawn under it. Left from it:
  - A market's week by week isn't on the game's read (only now and the episode before), so The Market shows totals.
  - Not shot: a winner with an uploaded photo, nine people or more, 200% text, a sport's season, a pool the whole couch lost.
  - Two level on lives at the end by a tie-break say only when the last of them went out.
- **Lane 8, part 1 done (grid-8): the reveal's game slide for every kind of game** (decisions.md "Lane 8, part 1"; 316 open to 283; the
  reveal's column closed). Left from it:
  - A whole team's faces carry no points (One From Each pays +6 and nothing says why), and The Market shows no team: a market's people
    and what each is worth tonight.
  - Head to head: three people level on record are 1st, 2nd and 3rd and nothing says what split them.
  - "Same lineup as Lineup League" shows faces only; whoever skipped ahead never saw the reasons (part 2's choice, kept).
  - Season calls: who else said each of the final three; nobody's standing before the finale.
  - The next cut is read against the episodes made so far, not the season's length (game-view.ts twistsOf's `last`), so a guillotine that
    cuts every four never says its next cut until the episode before it: every view, the engine's reader.
  - The Pool's bell row names only the first of two picks (push-events.ts; lane 7 told). The bell's ranking still says "Alexis, your 1st"
    where the slide says "Your 1st went home" (sheetNightWords: lane 7 told).
  - Motion, 200% text, a solo player and the slow filmstrip weren't shot.
- **Part 12 done (session 62): out of it, and over** (decisions.md "Lane 7, part 12"; 347 open to 316). Nobody who can't score any more is
  asked for a move (src/lib/game/seat-done.js), and the bell's end line says who won, how and your finish, in Home's words, for every kind
  of game. Left from it:
  - An end told late: a game that ended at an earlier episode and was never told is told at your next reveal (question games made before
    this part, once).
  - Tonight's final cards say a race and a knockout were won "by 3.5 points"; the bell and Games say "reached 50 first", "last one
    standing" (the Tonight build's card: it should take endHowOf).
  - The bell's sheet opens short while it loads, then grows; hold its height.
  - Waivers: a finished game keeps its tab, and the chosen tab can sit under the edge's fade; the blue dots on the tabs read as "do
    something" (the cold read).
  - Matchup doesn't name the semifinal on its own card ("Ep 12 · You and Alex").
  - A new screen's frame for "Missed the playoffs", a tie from outside and a couch loss: unit cases only.
- **Part 11 done (session 61): head to head's final and its end** (decisions.md "Lane 7, part 11"; 352 open to 347). A game is over only once
  its last night's results are in; a head to head's ladder says how far each seat went on every view; the watch along's cut names and marks
  are whole. Left from it:
  - The mark "Learned" (Survivor's rulebook short for "Learned of an idol or advantage") says nothing alone: the rulebook's own short name,
    the desk's to change.
  - "Final" is the last round, a finished game's tab and any settled week's stamp on Matchup (the Ep 12 semifinal is stamped FINAL).
  - The page's finale week says "Ep 13 · Next" while Ep 13 is playing at your clock ("Playing now").
  - The season grid's key never says what a dash is, and "Champ" replaces the winner's seed.
  - Matchup: both sides with the same starters could fold as the door does.
  - The row's first line sits tight under the chips on the watch along (every game's row; the held height).
  - A feed line of five people is cut before its verb ("Carter, Eric, Mike, Sharonda, Th…").
- **Part 1 done (session 49): the bell's night for the team games** (decisions.md "Lane 7, part 1"). Left from it:
  - The rows all weigh the same: two that hurt ("Rivals: you lost to Riley by 2 points", "Couch Cup: Carter went home") sit among
    "still 2nd" rows. Ordering the bell's new rows by how much happened, or folding the nights where nothing moved, is a layout
    change for the bell as a whole (the check's one choice; not taken).
  - A game in stages' own night (its slide is the overall's): not told yet; a stage's end is.
  - Knockouts' cut and Secret Traitors' roles have no frame (the witness night cut nobody); unit cases only.
  - Head to head's record names zeros in one row ("0 wins, 2 losses, 2 ties") and drops them in another ("2 wins, 2 ties"):
    glance.ts recordWords, every view.
  - The bell's before, final and end cells for the team games (the start, "Finale next", the end card's line): frames needed.
- **Part 2 done (session 50): the reveal's game slide for the team games** (decisions.md "Lane 7, part 2"; 534 open to 512). Left
  from it:
  - A game in stages' Overall slide has no night of its own (its parent isn't a team game to nightOf): no "+6 points", no news.
  - The Market (a whole team bought at auction) draws none of your team on its slide; Outlast's faces are the only whole-team look.
  - A player's scoring on the slide says what scored and what cost; the moments worth nothing aren't drawn (player-scoring: P).
  - A game that ended before the episode (a race won, Knockouts down to one) keeps its old slide ("Still 1st · 2 points ahead of
    Jordan" beside seats that are out); the bell says nothing for it.
  - The bench's pass and "Same lineup": a game whose lineup was shown on an earlier slide shows faces only, so its own bench pass
    (Guillotine's, Secret Roles') isn't said on its slide; the bell still says it.
  - A seat cut from Knockouts gets "You're out / Cut after Ep 4" in the bell at every reveal after; quieter would be once.
  - Bench-left, claims and cut-line at the final and the end, and stages, race at the final: no frame shows them yet.
- **Part 3 done (session 51): Home's plate and strip** (decisions.md "Lane 7, part 3"; 512 open to 500). Left from it:
  - Home's open cells that no frame reaches: the set plate names three games, so bench-left, cut-line's Knockouts, still-in, couch
    teams, a race, weeks won, worth (but its end), stages, the pools' extras, objectives, head to head, the question games' modules and
    group-slots/events/stakes/bank/payoff aren't witnessed on Home. Their glance words are the hub's (the Games row's), fixed in this
    part where they were wrong (head to head, worth, Knockouts' cut episode, co-op and couch teams at the end); their frames come with
    the Games row's part, or a world where one of them leads the plate.
  - The art isn't re-anchored when the plate grows: the show's name rides up onto the host's face (the check).
  - A row says more than a glance needs ("tied with 2 others" names nobody; "5 in a row" has no unit): the hub's fact, every view.
  - The hero rule: riley's final Home leads with ZT Traitors (the soonest airing; riley only follows it), so the finale plate never
    shows; riley's end Home stacks the champion plate over that near-empty plate. Should a show you play on lead one you only follow?
    The user's (Home's round decided the order).
  - "13 games start Ep 6" (every game waiting on one episode) has no frame: the before world's Together is already running.
- **Part 4 done (session 52): the watch along's chip, row and door for the team games** (decisions.md "Lane 7, part 4"; 500 open to
  465). Left from it:
  - The pools' and question games' chips, rows and doors (extras, fresh-picks, objectives, answers, live-calls, payoff, group-slots,
    events, stakes, bank, season-calls, co-op before and end): not reached; the next part.
  - Head to head's door: standings points beside the record (it ranks Jordan's 2–1–6 over Riley's 3–2–4 by ties; the check's
    product-owner choice, not taken); who's in the playoffs' final isn't drawn on the finale's ladder.
  - A cut seat says "Out", not when ("Out Ep 4": the place column is too narrow; the check asked for it).
  - A game in stages: the stage tonight is named on the row, but its lineup (the stage league's) isn't the row's faces and the door is
    the overall's points table.
  - The cast rail under the row still cuts long first names ("Sharo…": its own component).
  - Teams, co-op, weeks won and worth at the end: their games end with the finale, so the watch along never reads them over (no frame).
  - "tied with 2 others" names nobody (the hub's fact, every view; FACT_ROOM is Home's and the Games row's room).
  - Bench-left, point-why, ownership and player-scoring on the watch along: untouched.
- **Part 5 done (session 53): the watch along's chip, row and door for the pools and question games** (decisions.md "Lane 7, part 5";
  465 open to 433). Left from it:
  - Weekly goals (objectives) and head-to-head picks: no witness game in game-types-world.js, and their own pages are missing too;
    a part of their own (a world witness, then every view).
  - What changed this season (a bounty, a role) on the watch along: no read of tonight's change.
  - Long Game's chip says "Finale" mid-season (the check read it as the finale); a season-calls chip from your calls ("3 of 3 still
    in") wants the client's read or a server one.
  - A pool's others read "Not yet" after the lock: someone on their own pace may not have watched, and the client can't tell.
  - Head to head's end on the watch along: Rivals made short (`--short`) has no playoffs and its ladder disagreed with its row.
  - Co-op's first night (the before world's Together already runs), and a seat holding an extra that saves it tonight (the row's
    cell: P).
  - The extras in the door: every extra each seat holds (the check asked for Home's rule there too; the named choice kept the tally).
  - The cast rail's cut names ("Sharo…") and the "Early" tag's contrast (the check; out of this part).
- **Part 6 done (session 54): the Games sheet's row** (decisions.md "Lane 7, part 6"; 433 open to 397; the Games row 27 modules
  open to 18). Left from it:
  - Not in the hub's read, so their Games cells stay partly built: what wins you the finale ("You win if Jenna wins": finale-card),
    the season calls still alive (season-calls), extras held (extras), the bench (bench-left), this week's bounty or role (events),
    a question game's "4 of 6 right" (answers, live-calls at the final), a confidence game's stakes, a lineup's own G ("Start 3 ·
    locks", "All set · locks": lineup), best ball's "Your best 3 scored 14 points".
  - Weekly goals (objectives), head-to-head picks and an auction draft's budget ("$34 left") have no witness game.
  - Home's champion plate titles co-op "You and 3 more tied in Together" (riley, the archived world: Home's plate, not the row).
  - The draft fixture (draft-fixture.js) names its people in lower case ("Waiting for alex to start the draft"); the zt_nd world's are
    capitalized. Its frames read so; a fixture fix, not the row's.
  - A show whose games end at different episodes says "Ended Ep 6" only on the early ones; a band line for the Archive was the check's
    ask, not taken (the rows hold it).
- **The Tonight round ran (session 55, BACKLOG 626, then 623) and the user picked A; Tonight's card cells leave this list** (they move to the
  Games tab with the Tonight build). The list resumes: Home's hero rule (.session-loop/notes.md, 10:20 AM), then the game page's
  open cells, then the watch along's leftovers.
- **Part 7 (1) done (session 56): Home's hero names the week under way** (decisions.md "Lane 7, part 7 (1)"; schedule.ts onNow; a
  sport's week with a game in progress is on now, never the week after; tests/on-now.test.js). Left from it, for the sports lane at
  the merge:
  - Home's plate row for a sport held by the spoiler shield: "Season league · Starts Ep 1" three weeks in (the hub's standing reads a
    held season as before the start, and lifeWords says "Ep" on a sport).
  - The repro's scripts (sports-cats-live.js, sports-cats-world.js `--games=season`) come with the sports merge.
- **Part 7 (2) done (session 57): a finished lineup game's page** (decisions.md "Lane 7, part 7 (2)"; 397 open to 388; Your team under
  Final's ladder, the bench kept, Castaways on Everyone, waivers in the past tense). Left from it:
  - The castaway's sheet from a Your team row leads with their whole season (31.5) where the row says 22 for you: a "22 for you ·
    started 8 of 10" line, each episode tagged Started / On your bench / Not yours.
  - Castaways once over: "Season so far" says "Whole season"; a finalist's tag ("Finished 2nd", not the boot's "Ep 13").
  - Waivers once over (a sport's): "This season's moves" (broadcast caps) is louder than "Over · no more moves"; group the moves by episode.
  - Points-race (mid, final P): the scrub, an episode tapped on the race showing the standings then.
  - Folded options at archived: Knockouts' cut-line and still-in, an auction's budget (W5's kept board), stages, race, teams: not
    shot this part.
  - Rivals' grid: the "Playoffs" cut label sits in dashes above a seat that missed them.
  - The witness's W1 move log (the demo builder's "trade" entries) names Danny, whom alex's lineups never held: a fixture fix.
- **Part 8 done (session 58): a finished pool's page** (decisions.md "Lane 7, part 8"; 388 open to 381; the game page 25 modules open
  to 22; Your picks under Final's chart, each night's mark what it cost you, the extras with what they did; Castaways' "Whole season"
  done). Left from it:
  - The lives chart (PoolRuns) can't tell 2 lives from 1 by its fill (the cold read).
  - Pick Two's faces have no names, and a night's tap opens one pick (the critique).
  - Nothing on the page says a second pick going home costs a life (Rules does), nor what a lives pool's points are for beyond "the
    tie-break".
  - W7's winner row keeps "Lost a life Ep 13 · mulligan Ep 4" (the latest) beside Your picks' "Lost a life Ep 10 and Ep 13".
  - The castaway sheet's "22 for you" line (part 7 (2)'s leftover) not taken: the sheet is shared by every game; its own part.
  - Weekly goals (objectives, weeks-won) and head-to-head picks: still no witness game (their page cells stay M/P).
  - Pick Two's "doubled" is now the small line's style (done in part 9); its faces' names stay: a night's tap opening its two picks,
    each with a first name and its own points (the main session's note on 046-a6).
- **Part 9 done (session 59): a question game's season on its page** (decisions.md "Lane 7, part 9"; 381 open to 368; the game page
  22 modules open to 18; Your answers under the season grid on Standings and Final, the payoff rules' season, the boot order as slots;
  Your team's "Started 9 of 9"; game-types-world.js `--real`, Survivor 51 as it happened). Left from it:
  - Each night's cell doesn't say your answer ("Ep 4 · Lewis · right · +2"); a cell is a mark and the row opens "Each night on
    Answers" at the latest night only.
  - Someone who lost has no side-by-side with the winner by question (the cold read: the reason a loser opens the card).
  - Season picks (who wins, the final three) stay a paragraph under the boot order's card, not inside it.
  - Weekly Calls' rows have no number in the number column.
  - The real season never settles W8's "Who wins immunity?" (every night "didn't happen" in the witness): no frame shows the
    only-one-right line (unit cases only). Check the S51 rulebook's immunity moment against the witness's settle.
  - The Answers tab's finale says the finalists "went home" ("Mike and Jelly and Devin and Eric went home").
  - Long Game's season grid is thirteen columns of 0 (a once-asked game's grid; the grid is shared).
  - Named choices kept: rows by what they earned (not the game's question order); a solo player sees no card.
- **Part 10 done (session 60): a lineup game's night on the watch along** (decisions.md "Lane 7, part 10"; 366 open to 352; the
  watch along's chip and row 13 modules open to 11, its door 14 to 12). The row signs each starter and pins your bench; the door folds
  the starters both have, compares the pairs that differ with a reason, opens a pair to its moments by sign with who else started
  them, and lists everyone's bench (a game over: its season's). Left from it:
  - Bench-left at the finale (chip and door, final): the witness's finale benches nobody (every lineup is its last three), so no
    frame shows it; the design is mid-season's (P/M left).
  - The opened pair is taller than the door's window at 390 (the critique's P1): the batch hid the repeated reason and tightened the
    number column; stacking the two sides full width under the heads, or scrolling the pair's head under the sticky row, is left.
  - "Only you started Mike" doesn't say among whom (the cold read): "of the 5" or the game's name; not taken.
  - The bench table lists every seat; the critique asked for yours and the compared seat's first, then "Everyone's bench" (named
    choice kept: the catalog's E is everyone's bench).
  - The finale's kicker could say the stakes ("6 behind Jordan · Devin and Mike still to score": the critique).
  - A finale with nobody on a bench says nothing; one line ("Nobody's on a bench tonight") was asked.
  - Intent's "most from Ori, 9" (a face's season on the bench) needs seasonBench to sum by face; it says the episode that cost most.
  - Pre-existing on the door, untouched: the Card's 12 px corner and the hand-typed 10.5 px "Early" tag; a hard-coded #121018 at
    live-cards.tsx (the critique's detector); the cast rail's cut tags ("LEARNE…", "IMMUNI…") and names ("Sharo…").
[lane 7 · redesign, release 2]

**621. Release 1's final cut: what its checks noticed and left (release prep, 2026-12-21; docs/RELEASE-1.md).**
- **Score it reads "<someone> won immunity" as one person's moment while there are tribes,** and offers the yellow Score it; the
  server refuses it with 400 "Name the group that won it" (src/lib/server/live-results-write.ts:93). The phone's read is
  `@/lib/game/score-read` (score-typed.tsx). Should the read name the tribe, or ask which? The user's call. (check-double-taps.js)
- **Five waited buttons hold a double tap by being disabled, not busy** (no band, no ping): Settings' Save, an invite's couch Join,
  Score it, Call it's team and Pick a few's Save. Each sends one write (check-double-taps.js); moving them onto the busy control is
  BACKLOG 616's.
- **The Games tab's "Your pick: 0 pts" on a held game** (a draft, Squares) reads as a value while its points are held; the game's
  own page says "The points show with the score". (check-holder-moment.js, the NBA test's IND at LAC.)
[S · release 1's leftovers]

**620. Release 1's review: what was found and left (release prep, 2026-12-21; docs/RELEASE-1.md).** The review fixed eight
(00b7dde3, d1d53779); these were left, each small:
- **The end and finale notices** (push-events.ts notifyGameEnded, notifyFinaleNext):
  - they say nothing for Weekly Calls, Bingo and games of questions until they rank by the hub's standing (hub-standing.ts standingAt:
    the answers and calls kept outside the state);
  - the end notice goes out at early results and is told once, so a correction at the final results never reaches anyone.
- **push-events.ts notifyEpisodeResults** calls `after()` bare, and its loops have no catch per member: one throw skips the rest.
- **profile.ts: changing your face** deletes your photo before the save is checked. "One face a couch" is a check-then-write: two
  people choosing at once can both get one face.
- **sports/asks.ts: answering a game's question races a take-back,** because the answer and the cleanup run after the advisory lock.
- **answers.ts: a couch watcher's read** reaches solo and live-call games (couchOthers leaves them out). A privacy call for the user.
- **Two phones at once:**
  - two reveals post "X revealed episode N" twice (reveal.ts);
  - two starts make two games (start-spec.ts sameGameOn reads, then inserts);
  - two invite Joins send "joined" twice.
- **The engine:**
  - an own-pace sports pick game's computer players can miss the live week's picks while catching up (bot-logic.js botIds, kicksOff);
  - a seat behind in an own-pace sports lineup game has no move between weeks, now that "Reveal Ep N first" is gone for sports;
  - a pool's streak counts nights (lane 4), which re-ranks old marks of a pool with a second pick (none on production, 2026-12-20).
- **The cards' first boot rebuilds every card** (CARDS_FORMAT 5 to 19): a load spike on the free machine, once.
- **`scripts/rulebooks-flag.js check` fails on production's data, as it does on origin/master** (byte-identical on prod-2026-12-20):
  - 33 leagues play edited, block-built rulebooks, and the check measures them against the old format;
  - 6 seasons' rulebooks are block-built and edited, so they never equal a stored format.

  Fix the check to compare a league against the rulebook it plays. Also noticed: Survivor 51's 4 leagues carry the rulebook with the
  season's switch and the flag both off, so turning the flag off, or a sync, would move them back.
- **check-new-notify.js wasn't kept up after the settings redesign:** 16 of 184 fail on the cut. It's triaged on the final cut (RELEASE-1.md).
[S · release 1's leftovers]

**332. Important: Score it says when the moment happened, and a new time picker for the episode.** (Score it's part designed
2026-12-04: [PLAN-watch-along-split.md](PLAN-watch-along-split.md) W4, the save's time with a slider in place. The episode's own
time picker, Set where you are, isn't designed yet.) The user, 2026-12-02
(Survivor 51 Ep 11): "we need an option within score it to say when a moment you are recording happened ... redoing the time
picker for the episode, the number entry isnt as easy as i thought it should be". Today every result is stamped with your clock
the moment you tap (src/new/show/watch-along.tsx scoreAct.add; the write's `at`, src/lib/server/live-results-write.ts). That's
wrong whenever you score late: you paused to look something up, you scored after the segment, or (since 10ab4acb) you're scoring
after research's results are in, where the whole point is to give later viewers *when* it happened (research has no timing). A
result at the wrong moment reaches everyone behind you at the wrong moment, spoiling it early or arriving late.
- **When it happened, in Score it:** each add defaults to now, with a quiet way to say "it happened at …" (back a minute, the
  segment's start, or a time), shown on the result's line and changeable after (agreeing with someone else's keeps the latest
  moment, as now). Calls' What happened? too (it scores through the same write). The server already takes any `at` up to what's
  aired; the 30 s delay for others (LATE_MS) runs from that moment.
- **The time picker (SetTimeSheet, watch-along.tsx):** a free text field with `inputMode="text"`, so a phone opens the letters
  keyboard and you have to find the colon ("23:10"). Redo it as one control both places use (Your clock, and Score it's "when"):
  a number pad with the colon put in for you, or minute and second wheels, or a scrubber along the episode with ±10 s; preset
  to the likely answer (the control set to it up front, not a menu of ways to choose: now, or the segment's start). Through impeccable, phone first at 390, with a
  walkthrough (mis-tap, Back) per HUMAN-WALKTHROUGH-DESIGN.md.
Checks: check-community-scoring.js (a result at a chosen earlier moment reaches a later viewer then), walkthrough.js. [M · watch
along · important]

**327. Starting to watch your week, catching up: the screens that say what locks.** Since 2026-12-02 (the user: "if I'm watching
along it essentially means I'm locking in my lineups and so should the bots"), starting Watch along on the week you're catching
up on locks your moves for it, and a game at your own pace's computer players set theirs then (lock-in/route.ts,
GhostLogic.catchUpWeek and applyAs, bot-logic.js readyFor; check: scripts/dev-test/check-own-pace-lock-in.js). Reviewed at
390: the start, the live card against a bot, the toast. Not yet: the moves sheet's line (dock.tsx, reworded to "Starting to
watch it does."), the strip and game page once locked in while catching up (they read GameView.watching), and the lineup
editor's refusal words ("You've started watching it, so it's locked"). Revealing without opening Watch along locks nothing
earlier, as before. [S · tonight]

### Make a game on the episode you're watching: shows (2026-12-02; a human walkthrough design session)

The design is [docs/design-round/night-game-journey.md](design-round/night-game-journey.md) (story https://claude.ai/artifact/PFW9D5HKEGtmtt81DJ5hZG; mock `.impeccable/mocks/night-game/`,
local; its walk `scripts/dev-test/walks/night-game.js`, 52 of 52 as expected after Round 2), the show sibling of 298/299: the live
view's game button, one Make a game sheet fitted to your point in the episode, a call answered in one tap at each person's own
moment. Round 2 (the user's answers, 2026-12-02): what's offered comes from the rulebook, the stage and the episode; the UI is the
sports sheet and call card; a call is decided the moment it's scored (corrected mid-watch or by research after); computer players
optional; episode only, an undecided one carried to the next episode. Settled 2026-12-02 (every question answered: corrections are one quiet morning notice; carry-over only where the rulebook says a moment can carry). Next: 328, then 329. The walk is WALKTHROUGH.md round 18.

**328. The engine step: a show call** (steps 1-4 built 2026-12-02 on branch `show-calls`: docs/PLAN-show-calls.md; left for step 6: computer players, over/unders,
the pool, the push and the morning notice; the research prompt's words wait on the user's look). A one-question game on a couch's episode made at the maker's episode moment, closing after
its span on each person's own clock; what it asks from the season's `entryShapes` (a segment's winner, who goes home, an amount's
over/under, a person's moment in a pool on the segments still to come) or the couch's own question; what's offered worked out in one place from the rulebook, the season's phase, the episode,
who's in, your point, moment reliability, twists and pace (the journey's "What decides what's offered"); decided the moment a
community result scores it, corrected by a later one or by accepted results with a notice; each call anchored to the occurrence it means (`{ moment, after, nth }`: "the next murder after
31:10", never the one that opened the episode), research asked about that occurrence in plain words and applied only when it names
it; an undecided call carried to the next episode as a one-episode game on a player's choice, offered only after research says that
occurrence wasn't shown and only where the rulebook lets the moment carry; the own question settled by its players (couch-answers' rule) and added
to research's asks; the night's tally; the push to those live or not yet started. The journey's "The engine step it needs".
[L · engine · shows]

**329. Make a game for shows: the screens** (live view, doors and before-you-start built 2026-12-02 on branch `show-calls`:
docs/PLAN-show-calls.md step 5; left: the chat line, the recap and reveal's Calls tonight, the push and morning notice, the episode page). Score it's Calls waiting shortcut and its count badge (Round 3); the card's "Score it when it happens, or it's filled in with
tomorrow's results" line; the three doors (the thumb row's game button, Tonight's
episode card row, the Games tab's For Ep 6 row in place of Start a one-episode game), the menu, the setups, the call card in the
feed, the room and the call page, Tonight's "N calls from the couch's night" for someone behind, the recap's Calls tonight; then
the journey's paths as walkthrough.js scenarios on the app (Back after Start included: it should leave the live view for Tonight).
docs/UI-REVIEW-MAP.md's screens. [L · UI · shows]

**331. The episode thread's word** (the user's idea, 2026-12-02): read a show's live Reddit episode thread with the ask-AI bot to
tell what happened and when, to suggest (then settle) calls and give research an episode's timeline at its end. docs/PLAN-show-calls.md
step 7: measure on kept threads first; Reddit's terms first. Waits on the user's three answers. [M · engine · shows]

**330. Today's before-the-episode pieces** (Call it, couch polls, the Prediction sheet): whether Make a game replaces them is the
journey's open question 3; until then they stay. [S · decision]

### Watch along on a show: the next round (the user, 2026-12-03; to hash out later)

Ideas the user listed after Survivor 51 Ep 11's and The Challenge's watch alongs, not yet designed. Design work goes through
docs/DESIGN-PROCESS.md (Intent, Perception-First Design, Impeccable) at 390 and reaches the user as a screenshot story.

**333. Own pace with results already in: just say what finished.** (Designed 2026-12-04: [PLAN-watch-along-split.md](PLAN-watch-along-split.md)
W4 to W6: with results in, Score it shows a covered tag you hold; a result someone timed reaches you covered at its moment.) Watching behind, with the episode's results already in (the
couch's or research's), the only thing someone needs to tell the app is *that* a part finished: the stage, a competition, a
challenge ("Reward's done"). The result itself is known, so the watch along can show it at that point; sometimes it's clear
enough to show without the tap at all (a result research timed, or one everyone ahead of you scored at the same moment). Ties to
332 (when a moment happened) and Score it after research's results (10ab4acb). [M · UI + engine · shows]

**334. An idle screen in the watch along.** The watch along keeps the screen always on. After a while with no touch it should go
to an idle screen: mostly black, one gray button to wake it. Saves the battery and doesn't light the room. [S · UI]

**335. Many more watch-along games, aware of the moment.** (Steps 1 to 4 built 2026-12-04 on branch `calls`, approved 2026-12-05,
with 381 and 386 fixed there; waiting on the main session's merge with `fixes`: over/unders on anything the rulebook counts, who does a moment at a segment, your own answers, head to head
where the format makes it mean something; docs/PLAN-show-calls.md "More calls". Step 5 is 364.) Today's show calls are thin (The Challenge offers two plus Your own:
docs/PLAN-show-calls.md). Make much more available: over/unders on anything counted ("How many go into the Gulag?"), who goes in
or is nominated, head to head ("Who lasts longer tonight?"), Your own with its own choices, and the rest of what the sports sheet
has. Possibly contextual: offered by what's about to happen at your point (the stage, the segment coming up, who's in danger).
[L · engine + UI · shows]

**364. Calls fitted to what's next at your point** (335's step 5; starts after the main session merges `calls` with `fixes`). For now picks from the many offers
by the segment coming up at your point and who's in danger (named at a segment, votes read), not the rulebook's order; and the
screens 335 reaches that weren't walked with the new kinds: the push's words for a head to head (it doesn't name the two), the
episode page's calls, the calls-before sheet. [M · engine + UI · shows]

**336. The castaway tab's stats in the watch along.** (Designed 2026-12-04: the cast card's stats, [PLAN-watch-along-split.md](PLAN-watch-along-split.md) W3.) The stats on the show's Cast tab (a castaway's page) are really nice: use
them in the watch along (the cast card, a face's sheet, a call's answers), at each person's own point. [M · UI · shows]

**337. Redesign the cast sheet.** Informative, but its design isn't cohesive with the rest of the app. [M · UI]

**338. More collapsible parts in the watch along, for a Reddit and chat feed like sports'.** (Designed 2026-12-04:
[PLAN-watch-along-split.md](PLAN-watch-along-split.md) W1 and W2.) The user wants the show's live view
to hold a Reddit/couch chat feed as sports' does (memory: live view split), so the rest needs to fold away: more of the view's
pieces collapsible. [M · UI · shows]

**339. Cast and game cards in the watch along all one height.** (Folded, every card is one line since the 2026-12-04 design,
[PLAN-watch-along-split.md](PLAN-watch-along-split.md) W2; an opened card's height still varies, which is what's left here.) Consistent heights, scrolling inside a card when it holds more,
should feel better than cards of different sizes. [S · UI · shows]

**340. Points and standings that aren't final while someone isn't caught up.** Final points and current standings should show
when a person isn't caught up yet (gray, dotted, or similar): this isn't final and is likely to go up. [M · UI]

**341. Human walkthrough design sessions: adding a show, creating a game, settings.** Each revisited with
docs/HUMAN-WALKTHROUGH-DESIGN.md (walk it as a person, mistakes and Back included; design the surprises; walk it again).
[L · UI · three sessions]

**342. Polish Make a game and the games in the watch along to production quality.** Better graphics and icons, and generally a
polished, production-ready feel for the sheet, its squares and setups, and the call cards. Includes the For now square whose Yes
and No run past its edge (docs/PLAN-show-calls.md, Noticed). [M · UI · shows]

### A watch along's made games and the human guards (2026-12-03; WALKTHROUGH.md round 19)

The user, after "The season's over" on Make a game in the second quarter of Chiefs at Rams: "an expansive walkthrough of a variety of
actions during a watch along, all games that can be created from that menu ... guard against double clicks, taps and nothing happens,
a misclick that should be easily undone ... Prioritize functionality, note design issues". The functional fixes went in with the
round (WALKTHROUGH.md round 19); these are what's left.

**348. Round 19's design notes** (designed and built 2026-12-04, waiting on the user's look: the story
https://claude.ai/artifact/EsGneue1b657dhmtTqWZxE; spec, first view, shape and check in docs/design-round/make-a-game-r20-*.md; four
choices in the story for the user to keep or overturn. With it, 342's For now square. The rest of 342, better graphics across the
sheet, stays open. The notes as filed:
(a) Loading shows nothing: Your call's answers and Your pick's players load into an empty sheet (the placeholder is bg-card on the
sheet's bg-card). A call's answers are known before the read (make-game.ts callOptions): draw them at once. (b) Start it floats
mid-sheet with half the screen empty below it (a short setup in an 88% sheet); a quiet toast then sits over the setup's own words (the
user's screenshot of 2026-12-03). (c) The call square's four unlabelled glyphs, on the square and its setup. (d) The menu's first
screen: five 176 px squares run past the fold, and the "starting point … slot" line reads as instructions. (e) A call shows twice on
the live view, as the strip's card and again in the chat. (f) A call's result can show up to ~30 s after the play (its card asks every
15 s; the server's live read keeps 15 s), on top of ESPN's 20-60 s: slower than "settled the moment it plays out". (g) Built plainly in
round 19, for the round to decide: the pick's Change (an underlined word beside Done, the sheet kept open after Lock in), Skip to
live's Undo (a toast; or ask first, as Skip to the end does), a call taken back by a second tap (a toast with Undo; or no take-back on
the card at all). [M · design · sports]

**350. Every list of sports players in the player picker: faces and the sport's numbers** (designed and built 2026-12-04 on
`show-calls`, waiting on the user's look: https://claude.ai/artifact/PTQGAnPf8Bgkh2VmbTuHLq; docs/design-round/player-picker-350-*.md;
three choices in the story to keep or overturn; what's left is 351 and 352) (the user, 2026-12-04, on round 20's
story: "We need to make sure we use our player picker with face plates and stats. Make sure wherever players are listed we use that").
Done in Make a game (round 20): the pool's pick, Whose number, a Most call's answers, the slot and setup faces, and the picker's
fallback list now draws face plates. A survey of the rest (worst first): answer-controls' sport questions not settled by a stat (a
face grid, no numbers) and its other answer kinds (Order, Chips, Pairs, EachPerson, Bracket: faces at most); the draft room's list
(draft.tsx DraftList: faces and a text line, no counted stat, bar or Stats); waivers and free agency on a sports season (waivers.tsx:
the game's own stats); Your moves' lineup tiles and Lineup · Stats (game points, sport=false) and the pool panel (ShowPick); the
sports Cast tab (cast.tsx SportCast) and a sport's Players tab by team (roster.tsx): faces and a text line; the game's "Everyone in
this game" table (game-week.tsx GameTable: no faces). Results views (Your team, the lineup sheet's weeks) keep the game's points, the
number that game scores, with their faces. A design round (DESIGN-PROCESS.md): which number leads where a game scores its own way.
[L · UI · sports]

**351. The draft room's player sheet shows the season's numbers.** Its AthleteSheetBody says "No games of theirs you've seen yet"
under a row showing 25.6 points a game (it reads the season's kept games, not the league's). The picker's PlayerSheet (the season, the
weekly graph) with the draft's Queue and Draft at its foot. Seen in 350's story. [S · UI · sports]

**352. A sport's Your moves says "Episode 14".** The moves sheet's header in the show's word on an NFL season game ("Episode 14 ·
change anyone until their game starts"). Seen in 350's story. [S · words · sports]

### Make a game on the game you're watching (2026-11-29; a human walkthrough design session)

The design is docs/design-round/make-a-game-journey.md and its story (https://claude.ai/artifact/ERnGMvZqGbUAQ3B3vF3wVi): one
"Make a game" sheet, a sentence ("Each of us picks 2 players to score a touchdown in the second half") with three doors (a game's
sheet, the live view's game button, the Games tab's On now). Waiting on the user's look and three questions (the journey's open
questions). The walk is WALKTHROUGH.md round 4.

**298. The engine step: part of a game, what counts, a player's over/under.** A game's window (the whole game, a half, the
fourth quarter, the rest of it from the next drive or half inning; basketball and hockey 2 minutes after Start) scored on the stats inside it (the plays carry period, time and deltas; finals keep counts only today, so keep the window's
counts when the final is read); picks closing at the window's start (live by ESPN's clock, behind live at the person's moment); the
scorer pool's stat chosen from each sport's menu; one sentence from the spec for the sheet, the push, the card and the page.
[L · engine · sports]

**299. Make a game: built 2026-11-30 (step 4; the story: claude.ai artifact YKsh691e6yNMGUErvgdPcG).** The three doors, the
squares, the setups (How you pick, round 7, included), All stats, a player's over/under, your pick, your call, the draft room; at
your moment behind live. Left: the items below (303 to 306) and 179's calls (step 5). Was: Build Make a game once the user has looked (round 2 of the story: a menu of ready-made sentences under For now, Call it,
Over/under, Players, The score; the journey's catalog per sport). First on what the engine settles today (whole-game rows): the
three doors (replacing the sheet's "Start a game on · This game" row and the Games tab's Live calls tile), the menu, the sentence,
your pick, the push's words; then 298's rows; then 179's calls as chat cards. Walk round 4's scenarios again after each
(`walkthrough.js --only=make-live,make-td-draft,make-td-props,make-from-games`). [M · design · sports]

**301. Play kinds as stats: built 2026-11-30 (Make a game step 3).** Each sport's PlayKind table (sport.ts): the NFL's every flag
(about 13 a game) and timeouts; baseball's balls, called and swinging strikes, fouls, robot-umpire challenges, errors, wild
pitches, balks, passed balls, pickoffs, ground-rule doubles, pitch-clock violations; the NBA's made layups, dunks and alley-oops,
timeouts, coach's challenges, shot-clock violations, travels, charges, goaltending, technicals, flagrants, ejections; the NHL's
fights, too many men and penalties by kind. All live (stat-frequency.js: 100%). tests/sports-kinds.test.js.

**302. The NFL's partly-live stats (noticed by stat-frequency.js).** Live, the plays carry only 92% of fumbles, 89% of fumbles lost
and a team's recoveries, and 60 to 71% of a defense's touchdowns (the final box score's correction adds the rest), so a part of
the game can't count them (sport.ts `partial`) until the reader catches them as they happen. (Checked 2026-11-30: field goals by
distance are filled, the 0-19 yard band is just rare; a player's safety counts when the play names the tackler, the team's always.)
[S · sports]

**303. A draft in turns still going when its part starts (Make a game round 7, path 4).** A turn that runs out drafts from the
person's queue or waits, so a halftime draft can outlast halftime. Proposed: at the part's start, anyone still owed a pick gets the
most likely free player (by the stat). Engine. **And a pool picked in private** (round 19): since 2026-12-03 it's revealed when its part
begins (BlindDraftLogic.revealsAtClose; blind-draft.ts revealAtClose), with whatever's locked in by then, so anyone who joined and
never locked in plays with nothing; the same most-likely pick, or a reminder before the close. [S · engine · sports]

**304. A made game's standings at your moment, behind live (step 1b's last piece).** The sheet sends your moment with every start,
pick and call, but a part game's page shows live's results: window.ts over the plays up to your clock, decided when your clock
passes its end. [M · sports]


**306. Watch along, coming in late or after: built 2026-11-30 (slices 1 and 2)** (the journey:
docs/design-round/watch-along-late-journey.md; the story: claude.ai artifact 7QStx27qahcg2qR9BEF5TY; the walk: WALKTHROUGH.md round 6).
Round 2 (the user's review): a held game's card, its eye and the hub's tile open one sheet; Watch along opens on **Watch from**, the
game clock up front set to kickoff (or where you stopped), one button, Go live or **Skip to the end** under it (asking once in
place); **Welcome back** after 15 minutes away with the clock running (Back where you left off, or Carry on); a game you haven't
seen held on the way in; your place kept with your account; at the end, the **Recap** on the game's clock (the result, the couch's games, every score, the
couch's lines and Reddit's best, your stretch, each line a way back in). Slice 1 (on the phone): the held rule (scores.tsx
useGameScore: unseen, place), the card's eye and the hub's tile opening the sheet (the ask sheet retired), the sheet's Watch along on
every game begun, the live view's Watch from, Welcome back and the recap (src/new/sports/watch-from.tsx, place.ts), the recap's
Reddit (reddit.ts bestComments, `/api/reddit/game?best=`). Walked: WALKTHROUGH.md round 7. Slice 2 (migration 0465): your place with
your account (`sports_places`, `/api/sports/places`, place.ts usePlacesSync: a tablet knows where the phone left off); a couch line
keeps the game moment it was said at (`chat_messages.sports_moment`, sent from the live chat behind live; the chat and the recap
place it there); the recap lists the couch's games on it you weren't in. Walked: WALKTHROUGH.md round 8. [L · sports]

**307. Stale checks (noticed in 306's run).** check-sports-couch.js looks for Settings' `[data-setting="hide-sports-scores"]` (gone
with the settings redesign) and fails on a `/api/me/league-art` 400 from its world. check-sport-week.js too (2026-11-30): its sheet's
"Start a game on" rows (Make a game replaced them, step 4) and the card's Show the score (the eye and the sheet, 306). check-sports-couch.js also fails "a hidden game's bug opens its sheet, held"
(2026-11-30, on 54ec3f11 and after: the bug opens the game's sheet since then). [S · checks]

**311. A touchdown pool's move says "Lock in your draft picks" (noticed in round 15).** A pool picked in private (not a draft in turns)
reads as a draft on This week's Your move, the game's sheet and On the couch. Its words should be the pool's ("Lock in your pick").
[S · sports]

**310. The hub's On now plate offers another game's move (noticed in 305's walk).** With Eagles at Jets on and a Pick'em on Cowboys
at Eagles due Wednesday, the hub's plate reads "On now · Eagles at Jets" over "Sheet · Fill in your sheet · Locks Wed": the due move
is the next game's, under the game on now. The plate should say whose move it is (the Pick'em on Cowboys at Eagles), or keep to the
game on. The sports world (`walkthrough.js --world=sports --only=names-lists`, the hub step) shows it. [S · sports]

**300. A draft's words don't follow its fitting (noticed in the walk).** Fitted to a small pool, the game-night draft's gallery card
says "2 players each" while its setup says "everyone drafts three" and the Games tab's tile "3 players each". Read the count from
the fitted spec. [S · sports]

### Walkthrough round 1: Back, undo and mis-taps (2026-11-29; one fixing session)

Found by playing the app like a person on a phone (docs/WALKTHROUGH.md round 1; `scripts/dev-test/walkthrough.js` replays
every scenario). Round 2 (2026-11-29, branch sports-polish) fixed or closed every one: the group is done.

Grouped so each group is about one session. Take them in any order.

### The watch along split's leftovers (2026-12-04, W1 to W7; one session after the merge)

What the build ([PLAN-watch-along-split.md](PLAN-watch-along-split.md), "Built so far") left, each small. 355 and 356 (W6's) are
under Small engine and server fixes; 353 and 354 under Docs and tooling.

**357. A show's stat column appears only once someone has a count this season** (W3). `showChips` filters on `has`, so a moment's
first-ever count tonight (the watch along's Tonight) gets no column until research lands. Offer the column when tonight's seen
results have it. [S · UI]

**358. Sports: a stretch of weeks doesn't add this game to your moment** (W3's sports half). The mock's "Week 13 is this game":
a range ending this week should count the live game to your moment, as This game does. And ESPN's in-game status wording
(questionable, doubtful, ruled out, returned) is matched loosely: look on a live Sunday. [S · sports]

**359. The stage read takes no together session** (W4). A together tap reaches it 30 s late (scoring the same thing still agrees).
Research's untimed result is offered at any moment you open its stage, so a second vote-out research knows shows as a cover after
the first: the design's accepted cost; revisit if it reads wrong in use. [S · server]

**360. Research's column names: 66 of 251 flagged** (W7's check, `node scripts/dev-test/check-moment-shorts.js --out=<dir>`). Nearly
all are the library rulebooks' "Any time" moments: long labels (a head past three lines: the sorted column shows whole, the rest end
in "…") and shorts cut from them ("Team Makes", "Host breaks"). The research prompt now asks for shorts that read alone; a desk pass
(or a re-research of the seven library rulebooks) writes them, and labels of five words or so read best as heads. The built-in
Traitors' Round Table shorts ("As a Traitor, voted") are ours to write. Show calls don't offer a flagged moment until its words are
written (335's review, rule 3): that holds back five Anyones offered before 335 (Survivor's cancelled votes, used against them,
learned privately; the Amazing Race's two "used" ones) and the Traitors' "Turned down the offer". [S · research]

**361. story-live-view.js --cast: "no lift"** (seen running W7's checks; W7 doesn't touch the card). After W5 made a reveal a tap and
a hold, the frame taken for the lift shows the top still on Tonight: the wait for `[data-cast-going="lift"]` starts after it has
passed, or the card opens later now. The steps after it pass (the scroll to the group and Out, the leaver heading Out). [S · checks]

**363. Two older checks the build left as they were.** check-new-watch-along.js stops at the End panel (it expects "Reveal your
scores first"; the panel says "Your night"): the check or the panel, for whoever owns the End panel (W2). walkthrough.js round 18's
look-before-anything walks (night-tonight, night-games-tab, night-chat) fail as written: they walk paths the build replaced (W5). [S · checks]

**381. A finished season's show page asks for its last episode's watch-along calls and gets a 409** (GET
/api/seasons/<id>/watch/6/calls, twice, on Tonight after the finale; seen 2026-12-04 by check-never-left.js). For the calls lane
(show-calls.ts / watch-along.tsx): don't ask once the episode's over, or answer it quietly. [S · calls]

### The front door's leftovers (2026-12-23, branch `front-door`; PLAN-front-door.md)

- **691. The pages before the front page, taken out.** Once the user has chosen: `/welcome/old`, `src/new/welcome/landing.tsx`, `welcome.css`,
  `src/components/landing` (its `showcase.json` is read by tests/front-door.test.js and names who went when: keep that much), the classic tour's
  demo season behind it, and `startWith` in way-in.ts. The fallback when the front page's file is taken away (docs/RELEASE-FRONT-DOOR.md) needs
  something else to show first: `/signin` would do. [S]
- ~~**692. The first-time tour: keep it behind your picture, or take it out?**~~ **Out** (the user, 2026-12-25: "yes it's way old and outdated"; branch `old-home-out`; what went:
  [DEAD-CODE.md](DEAD-CODE.md)). What it kept in the database goes later: 987.
- **693. The old checks that walk first run by its old four steps:** check-new-way-in.js, check-new-shell.js, check-new-watching.js,
  story-early-access.js. What they covered that `first-evening-walk.js` doesn't: an email sign-up verified by its link, first run's
  search for a show that isn't there, the desk's Who gets in. Move those three in, and let the rest go. [S to M]

### The small print's leftovers (2026-12-23, branch `small-print`; src/lib/small-print.json, src/new/welcome/about.tsx)

- **695. An address for somebody with no account, and /terms.** `/about` tells a stranger who wants something taken down to sign in first, until
  `address` in small-print.json is one that takes mail (the domain takes none yet; asked of the user: support@gameyourshow.com). When /terms is live its
  link goes under About's last part. [XS, waits on the user]
- **696. Every signed-out page of the app asks `/api/me/home` twice and is refused** (/signin, /about, the page before the front page): the shell's own
  parts read Home's data without knowing nobody's signed in. Nothing shows; it's two wasted trips. For whoever next works on shell.tsx. [XS]
- **698. A sign-in that's run out says nothing about it** (a phone that's used the app before): one line on why they're here, their name if the phone
  knows it, and back to the page they were on. The last of the small doors (seed-small-doors.md 4); the season on the old front page (1) goes with 691. [S]
- **697. src/front (the front page that was taken down) still has a foot of its own words.** If it's ever turned back on (scripts/play/build.js
  FRONT_PAGE), it takes the shared lines; if front page C goes live instead, it goes with 691. [XS]

### Fix the stale and flaky checks

**525. Tonight's "You last watched" chapter shows for about 120 ms on a fresh load, then goes** (check-flashes.js load-tonight and
hub-upnext on new-fixture's world, 2026-12-18; master 99d8153a fails it the same way, so it predates the first-view round): "Out ·
Carter Krull · Voted Out · No recap yet · Stat of the week · Add your GIF · Your games after" are on screen, then not in the settled
frame. Likely the chapter folding once it arrives (show/chapters.tsx) or a re-key: find which, then either keep it open or never draw
it open. The first-view round's change made the page's layout shift there 0.002 (master: 0.057), not the flash. [S · UI]

**526. Two of check-flashes.js's hub journeys are stale** (2026-12-18): hub-show's link (`[data-flip] a`, `[data-poster]`) isn't on
Home any more (a 30 s timeout), and load-hub flags "Loading your couch…" going (a wait's own words: mark it `data-wait`, as Tonight's
bar is, or the check's list). For whoever owns Home after the cards lane's work. [S · checks]

**539. check-new-couches.js stops at Home's couches fold** (the tonight lane, 2026-12-18, left alone): line 422's
`openFold("couches")` waits for `[data-fold="couches"]`, gone from Home since its redesigns, and "and Undo opens it again (ask)" fails
before it; so it never reaches kat's catch-up sheet (check-reveal-asks.js covers that sheet's ask now). For whoever owns Home. [S · checks]

**503. The visit's budget is in milliseconds of this machine's CPU, which moves by half from day to day.** Found 2026-12-18 by the review
of PLAN-settle-once step 3: the same code's own read (`CARDS_HOME=off`) cost 5,483 ms for the visit against 3,938 the day before (open
Home 1,858 to 2,859, the show 1,343 to 1,953), so cards' run (3,829 and 3,907) was over the ceilings (3,712; the show 2,047 and 2,203
against 1,739) with nothing changed on those steps. Other lanes' servers were up. cpu-visit.js should carry its own control (the same
visit on the build before, or today's read beside it, as the review did by hand) and judge the ratio, or run its passes interleaved
with the control's. Who: the next cards step, before it rewrites the ceilings. [S · checks]

**414. check-start-a-game.js is stale since 2026-11-18.** Found 2026-12-06 running it for D3 live (the route's own checks all
pass).
- Its "Try it ... held back until they play" fails: Try it went on with the preview's release (step 15).
- Its "include it" half crashes. With Episode 6 on air, the Games tab's first `[data-start-row]` is What's on's Make a game row,
  which opens the watch along, not the gallery.

Fixed 2026-12-06:
- Start a game is opened by its own entry (`[data-start-row="start"]`; the same in the Describe, team and draft checks).
- What's held back is read from flags.ts.
- Describe's steps follow its round 3: Start makes the game and Undo takes it back; computer players are read from Who's playing.
- The lint header the other checks carry is added.

Left: its "Make it a game, chained" step loads `?page=make&then=start` by URL, and a pushed page doesn't render from its URL
alone, so the hand-off never runs. The app reaches it by its own push (start-game.tsx, bold-sheet.tsx). The step wants the app's
navigation, or a show that isn't a game yet.

**402. Five steps stale on master (found 2026-12-05, run while checking Describe's wait).** check-new-watch-along.js: Tonight has
no Watch along card since d91c6807, so the check opens it by its address (a page load); Close then goes back to a page loaded
fresh, which resets the stand-in's record, so "Close: back to Tonight, the screen let go" fails whatever the lock does, and the
next step's click on `[data-watch-card="4"]` times out. Its End step expects no GIF button before the reveal, but the watch along
split (W1 to W7) shows "How was it?" beside "Reveal Episode 4" when results are in. check-start-a-game.js: "Try it, Ask the
couch first and your own moments held back" now finds the base screen's Try it and Ask buttons, and "Include it" (Episode 6
moved to half an hour ago) never opens the gallery in 60 s since 383's week under way, so the browser half stops before
Describe. With Include it skipped, Describe's own steps all pass; then "Make it a game, chained" fails: the check loads
`?page=make&then=start` by address right after the season's Games page, so the hand-off's close goes back to that earlier page
(usePushedPage stepsTo, BACKLOG 283) and the gallery opens on the page being left (a fresh tab opens it in 3 s). Fix the checks
(or the screens, if a step names a real regression). [S · checks]

**297. Stale since the sports-polish rounds (noticed 2026-11-29, the league page redo).** check-sports-couch.js: "Settings: Sports
scores too, on" fails, and a 400 from /api/me/league-art counts as a page error. [S · checks]

**252. Three steps that fail on master too (found 2026-11-22 in the sports-couch lane, run on master 5cff5288's own code).**
check-sports-couch.js's browser half stops at "Start a game…" from a team's sheet (`[data-gallery=gallery]` never shows in 30 s,
check-sports-couch.js after "Show the score lets that game's score out"), so the steps after it don't run. check-new-hub.js fails
"On now is real: riley is watching ZT Survivor, Episode 4" and then a 30 s `locator.textContent` timeout. Find what moved and fix
the checks (or the screens). **The first step moved in B2** (sports-couch lane, not merged): the check now starts a game from the
team's page (Start a game on › The next game) and reaches the gallery; it stops at the next stale step, `[data-gallery-option=length-rest]`
(no "rest of the season" length on a one-game start). [S · checks]

**244. Run the check settings Round 3a moved but never ran.** check-every-screen.js's list (check-new-studio.js until 2026-12-23) was moved to Manage this game in 3a (2026-11-21) but needs
UI Atlas on the main app, so it hasn't run since. Run it once and fix what's stale. [S · checks]

**224. The engine campaign's four standing failures (found 2026-11-19, on master f1488cf1 as on sports-phase0).** A 60-case
campaign on generator proof-family-65 (`.ui-atlas/campaigns/sport-wip-60`, seed 139, depth 30; run for the sports plan's step
1.1 part 2, which changes none of them: each fails the same on master's code) passed 56. Case 20, `sport-locks`: a season game
locking by the week has p1's episode 2 lineup open at 17:00 where the invariant locks it at 16:00 (the engine's lock or the
invariant's week edge: find which). Cases 23 and 41, the generator itself: `nextAction` reads `q.options.map` on an open question
with no options (generator.cjs:659; a question kind the walk doesn't know). Case 56: the generator made a definition the engine
refuses ("Runtime requires an engine-valid playable definition"). Repro: `node scripts/gameplay-bench.js campaign
--dir=.ui-atlas/campaigns/sport-wip-60 --repro=<20|23|41|56> --out=<file>`. A second (`sport-wip-120`, seed 150) passed 112 of
120 with the same three kinds (cases 13, 67, 77; 66, 75, 89) and two more, also the same on master: case 1, `waivers-by-hand`
("lineup: a window opened or changed isn't open"), and case 88, `share-overpaid` ("p3 sees questions boot|4 pay [4] (split, 2)").
A third (`sport-wip-slates`, seed 210) adds `carried-lineup-rewritten` (cases 2 and 42, the same on master: "p2's lineup for
episode 2, already played, went from [one] to [two] on a waiverUndo step": an undone waiver run rewrites a played week's carried
lineup), with `waivers-by-hand` (62) and the generator's two (82, 100; 89).
[S–M · checks, explorer]

**225. check-sports-couch.js --api: "the guide's week has the game on now and tomorrow's" fails.** Found 2026-11-20 at about 1 AM
Eastern while checking the sports plan's step 2.1; it fails the same on master (cd1427a8), so it isn't that step's. Its other lines
pass. The guide's week lists five games (94101, 93104, 94102, 94103, 93108) and the line wants the one on now and tomorrow's among
them: find whether it's the hour it ran (the fixture's "now" and "tomorrow" against the guide's Eastern day, like 70's
talk-fixture case) or the guide. It passed whole the same morning at about 9:30 AM Eastern (sports-phase2, c3078c30's follow-on), so
it's likely the hour: find which hours fail before changing anything. [S · checks]

**223. check-new-make-it.js --api fails at its first ask.** On the sports-phase0 branch (2026-11-19) its stand-in bot gives no
cast answer for ZT Yacht Life ("ChatGPT didn't answer ... no answer for cast"), so Make it a game stops at "needs cast" and every
line after it fails. Not from step 1.3 (it fails before the cast insert that step changed). Find whether fake-bot.js's cast kind or
the listing's crew path moved, and bring the check up to date. [S · checks]

**70. Bring the stale checks up to date.** These checks fail on the live code, so they've stopped protecting anything. One
commit each:
- check-new-show.js: drop "the prediction is an extra this week" (Tonight removed that row on purpose, ff74e563), count yellow
  buttons rather than every `.bg-chyron`, and delete the dead rows behind `const more = false` in tonight.tsx.
- check-start-a-game.js:161: expect a start from any aired episode to be taken (an own-pace start).
- check-new-ours.js: "jordan's Episode 5: the corrections sit right above 'Something wrong in this episode?'" fails the same on
  master's code (settings Round 4 ran it both ways, 2026-11-21); the episode page's order moved since the check was written.
- check-new-shell.js: give the `zt-pt-survivor` fixture art the app serves.
- check-new-hub (wait for `[data-stat-deck]` before reading the deck), check-new-way-in, check-new-stats, check-where-everyone,
  check-new-reveal, check-gif-reactions, check-game-page ("Close didn't shut them all"), check-group-slots (five old FAILs from
  Episode 6 on), check-desk-shows ("Show 5 more"), check-new-desk's rulebook section, check-new-listings' art race and
  check-every-screen's reels.
- check-own-pace-live.js (found by step 2.6 of PLAN-sports-ready.md, failing the same before it): "the home's moves list the
  Episode 6 lineup as late" and "the reminders job would tell jordan once" (most likely since a full lineup carried in counts as
  set, 7cfb1bb5: give jordan a lineup a starter short), and its browser step's `[data-move='lineup-…']` selector (nothing renders
  it since Tonight's rebuild).
- check-new-sharing.js (found by settings Round 1, which skips these rather than fails them): Severed's Who's watching (the
  show's page lost `[data-whos-watching]` in the design round's step 3, d91c6807) and the hub rail's who-line
  (`[data-rail-who]` is now a kind, not "riley Ep 6 · +1", since step 7). Decide what each should check now, or drop it.
- check-new-episode-games: talk-fixture.js dates its show by the database's UTC day, so part 2 fails in the evening, Eastern.
  Date it by the Eastern day, and run it before and after 8 PM Eastern.
- check-episode-lock.js's "a new pick doesn't go in": look at it as a possible lock bug before changing the check.
- the checks the wizard's B1–B4 left stale (the redo plan's merge note lists them), and the Atlas hub cases re-recorded on a zt
  account that exists.
- a lock file in new-fixture.js `up`, so a second check says "another check is running".
- check-keep-up.js's where-sheet half: `[data-following]` is gone since the one-episode-at-a-time rebuild (found by settings
  Round 1, 2026-11-20; its Settings part is current).

Done when each passes twice in a row on master, or its failure is filed here as a product bug. A check that can't be saved is
deleted. [M · checks]

**30. check-sheet-back.js hangs about one run in four.** The guide case's `page.close()` sometimes never returns. Race each
close against a short timeout (or leave pages to `browser.close()`). Done when ten runs in a row finish. [S · checks]

**99. check-new-draft.js is stale since step 6.** It waits for the removed `[data-ticker]` and assumes a tile tap picks; a tap
now opens the castaway's sheet. Point it at the turn line and pick through the sheet's foot. Done when the whole check passes,
the blind draft included. [S · checks]

**101. check-sports-links.js: the Players tab's read doesn't fill a game's lines back in.** Step 1.6 (1ae9b833) turned "Sports scores
too" on for the check's viewer (since U1 a sport shows results straight away unless it's on) and added a case for the default: 12
of the 13 stale cases pass. The last, "the Players tab's read filled Game 3 back in", fails with it on or off: with Game 3's lines
deleted and its season_events row marked not final, the read's stats refill (rosters.ts rosterOf, stats.ts statsFromEvents)
leaves Game 3 empty (stat_fills' through 2). Find whether the refill skips it (a cached box score, the order it reads in) or the
case expects what the read never did. [S · sports]

**117. Run the check that was never run.** check-new-watching.js (the season picker, add by number) came from a cloud session and has no
record of a run, though its feature is live. Run it once on the dev server, fix what fails, and record it. (The other one,
check-backstage-remind.js, went with Remind everyone on 2026-12-23.) [S · checks]

**485. Four sports checks fail on production's own code** (found 2026-12-17, with the CPU fixes; the same on both, so not theirs).
check-slate-pickem.js and check-slate-midweek.js read a week's points as someone whose scores the spoiler shield holds (on for everyone since
2026-12-07): with `hide_sports_scores` false for ann the first grades 15 of 15. check-sports-own-pace.js sets Week 7's lineup after it was
played ("was too long ago to change": the honour window), and check-sports-finals.js expects a line in the desk's Inbox that isn't there.
Fix the first two's world, then say for the other two whether the check or the app is behind. PLAN-settle-once.md's Step 0. They need the
recording in .ui-atlas/fixtures/espn. [S · checks]

**490. The rehearsal's rulebooks check has failed in every rehearsal since 2026-11-21** (seen again 2026-12-17 on rehearse-nights: 33 leagues
"DIFFERS", 6 seasons whose rulebook isn't the format research reads; 8 and 5 on 2026-12-07). scripts/rehearse-migrations.js still runs
step R3's `rulebooks-flag.js check` (would each league score the same with the rulebooks flag on) and its backfill; the releases went ahead
each time, the flag being off. Say whether the flag's question is still open: if not, take both steps out of the rehearsal; if it is, the
differing leagues are the list to work through. [S · engine]

**491. Two more checks fail on master too** (found 2026-12-18 with PLAN-settle-once step 2b). check-new-hub.js: "On now is real: riley is
watching ZT Survivor, Episode 4 (no Preview)", then a wait for a poster's `[data-best]` (line 454) that times out. check-waivers-ui.js
stops at its first step, the classic wizard's "Competitive" radio, which today's Start a game doesn't have. Bring each up to today's
screens, or retire the one the new design replaced. [S · checks]

**489. check-new-watch-along.js is behind the watch along's redesigns** (brought up to today's screens in the redesign's session 11, 2026-12-19: the Prime Time start's words and [data-start-who], Close letting go of the watch along's own hold, the end's Reveal first kept as the app's (How was it? waits for the reveal's GIF slide); check-watch-return.js reads the start's tag; part 2 opens Sam's Episode 4 back in. Its run on 2026-12-19: 202 pass, 5 fail, all past where it
used to stop: (1) Close doesn't see the watch along's screen hold released within 4 s with no wait showing on Tonight: find what still
holds it (the return bar? Tonight's load?) or whether the release comes later; (2) and (3) others' marks on the watching bar
(`[data-who]`, riley's on sam's and sam's on riley's) aren't drawn by today's bar: decide whether "who's on now" marks come back on the
bar (part 2's design) or the check reads the near line only; (4) the live start reads "Join live · 8 min in" where it parses m:ss; (5) it
waits for `[data-start="live"]`, gone: the together and live airing parts after it haven't run) ((4) and (5) brought to today's start in the redesign's session 17: minutes in, the join itself starts; not run again this session: it takes new-fixture's couch down and up under the redesign world the overview's walks needed; the overview round changed the screens it reads, so its next run is the one that says what's left) (found 2026-12-18 with PLAN-settle-once step 4a; the same on
master's code). Its API half passes. Its browser half fails three checks on both: the end screen's "Reveal your scores first, no React with a
GIF yet" (the end now offers Reveal Episode 4 and How was it?), "the screen let go" on Close (`window.__wake` has no "released"), and it stops
at part 2's `[data-watch-left]`, gone since ad883994 (Rounds 2n and 2k), so watching together, the live airing and solo never run. Tonight's
Watch along card (gone since d91c6807) now falls back to the watch along's address. Bring it up to today's screens, or say which of the three
the app should still do. Meanwhile check-night-asks.js covers the night's asks, a line's timing and watching together. [S · checks]

### Small engine and server fixes

**501. leagueStates copies every state it hands out, whole, every call** (found 2026-12-18 with PLAN-settle-once step 3: `structuredClone`
was 60% of Home's CPU before cards, called four times a read over the same 64 games). Each screen that moves to cards stops paying it;
until then Tonight, the Games tab, the archive and the stats read many games and copy each. A copy only for callers that change what
they read (stampAirTimes, tidying), or a frozen shared one for those that don't (ONCE_FREEZE already finds a writer). [M · server]

**502. Cards nobody reads any more are never let go** (PLAN-settle-once step 3, 2026-12-18). A seat's cards at marks it's moved past go a
week on when it keeps a newer one, and a game's go with it, but a seat nobody opens again (someone who stopped coming, a game deleted
softly) keeps its last for good: bounded by the seats (a card is about 700 bytes), so harmless now. Once `view` is kept (12 to 35 KB) a
sweep of cards not made for 90 days belongs in the hourly job, with the version rows of games deleted outright (left on purpose, 16 bytes
each: a check world's up and down left 192 on rfl_nights). [S · server]

**504. 0479's room versions take their rows at once, as 0480's did before the fourth review** (noticed 2026-12-18 by the cards lane, PLAN-settle-once
step 3's fourth review; live since step 4a). room_bump upserts a room's version row the moment a row changes, so the order holds within
one trigger but not across a statement's rows or a transaction's statements: a watch along moved from one room to another bumps the new
room, then the old, and another moved the other way at once takes them the other way round; two such writes can deadlock (one fails: a
500). Rare while rooms are few and a move is one person's. If it's worth it, 0480's pattern fits: note the room in the transaction's own
setting and make the moves once at the commit, sorted (cards_note, cards_apply, a deferred trigger on a pending row), with
card-deadlocks.js's pairs as the check. Left to the live-nights lane or the main session. [S · server]

**505. An admin looking as someone (Act as them) still writes, on Home and every screen that stamps air times** (found 2026-12-18 by the
fifth review of PLAN-settle-once step 3, pre-existing: today's read does the same). Through cards the look settles no game and keeps no
card or mark (cards.ts `Reading`), but making a card stamps air times (air-times.ts stampAirTimes), which deals a secret role
(stampSecretRoles), files a host's card or a twist whose time is up (stampHostCards, stampTwists), and a mark worked out runs guard.ts
seenThrough, which moves a follow that keeps up by itself (keep-up.ts advanceAuto). What's written is what the person's own next look
would write, so nothing wrong lands, but the admin's look isn't the read only look the desk promises. Give the stamps and seenThrough a
read only way (worked out in memory, never written) and pass it from every route that reads as someone: Home first, then each screen
that moves to cards. A check in cards-misses.js beside its read-only look: a game with a role to deal and a host's card due, and a
follow that keeps up, written nothing. Weighed by the cards lane (2026-12-18) and left: not small. A secret role's deal is random and
written the first time anyone looks, so a read only look either shows it not dealt yet (the person's own next look deals it) or deals one in
memory that the person won't get; the host's cards and twists the same; that choice is the desk's, and it reaches four modules. [M · server]

**507. The hub reads Weekly Calls and Weekly Bingo games today's way, not from cards** (found 2026-12-18 by the cards lane, PLAN-settle-once
step 3's hub audit). A talk show's calls, and a bingo card whose squares come from the bank, are settled by what everyone on the couch
says (calls.ts saysOn: episode_call_says and bingo marks, by couch_members, only from those who follow the show openly and have seen the
episode) and by whether anyone else on the couch shares the show (othersSharing). 0480 moves only the games the one who said it, or
followed, plays: someone on the couch who doesn't play a Weekly Calls game can change its standing without moving its card. So the
hub's card says `today: "calls"` for such a game and the hub works it out as it does now (no game plays Weekly Calls on production;
bingo games would pay today's cost on the hub). To move them: a trigger that also moves the couch's games on that season when a couch
member's say, bingo mark or follow changes (a couch's games on a season by its members: one more `cards_bump_leagues`, in 0480's order),
weighed against how often follows move (every reveal); then drop "calls" from hub-standing.ts's `today`. [S · server]

**508. Sports results read a game at its own pace today's way, not from cards** (found 2026-12-18 by the cards lane, PLAN-settle-once
step 3's sports results audit). A game at its own pace isn't over, and its table's squares are provisional, until every seat still
in it has played to the end: gameView reads each seat's mark (own-pace-seats.ts paceMarks, each holder's seenThrough), which reads
their spoiler settings (user_settings' results straight away and hidden sports scores) and the sports games they've shown
(sports_shown), and the clock (a game begun that they haven't shown; a shown game counts for 60 days). 0480 moves only that person
for those, never the games they play, so someone else revealing could leave your card saying the game's still on. And today's read
readies such a game (sport-pace.ts: its seats moved on as the next game starts) before it reads your mark. So its card says
`today: "pace"` (sports/results.ts SportCard) and the read reads it today's way, first. To move them: 0482 triggers moving the games a
person plays when their results settings change (all their games) or they show a sports game (their games on the seasons it's on),
weighed against how often people show a score (each tap of Show, on a game night); a moment in the card for the 60 days; then the
read order (pace games readied before marks). One such game on the copy of production, none at strict pace. [S · server]

**509. The measured visit never reads sports results** (found 2026-12-18 by the cards lane, PLAN-settle-once step 3's sports results).
`cpu-cost.js visit`'s people play no sports game of their own, so Home never asks `/api/sports/results` (its lower part, Your sports
games) and the slate step reads only a league's pages: `CARDS_SPORTS` can't move the visit's numbers, and its ceilings can't catch a
change that makes the screen dearer. Give one of the visit's people a game on nfl-slate-fixture.js's slate (a Pick'em of a week
with its finals, say) and its results page in the slate step, then rewrite the ceilings once, against today's code. [S · check]

**513. The reveal's beats read each game as it was before the reveal wrote** (noticed 2026-12-18 by the cards lane, PLAN-settle-once step 3's
reveal design; left alone: it changes no card, and it's today's answer). season-episodes.ts revealSeason reads your games in full
(gamesHere), moves your mark in each (reveal.ts markRevealed), then reads them again for the beats; but both reads are in one request, and
readHere keeps each game's read for the request (request-once, `here:<user>:<league>:<live>`), so the second gets the first's states.
Your mark there is read again (seatsIn), so the beats are at the new mark; what's stale is anything markRevealed wrote into the state: a
late joiner's `lateJoin.seenThrough` (and with it markFor's catchingUp and the beats' view of who's caught up), and whatever reveal.ts
moves for its linked games. Whoever owns the reveal: say whether the second read should skip request-once (a key with the mark, or a
read after the writes outside it), and prove it with a late joiner revealing the episode that catches them up. [S · server]

**486. The spec doesn't know two settings real games have.** game-spec.test.js ("every league in the local database round-trips through its
spec") fails on a copy of production: `settings.about` and `settings.aboutOf` (a typed game's own sentence, game-rules.ts) are in neither
OWNED nor OUTSIDE (game-spec/settings.js). It passes on the lanes' databases, which hold no such game. Say which list they belong to. The
tonight lane's copy holds one now (a "Fantasy league" made 2026-12-11), with `benchFill` and `recommended` unknown too (2026-12-18). [S · engine]
**Done in release prep (2026-12-21):** all four, and Make a game's `make`, are OUTSIDE (game-spec/settings.js), `benchFill` with them as
`perHolderFrom` is: setGame drops every OWNED field a spec doesn't write, so an owned benchFill would have moved weeks already played. The
round trip passes on this folder's copy; "a game's settings outside its spec survive every settings write" proves the writes keep them.

**487. Two sports reads come back in whatever order Postgres keeps the rows** (found 2026-12-17, PLAN-settle-once step 1's comparisons;
the same on production's code). `/api/sports/mine`'s `times` (sports/mine.ts myGameTimes) has no ORDER BY, so any write that moves a row
reorders the list. `/api/sports/calls` shows one game per matchup: with two of a kind on one game (the copy had three copies of a Call it),
which one shows, picks and all, is the first row, and a write to either can swap them. Give both an order (a game's own, then its id), and
say which of two on one matchup the couch sees. [S · server]

**488. A finished game's page asks ESPN for its summary again and again** (found 2026-12-17 at 390 on a local copy: Call it · Chiefs at Rams,
long final, score held, watch along). It fetched the 484 KB summary through `/api/sports/live` seven times in thirty seconds, 3.4 of the
page's 3.8 MB. Production's 30-minute sample had no such calls, so check there first (a final game's page open a minute); if it does it,
stop at the game's end (sports/live.ts, done at `post`). Step 4 of PLAN-settle-once (live nights) counts these. [S · server]

**356. Marks from every couch: a kept time per research result, when couches grow** (W6's harden pass, 2026-12-04). Today each
version move reads every couch's results on the episode (`markResults`; the poll's version counts them too): nothing at a few
couches, a scan at hundreds. Keep each research result's time (the middle of its marks) in a small table or a cache per season and
episode, updated by the writes, and read that. Also worth weighing then: one early mark from a single other couch is the time
(the cover and the Heads up protect you; from three couches on, the middle ignores a stray). [M · server, not before it's needed]

**49. Hits counted once: the season grid doesn't add up to the standings.** In `ActiveRosterLogic.combines`, return true when
`score.hits` is `'pick'` or `'objective'`, so `teamEpisodeBreakdown` takes the engine's path. Done when
`.ui-atlas/campaigns/parlays-probe/repro-6.json` agrees, `known:hits-grid-plain` is zero, and compare-totals.js on a fresh
backup moves no league. Part of [PLAN-sports-ready.md](PLAN-sports-ready.md), step 1.6. [S · engine]

**59. A sport's held waiver week still shows its old time.** After Undo, a week is held until Run now or the next episode airs, but
Backstage and the players' waivers screen still show its old `due`. Send no `due` for a held week (backstage-games.ts,
waiver-view.ts) and say "On hold until you run it, or Week N starts". [S · waivers]

**26. Four lint errors.** `npx eslint src` fails `react-hooks/immutability` at src/components/ui/use-sheet-swipe.ts:40 (`reset`
writes the scrim ref's style, in a hook every new-design sheet uses), and the purity rule at game-page.tsx:147 (`Date.now()` in
render). Write the style through the element, and take `now` from the page's clock. Since then (seen 2026-11-19 on sports-phase0,
the same on a clean tree): the purity rule at lineup-sheet.tsx:183 (`Date.now()` in render, the locks-by-game TEMP-UI) and
`no-require-imports` at src/lib/game/formats/format-timeline.js:22. Done when eslint is clean and the sheet swipe still works.
[S · cleanup]

**37. Couch points: two ties.** Tonight's Stat of the week (`statBoard(...)[0]`) and the hub's Most-watched show take the first of
a tie: use `leadWorthNaming` (couch-standings.ts:445), as By the numbers does. (Its backup gap, `user_days`, closed 2026-12-22 with
59 other tables: docs/HOSTING.md, Backups.) [S · couch]

**64. The engine lab shows a retired spec part.** `when.ownLock` in tests/fixtures/engine-capabilities.json still shows
`extras.lateLock`, which nothing has read since the pace took over. Point the row at the game's pace, or drop it. [S · engine]

**120. Delete two pieces of dead code.** *Done 2026-12-23 (branch clean-up, docs/DEAD-CODE.md) for Up next's plate and its check.* The other
half was wrong, so leave it: `src/lib/game/episode-team-summary.ts` is alive. Eleven files read it: the old design's scoreboard and lineup
pages, and `game-view.ts` and `lineup-view.ts`, which the new game pages are made of.

**237. Signing out leaves this phone getting the account's notifications.** *Built in settings Round 1 (branch settings-plan, 2026-11-20): close at its merge.* `logOut` and `logOutTo` (src/lib/auth-client.ts)
end any acting hour and sign out, but never take this phone off `push_subscriptions`, though DELETE /api/me/push-subscriptions
says signing out does. On a shared phone the next person gets the last one's pushes. Unsubscribe this phone's endpoint before
the session goes (best effort), with a case in check-new-notify.js. Found by the settings audit (2026-11-20). [S · notifications]

**530. A late joiner's mark is still worked out three ways** (noticed 2026-12-18 by the tonight lane fixing the second review, left
alone; found by reading, no failing case built): the reveal reads late-join.ts lateMark (their own, else the episode before their start,
or the show's when earlier at your own pace), and the own-pace Reveal's checks and the game page's ask now read it too; the games read's
week is season-games.ts markFor (their own or start - 1, then the lower of that and guard.ts's season mark, which takes in paceMark,
the furthest own-pace seat's state mark); a move's week is late-join.ts catchingUpMark (the lowest mark of the seat's accounts, else
start - 1, raised to a sport's pace floor). Where two disagree the control offers an episode the write refuses or skips (the second
review's finding 1 was one such case, fixed in the reveal). Make them one rule, with the cases where they differ written down first.
[S · server]

**514. `sports/watching` keeps asking while the app is hidden** (noticed 2026-12-18 by the cards lane, PLAN-settle-once Step 7's poll
list). data.ts useWatching (league scores, a team's page, a fan's call) asks `GET /api/sports/watching` every 120 s with no
`refetchIntervalInBackground: false`, so a phone left on one of those screens in a pocket asks all night; every other poll pauses while
hidden. Add the flag (and check the three screens still update on coming back). Step 7 would later give it a version. [S · client]

**516. A game's air times stamp asks the database eight times, one after another** (noticed 2026-12-18 by the cards lane with BACKLOG
500). air-times.ts stampAirTimes awaits each of its steps in turn (the season's length, its last episode, card choices, vote records,
the air dates, secret roles, host cards, twists), each a round trip to Neon on every game's settle and every read that stamps. 500 took
the CPU out of it; if production's `[timing] readyLeague air=` stays well above the round trips after its release, the steps that
read nothing another writes go side by side (or one read of the season's rows for all of them). [S · server]

**517. A slow first load makes the phone ask again** (noticed 2026-12-18 by the cards lane, from production's 10:09 PM `499`s at 6.7 s and
18.8 s). The app never cancels a read itself: data.ts's fetches take no signal, and ui/loaded.tsx's 4 s cap only puts the page up. So a
`499` is the browser dropping the request: a reload, the app put away long enough for the phone to drop its connections, a change of
network. React Query then asks again by itself: a read that failed is retried up to three times (1, 2, 4 s, paused while the app is
hidden or offline), and coming back to the app re-asks each stale read (one already in flight isn't asked twice). `invalidateQueries`
and `refetch()` cancel a read in flight, which doesn't stop the server (no signal) and asks it a second time. Since cards.ts madeShared a
second ask waits for the first's making instead of making it again, so the server wastes nothing. What's left is what the person sees:
Home's kept reads, then nothing saying a newer answer is coming for most of a minute, which invites a reload. A design question for the
tonight lane (it owns Tonight's and Home's loading): a quiet "updating" while a read is slow. Measure first: production's caddy lines
for a `499` followed by the same path within a second or two say how often it happens. [S · design, tonight lane]

**518. A second server would make the same card twice, and the warm-up shares the server's one core** (noticed 2026-12-18 by the cards lane). cards.ts's makings in flight
(madeShared) are one process's memory, and so is looks.ts's count of the requests in flight that the warm-up yields to (cards-warm.ts).
Production is one process (docs/DEPLOY.md). Before a second process or machine serves the same database: a lock the database holds by
game and seat (`pg_advisory_xact_lock` on their hash, around the making, the kept card read again once it's held) or a row of makings in
flight the others wait on, and the warm-up run by one server alone (an advisory lock for its run). The same move would let the warm-up
stop slowing an unlucky look: it yields between steps, but a look that comes as a step begins waits for it (on one core of this machine,
about one look in five while it runs, 0.1 to 0.8 s; on the micro, seconds). Run in a process of its own at the lowest priority (`nice`
19), the kernel would stop it for a look mid-step. [S · server, when it scales out or if the warm-up's line shows looks waiting]

**519. Most releases make every running game's card again** (noticed 2026-12-18 by the cards lane). The engine hash
(scripts/cards-engine.js) covers every file cards.ts, home-cards.ts and marks.ts reach through their imports, 408 files, so five of the
six releases on 2026-12-17 and 18 moved it: each made every running game's card stale, every finished game's other screens' parts and
every kept mark. The warm-up makes them before anyone looks now (cards-warm.ts; its line after a release says what it cost). If that
line shows releases costing much, narrow what the hash covers to what a card's content can depend on (the engine and the parts'
builders, not logs, timing or request plumbing), with a check that holds the rule. [M · server]

**520. A look before the warm-up reads its list loses a card's other parts to the foreground** (noticed 2026-12-19 by the cards lane, in
the second review of the rebuild fix's cold start). A release makes every kept card stale; the warm-up reads its list of them 5 s after
the start, once it's quiet. A person whose first look comes before that (Caddy hands the server the requests it held through the
restart) has Home's making keep each of their running cards with Home's part alone and this engine: keptParts never merges a part of
another engine's card, and the warm-up's list asks only for another engine's or format's cards, so it never sees them. Their hub then
makes those cards' hub part in the foreground (on a copy, one core: the hub's `21 cards, 5 made`, about 1 s; a look after the list is
read, the case the review found, is made again by the warm-up: `0 made`). Nothing shows wrong, it costs the first hub look a making.
Fixes to weigh: read the warm-up's list of stale cards at once as the server starts (one query, before the bundle loads the engine;
cards.ts's ENGINE from a light module), or have a keep over another engine's card note the parts it dropped for the warm-up to make.
[S · server, if the warm-up's line or the first `[timing] hub` after a release shows it]

**542. A card a read only joined is recorded made in `asked`** (the third review of the rebuild fix, 2026-12-19, a nit; the cards lane
left it for later). home-cards.ts:78 records a card in `asked` as made even when this read only joined another request's making, so
sheetsKept skips asking again at a moved mark. Record only what this read's own making made (a joined card: not `asked`), with a
cards-misses.js case of a joined card at a moved mark. [S · server]

**522. The warm-up drops games and episodes from seatless cards while a season's game is live** (the third review of the rebuild fix,
2026-12-19, a nit; the cards lane left it for later). cards-warm.ts:135 removes the sports, games and episodes parts from every card on
a season with a sports game being played, but a seatless card's games and episodes parts don't read the feed there, so the warm-up
leaves them for the first look to make. Leave out only the parts that read the game live for that card (homeList's `partsLive`), with a
cards-misses.js case of a seatless card on a live season. [S · server]

### Small UI fixes (one Impeccable polish pass)

**531. Three more flashes under the slow filmstrip, outside Tonight** (noticed 2026-12-18 by the tonight lane, left alone: the same on
9531a39e, before the second review's fixes): `check-flashes.js --slow`, both worlds. The Games tab (tab-games, load-games) shows "The
show, the games and what scores" while your games' read is held, then it goes and the page shifts 0.40 (pace world) to 0.74 (night
world) as the games arrive: hold the games' place as Tonight's wait bar does (show/wait-bar.tsx). Settings (load-settings) shows "…" for
a frame, with a shift of 0.18. The chat (load-chat, night world) drops a "Today" line once its read lands. [S · UI]

**533. Tonight's own reads start when the page mounts, about 1.3 s after the tap, not at it** (the same round): the bumper starts the
show's, your games' and the episodes' at the tap (tune-in.tsx Warm), and the page mounts under it once the scanline has passed, its
sections' reads going then, beside the first three (one call). At the tap they'd need their keys known without the page (a copy of
each section's, which drifts) or the page mounted before the bloom (whose clip runs on the page's thread and would stall). A second
against today's 15 s; worth it only once the server is fast. [S · UI, data]

**534. Back during Tune in's hold isn't checked** (the same round): the browser's Back while the bumper holds should leave it to fade
when its fold finds no show header; nothing tries it. Add the case to check-tune-in.js. [S · checks]

**535. One outline on the timeline means two things** (the same round's cold read): the card's chip (your next) and the next airing's
are both outlined, and the reader had to guess which was which ("one outline style is being used for two meanings"); an own-pace
Reveal has no card chip, so the episode after yours is a plain number there and a chip for a watcher. The user kept them side by side
(2026-12-18); their look is the words-and-craft round's. [S · UI]

**521. A face on Tonight's timeline can change colour when your games arrive** (the Tonight first-view round, 2026-12-18): the ruler
draws faces in the colours your games give people (show/people-look.tsx), which aren't known until the games read is in, so a face
drawn while it waits can recolour. Nothing moves or goes, but it's a change between frames (the slow filmstrip's rule). Hold the faces'
own colour until the games are in, or give the colours from Home's read. [S · UI]


**527. The game page's own-pace Reveal says "this game only", but your linked games on the same episode move with it** (the code review's
fixes, 2026-12-18): its note ("Results for this game, at your own pace." / leagueReveal's "this game only", show/game-page.tsx) predates
linking; reveal.ts markRevealed moves every linked game you're in step in (late-join.ts revealAcrossGroup), which the ask now counts ("Its
results play next in your 2 games": exactly the games it carries since the second review, the games read's catchUp.along since the review of the final fixes). Say it the same
way in the note, or reveal only this game (a choice for the words round). [S · words]

**528. "Airs Fri" for next Friday on the Episodes tab and the lineup sheet** (noticed 2026-12-18 by the tonight lane, left alone): the
Up next row (show/episodes.tsx 325, 327) and lineup-sheet.tsx 187 say `Airs ${airTime(t)}`, a weekday at any distance, so on a Friday
next week's episode reads as tonight's. clock.ts lockTime already has the rule (the date past six days); the timeline's day uses
ruler-chips.ts dayWord. Swap them in and re-shoot the Episodes frames. [S · UI]


**384. A toast covers a sheet's bottom button while it's up.** Ask an AI's Copy says "Question copied. Paste it into any AI chat…"
over the sheet's own Use this answer (the toast's floor is read outside a sheet: toast.tsx floorOf), so pasting a ready answer at
once taps the toast. In one run of check-new-desk of seven (2026-12-04) it still covered the button 30 s on, past its 2.6 s, which
nothing explains yet (a ToastHost remount clears the hide timer: worth a look). Lift a toast above an open sheet's bottom bar too,
and find why one stayed. The check now waits for it to go. Noticed by 119's runs. [S · UI]

**385. A game's page asks for one reveal twice, and its pick says Locked over Reveal first.** On a game page while you're behind
(check-reveal-first-link.js, sam on new-fixture's pool), the page's "Ep 4 and 5 are out · Reveal Ep 4" card and the in-place
moves' "Reveal Episode 4 first · Reveal Episode 4" are one action shown twice, and the moves' header says "Ep 4 · your pick ·
Locked" while asking you to reveal Ep 4 before you pick (the pick it means is Ep 5's). One reveal on the page; the moves say
whose pick waits. Through impeccable (clarify). Noticed by 66's check. [S · UI]

**386. Watch along's calls ask an episode you're behind on and get 409s** (the calls lane's: show-calls). Sam (new-fixture, seen 3)
on a game page logs `/api/seasons/<id>/watch/3|4|5/calls` 409 (Conflict) several times a load: nothing shows, but a page's console
fills, and checks that count page errors have to filter it (check-reveal-first-link.js does). Ask only an episode you can open, or
answer it quietly. Noticed by 66's check, 2026-12-04; for the calls lane. [S · calls]

**388. Manage this game's Invite card names the preset, not the game.** A game started from the gallery's Salary cap (named "ZT Salary
Cap") says "Invite people to Weekly Lineup" (its preset's name) on Manage this game (check-recommended.js's cap-settings shot). Name
the game as its header does. Through impeccable (clarify). Noticed by 234's check, 2026-12-04. [S · UI]

**389. A sport's game played alone says "at your own pace · moves lock as you each watch" over picks that lock at kickoff.** The
Confidence tile's sheet (story-slate-midweek.js, "confidence"), just you on the couch, recommends own pace (lockOf: runs.alone),
so its bottom line says moves lock as you each watch, under "The rest of Week 9 · 14 games" where the games already begun are
refused at either pace (check-slate-midweek.js). Say what own pace means for a game whose picks lock game by game, or don't offer
it there. Through impeccable (clarify). Noticed by 383, 2026-12-04. [S · UI · sports]

**246. Two people on one couch can share a face colour.** In Manage this game's Who's playing on the zt_nd couch, two of the four
share a colour in most runs (src/lib/people.ts picks a colour by account id, from six; the fixture's ids are new each run). Faces stay told apart by picture and name, but a row of
plain initials reads as one person. Found in Settings Round 4's ripple check; for a colour pass (keep the hues, deal them per couch
so nobody on a couch shares one). [S–M · UI]

**238. Say "filled for you" where the bench filled a slot.** Settings Round 3b's 165 fills an empty starting slot from the bench
(`ActiveRosterLogic.filledFor` names who), but neither the reveal nor the person's lineup says so yet: the spec's "the reveal and
the person's lineup say 'filled for you'". A line in the reveal's lineup beat and a tag on the lineup sheet's face, through
Impeccable. Found in 3b's check; the next session on the reveal or the lineup sheet takes it. [S · UI]

**228. A sport's lineup sheet puts the best guard in "G", not "PG".** The sheet's tidying (SlotLogic.assignment) puts an earlier
starter in the narrower slot, judged by how many values a slot lists: the NBA's G slot takes one ("guards", a position group) and
PG takes two ("PG", "G"), so G reads narrowest. The lineup is legal either way; it only reads oddly. And since ESPN's NBA rosters
list only G, F or C (checked 2026-11-20), PG and SG each take any guard: the slot labels may want to say G (the 4.0 words, or 4.2's
lineup editor). Found in step 2.3. [S · sports]

**51. Outlast in reverse says "Fewest points wins".** The most points still win. Drop the note at game-page/model.ts:427, or say
what reverse means ("the earlier yours go home, the more they bank"), through impeccable's clarify. The same as DN-22's first
half. [S · game page]

**121. The own-pace finish plate reads final too early.** pace-plate.tsx's FinishPlate shows "3rd of 4" as final while friends
are still behind, and "1st of 1" for someone alone. Say "Currently 3rd of 4" until everyone has finished. Alone (no computer
players), show the game's own measure instead of a rank. Check on night-fixture's own-pace case. [S · game page]

**20. Backstage › Members names two games of a kind alike.** When two games share a `gameName`, use each game's own `name` in
members.tsx's `roleLine`, its game list and the Computer players heads, as games.tsx's `twin` does. [S · desk]

**102. Previously on says "Nothing to recap yet" while Home loads.** Opened cold from `/home?page=previously`. Pass whether Home
has loaded into `PreviouslyOn` (couch-pages.tsx), and show a skeleton until it has. [S · hub]

**35. The welcome page's "Nothing on" is too faint.** landing-page.tsx:519 colours the guide's empty day `var(--field)`, under
3:1. Use the muted text colour. [S · tour]

**95. Two table leftovers from The numbers.** The Cast tab's show lens (`NumbersTable`, cast.tsx) should name people through
`castName` with a clash count, so two Kristins read "Kristin C." and "Kristin F.". Your sheet's season table (`PersonSeason`,
game-week.tsx) needs GameTable's `gutter` cover beside the pinned cells. Check at 390 on a 14-episode season. [S · cast]

**96. Person-sheet leftovers.** (1) `inkOn` (game-week.tsx:28-34) reads `hsl()` numbers as RGB, so a week tag on a light show
colour gets white text at 2.6:1. (2) Pass `onFlag` to the game page's `DrillSheets`, so Something wrong works there. (3) Give
the drill's castaway, stat, pick and compare levels an error state instead of a pulse that never ends. (4) A hairline or short
fade under the sheet header (ui/sheet.tsx). [S · cast]

**104. Bounce easings DESIGN.md forbids.** `cubic-bezier(.34, 1.45, .64, 1)` appears in new.css (nd-dock-in, nd-vote-in,
nd-pip-land, nd-stamp, nd-line), show-bar.tsx:199, reveal.tsx:1063 (the standings reorder) and toast.tsx:54. Replace each with an
ease-out after checking what it moves, and leave swipe-pager.tsx's finger-driven spring alone. Done when `1.45` appears only in
the landing pages. [S · craft]

**105. The shared sheet's Back and Close are 40 px.** The stepper's ‹ › are 40 × 36. Make all four 44 px (`size-11`, the same
icon), and check that a long title still fits at 390. And the toast's Undo, 28 px tall (src/new/ui/toast.tsx; round 19): the one
way to take back a game just made. [S · craft]

**34. The optional button's edge is too faint, app-wide.** `Btn`'s optional tone (src/new/ui/parts.tsx:19) uses the faint
`outline-input` edge (1.2–1.6:1). Move it to `outline-edge`, the Control Edge token Settings already uses, at least 44 px tall.
A visible change everywhere, so show the user a before/after at 390 first, then look at the other
`outline-input` uses on controls. [S–M · craft]

**122. Small UI fixes found in the cleanup.** Each is S:
- The Games tab says "Start your best three" for every lineup game: `games.tsx:54 lineOf` should read the game's slots.
- A library rulebook's Delete (desk/rulebook.tsx:184) is mid-page and instant. Move it to the end, with the hold to confirm
  that every other desk Delete uses.
- Backstage for a Game admin: hide Competitive mode's dimmed switch, and title the game's ⋯ sheet with its name, not its type.
- The gallery's first view says "Community and saved" twice: keep the row and drop the matching chip.
- Chat's fold over a show someone only watches offers only "Show them anyway (may spoil)". Add "Seen Ep N?" first, through
  step-through.tsx's guard.
- A sport's Waivers page: mark a deadline inside 24 hours with `--plate-line` (waivers.tsx, DESIGN.md:373).
- The stat board's "Nobody" chip under "Who has them in" reads as "nobody has them" (cast-sheet.tsx:1061): rename it (for
  example "Just the show"). Check Outlast's open row for a repeated "On riley's team".
- No text under 11 px in src/new (21 `text-[10px]`). Ties read "T1"
  on Stats as elsewhere. ShowArt's fallback fits the Episodes tile. Toasts sit clear of first run's Back.

### The Designs-needed words batch

**123. Words for twelve Designs-needed items.** One words pass through impeccable's clarify, on the explorer plan's DN 5 (a
co-op game's lives on the first screen), 6 (a shared question's split), 9 (the rider on a question the couch settles), 11 (phase
names, never an id like "Redraft at merged"; this fixes describe.js's `phaseWord` too), 16 (a rollover's total), 18 (Weekly Calls'
rule by the show's kind), 19 (confidence picks' worth), 22 (Outlast in reverse, with 51), 23 (who chose the top scorer's twist;
delete the stale "No screen yet" comments on the twist and group-slots routes), 24 (the captain on past weeks), 25 (a draft
spread across tribes) and 29 (a pool that skips a night). Also, an Outlast that starts after Episode 1 says in How it works that
everyone starts with the points of those already out. Done when each DN entry is marked done with its commit. [M · game page]

### Production check-ups (ask first: a short session on the desk and in the user's Chrome)

**124. Production look-ups.** Each is a read, then a small fix if one is needed:
- Survivor 51's run schedule on the desk: does it write bingo squares a day before each episode? If not, add bingo.
- The bot VM's `/opt/llm-browser-api/server.py`: does it have the JobQueue and honour `priority: "now"`, so a Describe ask jumps
  research's queue? Correct HOSTING.md:1342 either way, and deploy it with the user's OK if it's missing.
- Vercel › Usage: is Functions Storage still over its 10 GB (14.52 GB on 2026-10-24), and is it old deployments? Trim retention
  if so. Is an unread `ANTHROPIC_API_KEY` still in Vercel's environment (GitHub's secrets no longer have it)?
- Neon on the Launch plan: its usage numbers, and delete rehearsal branches past their 7 days. Write the dated numbers into
  HOSTING.md's Limits table.
- Below Deck 13's Cast page: about 10 crew, or the whole run's 40? If 40, Ask our bot and Send.
- The Traitors 5: run Cast › Not a group, so no board shows who the Traitors are, and set The Traitors (US) cast word to
  Player/Players.
- Seats whose name differs from their account's (one existed in the 2026-10 copy): run `profile.ts renameSeats` for them once.
- Which KLIPY key production has. If it's a test key, request the production key before a second couch joins.

[S · hosting]

- **242. story-strip-night.js shoots the Games tab's old glance.** Its TEAM and GLANCE_OPEN frames tap `[data-glance-tiles]` and
  `[data-glance-more]`, which the Games tab's round (2026-11-21) removed (who you've got is the longer row's faces now). Noticed, not
  fixed: the script is the episode-night strip's story, not this round's; repoint those frames at Your moves or drop them when the strip
  next needs a story. [S · scripts]

---

### Home, below the posters (branch `home-below`, 2026-12-23; docs/design-round/home-below.md)

- **760** Ask them ("What do you watch?", once ever, on each friend's own Home) is built and switched off (the desk's Settings). It waits for the user's yes.
- **761** Talked about last night has only met the stand-in Reddit. The morning after it's released, read app_settings `tv_talk`: are they the shows people
  here would know, and are the counts right? If it's mostly anime, the ask goes to the shows on last night's list instead.
- **985** What a page left open since the older Home may still ask for goes a release after it did (`old-home-out`, 2026-12-25): the columns `user_settings.hub` and `user_settings.champ_closed` (a migration,
  after a backup), `CouchHub.feed` (sent empty), `OwnSwitches.seasons` (`lib/sports/hide.ts`), `PUT /api/me/profile`'s quiet yes to `hub`, and what's hidden from the guide's `hidden: true`. [XS]
- **987** What the first-time tour kept, with nobody to read it since it went (`old-home-out`, 2026-12-25): the columns `user_settings.tour_seen_at` and `user_settings.tour_reached` (0158). To drop with 985's, a
  release after this one, in a migration of its own after a backup. [XS]
- **763** Getting it ready as the show's own page (the audit's 7, its last line): a show added opens at once and each part says so until it's in, where
  today a sheet steps through it. Not begun.
- **764** Wrestling is listed as a sport on TVmaze, so WWE and AEW are on neither a day's list nor a league's line. Searching finds them.
- **765** On a 320 px phone Home's yellow button reads "WATCH E…" beside "I've seen it" (the stage, as it's live; the work under the posters left it alone).

## Next: worth doing, about a session each

**641. Uploading your own art for sports, made easy (the user, 2026-12-21).** "we need an easy way for users to upload their own art
for sports. I think AI already gets casts headshots and the api gets the show art." For a show, the art and the cast's headshots arrive
by themselves (TMDB, and the bot's cast pages). A sport has neither for its teams: the app never shows a league's or ESPN's logos, so a
team is our badge (abbreviation on colour) unless a couch sets its own picture, and only the user's own couch has pictures (the one-off
load, 2026-11-22). The member upload is PLAN-team-logos.md's L3 to L5 (the Terms page, a couch's team pictures, takedowns on the desk)
and its safety step (re-encode on the server, a classifier, CSAM scanning, a report button): settled, not started. "Easy" is the new
part: one place a couch sees which teams have no picture yet and adds them in a few taps (from the phone's photos, several at once),
only that couch sees them, and grandma never meets a file dialog's jargon. Design round first (L3 to L5 together, as the plan says).
[L · the sports lane, after the big-4 cells]

**642. A setup wizard, eventually (the user, 2026-12-21: "there might be a need for a 'setup' wizard eventually. probably backlog
that").** One guided pass for whatever a couch's new show or sport still lacks, instead of finding each gap on its own screen: a
show's rulebook, cast, headshots, art and air schedule (Getting it ready's call sheet already loads these and shows what's still
being researched), a sport's team pictures (641) and which teams or players a game draws from. Each step offers the free way (the
do-it-yourself ChatGPT ask, or by hand) beside the bot's, as PLAN-diy.md's ladder does, and says when the bot is paid automation
(PLAN-monetization.md). Not before 641 and the monetization plan's gate exist. [L · design round first]


- **245. A sports squares game passes the engine lab's check on a show.** (Numbered 238 until 2026-11-21, a number another item
  also had.) Found by story-tonight-patterns.js (2026-11-21): a
  board (squares) spec passes `specProblems` on ZT Survivor 51, but it settles on a game's two final scores, which a show's
  episode doesn't have, so it could never pay out. Categories and slates are refused there; squares likely should be too. For the
  engine session (Noticed, not fixed: branch tonight-night).

### The type scale (docs/PLAN-design-system.md step 2; the named-styles step, 2026-12-20)

**612. ✅ Done 2026-12-21 (session 44, the lane's end; decisions.md "Lane 5, the lane's end"; what's left is 615). Lane 5's build: parts 3 to 7, then the lane's end** (the redesign lane, session 40, 2026-12-20; decisions.md "Lane 5, part
2"; the round docs/design-round/l5-intent.md (B1 to B41), l5-pfd.md (P1 to P7), l5-shape.md (C1 to C41); before frames
.ui-atlas/stories/game-types/l5-before/mid-alex/; witnesses `game-types-world.js up --state=<...> --predict`). Done in part 2: the
explorer's adapters (core-runtime-51), W8 to W13 on the real routes, BACKLOG 611, the frames, the round. Done in session 41: part 3
(03f6dc1e, C1 to C11) and part 4 (6a855a33, C12 to C15; decisions.md "Lane 5, part 3" and "part 4"), with the main session's six
decisions on part 2's named choices (.session-loop/notes.md, 2026-12-20 ~8:20 PM). Done in session 42: part 5 (0dc575ef, C16 to
C24) and part 6 (2d4c7e8a, C25 to C32; decisions.md "Lane 5, part 5" and "part 6"). Done in session 43: part 7 (2cca4076, C33
to C41; 39a5cf92, the reveal's tables for calls and bingo; decisions.md "Lane 5, part 7"; its leftovers are 613) and the found
item's server half (8b7b9de0: the bet route holds a seat behind to its bonus bets, the main session's release-1 item). **Left:** part 4's rest: Standings' "Still in
play · up to 18 points" a row a person (a read of each seat's live calls' most) and W9's watcher line ("Sharonda and Mike picked to
win, 2 each"); parts 5 and 6's rest: C20's "Answer: Idol found?" lead for a call opened mid-episode, C21's line stroke (scaleX 300
ms) and "Counts when two of you tick it", C28's rolled-over pot words (no world has a rollover yet), the Bets tab's ticket as its legs
with ✓ ✗, C32's tap opening the person's whole order and "Points left" (it toasts the order now), Standings' "Bank after each episode"
columns "Won" and "Bank" and the board's "Bank 1,047 · 380 ahead of Riley"; **found:** ~~the server lets a seat behind draw on its
bank~~ (fixed 8b7b9de0), and e2e-play.js's bank driver drags the old sliders, gone from the page (it keeps `[data-bank-bar]`'s attributes);
the main session's notes on parts 3 to 5's shots (2026-12-20, for part 7 or the end check): the Calls tab's names cut ("Shar…") and
the cast row's "Sharo…" (full names, or wrap), the Winner as four rows of one face (group by pick: "Sharonda: You, Riley · Mike:
Jordan, Sam"), the boot-order board (the real order so far as a first column with names, faces named or tappable, each green dot on
its face), the plate's "Tied 1st · still in" before any point on every tab (and "still in" beside your own face reads as you), My
calls' boot-order caption printed twice and the 17th slot alone, and the Games sheet shot while loading (the main session's
notes.md entry of 9:00 PM adds: "Nothing open right now…" in two lines ending on one word, say when the next opens or nothing; the
place hidden before a point on every tab's plate, 013 still "Tied 1st · still in"; the sports lane's show-side leftovers, part 27:
one yellow a screen on the show plate grid, the lineup sheet's lock rule said twice, "pts" on show screens, Settings' "per window"
and "The game decides"); ~~(e) part 7~~ (done, session 43); (f) the lane's end: the after frames on every state
(page and tabs before the watch along's; wa, chip and door last; `notices` before the bell; beats on a --held world), the check
(Impeccable critique with the detector as an isolated sub-agent, PFD evaluate, a cold read) and one batch, the catalog's letters,
witnesses and FRAMES, `game-types-grid.js check`, the grid republished, lane 5's story at 390 naming part 1's three choices, part
2's named choices and the witness gaps (W19 not made; objectives have no witness); the long checks once; "Lane 5 complete at
<hash>" and release 1's notes. [L5 · redesign]

**613. Lane 5 part 7's leftovers** (the redesign lane, session 43, 2026-12-20; decisions.md "Lane 5, part 7"; frames
.ui-atlas/stories/game-types/l5p7-wip/, l5p7-wip3/, l5p7-wip4/). Each a shape item built short:
1. **C36's opened card:** Tonight's card for a game of questions opens to Standings and the plays as every card does; the shape's
   own (each question's split, everyone's cards, everyone's bets and net) waits.
2. **C38's rest:** the sheet's bell line without the place ("· still 1st": the sheet read has no standings); the day-of bonus bets
   push ("Bank Night: 100 bonus bets · use by 8:00 PM"); Weekly Calls' night ("2 of 2 right": its calls are the calls store's, not a
   sheet); the end lines in the game's own words ("You won Called It · 31 of 48 right"); check-new-notify.js wasn't run (this
   worktree's .env.local has no VAPID private key: the main session's to run, as its expectations changed in session 42).
3. **C39's motion:** W11's squares lighting in episode order and the line drawing, W10's calls turning, W12's bank counting up
   (`count-roll`); the slide's marks land, the rest is still.
4. **The reveal's fact for a lines game** says points ("3 points ahead of Riley" on Bingo Night; Weekly Calls' "2 points behind" are
   right calls): changeOf's leadWords takes the game's unit.
5. **C35's verdict at your moment:** the door's marks are the sheet's (at your mark); the row's are at your moment. The door's could
   read the row's (OwnNight).
[L5 or the gallery pass · redesign]

**618. The gallery pass and short games: what's left after the step's end** (the redesign lane, session 48, 2026-12-21; decisions.md
"The gallery pass, part 4 and the step's end"; the check: PFD evaluate 66/100, Impeccable critique, a cold read). The step is built and
shown (617). Left, none blocking release 2:
- **Trivia's facts' questions repeat week to week** on a season still airing ("Who left first?" every week): only researched questions
  are never asked again (trivia.ts `askedBefore`). Deal a facts' question you were asked last round only when nothing else is left.
- **Start a game's footer:** the heart beside Start it and "Tells 3 who watch it" read unclear to a newcomer (a "Save" label; "We'll
  tell the 3 others on your couch"). Ways to play it's summary under Knockouts doesn't say the lowest score goes out, and the options'
  lines say "each week" where the summary says "each episode".
- **Call the finale early beside Season predictions and Seal your winner** read alike in the cold read: give each a first word that
  names its difference; the nudge's line, the header and the summary should say the same span and question count.
- **Sips:** the card's title still says Bingo with Sips on; "line" and "1 line called" are jargon ("No rows to win while Sips is on";
  "Bingo: 1 row done, all shows"); the profile's row looks tappable and isn't. The Sips chip's yellow outline.
- **Dashed tiles** ("Needs more episodes") stay dashed (the user's create-a-game mock kept dashes; never stripped unasked).
- **check-start-a-game.js** passes the gallery and the base screen through a rule's change screen, then fails at Computer players'
  controls (`[data-gallery-controls] [data-control="n"]`): bring its steps past Who's playing up to today's setup.
- **Find a game by name's sheet** is still titled "Every kind of game · 56 games" (it lists the fourteen and finds the 35).
- **The walker** (redesign-map-walk.js): route g's 18 of 21 was casey's walk, and the check was wrong, not the page (lane 7,
  2026-12-21): casey is in neither game, so the page rightly shows Join, and the steps for your own team and pick (lift a bench row,
  tap your castaway, tap a face) had nothing to tap. Those steps are marked `player` and skipped where the Join tab shows; alex takes
  21 of 21, casey 15 with 6 skipped and none failing. h all 12; route l can't run in this lane's world (its season is
  undefined: "/show/undefined/tonight"), so it needs its world brought up before it checks anything.
- **Ways to play it on a sport's tile** and on a Play it again game (617's last item): still not shown; decide once a sport's catalog is
  cut.
[gallery follow-ups · redesign, release 2]

**617. The gallery pass and short games: what's left after parts 1 and 2** (the redesign lane, session 46, 2026-12-21;
decisions.md "The gallery pass and short games, parts 1 and 2"; BACKLOG 614 the step). Built: the fourteen tiles, How long, Ways to
play it, Find a game by name, Call the finale early (engine, words, Start a game), the late-season nudge (efdf8846, 076b776d).
- **Part 3 built (session 47, 6b642c1f):** the watch along's Bingo chip for everyone, Sips, Title quote as a call, your called lines
  on your profile (decisions.md "The gallery pass, part 3").
- **Done (session 48, f86838cf, f006c8a0 and the docs):** Trivia always on, on Tonight; the step's check and its batch; the stale
  check's base-screen steps; Call the finale early's sentence; the nudge reshot. What's left: 618.
- **Next, the rest of the step:** Trivia always on, on Tonight (after you've
  watched, last week's answers beside it, the couch's scores, a season tally). Tonight already has a "Bingo and trivia" row a watched
  episode (night.tsx EpisodeExtras, useTrivia, useEpisodeBingo): build on it, don't add a second.
- **Then:** the step's one check (Impeccable critique, PFD evaluate, a cold read) and one batch, the story at 390 (the seed's list),
  the keep-passing checks, and golden and blind once (Call the finale early is an engine change).
- **check-start-a-game.js is stale past the gallery** (it fails after the Start on "your own moments shown" and
  `[data-gallery-stretch]`: the base screen's own moments and stretch line moved under rows before this pass). Bring its
  base-screen steps up to today's screen.
- **Call the finale early when fewer are left than N:** with three left and early 2 it locks as the next episode starts (the game's
  first), so the sentence reads "before the last three episodes" on a game of three. Say "before it starts" when the lock is the
  game's first (describe.js knows the span, not the finale; the gallery's input does).
- **The nudge's frame** hid under the tab bar in an element shot (gallery-pass-shots.js now centres it; reshoot).
- **Ways to play it on a sport's tile** and on a Play it again game: not shown (sports keep their own catalog; again opens as it
  was). Decide whether a sport's tiles get the same once its catalog is cut.

**616. Busy buttons: what's left after the main flows** (the redesign lane, session 45, 2026-12-21; decisions.md "Busy buttons"; the
user, 2026-12-20: "an action button should indicate that it's been pressed and we are in a "loading" state"). The control and the main
flows are built (story https://claude.ai/artifact/UQjTvPcCfZJs3YB8WaAgtb). Left: (1) the ratchet's 379 flagged taps in 129 files
(`npx eslint --suppressions-location scripts/design-system/style-baseline.json --no-suppressions src/new` lists them; the desk has 26
files of its own busy flags): each step moves the files it touches onto `Btn action`, or marks a one-tap pick with its reason; (2) Score
it's tap (score-typed.tsx, its own `saving` and ref), the desk's row Accept/Reject (no guard at all: `void accept(f)`), the game page's
in-place swap (league-page.tsx `data-lineup-act`), Settings' switches and the act sheet; (3) Show the score is deliberately not held
(it can ask first and wait on your answer): if it should hold after the ask, split showScores at the ask; (4) BtnLink with an action
(a write, then go) isn't built: no main flow needed it; (5) the many hand-made busy flags left beside a wired action (draft, waivers,
invite, profile, desk): the control carries them now, so each can go when its file is next touched. [any step that touches them ·
redesign]

**615. Lane 5's leftovers after its end** (the redesign lane, session 44, 2026-12-21; decisions.md "Lane 5, the lane's end"; the check's
frames .ui-atlas/stories/game-types/l5-check/ and l5-after/). From 612's list, not built: Weekly Calls' "Answer: Idol found?" lead for a
call opened mid-episode; C21's line stroke and "Counts when two of you tick it"; C28's rolled-over pot words (no world has a
rollover); the Bets tab's ticket as its legs with ✓ ✗; C32's tap opening a person's whole order and "Points left"; Standings' "Bank
after each episode" columns "Won" and "Bank"; e2e-play.js's bank driver (it drags the old sliders). From the check (critique 26/40,
PFD 64/100, the cold read): Sure Thing's grid in rank order with drag to reorder (PFD 3, critique 2: the cast's order with badges
reads backwards); the boot order's future rows folded ("12 still to go") and its greyed faces said (out, not wrong); a watcher's Join
on a game called once ("joining now: call a winner…") and on a bank ("starts with a bank of 500"); a seat behind on Bank Night shows
"20 bonus bets still to place" on its plate and "60 bonus bets for Ep 6" in its head (two counts); the bell's old bingo lines one row
an episode; the end chart's bank label 1951.7 (league-moments.tsx's season chart); the pot's "Answer" among "Bet"s; Long Game's head
before the lock says "Ep 6 · your answers" (season calls aren't an episode's); the "Locked in for Episode 6" toast over Score it; the
lane's own pre-existing lint error in lineup-sheet.tsx:186 (Date.now in render, not lane 5's). [Gallery pass or later · redesign]

**614. The gallery pass and short games: release 2's first step** (parts 1 and 2 built 2026-12-21, session 46; what's left is 617) (the user, 2026-12-20: every verdict on the keep/fold/drop list,
"take them all", https://claude.ai/artifact/2RMHbsCuq1E6kaFXNEQkUN; and short games, "yes, add short games to that step"; memory
gallery-keep-fold-drop, redesign-release-plan). Runs on `redesign` after lane 5 (release 1 is cut at lane 5's end); the seed is
.session-loop/inputs/seed-gallery.md. **What it covers:** Start a game from 56 game types to 14 tiles, the other 35 becoming options
inside them (typing any still makes it; existing games unchanged); Bingo, Live calls and Title quote into the watch along, with a new
drinking game (Bingo's card played as Sips, off by default); Trivia always on, on Tonight, with last week's answers beside it; Bingo &
trivia, Twist of the week and Me vs the bot dropped. Short games: "How long" up front in Start a game (preset to where the season
is), a once-question that locks N episodes before the finale and is settled by it ("Call the finale early", a general dial value),
and a late-season nudge on Tonight about three episodes from the end. [Gallery pass · redesign]

**611. ✅ Fixed 2026-12-20 (lane 5 part 2): the check's own clock, not the code.** `k.airs(4)` moved the season four days back,
which put Episode 6 at 8:00 PM ET today (the fixture has it about four days off): aired, and counted by bingo's own table
(leagueBingo's `through`, the latest aired), only when the check ran after 8:00 PM ET. Lane 4 ran it in the evening. Now
`k.airs(5)` (Episode 6 yesterday at any hour, Episode 7 still days away); ALL PASS. The original entry: **check-mini-stages.js fails two lines** (found in lane 5 part 1, 2026-12-20): "Bingo's own table: alex's line at 5" reads 0 for
everyone while the overall counts alex's 5, and so Episode 7's "each seat's three stages added up" misses it. It fails the same at
dc719db7 with lane 5's changes set aside, so it isn't 607's; lane 4 part 5 saw it pass at 04906ab6 (the same code), so suspect the
clock or the local database (a bingo card's squares for today). Not yet tried on origin/master. [L5 part 2, with W11's bingo · redesign]

**610. The game page's compact bar runs a two-word name together** (noticed in lane 5 part 1, 2026-12-20): scrolled at 390, Lineup
League's bar reads "LINEUPLEAGUE" (its condensed caps drop the word space; .ui-atlas/stories/game-types/l5-607-after/mid-alex/
scores-ep4.png). [the type scale's follow-up or the gallery pass · redesign]

**609. Lane 4's leftovers** (the redesign lane, session 38, 2026-12-20; decisions.md "Lane 4, part 5"; lane 4's story
https://claude.ai/artifact/GMgdVQTw9BxnMKEmToL6Ui). Each with who takes it:
1. **Fresh picks' own reveal slide:** Pick Two's slide is the table's change ("Still 2nd · 1 point behind Riley"); the night's two
   faces with their points, as a lineup's starters (episode-view.ts's fresh-picks part, reveal-slides.tsx). [L5 with its picks games,
   or the gallery pass]
2. **An extra on a glance view has no witness:** nobody holds a mulligan at mid-season in W7, so "mulligan ready" and "buyback ready ·
   2 points" were never shot (game-types-world.js handPicks: keep one seat's mulligan). [whoever next touches the world]
3. **The check's smaller findings:** "0.0 an episode" under every fresh pick (show-pick.tsx's lead; "No points yet"); the Games sheet's
   five due dots (PFD: no single "now"); Nine Lives' place slot a number ("3 lives") where the chip and plate have hearts; a watcher's
   points cards in the night's order beside "Alex leads" (the cold read read them as totals); Home's and Tonight's counts of what's due
   (6 against 5); sam's "Picks are closed for Episode 4: you picked Carter" repeating the head. [the gallery pass or a polish step]
4. **The lane's hand-typed sizes** (the detector's cross-check): league-page.tsx's lock chip `text-[12px]`, reveal-slides.tsx's
   totals `text-[17px]`/`text-[19px]`, live-cards.tsx's chip `text-[10.5px]` (copied), the reveal's 40px line (copied): named steps.
   [the type scale's follow-up]
[L5 · redesign]

**608. ✅ Lane 4 (pools and survival) done 2026-12-20 (session 38: the after frames, the check and its batch, the catalog, the grid
version 6, lane 4's story https://claude.ai/artifact/GMgdVQTw9BxnMKEmToL6Ui, the long checks; leftovers in 609).** The original entry: what's left after part 4 (the redesign lane, sessions 34 to 37, 2026-12-20; docs/PLAN-game-types.md
"L4"; the round docs/design-round/l4-intent.md, -pfd.md, -shape.md; decisions.md "Lane 4, part 1" to "part 4"; before frames
.ui-atlas/stories/game-types/l4-before/mid-alex/ (id-seeded faces: re-shoot the pairs or caption the difference), part 2's l4p2-wip/ and
l4p2-wip2/, part 3's l4p3-wip/, l4p3-wip2/ (mid-held-alex: the reveal), l4p3-wip3/ (casey, sam), l4p3-life/, l4p3-w6/, l4p3-w6b/, part
4's l4p4-wip/ (W6 before part 4), l4p4-wip2/, l4p4-w16/ (W16 before part 4's couch tab and glance views), l4p4-w16b/).
**Built:** parts 1 to 4: A1 to A27 (part 4: A19's and A20's rests, A21, A22, W16 Together A24 to A27, W6's world scoring), the main
session's B (a streak counts nights) and its "All set" rule (asksOf); (c) settled as words (the door's empty pick is locked once you
watch: "No pick"). **Left, (d) only:** the check (Impeccable critique with the detector as an isolated sub-agent, PFD evaluate, a cold
read) and one batch; the after frames on every state as alex, casey and sam (`game-types-world.js up --state=<before|draft|mid|final|end|archived>
--pools [--held] [--pairwise]`; page and tabs views before the watch along's, wa and chip/door LAST; pairwise (W16 and the tier-3
witnesses) at mid under their own label; beats on the held world, W16's co-op slide among them; `notices` before the bell, W16's
line among them); the catalog's letters, witnesses and FRAMES (tools/game-types/catalog.cjs: W16 now has frames), `node
scripts/game-types-grid.js check`, md and html, the grid republished at its URL with its img files; lane 4's story at 390 (the model:
.ui-atlas/stories/lane3-story.json). The long checks (golden, blind, the rehearsal) once at lane 4's end: a streak counts nights since
part 2, and part 4 added the co-op walk's nights (a read beside the lives).
Named choices for the user (the story names them): A, three pools at one lock (built as each game's own with "2 more"); B, decided by
the main session: a streak counts nights. Part 3's: "Pick 2 who stay"; "+0 Ep 5"; the run chart's cells filling their pitch; the bell's
pool line at your reveal only. Part 4's: "Finale counts double" for the shape's "Double points tonight"; the grid's "2×" under Ep 1;
the next column's tick, ring and dash; the door's "No pick" for yours instead of a button; W16 keeping "My answer" and "1 point if
you're right". [L4 · redesign]

**607. ✅ Side bets dropped 2026-12-20 (lane 5, part 1; decisions.md "Lane 5, part 1"; check-side-bets.js, side-bets-dropped.test.js).**
The original entry: **Drop side bets** (the user, 2026-12-20, verbatim: "yes, drop side bets in lane 5"; relayed by the main session; the first item of
L5's seed). No new side bets from the release: the Side bets section, its sheet, Start a game's and Settings' offer, and the strip's and
the bell's lines go. Every existing bet and its points stay in each game's history and totals, read-only, so no standings shift.
(602 to 606 are the Reddit lane's, on redesign-reddit.) [L5 · redesign]

**601. The type scale's decisions ✅ decided and applied 2026-12-20** (the user: "take your recommendations on all 12"; 7e442cba; the story https://claude.ai/artifact/KzjDndoKtCrZqBQmMSFfih; named-styles-inventory.md "Settled"; decisions.md "The type scale"). Still open below: radius and control heights' rename, ShowArt's fallback name. The original entry: **then its visible slices** (the user's to decide; the specimen, each option a real frame at 390:
https://claude.ai/artifact/Kumqh9wTSP2VmAkBUNtk4y; docs/design-round/named-styles-inventory.md "The scale's decisions"). Twelve
places where one role is set several ways today, each with a recommendation: the subtitle (13 or 14.5; rec. 14), the small muted
line (12.5/13/13.5/14; rec. 13), a row's name (15 or 16; rec. 15), caps in a sheet (upright or italic; rec. italic), the bar title (20
or DESIGN.md's 22; rec. 20), the gallery's title card (rec. italic 900), the kicker's one setting, small buttons (rec. 15), numbers
by slot (15/22/26), body 16, line heights in the reading roles, and the game table's long number. Once picked: DESIGN.md, the roles'
values in globals.css, then plan step 8's slices (each a screenshot story). Also left from the plan: radius and control heights'
lossless rename (step 1's second half) and their place in the ratchet. [M · design + code]
- **Two latent bugs the rename found, left as they are until then:** the game table's long number never shrinks (`text-[11px]`
  beside the square's `text-[12.5px]`, which always wins: src/new/show/game-page-parts.tsx 824, 826); ShowArt's fallback name is
  always 30px, so five callers' 11, 14 or 15px never apply (src/new/ui/show-bar.tsx 51 and its callers).
- **Noticed, not this step's:** `npm run lint` has one older error, react-hooks/purity in src/new/show/lineup-sheet.tsx 186 (an
  impure call during render), and four warnings (unused ItemRow, `first`; two location.assign). For whoever next touches those files.

### Reddit in the watch along (lane R, 2026-12-20: docs/design-round/reddit-chat-shape.md, decisions.md "Lane R")

- **602. "Show swearing" beside "Hide names":** two switches next to each other in Settings › Watch along whose sense runs opposite
  ways (on shows swearing, on hides names). The user asked for the setting to hide names; renaming the swearing one ("Hide swearing",
  on by default) is the user's call. [S · words]
- **603. Production's desk has no subreddit for any show** (the 12-20 backup: Survivor's too, though BACKLOG 454 said to set it). Since
  lane R, none set means found by the show's name, so nothing is needed; after the release, read one Survivor and one Traitors
  episode's /api/reddit/episode on production to confirm, and set the desk only where the found one is wrong. [S · desk, main session]
- **604. Sports: names covered, not rendered in a check.** The sports chat covers its players' surnames with Hide names (type checked,
  the matcher unit tested), but check-reddit-covers.js is a show's; a sports game with a stand-in thread would prove it. The sports
  chat also has no "thread up to your mark" (the ask was the show's watch along; a game thread follows the game clock): offer it if
  the user wants it. [S · check; M · build]
- **720. Reddit's amount and its switched-off threads on the account** (the talk's slice 2, 2026-12-23): both are kept on the phone (`gys-reddit-amount`,
  `gys-reddit-silenced`: src/new/ui/reddit-panel.tsx), so a new phone starts at A few with every thread on. Settings' other watch along choices are the
  account's (`redditSwearing`, `redditNamesHidden`): one column, then the phone's copy as the first paint's. [S · build, a migration]
- **721. A game's clock button** (the talk's design check: neither reader could say what it does): a show's clock is its own button, a game's is an icon
  beside the score (src/new/sports/live-view.tsx, `data-sport-sync`). [S · design]
- **722. A public room's threads and people** (the talk's slices 3 and 5): `whoGets` knows a room's host and its guests, and nothing passes `room` yet: the rooms are
  on branch `party`. Its people read (faces, dropped off) is a couch's; the host's actions go in the same list. [M · with the rooms]
- **723 to 726. A tap made with no signal**: built on `lost-signal` ([PLAN-lost-signal.md](PLAN-lost-signal.md), "Built" and "Ten holes"), for release once the outsider has read what changed (2026-12-24). What's left of it besides:
  - **725** A pick before an episode's lock, tapped in time and sent late: it would be fair, and it reaches past the watch along (the plan, "A pick before an episode's lock"). Written down, not built. [M]
  - A result scored with no signal isn't in Tonight's list until it's in: only its toast says so. [S]
  - **724** **Before rooms of strangers** (what an outsider found that a couch of friends can live with, 2026-12-24): before any public room opens, [M · with the rooms, 722]
    - the phone writes a football question and its odds (`makeOf`, midgame.ts): "At least 1 point by the end of the game" at 33% was taken four times of four. The server should ask only what `promptsOf` would.
    - while ESPN refuses the server no call ever closes (`hadAt` knows nothing), so nothing's late and nothing's refused.
    - only answers given live should count in a public room: late ones, and ones by somebody's word that they're behind, are for people who know each other.
    - somebody whose mark says they've seen the episode can still answer one of its calls by hand, for a point (`actOnCall`, show-calls.ts).
    - the app's clock set ten minutes behind with the television on: own pace, and known. A clock of one's own still gives any moment, by hand.
  - `check-talk.js --game`, "late in the third", wants one of Reddit's comments standing by itself. When a friend's line happens to be the last there, they're all folded above it, which is right, and it says "0 drawn"
    (two runs of three, 2026-12-24). It should take a folded row as well. [S]
- **948. A unit test that failed once** (2026-12-24, 6:45 PM, `lost-signal`): `tests/goes-by.test.js`, "a name set by hand stands for good, and so does one taken off by hand", in a whole run of the set on a busy PC. It passed in the
  whole set an hour before with the same code under it, and three times alone after. Why isn't known. Watched for. [S · if it's seen again]
- **727. `shows.subreddit` allows one subreddit** (its database constraint), though the code reads several (`subsOf`, reddit.ts): the desk can't give a show two. [S · a migration]
- **728. `check-new-watch-along.js` from its hub part on** (about line 965) walks the hub as it was before the channels: it fails there, nothing of the watch along's. [S]
- **729. What a cold reader tripped on that was there before** (the watch along's last look, 2026-12-23): "Score it, next: Reward" reads as rating the show for a prize; "Ad break"
  reads as a sign, not a button ("Pause for ads"?); "On your square, 4–7" under a 24–17 reads as another score ("24–17 is on your square"); a kickoff's TOUCHBACK label runs past the field's
  edge; a pick-six is drawn as "Intercepted, 16-yd return" and never says touchdown. And seen by us: opening a game while a scoring play is drawn showed 24–10 for a moment, then
  24–17 (the field's `hold`, live-view.tsx). [each S · design]
- **605. A show with only post-episode threads** (a streaming drop: The Traitors USA's double episodes) finds none, on purpose (its
  comments come from people who've seen the end). Could be offered once you've finished the episode. [S]
- **Noticed, not lane R's (for the main session):** the unit-test failures on the redesign branches (21 on `redesign` at
  f651d90e). Done on `release-prep` (2026-12-20): each intended, none a product regression; the table, what each commit moved and
  what the lanes keep breaking are in docs/design-round/release1-tests.md. Left: the local database's round trip (game-spec), which
  skips without `.env.local`, and the sports lane's rule 2 test (patch in that file) once redesign-sports merges.

### Faces

**600. Everyone gets a face by default, unique on their couch: built on `redesign` (2026-12-20), with migration 0485; the story
https://claude.ai/artifact/7whn8ampbC1ZYjUD8kLtyq; decisions.md "Faces for everyone".** What's left: the reveal's plates and the chat
draw the faces (Avatar) but weren't shot; the bell and the push carry no faces (words only); TinyFace (16-18 px) keeps initials by
decision. The original entry follows. (The user, 2026-12-20, M: "start assigning users random avatars
(and allow them to upload their own or pick from the bunch as long as no one else on the couch has the same) it makes user's
squares more identifiable"). Today someone without an uploaded picture is a coloured square with an initial (src/new/show/people-look.tsx
PersonTile; src/lib/people.ts colourOf and the couch's colour rule: whoever didn't choose a colour takes the next one nobody there has).
- **The source: DiceBear** (MIT library), generated in the app from a seed (npm `@dicebear/core` and the style packages): no outside
  calls, no limits, nothing about anyone leaves the app. Each style's art has its own licence, checked against dicebear.com/licenses
  and the package's own metadata (9.4.3, 2026-12-20). The people styles with no credit needed (CC0): Notionists, Lorelei, Open Peeps.
  With a credit line (CC BY 4.0): Adventurer, Micah, Personas, Big Smile. The sample sheet, each style on the couch colours at 30, 46
  and 80 px with a Squares corner: https://claude.ai/artifact/79ZZj2h5baqEQk9BNhH5nn. **The user picks the style there first.**
- **By default:** a face seeded by the person's id, drawn on their couch colour, so at Squares' 30 px the colour still says who it is.
- **To change it:** the profile offers a grid of faces in the chosen style, Upload (it exists: pictureUrl) and "Use my initial". A face
  someone else on one of your couches already wears shows as taken, with whose it is (the waiver claim sheet's pattern).
- **Unique on a couch:** random seeds don't repeat in practice. A face you pick that another member of a couch wears is refused there,
  as colours are.
- **Kept small:** store the style and the seed, never an image. Draw the SVG wherever PersonTile does, cached.
- **Never** a real-photo bank (randomuser.me) or AI-made faces: real or realistic people with unclear rights, and odd beside the cast.
- Designed the usual way (Intent, then PFD, then Impeccable, at 390). Check it on the Squares board, standings rows, Tonight's faces,
  the watch along's people and the reveal's plates.

### Engine and rules

**325. Co-op counts a behind player's answer once they catch up** (the user, 2026-12-01, Lane B round 1's call 3). Today a co-op
night (A11 part 3, `AnswerLogic.walk`: "whoever's answers count: everyone in it from their start and caught up") counts only the
answers of people caught up when the episode settles, so Sam (two behind) had Ep 7 right and the couch still lost the life.
- **The rule:** an answer made before its lock counts once its player has watched that episode, so a lost life can come back; the
  couch's result settles only once everyone in it is past the episode (or out), and "lost by all" can undo itself until then.
- **Display:** show the life as pending while someone with an answer hasn't watched: "Ep 7 cost a life · Sam hasn't watched yet, and
  Sam's answer could still save it", on the couch's tab and Tonight's row. It needs a small design pass; nothing is drawn yet.
- **Settled:** spoilers hold, since the answer is Sam's own, made before the lock, and the couch sees it only once Sam reveals.
- **Checks:** the walk on own-pace co-op worlds (`glance-world.js`'s together game with `--behind`); a campaign case where a behind
  answer saves the last life.

[M · engine + a small design]

**48. A team game with a cut ends at Episode 1 when nobody's on a team yet.** `Seq.lastLeft` counts "none left" as "one left",
so a teams game with a cut, started at own pace on an aired season, ends at once. Skip nights no team plays. The assumed rule is
that such a night counts for nobody: say so in the step, and the user can overrule it. Done when
`.ui-atlas/campaigns/parlays-200/repro-185.json` plays on and `known:teams-none-left` is zero. [S–M · engine]

**67. A draft that opens mid-season when someone's behind (the user's 67-A).**
- **A private draft:** each person drafts when they reach the stage, from who was in when it started (`GhostLogic.teamAt`).
- **A draft with turns, in a live game:** the next episode's lock is the deadline. A seat that hasn't picked gets picks made for
  it, hidden until they've watched.
- **At own pace:** it waits, says who it's waiting on, and whoever runs the game can go on without them.

Design the moment a stage's draft opens along with it: a strip item on Tonight and one push, spoiler-safe, with the deadline.
First drive the draft room as explorer actions (the explorer plan's Next), then lift the refusal at start-game.ts:190. The same
as DN-33's "next stage's draft". [L · engine]

**125. An open episode's call can change after a rulebook edit.** Once an episode's first call is made, store its two moments
with it (or on the episode), and have calls.ts read them back before working them out from the rulebook. Done when a
mid-episode rulebook edit leaves an open call unchanged. [S · engine]

**126. Computer players' bingo cards and calls aren't stored.** Store a bot's card and calls when each episode is graded (a
migration), so a later edit to the bank or the cast can't change its past nights. A review finding from the wizard merge.
[S–M · engine]

**127. Start a game allows Outlast setups that can't work.** An exclusive Outlast with more people than castaways still in runs
out of castaways mid-draft (start-game.ts:650): refuse it, or switch to shared ownership. An Outlast over a span too short for
anyone to lose a castaway ends in a mass tie: warn, or don't offer it. Check the gallery's How long options. (PLAYTEST-REPORT
findings 3 and 4.) [S · wizard]

**28. Survivor 51's games apart: two fixes left.**
- **Make every game match compares by person, not value.** decision-apply.ts:94 and :109 call any existing move or role for
  that person "preexisting", whatever its value. Compare the value, and add a check-match-season.js case where a game holds the
  wrong tribe.
- **Research misses second-place tribe wins.** Reword survivor.js's `wonTribeImmunity` and `wonTribeReward` to "a tribe that
  won (first or second, when more than one wins)", before the next season with tribes.

"Who decides results" is under Waiting on you (168). [S–M · research]

**128. A game of guesses can't double the finale.** A draft can take `score.times` (points multiplied in named episodes); a game
of questions can't. Add it, with its words, the gallery's "Finale counts double" and a tracker row. [S · engine]

**129. Undoing a cut in starters doesn't put trimmed lineups back.** When a game's starter count goes down, lineups are trimmed.
Undo restores the count but not the starters it trimmed. Keep them in the change's undo record. [S · engine]

**130. A sport's shared-team game at your own pace runs its waiver weeks on the season as it stands.** A show's don't since 2026-12-25 (branches `levers` and `levers-3`): none has weeks, and a move is made at its own person's episode and
counts from their next (`AsYouGoLogic`; docs/design-round/replacements-build.md, slices 2 to 5). Left: a sport's (slice 7), where a seat that's behind and swaps someone has the move logged at the league's latest game. [M · engine]

**131. At your own pace, answers that depend on each other may settle early.** A question settled by the players' own answers
(match the majority, split the pot, only unique answers) seems to settle for whoever reveals first, on the answers in so far:
answers.js `playersVerdict` (:555-575) has no wait for own pace. Write a test that proves it first. If it does, hold the
verdict, saying "Settles when Joanna reaches Episode 3", until every human seat has reached the episode. [M · engine]

**132. "Pick from one tribe" still shows as Coming.** The engine can't limit a pool to one group as it stood at the game's start.
Build `pool.where.group` in PoolLogic (read through `viewThrough`, so a later swap doesn't change who was eligible), describe it,
and turn the gallery's option on. [M · engine]

### Game page, Tonight and the reveal

**536. On a slow server, Tonight from another tab shows a guess or two at its 4 s cap, then changes them** (the tonight lane, 2026-12-18,
the third review's journeys): check-flashes.js `--slow` games-tonight and again-tonight, on the new and pace worlds, before and after the
review's fix alike. Tonight's own reads start at the tap, so Loaded shows the page at its 4 s cap (MAX_MS) with some still held: the
strip's "Pick who stays · Locks Tue 8:00 PM" becomes "Replace Carter · Pick who stays · Due Mon 8:00 PM" when the moves read lands (~11 s),
and the last-watched chapter's "Your GIF" becomes "Add your GIF for … Nobody on the couch has yet" with the bingo card, the stat of the
week and the season so far (~15 s). The spec's rule (tonight-tune-in-load-spec.md, "sections still reading past their 4 s") is that a
section still reading keeps its own loading look: the strip and the GIF chip draw a guess instead. Make each keep its loading look (or
wait for its read) and the journeys pass. The fast server (the cards lane's) hides it. The night world adds the timeline's "· Out now"
(gone at ~12 s), and its load-chat a "Today" divider gone at 16 s (the chat untouched by the review). [S · UI]

**538. A team two people share, one behind: the control keeps offering the reveal you've done** (the third review, finding 4's other
side, 2026-12-18): your own mark moves, the seat's stays at the lower one, so the games read still offers you that episode; the write now
says "Waiting for the other person on your team" (never a success that changes nothing), but the control should say it in place of
Reveal, naming who. Needs the seat's other marks in the games read (seatsIn has them). [S · UI]

**540. Catching up at live pace with an own-pace game further behind, that game's view stays at the other's mark** (the branch review's
finding 2, 2026-12-18, left alone for the main session: it's the spoiler guard): where you are on the show never runs past your own-pace
games there (guard.ts seenThrough, paceMark: the furthest any own-pace seat catching up has revealed), and a late joiner's seat in a game at
live pace isn't counted. So someone catching up there at 6, with an own-pace game at 5, reveals 7: the write moves that game to 7 and now
answers its beats (it said "Waiting for the other person on your team" after writing), but its view stays at 5 and the games read offers
Episode 6 there, each Reveal answering its beats again. Counting a live-pace seat that's catching up in paceMark, when there's an own-pace
one too (never alone: that would cap someone who watches live), lets the show follow what's been revealed. check-reveal-linked.js's "held
on the show" case sets it up. [S · server]

**541. A linked game whose state can't be read breaks every other reveal that carries into it** (the final review's finding 4,
2026-12-18, left alone for the main session): markRevealed's carry across the linked group (late-join.ts revealAcrossGroup) moves that
game's membership mark, then breaks on its state (cast-props.ts stampCastProps on a cast that isn't a list), so the reveal in the game you
tapped answers an error after its own write, and the broken game's mark has moved while its state hasn't. The own-pace Reveal's one write
now skips games it couldn't read (season-episodes.ts catchUpRevealMany passes gamesHere's unread); a game's own catch-up and the airing
reveal still carry into them. Either skip a linked game whose read fails there too (each carry in its own try, logged), or move the mark
only once its state's write succeeds. check-reveal-linked.js's "can't be read" case breaks one game's stored cast. A game whose state
write breaks (read fine, its UPDATE refused) does the same (the review of the three asks, 2026-12-19, finding 2): the one write no longer
carries between the games it writes itself, each its own (check-reveal-linked.js's zt trigger case), but a carry into such a game outside
the write still fails the game carrying it, its write done. [S · server]

**46. Head to head: what's still missing.** The game page round built this week's matchup, the champion, no OUT marks, quiet
weeks explained and the playoff cut line. What's left: the playoffs as a bracket, round by round; playoff rounds marked in the
season grid; a shared week shown as half a win; and the Games tab's head-to-head glance (with 133). Run check-explorer-page.js's
head-to-head step first, build what's missing through impeccable, then mark DN-3 done. [M · game page]

**40. The engine's words, checked over every spec.** describe.js leaks a phase id when a season's words have no name for it
(`phaseWord`, describe.js:100) and may run sentences together. Add a check that runs `describeSpec` over every corpus spec and
flags a phase id, a doubled heading or a sentence with no break, and fix what it finds. In the same pass (impeccable's clarify),
fix the words left from Rounds 1–2 and G1: "1 moment", a card's lines counted as lines, a phase-to-phase span keeping its start,
no "0 points" where a ticket pays, a one-moment draft said as "Only crying scores", and a fitted draft size explained. Pin each
case in tests/describe. [M · game page]

**133. Episode night: the glance shapes left.** Build the Games tab's remaining glance shapes from strip-night-spec.md's table:
head to head, a question sheet, bingo, Weekly Calls, best ball and a draft, each one row that opens in place. Give Round 3's
night row (whats-on.tsx `NightRow`) who you started, not just whether you're in. Done when night-fixture.js `--extra=6` shows
every type in its shape and seven games stay near 3,140 px. [M · games tab]

**134. Reveal beats that need data the reveal doesn't carry.** Add to `revealIn` (episode-view.ts): the opponent's starters and
points in a head-to-head week, once locked, drawn as two lineups on one scale; the predictions beat question by question; and the
own-pace reveal's before-and-after standings table. Make the episode page's lineup the same signed bars as the reveal. Show the
reveal in one place, the progress control, not again in the Games tab's card and Chat's fold. Check with story-reveal-plates.js.
[M · reveal]

**103. One episode at a time's leftovers.** (1) One phrase for where you are: "You're up to" against "You're through". (2) Name
the episode, with its air date, at the recap's end and in "I've seen Ep 10 too". (3) A home for a mark's Undo beyond the first
beat's toast. (4) The ruler's dashed run readable at 30 episodes. (5) No red count on a played show; red is for leaving. (6) Seed
couch GIFs in step-fixture.js so the recap's GIF slot can be seen filled. [S–M · episodes]

**135. What the drill pass left.** A game's points in its page header; the castaway sheet's header the same from every way in;
"Who has them in" hidden when nobody does; more than one holder line on Outlast's row. The Compare flow and the next pass's order
are under Waiting on you (169). [M · game page]

**860. (Built 2026-12-23 on `games-due`, with the drawing: db/sheet-dues.js.) Nobody was reminded about questions, bets, trivia or Weekly Calls.** One push now for everything due that night, by the app's own reading of what's still to answer.
**861. Weekly Calls past the season's last episode, behind:** open until it's watched, and Home doesn't list them (calls.ts callsMade reads the next to air). [S]
**862. A sport's player who's behind gets "Ep 9 waivers close at 8 PM · Reveal Ep 9 first to claim"** six hours before a week runs, though adding and dropping is optional and an optional thing is never a push (the user, 2026-12-23); and a sport's week isn't an "Ep". A show's went on 2026-12-25. With a sport's own round (replacements-shape.md, slice 7). [XS · sports]
**863. At your own pace, a draft that's yours to start, or a team still to pick, isn't on Home:** the show's strip, the Games tab and the game's page all say it first (pace-plate.tsx), Home lists nothing (runnerItems and playerItems leave own pace out) and says
Watch Episode 1. Since 2026-12-25 that Watch asks "Pick your team first?", so nobody loses an episode by it. [S]
**865. Out of a pool without having seen it:** the strip offers the next pick, Home has stopped asking, and the app takes it. One of them tells; both should go on asking till they've watched it. [S]
**866. (Built 2026-12-24 on `games-due`: scripts/dev-test/due-check-sports.js, five faults found and fixed, PLAN-games-due.md part 4.) The due check for a sport's games.** The big four; golf, tennis, racing and MMA aren't in it.

**867. Home ticks "All set for Ep 6" for somebody whose only game asks nothing** (an Outlast team between its draft and its finale): asksOf says "each" for a draft with a finale question (action-items.js, hasDraftQuestions). The strip says "Nothing to do". Its answer is kept on cards, so their version goes up with it. [S · games-due]
**868. (Built 2026-12-24 on `games-due`; waits for the user to see it.) A game's own page:** a save there brings the next game's move, and a missed pick is said once.
**869. (Built 2026-12-24 on `games-due`, migration 0511; waits for the user to see it.) "If you like" takes this week's trivia and the next episode's calls,** in the one line, each put away on its own. Bonus bets left aren't in it. [S]
**875. A lineup's reminder and the picks' come as two pushes** when a sport's season league and its Pick'ems lock at the same game (lineup-pushes.ts, pick-pushes.ts): one for them all, as a show has. [S · games-due]
**876. A lineup's problem is told once a week:** an empty place told on Monday isn't told again before Sunday's last lock (lineup-due.js `toldIn`). Once more on the last day it can still be fixed? [S · games-due]

**136. (Built 2026-12-23 as scripts/dev-test/due-check.js, by the engine's own answer; the waits below are part of it.) One count of what's due, everywhere it's shown.** Add a step to a night-fixture check: for one seat at one time, compare
/api/me/home's due moves with each show's moves on Tonight's strip and the Games tab's rows. Cover a waiver owed before airtime,
a draft turn, a late lineup and two games of one kind. Done when a mismatch fails the check. [S · tonight]

**137. A sport's waiver result offers the empty slot.** On the ran week's "You got …" plate (waivers.tsx), when the move left a gap
in the open week's lineup, add one button, "Start them in …'s place", hidden once the lineup is set. (A show's lineup fills itself.) [S · waivers]

**138. The blind draft room has no "Needs" line.** In a game with needs, the blind draft room should say what your team still
needs ("Needs: 1 Interior"), as the snake room does (`DraftGame.needs`). [S · cast]

**259. A wrong episode write-up or headline can't be fixed.** The AI search's write-up and headline (season_episodes.summary,
.headline: "In this episode" on Tonight, the reveal, Episodes) are saved once and never re-asked or edited. Tonight hides one that
names nobody who left, or a headline whose vote count isn't in the write-up (recap-text.ts namesAnyone, headlineAgrees), but a
wrong count or a wrong twist with the right names still shows. Add an edit and a clear on the desk's season page, a re-ask when
an episode's results go final, and a "Something wrong?" on the panel, in line with "the AI settles, a person overrides" (memory
ai-settles-by-default). Until then, by hand: `scripts/fix-episode-text.js` (2026-12-21: a JSON of { show, season, episode,
headline?, summary? }, dry by default, `--apply --expect=<fingerprint>` writes only those fields in one transaction and refuses
text changed since the dry run; production through a clipboard window). First used for Survivor 51's Ep 1 and 12. [M · tonight]

**260. "In this episode", what the round left open** (docs/design-round/tonight-writeup-bolder.md, "Open"):
- The headline on the episode's own page: Episodes' "What happened", which "Ep N recap" opens, shows the write-up but not the
  headline.
- The tag says "In this episode", repeating the block heading. The design review's idea: the air date or the episode's title,
  which is what Joanna can't place.
- A sport's write-up opens with the final score, which its headline already gives.
- DESIGN.md's type scale is behind the code: the stat title and the headline are 18 px, used 36 times in src/new. The detector
  flags them as off the scale.

Each goes through impeccable. [S · tonight]

**261. Noticed in the write-up round, not fixed.**
- The reveal's "In this episode" plays before "who went home", and a write-up in story order names who left in its last sentence,
  a beat before the Out cards. The reveal's own order is for its owner.
- "Nobody left in Ep N." shows for any show that isn't a sport, a talk show included, where nobody ever leaves.
(docs/design-round/tonight-writeup-check.md, "Noticed, not fixed".) [S · reveal]

**262** and **263** done (2026-11-23): every screen names a team's game by its two teams (show-words.ts epName: long, short,
tag, col, narrow), pushes and timeline lines too; a prop sheet's picked player opens their season. Left over: **264**.

**264. Left over from naming sports games (262).** Each small; review at 390 on a team's season (scripts/dev-test/story-props-table.js):
- The hourly move reminder push ("Ep 6 locks in about 3 hours", remind-moves.js remindMessage) still takes the season's `ep`: its
  callers (the reminder job in db/, move-nudge.ts) need to pass the game names.
- The couch hub's feed (couch-hub.ts FeedItem: "revealed Episode N", "called BINGO on Episode N") carries no names.
- Ranges stay numbers ("Ep 4 to 6 are out", "Episodes 2–4's stats", a span's "Eps 4–9"); cast-sheet.tsx BoardRow's "Out · Ep N" has no
  words; game-week.tsx AthleteChart's fallback axis label; getting-ready's FillState words.
- Tonight's waiting card and results ruler speak a show's words for a sport ("Who went home usually lands a little after the episode
  ends", "Early results · Who went home"): a game's final, not an elimination. [S · sports]

### Design rounds from the explorer's Designs needed

Each is one round through the design process, ending in a screenshot story and a pause.

**139. Answers that settle.** DN-2, 17 and 7 together: season-long and whole-game answers once they settle (a Season calls block,
the finale reveal leading with who won, a knocked-out player's answers). Then 14 (parlays), 15 (multipliers), 12 (bounties), 13
(teams' own standings), 20 (the weekly card's words), 4 (when only some moments count) and 8 (large stakes). [L · game page]

**140. A sport's waivers.** DN-32 (what a held week is doing, and its settings in a game at your own pace). A week with nobody free says so instead of
"Any swaps this week?". [M · waivers]

**141. A game in stages.** DN-33 (what each stage gave each seat, a waiting stage that says "Starts at the merge", the next
stage's draft opening) and DN-40 (head to head in stages: your record in the current stage, the next opponent, the overall by
places). Also P0's product findings that Round 5 didn't cover, on the `preview` branch: Tonight and the Merged stage saying SET
before its draft, Your moves tabs for a waiting stage, and a later stage's team sized to who's left. After `preview` merges.
[L · game page]

### Start a game

**484. The watch along's games behind one line: built, push waits** (the user, 2026-12-15: "the watch along should have a games expander so we
don't have a ton of game cluttering the view"). Four games or more are one line ("10 games" over their names) that opens the list and
stays as left for the night; folded, a game that moves says so on it and opens its card beneath for 8 s. One part for both live views
(src/new/ui/fold.tsx FoldGroup). check-watch-games-fold.js. Seen on the sports view too (four games on one game). Noticed there: check-sport-live.js fails seven lines with or without this (a game is a fold line now, not an open card; no Reddit comments arrive in the fixture). [S]

**483. A question about the episode needs a game moment, or a player moment with its subject** (the user, 2026-12-15, from Rotating host on
The Traitors Australia 3: "The host's questions: Voted with the majority", Yes or No: "it asks predictions that have no subject, they are
player moments rather than game moments ... game moments should be shown in places where player moments show (or that player moments need a
subject)"). A season's moments are labelled for a person's row ("Voted against the majority"); asked as a yes or no they're about nobody,
and most are a yes every week. Where it shows: Rotating host's card and Prop bets' sheet (bases.json's lists are Survivor's, so fitMoments
fills them from the season's moments in the rulebook's order); the Prediction sheet's, Betting pool's and Parlay's second and third
questions (askAbout: "Who does it: Voted to end the game?", "Does it happen: Voted to banish again?"); Does it happen? and the suggested
questions in Start a game. Second fault, same code: the swap takes the biggest-scoring moment (biggestFirst), which on The Traitors is one
that only happens at the finale, asked every episode. Wanted, for any show: (1) a question that stands alone, with a subject ("Does anyone win
a shield?", "Does a Traitor get banished?", "Who wins a shield?"), from the same clear-label rule as 481, or the show research writing each
moment's question beside its label; (2) only what a recap would say, isn't a near-certain yes, and can happen that episode; (3) the ways out
offered as yes or no too (ownQuestion refuses one: pageFacts' moments leave them out, though the engine settles `banishedAsTraitor` from the
exit). Stand-ins made by hand that day, as the pattern to aim for: the user's Prediction sheet and Betting pool on that season. [M · start a
game, rulebooks]

**482. An auction and a hat draw on a season that's aired: built** (2026-12-25, branch `own-pace-start`; found 2026-12-15 by `games-with-bots.js rehearse --spoilers`). Both read who's still in from the season as it stands, so at your own pace a hat
dealt nobody, an auction closed the moment it opened, and a refused bid said "already out" of somebody who goes home later. They read the cast as it stood before the game's start (`GhostLogic.draftCast`), as a turn-based draft always has, and no
airtime closes an auction of a season that had aired. [PLAN-own-pace-games.md](PLAN-own-pace-games.md), "opened before its first move".

**481. Moments that can't be read two ways: built** (the user, 2026-12-15 and 16: "Picked at the traitors turret should 100% either be renamed
or removed", then "we might need to sharpen that prompt to tell it to make sure the moment text can not be ambiguous"). A segment whose pick
sends someone home now says what being picked means (`picked`): leaves builds no moment of its own (leaving already scores), stays reads
"Picked to stay at the Rose Ceremony". Both research questions ask for labels that stand alone; the scoring review names a moment that reads
two ways and never removes it (tried: it took good ones out too). Asked for real: The Traitors Australia answered leaves, The Bachelor
stays. tests/clear-moments.test.js. The Traitors Australia 3's was switched off by hand. A pick that puts
someone on the line says "At risk at the Nominations" (found by researching The Challenge fresh). "In danger of being murdered" is 479's label: measure first.
"Turned down the offer" now says "Refused to become a Traitor" (from the role's own name).

**480. Joining a game whose every question has locked** (noticed 2026-12-15, from the user's screenshot: Andrew joined Season predictions
after it locked). Every question there is asked once and closes at the game's start, so someone joining later has nothing to answer and
stays on 0 all season, and nothing says so before they join. Not decided: say it on the join sheet, don't offer it, or let a late joiner
answer what hasn't settled for them. The row itself is fixed (answers in words, "Answered none: Andrew"; check-season-said.js).

**477. Start a game at a later episode, without spoiling anything** (the user, 2026-12-15; parked the same day: "park this idea in
the backlog"). Start a game never offers "Episode 2 to the end of the season" to someone who's watched nothing. The decided rule: a
game opens for you once you've watched the episode before it starts; until then its team, lineups, picks and predictions are closed,
behind one card ("Opens after Episode 1"). Plan, order and what must never show: [PLAN-later-start.md](PLAN-later-start.md). **Part
of it is a spoiler live today:** joining a game that starts past where you are lists only who's still in (14 of 18 in the check), so
its step 1 (a seat's mark is the lower of where you are and the episode before the start) is worth taking by itself.
scripts/dev-test/check-later-start.js fails on it now and is the test. [L; step 1 alone S-M]

**478. Which way out counts: the rough spots** (2026-12-15; backlogged by the user the same day; [PLAN-at-risk.md](PLAN-at-risk.md)
part 1). On The Traitors a survival pool or a guess can count murders, banishments or both. Left:
- A pool that counts one way out still reads "Pick who stays" in short titles: the strip, Tonight, Your moves and notifications
  (strip.tsx, your-move.ts, moves.ts, push-events.ts). The game page, the pick sheet and the rules already say "won't be banished".
- Computer players name the person most in danger for both "Who's murdered?" and "Who's banished?", so always the same one
  (bot-logic.js). The second should be someone else.
- Describe (a game typed in words) can't ask for it: "a pool where only banishments count" plays as any way out.
[S each; the Describe one S-M, measured on its bank]

**479. The "at risk" label** (the user's idea, 2026-12-15; backlogged by the user the same day; [PLAN-at-risk.md](PLAN-at-risk.md)
part 2). When an episode ends on a cliffhanger, the people the show has named as at risk get a label wherever you pick: names said in
the turret, votes when a Round Table is cut off, whoever is up for The Challenge's elimination. A label only: no bonus points, nobody
blocked from being picked. It needs one new research question an episode, filed with the episode that named them. **Measure first:** ask
it on finished episodes and see how often it gives the names, and how often only the person who left (which would spoil it); if it can't
be trusted, stop there. The prompt's words are the user's to approve. [measure S; build M]

**429. A fresh icon set for making a game (2026-12-07, parked by the user: "i can always give you updated icons later").** The 62
game pictograms and the other graphics, each by code name with what it stands for and looks like now:
[design-round/create-a-game-art.md](design-round/create-a-game-art.md) (and its page, https://claude.ai/artifact/RvCmQem9xBhWxCipMrWir8).
An SVG redraw elsewhere didn't land; nano-banana couldn't run (VISUAL-ASSETS.md, "the redesign through nano-banana"): the MCP server
starts without the key, and the Gemini project has no image quota (429 on every image model). Either the user hands back a set
(`<code>.svg`, 48 by 48, one colour, details as holes), or, once billing is on, the pilot sheet
(design-round/create-a-game-icon-pilot-prompt.txt, `scripts/gen-icon-sheet.js`) then six more sheets, sliced into masks at
`public/art/generated/gallery-icons/v1/<code>.png` with manifest entries. Then swap them into icons.tsx's Pictogram and the mock.

**428. Creating a game: say it, pick it, or make your own (2026-12-07, a human walkthrough design session; waiting on the user's
look).** The journey [design-round/create-a-game-journey.md](design-round/create-a-game-journey.md), the mock
`.impeccable/mocks/create-a-game` (local), walk round 24. It folds in 316 (the 11-30 design, never built). Worst first, what it closes:
- An over/under question's question can't be set: no control for what's counted, about whom, or the line (start-gallery
  QUESTION_CONTROLS sets neither `ask.moment` nor `ask.line`). The user's own report.
- No place to word your own question in Start a game; Add a question's kind tap adds a duplicate silently, no Undo.
- Describe (the AI) at the end of a 7,557 px gallery: moved to the sheet's first line, with examples from the show or matchup.
- The watch along's Your own is an off-screen chip, and its answers have no over/under with a line and unit.
- A sport's game sheet has two names for one act (Make a game on this one; Start a game on · This game).
Engine steps it needs are in the journey's "What the engine needs"; four questions for the user in its "Open questions".
**Round 24b (same day, the user: "try to get to all of them"):** every base (56 show, 48 sports), change (70) and question kind (24)
given a part of the design, proven by `scripts/dev-test/create-coverage.js --check` ([create-a-game-coverage.md](design-round/create-a-game-coverage.md));
the parts drawn ([create-a-game-parts.md](design-round/create-a-game-parts.md): point balances, traitors, races, lives, knockouts, teams,
stages, bingo, the questions' twists, sports stat scoring and categories). Ten gaps the engine allows and making a game doesn't offer,
each proven from the code: own moments (E8 off), suggested moments (E5 off), a moment's points at start, a question's line and moment,
sports points per stat, a weekly lock, a late-opening call (326), the live own over/under; and two by design. Four more questions.
**Round 24c (same day, the user: "if you set the number of lives to four lives it would show four hearts"):** every one of the 109
controls declared drawn (43: its picture changes with the value) or said (66, with why), checked by create-coverage.js; 26 pictures
([create-a-game-pictures.md](design-round/create-a-game-pictures.md)); limits that follow the couch and the cast (3 each in turns for
13 still in and 4 of you, Traitors at most 3, teams at most 4), which also corrected round 24's own 5-each frames.
**The user's answers (same day): "take your recs"**, plus every kind of game as tiles now and a kind icon on each question
(journey's "Decided"; mock frames a-every, b-every, d-qtwists; walk 106 of 106). The plan: [PLAN-create-a-game.md](PLAN-create-a-game.md)
(every decision with its mock frame, and the build in steps B0 to B6).
**B0, the engine and the catalog (2026-12-07, ea455e79 to a964a509, not pushed):** built but for E8's couch-settled moment about a
person (431) and E5 (432); the plan's B0 line lists what landed. create-coverage.js's gaps: 17 to 5 (three stay: a pick game from a
draft's base and the show's calls as an answer by design, a late-opening call is 326). Five more rules the user set while it was
built are the plan's decisions 24 to 28. Next: B1 (the sheet) after the user's look.

**430. The screens B0's engine changes reach, unreviewed at 390 (2026-12-07; docs/UI-REVIEW-MAP.md).** B0 built no screens.
- A question's new dial values (votes against; a moment about one person or the next one voted out): the game page's places and
  How it plays say them (tests/game-page.test.js passes); Tonight's change and line, the reveal's beat and the episode sheet for a
  void night ("Nobody was voted out") are unreviewed.
- The couch's word (settle `couch`): a rules line on the game page for now (grammar.ts). It needs its **Say** move (one of you
  says what happened, the others see it and can say otherwise within 24 hours, the summary of who said what), on the game page,
  Tonight's rows, the strip and Your moves, and a push for a dispute. B2 (2026-12-07) says who settles it before Start, on every
  question and on your own moments; the Say move is the game page's, not a setup screen's, so it's still open here.
- Make it…, the limits' greyed + with why, computer players' controls, the moment points list, points for each stat and the lock:
  the catalog carries them; B2, B3 and B5 draw them.
- The live own over/under: `ownAsk` takes it; its row in the setup (line stepper, unit chips) is B4's.
Size M, spread over B1 to B5.

**431. E8's sports half: a couch-settled oddity about a player in a sport's draft (2026-12-07; PLAN-create-a-game.md B0).** The show
half is built: Start's `own` puts a moment on the couch's Make it ours copy worth 0, answered and settled as the couch's own moments
are, and gives it its points in the new game (own-moments.ts; the user's "the couch's copy, worth 0"; check-own-moments.js 13 of 13).
A moment about the game is your own yes or no question (built). Left: a sport's draft scores by stats and has no rulebook copy, so an
oddity about a player (an overturned ABS call) has nowhere to score; it needs the couch's word as a stat line of its own. flags.ts
OWN_MOMENTS turns on with B2's "Add your own moment" row (the sheet sends `own`; today's sheet is replaced, so it isn't wired). Size M.

**432. E5's screens: a season's suggested moments (2026-12-07; the plan's decision 28).** The engine and data are built:
suggested-moments.ts rates the show's kind's list (suggested-moments.js, one list with the sheet's) in one ask to our bot and keeps
the reliable ones about someone (season_moment_suggestions, migration 0473); GET/POST `/api/desk/seasons/[id]/suggested`; the
wizard's read carries `suggested`; POST `/api/seasons/[id]/added-moments { suggested }` adds one at once (check-suggested-moments.js,
12 of 12, with the stand-in bot). Left, both UI: the desk's Setup row to run it (beside Made-for games), and Start a game's offer
(a-menu's Try examples, d-bingo's squares, the scoring part's moments), drawn with B2 through the design process; then flags.ts
SUGGESTED_MOMENTS on. Size S once B2's frames are set. B2 (2026-12-07) left SUGGESTED_MOMENTS off: Scoring's Your own moments offer
the static oddity suggestions; the season's rated ones wait for the desk's row to have run.

**433. The AI writer and the couch's word (2026-12-07).** Neither of Describe's requests offers "the couch settles it": the small ask
and the shortlist (its first asks since 2026-12-06) list the catalog's question kinds, which your own question isn't, and the full
request (now only the fallback when our check refuses the small answer, and a typed change to a held game) leaves it out on purpose
(game-words manual.js `screens`). Whether Describe should offer it for what research can't answer is a call to measure first
(scripts/dev-test/describe-questions.js). The full request was never trimmed when the small ones came in: it sits at 49,949 of its
test's 50,000-character cap, so anything added to the engine's vocabulary that it lists needs a trim there (or a fresh look at
whether the fallback still needs every line). Size M.

**434. Research settling your own episode number (2026-12-07).** Your own over/under on an episode's number ("the endurance challenge
lasts 45.5 minutes") is settled by the couch only: G1's added moments are a yes or no about each person, so research has no way to
answer a number about the episode. An added episode fact with a number, rated by the feasibility ask like G1's moments. Size M.

**435. Start a game's sheet: what B1's last look left (2026-12-07).** Built in B1 (story https://claude.ai/artifact/NhxDHEufoDN16Cd5qt4Nem);
listed, not chased (DESIGN-PROCESS.md's one confirming look): after Back, the lit chip can sit half off its row (Questions: scroll it
into view on open); a long moment label makes a clumsy say-it example (Below Deck 13: Over/under on "was named in a guest complaint"
this season: word it from the moment's short name, or pick a shorter counted moment). The user's two calls are settled (the plan's decisions 29 and
30: ready-made under Saved; the ▾ kept on a square's values). Size S.

**476. A game's rules, skimmable (the user, 2026-12-13, with a screenshot of Start a game's How you get them: "the game night draft
section is unformatted and hard to skim thru, it's also very long and you can't view the main area. Make sure this is fixed and anything
similar to this (the layout and the draft details)"; branch `free-savings`).** The engine's sentence read out every stat of a
table (30 for NFL fantasy points) and Start a game's footer opened it in place over the settings. Now (describe.js): past four stats the
sentence says "Points for each of 31 stats." and the rules "Points come from 31 of their stats, each worth its own.", the table comes
as rows (`table`: each stat, its points, a position's own) and `StatTable` lays it out on Every rule and How it plays (eight rows, then
All 31 stats); four or fewer are said as before. The footer's summary stays three lines and opens a sentence a line, never past a third
of the screen. A one-game season's span is "just the one game" (`ctx.total`), never "all season", and a one-game sports draft's levels
use its own sentence. "Prices and a cap" and "Buy and sell" on a stats game say "Prices come from points for what happens, not from
stats", not the engine's problem words. **Open:** a slate's Game-night draft (from the league's season, not one game) still says "all
season"; the game page's first-visit sentence and a league's sheet show the short sentence but no table.

**475. The hub's speed pass (the user, 2026-12-13: "a focused session of significantly speeding up the hub landing page, there's a
long loading time and unloaded sections"; lane `rfl-sports-tape`, branch `hub-speed`, not pushed).** Measured from production's own
function logs (one visit: `/api/me/home` 5.1 s, the hub 3.3 s, `/api/sports/mine` 3.0 s, most of them cold) and locally (Home's reads
make about 230 database round trips: the hub 90, the home 58). Why: Vercel's functions ran in `iad1` and Neon is in `aws-us-east-2`
(each round trip crosses regions); every API function shipped the 34 MB embedding model (45 MB a cold start); the couch's reads waited
for the home's; and `ui/loaded.tsx` holds Home up to 4 s for every read, then shows what's in (the "unloaded sections"). Built: the
model only with the routes that embed (next.config.ts, 45 to 7.5-9.8 MB), `db/bot-schedule.js`, Home's reads kept on the phone
(`src/new/kept-reads.tsx`: a return visit shows Home in about 0.2 s, then refreshes), the couch's reads alongside the home's
(`useEarlyCouchReads`). docs/HOSTING.md's Changelog has the detail. **Waiting on the user:** the push, with `tvleagues`'s Function Region
set to `cle1` (beside the database); and whether to turn Neon's scale to zero off (about $8-10 a month: no wake-up wait after 5 idle
minutes). **Open:** the hub's 90 round trips and the home's 58 (batch or parallelise the sequential ones); `preview-trace-check.js`
fails before its trace checks ("fantasy should be previewable"), on master too. **Then (same day):** pushed with Function Region
`cle1` (e63fbd52); the hub reads its games side by side; three slow-changing reads fresh 10 minutes; **never a blank page** (the user,
with a screenshot of an empty hub after the deploy's cold start: "I much rather a loading indicator than ever see a blank screen"):
Home keeps its loading look, now with "Loading your couch…", until its home is in, and `ui/loaded.tsx` never swaps its loading look for
an empty page after its 4 s. Lazy loading Start a game's gallery was tried and dropped (about 50 KB of Home's 1.6 MB of code; the rest
is the engine, bingo, trivia and the reveal, in the sheets every signed-in page mounts: a bigger split, later if wanted). **The 2 MB
projections read** (b1378d17, pushed): every football game's read took Sleeper's whole week from the cache (2-5 s a hub read on
production); kept cut to what we read (108 KB) and in memory. **Only the calls it needs (the user: "make sure we only use calls we need
and when we need it"):** the home says `sports` (anything of yours a sport); false, and the hub asks none of its sports reads (a
shows-only member's fresh load: 3 calls, measured; 9 before by the code's count, not measured (the commit's "about 12" was a
guess); a fan's 13, from 15, both measured). Cut for everyone: the league's results unless a game of
yours is on or just over (the slowest read); Up next's own second week (it reads the strip's); the couch's teams asked by the closed
Add a show or team sheet on every signed-in page; the week asked once your teams and games are both in. **Open, the user's call:**
Home's week read covers every pro league (about 35 day-scoreboards) though the strip shows only your teams' games: limited to your
leagues it's about a fifth, and the Scores sheet's other games would then be your leagues' only. **Decided and built (the user: "yes
it should only get your team"; a held score "could just be an ad hoc request rather than precatching it"; with hiding off "we load
everything else and scores come last"):** the hub's week in two parts (src/lib/sports/week-parts.ts, /api/sports/week `part=`): its
schedule for your leagues alone, nothing of a result in it (kept half an hour, and on the phone), then, once the page is on screen,
the results of the games you may see, by their ids (sports/week-scores.ts): one you've shown, one past the shield's window, or with
hiding off all of them and the records of the games to come. A held game's score is never sent. Until its result lands a game that's
begun says "Started" with a small spinner. `ui/loaded.tsx` no longer holds a page a second for a read a hook made and left (found
here: Home showed 0.7 s late with everything in). **Open:** your sports results (the "3rd of 4 · 14.9 so far" row) still hold Home's
first paint while a game of yours is on; a held game says only "Started", never "Final · not seen", until shown. **The timing lines
(2026-12-13 23:23 UTC, the user's first open after the deploy, then a refresh):** every query was slow, not only many (one indexed
row, `auth`, 76-186 ms; a `season_cast` read 29-595 ms): Neon's compute waking from scale-to-zero and warming, so the first open after
an idle spell pays seconds whatever the code; a refresh was 2 to 3× faster. On top of that, three things of the code's: `mine` sent
every league's whole state once per event row (`games`=1.4 s, `times`=3.1 s: now the state once, hashed); `results` read its seasons
and games one after another (4.6 s: now side by side); `readHere` (every season's games: gamesHere, a sheet's moves) read each game
in turn (now side by side). `home`'s `sheetMoves`=2 s (questionMoves → a read per sheet) and `headers+moves`=1.2 s remain to look
at once the next real load shows the warm numbers. Your sports games' row (`results`) no longer holds the first paint. The warm
test-data numbers: mine 4 queries, results 41, hub 51, each under 130 ms locally. **The user's call:** Neon always-on (no wake) was
declined earlier for cost; the kept reads hide the wake on a return visit, not on the first open after idle.

**474. The bar bet: a game on the game on the TV, in seconds (the user, 2026-12-13: "a casual sports bar conversation, a game is about
to start on the tv and you tell your friend 'I bet you the giants aren't even going to score over 14 points' we need to make sure there's
a quick and polished way to open the app, start a game by swiping thru the NFL teams then you see their matchup"; decided the same day:
"Swipe games plus the logo grid ... one-on-one").** To design and build: Start a game's sports first view swipes the games starting soon
(big matchup cards, kickoff countdown), a 32-logo grid behind it (one tap to a team's next game); a team's points over/under (an engine
piece: settled on one side's final score; the line preset from the game's total and spread); one-on-one, the other side the friend's;
an app-icon shortcut and a Start at Home's top to get there. **The scenario, clarified (the user, same day):** "The 'bar bet' is more
figurative, just a scenario where your at the bar with a friend (who's in the couch too) and you just randomly look up at the tv and want
an easy way into a casual game": the job is the quick way in to any casual game on the game that's on, the friend already on the couch
(so no guest is needed; guests stay their own paused plan, [PLAN-guests.md](PLAN-guests.md)), and the friend has to hear about it. **Who hears (the user, same day: "sports games should not be at loud on couches because there's
so many ... a way to alert users who would care about sports but others not clutter", then "Instead of nothing it can be subtle like
someone's watching the NFL this week ... Let's keep it simple"):** the people you pick get a push; fans of the two teams see it quietly
(their Up next or Scores, the league's Games); everyone else only a quiet presence line ("Conor's watching the NFL this week"). **Built (round e3z, story
https://claude.ai/artifact/7BMNrkpBZYtotyLMNQkkWK):** a + Start a game at Home's top and the app icon's shortcut (/home?start=1);
Start a game's first view leads with On now & soon (a card a game to swipe, the Scores strip's list held as it holds it, games over left
out) and Every team (the league's marks, four across, a tap to its next game); a game that's on opens its sheet (Make a game on the rest
of it), one to come the one-game Start a game (round e3y's rows opened the league's week, which can't hold a game under way: fixed).
**Open:** choosing who's told (a tap on Start's "Tells 3 who watch it"); "X is watching the NFL this week" in place of the per-game
presence line; Your teams rows repeat a team followed in two leagues, and a team on now shows as its card and its row.

**473. A game on your team's next game, from wherever you are: round e3y (the user, 2026-12-13: "make sure starting a game on a matchup
(likely going to be the most prominent and used version of this ...) is extremely intuitive ... 'I follow the patriots, I can make a game
out of just the patriot games' ... casual first"; lane `rfl-sports-tape`, branch `e3-matchup`, not pushed).** Walked at 390 as a
Patriots fan (docs/design-round/e3y-start-walk.md), designed (e3y-spec.md, e3y-first-view.md), built: Start a game asks "What's it on?"
with Your teams first (each followed team's next game, opening its matchup's games, and "Every Patriots game left"), then Your shows,
then Leagues; a followed team's own seasons fold into its rows. A matchup's This game leads with the Game-night draft, wide, Draft from
(Both teams · the team you follow · the other) on the card: a team opens the draft from that team alone (StartTarget `pickFrom`). The
team's page and its Schedule pane get "Play the Patriots" (next game; every game left). The game sheet names the draft first. Story
https://claude.ai/artifact/7G4TdnMox2P92diWYKRdrR. **Waiting on the user:** a Start a game in Home's first view (a "Start a game on
it" line on Up next or Scores), left out. **Noticed, open:** (1) Home's Up next names the wrong matchup when two games share a kickoff
(Browns at Bears for a draft on Bills at Patriots); (2) tapping a team's name on the Schedule's card calls the pick'em, nothing asked,
no Undo (Human guards); (3) the league's Start a game subtitle says Week 16 on a Week 15 game; (4) Home's The couch is watching offers
"Patriots, 2026 season · Add to my shows" to someone following the Patriots.

**472. Projected points: each player's projected stats, scored by the game's own table (the user, 2026-12-13: "per game expected
fantasy points ... translated to our scoring rubric ... a pretty important stat before a game starts, even during, we'd like to know
if they reach their projected stats, it adds an unwritten trust level to your lineup"; lane `rfl-sports-tape`, branch `e3-matchup`,
not pushed).** Built for the NFL: Sleeper's weekly projections (`api.sleeper.app/projections/nfl/<season>/<week>`: stat lines, kickers
and team defenses too; Rotowire's numbers) in football.ts's keys (lib/sports/projections.ts: by name, by team where two share one, a
defense by its team), stamped on every read as `castProjections` (server/sports/projections.ts, kept six hours; under E3's tape a file
recorded once beside it, `~/rfl-tapes/sports/projections/sleeper-nfl-2025-15.json`, outside the public repo), scored by each game's
table (StatsLogic.projectedPoints: most touchdowns counts its touchdowns). Shown: Your team (before the game the projection in the
points' place; during "of 23.7 proj"; after "+0.8 vs proj", green when they beat it), Standings (PROJ before the game, each total's
projection under it during), the lineup editor's cards and slot rows, the draft room ("Projected for this game · best first", never a
spoiler where the season's numbers waited behind the shield); a one-game lineup's first lineup starts the best projected who fit.
tests/sports-projections.test.js; the driver's check before kickoff restates each seat's projection. **Needs the user's call before
production:** Sleeper's projection endpoint is undocumented and its terms are non-commercial (a licence for a paid app); ESPN's
fantasy projections are the other free source (undocumented, numeric stat ids). **Open:** NBA (Sleeper has it, one row a game);
MLB and NHL have no free source (our own season averages at the game's table, `castValues`, are the fallback to show, labelled as
averages); the Games tab and Home don't show projections yet; a player's sheet could show his projected line. **Projected · Actual** (the user: "scroll thru projected individual stats, then toggle actual. Yahoo sports does it pretty well", ebbb3b2a): the league's Players tab has a switch, Actual or Projected · Wk N (leaders.ts span `p<week>`, the same categories to a tenth), and the lineup's Stats side leads with a Proj column. Still open there: an Actual span for this week so far (Actual uses the existing spans), the switch in the watch-along's players table (live-players.tsx).

**471. One matchup, made your way: round e3x, the Game-night draft's playthrough design round (PLAN-e2e-games.md row 28; the user,
2026-12-12: "lockdown the player pool to just two teams. Or even just one team so two patriots fans can essentially have a wr+rb draft
for most touchdowns, or most yards"; lane `rfl-sports-tape`, branch `e3-matchup`; not pushed).** Played: `e2e-play.js --base=matchup`
(Bills at Patriots on the 2025 tape, made from the Games tab's next game, a 3-round snake, marks before kickoff, halftime, the final, two
days on), six ways, every seat's points against the oracle. Reviewed: `.ui-atlas/review/e3x/review.md` (three reviewers). Designed:
docs/design-round/e3x-spec.md (Intent), e3x-first-view.md (PFD), e3x-check.md (the check); the user's games by hand: e3x-matchup-make.md.
Built: Start a game's **Draft from** (both teams or one), **What scores** (fantasy points folded to one row, touchdowns, yards, your own)
and **Positions** (any that score, or set them: needs `{ of: "position" }`, the spec check taking a sport's roster position as a lineup's
slots do; a flex too, the user's ask the same day: "RB/WR and sometimes RB/WR/TE", from football's defaults' `slots.flex` (Sleeper's WR RB
Flex, Yahoo's W/R/T), a need taking several values `{ label: "W/R", values: [...] }`, matched by CompositionLogic as one slot), the
sentence saying the game; a sport's stats draft picks only from the positions its table scores (scope.ts `scorePool`: the
computer player had drafted linebackers and scored 0 in every solo and bots run); the draft room lists only the game's pool (stamped);
a couch of one's tile opens the draft with its computer players; one game's words (One game, Standings, no Game 2, Played not Starts,
Under way); How it plays' stat points a tap away in the sport's words (the user's note, 2026-12-12: "impossible to read": rule-text.tsx). `scripts/dev-test/matchup-walk.js`, `matchup-make.js` (each game tapped, started, stored spec read back).
**Fixed the same night (the user's pick, 1 to 9 of the open list; the six-way gate passing every check):** the live seat told who won
at the final (a sport's game with nothing to set after its draft: nobody "still plays" it, game-view.ts toPlayOf); a dash, not a 0,
before you show the result ("Hidden until you show G 1's results"); the Games tab's result row once you've shown it or the game counts it
watched (the reveal and the pace clock mark the score shown: held.ts remember, sport-pace.ts); "You and a computer player"; each
player's own points under Your team; How you win and Pace in the game's words; the computer player drafting by each player's season so
far at the game's table (sports/cast-values.ts, stamped `castValues`, read by bot-logic.js ratings); "Any that score" held to the
positions a lineup takes (your-way.ts scoringPositions, a `position` property filter); positions in the team picture, no Who scores on
one game. **Then 10 to 12 (the user's "Continue", 2026-12-13; docs/design-round/e3x-live.md):** points live while the game is played,
for a seat that has shown its score (guard.ts `shownBegun`: every game begun past your mark, or under way inside it, shown is seen, as
Show sports scores is; live-lines.ts then counts it as it goes, at the live pace); the one game's own card on its page (its score and
clock, held as the shield holds it, Show the score on it, the watch along) where "Under way · Game 1" was; your place so far, Standings
"so far", each player's stats ("2 pass TDs · 35 rush yds", game-view.ts `stats`, rule-text.tsx `statWords`); a held seat's dashes; a
season of chosen games ends with its last game from the start (air-times.ts: "One game" while it's played, not "All season"); the Games
tab's row ("3rd of 4 · 13.7 so far", Held); Home: its hero on your game (sports-day.ts matched the first game at that minute: Browns at
Bears) and a row under the scores for each sports game of yours on or just over (hub/your-sport-games.tsx: so far, Held, who won); the
draft's push says the pick ("Your pick: round 2", "Pick 6 in …"); one colour each and two letters where two share one ("Fa", "Fo") on a
sport's page and every face stack (people-look.tsx; a chosen colour kept by the first to have it there), you first in a stack.
**Still open:** at your own pace no live points (its points come with the reveal after the game: a design question, the seat's copy is
the engine's viewer copy); the draft list's "–" while the shield holds last week (the provider's earlier answer fills it in production);
the joins' notices as one ("Fan, Drive-by and Forgetter joined": a notice's words differ by reader), a push before kickoff with your
team, the halftime push; the held seat's hero still says "nothing counted yet" (its table says Held); positions as a lineup's slots.
**Then a captain (the user, 2026-12-13: "Okay let's make it"; my suggestion from DraftKings' Showdown, optional, off by default;
docs/design-round/e3x-captain.md):** Start a game's What scores has "A captain · Off, 1½×, 2×"; the engine's lineup captain widened to
a sport's draft whose whole team counts (state-logic.js captainTimes, captainFor, validateCaptain: anyone on your team, named until
the game starts, nobody named your first pick still on the team, so a computer player needs no move; schema.js lets count all have
one); the game page's Your team marks it (C, its points as they count, "1½× as captain"), and before kickoff Make captain on anyone
else, one tap with Undo (PUT …/episodes/:ep/captain/:player); How it plays and the sheet's sentence say it. tests/sports-captain.test.js;
matchup-make.js's `captain` recipe; e2e-play.js `--captain=1.5` (the Tinkerer names another before kickoff, every look checks the
page's captain against the engine's, the oracle applies it by the rule restated). **Then the rest (the user, 2026-12-13: "Continue with
rest of 471"):** positions as a lineup's slots: Positions' "On the bench" (0 by default: everyone plays) drafts that many more, the
positions then the lineup's slots (count { start, slots }), "Everyone drafts 6 and starts a quarterback, a running back and two receivers",
each position capped at what the game can give everyone ("Defense: 2 in this game, not one each for 4 of you"),
the team part's Who scores and Lineups lock left out on one game (the positions say it); each seat's lineup for the game written once
its draft's done (state-logic.js firstLineups: who they drafted first that fits each slot, a write for a one-game draft only, so no
game already played scores again; tests/sports-one-game-lineup.test.js; matchup-make's `lineup-bench`; e2e-play.js `--positions=…
--bench=2`, the oracle counting the starters); a push before kickoff with your team and captain (db/reminders.js remindKickoff: "Bills
at Patriots kicks off in about an hour · Your team: Allen, Henry and Shakir"); the joins' notices as one (push-core.js keep's `fold`:
"Fan, Drive-by and Forgetter joined Game-night draft", one bell row, one notice on the phone); the draft's push says the pick; the held
seat's line "4 playing · score held"; one look for Home's faces (the couch's people: Your shows' bands, the scores) and a page's look
for every face stack, you first. **Then own pace (the user, 2026-12-13: "since the score is now spoiled they should be locked into any
games they were in ... We should warn them however"):** any Show the score asks first where it would lock in a game of yours at your
own pace (sports/show-ask.tsx, mounted with the shell; GET /api/sports/shown?event=, sports/lock-in.ts): "Watching it live? Showing the
score counts Bills at Patriots as watched in Game-night draft: its points count for you as it plays", the open move first ("Your
lineup locks when you do · Set my lineup first"), then Show the score or Not yet; showing it locks you in (GhostLogic.watchedLive: the
seat caught up through it, its moves closed, the membership's mark as a reveal writes it) and its points count live (season-games.ts
liveFor, guard.ts: a seat caught up that way holds nothing back). **Left, with why:** a halftime push (it can only go to seats who've shown the score); the draft list's "–" while the shield
holds last week (the provider's earlier answer fills it in production). **Noticed (the test bank):** `explore` without `--base=matchup` read the run as another base's (no tape clock, no sports rows):
a run now refuses another base's flags (e2e-play.js load); seats shared between runs carried one run's Show the score into another
(isolateShown, at a fresh start and after a restore). **Open (as first listed, for the record):** live points on the game page during the game (halftime looks like before
kickoff); the live seat's final says "2nd of 4 · behind" and "Drive-by still plays G 1" while others haven't watched (own pace's settle
on a sport's one game: the game is over, only the watching isn't); unrevealed seats see a bold 0 for everyone (reads as a tie: say
hidden); the Games tab's result row says "Hidden · Show" after you've revealed it, and miscounts computer players ("Just you" in a game of
two); Home says nothing of the game's result; seat colours and initials collide (two F's, two blues); the draft list's numbers are all
"–" before the game and its order is roster order (the Bills' stars after Show 40 more); your team's players show "1", not their
points; How it plays lists stat codes and "castaway"; How you win says Most points beside Most touchdowns; Pace's "Moves lock as each
game starts" where nothing locks after the draft; positions as a lineup's slots ("You choose who plays" with QB, WR, WR, DEF); a
captain worth 1½× (DraftKings' Showdown shape, unverified here); notifications after the draft (repeated "You're on the clock", three
"joined"); the computer player drafts backups on a one-game season (nothing to rank by); "Any that score" still lets in linemen, a long
snapper and a punter (the pool is held by position group); the live seat's final at own pace names no winner while others haven't
watched (the gate's one failing check, every run). Its story: https://claude.ai/artifact/8z3ge1g7n3rW25q5QzF7Cr (waiting on the user).

**470. The watch along's live game stats: the team side (the user, 2026-12-12, a streaming app's Stats tab during Vikings at
Patriots, three shots kept locally in `.ui-atlas/refs/live-team-stats/`: "this is useful information for watch along live game
stats").** What it shows: the score and the quarter with each team's record; a line score by quarter (1st to 4th, `-` for a quarter
still to come); Team stats as paired bars, each team's number at its end and the bar split by share (Total yards, Rushing yards,
Passing yards), then View team stats: Offense (those three, Time of possession, First downs, 3rd down efficiency `2/7`), Defense
(Turnovers, Interceptions, Fumbles recovered, Sacks, Sack yards), Discipline (Penalties, Penalty yards); and each team's roster a
row away. For a sport's watch along (live-view.tsx, its Players tab beside the plays): the team side as of the viewer's own moment,
never ESPN's live box (the spoiler shield; own-clock timing). Most of it reduces from the plays the readers already read (yards by
kind, penalties: football.ts's PEN, sacks, turnovers); time of possession and 3rd-down tries need the drives' and the plays' down and
distance: check them against the recorded games (the 2025 tape, nfl-401873105.json) before designing. A design round, phone first;
sports apps' own (ESPN's game cast, Yahoo's) to compare. Size M.


**469. The sports tape and the NFL lineup's playthrough design round, round e3n (2026-12-12, lane `rfl-sports-tape`, branch `e3-sports`
off master; pushed to master 2026-12-12 on the user's OK; story https://claude.ai/artifact/2hqaXTixtaV1N8DP3B5noq; the field guide it left:
docs/SPORTS-NOTES.md).** PLAN-e2e-games.md's order step 4, the coverage map's row 25.
**The tape:** the 2025 NFL season recorded whole once (`espn-snapshot.js record --season=2025`, then `--summaries`: 600 calls in all,
never again) into `~/rfl-tapes/sports/`, served as ESPN on each run's clock by `sports-tape.js` (each run its own zt league; games
final, on or to play as of then; a live game's plays so far; playoff rounds listed once the round before is over; rosters as of then,
trades when they happened, each player's jersey from his latest box score); `e2e-serve.js --tape` points a production build at it;
`check-sports-tape.js` checks it, the scoring path over all 285 games included. **The base:** `e2e-play.js --base=nfl` (couch and bots,
own and live; solo too since the answers, below: 5 computer players), every week by game days with the hourly sports job, the Tinkerer's draft and lineups in the browser; a
sport's mark (game page, matchup and lineup sheets, the league's tabs, Home) checked against the engine, and every week's points against
the oracle (0 of 64 seat-weeks differ). docs/E3-PLAYTHROUGH-GUIDE.md, "Sports: the tape and the NFL lineup".
**Designed and built (round e3n: e3n-spec.md, e3n-first-view.md, e3n-check.md):** the weekly lineup as nine slot rows (slot, face,
`J. Chase #1`, team, this week's game with BYE and Locked, season points) with one-tap swap lists; one lock sentence (each player locks
when his game kicks off); Week and kickoff, never Episode and airs; K, DEF and W/R/T in one slot order on the sheet, the hero and the
matchup; the hero by state (the draft to come or on, a week, the championship in and out, the season over for the champion and the
rest); a sport's own-pace reveal (`Show Wk 9's results`, the lineup first while it's undone: BACKLOG 466's carried item); a seat behind
gets the same sheet (its week's games read from the whole game, never locked: game-view.ts `shownGamesOf`);
athletes by last name with their jersey number (the user, 2026-12-12; season_cast.jersey, migration 0476).
**Fixed in the app (found by the tape):**
- (a) The football reader missed four ways ESPN tells a score: a safety by name ("Kaevon Merriweather Safety"), intentional grounding in
  the end zone, "Return of Blocked Field Goal", a kickoff recovered in the end zone. 6 of the season's 10 safeties and a blocked field
  goal's return touchdown were charged to the other defense's points allowed (and the scoring defense lost its safety or touchdown).
  football.ts, with a test.
- (b) A season remade under the same show and number kept its old id in a running server (score.ts stampStats), so a sport's results
  never came in until a restart: it looks the season up again.
- (c) Two leagues of one name added at once could both choose the same slug, and one failed (matchup.ts leagueShow): it takes the next.
**Questions for the user, answered 2026-12-12 (what each became: "The answers", below):**
- (d) Own pace: a seat behind keeps a played week's lineup open on its honour until it shows the results (BACKLOG 218's one-game rule),
  so the champion can be shown while the other finalist can still change Week 17. Keep the honour window, or settle a sport's week at
  each kickoff for everyone?
- (e) A blocked **punt** returned for a touchdown counts against the other defense's points allowed; a blocked **field goal's** return
  doesn't (football.ts's rule, Yahoo's "a turnover's return touchdown"). Two on the 2025 tape (PHI at TB, ARI at DAL). Same rule for both?
- (f) A league's season game can't be started before its regular season's first day (league-now.ts `on`: the Games tab says "Nothing to
  start until the season does" through the preseason, when fantasy drafts happen). Open it in the preseason?
- (g) Alone, no season-long fantasy game is offered (Start a game's fantasy section for a couch of one: Game-night draft, Keeper,
  Playoff challenge, two Coming), not even with a computer player, though the couch's own is offered with computer players. Offer it?
- (h) The draft leaves the first lineup empty (`9 empty slots`). Fill Week 1's lineup from the draft (the best at each slot), as the
  apps do?
- (i) A seat out of the championship still scores Week 17, and it counts in its season total. Leave Week 17 out of their totals?
**The answers (the user, 2026-12-12), built in the lane:**
- (d) "Honor window. But it's limited. No one is legitimately behind a full week in football. In baseball no one is legitimately
  behind over 24 hours, probably same for NBA and nhl." The window's hours are each sport's (defaults' `pace.hours`: football and
  soccer 48, baseball, basketball and hockey 24; the numbers are mine, said as such). A week counts as watched that long after its
  last game's start (sports/pace.ts paceFloor's `hours`, so the season's last week closes too: the champion's eve's open Week 17 is
  two days at most), and a seat behind can't move a player whose own game started longer ago (GhostLogic.rewindTo's
  `ep.honourShut`, validateLineup; the sheet shows him Locked, its words "each player locks 2 days after his game"). Tests in
  tests/sports-pace.test.js.
- (e) "Whatever fantasy sports typically handle this. Yahoo sports, ESPN." Already so: Yahoo's help (SLN6442) counts "blocked punts"
  against points allowed and lists "TD returns from Interceptions, blocked field goals, or all fumble returns" (but on kickoffs and
  punts) as not; ESPN's says special teams' points count (a punt return) and pick-sixes and fumble returns don't, and names no
  blocked kick. football.ts already reads it Yahoo's way. Nothing changed.
- (f) Yes. A league's preseason (its calendar's, before the regular season's first day: league-now.ts `pre`) offers its season's own
  games on its Games tab ("The season to come · Starts Sep 4": the season league, the season call, every game of your team; nothing
  of a week); the league's bar says "Preseason · starts Sep 4". A solo player with no couch still has nothing to start. The E3 base
  now makes and drafts its game 11 days before Week 1, and checks the Games tab then.
- (g) Yes. Start a game holds a sports game off for a couch too small for it, as a show's (sports.js galleryRow's `small`): its way in
  seats the fewest computer players that make it play, or as many as fill the catalog's league (`fill`: the season league's 6, so 5
  computer players alone), at most five. Every draft game a couch of one couldn't play now has the way in
  (sport-gallery-check.js --couch=1: 10 of football's).
- (h) Yes. Once the draft is over, a person who has set no lineup gets the first week's from the draft: the best at each slot in the
  order they drafted, anyone out or on a bye last (bot-logic.js draftFill, after the bots on every write); marked
  (`ep.draftFilled`) and filled again while untouched before the week's first game, so an injury moves it; the sheet says "Set from
  your draft · tap to swap" until they change it. Every game with a draft and a lineup, a show's too (its first episode).
  tests/sports-slots.test.js.
- (i) Kept: Week 17 counts. It can't move anyone's place: after the season, places go by how far you went, then wins, then the
  regular season's points, then the seed (rankKey's head to head, Seq.recordKey; Week 17 is a playoff week, out of `for`), so a
  setting would change nothing.
**Found by the runs of the answers, and fixed:** a slate made in the preseason had nobody to draft (its people came only from its
linked games, linked 8 days ahead: cast.ts castFromEvents now takes the league's teams, at most 64, while none is linked;
check-sports-tape.js makes its slate 11 days out); Start a game said "That season isn't a game yet" for it (game-words.ts
sportPart read the sport from linked games only: the slate's league now); the start refused a couch of one with five computer
players ("The playoffs take the top 2, and there are 1 of you": start-spec.ts counts them, as the gallery's check does); a sport's
lineup before its games are listed fell back to the show's tile sheet and said "change it until you show its results" (LineupMove
`sportLock`, kickoff or results, said by the server); optional add/drops open took "Change your lineup"'s place (the listed item
below, now both lines: the lineup's first). The driver: the held-off tile's id (the gallery's `sp-league`, not the run's `nfl`), and
a wait for a way into the lineup. **Listed:** a seat behind at its own pace is shown no last result on its first view (the runs'
finding at mid and eve, from round e3n's behind hero); the guillotine alone gets 2 computer players (a league of 3 cut to one in two
weeks: its `fill`, a later call); the run's clock packs a week's games closer than real time, so the 48 hours never pass inside a
run (the unit tests and a staged look carry them).
**Listed, not chased:** the bench's head below the sheet's first view; seeds said twice (`(1)` beside `Seed 1`); `Patriots D/...` cut on the
matchup's narrow column; the league's Games tab's bare `Tue 12:50 PM`; the season grid's note naming dashed squares where none is dashed (a seat behind's Week 17 counted while its lineup is open on its honour: (d)); the swap choices' kickoff still cut beside their points (`Tue 11…`); the one-episode sports game page (sports/sport-game-page.tsx) not
looked at this round. Size: the questions S each.
**After the story (the user, 2026-12-12):** jersey numbers shown and searched wherever sports players are listed (the user: "sports
should also have jersey numbers in the ui and searchable by it"): `TableRow.number` (src/lib/stats/table.ts), filled for a league's
table from its seasons' people (leaders.ts `jerseysOf`: season_cast.jersey by the provider's athlete id; none for a league nobody has a
season of) and for a game's draft from its cast; `#17` beside the name on the draft room's rows, the Players tab, the pick lists, the
live game's players and a player's sheet; `playerMatches` finds a name, a team or a number exactly ("bills 17", "#87"), in the draft
room and the Players tab (tests/player-stats.test.js). And one game's full log: Bills at Patriots, 2026-12-06 (26-24, the couch's
game), recorded once (`tests/fixtures/espn/nfl-401873105.json`, 179 plays, the reader 477 of 477 numbers); `sport-live-fixture.js`
replays it with `game: "nfl-401873105.json"`. **Listed:** the draft room's rows before the season say no team (`TE` alone: a row
with no league numbers has no team tag); the Players tab says ESPN's `PK` for a kicker.

**466. The betting pool's playthrough design round, round e3b (2026-12-11, lane `rfl-bank`, branch `e3-bank` off e3-outlast;
pushed to master 2026-12-12 (6cc680cc, the user's OK); the open list below next, in the same lane: stories https://claude.ai/artifact/5opvdaRQZx92gW6CEwbxv5 (the pool, split bets) and
https://claude.ai/artifact/C67BowTxjDt8c5vAfehpE6 (the own-pace reveal)).** E3's coverage map row 14: `e2e-play.js --base=bank`
(the Tinkerer's stakes in the browser at 390, a mis-tap, Back and a changed mind; the Fan all in from Ep 5, the bank that runs out; the
Drive-by never bets; the Forgetter forgets Ep 4; the banks graded by the engine, AnswerLogic.grade). Six ways, every week's moves in the
browser, every guard held. Three reviewers on the looks (.ui-atlas/review/e3b/review.md); papers docs/design-round/e3b-spec.md,
-first-view, -shape, -check. Built: one bank (answers.ts BankView: balance, on the line, left, nights), the line `Bank N · left · on Ep N`,
the sheet's bank bar and `Stake · up to N`, the ticket optional, the bets one move (`Place your bets · Bank N`, `Bets placed`), a bank at
zero and "your season's done" cards, nights and the reveal in the bank's terms, the false ▲/▼ (placesFromPlays), the watch along's
rows graded (live-games.ts), the waiting leaders by the game's table, a first visit read from results seen, Final with the bank (alone,
`30 of your 500`), and **the season graph in points wherever points decide (the user, 2026-12-11)**. Confirmed by looks: first 35/35, mid
33/33, eve 32/32, end 28/29 (couch); solo, bots and strict alike. **The user's calls (the spec):** (1) and (2) **decided 2026-12-11: a bank plus bonus bets
each episode** (three settings: Starting bank 500, Bonus bets each episode 100 lost if unused, Most from your bank each episode 100;
fixed payouts ×2 yes/no, ×3 who, ticket ×5 at most; bonus bets pay profit only; e3b-spec.md "The new rules"; to build, an engine
rule: extra high); (3) **decided 2026-12-11: strict stays strict**: a seat behind can't bet, the week locks and its bonus
bets lapse, said before the lock (`Watch Ep 5 to bet on Ep 6 · locks …`) and after it; no DUE or All set on a week never bet. 
**The new rules, built 2026-12-11 (not pushed):** the wallet (`src/lib/game/wallet/`: bonus bets a period, a limit a period, the cover,
a stake's room; pure, knows nothing of questions or sports, for any game with stakes), `score.bank.bonus` and `most`, a fixed payout
(`odds: 3`), the grade's cover as its own window (`$bonus|<episode>`: an episode's bonus bets cover its losing stakes first), the
stake limit's words, bots that use their bonus bets, the explorer's mirror (core-runtime-50); the betting pool's base
(`{ start: 500, bonus: 100, most: 100 }`, ×3 on who goes home and immunity, the ticket ×4 / ×5); the sheet's head (bonus bets left,
one track, the night's risk, Add from your bank off until asked), `pays ×N` on each bet, the line, the strip, the nights, the reveal,
the Bets tab's "Bonus bets covered", Start a game's three settings with their worked example. **Left from the build:** the typed-game
grammar (`game-words/order`: the menu still lists start 100/500/1000 and "At zero" always; `manual.js` says neither `most` nor a
fixed payout: its prompt is at its 50,000 cap); the campaign generator makes no bank with bonus bets, a limit or a fixed payout;
"A stake on a guess" shows nothing selected for a fixed payout and overwrites it when tapped; a night that locked while a strict seat
was behind reads "no bets, bonus bets lapsed" afterwards (why it locked is said before the lock only: no record of where a seat's
mark was at a lock); the sports betting pools (`sp-bank`, `s-bank`) and Prop bets keep the old bank until they get their own round. 
**Second pass, 2026-12-12 (e3b-check.md "The second pass"):** tuned after six ways (the bank's limit 50, the ticket two legs at ×4),
then the user's rule, **at most half the bonus bets on any one bet** (each bet's `wager: 50`; Start a game's "Most on one bet");
three reviewers on 288 screen entries (.ui-atlas/review/e3b2/review.md) and one batch: the false "0 pts" on Tonight's row and the
Games card (every game of questions), a pick folding to the person picked, one payout figure (`wins 2×`), the bets placed as a row a
bet, a stake at nothing said, strict and behind said once, the graph's axis from the start, alone "660 from your 500". **Listed from
the review, not chased:** ~~a seat behind at its own pace is led to Reveal past bets that then lapse~~ (designed and built 2026-12-12:
e3b-reveal-spec/-first-view/-check.md; the move first while it's undone, Reveal asks "Have you started Ep 6?", Tonight's check reads
every game of questions; waiting on the user's review: https://claude.ai/artifact/C67BowTxjDt8c5vAfehpE6); the reveal's beat as a row a bet;
"What happened" never says whether an idol was found; the standings grid's "0" for four things; alone still ranked outside the game
page; a seat waiting on others at the end; the Games card's chase line after a seat's season; the other seats unnamed in the season
graph; the sheet's head not pinned; the strip's "All set" with bonus bets unplaced; Manage this game's "Prediction Sheet"; Start a
game's bet rows without their payout; the Saved toast over Your moves' row. **Open:** the Drive-by's Final never says it never bet; "Questions · points", "pts" in the
chase line, `50.0` on the watch along; the watch along's Tonight without tonight's bets; pushes for bets; Start a game's ledger words
(after calls 1 and 2). Test-data note: tests/game-spec "every league round-trips" fails on a stale zt league in the copied database
(BACKLOG 465's note). **Loosened, 2026-12-12 (the user: "maybe the big nights are part of the fun … Let's loosen up"):** the 50
holds only the bonus bets on one bet (`score.bank.one`, the wallet's `share`); the rest of a bet is the bank's, up to 100 from the
bank each episode, so one bet can be 150; the bets' own most gone (`wager: "total"`); Start a game's "Most bonus bets on one bet";
the driver's "no night over a third" check dropped (the biggest night noted). **Then open by default (the user, the same evening:
"the straight forward nonrestrictive approach is the default"):** the base is a bank of 500 and 100 bonus bets, no limits; both limits
stay as settings. **Split bets (the user, 2026-12-12):** "Can't decide? Pick two" on the who-bets, each pick 1½× on its share, two at
most, at least 10 on each in 20s, the lost half covered by bonus bets, on by default (e3b-spec.md "Split bets"). **Said plainly (the user, 2026-12-12: "+" read as both, "each to win" as sums):** a split reads
"Cirie or Angelina · 40 to win +30" (the whole stake, the shape of every row), "Either one wins +30" over "20 on each" in the sheet,
the tag "wins ¾×" (the whole stake's; a single's "wins 2×"), and "Cirie or Angelina (40 staked)" wherever bets are listed (answerWords:
the Bets tab, the person sheet). **The own-pace reveal (designed and built 2026-12-12, e3b-reveal-*.md):** the move first while it's
undone ("Place your bets for Ep 6 · Open until you start watching", the reveal plain below; once in, "Your bets for Ep 6 are in ·
Change" and the reveal yellow); Reveal with the move undone asks "Have you started Ep 6?" (Not yet · Place my bets / Yes · Reveal
Ep 6, the bonus bets that lapse said once); Tonight's strip and ask read every game of questions; the reveal's last screen names the
move in the game's words; the driver's `pace-ask` flow checks it. **The open list, worked 2026-12-12 (after 6cc680cc):** ~~a split bet on the
reveal's beat and the watch along's rows~~ (neither names a bet's picks: totals only); ~~the Bets tab's "answers and stakes" read a
split as "No answer"~~ ("Jonathan or Angelina · staked 40", the right pick's face); ~~a bet that didn't settle showed 0 with no
reason~~ ("Who wins immunity? It didn't happen: it doesn't count, every stake back."); ~~the behind card's two muted hold lines~~ (one:
"Results wait until you've watched · this game only"; "how your team did" was said in a game of bets: "how you did"). **Moved:** the
old game page (sports, one-episode games) keeping Reveal its only button goes to the sports tape's round; other own-pace games of
questions to the sheet's round (row 10). **Still listed:** the PFD and Impeccable passes on the reveal were my check against R1-R5,
not separate skill runs. Size: built; the calls S to M each.

**465. Outlast's playthrough design round, round e3o (2026-12-11, lane `rfl-outlast`, branch `e3-outlast` off e3-midseason; pushed to master
2026-12-11 (8841ccd3, the user's OK; e3-midseason's rounds with it); the design approved by the user 2026-12-11: story https://claude.ai/artifact/892Gc5YBhtDMPGuT2uKY3r).** E3's coverage map row 4: `e2e-play.js --base=outlast`
(a snake draft, a team that only loses people, the couch's "Who wins?" opening once you've seen the episode before the finale) and
`--waivers=merge` (the couch's Survivor 51 setup: a refill at the merge, one optional swap). Every seat's finale reveal and Final is a
driver check (BACKLOG 464). Six ways plus the merge at both paces, every mark passing on the final build; solo with a computer player
(own 4/4/12/10, strict 3/3/11/9).
Three reviewers on 118 screens (.ui-atlas/review/e3o/review.md); papers docs/design-round/e3o-spec.md, -first-view, -shape, -check.
Built: the own-pace call's lock ("until you start watching" everywhere; a clock had been said while a late change was taken); the Sole
Survivor never read as gone home in the race, Scores, My team or Tonight's finale list; a chase only where reachable ("can't catch …
· the call is your last 3 pts"); the call named and worth said (strip, Your moves, the game page's card, "Call Aubry", owners on its
faces, The finale); its outcome told (the finale beat, the page while others still play, Final; "All 3 went before the finale"); one
quiet line before it opens; no Waivers tag or Rules "waivers" where there are none ("Refill at the merge" where there is); the
side-bet rule named; the call's rule in one line; the draft room's own snake order; Start a game's "Refill at the merge" (offered, not
default: the user); and Tonight's own-pace waiver gate never asking to gather for a loss no week will replace ("Waiting on ." until the
finale's eve, found by the merge case). **The user's calls, built on the recs (2026-12-11):** (1) an exclusive game played together is open to the couch until its draft
starts, at both paces (`joinMode`), then asks; (2) solo Outlast offered with a computer player ("With a computer player" on its tile;
Start a game's changes count the computer player, so Finale picks fits); (3) a seat behind keeps the rule, and Tonight's catch-up
card says what the call is worth and when it opens. The driver refuses a needless `run --again` on a run with checkpoints (looks, not
replays: the guide's first section). **The tie-break (the user, 2026-12-11):** level on points, whose best castaway finished highest
is ahead (rankKey [total, best]; a Reverse Outlast's, the one who went home earliest); level on that too, they share the place. The
Rules say it after "Most points wins."; 2 recorded reads moved (tests/fixtures/scoring-shapes.js's header). **Open:** Tonight's catch-up card and strip for that seat ("Before you watch · All set"); a finalist
under My team's Went home; pushes for the call; the call sheet's head and a winner's Stats; Tonight's "GAME · EP 14" after the last
episode; the Games tab, hub and Share after the season; a "what's still possible" strip; the watch along's race board; a broken tie shown as one (two rows on the same points at different places say nothing of
why: a design for the standings and Final). A test-data note:
tests/game-spec "every league round-trips" fails on a zt league another session's run made on the main database (settings this branch
doesn't know), not on this change. Size: built; the open list M.

**464. Survivor 51's finale, played on a restored copy (2026-12-11, the finale eve; restore_finale, the couch's games as a shadow couch,
`scripts/dev-test/finale-scenarios.js` and `finale-looks.js`, on e3-midseason's code; (1), (2) and (3) confirmed on master's build the same day, so production has them).** Every finishing
order of the five left ran through the app's own results path, and each seat's eve and finale night were shot at 390. Found: (1) the
Outlast game's reveal beat counts every finale exit as a loss, the Sole Survivor too: the game's winner reads `0 of 3 still in` with
the show's winner tagged OUT, while another seat's beat says `Nobody else lost anyone`; (2) the reveal's table beat is one game's
(the streak pool's), so a seat that won the Outlast game ends finale night on `Conor won · you finished 3rd` and is never told it
won (its game page's Final says it); (3) the streak pool's finale beat says `Your streak starts again` after the last episode;
(4) the finale call's sheet is titled with the base's name (OUTLAST), not the game's. **(1), (2) and (3) fixed and pushed to production 2026-12-11** (`finale-fixes` off master, 0223994d, the user's OK; story https://claude.ai/artifact/3Jdb1od1bHaH2dAKtCek12): Outlast's finale beat (Won and places, "Jelly won it all"), the finale's last beat says how every game that ended tonight ended for you, the streak's last line. Left: (4), and the e3 branch takes the fix in its next merge. Size S.

**463. Concluding a season at its own pace when someone never finishes (the user, 2026-12-11, on round e3f: "there could be an
edgecase where some users abandon the app. we need to figure out a graceful way to conclude the game").** Round e3f holds the champion,
the podium and Final until every seat still playing has watched the last episode (game-view.ts toPlayOf, waitingOn); a seat that
abandons the app holds it for everyone forever (only the commissioner's lock of an episode ends the wait today). Two parts, the second
needing the first:
(1) **Clinched places.** The episodes a seat still has to play have aired and have results, so the engine can bound what each seat
can still finish with: the most it could score (the best lineup from its own team in each episode it still plays, its open waiver
claims at their best) and the least (its lineup as it stands, or nothing where a spot is empty). A place no seat still to play can take,
even with perfect moves, is decided: the provisional standings say so ("Drive-by has won: nobody still to play can pass 82", "2nd is
Fan's or Forgetter's"), and a seat whose place is settled is told it, with its podium, without waiting. The words, the reveal and
Tonight's card read it from the same source as waitingOn. Only seats that have watched the finale are told; a seat still to play is
never shown a clinch that spoils its episodes. (2) **DNF.** A way to end the season for the seats still to play: they finish DNF (did
not finish), their remaining weeks as they stand (the decision: their carried lineups' points, or none), and the season is Final for
everyone. Who and when to decide: the commissioner's "End the season" (Backstage, with who's still to play and what each could still
reach from (1)), and/or by itself after a time with no activity (how long after the finale aired, whether the seat is warned first,
and a push that says it). A seat that comes back after a DNF: watches on, its results kept as they stood (or its DNF lifted while
nobody's place would change). Decisions for the user before it's built: what a DNF seat's remaining weeks count for; the automatic
deadline and its warning; whether a DNF seat keeps its place on the podium or drops below everyone who finished. Reaches every screen
round e3f touched (the game page's line and Final tab, the standings and grid, the reveal's table, Tonight's card, the Games row) plus
Backstage and the push list: docs/UI-REVIEW-MAP.md's review. Size M.

**462. What the E3 packs don't carry (the three reviewers' `missing` lists, 2026-12-11; .ui-atlas/review/e3-fast-looks/review.md,
"What the packs didn't carry").** **Closed 2026-12-11 (branch e3-fast), the four flows too:** `look --open[=all|<archs>]` opens
the screens a mark doesn't, one row a screen in e2e-play.js's EXTRAS table (a redesign changes a row, not code; a row that can't open
at that moment says why and shoots nothing): the Scores tab, the standings grid scrolled to its first episodes, Rules, the claim sheet
(Replace all), a computer player's own sheet, the lineup sheet's Stats side, Waivers whole with How waivers work here, Past waivers and
Watch the run again, the hub and the bell's inbox; each row proven on a run (the claim on the noclaim Forgetter, the bot's on the bots
run). The planner adds `--open=all` to a big redesign's looks (`--open` to a small one that reaches those screens) and two archetype
moments to its couch runs: `--mark=forgot` (the Forgetter inside the week it forgot, Ep 4) and `--mark=binging` (the Drive-by with every
episode before mid-season still to watch), packed with the first and mid-season group. The pass shoots the finale's watch along too,
settles the draft's waiting frame, reads the draft reveal again before shooting it (it said "Waiting for 2 more": the others lock by the
API) and shoots the draft wall and reveal whole; each packed run carries its clock (the app's time when its frames were taken) and which
opens didn't happen and why. **The four flows** (e2e-play.js FLOWS, played by `look --open` after every screen is read; each finds
the seats it applies to at that moment or says why): a seat behind starting its reveal with a lineup spot empty (it is warned: "No lineup
for Ep 11 · Set your lineup first · Reveal anyway"), a seat still to play changing an open lineup with the playing seat's standings before
and after (the dashed square and the total move), and a free-agent pickup (Pick someone up, who goes, Waivers after); the recap link,
See the final and Share your night are rows of EXTRAS. Left as a note: a sheet's own scroll past its first view (a lineup sheet). Fixed on branch e3-fast the same day: the watch along was never shot (every watch frame since round
e3 was its Start sheet: lives-* too); a waiver guard claimed a changed mind with one castaway left ("undefined tapped"); the first
mark was packed with Ep 1's results push. Left, in two kinds. **Sheets a look could open** (reads: cheap, a `look --open` pass): the
lineup sheet's Stats tab and presets, How it plays and the rules, "How waivers work here", Past waivers, Everyone's moves, Watch the run
again, the Scores tab, what See the final / Ep 13 recap / Share your night open, the claim sheet from the game page, the bell's inbox
rendered, the hub; `-full` frames for the draft, the lineup sheets and Waivers; the standings grid scrolled to its first episodes.
**States the season never plays** (a run's own choices): the Forgetter at a mark inside its forgotten week, the Drive-by mid-binge, a
seat behind revealing with a short lineup (is it warned?), a seat changing an open lineup and the others' standings after it, a
free-agent pickup, the bots' own moves, the finale's watch along, the watch along with something scored, the couch talking, the game row opened, or for a seat behind or at its own pace from the start (every frame is 42:00 into a live airing), each frame's clock beside it (strict's Manage page says Ep 1 is open
"until Wed 8:00 PM" while its sheet says "locks Fri 1:14 PM": unexplained, not yet a finding). Size S (the opens), M (the states).

**461. The design list from the Fantasy league's review on look frames (2026-12-11; .ui-atlas/review/e3-fast-looks/review.md, three
reviewers on 84 screens: 9 broken, 40 needs a change, 35 as intended).** The first review read off checkpoints (BACKLOG 459), after
rounds e3r and e3m. **Broken:** (1) own pace calls the season "Final · Drive-by won" while the Fan, behind, still has Ep 12 open, and
an own-pace seat's unwatched, unlocked weeks read as settled in everyone's standings grid (their scores move between marks: the Fan's
Ep 11 is -1 at the eve, +2 at the end); (2) the reveal's standings table colours seats by initial (Fan and Forgetter both orange,
everywhere else apart); (3) reveals don't end on the next move: the Fan's ends on "Reveal Episode 11" with that lineup short (revealing
locks it, unwarned; the Fan lost by 8.5 with two empty spots), the Tinkerer's eve on "Done" with two replacements owed, the finale's
never says who won ("You're 1st, 8.5 ahead"), solo's says "73% … so far". **Needs a change, the most-asked:** a waiver pickup lands
silently on the bench while it outscores the starters; the finale is never named on its eve or in the reveal button, with no stakes
line; a short lineup saves on the same yellow "Save" as a full one and the Fan got no reminder of empty spots from Ep 8; the Games tab's
chip says "Lineup set" with replacements owed and folds a finished game to "No firsts yet"; the draft card says "0 of 5" after Back
while the draft holds 3; the "Bench someone first" toast covers the row and stays after Save; the nudge preview names episode 2 after
Ep 1's save; solo still says "1st", "everyone" and "first come, first served"; "Weekly Lineup" for the game's name, "1 pts", tribe
**Broken items built as round e3f (2026-12-11, branch e3-fast; docs/design-round/e3f-spec.md, e3f-first-view.md, e3f-check.md; story https://claude.ai/artifact/YCeHpitbzKEVFKfQPdCesR, waiting on the user):** at its own pace a season waits for whoever is still to play (no champion, the waiting line, dashed provisional squares, "2 to play"), the reveal's tables keep each seat's colour, and each reveal ends on the move due; every look passes (own pace, strict, solo, bots). **The user's call, 2026-12-11:** your own row in a standings table stays the white plate, an exception to the No White Blocks Rule (DESIGN.md). **Open from the round:** the reveal's ending line in the caption face (capitals, wraps); the Games tab's row has no waiting line and calls a provisional week "best"; Nudge for one seat still to play and not another; a move skipped at the reveal's end not yet shown still on the strip; "took 1st in the finale" and the best night said twice; the blind draft's reveal (The teams) gives the Drive-by and the
Forgetter one orange, as the reveal's table did (the draft page sets no LookProvider: usePeopleLook there, as round e3f did the reveal);
starting a reveal with a lineup spot empty warns "No lineup for Ep 11 · Without one, Ep 11 counts for nothing" while the strip above it
says "2 of 3 starting" (look --open's reveal-short flow, the Fan at the eve): the warning's words for a short lineup, not a missing one. names like placeholders. **The watch along (its first review: it was never shot before):** its face strip is the cast, not your starters (yours are a collapsed "Your 3 starters · Ep 7" with no faces); "1st · 0.0" in every run reads as the season's place (bots' seat was 5th); nothing says where tonight's points come from or what each starter can still earn; solo at own pace still says "the couch" with a Couch filter; the computer player is nowhere; strict's Start sheet shows no game line ("locked at airtime: A, B, C"). The rest by screen in review.md. For the next E3 fix batch with BACKLOG 460, through a design round. Size M.

**460. The move sheet for a seat behind in a game played together (found 2026-12-10 by E3's move-sheet check, left alone for the
next E3 fix batch).** **Fixed 2026-12-11 on branch e3-fast (dock.tsx):** with your week locked, the sheet leads with the open one ("Episode 8 · change it until …"), says the locked week's lineup, and under it the game page's row ahead ("Set Ep 8", without spoilers, its sheet over this one; Escape back); "Reveal Episode N first" only stands before a move still open. Every strict look passes (couch and bots, mid, eve, the moves nights; the Drive-by too). Left for the design round: the lock time said twice (the subtitle and the row). The Fantasy league at strict, the Fan watched through Ep 5 at mid-season: Tonight's strip says "Ep 8 lineup ·
Locks Thu 9:03 PM · your lineup carries over", but the sheet it opens says "Your moves · Episode 6 · change it until you start watching"
(own pace's words, for an episode that aired and is locked for everyone) and offers only "Reveal Episode 6 first", never the Ep 8
lineup without spoilers that the game page's row ahead opens (`look --mark=mid` on fantasy-couch-strict, behind-4-move-sheet.jpg; the
six-way replay the same night: the Fan at mid and at the eve in both strict games, couch and bots, the only checks that failed). **The Drive-by too (2026-12-11, the moves-night looks: `look --mark=ep7-moves` and `ep12-moves` at strict, couch and bots):** on the night of a move, whoever is behind gets it, not only the Fan: the Drive-by (watched through Ep 0 at Ep 7, through 7 at Ep 12) is offered "Reveal Episode 1 first" and "Reveal Episode 8 first", so the binge archetype can't set a lineup without the reveal either. Why
it wasn't caught before: the driver read the first `[role=dialog]`, and Tonight keeps the reveal's dialog mounted, hidden, ahead of the
sheet, so every run's move-sheet words read as "" and its checks never ran (fixed on branch e3-fast: `[role=dialog]:visible`). The
lives-* runs' move sheets were never checked either: worth one `look` per mark there before their story's claims rest on it. Size S.

**459. Faster E3 runs at the same confidence (the user, 2026-12-10: "there must be some way to speed up the replays while keeping high
confidence in coverage ... at this rate we'd get a game or two done a day").** **(1) and (2) built 2026-12-10 on branch `e3-fast`
(not merged; PLAN-e2e-games.md, "Faster runs at the same confidence"): `look --mark`, `run --from`, `plan [--go]`. (3) and (5) built
the same day: `e2e-serve.js`, waits on the page's own markers, sessions kept, no embedding in test seasons; a seat's look 72 s to 20 s,
a replay to Ep 7 about 15 min to under 3. Left: (4), the season by writes (now the smallest gain: an episode plays in about 15 s). Proven 2026-12-11 on a second base (the Survival pool, `--name`) and by a three-reviewer round on look frames from the planner's own big-redesign plan (PLAN-e2e-games.md, "The gap closed"; its findings BACKLOG 461, its gaps 462).**
A 13-episode run takes about an hour (three at once on
one dev server), and every fix replayed whole seasons. In order: (1) **checkpoints at the marks**: each run saves its zt rows (the
league, the season copy, memberships, marks, results) at each mark; `look --mark=<mark>` restores one and re-reads it, so a
screen-only fix is confirmed in minutes, not a replay; (2) **a change-impact planner** (`e2e-play.js plan`): `git diff --name-only`
against the map of what each case and check reads (docs/UI-REVIEW-MAP.md, the Atlas): screens only → looks from checkpoints; waiver
code → the waiver cases; engine or scoring → the full replay of the bases it touches; (3) **a production build for runs** (its own
NEXT_DIST_DIR and port, never beside the user's dev server: memory dev-server-running): no on-demand compiles, fewer flakes;
(4) **the season by writes, the browser for the human path**: the season generated headless by the explorer runtime
(`gameplay-bench.js execute`) and put on the real routes as zt rows; browser moves and guards at couch own and strict, solo and bots
by writes plus looks at the marks; (5) **waits and extras**: wait on the page's own markers, not fixed sleeps; motion off for shots;
no research embedding in test seasons; weekly full-page shots only on a failing check. The six-way replay stays the step's final gate
(or an unattended campaign: Chunk 4A's runner). **Built for reuse (the user, 2026-12-10: "lots of reusability: quick tests, small redesigns,
big redesigns, engine changes, etc.").** One toolkit, one entry point a kind of work, all on the same checkpoints and planner:
a **quick test** (one game, one seat, one mark or state: restore and read in a minute, any base, shows or sports); a **small
redesign** (the marks and seats the diff's screens appear at, both views, the touched surfaces' checks); a **big redesign** (every
mark and seat from checkpoints, both views, packed for the three reviewers); an **engine change** (the planner's full replays of
the bases the rule touches, then the six-way gate); and a **new game or base** (the dry run, the first six-way pass). Every mode reaches every surface a game touches, both views, for the reviewers
to judge and redesign (the user, 2026-12-10): Tonight, Your moves and the move sheet, the reveal and its recap screens, the Games tab,
the game page and its sheets, notifications and pushes, Start a game as a flow, the watch along while an episode airs, and the reveal for every seat. Each says
what it ran and why, and what it didn't run and why, so a result's coverage is never assumed; usable by the design rounds, the
bench and the explorer alike (no second harness). **What doesn't change (the user, 2026-12-10: "will this plan still have the ai
subjectively view the pages ..."):** every game still gets its three reviewers reading every seat's real frames at every mark against
docs/UI-REVIEW-RUBRIC.md through the archetypes (the economy ledger included), and its findings still go through a design round
(Intent → PFD → Impeccable) and a story for the user; checkpoints let those reviews read fresh frames after each fix. Size: (1) M, (2) S-M, (3) S, (4) M, (5) S.

**458. What round e3p left (the Survival pool's design round, 2026-12-10; docs/design-round/e3p-check.md).** Built: BACKLOG 452's items
1 to 3, 5 to 8 and 10, and item 4 in part, with BACKLOG 455's tally as the general control. Left: (1) the pick sheet: Save disabled
until a face is chosen, then named (`Pick Kyle`); titled with the game, not "Your moves"; (2) one move opens the pick itself from
Tonight's strip, never a list of one, and the strip names the saved pick with its face (`Ep 4 · Kyle stays`); (3) Start a game's setup
(item 9): the lives and the buyback in its closing line (the sentence's `get` part alone is shown there), no Scoring row for a survival
base, a made game landing on its page at every pace, toasts by the game's title; (4) the finale's own moment (finalists large, a
winner-relevant stat); (5) the Games tab's finished row says `No firsts yet` to someone who tied 2nd: it should say where you finished; (6) the reveal's table for a pool shows best streaks with no label and ranks as `T1` (the merge's look, 2026-12-11). Story: https://claude.ai/artifact/K6h3LcxudNVAyCz7HZRPCT. The tally reused by the bank, the market and a budget as each E3 game reaches them (BACKLOG 455). Size S each,
(2) M.

**457. What round e3m left (midseason moves you can't miss, 2026-12-10; docs/design-round/e3m-spec.md, e3m-check.md).** Listed, not
built: (1) **claiming without revealing** (the user's call): a seat behind ranks claims the way the open lineup's "without spoilers, with
backups" works, so a week can't pass while it hasn't watched; an engine rule (a claim named from the seat's mark, its backups standing
in for anyone gone since); today one tap on Seen it covers Joanna, who has usually watched; (2) **the couch's Weekly Start/Bench has
auto-fill off** (production, the commissioner's call: Backstage › the game › Replacing people who leave › Fine-tune › Fallback pick):
Joanna and Andrew start 1 and 0 of 3 for Ep 12; turning it on fills a spot nobody claims with the free castaway with the most points;
(3) **whether Joanna's and Andrew's phones get pushes** (not in a backup: push_subscriptions; the reminders already say the time and the
stakes); (4) the strip doesn't lead with a missed week (the game page, Waivers and the reminder row do); (5) `npx eslint src` fails on
master in lineup-sheet.tsx (`Date.now()` during render, line 186, and an unused `first`): not this round's, left alone; (6) the E3 driver's standings read once lost its tab tap under
three runs' load (fantasy-couch-strict, mid-season, the Drive-by): `standingsOf` could wait for the Standings tab to be selected
before reading. Size S each,
(1) M.

**456. E3's driver and story tools, from the pool's lessons (2026-12-10; PLAN-e2e-games.md, "How each representative game runs from
here").** Small tools so each game's runs cost less: (1) **"the words agree" check** in e2e-play.js for every game: each surface's lock
words (the strip, the move sheet's header and footer, the game page, the ahead row, the reveal's due move) and every claim about the
seat's own night ("your pick went home", "scoring starts", a buyback offered) read against the engine, so a first pass catches what the
pool's review caught after it; (2) **`e2e-play.js keep --as=<name>`**: archive a pass's run folders (play-before, play-r1 were copied by
hand) and **`ui-review.js pack --from-dir`** pointed at an archived pass, its manifests' paths right without rewriting; (3) **three
review groups** in `ui-review.js pack --from=play` (the first move with mid-season, the eve with the end, the moves) in place of five;
(4) **story-page.js** writes the publish list itself (absolute paths, ready for the Artifact publish) and short image names (today's come
out doubled: `story-lives__r2__.ui-atlas__e2e__play__…`); (5) **a run-level notice**: a one-line wait script that reports when each run
ends or crashes (scripts/dev-test/, for Monitor), not every mark. Size S each.

**455. A game's own currency as a visual, one control for every game (the user, 2026-12-10: "games with balances and other game
specific data that needs a visual i dont think we have that yet (buy back a life, your points balance, etc)").** Once a game is running,
what it counts in besides points is said in words inside a sentence: "12 left in your bank" (league-page.tsx YourLine), "2 lives left ·
Buy back once for 1 point" (dock.tsx poolParts), "best streak 3", a market's "worth"; the only pictures of them (pictures.tsx BankHero,
PicLives' hearts and buyback tokens) are the rule's, shown before the first results (first-look.tsx), and the standings' small hearts.
Wanted: one general control (memory: general controls, not one-offs) that shows a seat's own resources as data wherever its state is
shown (the game page's header line, the pick and lineup sheets, the standings rows, the reveal when one changes, Tonight's row):
lives and buybacks (left, spent, when the window closes), mulligans, a betting bank's balance (and what's staked), a market's cash
and worth, a budget, a streak, a race's distance to the line; what changed this episode animated in the reveal. Designed first in the
pool's round (BACKLOG 452, items 2 and 3: lives, the buyback, the streak), as the general piece; then each E3 game that carries one
(the bank, the stock market, a budget draft, a race) reuses and extends it, judged by the rubric's "a bank as a balance". Size M
(the control) + S per game.

**453. Two calls the Survival pool raised (2026-12-08; PLAN-e2e-games.md E3, "The Survival pool"). Decided 2026-12-09: the user took both recommendations ("yes ill take your recs"); building.**
(1) **A seat behind in a pool played together** (strict) is never told its next pick is open and locks at airtime (the game page says
"Reveal Episode 6 first: who went home decides who you can pick"), and can't pick without spoilers: a pick from who it has seen that
names someone gone since is dropped without a word (the driver's "behind" notes: 6 to 8 a season), and a seat already out for real but
not as far as it has watched is dropped the same way. The lineup's answer was yours (2026-12-08: set without spoilers, with backups).
**Recommended: the same for a pick: "Pick Ep 8 without spoilers"** from who you've seen, with backups in your order (if your pick went
home since, the next still in stands; nobody's left, no pick); the reveal says what stood. Engine (PickEmLogic, like
ActiveRosterLogic.withBackups) and the game page's ahead row; size M. (2) **At your own pace, the end comes before everyone's played
it:** a seat still standing but behind (the Fan, watched through Ep 11, 1 life) is crowned on the others' Final and finished card, then
the champion changes when it catches up and goes out at Ep 12. **Recommended: say it's provisional** ("Fan leads · still to play Ep 12
and 13"), the champion only once every seat still standing has played its last pick; the others' screens otherwise wait on someone who
may never watch. Size S once decided (season-story.ts, the Final tab, the finished card). **Both built 2026-12-09:** (1) a pick's
backups (PickEmLogic.standing/setBlind: the first still in at the episode's start stands, `cameInFor` on the row; a viewer at an earlier
mark sees the pick as chosen), the pick route's `blind` (checked against the seat's own view, answers only ok), the game view's `ahead`
for a pool and its blind pick, the ahead row and sheet ("Pick Ep 8", "If Charlie's gone": the first three backups), the strip
("Ep 8 pick · locks …"), the reveal ("In for Charlie, gone Ep 5"); tests/pool-parts.test.js. (2) GameView.waitingOn: a pool decided as
far as you've watched isn't over while a seat still standing hasn't played to there ("Fan leads · still to play Ep 12 and 13", no
champion, no Final, no finished card). Both driven in e2e-play.js's six seasons.

**454. A pasted Reddit thread (2026-12-09; the user: "Says there isn't a reddit thread. Definitely is. We should have a way to
manually enter in one. (Or two if opposing teams for sports)").** Why it missed: production's Survivor show has no subreddit (the
desk's About the show › Reddit is empty), so /api/reddit/episode answered `subs: []` and never looked; set it to `survivor` on the desk.
**Built, not pushed (Wednesday):** the chat's filter panel lists the threads in use under the Reddit switch, with a field to paste one
(pasting a link checks it at once; reddit.com, old., redd.it and the app's share links); a pasted thread stands for its subreddit for
everyone watching, Put back (with Undo) hands it to the finder again; two at most a game (`reddit_picks`, migration 0475;
/api/reddit/pick, signed in; checked with Reddit: a real thread posted from a day before airtime or start to 12 hours after). The
finder also reads a subreddit's front page (a live thread is pinned there the moment it's up; search lags it), and "none found" is
kept 2 minutes, not 10. **Live 2026-12-09** (203ff38c, pushed on the user's word before the checks; the checks' fixes after).
Checked: scripts/dev-test/reddit-pick-check.ts against the real Reddit (link forms, lookup, the finder finding E12) and
check-reddit-pick.js on the dev DB at 390 (the routes, two a game, the front-page finder, the panel's paste, Put back, Undo, a bad
link's message; fixed from it: the browser's own URL check hid ours, and a long message ran under the chat bar, so the panel scrolls).
Left: the sports panel is only checked through its route, not rendered (the show's and the sport's share RedditThreads).

**452. The Survival pool's design list (2026-12-08; .ui-atlas/review/e3-lives/review.md, five reviewers on the confirmed runs;
PLAN-e2e-games.md E3).** The pool works (every objective check passes: below) but reads as the lineup's game. For its design round,
through the three skills, in this order:
1. **The end in the pool's terms (broken today):** Final, Tonight's finished card, the reveal's end line and the standings at the end
   say it in best-streak "pts" ("By -1 pt", "Tied for 1st" beside the header's "tied 2nd", "led all season", the champion "10 in a row"
   above two "11"s); every rank is "–" once everyone's out. Say who lasted, when each went out, lives left, the tie rule (last to go,
   then best streak): season-story.ts howTheyWon/finishLine for a pool.
2. **Being out:** a strict seat out gets "All set · streak 0" and a strip whose tap does nothing; nothing says when you went out or that
   the buyback was spent; three different ranks on the header, the standings and the reveal.
3. **Lives as lives:** the reveal's pool slide never shows a life lost ("6 STREAK OVER" when the real news is 1 life left, still in);
   hearts and the streak as figures on the pick, not words in a sentence; the standings' big number is the best streak while the order
   is survival (reads as a wrong sort): show what the order is by.
4. **The pick:** the game page's six faces may not hold your saved pick; "never" under every face as the guide stat before results;
   the sheet's Save lit before a face is chosen (the page's names it: "Pick Angelina"); the strip opens a one-item list ("1 to do · Do
   it") instead of the pick; the sheet titled "Your moves", "Not someone you've used" beside the page's cycle rule.
5. **One lock form:** strict's strip "until it airs" beside "Locks Wed 10:33 AM"; a seat behind at own pace reads four phrasings.
6. **Before results:** the standings rank an unscored tie "1" with a big "0" each (the lineup's e3r answer: no places until scoring).
7. **Solo (decided, BACKLOG 451):** "Final · You won", a podium of one, "4 PTS": say "lasted 9 of 13 · 7 of 9 picks stayed".
8. **The computer player:** "Final · Ada won" with nothing saying Ada is a computer player (e3r §8's form).
9. **Start a game:** the setup never shows the lives or the buyback; strict's Start lands on the Games tab, own pace's on the game page;
   "Survival Pool" (the base's kind) in a strict toast.
10. **Own pace's reminders** offer airtime ("Ep 2 airs in about 2 hours · Make your pick") for a pick that waits until you watch.
Size L (a round).

**451. What round e3r left (2026-12-08; docs/design-round/e3r-check.md, "Open").** Listed by its one check, not chased: Tonight's order
(the strip under the ruler, above the episode card, as e3r-spec.md §1 has it; today the Start card sits between them before the first
episode); the ruler's faces (four at one tick stack with a "+1", neighbours overlap at the end: progress.tsx Ruler); the grid's PTS column
of 0s before results; reveal.tsx's 94 font sizes off the type ramp and one overshoot easing (a type pass of the reveal); the waiver pick
sheet's range slider (two candidates fit above Save). **The user's three calls, decided 2026-12-08 ("I agree with all three"):**
(1) **strict gets a weekly recap behind "I watched it"**: a strict seat is asked the show's existing "Seen it?" once results are in, and
answering opens the same full-screen reveal own pace gets (never shown unasked: strict means moves lock at airtime, not that everyone
watched live): to build, its own step, the pool's reveal included; (2) **pill tabs are an exception to the No White Blocks Rule**: the
selected tab stays the white pill (DESIGN.md, the rule's text); (3) **solo's yardstick reads "N% of your best lineup"** as built, and other
games say theirs in their own units the same way ("right on 9 of 13 picks", "lasted 9 of 13"). Size M (the recap). **(1) built
2026-12-08 (9aac8c14):** seen-it.tsx resultsAsk, above the Start card, once the episode has ended; the E3 driver answers it at strict
and shoots the reveal (both strict pool seasons: 3 of 3 reveals through "Seen it?"). Watchers' own "Seen it?" still sits under the
Start card (Tonight's order, above).

**450. The spec round trip doesn't know four settings Start a game writes (noticed 2026-12-08, left alone).** tests/game-spec.test.js
"every league in the local database round-trips through its spec" fails on games made by tapping Start a game (6 local zt leagues): their
settings carry `about`, `aboutOf` (the game card's sentence), `benchFill` (Settings Round 3b) and `recommended` (the lineup sizes'
recommendation), which game-spec/settings.js neither owns nor lists as OUTSIDE. Decide per field: a rule of the game (owned by the spec)
or the page's own (OUTSIDE); then the test passes on a database with such games. Size S. **Done with 486 (release prep, 2026-12-21).**

**449. The design list from E3's review (2026-12-08; PLAN-e2e-games.md E3).** **Designed and built as round e3r (2026-12-08), approved by
the user ("Looks good", 2026-12-08):** docs/design-round/e3r-spec.md (Intent), e3r-first-view.md (PFD), e3r-shape.md (Impeccable), e3r-check.md (the
check, the fixes, what's left: BACKLOG 451); story https://claude.ai/artifact/SnKgAiKdhmnRKMeddNNgRr; all six seasons replayed, every mark
passes. What was asked: Five reviewers read the marks and the moves against
docs/UI-REVIEW-RUBRIC.md; verdicts and the merged list in .ui-atlas/review/e3/review.md. What works: standings and the own-pace hold
and reveal (every seat's totals and order at its own mark, "5 pts to catch Tinkerer"), a 6-tap blind draft, a 2-tap claim, the Final
tab naming the champion, nothing ahead for seats behind. The changes asked, by screen: **Tonight's strip** says "Locked for Ep 7"
(or "All set" over an empty, locked lineup) when the next lineup or a replacement is due, and one strict tap opens nothing; after the
finale it still offers Watch along, a lock and a bingo card. **Before any result:** standings rank everyone "Tied 1st", rows read "0
pts · 0 Ep 0", and nothing says only the 3 starters score. **Replacements:** the card names one of several owed and gives a clock time
with no date (the reviewers' "a promise already broken" came from 448's driver mistake, not the app). **The end:** nothing says how the champion won; strict has no finished card or
finale recap; the reveal crops the show's winner off the out slide; standings still say "0.5 pts to catch". **Solo:** "1st of 1" and a
podium of one need a yardstick. **Set without spoilers, with backups (built 2026-12-08):** the game page says "holds at
Ep 0" for a seat that has watched nothing; the reveal's lineup rows cut the reason short ("In for Charlie, gone Ep 5 · …") and its
title says "Your weekly lineup" for the Fantasy league; the backups list could show who'd come in first at a glance on the game page. **Words:** one lock time in one form everywhere (four names for one instant at the first move; the hub's plate still says "Change
anything until it airs" for an own-pace game: 448 fixed the show's screens only); "Weekly
Lineup" names the game on the castaway sheet, the Waivers header and Tonight's row; your own initial is "Z" (the username) on the
draft wall, Tonight's ruler and the standings grid; "Ada plays for the computer". **Feels finished** (its own group, the user 2026-12-08: judge the
presentation as well as the function; 1 of 58 screens rated production-ready, 48 close, 9 rough): the big moments land flat (the champion
a static podium, no moment for the winner; the draft reveal with no moment and no next step; the reveal's lineup slide 40% empty black);
controls at 390 (the watch button's label clipped, grid names cut to "Drive-…", toasts over Save, a heading under the sticky header);
placeholders and one-off styling (a grid of empty dashed squares for the coming bingo card, white plates on Waivers, the draft opening
see-through over the game page); the strip's to-do list one tap more than the lineup. **How this round runs:** after 448's fixes and the
rerun, each of these screens through the impeccable critique (presentation: intuitive, exciting, production-grade), beside the rubric's
works list. Size L (a design round).

**447. The design list from E2's UI review (2026-12-08; PLAN-e2e-games.md, the review stage).** Nine reviewers read 43 kinds of game as
made (setup, Made, the game page, the Games tab row, solo and bots) against docs/UI-REVIEW-RUBRIC.md; verdicts in
.ui-atlas/review/e2e-create/ (review.md merges them); story https://claude.ai/artifact/J4gvZAqsBj4KuRrAMHVVcm. **Fixed (2026-12-08):** the bug (a ready-made square skipping the couch-size check its own change has: start-gallery check's couchProblem), the
Games tab row's name (the game's own), "1 people", the draft's "Invite someone to the couch". **Was the one bug (objective):** a
ready-made square skips the couch-size check its own change has: Secret Traitors for one person with two Traitors (and two players,
two Traitors with a bot), Match the majority alone (every answer scores), and Out of a hat, auction and the host offered to one
person then waiting forever. **The design list, by how many kinds ask:** the Games tab row names the base kind, not the game made
(36 of 43: Secret Traitors as OUTLAST); the strip's move is wrong (18: "All set" while the draft is yours to start, "Invite someone to
the couch" on a couch of four whose people haven't joined); a place before anything happens ("1st of 1", "T1 of 2": 26, and every
solo page); raw usernames ("zt_e2e_maker starts it", a "Z" tile: 21) and "1 people"; the game's own rule lost after the setup (26:
no pot, cut, opponent, prices, bounty on the page); computer players unmarked (36); bingo's card with no squares and Trivia's blank
page; a solo tile that vanishes with no reason (19); 12 episode chips against "13 episodes" (11). Made with Undo reads production-ready
in 29 kinds. Size L (a design round).

**445. Start a game: the ideas the sheet can't make, named by E1 (2026-12-08; PLAN-e2e-games.md E1).** `creatable.js` (a beam now, a
question's kind with its slot as one move, only the controls the question screen draws) makes 190 of the engine's 241 playable ideas
by taps; each of the other 51 has a `tap` note on its tracker row, and `creatable.js --check` holds them. **44 UI gaps, by screen:**
(A, 10 ideas) a question's What's counted for Who does it, Who does it most, Who does it first and chips (the row shows only for How many
and Does it happen); (B, 3) a question's Asked has Each and Once, not the engine's Every few episodes and Each stage; (C, 4) What's
counted lists only research's moments, not the results' (quit), the couch's own (fired by the captain), a stage starting or an episode
fact; (E, 2) How many to name isn't on a question's screen; (F, 3) Add a question lacks who stays and how many with a secret role make
the end; (G, 4) a sport's one-game questions asked once (who wins, the total, the margin) beside a stat question; (H, 1) a sport's week
draft scored by stats (soccer); (I, 1) a streak's wrong picks forgiven; (J, 3) How they joined's multiplier (x0.5 only, no steps, no
per slot); (K, 2) two ways to bet at once; (L, 1) worth less the later you call it; (M, 1) a bingo line's points; (N, 1) who draws a
card; (O, 8) a stage's own game in Over the season (its kind, name, start, a second show). **On purpose:** the retired late lock (2,
pace replaces it) and a weekly order of the game's own points (1). **Needs the couch:** Keepers (2, last season's game). **The same
game:** 2 (research-only points vs the couch's moments at 0). E0 had also counted controls the screen doesn't draw (Open until, How
many to name, From, Over the next, Asked's other two): that's why two ideas moved to gaps. Next: a design round's list (A, B and C
first: they're the most ideas for one row each). Size M.

**444. How it plays: what B5b's build left (2026-12-08).** Built in B5b (PLAN-create-a-game.md's B5b line and decisions 46 to 49;
the design story https://claude.ai/artifact/DMkKooqcspY6dQyPu9K9jc). **Listed, not chased:** a desktop mouse held on a square doesn't
peek in the headless check (a touch held does; the mark works for both); the popup's header has no pictogram (the shared Sheet's title is
text; the mock drew one); the watch along's call squares have no mark, on purpose (a call's square is its question); a story show's
popup (non-competition) and the ‹ › swipe in motion aren't shot yet; This game's Your own and the most of a stat have no mark (Your own
explains itself, the most of a stat lives in Make a game's own sheet). B6's every-game script shoots each game's popup too. Size S.

**443. The engine's four noes from B5's mock (the user, 2026-12-07: "ill take your recs"; PLAN-create-a-game.md decision 45).** Each
drawn in the mock, none in the engine: (1) your own moments in a sport's draft, the couch's word as a stat line of its own (BACKLOG 431's
work); (2) which games of the week a pick'em asks, as checkboxes (today `each: 'game'` asks every one); (3) a pick'em's tiebreaker (the
week's last game's total, say); (4) another line on a player's over/under (Make a game makes one question; more lines are a prop sheet
on the matchup's team's games). Each with its rule in game-spec, its check and tests, then its row in B5's parts (sport-parts.tsx,
matchup.tsx). Size M.

**442. A sport's Start a game: B5's five choices and what its last look left (2026-12-07).** Built in B5 (story
https://claude.ai/artifact/CNhhiJ1JHpiUzLtpBhE7A4; PLAN-create-a-game.md's B5 line; page spec design-round/create-a-game-b5-spec.md). **Decided:**
the user took all five recommendations ("ill take your recs"; the plan's decisions 41 to 45): six squares; the matchup team's season
first (**built**: Every Patriots game, their wins as the season call); the team first on a sport's draft; no heart on This game's setups;
the engine's noes logged (443). Found while building 42: `/api/sports/own` (the season call's read) answered 500 on the local
rfl_castprops dev server, so the wins square, which needs it, wasn't shot; the Every game square shows without it. The choices were: (1) This game's squares six as b-menu draws them (built, recommended) or eight with a game-night draft
and the most of a stat (the page spec's list); (2) the season chip on a matchup: the league's season games (built) or the matchup team's
Every Eagles game and Eagles' wins first, opening on its games (recommended); (3) a sport's draft: the team first (decision 8, built,
recommended) or scoring first as e-stats draws it (both checks asked); (4) no heart on This game's setups (built, recommended: a made
game isn't a catalog game, as decision 39) or saving made games; (5) the engine's four noes logged as engine work (recommended): your own
moments in a sport's draft (431), which games as checkboxes, a pick'em tiebreaker, another line on a player's line. **Listed, not
chased** (DESIGN-PROCESS.md's one confirming look): Your own on This game opens on its one game but defaults to Asked each game and says
"Game 1 to the last game"; SportPick under the spoiler shield opens with every player folded and a white Pick / Stats switch (app-wide,
near 350); a sport's team part draws "?" seats; the line's preset can read a held game's numbers (the note and bars don't); the season
chip's squares share three faces (B1's drawing); chosen stat columns aren't sorted first; Make a game's own words ("Calls close at the
start", "for Jones"); 20 and 21 px sizes off the ramp. By design: the live view's Make a game and On now keep round 20's sheet (the
sports watch along, its rebuild a step of its own); Squares and Your own on a league's This game hop to the team's games ("Getting
games…", Back to that sheet). **For B6's walks:** check-make-game.js, check-player-spans.js and walkthrough.js tap `[data-make-door]`
on a game to come (now `[data-start-door]`) and `[data-open-row="start-game"]` (gone); story-create-sheet.js's bb* frames shoot today's
doors and SKIP from now on. Size S.

**441. The watch along's Make a game: what B4's last look left (2026-12-07).** Built in B4 (story
https://claude.ai/artifact/7VWmKJREQSqsUoYXedNqFS; PLAN-create-a-game.md's B4 line). **Decided:** the user took all five
recommendations ("I'll take all recs"; the plan's decisions 36 to 40): a call you just made shows as its card for 8 s, then folds
(**built**); lines on a half; Ask the couch something read plainly (our AI stays 440); no heart beside Start; Answered with in full. **Listed, not chased**
(DESIGN-PROCESS.md's one confirming look): the vote's over/under square says who settles it where c-ou says "Usually 4" (the read has
no usual for the vote); the Made toast sits over the chat's line (the watch along's toast floor); Make it wears the chosen style (B1's
SayIt, every door); 18, 30 and 12 px sizes in the create-a-game parts aren't on DESIGN.md's scale; on the card, Delete in Live Red, the
⋯ a 32 px target, no arrow keys in the answers' radiogroup. **For B6's walks:** walkthrough.js's watch-along steps,
capture-show-calls.js and capture-call-answers.js read the old selectors (data-call-chip, data-call-start, data-call-own-kind,
data-call-line-note); B4's frames use the shared ones (data-gallery-chip, data-gallery-start, data-setup-seg). Size S.

**440. Our AI making a live call from your words (2026-12-07, B4).** The watch along's Ask the couch something reads your words plainly
(lib/game/show-calls.ts `readOwn`: a number makes an over/under on its half, "who" the cast, else yes or no) into your own question;
nothing writes a call from words the way Describe writes a season game. Not planned (the user took the plain reading, decision 38); if it's ever wanted: a small ask
to our bot (no paid keys) returning the own question's words, answer kind, line and unit, or one of the episode's offers, within a wait
that suits mid-episode, with `readOwn` as the instant fallback. Size M.

**439. A betting pool's other ways to bet, on top of its bank (engine; the user, 2026-12-07: "2A, log the engine work").** Today a
stake on a guess, double or nothing, split the pot, only a lone right answer and a jackpot are each their own kind of bet game: turning
one on in a betting pool takes the bank away (start-gallery CHANGES, row `bets`; probed in B3). The mock (d-bank) drew a stake beside
the bank. The work: give each a rule for moving points between bank balances (a right bet paid from what the wrong ones staked, so a
long shot few picked pays more; a week nobody's right rolling into a jackpot; a pot split among the right ones; a lone right answer
taking it all; double or nothing staking any of your balance), in game-spec's scoring and its check, with tests; then the catalog's
apply keeps the bank, and B3's WaysToBet (change-level.tsx) lists them, since it shows whatever keeps the bank. Size M.

**438. Start a game's pictures and limits: B3's two choices and what its last look left (2026-12-07).** Built in B3 (story
https://claude.ai/artifact/DcdXGpG87Di2asHti17rBs; PLAN-create-a-game.md's B3 line). **Decided:** (1) the episodes left as a third limit, **built** (the user, 2026-12-07: "1A"; the plan's decision 34; frames p31, p32); (2) Ways to bet
as built (the user: "2A"; decision 35; the engine work is 439). (1) was: **limits by the episodes left:** with two episodes left
you can set 5 lives, knockouts every 4 or a race to 100; decision 14 limits by the couch and the cast only. Recommended: add the
episodes left as a third limit (Lives and Every how many stop there, "The most: 2 episodes left"); else keep decision 14 and let the
picture and caption say it, as built. (2) **Ways to bet on a betting pool:** the mock drew A stake on each guess beside the bank; in the
engine a stake (and double or nothing, a pot, a lone answer, a jackpot) replaces the bank, so the build offers only what keeps it (Parlay,
Build a ticket) and the rest stay under More rules › Bets. Recommended: keep it; the other way is engine work. **Listed, not chased**
(DESIGN-PROCESS.md's one confirming look): the sheet's sticky header cuts content with no edge (the Sheet, app-wide); a stepper low on a
level can change a picture above the view (only the draft's ways scroll it back); d-scoring's list of the show's moments with − and +
isn't on the Scoring level (The show's points stays a row; B0's editor is the maker's Scoring page); the cap's prices are the mock's
sample and keepers are silhouettes; on a merged season One from each has one tribe to ring, and a shake-up marks only a stage whose start
is known; a caption can repeat the summary (the copy pass); d-stages-minis isn't shot (mini-games open their own sheet); Last one
standing, Together and Most worth are dimmed with the engine's reason on a fantasy league where the mock drew them playable.
**For B6's walks:** check-draft-control.js reads the old way words ("By turns", "Everyone picks their own"); a part's level ends in
Start, not Done (`data-gallery-done` is gone). Size S.

**437. Start a game's setup: B2's three choices and what its last look left (2026-12-07).** Built in B2 (story
https://claude.ai/artifact/NBAAdU6nBvCgmtSF2bmo6h; PLAN-create-a-game.md's B2 line). **The user's three calls** (both checks flagged
them): (1) a question's sentence and its rows both shown: **kept** (the user, 2026-12-07, "1 A"); (2) Asked in the question's group:
**kept** ("2A"); (3) dashed edges: **kept as the mock draws them** (the user dislikes dashed styling in general, but: "Let's just go
with the original mock up. I can always change it"; the plan's decision 33). **Listed, not chased** (DESIGN-PROCESS.md's one confirming look; B3 fixed the
summary's repeated line, your own over/under's "…last?, over or under", Scoring's three-line tag, a ticket listed as "A question" and the
toast over Done): More ways and More kinds keep the mock's centred grey (both checks read it as disabled). **For B6's walks:** older dev checks (wizard-coverage.js,
walkthrough.js, check-start-a-game.js, check-team-control.js and others) tap rows that now sit under More rules (the new rows still
carry `data-gallery-row`). Size S.

**436. Revisit B1's stand-ins once the create-a-game plan is done (the user, 2026-12-07: "make sure we take note of these to revisit
after the plan is done").** B1 left four things to later steps (story https://claude.ai/artifact/NhxDHEufoDN16Cd5qt4Nem, "Left for
later steps"). After B6, check each was really closed by its step, on the built screens at 390, and close or reopen it here:
- **Your own's own screen (B2).** B1's Your own square only put you in say it ("Your question, in your words") for our AI; B2 drew
  a-own (the question, answered with, who settles it said before Start): built, the square opens it on a show's and a league's sheet
  (2026-12-07; the watch along's is B4's). Check the square opens that screen on every door.
- **The step lines after the sheet (B2).** Set it up and Describe said "Step 2 of 3" / "Step 1 of 3" and went back to "All games";
  B2 heads every level by its game and where it runs, Back to Start a game (2026-12-07). Check every level's header and Back label
  match the sheet's.
- **A sport's matchup door (B5).** A league's sheet opens from its Games tab's "Every kind of game ›", so a second "Every kind of game"
  sits one tap in, and there's no This game chip (a league has no single matchup). B5's one Start a game on a matchup, with its
  Cowboys-at-Eagles row, should give This game its place. Check the league's and the matchup's doors both open the sheet once.
- **Make it with our AI on.** B1's frames had the AI off ("Our AI is away"); re-shoot say it → Make it → the game from your words with
  the bot running (story-create-sheet.js a13-make), and check the wait keeps the screen awake.
Also BACKLOG 435 (B1's last look and its two calls for the user). Size S.

**415. Two halves where a season has no stage still to come and no known length (the user's call).** Since BACKLOG 404
(2026-12-06) Two halves splits at a season's next stage, else its middle when the length is known; with neither (the bank's
Dancing with the Stars, Traitors and Challenge pages, live Traitors 5) it stays off: "This season has no stage still to come, and its
length isn't known yet, so there's nowhere to split it". Options:
- wait until the length is known;
- estimate the middle from the show's earlier seasons (the server would send it);
- let the starter pick the split episode;
- split at the show's first change of format.

**416. Last one standing's buyback in that same case (the user's call).** With no stage still to come and no known length, its
buyback now falls back to the engine's own default, any time, where it was refused before (BACKLOG 404). Keep it, or turn it off?

**417. The sheet's yes/no question can be a sure thing.** Since BACKLOG 404 a card's question takes the season's biggest moment it
isn't already asking about. Some always happen (Dancing with the Stars' "highest score of the episode"), and some almost never do
(The Challenge's "split the prize money"). Choosing well needs how often a moment happens: the rulebook knows, but the page's
context doesn't carry it yet (question-choices.ts `contextOf`).

**418. One from each on shows with no groups (the user's call).** It could spread across a cast property (gender; The Challenge's
veterans and rookies), as the catalog's own spread change already does. It's off on such shows for now.

**419. Who does it most asks one moment and scores another (the user's call: it changes Survivor's game too).** Its card asks
"Who cries the most?" while scoring a different moment. Found by BACKLOG 404's work.

**420. Two leftovers of Survivor's merge in the catalog.**
- Two halves' square still says "One game to the merge, one after" on shows without a merge: `say()` only swaps nouns
  (BACKLOG 142).
- The points multiplier's stage control writes "merged" when a page has no stages at all.

Also seen: tests/gameplay-campaign.test.js failed once in a parallel full run; it passes alone and in two other full runs.

**409. Your team's other changes, under the team control (the picking family's round, PLAN-describe-anything D4b).** Found
2026-12-05 by the team control's round (docs/design-round/team-control-check.md). On the setup screen's Your team, under the new
control:
- How the draft runs: done by D4b round 2 (draft-control.tsx, under the team control).
- A dashed square's why is the engine's words ("A salary cap's prices are each castaway's points so far by the game's rules: a
  draft scored by moments (scored by place, ..."). It's held to three lines since 2026-12-05, with the full text on a tap.
- Sharing in two places: done by round 2 (Make it shared and "Everyone picks their own" are one act in one set of words).
- Left: the dashed square's why above, and the row's other toggles' design.

**410. Guillotine's words and its game disagree.** Its effort line says "Choose who plays each episode", but its count is your best
4 of 4: everyone counts, nothing to choose (start-gallery/bases.json). The team control shows it honestly ("they all count").
Decide which it is: a lineup (3 of 4, the effort line's), or everyone counts with an effort line to match.

**411. The team control's situations not rendered yet.**
- Late in a season with few still in (the limit leads the line).
- A team past eight, or a lit group past five.
- Describe's team question on a draft nobody shares (words that make an Outlast).

The fixture's season has 13 still in for 4 of you. A pool option on new-fixture.js, or the bench's worlds, would give the rest to
`scripts/dev-test/check-team-control.js`.

**413. A show's pool by property isn't counted.** Found 2026-12-05 by D4b round 2 (docs/design-round/draft-control-spec.md). For
a show, neither the start page (start-spec.ts, packFor's pack and ctx) nor our check knows each castaway's property values
(season_cast.props); sports have `ctx.poolOf`.
- A property pool ("Women only": `pool.where.props`) isn't counted by our check's `covers()`. Four of you × 3 each can pass
  against 6 women still in.
- The team control's cast limit counts everyone still in.
- The pool's own control can't say how many each option leaves.

Needs: each castaway still in, with their property values (through the viewer's mark, never a spoiler), on the start page's ctx
and in the check's count. Then the pool's design round (D4b round 2b), whose structure is in draft-control-spec.md.

**408. The two design rules across the app (the user, 2026-12-05; DESIGN.md "No White Blocks", "Connected Group").** Start a game
changed the same day (parts.tsx CHOSEN, PICKED; the gallery's chips; Describe's answers). Elsewhere, chosen and answer states that
are still white or bone fills, and lists of options that are separate boxes, change as each screen is redesigned (the on-air
caption plates stay white). Known: the answer controls on the game page's moves (answer-controls), Settings' segmented choices, the
desk's pickers. A sweep with the screens listed is a step of its own when the user wants it.

**405. A card whose fit takes away its point still plays under its name.** Narrowed 2026-12-05 by D4b round 2: an auction now fits
to the cast like any draft nobody shares (fewer each, still bids: "Bid for 3, start 2" on 13 for 4), so this is left only below 2
each, where the fit makes it shared. Found 2026-12-05 by Describe's choice round
(docs/design-round/describe-choice-check.md): on a page with few castaways left for the couch (13 for 4), the gallery fits Auction
draft to a blind shared draft (start-gallery fitCouch: no bidding left), and its square still says Auction draft with its own
line. Describe's choice now shows such a game dashed with why (writer-spike/gpt-order.js toResult); the gallery's square and
the game's screen want the same (dashed with why, or the fit said on the square), and the rule for other points a fit can take
away (an exclusive draft made shared, where sharing is the point) settled with it.

**406. The engine's words for a game disagree with themselves.** Found 2026-12-05 by the same round: Betting pool's summary line
says "4 questions" while its sentence says three questions and a ticket, and the sentence names one call twice ("who wins
immunity and is an idol found" in two places). describeSpec (src/lib/game/game-spec/describe.js): the short line's count and
the sentence's want one source, and a ticket's calls named once.

**326. A call that opens late, in Start a game and the sheet.** The engine has `opens: { last }` (2026-12-02: a one-time call that
locks at the finale opens only for the season's last episodes; the couch's Outlast asks "Who wins?" once you've seen the episode
before the finale). Start a game and Game settings don't offer it yet: a finale call there should default to it (the user's
reason: earlier, the answer is a guess; by the finale it's nearly known). The answers sheet heads a season call with the week
("Episode 13 · private until it locks") rather than "Finale pick". The row's "opens once you've seen Episode N" line shows only
where a sheet lists a call that isn't open yet. One Impeccable pass at 390. [S · wizard]

**142. Gallery bases in each show's own words.** Build each base's plain line from the show's rulebook (its moments, its groups,
its way out), not a noun swap of Survivor's. Check on Below Deck 13, The Traitors and a sport. Done when no base on a
non-Survivor show mentions tribes, Tribal or castaways. [M · wizard]

**143. Start a game and title card polish.** The Start bar stays one line when someone's behind (the lock's name and the fix,
with the cost a tap away). The step line truncates on long sports names. The show bar's faint backdrop title doesn't run under
Home. The bold pass's six craft issues still open (wizard-r2b-critique.md) are fixed, and its three unshot situations (MLB, a
slate week, a behind starter) are shot. On the title card: Start's toast stays off the title, the setup sentence stays until the
first result, and the week block's seven type sizes come onto DESIGN.md's ramp. One Impeccable pass, checked at 390. [M · wizard]

**144. Made-for games: what's left.** Check each hook against its spec at make time (lives, length, what scores), and drop or
rewrite one that disagrees. Make a season's library by itself after its setup research (one queued desk run), not only from the
desk's button. Then a sport's season. Done when a newly set-up season has a library without a tap. [M · wizard]

**401. A sport's Describe, when it gets a screen: the same way back after a dropped connection.** `/api/sports/game-words`
(team-words.ts) has no screen yet. When one reads it, give it what the season route got on 2026-12-05: the `ask` id from the
client (ai-jobs.ts runJob makes one), openAsk keeping the ask under it, and a GET by that id (game-words.ts askState), so a phone
that slept through the wait still gets its game; check with scripts/dev-test/check-describe-wait.js's steps. [S · wizard]

### Games and Start a game's first card: what's left (2026-12-23, branch `games-page`; 710 to 722)

- **710** Older checks of Start a game walk the gallery by a note on the phone (`gys_start=gallery`, set by `scripts/dev-test/browser.js` unless `front: true` or START_FRONT=1). Port the ones worth
  keeping to the first card, then drop the note and flags.ts `plainStart`.
- **711** A sport's Start a game has its first card since the dial (start-range/sport-range.tsx, 2026-12-23): no replays on it still (a week of games would need its own what-if), and its made moment is the toast; Send it is on its game's page.
- **712** Four words on a sport's older setup screens: "Before each of their games", "Your season" beside "Game 1", "Who wins" said twice on a matchup's, and a saved game's name cut.
- **713** "The show's calls" (two calls an episode) never says on the card what the calls are about: its questions are made when the episode airs. Say who writes them.
- **714** A friend's animal differs between two phones for a day: each phone deals one animal each among its own couches' people (faces.ts distinctFaces), so somebody in one couch sees another set. Seen on the arrivals
  line; the way out is to keep the animal on the account once it's been dealt.
- **715** The points under each face are the show's scoring's, and stay so after somebody changes what a moment's worth (the card says whose they are). A data lover would want them to follow.
- **716** The show's Games tab for a couch with nothing on it still offers "Weekly Lineup" in a white button (tonight's older empty card): use the first card there.
- **717** The moods are the last thing on Games. A cold reader wanted them first; they're below so the page opens on a game playing. Look at how often they're tapped before moving them.
- **718** Tried on a machine the live one's size (2026-12-23; HOSTING.md, "Games played back for the wall"): it holds. Left: look at `scripts/server/status.sh` the first evening it's live, for what a container can't
  show (the real core's burst), and at `journalctl -u gys-app | grep what-ifs` for any kind that says it stopped.
- **719** Somebody who joins from further back can't pick until they've caught up. If it happens much: let the seat start where they are and play the earlier episodes against the results in.
- **780** A kind on the dial with a budget or bids (Salary cap, Auction draft, Buy and sell) has no first pick on its card: Start it, then the picks on its page. Give the card a budget that counts down as faces are tapped.
- **781** Head to head with an odd number of you: the dial doesn't say who sits out a week, nor who you'd face first. Say both where it's turned on.
- **782** A sport's kinds that need a team's games (a draft, squares, a bank) open their older setup from the dial ("Set it up"), where a show's are set on it.
- **783** **A page for each family of games, in the Games hub (tabled by the user, 2026-12-23: "until we have proper bandwidth").** "we can have a landing page that is kinda like this homepage for each gametype family, so it highlights what's possible ... Probably belong in our Games hub." Fantasy league, survival pool, betting your points, pick'em and the rest, each played on a show you watch, its switches flipping in front of you (lives, pick two, a captain, one man and one woman) and its true count beside them (scripts/count-games.js), ending on Start it with what you left switched on. Build it from the front page's ways to play (src/front2) and the dial's block (src/new/couch/start-range), once both have settled; familiar games first, never bingo. [L · design first]
- **791** (S) "Same again?" after a room's game: today the letters are done and the host starts another. Drawn in the guests lab (`again`).
- **792** (S) Cloudflare's own check for a person before a room can be opened (PLAN-guests.md, "Use up the day"): it needs a script of theirs on /play, so the page's rule would have to let one more address in.
- **794** (S) "Match your TV" set by the game clock on your television (clock.ts momentAtClock has the sum): kinder than tens of seconds, wrong when the clock's stopped. It asks once now, after a minute and a half, whether the phone's known first.
- **795** (S) On the field, a play whose words the log can't take apart ("Direct snap to ...", "reported in as eligible") is cut to fit in a room's column (src/play/room/night.tsx plainly): the play log itself shows it whole (src/lib/sports/football-log.ts).
- **796** (M, waiting on you) **The long quiet in a game: 33 minutes in the middle one of 25, round halftime in most and in the 4th quarter in the rest** (guests-shape.md, "Is it a good game?"). Three ways, drawn: a trivia question at each break nothing's asked at, for the crown and no points (33 to 20 minutes; the 4th quarter's 26 to 14); the lobby again at halftime (with the breaks, 17; by itself hardly any, 31); one last question at the two-minute warning. Recommended: the breaks and halftime. Twelve questions a game stays as it is. **Half-time's is built** (the user, 2026-12-24: "Yes trivia halftime"; branch `halftime`, [halftime-trivia.md](design-round/halftime-trivia.md)). What's left: the breaks, and the 4th quarter's quiet.
- **797** (S, waiting on you) The 4th quarter's questions counting double: whoever could still win at the last question goes from 5 of 14 to 11, and more nights are won in the 4th (44% to 53%). `night-numbers.js --late=2`.
- **798** (S) A couch's questions leave out who and what: "Do they get to 10 by the end of the 1st quarter?". At /play they say it since 2026-12-23 ("Do the two teams get to 10 points", src/play/game.tsx viewFor); a couch's still come from src/lib/sports/call-view.ts viewOf. The same words there, once the user's seen a room's.
- **799** (S) For whoever loves the numbers, still not there: both prices while a bet can be changed, where a chance comes from, what the next question could do to the table, and a graph of everybody's places. And the lobby's crown stays on somebody who's 12th all night: it could go to whoever leads.

### Somebody's here: what's left (2026-12-23, branch `arrivals`; 810 to 814)

- **810** An iPhone may buzz each time an arrival's alert grows (Safari has no quiet replacement). If a busy Wednesday is too much, hold the first one for half a minute too (`src/lib/server/visits.ts` gather).
- **811** Somebody's marks keep only the latest, so an evening of catching up says one episode in What they've been doing. Keep each as a step ("seen:<season>:<n>") where the mark is written, if it's missed.
- **812** Keepers and a sport's injured spot are saved without a `seatMove` (change-log.ts forPlayerChange's last argument), so the timeline shows the game's page and not that a pick was saved. Give those writes one.

### A game's settings, seen: what's left (2026-12-25, branches `game-settings`, `game-new` and `game-safe`; docs/design-round/game-board-shape.md; 1040 to 1044)

- **1040** Shutting an episode by hand fills in whoever forgot to pick somebody new, as its airtime does. Its Undo opens it again and leaves them filled in: theirs to change till it airs, but they'd had nobody asked for. Undo could let go of what the shutting filled in (`league-changes.ts` episodeLock; the picks are
  `via: 'auto'`). [XS]
- **1044** A game at everybody's own pace takes nothing new once it's on: no captain, no double episode, no question. There's no one "next" to count from: each of you is on an episode of your own, and somebody's behind has been played by somebody else. It'd need each change to have an episode it counts from, for everybody
  (`since`, as a question has), and that to be after the furthest anybody's got. [M · the user's, whether anybody wants it]
- **1042** A game in stages, and each of its stages, stays as it was picked till it starts: its settings draw it and open nothing but who can join and when it's due (`game-board.ts` gameBoard's `fresh`). What could be put to another stage, or taken out, would be the same taps on `stages[].game`, once somebody wants it. [M]
- **1043** A question in your own words, on a game's block, is a yes or no settled by a moment the show has. The engine takes a choice, a person or a number too, and the couch's own word; nothing on the block asks for them (`sheets.tsx` OwnWords). [S · a drawing for which it is]
- **1041** Nobody but whoever opens Recent changes is told that a game's rules changed. New points are told to everybody, since every episode's counted again; a captain put in partway says so only in the next lineup ("No captain yet"). Whether the couch should hear of it, and in what words, is the user's to say. [XS once said]

### Checks left behind by the screens (2026-12-24, after the old design came out; 905 to 907)

- **905** `check-new-show.js` fails five steps, the same on 5.6 as on the branch after it, so none came with that branch. It expects: a lineup's button on a move row (`[data-move^="lineup-"]`), so "Tonight and your moves" stops there; "N of 4 lineups set · N of 4 picks made" on the next episode's page; one `[data-foot-games]` and somebody's exit when Ep 4's box on the strip is tapped; a Rules button on a game's table on the Games tab; and "N of 4" (`[data-progress]`) on Home's Up next. For each: read where the app says it now and look there, or drop the step if it's gone. [S · checks]
- **906** `check-own-pace-start.js` passes its rules and today's Start a game (48), then stops: Manage this game, opened from Backstage's settings on the game at its own pace, doesn't show the line "How moves lock" the check waits for (`[data-setting-line="pace"]`). Look at what's on the page there, then the last steps (a made-for game with teams of its own), which nobody has run since the gallery changed. [S · checks]
- **986** Checks behind the app, found on 2026-12-25 while everything that walks Home was run on a build and on a development server; none of it came with `old-home-out`. `check-new-settings.js`: a name as short as
  you like, its capitals kept (since 4fdcbb642), eleven steps, and the order of your page's rows. `check-every-screen.js`: your lineup from the Games tab (`[data-your-move="lineup"]`), a Reveal button on Tonight, a
  quiet toast, and "Nothing on" on the old landing at 1.4 to 1. `check-busy-buttons.js`: a side bet isn't in a sheet any more, seven steps. `check-new-couches.js`: joining a game from an invite, from its first choices
  on (`[data-join-starts]`). `check-gone-behind.js`: the couch's calls, two steps of the holder's part. `check-sports-couch.js`: the Eagles' season by the calendar, four steps, and a league's page from This week on.
  `check-bingo-bank.js`: Episode 5's row on Tonight (`[data-bingo-row]`). `check-spans.js`: `[data-gallery-title]`, which only describing a game has now. `check-new-start-game.js`: a season made a game wants its cast
  first. (`check-new-watching.js` gets to its end again since `own-pace-start`.) `check-getting-ready.js`: "legs" where the app says episodes. `check-flashes.js --only=load-settings`: "…" and "Your couch" as Settings lands.
  The four on own pace, each the same on release-522 with and without `own-pace-start`: `check-own-pace.js`, "All set for Ep 5" on Tonight's strip, then it waits for a team's plate where the Games tab has a card (`[data-pace-team-plate]`); `check-own-pace-start.js`,
  Game settings' own words for a pace (906 too); `check-own-pace-live.js`, a late lineup in Home's list and in the reminder (is it owed, now the bench fills one nobody set?) and a toast; `check-own-pace-lock-in.js`, the live card's rows. [M · checks]
- **907** `check-arrivals.js` hasn't been run since the arrivals alert (5.1) and taking the old design out (5.6) were joined, and both changed the same files. It needs a development server for about five minutes, with 3 GB free: `visits.ts` ignores its settings in anything built. [XS · checks]

### Seen while every kind of game was opened at its own pace (2026-12-25; 1026 to 1029)

- **1026** A hat made shared (Make it shared, on Out of a hat) at your own pace asks you to pick your team, and gives you who you picked: nothing was drawn, so `DrawLogic.dealsLate` says nobody's dealt (`GhostLogic.pickTeam`). Deal it: one button, "Draw your team", and
  `teamAt` reads the hat for any seat of a hat's game. [S · engine]
- **1027** Somebody who joins a game with a team picks it as they join, and their first lineup is still theirs to set (`couch-joins.ts`), where a team picked with the game or on its page starts its first ones (`first-move.ts` `firstOnesStart`). The page says "Set your lineup"
  first, so nothing's lost; one rule would be kinder. [XS]
- **1028** Trivia on a season that's over has only what was written while it aired, so it isn't offered on one with none (`trivia-key.ts` `triviaWritten`). Writing a finished season's rounds, one an episode, would open it to every show in the library: one ask an episode, nothing live
  about it. [M · research, an idea]
- **1029** On a season that's over, calls stay open till you've seen the episode, where every other move closes as you start it (`calls.ts` `pacedOpen`; on a season still airing they close with the rest, `lateOn`). In The show's calls somebody could change one half way through.
  Close them as the episode's started, for whoever plays a game at their own pace on it, with the rows saying "until you start watching"? [S · calls]

### Start a game, built the way it was drawn: what's left (2026-12-26, branch `start-wall`; 1060 to 1065)
- **1060.** The covers at their two larger sizes (the head of a kind's page, the wide one): about a dozen of the hundred looked at, the rest not. `node scripts/dev-test/wall-shots.js --only=covers-wide-0,covers-wide-24,covers-wide-48,covers-head-0,covers-head-24,covers-head-48,covers-sport-wide,covers-sport-head-0,covers-sport-head-24` draws them with no server. [S · look]
- **1061.** About twenty-five dev checks were moved to the new Start a game and not run since (each opens it through `scripts/dev-test/start-page.js`): check-describe-wait, check-coming-season, check-look-couch, own-pace-first, the end-to-end driver (e2e-create.js, which puts the game between the cover and Start it through the page's own readout) among them. Run each as it's next needed. [M · checks]
- **1062.** The watch along's picker has its part and nobody using it: `src/new/start/night-kinds.tsx` (`on` from `useOn`, a tap hands back a game for `useStart`). Not looked at on a screen: `wall-shots.js --only=picker,picker-traitors`. Shows only. [S · with the room's picker]
- **1063.** A real game's own kinds (Who wins, touchdowns, a player's yards) wait on that game's own read before they can start: Start it says "One moment", and would go on saying so if the read never came. [S · polish]
- **1065.** A draft from one team of a real game, with more people than that team has players for (twelve of you at three each on a hockey team): the page counts both teams' players, so Start it is offered and the server says no, in words. Count the one team's on the page (`shortOf`, `src/new/start/setting.ts`). Baseball's stand-in roster shows it (`check-match-start.js --sports=mlb`). [S · polish]
- **1064.** Start a game on a phone hasn't been timed on production (the wall draws up to 38 covers). [S · speed]

### Seen while the row of posters was made to browse (2026-12-24; 894 to 896)

- **894** The Updating line (`.nd-updating::after`, `new.css`) goes on animating while it's hidden: the only thing on Home still styled again as a thumb moves the row. Let it run only while it's shown. [XS · speed]
- **895** The first look at a couch just made opened Home on the show to watch, not the one with a move due (seen once on 5.8 and once after it; right on every later look). Find what it hadn't read yet. [S · Home]
- **896** The row of posters on a real iPhone: it follows a change of show at the browser's own pace (86 px in 0.12 s, 347 in 0.28 in Chrome). If it feels sudden there, the row's own glide is the way; the browser's can't be given a length. [XS · look]

### Found while a league's Scores switch was put right (2026-12-24; 909 to 911)

- **909** `guard.ts` MEMBER_IMMEDIATE_SQL: the mark Home reads a sport's moves at goes by the shows' "straight away" switch, not the sports one. Every account has the two the same way round today, so nobody is touched. Read the sports switch for a sport. [XS · server]
- **910** The watch along's Stats tab shows both teams' season averages before kickoff to somebody who holds scores, where the matchup's own page holds the same numbers. Hold them there too. [S · spoilers]
- **911** The options sheet of a season with one game can't say that its team's season has a Scores switch of its own. [XS · words]

### Found while the redrawn pages and a league's Games tab were joined (2026-12-24; 920 to 947, 943 on `matchup-519`; 912 to 919 are the coming-back lane's)

- **920** Ten people picking on one game in the same second wait on each other for good, and with them everything else that needs the database: `sports/calls.ts`, `asks.ts` and `own.ts` each hold a connection while they wait their turn and then ask for a second one, and there are ten in all. Nobody's near ten today. The week's picks had the same and wait outside now (`sports/week-picks.ts`): do the same for the three, and look at every other `pg_advisory_lock` that asks the pool for more inside it. Before any room or public game with many people. [S · server]
- **921** New Blood has four people out twice, once in the wrong episode. Right: two in Episode 2 and two in Episode 4 (names in the library's notes, never here). A desk correction, or its library file. [XS · data]
- **922** What a league's Games tab still wants: an off-season that's more than one line over an empty page; the big days by name (Christmas, the Super Bowl, a series between two teams); a watch along with a game on it as a card in the three places the design gives it. With 899 and 900. [S · design]
- ~~**923**~~ **done** with 742 (what a show library import puts out, and the sports part of Home after a restart; branch `quiet-cards`).
- **924** The terms page is a stand-in that says so (`src/app/(new)/terms/page.tsx`). It wants real words before anybody pays or plays from outside the couch, with the small print's (who we aren't, whose pictures they are). [S · words, waits on the user]
- **925** Somebody with a week's Pick'em and a one-game pick on the same matchup sees one or the other on its Schedule card by chance: `myGames` in `src/lib/server/sports/mine.ts` reads with no ORDER BY. The week's sheet should win. [XS · server]
- **926** A team's logo that's still on its way leaves nothing in its place on a league's Games tab: a week's games and you-and-a-friend show a tick on an empty square, and a wrong pick (greyed, no tick) looks like no pick at all. The team's letters on its color until the picture's there, as TeamMark has elsewhere. [XS · look]
- **927** Whoever runs a game at its own pace is asked for the results of the episode they're about to watch: "Fill in Episode 7's results, before you watch" stood first on a newcomer's Home, on a season with none in (`action-items.js`: `paceReach` is one past the furthest mark, for the reveal to have something to open). Where nobody but a person can bring them, ask once they've watched: they know what happened then, and nothing's spoiled. Look at the reveal with none in yet. [S · game]
- **928** With nothing kept on the phone and no signal, Home says "Loading your couch…" for as long as it lasts, and never that there's no signal. It comes back by itself a few seconds after. [XS · words]
- **929** Somebody new who comes by a link waits about 4.8 s here (nearer 10 on a busy PC) between "That's me" and the picks: an account made, the game joined, the page read, one after the other. Time each, and draw the picks while the account's still being made. [S · speed]
- **930** A pool somebody plays alone ends on a nearly bare page: no field to be placed in, and nothing that says how they did against what was likely. It wants an end of its own. [S · design]
- ~~**931**~~ **done** (2026-12-24, branch `whos-won-build`): one rule for what a win is, in one place (`src/lib/game/whos-won.ts`). A season's one-week games are a row of their own, in nobody's wins; somebody who's left keeps theirs, by name; and every number of games won in the app is counted by it ([whos-won.md](design-round/whos-won.md)).
- **932** A game at its own pace tells everybody in it how far each person has watched, somebody who hides that in Settings (Who sees what) included. Say so where it's hidden, or hold it there too: the end of [PLAN-ways-in.md](PLAN-ways-in.md) on branch `ways-in`. [S · privacy]
- **933** Tonight's Stats were seen twice as empty grey boxes in pictures at 412 px. Find what they were waiting on, and draw nothing till there's something. [XS · look]
- **934** `tests/cards.test.js` ("0480's way back") fails now and then when another run is on the same database. Give it a season of its own. [XS · tests]
- ~~**935**~~ **built** (2026-12-24, branch `told-from`, on release 5.20's code; not released). A rule the show springs halfway is told from its episode: a season's file says it in `season.rules.later`
  ([IMPORT-A-SHOW.md](IMPORT-A-SHOW.md)), and the desk's "The show changed" is the same thing. Nobody further back can tell there's anything to come, in a page or an answer; the reveal of its episode says what
  changed and what it means for each of your games. No migration. `formats/told.js` (what the rules were before each change, kept in the compiled rules), `known-rules.ts` (a rulebook as somebody may know it),
  `check-told-from.js` (every GET route, with and without). Left as it is: somebody whose results show straight away is told everything at once, as with results; a question somebody further on writes into a
  game by hand is theirs to word; a moment the couch votes on is asked only of those who've got there.
- ~~**936**~~ **done** (release 5.17). Football Squares' set-up card, for tonight's one game, says "When you play: Your own pace, each of you plays as you watch" and "Lineups lock: As each part starts". A sport's game is always live and squares has no lineup. Look at every sport's own games' set-up cards for the same two lines. [XS · words]
- ~~**937**~~ **done** (release 5.17). Home's "Tomorrow", for somebody here only for football, listed none of the next day's three NFL games (seen on December 24, on a made-up couch). [S · Home]
- **938** `check-new-show.js` has fallen behind the app: five of its lines fail on what's live (your moves' rows, the next episode's page, a box on the episode strip, a game's Rules button, Up next). [S · checks]
- **939** `check-every-screen.js` brings up its "toast-quiet" screen by tapping a face, which opens that person now: tap as `check-phone-widths.js` does. [XS · checks]
- **940** The first opening of a league's Schedule and Games after a restart took 6 s on the live server (December 24, 3:53 PM: /api/sports/calls, laps and screen, all behind a season's stats asked of ESPN, `readyLeague` stats=2702). Make it in the quiet, or don't wait for it. [S · speed]
- **941** A sport's Start a game asks "When you play: Your own pace", which only keeps the result from you till you've watched, as each person's own Scores switch does already. The user (December 24): "shouldn't they always be live? At least with sports right?" See whether it can go from every sport's set-up: always live, picks lock at the start, scores kept by each person's switch. [S · game, waits on a look at what it still does]
- **942** Somebody new who puts a whole old season on their list waits 4 to 5 s for Home's first two reads after it (seen here on a busy PC, December 24; quick after that): the season's episodes are read for the first time with them waiting. Make its card as the season's added. [S · speed]
- **944** On a phone 412 by 760 (Android with its address bar), Home on a team has the two logos as two small chips by the title and about 160 px of nothing under them; at 412 by 890 they're the picture. Half of each logo would fit there. [S · look]
- **945** Hell's Kitchen's and Below Deck's cast pictures are cut at the waist, so the small ones on a show's Games tab (24 to 34 px) show a coat and not a face: they can be counted, not told apart. Bring the face up by the picture's own shape (or by where the face is, found once as it's kept), never by a show's name. [S · look]
- **946** Three checks of Add a show are behind the app: `check-new-way-in.js` waits for Next where first run asks how far you are (since 4.3), `check-new-watching.js` looks for Home's old "The couch is watching" and never reaches its Add a show part, and `check-getting-ready.js` stops where a new show's faces come in (is it the check?). For whoever next touches Add a show. [S · checks]
- **947** The games launcher shows each game as "the real card" a show's Games tab drew till release 5.19; the tab has no such card now. Redraw it in the tab's own look, the game's name over everybody's faces, on the reader's own show, and take the old card's opened half out (about 1,200 lines). [M · look; with the tab's pieces 3 to 5 or after]

### Texans at Eagles, watched by real phones (2026-12-24, 8 to 11:30 PM; 950 to 959, 963, 964)

Three runs at once on the real game: a party of five and four strangers against the bots, eight phones in on invites as they were live, and the new
"just this game". Most of what they showed was mended the same night (the commits say what and why). What's left:

- **950** Two chances for one game: the week's list had the Eagles at 67%, the matchup at 70%. Both come from the line (`game-line.ts`), but the list keeps the one it last read (6 points) and the matchup asks afresh (7). One reading for both. [S · sports]
- **953** A question about a player slides out before his picture has come (a dark round for half a second). Ask for it as the break begins. [XS · watch along, the party]
- **954** A break where nothing's near even still asks nothing: three that night, where only "How does the Eagles' next drive end?" was left, which is offered under Make a game and never asked by itself. It has four answers, and the party's row takes two (`midgame/parts.tsx` Pair). [S · look, then calls]
- **955** The app closes itself (the user, 2026-12-24: "PWA have a stubborn habit of managing itself and closing on its own, is there anyway to solve this?"). A web app can't ask a phone to keep it, so closing shouldn't matter. **Built 12-25** on `closed-app`, in three parts (`src/lib/resume-page.ts`, `src/new/last-page.tsx`, `src/new/in-hand.ts`, `src/new/sports/kept-game.ts`): (1) from its icon the app opens on the game or the episode you were watching for as long as it's likely on for you, on your own clock too, where any other page has 20 minutes; its x and the phone's back go Home, nobody's taken back to what they closed, and a push that's tapped wins. (2) What was in your hands is there: half a line typed, Score it's words, the look or the sheet that was open, how far back you'd read; and how far down any page the icon goes back to. (3) A game's drawn from the last answer the phone had of it before anything's asked for, at your own moment of it, never past it. Checks: `tests/resume-page.test.js`, `scripts/dev-test/check-watch-reopened.js`. Left: a real phone's try; whatever a phone does of its own accord (956).
- **956** **An Android app: our own, with the site inside it** (the user, December 28, 2026, asking what it would take: "better notifications all around, the app not dying in the background, widgets, and more", then "I'd want offline capabilities", then "a popup view, like android picture in picture"). Talked through that night; not started. [XL · the user's yes]
  - **Out:** React Native (555 screen files drawn again, and every change made twice after). **Out:** a Trusted Web Activity, the wrapper that opens the site in Chrome: least work, but the page belongs to Chrome, so nothing of ours can keep it alive.
  - **So:** an app of ours whose window holds the live site (a WebView): site changes reach it by themselves. A foreground service while somebody's watching keeps it (a "Watching" card); its own notifications, a channel a kind, answer buttons, ones that go when they're old or wait for that person's clock; a widget; picture in picture for the feed (Google says it's for video, so the Play Store may object: a chat bubble is the fallback); later the TV heard with the phone locked (BACKLOG 32). Google's page won't sign anybody in inside another app: the phone's own account picker, which Better Auth takes as an `idToken`. Web push doesn't reach it: Firebase, free, the user's to make.
  - **Groundwork first, all of it the site's own:** (1) opening with no signal: **live since 5.56, December 28, 2026** ([RELEASE-OFFLINE.md](RELEASE-OFFLINE.md)); (2) a small view of the watch along (the feed, the clock, one question) for the popup, split screen, the lock screen's card and the widget; (3) a pass over the notifications. Then an episode to take along: guesses, other people's picks, the comments and the score worked out on the phone.
  - **Sharing:** an APK by hand is free up to 50 phones; the Play Store is $25 once, and a new personal account needs 12 testers for 14 days; its review looks harder at posters, logos and betting points than the web does. A real Terms page before it.
- **957** The first Home after a quiet hour is slow: 10:47 PM on 2026-12-24, a phone, 2.3 s to the first of it and 5.7 s to the last (`/api/screen`). The log: `mine` games=1097 ms, `home` games=1267, `hub` games=1320, all at once, so the couch's games are read three times over for one page, on a processor three times slower than ours; signing in is 414 to 453 ms of it. Read them once a request. The standard is well under 2 s. [S] (2026-12-25, `old-home-out`: the couch's read no longer puts the older Home's list of news together. The couch's games are still read by all three: each is an ask of its own, and one ask already reads them once.)
- **958** A real redesign of replacing somebody who's out and of a game's settings (the user, 2026-12-24, 10:55 PM: "confusing, possibly overcomplicated... easily understood by Grandma but data lover has the levers they might want"). Branch `levers`; pictures first. [L · design round]
- **959** A week's pick tapped with no signal isn't kept: it says it didn't go through and it's gone (seen on 5.20, 2026-12-24). It belongs with lost signal (725, picks outside a watch along) and isn't a mend: put through the queue
  (`src/new/outbox.ts`; the route takes the same pick twice without harm), two things are new. The route answers yes with some picks refused (`refused`), which the queue would take for in, with nobody there to say it to; and one tapped before
  kickoff and sent after is refused today, where a call has five minutes. Never lost first, then whether it counts. [M · lost signal, after 5.20]
- **964** Somebody who comes back during an episode can't be said to go home by a call made after it: "Who's voted out?" offers who was in as the episode began (`castAt`, show-calls.ts), though the couch has scored them back by then. Somebody back
  from an earlier episode can. Which it should be is the returns' to say: the list grows only as your own clock passes the return. (`check-late-return.js` notes it.) [S · returns]
- **965** Trivia at half-time for somebody playing alone with the bots at /play. A party's room has it (branch `halftime`, 2026-12-24: [halftime-trivia.md](design-round/halftime-trivia.md)); alone, half-time is still 13 minutes with nothing to do. The question, the card and the crown are the room's (`src/play/room/half.ts`, `trivia.ts`), and the clock would be the phone's own; what's missing is how each bot answers one it can't have looked up, and what the crown's worth with nobody to show it to. [S · design first]

### Every watch along is a room: what's left (2026-12-25, branches `one-room-1` and `one-room-2`; 1000 to 1007)

The user's yes, December 25: [one-room-shape.md](design-round/one-room-shape.md). Its steps 1 and 2 are built (the couch's switch, Just me, and "watch along" in place of "room" at /play), and the first piece of 3 (a friend's four letters); step 4 is the main session's.

- **1000** Step 3, the letters on the couch's own watch along: the way in and the talk are built for a game (branch `one-room-2`, migration 0522; "3, the first piece, as built"). Next the questions with whoever came by the letters in them: `useMidgame` asks nobody without a couch, so it wants the pass as the talk has it (`src/new/pass.ts`), what they said wins
  on the way in as their first, and a count that isn't the couch's own. Then an episode, which has clocks of its own (`watch-together.ts`), and the couch off with the letters on (the office), which has nowhere to live yet. [L · read that first]
- **1005** Somebody on no couch has no Invite on a game: a watch along's talk belongs to a couch, and they've none for a friend to come in to. A couch of one, made as they tap it, would do. [S · decide]
- **1006** After it's over, whoever came by the letters is told so and that's all. It's the moment to offer them a watch along of their own. [S · look]
- **1007** The other way round, on an episode's watch along: who's here has the couch's switch at its foot, where a game's has a row to Who can come in. They're one when an episode has letters (1000). [XS]
- **1001** What you say and answer on a game that's just you is on that phone alone, and goes after three days (`src/new/sports/alone.ts`). Another phone of yours hasn't it, where an episode's is kept on our server, on no couch. A game's could be, with a lane of its own beside the league's room. An episode's switch is the other way about: it's this phone's, so a second screen open on the same episode is still the couch's till it's turned there. (A game's is kept with your account.) [S · if anybody misses it]
- **1002** Home's big button and a league's page have no Just me beside them. Watch from, the screen after them the first time in, has it, and so has the game's own page; by then Home's button has told the couch, and Just me takes that back. (Once it's chosen for a game, Home's button says so.) [XS · look first]
- **1050** done (2026-12-26, the user: "yes, raise it to ten"): one address can start ten parties in 24 hours, not three (`rooms/src/worker.ts` OPENS), and the page's words have no number in them (`src/play/app.tsx` WHY).
- **1048** From Where everyone is (2026-12-25, branch `where-everyone`): Tonight's own line on the couch still says "1 behind" and "2 ahead" of people (`tonight/header.tsx`), where the sheet behind it says what they've still to watch. S
- **1049** Somebody's sheet, opened from the couch's: a tap on their league goes there with the couch's sheet still up over it. Seen with page-here.js, on 5.22 as well (`check-where-everyone.js --only=sport`); look on a package first. S
- **1004** Seen on the way, on the party's lobby at 320, from before: "Waiting? Tap somebody's ani…" is cut, and Start it's arrow sits on its words once they take two lines (`src/play/room/lobby.tsx`). [XS · the party]
- **1021** Playing alone against the bots isn't kept: Your parties is the nights with people in them (`src/play/room/kept-night.ts`). Its last page could have the same line. [S · party]
- **1022** The couch line isn't in the party's lobby, where a draft has no points yet: what could be said there is who you've got (`src/play/room/couch-line.tsx`). [S · party]
- **1023** A game watched to its end in a party is still one the app holds the score of, for somebody who hides sports scores: the party never tells the app they've seen it. Nothing's spoiled; it asks once more than it need. [S · party]

### Who's won: what's left (2026-12-24, branch `whos-won-build`; 960 to 962)

- **960** For everything but Who's won, the couch's read has a sport's pick or stats game as never having started: its stored state has none of its finals, so `hub.games` keeps it among the games you're still in for good (the older Home's "28 games you're in"). `hub-standing.ts` finalStandingAt stands one up from its finals; the rest of the read could use it too. Look at what Home would then say of a pick that's over before it does. [S · server]
- **961** Somebody who's left a game goes by the name they played under in its standings now (`game-view.ts` tableOf). `disablePlayer` still renames the seat, so a draft's board, a lineup or a night's row may say "disabled_player_4821": look at each, and name them the same way. [S · look]
- **962** Somebody who's only in a game with a couch ("Just this game") has that game's result on its show's pages, and no record of their own: Your record is a couch's read, and with none their own page leaves the three numbers out, as it did before. [PLAN-ways-in.md](PLAN-ways-in.md) says a game leaves them "the game, their record". Every season's own read already has the games (`/archive?record=1`); what's missing is one across seasons, for whoever's on no couch. Goes with slice 2, Dad's Home. [S · server, look]

### What the readers' test found (2026-12-24; 891 to 893)

- **891** done (2026-12-24, branch `library-3`): somebody was at Tribal by a vote cast, a vote received, or a row that says what happened to them there; a row that says they were taken out of it is a no, and the wikis' "Immune" and "None" are not known. tests/show-sources.test.js, on that episode's own tables.
- **892** The question's list of trusted sites starts with the Survivor fan wiki, which refused all 41 tries from a Claude reader (TV Insider all 30): put what can be read first, and drop what can't for that reader. [XS · research]
- **893** The library's readings: one whole reading by Sonnet 5.6, then one round on its blanks only, each question asked once for the whole cast; a blank never overwrites an answer (`ask-only-gaps.js` on branch `compare-readers`). Whether the bot's own runs on the site gain from the same second round isn't tried. [S · library]

### A release nobody waits for (890)

- ~~**890** After a release every kept card is made again by whoever looks first~~ **done** (2026-12-24, branch `first-home`; on December 24, 12:41 AM, somebody's Home was given up on after 9 s). deploy.sh starts the new release beside the live one first, for two minutes at most, and it makes the cards and the recent
  people's first looks before it's live ([DEPLOY.md](DEPLOY.md), "What the release does", step 3; src/lib/server/ahead.ts). On this PC, both held to the server's size, the first Home asked for the moment the new release answered: **30.9 s without it, 7.2 with it**, 32 of 35 cards to make and none. Of those 7.2, Home's own work is 2.4:
  the rest is the new server loading its code for the first time, which nothing here touches. [Next, if it's still felt: it loads its own code before Caddy sends it anyone. S]

### A league's Games tab: found on the way (899 to 901; 2026-12-24, branch `league-games`; docs/design-round/league-games-spec.md, 9)

- **899** A football game picked twice, alone and on the week's sheet, counts twice in Your picks and on a friend's own page (`src/new/sports/results.tsx:126 to 137`). Help me choose's record (`src/lib/server/sports/pick-record.ts`) counts it once, but takes the two as equals and counts a quarter's "Who wins" as the game's: on the user's couch it says 7 of 12 and 10 of 19 where it's 9 of 15 and 10 of 18. Have both count as `src/lib/sports/couch-picks.ts` does: a game once, the week's sheet over a single, the whole game's winner alone. [S · with the table]
- **900** Joining one game on one matchup puts a team's whole season on your list of what you watch: the game is made on that team's season, and `couch-joins.ts:839` follows it (`follows.ts:19` followLeagueProgress; its row's `following` is on by default). That's the eighteen "shows" the user saw on a friend's list. Keep the mark and leave `following` off for a sport joined that way; settle what to do about the rows there already. [S · server; ask before touching anybody's list]
- **901** The scoring lab's still page can't be built since 5.7: `new.css` opens with an `@import` (`src/app/(new)/new.css:3`) that isn't found from `globals.css`'s folder, where `scripts/dev-test/scoring-lab-static.js` compiles the two together. `league-games-static.js` takes the line out; do the same. [S · a check]

### Talk as one conversation (2026-12-23, branch `talk-round`; 850 to 859)

The user picked C, one Chat for the couch ("Chat Ill take your rec"). **The build's order is [PLAN-talk.md](PLAN-talk.md); its slices are what's open.** The design: [design-round/talk/intent.md](design-round/talk/intent.md) (what's true, the hard questions, the columns, trying to spoil it), pfd.md, shape.md; the lab `/welcome/talk-lab`, or with no
server `scripts/dev-test/talk-lab-static.js`.

- **850** The build, in six slices. 1 to 3 are live (5.8 and 5.13). 4, the one Chat, has the user's yes and goes up in 5.21 (RELEASE-TALK-4.md); then 5, answering, and 6, the notes. [L]
- **857** "Show the score" on a held game you're watching as if live does nothing in its league's Chat (league-chat.tsx): the recording holds its talk whether the score's shown or not. Its tap should end the recording, as the watch along's Skip does. [S]
- **858** The night's ask moves the moment anybody writes (`room_versions`), so a phone's traffic says something was just said, never what. Only worth it if a couch of strangers ever uses it. [S]
- **859** (tonight.tsx NextEpisode) While an episode is on air, a night planned for an earlier one isn't on Tonight. (The rest of 859, buttons moving on the watch along's start and on Your clock as late reads came in, is fixed on `lost-signal`: the ways in stand at the phone's foot, check-start-still.js.) [S]
- **881** (not the talk's: nav.tsx, or Next's router) A link tapped in the first half second after a page is loaded whole goes nowhere. Seen on a show's Tonight, on the built package, two times in three: "Ep 11 in full" (`data-last-recap`) and the couch's card (`data-night-talk`), both to `/episodes?page=ep11`, tapped 0 to 0.8 s after the load event. The click's handled (no full page load), the
  next page is asked for (`_rsc`) and answered, and the address never changes; the same tap 3 s after the load always goes. When it fails the request's `_rsc` differs from when it works. A tab in the bar tapped as early goes. Look at what the show's page does to the history or the router as it settles (Next 16 and `replaceState`). [M]
- **853** (slice 6) A poll's push opens Tonight, which doesn't draw it; a poll is seen only in a folded row at the foot of Games (the structure audit's find). Goes with 850: a poll is a line with answers to tap. [S]
- **854** The ask on a planned watch along promises "a line in the couch chat" (up-next.tsx) and nothing writes one. [S]

### Start a game's held choices: the screen each one wants (2026-12-23; 750 to 754, and 800)

The engine plays each and nobody could press its next move, so no new game is offered one (`src/lib/game/start-gallery/no-screen.js`: take its line out, and its
`kept` or `noScreen` where it's defined, once its screen is there). A game that already has one plays on.

- **750** Your own question the couch settles: somewhere to say what happened once you've seen the episode, on the question's card (`POST /api/seasons/[id]/couch-words` works; the
  mid-episode calls' own way of saying it, calls.tsx, is the pattern). It brings back over/under and your own answers, and a sport's own question. (430 asked for it first.) [M]
- **751** Teams each of you picks: the teams with who's in each, a tap to join one until the first episode (`/api/leagues/[id]/player-teams` works). [M]
- **752** Rotating host: whose turn it is, and choosing the episode's moments before it closes (`/api/leagues/[id]/host` works); a move on Home while it's yours. [M]
- **753** Keepers: last season's team with who's back, choosing who to keep before the draft (`/api/leagues/[id]/keepers` works); Start a game also has to find the couch's last game. [M]
- **754** A new draft at a shake-up that waits for a yes: whoever runs it, or everyone's vote, asked where the change is told (`/api/leagues/[id]/stage-changes` works). [S]
- **800** Two to four of you sharing one team: the second person joining from the couch (the team's own row, or "Play it with Riley" as they join), never by a typed name. The engine, the marks and
  leaving all work; the way onto a team was the older design's invite by name, which went on December 23 (`POST /api/leagues/[id]/invites` with a `playerId`, and `/api/invites/[id]/accept`, still do it). [M]
- **801** Starting late in a game that's in stages (the show's next season's rules, a new draft at the merge): `/api/leagues/[id]/late-join` still says which stages you can start in and
  puts you in, and no screen asks it since December 23. So does starting from an episode in the middle: the couch's page offers the next one, or catching up from the game's first. No game on production is in stages yet (Dec 22). [S]

### The show library (2026-12-23, branch `show-library`; 770 to 779; [PLAN-show-library.md](PLAN-show-library.md))
- **771. A votes-twice episode and an exit nobody can explain.** Big Brother's double eviction: somebody who voted twice in one episode can't be written down. "Left, but how isn't
  known" can't be said by a reader, so those people have no exit at all. Both are in how an episode's answer is kept.
- **772. A crowd that leaves unnamed** (Beast Games 3: one night's exits, most of them named nowhere). A file can't say "and others we can't name", so the site would give too few and offer people
  who've gone. The season is held until it can: [PLAN-returns.md](PLAN-returns.md), its last part. (A cast of 196 itself is done, 2026-12-23: names wherever people are read or chosen, with a field to
  find one. Left: a game's page before its draft still lists all 196 under it, a row each.)
- **773. "Who was picked first" where one is picked.** A segment that picks one person (`picks: 1`) still asks who was picked first. Harmless in what scores; a question
  readers answer for nothing.
- **774. A finale one person decides** has no choice of its own in a rulebook's `finale` (The Bachelor): the nearest is written in, with a line in `leftOut`.
- **775. The Masked Singer's cast** is costumes: the cast question's `known` names are the panel, and its readers had to be told to leave them out.
- **776. A long season's import.** Big Brother 28 (36 episodes, 246 results) takes 19 s with the database beside it, against Hell's Kitchen's 8; not timed with it 16 ms away, where 384
  results take 99 s. Results are written one at a time by the code an
  answer from our bot goes through; writing an episode's together would cut most of it.
- **777. A coming season's picture** can be years old, with somebody in it who isn't: TMDB's first wide picture of the show. The library's files are chosen by hand
  (`library.js set --backdrop=`); a show somebody adds by themselves still takes the first. The daily art sweep (`fillShowArt`) may fill a blank one again: check that before relying on it.

- **778. Somebody who leaves and comes back: built, not released** (2026-12-24, branch `returns`; [PLAN-returns.md](PLAN-returns.md), "As built"). The user said yes to the plan's five
  answers (December 24, 5:38 PM); to go live December 25. After it's out: look again at the library's seasons held for it (The Circle 8, Love Island USA 8, Beast Games 3, All Stars 11), each with its comeback named in its rules.
- **912. The strip's box for an episode** on Tonight says who went and not who came back (`src/new/show/tonight/strip.tsx`): one small face a box, and the night's own page says it. Left as it was. [XS · screens]
- **913. A game already going when a season's first CameBack comes in from before this** has them back at its next sync, which moves its scores then. No season on the site has one; before one is put
  up with games on it, sync it and read what moved (`check-returns.js` covers the move itself). [XS · release]
- **914. One place a show** (`place` on the comeback twist). A show with two (a Redemption and a separate jury house) says the first. Wait for a show that needs it. [S · rulebook]
- **915. A crowd that leaves unnamed** (Beast Games 3): PLAN-returns.md, "Beside it". Not built. [M · research, results]
- **916. Somebody in as out twice from before the guard** is listed on the desk, a line each and an Inbox item an episode, and nothing moves by itself: whoever runs the desk takes the wrong one out. [XS · the desk]
- **779. A cast in the order they went out** says who went when. The library's are in order of name now where a season's begun (`library.js take cast`); the live site's own seasons,
  whose casts our bot found, haven't been looked at.
- **903. The Amazing Race 39 is 26 people where its rulebook has 13 teams of two.** What it needs is built and its file is made (2026-12-24). Left: putting it on the site, steps 5 to 7 of
  [PLAN-teams-of-two.md](PLAN-teams-of-two.md), on the user's word, with the library's second batch. [XS · cast]
- **904** done (2026-12-24, branch `library-next`): every question our bot asks says a season as people do ("season 5" for January's Traitors, 6 in the listings), and what it's filed by stays the listing's number.
  `scripts/dev-test/season-asked.js` builds all twelve on a copy. Has to be live before January 14, 2027.

### Sports

**547. "You" in white on every show screen, never the action yellow** (the redesign lane, 2026-12-19, session 5: Prime Time's check,
docs/design-round/prime-time-critique.md finding 1). Prime Time's "yours" is the white rule and ring; yellow is the one action. The
game page's standings and person tiles are done; about 150 `chyron-line` uses remain on show screens, some meaning you (show/board.tsx,
league-moments.tsx's ladder, game-page-parts.tsx, the standings grid's "You"), some meaning due (keep those). Screen
by screen with each show piece of the redesign map. [M · redesign]

**548. A show's own colour wherever it shows** (the redesign lane, 2026-12-19, session 5: docs/design-round/prime-time-inventory.md).
tune-in.tsx's useShowColour (sampled from the art, cached per season) is used by the bumper, Getting it ready and a game's page only.
One call each gives it to the show bar on every tab (a tag or a rule under the title), Episodes' up-next marker, the reveal's pips,
Home's show bands' aired ruler and the guide's art-less cards. With the show pieces. [S-M · redesign] Session 6 (2026-12-19) gave it to the show bar (Tonight's
tall bar as a field behind the name, every tab's bar from its leading edge with a rule at its foot) and the Up next card
(team-field.ts colourField); Episodes, the reveal, Home's bands and the guide remain.

**549. Tribe colours and the couch's team pictures where faces and marks show** (the redesign lane, 2026-12-19, session 5:
prime-time-inventory.md). Tribe edges: Tonight's picks (night.tsx PickFace), the strip's tiles (strip-night.ts face() needs `tribe`),
the Games tab's cast faces and Episodes' boot faces, as the lineup's `data-tribe-edge`. Team pictures: about 13 TeamMarks don't pass
`team={teamKeyOf(league, id)}` (gallery-bold/matchup.tsx, menu.tsx, sport-parts.tsx, league-games.tsx, results.tsx, live-strip.tsx,
live-view.tsx, play-log.tsx), and nothing in the app sets a couch picture (only scripts/couch-team-pictures.js): a POST/DELETE route over
setCouchPicture and a sheet on the team page. A team page's header gets its own mark and a teamField wash. [M · redesign]

**550. Chosen as a white fill, the rest** (the redesign lane, 2026-12-19, session 5). The `chosen` utility (globals.css: a lift with the
ink's top rule) replaced the white-filled chosen chips on the main screens; about 90 remain, most on the desk (and make-game.tsx,
call-card.tsx, live-view.tsx's chat filter). A pass per area; a tick or a checkbox that's filled to mean "on" stays. [S · redesign]

**551. ✅ Built 2026-12-19 (the redesign lane, session 7: docs/design-round/piece2b-projections.md). Projections where a pick is made, and one source for a game's chances** (the user, 2026-12-19: "Don't forget game projections
and current game stats. Not sure if that's in the upcoming plans"; the redesign lane, session 6 handed it on: **the next session's first
job**). Players' projections exist for the NFL (BACKLOG 472: lib/sports/projections.ts, server/sports/projections.ts, Sleeper's weekly
lines). Derive a team's projected score (its players' projections summed, or the line's total and spread: total/2 ± spread/2, said as
plain numbers, no betting words) and show it before kickoff on the matchup's head and the slate's rows; each More picks question's
projection beside it ("Projected 47" by "More than 44 points in all?"); each leader's projected yards on the Most-yards questions; live,
how each is tracking against it. One source for a game's chance to win: the slate says 41/59 from the line (slate-standings.ts
chanceFromLine), the matchup 40/60 from ESPN's predictor (the checks, piece2-pfd-eval.md 4). Live stats now lead a live game (done in
session 6). [M · redesign]

**552. ✅ Built 2026-12-19 (session 7: the couch reads a couch game seatless, answers.ts gameHere `watching`; Join and a pick that joins). The slate for someone on the couch who isn't playing** (the redesign lane, session 6). The answers read
(`/api/seasons/[id]/answers`) answers 404 for a couch member who isn't in the game, so the week's Pick'em page falls back to the show
game page, "Airs" and all: the map's plainly wrong 5 stands for them. Let a couch member read a couch game's questions with the picks
it shows as made (answers.ts gameQuestions, guard on the couch, not the seat), then SlatePage's not-in-it line ("You're not in this one",
who's playing) and Join this Pick'em (piece 3's join, the page's one yellow) while it takes players. Check as casey. [S-M · redesign]

**553. A team's season Pick'em and Pick a few in the slate's frame** (piece2-intent.md section 1; not built in session 6). A team's
season: Next (the game open to pick), Played (newest first), Later (folded) as slate rows, never the one-game card (game-page.tsx's
sportOne path). Pick a few: the fields open the game and the band is the pick ("Pick 3 players", SportPick), then your three with the
game's stat. [M · redesign]

**554. The slate's deeper levels and its unshot moments** (piece2-intent.md sections 2, 4, 6). A person's sheet from a face in the race
(their picks this week as marks, points by week), Everyone's picks (people by games), earlier weeks with ‹ ›, the week-over podium and
the season race beside this week's. Before the first lock (Fill the rest with favorites, the legend) and the week over aren't in the
world (redesign-map-world.js has one week, mid-week): a world variant with the week before its first kickoff and one after its last.
[M · redesign]

**555. The league schedule's stake line and the tab bar** (piece 2's checks, outside its build). your-games.tsx's "You're playing ·
Call it · More than 44 points? · Who scores more in..." runs off the edge, and its ✕ by a wrong pick reads as a close button (use the
fold's crossed team mark or a red cross with no box); the tab bar's current-tab marker is yellow and its "New" badge white (the One
Move and No White Blocks rules). [S · redesign]

**556. The spoiler shield's words for a newcomer** (piece 2b's cold read, 2026-12-19). "Held" in a game's bug and "Scores held · Show
scores" meant nothing to a casual reader ("mean nothing to me"). A word a newcomer reads without a sentence ("Score hidden"?), the same
across the slate, the matchup and Home; the shield's own round, outside the redesign's pieces. [S · redesign or the shield's lane]

**557. Projections, what's left after 551** (the redesign lane, session 7). The slate's rows carry no projected score (a row's insight is
the line said once: record · chance; the matchup has the room): the user's to overturn. NBA projections (Sleeper has them, one row a
game) for the most questions; MLB and NHL have no free player source (a total only, from the line). A team's own total (BACKLOG 545)
would take the projected score straight from the line. Home's scoreboard rows and the schedule cards show no projection yet. [S-M · redesign]

**590. The game-type plan's lane 6 (sports): what its first part left** (the sports lane, rfl-sports-l6, branch `redesign-sports`,
2026-12-20; numbered high so lane 1's new items and this merge as a union; docs/PLAN-game-types.md lane 6; the round
docs/design-round/l6-glance-spec.md, -first-view.md, -critique.md, -pfd-eval.md, -cold-read.md; frames .ui-atlas/stories/game-types-sports/).
Built in part 1: a sports game's glance words (lib/sports/game-glance.ts `sportGlance`, `matchupWords`; tests/sports-game-glance.test.js)
on the league's Games tab (a sport's Tonight), Home's Games sheet (logos, the move when due, a matchup's picks as one line) and Home's
sports rows (one-game picks folded a row a matchup; question games no longer left out); the watch along's kicker never "N playing";
`seats` on a sports result (CARDS_FORMAT 6). Left, in order: (a) **the bell and push** for a Pick'em and a Call it (the spec's table: picks
open, one pick left, "Results ready: Week 12 picks" while held, the result only with the shield off); (b) **Show in a held row's slot**
(asks first, as the matchup's Show the score); (c) **the Pick'em page while held**: Standings as who's in with "7 picked" each, no
"T1" and no zeros (the spec's verdict on the page); (d) the states the world doesn't reach: a week before its first lock, the week over
(won, tied, lost), archived; and casey's watcher line on Home (spec: "Jordan leads · 1 point ahead of Alex"); a world variant
(BACKLOG 554's ask too); (e) a live score in the results read, so a shown live Call it says "You're winning · Eagles up 4" off the
matchup (it says "under way" today); (f) the watch along frame (the shots script's tap into it is flaky); (g) S3 Season league
(head to head and lineups with stat lines and projections: BACKLOG 472's direction), its rule line cut mid-word on its page ("(1 QB, 2
WR, 2 RB, 1 TE, 1."); S4 categories and roto, S5 squares, S6 to S9; (h) the league's mark for a season league's row before its draft (it
keeps the stadium art); (i) the user's three choices in l6-glance-first-view.md (no place while anything's hidden, "hidden" as the glance
word ahead of BACKLOG 556, "up 4" without "points"). [L · sports lane]
**Part 2 (2026-12-20, e92b9ae9 on):** built the race graph (src/new/sports/race-chart.tsx, lib/sports/race.ts; l6-graph-shape.md) on the
Pick'em page and a sport's season page; (c) the Pick'em page while held (Standings says who's in, "7 picked" each); one name a game
(play-name.ts `sportsGameName` on Home's rows, the league's Games tab, the results read); the main session's picks on (i) ("hidden" on
the pages too, "game score hidden"); Home's sports rows with logos or the league's art; (h) in part (a season league before its draft
off Home's rows). Left, in order: **the type pass** (lane 1's roles in DESIGN.md, not on `redesign` yet: merge, then every sports
screen); (a) the bell and push; (b) Show in a held row's slot; (d) the states and a world variant, with the fixture's kickoffs at real
slots (1:00, 4:25, 8:20 PM: "next locks Tue 7:43 AM" today); (e); (f); **the season graph on a real render** (needs a season with
weeks played: S3's world; unit-tested only); **a week's place mid-week on glances** (the results read has no seats until the engine
scores the whole week, so Home says "0 of 2 right" where the page says 4th: count right picks over the viewer's shown finals for each
seat on the server); the show side's `YourSeason` draws yours in your colour, the race graph white (the main session's to raise); then
(g) S3 to S9. The check's leftovers (l6-graph-critique.md, -pfd-eval.md, -cold-read.md): one wording for a season league's state across
Home, the tab and the sheet ("Start the draft", "Live now", "NFL 2026"); the league card's "1 of 6 this week" against Home's count
("All your picks"?); the outlook line's reason ("Sam picked the same as you in every game left"); the finals folded whenever the
graph shows; the league tab's ✗ marks over "you 3rd" on two results rows; a tap hint, if the user wants one.
**Part 3 (2026-12-20, d2455ffe to the hand-off):** the season graph on a real render (E3's taped NFL season, head to head, Week 9: inside
the season card, Wins | Points); a week's place mid-week on the glances (results.ts counts right picks over settled finals); the main
session's notes (logos a step, swatches, "You", the opponent's lineup all week: lockedMatchup `open`, shows too). Left, in order:
**the type pass** (lane 1's roles not on `redesign` yet); (a) the bell and push (push-events.ts and the hourly sports job: one push
at a Call it's final, one at a week's last final; held lines by default, user_settings.hide_sports_scores and sports_shown decide);
(b); (d) with the fixture's clock (the tape run's restore shifts times by minutes: "Tue 11:02 PM"; a whole-day shift in
run-checkpoint would keep real slots); (e); (f); a points-only season's graph on a render (the tape run is head to head); **Hide
starters until the episode starts** as a control in the new Start a game and the game's Settings (only classic setup has it:
teams-draft-section.tsx); (g) S3 to S9. The check's leftovers (l6-p3-critique.md, -pfd-eval.md, -cold-read.md): the season grid's
"Dashed:" key with no dashed cell, a seat behind's week drawn as settled Ls and "Beat Fan" as final (game-page-parts.tsx SeasonGrid,
shared); a lit season line lighting its grid row; surnames under the 18 lineup faces; the outlook's reason for "can't finish 1st";
one status word for a season league (part 2's); the field's lines and swatches all one grey (a tile colour at 45%? the user's);
the W-L grid opening at Week 5 with no sign it scrolls. tests/game-week.test.js fails before this lane's change (jiti can't parse
moves-run-store.tsx: lane 1's).
**Part 4 (2026-12-20, 7f248ffe to the hand-off):** (a) the push and the bell's line at a Call it's final and a week's last final
(game-pushes.ts; scripts/dev-test/sports-push-check.js [--send]); (b) Show in a held row's slot; the main session's season notes (Points
and On bench, the stat line, the axis number) and the race graph's elbow leaders; one check and its batch. Left, in order: **the type
pass** (the merge of `redesign` was refused in the lane's permission mode: the main session said continue without it; the user's call,
notes.md says if it's allowed, else it waits for the main session's merge the other way; the before frames are shot at 1746edea); (a)'s rest: picks open and one pick left (check db/reminders.js first:
it may already remind a sports week's picks a day and two hours before), a week's push on a render (unit-tested only: the world's week
isn't over); the check's leftovers (l6-p4-critique.md, -pfd-eval.md, -cold-read.md): one form of Show everywhere (the Scores strip's
eye, the Results eye-off), one "Show all" when Home's block holds several, a neutral bell icon for a game's end (a trophy on "You were
wrong"), a way to hide a game again, the race labels' couch colours against grey lines (the cold read's first miss; part 2's choice);
(d) with real kickoff slots; (e) a live score in the results read ("under way" after Show today); "Hide starters until kickoff" (sports; "until the episode starts" for shows) as a
control in the new Start a game and Settings; (f); (g) S3 to S9.
**Part 5 (2026-12-20, b2be2439 to the hand-off):** one form of Show everywhere a score is held (scores.tsx ShowButton: the eye and "Show score" / "Show all N", asked first, a toast with Hide again; the Scores strip's eye its compact form); several held rows in a block share one head (glance-words.tsx HeldHead: "NFL · scores hidden · Show all 3"; Home's sports card, the Games sheet); a live matchup's head carries Show once; the Results list's held rows lose the eye-off mark; a flag in the bell for a sports game's end (sportsFinal); (a)'s rest: picks open, a pick left and a Call it due (pick-pushes.ts, from the hourly job; db/reminders.js never reminded a sports week's picks); (e) live scores in the glances ("You're winning · Eagles up 4", "5 picks · Eagles up 4"); Hide starters until kickoff / until the episode starts in Start a game's More rules and the game's Settings. Left, in order: **the type pass** (still waiting on the merge of `redesign`: the user's call); the check's leftovers (l6-p5-critique.md, -pfd-eval.md, -cold-read.md); (d) the world's other states with kickoffs at real slots (its times are now ± hours: "locks 4:48 AM"); a week's final push and a pick-left push on a render (the world's seats have every pick in: sports-push-check.js --picks --join=alex makes one Call it due); Settings' sports words ("Changes start with Episode 12", "a window every episode" on a Season league); (f); (g) S3 (head to head and lineups with stat lines and projections, BACKLOG 472; names under its lineup faces; its rule line cut mid-word), then S4 to S9.
**Part 6 (2026-12-20, 3de2b2ba to the hand-off):** S3's week as one table with surnames and numbers (PairStrip), projected totals
and the state line's projection, the matchup sheet's projected rows and stat lines (Projected | Actual and the tick once a week with
projections is played), its sublines in a sport's words; Settings' football words (the lock at kickoff, the bench line, the waivers
line, "Changes start with Week"); the main session's two notes (the bell's join name, "+1"); a live total's running points; the game's
sentence cut before an open bracket. Left, in order: **the type pass** (still waiting on the merge of `redesign`: the user's call); the
check's leftovers (l6-p6-critique.md, -pfd-eval.md, -cold-read.md): the sheet's Show in a held week, the bench's "season pts" (a lens
label; check a held viewer's bench counts only through their mark), a sticky "Projected" label, stat words in one vocabulary ("rec",
"INT"), names in condensed caps on the sheet, the sheet's whole frame (sports-types-shots.js scrolls the page, not the sheet), "Show Wk
9's results" saying what it shows, the Week 9 plate's "Beat Fan" beside Fan's held week, the frozen-at-kickoff projection (Sleeper's line
may move mid-game; today's read is the latest); the Actual lens, the tick, live dots and the hidden hatch on a render (the taped season's
projections move to the next week as one ends: a mid-week checkpoint or a world with a season league played); the opponent's kickoff in
the sheet (LineupMove.games is yours only); (d) the world's other states with kickoffs at real slots (its games are timed from now:
league-story-world.js `at`/`today`; a slot clock means a whole-day shift); a week's final push and a pick-left push on a render; a live
call's half and stat-leader standing (not in the glance's score); (f); then S4 to S9. tests/game-spec.test.js's "every league in the
local database" fails on the tape run's league (a settings field the spec doesn't know): before this part, not this lane's code.
**Part 7 (2026-12-20, 35afaf0d to the hand-off):** the part 6 check's leftovers (box-score stat words, a pair on the same
stats, a played week's real lines, caps names, the chevron, the sticky label, the bench by lens, the held sheet's Show, the yellow
Show, "Set Wk 9's lineup"); a week an opponent still plays at own pace as a lead ("Ahead of Fan · Not final"); the main session's four
notes; one check (31/40, 78/100, 29 misses) and its batch. Left, in order: **the type pass** (still waiting on the merge of
`redesign`: the user's call); **S3's live week** (the shape's l6-p6-s3-shape.md: points so far, "You lead by 13.2 · 5 of your 9 still
to play", live dots, Actual per player with his kickoff / live / final): the view has no lines for a week being played (the tape at
ep10-day: `early` null, castWeeks through Wk 9, `stats` last week's), so it starts with the data (each game's lines as it ends:
StatsLogic's early lines for a slate's week); the tick at a projection on Actual needs projections kept per week (frozen at kickoff;
today's read is the next week's only); the hidden-starters hatch on a render (turn it on in the tape's Settings); records that count
a week an opponent can still change (Tinkerer 8-1 on the sheet, Fan's page 1-7: the engine's table; the check's P1, part 7 made the
chip and the words a lead); the reason for a starter's 0 (bye, out); the Show's ask naming the lineup (it asks first; check its
words); the check's other leftovers (l6-p7-critique.md, -pfd-eval.md, -cold-read.md: a projection's weight, the bars' key, Yours is
white, a pair's chevron opening a compare that may draw a held week: verify); (d) the world's other states with kickoffs at real
slots: the app has no clock to set, so real slots need either a whole-day shift with a browser and server clock, or the world's
to-come games snapped to the next real slot and its finals to the last (the live one keeps its minutes); a week's final push and a
pick-left push on a render; (f); then S4 to S9.
**Part 8 (2026-12-20, 1362c43f to the hand-off):** S3's live week (the stamp's game states, the view's weekLive and weekBegun, the
block and the sheet counted as played, the held week under way with one Show), the Show's ask for several games, a bye on the
pair and the total; one check (29/40, 76/100, 22 misses) and its batch. Left, in order: **the type pass** (still waiting on the
merge of `redesign`); a projection frozen at kickoff (not in the data: keep a copy of each week's Sleeper read at its first kickoff,
a table and the hourly job, so a played week keeps its tick); a game kicked off after you showed the week reads held (guard.ts
shownBegun wants every begun game shown: Show again, or count a seat locked in for the week as shown for its later games, the main
session's call); the compare from a live pair has no this-week bar (castWeeks counts results only); the check's leftovers
(l6-p8-critique.md, -pfd-eval.md, -cold-read.md): the live starter's row below the first view, "Change your lineup" above the
pairs, the bars' white-for-yours-where-won, "Show all" not saying what it shows, a stat line's three parts not adding up to the
points (by design: the three that score most), no word for a week clinched; records that count a week an opponent can still change
(the engine's table: the main session's call); the hidden-starters hatch on a render (turn it on at ep10-moves) and a hidden
starter appearing at his own kickoff (lockedMatchup hides the whole side until the week's lock); (d) the world's other states with
kickoffs at real slots; a week's final push and a pick-left push on a render; (f); then S4 to S9.
**Part 9 (2026-12-20, c44f5731 to the hand-off):** the main session's two calls (a week's Show covers its games still to kick off:
"Show Wk 10"; each starter's points on the page's table, the projection before kickoff); clinched and "you need" in the live line;
who's on now at the sheet's top (a tap scrolls to his pair) with the lineup's door beside it; one bar colour a side; the compare
from a live pair with the week so far; secret starters shown at their own kickoff; a week's projections kept from its first
kickoff; the redesign world's football at real slots; one check (30/40, 77/100, 21 misses) and its batch. Left, in order: **the
type pass** (still waiting on the merge of `redesign`); a played week's tick (projections per week in the view: castProjections is
the next week's only; the kept copy now exists to read); records that count a week an opponent can still change (the engine's
table: the main session's call); the check's leftovers (l6-p9-critique.md, -pfd-eval.md, -cold-read.md): muted grey meaning three
things (a pair's lower, a projection, the sheet's live numbers drawn light), Fan's held page offering "Change your lineup" while
the sheet doesn't (own pace's move list against the clock's someOpen), the bench in Projected louder than the starters, crowded
rows (a number beside a points figure, "C. MCCAFF…"), a stat line's three parts not adding to the points (by design: the three
that score most), the season table's "of 126.6" against the head's "97.6 proj"; the tape's live points equal a game's final (its
stamp: a game being played has no box score on the tape); (d)'s rest on the redesign world (real slots built, unshot: before the
first lock, the week over won/tied/lost, archived, casey's watcher line); a week's final push and a pick-left push on a render;
(f); then S4 (categories and roto), S5 (squares), S6 to S9.
**Part 10 (2026-12-20, 268c735e to the hand-off):** part 9's leftovers (grey a settled pair's lower alone, projections in upright
plain figures, the jersey number under the name, a quieter bench, one lineup rule for page and sheet, the table's projection
without byes), the main session's eye-slash in a held row (and its Show named, "Show Broncos D/ST"), Your team's stat line by its
week, the race chart's swatch retired for both lanes (the face carries the link); one check (31/40, 80/100, 20 misses) and its
batch. Left, in order: **the type pass** (still waiting on the merge of `redesign`); a played week's tick (projections per week in
the view: a server read of sports_cache 'sleeper:frozen:nfl:<season>:<week>' for the week the sheet opens, and a field beside
`projected`; not small); records that count a week an opponent can still change (the main session's call); the check's leftovers
(l6-p10-critique.md, -pfd-eval.md, -cold-read.md): Your team's "39.2 of 11.7 proj" (season points over a week's projection), nine
red dots in a busy Sunday, the season table's "SET" while live and "of" under a record, "On now" mixing both sides, unexplained
"SET" / "Locked" / "Both set", the bars' key, a hidden opponent's rows without a chevron, fractional projected stats ("1.5 pass
TD"), the sheet's subtitles wrapping a word; the tape run's held Broncos D/ST after a week's Show (week-moment posts its later games
too: check why one game stays held); (d)'s rest on the redesign world (real slots built, unshot: redesign-map-world.js needs world
variants for before the first lock, the week over won/tied/lost, archived, and casey's watcher line); a week's final push and a
pick-left push on a render; (f); then S4 (categories and roto), S5 (squares), S6 to S9.
**Part 11 (2026-12-20, 28d4b24e to the hand-off):** (d) done: redesign-map-world.js --phase=before|over|tied|archived (pickem-week-world
at real kickoff slots), each shot at 390 with the pushes on a render; one deadline for picks left (your first unpicked game's lock),
your move first on the league's tab, a held week's plate, no Join on a finished week, the week's name once over and in the pushes, a
tie for 1st, a settled result row, Home's archived flag, joins soonest first; part 10's leftovers (no week projection under season
points or a record, no next column while that week is played, On now yours first); one check (28/40, 76/100, 22 misses) and its
batch. Left, in order: **the type pass** (still waiting on the merge); a played week's tick (part 10's note); records that count a
week an opponent can still change (the main session's call); the main session's calls: a finished sports game leaves Home's Games
sheet and casey's tab (the spec gave both a result row; the sheet's rule says a sport's leave when over), archiving takes a game's
picks out of "Your picks this season" (8 of 16 to 3 of 8: results.ts's rule); "Settling" for days on Eagles at Jets' 1st-half
question once final (the world's part.h1 never settles: check the settle step's read of the quarter lines); sam's held bell (four
"waiting" lines, no Show, one flag icon for right, wrong and held); "On now" by side unverified on a render (a moment with both
sides on); "Your move"'s lock cut at 390 ("Wed 1:0…"); a held finished week's "all 7 picks in"; part 10's carried (nine red dots,
"SET" / "Locked" / "Both set" unexplained, the bars' key, a hidden opponent's rows without a chevron, the sheet's subtitles
wrapping, the tape's held Broncos D/ST); (f); then S4 (categories and roto), S5 (squares), S6 to S9.
**Part 12 (2026-12-20, 89bdac26 to the hand-off):** the main session's two calls (a finished sports game keeps its row on Home's Games
sheet, its result or "results hidden", until archived: couch-joins.ts `played`; archiving keeps a game's picks in "Your picks this
season": results.ts flags `archived`, game-glance.ts listedAndRecord); "Pick 3 more" (moveWords) so a lock fits at 390; the held
standings' counts and "Who's in"; the bell's held line (an eye shut, "hidden", a matchup's folded); S4 on the page (categories-view.ts
on the game view, cards format 7; sports/categories.tsx: head to head's strip with a white rule over yours and Every category's
two-sided bars, roto's place in each category and everyone's table; Your team without points; roto without the grid of zeros;
scripts/dev-test/sports-cats-world.js, the explorer's runtime on the real routes); one check (27/40, 78/100, 29 misses) and its batch.
Left, in order: **the type pass** (still waiting on the merge); **S4's glance views** (Home's Games sheet row, the league's tab, the
bell, the reveal: the catalog's "Winning 5 of 9 against Riley", chip "5 of 9"; roto's "2nd · 41.5 roto points"; sportGlance has no
categories shape) and S4's other states (before the draft, the end, archived; a live week's categories: the engine scores a week once
its lines are in); the check's leftovers (l6-p12-critique.md, -pfd-eval.md, -cold-read.md): roto's head "17 pts" (shared head words:
"roto points"), the record's unit under You ("20–15–1" in categories; Ann's "21-15" drops its tie, the grid's record wraps), "Everyone
in this game · Their points each game" for a categories game, "First kickoff" for basketball and baseball, "G 4" beside the card's
"Game 4", a finished held game's "HIDDEN 8:20 PM" reading as a kickoff ("Final · hidden"), "Show all" against "Show scores", "You +3"
under the couch's faces on a held page, the Games sheet's other-week rows (Jets at Giants under Week 12; "5 picks" with four players),
a week's three bell items in one; the archived world fails to build at some clocks (sam's Call it refused: "That game has started")
so the tally fix is unit-tested, not shot; "Pick 3 more" unshot (the before phase); a part's question ("Who scores more in the 1st
half?") stays "Settling" on the redesign world because its fake finals carry no play log (a part is scored from plays; real ESPN finals
have them: a final kept without plays would stay "Settling" for good, worth a fallback to the period scores, an engine read: the long
checks then); (f); then S5 (squares), S6 to S9.
**Part 13 (2026-12-20, 4df9ff2a to the hand-off):** S4's glance views: Home's Games sheet row and sports row and the league's Games tab
say a categories game in categories ("2nd · beat Cy · took 8 of 9"; roto "3rd · 4 roto points behind Cy"; game-glance.ts catsWords,
results.ts catsOf, cards format 8); the page before anything's played; part 12's S4 leftovers (the plate's verdict alone, ties kept,
roto points, "First game", the others' middle, Everyone's row in stats); sports-cats-world.js links its show to its league (--link,
--shown, --events, --out); one check (28/40, 79/100, 22 misses) and its batch. Left, in order: **the type pass** (still waiting on the
merge); **the user's call**: a held glance against its page (roto Ann: row "Score hidden", page "1st of 3 · 23 roto points" through
her mark, "Reveal G 4"; recommended: the glance says the standing through the mark); **the bell's week result for a season-long sports
game** (S3 and S4: designed "Week 4 · Beat Cy · took 8 of 9", held "Week 4's result is ready"; needs a push at a week's last final in
the hourly job: game-pushes.ts tells only games of picks); S4's end and archived (the bench world's game reads a week past its last
game, so unreached: unit-tested); a live week's categories (the catalog's "Winning 5 of 9"); the check's leftovers (l6-p13-*.md):
"G 5" beside "Week 9" (the bench world's week word "Game"; real seasons say Week), Ann's ten lineup rows over the card (R2), the
lineup's letter tiles without names, "Show all" on one row, "Nothing of yours on this week" on Home while a team plays (the strip's),
How it plays' "contestant", the plate's caps sentence (the type pass); then **S5 (squares)**: the engine has SquaresLogic and the take
route (api/leagues/[id]/squares) but no game-view field, page, move UI or glance; the explorer has no squares adapter (make one on the
redesign world's football week through Start a game's matchup route, or add a bench adapter); then S6 to S9.
**Part 14 (2026-12-20, b7c004a5 to the hand-off):** part 13's named choice, as the main session decided it: a held Games row says your
standing through your mark (game-glance.ts: "Score hidden" only while nothing's scored through it). S5 Squares: the witness
(redesign-map-world.js --squares: Squares on Bills at Chiefs final, Eagles at Jets live, Cowboys at Giants to come; fake-espn.js serves a
play log, `drives`, so a final's quarters are read as ESPN's are); the game view's `squares` (lib/sports/squares-view.ts: the board and
digits from the game as it stands, the pays off your copy; cards format 9); the page's board (sports/squares.tsx, first while squares
are open); the move "Take your squares" (action-items.js kind `squares`, the hub's words); the Games row "6 squares · digits at
kickoff" (results.ts `squares`); "Squares" everywhere ("Score grid" gone); How it plays names the home and away sides; check-squares.js;
one check (27/40, 75/100, 26 misses) and its batch. Left, in order: **the bell's week result for a season-long sports game** (S3 and
S4, designed in l6-p13-s4-glance-shape.md; game-pushes.ts tells only games of picks; lazy-import the engine's reads in the hourly job);
**S5's live glance and bell** (the catalog's G "Your square 7–3 · pays at halftime" needs the digits and holders in the results read,
and a push at a pay: "Your square won the half"); S5's leftovers (l6-p14-*.md): the plate over a squares page says "4 playing ·
nothing counted yet" (say the board's lead), the matchup row "Eagles at Jets · 6 picks" doesn't count squares, How it plays' "period"
for a quarter (describe.js has no sport word), 30px cells under the 44px target (named in the shape), a team schedule's Squares (a
board a game) unwitnessed; pre-existing and seen again: a team season's game count said as the NFL's week ("NFL WEEK 3", "Game 12"),
"Reveal" beside "Show the score" and two yellows on a held page, "you T3 of 4"; then the type pass (still waiting on the merge); then
S6 to S9.
**Part 15 (2026-12-20, fd6d62ec to the hand-off):** the bell's week result for a season-long sports game (S3 and S4: game-push.ts
weekResultPush, game-pushes.ts tellWeek from the hourly job, results' `h2h`; witnessed on S4's world, S3 unit-tested only); Squares'
pushes (the final to everyone, held as finals; a pay to its winner who sees the score: pushSquaresPays in the hourly job), the live
square on a glance row, the matchup row never counting Squares as a pick; Squares' plate (the main session's two notes: the short rule,
faces in one row), the lock's time, a finished board first with its final score, "nobody's square"; the flag on sports results in the
bell; sports-push-check.js --world/--pays; cards format 10; one check (28/40, 80/100, 34 misses) and its batch. Left, in order: **S3's
witness** (the redesign world's season league never drafts, so no week scores: the taped season, sports-types-shots.js
--run=nfl-couch-own, or a drafted variant of the world); **a pay mid-game witnessed** (the world's live game is in its 1st quarter: a
variant past a quarter's end) and sooner than the hour (a live job); the check's leftovers (l6-p15-*.md): the held Home row behind Ann's
held bell names no week ("1st · lost to the middle": through her mark, Week 3; say the week, or "the middle" in words), the bench world's
"Game 5" beside the bell's "Week 4", a Squares row beside picks says nothing of your squares unless the score is on one ("5 picks" while
holding 22), the Half square's tag a word where the others are initials, the Final tile's white rule on rounded corners, the score card's
team names and WATCH ALONG in caps inside a card (the type pass), Watch along's yellow over Show the score on a held page, How it plays'
"period"; then the type pass (still waiting on the merge); then S6 to S9.
**Part 16 (2026-12-20, to the hand-off):** S3's week push witnessed on the taped season (sports-push-check.js --run=nfl-couch-own: Week 17 told to Tinkerer and Forgetter, held "Week 17's result is ready", shown once their Week 17 was shown); the shown line said the championship as "playoffs · you're 1st" where the page said "The championship · You won it": now "Week 17 · You won the championship" over "Fantasy football · beat Forgetter · 156.6 to 116.3" (lost: "You lost the championship · lost to Tinkerer"), an earlier round "playoffs round 1" and never the seed's place (results' `h2h.final`, cards format 11); the bell view waits for its list (sports-types-shots.js); redesign-map-world.js --quarter=N (Eagles at Jets in that quarter with a play log). Found, not fixed: **a seat behind on its own pace is never told a week** (tellWeek skips a read whose latest week isn't the week told: Fan and Drive-by got nothing for Week 17; with rule 2, tell them the held line and turn it into the result at their mark); **a Squares pay mid-game can't be settled by the hourly job** for most players: the results read (season-games.ts gamesHere) stamps live games only for a viewer who sees everything (liveAt: no mark), so a player hiding scores who taps Show on the game, the only one the pay is told to, reads no live score and no pay; the witness also needs sports-push-check.js to point live reads at the world's stand-in (live-lines.ts setLiveBase) and the world's live game a box score (liveLines drops a game with no lines). The check's leftovers judged, not changed: the Half tag ("Final" is a word too: Q1 · Half · Q3 · Final reads as a scoreboard's), the Final tile's rule (square top corners: the rule is the tile's own); left: the held Home row's week (catsWords' line has no room for the week at 38 characters: the line's place could go, the chip says it), How it plays' "period" (describe.js takes `periods.word`; gameRules never passes the sport's), a Squares row beside picks. Left, in order: **the main session's rule 2** (the user took it, 2026-12-20 10:40 AM): a sports lineup locks at each player's kickoff for everyone, whether or not they've watched; own pace and the shield only hide results (shows keep their own-pace lineups). The engine rule that changes: a sports game's viewer copy keeps the week's locks. Where it reopens today (state-logic.js): GhostLogic.rewindTo (~11120-11145) drops `locksAt`, `gameStarts`, `holdingGames` and sets `lineupsLocked` false, keeping only `honourShut` past `paceHours`; GhostLogic.lateCopy (~11011) sets `openPastAir`; applyAs (~11183) deletes `lineupsAt[playerId]`; playsOwnPace and lateWindow (~10952-10974) keep the window open until the mark passes; air-times.ts stampShownGames (101-116) strips a catching-up state's starts. The views: game-view.ts lineupOf's `sportLock` (~1313), shownGamesOf (~1359), toPlayOf (~1190: sports out); the words: this-week.ts ~410 and game-week.tsx 232, 909 ("Not final: Fan can still change theirs"), game-page.tsx 277 ("Set Wk 9's lineup" on a held week), dock.tsx's honour lines, your-move.ts's late lines; bold-sheet.tsx 202 already promises the rule. Records: hub-standing.ts builds a record from viewFor without game-view's `withoutResult` (the 8-1 against 1-7). About 15 edits in 10 files; the long checks after (it scores differently); then the type pass (the main session merges `redesign` first); then the mid-game pay (above); then a seat behind told its week; then the leftovers; then S6 to S9.
**Part 17 (2026-12-20, to the hand-off):** the type pass on every sports screen (DESIGN.md's two layers; decisions.md 'Lane 6 (sports), part 17'; the story https://claude.ai/artifact/6MAeinJoMtvqAWv9JPSxtk): game names in lists the card title, a kind under a matchup a row, group labels `type-label`, questions, team doors, player and seat names, the week plate's line and the play log read at normal width, buttons in sentence case (Watch along kept in caps), headlines italic; race-chart's floor number over its line (it met the first step's label on a long bank season: reasoned, not rendered). The session ran one part, as the main session's order said: it merges `redesign-sports` back into `redesign` and runs the named-styles step across both lanes, every lane paused. Left, in order: **rule 2** (part 16's map above, unchanged: GhostLogic.rewindTo, lateCopy, applyAs, playsOwnPace/lateWindow, stampShownGames; the views and words; one record on both pages; unit cases first; the long checks after), with it a seat behind told its week; then the mid-game Squares pay; then part 16's leftovers; then S6 to S9.
**Part 18 (2026-12-20, to the hand-off):** **rule 2 built** (581af5db; decisions.md 'Lane 6 (sports), part 18'; the story https://claude.ai/artifact/BdEKiRt5MnYVJnrRcKJ6oR): GhostLogic.kicksOff (a game scored by a sport's stats) keeps a seat behind's week's locks in its copy (rewindTo), opens no late window (lateWindow, lateCopy), keeps each set's time (applyAs); the honour window's per-player shut gone (honourShut, LineupMove.honour, the dock's lines); nobody still plays a sports week (toPlayOf), so no "Not final" and one record on both pages; cards format 12; unit cases in sports-hook.test.js. **A seat behind told its week** (tellWeek: held, its bell the result once its season mark passes the week, `spoils`): Fan and Drive-by told at Week 17. **Squares pays mid-game** (2f956ea8): the stamp gave Squares only finals' scores, so no quarter paid before the final for anyone; a live game now carries its score and finished periods (score.ts), and a player hiding scores who showed the game reads it live (season-games.ts shownSquares); witnessed with redesign-map-world.js --squares --quarter=2 and sports-push-check.js --pays --games=squaresEJ (sports-push-check.js now points live reads at the world's stand-in). **How it plays says "quarter"** (b98a142a: the stamp's `statPeriodWords`). Screens reviewed at 390 (taped season, Fan and Tinkerer: page, matchup, Games sheet, Home, bell); not shot: the lineup sheet mid-week for a seat behind (the tape sits at the season's end: `explore --mark=` a mid-week checkpoint to shoot it). Noticed, left: **for the main session: does rule 2 cover a sports game of picks?** (a Pick'em or Call it at own pace still takes a pick after kickoff from a seat that hasn't watched: honour, as a show's; kicksOff names lineups only, the user's words); How it plays' 2nd quarter's end reads "the end of the second quarter" where the tiles say Half; a show's own-pace matchup waiting on a late move counts on the hub (hub-standing.ts has no marks) but not on the page; the redesign world's Squares hero shows an empty "AT" logo without real pictures. Long checks (b98a142a): golden.js against 3a697f63, 118 games and 14,140 reads every one the same (Below Deck 11 and 12 can't start a game in this lane's database, as before); blind.js run --bots on The Challenge 41 (125 games, 124 played through) and Survivor 49 (166, 165), each's one problem tracker game 35's trivia (BACKLOG 571, not this step's); the rehearsal not run (it needs a production backup, which lives only in the main folder: the main session's). These replay shows; the sports changes are proved by the unit cases and the witnesses above. Also done: the shield's word "hidden" on every sports screen (845483ff, the main session's leftover: Squares' "Score held" and the rest). Left, in order: the held Home row's week (catsWords' 38 characters), a Squares row beside picks, then S6 to S9 (catalog.cjs witnesses; the door, the reveal, the bell and the chip first-class), then race-chart's floor number on a rendered bank season.

**Part 19 (2026-12-20, to the hand-off):** **rule 2 for a sport's picks** (the main session's answer; f2e0939d; decisions.md 'Lane 6 (sports), part 19'; the story https://claude.ai/artifact/Wix36YwZCFW5MrEwmt9au1): GhostLogic.kicksOff widened to Squares and a game whose questions a sport's games settle (AnswerLogic.onSports), AnswerLogic.ownWeek false for it, so a seat behind's Pick'em, Call it or Pick a few closes at kickoff (proved on the route with redesign-map-world.js --late: Jordan's pick 40 minutes in read open before, closed now); a missed pick says "No pick" (4436ce24, c5add3d8); Game settings and Start a game say every move locks at kickoff (243f0ab7). **Found by the mid-week shot** (e2e-play.js explore --mark=ep9-day, sports-types-shots.js's new `lineup` view): every seat's Week 9 lineup sheet was gated by "Reveal Episode 9 first · Who went home decides who you can start" (game-view.ts revealFirst): never for a sport now (b8c1fc44, cards format 13). Part 16's leftovers: the held head-to-head row names its week ("2nd through Week 3"), Squares beside picks says your count and Home keeps a Squares game before a pay (00fc677c, 529cfb45), How it plays' "halftime". Long checks (on 529cfb45; after it only words and settings changed): golden.js against 458d429d, 118 games and 14,140 reads every one the same (Below Deck 11 and 12 can't start a game in this lane's database, as before); blind.js run --bots on The Challenge 41 (125 games, 124 played through) and Survivor 49 (166, 165), each's one problem tracker game 35's trivia (BACKLOG 571), as part 18; the rehearsal not run (it needs a production backup: the main session's). These replay shows; the sports change is proved by the unit cases and the route read above. Noticed, left: the lineup sheet's "PTS THIS SEASON" over projected numbers; Game settings' "WK 9'S LINEUPS · Locked at kickoff" said twice and "Wk" a code (the change list's "Wk 9's lineups locked" too); race-chart's floor number unrendered (no bank season on this machine). Left, in order: **S6 to S9** (catalog.cjs witnesses: S6 best ball and a game-night draft, S7 pick a few, S8 tennis bracket, S9 golf by place), each a witness first, designed before built, with the watch along's door, the reveal, the bell and push, and the chip first-class; then the two noticed words above.

**Part 20 (2026-12-20, to the hand-off):** **S6's best ball** on the explorer's world (sports-cats-world.js `--games=bb`: NFL Best Ball, four games a week, four weeks played; `night` the game-night draft, added, not yet shot; decisions.md 'Lane 6 (sports), part 20'; the story https://claude.ai/artifact/K1XQ9GVjjDcxwdA2rDHu4Z): the page read a sport's whole team as an empty lineup (every point "On bench", the season grid all zeros beside the total); week-view.ts `statWeeksOf` reads the engine's count (`episodeScore`), Your team says Counted | Missed with a tick on who counted in the latest week and "counted 3 of 4" under each position (317738ed, cards format 14, GameView `best`); the week's push for a points game with no matchup ("Week 4 · You're 2nd · Best Ball · your best 9 scored 175.7 · 126.9 points behind Ann", held "your result is hidden": results.ts `week`, 1d93fa7a). Noticed, left: Home's plate says "All set for Wk 5" for a game with nothing to set (hub/sections.tsx; an Outlast likely too: the catalog says the lead's glance when there's no move, **a cross-lane call for the main session**); the Games row's line cut behind Show all ("126.9 points ahe..."); the bench's sport show says "contestant" in How it plays (no slate row: the fixture's, the taped season says "player"); a first read straight after `up` showed "Reveal Wk 4" and the season a week short (a card made before the world's calendar shift; fresh cards don't: not chased); a sport's non-paced reveal button still says "Reveal" where the shield says Show (game-page.tsx, unreached on fresh cards). Left, in order: S6's watch along chip and door, and its reveal slide (a best-ball game on a matchup's live view: the world's games are the bench's, not a real matchup's), the game-night draft (`night`, or E3's `--base=matchup`: the draft board in before, draft and done); then S7 to S9; then part 19's noticed words. Long checks (on 1d93fa7a's tree): golden.js against aec5967d, 118 games and 14,140 reads every one the same (Below Deck 11 and 12 can't start a game here, as before); blind.js not run (show scoring untouched; golden covers the one shared change, GameView `best`); the rehearsal is the main session's.

**Part 21 (2026-12-20, to the hand-off):** **S6's game-night draft** on the redesign world's real football week (redesign-map-world.js `--night`: Eagles at Jets drafted before kickoff and live, Cowboys at Giants with alex on the clock, a third not started; sports-types-shots.js `live-<key>`, `door-<key>`, `show-<key>`, `--clock=live`; decisions.md 'Lane 6 (sports), part 21'; the story https://claude.ai/artifact/ToQw2Qb4QSbT7gYHgL4tPe): the watch along's row for a team game says your players on this game (face, surname and number, points so far; best ball's that count ticked; held: "RB · NYJ"), the door reads the matchup's own games (the hub's read keeps one a matchup: the draft beside a Call it had no card) and opens the game's card with Yours on this game (stat lines, points); **a spoiler fixed**: behind live on your own clock the chips' kicker said the live table's lead ("Alex leads · 4 points ahead of Riley" at 7-0 in the 1st), now "The table waits for your moment" (054e8a9c). The draft on the page: your picks as named faces, Watch along quiet before kickoff (one yellow), a dash not 0 before a player's game, no Week by week on a one-game game, "One game · Draft 3" not "Game 12" (f4ccb87f). The bell drops a draft turn once its pick is made (dturn keys, 195fa996). The sports reveal is the shield's Show (BACKLOG 216): shot as sam's Show the score. Noticed, left: **a draft takes picks after its game has kicked off** (the route drafted Eagles at Jets an hour into the game: rule 2's gap for a draft, the main session's call whether a one-game draft locks at kickoff); `totalWords`' "pts" ("0 pts so far": shared with shows, the plan says "points", a cross-lane call); a second game on one matchup named "Cowboys at Giants, Week 12 2"; the nudge's bell line keeps no key (stays after its turn); standings during a draft show 0s or projections with "–"; the board after the draft isn't on a sport's page; the held kicker is a sentence in the label caps (lane 1's style); the redesign world's "tomorrow" game sits at a Wednesday slot past its week's Monday, so its page says Week 13 where the Pick'em says Week 12 (the fixture's); the E3 `--base=matchup` run here stopped at its Games tab (its copied league's calendar a week off the tape's: Week 16 vs the tape's Week 15), and `e2e-play.js down --name=` took every run's copy (the checkpoints restore them); best ball on a real matchup's live view not shot (the code carries its ticks). Left, in order: S7 pick a few, S8 tennis bracket, S9 golf by place; then part 19's and 20's noticed words. Long checks: none (screens, words and the bell's read; no scoring or rulebook touched).
**Part 22 (2026-12-20):** **(0) rule 2 for a draft** (the main session's call): a one-game draft (a sport's game whose every move closes at its start) takes no pick once its game has kicked off, for everyone (DraftLogic.shutsAt/shut; currentTurn reads it over): 409 "The game has kicked off: the draft closed then", no clock, the bell drops the turn, a draft never started never starts, the page "You drafted 1 of 3 by kickoff", the room "Closed at kickoff"; witnessed on redesign-map-world.js --night's nightEJs (0afff2d2). "points", never "pts", in the shared total words and the result lines. **(1) S7 Pick a few on the page** (redesign-map-world.js `--few`: Bills at Chiefs played, Eagles at Jets live, Cowboys at Giants alex's move; the story https://claude.ai/artifact/GAma7fXqbFFu4rT8NNRgdP): titled "Pick a few" (a question of several picks is how you play, not a headline in caps: game-title.ts), the question once under it with its worth; your three as named faces in the card, each "+3" or a faded dash once shown; no place ("Tied 1st of 3 · 0 points") until something counts; "Tied 1st of 3" without "that episode" on a one-game game. **Left for S7, first in part 23:** the watch along's chip, row and door for Pick a few (each pick a chip with its receiving yards and rank at your moment: watch-yours.tsx leaderAnswer's shape, the pick-a-few league's question read into the matchup model; the door's card says your three, not only "Its table waits"), the Games row's words, the bell's result line, then the catalog's letters for those views. Noticed, left: Bills at Chiefs' held page has two yellows (a team season's "Reveal Bills at Chiefs · One reveal for every game you play on Chiefs" beside Show the score and the watch along: one sports reveal, BACKLOG 216); the fixture's "NFL Week 3" on tonight's Bills at Chiefs (and Week 13 for tomorrow's); the picks' faces carry surnames without numbers (as the draft's); a shut draft auto-picking from queues at kickoff isn't built; the draft room's "{name} is set" when nobody picked. Then S8, S9 and parts 19 to 21's noticed words. Long checks: none (the draft's lock is a move's gate, not scoring; scoring-shapes: every read the same).
**Part 24 (2026-12-20):** **S8 tennis bracket** (a new world, scripts/dev-test/tennis-bracket-world.js `--phase=before|today|over [--shown=]`: the recorded 2026 US Open's 128 on a stand-in board, fake-espn.js `boards`; decisions.md 'Lane 6 (sports), part 24'; the story https://claude.ai/artifact/5pHnBvcprHgKdyyCr7ZuNS): the page titled "Bracket" (game-title.ts: a bracket is an instruction), the question and its worth once ("1 point for each one right in the first round, double each round after"); a locked bracket's card (sports/bracket.tsx over QuestionView.bracket, answers.ts bracketRead over sequence/bracket.js bracketStanding): held, your champion's face and Show the score (the one yellow); shown, your champion and where they stand, then a round switcher, each round its listed matches (winner bold, your pick underlined, struck once out) and your picks not in a listed match, "87 points so far · 103 possible"; over, the place. The Games row "Blockx alive · 69 of 123 right" (results.ts `bracket`, game-glance.ts bracketRow; CARDS_FORMAT 17), the bell "Alex won the US Open bracket · You were 4th · 61 of 127 right". **Fixed on the way:** drawNow asked the real ESPN under a check's stand-in (it now reads request-sports.ts as live-lines.ts does); a one-event game (a tennis or golf tour's) left Home's Games sheet a day and a half after it began (couch-joins.ts `days`) and was named "Predictions · Game 1" (now "Bracket · US Open": describe.js titles a one-bracket game, start-spec.ts names an event's game by its event, spans.ts kindOf reads it); the picker by first names in caps on white plates (now surnames, the chosen lift); a missing headshot drew a broken image (Face falls back to the initial). Catalog: bracket's page B-BPBM, games mid B, bell final B, reveal mid B, nine frames. **Left, with who takes it:** the watch along's chip, row and door for a bracket stay M: tennis has no live view of an event's matches (a lane-scale build: the plan's call, next to S9's golf); ESPN lists a draw by time, not by its positions, so later rounds can't be drawn as a tree before they're played and the picker pairs a round's picks in the order you tapped them (grading is pairing-agnostic, so points are right; a draw's positions need another source: BACKLOG); the standings count a bracket only at the event's final (settled by final), so mid-event they show "–" beside the card's "87 points so far" (a scoring step: partial settling); a listed match on now or to come says nothing of it (the card has no live or time marker: bouts' status isn't on BracketField); tennis has no numbers, so a player is a surname alone (a seed would be tennis's number: not in the stored card); the pinned header names the game "BRACKET · US OPEN" (the built name, not the title); an event sport's episode word is "Game" ("G 1 · First game", the grid's "GAME 1"); the reveal's ask says "Bracket · US Open" raw. Then S9 golf season by place and parts 19 to 23's noticed words. Long checks: none (screens, words and the reads that show them; scoring untouched; scoring-shapes: every read the same).
**Part 25 (2026-12-20):** **S9 golf season by place** (a new world, scripts/dev-test/golf-season-world.js `--phase=before|mid|over [--shown=]`: a ZT tour of five weekly tournaments from two recorded PGA events, the TOUR Championship as played and four shuffled under made-up names, fake-espn.js `boards` and its new `leaderboards`; golf's default season drafted, lined up and kept final through the real routes, the results job run; decisions.md 'Lane 6 (sports), part 25'; the story https://claude.ai/artifact/XjDPCSxF351PqG597UTQh3). **A tour's words:** an event with no teams is named by its own name wherever an episode is (game-names.ts over show-words.ts `eventLabel`: "TOUR Championship", tag "Cedar Ridge", column "CR"), never "Game 1", so the plate says "Harbor Point · Starts Tue" (game-page.tsx, this-week.ts: "Starts", "Under way", never "First game"), the race goes "tournament by tournament" with a tournament a step (race.ts `names`, `raceStep`; a team's season keeps "Wk 3"), the grid's columns are tournaments; a new tour's show says "Tournament" (golf, tennis), "Race" or "Event" (sports/matchup.ts `eventWord`, leagueShow), so "starts 6 each tournament". **Why it scored:** the place that scored leads a player's line, said as one ("Cedar Ridge: 3rd · 18 BIR · 49 PAR", "Won"; box-words.ts statWords, game-view.ts athleteLines), never "3 POS"; a number never wraps from its stat; a position every player shares ("G") and a sport's "Still in" are gone from the team's rows; How it plays says the place scores and lists its table (rule-text.tsx). **The bell** names a tour's week by its tournament ("Cedar Ridge Invitational · You're 1st"; game-pushes.ts tellWeek). CARDS_FORMAT 18. Catalog: points-race and point-why notes, eight frames; letters unchanged (they're the shows' too). **Left, with who takes it:** golf has no watch along (no live view of a tournament's holes): its chip, row and door stay M for a tour (the plan's call, beside tennis's); there's no way to start a season of a tour's tournaments in the app (a tour has no slate: the world builds its season by hand, as tennis's did) and the board's name for it, "Season league · Lineups, head to head", says head to head where golf's default ranks by total (the plan's, with that path); a tour show made before this keeps "Game" (eventWord is at creation; none are known outside fixtures: the desk can set it); a tournament in progress isn't in the world (the board's live rounds: the next tour step); big totals read "1113.8" in the plate and grid beside the race's "1,114" (the shared number format: lane 1's); Home's Your shows names the stand-in tour "Zt Pga" (the fixture league's slug). Part 24's "G 1 · First game" for tennis is fixed by the same names and word, not re-shot. Then parts 19 to 24's noticed words. Long checks: none (words, names and the reads that show them; scoring untouched; scoring-shapes: every read the same).
**Part 26 (2026-12-20):** **Parts 19 to 25's noticed words**, through impeccable (clarify, then one critique over the batch: a design review and the detector as two isolated agents; the detector clean but two advisory mask-gradient false positives; decisions.md 'Lane 6 (sports), part 26'; the story https://claude.ai/artifact/E2RwcrdJivBBpP65QwP7tB). **Names:** a second game of one kind on one episode is numbered by its kind ("A draft 2 · Eagles at Jets, Week 12", never "…, Week 12 2": start-game.ts gameName, tests/game-name.test.js; spans.ts kindOf reads "Bracket 2 · US Open"), the watch along's chips "DRAFT" and "DRAFT 2" (chipWord keeps a kind's number), a game's card on its own live view titled by its kind ("A draft", not the matchup again); the page's pinned bar says the title card's kicker and title ("US OPEN · ZT ATP / BRACKET", "BILLS AT CHIEFS · NFL WEEK 3 / PICK A FEW"), never the built name; the reveal ask's subtitle is the title and its line "They show next in this game"; the live ask names an event once and its games by kind ("Showing US Open counts it as watched in Bracket": show-ask.tsx); a surname keeps its suffix everywhere ("Cook III", as castName does: matchup-game.ts surname; CARDS_FORMAT 19). **Hidden once, no place before anything counts:** the Games sheet's matchup row "8 picks · Score hidden · Score hidden" (each held draft's) is "8 picks" (matchupWords folds a held place game into the one "game score hidden"); a Pick a few's plate under your three players says who's in it ("You, Riley and Sam", or "You and 5 others"), not "3 playing · score hidden"; the watch along's chips say "–" until something counts (every "1st" at 0 yds before), its held kicker a label ("Table hidden", not a sentence in caps); "Chiefs's results" is "Chiefs' results". **Layout:** the door's card lands right under the pinned overview (the scroll waits for the cards above to settle, with room after the last card: live-view.tsx scrollUnder); Home's Games rows wrap to a second line, never cut beside Show. **Settings and the lineup:** the lineup sheet's number head says what its numbers are ("Projected"; "Points" mixed, each row tagged proj or season; else "Points this season"), Game settings' lock row "Week 9's lineups" (a sport's whole word; shows keep "Ep") with "Locked at kickoff" said once. **The bell:** a draft nudge's line keyed by its pick (`dturn:<league>:<pick>:nudge`), gone once that pick's made, as the turn's. **The shots script:** `--clock=live` jumps a game whose clock was kept from an earlier visit through the clock's Skip to live (which shows the score on the account: shoot it last); new views `bar-<key>` and `settings-<key>`. Confirmed on a re-shot tennis frame: the US Open reads by name (kicker, bar, the grid's "UO"). **Left, with who takes it:** big totals "1113.8" in the plate and grid beside the race's "1,114": the number format is the shows' shared one (glance.ts and game-page-parts.tsx `num`, no thousands separator): **the main session's call** (a separator there changes every show's glance too); the critique's "A DRAFT 2" reads like a sequel: the main session asked for the kind, so it's numbered; the critique's alternative, the maker's name ("Jordan's draft"), is the main session's call; a tennis bracket's How it plays says "the mS draw" and "Tournament 1 · 1 question" (the rules' words at the game's start miss the draw's label and the event's name: describe.js's bracket line, next lane 6 part); "Pick three: … Name three: …" in Pick a few's How it plays; the YOU block lower on a one-game page still says "3 playing" (no faces beside it); the stand-in's Eagles at Jets at the 2nd quarter credits none of the picks' yards and its field says KICKOFF (the fixture's play log); the lineup sheet and the settings lock row weren't shot (the redesign world's season isn't drafted: sports-cats-world.js `--games=bb` has one), nor a nudge's line clearing (no world nudges); the chips' strip cuts "SEASON" at six chips (its fade, by design). Long checks: none (words, names and layouts; scoring untouched; scoring-shapes: every read the same).
**Part 27 (2026-12-20):** **Part 26's left words and unshot frames**, through impeccable (clarify, then one critique over the batch: a design review and the detector as two isolated agents, the detector clean; decisions.md 'Lane 6 (sports), part 27'; the story https://claude.ai/artifact/1xZFdJG7A65c1PkeTfPwXv). **How it plays:** a tennis bracket said "Tournament 1 · 1 question" and "the mS draw": the running game's rules are described without the sport's draws (game-rules.ts passes no `draws`), so a draw the words don't carry is "the draw", never its key (describe.js); an event's number is its name wherever the rules say it (show-words.ts inShowWords reads `names`: "US Open", a team's game keeps its number); a lone bracket's line "Pick every round" and lead "Fill in a bracket"; one tournament asks "Before the tournament" and changes "until the tournament starts". Pick a few: a question that says its count isn't told again ("Name three" dropped), its when joins with a comma ("Before the game, pick three: …"), its line "Pick 3" (tests/sport-rules-words.test.js). **Pick a few's sheet:** "Name 3" dropped under "Pick three" (questions.tsx nameCount), "0 of 3 named" once (the picker's end; was three times), the couch's answers "Robinson #17, Tracy Jr. #29" (pick-stats.ts rows carry the jersey `number`; the game's own pick list shows it). **Shot at last:** the lineup sheet's head on the taped NFL season (e2e-play explore --mark=ep9-moves): under "Projected" no row says "proj" now (dock.tsx; tagged only under "Points"); settings' lock row "Week 9's lineups · Open until Mon 8:16 AM"; Who can join's "players own their castaways" is "everyone keeps their own team" everywhere (game-settings, settings, join-game; check-own-pace-start.js's expectation); "pts" is "points" in the lineup plates, captain chips, a pool's line and the draft room. **The Games row:** the Games sheet's own row and the sports glance lines wrap to two lines (start-game.tsx, glance-words.tsx), never "126.9 points ahea…". **The bell:** on the night world, a nudged turn showed two "Your turn in the draft" lines for one pick: the nudge stands in for the turn's (notify-prefs.ts readNotes), and both go once the pick is made (shot). **Shots script:** `lineup-<key>` for any world game; taps try each match (the page's gear has an inert twin). **Left, with who takes it:** part 26's two calls (the number format's separator; "A draft 2" or the maker's name): **the main session's**, unanswered; the lineup sheet's lock said twice (subtitle and footnote: the shared move line), the plate grid's yellow STARTING tags beside a yellow Save, "pts" on show screens (games, night, league-page, league-moments, game-sheets, game-week), settings' "per window" and "The game decides": **the redesign lane**; Pick a few's "2 on the couch have answered · everyone sees…" under the answers it lists, Up next's "Starts Ep 1" on a sports game, the bell's "joined Build a team" for a game named "A draft", Who's playing still loading at a shot's 3 seconds, a bench world's athletes without a position read as a show's cast ("Avery A."): **next lane 6 part**. Long checks: none (words, layouts and the bell's read; scoring untouched; scoring-shapes: every read the same).
**Part 28 (2026-12-20):** **Part 26's two calls (the main session's) and part 27's small words, then the big 4's first fix**, through impeccable (polish over the number format; clarify over the names and settings; decisions.md 'Lane 6 (sports), part 28'; the story https://claude.ai/artifact/Hs5bBunegVB5CBvCzSaPCL). **The number format groups thousands** ("1,113.8", as the race says "1,114"): glance.ts num, game-page-parts.tsx and modules.ts use it, the page's hero and table (model.ts big, gapOf) go through it, and the screens' local one-place formats group too (this-week, game-week, night, game-sheets, whats-on, live-cards, results, your-games, the bell's game-push...), their rounding unchanged; tests/glance.test.js. **A second game of one kind carries its maker's name** ("Riley's draft · Eagles at Jets, Week 12"; the same maker's second "Riley's draft 2"): start-game.ts gameName (Game.madeBy from leagues.created_by), spans.ts kindOf ("Jordan's Bracket"), chipWord (now lib/game/chip-word.ts: "RILEY'S DRAFT"); tests/game-name.test.js. **A draft by its kind in lists and the bell** (play-name.ts: never "Build a team"; "Sam joined Riley's draft · ..."); Pick a few's foot doesn't repeat the answers it lists; Game settings' Who's playing was slow, not stuck (members waited for settings: now asked beside them). **Game settings keeps rule 2 on a sport's game** (backstage-games.ts lockOf: never "Open to whoever hasn't watched", no "Open to everyone" after kickoff; a team that all counts has no lineup row or lock row: was "0 of your 0"). Also: answers-scoring.test.js's finale line after part 27's comma rule. **Parked by the main session's direction (8:50 PM: the big 4 first, tours later):** the bracket's partial settling (branch `park-tours`, d6935da9: answers.js pointsFor counts a waiting bracket's live draw, its unit case; not run: long checks, compare-totals, scoring-shapes, bench replays, frames; it reaches the big 4's playoffs bracket too) and a tour's season start in the app (unstarted). **Left, with who takes it:** **next lane 6 part (big 4)**: a one-game game's Game settings titles it by its built name in caps ("A DRAFT · EAGLES AT JETS, WEEK 12"), its kicker "Jets, 2026 season", How long "Game 12" (meaningless on one game) and "This season's rules on this couch" a run of built names; Up next's "Starts Ep 1" on a sports game wasn't found in any frame (games.tsx's `Starts ${epName(...)}` is the only builder: a show whose terms say Episode, likely the bench world's fixture sport show); the grid's missing big-4 cells (door, reveal, bell, chip first) not yet started. The watch along's chips cut "Taylor #" at their fade (by design). Long checks: none (words, names, settings reads and the number format; scoring untouched on this branch; scoring-shapes: every read the same).

**Part 29 (2026-12-20):** **Part 28's left big-4 item, the main session's five part-28 leftovers, then the grid's thin views for Call it and the week's Pick'em**, through impeccable (clarify over Game settings; shape over the doors in the session, from the catalog's E sizes; decisions.md 'Lane 6 (sports), part 29'; the story https://claude.ai/artifact/DHPTc6somn7LwoqP4ZYhAh). **A one-game sports game's Game settings is titled as its page** (game-settings.tsx through game-title.ts sportsTitle: "EAGLES AT JETS · NFL WEEK 12" over "A DRAFT", never the built name under "Jets, 2026 season"); Back says the kind, so the bar's "Manage this game" fits; How long "One game · It ends at the final" (was "Game 12"); the rules' games grouped by matchup (game-title.ts byMatchup, tests/sports-game-title.test.js: "Eagles at Jets · Call it, More than 41 points?, Most passing yards?, A draft"; at most three rows, then how many more); a sport's rules head "The rules on this couch" and its link "The scoring"; "Results show as the game goes" on one game. **The watch along's chips keep surname and number whole** (watch-yours.tsx AnswerChip: the chips share the row before it scrolls, a long surname gives way before its number: "Taylor #2"). "Open the r/eagles game thread". **The Calls row's door opens Your calls** (live-view.tsx CallsHere, the chips' own answers: each call, what it answers where the label doesn't say, how it stands at your moment, a total's bar toward its line; folded, how many came true). **The Pick'em row's door opens the week, a game a line** (sports/week-here.tsx: your pick underlined, Hidden, Live, its kickoff or a tick; "2 of 3 right · 1 hidden"), never the table of four at 0 ("1st of 4", "T1" while results were hidden); folded, no place before anything counts. **A matchup's picks say points** ("+1 point", "0 points": matchup/asks.tsx, games.tsx). **The Call it's final in the bell and its reveal witnessed** (the words were built, never shot: sports-push-check.js --games=callBK --send, then sports-types-shots.js; the show-<key> view takes the matchup's two-step Show). Grid: live-line door mid B, bell final B, reveal final B; slate door mid B. sports-types-shots.js: live-/door- reach the shared Calls chip and a week on a matchup (live-week@callEJ). **Left, with who takes it (next lane 6 part, big 4):** the week's Pick'em at its last final (the bell's week line and the week's reveal: redesign-map-world.js --phase=over, then sports-push-check.js --games=week --send); Call it's door and chip after the final (the door's final column); Squares' watch along chip, door and reveal (S5's wa/door/reveal M); the draft's and Pick a few's reveal slides (team-roster and fresh-picks reveal); Pick a few's bell on fewBK told nothing this run (sports-push-check.js --games=fewBK: 0 games; part 23 witnessed it: look why before the next frame). Noticed, left: the Calls row's chips cut "PHI to …" at five calls (a chip's label of a team call could drop "to win" there: the row's kicker says they're calls); the Under bar fills toward the line like the Over's (it reads as progress against you: a second look with the next critique). Long checks: none (screens and words; scoring untouched; scoring-shapes --diff --ref=019f57a0: every read the same).
**Part 30 (2026-12-20):** **First, the main session's relay of the user's decision: holding off holds nothing** ("yes, show finished games too when holding is off"; decisions.md 'Lane 6 (sports), part 30'; spoiler-shield-journey.md's assumed line now the user's). hide.ts gameScoreFor (pure, tests/sports-hold.test.js) is the shield's one rule: with hideSportsScores off a fresh final you haven't seen shows (the "Final · not seen" hold, reached only by people who show scores, is gone), on Home's Scores (scorebug.tsx: a final's numbers straight away), Home's league card's record, the watch along's ask, the results rows and a player's season (useHeldFrom); a game watched as if live or behind on your own clock still waits. The bell already followed the switch (guard.ts immediateOn, now with a rolled-back case). Settings' Sports scores "After you've watched" / "Straight away", its ask "Live games and finished ones you haven't seen, on every phone of yours" (impeccable clarify). Frames: shield-before/after (alex holding off, Home's Scores; jordan, the ask). Not shot: a player's sheet (the stand-in football league has no Players tab; its season reads the same rule, tested). The NBA lane's game-log fallback (97f1fedb) stays for people who hold. **Then the grid's thin views** (the story https://claude.ai/artifact/GhXaG1ap194cCKr6xbNhVX): **the week's Pick'em at its last final witnessed** (redesign-map-world.js --phase=over now counts rights from the week's size: a fixed 5 and 4 on a week of 4 linked games had made a tie; the bell held "Results ready: Week 12 picks", shown "Jordan won Week 12 picks · You were 2nd · 3 of 4 right"; the reveal is the slate's two-step Show scores, then "3 right of 4", "It's over: you finished 2nd.", the race; sports-types-shots.js show-<key> takes it). **Call it after the final:** the watch along's recap carries Your calls (live-view.tsx CallsAtEnd in watch-from.tsx Recap's `yours`), the Calls row's door opens it ("4 of 6 right", each ticked or faded); the recap says a tie at the top as one ("Tied 1st · Tied with Alex", built, not shot). **Part 29's noticed, through impeccable critique:** a side to win's chip is its team ("BUF"), a team's or a line's chip never shrinks (a person's gives way, the rest scroll); an Under's bar is the room it has left. **Squares' door is its board** (SquaresBoard inset in the game's card: "On Sam's square · 7–3", the pays, the faces), never the table of four at 0. **Pick a few's bell on fewBK** tells ("You and Alex tied for 1st · Pick a few on Bills at Chiefs · 1 of 3 right"): part 29's world was up without --few; sports-push-check.js now names a key its world doesn't have. Grid: slate bell final and end B, reveal final B; live-line door final B; squares door mid B. sports-types-shots.js: scores, player, spoilers, player-<key>; watch() opens a final (Every play, or Skip to the result with --clock=live). **Left, with who takes it (next lane 6 part, big 4):** Squares' row kicker ("Nothing scored yet" under a board that says "On Sam's square · 7–3": the row's read needs the live score and the digits), its chip, its door's final column and its reveal (show-squaresBK); the draft's and Pick a few's reveal slides (team-roster and fresh-picks reveal, not reached this part); the slate's mid-week reveal (some games to come: today's world, show-week for riley). Noticed, left: the recap's Pick'em row read the week's table at the matchup's end for a seat holding the week's other games (Riley's "Tied 1st" counts Bengals at Ravens, hidden for Riley: check the recap's table goes through the shield, next part); a player's sheet unshot (the stand-in football league has no Players tab). Long checks: none (screens, words and the shield's display rule; guard.ts and scoring untouched; scoring-shapes --diff --ref=924f0375: every read the same).
**Part 31 (2026-12-20):** **The recap's shield:** the watch along's recap read a week's Pick'em table that counts games the seat hides (Riley's "Tied 1st"); now "1 result hidden" while any counted game is held (game-glance.ts recapStanding, tested). **Squares in the watch along:** the row says the board's lead at your moment (squares-view.ts squaresLead, shared and tested: "On your square · 4–7", "Riley won 3 points · none for you", "Your 22 squares" behind live), the chip "Yours" while the score is on your square. **At the final** a seen game left the running read, so every chip read "–": data.ts useGameViews reads such a game alone; the recap lists your games from the matchup (Squares and Pick a few were missing) and a game's door opens its row there, Squares' to its board (the final column paid). Squares' reveal at the final witnessed (riley, show-squaresBK). Grid: squares wa mid/final B, door final B, reveal final B. Story https://claude.ai/artifact/5tBxQG1qebtbb7va5vNcgT. **Left (next lane 6 part, big 4):** the draft's and Pick a few's reveal slides (team-roster and fresh-picks reveal; before frames shot: p31-before/sam/show-fewBK, p31-before/jordan/show-nightEJ, Jordan a watcher there: shoot a drafter, alex or riley, on a fresh world), Squares' reveal while a game's on, the slate's mid-week reveal. Noticed, left: Squares' and Pick a few's pages say "NFL Week 3" for Bills at Chiefs where the watch along and the Call it say Week 12 (the stand-in world's game-week numbering or the page's kicker: check next part); the watch along's row kicker is set in caps ("ON YOUR SQUARE · 4–7"): a label by part 26's call, but the type roles say no sentence in caps inside a card (redesign lane's call, the row is shared with shows). Long checks: none (screens and words; no scoring or results read changed).
**Part 32 (2026-12-21):** **The draft's and Pick a few's reveal** (impeccable shape; the slate's and Squares' pattern): Show the score on a finished one-game game lands in place (game-page.tsx keeps the page drawn while the shown game is read alone, never a skeleton); a one-game draft's team is named faces in its card as Pick a few's picks are (held: who, never what they scored), each one's points once shown; the final's line is your picks then the lead (game-glance.ts oneGameFinal, tested: "1 of 3 right · Tied 1st with Alex", "0 points · 3rd of 3 · 24.8 behind Alex"); a sport's one-game game keeps its standings at the final. The world has a finished draft (redesign-map-world.js nightBK). **The main session's tie note:** the recap's "Top: you and Alex" beside "Tied 1st" (shot), everyone level "All 3 tied" with no badge. **Noticed and fixed:** Your answers named athletes by first name ("Travis, James and Khalil": a closed question has no pick stats; the game's cast gives the number now) and said "pts"; Your team's rows by full name (surname now); "NFL Week 3" for Week 12 was the header's game names read through the default providers, not the request's stand-in (show-space.ts seasonHeaders takes them; production unchanged). **Bug 3 of the NFL live test (the main session's, ahead of the grid), Squares:** behind live on your own clock the watch along read the server's live tables and pays, so a holder saw "Your 22 squares" and "–" after his clock passed the half his square won. A squares view carries its pays' rule (CARDS_FORMAT 20); squares-view.ts squaresAtMoment pays the board with the engine's squaresPays over the period ends you've reached (tested); the row, the chip and the door's board read it (sam holding, own clock Q1 and Q3: frames). sports-types-shots.js --at=<period>:<clock> sets your own clock; the world's quarter plays carry a game clock. **Bug 2** (reveals per phone): on master the 36-hour unseen-final hold reads a per-phone "seen"; on this branch 861bc11d ended it for anyone who shows scores, and reveals and places are on the account: no code. Grid: fresh-picks reveal final B. Story https://claude.ai/artifact/Nsz4xfMPrYGUn3iaqUqQQv. **Left (next part, the main session's order, release 1 waits on the user's call):** bug 3 for (1) the Call it and over/under (places at your moment from everyone's picks), (2) Pick a few (places from at.lines), (3) the bell at your mark, finals first then mid-game pays (readNotes with the account's places; long checks once at its end), (4) the draft's cut (faces and stat lines at your moment, no place, never "–" or "Table hidden"), (5) frames and story; then Squares' reveal while a game's on and the slate's mid-week reveal. Noticed, left: at Bills at Chiefs' final the Pick a few chips said "Kelce #87 ✓ 0 yds" (the stand-in's box at the final, or the lines at your moment: check with item 2); the one-game draft's standings carry a game column ("BUF") beside Points that says the same number. Long checks: none (screens, words and the watch along's own-moment read; scoring-shapes every read the same at d9f8ae09).

**Part 33 (2026-12-21):** **Bug 3 of the NFL live test, the rest** (the main session's order; decisions.md 'Lane 6 (sports), part 33'): (1)+(2) behind live a game of picks is its table at your moment, never "–" or "Table hidden": the matchup read carries `counted` (this game's points in each total once settled: matchup-couch.ts countedOf), taken back out until your clock reaches the final (moment-table.ts tableAtMoment, tested); a game on this matchup alone (a one-game pick, Pick a few) counts what it would give if it ended at your moment, live or behind (watch-yours.tsx momentShare, from everyone's picks: MatchupNamed.picks), so its chip has a place mid-game; a right pick never reads "0 yds" (part 32's Kelce: the stand-in's live box missed him; the verdict reads the kept box); everyone at 0 is never "1st of 3" on the door. (4) a team game behind live, before your final: chip "3 on it", row "3 of yours on it", each face's stat line at your moment (lineAt), the door "Points show when your clock reaches the final." (3) the bell: every sports result notice keeps its held words with its games (game-pushes.ts heldOn); the push says them to someone hiding scores or behind on their own clock (places.ts behindOn, moment-table.ts behindAt, tested), and readNotes turns the line into the result once the clock has passed the final (its final_at, an upper bound) or the game's shown. Frames at 390 (sam on a delay, Q3 9:00: the draft's cut, Squares' place, the week's "–"). origin/master has neither (no Yours panel; its pushes never hold for an own clock). **Left (next part):** Squares' mid-game pays in the bell for a holder (a pay's period end isn't kept: store it with the notice); a week's Pick'em behind live reads "–" as live does (the engine counts the week only at its last final: the slate's tally, slate-standings.ts, could give the chip a place); points at your moment for a team game (a gap: the server's are live's lines scored by the game's table); this world's box credits none of Pick a few's picks (redesign-map-world.js: give the picks lines so momentShare shows); bell frames need the push job run on the world (sports-push-check.js); the before/after story (item 5) not published. Long checks: see the hand-off line below.
**Part 36 (2026-12-21):** **Part 35's noticed items, then the grid's mid-game reveals** (notes.md 2:40 AM; decisions.md 'Lane 6 (sports), part 36'; story https://claude.ai/artifact/TN5QVeUTS8XCjeY3yQ9PFA): (1) "IND @ LAL" on sam's finished draft wasn't a team mapping (ESPN's LAC is stored right): the draft is on the Pacers' season, its one game (28) at the Clippers, and once played the plate fell to the season's next (29, at the Lakers Monday). this-week.ts never runs the plate past the game's span (g.to), the page's "Under way" from the show's next only inside it, a team's game "Starts" (never a week's "First game"); a unit case on LAC beside LAL. (2) Each stat's format in its sport's source: StatDef `shows` ("percent" | "average") on every share (AVG/OBP/SLG/SV% ".300"; FG%, 3P%, FT%, CMP%, FO% "40.9%"), read by the Players tab (stats/table.ts rateShown, leaders.ts rateCol) and a categories week (catValue), the key regexes gone; a categories FG% now "45.6%". (3) How it plays for a matchup's one game (Every kind of game's Pick a few, This game's squares) in the game's words (menu.tsx gameInput): "Just this game", "Before the game". (4) The tie shot (redesign-map-world.js --phase=tied, alex's Tonight): "Tied 1st" over "5 in a row · with Riley and Sam". (5) The mid-game reveals (redesign-map-world.js --squares --few, each person's Show on Eagles at Jets live): the grid's slate and squares reveal mid M to B, live-line M to P; Pick a few shown live said "Hidden: show the score to count the points" (it keyed on no live count, not on the hold): sport-game-page.tsx useOneGameOpen, shown says "Points count at the final.", a one-game person sheet "It fills in when the game's result is in". **Left:** the Call it's live reveal has no line for how your call stands ("Your pick leads by 4": live-line P); Pick a few's page shows no stat by pick live (the watch along's row has it); the Players tab's rows say "J. Kuroda-Grauer" with team and position, no jersey number (the surname-and-number rule: the Players tab is a list of players, so it likely applies; check with the main session); 54 grid frames named by other lanes aren't on this disk (game-types-grid.js ok false for those alone). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff: every read the same).

**Part 38 (2026-12-21):** **The answers module's sports row, then the grid's thin views** (decisions.md 'Lane 6 (sports), part 38'; story https://claude.ai/artifact/DW4riHJwvTZBCQVKYo1jta): (1) a Prop sheet (the gallery's sp-props: who wins, the top passer, the total) on the watch along says its calls: matchup-couch.ts `tally` (asked, answered, settled, right; a sheet's `named` top player and `totals` with everyone's answers; `counted` the sheet's settled earned), the fold line and card in the answers glance's words (game-glance.ts tallyWords: "Your 3 calls in", "2 of 3 calls in", "2 of 3 right · 1 waiting", the settled counted once your clock reaches the final), the chip's row a chip a call and the card a line a call (watch-yours.tsx sheetAnswers; live-view.tsx CallsList shared with Your calls), the chip's place from all three (moment-table.ts sheetShareAt: it said "Tied 2nd" by the winner alone while the sheet had alex 3rd). World: redesign-map-world.js --props (Start a game's spec route, picks before kickoff). (2) A squares final beside picks says who won ("0 of 4 right · 2 to go · You won the half", one line). (3) live-line's bell mid decided, not built (D): a push only where a call settles before the final, to who sees the score, as a squares pay. Tools: sports-types-shots.js waits for the matchup's Watch; scoring-shapes.js exports src/lib/stats for --ref. **Left:** live-line's early-settle push (D, to build: the job that sees an Over pass its line, game-push.ts's line); categories' chip, door and reveal (S4, sports-cats-world.js); slate's games row (P-BPMM); squares' Home mid; a Prop sheet started on a team's matchup season is named by that season's own week ("Bills at Chiefs, Week 3" beside the Call it's "Week 12": game-names.ts weekOf without the league's calendar); "Who throws for the most yards" is long as a card line's label; scoring-shapes' plain --diff says 1,636 reads differ from its record at HEAD (the record looks stale against this branch's engine: the main session's). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff --ref=HEAD: every read the same).
**Part 39 (2026-12-21):** **One week, the categories reveal, the slate's and Squares' rows** (notes.md 4:15 AM; decisions.md 'Lane 6 (sports), part 39'; story https://claude.ai/artifact/GrnU2Tgrsfv4vZQBLh9VrV): (0) **a game's week from one source**, the league's calendar (league-now.ts weekAt, tested): game-names.ts, the results' weeks (results.tsx) and a week's projections (projections.ts) read it; no counted week (a calendar not read says the date); Start a game's spec route and readQuestions pass the request's providers (sports/index.ts providersFor). The Prop sheet's "Bills at Chiefs, Week 3" was the spec route asking ESPN, not the stand-in. (1) **S4's reveal** (sports-cats-world.js --games=h2h --link=basketball/wnba: the local `nba` show holds espn:basketball/nba): a sport's held-week reveal asks "Show <week>'s results?" ("Show results"), the page's button "Show <week>'s results", the opener and slides name the week (never "Episode 4"), no "Nobody went home" beat on a sport; a categories week's slide says "You lost to the middle" over "Took 2 of 9 · Still 1st · 21 categories won, 15 lost" and the week's strip (episode-view.ts categoriesMatch, tested; categories.tsx CategoryStrip), never "by 5" or the starters' "0". (2) The slate's Games row before ("Pick 3 more · locks Thu 1:00 PM") and over ("Week 12 picks · Jordan won · you were 2nd") and Squares' Home row mid ("5 picks · Jets lead by 3 · 22 squares") shot; a squares game's last pay is "the final score" (payWords, payNames: "You won the final" read as the game). Grid: categories reveal mid, slate games before and end, squares home mid to B. **Left, in order:** (a) live-line's early-settle push (D, part 38: an Over passing its line, a part's winner at its end, to who sees the score; came-true only is this part's lean; a pure settle rule out of watch-yours.tsx's totalAnswer/partAnswer into lib/sports, a job beside game-pushes.ts pushSquaresPays, the own-clock hold as tellSquares' safe.until); (b) categories' chip and door: no world puts a categories season on a sport's live watch along (the bench's zt-gb games have no live view): a world first (a stand-in league event in the season's next week, its lines on the bench's athletes); (c) noticed: the reveal's GIF beat says "Add your GIF for G 4" (show.words.ep: a code; "Wk 4" on a slate), the over world's Bills at Chiefs "3 of 4 right · 1 to go" after the final, the bench world's own names ("active-roster", "Synthetic game 4"); the NBA test's Week 9 against Week 10 not reproduced (no data here: likely the league's today against the next week Start a game offers on a Sunday night). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff --ref=HEAD: every read the same at each slice).
**Part 40 (2026-12-21):** **A call that came true is told; categories on the watch along** (decisions.md 'Lane 6 (sports), part 40'; story https://claude.ai/artifact/PuDuXXN8wyLsDdQhZBwZUG): (1) **live-line's early-settle push**, came true only: game-pushes.ts pushCallsSettled, from the hourly job after the squares pays, tells a whole game's total passing its line and a part's winner at its end (a one-question part game's periods from game-asks.ts's offer by its id; a Prop sheet's total too) to who made it and sees the score, once a call (`sportscall:<league>:<ep>:<question>`), held in the bell behind an own clock (`safe.until`: the play that passed the line, the next period's first play); game-push.ts callTruePush "Your call came true: Jets won the 1st half" / "Eagles at Jets · 10 to 7"; the settle rule one pure module (lib/sports/call-settle.ts, tested), read by watch-yours.tsx's totalAnswer and partAnswer too; sports-push-check.js --calls. Grid: live-line's bell mid D to B. (2) **S4's chip and door**: a world first (sports-cats-live.js: sports-cats-world.js's head to head's next week relinked to a stand-in WNBA game under way, header and clock only); the chip the place, the row "Lost to the middle · took 2 of 9" (game-glance.ts catsLead over categories-view.ts glanceCats, which results.ts's catsOf became: one read for Home and the watch along, tested); the door's card "1st of 3 · 21 categories won, 15 lost" and "Last week: ..." over the strip, never "You 0 · Bo 0"; the world's games named as Start a game names them ("Categories", "Roto"). Grid: categories' wa and door mid M to B. (3) A sport's reveal's GIF beat "Add your GIF for <the week's long name>", never "G 4". **Left, in order:** (a) the over world's Bills at Chiefs "3 of 4 right · 1 to go" after its final (part 39's noticed, not reached); (b) categories live: "Winning 5 of 9 against Bo" needs the week's lines read live (a live line is the plays added up: the stand-in writes no basketball plays; a basketball play feed in fake-espn.js, or a tape); roto's chip and door (M); (c) noticed: every game row's kicker on the watch along is the caps label (a sentence in caps, against DESIGN's reading layer: the shared row's, the redesign lane's call), a basketball game with no plays draws an empty brown court block under the Yours panel, the bench world's week names ("Synthetic game 4"). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff --ref=HEAD: every read the same at each slice).

**Part 41 (2026-12-21):** **No part game's final kept its plays; the empty court; roto on the watch along** (decisions.md 'Lane 6 (sports), part 41'; story https://claude.ai/artifact/JG5nj7wcE3bF5FWoLqkSfM): (1) **part 39's noticed "3 of 4 right · 1 to go" was a real bug** (d465f850, the 1.1 tip; long checks on it: golden 5 seasons and 14,140 reads the same, Below Deck 11 and 12 "made no game" in this lane's database, its show's set_up_at NULL; blind TC41 124 of 125, game 35's known trivia item; the rehearsal every invariant, e16916cc's engine the same): finals.ts partReads asked for settings.game's part (PART_SQL now either, settings.gamePart being what Start a game writes) and cache.ts withCache dropped the provider's plays, so keepPlays never kept one and a part question went back to "waiting" for good at the final. A tied half says "No winner · it doesn't count" (SportGlance noContest), never to go; matchupWords' `final` says "1 settling" on every caller. results-world.js playFinals writes each final's scoring log. (2) **scripts/backfill-part-plays.js** (5567bb65): dry run, --fetch, --apply (one transaction, idempotent), local or a Neon branch by --endpoint, never production; proved on the zt over world; production's backups carry no sports tables, so its 3 part games (Panthers at Buccaneers, Week 12) need a branch's dry run (the main session's). check-sports-couch.js's down deletes sports_plays. (3) **The empty court** (2fb5ca67, the main session's 5:35 AM): a quiet card of the matchup and its start in the sport's word, or how it stands with "no plays in yet", at the strip's own height; football's field head the same words. (4) **Roto's chip and door** (b5e95b7c): glanceLead and the watch along's leadWords said bare points for roto ("1 roto point ahead of Cy" now); the door "1st of 3 · 22 roto points" over the page's roto strip (RotoStrip); the header says ESPN's "Top 5th" with no plays and no clock. Grid: categories' frames p41-roto. **Left, in order:** (a) categories live ("Winning 5 of 9 against Bo"): worth building next: fake-espn.js basketball plays (summary `plays` with participants and score values) on athletes the stand-in maps to the bench's cast (season_cast espn ids), so a live line is read as the plays added up; (b) the grid's next thin views on the big 4 (door, reveal, bell, chip); (c) noticed: the watch along's header says "Live" under "STARTS 8:07 AM" before the start (the clock's mode word, not the game's), the shooter's Watch from tap misses a game not begun on the live-<key> view (peek used), Below Deck's set_up_at NULL here keeps golden's two Below Deck seasons from replaying. Long checks once, on d465f850 (the engine's kept plays): later slices are words, a script and screens.

**Part 45 (2026-12-21):** **Roto at your moment; a categories season's final week; the end, found broken** (decisions.md 'Lane 6 (sports), part 45'; story https://claude.ai/artifact/7P9KPbjrj8FNZiYKCMqUYX): (1) **Roto behind live** (c753be52, no src change): catsOn already asked the at read for roto. sports-cats-live.js --game=roto now serves a recorded MLB game's pitch-by-pitch (mlb-401907924, through the middle of the 5th) on the bench's cast, and sports-types-shots.js takes --at=top-<inning>|bottom-<inning> (baseball's Where are you?). Bo is holding scores and marked through week 4: 17 roto points and "4.5 behind Ann" at the top of the 2nd, 19 and "1 behind Cy" at the top of the 5th. A seat whose mark is a week further back stays at its mark (momentMarkOf). (2) **S4's door at the final, M → B** (4cf4f815, 706307b3): in head to head with no playoffs, the season's last week says what it asks of you under this week so far ("Final week: Take 3 of 9 and you win the season", "Take all 9…", "You can still win it if Cy slips", "1st is out of reach", "You've won the season, whatever happens"). categories-view.ts seasonStake checks each other pairing's split; lastWeek is the game's end (endEpisode, else state.seasonLast), never the latest week listed: a real NFL league holds 17 of its 18 weeks. game-glance.ts stakeWords. sports-cats-world.js now sets the span's end as Start a game does; without it a finished world showed a week 7 against the others' middle. **Left, in order:** (a) **a spoiler, first:** on the over world (--completed=6 --events=6 --ann=5), Ann's Home Games row says "Bo won · you were 3rd" beside Show all while her page still holds week 6. The end glance reads the game as over past her mark; find the read (results.ts / game-glance catsWords' `over`), add a unit case, and say it held; (b) Bo's page at the end says "Season over · You won · 0 points": a categories game says its record, never points; (c) categories' reveal at the end (show-h2h on that world: the shooter now taps a held week's results button, but the tap still said none: the first try revealed Ann's week without the shot, so retry on a fresh world); (d) the rest of part 45's list: best ball's chip at the final and reveal at the end, head to head's door at the final/end and its bell mid/end; with playoffs, the last regular week seeds them (not said); roto's final week says nothing more. (e) Noticed: the bench's colliding surnames show with an initial ("A. Alvarez", "V. Alvarez") where there's no number, fine by the rule; in the roto world the play log and the live strip name the recording's players (box names), while the lines are the castaways'. Part 44's noticed items stand. No long checks: nothing scores differently (scoring-shapes --diff --ref=58d84b4c: every read the same).

**Part 46 (2026-12-21):** **A season's end, said right everywhere** (decisions.md 'Lane 6 (sports), part 46'; story https://claude.ai/artifact/MsAsuZu6g4G6HuZUwtxMAi): (1) **The spoiler** (8d21564a): mostly the world's. sports-cats-world.js --link moved the show to the WNBA but left its games on basketball/nba, so the phone held week 6 by the WNBA's hold window while held.ts ageMarks aged Ann's show mark to 6 by the NBA's, and the card read the season as over. The world now moves its games' league with --link (and takes --recent=<hours>: at a day on, basketball's 24-hour pace window counts the last week watched within minutes). The glance guards anyway: an end said while a begun game of it is held on the phone says "6 results hidden" beside Show all, never who won (sportGlance; a points race too). (2) **Bo's page** "You won · 28 categories won, 25 lost, 1 tied" (game-glance.ts catsTally; roto its roto points), never "0 points". (3) **The reveal at the end** (101ff8df, 54255145; impeccable critique): the week that ends a game says how the season ended: head to head under its week ("Took 6 of 9 · Bo won the season · you finished 3rd"), a table game as its headline ("You won the season" over "145.3 points ahead of Bo"), never "Still 1st" (episode-view.ts seasonEndWords, RevealPart.ended); a sport's cover says "Results from", never a show's "Last time on"; the ladder's numbers in num's format ("1,023.9"). The shooter's show-<key> answers the reveal's ask and waits for it; --slides=N walks the slides. (4) **The season graph plots what decides it** (7028a3f5, the main session's call): race.ts raceMeasure, categories won for a season ranked by categories (Bo's line leads the season Bo won; it plotted matchup wins), wins by record, roto points; the Wins | Points switch only by record. **Letters:** categories' page end B, reveal final and end B; best ball's reveal at the end recorded for the sports side (its letters the shows'). **Left, in order:** (a) best ball's chip at the final: sports-cats-live.js has no football kind (add one on tests/fixtures/espn/nfl-401873105.json, then live-bb/door-bb on --games=bb --completed=4 --events=5); (b) head to head by points' door at the final and end and its bell mid and end: sports-cats-world.js needs the bench's `season` game (football/nfl, slate 4: Bench.resolve's 'season'), then the same stand-in; (c) a sport's game that ends gets no winner's slide of its own (reveal.tsx's finale beat is a show's: `out` place 1); the game slide now says the end, which may be enough. Noticed, not taken: the categories page's Wins | Points switch is gone for a categories season, so its matchup wins show only in the grid; the end's Home Games row for the winner says the record without "You won" (Bo: "28 categories won, 25 lost, 1 tied" beside the chip). No long checks: nothing scores differently (scoring-shapes --diff --ref=320b67ab: every read the same).

**Part 47 (2026-12-21):** **Best ball's last week; a head to head season's championship said as a matchup** (decisions.md 'Lane 6 (sports), part 47'; story https://claude.ai/artifact/HicX7hbPuHHD73UfeLAXNP): (1) **Best ball's chip and door at the final week** (a00f5007; impeccable critique): a week still being played gives each player's points so far (game-view.ts statsPoints, the whole line's; holdingsOf reads it: it said "–" beside a touchdown); a line leads with yards and touchdowns, live and behind alike (box-words.ts leadLine: "151 pass yds", never a QB's "9 CMP"; "3 targets", never "TGTS"). sports-cats-live.js has a football kind: the recorded Bills at Patriots (nfl-401873105.json) cut at 5:16 of the 3rd, its box's people the season's castaways by position (their own bench ids, so the lines at your moment find them), each side's defense a DEF; a slate's week relinks its one game; the bench's teams and the league state's tribes are kept and put back by `down`. Linking the castaways to their season rows (for numbers) moved the world's season totals (score.ts peopleOf reads a linked castaway by row), so the made-up players show no numbers. (2) **Head to head by points (S3)** (df426d5b; impeccable shape, then critique): sports-cats-world.js --games=season (the bench's NFL Season league, slate 4; playoffsBy 4 makes week 4 the championship with --events=5). The glances said a points race ("82 points behind Ann") and the chip "Tied 2nd" on a tie the seeds broke; now the head-to-head module's words through game-glance.ts matchLead/matchNow: "The championship · up 1.9 on Ann" beside the place on the watch along's row and Home's Games row (results.ts passes `match`); the door's card the title game's two sides over the season by record (live-view.tsx MatchHere); a tie the table broke by rule isn't one (modules.ts tiedWith, head-to-head and categories only). The bell: the week that seeds the playoffs "you play Ann for the title" / "out of the playoffs" (game-push.ts weekResultPush `next`), a week against the middle "You lost to the middle" (never "Bottom half": one push expectation moved on purpose), the end by its championship "Ann won the championship · beat you 151.8 to 142.9". **Letters:** none changed (best ball's and head-to-head's are the shows'; the sports frames recorded). **Left, in order (the main session's word, 2026-12-21):** Ann's held page at the end: (a) "The championship · Next game Tue" beside a title game already played (a finished game never says next); (b) "Set Wk 4's lineup" after the lock; (c) two Show controls on one page; (d) Home's On TV "Nothing of yours on this week" while the championship was live; each a unit case and a before/after frame. Then: Cy out of the championship and holding scores, his door doesn't say he's out; the grid's next thin views on the big 4. No long checks: nothing scores differently (scoring-shapes --diff --ref=2f9e24f0 and --ref=a00f5007: every read the same).

**Part 48 (2026-12-21):** **Wrong states on the Season league's championship and end; a held seat's door** (decisions.md 'Lane 6 (sports), part 48'; story https://claude.ai/artifact/4n6nXAKSyWrHhKc31E3U7J): (a) and (b), Ann's held page saying "The championship · Next game Tue" and offering "Set Wk 4's lineup", were **the world's, not the product's** (e38e8080). sports-cats-world.js --recent measured the clock from a slate week's first game, so week 4's last two games were final but started a day after the clock (part 47's "Tue 6:58 AM" was week 4's game 3, not week 5's). With all of week 4 past, the page reads "The championship · Wk 4" and offers no lineup. (c) **One Show a page** (e38e8080): this-week.ts weekShowOf. The page's yellow reveal while a week waits behind your mark; the card's outlined "Show Wk N" only where the page draws no reveal (game-week.test.js). (d) **Home's On TV** (7345a5aa) was the product: the row leaves sports out (they're on the scores strip under it), but its empty words said "Nothing of yours on this week" above Bo's live championship. Now guide.ts onTvRow (the row's cards and words in one read) says "No shows of yours on this week" when a sport of yours is on this week (guide.test.js). (e) **A held seat's door** (286be3da; the decision: your matchup and season through your mark are yours, the week's points aren't): head to head's door held shows Cy "3rd of 3 · 0 wins, 3 losses · Out of the playoffs · Ann and Bo play for the title" and the season by record. In the title game it shows the round, both sides by record, then "Points show when your clock reaches the final". game-glance.ts matchNow `held` drops weekLive; live-view.tsx MatchHere held; the fold line's place by record stands held (sports-game-glance.test.js). **Letters:** none changed (the frames recorded, p48/*). **Noticed, left:** Home's Up next hero says "Tue 10:11 AM · All set for Wk 4" while the championship is live on the strip under it (the redesign lane's "never All set" rule, and Up next naming a later game of a week under way: the main session's to route); the bench's made-up players read "A. Alvarez" on the page's matchup table (an initial: the bench's generated names, no numbers). **Next:** the grid's thin views on the big 4 (door, reveal, bell, chip). No long checks: nothing scores differently.
**Part 49 (2026-12-21):** **The Betting pool (sp-bank) on the big 4's thin views, then two of its noticed items** (decisions.md 'Lane 6 (sports), part 49'; story https://claude.ai/artifact/7s3912jRTyN2859u1XG8FW). The bank module's watch along chip, row, door and bell were all missing on sports, so a Betting pool read as a Prop sheet (redesign-map-world.js --bank: Bills at Chiefs played, Eagles at Jets on, Cowboys at Giants to come; 500 to bet on the total, the margin, the top passer or a ticket). (1) **The watch along** (057fb585): matchup-couch.ts carries the bank (its questions, everyone's bets you may see, the top player's provider ids); bank-view.ts settles each bet at your moment (an Over once past its line, the rest at your clock's final, the engine's verdict first) and says it. The chip says "250 riding", then "Bank 550" (it said "Tied 1st" at 500 each); the row "250 riding on 3 bets", then "Bank 550 · up 50", over a chip a bet; the door your bets a line each with each stake and what it did ("100 on", "+50", "−100"), everyone's bank only once one has moved (it drew a table of 500s over an empty "Your calls"); the recap "Bank 550 · up 50" at your moment (it said "All 3 tied" while the server held the bank at 500). (2) **The bell** (057fb585): game-push.ts bankPush, "Jordan won the Betting pool on Bills at Chiefs" over "Your bank 550 · up 50 · tied 2nd of 3"; held "Results ready: …" / "Your bank is hidden" (it said "You were wrong: Under 47.5"). (3) **The rows** (948c9de9): game-glance.ts bankGlance on the league's Games tab, Home's Games sheet and sports rows, "3 bets · 250 riding" ("· under way", "· score hidden"), at a final you've seen "Bank 550 · up 50 · tied 2nd" (it said "Your pick: Under 47.5"); the finished row "Bank 550 · up 50 · Jordan won · you 2nd" (it said "2 of 3 right · +550"), held "Your bets: 3 · 250 riding". (4) **The main session's two from (3)'s notice** (9a255265): an athlete in a result is surname and number (game-glance.ts athleteWords: "Mahomes #15", "Cook III #4"; the results rows, Pick a few's glance, the bell's pick words; results.ts carries the roster's number), the suffix kept as surname() keeps it; a Betting pool's bets left out of "Your picks this season" ("3 of 8 right" became "1 of 5"). **Letters:** none changed (the bank module is the shows' too; the sports frames recorded, p49-*). **Noticed, left:** the chip's word is the game's first word, "BETTING"; an Over coming true mid-game has unit cases but no frame (the world's live game never passes its line); the recap's badge says "You: 2nd of 3" where the place is shared (recapStanding's rule below 1st). **Next:** the grid's thin views on the big 4: weeks-won (sp-weeks, Weekly high score: every view M), head to head pick'em (sp-h2h-pickem), the lineup's bell and reveal at the end. No long checks: no engine, rulebook or scoring change (scoring-shapes --diff --ref=d9d8f34a and --ref=948c9de9 every read the same).

**Part 50 (2026-12-21):** **Weekly high score (sp-weeks, a season won by weeks won) on every view, then weeks as one rule** (decisions.md 'Lane 6 (sports), part 50'; story https://claude.ai/artifact/XfLjbTd7NQ1WsgavNrctWu). Every view read the gallery's Weekly high score as a points race (sports-cats-world.js --games=weeks: the NFL Season league ranked by weeks, slates of 4; sports-cats-live.js --game=weeks for a live Week 5; the explorer now connects a stats game ranked by weeks). (1) **The rows** (2b3a9f7a): results' seats carry weeks won; Home's row and the league's Games tab "2nd · 1 week won · 2 behind Ann" (it said "2nd · 92.8 points behind Ann"); an outright winner "You won · 3 weeks won". (2) **The watch along**: while a week is counted, its race (game-glance.ts weekRace: each seat's total less its scored weeks), the chip "1st", the row "Up 1.9 on Ann this week" (it said "536.9 episodes won · 92.8 behind Ann", the season's points read as weeks); the door this week's points ranked, "1st this week", over "Season · 1 week won · 2 behind Ann" (it listed season totals); between weeks the season in weeks (weeksLead/weeksSeason); held behind live unchanged. (3) **The bell**: "Week 4 · Ann won the week" over "Weekly high score · you scored 142.9 to Ann's 151.8 · 1 week won · 2 behind Ann" (it said "You're 2nd"; results' week carries who won it, `top`). (4) **The page's graph** plots weeks won. (5) **The reveal** (the shows' slide too): "You won the week" over "1st · 3 weeks won", the ladder each one's weeks ("3 won"; it said "Still 1st · 92.8 points ahead of Bo"); a show's "Sam won the episode" (W15). (6) **One rule** (d490cfc4, the main session): seasonRaceOf plots weeks or episodes won for any game whose squares carry `won`, shows included (W15's page draws no race; a show's Standings race and the reveal's season race say "Episodes won"). **A leak checked, not one:** Home's row once counted Ann's Wk 4 while her page held it; both read the season's mark, and GET /api/sports/held's ageMarks aged it past the NFL's hold window between the two reads of one shot run (inside the window, --recent=2, both say "1st · 2 weeks won"; frames p50-held). **Letters:** none changed (weeks-won is the shows' module; the sports frames in its notes, p50-*). **Noticed, left:** a page loaded before /held ages a mark shows the older state until it reads again (staleness past the shield's window, not a spoiler); the door's fold line "9 of yours on it · 65.4 points" sums your players on the game, bench included, beside this week's 55.1; W20's reveal slide (Tribe Lineup) says "Still tied 1st · 1 point behind Jordan" with Jordan 1st on 29.5 and you on 28.5 (the redesign lane's); "0 weeks won" for a seat with none. **Next:** head to head pick'em (sp-h2h-pickem), then the lineup's bell and reveal at the end. No long checks: nothing scores differently (scoring-shapes --diff --ref=43fae963 and HEAD every read the same).

**Part 51 (2026-12-21):** **The Head-to-head pick'em (sp-h2h-pickem) says its matchup on every view, after a join bug that put everyone on a bye** (decisions.md 'Lane 6 (sports), part 51'; story https://claude.ai/artifact/T3CrDU2Tjg6Tqe4gt2ejwJ). The football week with the gallery's Head-to-head pick'em on this week's slate (redesign-map-world.js --h2h: alex, riley, jordan and sam, each with the week's Pick'em picks; the explorer connects no answers game on a sport, so the witness is the real routes). (1) **A join bug** (9e92e217): joining by code (join-league.ts) never kept the new seat in the head-to-head schedule (MatchupLogic.settleSeats ran only in withLeagueLock); a game whose answers live outside its state gets no later write, so only its maker was ever kept and every seat's week read "A bye · Nobody to play" with four in. Kept on the join's own write now (answer-matchups.test.js). Production: an answers head-to-head game whose seats joined by code keeps its old seat map until its next write, which keeps them from the first week still to play. (2) **The rows** (7a67f0a0): Home's row, the Games sheet and the league's Games tab "Down 2 to Sam" once a pick has settled (results.ts: this week's right picks a seat are the matchup's race, match.live, never a table by them; it said "4th · 1 point behind Jordan"); before the week "All 7 picked · against Sam", begun with nothing settled "Playing Sam · under way", a begun final held "2 results hidden". (3) **The watch along**: the chip "Down 2" and row "Down 2 to Sam" at your moment (watch-yours.tsx atYourMoment from the week's share; they said "4th" and "No games yet"), the week's end "You beat Sam · 3 right to 2"; the door the week against Sam (WeekHere `against`: "Down 2 to Sam · 0 right to 2", each game a line, Sam's face on the team Sam picked, faded once wrong) under "No week decided yet" (it said "1st of 4" and each side's 0-0 where the week's score goes). (4) **No place before any week is decided**, points head to head too (game-glance.ts matchLead: the chip the race, else "–" with "Sam next" or on the watch along "Playing Sam"; the door's season list without places). game-glance.ts raceWords/raceAt/raceEnd. **Letters:** none changed (head-to-head is the shows' module too; frames p51-*). **Not shot:** the bell and the reveal at the week's end (--phase=over, next part), and the held door after (its words: "Against Sam · 2 hidden", each held final "Hidden"). **Noticed, left:** the game's page shows two dashed boxes under the opponent's face (the lineup slots of a game with no lineup) and "0–0 · 0 for" in its Week by week (points for, in a pick'em); the door's fold line "9 of yours on it" (part 50's) still open. **Next:** the head-to-head pick'em's bell and reveal at the week's end and its page, then the lineup's bell and reveal. Long checks (9e92e217 changes who a head-to-head schedule keeps), at 7a67f0a0 against 16b12bc2: golden.js 118 games and 14,140 reads every one the same (Below Deck 11 and 12 couldn't start a game in this lane's database, as before); blind.js run --bots The Challenge 41, 125 games, 124 played through (its one problem BACKLOG 571's trivia bot; the run stops at The Challenge 40, not loaded here); season-forward's rehearsal on prod-2026-12-20, every invariant holds, no read differs. The 12-20 backup has no answers head-to-head game (one head-to-head game, a lineup's, no seat missing): 9e92e217 rides with release 2.

**Part 52 (2026-12-21):** **The Head-to-head pick'em's week is told, revealed and listed as picks right; pick chips never cut a surname** (decisions.md 'Lane 6 (sports), part 52'; story https://claude.ai/artifact/LSmHiHfLCBLZntSiZ8eX3e). (1) **The bell** (9657e5f7): game-pushes.ts skipped every season-long game of picks, so the pick'em's week was never told; head to head on picks now goes through tellWeek: "Week 12 · You beat Sam" over "Head-to-head pick'em · 6 right to 4 · you're 2nd", held "Week 12's result is ready" (sports-push-check.js --games=h2h on --phase=over). (2) **Picks right, never points**: MatchupLogic.byRight (a game of questions alone, a point each) puts `right` on MatchupView, read by match-words (MatchIn.right), results (WeekGame.right) and the page: the reveal "You beat Sam 6 right to 4" (it said "by 2"), the plate "Wk 12 · Beat Sam · 6 right to 4" (it said "6–4"), Week by week "1–0 · 6 right" ("0 for"), the week's block, the glance's fact, the rules "more picks right that week wins it" (describe.js). The reveal's first week decided says the place alone ("2nd", it said "Down to 2nd" from everyone's 0-0); its night beat says "Week 12's games" ("Episode 12's games"). (3) **Between weeks**: the glance read last week's finals as this week under way ("Playing Jordan · under way"); results.ts gives GlanceMatch the next week's games, so it says "2nd · Jordan next". No dashed lineup slots under the opponent of a game with no lineup (this-week.ts). The Games sheet keeps a sports row's place beside a due move (start-game.tsx), as a show's row does. (4) **Chips** (the main session, from the user, 21ae01bc and 42e09cda): the watch along's pick, leader and team chips set the surname alone on line 1, never cut, a named size down from 9 letters (text-detail, text-badge), the number leading line 2 ("#26 · RB"), the team dropped past 12 characters (game-glance.ts chipLines). **Letters:** none changed (head-to-head is the shows' module; the chips are the watch along's). **Not done:** the chip check on the big 4's 10 longest real surnames each, three across at 390 (the redesign world's names are short: its before frame shows no cut); the reveal's after frame still shows the dot dropped in 21ae01bc (not reshot); the held door (alex held: "Against Sam · 2 hidden") and the main session's three door items (12:35 PM note: your pick as your face, "Sam +1" for "Wrong", the record line). Checked on master, not fixed here: GAME-NIGHT (9f637a50) and the Over/under slash (chip-word.ts) come with the merge. **Noticed, left:** the watch along's tabs at 390 show CALLS cut at the right edge (the main session's sliver item; not judged here); "Your answers" lists teams by full name ("New York Jets, New York Giants, ..."); "+1 · Next game locks" on Your call; "STARTING · 40 min behind" over "UNDER WAY · NO PLAYS IN YET" with an empty field (the empty-court item). **Checks:** tsc, eslint (style baseline) on touched src files; the sports unit set 1,140 pass, 1 skip (new cases in answer-matchups and sports-game-glance); scoring-shapes --diff --ref=b8a31e1a every read the same. No long checks: no score moves (byRight is a view; the walk and its points are unchanged); the rules' words change only for head to head on one-point questions. **Next:** the chip check on long surnames, the door's three items and the held door, the lineup's bell and reveal.

**Part 53 (2026-12-21):** **Pick chips keep the team; a surname is the roster's last name; the watch along's tabs say how many more** (decisions.md 'Lane 6 (sports), part 53'; story https://claude.ai/artifact/DiMomDLczj9RF7xErQfCcX). (1) **Chips** (c283b3c2, the main session's rule): line 2 drops the position first, never the team ("#87 · PHI"; hockey keeps both where they fit, "#6 · D · PHI"; game-glance.ts chipLines). **The check** (scripts/dev-test/chip-surnames.js, reusable): `names` reads the big 4's 10 longest real surnames each from ESPN's rosters (`--from=app` what this database's seasons show), `shoot` puts them on alex's three Pick a few picks three across at 390 and fails on a cut or a taller chip: 40 of 40 whole, the team on every one; a third chip shows 18-69% before the row scrolls (a scroll, not a cut). sports-types-shots.js records a watch along's chips (name, line 2, box, share in view). (2) **Tabs** (cad64013, the main session's sliver item): past the strip's room "+N" sits over the fade (a tap scrolls them in) where a lone colour square read as nothing; a tab half in view or more isn't counted (chip-word.ts hiddenPast). Shot on the sports and the show watch along ("+4", "+9"; the show's look otherwise the same). (3) **Surnames** (d7ee1613, the main session): "John Michael Gyllenborg" showed "Michael Gyllenborg". surname(full, last) prefers the provider's last name with what follows it; ESPN's lastName read from the roster, the box score (each big-4 readBox) and the leaders (kept through live-proxy.ts); migration 0488 season_cast.last_name, written at each roster read, stamped per read (cast-props.ts castLast) onto the cast faces, the answers' faces, the roster route and the matchup players; castName prefers it. Production heals at each season's next roster read (about two days for the NFL, NBA and NHL; MLB at its next fill). **Letters:** none changed. **Not done:** the door's three items (12:35 PM note: your pick as your face, "Sam +1" for "Wrong", the record line) and the held door; the head-to-head reveal reshoot (--phase=over, show-h2h --slides=3); the lineup's bell and reveal. **Noticed, left:** string-only surname sites still use the old rule until their inputs carry the last name (game-glance.ts answerOf and athleteWords, leaders.ts short, this-week.ts, plate-parts.tsx; bracket.tsx parked); the chosen tab's right edge takes the strip's fade when the count sits beside it; "UNDER WAY · NO PLAYS IN YET" over an empty field on the live Eagles at Jets (the empty-court item); "Your answers" lists teams by full name (part 52's). **Checks:** tsc, eslint (style baseline) on touched files; the sports unit set 1,142 pass, 1 skip (new cases in sports-game-glance, game-name, sports-matchup-game, game-week); scoring-shapes --diff --ref=cad64013 every read the same. No long checks: nothing scores differently (a name's surname and a chip's words). **Next:** the door's three items and the held door, the reveal reshoot, the lineup's bell and reveal.

**Part 54 (2026-12-21):** **A head-to-head pick'em's door says whose pick is whose and what each game did to the race; the week's end and its reveal agree** (decisions.md 'Lane 6 (sports), part 54'; story https://claude.ai/artifact/Gamzrm3qSCJHnHMEa1XLK2). (1) **The door** (065f8695, the main session's 12:35 PM items): your pick is your own face as Sam's is (an underline read as decoration), every face on its team's top-right corner (yours on the home side's left met Sam's on the away side's right), yours just left of Sam's on a shared pick, a face fading once its pick lost; a settled game's word is its swing (game-glance.ts swingWords: "You +1", "Sam +1", "Both +1", "Neither"); before any week is decided "Your record starts when Week 12 ends, Thu" (recordStarts, the week's last game's day). Held: "Against Sam · 2 hidden", each final "Hidden", no face faded. BACKLOG 623's backfill header reword rides in it. (2) **The week at your mark** (14836628, found reshooting at --phase=over): held at Week 11 after Week 12's finals, the door said "Week 12" over Week 13's games; WeekHere and the record line now read the matchup's week (MatchupView.next.episode), "Your record starts with Week 12's results" when its games are over. (3) **The reveal** (e8d93b60; slide 3 confirms "You beat Sam 6 right to 4"): the watch along raced Week 12's picks against Week 13's opponent ("Down 1 to Jordan"; weekOpponent: the game's own week's opponent); the night slide said "No wins for you in 1" for the week's Pick'em alone (night-words.ts nightsHead: one game says its outcome by name, "2nd in the Pick'em"; shared reveal, only the one-game case moves); a week's picks read "AnsweredAnswered" in the 56 px box (week-pick.ts picksRight: "6 of 7 right", the box "6/7", RevealAnswer.short). sports-types-shots.js waits for a reveal's first slide before its --slides taps. **Letters:** none changed. **Not done:** the lineup's bell and reveal; the string-only surname sites (game-glance.ts answerOf and athleteWords, leaders.ts short, this-week.ts, plate-parts.tsx). **Noticed, given back by the main session to this lane (first next part):** the held h2h page shows two yellows (Show Wk 12's results keeps it, the YOUR CALL tag goes quiet); "Who wins? +1" doesn't say what the +1 is for ("Your pick · +1 if right" before, "You +1"/"Sam +1" after). **Noticed, left:** "UNDER WAY · NO PLAYS IN YET" over an empty field (the empty-court item, 5:35 AM note); the watch along's race at your moment reads the table's season totals, right only in the season's first week (a later week's race would count earlier weeks; check with a second week). **Checks:** tsc, eslint (style baseline) on touched files; the sports unit set with week-pick and reveal 1,171 pass, 2 skip, 0 fail (new cases in sports-game-glance, week-pick); scoring-shapes --diff --ref=323375d3 every read the same. No long checks: nothing scores differently (door and reveal words, a reveal read's answer words).

**Part 55 (2026-12-21):** **One yellow on the held head-to-head page, a call that says what it's worth, the lineup's reveal by surname** (decisions.md 'Lane 6 (sports), part 55'; story https://claude.ai/artifact/85hzZkdtvatk3tFbfea9nL). (1) **The held h2h page** (3029f47a, the main session's two items on part 54's page; redesign-map-world.js --h2h --phase=over, alex held): under the held week's Show (the yellow, the page's move) a due call keeps its plate, its YOUR CALL tag quiet (game-page/model.ts quietStrip), and a call on another week than the plate above names its own ("Wk 13 · Who wins?"); a call's points say what they're for (worthWords: "+1 for each one right" a week of games, "+3 if right" one call), never a bare "+1". A settled call leaves the strip; the door's rows carry the swing ("You +1"). Found in the same frame: the held Wk 12 plate said "First game Mon, Dec 28", Week 13's open picks' first game (this-week.ts ownWhen: a matchup's plate says only its own week's time). (2) **The lineup's reveal** (aa439f29; sports-cats-world.js --games=season --recent=2, Ann held at Week 3): the slide named starters by first name ("Devon", "Harper"); now the surname, never cut, a size down when long, the number under it (moves.ts faceLines over chipLines), from the read's stamp where the game's people are linked (episode-view.ts athleteOf), else the roster by name (faces.ts useCastNames, now with `last`). (3) **The lineup's bell**: the week told right both ways (Bo shown: "Week 4 · You beat Cy · 142.9 to 132.9 · you play Ann for the title"; Ann held: "Week 4's result is ready"). **Letters:** none changed. **Not done, first next part (the main session's word, 2026-12-21):** a sports lineup never gets a "Set your lineup" reminder (db/reminders.js reads airing show seasons only; pick-pushes.ts covers picks): owed only when the lineup needs you (an empty starter slot, a starter on a bye or ruled out, never set this week), once, about an hour before the first affected game locks, never after the lock or twice for one problem; "Your lineup · Kelce is on a bye · locks 1:00 PM", several "3 lineup spots need you · first locks 1:00 PM"; a holder on a delay gets it too (no score, no result); check-new-notify.js's pattern, db/reminders.js's show path unchanged; unit cases on when it's owed, a bell frame at 390. Then the string-only surname sites (game-glance.ts answerOf and athleteWords, leaders.ts short, this-week.ts, plate-parts.tsx) and the watch along's race at your moment (watch-yours.tsx atYourMoment reads the season's totals; prove with a second week). **Noticed, left:** the sports-cats world without --recent sits a day on, so the pace window marks Ann's week watched (her page showed Week 4, her bell "hidden": part 46's artifact); the bench's made-up athletes aren't linked to season rows, so no numbers there (real rosters carry them); a row's clash initial ("W. Brooks") stays where two read the same and no number tells them apart. **Checks:** tsc, eslint (style baseline) on touched files; the sports unit set 1,174 pass, 2 skip, 0 fail (new cases in game-page, game-week); scoring-shapes --diff --ref=c64154b7 every read the same. No long checks: nothing scores differently (strip and plate words, a reveal's names).
**Part 56 (2026-12-21):** **A sports lineup's reminder, only when it needs you; the surname sites take the roster's last name** (decisions.md 'Lane 6 (sports), part 56'; story https://claude.ai/artifact/RtNgvuLF53wLtA1a21xWvp). (1) **The lineup's reminder** (60c81bc9, the main session's word): src/lib/sports/lineup-due.ts says what a seat's lineup needs on its first open week (no lineup at all, none set nor carried in; an empty starter's slot, by its label; a starter on a bye or with no game; a starter ruled out, bot-logic.js ruledOut), each with its lock (a ruled-out starter's own game, else the lineup's next lock: the first game still to start among the seat's players); src/lib/server/sports/lineup-pushes.ts, from the hourly sports job, tells each in the 90 minutes before its lock, once a problem (key slineup:<league>:w<week>-<ids>:<lock>; a problem in a kept key isn't told again), never after; the bell drops it at the lock (notify-prefs.ts reminderHolds). Words (game-push.ts lineupPush, impeccable clarify): "Kelce is on a bye · locks 1:00 PM" over "Couch Cup lineup · Week 14"; several "3 lineup spots need you · first locks 1:00 PM", empties of one label counted. Dry check: sports-push-check.js --lineups [--empty=<who>:<n>] [--send]; on S3 at Week 5 less an hour only Ann (two short) is told, and a rerun tells nobody. Bye and out can't be shot on the sports-cats world (made-up athletes, no roster links): unit cases. db/reminders.js's show path unchanged. (2) **Surnames** (40615d70): a person's pick carries the roster's last name beside its number (results.ts lastOf), so the glance, the bell and the results rows say "Sturdivant #17" (athleteWords(name, number, last)); a single person's pick now says its number too; this-week.ts's starters on now or to come, and the stats table's rows (leaders.ts jerseysOf `lasts`), by the same surname. No frame: no world carries a two-word first name with a roster last name (unit cases). **Not done, first next part (the main session's word, 2026-12-21):** Home's hero says "All set for Wk 5" while Ann's Week 5 lineup has two empty slots: she's held at Week 3, action-items.js reads her at her mark (GhostLogic.viewFor → rewindTo drops gameStarts past mark+1; currentEpisode there is Week 4, locked). Where a game's locks are the real calendar's (rule 2), what's due reads the open week from the live state as the reminder does ("Set your Week 5 lineup · 2 empty slots · locks ..."), never "All set" while something live is due; one due rule for the hero, the strip and the reminder; spoiler-safe (week, slots, lock; a starter ruled out is roster news); own-pace games whose locks move with the mark and shows unchanged; unit cases both sides; keep it in the due rule (Home's files are lane 7's too). Then the watch along's race at your moment (watch-yours.tsx atYourMoment; prove with a second week). **Noticed, left:** the matchup panel's hurt plates (plate-parts.tsx PlayerPlate) name the provider's injured by its own name, with no roster row for a last name. **Checks:** tsc, eslint (style baseline) on touched src files; the sports unit set 1,186 pass, 2 skip, 0 fail (new: sports-lineup-remind, cases in sports-bank-view, sports-week-live); scoring-shapes --diff --ref=60c81bc9 every read the same. No long checks: nothing scores differently (a reminder; names in words).

**Part 57 (2026-12-21):** **One due rule for a sport's lineup, on Home, the strip, the game's page and the reminder; a head-to-head race counts this week alone** (decisions.md 'Lane 6 (sports), part 57'; story https://claude.ai/artifact/7Y4o8joEic4QkNAvBfuehv). (1) **The due rule** (45956890, the main session's word). The cause was wider than Ann being held: your moves read a state without the season's box scores, whose current episode is the first with no results stored, so every sports season past Week 1 read as locked and nobody, caught up or not, was told on Home. Part 56's rule is now src/lib/sports/lineup-due.js (CommonJS; .d.ts beside it): the first week still open by the real locks, on the live state, else the first whose games aren't listed yet (due with no lock). action-items.js's sports lineup item is its answer (`needs`), game-view.ts carries it as `lineupDue`, lineup-words.ts says it ("Set your Week 5 lineup" over "2 empty slots · locks Mon 10:45 AM"; "Fix ..." when it's full but a starter won't play), server/sports/lineup-stamp.ts stamps what it reads. Empty slots count only as many as the bench could still fill. A held seat can act on it: the moves sheet opens the open week's lineup when its own week is locked (own pace too: the lineups route takes a sport's week past the seat's mark), and a full one keeps "Change your Wk 5 lineup". The reminder says "slot" now. CARDS_FORMAT 21. Walk: scripts/dev-test/sports-lineup-due-check.js [--own]. (2) **The race at your moment** (2af1f162): proved on a second week first (redesign-map-world.js --h2h-last: a 0 to 2 week read "Down 1 to Jordan" with last week's 3 to 2 in it); moment-table.ts weekRaceAt counts the week alone; the door counts the game on your screen as it stands, as the chip over it does ("0 right to 2 as it stands"); a lineup's head to head at your final says the server's matchup. **Production** (the main session's question, counted read-only on the 12-20 backup): no sports game there has a lineup to set (26 live sports games, all picks or questions), so (1) reaches nobody yet; it wasn't tried on release-prep. **Noticed, left:** a head-to-head pick'em's page mid-week says "Next: Week 12 · Airs Mon 12:16 PM", a time already past and a show's word (game-page/model.ts stripOf's last line); the lineup sheet's tiles name athletes by first name on the made-up world ("AVERY A."), which has no roster links, so check it on a real roster; a lineup's head to head behind live at the final (the second half of (2)) has no frame, no unit case. **Checks:** tsc, eslint (style baseline) on touched files (src/lib/game/formats/format-timeline.js has one error of its own, untouched here); the sports, hub and moves tests 1,366 pass, 2 skip, 0 fail after (1), the sports set 790 pass, 2 skip after (2); scoring-shapes --diff --ref=88a90b13 every read the same after (1). No long checks: nothing scores differently.

**Part 58 (2026-12-21):** **A week stands as it did at your moment behind live; the phone reads ESPN itself when ESPN refuses the server; a lineup's sheet says who's out** (decisions.md 'Lane 6 (sports), part 58'; story https://claude.ai/artifact/Ako4yM8NiQ2XpHpRcn2nSC). (1) **A read at your moment** (8c9aa5af): `?at=` cut only games still being played, so a game final live was told whole to someone at its 2nd quarter, and one played after their moment too (categories since part 43; a lineup's matchup at its final). moment-read.ts toldAt says how each game is told (still to play, whole, cut from its plays), live-lines.ts asks a final's summary again to cut it, score.ts gamesFrom takes `at`. A lineup, best ball and a draft read there now as categories do (readsAtMoment, viewAtMoment), so part 33's gap is closed: the row, the door and the recap say the matchup at your play, and the week's result once it's decided (game-glance.ts matchHere); on the watch along of a playoff game the chip is the race, not the season's place. Unit cases tests/sports-at-moment.test.js; witnesses sports-cats-live.js --over --later, sports-at-read.js. (2) **ESPN refusing the server** (73b9ed77, the main session's; HOSTING.md): refused at both addresses the server is quiet for an hour and says `refused`; only then src/lib/sports/direct.ts asks ESPN from the phone. tests/sports-direct.test.js, check-espn-direct.js at 390. (3) **A sport's week under way** (06eef024): the game's page never says "Airs" on a sport, nor a time gone by (stripOf `sport`, `tells`). (4) **The lineup sheet on a real roster** (af8fcd7a, 90ea76a7 and the next commit; sports-draft-fill.js runs a draft whole): surnames with numbers, not "B. Purdy"; "Episode 12 · locked at airtime" over an open lineup gone; Out, Suspended, Questionable beside the name on the sheet and Out in the matchup; "You're set" never over "Fix your lineup"; a ruled-out starter has no projection and counts for none of a total (projections.ts sitsOut); nothing "Set" before the draft. CARDS_FORMAT 22. **Next, the main session's 5:10 PM list** (notes.md), none started: an own-pace sports game for someone with holding off opens and scores live (found so far: season-games.ts liveAt and guard.ts readSeenThrough hold a catching-up seat by its lateJoin whatever its owner shows); what a skip passes counts as seen; two alike bell lines name their game; the hockey draft room by the scoring stat (after live-test-nhl is merged). Then the grid's thin views, not reached. **Noticed, left:** a week's Pick'em behind live still counts every other final you've seen, not only those over by your moment (part 34's rule, right for someone who shows everything, but not what a lineup beside it does); at a title game's final nothing says how many starters are still to play; "Under way · last game Thu 8:20 PM" can read as last Thursday; "More than 44 points?" is answered "Under 44.5" on the league's Games tab; a held page says "Wk 11 and 12 are waiting for you" while Week 12 is still on; while ESPN refuses the server, a lineup's live points stand still (the server counts them). **Checks:** tsc, eslint (style baseline) on touched files; the sports, hub and moves tests 1,373 pass, 2 skip, 0 fail; scoring-shapes --diff --ref=fce38b99 every read the same. No long checks: a read with no moment is worked out as before, and nothing scores differently.

**Mid-game calls, the design round (2026-12-21):** calls that come up by themselves during a game, mocked three ways over the real watch along on Cowboys at Rams (401873136), waiting on the user's pick (which look, how many a game). Everything is in docs/design-round/midgame-calls.md; story https://claude.ai/artifact/9eRXh33fGBz29DS5BkG7QR. Recommended: A, a lower third hung under the field, landing in the strip's row (C) to be watched, C's row asking on a phone with under 280 px of chat. The lab is dev only (src/new/dev/midgame-lab, `/midgame-lab?page=live&league=&event=&look=third|chat|strip&phase=...`; shots and clips by scripts/dev-test/midgame-lab-shots.js and midgame-lab-film.js on real-game-world.js's couch). Its question maker is proved on 2025's 272 games and this week's 15: 8.2 a game, yes 52% of the time, each answer's chance known. A first version for the user alone is on midgame-v1 (call-prompt.ts): one picker, so the round's rules move there after the pick, never a second. **Left for the build:** one count for the Calls chip and the tally; a player who leaves the game calls it off; never while the chat's input has focus; makeSpec needs a drive's yes or no and a total counted from what's there. **Later:** points on a call, 200 a game (the user's idea; the odds are ready for a drive's endings). The "next drive" team names are midgame-v1's commit, brought in by the main session. Part 60's Left list comes after the build. **Since (2026-12-22):** picked, built (docs/design-round/midgame-calls-build.md) and merged here; the lab and its scripts are gone, and what's left is 643.
**The live test of 12-22 (7 to 11 PM; Raptors at Wizards 102–109, Kings at Wild 9–3):** story https://claude.ai/artifact/7cP1tzxEKYFGS5PaJpjByX. Alex live and showing
scores, Sam holding and 20 minutes behind, Casey in no game; five games a matchup and the week's Pick'em. **It worked, after fixes:** every draft point matched the box score by hand
(seven players), every Squares pay matched ESPN, "Starters" was right three minutes after the tip, and no page opened on Sam's phone was ahead of Sam. **What was wrong, fixed as it went**
(b85d5f6df to 073349111; unit cases on the ones that are a rule, walked on a phone for the rest):
- *Telling too much:* going behind on a game you'd watched live left its score on every card (86108f053); a held page changed its words at the final, which says there's no
  overtime (da4914f8c).
- *Stuck:* reaching the end told the server with a request that leaving the page cancelled, so the phone had the score and every page still hid what it settled (da4914f8c).
- *Wrong:* hockey's points (goals and assists) read 0 for everyone in Pick a few, all night (073349111, full-lines.ts); a matchup named from another league's team ids (73c820728);
  "0 of 5 right" over a draft and Squares won; "Everyone in this game · 530"; a pick'em made part-way counting games already over (CARDS_FORMAT 30, 31); the bell's dot over an empty list.
- *Unsaid or unreadable:* who's out, who didn't play, names cut on the draft's plate, four games' words in one row, "Tied 1st" before anything had been counted.

**The live site has these too:** 86108f053, da4914f8c (scores.tsx is the one that matters), 073349111, 73c820728's game-names.ts, a91a599a7's notify-prefs.ts, and part 65's 3a6c9c274. What's left is 680.

**Part 65 (2026-12-22):** **What a phone keeps, brought up to this branch; the bell waits for someone behind; a game over leads with who won it; twelve people** (decisions.md 'Lane 6 (sports), part 65'; story https://claude.ai/artifact/R7SiaTD9AynufNbhxdTE5q). **(1) Kept pages.** Nine kept reads answer in another shape than release 2.1's and are numbered 2 (kept-pages.ts). `scripts/kept-shapes.js` and tests/kept-shapes.test.js fail when a kept read's type changes and its number hasn't. Migration 0496: a game taken to your own clock behind live is hidden again, so every phone forgets what it kept. A game's week (`episode-games`) and Home's live numbers (`matchup-game`) are kept too: Home had waited a whole read for them. check-kept-pages.js takes a sports world and has a behind-live part. **(2) The bell.** A final isn't told to someone behind on it, not even that it's over, till they've caught up; at 9 AM their time the next morning it says it's there to see (`safe.wait`; game-pushes.ts heldOn, pushWaited; notify-prefs.ts; check-bell-waits.js). Away over 15 minutes, you're where you left it there too, and under Welcome back until you say: opening the watch along had moved your place on while it asked. **(3)** A sport's game over: who won it, large, and you beside them. The recap has Plays and Stats once. In More picks your wrong answer fades and keeps its white rule, as a losing side does. **(4) Twelve:** the redesign lane's people-named.ts, copied as it is, on every sports view: who picked each side by name, six rows with you among them, a season's table in its own order. It put you 4th of twelve when you were 7th; the live version does the same to anyone below 4th. Worlds: sports-twelve.js, sports-cats-world.js --people=12. **Left, in this order:** (a) the reveal's ladder leaves you out past 6th: the redesign lane's fix is in reveal-slides.tsx (dca6325d) and comes with its merge; look at a sport's slide once it's in; (b) the recap opens on Plays with the couch's games first and the plays under them; (c) a champion's W–L in the season's table stops at the playoffs, under squares that count them. **Noticed:** someone who shows scores sees "Started 8:12 AM" on Home's kept strip until the scores land (sports-scores isn't kept, on the live version either); "1 point behind Jordan" names one of several level above you (the redesign lane has that line).
**Part 64 (2026-12-22):** **Watching late never tells you how it ended; a categories week says what it counts; a check that compared nothing fails** (decisions.md 'Lane 6 (sports), part 64'; story https://claude.ai/artifact/8a7ffmMp7CBX6UmtzJktw2). **(1)** 676: the server reads your place on each watch along (places.ts `momentsIn`). For someone who shows scores but is behind, a game scored by stats counts the game at their moment, and picks and Squares wait as a holder's do, on the page, a tap on a name, the rows, a player's log and the couch's standings, cards on or off. check-season-behind.js and check-picks-behind.js. **(2)** golden, blind, season-forward, real-leagues-same, compare-totals, scoring-shapes --diff, cards-proof and cards-clock fail when they compared nothing (scripts/dev-test/proved.js); a rehearsal from a backup past the finale is refused and names the ones with episodes left. **(3)** A categories week as it's played: how many each side is taking, the strip, what the last week asks, each player's line (they had none on any screen), each week's count in the season's squares. The watch along's final says the score and your place once. A sport's bye is a bye. **(4)** The grid's six open sport cells: 0 left but the bracket's eleven, a tour's and parked. A Prop sheet whose score is held shows your own answers where its table of dashes was (held-sheet.tsx). **Left, in this order:** (a) walked off with the clock running, your games stay where you left them, but the bell still tells the final once that clock would have reached it (places.ts `behindOn`, part 33's rule): should it wait too? the main session's call; (b) a season over leads with a large "You" and says who won small; (c) the recap's Plays and Stats are offered twice. **Noticed:** a week you're behind on leaves its other finals out of "Your picks this season" until you're there; a bench season's rules say "contestant" for an athlete (its show has no word of its own; not checked on a real sport's league); the shared Postgres ran out of its 100 connections with six lanes on it, which reads as "Couldn't load your couch".
**Part 63 (2026-12-22):** **A player who never played calls the question off; one game has one name; a page opened from one game shows it first** (decisions.md 'Lane 6 (sports), part 63'; story https://claude.ai/artifact/U5Rxxoa7U5gWnRsvF6dQga). **(1)** The void rule (answers.js standingIn): a question that names a player who never got into the game is off for everyone, and says who ("Called off · Hurts didn't play") on the lists, the matchup, its page, the watch along and the bell (its fold counts it neither way). Who got in is kept with the final (`sports_events.shape.played`): football's off ESPN's own list of the game (espn.ts readPlayed: a `statistics` link, on lists where `valid` agrees with it), the NBA's, NHL's and MLB's off the box score. A final kept without it settles as before. CARDS_FORMAT 29. **(2)** A question's page never tells how a game ended while your phone's clock is behind it. **(3)** "Week 12 picks" and "Who wins the 1st half?" on every screen. **(4)** The reveal's last button is the app's yellow, shows too; 675's four are done. **(5)** `?on=` for a lineup, best ball, categories and a whole team (on-this-game.tsx: the game's score, then yours in it, the bench last), and a head-to-head pick'em's page has its week and its race either way. **(6)** The recap's card at a season's end says what yours did; the draft room's season number under a projection is "21.1 a game so far"; a lineup against the others' middle leads nobody. **(7)** Categories' last week says what it asks of you before it begins (MatchupLogic.pairsAt); roto has no place before a game. **(8)** The grid's sport cells: 42 open here (50 by the redesign lane's count, before the merge) to 17 (categories 3, slate 1, squares 2, bracket 11, a tour's and parked). **(9)** "Expected to start" seen on tonight's real NBA and NHL games; hockey's "ACTIVE" badge on everyone is gone. **Tonight's live test:** [design-round/live-test-2026-12-22.md](design-round/live-test-2026-12-22.md). **Left, in this order:** (a) 676 below; (b) categories: the final week's stake under the faces on its page (it's below ten pairs of names), and on the watch along's chip; (c) the watch along at a final says the score twice and the place four times (the strip, the recap's card, the header); (d) a mid-week reveal of a week's picks isn't shot. **Noticed:** College football's list can't say who sat, so its questions settle as before; a football final kept before both lists are out has no `played` until it's read again a day on, so a question could go from right to called off then; "You sat out Episode 5" can still be said on a sport's reveal (episode-view.ts, a bye); the season grid's record for categories (32–20–2) sits beside week tiles without saying it counts categories; previews leave zt-gb rows in the lane's database, which game-spec.test.js then reads (`node tools/gameplay-bench/live-db.cjs down-all`).
**Part 62 (2026-12-22):** **Nothing chosen is a white block; players' numbers on the lists; a season's first weeks; the last week, then who won** (decisions.md 'Lane 6 (sports), part 62'; story https://claude.ai/artifact/2Li5qCL3zQeupFLWUuebY4). **(1)** Part 61's changes have their frames; two needed fixing: the draft's last page (one yellow button, no tag, everyone's number) and a whole team's reveal (it reads as a lineup now: surnames, each one's points; team-episode-breakdown.ts wholeTeamScores). **(2)** Every chosen thing on a sports screen is the `chosen` lift: the draft room, the Players tab, the leaders' spans, the watch along's clock, Watch from and the recap, Make a game, a call's answers, the league's chat threads. **(3)** The Players tab ranks on what's been played under three games in, and before anyone has played shows last season's, said so over the list (leaders.ts seasonShown; `&last=1`, the Players tab alone). **(4)** A pick on a player's yards says "58 yds so far" on the league's Games tab, Home and the Games sheet (results.ts `stat` and `of`; the matchup's own read, asked only while such a game is on and you see it: sports/results.tsx useLiveYards). CARDS_FORMAT 27. **(5)** A season's last week on the reveal says the week ("215.3 points", "The most this week"), its end slide who won (modules.ts lastWeekWords); Skip goes back to the game (not seen in a browser). **(6)** The watch along at a season's end: the chip Won or your place, the row and the recap's card who won and by how much (game-glance.ts endedLead); a team's game never says "5 results hidden" under it. **(7)** Who's expected to start, for the NBA, NHL and MLB too, off ESPN's depth charts (sport.ts SheetShape `charts`; run on three teams' real charts, not seen in a browser). **(8)** The gap above the recap's pinned row; "You're in" on a finished draft; "+1 in 2 of your 3 games" where your picks differ; a held draft's "Your pick: 0 points". **(9)** check-call-prompts.js waits for what it reads and passed twice whole (riley's page timing out: most likely it opened on the game as the section before left it, since the server keeps an answer 4 s; not reproduced). **(10)** The critique's first fixes: a matchup waiting on you leads the league's Games tab; a live standing says how many of your games it's for; the recap doesn't say the score a third time; a half's score leads with the side that took it. **Left, in this order:** (a) **CARDS_FORMAT: redesign is at 27 too, for something else, so the next merge between the two takes 28**; (b) a season's picks (Head-to-head pick'em) and a lineup's page take no notice of `?on=`: they open on the season, that game nowhere on the first view; (c) a Head-to-head pick'em's page says "Its results count once it's over" mid-week where the watch along's chip says "Down 2"; (d) **first in part 63: a player who never played voids the question** (decided: decisions.md, part 62); (e) categories head to head at its final on the watch along (sports-cats-live.js --over does football and baseball, not basketball); best ball's and roto's doors at the end say who won and nothing of the team or the categories; (f) one question, two names: "Who wins the 1st half?" on the lists, "Who scores more in the 1st half?" on the matchup. **Noticed:** a show's early-ending game wasn't shot (redesign's lane has since reworked useRevealPlay; it comes with the merge); "0 yds" for a player the plays haven't named is his number and stays, on the watch along, the matchup and the lists alike; on the league's Games tab a matchup waiting on you brings its other rows with it ("Jordan's draft · All set"); `sports-cats-live.js down` used to delete the other world's game (fixed); a check on the zt_nd couch run beside redesign-map-world.js `up` takes its fixture down: one at a time.

**Part 61 (2026-12-22):** **A sport's game and season end properly; one bell row a matchup; a star's own line** (decisions.md 'Lane 6 (sports), part 61'; story https://claude.ai/artifact/HS68BNHadSUcd1kk5cXskh). **(1)** With no two players projected closely enough, a matchup asks one at his own number, "Mahomes gets 246 or more passing yards?" (ask-people.ts `line`; id `line.PYDS`; one question a stat, the couch's keeping its player and number; settled at the final alone, since yards can go back). **(2)** Injured reserve follows the playoffs lock (IrLogic.doneProblem), and the route asks someone behind to see the results first. **(3)** Behind on your own clock, a held game's page and matchup say where you are ("At Q1 9:30, 20 min behind": watch-header.ts behindSaid); the crossed eye is hidden's everywhere. **(4)** A matchup's finals are one bell row and one push, opening the matchup (bell-fold.ts foldNotes, foldPushes; push-core's `push`), and a call that came true mid-game goes once its final says it. **(5)** At a final the watch along shows who won, the points by period and the recap's door in the field's place, 9 seconds after a last play you watched (end-strip.tsx); a tied half is neither right nor wrong there. **(6)** The draft room says its matchup once, and every list you pick an athlete from uses the surname (sport-pick.tsx rowsOf). **(7)** The season's last reveal has its end slide back: a game with an end of its own left the running read as the mark passed it (reveal.tsx useRevealPlay), a show's too. Roto's slide is your place in each category, and its graph and end plot roto points as they stood (RotoLogic.byEpisode; CARDS_FORMAT 25). **(8)** Home's hero reads a sport's standing from its results read, never the hub's ("Starts Ep 1"), and no "Finale next" goes out for a sport. **(9)** check-sport-live.js is up to date and passes. **(10)** From a finished matchup into a week's picks the link carries `?on=` (paths.gameOn; slate.tsx reads it since production's ad80c52d was merged, 2026-12-22). **Not seen in a browser:** the dev server reached its two-hour limit, so four late changes have no frame: a star's plate at the final with the faces under it, the recap's game cards as buttons, "The draft is set", and a whole-team draft's faces on the reveal without "In" under each athlete. **Left, in this order:** (a) those four frames; (b) the thin views still open: best ball's watch along chip and door at its end (sports-cats-world.js --games=bb, then sports-cats-live.js --over), and a categories game's at its final and end (sports-cats-live.js has --over for football alone); (c) most-yards calls say "under way" on the lists with no number, where the matchup has each player's; a star's too; (d) BACKLOG 644's first two (speed); (e) the `?on=` doors, walked at the merge of 2026-12-22: a week's picks open on the game from the matchup's rows, the watch along's card, the recap and the league's finished rows; a season's picks (head to head) and a lineup's page still take no notice of it. **Noticed:** a star ruled out after someone answered settles as 0 yards, so "or fewer" wins (the engine's rule for any player's number: a sportsbook would void it); a sport's reveal still opens over its season's show page, which says "Week 6 airs Mon" and "Where everyone is" if you back out of it; the watch along says "0 yds" for a player the plays haven't named yet; the Players tab's note ("a touchdown, 3+ games") shows under an empty list; the draft's rows say a position and no team when the league's leaders haven't been read; the local database has an `nfl` show with no games holding espn:football/nfl, so sports-cats-world.js needs `--link=football/college-football`; the reveal's Back goes to the game only when the reveal has one.
**Part 60 (2026-12-21):** **A call settled mid-game says so everywhere** (decisions.md 'Lane 6 (sports), part 60'; story https://claude.ai/artifact/89fSfwejXPPnLnHtRVd4nJ). Cut to one slice by the main session (the user's next feature, calls that come up by themselves during a game, is mocked in this folder first). "Who scores more in the 1st half?" read "Your pick: Eagles · under way" in the 3rd quarter on the league's Games tab, Home and the Games sheet; now "Wrong · you said Eagles", and an Over past its line "Right · you said More than 41". One rule, the watch along's and the bell's (call-settle.ts, new `callAt` and `endsOf`), read off the scoreboard's points by period (espn.ts `by`, `clock.ended`); the score's hold comes first, so nobody holding or behind live hears it. The matchup's question row ticks its answer (asks.tsx `early`), and the total's own page says "You were right · 31 points so far · 1 point at the final". The Games sheet says what's settled and keeps the score ("0 of 1 right · Jets lead by 3"). On the total's page: its answers in the question's words ("More than 41", "41 or fewer"), "Everyone sees each pick as it's made" (it said nobody does), and no "Not set yet" before the live read's first answer. A part's periods by its id: game-asks.ts `partOfAsk`. Test world: its questions' pages (`page-ask.EJ.part.h1`), and the stand-in's scoreboard has points by quarter that match its plays. **Left, in this order (after the mocks):** (2) behind live on your own clock, the game's page says only "Score hidden": say how far behind (place.ts); the shield's open eye means both hidden and Show: the crossed eye for hidden (sport-game-page.tsx, game-card.tsx, bracket.tsx, scorebug.tsx, squares.tsx), the open one for Show; (3) five finals on one matchup are five bell rows: notes.tsx `folded` keys on title and body, and part 59's bodies now name each game, so nothing folds (a note needs its matchup: safe.events is only on held ones); (4) the draft room's header and full names; (5) the watch along at a final (the last down's arrow, the chat's empty words); (6) the thin views, and catalog.cjs's note and frame for the game-night draft's bell. **Noticed:** the watch along's part answer says "wrong" for a tied half, the rows "No winner · it doesn't count"; someone who has shown a game and then goes behind on their own clock still sees its score (shown wins: hide.ts gameScoreFor); a part or a total made in Make a game keeps "under way" till the final (its question has no offer id); most-yards calls say "under way" with no number, where the matchup has each player's.
**Part 59 (2026-12-21):** **The NHL live test's four: holding off waits for nothing, what a skip passes is seen, two calls alike name their game, hockey has its numbers** (decisions.md 'Lane 6 (sports), part 59'; story https://claude.ai/artifact/BS5e1eGHbF3JTUVNAdVccY). (1) **Holding off** (92ceeb9e): at its own pace, a seat whose people all show sports scores keeps up with the week as it's played (sport-pace.ts seatsShowing, GhostLogic.showLive, the state's `paceBegun` stamped with the floor), so the table moves live, the final opens by itself and nothing asks for Show. Someone holding stays at their mark. Someone behind live on their own clock, or watching as if live (sports_recordings, now in places.ts behindOn too), has the week held even where their seat had counted it (heldWeek, GhostLogic.heldAt; read-only). A reveal at your own pace shows its games' scores (weekShown); the final's push reads each own-pace game readied first. Unit cases tests/sports-holding-off.test.js; check-sports-own-pace.js has the leg (and follows rule 2 now). (2) **A skip** (scores.tsx setShownReread, show-ask.tsx): showing a score reads everything it changes again once the server has it; Skip to live shows and counts the game in one ask (it asked twice, and the Squares card kept its pays hidden); reaching the end on your own clock does the same. (3) **The bell**: a call's line names the couch's game it's in; a Game-night draft's final told nobody, now "Bills at Chiefs · Alex won · you were 2nd" over "A draft" (gameEndPush), said once with its reveal's. (4) **Hockey** (HOCKEY_LEADERS, one ask of ESPN's table): the draft room, the pickers, the computer players and a new Players tab; a backup goalie or quarterback after everyone (leaders.ts backupsOf). (5) **Words**: "More than 44 points?" is answered "44 or fewer" (play-name.ts totalSaid), a settled one "Wrong · you said 44 or fewer"; "last game starts Thu 8:20 PM"; a held week never waits on one still on ("Wk 12 is on now"); a title game's final says who's left ("The championship · 1 player left each"), never "You're 1st"; a one-game table has no column of its own; "4.4 proj" only when everyone who counts is projected. (6) An aged week is read again at once (held.ts `moved`). **Checks:** the full unit suite 3,521 pass, 2 skip, 0 fail; tsc; eslint; scoring-shapes --diff --ref=57384f7f every read the same; check-sports-own-pace.js passes. **Noticed, left:** a part's call ("Who scores more in the 1st half?") reads "under way" on the Games tab once the half is over (the watch along ticks it: call-settle.ts settledEarly; next part); the page never says "20 minutes behind", only "Score hidden"; the shield's open eye means both hidden and Show; five finals on one matchup are five bell rows (fold them: "Bills at Chiefs is over · 5 results hidden"); the draft room's header says the matchup twice and cuts both; draft and picker rows say full names, the Players tab surnames; ESPN's NHL table has no blocked shots or hits, so a season's average at a draft's table is short those; at a final the field still draws the last down; check-own-pace-lock-in.js waits for a card the redesign removed.

**Part 44 (2026-12-21):** **The grid's thin views on the most-played: the week's Pick'em on the watch along, its bell before the locks, Pick a few's door** (decisions.md 'Lane 6 (sports), part 44'; story https://claude.ai/artifact/SUaXphe8NiTq7npXrMgb82): (1) **Watch from kickoff on a game that's on with no plays in yet** (c67e2186, a real bug the shooter hit): it said "That part of the game hasn't been played yet" and did nothing; it starts at the game's own start now (moment-read.ts startMoment). (2) **S1's chip + row, mid and final, M/P → B** (5d0bede7, the end-of-week commit): the row says the lead's own fact ("Tied 1st" over "With Sam", never "Tied with Jordan"); while another of the week's finals is hidden from you no place (it would move when shown: game-glance's week rule), the chip "–" over "2 results hidden" (resultsHidden, shared), counted as the door counts (week-here.tsx: the game on your screen "Watching", never "Hidden"); nothing right yet "Nobody's right yet"; at the week's end "2nd" over "Jordan won" (weekEndFact, recapStanding's words); a team pick at its final "✓ Won by 7", never "Up 7". (3) **S1's bell before, P → B** (33710631): "3 picks left · locks 1:00 PM" (was a bare time). (4) **S7 Pick a few's door** (eb07f4cf; fresh-picks keeps the shows' letters, frames recorded): the card "Tied 1st of 3" (was "1st of 3" beside "Tied 1st"), the final's recap card "Pick a few" (was "Pick a few · Bills at Chiefs, W…"). **Left, in order:** (a) roto behind live at your moment (not reached: catsOn already asks the at read; shoot sports-cats-world.js --games=roto, sports-cats-live.js up --game=roto, --at=<inning>:<clock> if the shooter takes baseball); (b) the grid's next thin views: categories' chip, door and reveal at the final and end (M; need a season world at its last week), best ball's chip at the final and its reveal at the end, head to head's door at the final/end and bell mid/end (shared modules: frames only); (c) noticed: the door's scroll lands under the overview for Pick a few on a final (part 23's gap, still); the stand-in's play log reads "0 passing touchdown · Score · Passing Touchdown" (the stand-in's text); a week's chip counts a live game of the week held for you nowhere (finals only, as the door): fine by the rule, said here; part 43's and 42's noticed items stand. No long checks: nothing here touches scoring, a rulebook or a scored read (words, the watch along's lead and a push's title).

**Part 43 (2026-12-21):** **Categories at your moment; Home's row this week; showing one game no longer reveals another** (decisions.md 'Lane 6 (sports), part 43'; story https://claude.ai/artifact/3BtD9rUCAYwgjMHPYSYNQH): (1) **categories at your moment behind live** (3f062502): the season games read takes `?only=<game>&at=<ms>&event=<id>` and cuts the games being played at that moment (src/lib/sports/final.ts gameAt: the kept plays' walk, equal to TeamSport.stateAt on the NBA and NFL fixtures; live-lines.ts `at`, score.ts stampStats `at` cached apart, league-read.ts readyLeague `at`); season-games.ts momentMark decides who may (src/lib/sports/moment-read.ts momentMarkOf: shown everything, or hiding scores with the week the one after your mark and nothing else of it held; never own pace or a late joiner); the phone asks again as each play reaches you (reachedAt; data.ts useGamesAt, watch-yours.tsx catsOn) and the chip, row and door say this week so far there ("Winning 7 of 9 against Ann", 27 min behind); the hold stays only while it loads or when the read may not. (2) **Home's categories row** (c92a0710): game-glance.ts sportGlance says this week so far (catsLead) when the glance read has it (a viewer shown everything): "2nd · winning 7 of 9 against the middle". (3) **The main session's find: Jump to live moved the season mark past a game still held** (9c0070e6; production too, 0bc55ed6): POST /api/sports/shown set show_follows.seen_through to the shown game's week, so a held doubleheader's first game, Thursday's when Sunday's is shown, or a game on now when the next is shown came into every standing. hold.ts shownMark and held.ts markShown move it week by week, stopping before a week with a begun game neither shown nor aged out of the league's window (no window read: held); earlier weeks outside the window still show (the user's 2026-12-07 rule). check-sports-couch.js's Show the score case now expects that (93103 on now holds the mark). **Left, in order:** (a) the grid's next thin views on the big 4 (door, reveal, bell, chip), most-played first; (b) noticed: check-sports-couch.js --api fails 3 cases this part didn't touch (the Eagles' schedule count, the Pick'em computer player's pick, "sports live by default", stale since the shield's 12-07 default); a roto game behind live reads at your moment too (catsOn takes any categories game) but wasn't shot; the at read is asked for categories games only; part 42's noticed items stand (the stand-in's "None of yours on it" for a non-categories team game, the Watch from tap on a game not begun, Below Deck's set_up_at here). No long checks: the cut and the mark touch no scoring (scoring-shapes --diff --ref=HEAD every read the same; the default live read unchanged).

**Part 42 (2026-12-21):** **The header before the start; categories live** (decisions.md 'Lane 6 (sports), part 42'; story https://claude.ai/artifact/BgARZYqWeCsF2484rv8Xxk): (1) **the watch along's header said "Live" under "STARTS 8:07 AM" before the start** (1e4bc6d3, the main session's 7:00 AM): a game not begun is given a live clock, and the small word read the clock's mode. One rule now, src/lib/sports/watch-header.ts headerWords: before the start "TIP-OFF 8:30 AM" over "Not started", in the sport's word (StartWord), for every clock mode; tests/sports-watch-header.test.js. (2) **Categories live** (9b0ce3c7, S4's live line): the walk never counts a week in progress (a week is decided at its last final), so nothing read one. state-logic.js MatchupLogic.weekSoFar reads it apart (its lines so far, score.ts's live lines counted early; the walk's own round robin; a level start ties every category; nothing scores from it: scoring-shapes every read the same); categories-view.ts `now` and nowFor, glanceCats' `now`; catsLead says it with the count yours, as "took" is: "Winning 5 of 9 against Bo", "Losing to Cy · taking 4 of 9", "Level with Bo · taking 4 of 9", "Level with Bo in all 9"; the door's card "This week so far:" over this week's strip. Behind live the door says "This week's categories show when your clock reaches the final" (roto "Roto points show"), never "Points show". fake-espn.js basketballPlays (seeded, ESPN's shape, adding up to the header's score) and sports-cats-live.js serve the stand-in WNBA game's plays and a box on the bench's cast (espn ids 976xxxx and their side's team; `down` takes both off): the server keeps a live game's lines only with a box score (final.ts storedGame). **Left, in order:** (a) categories at your moment behind live: the server's view carries live's lines, so the chip and door hold; the likely way is the season games read taking your moment (`at`) and cutting the live lines' timeline there (live-lines.ts, storedGame), asked again as each play reaches you; (b) the grid's next thin views on the big 4 (door, reveal, bell, chip), most-played first; (c) Home's categories row still says the latest week while one is on (results.ts glanceCats then catsWords: catsLead's `now` is the watch along's only); (d) noticed: behind live the stand-in's chip says "None of yours on it" (the league state's castaways have no team; sports-cats-live.js sets season_cast's, which the state doesn't read), the shooter's Watch from tap on a game not begun, Below Deck's set_up_at NULL here. No long checks: the engine change is a read nothing scores from (scoring-shapes --diff --ref every read the same).

**Part 37 (2026-12-21):** **Part 36's left items, then the grid's thin finals** (notes.md 3:15 AM; decisions.md 'Lane 6 (sports), part 37'; story https://claude.ai/artifact/VVVecTeUtnChDLaqgNfSSQ): (1) the Players tab by surname and number ("Doncic #77" over LAL · G; leaders.ts `short` is the surname, a stretch's rows carry the number too; stats-table.tsx a 12+ letter word steps to text-badge so "Antetokounmpo" stays whole). (2) Pick a few's page: each pick's stat so far under its name, live and at the final ("Kelce #87 · 87 yds · 1st · +3"), the watch along's namedOf/namedAnswers reused through the matchup couch read (sport-game-page.tsx PickStatsOf, mounted only while the score is open: a second live poller only then). (3) A Call it live says how your pick stands ("You're losing · Eagles up 4") under the matchup hero's score and on the one-question page, one function with the glance (game-glance.ts callStanding); the hero's "0 pts" says "0 points". (4) Squares at a final you've seen: the Games row says the board's lead ("You won the half · 1 point": game-glance.ts squaresFinal from results' `paid`), never a points race; held and begun, "22 squares · score hidden" (was "digits drawn"); Home's "2 picks in" at a final says "2 picks · settling". (5) The recap's game card at a game's end says who won ("Jordan won", recapStanding `over`), never "Top: Jordan". Grid: live-line reveal mid P to B; squares games final M to B, home final M to B; slate door final M to B; fresh-picks' sports frames recorded (the shows' letter). sports-types-shots.js gained a `players` view (pass a world without its stand-in header to read ESPN's own leaders). **Left:** the answers module's sports row: a Prop sheet (winner, top player, total on one game: start-gallery sports.json sp-props) says only its side pick on the watch along ("You picked NYJ"), and a sheet with no side falls to "N playing"; it needs a tally ("2 of 3 right · 1 waiting") from matchup-couch.ts and a world that makes a Prop sheet (Make a game's path), not built; Bills at Chiefs' row "0 of 4 right · 2 to go" after its final (two leaders' questions unsettled on the stand-in) is long; live-line's bell mid (no push while a call is live), categories' chip, door and reveal (S4) not reached. No long checks: no scoring, rulebook or engine-scored results read changed (display and words; scoring-shapes not moved).

**Part 35 (2026-12-21):** **Release 1.1's NBA list** (notes.md 1:00 AM; decisions.md 'Lane 6 (sports), part 35'; story https://claude.ai/artifact/SYJB2wLXwR9jiuAJBidewE): (1) a sport's start in its own word everywhere: make-game.ts startWord (the live test's eb086df0 and f367cce3 cherry-picked, one source; StartWord for a line's first word), swept over the draft room, the refusals (calls.ts, own.ts, rivalry.ts, draft.ts), Settings (lockStates takes the league), the gallery's pace words, the glance's squares line, the rivalry push, the dock, the week card, fan calls, the matchup; a verb says "starts"; tests/sports-start-word.test.js parses every string under src/ and fails on a typed kickoff ("start-word: football" marks football's own). (2) Squares after the lock: squares-view.ts cellSays, a square "nobody's" and every tap answered ("Nobody's square · locked at tip-off"). (3) Pick a few on a matchup's This game (THIS_GAME_CATALOG) and Every kind of game set up on the home team's games (bold-sheet.tsx teamGame, menu.tsx EveryProps.teamGame); its gallery words pay as the engine does ("three points for each one ... a tie pays each"); Your own's example per sport. (4) Start a game on This game names the game's week; a week's Pick'em counts the week whole (the pack carries toStart: lib/sports/week-count.ts); the Call it page's questions and episode games read in parallel (two reads sooner); "Hidden until you show the score." for a one-game sport (never "G 1"); a percentage column says "40.9%" (stats/table.ts percent). (5) a shared place said once: chip "Tied 1st" (place-chip.tsx draws a small Tied), fact "With Alex", one line "Tied 1st with Alex" (modules.ts chipAndFact). scripts/dev-test/real-game-world.js brought from live-test-nba for the NBA frames. **Left:** How it plays for a team's game opened from a league page says the league's week ("Just Week 1", "before the week"; Squares' too); sam's finished draft page shows an "IND @ LAL · First game Mon 10:00 PM" plate (the Clippers are LAC); baseball's AVG/SLG read 0.300 in the Players table; the tie isn't shot (no shared place on a chip in the real-game world: unit cases only); live-test-nba's b7ae637b and 91f415f1 touch the same Squares and matchup lines (take this branch's at the merge). No long checks: no scoring, rulebook or engine-scored results read changed (scoring-shapes --diff: every read the same).
**Part 34 (2026-12-21):** **Bug 3 of the NFL live test, finished** (the main session's order; decisions.md 'Lane 6 (sports), part 34'; story https://claude.ai/artifact/FrWC6iJs5oaLUE9wqgq2Fq): (1) a Squares pay to a winner who sees scores but is behind live on their own clock isn't pushed: it's kept in the bell with its period's end on the game's clock (the next period's first play, moment-table.ts periodEndAt, from live-lines.ts' plays), and readNotes and the badge (unreadNotes) leave it out till their clock gets there (places.ts momentsOn, moment-table.ts shownAt), new from then; push-core's per-notice bellOnly. (2) a week's Pick'em on the watch along has a place mid-week, live and behind (it read '–' and 'Nothing scored yet' till the week's last final): the matchup read carries the week's games (each final's winner from sports_events.teams) and everyone's picks on the begun games (matchup-couch.ts weekOf), and the phone counts slate-standings.ts tally over the finals you've seen (the shield's test, useSeenFinals) with this game at your moment (moment-table.ts weekShare, weekAtMoment); once the engine has counted the week, this game's pick alone. (3) found in the frames: Pick a few's picks are the game's castaway ids while a game's lines at your moment are the provider's people, so every pick read '0 yds' and the place '–' (likely part 32's 'Kelce 0 yds' too): the matchup read carries each pick's provider id (MatchupNamed.lines, asks.ts providerIdsOf) and the chips and the share read through it (namedShareAt). redesign-map-world.js --quarter's passing touchdowns name their passer and receiver. Unit cases in tests/sports-moment-table.test.js. **Left:** a squares pay held for an own clock is never pushed later (the bell has it; a later push would need the job to find kept-unpushed pays whose clock has passed); the bell at a final for someone behind isn't shot (the world's live game isn't final: part 33's unit case covers it); a chip says '3rd'/'1st' while its row says the place is shared ('Tied with Alex', the card's 'T1'): the shared lead words, with the main session's 'Tied 1st with Alex' note; a team game's points at your moment (part 33's gap). No long checks: no scoring, rulebook or engine-scored results read changed (the pushes, the bell and the watch along's display only).
**Part 23 (2026-12-20):** **(0) the main session's two rules:** surname and number on the page's picked faces (the draft's and Pick a few's: "Kelce" over "#87"); one yellow on a sport's one-game page (the shield's Show the score is the reveal: no "Reveal Bills at Chiefs" plate while the shield holds it; held at your own pace, it stays but quiet). **(1) S7 Pick a few, first-class** (redesign-map-world.js `--night --few --quarter=2`; decisions.md 'Lane 6 (sports), part 23'; the story https://claude.ai/artifact/RhLFVbywsTyP4qq3gz1toG): the matchup read carries the game's question and your picks (`named`); the watch along's chip "PICK A FEW", its row a chip a pick (personAnswer, shared with the leaders' calls: the stat and its rank at your moment), the kicker how they stand; the door lists them; **a bug fixed**: a several-name answer read as no answer (results.ts `named`), so Pick a few said "No pick", left its matchup's Games row and had no bell line; now a pick a name, counted each ("8 picks", "2 of 4 right"), and the bell "You and Alex tied for 1st · Pick a few on Bills at Chiefs · 1 of 3 right" (CARDS_FORMAT 16). Catalog: fresh-picks' wa mid, bell end and reveal end to P (sports only), six frames. Noticed, left: the door scrolls a game card's head under the pinned overview (the draft's door too); `--clock=live` in sports-types-shots.js doesn't jump a held game live (the live view opens behind it from kickoff), so no frame of a chip with yards and a rank; the glance's `surname()` drops "III" where the page keeps it ("Cook" vs "Cook III"); "3 playing · score hidden" on a final Pick a few (players, not picks); two "Score hidden" on the Games sheet's matchup row. Then S8 tennis bracket, S9 golf by place, and parts 19 to 22's noticed words. Long checks: none (screens, words, the results' and bell's reads of picks; scoring untouched; scoring-shapes: every read the same).

**558. ✅ Built 2026-12-19 (the redesign lane, session 9: docs/design-round/join-shape.md, join-cold-read.md; JoinStart in join-game.tsx, in place on the game's page, Undo whole). A show game's join sheet, redone** (piece 3's verdict, the main session's catch, 2026-12-19). Joining a show game from Games
opens src/new/couch/join-game.tsx's sheet on top of Games (a sheet on a sheet loses the way back), a sentence on each choice and a
footnote on the honor system (70 words). Two short choices that say their outcome ("Start at Ep 6", "Catch up from Ep 1"), who's in
and the spoiler meaning carried by the timeline and faces, shown in place (Games' row or the game's page), no footnote. First in the
census. [M · redesign]

**559. Piece 3's leftovers** (docs/design-round/piece3-check.md). Search's matchup row ends at 450 px (PFD ~420: drop All / Shows /
Sports while a team leads? the user's); Alex's Games about 60 words against 40; Back from a page reached through Games lands on Home
with Games closed (Intent: reopen it at the row); the team page's "From ESPN" credit shows early and goes (slow filmstrip); the
slate's "You can't finish 1st" beside an all-zero table for someone who joined mid-week with scores held (piece 2's outlook); the
show games' type names (Outlast, Weekly Lineup) meant nothing to the cold reader; the filled likely winners' rows light out of view.
[S-M · redesign]

**560. A show game's page, the move and its words (census 5a)** (the redesign lane, session 9: docs/design-round/census.md). The pool's
pick (a rule sentence, a sort sentence, a white Pick / Stats toggle, "0×", a disabled Choose who stays: a face tapped is the pick, used ones
marked on it); the draft game's replacement (a yellow tag and a yellow button for one move, a 30-word claim sentence, "+2 a boot"); the
draft board after it (numbers only: each pick's face and name); the subtitle kinds and chips ("Pool · longest streak", "Draft · how far
yours go", Blind draft, Waivers, One owner each); the standings legend; a new player's lower third ("5th of 5 · best streak 0"). The
Lineup page is the benchmark. [M · redesign]

**561. A person's sheet (census 5b)**. "What the couch sees of you" is a list of follows and a privacy sentence: what they play here and
how they stand (the in-game You and Jordan sheet as its model), their pace; never their sports follows on the couch's view. [M · redesign]

**562. Tonight's second screen (census 5c)**. Seven cards in a row (you last watched, out, no recap · Get it, stat of the week, add your
GIF, discuss / recap, your games after the episode): one "Last time" block with the games' table first. [M · redesign]

**563. The couch's All games (census 5d)**. Five rows of "Bills at Chiefs · Week 3" (one per question), sports loud on the couch, "Week 3"
in Week 12, 409 words: grouped by the game (organize-by-the-game), shows first, sports folded. It overlaps Home's Games: fold it in, or
keep it as the couch's page (the user's). [S-M · redesign]

**564. Getting a show ready (census 5e)**. "Make Below Deck 13 a game": four sentences and copy-and-paste as the way in when the bot's
off. One button (Get it ready), how it works out of sight, copy and paste a fold. [S-M · redesign]

**565. The census's repaints and what it didn't walk** (census.md, "Across screens" and "Not walked"). Repaints: white chosen toggles and
pills (Castaways, the pool's pick, waivers, power rankings, Previously on, the bell's Turn on: with 550); one name per game (kind in
Games, Episodes and Where everyone is, name on the page: the user's); legends and footers that explain; Chat's lower-case names in its
system lines; search's broken posters and Survivor 50 twice; welcome's two yellows; settings' username in caps; the toast over the page's
foot. Not walked: Manage this game and game settings, a draft while it runs and the blind draft, the watch along mid-episode, Studio, the
desk. [M · redesign]

**566. The stats panel's leftovers** (the redesign lane, session 10: docs/design-round/stats-panel-critique.md, -pfd-eval.md,
-cold-read.md; redesign-map.md "Piece 3b"). Built in session 11: the due dot on Plays while you're on Stats, and your pick's white rule
on the watch along's team doors. Still open: a player in the team sheet
doesn't open their sheet (PlayerSheet wants a stats-table row); behind on your own clock the season figures are the current season's,
not the season going in (a kept copy before kickoff); a redesign world with a replayed game, so the watch along's Stats can be shot
mid-game on your own clock (the stand-in's live game has no plays); other sports' box maps (basketball first: matchup-game.ts maps
football only); the 1-0 row's whole bar. The user's to overturn: Takeaways over Turnovers as row 3, View/Hide team stats over
More/Fewer, the team key before kickoff, the last five and the last meeting off the matchup. [S-M · redesign]

**567. Score it, typed: what the first build left** (the redesign lane, session 11: docs/design-round/watch-show-intent.md section 5,
-critique.md, -pfd-eval.md, -cold-read.md; the round of 2026-12-11 in .session-loop/inputs/score-it/). Built: way in B, the reader
(src/lib/game/score-read.ts), read-back cards (sure, a choice, a note, who?), notes as a chat kind (migration 0483). Open: tap a part of a
read-back to swap a face or the moment in place (today you edit the words); the save's time slider (score-stages.tsx SaveTime) on the
typed panel; **Track it?** after a note (the added-moments path: the feasibility ask, research from the next episode, the game maker's
yes; never one person's say-so); the night's pattern after the episode ("your couch noted cried 4 times: track it?"); a typed bank of
real lines with wrong-and-sure measured (the describe-bank pattern); notes as pins on the bar; the entry kinds the reader leaves to the
chips (a tally's count, an amount, a vote's count, a face-off, places past first); a nickname the rulebook's aliases carry. From the critique's late design review (after the batch, listed not chased): the
read-back steadier while typing (cards keyed by place, not words, so they update in place; aria-live once a read settles; the word being
typed matched as a prefix, so "won immun" never shows Note it a keystroke before Score it); a save taking its read's own span (score-read
offsets) rather than the first match of its words, read after the await; a couch note's own take-back once its toast is gone; Set it on
the start opening the game's quick pick over it rather than leaving the start; the lock faces' names written (DESIGN: a face's name
beside it); the saved time labelled beside a different head clock; the start's ways in anchored at the thumb on short starts; the end
holding the night itself (what you scored, who watched with you, a couch line) rather than standings Tonight has. [M · redesign]

**568. The watch along's shared parts, still in Lower Third's shapes** (the redesign lane, session 11: docs/design-round/watch-show-
critique.md, 26/40). Shared by the show and the sports watch along, so a repaint of their own with both views shot: the Score it pill's
12 px radius and no forward cut (show/live-view.tsx ScorePill), its waiting count as a Live Red badge (red is for live and leaving);
the stack's fold rows, the cast rail and the landed plate at 12 px (ui/fold.tsx, live-cast-card.tsx, watch-along.tsx's landed plate with
its hard-coded shadow, #121018 and white Undo: the toast's own Undo surface instead); fold.tsx's "mine" as a white block and its bounce
and grid-template-rows motion; the stage chips' next one in a yellow outline (the chosen lift, the four on one connected panel); the
back-in choices as three looks (one connected group; "Carry on" says where it'll land); from the late review: the chat box fully round,
the stage chips on a panel of their own colour (they read as loose words on the typed panel), focus rings white where Prime Time's are the
chyron line with its halo, the start and end layers not inert over the head (a screen reader reaches it), control edges under 3:1 (the
pause and Ad break, Tonight's slots), tags in tracked normal-width caps where the Three Voices Rule gives them condensed caps, the cast
rail's tribe bar under the name against the photo's foot edge elsewhere, the game marks' red and gold. [S-M · redesign]

**569. Score it: adding a second one, or fixing a mistake, said before the tap; a stage that happens twice in an episode** (the user,
2026-12-19 ~3:10 PM, relayed by the main session, verbatim: "For score it it's sometimes used to indicate if it's additive or replacing
a score (fixing a mistake). Usecase: the finale of survivor had two separate immunity challenges, the app before did not let me state
the two separate winners of two separate immunity challenges"). **Today** (the redesign lane, session 11): a one-answer kind (`order`,
`group`, `one`, `save`, `faceOff`, `exactly`: src/lib/game/live-results.ts ONE_ANSWER) has one slot an episode, `${entry}:${moment}`, so a
second Immunity winner is a split whose latest confirmed answer counts (`counting`): the first winner silently stops counting. Only the
vote-out has instances (outSlot(entry, vote): Vote 1, Vote 2; score-stages.ts votesSeen). **Wanted:** (1) when a moment already has an
entry tonight, the read-back (score-typed.tsx) and the stage sheet give the two outcomes as plain choices before the tap: "Another
immunity · 2nd tonight" (adds) and "Replace Cristian" (fixes), equal when it can't tell, the likely one leading only when the episode's
structure says so (a finale with two immunity stages), Undo after either; (2) the engine holds two of the same moment in one episode: the
vote's instance generalised to every one-answer stage (`${entry}:${moment}:${k}`, Immunity 1 and Immunity 2 as the vote's are), the
stages row and Tonight's slots repeating a stage once its first is seen, research's settled results checked for two winners of one
moment in an episode (the finale) and the scoring counting each; (3) fixing someone else's entry follows community scoring's rules
(the draft's most recent confirmed answer, the settle's final, people told of a change after final), the card saying whose it was
("Replace Riley's Cristian"). Open engine limits, don't shrink the design. The story shows the finale: two immunity winners scored, and a
mistaken winner replaced. **With it** (the user, ~3:25 PM, relayed, verbatim: "Also if someone wrote just "idol" they could mean: found
immunity idol, gave it away, etc. they don't necessarily have to state the person, but when they pick the moment like "found immunity
idol" we would then be prompted to select who. Otherwise did we wrote "kilby idol" we could assume the user meant kilby found an immunity
idol, or kilby found an immunity idol, etc"): a moment typed with no one ("idol") offers the moments the word can mean (score-read.ts's
`who` read carries its close choices, not only the best), and picking one asks who with the cast still in as faces, one tap, then Score it;
a person never required in the typed line. Already built: "kilby idol" gives that person's likely moments as equal choices (the `pick`
read), and a precise line is sure. A frame for "idol, then who" in 569's story. [M · redesign, engine] **Built** (the redesign lane,
session 12, 2026-12-19; docs/design-round/score-it-add-fix.md and -check.md; redesign-map.md "Piece 3d"): a one-answer moment holds
one answer each time it happens tonight (live-results.ts momentSlot, `nth`), the stage read asks by the time tonight, research's
answers one a time, the draft counting each (one person's two wins twice); the typed card and the stage sheet say Replace or Another
before the tap (See first for an answer still covered for you; Same one; no Replace against research's; Another yellow only on a finale
this show's finales had two of: score-it.ts `twice`); the stages row's 2nd tile; "idol" then who. Checks: tests (score-stages,
score-read, live-results), check-two-of-a-stage.js on the tapes' three finales, the walker's route i. Left: 570.

**570. Score it's two of a stage: what the first build left** (the redesign lane, session 12, 2026-12-19). (1) Research's checklist has
one immunity a person an episode (survivor.js wonIndividualImmunity yes/no), so one person winning both of a finale's immunities counts
twice in the couch's draft but once at research's final: the checklist needs a count on a night with two (the format's research
prompt, the staging's units, the tapes re-read), the engine step to plan, never the draft shrunk to match. (2) A fix replaces the latest
time you've seen; fixing the 1st when a 2nd is in goes through the sheet's yours view of the 2nd (an earlier time's own Replace is
left). (3) Research's untimed answers for a stage are offered in research's order (the vote's way), so a viewer at the 1st immunity can
be offered the 2nd's winner first; a mark times them, and nothing tells which was which until one does. (4) "Another" is offered on
every one-answer stage once one is seen, a group's win included (a three-tribe challenge's two winners save as the 1st and 2nd; the
words say "2nd tonight" for what was one challenge). (5) The finale's lead reads only earlier seasons' finales of the same show; a
double-boot episode mid-season (two immunities) gets equal choices. (6) The check's "Left for later" (score-it-add-fix-check.md).
[S-M · redesign, engine]

**571. blind.js --bots: tracker game 35's computer player doesn't answer trivia** (the redesign lane, session 12, 2026-12-19, noticed
in BACKLOG 569's long checks and left alone: nothing in that step touches answers or bots). On The Challenge 41 (18 unanswered: trivia
2-5) and Survivor 49 (12: trivia 2-5), the person answers each episode's trivia and the computer player in the same game doesn't
(blind.js's E1d check: a kind it answers, Spec.botAnswers). Whether trivia is a kind bots answer (bots.ts runBots), or the check
expects what bots don't do. Who takes it: the bots/E1 work. [S · bots]

**580. Lane 3's leftovers** (the redesign lane, session 33, 2026-12-20; decisions.md "Lane 3, part 5"; lane 3's story). Each with who
takes it:
1. **Witness gaps** (said in lane 3's story, not built): "Bounty on Jenna" (the fixture has no who-voted-for-whom, so the bounty's
   votes never fire); worth over time (a market's prices by episode need a worth series in the read); the race's line graph with the
   finish line (its bars carry the finish); "$34 left" while an auction is on (W5 isn't on the draft state's couch); Home's and the
   bell's cut words from cards kept before part 4 (they fall back to still-in's until made again). [L3 follow-up, with the fixture]
2. **A game in stages on the watch along** reads its overall through the stages' walk at your mark, so tonight's live points in its
   current stage don't move its chip until results (live-games.ts). The current stage's live table added to the overall would. [L3
   follow-up or the watch along's owner]
3. (The detector on Home: both parts of it went with the older Home, 2026-12-25.)
4. **A market still in points in two places:** its Castaways tab and Your season ("+1 Ep 5"); the lineup rows say dollars now. [L3
   follow-up]
5. **kindOf's "a cut every 2 episodes"** says "episodes" whatever the show calls them (kindOf has no words). [the named-styles step or
   whoever next touches glance.ts]
6. **Standings rows' "▲1" / "▼1"** are glyphs (the craft floor bans glyphs for icons; the market rows now say "up $4" in words). [the
   named-styles step]
7. **The world's auctions keep no lineups** (part 4), so W18's alex has nobody starting and Tonight shows "Episode 5's lineup slipped
   by" for every frame at mid-season. Real (alex never set one), but it reads as the fixture's. [game-types-world.js, the next lane
   that shoots mid-season]
8. **An Outlast before its start** shows each castaway's points from episodes before the game's first ("Eric Macksoud · 1 point ·
   still in" on Couch Cup, which starts with Ep 6): game-view.ts castawayPoints isn't cut at the game's span as castawayEventStats
   is. (The recap card "Ep 5: 0 points · T2" before the start is fixed: none before the game's own first episode.) [L3 follow-up]
[L3 · redesign]

**579. ✅ Done 2026-12-20 (lane 3, parts 1 to 5; what was left moved to 580). Lane 3 (drafts and seasons): what part 1 left** (the redesign lane, session 29, 2026-12-20; docs/PLAN-game-types.md "L3";
the round docs/design-round/l3-intent.md, -pfd.md, -shape.md; decisions.md "Lane 3, part 1"; before frames
.ui-atlas/stories/game-types/l3-before/mid-alex/ and lane 1's after/<state>-alex/page-W3*, part 1's l3-wip/<state>-alex/). Part 1
built W3 Outlast's draft board kept, the race, one rule sentence, the grid's points, Scores' split, the watch along's team, the finale
call on its eve and the merge tag. **Part 2 built** (session 30; decisions.md "Lane 3, part 2"; l3-shape.md "A part 2"): W5 Best Ball
Bash in the world (on by default, every state but the draft; `bestBall: false` for check-moves-run), the board's auction form, best
ball as a moments game (cast points, reveal, no bench left, kind and tag), the waivers page's own points, the made call on the finale
card, the world's `moves` command and the end's answers, TwoWay's lift, "2.9 an episode", no race swatch, the strip's long titles.
**Part 3 built** (session 31; decisions.md "Lane 3, part 3"; l3-shape.md "A part 3"): best ball's counted module (the glance's "Ep 5:
your best 2 scored 4 points", the watch along's "+3 counts", My team's head and "counted 2 of 5"); W14 Race to 50 (a bounty), W14b
Secret Roles (roles and the top twist: the engine refuses them beside a race), W17 Guillotine and W18 The Market behind `--pairwise`;
the cut as "At risk · 1 point from safe" and knocked-out seats out on every view (TableRow.outAt); the race's own distance first; a
market's worth in dollars with no points race, deltas or bench beside it; the made call on the watch along's chip row.
**Part 4 built** (session 32; decisions.md "Lane 3, part 4"; l3-shape.md "A part 4"): W17r Cut & Redraft in the world (`--pairwise`:
a guillotine over Ep 1 to 4, then a New draft from Ep 5, each stage its own snake draft and board), a finished stage never a final, a
next cut, "in the finale" or Again; stages off the Games sheet; the overall on Tonight's card and the stage's page; the cut's "At risk"
on the Games row, Tonight and the watch along; best ball's line and tag; 578.4 and 578.5; an Outlast's winner call by big wins; the
check (critique 21/36, PFD 51 to 74, the cold read sure on all three waiver questions) and the first half of its batch.
Left, in order:
1. **The rest of the check's batch:** (a) a best-ball castaway's points: My team and Castaways say 6 (game-view.ts castOf,
   castawayEventStats) where the waivers page says 7.5 (PriceLogic.points) for Jelly in W5: one number, the game's table (find which
   is right; W20's castawayEventStats says 7.5 for the same table); (b) the overall's bars by stage (StagedStandings: a stage's loss
   drawn as hatched length makes alex's 2 as long as Riley's 4.5: a zero line, or "Guillotine −4 · New draft +6" with the total, and
   no footnote); (c) the Market's rows in dollars ("$38 · ▲$4 Ep 5", not points and "+0 Ep 5"), "Mike (no one's)" not "the free
   castaway" in a money game; (d) the claim sheet with four or fewer free: two cards and "Claim Mike", no slider or dropdowns (its
   slider label clips under the title), Taken folded to "9 taken"; (e) waivers' Back says "ZT Survivor" and the game chip clips ("Best
   Ball Ba"); (f) a key under the season grids (boxed cells: top that episode; red dots: lost a castaway) and a label on My team's
   sparklines; (g) the stage page's own track (the stage lit) and the overall plate's units ("Guillotine · −4 points · 4th"); (h)
   Home's "TUE" and Tonight's "EP 5" tags for one waiver deadline, Tonight's strip at three lines; (i) the race's sub-line ("29 to
   go" over "29 points to the finish" on the Games row), "Bounties" unexplained, "a cut every 2" with no noun; (j) the detector's
   findings (reviewer B ran on the live pages; it may have been cut short when the world came down for the quick checks: run it again).
2. **The after frames** on every state as alex, casey and sam (`--label=l3-after`; page views before the watch along's; the pairwise
   witnesses W14, W14b, W17, W18 and W17r with its stages at mid-season; in the final `game-types-world.js moves` and again
   `--call=Linnea`), the catalog's letters and FRAMES (tools/game-types/catalog.cjs; add W14b and W17r), `node
   scripts/game-types-grid.js check`, md and html, the grid republished, lane 3's story at 390 naming the decisions to overturn
   (parts 1 to 4) and the witness gaps (the bounty's votes, worth over time, the race's graph, "$34 left", Home's and the bell's cut
   words from old cards).
3. **Witness gaps to say in the story, not build:** "Bounty on Jenna" (no who-voted-for-whom in the fixture); worth over time; the
   race's line graph with the finish; "$34 left" while an auction is on (W5 isn't on the draft state's couch).
[L3 · redesign]

**578. Lane 2's leftovers** (the redesign lane, session 28, 2026-12-20; decisions.md "Lane 2, part 3"; lane 2's story). Each with who
takes it:
1. **The finale's scenarios, an engine step** (l2-shape.md §F): "Finale · you win if Jenna wins", "nobody can catch you", "you can't
   catch Jordan" need what one episode can still score for each seat (its people still in, the rulebook's most a moment can give, a
   captain's and the finale's multipliers, a pool's one more pick). Nothing bounds it today, so no view says it (first views never
   guess). The words are ready (modules.ts lifeWords `winIf`, finaleNotice). [engine · after the lanes]
2. **Objectives' witness:** the fixture's picks score nothing on a card of moments, so W15 is a lineup won by episodes won; objectives'
   ticks wait for lane 5's witnesses (W8 to W13). [L5]
3. **A bye on Rivals' My team** still shows "Ep 6 · your lineup · Locked" with three starters and the watch along's chip "Cristian 0 ·
   Eric 0 · Jelly 0" for an episode that doesn't count for you (the critique's first issue; the plate now says the bye): "You sit out
   Ep 6 · Next: Ada, Ep 7" in the lineup card's place. [L2 follow-up, or L6 with the Season league's bye]
4. ✅ Done (lane 3 part 4: after the merge there was no tribe to pick; it says so, and an open slot is "1 to do"). **A group slot left empty says "All set"** over "No group yet · Choose one above · no group, it scores nothing" (W20): "1 to do",
   the slot named in the game's word ("Tribe") with its own Pick button. [L3 with the draft board's slots]
5. ✅ Done (lane 3 part 4: "Nothing scored" rows). **The castaway's sheet lists only the episodes they scored in** (the cold read: Ep 3 and Ep 5 missing, so "+0 Ep 5" can't be
   checked there): a "nothing" row for each episode they played. [L3 or L4, the person sheet]
6. **Standings by the game's rule** (the critique's question): head to head and weeks won still show "Left on the bench" in points;
   head to head's record column ("Won · lost · tied" over "2–0–2", A4) and "points for". Whether Standings is composed from the win
   rule is the user's (lane 2's story names it). [the user]
7. **Cards kept before `weeks` and `sidePoints`** read a weeks-won or teams game as before until they're made again (no real game is
   either; no CARDS_FORMAT bump). [the cards lane, if a real game ever is]
8. The race swatch beside the total may read as a minus sign ("— 21") for some; kept as the sports lane's canonical part (named in the
   story for the user). [the user]

**577. ✅ Done 2026-12-20 (lane 2, parts 1 to 3; what was left moved to 578). The game-type plan's lane 2 (lineups and head to head): what part 1 left** (the redesign lane, session 26, 2026-12-20;
docs/PLAN-game-types.md; the round docs/design-round/l2-intent.md, -pfd.md, -shape.md; decisions.md "Lane 2, part 1"; the before
frames .ui-atlas/stories/game-types/l2-before/mid-alex/, the part's frames l2-wip/mid-alex/). **Built in part 1** (db54d43f,
b8635515): the race over Standings' rows (RaceChart with a `floor` for a bank; a row's swatch; a row lighting its line, its face opening
you and them, "You and Riley" under a lit row; no bar from 0; head to head's race in wins), everyone's bench on Scores and "Left on the
bench" on Standings (each episode the best lineup differed), a player's scoring split by its sign in the game (src/lib/game/
player-scoring.ts: the lineup row's "7.5 points · Ep 5 +4 −1" and its signed chart, `ScoreSpark`, for every spark; the person's sheet's
For, No points and Against with the season's sums; against in Ember, never red), the plate in the lead's grammar ("Tied 2nd · 1 point
behind Jordan"; "5th · you sit out Ep 6 · 0 wins, 2 losses, 2 ties"), "points" for "pts" in the goal words, the captain's "×2" tag
and "Captain" in its line (no white block), head to head's schedule (MatchupLogic.view `schedule`, read only) and Matchup ("Riley won by
2" in the ink, both benches, "You and Riley", the other games' "and" and records in words, Your schedule with the playoffs and the
bracket), W4 Rivals in game-types-world.js (every state but the draft), shots' `tabs-W*` and `cast-W*`. Left, in this order:
(a) **head to head on the glance views:** the chip ("Up 3", "Won", "Lost"), the watch along's row naming the opponent while it plays
("Riley · up 3": BACKLOG 572.2; the games read carries no matchup), Tonight's card and the Games row in the one grammar ("3rd · Riley
next"), W or L and "You lost to Riley by 2" on the reveal's game slide; the playoffs' plate ("Semifinal · Jordan next", "Out of the
playoffs"); (b) **the reveal's Your season slide** with the race (576 (m): the first points game's RaceChart at the slide's width)
and the reveal's line stepping; (c) **waivers' three questions** (l2-shape.md §E: the window on the episode timeline with "Open until
Tue 8:00 PM", "Carter went home: pick a replacement · 1 to replace · 2 claims left", taken players greyed with the owner's face or
shared faces stacked; the words: "You may swap 1 player for anyone free", "You're 1st in line of 4", "2 points each time one of yours
outlasts a vote", "close" for the deadline and "run" for the process); (d) **the finale** (576 (i), (k)): "Finale · you win if Jenna
wins" at a glance and the finale push, and the witness world writing real notices so the bell's lines get frames; (e) **the marks:**
double points said once on the episode and "+9 (×2)" in the why, a slot's tribe colour, "Only you have Jenna"; (f) **W15 and W20
pairwise** (weeks won's crowns, couch teams' totals with faces, objectives' ticks, a race's finish on the graph; tribe slots and a
captain); (g) the after frames on every state as alex, casey and sam for W1 and W4 (`game-types-shots.js --label=after ...
--views=...,tabs-W1,tabs-W4,cast-W1`), the catalog's letters and FRAMES from them, `node scripts/game-types-grid.js check`, `md`,
`html`, the grid republished at its URL; (h) the check (Impeccable critique, PFD evaluate, a cold read) and one batch; lane 2's story
at 390 with real pictures (story-build.py; .ui-atlas/stories/lane1-story.json is a model): before l2-before/, after the frames of (g).
Noticed in part 1 and left: the race swatch reads as a dash before a name at 14 px (the sports lane's canonical part: judge it in the
check, change it in race-chart.tsx only); `rec()` drops a zero tie ("2–0") where Standings' column head says "Won · lost · tied"; the
season grid's "PLAYOFFS" rule is dashed (no-dashed-styling: kept unless the user asks); a bank's race on Standings is untested on a
real bank game. **Part 2 (session 27, 2026-12-20, 4e2b8471, 7188d3fe): (a), (b) and (c) done** (decisions.md "Lane 2, part 2": head
to head on every view from match-words.ts `matchOf`, the chip kept as the place by Impeccable clarify; the reveal's slide, ladder and
winner slide in records; Your season's race; waivers' head, plate and Who's free). **Left for part 3, in order:** (d) to (h) above,
plus: (i) the claim sheet shows the holders' faces too (the page does); (j) the main session's two notes for the check: the race
swatch moved beside the total as a 20 px run of the line (as the sports lane did, e7806f52 on redesign-sports), and the lineup row's
"Ep 5 0" checked (part 1 says "nothing in Ep 5") with the person's sheet found from the row in the cold read; (k) a playoffs world
for W4 frames (alex is out of them in the final state; riley in the final shows "Final · Jordan next"). **Part 3 (session 28, 2026-12-20, 4def03dc, 5844f643): (d) to (k) done** (decisions.md "Lane 2, part 3"); the check and its batch; lane 2's story; what's left is 578. [L · redesign]

**576. ✅ Done 2026-12-20 (lane 1, parts 1 to 7; what was left moved to L2, L3, Home's 573 and the sports lane: see part 7). The game-type plan's lane 1: what part 1 left** (the redesign lane, session 19, 2026-12-19; docs/PLAN-game-types.md; the round
docs/design-round/l1-views-intent.md, -pfd.md, -shape.md; the before frames .ui-atlas/stories/game-types/before/<state>-<who>/, all six
states and the held end, as alex, casey and sam). Built in part 1: the composer (src/lib/game/modules.ts: 48 modules at four sizes,
`leadOf`, `modulesOf`, `lifeOf`, the words `leadWords` with the fact, `lifeWords`, `heldWords`, `glanceLead`, `glanceLife`), the tools
(scripts/dev-test/game-types-world.js, game-types-shots.js), the watch along's layout A (the season's chip form, the colour square, the
fact in sentence case, no rule on each face, the quiet dot for a change unseen) and its door (real faces, the season's standings, no
"VS", no big place, a quiet Early), layout B behind `?wa=swipe` (dev only), the held results words and "You won Lineup League" in the
bell after your reveal. Left, in this order:
1. **The two release checks and their fixes** (HANDOFF's release checklist, must pass before the redesign ships): moves from Tonight
   run in place (check-moves-run.js; the strip's own-pace sheet move goes to the game page today: strip.tsx `href: ...?to=move`), and
   Reveal's wait (check-reveal-wait.js; pace-plate.tsx, reveal-ask.tsx, game-page.tsx, dock.tsx).
2. **Layout B settles on the last card** instead of the chosen one (SwipeTrack's first scroll); the compare's "Compare with someone:
   tap their row" becomes the shape's face chip group; the cast rail's boxed opener a plain chevron (layout A's fourth removal).
3. **Tonight's card** to the shape (a 112 px card: the chip, the fact, your people; the rail, the "You" and "Ep 5" columns, "T2" and the
   yellow ring gone; before the start in Up next with no place; the finale line; the end card; archived filtered out: night.tsx:761).
4. **The Games sheet row and the Games tab card** (the lead's fact and chip; the old two-word kind gone; ended and archived rows), **Home**
   (the held plate, the finale, the champion plate until the next game on that show starts, dismissable), **the bell and push** (the
   draft's "Your turn in the draft", the finale's "you win if ..."), **the reveal** (a slide a game, "You won" for every kind) and **the
   game page's lifecycle cards** (no places before the start for any kind; a watcher's look-in on an ended game, never Join).
5. The check (critique, PFD evaluate, a cold read), one batch, the after frames on every state, the catalog's letters and FRAMES, the
   grid republished, the story (the watch along's A and B side by side for the user's pick; the reveal's game slide for each witness).
6. `claims` (waivers) now carries the user's three questions as its cold-read test (the catalog); its glance rows in this lane, its
   pages in L2 and L3. `player-scoring` (the user's ask, 2026-12-19 ~11:30 PM) goes to L2.
**Part 2 (session 20, 2026-12-20, a3d26108): 1 and 2 done.** Both release checks built, failing on the old code and passing (HANDOFF's
release checklist; decisions.md "Lane 1, part 2"; l1-release-shape.md): the moves run (moves-run.tsx, a replacement's claim as a sheet)
and Reveal's wait (the sweep, the blocked ask, the reveal drawn under it, reveal-prefetch.ts, "Seen it, show me" too). Layout B's settle,
the compare's face group and the rail's chevron done (not yet shot). **Left for part 3, in order:** 3, 4 and 5 above, plus: (a) the
multi-episode guard (step-through.tsx StepGuard, sam's "Seen Ep 4") still opens the reveal on its loading frame: give it reveal-prefetch's
wait; (b) the run's sheets and the reveal's wait in the story (the filmstrip frames: .ui-atlas/stories/reveal-wait/<path>/); (c) a run
in the episode night's window (NightPlate's own taps) and a sport's strip aren't runs yet; (d) the run's "Saved · N still to do" counts
skipped steps, not a step saved but still short (a lineup saved 2 of 3).
**Part 3 (session 21, 2026-12-20): (a) and 3 done** (decisions.md "Lane 1, part 3"): the guard's wait (check-reveal-wait.js
--path=steps: 5 fail before, all pass), Tonight's card (board.tsx BoardCard, src/new/ui/place-chip.tsx; every state shot as alex,
casey and sam in .ui-atlas/stories/game-types/wip/), the Games tab card's kind word and yellow goal gone, archived games off Tonight;
game-types-shots.js gains `board` (the cards closed). **Left for part 4, in order:** 4 and 5 above (the Games sheet row and its
Archive group; Home's held plate, finale and champion plate; the bell and push; the reveal's slide a game and "You won" for every kind;
the page's lifecycle cards; then the check, one batch, the after frames on every state with `board` among the views, the catalog's
letters and FRAMES, the grid republished, the story), plus (b) to (d) above and: (e) the opened card of an ended game is its final
standings only (the season's line and bests wait for the end card); (f) a watcher on an ended game sees no Tonight card (CouchGames'
read leaves over games out); (g) the opened card's plays still rank "1", "2" (BoxBody: lane 2); (h) Tonight's watcher card has no Join
(the shape's Join where the chip would be: joining is in the episode block today); (i) the finale's "you win if ..." needs finale
scenarios on the glance (the card says "Finale next · <fact>"); (j) Couch Cup's due replacement isn't the card's dot (boardState reads
the game's own move, not a waiver claim).
**Part 4 (session 22, 2026-12-20, ecb53ad4): the Games sheet row, Home, the bell and push, the reveal done** (decisions.md "Lane 1,
part 4"): the row's fact and chip from the hub (modules.ts cardWords, shared with Tonight's card), ended rows and the Archive group;
Home's held count, the finale's set plate, the champion plate (closed on the account: migration 0484); "Your turn in the draft"
everywhere, the end push with the news first; a reveal slide a game with the winners' slides and Your season (game-types-shots.js
gains `beats`); boards' ties "1st" twice. Frames so far: .ui-atlas/stories/game-types/wip4/ (end-alex, end-casey, mid-held-alex,
end-held-alex beats). **Left for part 5, in order:** (5) the game page's lifecycle cards (league-page.tsx: before the start's card and
"Who's in" for every kind; the finale card under the plate; the end card first, its three-card track; the archived branch; a watcher's
look-in on an ended game, never Join); then the check (Impeccable critique, PFD evaluate, a cold read), one batch, the after frames on
every state as alex, casey and sam (with `board` and `beats`), the catalog's letters and FRAMES, the grid republished, the story; plus
(b), (c), (d), (e) to (j) above and: (k) the finale push ("Finale tonight", gated on the reader's mark at the episode before) and the
finale's "you win if ..." on Home's set plate and Tonight's card, both waiting on (i)'s finale scenarios at a glance; (l) a watcher's
end lines in the bell and the champion plate's watcher form ("RILEY WON LINEUP LEAGUE"): the hub's games are only the ones you play,
and the reveal of a show you only watch doesn't reach the couch's games; (m) "Your season" and the winner's slide carry no line chart
or run chart (the main session: "the race needs its picture too"): the page's end card's second card, or a picture on the slide, the
check's call, and the slide's empty space under the list; (n) the walker's route l steps 13 and 14 (a sports game's live Plays and
Stats) not taken on 12-20's world ("alex's answer: 400"), outside this part's diff: look first whether the world's sports fixture
drifted with the date; (o) the slides' game squares can share a colour (gameMark: Lineup League and Pool Party both teal on one
world); (p) the champion plate's tag on its art and the reveal's slides want the critique's eye (no check ran yet on part 4's
screens). Then close or move BACKLOG 572, 573 and 575's glance leftovers and this item.
**Part 5 (session 23, 2026-12-20, b84e9a01 and 7f3f8311, then its hand-off): the lifecycle cards and (e), (o) done** (decisions.md "Lane 1,
part 5"; l1-lifecycle-shape.md): before the start's card and Who's in for every kind; the finale card (what it hangs on, no guess);
the end card's three-card track and Final taking Standings in; archived read-only; a watcher's look-in on an ended or archived game
(the archived page read for a watcher too); no live start at the finale where it can't matter, on the page; a glance row's fact on one
line (the gap first); each game its own colour; Tonight's opened ended card with the season's line and bests; Outlast's last episode
as faces; "points" in the end lines. game-types-shots.js gains life-W1..3. Frames so far: .ui-atlas/stories/game-types/wip5/ (before,
final, end and archived, alex and casey). check-moves-run, check-reveal-wait (pace, airing, steps), the six unit files, the walker's
g and h pass; route l's steps 13 and 14 still not taken (as in part 4: (n), outside the diff; not yet compared against master's
world). **Left for part 6, in order:** (q) **the type system across every screen the redesign touched** (the user, 2026-12-20 2:13
and 2:25 AM, relayed: "'Starts Episode 6' has a different font and feels a bit incohesive ... double back in everything then send me
the before and after and keep going"): Intent, then PFD, then Impeccable (typeset, then critique) over Tonight, Home and its Games
sheet, the game pages (every tab, the lifecycle cards), the reveal, the watch along (overview, chips, chat, stats panel), Settings,
Score it and Start a game's gallery as one set; the roles in DESIGN.md (page title, section head, card title, row, control, label);
one batch; the lane-1-scoped analysis to start from: l1-type-intent.md, -pfd.md, -shape.md (24 changes in 9 files; its open
choices: Tonight's game name leaving caps, the move buttons at Btn's 15 px); the sports lane's cards need the same rule (31 caps card
titles at six sizes: the main session passes it on); (r) **the before-start card's purpose** (the user: "What are we calling this
circled section, what is its purpose?"): justify each part or cut it (the pictures repeat the plate's line, the faces the Who's in
tab, about 227 px above the move, "Starts Episode 6" read as the airing); the main session recommends folding it into the plate;
(s) **the before and after story** of the type pass, frame by frame at 390 with real pictures, its link to the main session; (t)
**the season graph's faded lines** (the user's suggestion: "faded lines of other players ... could help the user track there
strength and compare"): each other line ending in its owner's face and total, labels nudged apart, the leader a step stronger, a
row or label lighting its line, yours the one solid line; through the dataviz skill, on every running-total graph, a choice
recorded for kinds without one; (u) Final's ladder: "0 Ep 13" under each name says nothing, and bars from 0 make 62 and 60 look the
same; (v) the other join doors (Tonight's Join row, the Games sheet, the invite page) still offer a live start at the finale: JoinGame
needs the season's last episode (couch-joins.ts) for JoinStart's `lateFrom`; then the check (Impeccable critique, PFD evaluate, a
cold read) over every view lane 1 touched, one batch, the after frames on every state as alex, casey and sam (board, beats and life
among the views), the catalog's letters and FRAMES, the grid republished, the story; plus (f), (h), (j), (k), (l), (n) above and (m)'s
reveal picture, which goes to L2 (its seed has the reveal's line stepping). Then close or move BACKLOG 572, 573 and 575's glance
leftovers and this item.
**Part 6 (session 24, 2026-12-20, b1b72857 and 36fe218e, then its hand-off): (q) to (v) and the check done** (decisions.md "Lane 1,
part 6"; design-round/type-intent.md, -pfd.md, -shape.md, -check.md; the type story https://claude.ai/artifact/VsPtMTYPYukrk2fG4nHwBR):
one type system, two layers (broadcast caps on pictures and the ground; normal width inside a card, a sentence never caps), the roles in
DESIGN.md, `type-head`, `type-label`, `type-kicker`; the before-the-start card folded into the plate (BeforeLine, the pictures to Rules);
the season graph is the sports lane's race graph (canonical: src/new/sports/race-chart.tsx, src/lib/sports/race.ts); Final's ladder;
`JoinGame.lateFrom` at every join door. check-moves-run, check-reveal-wait (pace, airing, steps), the six unit files and sports-race pass.
**Left for part 7, in order:** (w) the after frames on every state (before, draft, mid, final, end, archived, and held mid and end) as
alex, casey and sam with every view (board, beats and life among them), the catalog's letters and FRAMES only with frames (the
lifecycle modules' letters and notes are stale: before-start, finale-card, end-card, archived), `node scripts/game-types-grid.js check`,
`md`, `html`, the grid republished; (x) lane 1's story (before and after on the same frames; Tonight's cards closed and opened; the watch
along's A and B for the user's pick; the reveal's game slide for each witness and the season's end slides; the champion plate; the
page's lifecycle cards; the moves run's sheets and the reveal wait's filmstrips; the open items); plus (f), (h), (j), (k), (l), (n) above
and BACKLOG 573 (1) and (8) (the glance views' ticked faces and the strip's move grammar). Then close this item. To L2: a standings row
lighting its line and the row's line swatch (where the graph sits over its rows: `points-race` on Standings), the reveal's Your season
picture ((m)), RaceChart for a bank (a floor on the sports file). To the sports lane: the type rule on its cards (31 caps card titles at
six sizes) and RaceChart's caption and step labels to `type-label`.
**Part 7 (session 25, 2026-12-20, 0296f8b0 to its hand-off): done, and this item closes** (decisions.md "Lane 1, part 7"; lane 1's
story https://claude.ai/artifact/JUJNoyx3K1xhMgYucjnSLF; the grid republished): (f), (h), (j), 573 (1) and (8) built; the after frames
on every state as alex, casey and sam (.ui-atlas/stories/game-types/after/); the catalog's letters and FRAMES; the frames' batch (the
door's "22.0", the finale's "Join from Ep 13", the pool grid's header). check-moves-run (now with `--frames`), check-reveal-wait (pace,
airing, steps), the unit files and the walker's g and h pass. **Moved:** to L2 (its seed): (i) and (k), the finale's "you win if ..."
at a glance and the finale push, both waiting on finale scenarios a glance can read; (m) Your season's picture on the reveal; the
witness world sending real notices so the bell's lines get frames. To L3: the before world's Couch Cup (an Outlast whose start is set
to Ep 6 after Ep 5 was played) counting the earlier episodes on the watch along's chip ("2nd", "Carter Out Ep 5"): check whether an
Outlast started late does. To Home's leftovers (573): (l), a watcher's end lines and the champion plate's watcher form (the hub reads
only your games); the strip's tag naming the first move's episode ("EP 5" over a replacement and an Ep 6 pick). To the sports lane:
(n), the walker's route l steps 13 and 14 (the live view opens on Watch from; the walker picks no start).

**575. A game's page by type: what piece 6 left** (the redesign lane, sessions 16 and 17, 2026-12-19; docs/design-round/games-intent.md,
-pfd.md, -shape.md; decisions.md "Piece 6"; built in ba3a016f; the check and its batch in f1d292e3: games-critique.md 20 to 28/40,
games-pfd-eval.md 43 to 64/100, games-cold-read.md, games-batch.md). (1) **The user's review (2026-12-19 ~9:50 PM, relayed):** "it seems
like we missing head to head and other variations ... in standing i feel a line graph might be either a better representation or a good
additional component. Sometimes we want to know who we left on the bench, or what other players left on their bench. I feel like we are
missing that holistic view and really thinking of the perspective of each game type and it's modifiers." So: Standings where points
decide gets a running-total line graph (one line a person in their colour, you in white; the bars stay as "now"); Scores shows everyone's
bench an episode ("Riley left 6 on the bench: Ori +4, Devin +2"); head to head, captains and other dials, drafts, the peeks (Tonight's
card, the watch along's overview, the Games row) and the lifecycle (before start, the final, the win card, archived) wait on **the
game-type planning session** (the user approved it 2026-12-19 ~10:05 PM: "Make sure the 'every view' is stressed as well ... it's just as
important in the other smaller glance views. Expanders are totally acceptable btw"; its brief: .session-loop/notes.md's first block),
which carries these. (2) Built later in the spec: the pool's Castaways opening on a Picks chip; Picks' next episode as its own page;
You and them opening at the door's episode with both benches; the pool's castaway sheet's foot "Pick Danny for Ep 6". (3) Shape's motion
(the pick's lift fading in, the swap's rows trading places by FLIP) and its white blocks elsewhere (CAPT on a face, the ×N badge). (4) Not
shot: a due lineup (its one yellow), a pool of 18+ or on lives, a captain, 7+ Scores rows, a used face's tap, a failed save, light mode,
large text; Pool Standings' first view is 87 words against 70 (the grid's names). (5) Then Outlast and the draft board (the census's
5a). (6) **Planned** (session 18): the game-type plan (docs/PLAN-game-types.md) carries (1), (2), (4) and (5) into its lanes: the line
graph and everyone's bench in L2, Outlast and the draft board in L3, the pool's leftovers in L4, the peeks and lifecycle in L1; (3)
goes with the lane that builds each part. [M · redesign]
Lane 1 (parts 1 to 6, BACKLOG 576) built (6)'s share for L1: the peeks and the lifecycle cards; the rest is in L2 to L4's seeds.

**653. Every stat: what the build left** (branch `episodes-round`, 2026-12-22; the story:
https://claude.ai/artifact/RRD5UcH3sAQvSFwH4R13zo; PLAN-every-stat.md, "Noticed").
(a) The castaway's sheet, the games' stats tables and pick lists by the stats' short names and "Tied 2nd", votes counted as votes. [M]
(b) A night with two votes: both of them, once a source has them (survivoR's `vote_history`, design-round/every-stat.md section 7). [M]
(c) A result a couch's game has no event for scores nothing there: check the three real leagues' rulebook copies against the season's. [S]
(d) "Has a shields" on The Traitors (`holdings.ts holdsLine`). [S]
(e) check-new-hub.js reads screens from before Tonight A 2.0: bring it forward or retire it (also 651). [M]

**574. Your settings: what piece 5 left** (the redesign lane, session 15, 2026-12-19; the story: https://claude.ai/artifact/R1fjD6CEN7QWRX6of9jdaP; docs/design-round/settings-*.md).
(1) The user's choices, built one way each (decisions.md "Piece 5"): the notification kinds hidden until a phone gets them (Round 1 drew
them off, "Chosen"); Couch chat said short (All · Skip spoilers · Never); the asks' two buttons equal; Your shows under its own heading;
the name your couch sees stays the sign-in name. (2) A show set to show results straight away (the season read's `you.results`) isn't
listed under Spoilers: the home read doesn't carry it. (3) Not shot: held games, notifications on for this phone (a real subscription),
someone on no couch, the iPhone and blocked plates, a phone's "Add to your Home Screen", light mode. (4) Focus back on the control when an
ask closes; arrow keys across a Segmented choice; `truncate` on choice labels at large text sizes. (5) Your phones names an unknown user
agent "A device"; "Signed in on 2" worries someone with one phone. (6) Same as phone, on a computer ("Same as this device"). (7) The cold
read's words still to weigh: couch, watch along, "your moves lock", "You run it". (8) closed 2026-12-23: story-settings.js
(settings Round 0's capture) is gone, the walker's route u replaces it. (9) `text-[#121018]` in sheets.tsx's faces, for
the chyron ink token. [S · redesign]

**573. Home: what piece 4 left** (the redesign lane, session 14, 2026-12-19; the story: https://claude.ai/artifact/JigwZAKpfswNUCfRZRCfby; docs/design-round/home-*.md).
(1) Ticked faces on the hero's plate for who's done the move, and on All set (PFD R15; the home read needs who did each move); (2) the
strip's due line as its own 44 px target opening the picks (R16); (3) the Scores sheet by day (Today, Tomorrow, later); (4) the guide:
one card per matchup (a game filed under two seasons is one), Live and Final chips, its tap opening the matchup, and a team's game named
by the league's week (the map's plainly wrong 10: "Week 3" in Week 12); (5) Your games' sports rows with the two teams' marks (piece 2's
matchup row) instead of the season's art; (6) a brand-new couch's "Start a game" plate and Invite row (Get the couch going stays until
then); (7) On the couch's same-kind lines joined, never your own; (8) Tonight's due strip naming the game ("Couch Cup: replace Carter",
moves.ts) and one grammar for a move's words ("Replace Carter" against "Make your episode 6 pick"); (9) the first views over PFD's word
budgets (Alex 78 of 65, Casey 64 of 55): the repeats left are the couch's name and the strip's abbreviations beside their logos; (10) the
strip's fields at rest under On TV (R2: gone with the older Home); (11) the Faces count tile at six players ("+2 · 6 playing"); (12) "Zt Scf's whole schedule"
re-cases a name; (13) check-new-episode-games.js's two "Commercial break" steps (This week only's cards) need moving to the show's tabs;
walkthrough.js's All games steps ([data-playing]) to the sheet's [data-your-game]; (14) the strip's tomorrow rule has a unit test but no
frame (the world's "tomorrow" game drifts with the run's date).
Lane 1 part 6: (1) and (8) (the glance views' ticked faces and the strip's move grammar) moved to BACKLOG 576's part 7; the rest stay
with Home.
Lane 1 part 7: (8) built (the strip names each move's game in one grammar); (1) built where the read carries it (Tonight's opened card:
who's set, ticked); Home's plate and All set still wait on the home read's per-seat moves. Added from lane 1: (15) a watcher's end
lines in the bell and the champion plate's watcher form (576 (l): the hub reads only your games); (16) the strip's tag names the first
move's episode ("EP 5" over Couch Cup's replacement and Pool Party's Ep 6 pick).

**572. The watch along's overview: what's left** (the redesign lane, session 17, 2026-12-19; the user's answer ~8:35 PM: "with sports
it's very important that the field components are always shown ... a quick reference up (show what our picks were, our lineup,
predictions, etc) ... With shows it's also very important to have the cast quick reference component"). **Built** (docs/design-round/
wa-overview-intent.md, -pfd.md, -shape.md, -critique.md, -pfd-eval.md, -cold-read.md; decisions.md "The watch along's overview"; DESIGN.md
Watch along): the split kept, an overview pinned on top (Yours: a chip a game with your place, the Calls chip pinned, the chosen game's
people; then the cast rail, or the field), the chat under the seam with about two thirds of the room; the split's stops kept per person
and kind; Tonight's door (sports: Plays and Stats); a scored moment as a card saying the games it moved. The A/B/C switch, the games cap
and today's top pane are gone (watch-layout.tsx, wa-dock.tsx deleted). Left: (1) the person sheet's "Yours in Lineup League (starting)"
line and "Score it for Aaliyah" (Score it from a face); (2) head to head's opponent line on the row (the live games read carries no
matchup); (3) a change behind the chips' fade at 8 games (the green pip), and the slow glance's quiet dot: **the user, ~11:00 PM: "dot yes, no buzz, keep people at the top"** (decisions.md, "the user's answers, and sideways swipes"), so a changed chip keeps a quiet dot until you next look, nothing buzzes, your people stay at the top; the top's clutter ("I'm not entirely sold on the top layout because its a bit cluttered") and one card a game with a swipe go to the game-type plan's lane 1 (docs/PLAN-game-types.md);
(4) going home played on the rail (the card still plays it); (5) sports: the "+1.5" on its chips, live calls you're in as answer chips,
a lineup or draft's players on the row, your player underlined in the field's result line, the scoring play as a card in the chat,
"Your games didn't load"; (6) a door settling on a row's edge (it opens to 80% now); (7) the header's clock ("15:21 · Your clock" read as
3:21 PM), the bar's dot read as a playhead, Score it's and the game button's places differing between shows and sports (the cold read,
outside this round); (8) a tribe call still open after its stage is scored (scoring Reward doesn't close "Who wins Reward?").
Lane 1 part 6 moved its glance leftovers: (2) to L2 (head to head's opponent on the row), (5) to L6; the check's cold read adds the
"COUCH" chip beside the "Couch" filter and "2 of 4 still in" against the page's "2 of 3". The rest stay here (the watch along's own round). [M · redesign]

**545. A team's own total on the matchup screen ("Giants score more than 23?")** (the redesign lane, 2026-12-19, session 4: More
ways to play left it out). The engine settles a game's total and its margin, never one side's score (answers.js standingIn's `final`
takes `total`, `margin`, `winner`); a team defense's points allowed (football.ts `PA`) isn't it either (Yahoo's rule leaves some
return touchdowns out). It would need: standingIn's `take: 'score'` with `of` a side, schema.js and check.js accepting it on an
over/under settled by the final, game-words' words for it, and game-asks.ts an offer (a side's line from the book's total and
spread, else the sport's points a game halved), then a row in the fold after the 2nd half. [S-M · sports]

**544. Production's sports pick games and "shown as made"** (the redesign lane, 2026-12-19; waits on the user's OK: production data).
New sports games show their picks as they're made (the user: "Don't hide picks until kickoff"): the sports defaults and Make a game
carry `shown: 'picked'`. Games already started keep the spec they were made with, so production's running Pick'em, Pick a few and
made games stay sealed until each game's start. To switch them at a release: a one-off migration adding `"shown": "picked"` to each
sports league's side and person questions (`settings.game.ask[*]`, only answers in schema.js SHOWN_ANSWERS, never a bracket or a
number), run once with the user's OK; or leave them to end on their own (a week's Pick'em ends with its week).

**293. The live view split's leftovers (sports-polish, 2026-11-29; .impeccable/mocks/live-split, live-view.tsx, live-strip.tsx).**
(a) The NBA court and the NHL rink were watched on real games at 390 (2026-11-29, `scripts/dev-test/watch-live.js`: four NFL,
five NBA and an NHL game, live and behind) and fixed from it (hockey's time left, power plays, a three-digit score, same-coloured
sides); the replayed check worlds are still the NFL's and MLB's only (extend sport-live-fixture.js for a gated check). (b) A couch message waits for your
moment by when it was posted: one said by someone behind live reaches friends later than it could (a column for the poster's
moment would place it exactly). (c) Not built, as the data can't say it safely: the NBA's bonus (which fouls count) and a power
play's time left. (d) The split is fixed 60/40 (the user's open pick: 60/40 or 50/50, fixed or draggable). [S · sports]

**296. A live clock between ESPN's updates: the NBA's (the NFL's is on).** The NFL's runs live since 2026-11-29 (nfl-clock.ts
`liveNflClock`): it waits for the play snapped at ESPN's clock before running, holds through breaks (a TV timeout, a team's, the
two-minute warning, a quarter's end, each in the list within 20 s of the clock that starts it), and never ticks back up while ESPN's
value stands. On Raiders-Browns' recorded feed ESPN's next value lands a median 7 s from it, never over 32 s (ESPN's frozen clock:
29 s, up to 52); what's left is ESPN's feed bursting two snaps through seconds apart. The NBA's (`nba-clock.ts`) still runs on from
every change, as the NFL's first try did, so it's off (live-view.tsx ESTIMATED): give it the same wait-and-hold, record an NBA game
with `node scripts/dev-test/nfl-clock-live.js --event=<id> --raw=<file>` and score it with `nfl-clock-replay.js --raw=<file>`
(an NBA variant to add) before turning it on. [M · sports]

**294. Live calls (A15) behind the chat's game button: done 2026-11-30.** The game button opens Make a game (step 4), its Call it
chip a call at your moment, its card in the chat (step 5: PLAN-make-a-game.md). [design + engine · sports]

**295. A follow made by Start a game before the fix (2026-11-29).** Start a game on a team's sheet followed the team's season
as it opened, so backing out left a follow the couch was told about ("started watching Chargers, 2026 season"). Fixed (/api/sports/add's
`follow: false`; starting the game follows it); follows already made that way stay until unfollowed. Ask before removing any in
production. [S · data · ask first]

**253. A game that's on, said in its own sport's words (A1, PLAN-sports-couch.md; what's left since the scores strip went with the older Home, 2026-12-25).**
(a) Games you play (`/api/sports/mine`) are your sports seasons' linked games from two days back to two weeks on: a slate Pick'em's later games show
as each becomes the season's next. (b) A1b: baseball's inning, outs and bases, hockey's power play, soccer's minute and red cards, each as its season
starts. [S–M · sports]

**254. The league follow's leftovers (A2 and A3; the league card itself went with the older Home, 2026-12-25; PLAN-sports-couch.md; the sports-couch lane, 2026-11-22).** (a) A sports Pick'em is
named "Predictions · Game 1" (the engine's spec family and its span: describe.js), on the Games tab; "Pick'em" (and the game it's on) would read better: name it in its own step, every surface at once. (b) A soccer
league's line shows its season ("2026-27"), not a round: a round needs every fixture (league-now.ts). (c) **Done in A3:** a
league followed for itself is on Home (league_follows). (d) The league sheet
an off-season card opens says only "No games this week": B1's page. (e) **Decided** (the user, 2026-11-22, approving A2 as
built): the week stays quiet caps, not the caption tag the critique suggested. (g) Noticed in A3: in check-sports-couch.js's browser, once the run reaches the guide step, the hub's sports
reads (`/api/sports/week`, `/api/sports/league/now`, `/api/listings/week`) stay open past 30 s, on A2's code too, though each
answers in under 200 ms when asked alone against the same stand-in; the check now waits for the guide's button instead of a quiet
network. Find what holds them (the dev server's ESPN fetches for the check's stand-in, most likely). (h) Your team (A3) changes
only order and words so far: the couch's table by team and rivalries (B1, C1) are what will use it, with each follower's
`myTeam` already in the couch's read. (i) **Decided** (the user, 2026-11-22, at A3's review): Following stays the quiet fill with a
check everywhere, the team sheet's toggle too. (j) **B1 session 1's open look items** (league-page-check.md; the user, 2026-11-22: with
B1's next tab): the move strip breaks as "Fill in your sheet / · 1 question"; off-season leaves an empty "Play" heading on This week;
the season rivalries' overlapped xs marks cut four-letter codes. **Done in B1 session 2** (not merged): the move alone on its line,
its count first on the small line; no Play heading over nothing; the marks side by side. (d) is answered by B1's page (Off-season in
its bar and rows). (k) Noticed in B1 session 2: before the profile read answers, Hide sports scores reads as off, so a sports screen
can show a hidden result for a moment (the hub's strip, the team sheet). Scores waits for the setting and the shared scorebug no
longer marks a game seen before it (the leak that kept it shown, fixed); the flash elsewhere is open: hold results until
`useHideSportsKnown` on every sports screen. **Done in B1 session 4** (not merged): `useHideSports` reads as on until the
profile answers, so every sports screen holds results by itself; check-sports-couch.js holds the profile back and finds no score. (l) The ask sheet's explanation ("moves how far you've watched to its week, on every
season you follow with it") reads hard (both reviewers in B1 session 2's check): one short line per choice, on the strip and Scores
alike. (m) The shared game row on the guide's Sports and a team's schedule (round 1's R3: one row everywhere): the guide in its own
review, the schedule with B2's team page. **The team's half done in B2** (not merged): the page's game on now is the shared scorebug
and its schedule rows the bug's one-side form (its status column and spoiler rule; the two-team form is the user's named choice in
B2's story); the guide's Sports still to do. (n) **Decided** (the user, 2026-11-22, approving B1 session 2): no Play on Scores' rows; a row opens its
game, and B4's sheet holds Play. (o) Noticed in B1 session 3 (the Games tab's check, both reviewers): the couch's join sheet speaks
a show's words on a sports game ("It plays Episode 12 only: make your pick before you watch it"); a sports game's join sheet in
its own words (the week or game it covers, when picks lock). (q) After the lane's merge (the user, 2026-11-22, B1 Chat's review): a chat count on each game row (Scores, the hub's strip)
that opens the game's thread in the league's room. (r) The same: the room's latest line on This week (round 2's item 5).
(s) **Decided** (the same review): a fantasy game's own chat and the room's thread for the real game stay apart; watch a real
Sunday, then decide whether a game's chat shows inside the room (tagged by its games, as linked leagues share one chat).
(p) Solo sports play (C4): a sports start needs a couch today, so
a solo player's Games tab offers Start a couch · Join one and nothing to start. **Decided** (the user, 2026-11-22): wait for
C4; nothing interim that C4 would make obsolete.
[S · sports] **Done 2026-11-22 (after the merge, in the lane; not pushed):** (a) a sports start takes the board's name for its game ("Pick'em", "Squares") unless named; (l) the ask sheet says one short line under each choice, and Scores' Show all one line; (o) the join sheet speaks of games and kickoffs on a sports game ("It covers one game, Sun 1:00 PM: make your pick before it starts"); (q) Scores' rows carry "N messages in its thread" into the room (a count, never a word); (r) This week ends with the room's latest line, passing over a thread's talk since kickoff for anyone hiding scores.

**255. Rivalries' leftovers (C1, PLAN-sports-couch.md; the sports-couch lane, 2026-11-22).** *The card these are about went on 2026-12-23: no
screen had drawn it since 2026-11-29. (a) stands; (b) to (e) wait until rivalries have a screen again.* (a) A game page's one-game sides are
listed home first ("ZT Jets at ZT Eagles" for Eagles at Jets): the listing's team order (answers.ts `sideFaces`), every Pick'em on
one game; away first, as everywhere else. (b) A person's episode sheet (game-sheets.tsx) shows their answers only after the lock, so a
rivalry's public side isn't on it before kickoff; show a `shown` side there too. (c) The couch's rivalry record across seasons: the
card says "this season"; earlier seasons' meetings since both fans followed (each follow's date now rides on the couch's teams read)
need each team's schedule for each earlier season: build it when the first follows cross a season (the NFL's 2027 season,
September; **decided**, the user 2026-11-22). (d) The rivalry's result push is BACKLOG 217's (one push when any sports game is decided; **decided**, the user 2026-11-22: build
217 once, not a rivalry one-off). (e) A daily sport's rivalry
is a meeting, not round 2's series: three meetings, three rivalry games; a series frame waits for daily sports' own pass.
[S–M · sports]

**256. The lone fan's leftovers (C2, PLAN-sports-couch.md; the sports-couch lane, 2026-11-22).** (a) A call is news on This week only:
no push and no feed line (the spec's rule); watch a real Sunday, then decide whether the couch's feed says "Andrew called Giants". (b) A
fan who takes their call back before anyone backs it stays in its game with nothing answered, so it shows as a due move until kickoff (a
rivalry spectator who clears a side, the same); leave the game on a take-back. (c) The team page's follow line and the fan card both
say whose team it is; fold them in B2's head when it's next touched. (d) Home doesn't show a call; later. (e) A daily sport's call is a game, as C1's rivalry; a series frame waits for daily sports' own pass. (f) The
watching read polls every two minutes while This week, a team's page or a game's sheet is open; if Neon's compute hours tighten, poll
only while a couch team's game is on. [S–M · sports]

**258. Solo's leftovers (C4, PLAN-sports-couch.md; the sports-couch lane, 2026-11-23).** (a) The team page's Schedule still offers
Start a game on one game only with a couch (`canStart`); a solo fan starts from More on the team. (b) Open a solo game to a couch later
(round 2's "any solo game can be opened to the couch"): a game moving between couches is its own step. (c) A solo fan's record carried
onto a couch once he joins one (C2's record counts couch calls only), with Privacy's "show my record" (the plan's default). (d) The couch
seeing each other's season calls on the fan card once made (the review's open choice). (e) Seen while seeding the story: an archived game
of yours still lists on a league's Games tab "Your games here" (`useLeagueGames` filters `archived`, so home's games may not carry it);
check with a real archived game. (f) The stand-in ESPN keeps no stored finals, so a game over a whole season can't move past its first
week in a check; a fixture that writes `sports_events` finals would let checks play a season. (g) A one-person game's page keeps the
generic words of a game of questions ("Everyone answers one question", a table of one): your calls and the season call could say it as a
fan's own (and the season call's answer could read as the record, "13–3–1", not "5"). [S–M · sports]

**257. The victory lap's leftovers (C3, PLAN-sports-couch.md; the sports-couch lane, 2026-11-23).** (a) A fan's call game shows on the hub's
feed as a started game ("Jordan started a Jordan's call · tap to join"): C2's call and C1's rivalry games should leave the feed's
"started" rows (their card is the way in). (b) A lap only for the winning team's fans: after a real Sunday, decide whether a right back
or fade, or the pool's week, earns one too. (c) The fan card could count a fan's laps; not yet worth the space. (d) A hider who shows a
game days later still gets the prompt until the team plays again (by design); a daily sport closes it the next day. [S · sports]

**222. A game the daily job misses for three days is never read again.** The daily job reads a linked game only from three days
back (matchup.ts `refreshSportsEvents`), so a game whose day the job skipped for three days (the bot VM down over a long
weekend) stays "to play" for good, and its slate week never completes. Read every linked game that's started and isn't final,
however old, within the run's caps. Found in Phase 0; with [PLAN-sports-ready.md](PLAN-sports-ready.md) step 1.1 and 184's
backstop. [S · sports]

**75. A sport's game speaks in a show's words.** How it plays ("contestant", "Before each episode"), the grid's caption, the
lineup sheet ("Airtime does", "Airs Sun"), the server's refusals ("active castaways") and stats shown as keys ("2 a 2PT"). Across
src/new and the push copy (db/push-core.js, db/reminders.js), any literal "Episode" should read `show.words`. The show bar says
"2026", not "S2026", for a season numbered by year. Done when generated NFL, golf and tennis games read with no show words. Most
of this needs no design, so it can go before Sports in full. Part of [PLAN-sports-ready.md](PLAN-sports-ready.md), step 4.0. [M · sports]

**100. A sport's episode page reads as a show's.** EpisodeBody shows an empty Out and "Nobody went home". For a sport, it should
lead with the game: the score (behind Hide scores), the box score's best, and "game" rather than "episode". Designed in Sports in
full (PLANS.md). Part of [PLAN-sports-ready.md](PLAN-sports-ready.md), step 4.2, page 3. [M · sports]

**43. First run finds teams and leagues, not only shows.** first-run.tsx searches shows only, while Add a show already offers
teams and leagues (`useTeamSearch`, `SportsResults`). Give first run the same, so "Giants" offers the team. Part of [PLAN-sports-ready.md](PLAN-sports-ready.md), step 4.1. [S · sports]

**229. Computer players draft a sport by taste.** Before a game is played every athlete rates zero for them (ratings come from
the game's own played weeks), so a bot's sports draft is its taste within what the slots allow (step 2.3 keeps it to players some
slot takes, and a team that fills every slot). A ranking from last season's lines or ESPN's projections would make a real draft,
and the draft room needs the same ranking (4.3). Before Phase 3's replay, where a couch of computer players drafts. [M · sports]

**231. Head to head through the final on a season whose playoffs grow.** Since step 2.7 a game can run on through the playoffs
(no end of its own). On the NFL's full slate the playoff weeks are known at once (the calendar lists them), so head to head's own
final sits in the Super Bowl's week. A day's slate (the NBA's, the NHL's, MLB's) and a team's season list their playoff episodes as
they're set, so head to head places its playoffs at the last episode listed so far, and keeps them there once their first round has
results: its final can come before the real Finals. Either make a day's or a week's playoffs at once from the stage's bounds (an
empty week after the Finals end), or place a growing season's fantasy playoffs only once the league's final is listed. Rare (head
to head through the Finals on a daily sport). Found in step 2.7. [S · sports]

**232. A league's weekly slate says "Game" for a week.** On Start a game ("Game 12 to Game 17", "Through Game 17") and in Game
settings ("Through Game 18", and the playoff weeks as numbers, not Wild Card or Divisional Round), an NFL slate's episodes read as
games; they're weeks, named as the calendar names them. Game settings' foot also says "To end it after an game". Words, with
step 4.0's pass. Found in step 2.7's screenshot story. [S · sports]

**233. A held player of a team that's out scored in the Divisional Round, once.** check-sports-through-playoffs.js failed once
(2026-11-21): in the season game through the final, Harrison Mevis (the Ravens' kicker in the recording; the Ravens aren't in the
stand-in's Divisional Round) had a stat line in that week. He's in no playoff box score of the stand-in, so where the line came
from is unknown. The bots' draft differs run to run, so it shows only when he's drafted; the next run passed. The path is the
slate's season game, which the scope step (sports/scope.ts) doesn't touch. Draft him on purpose (a check's seat holding him), read
episode 20's statLines and follow where his line comes from. Found while checking the scope step. [S · sports]

**265. A game whose time isn't set yet reads as midnight.** ESPN gives such a game 04:00 UTC (midnight Eastern) with
`timeValid: false`, and readScoreboard (src/lib/server/sports/espn.ts) doesn't read `timeValid`, so wherever the app shows the
game's time it would say 12:00 AM. 7 of the Yankees' 27 June 2027 games are still TBD. Fix: carry it on SportsEvent and say "TBD".
For casual-first Round 1 to take with its MLB calendar (PLAN-casual-first.md). Found by the data snapshot (DATA-SNAPSHOT.md,
2026-11-27). [S · sports] **Done 2026-11-29 (casual-backend, not pushed):** the scoreboard's timeValid is kept; the week's card and a
team's schedule say TBD (a cached answer without the flag falls back to the midnight-Eastern guess).

**267. A team's mark can miss text contrast on a few team colours.** TeamMark (src/new/sports/parts.tsx) picks white or ink by
whichever reads better on the team's colour (team-badge.ts teamInk), but on some colours neither reaches 4.5:1: white "LAC" on the
Chargers' #0080c6 is 4.28:1, and white on the Orioles' #df4601 is 4.19:1, at 10-14px. Fix: for marks under 18px, darken the fill a
step until white reaches 4.5:1 (the mark stays the team's hue). Found by casual-first Round 1's check
(.ui-atlas/stories/casual-r1/check/critique-b.md, 2026-11-27). [S · sports · UI]

**268. check-new-watch-along.js's browser half is stale.** Its API half passes (all its cases, 2026-11-27); the browser half
waits for Tonight's `[data-watch-card="4"]`, which the Tonight redesign (2026-11-21, "Tonight = the night") removed, and times
out. Point it at Tonight's current way into Watch along (or Round 2's Start watching once built). Found by casual-first Round
2's before shots. [S · checks] Since 3a (2026-11-28) the watch along is the live view: its `data-watch-*` hooks are kept, but
the comment, quick reactions, GIF and Bingo are in the reactions sheet (`[data-room]`), and −10 s, +10 s, the mode and End in the
clock's sheet (`[data-watch-nudge="time"]`); story-live-view.js opens it by `?page=watch&ep=` and checks those three.
check-new-reveal.js is stale the same way (2026-11-28, run for 3e): it still looks for the dock and Up next's plate (both gone in
the design round's step 3) and a Reveal on Tonight one behind (the behind question since 2026-11-17, the Start card since 3e), 8
fails. check-keep-up.js's one fail (a 403 on a GIF read for Episode 3) happens on master too.

**422. A week's Pick'em, one sheet: what's left (2026-12-06).** The user, on production's Week 13 call sheet: "in some of the UI's it
looks like each game has a call needed ... the one spot where they can make there picks all at once", and the Who wins form with
the teams' logo art, kickoff times and "what the odds are currently (so someone casual can decide they will just go with the
odds)". Done (src/lib/sports/week-pick.ts, src/new/sports/week-picks.ts; story `scripts/dev-test/story-week-pickem.js`; tests
tests/week-pick.test.js): This week's cards show and make your pick in the week's sheet (no "Call", no second one-game call), the
hub's strip counts the sheet as one move (no dot a game), a game's sheet names the week's picks with one yellow, the move counts
games ("Make your picks (14 games)", "Finish your picks (6 to go)"; one pick no longer clears it), the hub's lock is the next
game's, and the form draws each game with its time, channel, marks, "Favored by N", "A toss-up" or "No line yet", a day at a time,
with Go with the favorites (Undo) and a sticky Save your picks. Left:
- ~~Two ways to save~~: done in round 21 (2026-12-06): a week's picks save on each tap, as a card's do; other questions keep Save.
- **One name.** The same game reads "Pick'em · ZTCF 2026" (the Games tab, sportsListName), "Pick'em · Week 12" (This week, the
  strip) and "zt_nd_alex's Pick'em" (a game's sheet).
- **How it plays** says "Week 12 · 1 question" for a week of picks; the "+1" beside "Who wins?" repeats "1 point for each one right".
- **A couch picture as a mark** has no edge on a dark card (a dark logo sinks): a hairline on TeamMark's picture. The card's chosen
  side is `bg-secondary`, the form's `bg-foreground/[0.08]`: one lift.
- **The Games tab** still offers a one-game Pick'em tile on a game already in your week's sheet.
- **Check on a real Sunday**: the strip's bugs showing your sheet's pick (mine.ts pickOn), and production's Week 13 sheet (the
  fixture is a made-up league).
[S · sports · after the user's look]

**423. A week's Pick'em, informed picks: what's left after round 21 (2026-12-06).** Built in walkthrough round 21
([WALKTHROUGH.md](WALKTHROUGH.md); the journey [design-round/week-pickem-journey.md](design-round/week-pickem-journey.md)): the
move lands on the picks, picks save on the tap, and each game's Matchup (GET /api/sports/matchup, src/lib/sports/pick-matchup.ts,
src/new/sports/matchup-panel.tsx) opens the odds and total, records side by side, the last five, points, who's hurt and their
meeting, held for anyone hiding scores. Left:
- ~~The game's sheet~~: decided 2026-12-06 (the user left it to Claude): a folded Matchup under its card, before and during the game
  (since December 19 the game's own page has it). A team there opening its schedule is still open.
- ~~The couch's picks~~: decided 2026-12-06 (the user: "we should see the picks of the game once it starts rather than after the
  week's last game. It adds a layer of 'I'll watch this game because me and X's picks are different'"). Each game's picks show at
  its kickoff (answers.ts: people cut to the started games), on the picks ("Started · you vs Riley", a picks line of nameplates), This
  week's card (each side's pickers beside its score) and the game's sheet. How it plays says so. Not yet reviewed for it: the live view (watch along) and a push at kickoff ("You and Riley split on Eagles at Jets").
- **On real data:** ESPN's injury statuses beyond Out, Doubtful, Questionable and IR (the NBA's day-to-day shows as ESPN words it),
  long names at 390 (a long short name steps down a size), and a week of 14 to 16 games (the busy test). Production's first read
  (2026-12-06, Dolphins at Broncos): 17 Dolphins listed, most on season-long IR, which ranks with Out, so the three shown are IR
  players ahead of this week's Out and Questionable. Worth ranking this week's statuses (Out, Doubtful, Questionable) ahead of IR,
  or IR in its own fold.
- **The Players tab** has no injuries (Conor looked there first in 21a).
- **A tap on a team's name picks it** (21b's one "not as expected", kept on purpose as the established apps do).
- **Player name plates** (the user, 2026-12-06: "I don't see player name plates"): Who's hurt is now the reveal's plate (ui/plate-parts.tsx
  PlayerPlate, sharing Wedge and FateTag with the reveal). On real rosters, check the headshots' crop in the 4:5 face.
[S · sports · after the user's look]

**424. The couch quieter, a league's front page organized: what's left (2026-12-06).** Built in walkthrough round 22 ([WALKTHROUGH.md](WALKTHROUGH.md);
the journey [design-round/couch-quiet-journey.md](design-round/couch-quiet-journey.md); story https://claude.ai/artifact/Vto3B57iLC32iU3erSEkPE),
not committed. The user looked and said "Looks good continue" (2026-12-06), taken as yes to the recommendations: (a) **Just me,
built**: Start a game's Who can join, Nobody new, says "Just you: nobody joins, and the couch isn't told" (Manage's words kept: Settings
Round 4), and a game started so tells nobody (start-gallery's join row,
bold-sheet.tsx); left: the one-tap sports starts (Play this week's games, a tile that starts at once) have no Just me; (b) **no couch
setting** for sports in the feed (decided: the league's Chat is the place); (c) **a watching line opens the game's sheet**, built.
- ~~(d) The week's Pick'em lists as "Pick'em · ZTCF 2026"~~: a slate's one week is named by it ("Pick'em · Week 12": show-space.ts sportOn).
- ~~(e) With the couch offers a one-game Pick'em on a game that has started~~: fixed in round 22c (your-games.tsx useCouchToJoin).
- ~~(f) The Rivals row says Start for a meeting with a rivalry on~~: it says Join (or Open, yours), opening that game.
- ~~(g) The hub's Up next names a sports move by a team's season~~: by its game ("Bills at Chiefs"), from the season's game names.
- (h) "Fill in your sheet" is the engine's wording for Pick a few and a one-game Pick'em (254 a's family).
- ~~(i) Your games' rows carry no team marks~~: round 22c organizes by matchup (the front page's cards, the Games tab's heads wear
  both teams' marks). Left: a game-kind icon on a row.
- ~~(j) On now's watchers and the hub's disagree~~: sports/watching.ts reads the live view's place too, as watching-now.ts does.
- ~~(k) DESIGN.md's type ramp leaves out 14px~~: `body-small` added.
- ~~(l) The Games tab's "On now" start section beside "Live now"~~: the start section is "Make one on a live game".
[S–M · sports · after the user's look]

**425. A sports league's results and Your picks: what's left (2026-12-06).** Built (not committed) as a design round: the spec, first
view, shape, PFD eval and critique are docs/design-round/sports-results-*.md; story https://claude.ai/artifact/YaeyhysaGA1QQvAZw6Tuya;
the world scripts/dev-test/results-world.js, the frames scripts/dev-test/story-sports-results.js. Waiting on the user's look and three
choices (the story's last section): "Your teams" as the teams you pick or the ones you follow; Your picks stacked or behind one switch;
points not totalled. Left after the one batch:
- (a) Show can't be undone (every held sports score); no "Show all" for a list of held results.
- (b) A game page opened from Your picks says "‹ Games" (nav-trail doesn't know pushed pages).
- (c) A team season's game page kicker says "ZTCF Week 2" (the season's own game number), where Your picks says Week 12.
- (d) This week's fold calls every finished game of yours "this week", last weeks' too (useMatchups groups all your games).
- (e) The results read grades each game twice (its view and its answers): about 0.9 s for 15 games; time it at a season's scale.
- (f) Not yet seen on a real render: a draft's or Squares' result (by place), a push, a game called off, a missed pick, a betting
  pool, 17 weeks.
- (g) tests/game-spec.test.js "every league in the local database round-trips" fails on any local database holding a Make-a-game
  league: start-spec.ts writes settings `about`/`aboutOf` and the start route `make`, which settings.js's OWNED/OUTSIDE don't list.
  **Done with 486 (release prep, 2026-12-21): all OUTSIDE.**
[S–M · sports · after the user's look]

**427. Sports scores held by default on a league's page and the hub: the spoiler shield (2026-12-07, waiting on the user's
direction).** A human walkthrough design session (the user: "make sure we dont spoil scores as you walk into the league page or view
on the hub ... default to hide all scores ... an easy, recognizable, and noticable toggle to show all, or reveal particular games").
Walk round 23 (`walkthrough.js --world=spoil`, WALKTHROUGH.md); journey docs/design-round/spoiler-shield-journey.md; mock
.impeccable/mocks/spoiler-shield/; story https://claude.ai/artifact/7eNFswsNmobEeY9WM3975v. Found, worst first:
- (a) On the default (Sports: Live) the hub's Scores strip and a league's Your team card show a live game's score and clock to
  someone behind (Andrew 20 minutes behind his Jets game: Eagles 7 Jets 3 in his first view).
- (b) Standings and Playoffs count finals the person hasn't seen (records, places, clinches); hidden mode holds the whole table.
- (c) Hiding lives at Settings › When results show › Sports; nothing on a league's page says it exists or offers it.
- (d) A shown game lasts the visit (sessionStorage); not on the account, not on another phone.
- (e) Only one game or a whole week can be shown: no day, kickoff window or "all but my team".
- (f) A held game's Watch along is behind its sheet (two taps); fine, but only after (a) has already spoiled it.
Direction offered: B (held by default; a shield row with Choose and Show all; hold a cover for one game; a Choose checklist by day and
kickoff window; Watch along on a held card; standings through the games you've seen), with A and C as alternatives. **Chosen (the
user, 2026-12-07): B without Choose**: one by one (a short hold) or Show all. Its parts exist on branch `design-system-proof`
(src/new/sports/shield.tsx, GameCard's `shield` prop, Storybook stories; no page). Watch along keeps its name (the user, the same day: nothing better
than it); its sheet: From the start, From my point, Jump to live or Skip to the result (the journey's Decided). Held (the user, the same day): a weekly
league's current week, a daily league's latest day until the next day's first game; Show all covers what's held at that moment, each
shown game remembered on the account, later games held anew; held for everyone (the journey's "What's held"). Assumed: the hub's
strip holds the same; Settings keeps an off switch. Backend first: shown games kept on the account (today: the visit). Backend first:
reveals kept on the account, standings counted through seen games, kickoff windows. Open questions in the journey's end.
**Built 2026-12-07, live the same day (2877eaf0)** ( walk round 23b 18 of 18; tsc, npm test 2,921; eslint src only BACKLOG
26's three). Left, or noticed:
- (g) The hub's strip holds by the same rule, but its held tile keeps the eye and its sheet: two taps to Watch along, not the card's one.
- (h) Standings held whole while a game in the window is; the journey's "through the games you've seen" (records less the held games)
  is still a server step.
- (i) Sports checks that assumed scores live by default (check-sport-week, check-sports-couch …) will need
  `hideSportsScores: false` set where they mean live; sport-week-world's cleanup now resets to held.
- (j) A game watched live counts as seen on this phone only (localStorage, 4 days), not yet on the account like a shown one.
[L · sports · live 2026-12-07 (2877eaf0); (g)-(j) left]

**426. A sports league opens on Schedule: what's left (2026-12-06).** This week retired into Schedule (the user: "it feels redundant.
start with schedule (and scores), then games tab, players, chat"), with Scores · Standings · Playoffs and Your team on top; built on
425, not committed. Shape: docs/design-round/schedule-merge-shape.md; story https://claude.ai/artifact/Q3F56Z4hxH989FPtmHn9KY; frames
scripts/dev-test/story-schedule-merge.js on results-world.js `--clinch --due`. Waiting on the user's look. Settled: the Your team block is
followed teams only; a card you play on opens with a band of your games on it (StakeHead; the user: "make it look more upfront in
the schedule view that a game is being played on it"). Left:
- (a) Clinch letters checked only on MLB's recorded table; the NFL's, NBA's and NHL's keys are their published ones (record a
  late-season table with clinches: espn-snapshot.js).
- (b) The NHL's picture is its top 8 seeds; its real rule is three per division and two wild cards a conference.
- (c) Not yet looked at: a daily sport's Schedule (the NBA's days) with Your team pinned; the off-season.
- (d) LeagueStandings' `compact` (This week's) has no caller left.
[S–M · sports · after the user's look]

### Casual first: Round 2's designs still needed (2026-11-27, the user: "tackle the designs still needed first")

Papers: docs/design-round/casual-r2*-spec.md; HANDOFF's Casual first entries. Each goes through Intent, PFD, Impeccable, one
check, one batch, a screenshot story.

**269. Join the pieces into the live view.** The Round 2b mock still shows the rejected chart and the old Score it buttons: put the
Elevator with bars (.impeccable/mocks/casual-r2c/, blend) and the universal Score it (.impeccable/mocks/casual-r2f/) into it, and
run one check on the whole screen. [M · design] **Done 2026-11-27:** joined, checked (PFD 61, Impeccable 27/40), one batch;
story https://claude.ai/artifact/G9mRZK4Gp1Rhtxaajss7PV, mock .impeccable/mocks/casual-r2g/ (build.js joins the pieces). Open: two
yellows (your row and Score it), the user's call.

**270. The other game cards' leaderboards.** Only Weekly Lineup's card has the Elevator, its scoring moment and others' moves;
Survival Pool, Outlast and Bingo are still plain cards. [M · design] **Done 2026-11-27:** each from its real rules (streak
chains; a team's faces, +1 per castaway still in; your card tonight, Call BINGO), checked (PFD 62, Impeccable 26/40), one batch;
story https://claude.ai/artifact/GdQDTC3DP3j8VHETkQLEi1, mock .impeccable/mocks/casual-r2g/ (games.part.js).

**271. The end of the episode and the ways in, in the new look.** The end screen, Tonight's button, the start sheet, syncing
and catching up were drawn in Round 2's earlier style (casual-r2-spec.md). [M · design] **Done 2026-11-28 (Round 2k):** Tonight
names your games and locks only where picks lock; the start sheet shows only what locks; catching up every way (already watched:
results only; Watched some already? up to an episode; a missed pick on your honour, a miss in a strict game); the end is your
night. Story https://claude.ai/artifact/4SKEMkssNnJ3Mp2ip7vLgw, mock casual-r2g/ways.part.js.

**272. Score it's undrawn pieces.** Changing or removing one of tonight's scored chips; "Which is right?" in the tap-through
(drawn only for the old sheet); Big Brother's replacement nominee after the Veto; Start with a person or team beyond Survivor; a
full finishing order; a tap that doesn't save (offline). [M · design] **Done 2026-11-28 (Round 2l, approach B, the user's pick
without the swipes):** tap any result to open its picker (yours lit, a friend's marked); a disagreement lands as one split line;
the Veto and replacement on one screen; who and what either first; In and Still racing; offline sends itself. A/B story
https://claude.ai/artifact/BaMvsXVpVKMyAvBgmSFozr, mock casual-r2g/scoreb.part.js.

**273. Sports during a live game.** Round 2 was shows only (sports results arrive by themselves): calls and the leaderboard while
a game is on. [M · design] **Done 2026-11-28 (Round 2m):** the game as the clock, this game's call leading the cards, the
game's own live call at the thumb, watching later (the score hidden for you), starting late three ways, and syncing as a marker,
not a running clock (a clock sport types its clock; baseball taps a half-inning's first pitch). Real ESPN data. Story
https://claude.ai/artifact/3YtN25k39NTX3g9TCogtCb, mock casual-r2g/sports.part.js, sportsb.part.js.

**274. Reactions and Bingo inside the live view.** Still today's watch-along versions. [S-M · design] **Done 2026-11-28
(Round 2n):** one line above the thumb (a reaction at a time at its moment; one-tap reactions after your result), the room as a
sheet, Bingo by tapping a square (a scored moment suggests one), and 277's Reddit stream for sports. Story
https://claude.ai/artifact/Q7c4ChhStjeFFnw7KDcNQC, mock casual-r2g/react.part.js.

**275. The engine gaps Score it needs** (PLAN-casual-backend.md 2.8): how many a pick picks; a second person on a result; a moment
on one member of a team; an "at risk" set a result changes; an optional person on a talk show's moment; a result's segment and
time (3.7); Big Brother's rulebook. Added 2026-11-28 by the designs: head to head pairing for a show's Weekly Lineup (Round 2i);
a pick made late on your honour, marked as such (Round 2k); sports live calls opening at a sport's moments and each play's
broadcast time for syncing (A15, Round 2m). [M · engine] **Started 2026-11-28 on branch `casual-backend`
(PLAN-casual-backend.md 2.8, step by step):** done: picks, replaced, oneMember, onWhom, who and pickedBy as opt-in rulebook
refinements (nothing existing compiles differently); Score it's answer types, `entryShapes` (formats/rulebook-entry.js), with
who can answer named by tonight's results in the show's own words, never "at risk" (the user); the sports marker
(`momentAtClock`, `momentAtHalf` in src/lib/sports/clock.ts). Found already built: head to head for a show's lineup, a late
pick on your honour (ep.lateSet), every play's broadcast time. **Big Brother's rulebook is in the library as a draft**
(library/big-brother.rulebook.json; it reaches the desk's Drafts with the next backfill). Research varied over three runs,
so its review should make these fixes, each seen right in one of the runs: the Power of Veto Competition is everyone's, not
only the nominees'; the Veto Meeting's pickedBy is the Power of Veto Competition; the eviction takes part `atRisk` (so it
asks only whoever's still nominated); the Nomination Ceremony's 3 holds only in the Blockbuster phase (leave picks out, or
model the phases as the first run did). Left: A15's live calls (179, its own plan). A result's segment and time are 3.7's,
built in PLAN-community-scoring.md's slice 1 (2026-11-28).
**For the UI build:** Score it reads `entryShapes`; once a Big Brother season exists, review its moments at 390 on the desk's
rulebook and points, the reveal and the person sheet. **Decided** (the user, 2026-11-28): a pick that puts people on the line
builds only the moment it names, Picked (-0.5, danger); no league moved (compare-totals, production's 2026-11-21 backup and
local).

**278. Community scoring's screens** (PLAN-community-scoring.md slice 3; casual backend 3.7). Slice 1, the engine and server, is
built (2026-11-28, branch `casual-backend`): watch along's read carries the couch's draft results when its poll sends `rv`, and
no screen asks yet. Build them as Rounds 2l and 2n drew them (approach B, the mock casual-r2g/scoreb.part.js and react.part.js),
then review each at 390 on a real Survivor episode (docs/UI-REVIEW-MAP.md: results kept outside a game's state; pace, locks and
spoilers): Start watching's Score it (each entry from `entryShapes`), the feed's covered results and a tap to open, a split line
and which side counts, Hide it for me, changing or taking yours back, and a refusal's words (not aired yet, its results are in,
slow down); the votes read, a tap per vote (each your count going up) and who went home, a count's split; a tribe's win (or one
person's once the tribes are gone); who then on whom; a team's member; an amount; the game cards' draft standings, marked Draft
(`draftStandings`, served with these screens in the shape the cards need); a draft research proved wrong, corrected in front of
whoever saw it, and one it agreed with shown as research's; research's results nobody scored, which reach a later viewer one a
moment at a segment's end (how they're grouped and worded is these screens'); the reveal and the episode page where a night's
draft and its final differ. Slice 2 built 2026-11-28. **3a built 2026-11-28, awaiting the user's review** (story
https://claude.ai/artifact/Cfo6mxsaJvtpo1xQX1Qm36): the watch along is the live view's frame (Round 2b's top, bar with result
pins, tonight's results, Score it at the thumb), with the feed (fake-blur covers, Reveal all, split lines, research's), Score it's
tap-through for every answer type (src/new/show/live-view.tsx; the season's shapes from `/api/seasons/[id]/watch/[n]/score-it`)
and approach B's editing; the reactions button opens today's reactions as a sheet, and Set the time holds ±10 s, the mode and
End. **3b built 2026-11-28:** your games on the couch as Elevator cards (src/new/show/live-cards.tsx; the server's
src/lib/server/live-games.ts: your own copy of each league through the episode before, GhostLogic.viewFor, with the results you
can count added, ranked by game-view.ts tableOf), the move, then bars, then numbers, and each line's points for you in your first
game. **3c built 2026-11-28:** each game's own picture (the Weekly Lineup's matchup, ranked by tonight's lineups; Outlast's
teams, still in and out; the Survival Pool's picks with streaks), the table narrowed to who's around you with VS on the one
compared (tap anyone), folding. **3d built 2026-11-28 (Rounds 2n and 2k, on the user's "continue here with 2n and 2k"):** the
line above the thumb (the couch's latest at its moment), one-tap reactions after your result, the room (results as dividers); the
start sheet (what locks when you start, from /api/seasons/[id]/watch/[n]/locks; Start; Join someone ahead; Set where you are),
the countdown before airtime, and your night at the end. **3e built 2026-11-28 (the user's "continue here with the tonight
card"; story https://claude.ai/artifact/BkBiGRGe87iuZbvigpWpB2):** Tonight's Start card (src/new/show/start-card.tsx: an hour
before airtime Watch live, on air Start watching, one behind Start watching and Already watched it?, several behind Catch up with
the episodes as dots and Watched some already? opening step-through's guard on its picker). Version 2, the same day, after the
user's "you replaced too much": the header keeps your mark and the timeline (who's watching now as live faces on it), the card
takes Watch along's place under it, and Before you watch stays the one games list (each game's place or streak added, a row for
games with nothing to set; Lock in once it's aired); one yellow, the plate's while something's due. Starting the live view locks
your moves (Lock in's server lock). Any other time Tonight is as it was.
Left: Bingo's card and row (no Bingo game on the test couch to build it against); Already watched it? Show the results while the
results aren't in yet (nothing to show; the button waits for them); noticed, not fixed: a start before airtime doesn't lock your
moves once it airs (the lock needs the episode aired; the countdown's start should lock at airtime); Left the game as one chip (the mock's) where a show has several ways out; the offline "sending" state (Round 2l B); the stills and the moved controls' checks are
scripts/dev-test/story-live-view.js. The screens keep what has reached you until the read says it's
gone (the plan's "Noticed, not fixed"). Notifications: none (the results ride the open watch along). [M-L · build, after the
designs' approval]
  Tonight's two episodes told apart (the user, 2026-11-28: no glance tells "tonight" from the episode you last watched): mocks A-D
  (story https://claude.ai/artifact/746Cmr4o1nFm4GhkugSTJL), then E, marked chapters (https://claude.ai/artifact/6D5FYyWtzGSjTFyfHhf9H5),
  approved with the next episode on top every night and the couch's games for someone who watches (decisions.md, 2026-11-28).
  Built per docs/PLAN-tonight-e.md (slices 1-5, 2026-11-28; story https://claude.ai/artifact/Kd4P732XoYziMutstATaSC), awaiting the user's look. Open from its design round: the arrival runs ~0.9 s against 0.65 s; the darker chapter
  starts below the first view for players; two in-step rings breathe while live.

### Research and the desk

**324. The Traitors' mission powers as something held** (the user, 2026-12-01, naming the Dagger). Holdings
(src/lib/game/holdings.ts, PLAN-cast-properties.md chunk 6b) follow a rulebook's advantage twists, and The Traitors' declares only
Shields (traitors.blocks.js); the Dagger and the Seer are a moment ("Won a mission power"), so the castaway sheet never says
"Has the Dagger". Add each power as an advantage twist in the rulebook (what it does, how long it lasts, `momentsOff` where a moment
already counts it), so research asks about it each episode and the ledger tracks it; check The Traitors' library rulebook and any
season already researched. The universal rule holds: the rulebook declares it, no code for one show. [S · research]

**92. Backstage says "All clear" above "Results · Episode 8 · 5 waiting".** Needs you lists waiting results only for episodes
not yet final, but the Results row counts them on a final one too (backstage.ts L384-412, show-pages.tsx `resultsLine`). Look at
what those rows are on a backup. List them as a job if they still need someone, or stop counting leftovers that can't change a
score. [S · desk]

**146. What cast research got wrong.** Store the billed name without a quoted nickname, keeping the nickname as an alias for
matching, and show the nickname first only when the show bills them that way. Show one row per person on the desk's cast review
when details and bio both change. Watch for a property that comes back blank on the first ask. [S · research]

**147. Research asks for a "rules note" every episode, and only classic shows it.** `rulesNote` (db/episode-research.js:152,
db/bot-research.js:1063) is read only by classic's rule-changes route. Compare Survivor 51's stored notes with F2's format section
for the same episodes. If the section covers them, drop rulesNote from the schema and prompt; if not, show it on the desk's
rulebook page beside Check for changes. A prompt change is the user's OK. [S · research]

**148. Adding a show from the listings lands on an archived show.** `add-show.ts showForListing` should skip `archived` rows, as
adding by name does. Add a case to check-desk-shows.js. [S · desk]

**149. A premiere gets no bingo squares.** The bot's bingo run for a premiere is timed a day before it airs, but `planRuns` only
plans for seasons already airing (bot-research.js:897), so a premiere's card is empty unless someone ran Write squares now. Let
planRuns include a season whose first episode airs within the run's lead time. [S · research]

### Notifications

**150. A sheet's open answers get no reminder.** Move the rule for which questions are open (answers.ts `gameQuestions`) into a
plain module that both the server and db/reminders.js can load. Then remind about a sheet's open questions as for a lineup, 24
and 2 hours before its lock, with a unit test on the job's due list. [M · notifications]

### Cleanup

**24. The wiki read's last leftovers.** Its episode check, the formats' wiki code and the `wikiReview` notice went on 2026-12-23 (branch
clean-up): everything else a format feeds into came out the same, and rulebook-golden and the unit suite pass. What stays is a cast's
staging in db/wiki-sync.js (the tapes recorder's) and the names in a stored format's `wiki` data, which nothing reads: they go with the wiki
tables (802). [S · cleanup]

**802. The database's half of the older design (step C's drops).** The code went on 2026-12-23. What nothing reads now is listed, names only, in
[DEAD-CODE.md](DEAD-CODE.md), "The database": one migration, in a deploy of its own, after a backup and a rehearsal. With it, rulebooks phase 9 (`show_formats`, `league_rulesets`,
`season_rule_changes`: the rulebooks still fill from them, so that's code first) and the wiki tables (24). [M · cleanup]

**803. Small things left standing by the older design.** `src/lib/game/commissioner-items.ts` (Home's read carries `backstage` for whoever runs a game, and no screen shows it);
`markRevealed`'s `jump` (always false now); a waiver claim's shape from before 2026-11 in `waiver-worth.ts`; the desk still clears `explainer_seen_at`. [XS each · cleanup]

**804. Home still fetches 1.9 MB of scripts** (zipped; 6.2 MB unpacked, 44 files), Tonight and a game's page as much (`node scripts/dev-test/page-weight.js`, 2026-12-23,
after the older design's went): on a slow phone and a slow 4G the page's words are up in 1.7 s and it's all there after 17 to 20. Find what a page loads and doesn't
need until it's tapped (Start a game's gallery, a sport's pages, the engine's formats) and load it then. [M to L · speed]

**805. One season's Episodes makes up new ids for its cast at every read** (`/api/seasons/[id]/episodes`, a season whose people aren't on any game: `out` and `happened`'s faces,
`c_…`; seen 2026-12-23 comparing two builds, both do it). Nothing shows, but the answer is never the same twice, so a phone draws the page again each time. Give them ids that
come from the name. [XS]

**36. Remove the test couch's backend.** Nothing has reached it since 2026-10-31. Its route and test-couch.ts went on 2026-12-23 (branch
clean-up). Left, to come out together: test-players.ts, the engine lab's "your test couch", the desk's test-couch marks and Act as's
`from: "test-couch"`; then the two tables, in a deploy of their own, after a backup. Keep src/lib/game/shadow.ts. [S · cleanup]

### Docs and tooling

**353. check-new-watch-along.js's browser half went stale with Tonight's redesign.** Tonight's Watch along card left Tonight in
d91c6807 (2026-11-15), and the check waited for it. Noticed by the watch along split's W1 (2026-12-04), which opens the watch along
by its address when the card isn't there, so the chat steps run (184 pass on 2026-12-04; W1 also brought the Start's words, the
bar's pins and the clock sheet's −10 s and End up to date). Still stale, stopping the run: End's "Reveal your scores first" words,
"Close: back to Tonight, the screen let go", and a later wait for the Watch along card. Bring them up to today's screens, then let
the rest of the check run. Likewise check-sport-live.js's first step ("way in: a game you play opens from its season's Tonight"):
the season's This week page has no Start watching button now; every live-view step after it passes (W1 taught it 348 g's Skip to
live ask). [S · tooling]

**354. walkthrough.js calls-before: "Tap the first castaway" on Tonight's calls sheet is not as expected.** Seen while W1 of the
watch along split ran the walkthrough's calls scenarios on 2026-12-04. W1 doesn't touch that sheet (`CallsBeforeSheet`). Is it the
sheet or the scenario? [S · show calls]

**151. Regenerate CORE-GAME-CATALOG.md from the new gallery.** scripts/core-game-catalog.js reads the retired wizard's library.
Teach it src/lib/game/start-gallery, then regenerate. In the same pass, fix GAME-PIECES.md's stale lines: a parlay on a split pot
plays since 8efea239, "Planned: what track C adds" becomes "What track C added", and lineup slots (`count.slots`) get described.
tests/game-pieces-doc.test.js keeps passing. [S · docs]

**152. Triage the GPT plan's Noticed lists once.** PLAN-start-a-game-gpt.md's many Noticed lists are history now. Move anything
still true and still wanted here, then mark the sections as history. [M · docs]

**153. An index for docs/design-round.** A README with one row per round (its status and commit, its story, and the paper still
worth reading), noting that the papers' open questions were answered in decisions.md. This is the "living board"
DESIGN-ROUND-PACKET.md promised. [S · docs]

**154. HOSTING.md is behind.** Add changelog entries for the 2026-11-19 wizard merge (saved games, the practice leagues deleted,
computer players in every game, E2's reads) and for episode night (the lock-in route, no new table). Mark the cast-props entry
live. Remove "no screen calls it yet" from the by-team and slate sections. Drop the practice couch's description. Make the Neon
plan the same in the stack table, the Limits table and Cost by size. [S · docs]

---

### A couch's own moments (branch own-moments, 2026-12-23: 815 to 819)

**815. Your own question on a show is still the couch's to settle.** Start a game's "Your own question" says "The couch settles it" unless
its words match one of the show's moments (setup.tsx, couch-words.ts). The user's rule for a moment ("We add it and ai researches it") fits
a question a recap can answer too: our AI looks (own-looks.ts's ask, a yes or no or one of its answers), a person puts it right. [M · create]

**816. An episode our AI couldn't tell on is asked only on that episode's page.** Nothing on Tonight says one waits, so somebody who never
opens the Episodes tab leaves it unscored. A row under Tonight's last episode, once, for whoever has seen it. [S · tonight]

**817. A moment's real rate as the season goes.** STUDY-added-moments.md's net: after three episodes looked at, one our AI couldn't tell on
more than half the time says so on the moment (couch_moment_looks has the counts). [S · own moments]

**818. Results pasted from somebody's own AI don't ask a couch's own moments.** The paste's prompt leaves them out, so a couch on a season
with no bot run gets them from the clock's own look, twelve hours after it airs. Put them in the copied prompt. [S · DIY]

### One Scoring page (the round of 2026-12-23, branch scoring-round: 830 to 836)

**830. The screens with no design pass since Prime Time.** Twenty-two, by how often somebody meets them: PERSONA-PASS.md, "What it missed". The Scoring page takes 2's points, 20 and 22. [L, one screen at a time · design]

**831. Build the picked Scoring page: Big numbers** (the user, 2026-12-23; scoring-spec.md, "Big numbers, as it's built" and "Release 1"): one component where six draw the list today (show/how-it-works.tsx, league-sheets.tsx, backstage/rules.tsx, show/scoring.tsx, gallery-bold/moment-points.tsx,
show/make-game.tsx) and one Add your own where there are three; the old names gone; "Rules" becomes How to play, with one row to Scoring. In six releases, the first one read only: scoring-spec.md, "The build, in order". **Release 1 is built and checked (2026-12-23, RELEASE-SCORING-1.md), waiting for the user's yes;** 833 is in it. [L · create + show]

**832. Points saved with a name.** A new table of the couch's: its maker, its show, what it was made from, its numbers and its own moments. A game keeps a copy of the numbers. Needs a migration, and the route for picking one in Start a game. With 831. [M · engine + create]

**833. Who's done a moment, by episode.** The accepted results hold it; nothing reads it by moment, held to where somebody has watched. The opened moment, and "Yours have done it 9 times". With 831. [M · show]

**834. Ask whoever runs the game to change something.** One tap from Scoring puts a line in the couch's chat. New. [S · chat]

**835. Our AI's suggested points for every moment, as one more choice under Pick another set.** Today's What scores on This season's rules (accept, adjust or decline each); not drawn in the round. [M · show]

**836. Points by position, and a bonus at 100 yards.** Fantasy players expect both; the engine has neither, and the exact table has room. [M · sports engine]

**837. "Rules" and "How it plays" where release 1 of Scoring didn't go.** A sport's game still says How it plays (its list and its ⋯), and the desk's read-only Games tab a Rules button; both become How to play with release 6 (a sport's points in plain words). [S · sports + desk]

**838. See why adds up an episode, not a season.** A bounty, a handicap, a game's own questions and a secret role's points count in the standings beside an episode's, never in it, so in those games your episodes added together aren't your place's number, and nothing on Scoring says so. One line under See why where a game has one ("Bounties count on top of this"). [S · show]

**839. A pushed page doesn't hold the keyboard.** Every page pushed over another (`ui/page.tsx`: How it works, Manage this game, Scoring) says it's the only thing on screen, but Tab can walk into the page under it, and closing one doesn't give the focus back to what opened it. Found by Scoring's critique; the sheets do both. [S · shared]

## Waiting on you

**276. Casual first Round 2's questions** (2026-11-27; the stories hold the detail). **Answered 2026-11-29** (the user: "yes to all
except big brother"; decisions.md): 1-4 yes, 5 no (Big Brother's rulebook review first), 6 as the Round 1 specs drew them.
Recommended answers first:
1. Hiding a friend's result also takes it out of your own draft points? Recommended: yes.
2. Catching up: a live game (Weekly Lineup) plays on without you, and you see its results as you reach them? Recommended: yes.
3. Which game card leads when you play several? Recommended: your first game.
4. Tribe tiles with a colour edge, not a full fill (the check's call)? Recommended: yes.
5. Design Big Brother from the show before its rulebook? Recommended: yes.
6. Round 1's: one question at a time or a list when making a game; picking from the stats table; a tap on any game card starts
   a one-game pick'em (blocks backend 3.1); the four tabs.

**249. A game's people vote on a change to its settings** (the user, 2026-11-20; first filed as 231 on branch results-settle,
whose number master had already used, so it never reached this list). A general control, not a one-off: when a running game's
settings would change (its scoring, waivers, its span, anything a maker can change mid-season), its players can be asked: a short
vote with the change, what it does to the table, and a deadline. Majority carries; the maker breaks a tie; the change's default
holds until the vote ends, and everyone is told the outcome. Settings Round 3b built the first case only (a new moment
mid-season: moment-votes.ts over stage_change_votes); this widens it, on the couch's polls rather than a second vote system.
**Open for you:** which changes ask by default, whether a vote binds or advises, and who may start one. Recommended: only
scoring and span changes ask by default; the vote binds; only the maker starts one. Through the design process. [M–L · engine +
design]

**251. A castaway opened from a week opens on that week** (the user, 2026-11-22, on Survivor 51's Weekly Lineup: "Carter scored
6 this week, I want to see how he gained all those points ... in the context I think it should be assumed I want to see his
week"). A starter's face on a person's week opens the castaway's sheet on their season, with nothing about that week. The doors
that do keep a week (the season table's numbers, the game table's, the compare) only scroll to Their story, whose moments carry
no points. A head-to-head matchup's lines, a game's episode blocks (CastRow in game-sheets.tsx), the episode page's best scorers
and Tonight's Last time drop the week too. The server already works out each starter's moments with their points at the game's
scoring (team-episode-breakdown.ts `items`); game-view.ts `whyOf` keeps three labels and drops the points.
**Recommended:** every door inside a week passes it on, and a castaway sheet opened with a game and a week leads with that week
under their name: the week's total, each moment with its points at that game's scoring adding up to it (a captain's ×N, "on the
bench, didn't count", whose lineup it was), the night one tap away; their season below as today. Doors with no week open as now,
so it's still one castaway sheet from every way in (2026-11-16). Goes with 169. Through the design process (Intent, PFD,
Impeccable), then a screenshot story on Survivor 51 at 390. [M · game page + view]
**Built and approved 2026-11-22 (the user: "yes continue here", then took all three recommendations):** story
https://claude.ai/artifact/DAwdM1gZTD4PtVQ1twyioq; papers docs/design-round/week-door-spec.md, -first-view.md, -shape.md,
-critique.md, -pfd-eval.md, -decisions.md; frames by scripts/dev-test/story-week-door.js (--up/--down), the cards' alignment by
check-lineup-week-cards.js; check-drill-doors.js's season-cell and table-cell now expect the week, and it gained pool-pick. The
data: week-view.ts castWeeks carries each castaway's moments (`moments`), an episode's multiplier (`times`) and best ball's
count (`best`). **Decided:** (1) one name per moment everywhere, the show's: src/lib/game/moment-names.ts names a moment as the
rulebook does wherever a game shows one (team-episode-breakdown.ts: the Started cards, a matchup's lines, the reveal; castWeeks;
results-changed notifications, rulings, the desk's facts, a card's line), the format keeping its labels underneath; (2) no ‹ ›
through the lineup on the castaway's sheet (Back and tap); (3) no hint on the Started card. **Noticed, not done:** athletes' sheets don't get the block (each stat's points and the sport's words aren't in
the game view; their doors already pass the week); not rendered: a head-to-head matchup's lines, a week of 6+ moments (the fold),
a finale's double; the ‹ › row moves with the moments' count; a stint's factor reads "Changed by this game's rules"; a pool's pick
lands mid-sheet under a half-cut line (as before).

Each one names the question and Claude's recommendation. "Yes to all the recommendations" is a fine answer; Claude records it
and builds.

### Soon: these unblock work that's ready

- **155. Turn game previews on.** (Corrected 2026-12-06: branch `preview` merged into master on 2026-11-20 and its service,
  preview.gameyourshow.com, builds with every push. The old question here, Round 5's review, was overtaken by that merge.) Start
  a game's "Try it" shows only once the desk's switch opens previews (Settings › People › Game previews: off, site admins,
  everyone; `app_settings` `live_previews`), and it has never been switched (production's change log has no entry). The user
  asked where the preview was on 2026-12-06. *Recommended: site admins first, make one preview of your own on a real game,
  then everyone ([PLAN-preview-release.md](PLAN-preview-release.md) step 17).*
- **156. The local game writer: merge it, and which way on?** *The way on is decided (2026-12-05): our model first, GPT as the backup, choices when unsure ([PLAN-describe-anything.md](PLAN-describe-anything.md)); the merge is its D5.* Branch `writer` (10 commits, docs and dev scripts only) merges
  cleanly. W4 found that a tuned 0.8B model is fast enough for a free VM, but right only about half the time when sure; no model
  reached the 95% bar. *Recommended: merge it, then way 3: the words reader (100% right when sure) plus "Did you mean", with the
  bot keeping the rest, so no server needs hosting.*
- **52. The top scorer's twist at your own pace.** The first seat to play chooses before the others have played the deciding
  episode. Always play the fallback in an own-pace game, or wait until every seat has played? *Recommended: always the
  fallback. It's what the code's own comment intends, and it adds no waiting state.*
- **158. Episode night's two open questions.** Q3: on a night with one live game and one strict, does the strip speak for the
  open game and leave the locked one to its tab? *Recommended: yes.* Q4: past four season games, does each Games tab card shrink
  to your place, the gap and the move, with the leaderboard a tap away? *Recommended: yes when a couch reaches five; measure
  with night-fixture.js `--extra=6`.*
- **159. Every door into the reveal asks "Watched all of Episode N?" first.** Tonight's progress control and Up next ask. The
  dock's "Reveal Episode N first", Episodes' hidden rows, the solo pool and Chat's fold don't. The user put this on hold on
  2026-11-02. *Recommended: pick it up: one WatchedSheet in the signed-in layout that those doors go through, built with 122's
  Chat fold line.*
- **94. How "pick as many as you think" scores.** The engine has neither a pair answer nor a pick-many answer (the redo plan's
  E3, then Guess who hooks up, 112). *Recommended: right picks score and wrong ones cost the same, so picking everyone can't win;
  "nobody" is an allowed answer.*
- **160. Stages that take turns all season (s45).** Bingo one episode, a draft the next, repeating. A `turns` piece, or more
  stages? *Recommended: the turns piece. A league per episode is the slow path E2 just removed.*
- **161. Randomize in the new wizard.** "Surprise me" opens a random base with its defaults: no twists, no locks, no Roll
  again. *Recommended: yes, small. Surprise me rolls a whole game with `rollSpec` and offers Roll again; locks wait until someone
  asks.*
- **162. Short games: rankings, telling the couch, a person's record.** *Recommended: short games count toward the record but
  not Power rankings or best finish; only the night's first short game tells the couch; and the record against one person (the
  archive's `RecordRow`, a dead end today) opens later, as a door to the games you both played.*
- **163. Finished games on a castaway's sheet.** Since B3 the sheet and the Cast tab show only running games. *Recommended: an
  "Earlier games" fold that reads the archive a page at a time.*
- **1. Where a late joiner starts in an Outlast.** They draft only from who's still in, so they skip everyone else's early
  losses, and the new design shows a join at once. *Recommended: on the game's lowest score at their start episode, then scoring
  normally. Measure the effect first with a late seat in the explorer's Outlast case.*
- **167. Whose points the show's own views use.** The show's stats read whichever game's rulebook copy the server picks
  (season-stats.ts `seasonFactsFor`), so one couch's custom points can colour the Players tab. *Recommended: always the season's
  rulebook for the show, and each game's own copy only in that game's rows.*
- **168. "Who decides results" no longer changes anything.** Every desk accept locks, and a locked result reaches every game
  either way, yet Setup still offers the choice and the episode page says "nothing reaches the games until you accept it".
  The settings audit (2026-11-20) found more words telling the old rules: the desk's Sources to confirm sheet (desk.tsx:781-792),
  Setup's line (setup.tsx:319) and the Inbox's "confirmed by 2+ sources" (desk.tsx:299). A data step comes first: Survivor 51 is
  on You decide, and `results_admin_since` still filters what reaches the games (season-decisions.ts).
  *Recommended: fold it into one behaviour, keep "sources that agree", and fix every line (the settings plan's C44–C45).*
- **169. The drill pass: the Compare flow, the order, and a game's points on a castaway's sheet.** *Recommended: when a sheet is
  opened from a game, its head carries that game's points and place in one line; then the castaway sheet's one header (135);
  hold the Compare change until someone misses it.*
- **170. Cast properties' two assumed choices.** Does Below Deck's crew list the Bridge first? *Recommended: yes.* Does the
  sheet credit where its facts came from? *Recommended: no, keep it clean.*
- **171. The gallery's icons.** The tiles use vector pictograms (gallery-bold/icons.tsx). *Recommended: keep them, and
  regenerate only if the image server works again (107).*
- **106. DESIGN.md's type ramp.** It leaves out 14 px (483 uses), 12 (114), 17 (106) and 20 (65), so Impeccable flags them.
  *Recommended: name them in the ramp with a role each. Moving 768 uses would change the look everywhere for nothing.*
- ~~**38. The tour's network key art.**~~ Gone with the tour (2026-12-25). The three posters (`public/tour/`) are still in the public repo's history.
- **172. A shuffled bank of questions (C9), its rules.** Decided 2026-11-19 on the `writer` branch only. *Recommended: a deck
  (no line again until the bank is used up), out `CARD_OUT_HOURS` before the episode like the bot's, no peeking or rerolling,
  and one bank may mix answer kinds.*
- **173. Rename the "Secret Traitors" base.** It shares The Traitors' name. *Recommended: yes, to a name for the mechanic, such
  as "The mole".*
- **174. The explorer's coverage ledger.** It has never held a record. *Recommended: retire the ledger workflow (the design
  rounds' stories and decisions.md are the review record), keep the matrix for finding specimens, and rebuild its specimens from
  the Start a game gallery.*
- **175. Sports in full: its own round, or inside the design sweep?** *Recommended: its own round, as
  [PLAN-sports-ready.md](PLAN-sports-ready.md)'s Phase 4, ahead of the stages round (141), once that plan's Phase 1 is in.*
- **176. Try Start a game on three people who've never seen it.** Two tasks each (a named game and a vague one), on a phone,
  before the next wizard change. *The user picks the people.*

### Sports: the calls [PLAN-sports-ready.md](PLAN-sports-ready.md) needs

212 to 219 (2026-11-19) and 226 (2026-11-20) are answered (Closed, below); kept here until the next tidy so a link to them still
lands.

- **212. The target, and the couch's first real sports game.** *Recommended: the NFL first, the NBA and NHL next, MLB by its
  Opening Day (late March 2027). The pilot is one of January's NFL playoffs, played by the couch once the plan's Phase 3 (a whole
  recorded season replayed with zero disagreements) passes. A season-long NFL league waits for next September.*
- **213. The NFL's default lock.** Today every lineup locks at Thursday's kickoff. *Recommended: lock each player at his own
  game's start, as every fantasy app does (built, `closes: 'game'`); a lock by the week stays an option.*
- **214. Fantasy playoffs end by Week 17.** *Recommended: yes, so nobody's title rides on Week 18's rested starters.* Phase 0
  found the default has no playoffs at all (the standings after Week 18 decide it), and a final at the end always lands in Week
  18; check-nfl-playoff-weeks.js asserts the recommendation.
- **216. Does a sport get a reveal by default?** Today a sport shows results straight away and has no reveal. *Recommended: keep
  that, and give anyone who turns on "Sports scores too" the reveal; the design round's page 3 designs it.*
- **217. What's pushed when a sports game or matchup ends?** Nothing is today. *Recommended: one push when your matchup is
  decided ("You beat Andrew 112–98"), worded without the score for anyone hiding sports scores, and nothing for each game.*
  When it's built: a seat at its own pace hears of a matchup only once its mark has reached that week (PLAN-sports-ready.md 2.6 (e)).
- **218. Can a sports season game run at your own pace?** *Recommended: not now. Sports season games are live; a past game is
  watched with "Watch it as if live", and own pace for sports waits until someone asks.*
- **219. A daily sport's waivers: daily or weekly?** *Recommended: daily for the NBA, NHL and MLB (claims clear each morning, as
  Yahoo's do), weekly for the NFL.*

- **227. MLB's two-way player: what does he score?** Shohei Ohtani bats and pitches. Since step 2.3 he fills batting slots and
  pitching slots (ESPN's roster lists him at DH and SP), but wherever he starts he scores everything he does, his batting and his
  pitching, which no fantasy app allows. Yahoo splits him into two players (Ohtani (Batter), Ohtani (Pitcher)), each scoring only
  his own kind of stats and held by anyone; ESPN keeps one player whose stats count by the slot he's in. *Recommended: Yahoo's
  two players, since the engine scores each person whole and a slot-by-slot count would need the lineup's slot in every score.
  Needed by MLB's Opening Day (late March 2027).*

### When we get there: plan-level calls

- **177. S3: Survivor 51 off the built-in reader.** Points come from rulebook v3, but research still reads through the built-in
  Survivor reader (`BUILT_IN_READERS`). *Recommended: switch after the finale, proven on the shadow leagues and golden replays,
  then delete the built-in readers and run Survivor 52 on research alone.*
- **178. R3: the old type code goes.** `LEAGUE_TYPES` is in 8 files and `getLeagueType` in 53. *Recommended: yes, one
  engine-lane session; classic's own readers went with it on 2026-12-23.*
- **179. A15: live calls on the episode's clock.** *Sports' calls built 2026-11-30 (Make a game step 5: a call's card in the chat,
  settled from the plays). A show's live calls on the episode's clock are still to do.* *Recommended: the next design round after E3, on the 2026-11-08 answers,
  without a fresh concept session.*
- **180. The format-change defaults.** Side drafts, next-stage fallbacks, votes on a change, void when research is unsure: the
  lanes built recommended defaults (F1–F4's and A10–A12's Noticed). *Recommended: accept them as built, and revisit one when a
  real game meets that change.*
- **181. Which rule a preset meets.** *Recommended: close it as (a): every game, a ready-made one included, meets the same check
  as a typed one, which the built wizard already does.*
- **182. What a season with no admin trusts.** Before any bot-only season has real players. *Recommended: the tie-break run on
  for seasons that aren't the admin's; sources counted by couch, not person; who left taken from the quick check unless a
  tie-break overrules it; the bot asking in a fresh chat each time; the desk able to withdraw a bot answer. Measure each rule on
  the season tapes first (PLAYTEST-REPORT findings 2, 3, 6 and 22).*

### Accounts and hosting (only the user can do these)

- **107. The image server's key.** The nano-banana server starts with the literal text `${GEMINI_API_KEY}` (confirmed
  2026-11-19), and the Google account behind the key has an unpaid balance. *Settle the billing, then set GEMINI_API_KEY as a
  Windows user environment variable, so Claude Code expands it at launch.*
- **183. Rotate the Neon password.** Unrotated since it was pasted into a chat on 2026-10-18. *Recommended: yes, any day,
  following HOSTING.md's steps (Neon, Vercel, the Actions secret, redeploy).*
- **184. A Vercel daily cron as a backstop for the listings job.** There's no `vercel.json`, so TV listings move only when the
  bot's VM calls. *Recommended: yes (Hobby allows a daily cron; about 0.6 CU-hours a month), noted in HOSTING.md.*
- **16. The bot's fallback on the PC.** Production asks the VM first, then bot-home (the PC), but the PC's bot isn't a startup
  task and its tunnel isn't kept running. *Recommended: drop the PC fallback, keep the VM, add a second free VM if episode nights
  back up, and make HOSTING.md say what's running.*
- **185. Account recovery and Google sign-in.** Username accounts have no email, and Continue with Google is built but off.
  (The desk's tie-break run, once part of this item, went on 2026-11-20 with results settling on their own:
  PLAN-results-settle.md, decision 3.) *Recommended: leave both until a second couch; make the Google OAuth client before
  strangers sign up. The desk's Reset password covers the couch. The settings plan's A1 (an email to reset your own password)
  and A2 (delete my account) wait on this.*
- **186. Housekeeping.** Drop the paused ghost-faces stash (`stash@{0}`, moot since the ghost account went). Delete four local
  branches whose changes are on master: check-fix, docs-fix, fix-status-plate-dst, merge-engine. Prune the worktrees of merged
  lanes by hand, never with node_modules junctioned to main (the memory "Junctioned worktree + next"). *Recommended: yes.*

---

## Tracked in a plan

Kept here so their numbers still lead somewhere.
- **84.** A head-to-head game in stages ranks its overall by places (the user's call, 2026-11-14): the redo plan's E3.
- **112.** A new game type, Guess who hooks up (formerly the second 92): the redo plan's E3, after 94's answer kinds.
- **113.** AI access and money: free, the do-it-yourself link, paid, and ads (formerly the second 93): tabled by the user,
  2026-11-16, in [PLAN-ai-access.md](PLAN-ai-access.md). Its do-it-yourself half is live work again since 2026-12-13:
  [PLAN-diy.md](PLAN-diy.md) (the user's ask: nothing depends on their automation or on one couch member). The baseline walk's
  17 findings are WALKTHROUGH.md round 25; the first round (episode results) is designed in design-round/diy-results-*.md,
  waiting on the user's look before it's built. **Check the results** (2026-12-14: the desk corrects an episode with nothing
  pasted) is built and pushed 2026-12-14; what it leaves is PLAN-diy.md's "Check the results", Left, and **See what moves** (each
  game's point changes shown before a correction, as ESPN and Yahoo show stat corrections: the user, 2026-12-14, "future
  backlog"; community-results.ts already has a dry sync that prices a change). No number of its own yet: other branches' backlogs run past this one's (give it
  one at the merge).
- **114.** Sports data beyond ESPN (formerly 9 in the old design section): PLAN-sports-data.md step 5, when a gap shows.
- **32.** Watch-along sync by microphone: an idea that waits on A15 (179).
- **312.** Picking by the numbers, what's left (2026-11-30, branch `player-stats`; [PLAN-player-stats.md](PLAN-player-stats.md),
  "Built so far", its Left line): only the draft room's numbers for a show's mid-season draft (a late joiner's).
  Noticed: check-questions-who.js is stale on master too (its browser door, the Games tab's sheet row, moved with the launcher;
  five after-the-lock steps fail), for 307's session.
- **313.** Closed 2026-11-30: the Players tab counts a stretch too (Last week, Last 4 weeks; Last 7, 15, 30 days) and filters by team,
  the user's ask the same evening (it replaced "season only"; decisions.md). A pick's Stats side has the same span control since
  (the user's ask; Pick keeps the season, the number the game's line is said in). Not done: a daily sport's stretch seen in a
  browser (the check runs the football; the days' window is unit-tested).
- **314.** Closed 2026-11-30: research writes a hand-added moment's short name (`customMoments[].short`, the user's yes).
- **316.** *Replaced 2026-12-07 by [PLAN-create-a-game.md](PLAN-create-a-game.md), which builds on it.* Start a game in Make a game's style (2026-11-30, a human walkthrough design session; the journey
  [start-a-game-journey.md](design-round/start-a-game-journey.md), the mock `.impeccable/mocks/start-a-game`, local only): designed,
  waiting on the user's look. The walk's findings it closes, worst first: a chip then Back closes Start a game with everything in it;
  a season game opened from the one-episode door comes set to one episode; a game's own numbers (team size, who plays) sit a screen
  deep; a pool is under the fold; two doors by length on the Games tab. Then the build (one component set with Make a game, shows
  and sports).
- **317.** Closed 2026-11-30: the live view's top strip has your calls (the user: "I did three calls but I don't see how to view
  them all... the top section is swipable of calls I made (or need to make)"). Each call you're in, and one just made you can still
  get in on, is its chat card in the strip (still in the chat too): open calls first, newest first (one waiting on you outlined in
  the chyron's line), your games, then the closed and settled; a new call comes to the front, a closing one keeps you on your card;
  dots under it. A call's side answers, three across, are their marks alone (names had cut to "Ca…"). Closed (locked or settled),
  a call's answers are a line of words (the user: "once locked I think we can get it a bit smaller"): every one still there, yours
  filled, what happened ticked; a locked drive call's four on one line at 390. live-view.tsx YourGames, call-card.tsx;
  `scripts/dev-test/check-strip-calls.js` (14). Noticed: a call you're not in reads as open until a tap tries it
  (its question isn't yours to read until you're in), then says it's closed and moves behind your games.
- **318.** The show games, redesigned (2026-12-01): **designed and chosen; build from
  [show-games-build.md](design-round/show-games-build.md)** (every decision, the current and superseded pages, the mock's chosen
  frames, the slices). The game page is a fantasy league page, yours first ([game-page-league.md](design-round/game-page-league.md)):
  everyone's plays and you and them ([game-compare.md](design-round/game-compare.md)), and Tonight's board and the Games cards
  ([game-glance.md](design-round/game-glance.md)). It closes round 1's walk findings ([show-games-journey.md](design-round/show-games-journey.md)):
  - point values nowhere a player can reach;
  - the glance's "3rd of 3";
  - two names per game;
  - the waiver schedule three taps down;
  - How the show works at the bottom;
  - the grid in seat order;
  - a friend never beside you.
  Small adds: the game's points table in the games read, one name per game, everyone's locked answers, the waiver windows as
  a list. The season's lifecycle (the draft, waivers, the finale, Final) is designed and chosen as slice 4
  ([game-page-lifecycle.md](design-round/game-page-lifecycle.md)); still to design (Lane B's round 2): stages, bots, one-episode show
  games and the dials ([game-page-coverage.md](design-round/game-page-coverage.md)).
- **319.** A couch member who plays none of the couch's games can't open them from the Games tab (Join or Ask rows that don't open),
  though Tonight tells them who leads and `/games?others=1` already sends each game's table. Closed by 318's design: watchers see
  everything players see, nothing past their mark, and join from where they are (own pace); built with 318. Built in Lane A's slice 3
  (`show-games-build`, "Slice 3, built"): the watcher's read, cards, board and page, Join first.
- **320.** A game on another of your couches is refused by its own link: the game page says "This game isn't one of yours here" while
  another couch is picked (found walking the Challenge replays, whose games sit on three couches). A reminder or push that links to it
  lands there. Fix: open it on its couch (switch, said once). A fix that leaves the page as it is (ready; a short session).
  Built in Lane A's slice 1 (`show-games-build`, `GamePageScreen`), not yet walked: no world puts one person on two couches.
- **321.** Nobody's told when a friend keeps missing: one player of the couch's survival pool has made no pick since Episode 4. Her own
  page shows it; the couch's doesn't. Decided (the user, 2026-12-01): a one-tap Nudge on their row when they have something due,
  sending the app's own reminder with your name, at most once an episode, seen only by them; built with 318. Built in Lane A's slice 3
  (`move-nudge.ts`, the Standings' chip); when it shows is asked in its story.
- **322.** The night's awards in the couch's chat (318's round 3, [game-compare.md](design-round/game-compare.md); the user, 2026-12-01:
  backlog): once an episode's results are final, a card a game posts to the couch's chat with the awards its page shows (the night's
  best, the call only one made, a miss; a pool's ended streaks; who called it), as Sleeper's weekly awards and Yahoo's recap do.
  Hidden from anyone behind until they reveal that episode. Needs its own design (where in the chat, how often, its push words).
- **315.** Leaders for the sports not mapped yet: the NHL (its by-athlete categories), college football and basketball (hundreds of
  teams: page sizes), soccer; a field's or a card's places come from its results (plan's "a sport as a rulebook").

---

## Ideas (not planned)

**1024. Bots that play like people** *(the user, 2026-12-25: "we record some watch along party game user decisions (public and private) to make our bots mimic real people. (But probably not make the perfect team because then we'd always lose)")*
- **What's kept, and it's never who:** for each question, what was asked, its odds, the score and the clock, what was picked, how long it took, what was bet, and whether it was right; for Pick a few, which players and how many others had them. No name, no account, no room, nothing anybody said. A room's night becomes a few counts and
  a handful of nameless "ways of playing", written once at the end by the room itself.
- **How a bot uses it:** it's dealt one way of playing for the night and keeps to it: the one who always backs the home team, the one who taps in two seconds, the one who only takes long shots, the one who forgets a question now and then. Its picks are drawn from what people really picked at those odds, mistakes included, so a bot lands
  in the middle of a room and somebody real wins most nights. Measure it: over a season's games, bots finish first no more often than a person would.
- **Say it plainly** in the small print (how you answer, never who you are or what you say, teaches the bots), for private parties too, before any of it is kept.
- The cheap first step is the keeping: the sooner a night leaves its nameless record, the sooner there's something to learn from. Till there's enough, today's bots stay.
- **The keeping's built** (2026-12-28, branch `nights-kept`), switched off: PLAN-guests.md, "A record of a night". What's left is the seats and the bots that use it.
- Where: `rooms/src/night.ts` (what's kept), `src/lib/server/nights-played.ts` (read back, and how each question ended), `src/play/computers.ts` (today's bots).
- **For the public lobbies too** (the user, 2026-12-28): seats filled with real picks out of private lobbies and couch games, nameless. PLAN-lobbies.md, "Later: seats with real picks in them", has the rules.

**1030. The Games page, drawn again: what it left** (2026-12-25, branch `games-home`; docs/PLAN-play.md, "Games, drawn again"):
- **Opened straight onto it by somebody here only for a sport,** "Play something new" moves down once their league's next games are in (0.1 to 0.5 of the screen, once; nobody else's page moves). [S]
- **Several of your games on one matchup are one card,** with what they are in place of the faces: no one of them has the matchup's place. A line each is there if it's wanted. [S]

**1025. A simulated game for somebody watching alone, at their own pace** *(the user, 2026-12-25: "it could be good if you're watching solo on your own pace you can join a simulated game, probably minus their chat")*
- A recording of the game, your own TV's clock, and a room to play against: the same questions at the same moments as that night, with the others' picks arriving as they did. They're bots by 1024's ways of playing, or, where a lobby was really played on that game, the picks people really made, nameless. **No chat:** it was theirs, and it
  would tell you what's coming.
- Never a score or a play ahead of your clock, the room's standing included; pause when you pause. Marked as bots, as everywhere.
- It's the one party game that isn't live, so it's its own way in: an own-pace watch along of a game that's over, when you're on your own. Shows could have it as well once 1024 has a few nights of a show's calls.
- Needs 1024's record of a night (each question with its moment). Own-pace questions at a game's own clock are there already (docs/PLAN-guests.md, the watch along's clock).

Kept so they aren't lost. Each waits for a reason to pick it up.
- **323.** Buying advantages, paused by the user (2026-12-01) right after saying yes. Points would buy an advantage for an episode,
  like FPL's chips in the show's words: a double, a bench boost, a shield or idol, an extra life, a free swap. You'd buy and play
  before the lock, revealed at it, from a purse (recommended: separate from the score). It's a new engine capability: a dial
  (`extras.advantages`), a buy-and-play move, each effect on existing mechanics, its grammar places and an explorer adapter. The
  proposed shape: [game-page-coverage.md](design-round/game-page-coverage.md), "Buying advantages".
- **5.** Email reminders for players without push (Resend, once per episode). First count how many have no push.
- **6.** Survivor's default points for "learned of an idol/advantage" (0 today). After the finale, compare the bot's answers with
  the recaps.
- **7.** Check Survivor's exclusive-draft points with mock drafts, as Traitors' ownership.py did.
- **11.** Cache show art in the installed app (a cache-first rule in public/sw.js for posters).
- **15, 17, 18, 19.** Research re-ask edges: the episodes after a gap that Try again filled aren't asked again (15); an episode
  is asked questions from later rule changes (17); a rulebook edit records the whole points block, so a later base fix is undone
  from the edit on (18); re-asking's plate cuts off at 390, and a re-ask during a run misses the new question (19).
- **21.** Session loop guards: a pid lock so one worktree can't run two loops.
- **22.** What's New in the new design. Paused by the user since 2026-10-27; classic's popup went with it on 2026-12-23.
- **27.** View as: about 35 server reads (couch chat's moderator, a couch owner's rights) still answer as the admin.
- **33.** Pick games' sheets over time: a Survival Pool's sheet stepping through episodes as Weekly Lineup's does.
- **90.** A sport's draft ranked by projections (find a source first; never ChatGPT for stats).
- **93.** A public library of games people made. The gallery's "Community and saved" leaves its place.
- **97.** A scan for near-twin components (tabled by the user, 2026-11-17): each pair goes to the user, never merged
  automatically.
- **187.** Desk leftovers, fixed when the file is next touched: results-ways.ts using desk-bot.ts `scheduleOf`;
  episode-results.ts no longer querying `rulings`; "in your games" for a ruling kept in only some games; the final push saying
  what changed since the early results.
- **188.** Show names by one rule: dropping "(US)" and "The" the same way in where.ts, start-game.ts and the labels.
- **189.** A show someone only follows: each new episode's "what happened" fills by itself, and a push when an episode ends for
  someone keeping up live.
- **190.** Points changes that start from an episode, and scoring presets. Park until a couch asks.
- **191.** "Extend a day" on a waiver week.
- **192.** Couch records: Called it most, and Biggest comeback.
- **193.** Episode games and bingo: trivia graded per answer on the server; a bingo square marked "It didn't happen"; a flag's
  reason; "Keep it anyway" for a square two people flagged; "didn't notice" stored with the card, not the phone; the writer
  leaning on this show's own recent finales.
- **194.** First run's picks surviving an emailed link opened on another phone.
- **195.** Polish lists for watch along, TV listings, streaming drops and notifications, in PLAN-new-design.md's Noticed
  (archived as history): take one when its area is next touched.
- ~~**196.** A light theme with personality.~~ The user retired light mode, 2026-12-23.
- **197.** Desktop layouts, the desk first.
- **199.** A schema tidy for the next migration that's going out anyway: `season_air_dates` refuses writes; drop the unread
  `cast_stats` and `user_settings.share_ratings`.
- **200.** When research names someone who isn't in the cast (a mid-season arrival), the desk's Inbox gets an item to add them.
- **201.** Public show pages for signed-out visitors, as a way in.
- **202.** Telling a league when a rulebook fix changes past scores ("Immunity is worth 3 now, from Episode 1").
- **203.** A move set while its episode is on air says so on the couch's view ("Set during the airing, 8:41 PM").
- **204.** A long season's charts by the show's rounds (Big Brother's weeks), with the first such show.
- **205.** An effort tag on each gallery base ("Draft once, then watch"), if the blind test (176) shows people pick by effort.
- **206.** A player's dispute ("Something's wrong") landing in the desk's Inbox. Revisit with a second couch.
- **207.** Talk-show and live-event kinds, and the watch-party wants (reactions at a timestamp, keep the screen awake).
- **208.** Own-pace edges: head to head's order counts a waiting matchup its W–L leaves out; a pool with lives closes joining at
  the first person out; the finish plate's "Start another".
- **209.** Sports edges (the lineup by game's residual and a trade's team done in PLAN-sports-ready.md steps 1.6 and 1.4):
  "coming in" is one ESPN call a player; two-way players'
  other lines; AFL's hold-back; college scoreboards; bot-filled people never merged with ESPN's; a daily sport's waivers daily
  or weekly (now BACKLOG 219); golf, races and fight cards found from Add a show.
- **210.** Research edges: results for a show nobody plays are bot-only; a repeatable What scores check against the real bot; a
  commissioner's What scores saving a later moment into the copy's base; another couch's "Looks right to us" after a maker's
  edit; the quick check using the rulebook's research checks.
- **211.** Cast properties edges: an auction and a late joiner's pick ignore a team's needs; "promoted" or "demoted" for a job
  change.
- **277.** Reddit game-day threads in a sports game's live view (the user, 2026-11-28): almost every team's subreddit runs one.
  **Access works (tested 2026-11-28, read-only):** the user's existing installed app gets an app-only token (installed_client
  grant; its ID in local settings and Vercel's env only, never the repo), 1,000 requests per 10 minutes. r/steelers' Broncos game
  thread (6,356 comments) came back with each comment's time and score, and they line up with the plays: "TJ Watt has as many
  touchdowns this year as DK" 23 seconds after his touchdown. So the sync is the marker's: a comment reaches you when you reach its
  moment. **Synced by time, never by keywords** (the user): the thread's commenters watch live, so a comment's posting time is its
  moment on the broadcast; you get comments posted up to where your marker is. **The user's spec (2026-11-28): a periodic stream, not the top few.** One comment every 6-10 s (a burst of up to 3 after
  a big play), chosen from those around your moment: heavily downvoted dropped (start at -3), [deleted]/[removed] dropped,
  upvoted preferred with a lean to the newest. Live, the same rules with a 15 s wait (the user: active threads vote fast;
  thin votes at that age are a known constraint, not a problem to solve); behind live a comment arrives on its moment, votes settled. A swearing filter (masked, on by
  default); GIFs and pictures inline; a link to each comment; the subreddit's badge (the other team's thread mixable). Our server
  reads each watched thread once and shares it: newest 100 every ~20 s plus batched vote refreshes (/api/info, 100 ids a call),
  about 5 requests a minute a thread, so ~20 games at once, only those someone is watching. **Still Reddit's call:** the free tier is for non-commercial use, so once
  the app charges this needs Reddit's written agreement. Until built, an "Open r/steelers' game thread" link, offered only to
  someone watching live (it spoils anyone behind).

---

## Decided against

Don't re-propose these without new information.
- **An AI draft, lineup or pick advisor for players ("Coach").** Pay-to-win inside a friend group, and a live-research advisor
  on an airing season risks leaking a real result dressed up as a lean. Any "skip the effort" feature for players stays
  retrospective (recaps, shareable cards), never touching a decision in progress.
- **"Survived the episode" points.** Everyone earns it, so there's little signal.
- **"Made the merge" and "made the jury" points.** Skipped.
- **"Vote cancelled by an idol" (−0.5), "Shot in the Dark played and safe" (+1), "played an idol for someone else" (+1).**
  Offered, not chosen.
- **"Each vote against you."** It clashes with "+1 survived votes".
- **Chat in spoiler protection.** Someone reading chat is choosing to risk spoilers.
- **Tags on chat messages saying which game they're about.** One conversation, no tags.

(Three entries were removed in the cleanup because later work overturned them: the notification bell was built 2026-10-26;
the guided tour became the first-time tour; and confessionals and blindsides are now offered as moments, since research no
longer depends on the wiki.)

---

## Closed since the cleanup

- **790** done 2026-12-23: impeccable's critique over the rooms, then fifteen people for a whole game, read by five who'd never seen it (branch `rooms`; guests-shape.md, "The rooms as built").
- **699** done (2026-12-23, branch `old-design-out`): an ordinary `app/not-found.tsx`; `global-not-found.tsx` and its setting are out.
- **45** done (2026-12-23, branch `old-design-out`): the older design is out: its pages, components and routes, `GET /api/leagues/{id}/state` among them. Its addresses
  forward (docs/RELEASE-OLD-DESIGN-OUT.md). The database's half is 802.
- **546** done (2026-12-19, the redesign lane, session 5, b20e560c and b75dc590): the matchup's words in Prime Time: a record as
  "6W 4L 1T", the clock as "4:12 left · first quarter", "Each team's chance to win", "Saved in this week's Pick'em", a leader's team
  and "Season yds so far", three names before "+N", the change's toast "Now the Cowboys · Back to the Giants", Watch along's line
  ("Plays and chat · Riley is in"), and what Start a game starts. The cold read after it: docs/design-round/prime-time-cold-read.md.
- **515** done (2026-12-18, the cards lane, bfcce712): a card on a season with a sports game being played is kept when no part it made
  reads the live feed (cards.ts homeList's `readsLive`): Home's own parts, and the hub's standing, read the game as stored. On the NFL
  slate fixture with 18 games and 7 being played (cards-live-slate.js): Home's warm look 876 to 937 ms of this process's CPU before, 15 to
  31 ms after, no card made a look, byte for byte against today's read during the games (PLAN-settle-once, "3, the review of the CPU
  pass, BACKLOG 515 and 500").
- **500** done (2026-12-18, the cards lane, efecf367): air-schedule.js makes a zone's formatters once and keeps each answer by zone and
  instant, so a season's air times cost their work once a server: five 30-episode seasons 108 ms cold and 89 ms warm before, 24 and 1.2
  after, the same air times (tests/dst.test.js).
- **512** done (2026-12-18, the cards lane, 047dad5a): a card's making makes only the asking screen's part (and what's read with it: the
  Games tab's and the episodes read's together), and keeps the parts other screens made of the same card while they hold (cards.ts
  `keptParts`). Measured on a copy of production: Home's first look after a release about 3,500 to 580 ms of CPU before its sheets, the
  hub's about 2,500 to 900 (PLAN-settle-once, "3, the CPU pass after the release").
- **510** closed, not built (2026-12-18, the cards lane): a watcher's page (couchOthers' `only`), `others=1` (the castaway sheet's couch
  games) and `ahead=blind` stay today's way. Each is asked by an act few take and fewer repeat before the game changes (on the copy of
  production, 2 people hold every seatless couch-game pair, and 3 games are at their own pace), so a card would cost what today's read
  costs and serve only a second open; and each needs a card of its own (the read-only view reads the viewer's own calls and, in stages,
  the viewer's mark on another season; `ahead=blind` is a third view). Reopen if the shadow or production's request log shows them asked
  often (PLAN-settle-once, "3, as built for a game's page and `episodes`", Since).
- **511** done (2026-12-18, the cards lane): cards.ts `dropOldViews` lets go of the column (the Games tab's view and the episodes seen)
  of final cards made more than 30 days ago, once a day on a production server after a making's keep; the Games tab, a game's page and
  `episodes` then miss and make the card again (needsColumn), Home and the others still hit its list. cards-misses.js proves the drop,
  the miss and the remake, and that a card without its column is never served to a screen that needs it (PLAN-settle-once, "3, as built
  for a game's page and `episodes`", Since).
- **506** done (2026-12-18, the cards lane): home-cards.ts no longer copies today's move builders. calls.ts `callMoves`,
  answers.ts `sheetMoves` and still-asking.ts `stillAskingOf` make the moves from what a game says of itself (a state's readers or a card's),
  shared by today's read and the cards read, and a card's list is made by the same readers (`hasCalls`, `finaleOn`, `askedAsCalls`,
  `askOfState`). Proven against the code before it: PLAN-settle-once step 3, "BACKLOG 506".
- 448 done (2026-12-08): E3's bugs. Own pace's lock words say "Until you start watching" (game page, sheet and its footer, Save toast, strip); a seat behind in a game played together sees the lineup open ahead of its locked week, with a door that asks before showing who's still in (the user's pick: GameView.ahead, `games?only=&ahead=1`, dock.tsx AheadRow, the Start card's plate); the blind draft keeps your unlocked picks across Back; the Draft room's address sends you to the blind draft open. "autoFill never fills" was the driver's own clock (fixed there). Confirmed: six seasons replayed, every check passes (.ui-atlas/e2e/play-confirmed/).
- 446 done (2026-12-08): Just me is a way of playing (nobody new joins, Start tells nobody); a lock weeks away keeps its date on the strip and dock (lockTime); an Other stepper lands on its step's multiples (a race to 60).
- **400** done (2026-12-05): ChatGPT walled off the bot's automated browser from 01:08 UTC; a session copied in from the PC didn't take, a
  sign-in by the user in a plain Chrome on the VM itself did (viewed over noVNC: llm-browser-api/deploy/remote-login.sh start | finish).
  Google's sign-in was taken back out of that profile (Chrome signed out, its cookies deleted). The fast fail stays. Speed: 403.
One line each: the number, done or dropped, and the commit or the reason.
- **404** done (2026-12-06): a card's game is built in each show's own terms (start-gallery `baseSpec`, no show named). A stage
  the base names that the season lacks becomes its next stage to come, else its middle; a moment it lacks becomes the season's
  biggest not already asked; a card draws from the season's own moments. Survivor byte-identical. Fair refusals keep their
  reasons (no groups, no jury, nobody voted out). Describe's small ask: 151 right, against 146. tests/start-gallery-season-fit.test.js.
  Left: 415 to 420.
- **412** done (2026-12-06): the catalog's "Who scores each week" writes each way as the engine plays it: a game scored by
  place counts everyone whatever's asked; one scored by moments counts everyone as its best N of N, read back as everyone (and
  "How many of them" hides). tests/start-gallery-who-scores.test.js. An AI's order or Make it... can't make those refused games now.
- **407** done (2026-12-05, Describe's round 3: docs/design-round/describe-choice-check.md): a question's problem shows only when
  the game as a whole fails, never in the engine's field names; a bank game's questions read "staked from your bank".
- **346** done (2026-12-04): a sports call's maker deletes it from ⋯ on its card while it's open ("Delete this call? N have answered.",
  Keep it · Delete), its game and its chat line gone for everyone (calls.ts deleteCall, `DELETE /api/sports/calls`); once its drive
  has begun it plays out. Walk: round 19's `w-undo-late`.
- **347** done (2026-12-04): a game's card in the live view's strip opens the game's page (a chevron says so); Back comes back to the
  live view. Walk: `w-strip-open`.
- **349** done (2026-12-04): a team's season made for a start on one of its games skips the day's cap (find.ts addGames `uncapped`).
- **266** dropped (2026-12-03): the same as 345, which production found the same day (This week's Pick'em after the week's first
  kickoff starts next week); 345 holds the fix's plan.
- **279, 280, 287** done (branch sports-polish, 3ae4e7ed, 2026-11-29): a take-back of a call leaves you out of its game (gone when
  nobody calls it); a football game is named by the league calendar's week; a dismissed suggestion has Undo.
- **288** done by the redesign (sports-polish step 1, 9dacd025): the card's row is the call; no split row, so nothing moves.
- **282, 285** done (sports-polish, 49fdfc8e): the phone's back does what a sheet's own back arrow does, one level at a time.
- **286** done (sports-polish, ff3098b3): a tab's step back matches the whole address, so Schedule opens the league's.
- **283** done (sports-polish, 2c0ec273): the live view's X goes back to the page it came from.
- **281, 290** done (sports-polish, d0e91a79): closing Your moves saves what you chose and says so; the strip counts every move.
- **291, 292** done (sports-polish, 2026-11-29; walkthrough round 3): Tonight offers a reveal you left early (a replay); Start a
  game keeps a setup left part-way for the visit (Pick up where you left off).
- **284** done (sports-polish, 2026-11-29; the user took the recommendation): toasts rise from the bottom, a lower third, just
  above whatever holds the screen's bottom (a tab bar, the live view's controls), so the top bar is never covered.
- **289** dropped (2026-11-29): End lands on Your night with Keep watching right there, so a mis-tap costs one tap; no ask needed.
- **243** done (Settings Round 4, branch settings-r4, 2026-11-21): How it plays says when a moment the show adds mid-season counts
  (the game's choice, else the show's default) and that an empty slot fills from the bench; tests/settings-r4-words.test.js.
- **157, 164, 165, 166, 230** done (Settings Round 3b, branch settings-r3b, 2026-11-21; the user took every recommendation on its story):
  the lock's three states; a Fantasy league starts with replacements on; an empty slot fills from the bench (new games; a switch
  on older ones); a runner sets a move someone forgot; a new moment mid-season counts by the game's rule or its players' vote.
  PLAN-settings-overhaul.md Round 3, design-round/decisions.md 2026-11-21.
- **239, 240, 241** answered (the user, 2026-11-21, "i agree with your recs"): "one-episode game" is the app's word; the strip names a
  pick's game when another pick game is on (pick-words.ts); Tonight's next-episode rows take the Games tab's form (branch tonight-night).
- **198** dropped (2026-11-20): nothing's left to tick in Backstage since results settle on their own (PLAN-results-settle.md);
  the settings plan's C43.
- **226** answered (the user, 2026-11-20, "i agree with your rec"): the NFL's default season game plays a final between the top two in
  Week 17, and a stats game to the season's end stops at Week 17 (PLAN-sports-ready.md 2.2's follow-on, branch sports-phase2). The
  user added that a game's timing is the maker's: on through the playoffs to the final if they want, for every sport of that shape
  (the plan's new 2.7).
- **212, 213, 214, 216, 217, 219** answered yes (the user, 2026-11-19, "i agree with all your recs except 218; i want own pace, its an important option for casual leagues and solo games"): each is in
  [PLAN-sports-ready.md](PLAN-sports-ready.md)'s Decisions and its phase (Phase 2.1, 2.2, 2.5; 4.2 page 3; the pilot).
- **218** answered (the user, 2026-11-19): own pace for sports, yes, against the recommendation: "an important option for casual
  leagues and solo games". The work is the plan's Phase 2.6.
- **108** done (1ae9b833): the sports route's Pick'em asks each game on a slate, and our check refuses a game's final asked of a
  slate's episode and squares there; check-slate-pickem.js.
- **78** done (1ae9b833): the unit suite's local-database pass checks a sports league against its sport's page context.
- **215** answered (the user, 2026-11-19): yes to the hourly refresh, and the goal is further: live scores during games ("minus the
  moments that the live api cant get, we'll deal with that later"). In [PLAN-sports-ready.md](PLAN-sports-ready.md) step 1.1.
- **145** done (bc1bf8a3, branch sports-phase0, migration 0308): two players who share a name are two people, kept, drafted,
  scored and locked apart; check-sports-same-names.js. Showing the team beside a repeated name moved to the plan's Phase 4.0.
- **220** done (bb35bea6, branch sports-phase0): a sport's people are approved as they're filled and go into every game on the
  season; check-sports-new-players.js.
- **221** done (bb35bea6): a roster's position is ESPN's abbreviation, so football's slots take real players;
  check-nfl-defenses.js's BACKLOG 221 lines.
- **111** done (cb3e9091): the save was sound; the check reloaded before a cold route's save answered. The check waits for it,
  Riley's part picks in the pane in view, and the follow write is sent with keepalive so a Not yet survives the app closing.
- **39** done (cb3e9091, live 5fb4babe): sign-in shares the app's guarded pool and the schema check is off. Live look 2026-11-22:
  after 13 idle minutes the first auth request answered 200 in 1.7 s, no "Could not validate" line, no 500. pg's sslmode warning is the user's.
- **115** done (41f75a16): How it plays says "In the finale only the winner survives, so pick who you think wins." for a pool
  that stays in to the finale on a show with a winner, and the finale's pick asks "Who wins?" in the same words (the user's OK).
- **235** done (d8417cc7, settings Round 1): the results-to-fill-in push stops at its source.
- **236** done (settings Round 1): Where you are names the real place; the old heading's words are gone.
- **308** done (2026-11-30, the human walkthrough design session: docs/design-round/call-elsewhere-journey.md, WALKTHROUGH.md
  rounds 10 and 11): a call is no game in any list (show-space.ts games' `liveCall`), tells nobody by push, has one Calls row on the
  game's sheet, its own page is the call, and its card holds what happened from someone behind until they're past it. The user's
  answer on its push: only those watching the game (push-events.ts pushLiveCall).
- **309** done (2026-11-30): a sport's season Games tab says "Results as it plays"; Join a game says "One game only" (join-game.tsx).
  The team season's page itself (the user, 2026-11-30: a neutral fan sees "49ers, 2026 season") is its own design round.
- **305** done (2026-11-30): a made sports game in a list goes by its kind (or the name given it), then what it's on: "Pick'em ·
  Cowboys at Eagles", "Pick'em · Every Eagles game" (game-title.ts sportsOn; show-space.ts games' `gameName` and `on`). All games,
  Join a game (under "Cowboys at Eagles · Week 12"), the league's Games tab, the hub's feed ("Riley started Squares") and the started
  push ("Cowboys at Eagles, Week 12. Join from its page.") say it so; none says the team season. Walk: WALKTHROUGH.md round 14.
- **362** done (2026-12-04): not a spoiler. A league's players table for someone hiding a game swapped to the numbers read before
  it, but kept the newer read's `at` and season label (leaders.ts leagueTable), so the check saw a time after the hidden game. The
  numbers themselves were always from before it; the answer now carries their own time. check-player-stats.js all ok.
- **248** done (2026-12-04): once the winner's crowned, someone the results never sent home stops where they stood going into the
  crowning episode, below the winner (state-logic crownCap, the sequence mark's `cap`); whoever runs a game is asked "When did
  <name> go home?" (Backstage's `neverLeft` need: Needs you, the runner line), which opens Something wrong at "Missing from
  Episode N" for the shared check. A pool's pick of them already lost the finale (R1 part 3). tests/finale-places.test.js,
  scripts/dev-test/check-never-left.js; the 2026-12-02 backup: no league moves.
- **343** done (2026-12-04): /api/me/home was 92 queries in 80 round trips one after another (scripts/dev-test/profile-home.js
  on new-fixture's couch with 6 more games, a 25 ms stand-in round trip each: 2.7 s; production's 5.7 to 9.4 s is the same chain
  at Neon's round trip). dueMoves walked your games one at a time, each reading its season's schedule and length and your mark
  again (about 6 round trips a game); the route then read each show's mark in turn. Now the games go side by side with what they
  share read once (read-once.ts), each show's mark is read beside the rest, and the route's independent reads overlap: 53
  queries in 13 round trips, 0.6 s on the same fixture, the same answer (--compare). Production after: not measured yet (Hobby
  keeps 30 minutes of logs); expect about a sixth of the waits, 1 to 1.5 s.
- **345** done (2026-12-04): This week's Pick'em, once the week has begun (Thursday's game kicked off), starts on that week's games
  still to come instead of the next week. startOptions sees a slate's week under way (`underway`: begun, a game still to start);
  a game whose picks lock game by game (`locksByGame`: every question about each game, nothing drafted) starts there (`late`),
  never opened past its start, so each game still locks at its own kickoff and the ones begun score nothing. A drafted game (the
  One-week draft) still starts with the next week, and Include it past six hours refuses it in words.
  scripts/dev-test/check-slate-midweek.js (nfl-slate-fixture, Week 9's Sunday morning).
- **344** done (2026-12-04): a start of a game the couch already has on the season (the same rules over the same span, by anyone
  on the couch: a tap, a reload and a tap) starts nothing and opens that one (startFromSpec's `already`), with a toast "<game> is on
  your couch already" and one action, Start another (`another: true`), on the Games tab's tiles, the Start a game sheet and Make a
  game (a call is never the same twice). Left as it was: the older start by kind (start-game.ts startGame, `{ game }`), which
  check-new-start-game.js still uses to make "Weekly Lineup 2" on purpose. scripts/dev-test/check-slate-midweek.js.
- **345, 344's screens** reviewed (2026-12-04, impeccable clarify and critique at 390 on story-slate-midweek.js): a week's Pick'em
  drew the one-game page (one matchup, Thursday's final with "Tap to pick", or nothing at the week's start): sport-game-page.tsx
  sportOneQuestion leaves a question about each game to the game page's own body, which lists the week's games. The tile says
  "The rest of this week" once a game has begun; a game begun with no pick says "Started · no pick". Left: 382, 383.
- **380** done (2026-12-04): a crowned season (or a game past its span's last episode) runs no more waivers: WaiverLogic.endedAt
  names the episode it ended with; `due` opens no week after it, calls off a week still open on it (the finale's exits had opened
  "Replace Carter, Eric and Linnea · Due Sat") and closes one already run; replacementsOwed owes nothing once gameOver; a sport's
  daily periods the same. tests/waivers.test.js; check-never-left.js now asserts no week after the crowning (before the fix: a week
  open on Episode 6 in two games). compare-totals.js on prod-2026-12-02-1155 against origin/master: no league's totals move, and no
  ended game there has a week open. 71's rest (Open a window refused, a finalist never a loss, Backstage) is still 71.
- **71** done (2026-12-04, with 380 before it): Open a waiver window is refused once the game's over ("This game is over"; a window
  still open can be turned off), a loss to replace is someone knocked out, never one of the format's endgame exits (a finalist), and
  Manage this game's waivers says "This game is over: no more waiver windows." with no Open button once you've seen the end
  (`over`, on your spoiler view). tests/waivers.test.js. Not done as the item asked: .ui-atlas/repro-late-week.json is a lineup
  reproducer (carried-lineup-rewritten), not a waiver one; the Traitors 4 quick-exits replay wasn't added (the unit cases cover a
  finalist logged before the crowning). Backstage's line wasn't rendered at 390.
- **355** done (2026-12-04): one of research's results you'd opened stays open (and one you'd hidden stays hidden) when later marks
  from another couch split or join it into new ones: a result counts as yours when every person it names was in one you had
  (live-results.ts researchMarked, in the poll and the stage read). tests/score-stages.test.js; check-community-scoring.js's W6
  part (riley opens D's untimed, casey's mark times it: still open).
- **118** done (2026-12-04): the episode view's top scorers and the reveal's lineup "why" say nothing that tells a still-in
  player's secret role (cast-stats.ts secretEvents, as episode-results.ts already did): a scorer's points leave it out, the why
  leaves its line out (the starter's points stay the game's own, as its table counts them), told once they've left.
  tests/episode-view.test.js's Traitors case.
- **66** done (2026-12-04): Your moves' Reveal Episode N first on a game's own page is a link to the reveal (paths.reveal), as the
  started gate's Yes is, so it opens there; the page's own Reveal card already did. check-reveal-first-link.js at 390 (new).
- **233** done (2026-12-04): Recent changes' Undo of a game's settings (how waivers work included), its rules and questions, a role
  or who's in it is a Commissioner's (league-changes.ts commissionerOnly: the line shows no Undo to a Game admin, and the server
  refuses, 403 "Only a Commissioner takes this back"); results, a waiver run, the lock, answers sent, rulings, draft picks and
  computer players stay any runner's. check-new-backstage-ii.js: riley (Lineup League's Game admin) refused Undo of Reset to
  recommended and of jordan's Helper role.
- **119** done (2026-12-04): confirmed, nothing to fix: every writer it named reads the league's row FOR UPDATE in the transaction
  that writes it (join-league.ts, end-game.ts restoreGame, db/game-specs.js, db/rulebooks.js syncLeagueRulebook, db/waivers.js,
  db/link-season-cast.js's leaguesOn with --apply; rulebooks.js's other writes set only rulebook_id), and the rest go through
  withLeagueLock (test-couch.ts copies a real game's state over its shadow, a refresh, not a read-modify-write). The flake was the
  check's: check-new-desk.js went stale on the Inbox (one split item an episode since results settle on their own, opening the
  episode's page; the fact's page opened by its address now) and tapped twice before hydration (the profile's Admin row, Find's
  castaway), and Copy's toast sat over Use this answer (384). Ten runs in a row whole, "every league renames him" in each.
- **234** done (2026-12-04): Game settings' Recommended is the game's own base's: kept at its start from the gallery base it was
  started from (settings.recommended: recommended.ts baseSizes, start-spec.ts), else its preset's (Weekly Lineup's 3 and 2,
  Outlast's 3, as before). A Salary cap game reads 2 playing and 2 on the bench, no Changed, and Reset to recommended puts it back
  there. tests/recommended.test.js; check-recommended.js (new) at 390. Games started before keep reading their preset's.
- **382** done (2026-12-04): a slate's week under way on the game's page. A slate's season calls an episode by its cadence's word
  (show-space.ts seasonHeaders, slate.ts cadenceWord: "Week", "Round", "Day"; its tab stays Schedule), so every screen on it says
  Week where it said Game. The strip names the week the game plays (a game of questions is on its sheet's episode: this-week.ts),
  "Wk 9 · Under way · last game Mon 8:15 PM" once its first game has begun ("First game Thu 8:15 PM" before; SheetMove.games,
  answers.ts), never the show's next ("G 10 · Airs Thu 8:15 PM"). Its answer card says the soonest lock ("Next game locks Sun 9:30
  AM", not the last); the sheet's group "Each locks at its kickoff · the last Mon 8:15 PM"; questions.tsx names "Week 9" (the read's
  `word`). How it plays says the rules in the season's words (game-page model: "Before each week: ... each game of the week").
  Decided: the plate keeps the app's short form, "Wk 9" (as "Ep 4"). tests/game-week.test.js, tests/show-words.test.js;
  check-slate-midweek.js; story-slate-midweek.js at 390.
- **383** done (2026-12-04): Start a game's sheet offers "The rest of Week 9 · 14 games" (Games already begun don't count) under
  How long? where startOptions' `underway` is set, nothing's on now, and the game's picks lock game by game (locksByGame, now in
  spans.ts for the sheet too); it sends `late`. This week's tiles (Confidence, One-week draft) open the sheet on one week
  (start-handoff's slate `length`), and the Confidence tile's comes with the rest of the week preset, as Pick'em's tile starts
  (345); the One-week draft still starts with the next week. The timeline shows the week begun as its own cell ("9 · under way",
  a show's Include it "on now") and a sport's last cell in its own word ("Week 22", was "Game 22"). tests/gallery-strip.test.js;
  check-slate-midweek.js (the start at either pace, a begun game refused, the 14 to come ranked); story-slate-midweek.js's
  "confidence" at 390. Left: 389.
- 524: done, the code review's fixes (2026-12-18): the waivers moment and the solo pool's Reveal ask first (lane tonight), with the game page's own-pace Reveal and the Episodes tab's last way in; the third review's (2026-12-18) every other way in: a game page's airing Reveal, Your moves' Reveal first and started gate, the watch along's end, the reveal's own next one, the waivers page, the catch-up sheet, and a bare link to a reveal (Home's plate, a push), which asks over Tonight. check-reveal-asks.js covers each.
- 520: done (2026-12-18, lane tonight): the first per-game Reveal's beats were read from the request's kept reads, made before its write (step 2b's request-once, now for reads only: b4a5f396); the same bug answered every airing reveal "Nothing to reveal for that episode yet" with its marks moved.
- 522: done (2026-12-18, lane tonight): Tonight's sections mount hidden as the page does, so their reads run beside your games', and the page appears once, whole, behind Tune in (up to 8 s). The tap itself: 533.
- 529: done (2026-12-18, lane tonight), the user's call "side-by-side chips are fine": the place after yours is kept beside your chip before the card arrives (ruler-chips.ts keptRoom), so all three carry their numbers at 30 episodes on 390.
- 532: done (2026-12-18 night, lane tonight, the user's "fix 532"; 8c9691da): your mark's second line is held whether it comes or not (a start card takes it), and the ruler keeps room for the couch's tallest column of faces and Where everyone is's row from the first frame, laid out from Home's read of the couch's shared marks until the show's is in (show-space.tsx couchPeople); the faces still come with the whole page, walking in by transform (nd-face-walk). check-flashes.js fails any move of the mark line, the track or the timeline's foot (places.json names each shift's source): the slow filmstrip from the tap holds all three on the pace, watcher and night worlds, the pace page 0.052 to 0.000. Noticed and left: on the watcher and night worlds a shift of 0.03 is main's own top as the wait bar's place goes to the card, which starts where the bar was (nothing on screen moves); a couch where nobody else shares keeps Where everyone is's row as an empty 20 px.
- 537: done (2026-12-18 night, lane tonight, the user's "lock picks on not yet", option a): the started gate's Yes with results in asks "Watched all of Episode N?" as before, and its Not yet now reads "Not yet, lock in my moves" and locks them (one POST /lock-in, "Locked in for Episode N. Enjoy the rest of it.", with the lock's Undo), never revealing; dismissing the ask still writes nothing. reveal-ask.tsx's Not yet takes its words and a run (useRevealAsk's ask(n, notYet)); check-reveal-asks.js taps Yes then Not yet and finds one lock, no reveal written or opened, the mark unmoved, and Your moves saying "Locked in for Episode 6".
- 543: done (2026-12-19, the redesign lane's session 4): a most's two leaders are read from the game's summary by its first answer and kept on its game (settings.askPeople); a leader's provider id becomes the game's castaway at answer time and the couch's read says it back, with the engine's verdict once it's over (src/lib/server/sports/asks.ts answerAsk, couchAsks; src/lib/sports/game-asks.ts mostOf, castawayFor); MOST_READY gone: More ways to play holds most passing, rushing and receiving yards and the 2nd half (redesign-map.md, "The fold filled").
- **675** done (2026-12-22, lane 6 part 63; numbered 652 on redesign-sports, where release 2.1's check had it on the live line, and 672 for an afternoon on release-5): the redesign merged into the sports lane, the four things its merge noticed
  (a first week's place alone, athletes by surname on the strip and the reveal, the reveal's last button the app's yellow, one name a game).
- **676** done (2026-12-22, lane 6 part 64; numbered 653 on redesign-sports, where every stat's build had it on the live line, and 673 for an afternoon on release-5): someone behind live on their own clock is never told more than they've reached, on any
  read of their games. Release 2.2 had the half for picks games (`behindSeasons`, `waitsBefore`); release 5 keeps the lane's whole one (places.ts `momentsIn`, season-games.ts `behindMark`) everywhere 2.2 guarded.
- **820** done (2026-12-23, found on a friend's sheet): on a phone slow with its history, a sheet opened from another shut again, or went back to the first: the first one's own
  `history.back()` landed after the next was up, and took down with it a sheet that was only waiting for that to put its entry on. It stays now.
  And a row in that sheet opened its page with the couch's sheet up over it (its own way back was taken as the page was left): it's only shut now
  (src/new/ui/sheet-history.ts onPop and `shut`; tests/sheet-history.test.js, check-sheet-back.js, whose old parts are today's again).
- **690, 606, 691** done (2026-12-23, branch watch-along-build): the watch along's talk, all six slices (docs/PLAN-watch-along-talk.md). At All a thread's early part is counted whole
  and opened a read at a time; a comment's stars and tildes are taken out where it's drawn.
- **851** done (2026-12-23, branch `talk-round`, Talk's slice 3): what's said in a show's watch along is on the episode's page, at what it was about, and on Tonight's card.
- **852** done (2026-12-23, branch `talk-round`, Talk's slice 1): "N more messages wait further on" is gone from the watch along, and so is every other number of what waits (Chat's held row, a league's, Home's "sent 2 things", Watch from's lines).
- **822** done (2026-12-23, branch sports-one-line): the couch's own sheet is folded as a friend's is, by the same functions (couch/where.ts foldSports, and followedBy for whose teams):
  "What you play together", which was "Seasons together", has a line a show, then a line a league with the teams somebody there follows and what they play, by kind, the most played first.
  Home's read says each season's league. "since" under the couch's name is a show or isn't said, and the switcher's line under another couch names the league.
- **880** done (2026-12-24, branch `row-browses`): a thumb on Home's row of posters moves the row alone, by the browser's own scrolling: `slide.ts` and the hold that made the page style it twice over are gone (docs/PLAN-hub.md, "The row under a
  thumb"). Come to with Tab, the finished poster and Add are whole in the row too.
- **897, 898** done (2026-12-24, branch league-games, on the user's own phone at 12:43 AM): a league's Results went from Z to A by name, and every past week's opened at once ("15 more results"). One cause: a game that's over was asked for its next
  start alone, so it stood as one with no time (`src/new/sports/your-games.tsx`; now `src/lib/sports/matchup-order.ts` startOf). Newest first, and the newest game day alone open: on the user's games, Monday's one where it was fourteen. tests/sports-matchup-order.test.js.
- **902** done (2026-12-24, branch league-score-switch): a league's own Scores switch ("After I watch", "Straight away", on its season's options) was kept, and the phone never read it: somebody whose account shows scores was shown the league they'd
  set to wait, and one set to show was held. One rule now on the phone (`hide.ts` scoreWaits, through scores.tsx) and in the database (`sports/score-switch.ts`): the smallest switch that has the game in it, then the account's. A team's season and one
  game had the same fault, and a push, the bell, the talk and a week's table on another season of that league went by the account's alone. Nobody had set one (none on the December 22 copy). tests/score-switch.test.js, scripts/dev-test/check-score-switch.js.
- **949** done (2026-12-24, branch ways-1a): on Home, under Watch Episode 4, "Your results open after, then 1 move" was cut short at 390 beside I've seen it, for anybody behind with a move after it. It's "Results after, then 1 move", and still "Your results
  open after" where there's no move (`src/lib/hub/channels.ts` watchOne). The walk of a guest on a show (`ways-in-walk.js`) finds any line that's cut.
- **1003** done (2026-12-25, branch `one-room-1`; the main session's yes): while somebody watches as Just me, the admin's list of who's been here says "A game" or "An episode" and no more, and the page they chose it on goes with it (`src/lib/server/visits.ts`; check-just-me.js, the ninth).
- **970** done (2026-12-25, branch `quiet-small`): a planned watch along went off its show's Tonight while an episode was on air, once a season had no more to come, and for somebody behind on a show they only watch: it stood with what plans the next airing, which
  waits then. Its row stays (`src/new/show/tonight.tsx` NextEpisode); it can be any episode's, and it's the way in. scripts/dev-test/check-planned-night.js. The heart in Start a game said "Community and saved games", a page that's gone: it says where Saved is.
- **971** Start a game's Who's playing says "Bots", and the line under Start "2 computer players": one word for them (the user says bots). The page Community and saved games is still in `bold-sheet.tsx` (level `community`) with nothing that opens it: take it out. [XS]
- **972** A show's Tonight badge can be one short for up to a minute: Home's list is kept a minute, and a waiver week that some other read opened meanwhile is on it only at the next one. The games read says when it was the one that opened it (`settled`, use-show.ts), and nothing
  else does. Seen only in check-new-shell.js, where the first look at a new season opens the week. [XS]
- **130** done where teams are shared (2026-12-25, branch `levers`): somebody's out, pick someone new. The results end on the faces, a tap is saved there and then, and whoever forgets gets the best one free as their next episode starts; at each person's own episode,
  so a season that finished before they began asks them too. No weeks, claims, order or free agency in those games. Replacements lists who came in for whom, with Pick for a friend and Undo. scripts/dev-test/check-replace.js, tests/as-you-go.test.js, tests/pick-view.test.js.
- **990** done (2026-12-25, branch `levers`): a lineup that's always full could still go into an episode with a gap in a game played live. The new episode kept a copy of last week's lineup as it was made, less whoever had gone, and that read as one they'd set. It's
  carried as it's read now, so the bench, or whoever came in, has the place (`ActiveRosterLogic.carryForwardLineups`). An episode made before this keeps the copy it has.
- **864, 387, 91** done, and **862** for a show (2026-12-25, branch `levers-3`): a show's game has no waivers of any kind, so nobody behind is told when one closes, nobody waits for everyone, and no page of a
  show says waiver, claim, window or add/drop. An old link goes to the game with the faces up (docs/design-round/replacements-build.md, slice 6). The same branch: the hourly job looks at a game with nothing but the merge's refill, two quick taps on a face are one pick,
  somebody to replace is on the Games tab however many own-pace games there are, and Find a setting opens again.
- **997** Somebody new, picked with no signal: the sheet says it didn't save, and it's yours to tap again. A lineup and a week's picks are kept on the phone and sent when there's a signal since release 5.22 (src/new/outbox.ts `keepPick`, late-pick.ts); this could go the same way (`data.ts` replace, `/api/leagues/:id/replace`). Little is lost meanwhile: played live, it's still yours to change until you've watched the episode or its results are in, and at your own pace until you start watching. [S · replacements]
- **996** A release after the replacements go live, take out `leftOpen` (server/season-waivers.ts): the empty half of a week that an app left open since before still reads. [XS · replacements]
- **995** Every read of a sport's league with a week of waivers open takes its lock and writes it back, for nothing: a sport's results are stamped, not kept, so on the state as it's read the week looks opened by results that were taken back (`WaiverLogic.due` says 'cancel': league-read.ts dueStamped), and under the lock, stamped, it isn't. Ask it on the stamped state where the game's scored by stats. Seen on the explorer's `nfl-waivers-open`, 0.4 to 1.9 s a read there; older than the replacements. And on its How waivers work here the "Add/drop" label runs into the first box. [S · sports · speed]
- **994** Picking somebody new earns no couch points, nor does setting a lineup or making a pick: "Each move you set" counts answers, a blind draft's picks and a sport's waiver claims (couch-points.ts), since the rest are in a game's own state and it would be read whole for each. [S · couch]
- **993** Checks that stop at the same places with and without the picks as you go, run side by side on release 5.21 (b750a20d4) and on `levers`, 2026-12-25, so they're behind the app and not a fault of either: check-own-pace.js (the local season it takes has three episodes' results), check-own-pace-live, -lock-in and -start, check-shared-seats.js (8), check-new-backstage-ii.js,
  check-games-insight.js, check-new-reveal.js (2), check-moves-run.js (no strip on its world's Tonight), check-reveal-asks.js (4). Some are the old Home's, and may be mended with it. And on release 5.22 (5cb22d7f4), beside `levers-3` joined with it: check-double-taps.js (reveal, lineup, lockin, few) and check-new-show.js (6, the same on 5.21); check-tonight-homes.js and
  check-new-notify.js want a world and keys this PC's local databases haven't got. [M · checks]
- **992** The explorer's random walk (`node scripts/gameplay-bench.js campaign`) hadn't been run since mid-November and is behind the app: of 80 cases (seed 252) its checks `once-moment` and `share-overpaid` fail on questions (4), `waivers-by-hand` on a window turned off once it's
  run (1), and two shapes it deals aren't ones the engine plays now. The same on release 5.21, so none of it is news about a game; `as-you-go-honored`, new with the picks, has failed nothing. Bring them up to the app, then run it whole. [S · explorer]
- **991** Two people on one shared team aren't told which of them picked somebody new: it's kept (`seat_moves`, kind `replace`), and nothing shows it, as with a lineup. [XS · needs a place to say it]
- **1030** Two on one couch who chose the same color: in a game the second is drawn in another one, face and line both, so two lines never read as one, while Home has them as they chose. Their own color everywhere, or the game's? [XS · the user's call]
- **1031** Faces: `check-new-settings.js`'s names part expects names in lower case and an older list of rows in Settings; it's older than both. `faces-grid.js all` after any change to a part. [XS · checks]
- **1070** Public lobbies hold about 545 people a day by what's set aside for each (docs/PLAN-guests.md, "What it takes of the free day"). Two things would raise it: finding out whether Cloudflare's free day counts twenty messages as one (its own graph after the first evening says), and a lobby that only talk has changed writing itself down every fifteen seconds instead of three. [S · after the first evening]
- **1071** A lobby's night can't be kept: `kept_nights` takes four letters, and a lobby has fourteen of its own. A migration and `ROOM` in server/nights.ts, and whether ninety strangers' names belong in somebody's list. [S · the user's call]
- **1072** done (2026-12-26, branch `clean-words`): the filter reads the newer disguises and OpenAI's check reads what a line means (docs/PLAN-guests.md, "Talk, and trouble"). What's left by: a slur in pig latin or with a letter hit wrong in a short one, and languages it hasn't got.
- **1073** What Reddit says of a play has only been tried in a lobby with made-up comments: `REDDIT_CLIENT_ID` in `.env.local`, then `try-rooms.js --lobbies --reddit` on a live game. In a crowd it's hardly seen: with eight lines from people only a score still gets one, and by then the score has gone up off the screen. [S · a game night]
- **1074** A tap aimed at an answer as a question slides in can land on a line of the talk behind it, and open whoever said it. Nothing's lost, and it's a tap to shut; a third of a second in which the talk takes no tap would end it. [XS]
- **1075** At a touchdown with ninety talking, the score's own line is pushed off the talk within twelve seconds. The field and the score still say it. It could stay at the top of the talk till the next snap. [S · design]
- **1076** The numbers at /play are made with a release, for each team's next game, so a week's games have none till there's a release after the week before's. A job of its own every Tuesday would end that. [S]
- **1077** Not seen in a lobby yet: a whole real game on the real Cloudflare with strangers in it (two phones met and talked in one there, December 26), and the last page an hour after the final as it closes. [XS · the first evening]
- **1078** Reddit's comments in the couch's own watch along aren't read for slurs, as a lobby's are (`lobby-reddit.ts` asks `textOf`). They're Reddit's to moderate and nobody's typed them here; 1,500 at once is half a second of the live server. [XS]
- **1081** "Harry Potter 1": a show with only one season says its number wherever its season's named (`season-name.js` seasonTail knows the number and not how many there are). It wants a word from the server on every read
  that carries a season, and the SQL twin. [S · names]
- **1082** A character's picture from Fandom is 200 px wide in the app (another site's page is given no more), which is soft on a card's head at 412. Our own copy at 600 would mend it: fetched with no referer it comes at any
  width. Where it's kept, and what taking one down means, first. [S · pictures]
- **1086** Take a sip, a drinking game for any show or sport (the user, December 26: "perfect for all shows"): everybody's dealt one thing the show always does, whoever sees it taps it, nobody wins. Drawn on Survivor, Below Deck, Scrubs and an NFL game
  ([scripted-games-shape.md](design-round/scripted-games-shape.md), "Take a sip"). It needs no engine and no AI. **Live since 5.25 (December 26)** on the couch's watch alongs, for shows
  and sports, and as an episode's or a game's own game in Start a game. **Left:** a party's and a public room's (the table and the taps kept in the room, held back by how far behind each TV is; no cards of anybody's own in a public one), and the host's name on
  their card, out of the listing's credits as a show's added. [S · next to it]
- **1089** Award shows as a kind of show of their own (the user, December 26: "We should have a separate category of show for this"): the Oscars, the Emmys, the Grammys, the Golden Globes. Today they share a kind with talk and variety shows
  (`rulebook-schema.js`), and nothing fits. One night a year; what there is to follow is categories and their nominees (a film, a person, a song), known weeks ahead, never a cast; winners arrive one at a time and are certain within the minute.
  So: setup reads the nominees, a ballot everybody fills in before it starts (locked a category at a time as each is read out), points as winners land, upsets worth more, a watch along with what's next, and the season's other shows on one table.
  Shape it before building. [L · the user's ask]
- **1087** What a story keeps of its people ([PLAN-story-games.md](PLAN-story-games.md), "What a story keeps"; the user, December 26). **Part A is built (December 26):** our AI keeps only what every recap says (who's gone, who got together, who
  broke up), for every scripted show by itself; Characters, a character's card, an episode's page, Tonight and the watch along have words where they had numbers. **Part B is built on the branch and waits
  on the user's look:** up to three things counted by whoever watches (blank till somebody taps, the middle of what people counted; migration 0535). It's one thing with Every time (1085). [XS · the user's yes]
- **1091** A release nobody notices: the new one started beside the old, warmed by its own first looks, then swapped in (Caddy's address changed, the old one stopped once it's empty). Today it's a restart: whoever opens the app in that second waits (18 seconds on December 26, 4:10 PM, the user), so
  every release waits for a quiet spell first. Room for two at once is tight (1 GB; each about 290 MB), and whatever runs on a clock would run twice for a minute. Offered to the user December 26, 4:20 PM; not answered yet. [M · hosting]
- **1097** done (2026-12-26, branch `air-hour`): an episode whose listing gives a day and no hour is kept as that (`season_episodes.no_hour` and `listed_day`, migration 0538) and is out at 9 PM Eastern that day, where it was 7 in the morning. Our bot's asked once
  what time the next one comes out and whether the rest are the same (`src/lib/server/air-hour-ask.ts`; only an answer with a page), and that goes on every episode to come. Till then the day is said and no hour; from its midnight somebody who's found it out can say so and
  it's out for them (`said-out.ts`), what's said about it is kept from whoever hasn't seen it, and a live game's moves are shut, as they were (the user's, December 25). `src/lib/game/day-only.js` says it in one place; `scripts/dev-test/check-air-hour.js` walks a day of it.
  **Left:** on a competition nobody can put its results in before it's out by the clock, though they can watch along and score it; Home's card says "today" and has no "I've seen it" of its own. [S · next to it]
- **1098** Subtitles as a source (the user, December 26: "Could we get subtitles from something like opensubtitles for free?"; tested the same night). Harry Potter's two episodes had English ones within five hours of coming out, and the version for people who are hard of hearing
  writes down sounds (rain, a door slammed, crying) and often who's talking: words counted exactly, small questions settled by a program, and the second things happen. Copied off the shows by fans, so counts and times only, never the text, and nothing that's charged for. Reality shows are
  thin so far. **The test, 613 episodes of Survivor 1 to 47 (12 seasons held back):** a program alone has who went home in 93% of them (97% with nicknames added after), who got votes in 84%, exact counts in about a third (the host stops once it's decided), immunity 84%; the kind for
  people who are hard of hearing did no better there. Read whole by an AI, six episodes: 174 of 179 right. An hour's episode reads its votes from minute 40.5 (39.9 to 41.1, eight in ten), 94% in: a watch along can know that with no subtitles at all. Eight words in a row place somebody in an episode
  99.7% of the time. **They're there** for Survivor 51 (most the day after), Harry Potter (hours); hardly for The Traitors, not found for The Challenge 42 or Below Deck 13. So: not for results, which are sooner and fuller already. For guesses nobody else could settle ("How many times will somebody
  say blindside?", its choices set by seasons gone by) and a story's small ones (rain, a door slammed, crying: a note proves a yes, a missing one never a no). SubDL and OpenSubtitles want an account and a key, which are the user's to make; their terms are to be read first. Offered December 26. [M · the user's word]
- **1105** As you tap an answer in a room, "To answer" over the points falls from about 0:57 to the 0:03 you have to change it, which reads as a minute gone. Other words for those seconds ("Change it 0:03"). Found while recording the landing pages, December 27. [XS]
- **1100** A notification for each new call in a live game (the user, December 27: "I want the in game predictions to send me a notification when one is created"; tabled the same hour: "let's table that for now"). The phone makes the calls itself, so nothing knows there's one while it's locked: our server would have to follow the game and send it, waiting for a TV that's behind, only to who's in, with a switch. The minute to answer, a call the game spoils and the count to the next go ahead without it (branch `calls-minute`). [M · the user's word]
- **1101** done (2026-12-27, 5.50): Google sign-in's on. **Left:** once on a real Android phone, by the user; and Better Auth stays at 1.7.5, or `requireLocalEmailVerified` is looked at again (its next minor version drops it).
- **1102** done (2026-12-27): the domain's DMARC record is in (`p=none`), and hello@gameyourshow.com goes on to the user's own inbox (Cloudflare's Email Routing). Not tried yet with a letter from outside.
- **1103** done (2026-12-27, branch `loose-ends`): `useRoomPeople` reads the kept chat without a query of its own, so "No queryFn" is gone from the log.
- **1104** done (2026-12-27, branch `loose-ends`; `src/new/too-old.ts`): Home's and the league's live rows, back after a while, say "Catching up" and ask at once. **Left:** the matchup page and the week's picks rows (`slate.tsx`) take their clock from the week's read and can still show an old one as now; and any page opened fresh with no signal. [S · next to it]
- **1106** The code is public on GitHub (since October 24, when a private one's free minutes ran out), and says every service we use, how the bot works and this list. Private again is one switch and nothing reads it from there. The hourly job is billed two minutes a run: about 1,450 a month of the free 2,000. Better: the job on our own server, and no minutes at all. GitHub counts no views of it in two weeks. [S · the user's word]
- **1107** **Reddit is closing its free access** (found December 27, 2026, while checking the first minute's comments). Six articles agree, and Reddit's own pages wouldn't open to a program, so it isn't confirmed with Reddit: no new apps since October 31, 2026; from **January 12, 2027** apps that haven't registered or answered Reddit start losing access; the rest ends in **March 2027**; stored comments are to be deleted when it does. (Breakreach, "Reddit API in 2026", read October 6; Indiana Daily Student, December 2; AyeWatch, November 21; FetchLayer, November 18; Reduck, November 30; The Inference, December 21.)
  - **First, the user's, before January 12:** register our app at developers.reddit.com/app-registration, signed in to the Reddit account it was made with, and look for a message from Reddit.
  - **Then the crowd shouldn't hang on one company.** Bluesky's search is open to a program with no account (100 posts an ask). Counted the same night: Survivor 51's finale, 100 or more in every ten minutes for two and three quarter hours; an ordinary Survivor, about 5 a minute from 183 people; a Below Deck, 10 in 80 minutes; Jaguars at Cowboys by one word, about 4 a minute. And our own: what everybody here says and taps at its minute, kept (with a yes, or nameless) for whoever watches later.
  - **December 28: Reddit's own pages say so,** opened by the user: "Starting January 12, 2027, we'll begin removing API access for apps and users that haven't registered or engaged with the Reddit Developer Platform Team. Remaining public API access will end in March 2027." Registering takes a bot's own account and refuses the owner's; ours has none (an installed app, app-only). The policy (updated December 17) wants approval before any access, and forbids several accounts for one use, so none was made to get past the form. A message to that team (r/Devvit) was written for the user to send.
  - The front page's first minute (branch `first-minute`) isn't to depend on Reddit. When access ends: `REDDIT_CLIENT_ID` off, 0461's kept threads emptied, About and /privacy's words with it, and the comments saved on this PC for tests deleted. [M · the user's word]
- **1109** **Lobbies: a video game's lobby list for shows and sports** (the user, December 28, 2026). [PLAN-lobbies.md](PLAN-lobbies.md) has their words, the page, which games, who's in a lobby, how you did, the one email, and what comes by December 31 and what the week after. It takes in 1025 (a room to play against at your own pace) and football from kickoff when nothing's on. **Live since 5.60, December 28;** what's left is the plan's second column. [L · next week]
- **1110** **Left over from the lobbies' first day** (December 28, 2026). [S each]
  - The phones pictured further down the front page and on /play still have the old team squares: `scripts/front/screens.js`, then the pictures made again.
  - Friends' own football rooms aren't in "playing now": the rooms' Worker would have to say how many are in them.
  - "Got a code?" on the front page doesn't take a couch's own watch-along code (those start with an A, E, U or Y).
  - A private lobby on an older season can't be started from the front page.
  - A line about Reddit's comments coming at their moment didn't show in one walk of a lobby; why isn't known.
  - One poster's title is cut at its foot (Survivor), and "Who wins" fades over the second team on its tile.
  - At 320 wide, the yellow move on Games is below the first screen.
  - The dots are worked out in two places (`dotsOf` in `src/lib/lobbies.ts`, and `src/new/lobbies/dots.ts`): keep one.
- **1108** **The first visitor after a release waits five seconds for the app's own files** (seen December 28, 2026, 10:08 AM, 50 seconds after 5.56: two dozen scripts and fonts asked for at once took 4.4 to 5.1 s each; a moment later 0.03 s). The server's one small processor reads and squeezes each for the first time. Squeeze them as they're built and have Caddy hand them out from the release's folder (`precompressed`), or ask for each once before the switch, as the cards are (`ahead`). [S · speed]
- **1099** Survivor 9, Episode 5 in our library: who sat out the immunity challenge looks wrong (the host says who it was, found by the subtitles test, December 26). To be looked at with the next change to that season's file. [XS · library]
- **1092** ~~Reddit's comments in a room on a game: none for a private party.~~ Built 2026-12-26 on `private-reddit` (PLAN-guests.md, "Reddit in a private room"); the rooms go up before the release.
- **1094** ~~The show's calls can ask about something that hasn't come up yet on this season.~~ Built 2026-12-27 on `no-peeking`: only what's come up by then or is part of every episode, and each episode's is written down as it's asked (migration 0539). [PLAN-story-games.md](PLAN-story-games.md), "What the other guesses go by", A.
  Noticed, not changed: a game played on a card ("A new card each week") draws its lines from the moments whoever made it ticked, and an AI may rank them the day before; a line could be one that hasn't come up. [S · spoilers]
- **1095** ~~Somebody who only comes in partway through a season is in its list from the start, and so is a team that isn't there yet.~~ Built 2026-12-27 on `no-peeking`: nobody short of the episode they come in at is shown them, anywhere. The same page, "Somebody who only comes in later". Left: somebody our research says is new who isn't in the
  season's list still waits for a person to add them.
- **1096** ~~A season's own bingo squares, trivia written once a season's over, and made-for games are written by an ask that names the season and may search.~~ Built 2026-12-27 on `no-peeking`: it's told our own record as far as the episode before, every name changed, and not which season it is. The same page, C. Nobody has asked an AI one of these yet: worth
  a look at the first few of each. [S · spoilers]
- **1093** "What happens next?" on every show (it was "Will we see it?"; the name is the user's to say): five questions an episode whose being asked tells you nothing. Everybody it could be is a choice, and which five come round goes by the show's rules and the episode's number, except where the last episode left a few people hanging. No AI writes them. (The user, December 26: "It makes us suspicious of questions being a red herring or a spoiler.") Built on `predictions`, waiting on the user's look; migration 0536. [PLAN-story-games.md](PLAN-story-games.md), "On every show". Our recap question asks for a cliffhanger's few in its last sentence; a person's own ChatGPT isn't asked yet. [L · games]
  decision has no influence on episodes later than 3"). **Built on the branch `predictions`, waiting on the user's look:** [PLAN-story-games.md](PLAN-story-games.md), "On every show". Still to come: the two suggestions after an episode
  (something to count next time, a guess for the season), drawn only. [M · the user's look]
- **1090** A trivia round's night is counted as one question ("1 of 1 right" of three) on the Episodes tab (`answer-points.ts` sheetNights), where the reveal and the bell have it a question at a time. An episode's yes or no's are counted
  one by one there since 5.26; the same few lines would do for trivia. [XS · words]
- **1085** Games for a scripted show: six small parts on one table. **"Will we see it?" is live since 5.26 (December 26)**: its answers got all at once, then one at a time or by the couch, and the book with its label ([PLAN-story-games.md](PLAN-story-games.md)).
  **To come, a release each:** Every time (with 1087), I think…, The awards, Season calls, Theories ([scripted-games-shape.md](design-round/scripted-games-shape.md)). [L · in this order]
- **1084** Three phones registered for notifications under an older key are refused each time (403 from the push service, since December 23 at least), and are kept and tried again for ever. Take a 403 as gone, as 404 and 410 are, and have the app register again as it next opens. [S · notifications]
- **1083** A scripted show Fandom has under another name (The Pitt, The Bear, The Last of Us) keeps its actors' headshots. Our bot could be asked for the page's address alone, once. [S · pictures]
- **1080** `tests/ui-atlas.test.js` takes a port between 47,500 and 48,000 by chance, and this PC keeps some of those for itself (EACCES): once in a while it fails for that alone and passes again. `scripts/dev-test/listen.js` is the way round it. [XS · checks]
- **1079** The other ways to a page of Castaways' (a leader on Tonight, a moment's sheet, Home's numbers) still leave what's open, and Back from there fetches it again: on a phone with a weak signal nothing's seen to happen for seconds. A bar's Back that says it's been tapped would do for all of them. [S]
