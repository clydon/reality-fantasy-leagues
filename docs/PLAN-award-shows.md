# PLAN: award shows

Written January 1, 2027, for the Golden Globes (Sunday, January 10, 7:30 PM Eastern; TVmaze's listing said 8), the Grammys (February 7) and the Oscars (March 14). **Settled** the same day: the ballot first; anybody on the couch can say who won, with Undo; one page as the first voice, a second to settle it; points, favorites and which games from `games.md` (section 6). A and B are being built on `awards-build`.
Read from `rfl-awards` at 6d3cc0820. Paths are in that folder. BACKLOG 1089 is the ask.

**How sure each thing is.** *Ran*: I ran the app's own code, or read the real page. Everything else is from reading the code. I had no copy of the live site's award shows (the local copy has none), so whether anybody has already added one is unknown.

**Sizes.** S: one or two files. M: several files and one screen. L: a new part of the engine, or several screens.

## The short of it

1. An award show gets a kind of its own, `awards`, and a store of its own: awards, nominees, what each source said, and who's been told what. It's known by having awards with nominees, never by what it's about: films, music, games, theater and television are all one thing here.
2. **Anybody can add one with our question and a paste, free, as any show.** That's the way in that always works. Our bot asks the same question by itself, and a program reads the ceremony's own page where there is one.
3. The first game is a ballot. It stands on "What happens next?", which already takes one pick a question, pays each question its own points, and allows two right answers.
4. Your place inside the night is **the set of awards you've been told**, not a number: nobody knows the running order.
5. For January 10: **Pick the winners**, filled in before the show and locked whole at its start, with each winner covered until you tap it. A long shot is worth more, and the favorite's marked.

## 1. What happens today, January 10

| Step | What happens | Where |
|---|---|---|
| Home, Tonight | The Globes should have a poster: TVmaze calls them an "Award Show" at weight 95, and 85 is enough. (The Actor Awards are at 78: they need TMDB's popularity to get in.) | `src/lib/game/tv-picks.ts:67` |
| Added | It becomes kind `talk`, with Saturday Night Live and panel shows. Season 2027, one episode. | `src/lib/game/listing.ts:97,108` |
| Its people | Everybody TVmaze lists for the whole show, which is past hosts: 14 for the Globes, 64 for the Oscars (40 at most are kept). They're saved as this year's cast. No nominee is anywhere. | `src/lib/server/make-game.ts:330` |
| Its rulebook | Our bot writes one, starting from Saturday Night Live's. | `src/lib/game/make-game.ts` (`BY_KIND`, `templateFor`) |
| Start a game | 40 of its 61 kinds pass its check; 11 of the 40 are about who goes home. Drafts are of past hosts. Nothing asks who wins an award. | `start-gallery/index.js:553`; *ran*, with Saturday Night Live's rulebook standing in, 4 people |
| What happens next? | "Does somebody cry?", "Does somebody fall over?", "Does an animal turn up?", "Does somebody sing?", "Do two people kiss?" | `story-shapes.ts:283`; *ran* |
| Watch along | Reactions, chat and the clock work. Polls are a talk show's: "Laughed out loud yet?" | `night-polls.ts:141` |
| Afterward | Nothing knows who won anything. | |

**Where the code and the papers disagree** (the code's right)
- BACKLOG 1089 says "nothing fits". Start a game's check passes 40 kinds.
- `rulebook-fits.js:73,106` gives a talk show only Bingo and Calls, "all season". Start a game doesn't go by it, and one night has no season.
- PLAN-show-nights has the award poll in its table ("Who deserves it?", line 84). Its own line 220, and the code, say no show gets it yet.

## 2. Its own kind

`awards`: one night, a list of awards, somebody wins each, nobody leaves.

- **Database:** `shows.kind` takes `awards` (migration 0564, with 0563 for the store). **A rulebook's kind doesn't change** (as built): an award show's is the app's own "awards night" shape, which is a `talk` rulebook already, so every editor, question and check of another show's rulebook is left alone.
- **How it's known:** TVmaze's type "Award Show", or a variety show named awards or honors (`HONORS` in `tv-picks.ts` already reads that). Never a show's name.
- **Its rulebook is written by our program, not our bot.** It's the same for all of them: one segment ("Awards", decided by a vote), people called "nominees", no ways out. So adding one costs no ask. Its moments are two: "Wins an award" and "Wins one of the big ones", both answered from the winners. Section 6 says why.
- **About 30 places branch on `talk`.** Each needs a yes or no for `awards`. The ones that matter first:

| Place | For awards |
|---|---|
| `make-game.ts:330` (past hosts as the cast) | never |
| `season-fill.ts:53,61` (getting it ready) | rules: at once. Cast: skipped. A new step: "Finding the nominees" |
| `start-gallery/index.js` galleryFor | a game plays only if it reads awards; the rest is off, with why |
| `story-shapes.ts` fiveOf | its own list, later. Until then "What happens next?" is off |
| `night-polls.ts:141` | "Who deserves it?", then "Did they get it right?" |
| `question-choices.ts:50,56` | its results are real and published |
| `hub/next-thing.ts:32`, `welcome/first-game.tsx:31` | may be suggested, once it has nominees |

- **What screens call things.** The night is the show's own name, never "Episode 1" (`show-words.ts` already takes names for episodes). "2027", never "Season 2027". People are "Nominees". The Episodes tab is "Awards".
- **Shows already in as `talk`.** On the next daily listings read, one TVmaze calls an Award Show moves over, and its cast of past hosts goes, *if no game is running on it*. One with a game stays as it is until the game ends. Count them on the live site first.

## 3. Awards and nominees

### Where they live

| Table | Holds |
|---|---|
| `season_awards` | season, key, name, short name, order, `big`, `on_tv` (unknown allowed), the winner's keys (two for a tie), how settled (`standing`, `final`, `void`), when it was given |
| `award_nominees` | award, key, name (anything with a name: a person, film, show, song, album, game, podcast, play), "for" what, who made it, which fact card is theirs and which is their film's, the scene to play, `in`, `out` or `ask` (waiting for a person) |
| `award_facts` | one card a person or a thing, shared by every award show: picture, trailer, known from, who's in it, where to watch, its links, and when it was fetched |
| `award_reads` | season and source: which page, when it was last read, how it went, when to ask again |
| `award_voices` | award, who says so (a page, our bot, a paste, a couch's tap), the winner's keys, when |
| `award_told` | person, award |

One film is one fact card, whatever it's up for: that's what makes "also up for" work. In this year's Globes *The Odyssey* comes up eight times.

### How they get in

**The way in that always works: our question, and a paste.** Free, for any award show there is, on the show's own page, as any show's cast is today. ChatGPT answers with the whole list and it's pasted back once. With our bot on, the same question is asked by itself. The questions are written out whole for the 2026 Oscars, ready to try: `ask-nominees.txt` and `ask-winners.txt` beside this file. They come from `src/lib/game/awards/ask.js`.

| The nominees' question asks for | |
|---|---|
| The awards | the one everybody waits for first; five to eight marked as the big ones; given on TV, before it, or nobody says |
| Each nominee | the name, what it's for, a song's or album's artist, and for an actor one official scene on YouTube |
| The night | day, hour, channel |
| Not out yet | it says so, with the day they will be |

**Four smaller questions of their own,** asked by our bot once the nominees are in, and never of anybody pasting (`award-asks.ts`; migrations 0566 and 0569), behind anything somebody's waiting for. A big ceremony is eight or nine asks over a few hours, and one added the same day works with none of them:

| | |
|---|---|
| **How likely** | every nominee, out of 100, by codes, from critics' predictions printed before the night. Never a bookmaker's or a betting market's. Shown as points, never as a percentage (section 6). Inside the nominees' question it came back empty every time; by itself it came back whole. Three tries at most. Until it's in, or with no bot, every pick's a point. **Settled once somebody's picked:** what a pick's worth never moves after that |
| **The short words** | an award's name in two or three words, what it's for and how widely it's known; the one thing most people know somebody from; who sings a song from a film (one name or two; with more it's its writers, and nobody's shown). By codes, 110 at a time. *Tried:* 28 awards of 28 and 99 people of 99 |
| **A line on each film and show** | who it's about and what makes it different from any other, sixteen at a time, each searched for. Asked with everything else it came back with lines that fit a hundred films. "—" is a good answer, and a line that says nothing is dropped (`saysNothing`): the card says what it is without one. Nothing that's happened in a show since it began: a line on one in its second year gave a death away. A dash is asked once more a week later, and never again. Stand-up isn't asked about. *Tried* on the 74 films and shows at the 2027 Golden Globes: 72 lines, 2 dashes |
| **What time it starts** | three days before and again that day. The listing and the answer can disagree: **the earlier one is when picks lock**. Never more than three hours earlier, never over a time a person set, and never once it's begun |

*The code doesn't already ask how likely anything is, out of 100.* I looked for it: "What happens next?" pays by how many choices there are, and sports' odds are worked out from scores. This is the first.

**How long the answer is.** *Ran*, on the files of past ceremonies, written out as the question asks and read back whole:

| | Characters |
|---|---|
| Oscars, 24 awards, 125 nominees | about 10,000 |
| Globes, 28 awards, 170 nominees | about 15,000 |
| Emmys, 19 awards | about 10,000 |
| Grammys, the 9 awards on file | about 4,500; 20 would be about 10,000 |

So **one paste holds a whole ceremony.** The Grammys' 95 are too many: over 30 awards, it gives the 20 people care about most, every one that's on TV among them, and only names the rest. The app takes 200,000 characters, so the limit is how much ChatGPT will write at once. That hasn't been tried.

**The second voice: the ceremony's page on Wikipedia, read by a program.** Where it has the nominees, nobody has to ask anything. *Ran* on thirteen ceremonies' pages with no show named in the code:

| | |
|---|---|
| Globes 2027 | 28 awards, 170 nominees |
| Oscars 2026 | 24 awards, 125 nominees, every winner right, the tie in Live Action Short too |
| Globes 2026, Emmys, Tonys, and the 9 Grammys on file | every award, nominee and winner the same as the files |
| Grammys 2027, MTV's, country music's, the Actor Awards, the Game Awards | read whole; nothing to check them against |
| Oscars 2027 | nothing yet: nominations are January 21 |

Its page is found by the night's own name, and kept only if its date is the airdate. Terms: facts, with a credit and a link.

**What only the pasted answer has, on an award the page has too, waits for a person:** it's likelier made up than missed. What's only on the page goes in.
**Third, later:** the show's own site, where a program may read it (goldenglobes.com; its terms are unread).

### Adding one, step by step

| Step | For an award show |
|---|---|
| How it's played | written by our program at once. Nobody's asked |
| What counts | not asked: a pick's worth comes from how likely it was |
| Who's in it | not asked. It has no cast, and never past hosts |
| What happened in each episode | not asked |
| **Finding the nominees** | the one step: the page first, which takes seconds. Then our question, by our bot or a paste, **even where the page had the list**: only it knows which awards are the big ones, and what order people care about them in. How likely each is comes after, in a question of its own. It's merged in, and the picks can start before it's back |

**Added before there are nominees.** It's set up at once and says "The nominees haven't been announced yet", with the day when it's known. Who notices when they're out:

| | |
|---|---|
| With a page | the app reads it every day, free, for everybody |
| With Autopilot, no page | our bot asks again on the day they said, or every three days, as it does now for a cast nobody's announced |
| Without, no page | on the day they said, the show's page offers the question again to whoever opens it. **Nobody's told.** One notice, "The nominees are out", would fix it: worth having once there are notices for award shows |

**The winners' question,** once the night's over and something's still missing. Its answer is a link to tap, so nobody reads who won on the way. Each nominee has a code of their own, listed by the alphabet; a code that's one letter out is nobody, never somebody else. What it can't find it leaves out, and that award stays open. Two codes from one award is a tie. The link is about 145 characters for the Oscars and about 430 for 95 awards (ChatGPT once refused 3,150).
**By hand:** anybody watching taps the winner's face. At once, with Undo (section 4).

### What a nominee knows about itself

Fetched free by a program once the list is in, one thing at a time. A nominee without any is their name on a plain tile.

| | From | |
|---|---|---|
| Picture, trailer, who's in it, one line on it | TMDB, by number, never by name alone when there's a number | credit TMDB |
| What you know them from | TMDB: their best-known parts, tonight's own left out, no talk shows | |
| Where to watch | TMDB, from JustWatch | **JustWatch credited right beside it** |
| IMDb | the link only | |
| What else they're up for | ours already | |
| A song's or album's cover, 30 seconds of it, a link | Apple's public search, 20 asks a minute at most | Apple's terms: a link to its store beside it, "provided courtesy of iTunes", played and never kept, and never as entertainment on its own. **A music quiz built on them wouldn't be allowed** |
| Games | nothing yet | IGDB is the one to use: free, may be kept, shown with its name; a site that earns money asks them first. It needs an account of the user's. Steam's published terms cover players' own data; the address that gives a game's store page isn't in them |

Kept six months at most, as TMDB says; the app asks again at five. TMDB needs a licence before anything's charged for.

**Only where it's sure.** Found by name, a film or a show has to have that title (or go on from it after a mark), have been on in the year or so before, and have whoever's up for an award for it in its credits. Where the page names who made it and the credits name none of them, it's another film of that name; so is one that came out after the night. An album or a song needs its artist, a podcast its very name. Two names never get one person's face: their film's picture is both of theirs. Anything less is a name on a plain tile, which looks fine. *Ran* on real answers (`scripts/dev-test/award-pictures.js`): the 2027 Golden Globes' 170 rows, every picture the right one, and the seven with none of their own (four pairs, a group, somebody with no photo there, and a song) have their film's; last year's Oscars' 125, all right, the short films with them.

**"Not this one".** On every picture, at the desk: the next of its own comes in its place, then none, for everybody and in every award show it's in, and asking TMDB again doesn't bring it back. A person looks through them before an award show goes up. "That's somebody else" takes the whole card off one nominee. *As built*, migration 0568.

**A scene for an actor.** TMDB lists studio scenes for nearly every film with an acting nominee, but surely *theirs* for only 5 to 9 of 20 at the last three Oscars, and 8 to 11 of 84 at the Globes (the coordinator's count). So our question asks for one too. The app checks every link before it's used, by YouTube's own free address for it:
- it's there, and may be played in a page;
- its title names the person, their character or the film;
- who put it up is kept and shown;
- never a title with won, wins, speech, accepts or interview in it.

What doesn't pass falls back to the trailer. It's settled before the night and then left alone, so nothing on it can give a winner away.

### What checks them
2 to 15 nominees an award; no nominee twice in one. People nominated together are one nominee with every name in it, whichever order a source gives them in. Two lists are matched by who's nominated first and by name second, since "Best Actress" and "Actress in a Leading Role" are one award. A nominee goes out only when everybody who had it has dropped it, and never on a page that reads short. An award with something wrong is left off the ballot and marked for the desk; it doesn't hold up the rest.

### When a nominee changes
- Renamed: the same key, so picks stand.
- Out before the show: whoever picked them is told once, and that award's open for them again.
- Out after it began, or the award dropped: it counts for nobody. The app has the words: "it doesn't count either way".

## 4. Winners on the night

**What's there.** Community scoring holds a tap back until each person's own clock is 30 seconds past it (`live-results.ts`, `LATE_MS`). But it needs a cast, and it's only a draft score for one couch. "What happens next?" keeps what people say and settles on it, but only from somebody who has marked the episode seen (`story.ts`, mustHaveSeen). Our bot looks things up the next morning, for a season with a rulebook and a cast (`watched-results.ts`).

**What last year's Globes show.** *Ran:* I read all 179 edits made to last year's page during the show.
- All 28 winners went up during the night, the first 15 minutes after the start.
- **Two awards had a wrong winner for a while.** Stand-up had the wrong name for 11 minutes, then none for 31, then the right one. Box office was wrong for about two minutes.
- Other edits emptied an award for up to 10 minutes. In 21 of the 179, my reader couldn't make out the usual 28.
- *Ran again* through the app's own reader, once a minute as it will be on the night: every one of 262 reads made sense, and all 28 winners were right at the end. Stand-up's wrong winner stood for **42 minutes**, since a page that empties says nothing. The second voice is what catches it: one tap on a couch, or the show's own site.
- How far it runs behind the broadcast I can't say: I don't know when each was read out.

So one page isn't enough, and neither is waiting 10 minutes. A betting market's feed isn't a source for winners either: section 7.

**The rule**

| Who says so | What it does |
|---|---|
| Somebody on your couch taps the winner | Counts for your couch at once, with Undo |
| One page, the same single winner on two reads a minute apart | Counts for everybody, marked "one source so far" |
| Two voices agree (two pages; a page and a couch; two couches) | Settled |
| They differ | The latest counts, and both are shown to whoever's been told. Our bot is asked about that award only, in the morning |
| A page loses its winner, or doesn't read | Nothing changes. Silence is never a correction |
| A public room | One stranger isn't enough: the rooms' own rule (`enoughOf`, `rooms/src/protocol.ts`) |

- **A tie:** two winners in one award, both right, each pays whole. Already how answers are kept (`game-spec/answers.js`, seeVerdict).
- **Given before the broadcast:** in the list as "Given out earlier". Its pick locks when those begin, or with the show if that isn't known. Where it isn't known, somebody could look one up first, so leave those out of the score.
- **Putting one right:** points are worked out from the answers each time, so a corrected winner corrects them. Only people who'd been told the wrong one hear.
- **The reader** runs each minute from the start until every award has a winner, or an hour past the end. It runs inside our own server, as Reddit's reader for public rooms does (`src/instrumentation.ts`, `lobby-reddit.ts`). One reader for everybody, and no AI.

## 5. Your place is a set of awards

The app keeps one number: how many episodes you've seen (`guard.ts`, seenThrough). An award show is one episode, so until you say you've seen it, nothing says who won. That's safe, and silent all night for somebody watching live.

**The new part, `award_told`.** You're told an award when you tap it open, when your watch along's clock passes the moment it was given, or when you mark the show seen, which tells you all of them.

| Where | Today | Needed |
|---|---|---|
| Home, results notices, recaps | By episode: silent until you've seen it | Nothing. They stay that way |
| Watch along: chat, reactions, Reddit | By your own clock | Nothing |
| The couch's Chat, outside the watch along | By episode, never by award | A line typed during the show is held as about that night |
| A game's score | The whole night at once | Graded over the awards you've been told |
| Everybody's table | The same | Everybody's picks, over *your* awards. It never hints that a friend's been told more |
| Its own page | Nothing there | Every award covered till told |
| Kept cards for Home and the Games tab (`cards.ts`) | Kept by episode mark | Leave them by episode. During the show they say "On now", never a score |

**The moment an award was given** is the earliest live tap's. With none, it's when our reader first saw it. That's after the real moment, so a winner can be held back too long, never let out too soon.

## 6. The games

From `games.md` beside this file: about 30 kinds of game run over 19 real ceremonies with made-up people, and two nights played by hand. What it found, in one line: the favorite wins four times in five, so on a plain ballot whoever's read the odds wins 98 times in 100. Two things fix most of that: **a long shot is worth more, and everybody's shown who the favorite is.** The user weighed that against what people expect of a ballot, and it's the choice, not the rule.

One seam does most of the work in the app. `serverFacts` (`answer-points.ts:369`) is where a game's grade gets its questions' answers. Give it a twin of `storyKeyFor` that reads awards, and storing picks, grading, standings and bots work as they do now.

### January's: Pick the winners

"Pick who wins each award. Most right wins." The user's yes, January 1: most right wins, with "Long shots pay more" a choice for whoever starts it, and the favorite said only at the results. The screens: [award-shows-spec.md](design-round/award-shows-spec.md), built in `src/new/show/ballot/`; starting one, `src/new/start/winners.tsx`.

| | Most right wins (unless somebody says) | Long shots pay more |
|---|---|---|
| Worth | a point each | 1 divided by the chance, rounded, from 1 to 10. Shown as points, never as a percentage. Being off by 15 hardly changes who wins |
| Before the show, about who's likely | nothing: no number, no Favorite, and it isn't sent to a phone | the points on each, and Favorite on the likeliest where they're at 40 in 100 or more |
| Offered | always | only where somebody's said how likely its nominees are |

In both:

| | |
|---|---|
| One you leave | **we guess it for you,** if you've picked any. The whole rule is under this table |
| At the results | each winner, as it's uncovered: "The favorite", or "An upset" and who was. At the end, under the table: how many of the favorites won, and who beat them. Nothing where nobody was at 40, or nobody's chances are known |
| Order | the awards people have heard of first |
| A tie at the award | both are right, and each pays whole |
| Level at the end | the last award that told them apart settles it, and it says so: "Best Picture settled it". The same picks all the way share the win. **No tie question** |
| Closes | whole, at the start of the show. Played live it's always strict, whatever its setting says (`GhostLogic.pace`), so nothing of it stays open "until you watch", and the start is the schedule's as it is now |

**An award you leave is guessed by how likely each nominee is** (the coordinator, January 1; it replaces "goes to the favorite", which replaced "a missed one is a zero"). One person and one award at a time, by the draw the bots pick with, so two people who leave the same one needn't get the same guess. With no chances known any of them is as likely.

**It's drawn more loosely than the chances** (the coordinator, January 1): each to the power 0.6 (`LOOSELY` in `awards/ballot.js`), so stopping at five never wins more than its share against people who pick all of it by names. Measured with the app's own draw, 24,000 nights a size over four real ceremonies and made-up people: stopping at five gets 11.4 of 24 right, picking all of them by names 12.9. Among six it wins 10 nights in 100 (7 to 13 by ceremony; even is 17), among twelve 5 (4 to 7; even is 8). Being within half a point as well can't be had: that takes about 0.75, where it wins more than its share. A bot's picks are the same draw, so a bot is a little worse than somebody who goes by names.
- It's there from your first pick, marked as ours, and yours to change till picks close.
- Picked nothing: you aren't playing that ballot. No guesses, no points and no place.
- Who's level goes by what each had, guesses included. "The same as yours", where two part, who's with you, and who had an upset go by what each of you picked.
- Nothing guessed is written down: `withLeft` (`awards/ballot.js`) works it out as it's read. The page has `pick`, `guess` and `left` apart, and who left an award (`leftOn`), which is only said once picks have closed.
- **Beside the shows' games' guess (0570, `StateLogic.GuessLogic`, `server/guesses.ts`):** the same words ("We guessed", "our guess"), and never both on one game: a ballot's question isn't one of theirs (`Spec.guessable`, tested). Their column marks a whole answer as ours, and a ballot's answer is one row with every award in it, most of them part yours and part ours, so the column can't say which. Its guess is worked out the same way each time instead.
- At your own pace, after the night, an award closes as you're told it.
- The rules also have `left: "favorite"`, which no screen offers.

How each place reads it: the count by a name (`picked`) is their own picks, with `left` beside it; "N of M right" counts the guesses, as the points do; What's due is done at one pick; a bot picks every award, so it leaves none; the app's general table, which has everybody in the game, keeps somebody with no picks last at 0, and the ballot's own pages leave them off.

**Who was likely never reaches a phone early.** The server says `favorite` only inside an award's `won`, and `favorites` only once it's over for whoever's asking. `tests/award-page.test.js` turns the chances upside down and asks for the same page; `scripts/dev-test/ballot-pages.js` reads everything a browser is sent.

**A nominee's worth is fixed when the show starts.** Until then a better answer can move it. After that nothing does, or a pick would be worth something else than what it said.

### After it, in this order

| | Game | Its name in the app | What it needs | Piece |
|---|---|---|---|---|
| 1 | We deal you films; yours win, you score. The most nominated round first | **Out of a hat** | films as the people (shows at the Emmys, artists at the Grammys). Nothing for anybody to choose | G |
| 2 | Five films for $100, a point for every award they win | **Salary cap** | the same, and prices: a film's chances added up over its awards, the highest $60, the rest in proportion, $2 at least. Not offered without chances | G |
| 3 | Take turns choosing | **Draft** | the same. Six people at most | G |
| 4 | Five you're sure of, surest first: 5, 4, 3, 2, 1 | **Confidence picks** | a pick that says which award as well as who. In place of a short ballot and of ranking them all | I |
| 5 | Bet on any award until it's given out | **Betting pool** | a stake per award, paid by the chance; half of what you have at most on one. Not offered without chances | K |
| 6 | Five films: guess how many each wins | How many will it win? | a number for an answer. Not at the Grammys | I |
| 7 | Name five favorites who'll lose; two right and you all win | **All together** | only who the favorite is | J |
| 8 | What will most of you say? | **Read each other** | its own questions about the night; four people or more | H |
| 9 | Questions about the night | **What happens next?** | only what the list of winners can settle, and when it ends | H |
| | | **Bingo, Take a sip** | an award night's cards | H |

1, 2 and 3 are one game once the show starts, so they're never offered side by side.

**Out of a hat: built (January 1)** (`awards/hat.js`; `scripts/dev-test/award-hat.js` measures it). Two to thirty people. A film is in the hat once, with every award it or anybody in it is up for, and a win is a point to everybody who holds it. Every film up for a big award is somebody's. Up to eight films each, five at least. The deal tries thousands of swaps against 500 made-up nights until everybody's chance of coming first is as near to even as it gets, and nobody's left with only long shots where that can be helped. The night's biggest film is shared: one of 2 people has it, 3 of 6, 6 of 12.

How even, over 19 real ceremonies, dealt 12 times each and each night played 1,500 times. In 100 nights:

| People | The best hand wins | The worst | Even is | Ends with nothing |
|---|---|---|---|---|
| 2 | 55 | 45 | 50 | 0 to 1 |
| 6 | 23 | 11 | 17 | 0 to 1 (Grammys 5) |
| 12 | 15 | 4 | 8 | 0 to 1 (Grammys 5) |
| 30 | 8 | 1 | 3 | 0 to 1 (Grammys 5) |

Dealt by plain chance, the best hand wins 82, 67 and 59 at two, six and twelve. With nobody's chances known it's 66, 36 and 27, so it's better not offered without them. These nights are made with the same numbers the deal is, so real ones will be a little less even.

**How it's kept.** The game is a ballot's question with `films: "hat"` on it, and who has what is one answer each, `{ films, from? }` (`src/lib/server/award-hands.ts`). Somebody in it presses Deal; or nobody does, and the next read after the show starts deals. Once dealt it stays. Whoever comes in after that is given theirs by the write that seats them, and after the start `from` says when, so what was given out before then isn't their point. An award's "pick" is whichever nominee their films have there, so points, who's level, what's told and when are the ballot's own.

**What it shows.** Who has which, to everybody in it, and the favorites from the start. Nothing about a winner until that award's uncovered, as on a ballot. Its pages are `src/new/show/ballot/films/`; the salary cap and the draft are two more ways onto the same pages (`films: "cap"`, `"draft"`).

**Offered** in Start a game at an award show whose nominees are films or shows and have chances. Not at a music night, and not where nobody's chances are known.

**Trying it:** `scripts/dev-test/ballot-copy.js game --way=hat [--dealt=1]`, then `ballot-pages.js --films=1`, scenes `hatstart`, `deal`, `films`, `filmnight`, `filmend`.

Where the app already has the game, its name stays, with a line of its own for the night.

**Dropped:** the short ballot, as they come, ranking them all, three misses, longest run, head to head, the season's one table as a game, nominations morning. In place of the season's table, it says "you've won two of three" somewhere.
"Will win, should win" isn't a game either: the poll "Who deserves it?" is the should. What's missing is one page at the end, who your couch gave its awards to beside who got them.
**As built (January 1; its pages are `src/new/show/ballot/`, the guest's door `src/new/welcome/ballot-door.tsx`):** the ballot's page gives each award's `deserved` and the couch's own list (`couchAwards`); `do: "deserved"` on `/api/seasons/<id>/ballot` says it; `?with=<seat>` is you and one friend, and where you part. Nobody's choice is told to somebody who hasn't been told that winner or hasn't said their own; until then it's only how many have said. It's asked only after the winner's been opened, and it never moves a point. An award is the couch's when two of you have said (one, if you're the only one with an account).

**An award that stays open until it's given out** comes with piece F. Friends need nothing more. **In a public room a pick counts only if it was in ten minutes before the app heard the winner:** the app hears late, and somebody could have heard first. A pick already carries when it was made.

## 6b. At a party, on paper, and for anybody

The user, January 1: "Lots of online resource of 'Oscar ballots' for party prediction games. We kinda want ours to have that game mode of that essence but better." (Note 1231.) The ballot's rules don't change. This is how people get to it. From reading the code; nothing here was run.

**As built (January 1), with no screen yet:** `/api/seasons/<id>/ballot` is the page and everything done on it (`server/ballot.ts`), `/ballot/people` somebody with no phone, and `/api/games/join` takes `action: "name"` from somebody signed out (`server/game-guest.ts`; migration 0567). What they hold to:
- a friend's pick shows once you've made your own on that award, or once picks have closed; how many have picked always shows;
- nobody's told a winner but by a tap of their own: a clock going past one only says there's a winner to open;
- "That's wrong" covers it again for everybody on that couch;
- a guest's "who won" is on their own screen till two agree without them;
- a game that starts within a day has 25 places of its own for people with only a name, so the eleventh guest on one Wi-Fi gets in.

### A party's way in: small, in piece C

**The guests join the host's own game, by its own link.** A friends' lobby (four letters, 25 people, no account, live since 5.60) would nearly do, but it's a second table: the host's couch would be on one and the kitchen on the other. A game's link puts everybody on one, and most of it is there:

| Step | There now | Missing |
|---|---|---|
| The host shows a code | Send it has the link as a code for a camera (`couch/ready/send-it.tsx`, `lib/qr.ts`) | The ballot's own page needs it one tap away, large enough to hold up across a room |
| The guest scans it | `/join/T4KW9P` opens the game and says nothing of the couch | |
| They type a name | An account from only a name is built and live, for a watch along's letters (`guest-account.ts`, `welcome/you.tsx` YouRow) | **A game's link asks for a username and a password.** It should take a name, as the letters do. It was planned (PLAN-ways-in, slice 3) and never built |
| They pick | A seat in the game is all a ballot needs | |
| Twelve on one Wi-Fi | **Ten new accounts an hour from one connection. The eleventh guest is turned away.** (`sign-ups.ts`) | By a game's link, count by the game as well: up to 25 on one that starts within a day |

- **Away for an hour:** they're still in. The phone stays signed in 60 days, and their picks are saved as they tap. Two ways to lose it: a private window, and a link opened inside another app's own browser, which forgets. A camera opens the phone's real one.
- **Late:** picks close for everybody at the start. Somebody who scans at 8:10 is told "Picks closed at 8:00" and can look on. With a lock per award (piece F) they play from the next award.
- **The next day:** Home is that one game, and how they did. It asks once for a password, "so you can get in on another phone". Without one it goes on working on that phone. They're on nobody's couch until somebody asks them.
- **What they may do:** once they've a seat in a game they're a person like any other, by the rule that's live (`guests.ts`). One thing is narrower: **who won, said by somebody who isn't on the couch, counts for their own screen and never settles it.**

**Size: S.** The name in place of a password, the count by game, the code on the ballot's page. The drawing decides where the code sits.

### Somebody with no phone: small, in piece C

"Add somebody here": a name, then the ballot with their name over it, on the host's phone. They stand in the table with everybody.

- **It's a seat with no account on it.** The app has those already, and picks are kept by seat and not by account (`game_answers`), so grading and the table need nothing. Only the door does: saving picks asks for your own seat today (`answers.ts`).
- **Whose it is:** whoever added them. Only that person changes the picks or takes the seat away, until the start. After it, nobody does. Whoever runs the game can take it out, as they can anybody.
- **Theirs later:** the game's invite can already hand over a seat nobody holds, points and all, if they want it on a phone of their own.
- **Ten of them, to win?** Each stands by itself, so ten ballots are ten chances at first place. Three things hold it: it says "on Riley's phone" beside the name from the moment it's added, everybody sees it, and nobody may add more than five. They count for nobody's record. That's enough among friends. A public room never has it.

**Size: S.**

### The ballot anybody can fill in: piece M, for the Oscars

People look for a printable Oscar ballot every year. Ours is a page that opens straight onto it.

1. **Open it and pick.** No name, no account, nothing asked. The picks are kept on that phone alone. Our server hands out the awards and nominees as one small file, the same for everybody, and is told nothing.
2. **Send it.** Now it asks for a name, and makes a game of it with those picks already in. The link is that game's, so friends arrive by the party's way in above and their picks land beside yours. That part is all piece C's.
3. **Print it.** One sheet of letter paper in black: every award, a box by each nominee, a line for a name, and the code. With a game behind it the code joins that game, and the host can copy a paper ballot in by "Add somebody here". No pictures on paper: it saves ink, and TMDB's pictures aren't ours to hand out as prints.

| | Size |
|---|---|
| The page, its file, picks kept on the phone | M |
| The printed sheet (24 awards and 125 nominees on one page, or the awards people know and "all of them" on two) | S |
| Send it, with the picks carried in | S, on top of C |

**When.** The nominees come out January 21. A new page takes a while to turn up in a search, so it should be up within days of that and not in March. So it stands beside February's pieces, though it's for March.

**What somebody trying to spoil it could do**

| | What stops it |
|---|---|
| Put a winner on it after the show | Nothing typed there is ever shown to anybody else. The page never says who won. It says the show's over, with "See who won" to tap |
| Make thousands of ballots | Until it's sent, there's nothing of it on our server. Sending makes an account, and those are held to ten an hour from one connection, and past a hundred in a day a new one waits for us |
| Post their game's link where anybody finds it | It fills at 25 and closes at the start. Whoever runs it can take people out and has to be able to change the link, which a game's can't do yet: that goes in this piece |
| A foul name | The filter every name goes through |
| Try codes till one works | Six letters, about a billion of them. Wrong tries are counted for a lobby's four letters and not for a game's link (`game-invites.ts`). With public links about, count them there too |
| Vote a lie about who won | Only the couch's word and our sources count (section 4) |

**Its words.** The show's name is there to say what the ballot's for, and nowhere else: "A ballot for the 99th Academy Awards". No logo, no statuette, nothing like "official", and our usual line: not connected with the show or its network.

## 7. Chances: where they come from

**Not from a betting market, for chances or for winners.** Kalshi's terms forbid storing or sharing its prices, and others' are likely the same. Nothing in this plan reads one.

| Source | What it's good for | What to say of it |
|---|---|---|
| **Critics' predictions, printed before the night,** read by ChatGPT, in a question of its own | what a pick is worth, and the favorite. January's | "What most critics we read expect." Points, never a percentage |
| **The people playing** | "9 of you picked her", once picks are closed | True, and free |
| **Nothing** | a point each. Still plays, but whoever follows it all wins | |

Bots pick at random now (`bot-logic.js`, the `see` block). On a ballot they'd get one in six. They pick by the chances instead: the favorite a little less often than it's likely, as a guess for somebody is.

## 8. Screens

From `docs/UI-REVIEW-MAP.md`. Each is drawn at 390 first.

| Screen | Change | When |
|---|---|---|
| The ballot | New. One award at a time, big faces or posters, then the list of all of them. Six choices, once eight | Jan 10 |
| The ballot, during and after | The same list: covered, then the winner with your pick beside it, and your count so far | Jan 10 |
| Start a game | Only what plays. The ballot first and large | Jan 10 |
| Its page (Tonight) | The show's name and hour; "Make your picks"; no Episode 1, no cast of hosts | Jan 10, plain |
| Games tab | The ballot's card: picks made before, "On now" during, the table after | Jan 10 |
| Watch along | Tap who won; what's been given; an award opens as your clock reaches it | Feb 7 |
| Awards tab, a nominee's card | Every award and its nominees; a film and everything it's up for | Feb 7 |
| The reveal | The winners in the order given; who did best | Feb 7 |
| Notices | "Picks close in an hour." Never a winner | Feb 7 |

## 9. The awards season as one thing

Not a game: the same person would win every night. It's a line somewhere, "you've won two of three", read from finished ballots. After February 7, when there are two to count.

## 10. The build, in order

| | Piece | Size | Needs |
|---|---|---|---|
| A | **The store and the ways in:** the tables, our question and the paste, our bot with the same one, the page's reader beside them, the checks, putting one right from the desk | M | |
| B | **Its own kind:** the migration, the written rulebook, no past hosts, only what plays offered | M | |
| C | **The ballot:** the awards key, the page, what a pick's worth, who's level, locked at the start. **With a party's way in and somebody with no phone** (6b), both small | M, and S + S | A, B |
| D | **Winners:** the minute reader, a person's tap, covered until tapped, the table over what you've been told | M | C |
| E | **What a nominee knows about itself:** picture, trailer or scene, known from, where to watch, a song's cover. The ballot's page is made of it | M | A |
| | **January 10 is A to E** | | |
| F | The lock per award, and the watch along: tap who won, told by your clock. The ten minutes for public rooms | L | D |
| G | **Films as the people** (shows, artists): dealt, then Salary cap, then the Draft. **Straight after D.** If A to E are in by about January 6, dealt is tried for the 10th | M | D |
| H | The night's own questions, Read each other's, bingo and sip cards, the award poll | S | B |
| | **February 7 is F to H.** The Grammys give out about 95 awards and show about a dozen, so `on_tv` and "given out earlier" have to work by then | | |
| I | Confidence picks; How many will it win? | M each | F |
| J | All together, against the favorites | M | D |
| K | Betting pool | L | F |
| L | "You've won two of three" | S | two ballots played |
| M | **The ballot anybody can fill in:** a page with no account, sent or printed (6b). Up soon after January 21, when the Oscars' nominees are out | M | C |
| | **March 14 is I to M,** as far as the games the user picks | | |

**Rehearse on a real night.** Wikipedia keeps every edit with its time, so last year's Globes can be played back minute by minute, wrong winners included. That tests D without waiting for January 10.

### January 10

**The floor: A, B and C.** The party's way in is the first thing to leave out of C if it's short of time, and somebody with no phone the second: until then a guest makes an account with a username and a password.
 If D doesn't make it, C is still a whole game: everybody picks before the show, the winners go in by paste or the next morning's read, and you see how you did once you say you've seen it. The locking, grading and table for that are live now.
**Likely:** D.
**Not in time:** a lock per award, bets, drafts, the watch along's part, public rooms.

**What could stop it**
1. **The design.** The ballot's page has to be drawn, shown and answered before it's built. That's the longest wait.
2. **"What happens next?" was made for five short questions.** Several places count on five (`game-board.ts:283`, `game-steps.ts:40`, `glance.ts:169`, `first-night.ts:21`), and saying what happened takes 20 at a time. Each is a screen that can look wrong.
3. **Somebody who starts late.** Live, their picks close at its start with everybody's. In a game at their own pace they'd close by their own mark, so they could pick after winners are public. **As built:** a ballot started before the show is always live, whatever pace was asked. One started after the night is at each person's own pace, and it's offered (the coordinator, January 1): for an award show that's over it's the only way to play.
4. **A wrong winner.** With one source, D will show one at some point. It says "one source so far", and puts itself right.

### Release 5.75's way back

*Ran*, with 5.74's own package (`bda43bcf0`) on a copy with migrations 0563 to 0569, the 2027 Golden Globes added, three games on it, questions answered, and the show still to come, just aired, then seen. Home, the couch's list, every other show and game, the desk and the jobs work, and the award show's own pages open: it's a show with one episode again, and its awards wait in the database.

**One thing breaks:** a show whose nominees are being looked up at that moment. 5.74 doesn't know that step, so that show's Tonight says "This page couldn't load" until the step's done. After the rollback, once:

```sql
UPDATE season_fills SET step = 'episodes', tries = 0, asking_at = NULL, updated_at = now() WHERE step = 'nominees';
```

Nothing else is changed back: a show stays the kind 'awards', which 5.74 carries without minding. (Going forward to 5.75 again after that wasn't tried.)

### The ballot's release (5.77): its way back to 5.76

- **Looks like:** a Prediction Sheet. Every award is a question with its nominees to tap, your picks there and changeable till the show starts. *Ran* on 5.75's screens; 5.76 has the same ballot code, which was read and not run.
- **Breaks:** every ballot is scored as if long shots paid more, while the screen says "1 point", so who's ahead can change; an award you left is a zero; after the show "I've seen it" is refused and Home asks to "Fill in Episode 1's results".
- **The one thing to run:** `UPDATE leagues SET deleted_at = '2099-01-01' WHERE settings->'game'->'ask' @> '[{"awards": true}]' AND deleted_at IS NULL;` It hides the ballots and nothing else. (That date, so the 30-day cleanup never takes them.)
- **Forward again:** `UPDATE leagues SET deleted_at = NULL WHERE deleted_at = '2099-01-01';` Both *ran* on a copy: the picks were untouched. 0575 and 0576 can stay.

### Out of a hat's release (5.79): its way back to 5.78

*Read, not run.* 5.78 doesn't know a game can be played with films: it opens as a ballot nobody's picked on, with everybody's films kept under it untouched. Anybody who picks there has picks beside their films, and forward again only the films count. To hide them meanwhile: the line above, with `[{"films": "hat"}]` in place of `[{"awards": true}]`. No migration came with it.

## 11. Settled, and still to settle

Settled January 1: the ballot is the one game for the Globes; anybody on the couch can say who won; Wikipedia's page first and a second voice to settle it. The ballot's points, its favorites and how level people are told apart are `games.md`'s, in section 6.

Later: whether a winner may ever be a notice for somebody watching live (recommended: no).
