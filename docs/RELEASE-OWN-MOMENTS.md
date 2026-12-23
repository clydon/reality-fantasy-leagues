# A moment you add is one our AI looks up

- **Add a moment when you start a game, or on a show's rules, and our AI looks for it after every episode,** as it already did for one you type into a game. Pick once an episode or every time it happens, give it points, and it's in.
- **A minute later the moment says what to expect** (on the show's rules): "Our AI looks for it each episode", or "Recaps rarely mention this. Keep it, and say so yourself when you see it", with better words to tap where there are some.
- **On the episode's page it says what our AI found, with Fix it.** One person's word puts it right; whoever runs the games has the last one.
- **Where our AI couldn't tell, it asks you there,** and nobody scores for it till someone says.
- **Only your couch sees yours.** A sport's own moments are still yours to say: our AI reads no recaps of a game.

## To put it live

Branch `own-moments` (folder `C:\Users\conor\rfl-r3`), over release 5 (`152fdc7d1`). `bash scripts/server/release.sh`. **One migration, 0506; it only adds two tables**, which the release before reads nothing of. No setting, no DNS, nothing in Caddy's file.

Production's copy of December 23 has no couch with rules of its own and no moment a couch has answered, so nothing there changes the day it goes live. One added the old way would stay the couch's word, with "Let our AI look for it" on it.

## What it asks of our bot

One short question as a moment is added. Then one after each episode's full results, for every couch's moments on that season together (the same moment asked once), and one an episode for a couch on a season that's over, as somebody gets to it. A season with none costs one small read. It goes through our bot (`askBot`), never the site's own API keys. The desk's AI use lists them as "A couch's own moments".

## Checks

`tests/own-looks.test.js`; `scripts/dev-test/check-own-looks.js` (every door, yes, no and can't tell, the points, a person's word, a bot that's down); `own-looks-shots.js` (the screens at 390, and that none says the couch answers, votes or confirms); `check-new-ours.js` and `check-own-moments.js`, brought up to it. How it works: the top of `src/lib/server/own-looks.ts`.
