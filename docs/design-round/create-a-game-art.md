# Create a game: every graphic, by code name

The user, 2026-12-07: "for all our images for the tiles and different graphics, give me its code name and its visual description. i want
to give you a fresh redesigned set." Every graphic Start a game, Make a game and the setups draw, by the name the code uses, what it
stands for, and what it looks like today. Written from the code (gallery-bold/icons.tsx, sport.ts, the create-a-game mock).

## Handing back a set

- **Pictograms (section 1):** one SVG each, named `<code>.svg`, a 48 by 48 viewBox, one colour (the app paints it with `currentColor`),
  solid shapes with details knocked out as holes, no background. Readable at 24 px (a tile's corner, a question row) and 40 px (a tile).
- **The rest (sections 2 to 6):** the same rules, or a drawing of the idea; most are built in code from the game's values, so a new
  look is a description or a single glyph, and the code redraws it with the counts.
- Generated art lands in `public/art/generated/` with its versioned name and the manifest (docs/VISUAL-ASSETS.md); a new set keeps the
  old files, so we can compare.

## 1. Game pictograms (62)

Each show game has its own; sports games borrow one (the app's map, sport.ts); rule rows borrow one by a word (icons.tsx WORD).

| Code name | Stands for | Looks like now | Show game | Sports games that borrow it | Also called by the word |
|---|---|---|---|---|---|
| `fantasy` | Fantasy league: pick a team | Three busts side by side, the middle one larger, a small star above it | Fantasy league | Game-night draft, Head-to-head points, One-week draft, Season points | plus, team |
| `h2h` | Head-to-head league: you vs a friend each week | Two busts facing each other, a lightning bolt between them | Head-to-head league |  | versus |
| `outlast` | Outlast: your people last longest | An hourglass, the sand run mostly to the bottom | Outlast |  |  |
| `bestball` | Best ball: your best count by themselves | Three busts on a three-step podium, the middle step tallest | Best ball | Best ball |  |
| `auction` | Auction draft: bid for your team | A gavel tilted mid-strike over a flat sound block | Auction draft | Auction draft |  |
| `cap` | Salary cap: a team under a budget | A price tag with a bust on it and a hole at its point | Salary cap | Salary cap | tag |
| `market` | Stock market: buy and sell like shares | Four rising bars with an up-arrow cutting across them | Stock market |  | chart |
| `guillotine` | Guillotine: the lowest is out each week | A row of small busts above a dashed line, one bust dropped below it | Guillotine | Guillotine league | cut |
| `reverse` | Reverse draft: out early scores most | A bust with a U-turn arrow beside it, going up and back down | Reverse draft |  |  |
| `hat` | Out of a hat: names drawn at random | A top hat (brim and crown) with a sparkle at its corner | Out of a hat |  |  |
| `spread` | One from each tribe | Three tall cards side by side, a bust on each | One from each tribe |  |  |
| `keeper` | Keeper league: keep some from last season | A padlock with a bust on its body | Keeper league | Dynasty league, Keeper league | door, keep |
| `onemoment` | One-moment draft: one moment scores | A single drop with a small star beside it | One-moment draft |  |  |
| `pool` | Survival pool: pick who stays | A life ring (buoy) with four bands | Survival pool | Survivor pool | streak |
| `lives` | Last one standing: lives | Two hearts, the second one cracked | Last one standing | Beat the Streak | heart |
| `norepeat` | No repeats: never the same pick twice | A circular refresh arrow with a slash through it | No repeats |  | repeat |
| `picks` | Weekly picks | A bust with a tick badge at its lower right | Weekly picks | Pick'em |  |
| `objectives` | Objectives: hit targets | A ring with a flag-like arrow at its upper right | Objectives | Pick a few | filter, target |
| `confidence` | Confidence picks: rank how sure you are | Three stacked bars, each shorter than the one above | Confidence picks | Confidence pool | rows |
| `sheet` | Prediction sheet: a few questions each episode | A clipboard with two ticked lines and one empty box | Prediction sheet |  | check |
| `seasonpred` | Season predictions: who wins, the final few | A crown above a bust | Season predictions |  | crown, star |
| `bootorder` | Boot order: the order they go | Three small busts stacked top to bottom, a long down-arrow beside them | Boot order |  | order |
| `most` | Who does it most? | Three drops growing in size from left to right | Who does it most? | Home run pool, Scorer pool |  |
| `calls` | The show's calls | Two overlapping speech bubbles, the front one ticked | The show's calls | First scorer | chat |
| `overunder` | Over / under a number | A horizontal line, an up-arrow above it and a down-arrow below | Over / under | Against the spread, Over / under, Over/under pick'em |  |
| `pairs` | Who outlasts whom | Two busts under a bar, an arrow lifting the right one | Who outlasts whom |  | pair, slot, two |
| `split` | The final vote split | A pie with one slice cut out | The final vote | Winner and margin | pie |
| `quote` | Title quote: who says it | A speech bubble with large quotation marks | Title quote | Score predictor | book |
| `seal` | Seal your winner: a sealed early call | An envelope, its flap closed by a star seal | Seal your winner |  |  |
| `bank` | Betting pool: a bank of points to bet | Three stacked pill shapes with dots (a stack of chips from the side) | Betting pool | Betting pool |  |
| `props` | Prop bets | A ticket with notched sides and three text lines | Prop bets | Prop sheet | ticket |
| `parlay` | Parlay: calls linked, all must hit | Two chain links joined | Parlay | Same-game parlay | link |
| `pot` | Split the pot | A bowl split in two holding three coins | Split the pot |  |  |
| `double` | Double or nothing | Two overlapping poker chips | Double or nothing |  | coin, times |
| `jackpot` | Jackpot: unclaimed points roll over | A poker chip inside two circling arrows | Jackpot |  |  |
| `h2hpicks` | Head-to-head picks | Two map pins with a lightning bolt between them | Head-to-head picks | Head-to-head pick'em |  |
| `teams` | Team battle: the couch in teams | Two pairs of busts either side of a vertical divider | Team battle | Weekly high score |  |
| `race` | Race to a target | A checkered flag on a pole | Race to a target |  | flag |
| `coop` | Together vs the show | Three busts arm in arm (a bar under them), a heart above | Together vs the show |  | couch, hands |
| `twovone` | Two against one | Two busts left of a divider, one bigger bust on the right | Two against one |  |  |
| `vsbot` | Me vs the bot | A bust and a robot head either side of a vertical line | Me vs the bot |  | bot |
| `bingo` | Bingo | A card with a 3x3 grid of circles and squares | Bingo |  | calendar |
| `trivia` | Trivia | A speech bubble with a question mark | Trivia |  |  |
| `bingotrivia` | Bingo & trivia | A small bingo card with a question-mark circle overlapping its corner | Bingo & trivia |  |  |
| `livecalls` | Live calls: during the episode | A stopwatch with a lightning bolt on its face | Live calls | Live calls | clock |
| `traitors` | Secret Traitors | A masquerade mask on a stick | Secret Traitors |  | mask |
| `host` | Rotating host | A studio microphone on a stand | Rotating host |  | mic |
| `majority` | Match the majority | A crowd of five busts, the centre one forward, a tick above | Match the majority |  | crowd |
| `bounty` | Bounty hunters | A five-point star with a round hole in its middle (a sheriff's badge) | Bounty hunters |  |  |
| `twist` | Twist of the week | A die showing five, a curved arrow over its corner | Twist of the week |  | dice |
| `solo` | Solo predictions: just you | One bust under a grey spotlight cone | Solo predictions |  | eye, one, person |
| `beatbot` | Beat the bot | A robot head with a tick badge at its lower right | Beat the bot |  |  |
| `minis` | A season of mini-games | A square, a circle and a triangle in a row above a line | Season of mini-games |  | stack |
| `halves` | Two halves | A circle split down the middle, the right half hollow | Two halves |  |  |
| `redraft` | Redraft on a shake-up | A bust inside two circling arrows | Redraft on a shake-up |  | join, shuffle, swap |
| `twoshows` | Two shows, one league | Two TV screens joined by a short link, a grey bar under them | Two shows, one league |  | tv |
| `none` | Fallback: no game, or none | A ring broken by a diagonal gap |  |  |  |
| `s-cats` | Sports: head-to-head categories | Four vertical bars of differing heights (a column chart) |  | Head-to-head categories | grid |
| `s-roto` | Sports: roto | A gauge arc with a small needle |  | Roto |  |
| `s-bracket` | Sports: a playoff bracket | Bracket lines converging to one final slot |  | Knockout bracket, Playoff bracket |  |
| `s-squares` | Sports: squares | A 5x5 grid with one square filled |  | Squares |  |
| `trophy` | Sports: pick'em and playoffs | A trophy cup with a star on it, on a base |  | Playoff fantasy |  |

## 2. A question's kind (7)

| Code name | Stands for | Looks like now | Where |
|---|---|---|---|
| `qk-who` | A question that names someone | A solid bust (head and shoulders) | Question rows, Add a question |
| `qk-yesno` | A yes-or-no question | The letters Y/N set in condensed caps | Question rows |
| `qk-overunder` | An over/under | Borrows the overunder pictogram | Question rows |
| `qk-howmany` | How many | A # set in condensed caps | Question rows |
| `qk-order` | An order (who goes in what order) | Borrows the bootorder pictogram | Question rows |
| `qk-most` | Who does it most | Borrows the most pictogram | Question rows |
| `qk-chips` | Spread chips | Borrows the pot pictogram | Question rows |

## 3. How you win, its eight tiles

| Code name | Stands for | Looks like now |
|---|---|---|
| `win-total` | Most points | Three rising bars, the tallest lit bone |
| `win-h2h` | Head to head | Two lettered faces (A, J) with VS between |
| `win-race` | Race to a target | A progress bar part-filled, the target number at its end (follows the value) |
| `win-standing` | Last one standing | A row of red hearts, as many as the lives set (follows the value) |
| `win-knockouts` | Knockouts | Three lettered faces, the last dimmed and struck through |
| `win-weeks` | Most weeks won | Five blocks in a row, three lit (weeks won) |
| `win-coop` | Together | Three lettered faces overlapping, the words VS SHOW |
| `win-worth` | Most worth | A number chip (146) |

## 4. Make it… shortcuts (8)

| Code name | Stands for | Looks like now |
|---|---|---|
| `mk-h2h` | Make it head to head | The text A VS J |
| `mk-race` | Make it a race | The number 50 |
| `mk-traitor` | A secret traitor | An eye with a slash (line icon) |
| `mk-bets` | With bets | The number 100 |
| `mk-teams` | In teams | Two people (line icon) |
| `mk-redraft` | Redraft at the merge | A plus sign (line icon) |
| `mk-lives` | Last one standing | A heart (line icon) |
| `mk-bots` | Computer players | A robot head (line icon) |

## 5. The parts of the live pictures (drawn as many times as the value says)

| Code name | Stands for | Looks like now | Where |
|---|---|---|---|
| `p-heart` | A life | A solid red heart; one per life | Last one standing, Together |
| `p-shield` | A wrong pick forgiven | A shield outline with a tick | Last one standing |
| `p-token` | A buyback | A ring with a circular arrow, its cost beside it | Last one standing |
| `p-track` | A race's track | A bar with a tick a week, the leader's face on it, the target number at the end | Race |
| `p-knock` | Who's still in, episode by episode | Small coloured dots per player in each episode's column, the cut one ringed red | Knockouts |
| `p-bracket` | A final | Lines joining players to a final slot and a trophy circle | Head to head |
| `p-chip` | A betting chip | A grey disc with a ring; one per point a guess can take | Bets |
| `p-leg` | A parlay leg | A small pill with the call's words, linked to the next | Parlays |
| `p-slip` | A ticket's guess | A small rectangle, solid for required, dashed for optional | Build a ticket |
| `p-snake` | The draft order | Two rows of lettered faces joined by chevrons, the second reversed | How the draft runs |
| `p-cardback` | A private pick | A face-down card with a face and a ? | In private |
| `p-tophat` | Out of a hat | A line-drawn top hat with faces beside it | Out of a hat |
| `p-bid` | A bid | A face with a large number (the bid) beside it | Bids |
| `p-capbar` | A cap | A bar divided into price blocks, a face in each | Prices and a cap |
| `p-groupring` | A slot from one group | An empty circle ringed in the group's colour | One from each |
| `p-pairslot` | A slot for a pair | Two faces together inside one pill outline | A slot for a pair |
| `p-keep` | A keeper | A face with a small white badge holding a tick | Keepers |
| `p-captain` | A captain | A face ringed bone, a white tag with x2 on its corner | A captain |
| `p-cell` | An episode | A rounded block with its number; lit, or carrying x2 | Points multiply, Asked, a shake-up |
| `p-mask` | A secret Traitor | A dark circle with a ? and a bone ring; linked by a dashed line when they know each other | Secret Traitors |
| `p-team` | A team of the couch | A dark box with Team N and its members' faces | In teams |
| `p-share` | A shared team | A pill holding two to four faces | Share a team |
| `p-newcomer` | A head start | A face with +N beside it | Head start |
| `p-pick` | A pick | A grey silhouette with a teal tick (stays) or a yellow star (scores) | A pick's own |
| `p-lines` | Questions or card lines | Grey bars stacked, one per question | A host, a new card |

## 6. The menu squares' drawings (built from the show's data)

| Code name | Stands for | Looks like now |
|---|---|---|
| `sq-faces` | A draft game | A row of real cast faces, as many as a team |
| `sq-silhouette` | A pick game | A grey silhouette with a tick (never a real face) |
| `sq-line` | An over/under | The line itself (5.5) as a big number with a ▾ |
| `sq-qlines` | A questions game | Three ? rows with the questions' words |
| `sq-card` | Bingo | A 3x3 card, the diagonal lit |
| `sq-own` | Your own | A dashed square with a + in a box |
| `sq-yesno` | A yes/no | Two pills, YES and NO |
| `sq-count` | How many | Three pills, 0 1 2+ |
| `sq-versus` | Head to head | Two lettered faces with VS |
| `sq-teams` | A sports matchup | Both teams' marks (DAL or PHI) |
| `sq-grid` | Squares | A small grid of squares, three lit |
| `sq-headshot` | A player's line | The player's headshot beside his line |

## 7. Interface line icons

The thin line icons (say it's sparkle, plus, minus, the chevrons, back, close, the save heart, a person, people, a tick, a robot, an eye
with a slash) come from the app's icon library (lucide); they're kept unless a new set covers them.
