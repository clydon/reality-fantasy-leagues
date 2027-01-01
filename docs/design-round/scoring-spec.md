# Scoring: one page, everywhere (the page spec)

> **Status (December 31, 2026):** releases 1 and 2 are live (5.7 and 5.13, December 24). Left: 3 to 6 (BACKLOG 831); of step 5, points saved with a name are built.
>
> *Before that:* **Status (2026-12-24): release 1 is live (5.7); release 2, changing the points, is built and waits for the user's yes** ([RELEASE-SCORING-2.md](../RELEASE-SCORING-2.md), "Release 2, as it's built" at the end). Release 1: ([RELEASE-SCORING-1.md](../RELEASE-SCORING-1.md); the story: https://claude.ai/artifact/Vf73RJcbAedV1DVfEJE1pu). The user: "Scoring I pick Big Numbers." Release 1 is `src/new/show/scoring-page.tsx`, over `src/lib/game/scoring-page.ts`. The brief: the user's words of 2:33 PM, and their four of about 3:20 (below). BACKLOG 830 to 836.
> The story: https://claude.ai/artifact/Dsyyc6U1qtLSjDgPY19Mug. To tap through: https://claude.ai/artifact/MgBEGvchu5mGE6bBwBA2tm. The recommendation was By worth; the user picked Big numbers, so that's what's built.
> The lab: `src/new/dev/scoring-lab/` (`/home/scoring-lab`), or with no server `scripts/dev-test/scoring-lab-world.js`, then `scoring-lab-static.js [--try]` and `scoring-lab-shots.js`. Today's screens: `scoring-before-shots.js`.

## The page's one job

**What's worth how many points, in this game.** One page called Scoring, opened from a game, from Start a game, from whoever runs a game, and from a show nobody's playing yet. Only what you may change differs.

## 1. What somebody comes for

| Who | Their question | Does this page serve it? | What they see first |
|---|---|---|---|
| Playing, the morning after | "Why did I get 3?" | **Yes.** Their last episode, added up, a line a moment | Their number and what made it |
| Playing, before tonight | "What should I hope for?" | **Yes.** The things that pay most | The biggest plus numbers |
| Choosing who to start | "Who does the things that pay?" | **Half.** A moment opened says who's done it and how often. The choice itself stays on the lineup, which links here | The same list; a moment is one tap |
| Starting a game | "Is this fair, and is it fun for us?" | **Yes.** The list, and four ready-made ways | The same list, with the ready-made ways beside it |
| Running one, "that's wrong" | Two different things | **Both, told apart.** The number's wrong: change it here. The person's wrong: the moment names the episode, and a tap goes to that episode's Fix it | The moment |
| Setting a show up | "Does this look right?" | **Yes.** The same list, read down once | The same list |

## 2. Who may change what, said before the tap

| Where you are | Who can change it | What the page says, at the top | What a change does |
|---|---|---|---|
| Starting a game | Whoever's starting it | "Yours to change. It only counts in this game." | Nothing's been scored |
| A game not started | Whoever runs it | The same | The same |
| **A game being played** | Whoever runs it | "You run this one, so you can change it. All 7 episodes are counted again and everyone's told." | Points move at once; Undo till the next episode airs |
| The same, a player | Nobody else | "Alex runs this one. Ask Alex to change something." (one tap, a line in the chat) | Nothing |
| Frozen for the season | Nobody | "Locked for the season." | Nothing |
| A show, no game | Its maker, till a game's played on it | "Every new game starts with these." | New games only |

- **The couch's points are its own.** A new version of the show's points never moves a game that's been changed. The page never says "copy": it says **"The show's points, 2 changed"**, and each changed one says what it was ("was 2").
- **An added moment says where it counts,** because the two doors differ today and neither says so: "Counts in this game" with a switch, "And in our other Survivor games" (off).
- A show's new twist arrives as one line on this page, "New this season: Shot in the Dark, −½. Add it?", once you've seen its episode.

## 3. Two levels, and where the rules live

**The page, then one moment.** Nothing opens from a moment but the episode it happened in.

| Name | Is | Holds |
|---|---|---|
| **Scoring** | What's worth how many points | This page |
| **How to play** (a game) | How you win this game, what you pick, when it closes, waivers | One row to Scoring, never a list of points |
| **How it works** (a show) | The episode, the season, twists, ways out | One row to Scoring |

Gone from the screen: Rules, What scores, What counts, How it scores, The scoring, The rulebook, What each moment is worth, What each moment scores, Which moments count, Points for each stat, Each stat's points, Your copy, Follow it again (now "Reset to the show's points").

## 4. The content, in rank order

1. **The game or show, and "Scoring".** Its picture.
2. **Which way it's scored:** the show's points, one of the ready-made ways, or how many are changed.
3. **What pays,** big to small, then **what costs you**.
4. **What's worth nothing here,** folded, with a count. (Today six of Survivor's 33 lines say 0.)
5. **At the end of the season** (finalist, winner, a jury vote), apart from what happens in an episode: they pay most, and nobody can hope for one tonight.
6. **Add your own.**
7. **One line on who does the scoring:** "Our AI reads the recaps after each episode and finds who did what. If it's wrong, say so on the episode's page." A sport's: "From the official box score."

**One moment:** what it's worth (and to change it, − and +) · what that would do · who's done it this season, by episode, as far as you've watched, yours marked · how often it scores · on one of your own, what our AI expects, and better words to tap · Take it out, on your own.

**What a change means, in points somebody had:** "Episode 7: you'd have 14, not 11." Then everyone's season, before and after, and who changes places. Nobody saves to find out.

**Which points it's on** (the user, 2026-12-23, in the round: "there should be a reset to default, clear all, then the ability to change scoring and save as a name. (On additional default is no negative points)"). One line under the title says it, and Pick another set opens the rest:
- **The show's points**, and **No negative points**: the only two ready-made. Each says where it'd put you ("You'd be 3rd, with 46"), or before a game starts, how many things score.
- **Saved ones**, by name ("Mom rules"). *Whose:* its maker's to change, rename and delete; anybody on the couch can use it. *Games already using it* keep the points they have, whatever happens to it: a game holds its own numbers, never a pointer. *A season with things it never heard of:* they score what it was made from (the show's points, no negative points, or nothing after Clear all), and the page lists them. Things it has that a season lacks are kept and not shown. It's a show's, not a sport's or another show's: the moments aren't the same ones.
- **Clear all:** nothing scores, and the page is the list of what could, the show's best first, each with the show's number. A tap counts it at that number, to change from there. A game needs at least one.
- **Reset to the show's points:** one tap on the page whenever the game's saved on anything else, with Undo beside it. While a game's played, Save is still what moves everybody's points. Where only unsaved changes are in the way, Undo is the same thing, so Reset isn't said twice.
- **Saving with a name also saves it to this game,** and says so. On a saved one, the sheet asks: change Mom rules, or a new name.

**Adding your own:** what happens · once an episode, or every time it happens · points · where it counts. Then, in place on the page, "Checking the recaps mention this…", and in about a minute either "Our AI looks for it each episode" or "Recaps rarely mention this, so our AI will miss it. You can say who did it on each episode's page", with better words to tap. That answer lands on this page while a game's played, so somebody sees it. (In Start a game today the sheet has closed by then.) It's offered on a show's game scored by moments only; a sport's and a game of questions never promise our AI.

## 5. Sports

The same page. **Plain by default:** "A touchdown +6", "Every 10 rushing yards +1", "Every 25 passing yards +1". One switch, **In plain words / Exact**, turns every row into the number a data lover checks: "0.1 a yard". A row opened shows both and the athletes' lines from this game. Position groups are the sport's own (passing, running, catching, kicking, defense) in the exact table.

## 6. A game with no moments

The same page, shorter. It says it in one breath, then in rows of the same kind:

| Game | In one breath | Rows |
|---|---|---|
| Survival pool | "Pick one person an episode. They stay, you're still in." | Your pick stays **+1** · Your pick goes home **out** · Somebody you've used **can't use again** |
| Pick'em | "A point for every game you call right." | Right **+1** · Wrong **0** |
| Betting | "You win what the odds say, or lose what you put on." | Put 50 on at 2 to 1 and win **+100** · Lose **−50** |
| Last one standing | "No points. The last of your people still in wins it." | none |

## The three ways to draw

They answer the same spec and differ in **what the page is organised by**, and in how a change is made.

1. **Big numbers.** The front page's look, as the brief gave it: a bar a moment, best at the top, what costs you at the bottom. A bar opens where it is.
2. **Your episode.** The page starts with your own last episode added up, then every moment in the order an episode goes. For "why did I get 3?".
3. **By worth.** The number is said once, big, and everything worth that much sits beside it. Nine numbers to read, not thirty-three rows. Changing one moves it to another number.

## The drill tree

| Level | Questions | Data already held | Today's form | Verdict |
|---|---|---|---|---|
| The page | What pays? Which way? | each game's own table; the show's defaults | six lists, ten names | **Restructure** |
| One moment | Who's done it? What if it were 4? | accepted results by episode and person; the dry run `ourRules.points(…, true)` | none for a show's; a stepper in a list | **New screen** |
| The episode | Who said so? It's wrong | the episode's page, Fix it | the new episode page | **Keep**: just redrawn |
| A person's sheet, "What it was worth" | Why's that worth 2? | the same table | a list | **Keep**, and link each line here |

## Left out, and why

- Points by position, bonuses at 100 yards: the engine doesn't have them; the exact table has room.
- A shared team's other value ("+3 if on several teams"): the game knows which it is, so it shows its own number and never both.
- The AI's suggested points for every moment (What scores, today): it becomes a fifth ready-made way, "What our AI suggests", for whoever runs a game. Not drawn in this round.

- The page while it loads: the build's (a list waits as wordless bars, never a guess).

## Big numbers, as it's built (the user's pick, 2026-12-23)

The front page's look: a bar for each thing, the number on its slanted plate, best at the top, what costs you under it. Draw it from the lab's `board.tsx`, `receipt.tsx`, `parts.tsx` and `scoring.css`.

**Kept from the round:** See why with the receipt behind it (`receipt.tsx`, by person, earlier episodes a tap on) · a bar opens where it is, no sheet · the large plus and minus · sentence case · every bar one length · "Pick another set", Reset, Clear all, Save with a name,
No negative points. **Assumed, told to the user and not objected to:** a saved set is its maker's to change and anybody's on the couch to use; a game keeps the points it has; what a set has never seen scores what it was made from.

**The long list** (the readers' one complaint left: 14 bars that pay, 7 that cost, on Survivor). It stays bars, never grouped into By worth again:
- **The top is worth the most and is all most people read.** Everything worth 1 or more shows, the smallest fold together: never some of what's worth the same.
- **A fold says what's in it:** "4 more, +½ each" over the first names in it ("Voted with the majority, Went on a journey…"), so nobody opens it to find out. The same for what costs: the big ones, then "5 more, −½ each".
- **The eye gets steps.** Bars of one worth sit 3 px apart, and 10 px where the number changes. Same bars, no headings.
- **Within one worth, what happens most comes first** (how often it's happened this season as far as the reader's watched; before one starts, the show's own order), so the line somebody came for is the higher one.
- **Yours are findable:** where one of yours did it in the last episode you've watched, their small face sits at the bar's right end, ringed in white. At most three, or two and "3 more" in words ("+1" read as points, once it was built).
- Measure: at 390 on Survivor, the first view holds every bar worth 2 or more and the start of the 1s, and the page is under two screens before any fold is opened.

## Release 1, "See it", in detail

**What it is:** Scoring, for everybody in a game scored by moments, changing nothing. **Not in it:** plus and minus, Pick another set, Reset, Undo, Save, Ask, Add your own, sports, games with no moments. Whoever runs the game keeps today's way to change points
(This season's rules, `backstage/rules`) as one plain row, "Change the points", until release 2 takes it over. Never a control that does nothing.
- **Where it opens:** the game page's header button and its picture row (`show/league-page.tsx:290`, `:309`, drill `league-rules`), the ⋯'s How it plays (`game-page.tsx:836`, `:860`, drill `rules`) and How it works (`how-it-works.tsx`, What scores).
  The header button becomes How to play, with one row to Scoring; its list goes. How it works is a show's with no game: its list stays there, as bars, and is headed Scoring. A tap on your episode's points in a game opens Scoring on See why.
- **The list:** `GET /api/leagues/[leagueId]/points` already gives each moment and its points here, at the reader's mark (`pointGroups`).
- **Who's done each, and the receipt:** the same route's `view` (`GhostLogic.viewFor` at the reader's mark) has every episode's `scoringEvents` as this game has them, a couch's own changes in, and secret roles held back by the engine's own guard. Read it there, never from
  the season's results, which know neither the game's changes nor the reader's mark. A moment whose results hide a role is left out of who's done it exactly where the stats leave it out.
- **The receipt has to add up to the engine's number.** `ActiveRosterLogic.episodeScore(state, ep, playerId)` gives the total, each person's line, the captain and the episode's multiplier; `scoredEvents` each moment's points. A captain's double, a double night, a late joiner's factor, a hit counted once,
  the top scorer's twist, best ball's uncounted people and a group slot all change a line, so each says why ("Captain, ×2", "Double points tonight", "Not counted: your best 3 are"). A unit test holds the lines' sum to `episodeScore().total` over every kind of game in the fixtures. If a line can't be
  explained, show that person's total alone, never lines that don't add up.
- **States:** nothing played yet ("It starts Friday, January 8"), somebody watching who isn't playing (no See why), a knocked-out player, a season nobody's drafted, own pace (the reader's own mark), a reader further behind than the game, a season over, and a list still loading (bars with no words).
- **Checks:** a new `check-scoring-page.js` on new-fixture's couch (what each person sees at their own mark: sam is at 3, the others at 5), the receipt against the standings, 390 and 320, no request failed; `check-explorer-page.js:415` and `gameplay-bench` read "What scores"; docs/UI-REVIEW-MAP.md for what else draws rules.
  It scores nothing differently, so no golden, blind or rehearsal.

## The build, in order (the smallest useful release first)

Each is a release of its own, and leaves nothing half there: the old screen it replaces goes in the same one.

1. **See it.** The page for a game being played, for everybody, changing nothing: what everything's worth, See why (any episode of yours, added up), and one moment opened with who's done it. It answers "why did I get 5½?", the commonest reason
   to come, and can't move anybody's points. The game's Rules becomes How to play, its list one row here; How it works' What scores the same. *Stands on* `GET /api/leagues/[id]/points`. *New:* who did each moment, by episode, held to where the
   reader has watched and to secret roles (the stats' own guard), and the receipt. No migration.
2. **Change it.** Plus and minus for whoever runs the game, the effect before saving, Undo, Reset, No negative points, Clear all. This season's rules loses Change the points and What counts (nothing is worth 0 any more by a second switch).
   *Stands on* `backstage-games.ts pointsWrite`, its dry run and its Undo. *New:* the dry run has to say an episode of yours, and today it says only the standings; clearing the game's numbers, for Reset; and **telling everybody**, which the
   drawings promise and today's save doesn't do past a line in Recent changes. No migration.
3. **Start a game, and setting a show up.** The same component on a game that isn't made yet (`score.points`), and on a show nobody's played. `moment-points.tsx`, the maker's page and make-game's list go. No migration.
4. **Add your own, one form.** Start a game's, This season's rules' and the maker's become one, with "in our other games too", and what our AI expects said on the page while the game's played. No migration.
5. **Saved with a name.** The table (0509): its maker, the couch, the show, what it was made from, its numbers and its own moments. Offered in Pick another set and in Start a game.
6. **Every other game.** A sport's points in plain words and exact, and the one-breath page for a game with no moments. Then Ask whoever runs it (834) and our AI's suggested points (835).

**To settle in 2, before any code:** a game holds only the numbers it changed, over the show's. "A game keeps the points it has" needs all of them held once it's been played, or the desk changing the show's points moves games that never asked.
**Checks:** `check-new-ours.js`, `check-own-moments.js`, `check-maker-scoring.js` and `own-looks-shots.js` move to the page with the release that replaces what they drive. 2, 3 and 5 change what a game's scored by, so they end with the long checks.

## The cold read (once, 2026-12-23), and what it changed

Two AI readers with only the pictures (a grandmother changing one thing, a fantasy player checking 5½) and one design critique with the spec. By worth 6, 8 and 7 (by myself, answers me, I'd trust it); Your episode 4, 8 and 8;
Big numbers 5, 6 and 6. Those are from before the fixes, and nobody has read it since. All three said: By worth's page, Your episode's receipt inside it, Big numbers' large plus and minus.

- Changing a number inside the receipt looked as if it changed one person's: numbers change in one place, on the moment.
- The neighbours' table while changing (+2½ got an idol, +2 tribe won) was too much and its rows looked tappable: one line now, "As much as …".
- "Saving counts all 7 episodes again and tells everyone" frightened: Undo and until when comes first.
- "You'd have 46, not 42½, and be 3rd" read as a contradiction: place first, and the one that's on says yours now.
- The block of colour measured how many things share a number, not the number: strong for one row, quiet below.
- Capitals in the bars were slow for everybody: sentence case. Longer bars for bigger numbers misled: one length.
- "Every 25 passing yards, +8.68": a receipt says what somebody did, "217 passing yards".
- The button beside the set's name was "Switch points", which one more reader took as flipping everybody's scores, or trading points with somebody: "Pick another set".
- One of your own could never be taken out. Saving a name didn't say it moved this game too. A setback in "What pays" sounded like money: "Earns points", "Costs points".

## Release 2, as it's built (Dec 24)

What people see is in [RELEASE-SCORING-2.md](../RELEASE-SCORING-2.md); the page is `new/show/scoring-change.tsx` over `scoring-page.tsx`, the sums `lib/game/scoring-sets.ts` (`scoring-worth.ts` is what a phone gets of it), the reads and writes
`server/game-points.ts` and `point-sets.ts` (migration 0509).

- **Settled:** a game holds only the numbers that differ from the show's. When the desk changes what the show gives, a game that's been scored keeps what it had (`holdPoints`, in `desk-rulebooks.ts pushRulebook`); one that hasn't follows the show.
  Something the show adds later starts at what the game's points came from (`settings.pointsSet.base`): nothing after Clear all, no less than nothing with No negative points.
- **What a change would do** is worked out at the reader's own mark, so it tells them nothing they haven't watched, by the same table everybody sees.
- **Told once:** held while the toast's Undo is up (`TELL_HOLD_MS`), each person in their own numbers (`push-events.ts notifyPointsChanged`); undone after that, the same row of the bell says so.
- **Different from the drawing, after the review** (two reviewers, one batch): "Pick another set" is "Use other points"; "Undo" beside Save is "Cancel", which can be taken back; "Save" is "Save for everybody"; a set being tried says "Trying: No negative points, Not saved yet"
  and puts away what the last episode gave; after Clear all, what's counted stays where it is in the list, since each tap moved the next thing from under the thumb; "Tap one to change what it's worth" is over the bars, each with a pencil.
- **Not yet:** Ask whoever runs it (a player), Start a game's own Scoring, your own moments here.
