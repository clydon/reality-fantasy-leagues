# Release 4.3: the front page, a new person's first evening, and one door to your settings

**Go** (2026-12-23, 5:02 AM ET). Package `gys-b83480449-x64.tgz`, built at `b83480449` (branch `release-4.3`, folder `C:\Users\conor\rfl-release`); everything after it is docs and
checks. **No migration, no setting, no DNS, no change to Caddy's file.** It goes over release 4.2 (270ba0cea; GitHub master acf1960b1). The release is the main
session's ([DEPLOY.md](DEPLOY.md)). Three pieces of work, each with its own notes: the front page and the first evening ([RELEASE-FRONT-DOOR.md](RELEASE-FRONT-DOOR.md),
[PLAN-front-door.md](PLAN-front-door.md)), settings ([design-round/settings-one-door.md](design-round/settings-one-door.md)), and one fix from release 5.

## What changes for people

### Everybody signed in

- **Your picture is the one door to everything about you.** The gear is gone from every screen. Behind the picture: your name, your numbers, then short rows with how each is
  set (Notifications, Hide episode results, Hide sports scores, Who sees what I watch, your couch, Invite a friend, Your shows, Account, Help), Sign out last.
- **⋯ on a thing is that thing's own options,** the same sheet on a show, a game, a couch and a league: what you'd do with it, how it's set for you, leaving last.
- **All off until morning,** new: every notification stops until 8 AM your time, and the bell keeps them.
- **A show turned off is off,** its reminders to pick too. Quiet for a while still lets a reminder before a lock through, and says so.
- **"Edit" beside "+ Add" on Home** opens Your shows, where a show comes off.
- **A week's Pick'em keeps every pick.** On the live site today, a pick tapped soon after another can be saved without the one before it, and nothing says so.
- **On a phone 360 wide or less,** Home's Games button no longer sits on the app's name, and your picture isn't cut off.

### Somebody who isn't signed in, or is new

- **gameyourshow.com is a question to answer,** not a pitch: two minutes to halftime, a touchdown before the half? Then who goes home on a night of Survivor 49, two friends an
  episode apart, and the doors: play now, start with your friends, a code, Sign in.
- **Three questions, any of them skippable:** what they watch and how far they are, who they are, who with. Then Home asks one next thing at a time, and stops when it's told no.
- **An invite** says what each game has you do, and asks how far you are before anything's shown.
- **The tour doesn't start by itself any more.** It's in Help, behind your picture.
- **A link to the site** in a text shows the front page's own first screen.

**People already here aren't sent through any of it.** Somebody on no couch, or on a couch with no game going, sees the one next thing on Home.

## Three things settings took away, and how each comes back

Asked of the user. Each is small and stands alone; the old code is in git at `270ba0cea`. None needs the database.

| Gone | Where it's answered now | To put it back |
|---|---|---|
| **Your best show,** the picture on the old numbers sheet | Your record (tap your three numbers) lists every season and game you've finished | Home's read still carries it (`hub.you.bestShow`). The block headed "Your best show" in `src/new/hub/profile.tsx` goes at the top of `src/new/settings/you-record.tsx` |
| **The list of sports games you're holding,** under the old Spoilers | Each game's own Show the score; I've watched it on Home's card | `Held` in `src/new/settings/results.tsx`, whole, goes under Hide sports scores in `src/new/settings/you.tsx`. Its reads (`useSportsRecordings`, `useSetRecording`) are still there |
| **Whose turn a draft is on** ("Jordan is picking · round 3"), in a show's ⋯ | The sheet's Draft room button keeps its yellow dot when it's your turn; the draft room says the rest | `draftLine` in `src/new/screens/show-space.tsx` gives the words; the Draft room button in `src/new/settings/show-options.tsx` becomes a row that says them |

## Before it goes

Nothing. The package is built and was tried here (below). It holds its own `/play` folder with the front page and its three cast photos.

## To put it live

1. `bash scripts/server/release.sh`, or `deploy.sh` with the package above.
2. Signed out, in a private window: gameyourshow.com asks the football question; tap Yes, then Keep playing: /play opens at that play. Then Sign in.
   `curl -s https://www.gameyourshow.com/ | grep -o 'data-signups="[a-z]*"'` says who gets in, as the desk has it.
3. `curl -sI https://www.gameyourshow.com/play/a/link.jpg` says 200: a link's picture shows.
4. Signed in: Home, then your picture. Turn one thing off and Undo it. Then ⋯ on a show.
5. `bash scripts/server/logs.sh` after half an hour.

## To take it down

- **The front page alone,** in a second: `. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play/front.html /opt/gys/current/play/front.off'`. gameyourshow.com
  is the page that was at /welcome from the next visit on. `mv` it back to bring it back.
- **All of it:** `bash scripts/server/rollback.sh`, to 4.2. Nothing to undo in the database. 4.2 doesn't know "All off until morning", so notifications come again for anybody who had
  just pressed it; and a show turned off keeps its reminders again.

## Checks

| Check | Result |
|---|---|
| tsc · eslint with the style baseline · production build | clean (two warnings) |
| `npm test` | 4,003 tests: 4,001 pass, 0 fail, 2 skipped (before the bar's fix, which is three class names) |
| **The front page** (`check-front.js`, all 14 parts, `--app` on the production build) | all right. Painted in 1.3 s on slow 4G and a quarter of this processor, with the PC busy |
| `check-play-alone.js`, all of it | 232 of 232 |
| **The five first evenings** (`first-evening-walk.js`), on the production build | alone, invited, from /play, waiting, only watches at 390 by 844; alone and invited at 320 by 667: all right |
| **Settings** (`check-new-settings.js`) | 188 of 188 |
| **A week's Pick'em** (`check-week-picks.js`) | five of five kept at a tap every 450 and 300 ms, 60 and 150 ms from the server; one more, the other side, two at once, a double tap |
| **Home's bar** (`check-home-bar.js`, new) at 320, 360, 375 and 390, today's Home and the new one, on a couch and on none | 16 of 16 |
| **The package run as the live server runs it** (`try-release.sh`, production, in a Linux container) | |
| · in and out by the front page (`check-front-signin.js`, new) | 13 of 13: a wrong password, Home, / while signed in, Sign out behind the picture, the phone's back after it, a sign-in that's run out |
| · the front page at / and /welcome, its folder, its three cast photos (`check-front.js --only=app`) | all right |
| · the five first evenings again, an invite among them | all right |
| · settings again (`check-new-settings.js`) | 188 of 188 |
| · the new Home (`check-hub-channels.js`) | 72 of 73, then that part again with the check mended: it looked for a block the one next thing has replaced |
| **People already here lose nothing** (`home-copy.js same --pages`), 4.2's package beside this one on a local copy of the backup of December 22 | Home, and Tonight, Games, Episodes, the cast, Chat and a game's page of up to four shows, as each of the couch's three, at 844: the same words but "Edit" on Home; the same pictures but the gear, and Home below Your shows 3 px lower for Edit. (And a GIF's frame, and how many players a sport lists, which goes by which build opened it first) |
| The front page and first run, looked at | 390 and 1440; 320 by 667 |

**Fixed here:** Home's bar on narrow phones. With the gear gone your picture is the only way to your settings, and at 320 wide it was cut by the screen's edge for somebody on no
couch; at 360 Games touched the app's name.

**No long checks** (golden, blind, the season rehearsal): nothing in 4.3 touches how a game is scored or settled. The Pick'em fix is which picks the phone sends.

## Not covered

- **A real iPhone and a real Android.** Only Chromium was used.
- **Undo after Archive all** on a couch with dozens of finished games works but takes a while (57 took 28 seconds here), and nothing says so meanwhile (BACKLOG 688).
- **What a phone kept under 4.2, opened by this** (`check-kept-version.js`), wasn't run: the only new field in what phones keep is a finished game's points, which the page does without.
- What was failing in the dev checks before this round: BACKLOG 687 and 693.
