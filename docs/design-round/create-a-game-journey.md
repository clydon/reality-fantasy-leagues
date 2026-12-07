# Creating a game: say it, pick it, or make your own

A human walkthrough design session ([HUMAN-WALKTHROUGH-DESIGN.md](../HUMAN-WALKTHROUGH-DESIGN.md)), 2026-12-07. The user: "make sure
it is intuitive for the user of how to make modifications, add moments and set parameters they'd easily understand (remember, users
don't know our full catalogue of capabilities and game types) ... creating an over under question, I didn't see how to set the actual
question ... 'next vote out has 5.5 votes against them' ... 'if an endurance challenge the game last over under 45 minutes'. We need
to be clear that the user can add their own options to areas. Also the create via our gpt bot is buried at the end of the page ...
keeping a somewhat airy design ... I'd be willing to hear a case for hiding under 'advanced' ... end goal is 2 or three mock ups."

It builds on the 2026-11-30 design ([start-a-game-journey.md](start-a-game-journey.md), BACKLOG 316: one sheet, squares drawn as
the answer, a setup of controls, More rules folded), which was never built, and adds what that round didn't answer: the AI first,
"your own" everywhere, and a question you can actually word. The walk is WALKTHROUGH.md's round 24 (`walkthrough.js --world=create`);
the mock is `.impeccable/mocks/create-a-game/index.html`, walked by `scripts/dev-test/walks/create-a-game.js`.

**Round 24b** gives every base and rule in the engine a part of this design: [create-a-game-parts.md](create-a-game-parts.md), proven
by [create-a-game-coverage.md](create-a-game-coverage.md).

## The person, the moment, the goal

- **Conor tinkers, Sunday, Survivor 51:** "An over/under for the couch: the next one voted out gets more than 5.5 votes against
  them." He has the exact question and number in his head.
- **Joanna forgets:** "A yes or no every week: does someone cry?" She doesn't know any game's name.
- **Andrew drives by:** "I'd rather just type it": over/under on the votes, 5.5.
- **Conor again, live, the challenge starting:** "Does the endurance challenge last over 45 minutes?" A number nobody counts.
- **Conor, an Eagles fan:** "Hurts over 250.5 passing yards on Sunday"; "a fan runs onto the field".
- **A fantasy league with a moment of his own:** "Cries on camera, a point."

Shows and sports differ on purpose: a show's questions are about its moments and castaways, settled by research from the recaps; a
sport's are about a matchup, its players and their stats, settled by the box score. The grammar is shared, the content isn't
([[sports-not-shows-to-users]]): sports organize by the matchup, shows by the season.

## What the walk found (round 24, today's app at 390)

| You do | You'd expect | What happened |
|---|---|---|
| Games tab › Start a game | A place to make questions or bets | "Choose a game · Step 1 of 3", a search, a saved-games plate, chips, then one category heading after another: **a 7,557 px sheet** (about nine phone screens) |
| Look for an over/under | In the first view | At **3,090 px**; the search finds it ("Over / under: Over or under a number?") |
| Look for "just say it" | Near the top | "Describe your game" at **7,605 px**, the sheet's very end; the search's placeholder says "or describe one" |
| Tap Over / under | The question and the line, mine to set | "Idols played this season: over or under 6.5?", fixed. Its row opens **Asked** and **Worth** only. **There's no control for what's counted, about whom, or the line** (the engine's question carries `moment` and `line`; QUESTION_CONTROLS sets neither) |
| Prediction sheet › its questions › Add a question | Type my own, or kinds | 17 text tiles ("Who goes home", "How many", "Over or under", "The final vote split"...). **No place to word your own** |
| Tap the first kind | Its setup, mine to word | **A duplicate "Who goes home?" added silently**, no Undo, not opened |
| Fantasy league › look for scoring | In the first view | At 1,506 px of a 2,107 px setup; a tap on a scoring line changed the scoring at once (it said so, with Undo) |
| Watch along › Make a game › Over/under | The show's lines, and my own number | Three counted lines (votes 2.5, idols found 2.5, idols played 1.5). **"Your own" is a separate chip, the fifth, off screen at 390** |
| Your own question › answered with | Over/under with a line | Yes or No · Your answers · Castaways: **no over/under**. The way round: type "Under 45 min" and "Over 45 min" as two answers |
| A sport's league › Games | One "Start a game" | Tiles that each start one game, "Make a game" among them, and "Every kind of game ›" at the very end. A game's sheet has **"Make a game on this one" and "Start a game on · This game", two names for one act** |

What held up: the show's live over/under squares drawn as their line; the own question in the watch along (its typed answers work);
How long's timeline; the couch's pace said plainly; the sports Make a game's squares (the round 20 design the user liked).

## Familiar apps first

- **Sleeper and ESPN "Create a league":** a kind, a size, Create; everything else in settings afterwards.
- **Sportsbooks' bet builders (DraftKings, FanDuel):** a player, a stat, a line with − and +, and his last games under it: the line is
  chosen beside the evidence. Our player over/under borrows exactly that, minus the pressure.
- **Kalshi and Polymarket's "create a market":** a question in plain words, then how it resolves, said before it goes live. Our "who
  settles it" line is that resolution source.
- **ChatGPT-style apps:** the field to type in is at the top, with a few tappable examples to show what it can do.

## What must be true (Perception-First Design, Mode 2, short)

- **R1 (foundation):** the squares are the first view's salient mass; the say-it field sits above them as one quiet line (outlined,
  no yellow), with two or three examples in the show's own words. Itti & Koch (2001); Treisman & Gelade (1980).
- **R2 (load):** at most four decision groups a screen; a question's builder shows three (what's counted, about whom, the line),
  plus how it settles as one line; the rest folds. Cowan (2001); Sweller (1988).
- **R3 (fluency):** a question reads as its own sentence, each changeable part a slot with ▾ or a stepper; "Your own" is the last
  square of every list, dashed with a +, always in that place. Reber, Schwarz & Winkielman (2004); Nielsen (1994).
- **R4 (trust):** every add shows the result with Undo; your own words always say who settles them before Start. Norman (1988);
  Shneiderman (1987).
- **R5 (decision):** every square startable as it comes, lines preset to the season's usual; advanced rules under one row showing
  its values; For now at most six. Johnson & Goldstein (2003); Iyengar & Lepper (2000).

Today fails all five; the 11-30 design meets R1, R2 and R5 and leaves R3's own words and R4's who-settles.

## The design

**One grammar, three doors.** A show's Start a game (Games tab), a sport's Start a game (a league's Games tab, a game's sheet) and
Make a game in the watch along all open the same sheet, in the same order:

1. **The header:** START A GAME (or MAKE A GAME) · where you are ("Survivor 51 · 8 episodes left", "ZTWF · Week 12", "Episode 6 · at
   your 0:23").
2. **Say it, one line:** "Say the game you want" (the watch along: "Ask the couch something"), a sparkle at its start, outlined,
   no fill. Under it, **Try** and two or three examples written from this show's rulebook or this sport's matchup ("Over/under on
   votes at the next Tribal", "Hurts over 250.5 passing yards"); a tap fills the field. Typing shows **Make it**; then "Reading it.
   Our AI, about 20 seconds." and the game's own setup, marked "From your words: …" (Describe's answer, D4, unchanged behind it).
   This is the AI promoted from 7,605 px to the first line, without taking the first look from the squares.
3. **Chips**, the chosen one a grey lift with a bone edge (No White Blocks). Shows: For now · Fantasy · Picks · Questions · Bets ·
   Bingo & party · Saved. Sports: This game · This week · The season · Saved, with "This game" on a matchup row (Cowboys at Eagles ·
   Wed 8:15 PM ▾). The watch along: For now · Over/under · Call it · Head to head (Your own is no longer a chip: it's in every grid).
4. **Squares drawn as their answer**, slots ▾ for what can change, **the last square always "Your own"** (dashed, a +): "Your
   question, in your words"; a sport's "A fan runs on the field?"; in the watch along's Over/under, "Your own number · 45 ▾ min".
5. **Every kind of game ›**, one quiet line: the whole catalogue by category, for the browser (today's gallery, kept, one tap down).

### A question's setup: the sentence with slots

Every question (a season game's, a sport's line, a watch-along call) opens on **its sentence**, with each changeable part a slot:
"[Votes against ▾] [the next one voted out ▾]: over or under [5.5]?" Tapping a slot opens its row in place. Under it, one connected
group:

- **What's counted** ▾: the show's counted moments as a radio list, each with its usual ("Usually 4 at a Tribal"), then **Something
  else: say what's counted** (your own words).
- **About** ▾: the next one voted out · everyone, added up · a castaway ▾ · each castaway still in. A sport: the player (face,
  position, Change) and **The stat** ▾.
- **The line**: − 5.5 +, its usual under it, and **the last five drawn** (bars with the line across them, "2 of 5 went over"): the
  sweat's evidence beside the decision, the casual player's default already set. A sport: his last five games, by opponent.
- **Asked**: Each episode | Once (a sport: When: Whole game | 1st half | 2nd half).
- **Who settles it**, one line, always before Start: "Research checks it from each episode's vote" (teal tick), "The box score
  settles it", or, for your own words our check can't place, "Recaps don't count this. The couch settles it: whoever sees it taps
  it, the others confirm", with "Ask research anyway". This is the feasibility ask ([[custom-moments]]) said where it matters.
- **Add another question** (a game can ask more than one).
- **How long** and **Pace**, a row each showing their value.
- **More rules** ▾, folded, its values in its line ("Worth 2 · most points wins · no bets").
- The summary over **START IT** says the game as set: "Each episode, everyone calls it: votes against the next one voted out, over
  or under 5.5. Ep 6 to the finale."

### Add a question

A level of its own: **In your words** first ("Write your own question"; "Yes or no, a number, a castaway: you choose how it's
answered next"), then **Or start from one**: four squares drawn as answers (Who goes home: faces and ?; Does it happen: YES NO;
Over/under: 1.5 ▾; How many: 0 1 2+), then "More kinds: the order they go, the vote split, chips on who wins ›". A tap adds the
question with "Added: Who goes home? · Undo" and opens it; never a silent duplicate.

### Your own question

The question in a field; **Answered with**: Yes or no · Over/under · A castaway (a sport: A player) · Your answers, as a 2×2
connected group; with **Over/under**, the line and its unit (minutes · votes · times · no unit), steps of 5 for minutes; **Who
settles it** (research when recaps report it, else the couch, either way switchable); Asked, Worth.

### A fantasy league's own moments

Scoring is a row in the setup's first group, not under More rules ("The show's points" / "+ 1 of yours"). Open, it lists the show's
top moments with points, "and 18 more", and **Add your own moment** ("Someone cries"), added with Undo and marked "Yours · research
checks it".

### The case for More rules (the user asked for one)

Fold what a game plays fine without and a person rarely brings in mind: worth, how you win, bets, twists, who can join, computer
players, the details. Keep in view what the person came to set: the game's own numbers, the question's sentence, scoring when a game
has it, how long, pace. The fold shows its values in its own line, so nothing's hidden, only collapsed (R5), and Describe's answers
can still set any of it.

## States

| State | What shows | A mis-tap costs, and its undo |
|---|---|---|
| Menu, as it opens | Header, say-it line with examples, chips, six squares, Your own last | Nothing |
| A chip | Its squares, Your own last | Nothing: a chip isn't a step; Back returns to the opening chip (round 16's rule) |
| Say it, typing | Make it on the field; the examples step aside | Nothing: clear the field and they're back |
| Say it, reading | "Reading it. Our AI, about 20 seconds." (screen kept awake) | Back leaves the wait; the words are kept (today's D4) |
| A question's setup | Its sentence, three rows, who settles it, the rest folded, the summary, START IT | Nothing: Back returns to the menu |
| A row open | Its choices in place, one open at a time | Nothing: tap the row again; its value kept |
| Your own words in What's counted | The sentence takes them; who-settles says research or the couch | Nothing: pick a listed moment again |
| Add a question | Your own words first, four kinds drawn | A tap adds with Undo; Undo removes it |
| Your answer marked (live) | The answer lifted | The same tap unmarks it |
| Started | "Made · the couch hears in 10 s · Undo" at the top | Undo within 10 s unmakes it, nobody told |
| No connection | START IT shakes; "Couldn't start it. Your setup's kept. Try again" | Nothing lost |

## Paths a person takes (walked on the mock: 43 of 43 as expected after one fix)

1. **Conor's over/under (main).** Start a game › the Over/under square (5.5 ▾ on it, in the first view) › the sentence "Votes against
   the next one voted out: over or under 5.5?" › taps "Votes against", the list opens in place › Idols played by mistake: the
   sentence and line change › back to Votes against, 5.5 again with the last 5 Tribals drawn › + + − to 6.5, the summary says 6.5 ›
   "Research checks it" read before Start › START IT › Made with Undo › Undo: the setup as it was.
2. **Andrew says it.** The field is the first thing under the header › types "over under on votes against the next boot, 5.5" ›
   Make it › a short wait in words › the over/under set from his words, marked so › Back: the squares.
3. **Joanna's own question.** Your own, the last square › "Does someone cry?" › who settles it said: research, with "Let the couch
   settle it instead" › she switches and back › Back: For now › the Questions chip: Your own still last.
4. **A mis-tap while adding.** Add another question › Who goes home tapped meaning to scroll › "Added: Who goes home · Undo" › Undo ›
   Back: the over/under as it was.
5. **Conor's fantasy league with a moment.** Team size, who plays, how you get them, Scoring in the first view › Scoring › "Cries
   on camera", added with Undo, "research checks it" › − twice on Castaways each: Play each week follows down to 3.
6. **Live: the endurance challenge.** Make a game › Over/under › Your own number (last square) › Over/under already chosen, 45
   minutes › + to 50, − back to 45 › Over 45 marked, tapped again unmarked (a double tap undoes), marked again › START IT › the call
   card with his answer, Undo › Undo: the setup.
7. **Sports, a player's line.** Start a game on Cowboys at Eagles › Player over/under (Hurts's face, 250.5 ▾) › his last five by
   opponent under the line › + three times to 265.5: "1 of 5 went over" › the stat to Rushing yards: the line to 30.5 › Back › Your
   own: "ESPN doesn't record this, so the couch settles it".

The first run had two misses: an invisible double space in the votes sentence (fixed) and my own arithmetic in path 7's expectation
(at 255.5 two of his five still went over; the step now goes to 265.5).

## Copy

- Say it: "Say the game you want" (shows, sports); "Ask the couch something" (watch along). "Try" before the examples. "Make it".
  "Reading it. Our AI, about 20 seconds." "From your words: "…"".
- Your own square: "Your own · Your question, in your words"; live Over/under: "Your own number · How long, how many: anything".
- Who settles it: "Research checks it from each episode's vote, then everyone's told." · "The box score settles it at the final
  whistle." · "Recaps don't count this. The couch settles it: whoever sees it taps it, the others confirm." · "ESPN doesn't record
  this, so the couch settles it." · alternates "Let the couch settle it instead" / "Ask research anyway".
- Add a question: "In your words" · "Write your own question" · "Or start from one" · "Added: Who goes home? · Undo".
- The line: its usual ("Usually 4 at a Tribal", "Season average 246"), "Last 5 Tribals · 2 of 5 went over".
- Screen reader: the say-it field "Say the game you want, and our AI sets it up"; a square by its name and line ("Over/under: votes
  against the next one out"); the chart "Ep 1 5, Ep 2 3, … the line 5.5".

## Interaction

- The say-it field is a real input; examples are buttons that fill it (no send until Make it).
- Squares are whole-square buttons (min 164 px tall); slots inside the sentence open their row in place and scroll it into view.
- Steppers step by the stat's grain (1 for counts, 5 for yards and minutes), never below 0.5; the summary changes as you step.
- Rows: one open at a time, fade and 6 px slide (transform, opacity; off under reduced motion).
- Toasts drop from the top as a white plate with a teal tick and Undo (DESIGN.md).

## What the engine needs (plan the step; don't shrink the design)

- **A question's moment and line as controls** (start-gallery QUESTION_CONTROLS): what's counted from the rulebook's counted moments
  (`ask.moment`), the line (`ask.line`), about whom (`ask.each` / a person / the next one out). "Votes against the next one voted
  out" as a season question needs a take the season ask doesn't have yet (the watch-along call has it).
- **An own question with an over/under answer and a unit**, couch-settled (live) or research-settled (a season game), and an own
  moment typed into What's counted, through the feasibility ask.
- **Add a question opens what it added** with Undo (today it appends a default silently).
- **The say-it examples** written per show from its rulebook and per matchup from the sport (the shortlist the small request already
  builds).
- **The last-five chart** reads research's per-episode counts (shows) and the box scores (sports, already in /api/sports/matchup).

## Decided (the user, 2026-12-07: "take your recs", with two of their own)

1. **The watch along:** Your own is the last square of every chip; no chip of its own.
2. **Sports:** one Start a game on a matchup replaces Make a game on this one and Start a game on · This game.
3. **Every kind of game as tiles, now** (the user: "tiles I'd like to see for consistency"; no harm sooner): compact tiles three across
   with the app's own pictograms (gallery-bold/icons.tsx), by category, six each with "All N" opening in place, search on top, a
   coming game dashed and saying why when tapped, two games of one name told apart by their line (frames a-every, a-every-open,
   a-every-find, b-every).
4. **A sheet that mixes kinds is a list of sentences, each with its kind's icon** (the user: "an icon to categorize the type"): Who,
   Yes or no, Over/under, How many, An order, Who does it most, Chips; the kind's word first in its line so the icon is learned
   (d-qtwists, d-bank).
5. **How you win** is a row on every setup.
6. **Make it…** shows four, then More ways (the rest in place).
7. **Sports scoring:** presets first, every stat editable under them.
8. **Coming games** show dashed, with why.

## Open questions (for the user, answered above)

1. **Watch along chips:** "Your own" as the last square of every chip (this design) instead of its own chip. Keep a chip as well?
2. **The sports doors:** one "Start a game" on a matchup (this design) replaces both "Make a game on this one" and "Start a game on ·
   This game" on a game's sheet. OK to merge them?
3. **Every kind of game:** today's category gallery kept one tap down as the browse view, or redrawn as squares too (a later step)?
4. **Prediction sheet with an over/under:** a game that mixes kinds keeps each question's sentence in its list; is a list of
   sentences enough, or do you want each drawn as its answer?
