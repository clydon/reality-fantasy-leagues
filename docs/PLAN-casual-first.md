# Brief: casual first (a sport is a show, the night in the order people use it, where you stand)

> **Status (December 31, 2026):** its rounds were designed, built and released from November 29 on (bf544832), and most of their screens have been drawn again since. Kept for the user's words.
>
> *Before that:* **Status (2026-11-26): a brief, not started.** (2026-11-30: Part C, a show's stats as sports standings, is now
> [PLAN-player-stats.md](PLAN-player-stats.md).) The user's notes of 2026-11-26, organized by Claude and then settled with the
> user in an interview the same day. The interview's answers below are the user's decisions; nothing is designed yet. Each round
> designs its part through [DESIGN-PROCESS.md](DESIGN-PROCESS.md) and pauses for the user. **Next: Round 1, a sport is a show**
> (the user's pick). The Outlast timeline is paused (the user: "We'll address that later").

## Read first

1. This page. The user's notes are below, word for word, then the vision and the interview's answers. Where the interview and
   the notes differ, the interview wins (it's later); anything this page only assumes is marked *assumed*.
2. [DESIGN-PROCESS.md](DESIGN-PROCESS.md) (the three skills, the structural lens, the screenshot story) and
   [DESIGN-ROUND-PACKET.md](DESIGN-ROUND-PACKET.md) (the round's frame).
3. [ARCHETYPES.md](ARCHETYPES.md). Judge these screens by the Drive-By, the Fan Who Forgets, the One-Gamer, the Nosy One and
   the Behind-Watcher first. The Tinkerer's depth goes one tap down, never on top.
4. For Round 1: [DATA-SNAPSHOT.md](DATA-SNAPSHOT.md), what a sports screen can show (every item with a real example and what
   it costs: Free, Small add or Build), so the design can use all of it without re-reading the readers. Then
   [PLAN-sports-couch.md](PLAN-sports-couch.md), which is what was built 2026-11-22/23 and is now being reshaped (read its
   "Settled by the user" list), and [PLAN-sports-ready.md](PLAN-sports-ready.md), the engine under it.
5. [design-round/decisions.md](design-round/decisions.md) is the record. Round 1 copies the interview's answers into it on its
   first day. A decision there stands unless this page reopens it.

## Words in this brief

- **A league** is a sports league (the NFL, MLB), as the code's `/league/<sport>/<code>` pages use the word. **A game** is what
  people play. **A couch** is the friend group. In the user's last note, "the rest of the league" means **everyone else in your
  game** (fantasy football's sense).
- **Words come from each show's data, never from one show.** The user, 2026-11-26: "I want to warn you about using show specific
  language (tribe) when the shows and rules are all data driven." A show's groups, its cast members, its moments and its
  episodes are named by that show's data (cast properties, the rulebook, `shows.episode_term`). Where this page names one show's
  things (Survivor's tribes, immunity, an idol), they're examples only.
- **Community scoring** is the user's name for results the couch taps in while watching. The user also said "draft results", but
  a draft already means picking players in the app, so this page doesn't use that.

## The user's notes, as written (2026-11-26)

```text
Sports needs another redesign and the show pages will be different.
What I expect:
Each league is a "show". So chats can go on inside each show: MLB league or NFL.

Inside that "show" we see a list of all teams sorted into their respected decision and leagues. Sort of like a standings. If anyone follows a team their nameplate is on the side of that team.

Games can be started from the main area (NFL/MLB/etc). In the create a game we are asked to pick one option: week X (if nfl and before a Thursday game), a series (MLB), one game. I think we should temp disable season long fantasy leagues for sports, there's just too many better options, and the complexity is just too much for our app which we want to be tv show focused. Being about to make a game out of a series or playoffs should be the longest stretch out app should allow.

There is no longer single team pages. Yes we can still have a game just for yankees players, but it'd still show up on the NFL show, people who see that game will be able to tell they are limited to just Yankee players. So the games will be indicated by length, player pool, game type.

We really need to simplify things for the sports because we started going too deep and overcomplicated it. Remember, above all else, out app is casual player easy to navigate and understand.

A schedule view of all games should be available by sport and filterable by team/division/league.

----
Just because I'm behind live doesn't mean I can't start a game on a early episode. Especially since I might just want to create a game solo.

---
The watch along button should instead be renamed. I think it could be "start watching now" and then have options of how to move forward. I say this all because sometimes I check the app to see what episode I'm at, then I watch. It could be a smoother experience saying I'm starting to watch instead of doing after the fact (I might not already check the app directly after watching)
Could be a start watching and reveal others lineups.
*This all goes to say, what is the natural order of checking in on this app. How I've used it:
If I'm behind: check app to see my last episode watched.
If I'm playing a game: make sure my games are all set and see what other players have (there picks, sheets etc)
Could mean a live self-scoring sheet: show moments and assign it to a person so you see a mocked up live scoreboard. This live scoring can be organized

-----

Outlast I feel like could have a better graphic.
Think of wiki band members graphics.
We could do a color for each user and a face thumbnail for the player.

---
I still feel like stats for competition and reality shows are hard to navigate. The sports sorting is still be best and most intuitive.

---
Much of the joy and playability of other fantasy football apps come in the ability to compare yourself with the rest of the league, currently today that is too difficult and/or hidden
```

## The vision

"Remember, above all else, our app is casual player easy to navigate and understand." Six principles come out of the notes and
the interview:

1. **A sport is a show.** Each league gets a show's kind of page: what you need to do first, then your teams, then everything
   else. There are no team pages.
2. **Shortest games first, everywhere.** One game or one day, then a series, a week, a month, the playoffs, and the season last.
   Long games aren't removed, just never pushed.
3. **One button for the night: Start watching.** The app follows the order people actually check in.
4. **Where you stand, up front.** Everyone's picks at once, plus records and bests, as fantasy apps do.
5. **Don't reinvent the wheel.** The user said it twice. Before designing a familiar job (a schedule, a game's before, during and
   after), study how the established apps do it and borrow what works.
6. **Universal words.** Groups, moments and names come from each show's data.

**The casual test, for every screen:** the Drive-By gets it in one glance and one tap, and the Fan Who Forgets knows where she is
after two weeks away. "Simplify" means fewer *kinds* of things to learn, not only fewer pixels: a round that adds a kind of thing
(a card, a game kind, a tab, a button that means something new) names the one it removes.

## The interview's answers (the user, 2026-11-26)

Asked in plain words, each with Claude's stated understanding. These are decisions; Round 1 copies them into decisions.md.

| # | Asked | The user's answer | What it means |
|---|---|---|---|
| 1 | Following, with team pages gone | "I still think a person can follow team(s) and those games are automatically added to the score ticker below the tvguide." | Following stays as it is today. A followed team's games go on the hub's scores strip by themselves. |
| 2 | What tapping a team does | "I want to say their schedule. But think about MLB too, I really want a intuitive way to make a game from a series against an opponent. Example a 3 game series in June against one opponent." | A team opens its schedule. Starting a game on a series must be easy. |
| 3 | How the schedule looks | "Let's not reinvent the wheel. How does MLB.com or yankees.com compose their schedule ui, undoubtedly it should be calendar view." | The schedule copies the sport's own sites (see Part A). |
| 4 | A league's first view | "My stuff, like with shows we need to see what we need to do first. Then I think your followed team's upcoming games, maybe even the couches followed teams upcoming games, then the full teams in divisions." Then, on the couch's teams: yes, after yours. | The order is your to-dos, your teams' upcoming games, the couch's teams' upcoming games (folded after a few), then every team in its divisions. |
| 5 | "The show pages will be different" | Only sports pages. | TV show pages keep their shape. Their changes here are Start watching, community scoring and where you stand. |
| 6 | Rivalries, fan calls, victory laps, the season call | "I like all these however they should be structured as suggested games rather than 'built in'." Suggested where? Only on the page. | All four stay, as suggestions on the league's page when they fit. Start a game keeps only the general game types. |
| 7 | Season-long games | "I meant we need to lessen the effort on a season long lineup league (like a typical fantasy football league)… However a season long 'who has the most ejections, closest HR prediction, etc etc' isn't that complicated." Then: "Let's focus less about removing the feature and more about pushing short one game/one day games, then one series, month, etc in that order." | Nothing is removed. Season-long lineup leagues stay but come last and are never pushed. Season-long predictions are welcome. Everything is ordered shortest first. This replaces the notes' "temp disable" and "longest stretch". |
| 8 | One button or three | Yes, one button. | Start watching replaces Watch along, Lock in and I'm watching. |
| 9 | What Start watching offers | All four: everyone's picks, the score-along sheet, friends' reactions, the bingo card. | It's the watching screen's contents. |
| 10 | Who sees score-along taps | "Friends, I think we can even call it draft results. So when the first round of results go out it can include ours with the note that community scoring is included. Obviously community scoring could be wrong and can get overriden later." | Community scoring: the taps are shared and become the first results, labelled, and are overridden later. |
| 11 | How much one tap counts | One tap is enough. | The first tap counts right away (labelled). Anyone can dispute it, and the bot's results replace it. |
| 12 | How the score-along is organized | "Probably by moment, then tapping on a moment then replaces all moments with cast. Sometimes one moment is multiple people." | Moment buttons; a tap swaps them for the cast; pick one or several people. |
| 13 | A game starting on an aired episode: who joins | Only people behind. | Only people who haven't watched past the game's start can join. The app knows each person's mark. |
| 14 | Comparing yourself with everyone in your game | Everyone's picks at once; records and bests; "This is another one of those 'don't reinvent the wheel' research uis of fantasy sports games and how they display their pregame, mid game, post game." | Those two lead. Study how fantasy apps show a game before, during and after it. Standings arrows and me-against-a-friend weren't picked, though nothing was ruled out. |
| 15 | The Outlast timeline | "Let's pause the graphic for now. We'll address that later." | It's out of this brief. |
| 16 | Show stats like sports standings | A warning against show-specific words (tribe): "the shows and rules are all data driven." | The idea stands; the words and groups come from the show's data. |
| 17 | Which round first | Sports as shows. | Round 1. |

---

## Part A: a sport is a show (Round 1)

**Settled**
- **The page.** Each league is a show: its own page, with chat inside it (today's league room for the couch). Only the sports
  pages change shape.
- **Following stays.** You can follow one or more teams. Their games go on the hub's scores strip under the TV guide by
  themselves, as today. Friends' nameplates (face and name) sit beside the teams they follow in the team list (*assumed*: the
  couch's people only, like team logos; on no couch, only yours).
- **The first view, in order:**
  1. What you need to do (a move due, your games here).
  2. Your teams' upcoming games.
  3. The couch's teams' upcoming games, each with its friend's nameplate, folded after a few.
  4. Every team in its divisions and conferences or leagues (the AFC and NFC, MLB's AL and NL), standings-style.
- **No team pages.** Tapping a team opens its schedule: the league's schedule, filtered to that team.
- **The schedule copies the sport's own sites** (the user: "Let's not reinvent the wheel… undoubtedly it should be calendar
  view"). What a search showed on 2026-11-26:
  - A team's MLB.com schedule is a month calendar with Sunday to Saturday as its columns, paged by month, with Home, Away and
    Completed filters and a list version (mlb.com/<team>/schedule/<yyyy-mm>, mlb.com/schedule/list).
  - Claude's recollection, not read from the page: each day shows the opponent's mark, "vs" or "@", and the time, or the result
    once it's over. A series isn't labelled; it shows as the same opponent on back-to-back days.
  - NFL.com lists a team's season by week, with the bye.

  So daily sports get a month calendar and football a list by week. Every sport's schedule can be filtered by team, by division
  and by conference or league. MLB.com refused automated fetches (HTTP 406), so look at the real pages in a real browser (the
  dev-test headless helper, or the user's Chrome) before the shape step. The team page's Month view (team-page.tsx) is a start.
- **A game from a series is easy.** A game day opens that game. From it you can start a game on that one game, or on the whole
  series it belongs to ("a 3 game series in June against one opponent").
- **Shortest first, everywhere.** In Start a game, in suggestions and in the Games list, games run from shortest to longest: one
  game or one day, then a series, a week (the NFL's Week X while it's before that week's Thursday kickoff), a month, the
  playoffs, and the season last. Season-long lineup leagues (a draft, weekly lineups, waivers: typical fantasy football) stay,
  but are never suggested or put first. Season-long prediction games ("who has the most ejections", "closest HR prediction")
  are welcome, since they're little effort.
- **Every game says three things:** its length, its player pool and its game type ("Week 13 · Eagles players · Draft"). A
  team-only game lives on its league's page and names its pool. (The notes put a Yankees game on "the NFL show"; that's a slip,
  since it's MLB's.)
- **Suggested games.** Rivalries (two friends' teams meeting), fan calls (call your team's game, friends Back or Fade it),
  victory laps and the season call stay, as suggestions on the league's page when they fit, not as built-in features with cards
  of their own. Once started, each is an ordinary game in the list. Start a game offers only the general game types. *Assumed:*
  a victory lap isn't a game, so it stays a one-time suggestion after a win.

**What's there today**
- A league's page has five tabs: This week · Scores · Games · Standings · Chat (`LEAGUE_TABS` in src/new/routes.ts; the screens
  are src/new/screens/league-*.tsx). A show's tabs are Tonight · Episodes · Games · Cast · Chat (`SHOW_TABS`).
- Standings (league-standings.tsx, src/lib/sports/standings.ts) shows ESPN's tables with a Division · Conference switch, up to
  two followers' faces, your team's row raised, and splits in place. For anyone hiding sports scores the tab is held behind one
  Show the standings.
- A team's page (team-page.tsx, `/league/<sport>/<code>/team/<id>`) has the fan card, the season as a bar, the schedule (List
  and Month), and "Start a game on" rows. It goes; its doors (This week's rows, Standings, search, the guide, scorebugs) move to
  the schedule or the team's row.
- The extras are built as features with their own cards: rivalries (C1), a fan's call with Back or Fade (C2), victory laps (C3),
  solo calls and the season call (C4), and I'm watching. Each becomes a suggestion; their games' specs and pages can stay.
- Start a game for a sport: 2.8's scopes, 2.7's Regular season or Through the Super Bowl, and B4's game sheet with Play and Go
  bigger. Team marks are `TeamMark`, never ESPN's logos ([PLAN-team-logos.md](PLAN-team-logos.md)).

**Settled calls that still stand** ([PLAN-sports-couch.md](PLAN-sports-couch.md), "Settled by the user"):
- There's no separate sports hub: a league's band on Your shows is the way in.
- The hub's scores strip stays.
- Lines come from ESPN only, and play for points, never money.
- The couch's default weekly NFL game is Pick'em on the couch's teams' games (Week · the couch's teams · Pick'em).
- March Madness must work by Fri 2027-02-26.

**Still open, for the round to raise (a recommendation with each)**
- **A1. After the week's first kickoff,** does the NFL's week become "the rest of Week X" (the games not yet started)? *Rec: yes,
  since a casual couch often decides on a Saturday.*
- **A2. Each sport's ladder comes from its calendar, not code.** "One day" means every game that day. The NBA and NHL have no
  regular-season series. Soccer has a matchday. A golf tournament or a race weekend is one game. *Rec: the ladder's rungs per
  sport, as data, each named in the sport's own words (the memory "Universal, not curated").*
- **A3. Hiding sports scores.** With the teams list on the first view, someone hiding scores needs a first view too. *Rec: the
  teams in their groups with nameplates and no records, and one Show records.*
- **A4. A game's three descriptors as its name** on Tonight's rows, the Games tab, the strip and the reveal. *Rec: one line,
  length · pool · type, shown at 390 with the longest team names.*
- **A5. Suggestions that don't nag.** *Rec: one Suggested place under your to-dos, at most two at a time, each dismissible, and
  only when it fits this week.*
- **A6. "Pushing" short games means order and defaults, never friction or guilt.** Run Intent's anti-pattern check on how the
  season-long lineup league is placed.

**First page:** the NFL's page at 390, on real ESPN data and the couch's real follows, in its situations: game day, midweek,
scores hidden, solo and nobody following. Then MLB's schedule as a calendar, with a series started from it. MLB is out of season
until late March, but 2027's schedule is out: use a real June 2027 series still to play (Orioles at Yankees, June 8-10), and a
real 2026 month for finished days ([DATA-SNAPSHOT.md](DATA-SNAPSHOT.md)). Then Start a game's lengths. Land it before the NFL playoffs in January, since one
of those games is the couch's first real sports game (BACKLOG 212's pilot). This round answers BACKLOG 175, and it re-scopes
PLAN-sports-ready.md's Phases 3 and 4 around short games first.

---

## Part B: the night, in the order people use it (Round 2)

**Settled**
- **One button: Start watching.** It replaces Watch along, Lock in and I'm watching. It names the episode (your next one), locks
  your moves for that episode in every game you play (as the reveal already covers all of your games for an episode), shows
  everyone's picks, and opens the watching screen. It's said as you sit down, not after.
- **The watching screen** offers four things:
  - Everyone's picks.
  - The score-along sheet.
  - Friends' reactions (today's Watch along: comments and GIFs at their moments).
  - Your bingo card.
- **The score-along, by moment.** The moments that score in your games are buttons. Tap one and the buttons swap for the cast;
  pick one or several people ("Sometimes one moment is multiple people"). The tap lands in a running feed, and a live scoreboard
  for your games moves.
- **Community scoring** (the user, 2026-11-27, which sharpens answers 10-12): **a live, provisional score for reality and
  competition shows while you watch.** "The idea of community scoring is just the ability for a score to be tracked live on
  reality and competition shows."
  - **From Start watching** (the "watch now" button on Tonight): among its things, "drafting a score so you can tell where you
    are in the standings" as the episode goes.
  - **Research is still the final say.** Community results are a draft; research's results replace them. "Maybe in the distant
    future with a higher user base we can put more weight into community answers."
  - **It updates others live.** "You see others' results come in as your own (maybe a small indicator that it was community
    pulled)", and **each person can remove** one from their own view.
  - **Streaming and editable:** results "pop in as the show goes on" and can be edited.
  - **No doubling:** "if the same result is added (for instance the immunity challenge winner) they won't double up, we just have
    to decide the timestamp it belongs" (B1). A result belongs to a moment of the episode, so it pops in at that moment for each
    person, whenever they watch.
  - **Research answers everything** (the user, 2026-11-27: "Again everything should be answered via research"). A game's obscure
    question is added to what research asks ("Game that have obscure questions are later asked in the research": the season's
    added moments). **Only when research can't answer it** does the question go to the couch, **to answer or discard** ("If it
    can't be answered, yes that's when we'll have to pose the question to the couch to answer or disgard"). The couch never
    answers first, and community scoring is never that answer. Anyone in the game answers ("Which is right?", the most recent
    confirmed counts); it waits until the next episode airs, then it's discarded (the user, 2026-11-27; PLAN-casual-backend.md 3.8).
- **A game can start on an aired episode** for someone behind, at their own pace, alone or with friends. Only people who haven't
  watched past its start can join (the app knows each person's mark). *Assumed:* only an own-pace game can start in the past; a
  live or strict game can't.

**Assumed, to confirm in the round**
- No spoilers from taps: a result carries the episode time it belongs to, so a friend who's behind gets it only when their own
  watching reaches that moment, and friends watching together see it live.
- When you finish watching, the app goes to the reveal, as today (How was Episode N? or Reveal).

**What's there today**
- **Watch along** (src/new/show/watch-along.tsx, the new design's step 13) is a layer over the show (`?page=watch&ep=N`) whose
  clock follows your episode. Reactions arrive at their moments, bingo comes along, it shows who's on now, and a planned night
  runs one clock for everyone. It ends with How was Episode N? or the reveal.
- **The honour moment is in three places:** Lock in on the strip, "Have you started watching Ep 9?", and I'm watching
  (decisions.md, 2026-11-18). An own-pace game's moves lock "when you start watching".
- **How results arrive:** results settle on their own ([PLAN-results-settle.md](PLAN-results-settle.md)). The bot's latest
  answer counts until the final results at noon the next day, and a correction after that is told to the game's players.
  Community scoring is a new, earlier source in front of the bot. It's an engine and research step: run
  [UI-REVIEW-MAP.md](UI-REVIEW-MAP.md), and compare-totals.js before anything that changes scores ships.
- **Start a game** starts with the next episode to air or a later one (`settings.startEpisode`; see the header of
  src/lib/server/start-game.ts), or when a phase starts. An episode on air now can be the first (`late`, `ON_AIR_MS`); an aired
  episode can't. Opening that is an engine step.
- **A15, live calls on the episode's clock** (BACKLOG 179; the user's answers of 2026-11-08 are in
  [PLAN-start-a-game-gpt.md](PLAN-start-a-game-gpt.md), the "Live calls (A15)" row) belongs in the same screen. This round is
  PLANS.md's "watch-along round", so the score-along and A15's calls get one design, not two.
- **Game preview** (branch `preview`, [PLAN-game-preview.md](PLAN-game-preview.md)) scores the real screens with made-up
  results. The live scoreboard from taps is the same idea, so reuse it rather than building a second scorer.
- BACKLOG 159 (every door into the reveal asks "Watched all of Episode N?" first) belongs to this round.

**Still open (a recommendation with each)**
- **B1. The timestamp a shared result belongs to: settled (the user, 2026-11-27): the later one,** for spoiler prevention ("I'd
  lean towards the later one"). A result belongs at the **latest episode time of the taps that agree on it**, so it can never
  appear before the moment it's about; the same result is the same moment, the same person (or people) and the same episode,
  within one segment, however many tap it. Episode time is where the tapper was in the episode (watch-along's clock), never the
  wall clock.
- **Results arrive covered: settled (the user, 2026-11-27):** "the ones that come in can be revealed with a tap." A community
  result that reaches you arrives hidden (who and what covered) and shows when you tap it: a second guard against spoilers on top
  of its episode time.
- **B1b. Two taps that disagree: settled (the user, 2026-11-27).** When someone adds a result that differs from one already in
  (they tap Jelly for immunity; someone already has Eric), **the one answering last is asked "Which is right?"**, with both, "in
  the off chance they accidentally answered wrong". Choosing the other one joins it (no conflict). **If they confirm their own,
  the most recent confirmed answer is the one that shows**, even against a majority (two said Eric, the third confirms Jelly:
  Jelly), "because everyone knows the early/live results are provisional". Anyone can remove a result from their own view;
  research settles it.
- **B2. Taps after research's results are in.** *Rec:* research's results replace the draft for everyone; a tap after that is kept
  as "you tapped" only and no longer counts.
- **B3. The words:** "Start watching", its end, and the label for community scoring. These are Impeccable's call, inside Intent's
  flow.
- **B4. Survivor 51's three real games.** *Rec: community scoring starts with the next seasons, after Survivor 51's finale (Wed
  2026-12-16), not partway through a real game.*

**First page:** Tonight at 390 with Start watching, in its situations: three episodes behind, caught up before airtime, during
the airing, own pace with games due, and a show you only watch. Then the watching screen with the score-along. Then Start a
game's first-episode choice.

---

## Part C: where you stand (Round 3)

**Settled**
- **Up front in every game:**
  - Everyone's picks at once: what everyone picked or started this episode, and what each scored.
  - Records and bests: best week, best pick, biggest jump, streaks.
- **Don't reinvent the wheel.** Study how fantasy sports apps (ESPN Fantasy, Yahoo, Sleeper) show a game before, during and after
  it (pregame, mid game, post game), and borrow what works for casual TV players.
- **A show's stats read like sports standings:** one table, the cast grouped by the show's own groups (its cast properties, named
  in its own words), the show's stats as columns, a tap on a column to sort, and a row that opens the person's sheet. The show's
  views use the show's rulebook; a game's points show only inside that game (DESIGN-PROCESS.md; BACKLOG 167). Build one table
  part shared with the league's Standings, not two.
- **The Outlast timeline is paused.**

**What's there today**
- The game page's table and matchup, and a compare inside the drill sheets (game-sheets.tsx, `kind: "compare"`;
  [design-round/step2c-compare-and-scoring.md](design-round/step2c-compare-and-scoring.md)). BACKLOG 169 held the Compare change
  "until someone misses it". The user now does.
- A show's stats live in src/new/show/stats.tsx (every stat sorted, the top five of each) and the Cast tab's explorer.
- A show's groups and sort orders come from cast properties ([PLAN-cast-properties.md](PLAN-cast-properties.md)).

**Still open (a recommendation with each)**
- **C1. Grouped or one list.** *Rec: grouped, with a switch to one list (like the NFL's Division · Conference); one list when the
  show has no groups.*
- **C2. Which records and bests,** from the research. *Rec: four at most on a game's page, each opening its detail.*
- **C3. Standings arrows and me-against-a-friend** weren't picked. *Rec: let the research decide whether they earn a place.*

**First page:** a game's page on real games, with everyone's picks at once and records and bests. Then the show's stats table.

---

## How every round runs

- **First, the research:** how the established apps do the same job (the sport's league and team sites; the fantasy apps). Write
  what's borrowed and why in the page spec.
- **Then DESIGN-PROCESS.md, unchanged.** Intent, then PFD, then Impeccable, once each, then one check and one batch of fixes.
  Apply the structural lens to every surface and drill level ("keep" needs a reason). The screenshot story comes from real
  renders at 390, before and after, published as an Artifact. Then pause for the user.
- **One page and its situations first,** then pause before extending the design across the app (AGENTS.md).
- **Every surface works for a watcher and a player:** someone who only watches the show (or only follows a team) and someone who
  plays. Lists of games hold their height for any number of games. Per-episode displays fit 30 episodes. Team lists fit 30 to 32
  teams at 390.
- **Record as you go.** Decisions go into design-round/decisions.md the day they're made. Anything noticed and left alone goes to
  BACKLOG.md.
- **Engine changes** (a length, a start episode, community scoring) run [UI-REVIEW-MAP.md](UI-REVIEW-MAP.md). If a design needs
  something the engine can't do, plan the engine step; don't shrink the design around the limit.
- **No stopgaps.** Don't build something a later round replaces. A missing piece becomes the general control it's a case of.
- **Building:** work on a branch, with checks in scripts/dev-test/ on `zt-` rows. Never push without asking, and never merge on a
  Wednesday (Survivor 51's night).

## Not in this brief

The Outlast timeline (paused by the user). Live points during a sports game ([PLAN-sports-ready.md](PLAN-sports-ready.md)
Phase 5). Lines games ([PLAN-sports-lines.md](PLAN-sports-lines.md)), which stay game types under the three descriptors. The
admin round now in flight.
