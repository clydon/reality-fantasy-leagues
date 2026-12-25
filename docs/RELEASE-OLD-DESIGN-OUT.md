# The old design comes out

Built 2026-12-23 on branch `old-design-out` (folder `C:\Users\conor\rfl-redesign`), with release 5 as it's live and the arrivals alert joined in, and the clean-up
([DEAD-CODE.md](DEAD-CODE.md)), which goes up with it. **No migration of its own** (0505 is the arrivals alert's), no setting, no DNS.

## In ten lines

1. **The old design is gone for good:** its 48 pages, everything on them, and the server's half that only it used. Nobody has a switch back to it any more.
2. **An old link still works.** A bookmark, an old notification or a link in a message opens the page that does that job now: Episode 7 opens Episode 7, the scoreboard opens the
   game, your settings open your settings. Where nobody can tell which game it meant, it opens Home. Signed out, it asks you to sign in and then takes you there.
3. **A phone with an old page still open** is brought to the new one by itself, or by the next thing tapped; the worst it can say is "Reload the page to carry on."
4. **Every page is lighter:** about 137 KB less code to fetch on Home, Tonight and a game's page (zipped; 400 KB once it's unpacked), 46 KB less to sign in, 23 KB less on the front page.
5. **And quicker on a phone:** on a slow phone and a slow connection, the front page's first words come half a second sooner, sign-in's 0.4 s, and Home and a game's page are all there 0.4 to 1 s sooner.
6. **One leak is closed, both ways in.** The old design's server would hand anybody in a game everything in it, results they hadn't watched included, if they knew how to ask;
   and saving a move could bring the same back with it, though no screen showed it. Now a save only says it's saved.
7. **Sharing a team is held back.** The only way onto somebody's team was the old design's invite by name, so Start a game no longer offers "Share a team" until there's a way
   on from the couch (BACKLOG 800). A game that already has one plays on.
8. **Starting late from an episode in the middle, or in a game that's in stages,** has no page now. On the couch's page you start from the next episode, or catch up from the game's first (BACKLOG 801).
9. **Three invites by name from before October 12** can't be answered any more. The couch's link does that job.
10. **Nothing anybody did is lost.** No column or table is dropped. The code is some 47,000 lines smaller.

## How it goes up

As any release ([DEPLOY.md](DEPLOY.md)): `bash scripts/server/release.sh` from the commit. Two things happen once, by themselves:

- **Every kept card is made again** (the engine's files are part of what they're kept by): `[cards] warmed after the start` says how many. The first look at a game may be a beat slower.
- **Home's kept page on each phone** is fetched fresh once (its shape's number went up: a move no longer carries an old page's address).

**Look, the day it goes up:** the server's log for `/was/` (an old address opened, and by whom it's worth knowing) and for a 404 under `/api/` (a page still open from before).

**To take it back:** put the release before it back as DEPLOY.md says. The database is the same for both. A phone that got the new service worker keeps it until the older one is
fetched; it does nothing on the older release but reload an old design's page once, so if the old design really has to come back for people to use, take that out of `public/sw.js` too.

## Where an old address goes

`src/lib/old-addresses.ts` says it, `src/app/was/[...path]/route.ts` knows who's asking. All of them are "for now" forwards, since the same address goes elsewhere once you sign in or play
on another show; only `/dashboard`, which was only ever Home, is a permanent one.

| Old | Now |
|---|---|
| `/` with a game named | that game's page (`/` alone: Home, or the front page signed out) |
| `/episodes`, `/episodes/7` | the show's Episodes, on that episode; its research, for whoever runs a game: Backstage's results |
| `/reveal/7` | that episode's reveal |
| `/lineup`, `/pick`, `/team`, `/scoreboard` (and one player's) | the game's page (side by side with that player) |
| `/draft`, `/waivers`, `/mid-season` | the draft room, Waivers |
| `/cast`, `/research`, `/chat` | Castaways, its stats, Chat |
| `/setup` and its pages | Backstage and its rules, for whoever runs the game; the game's page for a player |
| `/late-join` | the show |
| `/account`, `/sign-in`, `/new-league`, `/reports` | Settings, Sign in, Start a game, the desk's Reports (Home for anyone but an admin) |

With no game named it's yours when you play on one show, and Home when you play on several.

## Tried

On the code as it will go up: this branch with release 5 as it's live (152fdc7d1) and the arrivals alert in it, beside what's live, on a local copy of the December 22 backup or on made-up couches.

- **Every read the app makes, for everybody on the couch:** some 750 addresses each, as they stand and again with everyone two episodes back: 4,494 answers, the same word for word as
  what's live but for two things. The new alert's own switch is on the list of notifications, and one season's Episodes makes up new ids at each read on both (BACKLOG 805).
- **Every page as each of the three sees it,** dot for dot beside what's live (Home, and Tonight, Games, Episodes, Castaways, Chat and a game of three shows each): the same, but for GIFs
  caught at another moment and a count of players that grows as they load.
- **Every old address,** at 390 px, signed out and as each person: 156 landings, each where the table above says, drawn, with no error; and 234 on a made-up couch.
- **A page left open while the release goes up:** the old scoreboard, an episode and its chat each move to their new page by themselves; its Episodes tapped goes Home; Home and a game's page
  from before stay where they are and carry on.
- **The package itself** (`build.sh`, started by `try-release.sh`): 41.7 MB, where the live one is 97.6 (most of that is the clean-up's, which goes up with this). Every screen on a made-up
  couch at 390 px, invites and joining, and eleven checks of the desk: the desk's and the couches'
  say of it what they say of the live package, check for check (some fail on both: the dates of these holidays, a bot that isn't here, a test database full of old shows).
- **Signing in and out, a new account, a password link opened on a phone, an address that isn't there, the installed app reopened and its back** (43, 9 and 24 checks), **a new person's first evening**, six
  ways, and **/play** (232).
- **Notifications, each kind, sent for real to a stand-in and tapped:** 167 checks; each opens its page.
- **What a page weighs and how long it takes:** `page-weight.js`, against what's live. The times move from run to run (Tonight was 1 s sooner in one, 3.5 in another); the weights don't.
- **The golden replays** against what's live: Survivor 49, The Traitors 4 and The Challenge 41, 74 games, 9,548 reads, every one the same.
- **Joined with 5.1 to 5.4 (7 PM):** the unit set (4,430) and the types. Lint isn't clean, on live or here: some 7,300 of one rule about `require` in plain Node scripts and tests,
  and in the app's own code one error, which live has too, and twenty warnings. On the join with 5.3, every address under `/api` that a screen, a check or a tool names, against the routes that are
  there (none is missing); and `dead-code.js` before the join and after. It found the second way into the leak above: fourteen moves answered with the whole game
  (`saved` in `api-route.ts` now, and a test that no route does it again).

- **Joined with 5.5, as it's live (dfb280ec4, December 23, 11 PM):** the unit set (4,445) and the types; the golden replays again (74 games, 9,548 reads, the same); what a save answers
  (`check-saved.js`, 34); every page as each of the three, with the NFL, a matchup, its live view, a watch along started and Settings (`release-walk.js`, 59, and the same on 5.5); a page left
  open from 5.5 (9); the old addresses (156); and Home and six pages of three shows beside 5.5: the same words on every one, and the same pictures but for GIFs. The package is 49 MB where 5.5's is 105.
- **The front page:** every door, and with `play/front.html` moved aside `/` is `/welcome/old`.
- **One thing that isn't as it was:** a sign-in that has run out goes to Sign in on every phone. It used to on a phone that had used the newer design; one that hadn't got the front page.

## Not tried

- **On 5.5's join, till after it's up:** the older checks of a draft's groups, keepers, teams, the market and joining late, added moments' own check, and the arrivals alert's (it needs a dev server).
- **A real iPhone.** The page left open was tried in Chrome; an iPhone looks for a new service worker when the app is opened again or a notification comes, and until then it says "Reload the page to carry on."
- **The password link by real email:** the link was opened, the sending wasn't.
- **`blind.js` and `season-forward.js`:** nothing that writes a rulebook, reads a schedule or settles a result changed.

## For whoever joins branches

- **Release 5 and `arrivals` are in.** `src/components` is gone whole, `/api/me` has no `ui` and no list of games, and an address that isn't there is an ordinary `app/not-found.tsx`.
- **`tests/fixtures/kept-shapes.json` clashes:** take either side, then `node scripts/kept-shapes.js --write`.
- **`public/sw.js` is at v7.** A branch that changes it goes past that. In `push-core.js` the types are a plain set (`TYPE_IDS`), a notification has one address (`next`), and `NEW_ONLY` in `moments.js` is gone.
- **An import from `@/components/…`:** `motion`, `motion-features`, `use-sheet-swipe` and `caption-plate` are in `@/new/ui/`; `landing/showcase.json` is `src/new/welcome/showcase.json` (`rooms` and
  `guests` import it); `waivers-words` is `@/lib/game/waiver-sentences`.
- **A check that drove a game by the old routes** (`/api/leagues/<id>/state`, `/draft/pick`, `/waivers/process`…) does it with `scripts/dev-test/game-ways.js`.
