# Backlog

Everything open, in groups about a session each; the big work is in [PLANS.md](PLANS.md), what's live and in hand in [HANDOFF.md](HANDOFF.md).
- **Order:** the list for Thursday (the newest, in the user's words), then Dated, Now, Next, Waiting on you, Tracked in a plan, Ideas, Found December 24 to 28, Decided against.
- **A number not here is finished:** [archive/BACKLOG-done-2026-12-31.md](archive/BACKLOG-done-2026-12-31.md) has it word for word, and in its second half the build logs of half-done items (here only what's left of those). What closed before November 19 is in [archive/BACKLOG-2026-11-19.md](archive/BACKLOG-2026-11-19.md).
- **Numbers never change and are never used twice.** The next free one is the one after the highest in this file (1188 to 1192 went on December 31 to five items that shared a number with another, so it's 1193); take it there. When an item's done, move it whole to the archive.
- Each says its size, [XS] to [L], and whose it is. An item from before December 23 may describe a screen that's been redrawn since: look first.

## For Thursday, December 31, 2026

What the user sends from December 28 on, in their words, written down and not looked into ("it'll just be backlogged to be looked at Thursday and on Thursday we will prioritize it or bulk fix it"). The day starts with the first two.

- **1111** _Done December 31._ **How each day went, by the logs.** December 28 to 31: no failed requests (5xx) and no app errors; about 80 loads took 3 to 7 seconds, mostly a page's first read and a sport's week; six pushes failed on December 28 about 5:33 PM Eastern, two minutes after a release. Below Deck's first night of polls hasn't had its test: nobody had its watch along open from 7:30 to 11:30 PM that night. **Left:** look again the first night somebody has. The front page was opened 45 times and the list of lobbies asked for 54 times (23, 26, 5 and none, a day), some of them ours; who then sat down in one isn't in these logs, since rooms run on Cloudflare. (The server's logs are in UTC: Eastern is five hours earlier.)
- **1112** _Done December 31: on since 5:38 PM, from the next football night._ **Keep football nights with no names.** The user's yes was from December 28. How a night was played is kept as its room closes, with nothing of who; no night before it is. [S]
- **1113** _Live in 5.78: Salary cap is in Start a game, the one way: three people for $100, change one each episode. "Buy and sell" and "On a budget" left Start a game with it; games already going keep theirs._ **Salary cap is still confusing.** "Salary cap is still confusing for me, maybe we havent flesched out the best UI for this." Seen in the picture: nothing on the first screen says what anybody costs, or what's left to spend. [M · design · game page] (Pictures, on this PC only: 1113-1.jpg.)
  **After the drawing, December 31, the user:** "So salary cap is just one draft or do you redraft? Idk I just am confused if it's an episode 2 draft then you just ride it out?" and "Honestly I just personally don't know how it works and I want to make sure it plays well, wether that's you have to drop and add people constantly. I just honestly don't know how it plays yet so that's both on me and the explanation and intuitive-ness of the games ui".
  **Played through by program, all 51 seasons of Survivor, three people who follow it well, so so, and hardly** (scripts on this PC, ~/.gys/notes/scoring-sim/cap-play.js): as the app does today (four bought once, two play), by the finale a quarter of teams have nobody left and about half have one. A new team every episode: never short, but whoever follows it closest wins 88 in 100 and the finale changes who won 4 times in 100. Keeping the team and buying when somebody goes home: 51, 29 and 20 in 100, and the finale changes it 18 times. One counting double: 63, 25, 12. One swap an episode, which the drawing had: 84, 13, 3, so it comes out.
  **What somebody's done so far hardly says how they'll do next** on Survivor and The Challenge (the dearest fifth make 3.5 a night to the cheapest's 3.0); it does where form carries: dancing, cooking, baking, and sports.
  **Being made:** a page to play it on, both ways (branch `cap-play`). Nothing is built in the app till the user has played it.
- **1114** _Live in 5.68 and 5.71: straight bars, everywhere they're drawn, the front pages too._ **The slanted little bar charts.** "I don't like the italicized bar chart." On each person's row (Last 5 episodes) and on Your season. [S · everywhere they're drawn] (Pictures, on this PC only: 1114-1.jpg, 1114-2.jpg.)
- **1115** **The page before you start watching doesn't fit on one screen.** "The screen where I'm about to start watching doesn't show everything on one page. The user might miss what's below the fold." What's cut off: "Watching a live recording with ads?" and how long it is, under three games. [M · design · start watching] (Pictures, on this PC only: 1115-1.jpg.)
- **1116** _Live in 5.71: it leads back to the page before you start watching._ **Change, from the page before you start watching, should lead back there.** "If I'm going into the 'change' of each game, I'm offered the box titled '5 to watch', contextually we should know I'm coming from certain pages and instead offer to go back to X or something else." [S · game page] (Pictures, on this PC only: 1116-1.jpg, 1116-2.jpg.)
- **1117** _Live in 5.74: in a head to head league somebody's sheet is their games, a line each with both scores, then who's scored for them. The W, L and T boxes are gone._ **The season table on a team's sheet: what are W, L and T?** "The season chart is a bit confusing in the third screenshot. It's not head to head, so is that top line just saying if I had the best or tied with the best score that week? See, confusing." To check first: the same picture says "vs Ivy" and 1-3-3, so this league looks to be head to head and the page never made that plain. [M · design · Fantasy league] (Pictures, on this PC only: 1117-1.jpg.)
- **1118** _Live in 5.71: the foot of a game's page is plainly an invitation to that game._ **The invite at the foot of a game.** "The bottom invite section is confusing. 'Send to someone' am I inviting someone? What am I sending. If this is in fact an invite to game it should open a bit where we can share a QR, or send via phones share or copy the invite link." It is the game's invite. [S · game page] (Pictures, on this PC only: 1118-1.jpg.)
- **1119** _Live in 5.70: "It was 67 min on TV", and the ads aren't counted in against your answer._ **How long is it?: the line under it reads as nonsense.** "I have a video file of this episode so I can accurately get the full length of the show. I modified it. But I have a little helper text saying 'it has the ads' huh?" Typed 1:07:37 with "no ads at all" chosen; it says "As long as on TV (67 min): it has the ads". To check too: whether it then counts the ads in against their answer. [S · start watching] (Pictures, on this PC only: 1119-1.jpg.)
- **1120** _Live in 5.70: one time box everywhere, its colons go in by themselves._ **Use the time box that adds its own colons everywhere a time's typed.** "I like how this time entry works, the : symbol is automatically added, make sure that's used wherever time like that needs to be entered." [S · everywhere] (Pictures, on this PC only: 1120-1.jpg.)
- **1121** _Live in 5.68 and 5.71: the bar takes its colors from the same place as the tiles, and a show's name is never cut off or covered by Live._ **The Rejoin bar on Games has different team colours.** "Why is the color different on the top bar?" The Giants are navy on Rejoin, and red on the Play live tile and Week 16 Picks right under it. Likely, not checked: the bar picks its own colours rather than going through the shared part that changes a team to its second colour when two look alike (navy beside the Lions' blue). Also in the picture: the Live tag covers the end of Below Deck's name, whose top is cut off. [S · Games] (Pictures, on this PC only: 1121-1.jpg.)
- **1122** _Live in 5.72: every play paints its word on the grass, runs and catches too._ **INCOMPLETE written on the field.** "Even tho we have graphics of an incomplete pass, I want to see what it would look like to have a 'INCOMPLETE' written on the field. It'd be in the background so the X the pass line would be in front." A drawing for them to look at first, on the real field at phone width, with the ball, line, X and yard numbers in front. Worth drawing beside it: the same for other plays (SACK, FIRST DOWN), and whether the word above the field then goes, so it isn't said twice. [S · drawing first · football field] (Pictures, on this PC only: 1122-1.jpg.)
- **1123** _Live in 5.72: each logo, and each comment's mark, is on the color its team wears tonight. The couch's own logos lost their old squares January 1, 8:39 AM, on the user's yes: 54 for 32 teams, put in with nothing behind them; the 32 with squares are kept, and .session-loop/couch-logos.ps1 -Undo puts them back._ **Which team's subreddit a comment is from.** "I wonder if having the team color behind the logo would help identify the reddit subreddit origin." In the picture the Reddit marks already carry a team's colour, blue for the Lions and red for the Giants, but the Giants' logo in the score sits on navy, so nothing at the top says red is the Giants. Taken to mean: put the colour each team has tonight behind its logo in the score (red behind NY), so it matches its comments, its end zone and its letters. Goes with 1121. [S · football room] (Pictures, on this PC only: 1123-1.jpg.)
- **1124** _Live in 5.72: the down is by the clock, in the color of the team with the ball._ **The down is hard to find.** "I am always searching for what down it is. It's not in a natural location I feel, maybe let's [try] some others and see how it feels." Today it's on its own line between the points bar and the field, on the left. Drawings to look at first, each on the real screen at phone width: beside the clock in the score, as TV does it; on the field, on the flag that says who has the ball; large over the field. Draw it together with 1122, since both change the line above the field. [S · drawing first · football room] (Pictures, on this PC only: 1124-1.jpg, 1124-2.jpg.)
- **1125** _Live in 5.74 in football's watch along: chips add up, a tap takes one back, and it's yours to change till its own time runs out. The app's other bets are drawn with the reveal (1154), waiting for the user's yes._ **Betting in the watch along: no undo, and chips don't add up.** "When betting in the watch along there's no undo. And more importantly there no way to put down two 20 chips to make 40. The window should close when it's set to." Taken to mean: each tap on a chip adds to the bet (20 and 20 make 40), a tap takes one back, and the question stays open and changeable until its own time runs out, not shut by the first chip. The adding up comes first. Seen in tonight's Giants at Lions public lobby, most likely; shows' bets to be checked for the same. [M · first of the football ones]
- **1126** _Live in 5.74 and 5.76: a question at every ad break, chips that add up, and in rooms anybody can ask one. Left: asking in a couch's watch along (1212's piece 3)._ **More predictions in a football watch along, and questions from the people in it.** "I feel like the predictions can be more frequent in the sport watch along. At least for football. We can even implement a audience question, figure out a fair queue." About twelve a game was the earlier choice; 796 (the long quiet stretches) is the same complaint, so take them together.
  A start on the queue, for them to judge: one question waiting per person; whoever's gone longest without one asked goes next; it fills the quiet stretches and never pushes out one of ours. A person picks from questions the play-by-play can settle, rather than typing, so nothing has to be judged by hand, and nobody can write something nasty in a public lobby. [M more often, L audience questions · design · football room]
- **1127** _Live in 5.71: only what a great many people watch, or the week's most watched, and award shows. A thin night says so and isn't filled._ **Tonight on Home still shows things nobody would play.** "I still think this section is too... irrelevant. I want shows that can naturally fit our game engine more: competitions, popular reality, award shows, very trending shows. Right now when I look at it, I feel it's not any value to me." The second time of asking (first on December 26), so the rule let these through: Make Some Noise and Maine Cabin Masters, beside Below Deck, of 8 tonight. Ideas, not decided: a show has to be popular enough, or of the kinds they named; a thin night shows two, or the week's best with their day, rather than filling up. Not a line about games on each: "They don't need to have anything to do with games, because someone could be using the app as a glorified tv tracker with friends and occasionally play games." So the kinds they named are a guide to what's worth watching and talking about, and a show needn't make a good game to be there. Also in the picture: the STARTS tag covers half of Maine Cabin Masters' name (the same as 1121's Live tag). [M · design · Home] (Pictures, on this PC only: 1127-1.jpg.)
- **1128** _Live in 5.70: it asks for the time on your TV first and says starting locks your picks; nothing starts or locks till "Start at 23:10", and a start by mistake can be taken back for as long as nothing about the episode has shown._ **"I'm part way through" starts at once and locks your picks.** "When starting the traitors watch along, I selected partially watched through (or whatever the subtle button was). It automatically started me in without me confirming my time in the game, or confirming this is what I meant at all. I could've misclicked and it locked my picks." Taken to mean: the tap should ask where they are first (the time box from 1120), say that starting locks the picks, and lock nothing till they confirm. To check too: whether there's any way back from a start by mistake, from this button or the other two. [M · near the top: a slip can't be taken back · start watching] (Pictures, on this PC only: 1128-1.jpg.)
- **1129** _Settled by 1219: Bingo stays in the watch along only, tonight's card, no season table._ **Bingo needs thinking through again.** "Bingo needs to be better thought out." Nothing more said yet: what bothers them about it is the first thing to ask. [M · design]
- **1130** _Live in 5.78: one page, six things under "Take a sip" and a rare one under "Finish it", in letters to read from the couch. No cards, names or counts._ **Take a sip has strayed from a plain list.** "Sips is a drinking game, but it strays from the ultra casual 'here's a list of things, drink when it occurs if you remember'." Taken to mean: one list for the episode, readable at a glance and left open on the table; nothing to tap, nothing scored, nobody kept count of. [M · design]
- **1131** **Your clock needs a new design, with Pause and Finish easy to find.** "This needs a refresh design. Also a more prominent pause watching (continue later) or a incompletes the episode/game. The latter needing a confirm press and hold." The last taken to mean "I've completed the episode (or game)": Finish, by pressing and holding, in place of the small "End the episode" at the foot. Pause says you can carry on later. For sports as well as shows. In the picture too: 1119's line about the ads again; the time's typed here as well (1120); and two sentences explaining the box, which a clearer one wouldn't need. [M · design · watch along] (Pictures, on this PC only: 1131-1.jpg.)
- **1132** _Live in 5.71: the quick lineup you tap is the one that lights._ **Same as Ep 8 can't be chosen in Your moves.** "I can't select same as episode 8." Likely, not checked: the three starting are the same three as in Episode 8 (1115's picture), so Best lately and Same as Ep 8 are one lineup and only the first gets the tick, which looks like a dead button. The one tapped should be the one that lights. [S · Your moves] (Pictures, on this PC only: 1132-1.jpg.)
- **1133** _Live in 5.71: Next while another game still needs a pick, with Save and close beside it; then Save._ **Save in Your moves closes it with games still to pick.** "The Save button doesn't read as a 'Save and Close' so even tho I wanted to continue with picks I accidentally closed that panel. Maybe a Next and Save and Close." Taken to mean: the yellow is Next while another game still needs a pick, with Save and close beside it; on the last one it's Save and close. Also in the picture: the chosen game's tab is a white block, which isn't our look any more.
  The other way of picking, a game at a time from the show's page ("1 of 4, Next: Confidence picks"), does save and go on: "this process of picking does save and go to the next. So the consistency is off." So: one way of picking for both, this one the model, and its button says Next too, since Save is what it says today. Its chosen face is ringed in green, which is only to mean right. [M · Your moves and the picks from Tonight] (Pictures, on this PC only: 1133-1.jpg, 1133-2.jpg.)
- **1134** _Live in 5.62: it was a count that left out ways of going home; every show's put right._ **The Traitors Australia 3: "Banished as a Traitor" says 0 in 8 episodes, and it's wrong.** "Uhhh there definitely was a traitor banished recently." On Episode 9's prediction sheet. Not looked into. To find out: whether the moment was never written down for the episode, or was and isn't counted here; then whether past answers to "Does a Traitor get banished?" and anybody's points went by the wrong record in their real league, and whether other seasons of The Traitors have the same hole. Put right with no notification; points that would move are told to the user first. No spoilers past Episode 8. [M · near the top: wrong facts, maybe wrong points · data] (Pictures, on this PC only: 1134-1.jpg.)
- **1135** _Live in 5.77: one question at a time, tap a face and the chips go on it, one number for what you have, and nothing to place._ **The Betting pool's bets, less clunky.** "The betting uiux here is fine but maybe a little clunky. Let's explore if we can improve." Drawings to look at, not a fix. What looks clunky in the picture: two counts at once (4 of 4 games, 2 of 3 bets); two kinds of money, with a sentence to explain them; how much is asked before who, and the faces start below the middle. To try: tap a face, then chips onto it that add up, the same way as the watch along's bets (1125), so there's one way of betting everywhere. Also: the faces aren't in order of name here, as they are everywhere else. [M · drawing first · Betting pool] (Pictures, on this PC only: 1135-1.jpg.)
- **1136** **The couch's watch along and the public one should share a bottom row.** "The public watch along has a nice bottom row, sure we have more capabilities here but I miss the fluid reddit controls we had. Let's work on making the ui consistent and equally as useful." The public one (second picture) is Say something and one Reddit button beside it. The couch's (first) has Score it, Say something and games at the foot, with Reddit a small "best ones" menu further up. Taken to mean: the same row in both, with Reddit's button in it and working as it does in the public one; what only the couch has fits round that. Also in the picture: "next: Vote out" on The Traitors, where it's a banishment; and two explanations at once ("Nobody can see you", "What you say here stays yours") on an otherwise empty screen. [M · drawing first · watch along] (Pictures, on this PC only: 1136-1.jpg, 1136-2.jpg.)
- **1137** **The strip at the top of the watch along: what does tapping Games do?** "I'm confused how tapping this works. We need to make this upper control more intuitive." About "Games, 8 more". Between the two pictures the two games on the left changed (Fantasy league and Bingo, then Survival pool and Secret Traitors) and it still said 8 more, so it seems to swap in the next two; not checked. The strip mixes three things that look alike: your games, tonight's score, the cast. There's a games button at the foot as well, and "10 games" in the pulled-down view: three doors to one thing. To try: one row of your games you can plainly slide, or one door that opens the list. Draw it with 1136. [M · drawing first · watch along] (Pictures, on this PC only: 1137-1.jpg, 1137-2.jpg.)
- **1138** **Give somebody a moment straight from the cast, in the watch along.** "I like the cast ui, but I'm thinking it might be nice to open it, then tap and give them a moment." Taken to mean: open Cast in the watch along, tap a face, tap what they just did, and it's scored, the same as Score it but starting from the person. Keep the cast's look. To settle: the face's tap opens their page today, so that needs its own place on the same sheet; the likeliest moments first, by where the episode is; an undo. Draw it with 1136 and 1137. [M · watch along]
- **1139** _Murdered and banished are known since 5.62. Left: a name typed alone, and the order of Other moments._ **Score it: a name alone, and a murder, should both do something.** "I feel like both should've done something." Typing only a first name says "Nothing to score in that"; it should bring that person up with the likeliest moments to tap (the same card as 1138). Typing the name and "murdered" says "No game scores this", though the Betting pool asked "Who's murdered?" the same evening, the Survival pool goes by who stays, and it puts them out of every lineup. It should be known as the show's own moment, say which of your games it settles, and mark them as out. To check: whether The Traitors' own words (murdered, banished) are missing from what Score it knows, which could be 1134's cause too, and "next: Vote out" (1136). [M · near the top · watch along] 
  "Actually it's interesting I don't see murdered in the other moments." The first choices are Mission, Vote out and Other; the first thirteen under Other have no murder and no banishment either (there's more below, not seen). Look there first. The list's order is no help too: "Refused to become a Traitor" leads, and what happens every episode should. (Pictures, on this PC only: 1139-1.jpg to 1139-4.jpg.)
- **1140** _The ask is live in 5.62; no show has been asked it again yet._ **A show's research should say what happens every episode.** "Research should note what could happen every episode because how are we supposed to know that otherwise." Every show, not only The Traitors: as its rulebook is looked up, each moment is marked as happening every episode, some episodes or once a season, in the show's own words (murdered, banished). Where we've episodes on record, what really happened checks the answer. It then orders Score it (1139) and the cast's moments (1138), names what's next (1136), and shows up a hole: an every-episode moment with nothing on record is a missing result, as in 1134. To check first: whether the rulebook already says some of this and Score it doesn't read it. Shows we already have would need asking again, with the user's word, since library research is stopped. Never says a thing is coming in a given episode. [M · data · do before 1138 and 1139] (Pictures, on this PC only: 1140-1.jpg.)
- **1141** **Paused should be plain to see, so nobody forgets to resume.** "When paused we can make it more obvious and have a overlay with the timestamp/gameclock/last play, and maybe pulsing? Just a nice feature so you don't forget to resume." Shows: where they stopped, large (15:09). Sports: the game clock and the last play. The whole of it is the resume button, and it pulses slowly (still, for a phone set to less motion). To settle: people read the comments while they're paused, so it either lets them show through or a tap beside it puts it away to a pulsing bar. Draw it with 1131. [S · drawing first · watch along, shows and sports] (Pictures, on this PC only: 1141-1.jpg.)
- **1142** _Live in 5.71: one list in order of time, the poll a line in it, and opening or closing one moves nothing._ **Reddit's comments jump about round a poll, with gaps.** "There's an issue with reddit comments. I only see three after the poll, but when I close the pill I briefly see a flash of all comments (second screenshot). It's a little clunky and the spacing is inconsistent." Two layouts take turns: with the poll there, the earlier comments sit in an outlined box above it, then the poll, "3 from Reddit", a big empty gap, and the three since at the foot; for a moment as the pill closes, one plain list with everything and no poll. Four seconds apart. Taken to mean: one list, always, in order of time, with the poll a line in it where it was asked; no box, no gap, no "3 from Reddit"; closing the pill moves nothing. [M · watch along · with 1136] (Pictures, on this PC only: 1142-1.jpg, 1142-2.jpg.)
- **1143** _Live in 5.71: the switch moves as it's tapped and is what's really set, in Settings and in the watch along._ **Letting the couch into your watch along: the switch in Settings doesn't show it's on.** "It was initially off. I tapped it and it brought me to settings. I toggled it on the UI didn't change (the toggle didn't turn on) however I saw the toast that it turned on." It did turn on: the watch along showed it on afterwards. The switch in Settings has to move as it's tapped. And why leave the episode at all: the switch in the watch along should turn it on by itself, both ways. To check: a second tap on a switch that looks off would have turned it off again, so somebody could be seen, or not, without knowing. [S · near the top: it's about who can see you · Settings and watch along] (Pictures, on this PC only: 1143-1.jpg.)
- **1144** _Live in 5.71: "Friends can join you" or "Watching alone", everywhere._ **"The couch can walk in" is a weird saying.** "Couch can walk in is a weird saying." Plain words for both ways round. A start: "Friends can join you" when it's on, "Watching alone" when it's off, in place of "Can walk in" and "Nobody can see you". Everywhere it's said. [XS · words] (Pictures, on this PC only: 1144-1.jpg.)
- **1145** _Live in 5.71: only people who follow the show or play on it hear, never somebody behind that episode, and it says who by name._ **Who hears about it when you make something on a show?** "The couch is alerted even if they don't follow the show? If not we need to make sure it's clear. Idk if anyone should be alerted unless following the show." On "Made, the couch hears in 10 s", in Episode 9's watch along. First find out who's really told, and how (a push, or only in the app). Then the rule, for every alert about a show, not only this one: only people who follow it; and nobody behind is told anything about an episode they've not seen. The words say who: by name for a few ("Tells Sam and Alex"), and nothing about telling when nobody follows it. In the picture too: Undo is a white block. [S · near the top: it reaches other people's phones · notifications] (Pictures, on this PC only: 1145-1.jpg.)
- **1146** _Live: where you are (5.80); scoring at the foot, your night and your games, and a show's public lobby (5.81). Next: a public room's game on the same page. To tap through https://claude.ai/artifact/4iz6iyYLxBZuNzpkUam8hm, the pictures https://claude.ai/artifact/9VDjTNXAfCjjoJnYAZwZdH._ **One watch along: the couch's gone through and matched to the public one.** "It's odd that there are two cast sections. Either way we are due a [look] thru and syncing up with the public watch along (with maybe a few extras for those logged in)." The public one is the base; whoever's signed in gets a few extras on top, not another screen. This is the round the others belong to: 1131 (the clock), 1136 (bottom row), 1137 (top strip), 1138 (moments from the cast), 1139 (Score it), 1141 (paused), 1142 (Reddit round a poll), 1144 (words). One drawing for all of them, then built once. Tried by tonight's evening again (1148).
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
- **1153** _Live in 5.71: whoever of yours went home says so in every one of your games, and that it cost nothing if they were on your bench._ **The reveal: somebody on your team who went home should say they were benched.** "On my team, if they were benched it should say so I don't feel so worried." The card says only "On your team"; three screens later it says they were on the bench. So: "On your bench", and what it cost, nothing. With several games it says which. [S · reveal] (Pictures, on this PC only: 1153-1.jpg.)
- **1154** _Live in 5.78: a list of your games, then a card for each one where something happened._ **The reveal: from all your games into each one should flow.** "I think the transition from all game overview to drill down into each games results could be more fluid and modern. Right now it's just, 'pop' new screen 'pop' new screen." To try: the game's own row on the overview grows into its page, and the next slides in from there; still, for a phone set to less motion. Thirteen screens for ten games is a lot too. [M · motion, seen moving before it's built · reveal] (Pictures, on this PC only: 1154-1.jpg, 1154-2.jpg.)
- **1155** _Live in 5.62: nobody got one; Josh and Rachael won a night without a murder._ **The Traitors Australia 3, Episode 9: were those shields?** "I don't think Ryan [Rhys, most likely] got a shield this episode... I guess you could say that, but two people earned a 'no one gets murdered tonight' award." We've three down for "Got a shield, +3": Rhys, Lawson and Kirby. To find out: what was really won and by whom, and whether that counts as a shield; the show's own word for it if not. It moves points: their Fantasy league was won by 0.5. Tell them before anything changes; no notification. No spoilers past Episode 9. With 1134. [M · near the top: maybe wrong points · data] (Pictures, on this PC only: 1155-1.jpg.)
- **1156** _Live in 5.78: every guess of the night is on its game's card, and what we guessed for you says so._ **The reveal should go over the predictions you made.** "It could be very helpful to recap those predictions you made [in] the end card." Every guess of the night in one place: what was asked, what they said, what happened, right or not. The Prediction sheet's "2 of 4 right" doesn't say which two; the watch along's own calls and the bets belong there too. [M · reveal] (Pictures, on this PC only: 1156-1.jpg.)
- **1157** **Agree with a Reddit comment, and show the best ones when they're folded.** "I think there could be internal up voting too. Or consider it a repost/cosign of a reddit comment. Also in the collapsed section, we could show 2-5 comments, certainly the top comments." To try: one tap on a comment puts your face on it, and your friends see it there as they reach that moment, never before; it isn't a vote on Reddit, and doesn't look like one. Folded, a stretch shows its best two or three by votes, and the ones a friend tapped, in place of one cut-off line. [M · watch along, part of 1146] (Pictures, on this PC only: 1157-1.jpg.)
- **1158** _Live in 5.70: the clock, its bar and its end go by the length you type._ **The clock runs past the length we were told.** "Our timer has surpass the video length we set." Set to 1:06:00 with no ads; the clock says 1:08:38 and still runs, and its bar is only about three quarters along, as if out of the 90 minutes on TV. So the length they give looks to be ignored: likely 1119's cause as well. At their length: "Episode ended" (1149). [M · watch along] (Pictures, on this PC only: 1158-1.jpg.)
- **1159** _Live in 5.70: gone with the table (1152)._ **"Before its results" sits on top of the Reveal button.** "The before the results tag is showing over the button." Goes if the table goes (1152). Also in the picture: "1st of 6" and "1st of 5" beside 0 points in Fantasy league, Bingo and Season predictions, which is everybody level at nothing. [XS · end of a watch along] (Pictures, on this PC only: 1159-1.jpg.)
- **1160** _Live in 5.71: Back goes to the list of your games, then a card at a time._ **Back, from one game in the reveal, throws you out of the reveal.** "On the episode reveal screen, there's a section that shows all your games...I click into one wanting to see the details, I then think to myself 'neat, let's go back to the overview list of all games' so I tap back on my phone...that boots me out of the reveal cards." The phone's Back goes to the list, then a card at a time. With 1154. [S · near the top · reveal] (Pictures, on this PC only: 1160-1.jpg.)
- **1161** _Live in 5.62: no vote for Josh, 5 to 2; the general check too._ **The Traitors Australia 3, Episode 10: a vote for Josh from nobody.** "The episode page shows Josh got a vote...but not from anyone. And if I recall correctly, he did not receive a vote." The page agrees with them: 8 votes, and only seven people voted, all named under the other two. It moved points: Josh got "Got votes and stayed" for it, on Ada's team in their Fantasy league. Put right with no notification, after telling them what moves. Then the general check, for every show: more votes than voters, or a vote from nobody, is never taken in as it is. With 1134 and 1155. [M · near the top: wrong points · data] (Pictures, on this PC only: 1161-1.jpg, 1161-2.jpg.)
- **1162** _Done in 5.64: two pairs were the same fact and one of each is off; the other 11 are different facts, kept. What's left is 1168._ **Moments that count twice for one thing.** "Received multiple accusations AND accused at the round table seem like overlapping moments. If that's the case we should remove one and make sure our moment researchers prompt explicitly says avoid moments that have a probability of accidental overlapping (automatically counting for both moments). Thoughts?" Agreed: whoever has several accusations has always been accused, so it takes points twice. One rule for the research: if one moment can't happen without another, only one is kept. And a check that finds pairs that always come together in the episodes on record, for every show. Leagues already going: changing it moves scores they've seen, so that's theirs to say; new ones from the start. With 1140. [M · data] (Pictures, on this PC only: 1162-1.jpg.)
  Tried on ChatGPT, December 30 (the initial ask three times, its prices each time, the episode ask on episodes 1 to 10): the two accusation moments never came back together. Still scoring twice, and from our own code, so no prompt fixes it:
    - Voting out a Traitor, or a Faithful, always comes with "Voted with the majority" (23 of 23). `chainsOf` (rulebook-scores.js) should say so.
    - "Saved by a Shield" with "Targeted at Murder and survived": left to the answer to notice, and one in three didn't. The same place.
    - An added moment that's a kind of voting with the majority ("As a Faithful, voted out another Faithful", 36 of 42) gets through both checks, and pays a Faithful for a wrong vote.
    - One answer in ten was refused for a comma too many in its JSON: forgive it (`parse` of a pasted answer).
- **1163** _Live in 5.74: who you play, who to watch out for, and both whole teams._ **Head to head: who am I playing next, and with what?** "In head to head fantasy I don't think I can easily or intuitively see who I'm playing in the upcoming episode. Iirc typical fantasy football leagues you can see who you're playing and their starting lineup/bench." The Matchup tab opens on Episode 10, finished, with Episode 11 up next. It should open on the next one: you against them, both lineups and benches side by side. To settle: whether their lineup shows before it locks (it does in fantasy football). Helps 1117. [M · design · Fantasy league] (Pictures, on this PC only: 1163-1.jpg.)
- **1164** _Live in 5.74: two columns, each place against the other, and how each of them scored._ **Head to head: the other games look bad.** "The 'other games' of a head to head look bad. It should feel like a fantasy football style app; a two column layout X vs Y, then their picks/lineups and how it scored." Now it's two names, their wins squeezed over three lines, "and" between, and "Max and Zoe not set". Each one a row: name, score, score, name; opening to the same page as your own matchup. Look at what Yahoo, Sleeper and ESPN do first. With the one before. [M · design · Fantasy league] (Pictures, on this PC only: 1164-1.jpg.)
- **1165** _Live in 5.73: Secret Traitors isn't offered anywhere. The one being played finishes as it is._ **Secret Traitors: keep it, change it or drop it?** "I'll be honest, I still don't understand 'secret traitors' gametype. Is it something useful or fun. Either the UI lacks explaining it, I just don't get it, or maybe it's not really a valid game type. Feel free to try to justify it and how you see it playing in a fun way."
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
- **1170** _Live in 5.68 and 5.71: "9 of 9", out of the nights that person was at a vote._ **No votes: say out of how many.** One castaway is noted as playing a perfect game (never voted against), "however she ties with others in 'no votes' maybe there's a way to display this as a stats.. tribal councils visited might come into play." Three people have 9 nights with no votes, but out of 9, 11 and 12 nights at a vote (Survivor 51, counted from its results). So "9 of 9" beside "9 of 12", the same shape as Voted right's 7/9, with the higher share first when two are level, and never voted against said as its own thing. For any show with a vote. [S · first batch · stats] (Pictures, on this PC only: 1170-1.jpg.)
- **1171** _Live in 5.68: "9 jury votes +18", one line with that night's points once._ **A person's page lists each jury vote with all the votes' points.** "Why did [the winner] have a giant finale points wise." The 42 is right by that league's own points: nine jury votes 18, finalist 6, winning 6, immunity 6, reward 2, voted with the majority 2, no votes against 2. The list under it is what's wrong: "Each jury vote received +18" on nine rows, so it looks like 162. One line: "9 jury votes +18". And a check for every show: a night's lines add up to the number over them (src/new/face/model.ts). [S · first batch · a person's page] (Pictures, on this PC only: 1171-1.jpg.)
- **1172** _Live in 5.68: nothing's ticked where the new answer disagrees with what's there, both sides are shown, Tell players starts off, and what can't be true can't be saved._ **What's different offered wrong results, already ticked, with Tell players on.** "[That castaway] definitely didn't win immunity in the finale, right?" Right: the two immunity wins that night belong to two other people. It came back from asking again on December 30, and it also has one person winning and coming second, three people second at once, and people with no votes who had some. Nothing was saved, but one tap on Save would have put it all in and told everybody. So: whatever goes against a result that's already settled isn't ticked, and shows both sides; a contest that has its winner can't get another; nobody's first and second in the same one; Tell players starts off (now `useState(true)`, src/new/desk/results-check.tsx). [M · first batch · results] (Pictures, on this PC only: 1172-1.jpg.)
- **1173** _Live in 5.68: what can't be true waits for a person, with the reason; what's only unusual is under Worth a look. Left: votes against are counted by people, not ballots; a whole side coming second isn't checked; an episode corrected from the Episodes tab, or one answer at a time on the desk, only shows under Worth a look; the desk's what-if preview doesn't know about the hold._ **A sanity check before a score that can't be right.** "We should maybe have a sanity check built in that would prevent a clear mis-read or miscalculation that makes a player score such a high number." For every show, before an episode's results count: one winner to a contest, nobody first and second in it, the votes against people come to no more than the votes cast, a night's lines add up to its total. And a score far over the season's best so far is looked at again, with what it's made of, before it goes final (a finale's 42 when the next best all season was 19). A finale is often big for good reasons, so it's looked at again, never refused. With the one before. [M · results]
- **1174** _Live in 5.70: a minute or ten seconds either way; anything after that time is hidden again till you get there._ **The watch along's clock should go back as well as on.** "Watch along. We should be able to adjust backwards." What's hidden again when it goes back (talk, calls, results past that minute) to be settled with it. With 1131. [S · watch along]
- **1175** _Live in 5.71: every comment scrolls, all the way back, and "Back to now" brings you to the newest._ **Comments won't scroll in the watch along.** "I can't scroll comments in those two pictures you can see the right hand scroll bar moving but nothing scrolled on screen." The two are three seconds apart: the bar goes from the foot to the top, over about two and a half screens, and not a word moves. Alone, Reddit on all, two polls answered. Two faults: why the bar moves over nothing isn't found yet (to be made to happen first, at 412 wide); and, certain from the code, what's being said now is in a box of a fixed height that cuts off everything over it (`Run`, src/new/ui/talk.tsx), so "31 from Reddit" shows six and the other 25 can't be reached. The cure's likely the same as 1142's: one plain list, in order of time. [S to M · first batch, near the top · watch along] (Pictures, on this PC only: 1175-1.jpg, 1175-2.jpg.)
- **1176** _Live in 5.74: the Games tab, Tonight, the watch along and the reveal all say who you're up against._ **Head to head: who you're up against, everywhere it matters.** "The head to head leagues need some work, theres barely any indication of who your up against. That's like the best thing about fantasy football with friend 'oh I'm going up against Chris this week, he has PlayerX who's either a boom or bust! Can't wait to see'. There's so little insite to the matchups of the week." In the picture, the reveal's card for a head to head game never names an opponent. Before: who you've got this week, their lineup beside yours, the one to be afraid of (their best and worst nights). During: the two scores. After: the reveal opens on you against them. Also there: seven ties in ten games for one player, since with few people left everybody starts the same ones; a tie needs settling (the bench's points, say). With 1163 and 1164, as one design. [M · design · Fantasy league] (Pictures, on this PC only: 1176-1.jpg.)
- **1177** _Live in 5.71: in head to head your bench is said by your matchup, never by a place._ **Head to head: "Starting Krissy would've put you 2nd" can't be true.** Seen in the picture before: 5th, out of the playoffs, no game that week, and the bench line says one different start would have put them 2nd. It counts points; places here come from wins. In a head to head game it says whether you'd have won your matchup, and nothing in a week you didn't have one (src/new/show/reveal-slides.tsx and what feeds it). [S · first batch · reveal] (Pictures, on this PC only: 1177-1.jpg.)
- **1178** _Live in 5.78: what you put on each, level with everybody else's._ **Confidence picks: how good you were against the others, drawn.** "The confidence overview is hard to read outside of your first pick being right. There must be a visual way to show how good you were vs others." Now it's words: "Your 4th, 4 were surer". To try: one line from most to least sure for each person who went home, with everybody's face where they'd put them, yours lit. [M · drawing first · reveal] (Pictures, on this PC only: 1178-1.jpg.)
- **1179** _Live in 5.78: you on the left and everybody's beside yours, on every game's card._ **The reveal: how everybody else did, beside how you did.** "I think a lot of the reveal cards need some reworking to show comparisons. At the end of the day, like with fantasy football (just drawing a parallel), we want to know how others are doing while of course seeing our performance." Every game's card, not only the standings at its foot: what the others picked, started or bet, and what it got them. One shape for all the games, then each game's own. With 1154, 1156 and the ones on either side of this. [L · drawing first · reveal]
- **1180** _Live in 5.77 and 5.78: the question over each bet, who picked what, and what it paid._ **Betting pool: what the others bet, how sure they were, what they risked.** "Betting pool, it'd be so nice to see what others betted, see their confidence and risk." In the picture somebody makes 997 in a night, takes the lead, and nothing says how. For each player: who they bet on, how much, how much of all they had that was, right or wrong. Private until it locks, as now. [M · drawing first · reveal and the game's page] (Pictures, on this PC only: 1180-1.jpg.)
- **1181** _Live in 5.71 and 5.77: all in ends the sheet, and chips add up to any amount._ **Betting pool: all in is a dead end, and there's nothing between 100 and all of it.** "Going all in prevents me from continuing this screen. There [isn't a] clear way for me to bet more than 100 but less than all in." With everything on the first bet, the second question still asks, with a grey "Pick an amount" that can't be tapped. So: all in ends the sheet ("You're all in", Done), the other questions waiting behind Change. And the amounts add up: chips onto the bet, as 1125 and 1135 ask, so 300 of 1,220 is a few taps. (src/new/show/bet-flow.tsx) [S for the dead end, first batch · the chips with 1135] (Pictures, on this PC only: 1181-1.jpg.)
- **1182** _Live in 5.68 and 5.71: "Paused" whole, no idol once the season's over, and no dashed box round Add your GIF._ **Small things in the same pictures.** Noticed, not asked for: "Add your GIF" in the reveal still has a dashed border; the bar for a watch along you've left cuts Paused to "Pa..." and sits on a row of the table; a person's page says they have an idol after the season's over. [S each · first batch] (Pictures, on this PC only: 1182-1.jpg, 1182-2.jpg, 1182-3.jpg.)
- **1183** **Known popular shows: scoring worked out by research, a show at a time.** "other shows need their own research. add a todo in the backlog for known shows having a well thought out scoring (automatic scoring will do its best to be fair, while known popular shows we can do intense research)." Survivor is the first (December 31): 3 for the final, 3 more for winning, 1 for every jury vote whoever gets it, nothing taken for none.
    **How Survivor's was done, to do again:** all 51 seasons' results scored under each idea, then 30,600 made-up leagues of three (five each, three start) played through them. Judged on: how the winner's last night compares with the best other night (30 to 12 before, 17 to 12 after); how often the only person starting the winner takes the league (78% before, 61% after, 43% if winning paid nothing); and whether it can be said in one line, with no exception in it (the user turned down "a point a vote, except if you won"). The scripts and their answers are in ~/.gys/notes/scoring-sim, on this PC only; to be made one script in scripts/dev-test.
    **What a show's pass covers:** its finish, its big plays beside being there, the moments added since, each against what makes a good player of that show. The numbers go in the show's own list, set by hand, and the automatic pricing leaves them alone from then on. Every other show stays automatic.
    **Seen already, at the doubled prices, the winner's last night against the best other night:** The Challenge 1.8 times (41 seasons), its spin-offs 2.8 to 3.3 (8 seasons), Australian Survivor 2.0 (14 seasons; the same finale as Survivor, so its numbers likely carry over). One season each of The Traitors and Dancing with the Stars is too few to say.
    **Order to try:** Australian Survivor, The Challenge, The Traitors, Big Brother, then whatever people start games on (The Amazing Race, The Bachelor, Drag Race, Top Chef, Dancing with the Stars). A number chosen this way is kept by `momentNotes.fixed` (5.67): no automatic pass moves it.
    **How the next one is done:** one short migration like 0560: its numbers by moment id, in points, put in `prices_to_follow.sets` for every season's list of that show; the app marks them chosen and its games follow (a new season of a researched show starts from its last one).
    If the show has a rulebook in the code (Survivor, The Traitors, The Challenge), the same numbers go there too, marked `fixed`, with a test like "Survivor worked out by hand" (tests/prices.test.js). **Survivor's whole list is done this way** (live in 5.69, December 31): Season 51's numbers, on the default and all 51 seasons. With 1168. [M a show · data]
- **1184** _Live in 5.72: the Saints, the punt that is downed, and a logo on its own color. A call under review cannot be shown: nothing tells us while they are looking._ **Football: four things seen while drawing the field.** Seen by the field drawing (branch field-draw, its spec docs/design-round/field-down-spec.md), not in its build unless said. (1) Ten of the Saints' matchups, home and away against Dallas, Las Vegas, Philadelphia, Pittsburgh and Washington, come out as two colors too close to tell apart: the pair needs its second choice. (2) The field writes "0-yd return" for a punt that's downed or goes out of bounds: nothing was returned, so it says where it ended instead. (3) A touchdown that gets taken back on review looks like our mistake, and can't be said as it happens: the play-by-play we read only says how a review came out, never that they're looking. What's painted changes when the call does. (4) A couch's team logo sits on the color the team wears tonight, so a logo in that same color vanishes: a second copy of each on the team's other color, which the field drawing plans on.
- **1185** **Small ones left by the stats lane, December 31.** Seen while fixing 1121, 1170 and the points table, and left: (1) the front page's wall of posters cuts the name at the top of about 20 of its 103 posters (Below Deck and The Amazing Race among them), since its boxes are a little shorter than a poster; the poster's own shape would show every name, and changes how the front door looks, so it's drawn first. (2) Play live: "Hell's Kitchen 25, Ep 11" takes two lines and touches its Join button; the line needs room for two. (3) At 360 wide, "Could have had 39.5 points more" is cut short under Left on the bench. (4) The season table of a head to head game has a dashed line at Playoffs and a key, "Top that episode", for boxes it doesn't have: both go with head to head's new page (1163). (5) A show with no wide picture of its own still has its poster cut on a tile; none of today's has that.
- **1186** _Live in 5.73, and changed on the way (1215): a captain is added from Extras, never there by itself. Left: the x2 on the Replace card's team line and on the Games tab's small faces._ **Shared drafts have a captain, on by default; not the same one twice in a row, as an option.** The user, December 31: "Btw I think shared drafts should have the captain (multiplier on by default as it protects ties. Can't pick same captain twice in a row? Maybe not by default but it's a good twist)".
  
  What it means: in a game where two people can have the same castaway, a captain (one of your starters, whose points are multiplied) is on from the start, because two people with the same lineup still score differently unless they share the captain too. "Not the same captain twice in a row" is an option, off unless somebody turns it on.
  
  What's there now: the engine has a captain (ActiveRosterLogic.captainTimes, captainFor, setCaptain; x1.5, x2 or x3), computer players already give it to their best, the lineup page has a row for it, and "Pick a captain" is asked for when nobody has it. It's off in every kind of game Start a game offers, and the not-twice rule doesn't exist. Games already going aren't changed without the user's word.

   What it does, tried on 70 finished seasons (2,907 head to head games between computer players, `scripts/dev-test/h2h-ties.js` on `h2h-build`): 811 end level today. With a captain at x2, 806 if everybody names whoever's done best so far, 672 if nobody can name the same one twice in a row, 636 if one in three names somebody else, 475 if they name anybody. x1.5 and x3 do the same. So it breaks ties only as far as people's captains differ.

   Settled (mine, from that): until you choose, your captain is your first pick who's playing, not your best so far, because everybody's best is the same person. There's always one: when yours goes home or sits, it's your next pick, so nobody is asked and nobody loses by forgetting. This undoes November 19's "nobody is named captain for you" (docs/design-round/decisions.md). No game on the live site has a captain, so nothing already played moves.
- **1187** _Points 1 and 2 live in 5.71: on a season that's already out everybody has somebody to play every episode, each at their own pace, and somebody who joins later comes in from the first episode nobody's seen. Points 3 to 5 go with head to head's new page._ **Left by head to head's drawing: what's wrong in the app today.** Found while drawing it (docs/design-round/h2h-spec.md, section 5), none of it in the user's words.
  
  (1) A head to head league started on a season that's already out never plays a game: everybody counts as catching up, so nobody's put in the schedule (MatchupLogic.settleSeats). Being fixed now on `h2h-build`.
  (2) Somebody who joins such a league later would have nobody to play either. Same branch.
  (3) The Matchup tab says the other lineup "shows when it locks", though it's already showing. Goes with the drawing's first question.
  (4) Playoffs mostly end level where people are shared, and go to the better seed. Goes with the drawing's second question.
  (5) The game's data keeps only the three biggest reasons for somebody's points, so a page can't show them all. Goes with the build.
- **1193** _Live in 5.74._ **Head to head's drawing: line the scores up, and show them better.** The user, December 31, of two pictures in head to head's drawing (the reveal's card "beat you by 8", and somebody's season): "I these two can be improved, score alignment and better score visualization".
  
  What's wrong: the big score isn't the same distance from the middle on both sides; -5 has a longer bar than 3, so the worse score looks better; the points beside each reason don't line up; whoever both started has the same number twice; and a season is ten strings ("8 to -3") to read and subtract, with nothing to show which were close.
  
  Being drawn again on `h2h-redraw`: numbers in straight columns, and one bar for who came out ahead and by how much, from a middle line toward whoever won, to one scale, so on the reveal they add up to the margin. The same everywhere in that drawing that a score shows, and a captain in the pictures. Goes before head to head's build (1163, 1164, 1176, 1117). (Pictures, on this PC only: 1193-1.jpg, 1193-2.jpg.)
- **1194** **Dashed borders and white blocks still about, by a search.** Found by a search on December 31 while the reveal's was taken out (1182), none of it in the user's words tonight; their standing rules are no dashed styling and no white block for what's chosen. Also seen January 1: the sheet that hands a question to an AI has white step chips and a white "Open in ChatGPT" row.
  
  Dashed borders, where a place is empty or something can be added: in `src/new/show`, game-page-parts, game-sheets, game-week, games, league-moments, whats-on, lineup-sheet, progress, draft, and one or two each in answer-controls, bingo, dock, first-look, getting-ready, league-page, live-view, make-game, something-wrong, step-through; `couch/gallery-bold` (menu, pictures) and join-game; `screens/league-chat` and show-space; `desk/library` and seats; `welcome/welcome.css`. The ball's trail on the football field is a line of flight, not a border, and stays.
  
  White blocks for what's chosen: the desk's tabs and filters almost everywhere, the archive's episode in join-game, a show chosen on the couch's pages (hub/couch-pages.tsx), your own answer on a call's line in the watch along's talk ("Yes").
  
  One look for an empty place (a plain darker fill with its plus or its words) and one for chosen (lighter grey, a white line on top) as shared parts, then each of these takes them. The pages people use first, the desk after. About forty white Done and Save buttons share one style with them, so they're one change. [M · polish, in two sittings]
- **1195** _Live in 5.78 with 1113 and 1130. What's left of Salary cap's is 1243._ **Left by Salary cap's and Take a sip's drawing.** Found while drawing Salary cap and Take a sip (docs/design-round/salary-cap-spec.md, take-a-sip-list-spec.md), none of it in the user's words. They go with that build.
  
  (1) A new "On a budget" game never fills the place of somebody who goes home: the team plays on with one fewer. The drawing has them buy somebody new.
  (2) Its tile in Start a game says "On a budget" while the user, and the game's own page, say Salary cap. One name, the user's.
  (3) Take a sip's page says "Anything in the glass. Cocoa counts." (src/new/sip/deal-page.tsx): cute, and it explains nothing. It goes.
  (4) Football's list for it has only two rare things (src/lib/game/sip/lists.ts); it wants three or four more, each something the picture shows plainly.
  (5) Sports have no salary cap yet, and fantasy sports people would look for it. Its own piece, after the show's.
- **1196** _Live in 5.72: teams of players play from the first episode, and somebody's knocked out once everyone still in has watched that episode. New games only._ **On a season that's already out: teams of players never play, and nobody is ever knocked out.** Found while mending head to head there (1187), not in the user's words: at your own pace everybody counts as catching up, and two more rules pass over them, so they do nothing. Being looked into on `pace-cuts`: what a cut means when people are on different episodes has to be settled first, and a game already going isn't changed without the user's word. Any other rule with the same hole goes on this list.
- **1197** _Settled by 1219, 1221 and 1222._ **How every game plays, measured: does it stay close, is there something to do, does one trick win it?** Asked by nobody in so many words; it comes from the user's "I want to make sure it plays well" about Salary cap (1113), "I still don't understand secret traitors" (1165) and "Bingo needs to be better thought out" (1129), all in one week. Playing Salary cap through 51 seasons by program took a minute and showed what months of looking at its screens hadn't: bought once, a quarter of the teams have nobody left by the finale.
  
  The same for each game on Start a game's first page, then the rest: real finished seasons, the app's own engine and the game as it starts from its tile, three people at the table (one who follows it closely, one so so, one who forgets two episodes in three) and bots. For each: who wins how often; how close it is at the end; whether the leader halfway gets caught, and whether the finale can still change it; how many episodes have something to do, and something at stake; how often somebody's left with nothing to play; ties; whether one simple trick (always the favorite, always the cheapest) wins it. A game that doesn't play well gets the smallest change that fixes it, played through the same way, before anybody draws it again. Start from ~/.gys/notes/scoring-sim/cap-play.js, and make it one script in scripts/dev-test. [L, the first page's fourteen M - data]
- **1198** _Said yes to January 1; being built with 1146._ **Your clock, thought through as real evenings: commercials, falling asleep, pausing, and no fear of spoilers.** The user, December 31, 9:20 PM, with a picture of today's Your clock sheet: "We need to make sure all episode timing controls feel natural and intuitive. Like maybe there's a skip commercial button. A disclaimer about how timing is estimated so people aren't worried about spoilers. Pausing should be easy, resuming should be easy. There's times where I tried to watch a show but I fall asleep, my app could be reached the end but I personally haven't. So I'll have to rewind or something. We should just think thru natural usage of the app and the feature so it can be extremely valuable and fun." And: "(to my previous message, this includes all sports)".
  
  With 1131 (Your clock), 1141 (Paused), 1146 (one watch along): it goes into that drawing (branch `watch-draw`), walked as evenings: live on TV, a recording with the ads skipped, streaming with and without ads, a phone call, asleep on the couch, the rest tomorrow, two phones on one couch, a TV that runs behind everybody else's. [M - design, then build with 1146] (Pictures, on this PC only: 1198-1.jpg.)
- **1199** _Live in 5.72: the comments up to your moment are there as you join, rejoin or jump, with lines on their way while they come._ **Reddit's comments: starting part way or coming back, the ones from just before should be there.** The user, December 31, 9:30 PM: "Btw, reddit comments should load previous comments if you start at a midpoint or resume. Too often I join and think 'is it working?'"
  
  So the talk never opens empty: whatever was said just before where you are is there at once, and the newest is at the bottom as if you'd been watching. Nothing later than where you are. Shows and sports. [S to M - watch along]
- **1200** _Live in 5.72: it opens on what people said just before, then a line where the episode or the game starts._ **The talk from before it starts.** The user, right after 1199: "Maybe if there's a pre episode (or pre game discussion) we include that?" Yes: it fills the quiet first minutes, when nothing has come yet.
  Found: what's said in an episode's own thread before the airtime already comes, when the thread was posted early; a separate pre-episode thread is never looked for, and could even be taken for the
  live one; a game shows nothing from before its start to somebody behind, though its thread is often open for hours by then. Rules: only what was written before anybody could have seen it, by each
  comment's own time; a plain line where it starts; no more asking of Reddit than now. With the agent on 1199, as its second part.
- **1201** _Live in 5.74: two plain columns, and both whole teams before the episode._ **Head to head: two plain columns, no "both have" and "only has".** The user, December 31, 9:46 PM, of the redrawn page: "The "both have" "only has" is a bit over designed. It's okay to have two columns with a repeating cast member. Also before the game starts, sure we can show who we are starting and who's benched, but our opponent we should see their full team IMO".
  Taken as: a column is that person's team, and somebody you both have is simply in both. Before it locks, yours says who's starting and who's on the bench, and theirs is their whole team in one list; who they start shows when it locks. After, somebody you both started is a row like any other. That settles the page's first question. With the agent that drew it, then it's built. (Pictures, on this PC only: 1201-1.jpg, 1201-2.jpg, 1201-3.jpg.)
- **1202** _Live in 5.74: "On paper: Rose by 4", on a show's head to head._ **Head to head: a projected score before the episode.** The user, December 31, 9:50 PM: "Also head to head could have a projected winner/scores based on previous episode scores (or some kind of episode score prediction math)". Yes, drawn with 1201.
  Measured first, each episode guessed only from the ones before it (scripts on this PC: notes/scoring-sim/h2h-proj.js, h2h-proj2.js): on Survivor's 51 seasons the side put ahead won 53 in 100, ties left out; a cleverer guess from every kind of thing somebody had done so far, 54. The Challenge's 41: 53 or 54. One season of Dancing with the Stars: 69. So it's shown as a score to beat, in the look sports projections have, never as who will win.
  The rule, for every show: (points so far + 3 usual nights) over (episodes so far + 3), from Episode 3 on, not for a finale (worth several times a usual night). A side's is its starters' added up; the other side's best ones until it locks. The app has the pieces for sports (c.projected, g.projFor).
- **1203** **Advantages: how you put one on somebody, and how it looks on them.** The user, December 31, 9:58 PM: "I haven't seen ways to assign a captain/multiplier yet. Unless that's planned and just hasn't happened yet. I don't want anything corny, and since I once considered a "advantage store" consider the various designs of multipliers, negative moments don't count, or other unique "advantages" and how that would display on the cast member you as redeem/assign these".
  The captain is 1186, built and in its last checks. Advantages are 323, picked up again: drawn next, by whoever built the captain (brief on this PC: small/ADVANTAGES-ROUND.md). My direction: a small mark on the face, the number itself changed, and one more line in the reasons for what it was worth; everybody gets the same ones and each works once a season; hidden until it locks; called what they do.
  Measured on real seasons (notes/scoring-sim/advantages.js, advantages2.js): minuses not counting for one person did nothing on 7 nights in 10 on Survivor, so it covers everybody you start; the whole bench counting is too strong.
- **1204** _Live in 5.74: each person's best and worst night left out, the rest with three usual nights._ **Head to head: getting the projection closer.** The user, December 31, of 1202's numbers: "what if you narrow it to the last X episodes?" and "we could exclude extremes, idk there's a bunch we could do to try to get close."
  Tried on real seasons, the same matchups for each (notes/scoring-sim/h2h-last.js, h2h-many.js). Survivor's 51 seasons: the last 1 to 5 episodes 52 to 54 right in 100, all of them 53, extremes left out 53, the middle night 52, wild nights capped 53, the stage of the season 53. Knowing how everybody's whole season turns out gets 53 too, so what's left is the night itself. Leaving out the best and worst night helps on Bake Off (59 to 63) and Below Deck (50 to 54), one season each, and comes closest in points on most shows.
  So the rule: each person's best and worst night left out once there are three, the rest averaged with three of everybody's usual nights mixed in. In place of 1202's.
- **1205** _Live in 5.74, in those words._ **Head to head: "favored by", said as "On paper: Rose by 4".** The user, December 31, of the projection (1202, 1204): "The user might feel lackluster if they see low scores or similar. We could show projections as "favored by x points", honest thoughts?"
  Right that 12 beside 11 every week is flat. Measured (notes/scoring-sim/h2h-line.js): on Survivor's 51 seasons a side favored by more than 4 wins 51 to 54 in 100, and 5 on paper comes out as about 1, so "favored" promises too much. In place of 1202's and 1204's numbers on the page: each person's points so far this season (bigger, and true), and one line under the two people: "On paper: Rose by 4", or "On paper: even". Each team's best three by what they usually get, best and worst night left out; once it locks, who's really starting. From Episode 3, not for a finale. Sports keep their own projections.
- **1206** _Settled: the simple guess stays (1204). Nothing to build._ **Projections: weighting some moments more, and one true fact beside a person.** The user, December 31: "What if we weighted certain moments more than others in projections? Winning immunities, voting with majority, etc. It's show specific but we can research some, and have a default low fidelity estimation for others"; "We could have some weighted moments, then also calculate some average against the others for variety. Idk I'm curious what you find"; "Like using an immunity is high scoring, but rare it happens multiple times for one person".
  Tried, each season judged only by the others (notes/scoring-sim: h2h-weigh.js, h2h-once.js, h2h-again.js, h2h-beast.js, h2h-ceiling.js). The side put ahead wins, of 100, on Survivor's 51 seasons and The Challenge's 41: plain average 52.3 and 52.8; best and worst night out 52.6 and 52.9; moments weighted by what they've been worth 53.4 and 53.5; somebody's average against everybody else left 52.3 and 52.8; those two mixed 53.2 and 53.4; one-offs left out 51.7 and 52.9. All within the noise (give or take 1). About 3% of what somebody gets on a Survivor night is who they are; on Dancing with the Stars it's about a quarter, and there the side ahead wins 67 to 69.
  What people do again, of those who did it once on Survivor: saved from a vote by an idol 5%, found an idol 28%, won immunity 57%, voted with the majority 88%. Somebody who's won immunity twice wins the next one about 1.6 times as often as an even draw, yet a side starting them wins the night 51 or 52 in 100.
  So the guess stays the simple one (1204, 1205), the same for every show, with nothing to research. What's worth having from this is the fact itself, said beside the person ("Won immunity twice"): one frame of it drawn for the user to compare.
- **1207** **A row of faces that does not fit swipes sideways, everywhere.** The user, December 31, of the captain's pictures: "One thing to add to the early screenshoots is if the number of players in the game is a lot, we could maybe have some horizontal swipe scrolling for the rest of the players that don't fit on the screen".
  One rule for every row of faces (the captain's tray, the reveal's row of people, head to head's others, the watch along's cast): one line, never a second; the last one showing is cut by the edge, so it's plain there's more; yours, or the captain, stays first. The reveal drawing does it already with nine people (you stay put, the rest slide), and so does the watch along's cast. With the captain's agent for its tray; to be checked in head to head and the reveal when they're built.
- **1208** _Parts 1 and 2 live in 5.73: what a friend says waits till your own copy has passed it, and a game doesn't say it went to overtime before you get there. Part 3 (asleep covers everything) goes with the new watch along (1198)._ **Three ways the watch along can spoil something today.** Found while drawing the new one (by reading the code and walking it, 2026-12-31), and to be fixed in the one that's live, before the redesign:
  (1) A friend's line can come to you early. It's kept at the clock of the phone that sent it (`say` and `placeNow` in `src/new/show/watch-along.tsx`; `othersThrough` in `src/lib/server/watch-along.ts`), so somebody whose clock runs a minute slow talks about a thing a minute before you see it. Everybody else's talk waits a minute on purpose; a friend's should too, by the slower of the two clocks.
  (2) "Watch from" on a sport's game shows an overtime or extra innings before you've started (`count` in `src/new/sports/watch-from.tsx` counts every period that was played). It should offer the regular ones only, and say "Later than that" for the rest.
  (3) The page keeps the phone lit (`WATCHING` in `watch-along.tsx`), and the talk keeps moving. Somebody who falls asleep wakes up to the end of the episode on the screen. After twenty minutes without a touch the talk covers itself till they say where they are.
- **1209** **Smaller things wrong in the watch along today.** Found while drawing the new one (2026-12-31). The redesign settles most of them; whoever builds it goes down this list:
  at the end "Reveal Episode N" is the yellow button, where yellow is for Watch; Score it never says what a tap did to your games, and says "next: Reward" after immunity's been won; the start page shows three of ten games with the rest under the buttons, and its Start is white; typing a score on an episode that's already aired says "HOLD TO SEE"; a bingo started on an episode that's aired can't be joined, and a head to head started there gets no matchups; a show's public watch along has nothing at its foot and ends on "That's it"; the couch's football page has no Pause.
- **1210** _The end of the reveal is live in 5.76: Watch is the yellow one, and a page loaded again comes back on its card. The rest of the drawing is being built._ **Smaller things wrong in the reveal and in betting today.** Found while drawing the new one (2026-12-31). Whoever builds it goes down this list:
  with no pick owed Back is the yellow button and Watch is an outline; the questions you answered during the watch along aren't in the reveal; a "both right" bet pays 3 for 1 where one right pays 2 for 1, which is less than it's worth; Survival pool says "in a row" and keeps your best run, not the one you're on; before anybody has a point every game says you're 1st; the reveal is only sent the people who agreed with you, so it can't show who guessed what.
- **1211** _Said yes to January 1; being built with 1146._ **No Ads button: one tap after you've skipped them, and scoring puts the clock right.** The user, 2026-12-31, on the new watch along's drawing: "The ads button confuses me, it's not intuitive what it does. Watching live you can't skip commercials. Watching on your own pace however we want the easiest most hands off approach. We have a recording where we know the video length. Then there's the watching with ads (let's say a dvr recording) well we'll often skip ads so we want the user to easier tell the watch along that they skipped ads. Worse case they forget to tell the app what they did and their comments and scoring will be a bit behind. Scoring we can even assume "hmm they haven't marked any commercials, and adjust the timestamp on an estimate properly"."
  Direction: nothing's asked when ads start, ever. Live and streaming have nothing to tap (with ads that can't be skipped, our clock runs on the slow side). A recording has one button in the words of what they did, "Skipped ads", tapped once afterwards: on past that break, with Undo; forgotten, they're only behind. And scoring a moment somebody else has timed puts the clock where it happened, forward only. One nobody has timed is kept at the later guess when no break's been marked.
- **1212** _Live: hockey on a couch and asking in football rooms (5.76); asking in a couch's football watch along, and basketball and hockey in rooms and playing alone (5.78). Next: baseball._ **Football's questions: yes. In a big public room, no names in the menus. And the other three big sports.** The user, 2026-12-31, on the drawing of football's questions: "Football questions. Great, just make sure it scales well with big public lobbies where we don't need to name people in every menu (like "ask with Player X"). / Show we cover our other 3 of the big four sports?"
  Direction: built as drawn. Where you're among people you know, their faces and names; in a public room, how many ("7 want this one", "You and 5 others"), and no name in a menu, a card's heading or the line that says what's next. Then basketball, hockey and baseball: each one's own breaks and questions counted over a real season and drawn on the same page, before any of it's built.
- **1213** _Live in 5.78 with 1113._ **Salary cap: only forced to change when somebody goes home, no stacked team, and is the money worth anything? Also -4 -4 looks weird.** The user, 2026-12-31, after playing the page both ways' first one: "What's your thoughts on the salary cap? It just confuses me a bit to have the same team because I feel like I am only forced to change my roster if someone goes home rather than having a "stacked team". Idk if that's the intention of the game anyways. Also the mechanic, is it just a limiting mechanic on what you choose, or does the money you "spend" have any factor? / Also this looks weird -4-4 or -6-6"
  Told them: the money's only a limit, points win, and on Survivor it's hardly a limit (the cheapest fifth went on to make 18 points, the dearest 21); they're right about a kept team. To try: you can sell at what somebody's worth now, so a good buy is how a team gets stacked. Counted over the real seasons first, then a third way on the page. The one who counts twice shows one number with a x2 on the face. Seen in their pictures too: under a bot's team the names don't stand under their faces, and "-10" in "You made -10" is in another letter than the rest. (Pictures, on this PC only: 1213-1.jpg, 1213-2.jpg.)
- **1214** _Live in 5.78: a row for each question, what happened across from it._ **The reveal's betting card: what was each face picked for?** The user, 2026-12-31, on the reveal and betting page: "Betting pool, nice graph but afaik we don't know the question behind the pick"
  Direction: the graph stays, and each question gets its own row in it, the question on the left and what really happened on the right, with one scale for every row. Every other card looked at with the same eye: can you tell what each face was picked for? (Pictures, on this PC only: 1214-1.jpg.)
- **1215** _Live in 5.73: off unless somebody adds it, and nothing is ever due for it._ **Captain: off by default, something to switch on.** The user, 2026-12-31: "What do you think about Captains? Maybe I was over zealous about having it in by default. I don't want it to spoil game "oh you had Mike a immunity challenge beast, of course you'd captain him". In other words it's a good game mechano but default it might result in some runaway winners. Idk the same could be said vise versa; dramatic catch-ups"
  Played through 51 Survivor seasons, 40 of The Challenge and 14 of Australian Survivor (this PC, scoring-sim/captain-fair.js; three people, five each): no runaways and no comebacks (whoever leads halfway wins 65 in 100 with one, 66 without), season totals tie 2 in 100 either way. But the best so far is the same person as last time 6 times in 10, and makes 8 points that night where the team's average is 7: obvious, and it hardly matters. Never the same one twice in a row makes it a choice (the leader halfway wins 61, the finale changes who wins 10 in 100 instead of 2).
  Decided: a new shared draft has no captain; switched on in Start a game, it comes with never the same one twice in a row, which can be switched off. Out of Salary cap too.
- **1216** _Live in 5.78 with 1113. What's left is 1243._ **Salary cap: one way only. Three people for $100, change one each episode.** The user, 2026-12-31: "May ask the same about the salary cap game mode. Idk what plays best, what's the default thinking for people familiar, what's default thinking for people without prior knowledge of what this game mode is, are these variations worth keeping, what is subjectively more fun for all players casual and serious."
  Played through (this PC, scoring-sim/cap-which.js and cap-one.js; three people: one who reads the show well, one who guesses, one who forgets two episodes in three; who wins, in 100 leagues of Survivor): a new $100 every episode 70, 23, 7; keep them and change only when one goes home about 40, 35, 25, with something to do in one episode out of three; buy and sell at today's price 64, 26, 10; keep them and change one an episode, what you paid comes back: 61, 26, 13. The last is as open at the end as any that rewards playing well (the leader halfway is caught 38 in 100), holds with 6 and 12 people and on every show tried, and needs one sentence.
  What the prices do: on Survivor they don't change who wins (any three for nothing plays the same), since a price says next to nothing about who does well next; they stop friends from all having the same favourites (two of three the same without them, one with). On a show where the good stay good they matter more. So a new team every episode belongs to sports, where that is what people know.
  Out: a new team every episode (Pick a few with sums), and buy and sell. The app's own "Buy and sell" (richest wins) comes out with it: played by the same price rule, always buying the cheapest three wins 55 to 68 games in 100 at a table of five. Brief for the page: .gys/small/CAP-ONE.md.
- **1217** _Live in 5.78: a level row an episode, and level bars._ **The reveal: a streak's episodes don't line up across people, and the slanted bars.** The user, 2026-12-31, looking at the new Survival pool card: "For streaks it's hard to visually line up the corresponding episode picks." And: "I'm wondering if the slanted bar charts are the right design choice. I like the bold choice but it can be awkward view, thoughts?"
  In the picture: no row says which episode it is; your column's rows are taller than everybody else's, so the same episode sits at a different height in each; and the slant takes what's left of the line away. It says 7 in a row over six faces. (Pictures, on this PC only: 1217-1.jpg.)
- **1218** _Said yes to January 1; being built with 1146._ **Watch along: one plain question about ads, and how far a skip moves the clock.** The user, 2026-12-31: "Ads button gone, maybe that's okay... Btw streaming doesn't mean ad free for everyone. It could just be a simple question does your recording include ads. Then a commercial fast forward button (do we have a safe estimate for that? Idk if it's always standard because sometimes it feels some shows, premieres, finales have more ads than other episodes) so it could be a conservative guess and also hint to set the time manually."
  Measured: how long 582 Survivor episodes are without ads against how long each was on TV. It hardly moves: 17 minutes of every hour aren't the show, in ordinary episodes (nine in ten between 17.0 and 17.5 since Season 41), in premieres (16.7) and in two-hour finales (17.4). Longer nights have more breaks, not more ads an hour. So a night's total is known from how long it was on; how long each break is isn't, till somebody's shown us.
  Decided: the question before you start is about ads and nothing else: none, some I can't skip, some I can skip. Skipped ads has the remote's fast forward mark, moves on a careful three minutes where the breaks aren't known, and after a tap the line has Undo and Set it, which opens "Your TV says".
- **1219** _Live in 5.76 and 5.78, for new games only: a guess goes in for whoever forgets, a ticket pays eight times at most, hearts for very long seasons, "who" bets pay less once one person keeps doing it, and head to head never starts more than half of who's left. Left: on Below Deck somebody who bets more every episode can still run away with the Betting pool._ **Every show game played through 51 Survivor seasons: what to keep, change and drop.** What came of 1197 and 1216 ("I want to make sure it plays well"; "are these variations worth keeping, what is subjectively more fun for all players casual and serious"). Made-up people played 14 games and Bingo, with their settings, over 51 seasons of Survivor, then on The Challenge and Australian Survivor; 24 rules give the engine's own totals. Whole report: ~/.gys/small/plays-well/report.md; the script is scripts/dev-test/plays-well.js on the branch plays-well.
  Keep: Fantasy league, Head to head. Don't work as set: All together (three people lose every time), Survival pool (the pick is right 95 times in 100; 22 in 100 end tied at three people, 72 at twelve), Season guesses (45 in 100 tied).
  The changes I'd make, for new games only: All together, each names three, and with three people four misses; Survival pool, what your person scores that night is yours, nobody twice, and Last one standing stays for the classic; Season guesses, level goes to whose three lasted longest; Betting pool, a name pays half of how many are left and a yes or no 1.4 times (today betting everything on the yes or no wins 47 in 100, even is 14; what a bet pays has to follow how many are left, an engine step); Three guesses, the Betting pool and Parlay ask which tribe wins immunity while there are tribes (today they settle on an individual win, so nobody can be right until the merge); Outlast, back up to three at the merge as the default (the user kept it an option on purpose: asked again with this reason, the halfway leader wins 82 in 100, 66 with it); Draft, somebody new when one goes; Confidence picks, name five for 5, 4, 3, 2, 1; Out of a hat, deal everybody out; What happens next?, a winner each episode; Best ball becomes Fantasy league's "no lineups"; Host's questions out till there's a screen to write them on; Bingo in the watch along only, no season table.
  A forgotten week: in every game answered each episode somebody who forgets two in three wins 0 to 3 in 100. Filling in the obvious answers makes it 12 to 19.
  Of the 33 other ways to play, ten are worth keeping: Team battle, Guillotine (six or more people), Pick a few, Bounties, Two halves, Reverse draft, Solo predictions, Beat the bot, The order they go, Last one standing. Auction and The show's calls couldn't be judged.
  Small: Bingo's words in Start a game say eight things and a free middle; the card has nine and no free one.
- **1220** _Said yes to January 1; being built with 1146._ **A game isn't skipped by its ads: the button says where it goes, in the TV's own words.** The user, 2026-12-31, on the watch along's page to tap through: "Football skipped ads is confusing. Sports often are by the game clock, first pitch of a half inning, etc. Skip ads are important for shows. For sports, sure it's skipping ads but it's more like skipping to {something that is a good time marker} what's your honest thoughts and what is easiest for a user to use and understand"
  They're right. Measured on ten games a sport (ESPN's play by play, a real time on every play in all four): the long waits between plays are 24 a football game (74 minutes), 18 in baseball, 14 in hockey, 12 in basketball. Nothing happens inside one, so the play after it is exact where a show's three minutes is a guess. And it's a mark of its own, so one tap puts everything right that was forgotten before it.
  Decided, to draw: in a game the button says the next thing they'll see: "Next play" in football and basketball, "Next faceoff", "Next batter", and "3rd quarter" or "Bottom 3rd" (its first pitch) once the last one's over. Not the clock ("Skip to 10:22"): in 68 of 100 football breaks it's the same before and after. Forgotten for a while, tapping the clock opens "Your TV says", already at where they'd be if they'd skipped every break, so it's a look and Done. "Skipped ads" stays with shows. Overtime and extra innings are never named before they're reached.
- **1221** _Live in 5.76 and 5.78 with 1219._ **The games' changes, yes'd, and for every kind of show.** The user, 2027-01-01, to 1219's list ("Should I make these changes for new games, and take the other variations out of Start a game?"): "Yes I think they are all good points". Then: "Except not all shows have "merge" and some don't have eliminations, so do that what you will..."
  So nothing rests on a merge or on somebody going home; the show's rulebook says what it has. Where there's no merge, Outlast is back up to three halfway. Where nobody's voted out (Below Deck: 38 kinds in Start a game today, 9 of them about who goes home), those kinds aren't offered, and the ones on points are. While they play in teams, the question asks which team. What a bet pays follows how likely it is. No variation goes from a show without eliminations, or from a story (Harry Potter has two kinds), before it's been played there.
  The Survival pool's new name is One and done, as golf pools have it. Brief: ~/.gys/small/PLAYS-BUILD.md; branch plays-build, in three pieces.
- **1222** _Live in 5.75 and 5.78: questions and bets read as guesses on every show, and each kind of show leads with the three that suit it. Left: a show nobody's played leads with Outlast until it's been counted._ **Every game played on other kinds of show too.** The user, 2027-01-01: "You did a bunch of games played to see what problems exist and what you'd change. As you said you did that with only survivor. So should we also try shows like Traitors, The Challenge, Below Deck, and maybe a scripted show. This could also help determine what we highlight on the Games page and/or what we highlight in create a game for each type of show". (The Challenge, 41 seasons, and Australian Survivor, 14, were played the first time too; the user was only told of Survivor.) Measured now in the `plays-shows` branch: each kind of show's games, and a rule from the rulebook for what it leads with on the Games page and in Start a game. Leading means first and larger, never instead. _Measured January 1:_ where people go home, a season leads with Outlast, One and done, then Fantasy league (Head to head where few people score in an episode: The Challenge, Bake Off); where nobody's voted out (Below Deck), a Draft (Team battle from four), One and done with two picks, Head to head; a story, What happens next?, Read each other, Trivia. One night: a Draft, with What happens next?. The question games should ask about something won in at least a third of episodes. Goes in after 1221's three pieces.
- **1223** _The ballot is live in 5.77: Pick the winners. Next: Out of a hat, then the other film games._ **Award shows, a kind of show of their own, with their own games.** The user, 2027-01-01: "We also really need to get award shows added to the app as an additional show type. And I sure the games for award shows would be much more limited or different all together, but we certainly want to have a bunch of variations for award shows. This process should include some past award shows so you can mock game types and subjectively decide what works". Takes in 1089. Past ceremonies gathered and played through (the `awards` branch), and how it goes into the app planned, at the same time; then a drawing that can be played on a past ceremony, then the build. Golden Globes January 10, Grammys February 7, Oscars March 14. Winners can tie (the 2026 Oscars had one). And: "Award shows should be "add-able" via our gpt prompt/typical price." So like any show: our question and a paste, free, or Autopilot at the usual price. One question brings the awards, the nominees, what's on TV, the day and how likely each is; a second brings the winners. Tried for real on the 2026 Oscars, where every answer's known. Planned January 1: a kind of its own, the ballot first (January 10), its winners by a tap or a page read each minute; by the Grammys an award that stays open till it's given out, the watch along and a draft of films; the rest by the Oscars. Being drawn (`awards-draw`) and begun (`awards-build`).
- **1224** _Live in 5.74: basketball says whose ball it is after a timeout, and a travel's a turnover. The diamond between innings too._ **Wrong in the live games today: whose ball, and the diamond between innings.** Found while counting the questions for basketball, hockey and baseball, 2027-01-01. Basketball: after a timeout "DEN ball" is the wrong team three times in four (right 25 in 100 over 953 timeouts; `src/lib/sports/basketball.ts`, whoever just scored gets it back); a better reading is right 98 in 100. Baseball: between innings the diamond still shows the last batter and his count, with three outs. Both go out with the next release. Also seen: in a room of 100 the chip stacks touch "wins 16" on the question's card (football's too).
- **1225** _Live: Pick the winners (5.77) and Out of a hat (5.79); what settled a tie is said, and nobody's won while awards are to come (5.80). Left: Salary cap with five films and a draft of films._ **Award shows: the heart of the design.** The user, 2027-01-01: "Definitely put a lot of heart into the design I want this to be very approachable while also having a lot of wow factor for normies. Links to trailers, imdb, cast page, also-in, etc. (think of what works best feel free to use or drop my suggestions). I want the design beautiful and still having the ability to see everyone "what's your ballot, comparing picks, etc", we want the design to inspire conversation and exploration of the picks itself". My read, in the drawing's brief: tapping somebody makes them large, says what you know them from, and that's your pick; your friends' faces land on theirs as soon as you've picked; you and one friend, only where you split; a pick can be said something about in the couch's chat; your ballot as a picture to send. So the pictures, the trailers and the "also in" come into January's piece, where the nominees' TMDB numbers allow. Then, the same night: "Not sure how possible it is, but nominees for best actor or supporting. Not sure how possible it is to link a highlight video of their performance in a show. Also realize this could expand to music awards, game awards, etc etc". Counted: the studio has a scene up for nearly every nominated performance's film at the last three Oscars, surely theirs for a third to a half; at the Globes about one in ten. So every nominee has one thing to play in one place (a trailer, a scene, a song), a scene where it's surely theirs, the trailer where not. And a nominee can be anything with a name: nothing assumes films.
- **1226** **What our app calls itself when it asks other sites.** Noticed by an agent, not by the user. When the live site reads ESPN, the TV listings, TMDB's pictures, a show's results or a friend's bot, it says who's asking: "GameYourShow/1.0", and to most of them our address too. Nothing about a person goes with it. It's ordinary manners for a program, and some sites ask for it (Wikipedia's rules do), so the award shows' reader will do the same. Nothing to build: the user only needs to know, and can say if they'd rather it used a plain name. Where it's set: `ask-bot.ts`, `costume-photos.ts`, `listings.ts`, `show-art.ts`, `results-check.ts`, `sports/espn.ts`, `sports/live-proxy.ts`, `sports/projections.ts`.
- **1227** _Live in 5.73: a public room can be joined to the last second, overtime too._ **A public room wouldn't let you in with a minute left.** The user, January 1, of 11:14 PM on December 31: "I forgot to mention this when it occurred. But I was unable to get into the public watch along of this game". Two pictures: Home saying Ravens at Bengals is on now (30 to 30, a minute left in the 4th), and the page its tap opened: "That one isn't on. It's over, or it isn't today's."
  Why: the page's list of games on now left out any with no more questions to ask (the last three minutes, and overtime). Right for playing alone, which is what it was written for on December 22; the rooms came later and read the same list. Private rooms had the same wall.
  _Fixed on branch `late-in` (163ce2d25), for 5.73:_ those games stay on the list for a room, and are left out only where somebody's offered a game to play alone. Nothing on the page says a game's gone to overtime. Look at it once in the package with a game in overtime. (Pictures, on this PC only: 1227-1.jpg, 1227-2.jpg.)
- **1228** **Watching it again, with everybody's words at their moment.** The user, January 1: "Also possible feature. "Rewatch (Along)" lol. You are able to watch the game or show while seeing the hivemind whirl. Heck you can even participate in the predictions again (arguably it shouldn't could or be an asterisk and at the bottom of any leaderboard)". And: "Name still in the works but it was just to get you to understand what I was talking about".
  What's there: the watch along runs on a recording at your own clock, and what friends said is kept with its minute, so it comes up at that minute again; Reddit's thread does the same while we have Reddit. What isn't: a way in from something you've seen, and what strangers said in a public room, which is gone when the room closes (only how the night was played is kept).
  How I'd do it: "Watch it again" on a finished episode's or game's page; it never moves your place. Guess again and the first time is the one that counts: nothing on any table, and at the end your two numbers side by side, first time and this time. That's easier to say than an asterisk and a last place. Somebody seeing it for the first time, however late, still counts as now.
  To settle with the user when it's drawn: whether a public room's talk is kept to be played back (without names, and the privacy page would have to say so). Comes after the watch along's redesign, since it's the same page.
- **1229** _Live in 5.80: How long is it?, a row of its own that starts at our guess, or at its real length where that's known._ **The watch along's drawing has nowhere to set how long it is.** "Is there no way to set the length manually?" (January 1, 1:15 AM, on the drawing's start page: "Any ads in it?" with None 1 hr 6 min, I have to watch them 1 hr 6 min, I can skip them 1 hr 30 min.)
  
  There isn't, and there should be: today's app takes a typed length ("How long is it?", where somebody has said there are no ads), and the redraw (1146, 1218) left it as a hint under each answer. Decided: a row of its own under the answers, "How long is it?" with our guess in it, tapped to type what the TV says; the same row in the clock's sheet, since the length is often only on the screen once it's playing. The answers lose their numbers, so None and I have to watch them no longer say the same one. A length as long as the airing under "I have to watch them" is a box that counts the ads and can't pass them (cable on demand): its clock counts everything, and nothing's ahead. This episode's only, where the ads answer is the show's. None in a game (how long it was gives overtime away) and none live. (Pictures, on this PC only: 1229-1.jpg.)
- **1230** _Live in 5.80: the slider, with a mark where you left off._ **A slider for where you are in the episode, with a sticky mark where you left off.** "Worth designing a Slider component for setting your position with a sticky "where you left off" marker in the slider? Looking for genuine thoughts" (January 1, 1:17 AM, on the drawing's "Your TV says", opened from "You were last here at 24:10" and showing 44:10.)
  
  Yes, for shows. Falling asleep and coming in part way through are big moves of unknown size, and a bar is what every player has. It's coarse (on a phone a few pixels is about a minute), so it takes the place of −1 min and +1 min and the 10-second buttons finish it; the number can still be tapped and typed. One mark, where you left off: it sticks, its words can be tapped, and the sheet opens there and not where the clock ran on to. Past it, the bar says how much is being opened. Nothing moves until Done. Nothing else on the bar (moments ahead give things away). Not in a game: the bar's end would give overtime away. The thin bar along the top stays for looking at. Being drawn with 1229. Built as the app's one slider: there are six hand-made ones now (answer-controls, cast, score-stages, race-chart, span-range, desk art). (Pictures, on this PC only: 1230-1.jpg.)
- **1231** _Live in 5.77: most right wins, with "Long shots pay more" as the maker's other choice; who was favored shows only once a winner's uncovered._ **Award shows: the Oscar ballot everybody prints for a party, but better.** "Lots of online resource of "Oscar ballots" for party prediction games. We kinda want ours to have that game mode of that essence but better" (January 1, 1:22 AM.)
  
  It's the first game of the award shows' ten already ("Pick the winners": a ballot, long shots worth more, the last award that told two people apart settles a tie). What the ballots people print and the ones online do is being looked at for what to take and what to beat, and goes to both award agents (.gys/small/awards/).
- **1232** **Other award shows: video games, the Razzies and the rest.** The user, 2027-01-01: "Does the awards work for other award shows? Have you tried video game awards? Razzys? Etc".
  Our reader of a ceremony's own page, run the same morning on 48 real ceremonies of 25 or so shows: 46 came out with every award, its nominees and its winner. The Game Awards 2024, 2025 and 2026 (30, 30 and 31 awards), the Razzies 44th to 46th (10 each), MTV's, country music's, BET's, Critics' Choice, the Actor Awards, the Tonys, the BAFTAs for films and for games, the Brits, the ESPYs, Kids' Choice, the American Music Awards, the Latin Grammys, the anime awards, the Junos and others. Not tried: adding one in the app and filling a ballot in.
  - **Finding them:** the TV listings have most by name. They don't have the Razzies, NFL Honors, the anime awards, or the BAFTAs and Golden Joysticks for games: those go in by "Add '<name>' as a new show", which has to make an award show of it, with its date. Not looked at yet.
  - **Pictures of games:** none. IGDB has them free and needs an account of the user's (PLAN-award-shows.md, section 3). Songs and albums have theirs from Apple, films and people from TMDB.
  - **Too many awards:** the American Music Awards have 53, the Latin Grammys 60, the NAACP's 80. They need the cut to what's given out on TV, or what people care about most, that the Grammys need by February 7.
  - **Read badly:** NFL Honors and the People's Choice Awards come out empty (tables of another shape); the 78th Tonys' first award is called `width:50%" |Best Play`; a game's name can keep a dash at its end ("Clair Obscur: Expedition 33 –"). [M · after the ballot]
- **1233** _Live in 5.77 with 1223: what somebody leaves is guessed for them, drawn loose enough that stopping at five never wins more than its share._ **The ballot: most right wins, and the favorite shows at the results.** The user, 2027-01-01: "Should the ballots really be scored based on favorites? ... Doesnt that change the typical psychology of the game. For better or worse for casuals. Is it worth having both selections types available for the game maker or just one?" Then: "Golden Globes ballot be most right wins, with "long shots pay more" as a choice for whoever starts the game?, yes. Maybe at the results we can expose the favorite to win".
  Settled: a point each and most right wins, with no points by a name and nobody marked as the favorite while it can be filled in. "Long shots pay more" is the maker's other choice. An award somebody leaves is guessed for them, drawn by how likely each nominee is. As a winner's uncovered it says whether they were the favorite, and at the end how many the favorites got, under the table.
  Why (scoring-sim/ballot-ways.js and ballot-plain.js, four real nights, made-up people): paid by chance, the winner had fewer right than somebody else 34 nights in 100 with three playing and 49 with six. In a plain count, leaving awards to the favorite won 45 nights in 100 with six (even is 17); a guess by the chances won 9, as a casual who picks every one does. [Being built, for January 10]
- **1234** _Picked up again by the user January 2, 2027; being tested, nothing built yet._ **Reddit's comments after its access ends.** Being decided with the user (January 1, 2027): automatic, free, live and at your own pace, beside the chat. What was found and measured: `C:/Users/conor/.gys/small/REDDIT-NOTES.md` and `REDDIT-LINKS.md`, on this PC only. No Bluesky.
- **1235** **How the crowd's comments are shown, and how often.** Goes with 1234; same file.
- **1236** **How far behind a live comment is, each way tried.** Goes with 1234; same file.
- **1237** **The same, measured over a real game.** Goes with 1234; same file.
- **1238** **What takes over from Reddit's comments has to be free.** The user, 2027-01-01, about 12:30 PM: "We need a free solution. This is a must... I want something that won't end up charging me a lot (consider all the NFL games, big four games, MLB, shows, etc) that could dangerously add up." So no paid service, not even as the spare. Goes with 1234; what was tried is in the same file on this PC.
- **1239** **What takes over from Reddit's comments: two more ways tried.** January 1, 2027, 1:20 to 1:55 PM. Goes with 1234; what was found is in the same file on this PC.
- **1240** **Lobbies: the faces you pick from have no i.** Seen while trying 5.77 (January 1), left alone. Everywhere else in the app a face you tap opens that person's card, or has a small i in its corner that does; the check `tests/one-face.test.js` watches for it. A lobby's two pages of faces don't: the team you pick (`src/new/lobbies/pick.tsx`, `Lineup`'s wall) and the row of people under a question (`Question`). They draw faces with their own `Shot`, which the check doesn't know, so nothing failed.
  
  Somebody in a lobby for a show they haven't seen picks from faces they can't look up. The i should open the card as it stands before the episode the lobby plays (who they are, how they've done so far), with nothing from that episode or later. The betting pages' way in 5.77 (`<Peek snug …>`) is the one to copy. Then teach the check lobbies' `Shot` as well.
- **1241** **Somebody's picks for an episode they haven't watched: hidden in the reveal, shown on the game's own page.** Noticed January 1 while building the new reveal, left alone. The reveal never shows what somebody picked, bet or started for an episode until they've watched it: their place in the row says where they've got to, and no picks. A game's own page and the Games tab do show them, once the picks are locked for whoever's looking.
  
  Nobody can use it to win: whoever sees it has locked their own. But it's two answers to one question. Look at a game's own page (Bets, Picks, Rankings, the lineups) and the Games tab as somebody ahead of a friend, and make them say the same as the reveal, or write down why not. A game played live, where everybody's picks lock as it airs, is the case for showing them.
- **1242** **Left from asking in a couch's football watch along.** Seen while it was built (January 1, questions-build, in 5.78), each left alone. (1) People further ahead in the game aren't told that somebody behind them has asked something: left out on purpose, so nobody ahead is called back to a break they've passed. (2) On a phone that's never had the game open, in its first seconds, an answer given at your own clock can be taken as live and turned down: one more tap answers it. (3) The chip's "Call in 3rd" over "229 2nd" reads as two places at once, as "2 before yours" did before it became "Yours 3rd": the same mend. (4) In one run of three, Home kept an old score for over 100 seconds after somebody had gone live again; the next two runs were right, and nobody looked further. (5) The part of check-midgame's "gone and come back" that holds a draft can't run on that copy of the database ("Add the cast first"), so it hasn't been run since. (6) Football's questions come up about two seconds later at a break than before, since a phone first looks for what a friend asked. [S each]
- **1243** **Left from putting Salary cap into the app.** Seen while it was built (January 1, cap-build, in 5.78), each left alone. (1) The strip says "Replace X and Y" or "Fill your team up" where the page says "Pick 2 new people": one set of words. (2) In games of ten or more, a two-digit place touches the face beside it in the watch along. (3) "+8, Ep 1" touches your own face at the left edge of Tonight's season strip. (4) "Watched Ep 17" wraps at 360 on the Games tab. (5) The "To spend" sheet's numbers have no $ sign. (6) At the reveal's end Watch is the yellow one and "Replace X" is outlined beside it: the reveal's spec (section 5) says what's due should be yellow, the standing rule says Watch is; the rule was kept. (7) A lineup game with a two-line headline and something owed may run about 18 px into its headline at 412: by sums, not seen. (8) Captain, head to head, twists, questions, teams and stages aren't offered with Salary cap. (9) The Challenge 41's Episode 18 has no results on the copy of the live data (19 has), and 40's may not either: nobody in any game on it can get past Episode 17. It goes with the library's recheck (1166, 1167), which waits for the user's word. [S each]
- **1244** **Left from Take a sip's one list.** Small ones left when Take a sip became one plain list (5.78):
  - Before a season's first episode there's no way to the list from the show's "coming" page.
  - An award show's page has no way to it either.
  - With the phone on its side, the sheet for swapping a line shows three of the five others; the rest scroll.
  - On a narrow phone (360) a line of 26 letters has capitals 19 px tall, smaller than the others.
  - A later migration can drop the table `sip_taps` and the old columns `cards`, `sat_out` and `again`, with `BEFORE` in `src/lib/server/sip.ts`.
  - The watch along's own "Take a sip" button comes with the one watch along.
  - Keeping the screen lit, and sending the list to somebody, haven't been tried on a real phone.
- **1245** _Live in 5.78: Back to the show is the yellow button on a reveal's last page, and Watch the next episode is under it. A move that's due still comes first._ **After an episode's results, back to the show comes first.** "When revealing an episode I watching idk if watch next episode should be the primary button. I think the default is back to the show." January 1, 7:55 PM, on a show they only watch: the last page had Watch Episode 10 in yellow, Your GIF under it, and Back to Below Deck in small gray words. (It was the other way round till release 5.76; the reveal's drawing swapped the two.) Built the same evening: Back to the show is the yellow button and Watch Episode 10 is under it, outlined. A move that's due still comes before both. Games at your own pace said "Done for now" there, and say the same words now. (Pictures, on this PC only: 1245-1.jpg.)
- **1246** **On a phone's very first visit, Home's strip of public rooms comes in half under the fold; and your own team's game is there twice.** Seen January 1 with a real basketball game on, on a fresh phone: the first time Home opens, the strip of rooms arrives after the posters are laid out and half of it sits below the edge of the screen. From the second visit it keeps its place and is whole (`useLobbies`, `keptOpen`). And when the team you follow is playing, its game is on the screen twice, once as the poster and once in the strip; football's does the same. Left alone: nobody's lost by either, and the strip is the public side's way in, so it goes with the front page once the new watch along is out.
- **1247** _Live in 5.80: taken for the night it was on for, held back less, and Too late? to bring it closer._ **Reddit's comments a whole segment behind, near the end of an episode watched without its ads.** The user, 2027-01-01, 9:28 PM, watching with their clock right to the second: "I feel like I should be seeing more comments regarding the round table considering my view (accurate on the time in app and in video player)". Three pictures, six minutes of it. Two causes. The listing gives some episodes of that season as 90 minutes, which is how long they were on for, and others as 67 to 70, which is the show without its ads; this one said 68, so the app took it that no ads had aired and put them at their own minute of the broadcast, about 18 minutes short of where they were. Fixed on `slot-ads` (`src/lib/game/airing-length.ts`, where the schedule is read): the season's usual night says which an odd length is. On everything in the app it changes two seasons. What's left is the hold, about six minutes, which keeps a comment from coming before its moment since nobody knows where the breaks fell: "Too late?" goes in beside "Too soon?" in the new watch along, a minute closer a tap. (Pictures, on this PC only: 1247-1.jpg, 1247-2.jpg, 1247-3.jpg.)
- **1248** _Live in 5.80 for how a night ends. Left: the middle of an episode, as the user sends times for it, and the idea of a tap that says where you are._ **The comments' timing on a copy without ads, measured on real nights by hand.** The user, January 1, 2027, finishing a season without ads and seeing Reddit far behind: "1:03:38 is when it was official" and then "We could try another show I don't care about to spoil that has an active reddit thread to try to test the timings. You read the final episode thread, I tell you the video length, then I give you the video timestamp that the winner is revealed", "We could also consider the average WPM someone types after seeing the result", and "We can also do a mid point event that's dramatic and likely has a lot of comments."
  Done for two of Survivor 51's (Episodes 3 and 4, whose whole threads are on this PC): the videos are 1:04:35 and 1:04:43, the deciding vote's read at 1:02:30 and 1:02:39, and the threads first say who at 86:15 and 87:00 of ninety minutes. So two minutes are left when it's read, one short break is still to come after it, and the first comments are typed in 15 to 30 seconds. It caught a mistake before it went out: that last break counted as gone by would have named who it was 15 seconds early. The hold near the end goes by that now, and by 277 other endings of Survivor's (release 5.80; src/lib/game/watch-along.ts, scripts/dev-test/ads-hold.js).
  To do: the middle of an episode the same way, as the user sends times for it. And an idea from it, not promised: when somebody taps who went home as it happens (the watch along's next part), the app knows their exact place, since the thread jumps at that moment (16 comments a minute to 141 in Episode 3). From then on nothing would have to be guessed for them, or for anybody with the same copy.
- **1249** **From a public watch along into a couch of your own: drawn, waiting for the user's word.** The user, 2027-01-01: "the watch along should be prioritized because it's such a big part of the public side of the site (and frankly the hook into the signed in couch)". The drawing: https://claude.ai/artifact/CK6GJu3uQWMiGQSf8bjpu1 (private to them). At the end of a night in a public room, one question with the friend you came with already in it ("Again on Sunday?" with the next game, or "Episode 4 next?"), one button ("Yes, with Nell"), a password in the same spot that can wait, and then the couch opens with the night on it: the next game or episode, who's in for it, how tonight ended. Today a football room's end leads nowhere, and a show's leads to an empty Home that asks what you watch. Two people from the end to a couch: 9 taps and 4 things typed in football today and 11 and 4 on a show; 4 and 2 as drawn. Nobody you don't know is ever suggested: alone in a room of 64 you get the next game and "Send it to a friend", or "Just me".
  
  To hold when it's built: somebody who leaves before the end gets the same question the next time they open it, with how the night ended (the commonest way it'll be seen). Who came by your link isn't always your friend: past a handful it can't say "all of us", you see the faces and pick, and the spec says what somebody trying to spoil it could do with the link. At 360 x 640 with six people the yellow button must be in sight. Somebody with no password is on that phone only, so it asks once more the next time and then it's in Settings. The invite has to carry who sent it: one small field through the rooms' Worker. It joins PLAN-ways-in.md where a party becomes a couch, and replaces nothing there. On `public-watch` (rfl-nights); more pictures on this PC only.
- **1250** **The front page's first screen, airy: five drawings to choose from.** The user, 2027-01-01, about 10:20 PM: "It also might be beneficial to look at the homepage, make the UI UX more airy (airy might be more important than we think because a clutters first view can turn people off). I'm wondering if the turn any show should still show a carousel of shows but we have the airy party ui on the first page. Then scrolling gives more insights to the ability to create private lobbies, season long games, thousands of possible game types, default moments, custom, stats, the value even if you just watch (contextual information, the hivemind, social features), the value of tracking you and your friends episodes. No tacky views (careful our avatars are kinda juvenile and don't fit the theme great, might be TBD to change). Big thing is that first page panel is busy. There's a tight rope to walk of promoting the party game as the quick [hook], while also telling the user that the app is so so much more. We might need several mocks and interations to decide what's best. We can use some crafty, useful custom ui controls if need be to clean up the first page to make it more airy."
  
  What's there: the first screen has ten things on it (name and two links, headline, line, search, posters, a heading with a second line, two lobbies, Reddit's strip, two buttons, a line with a link); every screen after it says one. So the first screen is what changes. Being drawn on `front-airy` (rfl-front), brief FRONT-AIRY.md on this PC: five first screens with at most five things each (the posters as the party itself; one show filling the phone with a dial of names; a dial of Tonight, All season, Just watch; one field and nearly nothing else; one question to answer), and how the page goes on in eight or nine screens in the user's order. No cartoon faces on it anywhere. They choose, then one's built whole. Nothing live changes before that.
- **1251** **Football, polished for friends: the couch's watch along and the public room, by Sunday, January 3.** The user, 2027-01-01, about 10:20 PM: "Just make sure the NFL watch along and public is polished because id like to show it off to a few more friends." The public room's football comes first on `public-watch` (rfl-nights), handed back Saturday 2 PM ET, tried on Saturday's two real games (4:30 and 8 PM ET), live Sunday morning before the 1 PM games if both go right, else after Sunday's football as planned. The couch's comes with the rest of the watch along (`watch-build-2`), about noon Saturday.
  
  Seen in the pictures so far, being put right: the data's raw words in the paused top and the talk ("FUMBLES (Aborted) at CHI 37"); "Patriots, 2 left" for a timeout; somebody who walks in mid-drive has nothing plain to do till a break; the line that explains the points stays up to the final; the final's "6 WATCHING" in other lettering, with a hole under the points; "Back to Q1 5:15" beside "I'm at Q1 5:15" when they're the same minute; on the couch with no games riding on it, a heavy grey block that says one player's yards twice. To decide from a picture sheet: whether a private room, where a friend's link lands, gets the same page.
- **1252** **The front page, round 2: what's on tonight is up front, and the app's own screens are on it.** The user, January 1, after seeing today's page beside the calm ones: "There's also the argument of showing of some actual app UI in the front page. It can be a mix of promotional and real view plus "simulated phone"-ui" And: "We also will still need a "party game"/"public game" view so people can instantly see "oh this is on tonight let's join live and see what's going on" this applies to headlining games or competition/reality shows with a healthy reddit following that it can populate public watch along lobbies. Wether it's the home page or an easy button into a view to create a party game with friends, open lobby, or public lobby. We want that knowledge to be upfront since that could be the casual hook" Being drawn on `front-airy`: three first screens (tonight's poster, the same with the app in a phone, tonight's list), the Tonight view with "Start your own: just friends, or anybody", and the rest of the page as posters, real screens and phones by turns. They pick, then it's built.
- **1253** _Not now. The user, minutes later: "Wait this isn't an immediate app wide decision. Just in the homepage. I rather use plain real cartoon avatars than do any heavy lifting". Nothing was built. The homepage's real screens wear plain faces of the ones we have (1252)._ **Everybody's their letter on their color, till they make a face.** The user, January 1, asked whether everybody new should start as their letter on their color with the cartoon faces still there for whoever wants one: "Letter in their color. Or just very standard avatar pics of what we have (rather than how wacky it can possibly get)". Being built on `letters` (rfl-r4): nobody's dealt a cartoon; a face somebody made and a photo stay; your letter is the first choice in the face maker, and making a face starts from a plain one; bots are all the one plain robot, each in its own color. With Sunday's football if it's right. The rooms' Worker changes with it.
- **1254** **Basketball's questions on a real game, and one wording.** Tried January 1 on a real NBA game while it was on (501 answers of ESPN's, kept in espn-live-nba): a pretend room of six for the whole night, then the couch's own page through the same answers. Every question was asked, settled and paid as the plays say. ESPN was 38 seconds behind in the middle, a minute nine times in ten, and eight minutes once. What's left: a coach's challenge was won during a timeout and the play came more than a minute late, so somebody's answer had been given after it. It was given back as it should be, but for a while the row still said "We'll know this time down the floor, 10 wins 9" before it said it was too late to count. It should say so the moment it's known. Same row in football and hockey.
- **1255** _Four drawn, each standing alone, waiting for the user's pick: Ask someone https://claude.ai/artifact/WsnEEXFMrZ126QAP7a1UX5, Yes or no https://claude.ai/artifact/TVtbqfaTvQ79bMxuCvKGJ3, Flick through the nights https://claude.ai/artifact/Eq7dKy4gFG7rzAvdrMq6ZW, Open slots https://claude.ai/artifact/EDiPGi4MJuzK7T2EBjdpKF._ **The front page, round 3: what’s coming, and four designs that know nothing of each other.** The user, January 1, about 11:45 PM: "What about upcoming shows, award shows, new season of survivor etc. That could suck them into signing up and getting people gathered. The mockups you create should be stand alone and not know about others. Let's get creative rather than them all looking similar. My preferences remain. Let's see what you could do as if you were a professional UIUX designer and this was your pinacle design."
  
  What's coming joins what the page has to do: on now or tonight (walk in), soon (fill in a ballot, get people in), coming (a season weeks away: gather your people now, hold their places, and everybody's told when the cast is out). It's the best reason there is to sign up. Four separate designers have the same facts and the same preferences, each works alone, and none has seen the earlier drawings; the best of the earlier ones (A, tonight's poster) stays beside them as one contender. Each goes to the user as its own page with its own link. Nothing on the live page changes until the user picks.
  
  The dates, looked up that night: the Golden Globes January 10, 7:30 PM, CBS; The Traitors 6 January 14, 9 PM, NBC; the NFL playoffs from January 16; American Idol February 8 and the Grammys February 7, both ABC; the Super Bowl February 14; Survivor 52 February 24, 8 PM, CBS, two hours an episode, its cast not announced; the Oscars March 14, 7 PM, ABC; The Bachelor March 21, ABC. All times Eastern.
  
  What holding a place needs that may not exist yet: a lobby for a day weeks away, somebody's name kept in it without an account, and a message when there's something to do.
- **1256** **The ChatGPT bot works signed in and signed out, live since January 2.** The user, January 2, 12:02 AM: "I updated the chatgpt bot to work both signed in and not signed in, it will now fall back on error, automatically retry, amongst other things. View the changes, ensure compatibility, and deploy it."
  
  Done the same night. What their new version does: signed out of ChatGPT, it carries on without an account instead of stopping, and says so; it waits out a slow page, asks again after an error, and goes to Codex last; after enough failures in a row it puts its sign-in aside by itself. Read whole, its own three tests passed here and on the rented server, and it's been live there since 12:17 AM.
  
  - **On the rented server two settings are ours:** the browser's name stays what that machine's really is, as it was before, so its sign-in isn't met by what looks like another browser; and a sign-in is only put aside after about a day of nothing working, not after three failures. The version before is beside it; the way back is a copy and a restart.
  - **The site** (5.81): an answer given without an account reads as signed out, so the admins are still told once, with a notification and an email that say it's still answering.
  - **Are its answers without an account good enough for results?** One long question, an episode of Below Deck, asked both ways: signed out 33 things known and 4 sources, in 39 seconds here; signed in 29 and 3, in 2 minutes on the server. Both could be read by the site as they came. One episode only, so worth a second look the first time it happens for real.
  - **Left:** the copy on the user's own PC still runs the old version until they say to restart it. The browser's number on the server has to be changed by hand when Chrome's updated there.
  
  The rest of what they asked for, a test, is in the file on this PC.
<!-- thursday: new ones go above this line -->

---

## Dated

What has a day is elsewhere: Reddit's free access may end from January 12, 2027 (1107); The Traitors 6 starts January 14, 2027. The three here came with Survivor 51's season, which ended December 16.

**250. Admin's Back loops from a page opened from outside admin: mended in the code** (89dec0ea1, live since 5.1). With no page before it, Back now leaves that page behind (`leaveDeskPage`, src/new/desk/parts.tsx), so
the parent can't lead round to it. **Left:** run `scripts/dev-test/check-admin-back.js` once, which failed before and is the test, then close this. It needs a server. *(Its words as they were: the archive.)* [XS · admin]

**403. Our bot's ChatGPT, signed in, takes 75 to 105 s a question on the micro VM** (2026-12-05: about 42 s to load and prepare the page, 24 s before ChatGPT starts writing). The browser stays open between questions now,
but each still gets a page of its own. **Left:** keep a loaded page between questions. The bigger free machine was the other way, and it was called off on December 22. *(Its words as they were: the archive.)* [S · hosting]

---

## Now: small and ready

**840 to 849. Should each of these screens exist, and where?** (2026-12-23; [STRUCTURE-AUDIT.md](STRUCTURE-AUDIT.md) has the verdicts, how often each is opened, and the reasons; drawn: https://claude.ai/artifact/E57aBZ7oa5v2cFAKJDUHNj). **Answered December 23:** 843 and 846 yes, 841 yes to its aim; **840, 842, 844, 845 and 847 not picked on 2026-12-23** ("I'm not sold on more drastic changes") and still open: bring one back when something new speaks for it (the page has changed, somebody trips over it, a neighbouring piece makes it cheap).
- **840. (Not picked on 2026-12-23.) Tonight stops at last time:** what's under the recap card is whole on Episodes and Castaways; trivia to Games; one row for the talk (the talk round's). [M · redesign]
- **841. (Yes to the aim: Josie's "what to do, what's due, and where to go"; branch `games-due`.) A show's Games tab is a line a game,** the one that needs you open; three or fewer stay cards; "Quick ones for Episode 9" unfolded. Takes PERSONA-PASS 16. [M · redesign]
- **842. (Not picked on 2026-12-23.) An episode is told in one place:** the older episode page, Previously on and Results go; Episodes you've watched and Who's seen what are one sheet. Takes PERSONA-PASS 20. [M · redesign]
- **843. A face opens the same card everywhere: live since 5.10** (the user's yes, December 23; [one-face.md](design-round/one-face.md)). **Left:** *(Its build, word for word: the archive.)*
  - (a) The Amazing Race 39's 26 people as its 13 teams of two: built, waits on 903. [S · the library's import]
  - (b) A race keeps who came first and last each leg, not everybody's place. With the whole order kept (`decides: "fullOrder"`), the card counts "Place each leg" (`castCard`'s `places`, drawn and tested, nothing gives it yet). [M · results]
  - (c) An athlete's Every game doesn't open the game, as his old log did on a show's season; and two athletes can't be compared. [S each]
  - (d) Not met yet: a jury, a way back won, a season of partners.
- **844. (Not picked on 2026-12-23.) A league's week holds your games:** Week · Standings · Players · Chat; the league's Games tab goes. Changes the tabs approved on December 6. Takes PERSONA-PASS 9 and 18. [L · redesign]
- **845. (Not picked on 2026-12-23.) Who's the best of us is one page** behind the couch's name. The user says whether winning or joining in leads. Takes PERSONA-PASS 23. [M · redesign]
- **847. (Not picked on 2026-12-23.) Running a game is one page,** after the scoring round: Games you run and Results go. [M · redesign]
- **848. The small ones that need no pick:** Join and Let in on the bell's own row (PERSONA-PASS 17); one name for Get the results; a number on a draft's faces (24); one bingo card (19); faces before the filters (22); Getting it ready as one line. [S each]
- **849. The small faults seen on the way, and what nothing reaches,** both listed at the foot of STRUCTURE-AUDIT.md. The worst: the bell's "X started a poll" opens a page with no poll on it. [S · fixes]

**700 to 709. The whole app walked as two people: what it left** (2026-12-23; [PERSONA-PASS.md](PERSONA-PASS.md) has the ranked list, the scores and the proof). Create a game's own list is
[create-a-game-verdict.md](design-round/create-a-game-verdict.md), with the Games session.
- **700. The yellow button for somebody who hasn't watched yet: live since release 5, December 23** ([design-round/partway-spec.md](design-round/partway-spec.md)). **Left:** "I've seen up to…" at your own pace (each episode has its own move, and the write takes one at a time); a sport's held week looked at on a real one. The numbers beside a choice are 707's. *(Its build, word for word: the archive.)* [S]
- **701. The reveal's "Your night": live since release 5, December 23** ([design-round/your-night-spec.md](design-round/your-night-spec.md)). **Left:** a sport's week keeps its own order. *(Its build, word for word: the archive.)* [S]
- **702. The watch along's field, show and sport:** one line on how you're doing where the dashes are; what each pick is, in words; the controller opening Make a game where people look for their games; "On nobody's square · 7–7" without its quarter. After the talk's redraw. [L · design]
- **703. A sport's game on one matchup, its page: live since release 5, December 23** ([design-round/one-matchup-spec.md](design-round/one-matchup-spec.md)). **Left:** 755 to 757, and "Pick a few"'s own rule (680, 1). *(Its build, word for word: the archive.)*
- **704. A show's Chat fills itself:** what happened each episode, and one thing to answer, where there are only "revealed" lines. [M · design]
- **705. Placing bets, and replacing somebody: live since release 5, December 23** ([design-round/place-a-bet-spec.md](design-round/place-a-bet-spec.md)). **Left:** 758 and 759. *(Its build, word for word: the archive.)*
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

**740. Release 5's proof: what it left.** *(Its build, word for word: the archive.)*
- **The older start** (start-game.ts) takes your place back on a finished season too, and only the new one's Undo is mended (start-spec.ts `placeBack`). [S, if anything still uses it]
- **`first-evening-walk.js` never ends after a failure,** and the next one waits behind it for good. [XS, test bank]

**741. What fixing 740's first one left** (2026-12-23):
- **Watch from says "Skip to the result" once a held game is over,** "Jump to live" while it's on, and its quarters open as they're played, under "Nothing about the game shows until you start". The user's own journey
  (docs/design-round/spoiler-shield-journey.md), so theirs to say: one line for both ("Skip ahead · shows the score") would hide it. [XS · a question]
- **A team's row in search goes from "Started 8:15 PM vs Bills" to its next game as a held one ends:** the server picks the next game (sports/find.ts `nextGame`), not knowing who holds what. [XS]

**745. Home by cards and Home read in full disagree about a finished own-pace game** (2026-12-23, found by cards-proof.js). Watched to its end, the cards say you play on no more; the full read says you do (me/home/route.ts `gameOut`'s
`plays`, from the stored state). The cards are what's served, and are right, so it's met only when they fall back. [XS]

**882. The structure audit's small faults** (docs/STRUCTURE-AUDIT.md on branch `rfl-sports-l6`'s; gone through 2026-12-23, `after-5.5`). **Done:** the new Home's big number and "The season in numbers" open the season's own stat pages, under Castaways, not the older "Show stats"; the tour's last words say
where it is (Help, under your picture). **Already gone from the code:** "Nothing hidden right now", "With the couch" over nothing but Playing alone. **Left:** the poll's push goes with Talk's 853; the rest are on screens the user is being asked about (On TV, Couch points and the shelf, a face's card, Tonight).

**747. A few checks still ask for what's gone: what's left of it.** Most were mended December 24 and 25. *(Its build, word for word: the archive.)*
- **Failing alike on 5.9:** check-flashes.js's `hub-show` (a poster on a couch's Home) and the loading words it counts as a flash on Home and Settings; check-every-screen.js's `welcome`, `welcome-guide-end`, `games-your-moves`, `reveal-sam` and `toast-quiet`.
- **Mended in part:** check-new-notify.js passes to its last part, where the ask on an iPhone doesn't come (on its own it does, so the check leaves something behind); check-describe-wait.js: dropping the connection never catches the ask, and See it isn't tapped in time (check-start-a-game.js has See it working).
- **Mended, not run since:** check-sports-finals.js's Inbox line. **Still to run:** check-hub-sport.js on hub-i-world.js (it needs a dev server).
- **The hourly job goes red once a day, at 4:14 AM:** its sweep of the old live-preview server (reminders-waivers.yml) gets a 402, Vercel being paused. Take the step out, or let it fail quietly. [XS]

**743. Twenty screens at random, read as a grandma would** (2026-12-23, after release 5.1; the pictures are on the PC that took them, .session-loop/r5/look-bots/g). Sixteen of the twenty said plainly what they were. Put right:
"show at the lock" (now "once it starts"), "1 team is short in Fantasy league" ("1 team has an empty spot in"), and a cast's "Watched Ep 4 · 10 to watch", whose dot began its second line. Left:
- **A game with secret roles opens its Players on the first challenge's numbers** ("Shared the reward 2, Contributed to money earned 15,000"), where every other game's opens on what it counts. [XS]
- **A Survival pool's Players says "Picked 1"** and nothing of who or when: "Picked by 1 of you" would. [XS]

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

**622. Lane 7, the 14 kept tiles on every view: what its parts left** (the redesign lane, 2026-12-21 and 22, all live; no cell of the grid is open but a sport's own). *(Its build, word for word: the archive.)* By part, newest first; the code may have moved, so look before building:
- *Part 21:*
  - Hockey's auction was proved by the engine's tests only: ESPN gave no leaders for the NHL that night, so nobody has looked at its sheet with numbers. `draft-rooms-shots.js --only=bids --league=hockey/nhl`. [XS]
  - A category or roto league's auction has no prices of its own: castValues scores by points, and there are none, so every price is an even share and computer players bid flat. [S · cast-values.ts, the sports lane's]
  - Soccer's tile stays held until its sheet has been looked at (eleven places, one of them any outfielder). [S]
  - A player's card says "On nobody's team · 0" in the game before it has started, on every sport's draft. [XS · cast-sheet.tsx]
  - At 320 px a long name is cut in the players' list (every list of players: pick-list.tsx PlayerRow). [XS]
  - Keepers with a sport's auction: the engine counts them; the sheet doesn't show their places as taken. Nothing offers the two together. [S]
  - With no numbers, Fill it for me bids the same on a kicker as on a running back. [XS]
- *Part 20:*
  - The market's slide says "Team up $15 from $100" and never what moved it (carried from part 19). [S]
  - At 320 px the matchup's reasons are cut ("Receive…") and the other games' records stand a word a line (carried from part 19). [S]
  - Your profile, Backstage's lists and a game's invite still mark a game by its kind's colour, not its own. [XS · game-mark.ts knows only the show that's open]
  - The order in Draft settings is faces with no names; the page behind it has both. [XS]
  - Who's seen what says "Watching Episode 6 now" for anyone whose watch along is open, before it airs too; Tonight waits for it to be out. The fixture put them there; a real one can be early by minutes. [XS]
  - A cut after a night nobody went home, set to skip it: the next one is still said for its own window. The engine agrees. Not shot. [XS]
  - Not shot: twelve on a couch where several watch together (one clock for all of them); more than twelve.
- *Part 19:*
  - **How you'd have done last season, alone:** "25 points" has nothing outside your own season to stand beside. A finished game of the same kind by the same person is the comparison; it needs a read that finds it
    (the hub's: the speed lane's files). [M]
  - Alone, a pool's My season shows its run as squares, not who you picked under each; the picks are on Picks. [S]
  - Alone, "My answers" and "Answers", "My bets" and "Bets" read as one thing twice (the cold read). "Past answers" is a rename of a tab four people use too: one rule for both. [S]
  - Alone, a finished row on Home whose game holds no yardstick says "Final" (best ball, questions, bingo): the hub's read has no nights to say the best of. [S · the speed lane's files]
  - The market's slide says "Team up $15 from $100" and never what moved it. [S]
  - "Who wins immunity? It didn't happen" on a night a tribe won it: nobody won it alone. [XS · the question's words]
  - "Start Jelly, bench Eric" under a set lineup doesn't say it's advice. [XS]
  - A draw or an auction's people hear when it's done, but a draw's set time is told only by its deal. [XS]
  - Scores' plays in the watch along's "Also started" still count someone cut before the night (from the code: no frame). [XS]
  - At 320 px the matchup's reasons are cut ("Receive…") and the other games' records stand a word a line. [S · with "The other games on Matchup" below]
- *Part 18:*
  - "Every pick" cuts "SHARONDA" on a night of two picks (game-page-parts.tsx tile labels), at any size. [XS]
  - Bingo's Cards says "No line" over a full grey line (two of you have to say it happened), and doesn't say who's missing because they're behind. [S]
  - The season grid of couch teams goes team by team with no heading between them. [XS]
  - The other games on Matchup say each record in words over three lines ("2 wins, 2 losses, 2 ties"). [XS]
  - A pool's end card shows lives (1, 1, 1, 1) where points split them; the line says so, the faces don't. [XS]
  - "Compare tonight with" on the door offers the seats beside you only; with twelve there's no way to the leader. [S]
  - Bingo's and Weekly Calls' ends wait by watching; Weekly Calls is settled by what the couch says too, and isn't waited for. Not decided. [XS]
- *Part 17:*
  - A captain nobody picks stays nobody: a default (the best starter) would be a scoring change, the user's word first.
  - The top scorer's twist on the next episode isn't said on Home or the Games row (it's sealed till the lock; the page says who chooses). [XS]
  - A trivia round's "+1" beside "Trivia on Ep 5" can read as a point won; Ep 6's round and "Ep 5: +1 point" sit on one card. [XS]
  - The bell's long rows about bingo lines, one a person a night, bury the rest: group them by episode. [S]
  - Not shot: 200% text, 320 px, nine people or more, a game at its own pace with a captain to pick, six or more starters to pick a captain from, a sport's lineup with a captain.
- *Part 16:*
  - The gap to the next place up reads as the gap to the leader ("3 behind Riley", Jordan leading): the card names the leader too; Home, the Games row, the page's plate and the
    watch along don't. One rule for all of them. [S · every view]
  - "Finale next · " begins every card on the finale's eve. The section could say it once, as Home's band does. [XS]
  - Games that owe a move aren't first in the list (24 games, 11 moves: the first view showed two that owe nothing; the strip above says what's due). [S · the order is
    games-shape.md's]
  - The strip for someone behind wraps before its dot ("2 to set / · Weekly Calls: …"). [XS · Tonight's]
  - A game's page still says the couch teams' tie as a win where the teams finish level; the card says "Tied 1st · The teams finished level on 102.75" (from the code: no frame). [XS]
  - Not shot: nine people or more on a card, 200% text, 320 px, motion, a solo player, a card in light mode.
  - scripts/dev-test/walks/glance-app.js and check-season-said.js read the opened card's new words; neither was run (they need glance-world.js's world).
- *The merge of release 2 and lane 8:*
  - (The couch's game that ranked and the team that "finished tied 3rd" on the Games tab's card: done, part 16.)
  - Someone who only watches reads "Riley and Sam tied · 110.07 points" on the end card of couch teams, over "Won by 11.7 points" (reveal-slides.tsx podiumsOf
    names a team only for someone in the game). [XS]
  - A watcher's game page asks for the twist and the roles and is refused both (two 403s: game-page.tsx, useLeagueTwist and useLeagueRoles). [XS]
  - The pool's run chart on a season of 20: "Ep 17" runs into "Ep 20" under the end slide. [XS]
  - One claim, two words: "Choose by Tue 8 PM" on Home (hub/sections.tsx) and "due Tue 8 PM" on the Games sheet (couch/start-game.tsx). [XS]
  - walks/glance-app.js looks for a goals game's old card on Scores (`[data-card-strip="played"]`); it's `[data-goals-night]` now. [XS]
- *Part 15:*
  - "You win if Mike wins" on the finale's eve, on Home and the Games row.
  - A draft that opens by its set time rings nobody (only whoever runs it opening it does: push-events.ts notifyDraftOpen); the due move and the reminders cover it.
  - The top scorer's twist is a move only on the game's page (action-items.js has none), so whoever has to choose isn't told on Home, the strip or by a push.
  - The finished row's place beside the winner's name ("Riley won with 6 wins · 3rd") read as Riley's place to one reviewer; Home's second move sits under rows
    that only wait.
  - The other two draft rooms still mark a chosen face in yellow (WallTile `selected`) and say "waiting for 2 more" where the auction names both.
  - live-games.ts doesn't pass `wins` to endHowOf yet, so the watch along's end of a head to head says only who won (lane 8 has it, at the merge). Done at
    the merge with release 2 (2026-12-22), and in modules.ts glanceHow, which the Games tab's card and Tonight's finals line read.
- *Part 14:*
  - A bounty on the finale's eve and a secret role once it's out have no frame.
  - "12 episodes survived" on the eve, "5 in a row" mid-season and "13 right in a row" at the end: one word for a run (the shared lead words: every
    view).
  - "33.5 points to go" and "44 points to the finish" in one game: the race's lead words shorten by length (leadWords).
  - The first finale row can still wrap ("Finale next · 30.5 points to the finish · Jordan needs 16.5").
  - "Waivers ran" is still what someone who hasn't revealed reads, in a sport.
  - Couch teams' margins keep two decimals at the end ("By 26.25 points").
  - The bench in a game that counts episodes ("starting Mike would've won you Ep 12") isn't worked out: points games only.
- *Lane 8:*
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
- *Lane 8:*
  - At the merge with lane 7's words: pass `cutOut` to firstNightWords in live-games.ts; the chip and the ladder then agree on ties; a shared
    place's "with Sam" on Pool Party's line becomes theirs. Done (part 4 passes it; the words came with the merge).
  - "You and Riley and Sam tied for 1st" (modules.ts lifeWords) should be "You, Riley and Sam"; a tie at the top says a green WON on the chip.
  - Couch Cup's finale draws 33 and 33 as 2nd and 3rd: the engine splits them on something the ladder never says.
  - The benches are still a row a person in every lineup door (the PFD check: fold them into one line).
  - Not shot: a bounty paid on the night (the season's real votes gave none a gain), 200% text, a solo player, nine people or more.
- *Part 13:*
  - The bell: a pool with two picks a night names only the first ("you lost a life / Jelly went home" about someone who stayed). Lane 8's
    slide-rows.ts poolPicks and leftWords name both: use them once grid-8 is merged (push-events.ts, the night row's pool branch).
  - "You win if Mike wins" on the finale's eve (BACKLOG 576).
  - The couch's win shows two of its faces.
  - The page and the watch along still say "Your winner: Mike"; Home and the Games row say "Your pick to win" (told to lane 8).
  - Confidence picks' night in the bell says "Alexis, your 1st"; lane 8's slide says "Your 1st went home" ("1st at what?"). Take it in
    sheetNightWords and delete lane 8's `ranked` lines in answers.ts revealAnswers.
  - Injured reserve: a seat out of the playoffs can still drop a player there (passed to the sports lane by the main session).
- *Lane 8:*
  - A market's week by week isn't on the game's read (only now and the episode before), so The Market shows totals.
  - Not shot: a winner with an uploaded photo, nine people or more, 200% text, a sport's season, a pool the whole couch lost.
  - Two level on lives at the end by a tie-break say only when the last of them went out.
- *Lane 8:*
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
- *Part 12:*
  - An end told late: a game that ended at an earlier episode and was never told is told at your next reveal (question games made before
    this part, once).
  - Tonight's final cards say a race and a knockout were won "by 3.5 points"; the bell and Games say "reached 50 first", "last one
    standing" (the Tonight build's card: it should take endHowOf).
  - The bell's sheet opens short while it loads, then grows; hold its height.
  - Waivers: a finished game keeps its tab, and the chosen tab can sit under the edge's fade; the blue dots on the tabs read as "do
    something" (the cold read).
  - Matchup doesn't name the semifinal on its own card ("Ep 12 · You and Alex").
  - A new screen's frame for "Missed the playoffs", a tie from outside and a couch loss: unit cases only.
- *Part 11:*
  - The mark "Learned" (Survivor's rulebook short for "Learned of an idol or advantage") says nothing alone: the rulebook's own short name,
    the desk's to change.
  - "Final" is the last round, a finished game's tab and any settled week's stamp on Matchup (the Ep 12 semifinal is stamped FINAL).
  - The page's finale week says "Ep 13 · Next" while Ep 13 is playing at your clock ("Playing now").
  - The season grid's key never says what a dash is, and "Champ" replaces the winner's seed.
  - Matchup: both sides with the same starters could fold as the door does.
  - The row's first line sits tight under the chips on the watch along (every game's row; the held height).
  - A feed line of five people is cut before its verb ("Carter, Eric, Mike, Sharonda, Th…").
- *Part 1:*
  - The rows all weigh the same: two that hurt ("Rivals: you lost to Riley by 2 points", "Couch Cup: Carter went home") sit among
    "still 2nd" rows. Ordering the bell's new rows by how much happened, or folding the nights where nothing moved, is a layout
    change for the bell as a whole (the check's one choice; not taken).
  - A game in stages' own night (its slide is the overall's): not told yet; a stage's end is.
  - Knockouts' cut and Secret Traitors' roles have no frame (the witness night cut nobody); unit cases only.
  - Head to head's record names zeros in one row ("0 wins, 2 losses, 2 ties") and drops them in another ("2 wins, 2 ties"):
    glance.ts recordWords, every view.
  - The bell's before, final and end cells for the team games (the start, "Finale next", the end card's line): frames needed.
- *Part 2:*
  - A game in stages' Overall slide has no night of its own (its parent isn't a team game to nightOf): no "+6 points", no news.
  - The Market (a whole team bought at auction) draws none of your team on its slide; Outlast's faces are the only whole-team look.
  - A player's scoring on the slide says what scored and what cost; the moments worth nothing aren't drawn (player-scoring: P).
  - A game that ended before the episode (a race won, Knockouts down to one) keeps its old slide ("Still 1st · 2 points ahead of
    Jordan" beside seats that are out); the bell says nothing for it.
  - The bench's pass and "Same lineup": a game whose lineup was shown on an earlier slide shows faces only, so its own bench pass
    (Guillotine's, Secret Roles') isn't said on its slide; the bell still says it.
  - A seat cut from Knockouts gets "You're out / Cut after Ep 4" in the bell at every reveal after; quieter would be once.
  - Bench-left, claims and cut-line at the final and the end, and stages, race at the final: no frame shows them yet.
- *Part 3:*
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
- *Part 4:*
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
- *Part 5:*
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
- *Part 6:*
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
- *Part 7:*
  - Home's plate row for a sport held by the spoiler shield: "Season league · Starts Ep 1" three weeks in (the hub's standing reads a
    held season as before the start, and lifeWords says "Ep" on a sport).
  - The repro's scripts (sports-cats-live.js, sports-cats-world.js `--games=season`) come with the sports merge.
- *Part 7:*
  - The castaway's sheet from a Your team row leads with their whole season (31.5) where the row says 22 for you: a "22 for you ·
    started 8 of 10" line, each episode tagged Started / On your bench / Not yours.
  - Castaways once over: "Season so far" says "Whole season"; a finalist's tag ("Finished 2nd", not the boot's "Ep 13").
  - Waivers once over (a sport's): "This season's moves" (broadcast caps) is louder than "Over · no more moves"; group the moves by episode.
  - Points-race (mid, final P): the scrub, an episode tapped on the race showing the standings then.
  - Folded options at archived: Knockouts' cut-line and still-in, an auction's budget (W5's kept board), stages, race, teams: not
    shot this part.
  - Rivals' grid: the "Playoffs" cut label sits in dashes above a seat that missed them.
  - The witness's W1 move log (the demo builder's "trade" entries) names Danny, whom alex's lineups never held: a fixture fix.
- *Part 8:*
  - The lives chart (PoolRuns) can't tell 2 lives from 1 by its fill (the cold read).
  - Pick Two's faces have no names, and a night's tap opens one pick (the critique).
  - Nothing on the page says a second pick going home costs a life (Rules does), nor what a lives pool's points are for beyond "the
    tie-break".
  - W7's winner row keeps "Lost a life Ep 13 · mulligan Ep 4" (the latest) beside Your picks' "Lost a life Ep 10 and Ep 13".
  - The castaway sheet's "22 for you" line (part 7 (2)'s leftover) not taken: the sheet is shared by every game; its own part.
  - Weekly goals (objectives, weeks-won) and head-to-head picks: still no witness game (their page cells stay M/P).
  - Pick Two's "doubled" is now the small line's style (done in part 9); its faces' names stay: a night's tap opening its two picks,
    each with a first name and its own points (the main session's note on 046-a6).
- *Part 9:*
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
- *Part 10:*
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

**332. Score it says when the moment happened, and a new time picker for the episode** (the user, 2026-12-02). Score it's save has its time with a slider (PLAN-watch-along-split.md, W4). **Left:** *(Its build, word for word: the archive.)*
- **The episode's own time picker** (Set where you are, SetTimeSheet): a free text field that opens the letters keyboard, so you hunt for the colon. One control for both places: a number pad with the colon put in, minute and second wheels, or a scrubber with ±10 s, preset to the likely answer. Look first at what 5.70 did to the clock (the length somebody types is now their clock's).
- **When it happened on Calls' What happened? too,** and changeable after on a result's line.
- Through impeccable at 390, with a mis-tap and Back walked. Checks: check-community-scoring.js, walkthrough.js. [M · watch along]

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

**328. The engine step: a show call.** Steps 1 to 4 are live ([PLAN-show-calls.md](PLAN-show-calls.md)). **Left, its step 6:** computer players, over/unders, the pool, the push and the morning notice; the research prompt's words wait on the user's look. Weigh it against the user's later word (nothing scored on a show without data to score it: PLAN-show-nights.md). *(Its build, word for word: the archive.)* [L · engine · shows]

**329. Make a game for shows: the screens.** The live view, its doors and before-you-start are live. **Left:** the chat line, the recap's and reveal's Calls tonight, the push and morning notice, the episode page; Score it's Calls waiting shortcut and its count; Tonight's "N calls from the couch's night" for somebody behind; the journey's paths as walkthrough.js scenarios (Back after Start leaves the live view for Tonight). Same caution as 328. *(Its build, word for word: the archive.)* [L · UI · shows]

**331. The episode thread's word** (the user's idea, 2026-12-02): read a show's live Reddit episode thread with the ask-AI bot to
tell what happened and when, to suggest (then settle) calls and give research an episode's timeline at its end. docs/PLAN-show-calls.md
step 7: measure on kept threads first; Reddit's terms first. Waits on the user's three answers. [M · engine · shows]

**330. Today's before-the-episode pieces** (Call it, couch polls, the Prediction sheet): whether Make a game replaces them is the
journey's open question 3; until then they stay. [S · decision]

### Watch along on a show: the next round (the user, 2026-12-03; to hash out later)

Ideas the user listed after Survivor 51 Ep 11's and The Challenge's watch alongs, not yet designed. Design work goes through
docs/DESIGN-PROCESS.md (Intent, Perception-First Design, Impeccable) at 390 and reaches the user as a screenshot story.

**334. An idle screen in the watch along.** The watch along keeps the screen always on. After a while with no touch it should go
to an idle screen: mostly black, one gray button to wake it. Saves the battery and doesn't light the room. [S · UI]

**364. Calls fitted to what's next at your point** (335's step 5; starts after the main session merges `calls` with `fixes`). For now picks from the many offers
by the segment coming up at your point and who's in danger (named at a segment, votes read), not the rulebook's order; and the
screens 335 reaches that weren't walked with the new kinds: the push's words for a head to head (it doesn't name the two), the
episode page's calls, the calls-before sheet. [M · engine + UI · shows]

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

**307. Stale checks (noticed in 306's run).** check-sports-couch.js looks for Settings' `[data-setting="hide-sports-scores"]` (gone
with the settings redesign) and fails on a `/api/me/league-art` 400 from its world. check-sport-week.js too (2026-11-30): its sheet's
"Start a game on" rows (Make a game replaced them, step 4) and the card's Show the score (the eye and the sheet, 306). check-sports-couch.js also fails "a hidden game's bug opens its sheet, held"
(2026-11-30, on 54ec3f11 and after: the bug opens the game's sheet since then). [S · checks]

**311. A touchdown pool's move says "Lock in your draft picks" (noticed in round 15).** A pool picked in private (not a draft in turns)
reads as a draft on This week's Your move, the game's sheet and On the couch. Its words should be the pool's ("Lock in your pick").
[S · sports]

**300. A draft's words don't follow its fitting (noticed in the walk).** Fitted to a small pool, the game-night draft's gallery card
says "2 players each" while its setup says "everyone drafts three" and the Games tab's tile "3 players each". Read the count from
the fitted spec. [S · sports]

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

**503. The visit's budget is in milliseconds of this machine's CPU, which moves by half from day to day.** Found 2026-12-18 by the review
of PLAN-settle-once step 3: the same code's own read (`CARDS_HOME=off`) cost 5,483 ms for the visit against 3,938 the day before (open
Home 1,858 to 2,859, the show 1,343 to 1,953), so cards' run (3,829 and 3,907) was over the ceilings (3,712; the show 2,047 and 2,203
against 1,739) with nothing changed on those steps. Other lanes' servers were up. cpu-visit.js should carry its own control (the same
visit on the build before, or today's read beside it, as the review did by hand) and judge the ratio, or run its passes interleaved
with the control's. Who: the next cards step, before it rewrites the ceilings. [S · checks]

**297. Stale since the sports-polish rounds (noticed 2026-11-29, the league page redo).** check-sports-couch.js: "Settings: Sports
scores too, on" fails, and a 400 from /api/me/league-art counts as a page error. [S · checks]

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

**489. check-new-watch-along.js is behind the watch along's redesigns: mended and passing whole on 2026-12-25** (747's run of the old ones). Kept open for two it raised: what holds the screen on for more than 4 s after Close with no wait showing, and whether others' marks belong on the watching bar. 5.39 and 5.70 changed those screens again, so its next run says what's left. *(Its build, word for word: the archive.)* [S · checks]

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

**1190. A look before the warm-up reads its list loses a card's other parts to the foreground** (noticed 2026-12-19 by the cards lane, in
the second review of the rebuild fix's cold start). A release makes every kept card stale; the warm-up reads its list of them 5 s after
the start, once it's quiet. A person whose first look comes before that (Caddy hands the server the requests it held through the
restart) has Home's making keep each of their running cards with Home's part alone and this engine: keptParts never merges a part of
another engine's card, and the warm-up's list asks only for another engine's or format's cards, so it never sees them. Their hub then
makes those cards' hub part in the foreground (on a copy, one core: the hub's `21 cards, 5 made`, about 1 s; a look after the list is
read, the case the review found, is made again by the warm-up: `0 made`). Nothing shows wrong, it costs the first hub look a making.
Fixes to weigh: read the warm-up's list of stale cards at once as the server starts (one query, before the bundle loads the engine;
cards.ts's ENGINE from a light module), or have a keep over another engine's card note the parts it dropped for the warm-up to make.
*(520 until December 31, 2026, a number two items had.)* [S · server, if the warm-up's line or the first `[timing] hub` after a release shows it]

**542. A card a read only joined is recorded made in `asked`** (the third review of the rebuild fix, 2026-12-19, a nit; the cards lane
left it for later). home-cards.ts:78 records a card in `asked` as made even when this read only joined another request's making, so
sheetsKept skips asking again at a moved mark. Record only what this read's own making made (a joined card: not `asked`), with a
cards-misses.js case of a joined card at a moved mark. [S · server]

**1191. The warm-up drops games and episodes from seatless cards while a season's game is live** (the third review of the rebuild fix,
2026-12-19, a nit; the cards lane left it for later). cards-warm.ts:135 removes the sports, games and episodes parts from every card on
a season with a sports game being played, but a seatless card's games and episodes parts don't read the feed there, so the warm-up
leaves them for the first look to make. Leave out only the parts that read the game live for that card (homeList's `partsLive`), with a
cards-misses.js case of a seatless card on a live season. *(522 until December 31, 2026, a number two items had.)* [S · server]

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

**388. Manage this game's Invite card names the preset, not the game.** _Live in 5.71: it says the game's own name._ A game started from the gallery's Salary cap (named "ZT Salary
Cap") says "Invite people to Weekly Lineup" (its preset's name) on Manage this game (check-recommended.js's cap-settings shot). Name
the game as its header does. Through impeccable (clarify). Noticed by 234's check, 2026-12-04. [S · UI]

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

**617. The gallery pass and short games: what's left after parts 1 to 3.** Built and live; most of what it left is done or in 618. *(Its build, word for word: the archive.)*
- **Call the finale early when fewer are left than N:** with three left and early 2 it locks as the next episode starts, so the sentence reads "before the last three episodes" on a game of three. Its sentence was mended 2026-12-21 (f86838cf); look once that it says "before it starts" there.
- **Ways to play it on a sport's tile** and on a Play it again game: not shown. Decide once a sport's catalog is cut (618 says the same).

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

**601. The type scale: what's left after the twelve decisions** (taken and applied 2026-12-20, 7e442cba; docs/design-round/named-styles-inventory.md, "Settled"). *(Its build, word for word: the archive.)*
- **Radius and control heights' lossless rename** (PLAN-design-system.md, step 1's second half) and their place in the ratchet.
- **ShowArt's fallback name is always 30 px,** so five callers' 11, 14 or 15 px never apply (src/new/ui/show-bar.tsx and its callers). The table's long number that never shrinks (game-page-parts.tsx) was the other one found; check whether the scale settled it.
- `npm run lint`'s older error, react-hooks/purity in src/new/show/lineup-sheet.tsx (an impure call during render), and four warnings. [M · design + code]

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
- **723 to 726. A tap made with no signal: live since 5.20** ([PLAN-lost-signal.md](PLAN-lost-signal.md), "Built" and "Ten holes"). *(Its build, word for word: the archive.)* **Left:**
  - **725** A pick before an episode's lock, tapped in time and sent late: it would be fair, and it reaches past the watch along (the plan, "A pick before an episode's lock"). Written down, not built. [M]
  - A result scored with no signal isn't in Tonight's list until it's in: only its toast says so. [S]
  - **724** **A football call's question and odds still come from the phone** (looked at on December 31; rooms of strangers have code of their own, `rooms/src/room.ts`: enough phones have to agree on a question, each checks it against its own plays, the room's clock closes it, and lateness is held to) [M · a couch's calls]
    - `makeOf` (src/lib/server/sports/midgame.ts) takes the question and the odds a phone writes, within limits: "At least 1 point by the end of the game" at 33% was taken four times of four. The server should ask only what `promptsOf` would.
    - while ESPN refuses the server no call ever closes (`hadAt` knows nothing), so nothing's late and nothing's refused.
    - somebody whose mark says they've seen the episode can still answer one of its calls by hand, for a point (`actOnCall`, show-calls.ts).
    - the app's clock set ten minutes behind with the television on: own pace, and known. A clock of one's own still gives any moment, by hand.
    - *(Its words as they were: the archive.)*
  - `check-talk.js --game`, "late in the third", wants one of Reddit's comments standing by itself. When a friend's line happens to be the last there, they're all folded above it, which is right, and it says "0 drawn". It should take a folded row as well. [S]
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

**600. Everyone gets a face by default, unique on their couch: live; the faces themselves are now the ones you make (5.22).** **Left:** the reveal's plates and the chat draw the faces (Avatar) but weren't shot; the bell and the push carry no faces (words only); TinyFace (16 to 18 px) keeps initials by decision. Once a CC BY style is ever used, its credit line. *(Its build, word for word: the archive.)* [S · design]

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

**1188. A sport's shared-team game at your own pace runs its waiver weeks on the season as it stands.** A show's don't since 2026-12-25 (branches `levers` and `levers-3`): none has weeks, and a move is made at its own person's episode and
counts from their next (`AsYouGoLogic`; docs/design-round/replacements-build.md, slices 2 to 5). Left: a sport's (slice 7), where a seat that's behind and swaps someone has the move logged at the league's latest game. *(130 until December 31, 2026; a show's half, done under that number, is in the archive.)* [M · engine]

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

**861. Weekly Calls past the season's last episode, behind:** open until it's watched, and Home doesn't list them (calls.ts callsMade reads the next to air). [S]
**862. A sport's player who's behind gets "Ep 9 waivers close at 8 PM · Reveal Ep 9 first to claim"** six hours before a week runs, though adding and dropping is optional and an optional thing is never a push (the user, 2026-12-23); and a sport's week isn't an "Ep". A show's went on 2026-12-25. With a sport's own round (replacements-shape.md, slice 7). [XS · sports]
**863. At your own pace, a draft that's yours to start, or a team still to pick, isn't on Home:** the show's strip, the Games tab and the game's page all say it first (pace-plate.tsx), Home lists nothing (runnerItems and playerItems leave own pace out) and says
Watch Episode 1. Since 2026-12-25 that Watch asks "Pick your team first?", so nobody loses an episode by it. [S]
**865. Out of a pool without having seen it:** the strip offers the next pick, Home has stopped asking, and the app takes it. One of them tells; both should go on asking till they've watched it. [S]
**867. Home ticks "All set for Ep 6" for somebody whose only game asks nothing** (an Outlast team between its draft and its finale): asksOf says "each" for a draft with a finale question (action-items.js, hasDraftQuestions). The strip says "Nothing to do". Its answer is kept on cards, so their version goes up with it. [S · games-due]
**875. A lineup's reminder and the picks' come as two pushes** when a sport's season league and its Pick'ems lock at the same game (lineup-pushes.ts, pick-pushes.ts): one for them all, as a show has. [S · games-due]
**876. A lineup's problem is told once a week:** an empty place told on Monday isn't told again before Sunday's last lock (lineup-due.js `toldIn`). Once more on the last day it can still be fixed? [S · games-due]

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

**484. The watch along's games behind one line: live.** **Left:** the push. Noticed there: check-sport-live.js failed seven lines with or without it (mended since: 747). *(Its build, word for word: the archive.)* [S]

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

**432. E5's screens: a season's suggested moments (2026-12-07; the plan's decision 28).** *(December 31: the routes are there and no screen calls them; flags.ts and SUGGESTED_MOMENTS are gone, and Start a game has been built again, so its offer wants drawing afresh.)* The engine and data are built:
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

**476. A game's rules, skimmable: live** (the user, 2026-12-13). **Open:** a slate's Game-night draft (from the league's season, not one game) still says "all season"; the game page's first-visit sentence and a league's sheet show the short sentence but no table. *(Its build, word for word: the archive.)* [S · sports · words]

**475. The hub's speed pass: live (2026-12-13), then overtaken by [PLAN-speed.md](PLAN-speed.md) and the kept cards.** Neon's always-on and the function region went with the move to our own server and Neon's Launch plan (HOSTING.md). **Left to look at, if they still stand:** a held game on Home says only "Started", never "Final · not seen", until shown; `home`'s `sheetMoves` (a read per sheet) and `headers+moves`; `preview-trace-check.js` fails before its trace checks ("fantasy should be previewable"); a bigger split of the script every signed-in page carries. *(Its build, word for word: the archive.)* [S each · speed]

**474. The bar bet: a game on the game on the TV, in seconds: live** (the user, 2026-12-13; story https://claude.ai/artifact/7BMNrkpBZYtotyLMNQkkWK). **Open:** choosing who's told (a tap on Start's "Tells 3 who watch it"); "X is watching the NFL this week" in place of the per-game presence line; Your teams rows repeat a team followed in two leagues, and a team on now shows as its card and its row. *(Its build, word for word: the archive.)* [S each · sports]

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

**472. Projected points: live for the NFL** (the user, 2026-12-13; src/lib/sports/projections.ts). **The user's call:** Sleeper's projection endpoint is undocumented and its terms are non-commercial, so it needs a licence, or another source, before the app charges anybody. **Open:** the NBA (Sleeper has it, one row a game); MLB and the NHL have no free source (our own season averages, labelled as averages, are the fallback); the Games tab, Home and a player's sheet; an Actual span for this week so far, and the Projected · Actual switch in the watch along's players table (live-players.tsx). *(Its build, word for word: the archive.)* [M · sports]

**471. One matchup, made your way (round e3x, the Game-night draft): live.** Story https://claude.ai/artifact/8z3ge1g7n3rW25q5QzF7Cr; papers docs/design-round/e3x-*.md. **Left, with why:** a halftime push (it can only go to seats who've shown the score); the draft list's "–" while the shield holds last week (the provider's earlier answer fills it in production). Everything else it listed as open was built by 2026-12-13. *(Its build, word for word: the archive.)* [S · sports]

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

**469. The NFL lineup on the sports tape (round e3n): live 2026-12-12.** The tape and its base are in docs/E3-PLAYTHROUGH-GUIDE.md, "Sports"; what it taught is [SPORTS-NOTES.md](SPORTS-NOTES.md); the user's six answers (an honour window per sport, Yahoo's rule on blocked kicks, drafts in the preseason, playing alone with computer players, Week 1 filled from the draft, Week 17 counts) are built. **Listed, not chased:** *(Its build, word for word: the archive.)*
- a seat behind at its own pace is shown no last result on its first view; the guillotine alone gets 2 computer players (a league of 3, cut to one in two weeks);
- the bench's head below the sheet's first view; seeds said twice (`(1)` beside `Seed 1`); `Patriots D/...` cut on the matchup's narrow column; the season grid's note naming dashed squares where none is dashed; the swap choices' kickoff cut beside their points;
- the draft room's rows before the season say no team (`TE` alone); the Players tab says ESPN's `PK` for a kicker. [S each · sports]

**466. The betting pool (round e3b): live 2026-12-12.** A bank of 500 and 100 bonus bets an episode, no limits by default, split bets on. Stories https://claude.ai/artifact/5opvdaRQZx92gW6CEwbxv5 and https://claude.ai/artifact/C67BowTxjDt8c5vAfehpE6; papers docs/design-round/e3b-*.md. **Left:** *(Its build, word for word: the archive.)*
- **The build's:** the typed-game grammar (`game-words/order` lists start 100/500/1000 and "At zero" always; `manual.js` says neither `most` nor a fixed payout: its prompt is at its 50,000 cap); the campaign generator makes no bank with bonus bets, a limit or a fixed payout; "A stake on a guess" shows nothing selected for a fixed payout and overwrites it when tapped; a night that locked while a strict seat was behind reads "no bets, bonus bets lapsed" afterwards; the sports pools (`sp-bank`, `s-bank`) and Prop bets keep the old bank until their own round.
- **The review's, not chased:** the reveal's beat as a row a bet; "What happened" never says whether an idol was found; the standings grid's "0" for four things; alone still ranked outside the game page; a seat waiting on others at the end; the Games card's chase line after a seat's season; the other seats unnamed in the season graph; the sheet's head not pinned; the strip's "All set" with bonus bets unplaced; Manage this game's "Prediction Sheet"; Start a game's bet rows without their payout; the Saved toast over Your moves' row.
- **Also open:** the Drive-by's Final never says it never bet; "Questions · points", "pts" in the chase line, `50.0` on the watch along; the watch along's Tonight without tonight's bets; pushes for bets; Start a game's ledger words. [S to M each · shows]

**465. Outlast (round e3o): live 2026-12-11,** approved (story https://claude.ai/artifact/892Gc5YBhtDMPGuT2uKY3r; papers docs/design-round/e3o-*.md). **Open:** Tonight's catch-up card and strip for a seat behind ("Before you watch · All set"); a finalist under My team's Went home; pushes for the call; the call sheet's head and a winner's Stats; Tonight's "GAME · EP 14" after the last episode; the Games tab, hub and Share after the season; a "what's still possible" strip; the watch along's race board; a broken tie shown as one (two rows on the same points at different places say nothing of why). *(Its build, word for word: the archive.)* [M · shows]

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

**462. What the E3 packs don't carry: closed 2026-12-11** but for these, kept as notes: a sheet's own scroll past its first view (a lineup sheet); and strict's Manage page said Ep 1 is open "until Wed 8:00 PM" while its sheet said "locks Fri 1:14 PM", unexplained. *(Its build, word for word: the archive.)* [S · checks]

**461. The Fantasy league's review on look frames (round e3f): its broken items live, the rest partly overtaken by the redesign** (2026-12-11; .ui-atlas/review/e3-fast-looks/review.md; docs/design-round/e3f-*.md). Look at each on today's screens before building. *(Its build, word for word: the archive.)*
- **Open from the round:** the reveal's ending line in the caption face (capitals, wraps); the Games tab's row has no waiting line and calls a provisional week "best"; Nudge for one seat still to play and not another; a move skipped at the reveal's end still on the strip, not yet shown; "took 1st in the finale" and the best night said twice; the blind draft's reveal gives two people one orange (no LookProvider there); a short lineup's warning says "No lineup for Ep 11" while the strip says "2 of 3 starting".
- **Asked for most:** a waiver pickup lands silently on the bench while it outscores the starters; the finale never named on its eve or in the reveal button, with no stakes line; a short lineup saves on the same yellow "Save" as a full one, with no reminder of empty spots; the Games tab's chip says "Lineup set" with replacements owed; the draft card says "0 of 5" after Back while the draft holds 3; the "Bench someone first" toast; the nudge preview's wrong episode; solo still says "1st", "everyone" and "first come, first served"; "Weekly Lineup" for the game's name, "1 pts".
- **The watch along:** nothing says where tonight's points come from or what each starter can still earn; "1st · 0.0" reads as the season's place; solo at own pace says "the couch"; the computer player is nowhere; strict's Start sheet shows no game line. [M · shows]

**460. The move sheet for a seat behind in a game played together: fixed 2026-12-11** (dock.tsx). Left for a design round: the lock time said twice (the subtitle and the row). *(Its build, word for word: the archive.)* [XS · shows]

**459. Faster E3 runs: live** (`look --mark`, `run --from`, `plan [--go]`, e2e-serve.js; docs/E3-PLAYTHROUGH-GUIDE.md). Left: (4), the season by writes and the browser only for the human path, now the smallest gain (an episode plays in about 15 s). *(Its build, word for word: the archive.)* [M · checks]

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

**452. The Survival pool's design list** (2026-12-08; .ui-atlas/review/e3-lives/review.md). Round e3p built items 1 to 3, 5 to 8 and 10, and 4 in part (458 has what that round left). **Left:** 4, the pick (the page's six faces may not hold your saved pick; "never" under every face before results; the sheet's Save lit before a face is chosen; the strip's one-item list instead of the pick); 9, Start a game (the setup never shows the lives or the buyback; strict's Start lands on the Games tab, own pace's on the game page; "Survival Pool", the base's kind, in a strict toast). Start a game has been redrawn twice since: look first. *(Its build, word for word: the archive.)* [S · shows]

**451. What round e3r left** (2026-12-08; docs/design-round/e3r-check.md, "Open"). Its three calls are answered and built ("Seen it?" on a strict night, 9aac8c14). **Left, listed by its one check:** *(Its build, word for word: the archive.)* Tonight's order (the strip under the ruler, above the episode card, as e3r-spec.md §1 has it; today the Start card sits between them before the first episode); the ruler's faces (four at one tick stack with a "+1", neighbours overlap at the end: progress.tsx Ruler); the grid's PTS column of 0s before results; reveal.tsx's 94 font sizes off the type ramp and one overshoot easing (a type pass of the reveal); the waiver pick sheet's range slider (two candidates fit above Save). Watchers' own "Seen it?" still sits under the Start card. [S · shows]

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

**442. A sport's Start a game: what's left of B5's last look.** Start a game itself has been built again since (5.23), and most of the list went with it. **Left:** SportPick under the spoiler shield opens with every player
folded and a white Pick / Stats switch (look first). **Stale checks:** check-player-spans.js and walkthrough.js still tap `[data-make-door]` and `[data-open-row="start-game"]` as they were. *(Its words as they were: the archive.)* [S · sports]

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

**420. Two leftovers of Survivor's merge in the catalog.**
- Two halves' square still says "One game to the merge, one after" on shows without a merge: `say()` only swaps nouns
  (BACKLOG 142).
- The points multiplier's stage control writes "merged" when a page has no stages at all.

Also seen: tests/gameplay-campaign.test.js failed once in a parallel full run; it passes alone and in two other full runs.

**410. Guillotine's words and its game disagree.** Its effort line says "Choose who plays each episode", but its count is your best
4 of 4: everyone counts, nothing to choose (start-gallery/bases.json). The team control shows it honestly ("they all count").
Decide which it is: a lineup (3 of 4, the effort line's), or everyone counts with an effort line to match.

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

**143. Title card polish.** Start's toast stays off the title, the setup sentence stays until the first result, the week block's seven type sizes come onto DESIGN.md's ramp, and the show bar's faint backdrop title
doesn't run under Home. One Impeccable pass, checked at 390. Its Start a game half went with the older wizard (537b52e65, December 25). *(Its words as they were: the archive.)* [S · show]

**144. Made-for games: what's left.** Check each hook against its spec at make time (lives, length, what scores), and drop or
rewrite one that disagrees. Make a season's library by itself after its setup research (one queued desk run), not only from the
desk's button. Then a sport's season. Done when a newly set-up season has a library without a tap. [M · wizard]

**401. A sport's Describe, when it gets a screen: the same way back after a dropped connection.** `/api/sports/game-words`
(team-words.ts) has no screen yet. When one reads it, give it what the season route got on 2026-12-05: the `ask` id from the
client (ai-jobs.ts runJob makes one), openAsk keeping the ask under it, and a GET by that id (game-words.ts askState), so a phone
that slept through the wait still gets its game; check with scripts/dev-test/check-describe-wait.js's steps. [S · wizard]

### Games and Start a game's first card: what's left (2026-12-23, branch `games-page`; 710 to 722)

- **712** Four words on a sport's older setup screens: "Before each of their games", "Your season" beside "Game 1", "Who wins" said twice on a matchup's, and a saved game's name cut.
- **713** "The show's calls" (two calls an episode) never says on the card what the calls are about: its questions are made when the episode airs. Say who writes them.
- **715** The points under each face are the show's scoring's, and stay so after somebody changes what a moment's worth (the card says whose they are). A data lover would want them to follow.
- **716** The show's Games tab for a couch with nothing on it still offers "Weekly Lineup" in a white button (tonight's older empty card): use the first card there.
- **718** Tried on a machine the live one's size (2026-12-23; HOSTING.md, "Games played back for the wall"): it holds. Left: look at `scripts/server/status.sh` the first evening it's live, for what a container can't
  show (the real core's burst), and at `journalctl -u gys-app | grep what-ifs` for any kind that says it stopped.
- **719** Somebody who joins from further back can't pick until they've caught up. If it happens much: let the seat start where they are and play the earlier episodes against the results in.
- **781** Head to head with an odd number of you: the dial doesn't say who sits out a week, nor who you'd face first. Say both where it's turned on.
- **783** **A page for each family of games, in the Games hub (tabled by the user, 2026-12-23: "until we have proper bandwidth").** "we can have a landing page that is kinda like this homepage for each gametype family, so it highlights what's possible ... Probably belong in our Games hub." Fantasy league, survival pool, betting your points, pick'em and the rest, each played on a show you watch, its switches flipping in front of you (lives, pick two, a captain, one man and one woman) and its true count beside them (scripts/count-games.js), ending on Start it with what you left switched on. Build it from the front page's ways to play (src/front2) and the dial's block (src/new/couch/start-range), once both have settled; familiar games first, never bingo. [L · design first]
- **791** (S) "Same again?" after a room's game: today the letters are done and the host starts another. Drawn in the guests lab (`again`).
- **792** (S) Cloudflare's own check for a person before a room can be opened (PLAN-guests.md, "Use up the day"): it needs a script of theirs on /play, so the page's rule would have to let one more address in.
- **794** (S) "Match your TV" set by the game clock on your television (clock.ts momentAtClock has the sum): kinder than tens of seconds, wrong when the clock's stopped. It asks once now, after a minute and a half, whether the phone's known first.
- **795** (S) On the field, a play whose words the log can't take apart ("Direct snap to ...", "reported in as eligible") is cut to fit in a room's column (src/play/room/night.tsx plainly): the play log itself shows it whole (src/lib/sports/football-log.ts).
- **796** _Live in 5.74 with 1126: no long quiet left at halftime or in the 4th quarter._ (M, waiting on you) **The long quiet in a game: 33 minutes in the middle one of 25, round halftime in most and in the 4th quarter in the rest** (guests-shape.md, "Is it a good game?"). Three ways, drawn: a trivia question at each break nothing's asked at, for the crown and no points (33 to 20 minutes; the 4th quarter's 26 to 14); the lobby again at halftime (with the breaks, 17; by itself hardly any, 31); one last question at the two-minute warning. Recommended: the breaks and halftime. Twelve questions a game stays as it is. **Half-time's is built** (the user, 2026-12-24: "Yes trivia halftime"; branch `halftime`, [halftime-trivia.md](design-round/halftime-trivia.md)). What's left: the breaks, and the 4th quarter's quiet.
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
- **911** The options sheet of a season with one game can't say that its team's season has a Scores switch of its own. [XS · words]

### Found while the redrawn pages and a league's Games tab were joined (2026-12-24; 920 to 947, 943 on `matchup-519`; 912 to 919 are the coming-back lane's)

- **920** Ten people picking on one game in the same second wait on each other for good, and with them everything else that needs the database: `sports/calls.ts`, `asks.ts` and `own.ts` each hold a connection while they wait their turn and then ask for a second one, and there are ten in all. Nobody's near ten today. The week's picks had the same and wait outside now (`sports/week-picks.ts`): do the same for the three, and look at every other `pg_advisory_lock` that asks the pool for more inside it. Before any room or public game with many people. [S · server]
- **921** New Blood has four people out twice, once in the wrong episode. Right: two in Episode 2 and two in Episode 4 (names in the library's notes, never here). A desk correction, or its library file. [XS · data]
- **922** What a league's Games tab still wants: an off-season that's more than one line over an empty page; the big days by name (Christmas, the Super Bowl, a series between two teams); a watch along with a game on it as a card in the three places the design gives it. With 899 and 900. [S · design]
- **924** The terms page is a stand-in that says so (`src/app/(new)/terms/page.tsx`). It wants real words before anybody pays or plays from outside the couch, with the small print's (who we aren't, whose pictures they are). [S · words, waits on the user]
- **927** Whoever runs a game at its own pace is asked for the results of the episode they're about to watch: "Fill in Episode 7's results, before you watch" stood first on a newcomer's Home, on a season with none in (`action-items.js`: `paceReach` is one past the furthest mark, for the reveal to have something to open). Where nobody but a person can bring them, ask once they've watched: they know what happened then, and nothing's spoiled. Look at the reveal with none in yet. [S · game]
- **928** With nothing kept on the phone and no signal, Home says "Loading your couch…" for as long as it lasts, and never that there's no signal. It comes back by itself a few seconds after. [XS · words]
- **929** Somebody new who comes by a link waits about 4.8 s here (nearer 10 on a busy PC) between "That's me" and the picks: an account made, the game joined, the page read, one after the other. Time each, and draw the picks while the account's still being made. [S · speed]
- **930** A pool somebody plays alone ends on a nearly bare page: no field to be placed in, and nothing that says how they did against what was likely. It wants an end of its own. [S · design]
- **932** A game at its own pace tells everybody in it how far each person has watched, somebody who hides that in Settings (Who sees what) included. Say so where it's hidden, or hold it there too: the end of [PLAN-ways-in.md](PLAN-ways-in.md) on branch `ways-in`. [S · privacy]
- **933** Tonight's Stats were seen twice as empty grey boxes in pictures at 412 px. Find what they were waiting on, and draw nothing till there's something. [XS · look]
- **934** `tests/cards.test.js` ("0480's way back") fails now and then when another run is on the same database. Give it a season of its own. [XS · tests]
- **938** `check-new-show.js` has fallen behind the app: five of its lines fail on what's live (your moves' rows, the next episode's page, a box on the episode strip, a game's Rules button, Up next). [S · checks]
- **939** `check-every-screen.js` brings up its "toast-quiet" screen by tapping a face, which opens that person now: tap as `check-phone-widths.js` does. [XS · checks]
- **940** The first opening of a league's Schedule and Games after a restart took 6 s on the live server (December 24, 3:53 PM: /api/sports/calls, laps and screen, all behind a season's stats asked of ESPN, `readyLeague` stats=2702). Make it in the quiet, or don't wait for it. [S · speed]
- **941** _Live in 5.71: a sport's game started alone is live, like any other._ A sport's game you start with nobody else in it is made at your own pace, and nobody's asked: Start a game stopped asking when it was built again (537b52e65, December 25), but `paceOf` (src/lib/game/start-board.ts) still takes `alone: "own"` from start-game.ts `runs`. The user (December 24): "shouldn't they
  always be live? At least with sports right?" **Left:** make it live there too, picks locking at the start and scores kept by each person's own switch. Branch `sports-live` (2890189d0) did it for the older Start a game and never went out: read it, don't merge it. *(Its words as they were: the archive.)* [S · game]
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
- **955** The app closes itself (the user, 2026-12-24): built on `closed-app`, live since 5.20: it opens where you were, with what was in your hands. **Left:** a real phone's try; whatever a phone does of its own accord (956). Checks: `tests/resume-page.test.js`, `scripts/dev-test/check-watch-reopened.js`. *(Its build, word for word: the archive.)*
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

- **892** The question's list of trusted sites starts with the Survivor fan wiki, which refused all 41 tries from a Claude reader (TV Insider all 30): put what can be read first, and drop what can't for that reader. [XS · research]
- **893** The library's readings: one whole reading by Sonnet 5.6, then one round on its blanks only, each question asked once for the whole cast; a blank never overwrites an answer (`ask-only-gaps.js` on branch `compare-readers`). Whether the bot's own runs on the site gain from the same second round isn't tried. [S · library]

### A league's Games tab: found on the way (899 to 901; 2026-12-24, branch `league-games`; docs/design-round/league-games-spec.md, 9)

- **899** A football game picked twice, alone and on the week's sheet, counts twice in Your picks and on a friend's own page (`src/new/sports/results.tsx:126 to 137`). Help me choose's record (`src/lib/server/sports/pick-record.ts`) counts it once, but takes the two as equals and counts a quarter's "Who wins" as the game's: on the user's couch it says 7 of 12 and 10 of 19 where it's 9 of 15 and 10 of 18. Have both count as `src/lib/sports/couch-picks.ts` does: a game once, the week's sheet over a single, the whole game's winner alone. [S · with the table]
- **900** Joining one game on one matchup puts a team's whole season on your list of what you watch: the game is made on that team's season, and `couch-joins.ts:839` follows it (`follows.ts:19` followLeagueProgress; its row's `following` is on by default). That's the eighteen "shows" the user saw on a friend's list. Keep the mark and leave `following` off for a sport joined that way; settle what to do about the rows there already. [S · server; ask before touching anybody's list]
- **901** The scoring lab's still page can't be built since 5.7: `new.css` opens with an `@import` (`src/app/(new)/new.css:3`) that isn't found from `globals.css`'s folder, where `scripts/dev-test/scoring-lab-static.js` compiles the two together. `league-games-static.js` takes the line out; do the same. [S · a check]

### Talk as one conversation (2026-12-23, branch `talk-round`; 850 to 859)

The user picked C, one Chat for the couch ("Chat Ill take your rec"). **The build's order is [PLAN-talk.md](PLAN-talk.md); its slices are what's open.** The design: [design-round/talk/intent.md](design-round/talk/intent.md) (what's true, the hard questions, the columns, trying to spoil it), pfd.md, shape.md; the lab `/welcome/talk-lab`, or with no
server `scripts/dev-test/talk-lab-static.js`.

- **850** The build, in six slices. 1 to 4 are live (5.8, 5.13, 5.21). **Left: 5, answering, and 6, the notes** ([PLAN-talk.md](PLAN-talk.md)). *(Its build, word for word: the archive.)* [L]
- **857** "Show the score" on a held game you're watching as if live does nothing in its league's Chat (league-chat.tsx): the recording holds its talk whether the score's shown or not. Its tap should end the recording, as the watch along's Skip does. [S]
- **858** The night's ask moves the moment anybody writes (`room_versions`), so a phone's traffic says something was just said, never what. Only worth it if a couch of strangers ever uses it. [S]
- **859** (tonight.tsx NextEpisode) While an episode is on air, a night planned for an earlier one isn't on Tonight. (The rest of 859, buttons moving on the watch along's start and on Your clock as late reads came in, is fixed on `lost-signal`: the ways in stand at the phone's foot, check-start-still.js.) [S]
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

- **778. Somebody who leaves and comes back: live since 5.20** ([PLAN-returns.md](PLAN-returns.md), "As built"). **Left:** look again at the library's seasons held for it (The Circle 8, Love Island USA 8, Beast Games 3, All Stars 11), each with its comeback named in its rules. The library's research is stopped by the user's word of December 25. *(Its build, word for word: the archive.)*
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

**590. The sports lane's leftovers** (lane 6 of the game-type plan, 65 parts, December 19 to 22; every part is live, and so are the mid-game calls drawn in the middle of it, whose leftovers are 643). Each part's own log, with its small "noticed" lines and the exact files, is in the archive under this number: read the part before touching its screen. *(Its build, word for word: the archive.)* **What was still open at the end, newest first:**
- **The end and the recap:** the reveal's ladder leaves you out past 6th on a sport's slide (the redesign's fix came with its merge: look once); the recap opens on Plays with the couch's games first and the plays under them, and its Plays and Stats are offered twice; a champion's W–L in the season's table stops at the playoffs, under squares that count them; a season over leads with a large "You" and says who won small; the watch along at a final says the score twice and the place four times.
- **The bell:** walked off with the clock running, your games stay where you left them, but the bell still tells the final once that clock would have reached it (places.ts `behindOn`): should it wait too?; a Squares pay held for somebody's own clock is never pushed later (the bell has it).
- **Categories and roto:** the final week's stake is below ten pairs of names on its page, and not on the watch along's chip; head to head at its final on the watch along; best ball's and roto's doors at the end say who won and nothing of the team or the categories.
- **Doors:** a season's picks (Head-to-head pick'em) and a lineup's page take no notice of `?on=`: they open on the season, that game nowhere on the first view. A Head-to-head pick'em's page says "Its results count once it's over" mid-week where the watch along says "Down 2".
- **Behind live:** the game's page says only "Score hidden", never how far behind; the shield's open eye means both hidden and Show; a week's Pick'em counts every final you've seen, not only those over by your moment; a held page says "Wk 11 and 12 are waiting for you" while Week 12 is still on.
- **Words:** "Who wins the 1st half?" on the lists, "Who scores more in the 1st half?" on the page; most-yards calls say "under way" on the lists with no number; "More than 44 points?" is answered "Under 44.5" on a league's Games tab; How it plays for a team's game opened from a league page says the league's week; baseball's AVG and SLG read 0.300; the draft room's header says the matchup twice and cuts both; string-only surname sites (game-glance.ts answerOf, leaders.ts short, this-week.ts, plate-parts.tsx).
- **Not shot:** a mid-week reveal of a week's picks; a shared place on a chip; the bell at a final for somebody behind; the lineup sheet's bye on a real roster.
- **Data:** College football's list can't say who sat, so its questions settle as before; ESPN's NHL table has no blocked shots or hits; a star ruled out after somebody answered settles as 0 yards, so "or fewer" wins (676 mended a player who never played: check this one against it).
- **Checks:** check-sports-couch.js `--api` fails 3 cases (the Eagles' schedule count, the computer player's pick, "sports live by default"); check-own-pace-lock-in.js waits for a card the redesign removed.
- **Parked by the user (the big four first, tours later):** tennis's bracket settling as it goes (branch `park-tours`, d6935da9), a live view for tennis and for golf, starting a season of a tour's tournaments (parts 24 to 27). [S to M each · sports]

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

**578. Lane 2's leftovers** (the redesign lane, 2026-12-20; decisions.md "Lane 2, part 3"). 4 and 5 are done. *(Its build, word for word: the archive.)*
1. **The finale's scenarios, an engine step** (l2-shape.md §F): "Finale · you win if Jenna wins", "nobody can catch you", "you can't
   catch Jordan" need what one episode can still score for each seat (its people still in, the rulebook's most a moment can give, a
   captain's and the finale's multipliers, a pool's one more pick). Nothing bounds it today, so no view says it (first views never
   guess). The words are ready (modules.ts lifeWords `winIf`, finaleNotice). [engine · after the lanes]
2. **Objectives' witness:** the fixture's picks score nothing on a card of moments, so W15 is a lineup won by episodes won; objectives'
   ticks wait for lane 5's witnesses (W8 to W13). [L5]
3. **A bye on Rivals' My team** still shows "Ep 6 · your lineup · Locked" with three starters and the watch along's chip "Cristian 0 ·
   Eric 0 · Jelly 0" for an episode that doesn't count for you (the critique's first issue; the plate now says the bye): "You sit out
   Ep 6 · Next: Ada, Ep 7" in the lineup card's place. [L2 follow-up, or L6 with the Season league's bye]
6. **Standings by the game's rule** (the critique's question): head to head and weeks won still show "Left on the bench" in points;
   head to head's record column ("Won · lost · tied" over "2–0–2", A4) and "points for". Whether Standings is composed from the win
   rule is the user's (lane 2's story names it). [the user]
7. **Cards kept before `weeks` and `sidePoints`** read a weeks-won or teams game as before until they're made again (no real game is
   either; no CARDS_FORMAT bump). [the cards lane, if a real game ever is]
8. The race swatch beside the total may read as a minus sign ("— 21") for some; kept as the sports lane's canonical part (named in the
   story for the user). [the user]

**575. A game's page by type: what piece 6 left, after the lanes took most of it** (2026-12-19; docs/design-round/games-intent.md, -shape.md). The line graph, everyone's bench, Outlast, the draft board, the pools, the peeks and the lifecycle were built in lanes 1 to 5. **Left:** (3) Shape's motion (the pick's lift fading in, the swap's rows trading places by FLIP) and its white blocks elsewhere (CAPT on a face, the ×N badge); (4) not shot: a due lineup, a pool of 18 or more or on lives, 7 or more Scores rows, a used face's tap, a failed save, large text. *(Its build, word for word: the archive.)* [S · redesign]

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

**573. Home: what piece 4 left** (2026-12-19; docs/design-round/home-*.md). Home has been redrawn twice since (4.1 and 5.10), so most of this is about a page that's gone: look before building any. *(Its build, word for word: the archive.)* Still worth asking: (1) ticked faces for who's done the move (Home needs who did each move from its read); (3) the Scores sheet by day; (4) a game filed under two seasons as one card, and a team's game named by the league's week; (7) On the couch's same-kind lines joined, never your own; (12) "Zt Scf's whole schedule" re-cases a name; (13) check-new-episode-games.js's two "Commercial break" steps and walkthrough.js's `[data-playing]` steps; (15) a watcher's end lines in the bell and the champion plate's watcher form; (16) the strip's tag names the first move's episode ("EP 5" over an Ep 6 pick). [S each · redesign]

**572. The watch along's overview: what's left** (2026-12-19; docs/design-round/wa-overview-*.md). 5.39 polished all five kinds since, so look first. *(Its build, word for word: the archive.)* (1) The person sheet's "Yours in Lineup League (starting)" line and "Score it for Aaliyah"; (3) a changed chip keeps a quiet dot until you next look, nothing buzzes, your people stay at the top (the user's answer); (4) going home played on the rail; (5) sports: the "+1.5" on its chips, your player underlined in the field's result line, the scoring play as a card in the chat, "Your games didn't load"; (6) a door settling on a row's edge; (7) the header's clock ("15:21 · Your clock" read as 3:21 PM), the bar's dot read as a playhead; (8) a tribe call still open after its stage is scored; the "COUCH" chip beside the "Couch" filter, and "2 of 4 still in" against the page's "2 of 3". [M · redesign]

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

**295. A follow made by Start a game before the fix (2026-11-29).** Start a game on a team's sheet followed the team's season
as it opened, so backing out left a follow the couch was told about ("started watching Chargers, 2026 season"). Fixed (/api/sports/add's
`follow: false`; starting the game follows it); follows already made that way stay until unfollowed. Ask before removing any in
production. [S · data · ask first]

**253. A game that's on, said in its own sport's words (A1, PLAN-sports-couch.md; what's left since the scores strip went with the older Home, 2026-12-25).**
(a) Games you play (`/api/sports/mine`) are your sports seasons' linked games from two days back to two weeks on: a slate Pick'em's later games show
as each becomes the season's next. (b) A1b: baseball's inning, outs and bases, hockey's power play, soccer's minute and red cards, each as its season
starts. [S–M · sports]

**254. The league follow's leftovers** (2026-11-22, the sports couch's lane; PLAN-sports-couch.md). Most is done or decided. **Left:** (b) a soccer league's line shows its season ("2026-27"), not a round: a round needs every fixture (league-now.ts); (g) in check-sports-couch.js's browser the hub's sports reads stay open past 30 s from the guide step on (the dev server's ESPN fetches, most likely); (h) your team changes only order and words: the couch's table by team and rivalries will use it; (m) the shared game row on the guide's Sports, and the two-team form on a team's schedule (the user's named choice in B2's story); (p) a solo player's Games tab waited for C4: check it since 5.50 (Games works with no couch); (s) whether a fantasy game's chat shows inside the league's room, after a real Sunday watched (the one Chat, 5.21, may have answered it). *(Its build, word for word: the archive.)* [S · sports]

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

**1189. A held player of a team that's out scored in the Divisional Round, once.** check-sports-through-playoffs.js failed once
(2026-11-21): in the season game through the final, Harrison Mevis (the Ravens' kicker in the recording; the Ravens aren't in the
stand-in's Divisional Round) had a stat line in that week. He's in no playoff box score of the stand-in, so where the line came
from is unknown. The bots' draft differs run to run, so it shows only when he's drafted; the next run passed. The path is the
slate's season game, which the scope step (sports/scope.ts) doesn't touch. Draft him on purpose (a check's seat holding him), read
episode 20's statLines and follow where his line comes from. Found while checking the scope step. *(233 until December 31, 2026, a number two items had.)* [S · sports]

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

**423. A week's Pick'em, informed picks: what's left after round 21** (2026-12-06; the journey [design-round/week-pickem-journey.md](design-round/week-pickem-journey.md)). *(Its build, word for word: the archive.)*
- A team in the folded Matchup opening its schedule. The couch's picks at kickoff: not reviewed on the watch along, and no push at kickoff ("You and Riley split on Eagles at Jets").
- **On real data:** ESPN's injury statuses beyond Out, Doubtful, Questionable and IR (the NBA's day-to-day); long names at 390; a week of 14 to 16 games. Rank this week's statuses ahead of IR, or put IR in its own fold (17 Dolphins listed, most on season-long IR).
- **The Players tab** has no injuries (Conor looked there first in 21a).
- On real rosters, check the headshots' crop in the plate's 4:5 face. [S · sports]

**424. The couch quieter, a league's front page organized: what's left** (2026-12-06; the journey [design-round/couch-quiet-journey.md](design-round/couch-quiet-journey.md)). The user said "Looks good continue" and it's live. Left: the one-tap sports starts (Play this week's games, a tile that starts at once) have no Just me; (h) "Fill in your sheet" is the engine's wording for Pick a few and a one-game Pick'em (254 a's family); (i) a game-kind icon on a row. *(Its build, word for word: the archive.)* [S each · sports]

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

**427. Sports scores held by default: the spoiler shield, live since 2026-12-07** (2877eaf0; docs/design-round/spoiler-shield-journey.md). **Left, or noticed:** *(Its build, word for word: the archive.)*
- (g) The hub's held tile keeps the eye and its sheet: two taps to Watch along, not the card's one.
- (h) Standings are held whole while a game in the window is; the journey's "through the games you've seen" is still a server step.
- (i) Checks that assumed scores live by default (check-sport-week, check-sports-couch …) need `hideSportsScores: false` where they mean live.
- (j) A game watched live counts as seen on this phone only (localStorage, 4 days), not yet on the account like a shown one. [S each · sports]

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

**275. The engine gaps Score it needs: built but for Big Brother's rulebook,** which is in the library as a draft (library/big-brother.rulebook.json). Its review should make these fixes: the Power of Veto Competition is everyone's, not only the nominees'; the Veto Meeting's pickedBy is the Power of Veto Competition; the eviction takes part `atRisk`; the Nomination Ceremony's 3 holds only in the Blockbuster phase. Then review its moments at 390 on the desk's rulebook and points, the reveal and the person sheet (1183 takes Big Brother's scoring too). A15's live calls are 179. *(Its build, word for word: the archive.)* [M · research]

**278. Community scoring's screens: live** ([PLAN-community-scoring.md](PLAN-community-scoring.md)). **Left:** Bingo's card and row; Already watched it? Show the results while the results aren't in yet (the button waits for them); a start before airtime doesn't lock your moves once it airs (the countdown's start should lock at airtime); Left the game as one chip where a show has several ways out; the offline "sending" state (5.20's tap with no signal may cover it: look); from Tonight's two episodes, the arrival runs about 0.9 s against 0.65 s, the darker chapter starts below the first view for players, two in-step rings breathe while live. *(Its build, word for word: the archive.)* [S each · watch along]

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

**831. Build the picked Scoring page: Big numbers** (the user, 2026-12-23; docs/design-round/scoring-spec.md, "The build, in order"). Release 1, seeing it, is live since 5.7; release 2, changing the points (Reset, Clear all, No negative points, points saved with a name, who's done a moment), since 5.13.
**Left: releases 3 to 6;** with release 6, 837. Of step 5, points saved with a name are built (832), but a saved set doesn't carry its own moments. "Yours have done it 9 times" (833) was drawn and isn't on the page. *(Its build, word for word: the archive.)* [L · create + show]

**834. Ask whoever runs the game to change something.** One tap from Scoring puts a line in the couch's chat. New. [S · chat]

**835. Our AI's suggested points for every moment, as one more choice under Pick another set.** Today's What scores on This season's rules (accept, adjust or decline each); not drawn in the round. [M · show]

**836. Points by position, and a bonus at 100 yards.** Fantasy players expect both; the engine has neither, and the exact table has room. [M · sports engine]

**837. "Rules" and "How it plays" where release 1 of Scoring didn't go.** A sport's game still says How it plays (its list and its ⋯), and the desk's read-only Games tab a Rules button; both become How to play with release 6 (a sport's points in plain words). [S · sports + desk]

**838. See why adds up an episode, not a season.** A bounty, a handicap, a game's own questions and a secret role's points count in the standings beside an episode's, never in it, so in those games your episodes added together aren't your place's number, and nothing on Scoring says so. One line under See why where a game has one ("Bounties count on top of this"). [S · show]

**839. A pushed page doesn't hold the keyboard.** Every page pushed over another (`ui/page.tsx`: How it works, Manage this game, Scoring) says it's the only thing on screen, but Tab can walk into the page under it, and closing one doesn't give the focus back to what opened it. Found by Scoring's critique; the sheets do both. [S · shared]

## Waiting on you

**249. A game's people vote on a change to its settings** (the user, 2026-11-20; first filed as 231 on branch results-settle,
whose number master had already used, so it never reached this list). A general control, not a one-off: when a running game's
settings would change (its scoring, waivers, its span, anything a maker can change mid-season), its players can be asked: a short
vote with the change, what it does to the table, and a deadline. Majority carries; the maker breaks a tie; the change's default
holds until the vote ends, and everyone is told the outcome. Settings Round 3b built the first case only (a new moment
mid-season: moment-votes.ts over stage_change_votes); this widens it, on the couch's polls rather than a second vote system.
**Open for you:** which changes ask by default, whether a vote binds or advises, and who may start one. Recommended: only
scoring and span changes ask by default; the vote binds; only the maker starts one. Through the design process. [M–L · engine +
design]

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
- **183. Rotate the Neon password.** Unrotated since it was pasted into a chat on 2026-10-18. *Recommended: yes, any day.* HOSTING.md's steps ("Rotating the database password") have to be put right first: they name Vercel, and
  since December 17 the site reads it from its own machine's settings (`/etc/gys/app.env`), then a restart; the GitHub Actions secret is still the second place.
- **16. The bot's fallback on the PC.** Production asks the VM first, then bot-home (the PC). Looked at on December 31: the PC's bot does start by itself now (a scheduled task at sign-in), but no tunnel program runs on it, so
  bot-home can't reach it and the fallback isn't there. *Recommended: drop the PC fallback, keep the VM, add a second free VM if episode nights back up, and make HOSTING.md say what's running (its Cloudflare tunnels row names bot-home as if it were up).*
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
- **322.** The night's awards in the couch's chat (318's round 3, [game-compare.md](design-round/game-compare.md); the user, 2026-12-01:
  backlog): once an episode's results are final, a card a game posts to the couch's chat with the awards its page shows (the night's
  best, the call only one made, a miss; a pool's ended streaks; who called it), as Sleeper's weekly awards and Yahoo's recap do.
  Hidden from anyone behind until they reveal that episode. Needs its own design (where in the chat, how often, its push words).
- **315.** Leaders for the sports not mapped yet: the NHL (its by-athlete categories), college football and basketball (hundreds of
  teams: page sizes), soccer; a field's or a card's places come from its results (plan's "a sport as a rulebook").

---

## Ideas (not planned)

**1024. Bots that play like people** *(the user, 2026-12-25; the full idea and its rules: the archive)*. The keeping's built, nameless, and on since December 31 (1112, in the list for Thursday; PLAN-guests.md, "A record of a night"). **Left:** the bots that use it: each dealt one way of playing for the night, its picks drawn from what people really picked at those odds, mistakes included, finishing first no more often than a person would; and the public lobbies' seats (PLAN-lobbies.md, "Later: seats with real picks in them"). Where: `rooms/src/night.ts`, `src/lib/server/nights-played.ts`, `src/play/computers.ts`. *(Its build, word for word: the archive.)*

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

---

## Found December 24 to 28

Open ones that were written under Closed, newest work among them. Same rules as Next.

- **971** Start a game's Who's playing says "Bots", and the line under Start "2 computer players": one word for them (the user says bots). The page Community and saved games is still in `bold-sheet.tsx` (level `community`) with nothing that opens it: take it out. [XS]
- **972** A show's Tonight badge can be one short for up to a minute: Home's list is kept a minute, and a waiver week that some other read opened meanwhile is on it only at the next one. The games read says when it was the one that opened it (`settled`, use-show.ts), and nothing
  else does. Seen only in check-new-shell.js, where the first look at a new season opens the week. [XS]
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
- **1192** Two on one couch who chose the same color: in a game the second is drawn in another one, face and line both, so two lines never read as one, while Home has them as they chose. Their own color everywhere, or the game's? *(1030 until December 31, 2026, a number two items had.)* [XS · the user's call]
- **1031** Faces: `check-new-settings.js`'s names part expects names in lower case and an older list of rows in Settings; it's older than both. `faces-grid.js all` after any change to a part. [XS · checks]
- **1070** Public lobbies hold about 545 people a day by what's set aside for each (docs/PLAN-guests.md, "What it takes of the free day"). Two things would raise it: finding out whether Cloudflare's free day counts twenty messages as one (its own graph after the first evening says), and a lobby that only talk has changed writing itself down every fifteen seconds instead of three. [S · after the first evening]
- **1071** A lobby's night can't be kept: `kept_nights` takes four letters, and a lobby has fourteen of its own. A migration and `ROOM` in server/nights.ts, and whether ninety strangers' names belong in somebody's list. [S · the user's call]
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
- **1084** _Live in 5.71: a phone that signed up before December 17 signs itself up again the next time the app's opened. Its notifications have been refused since then._ Three phones registered for notifications under an older key are refused each time (403 from the push service, since December 23 at least), and are kept and tried again for ever. Take a 403 as gone, as 404 and 410 are, and have the app register again as it next opens. [S · notifications]
- **1083** A scripted show Fandom has under another name (The Pitt, The Bear, The Last of Us) keeps its actors' headshots. Our bot could be asked for the page's address alone, once. [S · pictures]
- **1080** `tests/ui-atlas.test.js` takes a port between 47,500 and 48,000 by chance, and this PC keeps some of those for itself (EACCES): once in a while it fails for that alone and passes again. `scripts/dev-test/listen.js` is the way round it. [XS · checks]
- **1079** The other ways to a page of Castaways' (a leader on Tonight, a moment's sheet, Home's numbers) still leave what's open, and Back from there fetches it again: on a phone with a weak signal nothing's seen to happen for seconds. A bar's Back that says it's been tapped would do for all of them. [S]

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
