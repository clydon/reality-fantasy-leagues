# Playing alone at gameyourshow.com/play

**Go, on one condition: `quarter-odds` first** (the app's own odds for a quarter's points are wrong; the main session is merging the fix). It touches
`call-odds.ts`, `call-odds.json` and `call-prompt.ts`, which this page uses as they are, so nothing here changes with it: build again, and run the one check
in "Before it goes" again.

Branch `party` (folder `C:\Users\conor\rfl-release`): release 4, which is live (5fe2aa15b), and this. **No migration, no setting, no new account, no DNS.**
Built 2026-12-22. The release is the main session's, on the user's word ([DEPLOY.md](DEPLOY.md)). How it's built and what was decided:
[PLAN-guests.md](PLAN-guests.md), "Slice 1 as built".

## What changes for people

- **gameyourshow.com/play is there,** for anyone with the address. Nothing in the app links to it, and search engines are told to leave it out.
- **The app is as it was.** Its pages, its API and its database aren't touched, and nobody playing reaches them. Beside the page, the branch changes only
  Caddy's file, the release's build script, a script of its own to put Caddy's file live, and the guests lab (development only).

## Before it goes

`node scripts/play/build.js && node scripts/dev-test/check-play-alone.js` (about 7 minutes; it needs the recorded week in
`C:\Users\conor\rfl-calls\.ui-atlas\midgame\week15`), then `node --test tests/play-alone.test.js`.

## To put it live

1. `bash scripts/server/release.sh`, from this folder. It's a whole release of the app too, with the same few seconds' restart. The page isn't there yet:
   its files are, and nothing hands them out.
2. `bash scripts/server/caddy.sh` shows what changes in Caddy's file (only the `@play` part should) and whether Caddy takes it. Then
   `bash scripts/server/caddy.sh --go`. No request is dropped, and the old file comes back by itself if the site doesn't answer.
3. Look: `curl -sI https://www.gameyourshow.com/play` says 200, `cache-control: no-cache`; `/welcome` and signing in as ever. Then the page on a phone: a
   question within a few seconds of Play.

## To take it down

- **The page alone,** in a second, with nobody else noticing: `. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play /opt/gys/current/play.off'`.
  /play is the app's "not found" from then on. `mv` it back to bring it back.
- **The release:** `bash scripts/server/rollback.sh`. The page goes with it, since its files are the release's. Caddy's file can stay: with no folder
  it does nothing.

## Checks

| Check | Result |
|---|---|
| **The page as built, played at speed** (`check-play-alone.js`, whole), every question, result and point held against the app's own code over the same plays | 214 of 214 |
| · two games played back whole, some answered, some let go, the phone put down twice | every question is the one the app asks at that play; every result the app's, and never before its play; the bank is the app's sum; it waits while the phone's down; 18.2 and 18.3 minutes |
| · a whole game live, a quarter of an hour of it with the phone down | the same, by the game's clock; a phone that's down asks for nothing; "You're back. 1 question went by, and cost you nothing" |
| · reload in your three seconds, and with a question up; two tabs; no signal for a minute; ESPN gone for five and back; over while you're away | right |
| · overtime, and a tie (Ravens at Steelers, 13-13) · called off in the 2nd quarter | no questions in overtime, and it says so; both end right; what was open comes back |
| · ESPN down, ESPN refusing, nothing on and nothing finished | the page's own game plays |
| · every request of every game | the page's own files or ESPN's, nothing else |
| · the door, with a game on and others over | no score, no player, no number that isn't a time, no word that hints |
| · the computers, over 7,200 dealt nights | each ends at 199 to 202 on average, so none beats its odds. Rex ends ahead of someone tapping 20 on 56 nights in 100, Joy on 43 |
| tsc · eslint on what changed · the unit set | clean · clean · 3,836 tests: 3,828 pass, 7 skipped, and one failed: the page typed "kickoff" itself. It says the app's start word now, and that test passes |
| The page built in the release's own container (node 24, `npm ci`) | the same files, to the byte's name, as on this PC |
| **Caddy, deploy.sh and rollback.sh** on a stand-in machine (`check-play-release.sh`): a release without the page, one with it, rolled back | 17 of 17: /play and its files from Caddy, nothing of it reaching the app, everything else the app's, gone with the rollback |
| Against ESPN itself (2026-12-22, 9:45 PM ET, the built page) | Patriots at Chiefs from Monday led; Play ready in 1.1 s, a question 3.1 s after it. ESPN's first address refused a browser that says it's automatic, and the page went to the second by itself |
| **Speed,** a slow 4G line and a quarter of this PC's processor | painted 0.6 s, Play ready 2.6 s, a question up 6.2 s, answered 6.7 s |
| **Weight** | the page 12 KB, its code 154 KB, fonts 81 KB, compressed. A whole live game: about 19 MB of ESPN's, by its feeds' sizes |
| By eye | 19 screens at 390 by 844, eight at 320 and at 667 high: no word cut or run into another. One cold read; what it changed is in the commit |

## Not covered

- **A game that's really on.** The live part was played from recorded games, as ESPN's page would have been at each moment. Thursday (Texans at Eagles,
  8:15 PM ET) is the first real one, for this page as for the couch's own questions. Look at 8:25: the questions come at breaks, and "Live" stays lit.
- **A real iPhone and a real Android.** Only Chromium was used. What to try: the screen staying on, a call coming in, the name's keyboard, the sheet's swipe.
- **ESPN refusing phones.** Its feeds allow any page today. If that ended, the kept game plays and live games don't.

## Noticed and left

- On the field, the app's own: a side's tag runs off the edge when the ball's at the 1, and "End period" is said twice at a quarter's end.
- A finished game's odds are asked from season averages as they are now, less that game: right for this week's, a little ahead of itself for an old one.
