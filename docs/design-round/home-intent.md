# Home's round (piece 4): Intent, 2026-12-19

The user's asks, settled (redesign-map.md, "The order of the pieces" 4; decisions.md, "The census's three questions"): shows keep the
hero; the Scores strip holds the games you're in, tomorrow's too; the guide's sports rows in sports words; one name per game on every
screen; the couch's All games folded into Home's Games sheet; every section of Home judged against the grandma bar.

**The job:** at a glance, the one thing your shows need from you next and where your couch is, with every game you play or could join
one tap away.

## Today, in structure (`.ui-atlas/stories/home-before/`, 390 px)

About 3 phone screens, Below Deck three times on Alex's (a band, "You all watch", "The couch is watching"). `nextShow`
(hub/sections.tsx:173) takes any due move first, so the NFL week's picks took the hero over Survivor (redesign-map route e). Games live in
two places: the Games sheet holds none of yours (Alex's opens at Start a new game), and All games (2 taps, 409 words) gives Alex 15 rows,
six of them a question each on Eagles at Jets. Sentence rows hold the rest up ("Nobody's playing it yet. Start a game and the couch
hears about it once.", "Tap to check one out", "More shows up as the couch plays"), with a dashed "Add a show or team" and a foot
repeating the top bar's Games door.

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
4. The soonest airing of yours.
5. You follow no show: the sports hero, piece 1's matchup head as its title: a due sports move first, on its matchup or its week
   ("This week's picks · 3 to go · locks Sun 1:00 PM"); else your game on now; else your next game. Only here does sports lead.
6. Nothing dated: one quiet line, "Nothing on this week", with the next date known ("Survivor back Feb 25") opening that show.

A sports move never takes the hero and never counts in its "+1" line; its home is the Scores strip's lead tile (below).

**The plate** (the one move): the episode tag, the move in its own words, **the game's own name**, its lock only when it isn't the
airtime, and, where the move is everyone's (a lineup, a pick), the faces of the couch who've made it (replacing "Couch: 0 of 2
picked"). Under it, one line for the next show move, "+1 · Pool Party", opening that move; with more than one, "+2 · Tonight", opening
the show's moves. No move, and a couch game on the show takes you: the plate is the join, "Join Lineup League" with its players'
faces, opening the game's Join tab (BACKLOG 558's JoinStart, Undo for 10 s). No move and nothing to join: quiet "All set · Ep 6" with
the faces of who's set; "Change anything until it airs" goes.

## The first view, by situation

Home's order everywhere, each section only when it has something: the hero; On TV; the Scores strip (people with sports); Your shows;
On the couch; More on the couch. The first view is the hero, On TV, the strip and the top of Your shows.
- **Alex:** hero ZT Survivor 51, "Replace Carter · Couch Cup · Mon 8 PM" with faces, "+1 · Pool Party"; On TV; the strip, its lead tile
  "Scores" over "This week's picks" with the needs-you dot (a tap opens that move), then Eagles at Jets and Bills at Chiefs "Started",
  the day's others, Cowboys at Giants tomorrow; the first band. Below: the ZT Survivor 51 band, the NFL card last, On the couch.
- **Casey:** hero Survivor with her move and its game named (in no game there, the join plate); On TV; Below Deck's band (carrying "No
  game yet · Start one", below), Survivor's. No strip, league card, sports presence line or sports read.
- **A new member:** the tour on first open; hero their soonest show with the join plate. More on the couch shows Power rankings from day
  one.
- **A brand-new couch:** hero their soonest show, plate "Start a game" (yellow) opening Start a game on it; under the hero one row,
  "Invite people" with the couch's code. Following no show: the hero's place is "Add your shows" (yellow), then the Invite row.
- **Sports only:** the sports hero; the strip without the hero's game; On TV only when the couch's shows give it cards; the league cards.
- **Episode night, results waiting, nothing due:** the hero by its rule (1, 2, then 4 or 6); On TV's card says On now on the night.

## Home's sections and their drill levels

| Level | Today | Verdict | What changes, or why it stays |
|---|---|---|---|
| Top bar (logo, couch, Games, bell, settings, you) | the fantasy apps' bar | **keep** | piece 3's Games door; the couch switcher holds Join a couch |
| Hero (Up next) | any move first; plate without its game | **restructure** | the rule and the plate above |
| → plate → the move | its editor on Tonight or its own page | keep | one tap to the move (step 7) |
| → name → the show's Tonight | Tune in bumper | keep | Tonight is the show's front page |
| → "2 more moves" | opens a show | **restructure** | "+1 · Pool Party" opens that move; sports moves leave it |
| On TV row | this week's cards, Guide door | **keep** | the guide's door and the couch's shows that aren't yours (step 7's pick); its empty sentence goes |
| → the guide (pushed page) | sports as seasons ("Chiefs, 2026 season · Ep 3 · aired") | **repaint** | sports words, below; a sports card opens the matchup screen, not the season |
| Scores strip | today's games, one next per season | **restructure** | its scope, below; the lead tile says "Scores" and the due move, no "3 games" or "1 live" |
| → a bug → the matchup screen | piece 1 | keep | built and approved |
| → Scores sheet | by league: yours, then Around the league | **restructure** | by day (Today, Tomorrow, later), then Around the league; the whole schedule link stays |
| Your sport game rows (under the strip) | a row while a placed sports game is on | **restructure** | its league card's line ("Game-night draft · 2nd of 4"), as a band says Best: no row pushing the first view after it loads; "Held · its score shows it" becomes "Held" |
| Your shows (bands) | bands, a dashed Add row, a "Where everyone is" aside | **keep** the bands | the user's pick; the faces say where the couch is. Add becomes a small action in the head; the aside goes (Tonight has it) |
| → a band → the show; a league card → the league | | keep | league cards last, only for people with sports |
| "You all watch" card | a 300 px card, a sentence, two buttons | **restructure** | one band at most carries "No game yet" and a small "Start one" (nudgeShow's rule) on its own tap target; a show turned off with Don't suggest it never does |
| "The couch is watching" | shows others watch, yours included | **cut** | yours are bands; theirs are On TV's and the guide's faded cards, whose sheet has Add to my shows |
| On the couch | presence, then the feed | **keep**, repaint rows | the "others" question; same-kind lines join ("Casey, Jordan and Riley added Below Deck 13"); "started" rows name the game without "· tap to join"; the empty sentence becomes "Quiet so far"; sports presence only for people with sports |
| More on the couch | rows with "When you want it" | **restructure** | All games leaves, the aside goes; one section in every shape, a row once its page has something |
| Grow note | promises with an icon each | **cut** | More on the couch's rows appear as their pages fill |
| Get the couch going | numbered steps with sentences | **restructure** | into the hero's plate and the Invite row |
| Foot (Games, Join a couch) | repeats the bar | **cut** | the bar's Games door; the couch switcher's Join |
| The bell (a sheet) | "Riley, Jordan and Sam joined Pick'em · Week 12." | **repaint** | names by the rule below; the census's white Turn on (BACKLOG 550) |
| All games (pushed page) | four sections, 409 words | **cut** into the Games sheet | `/home?page=break` opens Home with the Games sheet open, replacing the address |

Every level over Home is a sheet with its own history entry (Games, Scores, the bell, the couch) or a pushed page (the guide, the couch's
pages), so Back closes it to Home as it was. A sheet's row that leads to a page closes the sheet and pushes the page; Back from the page
returns to Home (no sheet on a sheet, piece 3).

## The Games sheet, with All games folded in

Title "Games"; each part only when it has rows.
1. **Your games.** Shows first, each under its art (Join in's band), a row a game: its own name, your place in white (`type-num`) or the
   needs-you dot with the move and its lock ("Pick who stays · Mon 8 PM"), its players' faces; nothing yellow. Then sports, a group per
   league under its name ("NFL"): a longer game a row each (This week's picks with its record so far); one-game games one row per matchup
   (piece 2's row, your side marked white, "2 to pick" only when something's missing), on now first, then today and tomorrow by kickoff,
   each leaving 36 h after its final as on the strip, its questions in the matchup screen's More picks. Three sports rows, then "More"
   opening the rest in place.
2. **Join in** (piece 3, as built), each show game with its verb line and "ask to join" where it asks. Sports after shows: for people
   with sports, Pick who wins by matchup and the longer games; for people with none, one closed row "Sports" with the players' faces,
   opening in place.
3. **Start a new game.** Your shows first (Make it a game where one isn't ready), then for people with sports: Your teams, On now &
   soon, the leagues; Every team behind its link.

From All games: You're playing becomes Your games (by show, sports by matchup, no "15 games"); Join a game is Join in, without "One game
only. Anyone on the couch can join." on every row; This week only (bingo cards, Call it, polls, trivia) leaves the sheet for the show's
Tonight and Games tab, where each already is; Start a game is part 3; the colour bars and "Every game on the couch. Join any, or none."
go. Alex sees Your games (Couch Cup 1st, Lineup League T2, Pool Party with the dot; This week's picks with the dot, Eagles at Jets,
Cowboys at Giants, More), Join in (Who wins on a matchup he isn't in), Start a new game. Casey sees Join in (Couch Cup with "ask to
join", Lineup League, Pool Party, the closed Sports row), Start a new game (Below Deck · Make it a game, Survivor). A new member sees
Join in first; a brand-new couch, Start a new game alone; sports only, all three, sports alone, teams first in Start.

## One name per game

**The rule.** A game is called by its own name wherever a game is named: the name the couch gave it ("Lineup League"). A sports game
whose stored name was built from its kind and what it's on ("Pick'em · Week 12": `builtName`, lib/sports/game-title.ts) is called by
its play name (lib/sports/play-name.ts: Who wins, This week's picks, Week 11 picks, Build a team, Score grid, or its question). The
kind ("Weekly Lineup") appears as words only in Start a game's gallery, where a kind is chosen. Elsewhere it shows only as the game's
colour (`gameInk`) and, where someone not in the game meets it, as one verb line: the gallery tile's own line for that kind ("Set your
lineup each episode", "Pick who stays each episode", "Draft who'll last longest"), in Join in, a watcher's Games tab, a feed "started"
row and a join invite. Never to a player, never two names on a row, never a kind as a kicker or subtitle. One function names a game for
every read and screen; `gameName` stops being a display string.

| Where | Today | New |
|---|---|---|
| Home's hero plate | "EP 5 · Replace Carter · Due Mon 8:00 PM · in 2 days" | "EP 5 · Replace Carter · Couch Cup · Mon 8 PM" |
| Its more line | "2 more moves" | "+1 · Pool Party" |
| Tonight's due strip (moves.ts) | "Replace Carter · Pick who stays", "Survival Pool: Jenna", "Weekly Calls · closes at airtime" | "Couch Cup: replace Carter", "Pool Party: Jenna", "[its name] · closes at airtime" |
| Games sheet, Join in (Casey) | "Outlast", "Weekly Lineup", "Survival Pool" | "Couch Cup", "Lineup League", "Pool Party", each with its verb line |
| All games, You're playing | "OUTLAST" over "ZT Survivor 51" | "Couch Cup" under the Survivor band |
| All games, sports | "CALL IT", "MOST PASSING YARDS?"… over "Eagles at Jets", six rows | one row, "Eagles at Jets" |
| The show's Games tab | "COUCH CUP draft · how far yours go", "LINEUP LEAGUE lineup · points" | "Couch Cup"; a watcher sees the verb line under it |
| A show game's sheet (games.tsx:661) | title "Outlast", subtitle "Couch Cup" | title "Couch Cup" |
| Episodes | "You +1 in Weekly Lineup" | "+1 · Lineup League" |
| The reveal (reveal.tsx) | kicker "Weekly Lineup", "+1 in Weekly Lineup", "Weekly Lineup standings" | "Lineup League", "+1 in Lineup League", "Lineup League standings" |
| Where everyone is | "Plays Survival Pool" | "Plays Pool Party" |
| The bell | "Riley, Jordan and Sam joined Pick'em · Week 12." | "Riley, Jordan and Sam joined This week's picks" |
| Join notices (couch-joins.ts) | "Riley joined Weekly Lineup from Ep 6" | "Riley joined Lineup League from Ep 6" |
| The feed | "Riley started a Weekly Lineup · tap to join" | "Riley started Lineup League", its verb line under |
| Trophy shelf, Run it back | "Alex won Weekly Lineup by 3", "Weekly Lineup again" | "Alex won Lineup League by 3", "Lineup League again" |
| Backstage toasts, computer players | "Saved: Weekly Lineup · …", "[player] joined Weekly Lineup" | "Saved: Lineup League · …", "[player] joined Lineup League" |
| Tonight's games table, the watch along's chips, the matchup's games | own names; play names (piece 3) | keep |
| Start a game's gallery | "Weekly Lineup", "Survival Pool" tiles | keep: a kind is chosen there |

## The Scores strip's scope

- **Which games:** a matchup in a game you play (a pick, a lineup, a drafted player or a question on it), or played by a team you
  follow. Your leagues' other games are the Scores sheet's Around the league, never the strip.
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
  week's Sunday games kept Cowboys at Giants off. Tomorrow is its own day in the rule now; the week read from yesterday already holds it.
- **Shielded:** no strip and none of its reads without a team or a sports game (the home's `sports`); sports add no feed row, and a
  sports presence line shows only to people with sports.

## The guide's sports words

One card per matchup, never per season or week ("Chiefs, 2026 season", "Jets, 2026 season" and "NFL 2026" go; a matchup filed under two
seasons is one card). Its title the matchup with both marks, "Bills at Chiefs"; its line the week, "Week 12" (a league without weeks:
no line). Its chip: before, the kickoff ("1:40 PM"); on and shown, "Live"; over and shown, "Final", no score; held and begun, "Started
1:40 PM". Never "Ep", never "aired". Which matchups: the strip's scope over the guide's days, games at one kickoff sharing a slot. Faces:
the couch in a game on it or following either team. The controller corner when a couch game is on it; the needs-you dot when a one-game
pick of yours is missing. A tap opens the matchup screen. Its read is the strip's week read, cached, only for people with sports.

## Loads and first views

Home adds no read: the Games, Join in and Scores reads stay on their sheets' opening, and Your games uses the couch read Home already
has; "The couch is watching" leaving drops its share of the onNow read. Until the home read is in, the hero's place holds a wordless plate
of its height (the loading words may go); for someone with sports, the strip's place holds a wordless plate of its height until its games
are in, so nothing pushes Your shows once the page shows. The tour follows the parts: its Start a game step to the top bar's Games door,
its Add a show step to the bands' Add, More on the couch's line without "every game". The solo hub changes only in how it names games.

## How established apps do it (patterns, not the look)

Sleeper keeps your leagues in one list, with create and join behind one plus, an open league saying Join or Request as its commissioner
chose ([left panel](https://blog.sleeper.app/new-left-panel-design/), [matchmaking](https://support.sleeper.com/en/articles/5473470-matchmaking-on-sleeper)):
Your games, then Join in. Apple Sports' My Teams puts your teams' finals, live and upcoming games together, Upcoming over the next few
days ([Apple](https://support.apple.com/guide/apple-sports-app/view-scores-apd5a38547d1/web)): the strip's today and tomorrow. ESPN's
2025 home leads with your own lineup and quick actions ([ESPN](https://espnpressroom.com/us/press-releases/2025/08/espn-fantasy-football-30th-anniversary-new-design-new-features-all-new-fantasy-app-for-2025/)):
the hero's one move.

## Open questions

1. Someone with no sports: no sports anywhere on Home and one closed Sports row in the Games sheet (recommended), or also keep the sports
   presence line in On the couch as piece 3's way in?
2. An episode night with results waiting on another show: the show on air leads (recommended: it lasts an hour, the reveal waits), or
   results first, as today?
3. This week only's bingo cards, calls, polls and trivia: on the show's Tonight and Games tab alone (recommended), or a row per show in
   the Games sheet's Your games?
