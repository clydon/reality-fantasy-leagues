# The front page, and a new person's first evening

> It goes live with settings and one fix as release 4.3: [RELEASE-4.3.md](RELEASE-4.3.md). This page is the front door's own, on 4.1.

Branch `front-door` (folder `C:\Users\conor\rfl-release`), over release 4.1. **No migration, no setting, no new account, no DNS, no change to Caddy's
file.** The release is the main session's, on the user's word ([DEPLOY.md](DEPLOY.md)). How it's made and what was decided:
[PLAN-front-door.md](PLAN-front-door.md).

**It needs release 4.1's Caddy rule for /play in place first** ([RELEASE-PLAY.md](RELEASE-PLAY.md), step 2): the page's code, fonts and pictures are
/play's own folder. Without the rule the app hands those files out itself, so the page still works, but every file a stranger loads is then the app's to serve.

## What changes for people

### gameyourshow.com, signed out

- **Signed out, gameyourshow.com is a question to answer,** not a pitch: Broncos at Raiders, two minutes to halftime, a touchdown before the
  half? The drive plays out, the points come or go, and Keep playing opens /play at that very play. Then who goes home on a night of Survivor 49,
  two friends an episode apart with nobody spoiled, and the doors: play now, start with your friends, a code, Sign in, and one address for a stream.
- **What it replaces:** the page at / (the classic one, with the five-minute tour) and the one at /welcome. Both are kept in the code, at
  /welcome/old, for development only.
- **Signed in, nothing changes.** Somebody whose sign-in has run out gets Sign in, as before; on a phone that's never
  opened today's design, the loading screen for a moment, then the front page.
- **A link sent in a text** shows the page's own first screen, and so does every page of the app that had no picture of its own (a couch's invite
  keeps its words). It was a yellow line on plum: "Draft, score and trash-talk your reality TV fantasy league".
- **What it says happens after signing up** is read from the desk's Who gets in, at most half a minute behind it. While there's a list, Play now
  leads the doors; when it's open to everyone, Start with your friends does.

### Somebody new

- **Three questions, any of them skippable, each kept as it's answered:** what they watch and how far they are in each, who they are (a name and an
  animal, the ones they had at /play), who they watch with (a link to send, a code to read out, a friend's code, or just them). Put the phone down
  and it goes on from there on any other.
- **An invite** says what each of the couch's games has you do and how many are playing; once in, there's one thing to press.
- **Somebody waiting to be let in** is told there's a list before they start, how they'll hear, and has a game to play meanwhile.
- **Home asks the one next thing** (what they watch, who with, a game) while it's still filling up, and stops once it's done or put away.
- **The tour doesn't start by itself any more.** It's still behind your picture.
- **People already here:** nobody's sent through any of it. Somebody on no couch, or on a couch with no game going, sees the one next thing on Home.

## Before it goes

`node scripts/play/build.js && node scripts/dev-test/check-front.js && node scripts/dev-test/check-play-alone.js` (about 3 and 7 minutes), then
`node --test tests/front-door.test.js tests/play-alone.test.js`. The release tried here first (DEPLOY.md, "A release tried here"), since it touches `/`:
`node scripts/dev-test/check-front.js --only=app --app=http://127.0.0.1:3142`, and sign in and out once.

## To put it live

1. `bash scripts/server/release.sh`, from this folder.
2. Look, signed out (a private window): `curl -s https://www.gameyourshow.com/ | grep -o 'data-signups="[a-z]*"'` says who gets in as the desk has it.
   The page on a phone: tap Yes, then Keep playing. Then Sign in.
3. `curl -sI https://www.gameyourshow.com/play/a/link.jpg` says 200: the picture links show.

## To take it down

**Down since 2026-12-23** (the user, that morning, until there's another they've picked), and no release brings it back by itself: `FRONT_PAGE` in `scripts/play/build.js` is the
one switch. With it off, `/play` is in the release and the front page isn't, and gameyourshow.com signed out is `/welcome/old`. To look at it: `node scripts/play/build.js --front`.

- **The page alone,** in a second, with nobody else noticing: `. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play/front.html /opt/gys/current/play/front.off'`.
  gameyourshow.com is the page that was at /welcome from the next visit on; /play stays. `mv` it back to bring it back.
- **The release:** `bash scripts/server/rollback.sh`.

## Checks

Run on this PC, December 23, on the production build with a local database (`rfl_front_door`):

| Check | Came to |
|---|---|
| `check-front.js`, its 14 parts, and `--app` against `next start` | all right. Painted in 0.87 to 1.3 s on slow 4G and a quarter of this processor, with the PC busy |
| `check-play-alone.js`, all of it | 232 right |
| `first-evening-walk.js`: alone, invited, from /play, waiting, only watches | all right on the production build at 390; alone and invited at 320 by 667 too |
| Sign in and out | / is the front page, Sign in goes to Home, / then goes to Home, signing out is the front page again |
| `npm test` | 3,963 of 3,966 passed, 2 skipped; the one that failed was a tour step's own expectation, put right and passing |
| `tsc`, eslint with the style baseline | clean |

**The build fetches three cast photos** from TMDB (where the app's own come from), so they aren't blurry; it says so if it couldn't, and
`check-front.js --only=age` fails then. Build again before releasing if it does.

## Not covered

- **A real iPhone and a real Android.** Only Chromium was used.
- **Who the first strangers are.** Nothing counts visits: the page asks our server for itself and nothing else. The app's own log has each `/`.

## When its football is old

The question's game and its colours are picked by a rule, not by hand: `node scripts/play/pick-drive.js` lists the last three weeks' games that fit it
(about three in a hundred do) and `--keep` keeps the best; then `node scripts/play/build.js`, `node scripts/play/link-picture.js`, and build again.
Its date is on the page, so an old one is honest, but `check-front.js` says so once it's four months old. The Survivor night doesn't age: it was
picked for being over a year old, with three people who got votes and nobody unanimous.
