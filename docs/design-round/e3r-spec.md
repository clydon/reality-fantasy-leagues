# Round e3r: a lineup game through a season (page spec)

BACKLOG 449: E3's review of the Fantasy league (draft 5, start 3, waivers) played through Survivor 50 at four marks (the first move,
mid-season, the finale's eve, the end), six ways (the couch, solo, with a computer player × own pace, strict). Evidence:
.ui-atlas/review/e3/review.md (five verdict files), the shots in .ui-atlas/e2e/play-confirmed/. Two verdicts per screen: works for a
person, and feels finished (intuitive, exciting, production-grade controls). Phone first, 390.

The situations every page below answers: **before any result** (lineups preset from the draft, nothing aired), **mid-season**
(someone owes replacements), **the finale's eve**, **the end** (after the finale, for the seat that has watched it); **a seat behind**
(own pace: the Fan two behind; strict: the same seat, whose next lineup locks at airtime anyway); **solo** (a couch of one); **with a
computer player** (Ada). Archetypes: Joanna forgets, Andrew drives by, Conor tinkers.

## 1. Tonight: the strip and its sheet

**Job:** say the one move this game wants from you next, from your own mark, and open it in one tap.

**The next move, one rule for every surface** (the strip, the sheet, the game page's lineup card, the hub's plate): the move is the
earliest episode whose lineup is still open **for this seat**:
- own pace: the episode after your mark (open until you start watching it);
- strict: the next episode not yet aired (open until airtime), whatever your mark;
- a move is **locked** only while that episode is the one you're in the middle of (own pace: started, not finished; strict: aired,
  not yet watched by you). Once you've watched it, the strip moves on to the next episode.

**Content, by situation, in rank order:**

| Situation | The strip says | A tap opens |
|---|---|---|
| a lineup open, full | `Ep 8 · Emily, Chrissy, Ozzy start` (the starters named, a check) | the lineup sheet straight away |
| a lineup open, short (a spot empty, someone on the bench can fill it) | `Ep 8 · 2 of 3 starting` (amber: still to do) | the lineup sheet |
| replacements owed | `Ep 8 · Replace Mike, Kamilla, Dee` (all of them) | Waivers |
| both | `Ep 8 · 2 of 3 · Replace 3` | the sheet of both moves (the only time the list shows) |
| the team can't field anyone | `Ep 8 · No one left to start · Replace 3` (amber), never "All set" | Waivers |
| the episode you're in the middle of | `Locked for Ep 7 · Emily, Chrissy, Ozzy` | the locked lineup: who started, in one compact sheet |
| a strict seat behind | its next open lineup (Ep 8, airtime's lock), not the locked week it's watching | the lineup sheet, set without spoilers (E3's AheadRow) |
| after you've watched the finale | no strip | — |

The list of moves ("Before Ep 8 · 2 to do") appears only when two moves are due; one move opens its own editor (the list was one tap
more than the lineup).

**The sheet:**
- the header states the lock once, in the one form (§8): `Episode 8 · until you start watching` (own pace) or `Episode 8 · until Wed
  2:50 AM` (strict); the footer never names a second trigger;
- a running count on the Save bar (`2 of 3 starting · Save`); a short lineup says so in the bar;
- "Replace them in Waivers" is a button inside the hint (`Go to Waivers`);
- who went home sits in a folded "Went home" group with no selection circle;
- presets: one lit at a time, lit = the one your lineup matches, marked with a check; none lit after you edit by hand;
- a locked, nothing-to-do sheet is a compact summary of who started (never "nobody started" when someone did);
- toasts sit above the Save bar, never on it; a sheet's toast closes with it;
- Back out of the sheet keeps the change and says so ("Saved"): **keep** (BACKLOG 281's design; closing a sheet that already
  answers each tap shouldn't throw work away). The moves reviewer's flag came from a lineup carrying someone who'd gone home: no
  change.

**Left out:** the strip never states a lock in the past tense for a move still open; no "All set" over an empty lineup.

## 2. Tonight: the season's end, and the rows around the strip

**Job at the end:** tell you the season is over and how it finished, before anything else.

**After you've watched the finale** (own pace and strict alike; strict had nothing):
1. **The finished card, first under the ruler:** `Drive-by won · by 3` (or `You won · by 3 over Fan`), then your place (`You finished
   2nd of 4`), the game's own name as its label (`Fantasy league`), `See the final` (opens the Final tab). Where others haven't got
   there yet: `Fan has watched through Ep 11 · the result stays hidden from them until they finish` (the ruler's words: "through").
2. Retired: the on-air line, Watch along, the strip, the bingo promise, "Make a game on Ep 13".
3. Last episode's recap stays below.

**Around the strip at any mark:**
- the watch button: `Watch along · Wed 2:50 AM` in a type step that fits 390 (today "WATCH ALONG TOMORROW 4:04" overruns its edge);
- the coming bingo card: a dated one-line row, `Bingo card · comes Tue, Dec 15`, no grid of empty dashed squares (the card's real
  squares are its picture once it exists);
- strict, during the airing: `Ep 12 is on now`, not "1 behind";
- the ruler: each mark in that player's game colour (the standings' colour), four marks side by side at one tick before stacking,
  ending at the season's last episode, a quiet line for a computer player (`Ada plays as it airs`); your own mark shows your name's
  initial, not the username's;
- solo: "Make a game on Ep 7" without "with the couch".

## 3. The game page: My team, and the header

**Job:** your lineup for the next episode, why your score is what it is, and anything owed.

**Header status line** (one line, a second only when needed):

| Situation | Says |
|---|---|
| before any result | `Scoring starts with Ep 1 · Wed 2:50 AM` and who's in (`4 playing`) |
| with a computer player | `5 playing · 4 people and Ada, a computer player` (counts Ada; no mid-phrase break) |
| mid-season, couch | `4th of 4 · 52 pts · 12 to catch Forgetter` (a name never broken at its hyphen) |
| solo | `52 pts · 78% of your best lineup` (the yardstick, below), never "1st of 1" |
| a seat behind, own pace, at Ep 0 | `Ep 1 is out · Watch it to see how your team did`, never "holds at Ep 0" |
| the end | `Final · Drive-by won · you 2nd of 4` (kept) |

The solo header's description says what's played for: `Just you · 3 of your 5 start each episode`, not a survival game's "5 picks,
and how far they go".

**The yardstick (solo, and the sweat's number everywhere):** your best possible lineup each episode is your three top scorers of the
five you held; `of your best` is the points your starters scored over those points, for the season. It needs no other player, it
moves every week, and it answers "did I set it well?", which is the solo player's whole game. On a couch it sits on the person sheet,
not the header (the header's job there is the race).

**The lineup card** (kept as the model: faces, season points, last episode's points, form bars, Swap/Start):
- before a castaway's first scored episode, the row's second line is `Plays Ep 1`, never "0 pts · 0 Ep 0";
- under `STARTING · 3 OF 3`: `Your 3 starters score Ep 1. The bench scores nothing.` (until the first result);
- once saved, beside the lock: `Set ✓` (the card looked the same before and after a save);
- **Edit lineup** stays, renamed for what only it does: `Presets and stats` (Best lately, Same as Ep N, the stat view);
- an open spot with someone on the bench offers that person (`Start Joe`); with no one able to start: one line, `No one left to
  start · Replace 3 in Waivers`, never three identical empty rows.

**The replacement card:**
- `3 owed · Mike, Kamilla, Dee` (all departures that earn one, faces stacked), one `Replace` (Waivers lists each);
- the claim run in the one form with what it means in episodes: `Claims run Mon 2:00 PM · in for Ep 8`; strict when it can't make
  the next lock: `Claims run after Ep 8 locks · in for Ep 9`;
- the same count as the sheet's.

**Left out:** pace named on the page (the lock line already says it: "until you start watching" against "until Wed 2:50 AM").

## 4. The game page: Standings

**Job:** where everyone stands, and what's still possible.

| Situation | Says |
|---|---|
| before any result | No ranks. One list: each player and `Set ✓` / `Not set`, headed `Scoring starts with Ep 1 · Wed 2:50 AM`. The grid arrives with the first scored episode. |
| mid-season | kept: the ranked list, the gap line, the bars, the grid |
| the end | `Finished 2nd · 3 behind Drive-by` / `Won by 3 over Fan`; the grid's "The next ones stay hidden" footnote goes |
| solo | no rank or bar of one: the season total, the yardstick (`78% of your best`), points per episode as bars against your best lineup's |

The grid: names whole (a first name fits; the name column takes the free width before any cell does); `SET` a solid chip, a lineup
that can't score `EMPTY` (and keeps its Nudge); held columns (a seat behind) shown as `not watched` rather than skipped.

## 5. The game page: Final

**Job:** who won, how, and your season's story.

1. **The champion:** the winner's plate large, the first time you open it after the finale a short entrance (the plate rises, the
   podium steps fill); then the podium as now (faces or two letters where initials collide: Fan, Forgetter).
2. **How they won**, one line under the podium for every seat: `Won by 3 · led since Ep 9 · Joe carried 44.5`; with a computer
   player, `Ada, the computer, won by 11.5`.
3. **Your season:** a line for every seat, including a winner who led (`Led from Ep 9 to the end`), then the place chart.
4. **Solo:** no podium, no place chart: the season total big, `78% of your best lineup`, weekly points bars (yours against your
   best), your best night and your best castaway.

## 6. The reveal

**Job:** the episode's story for you, ending on where it leaves you and what's next.

- **Open slide:** the finale is called the finale (`The finale · Survivor`).
- **Out slide:** fits 390 × 844 whole; the show's winner first, as the hero card (`Won · Sole Survivor`), the finalists and the out
  below; a castaway on your team is tagged `On your team`.
- **Lineup slide:** titled with the game's own name (`Fantasy league`); the episode's total as the headline at the top (`+27 · Ep
  13`), the rows under it filling the space; each row leads with its biggest event (voted out before a challenge placing), its reason
  wrapping to two lines; a starter gone and replaced by a backup: `In for Charlie, gone Ep 5` whole.
- **End line:** the place and its change: `Up to 2nd · 3 behind Drive-by`; at the finale `Drive-by won · you finished 2nd`.
- **Beside Done, the due move:** `Replace Cirie` or `Set Ep 13`, when one is due.

Strict's recap (no reveal after the airing today): **new screen, deferred**. It needs a rule for when a strict seat has "watched"
(no Reveal button there); the finished card (§2) covers the end now. Listed for the user.

## 7. The draft: wall and reveal; Waivers

**The draft reveal** (`THE TEAMS`): the faces arrive one by one (a moment), then the next step as the primary yellow button: `Set
your Ep 1 lineup · Wed 2:50 AM`, the show second. Solo: `Your team is set` (no "change it until everyone is in", no "shared"). The
draft sheet opens opaque, never see-through over the game page.

**Waivers:** the to-do cards (`Replace Emily`) on the grey lift, not white plates; `Your pick` sits where it doesn't cut a name; a claim
says when it lands in episodes (`plays from Ep 13`, `lands after the finale: no more episodes`); strict says `in for Ep N` or `misses
Ep N: arrives after it locks`.

## 8. Words (every surface)

- **One lock time, one form.** Within the next six days: weekday and time (`Wed 2:50 AM`); further: date and time (`Mon, Dec 14,
  2:00 PM`). No "Tomorrow" beside "Wed" for the same instant. Own pace says `until you start watching` everywhere, including the
  hub's plate ("until it airs" today).
- **The game by its own name:** "Weekly Lineup" was the base kind's name; the castaway sheet, the Waivers header, Tonight's row and
  the reveal use the game's title (`Fantasy league`).
- **People by first name, and their initial from it:** your own tile shows `T` for Tinkerer, never the username's `Z` (the draft wall,
  Tonight's ruler, the standings grid).
- **Computer players:** `Ada is a computer player`, not "Ada plays for the computer".

## The drill tree, with verdicts

| Level | Verdict | Why |
|---|---|---|
| Tonight's strip | restructure | names the wrong move; one rule (§1) |
| the move sheet | repaint + new rows | count on Save, Waivers button, folded went-home, compact locked summary |
| Tonight at the end | restructure | the finished card leads; the week's controls retire |
| the game page header | repaint | words per situation |
| the lineup card | keep, with repaints | the reviewers' model; pre-result rows, set state, one-line empty |
| the replacement card | repaint | every owed, in episodes |
| standings before results | restructure | no ranks before points |
| standings, solo | new display | the yardstick, weekly bars against your best |
| Final | new display | the champion moment, how they won; solo's own |
| the reveal's out slide | restructure | the winner first, fits the screen |
| the reveal's lineup slide | restructure | headline at the top, reasons whole |
| the reveal's end | repaint + action | place change, the due move |
| strict's recap | new screen, deferred | needs a "watched" rule for strict |
| the draft reveal | repaint + motion | a moment and the next step |
| Waivers | repaint | grey lift, episodes |
| the castaway sheet | keep | only its game name changes |

## Open questions

- Strict's end-of-episode recap: should a strict seat get the reveal once results land (a new rule for when strict has "watched"),
  or is the finished card enough?
- The yardstick's name: `78% of your best lineup` or `33 of a possible 41`?
