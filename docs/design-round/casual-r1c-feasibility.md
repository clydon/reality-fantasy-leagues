# Rounds 1 and 1b against the engine: what's feasible, what changes

> **2026-11-30:** its stats rules are carried into [PLAN-player-stats.md](../PLAN-player-stats.md).

The user, 2026-11-27: "make sure these designs take into consideration the engine and the structure of shows and sports. We can
code specifically for sports (MLB, NFL, NHL, basketball, etc.) but shows have just their category (competition, reality,
scripted) and then all the variables a show's structure can do."

Two read-only audits of the code (file and line evidence in their reports, kept at the end of this page's sources) checked every
part the designs assume. **Nothing is infeasible.** Every gap is one of three sizes: Free (works today), Small add (a reader line,
a field, a client change) or Build (engine or server work). Five parts change shape so they come from a show's data, not one show.

## The two structures

**A show is data.** Its rulebook (src/lib/game/formats/rulebook-schema.d.ts) has a `kind`: competition, series (which starts as
`reality` or `scripted`) or talk. Everything else is data:
- **cast:** people, pairs or a panel; groups (sides, couples, coach teams) that never, sometimes or often change; properties (Below
  Deck's Department and Job);
- **season:** phases, and a finale decided by a jury, judges, viewers, the last one standing, or nobody;
- **segments:** each decided by a result, judges, a vote, a pick, a head to head, or nobody, with what's on the line;
- **ways out, twists** (secret roles, advantages, comebacks, side trips) and **custom moments,** each counted yes/no, each time or
  per unit, answered by research or by the couch.

The user's three categories are competition, series-reality and series-scripted; talk (SNL, award shows) is a fourth kind the
code already has.

**A sport has code of its own** (src/lib/sports): its scoring, its stat keys, its calendar, its live situation.

The library's rulebooks show how far apart shows sit: Survivor (people in tribes, challenges with winners, votes, advantages);
The Amazing Race (pairs, legs, a pit stop, Express Pass); Below Deck (crew by Department, no winners, moments counted each time
and a tip share per unit); Scrubs (characters, every segment decided by nobody, nineteen custom moments, mostly yes/no); SNL
(talk: no ways out, eighteen moments, most answered by the couch).

## Shows: each designed part

| Part | Competition | Reality series | Scripted series | Talk | Size |
| --- | --- | --- | --- | --- | --- |
| A one-episode sheet | Works | Works for research's moments; **"Who goes home?" refused** (every series is treated as having no results, question-choices.ts:44) | Works for research's yes/no moments | **No sheet** (the picker returns nothing for talk) | Small (series results); talk needs couch settling (below) |
| The sheet's questions from the show's own moments | **Today the "sheet" base is written for Survivor** (bases.json: individualImmunity, idolFound) | same | same | same | Small: build the base from the rulebook's moments |
| A question knows its stat | Works for moment questions (same ids) | Works | Works | Works | Small: one helper; **results questions ("Who goes home?") have no stat** |
| Stats in chips | **Stats don't carry their source** (StatDef has no segment/twist/way out) | same | same | same | Small: add `from` to a stat; chips are the show's segments and twists in its own words |
| Stats for yes/no episode moments | Counted per person | Counted | Counted as units | Only what research accepted | Small: an episode's track record (happened in 4 of 9) from the per-episode events already returned |
| Spoiler safety | Per person, through your mark | same | same | same | Free |
| Saving each pick | Server takes one answer at a time; the client saves the sheet at once | same | same | same | Small (client) |
| "3 of 5 are in" | Only "anyone answered" and per-question counts | same | same | same | Small: a per-seat "all answered" list |
| Make sheet: how long | One episode, a few, to a phase, the season | same | same | same | Free |
| Make sheet: whose cast | Drafts filter by group and property; **question answers ignore the filter** | same | same | same | Small |
| Make sheet: game types | Pool, Lineup, Outlast, and any generated spec | Lineup and generated specs | same | Bingo, Calls | Free |
| **The couch answers a question** | Not needed | Some moments are the couch's | Some are | **Most are** (SNL) | **Research first** (the user, 2026-11-27): a game's obscure question is added to research (added moments); only what research can't answer goes to the couch, to answer or discard (PLAN-casual-backend.md 3.8) |

## Sports: each designed part

| Part | Today | Size |
| --- | --- | --- |
| A tap on any game card is a call | Fan's calls, rivalries and own calls start and answer in one POST, with a server lock against duplicates; **only a fan of one team can start a call** (calls.ts:131) | Small server step: a game call without the fan check |
| Prop sheet on one game | A real base (who wins, top in a stat, total over/under on the game's own line) for football, basketball, baseball, hockey, soccer; reachable only through More options | Small: offer it among a game's tiles |
| **"Who throws for more: A or B?"** | **No question limited to two named people** (a person question names from the whole pool) | **Build** (engine); the design uses "most in the game" until then |
| Stats: the settling stat | pick-stats.ts | Free |
| Stats: any category, leaders, qualifiers | Box scores of followed games and one season line per athlete; no league-wide read | Small: ESPN's by-athlete statistics (NFL 564, MLB 667, NBA 482 players this season, fetched) |
| A player's last five | Kept games only | Small: ESPN's game log |
| Team season stats | Points for and against | Small |
| Lengths: one game, a series, a team's season, a week, through the final | Free | |
| Lengths: one day, the playoffs | Engine and API; no screen | Small (screen) |
| A month; the rest of a week already begun | Missing | Small; Build (BACKLOG 266) |
| Pools: both teams, one team, the league | Free | |
| Pools: the couch's teams, a division | The pool takes any list of teams | Small |
| Live card: football down and possession | Free | |
| Live card: field position, baseball's bases, outs and count, hockey's power play | Not read | Small each |
| Win probability per play | Passes through, not read | Small |
| Saving each pick, a second tap to take back | Server per answer (null takes back) | Free on the server; Small (client) |
| MLB series, postponed | Free | |
| TBD times | Not read | Small (BACKLOG 265) |

## What changes in the designs

1. **Stats chips come from the show's structure, never one show's words.** A show's chips are its own segments and twists that
   have moments ("Immunity Challenge", "Tribal Council", "Express Pass"; Below Deck's "Charter", "Tip Meeting"; Scrubs' "Medical
   Case", "Fantasy Cutaway"), in its words. A sport's chips are its code's categories (football Rushing, Receiving, Passing;
   basketball Scoring, Rebounds, Playmaking, Defense; baseball Batting, Pitching).
2. **Two shapes of stat, both from data.** A moment counted for a person is a leaderboard (Survivor's wins, Below Deck's
   reprimands). A yes/no moment about the episode is its track record, a dot an episode ("happened in 4 of 9"), which fits a
   scripted or talk show and a 30-episode season.
3. **The cast groups by what the show has:** its groups (tribes, teams), else its main property (Below Deck's Department), else
   nothing (Scrubs). Pairs show as two faces (The Amazing Race's teams).
4. **"Who goes home?" opens on the danger moments.** Results questions have no stat of their own, but the rulebook tags moments
   `danger`, `safe`, `threat` and `protectionGained` (moment-tags): the Stats side opens on the moments tagged danger (votes
   received, against the majority) for any show, with no Survivor code.
5. **Research answers every question.** A game's obscure question is added to what research asks; only when research can't
   answer does the couch answer it or discard it (the user, 2026-11-27). So the Scrubs and SNL frames' "the couch calls this one"
   becomes "research answers this one". Community scoring is a live draft score for reality and competition shows, research final.
6. **Sports keep their own code** for what's on the live card (football's field, baseball's diamond, hockey's power play,
   basketball's clock) and their stat chips.

These are drawn in Round 1c's frames, on each show kind's real rulebook and the NBA's real stats.
