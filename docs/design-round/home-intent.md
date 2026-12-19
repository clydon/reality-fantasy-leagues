# Home's round (piece 4): Intent, 2026-12-19

The user's asks, settled (redesign-map.md, "The order of the pieces" 4; decisions.md, "The census's three questions"): shows keep the
hero; the Scores strip holds the games you're in, tomorrow's too; the guide's sports rows in sports words; one name per game on every
screen; the couch's All games folded into Home's Games sheet; every section of Home judged against the grandma bar.

**The job:** at a glance, the one thing your shows need from you next and where your couch is, with every game you play or could join
one tap away.

## Today, in structure (the 390 frames in `.ui-atlas/stories/home-before/`)

- Home runs about 3 phone screens (Alex 84 words in the first view, Casey 75) and names one show three times: Below Deck is a band, the
  "You all watch" card and a "The couch is watching" card, all on one page (h-alex 01-home-whole).
- The hero's rule (`nextShow`, hub/sections.tsx:173) takes any due move first, so a week's NFL picks took the hero over Survivor
  (redesign-map route e). Its plate never names the game ("EP 5 · Replace Carter"), with three games on the show.
- Games live in two places: the top bar's Games sheet has no games you're in (Alex's starts at Start a new game), and the couch's All
  games (2 taps, 409 words) lists 15 rows for Alex, six of them one row per question on Eagles at Jets.
- The kind stands in for the name in the sheet, Episodes, the reveal, the bell and the feed (one-name table below).
- Sentences hold rows up: "Nobody's playing it yet. Start a game and the couch hears about it once.", "Tap to check one out", "More
  shows up as the couch plays", a dashed "Add a show or team", and a foot repeating the top bar's Games door.

## Who, and the situations

| Situation | Who | What decides the first view |
|---|---|---|
| Mid-week, moves due on both | Alex: plays everything; Couch Cup's Replace Carter due Mon 8 PM, Pool Party's pick, the NFL week's picks; Eagles at Jets on (held); Cowboys at Giants tomorrow | a show move, sports beside it |
| Shows only | Casey: follows Survivor and Below Deck, no team, no sports game, scores held | shows alone |
| A new member's first week | follows a show or two, in no couch game | a game to join |
| A brand-new couch | no games on the couch | starting the first one |
| Episode night | a show of yours on air | watching it |
| Results waiting | results in past your mark | the reveal |
| Sports only | follows no show; a team or a sports game | the sports move |
| Nothing due | everything set | when it's next on |

## The hero's rule (replaces `nextShow`)

The hero is a show: a season you follow or play whose kind isn't sport. In this order:
1. A show of yours on air now. Watch along is the one yellow, with the faces of the couch watching it (their presence lines leave On
   the couch while it's here). An earlier episode's results waiting on that show are the plate's quiet line, a tap to reveal.
2. Results waiting to reveal, the newest episode first: "Reveal the results", then the moves after it ("then 1 move").
3. A show move due: someone waiting on you first (a draft turn), then the soonest lock.
4. The soonest airing of yours, with your games' state on the plate.
5. You follow no show: the sports hero (piece 1's matchup head as its title): a due sports move first, on its matchup or its week;
   else your game on now; else your next game. Only here does sports lead.
6. Nothing dated: one quiet line, "Nothing on this week", with the next date known ("Survivor back Feb 25") opening that show.

A sports move never takes the hero and never counts in its "+1" line; it lives on the Scores strip's lead tile (below).

**The plate** (the one move): the episode tag, the move in its own words, **the game's own name**, its lock only when it isn't the
airtime, and the faces of the couch who've done it (replacing "Couch: 0 of 2 picked"). One line under it for the next show move:
"+1 · Pool Party", opening that move, never the show. No move, and a couch game on the show takes you: the plate is the join, "Join
Lineup League" with its players' faces, opening the game's Join tab (BACKLOG 558's JoinStart, Undo for 10 s). No move, no game to join:
quiet "All set · Ep 6" with the faces of who's set; "Change anything until it airs" goes.

## The first view, by situation

Home's order in every situation, each section only when it has something: the hero; On TV; the Scores strip (people with sports);
Your shows; On the couch; More on the couch. The first view is the hero, On TV, the strip and the top of Your shows.

- **Alex, mid-week:** hero ZT Survivor 51, plate "Replace Carter · Couch Cup · Mon 8 PM" with faces, "+1 · Pool Party"; On TV; the
  strip, its lead tile "Scores" over "This week's picks" with the needs-you dot (a tap opens that move), then Eagles at Jets and Bills at
  Chiefs "Started", Bengals at Ravens, Cowboys at Giants tomorrow; the Below Deck band's top. Follows: the ZT Survivor 51 band, the NFL
  card last, On the couch, More on the couch.
- **Casey, shows only:** hero Survivor with her move and its game named (in no game there, the join plate); On TV; Your shows: Below
  Deck (carrying "No game yet · Start one", below), Survivor. No strip, no league card, no sports presence line, no sports read.
- **A new member's first week:** the tour on first open; hero their soonest show with the join plate; On TV; Your shows. More on the
  couch shows Power rankings from the first day; the "More shows up as the couch plays" promises are gone.
- **A brand-new couch:** hero their soonest show with the plate "Start a game" (yellow, opening Start a game on that show); under the
  hero one row, "Invite people" with the couch's code, opening the invite sheet. Following no show: the hero's place is "Add your
  shows" (yellow), then the same Invite row. Get the couch going's numbered steps and their sentences go.
- **Episode night:** hero the show on air, On now, Watch along yellow with who's watching; On TV's card On now; the strip if sports.
- **Results waiting:** hero the show, "Results are in", the reveal plate yellow; as today.
- **Sports only:** the sports hero ("This week's picks · 3 to go · locks Sun 1:00 PM" on the week, or the matchup); the strip without
  the hero's game; On TV only when the couch's shows give it cards; Your shows holds the league cards.
- **Nothing due:** hero the soonest airing, quiet plate; or the quiet line when nothing is dated.

## Home's sections and their drill levels

| Level | Today | Verdict | What changes, or why it stays |
|---|---|---|---|
| Top bar (logo, couch, Games, bell, settings, you) | the fantasy apps' bar | **keep** | piece 3's Games door; the couch switcher holds Join a couch |
| Hero (Up next) | any move first; plate without its game | **restructure** | the hero's rule and the plate above |
| → plate → the move | its editor on Tonight or its own page | keep | one tap to the move (step 7) |
| → name → the show's Tonight | Tune in bumper | keep | Tonight is the show's front page |
| → "2 more moves" | opens a show | **restructure** | "+1 · Pool Party" opens that move; sports moves leave it |
| On TV row | crawl of this week's cards, Guide door | **keep** | the guide's door and the couch's shows that aren't yours (step 7's pick); its empty sentence goes |
| → the guide (pushed page) | sports as seasons ("Chiefs, 2026 season · Ep 3 · aired") | **repaint** | sports words, below; a sports card opens the matchup screen, not the season |
| Scores strip | today's games and one next per season | **restructure** | its scope, below; lead tile "Scores" and the due move, no counts ("3 games", "1 live") |
| → a bug → the matchup screen | piece 1 | keep | built, approved |
| → Scores sheet | by league: yours, Around the league | **restructure** | by day: Today, Tomorrow, later; then Around the league; whole schedule kept |
| Your sport game rows (under the strip) | a row while a placed sports game is on | **restructure** | folds into its league card's line ("Game-night draft · 2nd of 4"), the way a band says Best: no row pushing the first view after it loads; "Held · its score shows it" becomes "Held" |
| Your shows (bands) | bands, a dashed Add row, a "Where everyone is" aside | **keep** the bands | the user's pick, and the faces answer where the couch is; Add becomes a small action in the head; the aside goes (Tonight has it) |
| → a band → the show | | keep | |
| → a league card → the league | sports last | keep | only for people with sports |
| "You all watch" card | a 300 px card, a sentence, two buttons | **restructure** | one band at most carries "No game yet" and a small "Start one" (nudgeShow's rule: a show 2+ of the couch watch with no game); its own tap target; a show turned off with Don't suggest it never carries it |
| "The couch is watching" | shows others watch, yours included | **cut** | yours are bands; theirs are On TV's and the guide's faded cards, whose sheet has Add to my shows |
| On the couch | presence, then the feed | **keep**, repaint rows | the couch's doings (the "others" question); same-kind lines join ("Casey, Jordan and Riley added Below Deck 13"); "started" rows name the game, no "· tap to join"; the empty sentence becomes "Quiet so far"; sports presence only for people with sports |
| More on the couch | 5 rows, "When you want it" | **restructure** | All games leaves; the aside goes; one section in every shape, a row once its page has something |
| Grow note | promises with an icon each | **cut** | More on the couch's rows appear as their pages fill |
| Get the couch going | 3 numbered steps with sentences | **restructure** | into the hero's plate and the Invite row |
| Foot (Games, Join a couch) | repeats the bar | **cut** | the bar's Games door; the couch switcher's Join |
| The bell (a sheet) | "Riley, Jordan and Sam joined Pick'em · Week 12." | **repaint** | names by the rule below; the census's white Turn on (BACKLOG 550) |
| All games (pushed page) | 4 sections, 409 words | **cut** into the Games sheet | `/home?page=break` opens Home with the Games sheet open, replacing the address |

Every level over Home is a sheet with its own history entry (Games, Scores, the bell, the couch) or a pushed page (the guide, the couch's
pages): Back closes it to Home where it was. A row in the Games sheet that leads to a page closes the sheet and pushes the page, so Back
from the page returns to Home (no sheet on a sheet, piece 3).

## The Games sheet, with All games folded in

Title "Games". Its parts, each only when it has rows:
1. **Your games.** Shows first, each under its art (Join in's band), its games a row each: the game's own name, your place in white
   (`type-num`) or the needs-you dot with the move and its lock ("Pick who stays · Mon 8 PM"), its players' faces. No yellow in the sheet.
   Then sports, a group per league under its name ("NFL"): a longer game a row each (This week's picks with its record so far); one-game
   games one row per matchup (piece 2's row: your side marked white; "2 to pick" only when something's missing), on now first, then
   today and tomorrow by kickoff. A matchup leaves 36 h after its final, as on the strip; its questions live in the matchup screen's
   More picks. Three sports rows, then "More" opening the rest in place.
2. **Join in** (piece 3, as built), with each show game's verb line (one-name rule) and its "ask to join". Sports after shows: for
   people with sports, Pick who wins by matchup and longer games; for people with none, one closed row "Sports" with the players'
   faces, opening in place.
3. **Start a new game.** Your shows first (Make it a game where it isn't ready), then for people with sports: Your teams, On now &
   soon, the leagues; Every team stays behind its link.

From All games: You're playing becomes Your games (by show, sports by matchup, no "15 games"); Join a game is Join in (piece 3 already
holds it, without "One game only. Anyone on the couch can join." on every row); This week only (bingo cards, Call it, polls, trivia)
leaves the sheet for the show's Tonight and Games tab, where each already is; Start a game is part 3; the colour bars and "Every game on
the couch. Join any, or none." go.

- **Alex:** Your games (Survivor: Couch Cup 1st, Lineup League T2, Pool Party with the dot; NFL: This week's picks with the dot, Eagles
  at Jets, Cowboys at Giants, More); Join in (Who wins on a matchup he isn't in); Start a new game.
- **Casey:** Join in (Survivor: Couch Cup "ask to join", Lineup League, Pool Party; the closed Sports row); Start a new game (Below
  Deck · Make it a game, Survivor). No Your games.
- **A new member:** Join in first, then Start a new game. **A brand-new couch:** Start a new game alone. **Sports only:** Your games
  (sports), Join in (sports), Start a new game (teams first).

## One name per game

**The rule.** A game is called by its own name wherever a game is named: the name the couch gave it ("Lineup League"). A sports game
whose stored name was built from its kind and what it's on ("Pick'em · Week 12", `builtName` in lib/sports/game-title.ts) is called by
its play name (lib/sports/play-name.ts: Who wins, This week's picks, Week 11 picks, Build a team, Score grid, or its question). The
kind ("Weekly Lineup") appears as words only in Start a game's gallery, where a kind is chosen. Elsewhere the kind shows only as the
game's colour (`gameInk`), and, where someone not in the game meets it, as one verb line: the gallery tile's own line for that kind
("Set your lineup each episode", "Pick who stays each episode", "Draft who'll last longest"). The verb line shows in Join in, a watcher's
Games tab, a feed "started" row and a join invite; never to a player; never two names on one row; never a kind as a kicker or subtitle.
One function names a game for every read and screen; `gameName` stops being a display string.

| Where | Today | New |
|---|---|---|
| Home's hero plate | "EP 5 · Replace Carter · Due Mon 8:00 PM · in 2 days" | "EP 5 · Replace Carter · Couch Cup · Mon 8 PM" |
| Its more line | "2 more moves" | "+1 · Pool Party" |
| Tonight's due strip (moves.ts) | "Replace Carter · Pick who stays", "Survival Pool: Jenna", "Weekly Calls · closes at airtime" | "Couch Cup: replace Carter", "Pool Party: Jenna", "[the game's name] · closes at airtime" |
| Games sheet, Join in (Casey) | "Outlast", "Weekly Lineup", "Survival Pool" | "Couch Cup", "Lineup League", "Pool Party", each with its verb line |
| All games, You're playing | "OUTLAST" over "ZT Survivor 51" | "Couch Cup" under the Survivor band |
| All games, sports | "CALL IT", "MOST PASSING YARDS?"… over "Eagles at Jets" ×6 | one row, "Eagles at Jets" |
| The show's Games tab | "COUCH CUP draft · how far yours go", "LINEUP LEAGUE lineup · points" | "Couch Cup"; a watcher sees the verb line under it |
| A show game's sheet (games.tsx:661) | title "Outlast", subtitle "Couch Cup" | title "Couch Cup" |
| Episodes | "You +1 in Weekly Lineup" | "+1 · Lineup League" |
| The reveal (reveal.tsx) | kicker "Weekly Lineup", "+1 in Weekly Lineup", "Weekly Lineup standings" | "Lineup League", "+1 in Lineup League", "Lineup League standings" |
| Where everyone is | "Plays Survival Pool" | "Plays Pool Party" |
| The bell | "Riley, Jordan and Sam joined Pick'em · Week 12." | "Riley, Jordan and Sam joined This week's picks" |
| Join notices (couch-joins.ts) | "Riley joined Weekly Lineup from Ep 6" | "Riley joined Lineup League from Ep 6" |
| The feed | "Riley started a Weekly Lineup · tap to join" | "Riley started Lineup League", its verb line under |
| Trophy shelf, Run it back | "Alex won Weekly Lineup by 3", "Weekly Lineup again" | "Alex won Lineup League by 3", "Lineup League again" |
| Backstage toasts, computer players | "Saved: Weekly Lineup · …", "Sam-bot joined Weekly Lineup" | "Saved: Lineup League · …", "Sam-bot joined Lineup League" |
| Tonight's games table, the watch along's chips | "Couch Cup", "Lineup League" | keep |
| The matchup's games it's part of | play names (piece 3) | keep |
| Start a game's gallery | "Weekly Lineup", "Survival Pool" tiles | keep: a kind is chosen there |

## The Scores strip's scope

- **Which games:** a matchup in a game you play (a pick, a lineup, a drafted player or a question on it), or played by a team you
  follow. The rest of your leagues' games are the Scores sheet's Around the league, never the strip.
- **Which days, by your phone's day:** begun within 36 h (on, held, or a final not yet seen on an earlier visit); to start today; to
  start tomorrow. Then, for each team you follow and each game you play with nothing on the strip from those days, its next game, one
  each.
- **Order:** on now and held "Started", by kickoff; finals, the newest first; today's to come by kickoff; tomorrow's by kickoff; the
  later next games by kickoff.
- **Held:** a held game that has begun says "Started" and its kickoff time, never on or over, a clock, a score or a record; it sorts
  with the live ones whether on or over and leaves on the same 36 h; a tap asks first. A game still to come says its day and time.
- **Due:** a one-game game missing your pick carries the needs-you dot; a week's picks are one move with no dot per game (one sheet,
  one move), said once on the lead tile, whose due line opens it.
- **Today's miss:** strip.ts adds a played season's next game only when none of that season's games is on the strip (:95-101), so the
  week's Sunday games kept Cowboys at Giants off. Tomorrow is now its own day in the rule; the week read from yesterday already holds it,
  so no new read.
- **Shielded:** no strip and none of its reads for someone with no team and no sports game (the home's `sports`); sports add no feed
  row, and a sports presence line shows only to people with sports.

## The guide's sports words

One card per matchup, never per season or week ("Chiefs, 2026 season", "Jets, 2026 season" and "NFL 2026" go; a matchup filed under two
seasons is one card). Its title the matchup with both marks, "Bills at Chiefs"; its line the week, "Week 12" (a league without weeks:
none). Its chip: before, the kickoff ("1:40 PM"); on and shown, "Live"; over and shown, "Final" with no score; held and begun, "Started
1:40 PM". Never "Ep", never "aired". Which matchups: the strip's scope over the guide's days; games at one kickoff share a slot. Faces:
the couch in a game on it or following either team. The controller corner when a couch game is on it, the needs-you dot when a one-game
pick of yours is missing. A tap opens the matchup screen. Its read is the strip's week read, cached, and only for people with sports.

## Loads and first views

Home adds no read. Its Games, Join in and Scores reads stay on their sheets' opening; Your games uses the couch read Home already has.
"The couch is watching" leaving drops its share of the onNow read. Until the home read is in, the hero's place holds a wordless plate
of its height (the loading words may go); for someone with sports, the strip's place holds a wordless plate of its height until its
games are in, so nothing pushes Your shows after the page shows. The tour's targets follow the parts: its Start a game step goes to the
top bar's Games door, its Add a show step to the bands' Add, and More on the couch's line loses "every game". The solo hub changes only
in how it names games.

## How established apps do it (patterns, not the look)

Sleeper lists your leagues in one place, with create and join behind one plus; a league open to join says Join or Request, the
commissioner's choice ([new left panel](https://blog.sleeper.app/new-left-panel-design/),
[matchmaking](https://support.sleeper.com/en/articles/5473470-matchmaking-on-sleeper)): Your games, then Join in with "ask to join".
Apple Sports' My Teams puts your teams' finals, live and upcoming games together, Upcoming covering the next few days
([Apple](https://support.apple.com/guide/apple-sports-app/view-scores-apd5a38547d1/web)): the strip's today and tomorrow. ESPN's 2025
home leads with your own lineup and quick actions on the main screen
([ESPN](https://espnpressroom.com/us/press-releases/2025/08/espn-fantasy-football-30th-anniversary-new-design-new-features-all-new-fantasy-app-for-2025/)):
the hero's one move.

## Open questions

1. Someone with no sports: no sports anywhere on Home and one closed Sports row in the Games sheet (recommended), or keep the sports
   presence line in On the couch as piece 3's way in?
2. An episode night with results waiting on another show: the show on air leads (recommended: it lasts an hour, the reveal waits), or
   results first, as today?
3. This week only's bingo cards, calls, polls and trivia: on the show's Tonight and Games tab alone (recommended), or a row per show in
   the Games sheet's Your games?
