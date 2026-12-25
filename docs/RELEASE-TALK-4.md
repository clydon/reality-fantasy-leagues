# Talk's fourth part: one Chat for the couch

Branch `talk-round` ([PLAN-talk.md](PLAN-talk.md), slice 4), on release 5.13. **Migration 0513, one column, safe to run twice.** No setting, no DNS, no change to Caddy's file, nothing to run by hand.
**The user said yes on 2026-12-25; it goes up in release 5.21.** Checked again on that release: the second table below.

## What changes

- **Chat is one page, every show in it,** at `/chat`: Home has a button to it, with a dot when somebody's said something, and under its name what it is: "Every show, no spoilers". A row of posters over it picks one show.
- **A show's Chat tab is the same page with that show's poster picked.** Its number is a dot now.
- **An episode you've all talked about is a card:** two of its lines, who was in it, and a tap to its page, where the rest is. The last two stand open, the ones before are a row each.
- **One you haven't seen is a row** where that episode aired: whose words wait, and where they open. It never changes and never moves.
- **Something can be said to the couch, on no show.** When somebody's still to see the last episode out, the box asks as you type: "Could it spoil Survivor, Episode 11? Sam hasn't seen it", and "Yes, Sam waits" or "No, everybody now".
  Sent and waiting, your line says who's still to read it, with "Show it now" on it.
- **A sport's game talked about is a card too,** for whoever follows the league. The league keeps its own Chat.

## What goes, and where its lines went

| Gone | Now |
| --- | --- |
| "Riley revealed Episode 5" in Chat | Not drawn. Still written: Tonight's "who's revealed it" is read from them |
| What was typed in a watch along or on an episode's page, listed nowhere in Chat | On that episode's card, and all of it on its page |
| "Show it anyway (may spoil Ep 6)" | Gone. The row opens the episode, where Watch and "I've seen it" are |
| Day dividers, and each episode's airing as a landmark | The day is in each line's time; a card says when its episode aired |
| What was typed in a show's Chat before | Still a line, at its own time, "on Survivor". Nothing's deleted or moved |

## Rules it keeps

- A line is held by the same rule wherever it's read (`lib/game/said.ts` `mayRead`), the old lock on what's typed in a show's Chat among them. An edit is held as a line typed now would be.
- **Nobody who hides where they are, or watches a show privately, is named in a row that waits,** nor asked about over the box. A show watched privately is never the one a line waits for.
- On a show you watch privately, its Chat says over the box that the couch sees what you say there: everywhere else what you say stays yours.
- A line to the couch that waits for a show somebody doesn't watch is theirs at once, or "dinner at seven?" would be lost to them for good.

## The way back

`rollback.sh`. The column does nothing to the release before. **What was said to the couch since isn't lost, and isn't all shown there:** a line that waited for a show is in that show's Chat, to whoever's seen the episode; one said to everybody is on no
page till this is up again. `/api/seasons/[id]/chat` and its three stay for a release, for a phone with the old page open.

## What it costs

In [HOSTING.md](HOSTING.md): a poll is 57 characters when nothing's new, one trip in a row fewer than the page before it.

## Checks (2026-12-24, on 32fdf60ea's package, but where it says from source)

| What | How it went |
| --- | --- |
| Who hears a line (`check-said-doors.js`, every door shut, and each letting its word out with the guard taken away) | whole, with the one Chat's read, its edits, Show it now, and nobody hidden or private named |
| `check-said-counts.js`, `check-own-questions.js`; types; the unit set (4,778) | whole |
| Chat walked (`check-new-chat.js`) | whole from source, but for an old address only a package forwards, which passes there. On the package at 8:46 PM two failed by the made-up couch's own dates (its last episode was that evening's); that's mended and **not run again** |
| Opened a second time, seven pages | no page error. The first package had one on `/chat` (a Suspense round it), found here and mended |
| Home's bar at 320, 360, 375, 384, 390 and 412, both Homes (`check-home-bar.js`) | whole, from source |
| An episode's talk (`talk-night.js check`), late lines, who's here, GIFs, a show's Back, the night's ask | whole |
| The watch along (`check-new-watch-along.js`, `check-talk.js`) | 187 pass and 2 fail; 3 fail. **5.18's own code fails the same check's two, and four of the talk's:** not this branch's |
| A league's room (`check-sports-couch.js --api`) | the room passes; the 5 that fail are the ones PLAN-talk.md lists |
| **Home, every way in and out (`check-hub-channels.js`)** | **143 pass, 13 fail, and not yet compared with live's own:** most are about a tap on a poster in the row, which this branch doesn't touch. To do before it's released |

## Checked again in release 5.21 (2026-12-25, on its package)

| What | How it went |
| --- | --- |
| Chat walked (`check-new-chat.js`) | whole, with a part new: somebody on no couch, at a show's Chat and at /chat |
| Who hears a line (`check-said-doors.js`) | every door holds, and each lets its word out with the guard open. New: a line said on an episode is on Home as one, and before you've seen it only that it waits |
| A guest in one of the couch's games (`check-just-this-game.js`) | whole, and now for a line said to the couch too: he can't say, change or mark one, and none reaches his phone |
| Home (`check-hub-channels.js`), on the release and on what was live (5.20), the same way | nothing fails here that didn't there. Three fail on both: a team's bar at 360 wide with the text at twice its size, the made-up world having no cut-outs, and where one tap in On the couch opens. 5.20, with its own copy of the check, fails eight more, most of them taps on the row |
| Home's bar at 320, 360, 375, 384, 390 and 412, on a couch and on none | whole |
| A phone with 5.20's page still open: its Chat (say, change, an emoji, take out, Show them), Home, Tonight, an episode, Games | nothing refused, no page error. "Show them" shows nothing more |
| Walked on a copy of the real couch at 412 x 760, as three of its people (`chat-copy.js`, new) | five things found and mended, below; then whole |

Mended: a photo beside a line came out broken on a show's own Chat; a line from before somebody had a name of their own said their username; Back to Home from a show's Chat didn't move, and said an error in the
browser's own log; "you" under a night only you talked in is "just you"; an episode opened
from the couch's Chat had Home for its Back, and has Chat.

No golden, blind or rehearsal: nothing here scores.
