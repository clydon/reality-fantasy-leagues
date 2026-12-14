# Episode results, by anyone on the couch, with no bot and nobody in charge

A human walkthrough design session (docs/HUMAN-WALKTHROUGH-DESIGN.md), 2026-12-13, the first round of
[PLAN-diy.md](../PLAN-diy.md). The user: "anyone in the couch can import the results rather than just the couch owner or the
game owner because it relies too much on one person. If they abandon or are afk for an extended period the couch becomes dead ...
a super easy way for someone else to get the chatgpt results is key." Walk before: [WALKTHROUGH.md](../WALKTHROUGH.md) round 25
(`walkthrough.js --world=diy`). The phone tests this rests on are in the plan ("The phone test").

## The people and their moments

- **Joanna (forgets; a plain player).** Thursday morning. Episode 6 aired last night and she watched it. She opens the app to see
  how she did. Nothing is in. She has never opened ChatGPT and has no account.
- **Andrew (drives by).** Thursday lunch, hasn't watched yet. He opens the app from a notification, has ten seconds, and must not
  be spoiled.
- **Conor (tinkers; he usually runs the games).** Away for three weeks. Nothing may wait for him.
- **A stranger on another couch** that plays the same season, who got the results an hour ago.

Situations that change it: our bot up or away; another couch already has the results; someone on the couch is already getting
them; only who went home is in; ChatGPT refuses, finds nothing yet, or is wrong; two people disagree; nobody ever does anything;
the phone put away half-way; no connection; a seat that's episodes behind.

## What the walk found (round 25), and what answers it

| Found | Answered by |
|---|---|
| A player can do nothing until whoever runs a game acts, and no screen says so | **The results card on Tonight, for everyone on the couch**: what's in, who brought it, and one button to get what's missing |
| A Game admin has no tap to Results; it lives in Games you run | The card is where results are got. Games you run keeps only what's a runner's (rulings, a locked episode) |
| Fill it in sits 1,135 px down Tonight | The card is the aired episode's first thing, above the fold while anything is missing |
| The answer shows who went home in plain letters; "copy it without reading" | **The answer is codes or a link.** Nobody carrying it can read it |
| Copy all of it, from { to } | Who went home comes back by **one tap on a link in ChatGPT**. Full scores are **one short line** with its own copy button |
| Three wrong pastes, one message | A message for each: not the answer, an old answer, part of it, ChatGPT found nothing, ChatGPT didn't answer |
| Back after Open in ChatGPT starts the sheet over | The ask is the couch's, kept for 30 minutes: the sheet opens where it was |
| Any hand-made text is accepted and goes to every couch | **Yours at once, offered to other couches, automatic at two that agree** (the user's rule) |
| "Apply to 1 game" went into four | The words say what happens: "every game on the couch" |
| No Undo where she'd look; nothing says who filled it in | The card names who, and holds Undo and Something wrong? |
| A flag goes nowhere | A flag asks for **a second answer**, from anyone, there and then |
| "Waiting for results" when nothing is coming | The card never says results are coming unless something is getting them |

Left for their own rounds (PLAN-diy.md): write-ups, Describe, a new show's four trips, a new show's unplayed episodes.

**Familiar apps first.** No fantasy app lets a player enter results: the league's manager does, which is the single point of
failure this round removes. The nearest jobs elsewhere:
- **Splitwise:** anyone in the group adds an expense; it's theirs by name, everyone is told, anyone can see the history, and a
  mistake is undone by whoever made it. That's the card's "brought in by Joanna · Undo".
- **Waze:** one driver's report shows to others at once as a report; other drivers' agreement makes it stick. That's "offered,
  then automatic".
- **GameChanger (youth sports scoring):** whoever is at the game scores it, and someone else can take over mid-game. That's "anyone
  on the couch", and "Get them too".

## The rungs, in the order the app tries them

1. **Already known.** Two couches (or a couch and our bot) agree: it's in for everyone, nothing to do.
2. **Offered.** One other couch has it: `Use them` takes it for your couch.
3. **Our bot,** when it's up and the season is on its schedule: it brings them by itself. A bonus, never needed.
4. **Ask ChatGPT yourself.** Anyone on the couch, watched or not. Either way ChatGPT replies with one link and one tap brings
   the answer back: no copy, no paste (tried on a phone 2026-12-13, for who went home and for the full scores).
   - *Who went home:* the link is one of a list (a link for each person and pair still in).
   - *Full scores:* the link carries the whole answer in codes.
   - *The way round,* when a link won't open: press and hold it, Copy, come back, paste.
5. **By hand.** Anyone who watched taps who went home. The couch's Score it taps are the scores if nothing else arrives by final
   results time (noon the next day).

The app picks the question, the person doesn't: if who went home isn't in, it asks that (the link); once it is, it asks the full
scores (the line). One button either way: **Get the results**.

## States (the results card on Tonight, for the couch's newest aired episode)

Shown to everyone on the couch whose next episode is this one or who has watched it. A seat further behind sees nothing of it.
It holds its height: one title line, one line under it, one row of actions.

| State | Title | Under it | Actions | A mis-tap costs, and its undo |
|---|---|---|---|---|
| Nothing in | `Episode 6's results aren't in` | `Anyone on the couch can get them. About a minute.` | **Get the results** · `I watched it: tap who went home` | Opening the sheet costs nothing: X or Back closes it |
| Someone's getting them | `Joanna is getting Episode 6's results` | `Started a minute ago` | `Get them too` | Nothing. After 5 minutes with no answer it's Nothing in again |
| Offered | `Episode 6's results are in from another couch` | `Use them, or get your own.` | **Use them** · `Get our own` | Use them scores the couch's games: a toast `Using another couch's results · Undo`, and Undo stays on the card until final results |
| Our bot is on it | `Episode 6's results are on their way` | `Our bot checks after each episode.` | `Get them now` (after 30 minutes) | Nothing |
| Who went home is in | `Who went home is in` | `Brought in by Joanna · full scores aren't in yet` | **Get the full scores** · `Something wrong?` · `Undo` (Joanna only) | Undo takes it out of every game on the couch; she can bring it in again |
| All in | `Episode 6 is scored` | `Brought in by Joanna, with ChatGPT` / `Two couches agree` / `By our bot` | `Something wrong?` · `Undo` (the bringer, until final results) | As above |
| In, and you haven't watched | `Episode 6 is scored` | `Watch it, then see how you did.` | `Seen it? Show me` | The reveal's own (it asks first) |
| Something's off | `Riley thinks something's off in Episode 6` | `A second answer settles it. Scores stay as they are until then.` | **Get a second answer** · `What's off` | The flagger can take the flag back from `What's off` |
| Two answers disagree | `Two answers for Episode 6 disagree` | `One more settles it.` | **Get one more** · `See both` (watched only) | None: an answer can be taken back by whoever gave it |
| Nothing in, final time near | `No results for Episode 6 yet` | `At 12:00 PM the couch's own scoring stands.` | **Get the results** · `Score it` | As Nothing in |
| The couch scored it | `Episode 6 · scored by the couch` | `7 moments from Joanna and Riley` | `Get the results` · `Something wrong?` | Research arriving later replaces it and everyone is told what moved |
| Results changed after final | `Episode 6's results changed` | `Maggie's reward win was added. You +0.5.` | `See what changed` | None |

## The sheet: Get the results

One sheet, three beats, the same for every question the app ever sends to ChatGPT: **Open · It answers · Come back.**

| Beat | What it says | What it does | A mis-tap costs, and its undo |
|---|---|---|---|
| Before | `Get Episode 6's results` / `ChatGPT looks it up. It's free, and you don't need an account.` / `You won't see what happened: its answer is a code.` / **Open ChatGPT** / `If it shows the question and waits, tap its arrow to send.` / quiet: `I watched it: tap who went home` | Makes the question (a second), opens ChatGPT in the app or the browser | X or Back closes; nothing was asked |
| Waiting, who went home | `When ChatGPT finds them, tap its link` with a drawing of ChatGPT's two lines (below) / quiet: `It didn't work` | Watches for the answer; the card updates by itself when it lands | Back closes the sheet; the wait is kept, so opening it again shows this |
| Waiting, full scores | The same as who went home: `When ChatGPT finds them, tap its link`, with the same drawing | The same | The same |
| The way round (from It didn't work › Its link didn't open) | `Press and hold its link, tap Copy, then come back` with the drawing and the phone's Copy link address / **Paste it** / quiet: `It didn't work` | Paste reads the clipboard (Android: by itself on coming back; iPhone: one tap, then the phone's own Paste) | Pasting the wrong thing changes nothing: it's refused with what's wrong |
| Landed | `Episode 6 is scored for the couch` / `Brought in by you` / `Undo` / **Done** | Closes to Tonight; the card says All in | Undo, here and on the card |
| It didn't work | `What happened?` then one tap each: `It's still thinking` (keep waiting) · `Its link didn't open` (the way round) · `It said it can't help` (a fresh question: **Open ChatGPT again**) · `It asked me to sign in` (`You can skip that: close it and open ChatGPT again`, or by hand) · `Something else` (by hand) | Never a dead end: each ends on Open again or on tapping it in | None |

**What ChatGPT says** (the user, 2026-12-13: "Found it" and "Continue" should read finished; tried 10 times, no refusal). Its
whole reply is two lines: `Found Episode 6's results with high confidence.` (only when two pages it read agree; else `Found
Episode 6's results.`) and one large link, `Tap here to send the results back to Game Your Show`. When it finds nothing: `I
couldn't find Episode 6's results yet.` and `Tap here to go back`.

**Where the link lands.** Tapping that link in ChatGPT opens `gameyourshow.com/r/…`, often in a browser where the person isn't
signed in. The code alone says whose ask it was. The page says only: `Got it. Episode 6's results are with your couch.` and
**Back to Game Your Show**. It names nobody. Opened a second time: `That one's already in.` An old one: `That question has
expired. Get a fresh one from the app.`

## By hand: tap who went home

Today's picker, which held up in the walk, opened to anyone on the couch who watched: the faces of everyone still in, a second
tap unpicks, more than one can be picked, `Nobody went home`. Then **That's it** (was: See what changes, then Apply): a toast
`Who went home is in for the couch · Undo`. Sending it also marks Episode 6 as watched for her (she just told us what happened).

## Paths a person takes

1. **The main path (Joanna, never used ChatGPT).** Tonight's first card: `Episode 6's results aren't in · Anyone on the couch can
   get them.` She taps **Get the results**, reads two lines, taps **Open ChatGPT**. ChatGPT opens with the question already
   going. Twenty seconds later it says `Found Episode 6's results with high confidence.` and, large, `Tap here to send the
   results back to Game Your Show`. She taps it: a page says `Got it. Episode 6's results
   are with your couch.` She taps **Back to Game Your Show**. The card says `Who went home is in · Brought in by you`, and her
   pool and Outlast have moved. The card's button is now **Get the full scores**. She does it once more, the same three taps,
   and the card says `Episode 6 is scored`. Nothing read, nothing copied, nothing typed.
2. **A mis-tap.** She opens the sheet meaning to open Start watching. X. Nothing was asked. Or, on the way round, she pastes a
   text from her sister: `That isn't ChatGPT's link. Press and hold the big link in its answer, then tap Copy.` Nothing changed.
3. **A change of mind.** She brought who went home in and thinks ChatGPT got it wrong. `Undo` on the card: it's out of every
   game on the couch, the card is Nothing in again, and she taps who went home herself.
4. **Andrew, not watched, ten seconds.** The card: `Episode 6's results are in from another couch`. He taps **Use them**. A
   toast: `Using another couch's results · Undo`. The card now says `Episode 6 is scored · Watch it, then see how you did.` He
   learned nothing about the episode.
5. **Someone's already on it.** Riley opens Tonight while Joanna is in ChatGPT: `Joanna is getting Episode 6's results`. He
   leaves. If he taps `Get them too`, his answer is a second voice: when they agree it's settled for other couches too.
6. **ChatGPT says it can't.** `It didn't work` › `It said it can't help` › **Open ChatGPT again** with a fresh question. Twice
   refused: the sheet leads with `Tap who went home yourself`.
7. **ChatGPT finds nothing** (ten minutes after the episode). Its link or line says so. The sheet: `ChatGPT couldn't find
   Episode 6 yet. Recaps usually show up within the hour.` **Try again** · `I watched it: tap who went home`.
8. **ChatGPT is wrong.** Joanna's answer says Carter stayed. Riley, who watched, taps `Something wrong?`, picks Carter and
   `Something's missing`, sends. The card for everyone: `Riley thinks something's off in Episode 6 · A second answer settles it.`
   Riley taps **Get a second answer** and does the same trip; his answer has Carter out. The card: `Episode 6 is scored`, and
   whoever's points moved is told.
9. **Two by hand disagree.** Joanna tapped Maggie, Riley tapped Carter. `Two answers for Episode 6 disagree · One more settles it.`
   Anyone's ChatGPT answer or a third person's tap settles it. Until then the first stays.
10. **Nobody does anything.** The couch tapped moments in Score it while watching. At 10 AM the card says `At 12:00 PM the couch's
    own scoring stands.` At noon it does: `Episode 6 · scored by the couch`. With no taps at all, the card stays Nothing in and one
    reminder goes out the next morning (below).
11. **Too late.** Someone brings ChatGPT's answer in on Saturday, after the couch's scoring stood: it replaces it, the card says
    `Episode 6's results changed`, and each person is told what moved for them. On an episode that already had researched
    results, a late answer that differs waits for one more that agrees (today's rule).
12. **No connection.** **Open ChatGPT** can't make the question: `No connection. Try again.` under the button, which stays. A paste
    that can't be sent keeps the line in the box: `Couldn't send it. Try again.`
13. **Back at each step.** Before: Back closes the sheet. Waiting: Back closes it, and the card says `You're getting Episode 6's
    results · Paste the answer` for 30 minutes; opening it shows Waiting, never Before. Landed: Back is Done.
14. **Put away half-way.** She opens ChatGPT, her bus arrives. An hour later the ask has lapsed: the card is Nothing in. Nothing
    is half-done anywhere.
15. **Another couch takes its results back** after Andrew used them: the card returns to Nothing in, the games roll back, and
    the couch is told `The other couch took Episode 6's results back`.

## Copy, moment by moment

| Moment | Words |
|---|---|
| The card's button | `Get the results` / `Get the full scores` / `Get a second answer` / `Get one more` |
| The sheet's promise | `ChatGPT looks it up. It's free, and you don't need an account.` |
| The no-spoiler line | `You won't see what happened: its answer is a code.` |
| If ChatGPT waits | `If it shows the question and waits, tap its arrow to send.` |
| Who brought it | `Brought in by Joanna` · `by Joanna, with ChatGPT` · `by Joanna, by hand` · `from another couch` · `Two couches agree` · `By our bot` |
| Taken from another couch | `Using another couch's results · Undo` |
| Landed | `Episode 6 is scored for the couch` |
| Not the answer (the way round) | `That isn't ChatGPT's link. Press and hold the big link in its answer, then tap Copy.` |
| An old answer | `That's the answer to an older question. Open ChatGPT again for a fresh one.` |
| Part of it | `Part of the answer is missing. Press and hold the link again and copy all of it.` |
| ChatGPT found nothing | `ChatGPT couldn't find Episode 6 yet. Recaps usually show up within the hour.` |
| Refused twice | `ChatGPT won't answer right now. If you watched it, tap who went home yourself.` |
| Undo, done | `Taken back. Episode 6 has no results.` |
| A flag sent | `Sent. A second answer settles it.` with **Get a second answer** |
| The reminder (one push a couch an episode, at 9 AM the morning after, never on episode night, to those who've watched or are up to it; none if anything is in or on its way: the user, 2026-12-13) | `Episode 6's results aren't in. Anyone can get them: about a minute.` |
| Results arrived (today's push) | `Episode 6 is scored. See how you did.` |
| The screen reader's label for the card | `Episode 6 results: not in. Get the results, button.` (the state, then the action) |

Names only ever inside a couch. Another couch is "another couch", never a person.

## Interaction

- **The card** is a region with one primary button (44 px tall at least) and at most two quiet actions as text buttons. It holds
  its height in every state, so Tonight never jumps when results land. Its state changes with a cross-fade (opacity only, off
  under reduced motion).
- **The sheet** is the app's bottom sheet. The three beats are a progress track, not tabs: they can't be tapped. The screen stays
  on while Waiting (keep-awake).
- **Coming back** (visibility change or focus): the sheet checks for a landed answer; on Android it reads the clipboard if the
  person allowed it once; on an iPhone the big button is **Paste the answer**.
- **A paste applies at once** when it reads whole, with Undo. There's no second "Use this answer" tap.
- **Every tap answers at once**: Use them, Undo and That's it change the card first and send after; a failure puts it back and
  says so. A double tap does one thing.
- **Undo** is the bringer's, until final results (noon the next day). After that a correction needs a second answer.
- **The picker**: faces are toggle buttons (`aria-pressed`), 2 per row at 390 with the name under the face.

## Something wrong? can set it right (the user, 2026-12-14)

"There's a cap to how accurate, consistent, and reliable we'll get so we may have to include a way a person can manually set a
value." So a flag has a second half, for anyone who watched: after saying who and what it's about, **What should it be?** shows
that one moment's control (yes or no, a number's stepper, the faces for a person) set to what's in now. Changing it and tapping
**That's it** counts for the couch at once as an answer by hand: the card says `Riley set Carter's votes to 5, by hand`, with
Undo for Riley, and it's offered to other couches like any answer. A later answer that differs makes it Two answers disagree.
Someone who hasn't watched can only flag. Its screens aren't drawn yet.

## Settled with the user (2026-12-13)

1. The card as shaped is the one to build.
2. Anyone on the couch is offered **Get the results**, watched or not; tapping who went home stays with people who watched.
3. One reminder a couch an episode, the next morning.
4. (The session's call, said to the user:) any member may tap **Use them**, watched or not: nothing is shown.
