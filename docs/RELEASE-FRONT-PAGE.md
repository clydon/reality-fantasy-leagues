# The front page: going up, and coming down

Branch `front-live` (folder `C:\Users\conor\rfl-release`), over the live release (152fdc7d1). **No migration, no setting, no new account, no DNS, no change to
Caddy's file.** The user's yes: 2026-12-23, "yes, put front page C live after release 5". How it was made and what was decided:
[design-round/front-page-2.md](design-round/front-page-2.md); its list of shows: [FRONT-SHOWS.md](FRONT-SHOWS.md).

## What changes for people

- **Signed out, gameyourshow.com is the new page** (`/`, and `/welcome` for anybody): turn any show into a game, a part at a time.
- **Signed in, nothing changes:** `/` is their own Home. A sign-in that's run out gets Sign in, as before.
- **An invitation is an invitation:** `/join/<code>` never shows this page. Neither does any other address.
- **What it says happens after signing up** is the desk's Who gets in, at most half a minute behind it.
- **The party part goes by the rooms' own switch,** the file `/opt/gys/rooms-on` (docs/RELEASE-ROOMS.md): there, it's "Turn the game into a party" with Start a
  room (`/play#start`) and a quiet line for bots (`/play#bots`), and the first box takes a room's four letters. Not there, it's the same party with the six bots
  in it and one door, Play now, and nothing anywhere mentions friends in a room. It changes with the file, on the next visit, with no release.
- **A link sent in a text** shows "Turn any show into a game" beside a dozen posters.

## What it is

One file, `front.html` (73 KB on the wire), and its pictures, in the release's `play` folder beside gameyourshow.com/play's. The app hands out the file
and adds two words to it (who gets in, whether rooms are open: `src/lib/server/front.ts`); Caddy hands out everything else, kept by a phone for good. It asks
our server for nothing but itself, sets no cookie, and asks ESPN only while there's a game on or within the hour.

**Its pictures aren't in the repo,** which is public: they're the shows' own. They're in `C:\Users\conor\.gys\front-page` on the PC that builds releases (342 of
them, 6.6 MB), and `src/front2/pictures.json` is the list of each and what's in it. `build.sh` checks every one before it starts, and stops, saying which,
if one's missing or changed. The build fetches nothing. Every release carries its own, on the server and in `~/.gys/releases`, so a rollback has them too.

## Before it goes

```
node scripts/front/live.js check                      the pictures, all there
node scripts/play/build.js
node scripts/dev-test/check-front-page.js             every door, the box, the line, who gets in, rooms shut and open, no JavaScript, a shared link
node --test tests/front-*.test.js
```

Then the release tried here first (DEPLOY.md, "A release tried here"), since it touches `/`:
`node scripts/dev-test/check-front-page.js --app=http://127.0.0.1:3142`.

## To put it live

1. `bash scripts/server/release.sh`, from this folder. `FRONT_PAGE` in `scripts/play/build.js` is already on, on this branch.
2. Look, signed out (a private window):
   `curl -s https://www.gameyourshow.com/ | grep -o '<html[^>]*>'` says who gets in, and `data-rooms` if rooms are open.
3. A picture: `curl -sI "https://www.gameyourshow.com$(curl -s https://www.gameyourshow.com/ | grep -o '/play/_/front-[a-z0-9]*/a/survivor.far.webp' | head -1)"`
   says 200 and `immutable`.
4. On a phone: Save my spot, Sign in, Play the bots, and a friend's code in the first box.

## To take it down

- **The page alone,** in a second, with nobody else noticing:
  `. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play/front.html /opt/gys/current/play/front.off'`. Signed out, gameyourshow.com is the page from
  before it (`/welcome/old`) from the next visit on; `/play` stays. `mv` it back to bring it back.
- **For good:** `FRONT_PAGE = false` in `scripts/play/build.js`, and the next release goes without it.
- **The whole release:** `bash scripts/server/rollback.sh`.

## Changing it

| To | Do |
| --- | --- |
| New shows, dates, casts | `scripts/front/seed-shows.js` (its header), then `casts.py`, `pictures.py --tv`, seed again |
| Football's games to come | `node scripts/front/games-on.js`, with the shows |
| The screens in the phones | "The app's screens in the phones", below |
| Build, look, pack | `node scripts/front/build.js yours --serve=3033`, then `scripts/front/link.js`, `scripts/front/live.js pack`, and commit pictures.json |
| Hold it to its scroll | `scripts/front/walk.js` (an ordinary thumb from top to foot, a still a swipe: one swipe is one beat), `gestures.js` (a finger held, a nudge, a swipe back, the strip, keys, a wheel), `swipes.js` (a computer: no nudge does nothing, nothing stays half way), `work.js` (what a frame asks of a phone) |
| Look at every beat | `scripts/front/beats.js <name> --size=320x568` (or `--reduce`, `--bots`, `--mine=Survivor`): a still of each, what a screen reader's told, and any words cut off or on other words |

Which show leads, what's on now and which sport goes first come from today's date by themselves. **The list wants new shows every six months** (the user):
`node scripts/front/seed-shows.js --check` says when nothing on it is on or about to start.

## The app's screens in the phones

Three parts have a phone with one of the app's own screens in it: the party, the comments, and Or just watch. They're copies of the real screens (`src/front2/kit/screens/*.json`,
their pictures with the page's others as `a/ph/`), so **after a release that changes one of these, they're made again**: `/play` in a game, the watch along, or Home. Nothing
else needs it, and a page with older copies still works.

```
# 1. The party. No app needed: this PC's own rooms (`npm install` in rooms/ once, or WRANGLER=<another checkout's>). About ten minutes: a real game that's long over, as if it were on now
#    (screens/party-game.js), at the app's own waits. Nothing else heavy beside it: a picture that takes long costs somebody their minute to answer.
node scripts/play/build.js --out=.play-screens --rooms=http://localhost:8797
node scripts/front/screens.js party --play=.play-screens

# 2. Home and the watch along: the app itself, on a copy of the database that's only for this (it's written all over). A minute and a half.
node scripts/front/screens/couch.js up            (or `tonight`, where it's up from another day) the made-up couch (AUTH_DATABASE_URL: the copy; --house=<a copy that has Big Brother's rules>)
BASE=http://localhost:<port> node scripts/front/screens.js couch       with the app at BASE on that copy; --only=home or --only=along for one of them

# 3. Look at the sheets it leaves (.ui-atlas/front2/screens/*.jpg: the photo, and the copy as the page draws it), then the page, then pack and commit.
node scripts/front/build.js yours --serve=3035
node scripts/front/live.js pack                   (only what's in the phones changed: pack-screens, and no build of the page)
node --test tests/front-*.test.js
```

It says how much of each copy differs from its photo: 2% or less is right. More on one of the party's means only that the photo was taken a moment after the copy: look.
Only boxes, words, drawings and how they look are kept, and `tests/front-screens.test.js` holds them to that (no address, id, account or script). If a screen's own
marks change (`data-mid-answer`, `data-you-bar`, "Join Sam"), the script says what it was waiting for: `screens/party.js` and `screens/pages.js` have them.
What the app does between two moments of a question (a chip thrown and landing, the tag, the side that wasn't swept off, the count going on) is played again over the copies by
`src/front2/kit/table-moves.js`, on both pages.
`a/ph/party.json` and `couch.json` (28 KB) are asked for once the first screen's up, and `friends.json` only on a computer; the page itself is 80 KB, as it was.

## The door of /play

Its two phones have the app's screens in them too (`src/play/landing/screens/*.json`), each by itself, at a phone's own shape and cut two thirds down. Their pictures are in the same folder on
the PC that builds releases, on a list of their own (`src/play/landing/pictures.json`); `live.js check` and every build hold them to it. **After a release that changes a watch along or the party's
screen:**

```
node scripts/play/build.js --out=.play-screens --rooms=http://localhost:8797
node scripts/front/screens.js door-nfl --play=.play-screens                      the party (ten minutes)
BASE=http://localhost:<port> node scripts/front/screens.js door-survivor         and -challenge, -house, -traitors, -nba, -mlb, -nhl: the app at BASE on a copy that's only for this
                                                                                 (scripts/front/screens/couch.js up, then door.js up)
node scripts/front/live.js pack-door                                             then commit what it wrote and the list
node scripts/dev-test/door-looks.js --dir=<a build> --state=all --out=<folder>   every state it can be in; --w=412,390x664,360x640,320x568 for the sizes
node scripts/dev-test/door-weigh.js <a build> <the last release's play folder>   what it costs a slow phone, beside the one before
```

**Coming up**, under today's games, is `/api/party/shows` (`src/lib/server/party-shows.ts`): this week's competition and reality off the daily listings, and the seasons that start within six weeks,
ours or on `src/front2/shows.json`, the best known first by its place on that list. Its posters go in every build as `/play/a/tv/<key>-poster.webp`. A list that isn't kept up has fewer of them.

## Checks

On what's packed in `src/front2/pictures.json`, 2026-12-23:

| Check | What it said |
| --- | --- |
| `check-front-page.js` | All as it should be: every door, the box, somebody coming back, who gets in (three ways), rooms shut and open, no JavaScript, a shared link, no cookie, nothing asked of anybody but itself and ESPN |
| `check-front-page.js --app` | All right against a dev server earlier the same day (doors, pictures, an invitation, signed in to Home). **A built release is still to try** |
| `tests/front-*.test.js` | 27 of 27: the points are the rulebooks' own, every typed idea is a game the app's validator passes, the dates, the codes |
| `swipes.js` | 412 by 915, 390 by 844, 360 by 640: nothing left half way, no swipe that does nothing |
| `work.js`, a phone four times slower than this PC | 6 to 14 ms a frame in every part (16.7 is sixty a second); the slowest is the games part, one frame in twenty over 28 |
| The first opening, slow 4G and four times slower | The whole sentence and its doors in 0.9 to 1.7 seconds, before any code runs; the first show over it once its picture's here |
| golden, blind, rehearsal | Not run: nothing here touches scoring, a rulebook or a result |

On the five parts drawn again and one swipe a page ([design-round/front-page-2.md](design-round/front-page-2.md), its last part), 2026-12-24, branch `front-3`:

| Check | What it said |
| --- | --- |
| `walk.js`, 412 by 826: a thumb at 0.45, 1.1 and 2.4 px a millisecond, a third of the screen a swipe; back up; the address bar going and coming | 24 swipes to the end each time, each one beat, none between two. What's read stands still 0.75 s after the thumb's gone. (Before: 41, 20 of them off their mark) |
| `gestures.js` | A finger that stays down holds it; a nudge, stopped, goes back; a swipe back is one back; two in a hurry are two; the strip's bars are 44 px and land on a part's first beat; one yellow button a screen; Next and Back only while they're focused; arrows, Page Down, space, Home, End; a wheel's notch is never more than one beat |
| `beats.js`: 412 by 826, 390 by 664, 320 by 568, 1280 by 800; less motion; somebody's own show, a sport, one nobody's heard of; rooms shut and open | All 25 whole: no word cut, behind a bar or on another; each said once to a screen reader |
| `check-front-page.js` | All as it should be. `lift` is new: the first screen lifting by itself used to move Save my spot from under a finger that was tapping it |
| `tests/front-*.test.js`; `count-games.js --over=5000` | 27 of 27; still more than 5,000 |

With the phones in it, and competition and reality shows first, 2026-12-26, branch `front-phones`:

| Check | What it said |
| --- | --- |
| `beats.js`: 412 by 760, 360 by 640, and 412 by 760 with less motion | Nothing wrong: nothing cut, covered or on another. (At 360 a half in a score touched the next face, from before this; it's clear now) |
| `check-front-page.js` | All 51 as they should be, with rooms shut and open |
| `tests/front-*.test.js` | 41 of 41 |

## Not covered

- **A real phone, but the user's own** in Claude's frame. The checks are Chromium's.
- **A built release** hasn't been tried with it: the build in Docker is the main session's.
