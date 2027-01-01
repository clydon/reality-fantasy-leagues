# The watch along, one screen (December 31, 2026)

Notes 1115, 1131, 1136 to 1139, 1141, 1146, 1148 and 1157. A drawing: `src/new/dev/watch-lab`, its pictures by `scripts/dev-test/watch-lab-shots.js`. Nothing in the app uses it.

**In a sentence:** the top is how it's going, the middle is everybody talking, and the bottom is yours: tap a face to score it, or say something.

## What it's for

The television has the story. The phone is the seat next to you: who's with you, how you're doing, what people are saying, and your turn to say or score. So everything on it has to be read in a glance and still be there on the next one, and nothing may need somebody to have been looking.

## Top to bottom

| | A show | A sport | Tap |
|---|---|---|---|
| 1. **Where you are** | Episode, your clock, Pause | Score, the down over the game's clock, Pause | The clock: where you are. The episode or score: who's with you. |
| | Under it, who's with you: their faces and "Rose is 4 min behind", or "Just you" | the same | |
| 2. **Your night** | "Winning 5 of 10", "Up from 2 tonight" under it, and who to root for: a face and their name | the same; with no account, your points and the next question, as the public one has now | Your games |
| 3. **What's on** | nothing: it's on the television | the field (`field-down-spec.md`) | |
| 4. **The question that's open** | One at a time, `Table` as everywhere. Answered, it's a line till it's known. Nothing open, nothing there. | the same | |
| 5. **The talk** | One list, the newest at the bottom. Friends with their faces; Reddit quieter, with its mark. What you scored is a line in it with what it did. | the same, with the plays | |
| 6. **The cast** | Everybody still in, yours first, each with tonight's points. Leads with Score it. | none: the game's own numbers score it | A face: what they just did |
| 7. **Say something** ("Tell Rose and Dev") | and Reddit's button | the same | |

What's read is at the top, people are in the middle, what you do is at the bottom by the thumb. What a tap did shows right over where it was tapped. The talk is held to its foot, so a question opening or the top growing when it's paused covers older lines and moves nothing else.

## Each part

**Where you are.** Two lines and one control: the clock and Pause side by side as one block. A thin line under it is how far in. No dot, no "Your clock", no weather. The show's own colour is behind its name, as it is now. A sport: the down is a plate in the team's colour over the game's clock (the user, December 31), and it says whose ball it is, so the little football under a team's mark goes.

**Your night.** Never one number across games: points from a league and a bingo card don't add. What's true of all of them is how many you're winning. "Root for" is whoever helps you in the most of your games by what those games hold (a lineup, a pick to stay, a team still whole), yours scored first, then the most points riding. Worked out from what you've called only, so it never knows more than you. Somebody safe or gone gives way to the next. Nothing riding: the row says how you stand and no more. One game: its place, its points and who to root for. Moved since the start, the row says from what: "Up from 2 tonight".

**Your games.** One sheet, a line a game, ten on a phone with nothing to scroll. The most riding on tonight first, and the order's held for the night. Each: your place, the game and the gap to who's next to you ("5 ahead of Max"), what you need in words with the face it's about, tonight's points. Head to head is the row from `h2h-spec.md`. Take a sip's list is the last of them: what to listen for, and nothing counted (note 1130). A line opens that game.

**The cast and Score it.** A tap on a face opens their card over the foot, "What did Jelly do?": six things they're likeliest to have just done, in the show's own words with what each is worth, then Something else. Likeliest is by where in an episode it usually happens and what hasn't happened yet tonight. One tap scores it at the time you tapped the face, not the time you found it. The card goes, the line lands in the talk with what it did to each game, their points change under their face, and Undo is on the line till the next one. Score it opens the same with nobody chosen: a tribe's win, a twist, anything typed. Their page is on the card.

**A name alone typed** is the same card in the same place: the row over the box narrows to them with the likeliest three. What's typed that matches nobody is talk. There's no second box.

**A question with faces.** "Who wins immunity?" puts the cast up in the middle, so says "Your guess" over it, and the cast at the foot waits, dim, in its place till it's answered or skipped: two rows of the same faces, one that guesses and one that scores, is how a guess gets scored. (Found by walking it: the first tap on Devin opened the wrong one.) Score it still works.

**What's known.** Only what somebody calls themselves settles anything for them: "You guessed Devin." once, on the line that says who won it. Nothing else we know is hinted at. A friend's call is something the friend said: "Dev has Jelly winning immunity", with Me too to count it. A moment with no real time shows none.

**Pause.** The top turns yellow, because what it does is watch: where you stopped, as large as the phone allows, and one tap anywhere on it goes on. Under it, held down, Finish. Your night and the talk stay. The numbers fade and come back slowly, as a stopped player's do; still with reduced motion. A sport: the game clock, and the last play under it. An advert is a pause.

**The clock's sheet.** Where you are, large and typed over, with −1 min, −10 sec, +10 sec, +1 min; then how long it is, as choices that are the lengths themselves. Nothing else.

**The end.** The same block in the same place, in the page's own colour: "Episode 9 ended", See the results (plain: yellow is only Watch), Not over yet?. The question's place asks how it was. The talk, the cast and Say something stay. A public lobby ends the same way.

**Coming back in.** Part way: Watch, in yellow, from where you were. Finished: See the results, plain, everywhere the app offers the episode.

**Before you start.** Ten games in two columns, each with what you've locked in; one that isn't picked says so first. Then how long it is, Start with your TV, and I'm part way through and I've seen it. All of it on one phone.

**Reddit.** With a friend talking, a stretch of it folds to the best three and any a friend put their face on. A tap anywhere on a comment puts your face on it, and friends see it; the newest has the sign that says so. It isn't a vote, so Reddit's own count is in a column of its own, small, and opens it there. The button at the foot has whose, and how much, as in the public one. What's left out is one line with its number once there's enough of it, never one between every two things a friend says. At rest no comment is cut across: one without room for all of it waits. The box says who hears you: "Tell Rose and Dev", "Tell everybody here", and alone "Say something". The talk is one list that goes all the way back, with Back to now (`small-talk`), and what was said before the start is over the start.

**A sport's field** is `field-down-spec.md` as it's being built: every play says its word on the grass, runs and catches too; the line over the field is who did it and nothing else; the flag at the ball has the team's letters.

## What today's two become

| Today | Becomes |
|---|---|
| Couch: Games chips, Games N more, Tonight | Your night, and Your games behind it |
| Couch: Cast, Score it, "next: Vote out", +Mission and +Vote out | The cast row and its card |
| Couch: "Just you / Nobody can see you", the door | The line under the episode |
| Couch: Your clock, Streaming or Live TV, Ad break | Gone: Pause does it, and the length says the rest |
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
- **An Ad break button, Streaming or Live TV, and ads yes or no.** Pause is an advert, and the two lengths answer the rest.
- **The seam to drag.** Nothing over the talk is tall enough to need it.

## For the user to say yes or no to

1. **Faces at the foot are how you score**, and the yellow Score it goes. (Or: Score it stays a button that opens the same card, and the talk gets the row.)
2. **Paused turns the top yellow**, all of it the way back in, with Finish held down under it. (Or: the same block in the page's own colour with a yellow Watch.)
3. **A public show lobby gets Say something**, as the public football game has. (Or: it stays five faces to send.) Drawn with the five faces, as it is now.

## Building it, each step live by itself

1. **The end and the ways back in.** See the results is plain, one end for both, and Finished leads to the results everywhere. Small, and in the app as it is.
2. **Pause and the clock's sheet.** The yellow block with Finish held down in it; the sheet down to where you are and how long it is.
3. **Before you start**, ten games on one phone.
4. **The cast at the foot, with its card**: likeliest by where the episode is, Undo and what it did on the line. Score it's button goes the same day; what's typed keeps its reader (`score-typed`), over the same box.
5. **Your night and Your games**, in place of the chips, the tabs and the seam. Needs who's winning what worked out from your own calls only, in one place, for every kind of game.
6. **Reddit**: the folding, your face on a comment (a table of who put theirs on which), and the button at the foot.
7. **The public one on the same page**: the show's first, then the football one, whose field, points row and questions are already parts.

1126 (more questions in a football game, some asked by the people in it) has its place: the one question that's open, one at a time, and the line it leaves. Nothing here is in its way.
