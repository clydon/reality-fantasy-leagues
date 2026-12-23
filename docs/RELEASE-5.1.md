# Release 5.1: the front page, a moment you add looked up by our AI, and release 5's first fixes

Branch `live-5` (folder `C:\Users\conor\rfl-adds`), over release 5 (152fdc7d1). **Live since December 23, 2026, 3:24 PM ET** (fa6b21919), on the user's word ("put tonight's release live when the checks pass").

## What changes for people

1. **Signed out, gameyourshow.com is the new front page** ([RELEASE-FRONT-PAGE.md](RELEASE-FRONT-PAGE.md)).
2. **A moment you add is looked up by our AI** after every episode, whichever way you add it, and one person's word puts it right ([RELEASE-OWN-MOMENTS.md](RELEASE-OWN-MOMENTS.md)).
3. **A score you're holding off isn't given away by the page around it:** no "Final", "On now" or place in a list on the Schedule, a team's page, Start a game, search or Your picks. And a team's page no longer tells
   the result to somebody who shows scores but is behind on their own clock.
4. **The first Home after a release is quick:** each person's first calls are made for them once the server's up.
5. **A friend's list has a sport once,** with the teams they follow under it. Somebody who shares nothing has an empty one.
6. "13 of 13 out" says episodes.
7. **Site admins only:** an alert when somebody arrives, and what they've been doing ([RELEASE-ARRIVALS.md](RELEASE-ARRIVALS.md)). Said on About.

## The migrations

| # | What | Safe twice | The release before it |
|---|---|---|---|
| 0505 | `user_steps`, a table: the pages somebody opened, thirty days | yes | never reads it |
| 0506 | `couch_moment_checks` and `couch_moment_looks`, two tables | yes | never reads them |

No setting to add. The front page's pictures come from the PC that builds it (`~/.gys/front-page`); a build stops if one's missing.

## Coming down

- **The front page alone,** in a second: `. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play/front.html /opt/gys/current/play/front.off'`.
- **The alerts and the list of pages:** `ARRIVALS=off`. **The first calls made ahead, and the cards made after a start:** `CARDS_WARM=off`.
- **All of it:** `bash scripts/server/rollback.sh`, back to release 5. What a couch's moments had been told by our AI stays in its two tables, unread.

## Checks

On the joined code unless it says otherwise; each piece's own page has the rest.

| Check | Result |
|---|---|
| Types, and the unit set | types clean; 4,430 pass, 2 skipped, and the front page's 27 in a folder that has esbuild |
| The front page on the built release (`check-front-page.js --app`) | 12 of 12, and scrolled through at 412: 133 requests, none refused, nothing wider than the phone |
| The built release tried here first (`try-release.sh`), the main addresses | right; and the one-second way down tried: `/` was the page from before it |
| The arrivals alert (`check-arrivals.js`), joined with release 5 | 61 of 61 |
| Added moments (`check-own-looks.js`, `own-looks-shots.js`), on its own branch | pass; golden on two Survivor seasons, 5,940 reads the same (its folder can't load the other shows' tapes) |
| A held game (`check-gone-behind.js --part=held`, football), on its own branch | the same words and picture before the final and after, for both people |
| The first calls made ahead, on a copy | 55.1, 7.7 and 7.0 s without; 4.5, 1.3 and 0.7 s with |

**Not run:** blind and the rehearsal (nothing here changes how a game is scored but where an added moment's answer comes from); a real phone.

## The first hour

1. `status.sh`: memory (release 5 held 199 to 318 MB), answers of 500.
2. `journalctl -u gys-app | grep "\[cards\]"`: "warmed after the start", then "first looks made ahead".
3. Signed out: the new page, its pictures (200, `immutable`), Save my spot, Sign in, Play the bots.
4. The admin's phone hears when somebody comes; nobody else's does.
5. Then master to GitHub: the hourly job runs this code from there.
