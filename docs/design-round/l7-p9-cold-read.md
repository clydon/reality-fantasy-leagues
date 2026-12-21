# Your answers: a cold read (lane 7, part 9)

A cold read of the card near the bottom of a game's page ("Your answers", "Your bets", "Your calls",
"The boot order"), done as someone who has never seen the app: a reality-TV fan playing prediction
games with friends. No design docs or code were read first. Source: the 390 px phone renders at 2x
in `.ui-atlas/stories/game-types/l7p9-after/`, cropped to readable size.

Shots read:

| Shot | Game | Who / when |
|---|---|---|
| `end-alex/tabs-W8-mine.png` | Called it (4 questions an episode) | Alex, won, season over |
| `end-alex/tabs-W12-mine.png` | Bank night (bets from a bank) | Alex, won, season over |
| `end-alex/tabs-W10-mine.png` | Weekly calls (2 calls an episode) | Alex, won, season over |
| `end-alex/tabs-W9-mine.png` | Long game (winner, final three and boot order, called once) | Alex, won, season over |
| `mid-alex/tabs-W8-standings.png` | Called it | Alex, 1st, after episode 5 |
| `archived-riley/tabs-W8-mine.png` | Called it | Riley, 2nd, season over |

## The marks, as I first read them

These are my guesses before reading any card closely; the per-card notes say where a card changed them.

- **Green square with a tick:** I got that episode's answer right.
- **Dark square with a white cross:** I got it wrong.
- **Outlined square with a small ring inside:** my first read was "an empty checkbox", like something
  still to fill in. My second was "a zero". Only the line under the row told me it might mean
  "this didn't happen" or "not yet". In "Who will most of us say goes home?" the rings sit in the same
  episodes for Alex and Riley (2, 3, 5, 6), so there I guessed "it didn't count for anyone that week",
  maybe no majority. I wasn't sure, because nothing says so.
- **The small 1 and 13 (or 1 and 5) under a strip:** episode numbers, first and last. No other
  squares are numbered, so to find episode 9 I have to count.
- **The big italic number on the right:** points from that question. I only worked that out by
  checking the sum against the total (see below).
- **The chevron:** the row opens to show more.
- **Boot order: a photo with a green tick or a dark cross in its corner:** right or wrong for that
  place. **A smaller photo overlapping the corner of a bigger one:** no idea. My guess was "the
  person you picked here", but those slots have ticks, which would mean I was right.

## 1. Called it, Alex, season over ("Your answers")

**What it's telling me:** how I did on each of the four weekly questions over 13 episodes. Summary:
"25 of 35 right · 36 points", and 36 matches my winning score above it.

**Rows:**
- *Who goes home?* 11 of 13 right, **22**. Crosses on episodes 2 and 9.
- *Does anyone find an idol?* 12 of 13 right, **12**. Cross on episode 6.
- *Who will most of us say goes home?* 2 of 9 right, "the couch's hardest", **2**. Nine crosses
  and ticks, plus four rings (episodes 2, 3, 5, 6).
- *Who wins immunity?* "It never happened", **0**. Thirteen rings.

**The marks here:** ticks and crosses as above. Rings in the "most of us" row: episodes that didn't
count. That explains "of 9" rather than "of 13", but I had to do the subtraction to see it. In the
immunity row the rings mean "it never happened".

**"Right when you named what most of the couch said":** the rule for this question. You don't guess
who goes home; you guess who the group will guess, and you're right if you matched the most common
answer. It reads clearly enough once you've seen the question. It doesn't say what a ring means here
(a tie? nobody answered?). "Named" sounds like I said it out loud somewhere.

**The numbers on the right:** at first I took them to be "how many right", because 12 sits next to
"12 of 13 right" and 2 next to "2 of 9 right". Then **22** sits next to "11 of 13 right", and I
thought it was a bug. Only when I added 22 + 12 + 2 + 0 = 36 and matched the header did I see they're
points, with "Who goes home?" worth 2 each. Nothing on the card says points or 2 each.

**Tapping:** I'd expect the chevron or the row to open each episode's answer: what I said, what
happened, what the couch said. I'd expect tapping a square to open just that episode. The squares are
about 20 pt wide, so they look too small to tap; I'd guess they aren't tappable and then wish they were.

**Confusing or misread:**
- *Who wins immunity? It never happened.* In Survivor someone wins immunity nearly every episode. A
  fan reads this as broken: the app forgot to score it. A row that scored nothing all season, with a
  bold 0, feels like a bug left on the page.
- The ring tile looks like an empty checkbox (an action) or the digit 0 (a score), not "doesn't count".
- "25 of 35" when there were 4 questions × 13 episodes = 52 asks. The missing 17 are the rings,
  but I had to work that out.

## 2. Bank night, Alex, season over ("Your bets")

**What it's telling me:** each kind of bet I made over the season, how often it paid, and what it
added to my bank. Summary: "44 of 52 bets won · bank 1,951.7 from 500".

**Rows:**
- *Who goes home?* won 11 of 13, **+670**.
- *Is an idol found?* won 12 of 13, **+420**.
- *Build a ticket*, won 11 of 13, **+180**. Same tick pattern as "Who goes home?".
- *Who goes home? · the pot*, won 10 of 13, "the couch's hardest", **+61.7**. Under it:
  "Split between everyone right · rolled over twice · your shares came to 61.7 points".
- *Who wins immunity?* "It never happened", **0**, thirteen rings.

**The marks here:** tick = the bet paid, cross = it lost. Rings again mean "never happened".

**"Split between everyone right · rolled over twice · your shares came to 61.7 points":** there's a
shared pot each episode; everyone who called it splits it, and when nobody calls it the pot carries to
the next episode ("rolled over"). "Twice" means two episodes had no winner, but the strip doesn't
show which two, so I can't connect the sentence to the squares. It says "points" while the rest of
the card talks about a bank. Are they the same thing?

**The numbers on the right:** money added to my bank from that row, with a plus sign (unlike Called
it). I can't tell whether +670 is net (winnings minus the two lost stakes) or only what the wins paid.
**They don't add up:** 500 + 670 + 420 + 180 + 61.7 = 1,831.7, but the header says 1,951.7. 120 is
missing, maybe the "100 bonus bets an episode" from the subtitle, but nothing on the card says so.
A data-minded player notices this straight away and stops trusting the card.

**Tapping:** the same as Called it. I'd expect a row to show each episode's stake, odds and payout.

**Confusing or misread:**
- Two rows both called "Who goes home?". The second's "· the pot" is easy to miss, so it reads as a
  duplicate.
- "Build a ticket" isn't a question. I don't know what I bet on.
- Decimals (1,951.7, 61.7) in a card of whole numbers look like a rounding bug.
- "44 of 52 bets won": 52 is 4 rows × 13, so the immunity row isn't counted, but it's still shown.
- The immunity row again: a dead row with a bold 0.

## 3. Weekly calls, Alex, season over ("Your calls")

**What it's telling me:** my two calls each episode. "17 of 26 right"; no points.

**Rows:** *Who goes home?* 10 of 13 right. *The moment call*, 7 of 13 right. Each has a chevron
and **no number on the right**.

**The marks here:** ticks and crosses only, no rings. The plainest of the cards.

**Line under a row:** none.

**The numbers on the right:** none. Next to the other cards, the empty right edge looks as if
something failed to load. The standings table above counts "RIGHT", so maybe a call is just a count,
but I only learn that by comparing.

**Tapping:** I'd expect "The moment call" to open and tell me what the moment was each week. Right now
the row doesn't tell me what I was calling.

**Confusing or misread:** "The moment call" is a name, not a question. I can't picture what I
predicted.

## 4. Long game, Alex, season over ("The boot order")

**What it's telling me:** the order the castaways went out, 1 to 21, and whether I had each one in
the right place. "18 of 21 in place". Under the card, outside it, is "YOUR SEASON PICKS": "Who wins?
You called it: Sharonda · +5" and "Who makes the final three? Jelly, Mike and Sharonda: 1 right, +1".

**The marks here:**
- Numbers 1–21 above the photos: the order they left in. I'd assume 1 = first out, 21 = last out or
  the winner, but nothing says whether 21 is the winner.
- Big photo + name: I think it's who actually went out at that place, though it could be my pick.
- Green tick: I had that person there. Dark cross: I didn't.
- **17 (Mike) and 18 (Jelly) carry a small second face (Devin, Eric) on their corner, yet both have
  ticks.** Devin and Eric are also 19 and 20, with crosses. I can't make this consistent: if the small
  face is my pick, the tick is wrong; if the small face is who really went, the big one is my pick and
  it's still ticked.
- **21 is Sharonda with a cross, but the line below says "Who wins? You called it: Sharonda".** If 21
  is the winner, the card says I both got and missed her.
- My final-three pick was Jelly, Mike and Sharonda; the grid shows Jelly and Mike out at 17 and 18. So
  the big photos are probably the actual order, and the three crosses at 19–21 mean I had the final
  three's order wrong. That's my best reading, and I put it together from the season picks, not from
  the grid.

**Line under a row:** none. The season picks below are written as sentences, a different style
from the cards above.

**The numbers on the right:** none. I can't see what the boot order was worth. The hero says 42
points; the season picks add 6; so the grid must be worth 36 (2 a place?), but only arithmetic tells me.

**Tapping:** I'd expect tapping a face to show "you had X here; Y went out". That is exactly what the
small faces seem to be trying to say.

**Confusing or misread:** everything about 17–21 (above). Without a key I can't tell whose face is
whose, and the ticks and crosses contradict the season-picks line.

## 5. Called it, Alex, mid-season after episode 5 ("Your answers", on the Standings tab)

**What it's telling me:** the same card as #1, part way through. "9 of 12 right · 13 points so far".

**Rows:**
- *Who goes home?* 4 of 5 right, **"the couch's hardest"**, **8**.
- *Does anyone find an idol?* 5 of 5, **5**.
- *Who will most of us say goes home?* 0 of 2, **0**. Cross, ring, ring, cross, ring. Same
  "Right when you named…" line.
- *Who wins immunity?* "It hasn't happened yet", **0**, five rings.

**The marks here:** "It hasn't happened yet" on five past episodes suggests the ring means "waiting to
be scored", but these episodes are over, so what is it waiting for? Mid-season, the ring tiles really
do look like boxes I still need to tick.

**"The couch's hardest":** this is where it broke for me. It's on the row where I went 4 of 5, while
the row below says 0 of 2. I read it first as a comment on me, and it was wrong about me. It must mean
"the question the whole group found hardest", but it sits in my personal line with nothing saying it's
about everyone. On the end-of-season card it moved to the "most of us" row, so it isn't a fixed label
either.

**The numbers on the right:** again 8 next to "4 of 5" makes me think "bug" before "2 each".

**Tapping:** as #1. Here I'd also want a ring to tell me when it will be scored.

**Confusing or misread:** a "My answers" tab sits beside this Standings tab, and this card is also
called "Your answers". I'd wonder whether they show the same thing.

## 6. Called it, Riley, season over, lost ("Your answers")

**What it's telling me:** Riley's version of #1. "17 of 35 right · 24 points", 2nd. Rows: Who goes
home? 7 of 13, **14**. Idol, 5 of 13, **5**. Most of us, 5 of 9, "the couch's hardest", **5**,
with the rings in the same four episodes as Alex's. Immunity, "It never happened", **0**.

**The marks, line and numbers:** the same reading as #1. The rings lining up with Alex's helped me
here: that's how I worked out that a ring means "didn't count for anyone", not "I skipped it".

**What a loser wants that isn't here:** where I lost to Alex. Nothing on the card compares me with
the winner: no "Alex 11 of 13" next to my 7 of 13. The page's standings table above has that by
episode, not by question.

**Confusing or misread:** "14" next to "7 of 13" (the same 2-each problem). The immunity row.

## Top five confusions, most serious first

1. **The boot order contradicts itself.** At 17 and 18 a small second face (Devin, Eric) sits on a
   ticked photo. 21 is Sharonda with a cross, right above "Who wins? You called it: Sharonda". With no
   key, I can't tell whose face is the actual order and whose is my pick, and the card seems to say I
   both got and missed the winner.
   **Fix:** one rule a person can read: the big face is who went out; my pick shows small only when
   it differs, and then the slot gets the cross (never a tick with a second face). Put a one-line key
   on the card ("Big: who went out · small: your pick"). Label 21 "Winner" and bracket 19–21 as the
   final three, so the season picks below agree with the grid.

2. **The numbers on the right aren't labelled and don't reconcile.** "22" next to "11 of 13 right"
   (and 14 next to 7, 8 next to 4) reads as a bug until you add up the column and find "Who goes home?"
   is worth 2 each. On Bank night the rows add to 1,831.7 but the header says 1,951.7. Weekly calls and
   the boot order show no number at all.
   **Fix:** label the unit and the rate on each row ("22 pts · 2 a right answer", "+670 net"). Make
   every row sum to the header, with any other source of points as its own row (bonus bets, season
   picks). Show a number on every card, even if it's "10 right".

3. **The ring tile means three things and looks like a checkbox or a zero.** It means "never
   happened", "hasn't happened yet" (on episodes already over) and, in "most of us", "didn't count".
   As an outlined square it reads as a box to tick or the digit 0. "Who wins immunity? It never
   happened", 0, for a whole Survivor season reads as broken.
   **Fix:** one mark per meaning, none of them a bordered empty box. Use a flat dash for "didn't count"
   with its reason on the row ("no majority on Ep 2, 3, 5, 6"), and a clearly pending look only for
   episodes not yet scored. A question that never scored all season shouldn't sit there as a dead row
   with a bold 0. Hide it, or say once why it never counted.

4. **"The couch's hardest" sits in my personal line and can land on my best row.** Mid-season it
   tags "4 of 5 right" while I went 0 of 2 on the next question. It reads as a judgement of me, and a
   wrong one. It also moves between rows from shot to shot.
   **Fix:** say whose stat it is and give its number ("hardest for the couch: 9 of 20 between you"), or
   move it into the opened row next to everyone's results. Never put a group stat on the line that
   describes me.

5. **I can't find an episode on a strip, and nothing invites a tap.** Only the first and last squares
   are numbered, so "rolled over twice" or "the moment call" can't be traced to a week. The squares
   are about 20 pt, too small to look tappable, and the chevron doesn't say what opens. Some rows also
   don't name what was asked ("Build a ticket", "The moment call", a second "Who goes home?" set apart
   only by "· the pot").
   **Fix:** make a square tappable at a real touch size (or open the row on a tap) to show that
   episode: my answer, what happened, what the couch said, points. Mark special weeks on the strip
   itself (a rollover, a void week). Give every row its actual question as the title ("Who goes home?
   (shared pot)", "Call the moment: …").

## Smaller notes

- Riley, who lost, gets no comparison with the winner by question. "Alex 11 of 13" beside "you 7 of
  13" is the one thing a loser opens this card for.
- The headers count differently: "25 of 35 right" (rings left out), "44 of 52 bets won" (immunity left
  out), "18 of 21 in place". The "of" number changes meaning between cards.
- "YOUR SEASON PICKS" under the boot order is outside the card, in a different style, and is the only
  place the boot order's story makes sense. It belongs inside the card, above the grid.
- Units vary: "points", "bank", "+" amounts, decimals. Bank night says "your shares came to 61.7
  points" in a card about a bank.
- "Right when you named what most of the couch said" uses "named", as if I said it out loud. "You
  score when your pick matches the couch's most common pick" is plainer.
