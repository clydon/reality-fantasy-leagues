# The matchup screen, round 2: picks shown as made, a take-back you can see, more ways to play (Intent's spec delta)

On round 1's spec ([matchup-spec.md](matchup-spec.md)): only what changes. Session 3 of the redesign lane, 2026-12-19.

**The user's review of round 1** (2026-12-19): "Don't hide picks until kickoff, one tap is fine if the undo or deselect is intuitive.
The look however, if you think it can be improved I'm very open. For one; I think more ways to predict/pick/play should be available on
the screen..even if some is hidden under a collapsible section." Settled by it: the Call it page stays folded in (reviewed, nothing
raised); the couch's picks show as they're made in every sports pick game; one tap writing to every couch game you're in stands, on a
take-back she can find; the look reopens (session 4); the screen offers more ways to play.

## 1. What one game can be asked about (the inventory)

| Kind | The engine today | One tap on this screen? | Verdict here |
|---|---|---|---|
| Who wins | Call it (CALL_SPEC), a week's Pick'em (each game), a one-game Pick'em, a rivalry | Yes: the two teams | **The hero** (round 1) |
| A number over or under a line | Make a game `ou`: the game's total (`score`) or a person's stat, a half-point line | Yes: Yes / No | **Open**: the game's total, "More than 44 points in all?" |
| Who wins a part | Make a game `winner` with a part (`partChoices`: the 1st half, the 1st period, the first 5 innings) | Yes: the two teams | **Open**: "Who scores more in the 1st half?" |
| Who has the most of a stat | Make a game `most` (a person, settled by the stat) | Yes, when the read names the likely ones: each team's season leader | **Folded**: "Most passing yards?" with the two leaders' faces |
| A pool of players | Make a game `pool` (a blind or turn draft of 1-5 players, scored by a stat) | No: a draft | **Folded**, as a start: "Start a game on this one" |
| Squares, Pick a few, a draft | The sport's rail games (`defaults/*.json`), started on one game | No: a grid, three picks, turns | **Folded**, as the same start |
| The week's Pick'em, a team's season, the couch's other games | Their own pages | Join (a sheet) | **On this game** (round 1's list) |
| Live calls (the next drive, the next score) | Make a game `call`, made in the watch along, a line in its chat | Yes, while a drive is open | **Not here**: they last a drive and live in the watch along's chat and clock; Watch along is the one yellow while it's on |
| The season call on a team | own-calls.ts (wins over the season) | No: about a season | **Not here**: the team page's |
| The bar bet (BACKLOG 474) | A quick casual game on the game on TV | — | This screen is its one-game door; the swipe and logo grid stay 474's |

The general piece (general-controls-not-one-offs): **a question on this game**, one quiet couch game per question, started by the
first answer, joined by each later one, its answers public as made, exactly as the Call it runs. The Call it is its first case; the
total, the part and the most are the next three. The offers are built from the game's own data (its line's total, the sport's parts
and score word, its leaders), server side, never from a spec the phone sends.

## 2. The loop and the ledger, per question

| | Total | A part | Most |
|---|---|---|---|
| Asks | "More than 44 points in all?" (the line's total, else the sport's points a game, as a half point said as the whole below it) | "Who scores more in the 1st half?" (the sport's first part after the whole game) | "Most passing yards?" (the first leaders' category both teams have) |
| Answers | Yes, No | The two teams | The two leaders (face, surname, number) |
| Right | Yes when the final total passes the line; No when it doesn't | More points in that part; a tie in it scores nobody | Most in the game (tied, each); a third player leading scores nobody |
| Worth | +1 | +1 | +1 |
| Who's in | Your first answer starts it for the couch, or joins it | The same | The same |
| Balance shows | Before: "+1 each if right" once over the section. After: "+1" or "0" on its row | The same | The same |
| Spends | Nothing | Nothing | Nothing |
| Locks | Kickoff, with everything else | The part's start (kickoff for the 1st half) | Kickoff |
| At zero | Nothing to lose | The same | The same |
| Standings | None: one question; its row is its whole result | The same | The same |

Couch points don't show here. Each question game is one game in the couch's list (grouped under this matchup on the league's Games
tab: organize-by-the-game) and never a due move anywhere: you're in it only by answering, and taking back takes you out.

## 3. Picks shown as made (item 1)

- **The rule:** every sports pick game asks with its picks shown as made: the spec's own `shown: 'picked'` on each question, in the
  sports defaults (the Pick'em, Pick a few) and in what Make a game builds. No new setting: the spec already has the control, and a
  maker's spec can leave it out.
- **Which answers may be shown:** today only a side. Opened to any answer from a short list (a side, a person, a group, yes or no,
  over or under, a choice). Kept off: a number (the closest wins: a number shown early lets the last to answer edge past someone), a
  bracket (a whole bracket copied before its lock decides a pool; and a bracket is never one game's), and the multi-part answers.
- **Show games keep their own rules:** a sealed call is the game there; nothing on a show changes.
- **The Call it is a Call it by more than its shown picks:** one game, one winner question, no part. A Pick'em now shows its picks too,
  and must never read as a Call it.
- **Where it reaches** (UI-REVIEW-MAP, "Who sees others' moves"): the game page's question sheet ("nobody sees an answer until it
  locks" becomes "everyone sees each pick as it's made" where it's shown); the week's Pick'em sheet (faces before each game's start);
  this screen's hero (every couch game's picks merged); Settings › Sharing ("Your picks: once they lock" becomes true for shows only);
  Tonight, the strip and the bell count picks, never name them: unchanged. Production's existing sports games keep their specs until
  the user says (a data change; HANDOFF says what the release needs).

## 4. One tap, and the take-back she can see (item 2)

| Moment | What shows |
|---|---|
| Before a pick | Two equal sides; the line under them says the tap and its reach: "Tap who wins · counts in 2 games · +1 each" |
| The tap | Your side lifts, a check and **Your pick** on it, your face rolls in; the line becomes where it went, a tick on each game's name as its save lands ("✓ Call it  ✓ Week 12 Pick'em"), and **Take back** beside it |
| Change | Tap the other side: one tap, the same ticks |
| Take back | Tap **Take back**, or your side again: the side empties, your face rolls out; the toast says "Pick taken back · Undo" |
| A mis-tap | The toast's Undo puts everything back exactly: your side in each game as it was, or none |
| A tap that started or joined a Call it | Undo leaves you as you were: out of the game, and a game your tap started is gone (calls.ts's take-back). It doesn't ask first: the game is quiet (no push, no feed row), nobody saw it, and a question before every first pick doubles the move for everyone in none |
| Differing picks | Each game's name carries its side; a tap sets all; Undo restores each |
| Locked | No Take back; "Locked at kickoff" answers a late tap |

The same pick row serves each question below (Yes and No, two teams, two leaders): one part, one behaviour.

## 5. More ways to play (item 3), in rank order

**Before kickoff:** 1 the hero (who wins, the couch, your pick); 2 who's favoured; 3 **More picks**, its head "+1 each if right", the
total and the part open, each a pick row with the couch's faces under each answer; a fold, "More ways to play", holding the most
question and **Start a game on this one** (Pick a few, a draft, Squares: the start sheet as today); 4 on this game (the couch's longer
games); 5 going in. A question game is drawn only in its own row, never again in the list.

**Live:** each question's row locked: everyone's answers, and how it's going where the read has it (the total so far against its line;
the part's score once it's over; the stat's leader now). Held: the faces, no progress.

**Final:** each row's result: the answer that was right lit, its faces ticked, "+1" or "0" for you; "No one" where nobody was. Held:
the faces, no result.

**In none of them:** answering one joins it, named in its row ("Joins the couch's pick · +1 if right" said once in the section head);
nobody else answered: no faces, nothing said. **Solo:** no section (the couch's games need a couch: "Pick with friends" as today).
**No line, no leaders** (another sport, or the read missing them): that question isn't offered; the section draws what it has.

## 6. Flows

- **Answer a question:** tap Yes: the plate lifts, your face rolls in, "+1 if right" stays; toast "Picked Yes · Undo". Tap No: moves.
  Tap Yes again (or Take back on the row): out. Undo: back as it was.
- **Open the fold:** "More ways to play" opens in place (no sheet), remembered for the visit; closed by default.
- **A question nobody started:** the first answer starts it, quietly; the rows show the faces as people answer; no push, no feed row.

## 7. Dark-pattern check (new risks)

| Risk | Guard |
|---|---|
| Betting's frame | "More than 44 points in all?", never over/under, line, prop, odds or spread; points, never money |
| Joined without asking | The row's words say its answer joins the couch's pick; Undo removes you whole |
| Herding by shown picks | Accepted by the user ("Don't hide picks until kickoff"); numbers stay sealed (the closest-number cut) |
| A due per question | None: no game you didn't answer asks anything of you |
| Clutter on the couch | Quiet: no push, no feed row (couch-shielded-from-sports); the Games tab groups them under the matchup |

## 8. Open for the user

1. Brackets and closest-number questions keep their picks sealed until the lock (reasons above): agree?
2. Production's existing Pick'em and Pick a few games: switch them to shown-as-made at the release (a data change), or leave them?

Rests on: matchup-spec.md; src/lib/sports/make-game.ts (makeSpec, partChoices); src/lib/server/sports/calls.ts (pickCall);
src/lib/server/answers.ts (`shown`); src/lib/game/game-spec/schema.js (the shown rule); docs/UI-REVIEW-MAP.md.
