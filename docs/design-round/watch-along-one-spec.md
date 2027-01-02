# The watch along, one screen (December 31, 2026)

Notes 1115, 1131, 1136 to 1139, 1141, 1146, 1148, 1157, 1198, 1211, 1229 and 1230. A drawing: `src/new/dev/watch-lab`, its pictures by `scripts/dev-test/watch-lab-shots.js`.

**Yes to it, as drawn (January 1, 2027), and being built.** Where you are is in the app, for shows and games: `src/new/watch` (the top, the cover, the sheets), `src/lib/game/tv-clock.ts` and `watch-saved.ts` (a show's clock and what's kept of it), `src/lib/sports/tv-game.ts` (a game's). What was decided on the way:
- A show's own breaks aren't known to us, so Skipped ads goes by three minutes on a broadcast channel and two elsewhere. Nobody's ever put ahead by it.
- Our guess at how long an episode is takes the ads out only where the channel's known to have them; anywhere else it's the whole slot, which is late and never early.
- The start's foot has two ways on under Start, however many episodes are out: "I'm part way through" and "I've seen it". More than that one is a row in the ask that follows ("I've seen more than that").
- In the sheet of who's with you, whoever's beside you says why they're there: "Right where you are".
- **How late friends are for somebody who skips the ads** (January 1; `tv-clock-nights.js`, "skipping", has the table). Nobody's seen more of a show than they've been watching for, whichever breaks they've told us of, so to a friend whose own copy has no ads what they say comes at about its minute: usually 2 minutes late, where it was 14 to 17 (`shownBy`, kept as `show_ms`). To a friend behind them on a recording they're watching the ads of it's 8 to 10 by the clock on the wall, told of every break or not: a break they forgot can't be told from one that hasn't come. Taking a tap as settling what was before it would make that about 6, and put what somebody who forgets every other one says up to 13 minutes early, so it isn't taken so. And a recording's never ahead of it being on, so once they've caught up with it there's nothing unsure.
- **Something several have scored waits for the last of them, still.** Taking the later of the first two who agree within three minutes was tried on 150 nights with one tap in twenty made before the thing happened: it comes a minute or so sooner, and 3 to 6 things in 7,200 come before they've happened that don't now (with twelve watching, 5 minutes sooner and 23 in 9,600). So it stays as it is.
- Left for later: learning a show's breaks from what's scored, Same TV, and the next evening's reminder.
- Bluesky is left out, and the talk is whole with no Reddit: its free access ends between January 12 and March.

**In a sentence:** the top is how it's going, the middle is everybody talking, and the bottom is yours: tap a face to score it, or say something.

## What it's for

The television has the story. The phone is the seat next to you: who's with you, how you're doing, what people are saying, and your turn to say or score. So everything on it has to be read in a glance and still be there on the next one, and nothing may need somebody to have been looking.

## Top to bottom

| | A show | A sport | Tap |
|---|---|---|---|
| 1. **Where you are** | Episode, your clock, Pause | Score, the down over the game's clock, Pause | The clock: where you are. The episode or score: who's with you. |
| | Under it, who's with you: their faces and "Rose is 4 min behind", or "Just you". More than four of you, their faces alone, in one line that slides | the same | |
| 2. **Your night** | "Winning 5 of 10", "Up from 2 tonight" under it, and who to root for: a face and their name | the same; with no account, your points and the next question, as the public one has now | Your games |
| 3. **What's on** | nothing: it's on the television | the field (`field-down-spec.md`) | |
| 4. **The question that's open** | One at a time, `Table` as everywhere. Answered, it's a line till it's known. Nothing open, nothing there. | the same | |
| | Over the talk, one short line, how late it runs, and **Too soon?**. Where they can skip the ads, **Skipped ads** beside it, with the remote's two triangles in front | live, "As it happens". Where they can skip the ads, the next thing they'll see in Skipped ads' place: **Next play**, "3rd quarter", "Bottom 3rd" | Too soon?: everything back half a minute. Skipped ads: on past that break. Either one: what it did, Undo and Set it, on the same line |
| 5. **The talk** | One list, the newest at the bottom. Friends with their faces; Reddit quieter, with its mark. What you scored is a line in it with what it did. | the same, with the plays | |
| 6. **The cast** | Everybody still in, yours first, each with tonight's points. Leads with Score it. | none: the game's own numbers score it | A face: what they just did |
| 7. **Say something** ("Tell Rose and Dev") | and Reddit's button | the same | |

What's read is at the top, people are in the middle, what you do is at the bottom by the thumb. What a tap did shows right over where it was tapped. The talk is held to its foot, so a question opening or the top growing when it's paused covers older lines and moves nothing else.

## Each part

**Where you are.** Two lines and one control: the clock and Pause side by side as one block. A thin line under it is how far in. No dot, no "Your clock", no weather. The show's own colour is behind its name, as it is now. A sport: the down is a plate in the team's colour over the game's clock (the user, December 31), and it says whose ball it is, so the little football under a team's mark goes. The score is one team over the other, as a scoreboard has it: side by side, three figures each ran under the clock.

**Who's with you, at any size.** In the head: two or three of you, a face each and the one thing worth saying ("Rose is 4 min behind"). More, and it's faces only, on one line that slides, whoever's beside you first, the last cut by the clock's edge. The sheet behind it: you, and the number on your television; then anybody somewhere else, a line each with how far and the number they're at, and Go back. Up to three others, somebody beside you has a line too, with Same TV. More, and everybody beside you is one row of faces with their names, which slides; a tap on one offers Same TV. So whoever's ahead or behind is in sight with twelve, which is what the sheet's opened for. Invite and Friends can join you stay at its foot, and only the lines between scroll. The same everywhere a row has one thing a person: more than three, one line that slides (who guessed the same as you, who put their face on a comment, each answer to a question, with how many said it). The box says "Tell everybody" past three.

**Your night.** Never one number across games: points from a league and a bingo card don't add. What's true of all of them is how many you're winning. "Root for" is whoever helps you in the most of your games by what those games hold (a lineup, a pick to stay, a team still whole), yours scored first, then the most points riding. Worked out from what you've called only, so it never knows more than you. Somebody safe or gone gives way to the next. Nothing riding: the row says how you stand and no more. One game: its place, its points and who to root for. Moved since the start, the row says from what: "Up from 2 tonight".

**Your games.** One sheet, a line a game, ten on a phone with nothing to scroll. The most riding on tonight first, and the order's held for the night. Each: your place, the game and the gap to who's next to you ("5 ahead of Max"), what you need in words with the face it's about, tonight's points. Head to head is the row from `h2h-spec.md`. Take a sip's list is the last of them: what to listen for, and nothing counted (note 1130). A line opens that game.

**The cast and Score it.** A tap on a face opens their card over the foot, "What did Jelly do?": six things they're likeliest to have just done, in the show's own words with what each is worth, then Something else. Likeliest is by where in an episode it usually happens and what hasn't happened yet tonight. One tap scores it at the time you tapped the face, not the time you found it. The card goes, the line lands in the talk with what it did to each game, their points change under their face, and Undo is on the line till the next one. Score it opens the same with nobody chosen: a tribe's win, a twist, anything typed. Their page is on the card.

**A name alone typed** is the same card in the same place: the row over the box narrows to them with the likeliest three. What's typed that matches nobody is talk. There's no second box.

**A question with faces.** "Who wins immunity?" puts the cast up in the middle, so says "Your guess" over it, and the cast at the foot waits, dim, in its place till it's answered or skipped: two rows of the same faces, one that guesses and one that scores, is how a guess gets scored. (Found by walking it: the first tap on Devin opened the wrong one.) Score it still works.

**What's known.** Only what somebody calls themselves settles anything for them: "You guessed Devin." once, on the line that says who won it. Nothing else we know is hinted at. A friend's call is something the friend said: "Dev has Jelly winning immunity", with Me too to count it. A moment with no real time shows none.

**Pause.** The top turns yellow, because what it does is watch: where you stopped, as large as the phone allows, and one tap anywhere on it goes on. Under it, held down, Finish. Your night and the talk stay. The numbers fade and come back slowly, as a stopped player's do; still with reduced motion. A sport: the game clock, and the last play under it. Somebody on the same television stopped it: "Dev paused". **Set it**, with a pencil, is at its top right: stopped is when somebody reads the number off their television, and with all of it the way back in there was nowhere left to tap for that.

**The clock's sheet** is "Your TV says": the number, large and typed over; a bar as long as the episode, to drag; −10 sec and +10 sec; and "Any ads in it?" with how long it is under it. Nothing in it counts till Done. The thin bar along the top of the page is the same bar, small: a tap on it opens this, and it never drags, since a stray thumb there would be a spoiler. More under "How long is it?" and "The slider".

**The end.** The same block in the same place, in the page's own colour: "Episode 9 ended", See the results (plain: yellow is only Watch), Not over yet?. The question's place asks how it was. The talk, the cast and Say something stay. A public lobby ends the same way.

**Coming back in.** Part way: Watch, in yellow, from where you were. Finished: See the results, plain, everywhere the app offers the episode.

**Before you start.** Ten games in two columns, each with what you've locked in; one that isn't picked says so first. Then "Any ads in it?" with how long it is under it, Start with your TV (Watch live, while it's on), and I'm part way through and I've seen it. All of it on one phone, down to 750 tall with ten games, a friend and a live night. What gave for the length's row is the games: each can be 53 tall where it was 58 at the least. On a phone shorter than that the top of it slides, and the yellow button stays.

**Reddit.** With a friend talking, a stretch of it folds to the best three and any a friend put their face on. A tap anywhere on a comment puts your face on it, and friends see it; the newest has the sign that says so. It isn't a vote, so Reddit's own count is in a column of its own, small, and opens it there. The button at the foot has whose, and how much, as in the public one. What's left out is one line with its number once there's enough of it, never one between every two things a friend says. At rest no comment is cut across: one without room for all of it waits. The box says who hears you: "Tell Rose and Dev", "Tell everybody here", and alone "Say something". The talk is one list that goes all the way back, with Back to now (`small-talk`), and what was said before the start is over the start.

**A sport's field** is `field-down-spec.md` as it's being built: every play says its word on the grass, runs and catches too; the line over the field is who did it and nothing else; the flag at the ball has the team's letters.

## The clock

Seven evenings, each walked with its mistakes, for shows and for the four sports. (The user, December 31: "all episode timing controls feel natural and intuitive ... this includes all sports".)

**The rule all of it comes from.** Our clock is a guess at somebody's television. Late is safe and early is a spoiler, so whenever we can't be sure it waits or goes back, and only something the person does moves it on.

**What's always in sight:** the time, Pause, and one line over the talk: "Talk is a minute late, on purpose", with **Too soon?** at its end. Nothing to accept and nothing to open. "Times are a guess, so the talk comes late on purpose." is where somebody would wonder: over the start button and in the clock's sheet. Where there are ads in what they're watching it can be more than a minute, so the line over the talk then says only "late, on purpose".

**What's asked:** one question, before you start, remembered for that show: **Any ads in it?** It's about ads and nothing else, so nobody has to know whether theirs counts as streaming or as a recording. (The user, December 31: "streaming doesn't mean ad free for everyone. It could just be a simple question".) Nothing is ever asked when ads start.

| The answer | How long, by our guess | What its number counts | What they do |
|---|---|---|---|
| **None** | 1 hr 6 min | the show | nothing |
| **I have to watch them** | 1 hr 6 min | the show: it stops for the ads | nothing: our clock runs a little slow |
| **I can skip them** | 1 hr 30 min | everything, ads and all | **Skipped ads**, once, after |
| **I'm watching live**, only while it's on, and chosen by itself then | no number | | nothing: everybody's ads are at once |

- **The words.** "I can't skip them" beside "I can skip them" is two letters' difference, and the wrong one of those is the wrong clock for the night. "I have to watch them" says the same and can't be read as the other.
- **How long it is** has a row of its own under the three, the one number there, and it changes as the answer does. "1 hr 6 min" and not 1:06, which is also a minute and six seconds. What they can do with it is "How long is it?", below.
- **Never said yet:** "I have to watch them" is the one chosen, since being wrong that way is only ever late. Chosen for somebody whose stream stops for ads, "None" would run ahead of them all night.
- The same question is in the clock's sheet, for a show and for a game.

1. **Live.** Nothing to set: "I'm watching live" is chosen when it's on. The clock says Live and how far in. A streamed channel runs 30 to 60 seconds behind: the talk's own minute covers a show; for a game, or a slower one, Too soon? puts everything back 30 seconds a tap. That's kept for this phone and how it's watching, and the next live night starts there. Pausing live television puts you that far behind, as now.
2. **They can skip the ads**, a recording mostly. Our clock is the recording's: it runs through the ads as the recording does. Skip them and it's behind by what was skipped; **Skipped ads**, tapped once whenever they think of it, moves it on. It's on the line over the talk beside Too soon?, the other way to put the clock right: one on, one back, both by the thumb. It has the remote's fast forward in front of its words, which is what they've just had their thumb on. It's always there for that answer and never for another, so nothing comes or goes.
   - **What it did, on the same line:** "Moved on 3 min", with **Set it** under it, and **Undo**. Set it opens "Your TV says", for whoever can see their own clock. The button that was tapped stays exactly where it is, for a second break; Undo is where the other one was, since that's the way back: after Skipped ads it's in Too soon?'s place, and after Too soon? in Skipped ads'. All three are 44 tall, and 80 wide at the least. It stays a quarter of a minute, and a place that's just changed what it does hears nothing for a second, so no tap can mean one thing and do the other.
   - **How far is said one way everywhere:** to the nearest half minute, on or back.
   - **Which break.** The last one behind our clock they haven't told us of; or one less than a minute and a half ahead, our clock being slow.
   - **How far.** To that break's end, if it's known and our clock is still near it: exact, and everything before it is then settled. If our clock's well past it (they remembered later), on by its length less half a minute, for the time spent skipping it. Short is late, and late is safe.
   - **A break nobody's shown us: three minutes**, from where it began. Measured: in 582 Survivor episodes, how long each was on TV for against how long it runs without ads, 17 minutes of every hour are ads, almost without change, for ordinary episodes, premieres and two-hour finales alike. So a night's total is known from its length, and only each break's own length isn't. Another channel: a sixth less than its usual break. One we know nothing of: two minutes.
   - **Three minutes from where it began is two and a half on from where our clock is**, because ours ran for the half minute they spent skipping. Without taking that off, one night in fourteen was over a minute ahead on an hour's episode. With it, none of 20,000 was, at an hour, an hour and a half or two hours; and a tap a break ends 2 and a half, 5 and 8 minutes late. So there it says "Moved on 2½ min".
   - **Two forgotten, two taps.** Each tap is one more break: "Moved on 6 min". Undo takes back the last.
   - **A hand that shakes.** Two taps within a second are one. Tapped again for a break that's been told, nothing moves, and it says "Already moved on", where the episode's breaks are known. Where they aren't, a second tap inside four minutes counts only if that many ads could have gone by: 17 minutes an hour of where their clock is, and a minute over. Without that, somebody who taps again to be sure was over a minute ahead on two nights in three (an hour's episode); with it, at most one in 250. Somebody who really did forget one is sometimes told "Already moved on" too: two and a half minutes late, with Set it under it.
   - **By mistake.** The talk follows four seconds after the clock, so it can be undone before anything's read. This is the only tap anywhere that moves them on without their having seen it.
   - `node scripts/dev-test/watch-lab-clock.mjs` runs all 2,187 ways of sitting through, skipping and forgetting seven breaks whose places are known: never ahead of their television in any; then the made-up nights whose breaks nobody's shown us.
3. **None, or they have to watch them**, a stream mostly. None: nothing all night. Has to watch them: nothing either. Our clock runs slow, with the ads spread through it. How slow is under this list. When the show's over ours may say a minute or two is left: Finish is under Pause, and left alone it finishes by itself.
4. **The phone rings.** Stopped the phone and not the television: late, safe, and the top's yellow till it's put right. Stopped the television and not the phone: that one spoils. Back after two minutes or more with the page out of sight, the talk waits where they left it and asks: Back to 24:10, or I'm at 30:12. Under two minutes nothing's asked: the talk's own minute has most of it.
5. **Asleep.** Twenty minutes with no touch: everything goes, your night too, and it says where they last touched it. Back to 24:10; or I'm at 44:10 while it's still going; once it's run out, held down, I saw it all. Somewhere else is the sheet, open at 24:10 and not at 44:10: our clock ran on while they slept, so its number is the less safe of the two, and it's already on the page underneath. The phone's let go dark, friends see them as gone since 24:10, and nothing after it has been shown, so calls they slept through are still open to them. Back to it stops first and says "Put your TV at 24:10": the television's always the slower of the two to move. The lock screen, overnight: nothing. The next evening, once: "Survivor, Episode 9. Carry on from 24:10". Home and Tonight: Watch Episode 9, 24:10. The results wait, as they do for anybody who hasn't said they've seen it.
6. **Half tonight, the rest tomorrow** is the same as asleep, by closing it. **Two phones, one television:** Same TV, by a friend's name in who's with you, once. Then one clock for both: either can pause, the other's phone says who did, and either starts it. One of them asleep is covered on their own phone only.
7. **A game.** Matched to the corner of the broadcast. Football and basketball: the quarter and the clock. Hockey: the period and the clock, counting down as television shows it. Baseball: the inning, top or bottom, and the outs.
   - **Ads are the wrong unit for a game.** (The user, December 31: "it's more like skipping to something that is a good time marker".) Every play has the time it really happened and nothing happens inside a break, so the next play is always the one after the ads: exact, where a show's three minutes is a guess. And a football game has about 24 waits of 100 seconds or more (74 minutes of them), baseball 18, hockey 14, basketball 12, so nobody taps at every one.
   - **The button says the next thing they'll see.** Football and basketball **Next play**, hockey **Next faceoff**, baseball **Next batter**. Once a quarter, a period or half an inning has ended, it's that: **2nd quarter**; at the half, **3rd quarter**; **2nd period**; **Bottom 3rd**. One tap goes to the start of it. So it does for a break, halftime, a review, and for somebody who skips from play to play; a tap by mistake is one play. It's one size all game, whatever it says.
   - **To the start of it, and no further.** The play itself isn't shown till it's been played. What stopped the last one (Timeout) comes off the field, and the clock and the down are as they are at the snap.
   - **It only says what our clock has already passed.** "Overtime" is there once the 4th has ended level, "Bottom 9th" only if the 9th needs one. In the last at-bat of a game it still says Next batter, since its going would say so; a tap then stays put.
   - **The clock isn't on the button.** In 68 of 100 football breaks and 80 of 100 in hockey it's the same before and after, so it would name the time it's already showing.
   - **After a tap the line says where they are in their television's words**, "Now Q1 9:18", "Now bottom 3rd", and not how far it moved: that's what can be checked against the corner of the screen. Undo and Set it are as on a show.
   - **Too soon?** goes back a play here. Nobody needs telling: the line says where that is.
   - **Forgotten for a while: the clock.** A tap on it opens "Your TV says", already at where they'd be if they'd skipped every break since they last told us. Look at the television, then Done. Under it: "Our guess, if you've skipped every break", only when that isn't where our clock is. Nothing moves till Done; put away any other way, it's as it was.
     - How it's worked out: the time that's gone by since they last told us anything (a tap, or Done), run through the game's plays from there, each at its real distance from the last, with a long wait (100 seconds or more) counted as the half minute it takes to skip. Where that runs out is the guess.
     - It never goes on into what only some games have (overtime, the bottom of the 9th). It stops before it whether there was one or not, so it says nothing.
     - Somebody who skips every break and never says so is 37 minutes behind by the middle of a football game and 81 by the end. The sheet opens within a minute of where they are, 19 times in 20 within about three: football 0.7 and 3.1, hockey 0.2 and 2.8, baseball 0.3 and 2.5, basketball under 0.1 and 1.0 (`node scripts/dev-test/watch-lab-game.js`, ten recorded games, each break taking 15 to 45 seconds to skip).
   - **What they put in is the earliest it could be.** A clock that hasn't moved across a break says the same on both sides of it, and late is safe; the button's right there for the other side.
   - **None, or they have to watch them:** no button. With none in it our clock passes the long waits by itself.
   - Nobody scores a game by hand, so nothing they do puts a clock right that they've never told. The field shows it's behind, and the clock is the way. Overtime and extra innings are never a choice in the sheet till they've reached them: an OT button is a spoiler. Somebody who's in it puts in the end of the 4th, and the button then says Overtime. A rain delay, live, needs nothing (the clock's place says Rain delay); recorded, it's a wait like any other.

### What they score puts the clock right

Somebody on a recording who's told it nothing all night scores immunity when our clock says 39:20. Somebody else had it at 51:52. So their television's at 51:52: the clock goes there, the talk comes along, and the line of what they scored says "Clock moved on 13 min". Its one Undo takes back both. It can't spoil anything: they've just seen it.

- **Only when it's the same person and the same moment.** A wrong name moves nothing.
- **Timed by whom:** anybody watching live, whose clock is the airing's, which is what a recording counts; or streaming with no ads, with the breaks before it added. The earliest of them, since everybody's a little slow to score. Never by somebody whose own clock is a guess.
- **Only on, never back.** Scoring late is ordinary, and it isn't a reason to take anything away.
- **Never further than the breaks they could have skipped** (on a stream with ads, four minutes). So a hunch scored half an hour early moves nothing, and can't be used to find out.
- Everything before it is settled, so the next Skipped ads is about the next break.

**When nobody has timed it**, what they scored or said is kept for friends at the later guess: our clock, as if every break they haven't told us of was skipped. On a recording that's how long they've been watching, less the breaks they did tell us of. They never see that. What's likeliest on a face's card is worked out from it too, so somebody twelve minutes late isn't offered what happened twelve minutes ago.

**Three people, one recording** (seven breaks, 24 minutes of ads in an hour and a half):

| | What they did | How late they were |
|---|---|---|
| Seventy-five, never touches it | Scored immunity at 51:52 | 3 minutes more after each break: 12 by then, then right. 9 again by the end. With nothing scored at all, 21 by the end, and the finish waits for them |
| Says so every time | One tap a break | none |
| Forgets two | Two taps when it's noticed | 6 minutes, then under one |

### How slow, for ads that can't be skipped

What services really run, in minutes of ads to an hour of programme (Ampere Analysis, August 2026): Paramount+ 9.0, Hulu 8.2, Disney+ 7.5, Peacock 4.7, HBO Max 3.8, Tubi 3.0, Prime Video 2.6, Netflix 2.4. They went up 18% between January and August, and a series carries more than a film. ([The Streamable](https://thestreamable.com/streaming-ads-increasing-2026), [eMarketer](https://www.emarketer.com/content/streaming-ad-loads-jump-18--raising-creative-bar).)

So each service has its own pace: its number, a fifth more, rounded up. Paramount+ is 11 minutes an hour: a minute of ours is 51 seconds of the show. Not known which service: 11.

Tried on 4,000 made-up evenings for each of seven services (a fifth more or less than its number, breaks anywhere): at the end of a 66-minute episode on Paramount+ ours has about 2 minutes left, 3:20 at most in 19 of 20; on Netflix half a minute. **What it can't do alone is never be ahead.** Right after an early break there's been nothing to run slow through yet, so it's up to one break ahead: a minute and a half in 19 of 20, 2:20 at the very worst. So on these the talk comes two and a half minutes late instead of one, and that's what makes it safe. The numbers want looking at again twice a year.

### How long is it?

(The user, December 31, on the start page: "Is there no way to set the length manually?")

Under the three answers, in the same block: the words on the left, the length and a pencil on the right, and "Our guess" small under the words until they've said. The same row is in the clock's sheet, which is where most people will use it: they see the length once it's playing or paused. It's this episode's only; the answer about ads is the show's. Not in a game, and not live: there the row's place stays, empty, so nothing under it moves.

**Tapped, the three answers and the row turn into two boxes, hours and minutes, with Set beside them**, in the same place and the same 109 px, and the words over them change from "Any ads in it?" to "How long is it?". So nothing else on the page moves, and what it comes to, the boxes and the way to finish are one thing that stays over a phone's keyboard.

- **Two boxes and not digits from the right**, which is how the time above it is typed. 1:06 and 106 minutes are the same three digits, and a television shows both. A box with "hr" after it says which is meant. An hour is never four or more, so 66 or 130 typed under hours moves over to minutes by itself. **Three digits that moved over are read whichever way this episode could be:** nearer to its own length or to how long it was on for, and never shorter than the episode. So 130 is 1 hr 30 min and not 2 hr 10, and it shows up in the two boxes as it's read. Typed in the minutes' own box they're minutes: 106 there is 1 hr 46 min. 1:06:12, "1h 6m" and "106 min" are read as well.
- **It reads back as "1 hr 6 min" before it counts.** Set, Done on the keyboard, or a tap anywhere else counts it. Emptied, it's our guess again.
- **A slip** is under 0.6 of what it was on for, or over three times it: "Too short: it was 1 hr 30 min on TV". It's the only thing refused.
- **Changing it, or the answer, never moves anybody further on in the episode.**

**What a length means**, the episode being 1 hr 6 min and on TV for 1 hr 30 min. Whatever doesn't fit takes the later reading, and no answer of theirs is changed for them.

| The answer | The length | It's taken as |
|---|---|---|
| None | up to 3 minutes over the episode's own | No ads. Their number is the episode's |
| | longer | There are ads in it after all. The row says "That long, it has ads in it. Can you skip them?" and the two other answers are right over it. Till they pick one their number counts the ads, and the talk waits a minute and a half more |
| I have to watch them | up to 3 minutes over the episode's own | It stops for them. Our clock runs a little slow |
| | longer | It counts them and can't pass them, as some cable boxes do. Our clock keeps time with theirs and there's no Skipped ads. The talk waits a minute and a half more, in case it's one that stops after all |
| I can skip them | about what it was on for | A recording |
| | longer | One with spare minutes at its ends. They could all be at the front, so the talk waits that much more, up to 5 minutes |
| | shorter | Fewer ads than it was on with. A tap is worth three minutes times the share of them that's left: at 1 hr 18 min, half, so a minute and a half. The talk waits up to 3 minutes more |
| | up to 3 minutes over the episode's own | None in it. The row says "That's with no ads in it. With them it's 1 hr 30 min.", and there's no Skipped ads |

Where fewer ads are left and nobody can say which, they're taken to be the first ones, whole. That's the latest it could be.

**How far ahead of their television anybody ever gets** (`node scripts/dev-test/watch-lab-length.mjs --nights=20000`, 20,000 made-up nights a line, breaks anywhere and any length). Nought is never.

| Who | Typed right | 3 minutes off | The other kind of length |
|---|---|---|---|
| None, and there are none | 0 | 0 | 0 |
| None, and there are ads in it after all, skipped or not | 0 | 0 | |
| Has to watch them: it stops | 0 | 0 | 1.1 min, one night in 500 |
| Has to watch them: a box that counts them | 0 | 0 | **10.4 min, every night** |
| The same, with half the ads | 0.9 min, one night in 1,000 | 3.9 min, one in six, typed short | |
| Can skip them: told every time, sometimes or never | 0 | 0 | 0 |
| The same, with half the ads | 0 | 0 | |
| The same, with 5 spare minutes at the front | 0 | 2.0 min, two in five, typed short | |
| Can skip them, and there are none | 0 | | 0 |

Where nobody's shown us the breaks: typed right, under a minute, and on one night in 150 at the most; spare minutes typed 3 short, 3.3; the box that counts them, 3.4 every night and not 10.4, since there the talk goes by the airing's own clock.

**The 10.4** is somebody with a cable box that counts the ads, who says "I have to watch them" and never looks at the length. It's what today's app does too. Typing it puts it right, and so would this, later: if they ever put the number right by hand and it's where a clock that never stopped would be, it's one of those boxes, and the row can say so.

### The slider

(The user, December 31: "a Slider component for setting your position with a sticky 'where you left off' marker".) `src/new/ui/slider.tsx`, the app's own: a value, its least and most, a step, and one mark that sticks, with its words. Shows only. Where a game's bar ends would give overtime away, so a game keeps its scoreboard; live has nothing to set.

- **The number's over the bar, never under the thumb**, and says where the thumb is as it moves. It can still be typed. The bar's as long as the episode is on their TV, so changing the length changes it.
- **Drag for the big move, −10 sec and +10 sec to finish.** −1 min and +1 min went: two buttons, not four.
- **One mark: where they left off.** Asleep, the last touch. Another night, where they stopped. Nothing left off, where the clock was as the sheet opened ("Where you were"), so there's always one way back. First time through there's none, and it opens at 0:00.
- **It sticks.** Coming to it the thumb holds, with one light buzz, until the finger's gone 10 px further, and then goes on from the mark and not from where the finger is, so there's no stretch beside it that can't be reached. Its words are under it, "Where you left off 24:10", and a tap on them goes there.
- **It opens at the mark.**
- **Past it, what they're about to open**: that stretch of the bar is white, and under the number it says "20 min past where you left off". Before it there's nothing to say.
- **Nothing moves and nothing's uncovered till Done.** That goes for all of the sheet now, the typing and the answers too, and for a game's. Put away any other way, it's as it was.
- **Nothing else is on the bar.** No moments, breaks or friends: anything ahead of them gives something away.
- **Under a thumb.** The ends are 40 px in from the screen's edges, out of a phone's back swipe. A drag that starts on the bar never pulls the sheet down. A tap on the bar goes there; a finger put down on the thumb doesn't jump it. A finger slips as it lifts, so where it was resting just before is what counts.
- **Without a finger.** It's the browser's own range underneath: arrows 10 seconds, Page Up and Down a minute, Home and End. A screen reader hears "44 minutes 10 seconds, 20 min past where you left off".

**How close it lands** (`node scripts/dev-test/watch-lab-slide.js`: real touches in the browser, 20 random times each; a made-up finger that settles within 2 px, trembles, and slips 2 to 5 px as it lifts). A perfect finger is one tap away, two at the most.

| | A pixel is | Off, half the time | Off at the most | Taps of 10 seconds to finish | At the most |
|---|---|---|---|---|---|
| 360 wide, 66 min | 14 sec | 4 sec | 16 sec | 0.5 | 2 |
| 360 wide, 90 min | 19 sec | 4 sec | 33 sec | 0.6 | 3 |
| 412 wide, 66 min | 12 sec | 2 sec | 12 sec | 0.1 | 1 |
| 412 wide, 90 min | 16 sec | 3 sec | 20 sec | 0.5 | 2 |

Without taking the slip off it would be about 50 seconds out half the time and more than three taps for seven in every eight. So it stays at two buttons. If people on real phones turn out to need more than three, −10 and +10 should run on while they're held, before anything else is added.

**What should move to it later.** Not now, and each when its page is next worked on:

| | |
|---|---|
| `show/score-stages.tsx:184`, when it happened | Yes, first. It's this one: a time on an episode, with −10 s and +10 s beside it and a place worth going back to ("when you started"). Its marks for what's been scored would go, or wait for somebody to ask for them |
| `show/answer-controls.tsx:1056`, a stake | Yes. One thumb, a number over it. No mark, or the last stake as one. It brings the thumb up from 20 px to 30 |
| `show/cast.tsx:254` and `stats/span-range.tsx:152`, from one episode to another | Not as it is: they have two thumbs. They're the same thing twice, so one of them should go first; then a second thumb here, with no mark |
| `sports/race-chart.tsx:253`, a finger along a chart | No. The chart is the bar |
| `desk/art.tsx:450`, where a picture's cut | No. It goes two ways at once |

### What a friend says

**One thing that isn't on a screen.** What a friend says has to go by the airing, not by the sender's own number. Someone streaming with no ads is at 40:00 while the same moment is at about 57:00 on a recording. Today both are sent as 40:00. Each copy's number has to be turned into the airing's on the way in, and back on the way out.

### What today's code knows, what it would have to learn, and what that costs

| | Knows now | Has to learn | Size |
|---|---|---|---|
| The last touch | Nothing. The page says it's open every 15 to 20 seconds while it's lit, and keeps the phone lit for as long as it's open, so somebody asleep looks like somebody watching | When and where they last touched it: kept on the phone, and sent with what the page already says every 20 seconds | S |
| Coming back | A show: Carry on, Pick up at, From the start, on the start page. A sport: Welcome back after 15 minutes, which is most of this | The same cover for both, and for a page that was never left | M |
| The end | Says it's over, and nothing's marked as seen till they tap. Right as it is | The cover, when nobody's touched it | with the above |
| Where the breaks are, a show | Nothing. It knows how long it was on TV, whether its channel has ads, and a guess at the ads between them (47 minutes in 60) | How many minutes an hour its channel's ads are, which we can work out now. Then a list for each episode. The same moment scored live and on a stream with no ads says how much of them came before it; where people tapped Skipped ads says where each was. Used once two agree; three minutes a tap till then | M |
| When somebody scored it | A score has the sender's own number | How they were watching, kept with it, so it can be somebody else's sure time | S |
| How slow a stream with ads runs | Nothing: it runs as one with none | A pace for each service, and the longer wait for the talk | S |
| Where the breaks are, a game | Everything, unused: each play's real time | What's next, in the sport's words (`game.ts` in the drawing, as it is), and the guess for the sheet | S |
| Any ads in it, and how long | Streaming or Live, ads or none, and a typed length: this phone only | The one question's answer, sent with their clock, and what a length means by the answer (`reading` in the drawing's `world.ts`, as it is) | S |
| Where they left off | Where they stopped, for Carry on | Kept till they've said where they are, for the slider's mark | S |
| How far behind live their TV is | How long they've paused it. Put back by hand on a game, kept for that game | Kept for the phone and how it's watching | S |
| The place of a friend's words | The sender's own number | The airing's, by each one's copy | M, and the one to check hardest |
| One clock for two phones | A planned night has it: one clock, anybody pauses it, and it says who | The same without a plan, for two people in a room | M |
| Matching a game | Quarter or period and clock, exact; an inning's half | Outs; overtime left off till they're there | S |
| The reminder | Nothing like it | One push the next evening, if they haven't come back | S |

## What today's two become

| Today | Becomes |
|---|---|
| Couch: Games chips, Games N more, Tonight | Your night, and Your games behind it |
| Couch: Cast, Score it, "next: Vote out", +Mission and +Vote out | The cast row and its card |
| Couch: "Just you / Nobody can see you", the door | The line under the episode |
| Couch: Your clock, with Streaming or Live TV, ads yes or no, how long your copy is, two nudges and End the episode | "Your TV says", and one question asked before you start: "Any ads in it?" |
| Couch: Ad break, only on Live TV | Skipped ads, only for somebody who can skip them, once they have. Live needs nothing |
| A sport: Welcome back after 15 minutes away | The same cover, for shows too, and for a page that was never left |
| Couch: the seam you drag | Gone: nothing over the talk is tall enough to need it |
| Couch: the results we hold ("Not from you yet", covered rows) | Gone till the reveal |
| Couch: the game button at the foot | Gone: Your games has its games |
| Couch: Reddit off, some, all over the talk | Reddit's button at the foot |
| Public: your points, the riding question, the field, the talk and Reddit's button | The same, on both |
| Public: its own end page with the talk | The one ending |

## Tried, and dropped

- **One number for the whole night.** It can't be added up from the lines under it.
- **The cast under your night, at the top.** What a tap did showed half a phone from the thumb. At the foot it lands right over the face.
- **Score it as a yellow button.** Yellow is Watch. The faces are the button now, and Score it leads the row, plain.
- **Your own face, faint, on every Reddit comment.** It read as a column of ghosts, and one on its own read as a picture that hadn't come. It's the usual sign for adding a face now, on the newest.
- **A count after every stretch of Reddit.** Three on a phone was more counting than talk.
- **Ads, then Show's back.** In the first drawing: a button by the clock when they start, a yellow page while they're on, a tap when they're over. The user: "it's not intuitive what it does". It was two taps at the two moments somebody has the remote in their hand, and the word on the button was a thing and not something they did. It also asked people who can't skip anything (a stream with ads) to do it, and there forgetting was the one way to be early. Skipped ads is one tap, after, in their own words, and forgetting it is only ever late.
- **Skipped ads beside the clock.** Once a recording's past the hour (1:01:00), on a 360 phone it ran over the episode's name. It was also as far from the thumb as anything gets, and next to Pause, which is the wrong one to hit by mistake. On the line over the talk it's beside the other way to put the clock right.
- **A list of twelve people, a line each that opens.** Six lines in a row said "With you", and the four who were somewhere else were under the fold.
- **"How are you watching?", with Live on TV, Streaming and Recording.** It asked people to know what theirs is called, and streaming has ads for some and none for others. What matters is the ads, so that's what it asks.
- **"How long is it?" as the question before you start.** People know whether there are ads, and have to go and look for how long it is. It's a row under the answers, already filled in, for whoever wants to put it right.
- **A length under each answer.** Nobody could change it, and two of the three were the same number, which reads as a mistake.
- **The length typed as digits from the right**, as the time is. 1:06 and 106 minutes come out the same.
- **−1 min and +1 min.** The bar does it in one drag, and four buttons under a bar is five ways to do one thing.
- **The clock moving as it's typed.** One wrong digit uncovered an evening. It waits for Done.
- **Two minutes for a break nobody's shown us.** A guess, and low: it ended a 90-minute episode 9 minutes late with every break told.
- **Skipped ads, and Skipped halftime, in a game.** The user: "Football skipped ads is confusing". A game is followed by its clock and its plays, and what they've skipped is less use than where they've got to.
- **The time on that button, "Skip to 10:22".** It's the time already showing, two breaks in three.
- **Undo under what was moved.** It took the place Set it wants, and Undo belongs where the other button was: it's the other way.
- **"Ahead of my TV" and "behind my TV" as two buttons in the clock's sheet.** Only one of them is ever urgent, and it was two taps from what had gone wrong. It's over the talk now, in two words.
- **Covering the talk every time somebody comes back.** A look at a text message isn't being away. Under two minutes, nothing's asked.
- **The seam to drag.** Nothing over the talk is tall enough to need it.

## Asked, and yes to all three

1. **Faces at the foot are how you score**, and the yellow Score it goes. (Or: Score it stays a button that opens the same card, and the talk gets the row.)
2. **Paused turns the top yellow**, all of it the way back in, with Finish held down under it. (Or: the same block in the page's own colour with a yellow Watch.)
3. **Twenty minutes without a touch covers everything** till you say where you are, and the phone may go dark. (Or: only once the episode's over, and whoever wakes at 40 minutes reads what they slept through.)

Taken as yes unless somebody says otherwise: a public show lobby gets Say something, as the public football game has. Drawn with the five faces, as it is now.

## Building it, each step live by itself

1. **The end and the ways back in.** See the results is plain, one end for both, and Finished leads to the results everywhere. Small, and in the app as it is.
2. **Pause, and what your TV says.** The yellow block with Finish held down in it; the sheet, with its slider; "Any ads in it?" and how long, asked before you start; the line over the talk with Too soon?. Everything it needs is there now.
   - **Then asleep and back again**: the last touch, the cover, the phone allowed to go dark, the way back in from Home and Tonight.
   - **Then friends' words by the airing**, before anything moves a clock on: it's what makes that safe between two copies.
   - **Then the slow clock for a stream with ads**, which is one number a service and asks nobody anything.
   - **Then the breaks**: games first (Next play, and the sheet that opens at the guess: every play's time is there now), then Skipped ads on shows, at three minutes a tap, and the list as scores fill it. With a handful of people watching, most breaks will be the three minutes for a good while: 5 minutes late by the end of an hour and a half, if each is told.
   - **Then a score puts the clock right.** With only the couch watching it needs one of them to have gone first, live or streaming. It's worth the most to whoever taps the least.
   - **Then Same TV**, and the next evening's reminder.
3. **Before you start**, ten games on one phone.
4. **The cast at the foot, with its card**: likeliest by where the episode is, Undo and what it did on the line. Score it's button goes the same day; what's typed keeps its reader (`score-typed`), over the same box.
5. **Your night and Your games**, in place of the chips, the tabs and the seam. Needs who's winning what worked out from your own calls only, in one place, for every kind of game.
6. **Reddit**: the folding, your face on a comment (a table of who put theirs on which), and the button at the foot.
7. **The public one on the same page**: the show's first, then the football one, whose field, points row and questions are already parts.

### To settle first

1. **A second tap where nobody's shown us the breaks.** As above: inside four minutes it counts only if that many ads could have gone by. It errs late, and sometimes says "Already moved on" to somebody who did forget one.
2. **A question their television has already answered.** Somebody 9 minutes late is asked "Who wins immunity?" after it's been won. Questions should close by the latest they could be (every break they haven't told us of, skipped), and open by our clock.
3. **A hunch a few minutes early.** Scored before it happens, when somebody else has it a break or less ahead, the clock moves, and that says they're right. It can only happen to somebody who scores what they haven't seen. I'd live with it.
4. **Friends' words by the airing before anything moves a clock.** It's in the order above; nothing else here is safe between two people without it.

1126 (more questions in a football game, some asked by the people in it) has its place: the one question that's open, one at a time, and the line it leaves. Nothing here is in its way.
