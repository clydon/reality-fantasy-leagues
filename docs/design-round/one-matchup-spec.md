# A sport's game on one matchup: its page, and picking a side (Intent, then what's seen first, then the shape)

> **Status (2026-12-23): built** on branch `matchup-page`, not released; the user looks at the story (https://claude.ai/artifact/CDKy4F9xo3Bbka7v5xLHFR). BACKLOG 703, [PERSONA-PASS.md](../PERSONA-PASS.md) areas 6 and 14. Before it: [matchup-spec.md](matchup-spec.md), [matchup-r2-spec.md](matchup-r2-spec.md), [stats-panel-intent.md](stats-panel-intent.md).

## 1. What's wrong (seen on a made-up couch with every kind made)

A game on one matchup wears a season's page. On all nine kinds: the two teams come three times (pictures, a ribbon "DAL @ NYG", a card of two rows) and none of the three is a button; your own face and "YOU" stand at the top saying nothing; what you came to do starts 900 px down, after two plates that point at it; then a table of noughts, "YOU" again, "Game 1" in a
dashed box, "Your weeks". A Pick'em made from the game's own page says "Before each of their games" and is called "Predictions".

Why: a game on a season of one game is stored with no last game ("their games, to the end"), so the page doesn't know it's one game. And only a lone "Who wins?" goes to the matchup's screen; there, its row under On this game opens the page that sends you straight back.

## 2. The job (Intent)

Someone taps a game a friend made on tonight's game. **Before:** what is it, what do I do, done. **While it's on:** the score, how I'm doing, watch. **After:** who won it, who called what.

| | Grandma | The data lover |
|---|---|---|
| Before | Two teams, tap one, it says it's hers | The line and total and where they're from, last five, who's hurt, how the couch does on picks like this |
| During | "You're ahead: Eagles up 4" | Each pick's number so far, against the line |
| After | "You called it · +1", who else did | Every question, everyone's answer, what each was worth |

**One page for every kind, two heads.** The head is the matchup's own (the two halves, the score bug between): the one graphic that says which game, when, and how it stands. Nothing on the page says that again.

| Kind | Head | Under it, before | During | After |
|---|---|---|---|---|
| Pick'em, who wins | The teams are the buttons, the couch's faces on their side | What it pays; who's not picked | How your pick stands | Who called it |
| Prop sheet, winner and margin | The same: "Who wins?" is the head, and isn't asked again below | The other questions, two big halves each | Each question with everyone's picks and its number so far | Each question, the right half ticked |
| Over / under, parlay | Slim: nothing to pick in it | The question, two big halves | The total so far beside it | The same, ticked |
| Pick a few | Slim | The players | Everyone's three, each one's yards | Everyone's three, the right one marked |
| A draft | Slim | Your turn (the draft room is its own screen) | Everyone's players and points | The same |
| Squares | Slim | The board | The board | The board |
| Betting pool | Slim | The bets, one at a time ([place-a-bet-spec.md](place-a-bet-spec.md)) | Everyone's bets | What each won |

**Always:** the game's name and who's in, once, over the head. How it plays, the rules and the options at the foot. The matchup (its numbers, every other game on it) is one row away, and Back comes back.
**Gone on one game:** the ribbon, "YOU" and "Your season", a table before there's anything in it, "Game by game", "Your sheet", the second pair of teams, Save.

**Every answer saves on the tap**, as the matchup's do, and says so; tapping it again or Take back undoes it. A pick on the head still counts in every game of yours that asks who wins this one (settled in round 1), said on the line.

**Whose picks show:** as the game says. Shown as made: faces on the halves. Sealed: how many are in, nobody's side. **Who's in and hasn't picked** is named only where picks show.

**Held or behind live:** the head says Started and its time, no score, no clock; picks stay (not spoilers); nothing is right or wrong, no table order, nothing that says it's over.

**A Pick'em keeps its own page.** Round 1 sent every who-wins game to the matchup's screen. That lost its options (Manage, Send it, Leave), who's in it, and its rules. Now the couch's quiet "Who wins" is still the matchup; a game somebody made is a page with the same head. Said to the user as a choice.

## 3. First view (PFD, bottom up)

**L0 load.** Violated: eleven blocks before the move. **R1.** At most four blocks at 390 x 844, each fact once; the move whole or begun above 480 px, and at 667 high too. **Citations:** Cowan (2010) for four things at once; Sweller (1988) for repeated information as load.
**L1 first impression.** Violated: a stadium photo and your own face are the two biggest things, on every kind alike. **R2.** The biggest, brightest thing is the two teams in their colours; nothing else on the page is a large image. **Citations:** Lindgaard et al. (2006) for the 50 ms read; Itti & Koch (2001) for size and colour pulling the eye.
**L2 fluency.** Violated: Yes and No are boxes with edges, the teams are a picture. **R3.** What can be tapped looks tapped-able the same way everywhere here: a filled bar with its verb on it; what's yours is the white rule and a tick, everywhere. **Citations:** Norman (2013) for signifiers; Reber et al. (2004) for one form, one meaning.
**L3 bias.** Violated: the yellow plate reads as the button and only scrolls the page. **R4.** No plate that points at something on the same page; yellow is only for a move elsewhere (your turn in the draft, Watch along while it's on). **Citations:** Clark (2013) for a prediction broken; Benway & Lane (1998) for banners skipped.
**L4 decision.** Violated: pay said three times, closing three times, in three ways. **R5.** What it pays and when it closes, one line, before the tap; what the tap did, one line, after. **Citations:** Thaler & Sunstein (2008) for a cost and a payoff at the choice; Hertwig & Erev (2009) for showing over describing.

## 4. The shape (Impeccable, Operate; Prime Time stays)

- **The bar on each half** (before kickoff): 48 px at the foot of the half in the team's own lit colour, "PICK EAGLES" in caps with an empty ring; the two bars part on the seam's slant. Yours: the half lights, the white rule on top, the bar reads "YOUR PICK" with the ring ticked; the other's bar goes quiet and reads "SWITCH TO TEXANS". Faces sit above the bars,
  where the empty band was. At kickoff the bars leave and the faces take the foot, as today.
- **A question's two halves** take the same words nowhere but the same marks: an edge at rest, the white rule and tick when yours.
- **Slim head:** the halves at 132 px, names, records where they may show, the bug on the seam. No band.
- **Motion:** one moment, your pick landing: the colour comes up from the bar, your face drops in on that side, the ring ticks (260 ms, transform, opacity and colour; none under reduced motion).
- **States:** picks open, yours, closed at the start though the feed still says before, live, held, final, tied, called off, nobody else in, twelve in, a name as long as Timberwolves at 320, somebody on the couch who isn't in it.
- **Not touched:** the matchup's rules, the watch along, the engine, what a pick writes.
