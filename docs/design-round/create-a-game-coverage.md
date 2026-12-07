# Create a game: coverage

Written by `node scripts/dev-test/create-coverage.js` from the engine's catalog and the mock's frames (round 24b,
[create-a-game-parts.md](create-a-game-parts.md)). Don't edit by hand. `--check` fails when the engine offers something with no
part in the design, or a part's frame is gone from the mock.

**56 show bases, 48 sports bases, 70 changes, 24 question kinds, 8 question controls; 49 mock frames.**

## What the engine allows that Start a game doesn't offer today

| | Proven by | Drawn in |
|---|---|---|
| A question's thing counted, about whom, its line and its words | QUESTION_CONTROLS has no line or moment | a-ou, a-ou-what, a-ou-ownwords, a-own |
| Your own moments when making a game | flags.ts OWN_MOMENTS is off (plan step E8) | a-fantasy-scoring, d-scoring, d-bingo, e-stats |
| A season's suggested moments | flags.ts SUGGESTED_MOMENTS is off (plan step E5) | a-menu's Try examples; d-bingo's squares |
| A moment's points while making a game | The show's points has no controls (only the maker's Scoring page after start) | d-scoring |
| Sports: points for each stat | gallery-coverage: score.by=stats has no home | e-stats |
| Sports: a lock by the week | gallery-coverage: closes=weekly has no home | e-cats, e-week |
| A pick game made from a draft's base (and back) | gallery-coverage: get.by=pick, score.by=survive have no home: they're bases, never changes | a-menu: a pool is its own square (by design) |
| The show's calls as an answer | gallery-coverage: ask.answer=calls has no home: its base only | d-qtwists (The show's calls is a base) |
| A call that opens late, before the finale (opens: { last }) | QUESTION_CONTROLS has no opens (BACKLOG 326) | not drawn yet: a question's Opens row |
| Live: your own over/under with a line and unit | show-calls.tsx type OwnKind = "yesNo" \| "choices" \| "people" | c-own |
| A question about whom: everyone, each one still in, one of them, the next one out | QUESTION_CONTROLS has no about | a-ou (the about slot) |
| Votes against the next one voted out, as a season question | QUESTION_KINDS has no question settled by the votes against whoever goes home | a-menu's Over/under square, a-ou |
| Your own question in a season game: its words, an over/under with a unit | the catalog makes no own question (start-gallery has no ownQuestion) | a-own, a-ou-ownwords |
| Add a question opens what it added, never a silent duplicate | the catalog has no addQuestion: the sheet appends a default and opens nothing | a-add |
| Computer players' seats and how sharp, as the catalog's controls | the bot change has no controls (the sheet draws its own) | d-who-teams |
| Make it…: four shortcuts for each kind of game, then More ways | the catalog has no MAKE_IT (ladders.ts climbs by goal) | d-fantasy |
| Limits that follow this couch and this cast (a team, Traitors, teams, sharing, keepers) | the catalog has no limitsFor: steppers stop only at the engine's own limits (BACKLOG 413) | d-fantasy, d-traitors, d-who-teams |

## Every change (rule), by row

| Change | Part | Frame | Row · controls |
|---|---|---|---|
| The couch (couch) | Who's playing | d-who-teams | who · on/off |
| In teams (teams) | Who's playing | d-who-teams | who · How many teams, Teams are, A team's points, Someone on no team, Teams' names |
| Share a team (share) | Who's playing | d-who-teams | who · People on a team |
| Just me (solo) | Who's playing | d-who-teams | who · on/off |
| Computer players (bot) | Who's playing | d-who-teams | who · on/off |
| Head start for newcomers (handicap) | Who's playing | d-who-teams | who · Points an episode, New to |
| Most points (total) | How you win (drawn) | d-win | compete · on/off |
| Head to head (matchups) | How you win › Head to head | d-win-h2h | compete · A final at the end, An odd number of you, A night nobody scores |
| Most weeks won (weeks) | How you win (drawn) | d-win | compete · A tied week |
| Knockouts (knockouts) | How you win › Knockouts | d-win-knock | compete · When, Every how many episodes, How many go, A tie at the line, A night nobody goes home, One of you left |
| Race to a target (race) | How you win (drawn) | d-win | compete · The target |
| Last one standing (standing) | How you win › Last one standing | d-win-standing | compete · Lives, Wrong picks forgiven, Buy back in, A buyback costs (points), Everyone left goes out together |
| Together (coop) | How you win (drawn) | d-win | compete · Shared lives, A night is saved when |
| Longest streak (streak) | A pick's own: what a pick is, picking again | d-pool | compete · on/off |
| Most worth (worth) | How you win (drawn) | d-win | compete · on/off |
| Categories (categories) | Sports › How you win: categories, roto | e-cats | compete · on/off |
| Roto (roto) | Sports › How you win: categories, roto | e-cats | compete · on/off |
| No bets (nobets) | More rules › The details | d-more | bets · on/off |
| Side bets (side) | Bets: a points balance, ways to bet | d-bank | bets · Each one is worth |
| A stake on a guess (stake) | Bets: a points balance, ways to bet | d-bank | bets · A guess can take, A right bet pays |
| Double or nothing (double) | Bets: a points balance, ways to bet | d-bank | bets · on/off |
| A bank (bank) | Bets: a points balance, ways to bet | d-bank | bets · Everyone starts with, A guess can take, At zero |
| Split the pot (pot) | Bets: a points balance, ways to bet | d-bank | bets · The pot |
| Only a lone right answer (lone) | Bets: a points balance, ways to bet | d-bank | bets · on/off |
| Parlay (parlay) | Bets: a points balance, ways to bet | d-bank | bets · Pays |
| Build a ticket (ticket) | Bets: a points balance, ways to bet | d-bank | bets · At least this many guesses, At most |
| Jackpot (jackpot) | Bets: a points balance, ways to bet | d-bank | bets · on/off |
| How many (size) | The game's own numbers | d-fantasy | play · On a team, Who scores each week, How many of them |
| How the draft runs (draft) | How you get them | d-draftway | play · Can two of you have the same castaway?, The draft, Everyone has to bid, A team its bids didn't fill |
| Prices and a cap (cap) | How you get them › Pay for them (a points balance for buying) | d-draftway-bids | play · The cap, Someone gone home counts |
| Buy and sell (market) | Salary cap and Buy and sell | d-cap | play · Money not spent, A trade costs |
| One from each (spread) | How you get them › Who you can have | d-draftway | play · Across |
| A slot for a pair (slots) | How you get them › Who you can have | d-draftway | play · Slots, Two of you on the same one, Unsure who is in it, A pair's points |
| Keepers (keepers) | How you get them › Who you can have | d-draftway | play · Keep, A keeper costs, Nobody named by the draft |
| Replacements (replacements) | How you get them › Who you can have | d-draftway | play · When, From |
| Who's in the pool (pool) | How you get them › Who you can have | d-draftway | play · Pick from |
| What a pick is (pickmeans) | A pick's own: what a pick is, picking again | d-pool | play · Pick, Picks an episode |
| Picking the same one again (repeat) | A pick's own: what a pick is, picking again | d-pool | play · The same castaway again, Nobody left you can pick |
| A second pick (second) | A pick's own: what a pick is, picking again | d-pool | play · A night only one goes home |
| Add a question (addq) | Add a question: your words first, kinds drawn | a-add | play · on/off |
| A new card each episode (card) | Who writes them: a new card, a host | d-qtwists | play · Who picks the lines, Lines an episode, Not ready in time |
| What scores (what) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · Points for |
| The show's points (shows) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · on/off |
| Only some moments (only) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · Each moment counts |
| A captain (captain) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · Scores |
| Points multiply (times) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · When, Counts |
| Reverse (reverse) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · on/off |
| How they joined (joined) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · Who, Counted, Past the list |
| Bounties on the vote (bounty) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · A bounty is |
| Worth more on a streak (streakx) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · coming (later): drawn dashed · on/off |
| Worth more drafted late (pickedx) | Scoring: the show's points yours to change, ways to score | d-scoring | scoring · coming (later): drawn dashed · on/off |
| Secret Traitors (traitors) | Twists | d-traitors | twists · How many Traitors, They score when, Each time, Traitors know each other, Their name |
| Rotating host (host) | Who writes them: a new card, a host | d-qtwists | twists · Questions a host sets, Hours before it airs, The host plays too |
| Twist of the week (toptwist) | Twists | d-traitors | twists · Who picks, Top of, A tie for top, Choose by (hours before) |
| Match the majority (majority) | How answers score | d-qtwists | twists · A tie for most |
| Beat the bot (beatbot) | How answers score | d-qtwists | twists · A night the bot made no guess |
| Worth more early (early) | How answers score | d-qtwists | twists · Worth less for each |
| Guess who goes home too (bootcall) | Twists | d-traitors | twists · on/off |
| Finale picks (finalepicks) | Twists | d-traitors | twists · on/off |
| One game (onegame) | Over the season (the season strip) | d-stages | season · on/off |
| A new draft at a stage (redraft) | Over the season (the season strip) | d-stages | season · The overall |
| A redraft on a shake-up (shakeup) | Over the season (the season strip) | d-stages | season · A new draft when, A change is taken, Nobody answers in time |
| Two halves (halves) | Over the season (the season strip) | d-stages | season · on/off |
| A season of mini-games (minis) | Over the season › mini-games | d-stages-minis | season · on/off |
| Two games at once (alongside) | Over the season (the season strip) | d-stages | season · on/off |
| A side game while a pair lasts (sidegame) | Over the season (the season strip) | d-stages | season · on/off |
| Then another show (nextshow) | Over the season (the season strip) | d-stages | season · on/off |
| Waivers (waivers) | More rules › The details | d-more | details · How it feels, Who goes first, Claims close |
| The draft’s time (room) | More rules › The details | d-more | details · The draft opens, A clock on each pick, Someone away |
| Who can join (join) | More rules › The details | d-more | details · Joining |

## Every show base

| Base | Part it opens on | Frame | Category · kind |
|---|---|---|---|
| Fantasy league (fantasy) | The game's own numbers | d-fantasy | fantasy · draft |
| Head-to-head league (h2h) | How you win › Head to head | d-win-h2h | fantasy · draft |
| Outlast (outlast) | The game's own numbers | d-fantasy | fantasy · draft |
| Best ball (bestball) | The game's own numbers | d-fantasy | fantasy · draft |
| Auction draft (auction) | How you get them › Pay for them (a points balance for buying) | d-draftway-bids | fantasy · draft |
| Salary cap (cap) | Salary cap and Buy and sell | d-cap | fantasy · draft |
| Stock market (market) | Salary cap and Buy and sell | d-cap | fantasy · draft |
| Guillotine (guillotine) | How you win › Knockouts | d-win-knock | fantasy · draft |
| Reverse draft (reverse) | Scoring: the show's points yours to change, ways to score | d-scoring | fantasy · draft |
| Out of a hat (hat) | How you get them | d-draftway | fantasy · draft |
| One from each tribe (spread) | How you get them › Who you can have | d-draftway | fantasy · draft |
| Keeper league (keeper) | How you get them › Who you can have | d-draftway | fantasy · questions · needs a game on this couch last season |
| One-moment draft (onemoment) | Scoring: the show's points yours to change, ways to score | d-scoring | fantasy · draft |
| Survival pool (pool) | A pick's own: what a pick is, picking again | d-pool | pools · pick |
| Last one standing (lives) | How you win › Last one standing | d-win-standing | pools · pick |
| No repeats (norepeat) | A pick's own: what a pick is, picking again | d-pool | pools · pick |
| Weekly picks (picks) | A pick's own: what a pick is, picking again | d-pool | pools · pick |
| Objectives (objectives) | A pick's own: what a pick is, picking again | d-pool | pools · pick |
| Confidence picks (confidence) | The questions: each a sentence with slots | a-ou | pools · questions |
| Prediction sheet (sheet) | Who writes them: a new card, a host | d-qtwists | predict · questions |
| Season predictions (seasonpred) | The questions: each a sentence with slots | a-ou | predict · questions |
| Boot order (bootorder) | The questions: each a sentence with slots | a-ou | predict · questions |
| Who does it most? (most) | The questions: each a sentence with slots | a-ou | predict · questions |
| The show's calls (calls) | Who writes them: a new card, a host | d-qtwists | predict · questions |
| Live calls (livecalls) | Watch along › Make a game | c-menu | predict · questions · coming (A15): a dashed square |
| Over / under (overunder) | The questions: each a sentence with slots | a-ou | predict · questions |
| Who outlasts whom (pairs) | The questions: each a sentence with slots | a-ou | predict · questions |
| The final vote (split) | The questions: each a sentence with slots | a-ou | predict · questions |
| Title quote (quote) | The questions: each a sentence with slots | a-ou | predict · questions |
| Seal your winner (seal) | The questions: each a sentence with slots | a-ou | predict · questions |
| Betting pool (bank) | Bets: a points balance, ways to bet | d-bank | bets · questions |
| Prop bets (props) | Bets: a points balance, ways to bet | d-bank | bets · questions |
| Parlay (parlay) | Bets: a points balance, ways to bet | d-bank | bets · questions |
| Split the pot (pot) | Bets: a points balance, ways to bet | d-bank | bets · questions |
| Double or nothing (double) | Bets: a points balance, ways to bet | d-bank | bets · questions |
| Jackpot (jackpot) | Bets: a points balance, ways to bet | d-bank | bets · questions |
| Head-to-head picks (h2hpicks) | How you win › Head to head | d-win-h2h | versus · pick |
| Team battle (teams) | Who's playing | d-who-teams | versus · draft |
| Race to a target (race) | How you win (drawn) | d-win | versus · draft |
| Together vs the show (coop) | How you win (drawn) | d-win | versus · questions |
| Two against one (twovone) | A coming square: dashed, with why | d-coming | versus · questions · coming (C8): a dashed square |
| Bingo (bingo) | Bingo's card | d-bingo | quiz · card |
| Trivia (trivia) | Who writes them: a new card, a host | d-qtwists | quiz · questions |
| Bingo & trivia (bingotrivia) | Over the season › mini-games | d-stages-minis | quiz · stages |
| Secret Traitors (traitors) | Twists | d-traitors | party · draft |
| Rotating host (host) | Who writes them: a new card, a host | d-qtwists | party · questions |
| Match the majority (majority) | How answers score | d-qtwists | party · questions |
| Bounty hunters (bounty) | Scoring: the show's points yours to change, ways to score | d-scoring | party · draft |
| Twist of the week (twist) | Twists | d-traitors | party · draft |
| Solo predictions (solo) | Who's playing | d-who-teams | solo · questions |
| Beat the bot (beatbot) | How answers score | d-qtwists | solo · questions |
| Me vs the bot (vsbot) | A coming square: dashed, with why | d-coming | solo · questions · coming (E1): a dashed square |
| Season of mini-games (minis) | Over the season › mini-games | d-stages-minis | season · questions |
| Two halves (halves) | Over the season (the season strip) | d-stages | season · stages |
| Redraft on a shake-up (redraft) | Over the season (the season strip) | d-stages | season · stages |
| Two shows, one league (twoshows) | Over the season (the season strip) | d-stages | season · questions · needs the second show's season set up |

## Every sports base

| Base | Part | Frame | Category · where |
|---|---|---|---|
| Head-to-head points (sp-league) | Sports › Points for each stat | e-stats | fantasy · slate |
| Season points (sp-points) | Sports › Points for each stat | e-stats | fantasy · slate |
| Best ball (sp-bestball) | Sports › Points for each stat | e-stats | fantasy · slate |
| Head-to-head categories (sp-cats) | Sports › How you win: categories, roto | e-cats | fantasy · slate |
| Roto (sp-roto) | Sports › How you win: categories, roto | e-cats | fantasy · slate |
| Guillotine league (sp-guillotine) | Sports › Points for each stat | e-stats | fantasy · slate |
| Keeper league (sp-keeper) | Sports › Points for each stat | e-stats | fantasy · slate |
| Dynasty league (sp-dynasty) | A coming square: dashed, with why | d-coming | fantasy · slate · coming: No step yet: a rookie draft |
| Auction draft (sp-auction) | Sports › Points for each stat | e-stats | fantasy · slate |
| Salary cap (sp-cap) | A coming square: dashed, with why | d-coming | fantasy · slate, game · coming: No step yet: a price for each player |
| One-week draft (sp-week-draft) | Sports › Points for each stat | e-stats | fantasy · slate |
| Game-night draft (sp-game-draft) | Sports › Points for each stat | e-stats | fantasy · game |
| Playoff fantasy (sp-playoff-draft) | Sports › Points for each stat | e-stats | fantasy · playoffs |
| Pick'em (sp-pickem) | Sports › A week's picks | e-week | pools · slate, playoffs |
| Pick'em (sp-pickem-team) | Sports › The menu on a matchup | b-menu | pools · game |
| Confidence pool (sp-confidence) | Sports › A week's picks | e-week | pools · slate, playoffs |
| Head-to-head pick'em (sp-h2h-pickem) | How you win › Head to head | d-win-h2h | versus · slate |
| Against the spread (sp-ats) | A coming square: dashed, with why | d-coming | pools · slate · coming: No step yet: each game's spread |
| Survivor pool (sp-survivor) | A coming square: dashed, with why | d-coming | pools · slate · coming: No step yet: one team a week from the slate |
| Pick a few (sp-pick-a-few) | Sports › A week's picks | e-week | pools · game |
| Scorer pool (sp-scorer-pool) | Sports › A week's picks | e-week | pools · game |
| Home run pool (sp-hr-pool) | Sports › A week's picks | e-week | pools · slate |
| Beat the Streak (sp-streak) | A coming square: dashed, with why | d-coming | pools · slate · coming: No step yet: a pick scored by a stat |
| Prop sheet (sp-props) | Sports › A player's line | b-player | predict · game |
| Over / under (sp-ou) | Sports › A player's line | b-player | predict · game |
| Over/under pick'em (sp-totals) | Sports › A player's line | b-player | predict · slate, playoffs |
| Winner and margin (sp-margin) | Sports › A player's line | b-player | predict · game |
| Score predictor (sp-score) | A coming square: dashed, with why | d-coming | predict · game · coming: No step yet: each side's own score as an answer |
| First scorer (sp-first-scorer) | A coming square: dashed, with why | d-coming | predict · game · coming: No step yet: the order of a game's plays |
| Squares (sp-squares) | Sports › The menu on a matchup | b-menu | bets · game |
| Betting pool (sp-bank) | Sports › The menu on a matchup | b-menu | bets · game |
| Same-game parlay (sp-parlay) | Sports › The menu on a matchup | b-menu | bets · game |
| Playoff bracket (sp-bracket) | Sports › The season chip | b-menu-season | predict · playoffs |
| Knockout bracket (sp-cup-bracket) | A coming square: dashed, with why | d-coming | predict · playoffs · coming: No step yet: a cup's knockout rounds as one bracket |
| Weekly high score (sp-weeks) | How you win (drawn) | d-win | versus · slate |
| Live calls (sp-live) | A coming square: dashed, with why | d-coming | predict · game · coming: A15 and L4: calls on the game's clock |
| Season league (ev-season) | Sports › Points for each stat | e-stats | fantasy · event |
| Tournament draft (ev-draft) | Sports › Points for each stat | e-stats | fantasy · event |
| Best ball (ev-bestball) | Sports › Points for each stat | e-stats | fantasy · event |
| Pick the winner (ev-winner) | Sports › A week's picks | e-week | pools · event |
| Pick three (ev-pick-a-few) | Sports › A week's picks | e-week | pools · event |
| Podium pick (ev-top) | Sports › A player's line | b-player | predict · event |
| One and done (ev-one-and-done) | A coming square: dashed, with why | d-coming | pools · event · coming: No step yet: a pick scored by a sport's stats |
| Tiered pool (ev-tiers) | A coming square: dashed, with why | d-coming | pools · event · coming: No step yet: tiers of golfers |
| Budget fantasy (ev-budget) | A coming square: dashed, with why | d-coming | fantasy · event · coming: No step yet: a price for each driver |
| Fight card pick'em (ev-card-pickem) | A coming square: dashed, with why | d-coming | pools · event · coming: No step yet: a pick for each bout |
| Method of victory (ev-method) | A coming square: dashed, with why | d-coming | predict · event · coming: No step yet: how a bout ended, as an answer |
| Draw bracket (ev-bracket) | Sports › A player's line | b-player | predict · event |

## Every question kind (Add a question)

The four drawn first (Who goes home, Does it happen, Over/under, How many) are in a-add's squares; the rest under More kinds.

| Kind | Part | Frame | Answer · settled by |
|---|---|---|---|
| Who goes home (out) | Add a question: your words first, kinds drawn | a-add | person · results |
| Who wins (winner) | Add a question: your words first, kinds drawn | a-add | person · results |
| Who does a moment (who) | Add a question: your words first, kinds drawn | a-add | person · moment |
| Does it happen (happens) | Add a question: your words first, kinds drawn | a-add | yesNo · moment |
| How many (count) | Add a question: your words first, kinds drawn | a-add | number · moment |
| Over or under (ou) | Add a question: your words first, kinds drawn | a-add | overUnder · moment |
| Who does it most (most) | Add a question: your words first, kinds drawn | a-add | person · moment |
| Who does it first (first) | Add a question: your words first, kinds drawn | a-add | person · moment |
| Which tribe (group) | Add a question: your words first, kinds drawn | a-add | group · moment |
| How many, from a list (choice) | Add a question: your words first, kinds drawn | a-add | choice · moment |
| The order they go (order) | Add a question: your words first, kinds drawn | a-add | order · results |
| Rank who goes, surest first (confidence) | Add a question: your words first, kinds drawn | a-add | confidence · results |
| Spread chips on who wins (chips) | Add a question: your words first, kinds drawn | a-add | chips · results |
| The final vote split (split) | Add a question: your words first, kinds drawn | a-add | split · results |
| Who outlasts whom (pairs) | Add a question: your words first, kinds drawn | a-add | pairs · results |
| Who has a secret role (role) | Add a question: your words first, kinds drawn | a-add | person · role |
| When a stage starts (phase) | Add a question: your words first, kinds drawn | a-add | number · phase |
| Who leads the points (leader) | Add a question: your words first, kinds drawn | a-add | person · points |
| Who says the title (quote) | Add a question: your words first, kinds drawn | a-add | person · fact |
| Trivia on the last episode (trivia) | Add a question: your words first, kinds drawn | a-add | trivia · trivia |
| Who wins the game (side) | Add a question: your words first, kinds drawn | a-add | side · final · sports |
| Who leads a stat (stat) | Add a question: your words first, kinds drawn | a-add | person · stat · sports |
| The game's total (total) | Add a question: your words first, kinds drawn | a-add | overUnder · final · sports |
| The bracket (bracket) | Add a question: your words first, kinds drawn | a-add | bracket · final · sports |

## A question's rows

| Row | Part | Frame | |
|---|---|---|---|
| Asked (asked) | The questions: each a sentence with slots | a-ou | today's control; under the question's More in the design |
| Open until (closes) | The questions: each a sentence with slots | a-ou | today's control; under the question's More in the design |
| Worth (points) | The questions: each a sentence with slots | a-ou | today's control; under the question's More in the design |
| How many to name (pick) | The questions: each a sentence with slots | a-ou | today's control; under the question's More in the design |
| From (from) | The questions: each a sentence with slots | a-ou | today's control; under the question's More in the design |
| Ask it about (each) | The questions: each a sentence with slots | a-ou | today's control; under the question's More in the design |
| Unsure who is in a group (fallback) | The questions: each a sentence with slots | a-ou | today's control; under the question's More in the design |
| Over the next (episodes) (over) | The questions: each a sentence with slots | a-ou | today's control; under the question's More in the design |
| What's counted (with Something else: your words) (moment) | The questions: each a sentence with slots | a-ou | new in the design |
| About whom (about) | The questions: each a sentence with slots | a-ou | new in the design |
| The line, with its last five drawn (line) | The questions: each a sentence with slots | a-ou | new in the design |
| Your own question's words and answer kind (words) | Your own question | a-own | new in the design |

## Every control: drawn or said (round 24c)

109 controls: 43 drawn (the picture changes with the value), 66 said (the summary says it). [create-a-game-pictures.md](create-a-game-pictures.md).

| Control | | Frame | Why said |
|---|---|---|---|
| In teams › How many teams | drawn: teams | d-who-teams | |
| In teams › Teams are | said | | a choice of words or of who: said in the summary |
| In teams › A team's points | said | | a choice of words or of who: said in the summary |
| In teams › Someone on no team | said | | what happens in an edge case: said in the summary when it matters |
| In teams › Teams' names | said | | a choice of words or of who: said in the summary |
| Share a team › People on a team | drawn: share | d-who-share | |
| Head start for newcomers › Points an episode | drawn: handicap | d-who-teams | |
| Head start for newcomers › New to | said | | a choice of words or of who: said in the summary |
| Head to head › A final at the end | drawn: bracket | d-win-h2h | |
| Head to head › An odd number of you | said | | what happens in an edge case: said in the summary when it matters |
| Head to head › A night nobody scores | said | | what happens in an edge case: said in the summary when it matters |
| Most weeks won › A tied week | said | | what happens in an edge case: said in the summary when it matters |
| Knockouts › When | drawn: knock | d-win-knock | |
| Knockouts › Every how many episodes | drawn: knock | d-win-knock | |
| Knockouts › How many go | drawn: knock | d-win-knock | |
| Knockouts › A tie at the line | said | | what happens in an edge case: said in the summary when it matters |
| Knockouts › A night nobody goes home | said | | what happens in an edge case: said in the summary when it matters |
| Knockouts › One of you left | drawn: knock | d-win-knock | |
| Race to a target › The target | drawn: race | d-win | |
| Last one standing › Lives | drawn: lives | d-win-standing | |
| Last one standing › Wrong picks forgiven | drawn: lives | d-win-standing | |
| Last one standing › Buy back in | drawn: lives | d-win-standing | |
| Last one standing › A buyback costs (points) | drawn: lives | d-win-standing | |
| Last one standing › Everyone left goes out together | said | | what happens in an edge case: said in the summary when it matters |
| Together › Shared lives | drawn: coop | d-win-coop | |
| Together › A night is saved when | said | | a rule of play: said in the summary |
| Side bets › Each one is worth | said | | a small number the summary already says |
| A stake on a guess › A guess can take | drawn: stake | d-bank | |
| A stake on a guess › A right bet pays | said | | a rule of play: said in the summary |
| A bank › Everyone starts with | drawn: bank | d-bank | |
| A bank › A guess can take | said | | a rule of play: said in the summary |
| A bank › At zero | said | | a rule of play: said in the summary |
| Split the pot › The pot | said | | a small number the summary already says |
| Parlay › Pays | drawn: parlay | d-bank | |
| Build a ticket › At least this many guesses | drawn: ticket | d-bank | |
| Build a ticket › At most | drawn: ticket | d-bank | |
| How many › On a team | drawn: team | d-fantasy | |
| How many › Who scores each week | drawn: team | d-fantasy | |
| How many › How many of them | drawn: team | d-fantasy | |
| How the draft runs › Can two of you have the same castaway? | said | | a rule of play: said in the summary |
| How the draft runs › The draft | drawn: draftway | d-draftway | |
| How the draft runs › Everyone has to bid | drawn: draftway | d-draftway-bids | |
| How the draft runs › A team its bids didn't fill | said | | what happens in an edge case: said in the summary when it matters |
| Prices and a cap › The cap | drawn: cap | d-cap | |
| Prices and a cap › Someone gone home counts | said | | what happens in an edge case: said in the summary when it matters |
| Buy and sell › Money not spent | said | | a rule of play: said in the summary |
| Buy and sell › A trade costs | said | | a small number the summary already says |
| One from each › Across | drawn: spread | d-draftway | |
| A slot for a pair › Slots | drawn: slots | d-draftway | |
| A slot for a pair › Two of you on the same one | said | | a rule of play: said in the summary |
| A slot for a pair › Unsure who is in it | said | | what happens in an edge case: said in the summary when it matters |
| A slot for a pair › A pair's points | said | | a choice of words or of who: said in the summary |
| Keepers › Keep | drawn: keepers | d-draftway | |
| Keepers › A keeper costs | said | | a rule of play: said in the summary |
| Keepers › Nobody named by the draft | said | | what happens in an edge case: said in the summary when it matters |
| Replacements › When | said | | a rule of play: said in the summary |
| Replacements › From | said | | a rule of play: said in the summary |
| Who's in the pool › Pick from | said | | a choice of words or of who: said in the summary |
| What a pick is › Pick | drawn: picks | d-pool | |
| What a pick is › Picks an episode | drawn: picks | d-pool | |
| Picking the same one again › The same castaway again | said | | a rule of play: said in the summary |
| Picking the same one again › Nobody left you can pick | said | | what happens in an edge case: said in the summary when it matters |
| A second pick › A night only one goes home | said | | what happens in an edge case: said in the summary when it matters |
| A new card each episode › Who picks the lines | drawn: card | d-qtwists | |
| A new card each episode › Lines an episode | drawn: card | d-qtwists | |
| A new card each episode › Not ready in time | said | | what happens in an edge case: said in the summary when it matters |
| What scores › Points for | said | | a rule of play: said in the summary |
| Only some moments › Each moment counts | said | | a rule of play: said in the summary |
| A captain › Scores | drawn: captain | d-scoring | |
| Points multiply › When | drawn: times | d-scoring | |
| Points multiply › Counts | drawn: times | d-scoring | |
| How they joined › Who | said | | a rule of play: said in the summary |
| How they joined › Counted | said | | a rule of play: said in the summary |
| How they joined › Past the list | said | | what happens in an edge case: said in the summary when it matters |
| Bounties on the vote › A bounty is | said | | a small number the summary already says |
| Secret Traitors › How many Traitors | drawn: traitors | d-traitors | |
| Secret Traitors › They score when | said | | a rule of play: said in the summary |
| Secret Traitors › Each time | said | | a small number the summary already says |
| Secret Traitors › Traitors know each other | drawn: traitors | d-traitors | |
| Secret Traitors › Their name | drawn: traitors | d-traitors | |
| Rotating host › Questions a host sets | drawn: host | d-qtwists | |
| Rotating host › Hours before it airs | said | | a time: said as the time |
| Rotating host › The host plays too | said | | a rule of play: said in the summary |
| Twist of the week › Who picks | said | | a choice of words or of who: said in the summary |
| Twist of the week › Top of | said | | a rule of play: said in the summary |
| Twist of the week › A tie for top | said | | what happens in an edge case: said in the summary when it matters |
| Twist of the week › Choose by (hours before) | said | | a time: said as the time |
| Match the majority › A tie for most | said | | what happens in an edge case: said in the summary when it matters |
| Beat the bot › A night the bot made no guess | said | | what happens in an edge case: said in the summary when it matters |
| Worth more early › Worth less for each | said | | a rule of play: said in the summary |
| A new draft at a stage › The overall | said | | a rule of play: said in the summary |
| A redraft on a shake-up › A new draft when | drawn: shake | d-stages-shake | |
| A redraft on a shake-up › A change is taken | said | | a choice of words or of who: said in the summary |
| A redraft on a shake-up › Nobody answers in time | said | | what happens in an edge case: said in the summary when it matters |
| Waivers › How it feels | said | | a choice of words or of who: said in the summary |
| Waivers › Who goes first | said | | a rule of play: said in the summary |
| Waivers › Claims close | said | | a time: said as the time |
| The draft’s time › The draft opens | said | | a time: said as the time |
| The draft’s time › A clock on each pick | said | | a time: said as the time |
| The draft’s time › Someone away | said | | what happens in an edge case: said in the summary when it matters |
| Who can join › Joining | said | | a choice of words or of who: said in the summary |
| A question › Asked | drawn: asked | a-ou | |
| A question › Open until | said | | a time: said as the time |
| A question › Worth | said | | a small number the summary already says |
| A question › How many to name | drawn: pickslots | **to draw** | not in the mock yet |
| A question › From | said | | a choice of words or of who: said in the summary |
| A question › Ask it about | said | | a choice of words or of who: said in the summary |
| A question › Unsure who is in a group | said | | what happens in an edge case: said in the summary when it matters |
| A question › Over the next (episodes) | drawn: window | **to draw** | not in the mock yet |
