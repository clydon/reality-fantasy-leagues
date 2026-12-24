# One card for a face (BACKLOG 843)

> **Status (2026-12-23, evening): drawn, waiting on the user.** Nothing is wired. Story: https://claude.ai/artifact/HPkW364WLvwMoh4MaZyQJX · to tap through: https://claude.ai/artifact/BZaW52YxLzSw3JCUsFeM7g.
> Branch `one-face` (over `structure-audit`). The card: `src/new/face/{model.ts,card.tsx}` and `Sheet`'s `clear`. The lab: `src/new/dev/face-lab/`, drawn with no server by `scripts/dev-test/face-lab-static.js`, checked by `face-lab-shots.js`.

**The user:** "I generally agree with #4 #7. Especially 4 for consistency and predictability."
**The aim:** whatever face you tap, wherever, the same card with the same parts in the same order, so after two taps you know where everything is.

## What opens today

| Card | Opened from | Leads with | Hasn't got |
|---|---|---|---|
| `CastSheet` (tall sheet) | about 60 places: Tonight, the Games tab, a game's page, standings, the watch along | Each episode, then the couch's games, with for and against | votes, ranked stats |
| `PersonPage` (`/cast/people`) | 9: Castaways, its lists, a comparison | Two stats, compare, votes | your games, points |
| `NightSheet` | 4, all on Episodes | that night's points and moments; **the only place to fix one** | everything else |
| `SpotSheet` | 5, all in Every stat | that stat by episode; arrows go to the **next person** | everything else |
| `PersonSheet` (picks and lineups) | 3 hosts on a game's page | their points in that game | the season |
| `PlayerSheet` (a league's Players) | 3 | a season's line; past seasons and form | your games as a list |
| `AthleteSheet` | an athlete in a game | that game's line | the season, a tap further |

So one face opens four ways on a show depending on the tab. The sheet was made one once before (November, `drill-person-sheet-spec.md`); each tab since then made its own. That's why the build ends with a check (below).

**No way to see who somebody is while choosing:** Pick who stays (the tap saves), most question pickers, polls, calls, a blind pick's teams, Free agency's rows, Score it, the draft tab's pool, the runner's pages.
**Faces that do nothing:** the reveal's slides, a matchup's leaders and team players, three in `league-moments.tsx` (1079, 1554, 2226).
**Three ways to choose:** Waivers' row chooses and its face opens; a sport's list opens on the name and picks on the ring; the draft room opens with Queue and Draft in the foot.

## Intent: the structure

1. **One order, always:** who they are · In your games · Episode by episode, one night open · Votes · Every stat · Everything that happened · Compare. A part with nothing for this show or this reader isn't there; none of the others move up past another.
2. **What was tapped is open, marked and brought into view where it always is.** It never leads.
3. **The row of parts** (Games · Episodes · Votes · Stats · Story) stays under the name, the one you're at lit: a card opened partway down says what's above.
4. **A night adds up.** Its bar, its total and its list are one game's points; what the moments don't come to is said ("Voted out", "Couch Cup's own rules"). The game is named and can be changed. Somebody in no game gets how many moments, not points.
5. **Whose points:** "What Jelly scored" over the games; "13.5 for you" only where that's different from what they scored.
6. **Choosing: no i, a tap opens the card; an i in the face's top right corner, a tap picks and the i opens the card.** The button that picks is the card's foot, always. Choosing is as many taps as it was.
7. **Arrows always mean the episode before and after.** Going from person to person on a stat is "See everybody's".
8. **Behind:** the card ends at the reader's own episode and says nothing about there being more.

**Both orders were drawn and tried on two cold readers** (AI ones: somebody who forgets where things are; a data lover), each given both without being told which was which. Both chose the fixed order: "things stay put", "after a week my thumb knows".
What it got wrong was opening partway with no sign of what's above; that's where the row of parts comes from. Also theirs: whose points, the name of the game on the chart, "Wasn't at the vote" apart from "Not known", one green, "2nd of 21".

## Perception-First: what it has to do

- **R1 (Foundation).** Same place, same part, whatever opened it: position is learned without trying and kept. Measured: the first two headings move 0 px over every door. **Citations:** Schneider & Shiffrin (1977) for consistent mapping becoming automatic; Chun & Jiang (1998) for learned layouts guiding the eye.
- **R2 (L1).** One face, one name, one standing readable before anything else; nothing else on the card as large. **Citations:** Treisman & Gelade (1980) for features seen at a glance.
- **R3 (L2).** Good, neutral and bad are apart by place and word as well as colour. **Citations:** Wertheimer (1923) for grouping by nearness and likeness.
- **R4 (L3).** Two parts open, three shut with the number that says whether to open them. **Citations:** Cowan (2001) for how few things are held at once.
- **R5 (L4).** Seeing who somebody is can never choose them, and the way to choose is always the same button. **Citations:** Norman (1983) for slips from one act meaning two things.

**First view at 390:** the head, the row of parts, two sentences, five games, the season's bars, the open night's total.

## Impeccable: the craft

`shape` set the card and `polish` finished it; one check and one batch of fixes. Its formal critique by two agents wasn't run: the cold readers did that job. The batch:
- A name of any length whole: it shrinks, then breaks, and the head grows with it; at 320 too.
- The i hangs off a small face's corner, so it never covers who they are.
- At 320 no heading breaks in two; before Episode 1 a game shows no points (Outlast's point for being in it isn't news); somebody who's gone was "Not picked yet", now "Nobody picked them".

`face-lab-shots.js` on 29 frames at 390 and ten at 320: nothing cut, nothing too wide, no target under 40 px, one order of parts, no page errors.

## Who it was drawn on

Voted out · winner · final three · a reader two episodes behind · somebody who only watches · nobody has them in a game · before Episode 1 · a show nobody leaves · no photo · a 24-letter name · back after going home · 30 episodes · an athlete · hurt · a bye · a score held · draft, bid, start, already used.

**Real:** Survivor 51's people and nights, one athlete's season. **Made up:** the couch, its games, the show nobody leaves, the one who came back, 30 episodes, the hurt athlete and the bye.
**Not drawn:** more than five games on one card (built: four, then "3 more games"), secret roles before they're told, teams of two, an athlete's past seasons and form (they go under Every number and Every game).

## To build, once the user says yes

1. **The reads.** `castCard` is pure over what the app already asks for: the season's stats, every stat, the couch's games. One hook fetches them, shows the head at once from what the face already has, and fills the rest. `athleteCard` the same over a league's reads (`world.ts`'s is the shape, not the code).
2. **One door:** `openFace(who, from, choose?)` from a provider at the show's and the league's root. Every door in the table calls it; then the seven go, and their files.
3. **`WhoMark`** on every list a tap picks from; the faces that do nothing get the door.
4. **Fix a moment** moves onto the open night, with the rows tappable as on `NightSheet`. **Compare** is the page's own, one of them.
5. **Old addresses:** `/cast/people?p=` opens Castaways with the card up, and Back closes the card first.
6. **A check that fails when a face opens anything else** (`tests/`): no component outside `src/new/face` draws a person's sheet, and every face in a list has the door or the i. Without it, this comes apart again as it did after November.
7. Walk it on a made-up couch at 390: each door, each way of choosing, a reader who's behind, a league.

Also seen: a castaway's story is one of the few ways into the older episode page, and it goes with this, which makes 842 (an episode told in one place) a smaller job.
