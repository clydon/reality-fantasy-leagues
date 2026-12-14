# Check the results: one tap to see what's missed and what's wrong, one tap to put it right

Step 1 of a design round (Intent, `journey`), 2026-12-14, in the family of [diy-results-journey.md](diy-results-journey.md) and
under [PLAN-diy.md](../PLAN-diy.md) decisions 11 (a person can set a value by hand), 13 (a show's own sources) and 14 (several
sources, each a voice). The user: "there needs to be an easier way to correct the results. an elegant UIUX solution that doesnt
involve pasting anything. Itll graphically show us cast faces and the moments. clearly tell us what is missed, what was incorrect,
etc. then a toggle of whether or not we send 'results changed' updates ... the 'pasting' is something we want to eventually
eliminate from the app ... the one click solution everywhere (and things that arent included in that can be elegantly manually
added)." Step 2 is [results-check-first-view.md](results-check-first-view.md). No walk was played for this round: the "before" is
the rehearsal on a copy of production, below.

## The people and their moments

- **Conor on the desk (tinkers; the site admin).** Thursday, on his phone, Survivor 51 Episode 12 aired last night and he watched
  it. Someone on the couch said Eric's points look off. He wants to know what's wrong and fix all of it, once, without eight
  notices going out.
- **The same admin, not watched yet.** The desk's Hide names is on by itself. He must be able to fix what the sources agree on and
  learn nothing about the episode.
- **Later, Joanna on a couch (forgets; a plain player).** Her results card says `Episode 12 is scored`. She taps `Something wrong?`.
  The same sheet opens for her couch only.
- **Later, nobody.** An hourly job runs the same check and applies what the sources agree on. The sheet is where a person sees
  what it did and takes it back.

Situations that change it: watched or not; the sources have the episode, don't yet, or can't be reached; they agree, one speaks
alone, or they disagree; nothing to fix; six people or eighteen; eight fixes or twenty-five; a show with no sources of its own;
final results out or not; a correction applied a minute ago or last week; the results changed while the sheet was open; the phone
put away half-way; no connection.

## Today, by rehearsal on a copy of production (Survivor 51 Episode 12)

| Today | Answered by |
|---|---|
| Get a JSON answer from somewhere, tap Paste an answer, paste about 5,000 characters | **Check the results**: the app reads the show's own sources itself. Nothing is copied or pasted |
| A text-only preview: "15 results · 8 agree with what's in · 8 results Disputed" | Faces and moments, each difference marked **Missed** or **Wrong** |
| Confirm, and nothing scores | One button applies everything chosen, in every game on the season |
| Open each of 8 disputed results and decide it, one at a time | All 8 are ticked already. Untick the ones you don't want |
| Each decision re-scores every game and sends every player a notice: 8 in a row | One correction, one History line a game, **one** notice a player |
| No way to not send the notice | **Tell players**, a switch, on by default |
| No way to add a result no answer reported | Tap a person, switch the moment on |

## Familiar apps first

- **ESPN and Yahoo stat corrections.** A page for the week, a row for each player: the stat, what it was, what it is now, and the
  fantasy points it moved. The league doesn't vote on them; they arrive for everyone at once and the manager can see the list.
  *Taken:* by person, one row a moment, what's in against what should be, applied to every game in one go, one notice and not one
  for each stat. Points on a row where they're known.
- **Sleeper.** Corrections are applied for the league and the league is told once. *Taken:* one notice, and later the hourly job.
- **A review-changes screen** (a code review's file list, Google Contacts' "Merge and fix", a phone's duplicate photos): the
  suggestions arrive already selected, each can be dismissed, one confirm sits at the foot, and Undo follows. A diff says added
  and removed with a plus and a minus as well as a colour. *Taken:* preselected rows, one button, the plus and the strike.
- **Gmail's Undo Send, and our own Start a game** ("started · 3 hear in 10 seconds", Undo for those 10 seconds). *Taken:* the
  notice waits for the Undo, so an Undo is silent.
- **A scorekeeping app** (GameChanger): tap the player, then the play. *Taken:* by hand is person first, then the moment.
- **Splitwise** (from the last round): a change is somebody's by name and they can take it back. *Taken:* the row on the Episode
  page says who corrected it, with Undo.

Navigation is the app's own: a row on the desk's Episode page, the bottom sheet, the sheet's back arrow for a level inside it, the
desk's toast with Undo. Nothing new there.

## The structural verdict

**A tall sheet, opened from one new row at the top of the Episode page's Results section. Not a full page, and not the Episode
page restructured.**

- **Why a sheet.** It has to open from three places: the desk's Episode page now, a couch's results card later, and a History line
  the hourly job wrote. A sheet opens over any of them and returns to exactly where the person was. It's also the family's shape:
  Get the results is a sheet with a foot that keeps its one button in sight, and Start a game is one sheet with levels that open
  in place behind a back arrow.
- **Why not a page.** A page needs a route for each host (the desk, a couch, a season) and its Back leaves the Episode page's
  scroll behind. Nothing here is linked to or shared, so it gains nothing from an address.
- **Why not the Episode page itself.** The Episode page is the record: what's in, which answers said so, the History. The check is
  something done *to* the record. Folding the differences into the page would put ticks and a commit button on a page whose rows
  open sheets of their own, and it couldn't be reused on a couch.
- **Tall from the first frame.** It opens at its full height while checking and never changes height after, whether it lands on
  eight differences, none, or an error.

The drill tree, each level with its verdict:

| Level | The question brought to it | Today | Verdict |
|---|---|---|---|
| The desk's Episode page | What's in for this episode, and is it right? | Sections: Results, Answers, Trivia, Bingo, History | **Keep**, with one new first row in Results (the check row). It's the record, and it reads fine as one. Paste an answer stays under Answers for now, a step down |
| The check sheet | What's missed, what's wrong, fix it | Doesn't exist | **New screen** (a tall sheet) |
| A person in the check | What does the app hold for Eric, what do the sources say, and let me change one | A result's own sheet, one at a time | **New level** inside the sheet |
| Who? (everyone in the episode) | Somebody the check didn't list | The by-hand picker's faces | **Keep** today's faces, two a row, the name under each |
| One disputed result (`FactSheet`, Decide) | The sources split: which is it? | A sheet for each | **Keep**, for what the sources leave split. It stops being how an episode is corrected |
| The toast | Did it go through, and can I take it back? | A white plate, Undo on the end | **Keep**, with the notice held until it's gone |
| The notice | What changed for me? | `Ep 12 results changed` | **Keep**: one a correction |

## The sheet's one job

**Show where this episode's results in the games differ from the show's own sources, and put them right in one tap.** Everything
else (by hand, who said what, what moves) is one level down.

## The check row on the Episode page

The first thing in the Results section, above Hide names. One height in every state: a title, one muted line, one row of actions.
It is how the sheet is opened, and where the last correction and its Undo live.

| State | Title | Under it | Actions | A mis-tap costs, and its undo |
|---|---|---|---|---|
| Not checked | `Check the results` | `Against Wikipedia, the Survivor Wiki and survivoR.` | **Check the results** | Opens the sheet. A check only reads: X or Back closes it and nothing changed |
| Checked, differences waiting (the sheet was closed) | `7 missed, 1 wrong` | `Checked 2 minutes ago. Nothing changed yet.` | **See them** | As above. The sheet opens as it was left, ticks and hand changes kept |
| Checked, matches | `Matches the sources` | `Checked just now.` | `Check again` | A fresh read. Nothing changes |
| Corrected | `Episode 12 corrected` | `Just now, by you.` (`At 9:00 AM, by the hourly check.`) | `Undo` · `Check again` | Undo puts every game back as it was. Inside the toast's 10 seconds it's silent. After that it asks first (below) |
| The sources don't have it yet | `Check the results` | `The sources didn't have Episode 12 an hour ago.` | **Check again** | Nothing |
| No sources of its own | `Change a result` | `Survivor 51 has no sources of its own to check against.` | **Change a result** | Opens the sheet on Who?. Nothing changes until its button |
| Hasn't aired | (no row: the page's `Hasn't aired` card stands) | | | |

## States of the sheet

| State | What it shows, top to bottom | The foot | A mis-tap costs, and its undo |
|---|---|---|---|
| **Checking** (a few seconds; the screen stays on) | `Checking Episode 12` · the sources line, each name lighting as it answers | At its full height, the button's plate in place, dimmed and wordless | X or Back closes it. Nothing was changed, and opening it again within a few minutes shows the result without reading again |
| **Differences found** | The tally (`7 missed, 1 wrong`) · the sources line · `Missed goes in. Wrong comes out.` · the people with a difference, each with their marked moments, all ticked · `Left alone` (one source only, sources disagree, set by hand), unticked · `Everything else matches, or the sources don't say.` · `Change something yourself` | `Tell players` and its line · **Correct Episode 12** | A row: the same tap ticks it again. Tell players: the same tap. The button: the toast's Undo for 10 seconds, nobody told yet; then Undo on the check row |
| **Only "left alone"** (nothing two sources agree on) | `Nothing the sources agree on` · the sources line · `Left alone`, unticked · `Change something yourself` | `Nothing chosen.` · the button, dimmed | Ticking one is a tap and its untick. Nothing is applied by itself |
| **Nothing to fix** | `Nothing to fix` · `Episode 12 matches Wikipedia, the Survivor Wiki and survivoR.` · `Change something yourself` (quiet) | **Done**, not yellow. No Tell players: there's nothing to tell | None: nothing can be changed by one tap here |
| **Not there yet** | `Not there yet` · `The sources don't have Episode 12. They usually do a few hours after it airs.` · the sources, each `not yet` · `Change something yourself` | **Check again** | Nothing |
| **Some have it** | Differences found, from the ones that do. The sources line says which doesn't: `survivoR doesn't have it yet` | As Differences found | As Differences found |
| **Couldn't reach them** | `Couldn't check` · `The sources didn't answer. Nothing was changed.` | **Try again** | Nothing |
| **No sources of its own** | `Change a result` · `Survivor 51 has no sources of its own, so there's nothing to check against.` · Who? (everyone in the episode, faces with names) | The button, dimmed until something is changed by hand; then as Differences found | As by hand, below |
| **Names hidden** (the page's Hide names is on) | The tally · the sources line · `Missed goes in. Wrong comes out.` · one row a kind with its count, no face and no moment: `Missed`, `Wrong`, `Left alone` · `Show names` | As Differences found: it applies every agreed difference | The button: as above. `Show names` can't be undone in your head: see the open questions |
| **A person** (a level inside the sheet) | Back arrow · the face and name · that person's moments in play, a switch or a stepper each · `Add a moment` | **Done**, bone | A switch: the same tap. The stepper: the other arrow. Back or Done keeps it; nothing is applied until the sheet's button |
| **Who?** (a level) | Back arrow · everyone in the episode, two a row, the name under each face · `The episode itself` for a moment that's nobody's | None | A wrong face: Back |
| **Correcting** (the button was tapped) | The same list, still | The button reads `Correcting…` and takes no second tap | A second tap does nothing |
| **It didn't go through** | The same list, ticks kept | `Couldn't correct it. Nothing changed.` · **Try again** | Nothing changed |
| **The results moved while it was open** | The list, read again, ticks kept where they still apply | `The results changed while this was open. This is how they stand now.` · the button | Nothing changed. He reads it and taps again |

**Applied** isn't a state of the sheet: the sheet closes, the toast drops on the Episode page, and the check row says
`Episode 12 corrected`.

## The page spec

### Differences found: the content, in rank order

1. **The tally**, in the sheet's title: `7 missed, 1 wrong`. Under it `Episode 12 · Survivor 51`. This is the answer to the tap.
2. **The button**, in the foot: **Correct Episode 12**.
3. **The people with a difference**, each once, face with name (`NamePlate`): anyone with a Wrong first, then the cast's usual
   order (set when the check lands, never re-sorted while the sheet is open). Under each, their marked moments, **Wrong before
   Missed**. If the sources name a different person as who went home, that pair goes first under a small `Who went home`
   label, whoever it is.
4. **One marked moment**, in this order of importance: the mark (`Missed` or `Wrong`); the moment in the rulebook's words
   (`Chosen for reward`); its count where it has one (`2 votes`); how many sources, **only when it isn't all of them**
   (`2 of 3 sources`). The whole row is its tick. Its points aren't on the row: they're on the person's level, where known.
5. **Tell players**, in the foot above the button, with one line that says what the switch will do as it stands.
6. **The sources line**, under the title: the names, lit once each has answered, or which one hasn't got the episode.
7. **What the marks do**, once, small, as the list's caption: `Missed goes in. Wrong comes out.`
8. **Left alone**: a small label, then a row each, unticked, each saying why: `1 source only` · `Sources disagree: 2 say it
   happened, 1 says it didn't` · `Set by hand by Conor`. A tick includes it.
9. **`Everything else matches, or the sources don't say.`** One line. No list of what's fine.
10. **`Change something yourself`**, the last row: the door to Who?.

The real case, as the list reads:

| Person | Rows |
|---|---|
| Eric Macksoud | Wrong · Chosen for reward / Missed · Survived votes · 2 votes / Missed · Voted with the majority |
| Mike Pinsky | Missed · Chosen for reward / Missed · Voted with the majority |
| Jelly Loblack | Missed · Voted with the majority |
| Sharonda Cox | Missed · Voted with the majority |
| Devin Way | Missed · Voted against the majority |

Thien An Nguyen has nothing marked, so she isn't in the list; she's in Who?.

### The other situations

- **Nothing to fix.** The title, one line naming the sources, **Done**. It says so and stops. The by-hand door is there, quiet.
- **Eighteen people at a premiere.** Only people with a difference are listed. The rest are behind `Change something yourself`.
  The list is never a roster.
- **Twenty and more fixes.** The same list, longer. Nothing has to be read to finish: everything agreed is ticked, and the tally
  and the button don't scroll. The foot's line says `23 of 25 chosen` only once something is unticked.
- **One source only.** Under `Left alone`, unticked: `Missed · Jelly Loblack · Found an advantage · 1 source only`. One tap takes
  it. A lone voice is reported, never applied by itself (decision 14).
- **Sources disagree.** Under `Left alone`, unticked, with the split in words. Ticking it is the person deciding. Unticked, the
  result stays as it is in the games, and the desk's Disputed handles it as today.
- **No sources of its own.** The sheet opens on Who?: the by-hand way is the whole sheet.
- **Names hidden.** Counts only, by kind. The agreed differences can be applied blind. Nothing by hand: `Show names to change one
  yourself.`
- **Final results aren't out yet.** Tell players has no switch: `Final results aren't out yet. Players just see the right ones.`
- **Nobody has seen the episode.** The same place: `Nobody has seen Episode 12 yet, so there's nobody to tell.`

### Each drill-down and its return

| From | Opens | What's on it | Return |
|---|---|---|---|
| A person's face and name, anywhere on the sheet | **That person** | Their moments *in play*: whatever is in the games, whatever a source reports, whatever was changed by hand. Each row: the moment, its points where known, what the sources say under it by name (`Wikipedia and survivoR say yes. The Survivor Wiki doesn't say.`), the mark if it differs, and its control set to **how it will be after Correct**: a switch, or a stepper where the moment has a count (0 is off). Then `Add a moment` | Back arrow or the phone's Back: one level up, the list where it was scrolled. **Done**: straight to the list, that person's rows showing the change |
| `Add a moment`, on a person | The rest of the rulebook's moments for them, **opening in place** under the row, grouped under the rulebook's own headings | A tap switches one on. It stays where it is in the list (it doesn't jump up) and reads `Added by you` | The same row closes it |
| `Change something yourself` | **Who?** | Everyone in the episode, and `The episode itself` | Back: the list. A face: that person |
| `Show names` (names hidden) | The same sheet with faces and moments | | `Hide names` puts the counts back; what was seen was seen |
| Later, if the user wants it: `See what moves` | Each game that moves and each player's points in it | `Weekly Lineup: Joanna +3 · Conor +5 · Andrew no change. Order unchanged.` | Back arrow |

Two levels at most: the list, then a person (or Who?, then a person). No sheet over a sheet.

### How a moment is added by hand

Tap the person (their face on the list, or `Change something yourself` and then their face). Their moments in play are there,
each with a switch. If the moment is one of them, switch it. If it isn't, tap `Add a moment`: the rest of the rulebook's list opens
under it; tap the one. A moment with a count has a stepper instead of a switch. **Done.** Back on the list that person now has a
row marked `Added by you` (or `Taken out by you`), ticked like the rest, and the one button applies it with everything else. So the
twenty moments are only ever seen for one person, and only after asking for them.

### What's left out, and why

- **Everything that's fine.** Listing eleven results that agree buries the eight that don't. One line says the rest matches.
- **A switch for every moment for every person.** Six people by twenty moments is a wall. The rulebook's list shows for one person,
  on request.
- **A "by moment" view.** One way to read the list. Two lenses would be a menu of ways to look before anything is fixed.
- **Links out to the sources.** They leave the app and they spoil. The source's name is enough; who said what is on the person level.
- **Pasting.** Nothing in the sheet takes a paste. The desk's Paste an answer stays where it is under Answers until every show has
  a source or a bot, then goes.
- **Deciding each difference one at a time.** That's today's eight sheets. A split the sources leave is still the desk's Disputed.
- **A second confirm.** The sheet *is* the review. The toast's Undo is the safety, and nobody hears until it's gone.
- **A count on the button.** It names what it does. The count is in the title; the foot says a count only when it differs
  (`7 of 8 chosen`).

## Paths a person takes

1. **The main path (Conor, watched).** On the Episode page the Results section's first row says `Check the results · Against
   Wikipedia, the Survivor Wiki and survivoR.` He taps it. The sheet rises to its full height at once: `Checking Episode 12`, and
   the three names light one after another. About three seconds. The title turns into `7 missed, 1 wrong` and the list fades in
   under it: Eric first with three rows, the Wrong one on top, then Mike with two, every row ticked. The foot hasn't moved: the
   dimmed plate at its bottom is now the yellow **Correct Episode 12**, and Tell players is on above it. He glances at Eric's rows, they're what he remembers, and taps the button. It
   says `Correcting…`, the sheet drops, and a toast lands: `Episode 12 corrected · players hear in 10 seconds · Undo`. The row he
   started from now says `Episode 12 corrected · Just now, by you.` Two taps. Nothing copied, nothing pasted, nothing decided
   one at a time, and each player gets one notice.
2. **A mis-tap on the row.** He meant to tap Hide names. The sheet opens and starts checking. X. Nothing was changed; a check only
   reads.
3. **A mis-tap on a row of the list.** His thumb catches `Missed · Voted with the majority` under Jelly. Its tick empties and the
   row dims; it stays exactly where it is, and nothing else moves. The foot now says `7 of 8 chosen`, so he sees it before the
   button. The same tap ticks it again and the line goes.
4. **A mis-tap on the button.** The toast says players hear in 10 seconds. He taps `Undo`: `Undone · Episode 12 is as it was`.
   Every game is back, no History line stands, nobody was told.
5. **A mis-tap on Tell players.** The switch goes off and the line under it changes at once to `Nobody is told. Each game's History
   still shows it.` The same tap turns it back.
6. **A change of mind about one.** He isn't sure about Devin. He unticks Devin's row and corrects the rest. Next time the check is
   opened, Devin's is still there as Missed.
7. **By hand, a moment no source has.** He knows Jelly found an advantage and nothing lists it. He taps Jelly's face. Her level:
   `Won reward` on, `Zero votes` on, `Voted with the majority` on and marked Missed. It isn't there, so he taps `Add a moment`; the
   list opens under it and he taps `Found an advantage`. It reads `Added by you`. **Done.** On the list Jelly has a second row,
   ticked. The button applies it with the rest.
8. **By hand, a count.** Thien An isn't on the list. `Change something yourself`, her face, `Votes received`, the stepper to 4,
   **Done**.
9. **By hand against the sources.** He switches off something all three sources report. Nothing argues: the row says `Taken out by
   you`, and under it `The sources say it happened.` It's his call, it's named as his, and the hourly check leaves it alone after.
10. **Not watched.** Hide names is on by itself. The sheet shows `7 missed, 1 wrong`, the three sources by name, and three count
    rows with no faces. He taps **Correct Episode 12**. He fixed the episode and learned nothing about it.
11. **Nothing to fix.** The title lands on `Nothing to fix`, one line names the three sources, and the button says **Done**. No
    list, no switch.
12. **Too early.** Twenty minutes after the episode. `Not there yet · The sources don't have Episode 12. They usually do a few
    hours after it airs.` **Check again**, or he closes it and the row remembers.
13. **One source is slow or down.** The other two light up; after ten seconds `survivoR didn't answer. Checked against the other
    two.` The list comes from two voices. They agree, so no row says how many.
14. **No connection.** The sheet opens, and where the sources would light it says `No connection. Nothing was changed.` **Try
    again**. If the connection drops at the button: `Couldn't correct it. Nothing changed.`, the list and its ticks still there.
15. **A premiere, 18 people, 25 fixes.** The title says `22 missed, 3 wrong`. Seven people are listed, not eighteen. He scrolls a
    little, doesn't need to, and taps the button.
16. **A show with no sources.** The row says `Change a result`. The sheet opens on the faces. He taps one, switches a moment,
    **Done**, and the button lights.
17. **Too late for a silent Undo.** A minute after correcting he sees he was wrong. The toast is gone and players have been told.
    `Undo` on the check row asks first: `Take the correction back?` · `Players were told about it. They get one more notice.`
    (Tell players, on) · **Take it back**.
18. **The results moved under him.** While the sheet was open the bot filed an answer. The button doesn't apply stale ticks: the
    list is read again, `The results changed while this was open. This is how they stand now.`, and he taps again.
19. **Later.** Next week he opens Episode 12 and taps `Check again`. `Nothing to fix`, and under it `Corrected Dec 14 by you.` The
    sheet always shows the games as they are now, never a saved list.
20. **Back at each step.** Checking: Back closes; the check finishes behind and the row shows what it found. The list: Back closes,
    ticks and hand changes kept while he stays on the Episode page. A person: Back is the list (or Who?), the change kept. Who?:
    Back is the list. Correcting: Back does nothing for that second.
21. **Put away half-way.** He unticks two, the bus comes. If the page is still there when he's back, so is the sheet as he left it.
    If the app reloaded, nothing was applied and the row says `Check the results`. Nothing is ever half-corrected.
22. **A double tap on the button.** One correction, one History line, one notice.
23. **Later, Joanna on her couch.** `Something wrong?` on the results card opens the same sheet for her couch: `In every game on the
    couch`. If the sources found it, one tap fixes it and the card says `Corrected by Joanna, from the show's sources · Undo`. If
    it says `Nothing to fix` and she still thinks so, `Change something yourself` is decision 11's by hand (watched only) and
    today's flag is under it.
24. **Later, the hourly check.** Nobody taps anything. It applies only what would have been ticked: never a lone voice, a split, or
    anything a person set by hand. The check row says `Episode 12 corrected · At 9:00 AM, by the hourly check · Undo`.

## Copy, moment by moment

| Moment | Words |
|---|---|
| The entry button | `Check the results` |
| Its line | `Against Wikipedia, the Survivor Wiki and survivoR.` |
| Checking | `Checking Episode 12` |
| A slow source | `survivoR didn't answer. Checked against the other two.` |
| The tally (the title) | `7 missed, 1 wrong` · `7 missed` · `1 wrong` |
| Under the title | `Episode 12 · Survivor 51` |
| The marks | `Missed` · `Wrong` |
| What they do, once | `Missed goes in. Wrong comes out.` |
| A row's extras | `2 votes` · `2 of 3 sources` |
| Left alone | `Left alone` · `1 source only` · `Sources disagree: 2 say it happened, 1 says it didn't` · `Set by hand by Conor` |
| The rest | `Everything else matches, or the sources don't say.` |
| The by-hand door | `Change something yourself` |
| On a person | `Add a moment` · `Added by you` · `Taken out by you` · `The sources say it happened.` · `The sources don't say.` |
| Who said what | `Wikipedia and survivoR say yes. The Survivor Wiki doesn't say.` |
| A moment that's nobody's | `The episode itself` |
| The switch | `Tell players` |
| Its line, on | `Everyone who has seen Episode 12 gets one notice.` |
| Its line, off | `Nobody is told. Each game's History still shows it.` |
| Its line, before final results | `Final results aren't out yet. Players just see the right ones.` |
| Its line, nobody has seen it | `Nobody has seen Episode 12 yet, so there's nobody to tell.` |
| Something unticked | `7 of 8 chosen` |
| Nothing ticked | `Nothing chosen.` |
| The main button | `Correct Episode 12` · while it sends, `Correcting…` |
| The scope, under the title on a couch | `In every game on the couch` (the desk: `In every game on Survivor 51`) |
| The toast, telling | `Episode 12 corrected · players hear in 10 seconds` · `Undo` |
| The toast, not telling | `Episode 12 corrected · nobody is told` · `Undo` |
| Undo, done | `Undone · Episode 12 is as it was` |
| Undo after players were told | `Take the correction back?` · `Players were told about it. They get one more notice.` · `Take it back` |
| Nothing to fix | `Nothing to fix` · `Episode 12 matches Wikipedia, the Survivor Wiki and survivoR.` · `Done` |
| Not there yet | `Not there yet` · `The sources don't have Episode 12. They usually do a few hours after it airs.` · `Check again` |
| One hasn't got it | `survivoR doesn't have it yet` |
| Couldn't reach them | `Couldn't check` · `The sources didn't answer. Nothing was changed.` · `Try again` |
| No connection | `No connection. Nothing was changed.` · `Try again` |
| The apply failed | `Couldn't correct it. Nothing changed.` · `Try again` |
| The results moved | `The results changed while this was open. This is how they stand now.` |
| No sources of its own | `Change a result` · `Survivor 51 has no sources of its own, so there's nothing to check against.` |
| Names hidden | `Missed` · `Wrong` · `Left alone`, a count each · `Show names` · `Show names to change one yourself.` |
| The check row after | `Episode 12 corrected` · `Just now, by you.` · `At 9:00 AM, by the hourly check.` · `Undo` · `Check again` |
| The check row, matches | `Matches the sources` · `Checked just now.` |
| Each game's History | `Episode 12 corrected` |
| The notice (today's, one a player) | `Ep 12 results changed` · `8 results changed after final results. Your points: +3 in Weekly Lineup.` |
| Screen reader: the entry | `Check the results, button. Against Wikipedia, the Survivor Wiki and survivoR.` |
| Screen reader: when the check lands (said once) | `Checked. 7 missed, 1 wrong.` · `Checked. Nothing to fix.` · `The sources don't have Episode 12 yet.` |
| Screen reader: a row | `Missed. Mike Pinsky, Chosen for reward. Goes in. Tick box, ticked.` · `Wrong. Eric Macksoud, Chosen for reward. Comes out. Tick box, ticked.` |
| Screen reader: a person's header | `Mike Pinsky, 2 missed. Opens his results, button.` |
| Screen reader: the switch | `Tell players, switch, on. Everyone who has seen Episode 12 gets one notice.` |
| Screen reader: the toast | `Episode 12 corrected. Players hear in 10 seconds. Undo, button.` |

Counts appear in four places only: the tally (it's the answer), a row's own count (`2 votes`), a row or foot line that differs
from the whole (`2 of 3 sources`, `7 of 8 chosen`), and the toast's seconds.

## Interaction

- **The check row** holds one height in every state. Its action is a button 44 px tall at least; `Undo` and `Check again` are text
  buttons with 44 px targets, never side by side closer than 16 px.
- **The sheet** is the app's bottom sheet, tall: full height from the first frame, a title with one line under it, a scrolling
  middle, a foot that doesn't scroll. The button sits at the foot's bottom edge in every state, so it is always in the same place.
  The foot is its full height while checking, the button's plate already there, dimmed and wordless, so nothing shifts when the
  result lands and the thumb already knows where the button is. For a third of a second after it lights it takes no tap.
- **A marked row is the tick**: the whole row is one button (`role="checkbox"`, `aria-checked`), 52 px tall at least. Unticked it
  dims and keeps its place and its height. Rows never re-sort, fold or leave on a tap.
- **A person's header** is its own button (44 px), separate from the rows under it, so a tick is never a door and a door is never
  a tick.
- **On a person**, a row is a whole-row switch (`role="switch"`, 60 px) or carries a stepper (two 44 px buttons and the number
  between, the number said aloud on change). `Add a moment` opens downward, below everything already there, so nothing above the
  thumb moves.
- **Tell players** is a whole-row switch, 60 px, bone when on, never yellow. It starts on every time the sheet opens; the last
  choice isn't remembered, so a correction is never quiet by accident.
- **The button** is the sheet's one yellow, and only when something is chosen. Dimmed, it still says **Correct Episode 12**, with
  `Nothing chosen.` beside it. One tap: it reads `Correcting…` at once and takes no second tap. **Done**, **Check again** and
  **Try again** in the other states are not yellow.
- **Every tap answers at once.** A tick, a switch and the stepper change on the tap; nothing waits on the server until the button.
  The button answers on the tap and the sheet closes when the correction is in (it re-scores every game, so it isn't pretended).
- **The toast** is the desk's: a white plate, `Undo` on its end, 10 seconds. The notice is sent when it goes. Undo inside it sends
  nothing.
- **Back and close.** X, a swipe down and the phone's Back close the sheet from the list and keep its ticks and hand changes while
  the Episode page stays open. Inside a level they go up one level. Nothing is ever lost without having been applied, so nothing
  asks "are you sure" on the way out.
- **Focus.** Opening puts focus on the title. When the check lands the title is announced once (`aria-live="polite"`) and focus
  stays put. Returning from a person puts focus on that person's header. Closing returns it to the check row.
- **Motion.** The sheet's own rise. A source's name lighting, the title's words changing, the list arriving and a row dimming are
  opacity. A tick box filling is
  opacity and a small scale. Nothing animates height. Under reduced motion none of it plays: the state is simply there.
- **The screen stays on** while checking and while correcting (`keepAwake`).

## The component in its three places

| | The desk (built first) | A couch (later) | The hourly check (later) |
|---|---|---|---|
| Opens from | The check row on the Episode page | `Something wrong?` on the results card | Nothing opens. Its result shows on the check row and the card |
| Who | The site admin | Any member | Nobody |
| Applies to | Every game on the season | Every game on that couch | Every game on the season |
| What's applied | Everything ticked, and by hand | The same; by hand only if they've watched | Only what would be ticked by itself |
| Names hidden | The page's Hide names | They haven't watched: counts only, no `Show names` (the reveal is how names are seen) | Doesn't apply |
| Who it's by | `by you` on the row and in History | `Corrected by Joanna, from the show's sources` on the card, with her Undo | `by the hourly check`, with Undo for the admin |
| Tell players | The switch | The same switch; its line says `Everyone on the couch who has seen Episode 12` | One notice, as if the switch were on |

## What this needs from the server (beyond what the brief lists)

1. The notice is sent when the Undo window closes, not when the correction is written.
2. The check says what it read the games as (a version), and the apply refuses if they've moved since.
3. Whether final results are out, and whether anyone has seen the episode, for Tell players' line.
4. Who made the last correction and when, for the check row, and an Undo for it that can also tell players.
5. A result a person set by hand comes back marked so (`Set by hand by …`) and isn't offered again or touched by the hourly check.
6. Applying settles any Disputed result it covers, so the desk's queue empties with it.
7. Moments that are the episode's and nobody's, and a count as a value the apply can set.
8. If the user wants `See what moves`: each player's points for a given set of ticks.

## Calls made by the session (open to pushback)

- **A row is ticked by itself only when at least two sources say it and none says otherwise.** A lone voice and a split are shown
  under `Left alone`, unticked.
- **Tell players starts on every time.** The last choice isn't kept.
- **The notice waits 10 seconds,** as Start a game's does.
- **Paste an answer stays on the desk for now,** under Answers, below the new row.
- **On a couch, someone who hasn't watched may apply the agreed fixes blind,** as `Use them` already allows. By hand stays with
  people who watched (decision 6).
- **A hand change that goes against the sources isn't argued with.** It's named as the person's and left alone after.

## Open questions for the user

1. **A moment only one source reports:** shown unticked under `Left alone` (the session's call), or ticked like the rest because
   a missed moment is likelier than an invented one?
2. **Seeing the points before applying:** do you want `See what moves` (each game and each player's change, as ESPN and Yahoo show
   for a stat correction), or is the notice afterwards enough? It's one more thing for the server to price.
3. **When the sources name a different person as who went home:** fixed with the rest in the same tap (listed first, with Undo), or
   asked on its own?
4. **`Show names` when you haven't watched:** one tap, as the page's switch is today, or should it ask first, since a spoiler
   can't be undone?
5. **Taking a correction back after players were told:** should they get a second notice by default (the session's call), or should
   that Undo be quiet unless you turn Tell players on?
6. **The hourly check:** does it tell players by itself every time, or should a season have a setting for it, and where?
7. **The names:** `Check the results` to open it and `Correct Episode 12` to apply it. Or would you rather the button said `Fix
   Episode 12`?
