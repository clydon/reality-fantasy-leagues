# Every stat: Perception-First evaluation

2026-12-21. One pass of `perception-first-design:evaluate`, from the rendered frames only. All positions are CSS pixels (frame pixels divided by 2), on a 390 x 844 phone unless a line says otherwise.

## Score: 71 / 100

| Layer | Score | In a line |
|---|---|---|
| Foundation, how much to hold in mind | 78 | One question per screen, sections in the show's own words. The grids explain themselves only in part. |
| Layer 1, the first look | 82 | Big real faces, the person's name, then a big number. The best layer. |
| Layer 2, ease of reading | 64 | One visual language throughout, but two charts draw the wrong thing longest or tallest. |
| Layer 3, does what it says match what it shows | 56 | Several labels claim something another screen contradicts. The weakest layer. |
| Layer 4, the way to the next thing | 74 | Everything leads somewhere sensible. The home's biggest plates don't look tappable, and a person's page asks before it tells. |

(78 x 1.5 + 82 + 64 + 56 + 74) / 5.5 = 71. No critical fault, so no cap applies. Nearest anchor in the skill's set: "good", 70.

## Who it's for, and does it answer them

**The grandmother** wants a face, a name and one number. **The data lover** asks who survived the most votes, and which night was the worst.

The answer comes in one tap. On s-home, "Votes survived, Devin, 10" sits at y = 336. On v-totals, Devin's own line reads "8 in Ep 8, 1 in Ep 5, 1 in Ep 10" at y = 227. On v-episode the two brightest cells stack in column 8. v-night then names who voted. That path is the strength of the whole piece.

### The bar: first number above y = 281, with a face

| Frame | First number | Result |
|---|---|---|
| s-home (also at 667, Traitors, Below Deck) | y 177 to 198 | Passes. Below Deck's faces are too small (finding 9) |
| v-totals | y 208 to 229 | Passes |
| v-episode, v-right-episode | about y 240 | Passes |
| j-episode, x-points | about y 220 | Passes |
| t-table, t-votes | y 200 to 210 | Passes |
| p-two | y 233 to 261 | Passes; it belongs to the pair |
| v-night | y 264 to 292 | Straddles the line |
| p-devin | y 371 to 392 | **Fails by 90** |
| v-chart, v-chart-night, x-once | none | Fair: a face is the answer there |

**Five big things at most:** s-home has exactly five (banner, the switch, the leaders, search, the list). v-totals, v-episode, p-devin and p-two have five or fewer. v-chart shows about 45 faces, but as one regular grid, which reads as one thing.

**Every number says where it came from:** true on v-totals, v-night and p-devin's two leaders. Not true on s-home, x-points, or anywhere the last two nights are missing (findings 3 and 7).

## By layer

**Foundation, 78.** Works: one stat per screen, two tabs, people with nothing folded into "14 never did". Costs: a dot means different things on different screens, and a reader has to carry that. *Cowan 2010: working memory holds 3 to 5 chunks. Sweller 1988: load from the presentation takes room from the task.*

**Layer 1, 82.** Works: the leader's face is 92 wide on v-totals and the order is face, name, number. x-once turns "it happened once" into a portrait instead of an empty chart. Costs: Below Deck's crops, and p-devin's first number. *Lindgaard 2006: the first look is judged in about 50 ms, on layout, images and weight. Fogg 2003: what isn't prominent isn't counted.*

**Layer 2, 64.** Works: two type voices, one green, red only for going home, grey text at about 7.7 to 1. Costs: bar lengths that disagree with their numbers, missing nights drawn as the tallest columns, 7 px digits. *Reber and Schwarz 1999: what reads easily is believed, so an easy bar that is wrong is believed too. Wertheimer 1923: things that look alike are read as alike.*

**Layer 3, 56.** Works: "Only Lewis", "5 tied" and "Nobody this season" are honest and plain. Costs: findings 2, 3, 4 and 5 are all a screen saying something another screen contradicts. A polished page makes those errors more convincing, which the skill calls a fluency trap. *Clark 2013: each mismatch is a prediction error the reader stops to resolve.*

**Layer 4, 74.** Works: "All of Episode 8" and "Everything Devin did" name exactly where they go. Costs: findings 6 and 7. *Pirolli and Card 1999: people follow labels that predict what's behind them. Green and Swets 1966: a target has to stand apart from what's around it.*

## Findings, ranked

**1. v-totals: the leader's bar is shorter than second place's.** Layer 2, major.
Devin's 10 is drawn 226 long. Jelly's 9 is drawn 250. Eric's 8 is 222, almost the same as Devin's. The same 8 votes in Episode 8 are 180 long for Devin and 222 for Jelly. The eye compares the bars before it reads the digits and decides Jelly leads. Devin's bar also runs small, big, small while his line says big, small, small. p-two has the same fault across rows: a "1" is 27, 45 or 68 long.
*Reber and Schwarz 1999; that length is read before digits is practitioner observation.*
**Change:** one length per vote for the whole list, set by the space the leader's row has (about 22 per vote here). Write the line in episode order: "1 in Ep 5, 8 in Ep 8, 1 in Ep 10". On p-two, one scale for the whole page.

**2. t-votes and s-home: "Most in a night" leaves out the night they went home, and doesn't say so.** Layer 3, major.
Maggie shows 7 votes against and a dot under "Most in a night". Cristian shows 7 against and 1. Carter shows 6 and 1. The data lover's "which night was the worst?" gets a wrong answer for everyone who was voted out, side by side with the number that disproves it.
*Clark 2013.*
**Change:** count every night, going home included, so Maggie shows a real number. If the stat must be nights survived, name it "Most survived in a night" in the table, on the home and in the title.

**3. v-night, v-chart-night and v-totals: missing nights look like the biggest nights, and the totals look final.** Layers 2 and 3, major.
On v-night the empty columns for 12 and 13 are 68 tall. The real 8-vote bar is 56. The eye lands on the grey pair first. "Not in yet" could mean Devin wasn't in the show yet. On v-totals, "Whole season" sits at the top while the note that 12 and 13 are missing is at the very bottom of the scroll, about y = 1005. At the end of s-home-whole, "Nobody this season: Jury votes" sits on a season with a named Sole Survivor.
*Green and Swets 1966; Fogg 2003.*
**Change:** draw a missing night as a short grey mark on the baseline, 6 tall. Call it "Votes not known yet". On v-totals say "Through Episode 11" where "Whole season" is. List jury votes as "Not known yet", never "Nobody".

**4. s-home-whole: two labels say something untrue.** Layer 3, major.
"Voted right, Kilby and Maggie, 4 of 4": v-right-episode shows Maggie at 3 of 3. "Got no votes, Jelly, 7": Jelly has 9 votes against her, second most of anyone. The reader takes the words at face value, then meets the opposite one screen later.
*Clark 2013; Reber and Schwarz 1999.*
**Change:** "Voted right, 100%", with "Kilby 4 of 4, Maggie 3 of 3" beneath. Rename the other "Nights with no votes against".

**5. v-night: the heading says 8, then nine faces follow.** Layer 3, major.
"8 votes against" at y = 464, then nine portraits, then "The pages count 8 and name 9" at y = 630. A grandmother has no idea what "the pages" are. The one honest note about the source is the hardest line on the sheet to understand. Sharonda's name is also cut to "Sharo..." beside 260 of empty space.
*PFD learning 18: the system's workings shown as the reader's problem. Clark 2013.*
**Change:** put it in the heading: "8 votes against", then "Our sources name 9 people, so one of these is wrong". Print Sharonda whole.

**6. p-devin: the first number waits until y = 371.** Layers 1 and 4, major.
The portrait takes y 52 to 240 with an empty panel to its left. Then "Put someone beside Devin" takes the next 51, before the page has said one thing about Devin. The eye goes face, name, a request, and only then "10".
*Fogg 2003; Thaler and Sunstein 2008: what comes first is read as what matters.*
**Change:** put "10 votes survived, most of anyone" in the empty panel, above his name, near y = 100. Move "Put someone beside Devin" below his two leading stats.

**7. s-home: the four big plates don't say "most", where the number came from, or that they open.** Layers 3 and 4, minor.
"Won Reward, MIKE, 6" is a label, a name and a number with no claim joining them. The small rows below have an arrow. The big plates don't, so the largest things on the page look like the least tappable. Mike's portrait fills the first two plates, and "Won Reward, Mike, 6" appears again at y = 638.
*Pirolli and Card 1999; Wertheimer 1923.*
**Change:** write the label as the claim ("Most rewards won", "Most votes survived"), add the nights in the same small line ("Ep 5, 8 and 10") and the same arrow as the rows. Give Mike one plate with both numbers, and the freed one to another person.

**8. v-chart, v-right-episode, v-episode: the dot means several things.** Foundation, minor.
On v-chart it means "No vote known". On v-episode it means no votes against, and on j-episode it means didn't go; neither key says so. On v-right-episode Mike has a dot at Episode 8, though v-chart-night shows him voting for Devin that night. The reader can't tell "wasn't there" from "didn't count" from "we don't know".
*Sweller 1988; Wertheimer 1923.*
**Change:** leave the cell blank when they weren't at Tribal Council. Keep the dot for zero. Use the grey mark from finding 3 for not known. Give a cancelled vote its own outlined cell, and put whichever ones appear in the key.

**9. Below Deck s-home: the number belongs to a uniform, not a face.** Layer 1, minor.
The photos are standing portraits, shown whole. Heads on the two-person plate are about 10 wide, and about 7 in the rows. The eye reads two white shirts and three teal ones. Survivor and Traitors heads fill the same space and work at once.
*Lindgaard 2006; Fogg 2003.*
**Change:** crop every portrait to the head and shoulders before it goes into a plate or row, with the head at least 60% of the tile's width. When people tie, show at most two faces.

**10. v-episode and x-points: the digits in the cells are 7 tall.** Layer 2, minor.
The cells are 19 wide and 43 tall, and the digit uses a sixth of the height. A grandmother sees the green but not the count. On x-points nearly every cell is filled, so the digits are the whole message. The shades have no key there either.
*Reber and Schwarz 1999.*
**Change:** 11 tall for whole numbers and 9 for halves, in the same cell. On x-points add one line under the title: "Brighter means more points that night".

## The three to do first

1. Finding 1: one scale for the bars. Layer 2, about +8. It is the only fault that gives the wrong answer at a glance on the main question.
2. Findings 2 and 4: make the labels true. Layer 3, about +14.
3. Finding 3: missing nights small, and named at the top. Layers 2 and 3, about +6 each.

Expected after these: about 78. These gains are judgement, not measurement.

## What this pass didn't do

Frames only, no motion, taps or screen reader. Whole-page renders of v-totals and v-episode, and v-most, were opened to check findings 1 to 3. The bars on v-most show the same scaling fault. The skill also asks for the top fixes rebuilt as HTML and an insight log entry; neither was made, since the job was this paper alone.

> *Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
