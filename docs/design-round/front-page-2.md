# The front page again: any show, a game, at your own pace, in motion

2026-12-23, branch `front-page-2`. Three whole pages to try with a thumb, different in idea and not in paint. **Nothing here goes live until the
user picks.** Last night's page, and what it was made from: [front-door-spec.md](front-door-spec.md).

The user, on last night's page: "It strayed too far from what the original was. I liked highlighting that you can make literally any show into a game,
powered by AI, DIY. Our hub/couch to track your shows and your friends. And more importantly, everything can be on you own pace. Lightlight standard fantasy
game modes, but also show possibilities for game more are endless, highlight how many games are possible. Our gpt to game. Casual sport leagues and
game, also not spoiled. Our watch along feature, reddit comments come in as they would've during a live watch. I want all that included. More if you
recommend. The design currently is bad. It needs to more modern, flowy animated."

## What makes the good ones flow (looked at on a phone, 2026-12-23)

| Page | What does it | Taken |
|---|---|---|
| Apple (AirPods) | One thing stays on the screen and the scenes happen to it; the words are few and huge | One object from the top of the page to the bottom |
| Partiful | A face and a text message before any product; the ground flips from black to light; things fall | The feeling first; colour as the scene change |
| Family | Small real pieces of the product doing their one thing, never a screenshot | The app's own pieces, performing |
| Duolingo | The ground turns colour as one movement; the door follows you once you've passed it | The door that follows |
| Linear | One sentence in two tones; the product fading into the ground | Two tones, no kickers |
| Arc | A row of names that changes the whole scene under it | Direction C's strip |
| Sleeper | Blank down half the page: it waits for its code | Every scene is in the page as it arrives |

What the old page lacks against them: nothing carries from one part to the next, eleven yellow labels say what the headings say, every part is a box
on black, and on a computer it's a phone's column in the middle of nothing. Its words are good and stay.

## The three

| | Idea | What stays on the screen | How it was made |
|---|---|---|---|
| **A. The Cast** | The same eighteen people deal themselves into every kind of game there is | Survivor 49's cast, cut out | Impeccable alone (`bolder`, `animate`, `overdrive`) |
| **B. The Couch** | You're behind your friends, in front of one TV, for a week. Seats empty; nobody misses anything | The TV, the couch, and the light it throws | Intent, then Perception-First, then Impeccable |
| **C. Yours** | Say your show and the whole page becomes that show's | Whatever show you named | The session's own bet |

## B's structure (Intent)

**Job:** somebody who's never heard of it sees that watching with friends got better, that no show's left out, and which door is theirs. Nothing's wrong at the
start; the turn is that the couch empties and nothing's lost.

| When | The room | What it has to say | Item |
|---|---|---|---|
| Wednesday, 7:52 PM | Everybody's here, the TV's on | Turn (any show) into a game | 1 |
| 7:54 | The show's name goes up; who's in it and what scores fill the screen | Our AI does it, or you copy one question into any free AI chat | 1 |
| 7:58 | Everyone holds up who they picked; the kinds go by on the TV | The ones you know, then how many there are | 4 |
| 8:00 | **Sam's working. Riley's an episode behind.** Seats empty, the TV splits, each at its own place | Everybody on their own episode, and nothing gives it away. *The page's peak* | 2 |
| Thursday, 11:40 PM | Sam alone; the couch's words come in at Sam's minute, and Reddit's | Press play whenever | 7 |
| Friday | The episode told back when you're ready | Your night | 8 |
| Saturday | Somebody types one | Say it, and it's a game | 5 |
| Sunday | Same couch, a game on; one of them's behind on that too | Leagues, one-night games, scores held | 6 |
| Any night | The week across the screen: what's on, who's where | Your shows and your friends in one place | 3 |
| Now | The lights come up | The doors | |

**Return paths:** the door is in the same place at every scene; Sign in is always top right. **Left out:** numbered steps, questions and answers, prices.

## B's first view, and the order the eye takes (Perception-First)

1. **One subject.** The sentence and the picture say the same thing: people, a TV, a show, a game. (Sweller 1988, load; Lindgaard 2006, a first judgement in 50 ms)
2. **Light is the hierarchy.** The brightest place is the TV and the sentence is on it; the door's the only yellow. (Itti & Koch 2001, salience)
3. **A strange claim in a known room.** One thing changes at a time and the room doesn't. (Bransford & Johnson 1972, context)
4. **The turn is felt before it's explained.** A seat empties, then the words. The peak's in the middle and the end is warm. (Fredrickson & Kahneman 1993)
5. **One door, always in the same place, that says what happens next.** (Hick 1952; Fitts 1954)

Order: TV, sentence, heads, door.

## The number

`node scripts/count-games.js`: **7,042** games the maker accepts on Survivor's rules, starting from 45 ready-made ones, each change made with the maker's own
functions and checked, two that read the same counted once. Every number (team size, points, stakes), every points table, every question, all sports and more
than one extra at a time are left out. The page says **more than 5,000, and of Survivor**, because that's what's true: The Traitors has 5,224, The Challenge
4,908, Below Deck 2,646. `--over=5000` fails the day it isn't.

## Honesty

Friends, their words and the Reddit lines are made up and the page says so. Survivor 49's results stop at Episode 4 unless somebody taps on. What signing up
does is the site's own setting (`data-signups`), in each of its three. No people from two shows are put in one picture.

## C, as it goes live (2026-12-23)

The user's yes: "yes, put front page C live after release 5". What they asked for on the way, and where it went:

- **"highlight how we automatically score moments ... And the ability to add your own moment":** "Every moment scores itself" (`src/front2/yours/scores.js`): seven of them,
  each by its own rulebook's points (`tests/front-scores.test.js`), then a place for one of your own, always on a show and never on a game, where nobody'd look it up.
- **"remove the hint button I crossed out":** no "Next" chip anywhere. The strip at the top says there's more.
- **"Make that a button with a shuffle icon ... use some more examples":** eighteen ideas (`ideas.js`), each a game the app makes today, checked by its own validator
  (`tests/front-ideas.test.js`); never two of a kind in a row, none again till all are seen; each on its own show.
- **"I want more popular shows shown first":** `turn` in the list: Big Brother, The Amazing Race, Survivor, Dancing with the Stars, The Challenge, with the sport in season
  second. They lead the first screen, the shelf, the wall, the scoring, the ideas and most of the later parts.
- **Nobody's face is under the words** on a phone: where a part's words end is measured, and its people stand under that (`under()` in main.js).
- **What's there before any code runs is the whole sentence,** "Turn any show into a game", in lettering as narrow as ours; the first show comes in over it.

## Five parts again, and one swipe a page (2026-12-24)

The user, looking at it live: "The transition to modifications is too fast, and it doesn't read explicitly like a different way to play. Also generally make sure
all the game types displayed read well to a first time viewer. The sports section is too long ... The bots section needs to be better and not sound lame. Sell
games at your own pace better." Then: "Party games are always live. And speaking of the party game watch along, I think that's how we should frame and sell it on
the homepage tour." Each part was drawn two to four ways on a page to try (`src/front2/try`, letters at the foot: `node scripts/front/build.js try`; it stands on
the page as it was, `try/was`). "Homepage looks good", and what's in the page:

- **A game's changed on a swipe of its own,** and said as big as its name: Fantasy league, "or with a captain"; Survival pool, "or with three lives". Two, not
  four: the rest go by behind the number, each a setting Start a game has.
- **Each game says what you do, then how you win,** and its labels say whose something is. A first reader took "Goes home" on a face for a result, and "Maya" on
  a photo for a contestant's name. The bracket's four, whole. Betting says it's never money.
- **Sports is one screen:** the league in season, and the others a tap away.
- **The party** ("Turn the game into a party"): they gather, you all call it, it happens, the same animals walking from one to the next. Only what a room does.
  Till rooms are open it's the six bots, each by how it plays: "Rex bets big. Gus loves a long shot."
- **Your own pace is one scoreboard** that stops where you have, and everybody along the season over it; then you catch up, an episode at a time, and go past
  Maya at the ninth. (Two scoreboards side by side were read as a mistake.)

Then: "do another pass to make sure motion seems good. Image someone swiping up 1/3 of the screen with their thumbs. Make sure it shows the story in a good pacing
as they would expect." Measured with a real finger (`scripts/front/walk.js`), an ordinary swipe was half a screen and the parts were as long as they were: 41
swipes, 20 of them stopping off their mark, the very first one too. So **a swipe is a beat** (`src/front2/yours/beats.js`): 24 of them, each a page of the story.
What that changed besides:

- **Shows go by on their own** in "Every moment scores itself" and "Or just watch", as the first screen's do. A swipe each, they'd have been swipes 2 to 5, all
  making one point, just where somebody decides whether to go on. The first four are: any show, it scores itself, add your own, your first game.
- **What's drawn goes by the clock, never the thumb** (`timed.js`), and is over about when the page stands still, but what's meant to go by itself.
- **Nothing fights a hand:** a finger that stays down holds it, a small nudge goes back, a swipe back goes back one (`scripts/front/gestures.js`).
- **Tapping, for whoever can't swipe** (the user asked): the strip's bars are a finger tall; keys, and a Next and a Back that show only while somebody's on them,
  go a beat at a time; each is said once to a screen reader. No Next button to see: that was taken off on purpose.
- **A small phone, or one with everything bigger, has the same page smaller** (`fit.js`), never one with its foot cut off.

## Phones with the app in them (2026-12-26, branch `front-phones`)

The user: "I think the homepage could use some 'simulated' phone screens too", then "We can show a populated, exciting real view of the app so expectations are met." Four
places were drawn, and of them: "yes, put those three phones on the front page. Just keep what we have today for 'Your own pace'." So what's in the phones is the app's own
screens, copied from the app and never drawn again (how, and when to do it over: [../RELEASE-FRONT-PAGE.md](../RELEASE-FRONT-PAGE.md), "The app's screens in the phones").
24 swipes, as before: each phone's in the place of what was there.

| Place | What's in the phone |
| --- | --- |
| The party, two swipes | One question, everybody's answers, the touchdown. A tap on Yes or No plays it out that way. On a computer Maya's and Dev's are beside yours |
| The comments waited | Big Brother on a television, and your phone under it, 38 minutes into the watch along |
| Or just watch | Home, a swipe from one show to the next: The Amazing Race, Dancing with the Stars, Severance |

- **A phone's cut, never shrunk:** at nine tenths of its real size, so its small print is 12 px and one fills a phone's screen.
- **Changed as it's copied, and nothing else:** players' names are off the party, its "Replay" is the "Live" a game that's on has in the same place, and whoever's reading is
  You on everybody's phone.
- **With rooms shut** the party's as it was, with the bots in it.

**What most people come for, first** (the user, the same day: "most people who organically find our app would rather see competition shows and reality shows in the examples ...
make sure the first examples they see are more in line with where our app shines"). The first screen's first eight are never scripted, and one in four after them is; the wall of
posters has one in five, wherever somebody looks; and every part leads with a competition or a reality show (`woven`, `src/front2/yours/lead.js`; held by
`tests/front-screens.test.js`). Severance is third of the three on Home, to say it takes any show.
