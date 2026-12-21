# Episodes round: the structure (Intent)

2026-12-21, step 1 of the round (docs/DESIGN-PROCESS.md), by Intent's wireframe skill, from [the study](episodes-study.md). It says what's
on the tab, in what order, and where every job of today's tab goes. The directions are built on the real route as a dev-only lab, so
there's no separate wireframe file. Next: [episodes-first-view.md](episodes-first-view.md) (perception), then
[episodes-shape.md](episodes-shape.md) (the look).

## The job

**Tonight tells the story; Episodes keeps the record.** Someone opens Episodes to answer one of three things:

1. What happened in that episode? (everyone)
2. What did one person do, and what was it worth? (the data lover)
3. That's not right. (whoever noticed)

The third is why the tab is worth having. It has to be reachable from the thing that's wrong, not from the foot of the page.

## What's on a phone today (Episode 6 of the real season)

Today's list says who left and your points; an episode's page repeats Tonight's story, then your games, and ends in "Something wrong in
this episode?". Correcting one result takes six steps: the row, a scroll of about three screens, the button, a person out of 14, one of
their results, a reason, then a note typed in your own words. "Wrong person" never asks who the right person was. Eleven of the page's
buttons are one tribe challenge. Two results show their code names (`playedShotInTheDark`, `lostVote`).

## The moment, the thing this tab is made of

One moment is **who, what, which episode**, and carries:

| Part | Where it comes from | Shown |
| --- | --- | --- |
| Who | a person, several, or a tribe (when everyone in it who took part has the result) | always |
| What | the show's own rulebook words | always |
| Your points from it | your points game on this show | on the row; a watcher has no such column |
| How sure | the pages that reported it, by name | on the row only when it's thin ("1 source"); in full once opened |
| What it was worth to everyone | each game that scores it | opened |
| Where it stands | Being checked, Fixed, Kept | on the row, only when there's something to say |

A tribe's win is one moment, to read and to fix. A moment worth nothing (Carter's mutiny) is still a moment: it shows, with a plain 0.

## Fixing one (the same in every direction)

Tap a moment. It opens as itself: who, what, who says so, what it was worth. Then four plain choices and one for the unsure:

| The user's word | The choice says | Then | The outcome shown before sending |
| --- | --- | --- | --- |
| Modify | **Wrong person** | tap the right face, or the right tribe | Jelly → Devin, and every player it moves |
| Modify | **Wrong moment** | tap what it really was | Won the reward → Chosen for the reward |
| Add | **Someone else too** | tap the other face, or the other tribe | the second winner beside the first |
| Remove | **It didn't happen** | nothing more to pick | the moment struck out |
| Second opinion | **Get a second opinion** | look it up again, or ask one person | says what it can change (below) |

And **Add a moment**, for something that isn't there at all: Score it, typed. "idol" with nobody named asks which idol moment, then who.

Three taps from the row to sent: the row, the choice, the face; then the one button. Nobody types unless they're adding.

**Afterwards,** the row says where it stands, in the same place, to everyone on the couch who has seen the episode:
- **Being checked**: the result is still the old one. Whoever sent it can take it back.
- **Fixed**: the new result, and what it moved.
- **Kept**: the old result, and who says so ("Kept. TVLine and Paramount+ say Jelly won").

## A second opinion: what it is, and what it can change

Both of the user's meanings are kept, because they answer different doubts:

| | **Look it up again** | **Ask Riley** |
| --- | --- | --- |
| Who answers | the bot, reading its sources again about this one moment | one person on the couch, by name |
| What comes back | the sources by name, and what each says | yes or no, and a few words |
| Can it change the result? | **Yes.** An episode that isn't final takes the new answer. After final (noon the next day) this is the second look the rules already ask for | **No.** It's shown beside the result. A "no" offers the fix, already filled in, for the bot to check |
| Who can be asked | | only someone who has seen the episode; anyone behind is shown, and why they can't be asked |

The two choices say it themselves: "Can change the result" and "Just their answer".

## Three directions

All three share the bar, the season strip (Tonight's own component), the moment, the fix and the foot. They differ in **what a row is.**

### A. Who did what: a row is a person
```
bar · strip
EPISODE 6   I Love Crying · final            + Add
YOUR TEAM
[face] Jelly        Voted with the majority ·       +2
                    nobody voted for her
[face] Devin        ...                             +2
EVERYONE ELSE
[face] Kristin      Found an idol · won immunity    +4
...14 rows
```
A tap opens the person in place, their moments a row each; a tap on one of those is the fix. Answers question 2 best. Its cost: a tribe's
win is said eleven times, and a missing winner is an absence nobody can see.

### B. What happened: a row is a moment
```
bar · strip
EPISODE 6   I Love Crying · final            + Add
REWARD
IMMUNITY
[Toka][Dina]  Won immunity                          +0.5
[5 faces]     Sat out                               -0.5
VOTE OUT
[Ori]         Voted out                              0
[Ori]         Played a Shot in the Dark
[2 faces]     Voted with the majority               +2
IDOLS AND ADVANTAGES
[Kristin]     Found an idol
```
Sections are the show's own parts in the order the show runs them, so a missing one shows as a hole ("Reward: nothing recorded · Add").
Answers questions 1 and 3 best. Its cost: one person's night is spread over the page, so a face opens that person's night.

### C. The season: a row is a person, a column is an episode
```
bar
Points | Immunity | Reward | Idols | ...
          1   2   3   4   5   6   7   8   9 ... 13
[Sharonda] 2   1   4   ...
[Eric]     ...
[Ori]      1   2   0   1   3   1   out
```
Every person down the side, every episode you've seen across, the points in each cell. Picking a kind of moment instead of Points marks
where it happened: every idol of the season in one look. A cell opens that person's moments that night, and the same fix. Answers "the
season across episodes", which neither A nor B can. It can't stand alone: at 390 it holds numbers, never words, so nobody reads "what
happened" from it. **It's the second view of A or B, "This episode" and "The season".**

**Going in, B with C behind a switch is the likely answer:** the tab's reason is the record and fixing it, B is the only one where something
missing can be seen, and tapping a face in B gives A's answer for one person. A is built so the user can disagree.

## Situations

| Situation | What the tab does |
| --- | --- |
| An episode past your mark | The strip's box stays an empty outline. If its results are in: "Episode 9 is out. Seen it?" and the reveal, nothing else |
| Early results (before noon the next day) | Who left is in; the other sections say "Coming by noon", not "nothing recorded" |
| Nobody left (Below Deck) | No vote-out section. The sections are that show's own parts |
| Two left (The Traitors: a murder and a banishment) | Two sections, each the show's own word |
| Two winners of one thing (the finale) | Two rows, "1st" and "2nd", never one overwriting the other |
| A watcher | Everything but the points column. A watcher can fix and add |
| Nothing recorded at all | "Nothing recorded yet" and the ask to get it (today's Get the recap) |
| Solo | As a couch, without "Ask someone" |

## Every job today's tab does, and where it goes

| Today | Goes to |
| --- | --- |
| The list of episodes: who left, your points | The strip (who left) and the season view (your points) |
| Next episode's row, what's still to air | The strip; Tonight has the countdown and who's set |
| Results in but hidden: Reveal | The strip's box, and the locked page above. Same ask first |
| Aired and waiting for results: Get them | The episode's page, in place of its sections |
| Who's up to which episode, who hasn't started, who isn't sharing | The strip's faces; Tonight's "where everyone is" sheet |
| Waiver weeks between rows | The foot, "Also from this episode" |
| Who went home, their place | The vote-out section |
| What happened: the write-up | Tonight's recap pager. Here: its headline only, a tap to the recap |
| No recap yet: Get it; look it up again | Tonight's pager; and "Look the whole episode up again" at the foot, for anyone |
| Immunity and reward winners | Their sections, a tribe as one |
| Your GIF, Discuss | Tonight ("On the couch") |
| Your games, best scorers | Your points are on each row and totalled at the top, a tap to Games on that episode. The season view ranks everyone |
| Show calls, Prediction Sheet and bingo results | The foot, "Also from this episode", unchanged |
| Moments the couch added | A row like any other, in its section, "From the couch" |
| "A twist the rulebook doesn't have" | The foot, unchanged |
| Corrections to this episode, house rulings | On the moment itself, and listed at the foot, "Changes to this episode" |
| Something wrong? | Gone from the foot: it's on every moment |
| Fix who went home (whoever runs a game) | The same fix, on the vote-out. The maker's overrule sits in the opened moment |
| Replay the reveal | The foot |
| A streaming season's drop; getting it ready | The strip and the locked page, as today |
| The desk's read-only view | The same page with no fix, no add |

## Left out, and why

- **A clock on each moment.** Research doesn't know the minute. If someone scored it live, the opened moment says "scored live at 42:10".
- **A vote on whether a fix is right.** The user's rule: a couch can't vote a wrong result in.
- **A page a moment, or a comment thread on one.** The chat is a tab away.
- **"How sure" as a percentage or a badge on every row.** We have the pages' names; a made-up number would say less.
