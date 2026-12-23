# Release 5: the redesign of every game and of sports, the Games page and one-tap starts

**Being proven: no go or no-go yet.** Branch `release-5` (folder `C:\Users\conor\rfl-nba`), over release 4.3 (production b83480449; GitHub master d3961b901). One merge is still to
come: Start a game's front. The release is the main session's ([DEPLOY.md](DEPLOY.md)), after the user has read the next section.

## What changes for people

*(Ten lines and their pictures, once Start a game's front is in.)*

## The migrations

| # | What | Safe twice | The code before it |
|---|---|---|---|
| 0488 | `season_cast.last_name`, a nullable column | yes | never reads it |
| 0496 | One function and two triggers on `sports_places`: going behind live on a game counts as something hidden again | yes | adds rows it doesn't mind |
| 0498 | `what_ifs`, a new table: the wall's replays. Losing it loses nothing | yes | never reads it |

Run on production's backup of December 22, first brought to what's live now, then run again, then each file by hand once more. Every column of every table was compared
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
