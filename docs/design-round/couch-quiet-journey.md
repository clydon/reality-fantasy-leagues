# The couch, quieter about sports; a league's front page, organized

A human walkthrough design session (docs/HUMAN-WALKTHROUGH-DESIGN.md), 2026-12-06. The user: "i need sports to be less noisy on the
couch (less mentions in the feed, easier and more intuitive to see games) I almost want the couch to be shielded from the majority
of sports activity. However we can always mention 'User_X is currently watching' if they are watching live (or at own pace) any show
or sport. The Sports/League front page is extremely hard to navigate and understand ... The games can be folded or maybe organized
because with sports its much easier to make a ton of minigames, and if we have a lot (including ones started only intended to be
solo) it muddies up the views. Organization, informative views, intuitive navigation, airy design."

Walk before: [WALKTHROUGH.md](../WALKTHROUGH.md) round 22a (`walkthrough.js --world=busy`, `scripts/dev-test/busy-couch-world.js`:
the couch on Survivor with seven football games piled up, three of them one person's, chat in four, Bills at Chiefs on now and
Riley watching it).

## The people and their moments

- **Joanna (forgets; Survivor only).** Wednesday before the episode, she opens the app to see what the couch is up to. She follows
  no team and plays no sports game. Football is her friends' thing, not hers.
- **Andrew (drives by; a Jets fan).** Sunday night, Bills at Chiefs on, his Pick'em on it, Squares on Tuesday's Jets game. One look
  at how he's doing, then off.
- **Conor (tinkers).** He's made a pile: the week's Pick'em and a draft on tonight's game just for himself, the couch's Squares and
  a Pick'em, a rivalry with Jordan. He wants to find any one of them fast and see which is live.

Situations that change it: game day (a game live) or mid-week (nothing live); Hide sports scores on; someone watching a show or a
game at their own pace (behind live); a couch with no sports at all; a sports-only couch (the feed nearly empty without sports); a
league with no standings (a matchup's league); no couch (solo); a weak connection.

## What the walk found (round 22a), and what answers it

| Found | Answered by |
|---|---|
| 4 of Joanna's 6 feed rows were football talk from games she isn't in ("Chiefs are cooked tonight · Chiefs, 2026 season") | **The feed leaves sports out**: a sport's chat, sports games started, victory laps and league follows. Sports talk lives in the league's Chat (its tab badge and the front page's chat line) |
| Tapping one opened a league's Chat she doesn't follow | Gone with the rows |
| "Riley is watching Bills at Chiefs" said nowhere on the hub | **Watching now**: the top of On the couch, one line a person, any show or sport, live or at their own pace |
| The league's front page doesn't show the game on now that Andrew plays on (its first view is next Tuesday's game) | **On now** leads the page on game day: each live game you play on or your own team plays in, with what you have on it and who's watching |
| Your games here: rows saying only "Open the game"; the live one buried; nothing says when each is played | **Your games**, grouped Live now · Coming up · Finished (folded), each row's line saying when, or the move due |
| Games only one person plays (Conor's draft, his week's Pick'em, Sam's Cowboys season) offered to everyone to Join or Ask | **Playing alone** folds them into one line on the Games tab; the front page counts only the couch's games with others in them |
| Every team's standings, four divisions, are 60% of the front page | **Standings**: your teams' divisions, **All standings** opens the rest in place |
| The rivalry with Jordan isn't on This week; on the Games tab it's both "Join" (With the couch) and "Start" (Rivals) | A rivalry you're in is in Your games; the Rivals row's Start is noted for its own fix (BACKLOG) |

**Perception-First Design (R1 to R5), short.** R1: the first phone view holds the due move, the live game you have a stake in and
the head of Your games; one yellow, the live dot the only other loud mark. R2: Your games is one connected panel with its group labels
inside, a row two lines at most (name, then the move, a time or Live), solo said in the faces' place. R3: no part over five before a
fold; standings the couch's divisions; the feed one world (the shows) plus who's watching. R4: nothing above the thumb moves (held
heights, folds open below, On now's place fixed); a watching line never carries a score. R5: Andrew's answer with no tap, any of
Conor's games in two. **The gap it found:** with four couch teams live on a Sunday, On now would push Your games out of view, so **On
now holds only games you have a stake in** (one you play on, or your own team's); the couch's teams' live games stay in The couch's
teams, live on their cards.

**Familiar apps first.** DraftKings' and FanDuel's *My Contests* hold dozens of contests a week the same way: tabs or groups for
Live, Upcoming and Recent (finished), each row the contest's name, when it starts, and where you stand; nobody sees anyone else's
private contests. ESPN's app leads a team or league with a scores carousel of what's live, then upcoming, then results; a team page
shows its own division's standings with "Full standings" a tap on. Sleeper's league home is the matchup, not the league's news; its
activity feed is per league, never mixed into your friends' list. We follow those: your games grouped by when, live first; a
division, then the rest; a league's talk stays in the league.

## The hub's On the couch

### States

| State | What shows | A mis-tap costs, and its undo |
|---|---|---|
| Nobody watching anything | The feed as it is, without sports | none |
| Someone watching a show live | `Riley is watching ZT Survivor 51 · Ep 6` with a `Live` tag, first in On the couch | opens the show's Tonight; Back returns to the hub where it was |
| Someone watching at their own pace | the same, tag `Own pace` | the same |
| Someone watching a game | `Riley is watching Bills at Chiefs`, `Live` or `Own pace`; never a score | opens the league's front page; Back returns |
| Several watching | one line each, newest first, up to three; then `2 more watching` | `2 more watching` opens the rest in place; the same tap folds them |
| You watching | not said (you know) | none |
| Someone sharing nothing (Settings, What your couch sees) | not said | none |
| Empty, the couch's sports in leagues | `Quiet so far. What the couch says about its shows shows up here; sports talk is in each league's Chat.` | none |

### Paths

1. **Joanna's main path.** The hub opens on Survivor's Up next. Further down, On the couch: Riley's line first, a red dot and
   `Live` beside `Bills at Chiefs`; under it, Jordan's "who's around Wednesday for the episode?" and Riley's "that tribal was
   unreal". No football talk. Show more opens only more of the same.
2. **A mis-tap on Riley's watching line.** The league's front page opens; she sees the game on now and Riley's face on it. Back:
   the hub, at the same scroll, nothing changed.
3. **Andrew wants the football talk.** He opens the league (its card in Your shows); the Chat tab's badge says 3; the front page's
   last line is the room's latest. Nothing of it was on the hub.
4. **No connection.** The hub's read fails as today (Couldn't load your couch · Try again); a watching line is only ever drawn from
   the read, never guessed.

## A league's front page (This week)

The tabs stay as they are (This week · Schedule · Games · Players · Chat): the fantasy apps' frame, ideas inside it.

The order, top to bottom: **Your move** (when one's due; the page's one yellow) · **On now** (game day only) · **Your games** ·
**Your teams** · **The couch's teams** · Up next (a suggested game, as today) · **Standings** · the room's latest line.

### States

| Part | State | What shows | A mis-tap costs, and its undo |
|---|---|---|---|
| On now | a live game you play on, or your own team's | its game card (score or `Started · Show the score` when hidden), under it `You're playing: Pick'em · A draft` and the couch's faces watching it (`Riley watching`) | the card's top line opens the game's sheet (Back closes it); its call is a call in a tap as today (the same tap takes it back) |
| On now | nothing live | the section isn't there; the page starts with Your games | none |
| Your games | Live now | rows whose game is live: the name, `Live now` | the row opens its game page; Back returns to the front page at the same scroll |
| Your games | Coming up | soonest first; the move due in its own words, else when its next game starts (`Tue 6:55 PM`) | as above |
| Your games | Finished | folded: `2 finished` | the fold opens in place; the same tap folds it |
| Your games | more than five rows | the first five, `Show 3 more` | opens in place, never moves what's above; the same tap folds |
| Your games | a game only you play | `Just you` where the faces go | none |
| Your games | none here | `No games here yet` and the Up next suggestion | none |
| Your games' foot | the couch's games here with others in them | `2 couch games to join` | opens the Games tab |
| Your teams | your team's game on now | not drawn again (it's in On now): the team's next game this week, else its last | as today |
| The couch's teams | a couch team's game on now | its card, live, as today (On now is only yours) | as today |
| Standings | the couch's teams in two divisions | those two divisions, then `All standings` | opens the rest in place; `Fewer standings` folds them |
| Standings | Hide sports scores on | held, as today (`Show the standings`) | none |
| Standings | a league with no table | Every team, as today | none |

### Paths

1. **Andrew's main path.** The hub's Your shows › ZTCF. The front page opens on Your move (Pick a few, due), then **On now**: Bills
   at Chiefs, 7-3, Q1, `You're playing: Pick'em`, Riley watching (him). Your games: `Live now` Pick'em · Bills at Chiefs; `Coming up`
   Squares · Eagles at Jets (`Tue 6:55 PM`), Pick a few · Giants at Eagles (`Fill in your sheet`). He has his answer in the first
   view.
2. **Conor's pile.** Your games: Live now (A draft · Bills at Chiefs `Just you`), Coming up (the week's Pick'em `Make your picks ·
   6 games`, Pick'em · Cowboys at Giants, Squares · Eagles at Jets, Rivalry · Giants at Eagles) and `Show 1 more`. He taps the draft:
   its page. Back: the front page where he was.
3. **A mis-tap on Show more.** The rows open below; nothing above moves. The same button, now `Show less`, folds them.
4. **Change of mind on All standings.** Opened; `Fewer standings` folds back to the couch's divisions, the page scrolled to the
   Standings head so it doesn't jump the person past what they were reading.
5. **Too late.** A game that started while the page was open moves to Live now on the next read (the page's reads refresh as
   today); nothing is lost.
6. **No connection.** Each part shows its loading shape at its height; a failed read says so in place (`Standings didn't load ·
   Try again`, as today).
7. **Back at each step.** The front page is a tab: Back leaves the league to where you came from (as today). From a game's page or
   sheet, Back returns to the front page at its scroll.

## The Games tab

| Part | State | What shows | A mis-tap costs, and its undo |
|---|---|---|---|
| Your games here | grouped as on the front page (Live now · Coming up · Finished folded), every row shown | as above | as above |
| With the couch | games with two or more playing first | as today (Join · Ask) | Join opens its join sheet (Back or Cancel leaves it) |
| With the couch | games only one person plays | one line: `Playing alone · 3`; open, each row as today | the fold opens and closes in place |

## Copy

- On the couch, a watching line: `{name} is watching {what}`. What: a show `ZT Survivor 51 · Ep 6`; a game `Bills at Chiefs`. Tag:
  `Live` or `Own pace`. Screen reader: "Riley is watching Bills at Chiefs, live. Opens the league."
- More: `2 more watching` / `Fewer`.
- Empty feed with sports leagues: `Quiet so far. What the couch says about its shows shows up here; sports talk is in each league's Chat.`
- On now's stake line: `You're playing: Pick'em · A draft`. Watching: the faces with `{name} watching` (one), `{n} watching` (more).
- Your games' groups: `Live now`, `Coming up`, `Finished`. A row: `{kind} · {matchup}` over the move in its words, else `Live now`,
  `{day time}`, or `Ended`. Solo: `Just you`. Fold: `Show {n} more` / `Show less`; `{n} finished`.
- Foot: `{n} couch games to join` (one: `1 couch game to join`).
- Standings: head `Standings`; `All standings` / `Fewer standings`.
- Games tab: `Playing alone · {n}`; open, its rows as today.

## Interaction

- Folds are buttons with `aria-expanded`, 44 px tall, opening below themselves (nothing above moves). No animation beyond the chevron's
  turn (transform), off under reduced motion.
- A watching line's `Live` tag carries the live dot; the dot's pulse is opacity only, off under reduced motion.
- Held height: each part's loading shape is its usual height (On now's a card's; Your games' three rows).
- The server decides what the feed holds (couch-hub.ts): a phone never hides rows after drawing them.

## What's left out, and why

- Up next on the hub (the hero) still takes a sports move when it's the next thing due: it's yours, and due. Its name ("Chiefs, 2026
  season") is a team's season, not the game: noted for its own fix.
- A "Just me" choice when a game starts (so the couch is never told and it's never offered): the data doesn't know a game was meant
  for one, so this round folds games one person plays instead. An open question below.
- The game card's call-in-a-tap stays as the user approved it (casual-first round 1).

## Open questions

1. Should starting a sports game ask "Just me or the couch?" (never told, never offered to join), so solo games leave the couch's
   lists entirely instead of folding?
2. Should a couch that's mostly sports be able to turn sports back on in its feed (a setting on the couch), or is the league's Chat
   enough?
3. A watching line for a game: should it open the game's own sheet (score held for anyone hiding) rather than the league's front page?

## After the check (PFD evaluate and Impeccable's critique, one batch of fixes)

- **A live game is said once.** On now's line names each game you play on it as a link ("You're playing Pick'em (Chiefs) · A draft"),
  so the front page's Your games starts at Coming up; the Games tab (no On now card) keeps its Live now group.
- **One yellow.** A row's due move is in ink with its time after it ("Fill in your sheet · Wed 5:39 PM"); the time is chyron-line only
  inside a day (DESIGN.md's Up next rule). The strip above stays the move's yellow.
- **"Watching" means now.** The watching lines sit under a small Watching now label with no "now" stamp; a follow in the feed reads
  "added ZT Traitors 5", not "started watching".
- **Fewer red marks.** Each live card's LIVE is the one live mark (no dots on the On now or Live now heads); no pulse on first paint.
- **Copy:** "1 couch game to join" (was "1 to join").
- Left for later (BACKLOG 424): team marks and game-kind icons on Your games' rows, the week's Pick'em's list name, a Pick'em on a
  started game offered to join, the Rivals row's Start, Up next's team-season names, one watchers read for On now and the hub.

## Round 22c: organized by the game itself

The user, after the story: "Is it fair to say game should be just organized by actual game (patriots vs bills). If you don't care
about the game you probably wouldn't touch it at all no matter the description of the game we made." Yes: in the busy world Conor's
nine games sit on five actual games and two longer ones. So the matchup is the unit (supersedes the grouped Your games list above):

- **The front page:** On now and Coming up hold each matchup you have a stake in (a game of yours on it, or your team's) as its game
  card; under it, "You're playing Pick'em (Chiefs) · Squares" (each a link; "to do" where a move is due), who's watching, and the
  couch's games on it to join (Join in place). Coming up shows three cards, then "Show N more games". **Longer games** (over several
  matchups: a week's Pick'em, a team's season) are a row each. This week's finished matchups fold ("N finished this week"). The
  couch's own matchups (its teams', its games to join) fold into one line under **The couch's games**. Your teams and The couch's
  teams as sections are gone: a team's game is a matchup card like any other.
- **The Games tab:** Your games here by matchup (a compact head: both teams' marks, the matchup, Live or its kickoff; the games under
  it as rows by their kind), then Longer games; With the couch the same way, one-person games folded into Playing alone.
- **Data:** /api/sports/mine's `times` says each game's one matchup (`event`, null for a longer game); a couch's one-game sports
  game carries its `event` (couch-joins.ts), counted by distinct game (a game linked once a part is still one game).
- **Fixed with it (BACKLOG 424 e):** a one-game game whose game has started is no longer offered to join.

| Part | State | What shows | A mis-tap costs, and its undo |
|---|---|---|---|
| A matchup's card | a game of yours on it | the card, then You're playing with each game a link | a link opens its game; Back returns to the front page at its scroll |
| A matchup's card | the couch's game on it you're not in | a row: the game's kind, its faces, "3 playing", Join | Join opens the join sheet (Back or Cancel leaves it) |
| Coming up | more than three | three cards, "Show N more games" | opens below (the cards above don't move); the same tap folds |
| The couch's games | matchups only the couch cares about | one line: the first matchup "and N more" | opens the cards in place; the same tap folds |
| Longer games | a week's Pick'em, a team's season | a row each, the move with its time | opens its game; Back returns |

## Round 22d: the user's "Looks good continue" (the recommendations taken, BACKLOG 424's leftovers)

- **Just me:** Start a game's Who can join, Nobody new, now says "Just you: nobody joins, and the couch isn't told" (the label stays
  Manage this game's: Settings Round 4's one set of words); a game started so isn't told to the couch and is never on their lists to
  join.
- **A watching line for a game opens the game's sheet** over the hub (its score held for anyone hiding scores, as the sheet holds it);
  Back closes it, the hub where it was.
- **No couch setting** to put sports back in the feed: a league's talk is its Chat.
- **Words:** a slate's one week is "Pick'em · Week 12"; the hub's Up next names a sports move by its game ("Bills at Chiefs"); the Games
  tab's start-on-a-live-game section is "Make one on a live game".
- **Rivals:** a meeting the couch already plays a rivalry on says Join (or Open), never Start a second.
- **One watchers read:** a league's page reads I'm watching marks and the live view's place, as the hub's Watching now does.
