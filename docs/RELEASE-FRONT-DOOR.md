# The front page, gameyourshow.com for somebody who isn't signed in

Branch `front-door` (folder `C:\Users\conor\rfl-release`), over release 4.1. **No migration, no setting, no new account, no DNS, no change to Caddy's
file.** The release is the main session's, on the user's word ([DEPLOY.md](DEPLOY.md)). How it's made and what was decided:
[PLAN-front-door.md](PLAN-front-door.md).

**It needs release 4.1's Caddy rule for /play in place first** ([RELEASE-PLAY.md](RELEASE-PLAY.md), step 2): the page's code, fonts and pictures are
/play's own folder. Without the rule the app hands those files out itself, so the page still works, but every file a stranger loads is then the app's to serve.

## What changes for people

- **Signed out, gameyourshow.com is a question to answer,** not a pitch: Broncos at Raiders, two minutes to halftime, a touchdown before the
  half? The drive plays out, the points come or go, and Keep playing opens /play at that very play. Then who goes home on a night of Survivor 49,
  two friends an episode apart with nobody spoiled, and the doors: play now, start with your friends, a code, Sign in.
- **What it replaces:** the page at / (the classic one, with the five-minute tour) and the one at /welcome. Both are kept in the code, at
  /welcome/old, for development only.
- **Signed in, nothing changes.** Somebody whose sign-in has run out gets the app's loading screen for a moment, then the front page.
- **A link sent in a text** shows the page's own first screen, and so does every page of the app that had no picture of its own (a couch's invite
  keeps its words). It was a yellow line on plum: "Draft, score and trash-talk your reality TV fantasy league".
- **What it says happens after signing up** is read from the desk's Who gets in, at most half a minute behind it. While there's a list, Play now
  leads the doors; when it's open to everyone, Start with your friends does.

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

- **The page alone,** in a second, with nobody else noticing: `. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play/front.html /opt/gys/current/play/front.off'`.
  gameyourshow.com is the page that was at /welcome from the next visit on; /play stays. `mv` it back to bring it back.
- **The release:** `bash scripts/server/rollback.sh`.

## Checks

*(filled in below as each is run)*

## Not covered

- **A real iPhone and a real Android.** Only Chromium was used.
- **Who the first strangers are.** Nothing counts visits: the page asks our server for itself and nothing else. The app's own log has each `/`.

## When its football is old

The question's game and its colours are picked by a rule, not by hand: `node scripts/play/pick-drive.js` lists the last three weeks' games that fit it
(about three in a hundred do) and `--keep` keeps the best; then `node scripts/play/build.js`, `node scripts/play/link-picture.js`, and build again.
Its date is on the page, so an old one is honest, but `check-front.js` says so once it's four months old. The Survivor night doesn't age: it was
picked for being over a year old, with three people who got votes and nobody unanimous.
