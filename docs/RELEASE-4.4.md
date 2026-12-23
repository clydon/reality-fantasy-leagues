# Release 4.4: the new Home, finished

**Go** (2026-12-23), from branch `hub-finish` (folder `C:\Users\conor\rfl-r3`) at `3e18a69d5`; everything after it is docs. It goes over release 4.3 (`d3961b901`, package `gys-b83480449`). **Two migrations, 0499 and 0501;
they only add.** No setting, no DNS, no change to Caddy's file. The release is the main session's ([DEPLOY.md](DEPLOY.md)). What's in it and why: [PLAN-hub.md](PLAN-hub.md), from "What slices 1 to 4 left" on.

## What changes for people

### Nobody who hasn't turned the new Home on

Today's Home is dot for dot what it was on 4.3 (below). Behind it, the champion plate's title comes from code the two Homes now share, with the same words, and the couch's read carries a few more optional fields, which today's
Home doesn't look at. Two small things on the watch along: a scoring play's yards can be read on the dark plate, and a game that goes up twice says its place once.

### Whoever has (Settings, Home)

- **Swipe from show to show,** anywhere above the posters. The name, the person and the words go with your thumb, each at its own speed.
- **The person stands in front of the show's name,** once the cut-outs are in (below). Till then the name is in front, as on 4.3.
- **Your games,** under the first view: your place in each, the gap, and how far you moved.
- **A season that's over says how it went.** "You won all 3 games", and See how it ended.
- **Something due, and an episode to watch:** both are there. The bar has the move; Watch Episode 8 and I've seen it are under it.
- **One word for each way a show can stand:** 5 to watch, when the next one is, Finished. Two or more finished shows are a pile.
- **The Traitors Australia** is called that, on the page, in Your games, in Where everyone is and on its poster.
- **Leave a friend a note at an episode** they haven't got to. They see that one waits, and where; it opens when they've seen it.
- **On your own:** what Reddit said the night your last one aired, up to there and no further.
- **A number that surprises,** now and then: somebody on your team who leads something alone.
- **On the desk,** a show's Art and photos has how it looks on the new Home, with one switch for a cut-out that came out badly.

## To put it live

1. `bash scripts/server/release.sh`. It runs 0499 and 0501.
2. **"/" signed out goes to `/welcome/old`, not the new page.** The turned-down front page is left out of a build now (`FRONT_PAGE` in `scripts/play/build.js`, from release-5), so the file moved aside on the server isn't put back.
3. Signed in with the new Home on: swipe across, and back. Then turn it off in Settings: today's Home. Turn it on again.
4. **The cut-outs, right after.** The user's window (`.session-loop\show-cuts-prod.ps1` in the main folder): the connection string from Neon, a try that saves nothing, a yes. Seconds, and hardly any memory: the pictures are made already and the
   model isn't run. Before it, The Challenge's name stands across a face and The Traitors' people stand low, as they do on 4.3. A show it names as not made keeps its name in front; to make one, `node scripts/show-cuts.js --make` on a
   copy, which needs 7.5 GB and won't start without twice that free.
5. `bash scripts/server/logs.sh` after half an hour.

## To take it back

- **One person:** Settings, Home, off. **One cut-out:** the switch on the show's Art and photos.
- **All of it:** `bash scripts/server/rollback.sh`, to 4.3, whose new Home knows nothing of the two migrations' tables and runs with them there. Nothing to undo. Notes already left wait, unread by anybody, until it's back. A rollback to 4.3 brings its own
  `play/front.html`: move it aside again (RELEASE-4.3.md, "To take it down").

## Checks

| Check | Result |
|---|---|
| tsc · production build | clean |
| `npm test` | 4,035 tests: 4,033 pass, 0 fail, 2 skipped |
| **Today's Home, 4.3's package beside this build** (`home-copy.js same`), on a copy of the backup of December 22, as each of the couch's three, at 844 and 667 | the same words and the same pictures, the whole page |
| The new Home, every way in and out (`check-hub-channels.js`), production build | 122 of 122, one part new: the swipe, with real touches |
| A team and a league on it (`check-hub-sport.js`), production build | 60 of 60: 59, and one after the check was taught to count only the show on screen |
| Notes: who's told what, over every read (`check-episode-notes.js`) | all right, before the swipe, which touches none of it |
| The desk's Art and photos (`check-desk-art.js`) | all passed |
| The new Home on the copy, as the couch's three, 844 and 640 tall, and with no cut-outs | nothing cut short, no error, looked at |
| **Opening it on a new phone,** 4.3 and this in turns, six visits each | 1.3 s against 1.4 for somebody with two teams, 1.1 against 1.0 with none; on a slowed phone, 5 to 8 s either way on this busy PC. Never blank |
| **A swipe,** the processor slowed 4 times | half the frames within 7 ms, 19 in 20 within 15, the longest 27, with the PC's other work taken out; about twice that as timed. PLAN-hub.md, "The swipe" |
| Somebody who had seen none of it, shown the three states side by side | told each apart |

**No long checks** (golden, blind, the season rehearsal): nothing here touches how a game is scored.

## Not covered

- **A real iPhone and a real Android.** Only Chromium was used, for the swipe above all: Safari draws layers its own way.
- **What's under the first view** (More, What's on) is being drawn again by another session; it's here as it was, with Your games above it.
