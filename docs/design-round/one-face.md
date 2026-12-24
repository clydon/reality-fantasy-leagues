# One card for a face (BACKLOG 843)

> **Status (2026-12-23): drawn, and yes from the user.** Story: https://claude.ai/artifact/HPkW364WLvwMoh4MaZyQJX · to tap through: https://claude.ai/artifact/BZaW52YxLzSw3JCUsFeM7g.
> **Yes, 2026-12-23, about 10:45 PM**, with five more shows to see first; being built since, nothing live before they've looked.
> Built on branch `one-face`: "As built", below. The lab: `src/new/dev/face-lab/`, drawn with no server by `scripts/dev-test/face-lab-static.js`, checked by `face-lab-shots.js`.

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

## Five more shows (2026-12-23, late evening)

The user: "Yes to all. For the face card I want to see more examples on different shows to feel completely comfortable in the design". Drawn on Big Brother 28 (through Episode 15), The Traitors: New Blood (whole),
The Amazing Race 39 (Leg 6), Below Deck 13 and The Challenge 42 (Episode 4 each), from the app's own reads on a throwaway copy with nothing in it past those. Story: https://claude.ai/artifact/Vj4oCnfpTR6iQEQ7hUaChq. The parts and their order held on all five. What changed:

- **What they are tonight** is said beside "Still in": a title won or a naming, until somebody leaves or it's taken off them (`Holds`: Head of Household, nominated). From the rulebook: a segment everybody plays for safety, and one that puts people at risk.
- **It opens on their last episode that has something in it.** At three episodes a week most say nothing about most people. An episode with nothing has no "0" over it.
- **A secret role is told in the line of how they left** ("A Faithful, murdered Episode 2"); before that, no part of the card says it. What would give it away reads "Told once they've left", its points counted, as the app does today.
- **A team of two is one card** (`Two`): both faces (one photo of both shown once), both names, one tile in a list.
- **A race counts where they came** (`Places`): beside the points for somebody who plays, first for somebody who only watches; each leg says "5th of 8".
- **On a show nobody's voted off, their job stands where "Still in" would**; a main property of the cast (veteran or rookie) goes beside their team.
- **A tie is said** ("Tied 7th of 17"); no place at all when more than half are level. "Tied for the most" only of three or fewer.
- The way out is the show's own word, shortened ("Banished", "Lost the Gulag"), on the vote that sent them too. Leaving is always in the night's list, at 0 where it cost nothing.
- What's under the name keeps to its half, off the photo.

**Needs from the app:** The Amazing Race's cast is 26 people where its rulebook has teams of two (`cast.unit: "pairs"`), and a first name is the first word ("Ali" for "Ali & Joanna"); a full order's places (`decides: "fullOrder"`) are kept only as first and last.
**Not met:** a jury, a way back won, a season of partners (Cutthroat is three teams).

## As built (2026-12-24, on `one-face`; not live until the user has looked at the five shows)

**The story, today beside built, on six shows:** https://claude.ai/artifact/LGLHgc6xC9XBLRPELEdJ22. Walked on the built app at 390 and 320 with `scripts/dev-test/check-one-face.js` (every door, every way of choosing, somebody two episodes behind, somebody who only watches, the old addresses, the NFL) and `check-drill-doors.js`.

- **The card** is `src/new/face`: `model.ts` (what it says about somebody on a show; pure), `athlete.ts` (the same card for a sport's player; pure), `card.tsx` (how it looks). Change those two or three to change the card everywhere.
  `face.tsx` asks for what it needs (`ShowFace`, `AthleteFace`); the head is there on the tap, from what the face already had.
- **Three ways to open it, one card:** `openFace(seasonId, name, from)` over any of a show's screens (`face-host.tsx`); `{ kind: "cast" }` as a level of a game's own sheets (`show/game-sheets.tsx`); `Peek`, the i on a face where a tap picks, with the picking button in its foot.
  `from` is what was tapped: `{ night, game, stat, votes }`. It's open and marked where it always is.
- **Gone:** the castaway's sheet, the athlete's, a league's player sheet, the picks' person sheet, a person's page, their night, a stat's spot. `/cast/people/<name>` goes to `/cast?who=<name>`: Castaways with their card over it, and Back closes the card first. Side by side keeps its page.
- **Fix it:** "Not right? Fix it" under the open night goes to that episode with their card over it, where each moment is a tap. It says "Looked up by AI" there, as their night did.
- **The check:** `tests/one-face.test.js` with `tests/helpers/face-taps.js`. It reads every face inside something tappable and follows the tap, through props and state, to the card, to an i beside it, or to neither. Neither fails, unless it's on the list there with its reason.
  It found what the table above missed: a lineup's rows and tiles, a sport's lineup and its swaps, both lists of backups, who outlasts whom, a sport's plain list, Free agency; and an auction's teams, where a face opened
  its bids and never the person (now the card, with "See every bid" in its foot).

**Decided in the build:**
- **The reveal's slides stay as they were:** a face on a slide opens nothing. The card would say how the night ended before the slides do.
- "In your games" is the reader's own games. The old sheet listed games on the couch they aren't in, with nothing of theirs to say.
- A row that's one button (a lineup, a backup, a swap) has the i on its small face: `<Peek at="left-0 size-11">`.
- No i: where somebody says who did something (scoring a night, fixing a moment), a call with seconds on it, a trivia answer, a pair or a tribe, the runner's own tools, somebody's first pick from an invite. The list and the reasons are in the test.
- **The best fact about somebody leads** (the main session, looking at the story): "Received praise from a charter guest, most of anyone" and its number, on a line of its own, only where three or fewer share it and it happened more than once; a player's, top ten in the league. Where they're from and what they do is first in their story.
- Once a season's games are all over, the card shows those; while any is on, only the ones that are. A game with nobody in it (questions, a team game before its draft) isn't listed.
- A player's totals count what his league's list only ranks by the game: yards, points a night.
- A page opened from over the card takes the card with it (`ui/sheet-history.ts`: a navigation shuts every sheet that was up).
- An athlete has no Compare (there's no page for two of them) and no Fix.
- An athlete opened on a league's own pages (its Players, a team's best, a matchup's leaders) has no game of yours there to say whose he is, so a line does: "On your team and Riley's." Hurt is his roster's word wherever he's
  opened (`useLeagueRosters`), whether the row he was tapped on knew it or not.

## The build order (done, 1 to 6)

1. **The reads.** `castCard` is pure over what the app already asks for: the season's stats, every stat, the couch's games. One hook fetches them, shows the head at once from what the face already has, and fills the rest. `athleteCard` the same over a league's reads (`world.ts`'s is the shape, not the code).
2. **One door:** `openFace(who, from, choose?)` from a provider at the show's and the league's root. Every door in the table calls it; then the seven go, and their files.
3. **`WhoMark`** on every list a tap picks from; the faces that do nothing get the door.
4. **Fix a moment** moves onto the open night, with the rows tappable as on `NightSheet`. **Compare** is the page's own, one of them.
5. **Old addresses:** `/cast/people?p=` opens Castaways with the card up, and Back closes the card first.
6. **A check that fails when a face opens anything else** (`tests/`): no component outside `src/new/face` draws a person's sheet, and every face in a list has the door or the i. Without it, this comes apart again as it did after November.
7. Walk it on a made-up couch at 390: each door, each way of choosing, a reader who's behind, a league.

Also seen: a castaway's story is one of the few ways into the older episode page, and it goes with this, which makes 842 (an episode told in one place) a smaller job.
