# Every stat, for the data lover: Castaways › Stats

2026-12-21, night. The user, after [round 2's](episodes-round2.md) story: "I'm liking the direction you're taking on the episodes and castaway
tab. But I don't see ways to see specific stats such as votes against and survived, went on a journey, etc. So far yours is looking good from
grandma, but data lover is missing out on getting more obscure stats." Round 2's design stands and is being built; this page is the missing
half. Each skill's part is in the order they ran, then the check and what came of it.

## 1. What lives where (Intent: organize)

**What's wrong today isn't that the stats are missing.** Totals holds 17 of them, inside chips named for the show's parts, so you must know that
a journey is under "Journeys", seven chips along, past the edge. By episode has four. Everything else the season tracks (Lost their vote, Played
a Shot in the Dark, Sent to Exile) is in neither. And both views open on controls: five rows before a number.

**The one change:** a stat is a place you go to, not a setting you turn. Stats opens on who leads what; a stat has its own page.

| Level | Its one question | Unit | Opens |
| --- | --- | --- | --- |
| **Stats** (the leaders) | Who's the best at what? And: where's the stat I'm after? | a stat, with its leader | a stat; a person; the table |
| **A stat** | Who has the most of this, and on which nights? | a person's total (Totals) or their nights (By episode) | a person, on that stat |
| **A person, on that stat** (sheet) | What happened on this night? | one night | that episode; all of theirs |
| **A person, whole** | What are they the best at? | a stat, with their place | that stat, on them; compare |
| **Two people** | Who's ahead? | a stat, both numbers | that stat |
| **The table** | Everything | a number | a person, on that stat |

**Two taps to any stat:** Stats, then the stat, whichever it is. "Who survived the most votes?" is answered on Stats itself; "by night" is that row.

**The list builds itself** (`read.ts partsOfSeason`, `stats.ts`): the show's parts from the season's own rulebook in the order it runs them, each
moment under the part it belongs to, whatever happens anywhere under Along the way, how people left, then your games' points. A show's own words
throughout. Four things are worked out, not listed in a rulebook, for any show whose people vote someone out: Votes survived, Votes against, Most
votes in one night, Voted right, and Who voted for whom.

**The four favourites** aren't typed either: the four parts with the most going on, each by its own result (what's won there, the votes where it's
a vote, the first thing got where it's an idol). Survivor 51: Won Reward, Won Immunity, Votes survived, Got an idol. A show with fewer parts takes
its stats that happen most.

**Labels.** The rulebook's, less what the part already says ("Won the Immunity challenge" is Won Immunity). "Votes survived" is the rulebook's
"Received votes at Tribal Council and survived", counted in votes instead of nights. "Voted right" beats "Voted with the majority" for a share:
it's what fans call it. "Who voted for whom" is the table every fan knows from the show's own pages.

**Finding by words:** the search reads the label, the rulebook's full sentence, the part's name and the plain words people use ("idol", "votes
against", "exile"), any order, any ending. A castaway's name finds them. Nothing found says so, and says what you can do.

**Points come last,** each as "Points in Lineup League". A watcher has none, and nothing says so.

**Turned down:** a longer row of chips over the grid (it adds a control to the page that has too many, and the 30th chip is 20 swipes away); one
big table as the page (right for one reader in ten); the stats inside each person only (it can't say who leads).

## 2. The structures (Intent: wireframe)

```
STATS                        A STAT                       PERSON × STAT (sheet)
Watched all 13 [Faces|Stats] ‹ Stats                      DEVIN              ‹ › ✕
┌ face Won Reward    Mike 6 ┐ VOTES SURVIVED ▾             Votes survived · Most of anyone
│ face Won Immunity  ...    │ Totals  By episode   Whole ▾  photo  10 votes
│ face Votes survived Devin │ ┌ the leader, a plate ┐      ▁ ▁ █ ▁  a bar a night
└ face Got an idol   ...    ┘ face name  nights     n      Episode 8 · 8 votes ‹ ›
Lately: [Went on a journey]   face name  nights     n      who wrote it, in faces
[ Find any stat          ]    ...                          All of Episode 8
Every stat         As a table None: 9 people               All of Devin's stats
 Reward … Immunity … Tribal …
```

| Screen | Its job | Zones, in order | Never on it |
| --- | --- | --- | --- |
| Stats | who leads, and the way to any stat | where you are and Faces or Stats on one line; four leaders; lately opened; find; every stat by part, each row its leader's face and number | a filter, a chip of parts, a key |
| A stat, Totals | the ranking | back; its name (which is also the way to any other); two views and one filter on one line; the leader; everyone with any, their nights in words; who has none, folded | a second stat's column |
| A stat, By episode | the nights | the same top; episodes across; a row a person; the key along the foot, always in sight | rows of nothing: whoever has none is folded |
| Who voted for whom | the voting table | who left along the top; a row a person; in each square, the face of whoever they wrote down | a number |
| The table | everyone by everything | names held at the left, parts and stats held at the top, the next column cut at the edge | a filter |

**The awkward ones** have a form each: **a count a night** has its number in the square, in five steps of green; **yes or no** is a full square with
no number in it; **a share** is full for right, outlined for wrong; **once all season** is a single plate, who and when, with the way to that
night; **nobody yet** says so and offers to add it if that's wrong; **a night whose votes aren't in yet** is a grey column, and never a zero.

## 3. What's seen first (Perception-First Design: solve)

**The problem:** someone has a stat in mind ("who survived the most votes?") or just wants to know who's good. What stops them is a page that asks
three questions back (which part, who, when) before it says anything.

- **Foundation, load.** *Constraint:* three to five things at once. *Violation:* five rows of controls, 13 columns and 21 rows arrive
  together. **R1. The first view is four leaders and one way to find the rest; every control waits until you've chosen a stat.** **Citations:**
  Cowan (2010) for the limit; Sweller (1988) for load that isn't the task.
- **L1, first impression.** *Constraint:* the largest thing is taken as the point. *Violation:* the largest thing was a switch. **R2. The first
  number is in the top third, and it belongs to a face.** **Citations:** Lindgaard et al. (2006) for the first blink; Treisman & Gelade (1980)
  for size and picture popping out.
- **L2, fluency.** *Constraint:* a mark is read by what it meant last time. *Violation:* one grid drew a count, a yes and a half with the same
  square. **R3. A number is a count, a full square is a yes, an outline is a miss, grey is "not in yet"; a zero is never drawn for a thing
  nobody knows.** **Citations:** Reber & Schwarz (1999) for ease and felt truth; Cleveland & McGill (1984) for reading position before shade.
- **L3, what they'll do.** *Constraint:* people tap the thing they're looking at, and miss small ones. *Violation:* a 20 px square.
  **R4. The whole row is the target. It opens the person with the night you touched picked out, and a miss is one step to put right.**
  **Citations:** Fitts (1954) for target size; Norman (2013) for a slip that costs nothing.
- **L4, deciding and trusting.** *Constraint:* a surprising number is doubted until its parts are shown. *Violation:* "10" with no nights.
  **R5. Every number says where it came from in the same row (its nights), one tap from who did it; and Back goes where you were.**
  **Citations:** Hertwig & Erev (2009) for shown over described; Pirolli & Card (1999) for following a scent.

**The first view of each** (390 x 844; the top third ends at 281):

| Screen | First | Second | Third |
| --- | --- | --- | --- |
| Stats | the first leader's face and number | the other three | Find any stat |
| A stat | the leader's plate | the stat's name | the drop to second place |
| By episode | the brightest square | whose row it is | the column it's in |
| Who voted for whom | the column where every face is the same | who left that night | the odd one out |
| A person | their face | what they lead the season in | the rest of their numbers |
| Two people | the two faces | the longer bars | how often they voted together |

## 4. The shape (Impeccable: shape)

Operate, in Prime Time, nothing new in the world. Nobody could be asked mid-session: the user's words above are the answers, and their review is
the confirmation.

- **Job:** a commercial break, or an argument on the couch. "No way, Devin had more votes than anyone."
- **Focal moment:** the voting table filling with faces: the night everybody wrote the same name looks like it.
- **The plate again, for one thing:** whoever leads. The four leaders and a stat's own leader are the app's lower third; every other row is quiet.
- **Left alone:** Faces; round 2's grid, which is this one's By episode, now for any stat; Episodes' cards.
- **Not doing:** medals, a rank number beside every row (the order says it), red for a "bad" stat, a chart where a sentence does, a tick anywhere.

## 5. The data as a picture (the dataviz skill)

- **Totals** are magnitude: a bar on one shared scale, cut into its nights (a gap of 2 px, the biggest night brightest), with the nights in
  words under the name. The words carry the episode, because "8" in a block could be read as eight votes.
- **By episode** is magnitude over two axes: round 2's heatmap and its validated green ramp (run again: all four checks pass). A yes or no takes
  one step of it, so a journey never looks like "a bit of a journey".
- **Who voted for whom** is identity: 16 people got votes, twice what colour can tell apart, so the mark is their face.
- **Two people** are one measure on one scale from a shared middle. Whoever's ahead is lit, the other grey: which side it's on says who.
- **The table** is the table view of all of it, so nothing depends on a shade. The best of each column is green and bold.

## 6. The check, and its one batch

Three fresh agents, frames only, once each: [the critique](every-stat-critique.md) 26 of 40, [PFD](every-stat-pfd-eval.md) 71 of 100, [the cold
read](every-stat-cold-read.md) by a superfan, then a grandmother (simulated). The scores are from before the batch. The question was answered: Devin, 10,
with no tap; Episode 8, with one. Then one batch and one confirming look.

| Found | Now |
| --- | --- |
| "Voted right" disagreed with the voting table (it read the record's majority results, the table read the names) | both read the names, so they can't disagree. The record's own "Voted with the majority" stays a stat of its own |
| "Kilby and Maggie, 4 of 4", and Maggie had 3 of 3 | a tie is the same number and the same tries |
| Episodes 12 and 13's votes missing, and Devin's 10 looked final | "through Ep 11" on the leader's plate, and which nights aren't in under the stat's name; "None recorded", never "Nobody this season" |
| Second place's bar was longer than first's | one length a vote on every row, the nights in the order they happened |
| "10 got no votes", of people who'd been voted out | "never survived a vote against them"; "Nights with no votes" |
| Nobody said who won | the winner is first, once you've watched the finale |
| Journeys two screens down | a row that jumps to each part of the show |
| The dot meant three things | an empty square wasn't at the vote, a dot was there and got none, grey isn't in yet; all in the key |
| "The pages count 8 and name 9" | "The recaps count 8 and name 9 people", then who cancelled votes and who went home instead |
| Two pairs of arrows, alike | the night's stand around the night |
| The table was hard to steer | the line over it is the stat picker, and the sorted column is always on screen |
| Green for a loss, in the table and side by side | the lead is white there |
| A person's page began with their photo and a button | what they lead comes right under their name; Compare after it |

**Turned down, with why:** another colour for setbacks in the grids (green is "how much" there, in the season grid the user liked; a second ramp would sit beside
the grey that means "not in yet"). **Open:** a night with two votes shows the one vote that's known each (the voting table says which episodes); Below Deck's long sentences;
a photo that shows a whole body gives a small face on a plate; a cancelled vote isn't marked in the squares, only in the night.

## 7. What isn't tracked yet

| Not kept | What there is | survivoR has it for a finished season (PLAN-diy.md, "A show's own sources") |
| --- | --- | --- |
| Confessionals | nothing | not in the tables we read (`src/lib/game/sources/survivor-r.js`); the package lists a confessionals table, so check it first |
| Days lasted | the episode they left in | in its castaways table: check the column before promising it |
| Challenge placings | 1st always, 2nd twice (Eps 7 and 9), 3rd never | `challenge_results.order_of_finish`, where a challenge has an order |
| Sit-outs | Episodes 1, 3, 4, 5 and 6 | `challenge_results.sit_out` |
| Who an idol was played for | that one was played, and that votes were cancelled | `advantage_movement.played_for`, `votes_nullified` |
| Jury votes | the winner only | `jury_votes` |
| Episode 12 and 13's votes; the second vote on Eps 8 and 10's nights | counts for 8 and 10, nothing for 12 and 13 | `vote_history`, a row a vote, both councils |

A later step, not this one: the reader exists and files nothing. It runs days behind an episode, so it completes a season, never a night.

## 8. For the build

- **Whose list:** `stats.ts` (pure) and `read.ts` (`partsOfSeason`, `votesOfSeason`) are the lab's. In the app the list belongs beside `lib/stats/show.ts`, and the votes in the
  season's stats read (it already stamps vote-records.ts), each cut at the viewer's mark on the server.
- **The new screens are routes,** so Back and the phone's back are the app's own: Castaways' Stats, `/stats/<stat>`, `/people/<name>`, two people, the table. The sheet's a sheet.
- **"Lately" and the last view (Totals or By episode)** are a convenience of the phone (localStorage).
- **It replaces round 2's top on By episode** (its chips, two menus and key), not its grid: the grid, its ramp and the red foot carry over. A name opened round 2's season line; the
  person's sheet on a stat takes that place, its bars the same nights. For points the line against everyone's can stay in it.
- **Greys:** someone who's left is grey only while others are still in.
- **Motion:** a sort glides the rows (420 ms, the app's restack). Nothing else moves yet.
- **Running it:** `episodes-lab-world.js up --stage=complete|after|traitors|below-deck`, then `episodes-lab-shots.js --set=stats|stats-other --out=.ui-atlas/every-stat/shots`,
  `episodes-lab-film.js --only=votes,find,chart,table,statdoors --out=.ui-atlas/every-stat/film`, `story-every-stat.py`, `story-build.py`.

**Noticed, left alone** (for whoever builds it, or the main session):
- **Today's Totals leaves out every part nobody "decides"** (`lib/stats/show.ts showChips`): all of Below Deck's charter, 10 of its 13 counted things.
- **Today's table shows, of people still in, "Completed a murder task" and "Played a recruitment offer"** on The Traitors: only a Traitor does those, and the rule is that a role is told once
  they've left (`cast-stats.ts secretEvents` reads for the role's name, and these don't say it). The lab shows what the app does today.
- **Survivor 51, Episode 11:** the votes have one against Thien, and the accepted results have no "Received votes and survived" for them that night, so no game scored it (in the local copy,
  restore_finale; check production's). No result says who got no votes that night either.

**The story:** https://claude.ai/artifact/QJubUXzUAuWYNRZhZtYDSL (private). Waiting on the user: Stats opening on the leaders with a page for each stat (recommended), or today's one page with an
"All stats" button in its row.
