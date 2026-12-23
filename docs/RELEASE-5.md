# Release 5: the redesign of every game and of sports, the Games page and one-tap starts

**Go,** for `gys-152fdc7d1-x64.tgz` (branch `release-5` at 152fdc7d1; what's committed after it is this page and the test bank). It goes over release 4.4 (ee28ec959). Proven December 23, 2026. The release
is the main session's ([DEPLOY.md](DEPLOY.md)). **`WHAT_IFS=quiet` has to be in the server's settings before it goes up** (the main session put it there that afternoon).

## What changes for people

1. **One tap starts a game.** Pick a kind, tap a face, and it's made, from your own next episode. Ten seconds to undo before anybody hears.
2. **Games has a page of its own:** your games in a row, then kinds you haven't tried, played out on your show with your couch in them. It fills in while nobody's on the site, so it's plain at first.
3. **Behind on a show, watching comes first.** Unless a move is due, the yellow button is Watch Episode 8, with I've seen it beside it. It was the results.
4. **The reveal has Your night:** every game on one screen, a line each, led by what moved.
5. **Every kind of game is redrawn:** its page, its card, its part of the reveal.
6. **Bets come one question at a time.**
7. **One football game, one page:** everything you play on it together, and a tap on a team is your pick.
8. **A hidden score is better hidden:** a league's Games tab no longer moves a game to Results as it ends.
9. **A finished season asks first,** since a game there takes you back to Episode 1. And Undo puts your place on the show back, which it never did.
10. **Your season record counts picks, not bets,** so it can read "12 of 24" where it read "12 of 27". No score in any game changes. And nobody can go back to the older design; its pages go in a release after this.

The user's own page has a picture for each. It's on the PC that made it only: real faces.

## The migrations

| # | What | Safe twice | The code before it |
|---|---|---|---|
| 0488 | `season_cast.last_name`, a nullable column | yes | never reads it |
| 0496 | One function and two triggers on `sports_places`: going behind live on a game counts as something hidden again | yes | adds rows it doesn't mind |
| 0498 | `what_ifs`, a new table: the wall's replays. Losing it loses nothing | yes | never reads it |

Run on production's backup of December 22, first brought to 4.4 (its 0499 and 0501), then run again, then each file by hand once more. Every column of every table was compared
before and after: those things are new, and nothing else changed.

## The hourly job goes by GitHub, not by the server

`.github/workflows/reminders-waivers.yml` runs `db/reminders.js`, `db/waivers.js` and `db/sports-refresh.js` **from GitHub's master** every hour, whatever the server runs.
With this release's code it also opens a draft at its set time and reminds whoever has a twist to choose.

1. **Push master only once the release is up and healthy.** Until then the job goes on as it is today.
2. **If the release is rolled back after that,** `rollback.sh` doesn't touch the job. Stop it first: `gh workflow disable "Reminders and waivers"` (or GitHub, Actions, Reminders and waivers,
   the ⋯, Disable workflow). It also sends the ordinary reminders, runs waivers and reads sports finals, so put master back to the release before and turn it on again soon:
   `gh workflow enable "Reminders and waivers"`.
3. **Who hears something at first: nobody.** The whole job was run on the copy, hour by hour for 49 hours from the release, with today's code and with this one
   (`hourly-copy.js`, new; its sports part read ESPN's real scoreboards): no line in anybody's bell on either.

## The front page stays down

The user took it down on December 23. `FRONT_PAGE` in `scripts/play/build.js` is the one switch, off: the package has `/play` and no front page, and gameyourshow.com signed out is the page from before
it, word for word as it is live. `true`, and a release, brings a front page back.

## Checks

On 152fdc7d1 unless a row names another commit. From 0cb823498 to 152fdc7d1 only the replays' setting changed; from 841f08a08 to 0cb823498, one line of Start a game's faces.

| Check | Result |
|---|---|
| **The real leagues** (`real-leagues-same.js`): every read of each, by 4.4's engine and by this one | all the same (7d72f24f9; nothing that scores has changed since) |
| **Every answer from both packages** (`cpu-cost.js same --all`), as three people | 6,741 compared, 208 different: new fields, and values each with a decision behind it. No score (aee17d8fb). Against 4.3, with everyone two episodes back as well: the same kinds |
| Every episode of every real season settled again (`settle-copy.js`), and one result decided and undone on two seasons | no state and no total moves (3a4b7ea67, against 4.3) |
| Golden; blind on two seasons with a computer player; the rehearsal | 14,140 reads the same; 165 of 166 and 115 of 116, the one in each being trivia a computer player can't answer, as before; six comparisons of 1,008 reads, all the same (against 4.3; nothing since has touched the engine) |
| The way back: 4.4's package started on the migrated database | it answered 6,741 reads with no database error |
| **Behind on a live game** (`check-gone-behind.js`) | football and NBA whole, in development, since it needs a stand-in ESPN no package will read; NHL on 63fedee5f |
| The couch's own held games, the package's clock at December 21, 11:50 PM | fourteen screens, no score and no winner (0cb823498). The Schedule says "Final", as live does |
| Signing up, in and out (`check-auth.js`) | all 20 steps; the same as 4.4 on 0cb823498 |
| A new password, a link too old, an address that isn't there, `/play`, `/about`, the static files | right (`check-small-doors.js`: the password whole on 0cb823498, the rest on aee17d8fb) |
| A new person alone, with a first game, only watching; and invited | right (0cb823498; invited on aee17d8fb) |
| **The three of them at 390** (`couch-copy.js`, new) | 149 pages, no error, looked at by eye (0cb823498). On this one: Home, Games, and a game made and undone, with everybody's place where it stood |
| Double taps, the moves run, the bell while behind, picks behind, the reveals of 26 kinds mid-season | pass, on development servers through the day |
| Phones holding 4.4's pages, opened by this | nothing dropped, no error (aee17d8fb) |
| The replays on a machine the live one's size (`warm-walls.js`) | 322 MB at the most of 865. Made while somebody waits, Home took 1.4 s longer; with `quiet`, nothing's made while anybody's about |
| The unit set | 4,403 tests, none failing, none skipped |

**Red on the way, and fixed here:** starting a game on a finished season and undoing it left you at Episode 0 for the couch to see; a double tap on a matchup picked, then took it back; Games' wall never made
anything on a season seen to its end; a held game gave itself away by leaving "Make one on a live game"; a reveal that a due move had stopped offered Watch to somebody who'd said they'd seen it.

## Not covered

Phones the other way round (this build's pages opened by 4.4, which matters only on a rollback); speed against 4.4, page by page; the whole crawl; the reveals of a season's end since their check was mended;
own pace, step through, season behind, week picks, a sport's auction, football's calls and the live view on this code; a real phone. They go on once it's up, and what they find goes out as fixes.

## The first hour

1. `bash scripts/server/status.sh` every few minutes: the memory (4.3's app held 429 MB; more than about 600 is worth a look), and answers of 500.
2. `journalctl -u gys-app | grep warmed`: every card is made again once. 142 took 39 to 81 seconds on a model of the server, and until then a first Home is slow.
3. `journalctl -u gys-app | grep what-ifs`: nothing while anybody's on, then a line a kind once nobody has been for five minutes. "nothing to play it on" is a fault.
4. Signed out, `/` is the page from before the front page. Sign in on one phone.
5. Start a game and undo it: your place on the show hasn't moved.
6. **Last of all, master to GitHub** (above): from then on the hourly job runs this code.

## If the user turns one of the three open answers round

- **Games start from your own next episode:** the sheet asks for `"here"` (start-game.tsx, `catchUp`). `null` there, and it opens on the next episode to air, with everybody.
- **One tap starts it, with ten seconds to undo:** the ask that guards a finished season (bold-sheet.tsx, `rewatch`) can guard every start; the ten seconds are `TELL_HOLD_MS` (start-spec.ts).
- **Games as a page:** Home's button goes to `paths.games` (home.tsx, channels.tsx). Home's own sheet is still there, at `/home?page=break`.
