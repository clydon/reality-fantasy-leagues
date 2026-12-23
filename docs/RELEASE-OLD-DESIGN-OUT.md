# The old design comes out

Built 2026-12-23 on branch `old-design-out` (folder `C:\Users\conor\rfl-redesign`). It goes live **after release 5, never with it**. No migration, no setting, no DNS.

## In ten lines

1. **The old design is gone for good:** its 48 pages, everything on them, and the server's half that only it used. Nobody has a switch back to it any more.
2. **An old link still works.** A bookmark, an old notification or a link in a message opens the page that does that job now: Episode 7 opens Episode 7, the scoreboard opens the
   game, your settings open your settings. Where nobody can tell which game it meant, it opens Home. Signed out, it asks you to sign in and then takes you there.
3. **A phone with an old page still open** is brought to the new one by itself, or by the next thing tapped; the worst it can say is "Reload the page to carry on."
4. **Every page is lighter:** about 117 KB less code to fetch on Home, Tonight and a game's page (zipped; 350 KB once it's unpacked), 28 KB less on the front page.
5. **And quicker on a phone:** on a slow phone and a slow connection, Home and Tonight are all there about a second sooner, the front page's first words 0.4 s sooner.
6. **One leak is closed.** The old design's server would hand anybody in a game everything in it, results they hadn't watched included, if they knew how to ask. That's gone.
7. **Sharing a team is held back.** The only way onto somebody's team was the old design's invite by name, so Start a game no longer offers "Share a team" until there's a way
   on from the couch (BACKLOG 800). A game that already has one plays on.
8. **Starting late in a game that's in stages** has no page now (an ordinary late start does, on the couch's page). Nobody has ever done it on the site (BACKLOG 801).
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

Before release 5 was joined, on a local copy of the December 22 backup, the build before (54f381e39) beside this one:

- **Every read the app makes, for everybody on it:** 749 addresses for each of nine accounts, then again for the three on the couch with everyone's mark two episodes back:
  8,988 answers, the same word for word, but for one season's Episodes, whose faces have a new made-up id at every read on both builds (BACKLOG 805).
- **Every old address,** on a phone's size, signed out and as each person who plays (`check-old-addresses.js`): each lands where the table above says, drawn, with no error.
- **A page left open while the release goes up** (`check-stale-tab.js`): the old design's scoreboard, an episode and its chat move to their new pages by themselves; its Episodes tapped goes
  Home; the app's own pages stay where they are and carry on.
- **What a page weighs and how long it takes** (`page-weight.js`, the middle of five loads each).

## Not tried

To be said once release 5 is joined and the checks on the joined code have run.

## For whoever joins branches

- **Release 5's tip** (`release-5` at 0cb823498, tried with `git merge-tree`): `auth-gate.tsx`, `login-screen.tsx` and `last-page.ts` stay deleted. next.config.ts: keep this side's `redirects` and add
  release 5's `/forgot-password` line to them (`globalNotFound` is BACKLOG 699's to undo). routes.ts: this side, with `"/reset-password"` added to the prefixes. HOSTING.md: both entries.
  `tests/fixtures/kept-shapes.json`: `node scripts/kept-shapes.js --write`. Then: `src/new/welcome/password.tsx` says `me.user.ui !== "new" ? "/" : paths.home`, which is `paths.home` now
  (`/api/me` has no `ui`), and `src/components` has nothing left that anybody uses: delete `auth/front-door.tsx` and `auth/wordmark.tsx`.
- **`arrivals`:** `public/sw.js` says v6 there and v7 here: keep both halves and v7 or later. In `push-core.js` the types are a plain set
  (`TYPE_IDS`: add `arrival`; no label or sample), a notification has one address (`next`), and `NEW_ONLY` in `moments.js` is gone.
- **An import from `@/components/…`:** `motion`, `motion-features`, `use-sheet-swipe` and `caption-plate` are in `@/new/ui/`; `landing/showcase.json` is `src/new/welcome/showcase.json` (`rooms` and
  `guests` import it); `waivers-words` is `@/lib/game/waiver-sentences`.
- **A check that drove a game by the old routes** (`/api/leagues/<id>/state`, `/draft/pick`, `/waivers/process`…) does it with `scripts/dev-test/game-ways.js`.
