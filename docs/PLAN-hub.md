# Plan: Channels, the hub

> **Status (2026-12-25): the only Home there is** (branch `old-home-out`: "One Home", at the end, with the first page: what somebody with nothing on it yet sees). Everybody has had it since
> 2026-12-24 ("Everybody's Home"). Slices 1 to 4 went live with release 4.3, behind each person's own switch; 5, 6, 7, the swipe and what a first look asked for with 4.4
> ([RELEASE-4.4.md](RELEASE-4.4.md)); what's under the first view with 5.9 ([design-round/home-below.md](design-round/home-below.md)). The rules, the states and where the older Home's things went:
> [design-round/hub-channels.md](design-round/hub-channels.md).

One show fills the phone and a row of posters changes it: what's due, where everyone is and the newest thing anyone did, with no scroll.
It replaces Home's hero, On TV, the scores strip, Your shows and the feed (`src/new/screens/home.tsx`, `src/new/hub/*`).

## What holds for every slice

- **As fast as today, never blank.** The page paints from the kept home read. The fifth line and my place come with the couch read into
  room already held for them: nothing moves when they land. No read added in a row; none that isn't priced here first (PLAN-speed.md:
  trips in a row x 16 ms + CPU here x 3.2).
- **Spoilers as everywhere:** words and GIFs up to my mark; past it who and how many, never what; someone who hides where they are is on
  nothing; scores held unless asked for.
- **It was behind a switch** (`user_settings.hub`), so it could be lived with by the couch before anyone else, and put back in one step. On for everybody from 2026-12-24; the switch and the older Home are out since
  2026-12-25.
- **The model is pure** (`stageOf`, `channelsOf` in the lab's `model.ts`): it moves to `src/lib/hub/` with tests for the rules in
  hub-channels.md: what it opens on, the row's order, the fifth line's order, one yellow a screen, the groups at 3, 6 and 12.

## The slices, each its own release

| | What ships | What it needs from the server |
|---|---|---|
| **1. The page** | The row, the picture and the name (in front of it), what each show says, the one thing to do, where everyone is, its sheet, Who's seen what under the fold, More, the switch. Shows only; the scores strip stays under the row for now. Someone on no couch, and the tour's steps | The home read, plus when each mark last moved, and when mine started and finished. **`show_follows.seen_at`, a new column:** `updated_at` also moves when someone follows or hides. Backfilled from `updated_at` |
| **2. The living line** | Who just watched and Ask, the last word or GIF, who's in it now, My place in the game. The feed's page goes; On the couch takes its place | From the 40 rows the feed reads: the last one a show, up to my mark, and who has something waiting where. One query beside it for each show's GIFs. Ask posts to the show's chat with the episode on it, as the chat does |
| **3. I've seen it, from Home** | The bar's second part, my face stepping, Undo | The follows route as it is. **To settle first:** what a mark moved from Home does to a game I play there (its results are waiting: the reveal should be what follows, not a jump past it). A show I play on sends me to the reveal; one I only watch steps on the spot |
| **4. My team, and the league** | The team's channel before, during and after, held by default; the league's line, taller while games are on. The scores strip and league cards go | Today's strip's reads, asked only by someone who follows a sport; the live game's own light poll while it's the channel on screen |
| **5. Notes left at an episode** | Leaving one, the envelope on the line, finding one | **`chat_messages.for_user`, `opens_at`** (nullable). Who may read it: its writer, and the one it's for once their mark is there. Never in a push, a digest, the feed or the couch's chat before then. The likeliest place for a leak in the whole plan: its own test file, both people's reads, every route that returns messages |
| **6. The person in front of the name** | The cut-outs, near and far, and the row under a thumb at full polish | **`shows.cut`** (JSON: the two files, where the head is, a crowd or not, how much of the name it hides, on or off). Made on our machine when a show's art changes (`hub-j-cutouts.py`), kept with the art; the desk's Art and photos page shows it with one switch. The app's server never runs the model |
| **7. Finished, old and alone** | The shelf, a finished show coming back when a friend starts it, a season from years ago, a couch of one, a number that surprises | The number is made with the season's card when results land (settle once), one a season a mark. The night it aired is today's Reddit read. Then the switch and today's Home go |
| **Later, if the user wants them** | "Wait for me?", "It's been three weeks. Remind me" | A row each on the couch (who asked, which episode); the second is today's Previously on |

**Order:** 1 and 2 are the hub the user picked; 3 is small and changes how alive the rest feels. 4 can go beside 2. 5 is on its own because
of what it guards. 6 can go any time after 1: until then every name stands in front, which the drawing already covers.

## Checks

- Slice 1: the model's unit tests; `home-load.js` and `screen-cost.js` before and after (no more trips in a row, no more CPU);
  `check-tonight-homes.js`, `check-tune-in.js` (the art carries in and back), the tour; a phone narrower than 390; every state in
  hub-channels.md by `hub-shots.js`, on the real page.
- Slice 2 and 5: a reader past, at and behind each mark, someone hidden, someone off the couch, on every route that returns a word.
- Slice 4: held and told, live and final, on the hub, the poster's word and the league's line alike; nothing asked by someone with no sport.
- Slice 6: no picture, no person, a crowd, a wide figure, a two-line name, a cut-out switched off; a real phone's smoothness under a thumb.
- No long check in any slice: nothing here scores a game.

## Decided (the main session, 2026-12-22, unless the user says otherwise)

1. The drawing: yes, as it is.
2. "It's been three weeks, remind me" is in, a small slice of its own after 3. "Wait for me?" comes later.
3. "I've seen it" on a show you play goes straight to its reveal; on one you only watch it steps on the spot.

## Slice 1, as built (2026-12-22, branch `hub`)

`src/new/hub/channels/` draws it (channels.tsx the page, row.tsx the posters, stage.tsx the picture and its light, sheets.tsx, under.tsx,
parts.tsx, channels.css); `src/lib/hub/channels.ts` and `words.ts` say everything on it, pure (`tests/hub-channels.test.js`). `screens/home.tsx`
picked between it and the older Home, which was "today's" till 2026-12-25 and is what these notes mean by it. The lab (`/home/hub-stage`) stayed as the reference until then too.

- **The switch:** `user_settings.hub` (migration 0497), a row in Settings, Appearance: "Channels on Home". The signed-in layout reads it with
  your face, so the first paint is of the right Home. (Out since 2026-12-25, with `?hub=` in an address.)
- **What it paints from:** the home read alone, kept on the phone as it was (no read's number moved: every new field is optional). The couch's
  read brings who's in something now and my place in a game into room held for them. The fifth line's room is always there, with
  something in it or not, so every line keeps its place from one channel to the next. What's under the first view waits for its own reads.
- **`show_follows.seen_at` (0497)** is set by a trigger, so every way a mark moves on counts, and never where nobody watched: a mark that
  keeps up by itself, a show put on a list "up to Episode 6" (its first ten minutes), a mark moved back. `check-seen-at.js`.
- **The home read says more:** `members[].moved` (this last week's), `latestAt`, `startedAt`, `movedAt`, `finishedAt`, `user.hub`. No query added.
- **The row holds still once touched:** untouched, the page is on what can't wait, wherever the server's answer puts that; from the first
  tap or swipe, the channel and the order stay, through a show and back. Twenty minutes put away, it opens afresh.

Decided while building:
- **Results that are in for one I haven't seen** aren't a yellow Reveal (the check: the loudest thing on the page would spoil someone who
  hasn't watched). The bar is Watch, "Your results are in", with I've seen it beside it, which is the reveal (it asks first). So half of slice 3
  is here already: what's left is the spot step on shows I only watch.
- **On now is mine only where I'm up to it.** Six behind, the bar is my own next one.
- **A season I played and just finished** stays in the row two weeks, says "You won Lineup League" as a title, and its bar is See how it ended.
  That's today's champion plate; there's no close.
- **Someone who stopped partway doesn't hold a season in the row:** two months over with nobody moving in it, it's on the shelf.
- **A sport's due move** had no channel yet, so the first channel's fifth line said it (slice 4 gives it one). A planned night is on its show's fifth line, with I'm in.
- **A talk show** is only ever tonight's; someone with no spoiler protection is never behind.
- **Nobody here watches a show yet** (nothing at all, or a sport out of season): today's Home, until slice 7.
- **On no couch:** the same page, the season in place of the faces, and today's solo ways under it.

Measured (2026-12-22, a production build on this PC, the database 28 ms away, alex of the lab's world; the PC was busy):

| | Today's Home | Channels |
|---|---|---|
| Queries · calls, a phone that's never been here | 98 · 6 | 98 · 6 |
| All of it there | 1.7 to 1.8 s | 1.7 s (its first view at 1.2 s, "Loading your couch" at 0.26 s) |
| Back again, every read held 3 s | from the phone | from the phone, 0.44 s; nothing in the first view moves when they answer |

- **A thumb on the row, the CPU slowed 4 times:** the row scrolls by itself (the browser's own thread), only transforms and opacity move, and a
  change of channel costs the page 60 to 100 ms of its own thread (it was up to 187: names are measured ahead, the phone's size asked once,
  the page under it left alone). Headless Chromium has no graphics card, so this says nothing of a phone's drawing: **not tried on a real phone.**
- **The check** (impeccable critique: a design reviewer and a browser one; 27/40 before the batch). Taken: no loud Reveal over one I haven't seen; a won
  season said as one; live rings and dots that don't fade to grey; the picture moving further than its words; the fifth line's room on every
  channel; the next heading showing at the screen's foot; twelve on a season's line as faces with counts, and how many episodes there are;
  short phones (the name ran under the head line at 390 x 664); contrast over a bright sky; focus rings; what a screen reader hears.
  Left, with why: text size on the phone is ignored (px sizes, the whole app's); "Finished" under a poster a friend just lit; the light
  theme's hard edge under the posters (the drawing's).
- `node scripts/dev-test/check-hub-channels.js` (every way in, out and back), `hub-shots.js` (a state beside the lab's), `check-seen-at.js`.

Not in it, by the plan: Ask, words and GIFs (2) and the step from Home (3), both built since; the team's channel, so the scores strip, your sports games and the
league cards are under the row as they were (4), notes (5), the person in front of the name (6).

## Slice 2, as built: the living line (2026-12-22, branch `hub`)

`src/lib/game/couch-talk.ts` decides what one reader may know of what the couch said and sent (pure, `tests/couch-talk.test.js`);
`couch-hub.ts feedFor` hands it the 40 rows it reads already and `episode-gifs.ts couchGifs`; the answer is `CouchHub.talk` (optional, so
`HOME_READS` stays). `lib/hub/channels.ts` says it (`lineOf`, `lifeOf`, `canAsk`), `lib/hub/questions.ts` has the ready questions, and
`src/new/hub/channels/talk.tsx` draws Ask and On the couch.

- **The fifth line:** a due move, a sport's, who's in it, a planned night, who just finished one with **Ask**, the last word (else the last
  GIF) with its episode, what waits further on. News the bar has said gives its line to the last word.
- **From the server:** words and GIFs up to my mark, each with its episode (the last one out when it was said, never past its author's own);
  past it who, which episode opens it and how many. Whether something's past me is the chat's own answer (`isFolded`), not a second one.
  Someone who hides where they are, or watches that show privately: their words with when and no episode, no GIF, nothing waiting.
- **On the couch** takes the feed's place (switch on only): two people's GIFs for one episode, whole, side by side at one height; what two of
  them said; two to ask; two with something waiting. Nothing the first line has just said.
- **The room** of a line with nothing to say closes when a channel's tuned to. On the channel Home opens on it's held, since what's new is
  still on its way there and nothing in the first view may move when it lands. (The main session's note 2, as far as that rule allows.)

Decided while building:
- **A question carries its episode** (`chat_messages.author_seen`, from the POST's new `about`). On a season still on, the chat keeps from
  anyone behind whatever's said since the next one aired, so "what did you think of Episode 8?" would never have reached someone on 8 once 9
  was out. Only a ready question, which says nothing of what happened, or words from someone who's seen no further themselves
  (`couch-chat.ts askedAbout`); so asking someone behind me, I pick one of the three and can't write my own.
- **Ask is offered only where the answer can reach me:** on what we've both seen, and on a season still on only once I've seen the newest one
  out (else the chat keeps their answer from me). That's narrower than the plan's words. Slice 5's `for_user` could let an answer carry its
  question's episode, and then it widens.
- **On a show that isn't mine** Ask stays, as drawn, and the sheet says the chat hides the answer until I ask to see it.
- **The sheet says first that it's the show's chat** and the couch reads it: under "Ask Casey" it looked like a message to one person.
- **"Said something"**, never "left you a note"; two or more said "sent 2 things" until 2026-12-23, and says the same now: what waits is never counted (PLAN-talk.md).
- **A season I've finished playing:** one I won before one I lost; lost, "Riley won Pool Party" and where I came. A long game's name takes
  two lines, one small one on a short phone, clear of the arrow (the main session's note 1).
- **Settings' words:** "The new Home. One show at a time, on the whole screen. Switch back any time."

## Slice 3, as built: I've seen it (2026-12-22, branch `hub`)

- **On a show I only watch** the bar's second part steps my mark at once (`data.ts useStepMark`): my face steps along, the words over the bar
  settle, Undo for five seconds; one that doesn't save goes back and says so. A second tap within 0.6 s does nothing: the next episode's own
  I've seen it comes up in the same place. Also on my own row in Who's seen what.
- **On a show I play** it goes to its reveal, whether the results are in or not. The reveal asks ("Watched all of Episode 8?") and moves
  nothing till then; with no results yet, the Yes opens Get Episode 8's results and the reveal follows. Any seat counts, an archived game's
  too, since the follows route refuses those.

## Slices 2 and 3: measured, checked, left

- **The hub read:** 43 queries to 46 on the lab's couch of three (the GIFs', and two for a season only GIFs mention), none in a row; the GIFs'
  is 0.7 ms in the database and 0.7 ms to plan.
- **A change of channel** (a production build, the CPU slowed 4 times): its longest tasks are 52 to 87 ms. In one: styling the new channel's
  66 elements and the pictures' 30 to 50 ms, laying out 9, painting 10 to 20, React the rest. No one rule of the 460 tried stands out
  (`check-hub-channels.js --only=thumb --where`, or `--selectors`), no picture decodes in it, nothing outside the stage is drawn. The one
  waste found is gone (what changed since last time was worked out anew at each change). Less than this means fewer elements: the faces'
  line is 37 of the 66. Not tried on a real phone.
- **Checks:** `check-hub-channels.js` (new parts: line, ask, on the couch, seen), all of it on the production build before the review's batch
  and the parts it touched again after; `check-couch-talk.js` (a reader behind, at and past; hidden; private; off the couch; on the hub's
  read, the chat and its earlier messages, the GIFs, Episodes, the show and Home's page); `check-hidden-again.js`; the unit set.
  `check-tune-in.js`'s five failures were the check's: a show opened before now opens from the phone. It forgets that first; all pass.
- **The check** (impeccable: polish, with one separate reviewer). Taken: Ask that couldn't be answered, the sheet's "private" look, whose
  words the line says, when news was, what waits said plainly, GIFs whole, which chat a link opens. Left: a ready question replaces what
  you'd typed; the quotes keep the drawing's order (words, then who), since a face stands beside them.
- **Left:** a GIF in the first view loops (hidden where motion's reduced). Someone who starts hiding is still said by a phone that
  read the hub in the last minute, as before.
- No long checks: nothing here scores a game.

## Slice 4, as built: my team, and the league (2026-12-22, branch `hub`)

`src/lib/hub/sports.ts` says it, pure (`tests/hub-channels.test.js`): which game a team's channel is on, what it may say, the league's channel
and its line; `channels.ts hubOf` takes it as one more input and puts it in the row by the same rules. `src/new/hub/channels/`: `sports.ts` (the
reads), `team.tsx` (what it says, Show the score, a score as it happens), `team-picture.tsx`, `league-line.tsx`, `enter.tsx`.

- **A team's channel:** before, the time is the number, then the day, the city and who shows it; on, the score takes its place once it's asked
  for; over, who won, and the next one. The bar: a pick that's due, else See the matchup, Watch along (yellow; it opens the live view over Home
  and says I'm in it), or nothing. The fifth line: a due move, who's watching, my place in a game there, who else follows them.
- **A league is a channel** when I follow it, or play in it, with no team of mine in it: its next games as bands of the two teams' colours, each
  one its game's way in, Show the scores, its due move. In a week's picks (2026-12-24, the first Home of somebody sent the link to Week 16's): with
  every one of them in the bar is the way back, "See your picks. Week 16, all 16 in", never yellow; the fifth line says who else has picked before who
  follows it, and of how many of us ("3 of the 6 of you on the couch"). One winner tapped somewhere is no week begun on, so nothing's said of it.
- **Each league in a line** under the row, two rows taller for the games I've asked for. The scores strip, Your sport games and the league cards
  are gone from under Channels; with the switch off, today's Home has them as it did.

Decided while building:
- **Held says nothing of how it stands, nor whether it's still on.** "On now" is by the clock alone, for as long as a game of that sport runs
  (football 3¼ hours, basketball under 2½); then "Since 1 PM", the way in still there with no yellow, for 1¾ hours; then "Final". Overtime and a
  blowout read the same. In the playoffs a held one doesn't say who's next, since that there's a next one is the result.
- **Which game:** the one that's on; else today's; else the last one, for a day and a half or until it's been seen; else the next. One that's over
  and held is lit: how it went is waiting.
- **Two teams** are two posters; two of mine in one game, one. **No game this week:** the next one, dim ("Jan 3"). **Nothing in two weeks**
  (out of season): no channel, and its league's line says "Back August 5".
- **A move** is on the team whose game it's on, else my first team in its league, else the league. Anywhere but its own game's channel it says which
  game ("Pistons at Thunder, by 8 PM"): "Who wins?" alone would be asked of whatever is on the page.
- **The page order:** a game that's on leads, before a show that is. One today is up four hours before it starts.
- **Showing a score never moves the page.** It can stop being what can't wait; the page stays where it was tapped.
- **A first visit** waits for my sport's reads 1.5 s at most ("Loading your couch"), for someone who follows one: they can hold what it opens on
  (only where the home read couldn't bring them: "The first visit", below).
  Later visits have them from the phone. A day's first visit starts from yesterday's schedule, which has nearly all of today.
- **Only sports:** Channels, not today's Home, as long as something's on in the days ahead.
- **Only football is said in weeks;** the rest by the day. A line in points is said ("Lions favored by 3"), a price isn't ("Lions favored").
- **A word on the fifth line is two lines in all,** cut at a word with its episode at its end; whole in the chat (the main session's note).

Fixed on the way, for today's Home and the sports pages too:
- **A day's scoreboard was kept an hour whatever started in it** (`sports/cache.ts keepDay`): read ten minutes before tip-off it said "to come" of
  a game most of an hour old, so a score asked for never came. Now to the next start, and no further.
- **Who's watching a game no season here has** is named from the day someone's phone last read, where it said "a game" (`watching-now.ts`).

Reads: the strip's and the cards' own, none new in a row; the week asked nine days on instead of seven (a Tuesday's football week ends on day
eight); the results of my sport's games (the hub's slowest read) no longer asked by Channels. The game's own light poll runs only while its
channel is up; scores asked for are read again each minute while one's on. Someone with no sport asks none of it (checked by the requests).

Measured (a production build on this PC, busy, the database 28 ms away):
- **A change of channel,** the CPU slowed 4 times: its longest tasks are 52 to 68 ms, a team among the channels (slice 3: 52 to 87). What the row is
  worked out from now stands apart from the page a thumb draws again (`channels.tsx` Channels and Page): with my sport's reads in the same part it
  had been 60 to 120.
- **A phone that's never been here:** 1.2 to 1.4 s with no sport, as before (8 calls); 2.1 s for someone who follows a team (15 calls), who waits for
  it. Every visit after: 0.33 to 0.47 s from the phone, with or without. (That first one since: "The first visit", below.)

Checks: `check-hub-sport.js` (new: puts the real NFL week up as it stood at three moments, and tonight's), with `espn-at.js` (new: the real ESPN as it
stood at a world's minute, which `hub-i-world.js` now follows teams on), `check-hub-channels.js`, `check-couch-talk.js`, the unit set. Looked at on
tonight's own NHL and NBA games, before and during. No long checks: nothing here scores a game.

**The check** (impeccable: shape, critique by one separate reviewer, 27/40 before the batch; then one batch). Taken: which game a move is about; a
playoff's next game; one that had ended vanishing from the line as it's shown; the way in as a line with an arrow, as a show's; the league's bands
with names, times and links; "more" only of what's on; Show scores; letters readable on a light team; short phones; a held final lit; one colour a
league. Left: the bar stands lower on a channel whose fifth line is empty (slice 2's rule: the room closes); with holding on the record's line is
empty before a game with no line on it.
**Left:** the league's marks are the couch's own pictures: without them, our letters. A channel for a tour (golf, tennis, racing) is only its due
move. Not tried on a real phone.

## The first visit (2026-12-22, branch `hub`)

A phone with nothing kept (a new one, or one three days away, or after something was hidden again) asked for my sport three times in a row: the home
read, then my teams, then their week. On a slow phone the 1.5 s ran out first, so Home opened on a show with my team's game on, and the teams were
pushed into the row after. Someone who follows two teams saw the wrong channel first on 18 visits of 18.

- **The home read brings what the page asks next** (`lib/server/sports/first.ts`), when a phone on Channels with none of its sport says so (`?first=`):
  my teams, their leagues' nine days, each league's now, the couch's team pictures. Each is its own route's answer, by the same code, and `data.ts
  readHome` puts it where its own hook looks, so nothing else about the page knows. It's read beside the home read's other steps: no trip in a row more.
  Today's Home asks and is answered as it was; someone on Channels with no sport says `first` too, and is answered as ever. No kept read's shape
  changed.
- **Only what's in hand.** The days and calendars as the sports cache has them, whatever their age, in one query; ESPN is never asked. From the first
  day a league has none kept for, its games are left out and it says so, and the phone asks for them behind the page.
- **Never a score in it, for anyone** (`tests/hub-first-visit.test.js`): someone who shows them is told their score's on its way ("On now, on CBS")
  instead of being offered it.
- **A team whose game isn't in hand is a channel all the same** (`Sports.coming`): its name in its own colour, the line's room and the bar's held. The two
  teams' colours come in over it. A team on its week off too, so it no longer drops into the row late. Not in the playoffs, where one with nothing
  coming is out.
- **The page is made when it goes up,** not behind "Loading your couch": React drew the channel it had been made with first, and changed it a second later.
- **On a first visit it stays as it went up.** What only then arrives (a score shown on another phone, ESPN's newer word) changes what's said, never the
  row or what's open. An over game I may be told is already in the place it will be in.
- **What was drawn before the first view and needn't be:** the page under the fold (half of all its elements), now made just after; and a clock formatter
  made anew for each game of the week, twice, each time the page was worked out (`hide.ts clockOf`: every sports screen's).
- **Turned on in Settings,** the switch asks for all this there and then, so it's here by the time they're back on Home.

Measured on production builds in turns (old, new, new, old, old, new; three visits each a turn, medians; the database 28 ms away; this PC at 99%, so
against each other only). `first-visit.js` (new) on the G3 Sunday, the Patriots on, the Bruins' game the night before:

| | Two teams in two leagues, three shows | No team |
|---|---|---|
| The page there: nothing slowed, nothing cached (slice 4's way) | 2.35 → **1.58 s** | 1.50 → 1.40 s |
| The page there: the CPU slowed 4 times, a phone's network, the app's files on it | 6.1 → **3.4 s** | 3.3 → 3.1 s |
| Everything in place, the same two ways | 2.6 → 2.2 s · 7.2 → 4.3 s | 1.9 → 1.8 s · 4.3 → 4.0 s |
| Asks one after another before the page · in all | 3 → **1** · 4 → 2 | 1 · 2, as before |
| Calls · their bytes (the home read's) | 8 → 4 · 12.2 → 10.7 KB (2.8 → 7.6) | 3 · 4.5 KB (2.6), as before |
| Queries · the server's CPU | 149 → 127 · 328 → 297 ms | 89, as before · 171 → 140 ms |
| The first channel drawn is the one the rules put first | 0 of 18 → **18 of 18** | 18 of 18 both |
| The row, the picture or a mark changed after | on every visit → never | never |

By the live server's price (`screen-cost.js`: trips in a row x 16 ms + CPU here x 3.2) the home read is about 350 ms with it or without, no trip deeper; what
it stands in for came to about 230 ms more (the week 100, each league's now 30, the pictures 50, my teams).

Checks, on that production build: `check-hub-sport.js` (a new part, `first`: up on the home read alone, holding scores or not; no days kept; no sport; the
switch off), `check-hub-channels.js`, `check-tonight-homes.js`; `tests/hub-first-visit.test.js` (new), `tests/hub-channels.test.js` and the unit tests near
it. The two dates' helpers that changed answer as they did over 63 slates of 7 real calendars, 27,000 days and 36,000 times in six zones. Looked at: a
team's page while its game is on the way, at 844 and 664 tall: nothing under the name moves when it lands. And the way it will first be met (today's
Home, Settings, the switch, back): up in 0.4 s on the game that's on, 3 of 3. With no day of a league kept for anyone, the page opens on a show and stays
there when the game lands: that's the rule above, not a miss. Not tried on a real phone.

**Tried and dropped:** the home read asked on its own on a phone that remembers its couch (first view 0.1 s sooner, everything else 0.3 s later: the
couch's read shares its work); asking it beside the couch's (no sooner: one core).
**Left:** `/api/sports/mine` is still asked by Channels for one thing, the real game each of my sports games is on; a move that said it itself would save
that read on every visit. Showing a whole league's scores tells the server a game at a time, each after the one before, and asks for all the scores again
each time (`scores.tsx showScores`): a dozen on a Sunday. A league I follow alone, with none of its days in hand, is a plain colour and then its games.

## What slices 1 to 4 left, as built (2026-12-23, branch `hub-finish`)

What somebody would meet in their first five minutes, found on a copy of production as each of the couch's three people:

- **A season whose finale is out was "You're up to date"**, since its listing said "airing" for days after: its last one out with nothing to come is over
  now (`watchOf`). So the season says how it went, in the champion plate's own words ("You won Lineup League and 2 more": `lib/hub/ended.ts`, one
  wording for both Homes), and its bar is See how it ended.
- **Ten games on one show had one line, of which game it didn't say.** Two: it's named ("Pool Party: you're 2nd, 4 points behind Riley"), unless the bar
  names it. Three or more: "You're 1st in 4 of your 10 games", else "2nd in Confidence picks, your best of 10". A line of standing is never cut short.
- **Your games,** first under the first view (the persona pass: "your place and how it moved in each game"): each show I play on, my best three
  there with place, gap and how far I moved with the last episode, and a way to the rest, which opens that show's. The move is a new optional field
  of the couch's read (`PlayingGame.moved`), from the standing it reads already: no query. Not for one game in all; not a sport's (its channel says it).
- **Two seasons of one show** are "The Traitors 3" and "The Traitors 5" everywhere on the page.
- A friend one behind on last week's
  finale no longer reads as the season coming back.

## Slice 6, as built: the person in front of the name (2026-12-23, branch `hub-finish`)

Migration **0499** (adds only: `shows.cut`, and `show_cuts`, the two pictures). After the release, one run on our machine makes the cut-outs:
`AUTH_DATABASE_URL=<production> node scripts/show-cuts.js --production` (`--dry-run` first; it keeps those already made here, and never runs the model). Until it has run, every name stands in front, as today.

- **`scripts/show-cuts.js` and `.py`:** each show's header picture, BiRefNet on our own machine (what it takes: "The swipe", below), and two pictures back: the person alone, and what's
  behind them filled in, only where they stood. 27 to 56 KB and 17 to 24 KB a show, each the size of the picture itself, so one place on the page
  is right for all three. It asks for shows with none of their picture as it is now, keeps what it's made on this machine (again in a second), and
  writes to a database that isn't on this machine only with `--production`. Never committed. The app's server never runs the model.
- **Who stands in front** (`stage.tsx behindIt`): one person, a name on one line, no more than a quarter of its letters hidden, their head whole in
  the picture. Their head comes to three tenths of the way down the letters. A crowd, a name on two lines ("Amazing Race"), a head the picture cuts
  off (The Challenge's) have the name in front, and the picture is still set by where the head is: no more names across a face.
- **Never two of them:** the two pictures go up together, once both are here and decoded. Till then, and where one doesn't come, it's the whole picture
  with the name over it. As a channel comes in, they come further than what's behind them; the page scrolled away, what's behind lags.
- **Another picture since,** chosen on the desk or found: `shows.cut` says which picture it's of, so the old one is never used. No art or photos takes
  the cut-out down with the rest.
- **The desk** (a show's Art and photos): how it looks on the new Home, why nobody stands in front where nobody does, and one switch, with Undo and a
  line in History. It makes no game's card again.
- **Measured** (a production build, this PC busy, the CPU slowed 4 times, the cut-outs off, on, off, on): half the frames within 18 ms either way, 19 in 20
  within 61 to 63 ms off and 51 to 52 ms on, only transforms and opacity move, nothing laid out anew. Not tried on a real phone. The home read: no query
  added, about 70 bytes a show.
- **Checks:** `check-hub-channels.js --only="in front"` (new), `check-desk-art.js` (the switch, Undo, another picture, taken down), `hub-films.js film --real`
  (new: films the page itself). `hub-i-world.js` puts the cut-outs up with its shows.

## Slice 7, as built: finished, old and alone (2026-12-23, branch `hub-finish`)

- **A number that surprises, or none** (`lib/hub/number.ts`, the rule; `lib/server/season-number.ts`; under On the couch). Three or more of something, and
  someone on my team leads it alone, or only one person has done it and just now, or it's twice the next. A season's clear leaders are kept a row a
  mark (`season_numbers`, in **0499**), as anyone there may know them, with nothing of a game's in it: a look that finds none, or one from before the
  season last moved, is answered at once and has it made after the answer's gone, one at a time, a quarter of an hour apart at the least. Asked by the page once its first view is up
  (`/api/me/number`). A tap opens that stat, everyone's, up to where I am.
- **On my own:** the fifth line is the night my last one aired, on Reddit, where it was talked about ("What Reddit said that night"): a sheet of what it
  liked most, in the order it was said, from the airing to six hours after, since a comment put there days later can know what came next. Whether there was a
  thread is asked once an episode, after the page is up, and kept on the phone, so it's there from the first paint the next time (`api/reddit/night`;
  the threads are found by the watch along's own code, now shared: `reddit-episode.ts`). Tried on production's seasons: Survivor, The Traitors, Below Deck,
  Big Brother and The Amazing Race all had one, The Challenge none. **A season from 2014 has none:** its threads were named another way and Reddit's search doesn't find them, so nothing is said.
- **A finished show is back** when a friend starts it a week or more after its last one came out; until notes are in, Ask is on the line.
- **Someone who hasn't been on since the last one came out** may well have seen it: their face stands back a little on the line, and the sheet says "Episode 6 when last on, before
  Episode 7 came out" (today's Home had it on the bands; Channels had lost it).
- **"2 of 3 lineups set"** under what the show says once mine's in, and **Make it a game** on the bar of a show two of us watch with nothing else to do on it and no game: both
  today's Home's.

### Taking the switch away

Done on 2026-12-25: "One Home", at the end. The list it was done from, checked again on the day against a copy of the couch's data:

What's on today's Home, each looked for on Channels (2026-12-23): the couch switcher, Games, the bell, your picture; the next thing and its move; results waiting, final results,
a draft, a game to join; a planned night; who's in something; the season's champions; how each game stands; how many are set; On TV (More, TV guide); scores and leagues; your shows, everyone on them, who hasn't
been on; the finished fold; Add; the first couch's next step; the solo ways; rankings, numbers, Previously on, trophies; the tour. **Not there, on purpose** (the drawing dropped them): the feed's log lines ("joined",
"added a show"), league art as cards, closing the champions (they go after two weeks), the strip of posters by air time on Home itself.

**More is gone (2026-12-23, branch `home-below`):** what's under the first screen is the week on TV, each of us, the talk and my games, and each of
More's pages is where somebody would look for it: [design-round/home-below.md](design-round/home-below.md).

## Slice 5, as built: notes left at an episode (2026-12-23, branch `hub-finish`)

- **A table of its own** (`episode_notes`, migration **0501**), not the two columns on `chat_messages` this plan had: about 25 queries read that one (the chat, its earlier pages, unread counts, the
  feed, pushes, the couch's points, a game's end), and any of them, or the next one written, could have handed a note on. None reads this. `tests/episode-notes.test.js` fails if anything but
  `lib/server/episode-notes.ts` names the table.
- **Who's told what** (`lib/game/episode-notes.ts`, pure): whoever it's for, that one waits, from whom and at which episode; its words only once their mark, as the server knows it then, is there. A mark moved
  back shuts it again. Whoever wrote it reads it always, and hears it's been read from someone who shares where they are. Nobody else is told there is one, an admin looking as either of them included.
  Someone who keeps where they are to themselves, or watches that show privately, can neither leave one nor be left one, and the refusal doesn't say which; one they left before opens still, and says nothing till then.
- **It comes with the couch's own read** (one query more, beside the feed's; nothing with none). Leaving one makes no chat line, no notice, no push. `api/couches/[couchId]/notes` leaves one, takes back one not read, and says one's been shown.
- **On the page:** a sealed envelope on their face on the line, "Riley left you a note, It opens at Episode 9"; I've seen it, and it opens there. One I've reached is on whichever channel Home opens on until it's been read, then a day and a half on its
  own. Who's seen what has Leave a note for whoever's behind me (Ask for whoever's level), and the notes between us on that show, mine to take back till it's read. A finished show a friend starts has it as its bar.
- **Checks:** the unit test (first), `check-episode-notes.js` (both people, a third, an admin as one of them, hidden, private and off the couch, over every read that returns the couch's words, and what's refused), `check-hub-channels.js --only=notes`.

## The swipe, and what a first look asked for (2026-12-23, branch `hub-finish`)

The user, on their phone with it on: "The hub should have some swiping between shows don't you think. With smooth animations."

- **A thumb across the page above the row takes the show with it** (`channels/turn.ts`): the name, the line, the faces and the bar go with the thumb, the person ahead of them, what's behind them a
  fifth as far; the pictures and their light melt into one another. One show's words give way as the next one's come in beside them, so a thumb at rest half way always has something to read. Let go, it goes on
  or comes back by how far and how fast, one show a flick; caught on its way it stops there, and a second flick goes on from it. The first and last give a little. A tap on a poster and
  the arrow keys make the same journey. Up and down is the page; within 24 px of either side it's the phone's Back; a swipe that begins on a button isn't a tap on it. No vibration. Asked for less motion, a
  short fade. A screen reader hears the show it came to. Once a phone, the next show leans in as the page settles.
- **How:** what a thumb means is every pager's here (`ui/page-turn.ts`, `swipe-pages.tsx`); the drawing is its own, since a page here isn't one thing that moves. Only transforms and opacity, written straight to
  the few parts that move; React hears once it has landed.
- **What drawing ahead costs:** the channels either side are drawn, words, picture and light: some 75 elements of words (of 270 in the first view, 700 on the page), no read, and one more picture before anyone
  has swiped (100 to 240 KB, a cut-out's two about 50 more). The one after next is drawn as a slide begins.
- **Measured** (`hub-swipe-cost.js`: a production build, real touches, the processor slowed 4 times, twenty swipes; the PC had other sessions' work on it, timed beside it and taken out): under the thumb half the page's
  frames are within 7 ms, 19 in 20 within 15, the longest 27. As timed, with that work in: 19 in 20 within about 30. **So not quite "never over 20".** Sliding on, the browser moves it by itself: a frame about every
  8 ms, whatever the page is drawing. Once it's at rest the page draws what comes next in one piece, 40 to 125 ms as timed: a second swipe begun in that moment waits for it. What made it dear at first, for whoever adds to
  this page: reading the row's width between writes, scrolling the row under the thumb (it now goes as the thumb lets go), animations held at their end, and a layer for every poster: 70 layers, each sorted again every
  frame. 52 now. Not tried on a real phone.
- **Something due, and one to watch:** the bar has the move, and the fifth line is Watch Episode 8 with I've seen it, quieter. It comes before news and what was said; not before someone who's in it now, a planned
  night or a note just reached.
- **A crowd** (The Traitors' table) is set smaller, by the heads in the phone's part of it, just under the name; above it its own picture goes on, turned over, where there was a dark band.
- **One word for each way a show of mine can stand**, wherever it's said. **N to watch:** that many are out past my mark. **Up to date:** none are, and there's more to come; under the poster it's when, where that's known
  ("Mon 8 PM"). **Finished:** none are, and it's over: its listing says so, or its last one's out with nothing to come (`watchOf` `over`). Gone: "Ep 8 out", "Ep 5 next", "Casey's done", "4 down, 3 to go", "to catch up on".
- **The shelf:** one finished season is that show: its poster, Finished, and a tap opens it. Two or more are a fanned pile, "3 finished shows", and a tap has them all. Somebody who had seen nothing was shown all of it
  and told each apart.
- **An edition** ("Australia") is in the name on the page, in Your games, in Who's seen what and across the top of its poster.
- **The cut-outs never run the model on production.** One picture peaks at 6.7 GB (measured), a minute and a half, whatever its size. So `show-cuts.js` keeps only what's made on this machine already; `--make`, on a copy,
  makes them one picture a process, held to 7.5 GB in all and 2 of real memory, and doesn't start without twice both free.
- **Checks:** `tests/hub-turn.test.js`; `check-hub-channels.js --only=swipe`, real touches.

## The row under a thumb (2026-12-24, branch `row-browses`)

The user, the row of posters on Home circled: "So actually I don't like swiping transitions on this. The user can swipe shows from the top main section. But I think the swiping here should just navigate the shows in
the bar." **Slide to look, tap to go.** (Until then a thumb along it went through the shows, and from release 5.5 on a flick was one of them: `channels/slide.ts`, de6688cfa.)

- **What it is:** a thumb moves the row and nothing else, by the browser's own scrolling. The show on the stage stays, its colours and its words, and so does the lit poster: slid out of sight, it's out of sight. A tap goes to a
  show, a tap on the one you're on opens it, and a tap that stops a moving row only stops it.
- **The row follows by itself** (`row.tsx`, `follower`) when the show changes, by a swipe of the picture (as it starts to turn), a tap, a key, or as Home opens again: its poster comes whole into the row by the shortest way, with a
  piece of the next beside it, and one that's whole already moves nothing. Never under a thumb, never back once it has been slid away; a row still running on is left to come to rest first.
- **The row melts away, and a plus stands there** (the user, 2026-12-24, of five ways drawn on their own row: "Sure let's go with D"). While there's more to slide to, the last poster in sight and the word under it fade over the row's
  last 92 px to nothing at the screen's edge, and a white plus stands there by itself with a soft shadow: no box. At the row's end nothing fades and Add is its last card, a poster's own size, white at .13, the plus in its middle and
  "Add" on the posters' line of words. Where the row has nowhere to slide it's that card from the first paint, right after the last poster. (Before it: a slab at the edge over the posters' words, then for a day its left edge in glass.)
- **How** (`row.tsx`, `channels.css`): the row has a mask, and one mark (`data-card`), which an IntersectionObserver writes once 52 of Add's 70 px have come in: the mask's fade moves off to the right and the card comes up, 0.2 s, at
  once with less motion. Nothing of ours runs as a thumb moves. The plus at rest stands beside the row, as what melts the posters would melt it too: a picture and no more. The card has its own, and one or the other is in sight,
  never both: whichever's next starts where the other was and goes to its own place in the same 0.2 s. The button is Add itself, in the row all along (a thumb that starts on it slides the row): sticky, its right side allowed 34 px
  past the row's, and it reaches 8 px to the left, over a gap. So 44 px at the edge are its to a thumb, and a poster that's melting is its own up to there. Come to with Tab, or by the tour, the row goes to its end.
- **The gaps** are 8 px on every phone. (They were worked out from its width, so that the edge cut a poster and there was plainly more; what melts is wider than a poster and its gap, so there's always one in it.) One brought into the
  row stands clear of what melts (`scroll-padding`, 92 px).
- **No snap.** On a copy of the row in this PC's Chrome, `proximity` brought the same flick to rest at 156 px once and at 546 the next time, sped the row up after the thumb had gone, and stopped a hard one at 312 that runs to the end
  (882) by itself. Without it the same flick comes to rest in the same place. (`mandatory` was the version before: a fling runs four frames before Chrome looks for a stop, and `scrollTo` while it runs is a tug of war.)
- **What it costs:** nothing on the page is written as it goes, and nothing's asked of the server. In `check-hub-channels.js --only=thumb` (a thumb there and back twice, the processor slowed four times; the release before and this one in turn, six
  runs each, on a busy PC) 19 in 20 frames came within 59 to 125 ms, 162 to 383 before; tasks over 50 ms: none (three in one run), 24 to 70 before; styling 0.34 to 0.64 s, 1.6 to 2.2 before; layout none, 0.17 to 0.34 before.
- **The big picture of a show further along** is asked for when its poster's tapped, and comes in over its own colours. (The first touch of the row used to fetch every show's: now that a thumb only looks, that would be all of them for nothing.)
- **Checks:** `check-poster-row.js`, real touches as quick as a thumb's (`browser.js` `finger().swipe`; a `drag` waits for the page at each move, so it's never a flick), at 360, 390, 412 and 430. Not tried on a real phone.

## Go to show (2026-12-24, branch `go-to-show`)

How to get into a show from Home wasn't clear: a line of words with a small arrow, and a picture that doesn't say it can be tapped. Three ways were drawn on the built page; the user picked one button under the name.

- **What it is** (`enter.tsx` `GoTo`, `stage.tsx` `Door`): "Go to show", 14 px under the name on every channel, 38 tall and 46 to a thumb, in the fill of the top's Games as that comes out over the top's shade (white alone, as it was drawn, left the
  words 1.7 to 1 on The Amazing Race's pale sky: this is 4.6 there, and more everywhere else). A team's says "Go to Patriots" and opens the team's schedule, which is the page a team
  has; a league's "Go to NFL". The picture opens what it did (a team's, its game), and so does the lit poster's second tap. The line that says how it stands ("5 episodes to watch") is words now: no arrow, no link. The button is the
  one way in that's in the tab order, and a screen reader hears which show.
- **It goes with the name** as the page turns, a part of its own that moves as the name does, over whoever stands in front of it. The name is there a second time, unseen, above it: so the button is under it at any size, from the
  first paint, with nothing measured.
- **Nothing's ever over it** (`shares.ts`, `tests/hub-shares.test.js`: every phone from 320 by 553 to 430 by 931, a run of names). What a name may take is worked out from the phone's height and how much its channel says under it; the words, the
  bar, the fifth line and the row stay where they were.
  On a phone 785 px tall or more, its browser's bars showing, every name is the size it was. On a shorter one the name starts 70 px down, not 88, the button is 10 under it, and the name takes what's left: on an iPhone in Safari (390 by 664)
  Survivor is 86 px where it was 92, and The Traitors 60 (89 where nothing's under what it says). Two lines are one where that's larger, and the small "The" comes down beside a name it would cost a fifth of its size.
- **The pictures give the button its room.** A crowd starts under it, so it's on nobody's face (on a short phone the two at the left are behind it). A team's two marks stand between it and the number, 226 px at the most where they were 238; where
  that leaves them no size (a short phone, or a name on two lines under a notch) they're small, on the button's own line. A league's games start under it: three of 59 px where they were 84, two of 44 on a short phone.
- **Text at twice its size** is the one case the stage is taller than the first view for: the words take what they need, and the row is under them.
- **Checks:** `check-hub-channels.js --only=door` (nine phones, the text at twice its size among them), `check-hub-sport.js --only=doors`.

## Everybody's Home (2026-12-24, branch `home-for-all`)

The user, asked whether everybody on the couch should have it: "The pages look much better, I approve".

- **Whose Home is which** was one function till the older one went, `src/lib/hub/whose.ts` `onNewHome`: the new one, whatever somebody's row says and whether or not there is one, but for whoever has put the older one back, which is kept as 'today'
  (migration 0512; null and 'channels' are both the new one). `tests/whose-home.test.js` fails on any read of `user_settings.hub` that doesn't go through it, however it's written.
- **From the first paint, and never the other one for a moment.** On a screen it's `useNewHome()` (`data.ts`): what a home read has said since the page opened, and till then the page's own word, which knows better than a Home this phone kept.
- **The switch** is on for everybody and says "Turn it off to get the old one back". An app left open since before the release says off as null: that's kept as off.
- **The release before runs on 0512 unharmed:** it takes any word but 'channels' for the older Home, so after a rollback everybody has the one they had.
- **Friends can ask each other what they watch** (0512, unless the desk has turned it off): [design-round/home-below.md](design-round/home-below.md), "Ask them", with who it isn't put to and what counts as once.
- **Two things had waited for the tour,** which nobody new is shown by itself any more: that question, and the next show leaning in to say there's one that way. Neither does now.
- **Home stays when only its refresh fails.** On a bad signal it was replaced after a few tries by "Couldn't load your couch", on the older Home's page; it stays, as a show's pages do, and says when it's from.
- **The one thing to do is said whole on any phone.** The bar's words were sized for a phone 390 across, and cut on every narrower one: at 375 and at 360 "Watch Episode 9" had lost its number. They're sized by the phone's own width now, nothing measured,
  and never smaller than the line under them; under 360 the face beside them gives them its room. `check-hub-channels.js --only=door` reads it on seven phones.

What somebody had on the older Home, and where it is:

| On the older Home | On the new one |
|---|---|
| The next thing, on its art, with its one move | The show it opens on, and its bar. A sport's move or a team's game leads too: before, a sport was only up where no show had anything |
| A season's champions, with a × | That show's own page of Home for two weeks: who won, See how it ended. No × |
| On TV, and the guide | The week, the first thing under the posters |
| Scores, and the sheet of all of them | A league I follow is one of the posters, with its next games, and Show the scores while they're on; so is my team |
| **How each of my sports games stood, while they were on and the morning after** | **Not on Home,** but for one of them on the league's fifth line: Go to NFL, then Games. (Above: "not drawn past a match-up") |
| Your shows, everybody's face at their episode | The posters; the faces under what a show says, and a tap on them has everyone |
| A show's games, turned over | "2nd in Pool Party, your best of 3" under what it says, and Your games below, by show |
| The finished ones, folded | The pile at the row's end |
| Edit · Add | My picture, Your shows · the + at the row's end, always in sight |
| Who started a show or a game, who joined | Gone, on purpose. What's said and sent is the fifth line, and On the couch |
| Open chat | The show's chat, at the end of On the couch's heading, once something's been said; else Go to show, Chat |
| Couch points, Trophies | The couch's name |
| Previously on, By the numbers | A tap on a show's faces: The story so far, The season in numbers |
| Games, the bell, my picture | The same corner |

## One Home (2026-12-25, branch `old-home-out`)

The older Home is out, with the row in Settings that went back to it, the TV guide's page, the lab it was drawn against (`/home/hub-stage`) and everything only they reached.

- **Whoever had put the older one back has this one,** from the first paint. `user_settings.hub` is read and written by nobody from this release, and dropped in a later one, with `champ_closed`
  (BACKLOG 985: a release's migration may only add, since the one before it runs on the same database for a while). An app left open since there were two can still say which it wants: it isn't refused, and nothing's kept.
  Taken back a release, whoever had the older one has it again: the column is as they left it.
- **Old addresses.** `?hub=` anything is Home. The TV guide's, `?page=guide&day=2`, is Home at that day of the week, and really is now: whoever had been to Home before was left at its top (it looked for the
  week before the page had measured itself). `?page=break` is the Games sheet, `?start=1` Start a game.
- **What only the older one had, and where it is now.** Previously on for a show you watch alone: the season's own bar opens the sheet everybody's faces do ("The story so far", "The season in numbers"), with a
  chevron to say so. A league out of season for somebody with no show: its line stands under the card, by their team's name ("Red Sox · MLB, back March 24").
- **Gone, on purpose:** the lines of who joined, added a show, started a game, planned a night or called BINGO (the last two reach the bell); closing the champions; Hide from guide; cards for leagues and the sheet
  of every score; a poster that says a show is getting ready (BACKLOG). How each of my sports games stands was already the league's.
- **A Home that can't be read says so.** With none kept on the phone it said "Loading" for good, asking again 26 times in 45 seconds: a part of the page made after the failure forgot it had failed.
- **Lighter.** A first Home sends a phone 1,922 KB where it was 1,960, 1,523 of them scripts (1,559), over the wire on Lighthouse's phone (`page-weight.js`, against 5.21 without this, the middle of five each); its first
  words are there as soon (1.55 s, 1.58), and so is all of it (14.1 s). Every other signed-in page is 19 KB lighter too (`page-scripts.js`).
- **The couch's read** still put together the older Home's list of news on every load: who joined, started, planned, called BINGO. 46 queries are 41 on the couch that plays the most, and it's no quicker there: they ran beside
  longer ones. On a couch with people and no games yet 25 are 20, and 0.39 s is 0.16 (`trips.js`, 16 ms a trip). What it sends keeps an empty `feed` for a page left open since (BACKLOG 985 takes it out).

### The first page

`src/new/hub/channels/first-page.tsx`, for whoever has nothing to fill the page: nobody here has said what they watch, or it's all out of season or over. It stands by itself, from Home's own parts, in this order, and
only what has something in it: no heading over nothing, no arrow that goes nowhere.

1. The same top as ever.
2. **Who's here with me,** where none of them shares what they watch (whoever does has a row further down): "Zoe, Max and Ivy, On the couch with you". A tap is the couch.
3. **The one thing to do** (`next-thing.tsx`, as it was): what do you watch, who with, or "The Amazing Race 39 is over. What are you watching next?". A sport's move that's due comes before it.
4. **Games of mine on a sport** that's out of season: what each is on, when, what I picked and how it went, a line each.
5. Each league's line. 6. **Finished,** three across, the rest a tap away. 7. On no couch, the two ways in: Games, Join a couch.
8. Then what's under every Home that has something in it: the week, each of us, my games, a number that surprises, the quiet foot.

Somebody brand new, on no couch, has 1, 3 and 7 and nothing else, as they always did.

**Somebody here for one game of somebody else's** has that game as their Home, as they have in season (docs/PLAN-ways-in.md): its name large, the two teams' halves with when, their side lit, "You said Red Sox
tomorrow", the way in, who's in it with them. In season the league's week has the game; out of it its own result does (`channels/one-game.ts`, and `lib/hub/sports.ts` `oneGameChannel`, tested by
`tests/hub-one-game.test.js`), so the page is one page. With a pick still to make, that's the bar, and the one yellow thing. Over and held it says only that it's over, by the clock, and offers the score. Two of them or more are lines on the first page, and nobody here for somebody
else's game is asked who they watch it with.

**Checked** by `check-first-page.js` (nineteen kinds of person, a phone of 412 by 760 and of 320; it signs people in by itself, so a built release will do) and looked at beside the release before, each kind and the
couch's own three on a copy of their data.

**The checks** that walked the older Home walk this one: a person's posters, doors and league lines are found through one place, `scripts/dev-test/home-ways.js`. `older-home.js` went with its last use. New:
`check-first-page.js`, `check-home-week.js` (was the TV guide's), `check-picks-from-game.js` (what was left of the cards'), `hub-films.js`; `check-hub-channels.js --only=everybody` is the switch's part, now that there's no switch.
