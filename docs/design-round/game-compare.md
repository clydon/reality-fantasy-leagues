# Comparing everyone's plays (show games, round 3)

> **Status (2026-12-01): Settled. Build from [show-games-build.md](show-games-build.md).** Everything here is chosen. On the chosen game page
> ([game-page-league.md](game-page-league.md)), everyone's plays are the results tab (Scores, Matchup, Picks or Answers), not a block
> under the move as "Where it lives" below first drew them. Round 3 of the show games redesign, on round 2's glance
> ([game-glance.md](game-glance.md)) and world (`scripts/dev-test/glance-world.js`). The mock: `.impeccable/mocks/glance`
> (`compare.js`). Nothing built. BACKLOG 318.

## The ask

The user, after round 2: is a comparison missing, a view into the other couch members' decisions? They asked:

- how we compare ourselves with others;
- how our weekly picks scored;
- how other players' lineups scored.

Some game types need this more than others. Something is missing that makes it feel like a competitive fantasy app against
others (or bots, or co-op, by the mode).

## What's there today, and what isn't

Today, on the same world (shots in the story):

- **Tonight's row** opens to everyone's starters with each one's points (sorted by season place, the middle folded behind "…"). It
  links to "See all 6", the episode sheet.
- **The episode sheet** lists everyone's night ("Tied 3rd of 6 that episode", the points) and steps ‹ › through episodes.
- **A person's sheet** (tap a name in the season grid) has their week-by-week bars, an episode's starters with points and why, and
  their castaways' season.

Missing:

- **Nothing on a first view** shows anyone's plays.
- **A friend is never beside you.** The sheets' compare is two castaways', not two people's.
- **The night has no story:** the call only one person made, the points you left on your bench, the start that cost you.
- **Pools and questions have no who-picked-whom or who-said-what.**
- **People's colours collide** (Jordan and Conor are both orange).

Round 1's "you beside them" was designed but drawn only for one kind.

## The design: a sixth question, every game

**"What did everyone play, and what did it score?"** Every game answers it the same way at its distance, from one more pair of
registry fields per main block. `decision` is what a person chooses an episode; `compare` is how everyone's choices are shown side by
side.

| Main block | decision | compare | What's drawn |
|---|---|---|---|
| team, race, worth, stages | lineup | box | Everyone's starters with each one's points, the night's best first; yours with why and your bench |
| picks, objectives, week | picks | box | Everyone's picks with their points |
| team (a draft that counts everyone) | team | box | Everyone's team, still in or out, each one's points |
| ladder (a pool) | pick | picked | Who picked whom, grouped by castaway, stayed or went home; who hasn't played it yet (behind) |
| ballot, slate | answers | said | Who said what, grouped by answer, the right one marked; who didn't answer |
| together (co-op) | answers | called | Who called it; the couch's nights in a strip (kept, by whom, or −1 life) |
| matchup, categories | lineup | pair | You and this episode's opponent, starter against starter, then the season between you |
| card, board | ticks, squares | box | Everyone's lines or squares |

**The night's awards** are generated from the same choices and shown above the plays. For a game of points:

- **The night:** the best score.
- **Only one:** the best-scoring choice only one person made.
- **Your miss:** your worst start, and whose bench it sat on. If you didn't have a miss, **left on your bench:** your bench's best.

Other kinds get their own:

- **A pool:** whose streak ended and who went home; a lone pick that stayed.
- **Questions:** who called it, or "nobody saw them coming".
- **Co-op:** who kept the couch's life, or the life lost.
- **Bots:** a bot is a person row like anyone, so "the night" and "only one" can name it; beat the bot reads as you against it.

**You and them.** Tapping anyone, anywhere (the field, the plays, a pair) opens **You and Riley**, never their sheet alone. Their
season is one tap inside. The sheet shows:

- **The top:** both faces, who leads and by how much.
- **The season:** "Jordan outscored you in 6 of 8", each episode's points as a pair of bars on a zero line (a bad night hangs below
  it), and the episode numbers you won marked.
- **The episode:** starter against starter, with the starters you both had marked "both".
- **A pool:** both pick strips with ticks and crosses, and both best streaks.
- **Questions:** both answers each episode, the right ones ticked.

## Where it lives

| Surface | Today | After |
|---|---|---|
| Tonight's board row | Opens to everyone's starters, sorted by season place | Opens in place (as today) to the night: its awards, everyone's plays best first, the way into the game |
| Game page | The season grid; sheets a tap down | Under this episode's move: Ep N's plays block, the last episode's everyone (yours with why and your bench), with ‹ for the night before |
| A person, anywhere | Their sheet, alone | You and them |
| A pool, questions, co-op | Not shown | Who picked whom, who said what, who called it |
| Head to head | You against this episode's opponent | Kept, starter against starter, then the season between you |

## Visibility (from the spec's places; the same for every kind)

- **Locks:** others' choices for an episode show only once it locks (picks, lineups, answers), as today. The next episode shows "3
  of 6 have picked".
- **Your mark:** results show only through it. Someone who hasn't watched shows as "Hasn't watched it", never their score.
- **Hidden starters:** `extras.hideStarters` keeps others' starters hidden until the episode's results.
- **Secret roles** never show.
- **Watchers:** someone on the couch who plays nothing sees everyone's plays, nobody marked as them.

## Data

| What | Where | Cost |
|---|---|---|
| Everyone's starters an episode, each one's points and why | the games read's `table[].weeks[].started` | Free |
| A bench's points (what each left out) | `castWeeks.points` for the team minus who started | Free |
| Everyone's pool picks, stayed or went | `table[].picks` | Free |
| Everyone's answers, once locked | the answers read | Free (another read) |
| Who's set for the next episode | `plays.next.set` | Free |

## Paths (walked on the mock, `scripts/dev-test/walks/glance.js`)

- **Tonight (Conor):** taps Last One Standing → it opens in place, "Jordan's streak ended: Aaliyah went home" with who picked whom →
  Open Last One Standing → its page → Back → the row still open → Back → shut.
- **A mis-tap (Joanna):** opens Couch Cup by mistake → taps Weekly Start/Bench → Couch Cup shuts, the lineup game's night opens (the
  night, only one, your miss).
- **Me beside Jordan:** the page's Ep 8 plays ("Only Jordan started Maggie") → Jordan's row → You and Jordan (6 of 8, Maggie
  against Alexis) → Back.

The walk: 24 of 24 as expected, with round 2's paths updated now that rows open in place.

## Noticed (for the build)

- **Co-op with someone behind.** In the viewer's copy the couch lost a life in Ep 7, though Sam (two behind) had that episode's
  answer right. Decided (the user, 2026-12-01): a behind player's answer counts once they catch up, so the life can come back.
  BACKLOG 325 (the engine step and its small design); the build draws the engine's verdict until then.
- **Today's colours.** People's colours collide across a couch (Jordan and Conor both orange). The mock gives each person one colour
  in every game.
- **Today's ranking in the row.** Tonight's open row sorts by season place, so the night's joint best (Sam) sits folded under "…".
  The design sorts the night by the night.

## Decided (the user, 2026-12-01)

1. **Yes:** tapping anyone, anywhere, opens **You and them**, with their own season one tap inside, never their sheet alone.
2. **Backlog:** the night's awards posted to the couch's chat once results are final (BACKLOG 322, its own design later).

Round 2's three and round 1's nudge were answered the same night: see [show-games-build.md](show-games-build.md).
