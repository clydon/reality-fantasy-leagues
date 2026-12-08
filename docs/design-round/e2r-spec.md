# e2r spec: a game before anything has happened, and a game the couch is too small for

## Page 1: a game's page before its first result

**Its one job:** tell each person what this game is, who's in it with them, and the first thing that happens, before there is
any score to show. The page today (league-page.tsx) leads with a place ("1st of 1 · 0 pts") and a row of capitals ("SECRET ROLES ·
ONE OWNER EACH · WAIVERS") that restate the setup in shorthand [.ui-atlas/review/e2e-create/review.md: 26 kinds each].

**When it applies:** from Start until the game's first result reaches you (the glance's phase "before", or no table row with a
result). After that, today's page (places, totals, standings) is unchanged.

### Situations

| Situation | What differs |
|---|---|
| The couch, others not in yet | The maker is in; the couch's others are told and haven't joined |
| The couch, everyone in | Nobody left to join |
| Solo (a couch of one) | Nobody else will join; a place has no meaning |
| With computer players | Some seats are ours, playing beside you |
| Together or at your own pace | When the first move locks: at airtime, or when each of you starts watching |
| A draft not started | The first thing is the draft, and whether it can start |

### Content, in rank order

1. **The title card: keep.** The game's name, the show, the one sentence of how it plays.
2. **The rule it's played by: new display.** The one or two parts that make this game what it is, drawn from its spec's values
   with the setup's pictures (src/new/couch/gallery-bold/pictures.tsx, the B3 pictures): hearts for lives, a track to the race's
   target, the cut down the season, the bank's balance, the pot that rolls over, the masks for secret roles, a head-to-head pairing,
   a parlay's legs, the card's squares. Chosen in this order: how you win (when it isn't the plain highest total), then a twist or a
   way to bet, then how you get them (when nobody shares). Tapping one opens How it plays (B5b) at that rule. It replaces the row of
   capitals, which said the same things as codes.
3. **Who's in: restructure (your line, before a result).** In place of a place and a score:
   - the couch: the faces of who's in, then the couch's others dashed with their names ("Joanna, Andrew and Sam haven't joined"),
     and the count ("1 of 4 in");
   - solo: "Just you" and the score you're playing for, by the game's win: a streak ("Your streak starts with Ep 1"), a race ("First
     to 50"), a bank ("500 to start"), questions ("12 questions, all season"), a draft ("3 castaways, how far they go");
   - with computer players: their faces marked as ours (a computer badge on the face, "Computer · Normal" beside the name), and the
     count says people and computer players apart ("2 people · 1 computer player").
   The line under it is the first thing that happens and when: "Draft first: yours to start", "Your first pick locks Wed 8:00 PM",
   "Your first pick locks when you start watching Ep 1".
4. **Your move: keep, with one restructure.** The move panel stays. A draft that can't start says why where its button is, and the
   way in: "The draft needs a second player: someone on the couch joins, or add a computer player" (Backstage › Members adds one,
   computer-players.ts addBot). A grey button with no reason is gone.
5. **Nothing blank: new display (empty states).** A bingo card before its squares are written draws the card's grid empty, with
   when they come ("Squares come before Ep 1 airs"); Trivia's tab before its first round says what it asks and when ("3 questions
   about each episode, open once you've watched it"). docs/design-round/bingo-page.md stays the card's own design once squares exist.

### The drill tree

| Level | Questions people bring | Today | Verdict |
|---|---|---|---|
| The rule picture | How does this game work? What's the catch? | chips in capitals | **new display**, opens How it plays at that rule |
| How it plays (B5b) | The whole rules, one at a time | built | keep: the picture's door |
| Who's in | Who am I playing? Who's still to join? | "1st of 1" | **restructure** |
| A face (person) | Who is this, what have they got? | the person sheet | keep |
| A computer player's face | Is this a person? How sharp is it? | an unnamed robot tile | **repaint**: named, marked, its level |
| The draft card | Can it start? Why not? What do I do? | grey "Set up the draft" | **restructure**: the reason and the way in |
| Bingo's card | What will I be ticking? When? | a sentence | **new display**: the empty grid |
| Trivia's tab | What's asked, when? | blank | **new display** |

### Left out, and why

- The pages after the first result (places, standings, matchups): E3 shows them mid-season and at the end; designed then.
- People shown by username: a question for the user (start-game.ts and couch-joins.ts name seats `username || name`).

## Page 2: Start a game, a game the couch is too small for

**Its one job:** let someone see every kind of game, and when one needs more people than the couch has, say so and offer the way
in, never hide it. Today Every kind of game drops a square whose state is "off" for any reason (start-gallery/menu.js everyKind),
so Teams, head to head, Secret Traitors and a draft nobody shares vanish for one person without a word [19 kinds].

### Content, in rank order

1. **Every kind of game's tiles: restructure.** A kind held off by the couch's size (start-gallery check's couchProblem: the
   changes' own "needs N or more of you") shows as its tile, dashed, with "Needs 3 of you" under its name, after the kinds that play.
   A kind held off by the season (it can't be settled here) stays left off, as decided before.
2. **How it plays, for a held-off kind: restructure.** Its read says the need in a sentence ("Secret Traitors needs 3 or more of
   you: there's 1 on this couch"), and its button is the way in where there is one: "Play it with computer players" where they play
   it (start-gallery botsFit) and enough would make up the count (up to 5), opening its setup with Computer players on at the
   number needed; else "Invite someone to the couch".
3. **The setup, once opened with computer players: keep.** Who's playing shows them under Also, as today.

### The drill tree

| Level | Today | Verdict |
|---|---|---|
| Every kind of game | held-off kinds hidden | **restructure**: shown dashed with the need |
| How it plays (a held-off kind) | not reachable | **restructure**: the need, and the way in |
| The setup with computer players | built | keep |

### Left out, and why

- The menu's squares (the curated first screen) keep only what plays: a square is a ready game, and the kinds that need more
  people are one tap away under Every kind of game.

## Open questions

- Should a person be shown by their display name rather than their username across the app?
