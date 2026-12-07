# Creating a game: every value drawn (round 24c)

The user, 2026-12-07: "we want all the capabilities the controls for these to be dynamic ... if there's a game type or capability
with a number of lives and you set the number of lives to four lives it would show four hearts." Then: "Yes start."

Rounds 24 and 24b ([create-a-game-journey.md](create-a-game-journey.md), [create-a-game-parts.md](create-a-game-parts.md)) gave every
rule a place. This round makes every value visible as it changes. Same mock (`.impeccable/mocks/create-a-game/index.html`), same walk
(`scripts/dev-test/walks/create-a-game.js`, now 95 steps, 95 as expected), and the coverage check now declares every control.

## Every control: drawn or said

`scripts/dev-test/create-coverage.js` reads all **109 controls** (the 70 rules' and a question's own) from the catalog and requires each
to be declared ([create-a-game-coverage.md](create-a-game-coverage.md), "Every control: drawn or said"):
- **Drawn (43):** the part's picture changes with the value. Each names its picture and the mock frame that shoots it; `--check`
  fails when either is missing.
- **Said (66):** the summary over Start says it. Each gives its reason: an edge case (a tie, a quiet night, someone away), a rule of
  play (even money or the couch's odds), a small number the summary already says, a time, or a choice of words.
- **To draw (2):** a question's "How many to name" (name slots) and "Over the next (episodes)" (a window on the strip): declared,
  not in the mock yet.

## The pictures

One picture at the head of a part, never one per control. Each is drawn from the values on every change.

| Part | The picture | Its values |
|---|---|---|
| A team | The team's slots as faces: the ones who play lit, the bench dimmed behind a rule; everyone lit when everyone counts | On a team, How many of them, Who scores each week |
| Last one standing | Hearts for lives, shields for forgiven picks, buyback tokens and their cost; "no way back in" with none | Lives, Wrong picks forgiven, Buy back in, its cost |
| Together | Shared hearts over the couch's faces | Shared lives |
| A race | A track to the target, a tick a week at the couch's usual pace, the leader on it; "past the finale" when it would be | The target |
| Knockouts | The couch down the season strip: who goes at each cut, the episodes after the end faded | When, every how many, how many go, one left |
| Head to head | The final as its bracket (none, top 2, top 4) | A final at the end |
| A stake | Chips: how many one guess can take | A guess can take |
| A parlay | Its legs linked, the pay on the end | Pays (×2, ×3, ×5 as 2, 3, 4 legs) |
| A ticket | The least guesses solid, up to the most dashed | At least, at most |
| The bank | The big number | Everyone starts with |
| How the draft runs | Its way drawn: the snake of turns, cards face down, the hat, a bid | The draft, the budget |
| A cap | The cap as a bar, a sample team's prices filling it, what's to spare | The cap |
| One from each | The team's slots ringed in each group's colour | Across |
| A slot for a pair | Extra slots that each hold two | Slots |
| Keepers | Last season's faces with a lock | Keep |
| A captain | A face wearing its multiplier | Scores |
| Points multiply | The season strip, the multiplied stretch lit with its × | When, Counts |
| Secret Traitors | The couch with the Traitors masked, linked when they know each other, their name under them | How many, their name, knowing each other |
| Teams | The couch split into its teams | How many teams |
| Sharing a team | One team card with its people | People on a team |
| A head start | A newcomer with their points a week | Points an episode |
| A pick | Silhouettes, ticked (stays) or starred (scores) | Picks an episode, Pick |
| A rotating host | This week's host and their questions as lines | Questions a host sets |
| A new card | Its lines | Lines an episode, who picks them |
| A shake-up | The strip marked where each chosen change could come | A new draft when |
| A question asked | The strip lit on each episode, or the first only | Asked |

**The rules the pictures keep:**
1. **One picture per part,** at its head, with one line under it. Calm surface, depth below.
2. **Held height:** a picture's box is the same height at its lowest and highest value (walked: lives 2 to 4, a team 3 to 5).
   What can't be drawn in its box becomes a number (a card's lines past 8: "+4"; a host's past 6).
3. **One moment of motion:** only what's new since the last value pops in (scale and fade, 320 ms), never the whole picture; none
   under reduced motion.
4. **No yellow:** the pictures are bone, grey and the cast's own colours; Live Red only for hearts and for who goes out.

## Limits that follow the couch and the cast

Drawing the values exposed values the engine allows but this couch can't play. A stepper now stops at what **this couch** and **this
cast** allow, greys its + and says why under its label:
- **On a team:** in turns, out of a hat or by bids, 3 each with 13 still in for 4 ("The most: 13 still in, shared by 4"); picking your
  own, everyone still in. Round 24's own frames had 5 each in turns, which needs 20: fixed everywhere (the menu's square, the setups,
  the summaries).
- **Changing the way fits the team:** going from picking your own (5 each) back to drafting in turns fits the team to 3, said in the
  toast with Undo ("Teams fitted to 3 each (was 5): 13 still in for 4").
- **Traitors:** at most 3 for 4 of you ("leaves someone of the 4 to fool"). **Teams:** at most 4 ("one each for 4 of you").
  **Sharing:** at most the couch. **Keepers:** at most the team. **A ticket:** its least never past its most.

This is the screen's limit, not the engine's: the engine still holds its own (lives 1 to 5, a team 1 to 14). The build reads the couch
and the cast from the start page's context (start-spec.ts already carries both; BACKLOG 413 for a property pool).

## Walked (95 of 95)

New paths: dyn-lives (2 to 4 to 5, + greyed, down to 1, a shield, the buyback gone, the tile above following), dyn-team (3 with why,
picking your own then 5, everyone counts, back to turns fitted with Undo), dyn-race (25: about 5 weeks; 100: past the finale),
dyn-knock (every 3, half: one left at Ep 11, the rest faded), dyn-traitors (3 and stopped, 1 with no link, named Mole), dyn-teams (4 of
one), dyn-parlay (×5 four legs, ×2 two, 10 chips), dyn-asked (once: one lit). Older paths updated where this round changed the design
on purpose (a team fitted to the cast, a greyed − at its limit, the masks' markup). One run had a path time out mid-way; it passed alone
and on the confirming run (noted, not chased).

## Open

- The caption under a picture and the summary over Start can say the same thing ("buy back in once for 5 points"): the copy pass
  keeps one (the caption for the part, the summary for the game).
- Together's hearts sit a little wide.
- Two drawn controls not drawn yet: a question's name slots and its window.
- The said controls' reasons are the design's claim; a later look on the built screens confirms each summary really says its value.
