# Start a game: what's possible, at a glance (Intent, first view, shape)

2026-12-23, branch `games-page`. The user, on last night's front ([first-card-shape.md](first-card-shape.md)): "So the start a game hides all the settings, I don't like that, a suggested game is great and
all, but now the user doesn't have a glance of what's possible." The skills ran once each: Intent (organize), Perception-First Design (solve), Impeccable (shape).

## The page's one job (Intent)

**See what you could play, with one of them ready.** Two orders of thing were hidden, and they need different answers:

| Hidden last night | What it is | Where it goes now |
|---|---|---|
| The kinds, behind "Every game" | things to choose between | on the first view, as pictures, in five groups with how many are in each |
| A game's settings, behind "Change it" | facts about the game that's up | on its card, each with how it's set; a tap opens it right there |
| What it could become, three levels down | other games one step away | under the card, one tap each, on or off, with what it does in a few words |

**The groups**, by what you'd say you want to do (a kind is in one, once): **Pick a team** · **Each episode** · **Bets** · **Guess the season** · **With a twist**. A sport's: **This game** · **This week** · **The season**.
The number beside each counts every kind that plays here, the ways folded into a tile among them.

**Names.** A name only players know never stands alone: "Best ball" has "No lineups to set" under it, everywhere it's drawn.

**What it learns from** (what these do as I know them; nothing found today shows their screens in detail): a camera's modes are always in sight and the picture under them is already live; a car's configurator changes the car,
never a form; a custom match lists its rules as values, not fields; a pizza menu shows the pizza. All four show the thing whole first, and its options as facts about it.

## What has to be seen, and in what order (perception)

- **R1. One thing is the biggest, and it's a question somebody can answer.** The game that's ready keeps the only headline and the only faces at size. Everything about range is smaller and quieter, so it reads as "around it", never
  as "first choose".
- **R2. Range reads as a number and a row that's cut off.** "Pick a team 17", and a picture half off the edge, say "there's more" before a word is read. Never a list of names.
- **R3. A setting is a value, not a label.** "To the finale", "Your own pace" are read; "How long ›" is work. Eight at most, in one block, two words each, so the eye takes them as one fact: this is how it's set.
- **R4. Cause and effect in one view.** What a tap changes is on the screen while it changes: the setting opens under itself, and the question, the faces and the other values move with it.
- **R5. Nothing asks.** No setting is empty, nothing's marked required, no Next. Starting is the faces, from the first moment to the last.

## Three ways, real on the real sheet

| | What leads | The kinds | The settings | Best at | Worst at |
|---|---|---|---|---|---|
| **A. The dial** | the game that's up | a row of pictures over it, like a camera's modes: tap one and the game under it is that kind | a block of eight values under the faces | seeing what a kind is by trying it; one screen, no going back and forth | seeing them all at once: a group at a time |
| **B. The menu** | everything there is | the whole page: groups of pictures, one after another, the ready game on top | one line on the ready game; the block once you're in a kind | "I had no idea there was this much" | seeing settings: they're a tap in for any kind but the first |
| **C. The sentence** | the game, said | a row under the game | words in the sentence itself, each one a tap | understanding: a setting is read as what it does | numbers: points don't fit in a sentence, so scoring opens under it |

Same in all three: the pictures, the counts, one tap on a face starts it, what it could become (one tap, Undo), say your own.

## Picked: A, with All 35 (the user, 2026-12-23), and as it was built

- **All** is first in the row, with this show's own number (35 on Below Deck, 42 on The Challenge, 24 on tonight's Pistons at Hawks). It opens every kind by group on a page of its own; a tap there is back on the dial with
  that kind up. Your own question, your saved games and the ones made for the season are at the page's end.
- **The settings are in the first view at 390 x 844 whatever the cast**: ten faces or fewer are two rows of five; more are two rows that run off the edge. A team's start sits beside the question, counting up ("Start 0/5"), and each
  person's points are on their picture. **At 667** the faces are one row, the words under the kinds' pictures go, and the block shows its first row and the top of its second.
- **The block** is two rows that share what they have (4 and 3, 3 and 3), so no cell is empty. It opens with "Ready as it is. Tap ▾ to change it."; what can't be changed (a sport's lock, who settles it) has no ▾. What opens is brought
  whole above the field at the sheet's foot.
- **A change isn't yellow.** Start is the screen's one yellow. What changed is said where it is (the value itself, "2 added"), and beside "Make it different" there's an Undo that says what it takes back ("Undo head to head"). A look at
  another kind after setting one up is undone the same way ("Undo to Fantasy league"), so a setup is never lost to a look.
- **Every other setting** opens the older setup screen on the same game: rules in stages, waivers, when the draft opens, who can join.
- **A sport** is the same front on one matchup. A team tapped is your pick, made with the game (`first`, as a show's start has it: first-move.ts).

**Two people who'd never seen it read it from the pictures alone** (one new to games: 6 of 10; one who runs leagues: 7). What it changed, once: the block looked like a caption (the line and the ▾); "Your own / Pace" read as "make your own" (now
"When you watch / You each play"); "In private" (now "Pick anyone"); "+3 to −0.5" (now "13 ways to score"); bare numbers on faces (now "4 pts"); "0 of 5" looked dead (now "Start 0/5"); Twists said None with two things ticked (now Extras, which
counts whatever's ticked); an opened setting hid behind the field; Undo didn't say what it undid; a setup was lost to a look at another kind; "a captain" on a show with a captain (now "Double points"); a green tick on somebody in the
first picture read as picked. **Left as they are:** a kind that needs a budget or bids has no first pick on the card, only Start it (BACKLOG 720); a head to head with three of you doesn't say who sits out (721).
