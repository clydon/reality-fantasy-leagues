# Handoff: where things stand (for a fresh session)

**Read in this order:** this page, then [BACKLOG.md](BACKLOG.md) (everything open; the list for Thursday, at its top, is the newest and in the user's words), then the plan named for your work
([PLANS.md](PLANS.md) lists every plan and where it stands; [HOSTING.md](HOSTING.md)'s changelog says what each release carried).
[DEPLOY.md](DEPLOY.md) is how a release is made and what to do when something's wrong. `README.md` is the map of the code. `CLAUDE.md` and `AGENTS.md` hold the standing rules.

**Keep this page short.** It has five lists: live, in flight, next, production, working conventions. Update them in place: one to three lines an entry, build notes in the plan, and what's old moved to the archive.

**A section something cites that isn't here** (the release checklist, the redesign and its sessions, "One matchup, made your way", Casual first, the old "Next") is in
[archive/HANDOFF-log-2026-12-31.md](archive/HANDOFF-log-2026-12-31.md), word for word, under the same name; before November 19, 2026, in
[archive/HANDOFF-log-2026-11-19.md](archive/HANDOFF-log-2026-11-19.md). Both are history: never act on a "waits on" or "not merged" there.

The product side, without code: the [User Manual & Product Guide](https://claude.ai/code/artifact/cf6a3dd3-ecd3-4d80-88ea-d71b925a2042). It isn't updated by itself.

---

## Live (production = release 5.81, 1437a7be3, January 2, 2027, 12:45 AM ET)

Newest first. The plan or archive section named holds the detail.
- **The watch along: live whole since 5.81, January 2, 2027; where you are since 5.80** (`src/new/show/watch-along.tsx`, `src/new/watch/`: `score.tsx` the faces at the foot, `night.tsx` your games; `src/lib/game/tv-clock.ts` the clock, `two-copies.ts` what two people are to each other, `watch-along.ts` where the crowd's talk falls; migrations 0590 to 0593; `scripts/dev-test/foot-score-walk.js`, `watch-where-look.js`, `watch-evening.js`, `tv-clock-nights.js`, `check-two-copies.js`, `ads-hold.js`, `too-late-look.js`; docs/design-round/watch-along-one-spec.md; 1146, 1229, 1230, 1247, 1248).
  - *Left:* a public room's game on the same page (`public-watch`); football seen only on a recorded game, so the first real one is watched; a message over the faces hides a card opened in the page's first seconds; then learning where a show's ads are.
- **The reveal, a list of your games and a card each: live since 5.78, January 1, 2027** (`src/new/show/night/`, `src/lib/game/reveal-cards.ts`, `src/lib/server/reveal-cards.ts`; `scripts/dev-test/check-night.js`, `reveal-kinds.js`, `reveal-copy.js`; docs/design-round/reveal-and-bets-spec.md; 1154, 1178, 1214, 1217).
  - *Left:* sports, head to head and a finale's winners keep their older slides; on a 640 px tall phone several bets slide under the numbers.
- **Asking in a couch's football watch along: live since 5.78** (`src/new/sports/midgame/couch-ask.tsx`, `asks.ts`, migration 0580; `tests/couch-asks.test.js`; 1212, and what's left 1242).
- **Salary cap, three people for $100: live since 5.78** (`src/new/show/cap/` and `src/lib/game/start-gallery/bases.json` `cap`; `POST /api/leagues/<id>/cap`; `scripts/dev-test/cap-season.js`, `cap-game.js`; docs/design-round/salary-cap-spec.md; 1113, 1213, 1216, and what's left 1243).
- **Take a sip, one plain list: live since 5.78** (`src/new/sip/`, `src/lib/server/sip.ts`, migration 0585; docs/design-round/take-a-sip-list-spec.md; 1130). *Later:* a migration can drop `sip_taps` and the old columns `cards`, `sat_out` and `again`.
- **Basketball and hockey in rooms and playing alone: live since 5.78** (`src/lib/sports/ask-breaks.ts`, `ask-basketball.ts`, `ask-hockey.ts`, `pace-breaks.ts`, `src/play/sports.ts`, `break-log.tsx`; `scripts/dev-test/room-game.js` walks a whole game in a room; docs/design-round/other-sports-questions-spec.md; 1212). *Left:* baseball, and Ask for them on a couch.
- **What each kind of show leads with: live since 5.78** (`src/lib/game/start-gallery/leads.js`; `scripts/dev-test/plays-well.js` measures a kind on real seasons; 1222).
- **Out of a hat, for an award night: live since 5.79, January 1, 2027** (`src/lib/game/awards/hat.js`, `src/lib/server/award-hands.ts`, `src/new/show/ballot/films/`, `src/new/start/films.tsx`; `scripts/dev-test/award-hat.js`, `check-films-gone.js`, `ballot-pages.js`; docs/PLAN-award-shows.md; 1225).
- **Award shows' ballot, Pick the winners: live since 5.77, January 1** (`src/new/show/ballot/`, `src/lib/game/awards/`, `src/lib/server/ballot.ts`; `scripts/dev-test/ballot-copy.js`, `ballot-pages.js`; docs/design-round/award-shows-spec.md; 1223, 1231, 1233). Most right wins; "Long shots pay more" is the maker's other choice; what you leave is guessed for you, drawn a little loose (0.6) so stopping at five never wins more than its share.
  - *To do:* Salary cap with five films, a draft of films; a lock for each award and the watch along (by the Grammys, February 7).
- **Betting pools: chips are the bet, live since 5.77, January 1** (`src/new/show/bets.tsx`, `src/lib/game/chips.ts`, `src/new/ui/chip-tray.tsx`; `scripts/dev-test/check-bets.js`; docs/design-round/reveal-and-bets-spec.md; 1135, 1181).
- **Hockey's questions: live since 5.76, January 1** (`src/lib/sports/ask-pace.ts`, `quick-breaks.ts`, `pace-breaks.ts`; `scripts/dev-test/check-sport-questions.js`; docs/design-round/other-sports-questions-spec.md; 1212). The NHL, in a couch's watch along.
  - *To do:* rooms and playing alone for basketball and hockey; then baseball; later questions' words kept from somebody behind, for all four.
- **Questions anybody can ask, in football rooms: live since 5.76, January 1** (`rooms/src/room.ts`, `src/lib/sports/ask-line.ts`, `ask-words.ts`, `src/new/sports/midgame/ask.tsx`; docs/design-round/football-questions-spec.md; 1212). A sport gets it by adding `asks` to its entry in `ask-pace.ts`.
  - *To do:* in a couch's watch along (piece 3).
- **Somebody forgets an episode and we guess for them: live since 5.76, January 1** (`src/lib/server/guesses.ts`, `GuessLogic` in `state-logic.js`, migration 0570; 1219). New games only, never one with betting. The setting is Somebody forgets, under Advanced.
- **The reveal's end: live since 5.76, January 1** (`src/new/show/reveal-end.tsx`, `pace-revealed.ts`, `src/lib/history-entries.ts`; docs/design-round/reveal-and-bets-spec.md; 1210). The rest of that drawing, and betting's, is being built.
- **Award shows: live since 5.75, January 1** (`src/lib/game/awards/`, `src/lib/server/awards/`; [PLAN-award-shows.md](PLAN-award-shows.md); `scripts/dev-test/award-pictures.js`; 1223). Added like any show; its awards, nominees and their pictures fill in by themselves. Nothing but What happens next? to play on one till the ballot's in.
  - *To do:* the ballot before January 10 (1225, 1231), then the plan's pieces D to L.
- **Basketball's questions: live since 5.75, January 1** (`src/lib/sports/ask-breaks.ts`, `ask-basketball.ts`, `quick-breaks.ts`, `pace-breaks.ts`; docs/design-round/other-sports-questions-spec.md; 1212). In a couch's watch along.
- **What a bet on a show pays, and ties: live since 5.75, January 1** (`src/lib/game/level-split.ts`, `src/lib/server/answer-points.ts`, `does-what`; 1219, 1221, 1222). New games only.
  - *To do:* each episode's winner, what each kind of show leads with, what the "who" questions pay; head to head's half a team.
- **Football's questions: live since 5.74, January 1** (`src/lib/sports/ask-pace.ts`, `ask-football.ts`, `quick-football.ts`, `src/new/sports/midgame/`; docs/design-round/football-questions-spec.md; `scripts/dev-test/table-look.js`, `check-play-alone.js`; 1126, 796, 1125). At every ad break, chips that add up, and an answer you can change till its minute is up. A couch, a room, alone.
  - *To do:* questions anybody can ask, in rooms and on a couch (pieces 2 and 3; 1212).
- **Head to head: live since 5.74, January 1** (`src/lib/game/h2h/`, `src/new/show/matchup/`; docs/design-round/h2h-spec.md; `scripts/dev-test/h2h-world.js`, `h2h-page.js`; 1163, 1164, 1176, 1201).
  - *To do:* a sport's "The season" has its older table; head to heads that aren't two lineups keep their older page; nobody's starters shown before you've started yours in the other games with lineups (goes with the watch along).
- **Start a game, by what a show has: live since 5.74, January 1** (`src/lib/game/start-gallery/menu.js`, `wall-kinds.ts`; 1219, 1221, 1222). New games only. *Being built:* no merge, teams, ties, what each kind of show leads with.
- **Nothing told early between friends: live since 5.73, January 1** (`src/lib/game/two-copies.ts`, `src/lib/server/whose-copy.ts`; `tests/two-copies.test.js`). What somebody says at a minute of their copy comes out on yours once yours has surely passed it. A game doesn't say it went to overtime before you get there. Somebody who never said whether theirs has ads still goes by the minute; the new watch along's one question ends that (1218).
- **The captain: live since 5.73, January 1, and off unless added** (`src/new/ui/captain.tsx`, `tests/captain.test.js`; 1186, 1215). In any team two people can share, from Extras. Not in lobbies. *To do:* the x2 on the "Replace" card's team line and on the Games tab's small faces.
- **Reddit's comments are there as you come in: live since 5.72, December 31** (`src/new/data.ts`, `src/lib/server/reddit.ts`, `reddit-place.ts`; `scripts/dev-test/check-talk-join.js`, with `fake-reddit.js`). Joining part way, rejoining and jumping open on the newest up to your moment, and the start opens on what was said before it. Only comments from before the start, never a thread about spoilers or predictions.
- **The football field: live since 5.72, December 31** (`src/new/sports/score-clock.tsx`, `field-words.js`, `field-play.ts`, `field-motion.js`; docs/design-round/field-down-spec.md; `scripts/dev-test/field-look.js`). The down by the clock, a word painted for every play, each logo on tonight's color.
  - *Done January 1:* the couch's own football logos without their squares (54 pictures, put in through a clipboard window).
- **Who hears about something, and phones that stopped hearing anything: live since 5.71, December 31** (`src/lib/server/who-hears.ts`, `src/lib/push-client.ts`). One rule says who's told when somebody makes something on a show: whoever follows it or plays on it, never somebody behind that episode. A phone that signed up before the December 17 move signs itself up again when the app's opened.
- **The watch along's clock, start and end: live since 5.70, December 31.** The length somebody types is their clock's, going back hides what's after it again, and the end leaves them where they are. One watch along for the couch and the public is being drawn (1146 and the nine with it).
- **Results that can't be true wait: live since 5.68, December 31** (`src/lib/game/results-sanity.js`, `-rules.js`; `src/lib/server/results-odd.ts`). The rules are about a contest and a vote, never about a show. What it doesn't do yet is under 1173 in BACKLOG.md.
- **A show's points are twice as big, and Survivor's finish is chosen by hand: live since 5.67, December 31** (`src/lib/game/formats/scale.js`, migration 0559). One place says how big a show's points are; what's kept says which size it's in (`points_scale`), so nothing's doubled twice. A number a person chose for good is marked (`momentNotes.fixed`) and no pass moves it. Survivor's are, on every season's list, since 5.69 (`0560_survivor_worked_out.sql`): the next known show is one file like it, BACKLOG 1183. An advantage pays for what it did, read from the votes.
- **What moments are worth: live since 5.64, December 30** (`src/lib/game/formats/moment-worth.js`, `src/lib/server/follow-prices.ts`, `db/prices.js`). Our own moments have set prices and an AI prices only what it adds; rarity is counted from results; points go by the person's own side where roles are secret; what always comes together is priced as one. The user's rule: every different fact kept, the same fact never twice, then judge the points. What's left: BACKLOG 1168.
- **Votes that can't be true aren't taken in, and one thing that happens scores once: live since 5.62, December 30** (`src/lib/game/formats/votes.js`, `for-all.js`, `rulebook-research.js`; `scripts/dev-test/vote-checks.js`, `moment-pairs.js`, `season-standings.js`). The Traitors Australia 3 put right by 0556. Score it offers a show's exits by its own names, and asks which where there are several.
  - *One thing that kept everybody safe* (5.63): the episode ask says whether it was one for all or one each, and it's held back as unknown unless each got one. Right on ChatGPT three times out of three.
- **"Play live" at the top of Games, and the front page tidied: live since 5.61, December 28** (`src/new/play/play-live.tsx`, `src/lib/server/playing-now.ts`, `src/lib/lobbies.ts`). One line, how many real people are playing now, which opens the front page; then a sideways row of open lobbies. On the front page: each show's name and season under its picture, tonight's time on it (red LIVE while it's on), the two teams on Live calls. The user: "We just need a how many people are playing (and it links to the homepage), then scrolling tiles to open lobbies?"
  - *The dots:* a faint one along the foot of Join for each real person in a lobby, four at the most, on both pages. Nothing says what they are, on purpose ("something you only know.. if you know").
  - *Never seen with something really on:* the red LIVE.
  - *Loose ends:* BACKLOG 1110.
- **The front page opens onto lobbies, and anybody plays with no account: live since 5.60, December 28** ([PLAN-lobbies.md](PLAN-lobbies.md); [RELEASE-LOBBIES.md](RELEASE-LOBBIES.md) has both switches; `src/new/lobbies/`, `src/lib/server/show-lobbies.ts`, `guests.ts`; `scripts/dev-test/look-lobbies.js`, `lobby-play.js`, `check-lobbies-spoil.js`). The user: "I want this to feel almost like a video game lobby selector".
  - *What there is:* a show's page of lobbies by episode, each with its air date; Watch along, What happens next?, Fantasy Pick 3, Elimination pool; ten to a lobby, bots giving way; private ones by four letters; picking with the season's stats; how you did as the episode ends; Keep my score; taking a comment down for everybody.
  - *Next week:* the email, longer lobbies, betting pool and trivia, football from kickoff, loading a show with your own ChatGPT (drawn).
- **Where people stop: live since 5.60, December 28** (branch `where-they-stop`; `/desk/stops`): how far visits get, with no names, and the biggest drop in words.
- **A crowd at the door can't hang the site: live since 5.59, December 28** (branch `no-jam`; `src/lib/server/pool.ts`; `scripts/dev-test/check-rush.js`). Three pools of connections, fifteen seconds' wait at the most, 4 MB a request.
  - *To know:* about 25 places still keep one connection and ask to keep a second (joining a league, a mid-game call's first tap, undoing a change): eight at once end in an error after 15 seconds, not a hung site.
- **A football room's night can be kept, with nothing of who played it: live since 5.58, December 28, and on since December 31, 5:38 PM ET** (branch `nights-kept`; `rooms/src/night.ts`, `src/lib/server/nights-played.ts`; PLAN-guests.md, "A record of a night"). For seats in public lobbies that play as real people did (the user: "the better we can simulate a active lobby via real-player decisions ... it'll make the public ones more fun").
- **A team is its letters everywhere, with the sport's mark between two of them: live since 5.57, December 28** (branch `team-marks`; `src/lib/team-look`; DESIGN.md has the rules). The user: "NYG and DET should have their abbreviation styled with their team colors, then in the card split we have a mono color sport logo", and "not overriding uploaded team logos".
  - *To know:* one part draws them all (`GameCard`, `Letters`, `SportMark`, `Versus`). Where two teams' colours look alike, one of them changes over to its second. A college team somebody follows has one colour kept, so it uses the fallback.
- **The app opens with no signal: live since 5.56, December 28** (branch `open-offline`; `src/new/kept-app/`, `public/sw.js`; [RELEASE-OFFLINE.md](RELEASE-OFFLINE.md)). Home, Games, their last shows and games, the cast and its stats, from what the phone keeps, with "No signal. This is from 9:41 AM"; a pick is taken and goes when they're back. With a signal the network's always asked first.
  - *To know:* the first of the groundwork for an Android app (BACKLOG 956). `KEPT_APP=off` turns it off on every phone. It keeps to the kept reads' own limits: Home three days, a show till its next airing or lock.
- **"You're offline" only where the phone is: live since 5.55, December 28** (branch `not-offline`; `public/sw.js`, `public/offline.html`). A page that didn't come is asked for twice more, then "Still connecting…", and it opens by itself. The server no longer offers HTTP/3, which its firewall never let in (HOSTING.md, the changelog).
- **A night of a show asks for opinions: live since 5.54, December 27** (branch `show-polls`; [PLAN-show-nights.md](PLAN-show-nights.md), step 1; `src/lib/game/askable.ts`, `night-polls.ts`, `src/new/show/night-polls.tsx`). The user: "it should be more passive involvement. Maybe community polls. ... we don't want these intricate watch along components if we don't have the data to auto score." Three an hour from the show's own rules, no points, a friend's answer only after yours. The app's own calls aren't offered on an episode with no results; what a friend types is.
  - *To know:* its first night is Below Deck 13, Monday December 28, 8 PM ET. `node scripts/dev-test/nights-ask.js` says what any show would ask. Next, in the plan: "Who won immunity?" asked after it happens.
- **A show's first question is one anybody'd want to answer: live since 5.54, December 27** (branch `first-fixes`, out of `first-hour`; `openerOf` in `src/lib/game/story-shapes.ts`): what's between its people before how the work gets done, said as a friend would. Computer players are "bots" everywhere.
  - *Held:* `first-hour`'s "Play something?" (three things to play at the end of getting started, on Home and in Games), shown to the user December 27 and overtaken by the new first minute they liked better (branch `first-minute`: drawings, https://claude.ai/artifact/CZwbCYLQrA9nnXD3UETXUD).
- **Delete my account: live since 5.53, December 27** (branch `privacy-2`; `src/lib/server/gone.ts`, `my-account.ts`, `src/new/settings/delete-account.tsx`). At the foot of Settings, Account: what goes, what stays, who takes over what they run, then their password. The desk's own Delete goes the same way.

### Live before that, where something still has to be known

The whole entries, with who asked for what in their words, are in the [archive](archive/HANDOFF-log-2026-12-31.md).

- **Accounts** (5.43 to 5.53). Anybody can make one, by username or Google; an email is optional and opens nothing till it's confirmed. Joining by Google clears an unconfirmed account's old password (`src/lib/server/google-join.ts`). An account made
  after 7 PM ET on December 27, on no couch from before, is limited (`newcomers.ts`: no writing results on a season others are on, the bot 6 asks a day each and 12 for all, 10 invites). Delete my account leaves every seat that's been played (`gone.ts`; check-account-gone.js).
- **The privacy policy and the small print are promises** (5.50). Whoever keeps something more about people says it there first; `tests/small-print.test.js` holds what can be held. No company is named but Google. The admins' "where people are" is a guess from the connection (5.52).
- **Anything that tells the couch somebody's watching asks `isJustMe` first** (`just-me.ts`); Just me is kept from the site's admins too.
- **Calls during a football game** (5.42 to 5.47): a minute to answer; an answer tapped after the snap comes back; ten minutes apart at least, about twelve a game. Green means right and nothing else. No GIFs in public rooms.
- **Rooms, public lobbies and codes** (5.22 to 5.49; [PLAN-guests.md](PLAN-guests.md), [RELEASE-ROOMS.md](RELEASE-ROOMS.md)). gameyourshow.com/LETTERS goes straight in. A private room opens only by a tap on our own sheet. The party's page may ask only `/api/party/`. An address with a code says noindex itself (check-search.js). The Worker can't
  go back past b4ce8c1d. The desk's Find has the public lobbies' switch. A guest in the live view has no `couchId`, only a `roomId`.
- **No guess on a show goes by what's still to come** (5.38, migration 0539; check-story-past.js). "What happens next?" has no AI in it. Questions single nobody out. A question carries `since`; `game-safe.ts` is the gate.
- **Story games** (5.26, 5.32, 5.34; [PLAN-story-games.md](PLAN-story-games.md)): nobody goes home from a story and no stat is made up for it. The bot answers 15 a day at most. Never say on screen what ChatGPT can't find. A book's own questions say "Book spoilers".
- **Take a sip** (5.25): it never ranks anybody and never says drink, shot or chug.
- **The phones on the front page and /play are copies of the real app** (5.30, 5.41): after a release that changes one of those screens, copy it again (`node scripts/front/screens.js`, `door-<name>` for /play's).
- **An episode with no hour in its listing** is out from 9 PM Eastern, and "I've seen it" works from midnight: one place, `src/lib/game/day-only.js` (5.37).
- **The TV guide's rule** is `src/lib/game/tv-picks.ts`, and no show is named in it (5.27).
- **A character's picture never says how the show ends** (5.24.1). A new show never stops for one word of ChatGPT's (5.24; [PLAN-getting-it-ready.md](PLAN-getting-it-ready.md)).
- **Words are read for slurs and hate everywhere** (5.23): nothing is logged; `OPENAI_KEY` is wanted, not needed, and About mustn't name OpenAI until it's set.
- **Faces** (5.22): a new part goes at the end of its list, none is ever renamed, `DEALT` never changes. Draw people with `Avatar`, `PersonTile` or `faceUri`, never by hand.
- **Somebody new when yours goes home** (5.22): a show's game has no waivers; a sport keeps its own.
- **What a win is** is one rule, `src/lib/game/whos-won.ts` (5.21). **What a rulebook tells a person** goes through `asKnown`/`toldAt`, so a rule sprung midway isn't told early (5.20).
- **Sheets and Back:** anything that draws its own popup uses `useLeft` (ui/sheet.tsx); `hearSteps` in ui/sheet-history.ts stays where it is.
- **Kept reads and cards:** only a read may share a request's kept reads, never a write (`api-route.ts`). `CARDS_FORMAT` and the kept reads' versions go up with any change of shape.

---

## In flight

As of January 2, 2027, 12:45 AM ET. A folder is a worktree beside this one (`C:/Users/conor/<folder>`). Each one's brief is in `C:/Users/conor/.gys/small/`, on this PC only.

**Being built (the user said yes to every drawing here January 1, 8:19 AM):**
- **The watch along comes first** (the user, January 1: "I do feel like the watch along should be prioritized because it's such a big part of the public side of the site (and frankly the hook into the signed in couch)"). `watch-build` (rfl-hotfix): one watch along for the couch and the public. Live whole for the couch and for a show's public lobbies (5.81).
- `public-watch` (rfl-nights, off `watch-build`): **a public room's game on the same page,** football, basketball and hockey, built on `watch-build-2` and brought out by itself so it needn't wait: tried on Saturday's two real games, and live Sunday morning before the first one if both go well; if not, after Sunday's football. Never during. On the same branch **the way from a public watch along into a couch** is drawn (1249, https://claude.ai/artifact/CK6GJu3uQWMiGQSf8bjpu1) and waits for the user's yes. Today a visitor is offered "Keep this night" (`src/play/room/keep-line.tsx`) or "Keep my score" (`src/new/lobbies/went.tsx`), and a couch is never shown to them. Nothing of it is built before the user's yes.

**Picked up again by the user January 2:** what takes over from Reddit's comments when its access ends, January 12 at the soonest (1107, 1234 to 1239). It's being tested; nothing is built yet. Where it stands is in `REDDIT-NOTES.md`, on this PC only.

**Old branches not in what's live.** Don't merge one without reading it: the app has moved under all of them. Anything not listed here is live, or its content is.
- *Waiting for a word:* `writer` (the local game writer, docs and dev scripts; BACKLOG 156); `guests` (drawings and plan); `agents-door` (a way in for people's own AI agents); `logo` (paused).
- *Drawn, and something else was chosen or built:* `first-minute` (a new first minute, https://claude.ai/artifact/CZwbCYLQrA9nnXD3UETXUD), `first-hour` ("Play something?", held; the rest of it is live), `along-cards`, `along-split`, `along-fun` (the watch along to play along with), `home-round-b` (Home's other looks), `show-games`,
  `whos-won`, `show-us-3`, `front-page-2`, `one-room` (its first step; `one-room-1` and `-2` are live), `lean-pages` (unfinished).
- *Work that never went out:* `ways-2` (a game's own link, the third part of [PLAN-ways-in.md](PLAN-ways-in.md)), `fantasy-late` (late picks, unfinished), `games-one-picker`, `game-board` (a lab), `docs/walkthrough-games`, `sports-live` (a sport always live; BACKLOG 941), `results-settle` (a note on BACKLOG 249), `park-tours` (a tennis bracket, parked).
- *Tools and records:* `compare-readers` (BACKLOG 893), `s51-results` and `s51-window` (proof for Survivor 51's corrections), `library-4`, `library-5`, `design-system-proof`.
- *One small commit each, a check or a doc:* `after-5.5`, `first-grading`, `league-games`, `go-to-show`, `play-live-top`, `quiet-cards`, `one-row-519`, `release-4.2`.

## Next

1. **One watch along:** the couch's is live whole (5.81). Next the public room's game, Sunday morning if Saturday's real games go well; then the way from it into a couch, once the user's said yes (1249).
2. **The front page's and `/play`'s copied phone screens** made again with `scripts/front/screens.js`, once the new watch along is out: they're Home, a party and watch alongs.
3. **Nobody's on:** one look for empty places and for what's chosen (1194), the front page's wall of posters (1185), and smaller things (1209, 1210, 1240 to 1244).
4. **The big ones nobody's started, by what they'd do for an evening and not by date** (the user asked for that order January 1, and was told this one; the watch along comes before them all):
   1. Rechecking the library (1166, 1167, 1140): every score rests on it. Asked of the user January 1; it waits for their word.
   2. Answering in chat ([PLAN-talk.md](PLAN-talk.md) slice 5; 850): nobody can reply to a line, and everybody reads at their own pace.
   3. A show's night, steps 2 to 4 ([PLAN-show-nights.md](PLAN-show-nights.md)).
   4. The known shows' scoring, one at a time, with what each moment is worth (1183, 1168).
   5. Advantages, drawn first (1203; `ADVANTAGES-ROUND.md`).
   6. The lobbies' second week ([PLAN-lobbies.md](PLAN-lobbies.md); 1109): first of all of these the day strangers are invited, for the email.
   7. Watching it again (1228).
   8. March Madness ([PLAN-sports-couch.md](PLAN-sports-couch.md), E1): by February 26, whatever its place here.
   9. The scripted shows' other games ([PLAN-story-games.md](PLAN-story-games.md); 1085).
   10. The Scoring page's releases 3 to 6 ([design-round/scoring-spec.md](design-round/scoring-spec.md); 831).
6. **With a date:** Reddit's free access may end from January 12, 2027 (1107: build nothing new on Reddit alone); The Traitors 6 starts January 14; the NFL's playoffs in January.

**Waiting on the owner:** the code being public (1106); Reddit (1107); subtitles as a source (1098); asking friends what they watch (760); an address that takes mail (695); terms (924); then BACKLOG's "Waiting on you", each with a recommendation.

## Production

- **Where it runs:** Oracle's free machine since December 17, 2026, behind Caddy, with the rooms on a Cloudflare Worker and the database on Neon. Vercel is paused. Read [HOSTING.md](HOSTING.md) before adding anything that polls, runs on a schedule or stores data, and keep it current: every release gets its line in the changelog (the user's standing request).
- **A release is `bash scripts/server/release.sh`** ([DEPLOY.md](DEPLOY.md) first). A push to master deploys nothing to the site, but the hourly job on GitHub runs master's code, so a change to the job starts with the push. Releases go out as things are finished, on the user's standing word; look who's on before the restart. Migrations are
  rehearsed first. `status.sh`, `logs.sh` and `watch-night.sh` look at it; `try-release.sh` tries one here.
- **When something's wrong:** DEPLOY.md's section of that name. `rollback.sh` goes back a release; `talk-back.sh` and `caddy.sh` put back their own parts. The switches (`set-setting.ps1`): `RESUME`, `KEPT_APP`, `FINALS_NOW`, `CARDS_VERSIONS`, `CARDS_WARM`, `CARDS_QUIET`, `WHAT_IFS`, `WHAT_IFS_AHEAD`, `ARRIVALS`, `AHEAD`, `LOBBY_REDDIT`, `STORY_BOT`,
  `NIGHT_ASK`, `SCREEN_CALLS`. The lobbies' two are in [RELEASE-LOBBIES.md](RELEASE-LOBBIES.md).
- **The repo is public** (since October 24, 2026): never commit secrets, real usernames or emails, or screenshots of real data.
- **Open production items:** the look-ups in BACKLOG 124; a release nobody notices (1091) and the five seconds its first visitor waits (1108); three phones whose notifications are refused (1084); the Neon password (183); the image server's key (107).
- **Who uses it:** one couch, and since December 27 anybody who finds it. The user is the site admin. Their friends' three real games were Survivor 51's, which ended December 16; production's other leagues don't matter (the memory "Only three real leagues"). Judge the UX by the archetypes in docs/ARCHETYPES.md: one forgets, one
  drives by, one tinkers. Most use is on phones, so design and check at 390 first. A screen recording is the usual bug evidence; frames can be pulled with Python and OpenCV.

## Working conventions

- **Branches and pushes.** Work on a branch in a folder of its own, verify, and merge at natural boundaries. Write clear commit messages ending with the attribution trailer. Hold back anything user-facing for
  approval when asked (scoring values, prompt changes, What's New); the user approves lists by number.
- **Before a push:** `npx tsc --noEmit -p .`, `npx eslint src` and `npm test`. ESLint doesn't run on tests/. If tsc complains
  about `.next/types`, `rm -rf .next/types .next/dev/types && npx next typegen`. No Prettier: never run a formatter.
- **A change to how games score:** take a fresh production backup and run `node scripts/dev-test/compare-totals.js
  --backup=<folder>`. It scores every league with the live engine and this tree's, and lists any whose table would change.
- **A change to when anything locks:** rerun every check that asserts a lock at airtime (check-trivia-game.js was once
  missed), and check-lock-in.js.
- **E3 playthroughs: confirm a fix with a look, never a replay** (the user, 2026-12-11): `look --mark=<checkpoint>` from the moment
  the fix shows at (`plan` names it); `run --from=` for an engine change; the six-way replay once, as the final gate (`--gate`). The
  driver refuses `run --again` on a run with checkpoints otherwise. docs/E3-PLAYTHROUGH-GUIDE.md, the first section.
- **Tests and fixtures:** reuse and extend scripts/dev-test/ (CLAUDE.md, "Testing: build for reuse"). Key test rows on a `zt-`
  prefix with an up/down pair. Run one check on a fixture at a time. Long checks (golden, blind, the rehearsal) run once per
  step, last.
- **Python on this Windows machine:** `encoding='utf-8'` on read and write, and `newline=''` to keep line endings. Long inline
  Python inside a bash heredoc fails with "unexpected EOF": write the script to the scratchpad and run it.
- **Migrations** are hand-written SQL in `db/migrations/NNNN_*.sql`. `db/*.js` and `src/lib/game/*.js` are CommonJS with a
  `.d.ts` beside them, so the CLIs and jobs run under bare `node`. Never force-re-run a data migration.
- **React rules the linter enforces:** no `Date.now()` or module-variable writes during render, and no reading a function
  before it's declared. Put "now" in an effect, or derive it from data.
- **Mobile layout pitfalls:** fixed elements have `offsetParent === null` (measure them by their bounding box); content that
  ends up outside the page widens it and stops Android Chrome painting the fixed tab bar (`body` has `overflow-x: clip`); many
  filtered elements on one page also upset painting.
- **Secrets:** never commit them (`.env.local` is ignored), never ask for the production database URL, and keep model
  identifiers out of commit messages beyond the trailer. Nothing may spend the site's paid AI keys: AI help goes through our bot.
- **Worktrees:** never run `next dev` or `next build` in a worktree whose node_modules is junctioned to main. A second dev
  server on one checkout uses `NEXT_DIST_DIR`.
- **Running the dev-test checks from a Linux cloud session:** the steps are in the archived log, "Running the dev-test checks
  from a Linux cloud session" (pgvector, Better Auth's CLI first, `browser.js` pointed at a Linux Chromium).
- **UI work** goes through the design process (docs/DESIGN-PROCESS.md: Intent, then Perception-First Design, then Impeccable),
  phone first at 390, and reaches the user as a captioned before/after screenshot story published as an Artifact. Then pause.
- **Comments** explain why, matching the existing style.
