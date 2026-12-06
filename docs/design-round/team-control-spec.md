# Your team, as one control: the page spec (D4b round 1)

Step 1 of docs/DESIGN-PROCESS.md (Intent: structure; `journey`, since the question is how someone decides their team), 2026-12-05.
The user: "each of these questions require a minor design session to have the best control possible to help the user design their
game correctly", then "we just have to make sure these 'family' of questions are designed properly". The team is the first family:
how many each person picks and who scores each week are 105 of the 199 questions real answers asked
(`scripts/dev-test/open-questions-asked.js`, docs/PLAN-describe-anything.md D4b).

## The decision, and what's wrong with deciding it today

People decide a team in one thought: "draft 5, start 3", "pick 3, they all count", "six each, your best four count". Today it's
three separate controls from the catalog's `size` change: a stepper "On a team" (1 to 14), a choice "Who scores each week" (You
choose who plays / Your best count / Everyone counts) and, for the first two, a stepper "How many of them". None shows what the
choice does:
- **The size has no sense of the cast.** In a draft where nobody shares, 13 castaways still in for 4 of you means 3 each at most;
  past it the page quietly fits the game (fitCouch: fewer each, or shared). The stepper offers 14.
- **"You choose who plays" and "Your best count" read alike** until you've played both: one is a weekly move before every episode,
  the other is nothing to do.
- **The size and who scores are one picture split in two.** "5, of which 3 play" is easiest to see as five seats with three lit.

## The structure: one control, the team as you'll have it

The team is one control wherever it's asked (Describe's "left open" counts it as one question; the setup screen's Your team opens
on it). In rank order:

1. **The team, drawn:** a seat for each pick, the ones that score each week lit, and one line saying it ("5 each · you choose 3
   to play each week"). It changes the moment anything below does.
2. **How many each:** the count, with the cast against it: in a draft nobody shares, "13 still in for 4 of you: up to 3 each" (the
   count stops there, and asking for more says what would change: "4 each means two of you can have the same castaway");
   shared, "anyone can be on several teams".
3. **Who scores each week:** three choices, each with what it asks of you weekly, said plainly: "All of them count: nothing to
   do", "Your best 3 count: nothing to do", "You choose 3 before each episode". The number in the two that have one is part of
   the choice (one control, not a second stepper below it).

| Situation | First | Then | What changes |
| --- | --- | --- | --- |
| A draft nobody shares (by turns) | the team drawn | how many each, with the cast's limit | the count stops at the limit; past it, the line offers sharing (the setup screen's own "Make it shared") |
| A draft where anyone can share (in private) | the team drawn | how many each | "anyone can be on several teams"; no limit but the cast |
| Late in a season, few still in | the team drawn | the limit first ("6 still in for 4 of you: 1 each") | a game that can't seat everyone says so before Start (today's Start bar warning) |
| Everyone counts (an Outlast-style game) | the team drawn, every seat lit | how many each | who scores collapses to one line, "they all count", when the game's own scoring needs it |
| You choose who plays (a lineup) | the team drawn, the starters lit | who scores, its number | "you choose 3 before each episode": the weekly move named |

## Paths and returns

- A tap anywhere applies at once: the drawing, the line, the setup screen's Your team row and the Start bar follow. No ask.
- On the setup screen: Your team → this control → Done back to the game, its row marked Changed with Undo (today's).
- On Describe's answer: the control sits in "left open" as one question; the game's screen below shows the same team.

## Left out, and why

- **How the draft runs** (by turns, in private, out of a hat, bids): the picking family's round; this round only reads whether
  anyone can share, for the limit.
- **Who can be picked** and **what scores** (moments or how long they last): their own families (picking; scoring).
- **A bench's waivers and pickups:** the season's rules, not the team's shape.
- **More than 14:** the engine's own limit stands.
