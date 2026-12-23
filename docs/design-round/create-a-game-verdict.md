# Create a game: does it feel good now? (2026-12-23, 1:30 to 2:00 AM)

**No. It works, and it's quick if you already know which game you want, but it opens on a wall of names, asks you to start the same game three times, and never lets you send it to anyone.**

| | Out of 10 | Why |
|---|---|---|
| **Grandma** | **4** (a show), 3 (a sport) | The faces are lovely and the yellow button is always there, but she has to choose between about twenty games named in sports words first, and "Your team is set" is followed by "0 of 3 starting" |
| **The data lover** | **4** (a show), 5 (a sport) | Every rule can be turned, but the page called Scoring shows no points, and the draft is ten people on "0 points" |

Walked on release 5's code, on a copy of production, at 390 x 844: Below Deck 13 mid-season (somebody at Episode 6 of 11 aired), Sunday's Patriots at Jets, tonight's Pistons at Hawks. Two readers who had never seen
it were given only the pictures and the job; their scores are the ones above, and I agree with them. The pictures are on this machine in `.session-loop/pp/verdict/` (they have the cast's faces, so they aren't committed).
Not judged: how fast the bot writes a typed game (it was off here; what the app says when it's away is good).

## How many taps

| | Taps from the show's Games tab | What's in between |
|---|---|---|
| Survival pool | **4**: Start a game, Survival pool, Start it, a face | Nothing. This is what the whole thing should feel like |
| Fantasy league | **21** | Start it, Start the draft, Start the draft now, two taps a person for five people, Lock in, then a lineup on a different page |
| Joining that same league | 8 | One tap a person: the friend who joins has it easier than whoever made it |
| Sunday's Pick'em | 3, after three screens of last week's results | The game to make is under the games that are over (tonight's basketball, with nothing over yet, has it on top) |

## The five things that cost most

1. **Nothing says where to start** (`1-same-faces.png`). Eight Pick a team tiles, most of them with the same three faces, so the picture says nothing; then Each episode, Other ways, then 17 saved games: four and a half screens. The names are for people
   who already play: Best ball, Salary cap, Head-to-head. The best-written ones ("Pick one crew member who will still be aboard") are the last thing on the sheet. The example to try is "Over/under on 'was promoted or appointed to a leadership position'".
2. **Started isn't started** (`2-zero-of-zero.png`, `2-third-start.png`). Start it, then "Start the draft: nobody can pick until you do", then Start the draft now. In between, a green tick beside "0 of 3 starting" and "Only 0 of your 0 are still in".
   After the picks, "Your team is set", then a lineup that isn't. No moment marks that a game was made: a small bar at the bottom, "the couch hears in 10 seconds".
3. **The numbers are hidden exactly where they matter** (`3-scoring-no-points.png`, `3-zero-points.png`). Scoring says "every moment at the rulebook's points" and shows none of them. "Only some moments: pick the moments that count" picks the first three by itself and
   there's no way to change which (start-gallery/index.js, `only`). The 18 moments and their points are drawn well on the game's own Scoring page, after it's made. The draft says "0 points" under everybody, though each person's sheet has six episodes of numbers.
   "A race to 50" is offered with five episodes left, then says it takes about 50.
4. **It's for an episode they haven't reached** (`4-make-a-game-on-ep7.png`, `4-what-comes-after.png`). Somebody at Episode 6 is offered games from Episode 12 only, and nobody says they must watch five more first. The other door, "Make a game on Ep 7", opens
   "Start with your TV", no game in sight; after that, one empty square and "The next challenge lasts 45 min" on a show with no challenges.
5. **There's nobody to send it to** (`5-nobody-to-send-it-to.png`, `5-manage-no-invite.png`). "Make a game on it with my grandson" ends at "Just you for now". No link, no Send, not on the game, not in Manage this game. The couch's own people are told; anyone else can't be.

## Is there a moment you'd show a friend?

One: **Your team** (`keep-your-team.png`), five big portraits after Lock in. Nothing before it. The setup is a form from top to bottom (four rows of ways to play, steppers, five settings, four more shortcuts, more rules), and Scoring and How you get them
are lists where up to half the rows are greyed out with why not. What moves: a face joins the row when a team grows, the toast slides in, the button shimmers while it starts. Those say something. The two moments that deserve it, the game being made and the
friends arriving, don't move at all.

## Keep

- **Survival pool's way** (`keep-survival-pool.png`): Start it lands on the faces, one tap plays.
- **The sentence over the yellow button** ("Everyone picks one person to stay in each episode, Episode 12 to the finale"), and the button never moving. The presets are right for most: to the finale, the couch, your own pace.
- **The sport's sheet** (`keep-sport-sheet.png`): real teams, a real line, a player's face, each tile a different picture, sorted by this game, this week, the season. The show's sheet should be this good.
- **A person's sheet in the draft** (`keep-persons-sheet.png`): every episode drawn, "1st of 10", Add to your team at the bottom.
- Undo on everything, what can't be had saying why, your own moments, and what it says when the bot is away.

## If there were only one change

**Open on one game, already made for this show and where they are, with its first move on it:** "Who's still aboard after Episode 7?", the crew's faces, tap one and it's started, then "Send it to someone". Everything there now sits under it as "Other games", and every setting under "Change it".
That one card removes 1, 2, 4 and 5 for Grandma, and gives the data lover a line to open for 3.

## Small faults seen on the way

A game made on a sport's one matchup says "Before each of their games", "Your season", "Game 1", and asks "Who wins?" twice on its page. "Together, against the show" on a football game. "Try it first" on a sport opens "No preview for this season".
"Who scores more in the 1st hal" is a name cut short and kept that way. "Castaway" on a boat. "The show's calls: 2 guesses each episode" never says what they'll be about. A ready-made game still has the older How long.
"With one moment's points changed" when nobody changed anything.
