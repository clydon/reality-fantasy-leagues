# Handoff: where things stand (for a fresh session)

Rewritten short on 2026-11-19. The build log it used to be (2026-10-01 to 2026-11-19) is
[archive/HANDOFF-log-2026-11-19.md](archive/HANDOFF-log-2026-11-19.md), kept word for word because plans and code cite its
sections by name. It's history: never act on a "waits on" or "not merged" there.

**Read in this order:** this page, then [BACKLOG.md](BACKLOG.md) (everything open, in session-sized groups, and what waits on
the user), then [PLANS.md](PLANS.md) (every plan's status and the order of the big work), then the plan named for your work.
`README.md` is the map of the code (its history is in [archive/README-until-2026-12-23.md](archive/README-until-2026-12-23.md)); `CLAUDE.md` and `AGENTS.md` hold the standing rules.

There's also a **User Manual & Product Guide** (https://claude.ai/code/artifact/cf6a3dd3-ecd3-4d80-88ea-d71b925a2042), a Claude
Doc written from the product side (no code). It isn't updated automatically; open it with the Docs tool when you need how the
app explains something to a player or a commissioner.

**Keep this page short.** Each step updates the five lists below in place (live, in flight, next, production, conventions) and
puts its build notes in its plan, not here.

---

## Live (production = release 5.70, 53b5a96fe, December 31, 2026, 8:02 PM ET)

Newest first. The plan or archive section named holds the detail.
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
- **A football room's night can be kept, with nothing of who played it: live since 5.58, December 28, switched off** (branch `nights-kept`; `rooms/src/night.ts`, `src/lib/server/nights-played.ts`; PLAN-guests.md, "A record of a night"). For seats in public lobbies that play as real people did (the user: "the better we can simulate a active lobby via real-player decisions ... it'll make the public ones more fun").
  - *To do:* turn it on from December 29, 1 PM ET (docs/HOSTING.md, the changelog).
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
  - *To know:* nobody else's place, points or answers move: a seat that's been played stays, and so does what they started for others, as "a former member's". `scripts/dev-test/check-account-gone.js` compares every table before and after. Their name stays on messages and in their seat; a couch called after them keeps its name.
  - **Just me is kept from the site's admins too** (no page, no "A game", not "here now"), and old sign-ins, spent links and lobby reports clear themselves.
- **Roughly where people are, what they're on and how they found us, for the site's admins: live since 5.52, December 27** (branch `who-they-are`; `src/lib/server/whereabouts.ts`, `src/new/desk/crowd.tsx`; [RELEASE-ARRIVALS.md](RELEASE-ARRIVALS.md)). The user: "As an admin I feel like I should know some demographics as well". On each person's page and visits, in a new account's alert, and everybody at once: Find, People, All together.
  - *To know:* a town by the connection, so a guess; nobody shows until their next visit; how they came is only for accounts made since. No sign-in keeps an address any more, and the old ones are cleared (0543).
- **A privacy policy: live since 5.50, December 27** (`src/new/welcome/privacy.tsx`, /privacy). Brief and professional, standard terms; it names no company but Google (the user: "I rather not reveal my secrets"). **Every sentence has to stay so:** whoever keeps something more says it there first, and `tests/small-print.test.js` holds the parts that can be held.
- **Continue with Google: live since 5.50, December 27, 7:37 PM.** On Sign in and on "Who are you?". Somebody whose account here has the same address is let into it; one whose address was never confirmed has its old password and sign-ins cleared first (`src/lib/server/google-join.ts`).
- **A new person's first evening: live since 5.50, December 27** (branch `first-hour`). Games works with no couch; a show they pick gets ready by itself; the bot's last tenth is for who's waiting; the admins are told when it's signed out of ChatGPT.
- **Anybody can make an account, and the owner hears of each: live since 5.49, December 27** (branch `who-came`; `src/lib/server/newcomers.ts`, `visits.ts`; [RELEASE-ARRIVALS.md](RELEASE-ARRIVALS.md)). A notification as it's made and an email two minutes later: who, how they came, when.
  - *To know:* an account made after 7 PM ET on December 27, on no couch with anybody from before, is "new": it can't write results on a season others are on (one pasted answer used to reach every couch's games), our bot does 6 things a day for it and 12 for all of them, 10 invites a day; sign-ups and letters have limits by connection. Somebody brought onto an existing couch isn't limited.
- **Somebody's in the party game: live since 5.49, December 27.** A public lobby says who and a tap goes in; a friends' room says only that it's open, for which game, how many. Never the owner's own phone, once they've opened the app on it since.
- **A link to a room says which game it is: live since 5.48, December 27** (branch `lobby-codes`; `rooms/src/card.ts`, `scripts/play/link-cards.js`; [RELEASE-ROOMS.md](RELEASE-ROOMS.md)). The user: "Want to make sure the preview looks good too ... And the link preview will be relevant". Two teams by name, letters and colour, never a score or a name; /play's own shows the new question card.
- **The landing pages' phones play the new card: live since 5.48, December 27** (branch `phones-2`). The user: "Make sure we update the landing page graphics with our updated controls."
- **Making an account, for somebody in their seventies on their own: live since 5.45, December 27** (branch `username`; `src/new/welcome/you.tsx`, `username-field.tsx`, `email-field.tsx`). The user: "I feel like name confuses people on signup, it should be username"; "password creation confirmation and reveal". One name, what friends see and what you sign in with. The password shows as it's made; hidden, it's asked for twice. A slip in an email is asked about ("gmail.com?"). A sign-in that's refused leads to a new password, sent to the email they typed. Settings and the desk say when an email isn't confirmed, and it can be put right.
  - *To know:* Google comes first on both pages (its keys are in since 5.50).
- **A minute to answer, a call the game spoils called off, and the count to the next: live in rooms and alone since 5.44, on a couch since 5.47 (its calls from 6:30 PM ET on), December 27** (branch `calls-minute`). The user: "we need some extra time to answer. A minute is probably fine. If something in the game causes the call to be invalid it should be closed, refunded and a new one created"; "if there was an in game countdown for the next lobby prediction that could be nice".
  - *To know:* an answer tapped after the snap that changes it comes back, by the snap's own time and how far behind that person's TV is. Over 2025's 272 games 90% of calls had their whole minute. The count is to the earliest it can come (ten minutes after one, about twelve a game, the user's), then "At a break".
- **Public lobbies have letters, and who came in is said: live since 5.44, December 27** (branch `lobby-codes`). The user: "public lobbies should have codes too"; "We will allow the lobby capacity to grow up to double only if they join by code"; "a line in the chat should ... just say 'userxyz joined'". gameyourshow.com/LETTERS is straight into that lobby.
- **A link says what it's to before anybody taps Join: live since 5.44, December 27** (`src/play/who.tsx`). The user: "there's very little context what someone's joining."
- **Rejoin: live since 5.44, December 27** (branch `rejoin`; `src/lib/rejoin.ts`). The user: "It should be clear wherever appropriate that I can rejoin the lobby I was just in." Watch along, Home, Games, /play, the league's page and the game's own; from what the phone keeps, asking nobody.
- **A couch's calls are on the table too: live since 5.44, and a friend's call on an episode since 5.46, December 27** (branch `table-card`). Friends' chips land about three seconds after yours is set; points checked through a whole game.
- **An email never keeps anybody out: live since 5.43, December 27** (branch `release-546`; `src/lib/auth.ts`, `tests/sign-up.test.js`). Somebody new gave an email at sign-up, which is optional, and was locked out till its letter came; leaving it blank let you straight in. Both do now.
  - *To know:* an address opens nothing till it's confirmed (an invite sent to it).
- **The clock when you come back to a live game: live since 5.43, December 27** (branch `clock-now`; `live.ts` `again` and `isOld`, `new/sports/catching-up.tsx`). The user, back after two minutes: "the game clock looked very behind". It never shows an old clock as if it were now ("Catching up"), and is right about 3 s after you're back; with a TV set thirty seconds behind it had taken 71.
- **The lobby at an easier pace: live since 5.43, December 27** (branch `lobby-ease`). The user: "The questions move too fast. Double the time ... expand some relevant stats"; "when chatting we don't need it above the head"; "I should be able to change my avatar in the lobby". 24 seconds, how the two compare after it, a Next once everybody's tapped it.
- **A room's question is a table: live since 5.42, December 27** (branch `table-card`; `new/sports/midgame/table.tsx`). The user: "I also wanted fun animated refresh designs for common components like this". The couch's own follows.
- **"What happens next?" on every show: live since 5.37, December 27** (branch `predictions`; [PLAN-story-games.md](PLAN-story-games.md), "On every show"). It was "Will we see it?"; games made before keep their name. The user: "it would make us feel like this was a leading question. It makes us suspicious of questions being a red hearing or a spoiler."
  - *For the user:* "Five guesses before each episode. Nobody's ever named: you pick a team, a face from everyone still in, or yes or no. The harder it is, the more it's worth."
  - *To know:* no AI writes them. Which five goes by the show's rules and the episode's number; only a cliffhanger the last write-up names narrows one to a few. `check-story-past.js` proves nothing later has a part in it. The name is the user's to change; they were told so.
- **A private room on Watch along: live since 5.37, December 27** (branches `private-room`, `private-reddit`, `public-b`; [PLAN-guests.md](PLAN-guests.md)). The user: "Shouldn't there be a third option to create a private room?"; "B for private room, also instead of 'EVERYBODY' call it PUBLIC".
  - *For the user:* "Your couch and Public side by side, and Private room under them: one tap opens a room for that game and gives you the code to send. Reddit's comments are in it." Football only, like Public.
  - *To know:* nothing opens from the link alone (`/play#start-<event>`): only a tap on our own sheet, or Start it.
- **Fun things to count: live since 5.37, December 27** (branches `fun-counts`, `five-counts`; [PLAN-story-games.md](PLAN-story-games.md)). The user: "used magic is fun, discovered a secret is not"; "5 is probably a decent number". `src/lib/game/formats/fun-counts.js` has the question and what it cost to learn (never the words "drinking games").
- **An episode whose listing gives no hour: right since 5.37, December 27** (branch `air-hour`; BACKLOG 1097). It's a day till the hour's found, out from 9 PM Eastern, and "I've seen it" works from midnight. One place: `src/lib/game/day-only.js`.
- **/play is a landing page: live since 5.41, December 27** (branch `play-door`; [RELEASE-FRONT-PAGE.md](RELEASE-FRONT-PAGE.md), "The door of /play"). The user: "This landing page is a little dull"; "Show two phones side by side, one prominent with sports, another with competition and reality shows"; "We need to use real screenshots if possible".
  - *To know:* the phones play copies of the real app; **made again whenever those screens change** (the user: "Make sure we update the landing page graphics with our updated controls"): `node scripts/front/screens.js door-<name>`, and the front page's own three. Coming up is worked out by the app.
- **The Games page's top is split, Your games and Play live: live since 5.40, December 27** (branch `games-split`). The same bar is on /play for somebody signed in.
- **The watch along, one thing in all five kinds: live since 5.39, December 27** (branches `along-polish`, `along-three`; [PLAN-guests.md](PLAN-guests.md)). The user: "Polish the watch along, public, private, couch. Sport and shows"; "yes to all, but if your in a lobby you should be able to quit".
  - *For the user:* "Leave is a button in every lobby, and it takes you out. In before kickoff, it goes live by itself. A friend's call on an episode slides out like one on a game. One smile button has emoji and GIFs; a public room has emoji alone."
  - *To know:* a score waits for the ball (a pick six said 24 to 10 for a moment when it was 17 all). Green means right and nothing else. GIFs in public rooms wait for a safe way (PLAN-guests.md).
- **Who outlasts whom has everybody still in, in pairs; a bingo square names nobody: live since 5.39, December 27** (branch `nobody-singled`).
- *Being built, December 27:* the question card as a table with chips, rooms first (`table-card`, rfl-r3), then /play's and the front page's phones made again with it; then a live show's polls ([PLAN-show-nights.md](PLAN-show-nights.md) on `along-split`; the user agreed to its three answers).
- **No guess on a show can go by what's still to come: live since 5.38, December 27** (branch `no-peeking`; [PLAN-story-games.md](PLAN-story-games.md), "What the other guesses go by"). The two questions left that singled somebody out ("Who outlasts whom", an episode's bingo squares) are put right on `nobody-singled`, December 27.
- **An emoji picker and Reddit's own menu in a party: live since 5.35, December 26** (branch `party-foot`; [PLAN-guests.md](PLAN-guests.md)). The user, in a public room: "I don't like these reactions. I feel like we should have a emoji picker then a reddit toggle"; "I rather best ones, every play, all".
  - *For the user:* "The smiley in the box says one with a tap. Reddit's button has a switch for each team's fans, and how much of them you want."
  - *To know:* what's liked is 5 upvotes, live too (measured: 40% of r/bengals' comments had 5 by 75 seconds, 14% of r/Colts'). Since 5.36 somebody who only watches gets them too. A private party's Reddit isn't fed (BACKLOG 1092).
- **A show nobody plays yet opens on its best game: live since 5.34, December 26** (branch `games-empty`; [PLAN-play.md](PLAN-play.md)). The user, of Harry Potter's Games tab: "still looks bleak".
  - *For the user:* "On a story it's a real question for the next episode: say Yes or No there, and it's kept when you start. On any other show it's a game already played out with your couch. Then every kind that suits it, then bingo and the rest."
  - *To know:* which kinds suit is one rule in the start gallery, by what the season's rules say: on a story nobody goes home and nobody's scored by what they do, so those are listed under "Not on this show" with the reason. A new person's first game goes by the same rule.
- **What a story's known for, counted by whoever watches: live since 5.34, December 26** (branch `story-stats`; [PLAN-story-games.md](PLAN-story-games.md)). Migration 0535. Up to three things a show ("Used magic"), blank until somebody taps; the middle of what a couch counted, the higher of two; our AI names them and never fills one in.
- **Your couch's own pictures for the teams, in a party: live since 5.33, December 26** (branch `party-logos`; [PLAN-guests.md](PLAN-guests.md)). The user, in a public room: "if the person has logo the UI should use it". Theirs alone, on their own phone and signed in; everybody else sees the three letters. The front page never shows one.
- **A scripted show keeps only what every recap says of its people: live since 5.32, December 26** (branch `story-stats`; [PLAN-story-games.md](PLAN-story-games.md); BACKLOG 1087). No migration. The user, of Harry Potter's Characters: "Did we tone down the stats on scripted shows? A lot is unreliable".
  - *For the user:* "Who's who, large, with who plays them, and what happened to each in the episodes you've seen, in words. Our AI only says who's gone, who got together and who broke up."
  - *To know:* it's by the kind of show, never by its name; every scripted show gets it, those added before too. *Next:* what's counted by whoever watches ("Used magic", blank till somebody taps), drawn for the user first.
- **The app itself on the front page: live since 5.30, December 26** (branch `front-phones`; [RELEASE-FRONT-PAGE.md](RELEASE-FRONT-PAGE.md)). No migration. The user: "We can show a populated, exciting real view of the app so expectations are met", and "make sure the first examples they see are more in line with where our app shines": competition and reality shows first, scripted ones after.
  - *To know:* three phones (the party; the comments, under a television; Home, from show to show), each the app's real screen copied by a script from a made-up couch, never drawn. **After a release that changes one of those screens, copy it again** (`scripts/front/screens.js`; its head and the doc say how). "Your own pace" stays as it was, their word. Nothing scripted in the first eight shows of the first screen.
- **A league's Schedule two across: live since 5.29, December 26** (branch `schedule-two`; [schedule-two-shape.md](design-round/schedule-two-shape.md)). No migration. The user: "it's too much scrolling just to see schedule and your picks. Your team can have its own section ... with the right column showing useful stats for that upcoming game".
  - *For the user:* "Your team's on top with what's worth knowing beside it, then every other game two across, your pick the lit side. A whole week is two and a half screens; it was five."
  - *To know:* the first line of the stats is the one to know ("Jets favored by 3"); it turns to what matters now once the game's on, and to how it was won after. With scores hidden it says only what isn't a result. The filters are behind the funnel. At 320 wide it's one across. Every league has it.
  - `scripts/dev-test/schedule-copy.js` takes its pictures on a copy, at an hour and in a state it's told, with made-up scores.
- **One show picker on the Games page: live since 5.28, December 26** (branch `games-one`; [PLAN-play.md](PLAN-play.md)). Migration 0534. The user, of a line that switched shows over an empty block: "wasn't intuitive that that is how to change the show suggested games. Then it suddenly stopped loading images".
  - *For the user:* "Tap a poster and everything under it is that show: a game already played out, then every kind there is. Surprise me deals another."
  - *To know:* a season played back is shown whichever release made it. Nothing made up stands on a tile, where nothing beside it can say so; on the card it says "made up". There's no card where there's nothing to play back, and no gap.
- **Google may find the front page and the party page, and nobody's code: live since 5.28, December 26** (branch `found`). `/play` told it to stay away. The user: "We need to make sure Google searches for our site both have the main app and the party game landing page".
  - *To know:* an address with somebody's code in it says noindex itself (never robots.txt, which would hide that it does). `scripts/dev-test/check-search.js` asks the live site for each. Both pages were asked for in Google Search Console the same afternoon.
- **Home's TV guide shows what's worth watching: live since 5.27, December 26** (branch `tv-guide`; [home-below.md](design-round/home-below.md)). Migration 0533. The user, with Svengoolie on Home: "I feel like there's too much junk in the tv guide. We should prioritize competition, reality tv, award shows, and trending shows".
  - *For the user:* "Your shows first, then competitions, reality, award shows and what everybody's watching. Everything else that's on is one tap down, at the foot of the day's list."
  - *To know:* TVmaze says what's on; how well known a show is comes from TMDB, asked once a day (`tv_fame`), since TVmaze's own weight gives Svengoolie 95 and Below Deck 99. The rule is `src/lib/game/tv-picks.ts`, and no show is named in it. A holiday's own night (New Year's Eve and its countdowns) has a place too, which is ours and not something they asked for. `scripts/dev-test/guide-copy.js` prints what every day of a kept week shows.
  - *The way back:* the release before it. The migration only adds.
- **"Will we see it?", the first game for a scripted show: live since 5.26, December 26** (branch `story-games`; [PLAN-story-games.md](PLAN-story-games.md); BACKLOG 1085). Migration 0530. Five questions about each episode, yes or no, answered before you watch it, for the season or for one night.
  - *For the user:* "On a show that's a story, Start a game opens with Will we see it? Say yes or no to five things before the episode. Afterwards ask ChatGPT for all the answers at once, then anything still open one at a time, or ask the couch."
  - *To know:* nobody goes home from a story, so no words say so and no results are waited for. A game of one night waits for its answers before anybody's won: all of them in ends it, or two days after the first came in, or two weeks if nobody ever asked. If the show's from a book, a game can ask the book's own
    questions, and it says "Book spoilers" wherever it's named or joined. Never say on a screen what ChatGPT can't find.
  - *The live bot* answers at most 15 of these a day; past that it's somebody's own ChatGPT, or the couch. `STORY_BOT=off` in the server's settings switches the bot's part off.
  - *Next, a release each:* Every time (with what whoever watches counts, BACKLOG 1087), I think…, The awards, Season calls, Theories. Drawn already ([scripted-games-shape.md](design-round/scripted-games-shape.md); https://claude.ai/artifact/GkD9Eq8s7tt42MhNKSLgxR), and the user's said yes.
  - *The way back:* the release before it. The migration only adds.
- **Take a sip, for any show or a live game on television: live since 5.25, December 26** (branch `sip`; [PLAN-show-calls.md](PLAN-show-calls.md), "Take a sip"; BACKLOG 1086). Migration 0531. No points, nobody wins, and no AI's asked.
  - *For the user:* "Everybody's dealt something that always happens. Whoever sees it taps it, and the watch along says whose sip it is. It's in Start a game, for one night."
  - *To know:* it lives on the night, so it's in no Games tab. A tap reaches somebody once they've got to where it was tapped. It never says who had what, never ranks anybody, and never says "drink", "shot" or "chug". It isn't in a party or a public room.
  - *The way back:* the release before it. The migration only adds.
- **A scripted show's episode on Tonight is its name and a picture from it: live since 5.24.2, December 26** (branch `tiles-5242`). Migration 0532. Its tile used to say who "did most" in it (the user, of "Harry, Met creature": "That def did not happen"). The picture shows once you've seen the episode, never before.
  - *The way back:* the release before it. The migration only adds.
- **A new show never stops for one word, and a scripted show looks like itself: live since 5.24, December 26** ([PLAN-getting-it-ready.md](PLAN-getting-it-ready.md), the last section; BACKLOG 1081 to 1085). No migration. An answer of ChatGPT's that leaves a word out is filled in, one that can't be used is asked for again, and
  one that was waiting for a look is finished by the next release. A scripted show has its characters the moment it's added, in costume from its own wiki, with who plays them.
  Since 5.24.1 (9:37 AM) no picture says how a show ends: an older season takes only pictures marked as its own, and otherwise keeps its actors' faces.
- **What anybody types is read for slurs and hate, somebody's card in a party, Surprise me kept on the Games page, and Back from Compare: live since 5.23, December 26** (branch `clean-words`; [PLAN-guests.md](PLAN-guests.md),
  "Talk, and trouble"; BACKLOG 1072, 1078, 1079). No migration.
  - *For the user:* "Slurs and hate don't go, wherever anybody types: a couch's name, a username, the chat, a party. Swearing's fine. In a party, tap somebody for their night, and mute, report or vote from there. Surprise me stays on the Games page, with three times the kinds. And Compare is a page over the card, so
    Back is where you were."
  - *The root of the Back bug:* a sheet left by going to another page from a sheet over it never finished closing, and its unseen cover took every tap on the next page. `useLeft` in `src/new/ui/sheet.tsx` takes one like that away within a second; anything that draws its own popup uses it too.
  - Nothing's logged of a refusal, so a wrong one is somebody's to say.
  - *A key's wanted, not needed:* `OPENAI_KEY` on the server and in the rooms (OpenAI's free moderation check). With none, the filter's word stands, and About mustn't name OpenAI. How sure it has to be (`meaning.ts` THREAT and SURE) hasn't been held against real answers yet.
  - *The way back:* the release before it. Nothing it stores is new.
- **Public lobbies: live since 5.23 and switched on, December 26, 7:46 AM, at the user's word ("I want the party games on", "And public rooms")** (branch `public-lobby`; [PLAN-guests.md](PLAN-guests.md), "The public lobby"; [RELEASE-ROOMS.md](RELEASE-ROOMS.md)). No migration. The rooms' Worker is b4ce8c1d and can't go back past it.
  - *For the user:* "Anybody can walk into the game that's on and call it with everybody else, up to 100 in a lobby. The switch is on the desk: Find, Public lobbies." Every NFL game of the next 14 hours is at `/play`'s door, on Home, and on the league's page.
  - *Tried live:* two phones met in the 8 PM game's lobby at 7:46 AM and talked. *Still to see:* one through a whole real game with strangers in it, and its last page an hour after the final (BACKLOG 1077).
  - *Off:* the desk's switch, at once; `LOBBY_REDDIT=off` for the comments alone. A friends' party changed with it: four computers to start, and a chart on a question for whoever wants one.
- **The Games page, drawn again: live since 5.23, December 26** (2026-12-25, branch `games-home`, over `start-wall`; [PLAN-play.md](PLAN-play.md), "Games, drawn again"). No migration.
  - *For the user:* "Games opens on how you're doing: a card a game, with everybody's faces on one line and what it needs from you. Under it, every kind of game there is on the show you pick, and how it'd be going on your couch."
  - *Look at once it's live:* the couch's own Games page as each of them (places against the show's Games tab, somebody behind sees only as far as they are); the first look at "Play something new" on a show just moved on; Home's hub read in the
    logs, which asks one small thing more beside the rest (what each game was made as).
  - *With it:* `WHAT_IFS_AHEAD=on` on the server, so Surprise me's cards are there before anybody looks.
  - *The way back:* the release before it. Nothing it stores is new.
- **Somebody's out, pick someone new, in every show's game: live since 5.22, December 26** (2026-12-25; shared teams on `levers` and `levers-fixes`, in release-522 already; one of a kind, your own pace, the merge and the end of Waivers for a show on `levers-3`, with release-522
  joined in; [replacements-build.md](design-round/replacements-build.md)). No migration. Somebody of yours goes home, you tap who you want instead, and they're in; one of a kind and live, whoever's behind goes first. No show's game has a waiver week, a claim or a window,
  and its old page's address goes to the game. A sport keeps its own.
  - *Look at once it's live:* each of the couch's three leagues, as somebody who runs it and as somebody who plays. In one at your own pace, the weeks that ran ahead of everybody are taken back the first time anything's saved in it, so whoever has lost somebody is asked ("Replace …" on
    Home, the Games tab and the game's page) as they get there. The hourly job's lines in the logs start `[waivers]`.
  - *The way back:* the release before it, as any other. Tried on the copy's 43 games and on made-up ones in the middle of their season: 5.21 scores everything played the same, whoever's been picked stays, nobody's asked twice, and a place still empty has a waiver week again.
  - *Left:* BACKLOG 862 and 995 (a sport's), 991, 994, 996 (a release after this one), 997. Slice 7, a sport's own round, is nobody's yet.
  - *To reuse:* `check-replace.js` (every way of picking, on real pages; `--only=`), `before-world.js` (a game in the middle of its season as the release before left it, opened on this one), `settle-as-you-go.js` (whose turn it is, against 6,000 waiver weeks).
- **Make your own face: live since 5.22, December 26** (2026-12-25, branch `faces`, from release-522 at 95a337b4d). No migration. The animals are out: everybody's face is a base, what's on top, eyes and a mouth, all in their
  own color, kept as a few words (`user_settings.face`, `own:cat.duck.shades.gum`; [src/lib/faces.ts](../src/lib/faces.ts)) and drawn on the phone (`src/lib/face`). Whoever's never made one is dealt one, never a person's. One page makes it
  (`src/new/face-maker/maker.tsx`): Settings, a new person's first evening, a friend's four letters, gameyourshow.com/play and a party. **Your color is your face's color**, one of `people.ts` PALETTE. A computer is a robot and nobody else can be.
  **The rooms go up before the release** ([RELEASE-ROOMS.md](RELEASE-ROOMS.md), "When the faces go up"). Anything new that draws a person uses `Avatar`, `PersonTile` or `faceUri(seed, color, size)`; the drawing has its own ground, so nothing goes behind it.
  A new part goes on the end of its list and is never renamed; what somebody who's made none can be dealt (`faces.ts` DEALT) never changes. To reuse: `faces-grid.js` (every part on every base, no browser), `faces-pages.js` (the page and every place, checked and pictured), `face-of.js` (a fixture's face by any word).
- **What's still to come can change while a game's on: live since 5.23, December 26** (2026-12-25, branch `game-safe`, over `game-new`; [game-board-shape.md](design-round/game-board-shape.md), "As built: what can change while it's on"). No migration. The engine takes one more key: a question's `since`, the first
  episode it's asked for.
  - *For the user:* "A game that's on can still gain things: a captain, an episode that counts double, one more question, a bigger or smaller final, a new most for a bet. It all counts from the next episode, and nothing anybody's already played for can move."
  - *Look at once it's live:* a game that's on, opened by whoever runs it: Extras has what can still go in, the questions have Another question, To win opens where there's a final to come. Put a captain in, see it in the next lineup, and Undo it. Add a question to a sheet: it's on this week's and on no week before.
    Totals before and after (`compare-totals.js`): not a point. `backstage/game` in the logs: a PATCH refused with "already played for" is the guard, and shouldn't be a thing the page offers.
  - *The way back:* the release before it. A question put in while a game was on reads there as if it had always been asked (past nights show it unanswered, and no points move), and what that game asks can't be changed till the newer one's back, since the older check doesn't know `since`. Everything else of it can (tried).
  - *To reuse:* `check-board-saves.js` on any world that's on (it now puts in, takes out and asks one more, and looks for it on a night that's been); `game-safe.ts` `playedOf` (everybody's points and place after each episode, for any check of what moves).
- **A game that's just been started can still be made into any other, and the block for one nobody's made: live since 5.23, December 26** (2026-12-25, branch `game-new`, over `game-settings`;
  [game-board-shape.md](design-round/game-board-shape.md), "As built: a game nobody's made yet"). No migration. It goes live with the wall (`start-wall`), which draws every new game with it (`start/board.tsx` `MakeBoard`).
  - *For the user:* "Till somebody's picked, everything about a game you've just started can still change: how it's won, how many you each have, what scores, what it asks, who you can pick. From the first pick on, it's what a game that's on can change."
  - *Look at once it's live:* one of each length started, and its settings opened before anybody has picked: everything has its arrow. A captain put in, how you win changed, a question added, each undone from its "Saved" and from Recent changes. One pick made, and it's back to the short list. In a sport: how many play, and who you can
    pick from. `backstage/game` in the logs for a PATCH that's refused: the phone offered something the server doesn't take.
  - *The way back:* the release before it. Whatever a new game was made into is kept as any game of that kind is, so the older code plays it.
  - *To reuse:* `check-fresh-game.js --kinds=` (any kind started for real, and everything in it tapped, said and undone; `--world` a sport's), `board-taps.js` (what can be tapped on a game, for any check), and `page-here.js`, which runs from a checkout inside another too.
- **A game's settings, on the block: live since 5.23, December 26** (2026-12-25, branch `game-settings-join`, with release 5.22, `fantasy-words` and `levers-3` to d5ca267ac joined in;
  [game-board-shape.md](design-round/game-board-shape.md), "As built"). No migration. Piece A of three, for a release by itself. Next is B, on branch `game-new`: the same block for a
  game nobody's made yet (it goes live with the new Start a game, `start-wall`) and for one that's been started and nobody's moved in; then C, what's safe while it's on, with one guard for all of it.
  - *For the user:* "A game's settings are a page you can see now: your team, how it's won, when it's due, how long it runs, what scores, each drawn, and you tap the one you want to change. The rarer things are one line at the
    foot, Advanced. Whatever you change has an Undo, and nobody loses a lineup by it."
  - *Look at once it's live:* each of the couch's three leagues' settings, as somebody who runs it and as somebody who only plays (what's on it is right, nothing past what they've watched, no arrow on what they can't change).
    How many play, tapped down and up again before the sheet's shut: no "Saved", nothing in Recent changes. Down one and shut: one "Saved", its Undo puts everybody's lineup back. Totals before and after (`compare-totals.js`).
    `backstage/game` in the logs: its reads' time, and any PATCH that's refused. An app that was open over the release says to reload when Games you run is opened: its list has a new address.
  - *The way back:* the release before it, as any other; nothing it stores is new to the older code. One thing to know: an Undo pressed on the older release puts a setting back but not the lineups the change had cut, so press any that
    matter first.
  - *To reuse:* `check-board-saves.js` (every change on every game, over HTTP), `check-game-settings.js`, `game-board-shots.js`, `game-board-states.js`.
- **A friend's four letters, on the couch's own watch along of a game: live since 5.22, December 26** (2026-12-25, branch `one-room-2`, over `one-room-1`; [one-room-shape.md](design-round/one-room-shape.md), "3, the first piece, as built"). **Migration 0522.** gameyourshow.com/AKRM opens on whose it is and who wins, then a name, and they're in the
  talk with no password; Caddy's file is as it was. Anything new in the live view that asks by the couch's id has nobody to ask for a guest: `roomId` is the talk's, `couchId` is null (`live-view.tsx`). Left: BACKLOG 1000 (the questions, then an episode), 1005 to 1007. To reuse: `check-letters.js` (somebody trying each way of spoiling it; `--propped` takes
  twenty stops away in turn), `check-letters-pages.js` (two phones on real pages), and `every-door.js`.
- **A game at your own pace, opened before its first move: live since 5.22, December 26** (2026-12-25, branch `own-pace-start`, over release-522; [PLAN-own-pace-games.md](PLAN-own-pace-games.md), its last "As built"). No migration. Picking your team is the page's yellow and nothing's said to be set
  that isn't; Watch with no team asks once, "Pick your team first?"; a hat has a room to be drawn in, and a hat and an auction play at your own pace (BACKLOG 482). Left: BACKLOG 863, 1026 to 1029. To reuse: `own-pace-first.js` (every kind of game there is, started on any show of
  a copy and its first page held to the rules; `--table`, `--also=home,tonight,games`, `--walk`, `--root=` for a before), no build and no dev server.
- **A party knows you when you're signed in, and a night can be kept: live since 5.22, December 26** (2026-12-25, branch `kept-nights`, over release 5.21 and `one-room-2`; [PLAN-guests.md](PLAN-guests.md), "A night kept, and the couch line, as built"). **Migration 0521, and `caddy.sh --go` with it** ([RELEASE-ROOMS.md](RELEASE-ROOMS.md)). The user sees the last page
  before it goes live. The party's page may ask our server two things now (`/api/party/`), for somebody signed in or as a night's kept, and nothing else. To reuse: `check-nights-pages.js` (the party's page, the rooms and the app at one address, on phones), `check-couch-line.js` `up` (a live NFL game with a drafted game and a Pick'em on it),
  `src/play/podium.tsx` (who won, for anything that has a table). Left: BACKLOG 1021 to 1023.
- **One Home: live since 5.21, December 25** (2026-12-25, branch `old-home-out`, with release-521 to b750a20d4 joined in; [PLAN-hub.md](PLAN-hub.md), "One Home"). No migration. The older Home, its switch in Settings, the TV guide's page and
  the hub's lab are out; somebody with nothing on Home yet has a page of its own (`channels/first-page.tsx`). To reuse: `home-ways.js` (Home as a hand uses it, for any check), `check-first-page.js`
  (nineteen kinds of person, on a built release too). Later: the two columns nobody reads (BACKLOG 985). In the same branch, found by its checks: "Not yet" to "Watched all of Episode 4?", asked from Home or a
  notification, brought the question straight back; Next's router heard a closing sheet's step back before the sheets did (`ui/sheet-history.ts` hearSteps, which has to stay where it is; `check-sheet-back.js`).
  **The first-time tour went the same day,** on the user's yes, in a commit of its own ([DEAD-CODE.md](DEAD-CODE.md)): what somebody new needs is in the first evening. A check that sent `gys_tour=off` needn't: `browser.js` has
  `lean: true` for a phone Home has never been on.
- **Every watch along is a room, steps 1 and 2: live since 5.22, December 26** (2026-12-25, branch `one-room-1`, from release 5.21; [one-room-shape.md](design-round/one-room-shape.md), "1, as built"). No migration. The couch's switch is under who's here, Just me is at the
  door, and off, nobody on the couch can tell by any screen. Anything new that tells the couch somebody's watching asks `isJustMe` first (`src/new/just-me.ts` lists every one there is). Left: BACKLOG 1000 to 1004. To reuse: `check-just-me.js` (Riley asks every address the app answers, before and after; `--propped`
  leaves each way on in turn and has to notice).
- **Who's won, the Scoreboard: live since 5.21, December 25** (2026-12-25, branch `whos-won-build`, over 5.20 as it's live; [whos-won.md](design-round/whos-won.md)). No migration. One page in place of the
  Trophy shelf, Head to head, Your record and a season's Finished games. What a win is has one rule, `src/lib/game/whos-won.ts`, and whatever says how many somebody's won asks it. Left: BACKLOG 960 to 962. To reuse:
  `whos-won-copy.js` (the couch's games on a copy, as each person), `check-whos-won.js` (thirteen made-up couches; `--cards`), `whos-won-looks.js` (nineteen more, drawn, with no server), `copy-pages.js`, `read-speed.sh`, and
  `check-stale-tab.js --app --pages=…` (the app left open while a release goes up, or is taken back).
- **Somebody who leaves and comes back: live since 5.20, December 25** (2026-12-24, branch `returns`, over looks-live; [PLAN-returns.md](PLAN-returns.md), "As built"). No migration. The user said yes to its
  five answers (December 24, 5:38 PM); to go live December 25. To reuse: `check-returns.js`, `check-exit-turns.js` (nobody accepted as out twice), `returns-look.js`, and golden's `--after=<ref>` and `--views`.
- **Told from Episode N: live since 5.20, December 25** (2026-12-24, branch `told-from`, from release-520's 13131c636; BACKLOG 935). No migration. What a show springs partway through (a way back in nobody knew of) is told
  only to whoever's seen its episode: a season's file says it in `season.rules.later` ([IMPORT-A-SHOW.md](IMPORT-A-SHOW.md)), and the desk's "The show changed" is the same thing. Anything new that reads a
  rulebook for a person goes through `asKnown` (known-rules.ts) or `toldAt` (formats/told.js). To reuse: `check-told-from.js` (every GET route with the change and without; `--prop` must fail).
- **Scoring, release 2: changing the points, built** (2026-12-24, branch `scoring-round`, over 5.8; migration 0509; [RELEASE-SCORING-2.md](RELEASE-SCORING-2.md)). It waits for the user's yes. To reuse: `check-scoring-change.js`, `points-change-real.js` (every real game on a backup, read only: what a change does and doesn't), and
  `scoring-page-static.js`, which works out a draft too.
- **One Scoring page: picked, being built** (2026-12-23, branch `scoring-round`, joined with 5.3; [scoring-spec.md](design-round/scoring-spec.md)). The user picked Big numbers. Release 1 of six, "See it", for everybody and
  changing nothing, is built and checked, over 5.4 and the old design's removal, and **waits for the user's yes** (BACKLOG 831; [RELEASE-SCORING-1.md](RELEASE-SCORING-1.md); the pictures: https://claude.ai/artifact/Vf73RJcbAedV1DVfEJE1pu). Release 2, changing the
  points there, starts after that. New to reuse: `check-scoring-page.js` (it runs on a built package too) and `scoring-page-static.js` (the page's pictures with no server).
- **A moment you add is our AI's to look up: live since 5.1, December 23** (2026-12-23, branch `own-moments`, over release 5; [RELEASE-OWN-MOMENTS.md](RELEASE-OWN-MOMENTS.md),
  migration 0506). Start a game's Scoring, a show's rules and a typed game on a couch with its own rules, all one way. Left: BACKLOG 815 to 818.
- **Release 2 is checked and ready, not released** (2026-12-22, branch `release-2`; docs/RELEASE-2.md has what changes, every check, what's
  left and the speed breakdown). When the main session releases it, this line becomes its live entry. New checks to reuse:
  `real-leagues-same.js`, `crawl-copy.js`, `check-end-slides.js`, `home-load.js` and `screen-cost.js` (with `db-far.js`). Left: BACKLOG 651.
- **Cards' CPU pass live** (2026-12-18 10:07 PM ET, 4c44aec9, the user's "push and release the speed work"): Home about 0.1 s of
  server work warm, live NFL seasons no longer rebuild cards every look. **Next:** read Sunday's `[timing] home` lines; the first
  look after a release and the five small review notes are done on branch `cards` (In flight); Step 7 (one ask for what changed)
  waits on the user's two decisions.
- **Cards for every screen, live in shadow** (2026-12-18 6:53 PM ET, e7f4bc44, migrations 0481 and 0482, the user's "yes, release with
  every load checked"). The hub's standings, sports results, the Games tab and archive, episodes and a game's page each `shadow`,
  with Home's; `CARDS_SHADOW_EVERY=1` checks every load both ways (`[cards] differs` in the logs). **Every screen on:** Home, the hub
  and the Games tab and archive at 7:04 PM, sports results, episodes and a game's page at 7:48 PM (the user's word each time); no screen
  is in shadow now. **And** 79107748 (request-once for reads only: the airing reveal's "Nothing to reveal" fixed) released alone at
  8:43 PM (gys-79107748-x64, the user's yes).
- **Cards for Home: step 3 live in shadow** (2026-12-18 12:20 ET, b81f2bfc, migration 0480, the user's "yes, rehearse, push, release
  and turn on the shadow"). Home still serves today's read; one load in twenty is also made from stored cards and compared
  (`[cards] differs` in the logs). Built in the cards lane (rfl-cpu) through five code reviews (docs/PLAN-settle-once.md, "3, as built
  for Home"). Ways back: `CARDS_HOME=off`, `CARDS_VERSIONS=off`. **Next:** a week of clean shadow, then the user's word to switch Home on
  (BACKLOG 506, due before `on`, is done on branch `cards`, not released). The hub's standings are done on branch `cards` too (not
  released: `CARDS_HUB`, migration 0481 to rehearse; PLAN-settle-once, "3, as built for the hub's standings"), and so are sports
  results (not released: `CARDS_SPORTS`, no migration of its own; "3, as built for sports results"), and so are the Games tab and
  the archive (not released: `CARDS_GAMES`, migration 0482 to rehearse; "3, as built for the Games tab and the archive", with the
  sports review's findings 1 and 5 to 8), and so are `episodes` and a game's page (not released: `CARDS_EPISODES`, `CARDS_PAGE`, no
  migration, `CARDS_FORMAT` 5; "3, as built for a game's page and `episodes`"; the reveal stays today's way by design: its own write
  moves every game it reveals). That step also changed today's `episodes` read (who's still in fills a copy, not the request's shared
  state: BACKLOG 513 is a second thing noticed there, left for the main session).
  The hub review's three findings are fixed (d14ab167), the Games tab review's three (fedd386f), and the review of `episodes` and a
  game's page's five (da277970), and the release review's five (PLAN-settle-once's "The release review": the branch is ready for the
  release); BACKLOG 511 is done (a finished game's card lets go of its column after 30 days, once a day after a
  keep), and 510 is closed, not built (a watcher's page, `others=1` and `ahead=blind` stay today's way: too rare to pay for). All in
  PLAN-settle-once's "Since" under the page and `episodes`.
  **For the main session:** 0482 also closes a gap in Home's production shadow
  (an edit to a couch's shared rulebook, "Make it ours", moved only its first game's cards), and `CARDS_FORMAT` 4 makes every kept card
  again once.
- **One call per screen: step 2b live** (2026-12-18 06:14 ET, 42092630, the user's "Yes"). The reads a screen starts together go as
  one call and share their reads on the server: opening a show is 14 calls, not 30, with about 40% less CPU and database reading
  (docs/PLAN-settle-once.md, Step 2's "2b, as built"). Step 0.3 came with it, a check of a whole visit against its ceilings:
  `node scripts/dev-test/cpu-cost.js visit`. Back out: `SCREEN_CALLS=off`. **Next:** step 3, Home's one heavy read (`/api/me/home`).
- **Live nights: step 4a live** (2026-12-17 23:27 ET, d35de15a, the user's "yes, keep 15 s, rehearse it, then push and release"). A watch
  along asks one cheap version instead of polling its reactions, calls and the badge; a phone watching along costs about a third of the
  CPU and a fifth of the reads (docs/PLAN-settle-once.md, Step 4's "4a, as built"). Back out: `NIGHT_ASK=off`. **Next:** read production's
  numbers after a real night; check-new-watch-along.js is behind the redesigns (BACKLOG 489).
- **Production moved to Oracle's free machine; step 1 done** (2026-12-17 night, the user's word at each step). Vercel paused the
  team for its CPU limit; the user chose $0. `gys-app-micro` (x86, 1 GB) behind Caddy, DNS switched in Cloudflare, settings
  copied in by the user's windows, the bot's keys moved both ways, new push keys (people turn notifications on again; everyone
  signs in again: a new sign-in secret). Releases: `bash scripts/server/release.sh` (docs/DEPLOY.md); a push to master deploys
  nothing. Step 1's slimming ran: 42 games, 34.9 MB. The wait for the Arm machine was called off on 2026-12-22. **Next:** a GitHub Action for releases; the preview service; the bot clock's past `next` (2026-10-05).
- **Vercel's free CPU ran out, and Home costs a tenth of what it did** (2026-12-17; pushed on the user's word, "yes, push the fixes",
  d46ee7dc; no migration). 4.36 of 4 hours in 30 days with one couch on the app: every sports game carries its league's whole roster and
  each read copied and re-scored every game. A Home read 1,953 to 188 ms of CPU on a restored copy, 204 answers identical.
  docs/HOSTING.md (Alerts, Changelog) has the limit, what a pause means and the hosts compared; `scripts/dev-test/cpu-cost.js` measures a
  read's CPU. Report: https://claude.ai/artifact/8BEk1RJoJLQRLstJprcpYe. Its plan, [PLAN-settle-once.md](PLAN-settle-once.md), and the
  restore fix are pushed (15bd90fb). **Step 1 is live** (d389093c, on the user's "yes, push step 1, then run the dry run"; no migration): a game
  that names nobody, a Pick'em, carries and sends no roster (an NFL season's games list 3.2 MB to 14 KB; the plan's Step 1 has the proof).
  **Next:** the dry run of `scripts/slim-rosters.js` on production, then the user's word on the real run (fresh backup first); the plan's
  decisions.
- **Episode results compared, and moments that can't be read two ways** (2026-12-15; each pushed on the user's word, last 792af9b5; no
  migration). Looking an episode up again shows What's different (conflicting, new, not in the new results; a tick means it counts,
  anything else is crossed out: `src/new/desk/compare-list.tsx`, docs/design-round/look-again-shape.md). A ChatGPT link that breaks
  mid-way is mended from the copied reply (`mendAddress`). Every AI question names the show's country. The research prompts ask for
  moment names that stand alone (BACKLOG 481). Season predictions on Tonight read in words; late joiners are BACKLOG 480.
  The Traitors, changed on the desk: Australia 3 lost the Turret's moments and "Each point at the Mission"; US 5 and 6 lost "Won a
  Shield", "Traitor banished" and "Faithful banished", and "Picked first/last" name the Mission team. An existing season takes a
  renamed built moment only when its rulebook is next saved. Left for after the Australian season: "Shared the reward from the
  Mission". `check-look-again.js`, `check-season-said.js`, `check-show-asked.js`, `answer-link-trial.js` in scripts/dev-test/.
- **Nothing past your episode from a runner's to-dos** (2026-12-15; pushed on the user's word; no migration). On a finished season at
  Episode 1 of 12, the hub said "Fill in episode 9's results" and Tonight "3 exits are missing from Episode 12". Now a game at its own
  pace asks for an episode's results only once somebody has reached it (action-items.js paceReach), and the missing exits are asked
  about only past the finale (backstage.ts neverLeft). A reveal of an episode whose results never came is refused, and moves nobody
  (season-episodes.ts refuseHole). `scripts/dev-test/check-behind-todos.js`.
- **Which way out counts** (2026-12-15; pushed on the user's word, "commit push now"; no migration). On a show with two ways to send
  someone home (The Traitors) a survival pool or a guess at who leaves can count murders, banishments or any way out, and a prediction
  sheet asks "Who's murdered?" and "Who's banished?" apart. Other shows and running games are unchanged.
  [PLAN-at-risk.md](PLAN-at-risk.md); story https://claude.ai/artifact/XHVbCFqzvH9ihZcseMxsvn; left: BACKLOG 478, 479. Planned and
  parked the same day: starting a game at a later episode without spoilers (BACKLOG 477, [PLAN-later-start.md](PLAN-later-start.md)),
  part of which is a spoiler live today on the Join sheet.
- **One matchup, made your way, and the quick way in** (pushed 2026-12-13 on the user's "Push to master", 20464023, from lane
  `rfl-sports-tape` branch `e3-matchup`; no migrations). Round e3x (BACKLOG 471: a one-game draft from both teams or one, positions
  with flexes, what scores, a captain, a bench, own pace's Show the score locking you in), projections (BACKLOG 472: Sleeper's NFL
  stat lines scored by each game's table, Projected · Actual on the Players tab; its terms are non-commercial, docs/HOSTING.md), round
  e3y (BACKLOG 473: Start a game's "What's it on?" with your teams first, the draft first on a matchup, Play the <team>) and round e3z
  (BACKLOG 474: a + at Home's top and the icon's shortcut, On now & soon, Every team). Stories: https://claude.ai/artifact/8z3ge1g7n3rW25q5QzF7Cr,
  https://claude.ai/artifact/7G4TdnMox2P92diWYKRdrR, https://claude.ai/artifact/7BMNrkpBZYtotyLMNQkkWK. Guests by QR are planned,
  every decision in, the build waiting on the user: [PLAN-guests.md](PLAN-guests.md).
- **The hub's speed pass** (pushed 2026-12-13, last b3016fab; BACKLOG 475, docs/HOSTING.md Changelog): functions in `cle1`, the
  embedding model only in routes that embed, Home's reads kept on the phone (`kept-reads.tsx`), the home's `sports` flag gating every
  sports read, the week in two parts (schedule first, scores last, a held score never sent: `week-parts.ts`, `week-scores.ts`),
  Sleeper's week cut to 108 KB, never a blank page (`loaded.tsx`). **Next:** read the `[timing]` lines in production's logs after
  one real Home load (home 1.5 s, hub 3.7 s, sports results 6 s on the user's account, test data 50-250 ms: likely round trips per
  game) and fix what they show. Standard: [hub-speed-standard] in memory (well under 2 s, never blank, cheap).
- **Early access asks two questions before the list** (2026-12-07; the user: "a how did you find us, what show are you interested
  in creating a game out of question so i can guage interest and possibly prep the app for their arrival"; then both required,
  shows plural, the desk and an email; pushed on the user's word, "looks good, you can push this live"). A waiting account's
  first run step 4: the shows it follows preset as chips, others typed, where it heard about us, then "You're on the list" says
  them back (Change). Desk › Settings › Who gets in: each Waiting row's answers and a tally; a person's page too; each answer
  emailed to every admin. Migration 0471 (one new table, early_access_answers); src/lib/server/early-access.ts; story
  https://claude.ai/artifact/7SAyKTW9ggsQUTdcBpV7LT, its frames from scripts/dev-test/story-early-access.js. The gate: tsc,
  eslint src (BACKLOG 26's three), npm test 2,925; check-new-way-in.js's new steps all pass.
- **Episode write-ups written by the clock again** (2026-12-06; the user saw no summaries on Tonight for Survivor; pushed on the
  user's word, "push summary fix"). The research clock's last job (runDueRecaps, 30db5e3f) never ran in production: it was skipped
  whenever the call had "run" a catch-up step, and runDueCatchUp answers a list, so its empty `[]` read as one. No episode aired
  after 2026-11-20 had a write-up (S51 had Ep 1-9, filled by hand), and the clock's `next` stayed in the past, so the VM's tick
  called every ~5.5 minutes since 11-23 (the database kept awake). Fix: episode-recaps.ts askedBeforeRecaps (tested). No migration.
  The gate: tsc, eslint src, npm test 2,916.
- **A sports league's results and Your picks; a league opens on Schedule** (2026-12-06, two design rounds; pushed on the user's word,
  "looks good, push to prod": f0cd383a, dpl_EvFQFo4sMRT6jeRYkDMiWSsyPksP, ready 03:39 UTC; its logs since: only the usual pg SSL
  notice, no 5xx). No migration.
  - **Results** (BACKLOG 425; story https://claude.ai/artifact/YaeyhysaGA1QQvAZw6Tuya; docs/design-round/sports-results-*.md): each
    finished sports game says your pick, ✓ or ✗ and its points, who won with the couch; Your picks (a line atop Games, a page:
    the rate, by week, kind, team, against the couch, a row each pick, every number a filter). GET /api/sports/results
    (src/lib/server/sports/results.ts, src/new/sports/results.tsx). The game page's over/under result ("It was undefined") fixed.
  - **Schedule first** (BACKLOG 426; story https://claude.ai/artifact/Q3F56Z4hxH989FPtmHn9KY; docs/design-round/schedule-merge-shape.md):
    This week retired; tabs Schedule, Games, Players, Chat; Scores · Standings · Playoffs (a playoff picture: standings.ts
    playoffPicture); Your team on top; a card you play on opens with a band of your games (StakeHead).
  - **The gate:** tsc, eslint src only BACKLOG 26's three, npm test 2,915 of 2,915. No local production build (the dev server on
    :3013 was up): Vercel's build is the build. Worlds: scripts/dev-test/results-world.js (`--clinch --due`).
- **The couch quieter about sports; a league's front page organized by the game** (2026-12-06, a human walkthrough design
  session; pushed on the user's word, 4dce307d, dpl_Fu2yRg7rGGUk1rdpVYopVE2a7Tb5, ready 01:09 UTC; production's logs since: only the
  usual pg SSL notice). Story: https://claude.ai/artifact/Vto3B57iLC32iU3erSEkPE. The journey
  [design-round/couch-quiet-journey.md](design-round/couch-quiet-journey.md); walk round 22 ([WALKTHROUGH.md](WALKTHROUGH.md),
  `walkthrough.js --world=busy`, `scripts/dev-test/busy-couch-world.js`); story frames `scripts/dev-test/story-couch-quiet.js`.
  - **The hub:** On the couch leaves sports out (a sport's chat, sports games started, laps, league follows: couch-hub.ts feedFor);
    who's watching now leads it, any show or game, live or own pace, never a score (src/lib/server/watching-now.ts).
  - **A league's front page, organized by the game itself** (round 22c, the user: "game should be just organized by actual game"):
    Your move · On now and Coming up, each matchup you have a stake in as its card with your games on it beneath (your pick, "to do",
    who's watching, the couch's games on it to join) · Longer games (a week's Pick'em, a team's season) · finished folded · the
    couch's own matchups folded to one line · Standings, the couch's divisions with All standings in place (src/new/sports/
    your-games.tsx; each game's matchup from /api/sports/mine's `times` and couch-joins.ts `event`).
  - **The Games tab:** by matchup too (each game's head with both teams' marks); With the couch the same, one-person games folded into
    Playing alone, a started one-game game never offered.
  - **22d** (the user: "Looks good continue", the recommendations taken): Just me at Start (nobody joins, the couch isn't told), a
    watching line opens the game's sheet, no couch setting for sports in the feed, "Pick'em · Week 12", Up next named by the game,
    Rivals' Join on a meeting with a rivalry, one watchers read, DESIGN.md's 14px `body-small`.
  - No migration. The gate: tsc, eslint, npm test (2,914); walk round 22d 34 of 35 checked as expected. Leftovers: BACKLOG 424
    (one-tap sports starts have no Just me).

- **Describe on a sport's page asks the small request** (2026-12-06, de6f9e66, ready 22:15 UTC). Pushed on the user's word: "Yes
  push". No migration. [PLAN-describe-anything.md](PLAN-describe-anything.md) D1b.
  - **What went out:** a sport's first ask sends its page's own games (a median 15,400 characters against today's request's
    37,700 on the bank's sports pages), with today's request its fallback; Describe draws a sport's games with the gallery's pictograms; a sure
    answer names its game as the gallery does (a guillotine league had read "Weekly Lineup").
  - **Why it went:** on the 35 held sports descriptions on ChatGPT it found the game all 35 times (24 right, 11 a fair choice),
    none wrong; today's request found 25, with 6 wrong and 3 lost.
  - **The gate:** tsc, npm test (2,912), a production build; eslint src only BACKLOG 26's three;
    `scripts/dev-test/check-describe-sports.js` at 390, ALL PASS.
  - **After the deploy:** its first 15 minutes, 143 requests: 141 OK, 2 signed out, no 5xx; only the usual pg SSL notice.
  - **Rode along:** the Pick'em session's HANDOFF and BACKLOG 423 (d987e467).
  - **Measured on all 140 sports descriptions on ChatGPT** (after the push): found the game 137 times against today's request's
    111, sure and wrong once against 16, a median 18 s against 32 s (the plan's D1b table).
- **A week's Pick'em: one sheet, informed picks, picks at kickoff** (2026-12-06; the user: "Implement and push when ready"). No
  migration. Walkthrough round 21 ([WALKTHROUGH.md](WALKTHROUGH.md)); the journey
  [design-round/week-pickem-journey.md](design-round/week-pickem-journey.md); story https://claude.ai/artifact/3V9Hg6t1YnpFfU1aMoeFu1.
  - **One move:** the hub's strip counts a week's sheet once; This week's cards are its picks (no second one-game call); a game's
    sheet names the week; the move counts games and opens on the picks (`?to=move`).
  - **The picks:** save on each tap; kickoff, channel, logos, records, "Favored by", Go with the favorites (Undo); the couch's fans
    as nameplates.
  - **Matchup** (`GET /api/sports/matchup`): the odds, records, last five, points, who's hurt as player plates, their meeting;
    held for anyone hiding scores; also folded on a game's sheet.
  - **Picks at kickoff:** each game's picks show when it starts (answers.ts), on the picks, This week's cards and How it plays.
  - **The gate:** tsc, npm test (2,909), eslint src only BACKLOG 26's three. No local production build (the dev server on :3013 was
    up): Vercel's build is the build. Leftovers: BACKLOG 422, 423.
  - **After the deploy** (3f58045b, dpl_3Rb51MpSXKztPKco7UqtTtP8aBY6, ready 18:48 UTC): no errors in its logs (only the usual pg
    SSL notice); `/api/sports/matchup` on a real NFL game in 0.6 s with the line, records, last five and injuries with headshots.
- **Describe's small request, and Describe on a sport's page fixed** (2026-12-06, 824e8064). Pushed on the user's word: "I'm
  okay with pushing to prod early too if all we are doing is measuring ... if we have something that could be considered a
  'base' feature". No migration.
  - **The gate:** tsc, npm test (2,897), a production build. eslint src shows only BACKLOG 26's three, as before.
  - **After the deploy:** production's first 100 requests were 97 OK and no 5xx.
  - **What went out:** everything since 2026-12-04.
    - The calls and fixes lanes, below.
    - Describe's D1 to D4b ([PLAN-describe-anything.md](PLAN-describe-anything.md)): the choice screen, the team and the draft
      controls, the questions from a bank.
    - The small request with its new-moment line: 151 right, 4 sure and wrong of 224 on ChatGPT; about 32,000 characters
      against 50,000.
    - BACKLOG 404, 412 and 414.
    - Our check on a sport's page (the sports check D1b found it): a sport's standard game named by its id builds that game,
      and a categories or roto game gets no points table. Before, both lost the game.
  - **Still measuring:** the sports check on ChatGPT (D1b), and the shortlist request (D3b, paused at 92 of 224).
- **The watch along, split** (2026-12-04, code at 25ebc02e, pushed on the user's word: "when we are all done with the plan i want
  to commit merge and push to prod"; no migration; compare-totals on the 12-02 backup: 15 leagues, no league moves).
  [PLAN-watch-along-split.md](PLAN-watch-along-split.md) W1 to W7, built in the lane `rfl-watch`: the show's watch along on the
  sports split with Reddit in its chat; every card and call folds on both live views; the cast card pinned first (a show's rail,
  sports' Players with live Q and OUT) with its calm stats top (Who and When, Tonight, This game); Score it by stage; covered
  results held to see, with the chat held behind them; marks timing results for everyone behind, across couches (only the time
  crosses); a show's columns in full words on every stats table. Story: https://claude.ai/artifact/PRcyjipMBx1dFB6efprPut. With it,
  all of `show-calls`: BACKLOG 346 to 350 (Make a game's polish and the player picker), with their stories' recommended picks (the
  user: "ship them with your picks"). Leftovers: BACKLOG 355 to 363.
- **Round 19: a watch along's every made game and the human guards** (2026-12-04, 9a727a1e, pushed on the user's word; no
  migration; compare-totals on the 12-02 backup: no league moves). [WALKTHROUGH.md](WALKTHROUGH.md) round 19 (`walkthrough.js
  --world=watch`) and [PLAN-make-a-game.md](PLAN-make-a-game.md), "Round 19's fixes": a pool picked in private reveals at its part's
  start, a call made during a stoppage opens and settles, the Undo toast keeps clear of the answers, Start it and Undo don't wait
  for the page's reads, answers show at once, the pool's Change, a call's take-back said with Undo, Skip to live's Undo, a failed
  Send said. Story: https://claude.ai/artifact/Vc7WF5D5qBSUndEqFuRmiP. Then BACKLOG 346, 347 and 349 (cae0c907), and 348's design round, live since 2026-12-04 with its
  recommended picks (the user: "ship them with your picks"; story https://claude.ai/artifact/EsGneue1b657dhmtTqWZxE; docs/design-round/make-a-game-r20-*.md;
  WALKTHROUGH.md round 20), then Make a game's player lists in the picker (695edcef) and BACKLOG 350, every sports player list in
  the player row (live since 2026-12-04, its recommended picks; story https://claude.ai/artifact/PTQGAnPf8Bgkh2VmbTuHLq; docs/design-round/player-picker-350-*.md;
  `scripts/dev-test/story-player-picker.js`). All of `show-calls` went live with the watch along split (above), 2026-12-04. Next: 351 and 352.
- **Make a game on the game on now, never "The season's over"** (2026-12-03, 22a93721, pushed on the user's word mid-game; no
  migration). A made game took the first of the couch's seasons with the game by id (production's: a one-game "Chiefs at Rams" season,
  over once its game began); now only a season where the game is an episode of its own, the team's first, and a season isn't over to a
  start that includes the game on now. [PLAN-make-a-game.md](PLAN-make-a-game.md), "Round 19's fixes"; check `check-make-on-now.js`.
- **Show calls: Make a game on a show's episode** (2026-12-02 evening, pushed on the user's word, an episode night; migration 0467
  `show_calls`, rehearsed on a Neon copy of production; rollback snapshot `pre-showcalls-2026-12-02`, 7 days).
  [PLAN-show-calls.md](PLAN-show-calls.md) steps 1-6: what's offered at your point from the rulebook and stage, calls answered at
  each person's own moment, decided when scored (Score it's Calls waiting), research's correction as a quiet morning notice,
  carry-over the morning after, the live view's game button, Tonight's and the Games tab's doors, the over/under, computer players,
  how the calls went on Tonight and Episodes. Design: [design-round/night-game-journey.md](design-round/night-game-journey.md).
- **Make a game steps 1-5, Watch along late or after, a sports game's place, picking by the numbers** (2026-11-30, pushed in
  steps through 792320dd; migrations 0464 `sports_plays`, 0465 watch-along places and 0466 `sports_call`). [PLAN-make-a-game.md](PLAN-make-a-game.md)
  steps 1-5 (part of a game in the engine, what a part game counts, kinds of play, the sheet, calls in the chat) and BACKLOG 308 (a
  call outside the chat); BACKLOG 306, slices 1 and 2 ([the journey](design-round/watch-along-late-journey.md)); a sports game's
  place (54ec3f11) and its name in lists (305); [PLAN-player-stats.md](PLAN-player-stats.md)'s build (the Players tab with any span,
  the one stats table, Pick · Stats); Start a game's redesign, designed (1d93ef82, BACKLOG 316); the live view's top strip with your
  calls (4f4c6933) and a closed call's answers as a line of words (792320dd).
- **Sports polish, NFL first, and walkthrough rounds 1-3** (2026-11-29, branch sports-polish, pushed on the user's word; no
  migration). [PLAN-sports-polish.md](PLAN-sports-polish.md) steps 0-6: the game card's row is the call (no split row), This week
  in the order you'd ask (your team's game first, More to play after), a game's sheet leads with its card, the phone's back steps
  one level in every sheet, the Schedule tab opens the league's, football schedules by week, the live view's X goes back, toasts
  rise from the bottom above the screen's floor, Every team lists the teams where there are no standings, Your moves keeps a pick
  on close, a reveal left early is offered again, Start a game keeps a setup left part-way. Human-like walkthroughs:
  scripts/dev-test/walkthrough.js (`--world=show,sports,more`) and [WALKTHROUGH.md](WALKTHROUGH.md); BACKLOG 279-292 closed.
  Stories: https://claude.ai/artifact/PRtBd1VnVLNYk7bfsruck8 and https://claude.ai/artifact/JvJWQQnUd1ZtpfpwtPXSSj.
- **casual-backend: Tonight E, the live view with Reddit, community scoring, a sport as a show** (2026-11-29, pushed bf544832,
  a fast-forward of master; migrations 0457-0463, rehearsed on a copy of production that day, rollback snapshot Neon
  `pre-casual-2026-11-29`, 7 days). Tonight mock E (PLAN-tonight-e.md). One live view for a show's episode and a sports game, two
  clocks, the room's couch and Reddit layers; Reddit's game and episode threads read on demand in order, kept 3 days, swearing
  masked unless shown (PLAN-live-view.md; REDDIT_CLIENT_ID and REDDIT_USER_AGENT in Vercel's Production). Community scoring's
  backend and screens (PLAN-community-scoring.md). A league is a show: This week · Schedule · Games · Chat, the game card with a
  call in a tap, no team pages (a team's schedule, MLB's month with series bands), the game and series sheets, Suggested, TBD
  times, the season series, the division picker (PLAN-sport-show.md, its "Left of slice 5" list still open). Stories awaiting
  the user's look: league pages https://claude.ai/artifact/Ji5vueqN5r4ZY6p8AMzFLa, live view
  https://claude.ai/artifact/8Re4AKctg2eowArwrxxWe2.
- **Every show gets write-ups and headlines** (2026-11-23, pushed 30db5e3f and 4d78f775; no migration). The bot research clock's
  last job asks for the newest 10 aired episodes of every followed or played season that lack one, two hours after each ends.
  It retries after 6 hours, or a day if an ask found none (episode-recaps.ts runDueRecaps). Before, a game's season (Survivor)
  never got one. The reveal's "In this episode" plays after the vote cards when someone left. The answer reader takes the
  bot's whole JSON even after a cut-off copy. Survivor 51's 9 were filled at once (scripts/recaps-now.js, two asks; Ep 2 came
  without a headline). Production's 4 followed seasons and the couch's leagues fill by the clock. The AI's vote counts aren't
  checked and vary between asks (Ep 1: 6-2, 5-3, 2-1): BACKLOG 259.
- **"In this episode" on Tonight** (2026-11-23, pushed 5b2ec44d; migration 0456 not rehearsed: it only adds a nullable column with
  a length check): Last time shows the episode's write-up under who left, as the stat plate's dark sibling, with an AI headline
  of at most 45 characters (recap-text.ts HEADLINE_MAX: one line on an ordinary phone, two at most). The recap search writes a
  headline with every new write-up; production's 25 were filled once on the user's word (scripts/headlines-once.js, through
  .session-loop/headlines-prod.ps1; none left without). The panel shows only when the write-up names someone who left, the
  headline only when it agrees too; Episodes' "What happened" now shows a competition's write-up. Notes:
  design-round/tonight-writeup-*.md; leftovers BACKLOG 259-261.
- **League art** (2026-11-23, merged and pushed 4e26b302; migrations 0454-0455, not rehearsed on the user's word: both only add a
  column with a default and a table): a sports league in Your shows is a 126 px band like a show's, with art and its season as a
  ruler; a gear on the league's bar opens Your settings for the league (each choice shown as your own band). Art is yours, else the
  couch's (its owner's choice, else the first member's), else the league's own photo; anyone can upload their own picture (the
  takedown and safety steps skipped by the user's call: PLAN-team-logos.md, "An exception"). Only football has a photo of its own;
  the rest wear Arena until Gemini's billing is paid (prompts ready). Notes: [PLAN-sports-couch.md](PLAN-sports-couch.md) A2b.
- **Sports on the couch, B2-B4 and C1-C4** (2026-11-23, merged and pushed 03b87f38; migrations 0451-0453, rehearsed on a copy of
  production; the snapshot `pre-sports-couch-c-2026-11-23` keeps 7 days): a team's own page, Add a show or team's search, a game's
  sheet with Play; rivalries (a quick Winner and margin game when two couch members' teams meet), a lone fan's calls (back or fade,
  a calls record, I'm watching), the victory lap (a GIF after a win), and solo play (a fan on no couch calls his team's games, calls
  the season, drafts against computer players; one engine change: a team's wins as a question). Stories and notes:
  [PLAN-sports-couch.md](PLAN-sports-couch.md); leftovers BACKLOG 255-258. Next: C5, the couch's games.
- **Sports on the couch, A1-A3 and B1** (2026-11-22, merged and pushed 56127b49; migrations 0313 and 0314, rehearsed on a copy of
  production; the snapshot `pre-sports-couch-2026-11-22` keeps 7 days): the hub's scores strip under the guide bar, the league card in
  Your shows, following a league (your team per league), and a league's page with This week, Scores, Games, Standings (ESPN's
  standings, a new read) and Chat (the couch's room, a thread per game). Stories and notes: [PLAN-sports-couch.md](PLAN-sports-couch.md);
  leftovers BACKLOG 254. BACKLOG 254 (k): Hide sports scores reads as on until it's known.
- **The finale through research** (2026-11-22, 645c1303; no migration; compare-totals and a night's places: no league moves):
  a night's places by how each finished, a finale that scores nothing goes final, and research is told the finale's winner
  and finalists leave (BACKLOG 116; proven on the tapes).
- **The pool's finale rule** (2026-11-22; no migration; compare-totals: no league moves): How it plays says only the winner
  survives the finale, and the finale's pick asks "Who wins?" (BACKLOG 115).
- **Before Ep 10** (2026-11-22, pushed 5fb4babe; no migration): sign-in shares the app's guarded database pool and skips
  Better Auth's cold-start schema check (BACKLOG 39); Not yet's save is sent so it outlives the page (111).
- **Settings overhaul, Round 4** (2026-11-21, pushed 03730f59; no migration, no scoring change): the words and the ripple. Start a
  game and Manage this game use one set of words (Relaxed · Standard · Strict, Freeze rules and joining, Customize the rulebook,
  Fewest points first); nothing points at Backstage (pushes, errors, the tab's title Games you run); one Recommended tag; every
  confirm ends with Not now and Leave the pool is a hold; How it plays says when a new moment counts and that the bench fills an
  empty slot (BACKLOG 243); Start a game's Waivers turns back on (it couldn't); Lineups hidden gone. Recent changes keeps its name
  (the user's pick). Story: https://claude.ai/artifact/5mLdnBLiwQik8SiK3BifEz. [PLAN-settings-overhaul.md](PLAN-settings-overhaul.md),
  Round 4.
- **Settings overhaul, Round 3b** (2026-11-21, pushed af417333; no migration; compare-totals: no league moves; golden 7 seasons the
  same): changing a game once it's under way. The lock's states by effect (open to whoever hasn't watched, open to everyone, locked
  for everyone); real Undo for the lock, late moves, questions, the freeze and computer players; How long until a phase starts and
  waiver timing; when the show adds a moment mid-season, each game's rule (from the start, the next episode, or the players' vote;
  Survivor and The Traitors default to the next episode); a runner sets a move someone forgot; an empty slot fills from the bench
  (new games); runner jobs and votes as quiet lines under the strip. Story: https://claude.ai/artifact/SCCquWVBtn7qhotipLmcyx.
  [PLAN-settings-overhaul.md](PLAN-settings-overhaul.md), Round 3.
- **Tonight's night and the Games tab** (2026-11-21, pushed f5fddc1c; no migration; carries settings Round 3a, already on origin):
  Tonight is the night (each game you play a row led by its name and length, one-episode games first led by who won, opening to
  everyone's night; bingo and trivia as Last time's expander; a watcher sees no game's results), the Games tab is the way into games
  (the next episode's one-episode games first, yours and the couch's to Join, Start one; your longer games a row each; longer games
  to join; your record), a game's page is the season. The strip names a pick's game beside another pick game. Every kind of game
  has a Tonight row (src/lib/game/night-rows.ts) and docs/UI-REVIEW-MAP.md lists the screens each engine change reaches. Stories:
  https://claude.ai/artifact/1y8nHXhkub2XuSiMwwWykp (Tonight) and https://claude.ai/artifact/5D9STJ6R4jFVgtkKEdCdpx (Games);
  docs/design-round/tonight-night-*.md and games-launcher-*.md.
- **Settings overhaul, Round 3a** (2026-11-21, pushed 535e2ecf; no migration): Backstage retired; each game's Manage this game (a
  gear on its bar) with its jobs, its waiver week in place, Who's playing per game, rename, remove from one game and Stop; Games
  you run on the show's ⋯. Stories: https://claude.ai/artifact/53oCgbQkJdW1e6RARGWP73 and
  https://claude.ai/artifact/6CR3eNJ5sZ2uRXfJMRUtfN. [PLAN-settings-overhaul.md](PLAN-settings-overhaul.md), Round 3.
- **Sports steps 2.7 and 2.8, with 2.8's design round** (2026-11-21, merged 1484417a; migration 0312, additive, applied by the build
  without a Neon rehearsal on the user's word; no sports games in production): a game through the playoffs ("Regular season" by
  default, or "Through the Super Bowl" on Start a game and in Game settings; a team's season takes its playoff games as they're
  listed); a game's players are its scope's (a team's season, that team's only; one game, its two teams); the team's page offers
  the scopes as "Start a game on" rows, and Start a game says whose players a draft draws from and catches one too big before
  Start ("Make it shared"). [PLAN-sports-ready.md](PLAN-sports-ready.md) 2.7 and 2.8.
- **Settings overhaul, Round 2** (2026-11-21, pushed ce891ba2; migration 0448, rehearsed on a copy of production; the snapshot
  `pre-settings-r2-2026-11-21` keeps 7 days): a gear on every show's bar opens that show's settings for you (how far you've watched,
  when a new episode airs, when results show here, notifications, hide it from your couch, leave or remove last and quiet); the ⋯
  is things to do; Where you are with Undo; Leave this game; mute until the next episode; the hub names its couch (saved per
  account); handing a couch on confirms. [PLAN-settings-overhaul.md](PLAN-settings-overhaul.md), Round 2.
- **Settings overhaul, Round 1** (2026-11-20 at midnight, pushed c440bf5f; migration 0447, rehearsed on a copy of production; the
  snapshot `pre-settings-2026-11-20` keeps 7 days): Your settings as five groups with their values (the hub's gear opens it);
  notifications as one system (three kinds, invites always, Couch chat on every couch, a show's Mute, a couch's own chat, Your
  phones, Install the app); one When results show; Privacy as one switch; Grok and the AI setting gone; signing out turns this
  phone's notifications off (BACKLOG 237). [PLAN-settings-overhaul.md](PLAN-settings-overhaul.md), Round 1.
- **Sports Phase 2, steps 2.1 to 2.6** (2026-11-20, merged and pushed d4e594cf; migration 0311 on the build; light prep, the
  user's call: no sports games in production): each NFL player locks at his own game, fantasy playoffs end by Week 17 with a final,
  lineup slots for every team sport, IR places, waivers that run (weekly for the NFL, every game day for the NBA, NHL and MLB), and
  own pace for a sports game (a team sport's seat never more than one game behind, moving on by itself; baseball by the day).
  Next is 2.7 (a game through the playoffs), on a fresh branch. [PLAN-sports-ready.md](PLAN-sports-ready.md).
- **Results settle on their own** (2026-11-20, f63b2492; no migration): the bot's latest answer counts until final results
  (noon the day after); after them a bot correction needs a second look by the bot and the game's players are told; splits
  go to the tie-break an hour later; Backstage has nothing for the couch to tick; the desk's Inbox is one row an episode the
  bot couldn't settle. POST /api/desk/settle-again ran once after the deploy. [PLAN-results-settle.md](PLAN-results-settle.md).
- **Sports in good shape, Phases 0 and 1** (2026-11-20, f1488cf1..ba8f3a8e; migrations 0308–0310, rehearsed on a copy of
  production; the snapshot `pre-sports-2026-11-20` keeps 7 days): a sport's people go into its games and fit football's slots,
  team defenses, two players who share a name kept apart, rosters kept current, injuries and byes, finals never zeroed silently
  and corrections taken, finals in the standings within the hour (the hourly GitHub job now runs `db/sports-refresh.js`), a week
  counted as its games end, and live points during games for anyone shown everything (never an own-pace seat or anyone hiding
  sports scores). [PLAN-sports-ready.md](PLAN-sports-ready.md).
- **Episode night** (2026-11-19, 50651ca4 and 7cfb1bb5): look C is the app; Lock in is a real lock (`GhostLogic.lockIn`, the
  lock-in route, Undo for a minute); a full lineup carried in from last week counts as set. Survivor 51's Ep 10 (Wed
  2026-11-25) is the first night with it (BACKLOG 110). Spec: docs/design-round/strip-night-spec.md.
- **The reveal's face plates** (2026-11-19, 9b2d1e00): everyone the reveal names is a face over a caption strip in their
  tribe's colour.
- **Start a game, redone** (2026-11-19, merged b3f3dae7; migrations 0442 saved games, 0443 deletes the practice games): the
  gallery for every start (B1), computer players in every game (E1), short games at scale (E2), the show's games and their
  archive (B3), Game settings (B4), the play pieces (B2), and E3's first slice. One production league moved on the user's word:
  Survivor 51's Outlast that starts at Episode 2 now counts from its own start (every seat 3 fewer, the order unchanged).
  [PLAN-start-a-game-redo.md](PLAN-start-a-game-redo.md).
- **One episode at a time** (2026-11-17, 5b2cd7b5): someone behind is asked about one episode at a time, with air dates and a
  GIF slot per recap.
- **The design round's steps 2–9, the scored castaway sheet and the drill pass** (2026-11-16/17, 1dd10b96 and 484c323c): the
  game page, Tonight, Episodes and the reveal, Players, the Games tab and draft room, the hub and TV guide, notifications and
  waivers, and Chat. docs/design-round/decisions.md is the record.
- **Cast properties** (2026-11-16, 4ab2e026): what a show sorts its people by, researched for every show and usable in a game's
  rules; the catch-up ran in production. Chunk 7 is the redo plan's E3.
- **Pace is the game's setting** (2026-11-14, 8b12ef71): own, live or strict, chosen when a game starts.
  [PLAN-own-pace-games.md](PLAN-own-pace-games.md).
- Everything older (the new design for everyone from 2026-10-31, the desk replacing /admin on 2026-10-29, sports on the couch
  2026-11-09, rulebooks for every season, bingo, GIF reactions, the first-time tour) is in [PLANS.md](PLANS.md) under Done.

## In flight


- **Somebody's here** (2026-12-23, branch `arrivals`, folder rfl-r3, cut from release 5's tip aee17d8fb): a push to site admins when somebody arrives, and what they've been doing on the desk. Built and checked; a release of its own after
  release 5. Migration 0505 (a new table). BACKLOG 810 to 812. docs/RELEASE-ARRIVALS.md.
- **A sport's game on one matchup, and placing a bet** (2026-12-23, branch `matchup-page`, folder rfl-redesign, cut from release-5 at 643ae5249; the user looks at the story, https://claude.ai/artifact/CDKy4F9xo3Bbka7v5xLHFR): every kind of game on one real game has one page
  (`src/new/sports/one-matchup.tsx`; a Pick'em somebody made keeps its own page again, the couch's quiet "Who wins" still opens the matchup's screen), bets are placed one question at a time (`src/new/show/bet-flow.tsx`, a show's and a sport's), and
  Waivers opens on who went home and the best people free (`src/lib/game/waiver-worth.ts`). BACKLOG 703, 705, 755 to 759. **No migration; CARDS_FORMAT and the kept reads' numbers unmoved;** one new read, `GET /api/sports/matchup/record`,
  asked only when Help me choose is opened. It joins release-5 (3a4b7ea67) with no conflicts; onto the live 4.3 alone it needs nine small joins by hand in five files (game-page, game-week, matchup/games, hero, screen). Checks: tsc clean, no new lint, 4,359 unit tests pass, `check-one-matchup.js` (new) passes; no long checks, nothing here scores a game.
  **Next:** the user's look, and its two questions (a Pick'em's own page; "Pick a few"'s rule).
- **Games, and Start a game's first card** (2026-12-23, branch `games-page`, folder rfl-sports-l6; in release-5, and the user looks at the story): Start a game opens on one game already made, whose first
  move starts it from your own next episode; Send it to someone (a link to the game, on the made moment, the game's page and Manage this game); `/games`, your games in a row and the wall; every moment's points where Scoring
  first says them. PLAN-play.md "Games, as built", design-round/first-card-shape.md, BACKLOG 710 to 719. **The release needs migration 0498** (`what_ifs`, one new table); `WHAT_IFS=off` stops the replays being made.
  Kept read: start at 2. Walk it: `games-page-story.js`. Cost of a replay: `what-if-cost.js`. **Next:** the three things in its hand-off prompt.
- **The structure audit** (2026-12-23, branch `structure-audit`, docs only): what each screen not redone yet folds into, [STRUCTURE-AUDIT.md](STRUCTURE-AUDIT.md). The user said yes to one card for a face (843: **built on `one-face`**, live once they've looked at it on five more shows; `src/new/face`, no migration, `npm test`'s one-face.test.js keeps it the only one: [design-round/one-face.md](design-round/one-face.md), "As built"), the guide into Home (846) and Games' aim (841); the other five weren't picked that day and stay open.
- **The whole app as two people** (2026-12-23, branch `persona-pass`, folder rfl-redesign, cut from release-5 at 457a30afe): scored and ranked in [PERSONA-PASS.md](PERSONA-PASS.md), story
  https://claude.ai/artifact/7e5hrbdLrCcmCvqMuzigYf. Small fixes, and one that's more than small: the own-pace reveal plays every slide Replay does (`catchUpRevealMany`'s `night`). No migration; CARDS_FORMAT 37. In
  release-5, all of it (up to 036816c3b). **Next:** the user's order for BACKLOG 700 to 709.
- **Somebody partway through a season** (2026-12-23, the same branch over the persona pass, each part its own commits: 700 first, then 701): the yellow button is Watch Episode 8 or the move due before it, never the results
  ([partway-spec.md](design-round/partway-spec.md); one part for it, `src/new/show/next-watch.tsx`), and the reveal has "Your night" ([your-night-spec.md](design-round/your-night-spec.md); its words `src/lib/game/your-night.ts`). No migration; CARDS_FORMAT stays
  37 (nothing kept changed). The story: https://claude.ai/artifact/Ben6GXnpjVvfy5vnc9BjDz. Checks: tsc and lint (`src`) clean, 4,284 unit tests on a migrated copy; `check-your-night` (new), `check-own-pace`, `check-step-through`,
  `check-strip-settle`, `check-reveal-wait`, `check-reveal-linked`, `check-reveal-first-link`, `check-new-reveal`, `check-end-slides` and `check-final-results` pass. Fail on something else: `check-reveal-asks` (as before, 681), `check-new-show`, `check-new-hub`,
  `check-gif-reactions` (one row and a screenshot that timed out), `check-keep-up` (a saved toast) and `check-new-tour` (the copy's real Saturday Night Live). No long checks: nothing here scores a game. It's in release-5
  (up to 036816c3b). **Next:** the user's look at its story.
- **Release 5, joined with everything since** (2026-12-23, branch `release-5`, folder rfl-nba): the redesign's part 21, a sport's auction (291759dd8); the sports redesign's live test of two real games (8bf54aa04); and
  release-4.1, with GitHub's master, Channels, catching up, results looked up by themselves, the calls' odds and Play alone (24bafe3bd). The reveal is one story of several episodes with every kind of game's slide in it
  (`check-run-slides.js`). What git joined by itself and wrongly is in the merges' messages and 20ff28d35. CARDS_FORMAT 38; migrations 0488, 0496, 0497 and 0498; kept reads: home, games, a game, others' games, the sports week and
  its schedule at 3. What 4.1 brings by itself is [RELEASE-4.1.md](RELEASE-4.1.md)'s and [RELEASE-PLAY.md](RELEASE-PLAY.md)'s.
  Then release-4.2: swiping between episodes, light mode gone, /play's two faults, a lighter package, and the last doors a live game's score reached somebody behind on it by. Both sides had mended those; this
  branch's reading at your moment (places.ts `momentsIn`) stays, with 4.2's rules on it: going behind takes back a score you'd asked for on every phone, nothing live had closed opens again (`seenTo`), and what's said of a
  game waits too (push-events.ts `waitingOn`). Its proofs, all passing with the kept cards on: `check-gone-behind.js`, `check-bell-waits.js`, `check-season-behind.js`, `check-picks-behind.js`.
  Found on the way: a week's Pick'em lost a pick tapped soon after another (d919801f4, live too: `check-week-picks.js`), and one final buzzed somebody holding scores twice (946714ed8). And with the last joins: "Your night"
  at the end of several episodes lost games under the reveal's buttons (b1dd6711e), and asking whether a draft's done wrote on what a page's reads share (dfcf1937c).
  Then the persona pass (036816c3b), whose own-pace reveal plays this branch's slides, with Watch as the yellow and "Your night" after the recap (a slide too long for its phone says less over the ladder first, then
  the ladder shows the rows that fit: reveal.tsx `Fitted`, reveal-slides.tsx `Tight` and `useRoom`); and release-4.3 (3f93a4657): the front page, a new person's first evening, and one door to your settings, so no gear on any bar
  here either (a game's ⋯ opens with Manage this game); and games-page (7daa6a249), whose engine changes (`GhostLogic.paceJoin`, where a joiner's seat starts; game-view.ts, no move before your own start) the long
  checks have to cover. Migration 0498 with it; kept read `start` at 2. GitHub's master as release 4.3 went live (d3961b901) is all in it. A longer game's card in Games' row goes by the clock, as a matchup's does
  (your-row.ts), so it never leaves the moment its last game ends.
  **Next, the main session's:** the long checks, the copies of production (`reveal-copy.js` and `home-copy.js` too), the release.
- **Release 5, merged and walked** (2026-12-22, branch `release-5`, folder rfl-nba, over release-4's cd158d11d): the redesign to part 20 (3afc867bb), the sports redesign's 65 parts (f6032cf9f) and Play's pictures
  and wall (d26ea5a32) as one. Walked at 390 x 844, the main screens at 667 too; the branches' own checks pass on it (`check-start-a-game.js` stops where it did, at Computer players' controls: 618), on a server that freezes what's shared, with the kept
  cards on for the later half. Migrations 0488 and 0496; CARDS_FORMAT 35; nine kept reads at 2. A read made at your own moment on a sports game is kept apart from one made live, once a request too
  (league-read.ts, season-games.ts). Head to head, Team battle, Race and Twist start with replacements on. **At its release** the hourly job starts opening drafts at their set time and reminding about twists by itself
  (part 19). Three faults of release 4's own are fixed here, a commit each: a tap dropped after a scroll (kept-reads.tsx), blank answers on a season's Calls, a draft's read stamping what the page shares.
  Left: BACKLOG 677.
- **Settle by hand, built, waiting on its proof on a copy** (2026-12-22, branch `settle-by-hand` from `release-3`; for after it). An answer is judged by what the episode had when it came, so a result decided on the
  desk no longer sends the rest of an older episode out of the games: [PLAN-results-settle.md](PLAN-results-settle.md), "Two looks after final"; `check-settle-order.js`. No migration.
- **Release 3, merged** (2026-12-22, branch `release-3`, folder rfl-nba): release 2.1 with the new Episodes tab (`tonight-motion`) and every stat (`episodes-round`) as one branch. The doors between
  the two are joined both ways, and what phones kept under 2.1 is proved on it (`check-episode-doors.js`, `check-kept-version.js`). Migration 0492. Plans: [PLAN-episodes-tab.md](PLAN-episodes-tab.md),
  [PLAN-every-stat.md](PLAN-every-stat.md); stories https://claude.ai/artifact/A16RfReGZdGDfhv1KpGhKe and https://claude.ai/artifact/RRD5UcH3sAQvSFwH4R13zo. The long checks found five faults
  in fixing a result, a broken word in the winners' row and the tab opening two seconds slower than the old one: all fixed on the branch. The fifth made the rule for all of it: a fix changes what it says
  and nothing else (PLAN-episodes-tab.md, part 2's rules). **Next, the main session's:** the release. Left: BACKLOG 653, 660 to 662, 664 to 668.
- **Survivor 51's two wrong write-ups, ready for the user's paste** (2026-12-21, branch `tonight-impeccable`). Text only; the
  results were already right (Ep 12's Thien An boot accepted since 12-10, its reward pick corrected on 12-14). Ep 1's headline
  said 2–1 (survivoR: 6–2, Aaliyah out after two failed Shots in the Dark); Ep 12's headline and last sentence said nobody left
  (survivoR: Thien An voted out 4–2, five left). `scripts/fix-episode-text.js` (unit case tests/fix-episode-text.test.js), tested
  end to end on a zt copy of restore_finale; production through the main folder's `.session-loop/fix-s51-writeups.ps1` (its
  fixes in `fix-s51-writeups.json` beside it, pinned to fingerprint cb16f424ae50a2fa: production's 12-20 text). Shown with the
  tallies stripped as every show's write-up is (recap-text.ts withoutTallies); both now pass namesAnyone and headlineAgrees, so
  Tonight shows Ep 12's panel and headline where it hid them.

- **Release 1: the final cut is `release-prep`, checked and waiting on the user's go-ahead** (2026-12-21, release prep step 3; [RELEASE-1.md](RELEASE-1.md) has every check's result). The redesign, redesign-sports to part 34 (all of the live tests' bug 3), both live tests' fixes, the busy buttons and release prep's fixes: two spoiler holes closed (a past week's final on the Games tab, a day-held league's week aged whole), the chips' whole names, the double-tap gate (check-double-taps.js, ALL PASS) and check-new-notify brought to the page (185/185). Migrations 0483 to 0487; the Neon rehearsal (e32efa9b) stands. The release is the main session's `release.sh` on the user's word; not on a Wednesday.

**Lane R (Reddit in the watch along)** (folder rfl-reddit, branch `redesign-reddit` from `redesign`, port 3031, database rfl_rfl_reddit;
the main session merges it). Done 2026-12-20: the finder for every show (season, edition, date, finale, any age; none set on the desk
finds it by name; scripts/dev-test/reddit-finder-check.ts, 19 real cases right), the thread up to your mark on opening, Reddit's
spoiler tags and (Settings › Hide names, migration 0486) names covered; the story https://claude.ai/artifact/662LDUbHeSgx5RA4EgbnwR;
decisions.md "Lane R"; left: BACKLOG 602-606. Migration 0486 to rehearse with the merge (renumbered from 0485 by the main session: faces took 0485 on redesign).

**Lane 6 (sports) of the game-type plan, beside the redesign lane** (folder rfl-sports-l6, branch `redesign-sports`, port 3028, database
rfl_rfl_sports_l6; the main session merges it into `redesign`). Part 1 done (2026-12-20): S1 week Pick'em and S2 Call it on the
league's Games tab, Home's Games sheet and Home's sports rows (lib/sports/game-glance.ts; CARDS_FORMAT 6 for a sports result's `seats`);
the story https://claude.ai/artifact/2AYNbDxUNJY6MVRxQEjDQt; decisions.md "Lane 6, part 1". Part 2 done (2026-12-20, e92b9ae9 to the
hand-off): the race graph (everyone's lines faded behind your white one; the Pick'em page and a sport's season page), the held
Pick'em standings, one name and one shield word a game, Home's sports rows; the story https://claude.ai/artifact/TSv51xt6zbTWDZxv89pwcT;
decisions.md "Lane 6 (sports), part 2". Part 3 done (2026-12-20, d2455ffe to the hand-off): the season graph on E3's taped NFL season,
the main session's seven notes, Home's mid-week place, one check and its batch; the story https://claude.ai/artifact/U4psoazAByuBWzefdn6BfQ;
decisions.md "Lane 6 (sports), part 3"; what's left is BACKLOG 590 (its part 3 note: the type pass first, once lane 1's roles are in
DESIGN.md on `redesign`; then the bell and push). Part 4 done (2026-12-20, 7f248ffe to the hand-off): the push and the bell's
line at a Call it's and a week's final (held by default, the result once shown), Show in a held row, the main session's season
notes, one check and its batch; the story https://claude.ai/artifact/Bbm1HfB2kJJs2qryi1xpxz; decisions.md "Lane 6 (sports), part 4";
the type pass waits on the merge of `redesign` (refused in the lane's permission mode). Part 5 done (2026-12-20, b2be2439 to the hand-off): one form of Show (eye + Show score / Show all N, Hide again after), one Show all per held block, a flag in the bell for a sports final, the pushes before the locks (picks open, a pick left, a Call it due: pick-pushes.ts), live scores in the glances, Hide starters in Start a game and Settings; one check and its batch; the story https://claude.ai/artifact/P9Q8smDyCBx1PBppAvLg6D; decisions.md "Lane 6 (sports), part 5". Part 6 done (2026-12-20, 3de2b2ba to the hand-off): S3's week as one table with surnames and numbers, projected totals, the matchup sheet's projected rows and stat lines (Projected | Actual once played), Settings in football words, the bell's join name and the "+1"; one check and its batch; the story https://claude.ai/artifact/6NLbaSgUZeVDajHqvmhsvn; decisions.md "Lane 6 (sports), part 6". What's left: BACKLOG 590's part 6 note (the type pass still waits on the merge). Part 7 done (2026-12-20, 35afaf0d to the hand-off): the part 6 check's leftovers on S3's sheet and page (box-score stat lines, a pair on the same stats, a played week's real lines, the held sheet's Show, the yellow Show, a week an opponent still plays as a lead); one check and its batch; the story https://claude.ai/artifact/YNzyjc71WcpF2xXsifJPxy; decisions.md "Lane 6 (sports), part 7". What's left: BACKLOG 590's part 7 note (S3's live week starts with the data; the type pass still waits on the merge). Part 8 done (2026-12-20, 1362c43f to the hand-off): S3's live week (points so far, each starter's kickoff, live, final or bye, the held week under way with one Show); one check and its batch; the story https://claude.ai/artifact/RjLNbYtcZgDMaAXcfdPM5V; decisions.md "Lane 6 (sports), part 8". Part 9 done (2026-12-20, c44f5731 to the hand-off): the main session's two calls (a week's Show covers its games still to kick off, "Show Wk 10"; each starter's points on the page's table), clinched said, who's on now at the sheet's top, secret starters shown at their own kickoff, a week's projections kept from its first kickoff, the redesign world's football at real slots; one check and its batch; the story https://claude.ai/artifact/9aXvDGwVuen8Miq4PYghG7; decisions.md "Lane 6 (sports), part 9". Part 10 done (2026-12-20, 268c735e to the hand-off): part 9's leftovers (grey means a settled pair's lower alone, projections never in the score face, the jersey number under the name, one lineup rule for page and sheet), the eye-slash in a held row with its Show named, the race chart's swatch retired for both lanes; one check and its batch; the story https://claude.ai/artifact/EEm3V1FtJybMRbDv2h68XS; decisions.md "Lane 6 (sports), part 10". What's left: BACKLOG 590's part 10 note. Part 11 done (2026-12-20, 28d4b24e to the hand-off): (d)'s states on the redesign world (--phase=before|over|tied|archived, real slots) and the pushes on a render; one deadline for picks left, your move first, a held week never "to come", no Join on a finished week, the week's name in the pushes; part 10's season-table leftovers; one check and its batch; the story https://claude.ai/artifact/4AGHtAPNSLAxso91bKZrB3; decisions.md "Lane 6 (sports), part 11". What's left: BACKLOG 590's part 11 note. Part 12 done (2026-12-20, 89bdac26 to the hand-off): the main session's two calls (a finished sports game keeps its Games sheet row until archived; archived games' picks stay in "Your picks this season"), "Pick 3 more", a held bell line's own icon and fold; S4 on the page (sports/categories.tsx: head to head's strip and two-sided bars, roto's places and table; scripts/dev-test/sports-cats-world.js); one check and its batch; the story https://claude.ai/artifact/6f48kzEehsn1THYrQTEfRx; decisions.md "Lane 6 (sports), part 12". What's left: BACKLOG 590's part 12 note. Part 13 done (2026-12-20, 4df9ff2a to the hand-off): S4's glance views (a categories game's place and latest week in categories on Home, the Games sheet and the league's Games tab; roto in roto points), the page before anything's played, part 12's S4 leftovers; one check and its batch; the story https://claude.ai/artifact/8WnHL4fZ3QTSS5k6UtRfDS; decisions.md "Lane 6 (sports), part 13". What's left: BACKLOG 590's part 13 note. Part 14 done (2026-12-20, b7c004a5 to the hand-off): part 13's choice as the main session decided it (a held Games row says the standing through your mark); S5 Squares (sports/squares.tsx: take squares before kickoff, the digits, the pays as tiles, the live square, who has what; held: the board, never the points; the "Take your squares" move; the redesign world's --squares with a play log; check-squares.js); one check and its batch; the story https://claude.ai/artifact/Ba7y8oifmWvwurJoWvNfiG; decisions.md "Lane 6 (sports), part 14". What's left: BACKLOG 590's part 14 note. Part 15 done (2026-12-20, fd6d62ec to the hand-off): a season game's week in the bell (S4 witnessed, S3 unit-tested), Squares' pushes and live square, Squares' plate (the main session's notes); one check and its batch; the story https://claude.ai/artifact/WSVMHJdPNDjKg9nTfwv72s; decisions.md "Lane 6 (sports), part 15". What's left: BACKLOG 590's part 15 note (S3's witness on the taped season, a mid-game pay, the check's leftovers, then S6 to S9). Part 16 done (2026-12-20, to the hand-off): S3's week push witnessed on the taped season, the championship named in it as the page names it; a mid-game Squares pay found unreachable for a player hiding scores (the results read stamps live games only for one who sees everything); decisions.md "Lane 6 (sports), part 16". What's left: BACKLOG 590's part 16 note: the main session's rule 2 first (sports lineups lock at kickoff for everyone: an engine change, mapped there), then the type pass after the main session's merge. Part 17 done (2026-12-20, to the hand-off): the type pass on every sports screen (the story https://claude.ai/artifact/6MAeinJoMtvqAWv9JPSxtk; decisions.md "Lane 6 (sports), part 17"); the lane paused for the main session's merge back and named-styles step. What's left: BACKLOG 590's part 17 note: rule 2 first (part 16's map), then the mid-game pay, the leftovers, S6 to S9. Part 18 done (2026-12-20, b98a142a to the hand-off): rule 2 (a sports lineup locks at each player's kickoff for everyone; GhostLogic.kicksOff), a seat behind told its week, Squares paying while its game is on, How it plays' "quarter"; the story https://claude.ai/artifact/BdEKiRt5MnYVJnrRcKJ6oR; decisions.md "Lane 6 (sports), part 18"; golden and blind passed as before, the rehearsal is the main session's. What's left: BACKLOG 590's part 18 note (a question for the main session: rule 2 for sports games of picks; then the leftovers, S6 to S9). Part 19 done (2026-12-20, to the hand-off): rule 2 for a sport's picks (the main session's answer: kicksOff widened, a missed pick says "No pick"), a sport's lineup never gated on a reveal (the mid-week sheet), Home's Squares beside picks, a held head-to-head row's week, Squares' "halftime"; the story https://claude.ai/artifact/Wix36YwZCFW5MrEwmt9au1; decisions.md "Lane 6 (sports), part 19"; golden and blind passed as before, the rehearsal is the main session's. What's left: BACKLOG 590's part 19 note (S6 to S9). Part 20 done (2026-12-20, to the hand-off): S6's best ball (the page's Counted | Missed with who counted, the week in the bell; sports-cats-world.js --games=bb); the story https://claude.ai/artifact/K1XQ9GVjjDcxwdA2rDHu4Z; decisions.md "Lane 6 (sports), part 20". What's left: BACKLOG 590's part 20 note (S6's watch along and reveal, the game-night draft, then S7 to S9). Part 21 done (2026-12-20, to the hand-off): S6's game-night draft on the watch along (your players on this game as the row's chips and in the door; nothing of the live table behind live), the draft on the page (your picks as faces, one yellow), the bell's draft turns; redesign-map-world.js --night; the story https://claude.ai/artifact/ToQw2Qb4QSbT7gYHgL4tPe; decisions.md "Lane 6 (sports), part 21". What's left: BACKLOG 590's part 21 note (a draft after kickoff is the main session's call; S7 to S9). The grid's html
and its republish need the redesign folder's frames: the main session runs `node scripts/game-types-grid.js html` after the merge.

**Behaviour changes the release notes must say** (the main session, 2026-12-20): a head-to-head lineup game (a show's Weekly Lineup
and a sport's fantasy league) shows your opponent's starters as set all week, before airtime or kickoff, unless the game's maker
turned on hiding them until the lock (settings.hideStartersUntilLock; lane 6 part 3, week-view.ts lockedMatchup `open`). New pushes: one when
a sports Call it ends and one when a week's picks end, held by default ("Bills at Chiefs is over · Your pick's result is waiting"),
the result for someone who sees sports scores (lane 6 part 4, sports/game-pushes.ts, from the hourly sports job). And reminders before a sports game
of picks locks: a week's picks open, a pick left, a Call it not yet picked (lane 6 part 5, sports/pick-pushes.ts, the person's Reminders
switch). Hide starters is now a switch in a game's Settings and Start a game.

**Faces for everyone (BACKLOG 600) is on `redesign`** (2026-12-20): Open Peeps faces drawn in the app on each person's colour, a picker
in Your profile (taken faces shown, refused on a couch), Squares' squares as faces. **The release migrates production: 0485** adds
`user_settings.face` (nullable, no backfill): every person without a picture wears a face the moment the release lands. Release notes
must say so: "Everyone has a face now; pick another in Your profile". The story: https://claude.ai/artifact/7whn8ampbC1ZYjUD8kLtyq.

**Before the redesign ships: the release checklist (must pass).** The user, 2026-12-19 ~11:47 PM (relayed): "As long as the fix is
included (or we ensure the bug doesn't exist in the redesign)". Each is a reusable check in scripts/dev-test that fails on master's
behaviour and passes on `redesign`; lane 1 of the game-type plan owns both (docs/PLAN-game-types.md):

1. **Moves from Tonight run in place** (the user ~11:35 PM: saving a move opened from Tonight landed on the game page beside its
   Reveal). A move opened from Tonight's strip, card or "N more" opens only its sheet; saving says "Saved" and opens the next due
   move; after the last, back on Tonight with "All set"; a way out at every step; never a Reveal near the run. Check:
   `scripts/dev-test/check-moves-run.js` (three due moves across three games as alex, a mis-tap and Back).
2. **Reveal's wait** (the user ~11:40 PM: "Revealing..." with no motion, the other buttons live, and a blank gap before the cards).
   Motion on the pressed control; everything else blocked and looking blocked; a double tap reveals once; the screen kept awake;
   the first card the moment it's ready, no blank frame; a failure said in place, everything unlocked. Check:
   `scripts/dev-test/check-reveal-wait.js` (a slow filmstrip from the press to the first card; a tap on Watch along during the wait
   does nothing).
3. **Busy buttons** (the user, 2026-12-20, 10:05 PM: every action button shows it was pressed and blocks more taps until it
   settles; a double effect blocks the release). Check: `scripts/dev-test/check-busy-buttons.js` (the lineup Save and Place it: a
   forced failure, a slow double tap, the X, the tab bar and Back during the wait). Built 2026-12-21 (session 45): all pass on
   `redesign`; on b9e2df61 11 lines fail (a lineup double tap and the X made 3 writes; Place it's sheet gone before the write, a
   failure losing the bet).
4. **Migration 0485 (faces) rehearsed** on a restored backup (`scripts/rehearse-migrations.js`) with the others the redesign adds.

Status (2026-12-20, lane 1 part 2): **both built and passing on `redesign`.** check-moves-run.js: 22 of its steps fail on the code
before the fix, all pass after. check-reveal-wait.js `--path=pace` (the user's own-pace reveal): 6 fail before (no motion, nothing kept
awake, a failure closing the ask, Tonight bare between the ask and the cards), all pass after; `--path=airing` (Tonight's "Seen it, show
me" and the reveal screen): 5 fail before (its loading frame among them), all pass after. Run both before a release:
`BASE=... node scripts/dev-test/check-moves-run.js` and `check-reveal-wait.js --path=pace`, then `--path=airing`, then `--path=steps`
(lane 1 part 3: the one-at-a-time guard, sam two behind; 5 fail on the guard before its fix, all pass after).

**Release 1's notes: behaviour changes so far (lane 5 adds its own).** Migrations: 0485 (faces), 0486 (Hide names in Reddit
comments); lane 4 adds none; lane 5 none so far. **First: side bets are dropped** (BACKLOG 607, lane 5 part 1): nobody can post or
call a new one (the routes say "Side bets have ended"), Start a game and Settings no longer offer them, and no new game has them;
every earlier bet's points stay in its game's totals and show as "Side bets +2" in that episode's Scores; a bet still open at the
release settles on the calls already in; the "New prediction" push is retired. Lane 4: a pool's streak counts nights, not picks (a night with two picks is one in a row); every game's
standings say "down 1" for "▼1" and "Points" for "Pts"; a pool's night lands in the bell at your reveal ("Pool Party: Ori stayed");
"All set" only where a game asks something of you (best ball and Outlast after its draft say where you stand instead); the season
grid's next column is a tick, a ring for your own move and a dash, no DUE/SET; a co-op game's night in the bell and its reveal slide.
Lane 4, done (session 38): a pool on lives says the place Standings says everywhere (lives, then points: the Games row and Tonight's
card ranked by lives alone); a fresh-picks game's reveal slide says its place ("Still 2nd · 1 point behind Riley"), never a pool's
"stayed · 5 in a row"; a two-pick night shows both faces; keys in words under a pool's season cells and the grid's next column; a
pick game's head says the move while it's due ("Pick 2 for Ep 6").
Lane 5, parts 3 and 4: a game of questions says what it asks under its name ("4 questions an episode") and names its tabs by its
noun (My calls, My bets, My ranking, Cards); My answers is a row a question, a yes/no answered in its row and every save undoable; a
tie or a void says "A tie · no points" once (never "it doesn't count either way: it doesn't count"); a season-calls game (Long Game)
shows no place before a point ("Your winner: Sharonda · still in") and its calls on one board, never under an episode.
Lane 5, parts 5 to 7: Weekly Calls' My calls a row a call with Undo, and bingo ticked on the watch along only (its row your card's
mini, its door the card); a bingo line's news held until you've seen it, its push naming the caller by first name; Bank Night's My
bets as your bank, a slip and what's on offer, each bet its own sheet (stake chips, Place it, Undo), tickets from the slip, whole
bank numbers everywhere ("1,047"), the "Rollovers" tag gone; a seat behind bets from its bonus bets only, on the page and the
route ("Bonus bets only until you've seen Ep 5: your bank waits"); Sure Thing's ranking prefilled with the likely order, nothing
saved until you save; the watch along's chips carry each game's whole name; a game of questions' row, door and Tonight card show
your answers, bets or calls with their marks; its move says the verb and the count ("Answer 4 questions", "Rank who goes home",
"Make your 3 season calls"); its night lands in the bell at your reveal ("Called It: 2 of 2 right"); the reveal draws your answers
on its slide, fresh picks' slide the night's two faces, and a calls or bingo game's slide its real table (it read every seat 0).
Lane 5's end: a game of season calls (Long Game) shows no place anywhere before a point: its plate wears your winner's face,
a watcher's says who the couch picked to win ("Mike and Sharonda picked to win · 2 each"), Standings is "Still in play · up to 44
points", the Games row "No points yet", the watch along's chip "Finale"; Calls groups the couch by pick and starts the boot order with
what went home, a face named on a tap; a bank is a whole number with a comma everywhere ("Bank 1,047", "Alex leads by 380", the end
"You won · Bank 1,952"); Sure Thing's prefilled ranking says "Filled in · not saved yet" until saved; the bell says "2 right" while some
of a night's questions wait; the finale card for a game that holds nobody says who's still in; "points" never "pts" on show screens;
the lineup sheet's starters quiet (Save the one yellow) and its lock said once; Settings' joining and waivers in plain words; the
reveal's fact in lines or right calls for bingo and Weekly Calls.
No migration from lane 5: release 1 migrates 0485 (faces) and 0486 (Hide names in Reddit comments) only.

- **The general redesign** (the user's ask of 2026-12-18 11:58 PM; lane `redesign`, branch `redesign`, worktree rfl-redesign, port
  3027, database rfl_redesign). Session 1, the map of today, done 2026-12-19: [design-round/redesign-map.md](design-round/redesign-map.md)
  (each route walked at 390, the three questions and a verdict a screen, the plainly wrong sports bits with file and line, the data
  gaps, the shared parts, the order of the pieces); the story: https://claude.ai/artifact/QQRzvSxmsDZP7U17yoWTSk. Tools:
  `scripts/dev-test/redesign-map-world.js` and `redesign-map-walk.js`. **Session 2, piece 1 (the matchup screen), built 2026-12-19 and
  reviewed by the user 2026-12-19:** every sports game you tap lands on one page (`/league/<league>/game/<event>`,
  src/new/sports/matchup/), the one-game Call it page folded in (stands); the story: https://claude.ai/artifact/Y41KSmiEgVoBLAf6EWVVry.
  **Session 3, round 2, built 2026-12-19** (the user's review: "Don't hide picks until kickoff ... more ways to predict/pick/play"):
  every sports pick game shows its picks as they're made (the spec's `shown: 'picked'` on the sports defaults and Make a game); a
  take-back you can see (Your pick, "Saved in ...", Take back, Undo after a change); More picks on the screen (the total and the 1st
  half, each one quiet couch game: src/lib/sports/game-asks.ts, src/lib/server/sports/asks.ts). redesign-map.md, "Piece 1, round 2"
  says what's built and open. No long checks ran: nothing scores differently (the answer read's visibility and a sports person
  question's catch-up gate changed; golden.js would print the sports tapes' open questions showing people, as intended).
  **Waits on the user:** production's running sports games switched to shown-as-made at a release (BACKLOG 544: a data change);
  brackets and closest numbers kept sealed (decisions.md). **Session 4, the look round, built 2026-12-19; the user chose Prime
  Time** ("I like Prime Time best, especially when we incorporate colors, show art, team logos, wherever we can. Keep going."): the story: https://claude.ai/artifact/RaDk3n5SkCL6SmPpcFwMhW (today, A · Prime Time, B · The Big Board and C · The Pool Sheet
  on the same frames, each look's motion as filmstrips, the checks, round 2's before and after, the choice). More ways to play filled
  first (most passing, rushing and receiving yards, the 2nd half, Start a game last; BACKLOG 543 built, 545 a team's own total).
  redesign-map.md, "Piece 1, the look round" says how the dev-only switch works (`gys_look`, `GYS_LOOK=` for checks) and what's open.
  **Session 5, Prime Time in, built 2026-12-19:** Prime Time is the app's whole Night look (globals.css `.dark`, DESIGN.md
  rewritten by Impeccable's documenter); the switch and the other two looks are gone; the matchup, the Lineup League's page, Home's
  scoreboard rows and the league's schedule cards carry it (src/new/sports/team-field.ts); lit means yours, and nothing else; BACKLOG
  546's words done. The story: https://claude.ai/artifact/18u6W2x8R1R9Y1EWRoGpry. redesign-map.md, "Piece 1, Prime Time in" says what's
  built and open (BACKLOG 547-550, docs/design-round/prime-time-inventory.md). No long checks ran: nothing scores differently.
  **Session 6, 2026-12-19:** real pictures in every local shot (scripts/dev-test/real-pictures.js, loaded by the world's `up`: the
  real NFL teams and players, logos as the zt couch's own pictures, made-up faces, first names, Survivor's art; nothing committed); the
  show screens in their show's colour; the Prime Time story republished as version 2. **Piece 2 built:** the matchup head the user
  asked for (half logo fading into team colour, a blended middle, the loser faded: src/new/sports/team-half.tsx) on the matchup, the
  schedule cards and the slate; the week's Pick'em as a slate page (src/new/sports/slate.tsx: your line, standings counted from the
  finals you've seen with what must happen for you to win, a row a game, each team's chance before kickoff); the schedule card never
  picks; a live game's stats lead. The story: https://claude.ai/artifact/3LCKBKq6DjKyrS7GQ1UmuE. redesign-map.md, "Piece 2" says what's built and open. No long checks ran: nothing scores
  differently (describe.js's rule words changed for shown-as-made games; the slate's count is a display).
  **Session 7, 2026-12-19: projections where a pick is made and the slate for someone not playing (BACKLOG 551, 552, built).** One
  source for a game's numbers, its line (src/lib/sports/game-line.ts: chance, projected score, total, on pace), so the slate and the
  matchup agree; Projected score on the matchup, each More picks question's projection, the leaders' projected yards (Sleeper's lines on
  the matchup read), on pace live, the projection at the final. A couch member not playing reads the week's Pick'em as the slate (who's
  playing, Join, a pick that joins). One check (a cold read, the critique, PFD's first view) and one batch of fixes:
  design-round/piece2b-projections.md. The story: https://claude.ai/artifact/XKwLzk4kwkD3DkkRTrPWHm. No long checks ran: nothing scores
  differently (the answers read's who-may-read changed, not what counts; projections are display). The user's to overturn: the slate's
  rows carry no projected score. BACKLOG 556 (the shield's words for a newcomer), 557 (projections' rest).
  **Session 8, 2026-12-19: Undo on a join, then piece 3 (finding a game to join), built.** A join from the slate is undone whole
  (the pick, then the seat). Home's door is the word Games; its sheet puts Join in above Start a new game; a non-fan in no game reaches
  a first pick in three taps (Games, a matchup, a team). The team's page, search, the presence line and the matchup's On this game
  restructured; Pick the likely winners shows its picks first. The story: https://claude.ai/artifact/LucRWvLEXttgwJFJtgpi8u.
  redesign-map.md, "Piece 3" says what's built and open (BACKLOG 558, 559). No long checks ran: nothing scores differently (a read
  of who may join, names and screens).
  **Session 9, 2026-12-19: the show join, built, then the census.** Joining a show game is one part (JoinStart, join-game.tsx) in
  place on the game's page (the watcher's Join tab) and inside the sheet from the other doors: who's playing, the season as a ruler,
  the ways in as their outcomes (Start at Ep 6; Catch up from Ep 1), your team; Games' show rows open the game's page; Undo whole
  (GhostLogic.yetToPlay: a late joiner who hasn't played leaves whole; the let-in stands again; the join's notice waits 12 s). The
  census ([design-round/census.md](design-round/census.md)): every remaining screen at 390 with a verdict; the restructures became
  pieces 5a-5e (BACKLOG 560-565). The story: https://claude.ai/artifact/E8H7B2LzqxcZ8aefFqVLjp. No long checks ran: who leaves whole
  and when a notice goes changed, not what anything scores (tests/join-yet-to-play.test.js).
  **Session 10, 2026-12-19: the stats panel and the sports watch along's Stats tab, built.** One part (src/new/sports/stats-panel.tsx)
  for a game's numbers in every state: a head (each team's chance; the line score once begun), three bars (the forecast against the
  score, then Total yards and Takeaways: a season a game before kickoff), View team stats in place by Offense, Defense and Discipline,
  each team's players a tap away; on the matchup in place of its own numbers, and as the watch along's Stats tab beside Plays (at your own
  moment: the players' lines added by team, the box only live or at the end). A team's season from ESPN's team statistics (season-
  averages.ts, the provider's 12 h cache, on the matchup read with the whole roster). The round: redesign-map.md "Piece 3b"; PFD 73/100
  (today 52), Impeccable 26/40, a cold read, one batch. The story: https://claude.ai/artifact/QZe12ADvvLUbHuD1vfFWXj. No long checks
  ran: display only (the box's words and grouping changed, not what anything scores). BACKLOG 566 (its leftovers).
  **The user settled the census's three (1:55 PM, "go with your recommendations on all three"):** one name per game (the game's own
  name, its kind only where a kind is chosen: a sweep in Home's piece); the couch's All games folds into Home's Games (Home's piece; its
  address redirects); Start a game's gallery is redesigned fresh in Prime Time, its own piece after Home (decisions.md).
  **Session 11, 2026-12-19: the show watch along in Prime Time, with Score it, typed, built.** The user, 2:45 PM (relayed): "Yes watch
  along needs a look ... we have a 'score it' feature in progress that allows us to quickly live add player and game moments during show
  watch alongs via free text". Every start is the show's own title card (its key art in full colour, EPISODE N, the state as one slanted
  tag), each way in saying its outcome (Start with your TV, Join live · 7 min in), what locks first as each game's faces; the end without
  yellow places, Reveal first. Score it, typed, way in B (the 2026-12-11 round's recommendation, chosen for the user; theirs to overturn):
  the pill opens a box over the bar, read on the phone from the rulebook (src/lib/game/score-read.ts, no AI), one card a moment, yellow
  only when sure, a choice when not, Note it for a moment no game tracks (a couch note: migration 0483, a 'note' chat kind, never points).
  The round: redesign-map.md "Piece 3c"; docs/design-round/watch-show-*.md. The story: https://claude.ai/artifact/TTirwyW7GCz9QWXtnvvzsY. check-new-watch-along.js brought up to
  today's screens (BACKLOG 489: 202 pass, 5 fail on 2026-12-19, all past where it used to stop: the Close hold release, others' marks on the bar, two stale reads; listed on 489). 566's two quick ones built. BACKLOG 567 (Score it typed's leftovers: Track it?, a part
  tapped to swap, the time slider), 568 (the watch along's shared parts still in Lower Third shapes). No long checks ran: display, a chat
  kind that never scores, and the start's words; nothing scores differently.
  **Session 12, 2026-12-19: Score it, add or fix, and two of one stage an episode (BACKLOG 569), built.** An episode holds a stage as
  many times as it happens (Immunity 1 and Immunity 2, as Vote 1 and Vote 2: live-results.ts momentSlot, the add's `nth`); research's
  answers one a time; the draft counts each. Score it says before the tap: Replace Cristian (Riley's · 8:30) or Another immunity (2nd
  tonight), equal unless the season's finale has this show's two-winner shape (score-it.ts `twice`: Another yellow, the stages row's
  2nd tile); See first for an answer still covered for you; "idol" offers what it can mean, then faces, then Score it. The round:
  redesign-map.md "Piece 3d"; docs/design-round/score-it-add-fix.md and -check.md (Impeccable 27/40, PFD 69/100 against 49, a cold
  read). The story: https://claude.ai/artifact/D7wCUPaAXAimgehia3WC2m. Long checks (the engine changed what a result scores):
  golden.js against be68b918, 118 games and 14,140 reads every one the same (Below Deck 11 and 12 couldn't start a game in this lane's
  database, "Make Below Deck a game first": no read differed); blind.js run --bots on The Challenge 41 (125 games, 124 played through)
  and Survivor 49 (166 games, 165 played through), each's one problem tracker game 35's computer player not answering trivia (BACKLOG
  571, not this step's; the full run stops at The Challenge 40, not loaded here); season-forward's rehearsal
  not run (it needs a production backup, and the only one is in the main folder, which this lane doesn't touch: the main session's to
  run). check-two-of-a-stage.js on the tapes' three finales: 27 pass. BACKLOG 570 (what's left); the user's choice: See first against
  saving at once when yours matches.
  **Session 13, 2026-12-19: the watch along's layout round (the main session, 4:45 PM: the chat gets the room), built for the user's
  pick.** Three layouts on the real show and sports watch alongs behind a dev-only switch (src/new/watch-layout.tsx, `gys_wa`; off in
  production): A the dock (your games as chips with your place, then the newest moment as a line; the chat 65% of the phone at 1, 3 and
  6 games against today's 30%), B the stream (a ribbon; a moment as a card in the chat; 72%), C tabs (Chat, Tonight, Games; 71%). Every
  check picked A (critique 26/40 against today's 22, PFD 68 against 52, the cold read); one batch, one confirming walk (the walker's
  route `l`). The story: https://claude.ai/artifact/1ehjqmnbzMzAieJMx2rzF9. **Waits on the user's pick** (BACKLOG 572: the session after
  Home builds it as the only layout and takes the others out). Built in every layout with it (the user, ~4:50 PM, relayed: "log into
  reddit so we can upvote and maybe even reply"): each Reddit comment's mark opens it on Reddit (no login, voting or posting through
  Reddit's API: its Responsible Builder Policy), the sub's tag once per run, quieter. No long checks ran: screens only, nothing scores
  differently.
  **Session 14, 2026-12-19: Home (piece 4), built.** Shows keep the hero (on air, results, a show move, the soonest airing; sports
  only with no show), its plate names the game ("MON · Replace Carter · Couch Cup · Due Mon 8:00 PM", "Also Pool Party"); the strip
  carries tomorrow's games you play; the guide's sports say "Bills at Chiefs · Week 12"; one name per game on every player screen
  (ownName); the couch's All games is the Games sheet's Your games (/home?page=break opens it); Home's cuts (3.0 screens to 2.1); gameMark's
  palette settled. Check: critique 22 to 26/40, PFD 48 to 64, a cold read; one batch. The story: https://claude.ai/artifact/JigwZAKpfswNUCfRZRCfby. decisions.md "Piece 4"; BACKLOG
  573 (what's left). No long checks ran: screens and words (the guide's and the strip's reads, names); nothing scores differently.
  Unit suite: 3208 of 3214 before the naming tests were updated; after, the known spec round trip and two gameplay-matrix gate tests that
  pass alone (a timing flake under the full run).
  **Session 15, 2026-12-19: Your settings (piece 5), restructured against the grandma bar.** The watch along's pick hadn't come (no
  comment on its story, BACKLOG 572 still waiting), so Settings went first. It is one page of the controls themselves, grouped by what
  people come to do, each preset to the likely answer: You (the name as typed), Notifications (the plate, the one yellow, "This phone
  gets nothing"; else On this phone; the kinds and Couch chat only once a phone gets them), Spoilers (Straight away and Live ask first),
  Appearance, Your couch(es) (the sharing switch, its line naming who sees it; each couch a door), Your shows (its own heading; a page of
  shows only), Watch along, Account (Forgot it?; the older design asks first), Help, Sign out (quiet, asks first). The old pages'
  addresses land on their group. 98 words to 61 (Alex), 94 to 57 (Casey). Check: critique 18 to 29/40, PFD 48 to 73, a cold read; one
  batch (a tick in every on switch, equal asks, Results are ready, Couch chat three across). The story:
  https://claude.ai/artifact/R1fjD6CEN7QWRX6of9jdaP. decisions.md "Piece 5"; redesign-map.md "Piece 5, Your settings"; BACKLOG 574 (what's
  left, and the user's five choices made one way each). Tools: the walker's route `u`; `home-slow.js --path=` films any page.
  Checks: check-new-settings.js brought to the page (171 pass); **check-new-notify.js brought to the page but not run**: it needs push
  keys, which this lane keeps blank (the main session's to run). Unit suite 3213 of 3214 (the known spec round trip on a league in this
  lane's database). No long checks ran: screens and words (the moments' titles are words); nothing scores differently. The redesign world
  was taken down for check-new-settings.js (it brings new-fixture's couch up and down): bring it up again.
  **Session 16, 2026-12-19: a game's page by type (piece 6), Weekly Lineup and Survival Pool, built; check and story not run.** The
  most played first (production's three real leagues: one Weekly Lineup, one Survival Pool, one Outlast; this lane's fixtures 12/9/3).
  The round: games-intent.md, games-pfd.md, games-shape.md (subagents); decisions.md "Piece 6". Built (ba3a016f): the header in a
  newcomer's words and only scoring chips; the plate the one home for your place ("Tied 2nd"); a pool's face is the pick (saved on the tap,
  Undo, used ones dimmed in place, by tribe); a lineup's Swap and Start in place with Undo, due "Start Jelly, Eric and Cristian", Best
  lately's swap as one button; Your season; Scores' one tag; Standings without its legend or ticks; Prime Time's leftovers on these pages.
  Tools: the walker's route `g` (as alex and casey; the swap and the pick undone), `home-slow.js --path` now holds every read, census-check
  reads the new kind words. Words in the first view (alex): Scores 113 to 71, Standings 120 to 95, the pool 84 to 61, its Standings 82 to 68; the lineup 88 to 98 (the suggestion row: over PFD's 80, for the check). **Not run:
  the check, its batch and the story** (BACKLOG 575): the main session relayed the user's watch-along answer mid-session (BACKLOG 572: none
  of A, B or C; keep the split with an always-there reference), and that round needs a fresh session. No long checks ran: screens and
  words (a pick saved on the tap uses the same route); nothing scores differently. Unit: glance, pool-parts, create-explain 24 of 24.
  **Session 17, 2026-12-19: the watch along's overview (BACKLOG 572), built; piece 6's check, batch and story.** The user's answer to
  the layout round (none of A, B or C: "the field components are always shown ... a quick reference up (show what our picks were, our
  lineup, predictions, etc) ... the cast quick reference component"). The round (wa-overview-intent.md, -pfd.md, -shape.md; subagents)
  picked T, "yours over the cast", over the main session's marks on the cast's faces (12 to 16 marks on 13 faces at 6 games, a colour
  key, and the user's 12-02 "don't mark players at all") and a lens. Built (7a646c51): the split kept, an overview pinned at its own
  height (Yours: a chip a game, a word of its name over your place; the Calls chip pinned; the chosen game's people, bench and calls;
  then the cast rail in Prime Time, or the field, never hidden), the chat with about two thirds of the room (51% of the phone against
  30%), the split's stops kept per person and kind, Tonight's door (sports: Plays and Stats), a scored moment as a card naming the
  games it moved; the A/B/C switch, the games cap and today's top pane gone. Check: critique 22 to 28/40, PFD 51 to 69/100, a cold
  read; one batch (no two-letter codes, ties "1st", one short fact, the bench, every second yellow quieted). The story:
  https://claude.ai/artifact/X74XsSw2VYV2AJvb7C2kP2. Piece 6 (f1d292e3): critique 20 to 28/40, PFD 43 to 64/100, a cold read; one batch
  (games-batch.md: Casey's header and "vs you", names under every face, My team 98 to 81 words, the swap for a screen reader, the
  toast's Undo). Its story: https://claude.ai/artifact/At3zT2heosKPmu23upavjx (the honest scope listed). The user's piece 6 review
  (~9:50 PM: head to head and other variations, a running-total line graph on Standings, everyone's bench) and its leftovers go to the
  game-type planning session (BACKLOG 575). No long checks ran: screens and words (the live games read's `moved` is a display of the
  same draft; nothing scores differently). Unit: glance, pool-parts, create-explain, watch-along 38 of 38. Noticed and left alone:
  lineup-sheet.tsx's `Date.now()` in render fails the react-hooks/purity lint at HEAD (not touched here); the stand-in sports feed shows
  "Plays 1" and "Nobody's touched the ball yet" at 7 to 3 (the world's data); alex's own show call can't be answered through its route
  with the offer's first option ("That isn't one of its answers": the walk shows it waiting).
  **Session 18, 2026-12-19: the game-type plan (planning only; nothing built).** The user's ask (~9:50 PM: head to head and other
  variations, a line graph in Standings, everyone's bench, "the ultra high-level approach isn't cutting it"; ~10:05 PM: "Make sure the
  'every view' is stressed as well ... Expanders are totally acceptable"). docs/PLAN-game-types.md: what the code does by kind on every
  view (only Tonight's card and the show's Games tab card change by kind; the watch along's row says "N playing" for 7+ kinds; nothing
  says a game ended or that you won off the page and the reveal; no head-to-head schedule; the line graph only on the Final tab; the
  draft board gone after the draft; categories, squares, worth and couch teams not drawn), the approach (47 modules at four sizes, a
  glance line, a card, an expander and the full tab, picked by one composer; both benchmarks as gates), every view in every state, the
  coverage plan (29 witness games in three tiers, so every module meets every view), and six lanes with their seeds (L1 the glance
  views and lifecycle cards first, then lineups and head to head, drafts and seasons, pools and survival, predictions and bets,
  sports). The catalog's data is tools/game-types/catalog.cjs; `node scripts/game-types-grid.js check` (all 288 matrix modifiers have
  a home, every module a witness), `md` (docs/design-round/game-types-catalog.md), `html` (the grid: https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd,
  private). One check (critique about 26/40, PFD about 56/100) and one batch (nothing spoils before your reveal; the move before the
  lifecycle card; a chip and a watcher's form for every lead; one grammar for a place; head to head in words; no codes; a card's
  budget in total; every number opens its why; the swipe verdicts). The user's watch-along answers (~11:00 PM, relayed: "dot yes, no
  buzz, keep people at the top", the top "a bit cluttered") recorded in decisions.md and BACKLOG 572, the clutter given to L1; sideways
  swipes (~11:05 PM: "open to horizontal swipe scrolling if it's clear that that ability is there") judged by place (the catalog's
  SWIPE). No world brought up: the grid's examples are today's frames from sessions 9, 14, 16 and 17 (real pictures, 390). No long
  checks ran (planning: nothing scores differently).
  **Session 19, 2026-12-19: lane 1, part 1** (BACKLOG 576 says what's built and what's left). The composer
  (src/lib/game/modules.ts, tests/modules.test.js), the shot tools (scripts/dev-test/game-types-world.js: a witness world at any of
  the six states, `--held`; game-types-shots.js: every view at 390), every state's before frames, the design round
  (design-round/l1-views-intent.md, -pfd.md, -shape.md), the watch along's layout A and its door, layout B behind `?wa=swipe` (dev
  only), the held results words and the end line in the bell. The user's five answers, `player-scoring` and the waivers test are in
  the catalog and decisions.md. No long checks: nothing scores differently. The release checklist above is part 2's first job.
  **Session 20, 2026-12-20: lane 1, part 2** (a3d26108; BACKLOG 576 says what's left). The release checklist's two checks and their
  fixes, both passing (the checklist above): the moves run (moves-run.tsx: a due move's sheet, "Saved · next: ...", the next one, "All set"
  on Tonight) and Reveal's wait (the sweep, the blocked ask, the reveal drawn under it before the ask goes; reveal-prefetch.ts). The watch
  along's layout B settle, the compare's face group, the rail's chevron. The shape: design-round/l1-release-shape.md. check-reveal-asks.js
  passes; the six unit files pass. No long checks: nothing scores differently (sheets, the reveal's order of drawing, words).
  **Session 21, 2026-12-20: lane 1, part 3** (BACKLOG 576 says what's left). The step-through guard's wait (sam's "Seen Ep 4": the
  reveal written while the guard waits, `check-reveal-wait.js --path=steps`), Tonight's card to the shape (board.tsx BoardCard, the
  shared PlaceChip: the name and your place, the fact, your people; the rail, "T2", the column heads and the yellow ring gone; every
  state), the Games tab card's words, archived games off Tonight. decisions.md "Lane 1, part 3". check-moves-run, check-reveal-wait
  (pace, airing, steps), the six unit files and the walker's g, l and h pass. No long checks: nothing scores differently.
  **Session 22, 2026-12-20: lane 1, part 4** (ecb53ad4; BACKLOG 576 says what's left). The Games sheet row (the fact and place
  chip from the hub, shared with Tonight's card: modules.ts cardWords; ended rows, the Archive group), Home (the held count, the
  finale's set plate, the champion plate closed on the account: migration 0484, /api/me/champ), "Your turn in the draft" and the end
  push, a reveal slide a game with the winners' slides and Your season (reveal-slides.tsx), boards' ties "1st" twice. decisions.md
  "Lane 1, part 4". check-moves-run, check-reveal-wait (pace, airing, steps), the six unit files and the walker's g and h pass; route
  l's two sports live steps aren't taken on today's world (outside the diff, BACKLOG 576 (n)). No long checks: nothing scores
  differently. **The release needs migration 0484** (a column on user_settings).
  **Session 23, 2026-12-20: lane 1, part 5** (b84e9a01, 7f3f8311 and the hand-off; BACKLOG 576 says what's left). The game page's
  lifecycle cards (src/new/show/life-cards.tsx: before the start with Who's in for every kind, the finale's card, the end card's
  three-card track with Final taking Standings in, archived read-only, a watcher's look-in, never Join; design-round/
  l1-lifecycle-shape.md), no live start at the finale where it can't matter (the page), a glance row's fact on one line, each game its
  own colour, Tonight's opened ended card with the season's line, Outlast's last episode as faces. The read carries `how` (Start a
  game's beats). decisions.md "Lane 1, part 5". check-moves-run, check-reveal-wait (pace, airing, steps), the six unit files and the
  walker's g and h pass; route l's 13 and 14 still not taken (BACKLOG 576 (n)). No long checks: nothing scores differently (screens,
  words and a read's extra field).
  **Session 24, 2026-12-20: lane 1, part 6** (b1b72857, 36fe218e and the hand-off; BACKLOG 576 says what's left). One type system
  across every screen the branch touched (two layers: the broadcast caps on pictures and the ground, normal width inside a card, a
  sentence never caps; DESIGN.md's Typography roles; `type-head`, `type-label`, `type-kicker`; design-round/type-intent.md, -pfd.md,
  -shape.md, -check.md; the type story https://claude.ai/artifact/VsPtMTYPYukrk2fG4nHwBR), the before-the-start card folded into the
  plate (BeforeLine; How it plays leads Rules), the season graph is the sports lane's race graph (src/new/sports/race-chart.tsx and
  src/lib/sports/race.ts, copied unchanged from redesign-sports d2c9e776: canonical for both sides; the winner's line lit at the end),
  Final's ladder (the gap in words, "+0 in the finale"), every join door's finale start (`JoinGame.lateFrom`), the check (Impeccable
  24 to 31/40, PFD 55 to 71, a cold read) and its batch. decisions.md "Lane 1, part 6". check-moves-run, check-reveal-wait (pace,
  airing, steps), the six unit files and sports-race pass; the walker's g, h and l as reported in the hand-off. No long checks:
  nothing scores differently (screens and words).
  **Session 25, 2026-12-20: lane 1, part 7, its last** (0296f8b0, da6e73bf, 63b87e20 and the hand-off; BACKLOG 576 closed, its
  leftovers moved). The leftovers in reach (Tonight's dot for a replacement owed; the strip's one grammar, "Couch Cup: replace Carter ·
  Pool Party: pick who stays"; who's set, ticked, in Tonight's opened card; a watcher's Join on the card and no finale "Join from
  Ep 13"; a watcher keeps an ended game until it's archived), the after frames on every state as alex, casey and sam
  (.ui-atlas/stories/game-types/after/) and their batch (the door's "22.0", the pool grid's header), the catalog's letters and FRAMES,
  the grid republished (https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd), lane 1's story
  (https://claude.ai/artifact/JUJNoyx3K1xhMgYucjnSLF: the watch along's A or B for the user's pick, we lean A; the two open type items).
  decisions.md "Lane 1, part 7". check-moves-run (now `--frames=<dir>` for a story) and check-reveal-wait (pace, airing, steps) pass,
  the unit files pass, the walker's g and h pass; route l's 13 and 14 aren't a regression (the sports live view opens on Watch from;
  to the sports lane). No long checks: nothing scores differently (screens, words and a read's `over`).
  **Session 26, 2026-12-20: lane 2, part 1** (db54d43f, b8635515 and the hand-off; BACKLOG 577 says what's left). The round
  (design-round/l2-intent.md, -pfd.md, -shape.md); the race over Standings' rows (RaceChart, canonical, gains `floor` for a bank; a
  row's swatch lights its line; no bar from 0; head to head's race in wins); everyone's bench on Scores and Left on the bench on
  Standings; a player's scoring split by its sign in the game (src/lib/game/player-scoring.ts, tests/player-scoring.test.js; the lineup
  row's "+4 −1" and its signed chart, `ScoreSpark`, now every spark; the person's sheet's For, No points and Against; Ember, never red);
  the plate in the lead's grammar ("points", "behind"); the captain's "×2" tag; head to head's schedule (MatchupLogic.view `schedule`)
  and Matchup in words. W4 Rivals in game-types-world.js; game-types-shots.js gains `tabs-W*` and `cast-W*`. decisions.md "Lane 2, part
  1". tsc, the unit files (93), check-h2h.js and the walker's g and h (see the hand-off) pass. No long checks: nothing scores
  differently (screens, words and a read-only schedule on the engine's view).
  **Session 27, 2026-12-20: lane 2, part 2** (4e2b8471, 7188d3fe and the hand-off; BACKLOG 577 says what's left). Head to head
  on every view (src/lib/game/match-words.ts `matchOf`: Tonight's card, the Games row through the hub standing's `match`, the plate,
  the watch along's live read, BACKLOG 572.2; the chip stays the place, the fact "Riley won by 2 · you sit out Ep 6"), the reveal's
  head-to-head slide, ladder and winner slide in records, Your season's race (RaceChart), and waivers' three questions (the head's
  window on the way to the next episode, "Carter went home", Who's free with the holders' faces: waiver-view.ts `holders`, `taken`).
  game-types-shots.js gains `chip-W*` and `waivers-W*`. decisions.md "Lane 2, part 2". tsc, eslint on the touched files, the unit
  files (94), check-h2h.js, check-reveal-wait.js (pace, airing, steps), check-moves-run.js and the walker's g and h pass. No long
  checks: nothing scores differently (words, screens and read-only views of the engine).
  **Session 28, 2026-12-20: lane 2, part 3, its last** (4def03dc, 5844f643, ff634f6d, 664e5480 and the hand-off; BACKLOG 577
  closed, 578 left). The finale push ("Finale next in Lineup League" / "2nd · 2 points behind Jordan", after your reveal of the episode
  before; push-events.ts notifyFinaleNext) and the bell's real lines (game-types-world.js `notices`); no finale scenarios (an engine
  step, 578.1); head to head's plate in the playoffs; double points said once in words, "+9 (×2)" and "only you" in the why, "+1 Ep 5"
  on lineup rows; W15 and W20 (`--pairwise`): couch teams and weeks won in words on every view, a row a team on Standings; the claim
  sheet's holders and taken; the race swatch by the total (as the sports lane's). The check (Impeccable critique and detector, PFD
  evaluate, a cold read) and its batch: one waiver deadline (season-waivers.ts stamps the air times; the world stamps its stored week),
  the bye on Rivals' plate, own ranks under couch teams, "one team each" in the waivers head, "No claim? Ori comes in", a backspace
  byte in modules.ts cardWords (riley's "Finale next · Final"). After frames .ui-atlas/stories/game-types/l2-after/ (every state as
  alex, casey and sam; riley in the final; held mid and end), the catalog's letters and FRAMES, the grid republished
  (https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd), lane 2's story (https://claude.ai/artifact/7tvBZ5YaA77sjKritG8Xtd: eight
  calls to overturn). tsc, eslint on the touched files, the unit files (96), check-h2h.js, check-reveal-wait.js (pace, airing, steps),
  check-moves-run.js and the walker's g and h pass. No long checks: nothing scores differently (words, screens, a push, read-only
  views of the engine). Noticed and left: scripts/dev-test/e2e-play.js holds a backspace byte too (not this lane's).
  **Session 29, 2026-12-20: lane 3, part 1** (0faf1b23, the finale call's commit and the hand-off; BACKLOG 579 says what's left).
  The round (design-round/l3-intent.md, -pfd.md, -shape.md) and W3 Outlast: the draft board kept on Standings and under Final
  (GameView.board from the draft's log; league-moments.tsx KeptBoard: who drafted best, each pick's points since, "Out Ep 5",
  "Dropped Ep 4", the best pick), the race on an Outlast's Standings, one rule sentence ("+2 each time someone goes home"), the
  season grid's Outlast square as the episode's points (rows sum), Scores' "+2 still in · +4 side bets", the watch along's row your
  held team (live-games.ts drops trades: "2 of 3 still in", "Still in"), the finale's "Who wins?" on its eve without a ×2 and quiet
  behind a sooner move (finaleAhead), the merge tag (GameView.merge), "points" for "pts" on Your team and the recap. W3 in
  game-types-world.js carries its draft log and the real game's "Who wins?". decisions.md "Lane 3, part 1". tsc, eslint on the
  touched files, the unit files (125 of 126: the local database's round trip, as noted before), check-h2h.js and the walker's g and
  h pass. Not run: check-moves-run and check-reveal-wait (Tonight, the strip, the sheets and the reveal untouched). No long checks:
  nothing scores differently (screens, words and read-only views; the engine untouched).
  **Session 45, 2026-12-21: busy buttons** (7a11f471 and the docs; the main session's order: before the gallery pass; decisions.md "Busy buttons";
  BACKLOG 616 what's left; story https://claude.ai/artifact/UQjTvPcCfZJs3YB8WaAgtb). The shared control (`src/new/ui/busy.tsx`:
  `useAction`, `useHeld`, `BusyBits`, `PageLock` in the shell; `Btn action`), wired into the main flows (the moves sheet's Save and the
  Pick button, Lock in, Reveal's Yes, Place it and the ticket's, Sure Thing's Save, Join and Join with these, the invite's join, Start
  it, a waiver claim, draft picks, Squares' Take, the profile's Save and face, the desk's Correct); the ratchet
  (`design-system/waited-write`, 386 at the start, 379 left in 129 files); check-busy-buttons.js all pass. tsc, eslint on the touched
  files (the known lineup-sheet error only), the unit files (3,303 of 3,304: the local round trip, as before), check-moves-run and
  check-reveal-wait (pace, airing, steps) pass. No long checks: nothing scores differently (buttons and the page's lock only). No
  migration.
  **Release 2 and lane 8's game page merged into redesign, 2026-12-22** (release-2 at 774e8e4d as 5c8ab874, grid-8 at 880b24c9 as 3f1d98aa, release-2's final
  head 647f28c1 as b9a2a7b6). CARDS_FORMAT 27. The grid: 59 cells open, every one on Tonight's card. What the merge decided:
  - **The auction** is offered for shows (1fde9eeb undone) and held for sports by every way in: sports.json `held`, draft-words.ts waysNow, and schema.js
    SPORT_WAITS for a typed or sent one. tests/auction-offered.test.js is auction-off's place; the bench plays a show's and lists a sport's as waiting.
  - **How a game was won** is one line by both sides' rules (season-story.ts howTheyWon, league-moments.tsx HowTheyWon), and a head to head's "won with 6 wins" is on
    the watch along, the Games tab's card and Tonight's finals too. A race won with a bounty's points says its night (page-parts.ts reachedAt).
  - **A goal that tells a still-in castaway's secret role** is "Told once they've left" on the page, the reveal and the watch along (slide-rows.ts goalsOf).
  Passing: tsc; eslint at or under both sides on every file touched; the unit files 3,712 of 3,714 (2 skipped); check-auction, check-tonight-look (and
  `--reveal`), check-tonight-homes (its two trivia lines need a round played first), check-end-slides, and check-gallery-start, whose auction step starts one here.
  check-start-a-game passes 49 steps and stops at Computer players' controls, as before (BACKLOG 618). Noticed and left: BACKLOG 622, "The merge".
  **Session 71, 2026-12-22: lane 7, part 21, a sport's auction** (BACKLOG 622; decisions.md "Lane 7, part 21"; shape l7-p21-sheet-shape.md; the check 27/40, PFD 72, a cold read, one batch after them; story
  https://claude.ai/artifact/S1xvDVi4BRK64Sp4pFVPeM). New: src/lib/game/auction-team.js (what a player's worth, a price, a whole sheet, who fills a place: the engine's and the room's one rule), src/new/show/auction-sport.tsx,
  src/lib/server/sports/position-groups.ts. AuctionLogic by position for a sport; a bid's `place`; castValues by how often a position plays. CARDS_FORMAT 34; no migration. **At its merge:** release-5 and the sports lane
  changed cast-values.ts, season-draft.ts, draft.tsx and state-logic.js too (cast-values: keep both `backup` and `pos`). Tools: `check-auction-sport.js`, `draft-rooms-shots.js --only=bids`, `draft-fixture.js --sport --auction`.
  Long checks on 9399a8027: golden.js against ebda96601, 118 games, 14,140 reads, every one the same (Below Deck 11 and 12 can't start a game in this lane's database, as before); blind.js run survivor 49 --bots,
  166 games, 165 played through (BACKLOG 571's trivia, as before); the season-forward rehearsal not run (it needs a production backup: the main session's).
  **Next:** nothing big is left on the show side: BACKLOG 622's leftovers are small ones; the main session's newest orders say what this lane takes.

  **Session 70, 2026-12-22: lane 7, part 20, twelve people outside a game** (BACKLOG 622; decisions.md "Lane 7, part 20"; the rule is T10 to T16 in l7-p18-twelve-shape.md; the check 26/40, PFD 69, a cold
  read, one batch after them; story https://claude.ai/artifact/1r6qAoSBPsc5xKoPhLn6mx). New: src/new/show/draft-people.tsx (a draft room past five people), src/new/ui/game-mark.ts (one colour a game), src/lib/game/cut-stand.ts with KnockoutLogic.standing
  (what the next cut goes by; every view's "At risk"), src/lib/game/season-picks.ts (a season call's count, once it has locked). CARDS_FORMAT 33; no migration. The last two are commits of their own (37dc34d6f, e1bf839dc).
  Tools: `couch-night.js`, `draft-rooms-shots.js --people=N`, and game-types-shots.js's views of the couch.
  Long checks: golden.js on 3afc867bb against 4ddea37e4, 118 games, 14,140 reads, every one the same (Below Deck 11 and 12 can't start a game in this lane's database, as before); blind.js run survivor 49 --bots, 166 games, 165 played through (BACKLOG 571's trivia, as before); the season-forward rehearsal not run (it needs a production backup: the main session's). **Next:** the sports auction, a part of its own (BACKLOG 622, part 18's order, 5: l7-p18-sheet-intent.md and l7-p18-sheet-pfd.md are written; Impeccable shape is next; tell the sports lane first).

  **Session 69, 2026-12-22: lane 7, part 19, three that are how a game works, and one person in a game** (BACKLOG 622; decisions.md "Lane 7, part 19"; shape l7-p19-alone-shape.md; the check 27/40, PFD 66,
  cold read, one batch after them; story https://claude.ai/artifact/B4AS26wXEr64R8HzbJECZ1). New: src/lib/game/alone.ts (one person: the number, the yardstick, the nights), src/lib/game/level-split.ts (what split two level), both read off a table's row
  (game-view.ts tableOf `alone`, `split`); action-items.js `opts.twists`; DraftLogic.openByTime and src/lib/server/draft-pushes.js (the app's and the hourly job's one set of words); db/reminders.js openDrafts and
  remindTwist. CARDS_FORMAT 31. **At its release** the hourly job starts opening drafts and reminding about twists by itself; no migration. Tools: `game-types-world.js up … --people=1` (more-people.js alone) and
  `--twist`; check-due-now.js (the twist on every view, a timed draft telling four people once); browser.js reads `THEME=studio` and `TEXT=2` (light needs the account's theme too: .ui-atlas/scratch/theme.js).
  Long checks on a4cdfbb7b: golden.js against 40f8c1ac5, 118 games, 14,140 reads, every one the same (Below Deck 11 and 12 can't start a game in this lane's database, as before);
  blind.js run --bots on Survivor 49, 166 games, 165 played through (BACKLOG 571's trivia, as before); the season-forward rehearsal not run (it needs a production backup: the main session's). **Next:** part 20, twelve on Tonight, the watch along's chat and its people sheet, and the draft rooms; then the sports auction.

  **Session 68, 2026-12-22: lane 7, part 18, one truth for a game's end, and twelve people in a game** (BACKLOG 622; decisions.md "Lane 7, part 18"; shape l7-p18-twelve-shape.md; the check
  28/40, PFD 72, cold read). Who can still move a finished game is one rule (src/lib/game/still-to-watch.ts) read by the page, its card, the reveal, Home, the Games row and the bell; people are
  named, counted and listed by one rule (src/lib/game/people-named.ts). `game-types-world.js up … --people=12` seats twelve in every witness game (more-people.js). CARDS_FORMAT 30. **Next:** the main
  session's order in BACKLOG 622's part 18 (three moves and ties, then alone, then light mode with 320 px and 200% text, then twelve on Tonight, the chat and the drafts, then the sports auction,
  whose intent and PFD are written: l7-p18-sheet-*.md). The other lanes share Postgres's 100 connections: `.ui-atlas/scratch/srv.sh` has a world reset that tries again.

  **Session 67, 2026-12-22: lane 7, part 17, who's just above by their place, a captain, double points, bingo and a game's trivia** (BACKLOG 622; decisions.md "Lane 7, part 17";
  Intent l7-p17-marks-intent.md (intent:wireframe), PFD l7-p17-marks-pfd.md (solve), Impeccable shape l7-p17-marks-shape.md; the check l7-p17-critique.md 28/40, l7-p17-pfd-eval.md 71,
  l7-p17-cold-read.md, and one batch; story https://claude.ai/artifact/NqRLjNWezzeDNRqsjMgtC9; the grid version 26). 94 open cells to 50, all sport. New: src/lib/game/next-up.ts (who's just above, one rule for every
  line: tests/next-up.test.js); "Pick a captain" as a due move (action-items.js `captain`, LineupMove.captainless and captainWas, league-page.tsx CaptainAsk, strip, moves.ts); the next episode
  that counts more (GameStanding.counts, modules.ts countsWords and cardWords' `next`); bingo.tsx CardReveal; a graded trivia round as its questions (answers.ts roundQuestions, SheetMove.trivia
  and round). Fixed at the source: live-games.ts graded games of questions without the server's facts (serverFacts); the bench on a doubled night (team-episode-breakdown.ts); a pool on lives named
  the leader, not the nearest. CARDS_FORMAT 29.
  Tools: scripts/dev-test/check-captain.js (new: a captain picked on the page, Undo, and Home; all pass), game-types-world.js `--trivia` (W24 Quiz Night, its key written from the season's results) and `--captainless`; .ui-atlas/scratch/final17.sh shoots every frame of this part (one world after
  another, about 50 min; never two at once: stopping a background shoot leaves its shell running, and `only`'s mark (settings.ztOnly) in the database till `game-types-world.js only --w=all`).
  Passing: tsc; eslint as HEAD; the unit files 3,730 of 3,732 (2 skipped). No long checks (no scoring, rulebook or ranking read changed), no migration.
  **Next: the sports auction** (part 18: BACKLOG 622, its first line: the engine's fill, then the sheet).
  **Session 66, 2026-12-22: lane 7, part 16, a game's card on the Games tab for every kind of game** (BACKLOG 622; decisions.md "Lane 7, part 16"; Intent
  l7-p16-card-intent.md (intent:wireframe), PFD l7-p16-card-pfd.md (solve), Impeccable shape l7-p16-card-shape.md; the check l7-p16-critique.md 27/40, l7-p16-pfd-eval.md 67,
  l7-p16-cold-read.md, and one batch; story https://claude.ai/artifact/SkoeXEWNQn7Zqos12josWD; the grid version 25). **The fourteen tiles' list of open cells is empty** (59 to 0);
  94 cells outside it are open (a captain, double points, bingo, trivia, sport: BACKLOG 622). New: src/new/show/card-rows.ts (the opened list, pure: tests/card-rows.test.js and
  glance.test.js's fourteen games), src/new/show/card-open.tsx (NightOpen, BeforeOpen, DraftOpen, EndOpen), board.tsx keeps the closed card; own-part.tsx hasOwnBefore and
  CoopNights; questions.tsx stillIn and shownAsks; calls.tsx CallsNight. Changed for every view: modules.ts (a couch team's place among the teams; weeks won level on episodes),
  glance.ts (a market's and an Outlast's night, the best shared), finale-need.ts (what you need when more than one can still come), page-parts.ts headLine (a secret role, a card of
  bingo). CARDS_FORMAT 28.
  Tools: game-types-shots.js `--views=cards` (every game's card, closed and opened, a frame each and their words: about 20 s a person), W23 in its names;
  `game-types-grid.js html --inline` (how the grid is published now: one file). .ui-atlas/scratch/shoot16.sh runs it in every state; `--state=final --rules --eve` no longer finds a
  bench for W1 (game-types-world.js eveBench), so rules12 runs without `--eve`. Frames .ui-atlas/stories/game-types/l7p16-before|f|g-*/. Passing: tsc; eslint as HEAD; the unit files
  3,717 of 3,719 (2 skipped). No long checks (no scoring, rulebook or ranking read changed), no migration.
  **Next: the sports auction's sheet** (part 15's hand-off and BACKLOG 622, "A sport's auction").
  **Session 65, 2026-12-22: lane 7, part 15, the auction, and Home's and the Games row's last cells** (BACKLOG 622; decisions.md "Lane 7, part 15"; Intent
  l7-p15-auction-intent.md (intent:journey), PFD l7-p15-auction-pfd.md (solve), Impeccable shape l7-p15-auction-shape.md; the check l7-p15-critique.md 23/36,
  l7-p15-pfd-eval.md 41 before / 73 after, l7-p15-cold-read.md, and one batch; story https://claude.ai/artifact/YbHm1ytCQdsueAGsQpQjxe; the grid version 24; the list
  168 open to 147, 8 by a frame and 13 marked as not applying on the main session's ruling). **This lane's three views (the bell, Home, the Games row) are done.**
  New: src/lib/game/auction-sheet.ts (a sheet's sums, pure), src/new/show/auction-opening.tsx (the bids opening), draft.tsx AuctionRoom, BidRows and AuctionDone,
  league-moments.tsx AuctionDraftTab, draft-view.ts auctionLots, state.auction.bids (what everyone bid, kept once it's settled), push-events.ts notifyDraftOpen (bell key
  `dopen:<league>`, dropped by `ddone:`), hub-standing.ts lineOf and draftTurnOf's `sealed`, modules.ts lineWords, action-items.js's auction move (`draft: "auction"`, `budget`,
  `remind`; REMINDABLE takes it). CARDS_FORMAT 24 (grid-8 has 25). The option stays on for shows here; release 2 took it off until this ships.
  Tools: draft-fixture.js `--auction`, game-types-world.js `--auction` (the draft state) and `--lines` (W23 Over or Under), check-auction.js (a whole auction through the app; one
  run a world). Frames .ui-atlas/stories/game-types/l7p15-before|after|check|batch-*/, l7p15-batch-auction2/. Passing: tsc; eslint as HEAD (the world script's `require` lines
  but); the unit files 3,565 of 3,567 (2 skipped); scoring-shapes --diff unchanged. No long checks (nothing scores differently), no migration.
  **Session 64, 2026-12-21: lane 7, part 14, the bell's night for every kind of game** (BACKLOG 622; decisions.md "Lane 7, part 14"; Intent
  l7-p14-bell-intent.md (intent:articulate), PFD l7-p14-bell-pfd.md (solve), Impeccable shape l7-p14-bell-shape.md; the check
  l7-p14-critique.md 20/32, l7-p14-pfd-eval.md 53 before / 69 after, l7-p14-cold-read.md, and one batch; story
  https://claude.ai/artifact/Cbg9aPGA3PacxEsbqLm8DC; the grid version 23; the list 188 open to 168, 20 by a frame).
  New: src/lib/game/bell-night.ts (bellNight, eveWords, benchHadIt: pure), season-episodes.ts nightPart (one game's reveal part for the bell) and
  outsideSheet, push-events.ts notifyDraftDone, draftOver and draftedLine, slide-rows.ts extrasHeld. Bell keys: `ddone:<league>` (a draft's end),
  `wran:<league>:<week>:<run>` (waivers ran: notify-prefs.ts drops that week's `wremind:`). game-types-world.js: `--eve` (Lineup League with a
  bench to the end, a mulligan spent in Ep 12; with `--rules`, Ep 7's bounty pays alex), `waivers` (the reminder, then each week run by the app),
  `draft --picks=3|all`. game-types-shots.js: the bell's whole list as bell-whole.png. `--rules` needs .ui-atlas/tonight-round/real-votes.json
  (copied from rfl-release, local only). Frames .ui-atlas/stories/game-types/l7p14-before|after-*|batch-*/. Passing: tsc; eslint on the touched
  files (clean but the world and shots scripts' own `require` lines); the unit files 3,556 of 3,558 (2 skipped); tests/bell-night.test.js new (8
  cases). No long checks (no scoring, rulebook or ranking read changed), no migration, CARDS_FORMAT unchanged.
  **Lane 8, session 4, 2026-12-22: part 4, the game page** (branch grid-8; decisions.md "Lane 8, part 4"; Intent l8-p4-page-intent.md, PFD
  l8-p4-page-pfd.md, Impeccable shape l8-p4-page-shape.md; the check l8-p4-critique.md, l8-p4-pfd-eval.md, l8-p4-cold-read.md, then one
  batch). Story https://claude.ai/artifact/M22vAnp1YgwNrnVxAj8din. The grid 149 open to 100, and lane 8's four columns are closed but for the
  auction's draft (lane 7's). New: src/lib/game/page-season.ts, page-parts.ts, src/new/show/own-part.tsx, scrub.tsx. Frames the quick way:
  game-types-shots.js `--views=pages --ws=W14,W19 --tabs=standings`, and a page with something tapped, `--views=taps --tap=
  "W1@standings@[data-scrub] button:first-child*3"`. Frames .ui-atlas/stories/game-types/l8p4-before|batch/. **Next:** the merge into
  redesign (its notes are in BACKLOG 622).
  **Lane 8, session 3, 2026-12-21: part 3, the watch along's row and door** (branch grid-8; decisions.md "Lane 8, part 3"; Intent
  l8-p3-wa-intent.md, PFD l8-p3-wa-pfd.md, Impeccable shape l8-p3-wa-shape.md; the check l8-p3-critique.md, l8-p3-pfd-eval.md,
  l8-p3-cold-read.md, then one batch). Goals, stages, tribes, payoffs, best ball, double points and roles say themselves on both; the
  finale says what makes you win (src/lib/game/finale-need.ts). Story https://claude.ai/artifact/Pic61uDVQ1zEWmgZyK5bGo. The grid 283 open to 244. Frames the quick way:
  game-types-shots.js `--views=each`. **Next:** the game page (18 modules).
  **Session 63, 2026-12-21: lane 7, part 13, Home with a real person's games** (BACKLOG 622; decisions.md "Lane 7, part 13"; Intent
  l7-p13-home-intent.md (intent:articulate), PFD l7-p13-home-pfd.md (solve), Impeccable shape l7-p13-home-shape.md; the check
  l7-p13-critique.md 22/32, l7-p13-pfd-eval.md 50 before / 72 after, l7-p13-cold-read.md, and one batch; story https://claude.ai/artifact/L5Hf9hAiiY1SYoVpKAZTeB; the grid
  version 22; the list 316 open to 221, 60 by a frame and 35 marked as not applying on the main session's rulings).
  New files: src/new/hub/next-show.ts (the hero's rule), src/new/hub/plate-rows.ts (Home's rows), src/lib/game/cast-called.ts (a
  castaway's short name in the server's words: the Tonight build's cast-name.js takes it over). couch-hub.ts standingWords: `together`,
  `waiting`, `winner`; stillWatching. action-items.js playsOn, home's `plays`. state-logic.js MatchupLogic.isOut, WaiverLogic.movers and
  doneProblem. CARDS_FORMAT 23. game-types-world.js: `--goals` (W19 Weekly Goals, W21 Duel Picks), `only --w=W17,W16` (just those games on
  Home; the other show set aside), settle makes several picks a night and Weekly Calls; Race to 75 at final. game-types-shots.js
  `--groups="lives=W17,W7;..."` shoots each group alone (<view>-<group>.png). Frames .ui-atlas/stories/game-types/l7p13-before|after|batch/
  and l7p13-batch-short/. Passing: tsc; the unit files 3,493 of 3,495 (2 skipped); golden (118 games, every read the same) and blind on
  The Challenge 41 (125 games played through), for the engine's lock. No migration. The world is left up at final, on the real season.

  **Lane 8, session 2, 2026-12-21: part 2, the reveal's end slides** (branch grid-8; decisions.md "Lane 8, part 2"; Impeccable bolder and the
  craft floor; story https://claude.ai/artifact/N2jnds9cGRy4zfWv5j5nHu). src/lib/game/won-story.ts (each game's picture and turning point,
  pure), src/new/show/won-picture.tsx (the winner's field, the pictures), reveal-slides.tsx WinnerSlide, EndPodium (the page's card, as it
  was) and podiumsOf; race-chart.tsx `height`, `paint`, `onLit` optional. game-types-shots.js: view `ends` (a frame a game's end slide),
  `--film=W1`, `--height=`, `--motion=reduce`. Frames .ui-atlas/stories/game-types/l8p2-after|w2|short/. Passing: tsc; eslint; the unit
  files 3,494 of 3,496 (2 skipped). No long checks, no migration.
  **Lane 8, session 1, 2026-12-21: part 1, the reveal's game slide for every kind of game** (branch grid-8; BACKLOG 622; decisions.md
  "Lane 8, part 1"; Intent l8-p1-slide-intent.md, PFD l8-p1-slide-pfd.md, Impeccable shape l8-p1-slide-shape.md; the check
  l8-p1-critique.md 15/24, l8-p1-pfd-eval.md 45 before / 70 after, l8-p1-cold-read.md, and one batch; story
  https://claude.ai/artifact/UU3RLWhRfzoBgdBDJuHTHv; the list 316 open to 283). reveal-slides.tsx: one row (NightRow) for every game,
  the winners' slides in the game's unit (the page's end card reads them too). src/lib/game/slide-rows.ts: what a rule did, pure.
  episode-view.ts plainNight, slidesOf (a game in stages takes its stage's team; an ended game has no slide). answers.ts revealAnswers
  returns the rows, the news and the note. game-types-world.js `--rules` and `--through=`. Frames
  .ui-atlas/stories/game-types/l8p1-before|after|batch/ and l8p1-batch-ep7/. Passing: tsc; eslint; the unit files 3,486 of 3,488 (2
  skipped); scoring-shapes the same. No migration. Next: the watch along's door and row, then the game page.
  **Session 62, 2026-12-21: lane 7, part 12, out of it, and over** (BACKLOG 622; decisions.md "Lane 7, part 12"; Intent
  l7-p12-end-intent.md (intent:articulate), PFD l7-p12-end-pfd.md (solve), Impeccable shape l7-p12-end-shape.md; the check
  l7-p12-critique.md 26/36, l7-p12-pfd-eval.md 39 before / 72 after, l7-p12-cold-read.md, and one batch; story
  https://claude.ai/artifact/FWzF4Ca1zzja3cBt4ZHFnp; the grid version 21; the list 347 open to 316). src/lib/game/seat-done.js: the one
  rule for a seat that can't score any more, read by action-items.js, waiver-view.ts (`done`), game-view.ts (`done`), waiver-pushes.js,
  answers.ts, backstage.ts and episode-view.ts. push-events.ts: a reveal's rows are made (gameEndRow, finaleRow, gameNightRow) then written
  by how much they're about you (notifyReveal; reveal.ts tellReveal, one call a reveal), the end and the finale from the hub's standing
  (couch-hub.ts gameWordsAt, standingWords); `rankedOutside` is gone. modules.ts endNotice, endHowOf (a streak, couch teams, the couch,
  a bank), togetherWords `how`, LeadWords `gone`. CARDS_FORMAT 22 (21 is redesign-sports': at the merge keep the higher and both notes).
  scripts/dev-test/seat-asks.js lists what each seat that's out is still asked. game-types-world.js `notices` waits between people.
  Frames .ui-atlas/stories/game-types/l7p12-before|after|batch/. Passing: tsc; eslint (each at HEAD's count); the unit files 3,479 of
  3,481 (2 skipped). No long checks (the engine untouched). No migration. The world is left up at end, on the real season. Next: this
  lane's own views from now on (bell and push, Home's plate and strip, the Games row); lane 8 has the reveal, the watch along and the page.
  **Session 61, 2026-12-21: lane 7, part 11, head to head's final and its end** (BACKLOG 622; decisions.md "Lane 7, part 11"; Intent
  l7-p11-end-intent.md (intent:articulate), PFD l7-p11-end-pfd.md (solve), Impeccable shape l7-p11-end-shape.md; the check
  l7-p11-critique.md 21/32, l7-p11-pfd-eval.md 43 before / 69 after, l7-p11-cold-read.md, and one batch; story
  https://claude.ai/artifact/RK9TuU2oRU1EJEPNyBzQVs; the grid version 20; the list 352 open to 347). The watch along called a game over on the night
  of its own last episode, from the draft's first moment ("Jordan won" 15 minutes into the final): live-games.ts leadOfLive takes the league
  as you've seen it (`view`) for what's settled. src/lib/game/playoff-runs.ts (how far each seat went; LEVEL_WORDS "better season") is read
  by the page's ladder, the door (`ran`), the reveal's ladder and slide, the end card, Home and the Games row. The main session's cut words:
  lib/game/moment-mark.ts, ui/fit-line.tsx (score-it.ts sends `marks`). tonight-motion's src/new/show/tonight/words.ts has a like rule
  (`shortMoment`) for its boxes: at the merge keep both, or point its boxes at `marks`. Frames
  .ui-atlas/stories/game-types/l7p11-before|after|batch/. Passing: tsc; eslint (each at HEAD's count or under); the unit files 3,474 of
  3,476 (2 skipped). No long checks (no engine, scoring or ranking read changed). No migration.
  **Session 60, 2026-12-21: lane 7, part 10, a lineup game's night on the watch along** (BACKLOG 622; decisions.md "Lane 7, part
  10"; Intent l7-p10-wa-intent.md (intent:articulate), PFD l7-p10-wa-pfd.md (solve), Impeccable shape l7-p10-wa-shape.md; the check
  l7-p10-critique.md 22/32 (Nielsen; error prevention and recovery n/a), l7-p10-pfd-eval.md 49 before / 73 after, l7-p10-cold-read.md,
  and one batch; story https://claude.ai/artifact/UknCqkVD6PSyV8mmaHqmvB; the grid version 19; the list 366 open to 352). Fantasy
  league's and Head-to-head league's watch along: the row signs each starter ("+1 −0.5") and pins your bench in view (watch-overview.tsx
  `pinned`); the door (live-cards.tsx Compare, BenchTonight, BenchSeason) folds the starters both have ("Both started"), compares the
  pairs that differ with a reason, opens a pair to its moments by sign with who else started them, lists everyone's bench, and a game
  over its season's. lib/game/lineup-night.ts (tests/lineup-night.test.js, 11 cases); live-games.ts sends each face's `moments` and an
  over game's `door.bench`. BACKLOG's Tonight round renumbered 623 to 626 (release 1.1 holds 623). Shooter: `--scored` (Episode N's
  real moments through Score it), `pair-W1..`, doors shot whole. Frames .ui-atlas/stories/game-types/l7p10-before|scored|after|batch/.
  Passing: tsc; eslint on the touched files (each at HEAD's count or under); the unit files 3,465 of 3,467 (2 skipped, 0 failing). No
  long checks: no scoring, rulebook or results read changed. No migration. The world is left up at mid on the real season with Ep 6's
  moments scored (`up --state=<s> --pairwise --pools --predict --real`; a fresh `up` clears them). Next: head to head over (the
  checks' P0: the row's champion against the ladder's season table), then the remaining game-page tiles (Outlast's group-slots and
  events, Best ball and Confidence picks before the start).
  **Session 59, 2026-12-21: lane 7, part 9, a question game's season on its page** (BACKLOG 622; decisions.md "Lane 7, part 9";
  Intent l7-p9-page-intent.md (intent:wireframe), PFD l7-p9-page-pfd.md (solve), Impeccable shape l7-p9-page-shape.md; the check
  l7-p9-critique.md 19/32 (Nielsen; error prevention and recovery n/a; its design-review pass 21/36), l7-p9-pfd-eval.md 44 before / 67
  after, l7-p9-cold-read.md, and one batch; story https://claude.ai/artifact/W4YjUKLwuEM66irs4FirPs; the grid version 17; the list 381 open to 368, the game page 22
  modules open to 18). Your answers (src/new/show/your-answers.tsx, lib/game/answer-season.ts, data.ts useEpisodesCalls) under the
  season grid of a game of questions and Weekly Calls, mid-season ("so far") and once over: the verdict as the card's number, a row a
  question with a mark a night and what its payoff rule did to you, the couch one tap down, a never-came-up line at the foot, bonus
  bets covered; the boot order as slots against Survivor 51's real exits. Folded in: Your team's "Started 9 of 9", Pick Two's
  "doubled" in the small line, and part 7 (2)'s and part 8's stories now open with the made-up-season line (the main session, 12:55
  PM). The world: game-types-world.js `--real` (the Tonight round's local snapshot; every frame of this part is the real season).
  Frames .ui-atlas/stories/game-types/l7p9-before|after|batch/<state>-<who>/. Passing: tsc; eslint on the touched files (each at
  HEAD's count); the unit files 3,407 of 3,411 at the check (2 skipped; tests/gameplay-matrix.test.js's two gates time out under the
  full run's load and pass alone, 7 of 7), tests/answer-season.test.js new (11 cases); scoring-shapes --diff --ref=ac4759ed: every
  read the same. No long checks: no scoring, rulebook or results read changed (a page's card, a pure reader, a world flag). No
  migration. The world is left up at the archived state, on the real season (`up --state=<s> --pairwise --pools --predict --real`).
  Next: the watch along's leftovers (BACKLOG 622's part 4 and 5 lists), then the remaining game-page tiles (Outlast's group-slots and
  events, Best ball and Confidence picks before the start).
  **Session 58, 2026-12-21: lane 7, part 8, a finished pool's page** (BACKLOG 622; decisions.md "Lane 7, part 8"; Intent
  l7-p8-page-intent.md (intent:wireframe), PFD l7-p8-page-pfd.md (solve), Impeccable shape l7-p8-page-shape.md; the check
  l7-p8-critique.md 22/32 (Nielsen; error prevention and recovery n/a), l7-p8-pfd-eval.md 64 before / 69 after, l7-p8-cold-read.md,
  and one batch; story https://claude.ai/artifact/UYiK1ibYSRjW8Sth1oRvEX; the grid version 16; the list 388 open to 381, the game page
  25 modules open to 22). Final once a pick game is over (end and archived; W2, W6, W7): Your picks under the chart (league-page.tsx
  YourPicks, lib/game/pick-season.ts): the summary in the game's terms, a cell a night five a row (the face that decided it, one mark
  for what the night cost you, a second pick small on its corner, who went home greyed; Pick Two's faces and points, "doubled"), the
  extras each with what it did. The ladder once over: "Last one standing", an out row's line only its tie-break, "13 in a row, to the
  end", no "ended Ep N" beside a best run. Picks: "Nobody picked for Ep 13". Castaways: "Whole season" once over, "Last Ep N" where you
  picked someone twice. The witness: W6's and W7's finale picks (handPicks found nobody: every finalist is out at Ep 13). Frames
  .ui-atlas/stories/game-types/l7p8-before|after/<state>-<who>/. Passing: tsc; eslint on the touched files (each at HEAD's count); the
  unit files (3,399 of 3,401 before the batch's test updates, 2 skipped, 0 failing; tests/pick-season.test.js new, 7 cases);
  scoring-shapes --diff --ref=3c076d38: every read the same. No long checks: no scoring, rulebook or results read changed (the page's
  words, a pure display reader, a fixture's finale picks). No migration. The world is left up at the archived state. Next: the game
  page's next tile, Prediction sheet (answers archived; live-calls mid, final, end, archived; payoff at the end and archived), then the
  watch along's leftovers.
  **Session 57, 2026-12-21: lane 7, part 7 (2), a finished lineup game's page** (BACKLOG 622; decisions.md "Lane 7, part 7 (2)";
  Intent l7-p7-page-intent.md (intent:wireframe), PFD l7-p7-page-pfd.md (solve), Impeccable shape l7-p7-page-shape.md; the check
  l7-p7-critique.md 21/32 (Nielsen; error prevention and recovery n/a), l7-p7-pfd-eval.md 65 before / 71 after, l7-p7-cold-read.md,
  and one batch; story https://claude.ai/artifact/WCp5mr4dieq818vhkf4mhq; the grid version 15; the list 397 open to 388, the game
  page 31 modules open to 25). Final, once over (end and archived): Your team under the ladder (league-page.tsx YourTeamSeason,
  lib/game/team-season.ts: a row a castaway you held, the finish by the name, "Started 8 of 10", the reason that scored most for
  you (game-view.ts's started lines carry `whyPts`), "only yours" / "also Jordan's" only where unusual, the points while started,
  each opening the castaway's split; Your predictions last, so it adds up to your total); Left on the bench kept at the end; Castaways
  opens on Everyone; waivers once over (waiver-view.ts `over`, `season`; waivers.tsx OverWeek) "Over · no more moves" and every move
  of the season; head to head's header "a tie is half a win". Frames .ui-atlas/stories/game-types/l7p7-before|after/<state>-<who>/.
  Passing: tsc; eslint on the touched files (each at HEAD's count); the unit files (3,392 of 3,394 at the batch, 2 skipped, 0
  failing; tests/team-season.test.js new); scoring-shapes --diff --ref=c640c176: every read the same. No long checks: no scoring,
  rulebook or results read changed (the page's words and a display field). No migration. The world is left up at the archived state
  (`up --state=end` to go back). Next: the game page's next tile, Survival pool (W2, and W7 for the folded options), then the watch
  along's leftovers.
  **Session 56, 2026-12-21: lane 7, part 7 (1), Home's hero names the week under way** (BACKLOG 622; decisions.md "Lane 7, part 7
  (1)"). A sport's week with a game in progress is on now (schedule.ts onNow, the schedule's `underway` from sports_events), never the
  week after: Home's hero said "All set for Wk 4" with the week's game live on the strip (notes.md 10:20 AM). Home and the show's
  header read it; frames .ui-atlas/stories/l7-p7/hero-before|hero-after; reproduced on the sports lane's scripts, borrowed for the run
  and put back. Impeccable alone (detector clean). Passing: tsc; eslint (the test file's require() as every test file's); the unit
  files 3,387 of 3,389 (2 skipped, 0 failing); tests/on-now.test.js. No long checks: Up next's episode only, no scoring, rulebook or
  results read. No migration. Confirmed on frames, from notes.md: the reveal's "Also started" over the faces (l7p2-after/mid-alex
  beats-4; one shared rows part, so every slide that shows the faces) and the watch along's row kicker in sentence case on a show row
  (l7p5-after/mid-alex wa.png: "2 of 3 still in · 2 points ahead of Jordan"; the chips' game names stay caps as short labels). Next:
  part 7 (2), the game page's open cells (the world is left up at the end state).
  **Session 55, 2026-12-21: Tonight, round 2, the show's night with every game card on Games: mocks for the user's pick** (BACKLOG
  623; decisions.md "Tonight, round 2"; Intent tonight-r2-intent.md, PFD tonight-r2-pfd.md, Impeccable shape tonight-r2-shape.md; the
  check tonight-r2-critique.md (A 23, B 26, C 22, D 24 of 36), tonight-r2-pfd-eval.md (today 41, A 70, B 64, C 56, D 74), and
  tonight-r2-cold-read.md, then one batch; story https://claude.ai/artifact/B8qHdJZXAyWag12k86P9Mu). Four directions as a dev-only
  mock route (`/show/<id>/tonight-round?d=a|b|c|d|games`, src/new/dev/tonight-round/; development and localhost only, linked from
  nothing) on the real reads, shot in three stages of Survivor 51 as it happened and on Below Deck: tonight-round-world.js (the zt
  couch's witness games on the real season from a local snapshot, `.ui-atlas/tonight-round/real-seasons.json`, never committed:
  S51 Eps 1-12 and Below Deck from restore_finale, Ep 13 from production's season_episodes and season_decisions, read once) and
  tonight-round-shots.js. new-fixture.js and game-types-world.js take `real` and `through`; the demo builder a real merge and real
  moments (its tests pass). Recommended D with parts of A, B and C; waiting on the user's pick and the headline's case. No long
  checks: no scoring, rulebook or results read changed (mocks, fixtures' opt-in options). No migration. The world is left up at pre.
  **Session 54, 2026-12-21: lane 7, part 6, the Games sheet's row for the kept tiles** (BACKLOG 622; decisions.md "Lane 7, part 6";
  Intent l7-p6-games-intent.md, PFD l7-p6-games-pfd.md, Impeccable shape l7-p6-games-shape.md; the check l7-p6-critique.md 26/40,
  l7-p6-pfd-eval.md 67/100, l7-p6-cold-read.md, and one batch; story https://claude.ai/artifact/6ZJxAVLCEa4ib3QRATeTTy; the grid
  version 14; the list 433 open to 397). A fact a show's games share is said once on its band in the Games sheet ("Finale next",
  "Every game starts Ep 6" / "Games start Ep 6") and the rows drop it. One fact a row (modules.ts, so Home's plate, Tonight's card and
  the watch along too): the gap above, else the tie named ("Tied with Riley and 2 more", never "2 others"), else the gap below; a
  pool's run "5 episodes survived"; a bank "Bank 1,047 · 380 ahead of Riley" (lead.unit "bank"); the finale's fact whole (cardWords cut
  it to its first part). Before the start, what the game asks (modules.ts firstNightWords, shared with the watch along; first-night.ts
  asksWords moved from live-games.ts, its "points at the finale" no longer said of Outlast), else Join In's words; a draft whose turn
  (hub-standing.ts draftTurnOf) or the strip's draftSoon words; an end how it was won (modules.ts endHowOf: "won by 7 points", "reached
  50 first", "with 1 life left", "last one in"). The batch: a due game first under its band, the won line in the one ink, the Archive
  one fact a row with a muted finish chip (PlaceChip tone "muted"), the lock's time whole, names wrap. Fixed on the way: "you and You
  tied for 1st", "jordan and Sam won", best ball's asks (action-items.js asksOf said "each": the main session's rule, a game with no move
  never says "All set"; tests/asks-of.test.js). New: game-types-shots.js `games-whole.png` (the sheet's list scrolled through) and the
  archived state's Archive opened. Passing: tsc; eslint on the touched source (start-game.tsx 6 of HEAD's 7, the rest clean); the unit
  files 3,383 of 3,385 (2 skipped, 0 failing; tests updated with reasons: modules, sports-game-glance); scoring-shapes --diff
  --ref=eaaa4ada: every read the same. No long checks: no scoring, rulebook or results read changed (glance words, the sheet, a move's
  "asks"). No migration. The world is left up at the end state.
  **Session 53, 2026-12-21: lane 7, part 5, the watch along's chip, row and door for the pools and question games** (BACKLOG 622;
  decisions.md "Lane 7, part 5"; Intent l7-p5-wa-intent.md, PFD l7-p5-wa-pfd.md, Impeccable shape l7-p5-wa-shape.md; the check
  l7-p5-critique.md 25/40, l7-p5-pfd-eval.md 62/100, l7-p5-cold-read.md, and one batch; story https://claude.ai/artifact/WkxSFefrDRzXzX8LqMQGVZ; the grid version 12; the list
  465 open to 433). The answers door showed "–" for every answer you'd made (MarkedAnswer read the couch's list): it reads yours, names
  it with what it pays ("You: Cristian · Only one right scores"), and the couch's answers in words once locked. Every question game's
  door is its card: its own part (answers, bets, ranking, calls, card) then "Standings" in the game's unit (live-cards.tsx Card `own`).
  A bank is its standing, whole: "Bank 1,047 · 2 bets open", the ladder without bars. A question game's row says news, else the
  standing (no label like "Your ranking"). A pool's extras: the door every extra each seat holds, the row the one that saves you
  tonight. A game over before tonight (a short game): no tonight, its end line, the final ladder, its chip last. First nights say what
  the night asks ("4 questions", "rank who goes home", "everyone starts with 500"). Group slots' line under the head. Caps for a short
  label only: the sports row's kicker is sentence case now (DESIGN.md). New: game-types-world.js `--short` (eleven witnesses end with
  Ep 5's results) and `settle` answers bets, rankings and yes/no; game-types-set.js matches a module's own line (an `answers` group
  took its letters). Passing: tsc; eslint on the touched source (each file HEAD's count); the unit files 3,381 of 3,384 with the
  gameplay matrix's gates test failing under the shooter's load and passing alone (7 of 7), then the touched files' tests again;
  scoring-shapes --diff --ref=5b0952fa: every read the same. No long checks: no scoring, rulebook or results read changed (the watch
  along's words, layout and the live read's picture). No migration.
  **Session 52, 2026-12-21: lane 7, part 4, the watch along's chip, row and door for the team games** (BACKLOG 622; decisions.md
  "Lane 7, part 4"; Intent l7-p4-wa-intent.md, PFD l7-p4-wa-pfd.md, Impeccable shape l7-p4-wa-shape.md; the check l7-p4-critique.md
  24/36 (error recovery n/a), l7-p4-pfd-eval.md 65/100, l7-p4-cold-read.md, and one batch; story https://claude.ai/artifact/PAFFg16hhffjBWnAmVfrKj;
  the grid version 11; the list 500 open to 465). The watch along's live read (live-games.ts leadOfLive) says each game as Home and
  the reveal do: episodes won counted (it said "21 episodes won"), couch teams by the team, the cut with its episode, the end's
  "Your team won" / "The couch won" (modules.ts togetherWords, Home's too); tonight first (LeadIn `tonight`): a bye "You sit out Ep 6",
  a game "Level with Ada", the stage tonight ("New draft · ..."), "Finale · ..." (the finale found from the season's episode count:
  most games read as mid-season at the finale), the first night in the game's terms ("First night · cut after Ep 7"). The door
  (live-cards.tsx Card, LiveGame `door`): head to head tonight's lineups then the whole record ladder ("2–0–2", "Won–lost–tied"),
  episodes won "4 won", worth "$180" (no bars), a race's bars to the finish ("First to 50"), Knockouts' Live Red cut rule with seats
  already out last, couch teams a row a team; no places or bars before a point; compare preset to the seat just above you, said when
  it's the only one; no "Early" on a game that's over. The door's look scrolls the game under the overview (room under the stack while
  looking); the overview's ground covers the pane's top edge; whole first names in the row. New: scripts/dev-test/wa-glance.js (each
  game's chip, row and ladder from the watch along's route, no browser). Passing: tsc; eslint on the touched source (no new errors:
  each file has HEAD's count); the unit files (see the hand-off); scoring-shapes --diff --ref=238504f5: every read the same. No long
  checks: no scoring, rulebook or results read changed (the watch along's words and layout). No migration.
  **Session 51, 2026-12-21: lane 7, part 3, Home's plate and strip** (BACKLOG 622; decisions.md "Lane 7, part 3"; Intent
  l7-p3-home-intent.md, PFD l7-p3-home-pfd.md, Impeccable shape l7-p3-home-shape.md; the check l7-p3-critique.md 26/40,
  l7-p3-pfd-eval.md 67/100, l7-p3-cold-read.md, and one batch; story https://claude.ai/artifact/GD7XXZXDB4QzL7FJN4Q6oc; the grid version
  10; the list 512 open to 500). With nothing due Home's plate keeps "All set for Ep 6" and puts your games under it, a row each in the
  game's unit (sections.tsx PlateWithRows, plateRows): what can still be lost first with its word in Live Red ("Last life", "At risk"),
  then standings, then games still to start, a game you're out of last; three at most, "and N more games" opens the Games sheet. The
  champion plate: wins first and tallied ("You won Couch Cup and 3 more"), faces for the games it names, a line a game each its own
  link. The hub's words: head to head "Lost to Riley by 2 points", worth "$74 behind Riley", Knockouts "cut after Ep 6", co-op "The
  couch won", couch teams "Your team won" (was "You and You tied"). action-items.js: no "Fill a spot" nobody can afford. New:
  game-types-world.js `settle --who=` (every due move through the app's routes), hub-glance.js (each game's hub glance). Passing: tsc;
  eslint on the touched source (no new errors; sections.tsx's 12 hand-typed sizes are HEAD's); the unit files (3,381 of 3,383, 0
  failing; one new case in nobody-free.test.js); scoring-shapes --diff --ref=b9d162bb: every read the same. No long checks: no scoring,
  rulebook or results read changed (glance words, Home's plate and the move list). No migration.
  **Session 50, 2026-12-21: lane 7, part 2, the reveal's game slide for the team games** (BACKLOG 622; decisions.md "Lane 7, part
  2"; Intent l7-p2-slide-intent.md, PFD l7-p2-slide-pfd.md, Impeccable shape l7-p2-slide-shape.md; the check l7-p2-critique.md 24/40,
  l7-p2-pfd-eval.md 64/100, l7-p2-cold-read.md, and one batch; story https://claude.ai/artifact/9Mc6P9CCPrsReDKnJ7v3bR; the grid
  version 9; the list 534 open to 512). One read of a team game's night, `night` on the reveal's part (episode-view.ts nightOf), for
  the slide and the bell (push-events.ts now reads it): the news (cut, went home, below the cut, the match, the move), the standing in
  the game's own unit (a race, episodes won, worth, couch teams), the bench's pass, a replacement owed with the window's close; the
  ladder in that unit (episodes won, $, a row a team, the next cut's Live Red rule, the cut seats "Out"); a starter a row (why with
  points, "Also started" faces, Predictions so the rows add up); the last episode "You finished 2nd" / "Your team won"; a lineup
  shared with an earlier slide says "Same lineup as Lineup League". Also: game-types-world.js's Together witness at the end state
  (the finale's wrong answers had nobody to name), and game-types-grid.js html's frames now go to Python on stdin (190 paths passed
  Windows' command line and the copy failed silently). Passing: tsc; eslint on the touched source (reveal.tsx's 51 hand-typed sizes
  are HEAD's); the unit files (3,380 of 3,382, 0 failing); scoring-shapes --diff --ref=c5f6529c: every read the same. No long checks:
  nothing scores differently (the reveal's and the bell's words and layout). No migration.
  **Session 49, 2026-12-21: lane 7, parts 0 and 1** (cb3ac069, 6bbf6207 and the batch; BACKLOG 622; decisions.md "Lane 7, part 1";
  story https://claude.ai/artifact/7mbgkHXqCsCLtaAX7dZzjy; the grid republished (version 8); the list docs/design-round/l7-open-cells.md, 543 open at the start, 534 after). Part 0: the walker's route g, 18 of 21, was casey's
  walk and the check's fault (casey plays neither game, so the page rightly shows Join): player steps are skipped where Join shows,
  alex 21 of 21, casey none failing. Part 1: the bell's night for the team games at your reveal, in the reveal slide's words
  (episode-view.ts teamNightWords, push-events.ts notifyGameNight): "Lineup League: up to tied 2nd / +3 points · 1 point behind
  Jordan", "Couch Cup: Carter went home", "Rivals: you lost to Riley by 2 points", "Starting Ori would've passed Jordan" (only when it
  would have), episodes won, a race, worth in their own words; a stage's end a night ("Cut & Redraft: Jordan won the Guillotine / You
  were 4th · New draft starts Ep 5"), never a trophy. Weeks won's gap says episodes everywhere ("1 episode behind Jordan").
  game-types-set.js sets catalog letters. The check: Impeccable critique 26/40, PFD evaluate 63/100, a cold read; one batch.
  Passing: tsc; eslint on the touched source; the unit files (see the hand-off); the walker's g. No long checks: no scoring, rulebook
  or results read changed (notification words only). No migration.
  **Session 48, 2026-12-21: the gallery pass, part 4 and the step's end** (f86838cf, f006c8a0, 7e6388e5 and the docs; release 2's
  first step, BACKLOG 614 built and shown, 617 done, 618 what's left; decisions.md "The gallery pass, part 4 and the step's end";
  story https://claude.ai/artifact/AHGB42yUN42bmWoJ7mCfb1). Trivia always on in Tonight's one row (night.tsx EpisodeExtras: shown
  whenever the round has questions, Play beside the toggle, last week's answers read back from their ids (trivia.ts readBack,
  pastAnswers; the server's `last`), the season tally (`tally`)); the step's check (Impeccable critique, PFD evaluate 66/100, a cold
  read, the main session's six notes) and its batch (an option names its game: Knockouts end to end; TILE_LINES, no count chips,
  drawn question sheets, even rows and a wide last tile; Just Ep 6; Call the finale early whose lock is the game's first said
  before it starts (earlyFits); trivia's misses in words, its score in ink); check-start-a-game.js's base-screen steps brought up to
  today (it now stops at Computer players' controls: 618). Passing: tsc; eslint on the touched files (no new errors: night.tsx 9 of
  HEAD's 10, menu.tsx 9 of 10, the rest equal); the unit files (3,320 of 3,321: the local round trip, as before); check-moves-run,
  check-reveal-wait (pace, airing, steps), check-busy-buttons, check-watch-ads, check-reddit-pick; the walker's h (12 of 12) and g (18
  of 21: three Survival pool steps on a castaways tab, not this step's screens), l not runnable in this world (618). The long checks, once, on 7e6388e5 (Call the finale early and Title quote
  changed the engine): golden.js against efdf8846~1 (the branch before this step): 118 games, 14,140 reads, every one the same (Below
  Deck 11 and 12 can't start a game in this lane's database, as before); blind.js run --bots on Survivor 49 (166 games, 165 played
  through) and The Challenge 41 (125 games, 124 played through), each's one problem tracker game 35's computer player not answering
  trivia (BACKLOG 571, as before); season-forward's rehearsal not run (it needs a production backup: the main session's). No recorded
  read moved (scoring-shapes --diff --ref=efdf8846~1: every read the same).
  No migration (a past trivia round is read back, not stored).
  **Session 47, 2026-12-21: the gallery pass, part 3, the watch along's games** (6b642c1f and the docs; decisions.md "The gallery
  pass, part 3"; BACKLOG 617 what's left). A Bingo chip pinned last in the watch along's Yours for everyone when the episode has
  squares (its row opens the card), Sips (a per-phone switch on the card, off by default), Title quote as a show call settled by
  research's title-quote fact (an engine change in show-calls.ts, with a unit case), called lines on your profile (couch-hub.ts
  you.bingos), Next's dev indicator hidden in every shooter (browser.js). tsc, eslint (no new errors on the touched files), the
  show-calls and couch-standings units. No migration. Next: part 4 (Trivia on Tonight), then the step's end.
  **Session 46, 2026-12-21: the gallery pass and short games, parts 1 and 2** (efdf8846, 076b776d and the docs; release 2's first
  step, BACKLOG 614; decisions.md "The gallery pass and short games, parts 1 and 2"; BACKLOG 617 what's left). Start a game's first
  view is How long then fourteen tiles in three groups (start-gallery/menu.js TILE_GROUPS, FOLDS, MOVED; menu.tsx), the 35 options
  as Ways to play it inside their tile (bold-sheet.tsx WaysToPlay), Find a game by name; Call the finale early, an engine change (a
  finale call's `early: N`: schema.js, AnswerLogic.closesAt, describe.js, the gallery's change and recipe); the late-season nudge on
  Tonight (tonight.tsx FinalStretch). tsc, eslint on the touched files, the unit files (3,315 of 3,317, then both fixed or known: the
  local round trip as before; a playoffs test whose input now says it's a sport's), scoring-shapes --diff every read the same. Not yet
  run: the step's keep-passing browser checks and golden/blind (the step's end runs them once). No migration.
  **Session 44, 2026-12-21: lane 5's end: release 1's cut** (dd42bf4d, 123a3234 the line endings alone, 83039ae8 the check's
  batch, and the docs; decisions.md "Lane 5, the lane's end"; BACKLOG 612 closed, 615 what's left, 614 the gallery pass). The main session's shot
  notes (Long Game's Calls and Standings, no place before a point on every surface, one yellow, one lock line, "points", Settings'
  words, the reveal's unit), the after frames on every state (.ui-atlas/stories/game-types/l5-after/), the check (critique 26/40 with
  its detector, PFD 64/100, a cold read) and one batch, the catalog's letters and FRAMES (`game-types-grid.js check` clean), the grid
  https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd (version 7), lane 5's story https://claude.ai/artifact/QxPZYvdQtT4DcGjfizXEkU.
  Long checks: golden.js against dc719db7, 118 games, 14,140 reads every one the same (Below Deck 11, 12 can't start here); blind.js
  --bots on The Challenge 41 (124 of 125) and Survivor 49 (165 of 166), the one problem each BACKLOG 571. tsc, eslint on the touched
  files, the unit files (the local round trip fails before and after), scoring-shapes "every read the same", check-moves-run,
  check-reveal-wait (pace, airing, steps), check-mini-stages, check-h2h and check-side-bets pass. Not run: check-new-notify (no VAPID
  private key in this worktree); the rehearsal (the main session's). No migration.
  **Session 43, 2026-12-20: lane 5, part 7: every glance view, the bell and the reveal** (2cca4076, 8b7b9de0, 39a5cf92, the
  bingo push's name and the docs; BACKLOG 612 says what's left: the main session's shot notes and the lane's end; 613 part 7's
  leftovers). Chips with whole names, a game of questions' row and door by game, Tonight's card with the sheet's marks, the bets or
  the calls and bingo's mini, the move's words, the bell's night a game (notifyGameNight), the reveal's answers, fresh picks'
  starters and named sizes; the reveal's table for calls and bingo games (every seat read 0); the bet route holding a seat behind to
  its bonus bets (the main session's release-1 item, confirmed through the route as sam). decisions.md "Lane 5, part 7". tsc, eslint
  on the touched files, the unit files (the local round trip fails before and after), scoring-shapes "every read the same",
  check-bingo-bank, check-h2h, check-mini-stages, check-side-bets, the walker's g and h, check-moves-run and check-reveal-wait (pace,
  airing, steps) all pass. Not run: check-new-notify (no VAPID private key in this
  worktree's .env.local); no long checks (the lane's end). No migration.
  **Session 42, 2026-12-20: lane 5, parts 5 and 6: Weekly Calls and bingo on the watch along; the bank and Sure Thing** (0dc575ef,
  2d4c7e8a, 22cec1a1, c17a664b; BACKLOG 612 says what's left: part 7 and the lane's end). My calls a row a call with Undo, Calls from
  the calls store, right calls and lines as the unit; the live read ranks calls and bingo games by them (every chip read "1st"), and
  the watch along's row and door show your calls and your card; My card and Cards as minis; a line's news held until you've seen it;
  the bingo read's 500 (an import cycle at load) fixed, so Cards loads. My bets as the bank, a slip, the pot and offers, each bet its
  own sheet (stake chips, Place it, Undo), tickets from the slip, Bets headed by what happened, whole numbers; My ranking filled with
  the likely order (the season's lead stat) and saved when you say; Rankings as where each put the boot. decisions.md "Lane 5, part
  5" and "part 6". tsc, eslint on the touched files, the unit files (the local round trip fails before and after), scoring-shapes
  "every read the same", the bench runtime and lane 5 explorer tests, check-mini-stages, check-h2h, check-side-bets and the walker's g
  and h pass. Not run: check-moves-run and check-reveal-wait (Tonight, the strip, the sheets and the reveal untouched: part 7 runs
  them); no long checks (lane 5's end). No migration.
  **Session 41, 2026-12-20: lane 5, parts 3 and 4: Called It and the sheet, Long Game's season calls** (03f6dc1e, 6a855a33; BACKLOG
  612 says what's left: parts 5 to 7 and the lane's end). The ask under a game's name, the game's noun on its tabs, My answers a row
  a question (yes/no in the row, a picker sheet for the rest, Undo on every save), payoffs said once, the last episode's answers
  wearing ticks and crosses, Answers opening on the next episode with who's answered, one verdict line (a tie said once), the couch's
  tally under a majority question; Long Game's calls where each stands at your mark, "Your winner: Sharonda · still in" before a
  point, Calls as one board. Built with the main session's decisions on part 2's six choices. decisions.md "Lane 5, part 3" and
  "part 4". tsc, eslint on the touched files, the unit files (the local round trip fails before and after), scoring-shapes "every
  read the same", the bench runtime and lane 5 explorer tests, check-h2h, check-mini-stages, check-side-bets, check-moves-run and the
  walker's g and h pass. Not run: check-reveal-wait (the reveal untouched); no long checks (lane 5's end). No migration.
  **Session 40, 2026-12-20: lane 5, part 2: the adapters, the witnesses, the frames and the round** (863ab4c4 to the docs; BACKLOG
  611 closed, 612 the rest). The explorer runs every predictions, bets and quiz base (core-runtime-51: split bets, a ticket's legs
  and pays, trivia rounds on a world with context.bank; tests/gameplay-explorer-lane5.test.js); W8 Called It, W9 Long Game, W10
  Weekly Calls, W11 Bingo Night, W12 Bank Night, W13 Sure Thing in game-types-world.js `--predict` (answers checked by the engine,
  calls and bingo through the server's writers at the episode's time; W19 not made); before frames
  .ui-atlas/stories/game-types/l5-before/mid-alex/; the round (l5-intent.md B1-B41, l5-pfd.md P1-P7, l5-shape.md C1-C41 in build
  parts 3 to 7, each step its own sub-agent); BACKLOG 611 was check-mini-stages' clock (ALL PASS now). decisions.md "Lane 5, part
  2". The explorer, bench-runtime, gameplay-runtime and both sports replay test files pass (228); check-mini-stages passes. No
  src change, so tsc, eslint, the unit files, the walker and the moves/reveal checks weren't rerun; no long checks (lane 5's end).
  No migration; release 1's notes unchanged.
  **Session 39, 2026-12-20: lane 5, part 1: side bets dropped** (0e28b457; BACKLOG 607 closed, 610 and 611 added). Nobody posts or calls
  a new one (410s), no game starts with them, the page's row and sheet and Your moves' tab go; each earlier bet's points stay, said as
  "Side bets +2" under the episode's Scores rows (week-view.ts sideBetHistory, the table's own lines). decisions.md "Lane 5, part 1";
  frames .ui-atlas/stories/game-types/l5-607-before/ and l5-607-after/. tsc, eslint on the touched files, the full unit suite (3,294 of
  3,295: the one the local round trip in game-spec, as before), scoring shapes (every read the same),
  check-side-bets (new), check-moves-run, check-reveal-wait (pace, airing, steps), check-h2h and the walker's g and h pass;
  check-mini-stages fails two bingo lines with these changes set aside too (BACKLOG 611). No long checks yet: the engine is untouched
  and they run once at lane 5's end (golden must show every total the same).
  **Session 38, 2026-12-20: lane 4, part 5, its last** (04906ab6 and the hand-off; BACKLOG 608 closed, 609 its leftovers; lane 4
  done). The after frames on every state as alex, casey and sam (.ui-atlas/stories/game-types/l4-after/; W16 at mid under
  l4-after-pairwise/; the pre-batch set l4-check/); the check (Impeccable critique 23/40 with the detector as its own sub-agent, clean
  for the lane; PFD evaluate 66/100; a cold read) and its batch (a lives pool's place the engine's on every glance view, two picks two
  faces, keys in words, the lives plate, the move said while due, "counts as a miss", fresh picks' reveal slide the table's change);
  the catalog's lane 4 letters and FRAMES, `game-types-grid.js check` clean (lane 6's frames copied from rfl-sports-l6), the grid
  republished (version 6), lane 4's story https://claude.ai/artifact/GMgdVQTw9BxnMKEmToL6Ui. decisions.md "Lane 4, part 5". tsc,
  eslint on the touched files, the unit files (the local round trip in game-spec fails, as before), the scoring shapes (every read
  the same), check-h2h, check-mini-stages, check-moves-run, check-reveal-wait (pace, airing, steps) and the walker's g and h pass.
  **The long checks, once, on 04906ab6:** golden.js against 49b55b33~1 (the branch before lane 4): 118 games, 14,140 reads, every one
  the same (Below Deck 11 and 12 can't start a game in this lane's database, as before); blind.js run --bots on The Challenge 41 (125 games, 124 played through) and Survivor 49 (166 games, 165 played through), each's one problem tracker game 35's computer player not answering trivia (BACKLOG 571, as before); season-forward's rehearsal
  not run (it needs a production backup, which lives in the main folder: the main session's to run, as for lane 3).
  **Session 37, 2026-12-20: lane 4, part 4** (a730b00d, b3dfa311, the door's words and the docs; BACKLOG 608 current: only (d)
  left). The main session's "All set" rule (action-items.js asksOf, Home's plate and the game page), W6's world scoring, A19's rest
  ("Double points" on Scores' head, "2×" under the grid's Ep 1, "Finale counts double"), A20's rest (tick, ring, dash), A21 (fresh
  picks on Tonight's card, the watch along's row, the door, the fold line), A22 (one source once the world has moments), W16 Together
  (the co-op walk's nights in state-logic.js, The couch tab a night a row, the chip's hearts, the row, the door, the card, the bell, the
  reveal's slide), (c) settled as words. tsc, eslint on the touched files, the unit files with coop.test.js (the local round trip, as
  before), check-moves-run, check-reveal-wait (pace, airing, steps), check-h2h, check-mini-stages and the walker's g and h pass. No
  long checks yet (lane 4's end, part 5). decisions.md "Lane 4, part 4".
  **Session 36, 2026-12-20: lane 4, part 3** (1ef62a40, 3b4a0a55, f651d90e, a787cd46 and the docs; BACKLOG 608 current). Part 2's
  leftovers ("Pick 2 who stay", a second pick saved on its tap, the castaway sheet's set and used feet), A6 and A7's rests (Yours "Used
  Ep N", the best run's span, Every pick without glyphs or cut names), A11 to A18 on every glance view (lives as a place and a gap,
  extras while they can save you, the night with what it cost, hearts on the chip, the door a row a person, the reveal's pool slide,
  push-events notifyPoolNight in the bell, the finale's stake, "Last one standing"), W6's A19 (double points in words) and A20 (the race
  below zero, "down 1", "+0 Ep 5", "Points"). tsc, eslint on the touched files, the unit files (the local round trip, as before),
  check-h2h, check-mini-stages, check-moves-run, check-reveal-wait (pace, airing, steps), the walker's g and h pass. No long checks yet
  (lane 4's end). decisions.md "Lane 4, part 3".
  **Session 35, 2026-12-20: lane 4, part 2** (702bf05a, 098aa95c and the docs; BACKLOG 608 current). The move in the game's words on
  every view (move-words.js pickAsk: "Pick who stays", "Pick 2"), your pick on Tonight's card (Stayed, Went home, the next pick due or
  set), Picks opening on the next episode with the Nudge moved there, one sealed gate (the live read seals another's pick until the
  lock), "Used Ep N" and the cycle line (eligibility over the game's own episodes only), Nine Lives' My pick (quiet slots, the tribe
  grid, Your extras), a pool's streak counting nights (Seq.poolNight, the main session's call), fixed zt faces by first name. tsc,
  eslint on the touched files, the unit files (the local round trip, as before), check-moves-run, check-reveal-wait (pace, airing,
  steps), check-h2h, check-mini-stages and the walker's g and h pass. No long checks: nothing scores differently (a streak's count
  isn't a score); they run once at lane 4's end. decisions.md "Lane 4, part 2".
  **Session 34, 2026-12-20: the type scale (BACKLOG 601), then lane 4, part 1** (7e442cba to the hand-off; BACKLOG 601 closed, 607
  added, 608 lane 4's). The user's "take your recommendations on all 12": the scale applied (apply-scale.js; subtitles 14, one small
  line 13, names 15, a sheet's caps italic, kickers one setting, numbers 15/22/26, body 16/1.45), the pixel check (33 frames, all
  moved), the story https://claude.ai/artifact/KzjDndoKtCrZqBQmMSFfih. Lane 4: the round (design-round/l4-intent.md, -pfd.md,
  -shape.md: A1 to A27), W6 Pick Two and W7 Nine Lives in game-types-world.js (`--pools`, picks by hand), before frames
  (.ui-atlas/stories/game-types/l4-before/mid-alex/), 575.2's three (Picks' next episode as its own page, Castaways' Picks chip, the
  castaway sheet's "Pick Danny for Ep 6"), the run chart and the lives rows (PoolRuns; RowPick.lives), the face grid moved to Picks as
  "Every pick", Nine Lives' plate and ladder by hearts. decisions.md "The type scale" and "Lane 4, part 1". tsc, eslint on the touched
  files, the unit files (141 of 142: the local database's round trip, as before), check-h2h.js, check-mini-stages.js and the walker's
  g and h pass. Not run: check-moves-run and check-reveal-wait (Tonight, the strip, the sheets and the reveal untouched; the castaway
  sheet's foot is a new button, not a change to the moves run). No long checks: nothing scores differently (words, views, a read's
  field; the engine untouched).
  **Session 33, 2026-12-20: lane 3, part 5, its last** (beb19c2d to the hand-off; BACKLOG 579 closed, 580 its leftovers). The check's
  batch done: a moments game's own points on its waivers page, claim sheet and castaway sheet (Jelly 6, not the season stats' 7.5 at
  another game's table); the overall's bars the totals from a zero line, the stages in words; a stage's page with the game's rail; a
  market in dollars; the claim sheet distilled for four or fewer free ("Claim Mike"); waivers' Back names the game; the grid's key
  and the sparks' label; one tag for one deadline; the race's chip the place, "a cut every 2 episodes", "Vote-outs take 2". The
  detector's findings (faded rows dim their faces, not their words; section titles h2). A game in stages is one chip on the watch
  along, read through its stages' walk (it listed the game and each stage, "1st · tied"); chips at least their word's width. The
  main session's two: the watch along's top is layout A (layout B and `?wa=swipe` out), headlines italic (DESIGN.md). The after
  frames on every state (.ui-atlas/stories/game-types/l3-after/, l3-after-pairwise/, l3-after-move/, l3-after-call/), the catalog's
  letters, witnesses W14b and W17r and FRAMES, the grid republished (version 4), lane 3's story
  (https://claude.ai/artifact/PKYLvGoHu3TgBrdSxBdFne). decisions.md "Lane 3, part 5"; l3-shape.md "A
  part 5". tsc, eslint on the touched files, the unit files (the local database's round trip, as before), check-h2h.js,
  check-mini-stages.js, the walker's g and h, check-moves-run.js and check-reveal-wait.js (pace, airing, steps) pass. No long checks:
  nothing scores differently (reads, words and views; the engine untouched).
  **Session 32, 2026-12-20: lane 3, part 4** (940087c9 to the hand-off; BACKLOG 579 says what's left). W17r Cut & Redraft in
  game-types-world.js `--pairwise` (redraftStages: a game in stages as the engine lab makes one, a guillotine over Ep 1 to 4 then a
  New draft from Ep 5, each stage its own snake draft and board). A finished stage never shows a next cut (game-twists.ts nextCut),
  "in the finale", Again or a Final card; stages are off the Games sheet (couch-joins.ts); Tonight's card for a game in stages and
  the stage's own page say the overall. The cut's "At risk · 1 point from safe · cut after Ep 6" on the Games row, Tonight and the
  watch along (modules.ts cutSide, the hub's lead keeps the cut rule). Best ball's line "Your best 2 count each episode". 578.4 (no
  tribe after the merge: said so; an open slot "1 to do") and 578.5 ("Nothing scored" rows). An Outlast's winner call by big wins
  (lead.ts byPlace). The check (critique 21/36, PFD 51 to 74, the cold read sure on the three waiver questions) and the first half of
  its batch (one ask on My team, "Claims close", the board's verdict a fact and its feet "from picks", an Outlast's rows their count).
  decisions.md "Lane 3, part 4"; l3-shape.md "A part 4". tsc, eslint on the touched files, the unit files (141 of 142: the local
  database's round trip, as before) pass; the quick checks' results are in the session's final message. No long checks: nothing scores
  differently (the engine's scoring untouched; reads, words and the world).
  **Session 31, 2026-12-20: lane 3, part 3** (24721fe7, 707f9a4d, the hand-off; BACKLOG 579 says what's left). Best ball's counted
  module (glance.ts bestWords: "Ep 5: your best 2 scored 4 points" on My team and the glance's move line; the watch along's faces with
  tonight's points, "+3 counts"; each castaway's "counted 2 of 5"). W14 Race to 50 (a bounty), W14b Secret Roles (roles and the top
  twist, which the engine refuses beside a race), W17 Guillotine and W18 The Market behind `--pairwise` (game-types-world.js
  settleAuction shared with W5). The cut in words ("At risk · 1 point from safe", "Already cut") and a knocked-out seat out on every view
  (game-view.ts TableRow.outAt: the Games sheet counted the cut as still in). The race's own distance first. A market's worth in dollars
  with no points race, "+1 Ep 5" or bench beside it. The made call on the watch along's chip row while the finale plays (live-games.ts
  `call`). decisions.md "Lane 3, part 3"; l3-shape.md "A part 3". tsc, eslint on the touched files, the unit files (the local
  database's round trip fails, as before), check-h2h.js, the walker's g and h, check-moves-run.js and check-reveal-wait.js (pace,
  airing, steps) pass. No long checks: nothing scores differently (the engine untouched; reads and words).
  **Session 30, 2026-12-20: lane 3, part 2** (84a210ae to the hand-off; BACKLOG 579 says what's left). W5 Best Ball Bash in
  game-types-world.js (an auction of $100 the engine settles, pick 3, the best 2 count, waivers one team each run every week; on by
  default, `bestBall: false` for check-moves-run's three moves) and the world's `moves` command (alex's claims and "Who wins?" through
  the app's routes; the end and archived states carry alex's and riley's calls). The board's auction form ("The auction", "Jordan
  bought best · 10 points for $45", prices, "for $45" at each column's foot, Best buy). Fixed for every best ball: its cast's points
  were Outlast's still-in points (game-view.ts castOf) and its reveal told Outlast's story (episode-view.ts); no "Left on the bench";
  kind "Auction · points", tag "Best 2 count" (PageFacts best, auction). The waivers page's points the game's own in a moments game.
  The made call on the finale card ("Your winner: Linnea · still in"). TwoWay's chosen side the lift (all five switches). "2.9 an
  episode" for "2.9 pts/ep". No race swatch on Standings (the sports lane's settled fix: a lit row's face ringed). The strip's long
  titles wrap. decisions.md "Lane 3, part 2"; l3-shape.md "A part 2". tsc, eslint on the touched files, the unit files (137 of 138:
  the local database's round trip, as before), check-h2h.js, the walker's g and h, check-moves-run.js and check-reveal-wait.js (pace,
  airing, steps) pass. No long checks: nothing scores differently (the engine untouched; read-only views and words).
  **Next: Faces (BACKLOG 600, the user's pick: Open Peeps), which hands on to L4, pools and survival** (docs/PLAN-game-types.md
  "L4"; the session loop's hand-off carries the faces seed, the main session's change of 2026-12-20).
  **Before that (done): the named-styles step** (2026-12-20, a1918f05 to the hand-off; docs/PLAN-design-system.md steps 1 and 3 for
  text; docs/design-round/named-styles-inventory.md; decisions.md "Named styles"). Every text role is one `@utility type-*` in
  globals.css carrying its whole look, its face through `--font-display` / `--font-body`; the shared components set titles,
  subtitles, card titles, rows and buttons with them; 3,694 hand-typed sizes renamed to their steps (src/new 5,297 → 1,558), a
  folder a commit; `npm run lint` fails on a new hand-typed size (the ratchet, scripts/design-system/style-baseline.json; after
  taking sizes out, `npm run lint:styles-prune`). DESIGN.md Typography, "Named styles", says which line changes what. The pixel
  check (scripts/dev-test/pixel-diff.js, each side from a fresh world) found one real change, Btn with text-sm, fixed. The scale's
  twelve decisions wait on the user: BACKLOG 601, the specimen https://claude.ai/artifact/Kumqh9wTSP2VmAkBUNtk4y. tsc clean;
  the unit tests 3,243 of 3,260 (the 17 that fail fail the same on 28913439: matchup sequences, the no-league-type rule, the local
  database's round trip); lint clean but lineup-sheet.tsx's older purity error (BACKLOG 601); no long checks (nothing scores
  differently).
  **Before that (done): L3, part 5, lane 3's last.**
  **Before that (done): L3, part 4.**
  **Before that (done): L3, part 3.**
  **Before that (done): L3, part 2.**
  **Before that (done): L3, part 1.**
  **Before that (done): L2, part 3** (BACKLOG 577 (d) to (k)).
  **Before that (done): L2, lineups and head to head** (docs/PLAN-game-types.md's seed, plus the user's player-scoring module and the
  waiver pages' three questions: the session loop's hand-off carries the whole prompt).
  **The order from here:** the plan's lanes L1 to L6 (they take piece 6's rest, 5a and 5b's person sheet); then 5c-5e; then the small
  homogeneity pass on Start a game; the sports season lineup is lane 6's.
  Noticed and left alone: the unit suite's game-spec round trip fails on a league in this lane's local database with settings fields
  the spec doesn't list (there at HEAD too); the dev scripts' `require` lint errors (outside the app's lint).

- **Tonight's first view and the own-pace Reveal** (the user's choices from the Tonight critique, 2026-12-18; lane `tonight`, branch
  `tonight`, **released 2026-12-19 2:18 AM ET (99b526dc)** on the user's word; the story: https://claude.ai/artifact/6r13YqnbPwXcD4z9kchkbD). Until your games and
  the episodes are in, Tonight offers nothing (a wordless bar holds the buttons' place: show/wait-bar.tsx); every Reveal asks
  (show/reveal-ask.tsx); the own-pace Reveal is one write (`POST /catchup { leagueIds, episode }`); the timeline's dots mean "out, not
  watched" in every mode. Spec and the app's other dashed uses: docs/design-round/tonight-first-view-spec.md. DESIGN-PROCESS.md gained
  the slow filmstrip (`check-flashes.js --slow --frames --world=pace|night`) and the cold read. The main session's code review, fixed
  2026-12-18 (bc70be47 to the BACKLOG 524 commit): each game checked alone before the one write, a linked game never moved past its own
  hole, refusals named, one write per tap, every Reveal asks (524 closed), the timeline's chips clear at 30 episodes, the other tabs'
  Try again. The second review, fixed 2026-12-18 (8b5d6e2c to 9b53ccd3): the checks before the one write read the write's own mark
  (late-join.ts lateMark) and ask where to start first; a linked game's reveal never jumps a hole and keeps a shared seat's lowest
  mark; the game page's ask counts exactly the games its reveal carries (late-join.ts carriedTo, the games read's pace.along); the
  ruler's tap doors stand over its chips (its finding 6, the day word overnight, wasn't real: useNow ticks by the minute). Checks:
  check-reveal-linked.js, check-reveal-asks.js, check-tonight-ruler.js, tests/tonight-first-view.test.js. **The user's review, built**
  (2026-12-18 evening, the same story updated, waiting on their review again): the show loads behind Tune in and Tonight appears once,
  whole (its sections mount hidden under Loaded's `hold`, so their reads run beside your games'; the buttons, strip and couch faces wait
  for tune-in.tsx `useWhole`); the bumper holds 1.5 to 8 s and a tap from 1.5 s folds it; the wait says "Loading what’s next…" (true
  for a watcher); the card's chip keeps its place beside yours (ruler-chips.ts keptRoom: 529 closed, 522 closed); the other dashes
  stay. Spec: docs/design-round/tonight-tune-in-load-spec.md; `check-flashes.js --world=watcher`. **The third review, fixed**
  (2026-12-18 night, b4a5f396 to 14692329): **a production bug found on the way, live since step 2b (06:14 ET)**: every write route
  shared its request's kept reads (request-once.ts), so the airing reveal read your mark before its write and again from the kept
  answer after, and answered 400 "Nothing to reveal for that episode yet" with every mark moved; api-route.ts now keeps reads for
  reads only (b4a5f396, one file; check-write-reads-fresh.js; it also closed BACKLOG 520). It wants a cherry-pick and a release on the
  user's word. Then: every way into a reveal asks first (reveal.tsx useRevealAsk; a bare link asks over Tonight; an answered link says
  `watched=1`); a catch-up write reads where the seat is first, as its write and its view (a game there already is asked nothing; where
  you are on the show catches up to a game that has the episode; a shared seat behind says why); one game's read leaves `pace.along`
  out; Tonight is whole per visit (show-space.tsx's TonightShown), never by the bumper's word; Whole's stray badge read gone. Checks:
  check-reveal-asks.js (every way in), check-reveal-linked.js (the third review's cases), check-tonight-reads.js, check-flashes.js's
  two-waves rule and games-tonight / again-tonight journeys. **BACKLOG 532, fixed** (2026-12-18 night, 8c9691da, the user's "fix 532"; the story's section F, same link, waiting on their review): your mark and the timeline hold their places from the first frame (the mark's second line and the couch's room held, laid out from Home's read), check-flashes.js fails any move of them. **BACKLOG 537, built** (the user's "lock picks on not yet"): from the started gate's Yes with results in, the ask's Not yet reads "Not yet, lock in my moves" and locks them, never revealing (check-reveal-asks.js). **The branch review, fixed** (2026-12-18 night, before the release, 5f47288c to 2b1a21ef): a link's Yes answers that link on that show until its reveal closes (another show's link, or the same one after a watcher's Undo, played unasked); a catch-up write refuses "Waiting for the other person on your team" only when someone on your seat is behind (a late joiner held back on the show by an own-pace game got it after the write); a catch-up error re-reads Tonight and the Games tab; the own-pace Reveal's note names each game with its reason (reveal-failed.ts); a face's column on the timeline is its person's, so a moved mark slides it. Not real: the hidden row's ask passing `play` for a watcher (a watcher has no hidden rows, waivers or moves; `show.plays` there would send a player down the watcher's path before the space read lands). Checks: check-reveal-asks.js, check-reveal-linked.js, check-tonight-ruler.js, tests/tonight-first-view.test.js. **The final review, fixed** (2026-12-18 night, ce71fe51 to c414f31f): the timeline's faces stand on the tick tops when the next airing's day shows (they stood 12 px down, over the chips); the waivers moment's Yes on a game's own page plays the reveal on Tonight (it only put ?page=reveal on the game page); the own-pace Reveal's one write puts a game it can't read in `failed` to try again and reveals the rest, never carrying into it (a 404 for the whole write); the Tune in bumper folds once a read has failed, onto Try again (it held to the 8 s cap). Not real: a watcher reaching a hidden row's Reveal (check-reveal-asks.js --only=watcher proves none appears, from the tab's first frame, while a player as far behind gets two). Re-running the filmstrips found two older flashes on Tonight, also fixed: the GIF strip's loading tile ("Your GIF", then gone) is a wordless block, and the start card's kicker takes its air time from the episodes read ("Out now", then its day, coming from another tab). Checks (on 3426ab62): check-tonight-ruler.js (both worlds), check-reveal-asks.js, check-reveal-linked.js, check-tune-in.js, check-flashes.js --slow on pace, night and watcher (every Tonight journey passes; the rest are BACKLOG 526 and 531), tests/tonight-first-view.test.js, tsc, eslint, npm test (486 only). Left: BACKLOG 521, 523, 525 to 528, 530, 531, 533 to 536, 538 to 541; the words round. **The review of the final fixes, fixed** (2026-12-19, 766f5312 and 9ec31f63): what a catch-up's reveal carries moved from `pace.along` to `catchUp.along`, filled for every catch-up (a late joiner's at live pace too; [] for a game linked to none) and through cards too (season-games.ts alongViaCards: with CARDS_GAMES=on the Games tab read each own-pace game with `only` and never said it, so the game page's ask named its game alone and the shadow logged `path=games[i].pace.along`); the game page and the catch-up sheet share one line (reveal-ask.tsx playsNextLine), which reads a missing along as unknown ("…and maybe in your other games on Episode 4"), never as none; the public pool's ask says "then all your games on {show}" (its Yes is the show's reveal). Checks (on 9ec31f63): check-reveal-linked.js (new live-pace and cards cases: 4 FAIL before, PASS after), check-reveal-asks.js every part (new: the unknown line and the sheet's count, FAIL before), check-new-solo.js, check-flashes.js --slow on new, pace, night and watcher (every Tonight journey passes; the rest are BACKLOG 526 and 531), tests/tonight-first-view.test.js, tsc, eslint, npm test (486 only). **Not merged with master:** this session's mode refuses `git merge`, so origin/master (09fcc0dd, the cards' CPU pass) isn't in `tonight` yet; a trial merge-tree conflicts only in BACKLOG.md and HANDOFF.md, and master adds no migration. **The review of the three asks, fixed** (2026-12-19, 3c103a19 to da9228d4; the last round before the release): Tonight's own-pace Reveal ask names every game its Yes reveals, a linked game at live pace its write carries too (playsNextLine over its games and each one's catchUp.along, hedged where a read can't say), and so does "Have you started Ep N?" (a move not made), on Tonight and the game page (found verifying the rule: it named none); the one write writes each game asked for by its own call, never carrying into another (a game whose state write broke, later in the list, failed the first game's carry: the first said "Couldn't reveal it" though done, the broken one came back revealed; the reviewer's "failed first" order was already safe, its mark moved before the lock, so the fix is the other way round; the rest is BACKLOG 541); a refused own-pace write says why at once, the re-read behind it; the Chat tab's fold Reveal asks first (useRevealAsk); the catch-up sheet's ask speaks a sport's words; the ruler's Where everyone is row is held only while the couch isn't known and kept once it has shown words (it held an empty row on every couch show; the story's section F note corrected, no frame changed). Checks (on da9228d4 unless said): check-reveal-asks.js every part (new cases FAIL before, PASS after; pace, night and watcher re-run on da9228d4), check-reveal-linked.js (the zt trigger case, FAIL before), check-tonight-ruler.js both worlds (FAIL before), check-flashes.js --slow on new, pace, night and watcher on c902df28 (every Tonight journey passes; night's load-chat failed once mid-run while I edited, then passed alone; the rest are BACKLOG 526 and 531), tests/tonight-first-view.test.js, tsc, eslint, npm test (486 only).

- **Cards: the first look after a release** (the cards lane, branch `cards`, 503a08f7, 0b82f931, 64e1b762 and the docs after them; no
  migration; **released 2026-12-19 1:22 AM ET (a3b35449)** on the user's word, after the user's minute-long load at 10:09 PM): a card is made by one making
  at a time across requests (a second tab or the phone asking again waits for the first's making; a write under it is made again), and
  as the server starts it makes the cards a release made stale in the background, between looks (`[cards] warmed after the start` in
  the log; `CARDS_WARM=off` the way back). On a copy at a release-like start, one core: the first view sent twice 8.5 to 10.5 s and 7.7
  to 8.7 s of CPU before, every card made by both requests; with the warm-up done first, 3.4 to 4.5 s and 3.0 to 3.6 s, 4 makings of
  2 cards. Most releases remake every running card (the engine hash covers 408 files: BACKLOG 519). With the five review notes of the
  speed fixes, and the review of it (baef8b91: a `CARDS_FORMAT` bump is warmed too, 65 cards where it made 0; the warm-up leaves out
  every part that reads a live game; the auth handler and the signed-in layout count as requests; four smaller), and the second
  review (5a22da2e: the warm-up remakes a card a look kept with fewer parts or didn't keep; a joiner checks the merged next moment;
  three smaller; the warm-up runs on production alone, by its database not being local; Home 147 and the hub 147 byte for byte; one
  gap left, BACKLOG 520), and the third (the warm-up's settle tells a draft's next drafter outside a request; a Unix-socket database
  counts as local; the warm-up's line counts kept cards apart; BACKLOG 542 and 522 left). PLAN-settle-once, "3, the first look after a
  release". Waits on: the main session's release (no migration, no setting).
- **Get an episode, from the show's own page** (the user, 2026-12-15; pushed 2026-12-15; no migration): results and the
  recap brought in by anyone on the couch, from the reveal, Tonight and Episodes, a big cast in parts; and recaps asked for around
  where people are, not only a season's newest 10. PLAN-diy.md, the section of that name; `scripts/dev-test/check-episode-ask.js`.
- **Free and do-it-yourself** (the user, 2026-12-13: nothing may depend on their own automation or on one couch member):
  [PLAN-diy.md](PLAN-diy.md), which has the 12 decisions, every measurement and **what's built and what's left** for round 1
  (episode results, by anyone on the couch). In short: ChatGPT's answer comes back inside ONE link it builds (who left picked by
  name, the rest in codes, a cross-check between them: `src/lib/game/formats/answer-codes.js`, tested, proven on a phone); the
  results card, sheet and return page exist as real parts on made-up states (dev-only `/welcome/diy-results`; story
  https://claude.ai/artifact/TKUMU7xVC7DBBX44kRduBy); the one line ChatGPT gets no longer names the app (a commit of its own,
  pushed alone 2026-12-14, live). **Check the results** (2026-12-14, PLAN-diy's section of that name) is built on the desk's
  Episode page and pushed 2026-12-14 (with migration 0478, no rehearsal, on the user's word): one tap reads the show's own sources and says what's missed and wrong by person, one button
  corrects it with a Tell players switch and Undo; an AI is the chain's last link, by our bot or by carrying the question to
  ChatGPT yourself (the ask kept on the server, its link landing on `/r`: round 1's steps 1 and 2, migration 0478). The
  user's Episode 12 correction in production is theirs to make through it (checked against `.ui-atlas/sources/ep12-merged.json`). Its story: https://claude.ai/artifact/MsovyKwif3CRRbKe3GEYU4
  (the user's look and four choices pending). Next: the by-hand link tried on a phone against production, then round 1's
  step 3 on. Measuring tool: `scripts/dev-test/diy-phone-test.js` (the PC's bot; count only ChatGPT's answers).
- **Every game idea, end to end in the UI** (the user, 2026-12-08: "see if that can be created in the ui rather than just being
  engine compatible ... Creation, gameplay, mid point, and end game"): [PLAN-e2e-games.md](PLAN-e2e-games.md). **E0 done:**
  `scripts/dev-test/creatable.js` finds a tap path in Start a game for 180 of the engine's 241 playable ideas (156 by taps, 24 with
  a stepper's number); the 61 left are mostly a question's slots the greedy search missed, then 19 details, 8 stages, 2 keepers.
  **E1 done** (190 made by taps; the other 51 each have a tracker `tap` note: 44 UI gaps in BACKLOG 445, 3 Say it only on purpose,
  2 Keepers, 2 the same game; `creatable.js --check`). **E2 built** (`scripts/dev-test/e2e-create.js`, three cases: the couch, solo,
  bots, the user's 2026-12-08 ask) and run on :3013 against reality_fantasy_leagues (zt-e2e- copies of Survivor 50, Traitors 4,
  Challenge 41, DWTS 34): couch 174 / solo 117 (+60 n/a) / bots 174 made as the same game, the rest the taped season's but one
  (BACKLOG 446); results in .ui-atlas/e2e/create/. **The review stage** (docs/UI-REVIEW-RUBRIC.md, `ui-review.js`) judged the 43 kinds
  as made: one bug (a ready-made square skips its couch-size check) and a design list (BACKLOG 447); story
  https://claude.ai/artifact/J4gvZAqsBj4KuRrAMHVVcm. **Then fixed** (49190921, 644c3c1b: the couch-size check, Just me, lock dates,
  games by their own names, the strip's draft, spans compared) **and round e2r designed and built** (5a25cd4f: a game before its
  first result, a game the couch is too small for; docs/design-round/e2r-*.md; story https://claude.ai/artifact/Hu6kgpGF6kx2SZyCE781YQ),
  with real art on test seasons (test-art.js). The user approved e2r; people by first name (display name, at most 15: 27cc4571, 4b718072;
  migration 0474 renames the couch's seats on the next deploy). **E2 confirmed:** couch 173, bots 173, solo 87 (+88 n/a) of 193, every
  failure left the taped season's (PLAN-e2e-games.md). **E3's first game run, fixed and confirmed:** the Fantasy league through Survivor 50, six ways (the couch, solo, bots ×
  own pace, strict), the playing seat's moves in the browser, four marks (`scripts/dev-test/e2e-play.js`; confirmed results
  .ui-atlas/e2e/play-confirmed/results.md; review .ui-atlas/review/e3/review.md; story https://claude.ai/artifact/RhPiFPa5ymZvKPDcU98A2V).
  BACKLOG 448 fixed (own pace's lock words; the open move ahead for a seat behind, with a door: the user's pick; the draft's Back; the
  Draft room's address) and every check passes in all six seasons replayed. Then, the user's idea: a seat behind sets the open lineup **without
  spoilers, with backups** (its team as seen; the bench as backups in draft order; the reveal says who came in): built, unit-tested and
  confirmed in both strict seasons (PLAN-e2e-games.md E3). **BACKLOG 449's design round (e3r) built and approved ("Looks good"):**
  every surface reads the seat's own next move; the end said in numbers (how they won; solo's best-lineup yardstick); one yellow a
  screen; all six seasons replayed, every mark passes (docs/design-round/e3r-check.md; story
  https://claude.ai/artifact/SnKgAiKdhmnRKMeddNNgRr; left: BACKLOG 451). **Strict's recap built** (451's first call: "Seen it?" above
  Tonight's Start card once results are in, the same reveal; 9aac8c14). **The Survival pool with lives run six ways** (e2e-play.js
  `--base=lives`: the pick in the browser, lives, who's out, last-one-standing order, the reveal), ten objective bugs fixed in two batches
  (a buyback read as out; airtime words at own pace; an out seat offered a pick; a strict late pick dropped silently; ...) and every check
  confirmed but a seat behind in a strict pool. The user took both of BACKLOG 453's calls and they're built and confirmed six ways (a behind seat
  picks without spoilers, with backups; own pace says "Fan leads · still to play" until everyone standing has played); story
  https://claude.ai/artifact/6gELgcos9HV7ab2fPefGk7. **Midseason moves you can't miss (round e3m, 2026-12-10, branch e3-midseason,
  not pushed; approved by the user, "Looks good"):** diagnosed on production read only (Weekly Start/Bench: auto-fill off, free agency off,
  only when short; Joanna let four waiver weeks pass, a seat behind was told nothing, a missed week never said); designed
  (docs/design-round/e3m-spec.md, -first-view, -shape, -check) and built: the week's time and an add/drop window said to every seat,
  revealed or not, what's owed from the seat's own mark, a missed week or window said once seen, only-when-short as spots, a full team
  told a window is open (the user's follow-up), and "swap" renamed **add/drop** everywhere (the user). E3's new case `e2e-play.js
  --waivers=noclaim` (the couch's real settings set in Backstage; the Forgetter and the Fan never claim): 182/182 own, 197/197 strict;
  the Fantasy league replayed six ways, every mark passes (one standings tab tap lost under load); story
  https://claude.ai/artifact/BUc43aJBXPwC6BtYdJKqfN. Left: BACKLOG 457. **The Survival pool's design round (round e3p, 2026-12-10,
  same branch, waiting on the user's review):** BACKLOG 456's two tools (the words-agree check, `keep --as`), then the three skills
  (docs/design-round/e3p-spec.md, -first-view, -shape, -check) and built: the end in the pool's terms, being out, lives/points/buyback as
  one tally control (BACKLOG 455) with the ledger rule, one lock form, solo's yardstick, the computer player, own-pace reminders. The
  driver now shoots every surface a game touches (Games tab, every seat's reveal, the watch along, Start a game, pushes as words).
  Own-pace couch replay: 40/36/35/38 at the marks, 20/20 at the end, 0 overlaps, 0 leaking pushes; story
  https://claude.ai/artifact/K6h3LcxudNVAyCz7HZRPCT. Left: BACKLOG 458. BACKLOG 459 (faster runs) merged in from
  `e3-fast` (2026-12-11). **Next:** the betting pool (14, done), a sports tape and the NFL lineup (25, round e3n: its story waits on the user), the
  rest, every other idea by writes, E4.
  **Survivor 51's finale eve (2026-12-11):** a fresh production backup (`backups/prod-2026-12-11-finale`) restored as
  `restore_finale` with the couch's games as a shadow couch; every finishing order run (`scripts/dev-test/finale-scenarios.js`) and
  each seat's eve and finale night shot (`finale-looks.js`). BACKLOG 464's finale reveal fixes pushed to production (0223994d, off
  master); the e3 branch takes them in its next merge. Next game: **Outlast** (the user moved it ahead of the betting pool), as a
  **playthrough design round** (the process's name, E3-PLAYTHROUGH-GUIDE.md).
  **Outlast's playthrough design round (round e3o, 2026-12-11, lane `rfl-outlast`, branch `e3-outlast` off a54a4514, pushed to master
  2026-12-11 (8841ccd3, the user's OK); the design approved by the user 2026-12-11: story https://claude.ai/artifact/892Gc5YBhtDMPGuT2uKY3r; BACKLOG 465):** `e2e-play.js --base=outlast`
  and `--waivers=merge` (the couch's S51 setup), six ways and the merge at both paces, every mark passing; the finale call, the race's
  end and the merge's refill designed and built; the user's three calls built on their recs (BACKLOG 465). Next: the
  betting pool (14), as a playthrough design round. **Confirm with a look from a checkpoint, never a replay** (the guide's first section; the driver refuses a
  needless `run --again`).
  **The betting pool's playthrough design round (round e3b, 2026-12-11, lane `rfl-bank` on port 3120 / e2e-serve 3121, branch `e3-bank` off e3-outlast; not pushed; **the rules as of 2026-12-12: open by default** (a bank of 500 plus 100 use-or-lose bonus bets an episode, no limits unless the maker sets them, a right stake wins 2× / 1× / 3×, split bets "Cirie or Angelina" at 1½× a share: the wallet in `src/lib/game/wallet/`; six ways, every mark passing); **the own-pace reveal** (the move before Reveal, "Have you started Ep 6?"); stories https://claude.ai/artifact/5opvdaRQZx92gW6CEwbxv5 and https://claude.ai/artifact/C67BowTxjDt8c5vAfehpE6; pushed to master 2026-12-12 (6cc680cc, the user's OK); BACKLOG 466's open list next in the same lane):** `e2e-play.js --base=bank` six ways; one bank everywhere, the empty bank and never-bet said, nights and the end in the bank's terms, the false place arrows fixed for every game of questions, and the season graph in points wherever points decide (the user, 2026-12-11). Next (the user, 2026-12-12): **the sports tape and the NFL lineup**, below ("The sports tape and the NFL lineup: the next session"). BACKLOG numbers: the main checkout's uncommitted 465 (Score it, typed) and 466 (the Reddit badge) clash with master's 465 (Outlast) and 466 (the betting pool): renumber them 467 and 468 when they're committed.
  **The sports tape and the NFL lineup (round e3n, 2026-12-12, lane `rfl-sports-tape` on port 3130 / e2e-serve 3131 with the tape on
  3139, branch `e3-sports` off master; pushed to master 2026-12-12 on the user's OK, migration 0476 with it; story https://claude.ai/artifact/2hqaXTixtaV1N8DP3B5noq; the user's six answers built: BACKLOG 469; what to know before touching a sports league: docs/SPORTS-NOTES.md).** The 2025 NFL
  season taped whole once from ESPN (`~/rfl-tapes/sports/`, `sports-tape.js`; `check-sports-tape.js` checks it, all 285 games' scoring
  included); `e2e-play.js --base=nfl` six ways (couch, solo with 5 computer players, and bots; own and live), every mark
  passing, every week's points against the oracle. Designed and built: the weekly lineup as nine slot rows with one-tap swaps, a sport's
  words (one lock sentence, Week and kickoff), one slot order everywhere, the hero by state through the championship and the season's
  end, a sport's own-pace reveal (BACKLOG 466's carried item), a seat behind's sheet, athletes by last name and jersey number (the user,
  2026-12-12; migration 0476). Found by the tape and fixed: four ways ESPN tells a score (football.ts), a remade season's stale id
  (score.ts), a slug race (matchup.ts). The user's answers (BACKLOG 469 "The answers"): own pace's honour window limited by each sport's
  hours (football 48, the daily sports 24), Yahoo's points-allowed rule kept, a season game made and drafted in the preseason (a
  slate's people from its league's teams before its games are linked), Start a game for a couch of one with computer players, Week 1
  filled from the draft, Week 17 kept. **Next:** one matchup made your way (below), then rows 26 and 29 (NFL pick'em, one week
  league-wide), 30 (a fan's team) and 27 with 31 (a daily MLB or NBA game, a series) on the same tape machinery (record a season with
  `espn-snapshot.js record --season=<year> --league=<league>`, then `--summaries`). docs/E3-PLAYTHROUGH-GUIDE.md "Sports: the tape
  and the NFL lineup".
  **One matchup, made your way: round e3x played, reviewed, designed and built (2026-12-12/13, lane `rfl-sports-tape`, branch
  `e3-matchup`, not pushed; BACKLOG 471; story https://claude.ai/artifact/8z3ge1g7n3rW25q5QzF7Cr, waiting on the user's review).**
  `e2e-play.js --base=matchup` six ways (the gate passes but for the live seat's own-pace final naming no winner); Start a game's Draft
  from, What scores and Positions (flexes too); a stats draft held to the positions that score; one game said as one game; How it plays'
  points readable. Next after the user's review: their answers, then rows 26 and 29 as below. The brief this round started from:
  **One matchup, made your way: the next session (chosen by the user 2026-12-12; PLAN-e2e-games.md row 28, order step 4b).** The
  user: "we might want to start a one matchup game where we lockdown the player pool to just two teams. Or even just one team so two
  patriots fans can essentially have a wr+rb draft for most touchdowns, or most yards. We want this kind of customization possible
  and intuitive to create"; and before it, "a game where you can set the positions (qb, wr, wr, def. Or qb, def.)". **Where:** the
  lane `rfl-sports-tape` (its own DB `rfl_sports_tape`, the tape on 3139, e2e-serve on 3131): `git fetch` and `git checkout -B e3-matchup
  origin/master` there (its branch `e3-sports` was pushed as master, this note included); never the main checkout's server or database. **Model and
  effort:** Opus 5.5 at **high**; **extra high** for any part that changes an engine rule (below: positions one of each).
  **What exists (checked 2026-12-12):** a game on one game is built. The league's Games tab's next-game row: Pick'em, Squares,
  Game-night draft (3 players each from the two teams, every one of them scores: `count: { all: true }`), More on it (a player's
  line, a pool, the total, your own). Make a game's pool (More on it › a pool, gallery-bold/matchup.tsx) already says What counts
  (Touchdown among them), Players each and How you pick (In turns: a draft), so a two-team most-touchdowns draft can be made
  today; its list has no yards. A game's sheet's "Or a bigger game" (the series, the team's season, this week); a team's page (Every
  Patriots game, Call the season). A game picking players on a team's season picks from that team's only, one game of it from its two
  teams (sports/scope.ts). The engine takes a pool by team or position (`pool.where.teams`, `pool.where.positions`) and points per
  stat (`score.points`; 0 leaves a stat out). **What's missing (the round's subject):** Start a game's "Who's in the pool" offers one
  of "A team's players" or "A position", never both, and writes an empty list with no way to choose the team; nothing makes "one
  team" of a matchup's two; yards isn't a pool's stat; the season lineup's positions are the sport's nine, fixed ("How many of them"
  changes only the count); its scoring is Standard, Half PPR or PPR with a stepper per stat, so "most touchdowns" there means zeroing
  every other stat by hand; and "what scores" lives in two places (Make a game's pool, the draft's points). **Positions:** "WR and RB
  only" is a pool filter the engine has; "one WR and one RB" each is not: slots (`count.slots`) go only with a lineup (`start`) or
  best ball (`best`) (game-spec/schema.js), never with a draft where everyone counts, so that is an engine change (extra high).
  **The step, in the guide's order** (docs/E3-PLAYTHROUGH-GUIDE.md, "A playthrough design round": play it through first, then the
  review, then the design): (1) a new E3 base for one game, the Game-night draft as it is today, on the 2025 tape's **Bills at
  Patriots (event 401772795, Week 15, Bills 35-31, at New England, so the Patriots fans' game is home; its summary's plays
  recorded)**, played
  couch, solo and bots, own and live; one game has no weekly marks, so define its own (made, drafted, kickoff, in play, final) and
  own pace on one game uses the behind-live clock (`moveMoment`, `at`); `tests/fixtures/espn/nfl-401873105.json` is a 2026 game
  recorded for the live poller's tests, not on the tape; (2) make each of the user's games by hand at 390 (two teams, most
  touchdowns; two Patriots fans' WR + RB for most touchdowns, then most yards; QB, WR, WR, DEF; QB and DEF) and write down where it
  can't be said or isn't obvious; look at how the daily and pick'em apps offer it (memory dont-reinvent-the-wheel); (3) the review;
  (4) the design round (Intent, then Perception-First, then Impeccable; one check, one batch): who you pick from (the league, the two
  teams, one team), which positions, what scores (fantasy points or one stat, one place to say it), each with the likely answer
  preset and your own option, as general controls every draft or pick game gets where they fit, a show's included; (5) build them,
  confirm with looks, the base's final gate; (6) a story at 390, then pause for the user. **Read first:** docs/SPORTS-NOTES.md
  (what the code does underneath and what bit the last round), docs/E3-PLAYTHROUGH-GUIDE.md ("A playthrough design round",
  "Sports"), PLAN-e2e-games.md rows 25 to 31, PLAN-make-a-game.md (a game on one game), BACKLOG 469, and the memories
  sports-game-customization, control-up-front, create-a-game-own-options, general-controls-not-one-offs, sports-game-scope,
  sports-not-shows-to-users, organize-by-the-game, player-picker-everywhere, athlete-last-name-number, dont-reinvent-the-wheel.
  **Rules:** zt rows only, no paid AI keys, ESPN never (the tape), no pushes without the user's OK (any day, once it's checked: the user, 2026-12-22).
  **Faster runs (BACKLOG 459, branch `e3-fast`, merged 2026-12-11; round e3f waits on the user's review, story
  https://claude.ai/artifact/YCeHpitbzKEVFKfQPdCesR):** read [E3-PLAYTHROUGH-GUIDE.md](E3-PLAYTHROUGH-GUIDE.md) before using the E3 tools.

- **Creating a game, designed and decided** (2026-12-07, design rounds 24 to 24d, a human walkthrough design session; the user's
  "take your recs"): [PLAN-create-a-game.md](PLAN-create-a-game.md) has every decision with its mock frame and the build in steps B0 to
  B6. Story https://claude.ai/artifact/7Hu6um6AuEuniy4JC1WMS1. A fresh icon set is parked (BACKLOG 429).
  **B0 (the engine and the catalog) built** on branch create-a-game-design (ea455e79 to 8a86c44c, not pushed; migrations 0472
  `couch_words` and 0473 `season_moment_suggestions`, additive, applied locally only): a question's slots, votes against the next
  one voted out, your own question in a season game settled by the couch's word, the live own over/under, Make it…'s four, limits
  by couch and cast, moment points at start, sports stat scoring and locks, computer players' controls, your own moments at Start
  (onto the couch's Make it ours copy), suggested moments rated at Setup. The user's new rules are the plan's decisions 24 to 28 (26:
  one rule for the couch's word, the couch's own moments'). Left: BACKLOG 430 to 434.
  **B1 (the sheet) built** the same day, not pushed: say it first with the season's examples, chips, squares drawn as their game with
  Your own last, Every kind of game as tiles (story https://claude.ai/artifact/NhxDHEufoDN16Cd5qt4Nem; the user's two calls settled: decisions 29, ready-made under Saved,
  and 30, the ▾ kept on a square's values).
  **B2 (the setup) built** the same day, not pushed: the parts in order, a question as a sentence with slots and the last five you've
  seen against its line, Add a question, Your own question (the Your own square on every door), who settles it before Start, More
  rules folded, your own moments in Scoring (OWN_MOMENTS on). Story https://claude.ai/artifact/NBAAdU6nBvCgmtSF2bmo6h.
  The user's three calls on B2 settled (decisions 31 to 33).
  **B3 (the pictures and the limits) built** the same day, not pushed: one picture at the head of each part drawn from its values (the
  team as faces with the bench behind a rule, hearts, a race's track, knockouts down the season, masks, a bracket, the bank's big number,
  and the rest of the pictures doc's table), steppers that stop at what this couch and cast allow with why, the draft's way fitting the
  team with Undo, How you win as tiles, every part's level as the mock's toggle rows ending in Start with its summary. Story
  https://claude.ai/artifact/DcdXGpG87Di2asHti17rBs.
  Its two choices settled (decisions 34, built: limits follow the episodes left too; 35: Ways to bet keep the bank, the engine work
  logged as BACKLOG 439).
  **B4 (the watch along) built** the same day, not pushed: Make a game in the watch along on the
  sheet's grammar (Ask the couch something with this episode's examples, chips For now · Over/under · Call it · Head to head, squares
  drawn as their answer with Your own the last square of every chip, Your own number in Over/under), its setup on the shared parts,
  your own over/under with its line and unit, who settles it beside Start, Undo bringing the setup back. Story
  https://claude.ai/artifact/7VWmKJREQSqsUoYXedNqFS. Its five choices settled (the user took all recs: decisions 36 to 40; 36, a call you
  just made shown as its card for 8 s, built).
  **B5 (sports) built** the same day, not pushed: one Start a game on a matchup (a game's sheet and the league's Games tab open the same
  sheet once, on This game with the matchup's row), This game's squares and setups on the shared parts with Make a game's data (a
  player's line beside his last five by opponent, the total, pick'em, a pool), a sport's own scoring (points for each stat with presets,
  the stat columns, when lineups lock) and a week's pick'em. Story https://claude.ai/artifact/CNhhiJ1JHpiUzLtpBhE7A4. Its five choices settled (the
  user took all recs: decisions 41 to 45; 42, the matchup team's season first, built; 45's engine work is BACKLOG 443). Left: BACKLOG 435, 441's and 442's open lists.
  **B5b (How it plays without opening a game) designed** 2026-12-08, a design round, nothing in src/: a popup with a glance (four beats
  drawn from the spec's parts) and the engine's rules by when, words for every game from `scripts/dev-test/explain-words.js`. Story
  https://claude.ai/artifact/DMkKooqcspY6dQyPu9K9jc; spec design-round/create-a-game-b5b-spec.md. **Built** the same day on the
  user's "take recs and build" (decisions 46 to 49): the engine's rules tagged by when (`ruleAt`), start-gallery/explain.js,
  gallery-bold/how-it-plays.tsx, the mark and a held press on squares, Every kind of game's tiles explaining (story
  https://claude.ai/artifact/NQSxKnTpznVmAxtyMHemX7). **Next: B6, the checks.**
  Left: BACKLOG 444.
- **The spoiler shield** (BACKLOG 427; 2026-12-07, a human walkthrough design session, the user's "yes start building it"): **live**
  since 2026-12-07 14:02 (2877eaf0, the user's "push it to prod"; rehearsed on a production copy: 9 of 9 accounts held, 6 sport
  follows caught up, none left behind; rollback snapshot pre-shield-2026-12-07, 7 days; logs since: no 5xx). Sports scores held by default for everyone (a weekly league's current week, a daily league's
  latest day: src/lib/sports/hold.ts), one game shown by a short hold on its cover or all by Show all, each kept with the account
  (sports_shown; GET /api/sports/held moves marks by age), Watch along on a held card, Standings held while a game in the window is.
  Migration 0470 flips everyone to held and first catches up the marks of everyone who saw sports live (so no past result hides).
  Walk round 23b: 18 of 18 as expected. Live look: the NFL page holds Week 13 (13 held), the hub's strip holds yesterday's game.

- **Any game from anyone's words** (2026-12-05, the user's go; [PLAN-describe-anything.md](PLAN-describe-anything.md)): cheapest
  and accurate, our model first, GPT as the backup, "Did you want this, or that?" for people who don't know the app's games. On
  production since 2026-12-06 (824e8064; a sport's page on the small request since de6f9e66, 98% found on all 140):
  - **Local models only, no ChatGPT (the user's idea, measured 2026-12-06, the plan's Ideas 2):** not yet. Asked realistically,
    a clarifying question or two takes our readers from 47% to 55% right, against ChatGPT's 96% found. A better reader comes
    first; `scripts/dev-test/describe-questions.js` measures any new one.
  - **D1** the blind bank and its scorer. **D2/D3** measured on ChatGPT through the PC's bot (the user's pick) on all 224
    descriptions (the plan's tables). The small ask (writer-spike/gpt-order.js) finds the game meant 211 times against 150, and
    is sure and wrong 5 times (2%) against 46 (21%). The next version's first job: a game not built yet answered "not yet",
    never sure (3 of its 5).
  - **D4, the answer's design, three rounds the same day,** approved and live (824e8064): story
    https://claude.ai/artifact/QgbaDsNWbJujkDrjgknN6A (version 4), papers docs/design-round/describe-choice-*.md, check
    `scripts/dev-test/check-describe-choice.js --art` (BASE=:3013, a second dev server). The answer leads into the picked game's own
    setup screen (bold-sheet's describe level: DescribeBody, then gameScreen's BaseBody and Start bar); the user's two global rules
    (DESIGN.md No White Blocks, Connected Group; Start a game's chosen states changed); the AI's questions from a bank
    (open-questions.ts: 62, each in a family; check-open-questions.js; Decided 7).
  - **D4b, the question families, one design round each.** Round 1, your team, is built and checked (6c55d32b), and the user
    approved it ("Looks great", 2026-12-05): https://claude.ai/artifact/YYfjpe6pQ7wmuiPs1A4jxQ.
    - The papers: docs/design-round/team-control-*.md. The control: `src/new/couch/gallery-bold/team-control.tsx`.
    - The check: `scripts/dev-test/check-team-control.js --art` (BASE=:3013; `--before` shoots an earlier build for a story).
    - Make it shared stays at the count (approved as built).
    - Left: BACKLOG 409 to 412.
  - **Round 2, picking: built and checked 2026-12-06, live (824e8064)**
    (https://claude.ai/artifact/N7z4p5sjHQEMBmwAD9LFnm).
    - How everyone gets their castaways, as one control (draft-control.tsx), with its catalog fixes.
    - The user picked the mix (2026-12-06): the team and the draft fold on Describe, small questions stay open (open-fold.tsx).
    - **D3 live, built and checked 2026-12-06, pushed the same day (824e8064).** It's the small request behind
      Describe's route for a show's first ask, with today's request as its fallback (the plan's D3).
      - Its new-moment line (fe8ec5d7) was measured on all 224 overnight: 151 right, 4 sure and wrong.
      - On the held 56 it beat the first version: 38 right against 34, no wrong game against one.
      - It made up a moment 4 times, each one the words asked for.
    - **The night of 2026-12-06, also:**
      - BACKLOG 404 is done: cards in each show's own terms (fe8ec5d7), with the user's calls left as 415 to 420.
      - 412 and 414 are done.
      - **D5, our model: rounds 5 and 6 on branch `writer`** (master merged in, 305cea09).
        - Round 6 trained on the bank's tuning rows in people's own words (bank-pairs.js).
        - `scripts/dev-test/describe-cascade.js` measures it: our model first, its guards, GPT for the rest.
        - Round 6 keeps 9% of the descriptions it wasn't trained on, at no wrong game. That's not enough to go first.
        - The next round needs much more phrasing from people. Which AI writes it is the user's call.
        - The plan's D5 has the tables.
      - **Overnight GPU runs on this PC need two guards:**
        - cap PyTorch's memory (finetune.py's WRITER_GPU_FRACTION): round 5's first try spilled to system memory;
        - a keep-awake that holds the display too: the PC went into Modern Standby from 05:20 to 07:31.
    Pending: the bank's wording.
- **Describe your game survives a phone's sleep, and waits keep the screen on** (2026-12-05, the main session, on local master
  with the two lanes; pushed with them 2026-12-06, 824e8064). The user's typed game failed on production with "Failed to fetch".
  Production's logs and the bot's /health showed why: the VM bot's ChatGPT meets a log-in page (BACKLOG 400, closed the same day: the user signed
  the bot in by hand on the VM, deploy/remote-login.sh; a question takes 75 to 105 s there, 403), so each ask spent 3 minutes failing before Codex answered, and the phone gave up on the long request while the
  server finished both games. Now: each ask carries an id the server keeps it under and Describe fetches the game by it after a
  dropped connection, a page back from the background, or a reloaded tab (ai-jobs.ts, game-words.ts askState); Describe's asks
  go straight to Codex while ChatGPT fails at the door (ask-bot.ts); the wait's words count down honestly (etaWords) and a bot
  failure reads as away, never its own message. The user's rule: any visual loading keeps the screen on (src/new/ui/keep-awake.ts,
  one shared lock: Describe, Ask ChatGPT for me, the results and rules lookups, Make it a game, write-ups, who's playing, Getting it
  ready, a working toast, the watch along). Check: scripts/dev-test/check-describe-wait.js (all pass at 390). Next: 401 when a
  sport's Describe gets a screen.
- **Two lanes, started 2026-12-04 in the evening while the user was away, merged into local master 2026-12-05** (the main
  session's call: the user asked what could run without them, "no intense design session"). Not pushed: the push waits on the
  user's word. No migration on either. compare-totals on the 12-02 backup against origin/master: 15 leagues, no league moves.
  **`calls`** (../rfl-calls, port 3024): more watch-along calls on a show, BACKLOG 335 steps 1 to 4 (over/unders on any counted
  moment, who does a moment at a segment, your own answers, head to head where it means something), trimmed by the main
  session's six review rules and approved by the user with the main session's picks ("approve with your picks", decisions.md
  2026-12-05); story https://claude.ai/artifact/SKDVRLBq4odxf5HDhQJsJJ; docs/PLAN-show-calls.md "More calls". With it 381 and
  386 (the calls' 409s). Next on that lane, after the push: step 5 (BACKLOG 364, For now fitted to what's coming up).
  **`fixes`** (../rfl-fixes, port 3025): 362 (not a spoiler: a held table's timestamp), 248 (someone research never sent home
  stops below the crowned winner; whoever runs a game is asked: before the finale, Wed 2026-12-16), 343 (Home's 80 round trips
  in a row down to 13), 345, 344, 380 (no waivers after a crowned season), 71, 355, 118, 66, 233, 119, 234, 382 and 383 (a
  slate's week under way: story https://claude.ai/artifact/WQ7VJ5GywVj4M9UuABTzH5). Its next hand-off: 385, 388, 389. Golden,
  blind and the season-forward rehearsal passed on its scoring steps (248, 380, 71).

- **The live view for sports and Reddit's thread** (2026-11-29, [PLAN-live-view.md](PLAN-live-view.md), branch `casual-backend`,
  pushed bf544832 2026-11-29, see Live): one live view with two clocks (a show's, a game's), Rounds 2m and 2n as drawn; Reddit's reader shared like the
  live proxy. Reddit's app ID is in .env.local and Vercel's Production (2026-11-29). Before it on the branch, Tonight E is built (PLAN-tonight-e.md)
  and BACKLOG 276 is answered (decisions.md 2026-11-29).
- **Casual first's backend, BACKLOG 275** (2026-11-28, branch `casual-backend` off `casual-r1`, pushed bf544832 2026-11-29):
  Score it's engine gaps as opt-in rulebook refinements (picks, replaced, oneMember, onWhom, who, pickedBy), its answer types
  (`entryShapes`, formats/rulebook-entry.js: who can answer named by tonight's results in the show's words, never "at risk"),
  the sports marker (`momentAtClock`, `momentAtHalf`), and Big Brother's rulebook as a library draft (its review fixes in
  BACKLOG 275). Plan: PLAN-casual-backend.md 2.8. A pick that puts people on the line builds only the moment it names (the
  user's call; no league moved). Left: A15's live calls (179).
- **Community scoring, slices 1 and 2** (casual backend 3.7, PLAN-community-scoring.md; 2026-11-28, on `casual-backend`, pushed
  bf544832 2026-11-29): the rules (src/lib/game/live-results.ts), the tables (migrations 0457 and 0458, live), the read inside
  watch along (only when its poll sends `rv`; null while their version holds; research's results nobody scored placed in it) and
  the writes (`/api/seasons/[id]/watch/[n]/results`) for every Score it entry: a group's win, votes read, who then on whom, a
  team's member, an amount. Checks: tests/live-results.test.js (11), scripts/dev-test/check-community-scoring.js (42),
  check-backup-restore.js, compare-totals (slice 1: no league moved). **3a, the screens' first slice, built and awaiting the
  user's review** (story https://claude.ai/artifact/Cfo6mxsaJvtpo1xQX1Qm36): the watch along rebuilt as the live view (Round
  2b/2g) with tonight's results, Score it (Round 2f) and approach B (Round 2l). 3b, the game cards (the Elevator with bars) on
  draft standings served from your own copy of each league, built too. 3c, each game's own picture on its card (lineup,
  Outlast, pool), built too. 3d, Rounds 2n (reactions) and 2k (the start
  sheet, the countdown, your night), built too. 3e, Tonight's Start card (2k's n-tonight, the early, one-behind and catching-up
  frames) merged with Tonight's header, timeline and Before you watch (version 2, the user's picks; story
  https://claude.ai/artifact/BkBiGRGe87iuZbvigpWpB2), built, awaiting the user's review. Next: Bingo's card
  (needs a Bingo game on a test couch), then the user's review of slice 3 (BACKLOG 278).
- **Casual first, Round 1: a sport is a show** (2026-11-27, branch `casual-r1`, uncommitted docs and dev scripts; nothing in the
  app built): the NFL's page in five situations, Schedule, a team, a game's sheet, MLB's calendar with a series, Start a game's
  lengths, in two approaches (A calm, B motion). Story: https://claude.ai/artifact/BDYDrDs5Y4BG8EgDsfFxj9. Papers:
  docs/design-round/casual-r1-spec.md, -first-view.md, -shape.md, -check.md. Mock: .impeccable/mocks/casual-r1/ (local; data by
  scripts/dev-test/mock-sports-data.js). **Decided:** B (motion), 2026-11-27. **Waits on the user:** the tap starts a game?, four tabs; then the build steps in
  the spec.
- **Casual first, Round 1b: making a game, and picking with stats a tap away** (2026-11-27, branch `casual-r1`, docs and dev
  scripts; nothing in the app built): one Make sheet; a sheet one question at a time with your picks fixed below and a Pick · Stats
  switch that keeps your place; the same parts on MLB and a show. Story: https://claude.ai/artifact/Xdb7B1auY55xYEMqcExhoe. Papers:
  docs/design-round/casual-r1b-spec.md, -first-view.md, -shape.md, -check.md. Mock: .impeccable/mocks/casual-r1b/ (local; stats by
  scripts/dev-test/mock-stats-data.js). **Waits on the user:** one question at a time or a list; picking from the stats table.
- **Casual first, Round 1c: the designs checked against the engine** (2026-11-27): nothing infeasible; three Builds (the couch
  answering a sheet question, an A-or-B question, the rest of a week), the rest Small adds or Free. Story:
  https://claude.ai/artifact/Lzvds3GUAmVQZ2tYA9caoq. Paper: docs/design-round/casual-r1c-feasibility.md. Mock: .impeccable/mocks/casual-r1c/.
- **Casual first, Rounds 2g to 2n: the live view's leftovers** (2026-11-28, branch `casual-r1`, committed docs; mocks and stories
  are local, gitignored): the game cards at any size and named (Survival Pool by tonight's picks; the Weekly Lineup as the
  Elevator with a matchup under it, folding the leaderboard away, head to head; Outlast named; every card solo), then BACKLOG
  271-274 (the ways in and the end; Score it's undrawn pieces as approach B; sports live with syncing as a marker; Reactions,
  Bingo and the Reddit game thread). Every decision: docs/design-round/decisions.md, 2026-11-28. Mock: .impeccable/mocks/casual-r2g/
  (node build.js). Left: BACKLOG 275 (engine), 276 (the user's questions), 277 (Reddit: access tested, spec written).
- **Casual first, Round 2: Start watching and the live view (shows)** (2026-11-27, branch `casual-r1`, uncommitted docs): Tonight's one button,
  a start sheet, the live view led by your draft place, Score it, friends' results covered until tapped, Which is right?, the end.
  Story: https://claude.ai/artifact/MZJgtbUeg1NHdfZueACku9. Papers: docs/design-round/casual-r2-spec.md, -first-view.md, -check.md.
  The ways in (live from 10 minutes early, fell behind live, behind, partway, catching up) added to the story and the spec's
  "The ways in"; backend 3.7 gained "Two clocks". Setting your place (type the seek bar's number like a timer) designed, checked
  and in the story.
  **Round 2b (the user: "getting cluttered")**: the live view down to five things (race strip, one Score it, game cards you
  swipe, no tabs). Story: https://claude.ai/artifact/EGXXSJWNNk36ARbjoUpBgj. Papers: casual-r2b-spec.md, -check.md. Mock:
  .impeccable/mocks/casual-r2b/ (node build.js joins mock.src.js, line.part, worm.part). The chart of the night was rejected;
  **leaderboard options** (Ladder, Elevator, Podium at 1, 3 and 14 players): https://claude.ai/artifact/76dpS5n5z8RTrrnq4wQiUV,
  mock .impeccable/mocks/casual-r2c/. **Picked: the Elevator with bars** (checked, one batch of fixes); next: put it into
  the Round 2b mock in place of the chart (casual-r2b's worm.part), then the Round 2b questions. The leaderboard's moment is
  move, bar, number, landing; other players' moves designed (blend-14other, -3other, -14down).
  **Round 2d, Score it, every shape** (one sheet, either order, a draft bar): https://claude.ai/artifact/TNXWPrVvdCp5SYEgfJRi4t,
  docs/design-round/casual-r2d-spec.md, mock .impeccable/mocks/casual-r2d/. **Replaced by Round 2e, Score it as a tap-through**
  (one question per screen; Tribal as one entry): https://claude.ai/artifact/KYqr2s5fkzzUeEDzYxTeWp, casual-r2e-spec.md, mock
  .impeccable/mocks/casual-r2e/ (tap.js, tap.css). **Round 2f, Score it for every show** (answer types with miniatures; Survivor,
  Big Brother, The Challenge, The Amazing Race, SNL): https://claude.ai/artifact/VCwK3u9oXvnr35jzaFwphC, casual-r2f-spec.md,
  mock .impeccable/mocks/casual-r2f/ (uni.js, uni.css). Waits on: designing Big Brother from the show before its rulebook.
  Mock: .impeccable/mocks/casual-r2/. **Waits on the user:** keep the race strip, which game leads the board, tribe tiles as fills, what Hide does,
  whether catching up holds a live game's seat.
- **The backend for casual first: [PLAN-casual-backend.md](PLAN-casual-backend.md)** (2026-11-27, written, not started): for a backend
  session on branch `casual-backend`. Phases 1 (sports reads) and 2 (shows' sheets and stats from their structure) can start now;
  Phase 3's builds each name the user's decision they need.

- **A castaway opened from a week opens on that week, BACKLOG 251** (2026-11-22, approved, committed on master, not pushed; no
  migration): the castaway sheet leads with the week a door hands it; one name per moment everywhere (moment-names.ts); the
  Started cards' alignment fix. Story: https://claude.ai/artifact/DAwdM1gZTD4PtVQ1twyioq. **Waits on the user:** the push.
- **Admin, the full audit** (2026-11-22, on master as docs): phone first (the user uses admin on a phone more often than not).
  docs/design-round/admin-audit.md and https://claude.ai/artifact/6ijx8Nziw3NVn6fzCbhMoA. Round 0's wide-screen shapes are replaced.
- **Admin, Round 1: the mock-ups** (2026-11-22, uncommitted docs and dev scripts; nothing in the app built): the whole admin redrawn
  at 390 (home in three states, the six sections, a split decided on its episode, the Research bot with Settle again and the
  catch-up, a season, a game, people, couches, reports, rulebooks, site settings, the bars, the push, admin beside Manage this
  game). Story: https://claude.ai/artifact/4EVMt896pESwEbkmccMJMd. Papers: docs/design-round/admin-r1-spec.md, -first-view.md,
  -shape.md, -check.md. Mock: .impeccable/mocks/admin-r1/ (local); frames by scripts/dev-test/story-mock.js and story-settings.js
  `--only="^desk-r[01]-"`. **Waits on the user:** the audit's 18 decisions plus two new ones (A six sections or seven; B how admin
  changes a game's settings), then the build, starting with BACKLOG 250 (the Back loop).
- **Game preview: merged 2026-11-20, live behind the desk's switch, which is still off** (corrected 2026-12-06; this entry
  had said the branch was unmerged). Start a game's "Try it" appears once Settings › People › Game previews opens it. The
  preview service (preview.gameyourshow.com, Vercel project gys-preview) builds with every push. Waits on the user: BACKLOG 155.
- **The local game writer, branch `writer`** (lane rfl-writer): 10 commits, docs and dev scripts only, merges cleanly. It
  records W4: a tuned 0.8B model is fast enough for a free VM, but right only about half the time when sure. It also carries
  C9's shuffled-bank decision in its copy of PLAN-start-a-game-gpt.md. Waits on BACKLOG 156.
- Every other local branch is merged. Four small branches (check-fix, docs-fix, fix-status-plate-dst, merge-engine) hold
  nothing that isn't on master (BACKLOG 186).

## Next

**Done (2026-12-04): the watch along split**, built W1 to W7 in the lane `rfl-watch` and live (see Live). Its leftovers
are BACKLOG 355 to 363: 362 (a sports held read failing on the real NFL's numbers) wants a look first; 360 (66 of 251 rulebook
column names that don't read alone) is the biggest.

0. **Picking by the numbers (merged: `player-stats` is master at 792320dd, live):** [PLAN-player-stats.md](PLAN-player-stats.md).
   Phases 1-3, Make a game's Your pick, the survival pool's plates and a question naming someone are built (its "Built so far";
   story https://claude.ai/artifact/WwoRwwNHZsdfQZmT3vYyJc). The user's three calls are in decisions.md (2026-11-30). Next, on
   a fresh branch from master: BACKLOG 312 (only a show's mid-season draft's numbers). Lineup · Stats, a moment question's track record, Phase 5's matrix and the walks on numbers are done and live.
0b. **The show games redesign (approved for building 2026-12-01; branch `show-games-design`, docs and dev scripts, not pushed):** start at [show-games-build.md](design-round/show-games-build.md) (what was chosen, where to build, the mock's chosen frames, nothing today's page has lost, the slices). Two lanes: A builds it in a worktree made from `show-games-design`; B designs what isn't covered yet in the main checkout ([game-page-coverage.md](design-round/game-page-coverage.md), "For Lane B"). BACKLOG 318-322.
   The designs: [game-page-league.md](design-round/game-page-league.md) (the game page as a fantasy league page, yours first),
   [stats-table.md](design-round/stats-table.md) (the stats table: nameplates, a span, chosen 2026-12-01),
   [game-compare.md](design-round/game-compare.md), [game-glance.md](design-round/game-glance.md), and the audit of what's left to
   design, [game-page-coverage.md](design-round/game-page-coverage.md). Mock `.impeccable/mocks/glance`; world
   `scripts/dev-test/glance-world.js`. The user (2026-12-01): the live season's timing isn't a deadline; never ruin the leagues' data.
   **Lane A, slice 1 built** (2026-12-01, branch `show-games-build` in `../rfl-show-games`, not pushed or merged): the league page for
   every designed kind, the stats table in every show home, the lineup sheet, two small reads; story
   https://claude.ai/artifact/4GJKumR5jUzJaYmSmstqkC. **Slice 2 built** after it (with the season grid's tile repaint the user asked
   for): Tonight's board, the Games tab's cards, every move as a sheet from the strip, story
   https://claude.ai/artifact/Au8tHg9dxm3yDcBUuXNaBj. **Slice 3 built** (with slice 2's two picks: a move's own sheet, "Your season
   games"): watchers on Tonight, the Games tab and the page, and a friend's Nudge, story https://claude.ai/artifact/CZx8o8VmS29cgRS9YsS9pd;
   then Lane B merged in, round 3's pass on slices 1-3, and **slice 4 built** (the draft, waivers, the finale, Final), story
   https://claude.ai/artifact/GvnXCoSEaqHxwVbmmc7rbf; **slice 5 built** (stages, bots, one-episode games, the dials), story
   https://claude.ai/artifact/JTK4bm9x3oMBAa4Uaudonh; **slice 6 built** (pair slots, bounties, a secret role, a parlay, three
   legs, the twist later), story https://claude.ai/artifact/SrYAYPvMLyJK9UDGDWZ7k4. All six built; every app walk runs with
   `walks/run-show-games.js`. Pushed to master 2026-12-01 after the pre-push checks (show-games-build.md, "Slice 6, built"); then what slices 5-6 left, pushed 2026-12-02 (37d1a04c); then Outlast redesigned as a race (docs/design-round/outlast-page.md, story https://claude.ai/artifact/GRypL9es5P6RJskCC92oJA), pushed 2026-12-02 (553de7a1). Next: the user's question, a full pass of every game type's tabs and Tonight's expanded row (proposed, waiting on scope).
   **Lane B round 1 (the draft, waivers, the finale, Final): chosen 2026-12-01** as the build's slice 4,
   [game-page-lifecycle.md](design-round/game-page-lifecycle.md), story https://claude.ai/artifact/R5YYkBHS8FjGKqkkNmrNDt; Lane A needs
   the mock copied again. Co-op with someone behind: decided, BACKLOG 325. **Lane B round 2 (stages, bots, one-episode games, the
   dials): chosen 2026-12-01** as slice 5 (computer players with robot faces), [game-page-dials.md](design-round/game-page-dials.md),
   story https://claude.ai/artifact/Cr8tS34kn4E7TM7syUXz5h. Lane A needs the mock copied again (the whole folder). **Lane B round 3 (pair
   slots, bounties, a secret role, a parlay, three legs, round 2's later moments): chosen 2026-12-01** as slice 6 (everyone told
   plainly whether they hold the secret role; the check's fixes to chosen frames taken), [game-page-dials.md](design-round/game-page-dials.md)
   sections 6 and 7, story https://claude.ai/artifact/24NwGDh4oDsKL8fs2j1qSm. Lane A needs the mock copied again (the whole folder).
1. **Before Ep 10 (Wed 2026-11-25):** nothing left (247 checked: production's VM bot answers with ChatGPT). Nothing merges on
   the Wednesday.
2. **Thu 2026-11-26, after Ep 10:** BACKLOG 110 (watch the night). **Before the finale (Wed 2026-12-16):** walk Survivor 51's
   finale path once on the desk (what's left of 116); 248 (finding 21) is the rest of the finale's work.
3. **The quick sessions** in BACKLOG's "Now": the stale checks, the small engine fixes, the UI polish pass, the
   Designs-needed words batch, and the production check-ups.
4. **C8, the 2-on-1 head to head**, on a fresh branch from master (its seven answers are in decisions.md, 2026-11-19; who plays
   alone first is drawn at random), then the rest of the redo plan's E3.
5. **Make a game and Watch along (2026-11-30):** [PLAN-make-a-game.md](PLAN-make-a-game.md) steps 1 to 5 live (step 5, calls in
   the chat, 2026-11-30); BACKLOG 308, a call outside the chat, built the same day ([the journey](design-round/call-elsewhere-journey.md):
   two questions for the user at its end, a call's push and calls in the couch's points). BACKLOG 306 (Watch along late or after): built, slices 1
   and 2 ([the journey](design-round/watch-along-late-journey.md), story claude.ai artifact 7QStx27qahcg2qR9BEF5TY). A sports
   game's place (the league is the home, the game is the place: [the proposal](design-round/season-page-proposal.md), 54ec3f11)
   and its name in lists (BACKLOG 305: its kind, then what it's on) are live too.
6. **Sports, a lane of its own:** [PLAN-sports-ready.md](PLAN-sports-ready.md): Phases 0 and 1 and Phase 2 (2.1 to 2.8) are live (above); 2.7 and 2.8 too
   (2026-11-21); next is 4.1, then Phase 3. 1.1's part 4, the live screens, is the design round's page 2 and needs a small live
   read (polling the whole games read would be ~100 MB a phone an NFL game). Its words pass (4.0) can go in any free session.
7. The order after that is in [PLANS.md](PLANS.md).

**Waiting on the user:** BACKLOG's "Waiting on you" section, with a recommendation on each. The ones that unblock ready work
are 155 (previews' switch), 156 (writer), 52, 158–159 and 94.

## Production

- **Hosting:** read [HOSTING.md](HOSTING.md) before adding anything that polls, runs on a schedule or stores data, and keep it
  current (the user's standing request). It's behind for 2026-11-16 to 11-19 (BACKLOG 154).
- **The repo is public** (since 2026-10-24): never commit secrets, real usernames or emails, or screenshots of real data.
- **A release is `bash scripts/server/release.sh`** (docs/DEPLOY.md: production is on Oracle's free machine since 2026-12-17; a push
  to master deploys nothing). Always ask the user before releasing; any day will do, once it's checked (the user, 2026-12-22).
  Migrations are rehearsed on a Neon branch first (the deploy rehearsal routine).
- **Open production items:** the look-ups in BACKLOG 124 (bingo squares on Survivor 51's schedule, the bot VM's queue, Vercel
  storage, Neon's numbers, Below Deck 13's cast, The Traitors 5's groups); the Neon password (183); the image server's key
  (107); the listings backstop (184). Google sign-in stays off (185); the desk's tie-break run has been on since 2026-11-20.
- **Who uses it:** one couch. The user (Conor) is the site admin. Their friends play Survivor 51's three real games, and
  production's other leagues don't matter (the memory "Only three real leagues"). Judge the UX by the archetypes in
  docs/ARCHETYPES.md: Joanna forgets, Andrew drives by, Conor tinkers. Most use is on phones, so design and check at 390 first.
  A screen recording is the usual bug evidence; frames can be pulled with Python and OpenCV.

## Working conventions

- **Branches and pushes.** Work on a branch, verify, and merge at natural boundaries. Ask the user before pushing: a push to
  master is a production deploy, and they decide when production moves. Write clear commit messages ending with the attribution trailer. Hold back anything user-facing for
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
