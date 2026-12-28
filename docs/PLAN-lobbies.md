# Lobbies: pick a show, pick a lobby, you're in

> **Status (2026-12-28, noon ET): drawn, and being built.** The drawings are branch `first-minute`, `src/new/dev/minute-lab/pick/`, the `a8` set (the owner's copy: https://claude.ai/artifact/WXbBr1JBBVyTHoJc3epd4J, private). The server's half is branch
> `lobbies`, the pages' `lobbies-pages`. **Wanted close by Thursday, December 31:** the front page and the lobbies page live, with what isn't ready said so on its own tile ("Thursday, and next week", below).

## What the user asked, word for word (2026-12-28)

> I want this to feel almost like a video game lobby selector. As long as the game supports a blind draft and doesn't depend on a live pick we can offer it in a lobby. Those watch alongs will show players there now (actually live
> players), as well as players there before (because the current player is on their own pace).
>
> So they select their show, then they select either just a watch along (perfect just for lurking with the hive mind, some in-game predictions or polls in that mode) or different game types pick 3, elimination pool, survival pool, a
> bunch of one game types *that play well*, then another options for season long or a longer stretch, (again classic types that play well), then finally custom. Custom requires sign up, longer games require sign up.
>
> Im open to expanding, reigning in, or suggestions. But I want the view to be like "oh there X many people playing this". Empty lobbies will lie initially and say 5 players but when they tap in they'll see a "as seats fill bots
> will be replaced by real players".
>
> Lastly results, there'll be initial results once they end, but they'll be offered a sign up or a "see how I stack up against others" which will email them results before the next episode. That email will also offer "you want to
> keep track of your performance, sign up".
>
> Get these plans written so we don't forget, we probably won't be able to complete all before this Thursday. But I want the front page and lobbies close (even if they lack full functionality, we can gate with a "we are still in
> early development, expect this next week")

And an hour later, to what was answered:

> dang you're right, we should do kinda what twitch.tv does and have emojis only chat (just block letter emojis so someone doesn't try to be cheeky). Reddit comments can come thru and maybe people who were watching live. We should just
> make sure reporting is easy so people can report a comment and it gets removed from everyone's feed.
>
> i thought our lobby limit is much larger. What do you think is the best UX for the user for them to know they won't be playing alone, but don't expose upfront it's bots as to not discourage them. As long as we later say real people
> will replace bots. [...] Maybe your right to keep certain lobbies smaller

And then, of the two ways drawn (a list, and tiles):

> I agree with list. Btw, future plan, to "populate" public lobbies, we want to add players in private lobbies or couch games with their picks mimicked.
> What happens next goes to the top.
> Do you think the watch along should just be a combination of everyone in the other lobbies too? The question is, say a person is in a pick3 or what happens next lobby, should we prompt them the in-game pills and predictions if they
> essentially might be already answered it in the game lobbys setup?

And just before it, of the front page: it has to read "that we can create a private lobby or join a public one ... a few taps away"; and of the two things that weren't true yet (public lobbies only while football's on, private ones for a
show wanting an account first): "we can design as if they were implemented, but yes I agree."

## The path, and its taps

1. **The front page.** Posters of what's on and what's popular, open lobbies with how many are in each, and two buttons always at the foot: **Join a public lobby**, **Create a private lobby**.
2. **A show's lobbies.** Tap a poster and it opens: its picture, which episode, and everything you could walk into.
3. **The lobby.** Who's in it, what you do in it in one line, and **Join**. Or **Invite friends instead**, which is a private one.
4. **You're in.** Your picks, then the episode with the crowd's comments landing as you watch, then how you did.

Poster, lobby, Join: **three taps**, and a name if they want one. From the front page's own yellow button, two.

## A show's lobbies, in order

| | What's there | To get in |
|---|---|---|
| **The top** | Its picture and name, large. Then **which episode**: a row of numbers, each with the day it aired (the user, 2026-12-28), on Episode 1 of a finished season and on tonight's while one's airing; the one picked says its whole date, year and all. Changing it changes every count under it | |
| **Watch along** | One wide tile, first: a real comment landing at its moment. Just the show and the crowd, with polls as you go. Nothing to win or lose | A name, if you like |
| **This episode** | The one-night games, **a list, as a game's server list is** (the user's pick, 2026-12-28): the game's picture, its name, what you do in a few words, and at the right **Join 7 others** | A name, if you like |
| **The whole season** | The classics that go on for weeks | A free account |
| **Your own rules** | One wide tile into Start a game: thousands of games, you make the rules | A free account |

A sport's game is the same page: the matchup in place of the picture, no episode to choose, **This game** and **This week** in place of "This episode".

- **One picker.** The episode is the only thing on the page that changes the page. Everything else is a way in.
- **It opens on something you can join.** Never a page of locked tiles: what's still to come stands after what's open.
- **For somebody signed in** it's the same page, reached from Games, and the seat is their own name and face.

## Which games

The rule in the user's words, "supports a blind draft and doesn't depend on a live pick", is one the app can already tell: everybody can have the same people, and nothing waits on somebody else's turn (`openToAll`, `sharedDraft`, in
`src/new/start/setting.ts` and `couch/ready/ready.ts`). By that, most of the 61 kinds could be a lobby. **These are the ones that are good with strangers, take under a minute, and are settled by results we hold.**

**One episode**

| Lobby | What you do | The kind it is | Why it's here |
|---|---|---|---|
| **What happens next?** | Five yes or no guesses | `see` | **First** (the user, 2026-12-28). The only one that fits any show, Below Deck and a story included |
| **Fantasy Pick 3** | Pick any three. Most fantasy points wins | `few`, three | The easiest to explain, and every scene matters after it. Only where the season has points |
| **Elimination pool** | Guess who goes home. Everybody right splits the pot | `pot` | One tap. Going against the crowd pays, so strangers make it better |
| **Betting pool** | 500 chips on tonight | `bank` or `props` | For whoever wants more to do |
| **Trivia** | A quiz on the episode before | `trivia` | Scores on the spot, so it's something to do while a lobby fills |

**Picking with something to go on** (the user, 2026-12-28: "It should say something like Pick 3 Fantasy Points. Also somewhere show the scoring ... Would be useful to use the stats we have. Remember for signed in users they can make informative picks because they have stat
access."): the lobby shows three or four of the season's ways to score, and **All scoring** opens the app's own table; as you pick, each face has their points an episode so far, and **Faces / Stats** turns the faces into the app's own table of the cast, to pick from
as well. The Elimination pool has votes against them so far, What happens next? how often a thing has happened ("4 of 7 episodes"). **The same for everybody in the lobby, account or not,** or it isn't a fair one; and only as far as the episode before.

**Longer** (a free account): **Survival pool** (who stays, one tap an episode, the longest run wins), **Fantasy league** (anybody can have anybody), **Outlast** (pick three, the longer they last the better) and, from an episode 1,
**Season guesses**.

**Sports, one game:** Live calls (live today), Pick a few, Pick the winner, Squares. **A week:** Pick'em, Confidence. **A season:** the points league anybody can join.

- **Survival pool is under Longer, not one episode.** The user named it with the quick ones. On one episode nearly everybody survives, so there's nothing in it; over three or more it's one of the best there is. *The user's to overturn.* On
  football one week of it is a coin toss and fits.
- **Read each other** (say what most people will say) would be the best of all with a crowd, and needs no results. It needs real people's answers, so it waits till there are some.
- **Not here:** turn-taking and auction drafts, trading, secret roles, hosts, duels against one person, and bingo.
- **A name each, everywhere:** "Split the pot" becomes **Elimination pool** in the catalogue itself, beside Survival pool.

## Who's in it

**How big.** A one-episode game's lobby is **ten**: a table where your place means something, that can fill in a day or two, and the next opens as it does. Football's live calls stay at a hundred, where a crowd is the fun. A watch along has no limit.

**What a lobby says before you tap: "Join 7 others",** "Join 128 others" on the biggest, on a block at the right of its row. A watch along has "3 watching" with its live dot and "41 before you", or, with hardly anybody, that night's crowd,
which is real and large: "1,204 comments from that night". Once more than ten people are playing a game of ten, over all its lobbies, the number is theirs: all real. One you're in says **You're in** in the same place.

- **No faces on it** (the user, 2026-12-28: "I don't want to show user avatars"). They're inside, in the lobby's seats. **And nothing over a game's picture.**
- **Not "5 players":** it "could make the user think this is a 5 player game". Nor "5/10", which beside a title is a poor mark out of ten.
- **Not that some are bots:** that isn't said up front, "as to not discourage them", as long as it's said that real people take over. They're others, and they're in it, so it isn't untrue.

**It's said inside, before you join.** Under the faces, over the button: **"Bots are keeping seats warm. Real people take their places as they come."** One goes as each person comes, as in football's lobbies since December 26, so the number stays
while there are bots to go.

**People who were there before you.** On a finished season most of a lobby has already played. They're real seats: their picks and points are there, and reach you when you've finished the episode.

## Live, or at your own pace

- **An episode that's aired, results in:** play, watch, and it scores itself. Pick any time; the picks lock as you start the episode. How you did is there the moment you've finished.
- **Tonight's:** picks lock when it airs. The crowd's live, and so is whoever else is in. What we don't know yet is in the morning's results (docs/PLAN-show-nights.md: polls tonight, never a scored question we can't answer).
- **A football game with nothing on:** last night's from kickoff, a new showing every ten minutes, everybody in it together. The friends' rooms play a finished game back already; the public ones take only live ones (`rooms/src/lobbies.ts`).

**Later: seats with real picks in them** (the user, 2026-12-28: "to 'populate' public lobbies, we want to add players in private lobbies or couch games with their picks mimicked"). Better than any bot, and true: somebody did play it like that.
- **The picks and nothing else.** No name, no face, no couch, nothing they typed: a dealt name and a face of our own. Nobody can tell whose they were, the person themselves apart.
- **Only picks made before that person had seen the episode,** so a seat never knows how it ends. And never on an episode while the people whose picks they are could still change them.
- **It says "played earlier"** under them in the lobby, and they keep their seat: they're not bots, and nobody takes their place but by the lobby filling.
- **Said plainly on the privacy page before the first one,** with a switch in Settings to be left out of it, and never anybody on "Just me". It takes in BACKLOG 1024 and 1025.

*How much it matters,* the same day: "the better we can simulate a active lobby via real-player decisions whether it be in separate lobbies, private or couch, it'll make the public ones more fun". So, in this order:
1. **Keep what there is.** A show's picks are in our database already, a couch's and a lobby's alike. A football room throws every answer away as it closes ("A record of a night", docs/PLAN-guests.md: 24 KB for a hundred people), so each night not kept is gone. Nothing's kept or used before the
   privacy page says so.
2. **Seats out of them,** closest first: the same game on the same episode; then the same episode in another game (somebody's three starters that week are a Pick 3; their "who goes home" is an Elimination pool); then nobody.
3. **They come in as they came.** Not all sitting there as you open the door: one or two take their seat while you're picking, and in a watch along their emoji land when they tapped them.
4. **Where nobody's played it,** a bot is dealt one real person's *way* of playing (backs the favorite, likes a long shot, forgets one now and then), so it lands mid-table and a person wins most nights.

## One watch along, whatever you're playing

**Everybody on an episode is in the same watch along,** whichever lobby they came by, and whoever only came to watch. One crowd, not six thin ones: the comments, the emoji, the polls and "3 watching" are the episode's. **A lobby is your table in it:** your picks
stand at the foot as you watch, and only your table's points are set against yours. So Join on a game is always the watch along as well, and the Watch along row is for somebody who'd rather not play. Before you press Start you can join another game on the same
episode; after, its picks have closed.

**Nobody's asked the same thing twice.** What you've answered belongs to you and the episode, not to a lobby (`episode_calls` is kept that way already):

| As you watch | Said nothing about it yet | Answered it already, in any lobby |
|---|---|---|
| **A prediction** ("Who's going home?") | It comes up, before its moment | **It doesn't ask. Your answer comes back as its moment nears** ("You said Eric"), and it lands in front of you: right or wrong, and what it paid |
| **An opinion** ("Who should go home?", "Right call?") | It comes up | It still comes up: should isn't will, and there's no right answer |

So somebody in What happens next? has five answers landing through the episode and is asked hardly anything; somebody in Pick 3 sees their three score, and may be asked who goes home; somebody only watching is asked a little more. **Three in an hour at the most,
whoever you are** (docs/PLAN-show-nights.md). What you say to one that comes up is for the watch along: it never moves a lobby's points, whose picks closed when you started.

By Thursday: the one watch along, and your picks at its foot. Answers landing at their moment come with scoring at your own pace (step 3 of docs/PLAN-show-nights.md).

## What's said in one

**An episode that's aired: emoji only,** as Twitch has a chat of nothing but emotes. There's no keyboard to type a spoiler with, only the 28 the party has already (`src/play/room/emoji.ts`: each was asked what somebody out to spoil a room would do with it,
so there are no letters, numbers, flags, hands or animals), less the trophy, which over somebody's face says who wins. **They land at their moment:** whoever watches after you gets your 😱 at 31:20, so somebody on their own at midnight still has a room round them.

**What comes through beside them, each at its own moment:**
- **Reddit's comments** from the night it aired.
- **What people typed here while it first aired.** Nobody could know yet, so it can't give away what's coming. Anything typed later never does.

**Tonight's, live:** typing, as football's lobbies have it, with their filter and their three reports.

**Taking a line down is one tap,** no form: "Take it down". It's gone from your phone at once.
- **An old line** (Reddit's, or that night's): **one report takes it off everybody's,** for good. Losing one good comment of several hundred costs nothing; a spoiler costs somebody the episode. So nobody can empty the feed for fun, one person can take
  down five in an episode; past that a line goes from their own phone only. The desk has each, with Put it back.
- **Somebody typing now:** three people, or one in ten of a crowd, as today, because there it's about a person too.

## How you did

As the episode ends, at once:

- **Your points,** and what each of your three got.
- **Your place in the lobby**, "2nd of 6".
- **How that is against everybody who's played it,** from twenty real people up: "Better than 7 in 10". A share and never a list of the best, because on a finished season anybody could look up the answers.

Then two offers, and the next episode:

| | What it does |
|---|---|
| **Keep my score** | A username and a password on the seat they already have. Nothing is typed twice, nothing is lost |
| **Email me how I stack up** | One email, **the next day**: where they stand with whoever's played it since, or once the show's results are in. (The user said before the next episode; the next day is always that, and it's a promise that can be kept on a finished season, where nobody knows when they'll watch the next) |

**What's known is shown at once.** The email is for what isn't yet: the seats still to play, or the morning's results. Holding back a place we already know, to get an address, would sour the best minute of the night.

**The email:** their points and place, the lobby's table, one button into the next episode, and "Want to keep track of how you do? Make a free account." Its subject says the show and the episode, never what happened. At its foot: they asked
for this one, and there won't be another.

## Loading an episode, or a show, we don't have

*Talked through with the user, 2026-12-28; not built, and after the lobbies open.* The user: "I think people creating something for a past episode should get the DIY prompt to "load" the game ... It's a good way to crowdsource results on someone else's chapgpt answers as long as we use the encrypted DIY pattern we have",
and "We can even have a "we don't have this show yet. But we can set it up now. And have them DIY it to crowdsource the set up too" it'll probably have to be multiple links since it could be very big".

| The episode | What happens |
|---|---|
| Past, its results in | Plays at once, nothing to load |
| Past, and they aren't | **Load Episode 4:** their own ChatGPT looks it up and hands back one coded link, about half a minute (docs/PLAN-diy.md, "Answers in codes, inside the link"; `answer-codes.js` takes What happens next?'s questions too). Then it plays, and scores itself |
| Live | "What happened?" at the end, by whoever watched, for now; our own results the next day |

**A show we don't have: "Play now, or load it for more games."** Never a dead end: the watch along and What happens next? need nothing loaded. Loading opens Fantasy Pick 3, the Elimination pool and the stats.

| | What comes in | How |
|---|---|---|
| 1 | The show, its episodes and pictures | By itself. *Tried 2026-12-28 on 65 shows and seasons: 59 whole, every episode dated and a poster. The rest were names ("The Traitors UK" is listed as "The Traitors", a drama shares Perfect Match's name) and odd season numbers, so **they pick theirs from a list with posters,** never the first one found* |
| 2 | How it works | One link |
| 3 | Who's in it | Full names by themselves, and photos where there are any: *given the names, the show's fan wiki had 82 of 130 people, nearly everybody on 7 shows of 11 and hardly anybody on the other 4 (Top Chef, Project Runway, Ink Master, Squid Game: The Challenge), and asking it for a real cast is still to build; TMDB, which the live site asks, wasn't tried. A name on a coloured tile where there's none.* And **one link, always, for what people call them** (the user, 2026-12-28: "for the nicknames and etc"), their team, and anybody the list left out. Names give nothing away, so it needn't be in code; somebody who only comes in later is kept back till their episode |
| 4 | The episode they're about to play | One link, and one more for each after it, as somebody gets there. **It asks two things: who's still in going into it, and what happened in it** (the user, 2026-12-28: "with elimination shows we'd need to get the previous episode regard so we know the current cast"). So somebody can start at Episode 5 with one load and none of the four before it; and each list checks the ones beside it: whoever left in 5 was in 5's list and isn't in 6's |

- **It looks like loading** (drawn 2026-12-28: https://claude.ai/artifact/T7BmN7yhrAWMjEs4oZGPEr, private; its page is design-round/load-a-show/screens.html, whose pictures aren't in the repo). Somebody who stops after two of four leaves "Half loaded already" for the next. The first to load one hears "Loaded. Yours to play", alone or with friends; the second, if it matches, "You opened it for everybody. Loaded by Rose and you", which counts for couch points.
- **Nothing about how it works** (the user, on the first drawings: "We want this process to feel simple, a bit of the don't look at the man behind the curtain type interaction"): one bar, one line under it ("Learning the rules", "Last one: Episode 1. No spoilers"), one button, **Keep going**, which opens their ChatGPT. The cast turns up as faces once it's loaded.
- **Nobody edits a name** ("Tapping invites messing around. Especially public, we'd have them just run another diy gpt"): Somebody missing? Load the cast again.
- **The second person only loads the episode** (agreed).
- **Stats with episodes missing: "Add Episode 2", and the whole board moves** (the user, 2026-12-28: "have some kind of similar man behind the curtain process to research each episode up to where they are at. And to help with the dopamine we should show the stats moving as they add each episode"). **It's only ever an offer** ("this is optional, they user might decide they just want to play
  episode 5 without any context ... They'll just be able to see what moments score ... The UI will tell them it's incomplete but obtainable"): the picks page has what scores across its top whatever's loaded, then "Stats from 1 of 4 episodes. Add the rest if you like"; on the stats, **Play Episode 5** is the yellow button all along and Add Ep 2 the quiet one beside it. The ones to add stand
  dim in the row; never past the episode before the one they're about to play. What each person got grows on their bar in yellow, "+5.5" beside it, then they change places. With all of them in, Play has the whole row.
  Drawn as a film with Survivor 51's own points (design-round/load-a-show/stats-move.html; the private page above). The same two-that-match rule; the same for everybody in a lobby.
- **Where people stop is counted, step by step,** from the first day ("we need to make sure we log people's progress so we have data on if they drop off during the setup"), with no names: branch `where-they-stop`, for the lobbies and signing up too. Whether three minutes is too long is what that's to tell us.
- **One load counts for your own games; two that match count for everybody;** a third settles two that don't. It's a code and not a lock, so somebody set on it could make one up, and would spoil only their own game.
- **A free account to load a whole show** (it's a few minutes, and theirs to come back to); none for one episode.
- **Never in anybody's first game:** the front page has only what's ready.
- **It costs us nothing:** no bot, whatever anybody loads.

What it says of itself is two things, small: the button "Opens your ChatGPT", and "No spoilers" on an episode. No more than that (the user, above).
*To try before strangers have it:* whether ChatGPT shows a page's title that tells the result while it searches. On a real phone, on a season the tester's finished.

## What somebody could do to spoil it

| | What stops it |
|---|---|
| **Say who wins.** On a finished season any stranger could know | **Nobody types in a public lobby of an episode that's aired:** 28 emoji, votes and picks. Typing is for tonight's, and for friends' own |
| **Report everything, to empty the feed** | Five an episode from one person count for everybody; the desk can put any of them back |
| **Go by a name that says it** ("Eric wins") | Strangers there are shown the name we deal ("Quick Blue") and a face. A typed name is for a friends' lobby |
| **Give it away by what they picked** ("40 of 41 said Eric") | Nobody's picks, nor how many picked whom, till you've finished the episode |
| **Play it perfectly, having seen it** | No list of the best on a finished season. A place among ten, and a share of everybody |
| **Fill seats by program** | Ten accounts an hour and twenty-five a day from one connection, already so (`sign-ups.ts`); one seat a person in a lobby |
| **Have us email somebody else** | One email an address a day, three addresses a person, nothing a person typed in it, and a share of the day's hundred (`letters_sent`) that can't touch forgotten passwords' |
| **Run up our costs** | A lobby isn't made till somebody joins; the page's counts are one read kept for ten seconds; a visitor can't add shows or ask the bot for anything |

**Comments from Reddit** are what the watch along stands on, and Reddit ends most access between January 12 and March (BACKLOG 1107). A second crowd that needs nobody's permission (Bluesky: tried December 28, plenty for a finale or an
NFL game, a few a minute on an ordinary night) is worth having before then. *Waiting on the user.*

## What's there already

| For | There today |
|---|---|
| Getting in with a name | An account by a name alone, signed in on that phone (`guest-account.ts`; the user's yes, December 24) |
| Keeping it | Settings' "Choose a password" on that same account |
| The games | All five are on Start a game's wall for one episode, and a game can be at each person's own pace. **To be played through on a finished season before they're offered,** each of them |
| Everybody can have the same people | `sharedDraft` |
| Bots in seats | Up to five in any game (`computer-players.ts`); leaving as people come is the rooms' own (`together.ts`), not yet a league's |
| A public league | `solo.ts`: one pool a season, only while it's airing, no page leads to it. The lobbies take its place |
| A private one by a link | A game's own invite, into just that game (`game-invites.ts`) |
| Nothing past where you are | The server's guard, by person and season |
| The crowd as you watch | The show's watch along, for somebody on their own |
| Seasons to play | About 120 finished ones in the last copy of the site, most of them Survivor's and The Challenge's |
| Email | A hundred a day, 3,000 a month, free |

## What's to build

1. **The front page** (`a7`), choosing its own posters and lobbies each day.
2. **The lobbies page**, and a lobby.
3. **Lobbies on the server:** a public league for one season, episode and kind, made as the first person joins, ten seats, bots giving way, the next as one fills; the counts; join by a name; private by a link.
4. **How you did,** and Keep my score.
5. **The email.**
6. **Longer lobbies,** with an account.
7. **Football from kickoff** when nothing's on.
8. **Everybody who's watched along before you:** how they voted, and their emoji, as you get there.
9. **Take it down,** on any line in a lobby.

### Thursday, and next week

| By Thursday, December 31 | The week after |
|---|---|
| 1, 2, and 3 for **Watch along, Pick 3, Elimination pool, What happens next?** on finished seasons and what's airing | Betting pool and Trivia as lobbies |
| 4, with Keep my score | 5, the email |
| Private lobbies for those same games, by a link, no account | 6, the longer ones; 7, football from kickoff; 8 |
| 9, since strangers will be reading Reddit's lines | |
| Football's own lobbies, as they are | |

**A tile that isn't ready** says **"Opens next week"** on its own cover, dimmed, after everything that's open. Tapped: "We're still building this one. Play Pick 3 in the meantime?" Only where it really is next week: past that it comes off the page
till it's ready, because a date that slips tells a stranger nobody's home.

## Asked of the user

1. ~~An empty lobby's tile.~~ Answered 2026-12-28: a list, "Join 7 others", no faces, nothing over the picture.
2. Survival pool under Longer, for shows. *Recommended: yes.*
3. Bluesky as a second crowd. *Recommended: yes, before January 12.*
