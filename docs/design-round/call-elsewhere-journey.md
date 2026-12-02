# A call outside the chat (BACKLOG 308): the journey

The human walkthrough design session (docs/HUMAN-WALKTHROUGH-DESIGN.md), 2026-11-30, asked for by the user. A call (Make a game
step 5) is a game of one question, so every screen that lists games listed it as one. This walks where a call reaches outside the
chat, as people would come to it, and designs what each should say.

## 1. The people, the moment, the goal

- **Alex makes the calls** (Conor tinkers). Sunday, 49ers on, the couch in the watch along. "How does the next drive end?" Then
  "Who scores next?" Then another. Eight calls in a game is a good night. He never wants eight new games in his lists.
- **Jordan answers one** (Andrew drives by). He tapped Touchdown on the card, it settled (Field goal), he put the phone down. Later
  he opens the app: "how did my calls go?" is the most he'd ask. He doesn't think of a call as a game he's playing.
- **Riley isn't in the watch along** (Joanna forgets). The game's on her TV, her phone's in her pocket. Does she hear about Alex's
  call? If she opens the app an hour later, a call she never saw shouldn't sit there as something to do.
- **Sam is 20 minutes behind** (her stream). Alex's call reaches her chat at the moment it was made, on her clock. The drive it asks
  about hasn't played for her yet.

What changes it: the game on or over; in the call or not; live or behind; scores hidden; one call or eight.

## 2. The walk as it was (round 10, before)

`walkthrough.js --world=late --only=call-drive,call-push,call-join,call-after`; shots in `.ui-atlas/stories/call-elsewhere/before/`.

| You do | You'd expect | What happened | Verdict |
|---|---|---|---|
| Riley: the phone buzzes for Alex's call | A push, if any, that opens the call | No push reached her (she follows the 49ers, but isn't "in the show"); Jordan's would have said "zt_nd_alex started a game for 49ers, 2026 season · Call · Next drive · Cardinals at 49ers, Week 12 on 49ers, 2026 season, from Week 12. Join from the Games tab." | Surprise: words of a season game, and a door (the Games tab) where the call isn't |
| Riley opens that Games tab | The call, open, to answer | Not there (she's not in it); "Join a game" lists only Alex's Pick'em ("Episode 1 only") | Dead end |
| Jordan, later: the hub | Nothing new to play | The hub's games card: "4 games you're in" (the call is one) | Surprise |
| The couch's All games | The call, if anywhere, as a call that ended | Under **You're playing**: "CALL · NEXT DRIVE · CARDINALS AT 49ERS, WEEK 12 / 49ers, 2026 season / –", a season game with no place | Wrong: it's done, and it isn't a season |
| The league's Games tab | The same | **Your games here**: "CALL · NEXT DRIVE · CARDINALS AT 49ERS, WE… · All set" | Wrong |
| This week, the game's sheet | The game's calls, with the watch along | **On the couch**: "zt_nd_alex's Call · Next drive · … · You're in · Open" | Close: the right place, wrong words, and Open goes to the game page |
| The call's game page | The call: what happened, who had what | "Starts: Cardinals at 49ers, Week 1 · Airs Mon 9:43 AM", **The season** table (ARI column, SET), "nothing counted yet", How it plays: "Before each episode… Change an answer until its episode starts" | Broken: one question drawn as a season, settled drawn as unstarted, show words |
| The 49ers season's Tonight | The game | A "Locked for Cardinals at 49ers" strip; **Your games** heading with nothing under it | Surprise |
| Its Games tab | The call said as a call | **For ARI @ SF**: "CALL · NEXT DRIVE · You're in · Answered", "Results when you reveal it" | Wrong words |
| Eight calls (the busy test, by reading the lists) | The lists unchanged | Eight rows on each list above | Fails |
| Sam, behind: the card | It settles when the drive plays for her | The card settles when it played live, so it can show "Field goal" before her stream reaches the kick | Spoiler |

## 3. Sorted

- **A call isn't a game in a list.** The hub's count, All games, the league's Games tab, the season's Tonight and Games tab and the
  strip all treat one question as a game to play. A redesign (4), and the rule lives on the server (Backend first): a call is marked
  where games are read, and lists leave it out.
- **The push.** A call lasts a drive; a "started a game" push 10 s later sends you to a list it isn't on, after it's closed. Backend
  first: a call tells nobody by push. The chat line is the signal, as Twitch's predictions and Discord's polls do.
- **The game's sheet is a call's one home outside the chat.** A mini design (4): one Calls row, not a row a call.
- **The call's own page** (an old link, the bell's history, the desk): a fix by redesign (4): the page is the call.
- **Behind live, the card spoils.** Backend first: the facts keep when the call played out; the card holds its result until you get
  there.
- **Noticed, left:** the season page's "Episode 1 only" and "Results when you reveal it" on sports (sports words on show screens:
  BACKLOG 309); a Make a game toast says "the couch hears in 10 s" (fixed here: "in the chat in 10 s").

## 4. The design

**PFD, short (R1–R5).**
- R1 (load): a call never adds a row to a list of games. Eight calls leave every list as it was.
- R2 (first look): on the game's sheet, the score and Watch along stay first; calls are one quiet row under them.
- R3 (fluency): one way to say a call everywhere: "Alex's call", its question as asked ("How does the next drive end?"). Never
  "Call · Next drive · Cardinals at 49ers, Week 12", never an episode or a season.
- R4 (bias): an open call reads as open and short-lived wherever it shows; a settled one says what happened, unless it's held for you.
- R5 (decision): one tap from any mention of a call to the card where it's answered.

**Familiar apps.** Twitch predictions and YouTube live polls live in the chat: a card that opens, locks and resolves in place, with
no push and no list of predictions anywhere else; your points history is its own page. Discord polls are a message: results update
in place, no push but a mention. Sleeper's in-game chat polls likewise. The pattern: the card is the call; elsewhere, a count that
takes you back to it.

**States: the game's sheet's Calls row.**

| State | The row says | Tap | A mis-tap costs, and its undo |
|---|---|---|---|
| No calls on this game | Nothing (no row) | | |
| A call open, you're not in it | "Alex's call is open · How does the next drive end?" in chyron-line | The watch along, at the card | Nothing: Back closes the live view to the sheet |
| A call open, you answered | "Alex's call · you said Punt · 2 in" | The same | The same |
| Calls settled, the game on | "3 calls tonight · You 2 · Alex 1" (the tally) | The watch along | The same |
| Scores held for you | "3 calls · in the watch along" (nothing of how they went) | The watch along, held (Watch from) | The same |
| The game over | "3 calls · You 2 · Alex 1" | The watch along's Watch from (the recap shows the calls) | The same |

**States: a call's own page** (`/show/<season>/game/<call>`): the card, full width, as the chat draws it (answer it while it's open,
settled with everyone's picks), its game and time above ("Cardinals at 49ers · Q2 0:04"), and one way on: **Open the watch along**.
Held for you: the question and "Open the watch along"; nothing of how it went.

**Lists** (the hub's count and All games, the league's Games tab, the season's Tonight, Games tab and strip): calls are left out.
The live view's own top strip, the cards of what you're in on this game, has them since (the user, 2026-11-30; BACKLOG 317).
The live view's own games list already leaves them out (step 5).

**The push:** none for a call. "Made · in the chat in 10 s · Undo".

**The paths.**
- *Main.* Jordan, later, This week: the game's sheet says "1 call tonight · You 0 · Alex 0"; he taps it, the watch along opens at the
  chat with the card settled; Back, the sheet as it was.
- *A mis-tap.* He meant Watch along and hit the Calls row: the same place (both open the watch along). No cost.
- *Change of mind.* In the watch along he closes it: the sheet, where he was.
- *Too late.* Riley opens the sheet after the drive: the row says the tally, nothing to answer; the card in the chat says
  "Calls closed: it's under way" if she taps an answer.
- *No connection.* The row is from the couch's games read; while it loads the sheet holds no row (no jump: it's the last section).
- *Back at each step.* Sheet ← watch along; page ← nothing lost.
- *An old link* (the bell, a shared URL): the call's page, its card, Open the watch along.
- *Behind.* Sam's card settles when her clock passes the play that ended the drive; until then "Locked · waiting for it to play out".

**Copy.** Row: "Alex's call is open", "Alex's call · you said Punt · 2 in", "1 call tonight", "3 calls tonight", "· You 2 · Alex 1",
"3 calls · in the watch along". Page: "Open the watch along". Toast: "Made · in the chat in 10 s". Screen reader: the row is a
button, "Calls on Cardinals at 49ers: 3 tonight, you 2, Alex 1. Opens the watch along."

**Interaction.** The row is a 60 px button like the couch rows above it (CouchGameRow's look), a calls glyph in place of faces,
chevron at the end. No motion of its own.

## 5. Built (2026-11-30)

- **The marker:** show-space.ts `games()` reads a call from its one question (settled `final`/`call`, in settings.questions or a
  stored spec) as `liveCall`; sports/mine.ts leaves calls out the same way. Left out of the home read (your shows' games, moves and
  the strip), the couch hub, a season's space and its games (season-games.ts listHere: kept only when asked for by id, so its card can
  answer), the couch's others. The couch's games read (couch-joins.ts) keeps them, each with its chat line (`call`: the game, who,
  the question, when); the client's `useCouchGames` leaves them out unless asked (`{ calls: true }`: the card, the live view's tally,
  the sheet's row, a call's page).
- **The push:** a call starts with `tell: false` (sports/start.ts); the sheet says "Made · in the chat in 10 s".
- **The sheet's row:** call-card.tsx `CallsRow` and `useGameCalls`, in On the couch (team.tsx). Fresh (just made, not yours, the
  score yours to see): Call it opens the watch along live (live-view.tsx `useOpenSportLive(…, { live })`, `?go=live`).
- **The page:** sports/call-page.tsx, opened by game-page.tsx for a call's league.
- **Behind:** window.ts `windowDecidedAt`, kept as the stored game's `callAt` (final.ts), the facts' `callAt`, the answers view's
  `settledAt`; the card and the tally hold a call settled past your moment.

**The user's answers (2026-11-30):** 1, "only push for those watching": built (push-events.ts pushLiveCall, the `liveCall` type in
the couch's moments: the couch's people marked watching the game, not its maker, not anyone with its chat open in the last 2 minutes,
at most one in 15 minutes a game; its tap opens the watch along live unless scores are held). 2, not yet.

**Open questions for the user (asked).**
1. Should a call ever push? Proposed: no. Alternative: a push only to the couch members marked Watching this game who aren't in the
   watch along ("Alex's call: how does the next drive end?"), at most one a quarter.
2. Should "Calls tonight" reach the couch's points (power rankings) or the season? Proposed: not yet.
