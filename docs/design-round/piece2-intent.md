# Piece 2, step 1 (Intent): a game over many matchups, the page spec (2026-12-19)

From [the brief](piece2-brief.md); reuses piece 1's matchup head (hero.tsx, team-field.ts) and screen ([matchup-spec.md](matchup-spec.md)).

## 1. The job

The game page answers one question at a glance: **how is my week going, and is anything left for me to do?** Until the last lock the
job is picking; after it, following. A game's own detail (insight, More picks, Watch along, the couch's other games on it) is one tap
down, on its matchup screen. One frame for the three games, top to bottom: the header (Back, the game's name, its league), **your
line** (where you stand and the one move), **standings** (the sentence and the race), **the slate** (a row a game, in start order, by
day), **How it plays**. Only the slate's span and what a row picks change:
- **The week's Pick'em:** the week's games; a row picks a side. The slate's heading is the week with ‹ › to earlier weeks (their finals
  and everyone's picks), stopping at the current one. Once the next week opens, the page leads with it.
- **A team's season Pick'em:** that team's games in three sections: Next (the one game open to pick), Played (newest first), Later
  (folded, "9 more games"). A row picks a side. The one-game card it shows today goes.
- **Pick a few:** the team's games, sectioned as a team's season; a row picks three players (section 3).
- Variants ride the row: confidence puts your number for the game in its band (the highest your surest; the payoff "+ its number if
  right"); a pick against the line says the line in words at the seam's foot ("Giants must win by 4").

## 2. The first view at 390, by situation

One page; the situations change four slots: your line, the standings block's form, where the slate starts, what each row says. Rank
order below; PFD sets the eye's path and the budget.

| Slot | Before the first lock | Mid-week (some final, one live, some to come) | The week over |
|---|---|---|---|
| Your line | "9 of 14 picked · next locks Thu 8:15 PM", "+1 for each right", Fill the rest with favorites | "3 right of 4 so far · 10 to come" | "Week 12 over · 9 of 14 right" |
| Standings | below the slate: the season race through last week; nothing in a first week (no row of zeros) | under your line: the sentence, then the race | under your line: the week's podium, then the season race, compact |
| Slate | right after your line: its first day, 4 to 5 rows | after the race, in start order (finals first, the live one in its day); nothing reorders as games end | after the standings, every row with its result |

**In it, not in it, a non-fan.** In it, no yellow button: the move is the rows' fields. Not in it: your line is "You're not in this one" with **Join this Pick'em** (the page's one yellow,
opening piece 1's join sheet) while the game takes players, else who's playing by first name. Rows show picks and results, never pick,
and a whole row opens its game. No "All set", no due dot. A non-fan gets the same page with nothing that assumes football: records in
words, no lines on rows (except a game picked against the line), Fill the rest with favorites for someone who doesn't know the teams,
and a sentence that names teams to root for. Casey (no team, in no game) sees the not-in-it page.

**Scores held (the default) or shown.** Shown: seams carry scores, winners ticked, losers grey, your rule turns green, the standings
count every final. Held: **every number on the page counts only the finals you've seen**; an unseen final counts as still to come. Its
row says "Started" and its time, with no tick or grey and your rule still white; the standings stop at what you've seen ("Through Week
11" when nothing this week is seen); the sentence treats unseen games as open, so "You need the Bills to win" tells nothing. Your line
adds "Scores held" with Show scores (asks first). Picks always show: they aren't results.

## 3. The slate row

The shared matchup head at row size (from the hero's Side and Middle), two tiers:
- **Fields** (56px): away field, the bug on the seam, home field. A field: TeamMark, short name, the record in words a step down when
  records show. The bug: before, "8:15 PM" (the day is the section's); live, the score in the wide italic and the clock in words
  ("4:12 left · 2nd"); final, the score and "Final"; held, "Started" and its time; "Postponed"; "Tie".
- **The couch band** (44px, the hero's dark foot band): under each field the faces of who picked it with first names, "You" first in
  white caps, your face ringed; a chevron at the trailing edge. Nobody's: "No picks yet".
- **Marks:** yours is the lit field with the 2px white top rule from the pick to the final, green once it came true; a wrong pick keeps
  its white rule on its own unlit colour. The winner: the tick after its name, its faces ticked, the score. A loser you didn't pick
  greys down. No points on a row: the standings hold the number, and a column of +1 and 0 is a scoreboard.

**Targets. The rule: what you pick is the only thing that picks; everything else opens.**
- Before its lock: each field is a pick (pressed when yours). An unpicked side: lit at once, no toast (your line's count moves). The
  other side: switch, toast with Undo. Your lit side: take back, toast with Undo. A double tap is one pick. The band and the bug are
  one button that opens the game's matchup screen (`/league/<league>/game/<event>`); **a tap there never picks.**
- From its lock (the start, or the clock passing it with the page open): the whole row opens the game; your pick stays lit and locked.
  A tap that raced the lock is refused by the server: the field unlights and the toast says why.
- Not in it: the whole row opens the game, always.
- **Pick a few:** the fields are display and open the game; the band is the pick. "Pick 3 players" (the player picker, SportPick; the
  one yellow while it's the next game due), then your three (headshot or number disc, surname and number), reopening the picker until
  the lock. After it: each of yours with the game's stat ("62 yds"), the game's leader ticked, "+3" when he's yours; the faces of who
  has picked after yours. Everyone's three are on the matchup screen.
- **Fill the rest with favorites:** each open game you haven't picked gets the odds' favorite, rows lighting as it fills; toss-ups stay yours.

## 4. Standings that count

Counted by the page, game by game, from the finals you've seen and everyone's picks: a display, never a score written. Once the engine
scores the week its numbers replace the count (they differ only when a game is corrected or called off; the engine's stand).
- **The race** (while anything is in play, and the season's view any time): a row a person: face, first name, a bar, the number. The
  bar is the season's points, this week's its leading part a step lighter with "+3 this week" muted at its end. Sorted; a tie shares
  a place ("T-2"); you ringed and "You". Caption: "So far · 3 of 14 final". Over 8 players: the top 5 and you, then "All 12".
- **The podium:** the week over, the week's top three ("Won Week 12" where weeks won count, "Week 12's best" where points do) above the
  season race; at the season's end, the season's.
- **"What must happen for you to win"** heads the block, above the bars, worked out over the games still open to you (live, to come,
  unseen finals). "Win" follows the game's ranking: weeks won or head to head, the week; most points, leading after this week, and in
  the season's last week (a team's last 3 games) the season. The forms:
  1. You control it: "It's up to you: get your last 4 right and you finish 1st."
  2. You need: "You need the Bills and the Rams to win." Up to three teams, each with its mark; more: "You need 5 games to go your
     way" and the five marks in a row.
  3. Out of reach: "You can't finish 1st. Best you can do is 2nd." (with what 2nd needs: "...2nd, if the Rams win.")
  4. Clinched: "Whatever happens, 1st is yours."
  5. Over: "It's over: you won the week." / "...you finished 2nd." / "...you tied Riley for 1st." (ties by the game's tie rule)
  6. Not in it, the leader: "Riley leads by 2 · 10 games to come."
- **The sentence hides** before the first lock (your line carries the payoff) and in a week you have no pick in; reading only the
  finals you've seen, it never leaks a result.

## 5. The league schedule card (src/new/sports/game-card.tsx)

The slate row's head: fields, then the couch band. **The whole card is one button that opens the game's matchup screen; no part
picks.** Two controls may sit on its top line, outside that button: Watch along while it's on, and the held cover (asks first). Your pick
(from any couch game you're in on it: the Pick'em or a Call it) is the lit field with the white rule: no ring, no radio, no "Call".
Others' picks are faces with first names on the side they took. A face on the head means a pick, nothing else, so followers leave the
card (choice A below). Picking happens on the matchup screen, where the teams are the pick: one tap more than today and never by
accident; many at once on the Pick'em page. The top line: time and network, the live clock in words, or "Final"; "Giants by 3" goes
(the cold read couldn't say what it meant), and the chance to win lives on the matchup screen.

## 6. The drill tree

| Level | Door | The casual player / the sweat asks | Today | Verdict |
|---|---|---|---|---|
| The game page | Games tab, Home, a matchup's games list | How's my week, anything to do / who's ahead, by how much | One game's card, "Who wins?" twice, radios, nothing counted | **Restructure**: section 1's frame |
| The slate row | The page | Who did I pick, did it come true, who's with me / against whom | Two radio sides, a Matchup fold, no result | **New display**: the shared head at row size; the fold goes to the matchup screen |
| A game's matchup | A row's band or bug; a locked row | Everything about one game | Piece 1's screen | **Keep**: built for this ("Saved in this week's Pick'em", Take back, the couch's games, insight). Back returns to the page with that row in view, a pick changed there on the row |
| A person | A face in the race or podium | What did Riley pick / how's her season | "Your sheet ›", yours only | **New display** in a sheet: her picks this week as team marks in start order (ticked or crossed once seen; marks only while held) and her points by week as a running total beside yours. Close returns |
| Everyone's picks | "Everyone's picks ›" under the race | Who's against me where / every split | Nowhere | **New display**, a screen: people down, games across, each cell the picked team's mark, ticked when right, each game's split at its foot. Back returns |
| Standings | The page | Am I winning, what do I need | A list of zeros, "nothing counted yet" | **Restructure + new display**: the sentence, the race, the podium |
| How it plays | The page's foot | How do I play and score | A list broken mid-sentence | **Restructure**: whole rules (section 7); "All 6 rules ›" stays |

## 7. Plainly wrong 5, 7 and 9, fixed by construction

- **5** ("All set · Nothing to do before Wk 16 · Week 16 airs Thu" on a Pick'em you're not in): your line is built from your seat. No
  seat, no "All set" and no due state: "You're not in this one", Join where open. The sports page writes its own lines in sports words
  and never borrows the show page's move line, so "airs" has nowhere to come from.
- **7** (held while Home shows the final; nothing counted): the page counts game by game from finals as they land, never waiting for
  the week's score; the slate is every game of the week, never the first game's card; a row's held state comes from Home's strip's own
  read (`useGameScore` and the seen marks), so a final seen on Home shows and counts here.
- **9** (How it plays breaking mid-sentence): rules render as a list of whole rules, one an item, never a string split at a colon. The
  first is the game's own line from the gallery ("Each week, pick the winner of every game before it starts; each pick locks at its own
  game's start. A point for every one right, and the most points wins."); three show, then "All 6 rules ›".

## 8. Copy

- **Headings:** the title is the game's name ("Pick'em"; "Bills Pick'em"; "Pick 3 · Giants") under the kicker "NFL · Week 12" (a team's
  season: "NFL · 2026 season"). Sections: "Standings", "Week 12" with ‹ ›, "Next", "Played", "Later", "How it plays".
- **Your line:** "9 of 14 picked" · "Next locks Thu 8:15 PM" · "+1 for each right"; "All 14 picked" · "Each locks at its kickoff"; "3 right
  of 4 so far · 10 to come"; "No pick on 1 game"; "Week 12 over · 9 of 14 right"; "Scores held" [Show scores]; "You're not in this
  one" [Join this Pick'em] "Pick the 10 games still to come"; "Riley, Sam, Jordan and Alex are playing".
- **Fill:** [Fill the rest with favorites]; toast "Picked the favorite in 5 games · 2 toss-ups left to you" [Undo].
- **Toasts after a pick:** none after a first pick; "Switched to the Chiefs" [Undo]; "Pick taken back" [Undo]; refused: "The Bills game
  started at 1:00 PM. Picks closed then."; failed: "Your pick didn't go through. Try again."
- **Show scores asks:** "Show Week 12's scores?" / "Every score this week, here and across the app." [Show scores] [Keep held].
- **Standings** are section 4's words. **Rows:** "No picks yet"; "Started 1:00 PM"; "Final"; "Postponed: counts for nobody"; "Tie:
  counts for nobody". **Empty:** "Week 13's games open for picks Tuesday."; "No Bills game this week. Next: Sun, Dec 28 at the
  Jets."; "It's over: Riley won the season with 142 right."
- Sports words only: kickoff (each sport's own word for a start), game, week, season; never "airs" or "episode".

## A choice for the user

**Followers on a matchup head.** A (recommended): a face under a team means a pick, nothing else; followers live on the team page and
the schedule's Your teams filter. The cold read took a follower beside a filled radio for a pick, and this way the slate, the card and
the hero speak one language. B: followers stay as words inside the field ("Jordan's team"), never faces. Either way the nameplates
added at your request ("whose team it is", 2026-12-06) change.
