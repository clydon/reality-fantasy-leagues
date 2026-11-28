# Round 2f: Score it for every show

The user, 2026-11-27: "remember how universal this needs to be ... the Challenge, Amazing Race, Big Brother, SNL, etc. ...
use informative graphics if it helps intuition and speed of entry." Round 2e's tap-through holds; this pass makes its
answers fit every show's shapes and gives each step a graphic that says what it asks before it's tapped.

## What the shows ask (from the rulebooks; Big Brother has none yet, so from the show)

| Show | Who answers | Segments, in order | What gets scored |
| --- | --- | --- | --- |
| Survivor | people, in tribes | Reward · Immunity · Tribal Council | a tribe wins; a person wins; votes read; who's out |
| The Challenge | people (Veteran/Rookie) | Daily challenge · nominations · Elimination | the daily winners (often a pair or team); nominated and survived; the elimination: two face off, the loser goes home; captain |
| The Amazing Race | **teams of two** | Roadblock · Detour · Pit Stop | first to check in; last (eliminated, or a non-elimination leg); who on the team did the Roadblock; a time penalty, a wrong turn (each time) |
| Big Brother | people | Head of Household · Nominations · Veto · Veto meeting · Eviction | HoH winner; **the two nominees**; Veto winner; was the Veto used, on whom, the replacement; eviction votes; who's evicted |
| SNL | the episode (sometimes a cast member) | Cold Open · Monologue · Sketches · Weekend Update · Musical guest · Goodnights | the host broke character, a cameo, a recurring character (each time); who broke, when it's a cast member |

## The answer types, and the graphic for each

Every tile on "What happened?" carries a small picture of what it will ask, so the tap is never a surprise.

| Answer type | Asks | Picture on the tile | Shows |
| --- | --- | --- | --- |
| Lands | nothing more | a ✓ | SNL moments; a segment with one possible answer |
| One | one person or team | one dot | title quote; HoH; first to the Pit Stop |
| Any | any number | dots and + | played an advantage; got votes |
| Exactly N | a fixed number | two slots | Big Brother's nominees (2) |
| Count | +1 each tap | tally marks | cried; a time penalty; host broke character |
| Votes | a tap per vote, then who's out | a ballot with a number | Survivor, Big Brother eviction |
| Face-off | one of two | VS | Challenge elimination; Big Brother's final two |
| Yes or no, then who | a question, then a person | Y / N | was the Veto used? on whom? the replacement |
| Order | 1st, 2nd, 3rd | 1-2-3 | individual challenge; Pit Stop first and last |
| A group | a tribe or team | a block | tribe immunity |
| An amount | a number | # | Below Deck tips |

## The episode rail

Step one starts with the episode's segments as a rail (from the rulebook's order): done ones ticked, the one on now lit.
The tiles under it are that segment's moments plus the likeliest any-time ones; tapping another segment on the rail shows
its moments. It answers "where are we?" and "what can happen now?" in one glance, and it's the same rail for every show.

## Teams of two

When the rulebook's unit is pairs (The Amazing Race), every answer is a team: one tile with both faces and the team's name.
A moment about one member (the Roadblock) asks the team first, then splits that tile into its two people.

## After the check

PFD 69/100 (Round 2e: 73); Impeccable 28/40, "build it after one batch". The batch: each tile's boldest mark is a miniature of
the screen it opens, one distinct shape per type (they had looked alike and sat faint beside moment icons, now gone; the key is
a frame of its own); the rail became quiet tabs, ticked only once something in that segment is scored, with none on SNL; the
Veto is one screen (the two nominees or Didn't use it); the Roadblock is one tap on a team split in two; pick 2 saves on the
second tap; who-then-whom added (a U-Turn, an advantage played for someone); one back style (the previous question); white
checks; no colour bars on stand-in initials; plain words. Reports: `.ui-atlas/stories/casual-r2f/check/`.

## From the rulebook

Derived with no per-show code: each moment's answer type, who can answer and why, the segments' order, ways out. Gaps the engine
needs (PLAN-casual-backend.md 2.8): how many a pick picks; a second person on a result (to whom); a moment on one member of a
team; an "at risk" set a result changes (the Veto's save and replacement); an optional person on a talk show's moment; a
result's segment and time; Big Brother's rulebook.
